import { bearerToken, readJson, verifyPiAccessToken } from '../../../lib/piServerAuth';
import { sbFetch, sbSelect, supabaseConfigured } from '../../../lib/supabaseAdmin';
import { cleanText, clientIp, hasRecent, isMissingTable, json, usedToday } from '../../../lib/hangangServer';
import { rateLimit } from '../../../lib/rateLimit';
import { FAN_TOPIC_ORDER, type FanTopic } from '../../../hangang/lib/fanroom';
import { ZONES } from '../../../hangang/lib/zones';

/**
 * /api/hangang/fanroom — 💜 K-컬처 팬심방 (실DB)
 *
 *  GET  : 누구나 읽는다. ?zone=SEOUL&topic=concert 로 거를 수 있다.
 *         Authorization이 있으면 `liked`(내가 공감했는지)·`mine`을 채워 준다.
 *  POST : { zone, topic, body }
 *         Authorization: Bearer <Pi accessToken> — 검증한 uid만 쓴다.
 *         남용 방지: 같은 uid 60초 쿨타임·하루 10건. 내용 2자 이상 300자 이하.
 *  - uid·liked_uids 같은 내부 값은 응답에 넣지 않는다.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const COOLDOWN_MS = 60_000;
const DAILY_CAP = 10;
const BODY_MAX = 300;
const TOPICS = new Set<string>(FAN_TOPIC_ORDER);
const ZONE_KEYS = new Set<string>(['ALL', ...ZONES.map(z => z.key)]);

interface FanRow {
  id: number;
  uid: string | null;
  pi_username: string | null;
  zone: string | null;
  topic: string | null;
  body: string | null;
  likes: number | null;
  liked_uids: unknown;
  created_at: string | null;
}

function likedUids(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === 'string').slice(0, 5000);
}

function publicRow(r: FanRow, viewerUid: string) {
  return {
    id: r.id,
    zone: r.zone || 'ALL',
    topic: (r.topic || 'concert') as FanTopic,
    body: r.body || '',
    likes: Number(r.likes ?? 0) || 0,
    username: r.pi_username || '',
    mine: Boolean(viewerUid) && r.uid === viewerUid,
    liked: Boolean(viewerUid) && likedUids(r.liked_uids).includes(viewerUid),
    createdAt: r.created_at
  };
}

export async function GET(req: Request) {
  const limited = rateLimit(`hangangfan:get:${clientIp(req)}`, 120, 60_000);
  if (!limited.ok) return json({ ok: false, error: 'too_many_requests', retry: limited.retryAfterSeconds }, 429);

  let viewerUid = '';
  const token = bearerToken(req);
  if (token) {
    const verified = await verifyPiAccessToken(token);
    if (verified.ok) viewerUid = verified.user.uid;
  }

  if (!supabaseConfigured()) return json({ ok: true, db: 'unconfigured', count: 0, posts: [] });

  const url = new URL(req.url);
  const zone = cleanText(url.searchParams.get('zone'), 16).toUpperCase();
  const topic = cleanText(url.searchParams.get('topic'), 16).toLowerCase();

  const filters = ['hidden=eq.false'];
  if (zone && zone !== 'ALL' && ZONE_KEYS.has(zone)) filters.push(`zone=eq.${encodeURIComponent(zone)}`);
  if (topic && TOPICS.has(topic)) filters.push(`topic=eq.${encodeURIComponent(topic)}`);

  const rows = await sbSelect<FanRow>(
    'hangang_fan_posts',
    `select=id,uid,pi_username,zone,topic,body,likes,liked_uids,created_at&${filters.join(
      '&'
    )}&order=created_at.desc&limit=100`
  );

  if (!rows.ok) {
    return json({
      ok: true,
      db: isMissingTable(rows.status, rows.error) ? 'not_ready' : 'error',
      count: 0,
      posts: []
    });
  }

  const posts = (rows.data ?? []).map(r => publicRow(r, viewerUid));
  return json({ ok: true, db: 'ready', count: posts.length, posts });
}

export async function POST(req: Request) {
  const token = bearerToken(req);
  if (!token) return json({ ok: false, error: 'unauthorized' }, 401);

  const verified = await verifyPiAccessToken(token);
  if (!verified.ok) return json({ ok: false, error: 'unauthorized', detail: verified.error }, verified.status);
  const { uid, username } = verified.user;

  const input = await readJson(req);
  const zone = cleanText(input.zone, 16).toUpperCase() || 'ALL';
  const topic = cleanText(input.topic, 16).toLowerCase();
  const body = cleanText(input.body, BODY_MAX);

  if (!ZONE_KEYS.has(zone)) return json({ ok: false, error: 'zone_invalid' }, 400);
  if (!TOPICS.has(topic)) return json({ ok: false, error: 'topic_invalid' }, 400);
  if (body.length < 2) return json({ ok: false, error: 'body_required' }, 400);

  if (!supabaseConfigured()) return json({ ok: false, error: 'db_unconfigured' }, 503);

  const recent = await hasRecent('hangang_fan_posts', uid, COOLDOWN_MS);
  if (!recent.ok && recent.missing) return json({ ok: false, error: 'db_not_ready' }, 503);
  if (recent.recent) return json({ ok: false, error: 'cooldown', retry: Math.ceil(COOLDOWN_MS / 1000) }, 429);

  const today = await usedToday('hangang_fan_posts', uid, DAILY_CAP);
  if (today.ok && today.used >= DAILY_CAP) return json({ ok: false, error: 'daily_limit', used: today.used }, 429);

  const inserted = await sbFetch<FanRow[]>('hangang_fan_posts', {
    method: 'POST',
    body: { uid, pi_username: username, zone, topic, body, likes: 0, liked_uids: [] },
    prefer: 'return=representation'
  });

  if (!inserted.ok) {
    return json({ ok: false, error: isMissingTable(inserted.status, inserted.error) ? 'db_not_ready' : 'submit_failed', detail: inserted.error }, 503);
  }

  const row = Array.isArray(inserted.data) ? inserted.data[0] : null;
  if (!row) return json({ ok: false, error: 'submit_failed' }, 503);

  return json({ ok: true, recorded: true, post: publicRow(row, uid) });
}
