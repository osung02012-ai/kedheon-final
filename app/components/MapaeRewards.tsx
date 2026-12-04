'use client';

import React from 'react';
import { passT, type PassLang } from './pass-i18n';

/**
 * MapaeRewards — PIONEER 탭 3단 '유저 보상 & 범 마패 3종'
 *
 *  · 내 보상 통합 카드: 출석(+50 BEOM · Pass ×1.5) · Genesis/Early/Member 패스 혜택 · BEOM 사용처
 *  · 범 마패 3종: ORIGIN(한지) · HUNTER(먹지) · HONOR(그림자·광채) — 영어 라벨 옆에 쉬운 한글 설명
 *  · 코어팀 규정: '앱 내 활동·기여를 증명하는 디지털 기념 배지(선착순 3,141명)'로만 표기.
 *    현금가·환전·수익 보장·사행성 경품 문구는 쓰지 않는다. alert() 없음 — 안내는 aria-live.
 *
 *  새 문구는 KR/EN 두 벌을 두고, 나머지 언어는 EN으로 폴백한다(패스 등급·혜택은 pass-i18n 10개국어).
 */

type L2 = 'KR' | 'EN';

const T = {
  KR: {
    eyebrow: 'MY REWARDS · 선착순 3,141명',
    title: '내 보상',
    attendance: '출석 +50 BEOM',
    attendanceNote: '하루 1회 · Kedheon.pi Pass 사용자는 ×1.5',
    claim: '출석 받기',
    total: '누적',
    passTitle: 'Kedheon.pi Pass 혜택',
    passNote: '한 번의 패스로 3앱 — 등급별 30일 갱신가',
    tiers: [
      'Genesis 1~3,141 · 첫 달 0 Pi, 이후 0.5 Pi / 30일',
      'Early 3,142~31,415 · 0.7 Pi / 30일',
      'Standard 31,416+ · 1 Pi / 30일 · 배지 표기 MEMBER'
    ],
    benefitTitle: '패스 혜택',
    beomUseTitle: 'BEOM 사용처',
    beomUse: [
      '출석·기여 적립 — 하루 1회 +50, Pass 사용자는 ×1.5',
      'XAEA12 응원 15 BEOM · 연계 앱 활동(피드·팬룸·마켓 목록)',
      '적립 내역은 서버 원장에만 기록 — 화면은 합계를 표시'
    ],
    beomFootnote: 'BEOM은 앱 안 활동을 나타내는 지표입니다. 현금·환전 불가, 재산적 가치 없음.',
    mapaeEyebrow: 'BUM MAPAE · 디지털 기념 배지 3종',
    mapae: [
      { en: 'ORIGIN', ko: '원조 · 첫 시작', mat: '한지', cond: '내 앱(ROOKIE) 신규 가입 + Pi KYC 로그인 + 첫 출석', alt: '한지 바탕에 금테를 두른 범 마패 — ORIGIN 원조' },
      { en: 'HUNTER', ko: '활동 사냥꾼', mat: '먹지', cond: '일반 파이 유저 + Pi KYC 로그인 + 연계 앱 활동 1회', alt: '먹지 바탕의 청록 범 마패 — HUNTER 활동 사냥꾼' },
      { en: 'HONOR', ko: '최고의 영예', mat: '그림자·광채', cond: '기본 활동 + 월남뽕 의자(게임 참여) + 추가 생태계 기여 완수', alt: '그림자와 광채가 번지는 금빛 범 마패 — HONOR 최고의 영예' }
    ],
    ruleTitle: '코어팀 규정',
    ruleBody:
      '마패는 앱 내 활동·기여를 증명하는 디지털 기념 배지입니다(선착순 3,141명). 현금·환전·수익을 보장하지 않으며 사행성 경품이 아닙니다.',
    limit: '선착순 3,141명'
  },
  EN: {
    eyebrow: 'MY REWARDS · first 3,141',
    title: 'My rewards',
    attendance: 'Attendance +50 BEOM',
    attendanceNote: 'Once a day · ×1.5 with Kedheon.pi Pass',
    claim: 'Claim attendance',
    total: 'Total',
    passTitle: 'Kedheon.pi Pass benefits',
    passNote: 'One pass, three apps — 30-day renewal price by tier',
    tiers: [
      'Genesis 1–3,141 · first month 0 Pi, then 0.5 Pi / 30 days',
      'Early 3,142–31,415 · 0.7 Pi / 30 days',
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
    mapaeEyebrow: 'BUM MAPAE · three digital commemorative badges',
    mapae: [
      { en: 'ORIGIN', ko: 'The first start', mat: 'Hanji paper', cond: 'New sign-up through ROOKIE + Pi KYC login + first attendance', alt: 'Beom mapae in a gold frame on hanji paper — ORIGIN' },
      { en: 'HUNTER', ko: 'Activity hunter', mat: 'Ink paper', cond: 'General Pi user + Pi KYC login + one linked-app activity', alt: 'Jade-green beom mapae on ink paper — HUNTER' },
      { en: 'HONOR', ko: 'Highest honor', mat: 'Shadow & glow', cond: 'Base activity + Wolnambbong chair (game play) + further ecosystem contribution', alt: 'Golden beom mapae with shadow and glow — HONOR' }
    ],
    ruleTitle: 'Core team rules',
    ruleBody:
      'Mapae are digital commemorative badges proving in-app activity and contribution (first 3,141). They carry no cash value, cannot be exchanged, guarantee no returns, and are not a prize draw.',
    limit: 'first 3,141'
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
  claimLabel
}: {
  lang: PassLang;
  beomTotal: number;
  authenticated: boolean;
  claiming: boolean;
  notice: RewardNotice | null;
  onClaim: () => void;
  /** 실행 권한 게이트 문구가 언어별로 필요해 페이지에서 넘긴다. */
  claimLabel: string;
}) {
  const key: L2 = lang === 'KR' ? 'KR' : 'EN';
  const t = T[key];
  const tier = (k: Parameters<typeof passT>[1]) => passT(lang, k);

  const noticeColor =
    notice?.kind === 'ok'
      ? 'text-[#0f766e] border-[#0f766e]/30 bg-[#0f766e]/5'
      : notice?.kind === 'error'
        ? 'text-[#b91c1c] border-[#b91c1c]/30 bg-[#b91c1c]/5'
        : 'text-neutral-700 border-neutral-200 bg-neutral-50';

  return (
    <div className="flex flex-col gap-3">
      {/* ── 내 보상 통합 카드 ─────────────────────────────── */}
      <section
        aria-labelledby="rewards-title"
        className="bg-white rounded-2xl border border-[#E5E7EB] shadow-[var(--card-shadow)] p-4 md:p-5 text-left"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="t-tag uppercase text-[#dc2626] font-mono leading-none">{t.eyebrow}</p>
            <h3 id="rewards-title" className="t-card text-black mt-1.5">
              {t.title}
            </h3>
          </div>
          <span className="shrink-0 t-tag border border-[#dc2626]/40 text-[#dc2626] rounded-full px-2 py-0.5">
            {t.limit}
          </span>
        </div>

        {/* 출석 +50 BEOM */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5">
          <div className="min-w-0">
            <p className="t-card text-black leading-snug">{t.attendance}</p>
            <p className="t-sub text-neutral-500 mt-0.5">{t.attendanceNote}</p>
            <p className="t-tag text-neutral-400 mt-1">
              {t.total}{' '}
              <span translate="no" className="notranslate font-mono text-black">
                {Math.floor(beomTotal).toLocaleString()} BEOM
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClaim}
            disabled={claiming}
            className="shrink-0 bg-[#dc2626] text-white px-3.5 py-2 rounded-lg t-btn hover:bg-black transition-all active:scale-95 disabled:opacity-60"
          >
            {claimLabel}
            {!authenticated && ' 🔒'}
          </button>
        </div>

        {/* 실행 결과 안내 — alert() 대신 화면 안 문장 */}
        <div aria-live="polite" role="status" className="min-h-[18px] mt-1.5">
          {notice && (
            <p className={`t-sub rounded-lg border px-2.5 py-1.5 ${noticeColor}`}>{notice.text}</p>
          )}
        </div>

        {/* 패스 등급 · 혜택 */}
        <div className="mt-2">
          <p className="t-tag uppercase text-neutral-400">{t.passTitle}</p>
          <p className="t-sub text-neutral-500 mt-0.5 mb-2">{t.passNote}</p>
          <ul className="flex flex-col gap-1">
            {t.tiers.map(row => (
              <li key={row} className="t-sub text-neutral-800 border-b border-neutral-100 pb-1 leading-snug">
                <span translate="no" className="notranslate">{row}</span>
              </li>
            ))}
          </ul>
          <p className="t-tag uppercase text-neutral-400 mt-2.5">{t.benefitTitle}</p>
          <ul className="mt-1 flex flex-col gap-0.5">
            {[tier('benefitKedheon'), tier('benefitFact'), tier('benefitHangang')].map(row => (
              <li key={row} className="t-sub text-neutral-600 leading-snug">
                <span translate="no" className="notranslate">{row}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* BEOM 사용처 */}
        <div className="mt-3 rounded-xl border border-neutral-200 p-3">
          <p className="t-tag uppercase text-neutral-500">{t.beomUseTitle}</p>
          <ul className="mt-1 flex flex-col gap-1">
            {t.beomUse.map(row => (
              <li key={row} className="t-sub text-neutral-700 leading-snug flex gap-1.5">
                <span className="text-[#dc2626] shrink-0" aria-hidden="true">·</span>
                <span><span translate="no" className="notranslate">{row}</span></span>
              </li>
            ))}
          </ul>
          <p className="t-tag text-neutral-400 mt-2">{t.beomFootnote}</p>
        </div>
      </section>

      {/* ── 범 마패 3종 ─────────────────────────────────── */}
      <div>
        <p className="t-tag uppercase text-neutral-400 mb-2">{t.mapaeEyebrow}</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {t.mapae.map((m, i) => (
            <article
              key={m.en}
              className="bg-white rounded-2xl border border-[#E5E7EB] shadow-[var(--card-shadow)] overflow-hidden flex flex-col"
            >
              <img
                src={['/images/mapae-origin.jpg', '/images/mapae-hunter.jpg', '/images/mapae-honor.jpg'][i]}
                alt={m.alt}
                width={720}
                height={1049}
                loading="lazy"
                decoding="async"
                className="w-full h-auto block"
              />
              <div className="p-3 text-left flex flex-col gap-0.5">
                <p translate="no" className="notranslate t-tag font-mono text-[#dc2626] leading-none">
                  {m.en} · {m.mat}
                </p>
                <h3 className="t-card text-black leading-snug">{m.ko}</h3>
                <p className="t-sub text-neutral-500 leading-snug mt-0.5">{m.cond}</p>
              </div>
            </article>
          ))}
        </div>
      </div>

      {/* ── 코어팀 규정 ─────────────────────────────────── */}
      <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-3 text-left">
        <p className="t-tag uppercase text-neutral-500">{t.ruleTitle}</p>
        <p className="t-sub text-neutral-700 mt-1 leading-relaxed">{t.ruleBody}</p>
      </div>
    </div>
  );
}
