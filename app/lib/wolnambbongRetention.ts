/**
 * 월남뽕 리텐션(보너스) 규칙 — Pi 로그인 전용 · 계정 기준 1회 · KST 하루 1회
 * ----------------------------------------------------------------------------
 *  · 2026-12-12 주군 확정안: 익명 유저에게는 보너스를 주지 않는다. 보너스(최초 로그인 ·
 *    일일 출석/부활)는 **Pi 실인증(piVerified)** 유저에게만, **계정(Pi 유저명 정규화)** 기준으로
 *    지급한다. 기기·브라우저·캐시를 바꿔도 같은 계정이면 다시 받을 수 없다.
 *  · 지급 판정은 언제나 서버가 한다. 클라이언트가 보낸 `verified`, 로컬 시간, localStorage 는
 *    판정에 쓰지 않는다. 클라이언트가 보내는 `chips`·`ante` 는 **문구(부활/출석) 선택용**일 뿐,
 *    지급 여부·금액에는 영향이 없다.
 *  · 멱등: 같은 날 같은 종류의 두 번째 요청은 지급하지 않고 `already_claimed`(또는 최초 보너스는
 *    `already_granted`)를 돌려준다. 최종 방어는 DB 의 `wnb_chip_grants.grant_key UNIQUE` 이고,
 *    그 앞에서 계정별 advisory lock 이 동시 요청을 한 줄로 세운다(마이그레이션 2026-12-12).
 *  · 금액은 설정값이다(환경변수 → 없으면 기본값). 시작 칩 50,000 의 50% / 30%.
 *  · 이 파일은 프레임워크에 기대지 않는 순수 로직만 담는다 — 라우트는 여기에 DB 어댑터만 끼운다.
 *    (그래서 `tests/wnb_retention_test.js` 가 Next 없이 같은 규칙을 그대로 검증한다.)
 *  · 환금성 없음: 보너스 칩도 무료 활동 점수다. 현금화·양도·환전할 수 없다.
 */

export type BonusKind = 'login' | 'daily';

/** 문구 선택 결과 — 클라이언트는 이 키로 현재 언어의 문장을 고른다 */
export type BonusCopy = 'login' | 'revive' | 'attendance' | 'claimed';

export interface RetentionConfig {
  /** 최초 Pi 로그인 보너스 (기본 25,000 = 시작 칩 50,000 의 50%) */
  loginBonus: number;
  /** 일일 출석·부활 칩 (기본 15,000 = 시작 칩의 30%) */
  dailyBonus: number;
}

export const RETENTION_ENV = {
  login: 'WNB_PI_LOGIN_BONUS',
  daily: 'WNB_DAILY_BONUS'
} as const;

export const DEFAULT_LOGIN_BONUS = 25_000;
export const DEFAULT_DAILY_BONUS = 15_000;

/** 금액 안전 범위 — 오타(0·음수·거대값)로 칩 경제가 무너지지 않게 자른다 */
export const BONUS_MIN = 1_000;
export const BONUS_MAX = 500_000;

/** 지급 종류별 DB 라벨 — 마이그레이션의 check 제약과 같은 값 */
export const KIND_LABEL: Record<BonusKind, string> = {
  login: 'pi_login',
  daily: 'daily'
};

function clampAmount(value: unknown, fallback: number): number {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(BONUS_MAX, Math.max(BONUS_MIN, n));
}

/** 환경변수에서 금액을 읽는다. 값이 없거나 망가졌으면 기본값. */
export function retentionConfig(env: Record<string, string | undefined> = {}): RetentionConfig {
  return {
    loginBonus: clampAmount(env[RETENTION_ENV.login], DEFAULT_LOGIN_BONUS),
    dailyBonus: clampAmount(env[RETENTION_ENV.daily], DEFAULT_DAILY_BONUS)
  };
}

export function bonusAmount(config: RetentionConfig, kind: BonusKind): number {
  return kind === 'login' ? config.loginBonus : config.dailyBonus;
}

/** 한국 시간(Asia/Seoul) 날짜 — 서버·게임·DB 가 같은 기준을 쓴다 */
export function kstDay(nowMs: number | Date = Date.now()): string {
  const ms = typeof nowMs === 'number' ? nowMs : nowMs.getTime();
  if (!Number.isFinite(ms)) return '';
  return new Date(ms + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

/** 한국 시간 'HH:MM' — 수령 시각 표시용 */
export function kstTime(nowMs: number | Date = Date.now()): string {
  const ms = typeof nowMs === 'number' ? nowMs : nowMs.getTime();
  if (!Number.isFinite(ms)) return '';
  return new Date(ms + 9 * 3600 * 1000).toISOString().slice(11, 16);
}

/**
 * Pi 유저명 정규화 — 계정 식별 키.
 *  '@OhSangJo ' 와 'ohsangjo' 는 같은 계정이다. 형식이 아니면 ''(거절).
 */
export function normalizePiKey(username: unknown): string {
  const s = String(username ?? '')
    .replace(/^@+/, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');
  return /^[a-z0-9_.-]{2,32}$/.test(s) ? s : '';
}

/** 기기ID 형식(게임·보드와 같은 규칙) */
export function cleanDevice(value: unknown): string | null {
  const s = String(value ?? '').trim().toLowerCase();
  return /^[a-z0-9]{8,40}$/.test(s) ? s : null;
}

/**
 * 어떤 문장을 보여 줄지 — **문구만** 고른다(지급 판정과 무관).
 *   · 미인증        → 'login'      "Pi 로그인하면 보너스 칩(25,000)과 명예 좌석을 드립니다"
 *   · 오늘 받음     → 'claimed'    "내일 다시 오시면 또 드립니다"
 *   · 칩 < 최소 앤티 → 'revive'     "칩이 부족합니다. 오늘의 부활 칩을 받으세요"
 *   · 그 외         → 'attendance' "오늘의 출석 보너스를 받으세요"
 */
export function bonusCopyKey(input: {
  piVerified: boolean;
  claimedToday: boolean;
  chips?: unknown;
  ante?: unknown;
}): BonusCopy {
  if (!input.piVerified) return 'login';
  if (input.claimedToday) return 'claimed';
  const anteRaw = Math.floor(Number(input.ante));
  const ante = Number.isFinite(anteRaw) && anteRaw > 0 ? anteRaw : 1_000;
  const chipsRaw = Math.floor(Number(input.chips));
  const chips = Number.isFinite(chipsRaw) && chipsRaw > 0 ? chipsRaw : 0;
  return chips < ante ? 'revive' : 'attendance';
}

/** DB(계정 원장) 상태 — 어댑터가 돌려주는 값 */
export interface AccountState {
  /** 정규화된 Pi 유저명(계정 키). 미인증이면 '' */
  piKey: string;
  /** 표시용 Pi 유저명 */
  pi: string;
  piVerified: boolean;
  /** 최초 로그인 보너스 수령 시각(ISO) — null 이면 아직 */
  loginClaimedAt: string | null;
  /** 일일 보너스를 마지막으로 받은 한국 날짜('YYYY-MM-DD') */
  dailyClaimedDay: string | null;
  dailyClaimedAt: string | null;
  /** 이 계정이 지금까지 받은 보너스 합계(서버 원장 기준) */
  bonusTotal: number;
}

export interface ClaimArgs {
  piKey: string;
  pi: string;
  kind: BonusKind;
  amount: number;
  /** 한국 날짜 */
  day: string;
  device: string;
}

export interface ClaimResult {
  granted: boolean;
  reason: 'granted' | 'already_claimed' | 'already_granted' | 'error';
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  bonusTotal: number;
  day: string;
  at: string | null;
}

export interface RetentionStore {
  state(device: string): Promise<AccountState>;
  claim(args: ClaimArgs): Promise<ClaimResult>;
}

/** DB 준비 전(마이그레이션 미적용·연결 실패)을 구분하는 오류 */
export class RetentionUnavailable extends Error {
  constructor(message = 'retention store unavailable') {
    super(message);
    this.name = 'RetentionUnavailable';
  }
}

export type VerifyResult =
  | { ok: true; username: string }
  | { ok: false; status: number; error: string };

export interface ClaimDeps {
  store: RetentionStore;
  /** Pi accessToken 을 Pi Platform API 로 확인 — 있으면 계정을 서버가 확정한다 */
  verifyToken?: (token: string) => Promise<VerifyResult>;
  /** 확인된 계정을 기기와 연결(wnb_pi_link) — 다음 요청은 토큰 없이도 같은 계정으로 인정 */
  linkIdentity?: (device: string, username: string) => Promise<void>;
}

export interface ServiceResult {
  status: number;
  body: Record<string, unknown>;
}

const EMPTY_STATE: AccountState = {
  piKey: '',
  pi: '',
  piVerified: false,
  loginClaimedAt: null,
  dailyClaimedDay: null,
  dailyClaimedAt: null,
  bonusTotal: 0
};

/** 보드/시드 응답에 공통으로 싣는 상태 묶음 */
function stateBody(state: AccountState, config: RetentionConfig, today: string, chips: unknown, ante: unknown) {
  const verified = state.piVerified && Boolean(state.piKey);
  const dailyClaimed = Boolean(state.dailyClaimedDay) && state.dailyClaimedDay === today;
  return {
    ok: true,
    available: true,
    piRequired: !verified,
    pi: verified ? state.pi : '',
    piVerified: verified,
    copy: bonusCopyKey({ piVerified: verified, claimedToday: dailyClaimed, chips, ante }),
    amounts: { login: config.loginBonus, daily: config.dailyBonus },
    login: {
      claimed: Boolean(state.loginClaimedAt),
      claimedAt: state.loginClaimedAt,
      amount: config.loginBonus
    },
    daily: {
      claimed: dailyClaimed,
      day: today,
      amount: config.dailyBonus,
      claimedAt: dailyClaimed ? state.dailyClaimedAt : null
    },
    bonusTotal: Math.max(0, Math.floor(Number(state.bonusTotal) || 0))
  };
}

function numberOr(value: unknown): number | undefined {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) ? n : undefined;
}

/** GET /api/wolnambbong/seed — 로그인 상태·오늘 수령 가능 여부 */
export async function handleBonusState(
  input: { device: unknown; chips?: unknown; ante?: unknown; now?: number; config: RetentionConfig },
  deps: { store: RetentionStore }
): Promise<ServiceResult> {
  const device = cleanDevice(input.device);
  if (!device) return { status: 400, body: { ok: false, error: 'bad_device' } };
  const now = typeof input.now === 'number' ? input.now : Date.now();
  const today = kstDay(now);

  let state: AccountState;
  try {
    state = await deps.store.state(device);
  } catch {
    return { status: 503, body: { ok: false, available: false, error: 'db_unavailable' } };
  }
  return {
    status: 200,
    body: { ...stateBody(state || EMPTY_STATE, input.config, today, input.chips, input.ante), day: today }
  };
}

/**
 * POST /api/wolnambbong/seed — 보너스 수령(로그인 1회 · 일일 1회)
 *   · 익명 요청은 어떤 경우에도 지급하지 않는다(401/403 `pi_required`).
 *   · 같은 날 두 번째 요청은 200 + granted:false + already_claimed (지급 1회 유지).
 */
export async function handleBonusClaim(
  input: {
    device: unknown;
    kind?: unknown;
    token?: unknown;
    chips?: unknown;
    ante?: unknown;
    now?: number;
    config: RetentionConfig;
  },
  deps: ClaimDeps
): Promise<ServiceResult> {
  const device = cleanDevice(input.device);
  if (!device) return { status: 400, body: { ok: false, error: 'bad_device' } };

  const kindRaw = String(input.kind ?? 'daily').trim().toLowerCase();
  const kind: BonusKind = kindRaw === 'login' || kindRaw === 'pi_login' ? 'login' : kindRaw === 'daily' ? 'daily' : 'daily';

  const now = typeof input.now === 'number' ? input.now : Date.now();
  const today = kstDay(now);

  let state: AccountState;
  try {
    state = await deps.store.state(device);
  } catch {
    return { status: 503, body: { ok: false, available: false, error: 'db_unavailable' } };
  }
  const current = state || EMPTY_STATE;

  /* ── 1) 신원 확정 — 서버만 믿는다 ─────────────────────────────────── */
  const token = String(input.token ?? '').trim();
  let verifiedKey = '';
  let displayPi = current.pi;
  if (token && deps.verifyToken) {
    const check = await deps.verifyToken(token);
    if (!check.ok) {
      const status = check.status === 401 ? 401 : check.status === 502 ? 503 : 403;
      return {
        status,
        body: { ok: false, available: true, piRequired: true, error: 'pi_required', detail: check.error }
      };
    }
    verifiedKey = normalizePiKey(check.username);
    if (!verifiedKey) {
      return { status: 403, body: { ok: false, available: true, piRequired: true, error: 'pi_required', detail: 'bad_username' } };
    }
    displayPi = check.username.replace(/^@+/, '').trim().slice(0, 32);
    if (deps.linkIdentity) {
      try {
        await deps.linkIdentity(device, displayPi);
      } catch {
        /* 연결은 보조 — 실패해도 이번 지급은 확인된 토큰으로 진행한다 */
      }
    }
  } else if (current.piVerified && current.piKey) {
    verifiedKey = current.piKey;
  }

  if (!verifiedKey) {
    const declared = Boolean(current.pi) && !current.piVerified;
    return {
      status: declared ? 403 : 401,
      body: {
        ok: false,
        available: true,
        piRequired: true,
        piVerified: false,
        error: 'pi_required',
        detail: declared ? 'pi_unverified' : 'no_pi',
        amounts: { login: input.config.loginBonus, daily: input.config.dailyBonus }
      }
    };
  }

  /* ── 2) 지급 — DB 가 최종 판정(계정 락 + grant_key UNIQUE) ────────── */
  const amount = bonusAmount(input.config, kind);
  let claim: ClaimResult;
  try {
    claim = await deps.store.claim({ piKey: verifiedKey, pi: displayPi || verifiedKey, kind, amount, day: today, device });
  } catch {
    return { status: 503, body: { ok: false, available: false, error: 'db_unavailable' } };
  }

  const granted = claim && claim.granted === true;
  const after: AccountState = {
    piKey: verifiedKey,
    pi: displayPi || verifiedKey,
    piVerified: true,
    loginClaimedAt: kind === 'login' && granted ? claim.at : current.loginClaimedAt,
    dailyClaimedDay: kind === 'daily' && (granted || claim.reason === 'already_claimed') ? today : current.dailyClaimedDay,
    dailyClaimedAt: kind === 'daily' ? (granted ? claim.at : current.dailyClaimedAt) : current.dailyClaimedAt,
    bonusTotal: Math.max(0, Math.floor(Number(claim.bonusTotal) || 0))
  };
  const body = stateBody(after, input.config, today, input.chips, input.ante);
  return {
    status: 200,
    body: {
      ...body,
      day: today,
      grant: {
        kind,
        granted,
        reason: claim?.reason || (granted ? 'granted' : 'error'),
        amount: granted ? Math.max(0, Math.floor(Number(claim.amount) || 0)) : 0,
        balanceBefore: Math.max(0, Math.floor(Number(claim?.balanceBefore) || 0)),
        balanceAfter: Math.max(0, Math.floor(Number(claim?.balanceAfter) || 0)),
        at: claim?.at ?? null
      }
    }
  };
}

/** 라우트가 요청 본문에서 읽은 값을 그대로 넘길 수 있게 하는 얇은 어댑터 */
export function parseClaimBody(raw: unknown): { device: unknown; kind: unknown; chips: unknown; ante: unknown } {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    device: o.device,
    kind: o.kind,
    chips: numberOr(o.chips),
    ante: numberOr(o.ante)
  };
}
