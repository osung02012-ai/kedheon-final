'use client';

import React from 'react';

/**
 * 대주제 머리글 — 6대 앱 공통 (Kedheon · Civil · FactFilter · Hangang · XAEA12 · Vendor)
 *
 *  · 한강(Hangang) 기준 그대로: `01 | 대주제 제목`
 *    - 빨간 번호 + 검정 굵은 제목을 **같은 크기·굵기**(t-section-lg = 20px / md 24px font-black)로
 *      묶어 '큰 장'이 시작되는 지점이 한눈에 보이게 한다.
 *    - `|` 구분선은 제목 줄 높이에 맞춘 옅은 회색 세로선.
 *  · 빨강은 이 대주제 번호와 위쪽 2px 선에만 쓴다. 소주제(탭 칩·카드 라벨·배지)는
 *    검정/짙은 회색으로 내려 대주제와 소주제의 구획을 칼같이 나눈다.
 *  · 제목은 한글·영문 모두 대소문자 그대로(uppercase 없음) — 24px 에서 영문 대문자는 과하게 무겁다.
 *  · 숫자가 아닌 라벨(예전 XAEA12 의 'PLAY')이 들어와도 위계가 무너지지 않게
 *    번호 자리는 조금 작은 검정 굵은 글씨로 받는다.
 */
export default function SectionHead({
  no,
  title,
  desc,
  id,
  className = '',
}: {
  no: string;
  title: React.ReactNode;
  desc: React.ReactNode;
  /** 🐆 범 도우미의 섹션 이동(#hub 등)을 위한 앵커 */
  id?: string;
  className?: string;
}) {
  const numeric = /^\d+$/.test(no.trim());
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
              : 'text-[length:calc(18px*var(--pi-scale))] md:text-[length:calc(20px*var(--pi-scale))] text-neutral-900'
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
