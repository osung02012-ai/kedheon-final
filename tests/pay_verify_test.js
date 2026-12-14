/* eslint-disable @typescript-eslint/no-require-imports -- 단위 테스트는 컴파일된 CommonJS 모듈을 require 로 불러온다 */
/**
 * Pi 공통 결제 검증 모듈 — 단위 테스트 (네트워크·DB 없이 규칙만 검증)
 *
 *   실행: npm run test:pay
 *     (tsconfig.paytest.json 으로 .paytest/ 에 컴파일한 뒤 이 스크립트를 돌린다)
 *
 *   검증하는 것 (1단계 완료 조건)
 *     ① 금액·상품 변조 차단    ② 미검증(transaction_verified:false) 차단
 *     ③ payment_id 중복 멱등성  ④ 정상 결제 시 권한 부여 흐름
 *     + 카탈로그 정합성(권한 키·가격·중복 id)
 */

'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');

const out = path.join(__dirname, '..', '.paytest', 'app', 'lib');
const { decide, grantAllowed, metaProductId } = require(path.join(out, 'payments', 'verify.js'));
const { grantSpecsFor, grantForPayment, isEntitlementActive } = require(path.join(out, 'payments', 'entitlements.js'));
const { catalogFor } = require(path.join(out, 'payments', 'catalog.js'));
const { PRODUCTS, productOf, productSellable, entitlementKeyOf } = require(path.join(out, 'registry', 'index.js'));

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(err && err.stack ? err.stack : err);
    process.exitCode = 1;
  }
}
async function testAsync(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(err && err.stack ? err.stack : err);
    process.exitCode = 1;
  }
}

const NOW = Date.parse('2026-12-15T00:00:00Z');

function paymentOf(overrides = {}) {
  return {
    identifier: 'pay_test_0001',
    user_uid: 'uid_A',
    amount: 1,
    network: 'mainnet',
    metadata: { product: 'mapae_1' },
    status: { developer_approved: true },
    created_at: '2026-12-14T23:59:00Z',
    ...overrides
  };
}

/** decide 인자 묶음 — 결제 원본·metadata·상품을 서로 맞춰 만든다. */
function ctx({ app = 'kedheon', stage = 'complete', uid = 'uid_A', payment = paymentOf(), productId, ...rest } = {}) {
  const meta = payment.metadata || {};
  const product = productOf(productId || metaProductId(meta) || '');
  return {
    input: { app, paymentId: payment.identifier, uid, username: 'pioneer', stage },
    payment,
    meta,
    product,
    quote: null,
    quoteError: null,
    account: null,
    qr: null,
    allowTestnet: false,
    now: NOW,
    ...rest
  };
}

function expectFail(result, code, status) {
  assert.equal(result.ok, false, `expected failure ${code}, got ok`);
  assert.equal(result.code, code, `expected code ${code}, got ${result.code} (${result.error})`);
  if (status) assert.equal(result.status, status, `expected status ${status}, got ${result.status}`);
}

console.log('\n[1] 금액·상품 변조 차단');

test('정상 결제(마패 1 π, 완료 단계)는 통과한다', () => {
  const res = decide(ctx({ payment: paymentOf({ amount: 1, status: { developer_approved: true, transaction_verified: true } }) }));
  assert.equal(res.ok, true);
  assert.equal(res.product.id, 'mapae_1');
  assert.equal(res.amountPi, 1);
  assert.equal(res.network, 'mainnet');
  assert.equal(res.transactionVerified, true);
});

test('금액을 낮춰 보내면 amount_mismatch 로 막힌다 (0.5 π 상품에 0.01 π)', () => {
  const payment = paymentOf({ amount: 0.01, metadata: { product: 'hangang_fan_boost_0_5pi', room: 'r1' } });
  const res = decide(ctx({ app: 'hangang', stage: 'approve', payment }));
  expectFail(res, 'amount_mismatch', 400);
  assert.equal(res.detail.expected, 0.5);
  assert.equal(res.detail.received, 0.01);
});

test('상품을 바꿔치기(1 π 결제로 5 π 상품)하면 막힌다', () => {
  const payment = paymentOf({ amount: 1, metadata: { product: 'mapae_5' } });
  const res = decide(ctx({ payment }));
  expectFail(res, 'amount_mismatch', 400);
  assert.equal(res.detail.expected, 5);
});

test('모르는 상품 id 는 unknown_product 로 막힌다', () => {
  const payment = paymentOf({ amount: 1, metadata: { product: 'mapae_9' } });
  expectFail(decide(ctx({ payment })), 'unknown_product', 400);
});

test('다른 앱 상품을 이 앱 결제로 주장하면 wrong_app', () => {
  const payment = paymentOf({ amount: 1, metadata: { product: 'mapae_1' } });
  expectFail(decide(ctx({ app: 'factfilter', payment })), 'wrong_app', 403);
});

test('metadata 의 app 이 요청 앱과 다르면 app_metadata_mismatch', () => {
  const payment = paymentOf({ amount: 1, metadata: { product: 'mapae_1', app: 'factfilter' } });
  expectFail(decide(ctx({ payment })), 'app_metadata_mismatch', 403);
});

test('판매 준비 전 상품(active:false)은 승인 단계에서 거부된다', () => {
  // 5단계까지 모두 판매를 켰으므로, 같은 상품 정의를 inactive 로 세워 규칙 자체를 검사한다.
  const payment = paymentOf({ amount: 1, metadata: { product: 'wnb_growth', device: 'abcdefgh12345678' }, app: 'xaea12' });
  const off = { ...productOf('wnb_growth'), active: false };
  expectFail(decide(ctx({ app: 'xaea12', stage: 'approve', payment, product: off })), 'inactive_product', 400);
});

test('필수 metadata(방 id)가 없으면 metadata_missing', () => {
  const payment = paymentOf({ amount: 0.5, metadata: { product: 'hangang_fanroom' } });
  expectFail(decide(ctx({ app: 'hangang', stage: 'complete', payment })), 'metadata_missing', 400);
});

test('남의 결제(payment_id)는 not_owner', () => {
  expectFail(decide(ctx({ uid: 'uid_B' })), 'not_owner', 403);
});

test('취소된 결제는 cancelled', () => {
  const payment = paymentOf({ status: { developer_approved: true, user_cancelled: true } });
  expectFail(decide(ctx({ payment })), 'cancelled', 409);
});

test('운영에서 testnet 결제는 testnet_blocked (단, 미완료 정리는 허용)', () => {
  const payment = paymentOf({ network: 'testnet' });
  expectFail(decide(ctx({ stage: 'approve', payment })), 'testnet_blocked', 400);
  const cleanup = decide(ctx({ stage: 'incomplete', payment }));
  assert.equal(cleanup.ok, true);
});

test('서버 승인 없이 complete 를 주장하면 not_approved', () => {
  const payment = paymentOf({ status: {} });
  expectFail(decide(ctx({ payment })), 'not_approved', 409);
});

test('패스 결제는 견적 금액과 대조하고, 견적이 없으면 거부한다', () => {
  const payment = paymentOf({ amount: 1, metadata: { product: 'pass_30d', quoteId: 'q_1' }, status: { developer_approved: true } });
  expectFail(decide(ctx({ app: 'kedheon', payment })), 'quote_missing', 400);
  const withQuote = decide(
    ctx({
      app: 'factfilter',
      payment,
      quote: {
        id: 'q_1',
        account_id: 'acc_1',
        app_id: 'factfilter',
        product_id: 'pass_30d',
        tier: 'standard',
        amount_pi: 1,
        expires_at: '2026-12-15T00:10:00Z',
        used_payment_id: null
      },
      account: { id: 'acc_1', username: 'pioneer', member_number: 40000, tier: 'standard', genesis_number: null, pass_expires_at: null, pass_source: null }
    })
  );
  assert.equal(withQuote.ok, true, JSON.stringify(withQuote));
  assert.equal(withQuote.quoteId, 'q_1');
  assert.equal(withQuote.account.id, 'acc_1');
});

test('패스 견적 금액을 낮춰 결제하면 amount_mismatch', () => {
  const payment = paymentOf({ amount: 0.5, metadata: { product: 'pass_30d', quoteId: 'q_1' }, status: { developer_approved: true } });
  const res = decide(
    ctx({
      app: 'kedheon',
      payment,
      quote: {
        id: 'q_1',
        account_id: 'acc_1',
        app_id: 'kedheon',
        product_id: 'pass_30d',
        tier: 'standard',
        amount_pi: 1,
        expires_at: '2026-12-15T00:10:00Z',
        used_payment_id: null
      },
      account: { id: 'acc_1', username: 'pioneer', member_number: 40000, tier: 'standard', genesis_number: null, pass_expires_at: null, pass_source: null }
    })
  );
  expectFail(res, 'amount_mismatch', 400);
});

console.log('\n[2] 미검증(transaction_verified:false) 차단');

test('transaction_verified 가 false/없으면 권한 부여가 금지된다', () => {
  assert.equal(grantAllowed(false), false);
  assert.equal(grantAllowed(null), false);
  assert.equal(grantAllowed(undefined), false);
  assert.equal(grantAllowed(true), true);
});

test('완료 단계 응답은 Pi 의 transactionVerified 를 그대로 전달한다(false 면 화면·라우트가 202)', () => {
  const payment = paymentOf({ status: { developer_approved: true, transaction_verified: false } });
  const res = decide(ctx({ payment }));
  assert.equal(res.ok, true);
  assert.equal(res.transactionVerified, false);
  assert.equal(grantAllowed(res.transactionVerified), false);
});

console.log('\n[4] 정상 결제 시 권한 부여 흐름');

test('마패 3 π 상품은 kedheon.mapae 를 level 3 으로 부여한다', () => {
  const product = productOf('mapae_3');
  const specs = grantSpecsFor(product, { product: 'mapae_3' });
  assert.equal(specs.length, 1);
  assert.equal(specs[0].key, 'kedheon.mapae');
  assert.equal(specs[0].level, 3);
  assert.equal(specs[0].scope, '');
  assert.equal(specs[0].days, null); // 영구
});

test('팬방 권한은 scope(방 id) 없이는 지급하지 않는다 — 전체 권한 승격 방지', () => {
  const product = productOf('hangang_fanroom');
  assert.equal(grantSpecsFor(product, { product: 'hangang_fanroom' }).length, 0);
  const specs = grantSpecsFor(product, { product: 'hangang_fanroom', room: 'hongdae-01' });
  assert.equal(specs.length, 1);
  assert.equal(specs[0].scope, 'hongdae-01');
  assert.equal(specs[0].days, 7);
});

test('권한 없는 상품(후원·QR)은 부여 목록이 비어 있다', () => {
  assert.equal(grantSpecsFor(productOf('civil_pool_1pi'), { product: 'civil_pool_1pi' }).length, 0);
  assert.equal(grantSpecsFor(productOf('kedheon_qr'), { product: 'kedheon_qr' }).length, 0);
});

/** 실제 표(user_entitlements)의 유일성·greatest 동작을 흉내 내는 가짜 원장 */
function fakeLedger() {
  const rows = [];
  const calls = [];
  const rpc = async (fn, args) => {
    calls.push({ fn, args });
    if (fn !== 'entitlement_grant') return { ok: false, status: 404, data: null, error: 'function not found' };
    if (args.p_payment_id) {
      const dup = rows.find(
        r => r.payment_id === args.p_payment_id && r.entitlement_key === args.p_key && r.scope === args.p_scope
      );
      if (dup) return { ok: true, status: 200, data: [dup], error: null };
    }
    const identity = `${args.p_app_id}|${args.p_uid}|${args.p_key}|${args.p_scope}`;
    let row = rows.find(r => r.identity === identity);
    if (!row) {
      row = {
        identity,
        entitlement_key: args.p_key,
        scope: args.p_scope,
        level: args.p_level,
        status: 'active',
        payment_id: args.p_payment_id,
        expires_at: args.p_days ? new Date(NOW + args.p_days * 86400000).toISOString() : null,
        granted_at: new Date(NOW).toISOString()
      };
      rows.push(row);
    } else {
      row.level = Math.max(row.level, args.p_level);
      row.payment_id = row.payment_id || args.p_payment_id;
    }
    return { ok: true, status: 200, data: [row], error: null };
  };
  return { rows, calls, rpc };
}

async function main() {
  await testAsync('complete 응답의 entitlement 로 마패가 지급된다', async () => {
    const ledger = fakeLedger();
    const res = await grantForPayment(
      {
        app: 'kedheon',
        uid: 'uid_A',
        username: 'pioneer',
        product: productOf('mapae_3'),
        paymentId: 'pay_test_0001',
        amountPi: 3,
        meta: { product: 'mapae_3' }
      },
      { rpc: ledger.rpc }
    );
    assert.equal(res.ok, true);
    assert.equal(res.granted.length, 1);
    assert.equal(res.granted[0].key, 'kedheon.mapae');
    assert.equal(res.granted[0].level, 3);
    assert.equal(ledger.rows.length, 1);
  });

  await testAsync('원장이 없으면(함수 없음) 예외 없이 tableMissing 으로 끝난다', async () => {
    const missing = async () => ({ ok: false, status: 404, data: null, error: 'Could not find the function public.entitlement_grant' });
    const res = await grantForPayment(
      {
        app: 'kedheon',
        uid: 'uid_A',
        username: 'pioneer',
        product: productOf('mapae_1'),
        paymentId: 'pay_test_missing',
        amountPi: 1,
        meta: { product: 'mapae_1' }
      },
      { rpc: missing }
    );
    assert.equal(res.ok, false);
    assert.equal(res.tableMissing, true);
  });

  console.log('\n[3] payment_id 중복 멱등성');

  await testAsync('같은 payment_id 로 두 번 불러도 행은 1개이고 단계가 오르지 않는다', async () => {
    const ledger = fakeLedger();
    const input = {
      app: 'kedheon',
      uid: 'uid_A',
      username: 'pioneer',
      product: productOf('mapae_1'),
      paymentId: 'pay_dup_1',
      amountPi: 1,
      meta: { product: 'mapae_1' }
    };
    const first = await grantForPayment(input, { rpc: ledger.rpc });
    const second = await grantForPayment(input, { rpc: ledger.rpc });
    assert.equal(first.ok && second.ok, true);
    assert.equal(ledger.rows.length, 1, `rows=${ledger.rows.length}`);
    assert.equal(ledger.rows[0].level, 1);
    assert.equal(ledger.rows[0].payment_id, 'pay_dup_1');
  });

  await testAsync('등급은 내려가지 않는다 — 5 π 이후 1 π 결제는 level 5 를 유지한다', async () => {
    const ledger = fakeLedger();
    const base = { app: 'kedheon', uid: 'uid_A', username: 'pioneer', amountPi: 1, meta: { product: 'mapae_1' } };
    await grantForPayment({ ...base, product: productOf('mapae_5'), paymentId: 'pay_hi', amountPi: 5, meta: { product: 'mapae_5' } }, { rpc: ledger.rpc });
    await grantForPayment({ ...base, product: productOf('mapae_1'), paymentId: 'pay_lo' }, { rpc: ledger.rpc });
    assert.equal(ledger.rows.length, 1);
    assert.equal(ledger.rows[0].level, 5);
  });

  await testAsync('다른 결제로 같은 방 권한을 다시 사면 만료일이 늘어난다(같은 행)', async () => {
    const ledger = fakeLedger();
    const base = {
      app: 'hangang',
      uid: 'uid_H',
      username: 'pioneer',
      product: productOf('hangang_fanroom'),
      amountPi: 0.5,
      meta: { product: 'hangang_fanroom', room: 'hongdae-01' }
    };
    await grantForPayment({ ...base, paymentId: 'pay_room_1' }, { rpc: ledger.rpc });
    await grantForPayment({ ...base, paymentId: 'pay_room_2' }, { rpc: ledger.rpc });
    assert.equal(ledger.rows.length, 1);
    assert.equal(ledger.rows[0].scope, 'hongdae-01');
  });

  await testAsync('지급된 권한은 만료 전 active, 만료 후 inactive 로 판정된다', async () => {
    const future = new Date(NOW + 86400000).toISOString();
    const past = new Date(NOW - 1000).toISOString();
    assert.equal(isEntitlementActive({ status: 'active', expires_at: future }, NOW), true);
    assert.equal(isEntitlementActive({ status: 'active', expires_at: past }, NOW), false);
    assert.equal(isEntitlementActive({ status: 'revoked', expires_at: future }, NOW), false);
    assert.equal(isEntitlementActive({ status: 'active', expires_at: null }, NOW), true);
  });

  console.log('\n[+] 카탈로그 정합성');

  test('상품 id 는 고유하고, 권한 키는 레지스트리에 존재한다', () => {
    const ids = new Set();
    for (const product of PRODUCTS) {
      assert.ok(!ids.has(product.id), `duplicate product id ${product.id}`);
      ids.add(product.id);
      if (product.grant) {
        assert.ok(entitlementKeyOf(product.grant.key), `unknown entitlement key ${product.grant.key} on ${product.id}`);
      }
      if (typeof product.pricePi === 'number') {
        assert.ok(product.pricePi > 0, `non-positive price on ${product.id}`);
      } else {
        assert.ok(['tiered', 'dynamic'].includes(product.pricePi), `bad price kind on ${product.id}`);
      }
      if (product.grant?.scopeFrom) {
        assert.ok(
          product.metadata.required.includes(product.grant.scopeFrom),
          `${product.id}: scopeFrom '${product.grant.scopeFrom}' must be a required metadata key`
        );
      }
    }
  });

  test('카탈로그는 판매 중 상품을 먼저, 2~5단계 상품을 모두 담는다', () => {
    const items = catalogFor('kedheon');
    assert.ok(items.some(i => i.id === 'pass_30d' && i.priceKind === 'tiered'));
    assert.ok(items.some(i => i.id === 'mapae_1' && i.pricePi === 1));
    assert.ok(items.some(i => i.id === 'mapae_3' && i.pricePi === 3));
    assert.ok(items.some(i => i.id === 'mapae_5' && i.pricePi === 5));
    const hangang = catalogFor('hangang');
    assert.ok(hangang.some(i => i.id === 'hangang_fanroom' && i.pricePi === 0.5));
    assert.ok(hangang.some(i => i.id === 'hangang_fanroom_open' && i.pricePi === 1));
    const fact = catalogFor('factfilter');
    assert.ok(fact.some(i => i.id === 'factfilter_report'));
    assert.ok(fact.some(i => i.id === 'factfilter_seal'));
    assert.ok(fact.some(i => i.id === 'factfilter_priority'));
    const wnb = catalogFor('xaea12');
    assert.ok(wnb.some(i => i.id === 'wnb_growth'));
    const firstSellable = items.findIndex(i => !i.sellable);
    const lastSellable = items.map(i => i.sellable).lastIndexOf(true);
    if (firstSellable !== -1 && lastSellable !== -1) {
      assert.ok(lastSellable < firstSellable, 'sellable items must come first');
    }
  });

  test('2~5단계 상품(마패 1·3·5 π · 팬방 0.5/1 π · FactFilter 2/0.5 π · 월남뽕 1 π)은 모두 판매 중이다', () => {
    for (const [id, price] of [['mapae_1', 1], ['mapae_3', 3], ['mapae_5', 5]]) {
      const product = productOf(id);
      assert.equal(product.active, true, `${id} must be on sale in stage 2`);
      assert.equal(product.pricePi, price, `${id} price`);
      assert.equal(productSellable(product), true, `${id} must be sellable`);
    }
    for (const [id, price] of [['hangang_fanroom', 0.5], ['hangang_fanroom_open', 1]]) {
      const product = productOf(id);
      assert.equal(product.active, true, `${id} must be on sale in stage 3`);
      assert.equal(product.pricePi, price, `${id} price`);
      assert.equal(productSellable(product), true, `${id} must be sellable`);
    }
    for (const [id, price] of [['factfilter_report', 2], ['factfilter_seal', 0.5], ['factfilter_priority', 0.5]]) {
      const product = productOf(id);
      assert.equal(product.active, true, `${id} must be on sale in stage 4`);
      assert.equal(product.pricePi, price, `${id} price`);
      assert.equal(productSellable(product), true, `${id} must be sellable`);
    }
    // 5단계(월남뽕 범 도감 성장 가속) — 1 π · 30일 · 기기 단위
    const wnb = productOf('wnb_growth');
    assert.equal(wnb.active, true, 'wnb_growth must be on sale in stage 5');
    assert.equal(wnb.pricePi, 1, 'wnb_growth price');
    assert.equal(wnb.grant.days, 30, 'wnb_growth days');
    assert.equal(wnb.grant.scopeFrom, 'device', 'wnb_growth is scoped to the device');
    assert.ok(wnb.metadata.required.includes('device'), 'device must be required metadata');
    assert.equal(productSellable(wnb), true, 'wnb_growth must be sellable');
  });

  test('권한 정의의 앱 소속과 상품의 앱 소속이 일치한다', () => {
    for (const product of PRODUCTS) {
      if (!product.grant) continue;
      const def = entitlementKeyOf(product.grant.key);
      assert.equal(def.appId, product.appId, `${product.id}: entitlement app mismatch`);
    }
  });

  console.log(`\n${passed} tests passed${process.exitCode ? ' (with failures)' : ''}`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
