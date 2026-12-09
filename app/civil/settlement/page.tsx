import type { Metadata } from 'next';
import Link from 'next/link';
import { sbSelect, supabaseConfigured } from '../../lib/supabaseAdmin';
import { isMissingPayEvents } from '../../lib/paySettle';

/**
 * /civil/settlement — 시민 검증 풀 후원의 월별 정산 **공개** 페이지 (D4=A)
 *
 *  · 후원 화면이 약속한 "지출 내역 공개"를 실제 화면으로 만든다. 개인 정보 없이 월·건수·합계만.
 *  · pay_events 가 아직 없으면 "집계 준비 중"으로 정직하게 표시한다(빈 표를 성과처럼 꾸미지 않는다).
 *  · 공개 자료이므로 검색 허용.
 */

export const metadata: Metadata = {
  title: 'Civil — 시민 검증 풀 정산 공개',
  description: 'Civil 시민 검증 풀 후원의 월별 입금·집행 합계를 공개합니다. 개인 정보는 포함하지 않습니다.',
  alternates: { canonical: 'https://civil.kedheon.com/settlement' }
};

export const dynamic = 'force-dynamic';

interface Row {
  amount_pi: number | string | null;
  created_at: string | null;
  direction: string | null;
}

interface Bucket {
  month: string;
  inPi: number;
  outPi: number;
  count: number;
}

async function loadMonths(): Promise<{ ledger: string; months: Bucket[]; inPi: number; outPi: number; count: number }> {
  const empty = { ledger: 'unconfigured', months: [] as Bucket[], inPi: 0, outPi: 0, count: 0 };
  if (!supabaseConfigured()) return empty;

  const rows = await sbSelect<Row>(
    'pay_events',
    'select=amount_pi,created_at,direction&kind=eq.donation&status=in.(completed,released)&order=created_at.desc&limit=5000'
  );
  if (!rows.ok) {
    return { ...empty, ledger: isMissingPayEvents(rows.status, rows.error) ? 'not_ready' : 'error' };
  }

  const map = new Map<string, Bucket>();
  let inPi = 0;
  let outPi = 0;
  let count = 0;
  for (const row of rows.data ?? []) {
    const amount = Number(row.amount_pi ?? 0) || 0;
    const t = row.created_at ? Date.parse(row.created_at) : NaN;
    const month = Number.isFinite(t) ? new Date(t).toISOString().slice(0, 7) : '—';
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
  return {
    ledger: 'ready',
    months: [...map.values()].sort((a, b) => (a.month < b.month ? 1 : -1)).map(m => ({ ...m, inPi: round(m.inPi), outPi: round(m.outPi) })),
    inPi: round(inPi),
    outPi: round(outPi),
    count
  };
}

export default async function CivilSettlementPage() {
  const data = await loadMonths();

  return (
    <main className="min-h-screen bg-white text-[#191f28] px-4 py-6">
      <div className="mx-auto w-full max-w-md space-y-4">
        <header className="space-y-1">
          <p className="t-tag text-[#8b95a1]">
            <Link href="/" className="underline underline-offset-2 hover:text-[#191f28]">Civil</Link> · settlement
          </p>
          <h1 className="t-section-lg text-[#191f28]">시민 검증 풀 정산 공개</h1>
          <p className="t-sub text-[#4e5968] leading-[1.65]">
            후원금은 238개국 안건의 KYC 검증·감사에만 씁니다. 아래는 월별 <strong className="font-bold">입금 합계</strong>와{' '}
            <strong className="font-bold">집행 합계</strong>입니다. 개인 정보(uid·닉네임·금액)는 공개하지 않습니다.
          </p>
        </header>

        <section className="border border-[#e5e8eb] rounded-xl p-4">
          <div className="flex items-baseline justify-between gap-2">
            <p className="t-tag text-[#8b95a1]">누적 입금</p>
            <p translate="no" className="notranslate t-card text-[#191f28] tabular-nums">{data.inPi} π</p>
          </div>
          <div className="flex items-baseline justify-between gap-2 mt-1">
            <p className="t-tag text-[#8b95a1]">누적 집행</p>
            <p translate="no" className="notranslate t-card text-[#191f28] tabular-nums">{data.outPi} π</p>
          </div>
          <p className="t-tag text-[#8b95a1] mt-1.5">후원 건수 {data.count.toLocaleString()}</p>
        </section>

        <section className="space-y-2">
          <h2 className="t-subhead text-[#191f28]">월별 내역</h2>
          {data.months.length === 0 ? (
            <div className="border border-[#e5e8eb] rounded-xl p-4">
              <p className="t-sub text-[#8b95a1]">
                {data.ledger === 'not_ready'
                  ? '결제 원장(pay_events)이 아직 적용되지 않아 집계할 수 없습니다. 적용 후 7일 안에 첫 달이 채워집니다.'
                  : '아직 집계된 후원이 없습니다. 첫 후원이 확인되면 이 달부터 표시됩니다.'}
              </p>
            </div>
          ) : (
            <ul className="border border-[#e5e8eb] rounded-xl divide-y divide-[#f2f4f6] overflow-hidden">
              {data.months.map(m => (
                <li key={m.month} className="px-3 py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p translate="no" className="notranslate t-sub text-[#191f28] font-mono">{m.month}</p>
                    <p className="t-tag text-[#8b95a1]">{m.count.toLocaleString()}건</p>
                  </div>
                  <p translate="no" className="notranslate t-tag text-[#4e5968] tabular-nums text-right">
                    +{m.inPi} π{m.outPi > 0 ? ` / −${m.outPi} π` : ''}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <p className="t-tag text-[#8b95a1] leading-relaxed border-t border-[#f2f4f6] pt-3">
          집행은 검증·감사 실비에 대해서만 이루어지며, 건별 증빙은 이해관계자 요청 시 제공합니다. 결제는 Pi Browser 안에서만
          진행되고 모든 결제는 Pi 원장과 대조해 검증합니다.
        </p>
      </div>
    </main>
  );
}
