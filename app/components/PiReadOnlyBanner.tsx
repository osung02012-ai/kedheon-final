'use client';

import React from 'react';
import { usePi } from './PiProvider';
import { GATE, gate, type GateLang } from './pi-gate-i18n';

/**
 * PiReadOnlyBanner — 미인증 상태에서 페이지 상단에 붙는 읽기 전용 띠
 *  - 열람/탐색은 그대로 두고, 실행(투표·제안·청원·제보·결제)만 잠긴다는 사실을 먼저 알린다.
 *  - '인증 방법'을 누르면 PiAuthSheet(전역)가 뜬다.
 *  - Pi KYC 인증이 끝나면 스스로 사라진다.
 *
 * 2026-12-07 주군 지적: "밑에 빨간박스를 최대한 타이트하게 하고 위 박스를 더 강조하자,
 * 좀 옹색한 느낌이야". 이전에는 모바일에서 문구(2줄)와 버튼이 위아래로 갈라져
 * 빨간 상자가 83px 를 차지해 위 AppIdentity 의 얼굴을 가렸다.
 *  → 이제는 폭이 좁아도 **한 줄 인라인 플로우**(문구 flex-1 · 버튼 shrink-0)를 유지하는
 *    슬림 바(높이 28~40px)다. 문구는 t-sub-snug(12px), 위계는 옅은 붉은 바탕 + 1px 테두리 +
 *    흰 바탕의 조그만 테두리 버튼으로 낮춰 '주의 안내'로만 읽히고, 주인공은 위 카드가 된다.
 *  · 버튼은 보이는 크기(24px)는 그대로 두고 before 가상요소로 세로 터치 영역만 40px 로 넓혔다.
 *  · 문구는 한 줄에 들어가는 짧은 형태로 다듬었다(10개국어 동일 의미) — 동작 목록은
 *    '인증 방법'을 누르면 열리는 PiAuthSheet 가 자세히 설명한다.
 *
 * 2026-12-08 — 케데헌 기준 1호(무박스 편집 레이아웃)를 위해 variant 를 둔다.
 *  · 'bar'(기본값): 위 슬림 빨간 띠 그대로 — Civil·FactFilter·Hangang·XAEA12·Vendor.
 *  · 'editorial'  : 🖤 미니멀 모노크롬 — 빨강 없이 얇은 1px 구분선 아래 **쿨그레이 한 줄**로만
 *    잠금 안내가 지면에 그냥 놓인다(문구 #4e5968, '인증 방법'은 먹색 밑줄 글자).
 */
export default function PiReadOnlyBanner({
  className = '',
  variant = 'bar',
  lang,
}: {
  className?: string;
  /** 'bar' = 기존 빨간 슬림 띠(기본) · 'editorial' = 무박스 한 줄(케데헌 1호) */
  variant?: 'bar' | 'editorial';
  /**
   * 띠 문구 언어 — 넘기면 이 값을 먼저 쓴다.
   *  · PiProvider 의 gateLang 은 첫 상태가 'KR' 이고 클라이언트 effect 뒤에야 바뀌므로,
   *    `?lang=en` 서버 HTML·첫 페인트에 한국어가 남는다.
   *  · 서버가 이미 아는 화면 언어가 있으면(예: FactFilter 의 ?lang=en) 그 값을 넘겨
   *    서버 HTML 단계부터 같은 언어로 그린다.
   */
  lang?: GateLang;
}) {
  const { authenticated, gateLang: ctxGateLang, openAuthSheet } = usePi();
  const gateLang = lang ?? ctxGateLang;
  if (authenticated) return null;

  if (variant === 'editorial') {
    return (
      <div className={`w-full max-w-full border-b border-[#e5e8eb] py-2 ${className}`}>
        <div className="flex items-center justify-between gap-2">
          <p className="min-w-0 flex-1 text-[length:calc(13px*var(--pi-scale))] leading-[1.5] text-[#4e5968] break-keep">
            <span aria-hidden="true" className="mr-1 text-[0.9em] text-[#6b7684]">🔒</span>
            {gate(GATE.banner, gateLang)}
          </p>
          <button
            type="button"
            onClick={openAuthSheet}
            className="relative shrink-0 whitespace-nowrap text-[length:calc(12px*var(--pi-scale))] font-semibold text-[#191f28] underline decoration-[#191f28]/30 underline-offset-[3px] hover:decoration-[#191f28] transition-colors cursor-pointer touch-manipulation before:absolute before:content-[''] before:-inset-y-2 before:inset-x-0"
          >
            {gate(GATE.bannerBtn, gateLang)}
          </button>
        </div>
        {/* 안심 문구 — 실제 Pi.authenticate 스코프(username·payments)와 100% 일치 (2026-12-19) */}
        <p className="mt-1 t-tag text-[#6b7684] leading-[1.5] break-keep">{gate(GATE.reassure, gateLang)}</p>
      </div>
    );
  }

  return (
    <div
      className={`w-full max-w-full flex items-center justify-between gap-2 bg-red-50/70 border border-[#dc2626]/25 rounded-lg pl-2.5 pr-1 py-1 ${className}`}
    >
      <p className="min-w-0 flex-1 t-sub-snug text-[#dc2626]/90 break-keep">
        <span aria-hidden="true" className="mr-1 text-[0.9em]">🔒</span>
        {gate(GATE.banner, gateLang)}
      </p>
      <button
        type="button"
        onClick={openAuthSheet}
        className="relative shrink-0 whitespace-nowrap bg-white border border-[#dc2626]/40 text-[#dc2626] hover:bg-[#dc2626] hover:text-white t-tag px-2 py-1 rounded-md leading-tight transition-colors active:scale-95 cursor-pointer touch-manipulation before:absolute before:content-[''] before:-inset-y-2 before:inset-x-0"
      >
        {gate(GATE.bannerBtn, gateLang)}
      </button>
    </div>
  );
}
