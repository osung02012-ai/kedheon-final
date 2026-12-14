import { NextResponse } from 'next/server';
import { hasPiApiKey, isValidPaymentId, readPaymentBody, requestAppId, sandboxPayload } from '../lib';
import { incompletePayment } from '../../../lib/piPayment';
import { bearerToken, verifyPiAccessToken } from '../../../lib/piServerAuth';
import { verifyPayment } from '../../../lib/payments';

/**
 * POST /api/pi/incomplete — 미완료 결제 정리
 *
 *  Pi.authenticate()가 넘겨주는 onIncompletePaymentFound 결제를 서버가 Pi Platform에서 정리한다.
 *  - 요청 호스트로 앱을 판정하고 그 앱의 서버 키로 Pi Platform에 incomplete를 보낸다.
 *  - **결제 소유자 확인을 거친다**(공통 검증 파이프라인, 신원 단계).
 *    남의 결제 id를 던져 결제를 취소시키는 일을 막는다. 상품·금액 검증은 하지 않는다(정리 동작).
 *  - 서버 키 없음 → 준비 상태 JSON만 반환(화면 흐름 유지)
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const app = requestAppId(req);
  return NextResponse.json({
    ok: true,
    action: 'incomplete',
    endpoint: '/api/pi/incomplete',
    app,
    mode: hasPiApiKey(app) ? 'live' : 'sandbox-ready',
    body: { paymentId: 'string' }
  });
}

export async function POST(req: Request) {
  const app = requestAppId(req);
  const body = await readPaymentBody(req);
  const paymentId = body.paymentId;

  if (!isValidPaymentId(paymentId)) {
    return NextResponse.json({ ok: false, action: 'incomplete', app, error: 'paymentId is required' }, { status: 400 });
  }

  const token = bearerToken(req);
  if (!token) {
    return NextResponse.json({ ok: false, action: 'incomplete', app, error: 'Authorization: Bearer <accessToken> required' }, { status: 401 });
  }
  const verified = await verifyPiAccessToken(token);
  if (!verified.ok) {
    return NextResponse.json({ ok: false, action: 'incomplete', app, error: verified.error }, { status: verified.status });
  }

  if (!hasPiApiKey(app)) {
    return NextResponse.json(sandboxPayload('incomplete', { app, paymentId, cleared: false }), { status: 200 });
  }

  const checked = await verifyPayment({
    app,
    paymentId,
    uid: verified.user.uid,
    username: verified.user.username,
    stage: 'incomplete'
  });
  if (!checked.ok) {
    return NextResponse.json(
      { ok: false, action: 'incomplete', app, paymentId, code: checked.code, error: checked.error },
      { status: checked.status }
    );
  }

  const result = await incompletePayment(app, paymentId);

  return NextResponse.json(
    {
      ok: result.ok,
      mode: 'live',
      action: 'incomplete',
      app,
      paymentId,
      cleared: result.ok,
      piStatus: result.status,
      error: result.ok ? null : result.error
    },
    { status: result.ok ? 200 : 502 }
  );
}
