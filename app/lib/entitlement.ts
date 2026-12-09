/**
 * 권한 판정(entitlement) — "이 기능이 지금 열려 있는가"를 서버가 한 곳에서 답한다.
 *
 *  - 거부는 400/403 이 아니라 **200 + reason** 으로 돌려준다. 화면이 "무엇이 막혔고
 *    어떻게 열 수 있는지"를 그대로 그릴 수 있어야 하기 때문이다(설계서 §2.4.1).
 *  - 가격은 서버만 안다 → `upgrade.amountPi` 를 응답에 넣어 화면이 계산하지 않게 한다.
 *  - 사용량은 기존 표(hangang_bookmarks · fact_requests)을 그대로 센다. 별도 카운터를 만들지 않는다.
 */

import { capabilityOf } from './registry/capabilities';
import { lookupAccount } from './passServer';
import { PASS_PRODUCT, summarizeAccount, type PassAccountRow } from './passPlan';
import { sbSelect } from './supabaseAdmin';
import { startOfSeoulDay } from './piServerAuth';
import type { AppId } from './registry/types';

export type DenyReason = 'login' | 'limit' | 'pass_required' | 'unavailable';

export interface Entitlement {
  key: string;
  allowed: boolean;
  reason: 'pass' | 'free' | DenyReason;
  /** null = 무제한 (또는 한도 없음) */
  limit: number | null;
  used: number | null;
  remaining: number | null;
  passExpiresAt: string | null;
  upgrade?: { productId: typeof PASS_PRODUCT.id; amountPi: number };
}

export function lockedEntitlement(key: string, reason: DenyReason = 'unavailable'): Entitlement {
  return { key, allowed: false, reason, limit: null, used: null, remaining: null, passExpiresAt: null };
}

async function usageOf(usage: string, uid: string): Promise<number | null> {
  if (usage === 'hangang.bookmarks') {
    const rows = await sbSelect<{ spot_id: string }>(
      'hangang_bookmarks',
      `select=spot_id&uid=eq.${encodeURIComponent(uid)}&limit=200`
    );
    return rows.ok && Array.isArray(rows.data) ? rows.data.length : null;
  }
  if (usage === 'fact.requests.today') {
    const rows = await sbSelect<{ id: string }>(
      'fact_requests',
      `select=id&uid=eq.${encodeURIComponent(uid)}&created_at=gte.${encodeURIComponent(startOfSeoulDay())}&limit=500`
    );
    return rows.ok && Array.isArray(rows.data) ? rows.data.length : null;
  }
  return null;
}

export async function entitlementOf(args: {
  app: AppId;
  uid: string;
  username: string;
  key: string;
  /** 이미 읽은 계정이 있으면 넘긴다(추가 쿼리 절약) */
  account?: PassAccountRow | null;
}): Promise<Entitlement> {
  const cap = capabilityOf(args.key);
  if (!cap) return lockedEntitlement(args.key, 'unavailable');

  let account = args.account ?? null;
  if (args.account === undefined) {
    const lookup = await lookupAccount(args.app, args.uid, args.username, false);
    account = lookup.available ? lookup.account : null;
  }
  const summary = summarizeAccount(account);
  const active = summary.active;
  const upgrade = { productId: PASS_PRODUCT.id, amountPi: summary.priceNextPi };

  if (cap.freeLimit === null) {
    return {
      key: cap.key,
      allowed: active,
      reason: active ? 'pass' : 'pass_required',
      limit: null,
      used: null,
      remaining: null,
      passExpiresAt: summary.passExpiresAt,
      upgrade
    };
  }

  const used = await usageOf(cap.usage, args.uid);
  if (active) {
    return {
      key: cap.key,
      allowed: true,
      reason: 'pass',
      limit: null,
      used,
      remaining: null,
      passExpiresAt: summary.passExpiresAt
    };
  }

  const u = used ?? 0;
  const remaining = Math.max(0, cap.freeLimit - u);
  return {
    key: cap.key,
    allowed: remaining > 0,
    reason: remaining > 0 ? 'free' : 'limit',
    limit: cap.freeLimit,
    used: u,
    remaining,
    passExpiresAt: summary.passExpiresAt,
    upgrade
  };
}
