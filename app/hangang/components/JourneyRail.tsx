'use client';

import React from 'react';
import { STEP_RAIL, JLABEL } from '../lib/journey';
import { tr, type Lang } from '../lib/i18n';

/**
 * 여정 스텝 레일 — 01~08 + 💜 팬심방.
 *  - 버튼이 아니라 실제 앵커(`<a href="#id">`)로 만든다: 키보드 Tab·Enter와
 *    화면낭독기의 링크 목록에 그대로 잡히고, 자바스크립트 없이도 이동한다.
 *  - 각 섹션은 `section id=... scroll-mt-3` 이라 헤더에 가리지 않는다.
 */
export default function JourneyRail({ lang }: { lang: Lang }) {
  return (
    <nav className="mt-2.5" aria-label={tr(JLABEL.railHint, lang)}>
      <p className="t-tag text-gray-400 text-left mb-1" aria-hidden>
        {tr(JLABEL.railHint, lang)}
      </p>
      <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar" role="list">
        {STEP_RAIL.map(s => (
          <a
            key={s.id}
            href={`#${s.id}`}
            role="listitem"
            aria-label={`${s.no} ${tr(s.label, lang)}`}
            className="shrink-0 bg-neutral-100 hover:bg-black hover:text-white focus-visible:bg-black focus-visible:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] text-neutral-700 rounded-xl px-3 py-2 text-left transition-colors active:scale-95"
          >
            <span className="block t-tag text-[#dc2626]" aria-hidden>
              {s.no}
            </span>
            <span className="block t-tag mt-0.5 whitespace-nowrap">
              <span className="mr-1" aria-hidden>
                {s.icon}
              </span>
              {tr(s.label, lang)}
            </span>
          </a>
        ))}
      </div>
    </nav>
  );
}
