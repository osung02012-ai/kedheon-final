import { NextResponse } from 'next/server';
import { hasPiApiKey, isValidPaymentId, isValidTxid, readPaymentBody, requestAppId, sandboxPayload } from '../lib';
import { completePayment } from '../../../lib/piPayment';
import { bearerToken, verifyPiAccessToken } from '../../../lib/piServerAuth';
import { loadCounter, passEnabled, passPayload, redeemPass } from '../../../lib/passServer';
import { sbSelect } from '../../../lib/supabaseAdmin';
import { PASS_PRODUCT, summarizeAccount } from '../../../lib/passPlan';
import { passAppIdOf } from '../../../lib/piAppContext';
import { pay_settle } from '../../../lib/paySettle';
import { entitlementsReady, grantAllowed, grantForPayment, verifyPayment } from '../../../lib/payments';

/**
 * POST /api/pi/complete — 결제 완료 + 상품 효과 (전 앱 공통)
 *
 *  검증은 approve와 같은 파이프라인(`lib/payments/verify.ts`)을 탄다.
 *   1. Bearer accessToken → uid (본문 uid 불신)
 *   2. Pi 결제 원본 재확인 — 소유자·미취소·금액·상품·앱·견적
 *   3. **권한을 주는 상품은 원장 준비를 먼저 확인한다** — 원장이 없는데 complete를 부르면
 *      Pi가 우리 지갑으로 옮겨 가고도 권한을 못 주는 상태가 된다. 그래서 먼저 503으로 멈춘다.
 *   4. POST /payments/{id}/complete — 이 호출이 성공해야 파이가 우리 앱 지갑으로 이동한다
 *   5. status.transaction_verified === true 일 때만 효과 부여
 *     · pass        : pass_redeem(+30일, payment_id UNIQUE 멱등)
 *     · entitlement : user_entitlements 1행(마패·팬방·리포트 …) — payment_id 멱등
 *     · 그 밖       : pay_events 1행(에스크로는 status=held)
 *   6. 부여 직후의 만료일·배지·권한을 그대로 돌려준다(화면 즉시 갱신).
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const app = requestAppId(req);
  return NextResponse.json({
    ok: true,
    action: 'complete',
    endpoint: '/api/pi/complete',
    app,
    mode: hasPiApiKey(app) ? 'live' : 'sandbox-ready',
    body: { paymentId: 'string', txid: 'string' }
  });
}

export async function POST(req: Request) {
  const app = requestAppId(req);
  const body = await readPaymentBody(req);
  const paymentId = body.paymentId;
  const txid = body.txid;

  if (!isValidPaymentId(paymentId) || !isValidTxid(txid)) {
    return NextResponse.json({ ok: false, action: 'complete', app, error: 'paymentId and txid are required' }, { status: 400 });
  }

  const token = bearerToken(req);
  if (!token) {
    return NextResponse.json({ ok: false, action: 'complete', app, error: 'Authorization: Bearer <accessToken> required' }, { status: 401 });
  }
  const verified = await verifyPiAccessToken(token);
  if (!verified.ok) {
    return NextResponse.json({ ok: false, action: 'complete', app, error: verified.error }, { status: verified.status });
  }
  const { uid, username } = verified.user;

  if (!hasPiApiKey(app)) {
    return NextResponse.json(sandboxPayload('complete', { app, paymentId, txid, completed: false }), { status: 200 });
  }

  // 소유자·미취소·금액·상품·앱·견적 — approve와 같은 규칙
  const checked = await verifyPayment({ app, paymentId, uid, username, stage: 'complete' });
  if (!checked.ok) {
    console.error('[pi/complete] verification failed', { app, paymentId, code: checked.code, error: checked.error });
    return NextResponse.json(
      { ok: false, action: 'complete', app, paymentId, code: checked.code, error: checked.error, ...(checked.detail ?? {}) },
      { status: checked.status }
    );
  }

  const product = checked.product;
  if (!product) {
    return NextResponse.json({ ok: false, action: 'complete', app, paymentId, error: 'unknown product in payment metadata' }, { status: 400 });
  }

  const network = checked.network;
  const meta = checked.meta;

  // 이미 처리된 결제 — Pi에 complete를 다시 보내지 않고 현재 상태만 돌려준다.
  const doneRows = await sbSelect<{ status: string }>(
    'pass_orders',
    `select=status&payment_id=eq.${encodeURIComponent(paymentId)}&limit=1`
  );
  const passCompleted = product.kind === 'pass' && doneRows.ok && Array.isArray(doneRows.data) && doneRows.data[0]?.status === 'completed';
  const alreadyCompleted = passCompleted || checked.alreadyCompleted;

  // 권한 상품은 **돈이 움직이기 전에** 원장 준비를 확인한다.
  if (!alreadyCompleted && product.grant) {
    const ready = await entitlementsReady();
    if (ready.state !== 'ready') {
      console.error('[pi/complete] entitlement ledger not ready', { app, paymentId, state: ready.state, error: ready.error });
      return NextResponse.json(
        {
          ok: false,
          action: 'complete',
          app,
          paymentId,
          code: 'ledger_not_ready',
          error: 'Entitlement ledger is not ready. The payment was not completed — no Pi moved.',
          ledger: ready.state
        },
        { status: 503 }
      );
    }
  }

  let transactionVerified: boolean | null = null;
  if (!alreadyCompleted) {
    const completed = await completePayment(app, paymentId, txid);
    if (!completed.ok) {
      return NextResponse.json(
        { ok: false, action: 'complete', app, paymentId, piStatus: completed.status, error: completed.error },
        { status: 502 }
      );
    }
    const completedData = completed.data as { status?: { transaction_verified?: boolean } } | null;
    transactionVerified = completedData?.status?.transaction_verified ?? null;
  } else {
    transactionVerified = true;
  }

  // ── 패스(30일 이용권) ────────────────────────────────────────────────
  if (product.kind === 'pass') {
    const passApp = passAppIdOf(app);
    if (!passApp) {
      return NextResponse.json({ ok: false, action: 'complete', app, paymentId, error: 'pass is not available for this app' }, { status: 404 });
    }
    if (!passEnabled()) {
      return NextResponse.json({ ok: false, action: 'complete', app, paymentId, error: 'pass is not available' }, { status: 404 });
    }

    const counter = await loadCounter();
    const pass = checked.account;
    const currentPass = passPayload(app, pass, counter.counter);

    if (!pass) {
      return NextResponse.json({ ...currentPass, ok: false, action: 'complete', error: 'pass account not found' });
    }

    if (!grantAllowed(transactionVerified)) {
      // 파이 전송이 아직 검증되지 않았다 — 부여하지 않고 상태만 알린다(재시도 가능).
      return NextResponse.json(
        { ...currentPass, ok: false, action: 'complete', app, paymentId, transactionVerified, error: 'transaction not verified yet' },
        { status: 202 }
      );
    }

    const redeem = await redeemPass({
      accountId: pass.id,
      app: passApp,
      paymentId,
      txid,
      amountPi: checked.amountPi,
      quoteId: checked.quoteId,
      network
    });

    if (!redeem.ok) {
      return NextResponse.json(
        { ...currentPass, ok: false, action: 'complete', app, paymentId, error: redeem.error ?? 'grant failed' },
        { status: 502 }
      );
    }

    // 결제 사실도 같은 원장에 남긴다(효과=pass). 원장이 없어도 부여는 그대로 유효하다.
    let receiptNo: number | null = null;
    const settled = await pay_settle({
      app,
      product,
      paymentId,
      txid,
      uid,
      username,
      amountPi: checked.amountPi,
      network,
      quoteId: checked.quoteId,
      accountId: pass.id,
      stage: 'complete',
      metadata: { daysAdded: PASS_PRODUCT.days }
    });
    receiptNo = settled.receiptNo;

    const updated = passPayload(app, redeem.account ?? pass, (await loadCounter()).counter);
    const summary = summarizeAccount(redeem.account ?? pass);
    return NextResponse.json({
      ...updated,
      ok: true,
      mode: 'live',
      action: 'complete',
      app,
      paymentId,
      txid,
      transactionVerified,
      daysAdded: PASS_PRODUCT.days,
      passExpiresAt: summary.passExpiresAt,
      badge: summary.badge,
      granted: !alreadyCompleted,
      receiptNo
    });
  }

  // ── 단건 결제(후원·에스크로·부스트·QR·권한) ─────────────────────────────
  if (!grantAllowed(transactionVerified)) {
    return NextResponse.json(
      { ok: false, action: 'complete', app, paymentId, txid, transactionVerified, product: product.id, error: 'transaction not verified yet' },
      { status: 202 }
    );
  }

  // 권한 부여 — 원장 준비는 위에서 확인했다. 같은 payment_id는 다시 부여되지 않는다.
  let grant: Awaited<ReturnType<typeof grantForPayment>> | null = null;
  if (product.grant) {
    grant = await grantForPayment({
      app,
      uid,
      username,
      product,
      paymentId,
      amountPi: checked.amountPi,
      meta
    });
    if (!grant.ok) {
      console.error('[pi/complete] entitlement grant failed after completion', {
        app,
        paymentId,
        keys: grant.granted.map(g => g.key),
        error: grant.error
      });
    }
  }

  const settled = await pay_settle({
    app,
    product,
    paymentId,
    txid,
    uid,
    username,
    amountPi: checked.amountPi,
    network,
    stage: 'complete',
    metadata: {
      ...(typeof meta.payeeUid === 'string' ? { payeeUid: meta.payeeUid } : {}),
      ...(typeof meta.payeeUsername === 'string' ? { payeeUsername: meta.payeeUsername } : {}),
      ...(typeof meta.qrJti === 'string' ? { qrJti: meta.qrJti } : {}),
      ...(typeof meta.qrLabel === 'string' ? { qrLabel: meta.qrLabel } : {}),
      ...(typeof meta.room === 'string' ? { room: meta.room } : {}),
      ...(typeof meta.reportId === 'string' ? { reportId: meta.reportId } : {}),
      ...(grant && grant.granted.length > 0
        ? { entitlements: grant.granted.map(g => ({ key: g.key, scope: g.scope, level: g.level, expiresAt: g.expiresAt })) }
        : {}),
      settleStatus: product.kind === 'escrow' ? 'held' : 'completed'
    }
  });

  return NextResponse.json({
    ok: true,
    mode: 'live',
    action: 'complete',
    app,
    paymentId,
    txid,
    transactionVerified,
    product: product.id,
    ledger: settled.ok ? 'recorded' : settled.tableMissing ? 'not_ready' : 'failed',
    receiptNo: settled.receiptNo,
    granted: !alreadyCompleted,
    // 권한 상품이면 화면이 바로 쓸 수 있는 부여 결과 — 실패도 숨기지 않는다.
    entitlement: grant
      ? {
          ok: grant.ok,
          available: grant.available,
          granted: grant.granted.map(g => ({ key: g.key, scope: g.scope, level: g.level, expiresAt: g.expiresAt })),
          error: grant.error
        }
      : null
  });
}
