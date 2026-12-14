/* eslint-disable @typescript-eslint/no-require-imports -- 단위 테스트는 컴파일된 CommonJS 모듈을 require 로 불러온다 */
/**
 * Hangang 팬방 3단계 — 단위 테스트 (네트워크·DB 없이 규칙만 검증)
 *
 *   실행: npm run test:fanroom
 *     (tsconfig.paytest.json 으로 .paytest/ 에 컴파일한 뒤 이 스크립트를 돌린다)
 *
 *   검증하는 것
 *     ① 글 수 일치 — 목록 요약과 방 안 조회가 **같은 조건**으로 같은 수를 센다
 *        (방 안 조회가 실제로 보내는 PostgREST 문자열 `or=(...)` 를 파서로 되읽어 대조)
 *     ② 방장 통제 — 방장·작성자·첫 글 규칙
 *     ③ 입장 판정 — 등급 무료 경로(마패·Pass·BEOM)와 유료 경로, 잠김
 *     ④ 상품 정합성 — hangang_fanroom(0.5 π·7일)·hangang_fanroom_open(1 π·30일) 판매 중,
 *        5단계 상품만 계속 잠김(4단계는 판매 중), 단가·기간이 fanroom 상수와 같음
 *     ⑤ 커스텀 방 — 열쇠 규칙·방 정보 저장/해석·프리미엄 기한
 *     ⑥ 10개국어 문구 — 모든 문구가 10개 언어를 채웠는가
 */

'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');

const out = path.join(__dirname, '..', '.paytest', 'app');
const fanroom = require(path.join(out, 'hangang', 'lib', 'fanroom.js'));
const summary = require(path.join(out, 'hangang', 'lib', 'fanroomSummary.js'));
const access = require(path.join(out, 'hangang', 'lib', 'fanroomAccess.js'));
const labels = require(path.join(out, 'hangang', 'lib', 'fanroomAccessI18n.js'));
const { PRODUCTS, productOf } = require(path.join(out, 'lib', 'registry', 'index.js'));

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

/* ── PostgREST `or=(...)` 문자열 파서 — 우리가 실제로 보내는 조건을 되읽는다 ── */

/** 최상위 쉼표만 자른다(괄호 안 쉼표는 건드리지 않는다). */
function splitTop(text) {
  const parts = [];
  let depth = 0;
  let cur = '';
  for (const ch of text) {
    if (ch === '(') depth += 1;
    if (ch === ')') depth -= 1;
    if (ch === ',' && depth === 0) {
      parts.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur) parts.push(cur);
  return parts;
}

function parseCond(text) {
  let m = /^zone\.in\.\((.*)\)$/.exec(text);
  if (m) return { op: 'in', col: 'zone', values: splitTop(m[1]) };
  m = /^topic\.in\.\((.*)\)$/.exec(text);
  if (m) return { op: 'in', col: 'topic', values: splitTop(m[1]) };
  m = /^zone\.not\.like\.(.*)$/.exec(text);
  if (m) return { op: 'notlike', col: 'zone', pattern: m[1] };
  m = /^zone\.eq\.(.*)$/.exec(text);
  if (m) return { op: 'eq', col: 'zone', value: m[1] };
  throw new Error(`알 수 없는 조건: ${text}`);
}

function parseFilter(raw) {
  const m = /^or=\((.*)\)$/.exec(raw);
  assert.ok(m, `필터가 or=(...) 형식이 아니다: ${raw}`);
  return splitTop(m[1]).map(part => {
    const and = /^and\((.*)\)$/.exec(part);
    if (and) return { type: 'and', conds: splitTop(and[1]).map(parseCond) };
    return parseCond(part);
  });
}

function likeToRegex(pattern) {
  return new RegExp('^' + pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$');
}

function matchCond(row, cond) {
  if (cond.op === 'in') return cond.values.includes(String(row[cond.col] ?? ''));
  if (cond.op === 'eq') return String(row[cond.col] ?? '') === cond.value;
  if (cond.op === 'notlike') return !likeToRegex(cond.pattern).test(String(row[cond.col] ?? ''));
  throw new Error(`알 수 없는 연산: ${cond.op}`);
}

function matchesFilter(row, clauses) {
  return clauses.some(clause =>
    clause.type === 'and' ? clause.conds.every(c => matchCond(row, c)) : matchCond(row, clause)
  );
}

/* ── 픽스처 — 지금 형식·옛 형식·옛 주제 열쇠·커스텀 방·댓글 칸이 섞인 DB ── */
const row = (id, zone, topic, extra = {}) => ({
  id,
  uid: `uid-${id}`,
  pi_username: `p${id}`,
  zone,
  topic,
  body: 'x',
  likes: 0,
  liked_uids: [],
  created_at: `2026-12-15T00:00:${String(id % 60).padStart(2, '0')}Z`,
  ...extra
});

const ROWS = [
  row(1, 'GLOBAL-KPOP', 'kpop'), // 지금 형식
  row(2, 'ALL', 'idol'), // 옛 형식(글로벌 + 옛 주제 키)
  row(3, 'ALL', 'IDOL'), // 옛 형식·대문자
  row(4, 'KR', 'concert'), // 옛 형식(국가 칸만) → 글로벌 K-팝
  row(5, 'ALL', 'culture'), // 옛 형식 → 글로벌 자유
  row(6, 'GLOBAL-KPOP', 'culture'), // 지금 형식이면 zone 이 이긴다 → 글로벌 K-팝
  row(7, 'KR-KPOP', 'kpop'),
  row(8, 'KR-IDOL', 'kpop'), // 옛 주제 토큰을 쓴 열쇠 → KR-KPOP
  row(9, 'KR-MYBAND', 'custom'), // 커스텀 방
  row(10, 'C:KR-KPOP', 'kpop', { hidden: true }), // 댓글 칸(방 글이 아니다)
  row(11, 'US-KPOP', 'kpop')
];

const ROOM_KEYS = ['GLOBAL-KPOP', 'GLOBAL-FREE', 'KR-KPOP', 'US-KPOP', 'KR-MYBAND'];

/* ① 방 하나의 글 수 — 요약(summarizeRooms) · rowInRoom · 실제 필터 문자열이 모두 같아야 한다. */
test('목록 요약 · rowInRoom · PostgREST 필터가 같은 방 글 수를 센다', () => {
  const rooms = summary.summarizeRooms(ROWS.filter(r => !r.hidden), [], '');
  for (const key of ROOM_KEYS) {
    const ref = fanroom.parseRoom(key);
    const bySummary = rooms.filter(r => r.key === key).reduce((n, r) => n + r.posts, 0);
    const byPredicate = ROWS.filter(r => !r.hidden && fanroom.rowInRoom(ref, r)).length;
    const clauses = parseFilter(fanroom.roomRowFilter(ref));
    const byFilter = ROWS.filter(r => !r.hidden && matchesFilter(r, clauses)).length;
    assert.equal(byPredicate, bySummary, `${key}: rowInRoom(${byPredicate}) ≠ 요약(${bySummary})`);
    assert.equal(byFilter, bySummary, `${key}: DB 필터(${byFilter}) ≠ 요약(${bySummary})`);
  }
});

test('옛 형식 글(zone=ALL + topic=idol)이 방 목록과 방 안에서 모두 K-팝으로 센다', () => {
  const ref = fanroom.parseRoom('GLOBAL-KPOP');
  const clauses = parseFilter(fanroom.roomRowFilter(ref));
  const picked = ROWS.filter(r => matchesFilter(r, clauses)).map(r => r.id);
  /* 1·2·3·4·6 — 옛 글도, 대문자 topic 도, zone=KR 만 있는 글도 같은 방이다. */
  assert.deepEqual(picked.sort((a, b) => a - b), [1, 2, 3, 4, 6]);
});

test('다른 방 글은 섞이지 않는다 (자유·국가별·댓글 칸·커스텀)', () => {
  const kpop = ROWS.filter(r => matchesFilter(r, parseFilter(fanroom.roomRowFilter(fanroom.parseRoom('GLOBAL-KPOP'))))).map(r => r.id);
  assert.ok(!kpop.includes(5), '자유방 글(ALL·culture)이 K-팝에 섞였다');
  const free = ROWS.filter(r => matchesFilter(r, parseFilter(fanroom.roomRowFilter(fanroom.parseRoom('GLOBAL-FREE'))))).map(r => r.id);
  assert.deepEqual(free, [5]);
  const kr = ROWS.filter(r => matchesFilter(r, parseFilter(fanroom.roomRowFilter(fanroom.parseRoom('KR-KPOP'))))).map(r => r.id);
  assert.deepEqual(kr.sort((a, b) => a - b), [7, 8]);
  const custom = ROWS.filter(r => matchesFilter(r, parseFilter(fanroom.roomRowFilter(fanroom.parseRoom('KR-MYBAND'))))).map(r => r.id);
  assert.deepEqual(custom, [9]);
});

test('필터는 넉넉한 상위 집합이다 — 걸러도 요약 수가 줄지 않는다', () => {
  for (const key of ROOM_KEYS) {
    const ref = fanroom.parseRoom(key);
    const clauses = parseFilter(fanroom.roomRowFilter(ref));
    for (const r of ROWS) {
      if (fanroom.rowInRoom(ref, r)) assert.ok(matchesFilter(r, clauses), `필터가 ${key} 글 ${r.id} 를 놓쳤다`);
    }
  }
});

test('100건을 넘는 방도 요약과 방 안의 수가 같다(상한은 ROOM_ROWS_LIMIT 하나)', () => {
  const many = Array.from({ length: 250 }, (_, i) => row(1000 + i, 'KR-KPOP', 'kpop'));
  const rooms = summary.summarizeRooms(many, [], '');
  const room = rooms.find(r => r.key === 'KR-KPOP');
  assert.equal(room.posts, 250);
  const visible = many.slice(0, fanroom.ROOM_POSTS_PAGE);
  assert.equal(visible.length, 100, '방 안은 최근 100개만 그린다');
  assert.equal(fanroom.ROOM_ROWS_LIMIT, 1000);
});

/* ② 방장 통제 */
test('방장 통제 — 방장은 남의 글 숨김/삭제, 작성자는 자기 글 삭제만', () => {
  assert.deepEqual(access.judgeModeration({ target: 'post', action: 'hide', isHost: true, isAuthor: false, isFirstHostPost: false }), { allowed: true });
  assert.deepEqual(access.judgeModeration({ target: 'post', action: 'delete', isHost: true, isAuthor: false, isFirstHostPost: false }), { allowed: true });
  assert.deepEqual(access.judgeModeration({ target: 'post', action: 'delete', isHost: false, isAuthor: true, isFirstHostPost: false }), { allowed: true });
  assert.equal(access.judgeModeration({ target: 'post', action: 'hide', isHost: false, isAuthor: true, isFirstHostPost: false }).code, 'not_host');
  assert.equal(access.judgeModeration({ target: 'post', action: 'hide', isHost: false, isAuthor: false, isFirstHostPost: false }).code, 'not_host');
});

test('방장 통제 — 첫 글 숨김은 막고(방장이 바뀐다) 댓글은 삭제만', () => {
  assert.equal(access.judgeModeration({ target: 'post', action: 'hide', isHost: true, isAuthor: true, isFirstHostPost: true }).code, 'host_post');
  assert.deepEqual(access.judgeModeration({ target: 'post', action: 'delete', isHost: true, isAuthor: true, isFirstHostPost: true }), { allowed: true });
  assert.equal(access.judgeModeration({ target: 'comment', action: 'hide', isHost: true, isAuthor: false, isFirstHostPost: false }).code, 'unsupported');
  assert.deepEqual(access.judgeModeration({ target: 'comment', action: 'delete', isHost: true, isAuthor: false, isFirstHostPost: false }), { allowed: true });
  assert.deepEqual(access.judgeModeration({ target: 'comment', action: 'delete', isHost: false, isAuthor: true, isFirstHostPost: false }), { allowed: true });
});

/* ③ 입장 판정 */
const SIG = (mapaeLevel, beomTotal, passActive) => ({ mapaeLevel, beomTotal, passActive });

test('무료 방은 누구나 쓴다', () => {
  const d = access.judgeRoomAccess({ premium: false, isHost: false, paidLevel: 0, signals: SIG(0, 0, false) });
  assert.equal(d.canWrite, true);
  assert.equal(d.reason, 'free_room');
});

test('프리미엄 방 — 방장·입장권 보유자는 통과', () => {
  assert.equal(access.judgeRoomAccess({ premium: true, isHost: true, paidLevel: 0, signals: SIG(0, 0, false) }).reason, 'host');
  assert.equal(access.judgeRoomAccess({ premium: true, isHost: false, paidLevel: 1, signals: SIG(0, 0, false) }).reason, 'paid');
});

test('프리미엄 방 — 등급 무료 경로 세 가지 (마패 3 · Pass · BEOM 500)', () => {
  assert.equal(access.judgeRoomAccess({ premium: true, isHost: false, paidLevel: 0, signals: SIG(3, 0, false) }).reason, 'mapae');
  assert.equal(access.judgeRoomAccess({ premium: true, isHost: false, paidLevel: 0, signals: SIG(0, 0, true) }).reason, 'pass');
  assert.equal(access.judgeRoomAccess({ premium: true, isHost: false, paidLevel: 0, signals: SIG(0, 500, false) }).reason, 'beom');
  /* 경계 — 2등급·499 BEOM 은 아직 아니다. */
  assert.equal(access.judgeRoomAccess({ premium: true, isHost: false, paidLevel: 0, signals: SIG(2, 499, false) }).canWrite, false);
  /* BEOM 원장을 못 읽었으면(null) 0 으로 속이지 않고 잠근다. */
  assert.equal(access.judgeRoomAccess({ premium: true, isHost: false, paidLevel: 0, signals: SIG(0, null, false) }).canWrite, false);
});

test('등급 임계는 fanroom 상수 하나에서 온다', () => {
  assert.equal(access.FANROOM_ACCESS.freeMapaeLevel, 3);
  assert.equal(access.FANROOM_ACCESS.freeBeomTotal, 500);
  assert.equal(access.FANROOM_ACCESS.passGrantsFree, true);
  assert.deepEqual(access.freePathsOf(SIG(5, 900, true)), ['mapae', 'pass', 'beom']);
  assert.deepEqual(access.freePathsOf(SIG(0, 0, false)), []);
});

/* ④ 상품 정합성 */
test('3단계 상품이 판매 중이고 5단계만 잠겨 있다(4단계는 판매 중)', () => {
  const entry = productOf('hangang_fanroom');
  const open = productOf('hangang_fanroom_open');
  assert.ok(entry && open);
  assert.equal(entry.active, true);
  assert.equal(open.active, true);
  assert.equal(entry.pricePi, access.FANROOM_ACCESS.entryPi);
  assert.equal(open.pricePi, access.FANROOM_ACCESS.openPi);
  assert.equal(entry.grant.days, access.FANROOM_ACCESS.entryDays);
  assert.equal(open.grant.days, access.FANROOM_ACCESS.openDays);
  assert.equal(entry.grant.scopeFrom, 'room');
  assert.equal(open.grant.scopeFrom, 'room');
  assert.deepEqual(entry.metadata.required, ['product', 'room']);
  // 4단계(FactFilter)는 판매를 켰다 — 5단계(월남뽕)만 계속 잠긴다.
  for (const id of ['factfilter_report', 'factfilter_seal', 'factfilter_priority']) {
    assert.equal(productOf(id).active, true, `${id} 는 4단계에서 판매를 켰다`);
  }
  assert.equal(productOf('wnb_growth').active, false, 'wnb_growth 는 5단계 상품이다 — 지금 팔면 안 된다');
});

test('상품 id 가 겹치지 않고 커스텀 방 주소(대문자)는 주제로 오해되지 않는다', () => {
  const ids = PRODUCTS.map(p => p.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(fanroom.knownTopicToken('MYBAND'), false);
  assert.equal(fanroom.knownTopicToken('idol'), true);
  assert.equal(fanroom.knownTopicToken('KPOP'), true);
});

/* ⑤ 커스텀 방 */
test('커스텀 방 열쇠 — 영문·숫자 2~10자, 주제 이름은 쓸 수 없다', () => {
  assert.equal(fanroom.customRoomKey('KR', 'myband'), 'KR-MYBAND');
  assert.equal(fanroom.customRoomKey('GLOBAL', 'JAZZ01'), 'GLOBAL-JAZZ01');
  assert.equal(fanroom.customRoomKey('KR', 'A'), '');
  assert.equal(fanroom.customRoomKey('KR', 'KPOP'), '', '주제 이름은 방 주소로 쓸 수 없다');
  assert.equal(fanroom.customRoomKey('KR', '아이돌'), '');
  assert.equal(fanroom.slugFromName('서울 재즈 팬방'), '');
  assert.equal(fanroom.slugFromName('Seoul Jazz 방'), 'SEOULJAZZ');
});

test('방 열쇠 해석 — 커스텀 방은 열쇠를 그대로 두고 옛 주제 키는 지금 주제로 모은다', () => {
  assert.equal(fanroom.parseRoom('KR-MYBAND').key, 'KR-MYBAND');
  assert.equal(fanroom.parseRoom('KR-MYBAND').custom, true);
  assert.equal(fanroom.parseRoom('KR-MYBAND').topic, 'custom');
  assert.equal(fanroom.parseRoom('KR-IDOL').key, 'KR-KPOP');
  assert.equal(fanroom.parseRoom('ALL', 'idol').key, 'GLOBAL-KPOP');
  assert.equal(fanroom.parseRoom('KR').key, 'GLOBAL-FREE');
});

test('방 정보 저장/해석 — 이름·개설자·프리미엄 기한', () => {
  const meta = {
    name: '서울 재즈 팬방',
    topic: 'custom',
    hostUid: 'uid-host',
    hostName: 'ohsangjo',
    openedAt: '2026-12-15T00:00:00.000Z',
    until: '2027-01-14T00:00:00.000Z',
    via: 'grade'
  };
  const body = fanroom.encodeRoomMeta(meta);
  assert.ok(body.startsWith('ROOM|'));
  assert.deepEqual(fanroom.decodeRoomMeta(body), meta);
  assert.equal(fanroom.decodeRoomMeta('ANN|안내'), null);
  assert.equal(fanroom.decodeRoomMeta('ROOM|{깨진'), null);
  assert.equal(fanroom.isPremiumRoom(meta, Date.parse('2026-12-20T00:00:00.000Z')), true);
  assert.equal(fanroom.isPremiumRoom(meta, Date.parse('2027-02-01T00:00:00.000Z')), false);
  assert.equal(fanroom.roomMetaZone('KR-MYBAND'), 'R:KR-MYBAND');
});

test('요약 — 커스텀 방은 첫 글이 없어도 목록에 뜨고 개설자가 방장이다', () => {
  const meta = {
    name: '서울 재즈 팬방',
    topic: 'custom',
    hostUid: 'uid-host',
    hostName: 'ohsangjo',
    openedAt: '2026-12-15T00:00:00.000Z',
    until: '2027-01-14T00:00:00.000Z',
    via: 'pi'
  };
  const rooms = summary.summarizeRooms([], [], 'uid-host', [{ key: 'KR-MYBAND', meta }], Date.parse('2026-12-20T00:00:00Z'));
  const room = rooms.find(r => r.key === 'KR-MYBAND');
  assert.ok(room, '빈 커스텀 방이 목록에 없다');
  assert.equal(room.name, '서울 재즈 팬방');
  assert.equal(room.custom, true);
  assert.equal(room.premium, true);
  assert.equal(room.host, 'ohsangjo');
  assert.equal(room.hostMine, true);
  assert.equal(room.posts, 0);
});

test('요약 — 방장은 그 방의 첫 글 작성자, 유입은 방장을 뺀 참여자', () => {
  const rows = [
    row(1, 'KR-KPOP', 'kpop', { uid: 'host', pi_username: 'host' }),
    row(2, 'KR-KPOP', 'kpop', { uid: 'a', pi_username: 'a', liked_uids: ['b'] }),
    row(3, 'KR-KPOP', 'kpop', { uid: 'a', pi_username: 'a' })
  ];
  const rooms = summary.summarizeRooms(rows, [], 'host');
  const room = rooms.find(r => r.key === 'KR-KPOP');
  assert.equal(room.posts, 3);
  assert.equal(room.host, 'host');
  assert.equal(room.hostMine, true);
  assert.equal(room.inflow, 2); // a, b (방장 제외)
});

/* ⑥ 다국어 */
test('안내 문구가 10개 언어를 모두 채웠다', () => {
  const keys = Object.keys(labels.FAN_ACCESS_LABEL);
  assert.ok(keys.length >= 25, `문구가 너무 적다: ${keys.length}`);
  for (const key of keys) {
    const tuple = labels.FAN_ACCESS_LABEL[key];
    assert.equal(tuple.length, 10, `${key}: 언어가 ${tuple.length}개다`);
    tuple.forEach((text, i) => assert.ok(typeof text === 'string' && text.trim().length > 0, `${key}[${i}] 가 비었다`));
  }
});

console.log(`\n팬방 3단계 검사 ${passed}건 통과`);
