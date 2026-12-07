'use client';

import React from 'react';
import SectionHead from './SectionHead';
import { LINKS } from '../lib/packs';
import { tr, ui, type Lang } from '../lib/i18n';

/**
 * 🆘 안전·긴급 — 24시간 긴급(112·119)과 관광 통역 1330, 공식 안전망 링크.
 *  · 결제·주문은 없다. 실제로 걸 수 있는 번호와 공식 사이트만 둔다.
 */
export default function SafetySection({ lang, nested }: { lang: Lang; nested?: boolean }) {
  const T = (k: Parameters<typeof ui>[0]) => ui(k, lang);
  return (
    <section id="journey-safety" className="scroll-mt-3">
      {!nested && <SectionHead no="06" title={T('sec4Title')} desc={T('sec4Desc')} />}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-1.5 md:gap-2">
        {[
          { num: '112', tel: '112', label: T('hotlinePolice'), sub: T('hotlinePoliceSub') },
          { num: '119', tel: '119', label: T('hotlineAmbulance'), sub: T('hotlineAmbulanceSub') },
          { num: '1330', tel: '1330', label: T('hotlineTour'), sub: T('hotlineTourSub') },
          { num: '120', tel: '02120', label: T('hotlineSeoul'), sub: T('hotlineSeoulSub') }
        ].map(h => (
          <a
            key={h.num}
            href={`tel:${h.tel}`}
            aria-label={`${h.label} ${h.num}`}
            className="bg-white border-2 border-neutral-900 rounded-xl p-3 text-left transition-colors group hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
          >
            <p translate="no" className="notranslate t-stat text-black group-hover:text-[#dc2626]">{h.num}</p>
            <p className="text-neutral-600 t-tag mt-1">{h.label}</p>
            <p className="text-neutral-400 t-tag mt-1">{h.sub}</p>
          </a>
        ))}
      </div>

      <div className="mt-2 space-y-1.5">
        {LINKS.map(l => (
          <a
            key={l.url}
            href={l.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-start justify-between gap-2 bg-white border border-neutral-200 rounded-xl px-3 py-2.5 hover:border-neutral-400 transition-colors"
          >
            <div className="min-w-0 text-left">
              <p className="t-card text-black">{tr(l.t, lang)}</p>
              <p className="t-tag text-gray-400 mt-0.5">{tr(l.d, lang)}</p>
            </div>
            <div className="shrink-0 flex items-center gap-1.5">
              <span translate="no" className="notranslate t-tag bg-neutral-100 text-neutral-600 rounded-full px-1.5 py-0.5">{l.tag}</span>
              <span className="text-gray-300 t-sub">↗</span>
            </div>
          </a>
        ))}
      </div>

      <div className="mt-2 bg-neutral-50 border-l-[3px] border-[#dc2626] rounded-lg px-3 py-2.5">
        <p className="t-tag text-gray-500 text-left">{T('safetyNote')}</p>
      </div>
    </section>
  );
}
