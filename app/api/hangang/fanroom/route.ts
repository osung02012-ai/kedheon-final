import { bearerToken, readJson, verifyPiAccessToken } from '../../../lib/piServerAuth';
import { sbFetch, sbSelect, supabaseConfigured } from '../../../lib/supabaseAdmin';
import { cleanText, clientIp, hasRecent, isMissingTable, json, usedToday } from '../../../lib/hangangServer';
import { rateLimit } from '../../../lib/rateLimit';
import { FAN_LEGACY_TOPICS, FAN_TOPIC_ORDER, normalizeFanTopic, type FanTopic } from '../../../hangang/lib/fanroom';

/**
 * /api/hangang/fanroom — 💜 K-컬처 팬심방 (실DB)
 *
 *  GET  : 누구나 읽는다. ?topic=idol 로 거를 수 있다. (?zone= 은 옛 호환용)
 *         Authorization이 있으면 `liked`(내가 공감했는지)·`mine`을 채워 준다.
 *  POST : { topic, body } — zone 은 화면에서 사라졌다. 오면 'ALL'로 조용히 채운다.
 *         Authorization: Bearer <Pi accessToken> — 검증한 uid만 쓴다.
 *         남용 방지: 같은 uid 60초 쿨타임·하루 10건. 내용 2자 이상 300자 이하.
 *  - 6대 주제: idol · kdh · drama · concert · culture · beauty.
 *    옛 글의 travel/food/goods 는 culture 로 정규화해 읽고, 쓰기도 같은 규칙으로 받는다.
 *  - uid·liked_uids 같은 내부 값은 응답에 넣지 않는다.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const COOLDOWN_MS = 60_000;
const DAILY_CAP = 10;
const BODY_MAX = 300;
const TOPICS = new Set<string>(FAN_TOPIC_ORDER);
const ZONE_DEFAULT = 'ALL';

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
    zone: r.zone || ZONE_DEFAULT,
    topic: normalizeFanTopic(r.topic) as FanTopic,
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
  const topicRaw = cleanText(url.searchParams.get('topic'), 16).toLowerCase();

  const filters = ['hidden=eq.false'];
  /* 권역은 화면에서 빠졌지만 옛 링크(?zone=SEOUL)는 그대로 동작하게 둔다. */
  if (zone && zone !== ZONE_DEFAULT) filters.push(`zone=eq.${encodeURIComponent(zone)}`);
  if (topicRaw) {
    const topic = normalizeFanTopic(topicRaw);
    if (TOPICS.has(topic)) {
      /* culture 는 옛 travel·food·goods 글까지 함께 보여 준다. */
      if (topic === 'culture') {
        const keys = ['culture', ...FAN_LEGACY_TOPICS];
        filters.push(`or=(${keys.map(k => `topic.eq.${k}`).join(',')})`);
      } else {
        filters.push(`topic=eq.${encodeURIComponent(topic)}`);
      }
    }
  }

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
  /* 권역은 더 이상 입력받지 않는다 — 스키마(not null)를 위해 내부 기본값만 채운다. */
  const zone = ZONE_DEFAULT;
  const topicRaw = cleanText(input.topic, 16).toLowerCase();
  const body = cleanText(input.body, BODY_MAX);

  if (!topicRaw) return json({ ok: false, error: 'topic_required' }, 400);
  /* 옛 키(travel·food·goods)와 모르는 값은 culture 로 정규화해 글을 잃지 않게 한다. */
  const topic = normalizeFanTopic(topicRaw);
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
