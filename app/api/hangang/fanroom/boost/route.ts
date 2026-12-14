import { bearerToken, readJson, verifyPiAccessToken } from '../../../../lib/piServerAuth';
import { sbFetch, sbSelect, supabaseConfigured } from '../../../../lib/supabaseAdmin';
import { cleanText, json } from '../../../../lib/hangangServer';
import { rateLimit } from '../../../../lib/rateLimit';
import { amountMatches, fetchPayment, isCancelled, paymentMetadataOf } from '../../../../lib/piPayment';
import { hasPiApiKey, isValidPaymentId, requestAppId } from '../../../pi/lib';
import { BOOST_PI, FAN_TOPIC_ORDER, parseRoom } from '../../../../hangang/lib/fanroom';
import { pay_settle } from '../../../../lib/paySettle';
import { productOf } from '../../../../lib/registry';

/**
 * /api/hangang/fanroom/boost — 🔥 상단 부스트 (0.5 Pi · 24시간)
 *
 *  POST { room, paymentId }   Authorization: Bearer <Pi accessToken>
 *   1. 토큰으로 uid 확인(본문 uid 불신)
 *   2. 방 열쇠 검증
 *   3. Pi 서버 키가 있으면 Pi Platform에서 결제 원본을 읽어
 *      소유자(uid)·금액(0.5 Pi)·metadata.room·취소 여부를 확인한다.
 *      키가 아직 없으면(sandbox-ready) 부스트를 기록하지 않고 준비 상태만 알린다 — 꾸며내지 않는다.
 *   4. 확인된 결제만 `hidden=true` 표식 행으로 남긴다(BOOST 0.5 Pi · paymentId).
 *      이 행은 목록·글 조회(hidden=false)에 절대 나오지 않고, 방 요약이 24시간 부스트로 읽는다.
 *
 *  GET ?room=KR-KPOP : 그 방의 부스트 남은 시간(누구나).
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const BOOST_WINDOW_MS = 24 * 60 * 60 * 1000;
const TOPICS = new Set<string>(FAN_TOPIC_ORDER);

interface BoostRow {
  id: number;
  zone: string | null;
  created_at: string | null;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const ref = parseRoom(url.searchParams.get('room'), url.searchParams.get('topic') ?? undefined);
  if (!supabaseConfigured()) return json({ ok: true, db: 'unconfigured', room: ref.key, until: null });

  const rows = await sbSelect<BoostRow>(
    'hangang_fan_posts',
    `select=id,zone,created_at&hidden=eq.true&body=like.${encodeURIComponent('BOOST%')}&zone=eq.${encodeURIComponent(
      ref.key
    )}&order=created_at.desc&limit=1`
  );
  if (!rows.ok || !Array.isArray(rows.data) || rows.data.length === 0) {
    return json({ ok: true, db: 'ready', room: ref.key, until: null });
  }
  const until = rows.data[0].created_at ? Date.parse(rows.data[0].created_at) + BOOST_WINDOW_MS : 0;
  return json({
    ok: true,
    db: 'ready',
    room: ref.key,
    until: until > Date.now() ? new Date(until).toISOString() : null
  });
}

export async function POST(req: Request) {
  const token = bearerToken(req);
  if (!token) return json({ ok: false, error: 'unauthorized' }, 401);

  const verified = await verifyPiAccessToken(token);
  if (!verified.ok) return json({ ok: false, error: 'unauthorized', detail: verified.error }, verified.status);
  const { uid, username } = verified.user;

  const limited = rateLimit(`hangangfan:boost:${uid}`, 5, 60_000);
  if (!limited.ok) return json({ ok: false, error: 'too_many_requests', retry: limited.retryAfterSeconds }, 429);

  const input = await readJson(req);
  const ref = parseRoom(cleanText(input.room, 32), cleanText(input.topic, 16));
  /* 7개 주제(옛 키 포함)와 커스텀 방(개설된 방) 모두 부스트할 수 있다. */
  if (!ref.custom && !TOPICS.has(ref.topic as string)) return json({ ok: false, error: 'topic_invalid' }, 400);

  const paymentId = input.paymentId;
  if (!isValidPaymentId(paymentId)) return json({ ok: false, error: 'paymentId_invalid' }, 400);

  const app = requestAppId(req);
  if (!hasPiApiKey(app)) {
    /* 아직 Pi 서버 키가 없는 앱 — 결제를 꾸며 기록하지 않는다. */
    return json({ ok: false, error: 'sandbox_ready', recorded: false }, 200);
  }

  const lookup = await fetchPayment(app, paymentId);
  if (!lookup.ok || !lookup.payment) {
    return json({ ok: false, error: lookup.error || 'payment_not_found' }, 502);
  }
  const payment = lookup.payment;
  if (payment.user_uid !== uid) return json({ ok: false, error: 'payment_not_owner' }, 403);
  if (isCancelled(payment)) return json({ ok: false, error: 'payment_cancelled' }, 409);
  if (!amountMatches(payment.amount, BOOST_PI)) {
    return json({ ok: false, error: 'amount_mismatch', expected: BOOST_PI, received: payment.amount }, 400);
  }
  const meta = paymentMetadataOf(payment);
  if (meta.product !== 'hangang_boost' || String(meta.room ?? '') !== ref.key) {
    return json({ ok: false, error: 'metadata_mismatch' }, 400);
  }

  if (!supabaseConfigured()) return json({ ok: false, error: 'db_unconfigured' }, 503);

  /* 같은 결제로 두 번 부스트하지 않는다. */
  const dup = await sbSelect<{ id: number }>(
    'hangang_fan_posts',
    `select=id&hidden=eq.true&body=like.${encodeURIComponent(`%${paymentId}%`)}&limit=1`
  );
  if (dup.ok && Array.isArray(dup.data) && dup.data.length > 0) {
    return json({ ok: true, recorded: false, already: true, room: ref.key });
  }

  const inserted = await sbFetch<BoostRow[]>('hangang_fan_posts', {
    method: 'POST',
    body: {
      uid,
      pi_username: username,
      zone: ref.key,
      topic: ref.topic,
      body: `BOOST ${BOOST_PI} Pi · ${paymentId}`,
      likes: 0,
      liked_uids: [],
      hidden: true
    },
    prefer: 'return=representation'
  });
  if (!inserted.ok) return json({ ok: false, error: 'boost_failed', detail: inserted.error }, 503);

  const until = new Date(Date.now() + BOOST_WINDOW_MS).toISOString();

  // 결제 원장(pay_events)에도 같은 결제를 남긴다 — 표식 행(hidden)은 노출 로직용, 원장은 결제의 사실.
  let receiptNo: number | null = null;
  const boostProduct = productOf('hangang_fan_boost_0_5pi');
  if (boostProduct) {
    const settled = await pay_settle({
      app,
      product: boostProduct,
      paymentId,
      txid: typeof payment.transaction?.txid === 'string' ? payment.transaction.txid : null,
      uid,
      username,
      amountPi: payment.amount,
      network: payment.network,
      stage: 'complete',
      metadata: { room: ref.key, topic: ref.topic, postRowId: inserted.data?.[0]?.id ?? null }
    });
    receiptNo = settled.receiptNo;
  }

  return json({ ok: true, recorded: true, room: ref.key, until, amountPi: BOOST_PI, receiptNo });
}
