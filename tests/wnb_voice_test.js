/* 월남뽕 🎙️ 음성 명령 테스트 — 브라우저 없이 확인한다.
   1) 파서: 6종 명령 × 한/영 발음 변형, 그리고 문장 속 오인식 거르기
   2) 상태 가드: 꺼짐 · 내 차례 아님 · 베팅 단계 아님 · 모달 · 입력칸 포커스
   3) 실행: 패스 / 콜 / 하프 / 아도(0.9초 확정·취소)
   4) 땡 판 2단계: 업/다운으로 방향만 선택 → 콜·하프·아도로 베팅,
      "업 아도"·"다운하프" 한 문장 동시 인식, 후보(2·3순위) 인식
   5) 미지원 브라우저(WebView) — alert 없이 인라인 안내, 기본 OFF 유지 */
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

/* ---------- 얇은 DOM + 타이머 큐 ---------- */
function makeSandbox(opts) {
  opts = opts || {};
  const byId = new Map();
  function makeEl(tag, id) {
    const el = {
      tagName: (tag || 'div').toUpperCase(),
      id: id || '',
      children: [],
      _text: '', _html: '',
      style: new Proxy({ cssText: '' }, { get: (o, k) => (k in o ? o[k] : ''), set: (o, k, v) => { o[k] = v; return true; } }),
      dataset: {}, attrs: {}, disabled: false, onclick: null, value: '', title: '', className: '', parentNode: null,
      classList: {
        _s: new Set(),
        add(...c) { c.forEach(x => this._s.add(x)); },
        remove(...c) { c.forEach(x => this._s.delete(x)); },
        toggle(c, f) { const on = f === undefined ? !this._s.has(c) : !!f; if (on) this._s.add(c); else this._s.delete(c); return on; },
        contains(c) { return this._s.has(c); }
      }
    };
    Object.defineProperty(el, 'textContent', { get() { return el._text; }, set(v) { el._text = String(v); } });
    Object.defineProperty(el, 'innerHTML', {
      get() { return el._html; },
      set(v) { el._html = String(v); el.children.length = 0; }
    });
    el.appendChild = function (c) { el.children.push(c); if (c) c.parentNode = el; return c; };
    el.insertBefore = function (c, ref) { const i = ref ? el.children.indexOf(ref) : -1; el.children.splice(i < 0 ? el.children.length : i, 0, c); if (c) c.parentNode = el; return c; };
    el.removeChild = function (c) { const i = el.children.indexOf(c); if (i >= 0) el.children.splice(i, 1); return c; };
    el.setAttribute = function (k, v) { el.attrs[k] = String(v); if (k === 'id') el.id = String(v); };
    el.getAttribute = function (k) { return k in el.attrs ? el.attrs[k] : null; };
    el.addEventListener = function () {};
    el.removeEventListener = function () {};
    el.getBoundingClientRect = function () { return { left: 0, top: 0, width: 200, height: 160, right: 200, bottom: 160 }; };
    el.setPointerCapture = function () {};
    el.focus = function () {};
    el.getContext = function () {
      const noop = () => {};
      return {
        canvas: { width: 400, height: 800 },
        clearRect: noop, fillRect: noop, beginPath: noop, arc: noop, fill: noop, stroke: noop,
        moveTo: noop, lineTo: noop, closePath: noop, save: noop, restore: noop, translate: noop,
        rotate: noop, scale: noop, setTransform: noop, createLinearGradient: () => ({ addColorStop: noop }),
        set fillStyle(v) {}, set strokeStyle(v) {}, set globalAlpha(v) {}, set lineWidth(v) {}
      };
    };
    el.classList.toString = () => [...el.classList._s].join(' ');
    return el;
  }
  function getEl(sel) {
    if (!byId.has(sel)) byId.set(sel, makeEl('div', sel.replace(/^#/, '')));
    return byId.get(sel);
  }

  const cpnNodes = [makeEl('b'), makeEl('b'), makeEl('b'), makeEl('b')];
  cpnNodes.forEach(n => n.setAttribute('data-cpn', ''));
  const modeNodes = ['solo', 'ai', 'pass', 'online'].map(m => { const e = makeEl('button'); e.setAttribute('data-mode', m); return e; });
  let chipCache = { html: null, nodes: [] };
  function chipNodes() {
    const html = String(getEl('#actions').innerHTML);
    if (chipCache.html === html) return chipCache.nodes;
    const nodes = [];
    const re = /data-amt="(\d+)"/g;
    let m2;
    while ((m2 = re.exec(html))) {
      const el = makeEl('button');
      el.setAttribute('data-amt', m2[1]);
      el.classList.add('chip');
      nodes.push(el);
    }
    chipCache = { html, nodes };
    return nodes;
  }

  const document = {
    documentElement: makeEl('html'),
    body: makeEl('body'),
    activeElement: null,
    getElementById(id) { return getEl('#' + id); },
    querySelector(sel) { return getEl(sel); },
    querySelectorAll(sel) {
      if (/chip\[data-amt\]/.test(sel)) return chipNodes();
      if (/\[data-cpn\]/.test(sel)) return cpnNodes;
      if (/\[data-i18n\]/.test(sel)) return [];
      if (/\.mode/.test(sel)) return modeNodes;
      return [];
    },
    createElement(tag) { return makeEl(tag); },
    addEventListener() {}
  };

  /* Web Audio 목업 */
  function MockParam(v) { this.value = (v === undefined ? 0 : v); }
  ['setValueAtTime', 'exponentialRampToValueAtTime', 'linearRampToValueAtTime', 'setTargetAtTime',
    'cancelScheduledValues', 'setValueCurveAtTime'].forEach(k => {
    MockParam.prototype[k] = function (v) { if (typeof v === 'number') this.value = v; return this; };
  });
  function MockNode(kind) {
    this.kind = kind; this.type = '';
    this.frequency = new MockParam(440); this.gain = new MockParam(1); this.Q = new MockParam(1);
    this.detune = new MockParam(0); this.playbackRate = new MockParam(1);
    this.threshold = new MockParam(-24); this.knee = new MockParam(30); this.ratio = new MockParam(12);
    this.attack = new MockParam(0.003); this.release = new MockParam(0.25); this.reduction = 0;
    this.buffer = null; this.loop = false;
  }
  MockNode.prototype.connect = function (t) { return t; };
  MockNode.prototype.disconnect = function () {};
  MockNode.prototype.start = function () {};
  MockNode.prototype.stop = function () {};
  MockNode.prototype.setPeriodicWave = function () {};
  function MockAudioContext() { this.currentTime = 0; this.sampleRate = 48000; this.state = 'running'; this.destination = new MockNode('destination'); this.created = []; }
  ['createGain', 'createOscillator', 'createBiquadFilter', 'createBufferSource', 'createDynamicsCompressor',
    'createStereoPanner', 'createDelay', 'createWaveShaper'].forEach(k => {
    MockAudioContext.prototype[k] = function () { this.created.push(k); return new MockNode(k); };
  });
  MockAudioContext.prototype.createBuffer = function (ch, len, rate) {
    const data = new Float32Array(len);
    return { length: len, sampleRate: rate, numberOfChannels: ch, getChannelData: () => data, copyToChannel() {} };
  };
  MockAudioContext.prototype.resume = function () { return Promise.resolve(); };
  MockAudioContext.prototype.close = function () { return Promise.resolve(); };

  const store = new Map();
  const vibrations = [];
  const localStorage = {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: k => { store.delete(k); }
  };

  /* 타이머 — ms 오름차순으로 원하는 만큼만 돌린다 */
  const timers = new Map();
  const intervals = new Map();
  let tid = 1;
  function flush(maxMs) {
    let ran = 0, guard = 0;
    for (;;) {
      if (guard++ > 400) break;
      let pick = null;
      for (const [id, t] of timers) {
        if (t.ms <= maxMs && (!pick || t.ms < pick[1].ms)) pick = [id, t];
      }
      if (!pick) break;
      timers.delete(pick[0]);
      pick[1].fn();
      ran++;
    }
    return ran;
  }
  /* 다음 타이머 한 개만 — 확정 대기(0.9초)와 오픈(0.24초)을 나눠 보기 위한 장치 */
  function flushNext(maxMs) {
    let pick = null;
    for (const [id, t] of timers) {
      if (t.ms <= (maxMs || 100000) && (!pick || t.ms < pick[1].ms)) pick = [id, t];
    }
    if (!pick) return null;
    timers.delete(pick[0]);
    pick[1].fn();
    return pick[1].ms;
  }

  const sandbox = {
    console, Math, Date, JSON, parseInt, parseFloat, isFinite, Number, String, Array, Object, Set, Map,
    document, localStorage,
    AudioContext: MockAudioContext,
    navigator: { vibrate: (p) => { vibrations.push(p); return true; }, share: null },
    sessionStorage: { getItem: () => null, setItem: () => {} },
    setTimeout: (fn, ms) => { const id = tid++; timers.set(id, { fn, ms: ms || 0 }); return id; },
    clearTimeout: (id) => { timers.delete(id); },
    setInterval: (fn, ms) => { const id = tid++; intervals.set(id, { fn, ms }); return id; },
    clearInterval: (id) => { intervals.delete(id); },
    requestAnimationFrame: () => 0,
    addEventListener: () => {},
    location: { search: '', origin: 'https://xaea12.kedheon.com', href: 'https://xaea12.kedheon.com/wolnambbong.html' },
    URLSearchParams: class { get() { return null; } },
    fetch: () => Promise.reject(new Error('offline')),
    module: { exports: {} }
  };
  sandbox.window = sandbox;
  sandbox.window.localStorage = localStorage;
  sandbox.global = sandbox;

  /* SpeechRecognition 목업 — 테스트가 transcript 를 직접 밀어 넣는다 */
  const recs = [];
  class MockSR {
    constructor() { recs.push(this); this.started = 0; this.lang = ''; }
    start() { this.started++; if (this.onstart) this.onstart(); }
    stop() { if (this.onend) this.onend(); }
    abort() { this.aborted = true; if (this.onend) this.onend(); }
    emit(text, isFinal) {
      if (!this.onresult) return;
      const list = Array.isArray(text) ? text : [text];
      const alts = list.map((s, i) => ({ transcript: s, confidence: i ? 0.6 : 0.95 }));
      const r = { isFinal: !!isFinal, length: alts.length, item: (i) => alts[i] };
      alts.forEach((a, i) => { r[i] = a; });
      const results = { 0: r, length: 1, item: (i) => (i === 0 ? r : null) };
      this.onresult({ resultIndex: 0, results });
    }
  }
  if (opts.speech) sandbox.SpeechRecognition = MockSR;

  /* 🔊 TTS(speechSynthesis) 목업 — 말하는 중/끝난 직후를 테스트가 직접 제어한다 */
  let tts = null;
  if (opts.tts) {
    const said = [];
    const syn = {
      speaking: false, cancelled: 0, cur: null,
      cancel() { this.cancelled++; this.speaking = false; },
      speak(u) { said.push(u); this.speaking = true; this.cur = u; },
      getVoices() { return [{ lang: 'ko-KR', name: 'Test Korean' }]; }
    };
    function Utt(text) { this.text = text; this.lang = ''; this.onend = null; this.onerror = null; }
    function end() { syn.speaking = false; const u = syn.cur; if (u && u.onend) u.onend(); }
    function fail() { syn.speaking = false; const u = syn.cur; if (u && u.onerror) u.onerror({ error: 'synthesis-failed' }); }
    sandbox.speechSynthesis = syn;
    sandbox.SpeechSynthesisUtterance = Utt;
    tts = { syn, said, end, fail };
  }

  vm.createContext(sandbox);
  return { sandbox, getEl, store, vibrations, flush, flushNext, recs, timers, modeNodes, MockSR, tts };
}

let pass = 0, fail = 0;
function ok(cond, label, extra) {
  if (cond) { pass++; console.log('  ✓ ' + label); }
  else { fail++; console.log('  ✗ ' + label + (extra !== undefined ? '  → ' + JSON.stringify(extra) : '')); }
}

function boot(env) {
  vm.runInContext(block('corejs'), env.sandbox);
  vm.runInContext(block('uijs'), env.sandbox);
  return { W: env.sandbox.WNB, V: env.sandbox.WNB_VOICE };
}

const KEY = 'wnb.bank_v1';

/* =====================================================================
   [1] 미지원 브라우저 — alert 없이 인라인 안내 · 기본 OFF
   ===================================================================== */
console.log('\n[1] 미지원 브라우저(Pi Browser 등 WebView)');
{
  const env = makeSandbox({ speech: false });
  const { V } = boot(env);
  const mic = env.getEl('#micBtn');
  const toastEl = env.getEl('#toast');
  ok(!!V, 'WNB_VOICE 테스트 핸들 노출');
  ok(V.state().supported === false, 'SpeechRecognition 없음 → supported=false');
  ok(V.state().on === false, '기본값 OFF');
  let threw = false;
  try { mic.onclick(); } catch (e) { threw = true; }
  ok(!threw, '미지원에서 🎙️ 를 눌러도 예외 없음');
  ok(V.state().on === false, '미지원이면 켜지지 않는다');
  ok(/지원하지 않/.test(String(toastEl.innerHTML)), '인라인 토스트로 미지원 안내', String(toastEl.innerHTML).slice(0, 80));
  ok(!/window\.alert|alert\(/.test(block('uijs')), 'alert() 를 쓰지 않는다');
  ok(mic.getAttribute('aria-pressed') === 'false', 'aria-pressed=false 유지');
  /* 게임 중이 아니어도 미지원 안내는 즉시 — 사용자를 기다리게 하지 않는다 */
  ok(env.recs.length === 0, '인식기를 만들지 않는다');
}

/* =====================================================================
   [2] 파서 — 한/영 발음 변형 + 오인식 거르기
   ===================================================================== */
console.log('\n[2] 음성 파서 (한국어·영어)');
const env2 = makeSandbox({ speech: true });
const { W, V } = boot(env2);
const mic = env2.getEl('#micBtn');
const startBtn = env2.getEl('#startBtn');
const actionsHtml = () => String(env2.getEl('#actions').innerHTML);
const msgHtml = () => String(env2.getEl('#msg').innerHTML);
const voxPop = () => env2.getEl('#voxPop');
const rec = () => env2.recs[0];

{
  const cases = [
    ['패스', 'pass'], ['패쓰', 'pass'], ['페스', 'pass'], ['패수', 'pass'], ['패시', 'pass'], ['폐스', 'pass'],
    ['패스해', 'pass'], ['패스요', 'pass'], ['패스할게', 'pass'], ['패스해야지', 'pass'],
    ['다이', 'pass'], ['포기', 'pass'], ['pass', 'pass'], ['Fold!', 'pass'],
    ['콜', 'call'], ['골', 'call'], ['꼴', 'call'], ['코', 'call'], ['걸', 'call'], ['걸기', 'call'], ['베팅', 'call'], ['Call.', 'call'],
    ['하프', 'half'], ['하푸', 'half'], ['하브', 'half'], ['절반', 'half'], ['반', 'half'], ['Half', 'half'],
    ['아도', 'ado'], ['아동', 'ado'], ['하도', 'ado'], ['아더', 'ado'], ['아두', 'ado'], ['올인', 'ado'],
    ['올 인', 'ado'], ['오린', 'ado'], ['올린', 'ado'], ['오링', 'ado'], ['올인해', 'ado'], ['올인요', 'ado'],
    ['아도해', 'ado'], ['아도요', 'ado'],
    ['전액', 'ado'], ['전부', 'ado'], ['ADO', 'ado'], ['Max', 'ado'], ['all in', 'ado'], ['All-In!', 'ado'],
    ['업', 'up'], ['위', 'up'], ['앞', 'up'], ['앱', 'up'], ['높아', 'up'], ['Up', 'up'],
    ['다운', 'down'], ['따운', 'down'], ['다움', 'down'], ['낮아', 'down'], ['아래', 'down'], ['Down', 'down'],
    /* 자연스러운 말투 — 어미(할래요·으로·이요)와 '걸어'류(감사 S5) */
    ['콜이요', 'call'], ['콜요', 'call'], ['패스할래', 'pass'], ['패스할래요', 'pass'], ['다이할래', 'pass'],
    ['하프로', 'half'], ['하프만', 'half'], ['반만', 'half'], ['업으로', 'up'], ['위로', 'up'], ['앞으로', 'up'],
    ['다운으로', 'down'], ['아래로', 'down'], ['걸게', 'call'], ['걸자', 'call'], ['걸어', 'call']
  ];
  let bad = [];
  cases.forEach(([said, want]) => { const p = V.parse(said); if (!p || p.cmd !== want) bad.push([said, want, p && p.cmd]); });
  ok(bad.length === 0, '변형 ' + cases.length + '종이 모두 알맞은 명령으로', bad);

  /* ★ 위험한 오인식 — 이제 '금지어'로 두어 명령이 되지 않는다 */
  const forbid = [['나도', '아도'], ['다음', '다운'], ['어', '업']];
  const leaked = forbid.filter(([said]) => V.parse(said)).map(([said, was]) => [said, was, V.parse(said) && V.parse(said).cmd]);
  ok(leaked.length === 0, '나도·다음·어 같은 오인식은 명령으로 잡지 않는다', leaked);

  const noise = ['패스를 할까', '다운로드', '콜라', '업로드', '하프타임', '코인', '나들이', '', '   ', '그냥 해', 'hello there'];
  const wrongs = noise.map(s => [s, V.parse(s)]).filter(([, r]) => r);
  ok(wrongs.length === 0, '문장 속 단어·다른 말은 걸러진다', wrongs);

  ok(V.parse('어… 콜').cmd === 'call', '감탄사(어)가 섞여도 강한 명령(콜)을 고른다');
  ok(V.parseSeq('어… 콜').map(x => x.cmd).join(',') === 'call', '감탄사는 콜과 함께면 버린다');
  ok(V.parseSeq('걸어') && V.parseSeq('걸어').map(x => x.cmd).join(',') === 'call', '"걸어"는 콜+업으로 쪼개지 않고 call 하나');
  ok(V.parse('패 스').cmd === 'pass', '띄어 쓴 말도 붙여서 읽는다');
  ok(V.parse('파스').cmd === 'pass', '"파스"(흔한 오인식)도 패스');
  ok(V.parse('배스').cmd === 'pass', '"배스"도 패스');
  ok(V.parse('다운 파스').cmd === 'down', '약한 "파스"는 강한 명령(다운)에 양보');
  ok(V.parse('콜 파스') && V.parse('콜 파스').cmd === 'call', '"콜 파스" → 강한 콜이 이긴다');
  ok(V.parse('올 인').cmd === 'ado' && V.parse('올인').cmd === 'ado', '"올 인"(두 어절)·"올인" 모두 아도');
  ok(V.parse('패스해').cmd === 'pass' && V.parse('패스요').cmd === 'pass', '해요체로 붙여 말해도 패스');
  ok(V.parse('아도요').cmd === 'ado' && V.parse('올인해').cmd === 'ado', '아도요·올인해도 아도');

  /* 방향 + 베팅 한 문장 */
  ok(V.parseSeq('업 아도').map(x => x.cmd).join(',') === 'up,ado', '"업 아도" → up, ado', V.parseSeq('업 아도'));
  ok(V.parseSeq('다운 하프').map(x => x.cmd).join(',') === 'down,half', '"다운 하프" → down, half');
  ok(V.parseSeq('업 콜').map(x => x.cmd).join(',') === 'up,call', '"업 콜" → up, call');
  ok(V.parseSeq('업아도').map(x => x.cmd).join(',') === 'up,ado', '붙여 말한 "업아도"도 나눈다');
  ok(V.parseSeq('다운하프').map(x => x.cmd).join(',') === 'down,half', '붙여 말한 "다운하프"도 나눈다');
  ok(V.parseSeq('업로드') === null && V.parseSeq('다운로드') === null, '업로드·다운로드는 여전히 걸러진다');
}

/* =====================================================================
   [3] 토글 · 가드
   ===================================================================== */
console.log('\n[3] 🎙️ 토글 · 상태 가드');
{
  ok(V.state().supported === true, 'SpeechRecognition 있음 → supported=true');
  ok(rec() === undefined, '켜기 전에는 인식기를 만들지 않는다');
  const r0 = V.run(V.parse('패스'));
  ok(r0 === false, '꺼진 상태의 명령은 무시');
  mic.onclick();
  ok(V.state().on === true, '🎙️ 를 누르면 ON');
  ok(mic.getAttribute('aria-pressed') === 'true', 'aria-pressed=true');
  ok(mic.classList.contains('on'), '헤더 버튼이 켜짐 표시(.on)');
  ok(!!rec(), '인식기 생성');
  ok(rec().started >= 1, '인식 시작(start 호출)');
  ok(rec().continuous === true && rec().interimResults === true, '연속 인식 + 중간 결과');
  ok(rec().lang === 'ko-KR', '한국어 사전이면 ko-KR');
  mic.onclick();
  ok(V.state().on === false && rec().aborted === true, '다시 누르면 OFF + 인식 중단');
  mic.onclick();                       /* 이후 테스트를 위해 다시 켬 */
}

function freshStart(seed, mode) {
  env2.getEl('#restartBtn').onclick();
  if (mode !== undefined) env2.modeNodes[mode === 'ai' ? 1 : 0].onclick();
  env2.store.set(KEY, JSON.stringify({ init: true, chips: 50000, seedDay: '', grade: 0 }));
  if (seed !== undefined) env2.sandbox.Math.random = W.mulberry32(seed * 7919 + 13);
  startBtn.onclick();
}

{
  freshStart(3);
  ok(V.gate() === '', '내 차례·베팅 단계 → 통과', V.gate());
  ok(V.phase() === 'bet', '베팅 단계');

  /* 모달이 열려 있으면 무시 */
  env2.getEl('#sheet').classList.add('on');
  ok(V.gate() === 'ui', '설정 시트가 열려 있으면 막힘');
  const before = actionsHtml();
  ok(V.run(V.parse('콜')) === false && actionsHtml() === before, '모달 중 콜 → 아무 일 없음');
  env2.getEl('#sheet').classList.remove('on');

  /* 입력칸 포커스면 무시 */
  env2.sandbox.document.activeElement = { tagName: 'INPUT' };
  ok(V.gate() === 'ui', '입력칸에 포커스가 있으면 막힘');
  env2.sandbox.document.activeElement = { tagName: 'BUTTON' };
  ok(V.gate() === '', '버튼 포커스는 막지 않는다');
  env2.sandbox.document.activeElement = null;

  /* 베팅 단계가 아니면(쪼기) 무시 */
  V.run(V.parse('콜'));
  ok(V.phase() === 'peek', '콜 → 곧바로 쪼기 단계(패를 폄)');
  ok(V.gate() === 'phase', '쪼기 단계에서는 명령을 받지 않는다');
  ok(V.run(V.parse('패스')) === false, '쪼기 중 패스 → 무시');
  env2.flush(400);                     /* 240ms 오픈 + 420ms 결과 연출 */
  ok(V.phase() === 'result' || V.phase() === 'bet', '오픈 뒤 결과/다음 판으로 진행', V.phase());
}

{
  /* AI 차례 — 내 차례가 아니면 무시 */
  freshStart(11, 'ai');
  V.run(V.parse('콜'));
  env2.flush(500);                            /* 240 오픈 + 420 결과 문구 */
  let tries = 0;
  while (V.gate() === 'phase' && tries++ < 12) env2.flushNext(3000);   /* 연출 타이머를 하나씩 */
  const turnState = V.gate();
  ok(turnState === 'turn', 'AI 차례에는 음성 명령을 받지 않는다', turnState);
  const beforeAi = msgHtml();
  ok(V.run(V.parse('콜')) === false, 'AI 차례의 콜은 무시');
  ok(msgHtml() === beforeAi, 'AI 차례에 화면이 바뀌지 않는다');
  env2.flush(3000);                    /* AI 가 한 판 두고 오면 내 차례로 돌아온다 */
  ok(V.gate() === '' || V.phase() === 'result' || V.phase() === 'peek', 'AI 판이 이어져도 흐름은 유지', [V.gate(), V.phase()]);
}

/* =====================================================================
   [4] 실행 — 패스 · 콜 · 하프 · 아도 · 업/다운
   ===================================================================== */
console.log('\n[4] 실행');
function findHand(pred, maxSeed) {
  for (let s = 1; s <= (maxSeed || 120); s++) {
    freshStart(s);
    if (pred()) return s;
  }
  return 0;
}

{
  /* 패스 */
  const s = findHand(() => /id="betBtn"/.test(actionsHtml()) && !/id="upBtn"/.test(actionsHtml()));
  ok(!!s, '베팅 가능한 판을 찾았다', s);
  const g = V.gate();
  ok(g === '', '가드 통과', g);
  V.run(V.parse('패스'));
  ok(/🙅/.test(msgHtml()) && /패스|PASS/.test(msgHtml()), '패스 → 패스 연출', msgHtml().slice(0, 70));
  ok(V.phase() === 'result', '패스는 베팅 단계를 끝낸다');
}

{
  /* 콜 = 현재 설정 금액(기본 최소) → 바로 오픈 */
  const s = findHand(() => /id="betBtn"/.test(actionsHtml()) && !/id="upBtn"/.test(actionsHtml()));
  const L = V.limits();
  const pot = Number(String(env2.getEl('#potVal').textContent).replace(/,/g, ''));
  V.run(V.parse('콜'));
  ok(V.phase() === 'peek', '콜 → 즉시 쪼기(오픈 준비)');
  ok(env2.getEl('#peekHint').style.display === 'flex', '쪼기 안내 노출');
  ok(msgHtml().indexOf(String(L.min).replace(/\B(?=(\d{3})+(?!\d))/g, ',')) >= 0, '기본 금액으로 걸었다', msgHtml().slice(0, 90));
  ok(pot > 0 && L.min >= 1, '판돈·최소 베팅 유효', [pot, L.min]);
  env2.flush(400);
  ok(V.phase() === 'result', '베팅 후 0.24초 뒤 자동 오픈 → 결과', V.phase());
}

{
  /* 하프 = 판돈의 50%(1,000 단위) */
  findHand(() => /id="betBtn"/.test(actionsHtml()) && !/id="upBtn"/.test(actionsHtml()));
  const L = V.limits();
  const pot = Number(String(env2.getEl('#potVal').textContent).replace(/,/g, ''));
  const want = Math.max(L.min, Math.min(L.max, Math.round(pot * 0.5 / 1000) * 1000));
  V.run(V.parse('하프'));
  const wantTxt = String(want).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  ok(V.phase() === 'peek', '하프 → 즉시 쪼기');
  ok(msgHtml().indexOf(wantTxt) >= 0, '판돈 50% 금액으로 걸었다', [msgHtml().slice(0, 90), wantTxt]);
  env2.flush(400);
}

{
  /* 아도 — 0.9초 확정 대기 + 취소 */
  findHand(() => /id="betBtn"/.test(actionsHtml()) && !/id="upBtn"/.test(actionsHtml()));
  const L = V.limits();
  V.run(V.parse('아도'));
  ok(V.phase() === 'bet', '아도는 즉시 걸지 않는다(확정 대기)');
  ok(voxPop().classList.contains('cd'), '확정 대기 표시(.cd) — 남은 시간 막대');
  ok(voxPop().classList.contains('on'), '화면에 안내가 떠 있다');
  ok(V.state().cd !== null, '확정 대기 상태 보관');
  env2.getEl('#voxCancel').onclick();
  ok(V.state().cd === null, '[취소] 로 확정 대기 해제');
  env2.flush(1200);
  ok(V.phase() === 'bet', '취소하면 베팅되지 않는다', V.phase());

  /* 다시 아도 → 0.9초 뒤 확정 → 바로 오픈 */
  V.run(V.parse('아도'));
  ok(V.phase() === 'bet', '재시도 대기');
  env2.flush(880);
  ok(V.phase() === 'bet', '0.88초까지는 아직 확정 전');
  const waited = env2.flushNext(1000);
  ok(waited === 900, '0.9초 타이머로 확정', waited);
  ok(V.phase() === 'peek', '0.9초 뒤 아도 확정 + 오픈 준비', V.phase());
  ok(msgHtml().indexOf(String(L.max).replace(/\B(?=(\d{3})+(?!\d))/g, ',')) >= 0, '아도 = 테이블 MAX 금액', [msgHtml().slice(0, 90), L.max]);
  env2.flush(400);
  ok(V.phase() === 'result', '아도도 곧바로 패를 편다');
}

{
  /* 아도 확정 대기 중 다른 명령 — 대기를 물리고 그 명령을 실행 */
  findHand(() => /id="betBtn"/.test(actionsHtml()) && !/id="upBtn"/.test(actionsHtml()));
  V.run(V.parse('아도'));
  ok(V.state().cd !== null, '아도 대기 중');
  V.run(V.parse('패스'));
  ok(V.state().cd === null, '다른 명령이 들어오면 대기 해제');
  ok(V.phase() === 'result' && /🙅/.test(msgHtml()), '그 명령(패스)을 실행', V.phase());
}

/* =====================================================================
   [4b] 땡 판 2단계 — 방향 선택 → 베팅
   ===================================================================== */
console.log('\n[4b] 땡 판 2단계 (업·다운 → 콜·하프·아도)');
function findPairHand() { return findHand(() => /id="upBtn"/.test(actionsHtml()), 240); }
function pairHand() { return findPairHand(); }
const voxTxt = () => String(env2.getEl('#voxTxt').textContent);
const money = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

{
  /* ① 방향 없이 콜 → 실행 안 됨(금액만 예약) */
  const s = pairHand();
  ok(!!s, '땡 판을 찾았다', s);
  const before = actionsHtml();
  ok(V.run(V.parse('콜')) === false, '방향 없이 콜 → 실행 안 됨');
  ok(V.phase() === 'bet', '베팅되지 않았다');
  ok(V.pairDir() === null, '방향도 잡히지 않았다');
  ok(/먼저 업·다운/.test(voxTxt()), '먼저 방향을 부르라고 안내', voxTxt());
  ok(!!V.state().hold && V.state().hold.cmd === 'call', '금액은 예약해 둔다(먹통 방지)', V.state().hold);
  ok(actionsHtml() === before, '화면은 그대로');
  V.state().hold = null;                 /* 예약을 지우고 '방향만' 흐름을 이어 본다 */

  /* 약한 감탄사가 방향으로 오인되지 않는다 */
  ok(V.run(V.parse('어… 콜')) === false, '"어… 콜"은 업 선택이 아니다');
  ok(V.pairDir() === null, '어 → 업 으로 잡히지 않음');
  V.state().hold = null;

  /* ② 업 → 방향만 선택 (베팅 없음) */
  ok(V.run(V.parse('업')) === true, '업 명령 접수');
  ok(V.phase() === 'bet', '업은 베팅하지 않는다(2단계)');
  ok(V.pairDir() === 'up', 'ui.pairDir = up', V.pairDir());
  ok(/class="go up is-selected"[^>]*id="upBtn"/.test(actionsHtml()), '업 버튼에 .is-selected', actionsHtml().slice(0, 160));
  ok(/id="upBtn"[^>]*aria-pressed="true"|aria-pressed="true"[^>]*id="upBtn"/.test(actionsHtml()), '업 버튼 aria-pressed=true');
  ok(/✓/.test(actionsHtml()), '선택 배지(✓)');
  ok(/업 선택됨/.test(voxTxt()), '알약: 업 선택됨', voxTxt());
  ok(/콜|하프|아도/.test(voxTxt()), '다음에 부를 말을 안내');

  /* 칩을 바꿔도 선택 표시 유지 */
  env2.getEl('#actions');
  const chipNodes = [];
  const re = /data-amt="(\d+)"/g; let m2; const html = actionsHtml();
  while ((m2 = re.exec(html))) chipNodes.push(m2[1]);
  ok(chipNodes.length >= 1, '칩 금액이 화면에 있다', chipNodes);

  /* ③ 하프 → 고른 방향으로 베팅 + 오픈 */
  const L = V.limits();
  const pot = V.pot();
  const want = Math.max(L.min, Math.min(L.max, Math.round(pot * 0.5 / 1000) * 1000));
  ok(V.run(V.parse('하프')) === true, '하프 접수');
  ok(V.phase() === 'peek', '하프 → 방향 베팅 + 바로 쪼기', V.phase());
  ok(msgHtml().indexOf(money(want)) >= 0, '판돈 50% 금액', [msgHtml().slice(0, 90), money(want)]);
  ok(/↑/.test(msgHtml()) && /업/.test(msgHtml()), '업 방향이 화면에 남는다', msgHtml().slice(0, 90));
  ok(V.pairDir() === 'up', '베팅 뒤에도 선택 방향 유지(패 표시용)');
  env2.flush(400);
  ok(V.phase() === 'result', '오픈 → 결과', V.phase());
}

{
  /* ④ 다운 → 아도: 0.9초 확정 대기 뒤 다운으로 전액 */
  const s = pairHand();
  ok(!!s, '땡 판(2)', s);
  ok(V.run(V.parse('다운')) === true, '다운 접수');
  ok(V.phase() === 'bet' && V.pairDir() === 'down', '다운 선택됨', [V.phase(), V.pairDir()]);
  ok(/class="go down is-selected"/.test(actionsHtml()), '다운 버튼 선택 표시');
  ok(/다운 선택됨/.test(voxTxt()), '알약: 다운 선택됨', voxTxt());

  const L = V.limits();
  ok(V.run(V.parse('아도')) === true, '아도 접수');
  ok(V.phase() === 'bet', '아도는 즉시 걸지 않는다');
  ok(V.state().cd !== null && V.state().cd.dir === 'down', '확정 대기에 방향이 함께 보관됨');
  ok(/↓/.test(voxTxt()) || /다운/.test(voxTxt()), '확정 대기 안내에 방향 표시', voxTxt());
  env2.flush(880);
  ok(V.phase() === 'bet', '0.88초까지는 확정 전');
  ok(env2.flushNext(1000) === 900, '0.9초 타이머');
  ok(V.phase() === 'peek', '0.9초 뒤 다운 아도 베팅 + 오픈', V.phase());
  ok(msgHtml().indexOf(money(L.max)) >= 0 && /↓/.test(msgHtml()), '전액 + 다운 방향', msgHtml().slice(0, 90));
  env2.flush(400);
}

{
  /* ⑤ "업 아도" 한 번에 — 앞은 방향, 뒤는 베팅 */
  const s = pairHand();
  ok(!!s, '땡 판(3)', s);
  const L5 = V.limits();
  ok(V.run(V.parse('업 아도')) === true, '한 문장 접수');
  ok(V.pairDir() === 'up', '앞부분이 방향을 잡았다', V.pairDir());
  ok(V.phase() === 'bet', '아직 베팅 전(아도 대기)');
  ok(V.state().cd !== null && V.state().cd.dir === 'up', '아도 대기에 방향 up');
  env2.flush(880);
  ok(V.phase() === 'bet', '0.88초까지는 확정 전');
  ok(env2.flushNext(1000) === 900, '0.9초 타이머');
  ok(V.phase() === 'peek', '한 문장으로 업 아도 완료', V.phase());
  ok(/↑/.test(msgHtml()) && msgHtml().indexOf(money(L5.max)) >= 0, '업 방향 + 전액', msgHtml().slice(0, 90));
  env2.flush(400);
}

{
  /* ⑥ "다운하프" 붙여 말해도 방향+베팅 */
  const s = pairHand();
  ok(!!s, '땡 판(4)', s);
  ok(V.run(V.parse('다운하프')) === true, '붙여 말한 한 문장 접수');
  ok(V.phase() === 'peek', '다운 + 하프 베팅', V.phase());
  ok(/↓/.test(msgHtml()), '다운 방향 표시');
  env2.flush(400);
}

{
  /* ⑦ 인식 후보 2·3순위 — 1순위가 오인식이어도 정답 후보로 실행 */
  const s = pairHand();
  ok(!!s, '땡 판(5)', s);
  rec().emit('업', true);
  ok(V.pairDir() === 'up', '1순위 "업" → 방향 선택');
  rec().emit(['물', '흘', '하프'], true);     /* 1·2순위는 명령 아님, 3순위가 하프 */
  ok(V.phase() === 'peek', '3순위 후보(하프)로 베팅', V.phase());
  ok(/↑/.test(msgHtml()), '업 방향 유지');
  env2.flush(400);
}

{
  /* ⑧ 방향 없이 하프·아도도 거부 */
  const s = pairHand();
  ok(!!s, '땡 판(6)', s);
  ok(V.run(V.parse('하프')) === false, '방향 없이 하프 → 거부');
  ok(/먼저 업·다운/.test(voxTxt()), '하프에도 방향 안내');
  ok(V.run(V.parse('아도')) === false, '방향 없이 아도 → 거부');
  ok(V.state().cd === null, '아도 확정 대기도 열리지 않는다');
  ok(V.phase() === 'bet', '베팅 없음');
}

{
  /* 땡이 아닌 판에서 업 → 안내만, 베팅 없음 */
  findHand(() => /id="betBtn"/.test(actionsHtml()) && !/id="upBtn"/.test(actionsHtml()));
  const okRun = V.run(V.parse('업'));
  ok(okRun === false, '땡이 아닌 판의 업은 실행되지 않는다');
  ok(V.phase() === 'bet', '베팅되지 않음');
  ok(/땡 판|pair/.test(String(env2.getEl('#voxTxt').textContent)), '업·다운은 땡에서만 된다고 알린다', env2.getEl('#voxTxt').textContent);
}

/* =====================================================================
   [5] 실제 인식 이벤트 경로 (onresult → 명령 실행)
   ===================================================================== */
console.log('\n[5] 인식 이벤트 → 실행');
{
  findHand(() => /id="betBtn"/.test(actionsHtml()) && !/id="upBtn"/.test(actionsHtml()));
  const before = msgHtml();
  rec().emit('잘 안 들리는데', true);            /* 명령이 아니면 무시 */
  ok(msgHtml() === before && V.phase() === 'bet', '명령이 아닌 말은 흘려보낸다');
  rec().emit('패스', true);
  ok(V.phase() === 'result', '최종 결과 "패스" → 패스 실행', V.phase());
  /* 중간·최종 중복 — 같은 말이 두 번 들어와도 한 번만 */
  findHand(() => /id="betBtn"/.test(actionsHtml()) && !/id="upBtn"/.test(actionsHtml()));
  rec().emit('콜', false);
  const afterInterim = V.phase();
  rec().emit('콜', true);
  ok(afterInterim === 'peek' && V.phase() === 'peek', '중간 결과로 먼저 잡아도 한 번만 처리', [afterInterim, V.phase()]);
  env2.flush(400);
}

/* =====================================================================
   [5b] 🔊 TTS 자기 목소리 에코 차단 — 말하는 중·직후의 인식 결과는 버린다
   ===================================================================== */
console.log('\n[5b] 🔊 TTS 에코 차단');
{
  const env3 = makeSandbox({ speech: true, tts: true });
  const B = boot(env3);
  const W3 = B.W, V3 = B.V;
  const R3 = () => env3.recs[0];
  const A3 = () => String(env3.getEl('#actions').innerHTML);
  const M3 = () => String(env3.getEl('#msg').innerHTML);
  env3.modeNodes[0].onclick();                    /* 솔로 */
  env3.getEl('#micBtn').onclick();                /* 🎙️ ON */
  ok(V3.state().on === true, '음성 ON');
  let seed3 = 0;
  for (let s = 1; s <= 80; s++) {
    env3.getEl('#restartBtn').onclick();
    env3.store.set(KEY, JSON.stringify({ init: true, chips: 50000, seedDay: '', grade: 0 }));
    env3.sandbox.Math.random = W3.mulberry32(s * 7919 + 13);
    env3.getEl('#startBtn').onclick();
    if (/id="betBtn"/.test(A3()) && !/id="upBtn"/.test(A3())) { seed3 = s; break; }
  }
  ok(seed3 > 0 && V3.gate() === '', '내 차례·베팅 단계', [seed3, V3.gate()]);

  /* ① 발화 시작 — "콜!" 하는 순간 2.2초 에코 구간 */
  const said0 = env3.tts.said.length;
  V3.voice.call();
  ok(env3.tts.said.length === said0 + 1, 'TTS 발화 시작(speak 호출)', env3.tts.said.map(u => u.text));
  ok(V3.voice.isSpeaking() === true, 'isSpeaking = true (발화 중)');
  ok(V3.state().muteUntil - Date.now() > 400, '발화 시작 → 에코 안전 구간(0.6초)', V3.state().muteUntil - Date.now());
  const ph0 = V3.phase(), msg0 = M3();
  R3().emit('패스', true);                        /* 마이크가 게임 목소리를 되받은 상황 */
  ok(V3.phase() === ph0 && M3() === msg0, '발화 중 되받은 "패스" → 완전 폐기', [V3.phase(), M3().slice(0, 40)]);

  /* ② 발화 끝 — 직후 0.95초도 에코 구간 */
  env3.tts.end();
  ok(V3.voice.isSpeaking() === false, '발화가 끝나면 isSpeaking = false');
  ok(V3.state().muteUntil - Date.now() > 300, '끝난 직후 → 0.95초 에코 구간', V3.state().muteUntil - Date.now());
  R3().emit('패스', true);
  ok(V3.phase() === 'bet', '끝난 직후 되받은 "패스"도 무시', V3.phase());

  /* ③ 에코 구간이 지나면 정상 동작 */
  V3.state().muteUntil = 0;
  R3().emit('패스', true);
  ok(V3.phase() === 'result', '에코 구간이 지나면 같은 "패스"가 정상 실행', V3.phase());

  /* ④ 내 차례가 아닐 때(쪼기 단계) 들린 명령은 lastFire 를 오염시키지 않는다 */
  let tries3 = 0, ready3 = false;
  while (tries3++ < 20 && !ready3) {
    if (V3.gate() === '' && /id="betBtn"/.test(A3())) ready3 = true;
    else if (V3.gate() === '') V3.run(V3.parse('패스'));
    if (!ready3) env3.flush(4000);
  }
  if (ready3) {
    V3.run(V3.parse('콜'));
    ok(V3.phase() === 'peek', '쪼기 단계로 넘어감');
    V3.state().lastFire = { key: '', at: 0 };
    R3().emit('패스', true);
    ok(V3.state().lastFire.key === '', '차례 아닐 때 들린 명령은 lastFire 를 오염시키지 않는다', V3.state().lastFire);
    ok(V3.phase() === 'peek', '쪼기 단계에서 베팅되지 않는다', V3.phase());
    env3.flush(400);
  } else {
    ok(false, '쪼기 단계로 넘어감', V3.gate());
  }

  /* ⑤ 게임·AI 의 TTS 도 같은 에코 구간을 연다 */
  env3.modeNodes[1].onclick();                    /* AI 3인 */
  env3.getEl('#restartBtn').onclick();
  env3.store.set(KEY, JSON.stringify({ init: true, chips: 50000, seedDay: '', grade: 0 }));
  env3.sandbox.Math.random = W3.mulberry32(777);
  env3.getEl('#startBtn').onclick();
  let awake = 0;
  while (V3.gate() !== '' && awake++ < 12) env3.flush(4000);
  if (V3.gate() === '') V3.run(V3.parse('패스'));  /* 내 몫을 말하고 넘긴다 */
  const saidAi = env3.tts.said.length;
  env3.flush(6000);
  ok(env3.tts.said.length > saidAi, 'AI 차례에도 콜·패스·올인을 TTS 로 말한다(에코원)', env3.tts.said.length - saidAi);
  ok(V3.state().muteUntil > 0, '그 발화도 에코 뮤트 시각을 남긴다');
}

/* =====================================================================
   [5c] 판돈이 커져 하프가 MAX 를 넘는 판 — 버튼·음성 모두 같은 보정값
   ===================================================================== */
console.log('\n[5c] 하프 한도 초과 — 버튼/음성 같은 금액');
{
  const anteSeg = env2.getEl('#anteSeg');
  const chipAmts = () => {
    const out = []; const re = /data-amt="(\d+)"/g; const h = actionsHtml(); let m2;
    while ((m2 = re.exec(h))) out.push(+m2[1]);
    return out;
  };
  ok(!!anteSeg && anteSeg.children.length >= 3, '앤티 선택 버튼(1,000·2,000·5,000)', anteSeg && anteSeg.children.length);
  env2.modeNodes[1].onclick();                    /* AI 3인 */
  env2.getEl('#restartBtn').onclick();
  if (anteSeg.children[2]) anteSeg.children[2].onclick();   /* 앤티 5,000 */
  env2.store.set(KEY, JSON.stringify({ init: true, chips: 50000, seedDay: '', grade: 0 }));
  env2.sandbox.Math.random = W.mulberry32(20261205);
  env2.getEl('#startBtn').onclick();

  let hit = null, guard = 0;
  while (guard++ < 60 && !hit) {
    if (V.gate() === '') {
      const L0 = V.limits(), p0 = V.pot();
      if (/id="betBtn"/.test(actionsHtml()) && p0 * 0.5 >= L0.max && L0.max > L0.min) {
        hit = { L: L0, pot: p0 };
        break;
      }
      V.run(V.parse('패스'));                     /* 일반·땡 판 모두 패스로 다음 판 */
    }
    env2.flush(5000);
  }
  ok(!!hit, '판돈 절반 ≥ MAX 인 판에 도달', hit && [hit.pot, hit.L]);

  if (hit) {
    const L = V.limits(), pot = V.pot();
    const half = W.halfBetAmount(pot, L);
    const raw = Math.round(pot * 0.5 / 1000) * 1000;
    ok(raw >= L.max && L.max > L.min, '이 판은 보고된 엣지 케이스(판돈 절반 ≥ MAX)', [pot, L.max, raw]);
    ok(half === Math.round(L.max * 0.5 / 1000) * 1000, '하프 = MAX 의 절반', [half, L.max]);
    ok(half < L.max && half >= L.min, '하프가 올인(MAX)과 구분된다', [half, L.min, L.max]);
    const amts = chipAmts();
    ok(amts.indexOf(L.min) >= 0 && amts.indexOf(half) >= 0 && amts.indexOf(L.max) >= 0,
      '화면에 최소·하프·올인 세 금액이 모두 있다', amts);
    ok(/<span>하프<\/span>/.test(actionsHtml()), '하프 라벨이 사라지지 않는다', actionsHtml().slice(0, 140));

    /* 음성 "하프" 도 버튼과 같은 금액 */
    ok(V.run(V.parse('하프')) === true, '음성 하프 접수');
    ok(V.phase() === 'peek', '하프 → 베팅 + 쪼기', V.phase());
    ok(msgHtml().indexOf(money(half)) >= 0, '음성 하프 금액 = 버튼과 같은 ' + money(half), [msgHtml().slice(0, 90), money(half)]);
    env2.flush(400);
  }
}

/* =====================================================================
   [5d] 🔊 결과 멘트 정리 — '승리!'·'아이고…' 음성/말풍선 없음
   ===================================================================== */
console.log('\n[5d] 결과 멘트 — 승리·아이고 없음');
{
  const env4 = makeSandbox({ speech: true, tts: true });
  const B4 = boot(env4);
  const V4 = B4.V, W4 = B4.W;
  const A4 = () => String(env4.getEl('#actions').innerHTML);
  ok(typeof V4.voice.win === 'undefined', 'VOICE.win 제거됨');
  ok(typeof V4.voice.lose === 'undefined', 'VOICE.lose 제거됨');
  ok(!/VOICE\.win\(/.test(block('uijs')) && !/VOICE\.lose\(/.test(block('uijs')), '게임 코드에 VOICE.win/lose 호출 없음');
  ok(!/kind === 'win'|kind === 'lose'/.test(block('uijs')), 'sayTextOf 에 승리·아이고 분기 없음');

  /* 솔로 — 패스(폰) 결과에서도 TTS·말풍선이 조용하다 */
  env4.modeNodes[0].onclick();
  env4.getEl('#micBtn').onclick();              /* 🎙️ ON — 음성이 켜져야 예전 증상이 재현된다 */
  let seed4 = 0;
  for (let s = 1; s <= 80; s++) {
    env4.getEl('#restartBtn').onclick();
    env4.store.set(KEY, JSON.stringify({ init: true, chips: 50000, seedDay: '', grade: 0 }));
    env4.sandbox.Math.random = W4.mulberry32(s * 613 + 7);
    env4.getEl('#startBtn').onclick();
    if (/id="betBtn"/.test(A4()) && !/id="upBtn"/.test(A4())) { seed4 = s; break; }
  }
  ok(seed4 > 0 && V4.gate() === '', '패스할 수 있는 판', [seed4, V4.gate()]);
  if (seed4) {
    const before4 = env4.tts.said.length;
    env4.getEl('#barkBox').innerHTML = '';
    V4.run(V4.parse('패스'));
    env4.flush(600);                            /* 결과 연출(420ms) 지나VOICE 호출까지 */
    const said4 = env4.tts.said.slice(before4).map(u => u.text).join(' ');
    ok(!/승리|아이고|Win!|Oops/.test(said4), '패스 결과 TTS 에 승리·아이고 없음', said4);
    ok(!/승리|아이고|Win!|Oops/.test(String(env4.getEl('#barkBox').innerHTML)), '결과 말풍선에 승리·아이고 없음', String(env4.getEl('#barkBox').innerHTML).slice(0, 60));
  }

  /* 좌석별 음색 — 0번은 원음, 나머지는 자리마다 다른 톤 — 전체 1.25배속(2026-12-13) */
  ok(/u\.rate = \(\(diff && tone\.altRate\)/.test(block('uijs')), '좌석별 rate 적용 (× 1.25 배속)');
  ok(/var SPEAK_RATE = 1\.25/.test(block('uijs')), '음성 1.25배속 상수');
  ok(/u\.pitch = \(diff && tone\.altPitch\)/.test(block('uijs')), '좌석별 pitch 적용');
  ok(!/u\.rate = 1\.0[68]/.test(block('uijs')), '예전 1.08 가속 규정 제거');
  /* 고품질 음성 우선 + 없으면 voice 미지정 */
  ok(/natural/.test(block('uijs')) && /samsung/.test(block('uijs')) && /yuna/.test(block('uijs')), 'Natural·Google·Yuna·Samsung 등 고품질 음성 우선순위');
  ok(/if \(vsel && vsel\.voice\) u\.voice = vsel\.voice/.test(block('uijs')), '쓸 만한 음성이 있을 때만 u.voice 지정');
  ok(typeof V4.voice.ppong === 'undefined', 'VOICE.ppong 제거됨');
  ok(!/kind === 'ppong'/.test(block('uijs')), "sayTextOf 에 '뽕!' 분기 없음");
}

/* =====================================================================
   [5e] 🔊 좌석별 목소리 구분 — '내 목소리'와 다른 플레이어가 갈린다 (2026-12-08)
   ===================================================================== */
console.log('\n[5e] 좌석별 음색 · 남/여 음성 배정');
{
  const env5 = makeSandbox({ speech: true, tts: true });
  const B5 = boot(env5);
  const V5 = B5.V, W5 = B5.W;
  const said5 = () => env5.tts.said;
  const lastU = () => said5()[said5().length - 1];
  const voices5 = (list) => { env5.tts.syn.getVoices = () => list; };
  const ui5 = block('uijs');

  /* 소스 — 좌석 프로파일·성별 힌트·'뽕' 제거 */
  ok(/var SEAT_TONE = \[/.test(ui5), '좌석별 음색 표(SEAT_TONE)');
  ok(/pitch: 1\.26/.test(ui5) && /pitch: 0\.76/.test(ui5) && /pitch: 1\.32/.test(ui5), '여자 1.26 · 굵은 남자 0.76 · 하이톤 1.32');
  ok(/injoon/.test(ui5) && /sunhi/.test(ui5) && /'male'/.test(ui5) && /'female'/.test(ui5), '남/여 음성 힌트 목록');
  ok(!/ppong: function/.test(ui5) && !/VOICE\.ppong\(\)/.test(ui5), "VOICE 에 '뽕!' 메서드·호출 없음");

  /* ① 고품질 음성이 하나뿐(안드로이드 크롬과 같은 상황) — 음정·속도로 갈린다 */
  voices5([{ lang: 'ko-KR', name: 'Google 한국의' }]);
  const seatTone = (seat) => {
    V5.voice.call(seat);
    env5.flush(100);            /* 발화 중이면 60ms 뒤로 미뤄지므로 한 박자 돌린다 */
    const u = lastU();
    return { rate: u.rate, pitch: u.pitch, voice: u.voice && u.voice.name };
  };
  const t0 = seatTone(0), t1 = seatTone(1), t2 = seatTone(2), t3 = seatTone(3), t4 = seatTone(4), t5 = seatTone(5);
  const near = (x, y) => Math.abs(x - y) < 0.001;
  ok(near(t0.rate, 1.25) && t0.pitch === 1.0, '좌석 0(나) = 1.25배속·원음 1.25/1.0', t0);
  ok(near(t1.rate, 1.2875) && t1.pitch === 1.26, '좌석 1 = 밝은 여자 톤 1.29/1.26', t1);
  ok(near(t2.rate, 1.175) && t2.pitch === 0.76, '좌석 2 = 굵은 남자 톤 1.175/0.76', t2);
  ok(t3.pitch === 1.15 && t4.pitch === 0.86 && t5.pitch === 1.32, '좌석 3·4·5 = 밝은·중후한·하이톤', [t3.pitch, t4.pitch, t5.pitch]);
  ok(new Set([t0.pitch, t1.pitch, t2.pitch, t3.pitch, t4.pitch, t5.pitch]).size === 6, '여섯 자리가 모두 다른 음정');  ok(t0.voice === 'Google 한국의' && t0.voice === t1.voice, '음성 1개 → 같은 음성을 쓰되 톤으로 갈린다', [t0.voice, t1.voice]);

  /* ② 남/여 음성이 함께 있으면 성별에 맞는 음성을 먼저 배정한다 (구형 Heami 는 제외) */
  voices5([
    { lang: 'ko-KR', name: 'Microsoft SunHi Online (Natural)' },
    { lang: 'ko-KR', name: 'Microsoft InJoon Online (Natural)' },
    { lang: 'ko-KR', name: 'Microsoft Hyunsu Online (Natural)' },
    { lang: 'ko-KR', name: 'Microsoft Heami' }
  ]);
  const g0 = seatTone(0), g1 = seatTone(1), g2 = seatTone(2);
  ok(/InJoon/.test(g0.voice || ''), '좌석 0 = 남성 음성(InJoon)', g0.voice);
  ok(/SunHi/.test(g1.voice || ''), '좌석 1 = 여성 음성(SunHi)', g1.voice);
  ok(/Hyunsu/.test(g2.voice || ''), '좌석 2 = 다른 남성 음성(Hyunsu)', g2.voice);
  ok(g0.voice !== g1.voice && g0.voice !== g2.voice && g1.voice !== g2.voice, '0·1·2번 음성이 서로 다르다', [g0.voice, g1.voice, g2.voice]);
  ok(g0.pitch === 1.0 && g2.pitch === 0.84, '남성 음성이 갈려도 굵은 톤 유지(좌석 2 = 0.84)', [g0.pitch, g2.pitch]);
  ok(g1.pitch > 1.0, '1번은 여전히 높은 톤', g1.pitch);
  const names5 = [0, 1, 2, 3, 4, 5].map(s => seatTone(s).voice || '');
  ok(names5.every(n => !/Heami/.test(n)), '구형 기계음(Heami)은 절대 고르지 않는다', names5);

  /* ③ 실제 판 — AI 차례의 목소리는 내 것과 다르다(S.turn 을 그대로 읽는다) */
  voices5([{ lang: 'ko-KR', name: 'Google 한국의' }]);
  env5.modeNodes[1].onclick();                    /* AI 3인 */
  let seed5 = 0;
  for (let s = 1; s <= 80; s++) {
    const A5 = () => String(env5.getEl('#actions').innerHTML);
    env5.getEl('#restartBtn').onclick();
    env5.store.set(KEY, JSON.stringify({ init: true, chips: 50000, seedDay: '', grade: 0 }));
    env5.sandbox.Math.random = W5.mulberry32(s * 331 + 5);
    env5.getEl('#startBtn').onclick();
    if (/id="betBtn"/.test(A5())) { seed5 = s; break; }
  }
  ok(seed5 > 0, 'AI 3인 판 시작', seed5);
  if (seed5) {
    env5.getEl('#micBtn').onclick();              /* 🎙️ ON — 음성 명령으로 내 몫을 넘긴다 */
    V5.run(V5.parse('패스'));                     /* 내 몫을 말하고 넘긴다 — 이 말은 내 톤 */
    env5.flush(100);
    ok(lastU().pitch === 1.0, '내 말 = 1.0', lastU().pitch);
    const n5 = said5().length;
    env5.flush(6000);                             /* AI 가 이어서 말한다 */
    const aiU = said5().slice(n5);
    ok(aiU.length > 0, 'AI 차례에도 한 마디 한다', aiU.length);
    ok(aiU.some(u => u.pitch !== 1.0), 'AI 목소리는 내 목소리와 다르다', aiU.map(u => [u.pitch, u.rate]));
    ok(aiU.every(u => u.rate >= 1.17 && u.rate <= 1.30), '속도는 1.25배속 기준(1.17~1.30)', aiU.map(u => u.rate));
  }
}

console.log('\n[6] 화면 전환 · 언어 · 권한 거부');
{
  freshStart(5);
  ok(V.state().on === true, '음성 켜짐 상태 유지');
  const startedBefore = rec().started;
  env2.getEl('#restartBtn').onclick();          /* 설정으로 나가기 */
  ok(rec().aborted === true, '설정 화면으로 나가면 마이크를 닫는다');
  ok(V.state().on === true, '토글은 켜둔 상태 유지 — 화면에 안 보이는 핫마이크 없음');
  env2.getEl('#startBtn').onclick();
  ok(rec().started > startedBefore, '다시 판에 들어오면 다시 듣는다', rec().started);

  const langBefore = rec().lang;
  env2.getEl('#langBtn').onclick();
  ok(langBefore === 'ko-KR' && rec().lang === 'en-US', '영어로 바꾸면 인식 언어도 en-US', [langBefore, rec().lang]);
  env2.getEl('#langBtn').onclick();
  ok(rec().lang === 'ko-KR', '한국어로 돌아오면 ko-KR');

  rec().onerror({ error: 'not-allowed' });
  ok(V.state().on === false, '마이크 권한 거부 → 자동 OFF');
  ok(/권한/.test(String(env2.getEl('#toast').innerHTML)), '권한 필요 안내(alert 아님)', String(env2.getEl('#toast').innerHTML).slice(0, 90));
  mic.onclick();
  ok(V.state().on === true, '권한을 허용한 뒤 다시 켤 수 있다');
}

console.log('\n[7] 🎙️ 마이크 라벨 · 상시 안내 바 (2026-12-05)');
{
  const bar = env2.getEl('#voxHint'), btxt = env2.getEl('#voxHintTxt'), app = env2.getEl('#app');
  ok(/<button class="deckbadge voxbadge" id="micBtn"[\s\S]{0,220}?음성명령<\/b>/.test(src), '마이크 버튼 기본 라벨 = 음성명령');
  ok(/voxBadge: '음성명령'/.test(src) && /voxBadge: 'Voice'/.test(src), '한/영 사전 라벨(음성명령 · Voice)');
  ok(/voxHint: '음성명령: 패스 · 콜 · 하프 · 아도'/.test(src), '일반 판 사전 문구(아도 포함)');
  ok(/voxHintPair: '🎯 땡! 업·다운부터 → 콜·하프·아도'/.test(src), '땡 판 사전 문구(방향 → 금액)');

  freshStart(5);                       /* 게임 화면 + 마이크 ON */
  ok(V.state().on === true, '마이크 ON', V.state().on);
  ok(bar.classList.contains('on'), '게임 화면에서 안내 바가 보인다');
  ok(btxt.textContent === '음성명령: 패스 · 콜 · 하프 · 아도', '일반 판 문구 그대로', btxt.textContent);
  ok(bar.getAttribute('aria-hidden') === 'false', '보일 때 aria-hidden=false');
  ok(app.classList.contains('voxon'), '카드 크기 보정 클래스(voxon)');

  /* 땡 판 — 업/다운을 먼저 부르라는 문구로 바뀐다 */
  let pairSeed = 0;
  for (let s = 1; s <= 120; s++) { freshStart(s); if (V.isPair()) { pairSeed = s; break; } }
  ok(pairSeed > 0, '땡 판을 찾았다', pairSeed);
  if (pairSeed) {
    ok(btxt.textContent === '🎯 땡! 업·다운부터 → 콜·하프·아도', '땡 판 문구로 교체', btxt.textContent);

    env2.getEl('#langBtn').onclick();   /* 영어 */
    ok(btxt.textContent === '🎯 Pair! Up/Down first → call · half · MAX', '영어 땡 판 문구', btxt.textContent);
    env2.getEl('#langBtn').onclick();   /* 한국어 */
    ok(btxt.textContent === '🎯 땡! 업·다운부터 → 콜·하프·아도', '언어를 되돌리면 한국어로', btxt.textContent);
  }

  /* 마이크를 끄면 흔적 없이 숨는다 */
  mic.onclick();
  ok(V.state().on === false, '마이크 OFF');
  ok(!bar.classList.contains('on') && bar.getAttribute('aria-hidden') === 'true', '마이크 OFF → 안내 바 숨김');
  ok(!app.classList.contains('voxon'), 'voxon 클래스도 벗긴다');

  /* 켜져 있어도 설정 화면에는 띄우지 않는다 */
  mic.onclick();
  env2.getEl('#restartBtn').onclick();
  ok(V.state().on === true && !bar.classList.contains('on'), '설정 화면에서는 켜져 있어도 숨김');
}

console.log('\n결과: ' + pass + ' 통과 / ' + fail + ' 실패');
process.exit(fail ? 1 : 0);
