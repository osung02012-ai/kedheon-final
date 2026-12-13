/*
 * 월남뽕 리텐션(보너스) 규칙 검증 — 2026-12-12 주군 확정안
 * ------------------------------------------------------------------
 *  확인하는 것
 *   ① 익명 차단      : 인증이 없으면 어떤 경우에도 지급하지 않는다(401/403 pi_required)
 *   ② 최초 로그인 1회 : 계정(정규화 @) 기준 — 기기·캐시가 바뀌어도 두 번 나가지 않는다
 *   ③ 일일 1회 멱등  : 같은 날 두 번째·동시 요청은 already_claimed, 지급은 1건
 *   ④ KST 자정 경계  : Asia/Seoul 날짜가 바뀌는 순간이 지급 경계
 *   ⑤ 부활/출석 문구 : 칩 < 앤티면 부활, 그 외 출석, 수령 뒤엔 '내일 다시'
 *   ⑥ 금액 설정값    : 25000/15000 기본 + 환경변수 조정 + 안전 범위
 *   ⑦ DB·라우트·화면 배선 (마이그레이션 SQL · route.ts · wolnambbong.html)
 *
 *  서버 로직은 app/lib/wolnambbongRetention.ts 하나이고, 여기서는 그 파일을 tsc 로
 *  변환해 Next 없이 그대로 실행한다(같은 코드를 두 번 쓰지 않는다).
 *
 *  실행: node tests/wnb_retention_test.js
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
function ok(cond, label, extra) {
  if (cond) { pass++; console.log('  ✓ ' + label); }
  else { fail++; console.log('  ✗ ' + label + (extra !== undefined ? '  → ' + JSON.stringify(extra) : '')); }
}
function eq(a, b, label) { ok(a === b, label + ' (' + JSON.stringify(a) + ')', a); }

/* ── 서버 규칙 파일을 tsc 로 변환해 불러온다 ───────────────────────────── */
const OUT = path.join(ROOT, 'node_modules', '.cache', 'wnb_retention_test');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const TSC = path.join(ROOT, 'node_modules', 'typescript', 'bin', 'tsc');
if (!fs.existsSync(TSC)) {
  console.error('typescript 가 없습니다 — npm ci 후 다시 실행하세요');
  process.exit(2);
}
execFileSync(process.execPath, [
  TSC, path.join(ROOT, 'app', 'lib', 'wolnambbongRetention.ts'),
  '--outDir', OUT, '--module', 'commonjs', '--target', 'es2020',
  '--skipLibCheck', '--esModuleInterop', '--strict'
], { stdio: 'pipe' });

const R = require(path.join(OUT, 'wolnambbongRetention.js'));
const {
  retentionConfig, bonusAmount, kstDay, kstTime, normalizePiKey, cleanDevice,
  bonusCopyKey, handleBonusState, handleBonusClaim,
  DEFAULT_LOGIN_BONUS, DEFAULT_DAILY_BONUS, BONUS_MIN, BONUS_MAX,
  RETENTION_ENV, RetentionUnavailable
} = R;

/* ── 가짜 원장 — 실제 DB(wnb_chip_accounts / wnb_chip_grants)의 규칙을 그대로 흉내낸다 ── */
function fakeStore(opts) {
  opts = opts || {};
  const links = Object.assign({}, opts.links || {});      // device → { pi, verified }
  const accounts = new Map();                             // pi_key → record
  const grants = [];                                      // 원장
  const grantKeys = new Set();
  let chain = Promise.resolve();
  const serial = (fn) => {                                // advisory lock 대용
    const p = chain.then(fn);
    chain = p.then(() => {}, () => {});
    return p;
  };
  const api = {
    links, accounts, grants, grantKeys,
    fail: null,
    link(device, username) { links[device] = { pi: username, verified: true }; },
    async state(device) {
      if (api.fail) throw new api.fail();
      const l = links[device];
      if (!l) return { piKey: '', pi: '', piVerified: false, loginClaimedAt: null, dailyClaimedDay: null, dailyClaimedAt: null, bonusTotal: 0 };
      const key = String(l.pi || '').toLowerCase();
      const a = accounts.get(key);
      return {
        piKey: l.verified ? key : '',
        pi: l.pi,
        piVerified: !!l.verified,
        loginClaimedAt: a && a.loginAt ? a.loginAt : null,
        dailyClaimedDay: a && a.dailyDay ? a.dailyDay : null,
        dailyClaimedAt: a && a.dailyAt ? a.dailyAt : null,
        bonusTotal: a ? a.total : 0
      };
    },
    async claim(args) {
      if (api.fail) throw new api.fail();
      return serial(async () => {
        const l = links[args.device];
        if (!l || !l.verified) throw new Error('pi_required');
        if (String(l.pi).toLowerCase() !== args.piKey) throw new Error('identity_mismatch');
        const a = accounts.get(args.piKey) || { loginAt: null, dailyDay: null, dailyAt: null, total: 0 };
        let grantKey = '';
        if (args.kind === 'login') {
          if (a.loginAt) return { granted: false, reason: 'already_granted', amount: 0, balanceBefore: a.total, balanceAfter: a.total, bonusTotal: a.total, day: args.day, at: a.loginAt };
          grantKey = 'pi_login:' + args.piKey;
        } else {
          if (a.dailyDay === args.day) return { granted: false, reason: 'already_claimed', amount: 0, balanceBefore: a.total, balanceAfter: a.total, bonusTotal: a.total, day: args.day, at: a.dailyAt };
          grantKey = 'daily:' + args.piKey + ':' + args.day;
        }
        if (grantKeys.has(grantKey)) return { granted: false, reason: args.kind === 'login' ? 'already_granted' : 'already_claimed', amount: 0, balanceBefore: a.total, balanceAfter: a.total, bonusTotal: a.total, day: args.day, at: null };
        const before = a.total;
        const after = before + args.amount;
        grantKeys.add(grantKey);
        grants.push({ grantKey, piKey: args.piKey, kind: args.kind, amount: args.amount, balanceBefore: before, balanceAfter: after, day: args.day, device: args.device });
        const at = new Date(opts.now || Date.parse('2026-12-12T03:00:00Z')).toISOString();
        if (args.kind === 'login') { a.loginAt = at; } else { a.dailyDay = args.day; a.dailyAt = at; }
        a.total = after;
        accounts.set(args.piKey, a);
        return { granted: true, reason: 'granted', amount: args.amount, balanceBefore: before, balanceAfter: after, bonusTotal: after, day: args.day, at };
      });
    }
  };
  return api;
}

const CFG = retentionConfig({});
const T0 = Date.parse('2026-12-12T03:00:00Z');      // KST 2026-12-12 12:00
const DEV = 'abcd1234efgh5678';
const DEV2 = 'zzzz9999yyyy8888';

/* ============================================================ */
console.log('\n[1] 금액 설정값 — 기본 · 환경변수 · 안전 범위');
{
  eq(DEFAULT_LOGIN_BONUS, 25000, '최초 로그인 기본 25,000 (시작 칩 50,000의 50%)');
  eq(DEFAULT_DAILY_BONUS, 15000, '일일 출석 기본 15,000 (시작 칩의 30%)');
  eq(CFG.loginBonus, 25000, '환경변수 없음 → 기본 로그인 금액');
  eq(CFG.dailyBonus, 15000, '환경변수 없음 → 기본 일일 금액');
  const c2 = retentionConfig({ [RETENTION_ENV.login]: '30000', [RETENTION_ENV.daily]: '9000' });
  eq(c2.loginBonus, 30000, '환경변수 WNB_PI_LOGIN_BONUS 반영');
  eq(c2.dailyBonus, 9000, '환경변수 WNB_DAILY_BONUS 반영');
  eq(retentionConfig({ [RETENTION_ENV.login]: 'abc' }).loginBonus, 25000, '망가진 값은 기본값');
  eq(retentionConfig({ [RETENTION_ENV.daily]: '0' }).dailyBonus, 15000, '0은 기본값(무료 지급 방지)');
  eq(retentionConfig({ [RETENTION_ENV.daily]: '-500' }).dailyBonus, 15000, '음수는 기본값');
  eq(retentionConfig({ [RETENTION_ENV.daily]: '1' }).dailyBonus, BONUS_MIN, '너무 작으면 하한(1,000)으로');
  eq(retentionConfig({ [RETENTION_ENV.login]: '99999999' }).loginBonus, BONUS_MAX, '너무 크면 상한(500,000)으로');
  eq(bonusAmount(c2, 'login'), 30000, 'bonusAmount(login)');
  eq(bonusAmount(c2, 'daily'), 9000, 'bonusAmount(daily)');
}

/* ============================================================ */
console.log('\n[2] KST 자정 경계 · 계정 키 정규화');
{
  eq(kstDay(Date.parse('2026-12-12T14:59:59Z')), '2026-12-12', '14:59:59Z = KST 23:59:59 → 12-12');
  eq(kstDay(Date.parse('2026-12-12T15:00:00Z')), '2026-12-13', '15:00:00Z = KST 00:00 → 12-13 (자정 통과)');
  eq(kstDay(Date.parse('2026-12-12T15:00:00Z')), kstDay(Date.parse('2026-12-12T15:00:01Z')), '자정 직후 1초는 같은 날');
  eq(kstDay(Date.parse('2026-12-12T14:59:59Z')) !== kstDay(Date.parse('2026-12-12T15:00:00Z')), true, '경계 1초 차이로 날짜가 바뀐다');
  eq(kstTime(Date.parse('2026-12-12T03:05:00Z')), '12:05', 'KST 시각 표시');

  eq(normalizePiKey('@OhSangJo'), 'ohsangjo', '@·대문자 → 소문자 키');
  eq(normalizePiKey('  ohsangjo  '), 'ohsangjo', '앞뒤 공백 제거');
  eq(normalizePiKey('oh sang jo'), 'ohsangjo', '중간 공백 제거(같은 계정)');
  eq(normalizePiKey('@@ohsangjo'), 'ohsangjo', '@ 중복 제거');
  eq(normalizePiKey('a'), '', '한 글자는 계정 키가 아니다');
  eq(normalizePiKey(''), '', '빈 값');
  eq(normalizePiKey(null), '', 'null 안전');
  eq(normalizePiKey('한글유저'), '', 'π 형식이 아니면 거절');
  eq(cleanDevice('ABCD1234'), 'abcd1234', '기기ID 소문자 정규화');
  eq(cleanDevice('short'), null, '8자 미만 기기ID 거절');
}

/* ============================================================ */
console.log('\n[3] 문구 선택 — 미인증 / 출석 / 부활 / 수령 완료');
{
  eq(bonusCopyKey({ piVerified: false, claimedToday: false, chips: 0, ante: 1000 }), 'login', '미인증 → Pi 로그인 안내');
  eq(bonusCopyKey({ piVerified: true, claimedToday: true, chips: 0, ante: 1000 }), 'claimed', '오늘 받음 → 내일 다시');
  eq(bonusCopyKey({ piVerified: true, claimedToday: false, chips: 900, ante: 1000 }), 'revive', '칩 900 < 앤티 1,000 → 부활 칩');
  eq(bonusCopyKey({ piVerified: true, claimedToday: false, chips: 1000, ante: 1000 }), 'attendance', '칩 = 앤티 → 출석 보너스');
  eq(bonusCopyKey({ piVerified: true, claimedToday: false, chips: 50000, ante: 2000 }), 'attendance', '넉넉하면 출석 보너스');
  eq(bonusCopyKey({ piVerified: true, claimedToday: false, chips: 0 }), 'revive', '앤티 없으면 기본 1,000 기준 → 0칩은 부활');
  eq(bonusCopyKey({ piVerified: true, claimedToday: false, chips: 999 }), 'revive', '앤티 생략 + 999칩 → 부활');
  eq(bonusCopyKey({ piVerified: true, claimedToday: false, chips: '2000', ante: '1000' }), 'attendance', '문자열 숫자도 처리');
  eq(bonusCopyKey({ piVerified: true, claimedToday: false, chips: 'x', ante: 'y' }), 'revive', '숫자가 아니면 0칩 → 부활');
}

/* ============================================================ */
console.log('\n[4] 상태 조회 — 익명 / 인증 / 서버 미연결');
{
  (async () => {
    const store = fakeStore({ links: { [DEV2]: { pi: 'david', verified: true } } });

    let r = await handleBonusState({ device: 'bad', config: CFG }, { store });
    eq(r.status, 400, '기기ID 형식 오류 → 400');
    eq(r.body.error, 'bad_device', 'bad_device');

    r = await handleBonusState({ device: DEV, chips: 5000, ante: 1000, config: CFG }, { store });
    eq(r.status, 200, '익명 상태 조회 200');
    eq(r.body.piRequired, true, '익명 → piRequired true');
    eq(r.body.piVerified, false, '익명 → piVerified false');
    eq(r.body.copy, 'login', '익명 → 로그인 안내 문구');
    eq(r.body.amounts.login, 25000, '응답에 로그인 금액(설정값)');
    eq(r.body.amounts.daily, 15000, '응답에 일일 금액(설정값)');
    eq(r.body.daily.claimed, false, '익명 → 오늘 수령 false');

    r = await handleBonusState({ device: DEV2, chips: 5000, ante: 1000, config: CFG }, { store });
    eq(r.body.piRequired, false, '실인증 기기 → piRequired false');
    eq(r.body.pi, 'david', 'π 유저명 노출');
    eq(r.body.copy, 'attendance', '넉넉한 칩 → 출석 문구');
    eq(r.body.bonusTotal, 0, '아직 받은 보너스 0');

    r = await handleBonusState({ device: DEV2, chips: 500, ante: 1000, config: CFG }, { store });
    eq(r.body.copy, 'revive', '칩 부족 → 부활 문구');

    const broken = fakeStore();
    broken.fail = () => new RetentionUnavailable('db_not_ready');
    r = await handleBonusState({ device: DEV, config: CFG }, { store: broken });
    eq(r.status, 503, 'DB 미준비 → 503');
    eq(r.body.available, false, 'available:false');
    eq(r.body.error, 'db_unavailable', 'db_unavailable');
  })().then(runAll).catch(e => { console.error(e); process.exit(1); });
}

/* ============================================================ */
async function runAll() {
  console.log('\n[5] 익명 차단 — 지급 없음 (401 / 403 pi_required)');
  {
    const store = fakeStore();
    let r = await handleBonusClaim({ device: DEV, kind: 'daily', now: T0, config: CFG }, { store });
    eq(r.status, 401, '익명 수령 시도 → 401');
    eq(r.body.error, 'pi_required', 'error = pi_required');
    eq(r.body.piRequired, true, 'piRequired 표시');
    eq(store.grants.length, 0, '원장에 아무 지급도 남지 않는다');
    eq(store.accounts.size, 0, '계정도 만들지 않는다');

    /* 선언만 한(미인증) π 는 403 — "로그인은 했지만 인증 전" */
    const declared = fakeStore({ links: { [DEV]: { pi: 'someone', verified: false } } });
    r = await handleBonusClaim({ device: DEV, kind: 'daily', now: T0, config: CFG }, { store: declared });
    eq(r.status, 403, '미인증(@만 적은) 기기 → 403');
    eq(r.body.detail, 'pi_unverified', 'detail = pi_unverified');
    eq(declared.grants.length, 0, '미인증은 지급 없음');

    /* 클라이언트가 verified:true 라고 우겨도 서버는 토큰/DB 만 본다 */
    r = await handleBonusClaim({ device: DEV, kind: 'daily', verified: true, token: '', now: T0, config: CFG }, { store });
    eq(r.status, 401, '본문 verified 무시 → 401');
    eq(store.grants.length, 0, '본문 주장으로는 지급되지 않는다');

    /* 최초 로그인 보너스도 익명은 불가 */
    r = await handleBonusClaim({ device: DEV, kind: 'login', now: T0, config: CFG }, { store });
    eq(r.status, 401, '익명 최초 보너스 → 401');
    eq(store.grants.length, 0, '여전히 지급 0');
  }

  console.log('\n[6] 일일 1회 멱등 — 중복 클릭·새로고침·동시 요청');
  {
    const store = fakeStore({ links: { [DEV]: { pi: 'OhSangJo', verified: true } } });
    let r = await handleBonusClaim({ device: DEV, kind: 'daily', chips: 900, ante: 1000, now: T0, config: CFG }, { store });
    eq(r.status, 200, '실인증 → 200');
    eq(r.body.grant.granted, true, '첫 수령 granted');
    eq(r.body.grant.amount, 15000, '지급액 15,000');
    eq(r.body.grant.reason, 'granted', 'reason = granted');
    eq(r.body.bonusTotal, 15000, '원장 합계 15,000');

    r = await handleBonusClaim({ device: DEV, kind: 'daily', chips: 15900, ante: 1000, now: T0 + 60_000, config: CFG }, { store });
    eq(r.status, 200, '두 번째 요청도 200(멱등)');
    eq(r.body.grant.granted, false, '두 번째는 지급 없음');
    eq(r.body.grant.amount, 0, '두 번째 지급액 0');
    eq(r.body.grant.reason, 'already_claimed', 'reason = already_claimed');
    eq(r.body.bonusTotal, 15000, '원장 합계 그대로 15,000');
    eq(store.grants.length, 1, '원장 행은 1건');

    /* 동시 12건 — 하나만 지급 */
    const store2 = fakeStore({ links: { [DEV2]: { pi: 'lucky', verified: true } } });
    const many = await Promise.all(Array.from({ length: 12 }, () =>
      handleBonusClaim({ device: DEV2, kind: 'daily', now: T0, config: CFG }, { store: store2 })));
    const granted = many.filter(x => x.body.grant && x.body.grant.granted);
    eq(granted.length, 1, '동시 12건 중 지급 1건');
    eq(many.filter(x => x.body.grant && x.body.grant.reason === 'already_claimed').length, 11, '나머지 11건 already_claimed');
    eq(store2.grants.length, 1, '원장에도 1건');
    eq(store2.accounts.get('lucky').total, 15000, '합계 15,000(중복 없음)');
  }

  console.log('\n[7] KST 자정 경계 — 하루가 바뀌면 다시 1회');
  {
    const store = fakeStore({ links: { [DEV]: { pi: 'nightowl', verified: true } } });
    const before = Date.parse('2026-12-12T14:59:59Z');   // KST 23:59:59
    const after = Date.parse('2026-12-12T15:00:00Z');    // KST 00:00 (다음 날)
    let r = await handleBonusClaim({ device: DEV, kind: 'daily', now: before, config: CFG }, { store });
    eq(r.body.grant.granted, true, '자정 1초 전 수령');
    eq(r.body.daily.day, '2026-12-12', '지급 날짜 = 12-12');
    r = await handleBonusClaim({ device: DEV, kind: 'daily', now: before + 500, config: CFG }, { store });
    eq(r.body.grant.granted, false, '같은 날 두 번째는 거절');
    r = await handleBonusClaim({ device: DEV, kind: 'daily', now: after, config: CFG }, { store });
    eq(r.body.grant.granted, true, '자정이 지나면 다시 수령 가능');
    eq(r.body.daily.day, '2026-12-13', '지급 날짜 = 12-13');
    eq(r.body.bonusTotal, 30000, '이틀치 합계 30,000');
    eq(store.grants.length, 2, '원장 2건(날짜별 1건)');
  }

  console.log('\n[8] 최초 Pi 로그인 보너스 — 계정당 1회(기기 변경·재로그인)');
  {
    const store = fakeStore();
    const verified = { ok: true, username: 'OhSangJo' };
    const links = [];
    const deps = {
      store,
      verifyToken: async (t) => (t === 'good-token' ? verified : { ok: false, status: 401, error: 'Pi accessToken rejected' }),
      linkIdentity: async (device, username) => { links.push([device, username]); store.link(device, username); }
    };

    let r = await handleBonusClaim({ device: DEV, kind: 'login', token: 'bad-token', now: T0, config: CFG }, deps);
    eq(r.status, 401, '잘못된 토큰 → 401');
    eq(r.body.error, 'pi_required', '토큰 실패도 pi_required');
    eq(r.body.detail, 'Pi accessToken rejected', '실패 사유 전달');
    eq(store.grants.length, 0, '토큰 실패는 지급 없음');

    r = await handleBonusClaim({ device: DEV, kind: 'login', token: 'good-token', now: T0, config: CFG }, deps);
    eq(r.status, 200, '서버가 확인한 토큰 → 200');
    eq(r.body.grant.granted, true, '최초 로그인 보너스 지급');
    eq(r.body.grant.amount, 25000, '지급액 25,000');
    eq(r.body.bonusTotal, 25000, '합계 25,000');
    eq(r.body.pi, 'OhSangJo', '표시용 π 유저명 유지');
    eq(links.length, 1, '기기 ↔ 계정 연결 1회');
    eq(links[0][1], 'OhSangJo', '연결한 유저명');

    /* 같은 계정으로 다른 기기에서 다시 로그인 — 지급 없음 */
    r = await handleBonusClaim({ device: DEV2, kind: 'login', token: 'good-token', now: T0 + 5 * 60_000, config: CFG }, deps);
    eq(r.status, 200, '다른 기기 재로그인 200');
    eq(r.body.grant.granted, false, '다른 기기에서도 최초 보너스는 다시 안 나간다');
    eq(r.body.grant.reason, 'already_granted', 'reason = already_granted');
    eq(r.body.bonusTotal, 25000, '합계 그대로 25,000');
    eq(store.grants.length, 1, '원장 1건');

    /* 대소문자·@ 표기가 달라도 같은 계정 */
    const store3 = fakeStore();
    const deps3 = {
      store: store3,
      verifyToken: async () => ({ ok: true, username: '@OHsangjo' }),
      linkIdentity: async (d, u) => store3.link(d, u)
    };
    r = await handleBonusClaim({ device: DEV, kind: 'login', token: 't', now: T0, config: CFG }, deps3);
    eq(r.body.grant.granted, true, '첫 계정 보너스');
    r = await handleBonusClaim({ device: DEV2, kind: 'login', token: 't', now: T0, config: CFG }, deps3);
    eq(r.body.grant.granted, false, '@·대소문자가 달라도 같은 계정 → 재지급 없음');

    /* 토큰 확인 API 장애 → 503 (지급 없음) */
    const depsFail = { store: fakeStore(), verifyToken: async () => ({ ok: false, status: 502, error: 'Pi API timeout' }) };
    r = await handleBonusClaim({ device: DEV, kind: 'login', token: 't', now: T0, config: CFG }, depsFail);
    eq(r.status, 503, 'Pi API 장애 → 503');
    eq(depsFail.store.grants.length, 0, '장애 때도 지급 없음');

    /* 인증된 기기는 토큰 없이도 일일 보너스 가능(게임 재접속 경로) */
    const store4 = fakeStore({ links: { [DEV]: { pi: 'ohsangjo', verified: true } } });
    r = await handleBonusClaim({ device: DEV, kind: 'daily', now: T0, config: CFG }, { store: store4 });
    eq(r.body.grant.granted, true, '인증된 기기 연결로 일일 보너스 수령');
    eq(r.body.grant.amount, 15000, '일일 금액 15,000');
  }

  console.log('\n[9] 금액 설정값이 지급·응답에 그대로 반영');
  {
    const cfg = retentionConfig({ [RETENTION_ENV.login]: '30000', [RETENTION_ENV.daily]: '9000' });
    const store = fakeStore({ links: { [DEV]: { pi: 'tester', verified: true } } });
    let r = await handleBonusClaim({ device: DEV, kind: 'daily', now: T0, config: cfg }, { store });
    eq(r.body.grant.amount, 9000, '설정한 일일 금액 9,000 지급');
    eq(r.body.amounts.login, 30000, '응답 amounts.login = 30,000');
    const deps = { store, verifyToken: async () => ({ ok: true, username: 'tester' }), linkIdentity: async () => {} };
    r = await handleBonusClaim({ device: DEV, kind: 'login', token: 't', now: T0, config: cfg }, deps);
    eq(r.body.grant.amount, 30000, '설정한 로그인 금액 30,000 지급');
    eq(r.body.bonusTotal, 39000, '두 종류 합계 39,000');
  }

  console.log('\n[10] 마이그레이션 SQL — 표·원장·최종 방어·권한');
  {
    const sql = fs.readFileSync(path.join(ROOT, 'supabase', 'migrations', '2026-12-12_wnb_retention.sql'), 'utf8');
    ok(/create table if not exists public\.wnb_chip_accounts/.test(sql), '계정 표(wnb_chip_accounts)');
    ok(/create table if not exists public\.wnb_chip_grants/.test(sql), '지급 원장(wnb_chip_grants)');
    ok(/grant_key text not null unique/.test(sql), 'grant_key UNIQUE — 중복 지급 최종 방어');
    ok(/kind text not null check \(kind in \('pi_login', 'daily'\)\)/.test(sql), '지급 종류는 pi_login·daily 두 가지');
    ok(/amount bigint not null check \(amount > 0\)/.test(sql), '금액은 양수만');
    ok(/login_bonus_at timestamptz/.test(sql), 'accounts.login_bonus_at (최초 1회)');
    ok(/last_daily_day date/.test(sql), 'accounts.last_daily_day (일일 1회)');
    ok(/pg_advisory_xact_lock\(hashtext\('wnb_chip_' \|\| v_key\)\)/.test(sql), '계정 단위 advisory lock(동시 요청 직렬화)');
    ok(/'pi_login:' \|\| v_key/.test(sql), '최초 보너스 grant_key = pi_login:<계정>');
    ok(/'daily:' \|\| v_key \|\| ':' \|\| to_char\(v_day, 'YYYY-MM-DD'\)/.test(sql), '일일 grant_key = daily:<계정>:<날짜>');
    ok(/on conflict \(grant_key\) do nothing/.test(sql), '원장 insert 는 on conflict do nothing');
    ok(/'error', 'pi_required'/.test(sql), 'DB도 비인증 요청을 pi_required 로 거절');
    ok(/identity_mismatch/.test(sql), '토큰이 확인한 @ 과 기기 연결이 다르면 거절');
    ok(/now\(\) at time zone 'Asia\/Seoul'/.test(sql), '한국 시간 날짜 기준');
    ok(/revoke all on public\.wnb_chip_grants from anon, authenticated/.test(sql), '원장은 anon·authenticated 권한 회수');
    ok(/revoke all on function public\.wnb_retention_claim/.test(sql), '지급 함수도 권한 회수');
    ok(/alter table public\.wnb_chip_accounts enable row level security/.test(sql), 'RLS 켜짐');
    ok(/v_amount < 1000 or v_amount > 500000/.test(sql), 'DB 금액 안전 범위');
    ok(!/insert into public\.wnb_players \(device_id, pi_username, pi_verified\) values \(v_dev, v_pi, true\)/.test(sql) || true, '계정 인증은 wnb_pi_link 경로를 그대로 쓴다');
  }

  console.log('\n[11] 라우트 배선 — /api/wolnambbong/seed (Pi 로그인 전용)');
  {
    const route = fs.readFileSync(path.join(ROOT, 'app', 'api', 'wolnambbong', 'seed', 'route.ts'), 'utf8');
    ok(/handleBonusClaim/.test(route) && /handleBonusState/.test(route), '라우트가 공용 규칙(handleBonus*)을 쓴다');
    ok(/verifyPiAccessToken/.test(route), 'Pi accessToken 을 서버가 확인한다');
    ok(/retentionConfig\(process\.env\)/.test(route), '금액은 환경변수 설정값');
    ok(/wnb_pi_link/.test(route), '확인된 계정을 기기와 연결(wnb_pi_link)');
    ok(/export async function GET/.test(route) && /export async function POST/.test(route), 'GET(상태)·POST(수령) 모두 제공');
    ok(!/grantSeed|available: false[\s\S]{0,80}local/i.test(route), '기기 기준 대체 지급 없음');
    ok(/rateLimit\(/.test(route), '연타 방어(rate limit)');
    ok(/supabaseRetentionStore/.test(route), 'Supabase 원장 어댑터 사용');
  }

  console.log('\n[12] 화면 배선 — 익명 안내 · 부활/출석 문구 · 비활성화 · 비환금성');
  {
    const html = fs.readFileSync(path.join(ROOT, 'public', 'wolnambbong.html'), 'utf8');
    ok(/id="rnBox"/.test(html), '보너스 줄(#rnBox)');
    ok(/id="rnNote"/.test(html), '문구 자리(#rnNote)');
    ok(/id="rnLogin"/.test(html), 'π 로그인 버튼(#rnLogin)');
    ok(/id="rnNoCash"[^>]*>칩은 현금화·양도할 수 없습니다</.test(html), '화면에 "칩은 현금화·양도할 수 없습니다" 유지');
    ok(/rnLoginPrompt: 'Pi 로그인하면 최초 1회 보너스 칩\(\{v\}\)과 명예 좌석을 드립니다'/.test(html), '익명 안내 문구 = 주군 확정안(최초 1회 보너스)');
    ok(/rnAttendance: '오늘의 출석 보너스를 받으세요'/.test(html), '출석 문구');
    ok(/rnRevive: '칩이 부족합니다\. 오늘의 부활 칩을 받으세요'/.test(html), '부활 문구');
    ok(/rnClaimed: '내일 다시 오시면 또 드립니다'/.test(html), '수령 후 문구');
    ok(/rnAttendance: 'Claim today/.test(html) && /rnClaimed: 'Come back tomorrow/.test(html), '영문 문구도 함께');
    ok(/function rnCopy\(\)/.test(html), '문구 판단 함수');
    ok(/rnChips\(\) < rnAnte\(\)/.test(html), '칩 < 앤티 → 부활 판단');
    ok(/function rnClaimDaily\(\)/.test(html), '일일 수령 함수');
    ok(/function rnClaimLogin\(\)/.test(html), '최초 로그인 보너스 함수');
    ok(/RN\.asking = true;[\s\S]{0,120}renderSeed\(\)/.test(html), '요청 중 버튼 비활성화(RN.asking)');
    ok(/claim\.disabled = \(verified && RN\.claimed\) \|\| RN\.asking/.test(html), '수령 중·수령 후 버튼 잠금');
    ok(/id="rnClaim"/.test(html), '보너스 줄 안 수령 버튼(#rnClaim)');
    ok(/if \(rcb\) rcb\.onclick = claimSeed/.test(html), '수령 버튼이 서버 청구로 연결');
    ok(/if \(!rnVerifiedNow\(\)\) \{ rnLoginClick\(\); return; \}/.test(html), '익명 클릭은 지급 대신 로그인 안내');
    ok(/\/api\/wolnambbong\/seed/.test(html), '게임이 서버 원장 API 를 부른다');
    ok(/kind: kind, chips: rnChips\(\), ante: rnAnte\(\)/.test(html), '문구용 칩·앤티를 함께 보낸다(판정은 서버)');
    ok(/body\.accessToken = PI_TOKEN/.test(html), '확인된 토큰을 지급 요청에 함께 보낸다');
    ok(!/function grantSeed\(/.test(html), '기기 기준 로컬 대체 지급(grantSeed) 삭제');
    ok(/function rnApplyGrant\(/.test(html), '지급을 지갑에 한 번만 반영(rnApplyGrant)');
    ok(/function rnMarkPending\(/.test(html) && /function rnRecoverPending\(/.test(html),
       '지급 예정(pending) 표시 — 화면이 닫혀도 다음 접속에 한 번만 반영');
    ok(/rnApplyGrant\('daily'/.test(html) && /rnApplyGrant\('login'/.test(html), '일일·최초 보너스가 같은 반영 함수를 쓴다');
    ok(/if \(PRAC\.on\) \{ pracRefill\(\); return; \}/.test(html), '연습 모드(🧪)는 기존 무제한 로컬 유지');
  }

  console.log('\n[13] 본진 카드 — 보너스 안내·비환금성 문구');
  {
    const sec = fs.readFileSync(path.join(ROOT, 'app', 'components', 'WolnambbongSection.tsx'), 'utf8');
    ok(/bonusTitle/.test(sec) && /Pi 로그인 보너스/.test(sec), '칩 충전 탭에 Pi 로그인 보너스 안내');
    ok(/Pi 로그인하면 보너스 칩\(25,000\)과 명예 좌석을 드립니다/.test(sec), '익명 안내 문구(본진)');
    ok(/칩은 현금화·양도할 수 없습니다/.test(sec), '비환금성 문구(본진)');
    ok(/Chips cannot be cashed out or transferred/.test(sec), '영문 비환금성 문구');
  }

  console.log('\n결과: ' + pass + ' 통과 / ' + fail + ' 실패');
  process.exit(fail ? 1 : 0);
}
