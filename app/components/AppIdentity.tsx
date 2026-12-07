'use client';

import React from 'react';

/**
 * 6대 앱 공통 '대표 얼굴 + 1줄 정체성' 띠
 * (Kedheon · Civil · FactFilter · Hangang · XAEA12 · Vendor)
 *
 *  · 앱에 딱 들어갔을 때 "이 앱은 무슨 앱인가"가 한 덩어리로 읽히도록 6개 앱이 같은 규격을 쓴다:
 *
 *      [대표 이미지 80px]  굵은 1줄 정체성          ← 이 앱은 무슨 앱인가
 *      핵심 요약 1줄 ··············· 자세히 ▾      ← 클릭하면 긴 소개가 펼쳐진다
 *      ───────────────────────────────────
 *      footer(상태·수치 1줄, 접지 않음)
 *
 *  · 대표 이미지는 핸드폰(390px)에서도 아트워크가 또렷하게 읽히도록 96px(데스크톱 112px)로
 *    키운다. 2026-12-07 주군 지적: "디자인 잘해놓고 핸드폰으로 보이지도 않아".
 *    (이전 36px 썸네일은 폰에서 그림이 뭉개져 무엇인지 알 수 없었다.)
 *  · 하루 뒤 주군 지적: "위 박스를 더 강조하자, 좀 옹색한 느낌이야".
 *    → 대표 얼굴을 한 단계 더 키우고(96/112px), 또렷한 2px 프레임(border-black/15)과
 *      md 그림자로 '앱의 얼굴'답게 세웠다. 카드 패딩·제목(18~19px)·요약 줄 간격도 함께
 *      틔워, 바로 아래 읽기 전용 빨간 띠가 아무리 좁아도 이 카드가 화면의 주인공이 되게 한다.
 *  · 이미지는 1:1 정사각 프레임에 꽉 채우고(`object-cover`), 둥근 모서리 16px·2px 테두리·
 *    그림자로 '앱 아이콘'처럼 보이게 한다. 6개 앱 모두 같은 규격을 쓴다.
 *  · 긴 소개 문단은 접어 두고 `자세히`를 눌렀을 때만 펼친다 — 화면을 늘리지 않는다.
 *  · 앱 이름·모노 부제는 바로 위 sticky 상단바가 이미 쓰고 있다. 띠 안에서 같은 이름을 한 번 더
 *    쓰면 제목이 두 번 반복된 것처럼 보이므로, 이 띠는 '이 앱은 무슨 앱인가' 한 줄부터 시작한다.
 */
export default function AppIdentity({
  identity,
  summary,
  detail,
  detailLabel = '자세히',
  symbol,
  footer,
  right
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
  /** 띠 아래 1줄 상태·수치 (접지 않는다) */
  footer?: React.ReactNode;
  /** 이름 줄 오른쪽 끝의 작은 배지 */
  right?: React.ReactNode;
}) {
  return (
    <section
      aria-labelledby="app-identity"
      className="w-full bg-white rounded-2xl border border-black/10 shadow-[0_4px_18px_rgba(16,24,40,0.10)] relative overflow-hidden text-left"
    >
      <div className="absolute top-0 left-0 w-full h-1.5 bg-[#dc2626]" aria-hidden="true" />

      <div className="px-4 pt-4 pb-3 md:px-5 md:pt-4.5 md:pb-3.5">
        <div className="flex items-center gap-3.5 md:gap-4">
          {/* 대표 얼굴 — 96px(모바일) / 112px(데스크톱). 앱의 얼굴로서 존재감을 세운다. */}
          <div className="shrink-0 w-24 h-24 md:w-28 md:h-28 rounded-2xl border-2 border-black/15 bg-neutral-50 overflow-hidden flex items-center justify-center shadow-md">
            {symbol}
          </div>

          <div className="min-w-0 flex-1">
            <h1 id="app-identity" className="text-[length:calc(18px*var(--pi-scale))] md:text-[length:calc(19px*var(--pi-scale))] font-bold leading-[1.32] tracking-[-0.02em] text-black break-keep">
              {identity}
            </h1>
          </div>

          {right && <div className="shrink-0 self-start">{right}</div>}
        </div>

        {detail ? (
          <details className="group mt-2.5">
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
          <p className="t-sub text-neutral-500 leading-snug mt-2.5">{summary}</p>
        )}
      </div>

      {footer && (
        <div className="border-t border-black/[0.08] bg-neutral-50 px-4 py-2 md:px-5">{footer}</div>
      )}
    </section>
  );
}
