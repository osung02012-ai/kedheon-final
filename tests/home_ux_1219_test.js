#!/usr/bin/env node
/**
 * kedheon.com 본진 4가지 UX·언어 수정 회귀 검사 (`npm run test:homeux`)
 *  2026-12-19
 *
 *  1. 월남뽕 '준비 중' → '무료 체험'(Free Play) 배지 + hubNote 정리
 *  2. 지갑 권한 없음 안심 문구 — PiFirstVisitModal(10개 언어) · WolnambbongSection(한/영) · HomeApp(10개 언어)
 *  3. 새로고침 시 선택 언어 유지 — kedheon:lang 저장/복원(첫 접속 기본은 EN)
 *  4. 한영 혼합 제거 — 팝업은 배경 문서 언어와 같게(단위 검사는 first_visit_lang_test.js)
 */

const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const ROOT = path.resolve(__dirname, '..');

function loadTs(rel) {
  const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const out = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 }
  }).outputText;
  const mod = { exports: {} };
  new Function('exports', 'module', 'require', out)(mod.exports, mod, () => {
    throw new Error(`${rel} 가 런타임 import 를 가집니다 — 타입 import 만 허용됩니다.`);
  });
  return mod.exports;
}

const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

let passed = 0;
const failures = [];
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failures.push(`${name} — ${err.message}`);
    console.error(`  ✗ ${name}`);
    console.error(`    ${err.message}`);
  }
}
function eq(actual, expected, label) {
  if (actual !== expected) throw new Error(`${label}: 기대 ${JSON.stringify(expected)}, 실제 ${JSON.stringify(actual)}`);
}
function ok(cond, label) {
  if (!cond) throw new Error(label);
}

const homeLang = loadTs('app/lib/homeLang.ts');
const freePlay = loadTs('app/lib/freePlayLabel.ts');
const home = read('app/HomeApp.tsx');
const wnb = read('app/components/WolnambbongSection.tsx');
const modal = read('app/components/PiFirstVisitModal.tsx');
const hack = read('app/components/HackathonNote.tsx');
const bot = read('app/components/BeomGuideBot.tsx');

console.log('\n[1] 월남뽕 무료 체험 배지');
test('freePlayLabel — 한국어 "무료 체험", 영어 "Free Play"', () => {
  eq(freePlay.freePlayLabel('KR'), '무료 체험', 'KR');
  eq(freePlay.freePlayLabel('ko'), '무료 체험', 'ko');
  eq(freePlay.freePlayLabel('EN'), 'Free Play', 'EN');
  eq(freePlay.freePlayLabel('en'), 'Free Play', 'en');
});
test('freePlayLabel — 10개 언어 모두 값이 있고 모르는 코드는 영어', () => {
  for (const code of ['KR', 'EN', 'CN', 'JP', 'ES', 'VN', 'FR', 'PT', 'RU', 'ID']) {
    ok(String(freePlay.freePlayLabel(code) || '').trim().length > 0, `${code} 비어 있음`);
  }
  eq(freePlay.freePlayLabel('de'), 'Free Play', 'de fallback');
});
test('HomeApp 06 월남뽕 머리글은 SoonBadge 가 아니라 FreePlayBadge 를 단다', () => {
  ok(home.includes("import FreePlayBadge from './components/FreePlayBadge';"), 'FreePlayBadge import 없음');
  ok(home.includes('<FreePlayBadge lang={lang}'), 'FreePlayBadge 사용 없음');
  const idx = home.indexOf('WNB_HEAD[lang');
  ok(idx > 0, 'WNB_HEAD 위치 없음');
  const around = home.slice(idx, idx + 400);
  ok(!around.includes('<SoonBadge'), '월남뽕 머리글에 SoonBadge 가 남아 있음');
  ok(around.includes('<FreePlayBadge'), '월남뽕 머리글에 FreePlayBadge 없음');
});
test('hubNote 10개 언어 — 월남뽕을 무료 체험으로 안내하고 06 을 가리킨다', () => {
  const notes = home.split('\n').filter(l => /^\s*hubNote:/.test(l));
  eq(notes.length, 10, 'hubNote 개수');
  for (const line of notes) {
    ok(line.includes('06'), `06 안내 없음: ${line.slice(0, 60)}`);
    ok(!/월남뽕 K-놀이도 제출 대상이 아니어서 모두/.test(line), '옛 문구가 남아 있음');
  }
  const kr = notes.find(l => l.includes('제출 본체'));
  const en = notes.find(l => l.includes('submitted to the Pi Next'));
  ok(kr && kr.includes('무료로 체험할 수 있습니다'), 'KR hubNote 무료 체험 문구 없음');
  ok(en && en.includes('free play'), 'EN hubNote free play 문구 없음');
});
test('HackathonNote · BeomGuideBot 도 월남뽕 무료 체험으로 맞춘다', () => {
  ok(!hack.includes("월남뽕 K-놀이도 제출 대상이 아니어서 모두 ‘준비 중’"), 'HackathonNote 옛 문구');
  ok(hack.includes('무료로 체험할 수 있습니다'), 'HackathonNote KR 무료 체험 없음');
  ok(hack.includes('free play'), 'HackathonNote EN free play 없음');
  ok(!bot.includes('월남뽕 K-놀이도 제출 대상이 아니어서 이들은 화면에'), 'BeomGuideBot 옛 KR 문구');
  ok(!bot.includes('the Wolnambbong K-play is not part of the submission either, and all of them are marked'), 'BeomGuideBot 옛 EN 문구');
});

console.log('\n[2] 안심 문구 — 실제 Pi.authenticate 스코프(username·payments)와 일치');
const KO = '닉네임·결제 요청용 · 비밀번호·비밀구절(24단어) 미요구 · 결제는 직접 승인할 때만 진행';
const EN = 'Username & payment approval only — never asks for password or passphrase; payments run only when you approve';
const WNB_KO = '닉네임 연동 전용 · 비밀번호·비밀구절(24단어) 미요구 · 무료 체험(결제 없음)';
const WNB_EN = 'Username only — never asks for password or passphrase · free play (no payments)';
test('실제 스코프 확인 — PiProvider 는 username+payments, 월남뽕 게임은 username 만', () => {
  const provider = read('app/components/PiProvider.tsx');
  ok(provider.includes("Pi.authenticate(['username', 'payments']"), 'PiProvider 스코프가 username·payments 가 아님');
  const wnbHtml = read('public/wolnambbong.html');
  ok(wnbHtml.includes("window.Pi.authenticate(['username']"), '월남뽕은 username 스코프가 아님');
  ok(!wnbHtml.includes('createPayment'), '월남뽕에 결제 호출이 생겼다');
});
test('옛 "지갑·자산 접근 없음" 문구가 3대 앱·월남뽕에 남아 있지 않다', () => {
  for (const rel of ['app/HomeApp.tsx', 'app/components/PiFirstVisitModal.tsx', 'app/components/WolnambbongSection.tsx', 'app/components/pi-gate-i18n.ts', 'public/wolnambbong.html']) {
    const src = read(rel);
    ok(!src.includes('지갑·자산 접근 없음'), `${rel} 에 옛 국문 문구 잔존`);
    ok(!src.includes('no wallet or asset access'), `${rel} 에 옛 영문 문구 잔존`);
  }
});
test('PiFirstVisitModal — 10개 언어 reassure + 실제 렌더', () => {
  const copyBlock = modal.slice(modal.indexOf('const COPY:'), modal.indexOf('/** 인증이 불가능한 환경'));
  const count = (copyBlock.match(/reassure:/g) || []).length;
  eq(count, 10, 'COPY reassure 개수');
  ok(copyBlock.includes(`reassure: '${KO}'`), '한국어 안심 문구');
  ok(copyBlock.includes(`reassure: '${EN}'`), '영어 안심 문구');
  ok(modal.includes('{t.reassure}'), '팝업 렌더에 reassure 없음');
});
test('WolnambbongSection — 무료 체험 스코프(username 만) 문구 + 렌더', () => {
  const tBlock = wnb.slice(wnb.indexOf('const T = {'), wnb.indexOf('/** 안내 문장은'));
  ok(tBlock.includes(`reassure: '${WNB_KO}'`), 'KR reassure');
  ok(tBlock.includes(`reassure: '${WNB_EN}'`), 'EN reassure');
  ok(wnb.includes('{L.reassure}'), '섹션 렌더에 reassure 없음');
});
test('HomeApp — Dictionary.piReassure 10개 언어(실제 스코프 문구) + 02 섹션 렌더', () => {
  const dictBlock = home.slice(home.indexOf('const DICT:'), home.indexOf('// Keep <html lang>'));
  const count = (dictBlock.match(/^\s*piReassure:/gm) || []).length;
  eq(count, 10, 'piReassure 개수');
  ok(dictBlock.includes(`piReassure: "${KO}"`), 'KR piReassure');
  ok(dictBlock.includes(`piReassure: "${EN}"`), 'EN piReassure');
  ok(home.includes('<SafeText text={L.piReassure} />'), 'HomeApp 렌더에 piReassure 없음');
});
test('공통 인증 안내 — GATE.reassure 10개국어 · PiAuthSheet · PiReadOnlyBanner(editorial) · PiBrowserHintBanner', () => {
  const gateSrc = read('app/components/pi-gate-i18n.ts');
  const g0 = gateSrc.indexOf('reassure: [');
  ok(g0 > 0, 'GATE.reassure 없음');
  const gateBlock = gateSrc.slice(g0, gateSrc.indexOf('] as L10', g0));
  const lines = gateBlock.split('\n').filter(l => /^\s*'/.test(l));
  eq(lines.length, 10, 'GATE.reassure 항목 수');
  ok(gateBlock.includes(KO), 'GATE.reassure 국문');
  ok(gateBlock.includes(EN), 'GATE.reassure 영문');
  const sheet = read('app/components/PiAuthSheet.tsx');
  ok(sheet.includes('gate(GATE.reassure, lang)'), 'PiAuthSheet 안심 문구 없음');
  const ro = read('app/components/PiReadOnlyBanner.tsx');
  ok(ro.includes('gate(GATE.reassure, gateLang)'), 'PiReadOnlyBanner 안심 문구 없음');
  const hint = read('app/components/PiBrowserHintBanner.tsx');
  ok(hint.includes('GATE.reassure[0]') && hint.includes('GATE.reassure[1]'), 'PiBrowserHintBanner 안심 문구 없음');
});

console.log('\n[3] 새로고침 시 선택 언어 유지');
test('resolveHomeLang — ?lang= 이 먼저, 없으면 저장값, 둘 다 없으면 null', () => {
  eq(homeLang.HOME_LANG_STORAGE_KEY, 'kedheon:lang', '저장 키');
  eq(homeLang.resolveHomeLang('ko', 'EN'), 'KR', 'url ko 우선');
  eq(homeLang.resolveHomeLang(null, 'KR'), 'KR', '저장값 복원');
  eq(homeLang.resolveHomeLang('', 'EN'), 'EN', '저장값 EN');
  eq(homeLang.resolveHomeLang('kr', null), 'KR', 'url kr');
  eq(homeLang.resolveHomeLang('de', null), null, '모르는 값은 null → 기본 EN');
  eq(homeLang.resolveHomeLang(null, 'xx'), null, '모르는 저장값은 null');
});
test('HomeApp — 마운트 시 저장값 복원, 드롭다운 변경 시 저장', () => {
  ok(home.includes('localStorage.getItem(HOME_LANG_STORAGE_KEY)'), 'getItem 없음');
  ok(home.includes('localStorage.setItem(HOME_LANG_STORAGE_KEY, next)'), 'setItem 없음');
  ok(home.includes('resolveHomeLang(urlLang, savedLang)'), 'resolveHomeLang 사용 없음');
  ok(home.includes('onChange={handleLangChange}'), '드롭다운이 handleLangChange 가 아님');
  ok(home.includes("useState<Lang>(initialLang ?? 'EN')"), '첫 접속 기본값이 EN 이 아님');
});

console.log('\n[4] 한영 혼합 표기 정리');
test('HomeApp — BEOM 일일 적립 표기를 KR/EN 각각 쓴다(하드코딩 +50 / DAY 제거)', () => {
  ok(!/>\+50 \/ DAY</.test(home), '렌더에 +50 / DAY 하드코딩이 남음');
  ok(home.includes('{H.daily}'), 'H.daily 렌더 없음');
  ok(home.includes("daily: '+50 / 일'"), 'KR daily 없음');
  ok(home.includes("daily: '+50 / DAY'"), 'EN daily 없음');
});
test('EN 사전(HERO EN·DICT EN)에 한글이 남아 있지 않다', () => {
  const heroStart = home.indexOf('  EN: {', home.indexOf('const HERO'));
  const heroEndMark = home.indexOf('\n};\n', heroStart);
  const heroEn = home.slice(heroStart, heroEndMark).replace(/\/\*[\s\S]*?\*\//g, '');
  /* HERO EN 의 유일한 한글 허용: 발음 안내 '케데헌' */
  const heroStripped = heroEn.replace(/케데헌/g, '');
  ok(!/[\uAC00-\uD7A3]/.test(heroStripped), 'HERO EN 에 한글 잔존: ' + (heroStripped.match(/[\uAC00-\uD7A3]+/) || [''])[0]);
  const dictEn = home.slice(home.indexOf('  EN: {', home.indexOf('const DICT')), home.indexOf('  CN: {'));
  ok(!/[\uAC00-\uD7A3]/.test(dictEn), 'DICT EN 에 한글 잔존');
});
test('WolnambbongSection EN 사전에 한글이 남아 있지 않다', () => {
  const tEn = wnb.slice(wnb.indexOf('  EN: {'), wnb.indexOf('} as const;'));
  ok(!/[\uAC00-\uD7A3]/.test(tEn), 'WNB EN 에 한글 잔존: ' + (tEn.match(/[\uAC00-\uD7A3]+/) || [''])[0]);
});

console.log('\n[5] Kedheon KR 영어 라벨 정리');
test('HERO KR — About Kedheon · powered by Pi 를 한국어로', () => {
  const heroKr = home.slice(home.indexOf('const HERO'), home.indexOf('  EN: {', home.indexOf('const HERO')));
  ok(!heroKr.includes("'About Kedheon'"), 'About Kedheon 잔존');
  ok(!heroKr.includes("'powered by Pi'"), 'powered by Pi 잔존');
  ok(heroKr.includes("about: 'Kedheon 소개'"), 'KR about 문구');
  ok(heroKr.includes("poweredBy: 'Pi Network 기반'"), 'KR poweredBy 문구');
});
test('KR 탭·배지 — ROOKIE/PIONEER 를 초보자/파이오니어로, 하드코딩 영문 제거', () => {
  const dictKr = home.slice(home.indexOf('const DICT'), home.indexOf('  EN: {', home.indexOf('const DICT')));
  ok(dictKr.includes('rookie: "초보자", pioneer: "파이오니어"'), 'KR 탭 라벨');
  ok(home.includes('{L.pioneer} →'), 'PIONEER 전환 버튼이 L.pioneer 가 아님');
  ok(!/^\s*PIONEER →\s*$/m.test(home), '하드코딩 PIONEER → 잔존');
  ok(home.includes("heroLang === 'KR'") || home.includes("lang !== 'KR'"), 'KR 가이드 버튼 ROOKIE 토큰 분기 없음');
  ok(home.includes('liveBadge: "실제 QR"'), 'KR liveBadge 한국어');
});
test('PiCategoryGuide GUIDE 토큰 — KR 은 가이드', () => {
  const guide = read('app/components/PiCategoryGuide.tsx');
  ok(guide.includes("{g === 'KR' ? '가이드' : 'GUIDE'}"), 'GUIDE 토큰 분기 없음');
});
test('LegalLinks — lang 이 KR 이면 개인정보처리방침 / 이용약관만, EN 이면 영문만', () => {
  const links = read('app/components/LegalLinks.tsx');
  ok(links.includes("'개인정보처리방침'") && links.includes("'이용약관'"), 'KR 법적 문서 이름 없음');
  ok(links.includes("'Privacy Policy'") && links.includes("'Terms of Service'"), 'EN 법적 문서 이름 없음');
  ok(home.includes('<LegalLinks lang={lang}'), 'HomeApp 이 lang 을 넘기지 않음');
});
test('주요 컴포넌트 KR 라벨 — 후원 등급 · 기여 · 보상 · 본인 확인', () => {
  const rewards = read('app/components/MapaeRewards.tsx');
  const grade = read('app/components/MapaeGrade.tsx');
  const pass = read('app/components/pass-i18n.ts');
  ok(rewards.includes("eyebrow: '기여 · 보상'"), 'MapaeRewards KR eyebrow');
  ok(!rewards.includes("eyebrow: 'MY CONTRIBUTION',\n    title: '내 기여'") , 'MapaeRewards KR 에 MY CONTRIBUTION 잔존');
  ok(grade.includes("eyebrow: '후원 등급'"), 'MapaeGrade KR eyebrow');
  ok(grade.includes("title: '마패 등급'"), 'MapaeGrade KR title 유지');
  ok(pass.includes("'Pi 로그인'") && !pass.includes('본인 확인 · Pi KYC'), 'pass-i18n KR humanVerified');
});

if (failures.length > 0) {
  console.error(`\n[test:homeux] 실패 ${failures.length}건 / 통과 ${passed}건`);
  process.exit(1);
}
console.log(`\n[test:homeux] 통과 — ${passed}건`);
