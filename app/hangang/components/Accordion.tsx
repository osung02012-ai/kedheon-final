'use client';

import React from 'react';
import AuthBadge from './AuthBadge';
import { BADGE_DESC, type BadgeKind } from '../lib/badges';
import { tr, type Lang } from '../lib/i18n';

/* ------------------------------------------------------------------
 * 1줄 클릭형 아코디언 — 기본은 "제목 1줄 + ▾", 누른 항목만 안쪽이 열린다.
 * 인증·미성년 조건은 바깥 표면에 붙이지 않고, 열린 안쪽에서만 보여 준다.
 * ------------------------------------------------------------------ */

/** 한 묶음 안에서 한 번에 하나만 열리는 상태(누른 항목만 펼침). */
export function useAccordion(initial: string | null = null) {
  const [open, setOpen] = React.useState<string | null>(initial);
  const toggle = React.useCallback((id: string) => {
    setOpen(cur => (cur === id ? null : id));
  }, []);
  return { open, toggle, isOpen: (id: string) => open === id };
}

export default function AccRow({
  id,
  open,
  onToggle,
  icon,
  title,
  titleNoTranslate = false,
  meta,
  accent = 'plain',
  footer,
  children,
}: {
  id: string;
  open: boolean;
  onToggle: () => void;
  icon?: string;
  title: string;
  titleNoTranslate?: boolean;
  meta?: React.ReactNode;
  /** red = "막히면 이렇게" 같은 주의 항목 */
  accent?: 'plain' | 'red';
  /** 접힌 상태에서도 보이는 요약 하단 1줄 — 토글 버튼 밖에 그려 카드 열기·닫기와 겹치지 않는다(2026-12-23). */
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const panelId = `acc-${id.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
  const buttonId = `accbtn-${id.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
  return (
    <div className="border-b border-[#e5e8eb] transition-colors">
      <button
        type="button"
        id={buttonId}
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={title}
        className="w-full flex items-center gap-2 py-2.5 text-left hover:bg-[#f8f9fa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#191f28] focus-visible:ring-inset"
      >
        {icon && (
          <span
            aria-hidden
            translate="no"
            className="notranslate shrink-0 text-[length:calc(14px*var(--pi-scale))] leading-none"
          >
            {icon}
          </span>
        )}
        <span
          translate={titleNoTranslate ? 'no' : undefined}
          className={`min-w-0 flex-1 t-card truncate ${accent === 'red' ? 'text-[#b91c1c]' : 'text-[#191f28]'} ${
            titleNoTranslate ? 'notranslate' : ''
          } ${open ? 'font-bold' : ''}`}
          title={title}
        >
          {title}
        </span>
        {meta && <span className="shrink-0 t-tag text-[#6b7684] whitespace-nowrap">{meta}</span>}
        <span
          aria-hidden
          className={`shrink-0 text-[#6b7684] t-tag transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
        >
          ▾
        </span>
      </button>

      {/* 요약 하단 1줄 — 카드를 펼치지 않아도 보인다. 토글 버튼 바깥이라 링크 클릭이 카드 열기·닫기로 번지지 않는다. */}
      {footer && <div className="-mt-2 pb-2.5">{footer}</div>}

      {/* 접혀 있어도 DOM에는 남기고 hidden 으로 가린다 — aria-controls가 가리키는 대상이 항상 존재한다. */}
      <div
        id={panelId}
        role="region"
        aria-labelledby={buttonId}
        hidden={!open}
        className="pb-3 pt-1 space-y-1.5 text-left"
      >
        {children}
      </div>
    </div>
  );
}

/** 열린 안쪽에만 붙는 인증·연령 조건 1줄(미성년 안내 포함) */
export function Requirement({ kind, lang }: { kind: BadgeKind; lang: Lang }) {
  return (
    <div className="flex items-start gap-1.5">
      <AuthBadge kind={kind} lang={lang} className="mt-[1px]" />
      <p className="t-tag text-[#6b7684] leading-relaxed min-w-0">{tr(BADGE_DESC[kind], lang)}</p>
    </div>
  );
}

/** 안쪽 상세의 공식 링크 한 줄 */
export function RowLink({ url, name }: { url: string; name: string }) {
  return (
    <div className="flex justify-end">
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="t-tag text-[#dc2626] hover:underline break-all"
      >
        <span translate="no" className="notranslate">{name}</span> ↗
      </a>
    </div>
  );
}
