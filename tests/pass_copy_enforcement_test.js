#!/usr/bin/env node
/**
 * 문구 ↔ 서버 강제 1:1 자동 검사  (`npm run check:pass`)
 *
 *  이 검사 하나가 "문구는 있는데 서버는 안 막는" 상태(G4·G5)의 재발을 막는다.
 *
 *  1) pass-i18n 의 혜택 문구(benefit*)마다 그 앱의 Capability 가 최소 1개 있고 enforce 가 있다
 *  2) 모든 CapabilityDef.enforce 는 1개 이상이고, 라우트 파일이 실제로 존재한다
 *  3) 모든 상품(ProductDef)의 id 가 고유하고, appId 가 앱 레지스트리에 있으며,
 *     kind 마다 정산 규칙(pay_events.kind 허용값)이 있다
 *  4) apps.ts 의 piKeyEnv 가 .env.example 에 이름으로 존재한다 (fallback 키 포함)
 *  5) PASS_TEXT · PAYWALL_TEXT 의 모든 문구가 정확한 10-tuple (10개국어)
 *  6) capability.copyKey 가 PASS_TEXT 에 실재한다
 *  7) Hangang 혜택/스트립 문구에 '프리미엄 3일 코스' 같은 실행 불가한 유료 주장이 없다 (D1=A)
 *
 *  TypeScript 파일은 설치된 typescript 로 그 자리에서 변환해 읽는다(별도 빌드 불필요).
 *  실패하면 종료코드 1 — CI·배포 전 검사에 그대로 쓸 수 있다.
 */

const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const ROOT = path.resolve(__dirname, '..');
const failures = [];
const notes = [];

function fail(message) {
  failures.push(message);
}

function loadTs(rel) {
  const file = path.join(ROOT, rel);
  const src = fs.readFileSync(file, 'utf8');
  const out = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 }
  }).outputText;
  const mod = { exports: {} };
  const req = name => {
    throw new Error(`${rel} 가 런타임 import 를 가집니다(${name}). 타입 import 만 허용됩니다.`);
  };
  // eslint-disable-next-line no-new-func
  new Function('exports', 'module', 'require', out)(mod.exports, mod, req);
  return mod.exports;
}

/* ── 1. 레지스트리·문구 읽기 ────────────────────────────────────── */
let apps, products, capabilities, passMod, paywallMod;
try {
  apps = loadTs('app/lib/registry/apps.ts');
  products = loadTs('app/lib/registry/products.ts');
  capabilities = loadTs('app/lib/registry/capabilities.ts');
  passMod = loadTs('app/components/pass-i18n.ts');
  paywallMod = loadTs('app/components/paywall-i18n.ts');
} catch (err) {
  console.error('[check:pass] 모듈을 읽지 못했습니다:', err.message);
  process.exit(1);
}

const APPS = apps.APPS || [];
const PRODUCTS = products.PRODUCTS || [];
const CAPABILITIES = capabilities.CAPABILITIES || [];
const PASS_TEXT = passMod.PASS_TEXT || {};
const PAYWALL_TEXT = paywallMod.PAYWALL_TEXT || {};

/* ── 2. 검사 ──────────────────────────────────────────────────── */
const APP_IDS = new Set(APPS.map(a => a.id));

// 2-1 앱 엔트리 정합
for (const app of APPS) {
  if (!app.id || !APP_IDS.has(app.id)) fail(`apps: id 누락/중복 (${app && app.id})`);
  if (!app.piKeyEnv) fail(`apps: ${app.id} 에 piKeyEnv 가 없습니다`);
  if (!app.publicUrl) fail(`apps: ${app.id} 에 publicUrl 이 없습니다`);
}

// 2-2 capability
//  kind 허용값 = pay_events.kind 제약(20261209_pay_events.sql + 20261215_pi_utility_entitlements.sql 확장)
const kindsAllowed = new Set(['pass', 'donation', 'escrow', 'boost', 'qr', 'p2p', 'entitlement']);
const capKeys = new Set();
for (const cap of CAPABILITIES) {
  if (!cap.key) fail('capabilities: key 누락');
  if (capKeys.has(cap.key)) fail(`capabilities: key 중복 (${cap.key})`);
  capKeys.add(cap.key);

  if (!Array.isArray(cap.enforce) || cap.enforce.length === 0) {
    fail(`capabilities: ${cap.key} 에 enforce(서버 강제 지점)가 없습니다 — 문구만 있는 혜택은 팔 수 없습니다`);
  } else {
    for (const item of cap.enforce) {
      if (!item.route || !item.route.startsWith('/api/')) fail(`capabilities: ${cap.key} enforce.route 형식 오류 (${item.route})`);
      if (!item.file || !fs.existsSync(path.join(ROOT, item.file))) {
        fail(`capabilities: ${cap.key} 강제 라우트 파일이 없습니다 (${item.file})`);
      }
    }
  }
  if (cap.appId !== '*' && !APP_IDS.has(cap.appId)) fail(`capabilities: ${cap.key} 의 appId(${cap.appId})가 레지스트리에 없습니다`);
  if (!PASS_TEXT[cap.copyKey]) fail(`capabilities: ${cap.key} 의 copyKey(${cap.copyKey})가 pass-i18n 에 없습니다`);
}

// 2-3 혜택 문구(benefit*)마다 그 앱의 강제 capability 가 있어야 한다
const BENEFIT_APP = { benefitKedheon: 'kedheon', benefitFact: 'factfilter', benefitHangang: 'hangang' };
for (const key of Object.keys(BENEFIT_APP)) {
  if (!PASS_TEXT[key]) {
    fail(`pass-i18n: 혜택 문구 ${key} 가 사라졌습니다 (앱별 혜택 1줄은 유지)`);
    continue;
  }
  const appId = BENEFIT_APP[key];
  const enforced = CAPABILITIES.filter(c => c.appId === appId && Array.isArray(c.enforce) && c.enforce.length > 0);
  if (enforced.length === 0) fail(`capabilities: ${appId} 혜택 문구(${key})에 대응하는 서버 강제 기능이 없습니다`);
}
for (const key of Object.keys(PASS_TEXT)) {
  if (key.startsWith('benefit') && !BENEFIT_APP[key]) {
    fail(`pass-i18n: 검사되지 않은 혜택 문구 ${key} — BENEFIT_APP 매핑에 추가하세요`);
  }
}

// 2-4 상품
const productIds = new Set();
for (const product of PRODUCTS) {
  if (!product.id) fail('products: id 누락');
  if (productIds.has(product.id)) fail(`products: id 중복 (${product.id})`);
  productIds.add(product.id);
  if (!APP_IDS.has(product.appId)) fail(`products: ${product.id} 의 appId(${product.appId})가 레지스트리에 없습니다`);
  if (!kindsAllowed.has(product.kind)) fail(`products: ${product.id} 의 kind(${product.kind})에 정산 규칙이 없습니다`);
  if (!['platform', 'recipient', 'escrow'].includes(product.settlement)) {
    fail(`products: ${product.id} 의 settlement(${product.settlement}) 값이 잘못되었습니다`);
  }
  if (typeof product.pricePi !== 'number' && !['tiered', 'dynamic'].includes(product.pricePi)) {
    fail(`products: ${product.id} 의 pricePi 는 숫자 또는 tiered/dynamic 이어야 합니다`);
  }
  if (!product.metadata || !Array.isArray(product.metadata.required) || product.metadata.required.length === 0) {
    fail(`products: ${product.id} 에 metadata.required 가 없습니다 — 다른 상품 결제가 통과할 수 있습니다`);
  }
}
if (!productIds.has('pass_30d')) fail('products: pass_30d 가 없습니다');

// 2-5 키 env 이름
const envExample = fs.existsSync(path.join(ROOT, '.env.example'))
  ? fs.readFileSync(path.join(ROOT, '.env.example'), 'utf8')
  : '';
for (const app of APPS) {
  if (!envExample.includes(app.piKeyEnv)) {
    fail(`.env.example: ${app.id} 의 키 이름(${app.piKeyEnv})이 문서에 없습니다`);
  }
}
if (!envExample.includes('PI_API_KEY')) notes.push('공용 fallback 키 이름(PI_API_KEY)이 .env.example 에 없습니다');

// 2-6 10개국어 튜플
function checkTuples(label, dict) {
  const keys = Object.keys(dict);
  if (keys.length === 0) fail(`${label}: 문구가 비어 있습니다`);
  for (const key of keys) {
    const tuple = dict[key];
    if (!Array.isArray(tuple) || tuple.length !== 10) {
      fail(`${label}.${key}: 10개국어 튜플이 아닙니다 (${Array.isArray(tuple) ? tuple.length : typeof tuple} 개)`);
      continue;
    }
    for (const text of tuple) {
      if (typeof text !== 'string' || text.trim() === '') fail(`${label}.${key}: 빈 문구가 있습니다`);
    }
  }
}
checkTuples('pass-i18n', PASS_TEXT);
checkTuples('paywall-i18n', PAYWALL_TEXT);

// 2-7 Hangang 문구에 실행 불가한 '프리미엄 코스' 주장 금지 (D1=A)
for (const key of ['benefitHangang', 'stripHangang']) {
  const text = (PASS_TEXT[key] || []).join(' ');
  if (/프리미엄|premium/i.test(text)) {
    fail(`pass-i18n.${key}: 3일 코스는 무료인데 '프리미엄' 유료 혜택으로 표기하고 있습니다 (D1=A)`);
  }
}

// 2-8 패스 가격은 전 등급 1 π 단일가(2026-12-15 확정) — 문구·계산이 함께 어긋나지 않게
let passPlan = null;
try {
  passPlan = loadTs('app/lib/passPlan.ts');
} catch (err) {
  fail(`passPlan.ts 를 읽지 못했습니다: ${err.message}`);
}
if (passPlan) {
  for (const [tier, price] of Object.entries(passPlan.PASS_PRICE_PI || {})) {
    if (Number(price) !== 1) fail(`passPlan: ${tier} 갱신가가 ${price} π 입니다 — 전 등급 1 π 통일 기준`);
  }
  for (const tier of ['pending', 'genesis', 'early', 'standard']) {
    if (Number(passPlan.priceForTier(tier)) !== 1) {
      fail(`passPlan: priceForTier('${tier}') 가 1 π 가 아닙니다`);
    }
  }
}
const OLD_TIER_PRICE = /0[.,]5\s*Pi|0[.,]7\s*Pi|0[.,]5\s*π|0[.,]7\s*π/i;
for (const key of ['price', 'priceFree', 'tierGenesis', 'tierEarly', 'tierMember']) {
  for (const text of PASS_TEXT[key] || []) {
    if (OLD_TIER_PRICE.test(text)) {
      fail(`pass-i18n.${key}: 폐지한 등급가(0.5·0.7)가 남아 있습니다 — "${text}"`);
    }
  }
}

/* ── 3. 결과 ──────────────────────────────────────────────────── */
if (failures.length > 0) {
  console.error(`\n[check:pass] 실패 ${failures.length}건`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}

console.log('[check:pass] 통과');
console.log(`  앱 ${APPS.length} · 상품 ${PRODUCTS.length} · capability ${CAPABILITIES.length} · 혜택 문구 ${Object.keys(BENEFIT_APP).length}`);
console.log(`  pass-i18n ${Object.keys(PASS_TEXT).length}키 · paywall-i18n ${Object.keys(PAYWALL_TEXT).length}키 (각 10개국어)`);
for (const n of notes) console.log(`  · ${n}`);
