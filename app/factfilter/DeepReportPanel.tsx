'use client';

import { useCallback, useEffect, useState } from 'react';
import { usePi } from '../components/PiProvider';
import type { usePiPayment } from '../components/usePiPayment';
import type { PayOutcome } from '../lib/piPaymentClient';
import { FACT_ENTITLEMENT, FACT_PRICE_PI, FACT_PRODUCT } from './lib/factPay';
import type { DeepReportView } from './lib/deepReport';

type PayHook = ReturnType<typeof usePiPayment>;

/**
 * FactFilter 4단계 — 심층 검증 리포트 패널 (유료 상품 `factfilter_report` 2 π · 제보 1건)
 *
 *  · 서버 `GET /api/fact/report/[id]` 만 읽는다. 화면이 리포트 내용을 만들어 내지 않는다.
 *  · 결제 전(402 report_locked)에는 **잠금과 가격만** 보여 주고, 결제가 서버 검증을 통과한 뒤에만
 *    다시 불러온다. 원장 미적용(503)이면 결제 버튼을 그리지 않고 "준비 중 — 돈은 나가지 않습니다".
 *  · 무박스·모노크롬 1px 선. KR/EN.
 */

interface LoadState {
  loading: boolean;
  report: DeepReportView | null;
  /** 서버가 돌려준 오류 코드(report_locked · ledger_not_ready · report_not_found …) */
  error: string | null;
  /** 402 가격 안내 */
  locked: { productId: string; pricePi: number } | null;
}

const TYPE_LABEL: Record<string, { ko: string; en: string }> = {
  channel: { ko: '채널', en: 'Channel' },
  reporter: { ko: '기자', en: 'Reporter' },
  outlet: { ko: '언론사', en: 'Outlet' }
};

export default function DeepReportPanel({ reportId, ko, pay }: { reportId: number; ko: boolean; pay: PayHook }) {
  const { accessToken, requireAuth } = usePi();
  const [state, setState] = useState<LoadState>({ loading: true, report: null, error: null, locked: null });
  const [payMsg, setPayMsg] = useState<string | null>(null);
  const [buying, setBuying] = useState(false);

  const load = useCallback(async () => {
    if (!accessToken) {
      setState({ loading: false, report: null, error: 'login_required', locked: null });
      return;
    }
    setState(prev => ({ ...prev, loading: true }));
    try {
      const res = await fetch(`/api/fact/report/${reportId}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: 'no-store'
      });
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; report?: DeepReportView; error?: string; productId?: string; pricePi?: number }
        | null;

      if (res.ok && data?.ok && data.report) {
        setState({ loading: false, report: data.report, error: null, locked: null });
        return;
      }
      if (res.status === 402 && data?.error === 'report_locked') {
        setState({
          loading: false,
          report: null,
          error: 'report_locked',
          locked: {
            productId: data.productId || FACT_PRODUCT.report,
            pricePi: Number(data.pricePi ?? FACT_PRICE_PI.report)
          }
        });
        return;
      }
      setState({ loading: false, report: null, error: data?.error || `http_${res.status}`, locked: null });
    } catch {
      setState({ loading: false, report: null, error: 'network', locked: null });
    }
  }, [accessToken, reportId]);

  useEffect(() => {
    void load();
  }, [load]);

  /** 결제를 열어도 되는 상태인가 — 카탈로그(서버 상수)의 판정만 따른다. */
  const itemBlocked = (): 'web' | 'payments' | 'catalog' | 'ledger' | 'not_open' | null => {
    const item = pay.catalog.find(c => c.id === FACT_PRODUCT.report);
    if (!pay.inPiBrowser) return 'web';
    if (!pay.paymentsReady) return 'payments';
    if (!item) return 'catalog';
    if (!item.sellable) return item.blockedReason === 'ledger_not_ready' ? 'ledger' : 'not_open';
    return null;
  };

  const blockedNote = (why: 'web' | 'payments' | 'catalog' | 'ledger' | 'not_open') =>
    why === 'web'
      ? ko
        ? '결제는 Pi Browser 앱 안에서만 됩니다. 지금은 결제창을 열지 않았고, 돈은 나가지 않습니다.'
        : 'Payment only works inside the Pi Browser app. No checkout was opened and no Pi moved.'
      : ko
        ? '준비 중 — 서버 원장이 준비되면 열립니다. 지금은 결제창을 열지 않았고, 돈은 나가지 않습니다.'
        : 'Preparing — it opens once the server ledger is ready. No checkout was opened and no Pi moved.';

  const buy = async () => {
    setPayMsg(null);
    if (!requireAuth(ko ? '심층 리포트 열람' : 'Deep report access')) return;
    const blocked = itemBlocked();
    if (blocked) {
      setPayMsg(blockedNote(blocked));
      return;
    }
    setBuying(true);
    try {
      const outcome: PayOutcome = await pay.buy(
        FACT_PRODUCT.report,
        { reportId: String(reportId) },
        `FactFilter deep report · #${reportId}`
      );
      if (outcome.ok) {
        await load();
        return;
      }
      if (outcome.status === 'cancelled') setPayMsg(ko ? '결제를 취소했습니다.' : 'Payment cancelled.');
      else if (outcome.status === 'login_required') setPayMsg(ko ? 'π KYC 로그인이 필요합니다.' : 'Sign in with Pi first.');
      else if (outcome.status === 'not_pi_browser') setPayMsg(blockedNote('web'));
      else if (outcome.status === 'unverified')
        setPayMsg(
          ko
            ? '결제는 끝났지만 서버 확인이 아직입니다. 잠시 뒤 다시 열어 보세요 — 권한이 붙으면 자동으로 열립니다.'
            : 'Payment went through but the server has not confirmed yet. Reopen shortly — it unlocks once the grant lands.'
        );
      else setPayMsg(outcome.message || (ko ? '결제가 완료되지 않았습니다.' : 'Payment did not complete.'));
    } finally {
      setBuying(false);
    }
  };

  const box = 'border-t border-[#e5e8eb] pt-3 mt-2';

  if (state.loading) {
    return (
      <div className={box}>
        <p className="t-sub text-[#6b7684]">{ko ? '심층 리포트를 불러오는 중…' : 'Loading deep report…'}</p>
      </div>
    );
  }

  if (state.error === 'login_required') {
    return (
      <div className={box}>
        <p className="t-sub text-[#4e5968]">
          {ko ? '심층 리포트는 π KYC 로그인 후 열람할 수 있습니다.' : 'Deep reports open after signing in with Pi.'}
        </p>
        <button
          onClick={() => requireAuth(ko ? '심층 리포트 열람' : 'Deep report access')}
          className="mt-2 t-btn px-3 py-1.5 rounded-md border border-[#191f28] text-[#191f28] hover:bg-[#191f28] hover:text-white transition-colors"
        >
          🔒 {ko ? 'π로 로그인' : 'Sign in with Pi'}
        </button>
      </div>
    );
  }

  if (state.error && state.error !== 'report_locked') {
    const text =
      state.error === 'ledger_not_ready'
        ? ko
          ? '준비 중 — 서버 원장이 준비되면 열립니다. 지금은 결제창을 열지 않았고, 돈은 나가지 않습니다.'
          : 'Preparing — opens once the server ledger is ready. No checkout was opened and no Pi moved.'
        : state.error === 'report_not_found'
          ? ko
            ? '서버 원장에서 이 제보를 찾지 못했습니다.'
            : 'This report is not in the server ledger.'
          : ko
            ? '리포트를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.'
            : 'Could not load the report. Please try again shortly.';
    return (
      <div className={box}>
        <p className="t-sub text-[#4e5968]">{text}</p>
        <button
          onClick={() => void load()}
          className="mt-2 t-tag text-[#4e5968] underline decoration-[#8b95a1]/40 underline-offset-2 hover:text-[#191f28]"
        >
          {ko ? '다시 불러오기' : 'Reload'}
        </button>
      </div>
    );
  }

  if (state.error === 'report_locked' && state.locked) {
    const blocked = itemBlocked();
    return (
      <div className={box}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h4 className="t-card text-[#191f28]">📄 {ko ? '심층 검증 리포트' : 'Deep verification report'}</h4>
          <span className="t-tag text-[#6b7684]">
            {state.locked.pricePi} π · {ko ? '제보 1건 열람' : 'one report'}
          </span>
        </div>
        <p className="t-sub text-[#4e5968] mt-1">
          {ko
            ? '이 제보의 접수 내용 · 근거 링크 · 검증 단계 · 시민 참여 수치 · 같은 대상을 가리키는 다른 제보를 한 장으로 모아 봅니다. 확정 판정이 아니라 원장에 남은 근거의 정리입니다.'
            : 'One page gathering the submission, its evidence link, the verification stage, citizen counts and other reports on the same target. Not a verdict — a summary of what the ledger holds.'}
        </p>
        {blocked ? (
          <p className="t-tag text-[#6b7684] mt-2">{blockedNote(blocked)}</p>
        ) : (
          <button
            onClick={() => void buy()}
            disabled={buying}
            className="mt-2 t-btn px-3 py-2 rounded-md bg-[#191f28] text-white hover:bg-[#2b3340] transition-colors disabled:opacity-50"
          >
            {buying
              ? ko
                ? '결제·서버 확인 중…'
                : 'Paying and verifying…'
              : `🔓 ${state.locked.pricePi} π${ko ? '로 이 리포트 열람' : ' to open this report'}`}
          </button>
        )}
        {payMsg && <p className="t-tag text-[#dc2626] mt-2">{payMsg}</p>}
      </div>
    );
  }

  const report = state.report;
  if (!report) return null;

  const typeLabel = TYPE_LABEL[report.type] || TYPE_LABEL.reporter;
  const stageText = ko ? report.stage.ko : report.stage.en;

  return (
    <div className={box}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="t-card text-[#191f28]">
          📄 {ko ? '심층 검증 리포트' : 'Deep verification report'}
          {report.ticket && (
            <span translate="no" className="notranslate font-mono t-tag text-[#6b7684]">
              {' '}
              · {report.ticket}
            </span>
          )}
        </h4>
        <span className="t-tag text-[#191f28] font-bold">
          {report.stage.index}/{report.stage.total} {stageText}
        </span>
      </div>

      {/* 대상 · 유형 · 국가 */}
      <dl className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-x-4 gap-y-1 t-tag">
        <div className="min-w-0">
          <dt className="text-[#6b7684]">{ko ? '대상' : 'Target'}</dt>
          <dd className="text-[#191f28] font-bold break-all">{report.target.name || '—'}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[#6b7684]">{ko ? '유형' : 'Type'}</dt>
          <dd className="text-[#191f28]">{ko ? typeLabel.ko : typeLabel.en}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[#6b7684]">{ko ? '국가' : 'Country'}</dt>
          <dd className="text-[#191f28]">{report.country}</dd>
        </div>
      </dl>

      {/* 근거 링크 — 원문이 지워져도 이 주소와 봉인 지문이 남는다 */}
      {report.target.url && (
        <p className="t-sub mt-2 border-l border-[#e5e8eb] pl-2.5 break-all">
          <span className="text-[#191f28] font-bold">{ko ? '근거 원문:' : 'Evidence:'}</span>{' '}
          <a
            href={report.target.url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="text-[#4e5968] underline decoration-[#8b95a1]/40 underline-offset-2 hover:text-[#191f28]"
          >
            {report.target.url}
          </a>
        </p>
      )}

      {/* 접수 내용 */}
      {report.detail && (
        <p className="t-sub text-[#4e5968] mt-2 whitespace-pre-wrap break-words">{report.detail}</p>
      )}

      {/* 검증 단계 — 확정 전에는 결론을 쓰지 않는다 */}
      <ol className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        {report.steps.map(step => (
          <li
            key={step.key}
            className={`t-tag px-2 py-1.5 border ${
              step.state === 'done'
                ? 'border-[#191f28] text-[#191f28]'
                : step.state === 'current'
                  ? 'border-[#191f28] border-dashed text-[#191f28] font-bold'
                  : 'border-[#e5e8eb] text-[#8b95a1]'
            }`}
          >
            <span className="font-mono" translate="no">
              {step.index}
            </span>{' '}
            {ko ? step.ko : step.en}
          </li>
        ))}
      </ol>

      {/* 지표 — 서버가 실제로 센 값만 */}
      <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-1 t-tag">
        <div>
          <div className="text-[#6b7684]">{ko ? '접수 후 경과' : 'Days open'}</div>
          <div className="text-[#191f28] font-bold">
            {report.metrics.daysOpen === null ? '—' : ko ? `${report.metrics.daysOpen}일` : `${report.metrics.daysOpen}d`}
          </div>
        </div>
        <div>
          <div className="text-[#6b7684]">{ko ? '같은 대상 제보' : 'Same target'}</div>
          <div className="text-[#191f28] font-bold">{report.metrics.related}</div>
        </div>
        <div>
          <div className="text-[#6b7684]">{ko ? '시민 참여' : 'Citizens'}</div>
          <div className="text-[#191f28] font-bold">{report.metrics.supporters}</div>
        </div>
        <div>
          <div className="text-[#6b7684]">{ko ? '판정 분포' : 'Verdicts'}</div>
          <div className="text-[#191f28] font-bold">
            {report.metrics.verdicts.endorse}·{report.metrics.verdicts.dispute}·{report.metrics.verdicts.unsure}
          </div>
        </div>
      </div>

      {/* 같은 대상을 가리키는 다른 제보 */}
      {report.related.length > 0 && (
        <div className="mt-3">
          <p className="t-tag text-[#6b7684] uppercase">{ko ? '같은 대상을 가리키는 제보' : 'Other reports on this target'}</p>
          <ul className="mt-1 space-y-1">
            {report.related.map(row => (
              <li key={row.id} className="t-tag flex flex-wrap items-baseline justify-between gap-1 border-b border-[#e5e8eb] pb-1 last:border-0">
                <span className="text-[#191f28] min-w-0 truncate">{row.targetName || '—'}</span>
                <span className="text-[#6b7684] whitespace-nowrap">
                  <span translate="no" className="notranslate font-mono">
                    {row.ticket || `#${row.id}`}
                  </span>{' '}
                  · {ko ? row.ko : row.en}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="t-tag text-[#8b95a1] mt-3 border-l border-[#e5e8eb] pl-2.5">
        {ko ? report.disclosure.ko : report.disclosure.en}
      </p>
      <p className="t-tag text-[#8b95a1] mt-1">
        {ko ? '열람 권한' : 'Access'}: {FACT_ENTITLEMENT.report} · {ko ? '이 제보 영구' : 'permanent for this report'}
      </p>
    </div>
  );
}
