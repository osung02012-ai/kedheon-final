'use client';

import React from 'react';
import { STEP_RAIL, JLABEL } from '../lib/journey';
import { tr, type Lang } from '../lib/i18n';

/**
 * 여정 스텝 레일 — 01~08.
 *  · 예전에는 앵커로 스크롤했지만, 지금은 **고른 1개 구간만** 아래에 열리는 선택기다.
 *  · <button> + aria-pressed 라 키보드·화면낭독기에서 지금 구간이 그대로 읽힌다.
 */
export default function JourneyRail({
  lang,
  active,
  onPick
}: {
  lang: Lang;
  active: string | null;
  onPick: (id: string) => void;
}) {
  return (
    <nav className="mt-2.5" aria-label={tr(JLABEL.railHint, lang)}>
      <p className="t-tag text-gray-400 text-left mb-1" aria-hidden>
        {tr(JLABEL.railHint, lang)}
      </p>
      <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar" role="list">
        {STEP_RAIL.map(s => {
          const on = active === s.id;
          return (
            <button
              key={s.id}
              type="button"
              role="listitem"
              aria-pressed={on}
              aria-label={`${s.no} ${tr(s.label, lang)}`}
              onClick={() => onPick(s.id)}
              className={`shrink-0 rounded-xl px-3 py-2 text-left transition-colors active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                on ? 'bg-black text-white' : 'bg-neutral-100 hover:bg-neutral-200 text-neutral-700'
              }`}
            >
              <span className={`block t-tag ${on ? 'text-white/60' : 'text-[#dc2626]'}`} aria-hidden>
                {s.no}
              </span>
              <span className="block t-tag mt-0.5 whitespace-nowrap">
                <span className="mr-1" aria-hidden>
                  {s.icon}
                </span>
                {tr(s.label, lang)}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
