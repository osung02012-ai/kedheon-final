/**
 * FactFilter 4단계 — 유료 지점 3곳의 규칙 정본 (순수 함수 · DB·네트워크 없음)
 *
 *  세 상품의 역할을 **겹치지 않게** 나눈 것이 이 파일의 목적이다.
 *
 *   factfilter_report   2 π    제보 1건의 심층 리포트 열람 (scope = reportId, 영구)
 *   factfilter_seal     0.5 π  무료 하루 한도(100건)를 **넘긴 봉인 1건** (1회분 크레딧, 30일)
 *   factfilter_priority 0.5 π  **비Pass** 이용자의 검증 요청 1건 우선 큐 등록 (1회분 크레딧, 30일)
 *
 *  ── 이중 과금을 막는 규칙 (1단계 §6 의 숙제) ─────────────────────────────
 *   · 봉인은 **무료 한도를 먼저** 쓴다. 한도가 남아 있으면 크레딧을 건드리지도, 팔지도 않는다.
 *     (서버 `POST /api/fact/seal` 이 한도 확인 뒤에만 크레딧을 소모한다)
 *   · 우선 검증은 **Pass 가 있으면 무료**다. Pass 보유자에게는 결제 버튼을 그리지 않고,
 *     서버도 Pass 판정을 먼저 해서 크레딧을 소모하지 않는다.
 *   · 이미 산 크레딧이 남아 있으면 **새로 팔지 않는다** — 남은 것을 먼저 쓰게 한다.
 *   · 리포트 열람은 제보 1건 단위이고, 같은 제보를 두 번 사도 권한 행은 하나다(원장이 멱등).
 *
 *  크레딧의 정체: `user_entitlements` 1행. scope 에 **구매할 때 만든 열쇠**가 들어가므로
 *  한 행 = 한 번 쓸 수 있는 권한이고, 쓰면 status='expired' 로 닫힌다(서버가 compare-and-set).
 *  그래서 "결제했는데 안 쓴 크레딧"이 남아도 사라지지 않고, 같은 열쇠로 두 번 쓰지 못한다.
 */

/** 상품 id — 카탈로그·원장·화면이 같은 문자열을 쓴다. */
export const FACT_PRODUCT = {
  report: 'factfilter_report',
  seal: 'factfilter_seal',
  priority: 'factfilter_priority'
} as const;

export type FactProductId = (typeof FACT_PRODUCT)[keyof typeof FACT_PRODUCT];

/** 화면 표시용 가격(π). 실제 결제 금액은 서버 카탈로그(`products.ts`)가 정본이다. */
export const FACT_PRICE_PI = { report: 2, seal: 0.5, priority: 0.5 } as const;

/** 무료 봉인 하루 한도 — `/api/fact/seal` 의 DAILY_CAP 과 같은 값이어야 한다(테스트가 확인). */
export const SEAL_FREE_DAILY_CAP = 100;

/** 산 크레딧의 유효기간(일). 쓰지 않으면 원장에서 만료된다. */
export const SEAL_CREDIT_DAYS = 30;
export const PRIORITY_CREDIT_DAYS = 30;

/** 원장 entitlement 키(레지스트리와 같은 값) */
export const FACT_ENTITLEMENT = {
  report: 'factfilter.report',
  seal: 'factfilter.seal',
  priority: 'factfilter.priority'
} as const;

/**
 * 크레딧 열쇠 모양 — 클라이언트가 결제 **전에** 만들고 metadata 로 넘긴다.
 *  · 소문자·숫자·하이픈 8~64자. PostgREST 필터에 그대로 들어가므로 특수문자를 두지 않는다.
 *  · 추측 불가(무작위)여야 남의 크레딧 열쇠를 찍어 쓸 수 없다(서버는 uid 까지 함께 본다).
 */
export const CREDIT_KEY_RE = /^[a-z0-9][a-z0-9-]{7,63}$/;

export function creditKeyValid(value: unknown): value is string {
  return typeof value === 'string' && CREDIT_KEY_RE.test(value.trim());
}

/**
 * 크레딧 열쇠 1개 — 예: `seal-3f9a1c2b-…`
 * `random` 을 주면 테스트에서 고정값을 쓸 수 있다(기본은 crypto.randomUUID).
 */
export function newCreditKey(prefix: 'seal' | 'req' = 'seal', random?: () => string): string {
  const rnd = random ?? (() => (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : String(Math.random()).slice(2)));
  const body = rnd()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 48);
  const key = `${prefix}-${body}`;
  // 무작위 값이 비어도 규칙을 깨지 않는다(길이 8 미만이면 0 을 채운다).
  return key.length >= 8 ? key : `seal-${'0'.repeat(8 - key.length)}${key}`;
}

/** 오늘 무료 봉인 사용량 → 남은 수·초과 여부(화면 표시용). */
export interface SealQuota {
  used: number;
  cap: number;
  remaining: number;
  over: boolean;
}

export function sealQuotaOf(used: number, cap: number = SEAL_FREE_DAILY_CAP): SealQuota {
  const safeUsed = Number.isFinite(used) ? Math.max(0, Math.trunc(used)) : 0;
  const safeCap = Number.isFinite(cap) ? Math.max(0, Math.trunc(cap)) : SEAL_FREE_DAILY_CAP;
  return {
    used: safeUsed,
    cap: safeCap,
    remaining: Math.max(0, safeCap - safeUsed),
    over: safeUsed >= safeCap
  };
}

/** 봉인 1건이 지금 어느 길로 나가는가. */
export type SealRoute = 'free' | 'credit' | 'payment_required';

export function sealRouteOf(input: { used: number; cap?: number; credits?: number }): SealRoute {
  const quota = sealQuotaOf(input.used, input.cap);
  if (!quota.over) return 'free';
  return (input.credits ?? 0) > 0 ? 'credit' : 'payment_required';
}

/** 우선 검증 1건이 지금 어느 길로 나가는가. */
export type PriorityRoute = 'pass' | 'credit' | 'standard' | 'payment_required';

export function priorityRouteOf(input: { passActive: boolean; credits?: number }): PriorityRoute {
  if (input.passActive) return 'pass';
  return (input.credits ?? 0) > 0 ? 'credit' : 'payment_required';
}

/**
 * 큐 우선순위 값 — Pass 와 유료 크레딧은 **같은 우선 큐**에 선다(돈을 낸 사람과 Pass 를 산 사람을
 * 서로 줄 세우지 않는다). 일반 접수는 0.
 */
export function priorityLevelOf(route: 'pass' | 'credit' | 'standard'): number {
  return route === 'standard' ? 0 : 1;
}

/** 심층 리포트 열람 판정 — 원장이 준비되지 않았으면 결제도 열람도 없다. */
export type ReportAccess = 'open' | 'payment_required' | 'ledger_not_ready';

export function reportAccessOf(input: { ledgerReady: boolean; entitled: boolean }): ReportAccess {
  if (!input.ledgerReady) return 'ledger_not_ready';
  return input.entitled ? 'open' : 'payment_required';
}

/** 원장 행이 이 크레딧(열쇠)으로 지금 쓸 수 있는 상태인가 — 서버 판정과 같은 규칙의 사본. */
export function creditUsable(row: { entitlement_key?: string | null; scope?: string | null; status?: string | null; expires_at?: string | null }, key: string, scope: string, now = Date.now()): boolean {
  if (row.entitlement_key && row.entitlement_key !== key) return false;
  if ((row.scope ?? '') !== scope) return false;
  if (row.status && row.status !== 'active') return false;
  if (row.expires_at) {
    const t = Date.parse(row.expires_at);
    return Number.isFinite(t) && t > now;
  }
  return true;
}

/** 남은 크레딧 수 — 만료·소모된 행은 세지 않는다. */
export function countCredits(rows: Array<{ entitlement_key?: string | null; status?: string | null; expires_at?: string | null }>, key: string, now = Date.now()): number {
  return rows.filter(row => {
    if (row.entitlement_key && row.entitlement_key !== key) return false;
    if (row.status && row.status !== 'active') return false;
    if (!row.expires_at) return true;
    const t = Date.parse(row.expires_at);
    return Number.isFinite(t) && t > now;
  }).length;
}
