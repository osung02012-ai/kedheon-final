import { NextResponse } from 'next/server';
import { bearerToken, verifyPiAccessToken } from '../../../../../lib/piServerAuth';
import { appIdFromRequest } from '../../../../../lib/piAppContext';
import { isValidPaymentId } from '../../../../pi/lib';
import { amountMatches, fetchPayment, isCancelled } from '../../../../../lib/piPayment';
import { findPayEvent } from '../../../../../lib/paySettle';
import { isEntitlementActive } from '../../../../../lib/payments';
import { lookupAccount } from '../../../../../lib/passServer';
import { sbSelect } from '../../../../../lib/supabaseAdmin';
import type { AppId } from '../../../../../lib/registry/types';

/**
 * GET /api/pay/receipt/[paymentId]/verify — "내가 낸 Pi가 어떻게 쓰였는지" 3단 검증
 *
 *  ① onchain : Pi Platform GET /payments/{id} — 내 uid·금액 일치·transaction_verified·완료·미취소
 *  ② ledger  : pay_events 행 존재·금액 일치·txid 일치
 *  ③ grant   : 상품 효과가 실제로 붙었는가(패스 만료 연장 / 에스크로 보관 / 부스트 표식 / 수취인 귀속)
 *
 *  어느 하나라도 실패하면 숨기지 않고 false + 사유를 돌려준다(투명성). 실패도 200 이다.
 *  원장 테이블이 아직 없으면 ledger:'not_ready' 로 알리고 500 으로 죽지 않는다.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' } as const;

function json(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

export async function GET(req: Request, ctx: { params: Promise<{ paymentId: string }> }) {
  const { paymentId: rawId } = await ctx.params;
  const paymentId = decodeURIComponent(rawId || '');
  if (!isValidPaymentId(paymentId)) return json({ ok: false, error: 'paymentId is required' }, 400);

  const token = bearerToken(req);
  if (!token) return json({ ok: false, error: 'Authorization: Bearer <accessToken> required' }, 401);
  const verified = await verifyPiAccessToken(token);
  if (!verified.ok) return json({ ok: false, error: verified.error }, verified.status);
  const { uid, username } = verified.user;

  const ledger = await findPayEvent(paymentId);
  if (ledger.tableMissing) {
    return json({
      ok: true,
      paymentId,
      ledger: 'not_ready',
      checks: {
        onchain: { ok: false, reason: 'ledger_not_ready' },
        ledger: { ok: false, reason: 'ledger_not_ready' },
        grant: { ok: false, reason: 'ledger_not_ready' }
      },
      verifiedAt: new Date().toISOString()
    });
  }
  const row = ledger.row;
  if (!row) return json({ ok: true, paymentId, ledger: 'missing', checks: { onchain: { ok: false, reason: 'unrecorded' }, ledger: { ok: false, reason: 'not_found' }, grant: { ok: false, reason: 'not_found' } }, verifiedAt: new Date().toISOString() });

  // 본인 결제만 — 같은 앱 uid 이거나, 내 패스 계정에 붙은 결제
  let owner = row.uid === uid;
  if (!owner && row.account_id) {
    const mine = await lookupAccount(appIdFromRequest(req), uid, username, false);
    owner = Boolean(mine.account && mine.account.id === row.account_id);
  }
  if (!owner) return json({ ok: false, error: 'receipt does not belong to this user' }, 403);

  const app = row.app_id as AppId;
  const lookup = await fetchPayment(app, paymentId);
  const payment = lookup.payment;
  const onchainOk = Boolean(
    lookup.ok &&
      payment &&
      payment.user_uid === uid &&
      !isCancelled(payment) &&
      payment.status?.transaction_verified === true
  );

  const ledgerAmount = Number(row.amount_pi ?? 0) || 0;
  const ledgerOk = Boolean(
    ledger.ok &&
      row.payment_id === paymentId &&
      (payment ? amountMatches(payment.amount, ledgerAmount) : true) &&
      (row.txid ? !payment?.transaction?.txid || row.txid === payment.transaction.txid : true)
  );

  let grantOk = false;
  const grantEffect: string = row.kind || 'none';
  let grantDetail: string | null = null;

  if (row.kind === 'pass') {
    const order = await sbSelect<{ status: string; pass_expires_at?: string | null }>(
      'pass_orders',
      `select=status&payment_id=eq.${encodeURIComponent(paymentId)}&limit=1`
    );
    grantOk = Boolean(order.ok && (order.data ?? [])[0]?.status === 'completed');
    grantDetail = grantOk ? 'pass_completed' : 'grant_pending';
  } else if (row.kind === 'escrow') {
    grantOk = ['held', 'refund_pending', 'refunded', 'released'].includes(String(row.status));
    grantDetail = `escrow_${row.status || 'unknown'}`;
  } else if (row.kind === 'boost') {
    const post = await sbSelect<{ id: number }>(
      'hangang_fan_posts',
      `select=id&hidden=eq.true&body=like.${encodeURIComponent(`%${paymentId}%`)}&limit=1`
    );
    grantOk = Boolean(post.ok && (post.data ?? []).length > 0);
    grantDetail = grantOk ? 'boost_row' : 'boost_missing';
  } else if (row.kind === 'qr') {
    const payeeUid = typeof row.metadata?.payeeUid === 'string' ? row.metadata.payeeUid : null;
    grantOk = Boolean(payeeUid) && row.status === 'completed';
    grantDetail = payeeUid ? 'recipient_attributed' : 'recipient_missing';
  } else if (row.kind === 'entitlement') {
    // 권한 상품 — 같은 payment_id로 지급된 권한 행이 살아 있어야 '부여됨'
    const grantRows = await sbSelect<{ entitlement_key: string; scope: string | null; level: number | string | null; status: string | null; expires_at: string | null }>(
      'user_entitlements',
      `select=entitlement_key,scope,level,status,expires_at&payment_id=eq.${encodeURIComponent(paymentId)}&limit=5`
    );
    const grants = grantRows.ok ? grantRows.data ?? [] : [];
    grantOk = grants.some(g => isEntitlementActive(g));
    grantDetail = grants.length === 0 ? 'entitlement_missing' : grants.map(g => `${g.entitlement_key}${g.scope ? `:${g.scope}` : ''}`).join(',');
  } else if (row.kind === 'donation') {
    grantOk = row.status === 'completed';
    grantDetail = 'pool_recorded';
  }

  return json({
    ok: true,
    paymentId,
    receiptNo: row.receipt_no === null || row.receipt_no === undefined ? null : Number(row.receipt_no),
    amountPi: ledgerAmount,
    network: row.network || 'mainnet',
    kind: row.kind,
    productId: row.product_id,
    status: row.status,
    txid: row.txid,
    txidShort: row.txid ? `${row.txid.slice(0, 8)}…${row.txid.slice(-3)}` : null,
    checks: {
      onchain: {
        ok: onchainOk,
        transactionVerified: payment?.status?.transaction_verified === true,
        developerCompleted: payment?.status?.developer_completed === true,
        completedAt: payment?.status?.developer_completed ? row.completed_at : null,
        reason: onchainOk ? null : lookup.ok ? 'pi_ledger_mismatch' : lookup.error || 'pi_lookup_failed'
      },
      ledger: {
        ok: ledgerOk,
        recordedAt: row.created_at,
        reason: ledgerOk ? null : row.payment_id !== paymentId ? 'payment_id_mismatch' : 'amount_or_txid_mismatch'
      },
      grant: {
        ok: grantOk,
        effect: grantEffect,
        detail: grantDetail,
        reason: grantOk ? null : 'grant_pending'
      }
    },
    verifiedAt: new Date().toISOString()
  });
}
