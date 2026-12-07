'use client';

import React from 'react';

/**
 * 대주제 머리글 — 6대 앱 공통 (Kedheon · Civil · FactFilter · Hangang · XAEA12 · Vendor)
 *
 *  ▸ variant='card' (기본값) — 한강(Hangang) 기준 그대로: `01 | 대주제 제목`
 *    - 빨간 번호 + 검정 굵은 제목을 **같은 크기·굵기**(t-section-lg)로 묶어
 *      '큰 장'이 시작되는 지점이 한눈에 보이게 한다.
 *    - `|` 구분선은 제목 줄 높이에 맞춘 옅은 회색 세로선.
 *    - 빨강은 이 대주제 번호와 위쪽 2px 선에만 쓴다.
 *    - 제목은 한글·영문 모두 대소문자 그대로(uppercase 없음).
 *    - 숫자가 아닌 라벨(예전 XAEA12 의 'PLAY')이 들어와도 위계가 무너지지 않게
 *      번호 자리는 조금 작은 검정 굵은 글씨로 받는다.
 *
 *  ▸ variant='editorial' — 2026-12-08 케데헌 기준 1호(무박스 편집 레이아웃)
 *    - 굵은 2px 빨간 선 대신 **1px 옅은 회색 가로 구분선**만 긋고, 위 여백을 넉넉히(py) 둔다.
 *    - 번호(`01`)는 **작고 연한 쿨그레이(#8b95a1)**로 눌러 제목이 주인공이 되게 한다(🖤 모노크롬).
 *    - 제목은 20px(모바일)·22px(데스크톱) font-bold #191f28, 설명은 14px #4e5968 leading-[1.65].
 *    - 박스는 없음. 위계는 글 크기·굵기·색으로만 만든다.
 */
export default function SectionHead({
  no,
  title,
  desc,
  id,
  className = '',
  variant = 'card',
}: {
  no: string;
  title: React.ReactNode;
  desc: React.ReactNode;
  /** 🐆 범 도우미의 섹션 이동(#hub 등)을 위한 앵커 */
  id?: string;
  className?: string;
  /** 'card' = 기존(기본) · 'editorial' = 무박스 편집 레이아웃(케데헌 1호) */
  variant?: 'card' | 'editorial';
}) {
  const numeric = /^\d+$/.test(no.trim());

  if (variant === 'editorial') {
    return (
      <div
        id={id}
        className={`mt-9 md:mt-11 mb-4 md:mb-5 text-left border-t border-[#e5e8eb] pt-5 md:pt-6 scroll-mt-24 ${className}`}
      >
        <div className="flex items-baseline gap-2.5">
          <span
            translate="no"
            className="notranslate shrink-0 font-mono font-semibold leading-none text-[#8b95a1] text-[length:calc(12px*var(--pi-scale))]"
          >
            {no}
          </span>
          <h2 className="min-w-0 text-[length:calc(20px*var(--pi-scale))] md:text-[length:calc(22px*var(--pi-scale))] font-bold leading-[1.25] tracking-[-0.025em] text-[#191f28] break-keep">
            {title}
          </h2>
        </div>
        <p className="mt-2 max-w-[52ch] text-[length:calc(14px*var(--pi-scale))] leading-[1.65] text-[#4e5968] break-keep">{desc}</p>
      </div>
    );
  }

  return (
    <div
      id={id}
      className={`mt-4 mb-1.5 text-left border-t-2 border-[#dc2626] pt-2 scroll-mt-24 ${className}`}
    >
      <div className="flex items-center gap-2">
        <span
          translate="no"
          className={`notranslate shrink-0 font-black leading-none ${
            numeric
              ? 't-section-lg text-[#dc2626]'
              : 'text-[length:calc(14px*var(--pi-scale))] md:text-[length:calc(16px*var(--pi-scale))] text-neutral-900'
          }`}
        >
          {no}
        </span>
        <h2 className="t-section-lg min-w-0 text-neutral-900 border-l-[3px] border-neutral-300 pl-2">
          {title}
        </h2>
      </div>
      <p className="t-sub text-neutral-500 mt-1">{desc}</p>
    </div>
  );
}
