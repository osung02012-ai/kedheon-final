'use client';

import React from 'react';

/**
 * 🏷️ 준비 중 배지 — Pi Next 해커톤 심사에 제출하지 않은 앱 표시 (2026-12-15)
 * ------------------------------------------------------------------
 *  · 본체(심사 제출)는 **Kedheon · FactFilter · Hangang 3개 앱**이고,
 *    Civil · Vendor · XAEA12 는 연계 확장 앱이다.
 *    → 허브 목록·앱 헤더에서 이 앱들을 본체 3앱과 즉시 구분한다(주군 지시).
 *  · 월남뽕 K-놀이는 제출 대상은 아니지만 지금 무료로 플레이할 수 있어
 *    '준비 중'이 아니라 '무료 체험'(FreePlayBadge)을 단다(2026-12-19).
 *  · 디자인: 무박스·모노크롬 기준을 지켜 **1px 옅은 회색 테두리 + 회색 글자**만 쓴다.
 *    색 박스·빨강을 쓰지 않는다(빨강은 번호·경고에만).
 *  · 언어: 앱마다 언어 코드가 달라(KR/KO · CN/zh · JP/ja …) 두 글자로 맞춰 읽는다.
 *    모르는 코드는 영어(Coming soon)로 — 대문 HERO 와 같은 폴백 규칙.
 *  · 글자 크기는 t-tag(=calc(11px*var(--pi-scale))) 라 Pi Browser 글자 배율에서도 함께 커진다.
 */

const SOON_LABEL: Record<string, string> = {
  ko: '준비 중',
  kr: '준비 중',
  en: 'Coming soon',
  zh: '即将推出',
  cn: '即将推出',
  ja: '準備中',
  jp: '準備中',
  es: 'Próximamente',
  vi: 'Sắp ra mắt',
  vn: 'Sắp ra mắt',
  fr: 'Bientôt disponible',
  pt: 'Em breve',
  ru: 'Скоро',
  id: 'Segera hadir'
};

/** 언어 코드 → '준비 중' 낱말 (두 글자 정규화, 모르면 영어) */
export function soonLabel(lang?: string): string {
  const code = String(lang || 'en').trim().toLowerCase().slice(0, 2);
  return SOON_LABEL[code] || SOON_LABEL.en;
}

/** 앱마다 다른 코드(KR·KO·CN·JP …)를 <span lang> 이 받는 정식 코드로 맞춘다. */
const LANG_TAG: Record<string, string> = {
  kr: 'ko', ko: 'ko', cn: 'zh', zh: 'zh', jp: 'ja', ja: 'ja',
  vn: 'vi', vi: 'vi', en: 'en', es: 'es', fr: 'fr', pt: 'pt', ru: 'ru', id: 'id'
};

export default function SoonBadge({
  lang = 'en',
  className = ''
}: {
  /** 화면 언어 코드 (KR · KO · en · CN · JP …) */
  lang?: string;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-[#d1d6db] px-1.5 py-[1px] t-tag font-bold leading-[1.45] text-[#6b7684] ${className}`}
      /* 상태 라벨이지 앱 이름이 아니므로 화면 언어로 읽힌다 (KR·CN 같은 앱 코드는 정식 코드로) */
      lang={LANG_TAG[String(lang || 'en').toLowerCase().slice(0, 2)] || 'en'}
    >
      {soonLabel(lang)}
    </span>
  );
}
