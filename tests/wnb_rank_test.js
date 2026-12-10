/* 월남뽕 🏆 명예의 전당 순위 표시 — 감사(2026-12-10) M7.
   서버 순위(동률 방어권 규칙)는 그대로 두고, 화면에 보이는 순위가
   1,2,3,4,4,5,5,7 처럼 건너뛰지 않게 촘촘한(dense) 순위로 바꾼다.
   같은 순위가 둘 이상이면 T-4 로 동점임을 밝힌다. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const HTML = path.join(__dirname, '..', 'public', 'wolnambbong.html');
const src = fs.readFileSync(HTML, 'utf8');
function block(id) {
  const m = src.match(new RegExp('<script id="' + id + '">([\\s\\S]*?)</script>'));
  if (!m) throw new Error(id + ' not found');
  return m[1];
}

function makeEl(tag, id) {
  const el = {
    tagName: (tag || 'div').toUpperCase(), id: id || '', children: [], _text: '', _html: '',
    style: new Proxy({ cssText: '' }, { get: (o, k) => (k in o ? o[k] : ''), set: (o, k, v) => { o[k] = v; return true; } }),
    dataset: {}, attrs: {}, disabled: false, onclick: null, value: '', title: '', className: '',
    classList: { _s: new Set(), add(...c) { c.forEach(x => this._s.add(x)); }, remove(...c) { c.forEach(x => this._s.delete(x)); }, toggle(c, f) { const on = !!f; if (on) this._s.add(c); else this._s.delete(c); return on; }, contains(c) { return this._s.has(c); } }
  };
  Object.defineProperty(el, 'textContent', { get() { return el._text; }, set(v) { ElText(this, v); } });
  function ElText(o, v) { o._text = String(v); }
  Object.defineProperty(el, 'innerHTML', { get() { return el._html; }, set(v) { el._html = String(v); el.children.length = 0; } });
  el.appendChild = () => {}; el.insertBefore = () => {}; el.removeChild = () => {};
  el.setAttribute = function (k, v) { el.attrs[k] = String(v); };
  el.getAttribute = function (k) { return k in el.attrs ? el.attrs[k] : null; };
  el.addEventListener = function () {};
  el.removeEventListener = function () {};
  el.getBoundingClientRect = function () { return { left: 0, top: 0, width: 200, height: 160, right: 200, bottom: 160 }; };
  el.setPointerCapture = function () {};
  el.focus = function () {};
  el.getContext = function () {
    const noop = () => {};
    return { canvas: { width: 400, height: 800 }, clearRect: noop, fillRect: noop, beginPath: noop, arc: noop, fill: noop, stroke: noop, moveTo: noop, lineTo: noop, closePath: noop, save: noop, restore: noop, translate: noop, rotate: noop, scale: noop, setTransform: noop, createLinearGradient: () => ({ addColorStop: noop }), set fillStyle(v) {}, set strokeStyle(v) {}, set globalAlpha(v) {}, set lineWidth(v) {} };
  };
  el.classList.toString = () => '';
  return el;
}

const byId = new Map();
const getEl = (sel) => { if (!byId.has(sel)) byId.set(sel, makeEl('div', String(sel).replace(/^#/, ''))); return byId.get(sel); };
const document = {
  documentElement: makeEl('html'), body: makeEl('body'), activeElement: null,
  getElementById: id => getEl('#' + id), querySelector: sel => getEl(sel),
  querySelectorAll: () => [], createElement: t => makeEl(t), addEventListener() {}
};
const store = new Map();
const sandbox = {
  console, Math, Date, JSON, parseInt, parseFloat, isFinite, isNaN, Number, String, Array, Object, Set, Map, Promise,
  document,
  localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
  navigator: { vibrate: () => true },
  sessionStorage: { getItem: () => null, setItem: () => {} },
  setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
  requestAnimationFrame: () => 0, addEventListener: () => {},
  location: { search: '', hostname: 'kedheon.com', origin: 'https://kedheon.com', href: 'https://kedheon.com/wolnambbong.html', protocol: 'https:' },
  URLSearchParams: class { get() { return null; } },
  fetch: () => Promise.reject(new Error('offline')),
  module: { exports: {} }
};
sandbox.window = sandbox;
sandbox.global = sandbox;
vm.createContext(sandbox);
vm.runInContext(block('corejs'), sandbox);
vm.runInContext(block('uijs'), sandbox);

let pass = 0, fail = 0;
function ok(cond, label, extra) {
  if (cond) { pass++; console.log('  ✓ ' + label); }
  else { fail++; console.log('  ✗ ' + label + (extra !== undefined ? '  → ' + JSON.stringify(extra) : '')); }
}
const R = sandbox.WNB_RANK;
const dense = rows => R.dense(rows);

console.log('\n[1] 순위가 건너뛰지 않는다');
{
  ok(!!R && typeof R.dense === 'function', 'WNB_RANK.dense 노출');
  const rows = [1, 2, 3, 4, 4, 6, 7].map(r => ({ rank: r }));
  const got = dense(rows);
  ok(got.join(',') === '1,2,3,T-4,T-4,5,6', '1,2,3,4,4,6,7 → 1,2,3,T-4,T-4,5,6', got);
  ok(!got.some(v => v === '7' || v === '8'), '건너뛴 7·8 이 사라짐', got);
}

console.log('\n[2] 감사 실측값(1,2,3,4,4,5,5,7) 그대로 넣어 보기');
{
  const got = dense([1, 2, 3, 4, 4, 5, 5, 7].map(r => ({ rank: r })));
  ok(got.join(',') === '1,2,3,T-4,T-4,T-5,T-5,6', '중복은 T-, 건너뜀은 없음', got);
  const nums = got.map(v => Number(String(v).replace('T-', '')));
  for (let i = 1; i < nums.length; i++) {
    if (nums[i] < nums[i - 1]) { ok(false, '내림차순이 아니다', got); break; }
  }
  ok(true, '표시 순위는 내림차순 유지');
}

console.log('\n[3] 동점·단독·누락 섞임');
{
  const solo = dense([{ rank: 1 }, { rank: 2 }, { rank: 3 }]);
  ok(solo.join(',') === '1,2,3', '동점 없으면 1,2,3', solo);
  const allTie = dense([{ rank: 5 }, { rank: 5 }, { rank: 5 }]);
  ok(allTie.join(',') === 'T-1,T-1,T-1', '전원 동점이면 모두 T-1', allTie);
  const noRank = dense([{}, {}, { rank: 4 }]);
  ok(noRank.join(',') === '1,2,3', '순위 없는 행은 자리 순서로(1,2,3)', noRank);
  const real = dense([{ rank: 2 }, { rank: 2 }, { rank: 9 }, { rank: 9 }, { rank: 10 }]);
  ok(real.join(',') === 'T-1,T-1,T-2,T-2,3', '동점 두 쌍 + 다음 순위는 3', real);
}

console.log('\n[4] 화면이 이 규칙을 쓴다');
{
  ok(/var ranks = denseRanks\(top\)/.test(src), 'renderHallTop 이 denseRanks 사용');
  ok(/hx\(ranks\[i\]\)/.test(src), '표시 순위를 ranks[i] 로 그린다');
  ok(!/\(Number\(r\.rank\) \|\| \(i \+ 1\)\)/.test(src), '예전 서버 순위 그대로 출력 제거');
  ok(/count\[out\[i\]\] > 1 \? 'T-' \+ out\[i\]/.test(src), '동점은 T- 표기');
}

console.log('\n결과: ' + pass + ' 통과 / ' + fail + ' 실패');
process.exit(fail ? 1 : 0);
