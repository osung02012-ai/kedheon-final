'use client';

import React from 'react';

/**
 * 6대 앱 공통 '대표 얼굴 + 1줄 정체성' 띠
 * (Kedheon · Civil · FactFilter · Hangang · XAEA12 · Vendor)
 *
 *  · 앱에 딱 들어갔을 때 "이 앱은 무슨 앱인가"가 한 덩어리로 읽히도록 6개 앱이 같은 규격을 쓴다:
 *
 *      [대표 이미지 96px]  굵은 1줄 정체성          ← 이 앱은 무슨 앱인가
 *      핵심 요약 1줄 ··············· 자세히 ▾      ← 클릭하면 긴 소개가 펼쳐진다
 *      ───────────────────────────────────
 *      footer(상태·수치 1줄, 접지 않음)
 *
 *  · 대표 이미지는 핸드폰(390px)에서도 아트워크가 또렷하게 읽히도록 96px(데스크톱 112px)로
 *    키운다. 2026-12-07 주군 지적: "디자인 잘해놓고 핸드폰으로 보이지도 않아".
 *  · 긴 소개 문단은 접어 두고 `자세히`를 눌렀을 때만 펼친다 — 화면을 늘리지 않는다.
 *  · 앱 이름·모노 부제는 바로 위 sticky 상단바가 이미 쓰고 있다. 띠 안에서 같은 이름을 한 번 더
 *    쓰면 제목이 두 번 반복된 것처럼 보이므로, 이 띠는 '이 앱은 무슨 앱인가' 한 줄부터 시작한다.
 *
 *  ▸ variant
 *    - 'card' (기본값) : 흰 카드 + 2px 대표 얼굴 프레임 + 붉은 상단 1.5px + 옅은 그림자.
 *      Civil · FactFilter · Hangang · XAEA12 · Vendor 가 지금 쓰는 모습 그대로다.
 *    - 'editorial'    : 2026-12-08 케데헌 기준 1호 — **겉박스 없음**. 열린 흰 지면 위에
 *      112px(데스크톱 128px) 대표 얼굴 + 1줄 정체성 + 요약만 놓고, footer 는 얇은 1px 구분선으로만 나눈다.
 *      (주군 지시: "박스는 가장 유치한 디자인이야. 박스 없이 정리가 안되?")
 */
export default function AppIdentity({
  identity,
  summary,
  detail,
  detailLabel = '자세히',
  symbol,
  symbolLabel,
  symbolCaption,
  footer,
  right,
  variant = 'card'
}: {
  /** 굵은 1줄 정체성 — "이 앱은 무슨 앱인가" */
  identity: React.ReactNode;
  /** 1줄 핵심 요약 */
  summary: React.ReactNode;
  /** `자세히`를 눌렀을 때 펼칠 긴 소개(없으면 토글도 없다) */
  detail?: React.ReactNode;
  detailLabel?: string;
  /** 대표 얼굴 — 그림 또는 글자 타일 (정사각 프레임을 꽉 채워 그린다) */
  symbol: React.ReactNode;
  /** 대표 얼굴 아래 이름표 — 예: `수호자 범` (2026-12-15 범 컨셉 통합) */
  symbolLabel?: React.ReactNode;
  /** 이름표 아래 한 줄 캡션 — 예: `생태계 수호자 · 곁에 있기 때문에 지킨다` */
  symbolCaption?: React.ReactNode;
  /** 띠 아래 1줄 상태·수치 (접지 않는다) */
  footer?: React.ReactNode;
  /** 이름 줄 오른쪽 끝의 작은 배지 */
  right?: React.ReactNode;
  /** 'card' = 기존 카드형(기본) · 'editorial' = 무박스 편집 레이아웃(케데헌 1호) */
  variant?: 'card' | 'editorial';
}) {
  const editorial = variant === 'editorial';

  const summaryBlock = detail ? (
    <details className={editorial ? 'group mt-3' : 'group mt-2.5'}>
      <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden flex items-start justify-between gap-2">
        <p className={`leading-snug min-w-0 ${editorial ? 'text-[length:calc(14px*var(--pi-scale))] text-[#4e5968] leading-[1.65]' : 't-sub text-neutral-500'}`}>{summary}</p>
        <span
          className={`shrink-0 whitespace-nowrap transition-colors ${
            editorial
              ? 'text-[length:calc(12px*var(--pi-scale))] font-medium text-[#6b7684] group-hover:text-[#191f28]'
              : 't-tag text-neutral-400 group-hover:text-[#dc2626]'
          }`}
        >
          {detailLabel} <span aria-hidden="true" className="group-open:hidden">▾</span>
          <span aria-hidden="true" className="hidden group-open:inline">▴</span>
        </span>
      </summary>
      <div
        className={`text-neutral-500 mt-2 border-t border-neutral-100 pt-2 md:max-w-3xl ${
          editorial ? 'text-[length:calc(14px*var(--pi-scale))] leading-[1.7] text-[#4e5968]' : 't-sub leading-relaxed'
        }`}
      >
        {detail}
      </div>
    </details>
  ) : (
    <p className={`leading-snug ${editorial ? 'text-[length:calc(14px*var(--pi-scale))] text-[#4e5968] mt-2 leading-[1.65]' : 't-sub text-neutral-500 mt-2.5'}`}>{summary}</p>
  );

  /* ── editorial : 무박스 편집 레이아웃 ─────────────────────────────── */
  if (editorial) {
    return (
      <section aria-labelledby="app-identity" className="w-full bg-white text-left">
        <div className="pt-2 pb-4 md:pt-3 md:pb-5">
          <div className="flex items-start gap-4 md:gap-5">
            {/* 대표 얼굴 112px / 데스크톱 128px — 프레임은 남기는 최소 예외.
                2026-12-08 주군 지시: "닷파이 보이지도 않잖아, 지우고 차라리 키워. 이미지를."
                → 그림 안의 KEDHEON.PI 띠를 잘라낸 새 크롭(512²)에 맞춰 한 체급 더 키웠다. */}
            <figure className="shrink-0 w-28 md:w-32 m-0 text-center">
              <div className="w-28 h-28 md:w-32 md:h-32 rounded-xl border border-[#e5e8eb] bg-[#f4f5f7] overflow-hidden flex items-center justify-center">
                {symbol}
              </div>
              {/* 이름표 — 그림과 '범'이라는 이름을 잇는다. 그림이 무슨 범인지 이름이 말한다. */}
              {symbolLabel && (
                <figcaption className="mt-1.5">
                  <p className="t-tag font-bold text-[#191f28] leading-none break-keep">{symbolLabel}</p>
                  {symbolCaption && (
                    <p className="mt-1 t-tag text-[#6b7684] leading-[1.45] break-keep">{symbolCaption}</p>
                  )}
                </figcaption>
              )}
            </figure>

            <div className="min-w-0 flex-1">
              <h1
                id="app-identity"
                className="text-[length:calc(21px*var(--pi-scale))] md:text-[length:calc(23px*var(--pi-scale))] font-bold leading-[1.28] tracking-[-0.03em] text-[#191f28] break-keep"
              >
                {identity}
              </h1>
              {summaryBlock}
            </div>

            {right && <div className="shrink-0 self-start">{right}</div>}
          </div>
        </div>

        {footer && <div className="border-t border-[#e5e8eb] py-2.5">{footer}</div>}
      </section>
    );
  }

  /* ── card : 기존 카드형 (다른 5개 앱 그대로) ───────────────────────── */
  return (
    <section
      aria-labelledby="app-identity"
      className="w-full bg-white rounded-2xl border border-black/10 shadow-[0_4px_18px_rgba(16,24,40,0.10)] relative overflow-hidden text-left"
    >
      <div className="absolute top-0 left-0 w-full h-1.5 bg-[#dc2626]" aria-hidden="true" />

      <div className="px-4 pt-4 pb-3 md:px-5 md:pt-4.5 md:pb-3.5">
        <div className="flex items-center gap-3.5 md:gap-4">
          {/* 대표 얼굴 — 96px(모바일) / 112px(데스크톱). 앱의 얼굴로서 존재감을 세운다. */}
          <figure className="shrink-0 w-24 md:w-28 m-0 text-center">
            <div className="w-24 h-24 md:w-28 md:h-28 rounded-2xl border-2 border-black/15 bg-neutral-50 overflow-hidden flex items-center justify-center shadow-md">
              {symbol}
            </div>
            {symbolLabel && (
              <figcaption className="mt-1.5">
                <p className="t-tag font-bold text-black leading-none break-keep">{symbolLabel}</p>
                {symbolCaption && (
                  <p className="mt-1 t-tag text-neutral-500 leading-[1.45] break-keep">{symbolCaption}</p>
                )}
              </figcaption>
            )}
          </figure>

          <div className="min-w-0 flex-1">
            <h1 id="app-identity" className="text-[length:calc(18px*var(--pi-scale))] md:text-[length:calc(19px*var(--pi-scale))] font-bold leading-[1.32] tracking-[-0.02em] text-black break-keep">
              {identity}
            </h1>
          </div>

          {right && <div className="shrink-0 self-start">{right}</div>}
        </div>

        {summaryBlock}
      </div>

      {footer && (
        <div className="border-t border-black/[0.08] bg-neutral-50 px-4 py-2 md:px-5">{footer}</div>
      )}
    </section>
  );
}
