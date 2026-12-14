import { bearerToken, readJson, verifyPiAccessToken } from '../../../../lib/piServerAuth';
import { sbDelete, sbSelect, sbUpdate, supabaseConfigured } from '../../../../lib/supabaseAdmin';
import { cleanText, json } from '../../../../lib/hangangServer';
import { rateLimit } from '../../../../lib/rateLimit';
import { commentZone, parseRoom } from '../../../../hangang/lib/fanroom';
import { judgeModeration, type ModerationAction, type ModerationTarget } from '../../../../hangang/lib/fanroomAccess';
import { hostInfoOf, roomMetaOf } from '../../../../lib/hangangFanroomServer';

/**
 * POST /api/hangang/fanroom/moderate — 🛡 방장 통제(모더레이션)
 *
 *  body: { target: 'post' | 'comment', id: 123, action: 'hide' | 'unhide' | 'delete' }
 *  Authorization: Bearer <Pi accessToken>
 *
 *  · 권한은 **서버가 방장을 다시 확인**해서 준다(hostUid === callerUid).
 *    방장 = 방 정보(커스텀 방 개설자)가 있으면 개설자, 없으면 그 방의 첫 글 작성자.
 *  · 글(post): 방장은 남의 글을 숨김(hidden=true)·되살리기·삭제할 수 있다.
 *      - 숨김은 목록·방 안 어디에도 나오지 않는다(댓글은 그대로 남는다: 댓글 칸 zone 이 따로다).
 *      - 방장이 남긴 첫 글을 숨기면 다음 글이 방장이 되어 버리므로 그 글은 숨길 수 없다(삭제로 처리).
 *  · 댓글(comment): 댓글 행 자체가 hidden=true 저장 형식이라 숨김/되살리기가 없다 → 삭제만.
 *  · 작성자 본인은 자기 글·댓글을 삭제할 수 있다(방장이 아니어도).
 *  · 반복·연타 방지: 같은 uid 분당 30회.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Target = ModerationTarget;
type Action = ModerationAction;

interface Row {
  id: number;
  uid: string | null;
  zone: string | null;
  topic: string | null;
  hidden: boolean | null;
  body: string | null;
}

export async function POST(req: Request) {
  const token = bearerToken(req);
  if (!token) return json({ ok: false, error: 'unauthorized' }, 401);
  const verified = await verifyPiAccessToken(token);
  if (!verified.ok) return json({ ok: false, error: 'unauthorized', detail: verified.error }, verified.status);
  const { uid } = verified.user;

  const limited = rateLimit(`hangangfan:moderate:${uid}`, 30, 60_000);
  if (!limited.ok) return json({ ok: false, error: 'too_many_requests', retry: limited.retryAfterSeconds }, 429);

  const input = await readJson(req);
  const target = (cleanText(input.target, 10) || 'post') as Target;
  const action = (cleanText(input.action, 10) || 'hide') as Action;
  const id = Number.parseInt(cleanText(input.id, 20), 10);
  if (target !== 'post' && target !== 'comment') return json({ ok: false, error: 'target_invalid' }, 400);
  if (action !== 'hide' && action !== 'unhide' && action !== 'delete') {
    return json({ ok: false, error: 'action_invalid' }, 400);
  }
  if (!Number.isInteger(id) || id <= 0) return json({ ok: false, error: 'id_invalid' }, 400);
  if (!supabaseConfigured()) return json({ ok: false, error: 'db_unconfigured' }, 503);

  /* 대상 행 — 글은 보이는 행, 댓글은 hidden 댓글 칸(zone='C:<방 열쇠>')의 행. */
  const rows = await sbSelect<Row>(
    'hangang_fan_posts',
    target === 'post'
      ? `select=id,uid,zone,topic,hidden,body&id=eq.${id}&hidden=eq.false&limit=1`
      : `select=id,uid,zone,topic,hidden,body&id=eq.${id}&hidden=eq.true&zone=like.${encodeURIComponent('C:%')}&limit=1`
  );
  if (!rows.ok) return json({ ok: false, error: 'read_failed' }, 503);
  const row = (rows.data ?? [])[0];
  if (!row) return json({ ok: false, error: 'not_found' }, 404);

  const roomKey = target === 'comment' ? (row.zone ?? '').slice(2) : parseRoom(row.zone, row.topic ?? undefined).key;
  if (!roomKey) return json({ ok: false, error: 'not_found' }, 404);
  /* 댓글 칸이 그 방의 것인지 한 번 더 확인한다. */
  if (target === 'comment' && row.zone !== commentZone(roomKey)) return json({ ok: false, error: 'not_found' }, 404);

  const ref = parseRoom(roomKey);
  const meta = await roomMetaOf(ref);
  const host = await hostInfoOf(ref, meta);
  const isHost = Boolean(host.uid) && host.uid === uid;
  const isAuthor = Boolean(row.uid) && row.uid === uid;
  /* 방장을 정하는 첫 글인가 — 방 정보(개설자)가 없는 방에서만 그 글이 방장을 정한다. */
  const isFirstHostPost = !meta && Boolean(row.uid) && row.uid === host.uid;

  const verdict = judgeModeration({ target, action, isHost, isAuthor, isFirstHostPost });
  if (!verdict.allowed) {
    return json({ ok: false, error: verdict.code }, verdict.code === 'not_host' ? 403 : 400);
  }

  if (action === 'delete') {
    const deleted = await sbDelete<Row>('hangang_fan_posts', `id=eq.${id}`);
    if (!deleted.ok) return json({ ok: false, error: 'delete_failed', detail: deleted.error }, 503);
    return json({ ok: true, id, target, action, room: roomKey });
  }

  const hidden = action === 'hide';
  const updated = await sbUpdate<Row>('hangang_fan_posts', `id=eq.${id}`, { hidden });
  if (!updated.ok) return json({ ok: false, error: 'update_failed', detail: updated.error }, 503);
  return json({ ok: true, id, target, action, room: roomKey, hidden });
}
