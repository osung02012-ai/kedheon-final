import { bearerToken, readJson, verifyPiAccessToken } from '../../../../lib/piServerAuth';
import { sbFetch, sbSelect, supabaseConfigured } from '../../../../lib/supabaseAdmin';
import { cleanText, isMissingTable, json } from '../../../../lib/hangangServer';
import { rateLimit } from '../../../../lib/rateLimit';
import { FAN_TOPIC_ORDER, noticeZone, parseRoom } from '../../../../hangang/lib/fanroom';

/**
 * POST /api/hangang/fanroom/notice — 📌 방 소개·공지 (방장만)
 *
 *  body: { room: "KR-KPOP", text: "한 줄 소개" }   Authorization: Bearer <Pi accessToken>
 *  - 방장 = 그 방에 첫 글을 남긴 사람. 아니면 403.
 *  - zone 'N:<방 열쇠>' 의 hidden 행(body='ANN|...')으로 남기고, 방 조회는 가장 최근 것 하나를 읽는다.
 *  - 빈 문자열을 보내면 소개를 지운다.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NOTICE_MAX = 120;
const TOPICS = new Set<string>(FAN_TOPIC_ORDER);

interface Row {
  id: number;
  uid: string | null;
  created_at: string | null;
}

export async function POST(req: Request) {
  const token = bearerToken(req);
  if (!token) return json({ ok: false, error: 'unauthorized' }, 401);
  const verified = await verifyPiAccessToken(token);
  if (!verified.ok) return json({ ok: false, error: 'unauthorized', detail: verified.error }, verified.status);
  const { uid, username } = verified.user;

  const input = await readJson(req);
  const ref = parseRoom(cleanText(input.room, 16), cleanText(input.topic, 16));
  if (!TOPICS.has(ref.topic)) return json({ ok: false, error: 'topic_invalid' }, 400);
  const text = cleanText(input.text, NOTICE_MAX);

  if (!supabaseConfigured()) return json({ ok: false, error: 'db_unconfigured' }, 503);

  const limited = rateLimit(`hangangfan:notice:${uid}`, 5, 60_000);
  if (!limited.ok) return json({ ok: false, error: 'too_many_requests', retry: limited.retryAfterSeconds }, 429);

  const first = await sbSelect<Row>(
    'hangang_fan_posts',
    `select=id,uid,created_at&hidden=eq.false&zone=eq.${encodeURIComponent(ref.key)}&order=created_at.asc&limit=1`
  );
  if (!first.ok) {
    return json({ ok: false, error: isMissingTable(first.status, first.error) ? 'db_not_ready' : 'read_failed' }, 503);
  }
  const host = (first.data ?? [])[0];
  if (!host || host.uid !== uid) return json({ ok: false, error: 'not_host' }, 403);

  if (!text) {
    const old = await sbSelect<Row>(
      'hangang_fan_posts',
      `select=id&hidden=eq.true&zone=eq.${encodeURIComponent(noticeZone(ref.key))}&limit=100`
    );
    if (old.ok) {
      for (const row of old.data ?? []) {
        await sbFetch(`hangang_fan_posts?id=eq.${row.id}`, { method: 'DELETE', prefer: 'return=minimal' });
      }
    }
    return json({ ok: true, room: ref.key, notice: '' });
  }

  const inserted = await sbFetch<Row[]>('hangang_fan_posts', {
    method: 'POST',
    body: {
      uid,
      pi_username: username,
      zone: noticeZone(ref.key),
      topic: ref.topic,
      body: `ANN|${text}`,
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
  return json({ ok: true, room: ref.key, notice: text });
}
