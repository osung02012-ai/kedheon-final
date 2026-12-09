'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import PiPayButton from '../components/PiPayButton';
import { QR_DICT, type QrLang } from './qr-i18n';

/**
 * /qr?t=... — 스마트 보안 QR 스캔 결제 화면
 *
 *  · 화면을 열면 서버(/api/qr/verify)가 토큰 서명·만료(5분)를 다시 검증한다.
 *  · LIVE  : Pi 인증으로 확인된 발급자(payeeUid/payeeUsername)가 붙은 QR → PiPayButton 으로 실결제.
 *            결제 metadata 에 qrJti·kind·label·payeeUid·payeeUsername 을 실어 서버 정산이 누구 몫인지 추적한다.
 *  · DEMO  : 로그인 없이(또는 Pi 인증 확인 실패) 발급한 체험용 QR → 실제 결제를 실행하지 않는다.
 *            (수취인이 없는 결제가 앱 지갑으로 들어가 정산이 어긋나는 것을 막는다.)
 *  · 만료되면 같은 화면에서 즉시 결제 버튼이 사라지고 새 QR 발급 안내로 바뀐다.
 */

interface QrPayloadView {
  jti: string;
  kind: 'PERSONAL' | 'BUSINESS';
  label: string;
  amount: number;
  memo: string;
  iat: number;
  exp: number;
  mode: 'LIVE' | 'DEMO';
  payeeUid: string | null;
  payeeUsername: string | null;
}

type Phase = 'verifying' | 'valid' | 'expired' | 'invalid' | 'failed';

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export default function QrPayClient({ token, lang }: { token: string; lang: QrLang }) {
  const T = QR_DICT[lang];
  const [phase, setPhase] = useState<Phase>(token ? 'verifying' : 'invalid');
  const [payload, setPayload] = useState<QrPayloadView | null>(null);
  const [left, setLeft] = useState(0);
  const [paid, setPaid] = useState(false);

  useEffect(() => {
    if (!token) return;
    let alive = true;

    fetch(`/api/qr/verify?t=${encodeURIComponent(token)}`, { cache: 'no-store' })
      .then(async res => ({ res, data: (await res.json().catch(() => null)) as Record<string, unknown> | null }))
      .then(({ data }) => {
        if (!alive) return;
        if (!data || data.ok !== true) {
          setPhase('failed');
          return;
        }
        const view = (data.payload ?? null) as QrPayloadView | null;
        if (data.expired) {
          setPayload(view);
          setLeft(0);
          setPhase('expired');
          return;
        }
        if (data.valid !== true || !view) {
          setPhase('invalid');
          return;
        }
        setPayload(view);
        setLeft(Math.max(0, Number(data.remainingSec) || 0));
        setPhase('valid');
      })
      .catch(() => {
        if (alive) setPhase('failed');
      });

    return () => {
      alive = false;
    };
  }, [token]);

  useEffect(() => {
    if (phase !== 'valid' || !payload) return;
    const tick = () => {
      const remain = Math.max(0, payload.exp - Math.floor(Date.now() / 1000));
      setLeft(remain);
      if (remain <= 0) setPhase('expired');
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [phase, payload]);

  const memoForPayment = useMemo(() => {
    if (!payload) return '';
    const text = payload.memo || `${payload.label} · Kedheon QR`;
    return text.slice(0, 200);
  }, [payload]);

  const metadata = useMemo(() => {
    if (!payload) return undefined;
    return {
      product: 'kedheon_qr',
      qrJti: payload.jti,
      // 서명된 원본 토큰 — 서버가 금액·수취인·만료를 대조한다(G6). 클라이언트가 금액을 바꿔 결제해도 승인되지 않는다.
      qrToken: token,
      qrKind: payload.kind,
      qrLabel: payload.label,
      qrMode: payload.mode,
      payeeUid: payload.payeeUid,
      payeeUsername: payload.payeeUsername
    };
  }, [payload, token]);

  const homeLink = (
    <Link
      href="/"
      className="inline-flex items-center justify-center gap-1 w-full bg-black text-white py-3 rounded-lg t-btn hover:bg-[#dc2626] transition-all"
    >
      {T.home} <span aria-hidden="true">↗</span>
    </Link>
  );

  return (
    <div className="min-h-screen bg-white text-black font-sans flex flex-col items-center px-4 py-6">
      <div className="w-full max-w-sm">
        <header className="flex items-center gap-2 mb-4">
          <img src="/kedheon-character.webp" alt="" className="w-8 h-8 rounded-lg border border-black" width={32} height={32} />
          <div className="leading-tight">
            <p translate="no" className="notranslate t-brand italic uppercase">Kedheon</p>
            <p translate="no" className="notranslate t-tag font-mono uppercase text-neutral-500">SMART SECURITY QR</p>
          </div>
        </header>

        <h1 className="t-section uppercase mb-1">{T.title}</h1>
        <p className="t-sub text-neutral-500 mb-4">{T.lead}</p>

        <div aria-live="polite" className="min-h-[1px]">
          {phase === 'verifying' && (
            <div className="bg-neutral-50 border border-neutral-200 rounded-2xl p-6 text-center">
              <p className="t-body text-neutral-600" role="status">{T.verifying}</p>
            </div>
          )}
        </div>

        {(phase === 'invalid' || phase === 'failed' || phase === 'expired') && (
          <div className="bg-neutral-50 border border-neutral-200 rounded-2xl p-5 space-y-3" role="alert">
            <p translate="no" className="notranslate t-stat text-[#dc2626]" aria-hidden="true">⚠︎</p>
            <p className="t-body text-black">
              {phase === 'expired' ? T.expired : phase === 'failed' ? T.failed : T.invalid}
            </p>
            {phase === 'expired' && payload && (
              <p className="t-sub text-neutral-500">
                {payload.label} · {payload.amount.toFixed(2)} π
              </p>
            )}
            {homeLink}
          </div>
        )}

        {phase === 'valid' && payload && (
          <div className="space-y-3">
            {/* 검증 배지 — 지갑 주소 없이 서명만 확인했다는 사실을 먼저 보여 준다 */}
            <p className="t-tag bg-black text-white rounded-full px-3 py-1.5 inline-flex items-center gap-1.5">
              <span aria-hidden="true">✓</span>
              <span>{T.verifiedBadge}</span>
            </p>

            <section className="bg-neutral-50 border border-neutral-200 rounded-2xl p-5" aria-label={T.title}>
              <div className="flex items-start justify-between gap-2">
                <p className="t-tag uppercase text-neutral-500">{T.amount}</p>
                <span className={`t-tag px-2 py-0.5 rounded-full border ${payload.mode === 'LIVE' ? 'bg-black text-white border-black' : 'bg-white text-neutral-700 border-dashed border-neutral-400'}`}>
                  {payload.mode === 'LIVE' ? 'LIVE' : T.demoBadge}
                </span>
              </div>
              <p translate="no" className="notranslate t-hero mt-1 leading-none">
                {payload.amount.toFixed(2)} <span className="text-[#7d4698]">π</span>
              </p>

              <dl className="mt-4 space-y-2 border-t border-neutral-200 pt-3">
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="t-tag uppercase text-neutral-500">{T.payee}</dt>
                  <dd className="t-body text-right break-words">
                    {payload.label}
                    {payload.kind === 'BUSINESS' && (
                      <span className="t-tag text-neutral-500 ml-1">({T.kindBusiness})</span>
                    )}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="t-tag uppercase text-neutral-500">{T.memo}</dt>
                  <dd className="t-body text-right break-words text-neutral-700">{payload.memo || T.noMemo}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="t-tag uppercase text-neutral-500">{T.remaining}</dt>
                  <dd className="t-body text-right">
                    <span translate="no" role="timer" aria-live="off" className="notranslate font-mono t-stat">
                      {formatClock(left)}
                    </span>
                  </dd>
                </div>
              </dl>

              {payload.mode === 'LIVE' && payload.payeeUsername && (
                <p className="t-sub mt-3 bg-white border border-neutral-200 rounded-lg px-3 py-2">
                  <span className="t-tag uppercase text-neutral-500 block">{T.payee}</span>
                  <span translate="no" className="notranslate">@{payload.payeeUsername}</span>{' '}
                  <span className="text-neutral-500">(Pi ✓)</span>
                  <span className="block t-tag text-neutral-500 mt-0.5">{T.liveNote}</span>
                </p>
              )}
            </section>

            {payload.mode === 'DEMO' && (
              <div className="bg-white border border-dashed border-neutral-400 rounded-xl p-3">
                <p className="t-sub text-neutral-600 mt-1">{T.demoNote}</p>
                <p className="t-sub text-neutral-600 mt-1">{T.demoPay}</p>
              </div>
            )}

            {payload.mode === 'LIVE' && (
              <PiPayButton
                amount={payload.amount}
                memo={memoForPayment}
                label={`${T.pay} · ${payload.amount.toFixed(2)} π`}
                doneLabel={T.paid}
                webHint={T.webHint}
                cancelHint={T.cancelHint}
                failHint={T.failHint}
                metadata={metadata}
                onPaid={() => setPaid(true)}
              />
            )}

            <div aria-live="polite" role="status" className="min-h-[1px]">
              {paid && (
                <p className="t-sub bg-neutral-50 border border-neutral-200 rounded-lg px-3 py-2">{T.paid}</p>
              )}
            </div>

            <p className="t-tag text-neutral-500 leading-relaxed">{T.secure}</p>
            <p className="t-tag text-neutral-500 leading-relaxed">{T.payerNote}</p>
          </div>
        )}

        <footer className="mt-6 pt-4 border-t border-neutral-200">
          <Link href="/" className="t-tag text-neutral-500 underline">
            kedheon.com
          </Link>
        </footer>
      </div>
    </div>
  );
}
