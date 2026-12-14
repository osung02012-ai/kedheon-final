import { NextResponse } from 'next/server';
import { hasPiApiKey, isValidPaymentId, piApiKey, readPaymentBody, requestAppId, sandboxPayload } from '../lib';
import { approvePayment } from '../../../lib/piPayment';
import { bearerToken, verifyPiAccessToken } from '../../../lib/piServerAuth';
import { passEnabled } from '../../../lib/passServer';
import { sbSelect, sbUpsert } from '../../../lib/supabaseAdmin';
import { PASS_PRODUCT } from '../../../lib/passPlan';
import { passAppIdOf } from '../../../lib/piAppContext';
import { pay_settle } from '../../../lib/paySettle';
import { verifyPayment } from '../../../lib/payments';

/**
 * POST /api/pi/approve — 결제 서버 승인 (전 앱 공통)
 *
 * 검증은 전부 `lib/payments/verify.ts` 한 곳에서 한다(approve·complete·incomplete 공통):
 *  1. 요청 호스트로 앱을 판정하고 **그 앱의 Pi 서버 키**로 Pi Platform에 물어본다.
 *     (전용 키가 없는 civil·xaea12·vendor 는 공용 키로 대신 승인하지 않는다 — G3)
 *  2. Authorization Bearer accessToken → /v2/me 로 uid 확인 (본문 uid 불신)
 *  3. Pi가 보관한 결제 원본 GET /payments/{id} → 소유자·취소·testnet·금액·상품·앱 소속 대조
 *  4. 패스는 서버가 발급한 견적(pass_quotes)의 소유자·미사용·만료·금액까지 대조
 *  5. 통과분만 Pi Platform approve 로 보내고, `pay_events` 에 사실을 남긴다(원장 없으면 건너뜀).
 *
 * 판매 중이 아닌 상품(active:false)은 이 단계에서 거부된다 — 화면이 실수로 결제창을 띄워도 돈이 나가지 않는다.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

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

  // c~e. 공통 검증 파이프라인 (소유자·취소·testnet·상품·앱·금액·견적·QR)
  const checked = await verifyPayment({ app, paymentId, uid, username, stage: 'approve' });
  if (!checked.ok) {
    console.error('[pi/approve] verification failed', { app, paymentId, code: checked.code, error: checked.error });
    return NextResponse.json(
      { ok: false, action: 'approve', app, paymentId, code: checked.code, error: checked.error, ...(checked.detail ?? {}) },
      { status: checked.status }
    );
  }

  const product = checked.product;
  const network = checked.network;
  let productId = product?.id ?? null;
  const quoteId = checked.quoteId;

  if (product?.kind === 'pass') {
    if (!passAppIdOf(app)) {
      return NextResponse.json({ ok: false, action: 'approve', app, paymentId, error: 'pass is not available for this app' }, { status: 404 });
    }
    if (!passEnabled()) {
      return NextResponse.json({ ok: false, action: 'approve', app, paymentId, error: 'pass is not available' }, { status: 404 });
    }
    const quote = checked.quote;
    const account = checked.account;
    if (!quote || !account) {
      // 파이프라인이 견적·계정을 통과시키지 않으면 여기 오지 않는다(방어).
      return NextResponse.json({ ok: false, action: 'approve', app, paymentId, error: 'quote validation failed' }, { status: 400 });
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
    await pay_settle({
      app,
      product,
      paymentId,
      uid,
      username,
      amountPi: checked.amountPi,
      network,
      quoteId,
      accountId: account.id,
      stage: 'approve',
      metadata: { tier: quote.tier, daysAdded: PASS_PRODUCT.days }
    });
  } else if (product) {
    await pay_settle({
      app,
      product,
      paymentId,
      uid,
      username,
      amountPi: checked.amountPi,
      network,
      stage: 'approve',
      metadata: {
        ...(typeof checked.meta.payeeUid === 'string' ? { payeeUid: checked.meta.payeeUid } : {}),
        ...(typeof checked.meta.payeeUsername === 'string' ? { payeeUsername: checked.meta.payeeUsername } : {}),
        ...(typeof checked.meta.qrJti === 'string' ? { qrJti: checked.meta.qrJti } : {}),
        ...(typeof checked.meta.room === 'string' ? { room: checked.meta.room } : {})
      }
    });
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
      product: productId,
      quoteId,
      amountPi: checked.amountPi,
      piStatus: approved.status,
      error: approved.ok ? null : approved.error
    },
    { status: approved.ok ? 200 : 502 }
  );
}
