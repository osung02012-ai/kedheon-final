/**
 * FactFilter 4단계 — 서버 쪽 권한 확인·크레딧 소모 (DB 접근)
 *
 *  규칙(무엇을 팔고 무엇을 먼저 쓰는지)은 `app/factfilter/lib/factPay.ts` 의 순수 함수가 정본이고,
 *  이 파일은 그 규칙에 필요한 **원장 읽기·쓰기**만 담당한다.
 *
 *  · 크레딧 1행 = 1회분 권한. scope 에 구매 시 만든 열쇠가 들어 있고, 쓰면 status='expired'.
 *  · 소모는 `status=eq.active` 조건을 붙인 UPDATE 다(compare-and-set) — 같은 크레딧으로
 *    두 번 봉인하거나 두 번 우선 접수하는 일이 없다.
 *  · 원장 표가 아직 없으면(마이그레이션 전) 예외 대신 `available:false` 로 알린다.
 *    그때 유료 경로는 열리지 않고 무료 경로(한도 내 봉인·일반 접수)는 그대로 동작한다.
 */

import { entitlementFor, isEntitlementActive, isMissingEntitlementObject } from './payments/entitlements';
import { sbSelect, sbUpdate, supabaseConfigured } from './supabaseAdmin';
import { creditUsable } from '../factfilter/lib/factPay';

const APP_ID = 'factfilter';
const CREDIT_COLUMNS = 'id,entitlement_key,scope,status,expires_at,granted_at,payment_id,metadata';

export interface CreditRow {
  id: string;
  entitlement_key: string;
  scope: string;
  status: string | null;
  expires_at: string | null;
  granted_at: string | null;
  payment_id: string | null;
  metadata: Record<string, unknown> | null;
}

export interface CreditList {
  /** 원장 표를 읽을 수 있었는가(없으면 false = 마이그레이션 전) */
  available: boolean;
  rows: CreditRow[];
  error: string | null;
}

/** 한 사람의 크레딧 행 전부(만료·소모 포함) — 남은 수는 creditUsable 로 센다. */
export async function loadCredits(uid: string, key: string): Promise<CreditList> {
  if (!supabaseConfigured()) return { available: false, rows: [], error: 'supabase not configured' };
  if (!uid) return { available: true, rows: [], error: null };
  const res = await sbSelect<CreditRow>(
    'user_entitlements',
    `select=${CREDIT_COLUMNS}&app_id=eq.${APP_ID}&uid=eq.${encodeURIComponent(uid)}&entitlement_key=eq.${encodeURIComponent(
      key
    )}&order=granted_at.asc&limit=200`
  );
  if (!res.ok) {
    return { available: !isMissingEntitlementObject(res.status, res.error), rows: [], error: res.error };
  }
  return { available: true, rows: res.data ?? [], error: null };
}

/** 남은(쓸 수 있는) 크레딧 수 — 만료·소모된 행은 세지 않는다. */
export async function countCredits(uid: string, key: string, now = Date.now()): Promise<{ available: boolean; count: number }> {
  const list = await loadCredits(uid, key);
  return { available: list.available, count: list.rows.filter(row => creditUsable(row, key, row.scope, now)).length };
}

/** 이 열쇠로 쓸 수 있는 크레딧 1행 — 없으면 null. */
export async function findCredit(uid: string, key: string, scope: string, now = Date.now()): Promise<{ available: boolean; credit: CreditRow | null }> {
  if (!scope) return { available: true, credit: null };
  const list = await loadCredits(uid, key);
  const credit = list.rows.find(row => creditUsable(row, key, scope, now)) ?? null;
  return { available: list.available, credit };
}

/**
 * 크레딧 소모 — 성공했을 때만 true.
 *  `status=eq.active` 를 조건에 넣어 두 번 소모되지 않게 한다(동시 요청 방어).
 */
export async function consumeCredit(credit: CreditRow, usedFor: Record<string, unknown> = {}): Promise<boolean> {
  if (!supabaseConfigured()) return false;
  const patch: Record<string, unknown> = {
    status: 'expired',
    metadata: { ...(credit.metadata ?? {}), usedAt: new Date().toISOString(), usedFor }
  };
  const res = await sbUpdate<CreditRow>(
    'user_entitlements',
    `id=eq.${encodeURIComponent(credit.id)}&status=eq.active`,
    patch
  );
  if (!res.ok) return false;
  return Array.isArray(res.data) && res.data.length > 0;
}

/**
 * 심층 리포트 열람 권한 — 제보 1건 단위(scope=reportId).
 *  원장을 못 읽는 상태(마이그레이션 전)는 `ledgerReady:false` 로 알려 화면이 결제 버튼을 그리지 않게 한다.
 */
export async function reportAccess(uid: string, reportId: string): Promise<{ ledgerReady: boolean; entitled: boolean }> {
  if (!supabaseConfigured()) return { ledgerReady: false, entitled: false };
  const found = await entitlementFor({ uid, app: APP_ID, key: 'factfilter.report', scope: reportId });
  return { ledgerReady: found.available, entitled: found.allowed };
}

/** 원장 행 1개가 지금 살아 있는가(내부 점검용). */
export function creditActive(row: CreditRow, now = Date.now()): boolean {
  return isEntitlementActive({ status: row.status, expires_at: row.expires_at }, now);
}
