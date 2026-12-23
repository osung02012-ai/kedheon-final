'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { appHref as appHrefOf, currentLangParam } from '../lib/appHref';

/**
 * 앱 공통 하단 고정 독 — KEDHEON · FACTFILTER · HANGANG · CIVIL · XAEA12 · VENDOR
 *
 * 2026-12-07 주군 지시: 3대 앱(케데헌·팩트필터·한강)을 앞에 세운다.
 *
 * 2026-12-10 감사(M-3·M-4·L-7) 반영:
 *   - 죽은 항목 `NEXUS`(path '#') 제거 — 페이지가 없어 누르면 "서비스 준비 중" 토스트만 떴다.
 *     자리가 비면서 남는 폭이 생겨 라벨 사이를 벌리고(gap-1) 글자 하한을 10.5px로 올렸다.
 *   - `env(safe-area-inset-bottom)` 반영 — iOS 홈 인디케이터(≈34px)가 마지막 라벨을 덮던 문제.
 *
 * 2026-12-15 주군 안드로이드 실기기(Pi Browser) 지적:
 *   - 독이 폰의 시스템 3버튼 내비게이션(`||| ○ <`)과 겹쳤다. 안드로이드 WebView 는
 *     `env(safe-area-inset-bottom)` 이 0px 로 오면서 화면은 내비게이션 바 밑까지 내려간다.
 *   - 그래서 bottom 계산을 globals.css `.kd-dock-bottom` 으로 옮겼다:
 *     `calc(12px + max(env(safe-area-inset-bottom), var(--pi-nav-inset)))`
 *     (`--pi-nav-inset` 은 components/safeAreaBottom.ts 가 <head> 에서 실측해 채운다.
 *      일반 브라우저에서는 0px 이라 독 높이는 예전과 한 픽셀도 다르지 않다.)
 *   - 항목을 `<button + location.href>` 대신 `<a href>` 로 — 새 탭·URL 미리보기·스크린리더가
 *     "링크"로 읽는다. 지금 앱은 `aria-current="page"` 로 표시하고 이동하지 않는다.
 *
 * Pi Browser(Android WebView)는 시스템 글꼴 배율을 텍스트에 그대로 곱한다(실측 약 1.5배).
 *   - 각 항목 `shrink-0 whitespace-nowrap` (절대 찌그러지지 않음)
 *   - 글자가 커지면 독 안에서 좌우 스와이프, 넘칠 때만 좌우 가장자리에 페이드를 띄운다
 *   - 활성 항목이 화면 밖에 있으면 마운트 시 가운데로 스크롤한다
 * 규격(테두리 2px 검정·rounded-2xl·흰 바탕)은 종전과 동일하다.
 */
const DOCK_ITEMS: { name: string; path: string }[] = [
  { name: 'KEDHEON', path: '/' },
  { name: 'FACTFILTER', path: '/factfilter' },
  { name: 'HANGANG', path: '/hangang' },
  { name: 'CIVIL', path: '/civil' },
  { name: 'XAEA12', path: '/xaea12' },
  { name: 'VENDOR', path: 'https://vendor.kedheon.com' },
];

/**
 * 다른 앱으로 이동할 주소 — 공용 헬퍼(app/lib/appHref.ts)를 쓴다.
 *  - Vendor처럼 오리진이 다른 앱은 절대 URL을 그대로 쓴다.
 *  - 경로 앱('/civil' 등)은 지금 호스트가 앱 서브도메인이면 본도메인(kedheon.com)으로
 *    보낸다. (hangang.kedheon.com/civil 은 미들웨어가 /hangang/civil 로 리라이트해 404가 된다.)
 *  - 2026-12-23 P0-C: 지금 화면 언어를 `?lang=` 으로 함께 넘긴다.
 */

export default function AppDock({ active }: { active: string }) {
  const rowRef = useRef<HTMLDivElement | null>(null);
  const [edge, setEdge] = useState({ left: false, right: false });
  /** 하이드레이션 뒤에만 서브도메인·언어를 읽는다 — SSR 과 첫 클라이언트 렌더의 href 를 같게 맞추기 위해서다. */
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  const measure = useCallback(() => {
    const el = rowRef.current;
    if (!el) return;
    setEdge({
      left: el.scrollLeft > 2,
      right: el.scrollLeft + el.clientWidth < el.scrollWidth - 2,
    });
  }, []);

  // 활성 앱이 화면 밖이면(예: HANGANG) 가운데로 당겨 온다. 스크롤 중에는 건드리지 않는다.
  const revealActive = useCallback(() => {
    const el = rowRef.current;
    if (!el) return;
    const activeEl = el.querySelector<HTMLElement>('[data-active="true"]');
    if (!activeEl) return;
    const start = activeEl.offsetLeft;
    const end = start + activeEl.offsetWidth;
    const visibleStart = el.scrollLeft;
    const visibleEnd = visibleStart + el.clientWidth;
    if (start < visibleStart + 4 || end > visibleEnd - 4) {
      const target = start - (el.clientWidth - activeEl.offsetWidth) / 2;
      el.scrollLeft = Math.max(0, Math.min(target, el.scrollWidth - el.clientWidth));
    }
    measure();
  }, [measure]);

  useEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    revealActive();
    // 웹폰트·텍스트 배율 적용 뒤 레이아웃이 한 번 더 바뀌므로 다시 맞춘다.
    const timers = [60, 250, 800].map(ms => window.setTimeout(revealActive, ms));
    el.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', revealActive);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(revealActive) : null;
    ro?.observe(el);
    const activeEl = el.querySelector<HTMLElement>('[data-active="true"]');
    if (activeEl) ro?.observe(activeEl);
    return () => {
      timers.forEach(t => window.clearTimeout(t));
      el.removeEventListener('scroll', measure);
      window.removeEventListener('resize', revealActive);
      ro?.disconnect();
    };
  }, [measure, revealActive]);

  return (
    <footer className="kd-dock-bottom fixed left-2 right-2 sm:left-4 sm:right-4 max-w-5xl mx-auto bg-white/95 backdrop-blur-md border border-[#E5E7EB] px-1.5 py-1.5 rounded-2xl z-[1000] shadow-[0_2px_10px_rgba(16,24,40,0.08)] font-bold">
      <div className="relative">
        <div ref={rowRef} className="no-scrollbar flex items-center gap-[3px] min-[380px]:gap-1 md:gap-1.5 overflow-x-auto">
          {DOCK_ITEMS.map(app => {
            const isActive = app.name === active;
            return (
              <a
                key={app.name}
                translate="no"
                href={mounted ? appHrefOf(app.path, currentLangParam()) : app.path}
                data-active={isActive ? 'true' : undefined}
                aria-current={isActive ? 'page' : undefined}
                onClick={e => {
                  // 지금 앱은 이동하지 않는다(같은 화면을 다시 받지 않도록).
                  if (isActive) e.preventDefault();
                }}
                style={{ fontSize: 'calc(clamp(10.5px, 2.5vw, 11px) * var(--pi-scale))' }}
                className={`notranslate shrink-0 whitespace-nowrap inline-flex min-h-[34px] items-center justify-center leading-none px-0.5 min-[380px]:px-1 py-2.5 md:flex-1 md:px-2.5 md:py-3 rounded-xl text-center tracking-tight transition-all cursor-pointer hover:scale-105 active:scale-95 ${
                  isActive ? 'bg-black text-white shadow-sm' : 'text-neutral-500 hover:text-black'
                }`}
              >
                {app.name}
              </a>
            );
          })}
        </div>
        {/* 스와이프 안내 페이드 — 넘칠 때만 보인다 */}
        <div
          aria-hidden
          className={`pointer-events-none absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-white to-transparent transition-opacity ${edge.left ? 'opacity-100' : 'opacity-0'}`}
        />
        <div
          aria-hidden
          className={`pointer-events-none absolute inset-y-0 right-0 w-4 bg-gradient-to-l from-white to-transparent transition-opacity ${edge.right ? 'opacity-100' : 'opacity-0'}`}
        />
      </div>
    </footer>
  );
}
