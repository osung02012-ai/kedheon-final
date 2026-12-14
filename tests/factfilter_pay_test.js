/* eslint-disable @typescript-eslint/no-require-imports -- 단위 테스트는 컴파일된 CommonJS 모듈을 require 로 불러온다 */
/**
 * FactFilter 4단계 — 단위 테스트 (네트워크·DB 없이 규칙만 검증)
 *
 *   실행: npm run test:factfilter
 *     (tsconfig.paytest.json 으로 .paytest/ 에 컴파일한 뒤 이 스크립트를 돌린다)
 *
 *   검증하는 것
 *     ① 상품 3종의 역할 — 가격·판매 여부·scopeFrom(필수 metadata)·권한 키·기간이 서로 겹치지 않는가
 *     ② 이중 과금 없음 — 봉인은 무료 한도를 먼저, 우선 검증은 Pass 를 먼저 (크레딧을 건드리지 않는다)
 *     ③ 크레딧 열쇠 — 모양·생성 규칙, 만료·소모된 행은 세지 않는가
 *     ④ 심층 리포트 — 상태→단계 매핑, 단계 표시, 투표 집계, 확정 전 결론 금지(문구)
 *     ⑤ 화면·서버 배선 — 두 파일이 같은 상수를 쓰고, 결제 불가 상태에서 "돈은 나가지 않습니다"를 말하는가
 */

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', '.paytest', 'app');
const out = path.join(root, 'lib');
const facts = require(path.join(root, 'factfilter', 'lib', 'factPay.js'));
const deep = require(path.join(root, 'factfilter', 'lib', 'deepReport.js'));
const { PRODUCTS, productOf, entitlementKeyOf, productSellable } = require(path.join(out, 'registry', 'index.js'));
const { catalogFor } = require(path.join(out, 'payments', 'catalog.js'));
const { grantSpecsFor } = require(path.join(out, 'payments', 'entitlements.js'));

const ROOT = path.join(__dirname, '..');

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

function readSource(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

/* ── ① 상품 3종 ─────────────────────────────────────────────── */
test('4단계 상품 3종은 판매 중이고 가격이 확정값이다', () => {
  const expected = [
    ['factfilter_report', 2],
    ['factfilter_seal', 0.5],
    ['factfilter_priority', 0.5]
  ];
  for (const [id, price] of expected) {
    const product = productOf(id);
    assert.ok(product, `${id} missing`);
    assert.equal(product.active, true, `${id} must be on sale`);
    assert.equal(product.pricePi, price, `${id} price`);
    assert.equal(productSellable(product), true, `${id} must be sellable`);
    assert.equal(product.stage, 4, `${id} stage`);
    assert.equal(product.kind, 'entitlement', `${id} kind`);
  }
  // 5단계(월남뽕 범 도감)도 판매를 켰다 — 이제 잠긴 상품은 없다.
  assert.equal(productOf('wnb_growth').active, true);
});

test('권한 키·scopeFrom·기간이 서로 겹치지 않는 역할로 나뉜다', () => {
  const report = productOf('factfilter_report');
  const seal = productOf('factfilter_seal');
  const priority = productOf('factfilter_priority');

  assert.equal(report.grant.key, facts.FACT_ENTITLEMENT.report);
  assert.equal(seal.grant.key, facts.FACT_ENTITLEMENT.seal);
  assert.equal(priority.grant.key, facts.FACT_ENTITLEMENT.priority);

  // 리포트는 제보 단위(영구), 크레딧 둘은 1회분(30일)
  assert.equal(report.grant.scopeFrom, 'reportId');
  assert.equal(report.grant.days, undefined, 'report access is permanent (defaultDays null)');
  assert.equal(entitlementKeyOf(facts.FACT_ENTITLEMENT.report).defaultDays, null);

  assert.equal(seal.grant.scopeFrom, 'seal');
  assert.equal(seal.grant.days, facts.SEAL_CREDIT_DAYS);
  assert.equal(priority.grant.scopeFrom, 'request');
  assert.equal(priority.grant.days, facts.PRIORITY_CREDIT_DAYS);

  // scopeFrom 은 반드시 필수 metadata 여야 한다(범위 없이 지급되면 전체 권한이 된다).
  for (const product of [report, seal, priority]) {
    assert.ok(
      product.metadata.required.includes(product.grant.scopeFrom),
      `${product.id}: scopeFrom must be a required metadata key`
    );
  }
  assert.deepEqual(report.metadata.required, ['product', 'reportId']);
  assert.deepEqual(seal.metadata.required, ['product', 'seal']);
  assert.deepEqual(priority.metadata.required, ['product', 'request']);
});

test('카탈로그(factfilter)에 세 상품이 판매 중으로 실린다', () => {
  const items = catalogFor('factfilter');
  for (const id of ['factfilter_report', 'factfilter_seal', 'factfilter_priority']) {
    const item = items.find(i => i.id === id);
    assert.ok(item, `${id} missing in catalog`);
    assert.equal(item.sellable, true, `${id} must be sellable`);
    assert.equal(item.priceKind, 'fixed');
  }
  const prices = PRODUCTS.filter(p => p.stage === 4).map(p => p.pricePi);
  assert.deepEqual(prices, [2, 0.5, 0.5]);
});

test('원장 지급 규격 — 범위 값이 없으면 지급하지 않고, 있으면 그 범위로 1행', () => {
  const report = productOf('factfilter_report');
  assert.equal(grantSpecsFor(report, { product: 'factfilter_report' }).length, 0, 'reportId 없이 지급 금지');
  const withScope = grantSpecsFor(report, { product: 'factfilter_report', reportId: '42' });
  assert.equal(withScope.length, 1);
  assert.equal(withScope[0].scope, '42');
  assert.equal(withScope[0].key, facts.FACT_ENTITLEMENT.report);
  assert.equal(withScope[0].days, null, '리포트 열람은 영구');

  const seal = productOf('factfilter_seal');
  assert.equal(grantSpecsFor(seal, { product: 'factfilter_seal' }).length, 0, 'seal 열쇠 없이 지급 금지');
  const sealSpec = grantSpecsFor(seal, { product: 'factfilter_seal', seal: 'seal-abc12345' })[0];
  assert.equal(sealSpec.scope, 'seal-abc12345');
  assert.equal(sealSpec.days, 30);
});

/* ── ② 이중 과금 없음 ───────────────────────────────────────── */
test('봉인은 무료 한도를 먼저 쓴다 — 한도가 남아 있으면 결제도 크레딧 소모도 없다', () => {
  assert.equal(facts.sealRouteOf({ used: 0, credits: 5 }), 'free');
  assert.equal(facts.sealRouteOf({ used: 99, credits: 5 }), 'free');
  assert.equal(facts.sealRouteOf({ used: facts.SEAL_FREE_DAILY_CAP - 1, credits: 0 }), 'free');
});

test('한도를 넘겼을 때만 크레딧 → 없으면 결제 안내', () => {
  assert.equal(facts.sealRouteOf({ used: 100, credits: 1 }), 'credit');
  assert.equal(facts.sealRouteOf({ used: 100, credits: 0 }), 'payment_required');
  assert.equal(facts.sealRouteOf({ used: 250, cap: 100, credits: 0 }), 'payment_required');
  const quota = facts.sealQuotaOf(100, 100);
  assert.equal(quota.remaining, 0);
  assert.equal(quota.over, true);
  assert.equal(facts.sealQuotaOf(3, 100).remaining, 97);
});

test('우선 검증은 Pass 가 먼저 — Pass 보유자는 크레딧이 있어도 결제하지 않는다', () => {
  assert.equal(facts.priorityRouteOf({ passActive: true, credits: 0 }), 'pass');
  assert.equal(facts.priorityRouteOf({ passActive: true, credits: 3 }), 'pass', 'Pass 가 이긴다');
  assert.equal(facts.priorityRouteOf({ passActive: false, credits: 1 }), 'credit');
  assert.equal(facts.priorityRouteOf({ passActive: false, credits: 0 }), 'payment_required');
  // Pass 와 유료 크레딧은 같은 우선 큐(서로 줄 세우지 않는다)
  assert.equal(facts.priorityLevelOf('pass'), 1);
  assert.equal(facts.priorityLevelOf('credit'), 1);
  assert.equal(facts.priorityLevelOf('standard'), 0);
});

test('리포트 열람은 원장이 준비되지 않으면 결제도 열람도 없다', () => {
  assert.equal(facts.reportAccessOf({ ledgerReady: false, entitled: true }), 'ledger_not_ready');
  assert.equal(facts.reportAccessOf({ ledgerReady: false, entitled: false }), 'ledger_not_ready');
  assert.equal(facts.reportAccessOf({ ledgerReady: true, entitled: true }), 'open');
  assert.equal(facts.reportAccessOf({ ledgerReady: true, entitled: false }), 'payment_required');
});

/* ── ③ 크레딧 열쇠·집계 ─────────────────────────────────────── */
test('크레딧 열쇠는 소문자·숫자·하이픈 8~64자만 받는다', () => {
  assert.equal(facts.creditKeyValid('seal-abc12345'), true);
  assert.equal(facts.creditKeyValid('req-00000000'), true);
  assert.equal(facts.creditKeyValid('short'), false);
  assert.equal(facts.creditKeyValid('SEAL-ABC12345'), false, '대문자 금지');
  assert.equal(facts.creditKeyValid('seal abc12345'), false);
  assert.equal(facts.creditKeyValid('seal-abc12345&limit=1'), false, '필터 주입 금지');
  assert.equal(facts.creditKeyValid(''), false);
  assert.equal(facts.creditKeyValid(null), false);
});

test('새 크레딧 열쇠는 접두어 붙은 유효한 값이다', () => {
  const key = facts.newCreditKey('seal', () => 'ABC-123-DEF');
  assert.equal(key.startsWith('seal-'), true);
  assert.equal(facts.creditKeyValid(key), true);
  assert.equal(key, key.toLowerCase());
  const req = facts.newCreditKey('req', () => '0000');
  assert.equal(req.startsWith('req-'), true);
  assert.equal(facts.creditKeyValid(req), true, '무작위 값이 짧아도 규칙을 깨지 않는다');
});

test('만료·소모된 크레딧은 세지 않고 쓰지도 않는다', () => {
  const now = Date.parse('2026-12-15T00:00:00Z');
  const rows = [
    { entitlement_key: 'factfilter.seal', scope: 'seal-a', status: 'active', expires_at: null },
    { entitlement_key: 'factfilter.seal', scope: 'seal-b', status: 'expired', expires_at: null },
    { entitlement_key: 'factfilter.seal', scope: 'seal-c', status: 'active', expires_at: '2026-12-01T00:00:00Z' },
    { entitlement_key: 'factfilter.seal', scope: 'seal-d', status: 'active', expires_at: '2027-01-01T00:00:00Z' }
  ];
  assert.equal(facts.countCredits(rows, 'factfilter.seal', now), 2);
  assert.equal(facts.creditUsable(rows[0], 'factfilter.seal', 'seal-a', now), true);
  assert.equal(facts.creditUsable(rows[1], 'factfilter.seal', 'seal-b', now), false, '소모됨');
  assert.equal(facts.creditUsable(rows[2], 'factfilter.seal', 'seal-c', now), false, '만료됨');
  assert.equal(facts.creditUsable(rows[0], 'factfilter.seal', 'seal-z', now), false, '다른 열쇠');
  assert.equal(facts.creditUsable(rows[0], 'factfilter.priority', 'seal-a', now), false, '다른 키');
});

/* ── ④ 심층 리포트 ─────────────────────────────────────────── */
test('상태→단계: 모르는 상태는 가장 낮은 단계로 둔다(완료로 올리지 않는다)', () => {
  assert.equal(deep.reportStageOf('verified'), 'confirmed');
  assert.equal(deep.reportStageOf('panel'), 'panel');
  assert.equal(deep.reportStageOf('verifying'), 'evidence');
  assert.equal(deep.reportStageOf('pending'), 'received');
  assert.equal(deep.reportStageOf('weird-status'), 'received');
  assert.equal(deep.reportStageOf(null), 'received');
});

function sampleReport(status = 'pending') {
  return deep.buildDeepReport({
    now: Date.parse('2026-12-15T00:00:00Z'),
    report: {
      id: 7,
      ticket: 'FFR-261210-0007',
      country: 'KR',
      type: 'reporter',
      targetName: '김OO 기자',
      targetUrl: 'https://example.com/a',
      detail: '공익신고자를 겨냥한 허위 보도',
      status,
      votes: 1,
      createdAt: '2026-12-10T00:00:00Z'
    },
    related: [
      { id: 8, ticket: 'FFR-261211-0008', targetName: '김OO 기자', status: 'verified', createdAt: '2026-12-11T00:00:00Z' }
    ],
    verdicts: { endorse: 3, dispute: 1, unsure: 2 }
  });
}

test('심층 리포트는 단계·지표·관련 제보만 담고 결론(판정)을 만들지 않는다', () => {
  const view = sampleReport('pending');
  assert.equal(view.reportId, 7);
  assert.equal(view.stage.index, 1);
  assert.equal(view.stage.total, 4);
  assert.equal(view.steps.length, 4);
  assert.equal(view.steps[0].state, 'current');
  assert.equal(view.steps[1].state, 'pending');
  assert.equal(view.metrics.supporters, 6);
  assert.deepEqual(view.metrics.verdicts, { endorse: 3, dispute: 1, unsure: 2 });
  assert.equal(view.metrics.related, 1);
  assert.equal(view.metrics.daysOpen, 5);
  assert.equal(view.related[0].ko, '원장 확정');
  assert.ok(view.disclosure.ko.includes('확정 판정이 아니라'));
  // 결론·판정 필드가 없어야 한다(확정 전 결론 금지 — 감사 G7)
  for (const forbidden of ['verdict', 'conclusion', 'score', 'confidence']) {
    assert.equal(Object.prototype.hasOwnProperty.call(view, forbidden), false, `${forbidden} must not exist`);
  }
});

test('확정된 제보는 4단계까지 done 으로 표시한다', () => {
  const view = sampleReport('verified');
  assert.equal(view.stage.index, 4);
  assert.equal(view.steps.filter(s => s.state === 'done').length, 3);
  assert.equal(view.steps[3].state, 'current');
});

test('접수 시각이 없으면 경과일은 null(0 으로 속이지 않는다)', () => {
  assert.equal(deep.daysOpenOf(null), null);
  assert.equal(deep.daysOpenOf('not-a-date'), null);
});

/* ── ⑤ 화면·서버 배선 ───────────────────────────────────────── */
test('봉인 라우트는 같은 무료 한도 상수를 쓴다', () => {
  const src = readSource('app/api/fact/seal/route.ts');
  assert.ok(src.includes('const DAILY_CAP = SEAL_FREE_DAILY_CAP'), '무료 한도는 factPay 상수 하나');
  assert.ok(src.includes('consumeCredit'), '한도 초과분은 크레딧 compare-and-set 으로 소모');
  assert.ok(src.includes('status: \'active\''), '봉인 실패 시 크레딧을 되돌린다');
  assert.ok(src.includes("payable: true"), '결제를 권할 때 이유를 함께 준다');
});

test('우선 검증 라우트는 Pass 를 먼저 보고 크레딧을 쓴다', () => {
  const src = readSource('app/api/fact/request/route.ts');
  const passIdx = src.indexOf('passEnabled()');
  const creditIdx = src.indexOf('findCredit(');
  assert.ok(passIdx > 0 && creditIdx > 0, 'both paths exist');
  assert.ok(passIdx < creditIdx, 'Pass 판정이 크레딧 소모보다 먼저');
  assert.ok(src.includes("source = 'pass'") && src.includes("source = 'credit'"));
});

test('심층 리포트 라우트는 기본 거부 — 권한 확인 뒤에만 만든다', () => {
  const src = readSource('app/api/fact/report/[id]/route.ts');
  assert.ok(src.includes('reportAccess('), '원장 권한 확인');
  assert.ok(src.includes('reportAccessOf('), '판정은 factPay 순수 함수');
  assert.ok(src.indexOf('report_locked') < src.indexOf('buildDeepReport('), '잠금 판정이 조립보다 먼저');
});

test('FactFilter 화면은 결제 불가 상태에서 "돈은 나가지 않습니다"를 말한다', () => {
  const src = readSource('app/factfilter/FactFilterApp.tsx');
  assert.ok(src.includes("usePiPayment('factfilter')"), '공통 결제 훅을 쓴다');
  assert.ok(src.includes('돈은 나가지 않습니다'), '결제창을 열지 않은 이유를 사실대로 안내');
  assert.ok(src.includes('payBlockedText'), '결제 불가 사유 문구');
  assert.ok(src.includes('FACT_PRODUCT.seal') && src.includes('FACT_PRODUCT.priority'), '상품 id 는 상수 하나');
  // 가격을 화면에서 만들지 않는다 — 카탈로그(서버 상수)만 표시
  assert.equal(/buy\(\s*['"]factfilter_/.test(src), false, '상품 id 를 문자열로 직접 쓰지 않는다');
});

console.log(`\n${passed} tests passed${process.exitCode ? ' (with failures)' : ''}`);
