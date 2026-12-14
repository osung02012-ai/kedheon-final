/**
 * 권한 원장(entitlements) — 결제가 연 "쓸 수 있는 범위"를 서버에 남기고 읽는다.
 *
 *  - 지급은 반드시 **결제 검증을 통과한 뒤**(complete + transaction_verified)에만 부른다.
 *  - `payment_id` 멱등: 같은 결제로 두 번 불러도 행은 하나이고, 단계(level)는 내려가지 않는다
 *    (`entitlement_grant` 함수가 greatest 로 합친다).
 *  - 테이블·함수가 아직 없으면(마이그레이션 전) 예외 대신 `available:false` 로 끝난다.
 *    결제 완료 자체는 막지 않는다 — 사용자가 낸 Pi를 원장 준비 상태 때문에 되돌릴 수는 없다.
 *  - 조회는 Pi uid 기준(앱별 uid가 다르다). 권한은 산 앱의 uid 로 남는다.
 */

import { entitlementKeyOf, type EntitlementDef } from '../registry/entitlements';
import { sbRpc, sbSelect, supabaseConfigured } from '../supabaseAdmin';
import type { AppId, ProductDef } from '../registry/types';

export interface GrantSpec {
  key: string;
  def: EntitlementDef;
  scope: string;
  level: number;
  mode: 'level' | 'boolean';
  /** null = 영구 */
  days: number | null;
}

/**
 * 상품 1건이 부여할 권한 목록(순수 함수).
 *  - scope 단위 권한인데 metadata 에 범위 값이 없으면 **지급하지 않는다**(전체 권한 승격 방지).
 */
export function grantSpecsFor(product: ProductDef, meta: Record<string, unknown>): GrantSpec[] {
  const grant = product.grant;
  if (!grant) return [];
  const def = entitlementKeyOf(grant.key);
  if (!def) return [];

  let scope = '';
  if (grant.scopeFrom) {
    const raw = meta[grant.scopeFrom];
    scope = typeof raw === 'string' ? raw.trim() : raw === undefined || raw === null ? '' : String(raw).trim();
  }
  if (def.scoped && !scope) return [];

  return [
    {
      key: def.key,
      def,
      scope,
      level: Math.max(1, Math.trunc(grant.level ?? 1)),
      mode: def.mode,
      days: grant.days === undefined ? def.defaultDays : grant.days
    }
  ];
}

export interface EntitlementRow {
  id: string;
  app_id: string;
  uid: string;
  username: string | null;
  entitlement_key: string;
  scope: string | null;
  level: number | string | null;
  mode: string | null;
  status: string | null;
  source: string | null;
  payment_id: string | null;
  amount_pi: number | string | null;
  granted_at: string | null;
  expires_at: string | null;
  metadata: Record<string, unknown> | null;
}

const ROW_COLUMNS =
  'id,app_id,uid,username,entitlement_key,scope,level,mode,status,source,payment_id,amount_pi,granted_at,expires_at,metadata';

/** 테이블·함수가 없는 상태(마이그레이션 전)인지 */
export function isMissingEntitlementObject(status: number, error: string | null): boolean {
  if (status === 404) return true;
  const m = (error || '').toLowerCase();
  return (
    m.includes('does not exist') ||
    m.includes('schema cache') ||
    m.includes('pgrst205') ||
    m.includes('pgrst202') ||
    m.includes('could not find the function') ||
    m.includes('42p01')
  );
}

export interface GrantedEntitlement {
  key: string;
  scope: string;
  level: number;
  mode: string;
  expiresAt: string | null;
  paymentId: string | null;
}

export interface GrantResult {
  ok: boolean;
  /** 테이블이 없어 지급을 건너뛰었는가 */
  available: boolean;
  tableMissing: boolean;
  granted: GrantedEntitlement[];
  error: string | null;
}

export interface GrantInput {
  app: AppId;
  uid: string;
  username: string;
  product: ProductDef;
  paymentId: string;
  amountPi: number;
  meta: Record<string, unknown>;
}

export interface GrantDeps {
  rpc?: (fn: string, args: Record<string, unknown>) => Promise<{ ok: boolean; status: number; data: unknown; error: string | null }>;
}

/**
 * 결제 1건의 권한을 지급한다(멱등).
 * 검증 통과 + completion 응답의 transaction_verified === true 인 뒤에만 호출한다.
 */
export async function grantForPayment(input: GrantInput, deps: GrantDeps = {}): Promise<GrantResult> {
  const specs = grantSpecsFor(input.product, input.meta);
  const base: GrantResult = { ok: true, available: true, tableMissing: false, granted: [], error: null };
  if (specs.length === 0) return base;

  // 주입된 rpc(테스트) 또는 실제 Supabase 가 있어야 지급한다.
  const rpc = deps.rpc ?? (supabaseConfigured() ? sbRpc : null);
  if (!rpc) {
    return { ...base, ok: false, available: false, tableMissing: true, error: 'supabase not configured' };
  }
  const granted: GrantedEntitlement[] = [];

  for (const spec of specs) {
    const res = await rpc('entitlement_grant', {
      p_app_id: input.app,
      p_uid: input.uid,
      p_username: input.username || null,
      p_key: spec.key,
      p_scope: spec.scope,
      p_level: spec.level,
      p_mode: spec.mode,
      p_source: 'pi_payment',
      p_payment_id: input.paymentId,
      p_amount_pi: input.amountPi,
      p_days: spec.days,
      p_metadata: { productId: input.product.id }
    });

    if (!res.ok) {
      const missing = isMissingEntitlementObject(res.status, res.error);
      if (!missing) console.error('[entitlements] grant failed', { key: spec.key, status: res.status, error: res.error });
      return {
        ...base,
        ok: false,
        available: !missing,
        tableMissing: missing,
        granted,
        error: res.error ?? 'grant failed'
      };
    }

    const row = (Array.isArray(res.data) ? res.data[0] : res.data) as EntitlementRow | null;
    granted.push({
      key: spec.key,
      scope: spec.scope,
      level: row ? Number(row.level ?? spec.level) || spec.level : spec.level,
      mode: spec.mode,
      expiresAt: row?.expires_at ?? null,
      paymentId: row?.payment_id ?? input.paymentId
    });
  }

  return { ...base, granted };
}

export function isEntitlementActive(row: Pick<EntitlementRow, 'status' | 'expires_at'>, now = Date.now()): boolean {
  if (row.status && row.status !== 'active') return false;
  if (!row.expires_at) return true;
  const t = Date.parse(row.expires_at);
  return Number.isFinite(t) && t > now;
}

export interface EntitlementView {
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

function viewOf(row: EntitlementRow, now: number): EntitlementView {
  const def = entitlementKeyOf(row.entitlement_key);
  return {
    key: row.entitlement_key,
    appId: row.app_id,
    scope: row.scope || '',
    level: Number(row.level ?? 1) || 1,
    mode: row.mode || def?.mode || 'boolean',
    active: isEntitlementActive(row, now),
    expiresAt: row.expires_at,
    grantedAt: row.granted_at,
    source: row.source || 'pi_payment',
    paymentId: row.payment_id,
    label: def?.label ?? row.entitlement_key
  };
}

export interface ListResult {
  ok: boolean;
  available: boolean;
  rows: EntitlementView[];
  error: string | null;
}

/** 내 권한 목록 — uid 기준. app·key·scope 로 좁힐 수 있다. */
export async function listEntitlements(args: {
  uid: string;
  app?: AppId | null;
  key?: string | null;
  scope?: string | null;
  now?: number;
}): Promise<ListResult> {
  if (!supabaseConfigured()) return { ok: false, available: false, rows: [], error: 'supabase not configured' };
  if (!args.uid) return { ok: true, available: true, rows: [], error: null };

  const filters = [`uid=eq.${encodeURIComponent(args.uid)}`];
  if (args.app) filters.push(`app_id=eq.${encodeURIComponent(args.app)}`);
  if (args.key) filters.push(`entitlement_key=eq.${encodeURIComponent(args.key)}`);
  if (args.scope !== undefined && args.scope !== null) filters.push(`scope=eq.${encodeURIComponent(args.scope)}`);

  const res = await sbSelect<EntitlementRow>(
    'user_entitlements',
    `select=${ROW_COLUMNS}&${filters.join('&')}&order=granted_at.desc&limit=200`
  );
  if (!res.ok) {
    return {
      ok: false,
      available: !isMissingEntitlementObject(res.status, res.error),
      rows: [],
      error: res.error
    };
  }
  const now = args.now ?? Date.now();
  return { ok: true, available: true, rows: (res.data ?? []).map(row => viewOf(row, now)), error: null };
}

/** "이 권한이 지금 열려 있는가" — 화면·서버 강제 공통 판정 */
export async function entitlementFor(args: {
  uid: string;
  app?: AppId | null;
  key: string;
  scope?: string | null;
  now?: number;
}): Promise<{ available: boolean; allowed: boolean; level: number; expiresAt: string | null; error: string | null }> {
  const listed = await listEntitlements({ ...args, scope: args.scope ?? undefined });
  const active = listed.rows.filter(row => row.active && row.key === args.key);
  const best = active.reduce<EntitlementView | null>(
    (acc, row) => (!acc || row.level > acc.level ? row : acc),
    null
  );
  return {
    available: listed.available,
    allowed: Boolean(best),
    level: best?.level ?? 0,
    expiresAt: best?.expiresAt ?? null,
    error: listed.error
  };
}

/**
 * 원장 준비 상태 — 운영 진단용(비밀값 없음).
 * 테이블이 없으면 'not_ready', 있으면 행 수를 센다.
 */
export async function entitlementsReady(): Promise<{
  state: 'ready' | 'not_ready' | 'unconfigured' | 'error';
  count: number | null;
  error: string | null;
}> {
  if (!supabaseConfigured()) return { state: 'unconfigured', count: null, error: null };
  const res = await sbSelect<{ id: string }>('user_entitlements', 'select=id&limit=200');
  if (!res.ok) {
    const missing = isMissingEntitlementObject(res.status, res.error);
    return { state: missing ? 'not_ready' : 'error', count: null, error: res.error };
  }
  return { state: 'ready', count: Array.isArray(res.data) ? res.data.length : 0, error: null };
}
