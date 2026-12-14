'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { passT, type PassLang } from './pass-i18n';

/**
 * MapaeRewards — PIONEER 탭 3단 '유저 보상 & 범 마패 4종'
 *
 *  · 내 보상 통합 카드: 출석(+50 BEOM · Pass ×1.5)은 항상 보이게 두고,
 *    패스 등급·혜택·BEOM 사용처는 <details> 접이식(기본 접힘)으로 내려 섹션이 늘어지지 않게 한다.
 *  · 범 마패 4종: 모바일 390px에서는 2×2(2열), 640px 이상에서는 4열로 깨지지 않는 컴팩트 카드(aspect-[720/1049]).
 *    긴 획득 조건은 카드에서 빼고, 카드를 누르면 뜨는 확대 모달(라이트박스)에서 보여준다.
 *  · 4단계 위계(선착순 정원): ORIGIN 3,141 · HUNTER 3,141 · HONOR 1,000 · PLATINUM 314.
 *  · 코어팀 규정: '앱 내 활동·기여를 증명하는 디지털 기념 배지(단계별 선착순)'로만 표기.
 *    현금가·환전·수익 보장·사행성 경품 문구는 쓰지 않는다. alert() 없음 — 안내는 aria-live.
 *
 *  새 문구는 KR/EN 두 벌을 두고, 나머지 언어는 EN으로 폴백한다(패스 등급·혜택은 pass-i18n 10개국어).
 */

type L2 = 'KR' | 'EN';

const MAPAE_IMAGES = [
  '/images/mapae-origin.jpg',
  '/images/mapae-hunter.jpg',
  '/images/mapae-honor.jpg',
  '/images/mapae-platinum.jpg'
];

const T = {
  KR: {
    eyebrow: 'MY CONTRIBUTION',
    title: '내 기여',
    attendance: '출석 +50 BEOM',
    attendanceNote: '하루 1회 · Kedheon.pi Pass 사용자는 ×1.5',
    claim: '출석 받기',
    total: '누적',
    passTitle: 'Kedheon.pi Pass 혜택',
    passNote: '한 번의 패스로 3앱 — 30일 1 π(전 등급 동일)',
    tiers: [
      'Genesis 1~3,141 · 첫 달 0 Pi, 이후 1 Pi / 30일',
      'Early 3,142~31,415 · 1 Pi / 30일',
      'Standard 31,416+ · 1 Pi / 30일 · 배지 표기 MEMBER'
    ],
    benefitTitle: '패스 혜택',
    beomUseTitle: 'BEOM 사용처',
    beomUse: [
      '출석·기여 적립 — 하루 1회 +50, Pass 사용자는 ×1.5',
      'XAEA12 응원 15 BEOM · 연계 앱 활동(피드·팬룸·마켓 등록)',
      '적립 내역은 서버 원장에만 기록 — 화면은 합계를 표시'
    ],
    beomFootnote: 'BEOM은 앱 안 활동을 나타내는 지표입니다. 현금·환전 불가, 재산적 가치 없음.',
    moreToggle: '패스 등급 · BEOM 사용처 자세히 보기',
    mapaeEyebrow: 'BEOM MAPAE · 디지털 기념 배지 4종',
    mapae: [
      { en: 'ORIGIN', ko: '원조 · 첫 시작', short: '원조', mat: '한지', quota: '3,141', cond: '입문 — 내 앱(ROOKIE) 신규 가입 + Pi KYC 로그인 + 첫 출석', alt: '한지 바탕에 금테를 두른 범 마패 — ORIGIN 원조' },
      { en: 'HUNTER', ko: '활동 사냥꾼', short: '사냥꾼', mat: '먹지', quota: '3,141', cond: '중급 — Pi KYC 로그인 + 연계 앱 3곳 이상 활동', alt: '먹지 바탕의 청록 범 마패 — HUNTER 활동 사냥꾼' },
      { en: 'HONOR', ko: '최고의 영예', short: '최고 영예', mat: '금빛', quota: '1,000', cond: '숙련 — 월남뽕 참여 + 실결제 또는 팩트체크 제보 등 생태계 기여 완수', alt: '금빛으로 빛나는 범 마패 — HONOR 최고의 영예' },
      { en: 'PLATINUM', ko: '최상위 수호자', short: '수호자', mat: '백금', quota: '314', cond: '최상위 — 연계 앱 전종 활동 + 장기 누적 기여 + 핵심 커뮤니티 수호자', alt: '백금빛 범 마패 — PLATINUM 최상위 수호자' }
    ],
    quotaShort: (q: string) => `선착순 ${q}`,
    quotaText: (q: string) => `선착순 ${q}명 · 정원 마감 시 종료`,
    zoomHint: '눌러서 확대',
    zoomEyebrow: 'BEOM MAPAE · 확대 보기',
    zoomCondTitle: '획득 조건',
    zoomClose: '확대 보기 닫기',
    zoomPrev: '이전 마패',
    zoomNext: '다음 마패',
    zoomCount: (i: number) => `${i + 1} / 4`,
    ruleTitle: '코어팀 규정',
    ruleBody:
      '마패는 앱 내 활동·기여를 증명하는 디지털 기념 배지입니다. 단계별 선착순 정원은 ORIGIN 3,141 · HUNTER 3,141 · HONOR 1,000 · PLATINUM 314명이며, 현금·환전·수익을 보장하지 않고 사행성 경품이 아닙니다.',
    limit: '4단계 · 선착순'
  },
  EN: {
    eyebrow: 'MY CONTRIBUTION',
    title: 'My contribution',
    attendance: 'Attendance +50 BEOM',
    attendanceNote: 'Once a day · ×1.5 with Kedheon.pi Pass',
    claim: 'Claim attendance',
    total: 'Total',
    passTitle: 'Kedheon.pi Pass benefits',
    passNote: 'One pass, three apps — 1 π per 30 days (same for every tier)',
    tiers: [
      'Genesis 1–3,141 · first month 0 Pi, then 1 Pi / 30 days',
      'Early 3,142–31,415 · 1 Pi / 30 days',
      'Standard 31,416+ · 1 Pi / 30 days · badge shows MEMBER'
    ],
    benefitTitle: 'Pass benefits',
    beomUseTitle: 'Where BEOM is used',
    beomUse: [
      'Attendance & contributions — +50 a day, ×1.5 with Pass',
      'XAEA12 cheering 15 BEOM · linked-app activity (feed, fan room, marketplace listing)',
      'Entries are kept only in the server ledger — the screen shows the total'
    ],
    beomFootnote: 'BEOM is an indicator of activity inside the apps. Not cash, not exchangeable, no property value.',
    moreToggle: 'Pass tiers · where BEOM is used',
    mapaeEyebrow: 'BEOM MAPAE · four digital commemorative badges',
    mapae: [
      { en: 'ORIGIN', ko: 'The first start', short: 'Origin', mat: 'Hanji paper', quota: '3,141', cond: 'Entry — new sign-up through ROOKIE + Pi KYC login + first attendance', alt: 'Beom mapae in a gold frame on hanji paper — ORIGIN' },
      { en: 'HUNTER', ko: 'Activity hunter', short: 'Hunter', mat: 'Ink paper', quota: '3,141', cond: 'Intermediate — Pi KYC login + activity in three or more linked apps', alt: 'Jade-green beom mapae on ink paper — HUNTER' },
      { en: 'HONOR', ko: 'Highest honor', short: 'Honor', mat: 'Gold', quota: '1,000', cond: 'Veteran — a round of Wolnambbong + a real payment or a FactFilter report and other ecosystem contribution', alt: 'Gold beom mapae — HONOR' },
      { en: 'PLATINUM', ko: 'Supreme guardian', short: 'Guardian', mat: 'Platinum', quota: '314', cond: 'Top tier — activity in every linked app + long-term accumulated contribution + core community guardian', alt: 'Platinum beom mapae — PLATINUM supreme guardian' }
    ],
    quotaShort: (q: string) => `first ${q}`,
    quotaText: (q: string) => `First ${q} · closes when the quota is filled`,
    zoomHint: 'Tap to enlarge',
    zoomEyebrow: 'BEOM MAPAE · enlarged view',
    zoomCondTitle: 'How to earn',
    zoomClose: 'Close enlarged view',
    zoomPrev: 'Previous mapae',
    zoomNext: 'Next mapae',
    zoomCount: (i: number) => `${i + 1} / 4`,
    ruleTitle: 'Core team rules',
    ruleBody:
      'Mapae are digital commemorative badges proving in-app activity and contribution. Each tier has its own first-come quota — ORIGIN 3,141 · HUNTER 3,141 · HONOR 1,000 · PLATINUM 314. They carry no cash value, cannot be exchanged, guarantee no returns, and are not a prize draw.',
    limit: '4 tiers · first come'
  }
} as const;

export interface RewardNotice {
  kind: 'ok' | 'error' | 'info';
  text: string;
}

export default function MapaeRewards({
  lang,
  beomTotal,
  authenticated,
  claiming,
  notice,
  onClaim,
  claimLabel,
  children
}: {
  lang: PassLang;
  beomTotal: number;
  authenticated: boolean;
  claiming: boolean;
  notice: RewardNotice | null;
  onClaim: () => void;
  /** 실행 권한 게이트 문구가 언어별로 필요해 페이지에서 넘긴다. */
  claimLabel: string;
  /** '내 보상' 아래에 들어갈 추가 블록(마패 등급 구매 등) — 4종 배지 그리드 앞 */
  children?: React.ReactNode;
}) {
  const key: L2 = lang === 'KR' ? 'KR' : 'EN';
  const t = T[key];
  const tier = (k: Parameters<typeof passT>[1]) => passT(lang, k);

  /** 확대 모달 — null 이면 닫힘, 숫자면 그 인덱스의 마패를 크게 본다. */
  const [zoom, setZoom] = useState<number | null>(null);
  const zoomRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);

  const closeZoom = useCallback(() => {
    setZoom(null);
    // 포커스는 눌렀던 썸네일로 돌려준다(키보드·스크린리더 사용자).
    window.setTimeout(() => openerRef.current?.focus({ preventScroll: true }), 0);
  }, []);

  const stepZoom = useCallback((dir: 1 | -1) => {
    setZoom(cur => (cur === null ? cur : (cur + dir + t.mapae.length) % t.mapae.length));
  }, [t.mapae.length]);

  // 열려 있을 때만: Esc 닫기 · ←/→ 순환 · 배경 스크롤 잠금
  useEffect(() => {
    if (zoom === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeZoom();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepZoom(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepZoom(1);
      }
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [zoom, closeZoom, stepZoom]);

  // 열릴 때 포커스를 모달로 보낸다(모달 안에서 키보드 이동이 시작되도록).
  useEffect(() => {
    if (zoom === null) return;
    const timer = window.setTimeout(() => closeRef.current?.focus({ preventScroll: true }), 30);
    return () => window.clearTimeout(timer);
  }, [zoom]);

  const openZoom = useCallback((i: number, el: HTMLButtonElement) => {
    openerRef.current = el;
    setZoom(i);
  }, []);

  const active = zoom === null ? null : t.mapae[zoom];

  return (
    <div className="flex flex-col text-left">
      {/* ── 내 보상 — 겉박스 없음(케데헌 기준 1호) ───────────────── */}
      <section aria-labelledby="rewards-title">
        <div className="flex items-baseline justify-between gap-3 border-b border-[#e5e8eb] pb-2">
          <div className="min-w-0">
            <p className="t-tag uppercase text-[#6b7684] font-mono leading-none">{t.eyebrow}</p>
            <h3 id="rewards-title" className="t-card text-[#191f28] mt-1.5 tracking-tight">
              {t.title}
            </h3>
          </div>
          <span className="shrink-0 t-tag text-[#6b7684] font-mono">{t.limit}</span>
        </div>

        {/* 출석 +50 BEOM — 핵심 수치와 주요 액션 버튼만 남긴다 */}
        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="t-card text-[#191f28] leading-snug">{t.attendance}</p>
            <p className="t-sub text-[#4e5968] mt-1 leading-[1.55]">{t.attendanceNote}</p>
            <p className="t-tag text-[#6b7684] mt-1.5">
              {t.total}{' '}
              <span translate="no" className="notranslate font-mono t-card text-[#191f28] font-bold">
                {Math.floor(beomTotal).toLocaleString()} BEOM
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClaim}
            disabled={claiming}
            className="shrink-0 bg-[#191f28] text-white px-4 py-2.5 rounded-md t-btn font-semibold hover:bg-[#2b3340] transition-colors active:scale-[0.99] disabled:opacity-60"
          >
            {claimLabel}
            {!authenticated && ' 🔒'}
          </button>
        </div>

        {/* 실행 결과 안내 — alert() 대신 화면 안 문장(왼쪽 2px 선) */}
        <div aria-live="polite" role="status" className="min-h-[18px] mt-2">
          {notice && (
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
          )}
        </div>

        {/* 패스 등급 · 혜택 · BEOM 사용처 — 기본 접힘(한 화면 유지) */}
        <details className="group mt-1 border-t border-[#e5e8eb]">
          <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 py-2 t-sub text-[#4e5968] hover:text-[#191f28] [&::-webkit-details-marker]:hidden">
            <span className="min-w-0">{t.moreToggle}</span>
            <span
              aria-hidden="true"
              className="shrink-0 text-[#6b7684] transition-transform duration-200 group-open:rotate-180"
            >
              ▾
            </span>
          </summary>

          <div className="pb-1">
            {/* 패스 등급 · 혜택 */}
            <div>
              <p className="t-tag uppercase text-[#6b7684]">{t.passTitle}</p>
              <p className="t-sub text-[#6b7684] mt-1 mb-2 leading-[1.55]">{t.passNote}</p>
              <ul className="flex flex-col divide-y divide-[#e5e8eb] border-t border-[#e5e8eb]">
                {t.tiers.map(row => (
                  <li key={row} className="t-sub text-[#4e5968] py-1.5 leading-snug">
                    <span translate="no" className="notranslate">{row}</span>
                  </li>
                ))}
              </ul>
              <p className="t-tag uppercase text-[#6b7684] mt-3">{t.benefitTitle}</p>
              <ul className="mt-1 flex flex-col gap-0.5">
                {[tier('benefitKedheon'), tier('benefitFact'), tier('benefitHangang')].map(row => (
                  <li key={row} className="t-sub text-[#4e5968] leading-snug">
                    <span translate="no" className="notranslate">{row}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* BEOM 사용처 */}
            <div className="mt-4 border-t border-[#e5e8eb] pt-3">
              <p className="t-tag uppercase text-[#6b7684]">{t.beomUseTitle}</p>
              <ul className="mt-1.5 flex flex-col gap-1">
                {t.beomUse.map(row => (
                  <li key={row} className="t-sub text-[#4e5968] leading-[1.55] flex gap-1.5">
                    <span className="text-[#6b7684] shrink-0" aria-hidden="true">·</span>
                    <span><span translate="no" className="notranslate">{row}</span></span>
                  </li>
                ))}
              </ul>
              <p className="t-tag text-[#6b7684] mt-2 leading-[1.5]">{t.beomFootnote}</p>
            </div>
          </div>
        </details>
      </section>

      {/* ── 내 보상 아래 추가 블록(마패 등급 1 / 3 / 5 π) — 4종 그리드 앞 ───── */}
      {children ? <div className="mt-6 border-t border-[#e5e8eb] pt-4">{children}</div> : null}

      {/* ── 범 마패 4종 — 모바일 2×2, 640px 이상 4열. 박스 없이 그림과 이름만 ───────────── */}
      <div className="mt-7">
        <p className="t-tag uppercase text-[#6b7684] pb-2 border-b border-[#e5e8eb]">{t.mapaeEyebrow}</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3">
          {t.mapae.map((m, i) => (
            <button
              key={m.en}
              type="button"
              onClick={e => openZoom(i, e.currentTarget)}
              aria-label={`${m.en} ${m.short} — ${t.quotaText(m.quota)} — ${t.zoomHint}`}
              aria-haspopup="dialog"
              className="group flex flex-col text-left cursor-pointer transition-transform hover:-translate-y-0.5 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#191f28] focus-visible:ring-offset-2"
            >
              <img
                src={MAPAE_IMAGES[i]}
                alt={m.alt}
                width={720}
                height={1049}
                loading="lazy"
                decoding="async"
                className="w-full aspect-[720/1049] object-cover block border border-[#e5e8eb]"
              />
              <div className="pt-1.5 flex flex-col gap-0.5 min-w-0 w-full">
                <p translate="no" className="notranslate t-tag font-mono text-[#4e5968] leading-none truncate">
                  {m.en}
                </p>
                <p className="t-tag text-[#191f28] leading-tight truncate">{m.short}</p>
                <p translate="no" className="notranslate t-tag font-mono text-[#6b7684] leading-none truncate">
                  {t.quotaShort(m.quota)}
                </p>
                <p className="t-tag text-[#6b7684] leading-none truncate">{t.zoomHint}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* ── 코어팀 규정 — 구분선 아래 본문만 ─────────────────── */}
      <div className="mt-6 border-t border-[#e5e8eb] pt-3 text-left">
        <p className="t-tag uppercase text-[#6b7684]">{t.ruleTitle}</p>
        <p className="t-sub text-[#4e5968] mt-1 leading-[1.65]">{t.ruleBody}</p>
      </div>

      {/* ── 마패 확대 모달(라이트박스) ─────────────────────────── */}
      {active && zoom !== null && (
        <div
          className="fixed inset-0 z-[4000] bg-[#191f28]/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          onClick={closeZoom}
        >
          <div
            ref={zoomRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="mapae-zoom-title"
            aria-describedby="mapae-zoom-cond"
            tabIndex={-1}
            onClick={e => e.stopPropagation()}
            className="relative w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl bg-white border border-[#e5e8eb] shadow-2xl text-left focus:outline-none"
          >
            {/* 닫기 */}
            <button
              ref={closeRef}
              type="button"
              onClick={closeZoom}
              aria-label={t.zoomClose}
              className="absolute right-2 top-2 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#191f28]/65 text-white text-[16px] leading-none hover:bg-[#2b3340] transition-colors active:scale-95"
            >
              <span aria-hidden="true">✕</span>
            </button>

            {/* 대형 마패 이미지 + 좌우 순환 */}
            <div className="relative bg-[#191f28]">
              <img
                src={MAPAE_IMAGES[zoom]}
                alt={active.alt}
                width={720}
                height={1049}
                className="block w-full max-h-[58dvh] object-contain"
              />
              <button
                type="button"
                onClick={() => stepZoom(-1)}
                aria-label={t.zoomPrev}
                className="absolute left-1.5 top-1/2 -translate-y-1/2 inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#191f28]/55 text-white text-[22px] leading-none hover:bg-[#2b3340] transition-colors active:scale-95"
              >
                <span aria-hidden="true">‹</span>
              </button>
              <button
                type="button"
                onClick={() => stepZoom(1)}
                aria-label={t.zoomNext}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#191f28]/55 text-white text-[22px] leading-none hover:bg-[#2b3340] transition-colors active:scale-95"
              >
                <span aria-hidden="true">›</span>
              </button>
            </div>

            {/* 설명 */}
            <div className="px-4 py-3.5 sm:px-5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="t-tag uppercase text-[#6b7684] font-mono leading-none">{t.zoomEyebrow}</p>
                  <p translate="no" className="notranslate t-tag font-mono text-[#4e5968] mt-1.5 leading-none">
                    {active.en} · {active.mat}
                  </p>
                  <h3 id="mapae-zoom-title" className="t-section text-[#191f28] mt-1 leading-tight">
                    {active.ko}
                  </h3>
                </div>
                <span translate="no" className="notranslate shrink-0 t-tag font-mono text-[#6b7684] pt-1">
                  {t.zoomCount(zoom)}
                </span>
              </div>

              <div className="mt-3 rounded-xl border border-[#e5e8eb] bg-[#f4f5f7] px-3 py-2.5">
                <p className="t-tag uppercase text-[#6b7684]">{t.zoomCondTitle}</p>
                <p id="mapae-zoom-cond" className="t-sub text-[#4e5968] mt-1 leading-relaxed">
                  {active.cond}
                </p>
                <p translate="no" className="notranslate t-tag font-mono text-[#6b7684] mt-1.5 leading-none">
                  {t.quotaText(active.quota)}
                </p>
              </div>

              {/* 하단 점 인디케이터 — 지금 보고 있는 마패 */}
              <div className="mt-3 flex items-center justify-center gap-1.5" aria-hidden="true">
                {t.mapae.map((m, i) => (
                  <span
                    key={m.en}
                    className={`h-1.5 rounded-full transition-all ${i === zoom ? 'w-5 bg-[#191f28]' : 'w-1.5 bg-[#e5e8eb]'}`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
