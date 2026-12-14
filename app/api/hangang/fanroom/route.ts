import { bearerToken, readJson, verifyPiAccessToken } from '../../../lib/piServerAuth';
import { sbDelete, sbFetch, sbSelect, supabaseConfigured, supabaseUrl } from '../../../lib/supabaseAdmin';
import { cleanText, clientIp, isMissingTable, json } from '../../../lib/hangangServer';
import { rateLimit } from '../../../lib/rateLimit';
import {
  FAN_TOPIC_ORDER,
  ROOM_POSTS_PAGE,
  ROOM_ROWS_LIMIT,
  commentZone,
  decodeComment,
  decodePostBody,
  decodeRoomMeta,
  encodePostBody,
  isYoutubeShort,
  normalizeFanTopic,
  noticeZone,
  parseRoom,
  roomIdOf,
  roomMetaZone,
  stripYoutubeUrl,
  youtubeId,
  youtubeUrlInText,
  type PostMedia
} from '../../../hangang/lib/fanroom';
import { summarizeRooms, type FanRow, type MetaEntry } from '../../../hangang/lib/fanroomSummary';
import { FANROOM_ACCESS, roomMetaView } from '../../../hangang/lib/fanroomAccess';
import {
  filterRoomRows,
  ledgerStateOf,
  roomAccessFor,
  roomRowFilterParam
} from '../../../lib/hangangFanroomServer';

/**
 * /api/hangang/fanroom — 💬 팬심방 (실DB hangang_fan_posts)
 *
 *  GET ?rooms=1 : 방 목록 요약. 글·공감을 방(zone)별로 묶어 글 수·공감 수·유입(방장 제외 참여자)·
 *                 방장·최근 글·부스트 남은 시간·커스텀 방 이름을 돌려준다. (누구나)
 *  GET ?room=KR-KPOP : 그 방의 글 목록 + 글마다 댓글·사진·영상·방장 여부·내 권한(access).
 *                 Authorization이 있으면 liked·mine·내 권한이 채워진다.
 *  POST { room | country+topic, topic, body, image?, video?, short? } — Bearer 토큰 필수.
 *      남용 방지: 같은 uid 5초 쿨타임·하루 10건. 본문 500자 이하, 사진·영상은 선택(본문 없이도 가능).
 *      프리미엄 방(개설자가 연 유료 방)은 입장권·등급·방장만 쓸 수 있다(403 entry_required).
 *  DELETE ?id=123 : 내가 쓴 글만 지운다. (방장의 남의 글 정리는 /moderate)
 *
 *  · 스키마 변경 없음 — 방은 `zone`(옛 권역 칸)에 방 열쇠를 담는다.
 *  · 사진/영상은 본문 끝 표식 한 줄(⟦M⟧{json})로 붙고, 공개 API가 풀어서 준다. 옛 글은 그대로 읽힌다.
 *  · 댓글은 hidden=true 행, zone='C:<방 열쇠>', body='<글 id>|<내용>' — 목록·집계와 섞이지 않는다.
 *  · 방 소개/공지도 hidden 행(zone='N:<방 열쇠>'). 부스트는 기존 BOOST 표식 행 그대로.
 *  · 커스텀 방 정보는 hidden 행(zone='R:<방 열쇠>', body='ROOM|{json}') — 개설자·이름·프리미엄 기한.
 *  · 유입 = 방장을 뺀, 그 방에 글을 남기거나 공감한 사람 수(중복 없음).
 *
 *  ★ 글 수 일치(2026-12-15) — 목록 요약과 방 안 조회가 **같은 방 판정**(`roomRowFilter` 로 DB 를 고르고
 *    `rowInRoom` 으로 한 번 더 거름)과 **같은 상한**(ROOM_ROWS_LIMIT)을 쓴다. 그래서 방 카드의 글 수와
 *    방 안의 글 수가 어긋나지 않는다. 방 안은 최근 ROOM_POSTS_PAGE(100)개만 그리지만 `count` 는 전체다.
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

type RoomRow = FanRow;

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

function publicRow(r: RoomRow, viewerUid: string, hostUid: string, comments: PublicComment[]) {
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
function groupComments(rows: RoomRow[], viewerUid: string, hostUid: string) {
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

/** 방 정보 행(R:) → 방 열쇠별 방 정보. 목록·방 안이 같은 이름을 보여 준다. */
function metaEntries(rows: { zone: string | null; body: string | null }[]): MetaEntry[] {
  const out: MetaEntry[] = [];
  for (const row of rows) {
    const zone = row.zone ?? '';
    if (!zone.startsWith('R:')) continue;
    const key = zone.slice(2);
    const meta = decodeRoomMeta(row.body);
    if (meta) out.push({ key, meta });
  }
  return out;
}

export async function GET(req: Request) {
  const limited = rateLimit(`hangangfan:get:${clientIp(req)}`, 120, 60_000);
  if (!limited.ok) return json({ ok: false, error: 'too_many_requests', retry: limited.retryAfterSeconds }, 429);

  let viewerUid = '';
  let viewerName = '';
  const token = bearerToken(req);
  if (token) {
    const verified = await verifyPiAccessToken(token);
    if (verified.ok) {
      viewerUid = verified.user.uid;
      viewerName = verified.user.username;
    }
  }

  if (!supabaseConfigured()) return json({ ok: true, db: 'unconfigured', rooms: [], posts: [] });

  const url = new URL(req.url);
  const roomParam = url.searchParams.get('room');
  const roomsOnly = url.searchParams.get('rooms') === '1';

  /* 요약에는 본문이 필요 없다 — 사진 폴백 본문까지 실려 오지 않게 칸을 줄여 읽는다. */
  const base = 'select=id,uid,pi_username,zone,topic,likes,liked_uids,created_at&hidden=eq.false';
  /* 방 안 글 목록은 본문이 필요하다 — 글자·사진·영상 표식이 본문 안에 있다. */
  const roomBase = 'select=id,uid,pi_username,zone,topic,body,likes,liked_uids,created_at&hidden=eq.false';

  if (roomsOnly) {
    const [rows, boosts, metaRows] = await Promise.all([
      sbSelect<FanRow>('hangang_fan_posts', `${base}&order=created_at.desc&limit=${ROOM_ROWS_LIMIT}`),
      sbSelect<FanRow>(
        'hangang_fan_posts',
        `select=id,uid,zone,topic,created_at&hidden=eq.true&body=like.${encodeURIComponent(
          'BOOST%'
        )}&created_at=gte.${encodeURIComponent(new Date(Date.now() - BOOST_WINDOW_MS).toISOString())}&limit=${ROOM_ROWS_LIMIT}`
      ),
      sbSelect<{ zone: string | null; body: string | null }>(
        'hangang_fan_posts',
        `select=id,zone,body&hidden=eq.true&zone=like.${encodeURIComponent('R:%')}&order=created_at.desc&limit=500`
      )
    ]);
    if (!rows.ok) {
      return json({ ok: true, db: isMissingTable(rows.status, rows.error) ? 'not_ready' : 'error', rooms: [] });
    }
    return json({
      ok: true,
      db: 'ready',
      rooms: summarizeRooms(
        rows.data ?? [],
        boosts.ok ? boosts.data ?? [] : [],
        viewerUid,
        metaRows.ok ? metaEntries(metaRows.data ?? []) : []
      )
    });
  }

  const ref = parseRoom(roomParam, url.searchParams.get('topic') ?? undefined);

  const [rowsRes, metaRows] = await Promise.all([
    sbSelect<RoomRow>(
      'hangang_fan_posts',
      `${roomBase}&${roomRowFilterParam(ref)}&order=created_at.desc&limit=${ROOM_ROWS_LIMIT}`
    ),
    sbSelect<{ zone: string | null; body: string | null }>(
      'hangang_fan_posts',
      `select=id,zone,body&hidden=eq.true&zone=eq.${encodeURIComponent(roomMetaZone(ref.key))}&order=created_at.desc&limit=1`
    )
  ]);
  /*
   * 안전장치 — DB 가 방 조건(`or=...`)을 거부하면(PostgREST 문법 차이 등) 보이는 글을 통째로 읽어
   * 아래 공통 판정(`filterRoomRows`)으로 거른다. 목록 요약과 같은 상한·같은 규칙이라 글 수는 그대로 맞는다.
   */
  const fallbackNeeded = !rowsRes.ok && !isMissingTable(rowsRes.status, rowsRes.error);
  const safeRows = fallbackNeeded
    ? await sbSelect<RoomRow>('hangang_fan_posts', `${roomBase}&order=created_at.desc&limit=${ROOM_ROWS_LIMIT}`)
    : rowsRes;
  if (!safeRows.ok) {
    return json({
      ok: true,
      db: isMissingTable(safeRows.status, safeRows.error) ? 'not_ready' : 'error',
      room: ref.key,
      posts: []
    });
  }

  /* DB 가 넉넉하게 고른 행을 요약과 같은 규칙으로 한 번 더 거른다 — 두 화면의 글 수가 같은 근거. */
  const rows = filterRoomRows(ref, safeRows.data ?? []);
  const meta = decodeRoomMeta((metaRows.ok ? metaRows.data ?? [] : [])[0]?.body);
  const metaView = roomMetaView(meta);

  const [commentRows, noticeRows, boostRows, access, ledger] = await Promise.all([
    sbSelect<RoomRow>(
      'hangang_fan_posts',
      `select=id,uid,pi_username,body,created_at&hidden=eq.true&zone=eq.${encodeURIComponent(
        commentZone(ref.key)
      )}&order=created_at.asc&limit=1000`
    ),
    sbSelect<RoomRow>(
      'hangang_fan_posts',
      `select=id,uid,pi_username,body,created_at&hidden=eq.true&zone=eq.${encodeURIComponent(
        noticeZone(ref.key)
      )}&order=created_at.desc&limit=1`
    ),
    sbSelect<RoomRow>(
      'hangang_fan_posts',
      `select=id,uid,zone,topic,created_at&hidden=eq.true&body=like.${encodeURIComponent(
        'BOOST%'
      )}&zone=eq.${encodeURIComponent(ref.key)}&created_at=gte.${encodeURIComponent(
        new Date(Date.now() - BOOST_WINDOW_MS).toISOString()
      )}&limit=1`
    ),
    roomAccessFor(ref, { uid: viewerUid, username: viewerName }),
    roomMetaView(meta).premium ? ledgerStateOf() : Promise.resolve(null)
  ]);

  const hostUid = access.host.uid;
  const comments = groupComments(commentRows.ok ? commentRows.data ?? [] : [], viewerUid, hostUid);
  const posts = rows.slice(0, ROOM_POSTS_PAGE).map(r => publicRow(r, viewerUid, hostUid, comments.get(r.id) ?? []));

  const noticeRow = noticeRows.ok ? (noticeRows.data ?? [])[0] : undefined;
  const noticeBody = (noticeRow?.body ?? '').replace(/^ANN\|/, '').trim();

  const participants = new Set<string>();
  for (const r of rows) {
    if (r.uid) participants.add(r.uid);
    likedUids(r.liked_uids).forEach(u => participants.add(u));
  }

  return json({
    ok: true,
    db: 'ready',
    room: ref.key,
    country: ref.country,
    topic: ref.topic,
    custom: ref.custom,
    name: metaView.name,
    premium: metaView.premium,
    premiumUntil: metaView.until,
    host: { username: access.host.name, mine: access.isHost },
    inflow: Math.max(0, participants.size - (hostUid ? 1 : 0)),
    notice: noticeBody,
    boosted: Boolean(boostRows.ok && Array.isArray(boostRows.data) && boostRows.data.length > 0),
    /* 방 안의 전체 글 수(목록 카드의 posts 와 같은 값). posts 는 최근 ROOM_POSTS_PAGE 개 */
    count: rows.length,
    page: ROOM_POSTS_PAGE,
    posts,
    access: {
      signedIn: Boolean(viewerUid),
      isHost: access.isHost,
      canWrite: access.decision.canWrite,
      reason: access.decision.reason,
      freePaths: access.decision.freePaths,
      signals: access.signals,
      paidLevel: access.paid.level,
      paidUntil: access.paid.expiresAt,
      prices: {
        entry: { pi: FANROOM_ACCESS.entryPi, days: FANROOM_ACCESS.entryDays },
        open: { pi: FANROOM_ACCESS.openPi, days: FANROOM_ACCESS.openDays }
      },
      freeRule: {
        mapaeLevel: FANROOM_ACCESS.freeMapaeLevel,
        beomTotal: FANROOM_ACCESS.freeBeomTotal,
        passGrants: FANROOM_ACCESS.passGrantsFree
      },
      ledger
    }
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
  const ref = parseRoom(cleanText(input.room, 32) || roomIdOf(country, topic), topic);
  /* 7개 주제(옛 키 포함) 또는 개설된 커스텀 방만 받는다. */
  if (!ref.custom && !TOPICS.has(ref.topic as string)) {
    return json({ ok: false, error: 'topic_invalid' }, 400);
  }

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

  /* 프리미엄 방이면 쓰기 전에 서버가 권한을 판정한다(화면 밖에서도 막힌다). */
  const access = await roomAccessFor(ref, { uid, username });
  /* 커스텀 방은 개설(방 정보)이 있어야 존재한다 — 글만 남겨 방을 만들 수 없다. */
  if (ref.custom && !access.meta) return json({ ok: false, error: 'room_not_found', room: ref.key }, 404);
  if (!access.decision.canWrite) {
    return json(
      {
        ok: false,
        error: 'entry_required',
        room: ref.key,
        premium: true,
        reason: access.decision.reason,
        freePaths: access.decision.freePaths,
        prices: { entry: { pi: FANROOM_ACCESS.entryPi, days: FANROOM_ACCESS.entryDays } },
        freeRule: {
          mapaeLevel: FANROOM_ACCESS.freeMapaeLevel,
          beomTotal: FANROOM_ACCESS.freeBeomTotal,
          passGrants: FANROOM_ACCESS.passGrantsFree
        }
      },
      403
    );
  }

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

  /* 이 방의 첫 글을 쓴 사람이 곧 방장(방 정보가 있으면 개설자) — 응답 배지를 정확히 달기 위해 먼저 확인한다. */
  const hostUid = access.host.uid || uid;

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

  const rows = await sbSelect<RoomRow>('hangang_fan_posts', `select=id,uid,hidden&id=eq.${id}&limit=1`);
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
