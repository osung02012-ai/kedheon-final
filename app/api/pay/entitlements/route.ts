import { NextResponse } from 'next/server';
import { bearerToken, verifyPiAccessToken } from '../../../lib/piServerAuth';
import { appIdFromRequest } from '../../../lib/piAppContext';
import { listEntitlements, entitlementsReady } from '../../../lib/payments';
import { isMissingPayEvents } from '../../../lib/paySettle';
import { sbSelect, supabaseConfigured } from '../../../lib/supabaseAdmin';
import { appOf } from '../../../lib/registry';
import type { AppId } from '../../../lib/registry/types';

/**
 * GET /api/pay/entitlements — 내가 산 권한(마패·팬방·리포트 …) 조회
 *
 *  · Bearer accessToken → Pi /v2/me 로 uid 확인. 본문 uid 는 신뢰하지 않는다.
 *  · `?app=kedheon&key=kedheon.mapae&scope=<room>` 로 좁힐 수 있다.
 *  · 로그인 없이 부르면 **원장 준비 상태만** 돌려준다(운영 진단용, 개인정보 없음).
 *  · 원장 테이블이 아직 없으면 500 대신 `state:'not_ready'` 로 알린다(화면은 잠금 표시).
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' } as const;

function json(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

/** pay_events 준비 상태 — 결제 사실 원장 */
async function ledgerState(): Promise<'ready' | 'not_ready' | 'unconfigured'> {
  if (!supabaseConfigured()) return 'unconfigured';
  const res = await sbSelect<{ id: string }>('pay_events', 'select=id&limit=1');
  if (res.ok) return 'ready';
  return isMissingPayEvents(res.status, res.error) ? 'not_ready' : 'unconfigured';
}

export async function GET(req: Request) {
  const hostApp = appIdFromRequest(req);
  const url = new URL(req.url);
  const appParam = (url.searchParams.get('app') || '').trim();
  const key = (url.searchParams.get('key') || '').trim() || null;
  const scope = url.searchParams.has('scope') ? url.searchParams.get('scope') || '' : undefined;
  const app = (appParam && appOf(appParam) ? (appParam as AppId) : hostApp);

  const token = bearerToken(req);
  if (!token) {
    const ready = await entitlementsReady();
    return json({
      ok: true,
      authenticated: false,
      app,
      tables: { user_entitlements: ready.state, pay_events: await ledgerState() },
      entitlements: []
    });
  }

  const verified = await verifyPiAccessToken(token);
  if (!verified.ok) return json({ ok: false, error: verified.error }, verified.status);

  const listed = await listEntitlements({
    uid: verified.user.uid,
    app,
    key,
    scope
  });

  return json({
    ok: listed.ok,
    authenticated: true,
    app,
    tables: { user_entitlements: listed.available ? 'ready' : 'not_ready' },
    uid: verified.user.uid,
    entitlements: listed.rows,
    error: listed.error
  });
}
