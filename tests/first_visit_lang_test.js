#!/usr/bin/env node
/**
 * 첫 진입 팝업 언어 판별 — 단위 검사 (`npm run test:lang`)
 *
 *  2026-12-19 주군 지적의 회귀 방지: 팝업이 배경 페이지와 다른 언어로 떠서 한영이 섞여 보이면 안 된다.
 *  → 팝업은 배경 화면이 쓰는 문서 언어(`<html lang>`)와 같아야 하고, `?lang=` 과 이 앱에서 직접
 *    고른 저장값이 그 앞에 선다. 브라우저 기기 언어는 문서가 자기 언어를 정하지 못했을 때만 쓴다.
 *  판단 규칙은 `app/lib/firstVisitLang.ts` 한 곳에 있고, 이 검사가 그 우선순위를 고정한다.
 *
 *  우선순위 ① ?lang= ② 이 앱의 저장값(예: kedheon:lang) ③ 현재 <html lang> ④ 지원 안 하는 문서 언어 → en
 *           ⑤ 문서 언어가 없을 때만 navigator ⑥ en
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

const { chooseFirstVisitLang, toFirstVisitLang, SAVED_LANG_KEYS } = loadTs('app/lib/firstVisitLang.ts');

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
test('kedheon:lang 저장 키가 목록에 있다', () => {
  if (!SAVED_LANG_KEYS.includes('kedheon:lang')) throw new Error('kedheon:lang 키 없음');
});

console.log('\n[2] 배경 문서(<html lang>)가 기기 언어보다 먼저 — 2026-12-19 회귀');
test('html lang=en 배경 + ko-KR 기기 → 영어 (한국어 팝업이 뜨면 한영 혼합)', () => {
  expectLang(chooseFirstVisitLang({ docLang: 'en', navLangs: ['ko-KR', 'ko'] }), 'en', 'ko-KR / html lang=en');
});
test('html lang=ko 배경 + en-US 기기 → 한국어', () => {
  expectLang(chooseFirstVisitLang({ docLang: 'ko', navLangs: ['en-US', 'en'] }), 'ko', 'en-US / html lang=ko');
});
test('html lang=ja 배경 + ko-KR 기기 → 일본어', () => {
  expectLang(chooseFirstVisitLang({ docLang: 'ja', navLangs: ['ko-KR'] }), 'ja', 'ja-JP');
});
test('배경이 지원하지 않는 언어(de)면 영어로 폴백(배경 앱도 영어)', () => {
  expectLang(chooseFirstVisitLang({ docLang: 'de', navLangs: ['ko-KR'] }), 'en', 'de doc');
});
test('문서 언어가 아예 없을 때만 기기 언어를 쓴다', () => {
  expectLang(chooseFirstVisitLang({ docLang: '', navLangs: ['ko-KR'] }), 'ko', 'no doc');
  expectLang(chooseFirstVisitLang({ navLangs: ['de-DE', 'ko-KR', 'en'] }), 'ko', 'list');
});
test('문서 언어도 기기 언어도 없으면 영어', () => {
  expectLang(chooseFirstVisitLang({}), 'en', 'empty');
  expectLang(chooseFirstVisitLang({ docLang: 'en', navLangs: ['de-DE'] }), 'en', 'unsupported nav');
});

console.log('\n[3] ?lang= · 저장된 선택 — 문서 언어보다 먼저');
test('?lang=ko 는 문서 언어(en)·기기 언어보다 먼저다', () => {
  expectLang(chooseFirstVisitLang({ urlLang: 'ko', docLang: 'en', navLangs: ['en-US'] }), 'ko', 'url ko');
});
test('?lang=es 는 저장된 한국어 선택보다 먼저다(공유 링크 우선)', () => {
  expectLang(chooseFirstVisitLang({ urlLang: 'es', savedLang: 'KR', docLang: 'ko', navLangs: ['ko-KR'] }), 'es', 'url es');
});
test('저장된 선택(kedheon:lang=KR)은 문서 언어(en)보다 먼저다', () => {
  expectLang(chooseFirstVisitLang({ savedLang: 'KR', docLang: 'en', navLangs: ['en-US'] }), 'ko', 'saved KR');
});
test('저장된 선택이 없으면 문서 언어를 따른다', () => {
  expectLang(chooseFirstVisitLang({ savedLang: null, docLang: 'ko', navLangs: ['en-US'] }), 'ko', 'doc ko');
});

if (failures.length > 0) {
  console.error(`\n[test:lang] 실패 ${failures.length}건 / 통과 ${passed}건`);
  process.exit(1);
}
console.log(`\n[test:lang] 통과 — ${passed}건`);
