import { NextResponse } from 'next/server';
import { bearerToken, readJson, verifyPiAccessToken } from '../../../../lib/piServerAuth';
import { appIdFromRequest } from '../../../../lib/piAppContext';
import { isValidPaymentId } from '../../../pi/lib';
import { findPayEvent } from '../../../../lib/paySettle';
import { lookupAccount } from '../../../../lib/passServer';
import { sbUpdate, supabaseConfigured } from '../../../../lib/supabaseAdmin';

/**
 * POST /api/pay/escrow/refund — 제보 에스크로 환급 **신청** (D3=A)
 *
 *  · Pi 메인넷에는 앱→사용자 자동 환급(A2U)이 없다. 그래서 문구도 "검증 통과 시 환급 **신청** → 확인 후 지급"이다.
 *  · 이 라우트는 신청 사실만 남긴다: pay_events.status 'held' → 'refund_pending'.
 *  · 실제 지급은 운영자가 지갑에서 보내고 status='refunded' 로 기록한다(수동·기록 가능).
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' } as const;

export async function POST(req: Request) {
  const token = bearerToken(req);
  if (!token) return NextResponse.json({ ok: false, error: 'Authorization: Bearer <accessToken> required' }, { status: 401, headers: NO_STORE });
  const verified = await verifyPiAccessToken(token);
  if (!verified.ok) return NextResponse.json({ ok: false, error: verified.error }, { status: verified.status, headers: NO_STORE });
  const { uid, username } = verified.user;

  const body = await readJson(req);
  const paymentId = typeof body.paymentId === 'string' ? body.paymentId.trim() : '';
  if (!isValidPaymentId(paymentId)) return NextResponse.json({ ok: false, error: 'paymentId is required' }, { status: 400, headers: NO_STORE });

  if (!supabaseConfigured()) return NextResponse.json({ ok: false, error: 'db_unconfigured' }, { status: 503, headers: NO_STORE });

  const ledger = await findPayEvent(paymentId);
  if (ledger.tableMissing) {
    return NextResponse.json({ ok: false, error: 'ledger_not_ready', note: 'pay_events 마이그레이션 전에는 환급 신청을 기록할 수 없습니다.' }, { status: 200, headers: NO_STORE });
  }
  const row = ledger.row;
  if (!row || row.kind !== 'escrow') return NextResponse.json({ ok: false, error: 'escrow_payment_not_found' }, { status: 404, headers: NO_STORE });

  let owner = row.uid === uid;
  if (!owner && row.account_id) {
    const mine = await lookupAccount(appIdFromRequest(req), uid, username, false);
    owner = Boolean(mine.account && mine.account.id === row.account_id);
  }
  if (!owner) return NextResponse.json({ ok: false, error: 'not_owner' }, { status: 403, headers: NO_STORE });

  if (row.status === 'refunded' || row.status === 'released') {
    return NextResponse.json({ ok: true, status: row.status, note: 'already_settled' }, { headers: NO_STORE });
  }
  if (row.status === 'refund_pending') {
    return NextResponse.json({ ok: true, status: 'refund_pending', note: 'already_requested' }, { headers: NO_STORE });
  }
  if (row.status !== 'held') {
    return NextResponse.json({ ok: false, error: `refund_not_available_from_${row.status || 'unknown'}` }, { status: 409, headers: NO_STORE });
  }

  const metadata = { ...(row.metadata ?? {}), refundRequestedAt: new Date().toISOString(), refundRequestedBy: uid };
  const patched = await sbUpdate('pay_events', `payment_id=eq.${encodeURIComponent(paymentId)}`, {
    status: 'refund_pending',
    metadata
  });
  if (!patched.ok) {
    return NextResponse.json({ ok: false, error: patched.error ?? 'refund_request_failed' }, { status: 502, headers: NO_STORE });
  }

  return NextResponse.json(
    {
      ok: true,
      status: 'refund_pending',
      note: '환급 신청이 접수되었습니다. 확인 후 지갑으로 지급하며, 처리되면 상태가 "지급 완료"로 바뀝니다.'
    },
    { headers: NO_STORE }
  );
}
