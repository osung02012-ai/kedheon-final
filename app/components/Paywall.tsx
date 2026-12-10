'use client';

import React, { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { usePi } from './PiProvider';
import { paywallT, type PaywallTextKey } from './paywall-i18n';
import { passT, type PassLang } from './pass-i18n';
import { useDialogFocusTrap } from './useDialogFocusTrap';
import { formatPassDate } from '../lib/passPlan';

/**
 * Paywall — 맥락형 잠금 안내(Just-in-Time) 1회 팝업
 *
 *  · 잠금은 "쓸 수 없다"가 아니라 "지금 열 수 있다"로 말한다. 데이터를 가리지 않도록 하단 시트로 띄운다.
 *  · 같은 세션에서 같은 capability로 두 번 뜨지 않는다(성가심 방지).
 *  · 금액은 서버가 준 `entitlement.upgrade.amountPi` 만 쓴다(화면이 가격을 계산하지 않는다).
 *  · CTA 1개(레드) + 보조 [지금은 넘어가기] + 안심 1줄. 색 박스는 CTA 하나뿐.
 *
 *  사용: `const { show } = usePaywall();` → API 응답이 `entitlement` 를 주면 `show(res.entitlement)`.
 *  화면에는 `<PaywallHost lang={...} />` 를 한 번만 둔다(포털로 body 에 그린다).
 */

export interface PaywallEntitlement {
  key: string;
  allowed: boolean;
  reason: string;
  limit: number | null;
  used: number | null;
  remaining: number | null;
  passExpiresAt: string | null;
  upgrade?: { productId: string; amountPi: number } | null;
}

interface PaywallOptions {
  title?: string;
  body?: string;
  /** 1탭 결제 경로 — 보통 그 앱의 PassSheet 를 연다 */
  onUpgrade?: () => void;
}

interface PaywallState {
  entitlement: PaywallEntitlement;
  options: PaywallOptions;
}

let current: PaywallState | null = null;
const listeners = new Set<() => void>();
const seen = new Set<string>();

function emit() {
  for (const fn of listeners) fn();
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function snapshot(): PaywallState | null {
  return current;
}

export function showPaywall(entitlement: PaywallEntitlement, options: PaywallOptions = {}) {
  if (!entitlement || entitlement.allowed) return;
  const dedupeKey = `${entitlement.key}:${entitlement.reason}`;
  if (entitlement.reason !== 'login' && seen.has(dedupeKey)) return;
  seen.add(dedupeKey);
  current = { entitlement, options };
  emit();
}

export function hidePaywall() {
  current = null;
  emit();
}

export function usePaywall() {
  return { show: showPaywall, hide: hidePaywall };
}

function copyFor(lang: PassLang, ent: PaywallEntitlement): { title: string; body: string; keep: boolean } {
  const t = (key: PaywallTextKey, vars?: Record<string, string | number>) => paywallT(lang, key, vars);
  if (ent.reason === 'limit') {
    return { title: t('titleLimit'), body: t('bodyLimit'), keep: true };
  }
  if (ent.reason === 'login') {
    return { title: t('titleLogin'), body: t('bodyLogin'), keep: false };
  }
  if (ent.reason === 'unavailable') {
    return { title: t('titleUnavailable'), body: t('bodyUnavailable'), keep: false };
  }
  const expired = ent.passExpiresAt ? Date.parse(ent.passExpiresAt) <= Date.now() : false;
  if (expired) {
    return { title: t('titleExpired', { date: formatPassDate(ent.passExpiresAt) }), body: t('bodyExpired'), keep: false };
  }
  return { title: t('titlePass'), body: t('bodyPass'), keep: false };
}

export function PaywallHost({ lang = 'KR' }: { lang?: PassLang }) {
  const state = useSyncExternalStore(subscribe, snapshot, () => null);
  const { openAuthSheet } = usePi();
  const ctaRef = useRef<HTMLButtonElement | null>(null);
  /** 포커스 트랩 (2026-12-10 감사 H-2 — 열린 뒤 Tab 이 배경으로 나가던 문제) */
  const panelRef = useRef<HTMLDivElement | null>(null);
  useDialogFocusTrap(Boolean(state), panelRef);

  const close = useCallback(() => hidePaywall(), []);

  useEffect(() => {
    if (!state) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    const timer = window.setTimeout(() => ctaRef.current?.focus(), 40);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(timer);
    };
  }, [state, close]);

  if (!state || typeof document === 'undefined') return null;

  const ent = state.entitlement;
  const copy = copyFor(lang, ent);
  const title = state.options.title || copy.title;
  const body = state.options.body || copy.body;
  const isLogin = ent.reason === 'login';
  const price = ent.upgrade?.amountPi;

  const primary = () => {
    if (isLogin) {
      hidePaywall();
      openAuthSheet();
      return;
    }
    const open = state.options.onUpgrade;
    hidePaywall();
    if (open) open();
    else window.location.href = `/pass?cap=${encodeURIComponent(ent.key)}`;
  };

  const sheet = (
    <div
      className="fixed inset-0 z-[3200] bg-black/50 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4"
      onClick={close}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="bg-white w-full max-w-md rounded-t-3xl md:rounded-2xl border border-[#e5e8eb] px-4 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] max-h-[92dvh] overflow-y-auto space-y-2.5 text-left shadow-2xl focus:outline-none"
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="paywall-title"
        aria-describedby="paywall-body"
      >
        <div className="flex items-start justify-between gap-2">
          <h3 id="paywall-title" className="t-card text-[#191f28]">
            {title}
          </h3>
          <button
            onClick={close}
            aria-label={passT(lang, 'close')}
            className="shrink-0 w-8 h-8 rounded-full bg-[#f2f4f6] text-[#4e5968] t-tag font-black hover:bg-[#e5e8eb]"
          >
            ✕
          </button>
        </div>

        <p id="paywall-body" className="t-sub text-[#4e5968] leading-[1.6]">
          {body}
        </p>

        {!isLogin && price !== undefined && (
          <p translate="no" className="notranslate t-tag text-[#191f28] font-bold">
            {paywallT(lang, 'priceLine', { p: Math.round(price * 1e7) / 1e7 })}
          </p>
        )}

        <button
          ref={ctaRef}
          onClick={primary}
          className="w-full bg-[#dc2626] text-white rounded-lg py-3 t-btn font-black transition-colors active:scale-95 hover:bg-[#191f28]"
        >
          {isLogin ? passT(lang, 'ctaStart') : paywallT(lang, 'cta')}
        </button>

        <button onClick={close} className="tap-target w-full t-tag text-neutral-500 py-1 hover:text-[#191f28]">
          {paywallT(lang, 'skip')}
        </button>

        {!isLogin && (
          <a
            href={`/pass?cap=${encodeURIComponent(ent.key)}`}
            className="block text-center t-tag text-[#4e5968] underline underline-offset-2 hover:text-[#191f28]"
          >
            {paywallT(lang, 'hub')}
          </a>
        )}

        {copy.keep && <p className="t-tag text-[#6b7684] text-center">{paywallT(lang, 'keep')}</p>}
      </div>
    </div>
  );

  return createPortal(sheet, document.body);
}
