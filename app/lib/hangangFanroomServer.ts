/**
 * Hangang 팬방 권한 — **서버 판정**(화면은 이 결과만 그린다)
 *
 *  · 방장   = 방 정보(커스텀 방 개설자)가 있으면 개설자, 없으면 그 방의 첫 글을 쓴 사람.
 *  · 등급   = user_entitlements 의 살아 있는 `kedheon.mapae` 최고 등급.
 *             원장은 결제한 앱의 uid 로 남으므로 **uid 또는 π 닉네임**으로 찾는다
 *             (Hangang 과 Kedheon 의 uid 는 다르고, 닉네임은 전역 키다 — passServer 주석과 같은 규칙).
 *  · BEOM   = beom_logs.delta 합계(누적). 원장을 못 읽으면 null('모름')로 두고 0 으로 속이지 않는다.
 *  · Pass   = pass_app_links 로 찾은 계정의 만료일(passPlan.isPassActive).
 *  · 입장권 = user_entitlements 의 `hangang.fanroom`(scope=방 열쇠) 살아 있는 행.
 *  · 개설권 = 같은 표의 `hangang.fanroom.open`(scope=방 열쇠).
 *
 *  표가 아직 없으면(마이그레이션 전) 예외 대신 '없음'으로 끝난다 — 그때는 등급 경로도 열리지 않고,
 *  결제 경로는 원장 준비 전이라 화면이 '준비 중'을 띄운다(돈이 나가지 않는다).
 */

import { sbSelect, sbSum, supabaseConfigured } from './supabaseAdmin';
import {
  entitlementsReady,
  isEntitlementActive,
  isMissingEntitlementObject,
  type EntitlementRow
} from './payments/entitlements';
import { lookupAccount } from './passServer';
import { isPassActive } from './passPlan';
import {
  decodeRoomMeta,
  isPremiumRoom,
  parseRoom,
  roomMetaZone,
  roomRowFilter,
  rowInRoom,
  type RoomMeta,
  type RoomRef
} from '../hangang/lib/fanroom';
import {
  EMPTY_SIGNALS,
  judgeRoomAccess,
  type AccessDecision,
  type GradeSignals
} from '../hangang/lib/fanroomAccess';

const ENT_COLUMNS = 'id,app_id,uid,username,entitlement_key,scope,level,mode,status,expires_at';

function likeText(value: unknown): string {
  return String(value ?? '').replace(/["\\]/g, '').trim();
}

/** 방 정보 행(커스텀 방) — 없으면 null. */
export async function roomMetaOf(ref: RoomRef): Promise<RoomMeta | null> {
  if (!supabaseConfigured()) return null;
  const rows = await sbSelect<{ body: string | null }>(
    'hangang_fan_posts',
    `select=id,body&hidden=eq.true&zone=eq.${encodeURIComponent(roomMetaZone(ref.key))}&order=created_at.desc&limit=1`
  );
  if (!rows.ok) return null;
  return decodeRoomMeta((rows.data ?? [])[0]?.body);
}

/** 방장 — 방 정보가 있으면 개설자, 없으면 첫 글 작성자. */
export async function hostInfoOf(ref: RoomRef, meta?: RoomMeta | null): Promise<{ uid: string; name: string }> {
  const roomMeta = meta === undefined ? await roomMetaOf(ref) : meta;
  if (roomMeta) return { uid: roomMeta.hostUid, name: roomMeta.hostName };
  if (!supabaseConfigured()) return { uid: '', name: '' };
  const first = await sbSelect<{ uid: string | null; pi_username: string | null; created_at: string | null }>(
    'hangang_fan_posts',
    `select=id,uid,pi_username,created_at&hidden=eq.false&zone=eq.${encodeURIComponent(ref.key)}&order=created_at.asc&limit=1`
  );
  if (!first.ok) return { uid: '', name: '' };
  const row = (first.data ?? [])[0];
  return { uid: row?.uid ?? '', name: row?.pi_username ?? '' };
}

/** 원장의 살아 있는 행 중 최고 level(없으면 0) + 만료일. */
function bestActive(rows: EntitlementRow[], key: string, now: number): { level: number; expiresAt: string | null } {
  let level = 0;
  let expiresAt: string | null = null;
  for (const row of rows) {
    if (row.entitlement_key !== key) continue;
    if (!isEntitlementActive(row, now)) continue;
    const lvl = Number(row.level ?? 1) || 1;
    if (lvl > level) {
      level = lvl;
      expiresAt = row.expires_at;
    }
  }
  return { level, expiresAt };
}

/** 내 마패 등급 — uid 또는 닉네임으로 찾는다(앱별 uid 차이 흡수). */
export async function mapaeLevelOf(uid: string, username: string, now = Date.now()): Promise<number> {
  if (!supabaseConfigured() || !uid) return 0;
  const who = [`uid.eq.${encodeURIComponent(likeText(uid))}`];
  if (username) who.push(`username.eq.${encodeURIComponent(likeText(username))}`);
  const rows = await sbSelect<EntitlementRow>(
    'user_entitlements',
    `select=${ENT_COLUMNS}&entitlement_key=eq.kedheon.mapae&or=(${who.join(',')})&limit=50`
  );
  if (!rows.ok) return 0;
  return bestActive(rows.data ?? [], 'kedheon.mapae', now).level;
}

/** 누적 BEOM — 원장을 못 읽으면 null(0 으로 속이지 않는다). */
export async function beomTotalOf(uid: string): Promise<number | null> {
  if (!supabaseConfigured() || !uid) return null;
  const sum = await sbSum('beom_logs', 'delta', `uid=eq.${encodeURIComponent(likeText(uid))}`);
  return sum.ok ? sum.sum : null;
}

/** Kedheon.pi Pass 활성 여부(Hangang uid → pass_app_links). 읽기 전용. */
export async function passActiveOf(uid: string, username: string, now = Date.now()): Promise<boolean> {
  if (!supabaseConfigured() || !uid) return false;
  const found = await lookupAccount('hangang', uid, username || 'pioneer');
  if (!found.ok || !found.account) return false;
  return isPassActive(found.account.pass_expires_at, now);
}

/** 사람의 등급 신호(마패·BEOM·Pass). */
export async function viewerSignals(uid: string, username: string, now = Date.now()): Promise<GradeSignals> {
  if (!uid) return EMPTY_SIGNALS;
  const [mapaeLevel, beomTotal, passActive] = await Promise.all([
    mapaeLevelOf(uid, username, now),
    beomTotalOf(uid),
    passActiveOf(uid, username, now)
  ]);
  return { mapaeLevel, beomTotal, passActive };
}

/** 그 방의 살아 있는 권한(입장권·개설권) — uid 또는 닉네임으로 찾는다. */
export async function roomEntitlementOf(
  key: string,
  uid: string,
  username: string,
  entKey: 'hangang.fanroom' | 'hangang.fanroom.open',
  now = Date.now()
): Promise<{ level: number; expiresAt: string | null }> {
  if (!supabaseConfigured() || !uid) return { level: 0, expiresAt: null };
  const who = [`uid.eq.${encodeURIComponent(likeText(uid))}`];
  if (username) who.push(`username.eq.${encodeURIComponent(likeText(username))}`);
  const rows = await sbSelect<EntitlementRow>(
    'user_entitlements',
    `select=${ENT_COLUMNS}&entitlement_key=eq.${encodeURIComponent(entKey)}&scope=eq.${encodeURIComponent(
      key
    )}&or=(${who.join(',')})&limit=20`
  );
  if (!rows.ok) return { level: 0, expiresAt: null };
  return bestActive(rows.data ?? [], entKey, now);
}

export interface RoomAccess {
  meta: RoomMeta | null;
  premium: boolean;
  host: { uid: string; name: string };
  isHost: boolean;
  signals: GradeSignals;
  paid: { level: number; expiresAt: string | null };
  decision: AccessDecision;
}

/** 방 하나의 권한 판정 — 글·댓글 쓰기 전에 서버가 부른다. */
export async function roomAccessFor(
  ref: RoomRef,
  viewer: { uid: string; username: string },
  now = Date.now()
): Promise<RoomAccess> {
  const meta = await roomMetaOf(ref);
  const premium = isPremiumRoom(meta, now);
  const host = await hostInfoOf(ref, meta);
  const isHost = Boolean(viewer.uid) && host.uid === viewer.uid;

  /* 무료 방 + 방장이면 등급·원장을 읽을 이유가 없다(읽기 한 번 줄인다). */
  if (!premium || isHost) {
    return {
      meta,
      premium,
      host,
      isHost,
      signals: EMPTY_SIGNALS,
      paid: { level: 0, expiresAt: null },
      decision: judgeRoomAccess({ premium, isHost, paidLevel: 0, signals: EMPTY_SIGNALS })
    };
  }

  const [signals, paid] = await Promise.all([
    viewerSignals(viewer.uid, viewer.username, now),
    roomEntitlementOf(ref.key, viewer.uid, viewer.username, 'hangang.fanroom', now)
  ]);
  return {
    meta,
    premium,
    host,
    isHost,
    signals,
    paid,
    decision: judgeRoomAccess({ premium, isHost, paidLevel: paid.level, signals })
  };
}

export interface LedgerState {
  /** 권한 원장(user_entitlements) */
  entitlements: 'ready' | 'not_ready' | 'unconfigured' | 'error';
  /** 결제 원장(pay_events) */
  payEvents: 'ready' | 'not_ready' | 'unconfigured' | 'error';
  /** 둘 다 준비됐을 때만 true — 이때만 결제창을 연다 */
  ready: boolean;
}

/** 결제 두 원장의 준비 상태 — 화면이 '준비 중'(돈 안 나감)을 정직하게 안내하는 근거. */
export async function ledgerStateOf(): Promise<LedgerState> {
  if (!supabaseConfigured()) return { entitlements: 'unconfigured', payEvents: 'unconfigured', ready: false };
  const ent = await entitlementsReady();
  const pay = await sbSelect<{ id: string }>('pay_events', 'select=id&limit=1');
  const payState: LedgerState['payEvents'] = pay.ok
    ? 'ready'
    : isMissingEntitlementObject(pay.status, pay.error)
      ? 'not_ready'
      : 'error';
  return {
    entitlements: ent.state,
    payEvents: payState,
    ready: ent.state === 'ready' && payState === 'ready'
  };
}

/** 방 안 글 행이 그 방의 것인지(라우트가 DB 상위 집합을 한 번 더 거른다). */
export function filterRoomRows<T extends { zone: string | null; topic: string | null }>(ref: RoomRef, rows: T[]): T[] {
  return rows.filter(row => rowInRoom(ref, row));
}

/** 방 열쇠가 이미 쓰이는가(글·방 정보 어느 쪽이든) — 개설 중복 방지. */
export async function roomKeyTaken(key: string): Promise<boolean> {
  if (!supabaseConfigured()) return true;
  const ref = parseRoom(key);
  const [posts, meta] = await Promise.all([
    sbSelect<{ id: number }>('hangang_fan_posts', `${roomRowFilterParam(ref)}&select=id&limit=1`),
    sbSelect<{ id: number }>('hangang_fan_posts', `select=id&zone=eq.${encodeURIComponent(roomMetaZone(key))}&limit=1`)
  ]);
  if (posts.ok && (posts.data ?? []).length > 0) return true;
  if (meta.ok && (meta.data ?? []).length > 0) return true;
  return false;
}

/**
 * `roomRowFilter` 를 실제 쿼리 문자열로 — 목록·방 안·개설 중복 검사가 **같은 조건**을 쓴다.
 * PostgREST 에는 값 부분만 퍼센트 인코딩해 넘긴다(연산자·괄호는 그대로).
 */
export function roomRowFilterParam(ref: RoomRef): string {
  const raw = roomRowFilter(ref);
  const at = raw.indexOf('=');
  if (at < 0) return raw;
  return `${raw.slice(0, at)}=${encodeURIComponent(raw.slice(at + 1))}`;
}
