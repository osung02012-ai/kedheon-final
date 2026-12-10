/* 월남뽕 🎙️ 자연어 명령 60문장 매트릭스 — 감사(2026-12-10) S5 의 파서 보정을 고정한다.
   ① 사람이 실제로 말하는 60문장이 모두 알맞은 명령이 되는가
   ② 위험한 오인식(나도·다음·어·걸어→콜+업)이 명령으로 새지 않는가
   ③ 문장 속에 섞인 말(패스를 할까·다운로드·콜라)은 여전히 걸러지는가
   ④ 한 문장에 방향+베팅("업 아도")은 순서대로 두 개가 되는가
*/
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

/* 파서만 검증하므로 DOM 은 얇게 — uijs 부팅에 필요한 최소한 */
function makeEl(tag, id) {
  const el = {
    tagName: (tag || 'div').toUpperCase(), id: id || '', children: [], _text: '', _html: '',
    style: new Proxy({ cssText: '' }, { get: (o, k) => (k in o ? o[k] : ''), set: (o, k, v) => { o[k] = v; return true; } }),
    dataset: {}, attrs: {}, disabled: false, onclick: null, value: '', title: '', className: '',
    classList: { _s: new Set(), add(...c) { c.forEach(x => this._s.add(x)); }, remove(...c) { c.forEach(x => this._s.delete(x)); }, toggle(c, f) { const on = f === undefined ? false : !!f; if (on) this._s.add(c); else this._s.delete(c); return on; }, contains(c) { return this._s.has(c); } }
  };
  Object.defineProperty(el, 'textContent', { get() { return el._text; }, set(v) { el._text = String(v); } });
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
  location: { search: '', hostname: 'xaea12.kedheon.com', origin: 'https://xaea12.kedheon.com', href: 'https://xaea12.kedheon.com/wolnambbong.html', protocol: 'https:' },
  URLSearchParams: class { get() { return null; } },
  fetch: () => Promise.reject(new Error('offline')),
  module: { exports: {} }
};
sandbox.window = sandbox;
sandbox.global = sandbox;
vm.createContext(sandbox);
vm.runInContext(block('corejs'), sandbox);
vm.runInContext(block('uijs'), sandbox);
const V = sandbox.WNB_VOICE;

let pass = 0, fail = 0;
function ok(cond, label, extra) {
  if (cond) { pass++; console.log('  ✓ ' + label); }
  else { fail++; console.log('  ✗ ' + label + (extra !== undefined ? '  → ' + JSON.stringify(extra) : '')); }
}
const one = s => { const p = V.parse(s); return p ? p.cmd : null; };

console.log('\n[1] 사람이 실제로 말하는 60문장');

/* 말한 그대로 60개 — [문장, 기대 명령(없으면 null)] */
const SENTENCES = [
  ['패스', 'pass'], ['패스할게', 'pass'], ['패스할래', 'pass'], ['패스할래요', 'pass'], ['패스하겠습니다', 'pass'],
  ['패스요', 'pass'], ['패스해줘요', 'pass'], ['오케이 패스', 'pass'], ['다이', 'pass'], ['다이할래요', 'pass'],
  ['콜', 'call'], ['콜이요', 'call'], ['콜이에요', 'call'], ['콜로 갈게', 'call'], ['콜 할게요', 'call'],
  ['걸어', 'call'], ['걸게', 'call'], ['걸자', 'call'], ['걸래요', 'call'], ['베팅할게요', 'call'],
  ['하프', 'half'], ['하프로', 'half'], ['하프만', 'half'], ['하프로 갈게', 'half'], ['반만', 'half'],
  ['절반', 'half'], ['하프 할게요', 'half'], ['하푸', 'half'], ['하프요', 'half'], ['하프로 줄래', 'half'],
  ['아도', 'ado'], ['아도요', 'ado'], ['아도할래', 'ado'], ['아도 갈게', 'ado'], ['아도로', 'ado'],
  ['올인', 'ado'], ['올인할게', 'ado'], ['올인이요', 'ado'], ['전액', 'ado'], ['전부', 'ado'],
  ['업', 'up'], ['업으로', 'up'], ['위로', 'up'], ['앞으로', 'up'], ['업으로 갈게', 'up'],
  ['다운', 'down'], ['다운으로', 'down'], ['아래로', 'down'], ['다운으로 갈게', 'down'], ['낮아', 'down'],
  ['업 아도', 'up'], ['업아도', 'up'], ['다운 하프', 'down'], ['다운하프', 'down'], ['업 콜', 'up'],
  /* 명령이 아닌 말 — 조용히 넘어가야 한다 */
  ['나도', null], ['다음', null], ['어', null], ['패스를 할까', null], ['콜라', null]
];
{
  let bad = [];
  SENTENCES.forEach(([said, want]) => { const got = one(said); if (got !== want) bad.push([said, want, got]); });
  ok(SENTENCES.length === 60, '문장 60개', SENTENCES.length);
  ok(bad.length === 0, '60문장이 모두 알맞게 해석된다', bad);
}

console.log('\n[2] 위험한 오인식 차단');
{
  ok(one('나도') === null, '"나도"는 아도가 아니다(팟 전액 위험)');
  ok(one('다음') === null, '"다음"은 다운이 아니다');
  ok(one('어') === null, '"어"는 업이 아니다(감탄사)');
  ok(one('어… 콜') === 'call', '감탄사가 섞여도 콜은 살린다');
  ok((V.parse('걸어') || {}).cmd === 'call' && (V.parse('걸어') || {}).seq.length === 1, '"걸어"는 콜 하나(콜+업 아님)');
  ok(V.parseSeq('나도 아도') && V.parseSeq('나도 아도').map(x => x.cmd).join(',') === 'ado', '"나도 아도"는 아도로 읽는다');
  ok(one('다음 다운') === 'down', '"다음 다운"은 다운으로 읽는다');
}

console.log('\n[3] 문장 속 단어는 여전히 걸러진다');
{
  const noise = ['패스를 할까', '다운로드', '업로드', '콜라', '하프타임', '코인', '나들이', '', '   ', '그냥 해', 'hello there', '커피 한 잔'];
  const leaked = noise.map(s => [s, V.parse(s)]).filter(([, r]) => r);
  ok(leaked.length === 0, '문장·다른 말 12개 모두 걸러짐', leaked);
}

console.log('\n[4] 방향 + 베팅 한 문장은 순서대로');
{
  const seq = s => (V.parseSeq(s) || []).map(x => x.cmd).join(',');
  ok(seq('업 아도') === 'up,ado', '"업 아도" → up,ado', seq('업 아도'));
  ok(seq('다운하프') === 'down,half', '"다운하프" → down,half', seq('다운하프'));
  ok(seq('업으로 아도') === 'up,ado', '"업으로 아도" → up,ado', seq('업으로 아도'));
  ok(V.parseSeq('콜업') === null, '"콜업"처럼 방향이 뒤에 붙은 말은 쪼개지 않는다', V.parseSeq('콜업'));
}

console.log('\n결과: ' + pass + ' 통과 / ' + fail + ' 실패');
process.exit(fail ? 1 : 0);
