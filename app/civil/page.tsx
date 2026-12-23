'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { COUNTRIES, COUNTRY_MAP, GLOBAL_COUNTRY } from './countries';
import type { Country } from './countries';
import PiBadge from '../components/PiBadge';
import PiPayButton from '../components/PiPayButton';
import { usePi } from '../components/PiProvider';
import PiReadOnlyBanner from '../components/PiReadOnlyBanner';
import AppDock from '../components/AppDock';
import LegalLinks from '../components/LegalLinks';
import { BeomValueNote, BeomRules } from '../components/BeomPoints';
import AppHeader from '../components/AppHeader';
import AppIdentity from '../components/AppIdentity';
import SectionHead from '../components/SectionHead';
import SoonBadge from '../components/SoonBadge';
import { appHref } from '../lib/appHref';

/**
 * CIVIL — KYC 실명 1인 1표 거버넌스 DApp (전 세계 238개국 지원)
 *
 * 2026-12-14 전면 개편 — 케데헌 기준 1호(무박스 편집 레이아웃)에 맞춘다.
 *  1) 비로그인 모순 제거: 로그인 전에는 포인트·KYC 인증 배지를 그리지 않는다.
 *     - 예전에는 Pi 로그인 전에도 `847 BEOM`과 `KYC 인증 확인`이 떠서, 이미 인증된 사람처럼 보였다.
 *     - 이제는 "π 로그인 후 1인 1표 투표권이 열립니다"라는 읽기 전용 안내만 남긴다.
 *     - BEOM은 /api/beom 서버 원장의 실제 합계만, 로그인한 뒤에만 보여 준다(가짜 +1·+5 없음).
 *  2) 첫 화면 3단계 지도는 2026-12-14 밤 주군 지시대로 `01 현안·선거 투표 → 02 시민 제보·공론화 → 03 공식 구제(선택)`.
 *     "구제는 옵션이고 주요 기능은 투표와 제보야. 부정선거는 이제 없어지는거야. KYC로" — 투표·제보가 주, 구제는 옵션.
 *  3) 둥근 카드·두꺼운 테두리·빨간 버튼을 걷어내고 여백 + 1px 머리카락 선 + 먹색/쿨그레이 위계로 통일.
 *     빨강은 경고에만 남긴다(`.kd-ed`, `.kd-ed-flat`).
 *  4) 안건에 집계 기준 시각과 마감일을 함께 적고, 공유 링크를 civil.kedheon.com/?vote=… 로 바로잡는다.
 *  5) 집단소송 같은 과장 대신 실제 절차(집단분쟁조정·공정위 신고)를 안내한다.
 *  6) 쇼핑몰 파이 결제 서명 10곳은 기본 접힘 한 줄 토글로 내려 한 화면을 차지하지 않게 한다.
 *
 * 2026-12-15 정직성·UI 5건 보완 — 서버 원장이 없는데 집계처럼 보이던 것을 걷어냈다.
 *  1) 참여자 수·찬반율 제거: AGENDAS·defaultAgendas 의 yes/no/baseVoters 와 쇼핑몰 signers 를 데이터에서 삭제.
 *     안건 카드는 `시범 안건 · 로컬 테스트 · 서버 실집계 준비 중`만 말하고, 숫자는 서버 원장 연동 뒤에 붙인다.
 *  2) 단정 표현 교정: `부정 없는`·`공인 투표 링크`·`표는 KYC 실명으로만 셉니다` →
 *     `π KYC 1인 1표 지향 · 시범 투표`, `투표 공유 링크`, `Pi 인증 완료 시 1인 1표로 기록됩니다 (서버 원장 연동 중)`.
 *  3) 238개국 표기: 첫 화면 요약을 `238개국 지원 (현재 주요국 시범 운영 · 빈 방은 첫 제안 가능)`으로.
 *  4) 링크 공유 일관성: `링크 복사`의 🔒 를 없애고 로그인 없이 복사되게 했다(자물쇠는 투표·제안에만).
 *  5) 하단 겹침: 페이지 pb 를 13rem 으로 늘리고, 공유 블록에 data-beom-clear 를 달아
 *     범 도우미 런처가 그 영역을 덮으면 스스로 비켜나게 했다(BeomGuideBot 참조).
 *  6) 해커톤 구분: 푸터에 “해커톤 제출 본체는 Kedheon · FactFilter · Hangang 3개 앱, Civil 은 연계 확장 앱” 명시.
 *
 * 지킨 것
 *  · 주군 정의 "사람의 피해와 의지, AI의 지능이 모여 주권을 찾아오는 곳" 문구.
 *  · 대표 얼굴 civil-hero.webp(암행어사 범) — 41c7ea1에서 배포한 그림 그대로.
 *  · ISO 3166-1 238개국 투표방, 자동 기본 의제(빈 화면 방지), 시민 안건 제안, 시민 검증 풀.
 */

interface Agenda {
  id: string;
  country: string; // 'GLOBAL' 또는 ISO 3166-1 alpha-2
  tag: string;
  tagEn: string;
  title: string;
  titleEn: string;
  /**
   * 집계 숫자(yes·no·baseVoters)는 2026-12-15 전면 삭제.
   *  · 서버 원장이 없는데 참여자 수·찬성률을 그리면 실시간 집계처럼 읽힌다.
   *  · 화면은 `시범 안건 · 로컬 테스트` / `서버 실집계 준비 중`만 말하고, 숫자는 원장 연동 뒤에 붙인다.
   */
  /** 마감 예정 시각(epoch ms). 없으면 마감일 없는 상시 안건이다 — D-day 를 지어내지 않는다. */
  closesAt?: number;
  proposed?: boolean;
}

interface Mall { name: string; nameEn: string; tag: string; tagEn: string; }

/** 상단 빠른 필터에 노출할 주요국 (나머지 238개국은 전체 검색 드롭다운에서 선택) */
const QUICK_CODES = ['KR', 'US', 'JP', 'CN', 'IN', 'BR', 'DE', 'GB', 'FR', 'ID', 'NG', 'MX', 'TR', 'PH', 'VN'];

/** 공유 링크의 표준 주소 — 옛 `kedheon.com/civil?vote=` 대신 서브도메인 루트를 쓴다. */
const SITE_URL = 'https://civil.kedheon.com';

/** 이 기기 기록(localStorage) 키 — 투표·서명은 서버 원장 전까지 여기에만 남는다. */
const LOCAL_VOTES_KEY = 'civil.local.votes.v1';
const LOCAL_SIGNS_KEY = 'civil.local.signs.v1';

/** 저장소 쓰기 — 막힌 브라우저(사생활 모드 등)에서도 화면이 멈추지 않게 감싼다. */
const saveLocal = (key: string, value: unknown) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* 저장 실패는 화면 동작을 막지 않는다 */
  }
};

/** 마감일 표기용 — ISO 문자열을 그대로 epoch 로 (서버·클라이언트가 같은 값을 본다) */
const DEADLINE = (iso: string) => Date.parse(iso);

const AGENDAS: Agenda[] = [
  // ── 생활 주권 (사람의 피해와 의지, AI의 지능이 모여 주권을 찾아오는 곳) ──
  {
    id: 'global-ai-consumer-shield', country: 'GLOBAL', tag: 'AI 주권', tagEn: 'AI Sovereignty',
    title: '기업의 자동응답(ARS·봇) 방벽에 맞선 소비자 AI 대리 민원·청구권 보장',
    titleEn: "Protecting consumers' right to use AI agents against corporate ARS & chatbot walls"
  },
  // ── 글로벌 ──
  {
    id: 'global-kyc-vote', country: 'GLOBAL', tag: '선거 공정성', tagEn: 'Election Integrity',
    title: '부정선거·개표 조작을 없애는 π KYC 실명 1인 1표 투표 의무화',
    titleEn: 'Mandatory on-chain KYC voting to prevent election fraud and vote-count manipulation'
  },
  {
    id: 'global-pi-fund', country: 'GLOBAL', tag: '생태계 기금', tagEn: 'Ecosystem Fund',
    title: '1조 파이(Pi) 생태계 기금 운용 — 1인 1표 온체인 감사',
    titleEn: '1T Pi ecosystem fund governance — one person, one vote on-chain audit'
  },
  {
    id: 'global-public-budget', country: 'GLOBAL', tag: '예산 투명성', tagEn: 'Budget Transparency',
    title: '모든 국가의 공공예산·조달 계약 실시간 온체인 공개 표준 제정',
    titleEn: 'Global standard for real-time on-chain disclosure of public budgets and procurement'
  },
  // ── 대한민국 · 선거 공정성 (투표가 주 기능) ──
  {
    id: 'kr-vote-kyc', country: 'KR', tag: '선거 공정성', tagEn: 'Election Integrity',
    title: '지방·총선 전자투표·개표 결과 실명 KYC 검증 및 개표 해시 실시간 공개 의무화',
    titleEn: 'Mandatory KYC identity verification and real-time hash disclosure of local and general election counts',
    closesAt: DEADLINE('2027-04-15T23:59:00+09:00')
  },
  // ── 대한민국 · 생활 주권 (소비자) ──
  {
    id: 'kr-ars-darkpattern', country: 'KR', tag: '소비자 주권', tagEn: 'Consumer Rights',
    title: '기업·관공서 ARS·AI 챗봇 해지·상담 방해 금지 및 인간 상담원 연결 의무화',
    titleEn: 'Ban on ARS & AI chatbot cancellation barriers — mandatory human agent connection',
    closesAt: DEADLINE('2027-03-31T23:59:00+09:00')
  },
  {
    id: 'kr-hidden-refund', country: 'KR', tag: '숨은 권리 찾기', tagEn: 'Unclaimed Rights',
    title: '약관·메뉴 뒤에 숨긴 실효 보험 환급금 및 미청구 권리 자동 고지 의무화',
    titleEn: 'Mandatory auto-notification of hidden insurance refunds and unclaimed consumer rights',
    closesAt: DEADLINE('2027-03-31T23:59:00+09:00')
  },
  // ── 대한민국 · 생활 안전 ──
  {
    id: 'kr-housing-deposit', country: 'KR', tag: '주거 안전', tagEn: 'Housing Safety',
    title: '전세보증금 반환 지연·전세 사기 피해자 우선 구제 및 보증 반환 절차 간소화',
    titleEn: 'Priority relief for victims of delayed or fraudulent rental deposits',
    closesAt: DEADLINE('2027-02-28T23:59:00+09:00')
  },
  {
    id: 'kr-food-recall', country: 'KR', tag: '생활 안전', tagEn: 'Everyday Safety',
    title: '식품·의약품 회수 정보 실시간 알림 및 안전 위반 업체 실명 공개',
    titleEn: 'Real-time recall alerts for food and medicine, with named disclosure of violations',
    closesAt: DEADLINE('2027-02-28T23:59:00+09:00')
  },
  {
    id: 'kr-wage-theft', country: 'KR', tag: '노동 권리', tagEn: 'Labour Rights',
    title: '임금체불 사업주 명단 공개 및 간이대지급금 신청 자동 안내',
    titleEn: 'Public naming of wage-delinquent employers and automatic notice of unpaid-wage relief',
    closesAt: DEADLINE('2027-03-31T23:59:00+09:00')
  },
  {
    id: 'kr-child-zone', country: 'KR', tag: '교통 안전', tagEn: 'Road Safety',
    title: '어린이 보호구역 신호·속도 제한 강화와 보행자 우선 신호 확대',
    titleEn: 'Stronger speed and signal rules in school zones with more pedestrian-priority signals',
    closesAt: DEADLINE('2027-04-30T23:59:00+09:00')
  },
  // ── 대한민국 · 예산·에너지 ──
  {
    id: 'kr-tax-hunter', country: 'KR', tag: 'Tax Hunter', tagEn: 'Tax Hunter',
    title: '세금 낭비 감시: 지자체 불요불급 전시성 공공 예산 100% 삭감 청원',
    titleEn: 'Tax Hunter: petition to cut 100% of wasteful exhibition-style local government budgets'
  },
  {
    id: 'kr-solar-power', country: 'KR', tag: '소상공인·에너지', tagEn: 'SME & Energy',
    title: '소상공인 전기료 부담 경감 및 공장·창고 지붕 태양광 규제 완화',
    titleEn: 'Relief on SME electricity bills and deregulation of rooftop solar on factories and warehouses'
  },
  // ── 미국 ──
  {
    id: 'us-onchain-audit', country: 'US', tag: '선거 검증', tagEn: 'Election Audit',
    title: '연방 선거 전자투표 온체인 검증 의무화',
    titleEn: 'Mandatory on-chain verification of federal electronic ballots'
  },
  {
    id: 'us-budget-open', country: 'US', tag: '예산 투명성', tagEn: 'Budget Transparency',
    title: '연방 예산 집행 실시간 공개 및 시민 감사 의무화',
    titleEn: 'Real-time public disclosure of federal spending with citizen audit rights'
  },
  // ── 일본 ──
  {
    id: 'jp-web3-tax', country: 'JP', tag: 'Web3 세제', tagEn: 'Web3 Tax',
    title: 'Web3 자산 양도차익 과세 체계 개편 및 스테이블코인 실명 결제 허용',
    titleEn: 'Reform of Web3 capital gains taxation and real-name stablecoin payments'
  },
  {
    id: 'jp-subsidy-ledger', country: 'JP', tag: '보조금 감사', tagEn: 'Subsidy Audit',
    title: '지방자치단체 보조금 집행 내역 온체인 공개',
    titleEn: 'On-chain disclosure of municipal subsidy spending'
  },
  // ── 베트남 ──
  {
    id: 'vn-budget-audit', country: 'VN', tag: '지방예산', tagEn: 'Local Budget',
    title: '지방 공공예산 시민 실시간 감사 공개',
    titleEn: 'Real-time citizen audit of local public budgets'
  },
  {
    id: 'vn-pi-fee', country: 'VN', tag: '디지털 행정', tagEn: 'Digital Admin',
    title: '디지털 행정 수수료 파이(Pi) 결제 도입',
    titleEn: 'Adoption of Pi payments for digital government service fees'
  },
  // ── 중국 ──
  {
    id: 'cn-local-budget', country: 'CN', tag: '지방예산', tagEn: 'Local Budget',
    title: '지방 공공사업 예산 집행 내역 실시간 온체인 공개',
    titleEn: 'Real-time on-chain disclosure of local public works spending'
  },
  // ── 인도 ──
  {
    id: 'in-evm-hash', country: 'IN', tag: '선거 검증', tagEn: 'Election Audit',
    title: '전자투표기(EVM) 결과 해시 공개 및 개표 독립 검증 의무화',
    titleEn: 'Public hashing of EVM results with mandatory independent count verification'
  },
  // ── 브라질 ──
  {
    id: 'br-procurement', country: 'BR', tag: '공공조달', tagEn: 'Procurement',
    title: '연방 공공입찰 결과 온체인 공개 및 시민 감사권 도입',
    titleEn: 'On-chain disclosure of federal tender results with citizen audit rights'
  },
  // ── 독일 ──
  {
    id: 'de-budget-ledger', country: 'DE', tag: '예산 투명성', tagEn: 'Budget Transparency',
    title: '연방·주 정부 예산 집행 온체인 공개 및 시민 감사 의무화',
    titleEn: 'On-chain disclosure of federal and state budget spending with citizen audit'
  },
  // ── 영국 ──
  {
    id: 'gb-vote-record', country: 'GB', tag: '의회 투명성', tagEn: 'Parliamentary Record',
    title: '의회 표결 기록·선거 지출 실시간 온체인 공개',
    titleEn: 'Real-time on-chain publication of parliamentary votes and election spending'
  },
  // ── 프랑스 ──
  {
    id: 'fr-budget-audit', country: 'FR', tag: '예산 투명성', tagEn: 'Budget Transparency',
    title: '국가 예산 집행 온체인 공개 및 공공정책 시민 검증',
    titleEn: 'On-chain disclosure of state spending with citizen policy verification'
  },
  // ── 인도네시아 ──
  {
    id: 'id-infra-budget', country: 'ID', tag: '지방예산', tagEn: 'Local Budget',
    title: '지방 인프라 예산 집행 온체인 공개 및 시민 감사',
    titleEn: 'On-chain disclosure of local infrastructure budgets with citizen audit'
  },
  // ── 나이지리아 ──
  {
    id: 'ng-budget-open', country: 'NG', tag: '예산 투명성', tagEn: 'Budget Transparency',
    title: '연방·주 예산 집행 실시간 공개 및 유권자 검증',
    titleEn: 'Real-time disclosure of federal and state spending with voter verification'
  },
  // ── 멕시코 ──
  {
    id: 'mx-procurement', country: 'MX', tag: '공공조달', tagEn: 'Procurement',
    title: '연방 공공조달 계약 온체인 투명성 및 시민 감사',
    titleEn: 'On-chain transparency of federal procurement contracts with citizen audit'
  },
  // ── 튀르키예 ──
  {
    id: 'tr-count-verify', country: 'TR', tag: '선거 검증', tagEn: 'Election Audit',
    title: '지방선거 개표 결과 온체인 검증 도입',
    titleEn: 'On-chain verification of local election vote counts'
  },
  // ── 필리핀 ──
  {
    id: 'ph-budget-audit', country: 'PH', tag: '예산 투명성', tagEn: 'Budget Transparency',
    title: '국가 예산 온체인 공개 및 공공사업 시민 감사',
    titleEn: 'On-chain national budget disclosure with citizen project audit'
  }
];

const MALLS: Mall[] = [
  { name: '쿠팡', nameEn: 'Coupang', tag: '한국 1위', tagEn: 'Korea #1' },
  { name: '아마존', nameEn: 'Amazon', tag: '글로벌 1위', tagEn: 'Global #1' },
  { name: '알리익스프레스', nameEn: 'AliExpress', tag: '해외직구', tagEn: 'Cross-border' },
  { name: '이베이', nameEn: 'eBay', tag: '글로벌 P2P', tagEn: 'Global P2P' },
  { name: '월마트', nameEn: 'Walmart', tag: '미국 리테일', tagEn: 'US Retail' },
  { name: '쇼피', nameEn: 'Shopee', tag: '동남아 1위', tagEn: 'SEA #1' },
  { name: '테무', nameEn: 'Temu', tag: '글로벌 커머스', tagEn: 'Global Commerce' },
  { name: '메르카도리브레', nameEn: 'MercadoLibre', tag: '남미 1위', tagEn: 'LATAM #1' },
  { name: '라쿠텐', nameEn: 'Rakuten', tag: '일본 1위', tagEn: 'Japan #1' },
  { name: '파이체인몰', nameEn: 'PiChainMall', tag: 'Web3 생태계', tagEn: 'Web3 Ecosystem' }
];

/** 국가 코드(또는 GLOBAL)를 국가 정보로 변환 */
const countryOf = (code: string): Country =>
  code === 'GLOBAL' ? GLOBAL_COUNTRY : COUNTRY_MAP[code] || { code, flag: '🏳️', ko: code, en: code };

const nameOf = (code: string, ko: boolean) => {
  const c = countryOf(code);
  return ko ? c.ko : c.en;
};

/**
 * 특정 국가에 전용 안건이 없을 때 자동 생성되는 기본 의제 3건 (200여 개국 빈 화면 방지)
 *  · 2026-12-15: 국가별로 지어내던 찬반율·참여자 수를 걷어냈다. 남는 것은 의제 문장뿐이고,
 *    카드는 `시범 의제 · 첫 제안 가능`으로 정직하게 표시된다.
 */
const defaultAgendas = (cc: string): Agenda[] => {
  const c = countryOf(cc);
  const mk = (i: number, tag: string, tagEn: string, title: string, titleEn: string): Agenda => ({
    id: `auto-${cc}-${i}`,
    country: cc,
    tag,
    tagEn,
    title,
    titleEn
  });
  return [
    mk(1, '예산 투명성', 'Budget Transparency',
      `${c.ko} 공공예산·조달 실시간 온체인 공개 및 시민 감사권 도입`,
      `${c.en}: real-time on-chain disclosure of public budgets and procurement with citizen audit rights`),
    mk(2, '선거 검증', 'Election Integrity',
      `${c.ko} 전자투표 개표 결과 온체인 검증 의무화`,
      `${c.en}: mandatory on-chain verification of electronic vote counts`),
    mk(3, '디지털 행정', 'Digital Public Service',
      `${c.ko} 공공 행정 수수료의 디지털 자산 결제 도입`,
      `${c.en}: adopt digital-asset payments for public administration fees`)
  ];
};

const pad2 = (n: number) => String(n).padStart(2, '0');
const fmtDay = (ts: number) => {
  const d = new Date(ts);
  return `${d.getFullYear()}.${pad2(d.getMonth() + 1)}.${pad2(d.getDate())}`;
};

/** 검색 가능한 전 세계 국가 선택 패널 (시트 — 지면과 같은 먹색·머리카락 선) */
const CountryPicker = ({
  open, title, desc, current, ko, allowGlobal, onClose, onSelect
}: {
  open: boolean;
  title: string;
  desc: string;
  current: string;
  ko: boolean;
  allowGlobal?: boolean;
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

  const row = (code: string, label: string, flag: string, active: boolean) => (
    <button
      key={code}
      onClick={() => { onSelect(code); onClose(); }}
      aria-pressed={active}
      className={`w-full min-h-[44px] flex items-center gap-2 px-2 py-2 border-b border-[#f2f4f6] text-left t-btn transition-colors ${
        active ? 'text-[#191f28] font-semibold' : 'text-[#4e5968] hover:text-[#191f28]'
      }`}
    >
      <span aria-hidden className="text-[length:calc(16px*var(--pi-scale))]">{flag}</span>
      <span className="truncate flex-1">{label}</span>
      <span className="t-tag font-mono text-[#6b7684]">{code === 'GLOBAL' ? '' : code}</span>
      {active && <span aria-hidden className="t-tag text-[#191f28]">✓</span>}
    </button>
  );

  return (
    <div className="fixed inset-0 z-[2000] bg-black/40 flex items-end md:items-center justify-center p-0 md:p-4">
      <div className="bg-white w-full max-w-lg max-h-[85vh] md:rounded-xl border border-[#e5e8eb] flex flex-col overflow-hidden shadow-xl">
        <div className="px-3 pt-3 pb-2 border-b border-[#e5e8eb] text-left">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="t-card text-[#191f28]">{title}</h2>
              <p className="t-tag text-[#6b7684] mt-0.5 leading-[1.5]">{desc}</p>
            </div>
            <button
              onClick={onClose}
              aria-label={ko ? '닫기' : 'Close'}
              className="shrink-0 w-9 h-9 flex items-center justify-center text-[#4e5968] hover:text-[#191f28] t-btn"
            >
              ✕
            </button>
          </div>
          <input
            autoFocus
            value={q}
            onChange={e => setQ(e.target.value)}
            aria-label={ko ? '국가 검색' : 'Search country'}
            placeholder={ko ? '국가명 또는 ISO 코드 검색 (예: 독일, Germany, DE)' : 'Search country or ISO code (e.g. Germany, DE)'}
            className="mt-2 w-full bg-white border border-[#d1d6db] rounded-md t-body text-[#191f28] placeholder-[#6b7684] outline-none transition-colors focus:border-[#191f28] px-3 py-2.5"
          />
        </div>

        <div className="flex-1 overflow-y-auto px-2 py-1">
          {allowGlobal && row('GLOBAL', ko ? '글로벌 (전 세계 공통)' : 'Global (worldwide)', '🌍', current === 'GLOBAL')}
          {list.length === 0 && (
            <p className="text-[#4e5968] t-sub text-center py-6">
              {ko ? '검색 결과가 없습니다.' : 'No country found.'}
            </p>
          )}
          {list.map(c => row(c.code, ko ? c.ko : c.en, c.flag, current === c.code))}
        </div>
        <div className="px-3 py-2 border-t border-[#e5e8eb] text-[#6b7684] t-tag text-center">
          {ko ? `ISO 3166-1 기준 ${COUNTRIES.length}개국` : `${COUNTRIES.length} countries · ISO 3166-1`}
        </div>
      </div>
    </div>
  );
};

export default function CivilPage() {
  const { requireAuth, authenticated, username, accessToken, openAuthSheet, setGateLang } = usePi();
  const [lang, setLang] = useState<'KO' | 'EN'>('KO');
  const [myCountry, setMyCountry] = useState('KR');
  const [viewCountry, setViewCountry] = useState('GLOBAL');
  /**
   * 로컬 기록 — 화면이 `이 기기에 기록됩니다`라고 말하므로 실제로 이 기기에 남긴다(2026-12-15).
   *  · 처음엔 빈 값으로 그려 서버 HTML 과 어겋나지 않게 하고(하이드레이션 안전), 마운트 직후 아래 effect 에서 읽어온다.
   *  · 저장은 vote·서명을 남기는 순간 바로 한다.
   */
  const [voted, setVoted] = useState<Record<string, 'YES' | 'NO'>>({});
  const [demanded, setDemanded] = useState<Record<string, boolean>>({});
  const [linkAgenda, setLinkAgenda] = useState('global-kyc-vote');
  const [copied, setCopied] = useState(false);

  /** 🐾 BEOM — 서버 원장(/api/beom)의 합계만. 로그인 전에는 아예 그리지 않는다. */
  const [beomTotal, setBeomTotal] = useState<number | null>(null);

  /** 집계 기준 시각 — 서버 HTML 과 어긋나지 않도록 마운트 뒤에 한 번만 잡는다. */
  const [now, setNow] = useState<number | null>(null);

  // 시민 제안 안건 (국가 코드별)
  const [proposals, setProposals] = useState<Record<string, Agenda[]>>({});
  const [showPropose, setShowPropose] = useState(false);
  const [propKo, setPropKo] = useState('');
  const [propEn, setPropEn] = useState('');

  // 국가 선택 패널
  const [picker, setPicker] = useState<'MY' | 'VIEW' | null>(null);

  // 언어 선택에 맞춰 실제 문서 언어를 알려 브라우저 자동번역 오작동을 막는다.
  useEffect(() => {
    document.documentElement.lang = lang === 'KO' ? 'ko' : 'en';
  }, [lang]);

  // 해외 방문자는 영어로 시작 (한국어 브라우저는 한국어 유지)
  useEffect(() => {
    const nav = typeof navigator !== 'undefined' ? (navigator.language || '').toLowerCase() : 'ko';
    if (!nav.startsWith('ko')) setLang('EN');
  }, []);

  const ko = lang === 'KO';

  useEffect(() => {
    setNow(Date.now());
  }, []);

  // 이 기기에 남긴 투표·서명을 되살린다 (localNote 가 말하는 `이 기기 기록`의 구현).
  useEffect(() => {
    try {
      const rawVotes = window.localStorage.getItem(LOCAL_VOTES_KEY);
      if (rawVotes) {
        const parsed = JSON.parse(rawVotes) as Record<string, 'YES' | 'NO'>;
        if (parsed && typeof parsed === 'object') setVoted(parsed);
      }
      const rawSigns = window.localStorage.getItem(LOCAL_SIGNS_KEY);
      if (rawSigns) {
        const parsed = JSON.parse(rawSigns) as Record<string, boolean>;
        if (parsed && typeof parsed === 'object') setDemanded(parsed);
      }
    } catch {
      /* 저장소가 막힌 브라우저는 빈 상태로 둔다 */
    }
  }, []);

  // `/api/beom` — 로그인한 사람의 실제 BEOM 합계. 미로그인·실패 시 표시하지 않는다.
  useEffect(() => {
    if (!accessToken) {
      setBeomTotal(null);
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

  /**
   * `?vote=<안건 id>` — 공유 링크로 들어온 시민이 그 안건의 투표방을 바로 보게 한다.
   *  · 공유 주소는 civil.kedheon.com/?vote=… 이고, 미들웨어가 /civil 로 리라이트하며 쿼리를 보존한다.
   */
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('vote');
    if (!id) return;
    const found = AGENDAS.find(a => a.id === id);
    if (found) {
      setViewCountry(found.country);
      setLinkAgenda(found.id);
      // 공유 링크로 들어온 시민이 그 안건을 바로 보도록 그 카드로 이동한다
      window.setTimeout(() => {
        document.getElementById(`agenda-${found.id}`)?.scrollIntoView({ block: 'start' });
      }, 250);
    }
  }, []);

  // 시민 검증 풀 Pi 결제 — civil 전용 서버 키가 등록돼야 열린다(없으면 '준비 중').
  const [payReady, setPayReady] = useState(false);
  useEffect(() => {
    let alive = true;
    fetch('/api/pi/approve', { cache: 'no-store' })
      .then(r => r.json())
      .then((data: { mode?: string } | null) => {
        if (alive) setPayReady(data?.mode === 'live');
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  // 실행 권한 안내 패널을 현재 언어로
  useEffect(() => {
    setGateLang(ko ? 'KR' : 'EN');
  }, [ko, setGateLang]);

  const T = {
    subtitle: ko ? 'π KYC 1인 1표 지향 · 시범 투표·제보' : 'Toward π KYC one person, one vote — pilot voting and reports',
    philosophy: ko
      ? '사람의 피해와 의지, AI의 지능이 모여 주권을 찾아오는 곳'
      : 'Where human grievances, collective will, and AI intelligence come together to reclaim sovereignty',
    identity: ko
      ? 'π KYC 1인 1표 지향 · 시범 투표와 제보'
      : 'Toward π KYC one person, one vote — pilot voting and reports',
    /**
     * 첫 화면 요약 — `238개국`이 모든 나라에 안건이 있다는 뜻으로 읽히지 않게,
     * 시범 운영 범위와 빈 방(첫 제안 가능)을 한 줄 안에서 함께 밝힌다(2026-12-15).
     */
    summary: ko
      ? `${COUNTRIES.length}개국 지원 (현재 주요국 시범 운영 · 빈 방은 첫 제안 가능)`
      : `${COUNTRIES.length} countries supported (major countries in pilot now · empty rooms take a first proposal)`,
    identityDetail: ko
      ? `목표는 파이 KYC를 마친 시민의 1인 1표입니다. 지금은 시범 단계로, 투표·제안은 이 기기에만 기록되고 서버 원장 연동을 준비 중입니다. 전 세계 ${COUNTRIES.length}개국 투표방 중 주요국을 시범 운영하고 있고, 전용 안건이 없는 나라는 기본 의제 3건이 서서 첫 제안을 받습니다. 부정·불합리·생활 피해는 제보로 올려 1표와 서명으로 모으고, 금전·노동·소비자 피해 구제가 필요할 때만 공식 기관 창구를 안내합니다.`
      : `The goal is one person, one vote for Pi KYC-verified citizens. Today it is a pilot: votes and proposals are kept on this device only while the server ledger is being connected. Among the ${COUNTRIES.length} national rooms, major countries run in pilot, and a country without its own agenda opens with three default agendas and takes the first proposal. Wrongdoing, unfairness and everyday harm are filed as reports and gathered through votes and signatures; official remedy channels appear only when monetary, labour or consumer harm needs them.`,
    more: ko ? '자세히' : 'More',
    /* 범 캐릭터 이름표·한 줄 캡션 — 2026-12-15 범 컨셉 통합 */
    beomName: ko ? '암행어사 범' : 'Secret-Inspector Beom',
    beomCaption: ko
      ? '부정과 생활 피해를 살피는 감찰관 · 곁에 있기 때문에 지킨다'
      : 'An inspector of wrongdoing and everyday harm · guards because it stays beside you',

    roadmapLabel: ko ? '투표와 제보가 주, 구제는 선택 — 이 앱이 작동하는 순서' : 'Voting and reporting first, remedy optional — how this app works',
    steps: [
      {
        no: '01', id: 'civil-agenda', role: ko ? '주요 기능' : 'Main',
        title: ko ? '국가 현안 · 선거 투표' : 'Policy and election votes',
        desc: ko
          ? 'π KYC 1인 1표를 지향하는 시범 투표입니다. 238개국 중 내 투표방을 골라 안건에 1표를 남기고 새 안건을 제안합니다 — 현재는 주요국 시범 운영입니다.'
          : 'A pilot toward π KYC one person, one vote. Pick your room among 238 countries, leave one vote on an agenda and propose a new one — major countries run in pilot now.'
      },
      {
        no: '02', id: 'civil-report', role: ko ? '주요 기능' : 'Main',
        title: ko ? '시민 제보 · 공론화' : 'Citizen reports and public voice',
        desc: ko
          ? '부정·불합리·생활 피해를 제보하고 같은 목소리를 모읍니다. 1표와 서명으로 함께하고 투표 공유 링크로 공론화합니다.'
          : 'Report wrongdoing, unfairness and everyday harm, and gather the same voices with votes and signatures, then a voting share link.'
      },
      {
        no: '03', id: 'civil-remedy', role: ko ? '선택 · 옵션' : 'Optional',
        title: ko ? '공식 구제 창구 안내' : 'Official remedy channels',
        desc: ko
          ? '금전·노동·소비자 피해 구제가 필요한 분만 선택해서 이용합니다. 소비자원 1372 · 공정위 · 금감원 1332 · 노동부 1350 등 공식 기관 안내입니다.'
          : 'Used only when remedy for monetary, labour or consumer harm is needed — KCA 1372, FTC, FSS 1332, MOEL 1350.'
      }
    ],
    guestTitle: ko ? 'π 로그인 후 1인 1표로 참여할 수 있습니다' : 'Sign in with Pi to join with one person, one vote',
    guestBody: ko
      ? '지금은 읽기 전용입니다. 안건 열람과 링크 공유는 로그인 없이도 됩니다.'
      : 'You are in read-only mode. Reading agendas and sharing links works without signing in.',
    signIn: ko ? 'π 로그인' : 'Pi Sign-In',
    myCountry: ko ? '내 투표 국가' : 'My voting country',
    myCountryNote: ko
      ? '선택한 국가의 안건과 글로벌 안건에 1표를 남길 수 있습니다. Pi KYC 인증을 마친 계정만 1표를 남기는 것을 목표로 합니다.'
      : 'You can leave one vote on that country’s agendas and global ones. The goal is one vote per Pi KYC-verified account.',
    change: ko ? '변경' : 'Change',
    allCountries: ko ? `전체 ${COUNTRIES.length}개국` : `All ${COUNTRIES.length} countries`,

    agenda: ko ? '국가 현안 · 선거 투표' : 'Policy and election votes',
    agendaDesc: ko
      ? 'π KYC 1인 1표를 지향하는 시범 투표입니다. 238개국 중 내 투표방에서 내 국가와 글로벌 안건에 1표를 남기고 새 안건을 제안합니다. 현재는 주요국 시범 운영이고 다른 나라 안건은 참관만 됩니다. 남긴 표는 이 기기에 기록되며 서버 원장 연동을 준비 중입니다.'
      : 'A pilot toward π KYC one person, one vote. In your room among 238 countries, leave one vote on your country’s and global agendas and propose a new one. Major countries run in pilot now and other countries’ agendas are view only. A vote is kept on this device while the server ledger is being connected.',
    roomCount: ko ? '개 안건' : ' agendas',
    roomChange: ko ? '국가 변경' : 'Change country',
    propose: ko ? '안건 제안' : 'Propose agenda',
    proposeDesc: ko
      ? '내 피해·권리 요구를 직접 올리면 이 투표방에 바로 등록됩니다. 사실관계를 한 줄로 적어 주세요.'
      : 'Submit your own grievance or rights demand and it appears in this room right away.',
    propKoLabel: ko ? '안건 제목 (한국어)' : 'Agenda title (Korean, optional)',
    propEnLabel: ko ? '안건 제목 (English)' : 'Agenda title (English)',
    propKoPlaceholder: ko ? '예: 지방선거 개표 결과 온체인 검증 의무화' : 'e.g. 지방선거 개표 결과 온체인 검증 의무화',
    propEnPlaceholder: 'e.g. Mandatory on-chain verification of vote counts',
    propSubmit: ko ? '안건 등록' : 'File agenda',
    propCancel: ko ? '취소' : 'Cancel',
    noAgenda: ko ? '아직 등록된 안건이 없습니다. 첫 안건을 제안해 보세요.' : 'No agenda yet. File the first one.',
    voteYes: ko ? '찬성' : 'Vote YES',
    voteNo: ko ? '반대' : 'Vote NO',
    votedYes: ko ? '찬성 1표를 남겼습니다 (이 기기 기록)' : 'You voted YES (kept on this device)',
    votedNo: ko ? '반대 1표를 남겼습니다 (이 기기 기록)' : 'You voted NO (kept on this device)',
    voteNeedsLogin: ko ? 'π 로그인 후 1표' : 'Sign in to vote',
    locked: ko ? '내 국가 안건이 아니어서 참관만 가능합니다' : 'Not your country’s agenda — view only',
    /**
     * 안건 카드의 집계 표기 — 2026-12-15부터 참여자 수·찬성률 숫자를 그리지 않는다.
     *  · 서버 원장이 없으니 `시범`과 `준비 중`만 말한다. 원장이 붙는 날 이 두 문장을 숫자로 바꾼다.
     */
    pilotTag: ko ? '시범 안건 · 로컬 테스트' : 'Pilot agenda · local test',
    tallyPending: ko ? '서버 실집계 준비 중' : 'Live tally pending',
    pilotDefault: ko ? '시범 의제 · 첫 제안 가능' : 'Pilot agenda · first proposal open',
    ends: ko ? '마감 예정' : 'Planned close',
    noDeadline: ko ? '마감 없음 · 상시' : 'No deadline · open',
    closed: ko ? '마감됨' : 'Closed',
    localNote: ko
      ? '투표·제안은 지금은 이 기기에 기록됩니다(서버 원장 연동 준비 중). 기기를 바꾸거나 저장소를 지우면 사라집니다.'
      : 'Votes and proposals are kept on this device for now (server ledger pending). They disappear if you change device or clear storage.',
    lockMine: ko ? '내 투표 국가' : 'My voting country',
    otherOnly: ko ? '다른 나라 안건은 참관만 가능합니다.' : 'other countries are view only.',

    poolTitle: ko ? '시민 검증 풀' : 'Citizen verification pool',
    poolDesc: ko
      ? '후원한 파이는 238개국 안건의 KYC 검증·감사에만 쓰입니다. 지출 내역은 매달 정산 페이지에 공개합니다.'
      : 'Support funds KYC verification and audits across 238 countries. Spending is published each month on the settlement page.',
    poolSoon: ko ? '1 Pi 후원 · 준비 중' : 'Support with 1 Pi · coming soon',
    poolNote: ko
      ? 'Civil 전용 Pi 서버 키가 등록되면 열립니다. 그 전에는 결제가 이루어지지 않습니다.'
      : 'Opens once the Civil Pi server key is registered. No payment is taken before that.',
    settlement: ko ? '월별 정산 내역 보기 →' : 'See monthly settlement →',

    mainTag: ko ? '주요 기능' : 'Main',
    optionalTag: ko ? '선택 · 옵션' : 'Optional',

    reportTitle: ko ? '시민 제보 · 공론화' : 'Citizen reports and public voice',
    reportDesc: ko
      ? '부정·불합리·생활 피해를 제보하고 같은 목소리를 모읍니다. 제보는 안건이 되어 1표와 서명으로 모이고, 투표 공유 링크로 공론화됩니다.'
      : 'Report wrongdoing, unfairness and everyday harm, and gather the same voices. A report becomes an agenda, gathers one vote and signatures, then opens up through a voting share link.',
    reportFlow: [
      {
        title: ko ? '안건으로 제보' : 'File it as an agenda',
        body: ko
          ? '부정·불합리·생활 피해를 한 줄로 적어 내 국가 투표방에 안건으로 올립니다.'
          : 'Write the wrongdoing, unfairness or harm in one line and raise it as an agenda in your country’s room.'
      },
      {
        title: ko ? '같은 목소리 모으기' : 'Gather the same voices',
        body: ko
          ? '같은 피해를 가진 시민이 1표와 서명으로 힘을 보탭니다. Pi 인증을 마친 계정만 1인 1표로 집계하는 것을 목표로 합니다 (서버 원장 연동 중).'
          : 'People with the same harm add their one vote and signature. The goal is one vote per Pi-verified account (server ledger being connected).'
      },
      {
        title: ko ? '투표 공유 링크로 공론화' : 'Open it up with a voting link',
        body: ko
          ? '투표 공유 링크를 공유해 안건을 알립니다. 링크는 로그인 없이도 복사할 수 있고, 집계는 서버 원장 연동 뒤에 붙습니다.'
          : 'Share the voting link to spread the agenda. The link copies without signing in; counting starts once the server ledger is connected.'
      }
    ],
    reportCta: ko ? '안건으로 제보하기' : 'File a report as an agenda',
    signPlaces: ko ? '곳' : ' places',
    signTitle: ko ? '함께 모으는 서명 · 글로벌 쇼핑몰 파이 결제' : 'Sign the same demand · Pi payment at global malls',
    signDesc: ko
      ? '같은 요구를 가진 시민의 서명을 모읍니다. 10대 글로벌 쇼핑몰에 파이 결제 도입을 요구합니다.'
      : 'Collect signatures for the same demand: ask the top 10 global malls to accept Pi.',
    signNote: ko
      ? '서명 수는 서버 원장 연동 뒤에 표시됩니다. 지금 누른 서명은 이 기기에만 기록됩니다.'
      : 'Signature counts appear once the server ledger is connected. A signature made now is kept on this device only.',
    demand: ko ? '+1 서명' : '+1 Sign',
    demanded: ko ? '서명 완료 ✓' : 'Signed ✓',

    remedyTitle: ko ? '공식 구제 창구 안내' : 'Official remedy channels',
    remedyDesc: ko
      ? '선택 사항입니다 — 제보 중 금전·노동·소비자 피해 구제가 필요할 때만 이용하세요. Civil은 피해를 모으고 집계하며, 조정·신고의 당사자는 피해자 본인입니다.'
      : 'Optional — use this only when a report involves monetary, labour or consumer harm that needs official remedy. Civil gathers and counts; the person who files is the victim.',
    remedySteps: [
      {
        title: ko ? '증빙 정리' : 'Gather the evidence',
        body: ko
          ? '계약서·결제내역·대화 기록·피해 사진을 한 폴더에 모읍니다. 상대방 회사명과 일시를 적어 두세요.'
          : 'Keep the contract, payment record, messages and photos in one folder, with the company name and date.'
      },
      {
        title: ko ? '공식 창구에 본인이 접수' : 'File at the official channel yourself',
        body: ko
          ? '아래 기관에 전화 또는 온라인으로 접수하고 접수번호를 받아 두세요. Civil 화면은 접수를 대신하지 않습니다.'
          : 'Call or file online with one of the channels below and keep the case number. Civil does not file on your behalf.'
      },
      {
        title: ko ? '조정·신고 진행' : 'Follow the mediation or report',
        body: ko
          ? '같은 피해자가 여럿이면 집단분쟁조정을 신청할 수 있습니다. 진행 상황은 해당 기관에서 확인합니다.'
          : 'When several people share the harm, they can apply for collective mediation. Track progress with that institution.'
      }
    ],
    channelsTitle: ko ? '피해 유형별 공식 창구' : 'Official channels by type of harm',
    needLabel: ko ? '준비물' : 'Prepare',
    channels: [
      {
        key: 'kca',
        title: ko ? '소비자 피해 상담 · 집단분쟁조정' : 'Consumer harm and collective mediation',
        org: ko ? '한국소비자원' : 'Korea Consumer Agency',
        action: '1372',
        href: 'tel:1372',
        need: ko ? '계약서 · 결제내역 · 광고 캡처' : 'Contract, payment record, ad capture'
      },
      {
        key: 'ftc',
        title: ko ? '불공정거래 · 표시광고 신고' : 'Unfair trade and misleading advertising',
        org: ko ? '공정거래위원회' : 'Korea Fair Trade Commission',
        action: ko ? '온라인 신고' : 'File online',
        href: 'https://www.ftc.go.kr',
        need: ko ? '약관 · 광고·계약 캡처' : 'Terms, ad and contract capture'
      },
      {
        key: 'fss',
        title: ko ? '금융 분쟁 · 불완전판매' : 'Financial disputes and mis-selling',
        org: ko ? '금융감독원' : 'Financial Supervisory Service',
        action: '1332',
        href: 'tel:1332',
        need: ko ? '거래내역 · 상품 설명서' : 'Transaction record, product terms'
      },
      {
        key: 'moel',
        title: ko ? '임금체불 · 노동 상담' : 'Unpaid wages and labour advice',
        org: ko ? '고용노동부' : 'Ministry of Employment and Labour',
        action: '1350',
        href: 'tel:1350',
        need: ko ? '근로계약서 · 급여명세 · 출퇴근 기록' : 'Work contract, payslips, attendance'
      },
      {
        key: 'klac',
        title: ko ? '법률 상담 · 소송 구조' : 'Legal advice and legal aid',
        org: ko ? '대한법률구조공단' : 'Korea Legal Aid Corporation',
        action: '132',
        href: 'tel:132',
        need: ko ? '사실관계 정리 · 증빙 사본' : 'A written timeline and copies of evidence'
      }
    ],
    remedyNote: ko
      ? 'Civil 화면에서는 증빙을 서버에 올리지 않습니다. 이 안내는 창구 연결 정보이며, 실제 접수와 진행은 각 기관에서 본인이 합니다.'
      : 'Civil does not upload your evidence. This is channel information only; filing and follow-up happen with each institution.',

    /**
     * 공유 링크 — 2026-12-15 정직성 보완
     *  · 예전 `공인 투표 링크`는 공인된 투표처럼 읽혔다. 지금은 안건을 여는 `투표 공유 링크`다.
     *  · 로그인 없이 바로 복사되며(guestBody 와 일치), 집계는 서버 원장 연동 뒤에 붙는다.
     */
    linkTitle: ko ? '투표 공유 링크' : 'Voting share link',
    linkDesc: ko
      ? '안건을 골라 링크를 복사해 공유합니다. 로그인 없이 바로 복사되고, 링크로 들어오면 그 안건의 투표방이 열립니다. Pi 인증을 마친 시민의 표를 1인 1표로 집계하는 것이 목표이며 집계는 서버 원장 연동 뒤에 시작됩니다.'
      : 'Pick an agenda, copy its link and share it. Copying needs no sign-in, and the link opens that agenda’s room. The goal is one vote per Pi-verified citizen; counting starts once the server ledger is connected.',
    ballotAgenda: ko ? '공유할 안건' : 'Agenda to share',
    generate: ko ? '링크 복사' : 'Copy link',
    copied: ko ? '투표 공유 링크를 복사했습니다.' : 'Voting share link copied.',
    spreadNote: ko
      ? '링크는 civil.kedheon.com/?vote=안건ID 형식입니다. 지금은 해당 안건의 투표방을 여는 링크이고, 서버 원장 연동 뒤 같은 안건으로 모인 표만 그 안건에 집계됩니다.'
      : 'Links use civil.kedheon.com/?vote=agendaId. For now the link opens that agenda’s room; once the server ledger is connected, votes gathered for the agenda count toward it.',

    pickMyTitle: ko ? '내 투표 국가 선택' : 'Select your voting country',
    pickMyDesc: ko ? '여권·생체인증 KYC 국가와 같은 나라를 고르세요.' : 'Choose the country that issued your verified KYC identity.',
    pickViewTitle: ko ? '국가별 투표방 열기' : 'Open a national voting room',
    pickViewDesc: ko
      ? `전 세계 ${COUNTRIES.length}개국 중 원하는 나라를 검색해 투표방을 엽니다. 현재는 주요국 시범 운영이고, 빈 방은 첫 제안을 받습니다.`
      : `Search any of the ${COUNTRIES.length} countries to open its room. Major countries run in pilot now; an empty room takes the first proposal.`,
    citizen: ko ? '시민 제안' : 'Citizen Proposal',
    hackathonNote: ko
      ? 'Civil은 Pi Next 해커톤 제출 본체 3앱(Kedheon · FactFilter · Hangang)에 이어지는 연계 확장 앱이며, 심사에 제출하지 않아 화면에 ‘준비 중’으로 표시합니다.'
      : 'Civil is a linked extension app that follows the three apps submitted to the Pi Next hackathon — Kedheon, FactFilter and Hangang — and is marked ‘Coming soon’ because it was not submitted for review.',
    skip: ko ? '본문으로 건너뛰기' : 'Skip to content'
  };

  const canVote = (a: Agenda) => a.country === 'GLOBAL' || a.country === myCountry;

  const handleVote = (a: Agenda, choice: 'YES' | 'NO') => {
    if (!requireAuth(choice === 'YES' ? T.voteYes : T.voteNo)) return;
    if (!canVote(a)) {
      return alert(ko
        ? '1인 1표 원칙: 해당 국가 KYC 시민만 투표할 수 있습니다.'
        : 'One person, one vote: only KYC citizens of that country can vote.');
    }
    if (voted[a.id]) return alert(ko ? '이미 투표에 참여하셨습니다 (1인 1표).' : 'You already voted (one person, one vote).');
    setVoted(v => {
      const next = { ...v, [a.id]: choice };
      saveLocal(LOCAL_VOTES_KEY, next);
      return next;
    });
  };

  const handleDemand = (m: Mall) => {
    if (!requireAuth(T.demand)) return;
    if (demanded[m.name]) return alert(ko ? '이미 서명에 참여하셨습니다.' : 'You already signed.');
    setDemanded(d => {
      const next = { ...d, [m.name]: true };
      saveLocal(LOCAL_SIGNS_KEY, next);
      return next;
    });
  };

  const handleCopyLink = async () => {
    // 링크 공유는 로그인 없이도 된다 — guestBody 의 문장과 화면을 일치시킨다(2026-12-15).
    const url = `${SITE_URL}/?vote=${linkAgenda}`;
    try {
      if (navigator.clipboard) await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handlePropose = () => {
    if (!requireAuth(T.propSubmit)) return;
    const titleKo = propKo.trim();
    const titleEn = propEn.trim() || titleKo;
    if (!titleKo && !titleEn) {
      return alert(ko ? '안건 제목을 입력해 주세요.' : 'Please enter an agenda title.');
    }
    const room = viewCountry;
    const newAgenda: Agenda = {
      id: `prop-${room}-${Date.now()}`,
      country: room,
      tag: T.citizen,
      tagEn: 'Citizen Proposal',
      title: titleKo || titleEn,
      titleEn: titleEn,
      closesAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
      proposed: true
    };
    setProposals(p => ({ ...p, [room]: [newAgenda, ...(p[room] || [])] }));
    setLinkAgenda(newAgenda.id);
    setPropKo('');
    setPropEn('');
    setShowPropose(false);
    alert(ko
      ? `[${nameOf(room, true)}] 투표방에 안건이 등록되었습니다.`
      : `Agenda filed in the [${nameOf(room, false)}] room.`);
  };

  /** 02 제보 섹션에서 01 투표방의 제안 폼으로 넘긴다 */
  const handleReportCta = () => {
    if (!requireAuth(T.propose)) return;
    setShowPropose(true);
    window.setTimeout(() => {
      document.getElementById('civil-propose')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  };

  // 선택 국가의 안건: 시민 제안 → 정적 안건 → (없으면) 기본 자동 의제
  const roomAgendas = useMemo<Agenda[]>(() => {
    const staticList = AGENDAS.filter(a => a.country === viewCountry);
    const proposalList = proposals[viewCountry] || [];
    if (viewCountry === 'GLOBAL') return [...proposalList, ...staticList];
    if (staticList.length === 0 && proposalList.length === 0) {
      return [...proposalList, ...defaultAgendas(viewCountry)];
    }
    return [...proposalList, ...staticList];
  }, [viewCountry, proposals]);

  const allLinkableAgendas = useMemo<Agenda[]>(() => {
    const proposed = Object.values(proposals).flat();
    const autoForRoom = roomAgendas.filter(a => a.id.startsWith('auto-'));
    return [...AGENDAS, ...proposed, ...autoForRoom];
  }, [proposals, roomAgendas]);

  // 현재 목록에 없는 안건이 선택돼 있으면 첫 안건으로 되돌린다 (셀렉트 빈칸 방지)
  useEffect(() => {
    if (allLinkableAgendas.length > 0 && !allLinkableAgendas.some(a => a.id === linkAgenda)) {
      setLinkAgenda(allLinkableAgendas[0].id);
    }
  }, [allLinkableAgendas, linkAgenda]);

  const viewInfo = countryOf(viewCountry);
  const myCountryInfo = countryOf(myCountry);
  const lockActive = viewCountry !== 'GLOBAL' && viewCountry !== myCountry;

  const tabs: string[] = ['GLOBAL', ...QUICK_CODES];
  if (viewCountry !== 'GLOBAL' && !QUICK_CODES.includes(viewCountry)) tabs.splice(1, 0, viewCountry);

  const jumpTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  /** 안건 카드 아래 둘째 줄 — 마감 예정일(또는 상시). 집계 숫자·기준 시각은 서버 원장 전까지 붙이지 않는다. */
  const metaLine = (a: Agenda) => {
    if (!a.closesAt) return T.noDeadline;
    if (!now) return `${T.ends} ${fmtDay(a.closesAt)}`;
    const days = Math.ceil((a.closesAt - now) / 86400000);
    return days > 0 ? `${T.ends} ${fmtDay(a.closesAt)} (D-${days})` : T.closed;
  };

  return (
    <div className={`flex flex-col items-center bg-white min-h-dvh text-[#191f28] font-sans w-full kd-dock-space-lg overflow-x-hidden ${ko ? 'break-keep' : ''}`}>
      {/*
       * 하단 고정 요소는 둘 — 앱 독(약 72px)과 그 위 범 도우미 버튼(96px 지점·48px).
       * 예전 pb-9rem(144px)은 마지막 저작권·약관 줄을 버튼 높이까지 끌어올려 겹쳤다.
       * 2026-12-15: 13rem(208px)으로 늘려 마지막 줄까지 여유를 두고, 공유 블록은 data-beom-clear 로 비켜나게 한다.
       */}

      {/* 화면낭독기·키보드 첫 탭 — 본문으로 바로 건너뛰기 */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[3000] focus:bg-[#191f28] focus:text-white focus:px-3 focus:py-2 focus:rounded-lg t-tag"
      >
        {T.skip}
      </a>

      {/* Navigation — 케데헌 규격. 브랜드만 두고 파이 연결·언어는 대표 얼굴 아래 한 줄로 내린다 */}
      <AppHeader
        brand={
          <div className="flex items-center gap-2 md:gap-3 cursor-pointer min-w-0" onClick={() => { window.location.href = appHref('/', ko ? 'ko' : 'en'); }}>
            <img
              src="/civil-icon.png"
              alt=""
              width={44}
              height={44}
              className="shrink-0 w-8 h-8 md:w-11 md:h-11 rounded-lg border border-[#e5e8eb]"
            />
            <div className="text-left leading-tight font-bold min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <p translate="no" className="notranslate t-brand text-[#191f28] italic uppercase">Civil</p>
                {/* 심사 미제출 연계 확장 앱 — 방문자가 들어오자마자 본체 3앱과 구분된다 (2026-12-15) */}
                <SoonBadge lang={ko ? 'ko' : 'en'} />
              </div>
              <span translate="no" className="notranslate block text-[#6b7684] t-tag font-mono uppercase whitespace-nowrap">KYC VOTING</span>
            </div>
          </div>
        }
      />

      <main id="main" className="kd-ed kd-ed-flat w-full max-w-5xl px-4 py-3">

        {/* Hero — 케데헌 기준 1호(무박스 편집): 대표 얼굴(암행어사 범) + 1줄 정체성 */}
        <AppIdentity
          variant="editorial"
          identity={T.identity}
          summary={T.summary}
          detail={T.identityDetail}
          detailLabel={T.more}
          symbol={
            <img
              src="/civil-hero.webp"
              alt="Civil"
              width={512}
              height={512}
              className="w-full h-full object-cover"
            />
          }
          /* 이름표 — 암행어사 복장의 범은 부정과 피해를 살피는 감찰관이다 (2026-12-15 범 컨셉 통합) */
          symbolLabel={T.beomName}
          symbolCaption={T.beomCaption}
        />

        {/* 컨트롤 바 — 파이 연결 · 언어 · (로그인 시) 실제 BEOM */}
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-b border-[#e5e8eb] pb-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0">
            <PiBadge en={!ko} />
            <button
              onClick={() => setLang(l => (l === 'KO' ? 'EN' : 'KO'))}
              aria-label={ko ? '영어로 보기' : 'View in Korean'}
              className="tap-target inline-flex min-h-[28px] items-center t-btn text-[#4e5968] hover:text-[#191f28] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {ko ? '🇺🇸 EN' : '🇰🇷 KO'}
            </button>
            {authenticated && beomTotal !== null && (
              <span
                className="t-btn text-[#4e5968] flex items-center gap-1 whitespace-nowrap shrink-0"
                title={ko ? '서버 원장(/api/beom)의 BEOM 합계' : 'BEOM total from the server ledger'}
              >
                <span aria-hidden>🐾</span> {beomTotal.toLocaleString('en-US')}
                <span translate="no" className="notranslate text-[#6b7684]">BEOM</span>
              </span>
            )}
          </div>
          <button
            onClick={() => { window.location.href = appHref('/', ko ? 'ko' : 'en'); }}
            className="hidden min-[480px]:inline shrink-0 t-btn text-[#6b7684] hover:text-[#191f28] transition-colors whitespace-nowrap"
          >
            {ko ? '케데헌 홈' : 'Kedheon'} →
          </button>
        </div>

        <PiReadOnlyBanner variant="editorial" className="mt-1" />

        {/* BEOM — Civil 은 시범 운영(원장 미연동). 가치 없음 고지와 연동 예정을 함께 밝힌다. */}
        <div className="pt-1">
          <BeomValueNote lang={ko ? 'KR' : 'EN'} />
          <BeomRules lang={ko ? 'KR' : 'EN'} app="civil" className="mt-1" showHomeLink />
        </div>

        {/* 주군 철학 — 사람의 피해와 의지, AI의 지능이 모여 주권을 찾아오는 곳 */}
        <blockquote className="mt-3 border-l-2 border-[#d1d6db] pl-3 py-0.5 text-left">
          <p className="t-body text-[#191f28] leading-[1.6]">
            <span aria-hidden="true">“</span>
            {T.philosophy}
            <span aria-hidden="true">”</span>
          </p>
        </blockquote>

        {/* 3단계 피해 구제 로드맵 — 첫 화면에서 이 앱이 어떤 순서로 작동하는지 보여 준다 */}
        <p className="mt-4 mb-1 t-tag text-[#6b7684] text-left">{T.roadmapLabel}</p>
        <nav aria-label={T.roadmapLabel} className="border-t border-[#e5e8eb]">
          {T.steps.map((s, i) => (
            <button
              key={s.no}
              type="button"
              onClick={() => jumpTo(s.id)}
              className={`w-full min-h-[48px] flex items-start gap-3 py-3 text-left transition-colors hover:bg-[#f8f9fa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#191f28] ${
                i > 0 ? 'border-t border-[#e5e8eb]' : ''
              }`}
            >
              <span
                translate="no"
                aria-hidden="true"
                className="notranslate shrink-0 font-mono font-bold leading-none text-[#191f28] text-[length:calc(18px*var(--pi-scale))] pt-0.5"
              >
                {s.no}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline gap-2">
                  <span className="t-card text-[#191f28]">{s.title}</span>
                  <span className={`shrink-0 whitespace-nowrap t-tag ${i === 2 ? 'text-[#6b7684]' : 'text-[#191f28] font-semibold'}`}>
                    {s.role}
                  </span>
                </span>
                <span className="block t-sub text-[#4e5968] mt-1 leading-[1.6]">{s.desc}</span>
              </span>
            </button>
          ))}
        </nav>

        {/* ══ 01 피해 제보 · 공론화 ═════════════════════════════════ */}
        <SectionHead
          variant="editorial"
          no="01"
          id="civil-agenda"
          title={<>{T.agenda}<span className="ml-1.5 t-tag font-normal text-[#6b7684]">({T.mainTag})</span></>}
          desc={T.agendaDesc}
        />

        {/* 내 투표권 — 로그인 전에는 가짜 포인트·인증 배지를 그리지 않는다 */}
        {authenticated ? (
          <div className="border-b border-[#e5e8eb] py-2.5 text-left">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
              <span className="t-tag text-[#6b7684]">{T.myCountry}</span>
              <button
                onClick={() => setPicker('MY')}
                className="min-w-0 flex items-center gap-1.5 border border-[#d1d6db] rounded-md text-[#191f28] t-btn px-2.5 py-1.5 hover:border-[#191f28] transition-colors"
              >
                <span className="truncate">
                  <span aria-hidden>{myCountryInfo.flag}</span> {ko ? myCountryInfo.ko : myCountryInfo.en} ({myCountryInfo.code})
                </span>
                <span aria-hidden className="shrink-0 t-tag text-[#6b7684]">▾</span>
              </button>
              <span className="t-tag text-[#6b7684]">
                1인 1표{username ? ` · @${username}` : ''}
              </span>
            </div>
            <p className="mt-1 t-tag text-[#6b7684] leading-[1.55]">{T.myCountryNote}</p>
          </div>
        ) : (
          <div className="border-b border-[#e5e8eb] py-2.5 text-left">
            <p className="t-sub text-[#191f28] font-semibold flex items-start gap-1.5">
              <span aria-hidden className="shrink-0 text-[#6b7684]">🔒</span>
              <span>{T.guestTitle}</span>
            </p>
            <p className="t-tag text-[#6b7684] mt-1 leading-[1.55]">{T.guestBody}</p>
            <button
              onClick={openAuthSheet}
              className="mt-1.5 tap-target t-btn text-[#191f28] underline decoration-[#191f28]/30 underline-offset-[3px] hover:decoration-[#191f28] transition-colors"
            >
              {T.signIn}
            </button>
          </div>
        )}

        {/* 국가 빠른 필터 + 전체 238개국 */}
        <div className="flex items-center gap-3 overflow-x-auto border-b border-[#e5e8eb] py-1 no-scrollbar">
          {tabs.map(code => {
            const info = countryOf(code);
            const active = viewCountry === code;
            return (
              <button
                key={code}
                onClick={() => setViewCountry(code)}
                aria-pressed={active}
                className={`-mb-px shrink-0 py-1.5 border-b-2 t-btn transition-colors whitespace-nowrap cursor-pointer ${
                  active ? 'border-[#191f28] text-[#191f28]' : 'border-transparent text-[#6b7684] hover:text-[#191f28]'
                }`}
              >
                <span aria-hidden>{info.flag}</span> {ko ? info.ko : info.en}
              </button>
            );
          })}
          <button
            onClick={() => setPicker('VIEW')}
            className={`-mb-px shrink-0 py-1.5 border-b-2 t-btn transition-colors whitespace-nowrap cursor-pointer ${
              tabs.includes(viewCountry) ? 'border-transparent text-[#6b7684] hover:text-[#191f28]' : 'border-[#191f28] text-[#191f28]'
            }`}
          >
            <span aria-hidden>🌐</span> {T.allCountries} <span aria-hidden>▾</span>
          </button>
        </div>

        {/* 투표방 머리글 */}
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-b border-[#e5e8eb] py-2">
          <p className="t-card text-[#191f28] flex items-center gap-1.5 min-w-0">
            <span aria-hidden>{viewInfo.flag}</span>
            <span className="truncate">{ko ? viewInfo.ko : viewInfo.en}</span>
            <span translate="no" className="notranslate font-mono t-tag text-[#6b7684]">{viewInfo.code}</span>
            <span className="t-tag text-[#6b7684] whitespace-nowrap">· {roomAgendas.length}{T.roomCount}</span>
          </p>
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => setPicker('VIEW')}
              className="tap-target t-btn text-[#4e5968] hover:text-[#191f28] transition-colors whitespace-nowrap"
            >
              {T.roomChange}
            </button>
            <button
              onClick={() => { if (!requireAuth(T.propose)) return; setShowPropose(v => !v); }}
              aria-expanded={showPropose}
              className="tap-target t-btn text-[#191f28] font-semibold underline decoration-[#191f28]/30 underline-offset-[3px] hover:decoration-[#191f28] transition-colors whitespace-nowrap"
            >
              {!authenticated && <span aria-hidden className="mr-1">🔒</span>}
              {T.propose}
            </button>
          </div>
        </div>

        {/* 안건 제안 폼 — 박스 대신 위아래 머리카락 선 */}
        {showPropose && (
          <div id="civil-propose" className="border-b border-[#e5e8eb] py-3 space-y-2 text-left scroll-mt-20">
            <p className="t-card text-[#191f28]">
              <span aria-hidden>{viewInfo.flag}</span> {ko ? viewInfo.ko : viewInfo.en} — {T.propose}
            </p>
            <p className="t-tag text-[#6b7684] leading-[1.6]">{T.proposeDesc}</p>
            <input
              value={propKo}
              onChange={e => setPropKo(e.target.value)}
              aria-label={T.propKoLabel}
              placeholder={T.propKoPlaceholder}
              className="w-full bg-white border border-[#d1d6db] rounded-md t-body text-[#191f28] placeholder-[#6b7684] outline-none transition-colors focus:border-[#191f28] px-3 py-2.5"
            />
            <input
              value={propEn}
              onChange={e => setPropEn(e.target.value)}
              aria-label={T.propEnLabel}
              placeholder={T.propEnPlaceholder}
              className="w-full bg-white border border-[#d1d6db] rounded-md t-body text-[#191f28] placeholder-[#6b7684] outline-none transition-colors focus:border-[#191f28] px-3 py-2.5"
            />
            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <button
                onClick={handlePropose}
                className="min-h-[44px] rounded-md bg-[#191f28] text-white t-btn font-semibold hover:bg-[#2b3340] transition-colors active:scale-95"
              >
                {T.propSubmit}
              </button>
              <button
                onClick={() => setShowPropose(false)}
                className="min-h-[44px] rounded-md border border-[#d1d6db] text-[#4e5968] t-btn hover:border-[#191f28] hover:text-[#191f28] transition-colors active:scale-95"
              >
                {T.propCancel}
              </button>
            </div>
          </div>
        )}

        {/* 안건 목록 — 카드 대신 머리카락 선으로만 나뉜다 */}
        <div>
          {roomAgendas.length === 0 && (
            <p className="text-[#4e5968] t-sub text-center py-6">{T.noAgenda}</p>
          )}
          {roomAgendas.map(a => {
            const myVote = voted[a.id];
            const locked = !canVote(a);
            const countryInfo = countryOf(a.country);
            /** 기본 의제(auto-)는 `첫 제안 가능`을, 나머지는 `시범 안건`을 달아 숫자 없이 단계만 말한다. */
            const stageLine = `${a.id.startsWith('auto-') ? T.pilotDefault : T.pilotTag} · ${T.tallyPending}`;
            return (
              <article key={a.id} id={`agenda-${a.id}`} className="border-t border-[#e5e8eb] pt-3.5 pb-4 text-left first:border-t-0 scroll-mt-20">
                {/* ① 안건 제목 — 가장 선명하게 */}
                <h3 className="t-card text-[#191f28] leading-[1.45]">{ko ? a.title : a.titleEn}</h3>

                {/* ② 메타 — 국가·태그 (참여자 수는 서버 원장 전까지 그리지 않는다) */}
                <p className="t-tag text-[#6b7684] mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                  <span translate="no" className="notranslate">
                    <span aria-hidden>{countryInfo.flag}</span> {a.country}
                  </span>
                  <span aria-hidden className="text-[#d1d6db]">·</span>
                  <span>{ko ? a.tag : a.tagEn}</span>
                </p>

                {/* ③ 단계·집계 표기 — 시범 안건 · 로컬 테스트 · 서버 실집계 준비 중 (가짜 찬반율 없음) */}
                <p className="t-tag text-[#6b7684] mt-0.5">{stageLine}</p>

                {/* ④ 마감 예정일 — 상시 안건이면 `마감 없음` */}
                <p className="t-tag text-[#6b7684] mt-0.5">{metaLine(a)}</p>

                {/* ⑤ 투표 — 로그인·국가 조건을 정직하게 나눈다 */}
                {locked ? (
                  <p className="t-tag text-[#6b7684] mt-2">
                    <span aria-hidden className="mr-1">🔒</span>{T.locked}
                  </p>
                ) : myVote ? (
                  <p className="t-tag text-[#191f28] font-semibold mt-2">
                    <span aria-hidden className="mr-1">✓</span>{myVote === 'YES' ? T.votedYes : T.votedNo}
                  </p>
                ) : !authenticated ? (
                  <p className="t-tag text-[#6b7684] mt-2">
                    <span aria-hidden className="mr-1">🔒</span>{T.voteNeedsLogin}
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-1.5 mt-2">
                    <button
                      onClick={() => handleVote(a, 'YES')}
                      className="min-h-[40px] rounded-md border border-[#d1d6db] text-[#191f28] t-btn hover:border-[#191f28] transition-colors active:scale-95"
                    >
                      {T.voteYes}
                    </button>
                    <button
                      onClick={() => handleVote(a, 'NO')}
                      className="min-h-[40px] rounded-md border border-[#d1d6db] text-[#4e5968] t-btn hover:border-[#191f28] hover:text-[#191f28] transition-colors active:scale-95"
                    >
                      {T.voteNo}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>

        {lockActive && (
          <p className="t-tag text-[#6b7684] mt-1 border-t border-[#e5e8eb] pt-2 text-left">
            <span aria-hidden className="mr-1">🔒</span>{T.lockMine}:{' '}
            <span className="text-[#191f28] font-semibold">
              {myCountryInfo.flag} {ko ? myCountryInfo.ko : myCountryInfo.en}
            </span>{' '}— {T.otherOnly}
          </p>
        )}

        {/* 투표·제안의 저장 범위를 정직하게 밝힌다 */}
        <p className="t-tag text-[#6b7684] mt-2.5 leading-[1.55] text-left">{T.localNote}</p>

        {/* ══ 02 시민 제보 · 공론화 (주요 기능) ═════════════════════ */}
        <SectionHead
          variant="editorial"
          no="02"
          id="civil-report"
          title={<>{T.reportTitle}<span className="ml-1.5 t-tag font-normal text-[#6b7684]">({T.mainTag})</span></>}
          desc={T.reportDesc}
        />

        <ol className="border-y border-[#e5e8eb]">
          {T.reportFlow.map((s, i) => (
            <li key={s.title} className={`flex items-start gap-3 py-2.5 text-left ${i > 0 ? 'border-t border-[#e5e8eb]' : ''}`}>
              <span
                translate="no"
                aria-hidden="true"
                className="notranslate shrink-0 font-mono font-bold t-tag text-[#6b7684] pt-0.5"
              >
                {pad2(i + 1)}
              </span>
              <div className="min-w-0">
                <p className="t-sub text-[#191f28] font-semibold">{s.title}</p>
                <p className="t-tag text-[#4e5968] mt-0.5 leading-[1.6]">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>

        <button
          onClick={handleReportCta}
          className="mt-2.5 tap-target t-btn text-[#191f28] font-semibold underline decoration-[#191f28]/30 underline-offset-[3px] hover:decoration-[#191f28] transition-colors"
        >
          {!authenticated && <span aria-hidden className="mr-1">🔒</span>}
          {T.reportCta} →
        </button>

        {/* 함께 모으는 서명 — 기본은 접힌 한 줄 토글, 누를 때만 10곳이 펼쳐진다 */}
        <details className="group border-t border-[#e5e8eb] mt-5">
          <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 py-2.5 text-left [&::-webkit-details-marker]:hidden">
            <span className="min-w-0 text-[length:calc(13px*var(--pi-scale))] font-semibold leading-snug text-[#191f28] break-keep">
              {T.signTitle}
              <span className="font-normal text-[#6b7684]"> ({MALLS.length}{T.signPlaces})</span>
            </span>
            <span aria-hidden className="shrink-0 t-tag text-[#6b7684] group-open:hidden">▾</span>
            <span aria-hidden className="hidden shrink-0 t-tag text-[#6b7684] group-open:inline">▴</span>
          </summary>
          <div className="pb-2">
            <p className="t-sub text-[#4e5968] leading-[1.65]">{T.signDesc}</p>
            <p className="t-tag text-[#6b7684] mt-1 leading-[1.55]">{T.signNote}</p>
          <ul className="mt-2 border-t border-[#f2f4f6] divide-y divide-[#f2f4f6]">
            {MALLS.map(m => (
              <li key={m.name} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="t-sub text-[#191f28] font-semibold truncate">{ko ? m.name : m.nameEn}</p>
                  <p className="t-tag text-[#6b7684] mt-0.5">{ko ? m.tag : m.tagEn}</p>
                </div>
                <button
                  onClick={() => handleDemand(m)}
                  className={`shrink-0 whitespace-nowrap min-h-[36px] px-2.5 rounded-md t-btn transition-colors active:scale-95 ${
                    demanded[m.name]
                      ? 'text-[#6b7684]'
                      : 'border border-[#d1d6db] text-[#191f28] hover:border-[#191f28]'
                  }`}
                >
                  {demanded[m.name] ? T.demanded : T.demand}
                </button>
              </li>
            ))}
          </ul>
          </div>
        </details>

        {/* 투표 공유 링크 — 제보를 공론화로 넘기는 지점. 로그인 없이 복사되고, 자물쇠를 달지 않는다. */}
        <h3 className="t-card text-[#191f28] mt-6 text-left">{T.linkTitle}</h3>
        <p className="t-sub text-[#4e5968] mt-1 leading-[1.65] text-left">{T.linkDesc}</p>
        {/* data-beom-clear — 범 도우미 플로팅 버튼이 이 영역(선택·링크·복사·설명)을 덮으면 스스로 비켜난다 */}
        <div data-beom-clear className="border-y border-[#e5e8eb] py-3 space-y-2 text-left">
          <label htmlFor="civil-ballot" className="block t-tag text-[#6b7684]">{T.ballotAgenda}</label>
          <select
            id="civil-ballot"
            value={linkAgenda}
            onChange={e => setLinkAgenda(e.target.value)}
            className="w-full bg-white text-[#191f28] t-btn rounded-md border border-[#d1d6db] px-3 py-2.5 outline-none cursor-pointer focus:border-[#191f28]"
          >
            {allLinkableAgendas.map(a => (
              <option key={a.id} value={a.id}>
                {countryOf(a.country).flag} {ko ? a.title : a.titleEn}
              </option>
            ))}
          </select>
          <p translate="no" className="notranslate t-tag text-[#4e5968] font-mono break-all bg-[#f4f5f7] rounded px-2.5 py-2 leading-[1.5]">
            {SITE_URL}/?vote={linkAgenda}
          </p>
          <button
            onClick={handleCopyLink}
            className="w-full min-h-[44px] rounded-md bg-[#191f28] text-white t-btn font-semibold hover:bg-[#2b3340] transition-colors active:scale-95"
          >
            {T.generate}
          </button>
          {copied && (
            <p role="status" className="t-tag text-[#191f28]">
              <span aria-hidden className="mr-1">✓</span>{T.copied}
            </p>
          )}
        </div>
        <p data-beom-clear className="t-tag text-[#6b7684] mt-2.5 leading-[1.6] text-left">{T.spreadNote}</p>

        {/* ══ 03 공식 구제 창구 안내 (선택 · 옵션) ═════════════════ */}
        <SectionHead
          variant="editorial"
          no="03"
          id="civil-remedy"
          title={<>{T.remedyTitle}<span className="ml-1.5 t-tag font-normal text-[#6b7684]">({T.optionalTag})</span></>}
          desc={T.remedyDesc}
        />

        <ol className="border-y border-[#e5e8eb]">
          {T.remedySteps.map((s, i) => (
            <li key={s.title} className={`flex items-start gap-3 py-3 text-left ${i > 0 ? 'border-t border-[#e5e8eb]' : ''}`}>
              <span
                translate="no"
                aria-hidden="true"
                className="notranslate shrink-0 font-mono font-bold t-tag text-[#6b7684] pt-0.5"
              >
                {pad2(i + 1)}
              </span>
              <div className="min-w-0">
                <p className="t-sub text-[#191f28] font-semibold">{s.title}</p>
                <p className="t-tag text-[#4e5968] mt-1 leading-[1.6]">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>

        <h3 className="t-card text-[#191f28] mt-5 mb-1 text-left">{T.channelsTitle}</h3>
        <ul className="border-y border-[#e5e8eb] divide-y divide-[#f2f4f6]">
          {T.channels.map(c => (
            <li key={c.key} className="flex items-start justify-between gap-3 py-2.5 text-left">
              <div className="min-w-0">
                <p className="t-sub text-[#191f28] font-semibold">{c.title}</p>
                <p className="t-tag text-[#6b7684] mt-0.5 leading-[1.55]">
                  {c.org} · {T.needLabel}: {c.need}
                </p>
              </div>
              <a
                href={c.href}
                target={c.href.startsWith('tel:') ? undefined : '_blank'}
                rel={c.href.startsWith('tel:') ? undefined : 'noopener noreferrer'}
                className="shrink-0 whitespace-nowrap min-h-[36px] inline-flex items-center px-2.5 rounded-md border border-[#d1d6db] t-btn text-[#191f28] hover:border-[#191f28] transition-colors"
              >
                {c.action}
              </a>
            </li>
          ))}
        </ul>
        <p className="t-tag text-[#6b7684] mt-2.5 leading-[1.6] text-left">{T.remedyNote}</p>

        {/* 시민 검증 풀 — 🐆 범 도우미가 #civil-pool 로 안내한다 */}
        <section id="civil-pool" className="border-t border-[#e5e8eb] mt-7 pt-4 text-left scroll-mt-20">
          <h2 className="t-card text-[#191f28]">
            <span translate="no" aria-hidden className="notranslate text-[#6b7684] mr-1">π</span>
            {T.poolTitle}
          </h2>
          <p className="t-sub text-[#4e5968] mt-1 leading-[1.65]">{T.poolDesc}</p>
          <div className="mt-2.5">
            {payReady ? (
              <PiPayButton
                amount={1}
                memo="Civil citizen verification pool"
                metadata={{ product: 'civil_pool_1pi' }}
                label={ko ? '1 Pi 후원' : 'Support with 1 Pi'}
                doneLabel={ko ? '후원 완료' : 'Supported'}
                webHint={ko ? '파이 결제는 Pi Browser 앱 안에서만 진행됩니다.' : 'Pi payments open inside the Pi Browser app.'}
                cancelHint={ko ? '결제를 취소했습니다.' : 'Payment cancelled.'}
                failHint={ko ? '결제가 완료되지 않았습니다. 잠시 후 다시 시도해 주세요.' : 'Payment did not complete. Please try again.'}
              />
            ) : (
              <div className="space-y-1">
                <button
                  type="button"
                  disabled
                  className="w-full min-h-[44px] rounded-md border border-[#e5e8eb] bg-[#f4f5f7] t-btn text-[#6b7684] cursor-not-allowed"
                >
                  <span translate="no" aria-hidden className="notranslate mr-1 text-[#6b7684]">π</span>
                  {T.poolSoon}
                </button>
                <p className="t-tag text-[#6b7684] leading-[1.55]">{T.poolNote}</p>
              </div>
            )}
          </div>
          <a
            href="/civil/settlement"
            className="inline-block mt-2 t-tag text-[#4e5968] underline underline-offset-2 hover:text-[#191f28]"
          >
            {T.settlement}
          </a>
        </section>

        <p className="text-center text-[#6b7684] t-tag mt-7 mb-2">
          <span translate="no" className="notranslate">Civil</span> ·{' '}
          <span translate="no" className="notranslate">civil.kedheon.com</span> · {T.subtitle}
        </p>
        {/* 해커톤 본체 3앱과 Civil 의 위치를 밝힌다 — 본체는 Kedheon · FactFilter · Hangang */}
        <p className="text-center text-[#6b7684] t-tag leading-[1.6] mb-2">{T.hackathonNote}</p>
        <LegalLinks className="mt-1 mb-2" />
      </main>

      {/* 국가 선택 패널 */}
      <CountryPicker
        open={picker === 'MY'}
        title={T.pickMyTitle}
        desc={T.pickMyDesc}
        current={myCountry}
        ko={ko}
        onClose={() => setPicker(null)}
        onSelect={code => { setMyCountry(code); setViewCountry(code); }}
      />
      <CountryPicker
        open={picker === 'VIEW'}
        title={T.pickViewTitle}
        desc={T.pickViewDesc}
        current={viewCountry}
        ko={ko}
        allowGlobal
        onClose={() => setPicker(null)}
        onSelect={code => setViewCountry(code)}
      />

      {/* Footer — 케데헌 규격 */}
      <AppDock active="CIVIL" />
    </div>
  );
}
