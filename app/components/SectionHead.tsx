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
 *    - 번호(`01`)는 제목과 **같은 체급(18px/20px)의 굵은 먹색**으로 세우고, `|` 세로 구분선과
 *      묶어 `01 | 월남뽕 · K-HWATU BETWEEN`처럼 순번이 한눈에 읽히게 한다.
 *      (주군 지적: "01번 뭔데? 1번 다음에 2번, 3번, 4번일 거잖아. 근데 왜 이렇게 작아?")
 *      이전 12px 연한 회색은 순번이 배경으로 사라졌다.
 *    - 제목은 18px(모바일)·20px(데스크톱) font-bold #191f28 — 대문 제목(21/23px)보다 한 체급 작게.
 *      설명은 14px #4e5968 leading-[1.65].
 *    - 박스는 없음. 위계는 글 크기·굵기·색으로만 만든다.
 *    - `aside` — 대주제 제목 오른쪽에 놓는 작은 그림(예: 04 보상의 귀여운 범 캐릭터).
 */
export default function SectionHead({
  no,
  title,
  desc,
  id,
  className = '',
  variant = 'card',
  aside,
}: {
  no: string;
  title: React.ReactNode;
  desc: React.ReactNode;
  /** 🐆 범 도우미의 섹션 이동(#hub 등)을 위한 앵커 */
  id?: string;
  className?: string;
  /** 'card' = 기존(기본) · 'editorial' = 무박스 편집 레이아웃(케데헌 1호) */
  variant?: 'card' | 'editorial';
  /** 제목 오른쪽에 나란히 놓는 그림(없으면 자리도 차지하지 않는다) */
  aside?: React.ReactNode;
}) {
  const numeric = /^\d+$/.test(no.trim());

  if (variant === 'editorial') {
    return (
      <div
        id={id}
        className={`mt-9 md:mt-11 mb-4 md:mb-5 text-left border-t border-[#e5e8eb] pt-5 md:pt-6 scroll-mt-24 ${className}`}
      >
        {/* 넓은 화면에서도 그림이 오른쪽 여백에 떠 보이지 않도록, 머리글 폭을 본문 읽기 폭에 맞춘다 */}
        <div className={`flex items-center justify-between gap-3 md:gap-5 ${aside ? 'md:max-w-[600px]' : ''}`}>
          <div className="min-w-0 flex-1">
            {/* 번호와 제목을 같은 체급으로 — `01 | 제목`이 한 줄에서 순서대로 읽힌다 */}
            <div className="flex items-baseline gap-0">
              <span
                translate="no"
                className="notranslate shrink-0 font-mono font-bold leading-none text-[#191f28] text-[length:calc(18px*var(--pi-scale))] md:text-[length:calc(20px*var(--pi-scale))] tracking-[-0.01em]"
              >
                {no}
              </span>
              <h2 className="min-w-0 ml-2.5 pl-2.5 border-l-2 border-[#d1d6db] text-[length:calc(18px*var(--pi-scale))] md:text-[length:calc(20px*var(--pi-scale))] font-bold leading-[1.25] tracking-[-0.025em] text-[#191f28] break-keep">
                {title}
              </h2>
            </div>
            <p className="mt-2 max-w-[52ch] text-[length:calc(14px*var(--pi-scale))] leading-[1.65] text-[#4e5968] break-keep">{desc}</p>
          </div>
          {aside && <div className="shrink-0 self-center">{aside}</div>}
        </div>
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
      {aside && <div className="mt-2">{aside}</div>}
    </div>
  );
}
