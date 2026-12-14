/* ------------------------------------------------------------------
 * Hangang — 💬 팬방 요약 (목록 화면의 방 카드)
 *
 *  · 라우트에서 떼어 둔 **순수 함수**다. DB·네트워크 없이 규칙만 테스트한다
 *    (tests/fanroom_access_test.js — 목록의 글 수 = 방 안의 글 수).
 *  · 방 하나의 글 수·공감·유입·방장·최근 글·부스트 남은 시간을 만든다.
 *  · 방에 속하는지는 `roomKeyOf`(fanroom.ts) 하나로만 판정한다 — 방 안 조회도 같은 함수를 쓴다.
 *  · 방장 = 그 방의 첫 글을 쓴 사람, 단 방 정보(커스텀 방 개설자)가 있으면 개설자가 방장이다.
 * ------------------------------------------------------------------ */

import { isReservedZone, parseRoom, roomKeyOf, type RoomMeta, type RoomTopic, isPremiumRoom } from './fanroom';

export interface FanRow {
  id: number;
  uid: string | null;
  pi_username: string | null;
  zone: string | null;
  topic: string | null;
  /* 목록 요약은 본문을 읽지 않는다(사진 올백 본문까지 실려 오지 않게) — 있으면 같이 본다. */
  body?: string | null;
  likes: number | null;
  liked_uids: unknown;
  hidden?: boolean | null;
  created_at: string | null;
}

export interface RoomSummary {
  key: string;
  country: string;
  topic: RoomTopic;
  posts: number;
  likes: number;
  inflow: number;
  host: string;
  hostMine: boolean;
  lastAt: string | null;
  boostUntil: string | null;
  /** 방 정보(커스텀 방·프리미엄 방) — 없으면 빈 값 */
  name: string;
  custom: boolean;
  premium: boolean;
  until: string | null;
}

export function likedUidsOf(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === 'string').slice(0, 5000);
}

export interface MetaEntry {
  key: string;
  meta: RoomMeta;
}

const BOOST_WINDOW_MS = 24 * 60 * 60 * 1000;

/** 방(zone)별로 글·공감·참여자를 묶는다. 방 정보(meta)가 있으면 이름·개설자·프리미엄을 붙인다. */
export function summarizeRooms(
  rows: FanRow[],
  boosts: FanRow[],
  viewerUid: string,
  metas: MetaEntry[] = [],
  now = Date.now()
): RoomSummary[] {
  const map = new Map<string, RoomSummary>();
  const participants = new Map<string, Set<string>>();
  const hostUid = new Map<string, { uid: string; at: number; name: string }>();

  const metaOf = new Map(metas.map(m => [m.key, m.meta]));

  const blank = (key: string, ref: ReturnType<typeof parseRoom>): RoomSummary => ({
    key,
    country: ref.country,
    topic: ref.topic,
    posts: 0,
    likes: 0,
    inflow: 0,
    host: '',
    hostMine: false,
    lastAt: null,
    boostUntil: null,
    name: '',
    custom: ref.custom,
    premium: false,
    until: null
  });

  for (const r of rows) {
    /* 댓글·공지·방 정보·사진 행은 방 글이 아니다 — 구역이 달라 집계에 섮이지 않는다. */
    if (isReservedZone(r.zone)) continue;
    /* 방 판정은 이 한 곳 — 방 안 조회(rowInRoom)와 같은 함수다. */
    const key = roomKeyOf(r);
    const ref = parseRoom(r.zone, r.topic ?? undefined);
    const at = r.created_at ? Date.parse(r.created_at) : 0;
    const likes = Number(r.likes ?? 0) || 0;
    const row = map.get(key);
    if (row) {
      row.posts += 1;
      row.likes += likes;
      if (!row.lastAt || (r.created_at && Date.parse(row.lastAt) < at)) row.lastAt = r.created_at;
    } else {
      const fresh = blank(key, ref);
      fresh.posts = 1;
      fresh.likes = likes;
      fresh.lastAt = r.created_at;
      map.set(key, fresh);
    }
    const set = participants.get(key) ?? new Set<string>();
    if (r.uid) set.add(r.uid);
    likedUidsOf(r.liked_uids).forEach(u => set.add(u));
    participants.set(key, set);

    const host = hostUid.get(key);
    if (r.uid && (!host || at < host.at)) {
      hostUid.set(key, { uid: r.uid, at, name: r.pi_username || '' });
    }
  }

  for (const boost of boosts) {
    if (isReservedZone(boost.zone)) continue;
    const key = roomKeyOf(boost);
    const ref = parseRoom(boost.zone, boost.topic ?? undefined);
    const until = boost.created_at ? Date.parse(boost.created_at) + BOOST_WINDOW_MS : 0;
    if (until <= now) continue;
    const row = map.get(key);
    const iso = new Date(until).toISOString();
    if (row) {
      if (!row.boostUntil || Date.parse(row.boostUntil) < until) row.boostUntil = iso;
    } else {
      const fresh = blank(key, ref);
      fresh.boostUntil = iso;
      map.set(key, fresh);
    }
  }

  /* 커스텀 방은 첫 글이 없어도 목록에 있어야 한다 — 방 정보 행으로 카드를 만든다. */
  for (const [key, meta] of metaOf) {
    if (map.has(key)) continue;
    const fresh = blank(key, parseRoom(key));
    fresh.premium = isPremiumRoom(meta, now);
    fresh.until = meta.until;
    fresh.name = meta.name;
    fresh.host = meta.hostName;
    fresh.hostMine = Boolean(viewerUid) && meta.hostUid === viewerUid;
    map.set(key, fresh);
  }

  for (const [key, row] of map) {
    const meta = metaOf.get(key);
    if (meta) {
      row.name = meta.name;
      row.premium = isPremiumRoom(meta, now);
      row.until = meta.until;
      row.host = meta.hostName || row.host;
      row.hostMine = Boolean(viewerUid) && meta.hostUid === viewerUid;
    } else {
      const host = hostUid.get(key);
      if (host) {
        row.host = host.name;
        row.hostMine = Boolean(viewerUid) && host.uid === viewerUid;
      }
    }
    const set = participants.get(key);
    if (set) {
      /* 유입은 '방장을 뺀 참여자 수' — 보는 사람과 무관하게 같은 값이어야 한다. */
      const hostRemoved = meta ? 1 : hostUid.has(key) ? 1 : 0;
      row.inflow = Math.max(0, set.size - hostRemoved);
    }
  }

  return [...map.values()];
}
