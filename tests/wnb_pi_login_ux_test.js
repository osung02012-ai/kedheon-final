/*
 * 월남뽕 🔐 π 로그인 UX (B + C + A-수정 모달) 회귀 테스트 — 2026-12-19
 * ------------------------------------------------------------------
 *  B. 일반 브라우저 유입자용 Pi Browser 전환 동선
 *     · rnLoginClick() → piAuth() 즉시 실행(Pi Browser), 아니면 Pi Browser 이동 가이드 모달
 *     · 모달 안에 "Pi Browser에서 열어야 π 인증이 됩니다" + [링크 복사하기] + 2단계 안내
 *     · 원탭 복사: navigator.clipboard.writeText(location.origin + '/wolnambbong.html')
 *       · 실패/미지원 → textarea + execCommand('copy') 폴백 · 복사 완료 시 "복사됨!"
 *  C. 안심 문구
 *     · 로비 rnBox(#rnAssure)와 모달(#piuxAssure)에
 *       "닉네임 연동·보너스 지급용 · 비밀번호·비밀구절(24단어) 미요구" / "Username & bonus chips only — never asks for password or passphrase"
 *  A-수정. 첫 승리 직후 / 파산(칩 소진) 시점 유도 모달
 *     · 스크립트에서 PIUX 블록을 그대로 떼어 가짜 DOM에서 실행한다(같은 코드를 두 번 쓰지 않는다)
 *     · rnVerifiedNow()(π 실인증) · PRAC.on(연습) · 온라인 방 · '다시 보지 않기' → 절대 안 뜬다
 *     · 첫 승리는 기기당 1회, 파산/리필은 세션당 1회, '나중에'/'다시 보지 않기'로 바로 닫힌다
 *     · CTA 문구: "π 로그인하고 +25,000칩 & 랭킹 기록 지키기"
 *  D. 390px 정적 검수(문구·CSS) — nowrap 없음 · 고정 px 폭 없음 · 88dvh 스크롤 안전장치
 *
 *  실행: node tests/wnb_pi_login_ux_test.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const HTML = path.join(__dirname, '..', 'public', 'wolnambbong.html');
const src = fs.readFileSync(HTML, 'utf8');

let pass = 0, fail = 0;
function ok(cond, label, extra) {
  if (cond) { pass++; console.log('  ✓ ' + label); }
  else { fail++; console.log('  ✗ ' + label + (extra !== undefined ? '  → ' + JSON.stringify(extra) : '')); }
}
function eq(a, b, label) { ok(a === b, label + ' (' + JSON.stringify(a) + ')', a); }

/* ── I18N 사전을 그대로 떼어 낸다 ─────────────────────────────────── */
function sliceI18n() {
  const i0 = src.indexOf('  var I18N = {');
  const i1 = src.indexOf('\n  var ui = {', i0);
  if (i0 < 0 || i1 < 0) throw new Error('I18N block not found');
  let code = src.slice(i0 + '  var I18N = '.length, i1).trim();
  if (code.endsWith(';')) code = code.slice(0, -1);
  return vm.runInNewContext('(' + code + ')');
}
const I18N = sliceI18n();

/* ── PIUX 블록을 떼어 낸다 ─────────────────────────────────────────── */
const A_MARK = "  var PIUX_KEY = 'wnb.piux.v1';";
const aStart = src.indexOf(A_MARK);
if (aStart < 0) throw new Error('PIUX block not found');
const fbMark = '💬 오류·개선 제보';
const fbIdx = src.indexOf(fbMark, aStart);
const bEnd = src.lastIndexOf('  /* ---', fbIdx);
const PIUX_CODE = src.slice(aStart, bEnd);
if (!/function piUxTrigger\(/.test(PIUX_CODE) || !/function renderPiUx\(/.test(PIUX_CODE)) {
  throw new Error('PIUX block boundaries are wrong');
}

/* ── 아주 얇은 가짜 DOM ─────────────────────────────────────────────── */
const IDS = ['piuxSheet', 'piuxTitle', 'piuxLead', 'piuxSub', 'piuxGuide', 'piuxGtitle', 'piuxCopy',
  'piuxLink', 'piuxStep1', 'piuxStep2', 'piuxGo', 'piuxAssure', 'piuxMsg', 'piuxLater', 'piuxMute',
  'piuxManual', 'piuxClose'];

function mkEl(id) {
  return {
    id: id || '',
    textContent: '', innerHTML: '', value: '', style: {}, hidden: false, attrs: {},
    _sheet: id === 'piuxSheet',
    classList: {
      _s: new Set(),
      add(c) { this._s.add(c); },
      remove(c) { this._s.delete(c); },
      toggle(c, f) { const on = f === undefined ? !this._s.has(c) : !!f; if (on) this._s.add(c); else this._s.delete(c); return on; },
      contains(c) { return this._s.has(c); }
    },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    focus() {}, select() {}, setSelectionRange() {}
  };
}

function newWorld() {
  const els = {};
  IDS.forEach(id => { els[id] = mkEl(id); });
  const store = {};
  const w = {
    I18N, ui: { lang: 'kr' },
    RN: { AMT: { login: 25000 } },
    PRAC: { on: false },
    ON: { _on: false, isOn() { return this._on; } },
    __verified: false, __piAuthResult: false, __authCalls: 0,
    __wallet: 0, __hallOpened: 0, __execCopyCalls: 0, __execCopyResult: true,
    __clipboard: null,
    S: null,
    hall: { tab: 'top', piEdit: false, piFocus: false },
    setTimeout, clearTimeout, console
  };
  w.$ = (s) => w.document.querySelector(s);
  w.lsGet = (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null);
  w.lsSet = (k, v) => { store[k] = String(v); };
  w.rnVerifiedNow = () => w.__verified;
  w.piAuth = () => { w.__authCalls++; return w.__piAuthResult; };
  w.vibrate = () => {};
  w.openHall = () => { w.__hallOpened++; };
  w.renderHall = () => {};
  w.walletChips = () => w.__wallet;
  w.t = (k) => (w.I18N[w.ui.lang] && w.I18N[w.ui.lang][k]) || (w.I18N.kr[k] || k);
  w.tf = (k, vars) => {
    let s = w.t(k);
    for (const p in vars) if (Object.prototype.hasOwnProperty.call(vars, p)) s = s.split('{' + p + '}').join(String(vars[p]));
    return s;
  };
  w.fmt = (n) => String(Number(n) || 0).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  w.document = {
    querySelector(sel) {
      if (sel[0] === '#') return els[sel.slice(1)] || null;
      if (sel === '.sheet.on, .votesheet.on') {
        for (const k in els) if (els[k]._sheet && els[k].classList.contains('on')) return els[k];
        return null;
      }
      return null;
    },
    createElement(tag) {
      const e = mkEl('');
      e.tagName = String(tag || '').toUpperCase();
      return e;
    },
    body: { last: null, appendChild(el) { this.last = el; }, removeChild(el) {} },
    execCommand(cmd) {
      if (cmd === 'copy') { w.__execCopyCalls++; return w.__execCopyResult; }
      return false;
    }
  };
  w.navigator = {
    userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36',
    get clipboard() { return w.__clipboard; }
  };
  w.window = {};
  w.location = { origin: 'https://xaea12.kedheon.com' };
  w.__store = store;
  w.__els = els;
  vm.createContext(w);
  vm.runInContext(PIUX_CODE, w);
  return w;
}

function resetFlags(w) {
  w.PIUX.open = false; w.PIUX.firstWinDone = false; w.PIUX.brokeShown = false; w.PIUX.muted = false;
  w.PIUX.kind = ''; w.PIUX.reason = '';
  w.__els.piuxSheet.classList.remove('on');
  w.S = null;
  w.PRAC.on = false; w.ON._on = false; w.__verified = false; w.__wallet = 0;
}

(async function main() {
  /* ============================================================ */
  console.log('\n[1] 안심 문구(C) — 로비 rnBox + 모달, 국/영 문구');
  {
    ok(/id="rnAssure"[^>]*data-i18n="rnAssure"[^>]*>닉네임 연동·보너스 지급용 · 비밀번호·비밀구절\(24단어\) 미요구</.test(src),
      '로비 rnBox 에 안심 문구(#rnAssure) 추가');
    ok(/id="piuxAssure"[^>]*data-i18n="rnAssure"[^>]*>닉네임 연동·보너스 지급용 · 비밀번호·비밀구절\(24단어\) 미요구</.test(src),
      'Pi 로그인 모달에도 같은 안심 문구(#piuxAssure)');
    eq(I18N.kr.rnAssure, '닉네임 연동·보너스 지급용 · 비밀번호·비밀구절(24단어) 미요구', '국문 안심 문구');
    eq(I18N.en.rnAssure, 'Username & bonus chips only — never asks for password or passphrase', '영문 안심 문구');
  }

  /* ============================================================ */
  console.log('\n[2] Pi 로그인 모달 마크업 — 접근성(aria) · 구성 요소');
  {
    const m = src.match(/<div class="sheet piux" id="piuxSheet"[^>]*>/);
    ok(!!m, '모달 #piuxSheet 존재');
    ok(!!m && /role="dialog"/.test(m[0]) && /aria-modal="true"/.test(m[0]) && /aria-labelledby="piuxTitle"/.test(m[0]),
      'role=dialog · aria-modal · aria-labelledby');
    ['piuxTitle', 'piuxLead', 'piuxSub', 'piuxGuide', 'piuxCopy', 'piuxLink', 'piuxStep1', 'piuxStep2',
      'piuxGo', 'piuxLater', 'piuxMute', 'piuxManual', 'piuxClose'].forEach(id => {
      ok(new RegExp('id="' + id + '"').test(src), '모달 요소 #' + id);
    });
    ok(/id="piuxMsg"[^>]*role="status"[^>]*aria-live="polite"/.test(src), '복사 피드백은 aria-live 상태 줄(#piuxMsg)');
    ok(/id="piuxGo"[^>]*>π 로그인하고 \+25,000칩 &amp; 랭킹 기록 지키기</.test(src), 'CTA 문구 = π 로그인하고 +25,000칩 & 랭킹 기록 지키기');
    ok(/id="piuxGtitle"[^>]*>Pi Browser에서 열어야 π 인증이 됩니다</.test(src), '안내 문구 = Pi Browser에서 열어야 π 인증이 됩니다');
    ok(/id="piuxStep1"[^>]*>위 링크 복사</.test(src) && /id="piuxStep2"[^>]*>Pi Browser 앱 상단 주소창에 붙여넣기</.test(src),
      '2단계 이동 가이드(① 위 링크 복사 → ② Pi Browser 앱 상단 주소창에 붙여넣기)');
    ok(/id="piuxCopy"[^>]*>링크 복사하기</.test(src), '[링크 복사하기] 원탭 복사 버튼');
    ok(/id="piuxLater"[^>]*>나중에</.test(src) && /id="piuxMute"[^>]*>다시 보지 않기</.test(src),
      '나중에 · 다시 보지 않기 버튼');
    ok(/var plan = \[\s*\['#piuxSheet', closePiUx\],/.test(src), 'Esc 로 닫힌다(시트 목록 최우선)');
  }

  /* ============================================================ */
  console.log('\n[3] B — rnLoginClick(): Pi Browser면 즉시 piAuth(), 일반 브라우저면 이동 가이드 모달');
  {
    const i0 = src.indexOf('  function rnLoginClick() {');
    const i1 = src.indexOf('\n  }\n', i0) + 4;
    const fnCode = src.slice(i0, i1);
    ok(!/openHall\(/.test(fnCode), '일반 브라우저에서 명예의 전당으로 보내던 옛 동선 제거');
    ok(/if \(piAuth\(\)\) return;/.test(fnCode), 'Pi Browser(piAuth 가능)에서는 즉시 인증 실행');
    ok(/openPiUx\('guide', 'manual'\);/.test(fnCode), '아니면 Pi Browser 이동 가이드 모달을 연다');

    const calls = [];
    const c = { rnMsg() {}, piAuth: () => c.auth, openPiUx: (k, r) => calls.push([k, r]), auth: true };
    vm.createContext(c);
    vm.runInContext(fnCode, c);
    c.rnLoginClick();
    ok(calls.length === 0, 'piAuth() true → 모달을 띄우지 않고 바로 인증');
    c.auth = false; c.rnLoginClick();
    eq(JSON.stringify(calls), JSON.stringify([['guide', 'manual']]), 'piAuth() false → guide 모달');
  }

  /* ============================================================ */
  console.log('\n[4] B — 링크 복사 (clipboard 우선 · execCommand 폴백 · "복사됨!" 피드백)');
  {
    ok(/navigator\.clipboard\.writeText\(link\)/.test(PIUX_CODE), 'navigator.clipboard.writeText 사용');
    ok(/document\.execCommand\('copy'\)/.test(PIUX_CODE), "구형 브라우저 폴백 execCommand('copy')");
    ok(/'\s*\+\s*'\/wolnambbong\.html'|return o \+ '\/wolnambbong\.html';/.test(PIUX_CODE), '복사 대상 = origin + /wolnambbong.html');
    eq(I18N.kr.piuxCopied, '복사됨!', '복사 완료 피드백 문구 = 복사됨!');
    ok(!!I18N.en.piuxCopied, '영문 복사 완료 피드백 존재');

    /* ① clipboard.writeText 성공 */
    let w = newWorld();
    let copiedArg = null, cbVal = null;
    w.__clipboard = { writeText(t) { copiedArg = t; return Promise.resolve(); } };
    w.piUxCopyLink((okv) => { cbVal = okv; });
    await new Promise(r => setImmediate(r));
    eq(copiedArg, 'https://xaea12.kedheon.com/wolnambbong.html', 'clipboard.writeText(location.origin + "/wolnambbong.html")');
    eq(cbVal, true, '성공 콜백 true');
    eq(w.__execCopyCalls, 0, '성공 시 폴백은 부르지 않는다');

    /* ② clipboard 거절 → execCommand 폴백 */
    w = newWorld();
    w.__clipboard = { writeText() { return Promise.reject(new Error('denied')); } };
    cbVal = null;
    w.piUxCopyLink((okv) => { cbVal = okv; });
    await new Promise(r => setImmediate(r));
    eq(cbVal, true, 'clipboard 실패 → execCommand 폴백 성공');
    eq(w.__execCopyCalls, 1, 'execCommand("copy") 1회 호출');
    eq(w.document.body.last && w.document.body.last.value, 'https://xaea12.kedheon.com/wolnambbong.html', '폴백 textarea 에 링크를 담는다');

    /* ③ clipboard 미지원(구형) → 바로 폴백 */
    w = newWorld();
    cbVal = null;
    w.piUxCopyLink((okv) => { cbVal = okv; });
    eq(cbVal, true, 'clipboard 없이도 폴백 성공');
    eq(w.__execCopyCalls, 1, 'clipboard 미지원 → execCommand 1회');

    /* ④ 둘 다 실패 */
    w = newWorld();
    w.__execCopyResult = false;
    cbVal = null;
    w.piUxCopyLink((okv) => { cbVal = okv; });
    eq(cbVal, false, '복사 실패 → 콜백 false');

    /* ⑤ 버튼 클릭 → "복사됨!" + aria-live 안내 */
    w = newWorld();
    w.piUxTrigger('broke');                       /* 일반 브라우저 → guide 모달 */
    w.__clipboard = { writeText() { return Promise.resolve(); } };
    w.piUxCopyClick();
    await new Promise(r => setImmediate(r));
    eq(w.__els.piuxCopy.textContent, '복사됨!', '복사 완료 시 버튼이 "복사됨!" 으로 바뀐다');
    ok(w.__els.piuxCopy.classList.contains('done'), '복사 완료 표시(done)');
    eq(w.__els.piuxMsg.textContent, I18N.kr.piuxCopiedMsg, '상태 줄(aria-live)에 복사 안내');
    w.clearTimeout(w.PIUX.copyTimer);

    /* ⑥ 실패 → 버튼 라벨 유지 + 실패 안내 */
    w = newWorld();
    w.piUxTrigger('broke');
    w.__execCopyResult = false;
    w.piUxCopyClick();
    await new Promise(r => setImmediate(r));
    eq(w.__els.piuxCopy.textContent, '링크 복사하기', '실패 시 버튼 라벨 유지');
    eq(w.__els.piuxMsg.textContent, I18N.kr.piuxCopyFail, '실패 안내 표시');
  }

  /* ============================================================ */
  console.log('\n[5] A-수정 — 유도 조건(순수 함수 piUxAllow)');
  {
    const w = newWorld();
    const A = w.piUxAllow;
    ok(A('win', {}) === true, '미인증 게스트 + 첫 승리 → 허용');
    ok(A('broke', {}) === true, '미인증 게스트 + 칩 소진 → 허용');
    ok(A('win', { verified: true }) === false, 'π 실인증(verified) → 절대 안 뜬다');
    ok(A('broke', { verified: true }) === false, 'π 실인증 + 파산 → 절대 안 뜬다');
    ok(A('win', { practice: true }) === false, '연습 모드(PRAC.on) → 절대 안 뜬다');
    ok(A('broke', { practice: true }) === false, '연습 모드 + 파산 → 절대 안 뜬다');
    ok(A('broke', { online: true }) === false, '온라인 방에서는 상대 흐름을 끊지 않는다');
    ok(A('win', { muted: true }) === false, '"다시 보지 않기" → 유도 모달 안 뜸');
    ok(A('win', { firstWinDone: true }) === false, '첫 승리 유도는 기기당 1회');
    ok(A('win', { brokeShown: true }) === true, '파산 유도와 별개로 첫 승리 유도는 뜬다');
    ok(A('broke', { brokeShown: true }) === false, '파산 유도는 세션당 1회');
    ok(A('broke', { firstWinDone: true }) === true, '첫 승리 유도와 별개로 파산 유도는 뜬다');
    ok(A('guide', { verified: false }) === true, 'guide(수동)는 허용');
    ok(A('other', {}) === false, '알 수 없는 종류는 거부');
  }

  /* ============================================================ */
  console.log('\n[6] A-수정 — 트리거 동작 (일반 브라우저 = guide · Pi Browser = offer)');
  {
    let w = newWorld();
    ok(w.piUxTrigger('win') === true, '첫 승리 → 모달 열림');
    ok(w.__els.piuxSheet.classList.contains('on'), '시트에 .on');
    eq(w.PIUX.kind, 'guide', '일반 브라우저 → guide 모드');
    eq(w.__els.piuxTitle.textContent, '🏆 첫 승리, 축하합니다!', '사유 제목(첫 승리)');
    eq(w.__els.piuxGtitle.textContent, 'Pi Browser에서 열어야 π 인증이 됩니다', '안내 문구 확인');
    eq(w.__els.piuxGtitle.style.display, '', '사유 모달에서는 Pi Browser 안내 문구를 다시 보인다');
    eq(w.__els.piuxGuide.style.display, '', 'guide 블록 표시');
    eq(w.__els.piuxGo.style.display, 'none', '일반 브라우저에서는 인증 CTA 숨김');
    eq(w.__els.piuxCopy.textContent, '링크 복사하기', '복사 버튼 라벨');
    eq(w.__els.piuxLink.textContent, 'https://xaea12.kedheon.com/wolnambbong.html', '링크 표시');
    eq(w.__els.piuxStep1.textContent, '위 링크 복사', '1단계');
    eq(w.__els.piuxStep2.textContent, 'Pi Browser 앱 상단 주소창에 붙여넣기', '2단계');
    eq(w.__els.piuxLater.textContent, '나중에', '나중에 버튼');
    eq(w.__els.piuxMute.style.display, '', '"다시 보지 않기" 버튼 표시');
    eq(w.__els.piuxManual.style.display, '', '직접 입력 대체 동선 표시');
    eq(w.__els.piuxAssure.textContent, '닉네임 연동·보너스 지급용 · 비밀번호·비밀구절(24단어) 미요구', '모달 안심 문구');
    eq(w.__els.piuxTitle.textContent === '🏆 첫 승리, 축하합니다!' && w.PIUX.firstWinDone, true, '첫 승리 유도 1회 기록');
    const saved = JSON.parse(w.__store['wnb.piux.v1'] || '{}');
    eq(saved.firstWinDone, 1, '첫 승리 유도를 기기에 기록');

    /* 수동(로비 [π 로그인]) guide 모달 — 제목이 Pi Browser 안내 · 닫기 · 다시 보지 않기 숨김 */
    w = newWorld();
    w.openPiUx('guide', 'manual');
    eq(w.__els.piuxTitle.textContent, 'Pi Browser에서 열어야 π 인증이 됩니다', '수동 guide 제목');
    eq(w.__els.piuxGtitle.style.display, 'none', '수동 guide 는 안내 문구 중복 숨김');
    eq(w.__els.piuxLater.textContent, '닫기', '수동 guide 닫기 라벨');
    eq(w.__els.piuxMute.style.display, 'none', '수동 guide 에서는 다시 보지 않기 숨김');
    eq(w.__els.piuxGuide.style.display, '', '복사·2단계 가이드 표시');
    eq(w.__els.piuxManual.style.display, '', '직접 입력 대체 동선 표시');

    /* 닫으면 다시 안 뜬다(첫 승리는 기기당 1회) */
    w = newWorld();
    w.piUxTrigger('win');
    w.closePiUx();
    ok(!w.__els.piuxSheet.classList.contains('on'), '닫기 → .on 해제');
    ok(w.piUxTrigger('win') === false, '두 번째 승리에서는 첫 승리 유도가 뜨지 않는다');

    /* 파산은 세션당 1회 */
    ok(w.piUxTrigger('broke') === true, '파산 → 모달');
    w.closePiUx();
    ok(w.piUxTrigger('broke') === false, '같은 세션 두 번째 파산 → 안 뜸');

    /* '다시 보지 않기' → 영구 끄기 + 저장 */
    resetFlags(w);
    ok(w.piUxTrigger('broke') === true, '다시 보지 않기 전에는 뜬다');
    w.closePiUx();
    w.PIUX.muted = true; w.piUxSave();
    resetFlags(w);
    w.PIUX.muted = true;                 /* 저장된 muted 를 불러온 상태 */
    ok(w.piUxTrigger('win') === false && w.piUxTrigger('broke') === false, '"다시 보지 않기" → 유도 모달 영구 안 뜸');
    /* 저장된 값을 새로고침처럼 다시 읽는다 */
    w.PIUX.muted = false; w.PIUX.firstWinDone = false;
    w.piUxLoad();
    eq(w.PIUX.muted, true, 'muted 가 wnb.piux.v1 에 저장되어 새로고침에서도 유지');
    ok(w.piUxTrigger('win') === false, '새로고침 후에도 muted 유지 → 안 뜸');

    /* 이미 π 실인증이면 절대 안 뜬다 */
    resetFlags(w);
    w.__verified = true;
    ok(w.piUxTrigger('win') === false && w.piUxTrigger('broke') === false, 'rnVerifiedNow()=true → 절대 안 뜸');

    /* 연습 모드 */
    resetFlags(w);
    w.PRAC.on = true;
    ok(w.piUxTrigger('win') === false && w.piUxTrigger('broke') === false, 'PRAC.on → 절대 안 뜸');

    /* 온라인 방 */
    resetFlags(w);
    w.ON._on = true;
    ok(w.piUxTrigger('win') === false && w.piUxTrigger('broke') === false, '온라인 방 → 유도 모달 안 뜸');

    /* 다른 시트가 열려 있으면 겹쳐 띄우지 않는다 */
    resetFlags(w);
    w.__els.piuxSheet.classList.add('on');   /* 다른 시트인 척 */
    w.PIUX.open = false;
    ok(w.piUxTrigger('win') === false, '다른 시트(.sheet.on)가 열려 있으면 건너뛴다');
    w.__els.piuxSheet.classList.remove('on');
    ok(w.piUxTrigger('win') === true, '닫히면 다시 뜬다 (첫 승리 기록은 아직 소비되지 않음)');
  }

  /* ============================================================ */
  console.log('\n[7] A-수정 — Pi Browser 안에서는 CTA → 즉시 piAuth()');
  {
    const w = newWorld();
    w.navigator.userAgent = 'Mozilla/5.0 (Linux; Android 14) PiBrowser/2.4 AppleWebKit/537.36 Mobile Safari/537.36';
    ok(w.piUxTrigger('win') === true, 'Pi Browser → 유도 모달');
    eq(w.PIUX.kind, 'offer', 'Pi Browser → offer 모드');
    eq(w.__els.piuxTitle.textContent, '🏆 첫 승리, 축하합니다!', '첫 승리 제목');
    eq(w.__els.piuxGo.style.display, '', 'CTA 표시');
    eq(w.__els.piuxGo.textContent, 'π 로그인하고 +25,000칩 & 랭킹 기록 지키기', 'CTA 문구');
    eq(w.__els.piuxGuide.style.display, 'none', 'Pi Browser 에서는 이동 가이드 숨김');
    eq(w.__els.piuxManual.style.display, 'none', '직접 입력 대체 동선 숨김');
    ok(/25,000/.test(w.__els.piuxLead.textContent), '보너스 금액 안내(25,000)');

    /* CTA 클릭 → piAuth() 호출 */
    w.__piAuthResult = true;
    w.piUxGo();
    eq(w.__authCalls, 1, 'CTA → piAuth() 1회 실행');
    eq(w.__els.piuxMsg.textContent, I18N.kr.piuxWaitPi, '진행 안내 문구');
    ok(w.PIUX.kind === 'offer', '인증 진행 중에는 offer 유지');

    /* piAuth 를 부를 수 없는 환경이면 guide 로 전환 */
    w.__piAuthResult = false;
    w.piUxGo();
    eq(w.PIUX.kind, 'guide', 'piAuth 불가 → guide 전환');
    eq(w.__els.piuxGuide.style.display, '', 'guide 블록 표시');

    /* 파산 제목 */
    const w2 = newWorld();
    w2.navigator.userAgent = 'PiBrowser/2.4';
    w2.piUxTrigger('broke');
    eq(w2.__els.piuxTitle.textContent, '칩을 다 썼어요', '파산 제목');
    eq(w2.PIUX.kind, 'offer', 'Pi Browser 파산 → offer');

    /* 인증이 확인되면(savePi verified) 모달을 닫는다 */
    ok(/if \(typeof PIUX !== 'undefined' && PIUX\.open\) closePiUx\(\)/.test(src),
      'π 인증 확인(savePi verified) 시 모달을 닫는다');
  }

  /* ============================================================ */
  console.log('\n[8] A-수정 — 판 결과 훅(piUxAfterReveal) · 지갑 확인(piUxWalletCheck)');
  {
    /* 첫 승리 */
    let w = newWorld();
    w.S = { players: [{ chips: 50000, bankrupt: false }], ante: 1000 };
    w.piUxAfterReveal({ turn: 0, type: 'win' }, true);
    ok(w.PIUX.open && w.PIUX.reason === 'win', '내 자리(0번) 첫 승리 → win 유도 모달');

    /* AI 가 이긴 판(내 칩 여유) */
    w = newWorld();
    w.S = { players: [{ chips: 50000, bankrupt: false }], ante: 1000 };
    w.piUxAfterReveal({ turn: 1, type: 'win' }, false);
    ok(!w.PIUX.open, '남의 승리·칩 여유 → 아무 것도 안 뜸');

    /* 내 칩이 앤티 미만 → 파산/리필 필요 */
    w = newWorld();
    w.S = { players: [{ chips: 900, bankrupt: false }], ante: 1000 };
    w.piUxAfterReveal({ turn: 2, type: 'lose' }, false);
    ok(w.PIUX.open && w.PIUX.reason === 'broke', '내 칩 < 앤티 → broke 유도 모달');

    /* bankrupt 표시 */
    w = newWorld();
    w.S = { players: [{ chips: 0, bankrupt: true }], ante: 1000 };
    w.piUxAfterReveal({ turn: 1, type: 'win' }, false);
    ok(w.PIUX.open && w.PIUX.reason === 'broke', 'bankrupt → broke 유도 모달');

    /* 지갑 확인 */
    w = newWorld();
    w.__wallet = 0;
    w.piUxWalletCheck();
    ok(w.PIUX.open && w.PIUX.reason === 'broke', '로비 복귀 시 지갑 0 → broke 유도 모달');
    w = newWorld();
    w.__wallet = 50000;
    w.piUxWalletCheck();
    ok(!w.PIUX.open, '지갑에 칩이 있으면 안 뜸');

    /* 실제 코드에 훅이 배선돼 있는지 */
    ok(/piUxAfterReveal\(res, win\);/.test(src), 'doReveal 결과 렌더에서 piUxAfterReveal 호출');
    ok(/if \(S\.players\[0\] && S\.players\[0\]\.bankrupt && !ON\.isOn\(\)\) piUxTrigger\('broke'\);/.test(src),
      'showOver 에서 파산 시 piUxTrigger("broke")');
    ok(/piUxWalletCheck\(\);\s*\/\* 🔐 지갑이 바닥이면/.test(src), 'backToSetup 에서 piUxWalletCheck()');
    ok(/if \(stake < 1\) \{ toast\('💰 ' \+ t\('seedWallet'\), t\('seedEmpty'\), 2800\); piUxTrigger\('broke'\); return; \}/.test(src),
      'startGame 칩 0 → 파산 유도');
    ok(/piUxLoad\(\);\s*\/\* 🔐 '다시 보지 않기'/.test(src), '초기화에서 piUxLoad()');
    ok(/PIUX\.muted = true; piUxSave\(\); closePiUx\(\);/.test(src), '"다시 보지 않기" → muted 저장 후 닫기');
    ok(/if \(PIUX\.open\) renderPiUx\(\);/.test(src), '언어 전환 시 열린 모달 문구도 새 언어로');
  }

  /* ============================================================ */
  console.log('\n[9] 국/영 문구 쌍 — 새 키 전부 양쪽 언어에 존재');
  {
    const keys = Object.keys(I18N.kr).filter(k => k.startsWith('piux') || k === 'rnAssure');
    ok(keys.length >= 20, '새 문구 키 수', keys.length);
    keys.forEach(k => {
      ok(!!I18N.en[k] && !!I18N.kr[k], k + ' — 국/영 모두 존재');
    });
    ok(keys.every(k => (I18N.kr[k].match(/\{v\}/g) || []).length === (I18N.en[k].match(/\{v\}/g) || []).length),
      '{v} 치환 자리 개수가 국/영에서 같다');
    eq(I18N.kr.piuxGuideTitle, 'Pi Browser에서 열어야 π 인증이 됩니다', '국문 안내 제목');
    eq(I18N.kr.piuxCta, 'π 로그인하고 +{v}칩 & 랭킹 기록 지키기', '국문 CTA');
    ok(!!I18N.en.piuxGuideTitle && !!I18N.en.piuxCta, '영문 안내 제목·CTA 존재');
    ok(/piuxWinTitle: '🏆 첫 승리/.test(src) && /piuxBrokeTitle: '칩을 다 썼어요'/.test(src), '첫 승리/파산 제목 국문');
    ok(/piuxWinTitle: '🏆 First win/.test(src) && /piuxBrokeTitle: 'Out of chips'/.test(src), '첫 승리/파산 제목 영문');
  }

  /* ============================================================ */
  console.log('\n[10] 390px 정적 검수 — 넘침·잘림 방지 CSS');
  {
    const i0 = src.indexOf('.sheet.piux{');
    const i1 = src.indexOf('</style>', i0);
    const css = src.slice(i0, i1);
    ok(/max-height:88dvh[^}]*overflow-y:auto/.test(css), '.piuxbox 는 88dvh 안에서만 세로 스크롤(화면 밖 넘침 없음)');
    ok(/\.piuxhead h3\{[^}]*word-break:keep-all[^}]*overflow-wrap:anywhere/.test(css), '제목 줄바꿈(keep-all + anywhere)');
    ok(/\.piuxlead\{[^}]*overflow-wrap:anywhere/.test(css) && /\.piuxsub\{[^}]*overflow-wrap:anywhere/.test(css),
      '본문 줄바꿈');
    ok(/\.piuxlink\{[^}]*word-break:break-all[^}]*user-select:text/.test(css), '긴 URL 은 break-all + 직접 선택 가능');
    ok(/\.piuxsteps li\{[^}]*overflow-wrap:anywhere/.test(css), '2단계 안내 줄바꿈');
    ok(/\.piuxgo\{[^}]*white-space:normal/.test(css), 'CTA 라벨 줄바꿈 허용');
    ok(!/white-space:nowrap/.test(css), '이 모달 안에는 nowrap 이 없다');
    /* 고정 px 폭 — 번호 배지(17px) 말고는 없다 */
    const widths = [...css.matchAll(/(?:^|[;{])width\s*:\s*(\d+(?:\.\d+)?)px/g)].map(m => Number(m[1]));
    ok(widths.every(v => v <= 60), '고정 px 폭은 번호 배지(17px)뿐 — 390px 넘침 불가', widths);
    ok(/\.piuxfoot \.ghost\{flex:1;min-height:42px/.test(css), '하단 버튼은 가변 폭(flex:1) + 42px 이상 터치 높이');
    ok(/\.piuxcopy\{min-height:44px/.test(css) && /\.piuxgo\{min-height:46px/.test(css), '주요 버튼 터치 높이 44px 이상');
    ok(/\.sheetbox\{\s*width:100%;max-width:430px/.test(src), '.sheetbox 는 폭 100% · 최대 430px');
    ok(/\.piuxmsg:empty\{display:none\}/.test(css), '빈 상태 줄은 숨겨 빈 자리를 만들지 않는다');
    const modal = src.slice(src.indexOf('id="piuxSheet"'), src.indexOf('</div>\n</div>', src.indexOf('id="piuxSheet"')) + 5);
    ok(!/<img/.test(modal), '모달에 외부 이미지 없음(오프라인 안전)');
    ok(modal.length < 4000, '모달 마크업 크기 정상', modal.length);
  }

  console.log('\n결과: ' + pass + ' 통과 / ' + fail + ' 실패');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
