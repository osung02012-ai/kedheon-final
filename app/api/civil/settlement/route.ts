import { NextResponse } from 'next/server';
import { sbSelect, supabaseConfigured } from '../../../lib/supabaseAdmin';
import { isMissingPayEvents } from '../../../lib/paySettle';

/**
 * GET /api/civil/settlement — Civil 시민 검증 풀 후원의 **월별 정산 공개** (D4=A)
 *
 *  · 개인 정보는 내보내지 않는다: 월·건수·합계만.
 *  · pay_events(마이그레이션 전)이 없으면 ledger:'not_ready' + 빈 목록 — 500 없이 정직하게.
 *  · 지출도 같은 표에 direction='a2u'(집행) 행으로 남기면 그대로 합계에 잡힌다.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' } as const;

interface Row {
  amount_pi: number | string | null;
  created_at: string | null;
  direction: string | null;
}

function monthOf(iso: string | null): string {
  if (!iso) return 'unknown';
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return 'unknown';
  return new Date(t).toISOString().slice(0, 7);
}

export async function GET() {
  if (!supabaseConfigured()) {
    return NextResponse.json({ ok: true, ledger: 'unconfigured', months: [], totals: { inPi: 0, outPi: 0, count: 0 } }, { headers: NO_STORE });
  }

  const rows = await sbSelect<Row>(
    'pay_events',
    'select=amount_pi,created_at,direction&kind=eq.donation&status=in.(completed,released)&order=created_at.desc&limit=5000'
  );

  if (!rows.ok) {
    const missing = isMissingPayEvents(rows.status, rows.error);
    return NextResponse.json(
      { ok: true, ledger: missing ? 'not_ready' : 'error', months: [], totals: { inPi: 0, outPi: 0, count: 0 } },
      { headers: NO_STORE }
    );
  }

  const map = new Map<string, { month: string; inPi: number; outPi: number; count: number }>();
  let inPi = 0;
  let outPi = 0;
  let count = 0;

  for (const row of rows.data ?? []) {
    const amount = Number(row.amount_pi ?? 0) || 0;
    const month = monthOf(row.created_at);
    const bucket = map.get(month) ?? { month, inPi: 0, outPi: 0, count: 0 };
    if ((row.direction || 'u2a') === 'a2u') {
      bucket.outPi += amount;
      outPi += amount;
    } else {
      bucket.inPi += amount;
      bucket.count += 1;
      inPi += amount;
      count += 1;
    }
    map.set(month, bucket);
  }

  const round = (n: number) => Math.round(n * 1e7) / 1e7;
  const months = [...map.values()]
    .sort((a, b) => (a.month < b.month ? 1 : -1))
    .map(m => ({ month: m.month, inPi: round(m.inPi), outPi: round(m.outPi), count: m.count }));

  return NextResponse.json(
    { ok: true, ledger: 'ready', months, totals: { inPi: round(inPi), outPi: round(outPi), count } },
    { headers: NO_STORE }
  );
}
