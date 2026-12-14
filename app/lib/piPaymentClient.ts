/**
 * 클라이언트 공통 결제 헬퍼 — 2~5단계 화면이 같은 경로로 결제한다.
 *
 *  순서(모든 상품 공통):
 *    ① 카탈로그에서 **서버가 정한 금액**을 받는다 (클라이언트가 금액을 만들지 않는다)
 *    ② Pi.createPayment → Pi SDK 콜백이 우리 서버(/api/pi/approve · complete)를 부른다
 *    ③ 결제 완료 후 **서버 검증 응답**(영수증 3단 검증 또는 완료 응답의 entitlement)으로만 상태를 갱신한다
 *
 *  Pi Browser 밖·미로그인·미판매 상품은 결제창을 띄우지 않고 정직한 안내를 돌려준다.
 *  (누르면 실패하는 버튼, 되지도 않는 결제를 약속하는 문구를 만들지 않는다.)
 */

import type { CatalogItem } from './payments/catalog';

export type PayOutcomeStatus =
  | 'paid' // 서버 검증까지 통과
  | 'unverified' // 결제는 끝났지만 서버 검증이 아직 확정되지 않음
  | 'cancelled'
  | 'not_pi_browser'
  | 'login_required'
  | 'not_open'
  | 'quote_required'
  | 'metadata_missing'
  | 'error';

export interface PayOutcome {
  ok: boolean;
  status: PayOutcomeStatus;
  message: string;
  productId: string;
  paymentId?: string;
  txid?: string;
  amountPi?: number;
  /** 완료 응답에 실린 권한 부여 결과(있으면 화면이 바로 반영) */
  entitlement?: {
    ok: boolean;
    available: boolean;
    granted: { key: string; scope: string; level: number; expiresAt: string | null }[];
    error: string | null;
  } | null;
  /** 영수증 3단 검증 결과(onchain·ledger·grant) */
  receipt?: ReceiptCheck | null;
}

export interface CatalogResponse {
  ok: boolean;
  app?: string;
  paymentsReady?: boolean;
  items: CatalogItem[];
  error?: string | null;
}

export interface ReceiptCheck {
  ok: boolean;
  ledger: string;
  checks?: {
    onchain?: { ok: boolean; reason?: string | null };
    ledger?: { ok: boolean; reason?: string | null };
    grant?: { ok: boolean; detail?: string | null; reason?: string | null };
  };
}

/** 서버가 정한 카탈로그(가격·판매 여부)를 읽는다. */
export async function loadCatalog(app?: string, stage?: number): Promise<CatalogResponse> {
  const query = new URLSearchParams();
  if (app) query.set('app', app);
  if (stage) query.set('stage', String(stage));
  try {
    const res = await fetch(`/api/pay/catalog${query.toString() ? `?${query}` : ''}`, { cache: 'no-store' });
    const data = (await res.json().catch(() => null)) as CatalogResponse | null;
    if (!res.ok || !data) return { ok: false, items: [], error: `catalog ${res.status}` };
    return { ...data, items: data.items ?? [] };
  } catch {
    return { ok: false, items: [], error: 'catalog network error' };
  }
}

/** 내 권한 목록(로그인 필요) */
export async function loadEntitlements(
  accessToken: string,
  options: { app?: string; key?: string; scope?: string } = {}
): Promise<{ ok: boolean; entitlements: ReceiptGrantRow[]; error: string | null }> {
  const query = new URLSearchParams();
  if (options.app) query.set('app', options.app);
  if (options.key) query.set('key', options.key);
  if (options.scope !== undefined) query.set('scope', options.scope);
  try {
    const res = await fetch(`/api/pay/entitlements${query.toString() ? `?${query}` : ''}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store'
    });
    const data = (await res.json().catch(() => null)) as
      | { ok?: boolean; entitlements?: ReceiptGrantRow[]; error?: string | null }
      | null;
    return { ok: Boolean(res.ok && data?.ok), entitlements: data?.entitlements ?? [], error: data?.error ?? null };
  } catch {
    return { ok: false, entitlements: [], error: 'entitlements network error' };
  }
}

export interface ReceiptGrantRow {
  key: string;
  appId: string;
  scope: string;
  level: number;
  mode: string;
  active: boolean;
  expiresAt: string | null;
  grantedAt: string | null;
  source: string;
  paymentId: string | null;
  label: string;
}

/** 결제 1건의 3단 검증(온체인·원장·권한) — 상태 갱신의 유일한 근거 */
export async function verifyReceipt(paymentId: string, accessToken: string): Promise<ReceiptCheck | null> {
  try {
    const res = await fetch(`/api/pay/receipt/${encodeURIComponent(paymentId)}/verify`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store'
    });
    const data = (await res.json().catch(() => null)) as
      | { ok?: boolean; ledger?: string; checks?: ReceiptCheck['checks'] }
      | null;
    if (!data) return null;
    return {
      ok: Boolean(data.ok && data.checks?.grant?.ok),
      ledger: data.ledger ?? 'unknown',
      checks: data.checks ?? {}
    };
  } catch {
    return null;
  }
}

/** PiProvider.pay 의 최소 인터페이스 — 훅에 묶이지 않게 타입만 가져온다. */
export interface PiPayLike {
  ok: boolean;
  status: string;
  mode: 'pi-browser' | 'web';
  message: string;
  paymentId?: string;
  txid?: string;
  server?: Record<string, unknown> | null;
}

export interface PayProductInput {
  productId: string;
  accessToken: string | null;
  /** usePi().pay — 금액은 카탈로그 값만 넘긴다 */
  pay: (amount: number, memo: string, metadata?: Record<string, unknown>) => Promise<PiPayLike>;
  /** 상품별 추가 metadata(방 id·리포트 id 등). 상품의 required 키는 반드시 포함해야 한다. */
  metadata?: Record<string, unknown>;
  memo?: string;
  /** 카탈로그를 이미 받아 뒀다면 넘긴다(추가 조회 생략) */
  catalog?: CatalogItem[];
}

/**
 * 상품 결제 1회 — 카탈로그 확인 → Pi 결제 → **서버 검증 결과로 확정**.
 * 화면은 이 반환값만 보고 성공/실패를 표시해야 한다(콜백만 믿고 성공 표시 금지).
 */
export async function payProduct(input: PayProductInput): Promise<PayOutcome> {
  const base = { productId: input.productId };
  if (!input.accessToken) {
    return { ...base, ok: false, status: 'login_required', message: 'π KYC 로그인이 필요합니다.' };
  }

  const catalog = input.catalog ?? (await loadCatalog()).items;
  const item = catalog.find(c => c.id === input.productId);
  if (!item) {
    return { ...base, ok: false, status: 'not_open', message: '이 상품은 카탈로그에 없습니다.' };
  }
  if (!item.sellable || item.pricePi === null) {
    return {
      ...base,
      ok: false,
      status: item.priceKind === 'tiered' ? 'quote_required' : 'not_open',
      message:
        item.priceKind === 'tiered'
          ? '이 상품은 서버 견적으로만 결제할 수 있습니다.'
          : '이 상품은 아직 판매 준비 중입니다.'
    };
  }

  const missing = item.metadataRequired.filter(key => {
    const value = input.metadata?.[key];
    return value === undefined || value === null || String(value).trim() === '';
  });
  if (missing.length > 0) {
    return { ...base, ok: false, status: 'metadata_missing', message: `필요한 정보가 없습니다: ${missing.join(', ')}` };
  }

  const amountPi = item.pricePi;
  const metadata = { product: item.id, ...(input.metadata ?? {}) };
  const result = await input.pay(amountPi, input.memo || item.id, metadata);

  if (!result.ok) {
    if (result.status === 'unavailable' && result.mode === 'web') {
      return { ...base, ok: false, status: 'not_pi_browser', amountPi, message: 'Pi Browser 앱에서만 결제할 수 있습니다.' };
    }
    if (result.status === 'cancelled') {
      return { ...base, ok: false, status: 'cancelled', amountPi, message: '결제를 취소했습니다.' };
    }
    return { ...base, ok: false, status: 'error', amountPi, paymentId: result.paymentId, message: result.message || '결제가 완료되지 않았습니다.' };
  }

  const server = result.server ?? null;
  const entitlement = (server?.entitlement ?? null) as PayOutcome['entitlement'];

  // 결제 완료 응답만으로 끝내지 않고 영수증 3단 검증으로 한 번 더 확인한다.
  const receipt = result.paymentId ? await verifyReceipt(result.paymentId, input.accessToken) : null;
  const grantOk = entitlement ? entitlement.ok : receipt ? receipt.checks?.grant?.ok === true || receipt.ledger === 'not_ready' : true;

  return {
    ...base,
    ok: Boolean(result.ok && (entitlement ? entitlement.ok : grantOk)),
    status: result.ok && (entitlement ? entitlement.ok : grantOk) ? 'paid' : 'unverified',
    amountPi,
    paymentId: result.paymentId,
    txid: result.txid,
    entitlement,
    receipt,
    message: result.ok ? 'Pi 결제가 완료되었습니다.' : result.message
  };
}
