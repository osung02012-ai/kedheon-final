/**
 * 월남뽕 리텐션 원장(서버 권위) — Supabase RPC 어댑터
 * ----------------------------------------------------------------------------
 *  · 마이그레이션 `supabase/migrations/2026-12-12_wnb_retention.sql` 의 두 함수만 쓴다.
 *      · wnb_retention_state(p_device)  → 그 기기의 π 계정·수령 상태
 *      · wnb_retention_claim(p_device, p_pi, p_kind, p_amount, p_day)
 *          → 계정 advisory lock → wnb_chip_grants(grant_key UNIQUE) insert → 판정
 *  · 지급 여부·중복 방지는 전부 DB 안에서 끝난다. 여기서는 값만 옮긴다.
 *  · 함수가 없으면(마이그레이션 전) `RetentionUnavailable` 을 던져 라우트가
 *    `available:false, error:'db_not_ready'` 로 답하게 한다 — 그때도 **로컬 대체 지급은 없다**.
 *  · service_role 키는 서버에서만 쓰고 응답·로그로 내보내지 않는다.
 */

import { sbRpc, supabaseConfigured } from './supabaseAdmin';
import {
  RetentionUnavailable,
  normalizePiKey,
  type AccountState,
  type ClaimArgs,
  type ClaimResult,
  type RetentionStore
} from './wolnambbongRetention';

function isMissingObject(status: number, error: string | null): boolean {
  if (status === 404) return true;
  const m = (error || '').toLowerCase();
  return (
    m.includes('could not find the function') ||
    m.includes('does not exist') ||
    m.includes('schema cache') ||
    m.includes('pgrst202') ||
    m.includes('pgrst205')
  );
}

function text(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

function iso(v: unknown): string | null {
  const s = text(v);
  if (!s) return null;
  const t = Date.parse(s);
  return Number.isFinite(t) ? new Date(t).toISOString() : s;
}

function num(v: unknown): number {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function toState(d: Record<string, unknown> | null): AccountState {
  const o = d || {};
  const pi = text(o.pi).replace(/^@+/, '');
  const verified = o.piVerified === true && Boolean(normalizePiKey(pi));
  return {
    piKey: verified ? normalizePiKey(pi) : '',
    pi,
    piVerified: verified,
    loginClaimedAt: iso(o.loginClaimedAt),
    dailyClaimedDay: text(o.dailyClaimedDay) || null,
    dailyClaimedAt: iso(o.dailyClaimedAt),
    bonusTotal: num(o.bonusTotal)
  };
}

export const supabaseRetentionStore: RetentionStore = {
  async state(device: string): Promise<AccountState> {
    if (!supabaseConfigured()) throw new RetentionUnavailable('supabase not configured');
    const r = await sbRpc<Record<string, unknown>>('wnb_retention_state', { p_device: device });
    if (!r.ok) {
      if (isMissingObject(r.status, r.error)) throw new RetentionUnavailable(r.error || 'db_not_ready');
      throw new RetentionUnavailable(r.error || 'db_error');
    }
    const d = (r.data || {}) as Record<string, unknown>;
    if (d.ok === false) throw new RetentionUnavailable(String(d.error || 'state_rejected'));
    return toState(d);
  },

  async claim(args: ClaimArgs): Promise<ClaimResult> {
    if (!supabaseConfigured()) throw new RetentionUnavailable('supabase not configured');
    const r = await sbRpc<Record<string, unknown>>('wnb_retention_claim', {
      p_device: args.device,
      p_pi: args.pi,
      p_kind: args.kind,
      p_amount: args.amount,
      p_day: args.day
    });
    if (!r.ok) {
      if (isMissingObject(r.status, r.error)) throw new RetentionUnavailable(r.error || 'db_not_ready');
      throw new RetentionUnavailable(r.error || 'db_error');
    }
    const d = (r.data || {}) as Record<string, unknown>;
    if (d.ok === false) throw new RetentionUnavailable(String(d.error || 'claim_rejected'));
    const reason = text(d.reason);
    return {
      granted: d.granted === true,
      reason:
        reason === 'already_granted' || reason === 'already_claimed' || reason === 'granted'
          ? (reason as ClaimResult['reason'])
          : d.granted === true
            ? 'granted'
            : 'error',
      amount: num(d.amount),
      balanceBefore: num(d.balanceBefore),
      balanceAfter: num(d.balanceAfter),
      bonusTotal: num(d.bonusTotal),
      day: text(d.day),
      at: iso(d.at)
    };
  }
};
