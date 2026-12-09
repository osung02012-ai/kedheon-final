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
import AppHeader from '../components/AppHeader';
import AppIdentity from '../components/AppIdentity';
import SectionHead from '../components/SectionHead';

/**
 * CIVIL — KYC 실명 1인 1표 거버넌스 DApp (전 세계 238개국 지원)
 * 디자인 기준: KEDHEON (화이트 #FFFFFF / 블랙 #000000 / 레드 #DC2626)
 *  - 상단 네비게이션·하단 푸터는 app/page.tsx와 동일 규격
 *  - 타이포그래피: H1 text-[24px] md:text-[28px] / H2 text-[18px] md:text-[20px] / H3 text-[13px] md:text-[16px] / 본문 text-[11px] md:text-[13px]
 *  - 주권 투표 락: 내 KYC 국가 안건만 투표, 타국 안건은 참관(읽기) 전용
 *  - 238개국 어디를 골라도 기본 의제가 자동 생성되어 빈 화면이 없고, 시민이 직접 안건을 제안해 즉시 투표할 수 있다.
 */

interface Agenda {
  id: string;
  country: string; // 'GLOBAL' 또는 ISO 3166-1 alpha-2
  tag: string;
  tagEn: string;
  title: string;
  titleEn: string;
  yes: number;
  no: number;
  /** 투표 마감 시각(epoch ms). 없으면 마감일 없는 상시 안건이다 — D-day 를 지어내지 않는다. */
  closesAt?: number;
  baseVoters?: number;
  proposed?: boolean;
}

interface Mall { name: string; nameEn: string; tag: string; tagEn: string; signers: number; }

/** 상단 빠른 필터에 노출할 주요국 (나머지 238개국은 전체 검색 드롭다운에서 선택) */
const QUICK_CODES = ['KR', 'US', 'JP', 'CN', 'IN', 'BR', 'DE', 'GB', 'FR', 'ID', 'NG', 'MX', 'TR', 'PH', 'VN'];

const AGENDAS: Agenda[] = [
  // ── 생활 주권 (사람의 피해와 의지, AI의 지능이 모여 주권을 찾아오는 곳) ──
  {
    id: 'global-ai-consumer-shield', country: 'GLOBAL', tag: 'AI 주권', tagEn: 'AI Sovereignty',
    title: '기업의 자동응답(ARS·봇) 방벽에 맞선 소비자 AI 대리 민원·청구권 보장',
    titleEn: "Protecting consumers' right to use AI agents against corporate ARS & chatbot walls",
    yes: 92, no: 8, baseVoters: 3180
  },
  // ── 글로벌 ──
  {
    id: 'global-kyc-vote', country: 'GLOBAL', tag: '선거 공정성', tagEn: 'Election Integrity',
    title: '부정선거 및 개표 조작 방지를 위한 블록체인 실명 KYC 투표 의무화',
    titleEn: 'Mandatory on-chain KYC voting to prevent election fraud and vote-count manipulation',
    yes: 88, no: 12, baseVoters: 4200
  },
  {
    id: 'global-pi-fund', country: 'GLOBAL', tag: '생태계 기금', tagEn: 'Ecosystem Fund',
    title: '1조 파이(Pi) 생태계 기금 운용 — 1인 1표 온체인 감사',
    titleEn: '1T Pi ecosystem fund governance — one person, one vote on-chain audit',
    yes: 91, no: 9, baseVoters: 6120
  },
  {
    id: 'global-public-budget', country: 'GLOBAL', tag: '예산 투명성', tagEn: 'Budget Transparency',
    title: '모든 국가의 공공예산·조달 계약 실시간 온체인 공개 표준 제정',
    titleEn: 'Global standard for real-time on-chain disclosure of public budgets and procurement',
    yes: 84, no: 16, baseVoters: 5310
  },
  // ── 대한민국 · 생활 주권 ──
  {
    id: 'kr-ars-darkpattern', country: 'KR', tag: '소비자 주권', tagEn: 'Consumer Rights',
    title: '기업·관공서 ARS·AI 챗봇 해지·상담 방해 금지 및 인간 상담원 연결 의무화',
    titleEn: 'Ban on ARS & AI chatbot cancellation barriers — mandatory human agent connection',
    yes: 95, no: 5, baseVoters: 4620
  },
  {
    id: 'kr-hidden-refund', country: 'KR', tag: '숨은 권리 찾기', tagEn: 'Unclaimed Rights',
    title: '약관·메뉴 뒤에 숨긴 실효 보험 환급금 및 미청구 권리 자동 고지 의무화',
    titleEn: 'Mandatory auto-notification of hidden insurance refunds and unclaimed consumer rights',
    yes: 96, no: 4, baseVoters: 4310
  },
  // ── 대한민국 ──
  {
    id: 'kr-tax-hunter', country: 'KR', tag: 'Tax Hunter', tagEn: 'Tax Hunter',
    title: '세금 낭비 감시: 지자체 불요불급 전시성 공공 예산 100% 삭감 청원',
    titleEn: 'Tax Hunter: petition to cut 100% of wasteful exhibition-style local government budgets',
    yes: 94, no: 6, baseVoters: 4200
  },
  {
    id: 'kr-solar-power', country: 'KR', tag: '소상공인·에너지', tagEn: 'SME & Energy',
    title: '소상공인 전기료 부담 경감 및 공장·창고 지붕 태양광 규제 완화',
    titleEn: 'Relief on SME electricity bills and deregulation of rooftop solar on factories and warehouses',
    yes: 89, no: 11, baseVoters: 3870
  },
  // ── 미국 ──
  {
    id: 'us-onchain-audit', country: 'US', tag: '선거 검증', tagEn: 'Election Audit',
    title: '연방 선거 전자투표 온체인 검증 의무화',
    titleEn: 'Mandatory on-chain verification of federal electronic ballots',
    yes: 76, no: 24, baseVoters: 5120
  },
  {
    id: 'us-budget-open', country: 'US', tag: '예산 투명성', tagEn: 'Budget Transparency',
    title: '연방 예산 집행 실시간 공개 및 시민 감사 의무화',
    titleEn: 'Real-time public disclosure of federal spending with citizen audit rights',
    yes: 81, no: 19, baseVoters: 4760
  },
  // ── 일본 ──
  {
    id: 'jp-web3-tax', country: 'JP', tag: 'Web3 세제', tagEn: 'Web3 Tax',
    title: 'Web3 자산 양도차익 과세 체계 개편 및 스테이블코인 실명 결제 허용',
    titleEn: 'Reform of Web3 capital gains taxation and real-name stablecoin payments',
    yes: 73, no: 27, baseVoters: 3980
  },
  {
    id: 'jp-subsidy-ledger', country: 'JP', tag: '보조금 감사', tagEn: 'Subsidy Audit',
    title: '지방자치단체 보조금 집행 내역 온체인 공개',
    titleEn: 'On-chain disclosure of municipal subsidy spending',
    yes: 85, no: 15, baseVoters: 3540
  },
  // ── 베트남 ──
  {
    id: 'vn-budget-audit', country: 'VN', tag: '지방예산', tagEn: 'Local Budget',
    title: '지방 공공예산 시민 실시간 감사 공개',
    titleEn: 'Real-time citizen audit of local public budgets',
    yes: 87, no: 13, baseVoters: 3140
  },
  {
    id: 'vn-pi-fee', country: 'VN', tag: '디지털 행정', tagEn: 'Digital Admin',
    title: '디지털 행정 수수료 파이(Pi) 결제 도입',
    titleEn: 'Adoption of Pi payments for digital government service fees',
    yes: 79, no: 21, baseVoters: 2890
  },
  // ── 중국 ──
  {
    id: 'cn-local-budget', country: 'CN', tag: '지방예산', tagEn: 'Local Budget',
    title: '지방 공공사업 예산 집행 내역 실시간 온체인 공개',
    titleEn: 'Real-time on-chain disclosure of local public works spending',
    yes: 82, no: 18, baseVoters: 5210
  },
  // ── 인도 ──
  {
    id: 'in-evm-hash', country: 'IN', tag: '선거 검증', tagEn: 'Election Audit',
    title: '전자투표기(EVM) 결과 해시 공개 및 개표 독립 검증 의무화',
    titleEn: 'Public hashing of EVM results with mandatory independent count verification',
    yes: 86, no: 14, baseVoters: 6640
  },
  // ── 브라질 ──
  {
    id: 'br-procurement', country: 'BR', tag: '공공조달', tagEn: 'Procurement',
    title: '연방 공공입찰 결과 온체인 공개 및 시민 감사권 도입',
    titleEn: 'On-chain disclosure of federal tender results with citizen audit rights',
    yes: 83, no: 17, baseVoters: 4820
  },
  // ── 독일 ──
  {
    id: 'de-budget-ledger', country: 'DE', tag: '예산 투명성', tagEn: 'Budget Transparency',
    title: '연방·주 정부 예산 집행 온체인 공개 및 시민 감사 의무화',
    titleEn: 'On-chain disclosure of federal and state budget spending with citizen audit',
    yes: 80, no: 20, baseVoters: 3610
  },
  // ── 영국 ──
  {
    id: 'gb-vote-record', country: 'GB', tag: '의회 투명성', tagEn: 'Parliamentary Record',
    title: '의회 표결 기록·선거 지출 실시간 온체인 공개',
    titleEn: 'Real-time on-chain publication of parliamentary votes and election spending',
    yes: 78, no: 22, baseVoters: 3020
  },
  // ── 프랑스 ──
  {
    id: 'fr-budget-audit', country: 'FR', tag: '예산 투명성', tagEn: 'Budget Transparency',
    title: '국가 예산 집행 온체인 공개 및 공공정책 시민 검증',
    titleEn: 'On-chain disclosure of state spending with citizen policy verification',
    yes: 77, no: 23, baseVoters: 2950
  },
  // ── 인도네시아 ──
  {
    id: 'id-infra-budget', country: 'ID', tag: '지방예산', tagEn: 'Local Budget',
    title: '지방 인프라 예산 집행 온체인 공개 및 시민 감사',
    titleEn: 'On-chain disclosure of local infrastructure budgets with citizen audit',
    yes: 88, no: 12, baseVoters: 4210
  },
  // ── 나이지리아 ──
  {
    id: 'ng-budget-open', country: 'NG', tag: '예산 투명성', tagEn: 'Budget Transparency',
    title: '연방·주 예산 집행 실시간 공개 및 유권자 검증',
    titleEn: 'Real-time disclosure of federal and state spending with voter verification',
    yes: 90, no: 10, baseVoters: 3980
  },
  // ── 멕시코 ──
  {
    id: 'mx-procurement', country: 'MX', tag: '공공조달', tagEn: 'Procurement',
    title: '연방 공공조달 계약 온체인 투명성 및 시민 감사',
    titleEn: 'On-chain transparency of federal procurement contracts with citizen audit',
    yes: 85, no: 15, baseVoters: 3120
  },
  // ── 튀르키예 ──
  {
    id: 'tr-count-verify', country: 'TR', tag: '선거 검증', tagEn: 'Election Audit',
    title: '지방선거 개표 결과 온체인 검증 도입',
    titleEn: 'On-chain verification of local election vote counts',
    yes: 81, no: 19, baseVoters: 2740
  },
  // ── 필리핀 ──
  {
    id: 'ph-budget-audit', country: 'PH', tag: '예산 투명성', tagEn: 'Budget Transparency',
    title: '국가 예산 온체인 공개 및 공공사업 시민 감사',
    titleEn: 'On-chain national budget disclosure with citizen project audit',
    yes: 89, no: 11, baseVoters: 3460
  }
];

const MALLS: Mall[] = [
  { name: '쿠팡', nameEn: 'Coupang', tag: '한국 1위', tagEn: 'Korea #1', signers: 14205 },
  { name: '아마존', nameEn: 'Amazon', tag: '글로벌 1위', tagEn: 'Global #1', signers: 38920 },
  { name: '알리익스프레스', nameEn: 'AliExpress', tag: '해외직구', tagEn: 'Cross-border', signers: 21450 },
  { name: '이베이', nameEn: 'eBay', tag: '글로벌 P2P', tagEn: 'Global P2P', signers: 9840 },
  { name: '월마트', nameEn: 'Walmart', tag: '미국 리테일', tagEn: 'US Retail', signers: 18750 },
  { name: '쇼피', nameEn: 'Shopee', tag: '동남아 1위', tagEn: 'SEA #1', signers: 12600 },
  { name: '테무', nameEn: 'Temu', tag: '글로벌 커머스', tagEn: 'Global Commerce', signers: 15300 },
  { name: '메르카도리브레', nameEn: 'MercadoLibre', tag: '남미 1위', tagEn: 'LATAM #1', signers: 11200 },
  { name: '라쿠텐', nameEn: 'Rakuten', tag: '일본 1위', tagEn: 'Japan #1', signers: 8900 },
  { name: '파이체인몰', nameEn: 'PiChainMall', tag: 'Web3 생태계', tagEn: 'Web3 Ecosystem', signers: 45200 }
];

/** 국가 코드(또는 GLOBAL)를 국가 정보로 변환 */
const countryOf = (code: string): Country =>
  code === 'GLOBAL' ? GLOBAL_COUNTRY : COUNTRY_MAP[code] || { code, flag: '🏳️', ko: code, en: code };

const nameOf = (code: string, ko: boolean) => {
  const c = countryOf(code);
  return ko ? c.ko : c.en;
};

/** 렌더마다 흔들리지 않는 결정적 해시 (기본 안건 더미 데이터용) */
const hashCode = (s: string) => {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 100003;
  return h;
};

/** 특정 국가에 전용 안건이 없을 때 자동 생성되는 기본 의제 2건 (200여 개국 빈 화면 방지) */
const defaultAgendas = (cc: string): Agenda[] => {
  const c = countryOf(cc);
  const h = hashCode(cc);
  const mk = (i: number, tag: string, tagEn: string, title: string, titleEn: string): Agenda => {
    const hh = hashCode(cc + i);
    const yes = 56 + (hh % 36);
    return {
      id: `auto-${cc}-${i}`,
      country: cc,
      tag,
      tagEn,
      title,
      titleEn,
      yes,
      no: 100 - yes,
      baseVoters: 240 + (hh % 3600)
    };
  };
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
  ].map(a => ({ ...a, baseVoters: a.baseVoters! + (h % 100) }));
};

/** 검색 가능한 전 세계 국가 선택 패널 */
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
            placeholder={ko ? '국가명 또는 ISO 코드 검색 (예: 독일, Germany, DE)' : 'Search country or ISO code (e.g. Germany, DE)'}
            className="mt-2 w-full bg-neutral-50 border border-neutral-300 rounded-lg t-body text-black placeholder-neutral-400 outline-none transition-colors focus:bg-white focus:border-black focus:ring-2 focus:ring-black/10 px-3 py-2.5"
          />
        </div>

        <div className="flex-1 overflow-y-auto px-2 py-2">
          {allowGlobal && (
            <button
              onClick={() => { onSelect('GLOBAL'); onClose(); }}
              className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-left t-btn mb-1 border ${
                current === 'GLOBAL' ? 'bg-black text-white' : 'bg-neutral-100 text-neutral-800 hover:bg-neutral-200'
              }`}
            >
              <span className="text-[length:calc(16px*var(--pi-scale))]">🌍</span>
              <span className="truncate">{ko ? '글로벌 (전 세계 공통)' : 'Global (worldwide)'}</span>
            </button>
          )}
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

export default function CivilPage() {
  const { requireAuth, authenticated, setGateLang } = usePi();
  const [lang, setLang] = useState<'KO' | 'EN'>('KO');
  const [checkedIn, setCheckedIn] = useState(false);
  const [points, setPoints] = useState(847);
  const [myCountry, setMyCountry] = useState('KR');
  const [viewCountry, setViewCountry] = useState('GLOBAL');
  const [voted, setVoted] = useState<Record<string, 'YES' | 'NO'>>({});
  const [demanded, setDemanded] = useState<Record<string, boolean>>({});
  const [linkAgenda, setLinkAgenda] = useState('global-kyc-vote');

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

  /**
   * 이 앱의 Pi 서버 키가 등록돼 있는가 — 없으면 결제 버튼을 열지 않고 "준비 중"으로 정직하게 표시한다(G3).
   * civil 은 전용 키(PI_API_KEY_CIVIL)가 있어야 승인되며, Kedheon 공용 키로 대신 승인하지 않는다.
   */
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
    subtitle: ko ? 'KYC 실명 1인 1표 거버넌스' : 'KYC One Person One Vote Governance',
    philosophy: ko
      ? '사람의 피해와 의지, AI의 지능이 모여 주권을 찾아오는 곳'
      : 'Where human grievances, collective will, and AI intelligence come together to reclaim sovereignty',
    identity: ko ? '실명 시민이 참여하는 공공 투표 · 제안 원장' : 'A public vote and proposal ledger run by verified citizens',
    summary: ko
      ? `π KYC 1인 1표 · ${COUNTRIES.length}개국 투표방`
      : `One person, one vote with π KYC · ${COUNTRIES.length} country rooms`,
    more: ko ? '자세히' : 'More',
    heroTitle: ko ? '1인 1표 직접민주주의' : 'One Person, One Vote',
    heroDesc: ko
      ? `파이 KYC 실명 인증을 통과한 시민만 1표를 행사합니다. 전 세계 ${COUNTRIES.length}개국 어디에서나 자기 나라 투표방을 열고 안건을 올릴 수 있습니다 — 봇·알바가 판치는 Web2 투표의 한계를 블록체인 원장으로 뛰어넘습니다.`
      : `Only Pi KYC-verified humans cast a vote. Citizens of all ${COUNTRIES.length} countries can open their own national room and raise agendas — an immutable ledger replaces the bot-ridden ballots of Web2.`,
    heroLead: ko
      ? `파이 KYC 실명 인증을 통과한 시민만 1표를 행사합니다.`
      : `Only Pi KYC-verified humans cast a vote.`,
    heroMore: ko
      ? `전 세계 ${COUNTRIES.length}개국 어디에서나 자기 나라 투표방을 열고 안건을 올릴 수 있습니다 — 봇·알바가 판치는 Web2 투표의 한계를 블록체인 원장으로 뛰어넘습니다.`
      : `Citizens of all ${COUNTRIES.length} countries can open their own national room and raise agendas — an immutable ledger replaces the bot-ridden ballots of Web2.`,
    myCountry: ko ? '내 KYC 인증 국가' : 'My KYC Country',
    change: ko ? '변경' : 'Change',
    verified: ko ? 'KYC 인증 확인' : 'KYC Verified',
    globalCoverage: ko ? `${COUNTRIES.length}개국 지원` : `${COUNTRIES.length} countries`,
    pointLabel: ko ? '보유 포인트' : 'BEOM Points',
    checkin: ko ? '⚡ 출석 체크 (+5 BEOM)' : '⚡ Daily Check-in (+5 BEOM)',
    checkedIn: ko ? '출석 완료' : 'Checked in',
    agenda: ko ? '국가별 주권 투표 안건' : 'Sovereign Agendas by Country',
    agendaDesc: ko
      ? '내 KYC 국가와 글로벌 안건은 1표를 행사할 수 있고, 다른 나라 안건은 참관만 가능합니다.'
      : 'Vote on global and your own country agendas. Other countries are read-only.',
    allCountries: ko ? `전체 ${COUNTRIES.length}개국` : `All ${COUNTRIES.length} countries`,
    roomTitle: ko ? '투표방 (선택 국가)' : 'Voting Room',
    roomCount: ko ? '개 안건' : ' agendas',
    propose: ko ? '✍️ 안건 제안 · 내 피해·주권 요구 올리기' : '✍️ Propose Agenda · Submit Grievance',
    proposeDesc: ko
      ? '내 피해·주권 요구를 직접 올릴 수 있습니다. ARS·챗봇 상담 방해나 숨은 환급금 같은 생활 주권 안건도 제안 즉시 이 투표방에 등록됩니다.'
      : 'Submit your own grievance or sovereignty demand — ARS/chatbot barriers, hidden refunds and other everyday rights. It appears in this room immediately.',
    propKoLabel: ko ? '안건 제목 (한국어)' : 'Agenda title (Korean, optional)',
    propEnLabel: ko ? 'Agenda title (English)' : 'Agenda title (English)',
    propSubmit: ko ? '내 피해 요구 등록 (+10 BEOM)' : 'File Grievance (+10 BEOM)',
    propCancel: ko ? '취소' : 'Cancel',
    noAgenda: ko ? '아직 등록된 안건이 없습니다. 첫 안건을 제안해 보세요.' : 'No agenda yet. File the first one.',
    yes: ko ? '찬성' : 'YES',
    no: ko ? '반대' : 'NO',
    noVotesYet: ko ? '아직 투표가 없습니다 — 첫 1표를 남겨 주세요.' : 'No votes yet — cast the first vote.',
    voteYes: ko ? '👍 찬성 투표' : '👍 Vote YES',
    voteNo: ko ? '👎 반대 투표' : '👎 Vote NO',
    locked: ko ? '해당 국가 KYC 시민만 투표 가능 (참관 모드)' : 'Only that country’s KYC citizens can vote (view only)',
    voters: ko ? '명 참여' : ' voters',
    ends: ko ? '마감' : 'Ends',
    ongoing: ko ? '진행 중' : 'Open',
    closed: ko ? '마감됨' : 'Closed',
    onchain: ko ? '위변조 불가 온체인 각인' : 'Immutable on-chain record',
    malls: ko ? '글로벌 쇼핑몰 파이 결제 도입 청원' : 'Demand Pi Payment at Global Malls',
    mallsDesc: ko ? '10대 글로벌 쇼핑몰에 파이 결제 도입을 요구하는 시민 서명입니다.' : 'Citizen petition asking the top 10 global malls to accept Pi.',
    signers: ko ? '서명 참여' : 'Signatures',
    demand: ko ? '+1 서명' : '+1 Demand Pi',
    demanded: ko ? '서명완료 ✓' : 'Signed ✓',
    linkTitle: ko ? '공인 투표 링크 생성기' : 'Official Ballot Link Generator',
    linkDesc: ko
      ? '기업·코어팀·지자체가 공인 투표를 개설할 때 쓰는 링크입니다. 생성된 링크로 들어온 KYC 시민만 집계됩니다.'
      : 'For companies, the core team, and public bodies to open an official ballot. Only KYC citizens arriving through the link are counted.',
    generate: ko ? '링크 복사' : 'Copy Link',
    copied: ko ? '공인 투표 링크가 복사되었습니다!' : 'Official ballot link copied!',
    pickMyTitle: ko ? '내 KYC 인증 국가 선택' : 'Select your KYC country',
    pickMyDesc: ko ? '여권·생체인증 KYC 국가와 같은 나라를 고르세요.' : 'Choose the country that issued your verified KYC identity.',
    pickViewTitle: ko ? '국가별 투표방 열기' : 'Open a national voting room',
    pickViewDesc: ko ? `전 세계 ${COUNTRIES.length}개국 중 원하는 나라를 검색해 바로 투표방을 엽니다.` : `Search any of the ${COUNTRIES.length} countries to open its room instantly.`,
    citizen: ko ? '시민 제안' : 'Citizen Proposal'
  };

  const handleCheckin = () => {
    if (!requireAuth(T.checkin)) return;
    if (checkedIn) return alert(ko ? '오늘은 이미 출석 체크를 완료했습니다.' : 'You already checked in today.');
    setCheckedIn(true);
    setPoints(p => p + 5);
    alert(ko ? '출석 체크 완료! +5 BEOM가 적립되었습니다.' : 'Checked in! +5 BEOM added.');
  };

  const canVote = (a: Agenda) => a.country === 'GLOBAL' || a.country === myCountry;

  const handleVote = (a: Agenda, choice: 'YES' | 'NO') => {
    if (!requireAuth(choice === 'YES' ? T.voteYes : T.voteNo)) return;
    if (!canVote(a)) {
      return alert(ko
        ? '주권 투표 락: 해당 국가 KYC 시민만 투표할 수 있습니다.'
        : 'Sovereignty Lock: only KYC citizens of that country can vote.');
    }
    if (voted[a.id]) return alert(ko ? '이미 투표에 참여하셨습니다 (1인 1표 보장).' : 'You already voted (one person, one vote).');
    setVoted(v => ({ ...v, [a.id]: choice }));
    setPoints(p => p + 1);
    alert(ko ? '소중한 1표가 블록체인 원장에 안전하게 각인되었습니다! (+1 BEOM)' : 'Your vote is sealed on-chain! (+1 BEOM)');
  };

  const handleDemand = (m: Mall) => {
    if (!requireAuth(T.demand)) return;
    if (demanded[m.name]) return alert(ko ? '이미 서명에 참여하셨습니다.' : 'You already signed.');
    setDemanded(d => ({ ...d, [m.name]: true }));
    setPoints(p => p + 1);
    alert(ko ? `[${m.name}] 파이 결제 도입 청원 서명 완료! (+1 BEOM)` : `[${m.nameEn}] petition signed! (+1 BEOM)`);
  };

  const handleGenerateLink = () => {
    if (!requireAuth(T.generate)) return;
    const url = `https://kedheon.com/civil?vote=${linkAgenda}`;
    if (typeof navigator !== 'undefined' && navigator.clipboard) navigator.clipboard.writeText(url);
    alert(`${T.copied}\n${url}`);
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
      yes: 0,
      no: 0,
      closesAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
      baseVoters: 0,
      proposed: true
    };
    setProposals(p => ({ ...p, [room]: [newAgenda, ...(p[room] || [])] }));
    setLinkAgenda(newAgenda.id);
    setPropKo('');
    setPropEn('');
    setShowPropose(false);
    setPoints(p => p + 10);
    alert(ko
      ? `[${nameOf(room, true)}] 안건이 온체인 투표 목록에 등록되었습니다! (+10 BEOM)`
      : `Agenda filed for [${nameOf(room, false)}]! (+10 BEOM)`);
  };

  // 선택 국가의 안건: 정적 안건 → 시민 제안 → 기본 자동 의제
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

  return (
    <div className="flex flex-col items-center bg-white min-h-screen text-black font-sans w-full pb-24 selection:bg-red-50 overflow-x-hidden">

      {/* Navigation — Kedheon 규격 */}
      <AppHeader
        brand={
          <div className="flex items-center gap-2 md:gap-3 cursor-pointer min-w-0" onClick={() => window.location.href = '/'}>
            <div className="w-8 h-8 md:w-11 md:h-11 rounded-lg border border-black bg-black flex items-center justify-center text-white t-card shrink-0">
              C
            </div>
            <div className="text-left leading-tight font-bold min-w-0">
              <h1 translate="no" className="notranslate t-brand text-black italic uppercase">Civil</h1>
              <span className="block text-gray-400 t-tag font-mono uppercase whitespace-nowrap">KYC VOTING</span>
            </div>
          </div>
        }
      >
          <PiBadge en={!ko} />
          <button
            onClick={() => setLang(l => (l === 'KO' ? 'EN' : 'KO'))}
            className="bg-neutral-100 text-black t-tag rounded-lg px-2 py-1 outline-none cursor-pointer hover:bg-neutral-200 transition-colors whitespace-nowrap shrink-0"
          >
            {ko ? '🇺🇸 EN' : '🇰🇷 KO'}
          </button>
          <div className="bg-neutral-100 rounded-lg px-2 py-1 t-tag text-black flex items-center gap-1 whitespace-nowrap shrink-0">
            🐾 {points} <span translate="no" className="notranslate text-gray-400 hidden min-[420px]:inline">BEOM</span>
          </div>
          <button
            onClick={handleCheckin}
            className={`px-2 py-1 rounded-lg t-tag transition-all whitespace-nowrap shrink-0 ${checkedIn ? 'bg-neutral-100 text-neutral-400' : 'bg-[#dc2626] text-white shadow-sm active:scale-95'}`}
            aria-label={checkedIn ? T.checkedIn : T.checkin}
          >
            {/* 390px 폰에서는 네비게이션이 넘치므로 아이콘만 보여 준다. */}
            <span className="hidden min-[420px]:inline">{checkedIn ? T.checkedIn : T.checkin}{!authenticated && ' 🔒'}</span>
            <span aria-hidden className="min-[420px]:hidden">{checkedIn ? '✓' : '⚡'}</span>
          </button>
      </AppHeader>

      <main className="w-full max-w-5xl px-4 py-3 space-y-3">

        {/* Hero — 6대 앱 공통 규격: 대표 얼굴 + 1줄 정체성 (첫 화면 맨 위) */}
        <AppIdentity
          identity={T.identity}
          summary={T.summary}
          detail={T.heroDesc}
          detailLabel={T.more}
          symbol={
            <span
              className="w-full h-full flex items-center justify-center bg-black text-white font-black leading-none tracking-[-0.02em] text-[length:calc(42px*var(--pi-scale))]"
              aria-hidden="true"
            >
              C
            </span>
          }
        />

        {/* 주군 철학 — 사람의 피해와 의지, AI의 지능이 모여 주권을 찾아오는 곳 */}
        <p className="text-left t-body md:t-card leading-snug text-black border-l-[3px] border-[#dc2626] pl-3 py-0.5">
          <span aria-hidden="true" className="text-[#dc2626]">“</span>
          {T.philosophy}
          <span aria-hidden="true" className="text-[#dc2626]">”</span>
        </p>

        <PiReadOnlyBanner />
        <div className="bg-white rounded-2xl border border-neutral-200 px-3 py-2.5 md:p-4 text-left md:flex md:items-center md:gap-6">
          <div className="flex items-baseline justify-between gap-2 md:block md:shrink-0">
            <p className="text-gray-400 t-tag uppercase">{T.pointLabel}</p>
            <p className="t-stat text-black md:mt-1">
              {points.toLocaleString()} <span translate="no" className="notranslate t-tag text-[#dc2626]">BEOM</span>
            </p>
          </div>
          <div className="mt-2 md:mt-0 md:flex-1 space-y-1">
            <div className="flex items-center gap-2 md:items-center md:gap-3">
              <label className="text-black t-tag block">{T.myCountry}</label>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPicker('MY')}
                  className="w-full min-w-0 flex items-center justify-between gap-1 bg-white border border-neutral-300 text-black t-btn rounded-lg shadow-xs px-2 py-1.5 md:py-2 hover:border-neutral-400 focus:border-black transition-colors"
                >
                  <span className="truncate">
                    {myCountryInfo.flag} {ko ? myCountryInfo.ko : myCountryInfo.en} ({myCountryInfo.code})
                  </span>
                  <span className="t-sub text-neutral-500 shrink-0 border-l border-neutral-200 pl-1.5 leading-none">
                    ▾<span className="hidden min-[400px]:inline"> {T.change}</span>
                  </span>
                </button>
              </div>
            </div>
            <p className="text-gray-500 t-tag flex items-center gap-1">
              <span className="w-2 h-2 bg-green-500 rounded-full inline-block shrink-0"></span>
              <span className="truncate">{T.verified}: {myCountryInfo.flag} {ko ? myCountryInfo.ko : myCountryInfo.en}</span>
            </p>
          </div>
        </div>

        {/* Country room filter — 주요국 빠른 필터 + 전 세계 238개국 검색 */}
        <div id="civil-agenda" className="space-y-1.5 scroll-mt-24">
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {tabs.map(code => {
              const info = countryOf(code);
              const active = viewCountry === code;
              return (
                <button
                  key={code}
                  onClick={() => setViewCountry(code)}
                  className={`px-3 py-1.5 rounded-xl t-btn transition-all whitespace-nowrap shrink-0 active:scale-95 ${
                    active ? 'bg-black text-white shadow-sm' : 'bg-neutral-100 text-neutral-600 hover:text-black'
                  }`}
                >
                  {info.flag} {ko ? info.ko : info.en}
                </button>
              );
            })}
            <button
              onClick={() => setPicker('VIEW')}
              className="px-3 py-1.5 rounded-xl t-btn bg-red-50 text-[#dc2626] hover:bg-[#dc2626] hover:text-white transition-all whitespace-nowrap shrink-0 active:scale-95"
            >
              🌐 {T.allCountries} ▾
            </button>
          </div>
        </div>

        {/* Sovereign agendas */}
        <div>
          <SectionHead no="01" title={T.agenda} desc={T.agendaDesc} />

          {/* 선택 국가 투표방 헤더 */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-neutral-50 border border-neutral-200 rounded-2xl px-3 py-2 mb-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[length:calc(18px*var(--pi-scale))]">{viewInfo.flag}</span>
              <div className="min-w-0 text-left">
                <p className="text-black t-card truncate">
                  {ko ? viewInfo.ko : viewInfo.en}
                  <span className="text-gray-400 font-mono t-tag ml-1">{viewInfo.code}</span>
                </p>
                <p className="text-neutral-500 t-sub">{roomAgendas.length}{T.roomCount}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-1.5 min-w-0">
              <button
                onClick={() => setPicker('VIEW')}
                className="shrink-0 whitespace-nowrap px-2.5 py-1.5 rounded-lg t-tag bg-neutral-100 text-neutral-700 hover:bg-neutral-200 hover:text-black transition-colors"
              >
                🔎 {ko ? '국가 변경' : 'Change'}
              </button>
              <button
                onClick={() => { if (!requireAuth(T.propose)) return; setShowPropose(v => !v); }}
                className="shrink-0 whitespace-nowrap px-2.5 py-1.5 rounded-lg t-tag bg-[#dc2626] text-white rounded-lg shadow-sm hover:bg-black transition-colors"
              >
                {T.propose}{!authenticated && ' 🔒'}
              </button>
            </div>
          </div>

          {/* 안건 제안 폼 */}
          {showPropose && (
            <div className="bg-white border border-[#dc2626]/35 rounded-2xl p-3 md:p-4 mb-2 space-y-2 text-left">
              <p className="text-black t-card">
                {viewInfo.flag} {ko ? viewInfo.ko : viewInfo.en} — {ko ? '내 피해·주권 요구 올리기' : 'Submit your grievance'}
              </p>
              <p className="text-neutral-500 t-sub">{T.proposeDesc}</p>
              <input
                value={propKo}
                onChange={e => setPropKo(e.target.value)}
                aria-label={ko ? '안건 제목 (한국어)' : 'Agenda title (Korean, optional)'}
                placeholder={ko ? '예: 지방선거 개표 결과 온체인 검증 의무화' : 'e.g. Mandatory on-chain verification of vote counts'}
                className="w-full bg-neutral-50 border border-neutral-300 rounded-lg t-body text-black placeholder-neutral-400 outline-none transition-colors focus:bg-white focus:border-black focus:ring-2 focus:ring-black/10 px-3 py-2.5"
              />
              <input
                value={propEn}
                onChange={e => setPropEn(e.target.value)}
                aria-label={ko ? '안건 제목 (영문)' : 'Agenda title (English)'}
                placeholder="e.g. Mandatory on-chain verification of vote counts"
                className="w-full bg-neutral-50 border border-neutral-300 rounded-lg t-body text-black placeholder-neutral-400 outline-none transition-colors focus:bg-white focus:border-black focus:ring-2 focus:ring-black/10 px-3 py-2.5"
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={handlePropose}
                  className="py-2.5 rounded-xl t-btn bg-[#dc2626] text-white hover:bg-black transition-all active:scale-95"
                >
                  {T.propSubmit}{!authenticated && ' 🔒'}
                </button>
                <button
                  onClick={() => setShowPropose(false)}
                  className="py-2.5 rounded-lg t-btn bg-neutral-100 text-neutral-800 hover:bg-neutral-200 transition-all active:scale-95"
                >
                  {T.propCancel}
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            {roomAgendas.length === 0 && (
              <p className="text-neutral-500 t-sub text-center py-6">{T.noAgenda}</p>
            )}
            {roomAgendas.map(a => {
              const myVote = voted[a.id];
              const yesVotes = a.yes + (myVote === 'YES' ? 1 : 0);
              const noVotes = a.no + (myVote === 'NO' ? 1 : 0);
              const total = yesVotes + noVotes;
              const yesPct = total === 0 ? 0 : Math.round((yesVotes / total) * 100);
              const noPct = total === 0 ? 0 : 100 - yesPct;
              const locked = !canVote(a);
              const countryInfo = countryOf(a.country);
              return (
                <div key={a.id} className="bg-white border border-neutral-200 rounded-2xl px-3.5 py-3 md:p-4 text-left">
                  {/* ① 안건 제목 — 카드에서 가장 선명하게 (투표 버튼보다 먼저 읽힌다) */}
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="t-subhead text-black min-w-0">{ko ? a.title : a.titleEn}</h3>
                    <span className="text-gray-400 t-tag font-mono shrink-0 pt-0.5 whitespace-nowrap">
                      {a.closesAt
                        ? Math.ceil((a.closesAt - Date.now()) / 86400000) > 0
                          ? `${T.ends} D-${Math.ceil((a.closesAt - Date.now()) / 86400000)}`
                          : T.closed
                        : T.ongoing}
                    </span>
                  </div>

                  {/* ② 한 줄 메타 — 국가·태그·참여수. 색 배지 대신 옅은 글자로 내린다 */}
                  <p className="t-tag text-neutral-500 mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                    <span translate="no" className="notranslate">{countryInfo.flag} {a.country}</span>
                    <span aria-hidden className="text-neutral-300">·</span>
                    <span>{ko ? a.tag : a.tagEn}</span>
                    <span aria-hidden className="text-neutral-300">·</span>
                    <span>{(total + (a.baseVoters ?? 0)).toLocaleString()}{T.voters}</span>
                  </p>

                  {/* ③ 찬반 요약 — 얇은 바 한 줄 */}
                  {total === 0 ? (
                    <p className="t-tag text-neutral-400 mt-2">{T.noVotesYet}</p>
                  ) : (
                    <div className="mt-2">
                      <div className="flex items-center justify-between t-tag">
                        <span className="text-black font-bold">{T.yes} {yesPct}%</span>
                        <span className="text-neutral-500">{T.no} {noPct}%</span>
                      </div>
                      <div className="mt-1 w-full bg-neutral-200 h-1.5 rounded-full overflow-hidden flex">
                        <div className="bg-black h-full" style={{ width: `${yesPct}%` }}></div>
                        <div className="bg-neutral-400 h-full" style={{ width: `${noPct}%` }}></div>
                      </div>
                    </div>
                  )}

                  {/* ④ 투표 버튼 — 한 줄 높이로 컴팩트하게 */}
                  {locked ? (
                    <p className="t-tag text-neutral-500 mt-2">🔒 {T.locked}</p>
                  ) : (
                    <div className="grid grid-cols-2 gap-1.5 mt-2">
                      <button
                        onClick={() => handleVote(a, 'YES')}
                        aria-pressed={myVote === 'YES'}
                        className={`py-1.5 px-2 rounded-lg t-btn transition-colors active:scale-95 ${
                          myVote === 'YES' ? 'bg-black text-white' : 'bg-white border border-neutral-300 text-neutral-800 hover:border-black'
                        }`}
                      >
                        {T.voteYes}{myVote === 'YES' && ' ✓'}{!authenticated && ' 🔒'}
                      </button>
                      <button
                        onClick={() => handleVote(a, 'NO')}
                        aria-pressed={myVote === 'NO'}
                        className={`py-1.5 px-2 rounded-lg t-btn transition-colors active:scale-95 ${
                          myVote === 'NO' ? 'bg-neutral-900 text-white' : 'bg-white border border-neutral-300 text-neutral-600 hover:border-neutral-500'
                        }`}
                      >
                        {T.voteNo}{myVote === 'NO' && ' ✓'}{!authenticated && ' 🔒'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {lockActive && (
            <p className="text-neutral-500 t-sub mt-2">
              🔒 {ko ? '내 KYC 국가' : 'My KYC country'}: <span className="text-black font-bold">{myCountryInfo.flag} {ko ? myCountryInfo.ko : myCountryInfo.en}</span> — {ko ? '다른 나라 안건은 참관만 가능합니다.' : 'other countries are view only.'}
            </p>
          )}
        </div>

        {/* 시민 검증 풀 후원 — Pi 결제 */}
        <div id="civil-pool" className="bg-white border border-neutral-200 rounded-2xl p-4 md:p-5 text-left space-y-2.5 scroll-mt-24">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-black t-card">
                <span translate="no" className="notranslate text-[#7d4698]">π</span> {ko ? '시민 검증 풀 후원' : 'Citizen verification pool'}
              </h2>
              <p className="text-neutral-500 t-sub mt-0.5">
                {ko
                  ? '후원한 파이는 238개국 안건을 위한 KYC 검증·감사에만 쓰입니다. 지출 내역은 매달 정산 페이지에 공개합니다.'
                  : 'Support funds KYC verification and audits across 238 countries. Spending is published each month on the settlement page.'}
              </p>
            </div>
            <span className="shrink-0 t-tag bg-neutral-100 rounded-full px-2 py-0.5 text-neutral-600">
              {ko ? 'Pi 결제' : 'Pi payment'}
            </span>
          </div>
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
                className="w-full rounded-lg border-2 border-neutral-200 bg-neutral-50 py-2.5 t-tag font-black text-neutral-400 cursor-not-allowed"
              >
                <span translate="no" className="notranslate mr-1 text-[#7d4698]">π</span>
                {ko ? '1 Pi 후원 · 준비 중' : 'Support with 1 Pi · coming soon'}
              </button>
              <p className="t-tag text-neutral-500 leading-relaxed">
                {ko
                  ? 'Civil 전용 Pi 서버 키가 등록되면 열립니다. 그 전에는 결제가 이루어지지 않습니다.'
                  : 'Opens once the Civil Pi server key is registered. No payment is taken before that.'}
              </p>
            </div>
          )}
          <a
            href="/civil/settlement"
            className="block t-tag text-neutral-600 underline underline-offset-2 hover:text-black"
          >
            {ko ? '월별 정산 내역 보기 →' : 'See monthly settlement →'}
          </a>
        </div>

        {/* 10 malls petition */}
        <div>
          <SectionHead no="02" title={T.malls} desc={T.mallsDesc} />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {MALLS.map(m => (
              <div key={m.name} className="bg-white border border-neutral-200 rounded-xl p-3 md:p-4 flex items-start justify-between gap-2 text-left">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="t-tag bg-neutral-100 text-neutral-600 px-1.5 py-0.5 rounded whitespace-nowrap shrink-0">{ko ? m.tag : m.tagEn}</span>
                    <h3 className="text-black t-card leading-snug">{ko ? m.name : m.nameEn}</h3>
                  </div>
                  <p className="text-neutral-500 t-sub mt-0.5">
                    {T.signers}: {(m.signers + (demanded[m.name] ? 1 : 0)).toLocaleString()}
                  </p>
                </div>
                <button
                  onClick={() => handleDemand(m)}
                  className={`px-3 py-1.5 rounded-lg t-tag whitespace-nowrap active:scale-95 transition-all ${demanded[m.name] ? 'bg-neutral-100 text-neutral-400' : 'bg-[#dc2626] text-white shadow-sm hover:bg-black'}`}
                >
                  {demanded[m.name] ? T.demanded : T.demand}{!authenticated && ' 🔒'}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Official ballot link generator */}
        <div>
          <SectionHead no="03" title={T.linkTitle} desc={T.linkDesc} />
          <div className="bg-white border-2 border-neutral-900 rounded-2xl p-4 md:p-5 space-y-3 text-left">
            <select
              value={linkAgenda}
              onChange={e => setLinkAgenda(e.target.value)}
              className="w-full bg-white text-black t-btn rounded-lg border border-neutral-300 shadow-xs px-3 py-2.5 outline-none cursor-pointer focus:border-black focus:ring-2 focus:ring-black/10"
            >
              {allLinkableAgendas.map(a => (
                <option key={a.id} value={a.id}>
                  {countryOf(a.country).flag} {ko ? a.title : a.titleEn}
                </option>
              ))}
            </select>
            <p translate="no" className="notranslate text-neutral-500 t-tag font-mono break-all bg-neutral-50 border border-neutral-200 rounded-lg px-3 py-2">
              https://kedheon.com/civil?vote={linkAgenda}
            </p>
            <button
              onClick={handleGenerateLink}
              className="w-full bg-[#dc2626] text-white py-3 rounded-xl t-btn hover:bg-white hover:text-black transition-all active:scale-95"
            >
              {T.generate}{!authenticated && ' 🔒'}
            </button>
          </div>
        </div>
        <LegalLinks className="mt-4 mb-2" />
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

      {/* Footer — Kedheon 규격 */}
      <AppDock active="CIVIL" soonMessage={ko ? ' 서비스 준비 중입니다.' : ' service is coming soon.'} />
    </div>
  );
}
