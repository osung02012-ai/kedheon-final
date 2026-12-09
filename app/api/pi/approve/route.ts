import { NextResponse } from 'next/server';
import { isValidPaymentId, piApiKey, readPaymentBody, requestAppId, sandboxPayload, hasPiApiKey } from '../lib';
import { approvePayment, amountMatches, fetchPayment, isCancelled, paymentMetadataOf } from '../../../lib/piPayment';
import { bearerToken, verifyPiAccessToken } from '../../../lib/piServerAuth';
import { lookupAccount, passEnabled } from '../../../lib/passServer';
import { sbSelect, sbUpsert } from '../../../lib/supabaseAdmin';
import { PASS_PRODUCT, type PassAccountRow } from '../../../lib/passPlan';
import { passAppIdOf } from '../../../lib/piAppContext';
import { pay_settle } from '../../../lib/paySettle';
import { metadataComplete, productOf, productOfMeta } from '../../../lib/registry';
import { verifyQrPayment } from '../../../lib/qrPayment';

/**
 * POST /api/pi/approve — 결제 서버 승인 (전 앱 공통)
 *
 * 승인 전에 서버가 반드시 확인한다:
 *  a. 요청 호스트로 앱을 판정하고 **그 앱의 Pi 서버 키**로 Pi Platform에 물어본다.
 *     (전용 키가 없는 civil·xaea12·vendor 는 공용 키로 대신 승인하지 않는다 — G3)
 *  b. Authorization Bearer accessToken → /v2/me 로 uid 확인 (본문 uid 불신)
 *  c. Pi가 보관한 결제 원본 GET /payments/{id} → payment.user_uid === 확인된 uid
 *  d. 취소되지 않았고, testnet 결제는 운영에서 거부
 *  e. 상품별 검증
 *     · pass_30d       : metadata.quoteId 견적의 소유자·미사용·미만료·금액 일치
 *     · 고정가 상품     : 레지스트리 가격과 결제 금액 일치, 필수 metadata 존재, 상품의 앱과 요청 앱 일치
 *     · kedheon_qr     : 서명된 QR 토큰(payload)의 금액·수취인·만료와 결제 원본 대조 (G6)
 *  f. 통과분만 Pi Platform approve 로 보내고, 같은 트랜잭션 밖에서 `pay_events` 에 사실을 남긴다.
 *     (원장 테이블이 아직 없어도 승인은 그대로 진행된다 — 500 으로 죽지 않는다.)
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface QuoteRow {
  id: string;
  account_id: string;
  app_id: string;
  product_id: string;
  tier: string;
  amount_pi: number | string;
  expires_at: string;
  used_payment_id: string | null;
}

/** QR 결제 검증 — 서명된 발급 원본과 결제 원본을 대조한다. */

export async function GET(req: Request) {
  const app = requestAppId(req);
  return NextResponse.json({
    ok: true,
    action: 'approve',
    endpoint: '/api/pi/approve',
    app,
    mode: hasPiApiKey(app) ? 'live' : 'sandbox-ready',
    missingEnv: hasPiApiKey(app) ? null : `PI_API_KEY_${app.toUpperCase()}`,
    body: { paymentId: 'string' }
  });
}

export async function POST(req: Request) {
  const app = requestAppId(req);
  const body = await readPaymentBody(req);
  const paymentId = body.paymentId;

  if (!isValidPaymentId(paymentId)) {
    return NextResponse.json({ ok: false, action: 'approve', app, error: 'paymentId is required' }, { status: 400 });
  }

  // b. 사용자 신원 — 클라이언트 본문이 아니라 Pi accessToken으로 확인한다.
  const token = bearerToken(req);
  if (!token) {
    return NextResponse.json({ ok: false, action: 'approve', app, error: 'Authorization: Bearer <accessToken> required' }, { status: 401 });
  }
  const verified = await verifyPiAccessToken(token);
  if (!verified.ok) {
    return NextResponse.json({ ok: false, action: 'approve', app, error: verified.error }, { status: verified.status });
  }
  const { uid, username } = verified.user;

  // 서버 키가 아직 없으면 승인을 보낼 곳이 없다 — 준비 상태만 알린다(결제창은 열리지 않음).
  if (!hasPiApiKey(app) || !piApiKey(app)) {
    return NextResponse.json(sandboxPayload('approve', { app, paymentId, approved: false }), { status: 200 });
  }

  // c. Pi가 가진 결제 원본으로 소유자 확인
  const lookup = await fetchPayment(app, paymentId);
  if (!lookup.ok || !lookup.payment) {
    console.error('[pi/approve] fetchPayment failed', { app, paymentId, piStatus: lookup.status, error: lookup.error });
    return NextResponse.json(
      { ok: false, action: 'approve', app, paymentId, error: lookup.error || 'payment not found', piStatus: lookup.status },
      { status: 502 }
    );
  }
  const payment = lookup.payment;

  if (!payment.user_uid || payment.user_uid !== uid) {
    return NextResponse.json({ ok: false, action: 'approve', app, paymentId, error: 'payment does not belong to this user' }, { status: 403 });
  }
  if (isCancelled(payment)) {
    return NextResponse.json({ ok: false, action: 'approve', app, paymentId, error: 'payment was cancelled' }, { status: 409 });
  }
  const testnet = (payment.network || '').toLowerCase() === 'testnet';
  const allowTestnet = (process.env.PASS_ALLOW_TESTNET || '').toLowerCase() === 'true';
  if (testnet && !allowTestnet) {
    return NextResponse.json({ ok: false, action: 'approve', app, paymentId, error: 'testnet payment is not accepted for paid products' }, { status: 400 });
  }

  const meta = paymentMetadataOf(payment);
  const isPass = meta.product === PASS_PRODUCT.id;
  const network = testnet ? 'testnet' : 'mainnet';

  let quoteId: string | null = null;
  let account: PassAccountRow | null = null;
  let productId: string | null = null;

  if (isPass) {
    const passApp = passAppIdOf(app);
    if (!passApp) {
      return NextResponse.json({ ok: false, action: 'approve', app, paymentId, error: 'pass is not available for this app' }, { status: 404 });
    }
    if (!passEnabled()) {
      return NextResponse.json({ ok: false, action: 'approve', app, paymentId, error: 'pass is not available' }, { status: 404 });
    }
    quoteId = typeof meta.quoteId === 'string' ? meta.quoteId.trim() : '';
    if (!quoteId) {
      return NextResponse.json({ ok: false, action: 'approve', app, paymentId, error: 'quoteId missing in payment metadata' }, { status: 400 });
    }

    const quoteRes = await sbSelect<QuoteRow>(
      'pass_quotes',
      `select=id,account_id,app_id,product_id,tier,amount_pi,expires_at,used_payment_id&id=eq.${encodeURIComponent(quoteId)}&limit=1`
    );
    if (!quoteRes.ok) {
      return NextResponse.json({ ok: false, action: 'approve', app, paymentId, error: quoteRes.error }, { status: 502 });
    }
    const quote = Array.isArray(quoteRes.data) ? quoteRes.data[0] : null;
    if (!quote) {
      return NextResponse.json({ ok: false, action: 'approve', app, paymentId, error: 'quote not found' }, { status: 400 });
    }
    if (quote.product_id !== PASS_PRODUCT.id) {
      return NextResponse.json({ ok: false, action: 'approve', app, paymentId, error: 'quote product mismatch' }, { status: 400 });
    }
    if (quote.app_id !== app) {
      return NextResponse.json({ ok: false, action: 'approve', app, paymentId, error: 'quote app mismatch' }, { status: 400 });
    }
    if (quote.used_payment_id && quote.used_payment_id !== paymentId) {
      return NextResponse.json({ ok: false, action: 'approve', app, paymentId, error: 'quote already used' }, { status: 409 });
    }
    if (Date.parse(quote.expires_at) <= Date.now()) {
      return NextResponse.json({ ok: false, action: 'approve', app, paymentId, error: 'quote expired' }, { status: 409 });
    }
    if (!amountMatches(payment.amount, Number(quote.amount_pi))) {
      return NextResponse.json(
        {
          ok: false,
          action: 'approve',
          app,
          paymentId,
          error: 'amount does not match the quote',
          expected: Number(quote.amount_pi),
          received: payment.amount
        },
        { status: 400 }
      );
    }

    // 견적 소유자 = 이 uid의 앱별 계정
    const lookupAccountResult = await lookupAccount(app, uid, username, false);
    account = lookupAccountResult.account;
    if (!account || account.id !== quote.account_id) {
      return NextResponse.json({ ok: false, action: 'approve', app, paymentId, error: 'quote does not belong to this user' }, { status: 403 });
    }

    // 원장에 승인 기록(같은 paymentId면 멱등). 이미 완료된 결제의 재호출은 그대로 통과시킨다.
    const existing = await sbSelect<{ status: string }>(
      'pass_orders',
      `select=status&payment_id=eq.${encodeURIComponent(paymentId)}&limit=1`
    );
    if (existing.ok && Array.isArray(existing.data) && existing.data[0]?.status === 'completed') {
      return NextResponse.json({ ok: true, action: 'approve', app, paymentId, alreadyCompleted: true, mode: 'live' });
    }
    const recorded = await sbUpsert(
      'pass_orders',
      {
        account_id: account.id,
        app_id: app,
        product_id: PASS_PRODUCT.id,
        payment_type: 'one_time_30d',
        amount_pi: Number(quote.amount_pi),
        tier_at_purchase: quote.tier,
        days_added: PASS_PRODUCT.days,
        payment_id: paymentId,
        network,
        status: 'approved',
        quote_id: quote.id
      },
      'payment_id'
    );
    if (!recorded.ok) {
      return NextResponse.json({ ok: false, action: 'approve', app, paymentId, error: recorded.error ?? 'ledger write failed' }, { status: 502 });
    }

    productId = PASS_PRODUCT.id;
    // 결제 원장(pay_events) — 실패해도 승인은 계속된다.
    const passProduct = productOf(PASS_PRODUCT.id);
    if (passProduct) {
      await pay_settle({
        app,
        product: passProduct,
        paymentId,
        uid,
        username,
        amountPi: payment.amount,
        network,
        quoteId,
        accountId: account.id,
        stage: 'approve',
        metadata: { tier: quote.tier, daysAdded: PASS_PRODUCT.days }
      });
    }
  } else {
    const product = productOfMeta(meta.product);
    if (product) {
      if (!product.active) {
        return NextResponse.json({ ok: false, action: 'approve', app, paymentId, error: 'product is not on sale' }, { status: 400 });
      }
      if (product.appId !== app) {
        return NextResponse.json({ ok: false, action: 'approve', app, paymentId, error: 'product does not belong to this app' }, { status: 403 });
      }
      if (!metadataComplete(product, meta)) {
        return NextResponse.json(
          { ok: false, action: 'approve', app, paymentId, error: 'required metadata missing', required: product.metadata.required },
          { status: 400 }
        );
      }
      if (typeof product.pricePi === 'number' && !amountMatches(payment.amount, product.pricePi)) {
        return NextResponse.json(
          {
            ok: false,
            action: 'approve',
            app,
            paymentId,
            error: 'amount does not match the product price',
            expected: product.pricePi,
            received: payment.amount
          },
          { status: 400 }
        );
      }
      if (product.kind === 'qr') {
        const qr = verifyQrPayment(meta, payment);
        if (!qr.ok) {
          return NextResponse.json({ ok: false, action: 'approve', app, paymentId, error: qr.error ?? 'qr verification failed' }, { status: 400 });
        }
      }

      productId = product.id;
      await pay_settle({
        app,
        product,
        paymentId,
        uid,
        username,
        amountPi: payment.amount,
        network,
        stage: 'approve',
        metadata: {
          ...(typeof meta.payeeUid === 'string' ? { payeeUid: meta.payeeUid } : {}),
          ...(typeof meta.payeeUsername === 'string' ? { payeeUsername: meta.payeeUsername } : {}),
          ...(typeof meta.qrJti === 'string' ? { qrJti: meta.qrJti } : {}),
          ...(typeof meta.room === 'string' ? { room: meta.room } : {})
        }
      });
    }
  }

  const approved = await approvePayment(app, paymentId);
  if (!approved.ok) {
    console.error('[pi/approve] approvePayment failed', { app, paymentId, piStatus: approved.status, error: approved.error });
  }
  return NextResponse.json(
    {
      ok: approved.ok,
      mode: 'live',
      action: 'approve',
      app,
      paymentId,
      product: productId ?? (typeof meta.product === 'string' ? meta.product : null),
      quoteId,
      piStatus: approved.status,
      error: approved.ok ? null : approved.error
    },
    { status: approved.ok ? 200 : 502 }
  );
}
