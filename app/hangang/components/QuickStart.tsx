'use client';

import React from 'react';
import { ui, type Lang, type UIKey } from '../lib/i18n';

/**
 * 첫 화면 직행 길잡이 — "지금 어디에 계신가요?"
 *  - 히어로 바로 아래 4개 버튼. 각각은 실제 앵커(`<a href="#...">`)라
 *    화면낭독기·키보드·확대 보조기기에서도 그대로 동작한다.
 *  - 긴급(112·1330)은 빨간 테두리로 눈에 먼저 들어오게 두되, 대비는 검정 글자/흰 바탕을 지킨다.
 */
const ITEMS: { href: string; icon: string; key: UIKey; urgent?: boolean }[] = [
  { href: '#journey-arrival', icon: '✈️', key: 'qsArrival' },
  { href: '#journey-transit', icon: '🚇', key: 'qsTransit' },
  { href: '#journey-tickets', icon: '🎟️', key: 'qsTickets' },
  { href: '#journey-safety', icon: '🆘', key: 'qsSafety', urgent: true }
];

export default function QuickStart({ lang }: { lang: Lang }) {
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
        {ITEMS.map(it => (
          <a
            key={it.href}
            href={it.href}
            aria-label={T(it.key)}
            className={`flex items-center gap-1.5 min-h-[44px] px-2.5 py-2 rounded-xl border transition-colors active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
              it.urgent
                ? 'border-[#dc2626] text-[#dc2626] hover:bg-[#dc2626] hover:text-white'
                : 'border-neutral-200 text-black hover:border-black hover:bg-black hover:text-white'
            }`}
          >
            <span aria-hidden translate="no" className="notranslate shrink-0 t-card leading-none">
              {it.icon}
            </span>
            <span className="t-tag text-left leading-tight">{T(it.key)}</span>
          </a>
        ))}
      </nav>
    </section>
  );
}
