'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { usePi } from './PiProvider';
import { usePiPayment } from './usePiPayment';
import { usePass } from './passStore';
import { passT, type PassLang } from './pass-i18n';
import { formatPassDate } from '../lib/passPlan';

/**
 * MapaeGrade — Kedheon 05 '활동 기여 & 범 마패' 안의 **마패 등급 구매**(1 / 3 / 5 π)
 *
 *  · 금액·판매 여부는 서버 카탈로그(GET /api/pay/catalog)만 따른다 — 화면이 금액을 만들지 않는다.
 *  · 내 등급은 서버 원장(GET /api/pay/entitlements, key=kedheon.mapae)만 읽는다. 결제 후에도
 *    콜백이 아니라 서버 재조회 결과로 화면을 바꾼다.
 *  · 아래 경우에 **결제 버튼을 열지 않고 이유를 그대로** 보여 준다(누르면 실패하는 버튼을 만들지 않는다):
 *      ① Pi Browser 밖  ② π KYC 미로그인(누르면 지갑 인증 안내)  ③ 앱 Pi 결제 준비 전(paymentsReady=false)
 *      ④ 권한 원장 준비 전(카탈로그 blockedReason='ledger_not_ready' → 서버 complete 가 503 으로 멈춰 돈이 안 움직인다)
 *  · 무박스·모노크롬(1px 선·검정 단일 강조), KR/EN 두 벌 — 나머지 언어는 EN으로 폴백한다(MapaeRewards와 같은 규칙).
 */

type L2 = 'KR' | 'EN';

const T = {
  KR: {
    eyebrow: 'MAPAE GRADE',
    title: '마패 등급',
    lead: 'Pi 결제로 서버 원장에 남는 후원 등급입니다. 등급은 내려가지 않습니다.',
    note: '활동으로 주어지는 기념 배지 4종(ORIGIN·HUNTER·HONOR·PLATINUM)과는 별개입니다.',
    mine: '내 등급',
    none: '아직 없음',
    levelOf: (lvl: number) => `등급 ${lvl}`,
    owned: '보유',
    preparing: '준비 중',
    passTitle: 'Kedheon.pi Pass',
    passNone: '사용 안 함',
    web: '결제는 Pi Browser 앱 안에서만 열립니다. 등급과 금액은 그대로 확인하실 수 있습니다.',
    login: 'π KYC 로그인 후 구매할 수 있습니다.',
    notReady: '이 앱의 Pi 결제가 아직 열리지 않았습니다(서버 키 대기).',
    ledger: '권한 원장 준비 중 — 결제를 열지 않았습니다. 돈은 나가지 않습니다.',
    paid: (lvl: number) => `결제 완료 — 등급 ${lvl}이 서버 원장에 기록되었습니다.`,
    unverified: '결제는 끝났지만 서버 확인이 아직 확정되지 않았습니다. 잠시 후 내 등급을 다시 확인해 주세요.',
    cancelled: '결제를 취소했습니다.',
    fail: '결제가 완료되지 않았습니다.',
    refresh: '내 등급 새로고침',
    buyAria: (lvl: number, p: number) => `마패 등급 ${lvl}을 ${p} Pi로 구매`,
    ownedAria: (lvl: number) => `마패 등급 ${lvl} 보유 중`
  },
  EN: {
    eyebrow: 'MAPAE GRADE',
    title: 'Mapae grade',
    lead: 'A supporter grade recorded in our server ledger when you pay with Pi. A grade never goes down.',
    note: 'Separate from the four commemorative mapae (ORIGIN · HUNTER · HONOR · PLATINUM) you earn through activity.',
    mine: 'My grade',
    none: 'None yet',
    levelOf: (lvl: number) => `Grade ${lvl}`,
    owned: 'Owned',
    preparing: 'Preparing',
    passTitle: 'Kedheon.pi Pass',
    passNone: 'Not in use',
    web: 'Payment opens only inside the Pi Browser app. Grades and prices are shown as they are.',
    login: 'Sign in with π KYC to buy.',
    notReady: 'Pi payment is not open in this app yet (server key pending).',
    ledger: 'Entitlement ledger is not ready — payment is closed. No Pi moves.',
    paid: (lvl: number) => `Paid — grade ${lvl} is recorded in the server ledger.`,
    unverified: 'The payment went through, but server confirmation is not final yet. Check my grade again shortly.',
    cancelled: 'Payment cancelled.',
    fail: 'The payment was not completed.',
    refresh: 'Refresh my grade',
    buyAria: (lvl: number, p: number) => `Buy mapae grade ${lvl} for ${p} Pi`,
    ownedAria: (lvl: number) => `Mapae grade ${lvl} owned`
  }
} as const;

/** 서버 카탈로그가 비어 있을 때도 금액을 보여 줄 기본값(서버 상수와 같은 값). */
const GRADE_FALLBACK = [
  { id: 'mapae_1', level: 1, price: 1 },
  { id: 'mapae_3', level: 3, price: 3 },
  { id: 'mapae_5', level: 5, price: 5 }
] as const;

interface GradeNotice {
  kind: 'ok' | 'info' | 'error';
  text: string;
}

export default function MapaeGrade({ lang }: { lang: PassLang }) {
  const key: L2 = lang === 'KR' ? 'KR' : 'EN';
  const t = T[key];
  const passSnap = usePass();
  const { openAuthSheet } = usePi();
  const { catalog, paymentsReady, loading, entitlements, buy, refreshEntitlements, refreshCatalog, inPiBrowser, authenticated } =
    usePiPayment('kedheon');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<GradeNotice | null>(null);

  // 로그인/화면 복귀 시 원장을 다시 읽는다(등급이 다른 기기 결제로 올라갔을 수 있다).
  useEffect(() => {
    if (!authenticated) return;
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refreshEntitlements();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [authenticated, refreshEntitlements]);

  /** 내 마패 등급 — 서버 원장 행 중 살아 있는 kedheon.mapae 의 최고 단계 */
  const currentLevel = useMemo(() => {
    let best = 0;
    for (const row of entitlements) {
      if (row.key !== 'kedheon.mapae' || !row.active) continue;
      const lvl = Number(row.level) || 0;
      if (lvl > best) best = lvl;
    }
    return best;
  }, [entitlements]);

  const grades = useMemo(
    () =>
      GRADE_FALLBACK.map(g => {
        const item = catalog.find(c => c.id === g.id);
        return {
          id: g.id,
          level: g.level,
          price: typeof item?.pricePi === 'number' ? item.pricePi : g.price,
          sellable: item ? item.sellable : false,
          blockedReason: item?.blockedReason ?? null
        };
      }),
    [catalog]
  );

  /** 결제를 열지 않는 이유(있으면). 우선순위: Pi Browser → 앱 준비 → 원장 준비 */
  const catalogReady = catalog.length > 0;
  const blockedNote = useMemo(() => {
    if (!inPiBrowser) return t.web;
    if (!catalogReady) return null;
    if (!paymentsReady) return t.notReady;
    if (grades.some(g => g.blockedReason === 'ledger_not_ready')) return t.ledger;
    return null;
  }, [inPiBrowser, catalogReady, paymentsReady, grades, t]);

  const buyGrade = useCallback(
    async (id: string, level: number) => {
      setNotice(null);
      setBusyId(id);
      try {
        const outcome = await buy(id);
        if (outcome.ok) {
          setNotice({ kind: 'ok', text: t.paid(level) });
          await refreshEntitlements();
          return;
        }
        if (outcome.status === 'login_required') {
          setNotice({ kind: 'info', text: t.login });
          return;
        }
        if (outcome.status === 'not_pi_browser') {
          setNotice({ kind: 'info', text: t.web });
          return;
        }
        if (outcome.status === 'cancelled') {
          setNotice({ kind: 'info', text: t.cancelled });
          return;
        }
        if (outcome.status === 'unverified') {
          setNotice({ kind: 'info', text: t.unverified });
          return;
        }
        if (outcome.status === 'not_open') {
          setNotice({ kind: 'info', text: t.notReady });
          return;
        }
        // 서버가 원장 준비 전(503 ledger_not_ready)으로 멈춘 경우 — 돈은 움직이지 않았다.
        const ledgerStop = /ledger|not ready|not_ready/i.test(outcome.message || '');
        setNotice({ kind: 'error', text: ledgerStop ? t.ledger : outcome.message || t.fail });
      } finally {
        setBusyId(null);
      }
    },
    [buy, refreshEntitlements, t]
  );

  const passActive = Boolean(passSnap.pass?.active);
  const passLine = passActive
    ? passT(lang, 'statusActive', { date: formatPassDate(passSnap.pass?.passExpiresAt), d: passSnap.pass?.daysLeft ?? 0 })
    : t.passNone;

  return (
    <div className="flex flex-col text-left">
      {/* ── 머리 ─────────────────────────────────────────────── */}
      <div className="flex items-baseline justify-between gap-3 border-b border-[#e5e8eb] pb-2">
        <div className="min-w-0">
          <p className="t-tag uppercase text-[#6b7684] font-mono leading-none">{t.eyebrow}</p>
          <h4 className="t-card text-[#191f28] mt-1.5 tracking-tight">{t.title}</h4>
        </div>
        <p className="shrink-0 t-tag text-[#4e5968]">
          {t.mine}{' '}
          <span translate="no" className="notranslate font-mono t-card text-[#191f28] font-bold">
            {currentLevel > 0 ? currentLevel : '—'}
          </span>
        </p>
      </div>

      <p className="t-sub text-[#4e5968] mt-2 leading-[1.55]">{t.lead}</p>
      <p className="t-tag text-[#6b7684] mt-1 leading-[1.5]">{t.note}</p>

      {/* ── Pass 상태 — 한 줄(전 등급 1 π) ─────────────────────── */}
      <p className="t-tag text-[#4e5968] mt-2.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
        <span translate="no" className="notranslate text-[#7d4698] leading-none">π</span>
        <span translate="no" className="notranslate">{t.passTitle}</span>
        <span className="text-[#6b7684]" aria-hidden="true">·</span>
        <span translate="no" className="notranslate">{passLine}</span>
        <span className="text-[#6b7684]" aria-hidden="true">·</span>
        <span translate="no" className="notranslate">{passT(lang, 'price', { p: 1 })}</span>
      </p>

      {/* ── 등급 3단 — 1 / 3 / 5 π ─────────────────────────────── */}
      <div className="mt-3 grid grid-cols-3 gap-2" role="group" aria-label={t.title}>
        {grades.map(g => {
          const owned = currentLevel >= g.level;
          // 판매 준비 미완(앱 결제 준비 전·원장 준비 전) — Pi Browser 안에서만 확인하는 값
          const waiting = inPiBrowser && catalogReady && (!paymentsReady || !g.sellable);
          const webClosed = !inPiBrowser;
          const busy = busyId === g.id;
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => void buyGrade(g.id, g.level)}
              disabled={owned || webClosed || waiting || !catalogReady || Boolean(busyId)}
              aria-label={
                owned
                  ? t.ownedAria(g.level)
                  : waiting
                    ? `${t.levelOf(g.level)} — ${t.preparing}`
                    : webClosed
                      ? `${t.levelOf(g.level)} — ${t.web}`
                      : t.buyAria(g.level, g.price)
              }
              className={`flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-md border px-1 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#191f28] focus-visible:ring-offset-1 ${
                owned
                  ? 'border-[#191f28] bg-[#f4f5f7]'
                  : waiting || !catalogReady
                    ? 'border-[#e5e8eb] bg-white opacity-70'
                    : webClosed
                      ? 'border-[#e5e8eb] bg-white'
                      : 'border-[#191f28] bg-white hover:bg-[#191f28] hover:text-white active:scale-[0.99]'
              }`}
            >
              <span translate="no" className="notranslate font-mono t-card leading-none">
                {busy ? '…' : catalogReady ? `${g.price} π` : 'π'}
              </span>
              <span className="t-tag leading-none truncate max-w-full text-[#4e5968]">
                {owned ? t.owned : waiting ? t.preparing : t.levelOf(g.level)}
              </span>
            </button>
          );
        })}
      </div>

      {/* ── 안내 — 결제를 열지 않는 이유 / 결제 결과 ─────────────── */}
      <div aria-live="polite" role="status" className="min-h-[18px] mt-2">
        {notice ? (
          <p
            className={`t-sub border-l-2 pl-2.5 py-0.5 ${
              notice.kind === 'error'
                ? 'text-[#dc2626] border-[#dc2626]'
                : notice.kind === 'ok'
                  ? 'text-[#191f28] border-black'
                  : 'text-[#4e5968] border-[#8b95a1]'
            }`}
          >
            {notice.text}
          </p>
        ) : blockedNote ? (
          <p className="t-sub border-l-2 border-[#8b95a1] pl-2.5 py-0.5 text-[#4e5968]">{blockedNote}</p>
        ) : !authenticated ? (
          <p className="t-sub border-l-2 border-[#8b95a1] pl-2.5 py-0.5 text-[#4e5968]">{t.login}</p>
        ) : null}
      </div>

      {/* 로그인·카탈로그 재조회 — 실패한 상태를 사용자가 스스로 되돌릴 수 있게 */}
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
        {!authenticated && inPiBrowser && (
          <button
            type="button"
            onClick={openAuthSheet}
            className="t-tag min-h-[32px] text-[#191f28] underline underline-offset-2 decoration-[#8b95a1] hover:decoration-[#191f28] transition-colors"
          >
            π KYC
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            void refreshCatalog();
            void refreshEntitlements();
          }}
          disabled={loading}
          className="t-tag min-h-[32px] text-[#6b7684] underline underline-offset-2 decoration-[#e5e8eb] hover:text-[#191f28] transition-colors disabled:opacity-60"
        >
          {t.refresh}
        </button>
      </div>
    </div>
  );
}
