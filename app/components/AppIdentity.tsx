'use client';

import React from 'react';

/**
 * 6대 앱 공통 '대표 얼굴 + 1줄 정체성' 띠
 * (Kedheon · Civil · FactFilter · Hangang · XAEA12 · Vendor)
 *
 *  · 앱에 딱 들어갔을 때 "이 앱은 무슨 앱인가"가 한 덩어리로 읽히도록 6개 앱이 같은 규격을 쓴다:
 *
 *      [심볼 36px]  앱 이름 · 부제(모노)          ← 대표 얼굴(작게)
 *                   굵은 1줄 정체성               ← 이 앱은 무슨 앱인가
 *      핵심 요약 1줄 ··············· 자세히 ▾      ← 클릭하면 긴 소개가 펼쳐진다
 *      ───────────────────────────────────
 *      footer(상태·수치 1줄, 접지 않음)
 *
 *  · 긴 소개 문단은 접어 두고 `자세히`를 눌렀을 때만 펼친다 — 화면을 늘리지 않는다.
 *  · 심볼은 28~36px 로 절제한다. 그림이 클수록 유치해 보이므로 대표 얼굴은 작게만 둔다.
 */
export default function AppIdentity({
  name,
  kicker,
  identity,
  summary,
  detail,
  detailLabel = '자세히',
  symbol,
  footer,
  right
}: {
  /** 앱 이름 — Kedheon · Civil · FactFilter · Hangang · XAEA12 · Vendor */
  name: string;
  /** 앱 이름 옆 모노 부제 (예: K-CULTURE PASS) */
  kicker?: string;
  /** 굵은 1줄 정체성 — "이 앱은 무슨 앱인가" */
  identity: React.ReactNode;
  /** 1줄 핵심 요약 */
  summary: React.ReactNode;
  /** `자세히`를 눌렀을 때 펼칠 긴 소개(없으면 토글도 없다) */
  detail?: React.ReactNode;
  detailLabel?: string;
  /** 작은 대표 얼굴 — 그림 또는 글자 타일 */
  symbol: React.ReactNode;
  /** 띠 아래 1줄 상태·수치 (접지 않는다) */
  footer?: React.ReactNode;
  /** 이름 줄 오른쪽 끝의 작은 배지 */
  right?: React.ReactNode;
}) {
  return (
    <section
      aria-label={`${name} — ${typeof identity === 'string' ? identity : ''}`}
      className="w-full bg-white rounded-2xl border border-[#E5E7EB] shadow-[var(--card-shadow)] relative overflow-hidden text-left"
    >
      <div className="absolute top-0 left-0 w-full h-1 bg-[#dc2626]" aria-hidden="true" />

      <div className="px-3 pt-2.5 pb-2 md:px-4 md:pt-3 md:pb-2.5">
        <div className="flex items-center gap-2.5 md:gap-3">
          {/* 대표 얼굴 — 36px(모바일) / 40px(데스크톱). 절제된 크기만 쓴다. */}
          <div className="shrink-0 w-9 h-9 md:w-10 md:h-10 rounded-[10px] border border-[#E5E7EB] bg-white overflow-hidden flex items-center justify-center">
            {symbol}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-1.5 min-w-0">
              <span
                translate="no"
                className="notranslate t-brand italic uppercase text-black leading-none truncate shrink-0 max-w-[70%]"
              >
                {name}
              </span>
              {kicker && (
                <span
                  translate="no"
                  className="notranslate t-tag font-mono uppercase text-gray-400 leading-none truncate"
                >
                  {kicker}
                </span>
              )}
            </div>
            <h1 className="mt-1 text-[length:calc(15px*var(--pi-scale))] font-bold leading-snug tracking-[-0.01em] text-black">
              {identity}
            </h1>
          </div>

          {right && <div className="shrink-0 self-start">{right}</div>}
        </div>

        {detail ? (
          <details className="group mt-1.5">
            <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden flex items-start justify-between gap-2">
              <p className="t-sub text-neutral-500 leading-snug min-w-0">{summary}</p>
              <span className="shrink-0 t-tag text-neutral-400 group-hover:text-[#dc2626] transition-colors whitespace-nowrap">
                {detailLabel} <span aria-hidden="true" className="group-open:hidden">▾</span>
                <span aria-hidden="true" className="hidden group-open:inline">▴</span>
              </span>
            </summary>
            <div className="t-sub text-neutral-500 leading-relaxed mt-1.5 border-t border-neutral-100 pt-1.5 md:max-w-3xl">
              {detail}
            </div>
          </details>
        ) : (
          <p className="t-sub text-neutral-500 leading-snug mt-1.5">{summary}</p>
        )}
      </div>

      {footer && (
        <div className="border-t border-[#E5E7EB] bg-neutral-50 px-3 py-2 md:px-4">{footer}</div>
      )}
    </section>
  );
}
