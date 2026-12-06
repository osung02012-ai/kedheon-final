import { bearerToken, readJson, verifyPiAccessToken } from '../../../../lib/piServerAuth';
import { sbSelect, sbUpdate, supabaseConfigured } from '../../../../lib/supabaseAdmin';
import { cleanText, isMissingTable, json } from '../../../../lib/hangangServer';
import { rateLimit } from '../../../../lib/rateLimit';

/**
 * POST /api/hangang/fanroom/like — 💜 팬심방 공감 토글
 *
 *  body: { id }   Authorization: Bearer <Pi accessToken>
 *  - 같은 uid가 같은 글에 한 번 더 누르면 공감이 풀린다(토글).
 *  - 공감한 uid 목록(liked_uids)과 수(likes)를 함께 갱신해 새로고침해도 상태가 유지된다.
 *  - 같은 uid 2.5초 쿨타임(연타·중복 클릭 방지). 인증 없이는 아무것도 바꾸지 않는다.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface FanRow {
  id: number;
  likes: number | null;
  liked_uids: unknown;
}

function likedUids(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === 'string');
}

export async function POST(req: Request) {
  const token = bearerToken(req);
  if (!token) return json({ ok: false, error: 'unauthorized' }, 401);

  const verified = await verifyPiAccessToken(token);
  if (!verified.ok) return json({ ok: false, error: 'unauthorized', detail: verified.error }, verified.status);
  const { uid } = verified.user;

  const input = await readJson(req);
  const id = Number.parseInt(cleanText(input.id, 20), 10);
  if (!Number.isInteger(id) || id <= 0) return json({ ok: false, error: 'id_invalid' }, 400);

  if (!supabaseConfigured()) return json({ ok: false, error: 'db_unconfigured' }, 503);

  const limited = rateLimit(`hangangfan:like:${uid}`, 1, 2_500);
  if (!limited.ok) return json({ ok: false, error: 'cooldown', retry: limited.retryAfterSeconds }, 429);

  const rows = await sbSelect<FanRow>('hangang_fan_posts', `select=id,likes,liked_uids&id=eq.${id}&limit=1`);
  if (!rows.ok) {
    return json({ ok: false, error: isMissingTable(rows.status, rows.error) ? 'db_not_ready' : 'read_failed', detail: rows.error }, 503);
  }

  const row = (rows.data ?? [])[0];
  if (!row) return json({ ok: false, error: 'not_found' }, 404);

  const current = likedUids(row.liked_uids);
  const liked = !current.includes(uid);
  const next = liked ? [...current, uid] : current.filter(v => v !== uid);

  const updated = await sbUpdate<FanRow>('hangang_fan_posts', `id=eq.${id}`, {
    liked_uids: next,
    likes: next.length
  });

  if (!updated.ok) return json({ ok: false, error: 'update_failed', detail: updated.error }, 503);

  const nextRow = Array.isArray(updated.data) ? updated.data[0] : null;
  return json({
    ok: true,
    id,
    liked,
    likes: Number(nextRow?.likes ?? next.length) || next.length
  });
}
