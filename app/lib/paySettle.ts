/**
 * 결제 정산 디스패처 — 모든 Pi 결제가 지나가는 단일 원장 `pay_events`
 *
 *  원칙 (docs/PASS_AND_PAYMENT_ARCHITECTURE.md §2.3)
 *    · 1결제 = 1행. `payment_id UNIQUE` 가 최종 방어(멱등).
 *    · 상품 효과(pass +30일 / escrow 보관 / boost 표식 / qr 수취인 귀속)는 approve·complete 쪽에서
 *      일어나고, 여기서는 **결제의 사실**을 남긴다. 효과 실패가 결제 사실을 지우지 않는다.
 *    · `pay_events` 테이블이 아직 없으면(마이그레이션 전) 예외를 던지지 않고 tableMissing:true 로 끝난다.
 *      호출부는 이 값을 무시하고 기존 결제 흐름을 그대로 계속한다 → 어떤 경우에도 500 으로 죽지 않는다.
 */

import { sbSelect, sbUpsert, supabaseConfigured } from './supabaseAdmin';
import { passAppIdOf } from './piAppContext';
import { lookupAccount } from './passServer';
import type { AppId, ProductDef, ProductKind } from './registry/types';

export type PayEventStatus =
  | 'created'
  | 'approved'
  | 'completed'
  | 'held'
  | 'refund_pending'
  | 'refunded'
  | 'released'
  | 'cancelled'
  | 'failed';

export interface PayEventRow {
  id: string;
  receipt_no: number | string | null;
  app_id: string;
  product_id: string;
  kind: string;
  account_id: string | null;
  uid: string;
  username: string | null;
  payment_id: string | null;
  quote_id: string | null;
  txid: string | null;
  amount_pi: number | string | null;
  network: string | null;
  direction: string | null;
  status: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string | null;
  completed_at: string | null;
  verified_at: string | null;
}

const PAY_EVENT_COLUMNS =
  'id,receipt_no,app_id,product_id,kind,account_id,uid,username,payment_id,quote_id,txid,amount_pi,network,direction,status,metadata,created_at,completed_at,verified_at';

/** 테이블이 없는 상태(마이그레이션 전)인지 — 42P01·PGRST205·schema cache */
export function isMissingPayEvents(status: number, error: string | null): boolean {
  if (status === 404) return true;
  const m = (error || '').toLowerCase();
  return (
    m.includes('42p01') ||
    m.includes('does not exist') ||
    m.includes('schema cache') ||
    m.includes('pgrst205')
  );
}

export type SettleEffect = 'pass' | 'escrow' | 'boost' | 'qr' | 'donation' | 'entitlement' | 'none';

export interface SettleInput {
  app: AppId;
  product: ProductDef;
  paymentId: string;
  txid?: string | null;
  uid: string;
  username: string;
  amountPi: number;
  network?: string | null;
  quoteId?: string | null;
  accountId?: string | null;
  /** approve 단계인지 complete(거래 검증) 단계인지 */
  stage: 'approve' | 'complete';
  metadata?: Record<string, unknown>;
}

export interface SettleResult {
  ok: boolean;
  tableMissing: boolean;
  eventId: string | null;
  receiptNo: number | null;
  status: PayEventStatus;
  effect: SettleEffect;
  error: string | null;
}

function effectOf(kind: ProductKind): SettleEffect {
  if (kind === 'pass') return 'pass';
  if (kind === 'escrow') return 'escrow';
  if (kind === 'boost') return 'boost';
  if (kind === 'qr') return 'qr';
  if (kind === 'donation') return 'donation';
  if (kind === 'entitlement') return 'entitlement';
  return 'none';
}

function statusOf(kind: ProductKind, stage: 'approve' | 'complete'): PayEventStatus {
  if (stage === 'approve') return 'approved';
  // 에스크로는 결제가 끝나도 우리가 보관한다 → held. 나머지는 completed.
  return kind === 'escrow' ? 'held' : 'completed';
}

/** 패스 계정이 있으면 pay_events 에 붙인다(없으면 null — 결제 자체는 그대로 기록). */
async function resolveAccountId(app: AppId, uid: string, username: string): Promise<string | null> {
  if (!passAppIdOf(app)) return null;
  try {
    const lookup = await lookupAccount(app, uid, username, true);
    return lookup.account?.id ?? null;
  } catch {
    return null;
  }
}

/**
 * 한 결제를 원장에 남긴다(멱등). 같은 paymentId 로 다시 불리면 행을 갱신한다.
 * DB 미적용·미설정 상태에서는 tableMissing:true 로 조용히 끝난다.
 */
export async function pay_settle(input: SettleInput): Promise<SettleResult> {
  const status = statusOf(input.product.kind, input.stage);
  const effect = effectOf(input.product.kind);
  const base: SettleResult = {
    ok: false,
    tableMissing: false,
    eventId: null,
    receiptNo: null,
    status,
    effect,
    error: null
  };

  if (!supabaseConfigured()) return { ...base, tableMissing: true, error: 'supabase not configured' };

  const accountId = input.accountId ?? (await resolveAccountId(input.app, input.uid, input.username));
  const now = new Date().toISOString();

  const row: Record<string, unknown> = {
    app_id: input.app,
    product_id: input.product.id,
    kind: input.product.kind,
    account_id: accountId,
    uid: input.uid,
    username: input.username || null,
    payment_id: input.paymentId,
    quote_id: input.quoteId ?? null,
    txid: input.txid ?? null,
    amount_pi: input.amountPi,
    network: (input.network || 'mainnet').toLowerCase() === 'testnet' ? 'testnet' : 'mainnet',
    direction: 'u2a',
    status,
    metadata: {
      ...(input.metadata ?? {}),
      productId: input.product.id,
      settlement: input.product.settlement
    }
  };
  if (input.stage === 'complete') {
    row.completed_at = now;
    row.verified_at = now;
  }

  const written = await sbUpsert<PayEventRow>('pay_events', row, 'payment_id');
  if (!written.ok) {
    const missing = isMissingPayEvents(written.status, written.error);
    if (!missing) console.error('[paySettle] pay_events write failed', { status: written.status, error: written.error });
    return { ...base, tableMissing: missing, error: written.error };
  }

  const saved = Array.isArray(written.data) ? written.data[0] : null;
  return {
    ok: true,
    tableMissing: false,
    eventId: saved?.id ?? null,
    receiptNo: saved?.receipt_no === null || saved?.receipt_no === undefined ? null : Number(saved.receipt_no),
    status,
    effect,
    error: null
  };
}

/** 영수증 검증용 — payment_id 로 원장 1행 */
export async function findPayEvent(paymentId: string): Promise<{ ok: boolean; tableMissing: boolean; row: PayEventRow | null; error: string | null }> {
  if (!supabaseConfigured()) return { ok: false, tableMissing: true, row: null, error: 'supabase not configured' };
  const res = await sbSelect<PayEventRow>(
    'pay_events',
    `select=${PAY_EVENT_COLUMNS}&payment_id=eq.${encodeURIComponent(paymentId)}&limit=1`
  );
  if (!res.ok) {
    return { ok: false, tableMissing: isMissingPayEvents(res.status, res.error), row: null, error: res.error };
  }
  return { ok: true, tableMissing: false, row: (res.data ?? [])[0] ?? null, error: null };
}

/** 허브 결제 내역 — 계정 기준(없으면 uid 목록 기준) */
export async function listPayEvents(args: {
  accountId?: string | null;
  uids?: string[];
  limit?: number;
}): Promise<{ ok: boolean; tableMissing: boolean; rows: PayEventRow[]; error: string | null }> {
  if (!supabaseConfigured()) return { ok: false, tableMissing: true, rows: [], error: 'supabase not configured' };
  const limit = Math.min(Math.max(args.limit ?? 50, 1), 200);
  let filter = '';
  if (args.accountId) {
    filter = `account_id=eq.${encodeURIComponent(args.accountId)}`;
  } else if (args.uids && args.uids.length > 0) {
    const list = args.uids.map(u => `"${u.replace(/["\\]/g, '')}"`).join(',');
    filter = `uid=in.(${list})`;
  } else {
    return { ok: true, tableMissing: false, rows: [], error: null };
  }
  const res = await sbSelect<PayEventRow>(
    'pay_events',
    `select=${PAY_EVENT_COLUMNS}&${filter}&order=created_at.desc&limit=${limit}`
  );
  if (!res.ok) {
    return { ok: false, tableMissing: isMissingPayEvents(res.status, res.error), rows: [], error: res.error };
  }
  return { ok: true, tableMissing: false, rows: res.data ?? [], error: null };
}
