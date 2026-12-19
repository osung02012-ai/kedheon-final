'use client';

import React from 'react';
import { freePlayLabel } from '../lib/freePlayLabel';

/**
 * 🎴 무료 체험 배지 — 월남뽕 K-놀이용 (2026-12-19)
 * ------------------------------------------------------------------
 *  · 월남뽕은 Pi Next 해커톤 심사 제출 대상은 아니지만 지금 바로 무료로 플레이할 수 있다.
 *    → '준비 중'(SoonBadge)이 아니라 '무료 체험'(Free Play) 배지를 단다(주군 지시).
 *  · 디자인: 무박스·모노크롬 — 1px 먹색 테두리 + 먹색 글자만 쓴다.
 *    '준비 중'(SoonBadge)은 옅은 회색, '무료 체험'은 먹색이라 상태가 한눈에 구분된다.
 *  · 언어: SoonBadge 와 같은 규칙(두 글자 코드, 모르는 코드는 영어).
 */

const LANG_TAG: Record<string, string> = {
  kr: 'ko', ko: 'ko', cn: 'zh', zh: 'zh', jp: 'ja', ja: 'ja',
  vn: 'vi', vi: 'vi', en: 'en', es: 'es', fr: 'fr', pt: 'pt', ru: 'ru', id: 'id'
};

export default function FreePlayBadge({
  lang = 'en',
  className = ''
}: {
  /** 화면 언어 코드 (KR · KO · en · CN · JP …) */
  lang?: string;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-[#191f28] px-1.5 py-[1px] t-tag font-bold leading-[1.45] text-[#191f28] ${className}`}
      lang={LANG_TAG[String(lang || 'en').toLowerCase().slice(0, 2)] || 'en'}
    >
      {freePlayLabel(lang)}
    </span>
  );
}
