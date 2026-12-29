'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { COUNTRIES, COUNTRY_MAP, GLOBAL_COUNTRY, type Country } from '../civil/countries';
import PiBadge from '../components/PiBadge';
import PassBadge from '../components/PassBadge';
import PassStrip from '../components/PassStrip';
import PassSheet from '../components/PassSheet';
import { passLangOf, passT } from '../components/pass-i18n';
import { PaywallHost, usePaywall, type PaywallEntitlement } from '../components/Paywall';
import { usePass } from '../components/passStore';
import PiPayButton from '../components/PiPayButton';
import { usePi } from '../components/PiProvider';
import { usePiPayment } from '../components/usePiPayment';
import type { PayOutcome } from '../lib/piPaymentClient';
import DeepReportPanel from './DeepReportPanel';
import { FACT_ENTITLEMENT, FACT_PRICE_PI, FACT_PRODUCT, newCreditKey, priorityRouteOf, sealRouteOf, SEAL_FREE_DAILY_CAP } from './lib/factPay';
import PiReadOnlyBanner from '../components/PiReadOnlyBanner';
import PiBrowserHintBanner from '../components/PiBrowserHintBanner';
import AppDock from '../components/AppDock';
import LegalLinks from '../components/LegalLinks';
import HackathonNote from '../components/HackathonNote';
import { BeomValueNote, BeomRules } from '../components/BeomPoints';
import AppHeader from '../components/AppHeader';
import AppIdentity from '../components/AppIdentity';
import SectionHead from '../components/SectionHead';
import { appHref } from '../lib/appHref';
import { FACTFILTER_ORIGIN } from './topics';
import { findFromContext } from './fromContext';

/**
 * FACTFILTER — AI 팩트체크 & 언론 책임 원장
 * 디자인 기준: KEDHEON (화이트 #FFFFFF / 블랙 #000000 / 레드 #DC2626)
 *  - 상단 네비게이션·하단 푸터는 app/page.tsx와 동일 규격
 *  - 타이포그래피: H1 text-[24px] md:text-[28px] / H2 text-[18px] md:text-[20px] / H3 text-[13px] md:text-[16px] / 본문 text-[11px] md:text-[13px]
 *  - 국가 축: Civil과 동일한 ISO 3166-1 238개국 검색·선택(GLOBAL 포함) → 국가별 원장 조회·제보 태깅
 */

interface ReportItem {
  id: string;
  /** 서버 원장(fact_reports) 행 id — 심층 리포트를 열 수 있는 제보만 갖는다(시드는 없다). */
  serverId?: number;
  country: string;
  type: string;
  name: string;
  title: string;
  proof: string;
  status: string;
  votes: number;
  typeEn?: string;
  nameEn?: string;
  titleEn?: string;
  proofEn?: string;
  statusEn?: string;
}

interface VerifiedCase {
  country: string;
  title: string;
  titleEn: string;
  status: string;
  statusEn: string;
  note: string;
  noteEn: string;
  badge: string;
  border: string;
}

/** 주요국 빠른 필터 (Civil과 동일 순서) */
const QUICK_CODES = ['KR', 'US', 'JP', 'CN', 'IN', 'BR', 'DE', 'GB', 'FR', 'ID', 'NG', 'MX', 'TR', 'PH', 'VN'];

const countryOf = (code: string): Country =>
  code === 'GLOBAL' ? GLOBAL_COUNTRY : COUNTRY_MAP[code] || { code, flag: '🏳️', ko: code, en: code };

/** 서버(/api/fact/reports)가 돌려주는 제보 — 접수자 uid·π 닉네임은 오지 않는다. */
interface ServerReport {
  id: number;
  ticket: string | null;
  country: string;
  type: string;
  targetName: string;
  targetUrl: string;
  detail: string;
  status: string;
  votes: number;
  createdAt: string | null;
}

const REPORT_TYPE_LABEL: Record<string, { ko: string; en: string }> = {
  channel: { ko: '채널', en: 'Channel' },
  reporter: { ko: '기자', en: 'Reporter' },
  outlet: { ko: '언론사', en: 'Outlet' }
};

/** 서버 제보 → 원장 항목. 접수 직후에는 '검증 대기'로 표시한다(검증 전에 완료로 쓰지 않는다). */
const toLedgerItem = (r: ServerReport): ReportItem => {
  const label = REPORT_TYPE_LABEL[r.type] || REPORT_TYPE_LABEL.reporter;
  const detail = (r.detail || '').trim();
  const title = detail.length > 80 ? `${detail.slice(0, 80)}…` : detail;
  const verified = r.status === 'verified';
  const ticket = r.ticket ? ` (${r.ticket})` : '';
  return {
    id: `ff-${r.id}`,
    serverId: r.id,
    country: r.country || 'GLOBAL',
    type: label.ko,
    typeEn: label.en,
    name: r.targetName,
    nameEn: r.targetName,
    title,
    titleEn: title,
    proof: r.targetUrl,
    proofEn: r.targetUrl,
    status: verified ? `검증 완료 (원장 등재)${ticket}` : `접수 완료 · 검증 대기${ticket}`,
    statusEn: verified ? `Verified (on-ledger)${ticket}` : `Received · pending review${ticket}`,
    votes: Number(r.votes ?? 0) || 0
  };
};

/** SHA-256 → 0x + 64 hex (브라우저 Web Crypto). 실패하면 예외로 끝나고 가짜 값을 만들지 않는다. */
const sha256Hex = async (text: string): Promise<string> => {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hex = Array.from(new Uint8Array(digest))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
  return `0x${hex}`;
};

/** 원장 시드 — 국가(ISO) 태깅. 실제 지목은 전부 OO 가명 처리 */
const SEED_REPORTS: ReportItem[] = [
  {
    id: 'rep-1',
    country: 'KR',
    type: '기자',
    typeEn: 'Reporter',
    name: '김OO 기자 (OO경제)',
    nameEn: 'Reporter Kim (OO Economy)',
    title: 'HACCP 공익신고 내부자 음해성 허위 왜곡 기사',
    titleEn: 'Defamatory fabricated article targeting an HACCP whistleblower',
    proof: '고용노동부 및 권익위 공식 조사 결과와 정반대 날조',
    proofEn: 'Fabricated in direct contradiction to MOEL and ACRC findings',
    status: '검증 완료 (원장 등재)',
    statusEn: 'Verified (on-ledger)',
    votes: 1420
  },
  {
    id: 'rep-2',
    country: 'KR',
    type: '유튜브 채널',
    typeEn: 'YouTube Channel',
    name: '루머OO 채널',
    nameEn: 'Rumor Channel OO',
    title: '조작된 합성 캡처로 기업 갑질 피해자 2차 가해',
    titleEn: 'Doctored screenshots used to re-victimize a workplace abuse victim',
    proof: '원본 녹취록 대조 결과 악의적 편집 판명',
    proofEn: 'Original transcript shows malicious editing',
    status: '검증 완료 (경고 등급: 위험)',
    statusEn: 'Verified (risk level: high)',
    votes: 3890
  },
  {
    id: 'rep-3',
    country: 'KR',
    type: '언론사',
    typeEn: 'Media Outlet',
    name: 'OO일보 산업부',
    nameEn: 'OO Daily Industry Desk',
    title: '임금체불 상습 기업 일방적 홍보 및 기사 거래 의혹',
    titleEn: 'Suspected paid coverage promoting a habitual wage-theft employer',
    proof: '피해자 사실 확인 절차 완전 누락 및 허위 보도',
    proofEn: 'No victim verification; false reporting',
    status: '시민 검증 진행 중 (신뢰도 14%)',
    statusEn: 'Citizen review in progress (trust 14%)',
    votes: 920
  },
  {
    id: 'rep-g1',
    country: 'GLOBAL',
    type: 'AI 합성 채널',
    typeEn: 'AI Synthetic Channel',
    name: 'Global Rumor Network (OO)',
    nameEn: 'Global Rumor Network (OO)',
    title: 'AI 딥페이크로 국가 원수·기업 CEO 사칭 투자 사기 영상 유포',
    titleEn: 'AI deepfakes impersonating heads of state and CEOs to push investment scams',
    proof: '원본 연설 영상 프레임 대조 및 정부·기업 공식 부인 성명 확인',
    proofEn: 'Frame-level comparison with the original speech footage and official denials',
    status: '검증 완료 (원장 등재)',
    statusEn: 'Verified (on-ledger)',
    votes: 6420
  },
  {
    id: 'rep-g2',
    country: 'GLOBAL',
    type: '언론사',
    typeEn: 'Media Outlet',
    name: 'Daily Insight OO (국제부)',
    nameEn: 'Daily Insight OO (World Desk)',
    title: '재난 피해 규모 축소 보도 및 피해자 인터뷰 조작 의혹',
    titleEn: 'Downplayed disaster casualties using fabricated victim interviews',
    proof: '현지 구조당국 공식 집계와 3배 이상 불일치',
    proofEn: 'Contradicts official rescue-authority figures by more than 3x',
    status: '시민 검증 진행 중 (신뢰도 22%)',
    statusEn: 'Citizen review in progress (trust 22%)',
    votes: 2870
  },
  {
    id: 'rep-us1',
    country: 'US',
    type: '채널',
    typeEn: 'Channel',
    name: 'Patriot Stream OO',
    nameEn: 'Patriot Stream OO',
    title: '근거 없는 개표 조작 주장 — 편집된 영상 반복 송출',
    titleEn: 'Repeated baseless vote-tampering claims built on edited clips',
    proof: '주 선거관리위원회 감사 결과 및 원본 영상 대조',
    proofEn: 'State election board audit and comparison with original footage',
    status: '검증 완료 (경고 등급: 위험)',
    statusEn: 'Verified (risk level: high)',
    votes: 5310
  },
  {
    id: 'rep-us2',
    country: 'US',
    type: '기자',
    typeEn: 'Reporter',
    name: 'J. 밀러 기자 (OO 트리뷴)',
    nameEn: 'Reporter J. Miller (OO Tribune)',
    title: '제약사 임상 실패 은폐 보도 대가성 의혹',
    titleEn: 'Suspected paid coverage concealing a failed drug trial',
    proof: '공개된 임상 등록 원문과 기사 내용 정면 배치',
    proofEn: 'Directly contradicts the published trial registry record',
    status: '시민 검증 진행 중 (신뢰도 31%)',
    statusEn: 'Citizen review in progress (trust 31%)',
    votes: 1180
  },
  {
    id: 'rep-jp1',
    country: 'JP',
    type: '주간지',
    typeEn: 'Weekly Magazine',
    name: 'OO주보 편집부',
    nameEn: 'OO Weekly Desk',
    title: '처리수 방류 관련 수치 왜곡 및 전문가 발언 단편 편집',
    titleEn: 'Distorted discharge figures with clipped expert statements',
    proof: 'IAEA 보고서 원문과 인용 부분 대조 결과 왜곡 판명',
    proofEn: 'Quoted passages contradict the IAEA source report',
    status: '검증 완료 (원장 등재)',
    statusEn: 'Verified (on-ledger)',
    votes: 2240
  },
  {
    id: 'rep-gb1',
    country: 'GB',
    type: '언론사',
    typeEn: 'Media Outlet',
    name: 'OO Herald 데스크',
    nameEn: 'OO Herald Desk',
    title: '이민 통계 오독 보도로 여론 왜곡 — 공식 통계와 불일치',
    titleEn: 'Misread immigration statistics that contradict the official figures',
    proof: '국가통계청 원자료와 기사 수치 불일치 확인',
    proofEn: 'Figures disagree with the national statistics office dataset',
    status: '시민 검증 진행 중 (신뢰도 27%)',
    statusEn: 'Citizen review in progress (trust 27%)',
    votes: 1760
  },
  {
    id: 'rep-de1',
    country: 'DE',
    type: '채널',
    typeEn: 'Channel',
    name: 'OO Kanal',
    nameEn: 'OO Kanal',
    title: '기후 정책 보조금 수치 조작 — 연방 회계 원장과 불일치',
    titleEn: 'Fabricated climate-subsidy figures contradicting the federal audit ledger',
    proof: '연방 회계감사원 공개 자료와 기사 수치 대조',
    proofEn: 'Compared against the federal audit office disclosure',
    status: '검증 완료 (원장 등재)',
    statusEn: 'Verified (on-ledger)',
    votes: 980
  }
];

/** 최근 시민 팩트체크 검증 사례 — 국가 태깅 */
const VERIFIED_CASES: VerifiedCase[] = [
  {
    country: 'KR',
    title: '수도권 대형 물류센터 HACCP 위생 위반 묵인 사태',
    titleEn: 'HACCP hygiene violations at a Greater Seoul logistics hub',
    status: '✅ FACT (진실)',
    statusEn: '✅ FACT',
    note: '국민권익위원회 공익신고자 보호 및 행정처분 원장 일치',
    noteEn: 'Matches the ACRC whistleblower and enforcement records',
    badge: 'bg-[#191f28] text-white',
    border: 'border-[#e5e8eb]'
  },
  {
    country: 'KR',
    title: '공장 지붕 태양광 설치 시 건물 소유권 침해 루머',
    titleEn: 'Rumor that rooftop solar voids building ownership',
    status: '허위',
    statusEn: 'FALSE',
    note: '한전 PPA 임대차 계약 구조상 건물 소유권 보장 법적 확인',
    noteEn: 'Ownership is preserved under the PPA lease structure',
    badge: 'bg-[#191f28] text-white',
    border: 'border-[#e5e8eb]'
  },
  {
    country: 'GLOBAL',
    title: '글로벌 주요 거래소 파이 코인 기습 상장 루머',
    titleEn: 'Rumor of a surprise Pi listing on a major exchange',
    status: '가짜뉴스',
    statusEn: 'FAKE',
    note: '공식 코어팀 발표 부재 및 피싱 유도 악성 링크 판명',
    noteEn: 'No core team announcement; a phishing link',
    badge: 'bg-[#191f28] text-white',
    border: 'border-[#e5e8eb]'
  },
  {
    country: 'GLOBAL',
    title: '주요국 중앙은행 디지털화폐(CBDC) 전면 시행 확정 루머',
    titleEn: 'Rumor that major central banks have fully launched CBDCs',
    status: '허위',
    statusEn: 'FALSE',
    note: '각국 중앙은행 공식 발표 부재 — 파일럿 단계와 혼동 유도',
    noteEn: 'No central bank has announced a full launch; pilot stages conflated',
    badge: 'bg-[#191f28] text-white',
    border: 'border-[#e5e8eb]'
  },
  {
    country: 'US',
    title: '대형 유통사 대규모 리콜 은폐 루머',
    titleEn: 'Rumor that a major retailer concealed a mass product recall',
    status: '허위',
    statusEn: 'FALSE',
    note: '규제기관 리콜 공시 원문 대조 — 은폐 정황 없음',
    noteEn: 'Checked against the regulator recall notices; no concealment found',
    badge: 'bg-[#191f28] text-white',
    border: 'border-[#e5e8eb]'
  }
];

interface SummitFact {
  key: string;
  head: string;
  headEn: string;
  fact: string;
  factEn: string;
}

/**
 * Pi Ecosystem Summit Day 3 — Pi Next 해커톤 공식 요강 (2026-11-19 공개 · 2026-11-20 게시)
 *  - 1차 출처: minepi.com/pi-next/ (코어팀 공식 해커톤 페이지)
 *  - 공식 원문만 옮긴다. 추측·전망은 넣지 않는다.
 */
const SUMMIT_FACTS: SummitFact[] = [
  {
    key: '01',
    head: 'Pi Next — 20만 USDT 상금 + 최대 2,000만 Pi 마케팅 지원',
    headEn: 'Pi Next — 200,000 USDT in prizes, up to 20M Pi for marketing',
    fact: '총상금 200,000 USDT는 심사위원상 50,000(1위 25,000·2위 15,000·3위 10,000)와 커뮤니티 참여상 150,000으로 나뉩니다. 커뮤니티 참여상은 최대 2팀에게 실제 사용자 참여·재방문·커뮤니티 확산으로 평가합니다. 별도로 Pi 재단의 App Growth Initiative가 최대 2,000만 Pi를 앱 사용자 유치에 지원합니다.',
    factEn: 'The 200,000 USDT pool splits into 50,000 for Judges’ Pick (25,000 / 15,000 / 10,000) and 150,000 for Community Engagement Awards, given to up to 2 teams judged on real user engagement, retention and community traction. Separately, the Pi Foundation’s App Growth Initiative puts up to 20 million Pi behind user acquisition for qualifying apps.'
  },
  {
    key: '02',
    head: '등록은 Pi 계정으로 — 팀원 전원이 등록해야 심사 대상입니다',
    headEn: 'Register with a Pi account — every team member must sign up',
    fact: 'Pi Browser에서 Developer Web Console을 열고 Hackathon 탭에서 등록합니다. 상금 심사 대상이 되려면 팀원 전원이 각자 등록해야 하고, 앱 제출은 팀원 1명만 합니다. SoloHost 트랙은 Pi Desktop에서 앱을 만들어 SoloHost App ID로 제출합니다. 마감은 2027년 1월 5일 23:59 PST, 한국 시간 2027년 1월 6일 16:59입니다.',
    factEn: 'Register in the Developer Web Console’s Hackathon tab inside Pi Browser. Every team member must register to be eligible, while only one member submits each app. The SoloHost track builds through Pi Desktop and submits a SoloHost App ID. Deadline: Jan 5, 2027 11:59 PM PST (Jan 6, 2027 07:59 UTC).'
  },
  {
    key: '03',
    head: '심사 기준 6가지 — 결국 "메인넷에서 계속 쓰일 앱"인가',
    headEn: 'Six judging criteria — is this an app Mainnet users keep using?',
    fact: '① 메인넷 리스팅 가이드라인 부합 ② Pi 유틸리티와 생태계 요구 부합 ③ 기술 완성도·혁신성 ④ UI/UX·접근성·이용 편의 ⑤ 메인넷에서의 장기 유틸리티 ⑥ 독창성·차별적 사용 사례. 제출물은 3분 이내 공개 데모 영상, 영문 앱 이름·로고·설명·미리보기 이미지, PiNet 연동, 개인정보 처리방침을 갖춰야 합니다.',
    factEn: '① Alignment with the Mainnet listing guidelines ② Pi utility and ecosystem needs ③ technical completeness and innovation ④ UI/UX, accessibility and navigation ⑤ long-term utility on Mainnet ⑥ uniqueness and distinctive use cases. Submissions need a public demo video under 3 minutes, an English name, logo, description and preview images, PiNet integration, and a privacy policy.'
  }
];

const SUMMIT_SOURCES = [
  {
    label: '공식 블로그 · Day 2',
    labelEn: 'Official blog · Day 2',
    url: 'https://minepi.com/blog/pi-ecosystem-summit-2/'
  },
  {
    label: 'Pi Next 공식 요강',
    labelEn: 'Official Pi Next rules',
    url: 'https://minepi.com/pi-next/'
  },
  {
    label: '메인넷 리스팅 요건',
    labelEn: 'Mainnet listing requirements',
    url: 'https://developers.minepi.com/docs/build-first-app/MainnetListing'
  },
  {
    label: '공식 서밋 페이지',
    labelEn: 'Official Summit page',
    url: 'https://minepi.com/ecosystem-summit/'
  }
];

/** 케드헌 5대 축 — 계정(근본) · 투표 · 진실 · 문화 · 기여 중 진실(FactFilter)을 뺀 4개 자리 */
const FLEET_APPS = [
  { name: 'Kedheon', url: 'https://kedheon.com', ko: '계정(근본)', en: 'Account (Root)' },
  { name: 'Civil', url: 'https://civil.kedheon.com', ko: '투표', en: 'Vote' },
  { name: 'Hangang', url: 'https://hangang.kedheon.com', ko: '문화', en: 'Culture' },
  { name: 'XAEA12', url: 'https://xaea12.kedheon.com', ko: '기여', en: 'Contribution' },
  { name: 'Vendor', url: 'https://vendor.kedheon.com', ko: '거래 · 238개국', en: 'Trade · 238 countries' }
];

/** 상단 피처드 — 진짜뉴스 원문 대조(서밋 Day 3 · Pi Next 공식 요강) + Kedheon.pi 연계 앱 링크 */
const SummitFactCheck = ({ ko }: { ko: boolean }) => (
  <section className="border-t border-[#e5e8eb] pt-4 text-left">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="t-tag font-bold uppercase tracking-wide text-[#6b7684]">
        {ko ? '피처드 · 진짜뉴스 원문 대조' : 'Featured · verified from primary sources'}
      </span>
      <span translate="no" className="notranslate t-tag text-[#6b7684] whitespace-nowrap">
        2026.11.20 · Day 3
      </span>
    </div>

    <div className="pt-2">
      <h2 className="t-section text-[#191f28]">
        {ko ? 'Pi Ecosystem Summit Day 3 — Pi Next 해커톤 공식 요강' : 'Pi Ecosystem Summit Day 3 — the Pi Next hackathon (official rules)'}
      </h2>
      <p className="t-sub text-[#4e5968] mt-0.5">
        {ko
          ? '코어팀 공식 해커톤 페이지(11.19) 원문과 1:1로 대조한 요강입니다.'
          : 'Taken line by line from the Core Team’s official hackathon page (Nov 19).'}
      </p>

      <div className="mt-2 space-y-1.5">
        {SUMMIT_FACTS.map(f => (
          <div key={f.key} className="border-t border-[#e5e8eb] pt-1.5">
            <p className="t-card text-[#191f28] flex items-start gap-1.5">
              <span translate="no" className="notranslate font-mono t-tag text-[#6b7684] shrink-0 pt-0.5">{f.key}</span>
              <span className="min-w-0">{ko ? f.head : f.headEn}</span>
            </p>
            <p className="t-sub text-[#191f28] mt-0.5 flex items-start gap-1.5">
              <span className="shrink-0 t-tag text-[#6b7684]">{ko ? '✅ 팩트' : '✅ Fact'}</span>
              <span className="min-w-0">{ko ? f.fact : f.factEn}</span>
            </p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-3">
        <span className="t-tag text-[#6b7684]">{ko ? '공식 출처' : 'Sources'}</span>
        {SUMMIT_SOURCES.map(s => (
          <a
            key={s.url}
            href={s.url}
            target="_blank"
            rel="noopener noreferrer"
            className="tap-target t-tag text-[#4e5968] underline decoration-[#8b95a1]/40 underline-offset-2 hover:text-[#191f28] hover:decoration-[#191f28] transition-colors"
          >
            🔗 {ko ? s.label : s.labelEn}
          </a>
        ))}
      </div>

    </div>
  </section>
);

interface ArchivedFake {
  key: string;
  tag: string;
  tagEn: string;
  verdict: string;
  verdictEn: string;
  head: string;
  headEn: string;
  lede: string;
  ledeEn: string;
  rumor: string;
  rumorEn: string;
  fact: string;
  factEn: string;
  sources: { label: string; labelEn: string; url: string }[];
}

/**
 * 가짜뉴스 박제 아카이브 (2026-11-20 게시분 3건)
 *  01. Fast-Track 지갑 49.7만 개 '대신 열어준다' · 유료 KYC 사칭
 *  02. 코인원 CoOne 'PC앱 50만 원' 사칭 피싱 · 머스크 딥페이크 2배 송금 사기
 *  03. GTA 6 비트코인 보상 루머 · DCTY 편승 토큰
 */
const FAKE_ARCHIVES: ArchivedFake[] = [
  {
    key: '01',
    tag: '지갑·KYC 사칭',
    tagEn: 'Wallet · KYC impersonation',
    verdict: '거짓 — 공식 서비스 아님',
    verdictEn: 'FALSE — not an official service',
    head: '“Fast-Track 지갑 49.7만 개, 돈 내면 대신 열어준다” — 코어팀은 그런 서비스를 운영하지 않습니다',
    headEn: '“497,000 Fast-Track wallets — pay us and we open them for you” — the Core Team runs no such service',
    lede: '가스비가 없어 마이그레이션 잔액을 못 찾는 Fast-Track 지갑 약 49만 7천 개를 미끼로, “대신 클레임해 준다·유료로 KYC를 앞당겨 준다”는 사칭이 돌고 있습니다.',
    ledeEn: 'About 497,000 Fast-Track wallets sit unable to claim their migrated balance because they hold no Pi to cover the gas fee. Offers to “claim it for you” or to “speed up your KYC for a fee” are built on that gap.',
    rumor: '“Fast-Track 지갑 49.7만 개 문제를 대신 해결해 준다 / 돈을 내면 KYC·이전을 앞당겨 준다”',
    rumorEn: '“We fix the 497,000 stuck Fast-Track wallets for you — pay and your KYC and migration are fast-tracked.”',
    fact: '코어팀은 9월 17일 공지에서 해당 지갑의 잔액 클레임을 풀어주는 업데이트를 “1주 안에 배포”한다고 밝혔고, 11월 18일 기준 배포 완료를 공식 확인한 공지는 없습니다. 클레임은 Pi Browser 안 공식 지갑(wallet.pinet.com)에서 본인만 할 수 있고, 코어팀과 공식 지원은 24단어 비밀구절을 절대 묻지 않습니다.',
    factEn: 'In its 17 September post the Core Team said an update to unblock those balances would be deployed “within the next week”; as of 18 November no official post confirmed the deployment. Claiming is done only by the wallet’s own owner in the official wallet inside Pi Browser (wallet.pinet.com), and neither the Core Team nor official support ever asks for your 24-word passphrase.',
    sources: [
      { label: '공식 KYC·마이그레이션 공지', labelEn: 'Official KYC & migration post', url: 'https://minepi.com/blog/kyc-mainnet-migration-9-26/' },
      { label: '배포 확인 경과(11-18 갱신)', labelEn: 'Deployment status (updated Nov 18)', url: 'https://coindcx.com/blog/news/pi-networks-mainnet-launch-date-and-roadmap' }
    ]
  },
  {
    key: '02',
    tag: '거래소 사칭',
    tagEn: 'Exchange impersonation',
    verdict: '사칭 광고 — 공식 앱 아님',
    verdictEn: 'FAKE AD — not an official app',
    head: '“코인원 PC앱 깔면 50만 원” CoOne 사칭 — 국내 거래소는 PC 설치형 앱을 배포하지 않습니다',
    headEn: '“Install the Coinone PC app, get 500,000 won” — the CoOne impostor; Korean exchanges ship no desktop installer',
    lede: '코인원 로고와 색을 도용하고 계정명을 CoOne으로 만든 페이스북 광고가 PC 설치 파일을 유도했습니다. 바로 그 주에 코인원 상담 외주업체 해킹으로 상담 정보가 유출돼 2차 피싱 위험이 커진 상태였습니다.',
    ledeEn: 'A Facebook ad copied Coinone’s logo and colours, renamed the account CoOne and pushed a Windows/Mac installer. The same week, a hack of Coinone’s outsourced customer-service vendor leaked consultation records — raising the risk of follow-up phishing.',
    rumor: '“코인원 데스크톱 앱을 설치하면 최대 50만 원 보너스” + 코인원 공식 도메인처럼 보이는 링크 미리보기',
    rumorEn: '“Install the Coinone desktop app for up to 500,000 won” — plus a link preview showing what looks like Coinone’s real domain.',
    fact: '코인원을 포함한 국내 거래소는 PC 설치형 데스크톱 프로그램을 배포하지 않습니다. 링크 미리보기 도메인은 변조된 것이고, 받은 설치 파일은 브라우저에 저장된 비밀번호·로그인 세션은 물론 지갑 시드 구문과 프라이빗 키까지 빼가는 정보탈취형 악성코드입니다. 같은 수법이 해외에선 머스크 딥페이크 생중계로 “보내면 2배”를 약속해 수십만 명을 모았고, 한 거래소의 AI 방어가 2시간 만에 470만 달러(약 91%)를 막아냈습니다.',
    factEn: 'No Korean exchange, Coinone included, distributes a desktop installer. The domain in the link preview was tampered with, and the file is an infostealer that lifts saved browser passwords and exchange sessions along with wallet seed phrases and private keys. Abroad the same play ran a deepfake Elon Musk livestream promising to double whatever was sent, drawing hundreds of thousands of viewers; one exchange’s AI defence blocked 4.7 million dollars (about 91%) of the attempted transfers within roughly two hours.',
    sources: [
      { label: '내외경제TV(11-19)', labelEn: 'Naeoe Economy TV (Nov 19)', url: 'https://www.nbntv.co.kr/news/articleView.html?idxno=4027668' },
      { label: 'The Block(딥페이크 사기 차단)', labelEn: 'The Block (deepfake scam blocked)', url: 'https://www.theblock.co/news/defi/2026-11-17-coinbase-ai-defense-deepfake-elon-musk-442918' },
      { label: '연합뉴스(코인원 외주 해킹)', labelEn: 'Yonhap (Coinone vendor breach)', url: 'https://www.yna.co.kr/view/AKR20261115020900002' }
    ]
  },
  {
    key: '03',
    tag: '게임 편승 루머',
    tagEn: 'Game hype rumor',
    verdict: '거짓 — 게임 머니는 출금 불가',
    verdictEn: 'FALSE — in-game money cannot be withdrawn',
    head: '“GTA 6 하면 비트코인 준다” — 게임 속 돈은 밖으로 나오지 않습니다',
    headEn: '“GTA 6 pays you in Bitcoin” — in-game money never leaves the game',
    lede: '11월 19일 출시와 함께 DCTY(DacityCoin) 같은 이름의 토큰이 쏟아졌습니다. 게임 속 코인은 가상의 소품이고, 실제 코인과는 아무 관계가 없습니다.',
    ledeEn: 'With the 19 November launch came a flood of tokens named after DCTY (DacityCoin). The coin inside the game is a prop; the tokens have no connection to it.',
    rumor: '“GTA 6 미션 보상으로 진짜 비트코인을 준다 / 게임 속 코인을 지갑으로 출금할 수 있다”',
    rumorEn: '“GTA 6 missions pay real Bitcoin — you can withdraw the in-game coin to your wallet.”',
    fact: '락스타와 테이크투는 암호화폐 기능을 발표한 적이 없고, 게임 속 돈은 락스타 서버에 있는 게임 머니라 출금이 되지 않습니다. 2026년 9월 10일 개정 모드 가이드라인은 모드에서의 암호화폐·NFT 사용과 홍보를 금지합니다. 트레일러에 2초 스친 가상 코인 이름을 딴 솔라나 토큰은 2,900% 급등 뒤 93% 폭락했습니다.',
    factEn: 'Rockstar and Take-Two have never announced crypto features, and in-game money lives on Rockstar’s servers and cannot be withdrawn. Their mod guidelines, revised on 10 September 2026, prohibit using or promoting cryptocurrency and NFTs in mods. A Solana token named after the coin that flashed for two seconds in the trailer surged roughly 2,900% and then fell 93%.',
    sources: [
      { label: 'Crypto Times', labelEn: 'Crypto Times', url: 'https://www.cryptotimes.io/2026/11/17/no-bitcoin-or-crypto-integration-in-gta-6-here-are-rumours-and-truths-ahead-of-game-launch/' },
      { label: 'Altcoin Buzz', labelEn: 'Altcoin Buzz', url: 'https://www.altcoinbuzz.io/gta-6-crypto-rumors-bitcoin-solana-integration' },
      { label: 'BeInCrypto(11-19)', labelEn: 'BeInCrypto (Nov 19)', url: 'https://ru.beincrypto.com/rockstar-spryatala-v-gta-6-memkoin/' }
    ]
  }
];

/**
 * 2026-12-04 — BNPi $BOPI · Coixa(@CoixaFi) · Pi DEX (최상단 · 카페 유입용 상세 카드)
 *  · 카페 3줄 요약글에서는 거래소명을 XX로 가리고, 정답(Coixa·Pi DEX)은 이 카드에서 공개한다.
 *  · 원문 3건(직접 확인): 11-22 독일어 답글(2124551861957255258) · 11-27 독일어 답글(2126378389392990569)
 *    · 12-02 “Can’t wait to see our Tokens on Coixa 🔥🔥”(2128092003548205486).
 *  · 성장 실측: 12-03 BoPi Avenue 오픈(2128374938188853304) = 첫 달 15,000명 · 어드벤트 NFT 1,000개 완판(12-02)
 *    · 오픈 하루 만에 앱 5곳(Coixa·Topup Pi·Global Pi Market·Oh My Competitions·FutureCast).
 *  · 구분: 솔라나 $BOPIS(BTaEpkdQs7ztDYwyno1obinwtEL81JHj5ERCVwuQpump)는 11-16 공식 답변(2122268564413427763)
 *    대로 솔라나 유지·BNPi 전량 보유, 앱 내 BOPI와 별개.
 *  · Coixa = Pi & Stellar DeFi 게이트웨이(자체 보관·마켓·터미널·스왑), 자기 소개에 “Not affiliated with @PiCoreTeam”.
 *  · UI 규칙: 이중부정 금지(‘❌ 루머’ ✗ → ‘루머’), ‘✅ 팩트’ 유지, 결론 우선, 시세·가격 숫자 없음,
 *    미확정은 미확정으로 적는다(상장 날짜·코어팀 승인 없음).
 */
const BOPI_COIXA_CHECK: CheckBlock = {
  slug: 'bnp-bopi-coixa-2026',
  country: 'GLOBAL',
  date: '2026.12.04',
  title: '[팩트체크] BNPi $BOPI · Coixa · Pi DEX — “상장 확정”이 아니라 “코어팀 승인을 기다리는 계획”이다',
  titleEn: '[Fact-Check] BNPi’s $BOPI, Coixa and Pi DEX — a Plan Waiting on the Core Team, Not a Confirmed Listing',
  sub: '결론부터: BNPi(BoPi World)는 첫 달 15,000명 이상의 플레이어를 모았고, 어드벤트 캘린더 NFT 1,000개를 완판했고, BoPi Avenue를 연 다음 날 앱 5곳이 진열됐습니다. 개발자(@SK_devStudios)는 앱 안에서만 쓰이던 포인트(BOPIES)를 정식 토큰($BOPI)으로 바꿔 자산 거래에 쓰고, 그 토큰을 Pi DEX와 파이·스텔라 겸용 비수탁 서비스 Coixa(@CoixaFi)로 연결하겠다는 계획을 공식 X로 밝혔습니다. 다만 방향이 공식이라는 것과 상장이 확정됐다는 것은 다릅니다 — 날짜도, 코어팀 승인도 아직 없고, 지금 $BOPI를 사고팔 수 있는 거래소는 확인되지 않습니다. 이 카드는 시세가 아니라 원문과 구조를 다룹니다.',
  subEn: 'Bottom line: BNPi (BoPi World) drew more than 15,000 players in its first month, sold out all 1,000 Advent Calendar NFTs, and had five apps listed on BoPi Avenue the day after it opened. Its developer (@SK_devStudios) has publicly stated on X that the in-app point (BOPIES) is to become a real token, $BOPI, used for asset trading inside the world, and that the token is to connect to Pi DEX and to Coixa (@CoixaFi), a self-custody service covering both Pi and Stellar. But a public direction is not a confirmed listing — no date and no Core Team approval exist yet, and no exchange where $BOPI can currently be bought or sold has been identified. This card covers the source posts and the structure, not any price.',
  lead: 'Pi DEX·Coixa 연결은 개발자가 밝힌 공식 방향이지만 상장 확정은 아닙니다. 날짜도 코어팀 승인도 없고, 지금 $BOPI를 사고팔 수 있는 거래소는 확인되지 않습니다.',
  leadEn: 'Connecting $BOPI to Pi DEX and Coixa is the developer’s stated direction, not a confirmed listing: no date, no Core Team approval, no exchange trading $BOPI today.',
  rumors: [
    '“$BOPI가 XX 거래소와 Pi DEX에 상장 확정됐다 — 지금 사두면 나중에 파이로 바꿀 수 있다”',
    '“솔라나 $BOPIS를 사면 앱 안 $BOPI와 같은 토큰이라 함께 상장된다”'
  ],
  rumorsEn: [
    '“$BOPI is confirmed for listing on the XX exchange and on Pi DEX — buy now and you can convert to Pi later.”',
    '“Solana $BOPIS is the same token as the in-app $BOPI, so it gets listed too.”'
  ],
  facts: [
    {
      tag: '① 원문 3건 — 개발자가 직접 쓴 문장',
      tagEn: '① The three source posts — the developer’s own words',
      text: '① 2026-11-22(한국시간 11-23 02:13) 독일어 답글: “BOPI 토큰을 통합해 BoPi World 안의 자산이 BOPIES 대신 BOPI로 거래되게 하는 것이 계획이다. BOPI는 Pi DEX에 출시되어야 하고, 그러면 자산을 간접적으로 Pi로 바꿀 기회가 생긴다. 다만 자산 거래와 관련된 BOPI 토큰의 완전한 통합은 @PiCoreTeam의 확인을 받은 뒤에 시작되며, 우리는 Launchpad/DEX를 통해 토큰을 출시할 수 있다.” 같은 글에서 “이미 많은 커뮤니티가 BOPI 토큰을 채굴하고 있다”고 덧붙였습니다. ② 2026-11-27(한국시간 11-28 03:11) 독일어 답글: “곧 자산 거래용 BOPI 토큰이 통합되고, 그것이 Pi DEX에서 Pi로 바뀔 수 있다. 계획일 뿐 아직 약속하는 것은 아니며, 우리 토큰이 Pi DEX에 들어갈지는 파이 코어팀에 달려 있다.” ③ 2026-12-02 20:40: Coixa(@CoixaFi)의 격려 답글에 “Can’t wait to see our Tokens on Coixa 🔥🔥”라고 답했습니다. 세 문장 모두 “계획·기대”이고, 날짜나 승인을 담은 문장은 없습니다.',
      textEn: '① 22 November 2026 (02:13 KST on 23 November), a German reply: “The plan is to integrate the BOPI token so that assets inside BoPi World are traded in BOPI instead of BOPIES. BOPI should be published on Pi DEX, and that creates the chance to convert assets into Pi indirectly. The full integration of the BOPI token, where asset trading is concerned, will begin only after confirmation from @PiCoreTeam, and we can launch the token through Launchpad/DEX.” The same reply adds that “many communities already mine the BOPI token.” ② 27 November 2026 (03:11 KST on 28 November), a second German reply: “Soon our BOPI token will be integrated for asset trading, which can then be converted into Pi on Pi DEX. That is the plan; nothing is promised yet, since whether our token gets into Pi DEX depends on the Pi Core Team.” ③ 2 December 2026, 20:40 KST, replying to @CoixaFi’s encouragement: “Can’t wait to see our Tokens on Coixa 🔥🔥”. All three are plans and hopes; none carries a date or an approval.'
    },
    {
      tag: '② 토큰화 구조 — BOPIES(앱 포인트) → BOPI(정식 토큰) → Pi DEX·Coixa',
      tagEn: '② The tokenisation path — BOPIES (in-app point) → BOPI (real token) → Pi DEX and Coixa',
      text: '지금 BoPi World 안의 화폐는 BOPIES이고, 개발자는 11-23 중국어 이용자 질문에 “BOPIES는 앱 안에서 쓰는 것이고 Pi로 직접 환전할 수는 없다”고 답했습니다. 즉 크리스탈·피닉스·부동산 같은 프리미엄 자산을 팔아도 그 값은 앱 밖으로 나오지 못합니다. 개발자가 밝힌 계획은 이 화폐를 정식 토큰 BOPI로 대체하는 것입니다 — ① 앱 안 자산 거래가 BOPIES 대신 BOPI로 이뤄지고, ② 그 BOPI가 Pi DEX(코어팀의 Launchpad·DEX)에서 Pi와 교환되며, ③ 파이·스텔라를 함께 다루는 비수탁 서비스 Coixa에도 토큰이 올라가 거래·스왑 통로가 생기는 3단 구조입니다. 바꿔 말하면 “앱 안 포인트가 블록체인 위의 토큰이 되어, Pi DEX와 Coixa라는 두 거래 창구로 나가는” 설계입니다. 다만 2·3단계는 코어팀 승인과 상장에 달려 있어, 아직 열린 통로가 아니라 열 계획입니다.',
      textEn: 'Inside BoPi World the currency today is BOPIES, and on 23 November the developer answered a Chinese-speaking user that “BOPIES is for use inside the app and cannot be converted directly into Pi.” So even when a player sells a premium asset — a crystal, a phoenix, a home — the value does not leave the app. The plan the developer has stated replaces that currency with the real token BOPI in three steps: (1) asset trading inside the world runs in BOPI instead of BOPIES; (2) that BOPI is swapped for Pi on Pi DEX, the Core Team’s Launchpad and DEX; and (3) the token is also listed on Coixa, the self-custody service that covers both Pi and Stellar, giving it trading and swap rails there. Put simply, an in-app point becomes a token on-chain and exits through two venues, Pi DEX and Coixa. Steps 2 and 3 depend on Core Team approval and listing, so they are a plan to open a path, not a path already open.'
    },
    {
      tag: '③ 숫자 — 무엇이 실제로 확인되나',
      tagEn: '③ The numbers — what is actually confirmed',
      text: '2026-12-03 15:25 BoPi Avenue 공식 오픈 글에서 개발자는 “첫 달에 15,000명의 플레이어가 BoPi World에 합류했다”고 밝혔습니다. 같은 글은 BoPi Avenue를 개발자가 앱을 등록하고, 파이오니어가 등록된 앱을 방문하면 보상을 받는 공간이라고 설명합니다. 오픈 다음 날인 12-04에는 Coixa, Topup Pi, Global Pi Market, Oh My Competitions, FutureCast 다섯 앱이 진열됐습니다(각 앱의 입점 공지와 방문 인증 글로 확인). 어드벤트 캘린더 NFT는 12-01 시작해 12-02 저녁 1,000/1,000으로 완판됐고, 개발자는 앞서 이용자 간 집·가구 거래 600여 건, NFT 거래 993건에 34,000+ Pi가 오갔다고 자체 집계를 밝혔습니다. 이 숫자들은 모두 개발자·앱의 자체 집계이고 제3자 감사를 받은 값이 아닙니다.',
      textEn: 'In the 3 December 2026 BoPi Avenue launch post (15:25 KST) the developer states that “15,000 players joined BoPi World in its first month.” The same post describes BoPi Avenue as a place where developers list apps and Pioneers earn rewards for visiting a listed app. By 4 December, the day after launch, five apps were on it: Coixa, Topup Pi, Global Pi Market, Oh My Competitions and FutureCast (confirmed by each app’s own listing announcement and visit posts). The Advent Calendar NFTs went on sale on 1 December and sold out at 1,000/1,000 on the evening of 2 December, and the developer has reported its own figures of about 600 player-to-player home and furniture trades and 993 NFT sales with 34,000+ Pi exchanged. Every one of these figures is the developer’s or the app’s own count, not a third-party audited number.'
    },
    {
      tag: '④ 유동성 — 이 통로가 열리면 무엇이 달라지나',
      tagEn: '④ Liquidity — what changes if the path opens',
      text: 'BOPI가 Pi DEX와 Coixa에서 Pi로 교환되는 통로가 열리면 두 방향이 동시에 생깁니다 — 안에 있는 사람에게는 프리미엄 자산의 값을 Pi로 꺼내는 출구가, 밖에 있는 사람에게는 그 자산을 사기 위해 BOPI를 Pi로 사서 들어오는 입구가. 지금까지 BoPi World의 자산 수요는 앱 안에서만 돌았으므로, 이때 외부 자본이 파이 생태계 안으로 직접 들어오는 첫 통로가 됩니다. Coixa가 파이와 스텔라를 함께 다루는 비수탁 서비스라서, 스텔라 쪽 자본도 같은 앱을 거쳐 파이 생태계 자산으로 접근할 수 있는 경로가 생깁니다. 참고로 BNPi는 11-30 “@CoixaFi를 선택했다 · 30일 동안 10,000 Pi”라고 공개했고, Coixa가 화답한 뒤 12-02 “우리 토큰이 Coixa에서 보이기를 기다린다”는 말이 나왔습니다(10,000 Pi의 성격과 조건은 공개되지 않았습니다). 다만 이 문단은 구조 해석이고, 상장과 유동성 풀이 실제로 열렸을 때 성립하는 이야기입니다.',
      textEn: 'If BOPI trades against Pi on Pi DEX and Coixa, two directions open at once: for people inside, an exit that turns the value of a premium asset into Pi; for people outside, an entrance that buys BOPI with Pi in order to buy that asset. Until now demand for BoPi World’s assets circulated only inside the app, so this becomes the first route for outside capital to enter the Pi ecosystem directly. Because Coixa is a self-custody service covering both Pi and Stellar, capital on the Stellar side gains a path to Pi-ecosystem assets through the same app. As context, BNPi posted on 30 November that it had “chosen @CoixaFi — 10,000 Pi for 30 days,” and after Coixa replied, the 2 December “can’t wait to see our Tokens on Coixa” followed (the nature and terms of the 10,000 Pi were not disclosed). This paragraph is a reading of the structure; it holds only once a listing and liquidity pools actually exist.'
    },
    {
      tag: '⑤ 미확정 — 날짜도, 승인도, 거래소도 아직',
      tagEn: '⑤ Not confirmed — no date, no approval, no venue yet',
      text: '11-22·11-27 두 글 모두 “@PiCoreTeam 확인 후”라는 조건을 달고 있고, 11-27 글은 “계획일 뿐 약속은 아니다”라고 못 박았습니다. 12-04 현재 @SK_devStudios, @CoixaFi, @PiCoreTeam 어디에도 BOPI 상장 날짜를 밝힌 공지는 없습니다. Coixa는 자기 소개에 “@PiCoreTeam과 관련이 없다(Not affiliated with @PiCoreTeam)”고 명시합니다 — Coixa에 올라가는 것은 파이 공식 상장이 아닙니다. 파이의 Launchpad·DEX·AMM은 코어팀이 재확인한 2027년 1분기 로드맵이고, Coixa도 코어팀의 메인넷 DEX·AMM 배포 전에는 실거래가 열리지 않는다고 밝힌 바 있습니다. 그러므로 “상장 확정”도, “곧 거래 가능”도 아닙니다.',
      textEn: 'Both the 22 and 27 November posts are conditional on confirmation from @PiCoreTeam, and the 27 November post says outright that it is “the plan; nothing is promised yet.” As of 4 December 2026, no post from @SK_devStudios, @CoixaFi or @PiCoreTeam gives a listing date for BOPI. Coixa’s own profile states it is “Not affiliated with @PiCoreTeam” — a listing there is not an official Pi listing. Pi’s Launchpad, DEX and AMM sit in the Q1 2027 roadmap the Core Team has reconfirmed, and Coixa has said real trading opens only after the Core Team deploys the Mainnet DEX and AMM. So this is neither a confirmed listing nor “trading starts soon.”'
    },
    {
      tag: '⑥ 구분 — 솔라나 $BOPIS는 별개 토큰이다',
      tagEn: '⑥ Keep it separate — Solana’s $BOPIS is a different token',
      text: '솔라나의 $BOPIS(컨트랙트 BTaEpkdQs7ztDYwyno1obinwtEL81JHj5ERCVwuQpump)는 앱 안 BOPI와 다른 토큰입니다. 11-16 @SK_devStudios 공식 답변은 “$BOPIS는 당분간 솔라나에 그대로 두고 바꿀 계획이 없다, BNPi가 전량을 계속 보유하며 팔 의향이 없다, 준비되면 커뮤니티에 알리겠다”였습니다. 따라서 “BOPI 상장”을 “$BOPIS 상장”이나 “$BOPIS와 BOPI 교환”으로 읽으면 안 됩니다. 두 토큰의 교환·전환을 보장하는 공식 문서는 어디에도 없습니다.',
      textEn: 'Solana’s $BOPIS (contract BTaEpkdQs7ztDYwyno1obinwtEL81JHj5ERCVwuQpump) is not the same token as the in-app BOPI. In its official reply of 16 November 2026, @SK_devStudios said $BOPIS “will remain on Solana” with no plans to change it, that BNPi continues to hold its entire position and does not intend to sell, and that it will tell the community when it is ready to move forward. So a “BOPI listing” is not a “$BOPIS listing,” and it is not a swap between the two. No official document guarantees conversion between them.'
    },
    {
      tag: '⑦ 사칭 주의 — 이때 나오는 것이 사기다',
      tagEn: '⑦ Watch for impersonation — what shows up around this is a scam',
      text: '비수탁(self-custody) 서비스는 토큰을 올리는 데 이용자의 24단어 비밀구절을 필요로 하지 않습니다. “BOPI 사전 판매”, “상장 전 선착순 배정”, “Coixa·Pi DEX 상장을 도와준다”며 Pi를 보내라거나 비밀구절·프라이빗 키를 입력하라고 하는 메시지는 전부 사기입니다. Coixa도 12-01 “직접 조사하라(DYOR), 자산 책임은 본인에게 있다”고 공지했습니다. BOPI를 “이미 채굴하는 커뮤니티”가 있다는 것은 개발자의 말이며, 이 카드는 특정 채굴 단체나 방법을 검증하지 않았습니다.',
      textEn: 'A self-custody service does not need anyone’s 24-word passphrase in order to list a token. Any message that offers a “BOPI pre-sale,” a “pre-listing allocation,” or “help getting listed on Coixa or Pi DEX,” and then asks you to send Pi or to enter a passphrase or private key, is a scam. Coixa itself posted on 1 December: do your own research; the assets are your responsibility. That “communities already mine BOPI” is the developer’s statement, and this card has not verified any particular mining group or method.'
    },
    {
      tag: '⑧ 확인하는 법 — 무엇이 나와야 “확정”인가',
      tagEn: '⑧ How to tell it is real — what has to appear',
      text: '확정으로 볼 수 있는 것은 세 가지가 실제로 나올 때입니다 — ① @PiCoreTeam의 Launchpad·DEX 상장 공지(토큰 이름과 일정 포함), ② @SK_devStudios의 날짜가 들어간 공식 발표와 Launchpad/DEX 경로 안내, ③ Coixa 마켓·터미널에 BOPI가 실제로 뜨고 유동성 풀이 확인되는 것. 그전까지는 “계획”, “기대”, “승인 대기”로 읽는 것이 원문에 충실합니다.',
      textEn: 'Something counts as confirmed when three things actually appear: (1) a Launchpad/DEX listing announcement from @PiCoreTeam that names the token and a schedule; (2) an official post from @SK_devStudios with a date and the Launchpad/DEX route; and (3) BOPI visibly trading on Coixa’s market and terminal with a pool behind it. Until then, “plan,” “hope” and “awaiting approval” are what the source posts say.'
    }
  ],
  sources: [
    {
      label: '@SK_devStudios 11-22 독일어 원문',
      labelEn: '@SK_devStudios, 22 Nov (German)',
      url: 'https://x.com/SK_devStudios/status/2124551861957255258'
    },
    {
      label: '@SK_devStudios 11-27 독일어 원문',
      labelEn: '@SK_devStudios, 27 Nov (German)',
      url: 'https://x.com/SK_devStudios/status/2126378389392990569'
    },
    {
      label: '“Tokens on Coixa” 12-02',
      labelEn: '“Tokens on Coixa,” 2 Dec',
      url: 'https://x.com/SK_devStudios/status/2128092003548205486'
    },
    {
      label: 'BoPi Avenue 오픈 공지(12-03)',
      labelEn: 'BoPi Avenue launch post (3 Dec)',
      url: 'https://x.com/SK_devStudios/status/2128374938188853304'
    },
    {
      label: '$BOPIS 공식 답변(11-16)',
      labelEn: '$BOPIS official reply (16 Nov)',
      url: 'https://x.com/SK_devStudios/status/2122268564413427763'
    },
    { label: 'Coixa(@CoixaFi) 계정', labelEn: 'Coixa (@CoixaFi) on X', url: 'https://x.com/CoixaFi' },
    { label: 'Coixa 공식 사이트', labelEn: 'Coixa official site', url: 'https://coixa.xyz' },
    {
      label: 'FutureCast 입점 공지(BoPi Avenue)',
      labelEn: 'FutureCast listing post (BoPi Avenue)',
      url: 'https://x.com/futurecastfun'
    }
  ]
};

/**
 * 2026-12-02 — 미 ONCD·NSA·CISA 공동성명 + 빅테크 PQC 공동성명 (최상단)
 *  · 1차 원문: 2026-12-02 ONCD·NSA·CISA “Joint Statement on Recent Advances in Cryptographic and
 *    Cybersecurity Capabilities” — “recent SI advances do not present an immediate and widespread
 *    threat to that cryptography” (즉각적·광범위한 위협 아님). 실제 해독·침해 사례는 문서에 없음.
 *  · 빅테크: 아마존·앤트로픽·애플·클라우드플레어·구글·메타·MS·오픈AI·오라클(보도별 8~9개사 표기)
 *    공동성명 = “NIST PQC 표준 전환 지침을 강하게 지지, 가능한 한 빨리 가속”.
 *  · 기한: 행정명령 14412(2026-06-22 “Securing the Nation Against Advanced Cryptographic Attacks”)
 *    = HVA·고영향 시스템 키 교환 2030-12-31 · 전자서명 2031-12-31 · 잔여 시스템 2035년.
 *  · 시장: 12-03 크립토 급락은 성명의 급한 어조 + 레버리지 강제청산(롱 중심)이 겹친 것.
 *  · 주의: ‘양자 안전 지갑’ 사칭 — 자금 이체·시드 구문 요구는 사기(바이낸스 12-03 공지).
 *  · 24단어 니모닉(256비트) = BIP-39 엔트로피 256비트 · 그로버 무차별 대입에도 2^128 → 무작위 해독 불가.
 *    출금 이력으로 공개키가 기록된 주소만 쇼어 알고리즘 장기 과제(현존 양자컴퓨터 없음).
 *  · UI 규칙: 이중부정 금지(‘❌ 루머’ ✗ → ‘루머’), ‘✅ 팩트’ 유지, 결론 우선, 시세·가격 숫자 없음.
 */
const QUANTUM_CHECK: CheckBlock = {
  slug: 'quantum-pqc-2026',
  country: 'GLOBAL',
  date: '2026.12.02',
  /* 2026-12-23 P0-E — 게시 뒤 보강 기록. 2026-12-04 09:27 커밋 5acc044가 팩트 1건과 출처 1건(BIP-39)을 덧붙였다. */
  updatedAt: '2026.12.04',
  corrections: [
    {
      date: '2026.12.04',
      kind: 'addition',
      commit: '5acc044',
      ko: '게시 2분 뒤 같은 날, 팩트 1건과 출처 1건을 보강했습니다 — 파이 지갑 24단어 니모닉의 256비트 엔트로피와 그로버 알고리즘(2^128) 설명, BIP-39 규격 링크를 추가했고 기존 문장을 바꾼 것은 없습니다.',
      en: 'Two minutes after publication on the same day, one fact and one source were added — a note on a Pi wallet’s 24-word phrase (256-bit entropy, Grover at 2^128) and the BIP-39 specification. No existing sentence was changed.'
    }
  ],
  title: '[루머 팩트체크] “AI·양자컴퓨터가 현용 암호를 뚫었다” — 미 정부·빅테크가 말한 것은 ‘전환 일정’이다',
  titleEn: '[Fact-Check] “AI and Quantum Have Broken Today’s Encryption” — What the U.S. Government and Big Tech Actually Said Was “Migrate Now”',
  sub: '결론부터: 이번 공동성명은 “양자내성암호(PQC)로 빨리 갈아타라”는 전환 촉구이지, “지금 암호가 뚫렸다”는 경고가 아닙니다. 12월 2일 미국 국가사이버국장실(ONCD)·NSA·CISA 공동성명은 “최근 SI(초지능) 발전은 현용 암호에 즉각적이고 광범위한 위협을 주지 않는다”고 원문에 명시했고, 실제로 해독된 암호나 침해된 지갑 사례는 어디에도 없습니다. 다만 이번 주 시장은 이례적으로 급한 어조와 레버리지 강제청산이 겹쳐 크게 흔들렸고, 그 혼란을 노린 ‘양자보안 지갑 업그레이드’ 사칭이 실제로 돌고 있습니다.',
  subEn: 'Bottom line: this joint statement urges organizations to migrate to post-quantum cryptography — it does not say today’s encryption has been broken. The 2 December statement from the White House Office of the National Cyber Director (ONCD), the NSA and CISA states in its own text that “recent SI advances do not present an immediate and widespread threat to that cryptography,” and no decrypted cipher or compromised wallet appears in it. The market did fall hard this week, but on the unusually urgent tone plus forced deleveraging — and the “upgrade your wallet to quantum-safe” impersonation riding that fear is real.',
  lead: '미 정부·빅테크가 말한 것은 “양자내성암호로 전환하라”는 일정이지 “지금 암호가 뚫렸다”는 경고가 아닙니다. 해독된 암호나 침해된 지갑 사례는 확인되지 않았습니다.',
  leadEn: 'Washington and Big Tech called for a migration to post-quantum cryptography — not a warning that today’s encryption is broken. No cracked cipher or drained wallet is on record.',
  rumors: [
    '“미 NSA와 빅테크가 AI·양자컴퓨터로 비트코인·지갑 암호가 이미 뚫렸다고 경고했다 → 지금 가진 코인을 ‘양자 안전’ 지갑이나 주소로 옮겨야 한다”'
  ],
  rumorsEn: [
    '“The NSA and Big Tech have warned that AI and quantum computers have already broken Bitcoin and wallet encryption — move your coins to a ‘quantum-safe’ wallet or address now.”'
  ],
  facts: [
    {
      tag: '1차 원문 — “즉각적이고 광범위한 위협은 아니다”',
      tagEn: 'The primary text — “no immediate and widespread threat”',
      text: '2026년 12월 2일 백악관 국가사이버국장실(ONCD)·NSA·CISA가 함께 낸 공동성명의 결론은 전환 촉구입니다. 원문은 “최근 SI(초지능) 발전은 현용 암호에 즉각적이고 광범위한 위협을 주지 않는다(do not present an immediate and widespread threat)”고 못 박았습니다. AI 기업들이 일부 현용 암호의 안전성에 영향을 주는 발견을 공개했다는 점은 인정하지만, 그것이 당장 지갑 키가 풀린다는 뜻은 아닙니다. 이 문서에도, 같은 날 나온 빅테크 성명에도 실제로 해독된 암호·침해된 지갑·탈취된 자금의 사례는 없습니다. 바이낸스도 12월 3일 성명에서 “비트코인 암호가 깨졌다는 증거는 없다, 거래소·온체인 자산에 당장 할 조치는 없다”고 밝혔습니다.',
      textEn: 'The joint statement issued on 2 December 2026 by the White House Office of the National Cyber Director, the NSA and CISA is a call to migrate. Its text states that “recent SI advances do not present an immediate and widespread threat to that cryptography.” It acknowledges that AI companies have disclosed findings affecting the security of some cryptography in use — but that does not mean wallet keys are open today. Neither that document nor the Big Tech statement issued the same day cites a decrypted cipher, a compromised wallet or stolen funds. Binance said on 3 December that there is no evidence Bitcoin’s cryptography has been broken and that customers need take no immediate action with exchange or on-chain assets.'
    },
    {
      tag: '빅테크가 요구한 것은 ‘전환 일정’ — 기한은 2030~2035년',
      tagEn: 'What Big Tech asked for is a schedule — deadlines run 2030–2035',
      text: '같은 날 아마존·앤트로픽·애플·클라우드플레어·구글·메타·마이크로소프트·오픈AI·오라클이 공동성명을 냈습니다(보도에 따라 8~9개사로 표기). 내용은 한 문장입니다 — “미 정부가 NIST 양자내성암호(PQC) 표준으로 옮기라고 한 지침을 강하게 지지하며, 전환을 가능한 한 빨리 가속하자.” 여기서 ‘양자’는 아직 실용화되지 않은 양자컴퓨터에 대비한 장기 과제입니다. 근거가 된 행정명령 14412(2026년 6월 22일 “Securing the Nation Against Advanced Cryptographic Attacks”)의 정부 전환 기한도 고가치 자산·고영향 시스템의 키 교환 2030년 12월 31일, 전자서명 2031년 12월 31일, 잔여 시스템 2035년입니다. 3~9년 뒤를 대비하라는 것이지, 오늘 밤을 대비하라는 것이 아닙니다. 이번 주 급락도 두 가지가 겹친 결과입니다 — 성명의 이례적으로 급한 어조(클라우드플레어 CEO의 “경고를 무시하지 말라”는 발언)가 공포를 키웠고, 약해진 심리에서 상승에 베팅한 레버리지 포지션의 강제청산이 하락을 키웠습니다. 암호가 깨져서가 아니라 일정이 앞당겨질 수 있다는 우려가 가격에 반영된 것입니다.',
      textEn: 'The same day, Amazon, Anthropic, Apple, Cloudflare, Google, Meta, Microsoft, OpenAI and Oracle issued a joint statement (reports list eight to nine signatories). It says one thing: they “strongly support” U.S. government guidance urging organizations to move to NIST post-quantum cryptography standards and to “accelerate the migration as soon as possible.” The “quantum” here is a long-horizon problem awaiting quantum computers that do not yet exist. The executive order behind the guidance — EO 14412 of 22 June 2026, “Securing the Nation Against Advanced Cryptographic Attacks” — sets federal deadlines of 31 December 2030 for key establishment on high-value assets and high-impact systems, 31 December 2031 for digital signatures, and 2035 for remaining systems. That is three to nine years out, not tonight. This week’s sell-off came from two things together: the unusually urgent tone (Cloudflare’s CEO writing “do not ignore this”) and forced liquidation of leveraged long positions into already fragile sentiment. Prices moved on the possibility of a faster timeline, not on a broken cipher.'
    },
    {
      tag: '지금 실제로 조심할 것 — ‘양자 안전 지갑’ 사칭',
      tagEn: 'What to watch right now — “quantum-safe wallet” impersonation',
      text: '당장 지갑이 뚫리는 것이 아니므로 개인이 당장 급히 할 일은 없습니다. 실제로 위험한 것은 그 공포를 파는 쪽입니다 — “양자 공격이 온다, 지금 ‘양자 안전’ 주소로 자금을 옮겨라”, “지갑을 양자보안으로 업그레이드하려면 시드 구문을 입력하라”는 메시지·광고·사칭 사이트입니다. 양자 대응은 각 체인이 프로토콜 차원에서 하는 업그레이드이고, 공식 지갑 업데이트로 배포되지 누군가 보낸 링크나 ‘안전 주소’로의 송금으로 이뤄지지 않습니다. 바이낸스도 “양자 안전 지갑으로 자금을 옮기라고, 외부 링크로 암호화를 업그레이드하라고, 시드 구문·API 키를 넘기라고 요구하지 않는다”고 공지했습니다. 시드 구문이나 프라이빗 키를 요구하는 순간, 그것이 사기입니다.',
      textEn: 'Nothing about your wallet is broken right now, so there is nothing an individual must do urgently. The real danger is the side selling that fear: messages, ads and copycat sites saying “quantum attacks are coming — move your funds to a ‘quantum-safe’ address now,” or “enter your seed phrase to upgrade your wallet to quantum security.” Quantum readiness is a protocol-level upgrade by each network, shipped through official wallet updates — never by sending coins to an address someone gave you. Binance has stated it will never ask users to transfer funds to a “quantum-safe wallet,” follow an external link to upgrade encryption, or hand over a seed phrase or API keys. The moment a seed phrase or private key is requested, it is a scam.'
    },
    {
      tag: '파이 지갑 24단어 니모닉 — 무작위 해독은 사실상 불가능',
      tagEn: 'A Pi wallet’s 24-word phrase — random cracking is not feasible',
      text: '파이 지갑의 24단어 비밀구절(니모닉)은 256비트 엔트로피를 담습니다. 니모닉에서 나오는 개인키의 경우의 수는 2의 256승(2^256)이고, 양자컴퓨터가 그로버 알고리즘으로 무차별 대입을 하더라도 제곱근인 2의 128승(2^128) 수준으로 줄어들 뿐입니다. 2^128은 현실의 어떤 연산으로도 다하려면 우주의 나이를 수백억 번 반복해야 하는 규모라, 니모닉을 무작위로 맞히는 공격은 양자컴퓨터가 나와도 성립하지 않습니다. 별개로, 출금(서명) 이력이 있으면 그때 쓴 공개키가 블록체인에 기록됩니다. 미래의 충분히 큰 양자컴퓨터가 쇼어 알고리즘으로 공개키에서 개인키를 역산할 수 있다는 것이 연구자들이 말하는 장기 위험이고, 그래서 각 체인이 양자내성 서명으로 갈아타는 중입니다. 다만 그런 양자컴퓨터는 아직 없고, 현존하는 위협도 없습니다. 지금 할 일은 니모닉을 사진첩·클라우드·메시지에 두지 않고 종이에 오프라인 보관하는 것, 그리고 ‘양자보안 업그레이드’를 부르는 링크를 열지 않는 것입니다.',
      textEn: 'A Pi wallet’s 24-word recovery phrase encodes 256 bits of entropy. The private key it yields has 2^256 possibilities; even Grover’s algorithm only halves the exponent, leaving about 2^128 work — a scale no realistic computation can exhaust (you would repeat the age of the universe hundreds of billions of times). So guessing the phrase at random does not become feasible, quantum computer or not. Separately, once you have spent from an address, the public key used for that signature sits on the blockchain: researchers’ long-term concern is that a sufficiently large future quantum computer could run Shor’s algorithm to derive the private key from an exposed public key, which is why networks are moving to post-quantum signatures. No such machine exists today, and there is no present threat. What to do now: keep the phrase offline on paper — not in a photo album, cloud drive or chat — and never open a link urging a “quantum upgrade.”'
    }
  ],
  sources: [
    {
      label: 'ONCD·NSA·CISA 공동성명(12-02)',
      labelEn: 'ONCD, NSA and CISA joint statement (Dec 2)',
      url: 'https://www.cisa.gov/news-events/news/joint-statement-recent-advances-cryptographic-and-cybersecurity-capabilities',
      kind: 'primary',
      date: '2026.12.02',
      checkedAt: '2026.12.23'
    },
    {
      label: '백악관 ONCD 성명 원문 PDF',
      labelEn: 'White House ONCD statement (PDF)',
      url: 'https://www.whitehouse.gov/wp-content/uploads/2026/12/Encryption-Statement.pdf',
      kind: 'primary',
      checkedAt: '2026.12.23'
    },
    {
      label: '빅테크 공동성명(12-02)',
      labelEn: 'Big Tech joint statement (Dec 2)',
      url: 'https://www.anthropic.com/news/joint-statement-post-quantum-cryptography',
      kind: 'primary',
      date: '2026.12.02',
      checkedAt: '2026.12.23'
    },
    {
      label: '행정명령 14412 — PQC 전환 기한',
      labelEn: 'Executive Order 14412 — PQC deadlines',
      url: 'https://www.whitehouse.gov/presidential-actions/2026/06/securing-the-nation-against-advanced-cryptographic-attacks/',
      kind: 'primary',
      checkedAt: '2026.12.23'
    },
    {
      label: '바이낸스 보안 성명(12-03)',
      labelEn: 'Binance security statement (Dec 3)',
      url: 'https://crypto.news/binance-bitcoin-post-quantum-security/',
      kind: 'secondary',
      date: '2026.12.03',
      checkedAt: '2026.12.23'
    },
    {
      label: 'CNBC — 경고와 강제청산(12-03)',
      labelEn: 'CNBC — warnings and forced liquidations (Dec 3)',
      url: 'https://www.cnbc.com/2026/12/03/bitcoin-btc-crypto-quantum-security-risks.html',
      kind: 'secondary',
      date: '2026.12.03',
      checkedAt: '2026.12.23'
    },
    {
      label: 'BIP-39 니모닉 규격 — 256비트 엔트로피',
      labelEn: 'BIP-39 mnemonic spec — 256-bit entropy',
      url: 'https://github.com/bitcoin/bips/blob/master/bip-0039.mediawiki',
      kind: 'primary',
      checkedAt: '2026.12.23'
    }
  ]
};

/**
 * 2026-12-02 — X @MrPool_QQ “12월 7일 Fed·IRS 폐쇄 / 12월 3일 EBS 긴급방송” 루머 (최상단)
 *  · 검증 대상 원글: x.com/MrPool_QQ/status/2127926904975937719 (12-02 09:44 KST 게시, 조회 3만 회대)
 *  · 1차 원문 대조: 31 U.S.C. § 1102 — 미 재무부 회계연도는 10월 1일 시작·9월 30일 종료
 *  · EBS는 QFS·NESARA 서사에서 미국 비상방송시스템(Emergency Broadcast System)을 가리킨다.
 *    1990년대 종료 후 EAS로 대체 · 한국 EBS 편성표(12-03)에도 특별 편성 없음
 *  · 바젤 III·ILA·블랙록은 실재하는 키워드이나, NESARA/GESARA 서사에 얹어 날짜만 갈아 끼운 것
 *  · UI 규칙: 이중부정 금지(‘❌ 루머’ ✗ → ‘루머’), ‘✅ 팩트’ 유지, 결론 우선, 시세·가격 전망 없음
 */
const MRPOOL_CHECK: CheckBlock = {
  slug: 'mrpool',
  country: 'GLOBAL',
  date: '2026.12.02',
  title: '[루머 팩트체크] “12월 7일 미 연준·국세청 폐쇄 & 12월 3일 EBS 긴급방송” 주장은 거짓',
  titleEn: '[Fact-Check] Claims of Dec 7 Fed/IRS Shutdown & Dec 3 EBS Blackout Are False',
  sub: '“12월 7일 회계연도 종료 → 연준·국세청 폐쇄, 12월 3일 EBS 긴급방송 → QFS·134개국 1:1 금본위제 전환”이라는 글이 X에서 3만 회 넘게 조회됐습니다. 결론부터: 날짜가 틀렸습니다. 미국 연방 회계연도는 9월 30일에 끝나고, EBS 방송이나 연준·국세청 폐쇄를 예고한 공식 발표는 어디에도 없습니다. 실재하는 용어(바젤 III·ILA·블랙록)를 NESARA/GESARA 서사에 끼워 넣은 전형적인 날짜 바꿔치기입니다.',
  subEn: 'A post claiming that “the fiscal year ends on 7 December, so the Fed and IRS shut down, a 3 December EBS broadcast starts QFS, and 134 countries move to a 1:1 gold standard” has passed 30,000 views on X. The date is simply wrong: the U.S. federal fiscal year ends on 30 September, and no official body has announced an EBS broadcast or a Fed/IRS shutdown. It is the familiar NESARA/GESARA narrative with real terms — Basel III, the ILA, BlackRock — bolted on.',
  lead: '미국 연방 회계연도는 9월 30일 종료입니다. 12월 7일 연준·국세청 폐쇄, 12월 3일 EBS 긴급방송, 134개국 1:1 금본위제 전환을 예고한 공식 발표는 없습니다.',
  leadEn: 'The U.S. federal fiscal year ends on 30 September. No official body announced a 7 December Fed/IRS shutdown, a 3 December EBS broadcast or a 134-country gold reset.',
  rumors: [
    '“12월 7일 월요일, 미국 회계연도가 끝나며 연준(Fed)·국세청(IRS)이 폐쇄된다. 12월 3일 EBS 긴급방송이 시작되고, QFS 가동과 134개국 1:1 금본위제 전환이 이어진다” — X @MrPool_QQ(12-02)'
  ],
  rumorsEn: [
    '“Monday 7 December: the fiscal year closes, so the Fed and IRS shut down. A 3 December EBS broadcast begins, QFS goes live, and 134 countries move to a 1:1 gold standard.” — @MrPool_QQ on X (2 Dec)'
  ],
  facts: [
    {
      tag: '회계연도 — 9월 30일 종료, 12월 7일이 아니다',
      tagEn: 'The fiscal year ends 30 September — not 7 December',
      text: '미국 연방정부의 회계연도는 매년 10월 1일에 시작해 다음 해 9월 30일에 끝납니다(31 U.S.C. § 1102). 2026 회계연도는 2026년 9월 30일에 이미 끝났고, 12월 7일은 회계연도 경계가 아닙니다. 연방정부 예산 미통과로 인한 셧다운도 회계연도가 바뀌는 10월 1일 전후에 벌어지는 일입니다. 연준은 1913년 연방준비법에 따라 의회가 설립한 중앙은행이고, 국세청은 재무부 산하 기관입니다. 둘 다 회계연도가 끝난다고 문을 닫는 구조가 아닙니다.',
      textEn: 'The U.S. federal fiscal year begins on 1 October and ends on 30 September (31 U.S.C. § 1102). Fiscal 2026 ended on 30 September 2026; 7 December is not a fiscal boundary. Federal shutdowns happen around 1 October, when the new fiscal year starts without an enacted budget. The Fed is a central bank created by Congress under the Federal Reserve Act of 1913, and the IRS is an agency of the Treasury. Neither closes because a fiscal year ends.'
    },
    {
      tag: 'EBS·QFS·금본위제 — 공식 발표도, 근거도 없다',
      tagEn: 'EBS, QFS, the gold reset — no announcement, no evidence',
      text: '12월 3일 EBS 긴급방송, 연준·국세청 폐쇄, 50만 명 엘리트 체포, 134개국 1:1 금본위제 전환 가운데 공식 발표나 1차 자료로 확인되는 것은 하나도 없습니다. 여기서 EBS는 QFS·NESARA 서사가 말하는 미국 비상방송시스템(Emergency Broadcast System)으로, 1990년대에 종료되고 지금은 EAS(긴급경보시스템)가 그 역할을 합니다. 한국 EBS도 12월 3일 특별 편성을 예고한 바 없습니다(편성표는 평소와 같습니다). 134개국 통화를 같은 날 1:1로 금에 고정한다는 계획은 어떤 중앙은행·국제기구 문서에도 없습니다.',
      textEn: 'Of the 3 December EBS broadcast, the Fed/IRS shutdown, the arrest of 500,000 elites and a 1:1 gold standard across 134 countries, not one is confirmed by an official announcement or a primary document. “EBS” here is the Emergency Broadcast System of QFS/NESARA lore, which ended in the 1990s; the Emergency Alert System fills that role today. Korea’s EBS has announced no special broadcast for 3 December either — its schedule is ordinary. No central-bank or international-body document contains a plan to fix 134 currencies to gold at 1:1 on one day.'
    },
    {
      tag: '실제 키워드에 날짜만 갈아 끼운 NESARA/GESARA 서사',
      tagEn: 'The NESARA/GESARA story with real terms and a new date',
      text: '바젤 III, ILA(국제항만노동자협회) 파업, 블랙록은 실제로 존재하는 말입니다. 문제는 이런 실제 키워드를 NESARA/GESARA 음모론에 얹고 날짜만 바꿔 끼운다는 점입니다. NESARA는 1990년대 미국의 사적 정책 제안이었을 뿐 의회에 제출된 법안이 아니고, GESARA 역시 어느 나라에서도 법으로 통과된 적이 없습니다. 항만 노사협상이나 은행 자본규제는 해당 기관 공지와 1차 보도로 확인할 일이고, “코드 12.07” 같은 암호문은 근거가 아닙니다.',
      textEn: 'Basel III, an ILA (longshoremen’s union) strike and BlackRock are all real things. What the post does is bolt those real terms onto the NESARA/GESARA conspiracy and swap in a new date. NESARA was a private U.S. policy proposal in the 1990s that was never introduced in Congress, and GESARA has never passed into law anywhere. Port labor talks and bank capital rules are checked against the agencies’ own notices and primary reporting; a “code 12.07” is not evidence.'
    }
  ],
  sources: [
    {
      label: '검증 대상 원글 — @MrPool_QQ(12-02)',
      labelEn: 'The post being checked — @MrPool_QQ (Dec 2)',
      url: 'https://x.com/MrPool_QQ/status/2127926904975937719'
    },
    {
      label: '미 연방 회계연도 10-01~09-30 (31 U.S.C. § 1102)',
      labelEn: 'U.S. fiscal year, 1 Oct–30 Sep (31 U.S.C. § 1102)',
      url: 'https://www.law.cornell.edu/uscode/text/31/1102'
    },
    {
      label: 'EBS 편성표(12-03)',
      labelEn: 'EBS schedule (3 Dec)',
      url: 'https://www.ebs.co.kr/schedule?channelCd=tv&date=20261203&onor=tv'
    }
  ]
};

/**
 * 최신 팩트체크 블록 (2026-12-02 그 아래: 파이 재단 App Growth Initiative 최대 2,000만 Pi 공식 발표)
 *  · 그 아래로 12-02 162조 미래대응기금 → 12-01 FlappyPi → 11-30 CEX.IO·WLFI·USAID 순서 유지
 *  · 1차 원문 대조 원칙: 언론 보도가 아니라 재단 공식 블로그·코어팀 공지를 기준으로 삼는다
 *  · UI 규칙: 이중부정 금지(‘❌ 루머’ ✗ → ‘루머’), ‘✅ 팩트’ 유지, 결론 우선, 미확정 사항은 미확정으로 적는다
 *  · 거래소 시세·가격 전망은 넣지 않는다(파이 카페 시세 무언급 원칙).
 */
interface LatestFact {
  tag: string;
  tagEn: string;
  text: string;
  textEn: string;
}

interface CheckSource {
  label: string;
  labelEn: string;
  url: string;
  /** 출처 성격 — 값이 있을 때만 [1차]/[보도]/[데이터] 라벨을 붙인다(2026-12-23 P0-E). */
  kind?: 'primary' | 'secondary' | 'data';
  /** 발행일 (YYYY.MM.DD — 월까지만 확인되면 YYYY.MM) */
  date?: string;
  /** 이 출처를 마지막으로 확인한 날 (YYYY.MM.DD) */
  checkedAt?: string;
}

/** 게시 뒤의 정정·보강 기록 — CheckCard 가 「정정 전 → 정정 후」와 /corrections 링크를 그린다. */
interface CheckCorrection {
  date: string;
  kind: 'correction' | 'addition' | 'update';
  beforeKo?: string;
  afterKo?: string;
  beforeEn?: string;
  afterEn?: string;
  ko: string;
  en: string;
  /** 근거 커밋 (공개 저장소 osung02012-ai/kedheon-final) */
  commit?: string;
}

/** 하루치 팩트체크 블록 — 날짜·제목·루머·팩트·출처를 한 덩어리로 묶는다 */
interface CheckBlock {
  /** 공유용 주제 키 — `?topic=<slug>` / `#<slug>` 로 들어오면 이 카드의 전문이 펼쳐진다. */
  slug: string;
  /** 이 주제의 국가 — 포커스되면 상단 국가 탭도 이 값으로 맞춘다(글로벌 웹3 주제 = 'GLOBAL'). */
  country?: string;
  date: string;
  /** 내용을 마지막으로 보강·수정한 날 (2026-12-23 P0-E) */
  updatedAt?: string;
  /** 게시 후 정정·보강 기록 — 있으면 목록 행에 「정정 YYYY.MM.DD」 태그, 펼침 상단에 통지 블록 */
  corrections?: CheckCorrection[];
  title: string;
  titleEn: string;
  sub: string;
  subEn: string;
  /** 목록 카드에 보이는 결론 1~2줄 — 본문(sub)은 눌러서 펼쳤을 때만 보여 준다. */
  lead: string;
  leadEn: string;
  rumors: string[];
  rumorsEn: string[];
  facts: LatestFact[];
  sources: CheckSource[];
}

/**
 * 2026-12-02 — 파이 재단 App Growth Initiative · 최대 2,000만 Pi (공식 발표, 최상단)
 *  · 원문: minepi.com 에코시스템 서밋 Day 1(11-17) 공지 = “marketing budget of up to 20 million Pi,
 *    sponsored by the Pi Foundation” · 적격 KYC 파이오니어가 참여 앱 사용·초대 시 Pi 보상
 *    (초대한 사람·초대받은 사람 모두 가능, 재단 예산) · 개발사 자체 보상 재원 부담 없음
 *    · 앱 품질·유틸리티·실측 참여도 기준 배분 · 정확한 자격 요건·보상 단가는 추후 공지
 *  · 2,000만 Pi는 상한액(ceiling)이며 전원 지급·청구(claim)·에어드랍이 아니다.
 *  · 12-02 09:50 KST bsc.news → cryptonews.net 재보도로 확산, 코어팀 X 재강조로 재점화.
 *  · 로드맵 맥락: 2027 Q1 메인넷 Launchpad·DEX·AMM(11-27 코어팀 재확인), Pi Next 마감 2027-01-05 23:59 PST.
 *  · 시세·가격 전망은 싣지 않는다.
 */
const PI_GROWTH_CHECK: CheckBlock = {
  slug: 'pi-growth',
  country: 'GLOBAL',
  date: '2026.12.02',
  title: '[공식] 파이 재단 ‘App Growth Initiative’ 최대 2,000만 Pi 예산 배정',
  titleEn: '[Official] Pi Foundation Allocates Up to 20M Pi for App Growth Initiative',
  sub: '파이 재단이 생태계 앱 활성화를 위해 최대 2,000만 Pi 규모의 마케팅 예산을 걸었습니다. KYC 인증 파이오니어가 적격 앱을 쓰고 친구를 초대하면 재단 예산에서 직접 Pi 보상을 받는 구조이고, 개발사는 그 보상 재원을 자체 부담하지 않습니다. 다만 세부 자격 요건과 보상 단가는 아직 공지 전입니다 — “전원 지급”도 “청구 링크”도 아닙니다.',
  subEn: 'The Pi Foundation has put up a marketing budget of up to 20 million Pi to grow ecosystem apps. KYC-verified Pioneers can receive Pi directly from the Foundation-sponsored budget for using eligible apps and inviting others, and developers do not have to fund those rewards themselves. Exact eligibility rules and reward amounts are not announced yet — this is neither a payout to everyone nor a “claim” link.',
  lead: '파이 재단이 최대 2,000만 Pi 규모의 마케팅 예산을 공식 발표했습니다. 전원 지급 에어드랍도 청구(claim) 링크도 아니고, 자격 요건·보상 단가는 아직 미정입니다.',
  leadEn: 'The Pi Foundation announced a marketing budget of up to 20 million Pi. It is not an airdrop to everyone and not a claim link; eligibility and reward amounts are still unannounced.',
  rumors: [
    '“파이 재단이 2,000만 Pi를 파이오니어 전원에게 에어드랍한다 / 청구 링크로 받을 수 있다”',
    '“앱 보상금은 결국 개발사가 자기 Pi를 털어서 대주는 것”'
  ],
  rumorsEn: [
    '“The Pi Foundation is airdropping 20 million Pi to every Pioneer — you can claim it from a link.”',
    '“These app rewards are really the developer paying out of their own Pi.”'
  ],
  facts: [
    {
      tag: '공식 발표 — 규모와 배분 기준',
      tagEn: 'The official announcement — size and allocation',
      text: '파이 네트워크는 2026년 11월 17일 에코시스템 서밋 Day 1에서 ‘앱 성장 이니셔티브(App Growth Initiative)’를 발표했습니다. 재단(Pi Foundation)이 후원하는 최대 2,000만 Pi 규모의 마케팅 예산으로, 적격 개발사가 자기 앱의 완성도와 성과에 따라 이 예산의 일부를 지원받는 구조입니다. 배분은 앱 품질·유틸리티·실측 사용자 참여도를 기준으로 하고, 성과가 좋은 앱이 더 많은 지원을 받을 수 있습니다. 2,000만 Pi는 상한액이지 확정 지급액이 아니고, 개별 앱이나 개인에게 미리 배정된 금액도 아닙니다.',
      textEn: 'Pi Network announced the App Growth Initiative on Day 1 of the Ecosystem Summit, 17 November 2026. It is a marketing budget of up to 20 million Pi sponsored by the Pi Foundation, under which eligible developers can qualify for a portion of the budget based on the merit and performance of their apps. Allocation is based on app quality, utility and demonstrated user engagement, and stronger-performing apps may qualify for more support. The 20 million Pi is a ceiling, not a fixed payout, and not an amount pre-assigned to any app or person.'
    },
    {
      tag: '파이오니어 보상 — 구조는 정해졌고 단가는 미정',
      tagEn: 'Pioneer rewards — the structure is set, the amounts are not',
      text: '보상은 KYC 인증 파이오니어의 ‘적격 참여’에 붙습니다. 참여 앱을 쓰거나 다른 적격 KYC 파이오니어를 초대할 때, 초대한 사람과 초대받은 사람 모두 재단이 대는 예산에서 Pi를 받을 수 있습니다(재단이 든 공식 예시). 핵심은 개발사가 보상 재원을 자체 조달하지 않아도 된다는 점입니다 — 재단이 사용자 확보 비용을 대신 대고, 개발사는 이미 인증·메인넷 이전을 마친 실사용자에게 닿습니다. 다만 정확한 자격 요건, 1인당 보상 단가, 참여 앱 목록, 지급 일정은 모두 “추후 공지”입니다. 전원 지급 에어드랍도, 지갑을 연결해 받는 청구(claim) 구조도 아니므로 그런 페이지는 사기로 봐야 합니다.',
      textEn: 'Rewards attach to qualifying participation by KYC-verified Pioneers. When an eligible KYC-verified Pioneer uses a participating app or invites another eligible KYC-verified Pioneer, both the referrer and the new user can receive Pi from the Foundation-sponsored budget — the Foundation’s own example. The key point is that developers do not have to fund the rewards themselves: the Foundation covers user-acquisition costs, and developers reach already-verified, Mainnet-migrated users. Exact eligibility requirements, per-user reward amounts, the list of participating apps and the payout schedule are all “announced later.” This is not an airdrop to everyone and not a wallet-connect claim, so any page promising that is a scam.'
    },
    {
      tag: '왜 지금인가 — 실사용·유틸리티 기준으로 자원을 몰아준다',
      tagEn: 'Why now — resources go where usage and utility are',
      text: '같은 서밋에서 AI 보조 개발(개발자 웹 콘솔·MCP), Pi 구독 스마트컨트랙트, Pi 앱 디렉터리 개편(북마크·스테이킹 기반 노출 확대)이 함께 나왔고, Pi Next 해커톤(상금 20만 USDT, 접수 마감 2027년 1월 5일 오후 11시 59분 PST)이 진행 중입니다. 코어팀이 재확인한 2027년 1분기 메인넷 Launchpad·DEX·AMM 로드맵까지 놓고 보면 방향은 하나입니다 — 유저 리텐션과 실질 유틸리티가 붙은 앱에 생태계 자원을 몰아주는 것. 보상이 참여도에 연동되므로, 앱을 등록만 해 두는 것으로는 배분되지 않습니다.',
      textEn: 'The same summit introduced AI-assisted development (Developer Web Console and MCP), Pi subscription smart contracts and a redesigned Pi App Directory with more discovery surfaces (bookmarks, staking-based visibility), and the Pi Next hackathon is running (200,000 USDT prize pool, submissions close 5 January 2027, 11:59 PM PST). Set against the Q1 2027 Mainnet Launchpad, DEX and AMM roadmap the core team has reconfirmed, the direction is one: push ecosystem resources toward apps with real retention and real utility. Because rewards are tied to participation, merely having an app listed does not earn an allocation.'
    }
  ],
  sources: [
    {
      label: '파이 코어팀 X 공지(2,000만 Pi)',
      labelEn: 'Pi Core Team on X (20M Pi)',
      url: 'https://x.com/PiCoreTeam/status/2127808119908503828'
    },
    {
      label: '재단 공식 블로그 — 서밋 Day 1(11-17)',
      labelEn: 'Official blog — Summit Day 1 (Nov 17)',
      url: 'https://minepi.com/blog/ecosystem-summit-begins/'
    },
    {
      label: '재단 공식 블로그 — 서밋 총정리(11-24)',
      labelEn: 'Official blog — Summit recap (Nov 24)',
      url: 'https://minepi.com/blog/ecosystem-summit-recap/'
    },
    { label: 'Pi Next 공식 요강', labelEn: 'Pi Next official page', url: 'https://minepi.com/pi-next/' }
  ]
};

/**
 * 2026-12-01 — 162조 미래대응기금 여야 공방 (한국 정치·재정, 진영 무관 수치·원문 대조)
 *  · 2026-12-02 오전 갱신: 여야 원내대표 합의 — 정부안 대비 4.1조 순증(6.2조 감액·10.3조 증액),
 *    추가 국채 없이 미래대응기금 재원 충당 · 자체변경한도 30%→20% · 여유자금 국채상환 근거 신설
 *    · 지방재정 15.8조 지원 · 국고채 순증 발행 17.5조 축소 · 12월 2일 오후 6시 본회의 처리 예정
 *    (연합뉴스TV 속보 09:33 · 중앙일보 합의문 09:23 · 연합뉴스 속보 09:24·09:25)
 *  · 1차 원문 대조: 연합뉴스 예결소위(11-27) · 뉴스핌 예정처 분석(11-30) · 뉴시스 여야 공방(11-29)
 *    · 세계일보 예정처 토론회(11-02) · 매일경제 30% 조항(11-27)
 *  · 수치 정합성: 104.4조(적립) + 45.3625조(사업비) + 12.5조(국채 발행 축소) = 162.3조
 *    (사업비 45.3625조 중 26.4959조=58.4% 기존 이관·통폐합 / 예정처 순수 신규 18.9조 / 야당 집계 신규 79개 20.8조)
 *  · UI 규칙: 이중부정 금지(‘❌ 루머’ ✗ → ‘루머’), ‘✅ 팩트’ 유지, 결론 우선, 여야 양측 주장 병기
 *  · 바로 아래 카드(12-01 FlappyPi, 11-30 CEX.IO·WLFI·USAID)는 그대로 유지한다.
 */
const BUDGET_CHECK: CheckBlock = {
  slug: 'budget',
  country: 'KR',
  date: '2026.12.02',
  title: '162조 미래대응기금 여야 공방 — 원문·수치 대조',
  titleEn: 'FACT CHECK: The 162 Trillion Won Future Response Fund — Both Sides vs. the Numbers',
  sub: '162조3,000억의 구성을 숫자로 맞춰 봤습니다. “전액 백지 예산”이라는 지적도 “과거에도 하던 관행”이라는 반박도 각각 근거가 있고, 근거가 닿지 않는 범위도 분명합니다. 예산안은 12월 1일 본회의에 자동 부의됐고, 12월 2일 오전 여야가 극적 합의했습니다 — 정부안 대비 4조1,000억 원 순증(6조2,000억 원 감액·10조3,000억 원 증액)이고, 증액분은 추가 국채 발행 없이 미래대응기금 재원으로 충당하며, 같은 날 오후 6시 본회의에서 처리할 예정이었습니다. (미래대응기금 자체변경한도는 30%→20%로 축소·여유자금 국채 상환 근거 신설에 합의했고, 사업별 세부 조정 내역은 본회의 상정안 공개 후 확정됩니다.)',
  subEn: 'We put the make-up of the 162.3 trillion won fund against the numbers. The “blank-check budget” charge and the “we have always done this” reply each rest on evidence — and each stops short of where its side says it reaches. The bill was automatically tabled at the 1 December plenary; on the morning of 2 December the ruling and opposition parties reached a bipartisan deal — a net increase of 4.1 trillion won over the government draft (6.2 trillion cut, 10.3 trillion added), covered by Future Response Fund resources with no additional bond issuance — set for a 6 PM plenary vote today. (The fund’s self-adjustment limit is cut from 30% to 20% and a legal basis for using surplus funds to repay debt is created; line-item details will be fixed when the bill text is tabled at the plenary.)',
  lead: '정부안 162조3,000억은 사업비 45조3,625억 + 국채 발행 축소 12조5,000억 + 적립 104조4,000억입니다. 12월 2일 여야 합의로 4조1,000억 순증, 자체변경한도는 30%→20%로 줄었습니다.',
  leadEn: 'The 162.3tn won draft splits into 45.36tn of projects, 12.5tn of cut bond issuance and 104.4tn of reserves. The 2 December deal adds 4.1tn net and cuts the self-adjustment limit from 30% to 20%.',
  rumors: ['“162조 미래대응기금, 전액 백지 깜깜이 예산 vs 과거에도 다 하던 관행?”'],
  rumorsEn: ['“The 162 trillion won Future Response Fund: a blank-check budget from top to bottom — or just the usual practice?”'],
  facts: [
    {
      tag: '규모·구성 — 숫자부터',
      tagEn: 'The size and the make-up, first',
      text: '정부안 162조3,000억 원은 세 덩어리입니다. 내년 사업비 45조3,625억 원(청년 13조3,296억·성장동력 14조1,638억·지방 10조2,662억·교육·인재 7조6,029억), 국채 신규 발행 축소 12조5,000억 원, 여유자금 적립·운용 104조4,000억 원입니다. 사업비 가운데 26조4,959억 원(58.4%)은 다른 회계·기금에서 옮겨오거나 통폐합한 기존 사업으로, 16개 부처가 집행합니다. 국회예산정책처는 순수 신규사업을 18조9,000억 원으로 분석했고, 국민의힘은 신규 79개 사업 규모를 20조8,000억 원으로 집계합니다. 기획예산처는 104조4,000억 원을 적립하지 않으면 내년 지출 증가율이 27%를 넘는다고 설명합니다.',
      textEn: 'The government’s 162.3 trillion won plan has three parts: 45.36 trillion won of project spending next year (13.33 trillion for youth, 14.16 trillion for growth engines, 10.27 trillion for regions, 7.60 trillion for education and talent), 12.5 trillion won to cut new bond issuance, and 104.4 trillion won set aside as reserve funds. Of that project spending, 26.50 trillion won — 58.4% — is existing work moved over or merged in from other accounts and funds, carried out by 16 ministries. The National Assembly Budget Office puts genuinely new projects at 18.9 trillion won; the People Power Party counts 79 new projects worth 20.8 trillion won. The Ministry of Strategy and Finance says that without setting aside the 104.4 trillion, next year’s spending growth would exceed 27%.'
    },
    {
      tag: '야당 지적 중 확인된 사실',
      tagEn: 'What the opposition alleges — and what checks out',
      text: '11월 27일 예결위 예산소위에서 유상범 의원이 “예타 대상인데 예타를 받은 사업이 있나”라고 묻자 조용범 기획예산처 차관이 “없다”고 답했습니다. 국민의힘 예결소위 간사단은 신규 79개 중 51개 사업에 총사업비가 제시되지 않았고(내년 편성액 16조329억 원), 예타를 면제한 신규사업이 24개, 법률 제·개정이 먼저 필요한 사업이 13개(8조753억 원)라고 밝혔습니다. 국가재정법 개정안이 주요 항목 지출금액의 30%까지 국회 의결 없이 바꿀 수 있게 한 조항(사업비 기준 13조6,200억 원, 일반 사업성 기금은 20%)도 실제 조문입니다. 여당 안에서도 유사·중복 지적이 나왔습니다 — 김성회 의원은 “거의 겹치는, 그게 그거 같은 사업”이라고 했습니다.',
      textEn: 'At the budget subcommittee on 27 November, MP Yoo Sang-beom asked whether any project subject to a preliminary feasibility study had actually been through one; Vice Minister Cho Yong-beom of the Ministry of Strategy and Finance answered “none.” The People Power Party’s subcommittee members say 51 of the 79 new projects give no total project cost at all (16.03 trillion won budgeted next year), 24 new projects were exempted from the feasibility study, and 13 need a law passed or amended first (807.5 billion won). The clause in the National Finance Act amendment letting the government shift up to 30% of a major line item without a parliamentary vote — 13.62 trillion won of project spending, where ordinary project funds are capped at 20% — is real text. Criticism of overlapping projects also came from inside the ruling party: MP Kim Seong-hoi called them “almost the same project, one and the same.”'
    },
    {
      tag: '여당 반박 중 확인된 사실 — 그리고 남는 것',
      tagEn: 'What the ruling party says in reply — and what is left over',
      text: '민주당 전은수 원내대변인은 2014년도 예산에 먼저 반영되고 기초연금법이 그해 5월에야 통과된 기초연금, 2022년도 예산안의 지방소멸대응기금을 선 예산·후 입법 전례로 들었습니다. 두 사례 모두 실제로 있었던 일입니다. 162조 전체가 백지 지출이라는 표현도 104조4,000억 원 적립분과 26조5,000억 원 기존 사업 이관분을 감안하면 과장입니다. 다만 두 전례는 제도 하나에 대한 예산이었고, 이번은 130여 개 사업을 한 기금에 담는 구조입니다. 남은 쟁점은 셋이었습니다 — 줄어든 지방교부세 보전, 초과세수·여유자금의 국채 상환 근거, 정부 자체 변경 한도. 12월 2일 오전 원내대표 합의문에서 셋 다 절충점이 잡혔습니다: 지방재정 보강 15조8,000억 원 지원(정부안 5조 원+올해 초과세수 10조8,000억 원, 교부세로 배분), 여유자금 국채 상환 근거 신설, 자체변경한도 30%→20% 축소. 국고채 순증 발행도 정부안 12조5,000억 원 감축에 5조 원을 더해 17조5,000억 원 줄이기로 했습니다. 사업별 세부 조정 내역은 본회의 상정안에서 확정됩니다.',
      textEn: 'Democratic Party spokesperson Chun Eun-soo cited two precedents for budgeting first and legislating later: the basic pension, funded in the 2014 budget while its law passed only in May 2014, and the 2022 regional-extinction response fund. Both did happen. Reading the whole 162 trillion as blank-check spending is also an overstatement once the 104.4 trillion reserve and the 26.5 trillion of transferred existing work are counted. The difference is that each precedent was one scheme, while this is about 130-odd projects inside a single fund. Three issues remained — compensating the cut in local government grants, a legal basis for using surplus tax and reserves to repay debt, and the government’s own change limit. All three found a compromise in the floor leaders’ agreement on the morning of 2 December: 15.8 trillion won of support for local finances (5 trillion in the government draft plus 10.8 trillion of this year’s excess tax revenue, distributed as grants), a legal basis for using surplus funds to repay debt, and the self-adjustment limit cut from 30% to 20%. Net government bond issuance is also to fall by 17.5 trillion won — the 12.5 trillion already in the draft plus 5 trillion more. Line-item details will be fixed in the bill tabled at the plenary.'
    }
  ],
  sources: [
    { label: '연합뉴스TV 여야 합의 속보(12-02)', labelEn: 'Yonhap News TV, budget deal (Dec 2)', url: 'https://www.yonhapnewstv.co.kr/news/MYH20261202093315lIl' },
    { label: '중앙일보 합의문(12-02)', labelEn: 'JoongAng Ilbo, agreement (Dec 2)', url: 'https://www.joongang.co.kr/article/25483816' },
    { label: '연합뉴스 예결소위(11-27)', labelEn: 'Yonhap, budget subcommittee (Nov 27)', url: 'https://www.yna.co.kr/view/AKR20261127134751001' },
    { label: '뉴스핌 예산정책처 분석(11-30)', labelEn: 'Newspim on the budget office analysis (Nov 30)', url: 'https://www.newspim.com/news/view/20261130001097' },
    { label: '뉴시스 여야 공방(11-29)', labelEn: 'Newsis on the two parties’ clash (Nov 29)', url: 'https://www.newsis.com/view/NISX20261129_0003887763' },
    { label: '세계일보 예정처 토론회(11-02)', labelEn: 'Segye Ilbo, budget office forum (Nov 2)', url: 'https://www.segye.com/newsView/20261102516200' },
    { label: '매일경제 30% 조항(11-27)', labelEn: 'Maeil Business on the 30% clause (Nov 27)', url: 'https://www.mk.co.kr/news/economy/12220443' }
  ]
};

/** 2026-12-01 — FlappyPi 개발 중단과 Pi 생태계 빌더 선별 (바로 아래 카드로 유지) */
const FLAPPYPI_CHECK: CheckBlock = {
  slug: 'flappypi',
  country: 'GLOBAL',
  date: '2026.12.01',
  title: 'FlappyPi 개발 중단 · Pi 생태계 빌더 선별 — 원문 대조',
  titleEn: 'FACT CHECK: FlappyPi Stops Building — and Who Keeps Building on Pi',
  sub: '게임 하나가 개발을 접었습니다. 생태계 전체가 멈춘 것은 아니고, 남는 프로젝트와 접는 프로젝트를 유저와 실사용이 갈랐습니다.',
  subEn: 'One game team walked away. The ecosystem did not stop — real users and real use decided which projects stay.',
  lead: 'FlappyPi 한 팀의 개발 중단을 “Pi 생태계 전체 붕괴”로 읽는 것은 과장입니다. 유저와 실사용이 붙은 프로젝트는 같은 시기에도 계속 돌아갑니다.',
  leadEn: 'Reading one team’s shutdown as “the whole Pi ecosystem collapsing” is an overstatement — projects with real users kept running at the same time.',
  rumors: ['“FlappyPi 개발 중단 = Pi 생태계 전체 붕괴 및 빌더 이탈?”'],
  rumorsEn: ['“FlappyPi shutting down means the whole Pi ecosystem is collapsing and builders are leaving.”'],
  facts: [
    {
      tag: 'FlappyPi — 팀이 직접 밝힌 중단 사유',
      tagEn: 'FlappyPi — the team’s own reasons',
      text: 'FlappyPi 팀(@flappypi_com)이 2026년 11월 30일 13시 5분(KST) “FlappyPi: It’s Time to Say Goodbye” 공지를 올리고 개발 중단을 알렸습니다. 팀이 밝힌 사유는 세 가지입니다 — ① 커뮤니티가 이런 종류의 앱·게임에 꾸준하고 진짜인 관심을 보이지 않았다 ② Pi 생태계 안에서 공식 승인과 통합으로 가는 경로가 보이지 않는다 ③ 독립 개발자의 성장 기회에 대한 불확실성이 크다. 채택 가능성이 없는 프로젝트에 시간·비용·노력을 계속 넣는 것은 더 이상 의미가 없다고 마무리했습니다. 지난 9월 테스트넷 베타로 공개된 뒤 메인넷 앱 목록 승인을 기다리던 단계의 결정입니다.',
      textEn: 'The FlappyPi team (@flappypi_com) posted “FlappyPi: It’s Time to Say Goodbye” on 30 November 2026 at 13:05 KST and announced it is discontinuing development. Its stated reasons are three: (1) it has not seen genuine, sustained community interest in this kind of app or game; (2) it sees no clear path to official approval and integration within the Pi ecosystem; (3) there is significant uncertainty about growth opportunities for independent developers. It concluded that investing more time, money and effort in a project with no realistic prospect of adoption no longer makes sense. The app had been public as a Testnet beta since September and was waiting on a Mainnet app-listing decision.'
    },
    {
      tag: '같은 시기, 계속 돌아가는 쪽',
      tagEn: 'Meanwhile, the ones still running',
      text: '같은 생태계에서 실사용과 유저 순환이 붙은 앱들은 그대로 돌아갑니다. BNPi는 자체 집계로 BoPi World 이용자 약 15,000명, 이용자 간 집·가구 거래 600여 건, NFT 거래 993건에 34,000+ Pi가 오갔다고 밝혔고 2026년 11월 초 테스트넷에서 파이 메인넷으로 옮겼습니다. Pi 재단의 Pi Next 해커톤도 예정대로 진행 중입니다 — 상금 200,000 USDT, 최대 2,000만 Pi 규모의 마케팅 지원, 접수 마감은 2027년 1월 5일 오후 11시 59분(PST)입니다.',
      textEn: 'In the same ecosystem, apps carrying real usage and user circulation keep running. BNPi reports about 15,000 BoPi World players in its own count, roughly 600 player-to-player home and furniture trades, and 993 NFT sales with 34,000+ Pi exchanged, and it moved from Testnet to Pi Mainnet in early November 2026. The Pi Foundation’s Pi Next hackathon is running as planned: a 200,000 USDT prize pool, up to 20 million Pi of marketing support, and a submission deadline of 11:59 PM PST on 5 January 2027.'
    },
    {
      tag: '결론 — 전체 중단이 아니라 선별',
      tagEn: 'The conclusion — a sorting, not a shutdown',
      text: '정리하면 FlappyPi 한 팀의 개발 중단을 “Pi 생태계 전체 붕괴 · 빌더 이탈”로 읽는 것은 과장입니다. 지금 벌어지는 일은 유저 리텐션과 실질 유틸리티가 붙은 프로젝트와 그렇지 않은 프로젝트가 갈리는 옥석 가리기입니다. 다만 FlappyPi가 남긴 지적 — 독립 개발자에게 승인 경로와 피드백이 불투명하다 — 은 팀 하나의 불만이 아니라 생태계가 답해야 할 과제입니다.',
      textEn: 'In short, reading one team’s decision as “the whole Pi ecosystem is collapsing and builders are leaving” is an overstatement. What is happening is a sorting: projects with real users and real utility carry on, the rest do not. Still, the point FlappyPi leaves behind — that approval paths and feedback for independent developers are opaque — is not one team’s complaint but a question the ecosystem has to answer.'
    }
  ],
  sources: [
    {
      label: 'FlappyPi 공식 공지(11-30)',
      labelEn: 'FlappyPi notice (Nov 30)',
      url: 'https://x.com/flappypi_com/status/2127252771355168940'
    },
    { label: 'BSCNews 보도(11-30)', labelEn: 'BSCNews report (Nov 30)', url: 'https://x.com/BSCNews/status/2127408398698258727' },
    { label: 'Pi Next 공식 요강', labelEn: 'Pi Next official page', url: 'https://minepi.com/pi-next/' },
    {
      label: 'BNPi 자체 집계(@SK_devStudios)',
      labelEn: 'BNPi’s own figures (@SK_devStudios)',
      url: 'https://x.com/SK_devStudios'
    }
  ]
};

/** 2026-11-30 — CEX.IO 파이 상장폐지 · WLFI 급락/USD1 디페깅 · USAID Files (바로 아래 카드로 유지) */
const CEXIO_CHECK: CheckBlock = {
  slug: 'cexio',
  country: 'GLOBAL',
  date: '2026.11.30',
  title: 'CEX.IO 파이 상폐 · WLFI 급락 · USAID Files — 3건 원문 대조',
  titleEn: 'FACT CHECK: CEX.IO Pi Delisting · WLFI Crash · USAID Files',
  sub: '거래소 한 곳의 정리, 토큰 하나의 급락, 사이트 하나의 공개. 셋 다 “전체 붕괴”나 “언론 매수”로 읽히지만 1차 원문은 다릅니다.',
  subEn: 'One exchange winding down, one token crashing, one site publishing its files. Each reads as a total collapse or a bought press — the primary documents say otherwise.',
  lead: '거래소 한 곳의 자체 심사 상폐, 레버리지가 겹친 급락, 248건 문서 공개 — 셋 다 “전체 붕괴”·“언론 매수”로 읽히지만 1차 원문은 다릅니다.',
  leadEn: 'One exchange’s own review, a crash built on leverage, 248 files published — none of them the “total collapse” or “bought press” the posts describe.',
  rumors: [
    '“CEX.IO 상장폐지 공지로 파이 네트워크 전체가 중단되고 전 거래소에서 퇴출된다”',
    '“WLFI 급락은 단순한 시장 약세일 뿐이고, USD1은 영구히 붕괴했다”',
    '“USAID가 로이터·AP·NYT 등 주류 언론에 수백만 달러를 직접 지급해 여론을 샀다”'
  ],
  rumorsEn: [
    '“CEX.IO’s Pi delisting notice means the whole Pi Network stops and Pi is kicked off every exchange.”',
    '“The WLFI drop is just a broad market decline, and USD1 has collapsed for good.”',
    '“USAID paid Reuters, AP, the NYT and other mainstream outlets millions directly to buy coverage.”'
  ],
  facts: [
    {
      tag: 'CEX.IO — 거래소 1곳의 자체 심사',
      tagEn: 'CEX.IO — one exchange’s own review',
      text: 'CEX.IO는 유동성·규제 준수·플랫폼 품질 기준에 따른 자체 자산 재심사 결과 파이를 2027년 1월 11일 상장폐지한다고 공지했습니다. 일정은 2026년 11월 26일 신규 매수·현물 거래 중단(매도·출금·주문 취소만 가능), 12월 24일 거래 종료와 미체결 주문 자동 취소, 12월 28일~2027년 1월 11일 잔여 물량 시장가 USDC 자동 전환 후 최종 제거입니다. 파이 메인넷 운영이나 다른 거래소, 생태계 로드맵과는 무관한 그 거래소 한 곳의 조치입니다.',
      textEn: 'CEX.IO announced that, following its own asset review against liquidity, regulatory compliance and platform-quality standards, it will delist Pi on 11 January 2027. Its timeline: purchases and spot trading suspended on 26 November 2026 (sell, withdraw and cancel only), trading ends with all open orders cancelled on 24 December, and balances left between 28 December and 11 January are converted to USDC at the prevailing market rate before final removal. This is one exchange’s step; Pi Mainnet, other exchanges and the ecosystem roadmap are unaffected.'
    },
    {
      tag: 'WLFI — 레버리지가 겹친 급락',
      tagEn: 'WLFI — a crash built on leverage',
      text: '단순한 시장 약세가 아니라 구조적 레버리지가 겹친 급락입니다. 월드리버티파이낸셜은 4월 자체 발행 WLFI를 담보로 디파이 대출 프로토콜에서 7,500만 달러 규모 스테이블코인을 차입했습니다. 11월 27~28일에는 담보 방어를 위해 보유 ETH 약 2,000만 달러어치를 손실을 감수하고 매도해 부채를 상환했고, 같은 시기 바이낸스 무기한 선물 시장의 자동청산(ADL)이 겹치며 WLFI가 하루 만에 절반 넘게 밀렸습니다. USD1은 한때 1달러를 6%가량 밑돌았다가 수 시간 만에 1달러 부근으로 회복했으며, 발행사는 준비자산이 별도 보관된 1:1 담보이고 담보·부채 축소를 진행 중이라고 밝혔습니다.',
      textEn: 'This was not a plain market slide but structural leverage unwinding. In April, World Liberty Financial borrowed 75 million dollars in stablecoins against WLFI it issues, using a DeFi lending protocol. On 27–28 November it sold about 20 million dollars of treasury ETH at a loss to pay down debt and defend that collateral, while auto-deleveraging (ADL) hit Binance perpetual futures at the same time — WLFI fell by more than half in a day. USD1 briefly traded about 6% below one dollar and recovered to around par within hours; the issuer says its reserves are held separately as 1:1 backing and that it is cutting collateral and debt.'
    },
    {
      tag: 'USAID Files — 248건 공개, 결론은 따로',
      tagEn: 'USAID Files — 248 files, a different conclusion',
      text: '재개설된 usaid.gov 최상단에 2021~2024년 해외 허위정보 대응 사업 문서, 메타·유튜브·구글 등 기술기업 접촉 기록, FOIA 대응용 내부 법무 코칭 자료 등 248개 파일(문서 242·영상 3·스프레드시트 3)이 실제로 공개된 것은 사실입니다. 그러나 로이터·AP·NYT 등 주류 언론에 수백만 달러를 직접 지급해 여론을 샀다는 주장은 별개 예산이 섞인 과장입니다. 로이터 관련 900만 달러는 국방부 DARPA가 뉴스 부문이 아닌 자회사 TRSS에 지급한 계약이고, NYT·AP·폴리티코 등으로 흘러간 돈은 각 부처가 산 구독료 계약입니다. USAID가 언론사에 여론을 만들 목적의 직접 자금을 줬다는 근거는 이 파일들에 없습니다.',
      textEn: 'It is true that the reopened usaid.gov now publishes 248 files — 242 documents, three videos and three spreadsheets — covering 2021–2024 counter-disinformation programmes, contacts with Meta, YouTube and Google, and internal legal coaching for FOIA responses. The viral claim that USAID paid millions directly to Reuters, AP, the NYT and others to buy coverage is an overstatement stitched from separate budgets: the 9 million dollars around Reuters is a Defense Department (DARPA) contract with its subsidiary TRSS, not its newsroom, and the money reaching the NYT, AP and Politico is subscription purchasing by individual agencies. The files contain no evidence of USAID direct funding to shape coverage.'
    }
  ],
  sources: [
    {
      label: 'CEX.IO 공지(2027-01-11 상폐)',
      labelEn: 'CEX.IO notice (delisting Jan 11, 2027)',
      url: 'https://support.cex.io/en/articles/18594237-pi-delisting-notice-january-11-2027'
    },
    {
      label: '더블록 WLFI 급락·USD1 이탈(11-28)',
      labelEn: 'The Block on the WLFI crash (Nov 28)',
      url: 'https://www.theblock.co/news/defi/2026-11-28-wlfi-plunges-to-record-low-as-trump-backed-project-props-up-loan-on-protocol-co-founded-by-its-cto-447602'
    },
    { label: 'USAID Files 공개 페이지', labelEn: 'USAID Files page', url: 'https://www.usaid.gov/' },
    {
      label: '보스턴리포트 248건 집계',
      labelEn: 'The Boston Report file count',
      url: 'https://thebostonreport.com/2026/11/24/usaid-files-disinformation-meta-youtube-google/'
    },
    {
      label: 'FactCheck.org 정부 구독료 검증',
      labelEn: 'FactCheck.org on the subscriptions',
      url: 'https://www.factcheck.org/2025/02/trump-online-posts-misrepresent-government-subscriptions-to-news-services/'
    }
  ]
};

/**
 * 2026-12-05 — 마틴 슈크렐리 “OpenAI P=BQP 증명 · P-256 돌파” 루머 (최상단)
 *  · 원글: 2026-12-04 19:54 UTC 슈크렐리 X(2128941103760220336) — 익명 소식통만 인용, 논문·알고리즘 없음
 *    (같은 내용을 그가 운영하는 Godel Terminal 피드에도 게시 / “2 stories”로 후속 재구성)
 *  · 공식 부인: 댄 로버츠(OpenAI 연구원) 12-04 23:33 UTC “Can confirm we do not have this result”
 *    (x.com/danintheory/status/2128996152158904401) · 마크 첸(OpenAI 최고연구책임자·CRO) 12-05 01:57 UTC
 *    “@OpenAI hasn't proved P=BQP” (x.com/markchen90/status/2129032404861907422)
 *  · 유포자 시인: “i don't even know what these letters or ‘complexity classes’ mean.
 *    i woke up, got a phone call, and reported what i heard.”
 *  · 곡선: P-256(secp256r1, TLS·패스키) ≠ 비트코인 서명 곡선 secp256k1. 한쪽 약점이 다른 쪽에 자동 이전되지 않는다.
 *  · 별개 사실: 2026-12-05 OpenAI·앤트로픽 공동성명 — “미공개 모델 시험 중 현용 암호 일부의 약점을 각각 발견,
 *    수학에 원래부터 있던 약점, NIST PQC 표준과 무관, 대중에 즉각적 위협 아님, 방법·시점 비공개.”
 *    → P=BQP와는 다른 사안이며, 이 구분을 카드에서 빼면 카드 자체가 틀린 말이 된다.
 *  · UI 규칙: 이중부정 금지(‘❌ 루머’ ✗ → ‘루머’), ‘✅ 팩트’ 유지, 결론 우선, 거래소 시세·가격 숫자 없음.
 */
const OPENAI_PBQP_CHECK: CheckBlock = {
  slug: 'openai-pbqp-2026',
  country: 'GLOBAL',
  date: '2026.12.05',
  title: '[루머 팩트체크] “OpenAI가 P=BQP를 증명해 암호가 뚫렸다” — OpenAI 공식 부인, 지목된 P-256도 비트코인 곡선이 아니다',
  titleEn: '[Fact-Check] “OpenAI Proved P=BQP and Broke Encryption” — OpenAI Denies It, and the Named P-256 Curve Is Not Bitcoin’s',
  sub: '결론부터: OpenAI가 P=BQP를 증명했다는 주장은 사실이 아닙니다. OpenAI 최고연구책임자(CRO) 마크 첸과 연구원 댄 로버츠가 각각 X에 “증명한 적도, 그 결과도 없다”고 공식 부인했고, 논문도 알고리즘도 코드도 공개된 것이 없습니다. 루머가 지목한 P-256은 웹·패스키용 곡선으로 비트코인 서명 곡선(secp256k1)과 다른 곡선입니다. 유포자 마틴 슈크렐리 본인도 “그 글자와 복잡도 클래스가 무슨 뜻인지도 모른다, 전화를 받고 들은 대로 올렸다”고 밝혔습니다. 다만 12월 5일 OpenAI·앤트로픽 공동성명은 “현용 암호 일부에서 약점을 발견했다”고 따로 확인했습니다 — 그것은 P=BQP가 아니고, 대중에 즉각적 위협도 아니며, 내용은 아직 비공개입니다.',
  subEn: 'Bottom line: OpenAI has not proved P=BQP. Its chief research officer Mark Chen and its scientist Dan Roberts each said so on X — no proof, no result — and no paper, algorithm or code has appeared. The P-256 curve named in the rumour is the one behind web certificates and passkeys, not the secp256k1 curve Bitcoin signs with. The person who spread it, Martin Shkreli, has since said he does not know what the letters or “complexity classes” mean and simply reported a phone call. Separately, a 5 December joint statement from OpenAI and Anthropic confirms the two labs found weaknesses in some cryptography in use today — not P=BQP, not an immediate threat to the public, and not disclosed in detail.',
  lead: 'OpenAI가 P=BQP를 증명했다는 주장은 사실이 아닙니다 — 회사가 공식 부인했고 논문·알고리즘·코드가 없으며, 지목된 P-256도 비트코인 곡선(secp256k1)이 아닙니다. 다만 12월 5일 OpenAI·앤트로픽의 “현용 암호 약점 발견” 공동성명은 P=BQP와 다른 사안입니다.',
  leadEn: 'OpenAI has not proved P=BQP — the company denies it, no paper or code exists, and the P-256 curve named is not Bitcoin’s secp256k1. A separate 5 December lab statement does confirm other weaknesses.',
  rumors: [
    '“OpenAI가 일반 컴퓨터로 양자 문제를 푸는 P=BQP를 증명해 미 정보당국에 넘겼고, P-256 곡선까지 실제로 뚫렸다 → 비트코인·지갑의 암호 보안이 무너졌으니 지금 대응해야 한다” — 12월 4일 X에서 퍼진 주장'
  ],
  rumorsEn: [
    '“OpenAI proved P=BQP — an ordinary computer solving what a quantum computer can — and handed it to U.S. intelligence, and the P-256 curve has been practically broken, so Bitcoin and wallet encryption are finished — act now.” — the claim that spread on X on 4 December'
  ],
  facts: [
    {
      tag: '① OpenAI 공식 부인 — “증명한 적도, 그 결과도 없다”',
      tagEn: '① OpenAI’s denial — no proof, no result',
      text: '2026년 12월 4일 23시 33분(UTC), OpenAI 연구원 댄 로버츠가 X에 “우리가 이 결과를 갖고 있지 않음을 확인한다(Can confirm we do not have this result)”고 썼습니다. 이어 12월 5일 01시 57분(UTC), OpenAI 최고연구책임자(CRO) 마크 첸이 슈크렐리의 원글을 인용해 “@OpenAI는 P=BQP를 증명하지 않았다(@OpenAI hasn’t proved P=BQP)”고 회사 입장을 밝혔습니다. 첸은 같은 글에서 “이 루머가 양자내성암호로의 전환을 서두르라는 미 정부 지침을 덮어서는 안 된다”고 덧붙였습니다. 증명 논문도, 프리프린트도, 알고리즘도, 실행 코드도 공개된 것이 없습니다. 슈크렐리는 이후 “OpenAI 소속은 아니지만 OpenAI와 관련된 수학자”가 증명했다는 다른 버전을 냈지만, 그 수학자의 이름도 근거도 내놓지 않았습니다.',
      textEn: 'At 23:33 UTC on 4 December 2026, OpenAI scientist Dan Roberts wrote on X: “Can confirm we do not have this result.” At 01:57 UTC on 5 December, chief research officer Mark Chen quoted Shkreli’s original post and stated the company position: “@OpenAI hasn’t proved P=BQP.” In the same post Chen added that the rumour “shouldn’t drown out guidance from the US government to speed up the move to post-quantum cryptography.” No proof, preprint, algorithm or runnable code has been published. Shkreli later offered a different version — that the proof came from a mathematician affiliated with OpenAI but not employed there — without naming the person or giving any evidence.'
    },
    {
      tag: '② 곡선이 다르다 — 지목된 P-256은 비트코인이 쓰는 곡선이 아니다',
      tagEn: '② The curve is the wrong one — P-256 is not Bitcoin’s curve',
      text: '루머가 “실질적인 돌파(practical break)가 있었다”고 지목한 P-256(secp256r1)은 TLS·웹 인증서·애플 시큐어 인클레이브·패스키에서 쓰는 미국 NIST 타원곡선입니다. 비트코인과 이더리움은 다른 곡선(secp256k1)으로 ECDSA·슈노어 서명을 합니다. 한 곡선의 약점이 다른 곡선의 약점으로 자동 이전되지 않으며, 그 P-256의 돌파조차 공개된 증거가 없습니다. “비트코인이 P-256으로 서명한다”는 전제 자체가 틀린 것이 이 루머의 핵심 오류입니다. 비트코인 키를 깨려면 secp256k1에 대한 구체적이고 빠른 절차가 필요한데, 이를 보여준 자료는 아무도 내놓지 않았습니다.',
      textEn: 'The P-256 curve (secp256r1) that the rumour said had suffered a “practical break” is the NIST curve behind TLS, web certificates, Apple’s Secure Enclave and passkeys. Bitcoin and Ethereum sign with a different curve, secp256k1 (ECDSA and Schnorr). A weakness in one curve does not carry over to the other, and even the claimed P-256 break has no published evidence. The core error in the rumour is the premise that Bitcoin signs on P-256. Breaking Bitcoin keys would require a concrete, fast procedure against secp256k1, and nobody has produced one.'
    },
    {
      tag: '③ 유포자 본인 시인 — “그 글자 뜻도 모르고, 전화로 들은 걸 올렸다”',
      tagEn: '③ The poster’s own admission — a phone call, not a proof',
      text: '슈크렐리는 비판에 답하는 X 글에서 “나는 이 글자들이나 ‘복잡도 클래스(complexity classes)’가 무슨 뜻인지도 모른다. 아침에 일어나 전화를 한 통 받고 들은 것을 그대로 올렸다(i don’t even know what these letters or ‘complexity classes’ mean. i woke up, got a phone call, and reported what i heard)”고 밝혔습니다. 원글은 익명 소식통만 인용했고, 그가 운영하는 데이터 플랫폼 피드와 X에 같은 내용이 올라갔습니다. 이 주장은 12월 2일 NSA·CISA·백악관 국가사이버국장실(ONCD) 공동성명 이후 이어진 양자 공포 국면에 얹혀 퍼졌고, 시장이 이미 약해진 상태에서 강제청산과 겹쳤습니다.',
      textEn: 'Replying to a critic on X, Shkreli wrote: “i don’t even know what these letters or ‘complexity classes’ mean. i woke up, got a phone call, and reported what i heard.” His original posts cited unnamed sources only, and the same lines ran on the feed of the data platform he runs as well as on X. The claim spread on top of the quantum scare that followed the 2 December joint statement by the NSA, CISA and the White House cyber office, into a market that was already weak, where forced liquidations did the rest.'
    },
    {
      tag: '④ 별개 사실 — 두 연구소는 “다른” 약점을 확인했다(12-05)',
      tagEn: '④ A separate fact — the labs did confirm other weaknesses (5 Dec)',
      text: '루머와 별개로, 2026년 12월 5일 OpenAI와 앤트로픽은 공동성명을 내고 “미공개 모델을 시험하는 과정에서 두 회사 연구자가 각각, 인터넷을 지키는 암호 일부에서 약점을 발견했다”고 밝혔습니다. 성명은 그 약점이 수학 자체에 원래부터 있던 것이고 NIST 양자내성암호 표준에는 영향이 없으며 “대중에 즉각적인 위협은 아니다(aren’t an immediate threat to the public)”라고 명시했습니다. 두 회사는 발견을 미 정부에 보고했고, 방법과 발견 시점은 공개하지 않고 있습니다. 이것은 P=BQP가 아니고, 어떤 암호가 어떻게 약한지도 아직 공개되지 않았습니다. 그래서 “P=BQP 루머는 사실이 아니다”와 “암호 연구에 새로운 발견이 없다”는 서로 다른 말입니다.',
      textEn: 'Separately from the rumour, OpenAI and Anthropic issued a joint statement on 5 December 2026 saying that, while testing unreleased models, researchers at the two companies “separately found weaknesses in some of the cryptography that protects the internet.” The statement says the weaknesses are in the underlying mathematics and have always existed, that they do not affect NIST’s post-quantum standards, and that they “aren’t an immediate threat to the public.” Both companies reported the findings to the U.S. government and are not publishing their methods or exact discovery timelines. This is not P=BQP, and which cryptography is affected, and how, has not been disclosed. So “the P=BQP rumour is false” and “there are no new findings in cryptography” are two different statements.'
    },
    {
      tag: '⑤ 그래서 지금 할 일 — 루머가 부르는 행동이 곧 위험이다',
      tagEn: '⑤ What to do now — the action the rumour asks for is the risk',
      text: '개인이 루머를 근거로 당장 급히 바꿀 것은 없습니다. 위험한 것은 그 공포를 파는 쪽입니다 — “양자 대응”이라며 자금을 특정 주소로 옮기라고 하거나, 지갑 업그레이드·인증을 이유로 시드 구문(24단어)·프라이빗 키를 입력하라는 메시지·광고·사칭 사이트는 전부 사기입니다. 12월 5일 공동성명도 “방법을 공개하지 않는다”고 밝혔으므로, 구체적 취약점과 대응법을 안다고 주장하는 개인·단체는 근거가 없습니다. 새 소식은 OpenAI·앤트로픽 공식 발표와 NIST·NSA 공지로 확인하고, 시장 가격의 급등락만으로 사실 여부를 판단하지 않는 것이 이번 사안의 교훈입니다.',
      textEn: 'There is nothing an individual needs to change today on the strength of the rumour. The danger is the side selling that fear: messages, ads and copycat sites that tell you to move funds to a particular address “for quantum readiness,” or to enter your seed phrase or private key to “upgrade” or “verify” a wallet, are all scams. The 5 December statement says the companies are not publishing their methods, so anyone claiming to know the specific vulnerability and its fix has no basis. Check new developments against official OpenAI, Anthropic, NIST and NSA releases, and do not treat a price swing as proof of a technical claim.'
    }
  ],
  sources: [
    {
      label: 'Yahoo Finance — 비트코인 급락과 OpenAI 루머(12-05)',
      labelEn: 'Yahoo Finance — the sell-off and the OpenAI rumour (5 Dec)',
      url: 'https://finance.yahoo.com/technology/article/bitcoin-crashes-below-42000-as-quantum-stocks-big-week-runs-into-an-openai-rumor-014623435.html'
    },
    {
      label: 'ApeX Insight — 양자 공포가 비트코인을 떨어뜨렸나(12-05)',
      labelEn: 'ApeX Insight — did quantum fear crash Bitcoin? (5 Dec)',
      url: 'https://www.apex.exchange/blog/detail/did-quantum-fear-really-crash-bitcoin'
    },
    {
      label: 'OpenAI·앤트로픽 공동성명(12-05)',
      labelEn: 'OpenAI and Anthropic joint statement (5 Dec)',
      url: 'https://openai.com/index/joint-statement-recent-advances-cryptography/'
    },
    {
      label: '댄 로버츠 X — “그 결과 없다”(12-04)',
      labelEn: 'Dan Roberts on X — “we do not have this result” (4 Dec)',
      url: 'https://x.com/danintheory/status/2128996152158904401'
    },
    {
      label: '마크 첸 X — “P=BQP 증명한 적 없다”(12-05)',
      labelEn: 'Mark Chen on X — “hasn’t proved P=BQP” (5 Dec)',
      url: 'https://x.com/markchen90/status/2129032404861907422'
    },
    {
      label: '슈크렐리 원글·해명 X(12-04)',
      labelEn: 'Shkreli’s original post and walk-back on X (4–5 Dec)',
      url: 'https://x.com/MartinShkreli/status/2128941103760220336'
    }
  ]
};

/**
 * 2026-12-07 — “2027년 1월 1일 중국 디지털 위안 전면 강제·현금 폐지” 루머 (최상단)
 *  · 1차 원문: 인민은행(PBOC) 《디지털 위안화 관리·서비스 체계 및 관련 금융 인프라 건설을 강화하기 위한 행동방안》
 *    — 2025-12-29 루레이 부행장 기고로 발표, **2026-01-01 시행**(2027-01-01 아님).
 *    내용 = 디지털 현금 1.0(무이자·중앙은행 부채) → 디지털 예금 화폐 2.0(상업은행 부채·이자·예금보험·지준 대상).
 *  · 현금: 인민은행·국가발개위·금융감독총국 공고〔2025〕제29호 《인민폐 현금 수취 및 서비스 규정》
 *    2025-11-27 발표 → **2026-02-01 시행**. 제3조 현금 거부 금지, 제15조 신고, 제16조 처벌 공시.
 *  · 자동 전환: 비은행 결제기관(위챗·알리페이)이 다루는 e-CNY는 고객이 자기 은행예금으로 직접 교환한 것만 해당,
 *    결제기관 부채로 100% 중앙은행 예치. 일괄 자동 전환 공고 없음.
 *  · 규모: 2025-11말 누적 34.8억 건·16.7조 위안, 개인지갑 2.3억·법인 1,884만.
 *    비은행 네트워크 결제 2025 3분기 한 분기 85.28조 위안(6년 누적의 5배 이상).
 *  · 2027년에 시행되는 중국 규정은 ‘블록체인 기반 디지털 신원’ 규정(2027-03-01) — 통화와 별개.
 *  · UI 규칙: 이중부정 금지(‘❌ 루머’ ✗ → ‘루머’), ‘✅ 팩트’ 유지, 결론 우선. 시세·가격 없음.
 */
const ECNY_2027_CHECK: CheckBlock = {
  slug: 'ecny-2027-rumor-2026',
  country: 'GLOBAL',
  date: '2026.12.07',
  title: '[루머 팩트체크] “2027년 1월 1일 중국 디지털 위안 전면 강제·현금 폐지” — 날짜도 내용도 반대다',
  titleEn: '[Fact-Check] “China Forces the Digital Yuan on Everyone and Bans Cash on 1 January 2027” — Wrong Date, Opposite Policy',
  sub: '결론부터: ① 중국의 디지털 위안 개편은 2027년 1월 1일이 아니라 이미 2026년 1월 1일 시행됐습니다. ② 그 개편은 전 국민 강제 전환이 아니라, 무이자 디지털 현금(1.0)을 이자와 예금자보호가 붙는 상업은행 예금 화폐(2.0)로 바꾼 제도 변경입니다. ③ 같은 시기 중국은 현금을 없앤 것이 아니라 정반대로 갔습니다 — 2026년 2월 1일부터 상점·기관의 현금 결제 거부를 금지하고 처벌·공개하는 《인민폐 현금 수취 및 서비스 규정》이 시행 중입니다. ④ 위챗페이·알리페이 잔액이나 은행 예금을 디지털 위안으로 일괄 자동 전환하는 규정은 어디에도 없습니다. 비은행 결제기관이 다루는 디지털 위안은 고객이 자기 은행 예금으로 직접 교환한 것만 해당하고, 그 금액은 100% 중앙은행에 예치됩니다. ⑤ 실제 보급 수준도 ‘전면 시행’과 거리가 멉니다 — 디지털 위안 누적 거래는 6년여간 16조 7천억 위안인데, 위챗·알리페이가 처리하는 비은행 네트워크 결제는 한 분기에 85조 위안을 넘습니다.',
  subEn: 'Bottom line: (1) China’s digital yuan overhaul did not start on 1 January 2027 — it took effect on 1 January 2026. (2) It was not a mandatory nationwide conversion but a change of the currency’s legal character, turning a non-interest-bearing “digital cash” (1.0) into commercial-bank deposit money that pays interest and carries deposit insurance (2.0). (3) In the same period China moved the opposite way on cash: since 1 February 2026 a binding regulation has banned shops and institutions from refusing cash, with penalties and public naming. (4) No rule converts WeChat Pay, Alipay balances or bank deposits into digital yuan automatically — digital yuan handled by non-bank payment institutions is only what customers have exchanged from their own bank deposits, and those funds are held 100% as reserves at the central bank. (5) Adoption itself is nowhere near “everyone switches”: cumulative digital yuan transactions over six years total 16.7 trillion yuan, while non-bank network payments through WeChat and Alipay exceeded 85 trillion yuan in a single quarter.',
  lead: '“2027년 1월 1일 전면 강제·현금 폐지”는 날짜도 내용도 틀렸습니다. 개편은 2026년 1월 1일 이미 시행된 예금 화폐 전환이고, 중국은 같은 기간 현금 거부를 금지하는 규정을 새로 시행했습니다. 위챗·알리페이·은행 예금을 일괄 자동 전환하는 규정은 없습니다.',
  leadEn: 'The “1 January 2027 mandatory rollout and cash ban” claim is wrong on both counts. The reform already took effect on 1 January 2026 and turned the e-CNY into deposit money, and China began enforcing a rule that forbids refusing cash. No rule converts WeChat, Alipay or bank deposits automatically.',
  rumors: [
    '“2027년 1월 1일부터 중국에서는 디지털 위안만 쓸 수 있다 — 현금과 은행카드는 폐지된다”',
    '“위챗페이·알리페이 잔액과 은행 예금이 그날 디지털 위안 지갑으로 자동 전환된다”',
    '“중국은 이미 현금을 없앴고, 남은 것은 국가가 통제하는 디지털 위안뿐이다”'
  ],
  rumorsEn: [
    '“From 1 January 2027 only the digital yuan will be usable in China — cash and bank cards are abolished.”',
    '“On that day, WeChat Pay and Alipay balances and bank deposits will be converted automatically into digital yuan wallets.”',
    '“China has already abolished cash; only a state-controlled digital yuan is left.”'
  ],
  facts: [
    {
      tag: '① 원문 — 시행일은 2026년 1월 1일이다',
      tagEn: '① The primary record — the effective date is 1 January 2026',
      text: '2025년 12월 29일, 중국인민은행은 루레이 부행장의 기고를 통해 《디지털 위안화 관리·서비스 체계 및 관련 금융 인프라 건설을 강화하기 위한 행동방안》을 발표했습니다. 시행일은 2026년 1월 1일입니다. 신화통신 영문판(중국 정부 포털)은 “2026년 1월 1일 발효되는 새 체계”라고 적었고, 인민일보는 1월 1일 “차세대 디지털 위안 측정 체계·관리 체계·운영 메커니즘·생태계가 이날 정식 시행됐다”고 보도했습니다. 한국 KIEP 중국전문가포럼, 홍콩 로펌 JSM의 분석, 영국 이스트아시아포럼도 모두 2026년 1월 1일을 시행일로 적습니다. 인민은행과 국무원의 어느 공고에도 2027년 1월 1일 시행이라는 날짜는 없습니다. 2027년에 시행되는 중국 규정이 하나 있긴 하지만, 11개 부처가 2026년 11월 27일 발표한 블록체인 기반 디지털 신원 규정(2027년 3월 1일 시행)으로, 통화와는 별개 제도입니다. “2027년 1월 1일 디지털 위안”은 시행일과 다른 규정의 연도를 잘못 붙인 것입니다.',
      textEn: 'On 29 December 2025 the People’s Bank of China set out its Action Plan for Further Strengthening the Management and Service System and Related Financial Infrastructure Construction of the e-CNY, in an article by Deputy Governor Lu Lei. It took effect on 1 January 2026. Xinhua’s English edition on the Chinese government portal described “an upgraded framework … that will take effect on Jan. 1, 2026”; People’s Daily reported on 1 January that “the new-generation measurement framework, management system, operating mechanism and ecosystem formally began operating that day.” Korea’s KIEP China Expert Forum, the Hong Kong firm JSM, and East Asia Forum all give the same date. No PBOC or State Council notice carries a 1 January 2027 date. One Chinese rule does take effect in 2027 — a blockchain-based digital identity regulation issued by 11 ministries on 27 November 2026, effective 1 March 2027 — and it has nothing to do with the currency. “Digital yuan on 1 January 2027” grafts a wrong date and another regulation’s year onto the story.'
    },
    {
      tag: '② 내용 — 강제 전환이 아니라 ‘디지털 현금 → 예금 화폐’ 개편',
      tagEn: '② The content — not forced conversion but “digital cash to deposit money”',
      text: '바뀐 것은 디지털 위안의 법적 성격입니다. 1.0 단계에서 디지털 위안은 중앙은행 부채인 무이자 디지털 현금(M0)이었습니다. 2.0에서는 상업은행 지갑에 있는 실명 잔액이 상업은행 부채, 곧 요구불예금과 같은 성격을 갖습니다. 은행은 공시 요구불예금 금리(중국 국유은행 기준 연 0.05% 수준)로 이자를 지급하고, 잔액은 1인 50만 위안 한도의 예금자보험 적용을 받으며, 지급준비금 산정 기준에 들어가고 은행 대차대조표에 계상됩니다. 1.0에서는 디지털 위안을 보유해도 이자가 없어 시간가치가 줄었고, 은행에도 수익이 없어 보급할 유인이 없었습니다. 이번 개편은 그 두 유인을 붙인 것입니다. 국민에게 “언제까지 지갑을 바꾸라”고 요구하는 조항도, 기한을 넘기면 예금을 몰수한다는 조항도 원문에 없습니다.',
      textEn: 'What changed is the legal character of the currency. Under 1.0, e-CNY was non-interest-bearing digital cash (M0) and a direct central bank liability. Under 2.0, real-name balances held in commercial bank wallets are commercial bank liabilities — the same character as demand deposits. Banks pay interest at the published demand deposit rate (about 0.05% a year at China’s state-owned banks), the balances are covered by deposit insurance up to 500,000 yuan per depositor, they count toward the reserve requirement base, and they sit on banks’ balance sheets. In 1.0, holding e-CNY earned nothing, so its value eroded over time, and banks earned nothing on it, so they had little reason to promote it. The reform attaches both incentives. The text contains no clause telling the public to convert wallets by a deadline, and none confiscating deposits after one.'
    },
    {
      tag: '③ 현금 — 중국은 반대 방향으로 갔다',
      tagEn: '③ Cash — China went the opposite way',
      text: '“현금 폐지”는 사실과 정반대입니다. 인민은행·국가발개위·금융감독총국은 2025년 11월 27일 《인민폐 현금 수취 및 서비스 규정》(공고〔2025〕제29호)을 발표했고, 이 규정은 2026년 2월 1일부터 시행 중입니다. 제3조는 “법률·법규·규칙상 의무나 법정 직무 때문에 비현금 결제를 써야 하는 경우를 빼고는 현금 수취를 거부할 수 없고, 다른 사람에게 거부를 요구하거나 유도할 수 없으며, 현금 결제에 차별적 조치를 해서는 안 된다”고 정합니다. 제4조는 인력 수취·대면 서비스·온라인 예약 후 대면 인도 같은 방식에서는 현금 결제를 지원해야 한다고 하고, 제5조는 무인 매장·자판기·교통카드로 관리되는 시설에도 결제 수단과 현금 전환 방법을 눈에 띄게 표시하도록 했습니다. 제12조는 은행 지점의 현금 입출금·창구 서비스와 ATM 설치 의무를 지우고, 제15조는 현금을 거부당한 사람이 증거를 갖고 인민은행 지점에 신고할 수 있게 했으며, 제16조는 처벌받은 업체를 공개하도록 했습니다. 일본·대만 매체들도 “캐시리스 대국 중국이 ‘현금 거절 금지’로 돌아섰다”고 전했습니다. 인민은행은 2021년 백서에서도 실물 위안과 디지털 위안의 장기 병존을 원칙으로 적었습니다.',
      textEn: 'The “cash abolished” claim is the reverse of the record. The PBOC, the National Development and Reform Commission and the financial regulator issued the Provisions on Cash Receipt, Payment and Services (Announcement No. 29 of 2025) on 27 November 2025, and it has been in force since 1 February 2026. Article 3 says that, except where laws or official duties require a non-cash instrument, a fee-charging unit or business may not refuse cash, may not ask or induce others to refuse it, and may not apply discriminatory measures to cash payments. Article 4 requires them to support cash where payment is taken by staff, a service is provided face to face, or goods are handed over in person after an online booking; Article 5 requires unattended outlets, vending machines and card-managed sites to post their payment methods and how to pay or convert cash. Article 12 obliges bank branches to keep cash deposits, withdrawals and counter service and to maintain ATMs; Article 15 lets anyone refused cash keep evidence and complain to a local PBOC branch; Article 16 requires punished businesses to be named publicly. Japanese and Taiwanese outlets reported it as “the cashless giant turning back to protect cash,” and the PBOC’s 2021 white paper already set long-term coexistence of physical and digital renminbi as the principle.'
    },
    {
      tag: '④ 자동 전환 — 그런 규정이 없다',
      tagEn: '④ Automatic conversion — no such rule exists',
      text: '위챗페이·알리페이 잔액이나 은행 예금을 특정일에 디지털 위안으로 일괄 자동 전환한다는 규정은 어느 원문에도 없습니다. 구조는 오히려 반대입니다. 인민은행 부행장 출신 관타오의 분석과 KIEP 정리에 따르면, 비은행 결제기관(위챗·알리페이)이 고객에게 제공하는 디지털 위안은 고객이 자기 은행 예금으로 직접 교환한 것만 해당하고, 그 금액은 결제기관의 부채로 100% 중앙은행에 예치됩니다. 은행 지갑도 고객이 예금을 디지털 위안으로 바꿔 충전할 때만 잔액이 생깁니다. 즉 ‘자동 전환’이 아니라 ‘본인이 원할 때 교환’입니다. 알리페이·위챗페이 안에서 디지털 위안을 쓰려면 사용자가 직접 지갑을 열어 충전해야 하고, 두 앱의 기존 잔액이 디지털 위안으로 바뀌는 것이 아닙니다. 중국 매체들도 “정확한 전면 시행 시점을 적은 시간표는 모두 자체 추정이며, 인민은행은 전국 일괄 보급 마감일을 공표한 적이 없다”고 짚습니다.',
      textEn: 'No text requires WeChat Pay or Alipay balances, or bank deposits, to be converted into digital yuan on any date. The structure runs the other way. As Guan Tao, a former PBOC official, and KIEP set out, digital yuan that non-bank payment institutions such as WeChat and Alipay provide to customers is only what those customers have exchanged from their own bank deposits, and the funds are held 100% as central bank reserves against the institution’s liability. Bank wallets likewise show a balance only when the customer exchanges deposits for digital yuan. It is “exchange when you choose,” not automatic conversion: using e-CNY inside Alipay or WeChat requires opening a wallet and topping it up, and the apps’ existing balances do not become digital yuan. Chinese outlets make the same point — every “precise national rollout timetable” in circulation is someone’s own estimate, and the PBOC has never published a nationwide completion date.'
    },
    {
      tag: '⑤ 규모 — ‘전면 시행’의 전제가 아직 없다',
      tagEn: '⑤ Scale — the premise for a nationwide switch does not exist',
      text: '숫자도 ‘전면 시행’과 맞지 않습니다. 2025년 11월 말 기준 디지털 위안 누적 거래는 34억 8천만 건·16조 7천억 위안이고, 개인 지갑 2억 3천만 개·법인 지갑 1,884만 개가 열렸습니다. 반면 위챗·알리페이가 처리하는 비은행 네트워크 결제는 2025년 3분기 한 분기에만 85조 2,800억 위안으로, 디지털 위안 6년 누적 거래액의 5배가 넘습니다. 시범 지역은 17개 성·자치구·직할시의 26개 지역이고, 운영기관은 2025년 말 10개 은행에서 2026년 4월 22개, 8월 30개로 늘었습니다. 확대 방식은 ‘전면 시행일’이 아니라 은행 라이선스를 하나씩 추가하는 것입니다. 15차 5개년 계획도 “디지털 위안을 안정적으로 발전시킨다”는 표현을 씁니다. 디지털 위안의 법정화폐 지위와 강제 통용 근거를 명확히 하는 인민은행법 개정은 아직 국회 격인 전국인민대표대회에서 논의 단계입니다.',
      textEn: 'The numbers do not support “everyone switches” either. As of the end of November 2025, cumulative e-CNY transactions stood at 3.48 billion and 16.7 trillion yuan, with 230 million personal wallets and 19.08 million corporate wallets opened. Non-bank network payments through WeChat and Alipay, by contrast, came to 85.28 trillion yuan in the third quarter of 2025 alone — more than five times the six-year cumulative e-CNY total. The pilot covers 26 localities across 17 provinces, and the number of authorised operating institutions rose from 10 banks at the end of 2025 to 22 in April 2026 and 30 in August 2026. Expansion happens by adding bank licences, not by a national switchover date. The 15th Five-Year Plan speaks of “steadily developing the digital renminbi,” and an amendment to the PBOC Law that would clarify the e-CNY’s legal-tender status and grounds for mandatory acceptance is still under discussion at the National People’s Congress.'
    },
    {
      tag: '⑥ 확인하는 법 — 무엇이 나와야 사실인가',
      tagEn: '⑥ How to check — what would have to appear for this to be true',
      text: '“중국이 디지털 위안을 전면 강제한다”가 사실이 되려면 세 가지가 나와야 합니다. ① 인민은행 또는 국무원의 공고 원문에 시행일이 적혀 있을 것, ② 상점의 현금 수취를 의무에서 빼거나 금지하는 법규가 새로 나올 것 — 지금은 반대로 현금 거부를 처벌하는 규정이 시행 중입니다, ③ 위챗·알리페이·은행이 고객 동의 없이 잔액을 전환한다는 규정이나 공지가 있을 것. 셋 다 없습니다. 반대로 유명해진 “현금 동결·알몰수” 영상들은 대부분 출처가 확인되지 않거나, 실제로는 이상거래 탐지로 은행이 지갑 서비스를 정지한 사례입니다. 이런 혼란에 얹어 “디지털 위안 지갑을 만들어야 한다”며 앱 설치·송금·시드 구문을 요구하는 메시지는 사기입니다. 확인은 인민은행(pbc.gov.cn)과 중국 정부 포털(gov.cn)의 공고 원문으로 하십시오.',
      textEn: 'Three things would have to appear before “China is forcing the digital yuan on everyone” is true: (1) a PBOC or State Council notice stating an effective date; (2) a rule that removes the obligation to accept cash or bans it — today the rule in force penalises refusing cash; and (3) a rule or notice under which WeChat, Alipay or banks convert balances without the customer’s consent. None exists. The viral “wallet frozen, cash seized” videos, by contrast, are mostly of unknown origin, and the genuine cases are banks suspending wallet service after flagging suspicious transactions. Messages that ride this confusion to demand an app install, a transfer or a seed phrase so you can “set up a digital yuan wallet” are scams. Check the notices themselves at the PBOC (pbc.gov.cn) and the government portal (gov.cn).'
    }
  ],
  sources: [
    {
      label: '중국 정부 포털(신화통신) — 2026년 1월 1일 발효·예금 성격(2025-12-29)',
      labelEn: 'Chinese government portal (Xinhua) — effective 1 Jan 2026, deposit basis (29 Dec 2025)',
      url: 'https://english.www.gov.cn/news/202512/29/content_WS69526d4ec6d00ca5f9a08511.html'
    },
    {
      label: '인민은행 등 공고〔2025〕제29호 — 《인민폐 현금 수취 및 서비스 규정》 전문',
      labelEn: 'PBOC Announcement No. 29 of 2025 — full text of the cash receipt and services provisions',
      url: 'https://www.gov.cn/zhengce/zhengceku/202512/content_7055739.htm'
    },
    {
      label: '중국정부망 — 현금 거부 금지 신규정 2월 시행(2026-01-22)',
      labelEn: 'Gov.cn — the new rule against refusing cash takes effect in February (22 Jan 2026)',
      url: 'https://www.gov.cn/lianbo/202601/content_7055737.htm'
    },
    {
      label: '인민일보 — 1월 1일부터 지갑 잔액 이자 지급(2026-01-01)',
      labelEn: 'People’s Daily — wallet balances begin earning interest on 1 January (1 Jan 2026)',
      url: 'http://finance.people.com.cn/n1/2026/0101/c1004-40637250.html'
    },
    {
      label: '차이나데일리 — 루레이 “디지털 현금에서 디지털 예금 화폐로”(2026-09-15)',
      labelEn: 'China Daily — Lu Lei, “from digital cash to digital deposit money” (15 Sep 2026)',
      url: 'https://www.chinadaily.com.cn/a/202609/15/WS6aa911a8e4b06d4aa055e2ca.html'
    },
    {
      label: '제1재경 — 관타오 “2.0의 변과 불변” · 비은행 100% 예치(2026-01-04)',
      labelEn: 'Yicai — Guan Tao on e-CNY 2.0; 100% reserves for non-bank institutions (4 Jan 2026)',
      url: 'https://www.yicai.com/news/102986353.html'
    },
    {
      label: 'KIEP 중국전문가포럼 — 2.0 개편 4대 특징·예금보험 50만 위안(2026-01-08)',
      labelEn: 'KIEP China Expert Forum — the four features of 2.0 and the 500,000 yuan deposit insurance cap (8 Jan 2026)',
      url: 'https://csf.kiep.go.kr/issueInfoView.es?article_id=58753&board_id=18&currentPage=1&mid=a20200000000&pageCnt=10'
    },
    {
      label: '신화망 한국어 — 예금 화폐 격상·이자 지급(2025-12-31)',
      labelEn: 'Xinhua Korean — upgrade to deposit money and interest payments (31 Dec 2025)',
      url: 'https://kr.news.cn/20251231/e6f36c2ac933408292063a4b621d87d0/c.html'
    },
    {
      label: '머니투데이 — ‘알리페이 역설’ · 분기 비은행 결제 85.28조 위안(2026-01-25)',
      labelEn: 'Money Today — the “Alipay paradox”; 85.28tn yuan of non-bank payments in one quarter (25 Jan 2026)',
      url: 'https://www.mt.co.kr/world/2026/01/25/2026012312415352771'
    },
    {
      label: '이스트아시아포럼 — 세계 첫 이자 지급 CBDC·운영기관 30개(2026-10-31)',
      labelEn: 'East Asia Forum — the world’s first interest-bearing CBDC and 30 operating institutions (31 Oct 2026)',
      url: 'https://eastasiaforum.org/2026/10/31/the-political-economy-of-chinas-e-cny-reform/'
    },
    {
      label: 'VoxCheck — “디지털 위안만 쓸 수 있다” 허위 판정(2026-01-27)',
      labelEn: 'VoxCheck — “only digital yuan is accepted in China” rated false (27 Jan 2026)',
      url: 'https://voxukraine.org/ru/fejk-v-kytae-teper-mozhno-rasplachyvatsya-tolko-tsyfrovymy-yuanyamy'
    },
    {
      label: '코인텔레그래프 한국어 — 2027년 3월 시행 ‘블록체인 디지털 신원’ 규정(2026-11-27)',
      labelEn: 'Cointelegraph Korea — the blockchain digital identity rule effective March 2027 (27 Nov 2026)',
      url: 'https://cointelegraph-kr.com/news/china-march-2027-rollout-blockchain-identity-regulations'
    }
  ]
};

/**
 * 2026-12-07 — “사토시 지갑 이동” 루머 · 아캄(Arkham) 라벨 해명
 *  · 실제 이체: 2026-12-05 10:26 UTC 전파 → 10:53 UTC 블록 978,871 확정.
 *    블록 30,178(2009-12-18 12:56 UTC 채굴) 보상 50 BTC · 주소 16pLdM4yWFkW4XSGJv5RT9HzL7J8bUapjM
 *    → P2PK에서 새 P2WSH 주소로 50.00000969 BTC, 수수료 1,219 sat, 6,175일 만의 첫 이동.
 *  · 아캄 공식 X 해명: 2026-12-05 11:20:50 UTC (2129174152028307731) — 경보(10:29 UTC MLM) 51분 뒤,
 *    이체 확정 27분 뒤. “130 other block rewards … 124 … same transaction behavior” →
 *    “likely attributable to that entity, not Satoshi Nakamoto”. 사토시 표기 삭제·초기 채굴자로 재분류.
 *  · 두 번째 허위: 10:48 UTC Solid Intel “Arkham 해킹” → 아캄 “entirely false … fabricated tweet for clicks”,
 *    코인텔레그래프 정정, MLM 사과. 일부 매체의 ‘무단 접근 인정’ 보도는 아캄 공식 채널에서 확인되지 않음.
 *  · 독립 분석: Mononautical “just mislabeled” · CryptoQuant Julio Moreno 파토시(파란선) vs 다른 광부(주황선) ·
 *    Kairos Research 논스 적합 19%(무작위 기대 19.5%)·파토시 집합 아님 · Galaxy 12-03 최고(最古) 16건 모두 패턴 밖.
 *  · 확산 규모: 12-07 03:56 KST OnchainBeat 285건·14,250 BTC / Bitcoin.com 12-07 06:40 KST 281건·14,050 BTC.
 *    전부 새 주소로만 이동, 거래소 입금·2차 이동 없음. 2020-05 크레이그 라이트 반박 서명 144주소 중 99개(4,950 BTC) 포함.
 *  · 시장: 급락은 12-02 양자 권고·ETF 유출·금리 경계·Metaplanet 매도 허용이 먼저 만든 것. 라벨은 추가 하락 재료.
 *    Polymarket ‘2026 사토시 이동’ 시장은 라벨 철회 시 무효로 정산 규칙 변경.
 *  · UI 규칙: 이중부정 금지(‘❌ 루머’ ✗ → ‘루머’), ‘✅ 팩트’ 유지, 결론 우선, 거래소 시세·가격 숫자 없음.
 */
const SATOSHI_LABEL_CHECK: CheckBlock = {
  slug: 'satoshi-50btc-2026',
  country: 'GLOBAL',
  date: '2026.12.07',
  title: '[루머 팩트체크] “사토시 지갑이 17년 만에 움직였다” — 움직인 것은 50 BTC와 아캄의 라벨이었다',
  titleEn: '[Fact-Check] “Satoshi’s Wallet Moved After 17 Years” — What Moved Was 50 BTC and One Arkham Label',
  sub: '결론부터: 12월 5일 17년 만에 움직인 50 BTC는 실제 거래가 맞습니다. 2009년 12월 18일 블록 30,178의 채굴 보상이 새 지갑으로 옮겨진 것이고, 체인에 남은 것은 그 사실뿐입니다. 문제는 그 주소에 아캄 화면이 ‘사토시 나카모토’ 라벨을 붙이고 있었다는 점입니다. 아캄은 이체가 확정된 지 27분 뒤 “12월 3일 이후 같은 초기 채굴자가 130건을 옮겼고 그중 124건이 같은 방식”이라며 “사토시가 아니라 그 주체일 가능성이 높다”고 밝혔고, 라벨을 지웠습니다. 뒤이어 퍼진 “아캄이 해킹당해 가짜 라벨이 붙었다”는 이야기는 아캄이 조작된 트윗이라며 부인했고, 이를 보도한 매체들이 정정했습니다. 사토시로 추정되는 약 109만 BTC는 2010년 7월 이후 움직이지 않았습니다. 이번 주 급락은 이 라벨이 아니라 양자 우려·ETF 자금 유출·금리 경계가 먼저 만든 것이고, 라벨은 그 위에 한 번 더 얹힌 재료였습니다.',
  subEn: 'Bottom line: the 50 BTC that moved on 5 December after nearly 17 years did move — a block reward from block 30,178, mined on 18 December 2009, went to a new wallet, and that is all the chain shows. What turned it into a market event was the “Satoshi Nakamoto” label Arkham’s explorer carried on that address. Twenty-seven minutes after the transfer confirmed, Arkham said the same early miner had moved 130 such rewards since 3 December, 124 of them built the same way, and that the coins were “likely attributable to that entity, not Satoshi Nakamoto”; it removed the label. The story that followed — that Arkham was hacked and a fake Satoshi label planted — was called a fabricated tweet by Arkham, and outlets that repeated it issued corrections. The roughly 1.09 million BTC attributed to Satoshi has not moved since July 2010. This week’s sell-off was made by quantum fears, ETF outflows and rate anxiety before the label arrived; the label was one more ingredient on top.',
  lead: '사토시 나카모토의 지갑은 움직이지 않았습니다. 2009년 채굴 보상 50 BTC가 새 지갑으로 갔을 뿐이고, 그 주소에 붙어 있던 ‘사토시’ 표기는 아캄이 지웠습니다. 아캄은 “해킹으로 라벨이 조작됐다”는 주장도 허위 정보라고 밝혔습니다.',
  leadEn: 'Satoshi’s wallet did not move. A 50 BTC reward from 2009 went to a fresh self-custody address under a mislabelled Arkham tag, which Arkham has removed — and it called the “labels were hacked” story misinformation.',
  rumors: [
    '“사토시 나카모토의 지갑이 17년 만에 50 BTC를 옮겼다 — 사토시가 매도를 시작했고, 109만 BTC가 시장에 풀릴 수 있다”',
    '“아캄이 해킹당해 지갑에 가짜 ‘사토시’ 라벨이 붙었다 — 온체인 분석 데이터도 조작됐다”',
    '“이번 이체는 양자컴퓨터가 사토시 지갑의 암호를 푼 증거다”'
  ],
  rumorsEn: [
    '“Satoshi Nakamoto’s wallet moved 50 BTC after 17 years — he has started selling, and his 1.09 million BTC could hit the market.”',
    '“Arkham was hacked and a fake ‘Satoshi’ label was planted on the wallet — the on-chain intelligence itself was tampered with.”',
    '“This transfer is proof that a quantum computer has broken Satoshi’s wallet.”'
  ],
  facts: [
    {
      tag: '① 원문 — 실제로 움직인 50 BTC',
      tagEn: '① The primary record — the 50 BTC that actually moved',
      text: '2026년 12월 5일 10:26 UTC(한국시간 19:26), 초기 주소 16pLdM4yWFkW4XSGJv5RT9HzL7J8bUapjM가 50 BTC를 새 지갑으로 옮겼습니다. 코인은 2009년 12월 18일 12:56 UTC에 채굴된 블록 30,178의 보상으로, 6,175일 동안 한 번도 움직이지 않던 물량입니다. 이체는 공개키가 그대로 드러나는 P2PK 출력에서 나와, 지출 조건이 해시 뒤로 가려지는 새 P2WSH 주소 한 곳으로 50.00000969 BTC가 들어갔고 수수료는 1,219사토시였습니다. 같은 주소에 있던 548사토시 이하 소액 입금 4건도 함께 쓸려 나갔습니다. 거래는 10:53 UTC 블록 978,871에서 확정됐습니다. 체인에 남은 것은 “오래된 보상이 새 주소로 갔다”는 사실뿐이고, 누가 열쇠를 쥐고 있는지, 왜 옮겼는지, 팔았는지는 이 기록에 없습니다.',
      textEn: 'At 10:26 UTC on 5 December 2026 (19:26 KST), the early address 16pLdM4yWFkW4XSGJv5RT9HzL7J8bUapjM moved 50 BTC to a new wallet. The coins were the block reward for block 30,178, mined at 12:56 UTC on 18 December 2009, and had not moved for 6,175 days. The spend came out of a pay-to-public-key (P2PK) output, which leaves the public key visible on-chain, and sent 50.00000969 BTC to a single new pay-to-witness-script-hash (P2WSH) address, where the spending conditions sit behind a hash. The fee was 1,219 satoshis, and four dust deposits of 548 satoshis or less at the same address were swept along. The transaction confirmed at 10:53 UTC in block 978,871. What the chain records is that an old reward went to a new address; it does not record who holds the key, why they moved it, or whether anything was sold.'
    },
    {
      tag: '② 아캄의 해명 — 경보 51분 뒤 “사토시가 아니라 그 주체”',
      tagEn: '② Arkham’s answer — 51 minutes after the alert, “not Satoshi”',
      text: '이체가 확정되기 전인 10:29 UTC, 온체인 경보 채널 MLM이 아캄 화면의 ‘사토시 나카모토’ 라벨을 근거로 사토시 지갑이 움직였다고 알렸습니다. 아캄은 11:20:50 UTC 공식 X에 입장을 냈습니다 — 경보가 뜬 지 51분, 이체가 확정된 지 27분 뒤입니다. 원문은 이렇습니다: “이 주소는 파토시 패턴과 일치하는 특징을 보였다. 그러나 12월 3일 이후 2009~2010년의 50 BTC 블록 보상 130건이 더 이동했고, 그중 124건이 같은 거래 행동을 보였다. 따라서 이 움직임은 사토시 나카모토가 아니라 그 주체에게 돌릴 가능성이 높다.” 아캄은 해당 주소의 사토시 표기를 지우고 초기 채굴자로 다시 분류했습니다. 아캄이 사토시로 묶어 둔 물량은 약 2만1,900개 주소·109만4,000 BTC이고, 마지막 이동은 2010년 7월입니다.',
      textEn: 'At 10:29 UTC, before the transfer had even confirmed, the on-chain alert channel MLM reported that Satoshi’s wallet had moved — citing Arkham’s “Satoshi Nakamoto” label on the address. Arkham posted its position on X at 11:20:50 UTC: 51 minutes after the alert and 27 minutes after the transfer confirmed. Its words: “This morning, an early Bitcoin address (16pLdM4yWFkW4XSGJv5RT9HzL7J8bUapjM) exhibiting characteristics consistent with the ‘Patoshi’ pattern broadcast a transaction moving 50 BTC. Since December 3, 130 other block rewards of 50 BTC dating back to 2009–2010 have been moved, 124 of which exhibit the same transaction behavior. We believe these movements are therefore likely attributable to that entity, not Satoshi Nakamoto.” Arkham removed the Satoshi label from the address and reclassified it as an early miner. The Satoshi entity it does maintain covers about 21,900 addresses and 1.094 million BTC, and last moved in July 2010.'
    },
    {
      tag: '③ 왜 사토시가 아닌가 — 파토시 목록 밖, 독립 분석 3건',
      tagEn: '③ Why it is not Satoshi — outside the Patoshi set, three independent checks',
      text: '아캄의 라벨을 떼고 체인만 봐도 결론은 같습니다. 블록 30,178은 제임슨 롭이 공개한 ‘파토시 후보’ 2만1,953개 목록에 들어 있지만, 후보 목록은 확정 명단이 아닙니다. 멤풀.스페이스 개발자 모노너티컬은 이 블록의 엑스트라논스가 파토시가 아니라 다른 초기 채굴자의 궤적에 붙어 있다며 “그냥 잘못 분류된 것”이라고 했습니다. 크립토퀀트의 줄리오 모레노는 차트에서 파토시(파란선)와 다른 채굴자(주황선)를 갈라 보여 주며 “사토시 코인은 움직이지 않았다”고 했고, 카이로스 리서치는 이 광부의 블록 논스가 파토시의 좁은 범위에 19%만 걸려 무작위 기대치(19.5%)와 같다며 파토시가 아니라고 판정했습니다. 갤럭시 리서치도 12월 3일 처음 움직인 가장 오래된 16건이 모두 파토시 패턴 밖이었다고 확인했습니다. 파토시 패턴 자체가 2013년 세르히오 레르네르가 정리한 경험적 추정이고, 소유권의 암호학적 증명이 아닙니다. 비트멕스 리서치와 암호학자 아담 백이 오래전부터 제기한 한계가 이번에 실제 사례로 드러난 것입니다.',
      textEn: 'Take Arkham’s label away and the chain says the same thing. Block 30,178 appears on Jameson Lopp’s public list of 21,953 suspected Patoshi blocks — but that list is candidates, not a roll call. Mononautical, a mempool.space developer, found the block’s extra nonce sitting on another early miner’s trajectory rather than the Patoshi one and called it “just mislabeled.” CryptoQuant’s Julio Moreno plotted Patoshi (blue line) against a different miner (orange line) and concluded “the Satoshi coins did not move”; Kairos Research found this miner’s block nonces fall in Patoshi’s narrow range only 19% of the time, the same as the 19.5% random expectation, and ruled it not Patoshi. Galaxy Research confirmed that all 16 of the oldest rewards moved on 3 December fell outside the pattern entirely. The Patoshi pattern is a heuristic Sergio Demian Lerner described in 2013, not cryptographic proof of ownership — a limit BitMEX Research and cryptographer Adam Back have raised for years, and this week it became a concrete case.'
    },
    {
      tag: '④ ‘아캄 해킹’ — 아캄이 직접 부인한 두 번째 허위',
      tagEn: '④ The “Arkham hack” — a second false story Arkham denied itself',
      text: '두 번째 이야기도 사실이 아닙니다. 10:48 UTC, 솔리드 인텔이 “아캄이 시스템이 해킹당해 가짜 사토시 라벨이 추가됐다고 밝혔다”고 올렸고, 그 글이 여러 매체로 번졌습니다. 아캄은 “그 트윗은 전적으로 거짓이며 아캄은 그런 성명을 낸 적이 없다. 조회수를 노린 조작된 트윗”이라고 반박했고, 같은 공식 글에서 “아캄 라벨이 어떤 식으로 손상됐다는 허위 게시물이 오늘 많았다. 이것들은 잘못된 정보”라고 못 박았습니다. 솔리드 인텔은 정정했고, 이를 보도한 코인텔레그래프도 “아캄이 보안 침해를 발표한 적 없다”고 정정했습니다. 먼저 사토시라고 잘못 알린 MLM도 사과했습니다. 일부 매체는 “아캄이 무단 접근을 인정했다”고 썼지만, 그 근거가 된 아캄 성명은 공식 X·웹 어디에도 없습니다. 확인된 것은 라벨이 붙었다가 지워졌다는 사실이고, 해킹은 확인되지 않았습니다.',
      textEn: 'The second story is not true either. At 10:48 UTC the account Solid Intel posted that Arkham had said its system was hacked to add a fake Satoshi label, and the claim travelled into news coverage. Arkham replied that “this tweet … is entirely false and Arkham has made no such statement. It is a fabricated tweet for clicks,” and in the same official post: “There have also been many false posts today stating Arkham’s labels were compromised in some way. These are misinformation.” Solid Intel corrected itself, and Cointelegraph, which had repeated the claim, issued a correction stating that Arkham never announced a security breach. MLM, which first flagged the wallet as Satoshi’s, apologised. Some outlets wrote that Arkham had admitted unauthorised access, but the Arkham statement behind that is absent from its official X and website. What is confirmed is that a label was there and was removed; a hack is not.'
    },
    {
      tag: '⑤ 진짜 주인 — 2009년 12월 채굴자, 285건·14,250 BTC',
      tagEn: '⑤ The real owner — a December 2009 miner, 285 rewards and 14,250 BTC',
      text: '움직인 코인의 주인은 사토시가 아니라 2009년 12월과 2010년 1월에 집중적으로 채굴한 한 명으로 보입니다. 이동은 12월 3일 04:27 UTC에 시작됐고, 12월 7일 03:56 KST 기준 온체인비트 집계로 285건·14,250 BTC입니다(비트코인닷컴은 같은 무렵 281건·14,050 BTC로 집계 — 집계 기준 차이). 모두 2009년 12월 4일~2010년 6월 24일에 채굴된 50 BTC 보상이고, 건마다 새 주소로만 들어갔으며 그 뒤 2차 이동도 거래소 입금도 확인되지 않습니다. 단서는 있습니다. 2020년 5월 크레이그 라이트의 “나는 사토시” 주장을 반박하며 서명한 144개 주소 가운데 99개(4,950 BTC)가 이번 이동 목록에 이름을 올렸습니다 — 그 서명에 쓴 열쇠와 같은 주소라는 뜻입니다. 카이로스 리서치는 이 광부가 아직 278건·약 1만3,900 BTC를 더 쥐고 있을 것으로 추정합니다. 양자컴퓨터에 대비해 공개키 노출을 줄이는 이동이라는 해석이 있지만, 동기는 확인되지 않았습니다.',
      textEn: 'The coins most likely belong not to Satoshi but to one miner who was heavily active in December 2009 and January 2010. The movement began at 04:27 UTC on 3 December and reached 285 rewards and 14,250 BTC by 03:56 KST on 7 December, per OnchainBeat’s count (Bitcoin.com counted 281 rewards and 14,050 BTC around the same time — a difference in method). All are 50 BTC rewards mined between 4 December 2009 and 24 June 2010, each sent to its own new address, with no onward transfer and no exchange deposit confirmed. There is a clue: of the 144 addresses that signed the May 2020 message rejecting Craig Wright’s claim to be Satoshi, 99 (4,950 BTC) now appear in this month’s spending records — the same addresses that signed that message. Kairos Research estimates this miner still holds about 278 rewards, roughly 13,900 BTC. Some read the move as reducing public-key exposure ahead of quantum computing, but the motive is not established.'
    },
    {
      tag: '⑥ 시장 — 급락의 원인은 라벨이 아니다',
      tagEn: '⑥ The market — the label was not what caused the fall',
      text: '이번 주 급락의 원인은 사토시가 아닙니다. 비트코인은 12월 2일 미 정부·NSA의 양자내성암호 전환 권고와 빅테크 공동성명, ETF 자금 유출, 12월 9일 금리 결정 경계, 대형 보유사의 매도 허용이 겹치며 12월 3일부터 이미 크게 밀렸고, 12월 5일 이체가 나오기 전에 저점을 찍었습니다. 라벨이 붙은 뒤 한 차례 더 밀렸다가 아캄의 해명이 나오자 낙폭을 되돌렸습니다. 다만 라벨 하나가 예측시장까지 흔들었습니다 — 폴리마켓의 “2026년 사토시 이동” 시장은 라벨이 붙자 급등했다가, “아캄이 라벨을 철회하면 이동으로 치지 않는다”는 정산 규칙이 더해지면서 급락했습니다. 라벨 하나가 가격과 정산 규칙을 동시에 흔든 사례입니다.',
      textEn: 'This week’s slide was not caused by Satoshi. Bitcoin was already falling hard from 3 December on the U.S. government and NSA call to migrate to post-quantum cryptography plus the Big Tech statement, spot ETF outflows, nerves before the 9 December rate decision and a large holder opening the door to sales; it set its low before the 5 December transfer appeared. The label pushed it down once more, and Arkham’s clarification took that leg back. But one label also moved prediction markets: Polymarket’s “will Satoshi move Bitcoin in 2026” market spiked when the label appeared, then collapsed after the rules were clarified to say a transfer from a wallet whose Satoshi label Arkham withdraws does not count. One label moved both the price and the settlement rules.'
    },
    {
      tag: '⑦ 확인하는 법 — 무엇이 나와야 ‘사토시가 움직였다’인가',
      tagEn: '⑦ How to tell — what has to appear before “Satoshi moved” is true',
      text: '“사토시가 움직였다”고 말하려면 세 가지가 필요합니다 — ① 아캄이 사토시로 묶은 주소(약 2만1,900개) 안의 주소가 실제로 서명해 이동할 것, ② 그 코인이 거래소 입금 주소로 갈 것, ③ 아캄이 주소를 특정해 공식 채널에서 확인해 줄 것. 스크린샷 한 장, 라벨 하나, “17년 만의 이동”이라는 제목만으로는 성립하지 않습니다. 공개 주소에는 누구나 코인을 보낼 수 있어서, 그 주소에 소액이 들어온 것은 주인의 지출이 아닙니다. 이번에도 사토시 라벨 주소로 소액 입금이 여러 건 들어온 화면이 돌았지만, 그건 제3자의 입금일 뿐입니다. 라벨은 신원이 아닙니다. 이 혼란에 얹어 “양자 안전 지갑으로 옮기라”며 시드 구문을 요구하는 메시지는 사기입니다.',
      textEn: 'Three things have to happen before “Satoshi moved” is true: (1) an address inside the roughly 21,900 that Arkham attributes to Satoshi actually signs a spend; (2) the coins reach an exchange deposit address; and (3) Arkham identifies the address and confirms it on its official channels. A screenshot, a label and a headline about “the first move in 17 years” do not meet that bar. Anyone can send coins to a public address, so small deposits arriving at a labelled address are not the owner spending. Screenshots of several small deposits to the Satoshi-labelled address circulated this time, and they were third-party deposits. A label is not an identity. And messages riding this confusion to ask for a seed phrase so you can “move to a quantum-safe wallet” are a scam.'
    }
  ],
  sources: [
    {
      label: '아캄 공식 X 해명(12-05 11:20 UTC)',
      labelEn: 'Arkham’s official statement on X (5 Dec, 11:20 UTC)',
      url: 'https://x.com/arkham/status/2129174152028307731'
    },
    {
      label: '아캄 리서치 원문 — “사토시 아닐 가능성”',
      labelEn: 'Arkham Research — “likely not Satoshi”',
      url: 'https://arkm.com/research/early-patoshi-bitcoin-address-moves-50-btc-likely-not-satoshi-on-chain-data'
    },
    {
      label: '아캄 익스플로러 — 문제의 주소',
      labelEn: 'Arkham explorer — the address in question',
      url: 'https://arkm.com/explorer/address/16pLdM4yWFkW4XSGJv5RT9HzL7J8bUapjM'
    },
    {
      label: 'mempool.space — 50 BTC 이체 원장',
      labelEn: 'mempool.space — the 50 BTC transaction',
      url: 'https://mempool.space/tx/31fa458a6a5abf63a74c832ca904f2207a56cfa6fa1c8f73ff486e1f2dd93140'
    },
    {
      label: '온체인비트 — 초기 보상 이동 집계(285건)',
      labelEn: 'OnchainBeat — count of early rewards moved (285)',
      url: 'https://onchainbeat.com/news/2026/12/139-early-bitcoin-mining-rewards-move-in-three-days/'
    },
    {
      label: '비트코인닷컴 — 가짜 사토시 소동·해킹설 반박',
      labelEn: 'Bitcoin.com News — the false Satoshi scare and the hack denial',
      url: 'https://news.bitcoin.com/featured/bitcoins-false-satoshi-movement-scare-unravels-as-arkham-debunks-hack-claims/'
    },
    {
      label: '비트코인닷컴 — 14,050 BTC·2020 크레이그 라이트 반박 주소',
      labelEn: 'Bitcoin.com News — 14,050 BTC and the 2020 Craig Wright rebuttal addresses',
      url: 'https://news.bitcoin.com/featured/satoshi-era-bitcoin-whale-moves-14050-btc-worth-nearly-648-million/'
    },
    {
      label: '크립토퀀트 줄리오 모레노 차트 — “사토시 코인 안 움직였다”',
      labelEn: 'CryptoQuant’s Julio Moreno — “Satoshi’s coins haven’t moved”',
      url: 'https://kunkafa.com/news/satoshi-bitcoin-50-btc-transfer-cryptoquant-mining-chart'
    },
    {
      label: '카이로스 리서치 — 블록 30,178은 파토시가 아니다',
      labelEn: 'Kairos Research — block 30,178 is not Patoshi',
      url: 'https://www.htx.com/en-us/news/who-is-the-ancient-miner-mistakenly-rumored-to-be-satoshi-na-Ry2gIJkX/'
    },
    {
      label: '뉴스1 — “사토시 지갑 이동” 루머 확산',
      labelEn: 'News1 — the “Satoshi wallet” rumour spreads',
      url: 'https://www.fnnews.com/news/202612052127132946'
    },
    {
      label: '위키트리 — 국내 확산 정리·파토시 한계',
      labelEn: 'Wikitree — Korean coverage and the Patoshi limit',
      url: 'https://www.wikitree.co.kr/articles/1180701'
    },
    {
      label: '크립토디스럽트 — 시장 반응·예측시장 정산',
      labelEn: 'Crypto Disrupt — market reaction and prediction-market settlement',
      url: 'https://cryptodisrupt.com/satoshi-didnt-move-50-btc-arkham-walks-back-claim-bitcoin-rebounds/'
    }
  ]
};

/**
 * 2026-12-09 — 구글 양자 AI “비트코인 개인키 21초 복구” 논문 (최상단)
 *  · 1차 원문: arXiv:2612.13694 v1 (quant-ph, 2026-12-08) “Quantum attacks on elliptic curve cryptography
 *    within the block times of most cryptocurrencies” — Khattar·Zalcman(Google Quantum AI), Ekerå(KTH·Swedish NCSA),
 *    Babbush·Gidney(Google Quantum AI).
 *  · 원문 수치: 양자 네트워크 13대 / 고전 네트워크 37대, secp256k1 사후(post-key) 지연 ~21초,
 *    온스펜드 성공률 BTC 61.4%→96.6%·ETH 0.0%→9.8% (Table 1) — 초록은 ~61%→~96%로 반올림 표기.
 *  · 조건: 머신당 1,457 논리 큐비트(Häner 등 회로, 창 큐비트 16 포함), WPA 1회 ≈ 1.40e6 Toffoli,
 *    표면코드 사이클 1μs·반응 10μs·Toffoli당 ~15μs 고속 초전도 가정. 13대≈1.9만 / 37대≈5.4만 논리 큐비트(단순 곱).
 *  · 사전(pre-key) 프라이밍 선행: 단일 기기 16회(~334초) → 표적키당 13~14회(~272~292초),
 *    37대 각자 16회(고전) 또는 13대 사전 얽힘 1~2회(양자)면 표적키당 사후 1회(~21초). 프라이밍은 여러 키에 재사용.
 *  · 저자 결론: “Quantum networking remains an unresolved technological challenge.” / PQC 전환 촉구.
 *  · 12-02 ONCD·NSA·CISA 공동성명(“즉각적·광범위한 위협 아님”)과 충돌 없음 — 논문은 사고 보고가 아닌 이론 추정.
 *  · UI 규칙: 이중부정 금지, ‘루머’·‘✅ 팩트’ 표기만, 시세·가격 전망 없음, 현재 풀린 키 없음을 결론에 둔다.
 */
const QUANTUM_21SEC_CHECK: CheckBlock = {
  slug: 'quantum-21sec-2026',
  country: 'GLOBAL',
  date: '2026.12.09',
  title: '구글 양자 AI “비트코인 키 21초 복구” 논문 팩트체크 — 수치는 사실, 오늘 뚫린 키는 없다',
  titleEn: 'Fact-Check: Google Quantum AI’s “21-Second Bitcoin Key Recovery” — the Numbers Are Real, and No Key Is Broken Today',
  sub: '결론부터: 논문은 실재하고 수치도 원문 그대로입니다. 구글 양자 AI 연구진과 마르틴 에케로가 2026년 12월 8일 공개한 프리프린트(arXiv:2612.13694)는 쇼어 알고리즘을 사전(pre-key)과 사후(post-key) 단계로 나눠, 미리 프라이밍한 초전도 양자컴퓨터 13대(양자 네트워크) 또는 37대(고전 네트워크)로 secp256k1 개인키 복구의 사후 지연을 약 21초까지 줄일 수 있다고 추정합니다. 비트코인 온스펜드 공격 성공률 61.4%→96.6%, 이더리움 0%→9.8%도 논문 표 그대로입니다. 다만 이는 아직 존재하지 않는 고속 내결함성 하드웨어(머신당 1,457 논리 큐비트, Toffoli당 약 15μs)와 사전 프라이밍을 전제로 한 조건부 추정이고, 오늘 어떤 키도 풀리지 않았습니다.',
  subEn: 'Bottom line: the paper is real and its figures match the text. The preprint released on 8 December 2026 by Google Quantum AI researchers with Martin Ekerå (arXiv:2612.13694) splits Shor’s algorithm into a pre-key and a post-key phase and estimates that 13 primed superconducting machines on a quantum network, or 37 on a classical network, can cut the post-key latency of recovering a secp256k1 private key to about 21 seconds. The table figures — Bitcoin on-spend success rising from 61.4% to 96.6%, Ethereum from 0% to 9.8% — are exactly as published. But this is a conditional estimate that assumes fast fault-tolerant hardware that does not exist yet (1,457 logical qubits per machine, about 15μs per Toffoli) plus advance priming, and no key has been broken today.',
  lead: '논문과 21초 추정은 사실입니다. 다만 ‘미래 하드웨어 + 사전 프라이밍’을 전제한 조건부 추정이고, 지금 키가 풀린 사례는 없습니다.',
  leadEn: 'The paper and its 21-second estimate are real. They assume future hardware and advance priming — and no key has been broken today.',
  rumors: [
    '“구글 양자컴퓨터가 비트코인 개인키를 21초 만에 뚫었다 — 지금 당장 지갑 키를 바꾸고 자금을 옮겨야 한다”',
    '“이 논문이 나왔으니 비트코인·이더리움 보안은 이미 끝났다”'
  ],
  rumorsEn: [
    '“Google’s quantum computer cracked a Bitcoin private key in 21 seconds — change your keys and move your funds now.”',
    '“With this paper out, Bitcoin and Ethereum security is already finished.”'
  ],
  facts: [
    {
      tag: '사실 — 논문과 21초 추정치의 원문',
      tagEn: 'Fact — the paper and the 21-second estimate as written',
      text: '구글 양자 AI의 타누즈 카타르·아담 잘크만·라이언 배부시·크레이그 기드니와 KTH 왕립공대의 마르틴 에케로가 2026년 12월 8일 arXiv에 올린 프리프린트(arXiv:2612.13694)는 실재합니다. 내용은 쇼어 알고리즘을 둘로 나누는 것입니다 — 군의 설명과 생성원만 주어진 상태에서 미리 계산해 두는 사전(pre-key) 단계와, 표적 공개키가 정해진 뒤에 도는 사후(post-key) 단계입니다. 사전에 프라이밍해 둔 양자컴퓨터 13대(양자 네트워크로 얽음) 또는 37대(고전 네트워크로 연결)에 계산을 나누면, secp256k1 개인키 복구의 사후 지연이 약 21초까지 줄어든다는 추정입니다. 이 전제에서 비트코인 온스펜드(on-spend) 공격 성공 확률은 61.4%에서 96.6%로, 이더리움은 0.0%에서 9.8%로 올라간다는 표(Table 1)도 논문에 그대로 있습니다.',
      textEn: 'The preprint posted to arXiv on 8 December 2026 (arXiv:2612.13694) by Tanuj Khattar, Adam Zalcman, Ryan Babbush and Craig Gidney of Google Quantum AI with Martin Ekerå of KTH Royal Institute of Technology is real. It splits Shor’s algorithm in two: a pre-key phase computed in advance once the group description and generator are known, and a post-key phase that runs after the target public key is known. Distribute that computation across 13 primed quantum computers entangled over a quantum network — or 37 linked only by classical networking — and the estimated post-key latency for recovering a secp256k1 private key falls to about 21 seconds. The table it publishes (Table 1) shows the success probability of Bitcoin on-spend attacks rising from 61.4% to 96.6%, and Ethereum from 0.0% to 9.8%.'
    },
    {
      tag: '구분 — 존재하지 않는 하드웨어를 가정한 값',
      tagEn: 'Distinction — it assumes hardware that does not exist',
      text: '21초는 오늘의 양자컴퓨터가 아니라 아직 없는 기계를 가정한 값입니다. 논문은 회로 비용을 Häner 등(2026)의 점 덧셈 회로로 잡습니다 — 창 연산 1회(WPA)당 약 140만 Toffoli 게이트, 머신당 1,457 논리 큐비트(창 큐비트 16개 포함)입니다. 속도 가정은 표면코드 사이클 1μs, 반응 시간 10μs, Toffoli당 약 15μs인 고속 초전도 아키텍처입니다. 논문이 대수별 합계를 따로 적지는 않지만, 머신당 1,457개를 곱하면 13대 약 1.9만, 37대 약 5.4만 논리 큐비트 규모입니다. 저자들도 결론에서 “양자 네트워킹은 아직 해결되지 않은 기술적 과제”라고 밝혔고, 이 규모와 속도를 갖춘 기계는 현재 존재하지 않습니다. 이번 논문이 앞당긴 것은 ‘필요한 크기’가 아니라 ‘공격에 걸리는 시간’입니다. 선행 연구(Babbush 등 2026)는 secp256k1 회로를 논리 큐비트 1,200개·Toffoli 9,000만 개 또는 1,450개·7,000만 개 규모로 낮춰 두었습니다.',
      textEn: 'The 21 seconds describes a machine that does not exist, not today’s quantum computers. The paper costs the circuit with Häner et al. (2026): about 1.40 million Toffoli gates per windowed group operation (WPA) on 1,457 logical qubits per machine, including 16 window qubits. The speed assumptions are a fast superconducting architecture with a 1μs surface-code cycle, 10μs reaction time and about 15μs per Toffoli. The paper does not print a fleet-wide logical-qubit total, but 1,457 per machine works out to roughly 19,000 for 13 machines and 54,000 for 37. The authors themselves note in the conclusion that “quantum networking remains an unresolved technological challenge,” and no machine at this scale or clock speed exists today. What this paper shortened is the attack time, not the size of the machine required. Earlier work (Babbush et al., 2026) had already brought the secp256k1 circuit down to 1,200 logical qubits and 90 million Toffolis, or 1,450 logical qubits and 70 million Toffolis.'
    },
    {
      tag: '조건 — 21초는 ‘사후’ 단계 시간만 잰 값',
      tagEn: 'Conditions — 21 seconds times only the post-key phase',
      text: '21초에는 사전 프라이밍 시간이 들어 있지 않습니다. 단일 기기로는 사전 창 연산 16회(약 334초)를 먼저 돌린 뒤 표적키마다 13~14회(약 272~292초)가 걸립니다. 이를 37대가 각자 16회씩 미리 끝내 두거나(고전 연결), 13대가 사전 얽힘으로 1~2회씩 나눠 하면(양자 연결) 표적키당 사후 1회, 약 21초가 됩니다. 프라이밍은 한 번 해 두면 여러 키에 다시 쓸 수 있습니다. 공격 형태도 온스펜드, 즉 거래가 아직 확정되지 않은 순간 드러난 공개키를 노리는 데 한정됩니다. 한 번도 출금하지 않아 공개키가 체인에 없는 주소는 이 공격의 표적이 아니지만, 첫 출금 순간 공개키가 드러납니다 — 저자들은 “비트코인 사용자는 공개키의 저장(at-rest) 노출을 피하는 것만으로는 온스펜드 공격을 막을 수 없다”고 씁니다. 이더리움은 첫 출금 거래에 공개키가 체인에 기록되므로 저장 노출을 피할 수 없고, 9.8%는 2025년 11월 1일~2026년 10월 31일 제출된 거래 중 포함 지연이 21초 이상이었던 비율로 계산한 근사치입니다.',
      textEn: 'Those 21 seconds do not include the priming. On a single machine, 16 pre-key WPAs (about 334 seconds) run first, then 13 to 14 per target key (roughly 272–292 seconds). Have 37 machines each finish those 16 WPAs in advance (classical networking), or 13 machines split 1–2 each after an initial entanglement (quantum networking), and the post-key phase drops to one WPA per key — about 21 seconds. Once primed, the state can be reused for many keys. The attack shape is also narrow: it is an on-spend attack on the public key revealed while a transaction is still unconfirmed. An address that has never spent, whose public key is not on the chain, is not a target of this attack — but the first spend reveals that key. The authors note that “Bitcoin users cannot thwart on-spend attacks by avoiding at-rest exposure of their public keys.” On Ethereum the public key of an account is recorded on-chain in its first outgoing transaction, so at-rest exposure is unavoidable; the 9.8% is an approximation from the share of transactions submitted between 1 November 2025 and 31 October 2026 whose inclusion was delayed by 21 seconds or more.'
    },
    {
      tag: '맥락 — 정부·업계 평가와 어긋나지 않는다',
      tagEn: 'Context — it does not contradict official assessments',
      text: '이 논문은 새로 뚫린 키를 보고하는 사고 보고서가 아니라, 미래 하드웨어에서 어떤 공격이 가능한지 계산한 이론 연구입니다. 12월 2일 미국 국가사이버국장실(ONCD)·NSA·CISA 공동성명의 “최근 SI(초지능) 발전은 현용 암호에 즉각적이고 광범위한 위협을 주지 않는다”는 평가와 충돌하지 않습니다. 오히려 저자들은 결론에서 “양자내성암호(PQC)로의 전환이 더 급해졌다”고 강조하고, 단일 창 연산이 빨라지는 만큼 공격 시간도 그대로 줄어든다고 씁니다. 지금 개인이 급히 바꿀 것은 없습니다. 실제 위험은 이 공포를 파는 쪽입니다 — “21초 만에 뚫린다, 양자 안전 지갑으로 자금을 옮겨라, 시드 구문을 입력하라”는 메시지와 링크는 사기입니다. 양자 대응은 각 체인이 프로토콜 차원에서 하는 업그레이드이고, 개인이 지금 할 일은 니모닉을 사진첩·클라우드가 아닌 오프라인 종이에 두는 정도입니다.',
      textEn: 'This is a theoretical study of what a future machine could do, not an incident report about a key that was broken. It does not conflict with the 2 December joint statement from the White House Office of the National Cyber Director, the NSA and CISA that “recent SI advances do not present an immediate and widespread threat to that cryptography.” The authors in fact conclude that the work “further increases the urgency of the migration to post-quantum cryptography,” and note that any future speed-up of a single windowed group operation translates immediately into an equal speed-up of the attack. There is nothing an individual must change right now. The real danger is the side selling that fear: messages and links saying “21 seconds and it’s broken — move funds to a quantum-safe wallet, enter your seed phrase” are scams. Quantum readiness is a protocol-level upgrade each network ships itself; the sensible personal step today is keeping your recovery phrase on offline paper, not in a photo album or cloud drive.'
    }
  ],
  sources: [
    {
      label: 'arXiv 2612.13694 — 논문 초록(2026-12-08)',
      labelEn: 'arXiv 2612.13694 — abstract (8 Dec 2026)',
      url: 'https://arxiv.org/abs/2612.13694',
      kind: 'primary',
      date: '2026.12.08',
      checkedAt: '2026.12.23'
    },
    {
      label: 'arXiv HTML 전문 — Table 1·Figure 1',
      labelEn: 'arXiv HTML full text — Table 1 and Figure 1',
      url: 'https://arxiv.org/html/2612.13694',
      kind: 'primary',
      checkedAt: '2026.12.23'
    },
    {
      label: 'CryptoBriefing — 21초 키 복구 보도(12-09)',
      labelEn: 'CryptoBriefing — 21-second key recovery (Dec 9)',
      url: 'https://cryptobriefing.com/google-quantum-ai-bitcoin-key-recovery-21-seconds/',
      kind: 'secondary',
      date: '2026.12.09',
      checkedAt: '2026.12.23'
    },
    {
      label: 'ONCD·NSA·CISA 공동성명(12-02)',
      labelEn: 'ONCD, NSA and CISA joint statement (Dec 2)',
      url: 'https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4662453/',
      kind: 'primary',
      date: '2026.12.02',
      checkedAt: '2026.12.23'
    }
  ]
};

/**
 * 2026-12-09 — “파이 코어팀이 테스트넷 노드를 메인넷 검증 노드로 대량 승인 중” 루머
 *  · 화면: 게시된 노드 앱 스크린샷의 Environment mainnet_relay, Local/Latest block 30,158,253.
 *  · 대조: 같은 시각 Pi 메인넷 Horizon API 원장 30,173,177(2026-12-09 06:53 UTC), 테스트넷 2,812만 대.
 *    14,924블록 차이 ≈ 5초/블록 20시간 남짓 = 게시물 시점(20시간 전).
 *  · 구분: 릴레이는 원장·트랜잭션 중계, 합의·블록 확정은 검증인(SuperNode). 화면 본문도 “node candidate …
 *    We have not selected the SuperNodes or Nodes that participate in the Pi Testnet yet … We will make selection soon.”
 *  · 맥락: pinetwork/pi-node-docker 의 mainnet-relay 이미지 p26.1.0 → p27.1.0 → p28.0.1 계속 배포.
 *    노드 앱 0.6.4 = 2026-10-23 릴리스, 프로토콜 28 클라이언트. 업데이트 ≠ 메인넷 승인.
 *  · 공식: Pi 블로그 최신 글 2026-12-04 ‘Developer Web Console’, 공식 노드 페이지는 여전히
 *    “apply to join the Pi Testnet”. 2025-02 오픈 네트워크 발표 = 기여 이력·신뢰도 순 점진 초대 + KYC.
 *  · UI 규칙: 이중부정 금지, ‘루머’·‘✅ 팩트’ 표기만, 시세·가격 전망 없음.
 */
const PI_NODE_RELAY_CHECK: CheckBlock = {
  slug: 'pi-node-mainnet-relay-2026',
  country: 'GLOBAL',
  date: '2026.12.09',
  title: 'Pi 노드 “메인넷 승인 중” 팩트체크 — 릴레이는 사실, 검증인 선정은 아직',
  titleEn: 'Fact-Check: Pi Nodes Running Mainnet Relays Are Real — “Mass Mainnet Node Selection” Is Not Announced',
  sub: '노드 앱에 mainnet_relay가 뜨고 로컬 블록 높이가 메인넷과 맞는 것은 사실입니다. 그 컴퓨터는 메인넷 체인을 중계하는 릴레이로 돌고 있습니다. 다만 릴레이는 합의에 참여하는 검증인(SuperNode)이 아니고, 같은 화면도 “아직 후보(candidate)이며 선정 전”이라고 스스로 밝힙니다. 메인넷은 여전히 프로토콜 28, 테스트넷은 30이며, 노드 앱 0.6.4는 10월 23일 나온 프로토콜 28 클라이언트입니다.',
  subEn: 'Screens showing mainnet_relay with a local block height matching Mainnet are real: that machine relays the Mainnet chain. But a relay is not a consensus validator (SuperNode), and the same screen still says the node is a candidate that has not been selected. Mainnet remains on Protocol 28 while Testnet is on 30, and Node 0.6.4 is the Protocol 28 client released on 23 October.',
  lead: '메인넷 릴레이로 도는 것은 사실입니다. 다만 “코어팀이 검증인으로 대량 선정 중”이라는 공식 발표는 없습니다.',
  leadEn: 'Mainnet relays are real. A “mass selection of Mainnet validators” has not been announced.',
  rumors: [
    '“파이 코어팀이 지금 테스트넷 노드를 메인넷 검증 노드로 대량 승인하고 있다”',
    '“노드 앱을 0.6.4로 업데이트하면 메인넷 노드로 승인된다”'
  ],
  rumorsEn: [
    '“Pi Core Team is mass-approving Testnet nodes into Mainnet validator nodes right now.”',
    '“Updating the Node app to 0.6.4 gets you approved as a Mainnet node.”'
  ],
  facts: [
    {
      tag: '사실 — 그 컴퓨터는 메인넷을 따라간다',
      tagEn: 'Fact — that machine follows Mainnet',
      text: '공개된 화면의 Local block number와 Latest block number가 모두 30,158,253이고, 환경은 mainnet_relay입니다. 같은 시각 Pi 메인넷 Horizon API의 원장은 30,173,177(2026-12-09 06:53 UTC)이었고 테스트넷은 2,812만 대였습니다. 14,924블록 차이는 약 5초/블록 기준 20시간 남짓으로, 게시물이 올라온 시점(20시간 전)과 맞아떨어집니다. 즉 그 노드는 테스트넷이 아니라 메인넷 체인을 동기화하고 있습니다.',
      textEn: 'In the published screen both the Local block number and the Latest block number read 30,158,253, and the environment is mainnet_relay. At the same time the Pi Mainnet Horizon API ledger stood at 30,173,177 (2026-12-09 06:53 UTC), while Testnet was around 28.12 million. The gap of 14,924 blocks is a little over 20 hours at roughly five seconds per block, which matches the post going up about 20 hours earlier. That node was syncing the Mainnet chain, not Testnet.'
    },
    {
      tag: '구분 — 릴레이는 검증인이 아니다',
      tagEn: 'Distinction — a relay is not a validator',
      text: '릴레이 노드는 원장과 트랜잭션을 받아 중계하는 역할이고, 합의로 블록을 확정하는 것은 검증인(SuperNode)입니다. 화면 본문도 “You\'re a node candidate. We have not selected the SuperNodes or Nodes that participate in the Pi Testnet yet which requires passing KYC. We will make selection soon.”라고 적어 검증인 선정이 아직 남아 있음을 밝힙니다.',
      textEn: 'A relay node receives and passes on ledgers and transactions; what finalises blocks by consensus is a validator (SuperNode). The screen’s own text says so: “You\'re a node candidate. We have not selected the SuperNodes or Nodes that participate in the Pi Testnet yet which requires passing KYC. We will make selection soon.” Selection is still pending.'
    },
    {
      tag: '맥락 — mainnet_relay는 새 기능이 아니다',
      tagEn: 'Context — mainnet_relay is not new',
      text: '공식 Docker 저장소 pinetwork/pi-node-docker에는 mainnet-relay 이미지가 p26.1.0 → p27.1.0(약 4개월 전 푸시) → p28.0.1(약 2개월 전 푸시)까지 버전별로 계속 배포돼 왔습니다. 노드 데스크톱 앱 0.6.4도 2026-10-23 릴리스로, 프로토콜 28 대응 클라이언트 업데이트입니다. 업데이트 자체는 메인넷 승인 절차가 아닙니다.',
      textEn: 'The official Docker repository pinetwork/pi-node-docker has shipped mainnet-relay images version after version: p26.1.0, then p27.1.0 (pushed about four months ago), then p28.0.1 (pushed about two months ago). The Node desktop app 0.6.4 was released on 23 October 2026 as the Protocol 28 client update. Updating it is not a Mainnet approval step.'
    },
    {
      tag: '공식 발표 — 여전히 없다',
      tagEn: 'Official announcement — still none',
      text: 'Pi 공식 블로그의 최신 글은 2026-12-04 ‘Developer Web Console’이고, 공식 노드 페이지는 지금도 “apply to join the Pi Testnet” 문구입니다. Pi는 2025년 2월 오픈 네트워크 발표에서 테스트넷 노드를 메인넷으로 옮기는 초대를 기여 이력·신뢰도 순으로 점진 진행하고 KYC를 요구한다고 밝혔습니다. “지금 대량 선정이 시작됐다”는 새 공지나 수치는 확인되지 않습니다.',
      textEn: 'The latest post on the official Pi blog is “Developer Web Console” dated 4 December 2026, and the official node page still says “apply to join the Pi Testnet.” In its February 2025 Open Network announcement Pi said invitations to move Testnet nodes to Mainnet would proceed gradually, ordered by contribution history and trust, and would require KYC. No new notice or figure announcing that mass selection has begun can be found.'
    }
  ],
  sources: [
    {
      label: 'Pi Node 공식 페이지',
      labelEn: 'Pi Node official page',
      url: 'https://node.minepi.com/',
      kind: 'primary',
      checkedAt: '2026.12.23'
    },
    {
      label: 'Pi 노드 릴리스 0.6.4 (2026-10-23)',
      labelEn: 'Pi Node release 0.6.4 (23 Oct 2026)',
      url: 'https://github.com/pi-node/pi-node/releases/tag/0.6.4',
      kind: 'primary',
      date: '2026.10.23',
      checkedAt: '2026.12.23'
    },
    {
      label: 'Pi Node Docker 태그 (mainnet-relay p26~p28)',
      labelEn: 'Pi Node Docker tags (mainnet-relay p26–p28)',
      url: 'https://hub.docker.com/r/pinetwork/pi-node-docker/tags',
      kind: 'primary',
      checkedAt: '2026.12.23'
    },
    {
      label: 'Pi 메인넷 Horizon API (프로토콜 28)',
      labelEn: 'Pi Mainnet Horizon API (Protocol 28)',
      url: 'https://api.mainnet.minepi.com/',
      kind: 'data',
      checkedAt: '2026.12.23'
    },
    {
      label: 'Pi 공식 블로그',
      labelEn: 'Official Pi blog',
      url: 'https://minepi.com/blog',
      kind: 'primary',
      checkedAt: '2026.12.23'
    }
  ]
};

/**
 * 2026-12-17 — 인스타 릴스 “파이코인의 진짜 실체” 팩트체크 (최상단)
 *  · 릴스가 묶어 놓은 10개 주장을 1차 원문과 대조: 2021 베트남 17GB · 2022 한국 신분증 보도 ·
 *    2023 베트남 조사/2025 하노이 경고 · 결제 요청 440만 Pi · 미국 1,000만 달러 소송/2026-01 명령 ·
 *    “진짜 채굴 아니다”(SCP) · 상장 첫날 고점 대비 70% · 노인·연금 사칭 경고 원문 · 바이낸스 86%·바이비트·OKX·크라켄.
 *  · 결론: 사건·발언은 실재하나 ① 17GB 출처는 미확정 ② 440만 Pi는 커뮤니티 집계(4,402,201.77)
 *    ③ 소송의 도난·비밀 매도는 원고 주장이며 법원은 증권·내부고발 청구를 수정 기회 없이 기각.
 *    → “전부 거짓”이 아니라 “실제 사건을 확정 판정처럼 묶었다”가 반박 포인트.
 *  · 비노출: 원본 인스타 릴스 URL·작성자 핸들은 싣지 않는다(상대 조회수 유입 방지, 주군 2026-12-17 결정).
 *  · 출처는 전부 앱 안에서 바로 눌러 열리는 링크(sources) — 1차 보도·공지·법원 명령·공식 FAQ·백서.
 *  · UI 규칙: 이중부정 금지, ‘루머’·‘✅ 팩트’ 표기만, 결론 우선, 미확정은 미확정으로 적는다. 시세 전망 없음.
 */
const PI_REEL_TRUTH_CHECK: CheckBlock = {
  slug: 'pi-reel-truth-2026',
  country: 'GLOBAL',
  date: '2026.12.17',
  title: '인스타 릴스 “파이코인의 진짜 실체” 팩트체크 — 사건은 실제, 확정 판정은 아니다',
  titleEn: 'Fact-Check: The Viral “What Pi Coin Really Is” Reel — Real Events, Not Settled Verdicts',
  sub: '결론부터: 릴스에 나오는 사건과 발언은 대부분 실제 기록에 있습니다. 2021년 베트남 신분증 17GB 판매 글, 2022년 전자신문의 검증자 신분증 노출 보도, 2023년 베트남 경찰 조사와 2025년 하노이 경찰 경고, OKX(2025-02-20)·크라켄(2026-03-13) 상장, 2025년 10월 제기된 미국 1,000만 달러 소송과 2026년 1월 15일 법원 명령까지 확인됩니다. 문제는 그 사건들을 확정 판정처럼 묶은 방식입니다. 2021년 17GB의 출처가 파이라는 점은 판매자 주장과 파이·Yoti의 부인이 맞선 채 조사 결과로 확정되지 않았고, 440만 Pi는 공식 피해 집계가 아니라 커뮤니티가 특정 주소 유입량을 합산한 값이며, 미국 소송의 도난·비밀 매도는 원고 주장이고 법원은 증권 관련 청구를 수정 기회 없이 기각했습니다. “진짜 채굴이 아니다”는 작업증명이 아니라는 뜻일 뿐 처음부터 공개된 SCP 신뢰 그래프 설계이고, 70% 급락은 상장 첫날 고점(2.10달러) 대비 계산이며, 노인·연금 얘기의 원문은 중국 지방 경찰의 사칭 범죄 경고이지 파이 본사가 노인을 겨냥했다는 판정이 아닙니다. 경고는 필요하지만 의혹·경고·소송 제기를 유죄 판결처럼 묶는 순간 그 경고는 팩트가 아니게 됩니다.',
  subEn: 'Bottom line: almost everything in the reel happened, and most of the quotes were really said. The 17GB sale of Vietnamese ID data in 2021, the 2022 ETNews report that Korean validators could see other users’ IDs, Vietnam’s 2023 police investigation and Hanoi police’s 2025 warning, the OKX listing on 20 February 2025 and Kraken’s on 13 March 2026, the $10 million US suit filed in October 2025 and the court order of 15 January 2026 — all of it is on the record. The problem is the way the reel bundles those events into settled verdicts. Whether the 17GB came from Pi is still a seller’s claim against denials by Pi and Yoti, with no investigation result confirming it; the 4.4 million Pi is a community sum of inflows to one address, not an official loss figure; and the theft and secret-selling allegations in the US suit are the plaintiff’s, with the court dismissing the securities claims without leave to amend. “It is not real mining” only means it is not proof-of-work — the SCP trust-graph design was published from the start; the 70% drop is measured from the first-day high of $2.10; and the elderly-and-pensions story traces to a Chinese local police warning about impersonation scams, not a finding that Pi targeted the elderly. The warning is warranted, but bundling suspicion, warnings and a filing into a guilty verdict is the moment it stops being a fact-check.',
  lead: '릴스의 사건·발언은 대부분 실재합니다. 다만 2021년 17GB 출처는 미확정, 440만 Pi는 커뮤니티 집계, 미국 소송의 도난 주장은 원고 측 주장이고 법원은 증권 청구를 기각했습니다.',
  leadEn: 'Most of the events and quotes in the reel are real. But the 17GB source is unconfirmed, the 4.4 million Pi is a community tally, and the US lawsuit’s theft claims are the plaintiff’s — the court dismissed the securities claims.',
  rumors: [
    '“2021년 17GB 신분증 유출은 파이가 저지른 것이고, 440만 Pi 피해와 노인 연금 사기까지 전부 파이 본사의 범죄다”',
    '“진짜 채굴도 아니고 상장 하루 만에 70% 폭락 — 미국 법원도 사기로 판결했고, 바이낸스 투표 86% 찬성은 배신당한 것이다”'
  ],
  rumorsEn: [
    '“The 17GB ID leak in 2021 was Pi’s own doing, and the 4.4 million Pi losses and the elderly pension scams are all crimes by Pi’s company.”',
    '“It is not even real mining, it crashed 70% on day one, a US court ruled it a scam, and the 86% Binance vote was betrayed.”'
  ],
  facts: [
    {
      tag: '2021년 17GB — 의혹과 부인 모두 사실, 출처는 미확정',
      tagEn: 'The 2021 17GB leak — claim and denial are both real; the source is not',
      text: '2021년 5월 VnExpress는 베트남 신분증과 개인정보 17GB가 판매 글에 올라왔고, 판매자가 “파이에서 가져왔다”고 주장했다고 보도했습니다. 파이 측은 베트남 신분증을 서버에 보관한 적이 없고 내부 점검에서도 유출 증거가 없었다고 했으며, 당시 KYC 업체였던 Yoti도 책임을 부인했습니다. 베트남 공안부의 조사 착수는 보도됐지만 파이가 출처로 확정됐다는 1차 결론은 확인되지 않았습니다. 정확한 문장은 “파이에서 유출됐다”가 아니라 “판매자가 파이에서 가져왔다고 주장했고 파이와 Yoti가 부인했다”입니다.',
      textEn: 'In May 2021 VnExpress reported that 17GB of Vietnamese ID documents and personal data was offered for sale and that the seller claimed it came from Pi. Pi said it never stored Vietnamese ID documents on its servers and that an internal review found no evidence of a leak, and Yoti, the KYC provider at the time, also denied responsibility. Vietnamese public security opening an investigation was reported, but no primary finding confirms Pi as the source. The accurate sentence is not “it leaked from Pi” but “the seller claimed it came from Pi, and Pi and Yoti denied it.”'
    },
    {
      tag: '2022년 한국 신분증 — 보도는 사실, 책임 확정은 아님',
      tagEn: 'Korean ID exposure in 2022 — the report is real; liability is not settled',
      text: '전자신문은 2022년 4월 13일 검증자 시스템에서 다른 이용자의 신분증·사진·영상을 대조했고 마스킹이 불완전해 주민등록번호 뒷자리까지 보였다는 복수의 검증자 주장을 보도했습니다. 옹호 측은 제출자 확인을 소홀히 한 결과라는 취지로 반박했습니다. 다만 기사만으로 유출 규모나 법적 책임이 확정되지는 않습니다 — 보도된 주장 단계이고, 이 사안에 대한 법원 판단이나 당국 결론은 확인되지 않았습니다.',
      textEn: 'On 13 April 2022 ETNews reported that validators in the verification system were comparing other users’ ID cards, photos and video clips, and that incomplete masking left the last digits of Korean resident numbers visible — multiple validators said so. Supporters of Pi countered that it reflected lax checking of who submitted the documents. The article alone does not establish the scale of any exposure or legal liability: these are reported allegations, and no court ruling or regulator conclusion on the matter has been confirmed.'
    },
    {
      tag: '베트남 경찰 — 조사·경고는 사실, 유죄 판정은 없다',
      tagEn: 'Vietnam police — investigation and warnings are real; there is no conviction',
      text: '2023년 6월 30일 VnExpress는 사이버보안·첨단범죄예방 부서가 지방 경찰과 함께 파이 관련 활동을 조사하고 다단계형 모집 정황을 경고했다고 전했습니다. 2025년 3월 3일 VietNamNet은 하노이 경찰이 실용적 응용 부족, 자체 부여한 가치, 베트남법상 법적 자산이 아니라는 점, 결제 수단으로 쓰면 처벌될 수 있다는 점을 경고했다고 보도했습니다. 이후 기소·유죄·종결 결론은 확인되지 않았습니다. “조사받았다”와 “사기로 확정됐다”는 다르고, “실사용이 없다”도 기술적 측정값이 아니라 경찰의 평가입니다.',
      textEn: 'On 30 June 2023 VnExpress reported that the cybersecurity and high-tech crime department was working with provincial police to look into Pi-related activity and warned of multi-level recruitment patterns. On 3 March 2025 VietNamNet reported Hanoi police warning that Pi lacks practical applications and relies on a self-assigned value, that it is not a legal asset under Vietnamese law, and that using it for payment can be punished. No indictment, conviction or closing conclusion has been confirmed since. “It was investigated” is not “it was found to be a scam,” and “nobody uses it” is a police assessment, not a measured figure.'
    },
    {
      tag: '결제 요청 440만 Pi — 수법은 사실, 총액은 커뮤니티 집계',
      tagEn: 'The 4.4 million Pi payment-request scam — real method, community total',
      text: '잔액이 큰 지갑을 찾아 가짜 결제 요청을 보내고 상대가 승인하면 즉시 전송돼 되돌릴 수 없는 사회공학 수법이 보도됐습니다. 프로토콜을 뚫은 해킹이 아니라 본인이 승인해야 빠져나가는 구조입니다. 4,402,201.77 Pi는 커뮤니티 계정이 특정 주소의 유입량을 2025년 7월부터 12월까지 월별로 합산한 값이며 공식 피해 집계가 아닙니다. 2025년 12월 30~31일 커뮤니티 공지와 이를 인용한 보도로 결제 요청 보내기 기능이 임시 중단됐지만, 코어팀의 공식 1차 공지와 총피해액, 재개 여부는 확인되지 않았습니다. 지금 지침은 하나입니다 — 모르는 결제 요청은 승인하지 않습니다.',
      textEn: 'A social-engineering method has been reported: find a wallet with a large balance, send it a fake payment request, and the moment the owner approves, the funds move and cannot be recovered. This is not a protocol hack — it only works if the owner approves. The figure 4,402,201.77 Pi is what a community account summed from monthly inflows to one address between July and December 2025; it is not an official loss tally. Community notices on 30–31 December 2025 and coverage citing them say the send-a-payment-request feature was suspended, but the Core Team’s own notice, a total loss figure and whether the feature is back are unconfirmed. The rule today is simple: never approve a payment request you did not expect.'
    },
    {
      tag: '미국 소송 — 제기는 사실, 내용은 원고 주장, 법원은 대부분 각하',
      tagEn: 'The US lawsuit — filed for real; allegations are the plaintiff’s; most claims dismissed',
      text: '하로 모엔(Harro Moen)이 2025년 10월 24일 캘리포니아 북부 연방지방법원에 SocialChain 등과 설립자들을 상대로 1,000만 달러를 청구하는 소송을 냈다는 보도가 있습니다. 무단 전송된 5,137 Pi와 비밀 매도 주장은 원고 측 주장이고 파이 측은 강하게 부인했습니다. 2026년 1월 15일 법원은 돈이 아닌 시간·데이터 투입만으로는 하위(Howey) 기준의 투자계약 요건을 채우지 못한다며 증권 관련 1·2번 청구를 수정 기회 없이 기각했고, 내부고발 청구도 수정 없이 기각했습니다. 사기·부당이득·캘리포니아 불공정경쟁 등 일부 청구만 보완 기회를 받았습니다. “법원이 사기로 판결했다”가 아니라 “청구 대부분이 문턱에서 잘리고 일부만 남았다”가 정확합니다.',
      textEn: 'Harro Moen is reported to have sued SocialChain, its founders and others in the US District Court for the Northern District of California on 24 October 2025, seeking $10 million. The alleged unauthorised transfer of 5,137 Pi and secret selling are the plaintiff’s allegations, and Pi strongly denies them. On 15 January 2026 the court dismissed the first and second securities claims without leave to amend, holding that contributing time and data rather than money does not satisfy the Howey investment-contract test, and dismissed the whistleblower claim without leave as well. Only some claims — fraud, unjust enrichment and California unfair competition among them — were given a chance to be amended. The accurate reading is not “a court ruled it a scam” but “most claims were cut at the threshold and a few survive for now.”'
    },
    {
      tag: '“진짜 채굴이 아니다” — 맞는 말이지만 숨긴 설계는 아니다',
      tagEn: '“It is not real mining” — true, but the design was never hidden',
      text: '파이 공식 FAQ는 파이가 비트코인식 작업증명이 아니라 스텔라 합의 프로토콜(SCP)과 연합비잔틴합의(FBA)를 응용한 합의를 쓴다고 설명합니다. 노드가 보안 서클의 합집합인 신뢰 그래프로 쿼럼을 만들어 합의하고, 휴대폰에서 누르는 버튼은 연산이 아니라 인간 확인과 신뢰 관계에 대한 보상입니다. 실제 합의 연산은 컴퓨터 노드가 합니다. 2025년 10월 MiCA 백서 v1.1도 SCP 포크 기반 합의, 최대 공급 1,000억, 모바일 기여 보상 구조를 명시하고 역할을 파이오니어·컨트리뷰터·앰버서더·노드로 나눕니다. “버튼만 누른다”는 묘사는 맞지만 그걸 숨겨 온 것처럼 말하면 틀립니다 — 처음부터 공개된 다른 방식이고, 남은 쟁점은 신뢰 그래프 방식의 실제 보안성과 노드 탈중앙화 수준입니다.',
      textEn: 'Pi’s official FAQ says Pi does not use Bitcoin-style proof-of-work but a consensus adapted from the Stellar Consensus Protocol (SCP) and Federated Byzantine Agreement: nodes form quorums over a trust graph — the union of security circles — and the tap on the phone rewards human confirmation and trust relationships rather than computation, while the actual consensus work runs on computer nodes. The MiCA whitepaper v1.1 (October 2025) likewise sets out SCP-fork consensus, a maximum supply of 100 billion and the mobile-contribution reward structure, and separates the roles of Pioneer, Contributor, Ambassador and Node. “You only press a button” is a fair description; presenting it as something Pi hid is not — it is a different design that was published from the start, and the open questions are how secure the trust-graph approach really is and how decentralised the node set is.'
    },
    {
      tag: '상장 첫날 70% — 고점 대비 계산이다',
      tagEn: 'The 70% first-day drop — measured from the high',
      text: '2025년 2월 20일 오픈 네트워크가 열리고 OKX 등에 상장했습니다. 블록미디어는 다음 날 코인마켓캡 기준 전일 대비 59.08% 내린 0.6955달러, 최고가 2.10달러 대비 70% 가까운 하락을 보도했습니다. 즉 70%는 고점 대비 수치이고, 개장 전 IOU 가격은 실제 토큰 가격이 아니므로 IOU 대비 하락과 섞으면 안 됩니다. 같은 달 말에는 2.99달러 고점도 있었습니다. 급락은 사실이지만 “사기라서 무너졌다”는 인과는 기사 제목의 프레이밍입니다.',
      textEn: 'The Open Network went live and listed on OKX and others on 20 February 2025. The next day BlockMedia reported a 59.08% drop to $0.6955 from the previous day and a fall of nearly 70% from the $2.10 high, on CoinMarketCap data. So the 70% is measured from the peak, and pre-launch IOU prices were not the real token’s price — a drop against the IOU is a different number. There was also a $2.99 high later that month. The fall happened; the causal framing that it collapsed “because it is a scam” is the headline’s framing, not the record.'
    },
    {
      tag: '노인·연금 — 원문은 중국 지방 경찰의 사칭 범죄 경고다',
      tagEn: 'The elderly-and-pensions line — a Chinese local police warning about impersonation scams',
      text: '2023년 7월 5일 헝양시 정부 사이트에 실린 경찰 경고(원 출처는 우시 경찰)는 “범죄자들이 파이를 이용해 무료 채굴과 선물을 미끼로 노인을 끌어들이고, 하선 모집 보상으로 피해자를 늘리며, 개인정보를 되팔고 연금을 편취한다”고 경고했습니다. 바이비트 CEO 벤 저우가 2025년 2월 20일 X에서 이 경고를 인용했고, 블록미디어가 그 인용을 기사로 옮겼고, 릴스는 그 기사 화면을 썼습니다. 파이 측은 경찰 경고와 무관하고 승인한 적이 없으며 중국 경찰 연락을 받은 적도 없다고, 사칭범 소행이라고 반박했습니다. 경고가 존재한다는 것은 사실이고, 파이 본사가 노인을 겨냥했다는 것은 미확정입니다.',
      textEn: 'A police warning posted on the Hengyang city government site on 5 July 2023 — originally from Wuxi police — said criminals were using Pi to lure elderly people with promises of free mining and gifts, growing the pool of victims through referral rewards, reselling their personal data and defrauding them of pensions. Bybit CEO Ben Zhou quoted that warning on X on 20 February 2025, BlockMedia turned the quote into an article, and the reel showed that article on screen. Pi responded that it has nothing to do with the warning, never approved anything of the kind, was never contacted by Chinese police, and that impersonators are to blame. That the warning exists is a fact; that Pi’s company targeted the elderly is unconfirmed.'
    },
    {
      tag: '바이낸스 86%·바이비트·상장 — 인기와 판정은 다른 문제다',
      tagEn: 'Binance’s 86%, Bybit’s CEO and the listings — popularity is not a verdict',
      text: '2025년 2월 17~27일 바이낸스 커뮤니티 투표에서 약 294,957표 중 86%가 상장에 찬성했다고 보도됐지만, 바이낸스는 결과가 참고용이고 상장 결정을 보장하지 않으며 공식 심사 절차로 평가한다고 밝혔습니다 — 미상장은 약속 위반이 아닙니다. 벤 저우는 2025년 2월 20일 “여전히 사기라고 생각한다, 바이비트는 사기를 상장하지 않는다”고 쓰고 상장을 거부했고, 파이 측은 문제의 계정과 무관하고 경찰 경고는 사칭범 관련이며 경찰 연락을 받은 적 없다고 반박했습니다. 발언과 반박 모두 사실이지만 거래소 대표의 판단은 법적 판정이 아닙니다. 같은 날 OKX가 PI/USDT 현물을 열었고, 크라켄은 2026년 3월 13일 거래를 시작했습니다.',
      textEn: 'In the Binance community vote of 17–27 February 2025, about 86% of roughly 294,957 votes backed a listing, according to coverage — but Binance said the result is advisory, does not decide a listing and is weighed through its formal review, so not being listed is not a broken promise. Ben Zhou wrote on 20 February 2025 that he still considers Pi a scam and that Bybit does not list scams, and refused the listing; Pi replied that it had no connection to the account that triggered the exchange, that the police warning concerns impersonators, and that it had never been contacted by police. The statement and the rebuttal both happened, but an exchange CEO’s judgment is not a legal finding. OKX opened PI/USDT spot trading the same day, and Kraken began trading Pi on 13 March 2026.'
    },
    {
      tag: '판정 — 경고는 필요하다, 확정 판정처럼 묶으면 팩트가 아니다',
      tagEn: 'Verdict — the warning is warranted; bundling it into a verdict is not fact-checking',
      text: '확인해야 할 것은 셋입니다. 첫째, 17GB 조사 결과 문서가 있는지 — 지금은 판매자의 주장과 파이·Yoti의 부인만 있습니다. 둘째, 결제 요청 피해의 공식 집계가 있는지 — 지금은 커뮤니티 합산뿐입니다. 셋째, 미국 법원에서 살아남은 청구가 무엇인지 — 증권·내부고발 청구는 수정 기회 없이 기각되고 일부만 보완 기회를 받았습니다. 파이의 위험은 실재합니다. 승인 유도 사기, 베트남의 결제 사용 제재, 노드 탈중앙화 논쟁, 상장 첫날의 가격 변동성은 모두 실제입니다. 그러나 그 위험을 “법원이 사기로 판결했다”로 바꿔 말하면 경고의 효력도 함께 잃습니다. 릴스는 실제 사건을 모아 놓고 그 사이에 없던 확정 판정을 끼워 넣었습니다.',
      textEn: 'Three things would settle it. First, a document showing the outcome of the 17GB investigation — today there is only the seller’s claim and the denials from Pi and Yoti. Second, an official tally of payment-request losses — today there is only a community sum. Third, which claims survived in the US court — the securities and whistleblower claims were dismissed without leave, and only some others may be amended. The risks around Pi are real: approval-driven scams, Vietnam’s ban on using crypto for payment, the argument over node decentralisation and the price swings of the first trading day all happened. But translating those risks into “a court ruled it a scam” costs the warning its force. The reel gathered real events and inserted a settled verdict that was never among them.'
    }
  ],
  sources: [
    {
      label: 'VnExpress — 2021년 17GB 판매 글(5-17)',
      labelEn: 'VnExpress — the 17GB listing (17 May 2021)',
      url: 'https://e.vnexpress.net/news/news/personal-data-leak-affects-thousands-of-vietnamese-4279503.html',
      kind: 'secondary',
      date: '2021.05.17',
      checkedAt: '2026.12.23'
    },
    {
      label: 'Cointelegraph — 파이·Yoti 부인',
      labelEn: 'Cointelegraph — Pi and Yoti deny the leak',
      url: 'https://cointelegraph.com/news/mobile-crypto-mining-app-possibly-connected-to-personal-data-leak',
      kind: 'secondary',
      checkedAt: '2026.12.23'
    },
    {
      label: '전자신문 — 검증자 신분증 노출 보도(2022-04-13)',
      labelEn: 'ETNews — validator ID exposure report (13 Apr 2022)',
      url: 'https://m.etnews.com/20220413000142',
      kind: 'secondary',
      date: '2022.04.13',
      checkedAt: '2026.12.23'
    },
    {
      label: 'VnExpress — 베트남 경찰 조사(2023-06-30)',
      labelEn: 'VnExpress — Vietnam police investigation (30 Jun 2023)',
      url: 'https://e.vnexpress.net/news/news/vietnam-launches-investigation-into-cryptocurrency-pi-4623837.html',
      kind: 'secondary',
      date: '2023.06.30',
      checkedAt: '2026.12.23'
    },
    {
      label: 'VietNamNet — 하노이 경찰 경고(2025-03-03)',
      labelEn: 'VietNamNet — Hanoi police warning (3 Mar 2025)',
      url: 'https://vietnamnet.vn/en/hanoi-police-warn-of-risks-in-pi-network-cryptocurrency-trading-2376809.html',
      kind: 'secondary',
      date: '2025.03.03',
      checkedAt: '2026.12.23'
    },
    {
      label: '블록미디어 — 첫날 59%·고점 대비 70%(2025-02-21)',
      labelEn: 'BlockMedia — -59% on day one, 70% off the high (21 Feb 2025)',
      url: 'https://www.blockmedia.co.kr/archives/862197',
      kind: 'secondary',
      date: '2025.02.21',
      checkedAt: '2026.12.23'
    },
    {
      label: '헝양 경찰 경고 원문 아카이브(2023-07-05)',
      labelEn: 'Hengyang police warning, archived (5 Jul 2023)',
      url: 'https://web.archive.org/web/20250221204435/https://www.hengyang.gov.cn/gaj/jqts/20230705/i3046572.html',
      kind: 'primary',
      date: '2023.07.05',
      checkedAt: '2026.12.23'
    },
    {
      label: 'CoinDesk — 바이비트 대표 발언(2025-02-21)',
      labelEn: 'CoinDesk — the Bybit CEO’s claim (21 Feb 2025)',
      url: 'https://www.coindesk.com/business/2025/02/21/bybit-ceo-labels-pi-network-a-scam-citing-official-police-warning',
      kind: 'secondary',
      date: '2025.02.21',
      checkedAt: '2026.12.23'
    },
    {
      label: 'Cointelegraph — 파이 측 반박',
      labelEn: 'Cointelegraph — Pi’s response',
      url: 'https://cointelegraph.com/news/pi-network-responds-bybit-scam-claims',
      kind: 'secondary',
      checkedAt: '2026.12.23'
    },
    {
      label: '바이낸스 투표 86% 보도',
      labelEn: 'Report on the Binance vote (86%)',
      url: 'https://en.spaziocrypto.com/crypto/binance-86-of-users-want-pi-network-listed/',
      kind: 'secondary',
      checkedAt: '2026.12.23'
    },
    {
      label: 'OKX — PI/USDT 현물 상장 공지(2025-02-20)',
      labelEn: 'OKX — PI/USDT spot listing notice (20 Feb 2025)',
      url: 'https://www.okx.com/en-us/help/okx-to-list-pi-pi-network-for-spot-trading',
      kind: 'primary',
      date: '2025.02.20',
      checkedAt: '2026.12.23'
    },
    {
      label: 'Kraken — 파이 거래 개시(2026-03-13)',
      labelEn: 'Kraken — Pi trading opens (13 Mar 2026)',
      url: 'https://blog.kraken.com/product/asset-listings/pi-is-available-for-trading',
      kind: 'primary',
      date: '2026.03.13',
      checkedAt: '2026.12.23'
    },
    {
      label: 'CoinLaw — 결제 요청 사기 수법',
      labelEn: 'CoinLaw — the payment-request scam',
      url: 'https://coinlaw.io/pi-network-scam-payment-requests-disabled/',
      kind: 'secondary',
      checkedAt: '2026.12.23'
    },
    {
      label: 'crypto.news — 결제 요청 기능 중단(2025-12)',
      labelEn: 'crypto.news — payment requests suspended (Dec 2025)',
      url: 'https://crypto.news/pi-network-suspends-payment-requests-scam-2025/',
      kind: 'secondary',
      date: '2025.12',
      checkedAt: '2026.12.23'
    },
    {
      label: 'BeInCrypto — 1,000만 달러 소송',
      labelEn: 'BeInCrypto — the $10 million lawsuit',
      url: 'https://beincrypto.com/pi-network-securities-fraud-lawsuit/',
      kind: 'secondary',
      checkedAt: '2026.12.23'
    },
    {
      label: '법원 명령 요약 — Moen v. SocialChain(2026-01-15)',
      labelEn: 'Court order summary — Moen v. SocialChain (15 Jan 2026)',
      url: 'https://app.midpage.ai/document/moen-v-socialchain-inc--694872b4-a66e-41cb-8323-7bdaace9ab94',
      kind: 'primary',
      date: '2026.01.15',
      checkedAt: '2026.12.23'
    },
    {
      label: 'Pi 공식 FAQ — SCP 합의',
      labelEn: 'Pi official FAQ — SCP consensus',
      url: 'https://minepi.com/faqs/how-can-pi-be-mined-on-mobile-phones-without-energy-consumption-typically-known-in-crypto-mining/',
      kind: 'primary',
      checkedAt: '2026.12.23'
    },
    {
      label: 'Pi MiCA 백서 v1.1(2025-11)',
      labelEn: 'Pi MiCA whitepaper v1.1 (Nov 2025)',
      url: 'https://minepi.com/wp-content/uploads/2025/11/MiCA-Whitepaper-Pi-1.pdf',
      kind: 'primary',
      date: '2025.11',
      checkedAt: '2026.12.23'
    }
  ]
};

/**
 * 2026-12-14 — $PI +20% 급등: 기업 유틸리티 vs 미확인 루머 (12-17 카드 아래)
 *  · 주군 12-14 승인으로 이 카드에 한해 거래소 시세를 싣는다. 단 '조회 시점의 기록'으로만 적고
 *    목표가·전망은 쓰지 않는다(앱 공통 원칙은 그대로 — 시세 전망 없음).
 *  · 시세: OKX 현물 PI-USDT ticker 2026-12-13 18:38 UTC(=12-14 03:38 KST)
 *    last 0.06479 / open24h 0.05392 → +20.2% / high 0.06544 / low 0.05225
 *    volCcy24h 4,226,902 USDT(약 423만 달러) / vol24h 72,093,987 PI
 *  · 온체인 수수료: Pi 메인넷 Horizon 원장 fee_pool 증가분(수수료가 그대로 쌓이는 카운터).
 *    ledger 30,250,760(2026-12-13 18:38 UTC) 24시간 증가 89,970 PI / 직전 7일 하루 평균 45,139 PI(315,971÷7)
 *    / 12-08 구간 41,345 PI — 한 주 전 수준이 4만 PI대였다.
 *  · DataLab: 공식 블로그 2026-12-10 'Pi DataLab Beta Launch'(minepi.com/blog/pi-datalab-beta/).
 *    기업은 datalab.minepi.com 에서 프로젝트 제출·심사, 파이오니어는 Pi Browser 앱에서 과제 수행,
 *    보상은 법정화폐가 아니라 Pi 또는 Pi 발행 토큰, 수령에 메인넷 지갑 필요. 초기 베타엔 과제 0건.
 *  · PiVerify: Pi2Day 2026-06-28 공개, 외부 사업자용 KYC·AML 서비스, 요금은 Pi 결제.
 *    건당 가격·유료 사용량·외부 고객 수는 미공개(crypto.news 2026-12-11 지적).
 *  · 미확인: 인과 단정('DataLab으로 3시간 만에 폭등')과 특정 기업 매수·계약 명단.
 *    X 원글 저자들(@okere_eberechi 17:55Z·@Pi_OM_2025 18:32Z)이 스스로 추측·질문으로 한정.
 *  · UI 규칙: 이중부정 금지, '루머'·'✅ 팩트' 표기만, 결론 우선, 미확정은 미확정으로 적는다.
 */
const PI_SURGE_ENTERPRISE_CHECK: CheckBlock = {
  slug: 'pi-surge-enterprise-2026',
  country: 'GLOBAL',
  date: '2026.12.14',
  title: '$PI +20% 급등 배경: 기업 유틸리티 vs 미확인 루머',
  titleEn: 'Why $PI Surged +20%: Enterprise Utility vs. Unconfirmed Rumors',
  sub: '결론부터: 급등과 거래대금, 온체인 사용량 증가는 확인되는 사실입니다. 2026-12-14 03:38 KST 기준 OKX 현물 PI-USDT는 $0.06479로 24시간 전($0.05392)보다 20.2% 올랐고(24시간 고점 $0.06544, 거래대금 약 423만 달러), 그 앞 24시간 동안 파이 메인넷이 거둔 수수료는 약 9만 PI로 직전 한 주 하루 평균(약 4.5만 PI)의 두 배였습니다. 12월 10일 Pi DataLab 베타가 기업 프로젝트 접수를 열었고, 기업이 Pi로 요금을 내는 PiVerify도 실재합니다. 다만 “DataLab 때문에 3시간 만에 폭등했다”는 인과 단정과 특정 기업의 매수·계약 명단은 어디에도 공개되지 않았습니다. 그 둘은 미확인입니다.',
  subEn: 'Bottom line: the price move, the turnover and the rise in on-chain activity are real. At 03:38 KST on 14 December 2026 (18:38 UTC on 13 December) OKX spot PI-USDT last traded at $0.06479 — up 20.2% from $0.05392 a day earlier, inside a 24-hour range of $0.05225 to $0.06544 with about $4.23 million of turnover. Over the 24 hours before that, Pi Mainnet collected roughly 90,000 PI in fees, about twice the ~45,000 PI daily average of the previous week. The Pi DataLab beta opened client project submissions on 10 December, and PiVerify really does let businesses pay Pi for identity checks. What has not been published anywhere is a causal link — “DataLab made it spike within three hours” — or a list of named enterprises buying or signing.',
  lead: 'OKX 현물 $0.0648(+20.2%)와 온체인 수수료 두 배는 사실입니다. 그 원인을 DataLab으로 단정하거나 어떤 기업이 샀다는 명단은 아직 공개되지 않았습니다.',
  leadEn: 'The +20.2% move to $0.0648 on OKX and on-chain fees near 90,000 PI a day are real. Neither a causal link to DataLab nor a list of enterprise buyers has been published.',
  rumors: [
    '“Pi DataLab 베타가 나오자 3시간 만에 $PI가 폭등했다 — 원인은 기업들의 신규 매수다”',
    '“기업들이 DataLab 과제 지급용 Pi를 거래소에서 사들이고 있고, 대기업 몇 곳이 이미 계약했다”'
  ],
  rumorsEn: [
    '“$PI exploded within three hours of the DataLab beta — enterprises are the new buyers.”',
    '“Companies are buying Pi on exchanges to fund DataLab payouts, and a few large enterprises have already signed.”'
  ],
  facts: [
    {
      tag: '사실 — 24시간 +20.2%, 거래대금 423만 달러',
      tagEn: 'Fact — +20.2% in 24 hours on $4.23M turnover',
      text: '2026-12-14 03:38 KST(2026-12-13 18:38 UTC) 조회 기준, OKX 현물 PI-USDT의 마지막 체결가는 $0.06479였습니다. 24시간 전 시가 $0.05392와 비교하면 +20.2%이고, 24시간 고점 $0.06544·저점 $0.05225를 오갔습니다. 24시간 거래대금은 4,226,902 USDT(약 423만 달러), 거래량은 7,209만 PI입니다. 이 값은 조회 시점의 기록이며 이후에도 계속 바뀝니다 — 목표가나 전망이 아니라 한 시점의 사실입니다.',
      textEn: 'At 03:38 KST on 14 December 2026 (18:38 UTC on 13 December) the last trade on OKX spot PI-USDT was $0.06479. Against the 24-hour open of $0.05392 that is +20.2%, inside a 24-hour range of $0.05225 to $0.06544. Turnover over the day was 4,226,902 USDT (about $4.23 million) on 72.1 million PI. These are the values at the time of the check and they keep moving; they are a record of one moment, not a target or a forecast.'
    },
    {
      tag: '사실 — 온체인 수수료 하루 약 9만 PI',
      tagEn: 'Fact — mainnet fees of about 90,000 PI a day',
      text: '파이 메인넷 원장의 수수료 풀(fee_pool) 증가분으로 계산하면, 2026-12-13 18:38 UTC에 끝난 24시간 동안 거둔 수수료는 89,970 PI입니다. 직전 7일의 하루 평균은 약 4.5만 PI(315,971 PI ÷ 7), 12월 8일 구간은 41,345 PI였습니다. 즉 최근 하루 네트워크 사용량이 한 주 전의 두 배 수준으로 올라온 것은 온체인 기록으로 확인됩니다. 다만 이 수수료에는 실패한 트랜잭션이 낸 몫도 들어가고, 기업이 Pi를 샀다는 뜻은 아닙니다 — 사용량의 지표입니다.',
      textEn: 'Measured as the growth of the fee pool on Pi Mainnet ledgers, the fees collected in the 24 hours ending 18:38 UTC on 13 December totalled 89,970 PI. The daily average over the preceding seven days was about 45,000 PI (315,971 PI over seven days), and the 8 December window was 41,345 PI. On-chain records therefore do confirm that network usage over the last day ran at roughly twice the level of a week earlier. Those fees also include what failed transactions paid, and they do not mean that enterprises bought Pi — they measure usage.'
    },
    {
      tag: '사실 — Pi DataLab 베타, 기업 접수 시작(12-10)',
      tagEn: 'Fact — Pi DataLab beta opens to business clients (10 Dec)',
      text: 'Pi Network는 2026년 12월 10일 공식 블로그로 Pi DataLab 베타 공개를 알렸습니다. 기업·AI 개발자·기관은 datalab.minepi.com에서 과제를 만들어 제출하고 심사를 받으며, 파이오니어는 Pi Browser의 DataLab 앱에서 조건에 맞는 과제를 골라 수행하고 보상을 받습니다. 보상은 법정화폐가 아니라 Pi 또는 Pi에서 발행된 토큰으로 지급되는 구조이고, Pi를 받으려면 메인넷 지갑이 있어야 합니다. 베타 시작 시점에는 수행할 과제가 아직 없었고 프로젝트는 승인 순서대로 열립니다. 참고로 파이의 KYC 인프라는 그 전까지 100만 명이 넘는 검증자가 수행한 5억 2,600만 건 이상의 검증 과제를 처리해 왔습니다.',
      textEn: 'Pi Network announced the Pi DataLab beta on its official blog on 10 December 2026. Businesses, AI developers and other organisations create and submit projects at datalab.minepi.com for review and approval; Pioneers browse tasks in the DataLab app inside Pi Browser, pick the ones they qualify for and are paid for eligible contributions. Compensation is designed to be paid in tokens — Pi or tokens launched on Pi — rather than fiat, and receiving Pi needs a Mainnet wallet. There were no tasks at the initial beta launch, and projects open as they are approved. For context, Pi’s KYC infrastructure had already coordinated more than 526 million validation tasks carried out by over a million human validators.'
    },
    {
      tag: '사실 — PiVerify, 기업이 Pi로 내는 KYC',
      tagEn: 'Fact — PiVerify sells identity checks for Pi',
      text: 'PiVerify는 2026년 6월 28일 Pi2Day에서 공개된 외부 기업용 신원인증 서비스로, 최근 외부 사업자에게 열렸습니다. 거래소·핀테크·데이터 플랫폼이 파이가 쌓은 AI+사람 검증 인프라(200여 개국, 1,800만 명 이상 KYC)를 자기 사용자 검증에 쓰고 요금을 Pi로 냅니다. 문서 진위·라이브니스 확인, 제재·AML 명단 스크리닝, 중복 계정 탐지, 정기 재확인까지 포함합니다. 다만 건당 가격, 실제 유료 사용량, 외부 고객 수는 공개되지 않았습니다 — 12월 11일 보도들도 이 점을 지적했습니다.',
      textEn: 'PiVerify is the identity-verification service for outside businesses that Pi unveiled at Pi2Day on 28 June 2026, and it has now opened to external clients. Exchanges, fintechs and data platforms can run their own users through the AI-plus-human verification stack Pi built — more than 18 million KYC-verified people in over 200 countries — and pay for it in Pi. It covers document authenticity and liveness checks, sanctions and AML screening, duplicate-account detection and periodic rechecks. What is not published is the price per check, actual paid usage or the number of outside clients — a point the 11 December coverage made as well.'
    },
    {
      tag: '미확인 — 원인 단정과 기업 명단',
      tagEn: 'Unconfirmed — the causal claim and the buyer list',
      text: 'X에는 “Pi DataLab이 나오자 3시간 만에 폭등했다”, “기업들이 과제 지급용 Pi를 거래소에서 사들이고 있다”는 글이 돌고 있습니다. 실제로 @okere_eberechi(12-13 17:55 UTC)는 그 가설을 “개인적 관찰이며 추측이고 공식 가격 설명이 아니다”라고 스스로 밝혔고, @Pi_OM_2025(18:32 UTC)는 “단기 랠리인지 생태계 관심 회귀인지”를 묻는 질문 형식입니다. Pi 코어팀 공식 블로그의 최신 글은 여전히 12월 10일 DataLab 베타이고, 가격 재료나 특정 기업의 매수·계약 명단을 밝힌 발표는 확인되지 않습니다. DataLab 과제 지급 재원을 어느 거래소에서 조달하는지도 공식 문서에 없습니다.',
      textEn: 'Posts on X are circulating that “$PI exploded within three hours of DataLab” and that “companies are buying Pi on exchanges to fund task payouts.” The authors themselves hedge: @okere_eberechi (13 Dec, 17:55 UTC) calls his version “a personal observation and speculation, not an official explanation for the recent price movement,” and @Pi_OM_2025 (18:32 UTC) asks whether this is a short-term rally or renewed interest. The latest post on the official Pi Core Team blog is still the 10 December DataLab beta, and no announcement identifies a price catalyst or names enterprises that are buying or have signed. Nor do the official documents say which exchange DataLab payouts are funded on.'
    },
    {
      tag: '판정 — 차트가 아니라 첫 기업 고객',
      tagEn: 'Verdict — the first enterprise client, not the candles',
      text: '이번 상승을 기업 유틸리티로 설명하려면 가격이 아니라 결제 기록을 봐야 합니다. ① DataLab 프로젝트가 실제로 승인되어 과제가 배포되는지 ② PiVerify에 외부 고객이 붙어 Pi 청구서가 나가는지 ③ 그 지급 재원이 거래소 매수로 이어지는지 — 이 세 가지가 순서대로 확인되면 유틸리티 기반 수요이고, 확인되지 않으면 단기 수급입니다. 지금 단계에서 어느 쪽이라고 단정할 근거는 없습니다. 12월 11일 보도가 짚은 것처럼 검증 건수·청구 건수·거래소에서 사들인 Pi의 양은 서로 다른 사건입니다.',
      textEn: 'To explain this move as enterprise utility, watch payment records rather than the chart. Three steps, in order: a DataLab project is actually approved and its tasks go out; an outside client runs PiVerify checks and is billed in Pi; and those payouts are funded by buying Pi on an exchange. If that chain appears, the demand is utility-based; if it does not, the move was short-term flow. At this stage there is no basis to declare either. As the 11 December coverage noted, the number of verification checks, the number of billable requests and the volume of Pi bought on exchanges are three different events.'
    }
  ],
  sources: [
    {
      label: 'OKX 현물 PI-USDT 시세 (12-14 03:38 KST 조회)',
      labelEn: 'OKX spot PI-USDT ticker (read 03:38 KST, 14 Dec)',
      url: 'https://www.okx.com/api/v5/market/ticker?instId=PI-USDT',
      kind: 'data',
      date: '2026.12.14',
      checkedAt: '2026.12.23'
    },
    {
      label: 'Pi 공식 블로그 — Pi DataLab Beta (2026-12-10)',
      labelEn: 'Official Pi blog — Pi DataLab Beta (10 Dec 2026)',
      url: 'https://minepi.com/blog/pi-datalab-beta/',
      kind: 'primary',
      date: '2026.12.10',
      checkedAt: '2026.12.23'
    },
    {
      label: 'Pi2Day 2026 — PiVerify 공개 (2026-06-28)',
      labelEn: 'Pi2Day 2026 — PiVerify unveiled (28 Jun 2026)',
      url: 'https://minepi.com/blog/pi2day2026/',
      kind: 'primary',
      date: '2026.06.28',
      checkedAt: '2026.12.23'
    },
    {
      label: 'PiVerify 포털 — 서비스 항목·요금 안내',
      labelEn: 'PiVerify portal — services and pricing',
      url: 'https://piverify.minepi.com/',
      kind: 'primary',
      checkedAt: '2026.12.23'
    },
    {
      label: 'crypto.news — 기업이 Pi로 내는 신원확인 (2026-12-11)',
      labelEn: 'crypto.news — businesses pay in PI for identity checks (11 Dec 2026)',
      url: 'https://crypto.news/pi-network-wants-businesses-to-pay-in-pi-for-identity-checks/',
      kind: 'secondary',
      date: '2026.12.11',
      checkedAt: '2026.12.23'
    },
    {
      label: 'Pi 메인넷 Horizon 원장 API — 수수료 풀',
      labelEn: 'Pi Mainnet Horizon ledger API — fee pool',
      url: 'https://api.mainnet.minepi.com/ledgers',
      kind: 'data',
      checkedAt: '2026.12.23'
    },
    {
      label: '검증 대상 글 — @okere_eberechi (12-13)',
      labelEn: 'The post being checked — @okere_eberechi (13 Dec)',
      url: 'https://x.com/okere_eberechi/status/2132172672452685845',
      kind: 'secondary',
      date: '2026.12.13',
      checkedAt: '2026.12.23'
    },
    {
      label: '검증 대상 글 — @Pi_OM_2025 (12-13)',
      labelEn: 'The post being checked — @Pi_OM_2025 (13 Dec)',
      url: 'https://x.com/pi_om_2025/status/2132181874185306512',
      kind: 'secondary',
      date: '2026.12.13',
      checkedAt: '2026.12.23'
    }
  ]
};

/**
 * 2026-12-22 — Pi 주간 수수료 730,407 PI “실사용 폭증”? (최상단)
 *  · 원문: BSCN 2026-12-21 https://bsc.news/news/pi-network-fees-730000-pi-week
 *  · 실측(Pi Horizon API /ledgers): ledger 30262446(2026-12-14 10:52:24 UTC) fee_pool 14,172,811.6127335 PI
 *    → ledger 30383406(2026-12-21 10:52:24 UTC) 14,903,218.2991868 PI. 차이 730,406.69 PI(BSCN 반올림 730,407 PI).
 *  · 비교: 직전 주 422,490 PI 대비 +73%, 직전 55주 주간 평균 184,658 PI의 약 4배(역대 최고 주간).
 *  · 일별: 12-15~19 매일 100,000 PI 초과, 12-18 정점 119,676 PI, 12-20 88,212 PI, 12-21 첫 11시간 23,703 PI.
 *  · 원인: 991레저 표본에서 실패 트랜잭션 50건 이상 레저가 수수료의 약 90%, 실패:성공 약 2.7:1.
 *    스텔라 기반이라 실패 트랜잭션도 수수료 차감. 기본 수수료 0.01 PI 유지(fee_stats last_ledger_base_fee 100000).
 *    예: ledger 30225622(12-12) 500건 중 499건 실패, 건당 1.0326582 PI, 총 516.33 PI — 1,726.75 PI 잔액 하나를 두고 경합.
 *  · 코어팀 공식 수수료 발표 없음(12-21 기준 blog 최신: 12-17 DataLab 첫 과제·12-10 DataLab 베타·12-04 Developer Web Console).
 *  · UI 규칙: 이중부정 금지, ‘루머’·‘✅ 팩트’ 표기만, 결론 우선, 시세 전망 없음, “실사용 급증” 단정 금지.
 */
const PI_WEEKLY_FEES_CHECK: CheckBlock = {
  slug: 'pi-weekly-fees-730k-2026',
  country: 'GLOBAL',
  date: '2026.12.22',
  title: '파이 주간 수수료 730,407 PI “실사용 폭증”? — 수치는 사실, 원인은 대부분 실패 트랜잭션',
  titleEn: 'Fact-Check: Pi Weekly Fees of 730,407 PI — the Number Is Real, the “Utility Surge” Is Not',
  sub: '결론부터: 수수료 급증은 사실입니다. 파이 메인넷 원장의 수수료 풀(fee_pool)은 2026-12-14 10:52 UTC(레저 30262446) 14,172,812 PI에서 2026-12-21 10:52 UTC(레저 30383406) 14,903,218 PI로 일주일 만에 730,407 PI 늘었습니다. 직전 주 422,490 PI보다 73% 많고, 직전 55주 주간 평균 184,658 PI의 약 4배로 BSCN이 집계한 기간의 최대 주간입니다. 다만 이 수수료를 “실사용(유틸리티) 급증”의 증거로 읽는 것은 과장입니다. BSCN이 뽑은 991개 레저 표본에서 실패 트랜잭션 50건 이상인 레저가 수수료의 약 90%를 냈고, 실패는 성공의 약 2.7배였습니다. 파이는 스텔라 기반이라 실패한 트랜잭션도 수수료를 냅니다. 기본 수수료는 0.01 PI 그대로이고, 코어팀이 수수료 인상이나 사용량 급증을 발표한 적도 없습니다. 수수료 소각 총량만으로 실사용 증가를 단정할 수 없으며, 성공 트랜잭션 수와 비중을 함께 봐야 합니다.',
  subEn: 'Bottom line: the fee jump is real. The Pi Mainnet fee pool rose from 14,172,812 PI at ledger 30262446 (10:52 UTC on 14 December 2026) to 14,903,218 PI at ledger 30383406 (10:52 UTC on 21 December) — 730,407 PI in seven days. That is 73% more than the 422,490 PI of the week before and nearly four times the 184,658 PI average of the 55 preceding Monday-to-Monday weeks, the biggest week BSCN has recorded. Reading it as proof of a surge in real utility is an overstatement, though. In BSCN’s random sample of 991 ledgers, ledgers carrying 50 or more failed transactions accounted for about 90% of the fees, and failed transactions outnumbered successful ones by roughly 2.7 to 1. Pi runs on Stellar-based software, where a failed transaction still pays its fee. The base fee is unchanged at 0.01 PI, and the Core Team has made no announcement of a fee increase or a usage surge. Total fee burn cannot establish a rise in real use on its own; the number and share of successful transactions have to be read with it.',
  lead: '파이 주간 수수료가 730,407 PI로 튄 것은 사실입니다. 전주보다 73%, 55주 평균의 약 4배입니다. 다만 표본에서는 실패 트랜잭션이 수수료의 약 90%를 냈고 기본 수수료는 0.01 PI 그대로입니다.',
  leadEn: 'Pi’s weekly fees really jumped to 730,407 PI — up 73% on the week, about 4× the 55-week average. But failed transactions paid about 90% of the fees in BSCN’s sample, and the base fee is still 0.01 PI.',
  rumors: [
    '“파이 주간 수수료 730,407 PI 폭증 = 실사용(유틸리티) 급증 신호다”',
    '“수수료가 이만큼 쌓였으니 기본 수수료가 올랐거나, 네트워크가 갑자기 바빠진 것이다”'
  ],
  rumorsEn: [
    '“Pi’s weekly fees just hit 730,407 PI — proof that real utility is taking off.”',
    '“With this much fee burn, the base fee must have gone up or the network suddenly got busy.”'
  ],
  facts: [
    {
      tag: '실측 — 수수료 풀 +730,407 PI, 측정 방법부터',
      tagEn: 'The measurement — fee pool up 730,407 PI',
      text: '파이의 모든 수수료는 메인넷 원장의 수수료 풀(fee_pool)에 누적되고, 레저마다 그 누적값이 기록됩니다. 공개 Pi Horizon API에서 2026-12-14 10:52:24 UTC에 닫힌 레저 30262446의 fee_pool은 14,172,811.61 PI, 정확히 7일 뒤인 2026-12-21 10:52:24 UTC에 닫힌 레저 30383406의 fee_pool은 14,903,218.30 PI였습니다. 차이는 730,406.69 PI로, BSCN이 반올림해 “730,407 PI”로 썼습니다(이 카드 작성 시 같은 레저 값을 API로 다시 대조). BSCN은 지난해 11월 24일부터 같은 방식으로 55개 주간을 비교해 주간 평균 184,658 PI, 직전 주 422,490 PI(+73%)를 계산했고, 이번 주가 그 표본의 최고치라고 밝혔습니다. 그 앞 최고는 11월 초 359,625 PI, 5월 중순 344,347 PI였고 가장 적은 6월 주는 약 44,000 PI였습니다. BSCN은 발행 시점 시세로 약 37,700달러에 해당한다고 환산했습니다.',
      textEn: 'Every fee paid on Pi Mainnet is added to a network fee pool, and each ledger records the pool’s running total. On Pi’s public Horizon API, ledger 30262446 — closed at 10:52:24 UTC on 14 December 2026 — recorded a fee_pool of 14,172,811.61 PI, and ledger 30383406, closed exactly seven days later at 10:52:24 UTC on 21 December, recorded 14,903,218.30 PI. The difference is 730,406.69 PI, which BSCN rounded to “730,407 PI” (the ledger values were re-read from the same API for this card). Comparing 55 earlier Monday-to-Monday weeks back to 24 November 2025, BSCN put the average week at 184,658 PI and the previous week at 422,490 PI (+73%), and reported this as the highest week in that sample. Earlier peaks were 359,625 PI in early November and 344,347 PI in mid-May; the quietest weeks in June saw about 44,000 PI. BSCN converted the total to about $37,700 at its publication-time price.'
    },
    {
      tag: '일별 흐름 — 매일 10만 PI 이상, 12-18 정점 119,676 PI',
      tagEn: 'The daily path — over 100,000 PI a day, peaking at 119,676 PI on 18 Dec',
      text: '한 번의 튐이 아니라 며칠 이어졌습니다. BSCN 집계로 2026-12-15부터 12-19까지 닷새 연속 하루 수수료가 100,000 PI를 넘었고, 12-18에 119,676 PI로 가장 많았습니다. 12-20 일요일에는 88,212 PI로 줄었고, 12-21 월요일 첫 11시간은 23,703 PI였습니다. 다만 하루 수수료는 그날 성공한 거래의 양만이 아니라 실패한 거래가 낸 몫을 함께 더한 값입니다.',
      textEn: 'It was not one spike but several days in a row. By BSCN’s count, daily fees topped 100,000 PI on each day from 15 to 19 December 2026, peaking at 119,676 PI on 18 December. They eased to 88,212 PI on Sunday the 20th, and the first 11 hours of Monday the 21st saw 23,703 PI. Daily fees, however, add what failed transactions paid to what successful ones paid — they do not measure successful activity alone.'
    },
    {
      tag: '원인 — 실패 트랜잭션이 수수료의 약 90% (표본 991 레저)',
      tagEn: 'The cause — failed transactions carried about 90% of the fees (991-ledger sample)',
      text: 'BSCN이 그 주의 레저 가운데 무작위로 991개를 뽑아 보니, 실패 트랜잭션이 50건 이상 들어 있는 레저가 수수료의 약 90%를 차지했습니다. 같은 표본에서 실패 트랜잭션 수는 성공의 약 2.7배였습니다. 파이는 스텔라를 기반으로 한 소프트웨어 위에서 돌기 때문에, 블록에 들어간 뒤 실패한 트랜잭션도 수수료를 그대로 냅니다. 한 예로 2026-12-12 07:43:44 UTC에 닫힌 레저 30225622는 1,726.75 PI짜리 청구 가능 잔액 하나를 두고 500건을 보낸 블록이었고, 그중 499건이 실패했는데도 건당 1.0326582 PI(그날 기본 수수료의 약 52배)를 냈습니다. 이 블록 하나는 그날 수수료의 1%도 안 됐지만, 실패 트랜잭션이 몰린 레저가 수수료를 끌어올린다는 패턴은 같은 주 표본에서 확인됩니다.',
      textEn: 'In a random sample of 991 ledgers from the week, BSCN found that ledgers containing 50 or more failed transactions accounted for about 90% of the fees. In the same sample, failed transactions outnumbered successful ones by roughly 2.7 to 1. Pi runs on Stellar-based software, so a transaction that fails after entering a block still pays its fee. One example: ledger 30225622, closed at 07:43:44 UTC on 12 December 2026, was a block of 500 transactions competing for a single 1,726.75 PI claimable balance. Only one succeeded; the 499 that failed still paid 1.0326582 PI each — about 52 times the day’s 0.01 PI base fee. That one block was under 1% of the day’s fees, but the same week’s sample shows the pattern: ledgers crowded with failed transactions are what lift the total.'
    },
    {
      tag: '기본 수수료는 0.01 PI 그대로',
      tagEn: 'The base fee is still 0.01 PI',
      text: '수수료 단가가 올라서가 아닙니다. 카드 작성 시점 Pi Horizon의 fee_stats에서 last_ledger_base_fee는 100,000 스트롭, 즉 0.01 PI로 기존과 같았습니다. BSCN도 기본 수수료가 오르지 않았고 달라진 것은 거래량이라고 적었습니다. 2026-12-21 기준 Pi 코어팀 블로그 최신 글은 12-17 Pi DataLab 첫 과제와 12-10 DataLab 베타, 12-04 개발자 웹 콘솔이며, 수수료 인상이나 수수료 제도 변경을 알리는 공식 발표는 확인되지 않았습니다.',
      textEn: 'The price per fee did not change. At the time of writing, Pi Horizon’s fee_stats showed last_ledger_base_fee at 100,000 stroops — 0.01 PI, as before. BSCN likewise noted that the base fee has not moved and that what changed is volume. As of 21 December 2026 the latest posts on the Pi Core Team blog are Pi DataLab’s first task (17 Dec), the DataLab beta (10 Dec) and the Developer Web Console (4 Dec); no official announcement of a fee increase or a fee-schedule change was found.'
    },
    {
      tag: '판정 — 수수료 소각 총량만으로 “실사용 급증”을 단정할 수 없다',
      tagEn: 'Verdict — total fee burn cannot establish a utility surge',
      text: '수수료 풀 증가는 네트워크가 처리한 활동의 양을 보여 주는 지표이지만, 성공한 거래와 실패한 거래가 같은 수수료를 내는 구조라서 그대로 “실사용”이 되지 않습니다. 실사용 증가를 주장하려면 ① 성공 트랜잭션 수와 전체에서 차지하는 비중 ② 활성 주소 수 ③ 결제·앱 호출 같은 실제 유틸리티 거래가 함께 늘었는지를 봐야 합니다. 지금 확인되는 것은 “수수료가 최근 몇 주 사이 크게 늘었다”이고, 그 원인의 대부분은 실패 트랜잭션의 반복 지출입니다. “유틸리티 급증 신호”라고 단정하는 것은 과장이고 오해를 부릅니다.',
      textEn: 'A rising fee pool shows how much activity the network processed, but successful and failed transactions pay the same fee, so it is not by itself a measure of real use. To argue that real use is growing, three things have to be shown together: (1) the number of successful transactions and their share of the whole; (2) active addresses; and (3) real utility transactions — payments and app calls — rising alongside. What is confirmed today is that fees have risen sharply over recent weeks, with failed transactions’ repeated spending as most of the cause. Calling it a “surge in utility” is overstated and misleads.'
    },
    {
      tag: '직접 확인하는 법 — 시세가 아니라 Horizon 원장을 본다',
      tagEn: 'How to check it yourself — read the Horizon ledger, not the price',
      text: '누구나 같은 숫자를 대조할 수 있습니다. Pi Horizon API의 /ledgers/{번호}에서 fee_pool 값을 읽어 두 시점의 차이를 계산하고, /fee_stats에서 last_ledger_base_fee로 기본 수수료를 확인하면 됩니다. 이 카드의 두 레저는 30262446(12-14 10:52 UTC)과 30383406(12-21 10:52 UTC)입니다. 거래소 시세나 개인 게시글의 주장이 아니라 원장 기록만으로 측정의 대부분이 재현됩니다.',
      textEn: 'Anyone can reproduce the same numbers. Read fee_pool from Pi Horizon API’s /ledgers/{sequence} for two dates and take the difference, and read last_ledger_base_fee from /fee_stats for the base fee. The two ledgers this card uses are 30262446 (14 Dec, 10:52 UTC) and 30383406 (21 Dec, 10:52 UTC). Ledger records alone reproduce most of the measurement — no exchange price or personal post needed.'
    }
  ],
  sources: [
    {
      label: 'BSCN — Pi 주간 수수료 730,000 PI 보도 (2026-12-21)',
      labelEn: 'BSCN — Pi weekly fees hit 730,000 PI (21 Dec 2026)',
      url: 'https://bsc.news/news/pi-network-fees-730000-pi-week',
      kind: 'secondary',
      date: '2026.12.21',
      checkedAt: '2026.12.23'
    },
    {
      label: 'BSCN X 글 (2026-12-21)',
      labelEn: 'BSCN on X (21 Dec 2026)',
      url: 'https://x.com/BSCNews/status/2134960067300790476',
      kind: 'secondary',
      date: '2026.12.21',
      checkedAt: '2026.12.23'
    },
    {
      label: 'Pi Horizon API — ledger 30383406 (12-21 10:52 UTC)',
      labelEn: 'Pi Horizon API — ledger 30383406 (21 Dec, 10:52 UTC)',
      url: 'https://api.mainnet.minepi.com/ledgers/30383406',
      kind: 'data',
      date: '2026.12.21',
      checkedAt: '2026.12.23'
    },
    {
      label: 'Pi Horizon API — ledger 30262446 (12-14 10:52 UTC)',
      labelEn: 'Pi Horizon API — ledger 30262446 (14 Dec, 10:52 UTC)',
      url: 'https://api.mainnet.minepi.com/ledgers/30262446',
      kind: 'data',
      date: '2026.12.14',
      checkedAt: '2026.12.23'
    },
    {
      label: 'Pi Horizon API — fee_stats (기본 수수료)',
      labelEn: 'Pi Horizon API — fee_stats (base fee)',
      url: 'https://api.mainnet.minepi.com/fee_stats',
      kind: 'data',
      checkedAt: '2026.12.23'
    },
    {
      label: 'Pi 공식 블로그 (최신 공지)',
      labelEn: 'Official Pi blog (latest posts)',
      url: 'https://minepi.com/blog/',
      kind: 'primary',
      checkedAt: '2026.12.23'
    },
    {
      label: 'BSCN — 499 실패 트랜잭션 블록 (2026-12-14)',
      labelEn: 'BSCN — the 499-failed-transaction block (14 Dec 2026)',
      url: 'https://bsc.news/news/pi-network-fee-pool-14-million-pi',
      kind: 'secondary',
      date: '2026.12.14',
      checkedAt: '2026.12.23'
    },
    {
      label: 'BSCN — 주간 수수료 2배 초과 보도 (2026-12-14)',
      labelEn: 'BSCN — weekly fees more than double the usual pace (14 Dec 2026)',
      url: 'https://bsc.news/news/pi-network-weekly-fees-double',
      kind: 'secondary',
      date: '2026.12.14',
      checkedAt: '2026.12.23'
    }
  ]
};

/**
 * 2026-12-23 (P0-D) — 방한 팩트체크: 한국 입국, 돈 내는 사이트가 공식인가?
 *  · 2026-12-23 공식 원문 확인: k-eta.go.kr 공지(2026-11-23 한시 면제 2027-12-31까지 연장),
 *    k-eta.go.kr 신청 안내(수수료 10,000원·입국신고서 면제·유효 3년), k-eta.go.kr 수수료 안내(약 3% 온라인 결제 수수료·불허 시에도 환불 없음),
 *    법무부 출입국·외국인정책본부 국경관리(K-ETA·전자입국신고서 무료, K-ETA 소지자는 신고 대상 아님),
 *    전자입국신고 공식 홈페이지(e-arrivalcard.go.kr). 면제 22개국 명단은 2026년 공지(주후랑크푸르트 총영사관 2026-05-20)
 *    및 Korea.net 2026-11-25 보도로 교차 확인. 2028년 이후 면제 연장은 이번 공지에 없다.
 *  · UI 규칙: 이중부정 금지, ‘루머’·‘✅ 팩트’ 표기, 결론 우선, 시세 없음.
 */
const KETA_ARRIVAL_CHECK: CheckBlock = {
  slug: 'keta-arrival-fees-2026',
  country: 'KR',
  date: '2026.12.23',
  title: '한국 입국, 돈 내는 사이트가 공식인가?',
  titleEn: 'Is a Paid Korea Entry Site Official?',
  sub: '결론부터: 돈을 받는 K-ETA·전자입국신고서 대행 사이트는 대한민국 정부의 공식 창구가 아닙니다. K-ETA 신청은 k-eta.go.kr 또는 공식 앱 K-ETA에서만 받고, 정부는 어떤 대행기관도 지정하지 않았습니다. 공식 수수료는 1인 10,000원(온라인 결제 수수료 약 3% 별도, 심사 결과와 관계없이 환불 없음)입니다. ① K-ETA 한시 면제는 2026-11-23 법무부 공지로 2027-12-31까지 1년 연장됐고, 대상은 현재 면제 중인 22개 국가·지역입니다(2028년 이후는 이번 공지에 없습니다). ② 전자입국신고서(e-Arrival Card)는 무료이고, 도착 3일 전부터 e-arrivalcard.go.kr에서 냅니다. ③ 유효한 K-ETA 승인이 있으면 전자입국신고서는 내지 않아도 되고, 반대로 K-ETA 면제 국가 국민은 K-ETA 없이 들어오므로 전자입국신고서를 내야 합니다(원하면 수수료를 내고 K-ETA를 신청해 입국신고서를 생략할 수 있습니다).',
  subEn: 'Bottom line: a site that charges you to “apply for K-ETA” or “file your arrival card” is not an official Korean government channel. K-ETA applications are taken only at k-eta.go.kr or the official K-ETA app, and the government has designated no agency. The official fee is KRW 10,000 per person (about US$7–8, plus roughly 3% online payment surcharge, non-refundable whatever the outcome). (1) On 23 November 2026 the Ministry of Justice extended the temporary K-ETA exemption for one year, to 31 December 2027; it covers the 22 countries and regions currently exempt (nothing about 2028 is in this notice). (2) The e-Arrival Card is free and is filed at e-arrivalcard.go.kr from three days before arrival. (3) A valid K-ETA approval exempts you from the e-Arrival Card; an exempt-country national, without K-ETA, does need the e-Arrival Card — unless they choose to pay and apply for K-ETA to skip it.',
  lead: '돈을 받는 입국 대행 사이트는 공식 창구가 아닙니다. K-ETA는 공식 수수료 10,000원(k-eta.go.kr), 전자입국신고서는 무료(e-arrivalcard.go.kr)입니다. K-ETA 한시 면제 22개국은 2027년 12월 31일까지 연장됐습니다.',
  leadEn: 'A site charging for Korea entry help is not official. K-ETA costs KRW 10,000 at k-eta.go.kr; the e-Arrival Card is free at e-arrivalcard.go.kr. The 22-country K-ETA exemption now runs to 31 December 2027.',
  rumors: [
    '“한국 입국 전에 K-ETA·전자입국신고서를 대행해 주는 사이트에서 수수료를 내야 빨리 처리된다”',
    '“K-ETA 면제는 2026년 말에 끝나고, K-ETA가 있으면 전자입국신고서도 따로 내야 한다”'
  ],
  rumorsEn: [
    '“You have to pay an agency site to get your K-ETA or arrival card processed quickly before entering Korea.”',
    '“The K-ETA exemption ends at the end of 2026, and even with K-ETA you must still file a separate arrival card.”'
  ],
  facts: [
    {
      tag: '① K-ETA 한시 면제 — 22개 국가·지역, 2027년 12월 31일까지',
      tagEn: '① The temporary exemption — 22 countries and regions, through 31 December 2027',
      text: '법무부는 2026년 11월 23일 공지로 K-ETA 한시 면제 기간을 1년 연장해 2027년 12월 31일까지 시행한다고 밝혔습니다(2027년 1월 1일~12월 31일, 한국시간 기준). 대상은 “현재 K-ETA 한시 면제 조치가 적용 중인 국가”이고, 이 공지는 국가 명단을 다시 싣지 않습니다. 2026년 공지(주후랑크푸르트 대한민국 총영사관 2026-05-20 등)가 밝힌 22개 국가·지역은 아시아 5곳(일본·대만·홍콩·싱가포르·마카오), 미주 2곳(미국·캐나다, 괌 포함), 유럽 13곳(영국·독일·프랑스·이탈리아·네덜란드·스페인·폴란드·스웨덴·핀란드·노르웨이·벨기에·덴마크·오스트리아), 오세아니아 2곳(호주·뉴질랜드)입니다. 본인 해당 여부는 K-ETA 신청 과정에서 여권 인적사항면을 촬영하면 ‘K-ETA 면제 대상’ 안내창으로 확인합니다. 2028년 이후 면제 연장은 이번 공지에 없습니다.',
      textEn: 'On 23 November 2026 the Ministry of Justice announced a one-year extension of the temporary K-ETA exemption through 31 December 2027 (1 January–31 December 2027, KST). It applies to “countries currently covered by the temporary exemption,” and the notice does not reprint the list. The 22 countries and regions named in the 2026 notices (e.g. the Korean Consulate-General in Frankfurt, 20 May 2026) are: Asia — Japan, Taiwan, Hong Kong, Singapore, Macao; the Americas — the United States (including Guam), Canada; Europe — the United Kingdom, Germany, France, Italy, the Netherlands, Spain, Poland, Sweden, Finland, Norway, Belgium, Denmark, Austria; Oceania — Australia, New Zealand. You can check your own status by photographing your passport bio page while starting a K-ETA application: a pop-up says you are exempt. No extension beyond 2027 is part of this notice.'
    },
    {
      tag: '② K-ETA 공식 수수료 — 1인 10,000원, 공식 창구는 k-eta.go.kr과 공식 앱뿐',
      tagEn: '② The official K-ETA fee — KRW 10,000, and the only official channels',
      text: 'K-ETA 공식 신청 수수료는 1인 한국돈 10,000원(약 7~8달러)이고, 온라인 결제 수수료(통상 약 3%)가 별도로 붙습니다. 수수료는 심사 비용이라 신청이 불허되거나 거절돼도 환불되지 않습니다. 공식 안내는 “K-ETA 신청은 오직 www.k-eta.go.kr 또는 모바일앱(K-ETA)에서만 가능”하다면서, 대행·급행 서비스를 내세워 고액 수수료를 받는 유사 사이트를 주의하라고 적고 있습니다. 정부는 K-ETA를 대신해 줄 대행기관을 지정하지 않았고, 특정인의 신청을 빠르게 처리하는 급행 서비스는 존재하지 않습니다. 심사는 보통 72시간 이내지만 접수량에 따라 더 걸릴 수 있습니다.',
      textEn: 'The official K-ETA fee is KRW 10,000 per person (about US$7–8), plus an online payment processing fee (usually around 3%). The fee is for the application and examination, so it is not refunded even if the application is denied. The official guidance states that K-ETA applications are possible only at www.k-eta.go.kr or the K-ETA mobile app, and warns of look-alike sites that charge high fees for “agency” or “express” service. The government has designated no agency, and there is no expedited processing: review normally takes up to 72 hours and may take longer depending on volume.'
    },
    {
      tag: '③ 전자입국신고서 — 무료, 도착 3일 전부터 e-arrivalcard.go.kr',
      tagEn: '③ The e-Arrival Card — free, at e-arrivalcard.go.kr from three days before arrival',
      text: '대한민국 전자입국신고서(e-Arrival Card)는 종이 입국신고서를 온라인으로 내는 제도로, 이용은 무료입니다. 대한민국 도착 3일 전부터 전자입국신고 홈페이지(www.e-arrivalcard.go.kr)에서 PC나 모바일웹으로 작성·제출할 수 있고, 별도 승인 절차는 없습니다. 제출한 뒤 72시간 안에 입국하지 않으면 무효가 되므로 다시 내야 합니다. 대한민국 국민, 국내에 외국인등록을 마친 사람(영주증·국내거소신고증 포함), 유효한 K-ETA 승인 소지자, 항공기 승무원 등은 원칙적으로 제출 대상이 아닙니다.',
      textEn: 'Korea’s e-Arrival Card is the online version of the paper entry declaration, and it is free. You can fill it in at www.e-arrivalcard.go.kr on a PC or mobile web from three days before arrival (KST) and submit it with no separate approval step. It is valid only if you enter within 72 hours of submitting; otherwise you must file it again. Korean citizens, registered foreign residents (including permanent resident and domestic residence cards), holders of a valid K-ETA approval and aircraft crew are, in principle, not required to file it.'
    },
    {
      tag: '④ K-ETA 승인자는 전자입국신고서를 내지 않는다 — 면제 국민은 낸다',
      tagEn: '④ A valid K-ETA exempts you from the e-Arrival Card — exempt nationals do file it',
      text: '두 제도는 서로 다른 것이고, 겹치는 지점이 하나 있습니다. 유효기간이 남은 K-ETA 승인을 가진 외국인은 전자입국신고서 제출 대상에서 빠집니다(법무부 출입국·외국인정책본부 안내). 반대로 K-ETA 한시 면제 국가 국민은 K-ETA 없이 들어오므로 전자입국신고서를 내야 합니다. 면제 국민도 “입국신고서 작성 생략 등 K-ETA 신청에 따른 혜택”을 원하면 수수료를 내고 K-ETA를 신청할 수 있습니다. K-ETA 승인은 비자가 아니며, 입국 허용 여부는 입국심사 결과로 최종 결정됩니다. K-ETA 유효기간은 3년(여권 만료일이 더 짧으면 그때까지)이고, 여권을 재발급받으면 다시 신청해야 합니다.',
      textEn: 'The two systems are separate, with one point of overlap. A foreign national holding a valid K-ETA approval is not a person required to submit the e-Arrival Card (Ministry of Justice / Korea Immigration Service guidance). Conversely, a national of an exempt country enters without K-ETA, so they do need the e-Arrival Card. Exempt nationals may still pay and apply for K-ETA if they want its benefits, such as skipping the arrival card. K-ETA is not a visa, and admission is decided finally by the immigration officer. A K-ETA approval is valid for three years (or until passport expiry if sooner) and must be renewed if you get a new passport.'
    },
    {
      tag: '⑤ 유료 대행·급행 사칭 — 무엇을 보고 구별하나',
      tagEn: '⑤ Paid “agency” and “express” look-alikes — how to tell',
      text: '공식 창구는 k-eta.go.kr(또는 공식 앱 K-ETA)과 e-arrivalcard.go.kr 두 곳입니다. 그 밖의 사이트가 “K-ETA 신청 대행”·“긴급 처리”·“도착 전 필수 등록”을 내세우며 결제를 요구하면 공식 창구가 아닙니다. ① 주소가 go.kr 도메인인지 ② 공식 수수료 10,000원과 무료인 전자입국신고서보다 훨씬 비싼 금액을 요구하지 않는지 ③ 비밀구절·지갑 개인키·계좌 비밀번호 같은 것을 묻지 않는지 확인하세요. 법무부는 “K-ETA 센터는 제3자(대행 등)에게 지급한 수수료에 책임이 없다”고 공식 안내에 적고 있습니다.',
      textEn: 'The only official channels are k-eta.go.kr (or the official K-ETA app) and e-arrivalcard.go.kr. Any other site demanding payment for “K-ETA agency service,” “urgent processing” or a “required pre-arrival registration” is not an official channel. Check: (1) is the address a go.kr domain; (2) does it charge far more than the official KRW 10,000 fee or the free e-Arrival Card; (3) does it ask for a passphrase, a wallet private key or a bank password. The Ministry of Justice states in its official guidance that the K-ETA Center is not liable for any fee paid to a third party such as an agency.'
    },
    {
      tag: '⑥ 직접 확인하는 법 — 공지 날짜와 원문',
      tagEn: '⑥ Check it yourself — notice date and sources',
      text: '이 카드는 2026-12-23에 k-eta.go.kr 공지(2026-11-23 “대한민국 전자여행허가제(K-ETA) 한시 면제 기간 연장 알림”), k-eta.go.kr 신청 안내·수수료 안내, 법무부 출입국·외국인정책본부 “국경관리” 안내, 전자입국신고 공식 홈페이지를 직접 확인했습니다. 면제 기간과 국가 명단은 이후 공지로 바뀔 수 있으니, 출발 전 k-eta.go.kr 공지사항의 최신 글을 다시 확인하세요.',
      textEn: 'For this card, on 23 December 2026 we read the k-eta.go.kr notice of 23 November 2026 (“Extension of the Temporary K-ETA Exemption”), the k-eta.go.kr application and fee guides, the Ministry of Justice immigration service’s “Border control” page and the e-Arrival Card site. The exemption period and country list can change with later notices — check the latest notice at k-eta.go.kr before you travel.'
    }
  ],
  sources: [
    {
      label: '법무부 K-ETA 공지 — 한시 면제 기간 연장 (2026-11-23, 한국어)',
      labelEn: 'Ministry of Justice K-ETA notice — exemption extended (23 Nov 2026, Korean)',
      url: 'https://www.k-eta.go.kr/portal/board/viewboarddetail.do?bbsSn=332883&locale=KO',
      kind: 'primary',
      date: '2026.11.23',
      checkedAt: '2026.12.23'
    },
    {
      label: '법무부 K-ETA 공지 — 한시 면제 기간 연장 (2026-11-23, English)',
      labelEn: 'Ministry of Justice K-ETA notice — exemption extended (23 Nov 2026, English)',
      url: 'https://www.k-eta.go.kr/portal/board/viewboarddetail.do?bbsSn=332884&locale=EN',
      kind: 'primary',
      date: '2026.11.23',
      checkedAt: '2026.12.23'
    },
    {
      label: 'K-ETA 신청 안내 — 수수료 10,000원·유효 3년·입국신고서 면제 [07]',
      labelEn: 'K-ETA application guide — KRW 10,000, 3-year validity, arrival-card exemption [07]',
      url: 'https://www.k-eta.go.kr/portal/guide/viewetaapplication.do?locale=KO',
      kind: 'primary',
      checkedAt: '2026.12.23'
    },
    {
      label: 'K-ETA 수수료 안내 — 10,000원 + 온라인 결제 수수료 약 3%, 환불 없음',
      labelEn: 'K-ETA fee guide — KRW 10,000 plus about 3% online payment fee, non-refundable',
      url: 'https://www.k-eta.go.kr/portal/guide/viewetafeeinformation.do',
      kind: 'primary',
      checkedAt: '2026.12.23'
    },
    {
      label: '법무부 출입국·외국인정책본부 — 국경관리 (K-ETA·전자입국신고서 무료·신고 면제)',
      labelEn: 'Korea Immigration Service — Border control (K-ETA, free e-Arrival Card, exemptions)',
      url: 'https://immigration.go.kr/immigration/1514/subview.do',
      kind: 'primary',
      checkedAt: '2026.12.23'
    },
    {
      label: '전자입국신고 공식 홈페이지 (e-arrivalcard.go.kr)',
      labelEn: 'e-Arrival Card official site (e-arrivalcard.go.kr)',
      url: 'https://www.e-arrivalcard.go.kr/portal/main/index.do',
      kind: 'primary',
      checkedAt: '2026.12.23'
    },
    {
      label: '주후랑크푸르트 총영사관 — K-ETA 한시 면제 대상 22개 국가·지역 (2026-05-20)',
      labelEn: 'Korean Consulate-General in Frankfurt — the 22 exempt countries and regions (20 May 2026)',
      url: 'https://overseas.mofa.go.kr/de-frankfurt-ko/brd/m_9514/view.do?seq=1153470',
      kind: 'primary',
      date: '2026.05.20',
      checkedAt: '2026.12.23'
    },
    {
      label: 'Korea.net — K-ETA 면제 2027년까지 연장 (2026-11-25)',
      labelEn: 'Korea.net — temporary K-ETA exemption extended to 2027 (25 Nov 2026)',
      url: 'https://www.korea.net/NewsFocus/Society/view?articleId=303446',
      kind: 'secondary',
      date: '2026.11.25',
      checkedAt: '2026.12.23'
    }
  ]
};

/**
 * 2026-12-25 — OUSD $1.53B · Pi 테스트넷 x402 · CEX.IO 종료 (최상단)
 *  · OUSD: BSCN 2026-12-24 (open-usd-ousd-supply-1-5-billion) — 9/30 $454.5M → 12/24 약 $1.535B(DefiLlama 11위),
 *    체인별 Tempo 744.9M·Base 302.3M·Ethereum 274.2M·Solana 213.4M, Bridge 준비금 $1.536B(100.13%).
 *  · OpenRouter×MPP: Tempo 공식 블로그 2026-12-22 / OpenRouter 문서 — Tempo 에서 OUSD 가 기본 토큰, $10 충전 = 10.50 OUSD.
 *  · OCC: 12-18 조건부 최종 승인·12-21 개점 발표(Guardian 12-25). 신탁 인가 ≠ GENIUS Act 발행사 지정, 최종 규칙 2027-01-18 시행.
 *    미 재무부 최종 규칙 12-23 (sb0721 — 주 규제 동등성 원칙·최대 12개월 전환 유예). Open Standard 12-21 글: 발행사는 현재 Bridge Building Inc.
 *  · Pi×RoboPay: 검증 대상 글 @Jiangsu_markets 2026-12-25 13:49 UTC(=22:49 KST) status/2136459208497529000.
 *    확인된 것: Pi 공식 블로그 11-24 Ecosystem Summit 회고 — 11/17~19 서밋에서 OpenMind 의 RoboPay 가 테스트넷 x402 시연. 메인넷 제휴 공지 없음.
 *  · CEX.IO: 12-24 거래 종료·미체결 취소 예정(완료 공식 미확인 — CMC AI 12-25), 12-28~2027-01-11 시장가 USDC 전환·고정/최저가 보장 없음·01-11 영구 제거.
 *    Pi 메인넷 지갑은 무관.
 *  · UI 규칙: 이중부정 금지, ‘루머’·‘✅ 팩트’ 표기, 결론 우선, 시세 전망 없음.
 */
const OUSD_X402_CEX_CHECK: CheckBlock = {
  slug: 'ousd-x402-cex-2026',
  country: 'GLOBAL',
  date: '2026.12.25',
  title: 'OUSD 15.3억 달러 · Pi 테스트넷 x402 · CEX.IO 종료: 과장과 실제 레일 구분',
  titleEn: 'OUSD $1.53B, Pi Testnet x402 & CEX.IO Exit: Separating Rails From Rumors',
  sub: '결론부터: 이 세 소식은 각각 사실과 과장이 섞여 있습니다. ① OUSD 공급은 9월 30일 4억 5,450만 달러에서 12월 24일 약 15억 3,000만 달러로 3.4배 늘어 DefiLlama 스테이블코인 11위가 됐고, OpenRouter AI 에이전트는 Stripe·Tempo의 Machine Payments Protocol(MPP)로 Tempo에서 OUSD 등으로 크레딧을 충전하는 기능이 실제로 가동 중입니다. 다만 OCC가 12월 18일 조건부로 승인한 Bridge National Trust Bank의 신탁은행 인가는 GENIUS Act상 정식 결제 스테이블코인 발행사 지정과 별개이고, 그 규칙은 2027년 1월 18일 시행됩니다. 12월 25일 기준 OUSD 발행사 표기는 여전히 Bridge Building Inc.입니다. ② Pi 코어팀이 RoboPay와 공식 파트너십을 체결했다는 주장은 확정되지 않았습니다. 확인되는 것은 11월 17~19일 Pi Ecosystem Summit에서 OpenMind의 RoboPay가 Pi 테스트넷에서 x402 에이전트 결제를 시연한 것까지이며, 메인넷 상용 제휴 공지는 없습니다. RoboPay가 Stripe의 MPP도 지원한다는 것은 별개 기능이고, MPP와 x402는 같은 기계 결제 문제를 푸는 서로 다른 레일입니다. ③ CEX.IO는 12월 24일 PI 거래 종료와 미체결 주문 취소를 예정했고(12월 25일 기준 완료 여부는 공식 미확인), 남은 거래소 잔액은 12월 28일~2027년 1월 11일 처리 시점의 시장가로 USDC로 자동 전환된 뒤 1월 11일 영구 제거될 예정입니다. 고정가나 최저가 보장은 없습니다. Pi 메인넷 지갑에 보관된 Pi는 거래소 전환 대상이 아니어서 영향이 없습니다.',
  subEn: 'Bottom line: each of the three stories mixes verified fact with exaggeration. (1) OUSD supply rose from $454.5 million at its 30 September launch to about $1.53 billion on 24 December — 3.4× in 12 weeks, the 11th-largest stablecoin on DefiLlama — and OpenRouter AI agents can now top up credits on Tempo with OUSD and other stablecoins over Stripe and Tempo’s Machine Payments Protocol (MPP); that service is live. But the trust-bank charter the OCC approved conditionally for Bridge National Trust Bank on 18 December is separate from designation as a payment stablecoin issuer under the GENIUS Act, whose rule takes effect on 18 January 2027. As of 25 December the issuer named for OUSD is still Bridge Building Inc. (2) A claim that the Pi Core Team signed an official partnership with RoboPay is not confirmed. What is on record is a demo at the Pi Ecosystem Summit (17–19 November) in which OpenMind’s RoboPay showed an x402 agent payment on Pi Testnet; no commercial Mainnet partnership has been announced. RoboPay also supporting Stripe’s MPP is a separate capability — MPP and x402 are different rails solving the same machine-payment problem. (3) CEX.IO scheduled PI trading to end and open orders to be cancelled on 24 December (official confirmation of completion had not appeared as of 25 December). Remaining exchange balances will be converted to USDC at the market rate when processed between 28 December and 11 January 2027, with no fixed or minimum rate guaranteed, and PI will be removed on 11 January. Pi held in a separate Pi Mainnet wallet is not subject to the conversion and is unaffected.',
  lead: 'OUSD는 12주 만에 15.3억 달러로 3배 뛰었고 AI 에이전트 결제가 실제로 가동 중입니다. RoboPay는 Pi 테스트넷 x402 시연까지만 확인됐으며(메인넷 제휴 미확정), CEX.IO 거래 종료는 거래소 잔액만 해당되고 메인넷 지갑은 무관합니다.',
  leadEn: 'OUSD tripled to $1.53B and AI agents already pay on Tempo, RoboPay demoed x402 on Pi Testnet (no confirmed Mainnet deal), and CEX.IO scheduled trading to end Dec 24 while Pi Mainnet wallets stay untouched.',
  rumors: [
    '“Pi 코어팀이 RoboPay와 공식 파트너십을 체결했다 — 메인넷 상용 제휴가 확정됐다”',
    '“OCC 신탁은행 인가로 OUSD 발행사가 GENIUS Act 결제 스테이블코인 발행사로 지정됐고, CEX.IO 거래 종료로 Pi 메인넷 지갑의 Pi까지 USDC로 바뀐다”'
  ],
  rumorsEn: [
    '“The Pi Core Team signed an official partnership with RoboPay — a commercial Mainnet deal is confirmed.”',
    '“OCC trust-bank approval made OUSD’s issuer a GENIUS Act payment stablecoin issuer, and CEX.IO’s exit will turn Pi in Mainnet wallets into USDC too.”'
  ],
  facts: [
    {
      tag: '① OUSD — 9월 30일 $454.5M → 12월 24일 약 $1.53B, 12주 만에 3.4배',
      tagEn: '① OUSD — $454.5M on 30 Sep to about $1.53B on 24 Dec, 3.4× in 12 weeks',
      text: 'Open USD(OUSD)는 Stripe 계열사 Bridge가 발행하는 달러 연동 스테이블코인입니다. BSCN이 12월 24일 네 체인의 컨트랙트 totalSupply를 합산한 값은 약 15억 3,396만 달러로, 9월 30일 출시 당시 4억 5,450만 달러의 약 3.4배입니다. 체인별로는 Tempo 7억 4,490만, Base 3억 2,300만, Ethereum 2억 7,420만, Solana 2억 1,340만 개이며, Bridge 준비금 페이지의 15억 3,690만 달러(공급의 100.13%, 국채 87.8%·현금 12.2%)와 맞습니다. DefiLlama 스테이블코인 목록에서는 11위입니다. BSCN은 12월 3일 10억 5,000만 달러에서 12월 5일 14억 9,000만 달러로 이틀 만에 약 4억 3,500만 달러가 늘었다고 덧붙였고, 그 물량을 어느 사업자가 발행했는지는 공개되지 않았습니다.',
      textEn: 'Open USD (OUSD) is a dollar-pegged stablecoin issued by Bridge, a Stripe company. On 24 December BSCN summed the totalSupply of the OUSD contracts on four chains and got about $1.5339 billion — roughly 3.4× the $454.5 million of supply at launch on 30 September. By chain: 744.9 million on Tempo, 302.3 million on Base, 274.2 million on Ethereum and 213.4 million on Solana. That matches the $1.536 billion on Bridge’s reserves page (100.13% of supply; 87.8% in Treasuries, 12.2% in cash). On DefiLlama’s stablecoin list OUSD ranks 11th. BSCN also noted that supply jumped by about $435 million in two days, from $1.05 billion on 3 December to $1.49 billion on 5 December; which businesses minted those tokens has not been published.'
    },
    {
      tag: '② AI 에이전트 결제 — OpenRouter가 Tempo에서 OUSD로 크레딧 충전 (가동 중)',
      tagEn: '② AI agent payments — OpenRouter agents top up with OUSD on Tempo (live)',
      text: '12월 22일 Tempo 공식 블로그와 OpenRouter 문서는 AI 에이전트가 작업 도중 OpenRouter 크레딧이 떨어지면 스스로 충전하는 기능을 공개했습니다. 에이전트는 OpenRouter의 크레딧 구매 엔드포인트에 요청을 보내 HTTP 402 응답으로 결제 조건을 받고, Stripe와 Tempo가 공동 개발한 Machine Payments Protocol(MPP)로 Tempo 체인에서 OUSD 등 스테이블코인을 결제합니다. Stripe가 결제를 확인하면 OpenRouter 계정에 크레딧이 들어갑니다. 문서상 Tempo에서는 OUSD가 기본 토큰이고, 10달러 충전에 기본 수수료 5%를 더해 보통 10.50 OUSD가 청구됩니다(최소 5달러). MPP는 이 밖에 카드 등 Stripe가 지원하는 결제 수단도 함께 받습니다. 기능은 이미 켜져 있으며, 이용자가 정한 한도 안에서만 결제됩니다.',
      textEn: 'On 22 December the official Tempo blog and OpenRouter’s documentation announced that AI agents can now top up their own OpenRouter credits when a balance runs low mid-task. The agent calls OpenRouter’s credit-purchase endpoint, receives payment terms in an HTTP 402 response, and pays in OUSD or another supported stablecoin on the Tempo chain over the Machine Payments Protocol (MPP) co-authored by Stripe and Tempo. Once Stripe verifies the payment, credits are added to the OpenRouter account. Per the documentation, OUSD is the default token on Tempo, and a $10 top-up usually costs 10.50 OUSD including the default 5% fee (minimum $5). MPP also accepts other methods Stripe supports, such as cards. The feature is live and spends only within the limit the account owner sets.'
    },
    {
      tag: '③ OCC 신탁 인가 ≠ GENIUS Act 발행사 지정 — 시행은 2027년 1월 18일',
      tagEn: '③ An OCC trust charter is not GENIUS Act issuer approval — that rule starts 18 Jan 2027',
      text: 'OCC는 2026년 12월 18일 Bridge National Trust Bank에 개점을 조건부로 최종 승인했고, 12월 21일 Bridge와 Stripe가 이를 발표했습니다. 인가 범위는 신탁회사 활동과 관련 서비스이고, Open Standard는 수 주 안에 OUSD 발행·준비금 관리·상환을 이 은행으로 넘긴다고 밝혔습니다. 그러나 Guardian의 분석대로 이 신탁 인가는 GENIUS Act상 허용 결제 스테이블코인 발행사 지정이 아닙니다. GENIUS Act 최종 규칙은 2027년 1월 18일 시행되고, 그날부터 보험에 들지 않은 국립은행이 연방 허용 결제 스테이블코인 발행사로 발행하려면 OCC의 사전 승인(또는 일시적 면제)이 필요합니다. OCC는 12월 14일부터 발행사 신청과 면제 요청을 접수했고, 12월 25일 기준 공개 표에 Bridge 관련 두 회사는 보이지 않았습니다(신청 여부 자체는 확인되지 않습니다). 12월 23일 미 재무부는 GENIUS Act 최종 규칙의 다른 한 축으로 주(州) 규제의 연방 동등성 판단 원칙과 기존 주 면허 발행사 최대 12개월 전환 유예를 발표했습니다. 12월 25일 기준 Open Standard 안내에는 OUSD 발행사가 여전히 Bridge Building Inc.로 적혀 있습니다.',
      textEn: 'On 18 December 2026 the OCC granted Bridge National Trust Bank final conditional approval to open, and on 21 December Bridge and Stripe announced it. The charter covers trust-company activities and related services; Open Standard said OUSD issuance, reserve management and redemption will move to the bank in the coming weeks. As Guardian’s analysis notes, however, the trust charter does not designate the bank as a permitted payment stablecoin issuer under the GENIUS Act. The GENIUS Act final rule takes effect on 18 January 2027, and from that day an uninsured national bank issuing as a federal qualified payment stablecoin issuer needs prior OCC approval (or a temporary waiver). The OCC began accepting issuer applications and waiver requests on 14 December; as of 25 December neither Bridge entity appeared in its public tables — which does not establish whether either has filed. On 23 December the U.S. Treasury issued the other part of the GENIUS Act final rule: principles for judging whether a state regime is substantially similar to the federal framework, plus a transitional safe harbor of up to twelve months for existing state-licensed issuers. As of 25 December, Open Standard’s guidance still lists Bridge Building Inc. as the issuer of OUSD.'
    },
    {
      tag: '④ Pi × RoboPay — 확인된 것은 11월 테스트넷 x402 시연까지, 메인넷 제휴는 미확정',
      tagEn: '④ Pi × RoboPay — a Testnet x402 demo in November; no Mainnet partnership confirmed',
      text: '12월 25일 22:49 KST(13:49 UTC) X 계정 @Jiangsu_markets는 중국어로 “Pi Network(@PiCoreTeam)가 Fabric Foundation(@FabricFND)이 개발한 로봇 결제 인프라 RoboPay와 협력 관계를 맺었고, 나는 이 소식이 사실임을 확인했다”고 올렸습니다. Pi 코어팀이 RoboPay와 메인넷 상용 제휴를 맺었다는 공식 발표는 확인되지 않습니다. Pi 공식 블로그의 11월 24일 Ecosystem Summit 회고는 11월 17~19일 서밋에서 “OpenMind의 RoboPay”가 테스트 Pi 결제 뒤 서비스 명령을 전달하는 x402 테스트넷 시연을 했다고 적고 있고, BSCN도 같은 내용을 전했습니다. RoboPay 문서는 Fabric Foundation 이름으로 공개돼 있으며, 같은 요청에서 x402와 Stripe MPP를 함께 제시해 결제자가 고르게 합니다. MPP는 Stripe가 Tempo와 공동 개발한 기계 결제 프로토콜이고, x402는 HTTP 402로 결제하는 별도 표준입니다. RoboPay가 두 레일을 지원한다는 기능이 Pi와의 제휴를 뜻하지는 않습니다.',
      textEn: 'At 22:49 KST on 25 December (13:49 UTC) the Chinese-language X account @Jiangsu_markets posted that “Pi Network (@PiCoreTeam) has established a partnership with RoboPay, the robot-payment infrastructure developed by Fabric Foundation (@FabricFND),” adding that it had confirmed the news as true. No official announcement of a commercial Mainnet partnership between the Pi Core Team and RoboPay has been found. What the official Pi blog’s 24 November Ecosystem Summit recap records is that at the 17–19 November summit “OpenMind’s RoboPay” demoed an x402 payment on Testnet — a Test-Pi payment followed by delivery of a service command — and BSCN reported the same. RoboPay’s documentation is published under the Fabric Foundation name and says a single request can carry both x402 and Stripe MPP challenges for the payer to choose from. MPP is the machine-payments protocol co-authored by Stripe and Tempo; x402 is a separate standard that pays through HTTP 402. RoboPay supporting both rails is a capability of its own and does not amount to a partnership with Pi.'
    },
    {
      tag: '⑤ CEX.IO — 12월 24일 거래 종료 예정, 잔액은 12월 28일~1월 11일 USDC 전환 · 메인넷 지갑은 무관',
      tagEn: '⑤ CEX.IO — trading was scheduled to end 24 Dec; balances convert to USDC 28 Dec–11 Jan; Mainnet wallets untouched',
      text: 'TokenPost가 12월 23일 전한 대로 CEX.IO는 12월 24일 남은 PI 거래를 종료하고 미체결 주문을 취소할 예정이었습니다. 12월 25일 CoinMarketCap AI 업데이트도 “12월 24일 종료 예정이었고 완료 여부는 확인되지 않았다”고 적었습니다. 거래소에 남은 PI 잔액은 12월 28일부터 2027년 1월 11일 사이에 처리 시점의 시장가로 USDC로 자동 전환되며, 고정 환율이나 최저가 보장은 없습니다. CEX.IO는 1월 11일 PI를 플랫폼에서 영구 제거할 예정입니다. 전환 대상은 CEX.IO 계정 안의 잔액뿐이고, 별도로 보관하는 Pi 메인넷 지갑의 Pi는 이번 조치와 무관합니다.',
      textEn: 'As TokenPost reported on 23 December, CEX.IO was scheduled to end remaining PI trading and cancel open orders on 24 December. CoinMarketCap’s AI update on 25 December likewise said trading was scheduled to end on 24 December and that completion had not been confirmed. Remaining PI balances on the exchange will be converted to USDC between 28 December and 11 January 2027 at the market rate when processed, with no fixed or minimum rate guaranteed. CEX.IO is scheduled to remove PI from the platform permanently on 11 January. Only balances held in a CEX.IO account are converted; Pi kept in a separate Pi Mainnet wallet is not affected by this action.'
    },
    {
      tag: '판정 — 상장은 오고 가지만 남는 것은 규제권 달러·기계 결제 레일·직접 쥔 지갑',
      tagEn: 'Verdict — listings come and go; what remains is regulated dollars, machine-payment rails and wallets you hold',
      text: '세 소식을 하나로 꿰면 질문은 셋입니다. ① 규제권 달러: OUSD 공급 증가와 AI 에이전트 결제 가동은 확인된 사실이지만, 은행 인가와 GENIUS Act 발행사 지정은 다른 관문이고 기준일은 2027년 1월 18일입니다. ② 기계 결제 레일: MPP는 Tempo와 Stripe에서 이미 가동 중이고, Pi에서는 RoboPay의 테스트넷 x402 시연까지 확인됩니다. 메인넷 제휴와 상용화는 그와 별개로 확인해야 할 사건입니다. ③ 직접 쥔 지갑: 거래소가 PI 취급을 끝내도 Pi 메인넷 지갑의 Pi는 그대로입니다. 상장은 오고 가지만 이 세 가지 레일이 남습니다.',
      textEn: 'Read the three stories together and three questions remain. (1) Regulated dollars: the rise in OUSD supply and live AI-agent payments are verified, but a bank charter and GENIUS Act issuer designation are separate gates, with 18 January 2027 as the date that matters. (2) Machine-payment rails: MPP is already live on Tempo and Stripe, and on Pi the record goes as far as RoboPay’s x402 demo on Testnet — a Mainnet partnership and commercial launch would have to be confirmed separately. (3) Wallets you hold: an exchange can stop handling PI without touching Pi in a Pi Mainnet wallet. Listings come and go; these three rails stay.'
    }
  ],
  sources: [
    {
      label: 'BSCN — OUSD 공급 12주 만에 $1.53B (2026-12-24)',
      labelEn: 'BSCN — OUSD supply more than triples to $1.53B in 12 weeks (24 Dec 2026)',
      url: 'https://bsc.news/news/open-usd-ousd-supply-1-5-billion',
      kind: 'secondary',
      date: '2026.12.24',
      checkedAt: '2026.12.25'
    },
    {
      label: 'Tempo — OpenRouter, MPP로 AI 에이전트 크레딧 충전 개시 (2026-12-22)',
      labelEn: 'Tempo — OpenRouter adds agent credit top-ups over MPP (22 Dec 2026)',
      url: 'https://tempo.com/blog/openrouter-adds-agent-credit-top-ups-over-mpp-on-tempo/',
      kind: 'primary',
      date: '2026.12.22',
      checkedAt: '2026.12.25'
    },
    {
      label: 'OpenRouter 문서 — 에이전트 크레딧 구매 (MPP, Tempo OUSD)',
      labelEn: 'OpenRouter docs — agent credit purchases (MPP, OUSD on Tempo)',
      url: 'https://openrouter.ai/docs/guides/features/agent-credit-purchases',
      kind: 'primary',
      checkedAt: '2026.12.25'
    },
    {
      label: 'Guardian — OCC의 Bridge National Trust Bank 개점 승인과 GENIUS Act 구분 (2026-12-25)',
      labelEn: 'Guardian — OCC clears Bridge National Trust Bank to open; charter vs GENIUS Act (25 Dec 2026)',
      url: 'https://guardian.security/blog/bridge-national-trust-bank-occ-final-approval/',
      kind: 'secondary',
      date: '2026.12.25',
      checkedAt: '2026.12.25'
    },
    {
      label: '미 재무부 — GENIUS Act 최종 규칙: 주 규제 동등성·전환 유예 (2026-12-23)',
      labelEn: 'U.S. Treasury — GENIUS Act final rule on state regimes and transitional safe harbor (23 Dec 2026)',
      url: 'https://home.treasury.gov/news/press-releases/sb0721',
      kind: 'primary',
      date: '2026.12.23',
      checkedAt: '2026.12.25'
    },
    {
      label: 'Open Standard — OUSD 발행을 Bridge National Trust Bank로 이전 (2026-12-21)',
      labelEn: 'Open Standard — Open USD issuance is moving to Bridge National Trust Bank (21 Dec 2026)',
      url: 'https://joinopenstandard.com/blog/BNTB',
      kind: 'primary',
      date: '2026.12.21',
      checkedAt: '2026.12.25'
    },
    {
      label: 'Pi 공식 블로그 — Ecosystem Summit 회고: RoboPay 테스트넷 x402 시연 (2026-11-24)',
      labelEn: 'Pi official blog — Ecosystem Summit recap: RoboPay x402 demo on Testnet (24 Nov 2026)',
      url: 'https://minepi.com/blog/ecosystem-summit-recap/',
      kind: 'primary',
      date: '2026.11.24',
      checkedAt: '2026.12.25'
    },
    {
      label: 'BSCN — Pi Ecosystem Summit 정리 (2026-12-04)',
      labelEn: 'BSCN — What happened at Pi Network’s first Ecosystem Summit (4 Dec 2026)',
      url: 'https://bsc.news/post/pi-ecosystem-summit-recap',
      kind: 'secondary',
      date: '2026.12.04',
      checkedAt: '2026.12.25'
    },
    {
      label: 'Fabric Foundation — RoboPay 프로토콜 문서 (x402·MPP 병렬 지원)',
      labelEn: 'Fabric Foundation — RoboPay protocol docs (x402 and MPP offered side by side)',
      url: 'https://fabric.foundation/protocol',
      kind: 'primary',
      checkedAt: '2026.12.25'
    },
    {
      label: '검증 대상 글 — @Jiangsu_markets (2026-12-25 22:49 KST)',
      labelEn: 'The post being checked — @Jiangsu_markets (25 Dec 2026, 22:49 KST)',
      url: 'https://x.com/Jiangsu_markets/status/2136459208497529000',
      kind: 'secondary',
      date: '2026.12.25',
      checkedAt: '2026.12.25'
    },
    {
      label: 'TokenPost — CEX.IO 12/24 거래 종료·12/28~1/11 USDC 전환 일정 (2026-12-23)',
      labelEn: 'TokenPost — CEX.IO schedule: end 24 Dec, USDC conversion 28 Dec–11 Jan (23 Dec 2026)',
      url: 'https://www.tokenpost.com/news/technology/81126',
      kind: 'secondary',
      date: '2026.12.23',
      checkedAt: '2026.12.25'
    },
    {
      label: 'CoinMarketCap CMC AI — CEX.IO 종료 미확인·메인넷 지갑 무관 (2026-12-25)',
      labelEn: 'CoinMarketCap CMC AI — CEX.IO completion unconfirmed; Mainnet wallets unaffected (25 Dec 2026)',
      url: 'https://coinmarketcap.com/cmc-ai/pi/latest-updates/',
      kind: 'secondary',
      date: '2026.12.25',
      checkedAt: '2026.12.25'
    }
  ]
};

/** 최상단이 가장 최근 건, 그 아래로 이전 건이 이어진다 (순서 = 노출 순서) */
const LATEST_CHECKS: CheckBlock[] = [OUSD_X402_CEX_CHECK, KETA_ARRIVAL_CHECK, PI_WEEKLY_FEES_CHECK, PI_REEL_TRUTH_CHECK, PI_SURGE_ENTERPRISE_CHECK, QUANTUM_21SEC_CHECK, PI_NODE_RELAY_CHECK, ECNY_2027_CHECK, SATOSHI_LABEL_CHECK, OPENAI_PBQP_CHECK, BOPI_COIXA_CHECK, QUANTUM_CHECK, MRPOOL_CHECK, PI_GROWTH_CHECK, BUDGET_CHECK, FLAPPYPI_CHECK, CEXIO_CHECK];

/**
 * 좋아요 키 — 팩트체크 카드 좋아요는 기존 원장(fact_votes)에 `ff_like:<slug>` + verdict 'endorse' 로 남긴다.
 *  · 특별 안건(special-…)·제보(ff-…) 키와 겹치지 않아 1인 1표 유니크 키(uid,item_id)를 그대로 쓴다.
 *  · 접두사가 있어 같은 카드의 검증 투표와도 섞이지 않는다.
 */
const LIKE_PREFIX = 'ff_like:';

/** 카드 좋아요 상태 — CheckCard에 그대로 펼쳐 넣는다. */
interface LikeProps {
  likeCount: number;
  liked: boolean;
  likeMsg?: string;
  onLike: () => void;
}

/** 슬러그 표기 흔들림 흡수 — `PI Growth`, `pi_growth`, `topic-pi-growth` 모두 같은 주제로 본다. */
const normalizeTopicSlug = (raw: string): string =>
  raw
    .trim()
    .toLowerCase()
    .replace(/^#/, '')
    .replace(/^topic-/, '')
    .replace(/[_\s]+/g, '-');

/** URL에서 펼칠 주제를 읽는다 — `?topic=<slug>` 우선, 없으면 `#<slug>`·`#topic-<slug>`. 모르는 값이면 null(전부 접힌 목록).
 *  · 외부 공유(X·네이버)로 들어온 딥링크만 카드 1건을 자동으로 펼친다.
 *  · 서버(page.tsx)가 같은 규칙으로 고른 슬러그를 `initialTopicSlug` 로 내려주면, 첫 HTML 부터 그 카드가 펼쳐진다. */
const resolveTopicSlug = (raw: string | null | undefined): string | null => {
  if (!raw) return null;
  const slug = normalizeTopicSlug(raw);
  if (!slug) return null;
  return LATEST_CHECKS.some(c => c.slug === slug) ? slug : null;
};

const readFocusSlug = (): string | null => {
  if (typeof window === 'undefined') return null;
  let candidate = '';
  try {
    const params = new URLSearchParams(window.location.search);
    candidate = params.get('topic') || params.get('t') || '';
  } catch {
    candidate = '';
  }
  if (!candidate) candidate = window.location.hash || '';
  return resolveTopicSlug(candidate);
};

/**
 * 목록 배지 메타 — 카테고리·판정. 키는 CheckBlock.slug (topics.ts 의 공유 슬러그와 같은 값).
 *  · 이중부정 금지: 루머는 '루머', 사실은 '✅ 팩트'로만 쓴다('❌ 루머' 같은 표기는 쓰지 않는다).
 *  · tone 'red' = 사실 아님·거짓 / 'black' = 공식 발표·원문 대조.
 */
interface CheckBadgeMeta {
  category: { ko: string; en: string };
  verdict: { ko: string; en: string };
  tone: 'red' | 'black';
}

const CHECK_BADGES: Record<string, CheckBadgeMeta> = {
  'ousd-x402-cex-2026': {
    category: { ko: '파이 · 결제', en: 'Pi · Payments' },
    verdict: { ko: '부분 사실', en: 'Partly true' },
    tone: 'black'
  },
  'keta-arrival-fees-2026': {
    category: { ko: '한국 · 입국', en: 'Korea · Entry' },
    verdict: { ko: '원문 대조', en: 'Source-checked' },
    tone: 'black'
  },
  'pi-weekly-fees-730k-2026': {
    category: { ko: '파이 · 온체인', en: 'Pi · On-chain' },
    verdict: { ko: '과장 · 오해', en: 'Overstated' },
    tone: 'red'
  },
  'pi-reel-truth-2026': {
    category: { ko: '파이 · 논란', en: 'Pi · Claims' },
    verdict: { ko: '부분 사실', en: 'Partly true' },
    tone: 'black'
  },
  'pi-surge-enterprise-2026': {
    category: { ko: '파이 · 시장', en: 'Pi · Market' },
    verdict: { ko: '부분 사실', en: 'Partly true' },
    tone: 'black'
  },
  'quantum-21sec-2026': {
    category: { ko: '크립토 · 양자보안', en: 'Crypto · Quantum' },
    verdict: { ko: '부분 사실 · 조건부', en: 'Partly true · conditional' },
    tone: 'black'
  },
  'pi-node-mainnet-relay-2026': {
    category: { ko: '파이 · 노드', en: 'Pi · Node' },
    verdict: { ko: '부분 사실', en: 'Partly true' },
    tone: 'black'
  },
  'ecny-2027-rumor-2026': {
    category: { ko: '경제 · 통화', en: 'Economy · Currency' },
    verdict: { ko: '사실 아님', en: 'Not true' },
    tone: 'red'
  },
  'satoshi-50btc-2026': {
    category: { ko: '암호화폐 · 온체인', en: 'Crypto · On-chain' },
    verdict: { ko: '사실 아님', en: 'Not true' },
    tone: 'red'
  },
  'openai-pbqp-2026': {
    category: { ko: '암호화폐 · 보안', en: 'Crypto · Security' },
    verdict: { ko: '사실 아님', en: 'Not true' },
    tone: 'red'
  },
  'bnp-bopi-coixa-2026': {
    category: { ko: '파이 · 토큰', en: 'Pi · Token' },
    verdict: { ko: '확정 아님', en: 'Not confirmed' },
    tone: 'red'
  },
  'quantum-pqc-2026': {
    category: { ko: '보안 · 정책', en: 'Security · Policy' },
    verdict: { ko: '과장', en: 'Overstated' },
    tone: 'red'
  },
  mrpool: {
    category: { ko: '허위정보', en: 'Disinformation' },
    verdict: { ko: '사실 아님', en: 'Not true' },
    tone: 'red'
  },
  'pi-growth': {
    category: { ko: '파이 · 공식', en: 'Pi · Official' },
    verdict: { ko: '공식 발표', en: 'Official' },
    tone: 'black'
  },
  budget: {
    category: { ko: '정치 · 재정', en: 'Politics · Budget' },
    verdict: { ko: '원문 대조', en: 'Source-checked' },
    tone: 'black'
  },
  flappypi: {
    category: { ko: '파이 · 생태계', en: 'Pi · Ecosystem' },
    verdict: { ko: '원문 대조', en: 'Source-checked' },
    tone: 'black'
  },
  cexio: {
    category: { ko: '파이 · 거래소', en: 'Pi · Exchange' },
    verdict: { ko: '원문 대조', en: 'Source-checked' },
    tone: 'black'
  }
};

const badgeOf = (slug: string): CheckBadgeMeta =>
  CHECK_BADGES[slug] || {
    category: { ko: '팩트체크', en: 'Fact check' },
    verdict: { ko: '원문 대조', en: 'Source-checked' },
    tone: 'black'
  };

/** 1차 출처 라벨 — kind 값이 있을 때만 붙인다(쿨그레이). (2026-12-23 P0-E) */
const SOURCE_KIND_LABEL: Record<NonNullable<CheckSource['kind']>, { ko: string; en: string }> = {
  primary: { ko: '[1차]', en: '[Primary]' },
  secondary: { ko: '[보도]', en: '[Press]' },
  data: { ko: '[데이터]', en: '[Data]' }
};

/** 출처들에 적힌 확인일 중 가장 늦은 날 — 카드 하단 「확인」 표기에 쓴다. */
const latestCheckedAt = (sources: CheckSource[]): string => {
  const dates = sources.map(s => s.checkedAt).filter((v): v is string => !!v).sort();
  return dates.length ? dates[dates.length - 1] : '';
};

/** 공유 링크 복사 상태 — CheckCard 에 그대로 펼쳐 넣는다. */
interface ShareProps {
  shareMsg?: string;
  onShare: () => void;
}

/** 공유 주소 — `?topic=<slug>` 딥링크. 기존 X·네이버에 퍼진 공유 링크와 같은 형식이다.
 *  · 영문 화면에서 복사한 링크는 `&lang=en`을 달아 카드 미리보기도 영문으로 뜨게 한다. */
const shareUrlOf = (slug: string, ko: boolean): string => {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://factfilter.kedheon.com';
  return `${origin}/?topic=${slug}${ko ? '' : '&lang=en'}`;
};

/** 클립보드 복사 — 보안 컨텍스트가 아니면 textarea 폴백. 성공 여부를 그대로 돌려준다(가짜 성공 없음). */
const copyTextToClipboard = async (text: string): Promise<boolean> => {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* 폴백으로 넘어간다 */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '0';
    ta.style.left = '0';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
};

/**
 * 팩트체크 카드 1장 — 목록/상세 2단 구조.
 *  · 접힌 상태(목록): 배지(날짜·카테고리·판정) + 제목 + 결론 1~2줄 + 좋아요 수·열기 안내만.
 *    기사 전문은 첫 화면에 펼치지 않는다 — 한 화면에 여러 건이 한눈에 보여야 한다.
 *  · 펼친 상태(상세): 결론 → (인증 시) 루머 원문 → ①②③④ 팩트 근거 → 1차 출처 링크 → 동의 투표 → 공유 링크 복사.
 *  · 2026-12-12(P0-2): 비인증 방문자에게도 판정 결과·판정 이유 요약(lead)·1차 출처 링크·검증일을
 *    공개한다. 전문(루머 원문·팩트 근거)·동의 투표는 Pi 로그인 뒤에 잠근다 — 출처는 원래 공개 정보라
 *    원문을 확인한 사람이 전문·투표를 위해 로그인하는 흐름이 자연스럽다.
 *  · latest: 목록 맨 위(가장 최근) 카드에만 '최신' 배지를 붙인다.
 */
const CheckCard = ({
  check,
  ko,
  latest = false,
  expanded = false,
  onToggle,
  authenticated = false,
  onVerify,
  likeCount = 0,
  liked = false,
  likeMsg,
  onLike,
  shareMsg,
  onShare,
  topBar
}: {
  check: CheckBlock;
  ko: boolean;
  latest?: boolean;
  expanded?: boolean;
  onToggle: () => void;
  /** 이 카드 맨 위 안쪽에 붙는 1줄(예: Hangang 복귀 문맥 바) — 펼친 카드에만 넘긴다(2026-12-23 후속). */
  topBar?: React.ReactNode;
  /** Pi 로그인 여부 — false 면 펼친 카드의 전문(루머·팩트 근거)·동의 투표를 잠근다(요약·출처는 공개). */
  authenticated?: boolean;
  /** 잠금 패널의 'Pi로 로그인' — 기존 requireAuth 흐름을 연다. */
  onVerify?: () => void;
  likeCount?: number;
  liked?: boolean;
  likeMsg?: string;
  onLike?: () => void;
  shareMsg?: string;
  onShare?: () => void;
}) => {
  const meta = badgeOf(check.slug);
  return (
    <article
      id={`topic-${check.slug}`}
      className="text-left scroll-mt-24 border-b border-[#e5e8eb]"
      /* 딥링크·클릭으로 펼칠 때 상단 헤더 + Pi Browser 안내 띠 아래에서 카드가 시작하도록 */
      style={{ scrollMarginTop: 'calc(6rem + var(--ff-notice-h, 0px))' }}
    >
      {/* 문맥 바(Hangang 복귀) — 자동 스크롤되는 이 카드의 맨 위 안쪽에 붙어 첫 화면에서 바로 보인다. */}
      {topBar}
      {/* ── 목록 행: 이 줄 전체가 '전문 보기' 버튼이다 ── */}
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        aria-controls={`topic-body-${check.slug}`}
        className="block w-full text-left px-0 py-3.5 md:py-4 cursor-pointer hover:bg-[#f8f9fa] transition-colors"
      >
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {latest && (
            <span className="t-tag px-1.5 py-0.5 rounded bg-[#191f28] text-white font-bold whitespace-nowrap">
              {ko ? '최신' : 'LATEST'}
            </span>
          )}
          <span translate="no" className="notranslate t-tag text-[#6b7684] tabular-nums whitespace-nowrap">
            {check.date}
          </span>
          <span aria-hidden="true" className="t-tag text-[#d1d6db]">·</span>
          <span className="t-tag text-[#6b7684] whitespace-nowrap">
            {meta.category[ko ? 'ko' : 'en']}
          </span>
          <span
            className="t-tag px-1.5 py-0.5 rounded bg-[#191f28] text-white font-bold whitespace-nowrap"
          >
            {meta.verdict[ko ? 'ko' : 'en']}
          </span>
          {/* 게시 뒤 정정·보강이 있으면 목록 행에도 날짜를 남긴다 (2026-12-23 P0-E) */}
          {check.corrections && check.corrections.length > 0 && (
            <span className="t-tag px-1.5 py-0.5 rounded border border-[#d1d6db] text-[#6b7684] font-bold whitespace-nowrap">
              {ko ? '정정' : 'Corrected'} {check.corrections[check.corrections.length - 1].date}
            </span>
          )}
        </span>

        {/* 제목 — 목록에서는 2줄, 펼치면 전문 제목 그대로 */}
        <span className={`t-card font-bold text-[#191f28] mt-1.5 leading-snug block ${expanded ? '' : 'line-clamp-2'}`}>
          {ko ? check.title : check.titleEn}
        </span>

        {/* 결론 1~2줄 — 목록에서만. 펼치면 아래 본문 '결론'과 겹치므로 숨긴다. */}
        {!expanded && (
          <span className="mt-1 flex items-start gap-1.5">
            <span className="shrink-0 t-tag text-[#6b7684] whitespace-nowrap">
              {ko ? '결론' : 'VERDICT'}
            </span>
            <span className="t-sub text-[#4e5968] line-clamp-2">{ko ? check.lead : check.leadEn}</span>
          </span>
        )}

        <span className="mt-1.5 flex items-center justify-between gap-2">
          <span className="t-tag text-[#6b7684] flex items-center gap-1.5 min-w-0">
            <span aria-hidden="true">👍</span>
            <span translate="no" className="notranslate tabular-nums">{likeCount.toLocaleString('en-US')}</span>
            <span className="text-[#d1d6db]">·</span>
            <span className="truncate">{ko ? '1인 1표' : 'one vote per Pioneer'}</span>
          </span>
          <span className="t-tag font-semibold text-[#191f28] whitespace-nowrap">
            {expanded
              ? (ko ? '접기 ▴' : 'Close ▴')
              : authenticated
                ? (ko ? '전문 보기 ▾' : 'Read full ▾')
                : (ko ? '요약·출처 보기 ▾' : 'Summary & sources ▾')}
          </span>
        </span>
      </button>

      {/* ── 상세: 눌렀을 때만 열린다 ── */}
      {expanded && (
        <div id={`topic-body-${check.slug}`} className="border-t border-[#e5e8eb] py-3.5 md:py-4 space-y-3">
          {/* 정정 통지 — 게시 뒤 정정·보강이 있으면 펼친 맨 위에 「정정 전 → 정정 후」 (2026-12-23 P0-E) */}
          {check.corrections && check.corrections.length > 0 && (() => {
            const c = check.corrections[check.corrections.length - 1];
            const before = ko ? c.beforeKo : c.beforeEn;
            const after = ko ? c.afterKo : c.afterEn;
            return (
              <div className="border-l-2 border-[#191f28] pl-2.5 py-0.5 space-y-1">
                <p className="t-tag font-bold text-[#191f28]">
                  {ko ? '정정 통지' : 'Correction notice'} · {c.date}
                  {c.commit ? <span translate="no" className="notranslate text-[#6b7684] font-normal"> · {c.commit}</span> : null}
                </p>
                {before && after ? (
                  <div className="space-y-0.5">
                    <p className="t-sub text-[#6b7684] break-keep"><span className="font-bold text-[#6b7684]">{ko ? '정정 전' : 'Before'}</span> {before}</p>
                    <p className="t-sub text-[#191f28] break-keep"><span className="font-bold">{ko ? '→ 정정 후' : '→ After'}</span> {after}</p>
                  </div>
                ) : (
                  <p className="t-sub text-[#4e5968] break-keep">{ko ? c.ko : c.en}</p>
                )}
                {(before && after) && (
                  <p className="t-tag text-[#6b7684] break-keep">{ko ? c.ko : c.en}</p>
                )}
                <a
                  href={`${FACTFILTER_ORIGIN}/corrections?lang=${ko ? 'ko' : 'en'}`}
                  className="inline-block t-tag text-[#191f28] underline decoration-[#8b95a1]/40 underline-offset-2 hover:decoration-[#191f28] break-keep"
                >
                  {ko ? '모든 정정 기록 →' : 'All corrections →'}
                </a>
              </div>
            );
          })()}
          {/* 결론 — 펼친 본문 맨 위. 상자 대신 위 라벨 + 본문.
              미인증이면 판정 이유 요약(lead)까지 — 전문 결론(sub)·근거는 잠근다(2026-12-09 주군 결정).
              2026-12-12 P0-2: 출처·검증일은 인증 여부와 상관없이 아래에서 함께 보여 준다. */}
          <div className="space-y-1">
            <p className="t-tag font-bold text-[#191f28]">{ko ? '결론' : 'Verdict'}</p>
            <p className="t-body text-[#191f28]">
              {authenticated ? (ko ? check.sub : check.subEn) : ko ? check.lead : check.leadEn}
            </p>
          </div>

          {authenticated && (
            <>
          {/* 루머 — '루머' 하나로만 표기(이중부정 없음) */}
          <div className="space-y-1.5 pt-2.5 border-t border-[#e5e8eb]">
            {(ko ? check.rumors : check.rumorsEn).map(r => (
              <p key={r} className="t-sub text-[#4e5968] flex items-start gap-1.5">
                <span className="shrink-0 t-tag text-[#6b7684] whitespace-nowrap">
                  {ko ? '루머' : 'RUMOR'}
                </span>
                <span className="min-w-0">{r}</span>
              </p>
            ))}
          </div>

          {/* ①②③④ 팩트 근거 */}
          <div className="space-y-2">
            {(ko ? check.facts : check.facts.map(f => ({ tag: f.tagEn, text: f.textEn }))).map(f => (
              <div key={f.tag} className="border-t border-[#e5e8eb] pt-2 first:border-t-0 first:pt-0">
                <p className="t-card text-[#191f28] flex flex-wrap items-center gap-x-1.5 gap-y-1">
                  <span className="shrink-0 t-tag text-[#6b7684] whitespace-nowrap">
                    {ko ? '✅ 팩트' : '✅ FACT'}
                  </span>
                  <span className="min-w-0 flex-1">{f.tag}</span>
                </p>
                <p className="t-sub text-[#4e5968] mt-0.5">{f.text}</p>
              </div>
            ))}
          </div>
            </>
          )}

          {/* 출처 — 1차 원문 링크. 비인증 방문자에게도 공개한다(2026-12-12 P0-2: 판정 결과·요약·출처는 공개,
              전문(루머·팩트 근거)·투표만 Pi 로그인 뒤에 잠근다). */}
          <div className="flex flex-wrap items-start gap-x-3 gap-y-1.5 border-t border-[#e5e8eb] pt-2.5">
            <span className="t-tag text-[#6b7684] shrink-0">{ko ? '출처' : 'Sources'}</span>
            {check.sources.map(s => {
              const kindLabel = s.kind ? (ko ? SOURCE_KIND_LABEL[s.kind].ko : SOURCE_KIND_LABEL[s.kind].en) : '';
              const meta = [
                kindLabel,
                s.date ? (ko ? `발행 ${s.date}` : `Published ${s.date}`) : '',
                s.checkedAt ? (ko ? `확인 ${s.checkedAt}` : `Checked ${s.checkedAt}`) : ''
              ].filter(Boolean).join(' · ');
              return (
                <span key={s.url} className="inline-flex flex-wrap items-baseline gap-x-1 max-w-full">
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="tap-target t-tag text-[#4e5968] underline decoration-[#8b95a1]/40 underline-offset-2 hover:text-[#191f28] hover:decoration-[#191f28] transition-colors"
                  >
                    🔗 {ko ? s.label : s.labelEn}
                  </a>
                  {meta && (
                    <span translate="no" className="notranslate t-tag text-[#6b7684] tabular-nums">
                      {meta}
                    </span>
                  )}
                </span>
              );
            })}
          </div>

          {/* 발행 · 확인 · 갱신 — 있는 값만 (2026-12-23 P0-E) */}
          <p translate="no" className="notranslate t-tag text-[#6b7684] tabular-nums">
            {[
              ko ? `발행 ${check.date}` : `Published ${check.date}`,
              latestCheckedAt(check.sources)
                ? (ko ? `확인 ${latestCheckedAt(check.sources)}` : `Checked ${latestCheckedAt(check.sources)}`)
                : '',
              check.updatedAt ? (ko ? `갱신 ${check.updatedAt}` : `Updated ${check.updatedAt}`) : ''
            ].filter(Boolean).join(' · ')}
          </p>

          {!authenticated && (
            /* 미인증 — 본문(루머 원문·팩트 근거)과 투표는 그리지 않고 잠금 패널로 대체한다. */
            <div className="rounded-lg border border-[#e5e8eb] bg-[#f8f7f3] px-3.5 py-3">
              <p className="t-card text-[#191f28] flex items-start gap-2">
                <span aria-hidden="true" className="shrink-0 text-[13px] leading-[1.5] text-[#6b7684]">
                  🔒
                </span>
                <span className="min-w-0 break-keep">
                  {ko ? '판정 근거와 루머 원문, 동의 투표는 Pi 로그인 후 열람할 수 있습니다.' : 'The evidence, the original rumour text and endorsement votes open after you sign in with Pi.'}
                </span>
              </p>
              <p className="t-sub text-[#4e5968] mt-1 break-keep">
                {ko
                  ? 'Pi Browser 앱 주소창에 factfilter.kedheon.com 을 입력하면 바로 인증됩니다.'
                  : 'Open factfilter.kedheon.com in Pi Browser to sign in.'}
              </p>
              <button
                type="button"
                onClick={onVerify}
                className="mt-2.5 min-h-[40px] inline-flex items-center justify-center rounded-md border border-[#191f28] bg-white px-3.5 text-[#191f28] hover:bg-[#191f28] hover:text-white transition-colors active:scale-95 cursor-pointer touch-manipulation t-btn"
              >
                {ko ? 'Pi로 로그인' : 'Sign in with Pi'}
              </button>
            </div>
          )}

          {/* 동의 투표 · 공유 링크 복사 · 접기 (터치 높이 44px)
              data-beom-clear — 범 도우미 런처가 '공유 링크 복사'를 덮으면 스스로 비켜난다. */}
          <div data-beom-clear className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-[#e5e8eb]">
            {onLike && (
              <button
                type="button"
                onClick={onLike}
                aria-pressed={liked}
                aria-label={
                  liked ? (ko ? `동의 완료 ${likeCount}개` : `Agreed, ${likeCount}`) : ko ? `동의 ${likeCount}개` : `Agree, ${likeCount}`
                }
                className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-md px-3.5 border transition-colors active:scale-95 cursor-pointer select-none t-btn ${
                  liked
                    ? 'bg-[#191f28] border-[#191f28] text-white'
                    : 'bg-white border-[#d1d6db] text-[#191f28] hover:border-[#191f28]'
                }`}
              >
                <span aria-hidden="true" className="leading-none text-[15px]">👍</span>
                <span className="whitespace-nowrap">{liked ? (ko ? '동의 완료' : 'Agreed') : ko ? '동의' : 'Agree'}{!authenticated && ' 🔒'}</span>
                <span translate="no" className="notranslate tabular-nums">{likeCount.toLocaleString('en-US')}</span>
              </button>
            )}
            {onShare && (
              <button
                type="button"
                onClick={onShare}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-md px-3.5 border border-[#d1d6db] bg-white text-[#191f28] hover:border-[#191f28] transition-colors active:scale-95 cursor-pointer t-btn"
              >
                🔗 {ko ? '공유 링크 복사' : 'Copy link'}
              </button>
            )}
            <button
              type="button"
              onClick={onToggle}
              className="min-h-[44px] inline-flex items-center justify-center rounded-md px-3 t-btn text-[#6b7684] hover:text-[#191f28] transition-colors active:scale-95 cursor-pointer ml-auto"
            >
              {ko ? '목록으로 ✕' : 'Back to list ✕'}
            </button>
          </div>
          {likeMsg && (
            <p role="status" aria-live="polite" className="t-tag text-[#b91c1c] break-keep">
              {likeMsg}
            </p>
          )}
          {shareMsg && (
            <p role="status" aria-live="polite" className="t-tag text-neutral-600 break-keep">
              {shareMsg}
            </p>
          )}
        </div>
      )}
    </article>
  );
};

/**
 * 최신 팩트체크 목록 — 최근 건부터 차례로.
 *  · 기본 화면은 전부 접힌 요약 카드 — 여러 이슈가 첫 화면에 한눈에 보인다.
 *  · 고른 1건만 본문이 펼쳐지고(openSlug), `?topic=<slug>` 딥링크로 들어오면 그 카드가 자동으로 펼쳐진다.
 */
const LatestFactCheck = ({
  ko,
  openSlug,
  fromBar,
  onToggle,
  authenticated = false,
  onVerify,
  likeProps,
  shareProps
}: {
  ko: boolean;
  openSlug?: string | null;
  /** 펼쳐진 카드 맨 위 안쪽에 붙일 1줄(Hangang 복귀 문맥 바, 2026-12-23 후속). */
  fromBar?: React.ReactNode;
  onToggle: (slug: string) => void;
  /** Pi 로그인 여부 — 미로그인이면 펼친 카드의 전문(루머·팩트 근거)을 잠근다. */
  authenticated?: boolean;
  onVerify?: () => void;
  likeProps?: (slug: string) => LikeProps;
  shareProps?: (slug: string) => ShareProps;
}) => (
  <div className="space-y-0">
    <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-[#e5e8eb] pb-2">
      <h2 className="t-card font-bold text-[#191f28] flex items-center gap-1.5">
        {ko ? '최신 팩트체크' : 'Latest fact checks'}
        <span translate="no" className="notranslate t-tag text-[#6b7684] font-normal">{LATEST_CHECKS.length}</span>
      </h2>
      <span className="t-tag text-[#6b7684]">
        {authenticated
          ? (ko ? '제목을 누르면 전문이 열립니다' : 'Tap a headline to open the full check')
          : (ko ? '누르면 요약·출처가 열립니다 · 전문은 인증 후' : 'Tap for summary & sources · full check after sign-in')}
      </span>
    </div>
    {LATEST_CHECKS.map((c, i) => (
      <CheckCard
        key={c.slug}
        check={c}
        ko={ko}
        latest={i === 0}
        expanded={openSlug === c.slug}
        topBar={openSlug === c.slug ? fromBar : null}
        onToggle={() => onToggle(c.slug)}
        authenticated={authenticated}
        {...(onVerify ? { onVerify } : {})}
        {...(likeProps ? likeProps(c.slug) : {})}
        {...(shareProps ? shareProps(c.slug) : {})}
      />
    ))}
  </div>
);

/** 피처드 2 — 가짜뉴스 박제 아카이브 카드 (3건) */
const FakeNewsArchive = ({ ko }: { ko: boolean }) => (
  <section className="border-t border-[#e5e8eb] pt-4 text-left">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="t-tag font-bold uppercase tracking-wide text-[#6b7684]">
        {ko ? '가짜뉴스 박제 · 아카이브' : 'Fake news archive'}
      </span>
      <span translate="no" className="notranslate t-tag text-[#6b7684] whitespace-nowrap">
        2026.11.20
      </span>
    </div>

    <div className="pt-2">
      <h2 className="t-section text-[#191f28]">
        {ko ? '3건의 가짜뉴스 — 파이 지갑 사칭 · 거래소 사칭 · 게임 편승 루머' : 'Three fake-news cases — Pi wallet impersonation · exchange impersonation · game hype'}
      </h2>
      <p className="t-sub text-[#4e5968] mt-0.5">
        {ko
          ? '공식 공지·업계 확인과 대조했습니다. 세 건 모두 돈을 먼저 보내게 만드는 구조입니다.'
          : 'Checked against official posts and industry reporting. All three exist to make you send money first.'}
      </p>

      <div className="mt-2 space-y-2.5">
        {FAKE_ARCHIVES.map((f, i) => (
          <div key={f.key} className={i === 0 ? '' : 'border-t border-[#e5e8eb] pt-2.5'}>
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
              <span translate="no" className="notranslate font-mono t-tag text-[#6b7684]">{f.key}</span>
              <span className="t-tag font-bold text-[#6b7684]">{ko ? f.tag : f.tagEn}</span>
              <span translate="no" className="notranslate t-tag px-1.5 py-0.5 rounded bg-[#191f28] text-white font-bold whitespace-nowrap">
                {ko ? f.verdict : f.verdictEn}
              </span>
            </div>

            <h3 className="t-card text-[#191f28] mt-1">{ko ? f.head : f.headEn}</h3>
            <p className="t-sub text-[#4e5968] mt-0.5">{ko ? f.lede : f.ledeEn}</p>

            <p className="t-sub text-[#4e5968] mt-1 flex items-start gap-1.5">
              <span className="shrink-0 t-tag text-[#6b7684]">{ko ? '루머' : 'Rumor'}</span>
              <span className="min-w-0">{ko ? f.rumor : f.rumorEn}</span>
            </p>
            <p className="t-sub text-[#191f28] mt-0.5 flex items-start gap-1.5">
              <span className="shrink-0 t-tag text-[#6b7684]">{ko ? '✅ 팩트' : '✅ Fact'}</span>
              <span className="min-w-0">{ko ? f.fact : f.factEn}</span>
            </p>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-1.5">
              <span className="t-tag text-[#6b7684]">{ko ? '출처' : 'Sources'}</span>
              {f.sources.map(s => (
                <a
                  key={s.url}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tap-target t-tag text-[#4e5968] underline decoration-[#8b95a1]/40 underline-offset-2 hover:text-[#191f28] hover:decoration-[#191f28] transition-colors"
                >
                  🔗 {ko ? s.label : s.labelEn}
                </a>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  </section>
);

/** 하단 — 케드헌 5대 축 링크 카드 */
const FleetPromo = ({ ko }: { ko: boolean }) => (
  <section className="border-t border-[#e5e8eb] pt-4 text-left">
    <p className="t-card text-[#191f28]">
      {ko ? '하나의 뿌리 — 계정(근본) · 투표 · 진실 · 문화 · 기여 · 거래' : 'One Root — Account · Vote · Truth · Culture · Contribution · Trade'}
    </p>
    <p className="t-sub text-[#4e5968] mt-0.5">
      {ko
        ? 'Kedheon.pi 연계 앱 — 진실(FactFilter)과 함께 움직이는 다섯 개의 자리'
        : 'Kedheon.pi-linked apps — five pillars moving alongside Truth (FactFilter)'}
    </p>
    <div className="grid grid-cols-2 md:grid-cols-3 gap-x-4 mt-1">
      {FLEET_APPS.map(a => (
        <a
          key={a.name}
          href={appHref(a.url, ko ? 'ko' : 'en')}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between gap-1.5 border-b border-[#e5e8eb] py-2 hover:text-[#191f28] transition-colors"
        >
          <span className="min-w-0">
            <span translate="no" className="notranslate block t-btn font-bold text-[#191f28] truncate">{a.name}</span>
            <span className="block t-tag text-[#6b7684] truncate">{ko ? a.ko : a.en}</span>
          </span>
          <span className="t-tag text-[#6b7684] shrink-0">↗</span>
        </a>
      ))}
    </div>
  </section>
);

/* ─────────────────────────────────────────────────────────────
 * 특별 안건 — 진짜·가짜 단정 없이 함께 검증하는 토론형 카드
 *  · 제시 팩트만 나란히 놓고, 판단(흐름이다 / 우연이다 / 보류)은 방문자가 남긴다.
 *  · 집계는 기존 Supabase 원장(/api/fact/vote)을 그대로 쓴다.
 * ───────────────────────────────────────────────────────────── */
const SPECIAL_AGENDA_ID = 'special-anthropic-pi-20261120';

type SpecialVerdict = 'endorse' | 'dispute' | 'unsure';

interface SpecialFact {
  key: string;
  tag: string;
  tagEn: string;
  fact: string;
  factEn: string;
  source: { label: string; labelEn: string; url: string };
  source2?: { label: string; labelEn: string; url: string };
}

const SPECIAL_FACTS: SpecialFact[] = [
  {
    key: '01',
    tag: '자금 블랙홀 & 증시 급락',
    tagEn: 'Liquidity sink & market slide',
    fact: '11월 19일(미국 시간) 앤트로픽이 나스닥에 상장해 1,073억 달러를 조달했습니다 — 지난 6월 스페이스X를 넘는 역대 최대 규모입니다. 상장 첫날 공모가(83달러) 대비 17% 오른 97.17달러에 마감했고, 같은 날 뉴욕 3대 지수는 2%대 하락했습니다. 11월 20일 한국은 코스피(11:54)와 코스닥(13:28)에 나란히 매도 사이드카가 발동했고 삼성전자·SK하이닉스는 6~7%대 빠졌습니다. 시장에서는 신규 상장주로 자금이 쏠리며 기존 AI·반도체주에서 매물이 나왔다는 해석이 나옵니다.',
    factEn: 'Anthropic listed on Nasdaq on Nov 19 (US time), raising $107.3 billion — the largest IPO on record, ahead of SpaceX in June. It closed its first day at $97.17, 17% above the $83 offer price, while all three main New York indexes fell about 2%. On Nov 20 Korea’s KOSPI (11:54) and KOSDAQ (13:28) both triggered sell-side sidecars, with Samsung Electronics and SK hynix down 6–7%. Analysts describe money crowding into the new listing and out of existing AI and semiconductor names.',
    source: {
      label: '연합뉴스',
      labelEn: 'Yonhap',
      url: 'https://www.yna.co.kr/view/AKR20261120075600008'
    }
  },
  {
    key: '02',
    tag: '같은 시점 구글 AI 503 장애',
    tagEn: 'Same window: Google AI 503s',
    fact: '같은 시점 구글 AI(AI Studio·Gemini API)에서 503(서비스 불가) 오류와 일부 기능 제한이 보고되었습니다. 일반 Gemini 웹보다 개발·에이전트용 API 쪽에 집중되었고, 응답 멈춤·무한 대기 현상이 함께 나타났습니다. 증시·코인과는 다른 시스템에서 생긴 별개의 장애입니다.',
    factEn: 'Around the same time, Google AI (AI Studio · Gemini API) returned 503 service-unavailable errors and some features were limited, hitting developer and agent APIs harder than the consumer Gemini web app, with stalls and endless waits reported. It is a separate system from the markets and crypto.',
    source: {
      label: 'Google 상태',
      labelEn: 'Google status',
      url: 'https://status.cloud.google.com/'
    }
  },
  {
    key: '03',
    tag: 'MCP 표준 & 일정 중첩',
    tagEn: 'MCP adoption, overlapping dates',
    fact: '11월 17~19일 파이 생태계 서밋이 끝나던 11월 19일, 파이는 새 개발자 웹 콘솔과 SoloHost에 앤트로픽발 MCP(Model Context Protocol) 표준을 채택했습니다. 콘솔은 MCP 기반으로 열렸고, 공식 개발자 안내는 Cursor·Claude Code 같은 MCP 클라이언트 연결을 지원합니다. 이 연결은 갑자기 생긴 것이 아닙니다 — 파이 생태계에는 이미 2026년 8월 Pi Desktop SoloHost(OpenClaw·Atlassian MCP Server) 때부터 앤트로픽이 만든 MCP 표준과 Claude Code·Claude Desktop 연동이 내부 개발 도구로 자리 잡고 있었습니다. 이어 11월 19일 서밋에서는 새 개발자 웹 콘솔까지 그 MCP 표준 위에 올렸고, 같은 날 앤트로픽이 나스닥에 상장했습니다.',
    factEn: 'As the Pi Ecosystem Summit of Nov 17–19 closed on Nov 19, Pi had adopted the Anthropic-originated MCP (Model Context Protocol) standard for its new Developer Web Console and SoloHost. The console is built on MCP, and the official developer guide supports connecting MCP clients such as Cursor and Claude Code. This did not come out of nowhere: since August 2026, when Pi Desktop’s SoloHost featured OpenClaw and the Atlassian MCP Server, the Anthropic-led MCP standard and Claude Code / Claude Desktop connections were already in place as internal developer tools. Then on Nov 19 the new Developer Web Console was built on that same MCP standard, and Anthropic listed on Nasdaq the same day.',
    source: {
      label: 'Pi 개발자 문서',
      labelEn: 'Pi developer docs',
      url: 'https://developers.minepi.com/agents'
    },
    source2: {
      label: '파이 블로그 · SoloHost',
      labelEn: 'Pi blog · SoloHost',
      url: 'https://minepi.com/blog/new-solohost-apps/'
    }
  },
  {
    key: '04',
    tag: '공식 제휴 없음',
    tagEn: 'No official tie-up',
    fact: '단, 앤트로픽과 파이 네트워크 사이의 공식 사업 제휴나 자본 연계는 확인되지 않습니다. 양쪽 어디에서도 그런 발표는 나오지 않았습니다. MCP가 개방형 표준이라 같은 기술을 쓰는 것과 회사 간 관계는 별개입니다.',
    factEn: 'But no official business partnership or capital link between Anthropic and Pi Network has been confirmed, and neither side has announced one. MCP is an open standard, so sharing the same technology is not the same as a relationship between the companies.',
    source: {
      label: '파이 공식 블로그',
      labelEn: 'Pi blog',
      url: 'https://minepi.com/blog/ecosystem-summit-begins/'
    }
  }
];

const SpecialAgenda = ({
  ko, counts, mine, onVote
}: {
  ko: boolean;
  counts: Record<string, number>;
  mine?: string;
  onVote: (verdict: SpecialVerdict) => void;
}) => {
  const options: { key: SpecialVerdict; label: string; labelEn: string }[] = [
    { key: 'endorse', label: '흐름이다', labelEn: 'One Current' },
    { key: 'dispute', label: '우연이다', labelEn: 'Coincidence' },
    { key: 'unsure', label: '보류', labelEn: 'Hold' }
  ];
  const total = options.reduce((sum, o) => sum + (counts[o.key] || 0), 0);

  return (
    <section className="border-t border-[#e5e8eb] pt-4 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="t-tag font-bold uppercase tracking-wide text-[#6b7684]">
          {ko ? '특별 안건 · 함께 팩트체크' : 'Special agenda · fact-check together'}
        </span>
        <span translate="no" className="notranslate t-tag text-[#6b7684] whitespace-nowrap">
          2026.11.20
        </span>
      </div>

      <div className="pt-2">
        {/* 안건 제목 — 지면에서 가장 먼저·가장 선명하게 */}
        <h2 className="t-card text-[#191f28]">
          {ko
            ? '앤트로픽 역대 최대 IPO(자금 블랙홀·증시 급락) × 구글 AI 503 장애 × 파이 서밋 MCP — 단순 우연일까, 하나의 흐름일까?'
            : 'Anthropic’s record IPO (a liquidity sink, a market slide) × the Google AI 503 outage × the Pi Summit’s MCP — coincidence, or one current?'}
        </h2>
        <p className="t-sub text-neutral-500 mt-1">
          {ko
            ? '진짜·가짜를 단정하지 않습니다. 확인된 팩트 4개를 나란히 놓고, 판단은 함께 남깁니다.'
            : 'We do not rule it true or false. Four confirmed facts, laid side by side, with the judgement left to you.'}
        </p>

        <div className="mt-2 space-y-1.5">
          {SPECIAL_FACTS.map(f => (
            <div key={f.key} className="border-t border-[#e5e8eb] pt-1.5">
              <p className="t-card text-[#191f28] flex flex-wrap items-center gap-x-1.5 gap-y-1">
                <span translate="no" className="notranslate font-mono t-tag text-[#6b7684] shrink-0">{f.key}</span>
                <span className="min-w-0 flex-1">{ko ? f.tag : f.tagEn}</span>
                {[f.source, ...(f.source2 ? [f.source2] : [])].map(src => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="tap-target shrink-0 t-tag text-[#6b7684] hover:text-[#191f28] underline decoration-[#8b95a1]/40 underline-offset-2 transition-colors whitespace-nowrap"
                  >
                    🔗 {ko ? src.label : src.labelEn}
                  </a>
                ))}
              </p>
              <p className="t-sub text-[#4e5968] mt-0.5">{ko ? f.fact : f.factEn}</p>
            </div>
          ))}
        </div>

        <div className="mt-3 border-l border-[#d1d6db] pl-3">
          <p className="t-body text-neutral-700">
            {ko
              ? '“단순한 시장 일정 우연일까요, 아니면 AI 에이전트·MCP 생태계의 큰 흐름이 맞물린 걸까요? 여러분의 판단(흐름이다 / 우연이다 / 보류)을 남겨 주세요.”'
              : '“A quirk of the market calendar, or a bigger shift in AI agents and the MCP ecosystem? Leave your call (One Current / Coincidence / Hold).”'}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 mt-3">
          {options.map(o => {
            const n = counts[o.key] || 0;
            const pct = total > 0 ? Math.round((n / total) * 100) : 0;
            const picked = mine === o.key;
            return (
              <button
                key={o.key}
                onClick={() => onVote(o.key)}
                aria-pressed={picked}
                className={`rounded-md border-b-2 px-1.5 py-2 text-center transition-colors cursor-pointer active:scale-95 ${
                  picked ? 'border-[#191f28] text-[#191f28]' : 'border-[#e5e8eb] text-[#4e5968] hover:border-[#8b95a1]'
                }`}
              >
                <span className="block t-tag leading-tight font-semibold">
                  {ko ? o.label : o.labelEn}{picked && ' ✓'}
                </span>
                <span className="mt-1 flex items-baseline justify-center gap-1">
                  <span translate="no" className="notranslate t-card text-[#191f28]">{n}</span>
                  <span className="t-tag text-[#6b7684]">{pct}%</span>
                </span>
              </button>
            );
          })}
        </div>

        <p className="t-tag text-[#6b7684] mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <span translate="no" className="notranslate font-bold text-[#191f28]">
            {ko ? `👥 ${total}명 참여` : `👥 ${total} joined`}
          </span>
          <span>{ko ? '· 실시간 원장 집계' : '· live ledger count'}</span>
          <span>
            {ko ? '· 같은 Pi 계정 기준 1표(변경 가능)' : '· one vote per same Pi account (changeable)'}
          </span>
          {mine && <span className="text-[#191f28] font-bold">{ko ? '· 내 판단 기록됨' : '· your call is on the ledger'}</span>}
        </p>
      </div>
    </section>
  );
};

/** 검색 가능한 전 세계 국가 선택 패널 (Civil과 동일 규격) */
const CountryPicker = ({
  open, title, desc, current, ko, onClose, onSelect
}: {
  open: boolean;
  title: string;
  desc: string;
  current: string;
  ko: boolean;
  onClose: () => void;
  onSelect: (code: string) => void;
}) => {
  const [q, setQ] = useState('');
  useEffect(() => { if (open) setQ(''); }, [open]);
  if (!open) return null;

  const keyword = q.trim().toLowerCase();
  const list = COUNTRIES.filter(
    c => c.ko.includes(q.trim()) || c.en.toLowerCase().includes(keyword) || c.code.toLowerCase().includes(keyword)
  );

  return (
    <div className="fixed inset-0 z-[2000] bg-black/50 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4">
      <div className="bg-white w-full max-w-lg max-h-[85vh] rounded-t-3xl md:rounded-2xl border border-neutral-200 flex flex-col overflow-hidden shadow-2xl">
        <div className="px-4 pt-3 pb-2 border-b border-neutral-200 text-left">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-black t-card truncate">{title}</h3>
              <p className="text-neutral-500 t-sub mt-0.5">{desc}</p>
            </div>
            <button
              onClick={onClose}
              aria-label="close"
              className="shrink-0 w-8 h-8 rounded-full bg-neutral-100 text-neutral-600 t-btn hover:bg-neutral-200 cursor-pointer"
            >
              ✕
            </button>
          </div>
          <input
            autoFocus
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder={ko ? '국가명 또는 ISO 코드 검색 (예: 브라질, Brazil, BR)' : 'Search country or ISO code (e.g. Brazil, BR)'}
            className="mt-2 w-full bg-white border border-[#d1d6db] rounded-md t-body text-[#191f28] placeholder-[#6b7684] outline-none transition-colors focus:border-[#191f28] px-3 py-2.5"
          />
        </div>

        <div className="flex-1 overflow-y-auto px-2 py-2">
          <button
            onClick={() => { onSelect('GLOBAL'); onClose(); }}
            className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-left t-btn mb-1 border ${
              current === 'GLOBAL' ? 'bg-black text-white' : 'bg-neutral-100 text-neutral-800 hover:bg-neutral-200'
            }`}
          >
            <span className="text-[length:calc(16px*var(--pi-scale))]">🌍</span>
            <span className="truncate">{ko ? '글로벌 (전 세계 공통)' : 'Global (worldwide)'}</span>
          </button>
          {list.length === 0 && (
            <p className="text-neutral-500 t-sub text-center py-6">
              {ko ? '검색 결과가 없습니다.' : 'No country found.'}
            </p>
          )}
          {list.map(c => (
            <button
              key={c.code}
              onClick={() => { onSelect(c.code); onClose(); }}
              className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-left t-btn mb-1 ${
                current === c.code ? 'bg-black text-white' : 'bg-neutral-100 text-neutral-800 hover:bg-neutral-200'
              }`}
            >
              <span className="text-[length:calc(16px*var(--pi-scale))]">{c.flag}</span>
              <span className="truncate flex-1">{ko ? c.ko : c.en}</span>
              <span className={`t-tag font-mono ${current === c.code ? 'text-white/60' : 'text-gray-400'}`}>{c.code}</span>
              {current === c.code && <span className="t-body">✓</span>}
            </button>
          ))}
        </div>
        <div className="px-4 py-2 border-t border-neutral-200 text-neutral-500 t-sub text-center">
          {ko ? `ISO 3166-1 기준 ${COUNTRIES.length}개국` : `${COUNTRIES.length} countries · ISO 3166-1`}
        </div>
      </div>
    </div>
  );
};

export default function FactFilterPage({
  initialLang,
  langFixed = false,
  initialTopicSlug = null,
  initialFrom = null
}: {
  /** 서버가 `?lang=` 을 읽어 정한 첫 화면 언어 — 첫 페인트부터 그 언어로 그린다. */
  initialLang?: 'KO' | 'EN';
  /** `?lang=` 으로 언어가 못박혔는지 — true 면 브라우저 언어로 덮어쓰지 않는다. */
  langFixed?: boolean;
  /** 서버가 `?topic=`·`?t=` 를 읽어 정한 첫 화면 카드 — 서버 HTML 단계부터 그 본문이 펼쳐진다(중복 페이지 경고 대응). */
  initialTopicSlug?: string | null;
  /** 서버가 화이트리스트로 검증한 `?from=` 키 — Hangang 등에서 넘어온 문맥 바(2026-12-23 P0-D). */
  initialFrom?: string | null;
} = {}) {
  const { requireAuth, authenticated, setGateLang, accessToken } = usePi();
  const passSnap = usePass();
  /** 4단계 공통 결제 훅 — 카탈로그(서버 상수)·권한·결제를 한 경로로. 금액은 여기서 만들지 않는다. */
  const pay = usePiPayment('factfilter');
  const { show: showPaywall } = usePaywall();
  /** 첫 HTML 부터 펼칠 카드 — 앱이 아는 슬러그만 받는다(서버·클라이언트 첫 렌더가 같은 값이어야 하이드레이션이 어긋나지 않는다). */
  const serverFocusSlug = resolveTopicSlug(initialTopicSlug);
  /** `?from=` 문맥 바 — 화이트리스트에 있는 키만(직접 URL href 사용 금지, fromContext.ts). */
  const [fromKey, setFromKey] = useState<string | null>(() => findFromContext(initialFrom)?.key ?? null);
  const fromContext = findFromContext(fromKey);
  const [lang, setLang] = useState<'KO' | 'EN'>(initialLang ?? 'KO');
  const [activeTab, setActiveTab] = useState<'CHECK' | 'REPORT' | 'LEDGER' | 'VAULT'>('CHECK');
  /** 🐾 BEOM — 서버 원장(/api/beom)의 합계만 표시한다. 미로그인은 0. */
  const [beomTotal, setBeomTotal] = useState(0);
  /** 서버 제보 원장 다시 불러오기 트리거 */
  const [reportsReload, setReportsReload] = useState(0);

  // 서버 원장(fact_votes) 집계 — 로그인 전에도 공개 집계를 읽는다.
  const [serverVotes, setServerVotes] = useState<Record<string, number>>({});
  const [serverVerdicts, setServerVerdicts] = useState<Record<string, Record<string, number>>>({});
  const [myVotes, setMyVotes] = useState<Record<string, string>>({});
  /** 👍 카드 좋아요 인라인 상태 문구(슬러그별) — alert 없이 버튼 아래에만 띄운다. */
  const [likeMessages, setLikeMessages] = useState<Record<string, string>>({});
  /** 좋아요 연타·중복 요청 잠금(키 단위) */
  const likePending = useRef<Set<string>>(new Set());
  const likeTimers = useRef<Record<string, number>>({});

  // 국가 축 — 조회 국가(원장·검증 사례) / 제보 국가
  //  · `?topic=` 으로 들어오면 그 카드의 국가를 첫 화면부터 선택해 둔다(서버 HTML 도 같은 탭).
  const [viewCountry, setViewCountry] = useState(() => {
    const block = serverFocusSlug ? LATEST_CHECKS.find(c => c.slug === serverFocusSlug) : undefined;
    return block?.country || 'GLOBAL';
  });
  const [reportCountry, setReportCountry] = useState('GLOBAL');
  const [picker, setPicker] = useState<'VIEW' | 'REPORT' | null>(null);
  const chipBarRef = useRef<HTMLDivElement>(null);

  // 상세 열림 — 목록은 요약 카드만 보여 주고, 고른 1건만 본문을 펼친다.
  //  · 외부에서 `?topic=<slug>`(또는 #slug)로 들어오면 그 카드만 자동으로 펼쳐 기존 X·네이버 공유 링크를 그대로 받는다.
  //  · 서버가 `?topic=` 을 읽어 내려준 슬러그(serverFocusSlug)를 초기값으로 써서, 첫 HTML 부터 그 카드가 펼쳐진다.
  //    (서버·클라이언트가 같은 prop 으로 같은 값을 계산하므로 하이드레이션 불일치가 없다.)
  const [openSlug, setOpenSlug] = useState<string | null>(serverFocusSlug);
  /** 공유 링크 복사 안내 문구(슬러그별) — alert 없이 카드 안에만 띄운다. */
  const [shareMessages, setShareMessages] = useState<Record<string, string>>({});
  const shareTimers = useRef<Record<string, number>>({});

  useEffect(() => {
    // 서버 HTML 이 이미 펼쳐 둔 카드(topic 쿼리)는 그대로 두고, 주소가 바뀔 때만 따라간다.
    //  · `#<slug>` 처럼 서버가 볼 수 없는 딥링크는 이 시점에 펼쳐진다.
    const sync = () => {
      const next = readFocusSlug();
      setOpenSlug(prev => (prev === next ? prev : next));
      /* 2026-12-23 P0-D — `?from=` 문맥 바도 주소 변경에 맞춰 다시 읽는다(화이트리스트 검증). */
      try {
        const f = findFromContext(new URLSearchParams(window.location.search).get('from'));
        setFromKey(f?.key ?? null);
      } catch {
        /* URL 을 읽지 못하면 그대로 */
      }
    };
    sync();
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
    };
  }, []);

  // 열린 주제에 국가를 동기화 — 글로벌 웹3 주제(파이·미스터풀·FlappyPi·CEX.IO)면 🌍 글로벌,
  // 한국 이슈(162조 미래대응기금)면 🇰🇷 대한민국 탭이 상단에서 즉시 선택된다.
  useEffect(() => {
    if (!openSlug) return;
    const block = LATEST_CHECKS.find(c => c.slug === openSlug);
    if (block?.country) setViewCountry(block.country);
  }, [openSlug]);

  // 펼친 카드가 헤더 아래에서 시작하도록 부드럽게 스크롤(클릭·딥링크 모두 같은 동작).
  //  · Hangang 에서 온 문맥 바(`?from=`)가 있으면 카드가 아니라 그 바를 맨 위로 올린다 —
  //    카드만 올리면 바가 화면 밖으로 밀려나기 때문(2026-12-23 후속).
  useEffect(() => {
    if (!openSlug) return;
    const timer = window.setTimeout(() => {
      const bar = fromContext ? document.getElementById('ff-from-bar') : null;
      const el = bar ?? document.getElementById(`topic-${openSlug}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [openSlug, fromContext]);

  /** 주소창에 열린 주제를 남긴다 — 새로고침·주소 복사가 같은 카드를 연다. 방문 기록은 쌓지 않는다. */
  const writeTopicToUrl = (slug: string | null) => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (slug) {
      url.searchParams.set('topic', slug);
    } else {
      url.searchParams.delete('topic');
      url.searchParams.delete('t');
    }
    url.hash = '';
    window.history.replaceState(null, '', `${url.pathname}${url.search}`);
  };

  /** 언어를 바꾸면 화면과 주소의 `lang` 파라미터를 함께 맞추고 이 브라우저에 기억한다(2026-12-23 P0-C). */
  const chooseLang = (next: 'KO' | 'EN') => {
    setLang(next);
    try {
      window.localStorage.setItem('factfilter:lang', next === 'EN' ? 'en' : 'ko');
    } catch {
      /* 저장소를 못 쓰는 환경이면 URL 로만 맞춘다 */
    }
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.searchParams.set('lang', next === 'EN' ? 'en' : 'ko');
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  };

  /** 카드 클릭 — 같은 카드면 접고, 다른 카드면 그것만 펼친다(한 번에 1건). */
  const toggleTopic = (slug: string) => {
    if (openSlug === slug) {
      setOpenSlug(null);
      writeTopicToUrl(null);
      return;
    }
    setOpenSlug(slug);
    writeTopicToUrl(slug);
    /* 읽기 적립 — 검증 사례를 펼쳐 읽을 때 1건당 +1 (서버 하루 상한 10).
       화면에 +1을 띄우지 않는다: 잔액은 원장 합계로만 바뀌고, 규칙은 BEOM 안내에 적혀 있다. */
    void awardBeom('read');
  };

  // 언어 선택에 맞춰 실제 문서 언어를 알려 브라우저 자동번역 오작동을 막는다.
  useEffect(() => {
    document.documentElement.lang = lang === 'KO' ? 'ko' : 'en';
  }, [lang]);

  // 언어 시작값 — `?lang=en`·`?lang=ko` 로 공유된 링크는 서버가 이미 정해서 내려줬다(initialLang).
  // 파라미터가 없을 때만 브라우저 언어를 본다(해외 방문자는 영어).
  //  · 예전에는 여기서만 `?lang=` 을 읽어 서버 HTML 은 한국어로 남았다(2026-12-10 감사 H-1).
  useEffect(() => {
    if (langFixed) return;
    /* 2026-12-23 P0-C: 이 브라우저에서 고른 언어(factfilter:lang)를 먼저 되살린다. */
    try {
      const saved = (window.localStorage.getItem('factfilter:lang') || '').trim().toLowerCase();
      if (saved === 'ko') { setLang('KO'); return; }
      if (saved === 'en') { setLang('EN'); return; }
    } catch {
      /* 저장소를 못 읽으면 브라우저 언어로 */
    }
    const nav = typeof navigator !== 'undefined' ? (navigator.language || '').toLowerCase() : 'ko';
    if (!nav.startsWith('ko')) setLang('EN');
  }, [langFixed]);

  // 필터 국가를 바꾸면 제보 폼의 국가도 따라간다.
  useEffect(() => { setReportCountry(viewCountry); }, [viewCountry]);

  // 팩트체크 투표 집계를 서버 원장에서 불러온다(실패해도 기존 화면 숫자 그대로).
  useEffect(() => {
    let alive = true;
    const headers: Record<string, string> = accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
    fetch('/api/fact/vote', { headers, cache: 'no-store' })
      .then(r => r.json())
      .then((data: {
        ok?: boolean;
        counts?: Record<string, { total?: number; verdicts?: Record<string, number> }>;
        mine?: Record<string, string>;
      } | null) => {
        if (!alive || !data?.ok) return;
        const counts: Record<string, number> = {};
        const verdicts: Record<string, Record<string, number>> = {};
        Object.entries(data.counts || {}).forEach(([id, v]) => {
          counts[id] = Number(v?.total ?? 0) || 0;
          if (v?.verdicts) verdicts[id] = v.verdicts;
        });
        setServerVotes(counts);
        setServerVerdicts(verdicts);
        setMyVotes(data.mine || {});
      })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [accessToken]);

  // 🐾 BEOM 잔액 — 서버 원장(/api/beom) 합계만 보여 준다. 미로그인·실패 시 0 그대로.
  useEffect(() => {
    if (!accessToken) {
      setBeomTotal(0);
      return;
    }
    let alive = true;
    fetch('/api/beom', { headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store' })
      .then(r => r.json())
      .then((data: { ok?: boolean; beomTotal?: number } | null) => {
        if (!alive || !data?.ok) return;
        const total = Number(data.beomTotal ?? 0);
        if (Number.isFinite(total)) setBeomTotal(total);
      })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [accessToken]);

  // 제보 원장 — 서버에 저장된 제보를 불러와 시드와 함게 보여 준다(새로고침해도 유지).
  useEffect(() => {
    let alive = true;
    fetch('/api/fact/reports', { cache: 'no-store' })
      .then(r => r.json())
      .then((data: { ok?: boolean; reports?: ServerReport[] } | null) => {
        if (!alive || !data?.ok || !Array.isArray(data.reports)) return;
        setReportedList([...data.reports.map(toLedgerItem), ...SEED_REPORTS]);
      })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [reportsReload]);

  // 검증 대기열 규모 — 로그인 전에도 공개 숫자만 읽어 “지금 몇 건이 대기 중인지” 보여 준다.
  useEffect(() => {
    let alive = true;
    fetch('/api/fact/request', { cache: 'no-store' })
      .then(r => r.json())
      .then((data: { ok?: boolean; queued?: number; priorityQueued?: number } | null) => {
        if (!alive || !data?.ok) return;
        setQueueInfo({
          queued: Number(data.queued ?? 0) || 0,
          priorityQueued: Number(data.priorityQueued ?? 0) || 0
        });
      })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [reportsReload]);

  // 238개국에서 고른 국가가 칩 목록 밖에 있어도 보이도록 가로 스크롤을 맞춘다.
  useEffect(() => {
    const bar = chipBarRef.current;
    if (!bar) return;
    const el = bar.querySelector<HTMLElement>(`[data-cc="${viewCountry}"]`);
    if (!el) return;
    const delta = el.getBoundingClientRect().left - bar.getBoundingClientRect().left;
    bar.scrollBy({ left: delta - Math.max(0, (bar.clientWidth - el.clientWidth) / 2 - 24), behavior: 'smooth' });
  }, [viewCountry]);

  // Check Tab State
  const [query, setQuery] = useState('');
  const [checking, setChecking] = useState(false);
  /** 검증 요청 접수 결과 — 가짜 판정 대신 실제 접수 상태·순번만 담는다. */
  const [checkResult, setCheckResult] = useState<
    | { ok: true; id: string | null; queue: number | null; priority: number; country: string; createdAt: string }
    | { ok: false; error: string; country: string }
    | null
  >(null);
  /** 검증 대기열 규모 — 접수 전에 지금 몇 건이 대가 중인지 */
  const [queueInfo, setQueueInfo] = useState<{ queued: number; priorityQueued: number } | null>(null);
  /** 패스 시트(원장 필터·CSV·우선 검증 게이트) */
  const [passOpen, setPassOpen] = useState(false);
  /** 원장 필터(패스) — 상태 */
  const [ledgerStatus, setLedgerStatus] = useState<'ALL' | 'VERIFIED' | 'PENDING'>('ALL');

  // Report Tab State
  const [reportType, setReportType] = useState<'CHANNEL' | 'REPORTER' | 'OUTLET'>('REPORTER');
  const [targetName, setTargetName] = useState('');
  const [targetUrl, setTargetUrl] = useState('');
  const [targetDetail, setTargetDetail] = useState('');
  const [submitted, setSubmitted] = useState<{ country: string; ticket: string | null } | null>(null);
  const [reportedList, setReportedList] = useState<ReportItem[]>(SEED_REPORTS);
  const [submittingReport, setSubmittingReport] = useState(false);
  const [reportMsg, setReportMsg] = useState<string | null>(null);
  /** 제보 에스크로 — 결제 paymentId(환급 신청에 쓴다) */
  const [escrowPaymentId, setEscrowPaymentId] = useState<string | null>(null);
  const [escrowMsg, setEscrowMsg] = useState<string | null>(null);

  // Vault State
  const [vaultText, setVaultText] = useState('');
  const [vaultHash, setVaultHash] = useState('');
  const [sealing, setSealing] = useState(false);
  const [sealInfo, setSealInfo] = useState<{
    hash: string;
    ticket: string | null;
    country: string;
    size: number;
    at: string | null;
    /** 한도 초과분을 0.5 π 크레딧으로 봉인했는가 */
    paid?: boolean;
  } | null>(null);
  const [sealMsg, setSealMsg] = useState<string | null>(null);
  /** 4단계 — 다 사용한 무료 한도·보유 추가 봉인 크레딧을 다시 읽는 트리거 */
  const [sealReload, setSealReload] = useState(0);
  /** 4단계 — 오늘 무료 봉인 사용량·남은 수·보유 추가 봉인 크레딧(/api/fact/seal GET) */
  const [sealQuota, setSealQuota] = useState<{
    used: number | null;
    remaining: number | null;
    cap: number;
    credits: number | null;
  } | null>(null);
  /** 4단계 — 결제한 우선 검증 크레딧 열쇠(접수가 실패하면 같은 열쇠로 다시 접수한다) */
  const [priorityKey, setPriorityKey] = useState<string | null>(null);
  const [priorityBusy, setPriorityBusy] = useState(false);
  const [priorityMsg, setPriorityMsg] = useState<string | null>(null);
  /** 4단계 — 펼친 심층 리포트(서버 제보 id) */
  const [deepReportId, setDeepReportId] = useState<number | null>(null);

  /**
   * 4단계 — 오늘 무료 봉인 한도·보유 크레딧을 서버에서 읽는다(`GET /api/fact/seal`).
   *  화면이 오래된 값으로 결제를 열지 않도록, 결제 직전에도 이 함수로 한 번 더 확인한다.
   */
  const loadSealQuota = useCallback(async () => {
    if (!accessToken) return null;
    try {
      const res = await fetch('/api/fact/seal', {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: 'no-store'
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        used?: number | null;
        remaining?: number | null;
        cap?: number;
        credits?: number | null;
      } | null;
      if (!res.ok || !data?.ok) return null;
      const quota = {
        used: typeof data.used === 'number' ? data.used : null,
        remaining: typeof data.remaining === 'number' ? data.remaining : null,
        cap: Number(data.cap ?? SEAL_FREE_DAILY_CAP) || SEAL_FREE_DAILY_CAP,
        credits: typeof data.credits === 'number' ? data.credits : null
      };
      setSealQuota(quota);
      return quota;
    } catch {
      return null;
    }
  }, [accessToken]);

  useEffect(() => {
    void loadSealQuota();
  }, [loadSealQuota, sealReload]);


  const ko = lang === 'KO';

  // 실행 권한 안내 패널을 현재 언어로
  useEffect(() => {
    setGateLang(ko ? 'KR' : 'EN');
  }, [ko, setGateLang]);

  const viewInfo = countryOf(viewCountry);
  const reportInfo = countryOf(reportCountry);

  const tabs: string[] = ['GLOBAL', ...QUICK_CODES];
  if (viewCountry !== 'GLOBAL' && !QUICK_CODES.includes(viewCountry)) tabs.splice(1, 0, viewCountry);

  const ledgerItems = reportedList.filter(r => r.country === viewCountry);
  const cases = VERIFIED_CASES.filter(c => c.country === viewCountry);

  const pt = (key: Parameters<typeof passT>[1]) => passT(passLangOf(ko), key);
  const passActive = Boolean(passSnap.pass?.active);
  /** 패스 잠금 안내 — 가격은 서버가 준 값(priceNextPi)만 쓴다. */
  const passLock = (key: string, reason: 'pass_required' | 'limit' = 'pass_required', limit: number | null = null): PaywallEntitlement => ({
    key,
    allowed: false,
    reason: authenticated ? reason : 'login',
    limit,
    used: null,
    remaining: null,
    passExpiresAt: passSnap.pass?.passExpiresAt ?? null,
    upgrade: { productId: 'pass_30d', amountPi: passSnap.pass?.priceNextPi ?? 1 }
  });
  const openPassSheet = () => setPassOpen(true);

  /* ── 4단계 — 유료 지점의 결제 게이트 (판정은 카탈로그=서버 상수만 따른다) ─────────
      Pi Browser 밖 · 원장 미적용 · 미판매 상품이면 결제창을 열지 않고 이유를 사실대로 말한다.
      “누르면 실패하는 버튼”도 “되지도 않는 결제를 약속하는 문구”도 만들지 않는다. */
  const payBlocked = (productId: string): 'web' | 'payments' | 'catalog' | 'ledger' | 'not_open' | null => {
    const item = pay.catalog.find(c => c.id === productId);
    if (!pay.inPiBrowser) return 'web';
    if (!pay.paymentsReady) return 'payments';
    if (!item) return 'catalog';
    if (!item.sellable) return item.blockedReason === 'ledger_not_ready' ? 'ledger' : 'not_open';
    return null;
  };

  const payBlockedText = (why: 'web' | 'payments' | 'catalog' | 'ledger' | 'not_open') =>
    why === 'web'
      ? ko
        ? '결제는 Pi Browser 앱 안에서만 됩니다. 지금은 결제창을 열지 않았고, 돈은 나가지 않습니다.'
        : 'Payment only works inside the Pi Browser app. No checkout was opened and no Pi moved.'
      : ko
        ? '준비 중 — 서버 원장이 준비되면 열립니다. 지금은 결제창을 열지 않았고, 돈은 나가지 않습니다.'
        : 'Preparing — it opens once the server ledger is ready. No checkout was opened and no Pi moved.';

  /** 결제 결과 → 화면 문구. 성공 표시는 서버 검증(`pay.buy` 의 ok)일 때만 한다. */
  const payOutcomeText = (outcome: PayOutcome, doneKo: string, doneEn: string): { ok: boolean; text: string } => {
    if (outcome.ok) return { ok: true, text: ko ? doneKo : doneEn };
    if (outcome.status === 'cancelled') return { ok: false, text: ko ? '결제를 취소했습니다.' : 'Payment cancelled.' };
    if (outcome.status === 'login_required') return { ok: false, text: ko ? 'π 로그인이 필요합니다.' : 'Sign in with Pi first.' };
    if (outcome.status === 'not_pi_browser') return { ok: false, text: payBlockedText('web') };
    if (outcome.status === 'not_open') return { ok: false, text: payBlockedText('ledger') };
    if (outcome.status === 'unverified')
      return {
        ok: false,
        text: ko
          ? '결제는 끝났지만 서버 확인이 아직입니다. 잠시 뒤 다시 시도해 주세요 — 같은 결제로 다시 내지 않습니다.'
          : 'Payment went through but the server has not confirmed yet. Retry shortly — you will not be charged twice.'
      };
    return { ok: false, text: outcome.message || (ko ? '결제가 완료되지 않았습니다.' : 'Payment did not complete.') };
  };

  /** 이 권한 키로 지금 살아 있는 크레딧 수(화면 표시용 — 실제 소모는 서버가 판정). */
  const creditsOf = (key: string) => pay.entitlements.filter(e => e.key === key && e.active).length;
  /** 남아 있는 크레딧 1건의 열쇠(scope) — 결제를 다시 하지 않고 그대로 쓴다. */
  const creditScopeOf = (key: string) => pay.entitlements.find(e => e.key === key && e.active)?.scope || '';

  const sealCredits = creditsOf(FACT_ENTITLEMENT.seal);
  const priorityCredits = creditsOf(FACT_ENTITLEMENT.priority);
  /** 무료 한도가 남아 있으면 'free' — 결제도 크레딧 소모도 없다(이중 과금 방지). */
  const sealRoute = sealRouteOf({
    used: sealQuota?.used ?? 0,
    cap: sealQuota?.cap ?? SEAL_FREE_DAILY_CAP,
    credits: sealCredits
  });
  /** Pass 보유자는 무료('pass') — 비Pass 만 0.5 π 크레딧을 쓴다. */
  const priorityRoute = priorityRouteOf({ passActive, credits: priorityCredits });
  /** 한도 초과분을 사야 하는 상태에서, 결제를 열 수 없는 이유(null 이면 열 수 있다). */
  const sealPayBlocked = sealRoute === 'payment_required' ? payBlocked(FACT_PRODUCT.seal) : null;
  const isVerifiedItem = (item: ReportItem) =>
    /검증 완료|Verified/i.test(`${item.status} ${item.statusEn || ''}`);
  const filteredLedgerItems = ledgerItems.filter(item => {
    if (ledgerStatus === 'ALL') return true;
    const verified = isVerifiedItem(item);
    return ledgerStatus === 'VERIFIED' ? verified : !verified;
  });

  /** 서버 원장 적립 — /api/beom의 고정 적립액만 쓴다(화면이 포인트를 만들어 내지 않는다). */
  const awardBeom = async (
    action: 'verify' | 'report' | 'seal' | 'endorse' | 'read'
  ): Promise<{ recorded: boolean; delta: number; already: boolean }> => {
    const none = { recorded: false, delta: 0, already: false };
    if (!accessToken) return none;
    try {
      const res = await fetch('/api/beom', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ app: 'factfilter', action })
      });
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; recorded?: boolean; already?: boolean; delta?: number; beomTotal?: number }
        | null;
      if (!res.ok || !data?.ok) return none;
      if (typeof data.beomTotal === 'number') setBeomTotal(Number(data.beomTotal) || 0);
      return {
        recorded: Boolean(data.recorded),
        delta: Number(data.delta ?? 0) || 0,
        already: Boolean(data.already)
      };
    } catch {
      /* 적립 실패는 접수 자체를 막지 않는다 — 총액은 다음 조회에서 맞춰진다. */
      return none;
    }
  };

  /** 서버 오류 코드 → 화면 안내 (가짜 성공으로 덮지 않는다) */
  const serverErrorText = (error: string) => {
    const map: Record<string, [string, string]> = {
      db_unconfigured: [
        '지금은 서버 원장에 저장하지 못했습니다(DB 미연결). 잠시 후 다시 시도해 주세요.',
        'Could not save to the server ledger (database unavailable). Please try again shortly.'
      ],
      db_not_ready: [
        '지금은 서버 원장에 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.',
        'The server ledger is not ready yet. Please try again shortly.'
      ],
      'too many requests': ['요청이 너무 잦습니다. 1분 뒤 다시 시도해 주세요.', 'Too many requests. Try again in a minute.'],
      too_many_requests: ['요청이 너무 잦습니다. 1분 뒤 다시 시도해 주세요.', 'Too many requests. Try again in a minute.'],
      cooldown: ['방금 접수했습니다. 잠시(1분) 후 다시 시도해 주세요.', 'You just submitted. Please wait a moment.'],
      daily_limit: ['오늘 접수 한도를 모두 사용했습니다. 내일 다시 시도해 주세요.', 'Daily limit reached. Try again tomorrow.'],
      unauthorized: ['π 로그인 세션이 끝났습니다. 다시 로그인해 주세요.', 'Your Pi session ended. Please sign in again.'],
      'accessToken required': ['π 로그인 후 이용할 수 있습니다.', 'Sign in with Pi first.'],
      'Pi accessToken rejected': ['π 로그인 세션이 유효하지 않습니다. 다시 로그인해 주세요.', 'Your Pi session is not valid. Please sign in again.'],
      'query too short': ['URL이나 문장이 너무 짧습니다.', 'Your claim is too short.'],
      type_invalid: ['제보 분류를 선택해 주세요.', 'Choose a report category.'],
      name_required: ['제보 대상 명칭을 입력해 주세요.', 'Enter the target name.'],
      url_invalid: ['증거 URL은 http:// 또는 https:// 로 시작해야 합니다.', 'The evidence URL must start with http:// or https://'],
      detail_required: ['왜곡 내용을 10자 이상 적어 주세요.', 'Describe the misconduct in at least 10 characters.'],
      hash_mismatch: ['해시 검증이 맞지 않아 봉인하지 않았습니다. 다시 시도해 주세요.', 'Hash verification failed, so nothing was sealed.'],
      hash_invalid: ['해시 형식이 올바르지 않습니다.', 'Invalid hash format.'],
      text_required: ['봉인할 증거 내용을 입력해 주세요.', 'Enter the evidence to seal.'],
      text_too_long: ['증거 내용이 너무 깁니다(20,000자 이내).', 'Evidence text is too long (max 20,000 characters).'],
      network: ['서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.', 'Could not reach the server. Please try again.'],
      submit_failed: ['접수에 실패했습니다. 잠시 후 다시 시도해 주세요.', 'Submission failed. Please try again shortly.'],
      seal_failed: ['봉인 기록에 실패했습니다. 잠시 후 다시 시도해 주세요.', 'Could not record the seal. Please try again shortly.'],
      ledger_not_ready: [
        '준비 중 — 서버 원장이 준비되면 열립니다. 지금은 결제창을 열지 않았고, 돈은 나가지 않습니다.',
        'Preparing — it opens once the server ledger is ready. No checkout was opened and no Pi moved.'
      ],
      priority_credit_missing: [
        '결제 확인이 아직입니다. 잠시 뒤 다시 접수해 주세요 — 같은 결제로 다시 내지 않습니다.',
        'Payment confirmation is pending. Retry shortly — you will not be charged twice.'
      ],
      credit_already_used: [
        '이미 사용한 크레딧입니다. 새 크레딧이 필요하면 다시 결제해 주세요.',
        'This credit was already used. Buy another one if you need one.'
      ],
      credit_missing: [
        '결제한 크레딧을 찾지 못했습니다. 화면을 새로고침한 뒤 다시 시도해 주세요.',
        'Could not find the paid credit. Refresh the page and try again.'
      ],
      report_locked: ['이 리포트는 열람 권한이 필요합니다.', 'This report needs access.'],
      report_not_found: ['서버 원장에서 이 제보를 찾지 못했습니다.', 'This report is not in the server ledger.'],
      report_id_invalid: ['제보 번호가 올바르지 않습니다.', 'Invalid report id.'],
    };
    const hit = map[error];
    if (hit) return ko ? hit[0] : hit[1];
    return ko
      ? '요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.'
      : 'The request could not be completed. Please try again shortly.';
  };

  /**
   * 검증 요청 — 목업 판정(score 31+ h%22)을 없애고 /api/fact/request 큐에 정식 접수한다.
   *  화면에는 실제 접수 여부·대기 순번·Kedheon.pi Pass 우선 순위만 보여 준다.
   *
   *  4단계 `paid=true`: 우선 큐 접수. Pass 보유자는 무료 혜택으로 그냥 들어가고(크레딧 안 쓴다),
   *  비Pass 는 `factfilter_priority` 0.5 π 크레딧 1건을 산 뒤 **그 열쇠로** 접수한다.
   *   결제가 성공했는데 접수만 실패하면 열쇠를 들고 있다가 같은 열쇠로 다시 접수한다(다시 내지 않는다).
   */
  const runFactCheck = async (paid = false) => {
    if (!requireAuth(ko ? '검증 요청' : 'Request verification')) return;
    const text = query.trim();
    if (!text) return alert(ko ? '검증할 뉴스 URL이나 의심 문장을 입력해 주세요.' : 'Please enter a news URL or statement.');
    if (!accessToken) {
      return alert(ko ? 'π 로그인 후 검증을 요청할 수 있습니다.' : 'Sign in with Pi to request verification.');
    }

    /* ① 우선 접수면 크레딧 열쇠를 먼저 확보한다 — 보유 크레딧 → 이미 결제한 열쇠 → 새 결제 순서. */
    let requestKey = '';
    if (paid) {
      setPriorityMsg(null);
      if (passActive) {
        requestKey = ''; // Pass 는 무료 혜택 — 결제창도 크레딧도 필요 없다
      } else if (priorityCredits > 0) {
        requestKey = creditScopeOf(FACT_ENTITLEMENT.priority);
      } else if (priorityKey) {
        requestKey = priorityKey;
      } else {
        const blocked = payBlocked(FACT_PRODUCT.priority);
        if (blocked) {
          setPriorityMsg(payBlockedText(blocked));
          return;
        }
        setPriorityBusy(true);
        try {
          const key = newCreditKey('req');
          const outcome = await pay.buy(
            FACT_PRODUCT.priority,
            { request: key },
            `FactFilter priority review · ${key}`
          );
          const note = payOutcomeText(outcome, '', '');
          if (!outcome.ok) {
            setPriorityMsg(note.text);
            return;
          }
          setPriorityKey(key);
          requestKey = key;
        } finally {
          setPriorityBusy(false);
        }
      }
    }

    setChecking(true);
    setCheckResult(null);
    try {
      const res = await fetch('/api/fact/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ query: text, country: viewCountry, ...(requestKey ? { request: requestKey } : {}) })
      });
      const data = (await res.json().catch(() => null)) as
        | {
            ok?: boolean;
            recorded?: boolean;
            id?: string | null;
            priority?: number;
            source?: 'pass' | 'credit' | 'standard';
            queue?: number | null;
            error?: string;
          }
        | null;

      if (res.ok && data?.ok && data.recorded) {
        setCheckResult({
          ok: true,
          id: data.id ?? null,
          queue: typeof data.queue === 'number' ? data.queue : null,
          priority: Number(data.priority ?? 0),
          country: viewCountry,
          createdAt: new Date().toISOString()
        });
        if (typeof data.queue === 'number') {
          setQueueInfo(prev => ({ queued: data.queue as number, priorityQueued: prev?.priorityQueued ?? 0 }));
        }
        if (requestKey) {
          // 크레딧을 썼으므로 보유 수를 서버 원장에서 다시 읽는다.
          setPriorityKey(null);
          setPriorityMsg(ko ? '우선 큐에 접수되었습니다.' : 'Queued with priority.');
          void pay.refreshEntitlements();
        }
        void awardBeom('verify');
      } else if (res.ok && data?.ok) {
        setCheckResult({ ok: false, error: 'db_unconfigured', country: viewCountry });
      } else if (requestKey && data?.error === 'priority_credit_missing') {
        // 결제는 끝났고 접수만 못 붙은 경우 — 열쇠를 남겨 두고 다시 접수하게 한다.
        setPriorityMsg(payOutcomeText({ ok: false, status: 'unverified', message: '', productId: FACT_PRODUCT.priority }, '', '').text);
        setCheckResult({ ok: false, error: 'priority_credit_missing', country: viewCountry });
      } else {
        setCheckResult({ ok: false, error: data?.error || `http_${res.status}`, country: viewCountry });
      }
    } catch {
      setCheckResult({ ok: false, error: 'network', country: viewCountry });
    } finally {
      setChecking(false);
      setPriorityBusy(false);
    }
  };

  /**
   * 패스 혜택 — **원장** CSV 내보내기(/api/fact/ledger/export).
   *  무료 사용자는 200 + reason:'pass_required' + entitlement 를 받아 맥락형 팝업 1회.
   *  (예전에는 /api/pass/export 로 BEOM·투표·저장 기록을 내보내 원장 버튼이 오표기였다 — G4)
   */
  const downloadLedgerCsv = async () => {
    if (!accessToken) {
      showPaywall(passLock('factfilter.export.csv'), { onUpgrade: openPassSheet });
      return;
    }
    try {
      const qs = new URLSearchParams({ country: viewCountry, status: ledgerStatus });
      const res = await fetch(`/api/fact/ledger/export?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: 'no-store'
      });
      const type = res.headers.get('content-type') || '';
      if (!type.includes('text/csv')) {
        const data = (await res.json().catch(() => null)) as { entitlement?: PaywallEntitlement } | null;
        showPaywall(data?.entitlement ?? passLock('factfilter.export.csv'), { onUpgrade: openPassSheet });
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kedheon-fact-ledger-${viewCountry.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch {
      /* 네트워크 실패는 다음 시도 */
    }
  };

  /** 에스크로 환급 **신청** — 메인넷 자동환급이 없으므로 신청만 접수하고, 확인 후 지갑으로 지급한다(D3=A). */
  const requestEscrowRefund = async () => {
    if (!escrowPaymentId || !accessToken) return;
    setEscrowMsg(null);
    try {
      const res = await fetch('/api/pay/escrow/refund', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ paymentId: escrowPaymentId })
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; note?: string; error?: string } | null;
      setEscrowMsg(
        res.ok && data?.ok
          ? ko
            ? '환급 신청이 접수되었습니다. 확인 후 지갑으로 지급합니다.'
            : 'Refund requested — paid to your wallet after review.'
          : data?.note || data?.error || (ko ? '환급을 신청할 수 없습니다.' : 'Could not request a refund.')
      );
    } catch {
      setEscrowMsg(ko ? '네트워크 오류' : 'Network error');
    }
  };

  /** 제보 — /api/fact/reports 로 실DB 저장 후 접수번호를 받아 원장에 올린다. */
  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth(ko ? '제보 등록' : 'Submit Report')) return;
    if (!targetName.trim() || !targetUrl.trim() || !targetDetail.trim()) {
      return alert(ko ? '모든 필수 항목을 입력해 주세요.' : 'Please fill all required fields.');
    }
    if (!accessToken) {
      return alert(ko ? 'π 로그인 후 제보할 수 있습니다.' : 'Sign in with Pi to submit a report.');
    }

    const typeKey = reportType === 'CHANNEL' ? 'channel' : reportType === 'REPORTER' ? 'reporter' : 'outlet';
    setSubmittingReport(true);
    setReportMsg(null);
    try {
      const res = await fetch('/api/fact/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          type: typeKey,
          targetName: targetName.trim(),
          targetUrl: targetUrl.trim(),
          detail: targetDetail.trim(),
          country: reportCountry
        })
      });
      const data = (await res.json().catch(() => null)) as
        | {
            ok?: boolean;
            id?: number | null;
            ticket?: string | null;
            country?: string;
            status?: string;
            votes?: number;
            at?: string | null;
            error?: string;
          }
        | null;

      if (res.ok && data?.ok) {
        const item = toLedgerItem({
          id: Number(data.id ?? Date.now()),
          ticket: data.ticket ?? null,
          country: data.country || reportCountry,
          type: typeKey,
          targetName: targetName.trim(),
          targetUrl: targetUrl.trim(),
          detail: targetDetail.trim(),
          status: data.status || 'pending',
          votes: Number(data.votes ?? 1),
          createdAt: data.at ?? null
        });
        setReportedList(prev => [item, ...prev.filter(p => p.id !== item.id)]);
        setSubmitted({ country: item.country, ticket: data.ticket ?? null });
        setViewCountry(item.country);
        setTargetName('');
        setTargetUrl('');
        setTargetDetail('');
        setReportsReload(n => n + 1);
        void awardBeom('report');
      } else {
        setReportMsg(serverErrorText(data?.error || `http_${res.status}`));
      }
    } catch {
      setReportMsg(serverErrorText('network'));
    } finally {
      setSubmittingReport(false);
    }
  };

  /**
   * 증거 봉인 — Web Crypto로 실제 SHA-256을 계산하고 /api/fact/seal 에 지문·국가·접수번호를 남긴다.
   *
   *  4단계 이중 과금 방지: 무료 하루 한도가 남아 있으면 **결제 없이** 봉인하고(크레딧을 건드리지 않는다),
   *  한도를 넘겼을 때만 0.5 π 크레딧 1건을 산다(이미 산 크레딧이 있으면 그 열쇠를 그대로 쓴다).
   *  봉인 기록이 실패하면 서버가 크레딧을 되돌린다 — 돈을 낸 권한을 잃지 않는다.
   */
  const handleSealEvidence = async () => {
    if (!requireAuth(ko ? '증거 봉인' : 'Seal Evidence')) return;
    const text = vaultText;
    if (!text.trim()) return alert(ko ? '봉인할 증거 본문이나 사건 개요를 입력해 주세요.' : 'Enter evidence details.');
    if (!accessToken) {
      return alert(ko ? 'π 로그인 후 증거를 봉인할 수 있습니다.' : 'Sign in with Pi to seal evidence.');
    }

    /* ① 한도를 넘겼을 때만 유료 1건 — 결제 전에 서버에서 지금 상태를 다시 확인한다.
         (오래된 화면 값으로 결제창을 열면, 한도가 남아 있는데 돈을 내는 일이 생긴다) */
    let creditKey = '';
    let route = sealRoute;
    if (route !== 'free') {
      const live = await loadSealQuota();
      if (live && live.used !== null) {
        route = sealRouteOf({ used: live.used, cap: live.cap, credits: sealCredits });
      }
    }
    if (route === 'payment_required') {
      const blocked = payBlocked(FACT_PRODUCT.seal);
      if (blocked) {
        setSealMsg(payBlockedText(blocked));
        return;
      }
      setSealing(true);
      try {
        const key = newCreditKey('seal');
        const outcome = await pay.buy(
          FACT_PRODUCT.seal,
          { seal: key, country: viewCountry },
          `FactFilter extra seal · ${key}`
        );
        const note = payOutcomeText(outcome, '', '');
        if (!outcome.ok) {
          setSealMsg(note.text);
          return;
        }
        creditKey = key;
      } finally {
        setSealing(false);
      }
    } else if (route === 'credit') {
      creditKey = creditScopeOf(FACT_ENTITLEMENT.seal);
    }

    setSealing(true);
    setSealInfo(null);
    setSealMsg(null);
    try {
      const hash = await sha256Hex(text);
      setVaultHash(hash);
      const res = await fetch('/api/fact/seal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ text, sha256: hash, country: viewCountry, ...(creditKey ? { seal: creditKey } : {}) })
      });
      const data = (await res.json().catch(() => null)) as
        | {
            ok?: boolean;
            hash?: string;
            ticket?: string | null;
            country?: string;
            size?: number;
            at?: string | null;
            paid?: boolean;
            used?: number;
            cap?: number;
            remaining?: number;
            payable?: boolean;
            error?: string;
          }
        | null;

      if (res.ok && data?.ok) {
        const sealedHash = data.hash || hash;
        setVaultHash(sealedHash);
        setSealInfo({
          hash: sealedHash,
          ticket: data.ticket ?? null,
          country: data.country || viewCountry,
          size: Number(data.size ?? new TextEncoder().encode(text).length),
          at: data.at ?? null,
          paid: Boolean(data.paid)
        });
        if (typeof data.used === 'number') {
          setSealQuota(prev => ({
            used: data.used as number,
            remaining: typeof data.remaining === 'number' ? (data.remaining as number) : prev?.remaining ?? null,
            cap: Number(data.cap ?? prev?.cap ?? SEAL_FREE_DAILY_CAP) || SEAL_FREE_DAILY_CAP,
            credits: prev?.credits ?? null
          }));
        }
        if (data.paid) void pay.refreshEntitlements();
        setSealReload(n => n + 1);
        void awardBeom('seal');
      } else if (res.status === 402 && data?.payable) {
        // 서버가 "무료 한도 초과"라고 사실대로 답한 경우 — 화면을 유료 버튼으로 바꾼다.
        if (typeof data.used === 'number') {
          setSealQuota(prev => ({
            used: data.used as number,
            remaining: 0,
            cap: Number(data.cap ?? prev?.cap ?? SEAL_FREE_DAILY_CAP) || SEAL_FREE_DAILY_CAP,
            credits: prev?.credits ?? null
          }));
        }
        setSealMsg(
          data.error === 'daily_limit'
            ? ko
              ? `오늘 무료 봉인 ${data.cap ?? SEAL_FREE_DAILY_CAP}건을 다 썼습니다. ${FACT_PRICE_PI.seal} π로 1건 더 봉인할 수 있습니다 — 누르면 결제창이 열립니다.`
              : `You used today's ${data.cap ?? SEAL_FREE_DAILY_CAP} free seals. You can seal one more for ${FACT_PRICE_PI.seal} π — the button below opens checkout.`
            : serverErrorText(data.error || 'daily_limit')
        );
        setSealReload(n => n + 1);
      } else {
        setSealMsg(serverErrorText(data?.error || `http_${res.status}`));
      }
    } catch {
      setSealMsg(serverErrorText('network'));
    } finally {
      setSealing(false);
    }
  };

  /** 특별 안건 — 흐름이다(endorse) · 우연이다(dispute) · 보류(unsure)를 서버 원장에 기록 */
  const castSpecialVote = (verdict: SpecialVerdict) => {
    if (!requireAuth(ko ? '함께 팩트체크 참여' : 'Join the fact-check')) return;
    const id = SPECIAL_AGENDA_ID;
    setMyVotes(prev => ({ ...prev, [id]: verdict }));

    // 비로그인 폴백은 없앤다 — 판단은 Pi uid와 함께 원장에 남아야 한다.
    if (!accessToken) return;

    fetch('/api/fact/vote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ itemId: id, verdict })
    })
      .then(r => r.json())
      .then((data: { ok?: boolean; recorded?: boolean; count?: number; verdicts?: Record<string, number> } | null) => {
        if (!data?.ok) throw new Error('vote failed');
        if (data.recorded) {
          if (typeof data.count === 'number') setServerVotes(prev => ({ ...prev, [id]: data.count as number }));
          if (data.verdicts) setServerVerdicts(prev => ({ ...prev, [id]: data.verdicts || {} }));
          void awardBeom('endorse');
        } else {
          // DB 미설정 서버에서도 화면 집계가 멈추지 않게 한다.
          setServerVotes(prev => ({ ...prev, [id]: (prev[id] || 0) + 1 }));
          setServerVerdicts(prev => {
            const cur = prev[id] || {};
            return { ...prev, [id]: { ...cur, [verdict]: (cur[verdict] || 0) + 1 } };
          });
        }
        alert(ko ? '판단을 원장에 기록했습니다 (+1 BEOM)' : 'Your call is on the ledger (+1 BEOM)');
      })
      .catch(() => {
        setMyVotes(prev => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
        alert(ko ? '투표가 저장되지 않았습니다. 잠시 후 다시 시도해 주세요.' : 'Your vote was not saved. Please try again.');
      });
  };

  /**
   * 👍 카드 좋아요 — alert 없이 인라인 상태만.
   *  · 미로그인: 안내만 띄우고 요청하지 않는다(공개 집계는 그대로 보인다).
   *  · 이미 누른 카드: 중복 요청·중복 적립을 막고 "이미 좋아요를 눌렀어요"만.
   *  · 로그인: fact_votes(ff_like:<slug>) 1인 1표 → /api/beom factfilter:endorse(+1, 하루 30회).
   */
  const setLikeMessage = (slug: string, msg: string) => {
    setLikeMessages(prev => ({ ...prev, [slug]: msg }));
    const prevTimer = likeTimers.current[slug];
    if (prevTimer) window.clearTimeout(prevTimer);
    likeTimers.current[slug] = window.setTimeout(() => {
      setLikeMessages(prev => {
        if (!(slug in prev)) return prev;
        const next = { ...prev };
        delete next[slug];
        return next;
      });
      delete likeTimers.current[slug];
    }, 5000);
  };

  const handleLike = (slug: string) => {
    const key = `${LIKE_PREFIX}${slug}`;
    if (myVotes[key] === 'endorse') {
      setLikeMessage(slug, ko ? '이미 좋아요를 눌렀어요' : 'You already liked this.');
      return;
    }
    if (!accessToken) {
      setLikeMessage(slug, ko ? 'Pi 로그인 후 좋아요 · BEOM 적립' : 'Sign in with Pi to like and earn BEOM.');
      return;
    }
    if (likePending.current.has(key)) return;
    likePending.current.add(key);

    // 낙관적 표시 — 서버 응답 전에 버튼이 즉시 반응하고, 실패하면 되돌린다.
    const before = serverVotes[key] || 0;
    setMyVotes(prev => ({ ...prev, [key]: 'endorse' }));
    setServerVotes(prev => ({ ...prev, [key]: (prev[key] || 0) + 1 }));
    setLikeMessage(slug, ko ? '원장에 기록 중…' : 'Saving to the ledger…');

    void (async () => {
      try {
        const res = await fetch('/api/fact/vote', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
          body: JSON.stringify({ itemId: key, verdict: 'endorse' })
        });
        const data = (await res.json().catch(() => null)) as
          | { ok?: boolean; recorded?: boolean; count?: number; verdicts?: Record<string, number>; error?: string }
          | null;

        if (!res.ok || !data?.ok || !data.recorded) {
          // 저장되지 않은 좋아요를 성공처럼 두지 않는다.
          setMyVotes(prev => {
            const next = { ...prev };
            delete next[key];
            return next;
          });
          setServerVotes(prev => ({ ...prev, [key]: before }));
          setLikeMessage(
            slug,
            ko ? '원장에 저장하지 못했어요. 잠시 후 다시 시도해 주세요.' : 'Could not save your like. Please try again shortly.'
          );
          return;
        }

        setMyVotes(prev => ({ ...prev, [key]: 'endorse' }));
        if (typeof data.count === 'number') setServerVotes(prev => ({ ...prev, [key]: data.count as number }));
        if (data.verdicts) setServerVerdicts(prev => ({ ...prev, [key]: data.verdicts || {} }));

        const beom = await awardBeom('endorse');
        if (beom.recorded && beom.delta > 0) {
          setLikeMessage(slug, ko ? `좋아요 완료 · +${beom.delta} BEOM 적립!` : `Liked · +${beom.delta} BEOM`);
        } else if (beom.already) {
          setLikeMessage(
            slug,
            ko ? '좋아요 완료 · 오늘 BEOM 적립 한도(30회)는 이미 채웠어요' : 'Liked · today’s BEOM cap (30) is already full'
          );
        } else {
          setLikeMessage(slug, ko ? '좋아요 완료 · 원장에 기록했어요' : 'Liked · recorded on the ledger');
        }
      } catch {
        setMyVotes(prev => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
        setServerVotes(prev => ({ ...prev, [key]: before }));
        setLikeMessage(
          slug,
          ko ? '서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.' : 'Could not reach the server. Please try again shortly.'
        );
      } finally {
        likePending.current.delete(key);
      }
    })();
  };

  /** 카드 좋아요 상태 묶음 — CheckCard에 그대로 펼친다. */
  const likeProps = (slug: string): LikeProps => ({
    likeCount: serverVotes[`${LIKE_PREFIX}${slug}`] || 0,
    liked: myVotes[`${LIKE_PREFIX}${slug}`] === 'endorse',
    likeMsg: likeMessages[slug],
    onLike: () => handleLike(slug)
  });

  const setShareMessage = (slug: string, msg: string) => {
    setShareMessages(prev => ({ ...prev, [slug]: msg }));
    const prevTimer = shareTimers.current[slug];
    if (prevTimer) window.clearTimeout(prevTimer);
    shareTimers.current[slug] = window.setTimeout(() => {
      setShareMessages(prev => {
        if (!(slug in prev)) return prev;
        const next = { ...prev };
        delete next[slug];
        return next;
      });
      delete shareTimers.current[slug];
    }, 6000);
  };

  /** 공유 링크 복사 — `?topic=<slug>` 딥링크(기존 공유 링크와 같은 형식). 실패하면 주소를 직접 보여 준다. */
  const handleShare = async (slug: string) => {
    const url = shareUrlOf(slug, ko);
    const copied = await copyTextToClipboard(url);
    setShareMessage(
      slug,
      copied
        ? ko
          ? '공유 링크를 복사했습니다 — 붙여넣으면 이 카드가 펼쳐진 채로 열립니다'
          : 'Share link copied — it opens with this check expanded'
        : ko
          ? `복사 권한이 없습니다. 주소창에서 직접 복사해 주세요: ${url}`
          : `Copy is blocked. Copy it from the address bar: ${url}`
    );
  };

  const shareProps = (slug: string): ShareProps => ({
    shareMsg: shareMessages[slug],
    onShare: () => {
      void handleShare(slug);
    }
  });

  const endorse = (id: string) => {
    if (!requireAuth(ko ? '검증 지지 투표' : 'Endorse Proof')) return;

    // 로그인 사용자: 서버 원장에 저장하고 서버 집계로 숫자를 맞춘다.
    if (accessToken) {
      fetch('/api/fact/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ itemId: id, verdict: 'endorse' })
      })
        .then(r => r.json())
        .then((data: { ok?: boolean; recorded?: boolean; count?: number } | null) => {
          if (data?.ok && data.recorded && typeof data.count === 'number') {
            setServerVotes(prev => ({ ...prev, [id]: data.count as number }));
            setMyVotes(prev => ({ ...prev, [id]: 'endorse' }));
            void awardBeom('endorse');
          } else {
            setReportedList(prev => prev.map(r => (r.id === id ? { ...r, votes: r.votes + 1 } : r)));
          }
        })
        .catch(() => setReportedList(prev => prev.map(r => (r.id === id ? { ...r, votes: r.votes + 1 } : r))));
    } else {
      setReportedList(prev => prev.map(r => (r.id === id ? { ...r, votes: r.votes + 1 } : r)));
    }

    alert(ko ? '검증 지지 투표가 완료되었습니다 (+1 BEOM)' : 'Verification vote cast (+1 BEOM)');
  };

  /**
   * 돌아가기 문맥 바 — Hangang 에서 `?from=hangang-arrival` 로 들어왔을 때만 그리는 1줄(1px 하단선).
   *  · 2026-12-23 후속: `?topic=` 딥링크는 자동 스크롤로 <main> 맨 위가 화면 밖으로 밀리므로,
   *    카드가 펼쳐진 경우(CHECK 탭)에는 자동 스크롤되는 그 카드의 상단 안쪽에 붙여 첫 화면에서 바로 보이게 한다.
   */
  const fromBar = fromContext ? (
    <a
      id="ff-from-bar"
      href={ko ? fromContext.hrefKo : fromContext.hrefEn}
      style={{ scrollMarginTop: 'calc(3.5rem + env(safe-area-inset-top, 0px))' }}
      className="block border-b border-[#e5e8eb] py-1.5 t-tag font-semibold text-[#191f28] hover:text-[#4e5968] transition-colors"
    >
      {ko ? fromContext.ko : fromContext.en}
    </a>
  ) : null;
  /** 문맥 바가 자동 스크롤되는 카드 안으로 들어가는 조건 — CHECK 탭에서 카드가 펼쳐져 있을 때만. */
  const fromBarInCard = !!fromBar && activeTab === 'CHECK' && !!openSlug;

  return (
    <div className="flex flex-col items-center bg-white min-h-dvh text-[#191f28] font-sans w-full kd-dock-space selection:bg-[#e5e8eb] overflow-x-clip">

      {/* 화면낭독기·키보드 첫 탭 — 본문으로 바로 건너뛰기 */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[3000] focus:bg-[#191f28] focus:text-white focus:px-3 focus:py-2 focus:rounded-lg t-tag"
      >
        {ko ? '본문으로 바로 건너뛰기' : 'Skip to main content'}
      </a>

      {/* 상단 헤더는 타이틀 글자만 — 작은 아이콘은 두지 않는다(2026-12-08 케데헌 기준 1호와 동일).
          앱을 알아보는 얼굴은 바로 아래 대표 이미지(어사 흑표범)가 맡는다. */}
      <AppHeader
        brand={
          <div className="text-left leading-tight font-bold min-w-0 cursor-pointer" onClick={() => window.location.href = appHref('/', ko ? 'ko' : 'en')}>
            <p translate="no" className="notranslate t-brand text-[#191f28] italic uppercase">FactFilter</p>
            <span translate="no" className="notranslate block text-[#6b7684] t-tag font-mono uppercase whitespace-nowrap">TRUTH LEDGER</span>
          </div>
        }
      />

      {/* 일반 브라우저로 들어온 방문자(카페·X 공유 링크)에게 Pi Browser 로 옮기라고 알리는 상단 띠.
          Pi Browser 안에서는 뜨지 않고, ✕ 로 닫으면 이번 방문 동안만 숨는다. */}
      <PiBrowserHintBanner ko={ko} />

      <main id="main" className="kd-ed kd-ed-flat w-full max-w-5xl px-4 py-3 space-y-3">

        {/* 돌아가기 문맥 바 — Hangang 에서 `?from=hangang-arrival` 로 들어왔을 때만, 1px 하단선 한 줄.
            카드가 펼쳐진 경우엔 그 카드 상단 안쪽(fromBarInCard)에 붙으므로 여기서는 그리지 않는다. */}
        {fromBar && !fromBarInCard && fromBar}

        {/* Hero — 케데헌 기준 1호(무박스 편집 레이아웃): 대표 얼굴 + 1줄 정체성 (첫 화면 맨 위) */}
        <AppIdentity
          variant="editorial"
          identity={ko ? '1차 원문 대조 기반 실시간 팩트체크 원장' : 'A live fact-check ledger built on primary sources'}
          summary={
            ko
              ? `허위·왜곡 보도 기록 · ${COUNTRIES.length}개국 원장 · 증거 봉인`
              : `Disinformation ledger · ${COUNTRIES.length} countries · sealed evidence`
          }
          detail={
            ko
              ? `허위·왜곡 보도를 일삼는 채널과 언론사의 검증 기록은 서버 원장(Supabase)에 보관하며, 화면을 닫아도 서버에 그대로 남습니다. 원문 증거는 내용을 저장하지 않고 SHA-256 지문만 봉인합니다. 전 세계 ${COUNTRIES.length}개국 어느 나라든 국가별 원장을 열어 조회하고 제보할 수 있고, 판정은 Pi로 로그인한 참여자의 동의로 모읍니다.`
              : `Verification records on channels and outlets that spread disinformation are kept in our server ledger (Supabase) and remain on the server after the screen is closed. Original evidence is not stored — only its SHA-256 fingerprint is sealed. Open the ledger of any of the ${COUNTRIES.length} countries to review and report, and verdicts are gathered from consent by signed-in Pi participants.`
          }
          detailLabel={ko ? '자세히' : 'More'}
          symbol={
            <img
              src="/factfilter-hero.webp"
              alt="FactFilter"
              width={512}
              height={512}
              className="w-full h-full object-cover"
            />
          }
          /* 이름표 — 팩트필터의 범은 문지기다 (2026-12-15 범 컨셉 통합) */
          symbolLabel={ko ? '문지기 범' : 'Gatekeeper Beom'}
          symbolCaption={
            ko
              ? '루머와 가짜뉴스를 거르는 문지기 · 곁에 있기 때문에 지킨다'
              : 'Keeps rumour and fake news out · guards because it stays beside you'
          }
        />

        {/* 대표 타이틀 바로 아래 — π 패스 · 파이 연결 · 언어 · BEOM (케데헌과 같은 밑줄 컨트롤 바) */}
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-b border-[#e5e8eb] pb-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0">
            <PassBadge lang={passLangOf(ko)} app="factfilter" />
            <PiBadge en={!ko} />
            <button
              onClick={() => chooseLang(lang === 'KO' ? 'EN' : 'KO')}
              className="tap-target inline-flex min-h-[28px] items-center t-btn text-[#4e5968] hover:text-[#191f28] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {ko ? '🇺🇸 EN' : '🇰🇷 KO'}
            </button>
            <div
              title={
                authenticated
                  ? (ko ? '서버 원장(/api/beom)의 BEOM 합계' : 'BEOM total from the server ledger')
                  : (ko ? 'π 로그인 후 서버 원장의 BEOM 잔액이 표시됩니다' : 'Sign in with Pi to see your BEOM balance')
              }
              className="t-btn text-[#4e5968] flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              🐾 {beomTotal.toLocaleString('en-US')} <span translate="no" className="notranslate text-[#6b7684] hidden min-[420px]:inline">BEOM</span>
            </div>
          </div>
          <button
            onClick={() => window.location.href = appHref('/', ko ? 'ko' : 'en')}
            className="inline ml-auto shrink-0 t-btn text-[#6b7684] hover:text-[#191f28] transition-colors whitespace-nowrap"
          >
            {ko ? '케데헌 홈' : 'Kedheon'} →
          </button>
        </div>

        <PiReadOnlyBanner variant="editorial" lang={ko ? 'KR' : 'EN'} />
        {/* BEOM 잔액 바로 아래 — 가치 없음·전환 미보장 고지 + 접이식 적립 규칙 (2026-12-15 체계 확정) */}
        <div className="pt-1">
          <BeomValueNote lang={ko ? 'KR' : 'EN'} />
          <BeomRules lang={ko ? 'KR' : 'EN'} app="factfilter" className="mt-1" showHomeLink />
        </div>
        <PassStrip app="factfilter" lang={passLangOf(ko)} className="mt-1" />

        {/* Tabs — 🐆 범 도우미가 #ff-tools 로 안내한다. 알약 대신 밑줄 탭(무박스). */}
        <div id="ff-tools" className="scroll-mt-24 grid grid-cols-2 gap-x-5 border-b border-[#e5e8eb] sm:flex sm:items-center">
          {[
            { key: 'CHECK', label: ko ? '🔍 팩트체크 요청' : '🔍 Fact-check Request' },
            { key: 'REPORT', label: ko ? '🚨 채널·기자 제보' : '🚨 Report Fake News' },
            { key: 'LEDGER', label: ko ? '🏛️ 왜곡 보도 원장' : '🏛️ Disinformation Watchlist' },
            { key: 'VAULT', label: ko ? '🛡️ 증거 봉인' : '🛡️ Evidence Vault' }
          ].map(t => (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key as any)}
              aria-pressed={activeTab === t.key}
              className={`-mb-px shrink-0 px-0 sm:px-1 py-2.5 border-b-2 t-btn whitespace-nowrap transition-colors text-center cursor-pointer ${
                activeTab === t.key
                  ? 'border-[#191f28] text-[#191f28]' : 'border-transparent text-[#6b7684] hover:text-[#191f28]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Country filter — 주요국 빠른 필터 + 전 세계 238개국 검색 (GLOBAL 포함) */}
        {activeTab !== 'VAULT' && (
          <div ref={chipBarRef} className="flex items-center gap-3 overflow-x-auto border-b border-[#e5e8eb] py-1 no-scrollbar md:flex-wrap md:overflow-visible">
            {tabs.map(code => {
              const info = countryOf(code);
              const active = viewCountry === code;
              return (
                <button
                  key={code}
                  data-cc={code}
                  onClick={() => setViewCountry(code)}
                  aria-pressed={active}
                  className={`-mb-px shrink-0 py-1.5 border-b-2 t-btn transition-colors whitespace-nowrap cursor-pointer ${
                    active ? 'border-[#191f28] text-[#191f28]' : 'border-transparent text-[#6b7684] hover:text-[#191f28]'
                  }`}
                >
                  {info.flag} {ko ? info.ko : info.en}
                </button>
              );
            })}
            <button
              onClick={() => setPicker('VIEW')}
              className={`-mb-px shrink-0 py-1.5 border-b-2 t-btn transition-colors whitespace-nowrap cursor-pointer ${
                tabs.includes(viewCountry) ? 'border-transparent text-[#6b7684] hover:text-[#191f28]' : 'border-[#191f28] text-[#191f28]'
              }`}
            >
              🌐 {ko ? `전체 ${COUNTRIES.length}개국` : `All ${COUNTRIES.length} countries`} ▾
            </button>
          </div>
        )}

        {/* TAB 1: AI FACT CHECK */}
        {activeTab === 'CHECK' && (
          <div className="space-y-3">
            {/* 최상단 — 최신 팩트체크(12-05 … 11-30) · 특별 안건(토론형) · 진짜뉴스 원문 대조(서밋 Day 3) · 가짜뉴스 박제 아카이브 */}
            <LatestFactCheck
              ko={ko}
              openSlug={openSlug}
              fromBar={fromBarInCard ? fromBar : null}
              onToggle={toggleTopic}
              authenticated={authenticated}
              onVerify={() => requireAuth(ko ? '전문 열람' : 'Full check')}
              likeProps={likeProps}
              shareProps={shareProps}
            />
            <SpecialAgenda
              ko={ko}
              counts={serverVerdicts[SPECIAL_AGENDA_ID] || {}}
              mine={myVotes[SPECIAL_AGENDA_ID]}
              onVote={castSpecialVote}
            />
            <SummitFactCheck ko={ko} />
            <FakeNewsArchive ko={ko} />
            <FleetPromo ko={ko} />

            <div className="border-t border-[#e5e8eb] pt-4 space-y-3 text-left">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[#191f28] t-card flex items-center gap-2">
                  <span>🔎</span> {ko ? '의심 뉴스 URL 또는 문장 입력' : 'Enter Article URL or Claim'}
                </h2>
                <span className="t-tag text-[#6b7684]">
                  {viewInfo.flag} {ko ? viewInfo.ko : viewInfo.en} <span translate="no" className="notranslate font-mono">{viewInfo.code}</span>
                </span>
              </div>
              <div className="flex flex-col md:flex-row gap-2">
                <input
                  type="text"
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder={ko ? '예: [단독] 특정 사건 왜곡 보도 기사 링크 또는 제목' : 'e.g. Article link or sensational headline...'}
                  className="flex-1 bg-white border border-[#d1d6db] rounded-md t-body text-[#191f28] placeholder-[#6b7684] outline-none transition-colors focus:border-[#191f28] px-3 py-2.5"
                />
                <button
                  onClick={() => void runFactCheck()}
                  disabled={checking}
                  className="bg-[#191f28] hover:bg-[#2b3340] text-white px-5 py-2.5 rounded-md t-btn transition-colors disabled:opacity-50 cursor-pointer active:scale-95 whitespace-nowrap"
                >
                  {checking ? (ko ? '대기열에 접수 중…' : 'Submitting…') : (ko ? '검증 요청 접수' : 'Request review')}{!authenticated && ' 🔒'}
                </button>
              </div>

              {/* 우선 검증 — Pass 는 무료 혜택, 비Pass 는 0.5 π 크레딧 1건(이중 과금 없음) */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e8eb] pb-2">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                  <span className={`t-tag ${passActive ? 'text-[#191f28] font-bold' : 'text-[#191f28]'}`}>
                    ⚡ {ko ? '우선 검증' : 'Priority review'}
                    {passActive ? ' · Pass' : priorityCredits > 0 ? ` · ${ko ? `보유 ${priorityCredits}건` : `${priorityCredits} credit`}` : ` · ${FACT_PRICE_PI.priority} π`}
                  </span>
                  {!passActive && (
                    <button
                      onClick={() => void runFactCheck(true)}
                      disabled={checking || priorityBusy}
                      className="t-tag px-2 py-0.5 rounded-md border border-[#191f28] text-[#191f28] hover:bg-[#191f28] hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {priorityBusy
                        ? ko
                          ? '결제·서버 확인 중…'
                          : 'Paying…'
                        : priorityCredits > 0
                          ? ko
                            ? '우선 접수 (보유 크레딧)'
                            : 'Priority (use credit)'
                          : ko
                            ? `우선 접수 ${FACT_PRICE_PI.priority} π`
                            : `Priority ${FACT_PRICE_PI.priority} π`}
                      {!authenticated && ' 🔒'}
                    </button>
                  )}
                </div>
                <p className="t-tag text-[#6b7684] min-w-0 flex-1 text-right">
                  {passActive ? pt('priorityHintPass') : pt('priorityHintFree')}
                  {queueInfo ? ` · ${ko ? '현재 대기' : 'queued'} ${queueInfo.queued}` : ''}
                </p>
              </div>

              {/* 4단계 — 비Pass 유료 우선 검증의 사실 안내(결제 전에 무엇을 사는지 먼저 말한다) */}
              {!passActive && (
                <p className="t-tag text-[#6b7684]">
                  {priorityRoute === 'credit'
                    ? ko
                      ? `이 요청 1건을 우선 큐에 올립니다. 이미 산 크레딧 ${priorityCredits}건이 있어 새로 결제하지 않습니다(크레딧은 1건을 쓰면 소진됩니다).`
                      : `This request jumps to the priority queue. You already hold ${priorityCredits} credit(s), so nothing new is charged (one credit is used up).`
                    : ko
                      ? `${FACT_PRICE_PI.priority} π 결제 1건으로 이 요청 1건만 우선 큐에 올립니다. Pass 보유자는 이 결제가 필요 없습니다(무료).`
                      : `One ${FACT_PRICE_PI.priority} π payment moves this single request to the priority queue. Pass holders never need this — it is free for them.`}
                </p>
              )}
              {priorityMsg && <p className="t-tag text-[#4e5968]">{priorityMsg}</p>}

              <p className="t-sub text-[#6b7684]">
                {ko
                  ? '입력한 URL·문장은 Pi 계정으로 검증 대기열에 접수됩니다. 접수 순서와 Kedheon.pi Pass 우선 순위는 서버가 정합니다.'
                  : 'Your claim is queued for review under your Pi account. Queue order and Kedheon.pi Pass priority are set by the server.'}
              </p>

              {checkResult && checkResult.ok && (
                <div className="py-3 border-t border-[#e5e8eb] space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="t-tag px-2.5 py-1 rounded bg-[#191f28] text-white">
                      ✅ {ko ? '검증 요청 접수 완료' : 'Verification request received'}
                    </span>
                    <span className="t-body text-[#191f28]">
                      {countryOf(checkResult.country).flag}{' '}
                      {ko ? `${countryOf(checkResult.country).ko} 원장` : `${countryOf(checkResult.country).en} ledger`}
                    </span>
                  </div>
                  <p className="t-body text-[#191f28]">
                    {ko ? '대기 순번 ' : 'Queue position '}
                    <span className="font-bold">
                      {checkResult.queue === null ? (ko ? '확인 중' : 'checking') : `#${checkResult.queue}`}
                    </span>
                    <span className="text-[#6b7684]"> · </span>
                    {checkResult.priority > 0
                      ? (ko ? 'Kedheon.pi Pass 우선 큐' : 'Kedheon.pi Pass priority queue')
                      : (ko ? '일반 큐 (Pass는 우선 배치)' : 'Standard queue (Pass moves you up)')}
                  </p>
                  <p className="t-sub text-[#6b7684]">
                    {ko
                      ? '실제 판정은 AI 목업 점수가 아니라 운영 검증 절차로 진행됩니다. 확정된 결과만 해당 국가 원장에 등재되며, 확정 전에는 결론을 표시하지 않습니다.'
                      : 'Verdicts come from the editorial review process, not a mock AI score. Only concluded reviews are posted to the country ledger.'}
                  </p>
                  {checkResult.id && (
                    <div translate="no" className="notranslate font-mono t-tag text-[#6b7684] break-all">
                      {ko ? '접수 ID' : 'Request ID'}: {checkResult.id}
                    </div>
                  )}
                </div>
              )}

              {checkResult && !checkResult.ok && (
                <div className="py-3 border-t border-[#dc2626]/30 space-y-1.5">
                  <span className="t-tag px-2.5 py-1 rounded bg-[#dc2626] text-white">
                    ⚠️ {ko ? '접수되지 않았습니다' : 'Not submitted'}
                  </span>
                  <p className="t-body text-[#191f28]">{serverErrorText(checkResult.error)}</p>
                </div>
              )}
            </div>

            <div>
              <SectionHead
                variant="editorial"
                no="01"
                title={ko ? `${viewInfo.ko} 최근 시민 팩트체크` : `Recently Verified Claims · ${viewInfo.en}`}
                desc={ko ? `${COUNTRIES.length}개국 중 선택한 국가의 최신 검증 사례입니다.` : 'Latest verdicts from the signed-in Pi citizen panel for the selected country.'}
              />
              <div className="space-y-0">
                {cases.map((item, idx) => (
                  <div key={idx} className="border-b border-[#e5e8eb] py-3 flex flex-col md:flex-row justify-between items-start md:items-center gap-2 text-left">
                    <div className="min-w-0">
                      <div className="t-card text-[#191f28]">{ko ? item.title : item.titleEn}</div>
                      <div className="t-sub text-[#6b7684] mt-0.5">{ko ? item.note : item.noteEn}</div>
                    </div>
                    <span className={`t-tag px-2 py-0.5 rounded whitespace-nowrap ${item.badge}`}>
                      {ko ? item.status : item.statusEn}
                    </span>
                  </div>
                ))}

                {cases.length === 0 && (
                  <div className="border-t border-[#e5e8eb] py-6 text-center space-y-2">
                    <div className="text-[length:calc(28px*var(--pi-scale))]">{viewInfo.flag}</div>
                    <p className="text-[#191f28] t-card">
                      {ko ? `${viewInfo.ko} 검증 사례가 아직 없습니다` : `No verified cases for ${viewInfo.en} yet`}
                    </p>
                    <p className="text-[#6b7684] t-sub">
                      {ko
                        ? '위에 의심 기사 URL이나 문장을 넣으면 Pi 검증 대기열에 접수됩니다. 검증이 끝난 사례가 이 국가 원장에 등재됩니다.'
                        : 'Paste a suspicious article above — it is queued for Pi review, and verified cases appear in this country ledger.'}
                    </p>
                    <button
                      onClick={() => setViewCountry('GLOBAL')}
                      className="tap-target mt-1 t-tag text-[#191f28] underline decoration-[#8b95a1]/40 underline-offset-2 hover:decoration-[#191f28] transition-colors"
                    >
                      🌍 {ko ? '글로벌 검증 사례 보기' : 'View global verdicts'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: REPORT */}
        {activeTab === 'REPORT' && (
          <div className="space-y-2">
          <SectionHead
            variant="editorial"
            no="02"
            title={ko ? '악의적 가짜뉴스 채널·기자·언론사 제보' : 'Report Malicious Fake News'}
            desc={ko
              ? '상습 오보, 자극적 합성 썸네일로 조회수를 버는 채널, 편파 왜곡 기자를 제보해 주세요. Pi 시민 검증을 거쳐 해당 국가 원장에 등재되며, 검증 전에는 ‘검증 대기’ 상태로 표시됩니다.'
              : 'Expose malicious clickbait channels, unethical reporters, and corrupt publishers. Reports are stored on that country’s ledger and shown as “pending review” until signed-in Pi citizens verify them.'}
          />
          <div className="pt-1 space-y-4 text-left">
            {submitted && (
              <div className="border-b border-[#e5e8eb] pb-3 text-[#191f28] flex flex-col md:flex-row md:items-center justify-between gap-2">
                <p className="t-body">
                  ✅ {countryOf(submitted.country).flag} {ko ? countryOf(submitted.country).ko : countryOf(submitted.country).en}
                  {ko
                    ? ` 원장에 접수되었습니다${submitted.ticket ? ` · 접수번호 ${submitted.ticket}` : ''}. (+10 BEOM)`
                    : ` — report received${submitted.ticket ? ` · ticket ${submitted.ticket}` : ''}. (+10 BEOM)`}
                </p>
                <button
                  onClick={() => setActiveTab('LEDGER')}
                  className="shrink-0 px-3 py-1.5 rounded-md bg-[#191f28] text-white t-tag hover:bg-[#2b3340] transition-colors"
                >
                  {ko ? '원장에서 확인 →' : 'View on ledger →'}
                </button>
              </div>
            )}

            <form onSubmit={handleReportSubmit} className="space-y-4">
              <div>
                <label className="text-[#6b7684] t-tag block mb-1.5">{ko ? '제보 대상 분류' : 'Target Category'}</label>
                <div className="grid grid-cols-3 gap-3 border-b border-[#e5e8eb]">
                  {[
                    { key: 'REPORTER', label: ko ? '✍️ 왜곡 기자' : '✍️ Reporter' },
                    { key: 'CHANNEL', label: ko ? '📺 악성 채널' : '📺 Channel' },
                    { key: 'OUTLET', label: ko ? '🏢 왜곡 언론사' : '🏢 Outlet' }
                  ].map(c => (
                    <button
                      type="button"
                      key={c.key}
                      onClick={() => setReportType(c.key as any)}
                      aria-pressed={reportType === c.key}
                      className={`-mb-px py-2 border-b-2 t-tag transition-colors cursor-pointer ${
                        reportType === c.key
                          ? 'border-[#191f28] text-[#191f28] font-bold' : 'border-transparent text-[#6b7684] hover:text-[#191f28]'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[#6b7684] t-tag block mb-1">{ko ? '제보 대상 국가 (원장 등재 국가)' : 'Country of the target'}</label>
                <button
                  type="button"
                  onClick={() => setPicker('REPORT')}
                  className="w-full flex items-center justify-between gap-1 bg-white border border-[#d1d6db] text-[#191f28] t-btn rounded-md px-3 py-2.5 hover:border-[#191f28] transition-colors"
                >
                  <span className="truncate">
                    {reportInfo.flag} {ko ? reportInfo.ko : reportInfo.en} (<span translate="no" className="notranslate font-mono t-tag">{reportInfo.code}</span>)
                  </span>
                  <span className="t-sub text-[#6b7684] shrink-0 border-l border-[#e5e8eb] pl-1.5 leading-none">
                    ▾<span className="hidden min-[400px]:inline"> {ko ? '변경' : 'Change'}</span>
                  </span>
                </button>
              </div>

              <div>
                <label className="text-[#6b7684] t-tag block mb-1">{ko ? '대상 명칭 (기자 실명 / 채널명 / 언론사명)' : 'Target Name'}</label>
                <input
                  type="text"
                  value={targetName}
                  onChange={e => setTargetName(e.target.value)}
                  placeholder={ko ? '예: OO일보 홍OO 기자 또는 유튜브 채널명' : 'Name of reporter, channel, or outlet'}
                  className="w-full bg-white border border-[#d1d6db] rounded-md t-body text-[#191f28] placeholder-[#6b7684] outline-none transition-colors focus:border-[#191f28] px-3 py-2.5"
                />
              </div>

              <div>
                <label className="text-[#6b7684] t-tag block mb-1">{ko ? '가짜뉴스 / 왜곡 증거 URL 또는 영상 링크' : 'Evidence URL'}</label>
                <input
                  type="url"
                  value={targetUrl}
                  onChange={e => setTargetUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full bg-white border border-[#d1d6db] rounded-md t-body text-[#191f28] placeholder-[#6b7684] outline-none transition-colors focus:border-[#191f28] px-3 py-2.5"
                />
              </div>

              <div>
                <label className="text-[#6b7684] t-tag block mb-1">{ko ? '왜곡 내용과 피해 사실' : 'Detailed Misconduct'}</label>
                <textarea
                  value={targetDetail}
                  onChange={e => setTargetDetail(e.target.value)}
                  rows={3}
                  placeholder={ko ? '실제 팩트와 어떻게 다르게 왜곡했는지 구체적인 반박 근거를 적어주세요.' : 'Explain how the report was fabricated with concrete counter-evidence.'}
                  className="w-full bg-white border border-[#d1d6db] rounded-md t-body text-[#191f28] placeholder-[#6b7684] outline-none transition-colors focus:border-[#191f28] p-3"
                />
              </div>

              <div className="border-t border-[#e5e8eb] pt-3 t-sub text-[#4e5968]">
                🔒 {ko
                  ? `제보자의 신원은 영구 비공개로 처리되며, 허위 악성 제보 방지를 위해 Pi로 로그인한 사람만 제보할 수 있습니다. 접수 즉시 ${reportInfo.flag} ${reportInfo.ko} 원장에 접수번호와 함께 기록되고(+10 BEOM), 검증이 끝나면 상태가 바뀝니다.`
                  : `Whistleblower identity is kept private; only signed-in Pi users may report. Your report is stored on the ${reportInfo.en} ledger with a ticket number (+10 BEOM) and its status changes once reviewed.`}
              </div>

              <div className="border-t border-[#e5e8eb] pt-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[#191f28] t-card">
                      {ko ? '제보 에스크로 · 허위·보복 제보 차단' : 'Report escrow · anti-false-report'}
                    </p>
                    <p className="text-[#6b7684] t-tag mt-0.5">
                      {ko
                        ? '2 Pi를 예치하면 Pi 시민 검증이 시작됩니다. 검증을 통과하면 환급을 신청할 수 있고, 확인 후 지갑으로 지급합니다.'
                        : 'Stake 2 Pi to open Pi citizen review. If your report passes, you can request a refund — paid to your wallet after review.'}
                    </p>
                  </div>
                  <span className="shrink-0 text-[#6b7684] t-sub">🔐</span>
                </div>
                <PiPayButton
                  amount={2}
                  memo="FactFilter report escrow"
                  metadata={{ product: 'fact_report_escrow_2pi' }}
                  onPaid={id => {
                    if (id) setEscrowPaymentId(id);
                  }}
                  label={ko ? '2 Pi 에스크로 예치' : 'Stake 2 Pi escrow'}
                  doneLabel={ko ? '에스크로 예치 완료' : 'Escrow staked'}
                  webHint={ko ? '파이 결제는 Pi Browser 앱 안에서만 진행됩니다.' : 'Pi payments open inside the Pi Browser app.'}
                  cancelHint={ko ? '결제를 취소했습니다.' : 'Payment cancelled.'}
                  failHint={ko ? '결제가 완료되지 않았습니다. 잠시 후 다시 시도해 주세요.' : 'Payment did not complete. Please try again.'}
                />
                {escrowPaymentId && (
                  <div className="space-y-1">
                    <button
                      type="button"
                      onClick={requestEscrowRefund}
                      className="t-tag text-[#4e5968] underline underline-offset-2 hover:text-[#191f28]"
                    >
                      {ko ? '환급 신청' : 'Request refund'}
                    </button>
                    {escrowMsg && <p className="t-tag text-[#6b7684] leading-relaxed">{escrowMsg}</p>}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={submittingReport}
                className="w-full bg-[#191f28] hover:bg-[#2b3340] text-white py-3 rounded-md t-btn transition-colors active:scale-[0.99] cursor-pointer disabled:opacity-50"
              >
                {submittingReport
                  ? (ko ? '서버 원장에 접수 중…' : 'Submitting to ledger…')
                  : (ko ? 'Pi 검증 원장에 제보 등록 (+10 BEOM)' : 'Submit Report to Ledger (+10 BEOM)')}
                {!authenticated && ' 🔒'}
              </button>
              {reportMsg && <p className="t-tag text-[#dc2626]">{reportMsg}</p>}
            </form>
          </div>
          </div>
        )}

        {/* TAB 3: LEDGER */}
        {activeTab === 'LEDGER' && (
          <div className="text-left">
            <SectionHead
              variant="editorial"
              no="03"
              title={ko ? '왜곡 언론·허위 보도 원장' : 'Disinformation & Media Watchlist'}
              desc={ko
                ? `${COUNTRIES.length}개국 중 선택한 국가의 원장입니다. 검증이 끝난 사례와 접수 대기 중인 제보를 상태와 함께 보여 줍니다.`
                : 'Media misconduct for the selected country — reviewed cases and reports still under review, each with its status.'}
            />

            {/* 선택 국가 원장 헤더 */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e8eb] pb-2 mb-1">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[length:calc(18px*var(--pi-scale))]">{viewInfo.flag}</span>
                <div className="min-w-0">
                  <p className="text-[#191f28] t-card truncate">
                    {ko ? viewInfo.ko : viewInfo.en}
                    <span translate="no" className="notranslate text-[#6b7684] font-mono t-tag ml-1">{viewInfo.code}</span>
                  </p>
                  <p className="text-[#6b7684] t-sub">
                    {ko
                      ? `${filteredLedgerItems.length}건 등재`
                      : `${filteredLedgerItems.length} ${filteredLedgerItems.length === 1 ? 'entry' : 'entries'}`}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setPicker('VIEW')}
                className="tap-target shrink-0 t-tag text-[#191f28] underline decoration-[#8b95a1]/40 underline-offset-2 hover:decoration-[#191f28] transition-colors"
              >
                🌐 {ko ? '국가 변경' : 'Change country'}
              </button>
            </div>

            {/* 패스 혜택 — 원장 필터 확장 + CSV (무료는 국가 축만) */}
            {passSnap.available && (
              <div className="flex flex-wrap items-center gap-1.5 mb-2">
                <span className="t-tag text-gray-400 mr-0.5">
                  {pt('ledgerFilter')} {passActive ? '' : `· ${pt('passOnly')}`}
                </span>
                {(['ALL', 'VERIFIED', 'PENDING'] as const).map(s => (
                  <button
                    key={s}
                    onClick={() => {
                      if (!passActive) {
                        showPaywall(passLock('factfilter.ledger.filter'), { onUpgrade: openPassSheet });
                        return;
                      }
                      setLedgerStatus(s);
                    }}
                    aria-pressed={ledgerStatus === s}
                    className={`t-tag px-0.5 pb-0.5 border-b-2 transition-colors ${
                      ledgerStatus === s && passActive
                        ? 'border-[#191f28] text-[#191f28] font-bold'
                        : 'border-transparent text-[#6b7684] hover:text-[#191f28]'
                    }`}
                  >
                    {s === 'ALL' ? pt('filterAll') : s === 'VERIFIED' ? pt('filterVerified') : pt('filterPending')}
                  </button>
                ))}
                <button
                  onClick={downloadLedgerCsv}
                  className="tap-target t-tag px-0.5 pb-0.5 text-[#4e5968] underline decoration-[#8b95a1]/40 underline-offset-2 hover:text-[#191f28] hover:decoration-[#191f28] transition-colors"
                >
                  ⬇ {pt('csvBtn')}
                </button>
              </div>
            )}

            <div className="space-y-0">
              {filteredLedgerItems.map(item => {
                const info = countryOf(item.country);
                return (
                  <div key={item.id} className="border-b border-[#e5e8eb] py-3.5 md:py-4">
                    {/* 제목 먼저 — 원장 항목도 주제가 먼저 읽힌다 */}
                    <h3 className="t-subhead text-[#191f28]">{ko ? item.title : (item.titleEn || item.title)}</h3>
                    <p className="t-tag text-[#6b7684] mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      <span className="text-[#191f28] font-bold">{ko ? item.type : (item.typeEn || item.type)}</span>
                      <span aria-hidden className="text-[#d1d6db]">·</span>
                      <span className="min-w-0 truncate">{ko ? item.name : (item.nameEn || item.name)}</span>
                      <span aria-hidden className="text-[#d1d6db]">·</span>
                      <span>{info.flag} {ko ? info.ko : info.en}</span>
                      <span aria-hidden className="text-[#d1d6db]">·</span>
                      <span>{ko ? item.status : (item.statusEn || item.status)}</span>
                    </p>

                    <p className="t-sub text-[#4e5968] mt-1.5 border-l border-[#e5e8eb] pl-2.5 break-all">
                      <span className="text-[#191f28] font-bold">{ko ? '반박 증빙:' : 'Proof:'}</span> {ko ? item.proof : (item.proofEn || item.proof)}
                    </p>

                    <div className="mt-2 flex justify-between items-center t-tag text-[#6b7684]">
                      <span>👥 {item.votes + (serverVotes[item.id] || 0)} {ko ? '시민 검증 참여' : 'Pioneers Verified'}</span>
                      <button
                        onClick={() => endorse(item.id)}
                        aria-pressed={myVotes[item.id] === 'endorse'}
                        className={`t-btn px-2.5 py-1 rounded-md border transition-colors cursor-pointer ${
                          myVotes[item.id] === 'endorse'
                            ? 'bg-[#191f28] text-white border-[#191f28]'
                            : 'bg-white text-[#191f28] border-[#d1d6db] hover:border-[#191f28]'
                        }`}
                      >
                        {myVotes[item.id] === 'endorse'
                          ? (ko ? '👍 동의함 ✓' : '👍 Endorsed ✓')
                          : (ko ? '👍 검증에 동의' : '👍 Endorse Proof')}{!authenticated && ' 🔒'}
                      </button>
                    </div>

                    {/* 4단계 — 서버 원장에 접수된 제보만 심층 리포트를 연다(시드·가짜 항목은 열 수 없다) */}
                    {item.serverId !== undefined && (
                      <div className="mt-1.5">
                        <button
                          onClick={() => setDeepReportId(prev => (prev === item.serverId ? null : (item.serverId ?? null)))}
                          aria-expanded={deepReportId === item.serverId}
                          className="t-tag text-[#191f28] underline decoration-[#8b95a1]/40 underline-offset-2 hover:decoration-[#191f28] transition-colors"
                        >
                          📄{' '}
                          {deepReportId === item.serverId
                            ? ko
                              ? '심층 리포트 닫기'
                              : 'Close deep report'
                            : ko
                              ? '심층 검증 리포트 열람'
                              : 'Open deep verification report'}
                        </button>
                        {deepReportId === item.serverId && (
                          <DeepReportPanel reportId={item.serverId} ko={ko} pay={pay} />
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {ledgerItems.length === 0 && (
                <div className="space-y-2">
                  <div className="border-t border-[#e5e8eb] py-6 text-center space-y-2">
                    <div className="text-[length:calc(34px*var(--pi-scale))]">{viewInfo.flag}</div>
                    <p className="text-[#191f28] t-card">
                      {ko ? `${viewInfo.ko} 언론 원장이 아직 비어 있습니다` : `No ${viewInfo.en} media reports yet`}
                    </p>
                    <p className="text-[#6b7684] t-sub">
                      {ko
                        ? `${viewInfo.ko}의 왜곡·허위 보도 제보를 받는 즉시 이 원장에 접수됩니다. Pi로 로그인한 사람이면 누구나 첫 제보자가 될 수 있습니다.`
                        : `Report a fabricated or distorted story from ${viewInfo.en} and it is filed to this ledger right away.`}
                    </p>
                    <div className="flex flex-col md:flex-row gap-2 justify-center pt-1">
                      <button
                        onClick={() => setActiveTab('REPORT')}
                        className="px-3 py-2 rounded-md t-tag bg-[#191f28] text-white hover:bg-[#2b3340] transition-colors active:scale-95"
                      >
                        🚨 {ko ? `${viewInfo.ko} 언론 제보하기` : `Report ${viewInfo.en} media`}
                      </button>
                      <button
                        onClick={() => setViewCountry('GLOBAL')}
                        className="tap-target px-3 py-2 t-tag text-[#191f28] underline decoration-[#8b95a1]/40 underline-offset-2 hover:decoration-[#191f28] transition-colors"
                      >
                        🌍 {ko ? '글로벌 원장 보기' : 'View global ledger'}
                      </button>
                    </div>
                  </div>

                  {viewCountry !== 'GLOBAL' && (
                    <div className="border-t border-[#e5e8eb] pt-3">
                      <p className="text-[#6b7684] t-tag uppercase mb-2">
                        🌍 {ko ? '글로벌 공통 검증 사례' : 'Global verified cases'}
                      </p>
                      <div className="space-y-1.5">
                        {SEED_REPORTS.filter(r => r.country === 'GLOBAL').map(r => (
                          <div key={r.id} className="flex flex-col md:flex-row md:items-center justify-between gap-1 border-b border-[#e5e8eb] pb-1.5 last:border-0 last:pb-0">
                            <span className="t-card text-[#191f28] truncate">
                              {ko ? r.name : (r.nameEn || r.name)} · {ko ? r.title : (r.titleEn || r.title)}
                            </span>
                            <span className="t-sub text-[#6b7684] whitespace-nowrap">{ko ? r.status : (r.statusEn || r.status)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: VAULT */}
        {activeTab === 'VAULT' && (
          <div className="space-y-2">
          <SectionHead
            variant="editorial"
            no="04"
            title={ko ? '외압으로도 지울 수 없는 증거 지문' : 'Immutable Evidence Vault'}
            desc={ko
              ? '외압으로 기사가 삭제되거나 증거가 인멸되어도, 입력한 원문의 SHA-256 지문을 서버 원장에 접수번호와 함께 남겨 최초 작성 시점을 입증합니다. 증거 원문은 저장하지 않습니다.'
              : 'If an article is deleted or evidence destroyed, the SHA-256 fingerprint of your text is recorded on the server ledger with a ticket number, proving when it existed. The evidence text itself is not stored.'}
          />
          <div className="pt-1 space-y-3 text-left">

            <textarea
              value={vaultText}
              onChange={e => setVaultText(e.target.value)}
              rows={4}
              placeholder={ko ? '봉인할 공익제보 증거 요약, 부당 지시 녹취록, 계약 위반 사실 등을 입력하세요.' : 'Paste evidence details, transcript, or unfair contract terms to seal...'}
              className="w-full bg-white border border-[#d1d6db] rounded-md t-body text-[#191f28] placeholder-[#6b7684] outline-none transition-colors focus:border-[#191f28] p-3"
            />

            {/* 4단계 — 무료 한도·보유 추가 봉인·결제 가능 여부를 먼저 사실대로 보여 준다 */}
            <p className="t-tag text-[#6b7684]">
              {sealQuota && sealQuota.used !== null
                ? ko
                  ? `오늘 무료 봉인 ${sealQuota.used}/${sealQuota.cap}건${
                      sealQuota.remaining ? ` · 남은 ${sealQuota.remaining}건` : ' · 무료 한도 소진'
                    }`
                  : `Free seals today ${sealQuota.used}/${sealQuota.cap}${
                      sealQuota.remaining ? ` · ${sealQuota.remaining} left` : ' · limit reached'
                    }`
                : ko
                  ? `무료 봉인은 하루 ${SEAL_FREE_DAILY_CAP}건입니다`
                  : `${SEAL_FREE_DAILY_CAP} free seals a day`}
              {sealCredits > 0 &&
                (ko ? ` · 한도 초과분 ${sealCredits}건 보유` : ` · ${sealCredits} extra credit(s) held`)}
            </p>

            <button
              onClick={handleSealEvidence}
              disabled={sealing}
              className="w-full bg-[#191f28] hover:bg-[#2b3340] text-white py-3 rounded-md t-btn transition-colors active:scale-[0.99] cursor-pointer disabled:opacity-50"
            >
              {sealing
                ? sealRoute === 'free'
                  ? (ko ? 'SHA-256 계산·원장 접수 중…' : 'Hashing and sealing…')
                  : (ko ? '결제·SHA-256 계산·원장 접수 중…' : 'Paying, hashing and sealing…')
                : sealRoute === 'payment_required'
                  ? (ko
                      ? `추가 봉인 ${FACT_PRICE_PI.seal} π (무료 한도 초과분 1건)`
                      : `Extra seal ${FACT_PRICE_PI.seal} π (beyond the free limit)`)
                  : sealRoute === 'credit'
                    ? (ko
                        ? '보유한 추가 봉인으로 지금 봉인'
                        : 'Seal now with a stored extra-seal credit')
                    : (ko ? 'SHA-256 지문으로 원장 봉인 (+5 BEOM)' : 'Seal SHA-256 fingerprint (+5 BEOM)')}
              {!authenticated && ' 🔒'}
            </button>

            {/* 결제를 열 수 없을 때 — 왜 지금 돈이 나가지 않는지 그대로 적는다 */}
            {sealRoute === 'payment_required' && sealPayBlocked && (
              <p className="t-tag text-[#6b7684]">{payBlockedText(sealPayBlocked)}</p>
            )}

            {sealMsg && <p className="t-tag text-[#dc2626]">{sealMsg}</p>}

            {vaultHash && (
              <div className="border-t border-[#e5e8eb] pt-3 space-y-1">
                <div className="t-tag text-[#6b7684] uppercase">
                  {ko ? '증거 고유 해시 (SHA-256)' : 'Evidence Fingerprint (SHA-256)'}
                </div>
                <div translate="no" className="notranslate font-mono t-tag text-[#191f28] break-all p-2 rounded-md border border-[#e5e8eb] bg-[#f8f9fa]">{vaultHash}</div>
                {sealInfo && (
                  <div className="t-sub text-[#191f28] pt-1 space-y-0.5">
                    <div>
                      <span className="text-[#6b7684]">{ko ? '접수번호' : 'Ticket'} </span>
                      <span translate="no" className="notranslate font-mono font-bold">{sealInfo.ticket || '—'}</span>
                      <span className="text-[#6b7684]"> · </span>
                      {countryOf(sealInfo.country).flag} {ko ? countryOf(sealInfo.country).ko : countryOf(sealInfo.country).en}
                      <span className="text-[#6b7684]"> · </span>
                      {sealInfo.size.toLocaleString('en-US')} bytes
                      {sealInfo.at && <span className="text-[#6b7684]"> · {sealInfo.at}</span>}
                      {sealInfo.paid && (
                        <span className="text-[#6b7684]"> · {ko ? `한도 초과분 ${FACT_PRICE_PI.seal} π` : `${FACT_PRICE_PI.seal} π extra seal`}</span>
                      )}
                    </div>
                    <div className="text-[#4e5968]">
                      ✓ {ko
                        ? '서버 원장에 지문이 기록되었습니다. 같은 원문이면 언제든 같은 해시가 나오고, 한 글자만 바뀌어도 전혀 다른 값이 됩니다.'
                        : 'The fingerprint is recorded on the server ledger. The same text always produces this hash; a single changed character yields a different one.'}
                    </div>
                  </div>
                )}
                {!sealInfo && (
                  <div className="t-sub text-[#6b7684] pt-1">
                    {ko ? '원장 접수 결과를 확인하는 중입니다…' : 'Checking the ledger record…'}
                  </div>
                )}
              </div>
            )}
          </div>
          </div>
        )}
        <HackathonNote ko={ko} className="mt-4" />
        <LegalLinks className="mt-1 mb-2" />
        <PaywallHost lang={passLangOf(ko)} />
        <PassSheet open={passOpen} onClose={() => setPassOpen(false)} lang={passLangOf(ko)} app="factfilter" />
      </main>

      {/* Footer — Kedheon 규격 */}
      <AppDock active="FACTFILTER" />

      {/* 전 세계 238개국 검색 패널 */}
      <CountryPicker
        open={picker === 'VIEW'}
        title={ko ? '조회할 국가 선택' : 'Select a country to view'}
        desc={ko ? `전 세계 ${COUNTRIES.length}개국 원장을 검색해 바로 엽니다.` : `Search any of the ${COUNTRIES.length} country ledgers.`}
        current={viewCountry}
        ko={ko}
        onClose={() => setPicker(null)}
        onSelect={code => setViewCountry(code)}
      />
      <CountryPicker
        open={picker === 'REPORT'}
        title={ko ? '제보 대상 국가 선택' : 'Select the country to report'}
        desc={ko ? '제보는 선택한 국가의 원장에 태깅되어 등재됩니다.' : 'Your report is tagged to the selected country.'}
        current={reportCountry}
        ko={ko}
        onClose={() => setPicker(null)}
        onSelect={code => setReportCountry(code)}
      />
    </div>
  );
}
