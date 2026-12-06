import { bearerToken, readJson, verifyPiAccessToken } from '../../../lib/piServerAuth';
import { sbDelete, sbFetch, sbSelect, supabaseConfigured, supabaseUrl } from '../../../lib/supabaseAdmin';
import { cleanText, clientIp, isMissingTable, json } from '../../../lib/hangangServer';
import { rateLimit } from '../../../lib/rateLimit';
import {
  FAN_TOPIC_ORDER,
  commentZone,
  decodeComment,
  decodePostBody,
  encodePostBody,
  isYoutubeShort,
  normalizeFanTopic,
  noticeZone,
  parseRoom,
  roomIdOf,
  stripYoutubeUrl,
  youtubeId,
  youtubeUrlInText,
  type FanTopic,
  type PostMedia
} from '../../../hangang/lib/fanroom';

/**
 * /api/hangang/fanroom — 💬 팬심방 (실DB hangang_fan_posts)
 *
 *  GET ?rooms=1 : 방 목록 요약. 글·공감을 방(zone)별로 묶어 글 수·공감 수·유입(방장 제외 참여자)·
 *                 방장·최근 글·부스트 남은 시간을 돌려준다. (누구나)
 *  GET ?room=KR-KPOP : 그 방의 글 목록 + 글마다 댓글·사진·영상·방장 여부. Authorization이 있으면 liked·mine.
 *  POST { room | country+topic, topic, body, image?, video?, short? } — Bearer 토큰 필수.
 *      남용 방지: 같은 uid 5초 쿨타임·하루 10건. 본문 500자 이하, 사진·영상은 선택(본문 없이도 가능).
 *  DELETE ?id=123 : 내가 쓴 글만 지운다.
 *
 *  · 스키마 변경 없음 — 방은 `zone`(옛 권역 칸)에 방 열쇠를 담는다.
 *  · 사진/영상은 본문 끝 표식 한 줄(⟦M⟧{json})로 붙고, 공개 API가 풀어서 준다. 옛 글은 그대로 읽힌다.
 *  · 댓글은 hidden=true 행, zone='C:<방 열쇠>', body='<글 id>|<내용>' — 목록·집계와 섞이지 않는다.
 *  · 방 소개/공지도 hidden 행(zone='N:<방 열쇠>'). 부스트는 기존 BOOST 표식 행 그대로.
 *  · 유입 = 방장을 뺀, 그 방에 글을 남기거나 공감한 사람 수(중복 없음).
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** 연속 저장 방지 — 5초. (예전 60초는 사진 한 장 올리고 바로 다음 글을 못 쓰게 했다) */
const COOLDOWN_MS = 5_000;
const DAILY_CAP = 10;
const BODY_MAX = 500;
const TOPICS = new Set<string>(FAN_TOPIC_ORDER);
const BOOST_WINDOW_MS = 24 * 60 * 60 * 1000;
const COMMENTS_PER_POST = 100;

interface FanRow {
  id: number;
  uid: string | null;
  pi_username: string | null;
  zone: string | null;
  topic: string | null;
  body: string | null;
  likes: number | null;
  liked_uids: unknown;
  hidden?: boolean | null;
  created_at: string | null;
}

export interface PublicComment {
  id: number;
  body: string;
  username: string;
  mine: boolean;
  isHost: boolean;
  createdAt: string | null;
}

function likedUids(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === 'string').slice(0, 5000);
}

/** 사진 주소는 우리가 발급한 것만 받는다(Supabase 공개 버킷 또는 자체 미디어 라우트). */
function allowedImage(raw: string): string {
  if (!raw || raw.length > 600) return '';
  const base = supabaseUrl();
  if (base && raw.startsWith(`${base}/storage/v1/object/public/hangang-fan/`)) return raw;
  if (/^\/api\/hangang\/fanroom\/media\?id=\d{1,12}$/.test(raw)) return raw;
  return '';
}

function publicRow(r: FanRow, viewerUid: string, hostUid: string, comments: PublicComment[]) {
  const ref = parseRoom(r.zone, r.topic ?? undefined);
  const { text, media } = decodePostBody(r.body);
  return {
    id: r.id,
    room: ref.key,
    country: ref.country,
    topic: ref.topic,
    body: text,
    media,
    likes: Number(r.likes ?? 0) || 0,
    username: r.pi_username || '',
    mine: Boolean(viewerUid) && r.uid === viewerUid,
    liked: Boolean(viewerUid) && likedUids(r.liked_uids).includes(viewerUid),
    isHost: Boolean(hostUid) && r.uid === hostUid,
    commentCount: comments.length,
    comments,
    createdAt: r.created_at
  };
}

/** 댓글 행 → 글 id별 묶음. */
function groupComments(rows: FanRow[], viewerUid: string, hostUid: string) {
  const map = new Map<number, PublicComment[]>();
  for (const row of rows) {
    const parsed = decodeComment(row.body);
    if (!parsed || !parsed.text.trim()) continue;
    const list = map.get(parsed.postId) ?? [];
    if (list.length >= COMMENTS_PER_POST) continue;
    list.push({
      id: row.id,
      body: parsed.text,
      username: row.pi_username || '',
      mine: Boolean(viewerUid) && row.uid === viewerUid,
      isHost: Boolean(hostUid) && row.uid === hostUid,
      createdAt: row.created_at
    });
    map.set(parsed.postId, list);
  }
  return map;
}

interface RoomSummary {
  key: string;
  country: string;
  topic: FanTopic;
  posts: number;
  likes: number;
  inflow: number;
  host: string;
  hostMine: boolean;
  lastAt: string | null;
  boostUntil: string | null;
}

/** 방(zone)별로 글·공감·참여자를 묶는다. */
function summarize(rows: FanRow[], boosts: FanRow[], viewerUid: string): RoomSummary[] {
  const map = new Map<string, RoomSummary>();
  const participants = new Map<string, Set<string>>();
  const hostUid = new Map<string, { uid: string; at: number; name: string }>();

  for (const r of rows) {
    const ref = parseRoom(r.zone, r.topic ?? undefined);
    const row = map.get(ref.key);
    const at = r.created_at ? Date.parse(r.created_at) : 0;
    const likes = Number(r.likes ?? 0) || 0;
    if (row) {
      row.posts += 1;
      row.likes += likes;
      if (!row.lastAt || (r.created_at && Date.parse(row.lastAt) < at)) row.lastAt = r.created_at;
    } else {
      map.set(ref.key, {
        key: ref.key,
        country: ref.country,
        topic: ref.topic,
        posts: 1,
        likes,
        inflow: 0,
        host: '',
        hostMine: false,
        lastAt: r.created_at,
        boostUntil: null
      });
    }
    const set = participants.get(ref.key) ?? new Set<string>();
    if (r.uid) set.add(r.uid);
    likedUids(r.liked_uids).forEach(u => set.add(u));
    participants.set(ref.key, set);

    const host = hostUid.get(ref.key);
    if (r.uid && (!host || at < host.at)) {
      hostUid.set(ref.key, { uid: r.uid, at, name: r.pi_username || '' });
    }
  }

  const now = Date.now();
  for (const boost of boosts) {
    const ref = parseRoom(boost.zone, boost.topic ?? undefined);
    const until = boost.created_at ? Date.parse(boost.created_at) + BOOST_WINDOW_MS : 0;
    if (until <= now) continue;
    const row = map.get(ref.key);
    const iso = new Date(until).toISOString();
    if (row) {
      if (!row.boostUntil || Date.parse(row.boostUntil) < until) row.boostUntil = iso;
    } else {
      map.set(ref.key, {
        key: ref.key,
        country: ref.country,
        topic: ref.topic,
        posts: 0,
        likes: 0,
        inflow: 0,
        host: '',
        hostMine: false,
        lastAt: null,
        boostUntil: iso
      });
    }
  }

  for (const [key, row] of map) {
    const host = hostUid.get(key);
    if (host) {
      row.host = host.name;
      row.hostMine = Boolean(viewerUid) && host.uid === viewerUid;
    }
    const set = participants.get(key);
    if (set) {
      /* 유입은 '방장을 뺀 참여자 수' — 보는 사람과 무관하게 같은 값이어야 한다. */
      row.inflow = Math.max(0, set.size - (host ? 1 : 0));
    }
  }

  return [...map.values()];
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

  if (!supabaseConfigured()) return json({ ok: true, db: 'unconfigured', rooms: [], posts: [] });

  const url = new URL(req.url);
  const roomParam = url.searchParams.get('room');
  const roomsOnly = url.searchParams.get('rooms') === '1';

  const base = 'select=id,uid,pi_username,zone,topic,body,likes,liked_uids,created_at&hidden=eq.false';

  if (roomsOnly) {
    const [rows, boosts] = await Promise.all([
      sbSelect<FanRow>('hangang_fan_posts', `${base}&order=created_at.desc&limit=1000`),
      sbSelect<FanRow>(
        'hangang_fan_posts',
        `select=id,uid,zone,topic,created_at&hidden=eq.true&body=like.${encodeURIComponent(
          'BOOST%'
        )}&created_at=gte.${encodeURIComponent(new Date(Date.now() - BOOST_WINDOW_MS).toISOString())}&limit=1000`
      )
    ]);
    if (!rows.ok) {
      return json({ ok: true, db: isMissingTable(rows.status, rows.error) ? 'not_ready' : 'error', rooms: [], posts: [] });
    }
    return json({
      ok: true,
      db: 'ready',
      rooms: summarize(rows.data ?? [], boosts.ok ? boosts.data ?? [] : [], viewerUid)
    });
  }

  const ref = parseRoom(roomParam, url.searchParams.get('topic') ?? undefined);
  const rows = await sbSelect<FanRow>(
    'hangang_fan_posts',
    `${base}&zone=eq.${encodeURIComponent(ref.key)}&order=created_at.desc&limit=100`
  );
  if (!rows.ok) {
    return json({
      ok: true,
      db: isMissingTable(rows.status, rows.error) ? 'not_ready' : 'error',
      room: ref.key,
      posts: []
    });
  }

  /* 방장 = 그 방의 첫 글을 남긴 사람 (방 목록의 요약과 같은 기준) */
  const first = (rows.data ?? []).reduce<FanRow | null>((old, row) => {
    if (!row.uid) return old;
    if (!old) return row;
    return (row.created_at ?? '') < (old.created_at ?? '') ? row : old;
  }, null);
  const hostUid = first?.uid ?? '';
  const hostName = first?.pi_username ?? '';

  const [commentRows, noticeRows, boostRows] = await Promise.all([
    sbSelect<FanRow>(
      'hangang_fan_posts',
      `select=id,uid,pi_username,body,created_at&hidden=eq.true&zone=eq.${encodeURIComponent(
        commentZone(ref.key)
      )}&order=created_at.asc&limit=1000`
    ),
    sbSelect<FanRow>(
      'hangang_fan_posts',
      `select=id,uid,pi_username,body,created_at&hidden=eq.true&zone=eq.${encodeURIComponent(
        noticeZone(ref.key)
      )}&order=created_at.desc&limit=1`
    ),
    sbSelect<FanRow>(
      'hangang_fan_posts',
      `select=id,uid,zone,topic,created_at&hidden=eq.true&body=like.${encodeURIComponent(
        'BOOST%'
      )}&zone=eq.${encodeURIComponent(ref.key)}&created_at=gte.${encodeURIComponent(
        new Date(Date.now() - BOOST_WINDOW_MS).toISOString()
      )}&limit=1`
    )
  ]);

  const comments = groupComments(commentRows.ok ? commentRows.data ?? [] : [], viewerUid, hostUid);
  const posts = (rows.data ?? []).map(r => publicRow(r, viewerUid, hostUid, comments.get(r.id) ?? []));

  const noticeRow = noticeRows.ok ? (noticeRows.data ?? [])[0] : undefined;
  const noticeBody = (noticeRow?.body ?? '').replace(/^ANN\|/, '').trim();

  const participants = new Set<string>();
  for (const r of rows.data ?? []) {
    if (r.uid) participants.add(r.uid);
    likedUids(r.liked_uids).forEach(u => participants.add(u));
  }

  return json({
    ok: true,
    db: 'ready',
    room: ref.key,
    country: ref.country,
    topic: ref.topic,
    host: { username: hostName, mine: Boolean(viewerUid) && hostUid === viewerUid },
    inflow: Math.max(0, participants.size - (hostUid ? 1 : 0)),
    notice: noticeBody,
    boosted: Boolean(boostRows.ok && Array.isArray(boostRows.data) && boostRows.data.length > 0),
    count: posts.length,
    posts
  });
}

export async function POST(req: Request) {
  const token = bearerToken(req);
  if (!token) return json({ ok: false, error: 'unauthorized' }, 401);

  const verified = await verifyPiAccessToken(token);
  if (!verified.ok) return json({ ok: false, error: 'unauthorized', detail: verified.error }, verified.status);
  const { uid, username } = verified.user;

  const input = await readJson(req);
  const country = cleanText(input.country, 8).toUpperCase();
  const topicRaw = cleanText(input.topic, 16).toLowerCase();
  const rawBody = cleanText(input.body, BODY_MAX);

  const topic = normalizeFanTopic(topicRaw);
  if (!TOPICS.has(topic)) return json({ ok: false, error: 'topic_invalid' }, 400);

  const ref = parseRoom(cleanText(input.room, 16) || roomIdOf(country, topic), topic);

  /* 유튜브 — 입력칸에 넣은 주소를 우선하고, 없으면 본문에 섞인 주소를 자동 감지한다. */
  const videoField = cleanText(input.video, 300);
  let video = videoField ? youtubeId(videoField) : null;
  let videoShort = videoField ? isYoutubeShort(videoField) : false;
  let text = rawBody;
  if (!video) {
    const found = youtubeUrlInText(rawBody);
    if (found) {
      video = youtubeId(found);
      videoShort = isYoutubeShort(found);
      if (video) text = stripYoutubeUrl(rawBody, found);
    }
  }
  if (videoField && !video) return json({ ok: false, error: 'video_invalid' }, 400);

  const img = allowedImage(cleanText(input.image, 600));
  if (!img && cleanText(input.image, 600)) return json({ ok: false, error: 'image_invalid' }, 400);

  if (!text.trim() && !img && !video) return json({ ok: false, error: 'body_required' }, 400);

  const media: PostMedia | null = img || video ? { img: img || undefined, video: video || undefined, short: videoShort || undefined } : null;
  const stored = encodePostBody(text, media);

  if (!supabaseConfigured()) return json({ ok: false, error: 'db_unconfigured' }, 503);

  /* 쿨타임·하루 상한은 '보이는 글'만 센다 — 부스트·댓글·사진 폴백 행(hidden)은 세지 않는다. */
  const recent = await sbSelect<{ id: number }>(
    'hangang_fan_posts',
    `select=id&uid=eq.${encodeURIComponent(uid)}&hidden=eq.false&created_at=gte.${encodeURIComponent(
      new Date(Date.now() - COOLDOWN_MS).toISOString()
    )}&limit=1`
  );
  if (!recent.ok) {
    return json({ ok: false, error: isMissingTable(recent.status, recent.error) ? 'db_not_ready' : 'read_failed' }, 503);
  }
  if ((recent.data ?? []).length > 0) {
    return json({ ok: false, error: 'cooldown', retry: Math.ceil(COOLDOWN_MS / 1000) }, 429);
  }

  const today = await sbSelect<{ id: number }>(
    'hangang_fan_posts',
    `select=id&uid=eq.${encodeURIComponent(uid)}&hidden=eq.false&created_at=gte.${encodeURIComponent(
      new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00+09:00').toISOString()
    )}&limit=${DAILY_CAP + 1}`
  );
  if (today.ok && (today.data ?? []).length >= DAILY_CAP) return json({ ok: false, error: 'daily_limit' }, 429);

  /* 이 방의 첫 글을 쓴 사람이 곧 방장 — 응답의 방장 배지를 정확히 달기 위해 먼저 확인한다. */
  const first = await sbSelect<FanRow>(
    'hangang_fan_posts',
    `select=id,uid,created_at&hidden=eq.false&zone=eq.${encodeURIComponent(ref.key)}&order=created_at.asc&limit=1`
  );
  const hostUid = (first.ok ? (first.data ?? [])[0]?.uid : '') || uid;

  const inserted = await sbFetch<FanRow[]>('hangang_fan_posts', {
    method: 'POST',
    body: { uid, pi_username: username, zone: ref.key, topic: ref.topic, body: stored, likes: 0, liked_uids: [] },
    prefer: 'return=representation'
  });

  if (!inserted.ok) {
    return json(
      { ok: false, error: isMissingTable(inserted.status, inserted.error) ? 'db_not_ready' : 'submit_failed', detail: inserted.error },
      503
    );
  }

  const row = Array.isArray(inserted.data) ? inserted.data[0] : null;
  if (!row) return json({ ok: false, error: 'submit_failed' }, 503);

  return json({ ok: true, recorded: true, post: publicRow(row, uid, hostUid, []) });
}

export async function DELETE(req: Request) {
  const token = bearerToken(req);
  if (!token) return json({ ok: false, error: 'unauthorized' }, 401);
  const verified = await verifyPiAccessToken(token);
  if (!verified.ok) return json({ ok: false, error: 'unauthorized', detail: verified.error }, verified.status);
  const { uid } = verified.user;

  const id = Number.parseInt(new URL(req.url).searchParams.get('id') ?? '', 10);
  if (!Number.isInteger(id) || id <= 0) return json({ ok: false, error: 'id_invalid' }, 400);
  if (!supabaseConfigured()) return json({ ok: false, error: 'db_unconfigured' }, 503);

  const rows = await sbSelect<FanRow>('hangang_fan_posts', `select=id,uid,hidden&id=eq.${id}&limit=1`);
  if (!rows.ok) {
    return json({ ok: false, error: isMissingTable(rows.status, rows.error) ? 'db_not_ready' : 'read_failed' }, 503);
  }
  const row = (rows.data ?? [])[0];
  if (!row) return json({ ok: false, error: 'not_found' }, 404);
  if (row.hidden) return json({ ok: false, error: 'not_found' }, 404);
  if (row.uid !== uid) return json({ ok: false, error: 'forbidden' }, 403);

  const deleted = await sbDelete<FanRow>('hangang_fan_posts', `id=eq.${id}`);
  if (!deleted.ok) return json({ ok: false, error: 'delete_failed', detail: deleted.error }, 503);
  return json({ ok: true, id });
}
