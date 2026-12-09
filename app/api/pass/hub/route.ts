import { NextResponse } from 'next/server';
import { bearerToken, verifyPiAccessToken } from '../../../lib/piServerAuth';
import { appIdFromRequest, passAppIdOf } from '../../../lib/piAppContext';
import { loadCounter, lookupAccount, passEnabled, passPayload } from '../../../lib/passServer';
import { summarizeAccount } from '../../../lib/passPlan';
import { sbSelect, supabaseConfigured } from '../../../lib/supabaseAdmin';
import { CAPABILITIES } from '../../../lib/registry/capabilities';
import { visibleApps } from '../../../lib/registry';
import { entitlementOf } from '../../../lib/entitlement';
import { listPayEvents, type PayEventRow } from '../../../lib/paySettle';
import type { AppId } from '../../../lib/registry/types';

/**
 * GET /api/pass/hub — /pass 통합 허브의 데이터 계약
 *
 *  · 마패(등급·회원번호·만료) · 앱별 해금 매트릭스 · 내 결제 내역 · 합계를 한 번에 준다.
 *  · 로그인 전 방문자에게는 앱 목록과 가격표 형태만 준다(개인 수치·결제 내역은 절대 비공개).
 *  · pay_events 가 아직 없으면(마이그레이션 전) pass_orders 로 대체해 내역을 보여 주고
 *    ledger:'fallback' 으로 숨기지 않고 알린다. 그때도 500 은 없다.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' } as const;

interface HubCapability {
  key: string;
  appId: string;
  copyKey: string;
  allowed: boolean;
  reason: string;
  limit: number | null;
  used: number | null;
  remaining: number | null;
  upgrade?: { productId: string; amountPi: number } | null;
}

interface PassOrderRow {
  payment_id: string | null;
  product_id: string | null;
  amount_pi: number | string | null;
  status: string | null;
  network: string | null;
  created_at: string | null;
  txid: string | null;
}

function txidShort(txid: string | null): string | null {
  if (!txid) return null;
  if (txid.length <= 14) return txid;
  return `${txid.slice(0, 8)}…${txid.slice(-3)}`;
}

function itemOf(row: PayEventRow) {
  return {
    receiptNo: row.receipt_no === null || row.receipt_no === undefined ? null : Number(row.receipt_no),
    appId: row.app_id,
    productId: row.product_id,
    kind: row.kind,
    amountPi: Number(row.amount_pi ?? 0) || 0,
    status: row.status || 'created',
    createdAt: row.created_at,
    txidShort: txidShort(row.txid),
    paymentId: row.payment_id,
    verifyUrl: row.payment_id ? `/api/pay/receipt/${encodeURIComponent(row.payment_id)}/verify` : null
  };
}

export async function GET(req: Request) {
  const app = appIdFromRequest(req);
  const apps = visibleApps().map(a => ({
    id: a.id,
    name: a.name,
    status: a.status,
    url: a.publicUrl,
    accent: a.accent ?? null,
    passApp: a.passApp
  }));

  // 로그인 전 — 가격표 형태만.
  const token = bearerToken(req);
  if (!token) {
    const counter = await loadCounter();
    return NextResponse.json(
      {
        ok: true,
        authenticated: false,
        enabled: passEnabled(),
        account: null,
        pass: null,
        counter: counter.counter,
        apps,
        capabilities: CAPABILITIES.map(c => ({
          key: c.key,
          appId: c.appId,
          copyKey: c.copyKey,
          allowed: false,
          reason: 'pass_required',
          limit: c.freeLimit,
          used: null,
          remaining: null
        })),
        payments: { items: [], nextCursor: null, ledger: 'none' },
        totals: { spentPi: 0, passPi: 0, boostPi: 0, escrowHeldPi: 0, donationPi: 0 }
      },
      { headers: NO_STORE }
    );
  }

  const verified = await verifyPiAccessToken(token);
  if (!verified.ok) {
    return NextResponse.json({ ok: false, error: verified.error }, { status: verified.status, headers: NO_STORE });
  }
  const { uid, username } = verified.user;

  const passApp = passAppIdOf(app) ?? 'kedheon';
  const [lookup, counter] = await Promise.all([
    lookupAccount(passApp, uid, username, false),
    loadCounter()
  ]);
  const account = lookup.available ? lookup.account : null;
  const summary = account ? summarizeAccount(account) : null;
  const payload = passPayload(passApp, account, counter.counter, lookup.error, lookup.available);

  // 이 계정에 연결된 앱별 uid — 기능 사용량을 그 앱의 uid로 센다.
  const uids: Record<string, string> = { [app]: uid };
  if (account) {
    const links = await sbSelect<{ app_id: string; uid: string }>(
      'pass_app_links',
      `select=app_id,uid&account_id=eq.${encodeURIComponent(account.id)}&limit=20`
    );
    for (const row of links.ok ? links.data ?? [] : []) uids[row.app_id] = row.uid;
  }

  const capabilities: HubCapability[] = [];
  for (const cap of CAPABILITIES) {
    const capApp = (cap.appId === '*' ? app : (cap.appId as AppId));
    const capUid = uids[capApp] ?? '';
    if (!capUid) {
      capabilities.push({
        key: cap.key,
        appId: cap.appId,
        copyKey: cap.copyKey,
        allowed: false,
        reason: 'unavailable',
        limit: cap.freeLimit,
        used: null,
        remaining: null
      });
      continue;
    }
    const ent = await entitlementOf({ app: capApp, uid: capUid, username, key: cap.key, account });
    capabilities.push({
      key: ent.key,
      appId: cap.appId,
      copyKey: cap.copyKey,
      allowed: ent.allowed,
      reason: ent.reason,
      limit: ent.limit,
      used: ent.used,
      remaining: ent.remaining,
      upgrade: ent.upgrade ?? null
    });
  }

  // 결제 내역 — pay_events 우선, 없으면 pass_orders 로 대체(숨기지 않고 알린다).
  let items: ReturnType<typeof itemOf>[] = [];
  let ledger = 'ready';
  const ledgerRes = await listPayEvents({ accountId: account?.id ?? null, uids: Object.values(uids), limit: 50 });
  if (ledgerRes.ok) {
    items = ledgerRes.rows.map(itemOf);
  } else if (ledgerRes.tableMissing && account) {
    ledger = 'fallback';
    const orders = await sbSelect<PassOrderRow>(
      'pass_orders',
      `select=payment_id,product_id,amount_pi,status,network,created_at,txid&account_id=eq.${encodeURIComponent(account.id)}&order=created_at.desc&limit=50`
    );
    if (orders.ok) {
      items = (orders.data ?? []).map(row => ({
        receiptNo: null,
        appId: passApp,
        productId: row.product_id || 'pass_30d',
        kind: 'pass',
        amountPi: Number(row.amount_pi ?? 0) || 0,
        status: row.status || 'created',
        createdAt: row.created_at,
        txidShort: txidShort(row.txid),
        paymentId: row.payment_id,
        verifyUrl: row.payment_id ? `/api/pay/receipt/${encodeURIComponent(row.payment_id)}/verify` : null
      }));
    }
  } else if (!ledgerRes.ok) {
    ledger = ledgerRes.tableMissing ? 'not_ready' : 'error';
  }

  const totals = { spentPi: 0, passPi: 0, boostPi: 0, escrowHeldPi: 0, donationPi: 0 };
  for (const item of items) {
    if (item.status === 'cancelled' || item.status === 'failed') continue;
    totals.spentPi += item.amountPi;
    if (item.kind === 'pass') totals.passPi += item.amountPi;
    if (item.kind === 'boost') totals.boostPi += item.amountPi;
    if (item.kind === 'donation') totals.donationPi += item.amountPi;
    if (item.kind === 'escrow' && (item.status === 'held' || item.status === 'refund_pending')) totals.escrowHeldPi += item.amountPi;
  }
  totals.spentPi = Math.round(totals.spentPi * 1e7) / 1e7;

  return NextResponse.json(
    {
      ok: true,
      authenticated: true,
      enabled: payload.enabled,
      available: payload.available,
      app,
      account: account
        ? {
            memberNumber: summary?.memberNumber ?? null,
            tier: summary?.tier ?? 'pending',
            badge: summary?.badge ?? '',
            genesisNumber: summary?.genesisNumber ?? null
          }
        : null,
      pass: summary
        ? {
            active: summary.active,
            passExpiresAt: summary.passExpiresAt,
            daysLeft: summary.daysLeft,
            priceNextPi: summary.priceNextPi
          }
        : null,
      counter: counter.counter,
      paymentsReady: payload.paymentsReady,
      apps,
      capabilities,
      payments: { items, nextCursor: null, ledger },
      totals
    },
    { headers: NO_STORE }
  );
}
