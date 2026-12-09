'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { usePi } from './PiProvider';

/**
 * PiBrowserHintBanner — **일반 브라우저**로 들어온 방문자에게 "Pi Browser 로 열면 Pi 로그인이 된다"를
 * 알리는 상단 안내 띠 (2026-12-09).
 *
 * 왜: 네이버 카페·X 공유 링크로 들어온 사람은 대개 카페/X 인앱 브라우저나 크롬으로 열린다.
 *     그 화면에서는 Pi.authenticate 가 존재하지 않아 '인증 방법'을 눌러도 할 수 있는 게 없다.
 *     → 주소를 Pi Browser 로 옮겨야 Pi 로그인·투표·BEOM 적립까지 이어진다.
 *
 * 규칙
 *  - 노출: `inPiBrowser === false` 이고, 이번 방문에서 닫지 않았을 때만. Pi Browser 안에서는 **절대** 뜨지 않는다.
 *  - 닫기(✕): sessionStorage 에만 기록 — 탭을 닫으면 다시 뜬다(영구 숨김 아님).
 *  - sticky: 상단 헤더(nav.sticky) 높이를 재서 그 바로 아래에 붙인다. 스크롤해도 계속 보인다.
 *  - 디자인: 케데헌 기준 1호(무박스 편집) 톤 — 저채도 한지 바탕(#f8f7f3) + 1px 선, 원색 박스·이중부정 없음.
 *  - 복사 버튼은 **지금 주소 그대로**(?topic=…&src=… 포함)를 복사한다. Pi Browser 주소창에 붙이면
 *    같은 카드가 펼쳐진 채로 열리고, 유입 채널(src)도 함께 넘어간다.
 */

const DISMISS_KEY = 'kd.pibrowser.hint.dismissed';

export default function PiBrowserHintBanner({
  ko = true,
  host = 'factfilter.kedheon.com',
  className = ''
}: {
  ko?: boolean;
  /** 주소창에 입력하라고 보여 줄 주소 */
  host?: string;
  className?: string;
}) {
  const { inPiBrowser, status } = usePi();
  const [dismissed, setDismissed] = useState(true); // 첫 페인트에는 그리지 않는다(하이드레이션 깜빡임 방지)
  const [top, setTop] = useState(0);
  const [copied, setCopied] = useState<'idle' | 'ok' | 'fail'>('idle');
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      setDismissed(window.sessionStorage.getItem(DISMISS_KEY) === '1');
    } catch {
      setDismissed(false);
    }
  }, []);

  /** 헤더 높이만큼 아래에 붙인다 — 헤더가 두 줄로 접히는 좁은 화면에서도 겹치지 않는다. */
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const header =
      document.querySelector<HTMLElement>('nav.sticky') || document.querySelector<HTMLElement>('nav');
    if (!header) return;
    const apply = () => setTop(Math.round(header.getBoundingClientRect().height));
    apply();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(apply) : null;
    observer?.observe(header);
    window.addEventListener('resize', apply);
    window.addEventListener('orientationchange', apply);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', apply);
      window.removeEventListener('orientationchange', apply);
    };
  }, []);

  const close = useCallback(() => {
    setDismissed(true);
    try {
      window.sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      /* 저장이 막혀도 이번 화면에서는 닫힌다 */
    }
  }, []);

  /**
   * 띠가 차지하는 높이를 `--ff-notice-h` 로 알린다.
   *  · 카드의 scroll-margin-top 이 `헤더 + 띠` 높이로 잡히므로, 딥링크·클릭으로 펼친 카드가 띠에 가리지 않는다.
   *  · 띠가 없으면 0 으로 돌려놓는다(닫기·Pi Browser 진입 포함).
   */
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const el = wrapRef.current;
    if (!el) {
      root.style.setProperty('--ff-notice-h', '0px');
      return;
    }
    const apply = () => {
      root.style.setProperty('--ff-notice-h', `${Math.round(el.getBoundingClientRect().height)}px`);
    };
    apply();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(apply) : null;
    observer?.observe(el);
    window.addEventListener('resize', apply);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', apply);
      root.style.removeProperty('--ff-notice-h');
    };
  });

  const copy = useCallback(async () => {
    const url = typeof window !== 'undefined' ? window.location.href : `https://${host}`;
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      try {
        const area = document.createElement('textarea');
        area.value = url;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.top = '-1000px';
        document.body.appendChild(area);
        area.select();
        ok = document.execCommand('copy');
        document.body.removeChild(area);
      } catch {
        ok = false;
      }
    }
    setCopied(ok ? 'ok' : 'fail');
    window.setTimeout(() => setCopied('idle'), 2600);
  }, [host]);

  // Pi Browser 안이거나, 판정 전(detecting)이거나, 닫았으면 아무것도 그리지 않는다.
  if (inPiBrowser || dismissed || status === 'detecting') return null;

  return (
    <div ref={wrapRef} className={`w-full max-w-5xl sticky z-[450] ${className}`} style={{ top }}>
      <div className="bg-white/95 backdrop-blur-md px-4 pb-1.5 pt-2">
        <div className="relative rounded-lg border border-[#e5e8eb] bg-[#f8f7f3] pl-3 pr-2 py-2">
          <button
            type="button"
            onClick={close}
            aria-label={ko ? 'Pi Browser 안내 닫기' : 'Dismiss Pi Browser notice'}
            className="absolute right-1 top-1 w-7 h-7 flex items-center justify-center rounded-md text-[#8b95a1] hover:text-[#191f28] hover:bg-[#ecebe5] transition-colors cursor-pointer touch-manipulation"
          >
            <span aria-hidden="true" className="text-[13px] leading-none">✕</span>
          </button>

          <p className="pr-7 text-[length:calc(11px*var(--pi-scale))] leading-[1.5] text-[#4e5968] break-keep">
            {ko ? (
              <>
                지금은 일반 브라우저입니다.{' '}
                <strong className="font-semibold text-[#191f28]">Pi Browser</strong>에서 열면 Pi 로그인되어
                투표·BEOM 적립까지 됩니다.
              </>
            ) : (
              <>
                You are on a regular browser. Open this in{' '}
                <strong className="font-semibold text-[#191f28]">Pi Browser</strong> to sign in with Pi and vote,
                earning BEOM.
              </>
            )}
          </p>

          <div className="mt-1 flex items-center gap-x-2 flex-wrap">
            <p className="min-w-0 text-[length:calc(10px*var(--pi-scale))] leading-[1.45] text-[#8b95a1] break-keep">
              {ko ? 'Pi Browser 앱 → 주소창에 ' : 'Pi Browser app → type '}
              <span
                translate="no"
                className="notranslate font-mono text-[#4e5968] whitespace-nowrap"
              >
                {host}
              </span>
              {ko ? '' : ' in the address bar'}
            </p>
            <button
              type="button"
              onClick={() => void copy()}
              className="shrink-0 whitespace-nowrap text-[length:calc(10px*var(--pi-scale))] font-semibold text-[#191f28] underline decoration-[#191f28]/30 underline-offset-[3px] hover:decoration-[#191f28] transition-colors cursor-pointer touch-manipulation"
            >
              {copied === 'ok'
                ? ko ? '복사됨' : 'Copied'
                : copied === 'fail'
                  ? ko ? '주소창에서 복사' : 'Copy from address bar'
                  : ko ? '주소 복사' : 'Copy link'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
