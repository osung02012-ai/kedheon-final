import { bearerToken, readJson, verifyPiAccessToken } from '../../../../lib/piServerAuth';
import { sbFetch, sbSelect, supabaseConfigured } from '../../../../lib/supabaseAdmin';
import { cleanText, isMissingTable, json } from '../../../../lib/hangangServer';
import { rateLimit } from '../../../../lib/rateLimit';
import { COMMENT_MAX, commentZone, encodeComment, isPremiumRoom, parseRoom } from '../../../../hangang/lib/fanroom';
import { roomAccessFor, roomMetaOf } from '../../../../lib/hangangFanroomServer';

/**
 * POST /api/hangang/fanroom/comment — 💬 팬심방 댓글
 *
 *  body: { id: 글 id, body: "내용" }   Authorization: Bearer <Pi accessToken>
 *  - 그 방의 댓글 칸(zone='C:<방 열쇠>')에 hidden 행으로 남긴다: body='<글 id>|<내용>'.
 *    글 목록·집계와 섞이지 않고, 방 조회 때 한 번에 모아 내려간다.
 *  - 프리미엄 방(개설자가 연 유료 방)은 입장권·등급·방장만 댓글을 쓸 수 있다(403 entry_required).
 *  - 같은 uid 2초 쿨타임(연타 방지)·하루 50개. 인증 없이는 아무것도 쓰지 않는다.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const COOLDOWN_MS = 2_000;
const DAILY_CAP = 50;

interface PostRow {
  id: number;
  zone: string | null;
  topic: string | null;
  hidden: boolean | null;
}

export async function POST(req: Request) {
  const token = bearerToken(req);
  if (!token) return json({ ok: false, error: 'unauthorized' }, 401);

  const verified = await verifyPiAccessToken(token);
  if (!verified.ok) return json({ ok: false, error: 'unauthorized', detail: verified.error }, verified.status);
  const { uid, username } = verified.user;

  const input = await readJson(req);
  const id = Number.parseInt(cleanText(input.id, 20), 10);
  const text = cleanText(input.body, COMMENT_MAX);
  if (!Number.isInteger(id) || id <= 0) return json({ ok: false, error: 'id_invalid' }, 400);
  if (!text) return json({ ok: false, error: 'body_required' }, 400);

  if (!supabaseConfigured()) return json({ ok: false, error: 'db_unconfigured' }, 503);

  const post = await sbSelect<PostRow>(
    'hangang_fan_posts',
    `select=id,zone,topic,hidden&id=eq.${id}&hidden=eq.false&limit=1`
  );
  if (!post.ok) {
    return json({ ok: false, error: isMissingTable(post.status, post.error) ? 'db_not_ready' : 'read_failed' }, 503);
  }
  const row = (post.data ?? [])[0];
  if (!row || !row.zone) return json({ ok: false, error: 'not_found' }, 404);

  /* 프리미엄 방이면 댓글도 같은 권한 규칙을 따른다(무료 방은 여기서 끝 — 추가 조회 없음). */
  const ref = parseRoom(row.zone, row.topic ?? undefined);
  const meta = await roomMetaOf(ref);
  if (isPremiumRoom(meta)) {
    const access = await roomAccessFor(ref, { uid, username });
    if (!access.decision.canWrite) {
      return json(
        { ok: false, error: 'entry_required', room: ref.key, reason: access.decision.reason, freePaths: access.decision.freePaths },
        403
      );
    }
  }

  const limited = rateLimit(`hangangfan:comment:${uid}`, 1, COOLDOWN_MS);
  if (!limited.ok) return json({ ok: false, error: 'cooldown', retry: limited.retryAfterSeconds }, 429);

  const today = await sbSelect<{ id: number }>(
    'hangang_fan_posts',
    `select=id&uid=eq.${encodeURIComponent(uid)}&hidden=eq.true&zone=eq.${encodeURIComponent(
      commentZone(row.zone)
    )}&created_at=gte.${encodeURIComponent(
      new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00+09:00').toISOString()
    )}&limit=${DAILY_CAP + 1}`
  );
  if (today.ok && (today.data ?? []).length >= DAILY_CAP) return json({ ok: false, error: 'daily_limit' }, 429);

  const inserted = await sbFetch<{ id: number; created_at: string | null }[]>('hangang_fan_posts', {
    method: 'POST',
    body: {
      uid,
      pi_username: username,
      zone: commentZone(row.zone),
      topic: row.topic || 'free',
      body: encodeComment(id, text),
      likes: 0,
      liked_uids: [],
      hidden: true
    },
    prefer: 'return=representation'
  });

  if (!inserted.ok) {
    return json(
      { ok: false, error: isMissingTable(inserted.status, inserted.error) ? 'db_not_ready' : 'submit_failed', detail: inserted.error },
      503
    );
  }

  const saved = Array.isArray(inserted.data) ? inserted.data[0] : null;
  return json({
    ok: true,
    comment: {
      id: saved?.id ?? 0,
      body: text,
      username,
      mine: true,
      isHost: false,
      createdAt: saved?.created_at ?? new Date().toISOString()
    }
  });
}
