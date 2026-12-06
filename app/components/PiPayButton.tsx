'use client';

import React, { useEffect, useRef, useState } from 'react';
import { usePi } from './PiProvider';

/**
 * PiPayButton — 케드헌 표준 Pi 결제 버튼 (Civil · FactFilter · Hangang 공용)
 *  - Pi Browser: Pi 결제창 → 서버 승인(/api/pi/approve) → 서버 완료(/api/pi/complete)
 *  - 일반 웹: 결제를 만들지 않고 "Pi Browser에서만 결제" 안내만 인라인으로 보여 준다.
 *  - Pi KYC 인증이 없는 상태에서는 결제를 만들지 않고 전역 Pi 지갑 인증 안내를 띄운다(읽기 전용 게이트).
 *  - 기존 화면 흐름을 건드리지 않도록 작은 보조 버튼으로 쓰고, 실패해도 페이지 동작은 유지된다.
 */

export interface PiPayButtonProps {
  /** 결제 금액(Pi). 0.01 단위까지 반올림된다. */
  amount: number;
  /** 결제 메모 (Pi 결제창에 표시) */
  memo: string;
  /** 기본 라벨 */
  label: string;
  /** 결제 완료 후 라벨 */
  doneLabel?: string;
  /** 일반 브라우저(웹 체험)에서 눌렀을 때 안내 */
  webHint?: string;
  /** 사용자가 결제를 취소했을 때 안내 */
  cancelHint?: string;
  /** 결제 실패 시 안내 */
  failHint?: string;
  metadata?: Record<string, unknown>;
  className?: string;
  onPaid?: (paymentId?: string) => void;
}

export default function PiPayButton({
  amount,
  memo,
  label,
  doneLabel,
  webHint,
  cancelHint,
  failHint,
  metadata,
  className = '',
  onPaid
}: PiPayButtonProps) {
  const { pay, paying, requireAuth } = usePi();
  const [msg, setMsg] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const flash = (text: string) => {
    setMsg(text);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 6000);
  };

  const handleClick = async () => {
    if (paying || done) return;
    // 실행 권한 게이트: Pi KYC 인증이 없으면 결제를 만들지 않는다.
    if (!requireAuth(label)) return;
    const result = await pay(amount, memo, metadata);

    if (result.ok) {
      setDone(true);
      onPaid?.(result.paymentId);
      return;
    }
    if (result.status === 'unavailable' && result.mode === 'web') {
      flash(webHint || result.message);
      return;
    }
    if (result.status === 'cancelled') {
      flash(cancelHint || result.message);
      return;
    }
    flash(failHint || result.message);
  };

  return (
    <div className={`space-y-1 ${className}`}>
      <button
        type="button"
        onClick={handleClick}
        disabled={paying || done}
        className={`w-full flex items-center justify-center gap-1.5 rounded-lg border-2 py-2.5 text-[length:calc(11px*var(--pi-scale))] md:text-[length:calc(12px*var(--pi-scale))] font-black transition-all active:scale-95 ${
          done
            ? 'bg-neutral-100 text-neutral-500 border-neutral-200'
            : 'bg-white text-black border-neutral-900 hover:bg-neutral-50'
        } ${paying ? 'opacity-60' : ''}`}
      >
        <span translate="no" className="notranslate text-[#7d4698] leading-none">π</span>
        <span translate="no" className="notranslate leading-none">
          {done ? (doneLabel || label) : paying ? '…' : label}
        </span>
      </button>
      {msg && (
        <p className="text-[length:calc(10px*var(--pi-scale))] md:text-[length:calc(12px*var(--pi-scale))] text-gray-400 font-bold leading-snug text-center">{msg}</p>
      )}
    </div>
  );
}
