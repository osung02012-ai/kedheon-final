'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePi } from '../components/PiProvider';
import PassSheet from '../components/PassSheet';
import { passT, type PassLang, type PassTextKey } from '../components/pass-i18n';
import { setPassToken } from '../components/passStore';
import { useDialogFocusTrap } from '../components/useDialogFocusTrap';
import { formatPassDate } from '../lib/passPlan';

/**
 * PasHub — /pass 통합 허브 (클라이언트)
 *
 *  4블록: ① 내 마패(등급·만료·진행바·갱신) ② 앱별 해금 매트릭스 ③ 내 결제 내역 ④ 내보내기
 *  · 390px 기준으로 표를 쓰지 않는다. 앱별 카드 → 기능 1줄 목록.
 *  · 잠긴 기능을 누르면 그 자리에서 PassSheet(1탭 결제)를 연다.
 *  · [검증]은 서버가 Pi 원장과 3단 대조한 결과를 그대로 보여 준다(실패도 숨기지 않는다).
 */

interface HubCapability {
  key: string;
  appId: string;
  copyKey: string;
  allowed: boolean;
  reason: string;
  limit: number | null;
  used: number | null;
  remaining: number | null;
  upgrade?: { productId: string; amountPi: number } | null;
}

interface HubPayment {
  receiptNo: number | null;
  appId: string;
  productId: string;
  kind: string;
  amountPi: number;
  status: string;
  createdAt: string | null;
  txidShort: string | null;
  paymentId: string | null;
  verifyUrl: string | null;
}

interface HubData {
  ok?: boolean;
  authenticated?: boolean;
  enabled?: boolean;
  paymentsReady?: boolean;
  account: { memberNumber: number | null; tier: string; badge: string } | null;
  pass: { active: boolean; passExpiresAt: string | null; daysLeft: number; priceNextPi: number } | null;
  counter: { limit: number; taken: number; remaining: number; earlyRemaining: number };
  apps: Array<{ id: string; name: string; status: string; url: string; accent: string | null; passApp: boolean }>;
  capabilities: HubCapability[];
  payments: { items: HubPayment[]; ledger: string };
  totals: { spentPi: number; passPi: number; boostPi: number; escrowHeldPi: number; donationPi: number };
}

interface VerifyResult {
  ok?: boolean;
  receiptNo?: number | null;
  amountPi?: number;
  network?: string;
  kind?: string;
  ledger?: string;
  txidShort?: string | null;
  checks?: {
    onchain: { ok: boolean; reason?: string | null };
    ledger: { ok: boolean; reason?: string | null };
    grant: { ok: boolean; effect?: string; reason?: string | null };
  };
}

const LANG_MAP: Record<string, PassLang> = {
  ko: 'KR', en: 'EN', zh: 'CN', ja: 'JP', es: 'ES', vi: 'VN', fr: 'FR', pt: 'PT', ru: 'RU', id: 'ID'
};

const KIND_KEY: Record<string, PassTextKey> = {
  pass: 'kindPass',
  donation: 'kindDonation',
  escrow: 'kindEscrow',
  boost: 'kindBoost',
  qr: 'kindQr'
};

const STATUS_KEY: Record<string, PassTextKey> = {
  created: 'payApproved',
  approved: 'payApproved',
  completed: 'payDone',
  held: 'escrowHeld',
  refund_pending: 'escrowPending',
  refunded: 'escrowDone',
  released: 'payDone',
  failed: 'payFailed',
  cancelled: 'payCancelled'
};

function pi(value: number): string {
  const n = Math.round(value * 1e7) / 1e7;
  return String(n);
}

function shortDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '';
  return new Date(t).toISOString().slice(5, 10);
}

export default function PassHub() {
  const { accessToken, inPiBrowser, openAuthSheet } = usePi();
  const [lang, setLang] = useState<PassLang>('KR');
  const [hub, setHub] = useState<HubData | null>(null);
  const [loading, setLoading] = useState(true);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [verify, setVerify] = useState<{ paymentId: string; loading: boolean; data: VerifyResult | null; error: string | null } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const focusKey = useRef<string>('');
  /** 영수증 시트 포커스 트랩 (2026-12-10 감사 H-2 공통 기준) */
  const verifyPanelRef = useRef<HTMLDivElement | null>(null);
  const closeVerify = useCallback(() => setVerify(null), []);
  useDialogFocusTrap(Boolean(verify), verifyPanelRef, closeVerify);

  const t = useCallback((key: PassTextKey, vars?: Record<string, string | number>) => passT(lang, key, vars), [lang]);

  // 언어: ?lang= → 브라우저 언어 순
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get('lang');
    const code = (fromUrl || navigator.language || 'ko').toLowerCase().split('-')[0];
    setLang(LANG_MAP[code] ?? 'EN');
    focusKey.current = new URLSearchParams(window.location.search).get('cap') ?? '';
  }, []);

  useEffect(() => {
    setPassToken(accessToken);
  }, [accessToken]);

  useEffect(() => {
    let alive = true;
    const run = async () => {
      setLoading(true);
      try {
        const res = await fetch('/api/pass/hub', {
          headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
          cache: 'no-store'
        });
        const data = (await res.json().catch(() => null)) as HubData | null;
        if (alive && data?.ok) setHub(data);
      } catch {
        /* 네트워크 실패 — 기존 화면 유지 */
      } finally {
        if (alive) setLoading(false);
      }
    };
    void run();
    return () => {
      alive = false;
    };
  }, [accessToken, refreshKey]);

  useEffect(() => {
    if (!hub || !focusKey.current) return;
    const el = document.getElementById(`cap-${focusKey.current}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [hub]);

  const verifyReceipt = async (item: HubPayment) => {
    if (!item.paymentId || !item.verifyUrl) return;
    setVerify({ paymentId: item.paymentId, loading: true, data: null, error: null });
    try {
      const res = await fetch(item.verifyUrl, {
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
        cache: 'no-store'
      });
      const data = (await res.json().catch(() => null)) as VerifyResult | null;
      setVerify({
        paymentId: item.paymentId,
        loading: false,
        data: res.ok ? data : null,
        error: res.ok ? null : data?.ledger ?? 'error'
      });
    } catch {
      setVerify({ paymentId: item.paymentId, loading: false, data: null, error: 'network' });
    }
  };

  const requestRefund = async (item: HubPayment) => {
    if (!item.paymentId || !accessToken) return;
    setNotice(null);
    try {
      const res = await fetch('/api/pay/escrow/refund', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ paymentId: item.paymentId })
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; note?: string; error?: string } | null;
      if (res.ok && data?.ok) {
        setNotice(t('refundRequested'));
        setRefreshKey(k => k + 1);
      } else {
        setNotice(data?.note || data?.error || t('payFailed'));
      }
    } catch {
      setNotice(t('payFailed'));
    }
  };

  const exportCsv = async () => {
    if (!accessToken) return;
    try {
      const res = await fetch('/api/pass/export', { headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store' });
      if (!res.ok) {
        setNotice(t('exportDenied'));
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kedheon-pass-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch {
      setNotice(t('exportDenied'));
    }
  };

  const exportJson = () => {
    if (!hub) return;
    const blob = new Blob([JSON.stringify(hub, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kedheon-pass-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const appName = useCallback(
    (id: string) => hub?.apps.find(a => a.id === id)?.name ?? id,
    [hub]
  );

  /** 앱별 capability 묶음 */
  const matrix = useMemo(() => {
    if (!hub) return [];
    const order = hub.apps.map(a => a.id);
    const groups = new Map<string, HubCapability[]>();
    for (const cap of hub.capabilities) {
      const key = cap.appId === '*' ? (order[0] ?? 'kedheon') : cap.appId;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(cap);
    }
    return [...groups.entries()].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
  }, [hub]);

  const pass = hub?.pass ?? null;
  const active = Boolean(pass?.active);
  const price = pass?.priceNextPi ?? 1;
  const elapsed = pass ? Math.max(0, Math.min(30, 30 - pass.daysLeft)) : 0;

  return (
    <main className="min-h-screen bg-white text-[#191f28] px-4 py-5">
      <div className="mx-auto w-full max-w-md space-y-3 pb-24">
        {/* 1) 머리 */}
        <header className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h1 className="t-card text-[#191f28] flex items-center gap-1.5">
              <span translate="no" className="notranslate text-[#7d4698] leading-none">π</span>
              <span translate="no" className="notranslate">Kedheon.pi Pass</span>
            </h1>
            <p className="t-tag text-[#6b7684] mt-0.5">{t('hubSubtitle')}</p>
          </div>
          <Link href="/" className="shrink-0 t-tag text-[#6b7684] underline underline-offset-2 hover:text-[#191f28]">
            ← Kedheon
          </Link>
        </header>

        {loading && !hub && (
          <div className="border border-[#e5e8eb] rounded-xl p-4">
            <p className="t-body text-[#6b7684]" role="status">…</p>
          </div>
        )}

        {/* 로그인 전 */}
        {!accessToken && (
          <section className="border border-[#e5e8eb] rounded-xl p-4 space-y-2">
            <p className="t-body text-[#191f28] font-bold">{t('loginFirst')}</p>
            <p className="t-sub text-[#4e5968]">{t('loginHint')}</p>
            {/* 가격은 로그인 전에도 그대로 보여 준다 — 전 등급 1 π 단일가(2026-12-15) */}
            <p translate="no" className="notranslate t-tag text-[#4e5968]">{t('price', { p: 1 })}</p>
            <button
              onClick={openAuthSheet}
              className="w-full bg-[#191f28] text-white rounded-lg py-2.5 t-btn font-black transition-colors active:scale-95 hover:bg-[#dc2626]"
            >
              {t('ctaStart')}
            </button>
            {!inPiBrowser && <p className="t-tag text-[#6b7684]">{t('note')}</p>}
          </section>
        )}

        {/* 2) 내 마패 */}
        {accessToken && hub && (
          <section className="border border-[#e5e8eb] rounded-xl p-4 space-y-2.5" aria-label="pass">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p translate="no" className="notranslate t-subhead text-[#191f28] truncate">
                  {hub.account?.badge || 'MEMBER'}
                </p>
                <p className="t-tag text-[#6b7684] mt-0.5">
                  {pass
                    ? active
                      ? t('statusActive', { date: formatPassDate(pass.passExpiresAt), d: pass.daysLeft })
                      : pass.passExpiresAt
                        ? t('statusExpired', { date: formatPassDate(pass.passExpiresAt) })
                        : t('statusNone')
                    : t('statusNone')}
                </p>
              </div>
              <span className="shrink-0 t-tag text-[#4e5968] border border-[#e5e8eb] rounded px-2 py-0.5">
                {t('humanVerified')}
              </span>
            </div>

            <div className="w-full h-1.5 rounded-full bg-[#f2f4f6] overflow-hidden" aria-hidden>
              <div className="h-full bg-[#dc2626]" style={{ width: `${Math.round((elapsed / 30) * 100)}%` }} />
            </div>
            <div className="flex items-center justify-between gap-2 t-tag text-[#6b7684]">
              <span>{elapsed}/30</span>
              <span translate="no" className="notranslate">{t('hubTotal', { p: pi(hub.totals.spentPi) })}</span>
            </div>

            <button
              onClick={() => setSheetOpen(true)}
              className="w-full bg-[#dc2626] text-white rounded-lg py-2.5 t-btn font-black transition-colors active:scale-95 hover:bg-[#191f28]"
            >
              <span translate="no" className="notranslate mr-1">π</span>
              {t('ctaBuy', { p: price })}
            </button>
            <p className="t-tag text-[#6b7684]">
              {hub.counter.remaining > 0
                ? t('counter', { r: hub.counter.remaining.toLocaleString(), l: hub.counter.limit.toLocaleString() })
                : t('counterClosed', { e: hub.counter.earlyRemaining.toLocaleString() })}
            </p>
          </section>
        )}

        {/* 3) 앱별 해금 매트릭스 */}
        {hub && (
          <section className="space-y-2" aria-label={t('hubMatrix')}>
            <h2 className="t-subhead text-[#191f28]">{t('hubMatrix')}</h2>
            {matrix.map(([appId, caps]) => (
              <div key={appId} className="border border-[#e5e8eb] rounded-xl overflow-hidden">
                <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-[#f2f4f6]">
                  <p translate="no" className="notranslate t-body font-bold text-[#191f28] truncate">
                    {appName(appId)}
                  </p>
                  <span className="shrink-0 t-tag text-[#6b7684]">
                    {caps.every(c => c.allowed) ? `✓ ${t('hubUnlocked')}` : ''}
                  </span>
                </div>
                <ul className="divide-y divide-[#f2f4f6]">
                  {caps.map(cap => {
                    const focused = focusKey.current === cap.key;
                    const label = t(cap.copyKey as PassTextKey) || cap.key;
                    const status = cap.allowed
                      ? `✓ ${t('hubUnlocked')}`
                      : cap.reason === 'unavailable'
                        ? t('hubSoon')
                        : cap.limit !== null
                          ? t('hubFreeN', { u: cap.used ?? 0, l: cap.limit })
                          : t('hubVerify');
                    return (
                      <li key={cap.key} id={`cap-${cap.key}`}>
                        <button
                          type="button"
                          onClick={() => {
                            if (!cap.allowed) setSheetOpen(true);
                          }}
                          className={`w-full flex items-start justify-between gap-2 text-left px-3 py-2.5 transition-colors ${
                            focused ? 'bg-[#f9fafb]' : ''
                          } ${cap.allowed ? 'cursor-default' : 'hover:bg-[#f9fafb]'}`}
                          aria-disabled={cap.allowed}
                        >
                          <span className="t-sub text-[#4e5968] min-w-0 flex-1">
                            {cap.key === 'factfilter.export.account' ? t('exportBtn') : label.replace(/^[A-Za-z]+ — /, '')}
                          </span>
                          <span
                            className={`shrink-0 t-tag whitespace-nowrap ${
                              cap.allowed ? 'text-[#191f28] font-bold' : 'text-[#6b7684]'
                            }`}
                          >
                            {status}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </section>
        )}

        {/* 4) 내 결제 내역 */}
        {hub && (
          <section className="space-y-2" aria-label={t('hubPayments', { n: hub.payments.items.length })}>
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="t-subhead text-[#191f28]">{t('hubPayments', { n: hub.payments.items.length })}</h2>
              {hub.payments.ledger === 'fallback' && (
                <span className="t-tag text-[#6b7684] text-right">{t('hubLedgerFallback')}</span>
              )}
            </div>

            {hub.payments.items.length === 0 ? (
              <div className="border border-[#e5e8eb] rounded-xl p-4">
                <p className="t-sub text-[#6b7684]">{t('hubEmpty')}</p>
              </div>
            ) : (
              <ul className="border border-[#e5e8eb] rounded-xl divide-y divide-[#f2f4f6] overflow-hidden">
                {hub.payments.items.map((item, i) => (
                  <li key={`${item.paymentId ?? 'x'}-${i}`} className="px-3 py-2.5 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="t-sub text-[#191f28] min-w-0">
                        {item.receiptNo !== null && (
                          <span translate="no" className="notranslate t-tag text-[#6b7684] font-mono mr-1">
                            #{String(item.receiptNo).padStart(5, '0')}
                          </span>
                        )}
                        <span translate="no" className="notranslate">
                          {t(KIND_KEY[item.kind] ?? 'kindQr')}
                        </span>
                      </p>
                      <p translate="no" className="notranslate t-sub font-bold text-[#191f28] tabular-nums shrink-0">
                        {pi(item.amountPi)}π
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 t-tag text-[#6b7684]">
                      <span translate="no" className="notranslate">{appName(item.appId)}</span>
                      <span aria-hidden>·</span>
                      <span translate="no" className="notranslate">{shortDate(item.createdAt)}</span>
                      <span aria-hidden>·</span>
                      <span translate="no" className="notranslate">{t(STATUS_KEY[item.status] ?? 'payApproved')}</span>
                      {item.txidShort && (
                        <>
                          <span aria-hidden>·</span>
                          <span translate="no" className="notranslate font-mono">{item.txidShort}</span>
                        </>
                      )}
                      {item.verifyUrl && (
                        <button
                          type="button"
                          onClick={() => void verifyReceipt(item)}
                          className="underline underline-offset-2 text-[#191f28] hover:text-[#dc2626]"
                        >
                          [{t('hubVerify')}]
                        </button>
                      )}
                      {item.kind === 'escrow' && item.status === 'held' && (
                        <button
                          type="button"
                          onClick={() => void requestRefund(item)}
                          className="underline underline-offset-2 text-[#191f28] hover:text-[#dc2626]"
                        >
                          [{t('refundRequest')}]
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {notice && <p aria-live="polite" className="t-tag text-[#dc2626] leading-relaxed">{notice}</p>}
          </section>
        )}

        {/* 5) 내보내기 + 각주 */}
        {hub && (
          <section className="space-y-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void exportCsv()}
                className="flex-1 border border-[#e5e8eb] rounded-lg py-2 t-tag text-[#4e5968] hover:border-[#191f28] transition-colors"
              >
                ⬇ CSV · {t('exportBtn')}
              </button>
              <button
                type="button"
                onClick={exportJson}
                className="flex-1 border border-[#e5e8eb] rounded-lg py-2 t-tag text-[#4e5968] hover:border-[#191f28] transition-colors"
              >
                ⬇ JSON
              </button>
            </div>
            {hub.paymentsReady === false && <p className="t-tag text-[#6b7684] leading-relaxed">{t('notReady')}</p>}
            <p className="t-tag text-[#6b7684] leading-relaxed border-t border-[#f2f4f6] pt-2">{t('hubFootnote')}</p>
          </section>
        )}
      </div>

      {/* 영수증 검증 — 하단 시트(카드 위에 겹치지 않는다) */}
      {verify && (
        <div
          className="fixed inset-0 z-[3000] bg-black/50 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4"
          onClick={() => setVerify(null)}
        >
          <div
            ref={verifyPanelRef}
            tabIndex={-1}
            className="bg-white w-full max-w-md rounded-t-3xl md:rounded-2xl border border-[#e5e8eb] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] max-h-[92dvh] overflow-y-auto space-y-2 text-left shadow-2xl focus:outline-none"
            onClick={e => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="receipt-title"
          >
            <div className="flex items-start justify-between gap-2">
              <h3 id="receipt-title" className="t-card text-[#191f28]">{t('hubVerifyTitle')}</h3>
              <button
                onClick={() => setVerify(null)}
                aria-label={t('close')}
                className="shrink-0 w-8 h-8 rounded-full bg-[#f2f4f6] text-[#4e5968] t-tag font-black hover:bg-[#e5e8eb]"
              >
                ✕
              </button>
            </div>
            <p translate="no" className="notranslate t-tag text-[#6b7684] font-mono break-all">{verify.paymentId}</p>
            {verify.loading && <p className="t-body text-[#6b7684]" role="status">…</p>}
            {verify.error && <p className="t-tag text-[#dc2626]">{verify.error}</p>}
            {verify.data?.checks && (
              <ul className="space-y-1.5">
                {(
                  [
                    ['checkOnchain', verify.data.checks.onchain],
                    ['checkLedger', verify.data.checks.ledger],
                    ['checkGrant', verify.data.checks.grant]
                  ] as Array<[PassTextKey, { ok: boolean; reason?: string | null }]>
                ).map(([key, check]) => (
                  <li key={key} className="flex items-start justify-between gap-2 border-b border-[#f2f4f6] pb-1.5 last:border-0">
                    <span className="t-sub text-[#4e5968]">{t(key)}</span>
                    <span className={`t-tag shrink-0 ${check.ok ? 'text-[#191f28] font-bold' : 'text-[#dc2626]'}`}>
                      {check.ok ? `✓ ${t('checkOk')}` : t('checkFail')}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {verify.data?.amountPi !== undefined && (
              <p translate="no" className="notranslate t-tag text-[#6b7684]">
                {pi(verify.data.amountPi)}π · {verify.data.network}
                {verify.data.txidShort ? ` · ${verify.data.txidShort}` : ''}
              </p>
            )}
          </div>
        </div>
      )}

      <PassSheet
        open={sheetOpen}
        onClose={() => {
          setSheetOpen(false);
          setRefreshKey(k => k + 1);
        }}
        lang={lang}
        app="kedheon"
        showExport
      />
    </main>
  );
}
