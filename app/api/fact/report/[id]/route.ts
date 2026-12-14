import { NextResponse } from 'next/server';
import { rateLimit } from '../../../../lib/rateLimit';
import { bearerToken, verifyPiAccessToken } from '../../../../lib/piServerAuth';
import { sbSelect, supabaseConfigured } from '../../../../lib/supabaseAdmin';
import { reportAccess } from '../../../../lib/factPayServer';
import { FACT_PRICE_PI, FACT_PRODUCT, reportAccessOf } from '../../../../factfilter/lib/factPay';
import { buildDeepReport } from '../../../../factfilter/lib/deepReport';

/**
 * GET /api/fact/report/[id] — FactFilter 심층 검증 리포트 (유료 상품 `factfilter_report`)
 *
 *  · 로그인(Pi accessToken) + 원장 권한(`factfilter.report`, scope=reportId)이 있어야 열린다.
 *    402 `report_locked` = 아직 안 산 제보 / 503 `ledger_not_ready` = 원장 표 미적용.
 *  · 담는 것은 **서버 원장이 실제로 가진 것**뿐이다 — 접수 내용·근거 URL·상태·단계·시민 투표 집계·
 *    같은 대상을 가리키는 다른 제보. 판정(결론)은 확정 전에 쓰지 않는다(`lib/deepReport.ts`).
 *  · 접수자 uid·π 닉네임은 내보내지 않는다(공개 원장과 같은 규칙).
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' } as const;

function json(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

function clientIp(req: Request): string {
  return (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local';
}

function isMissingTable(status: number, error: string | null): boolean {
  if (status === 404) return true;
  const m = (error || '').toLowerCase();
  return m.includes('does not exist') || m.includes('schema cache') || m.includes('pgrst205');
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

interface RelatedRow {
  id: number;
  ticket: string | null;
  target_name: string | null;
  status: string | null;
  created_at: string | null;
}

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const ipLimited = rateLimit(`factreport:ip:${clientIp(req)}`, 60, 60_000);
  if (!ipLimited.ok) return json({ ok: false, error: 'too_many_requests', retry: ipLimited.retryAfterSeconds }, 429);

  const raw = decodeURIComponent((await ctx.params).id || '').trim();
  const reportId = Number(raw);
  if (!/^\d{1,10}$/.test(raw) || !Number.isSafeInteger(reportId) || reportId <= 0) {
    return json({ ok: false, error: 'report_id_invalid' }, 400);
  }

  const token = bearerToken(req);
  if (!token) return json({ ok: false, error: 'unauthorized' }, 401);
  const verified = await verifyPiAccessToken(token);
  if (!verified.ok) return json({ ok: false, error: 'unauthorized', detail: verified.error }, verified.status);
  const { uid } = verified.user;

  if (!supabaseConfigured()) return json({ ok: false, error: 'db_unconfigured' }, 503);

  // ① 제보가 있는가 — 없는 id 로 결제를 권하지 않는다.
  const found = await sbSelect<ReportRow>(
    'fact_reports',
    `select=id,ticket,country,type,target_name,target_url,detail,status,votes,created_at&id=eq.${reportId}&limit=1`
  );
  if (!found.ok) {
    return json({ ok: false, error: isMissingTable(found.status, found.error) ? 'db_not_ready' : 'db_error' }, 503);
  }
  const report = (found.data ?? [])[0];
  if (!report) return json({ ok: false, error: 'report_not_found', reportId }, 404);

  // ② 열람 권한 — 원장이 준비되지 않았으면 결제도 열람도 없다(돈이 먼저 나가지 않게).
  const access = await reportAccess(uid, String(reportId));
  const state = reportAccessOf({ ledgerReady: access.ledgerReady, entitled: access.entitled });
  if (state === 'ledger_not_ready') {
    return json(
      { ok: false, error: 'ledger_not_ready', reportId, productId: FACT_PRODUCT.report, pricePi: FACT_PRICE_PI.report },
      503
    );
  }
  if (state === 'payment_required') {
    return json(
      {
        ok: false,
        error: 'report_locked',
        reportId,
        productId: FACT_PRODUCT.report,
        pricePi: FACT_PRICE_PI.report,
        ticket: report.ticket
      },
      402
    );
  }

  // ③ 같은 대상을 가리키는 다른 제보 — 이름 일치 · 근거 URL 일치를 각각 읽어 id 로 합친다.
  const relatedById = new Map<number, RelatedRow>();
  const name = (report.target_name || '').trim();
  const url = (report.target_url || '').trim();
  if (name) {
    const rows = await sbSelect<RelatedRow>(
      'fact_reports',
      `select=id,ticket,target_name,status,created_at&id=neq.${reportId}&target_name=eq.${encodeURIComponent(
        name
      )}&order=created_at.desc&limit=20`
    );
    for (const row of rows.ok ? rows.data ?? [] : []) relatedById.set(row.id, row);
  }
  if (url) {
    const rows = await sbSelect<RelatedRow>(
      'fact_reports',
      `select=id,ticket,target_name,status,created_at&id=neq.${reportId}&target_url=eq.${encodeURIComponent(
        url
      )}&order=created_at.desc&limit=20`
    );
    for (const row of rows.ok ? rows.data ?? [] : []) relatedById.set(row.id, row);
  }

  // ④ 시민 투표 집계 — 화면이 쓰는 itemId(`ff-<id>`)와 같은 키로 센다.
  const votes = await sbSelect<{ verdict: string | null }>(
    'fact_votes',
    `select=verdict&item_id=eq.${encodeURIComponent(`ff-${reportId}`)}&limit=5000`
  );
  const verdicts: Record<string, number> = {};
  for (const row of votes.ok ? votes.data ?? [] : []) {
    const key = String(row.verdict || '').toLowerCase();
    if (!key) continue;
    verdicts[key] = (verdicts[key] || 0) + 1;
  }

  const view = buildDeepReport({
    report: {
      id: report.id,
      ticket: report.ticket,
      country: report.country,
      type: report.type,
      targetName: name,
      targetUrl: url,
      detail: report.detail || '',
      status: report.status,
      votes: Number(report.votes ?? 0) || 0,
      createdAt: report.created_at
    },
    related: Array.from(relatedById.values()).map(row => ({
      id: row.id,
      ticket: row.ticket,
      targetName: row.target_name || '',
      status: row.status,
      createdAt: row.created_at
    })),
    verdicts
  });

  return json({ ok: true, ledger: 'ready', report: view });
}
