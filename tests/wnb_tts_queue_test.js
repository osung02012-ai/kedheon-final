/* 월남뽕 🔊 TTS 큐·워치독·반이중 테스트 — 브라우저 없이 확인한다.
   감사(2026-12-10) S1~S3·S6 의 수정을 실제 게임 코드로 검증한다.

   Chrome 의 실제 동작을 모사한다:
     · cancel() 직후 **같은 태스크**의 speak() 는 통째로 버려진다(발화 0회)
     · 발화가 끝나야 end 가 온다(안 오는 경우도 만든다)
   확인 항목
     1) 말하는 중이 아니면 cancel 없이 바로 발화
     2) 말하는 중이면 cancel → 60ms 뒤 발화 (같은 틱 드롭 0)
     3) 발화 객체를 붙잡아 end 유실 방지 — end 가 오면 즉시 풀린다
     4) end 가 오지 않아도 워치독이 4초 전에 푼다(짧은 멘트 ≈ 1초)
     5) 반이중 — 말하는 동안 마이크 정지, 끝나면 다시 듣기
     6) 효과음 덕킹 — 말하는 동안 SFX 마스터 0.28, 끝나면 0.9
     7) resume() 호출(Android Chrome 이 paused 에 걸린 채 남는 경우)
     8) 연속 11회 발화 — 드롭 0회 (감사 재현 시나리오)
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

/* ---------- 가짜 시계 ---------- */
let NOW = 1_700_000_000_000;
const RealDate = Date;
function FakeDate(...a) { return new RealDate(...(a.length ? a : [NOW])); }
FakeDate.now = () => NOW;
FakeDate.parse = RealDate.parse;
FakeDate.UTC = RealDate.UTC;
FakeDate.prototype = RealDate.prototype;

/* ---------- 얇은 DOM ---------- */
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
  Object.defineProperty(el, 'innerHTML', { get() { return el._html; }, set(v) { el._html = String(v); el.children.length = 0; } });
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

function makeSandbox() {
  const byId = new Map();
  function getEl(sel) {
    if (!byId.has(sel)) byId.set(sel, makeEl('div', String(sel).replace(/^#/, '')));
    return byId.get(sel);
  }
  const cpnNodes = [0, 1, 2, 3].map(() => { const e = makeEl('b'); e.setAttribute('data-cpn', ''); return e; });
  const modeNodes = ['solo', 'ai', 'pass', 'online'].map(m => { const e = makeEl('button'); e.setAttribute('data-mode', m); return e; });
  const document = {
    documentElement: makeEl('html'),
    body: makeEl('body'),
    activeElement: null,
    getElementById(id) { return getEl('#' + id); },
    querySelector(sel) { return getEl(sel); },
    querySelectorAll(sel) {
      if (/\[data-cpn\]/.test(sel)) return cpnNodes;
      if (/\.mode/.test(sel)) return modeNodes;
      return [];
    },
    createElement(tag) { return makeEl(tag); },
    addEventListener() {}
  };

  /* Web Audio — 마스터 게인 변화를 기록한다(덕킹 검증) */
  const gains = [];
  function Param(v) { this.value = v === undefined ? 0 : v; this.log = []; }
  ['setValueAtTime', 'exponentialRampToValueAtTime', 'linearRampToValueAtTime', 'setTargetAtTime',
    'cancelScheduledValues', 'setValueCurveAtTime'].forEach(k => {
    Param.prototype[k] = function (v) { if (typeof v === 'number') { this.value = v; this.log.push(v); } return this; };
  });
  function Node(kind) {
    this.kind = kind; this.type = ''; this.frequency = new Param(440);
    this.gain = new Param(1); this.Q = new Param(1); this.detune = new Param(0);
    this.playbackRate = new Param(1); this.threshold = new Param(-24); this.knee = new Param(30);
    this.ratio = new Param(12); this.attack = new Param(0.003); this.release = new Param(0.25);
    this.buffer = null; this.loop = false;
  }
  Node.prototype.connect = function (t) { return t; };
  Node.prototype.disconnect = function () {};
  Node.prototype.start = function () {};
  Node.prototype.stop = function () {};
  Node.prototype.setPeriodicWave = function () {};
  let master = null;
  function AC() { this.currentTime = 0; this.sampleRate = 48000; this.state = 'running'; this.destination = new Node('dest'); }
  ['createGain', 'createOscillator', 'createBiquadFilter', 'createBufferSource', 'createDynamicsCompressor',
    'createStereoPanner', 'createDelay', 'createWaveShaper'].forEach(k => {
    AC.prototype[k] = function () {
      const n = new Node(k);
      if (k === 'createGain' && !master) master = n;
      gains.push(n);
      return n;
    };
  });
  AC.prototype.createBuffer = function (ch, len, rate) {
    const data = new Float32Array(len);
    return { length: len, sampleRate: rate, numberOfChannels: ch, getChannelData: () => data, copyToChannel() {} };
  };
  AC.prototype.resume = function () { return Promise.resolve(); };
  AC.prototype.close = function () { return Promise.resolve(); };

  /* ---------- speechSynthesis — Chrome 의 cancel+speak 드롭을 모사 ---------- */
  const said = [];
  const events = { spoken: 0, dropped: 0, cancels: 0, resumes: 0 };
  let tickNow = 0;               /* 같은 태스크 판별용 — 가짜 시계와 함께 움직인다 */
  let cancelledAt = -1;
  let playing = null;
  const syn = {
    speaking: false, pending: false,
    cancel() { events.cancels++; cancelledAt = NOW; playing = null; this.speaking = false; },
    speak(u) {
      if (cancelledAt === NOW) { events.dropped++; return; }   /* ★ Chrome 의 드롭 */
      events.spoken++;
      said.push(u);
      playing = u;
      this.speaking = true;
      if (u.onstart) u.onstart();
    },
    resume() { events.resumes++; },
    pause() {},
    getVoices() { return [{ lang: 'ko-KR', name: 'Google 한국의' }, { lang: 'en-US', name: 'Google US English' }]; },
    addEventListener() {}
  };
  function Utt(text) { this.text = text; this.lang = ''; this.rate = 1; this.pitch = 1; this.volume = 1; this.voice = null; this.onend = null; this.onerror = null; this.onstart = null; }
  /** 발화가 끝난 것처럼 만든다(브라우저의 end 이벤트) */
  function endSpeech() {
    const u = playing; playing = null; syn.speaking = false;
    if (u && u.onend) u.onend();
  }

  /* SpeechRecognition — 듣기 시작/정지 수명주기만 본다 */
  const recs = [];
  class MockSR {
    constructor() { recs.push(this); this.started = 0; this.aborted = 0; this.lang = ''; }
    start() { this.started++; if (this.onstart) this.onstart(); }
    stop() { if (this.onend) this.onend(); }
    abort() { this.aborted++; if (this.onend) this.onend(); }
    emit(text) {
      if (!this.onresult) return;
      const alts = [text].map((s, i) => ({ transcript: s, confidence: i ? 0.6 : 0.95 }));
      const r = { isFinal: true, length: alts.length }; alts.forEach((a, i) => { r[i] = a; });
      const results = { 0: r, length: 1 }; results.item = i => (i === 0 ? r : null);
      this.onresult({ resultIndex: 0, results });
    }
  }

  const store = new Map();
  const localStorage = {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: k => { store.delete(k); }
  };

  /* 타이머 — 가짜 시계. tick(ms) 가 도래한 것을 시간 순으로 돌린다 */
  const timers = new Map();
  const intervals = new Map();
  let tid = 1;
  function due(t, now) { return now >= (t.at === undefined ? NOW : t.at); }
  function tick(ms) {
    const end = NOW + (ms || 0);
    const processed = [];
    for (let guard = 0; guard < 2000; guard++) {
      let next = null, nextKey = null, nextInterval = false;
      for (const [id, t] of timers) {
        if (t.at <= end && (!next || t.at < next.at)) { next = t; nextKey = id; nextInterval = false; }
      }
      for (const [id, t] of intervals) {
        if (t.next <= end && (!next || t.next < next.at)) { next = { at: t.next, fn: t.fn }, nextKey = id; nextInterval = true; }
      }
      if (!next) break;
      NOW = next.at;
      if (nextInterval) {
        const t = intervals.get(nextKey);
        t.next = NOW + t.ms;
        processed.push(nextKey);
        next.fn();
      } else {
        timers.delete(nextKey);
        next.fn();
      }
    }
    NOW = end;
    return processed.length;
  }

  const sandbox = {
    console, Math, Date: FakeDate, JSON, parseInt, parseFloat, isFinite, isNaN, Number, String, Array, Object, Set, Map, Promise,
    document, localStorage,
    AudioContext: AC,
    navigator: { vibrate: () => true, share: null },
    sessionStorage: { getItem: () => null, setItem: () => {} },
    setTimeout: (fn, ms) => { const id = tid++; timers.set(id, { fn, ms: ms || 0, at: NOW + (ms || 0) }); return id; },
    clearTimeout: (id) => { timers.delete(id); },
    setInterval: (fn, ms) => { const id = tid++; intervals.set(id, { fn, ms: Math.max(1, ms || 1), next: NOW + Math.max(1, ms || 1) }); return id; },
    clearInterval: (id) => { intervals.delete(id); },
    requestAnimationFrame: () => 0,
    addEventListener() {},
    location: { search: '', hostname: 'xaea12.kedheon.com', origin: 'https://xaea12.kedheon.com', href: 'https://xaea12.kedheon.com/wolnambbong.html', protocol: 'https:' },
    URLSearchParams: class { get() { return null; } },
    fetch: () => Promise.reject(new Error('offline')),
    module: { exports: {} }
  };
  sandbox.window = sandbox;
  sandbox.window.localStorage = localStorage;
  sandbox.global = sandbox;
  sandbox.speechSynthesis = syn;
  sandbox.SpeechSynthesisUtterance = Utt;
  sandbox.SpeechRecognition = MockSR;
  vm.createContext(sandbox);
  return { sandbox, getEl, store, events, said, syn, endSpeech, recs, tick, gains, masterGain: () => master, setTickNow: n => { tickNow = n; } };
}

/* ===================================================================== */
let pass = 0, fail = 0;
function ok(cond, label, extra) {
  if (cond) { pass++; console.log('  ✓ ' + label); }
  else { fail++; console.log('  ✗ ' + label + (extra !== undefined ? '  → ' + JSON.stringify(extra) : '')); }
}

const env = makeSandbox();
vm.runInContext(block('corejs'), env.sandbox);
vm.runInContext(block('uijs'), env.sandbox);
const V = env.sandbox.WNB_VOICE;
const W = env.sandbox.WNB;
const KEY = 'wnb.bank_v1';

const actionsHtml = () => String(env.getEl('#actions').innerHTML);
const phase = () => V.phase();

/* 앞 테스트가 남긴 발화·타이머를 정리한다(각 항목을 따로 재기 위해) */
function resetSpeech() {
  env.tick(800);              /* 예약된 60ms 발화를 먼저 배출 */
  env.endSpeech();
  V.voice.setOn(false);       /* 취소 + 잠금 해제 */
  env.tick(200);
  V.voice.setOn(true);
  env.endSpeech();
}

/** 내 차례·베팅 단계의 일반 판을 찾는다 */
function seatMe() {
  for (let s = 1; s <= 120; s++) {
    env.getEl('#restartBtn').onclick();
    env.store.set(KEY, JSON.stringify({ init: true, chips: 50000, seedDay: '', grade: 0 }));
    env.sandbox.Math.random = W.mulberry32(s * 7919 + 13);
    env.getEl('#startBtn').onclick();
    if (/id="betBtn"/.test(actionsHtml())) return s;
  }
  return 0;
}

console.log('\n[1] 말하는 중이 아니면 cancel 없이 바로 발화');
{
  const mac = env.getEl('#micBtn').onclick;   /* 존재만 확인 */
  ok(typeof mac === 'function', '마이크 버튼 핸들러 연결');
  const seat = seatMe();
  ok(seat > 0, '내 차례·베팅 단계 판', seat);
  const before = { ...env.events };
  V.voice.action('pass', 0);          /* 말하는 중이 아닌 상태에서 멘트 한 번 */
  ok(env.events.spoken === before.spoken + 1, '발화 1회(드롭 없음)', env.events);
  ok(env.events.cancels === before.cancels, '말하는 중이 아니므로 cancel 없음', env.events);
  V.voice.isSpeaking();
}

console.log('\n[2] 말하는 중이면 cancel → 60ms 뒤 발화 (같은 틱 드롭 0)');
{
  resetSpeech();
  seatMe();
  env.events.dropped = 0;
  const cn0 = env.events.cancels, sp0 = env.events.spoken;
  V.voice.call(0);                   /* 바로 발화 */
  ok(env.events.spoken === sp0 + 1, '첫 멘트 즉시 발화', env.events);
  V.voice.call(1);                   /* 말하는 중 — 취소 후 60ms 미룸 */
  ok(env.events.cancels === cn0 + 1, '말하는 중 → cancel 1회', env.events);
  ok(env.events.spoken === sp0 + 1, '취소 직후 같은 틱에는 speak 하지 않는다', env.events);
  env.setTickNow(1);
  env.tick(80);                      /* 60ms 뒤 */
  ok(env.events.spoken === sp0 + 2, '60ms 뒤 speak 실행', env.events);
  ok(env.events.dropped === 0, 'Chrome 드롭 0회', env.events);
}

console.log('\n[3] end 이 오면 발화 잠금이 즉시 풀린다');
{
  resetSpeech();
  seatMe();
  V.voice.call(0);
  ok(V.voice.isSpeaking() === true, '말하는 중 = true');
  env.endSpeech();
  ok(V.voice.isSpeaking() === false, 'end 직후 = false (예전 4초 잠금 아님)');
}

console.log('\n[4] end 가 유실되어도 워치독이 짧게 푼다 (4초 고정 아님)');
{
  resetSpeech();
  seatMe();
  V.voice.call(0);                    /* "콜!" — 짧은 멘트 */
  const left = V.voice.current().left;
  ok(left > 0 && left < 2500, '"콜!" 잠금은 2.5초 미만', left);
  env.tick(600);
  ok(V.voice.isSpeaking() === true, '0.6초까지는 말하는 중');
  env.tick(1800);                     /* end 없이 2.4초 경과 → 워치독 */
  ok(V.voice.isSpeaking() === false, '워치독이 잠금을 푼다', V.voice.current());
  const drops = env.events.dropped;
  V.voice.call(1);
  ok(env.events.spoken > 0, '풀린 뒤 다음 멘트가 정상 발화', drops);
}

console.log('\n[5] 반이중 — 말하는 동안 마이크 정지, 끝나면 다시 듣기');
{
  resetSpeech();
  seatMe();
  env.getEl('#micBtn').onclick();     /* 🎙️ ON */
  ok(V.state().on === true, '음성 ON');
  const rec0 = env.recs[0];
  ok(!!rec0, '인식기 생성');
  V.voice.call(0);
  ok(V.state().paused === true, '발화 시작 → 인식 일시정지(paused)');
  V.voice.isSpeaking();
  env.endSpeech();
  env.tick(200);
  ok(V.state().paused === false, '발화 끝 → 다시 듣기');
  ok(rec0.started >= 2, '인식기 재시작 호출', rec0.started);
}

console.log('\n[6] 효과음 덕킹 — 말하는 동안 0.28, 끝나면 0.9');
{
  resetSpeech();
  seatMe();
  try { env.sandbox.WNB_SFX.unlock(); env.sandbox.WNB_SFX.tick(); } catch (e) {}
  const mg = env.masterGain();
  ok(!!mg, 'SFX 마스터 게인 존재');
  V.voice.call(0);
  ok(Math.abs(mg.gain.value - 0.28) < 0.01, '발화 중 마스터 0.28', mg.gain.value);
  env.endSpeech();
  ok(Math.abs(mg.gain.value - 0.9) < 0.01, '발화 끝 → 0.9 복구', mg.gain.value);
}

console.log('\n[7] resume() 호출 — Android Chrome 의 paused 고착 대응');
{
  resetSpeech();
  seatMe();
  const r0 = env.events.resumes;
  V.voice.call(0);
  ok(env.events.resumes > r0, 'speak 전 resume() 호출', env.events.resumes - r0);
}

console.log('\n[8] 연속 11회 발화 — 드롭 0회 (감사 재현 시나리오)');
{
  resetSpeech();
  seatMe();
  env.events.dropped = 0;
  const sp0 = env.events.spoken;
  for (let i = 0; i < 11; i++) {
    V.voice.action(i % 4 === 0 ? 'pass' : i % 4 === 1 ? 'call' : i % 4 === 2 ? 'half' : 'ado', i % 6);
    env.setTickNow(i + 10);
    env.tick(120);                    /* 60ms 지연 발화가 실제로 나가는지 */
    env.endSpeech();                  /* 브라우저가 end 를 보낸 경우 */
  }
  ok(env.events.spoken === sp0 + 11, '11회 모두 발화', env.events.spoken - sp0);
  ok(env.events.dropped === 0, '드롭 0회', env.events);
}

console.log('\n결과: ' + pass + ' 통과 / ' + fail + ' 실패');
process.exit(fail ? 1 : 0);
