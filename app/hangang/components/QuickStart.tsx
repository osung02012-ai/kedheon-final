'use client';

import React from 'react';
import { ui, type Lang, type UIKey } from '../lib/i18n';

/**
 * 첫 화면 직행 길잡이 — "지금 어디에 계신가요?"
 *  · 4개 카드 중 하나를 누르면 **그 구간 하나만** 아래에 열린다(세로로 다 펼치지 않는다).
 *  · 실제 버튼은 <button> 이라 키보드 Tab·Enter와 화면낭독기에서 그대로 동작하고,
 *    aria-pressed 로 지금 열린 구간을 알린다.
 */
export type GuideId = 'arrival' | 'transit' | 'tickets' | 'safety';

const ITEMS: { id: GuideId; icon: string; key: UIKey; urgent?: boolean }[] = [
  { id: 'arrival', icon: '✈️', key: 'qsArrival' },
  { id: 'transit', icon: '🚇', key: 'qsTransit' },
  { id: 'tickets', icon: '🎟️', key: 'qsTickets' },
  { id: 'safety', icon: '🆘', key: 'qsSafety', urgent: true }
];

export default function QuickStart({
  lang,
  active,
  onPick
}: {
  lang: Lang;
  active: GuideId | null;
  onPick: (id: GuideId) => void;
}) {
  const T = (k: UIKey) => ui(k, lang);
  return (
    <section
      aria-labelledby="qs-title"
      className="mt-2 rounded-2xl border border-neutral-200 bg-white px-3 py-3 shadow-[var(--card-shadow)]"
    >
      <h2 id="qs-title" className="t-card text-black text-left">
        {T('qsTitle')}
      </h2>
      <p className="t-tag text-gray-500 mt-0.5 text-left">{T('qsHint')}</p>

      <nav aria-label={T('qsNav')} className="mt-2 grid grid-cols-2 md:grid-cols-4 gap-1.5">
        {ITEMS.map(it => {
          const on = active === it.id;
          return (
            <button
              key={it.id}
              type="button"
              aria-pressed={on}
              aria-label={T(it.key)}
              onClick={() => onPick(it.id)}
              className={`flex items-center gap-1.5 min-h-[44px] px-2.5 py-2 rounded-xl border-2 transition-colors active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                on
                  ? 'bg-neutral-50 text-black border-neutral-900'
                  : it.urgent
                    ? 'border-[#dc2626] text-[#dc2626] hover:bg-[#dc2626] hover:text-white'
                    : 'border-neutral-200 text-black hover:border-neutral-400'
              }`}
            >
              <span aria-hidden translate="no" className="notranslate shrink-0 t-card leading-none">
                {it.icon}
              </span>
              <span className="t-tag text-left leading-tight">{T(it.key)}</span>
            </button>
          );
        })}
      </nav>
    </section>
  );
}
