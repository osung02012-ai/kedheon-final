/**
 * FactFilter 4단계 — 심층 검증 리포트 조립 (순수 함수)
 *
 *  유료 상품 `factfilter_report`(2 π)가 여는 것은 **없던 판정**이 아니라
 *  **원장에 실제로 남아 있는 근거를 한 장으로 모은 것**이다. 이 원칙을 코드로 고정한다.
 *
 *  · 서버가 실제로 가진 것만 쓴다 — 접수 내용·근거 URL·상태·시민 참여 수·같은 대상을 가리키는
 *    다른 제보. 없는 값은 0 또는 null 로 두고 지어내지 않는다.
 *  · 판정은 확정 전에는 쓰지 않는다. 현재 단계(접수 → 근거 확인 → 시민 패널 → 확정)만 보여 준다.
 *  · 문구는 KR/EN 두 벌을 함께 만든다(화면은 골라 쓴다).
 */

export type ReportStageKey = 'received' | 'evidence' | 'panel' | 'confirmed';

export const REPORT_STAGE_TOTAL = 4;

const STAGE_TEXT: Record<ReportStageKey, { ko: string; en: string; index: 1 | 2 | 3 | 4 }> = {
  received: { ko: '접수 완료', en: 'Received', index: 1 },
  evidence: { ko: '근거 확인', en: 'Evidence check', index: 2 },
  panel: { ko: '시민 패널 검증', en: 'Citizen panel', index: 3 },
  confirmed: { ko: '원장 확정', en: 'Confirmed on ledger', index: 4 }
};

/** DB status → 단계. 모르는 상태는 가장 낮은 단계로 둔다(모르는 것을 완료로 올리지 않는다). */
export function reportStageOf(status: unknown): ReportStageKey {
  const s = String(status ?? '').trim().toLowerCase();
  if (s === 'verified' || s === 'confirmed') return 'confirmed';
  if (s === 'panel' || s === 'panel_review') return 'panel';
  if (s === 'verifying' || s === 'reviewing' || s === 'in_review') return 'evidence';
  return 'received';
}

export interface DeepReportSource {
  report: {
    id: number;
    ticket: string | null;
    country: string | null;
    type: string | null;
    targetName: string;
    targetUrl: string;
    detail: string;
    status: string | null;
    votes: number;
    createdAt: string | null;
  };
  /** 같은 대상을 가리키는 다른 제보(원장에서 실제로 조회된 것만) */
  related: Array<{ id: number; ticket: string | null; targetName: string; status: string | null; createdAt: string | null }>;
  /** fact_votes 집계 — 지지·반대·보류 */
  verdicts: Record<string, number>;
  now?: number;
}

export interface DeepReportStep {
  key: ReportStageKey;
  index: number;
  state: 'done' | 'current' | 'pending';
  ko: string;
  en: string;
}

export interface DeepReportView {
  reportId: number;
  ticket: string | null;
  country: string;
  type: string;
  target: { name: string; url: string };
  detail: string;
  status: string;
  stage: { key: ReportStageKey; index: number; total: number; ko: string; en: string };
  steps: DeepReportStep[];
  metrics: {
    daysOpen: number | null;
    related: number;
    supporters: number;
    verdicts: { endorse: number; dispute: number; unsure: number };
  };
  related: Array<{ id: number; ticket: string | null; targetName: string; status: string; ko: string; en: string }>;
  disclosure: { ko: string; en: string };
  generatedAt: string;
}

const DISCLOSURE = {
  ko: '이 리포트는 확정 판정이 아니라, 서버 원장에 남아 있는 접수 내용·근거 링크·시민 참여 수치를 한 장으로 정리한 것입니다. 확정 전에는 결론을 쓰지 않으며, 판정이 바뀌면 같은 주소에 최신 상태가 반영됩니다.',
  en: 'This report is not a verdict. It gathers what the server ledger actually holds — the submission, the evidence link and citizen counts. No conclusion is written before confirmation; when the status changes, this same page reflects it.'
};

/** 접수 시각 → 지난 일수(정수). 시각이 없거나 깨졌으면 null. */
export function daysOpenOf(createdAt: string | null, now = Date.now()): number | null {
  if (!createdAt) return null;
  const t = Date.parse(createdAt);
  if (!Number.isFinite(t)) return null;
  return Math.max(0, Math.floor((now - t) / 86_400_000));
}

export function buildDeepReport(input: DeepReportSource): DeepReportView {
  const stageKey = reportStageOf(input.report.status);
  const stage = STAGE_TEXT[stageKey];
  const verdicts = {
    endorse: Math.max(0, Math.trunc(Number(input.verdicts.endorse ?? 0) || 0)),
    dispute: Math.max(0, Math.trunc(Number(input.verdicts.dispute ?? 0) || 0)),
    unsure: Math.max(0, Math.trunc(Number(input.verdicts.unsure ?? 0) || 0))
  };
  const supporters = verdicts.endorse + verdicts.dispute + verdicts.unsure;

  const steps: DeepReportStep[] = (Object.keys(STAGE_TEXT) as ReportStageKey[]).map(key => {
    const text = STAGE_TEXT[key];
    const state: DeepReportStep['state'] =
      text.index < stage.index ? 'done' : text.index === stage.index ? 'current' : 'pending';
    return { key, index: text.index, state, ko: text.ko, en: text.en };
  });

  return {
    reportId: input.report.id,
    ticket: input.report.ticket,
    country: input.report.country || 'GLOBAL',
    type: input.report.type || 'reporter',
    target: { name: input.report.targetName || '', url: input.report.targetUrl || '' },
    detail: input.report.detail || '',
    status: input.report.status || 'pending',
    stage: { key: stageKey, index: stage.index, total: REPORT_STAGE_TOTAL, ko: stage.ko, en: stage.en },
    steps,
    metrics: {
      daysOpen: daysOpenOf(input.report.createdAt, input.now),
      related: input.related.length,
      // 원장의 votes 열(접수 시 1)과 시민 투표 집계는 다른 값이다 — 화면이 둘 다 따로 쓴다.
      supporters,
      verdicts
    },
    related: input.related.map(row => {
      const key = reportStageOf(row.status);
      return {
        id: row.id,
        ticket: row.ticket,
        targetName: row.targetName,
        status: row.status || 'pending',
        ko: STAGE_TEXT[key].ko,
        en: STAGE_TEXT[key].en
      };
    }),
    disclosure: DISCLOSURE,
    generatedAt: new Date(input.now ?? Date.now()).toISOString()
  };
}
