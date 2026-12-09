import { NextResponse } from 'next/server';
import { bearerToken, verifyPiAccessToken } from '../../../../lib/piServerAuth';
import { appIdFromRequest } from '../../../../lib/piAppContext';
import { entitlementOf, lockedEntitlement } from '../../../../lib/entitlement';
import { sbSelect, supabaseConfigured } from '../../../../lib/supabaseAdmin';
import { rateLimit } from '../../../../lib/rateLimit';

/**
 * GET /api/fact/ledger/export — FactFilter **원장** CSV 내보내기 (패스 혜택)
 *
 *  · `?country=KR|ALL` · `?status=ALL|VERIFIED|PENDING`
 *  · 패스 사용자: 그 국가 원장 항목을 CSV 로 돌려준다(공개 원장 데이터 — 개인 uid·닉네임 제외).
 *  · 무료 사용자: 403 이 아니라 **200 + reason:'pass_required' + entitlement** — 화면이 잠금 팝업을 그린다.
 *  · 기존 `/api/pass/export` 는 "내 계정 기록"(BEOM·투표·저장)으로 역할이 다르다.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CAPABILITY = 'factfilter.export.csv';

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

interface ReportRow {
  id: number;
  ticket: string | null;
  country: string | null;
  type: string | null;
  target_name: string | null;
  target_url: string | null;
  detail: string | null;
  status: string | null;
  votes: number | null;
  created_at: string | null;
}

function isMissingTable(status: number, error: string | null): boolean {
  if (status === 404) return true;
  const m = (error || '').toLowerCase();
  return m.includes('does not exist') || m.includes('schema cache') || m.includes('pgrst205') || m.includes('42p01');
}

export async function GET(req: Request) {
  const token = bearerToken(req);
  if (!token) return NextResponse.json({ ok: false, error: 'accessToken required' }, { status: 401 });

  const verified = await verifyPiAccessToken(token);
  if (!verified.ok) return NextResponse.json({ ok: false, error: verified.error }, { status: verified.status });
  const { uid, username } = verified.user;

  const limited = rateLimit(`factledger:${uid}`, 3, 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { ok: false, error: 'too many exports' },
      { status: 429, headers: { 'Retry-After': String(limited.retryAfterSeconds) } }
    );
  }

  const app = appIdFromRequest(req);
  const entitlement = supabaseConfigured()
    ? await entitlementOf({ app, uid, username, key: CAPABILITY })
    : lockedEntitlement(CAPABILITY, 'unavailable');

  if (!entitlement.allowed) {
    return NextResponse.json(
      { ok: false, reason: entitlement.reason, entitlement, error: 'pass required' },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const url = new URL(req.url);
  const country = (url.searchParams.get('country') || 'ALL').toUpperCase().slice(0, 8);
  const status = (url.searchParams.get('status') || 'ALL').toUpperCase();
  const statusFilter = status === 'VERIFIED' ? 'verified' : status === 'PENDING' ? 'pending' : '';
  const countryFilter = country && country !== 'ALL' && country !== 'GLOBAL' ? `country=eq.${encodeURIComponent(country)}&` : '';

  let rows: ReportRow[] = [];
  let ledger = 'ready';
  if (!supabaseConfigured()) {
    ledger = 'unconfigured';
  } else {
    const res = await sbSelect<ReportRow>(
      'fact_reports',
      `select=id,ticket,country,type,target_name,target_url,detail,status,votes,created_at&${countryFilter}${
        statusFilter ? `status=eq.${statusFilter}&` : 'status=in.(pending,verified)&'
      }order=created_at.desc&limit=5000`
    );
    if (!res.ok) {
      ledger = isMissingTable(res.status, res.error) ? 'not_ready' : 'error';
    } else {
      rows = res.data ?? [];
    }
  }

  const lines: string[] = ['ticket,country,type,target_name,target_url,status,votes,created_at'];
  for (const row of rows) {
    lines.push(
      [
        row.ticket || `FFR-${row.id}`,
        row.country || 'GLOBAL',
        row.type || '',
        row.target_name || '',
        row.target_url || '',
        row.status || 'pending',
        Number(row.votes ?? 0) || 0,
        row.created_at || ''
      ]
        .map(csvCell)
        .join(',')
    );
  }

  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse('\uFEFF' + lines.join('\n'), {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="kedheon-fact-ledger-${country.toLowerCase()}-${stamp}.csv"`,
      'Cache-Control': 'no-store',
      'X-Ledger-Status': ledger,
      'X-Ledger-Rows': String(rows.length)
    }
  });
}
