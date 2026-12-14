#!/usr/bin/env node
/**
 * 첫 진입 팝업 언어 판별 — 단위 검사 (`npm run test:lang`)
 *
 *  2026-12-15 주군 지적의 회귀 방지: 한국어 폰(ko-KR)이 `<html lang="en">` 인 케데헌 대문에
 *  들어왔는데 팝업이 영어로 뜨면 안 된다. 판단 규칙은 `app/lib/firstVisitLang.ts` 한 곳에 있고,
 *  이 검사가 그 우선순위를 고정한다.
 *
 *  우선순위 ① ?lang= ② 앱에서 직접 고른 언어(저장값·방금 바뀐 <html lang>) ③ navigator ④ <html lang> ⑤ en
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

const { chooseFirstVisitLang, toFirstVisitLang } = loadTs('app/lib/firstVisitLang.ts');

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

function expectLang(actual, expected, label) {
  if (actual !== expected) throw new Error(`${label}: 기대 '${expected}', 실제 '${actual}'`);
}

console.log('\n[1] 표기 정규화');
test('ko-KR · KR · kr 은 모두 ko', () => {
  for (const raw of ['ko-KR', 'ko', 'KR', 'kr', 'ko_KR']) expectLang(toFirstVisitLang(raw), 'ko', raw);
});
test('cn·jp·vn 표기를 zh·ja·vi 로 맞춘다', () => {
  expectLang(toFirstVisitLang('cn'), 'zh', 'cn');
  expectLang(toFirstVisitLang('jp'), 'ja', 'jp');
  expectLang(toFirstVisitLang('vn'), 'vi', 'vn');
});
test('지원하지 않는 언어(de-DE)와 빈 값은 null', () => {
  expectLang(toFirstVisitLang('de-DE'), null, 'de-DE');
  expectLang(toFirstVisitLang(''), null, 'empty');
  expectLang(toFirstVisitLang(null), null, 'null');
});

console.log('\n[2] 주군 지적 회귀 — 기기 언어가 문서 기본값보다 먼저');
test('ko-KR 기기 + <html lang="en"> → 한국어 (영어로 뜨면 실패)', () => {
  const { lang } = chooseFirstVisitLang({ docLang: 'en', navLangs: ['ko-KR', 'ko'], baselineDocLang: null });
  expectLang(lang, 'ko', 'ko-KR / html lang=en');
});
test('navigator.language 만 있는 경우에도 한국어', () => {
  expectLang(chooseFirstVisitLang({ docLang: 'en', navLangs: ['ko-KR'] }).lang, 'ko', 'navigator.language');
});
test('en-US 기기 + <html lang="en"> → 영어', () => {
  expectLang(chooseFirstVisitLang({ docLang: 'en', navLangs: ['en-US', 'en'] }).lang, 'en', 'en-US');
});
test('일본어 기기(ja-JP) → 일본어', () => {
  expectLang(chooseFirstVisitLang({ docLang: 'en', navLangs: ['ja-JP', 'ja'] }).lang, 'ja', 'ja-JP');
});
test('지원하지 않는 기기 언어(de-DE) → 문서 기본값(영어)', () => {
  expectLang(chooseFirstVisitLang({ docLang: 'en', navLangs: ['de-DE'] }).lang, 'en', 'de-DE');
});
test('기기 언어 목록은 앞에서부터 지원되는 첫 언어를 쓴다', () => {
  expectLang(chooseFirstVisitLang({ docLang: 'en', navLangs: ['de-DE', 'ko-KR', 'en'] }).lang, 'ko', 'list');
});

console.log('\n[3] ?lang= · 저장된 선택 · 앱 언어 변경');
test('?lang=ko 는 기기 언어(en-US)보다 먼저다', () => {
  expectLang(chooseFirstVisitLang({ urlLang: 'ko', docLang: 'en', navLangs: ['en-US'] }).lang, 'ko', 'url ko');
});
test('?lang=es 는 저장된 한국어 선택보다 먼저다(공유 링크 우선)', () => {
  expectLang(chooseFirstVisitLang({ urlLang: 'es', savedLang: 'KR', docLang: 'ko', navLangs: ['ko-KR'] }).lang, 'es', 'url es');
});
test('저장된 선택(hangang:lang=KR)은 기기 언어(en-US)보다 먼저다', () => {
  expectLang(chooseFirstVisitLang({ savedLang: 'KR', docLang: 'en', navLangs: ['en-US'] }).lang, 'ko', 'saved KR');
});
test('앱이 <html lang> 을 바꿔 쓰면(기준값과 다름) 그 언어를 따른다', () => {
  const picked = chooseFirstVisitLang({ docLang: 'ja', baselineDocLang: 'en', navLangs: ['ko-KR'] });
  expectLang(picked.lang, 'ja', 'doc changed');
});
test('기준값과 같은 <html lang> 은 기기 언어를 이기지 못한다', () => {
  const picked = chooseFirstVisitLang({ docLang: 'en', baselineDocLang: 'en', navLangs: ['ko-KR'] });
  expectLang(picked.lang, 'ko', 'baseline en');
});
test('첫 호출은 기준값을 문서 언어로 잡아 돌려준다', () => {
  const picked = chooseFirstVisitLang({ docLang: 'en', navLangs: ['ko-KR'], baselineDocLang: null });
  expectLang(picked.baselineDocLang, 'en', 'baseline');
});

console.log('\n[4] 아무 값도 없을 때');
test('전부 비면 영어', () => {
  expectLang(chooseFirstVisitLang({}).lang, 'en', 'empty');
});

if (failures.length > 0) {
  console.error(`\n[test:lang] 실패 ${failures.length}건 / 통과 ${passed}건`);
  process.exit(1);
}
console.log(`\n[test:lang] 통과 — ${passed}건`);
