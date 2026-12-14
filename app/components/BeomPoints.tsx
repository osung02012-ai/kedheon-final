'use client';

import React from 'react';
import Link from 'next/link';

/**
 * BEOM 포인트 고지·규칙 — 2026-12-15 「BEOM 포인트 체계 확정」 공통 블록
 *
 *  ▸ BeomValueNote — **잔액 표시 바로 옆/아래**에 붙는 한 줄 고지.
 *     심사 안전의 핵심: BEOM이 돈이 아니라는 사실을 잔액을 본 자리에서 바로 읽게 한다.
 *     (문장은 요청 원문 그대로 — 임의로 줄이지 않는다.)
 *
 *  ▸ BeomRules — 접이식(`<details>`) 규칙 안내. 화면을 늘리지 않으면서
 *     통합 범위 · 유효기간 · 소멸 조건 · 적립 규칙 · 사용처를 한 곳에 모은다.
 *     3대 앱(Kedheon · FactFilter · Hangang)은 서버 원장 /api/beom 하나로 통합,
 *     Civil 은 시범 운영(정식 원장 연동 시 같은 원장으로 통합)으로 문장을 나눈다.
 *
 *  · 숫자는 서버 원장의 ACTIONS 표(app/api/beom/route.ts)와 어긋나면 안 된다.
 *    적립액·상한을 바꾸면 이 파일과 ACTIONS 를 함께 고친다.
 *  · 디자인은 무박스 모노크롬(먹색 #191f28 · 쿨그레이 · 1px 선). 빨강은 쓰지 않는다.
 */

type Lang = 'KR' | 'EN';
type BeomApp = 'kedheon' | 'factfilter' | 'hangang' | 'civil' | 'other';

const NOTE: Record<Lang, string> = {
  KR: 'BEOM은 생태계 내 활동 기여도를 나타내는 비금전적 포인트로, 현금 교환·출금·토큰 전환이 보장되지 않습니다.',
  EN: 'BEOM is a non-monetary point that shows your contribution inside the ecosystem. Cash exchange, withdrawal and token conversion are not guaranteed.'
};

const T = {
  KR: {
    toggle: 'BEOM 적립 규칙 · 유효기간 · 사용처',
    ledger: '통합 원장',
    ledgerBody:
      'Kedheon · FactFilter · Hangang 3개 앱의 BEOM 잔액과 등급은 서버 원장(/api/beom) 하나로 100% 연동됩니다 — 어느 앱에서 적립해도 같은 잔액입니다.',
    ledgerCivil:
      'Civil은 시범 운영 단계입니다. 정식 원장 연동 전까지 Civil 화면의 활동으로는 BEOM이 적립되지 않고 잔액도 표시되지 않으며, 연동되면 3대 앱과 같은 원장으로 통합됩니다.',
    validity: '유효기간',
    validityBody: '없음 — 서비스가 이어지는 동안 BEOM은 소멸하지 않습니다.',
    expiry: '소멸 조건',
    expiryBody: '회원 자진 탈퇴 시, 또는 비정상·어뷰징 부정 적립이 적발될 때만 회수·소멸됩니다.',
    earn: '적립',
    earnItems: [
      '출석 — 1일 1회 +50 BEOM (Kedheon.pi Pass 보유 시 ×1.5 → +75)',
      '팩트필터 읽기 — 검증 사례 1건 열람 +1 BEOM (1일 최대 10 BEOM)',
      '의견·건의 — 등록 시 +10 BEOM (1일 최대 1회 · 3대 앱 합산)',
      '그 밖의 참여 — 제보 +10 · 증거 봉인 +5 · 검증 +2 · 좋아요 +1 · 예약·문의 +2~5 (항목별 1일 상한)'
    ],
    passLine: 'Kedheon.pi Pass 보유자는 모든 기본 적립에 1.5배(×1.5) 혜택이 적용됩니다.',
    use: '사용처',
    useItems: [
      '마패 등급 승급 — ORIGIN · HUNTER · HONOR · PLATINUM (선착순 정원)',
      '한정 배지 획득',
      '향후 생태계 기능 우대'
    ],
    legal: 'BEOM은 투자·수익을 위한 수단이 아닙니다. 적립량·상한·사용처는 운영에 따라 바뀔 수 있습니다.',
    more: 'Kedheon 메인에서 마패·사용처 보기'
  },
  EN: {
    toggle: 'How BEOM is earned · validity · where it is used',
    ledger: 'One ledger',
    ledgerBody:
      'BEOM balances and tiers are fully linked across Kedheon, FactFilter and Hangang through a single server ledger (/api/beom) — earning in one app shows the same balance in all three.',
    ledgerCivil:
      'Civil is in pilot. Until the formal ledger is connected, activity in Civil earns no BEOM and shows no balance; once connected it joins the same ledger as the three apps.',
    validity: 'Validity',
    validityBody: 'None — BEOM does not expire while the service continues.',
    expiry: 'When it ends',
    expiryBody: 'Only when you close your account yourself, or when abnormal or abusive earning is confirmed and the points are recovered.',
    earn: 'Earning',
    earnItems: [
      'Attendance — once a day, +50 BEOM (×1.5 → +75 with Kedheon.pi Pass)',
      'Reading a FactFilter check — +1 BEOM per case opened (up to 10 a day)',
      'Opinions & suggestions — +10 BEOM when submitted (once a day, combined across the three apps)',
      'Other participation — report +10 · evidence seal +5 · verification +2 · like +1 · booking and inquiry +2–5 (daily cap per action)'
    ],
    passLine: 'Kedheon.pi Pass holders get ×1.5 on every base award.',
    use: 'Where it is used',
    useItems: [
      'Mapae tier progress — ORIGIN · HUNTER · HONOR · PLATINUM (limited first-come quotas)',
      'Limited badges',
      'Priority in future ecosystem features'
    ],
    legal: 'BEOM is not a means of investment or return. Award amounts, caps and uses may change with operations.',
    more: 'See mapae and uses on the Kedheon home'
  }
} as const;

/** 잔액 바로 옆/아래 한 줄 고지 — 문장은 확정 원문 그대로. */
export function BeomValueNote({ lang = 'KR', className = '' }: { lang?: Lang; className?: string }) {
  return (
    <p className={`t-tag text-[#6b7684] leading-[1.55] break-keep ${className}`}>{NOTE[lang]}</p>
  );
}

/** 접이식 규칙 안내 — 통합 · 유효기간 · 소멸 · 적립 · 사용처. */
export function BeomRules({
  lang = 'KR',
  app = 'kedheon',
  className = '',
  showHomeLink = false
}: {
  lang?: Lang;
  /** 어느 앱의 안내인가 — Civil 만 '시범 운영' 문장을 쓴다 */
  app?: BeomApp;
  className?: string;
  /** Kedheon 메인(마패·사용처)으로 보내는 링크를 붙일지 */
  showHomeLink?: boolean;
}) {
  const t = T[lang];
  const civil = app === 'civil';

  const rows: { label: string; body: React.ReactNode }[] = [
    {
      label: t.ledger,
      body: civil ? t.ledgerCivil : t.ledgerBody
    },
    { label: t.validity, body: t.validityBody },
    { label: t.expiry, body: t.expiryBody }
  ];

  return (
    <details className={`group border-t border-[#e5e8eb] ${className}`}>
      <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden py-2 flex items-center justify-between gap-2 t-tag font-semibold text-[#191f28]">
        <span className="min-w-0 break-keep">{t.toggle}</span>
        <span aria-hidden className="shrink-0 text-[#6b7684]">
          <span className="group-open:hidden">▾</span>
          <span className="hidden group-open:inline">▴</span>
        </span>
      </summary>

      <div className="pb-1 text-left space-y-2">
        <dl className="space-y-1.5">
          {rows.map(r => (
            <div key={r.label}>
              <dt className="t-tag font-bold text-[#191f28]">{r.label}</dt>
              <dd className="t-sub text-[#4e5968] leading-[1.6] break-keep mt-0.5">{r.body}</dd>
            </div>
          ))}

          <div>
            <dt className="t-tag font-bold text-[#191f28]">{t.earn}</dt>
            <dd className="mt-0.5">
              <ul className="space-y-0.5">
                {t.earnItems.map(item => (
                  <li key={item} className="t-sub text-[#4e5968] leading-[1.6] break-keep">
                    · {item}
                  </li>
                ))}
              </ul>
              <p className="t-sub text-[#4e5968] leading-[1.6] break-keep mt-1">{t.passLine}</p>
            </dd>
          </div>

          <div>
            <dt className="t-tag font-bold text-[#191f28]">{t.use}</dt>
            <dd className="mt-0.5">
              <ul className="space-y-0.5">
                {t.useItems.map(item => (
                  <li key={item} className="t-sub text-[#4e5968] leading-[1.6] break-keep">
                    · {item}
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        </dl>

        <p className="t-sub text-[#6b7684] leading-[1.6] break-keep border-l-2 border-[#d1d6db] pl-2">
          {t.legal}
        </p>

        {showHomeLink && (
          <Link
            href="/"
            className="inline-flex min-h-[24px] items-center gap-1 t-tag font-semibold text-[#191f28] hover:text-[#4e5968] transition-colors"
          >
            {t.more} <span aria-hidden>→</span>
          </Link>
        )}
      </div>
    </details>
  );
}
