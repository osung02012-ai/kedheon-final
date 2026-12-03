'use client';

import React from 'react';

/**
 * 섹션 머리글 — 대주제 구획
 *  · 빨간 번호 + 검정 굵은 제목을 **같은 크기·굵기**(t-section-lg = text-xl md:text-2xl font-black)로
 *    묶어 '큰 장'이 시작되는 지점이 한눈에 보이게 한다.
 *  · 빨강은 이 대주제 번호에만 쓴다. 소주제(탭 칩·카드 라벨)는 검정/짙은 회색으로 내려
 *    대주제와 소주제의 색 구획을 칼같이 나눈다.
 *  · 제목은 한글·영문 모두 대소문자 그대로(uppercase 없음) — 24px 에서 영문 대문자는 과하게 무겁다.
 *  · `|` 구분선은 제목 줄 높이에 맞춘 옅은 회색 세로선으로 두어 빨강·검정 사이를 끊는다.
 */
export default function SectionHead({
  no,
  title,
  desc,
}: {
  no: string;
  title: string;
  desc: string;
}) {
  const numeric = /^\d+$/.test(no.trim());
  return (
    <div className="mt-4 mb-1.5 text-left border-t-2 border-[#dc2626] pt-2">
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
