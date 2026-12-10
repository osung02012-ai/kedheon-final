'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePi } from './PiProvider';
import { useDialogFocusTrap } from './useDialogFocusTrap';

/**
 * 상단 상태 배지 + Pi 연결 안내 패널
 *  - Pi Browser + KYC 인증 완료: 🟢 π KYC @username
 *  - 일반 웹 브라우저: ⚪ π Pi 연결 → 누르면 Pi Browser 안내(에러·팝업 없이 웹 체험 유지)
 *  - 안내 패널은 portal로 body에 붙여, sticky·blur 네비게이션 안에서도 화면 기준으로 뜬다.
 */
export default function PiBadge({ en = false, className = '' }: { en?: boolean; className?: string }) {
  const { status, username, inPiBrowser, connect } = usePi();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [copied, setCopied] = useState(false);
  const [path, setPath] = useState('/');
  /** 다이얼로그 접근 이름 + 포커스 트랩 (2026-12-10 감사 H-2) */
  const panelRef = useRef<HTMLDivElement | null>(null);
  const titleId = useId();
  const closeSheet = useCallback(() => setOpen(false), []);
  useDialogFocusTrap(open, panelRef, closeSheet);

  useEffect(() => {
    setMounted(true);
    setPath(window.location.pathname || '/');
  }, []);

  const connected = status === 'connected' && !!username;

  const dot = connected
    ? 'bg-green-500'
    : status === 'connecting'
      ? 'bg-amber-400 animate-pulse'
      : status === 'unavailable'
        ? 'bg-[#dc2626]'
        : 'bg-gray-300';

  const label = connected
    ? `KYC @${username}`
    : status === 'connecting'
      ? (en ? 'linking' : 'Pi 연결 중')
      : (en ? 'Pi connect' : 'Pi 연결');

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`https://kedheon.com${path}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  const sheet = (
    <div
      className="fixed inset-0 z-[3000] bg-black/50 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4"
      onClick={() => setOpen(false)}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="bg-white w-full max-w-md rounded-t-3xl md:rounded-2xl border border-neutral-200 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] md:p-5 max-h-[92dvh] overflow-y-auto space-y-3 text-left shadow-2xl font-black focus:outline-none"
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 id={titleId} className="text-black text-[length:calc(13px*var(--pi-scale))] md:text-[length:calc(16px*var(--pi-scale))] font-black">
              {connected
                ? (en ? 'Pi KYC identity connected' : 'Pi KYC 실명 인증 연결됨')
                : (en ? 'Connect your Pi account' : 'Pi 계정 연결')}
            </h3>
            <p className="text-neutral-500 text-[length:calc(11px*var(--pi-scale))] md:text-[length:calc(12px*var(--pi-scale))] font-bold mt-0.5 break-all">
              {connected
                ? `@${username}`
                : inPiBrowser
                  ? (en ? 'Pi Browser detected — authenticate with Pi to earn your vote.' : 'Pi Browser가 감지되었습니다. Pi 인증으로 1인 1표 권한을 받으세요.')
                  : (en ? 'Pi identity connects only inside the Pi Browser app.' : 'Pi 인증은 Pi Browser 앱 안에서만 연결됩니다.')}
            </p>
          </div>
          <button
            onClick={() => setOpen(false)}
            aria-label="close"
            className="shrink-0 w-8 h-8 rounded-full bg-neutral-100 text-neutral-600 text-[length:calc(13px*var(--pi-scale))] font-black hover:bg-neutral-200 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {connected ? (
          <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-3 space-y-1">
            <p className="text-[length:calc(11px*var(--pi-scale))] md:text-[length:calc(12px*var(--pi-scale))] font-black text-black">
              🟢 {en ? 'KYC verified' : 'KYC 인증됨'} <span translate="no" className="notranslate text-[#7d4698]">@{username}</span>
            </p>
            <p className="text-[length:calc(11px*var(--pi-scale))] md:text-[length:calc(12px*var(--pi-scale))] text-gray-500 font-bold leading-relaxed">
              {en
                ? 'Votes and media reports are tied to this verified identity — one person, one vote.'
                : '투표와 언론 제보가 이 실명 계정에 귀속됩니다. 1인 1표 원칙이 적용됩니다.'}
            </p>
          </div>
        ) : inPiBrowser ? (
          <button
            onClick={() => connect()}
            className="w-full bg-[#dc2626] hover:bg-black text-white font-black py-3 rounded-xl text-[length:calc(11px*var(--pi-scale))] md:text-[length:calc(13px*var(--pi-scale))] transition-all active:scale-95 cursor-pointer"
          >
            {status === 'connecting' ? (en ? 'Connecting…' : 'Pi 인증 진행 중…') : (en ? 'Authenticate with Pi' : 'Pi로 KYC 인증하기')}
          </button>
        ) : (
          <>
            <ol className="text-[length:calc(11px*var(--pi-scale))] md:text-[length:calc(12px*var(--pi-scale))] text-gray-600 font-bold space-y-1 list-decimal list-inside">
              <li>{en ? 'Open the Pi Browser app on your phone.' : '폰에서 Pi Browser 앱을 엽니다.'}</li>
              <li>{en ? 'Enter the address below.' : '아래 주소를 입력합니다.'}</li>
              <li>{en ? 'Sign in with Pi and allow the KYC connection.' : 'Pi 로그인 후 KYC 연결을 승인합니다.'}</li>
            </ol>
            <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-2.5 flex items-center justify-between gap-2">
              <code translate="no" className="notranslate text-[length:calc(11px*var(--pi-scale))] md:text-[length:calc(12px*var(--pi-scale))] font-mono text-black break-all">kedheon.com{path}</code>
              <button
                onClick={copyLink}
                className="tap-target shrink-0 px-2 py-1 rounded-lg text-[length:calc(11px*var(--pi-scale))] font-black bg-neutral-100 text-neutral-800 hover:bg-neutral-200 transition-all"
              >
                {copied ? (en ? 'copied' : '복사됨') : (en ? 'copy' : '복사')}
              </button>
            </div>
            <p className="text-[length:calc(10px*var(--pi-scale))] md:text-[length:calc(12px*var(--pi-scale))] text-neutral-500 font-bold leading-relaxed">
              {en
                ? 'Browsing, statistics and ledgers stay open to everyone. Voting, proposals, reports and payments unlock after Pi KYC verification.'
                : '둘러보기·통계·원장 열람은 누구나 그대로 가능합니다. 투표·안건 제안·제보·결제는 Pi KYC 인증 후에 실행됩니다.'}
            </p>
          </>
        )}
      </div>
    </div>
  );

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (!connected && inPiBrowser) connect();
          setOpen(true);
        }}
        aria-label={connected ? `Pi KYC ${username}` : 'Pi connect'}
        className={`shrink-0 inline-flex items-center gap-1 min-h-[28px] bg-neutral-100 rounded-lg px-2 py-1.5 t-tag text-black hover:bg-neutral-200 transition-colors cursor-pointer ${className}`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
        <span className="text-[#7d4698] leading-none">π</span>
        <span translate="no" className={`notranslate truncate leading-none ${connected ? 'max-w-[70px] md:max-w-[130px]' : ''}`}>
          {label}
        </span>
      </button>

      {mounted && open ? createPortal(sheet, document.body) : null}
    </>
  );
}
