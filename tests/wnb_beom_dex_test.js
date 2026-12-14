/* eslint-disable @typescript-eslint/no-require-imports -- 단위 테스트는 컴파일된 CommonJS 모듈을 require 로 불러온다 */
/**
 * 월남뽕 5단계 — 범 도감 단위 테스트 (네트워크·DB 없이 규칙만 검증)
 *
 *   실행: npm run test:beom
 *     (tsconfig.paytest.json 으로 .paytest/ 에 컴파일한 뒤 이 스크립트를 돌린다)
 *
 *   검증하는 것
 *     ① 조각 규칙 — 승리 +2 · 아도 승리 +3 · 패배 +1 · 패스 0 (참여한 판은 1~3)
 *     ② 하루 상한 — 같은 날 합산·초과분 잘림·날짜가 바뀌면 0부터 (KST)
 *     ③ 단계 — 아기 0 / 청소년 30 / 어른 100 경계와 다음 단계 계산
 *     ④ 투자 — 남은 조각 안에서만, 특별 범은 넣을 수 없음, 열린 단계 계산
 *     ⑤ 특별 범 확률표 — 청소년 10/5/85 · 어른 6/12/82, 정원 소진·이미 보유 시 꽝
 *     ⑥ 상품·권한 정합 — wnb_growth 1 π · 30일 · scope=device · metadata.device 필수
 *     ⑦ 배선 — API 라우트·도감 화면·게임 훅·마이그레이션이 같은 규칙을 쓰는가
 *     ⑧ 문구 — 10개국어 튜플, "돈은 나가지 않습니다", 왕좌 분리 고지
 */

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, '.paytest', 'app');
const dex = require(path.join(OUT, 'xaea12', 'lib', 'beomDex.js'));
const local = require(path.join(OUT, 'xaea12', 'lib', 'beomLocal.js'));
const i18n = require(path.join(OUT, 'xaea12', 'lib', 'beomI18n.js'));
const { PRODUCTS, productOf, entitlementKeyOf, productSellable } = require(path.join(OUT, 'lib', 'registry', 'index.js'));
const { grantSpecsFor } = require(path.join(OUT, 'lib', 'payments', 'entitlements.js'));

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(err && err.stack ? err.stack : err);
    process.exitCode = 1;
  }
}

const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

/* ── ① 조각 규칙 ─────────────────────────────────────────────── */
console.log('\n[1] 판당 조각 — 참여한 판은 1~3');

test('승리 +2 · 아도 승리 +3 · 패배 +1 · 패스 0', () => {
  assert.equal(dex.shardForHand({ result: 'win' }), 2);
  assert.equal(dex.shardForHand({ result: 'win', ado: true }), 3);
  assert.equal(dex.shardForHand({ result: 'loss' }), 1);
  assert.equal(dex.shardForHand({ result: 'pass' }), 0);
});

test('참여한 판(승/패)의 조각은 1~3을 벗어나지 않는다', () => {
  for (const result of ['win', 'loss']) {
    for (const ado of [false, true]) {
      const n = dex.shardForHand({ result, ado });
      assert.ok(n >= 1 && n <= 3, `${result}/${ado} → ${n}`);
    }
  }
});

/* ── ② 하루 상한 ─────────────────────────────────────────────── */
console.log('\n[2] 하루 상한 — 20조각(가속권 30) · KST 자정 경계');

test('같은 날은 오늘 합계에 더하고, 상한을 넘는 양은 받지 않는다', () => {
  let p = { ...dex.EMPTY_PROGRESS };
  let r = dex.applyEarn(p, 12, '2026-12-15', 20);
  assert.equal(r.added, 12);
  assert.equal(r.progress.today, 12);
  assert.equal(r.progress.total, 12);

  p = r.progress;
  r = dex.applyEarn(p, 12, '2026-12-15', 20);
  assert.equal(r.added, 8, '상한 20 − 오늘 12 = 8');
  assert.equal(r.missed, 4);
  assert.equal(r.progress.today, 20);
  assert.equal(r.progress.total, 20);

  r = dex.applyEarn(r.progress, 3, '2026-12-15', 20);
  assert.equal(r.added, 0, '상한에 닿으면 더 받지 않는다');
});

test('날짜가 바뀌면 오늘은 0부터 — 누적(total)은 그대로', () => {
  const p = { ...dex.EMPTY_PROGRESS, day: '2026-12-15', today: 20, total: 40, spent: 0 };
  const r = dex.applyEarn(p, 2, '2026-12-16', 20);
  assert.equal(r.reset, true);
  assert.equal(r.progress.today, 2);
  assert.equal(r.progress.total, 42);
});

test('가속권이 있으면 상한이 30이다(무료 상한은 그대로 20)', () => {
  assert.equal(dex.dailyCapFor(false), 20);
  assert.equal(dex.dailyCapFor(true), 30);
  assert.equal(dex.DAILY_SHARD_CAP, 20);
  assert.equal(dex.PASS_DAILY_SHARD_CAP, 30);
});

test('KST 날짜·시즌 키 — 자정 경계는 한국 시간', () => {
  // 2026-12-15T14:59:00Z = KST 23:59 / 15:00Z = KST 다음 날 00:00
  assert.equal(dex.dayKeyKst(Date.parse('2026-12-15T14:59:00Z')), '2026-12-15');
  assert.equal(dex.dayKeyKst(Date.parse('2026-12-15T15:00:00Z')), '2026-12-16');
  assert.equal(dex.seasonKeyKst(Date.parse('2026-12-15T00:00:00Z')), '2026-Q4');
  assert.equal(dex.seasonKeyKst(Date.parse('2027-01-01T00:00:00Z')), '2027-Q1');
});

/* ── ③ 단계 ─────────────────────────────────────────────────── */
console.log('\n[3] 단계 — 아기 0 / 청소년 30 / 어른 100');

test('경계값이 정확하다', () => {
  assert.equal(dex.stageIndexOf(0), 0);
  assert.equal(dex.stageIndexOf(29), 0);
  assert.equal(dex.stageIndexOf(30), 1);
  assert.equal(dex.stageIndexOf(99), 1);
  assert.equal(dex.stageIndexOf(100), 2);
  assert.equal(dex.stageIndexOf(-5), 0);
});

test('다음 단계까지 남은 양', () => {
  assert.equal(dex.toNextStage(0), 30);
  assert.equal(dex.toNextStage(25), 5);
  assert.equal(dex.toNextStage(30), 70);
  assert.equal(dex.toNextStage(100), 0);
});

/* ── ④ 투자 ─────────────────────────────────────────────────── */
console.log('\n[4] 조각 투자 — 남은 조각 안에서만');

test('남은 조각보다 많이 넣을 수 없다', () => {
  const p = { ...dex.EMPTY_PROGRESS, day: '2026-12-15', today: 4, total: 4, spent: 0 };
  const r = dex.applyInvest(p, 'tiger', 10);
  assert.equal(r.gained, 4);
  assert.equal(dex.shardsOf(r.progress, 'tiger'), 4);
  assert.equal(dex.leftShards(r.progress), 0);
});

test('단계가 새로 열리면 opened 로 알려 준다', () => {
  const p = { ...dex.EMPTY_PROGRESS, total: 100, spent: 0 };
  const r = dex.applyInvest(p, 'tiger', 30);
  assert.deepEqual(r.opened, ['teen']);
  const r2 = dex.applyInvest(r.progress, 'tiger', 70);
  assert.deepEqual(r2.opened, ['adult']);
  assert.equal(dex.stageIdOf(dex.shardsOf(r2.progress, 'tiger')), 'adult');
});

test('특별 범에는 조각을 넣을 수 없다', () => {
  const p = { ...dex.EMPTY_PROGRESS, total: 50, spent: 0 };
  const r = dex.applyInvest(p, 'red_beom', 30);
  assert.equal(r.gained, 0);
  assert.equal(dex.shardsOf(r.progress, 'red_beom'), 0);
  assert.equal(dex.isInvestable('red_beom'), false);
  assert.equal(dex.isInvestable('blue_tiger'), false);
});

test('종은 9종이고 투자 가능한 일반 종은 7종', () => {
  assert.equal(dex.BEOM_SPECIES.length, 9);
  assert.equal(dex.INVESTABLE_SPECIES.length, 7);
  const ids = dex.BEOM_SPECIES.map(s => s.id);
  assert.equal(new Set(ids).size, 9);
  for (const id of ['red_beom', 'blue_tiger']) assert.ok(ids.includes(id));
});

test('알 수 없는 값이 들어와도 진행 상태가 깨지지 않는다', () => {
  const p = dex.normalizeProgress({ total: 'x', spent: 999, today: 500, species: { tiger: 12, ghost: 99 } }, 20);
  assert.equal(p.total, 0);
  assert.equal(p.spent, 0);
  assert.equal(p.today, 20, '오늘 값은 상한(20)으로 잘린다');
  assert.equal(p.species.tiger, 12);
  assert.equal(p.species.ghost, undefined, '모르는 종은 버린다');
});

/* ── ⑤ 특별 범 ──────────────────────────────────────────────── */
console.log('\n[5] 특별 범 — 확률표와 추첨');

test('확률표가 공개값 그대로다 (청소년 10/5/85 · 어른 6/12/82)', () => {
  const teen = dex.chanceOf('teen');
  assert.equal(Math.round(teen.red * 100), 10);
  assert.equal(Math.round(teen.blue * 100), 5);
  assert.equal(Math.round(teen.none * 100), 85);
  const adult = dex.chanceOf('adult');
  assert.equal(Math.round(adult.red * 100), 6);
  assert.equal(Math.round(adult.blue * 100), 12);
  assert.equal(Math.round(adult.none * 100), 82);
  for (const row of [teen, adult]) {
    assert.ok(Math.abs(row.red + row.blue + row.none - 1) < 1e-9, '확률 합은 1');
  }
});

test('추첨 — 칸 안이면 그 종, 밖이면 꽝', () => {
  const base = { ownedRed: false, ownedBlue: false, redLeft: 100, blueLeft: 30 };
  assert.equal(dex.rollSpecial({ ...base, at: 'teen', roll: 0.05 }), 'red_beom');
  assert.equal(dex.rollSpecial({ ...base, at: 'teen', roll: 0.12 }), 'blue_tiger');
  assert.equal(dex.rollSpecial({ ...base, at: 'teen', roll: 0.5 }), null);
  assert.equal(dex.rollSpecial({ ...base, at: 'adult', roll: 0.07 }), 'blue_tiger');
  assert.equal(dex.rollSpecial({ ...base, at: 'adult', roll: 0.05 }), 'red_beom');
});

test('추첨 — 정원이 찼거나 이미 가진 종은 나오지 않는다', () => {
  assert.equal(
    dex.rollSpecial({ at: 'teen', roll: 0.05, ownedRed: false, ownedBlue: false, redLeft: 0, blueLeft: 30 }),
    null
  );
  assert.equal(
    dex.rollSpecial({ at: 'teen', roll: 0.05, ownedRed: true, ownedBlue: false, redLeft: 100, blueLeft: 30 }),
    null
  );
  assert.equal(
    dex.rollSpecial({ at: 'adult', roll: 0.15, ownedRed: false, ownedBlue: false, redLeft: 100, blueLeft: 0 }),
    null
  );
});

test('시즌 정원은 붉은 범 100 · 청색 호랑이 30', () => {
  assert.equal(dex.SPECIAL_QUOTA.red_beom, 100);
  assert.equal(dex.SPECIAL_QUOTA.blue_tiger, 30);
});

/* ── ⑥ 상품·권한 정합 ───────────────────────────────────────── */
console.log('\n[6] 상품 — wnb_growth 1 π · 30일 · 기기 단위');

test('wnb_growth 가 판매 중이고 가격·기간·scope 가 규칙과 같다', () => {
  const product = productOf('wnb_growth');
  assert.ok(product, 'wnb_growth missing');
  assert.equal(product.active, true);
  assert.equal(product.pricePi, 1);
  assert.equal(product.appId, 'xaea12');
  assert.equal(product.kind, 'entitlement');
  assert.equal(product.stage, 5);
  assert.equal(product.grant.key, 'wnb.growth');
  assert.equal(product.grant.days, 30);
  assert.equal(product.grant.scopeFrom, 'device');
  assert.deepEqual(product.metadata.required, ['product', 'device']);
  assert.equal(productSellable(product), true);
});

test('권한 정의는 기기 단위(scope 필수)다', () => {
  const def = entitlementKeyOf('wnb.growth');
  assert.equal(def.scoped, true, 'scope 없이 지급되면 전체 권한이 된다');
  assert.equal(def.defaultDays, 30);
  assert.equal(def.appId, 'xaea12');
});

test('기기ID 없이 결제 metadata 를 만들면 지급 대상이 비어 있다(전체 권한 승격 방지)', () => {
  const product = productOf('wnb_growth');
  const specs = grantSpecsFor(product, { product: 'wnb_growth' });
  assert.equal(specs.length, 0, 'scope(device) 없는 지급은 거부되어야 한다');
  const withDevice = grantSpecsFor(product, { product: 'wnb_growth', device: 'abcdefgh12345678' });
  assert.equal(withDevice.length, 1);
  assert.equal(withDevice[0].scope, 'abcdefgh12345678');
  assert.equal(withDevice[0].days, 30);
});

test('5단계 때문에 다른 상품의 판매 상태가 바뀌지 않는다', () => {
  for (const product of PRODUCTS) {
    if (product.id === 'wnb_growth') continue;
    assert.equal(product.active, true, `${product.id} 는 이전 단계에서 켠 그대로여야 한다`);
  }
});

/* ── ⑦ 배선 ─────────────────────────────────────────────────── */
console.log('\n[7] 배선 — 라우트·화면·게임·마이그레이션');

test('API 라우트가 GET/POST 를 내보내고 조각을 서버가 계산한다', () => {
  const route = read('app/api/wolnambbong/beom/route.ts');
  assert.match(route, /export async function GET/);
  assert.match(route, /export async function POST/);
  assert.match(route, /shardForHand\(/);
  assert.match(route, /dailyCapFor\(/);
  assert.match(route, /'wnb_beom'/);
  assert.match(route, /rateLimit\(/);
  assert.match(route, /Cache-Control/);
});

test('라우트는 결제 불가 사유를 사실대로 돌려준다(wrong_host·payments_not_ready·ledger_not_ready)', () => {
  const route = read('app/api/wolnambbong/beom/route.ts');
  for (const reason of ['wrong_host', 'payments_not_ready', 'ledger_not_ready']) {
    assert.ok(route.includes(reason), reason);
  }
});

test('도감 화면은 usePiPayment(xaea12)로만 결제하고, 살 수 없으면 결제창을 열지 않는다', () => {
  const view = read('app/xaea12/components/BeomDex.tsx');
  assert.match(view, /usePiPayment\('xaea12'\)/);
  assert.match(view, /pay\.buy\('wnb_growth'/);
  assert.match(view, /growth\?\.sellable/);
  assert.match(view, /blockedReason === 'wrong_host'/);
});

test('게임은 판 결과를 /api/wolnambbong/beom 으로 보내고, 왕좌 기록과 분리돼 있다', () => {
  const html = read('public/wolnambbong.html');
  assert.match(html, /fetch\('\/api\/wolnambbong\/beom'/);
  assert.match(html, /function noteBeom\(/);
  assert.match(html, /noteBeom\(ev\)/);
  assert.match(html, /wnb_beom_v1/);
  // 왕좌 기록 함수는 그대로 두고, 조각은 별도 키에 남긴다.
  assert.match(html, /wnb_throne_v1/);
});

test('마이그레이션이 wnb_beom 함수·원장 테이블·시즌 정원을 만든다', () => {
  const sql = read('supabase/migrations/20261215_wnb_beom_dex.sql');
  assert.match(sql, /create table if not exists public\.wnb_beom_ledger/);
  assert.match(sql, /create table if not exists public\.wnb_beom_special/);
  assert.match(sql, /create or replace function public\.wnb_beom\(/);
  assert.match(sql, /grant execute on function public\.wnb_beom\(/);
  assert.match(sql, /v_red_left < 100/);
  assert.match(sql, /v_blue_left < 30/);
  assert.match(sql, /revoke all on public\.wnb_beom_ledger from anon, authenticated/);
  // 왕좌·랭킹 테이블은 건드리지 않는다(축 분리)
  assert.ok(!/update public\.wnb_players/.test(sql));
  assert.ok(!/insert into public\.wnb_seats/.test(sql));
});

test('이 기기 저장소는 게임과 같은 키를 쓴다', () => {
  assert.equal(local.BEOM_STORE_KEY, 'wnb_beom_v1');
  const store = {
    data: {},
    getItem(k) {
      return this.data[k] ?? null;
    },
    setItem(k, v) {
      this.data[k] = v;
    }
  };
  const a = local.localEarn(store, 5, '2026-12-15', 20);
  assert.equal(a.added, 5);
  const b = local.localInvest(store, 'tiger', 3, 20);
  assert.equal(b.gained, 3);
  assert.equal(dex.shardsOf(b.progress, 'tiger'), 3);
  // 다시 읽어도 같은 값(저장이 실제로 됐다)
  const again = local.loadLocalProgress(store, 20);
  assert.equal(again.total, 5);
  assert.equal(again.species.tiger, 3);
});

/* ── ⑧ 문구 ─────────────────────────────────────────────────── */
console.log('\n[8] 문구 — 10개국어 · 정직한 안내');

test('모든 문구가 10개국어 튜플이고 비어 있지 않다', () => {
  for (const [key, tuple] of Object.entries(i18n.DEX_TEXT)) {
    assert.equal(tuple.length, 10, `${key}: 10개국어가 아니다`);
    for (const text of tuple) {
      assert.ok(typeof text === 'string' && text.trim().length > 0, `${key}: 빈 문구`);
    }
  }
});

test('결제 불가 안내는 "돈은 나가지 않습니다"를 말한다', () => {
  assert.match(i18n.DEX_TEXT.growthNotReady[0], /돈은 나가지 않습니다/);
  assert.match(i18n.DEX_TEXT.growthWrongHost[0], /돈이 나가지 않습니다/);
  assert.match(i18n.DEX_TEXT.growthLedgerPending[0], /돈은 나가지 않습니다/);
  assert.match(i18n.DEX_TEXT.growthPayPending[0], /돈은 나가지 않습니다/);
  assert.match(i18n.DEX_TEXT.growthNotReady[1], /no money/i);
});

test('왕좌 분리·환금성 없음 고지가 들어 있다', () => {
  assert.match(i18n.DEX_TEXT.throneLine[0], /왕좌/);
  assert.match(i18n.DEX_TEXT.throneLine[0], /실력/);
  assert.match(i18n.DEX_TEXT.shardNote[0], /현금 교환·출금·토큰 전환/);
  assert.match(i18n.DEX_TEXT.beomNote[0], /비금전적 포인트/);
});

console.log(`\n${passed} tests passed${process.exitCode ? ' (with failures)' : ''}`);
