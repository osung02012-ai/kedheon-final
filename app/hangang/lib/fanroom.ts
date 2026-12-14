/* ------------------------------------------------------------------
 * Hangang — 💬 팬심방 (Fan Rooms)
 *
 *  · 방 하나 = (국가 × 주제). 방 열쇠는 `국가-주제` (예: KR-KPOP, US-DRAMA).
 *    DB 스키마를 새로 만들지 않고 기존 `hangang_fan_posts.zone`(옛 권역 칸)에 방 열쇠를,
 *    `topic` 에 주제를 담는다. 옛 글(zone='ALL', topic=idol·kdh·concert…)은 아래
 *    normalize 함수가 지금 주제로 조용히 옮겨 읽는다.
 *  · 방은 따로 '등록'하지 않는다 — 첫 글을 남긴 사람이 그 방의 방장이 된다(무료).
 *    그래서 방 개설·참여에 서버 테이블도, 결제도 필요 없다.
 *  · 유입 = 방장을 뺀, 그 방에 글을 남기거나 공감한 사람 수. 글·공감은 이미 DB에 있어 그대로 센다.
 *  · 10-tuple order: KR EN CN JP ES VN FR PT RU ID
 * ------------------------------------------------------------------ */

import type { L10 } from './i18n';

/** 7대 주제 — 라우트가 이 키만 받는다. */
export type FanTopic = 'kpop' | 'beauty' | 'film' | 'drama' | 'food' | 'travel' | 'free';

export const FAN_TOPIC_ORDER: FanTopic[] = ['kpop', 'beauty', 'film', 'drama', 'food', 'travel', 'free'];

export const FAN_TOPIC_EMOJI: Record<FanTopic, string> = {
  kpop: '🎤',
  beauty: '✨',
  film: '🎬',
  drama: '📺',
  food: '🍜',
  travel: '✈️',
  free: '💬'
};

export const FAN_TOPICS: Record<FanTopic, L10> = {
  kpop: ['K-팝', 'K-pop', 'K-Pop', 'K-POP', 'K-pop', 'K-pop', 'K-pop', 'K-pop', 'K-pop', 'K-pop'],
  beauty: ['뷰티', 'Beauty', '美妆', 'ビューティー', 'Belleza', 'Làm đẹp', 'Beauté', 'Beleza', 'Красота', 'Kecantikan'],
  film: ['영화', 'Movies', '电影', '映画', 'Cine', 'Điện ảnh', 'Cinéma', 'Cinema', 'Кино', 'Film'],
  drama: ['드라마', 'Dramas', '电视剧', 'ドラマ', 'Series', 'Phim bộ', 'Séries', 'Séries', 'Сериалы', 'Drama'],
  food: ['푸드', 'Food', '美食', 'グルメ', 'Comida', 'Ẩm thực', 'Food', 'Comida', 'Еда', 'Kuliner'],
  travel: ['여행', 'Travel', '旅行', '旅行', 'Viajes', 'Du lịch', 'Voyage', 'Viagens', 'Путешествия', 'Perjalanan'],
  free: ['자유', 'Free talk', '自由聊', 'フリートーク', 'Libre', 'Tự do', 'Libre', 'Livre', 'Свободно', 'Bebas']
};

/** 국가별 커뮤니티방 — 글로벌 + 주요 6개국. (필요하면 이 배열에만 나라를 더한다) */
export type FanCountry = 'GLOBAL' | 'KR' | 'US' | 'JP' | 'CN' | 'PH' | 'VN';

export const FAN_COUNTRY_ORDER: FanCountry[] = ['GLOBAL', 'KR', 'US', 'JP', 'CN', 'PH', 'VN'];

export const FAN_COUNTRY_FLAG: Record<FanCountry, string> = {
  GLOBAL: '🌐', KR: '🇰🇷', US: '🇺🇸', JP: '🇯🇵', CN: '🇨🇳', PH: '🇵🇭', VN: '🇻🇳'
};

export const FAN_COUNTRIES: Record<FanCountry, L10> = {
  GLOBAL: ['글로벌', 'Global', '全球', 'グローバル', 'Global', 'Toàn cầu', 'Mondial', 'Global', 'Глобальный', 'Global'],
  KR: ['한국', 'Korea', '韩国', '韓国', 'Corea', 'Hàn Quốc', 'Corée', 'Coreia', 'Корея', 'Korea'],
  US: ['미국', 'USA', '美国', 'アメリカ', 'EE. UU.', 'Mỹ', 'États-Unis', 'EUA', 'США', 'AS'],
  JP: ['일본', 'Japan', '日本', '日本', 'Japón', 'Nhật Bản', 'Japon', 'Japão', 'Япония', 'Jepang'],
  CN: ['중국', 'China', '中国', '中国', 'China', 'Trung Quốc', 'Chine', 'China', 'Китай', 'Tiongkok'],
  PH: ['필리핀', 'Philippines', '菲律宾', 'フィリピン', 'Filipinas', 'Philippines', 'Philippines', 'Filipinas', 'Филиппины', 'Filipina'],
  VN: ['베트남', 'Vietnam', '越南', 'ベトナム', 'Vietnam', 'Việt Nam', 'Viêt Nam', 'Vietnã', 'Вьетнам', 'Vietnam']
};

/** 옛 topic 키 → 새 주제. (케데헌·아이돌·콘서트는 K-팝, 한글·문화·굿즈는 자유) */
const LEGACY_TOPIC: Record<string, FanTopic> = {
  idol: 'kpop',
  kdh: 'kpop',
  concert: 'kpop',
  culture: 'free',
  goods: 'free'
};

/** 커스텀 방의 주제 자리 — 주제 칩 7종에 들지 않는 방은 개설자가 이름을 정한다. */
export const CUSTOM_TOPIC = 'custom';
export type RoomTopic = FanTopic | typeof CUSTOM_TOPIC;

export function normalizeFanTopic(key: string | null | undefined): FanTopic {
  const k = (key ?? '').trim().toLowerCase();
  if ((FAN_TOPIC_ORDER as string[]).includes(k)) return k as FanTopic;
  return LEGACY_TOPIC[k] ?? 'free';
}

/** 주제 토큰이 아는 주제인가(지금 7종 + 옛 키). 아니면 커스텀 방의 방 주소다. */
export function knownTopicToken(token: string | null | undefined): boolean {
  const k = (token ?? '').trim().toLowerCase();
  if (!k) return false;
  return (FAN_TOPIC_ORDER as string[]).includes(k) || Boolean(LEGACY_TOPIC[k]);
}

/** 그 주제로 읽히는 topic 토큰 전부(지금 키 + 옛 키) — 방 행 필터가 쓴다. */
export function topicTokensOf(topic: FanTopic): string[] {
  const out: string[] = [topic];
  for (const [legacy, mapped] of Object.entries(LEGACY_TOPIC)) if (mapped === topic) out.push(legacy);
  return out;
}

/** 방 열쇠 — `KR-KPOP`. zone 칸 규약(32자)을 벗어나지 않는다. */
export function roomIdOf(country: string, topic: string): string {
  const c = normalizeFanCountry(country);
  const t = normalizeFanTopic(topic);
  return `${c}-${t.toUpperCase()}`;
}

export function normalizeFanCountry(value: string | null | undefined): FanCountry {
  const c = (value ?? '').trim().toUpperCase();
  return (FAN_COUNTRY_ORDER as string[]).includes(c) ? (c as FanCountry) : 'GLOBAL';
}

export interface RoomRef {
  key: string;
  country: FanCountry;
  /** 화면이 쓰는 주제 — 커스텀 방은 `custom` */
  topic: RoomTopic;
  /** 방 열쇠의 주제 토큰 그대로(커스텀 방 주소·옛 키 보존) */
  topicRaw: string;
  /** 커스텀(개설자가 이름을 정한) 방인가 */
  custom: boolean;
}

/** 방 열쇠 형식 — `국가-토큰`. 토큰은 주제(7종·옛 키) 또는 커스텀 방 주소(A-Z0-9). */
const ROOM_KEY_RE = /^([A-Z]{2,6})-([A-Z0-9]{1,10})$/;

/**
 * 방 열쇠를 국가·주제로 푼다. 옛 글(zone='ALL')은 글로벌 방으로 읽는다.
 *  · 아는 주제면 열쇠를 정규화한다(KR-IDOL → KR-KPOP) — 옛 글도 지금 방으로 모인다.
 *  · 모르는 토큰은 커스텀 방 주소로 보고 **열쇠를 그대로 둔다**(KR-MYBAND).
 */
export function parseRoom(value: string | null | undefined, topicFallback?: string): RoomRef {
  const raw = (value ?? '').trim().toUpperCase();
  const m = ROOM_KEY_RE.exec(raw);
  if (m) {
    const country = normalizeFanCountry(m[1]);
    const token = m[2];
    if (knownTopicToken(token)) {
      const topic = normalizeFanTopic(token);
      return { key: roomIdOf(country, topic), country, topic, topicRaw: topic.toUpperCase(), custom: false };
    }
    return { key: `${country}-${token}`, country, topic: CUSTOM_TOPIC, topicRaw: token, custom: true };
  }
  const topic = normalizeFanTopic(topicFallback);
  return { key: roomIdOf('GLOBAL', topic), country: 'GLOBAL', topic, topicRaw: topic.toUpperCase(), custom: false };
}

/* ── 커스텀 방 열쇠·방 정보 ─────────────────────────────────────────
 *  · 커스텀 방 = 개설자가 이름을 정한 방. 열쇠는 `국가-방주소`(예: KR-MYBAND).
 *  · 방 정보(이름·개설자·프리미엄 기한)는 hidden 행 하나에 담는다: zone='R:<방 열쇠>'.
 *    글·댓글·공지와 구역이 달라 목록·집계에 섞이지 않는다.
 *  · 개설은 등급(무료) 또는 1 π 결제로 열리고, 그 방은 30일 동안 '프리미엄 방'이다.
 * ------------------------------------------------------------------ */

/** zone 칸 자체 규약 — 넘지 않게 막는다(옛 스키마 16자, 지금 text). */
export const ROOM_ZONE_MAX = 32;
/** 방 이름 길이 */
export const ROOM_NAME_MAX = 40;
/** 커스텀 방 주소 — 영문 대문자·숫자 2~10자 */
export const ROOM_SLUG_RE = /^[A-Z0-9]{2,10}$/;

/** 목록 요약과 방 안 조회가 함께 쓰는 행 상한 — 두 화면의 글 수가 같은 근거 */
export const ROOM_ROWS_LIMIT = 1000;
/** 방 안에서 한 번에 그리는 글 수(넘으면 최근 글부터) */
export const ROOM_POSTS_PAGE = 100;

/** 커스텀 방 열쇠. 형식이 틀리면 빈 문자열. */
export function customRoomKey(country: string | null | undefined, slug: string): string {
  const c = normalizeFanCountry(country);
  const s = (slug ?? '').trim().toUpperCase();
  if (!ROOM_SLUG_RE.test(s)) return '';
  if (knownTopicToken(s) || s === CUSTOM_TOPIC.toUpperCase()) return '';
  const key = `${c}-${s}`;
  return key.length + 2 <= ROOM_ZONE_MAX ? key : '';
}

/** 방 이름 → 방 주소 후보(A-Z0-9 만 남긴다). 남는 글자가 없으면 빈 문자열. */
export function slugFromName(name: string | null | undefined): string {
  return (name ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 10);
}

export interface RoomMeta {
  name: string;
  topic: RoomTopic;
  hostUid: string;
  hostName: string;
  openedAt: string;
  /** 프리미엄 유지 기한(ISO) */
  until: string;
  via: 'grade' | 'pi';
}

/** 방 정보 행의 zone — 'R:<방 열쇠>'. */
export function roomMetaZone(key: string): string {
  return `R:${key}`;
}

/** 방 정보 행 본문 — 'ROOM|{json}'. */
export function encodeRoomMeta(meta: RoomMeta): string {
  return `ROOM|${JSON.stringify({ n: meta.name, t: meta.topic, h: meta.hostUid, u: meta.hostName, a: meta.openedAt, d: meta.until, v: meta.via })}`;
}

export function decodeRoomMeta(body: string | null | undefined): RoomMeta | null {
  const raw = body ?? '';
  if (!raw.startsWith('ROOM|')) return null;
  try {
    const p = JSON.parse(raw.slice(5)) as Record<string, unknown>;
    const name = typeof p.n === 'string' ? p.n.trim() : '';
    const hostUid = typeof p.h === 'string' ? p.h : '';
    const until = typeof p.d === 'string' ? p.d : '';
    if (!name || !hostUid || !until) return null;
    return {
      name: name.slice(0, ROOM_NAME_MAX),
      topic: p.t === CUSTOM_TOPIC ? CUSTOM_TOPIC : normalizeFanTopic(typeof p.t === 'string' ? p.t : ''),
      hostUid,
      hostName: typeof p.u === 'string' ? p.u : '',
      openedAt: typeof p.a === 'string' ? p.a : '',
      until,
      via: p.v === 'pi' ? 'pi' : 'grade'
    };
  } catch {
    return null;
  }
}

/** 지금 프리미엄 방인가(개설 후 30일). */
export function isPremiumRoom(meta: RoomMeta | null | undefined, now = Date.now()): boolean {
  if (!meta) return false;
  const t = Date.parse(meta.until);
  return Number.isFinite(t) && t > now;
}

/* ── 방 행 고르기 (목록·방 안 공통) ─────────────────────────────────
 *  예전에는 목록이 `parseRoom(zone, topic)` 으로 글을 방에 묶고 방 안 조회는
 *  `zone=eq.<열쇠>` 로만 찾아서, 옛 형식(zone='ALL' + topic='idol') 글이
 *  목록에는 세어지고 방 안에는 없었다. 이제 두 경로가 아래 두 함수만 쓴다.
 * ------------------------------------------------------------------ */

export interface RoomRowKey {
  zone: string | null;
  topic: string | null;
}

/**
 * 방 글이 아닌 행의 구역 — 댓글('C:'), 공지('N:'), 방 정보('R:'), 사진 올백('MEDIA').
 * 이 행들은 글 목록·집계에 섮이지 않으며, 옛 zone 에서 방을 읽을 때도 방으로 오해하면 안 된다.
 */
const RESERVED_ZONE = /^(?:[CNRM]:|MEDIA$)/;

export function isReservedZone(zone: string | null | undefined): boolean {
  return RESERVED_ZONE.test((zone ?? '').trim().toUpperCase());
}

/** 글 행이 속한 방 열쇠 — 목록 요약·보기 권한·방장 판정이 모두 이 함수를 쓴다. */
export function roomKeyOf(row: RoomRowKey): string {
  const zone = (row.zone ?? '').trim();
  /* 댓글·공지·방 정보·사진 행은 어떤 방의 글도 아니다 — 자기 구역 이름을 그대로 돌려 방 열쇠와 겹치지 않게 한다. */
  if (isReservedZone(zone)) return zone.toUpperCase();
  return parseRoom(zone, row.topic ?? undefined).key;
}

/** 이 행이 그 방의 글인가. */
export function rowInRoom(ref: RoomRef, row: RoomRowKey): boolean {
  return roomKeyOf(row) === ref.key;
}

/**
 * 방 하나의 글 행을 DB 에서 고르는 조건(PostgREST).
 *   · 새 형식   zone = 'KR-KPOP'
 *   · 옛 주제   zone = 'KR-IDOL' 처럼 옛 주제 토큰을 쓴 행(같은 방으로 읽힌다)
 *   · 옛 형식   zone 에 '-' 가 없는 행('ALL' 등) + topic 이 그 주제(옛 키 포함) — 글로벌 방만
 * DB 는 넉넉하게(상위 집합) 고르고, 라우트가 `rowInRoom` 으로 한 번 더 거른다.
 * 그래서 목록의 글 수와 방 안의 글 수가 같은 규칙에서 나온다.
 */
export function roomRowFilter(ref: RoomRef): string {
  const zones: string[] = [ref.key];
  if (!ref.custom) {
    for (const token of topicTokensOf(ref.topic as FanTopic)) {
      const zone = `${ref.country}-${token.toUpperCase()}`;
      if (!zones.includes(zone)) zones.push(zone);
    }
  }
  const parts: string[] = [`zone.in.(${zones.join(',')})`];
  if (!ref.custom && ref.country === 'GLOBAL') {
    const topics: string[] = [];
    for (const token of topicTokensOf(ref.topic as FanTopic)) topics.push(token, token.toUpperCase());
    parts.push(`and(zone.not.like.*-*,topic.in.(${topics.join(',')}))`);
  }
  return `or=(${parts.join(',')})`;
}

/* ── 글·댓글·사진·영상 (DB 스키마 변경 없이 기존 칸에 담는다) ──────────
 *  · 사진/영상은 글 본문 끝에 표식 한 줄로 붙인다:  본문 + "\n\n⟦M⟧{json}"
 *    → 공개 API는 이 표식을 풀어 text 와 media 로 나눠 준다. 옛 글(표식 없음)은 그대로 본문만.
 *  · 댓글은 `hidden=true` 행으로 남기고 zone 을 'C:<방 열쇠>' 로 둔다.
 *    → 글 목록·집계(hidden=false)와 완전히 분리되고, 방 단위로 한 번에 읽는다.
 *  · 방 소개/공지는 zone 'N:<방 열쇠>' 의 hidden 행(body='ANN|...') 하나.
 *  · 사진 폴백 저장은 zone 'MEDIA' 의 hidden 행(body='IMGB|data:image/...').
 * ------------------------------------------------------------------ */

export const MEDIA_MARK = '⟦M⟧';

export interface PostMedia {
  img?: string;
  video?: string;
  short?: boolean;
}

/** 본문 + 미디어 표식. 미디어가 없으면 본문 그대로. */
export function encodePostBody(text: string, media: PostMedia | null | undefined): string {
  const clean = text.split(MEDIA_MARK).join('').trim();
  const payload: PostMedia = {};
  if (media?.img) payload.img = media.img;
  if (media?.video) payload.video = media.video;
  if (media?.short) payload.short = true;
  if (!payload.img && !payload.video) return clean;
  return `${clean}\n\n${MEDIA_MARK}${JSON.stringify(payload)}`;
}

/** 저장된 본문 → { text, media }. 표식이 깨져 있으면 본문 전체를 글자로 읽는다. */
export function decodePostBody(raw: string | null | undefined): { text: string; media: PostMedia | null } {
  const body = raw ?? '';
  const at = body.lastIndexOf(MEDIA_MARK);
  if (at < 0) return { text: body.trim(), media: null };
  const text = body.slice(0, at).replace(/\s+$/, '');
  try {
    const parsed = JSON.parse(body.slice(at + MEDIA_MARK.length)) as PostMedia;
    const media: PostMedia = {};
    if (typeof parsed.img === 'string' && parsed.img) media.img = parsed.img;
    if (typeof parsed.video === 'string' && parsed.video) media.video = parsed.video;
    if (parsed.short === true) media.short = true;
    return { text, media: media.img || media.video ? media : null };
  } catch {
    return { text: body.replace(MEDIA_MARK, '').trim(), media: null };
  }
}

/** 댓글 행의 zone — 방 열쇠 앞에 'C:' (예: C:KR-KPOP). */
export function commentZone(roomKey: string): string {
  return `C:${roomKey}`;
}

/** 방 소개·공지 행의 zone — 'N:' (예: N:KR-KPOP). */
export function noticeZone(roomKey: string): string {
  return `N:${roomKey}`;
}

/** 댓글 행 본문 — '<글 id>|<내용>'. */
export function encodeComment(postId: number, text: string): string {
  return `${postId}|${text.replace(/\r?\n/g, ' ').trim()}`;
}

export function decodeComment(body: string | null | undefined): { postId: number; text: string } | null {
  const raw = body ?? '';
  const at = raw.indexOf('|');
  if (at <= 0) return null;
  const postId = Number.parseInt(raw.slice(0, at), 10);
  if (!Number.isInteger(postId) || postId <= 0) return null;
  return { postId, text: raw.slice(at + 1) };
}

/** 유튜브 URL → 11자리 영상 id. watch·shorts·youtu.be·embed·live 를 모두 받는다. */
export function youtubeId(input: string | null | undefined): string | null {
  const raw = (input ?? '').trim();
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^www\./i, '').toLowerCase();
  let id: string | null = null;
  if (host === 'youtu.be') id = url.pathname.split('/').filter(Boolean)[0] ?? null;
  else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com' || host === 'youtube-nocookie.com') {
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts[0] === 'watch') id = url.searchParams.get('v');
    else if (['shorts', 'embed', 'live', 'v'].includes(parts[0])) id = parts[1] ?? null;
  }
  if (!id) return null;
  return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

/** 유튜브 쇼츠인가(세로 영상) */
export function isYoutubeShort(input: string | null | undefined): boolean {
  return /(youtube\.com|youtu\.be)\/shorts\//i.test((input ?? '').trim());
}

/** 본문에 섞인 유튜브 URL 하나를 찾는다(자동 감지). */
export function youtubeUrlInText(text: string): string | null {
  const m = /(https?:\/\/)?(www\.|m\.)?(youtube\.com\/(watch\?[^\s]+|shorts\/[^\s]+|live\/[^\s]+)|youtu\.be\/[^\s]+)/i.exec(text);
  return m ? m[0] : null;
}

/** 감지된 유튜브 주소를 본문에서 걷어낸다 — 플레이어 카드가 그 자리를 대신한다. */
export function stripYoutubeUrl(text: string, found: string | null): string {
  if (!found) return text;
  return text.replace(found, ' ').replace(/[ \t]{2,}/g, ' ').trim();
}

/** 댓글 한 줄 최대 길이 */
export const COMMENT_MAX = 200;
/** 글 본문 최대 길이 */
export const POST_MAX = 500;

/** 부스트 1회 = 0.5 Pi · 24시간 목록 맨 위. (실제 Pi 결제가 붙는 유일한 팬심방 상품) */
export const BOOST_PI = 0.5;
export const BOOST_HOURS = 24;
/** 방장 유입 보상 — 유입 1명당 2 BEOM, 10명이면 인기 방장 배지 */
export const INFLOW_BEOM = 2;
export const HOST_BADGE_AT = 10;

export const FAN_LABEL = {
  title: ['팬심방', 'Fan rooms', '粉丝房', 'ファンルーム', 'Salas de fans', 'Phòng fan', 'Salles de fans', 'Salas de fãs', 'Фан-комнаты', 'Ruang fan'],
  desc: [
    '나라와 주제로 방을 고르고 사진·영상·한 줄로 나누세요. 첫 글을 남긴 사람이 그 방의 방장이 됩니다.',
    'Pick a country and a topic, then share photos, videos and lines. Whoever posts first becomes that room’s host.',
    '按国家和主题选房，分享照片、视频和一句话。第一个发帖的人成为该房房主。',
    '国とトピックで部屋を選び、写真・動画・ひとことを共有。最初に投稿した人がその部屋のオーナーに。',
    'Elige país y tema y comparte fotos, vídeos y mensajes. Quien publica primero es el anfitrión.',
    'Chọn quốc gia và chủ đề rồi chia sẻ ảnh, video và lời nhắn. Người đăng đầu tiên là chủ phòng.',
    'Choisissez un pays et un thème puis partagez photos, vidéos et messages. Le premier à publier devient hôte.',
    'Escolha país e tema e compartilhe fotos, vídeos e recados. Quem publica primeiro vira anfitrião.',
    'Выберите страну и тему и делитесь фото, видео и строками. Первый автор становится хозяином комнаты.',
    'Pilih negara dan topik, lalu bagikan foto, video dan pesan. Yang posting pertama jadi tuan rumah.'
  ],
  country: ['국가', 'Country', '国家', '国', 'País', 'Quốc gia', 'Pays', 'País', 'Страна', 'Negara'],
  topic: ['주제', 'Topic', '主题', 'トピック', 'Tema', 'Chủ đề', 'Thème', 'Tema', 'Тема', 'Topik'],
  sort: ['정렬', 'Sort', '排序', '並び順', 'Orden', 'Sắp xếp', 'Tri', 'Ordem', 'Сортировка', 'Urutkan'],
  sortPopular: ['인기순', 'Popular', '最热', '人気順', 'Populares', 'Nổi bật', 'Populaires', 'Populares', 'Популярные', 'Populer'],
  sortInflow: ['유입순', 'New fans', '按引流', '流入順', 'Por llegada', 'Theo lượt vào', 'Par afflux', 'Por chegada', 'По притоку', 'Menurut pendatang'],
  sortNew: ['최신순', 'Newest', '最新', '新着順', 'Recientes', 'Mới nhất', 'Récents', 'Recentes', 'Новые', 'Terbaru'],
  posts: ['글', 'posts', '帖', '投稿', 'posts', 'bài', 'posts', 'posts', 'записей', 'posting'],
  inflow: ['유입', 'new fans', '引流', '流入', 'llegadas', 'lượt vào', 'afflux', 'chegadas', 'приток', 'pendatang'],
  host: ['방장', 'host', '房主', 'オーナー', 'anfitrión', 'chủ phòng', 'hôte', 'anfitrião', 'хозяин', 'tuan rumah'],
  myRoom: ['내 방', 'My room', '我的房', '自分の部屋', 'Mi sala', 'Phòng của tôi', 'Ma salle', 'Minha sala', 'Моя комната', 'Ruangan saya'],
  share: ['공유 링크 복사', 'Copy share link', '复制分享链接', '共有リンクをコピー', 'Copiar enlace', 'Sao chép liên kết', 'Copier le lien', 'Copiar link', 'Скопировать ссылку', 'Salin tautan'],
  copied: ['공유 링크를 복사했습니다.', 'Share link copied.', '已复制分享链接。', '共有リンクをコピーしました。', 'Enlace copiado.', 'Đã sao chép liên kết.', 'Lien copié.', 'Link copiado.', 'Ссылка скопирована.', 'Tautan disalin.'],
  openFirst: [
    '아직 글이 없습니다. 첫 글을 남기면 이 방의 방장이 됩니다.',
    'No posts yet. Post first and become this room’s host.',
    '还没有帖子。第一个发帖就成为房主。',
    'まだ投稿がありません。最初の投稿でオーナーになれます。',
    'Aún no hay mensajes. Publica primero y serás el anfitrión.',
    'Chưa có bài. Đăng đầu tiên để thành chủ phòng.',
    'Aucun message. Publiez le premier et devenez hôte.',
    'Ainda sem posts. Publique primeiro e seja o anfitrião.',
    'Записей нет. Напишите первым и станьте хозяином.',
    'Belum ada postingan. Posting dulu dan jadi tuan rumah.'
  ],
  write: ['이 방에 글 남기기', 'Write in this room', '在本房发帖', 'この部屋に投稿', 'Escribe en esta sala', 'Viết trong phòng này', 'Écrire dans cette salle', 'Escrever nesta sala', 'Написать в комнату', 'Tulis di ruangan ini'],
  writePh: [
    '예: 이번 주 잠실 콘서트 같이 가실 분?',
    'e.g. Anyone going to the Jamsil show this week?',
    '例：这周蚕室演唱会有人一起去吗？',
    '例：今週の蚕室公演、一緒に行く人いますか？',
    'Ej.: ¿Alguien va al show de Jamsil esta semana?',
    'VD: Tuần này có ai đi show Jamsil không?',
    'Ex. : quelqu’un va au show de Jamsil cette semaine ?',
    'Ex.: alguém vai ao show de Jamsil esta semana?',
    'Напр.: кто-нибудь идёт на концерт в Чамсиле на этой неделе?',
    'Contoh: ada yang ke konser Jamsil minggu ini?'
  ],
  submit: ['남기기', 'Post', '发布', '投稿', 'Publicar', 'Đăng', 'Publier', 'Publicar', 'Отправить', 'Kirim'],
  like: ['공감', 'Cheer', '点赞', '共感', 'Apoyar', 'Đồng cảm', 'Soutenir', 'Apoiar', 'Поддержать', 'Dukung'],
  liked: ['공감함', 'Cheered', '已点赞', '共感済み', 'Apoyado', 'Đã đồng cảm', 'Soutenu', 'Apoiado', 'Поддержано', 'Didukung'],
  mine: ['내 글', 'My post', '我的帖子', '自分の投稿', 'Mi mensaje', 'Bài của tôi', 'Mon post', 'Meu post', 'Моя запись', 'Postingan saya'],
  empty: [
    '아직 이 방에 글이 없습니다. 첫 한 줄을 남겨 주세요.',
    'No cheers here yet — be the first.',
    '这个房间还没有留言，来做第一个吧。',
    'この部屋の投稿はまだありません。最初のひとことを。',
    'Aún no hay mensajes: sé el primero.',
    'Chưa có lời nào — hãy là người đầu tiên.',
    'Aucun message : soyez le premier.',
    'Nada aqui ainda: seja o primeiro.',
    'Пока пусто — будьте первым.',
    'Belum ada — jadilah yang pertama.'
  ],
  saved: ['원장에 저장되었습니다.', 'Saved in the ledger.', '已保存到账本。', '台帳に保存しました。', 'Guardado en el registro.', 'Đã lưu vào sổ.', 'Enregistré dans le registre.', 'Salvo no registro.', 'Сохранено в реестре.', 'Tersimpan di catatan.'],
  needBody: ['한 줄을 2자 이상 적어 주세요.', 'Please write at least 2 characters.', '请至少写 2 个字。', '2文字以上で入力してください。', 'Escribe al menos 2 caracteres.', 'Viết ít nhất 2 ký tự.', 'Écrivez au moins 2 caractères.', 'Escreva pelo menos 2 caracteres.', 'Напишите хотя бы 2 символа.', 'Tulis minimal 2 karakter.'],
  shared: [
    '글·공감은 서버 원장에 남습니다. 욕설·개인정보·광고는 예고 없이 숨김 처리됩니다.',
    'Posts and cheers stay on the server. Abuse, personal data and ads are hidden without notice.',
    '帖子和点赞保存在服务器。辱骂、个人信息和广告将被无预告隐藏。',
    '投稿と共感はサーバーに残ります。暴言・個人情報・広告は予告なく非表示にします。',
    'Los mensajes quedan en el servidor. Insultos, datos personales y publicidad se ocultan sin aviso.',
    'Bài viết và lượt thích lưu trên máy chủ. Xúc phạm, dữ liệu cá nhân và quảng cáo bị ẩn.',
    'Posts et soutiens restent sur le serveur. Insultes, données personnelles et publicité masquées.',
    'Posts e apoios ficam no servidor. Ofensas, dados pessoais e anúncios são ocultados.',
    'Записи и лайки хранятся на сервере. Оскорбления, личные данные и реклама скрываются.',
    'Postingan dan dukungan tersimpan di server. Umpatan, data pribadi, iklan disembunyikan.'
  ],
  loginHint: [
    'π KYC 로그인 후 글과 공감이 저장됩니다.',
    'Sign in with π KYC to post and cheer.',
    'π KYC 登录后可发布与点赞。',
    'π KYC ログイン後に投稿・共感できます。',
    'Inicia sesión con π KYC para publicar y apoyar.',
    'Đăng nhập π KYC để đăng và đồng cảm.',
    'Connectez-vous avec π KYC pour publier.',
    'Entre com π KYC para publicar e apoiar.',
    'Войдите через π KYC, чтобы писать.',
    'Masuk dengan π KYC untuk memposting.'
  ],
  /* ── 상단 부스트 (0.5 Pi) ─────────────────────────────── */
  boost: ['상단 부스트', 'Top boost', '置顶推广', 'トップブースト', 'Impulso', 'Đẩy lên đầu', 'Boost', 'Impulso', 'Буст', 'Boost'],
  boostPrice: ['0.5 Pi · 24시간', '0.5 Pi · 24 h', '0.5 Pi · 24 小时', '0.5 Pi・24時間', '0.5 Pi · 24 h', '0.5 Pi · 24 giờ', '0.5 Pi · 24 h', '0.5 Pi · 24 h', '0.5 Pi · 24 ч', '0.5 Pi · 24 jam'],
  boostRule: [
    '부스트한 방은 24시간 동안 목록 맨 위에 🔥 배지로 노출됩니다.',
    'A boosted room sits at the top with a 🔥 badge for 24 hours.',
    '推广的房 24 小时内带 🔥 置顶展示。',
    'ブーストした部屋は24時間 🔥 バッジ付きで最上部に表示されます。',
    'La sala impulsada aparece 24 h arriba con la insignia 🔥.',
    'Phòng được đẩy lên nằm đầu danh sách 24 giờ với huy hiệu 🔥.',
    'Une salle boostée reste 24 h en tête avec le badge 🔥.',
    'A sala impulsionada fica 24 h no topo com o selo 🔥.',
    'Комната с бустом 24 ч висит вверху со значком 🔥.',
    'Ruangan yang di-boost 24 jam di atas dengan lencana 🔥.'
  ],
  boostOnlyHost: [
    '부스트는 방장만 누를 수 있습니다.',
    'Only the room’s host can boost it.',
    '只有房主可以推广。',
    'ブーストはオーナーのみ可能です。',
    'Solo el anfitrión puede impulsarla.',
    'Chỉ chủ phòng mới đẩy lên được.',
    'Seul l’hôte peut booster.',
    'Só o anfitrião pode impulsionar.',
    'Бустить может только хозяин.',
    'Hanya tuan rumah yang bisa boost.'
  ],
  boostActive: [
    '부스트 진행 중',
    'Boost active',
    '推广中',
    'ブースト中',
    'Impulso activo',
    'Đang đẩy lên',
    'Boost actif',
    'Impulso ativo',
    'Буст активен',
    'Boost aktif'
  ],
  boostDone: [
    '부스트를 켰습니다 — 24시간 맨 위 노출.',
    'Boost on — top of the list for 24 hours.',
    '已开启推广 — 24 小时置顶。',
    'ブースト開始 — 24時間トップ表示。',
    'Impulso activado: 24 h arriba.',
    'Đã bật đẩy lên — đầu danh sách 24 giờ.',
    'Boost activé : 24 h en tête.',
    'Impulso ativo: 24 h no topo.',
    'Буст включён — 24 ч наверху.',
    'Boost aktif — 24 jam di atas.'
  ],
  /* ── 방장 유입 보상 ─────────────────────────────────── */
  hostReward: ['방장 유입 보상', 'Host inflow reward', '房主引流奖励', 'オーナー流入特典', 'Premio del anfitrión', 'Thưởng chủ phòng', 'Prime hôte', 'Prêmio do anfitrião', 'Награда хозяину', 'Hadiah tuan rumah'],
  hostRule: [
    '유입 1명당 +2 BEOM · 10명을 채우면 인기 방장 배지.',
    '+2 BEOM per new fan · 10 new fans earn the Popular host badge.',
    '每引流 1 人 +2 BEOM，满 10 人获人气房主徽章。',
    '流入1人ごとに +2 BEOM・10人で人気オーナー badge。',
    '+2 BEOM por cada fan nuevo · 10 fans = insignia de anfitrión popular.',
    '+2 BEOM mỗi fan mới · 10 fan nhận huy hiệu chủ phòng nổi bật.',
    '+2 BEOM par nouveau fan · 10 fans = badge hôte populaire.',
    '+2 BEOM por fã novo · 10 fãs = selo de anfitrião popular.',
    '+2 BEOM за нового фаната · 10 фанатов — значок популярного хозяина.',
    '+2 BEOM per penggemar baru · 10 penggemar = lencana tuan rumah populer.'
  ],
  claim: ['보상 받기', 'Claim reward', '领取奖励', '特典を受け取る', 'Reclamar premio', 'Nhận thưởng', 'Réclamer', 'Receber prêmio', 'Получить награду', 'Klaim hadiah'],
  claimNone: [
    '아직 새로 온 팬이 없습니다. 방을 공유해 보세요.',
    'No new fans yet — share the room.',
    '还没有新粉丝，先分享房间吧。',
    'まだ新しいファンがいません。部屋を共有しましょう。',
    'Aún no hay fans nuevos: comparte la sala.',
    'Chưa có fan mới — hãy chia sẻ phòng.',
    'Pas encore de nouveaux fans : partagez la salle.',
    'Ainda sem fãs novos: compartilhe a sala.',
    'Новых фанатов пока нет — поделитесь комнатой.',
    'Belum ada penggemar baru — bagikan ruangan.'
  ],
  claimDone: [
    '명분 +BEOM를 적립했습니다.',
    ' fans credited with +BEOM.',
    ' 名 +BEOM 已到账。',
    ' 人分 +BEOM を加算しました。',
    ' fans acreditados con +BEOM.',
    ' fan được cộng +BEOM.',
    ' fans crédités de +BEOM.',
    ' fãs creditados com +BEOM.',
    ' фанатов зачислено +BEOM.',
    ' penggemar dikreditkan +BEOM.'
  ],
  popularHost: ['인기 방장', 'Popular host', '人气房主', '人気オーナー', 'Anfitrión popular', 'Chủ phòng nổi bật', 'Hôte populaire', 'Anfitrião popular', 'Популярный хозяин', 'Tuan rumah populer'],
  roomOf: ['방', 'room', '房间', '部屋', 'sala', 'phòng', 'salle', 'sala', 'комната', 'ruangan'],
  /* ── 방 머리글 ─────────────────────────────────────── */
  editIntro: ['소개 수정', 'Edit intro', '编辑介绍', '紹介を編集', 'Editar', 'Sửa giới thiệu', 'Modifier', 'Editar', 'Изменить', 'Ubah'],
  introPh: [
    '이 방에서 나눌 이야기를 한 줄로 적어 주세요.',
    'One line about what this room is for.',
    '用一句话写下这个房间聊什么。',
    'この部屋で話すことをひとこと。',
    'Una línea sobre de qué se habla aquí.',
    'Một dòng về chủ đề của phòng này.',
    'Une ligne sur le thème de cette salle.',
    'Uma linha sobre o tema desta sala.',
    'Одна строка о теме комнаты.',
    'Satu baris tentang isi ruangan ini.'
  ],
  introSave: ['소개 저장', 'Save intro', '保存介绍', '紹介を保存', 'Guardar', 'Lưu', 'Enregistrer', 'Salvar', 'Сохранить', 'Simpan'],
  introDefault: [
    '이 방에서 나눌 이야기를 방장이 아직 적지 않았습니다. 첫 글과 사진으로 방을 열어 주세요.',
    'The host has not written an intro yet. Open the room with a first post and photo.',
    '房主还没有写介绍。用第一帖和照片打开这个房间吧。',
    'オーナーの紹介はまだありません。最初の投稿と写真で部屋を始めましょう。',
    'El anfitrión aún no escribió una presentación.',
    'Chủ phòng chưa viết giới thiệu.',
    'L’hôte n’a pas encore écrit de présentation.',
    'O anfitrião ainda não escreveu uma apresentação.',
    'Хозяин ещё не написал описание.',
    'Tuan rumah belum menulis perkenalan.'
  ],
  /* ── 글쓰기 ───────────────────────────────────────── */
  photo: ['사진', 'Photo', '照片', '写真', 'Foto', 'Ảnh', 'Photo', 'Foto', 'Фото', 'Foto'],
  video: ['영상', 'Video', '视频', '動画', 'Video', 'Video', 'Vidéo', 'Vídeo', 'Видео', 'Video'],
  videoPh: [
    '유튜브·쇼츠 주소를 붙여넣으세요',
    'Paste a YouTube or Shorts link',
    '粘贴 YouTube 或 Shorts 链接',
    'YouTube・ショートのURLを貼り付け',
    'Pega un enlace de YouTube',
    'Dán liên kết YouTube',
    'Collez un lien YouTube',
    'Cole um link do YouTube',
    'Вставьте ссылку YouTube',
    'Tempel tautan YouTube'
  ],
  videoBad: [
    '유튜브 주소를 알아보지 못했습니다.',
    'That link is not a YouTube video.',
    '无法识别 YouTube 链接。',
    'YouTubeのURLを認識できません。',
    'No reconozco ese enlace de YouTube.',
    'Không nhận ra liên kết YouTube.',
    'Lien YouTube non reconnu.',
    'Não reconheço esse link do YouTube.',
    'Не удалось распознать ссылку YouTube.',
    'Tautan YouTube tidak dikenali.'
  ],
  photoFail: [
    '사진을 올리지 못했습니다. 조금 작은 사진으로 다시 시도해 주세요.',
    'Could not upload the photo. Try a smaller one.',
    '照片上传失败，请换小一点的照片。',
    '写真をアップロードできませんでした。小さい写真で再試行を。',
    'No se pudo subir la foto. Prueba con una más pequeña.',
    'Không tải được ảnh. Thử ảnh nhỏ hơn.',
    'Photo non envoyée. Essayez plus petite.',
    'Não foi possível enviar a foto. Tente uma menor.',
    'Не удалось загрузить фото. Попробуйте поменьше.',
    'Gagal mengunggah foto. Coba yang lebih kecil.'
  ],
  posting: ['올리는 중…', 'Posting…', '发布中…', '投稿中…', 'Publicando…', 'Đang đăng…', 'Envoi…', 'Enviando…', 'Публикую…', 'Mengirim…'],
  retryIn: [
    '초 뒤에 다시 남길 수 있어요.',
    's until you can post again.',
    '秒后可再次发布。',
    '秒後にまた投稿できます。',
    ' s para volver a publicar.',
    ' giây nữa mới đăng lại được.',
    ' s avant de republier.',
    ' s para publicar de novo.',
    ' с до новой записи.',
    ' detik lagi untuk posting.'
  ],
  /* ── 게시글 ───────────────────────────────────────── */
  comment: ['댓글', 'Comments', '评论', 'コメント', 'Comentarios', 'Bình luận', 'Commentaires', 'Comentários', 'Комментарии', 'Komentar'],
  commentPh: [
    '따뜻한 한마디를 남겨 보세요',
    'Leave a reply…',
    '留下一条回复…',
    'ひとこと返信する…',
    'Deja una respuesta…',
    'Để lại trả lời…',
    'Laissez une réponse…',
    'Deixe uma resposta…',
    'Оставьте ответ…',
    'Tinggalkan balasan…'
  ],
  commentSend: ['등록', 'Send', '发送', '送信', 'Enviar', 'Gửi', 'Envoyer', 'Enviar', 'Отправить', 'Kirim'],
  commentEmpty: [
    '아직 댓글이 없습니다. 첫 댓글을 남겨 보세요.',
    'No replies yet — be the first.',
    '还没有评论，来写第一条吧。',
    'まだコメントがありません。最初のひとことを。',
    'Aún sin respuestas: sé el primero.',
    'Chưa có trả lời — hãy là người đầu tiên.',
    'Aucune réponse : soyez le premier.',
    'Sem respostas: seja o primeiro.',
    'Ответов нет — будьте первым.',
    'Belum ada balasan — jadi yang pertama.'
  ],
  delete: ['삭제', 'Delete', '删除', '削除', 'Eliminar', 'Xóa', 'Supprimer', 'Excluir', 'Удалить', 'Hapus'],
  deleteAsk: [
    '이 글을 삭제할까요?',
    'Delete this post?',
    '要删除这条帖子吗？',
    'この投稿を削除しますか？',
    '¿Eliminar esta publicación?',
    'Xóa bài này?',
    'Supprimer ce post ?',
    'Excluir esta publicação?',
    'Удалить эту запись?',
    'Hapus postingan ini?'
  ],
  cancel: ['취소', 'Cancel', '取消', 'キャンセル', 'Cancelar', 'Hủy', 'Annuler', 'Cancelar', 'Отмена', 'Batal'],
  deleted: ['삭제했습니다.', 'Deleted.', '已删除。', '削除しました。', 'Eliminado.', 'Đã xóa.', 'Supprimé.', 'Excluído.', 'Удалено.', 'Dihapus.'],
  viewPhoto: ['사진 크게 보기', 'View photo', '查看大图', '写真を拡大', 'Ver foto', 'Xem ảnh', 'Voir la photo', 'Ver foto', 'Открыть фото', 'Lihat foto'],
  close: ['닫기', 'Close', '关闭', '閉じる', 'Cerrar', 'Đóng', 'Fermer', 'Fechar', 'Закрыть', 'Tutup'],
  dailyLimit: [
    '오늘 남길 수 있는 글 수를 다 썼어요. 내일 다시 만나요.',
    'You have used today’s posts. See you tomorrow.',
    '今天的发帖数已用完，明天再来吧。',
    '今日の投稿数を使い切りました。また明日。',
    'Ya usaste los mensajes de hoy. Hasta mañana.',
    'Bạn đã dùng hết lượt đăng hôm nay. Hẹn mai.',
    'Vous avez utilisé vos posts du jour. À demain.',
    'Você usou os posts de hoje. Até amanhã.',
    'Посты на сегодня закончились. До завтра.',
    'Postingan hari ini habis. Sampai besok.'
  ]
} satisfies Record<string, L10>;
