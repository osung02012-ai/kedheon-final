/* 월남뽕 좌석별 목소리 배분 테스트 (2026-12-13 P0 — 남자 캐릭터 3색 분리)
   ─ 좌석 아바타(🐱·🦉·🐯)는 제 음색을 쓰고,
   ─ 아바타가 겹치거나 없는 좌석(온라인 방의 🐺·🐰·🐼)은 네 음색을 겹치지 않게 나눠 쓴다,
   ─ 내 자리는 언제나 'me'(맑은 청년)다.
   실제 화면 소스에서 함수를 그대로 떼어내 검사한다. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'wolnambbong.html'), 'utf8');

function block(startMark, endMark) {
  const i = src.indexOf(startMark);
  if (i < 0) throw new Error('missing ' + startMark);
  const j = src.indexOf(endMark, i);
  if (j < 0) throw new Error('missing end ' + endMark);
  return src.slice(i, j);
}

const code =
  block('var PERSONA_POOL =', 'var lastLine = {};') +
  '\nmodule.exports = { personaOf: personaOf, mySeatIdx: mySeatIdx };';

let pass = 0, fail = 0;
function ok(cond, msg) {
  if (cond) { pass++; } else { fail++; console.log('  ✗ ' + msg); }
}

function load(players, mine) {
  const ctx = {
    S: { players: players },
    mySeat: () => mine,
    isFinite: isFinite, Number: Number, Math: Math, String: String
  };
  const mod = { exports: {} };
  vm.createContext(ctx);
  ctx.module = mod;
  vm.runInContext(code, ctx);
  return mod.exports;
}

const A = { me: '\uD83D\uDE4B', wolf: '\uD83D\uDE3A', cat: '\uD83D\uDC31', owl: '\uD83E\uDD89', tiger: '\uD83D\uDC2F', rabbit: '\uD83D\uDC30', panda: '\uD83D\uDC3C' };

console.log('\n[1] 혼자 하기 — 0번 자리');
let m = load([{ avatar: A.me }], 0);
ok(m.personaOf(0) === 'me', 'solo: 내 자리 = me');

console.log('[2] AI 3인 — 아바타가 곧 음색');
m = load([{ avatar: A.me }, { avatar: A.cat }, { avatar: A.owl }, { avatar: A.tiger }], 0);
ok(m.personaOf(0) === 'me', 'AI: 0번 = me');
ok(m.personaOf(1) === 'cat', 'AI: 1번 고양이 = cat');
ok(m.personaOf(2) === 'owl', 'AI: 2번 부엉이 = owl');
ok(m.personaOf(3) === 'tiger', 'AI: 3번 호랑이 = tiger');

console.log('[3] 온라인 2인 — 손님(늑대)도 내 목소리를 쓰지 않는다');
m = load([{ avatar: A.me }, { avatar: A.wolf }], 0);
ok(m.personaOf(0) === 'me', '2인·방장: 0번 = me');
ok(m.personaOf(1) !== 'me', '2인·방장: 1번 ≠ me');
const host2 = [m.personaOf(0), m.personaOf(1)];
ok(new Set(host2).size === 2, '2인·방장: 두 좌석 음색이 다르다');
m = load([{ avatar: A.me }, { avatar: A.wolf }], 1);
ok(m.personaOf(1) === 'me', '2인·손님: 내 자리 = me');
ok(m.personaOf(0) !== 'me', '2인·손님: 방장 ≠ me');

console.log('[4] 온라인 3인 — 겹침 없이 3색');
m = load([{ avatar: A.me }, { avatar: A.wolf }, { avatar: A.owl }], 0);
let v = [0, 1, 2].map(i => m.personaOf(i));
ok(v[0] === 'me' && v[2] === 'owl', '3인: 0=me·2=owl 유지');
ok(new Set(v).size === 3, '3인: 세 좌석 음색이 모두 다르다 (' + v.join(',') + ')');
m = load([{ avatar: A.me }, { avatar: A.wolf }, { avatar: A.owl }], 2);
v = [0, 1, 2].map(i => m.personaOf(i));
ok(v[2] === 'me' && new Set(v).size === 3, '3인·손님2: 내 자리 me·세 음색 모두 다름 (' + v.join(',') + ')');

console.log('[5] 온라인 6인 — 4색을 넘는 자리는 돌려 쓰되 내 자리는 me');
m = load([{ avatar: A.me }, { avatar: A.wolf }, { avatar: A.owl }, { avatar: A.tiger }, { avatar: A.rabbit }, { avatar: A.panda }], 0);
v = [0, 1, 2, 3, 4, 5].map(i => m.personaOf(i));
ok(v[0] === 'me', '6인: 0번 = me');
ok(v[2] === 'owl' && v[3] === 'tiger', '6인: 아바타 있는 2·3번은 제 음색');
ok(v.filter(x => x === 'me').length === 1, '6인: me 는 내 자리 하나뿐 (' + v.join(',') + ')');
ok(new Set(v.slice(0, 4)).size === 4, '6인: 앞 네 자리는 네 음색 모두 다름 (' + v.join(',') + ')');

console.log('\n결과: ' + pass + ' 통과 / ' + fail + ' 실패');
process.exit(fail ? 1 : 0);
