'use client';

import { useEffect, type RefObject } from 'react';

/**
 * 모달 시트 공통 포커스 관리 (3대 앱 공통)
 *
 * 2026-12-10 감사(H-2) 결과: `Kedheon.pi Pass` 시트는 `role="dialog" aria-modal="true"` 만 있고
 *   ① 접근 이름(aria-label/labelledby)이 없고
 *   ② 열려도 포커스가 트리거 버튼에 남고
 *   ③ Tab 이 배경으로 빠져나갔다(14/14 OUT).
 * "눈감은 장님도 서비스 받을 수 있도록"(12-01 주군 기준)에 정면으로 어긋나므로,
 * 시트마다 복사하던 코드를 이 훅 하나로 모아 같은 결함이 다시 생기지 않게 한다.
 *
 * 쓰는 법
 *   const panelRef = useRef<HTMLDivElement | null>(null);
 *   const titleId = useId();
 *   useDialogFocusTrap(open, panelRef);
 *   <div ref={panelRef} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>…
 *     <h3 id={titleId}>제목</h3>
 *
 * 동작
 *  - 열릴 때: 패널 안 첫 조작 요소(없으면 패널 자체)로 포커스 이동 — 스크린리더가 대화상자 안에서 시작한다.
 *  - Tab / Shift+Tab: 패널 안에서만 순환한다(배경 이탈 차단).
 *  - 닫힐 때: 열기 전 포커스(트리거 버튼)로 되돌린다 — 키보드 사용자가 길을 잃지 않는다.
 *  - Esc 는 시트마다 다른 처리(일부는 window 리스너, 일부는 없음)라, 없던 시트에만
 *    `onEscape` 를 넘겨 같은 키로 닫히게 맞춰 준다.
 */

const FOCUSABLE = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  'audio[controls]',
  'video[controls]',
  '[contenteditable="true"]',
  '[tabindex]:not([tabindex="-1"])'
].join(',');

export function useDialogFocusTrap(
  open: boolean,
  panelRef: RefObject<HTMLElement | null>,
  onEscape?: () => void
) {
  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    if (!panel) return;

    const previous = (typeof document !== 'undefined' ? document.activeElement : null) as HTMLElement | null;

    /** 화면에 실제로 보이는 조작 요소만 — 접힌 영역·숨긴 버튼은 Tab 순서에서 뺀다. */
    const focusables = () =>
      Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(el => {
        if (el.hasAttribute('disabled')) return false;
        if (el.getAttribute('aria-hidden') === 'true') return false;
        const rect = el.getBoundingClientRect();
        return rect.width > 0 || rect.height > 0 || el === document.activeElement;
      });

    /*
      첫 포커스는 패널 자체(aria-labelledby 가 제목을 읽어 준다).
      · 첫 조작 요소(닫기 ✕)로 보내면 터치 기기에서 그 버튼에 포커스 테두리가 남아
        화면이 지저분해진다. 패널은 focus:outline-none 이라 테두리 없이 대화상자 이름만 읽힌다.
      · 특정 버튼부터 시작하고 싶은 시트는 `[data-dialog-autofocus]` 를 달면 그쪽으로 간다.
    */
    const first = panel.querySelector<HTMLElement>('[data-dialog-autofocus]') || panel;
    const raf =
      typeof requestAnimationFrame !== 'undefined'
        ? requestAnimationFrame(() => first.focus({ preventScroll: true }))
        : null;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const items = focusables();
      if (items.length === 0) {
        e.preventDefault();
        panel.focus({ preventScroll: true });
        return;
      }
      const idx = items.indexOf(document.activeElement as HTMLElement);
      const next = e.shiftKey
        ? idx <= 0
          ? items[items.length - 1]
          : items[idx - 1]
        : idx === -1 || idx === items.length - 1
          ? items[0]
          : items[idx + 1];
      e.preventDefault();
      next.focus({ preventScroll: true });
    };

    panel.addEventListener('keydown', onKeyDown);
    // Esc 로 닫기 — onEscape 를 넘긴 시트만(이미 자체 처리하는 PassSheet·Paywall 은 넘기지 않는다).
    const onKeyDownGlobal = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onEscape) onEscape();
    };
    if (onEscape) document.addEventListener('keydown', onKeyDownGlobal);
    return () => {
      if (raf !== null) cancelAnimationFrame(raf);
      panel.removeEventListener('keydown', onKeyDown);
      if (onEscape) document.removeEventListener('keydown', onKeyDownGlobal);
      // 닫히면 열기 전 자리로 되돌린다(트리거가 아직 화면에 있을 때만).
      if (previous && previous.isConnected && typeof previous.focus === 'function') {
        previous.focus({ preventScroll: true });
      }
    };
  }, [open, panelRef, onEscape]);
}
