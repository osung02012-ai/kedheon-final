import type { Metadata } from 'next';
import AppHeader from '../../components/AppHeader';
import AppDock from '../../components/AppDock';
import LegalLinks from '../../components/LegalLinks';
import { CORRECTION_KIND_LABEL, CORRECTION_LOG } from '../corrections';

/**
 * /corrections — FactFilter 정정 기록 (2026-12-23 P0-E · SSR)
 *
 *  · canonical 은 https://factfilter.kedheon.com/corrections (factfilter 서브도메인의 /corrections 가
 *    미들웨어에서 /factfilter/corrections 로 리라이트된다 — 같은 화면).
 *  · 안내 문구는 고정: 지금 정정이 필요한 항목은 없고, 정정이 생기면 이곳과 해당 카드 상단에
 *    정정 전/후 문장이 함께 표시된다.
 *  · 아래 이력은 공개 저장소 git log·diff 로 확인한 실제 변경만 담는다(app/factfilter/corrections.ts).
 */
const ORIGIN = 'https://factfilter.kedheon.com';
const PATH = '/corrections';
const CANONICAL = `${ORIGIN}${PATH}`;
const CANONICAL_KO = `${ORIGIN}${PATH}?lang=ko`;
const CANONICAL_EN = `${ORIGIN}${PATH}?lang=en`;

const TITLE_KO = 'FactFilter 정정 기록 — 게시 뒤 고친 내용';
const TITLE_EN = 'FactFilter Corrections — what changed after publication';
const DESC_KO =
  'FactFilter 팩트체크 카드의 정정·보강 기록. 아직 정정이 필요한 항목은 없고, 기존 주장이 정정되면 이곳과 해당 카드 상단에 정정 전/후 문장이 함께 표시됩니다.';
const DESC_EN =
  'Corrections and additions to FactFilter cards. Nothing requires a correction at present; if an earlier claim is corrected, the before-and-after wording appears here and at the top of that card.';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

function firstValue(v: string | string[] | undefined): string {
  return Array.isArray(v) ? v[0] ?? '' : v ?? '';
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const params = await searchParams;
  const raw = firstValue(params.lang).trim().toLowerCase().split('-')[0];
  const ko = raw === 'ko' || raw === 'kr';
  return {
    title: ko ? TITLE_KO : TITLE_EN,
    description: ko ? DESC_KO : DESC_EN,
    alternates: { canonical: ko ? CANONICAL_KO : CANONICAL_EN, languages: { ko: CANONICAL_KO, en: CANONICAL_EN } },
    openGraph: {
      title: ko ? TITLE_KO : TITLE_EN,
      description: ko ? DESC_KO : DESC_EN,
      url: ko ? CANONICAL_KO : CANONICAL_EN,
      siteName: ko ? 'FactFilter · 케데헌' : 'FactFilter · Kedheon',
      locale: ko ? 'ko_KR' : 'en_US',
      type: 'website'
    },
    robots: { index: true, follow: true }
  };
}

export default async function CorrectionsPage({ searchParams }: Props) {
  const params = await searchParams;
  const raw = firstValue(params.lang).trim().toLowerCase().split('-')[0];
  const ko = raw === 'ko' || raw === 'kr';
  const langParam = ko ? 'ko' : 'en';
  const backHref = `${ORIGIN}/?lang=${langParam}`;
  const otherHref = `${ORIGIN}${PATH}?lang=${ko ? 'en' : 'ko'}`;

  return (
    <div className="flex flex-col items-center bg-white min-h-dvh text-[#191f28] font-sans w-full kd-dock-space selection:bg-[#e5e8eb] overflow-x-clip">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[3000] focus:bg-[#191f28] focus:text-white focus:px-3 focus:py-2 focus:rounded-lg t-tag"
      >
        {ko ? '본문으로 바로 건너뛰기' : 'Skip to main content'}
      </a>

      <AppHeader
        brand={
          <a href={backHref} className="text-left leading-tight font-bold min-w-0 block">
            <p translate="no" className="notranslate t-brand text-[#191f28] italic uppercase">FactFilter</p>
            <span translate="no" className="notranslate block text-[#6b7684] t-tag font-mono uppercase whitespace-nowrap">
              CORRECTIONS
            </span>
          </a>
        }
      >
        <a
          href={backHref}
          className="t-tag font-semibold text-[#191f28] hover:text-[#4e5968] transition-colors whitespace-nowrap px-1"
        >
          ← FactFilter
        </a>
        <a
          href={otherHref}
          className="tap-target inline-flex min-h-[28px] items-center t-btn text-[#4e5968] hover:text-[#191f28] transition-colors whitespace-nowrap shrink-0"
        >
          {ko ? '🇺🇸 EN' : '🇰🇷 KO'}
        </a>
      </AppHeader>

      <main id="main" className="w-full max-w-3xl px-4 py-4">
        <header className="border-b border-[#e5e8eb] pb-4 pt-2">
          <p translate="no" className="notranslate t-tag font-mono uppercase tracking-wide text-[#6b7684]">
            FactFilter · {ko ? '정정 기록' : 'CORRECTIONS'}
          </p>
          <h1 className="text-[length:calc(24px*var(--pi-scale))] md:text-[length:calc(28px*var(--pi-scale))] font-bold leading-[1.25] tracking-[-0.03em] text-[#191f28] break-keep mt-1">
            {ko ? '정정 기록' : 'Corrections'}
          </h1>
          {/* 안내 문구 — 고정 (2026-12-23 P0-E) */}
          <p className="mt-2 t-body leading-[1.7] text-[#191f28] break-keep">
            {ko
              ? '아직 정정이 필요한 항목은 없습니다. 기존 주장이 정정되면 이곳과 해당 카드 상단에 정정 전/후 문장이 함께 표시됩니다.'
              : 'Nothing requires a correction at present. If an earlier claim is corrected, the before-and-after wording will be shown here and at the top of that card.'}
          </p>
          <p className="mt-1.5 t-tag text-[#6b7684] leading-[1.65] break-keep">
            {ko
              ? '아래 이력은 공개 저장소(osung02012-ai/kedheon-final)의 커밋 기록과 바뀐 문장을 직접 대조해 확인한 것만 싣습니다.'
              : 'The log below lists only changes confirmed against the public repository (osung02012-ai/kedheon-final) — commit history and the wording actually changed.'}
          </p>
        </header>

        <section aria-label={ko ? '정정 이력' : 'Correction log'} className="mt-4">
          <ul className="border-t border-[#e5e8eb] divide-y divide-[#e5e8eb]">
            {CORRECTION_LOG.map(e => (
              <li key={`${e.date}-${e.commit}`} className="py-4">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span translate="no" className="notranslate t-tag text-[#6b7684] tabular-nums whitespace-nowrap">{e.date}</span>
                  <span className="t-tag px-1.5 py-0.5 rounded border border-[#d1d6db] text-[#191f28] font-bold whitespace-nowrap">
                    {ko ? CORRECTION_KIND_LABEL[e.kind].ko : CORRECTION_KIND_LABEL[e.kind].en}
                  </span>
                  <span translate="no" className="notranslate t-tag font-mono text-[#6b7684]">{e.commit}</span>
                </div>
                <h2 className="t-card text-[#191f28] mt-1.5 break-keep">{ko ? e.scope.ko : e.scope.en}</h2>

                {(ko ? e.beforeKo && e.afterKo : e.beforeEn && e.afterEn) ? (
                  <div className="border-l-2 border-[#191f28] pl-2.5 py-0.5 mt-2 space-y-0.5">
                    <p className="t-sub text-[#6b7684] break-keep">
                      <span className="font-bold">{ko ? '정정 전' : 'Before'}</span> {ko ? e.beforeKo : e.beforeEn}
                    </p>
                    <p className="t-sub text-[#191f28] break-keep">
                      <span className="font-bold">{ko ? '→ 정정 후' : '→ After'}</span> {ko ? e.afterKo : e.afterEn}
                    </p>
                  </div>
                ) : null}

                <p className="t-sub text-[#4e5968] mt-2 leading-[1.7] break-keep">{ko ? e.ko : e.en}</p>
              </li>
            ))}
          </ul>
        </section>

        <p className="mt-5 t-tag text-[#6b7684] leading-[1.65] break-keep">
          {ko
            ? '정정 요청이나 틀린 곳을 발견하시면 FactFilter의 ‘검증 요청’으로 알려 주세요.'
            : 'Found something wrong? Tell us through “Request review” in FactFilter.'}
        </p>

        <LegalLinks lang={ko ? 'ko' : 'en'} className="mt-4 mb-2" />
      </main>

      <AppDock active="FACTFILTER" />
    </div>
  );
}
