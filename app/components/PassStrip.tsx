'use client';

import React, { useState } from 'react';
import PassSheet from './PassSheet';
import { passT, PASS_LANG_CODE, type PassLang } from './pass-i18n';
import { appHref } from '../lib/appHref';
import { usePass } from './passStore';

/**
 * PassStrip — FactFilter · Hangang 본문 상단의 패스 안내 1줄
 *  (AppDock 7칸은 건드리지 않고, 본문에만 한 줄로 붙인다.)
 *  패스가 없으면 "무엇이 열리는지"만 알리고, 사용 중이면 남은 일수를 보여 준다.
 */

export default function PassStrip({
  app,
  lang,
  className = ''
}: {
  app: 'factfilter' | 'hangang';
  lang: PassLang;
  className?: string;
}) {
  const snap = usePass();
  const [open, setOpen] = useState(false);
  if (snap.phase === 'hidden' || !snap.available) return null;

  const t = (key: Parameters<typeof passT>[1], vars?: Record<string, string | number>) => passT(lang, key, vars);
  const pass = snap.pass;
  const active = Boolean(pass?.active);
  const text = app === 'factfilter' ? t('stripFact') : t('stripHangang');

  return (
    <>
      <div
        className={`flex items-center justify-between gap-2 border-b border-[#e5e8eb] pb-2 ${className}`}
      >
        <p className="t-tag text-[#4e5968] min-w-0 truncate">
          {active && pass ? (
            <>
              <span translate="no" className="notranslate bg-[#191f28] text-white rounded px-1.5 py-0.5 mr-1 font-mono">
                {pass.badge}
              </span>
              <span className="text-[#191f28] font-semibold">D-{pass.daysLeft}</span>
              <span className="text-[#6b7684]"> · </span>
            </>
          ) : (
            <span translate="no" className="notranslate text-[#191f28] mr-1">π</span>
          )}
          {text}
        </p>
        <div className="shrink-0 flex items-center gap-2 whitespace-nowrap">
          {/* 본진 통합 패스 허브(/pass) — 서브도메인에서도 kedheon.com/pass 로 간다 */}
          <a
            href={appHref('/pass', PASS_LANG_CODE[lang])}
            className="tap-target t-tag text-[#6b7684] underline decoration-[#8b95a1]/40 underline-offset-2 hover:text-[#191f28] hover:decoration-[#191f28] transition-colors whitespace-nowrap"
          >
            {t('hubShort')} ↗
          </a>
          <button
            onClick={() => setOpen(true)}
            className="tap-target shrink-0 t-tag text-[#191f28] underline decoration-[#8b95a1]/40 underline-offset-2 hover:decoration-[#191f28] transition-colors whitespace-nowrap"
          >
            {app === 'factfilter' ? t('payCta') : t('more')} →
          </button>
        </div>
      </div>

      <PassSheet open={open} onClose={() => setOpen(false)} lang={lang} app={app} />
    </>
  );
}
