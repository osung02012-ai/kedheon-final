/* ------------------------------------------------------------------
 * Hangang — 🔐 팬방 접근 규칙 (등급 무료 경로 + Pi 유료 경로)
 *
 *  원칙
 *   · **읽기는 누구나.** 글을 쓰고·댓글을 달고·부스트하는 지점만 잠근다.
 *   · 잠그는 방은 하나뿐이다 — 개설자가 연 **프리미엄 방**(열린 뒤 30일).
 *     기존 7개 주제 방(국가 × 주제)은 지금처럼 무료다(앱의 앞문을 막지 않는다).
 *   · 여는 길은 두 가지, 둘 다 열어 둔다.
 *       ① 등급 무료  — 마패 등급 ≥ 3 · Kedheon.pi Pass 활성 · 누적 BEOM ≥ 500 중 하나
 *       ② Pi 결제    — 입장 hangang_fanroom(0.5 π · 7일/방) · 개설 hangang_fanroom_open(1 π · 30일/방)
 *   · 숫자는 아래 상수 하나에만 있다(주군이 조정하면 화면·서버가 같이 움직인다).
 *     단가·기간은 `app/lib/registry/products.ts` 의 상품 정본과 같아야 한다 — 테스트가 대조한다.
 *   · 원장(user_entitlements)·Pi 결제가 준비되지 않은 동안에는 **결제창을 열지 않고**
 *     '준비 중'(돈 안 나감)을 그대로 안내한다. 판정은 서버가 하고, 화면은 그 결과만 그린다.
 * ------------------------------------------------------------------ */

import { CUSTOM_TOPIC, type RoomMeta, isPremiumRoom, type RoomTopic } from './fanroom';

export const FANROOM_ACCESS = {
  /** 등급 무료 경로 — 이 중 하나만 맞아도 결제 없이 열린다. */
  freeMapaeLevel: 3,
  freeBeomTotal: 500,
  passGrantsFree: true,
  /** 유료 경로(products.ts 의 hangang_fanroom · hangang_fanroom_open 과 같은 값) */
  entryPi: 0.5,
  entryDays: 7,
  openPi: 1,
  openDays: 30,
  /** 개설한 방이 '프리미엄 방'으로 유지되는 기간 */
  premiumDays: 30
} as const;

/** 사람이 가진 신호 — 서버가 원장·BEOM·Pass 에서 읽어 넘긴다. */
export interface GradeSignals {
  /** 살아 있는 kedheon.mapae 최고 등급(없으면 0) */
  mapaeLevel: number;
  /** 누적 BEOM(원장을 못 읽으면 null — '모름'과 '0'을 섞지 않는다) */
  beomTotal: number | null;
  passActive: boolean;
}

export const EMPTY_SIGNALS: GradeSignals = { mapaeLevel: 0, beomTotal: null, passActive: false };

export type FreePath = 'mapae' | 'pass' | 'beom';

/** 지금 충족한 무료 경로들(비어 있으면 등급 경로 없음). */
export function freePathsOf(signals: GradeSignals, cfg = FANROOM_ACCESS): FreePath[] {
  const out: FreePath[] = [];
  if (signals.mapaeLevel >= cfg.freeMapaeLevel) out.push('mapae');
  if (cfg.passGrantsFree && signals.passActive) out.push('pass');
  if (signals.beomTotal !== null && signals.beomTotal >= cfg.freeBeomTotal) out.push('beom');
  return out;
}

export type AccessReason = 'free_room' | 'host' | 'paid' | FreePath | 'locked';

export interface AccessDecision {
  /** 이 방에 글·댓글을 쓸 수 있는가 */
  canWrite: boolean;
  reason: AccessReason;
  /** 등급 무료 경로로 열리는가(서버가 판정해 화면에 그대로 보여 준다) */
  freePaths: FreePath[];
}

/**
 * 방 하나의 쓰기 권한 판정(순수 함수).
 *  · 무료 방           → 누구나
 *  · 프리미엄 방       → 방장 · 입장권 보유자 · 등급 충족자
 */
export function judgeRoomAccess(input: {
  premium: boolean;
  isHost: boolean;
  /** 살아 있는 hangang.fanroom(그 방) 레벨 — 없으면 0 */
  paidLevel: number;
  signals: GradeSignals;
  cfg?: typeof FANROOM_ACCESS;
}): AccessDecision {
  const freePaths = freePathsOf(input.signals, input.cfg ?? FANROOM_ACCESS);
  if (!input.premium) return { canWrite: true, reason: 'free_room', freePaths };
  if (input.isHost) return { canWrite: true, reason: 'host', freePaths };
  if (input.paidLevel > 0) return { canWrite: true, reason: 'paid', freePaths };
  if (freePaths.length > 0) return { canWrite: true, reason: freePaths[0], freePaths };
  return { canWrite: false, reason: 'locked', freePaths };
}

/** 방 정보 → 화면에 내려도 되는 모양(개설자 uid 는 빼고 이름만). */
export interface RoomMetaView {
  named: boolean;
  name: string;
  topic: RoomTopic;
  hostName: string;
  premium: boolean;
  until: string | null;
  via: 'grade' | 'pi' | null;
}

export function roomMetaView(meta: RoomMeta | null | undefined, now = Date.now()): RoomMetaView {
  const premium = isPremiumRoom(meta, now);
  return {
    named: Boolean(meta),
    name: meta?.name ?? '',
    topic: meta?.topic ?? CUSTOM_TOPIC,
    hostName: meta?.hostName ?? '',
    premium,
    until: meta?.until ?? null,
    via: meta?.via ?? null
  };
}

/* ── 방장 통제(모더레이션) 판정 ───────────────────────────────
 *  숨김은 글에만 있다 — 댓글 행은 hidden=true 가 저장 형식이라 숨길 수 없다(삭제만).
 *  방장을 정하는 첫 글을 숨기면 방장이 바뀌므로 숨김을 막는다(삭제로 처리).
 *  작성자 본인은 자기 글·댓글을 삭제할 수 있다(방장이 아니어도).
 * ------------------------------------------------------------- */

export type ModerationTarget = 'post' | 'comment';
export type ModerationAction = 'hide' | 'unhide' | 'delete';

export type ModerationVerdict =
  | { allowed: true }
  | { allowed: false; code: 'not_host' | 'unsupported' | 'host_post' };

export function judgeModeration(input: {
  target: ModerationTarget;
  action: ModerationAction;
  isHost: boolean;
  isAuthor: boolean;
  /** 그 글이 지금 방장을 정하고 있는 첫 글인가(방 정보가 없는 방만) */
  isFirstHostPost: boolean;
}): ModerationVerdict {
  if (input.target === 'comment' && input.action !== 'delete') return { allowed: false, code: 'unsupported' };
  if (!input.isHost && !(input.isAuthor && input.action === 'delete')) return { allowed: false, code: 'not_host' };
  if (input.action === 'hide' && input.isFirstHostPost) return { allowed: false, code: 'host_post' };
  return { allowed: true };
}
