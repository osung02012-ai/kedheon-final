'use client';

import React, { useState, useEffect, useCallback } from 'react';
import PiBadge from './components/PiBadge';
import PassBadge from './components/PassBadge';
import PassCard from './components/PassCard';
import { usePi } from './components/PiProvider';
import PiReadOnlyBanner from './components/PiReadOnlyBanner';
import AppDock from './components/AppDock';
import LegalLinks from './components/LegalLinks';
import AppHeader from './components/AppHeader';
import AppIdentity from './components/AppIdentity';
import SectionHead from './components/SectionHead';
import LangSelect from './components/LangSelect';
import MapaeRewards, { type RewardNotice } from './components/MapaeRewards';
import MapaeGrade from './components/MapaeGrade';
import BeomStory from './components/BeomStory';
import HackathonNote from './components/HackathonNote';
import SoonBadge from './components/SoonBadge';
import FreePlayBadge from './components/FreePlayBadge';
import { BeomValueNote, BeomRules } from './components/BeomPoints';
import WolnambbongSection from './components/WolnambbongSection';
import PiCategoryGuide from './components/PiCategoryGuide';
import { usePass } from './components/passStore';
import { trackEvent } from './components/analytics';
import { appHref } from './lib/appHref';
/** 허브 링크에 넘기는 `?lang=` 코드 — 대상 앱들이 아는 두 글자 코드만(2026-12-23 P0-D). */
const HUB_LANG_PARAM: Record<Lang, string> = {
  KR: 'ko', EN: 'en', CN: 'zh', JP: 'ja', ES: 'es', VN: 'vi', FR: 'fr', PT: 'pt', RU: 'ru', ID: 'id'
};
import { resolveHomeLang, HOME_LANG_STORAGE_KEY, HOME_LANG_TAG } from './lib/homeLang';

/**
 * Kedheon 메인 앱 (kedheon.com) — KEDHEON.PI PORTAL
 * -----------------------------------------------------------
 *  · 보유 자산(BEOM)은 서버 원장(/api/beom)만 표시한다. 미로그인이면 0 BEOM + 안내.
 *  · 기본 탭은 PIONEER — 접속 즉시 자산·Kedheon.pi Pass·출석 리워드·연계 앱 허브.
 *  · ROOKIE 8단계 가이드·초대코드 클릭 공개·가입 퍼널(trackEvent)은 그대로 유지.
 *  · 03 팬심 보상 / 04 굿즈 장터(동작하지 않던 데모)는 제거. 보안 QR 은 서명 토큰 실발급(5분 만료).
 *  · 글로벌 파트너십은 /api/partnerships → kedheon-db 실저장(접수번호 PTN-YYMMDD-XXXX).
 */

// --- Types ---
type Lang = 'KR' | 'EN' | 'CN' | 'JP' | 'ES' | 'VN' | 'FR' | 'PT' | 'RU' | 'ID';
interface Step { t: string; d: string; links?: { AOS: string; iOS: string }; warning?: boolean }
interface HubApp { name: string; role: string; url: string; }
interface Dictionary {
  rookie: string; pioneer: string;
  assets: string; accountHint: string;
  rookieBanner: string;
  hubTitle: string; hubDesc: string; apps: HubApp[]; hubNote?: string;
  /** 안심 문구 — 실제 Pi.authenticate 스코프(username·payments)와 일치 (2026-12-19) */
  piReassure: string;
  exchange: string; exchangeDesc: string; exList: string[];
  convertTitle: string; convertBtn: string;
  convDoneAlert: string; convAlreadyAlert: string; convFailAlert: string;
  auth: string; authDesc: string; authSample: string; authNote: string;
  walletType: string; personal: string; corporate: string; bizPlaceholder: string; encodedQR: string; activate: string;
  amountLabel: string; memoLabel: string; memoPlaceholder: string; newQr: string;
  openPay: string; copyLink: string; linkCopied: string; copyFail: string;
  expiresIn: string; expired: string; demoBadge: string; demoNote: string;
  liveBadge: string; liveNote: string; payeeLabel: string; qrAlt: string; qrPlaceholder: string;
  amountError: string; bizError: string; issueFail: string;
  partnership: string; partnershipDesc: string; partnerLead: string;
  corpName: string; manager: string; email: string; contact: string; vision: string; submit: string;
  ticketLabel: string; propRequired: string; propDoneAlert: string; propFailAlert: string;
  procedure: string; piJoinDesc: string; steps: Step[];
  devRecruitTitle: string; devRecruitDesc: string; devRecruitBtn: string;
  copyPrompt: string; inviteReveal: string; copiedAlert: string;
}

const PI_INVITE_CODE = 'ohsangjo';

/** QR 만료 카운트다운 mm:ss */
function formatQrClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** /api/qr/issue 응답 — 실제 발급된 보안 QR 토큰 */
interface QrIssueResponse {
  ok?: boolean;
  error?: string;
  token?: string;
  url?: string;
  exp?: number;
  mode?: 'LIVE' | 'DEMO';
  authError?: string | null;
  payload?: { label?: string; amount?: number; memo?: string; payeeUsername?: string | null };
}

/**
 * 3단 개편 문구 — KR/EN 두 벌. 나머지 8개 언어는 EN으로 폴백한다.
 * (패스 등급·혜택·BEOM 표기는 pass-i18n/MapaeRewards가 10개국어를 이미 갖고 있다.)
 *
 * 2026-12-15 주군 결정: 1줄 정체성(identity) '한국이 먼저, Pi가 다음' 이 너무 어색하다는 지적에
 *   따라 **'사람의 일상이 Pi로 이어지는 곳'**(EN 'Where everyday life meets Pi')으로 교체했다.
 *   이 한 줄은 아래 본문(한강이 문을 열고 …)과 결이 맞아야 하므로 국가 서열처럼 읽히는 표현을 쓰지 않는다.
 *   언어 선택 10종 중 8종은 이 파일의 규칙대로 EN 폴백이라, 10개 언어 화면 모두 이 새 문장으로 보인다.
 */
const HERO: Record<'KR' | 'EN', {
  kicker: string; title: [string, string]; sub: string;
  identity: string; summary: string; more: string;
  beom: string; login: string; noBadge: string; guide: string; core: string;
  /** BEOM 일일 적립 표기 (+50 / DAY · +50 / 일) */
  daily: string;
  /** 범 캐릭터 이름표·한 줄 캡션 (2026-12-15 범 컨셉) */
  beomName: string; beomCaption: string;
  /** 04 | 범 이야기 섹션 */
  beomStory: { title: string; desc: string };
  rewardsTitle: string; rewardsDesc: string;
  partnerToggle: string; partnerHint: string; skip: string;
  /** 2026-12-13 브랜드 1단계 — 첫 화면 맨 위 포지셔닝 한 줄(발음 안내 포함) */
  promise: string; poweredBy: string; about: string;
  /** 01 앞문 — Hangang(K-컬처·서울 경험) */
  hangang: { title: string; desc: string; chips: string; cta: string };
  /** 02 Pi 로그인·결제 — 스마트 보안 QR · Kedheon.pi Pass */
  pi: { title: string; desc: string; passLine: string; passCta: string };
}> = {
  KR: {
    kicker: 'KEDHEON.PI PORTAL · 6 APPS',
    title: ['지갑은 보안 QR로 지키고,', '6개 파이 앱을 하나로'],
    sub: '하나의 π 계정으로 Kedheon·FactFilter·Hangang·XAEA12·Civil·Vendor를 잇습니다. 지갑 주소는 화면에 드러나지 않습니다.',
    identity: '사람의 일상이 Pi로 이어지는 곳',
    summary: '한강이 문을 열고, 팩트필터가 사실을 확인하고, 월남뽕이 재미를 맡습니다 — 하나의 π 계정으로 이어집니다.',
    more: '자세히',
    beom: '내 BEOM',
    daily: '+50 / 일',
    beomName: '수호자 범',
    beomCaption: '생태계 수호자 · 곁에 있기 때문에 지킨다',
    beomStory: {
      title: '범(Beom) 이야기 — 곁에 있기 때문에 지킨다',
      desc: '호랑이·표범·시라소니·고양이를 한 식구로 아우르던 우리말, 사람 곁을 지키던 수호신, 까치호랑이의 해학 — 네 앱의 캐릭터가 왜 모두 범인지 이 자리에서 밝힙니다.'
    },
    login: 'π 로그인하면 내 BEOM과 배지가 표시됩니다',
    noBadge: '배지 발급 전',
    guide: '초보자 8단계 가이드',
    core: '핵심',
    rewardsTitle: '활동 기여 & 범 마패 4종',
    rewardsDesc: '출석·패스 혜택·BEOM 사용처를 한 카드에 담았습니다. 활동을 증명하는 마패 4단계(선착순 3,141 · 3,141 · 1,000 · 314명)도 함께.',
    partnerToggle: 'B2B 제안서 작성 · 접수번호 발급',
    partnerHint: '눌러서 펼치기',
    skip: '본문으로 바로 건너뛰기',
    promise: '케데헌(kedheon), 한국 문화를 만나는 입구 — 그리고 Pi로 이어지는 길',
    poweredBy: 'Pi Network 기반',
    about: 'Kedheon 소개',
    hangang: {
      title: '한강(Hangang) — K-컬처와 서울 경험',
      desc: '입구 — 입국·공항 첫 3시간부터 카드 없이 움직이는 교통, 숙소, 공연 예매, 관광객 맛집 지도, 응급 안전망까지 10개국어로 정리했습니다.',
      chips: '입국 · 교통 · 숙소 · 공연 · 맛집 · 안전',
      cta: '한강 열기'
    },
    pi: {
      title: 'Pi 로그인·결제 — 스마트 보안 QR · Kedheon.pi Pass',
      desc: '지갑 주소를 드러내지 않는 일회용 QR을 발급하고, Kedheon·FactFilter·Hangang을 하나의 Kedheon.pi Pass로 씁니다.',
      passLine: 'Kedheon.pi Pass (30일) — Kedheon · FactFilter · Hangang 한 장으로',
      passCta: '패스 보기'
    }
  },
  EN: {
    kicker: 'KEDHEON.PI PORTAL · 6 APPS',
    title: ['Guard your wallet with a secure QR,', 'six Pi apps as one'],
    sub: 'One π account links Kedheon, FactFilter, Hangang, XAEA12, Civil and Vendor — your wallet address never appears on screen.',
    identity: 'Where everyday life meets Pi',
    summary: 'Hangang opens the door, FactFilter checks the facts, Wolnambbong keeps it playful — one π account carries across all of it.',
    more: 'More',
    beom: 'MY BEOM',
    daily: '+50 / DAY',
    beomName: 'Guardian Beom',
    beomCaption: 'Ecosystem guardian · guards because it stays beside you',
    beomStory: {
      title: 'The beom — it guards because it stays beside you',
      desc: 'One Korean word gathered tiger, leopard, lynx and cat into a single family; minhwa made it a guardian spirit and the magpie-and-tiger the humour beside it. Here is why every app face is a beom.'
    },
    login: 'Sign in with π to see your BEOM and badge',
    noBadge: 'Badge pending',
    guide: '8-step starter guide',
    core: 'CORE',
    rewardsTitle: 'Contribution & four Beom mapae',
    rewardsDesc: 'Attendance, pass benefits and where BEOM is used in one card — plus four tiers of mapae that prove activity (first 3,141 · 3,141 · 1,000 · 314).',
    partnerToggle: 'Submit a B2B proposal · get a receipt number',
    partnerHint: 'Tap to expand',
    skip: 'Skip to main content',
    /* 해외 유입용 입구 — 영어가 기본이다. 발음 안내 `(케데헌)` 을 문장 안에 고정한다. */
    promise: 'Kedheon (케데헌) — your gateway to Korean culture, powered by Pi.',
    poweredBy: 'powered by Pi',
    about: 'About Kedheon',
    hangang: {
      title: 'Hangang — K-culture and the Seoul experience',
      desc: 'The front door: your first three hours at the airport, transit without a card, stays, concert tickets, a traveller-only food map and a safety net — in ten languages.',
      chips: 'Arrival · Transit · Stay · Tickets · Food · Safety',
      cta: 'Open Hangang'
    },
    pi: {
      title: 'Pi sign-in & payment — secure QR · Kedheon.pi Pass',
      desc: 'Issue a one-time QR that never exposes a wallet address, and carry one Kedheon.pi Pass across Kedheon · FactFilter · Hangang.',
      passLine: 'Kedheon.pi Pass (30 days) — one pass for Kedheon · FactFilter · Hangang',
      passCta: 'Open pass'
    }
  }
};

/**
 * 04 K-놀이 체험(월남뽕) 섹션 머리글 — KR/EN 두 벌(나머지 언어는 EN 폴백, HERO와 같은 규칙).
 * 도박·베팅이 아니라 '한국 놀이를 가볍게 한 판' 체험으로 읽히게 쓴다.
 * 게임 본문·규칙·화투 도해·칩 루프 문구는 components/WolnambbongSection 안에서 같은 규칙으로 갖고 있다.
 */
const WNB_HEAD: Record<'KR' | 'EN', { title: string; desc: string }> = {
  KR: {
    title: 'K-놀이 체험 · 월남뽕',
    desc: '한국 숫자 화투 48장으로 30초 만에 즐기는 가벼운 K-놀이 체험 — 설치도 로그인도 없이 한 판, 칩은 무료 활동 점수입니다.'
  },
  EN: {
    title: 'K-Play Experience · Wolnambbong',
    desc: 'A light K-play in 30 seconds with 48 Korean hwatu cards — one round with no install or sign-in. Chips are free activity points.'
  }
};

const HUB_LINKS = {
  civil: 'https://civil.kedheon.com',
  factfilter: 'https://factfilter.kedheon.com',
  hangang: 'https://hangang.kedheon.com',
  xaea12: 'https://xaea12.kedheon.com',
  vendor: 'https://vendor.kedheon.com'
} as const;

/**
 * 연계 앱 노출 순서 — 2026-12-13 브랜드 1단계: 앞문 Hangang 을 맨 앞에 두고
 * FactFilter(신뢰) → XAEA12 → Civil → Vendor 로 잇는다.
 */
const HUB_ORDER: readonly string[] = [HUB_LINKS.hangang, HUB_LINKS.factfilter, HUB_LINKS.xaea12, HUB_LINKS.civil, HUB_LINKS.vendor];

/**
 * 허브 목록에서 '준비 중' 배지를 다는 앱 — Pi Next 해커톤 **심사에 제출하지 않은** 앱이다.
 *   2026-12-15 주군 지시: "앱 심사 안 들어갈 것들은 준비 중이라고 표시라도 해둬야 되는 거 아닌가?"
 *   → 본체 3앱(Kedheon · FactFilter · Hangang)만 배지가 없고, 나머지 확장 앱은 전부 배지를 단다.
 *   월남뽕은 허브 목록의 앱이 아니고 지금 무료로 플레이할 수 있으므로(2026-12-19) 06 K-놀이 섹션
 *   머리글에는 '준비 중'이 아니라 '무료 체험'(FreePlayBadge)을 단다.
 *   (월남뽕과 XAEA12 는 이름·설명을 붙이지 않는다 — 2026-12-15 주군 지시).
 */
const HUB_SOON_URLS: readonly string[] = [HUB_LINKS.civil, HUB_LINKS.xaea12, HUB_LINKS.vendor];

const DICT: Record<Lang, Dictionary> = {
  KR: {
    rookie: "초보자", pioneer: "파이오니어",
    assets: "보유 자산",
    accountHint: "π 로그인 후 서버 원장의 BEOM 잔액이 표시됩니다.",
    rookieBanner: "파이 네트워크가 처음이신가요? 8단계 가입 가이드 & 초대코드",
    hubTitle: "Kedheon.pi 연계 앱", hubDesc: "Kedheon을 포함한 6대 앱 — 하나의 π 계정으로 이어집니다.",
    hubNote: "Pi Next 해커톤 제출 본체는 Kedheon · FactFilter · Hangang 3개 앱입니다. Civil · Vendor · XAEA12는 심사에 제출하지 않은 연계 확장 앱이라 ‘준비 중’으로 표시합니다. 월남뽕 K-놀이도 제출 대상은 아니지만 06 K-놀이에서 지금 무료로 체험할 수 있습니다.",
    piReassure: "닉네임·결제 요청용 · 비밀번호·비밀구절(24단어) 미요구 · 결제는 직접 승인할 때만 진행",
    apps: [
      { name: "Civil", role: "같은 Pi 계정 기준 1표 · 238개국 주권 투표", url: HUB_LINKS.civil },
      { name: "FactFilter", role: "1차 출처 팩트체크 · 왜곡 보도 원장", url: HUB_LINKS.factfilter },
      { name: "Hangang", role: "K-실물 경제 · 방한 파이 패스", url: HUB_LINKS.hangang },
      { name: "XAEA12", role: "생태계 게임 포인트 · 선물하기 허브", url: HUB_LINKS.xaea12 },
      { name: "Vendor", role: "인력·당근·B2B 3레일 · 238개국 실물거래", url: HUB_LINKS.vendor }
    ],
    exchange: "파이 결제 & 생태계 기여 적립",
    exchangeDesc: "Pi 결제와 생태계 기여 활동에 참여하고 BEOM 적립을 서버 원장에 기록합니다.",
    exList: [
      "1. 생태계 기여 적립 — 하루 1회 출석 적립(+50 BEOM), Kedheon.pi Pass 사용자는 ×1.5",
      "2. 정확한 집계 — 적립 내역은 서버 원장(beom_logs)에만 기록되고 화면은 그 합계를 보여줍니다",
      "3. Kedheon.pi Pass (30일) — Kedheon·FactFilter·Hangang 3앱 통합 이용권",
      "4. Kedheon.pi 연계 앱 — 하나의 π 계정으로 6대 앱을 이어서 사용"
    ],
    convertTitle: "생태계 기여 보너스 적립",
    convertBtn: "출석·기여 적립 받기 (+50 BEOM)",
    convDoneAlert: "출석 및 생태계 기여 적립 +50 BEOM 완료!",
    convAlreadyAlert: "오늘 출석·기여 적립은 이미 완료되었습니다. 내일 다시 오세요!",
    convFailAlert: "지금은 적립하지 못했습니다. 잠시 후 다시 시도해 주세요.",
    auth: "스마트 보안 QR",
    authDesc: "지갑 주소를 노출하지 않는 일회용 결제 QR입니다. 금액을 입력해 지금 발급하고, 스캔한 사람이 Pi로 결제합니다.",
    authSample: "미리보기",
    authNote: "일회용 서명 토큰이 담긴 실제 보안 QR입니다. 지갑 주소는 노출되지 않으며 5분 후 자동 만료됩니다.",
    walletType: "지갑 유형", personal: "개인", corporate: "사업자",
    bizPlaceholder: "사업자명을 입력하세요", encodedQR: "QR 코드",
    activate: "보안 QR 생성하기",
    amountLabel: "요청 금액 (π)", memoLabel: "결제 메모 (선택)", memoPlaceholder: "예: 12월 이용료",
    newQr: "새로 발급", openPay: "스캔 결제 화면 열기", copyLink: "결제 링크 복사",
    linkCopied: "결제 링크가 복사되었습니다.", copyFail: "복사하지 못했습니다. 주소창의 링크를 길게 눌러 복사해 주세요.",
    expiresIn: "만료까지", expired: "만료된 QR입니다. 새로 발급해 주세요.",
    demoBadge: "체험용", demoNote: "체험용 QR — 실제 수취 연결은 Pi Browser 로그인 후 발급할 때 자동 적용됩니다.",
    liveBadge: "실제 QR", liveNote: "Pi 인증에 연결된 실제 보안 QR입니다.", payeeLabel: "수취 계정",
    qrAlt: "스마트 보안 결제 QR", qrPlaceholder: "금액을 입력하고 보안 QR 생성하기를 누르면 스캔 가능한 실제 QR이 표시됩니다.",
    amountError: "금액은 0.01 ~ 10000 π 사이로 입력해 주세요.", bizError: "사업자명을 2자 이상 입력해 주세요.",
    issueFail: "QR을 발급하지 못했습니다. 잠시 후 다시 시도해 주세요.",
    partnership: "글로벌 파트너십",
    partnershipDesc: "해외 사업·제휴 제안을 접수합니다. π 로그인 후 제출할 수 있습니다.",
    partnerLead: "제안은 서버에 접수되며, 접수번호로 진행 상황을 확인할 수 있습니다.",
    corpName: "기업/단체명", manager: "담당자명", email: "메일 주소", contact: "연락처",
    vision: "제안 내용 (상세)", submit: "제안 제출하기",
    ticketLabel: "접수번호", propRequired: "기업/단체명 · 담당자명 · 이메일 또는 연락처 · 제안 내용(10자 이상)을 입력해 주세요.",
    propDoneAlert: "제안이 접수되었습니다. 접수번호로 진행 상황을 확인할 수 있습니다.",
    propFailAlert: "접수하지 못했습니다. 잠시 후 다시 시도해 주세요.",
    procedure: "파이네트워크 시작하기", piJoinDesc: "전 세계 파이오니어가 함께 만드는 Pi 생태계에 합류하세요.",
    steps: [
      { t: "공식 앱 설치", d: "스마트폰 기기에 맞는 앱을 설치하세요.", links: { AOS: "https://minepi.com/#download", iOS: "https://minepi.com/#download" } },
      { t: "가입 방식 선택", d: "Phone number(핸드폰) 가입을 권장합니다." },
      { t: "국가 설정", d: "South Korea(+82)를 선택하고 번호를 입력하세요." },
      { t: "비밀번호 설정", d: "영문 대/소문자와 숫자를 조합하세요." },
      { t: "프로필 작성", d: "여권 영문 성함과 사용할 ID를 입력하세요." },
      { t: "초대 코드 입력 (선택)", d: "기존 파이오니어의 Pi 사용자명입니다. 넣으면 그 사람의 추천팀으로 연결되고, 없으면 건너뛰어도 가입됩니다. 아래 박스를 눌러 코드를 확인한 뒤 입력하세요." },
      { t: "비밀구절 보관", d: "24개 단어는 반드시 종이에 수기 기록하세요. (디지털 저장 시 해킹 위험: 캡처, 메모장, 이메일 저장 절대 금지. 유출 시 지갑 복구 불가 및 모든 자산 분실 위험.)", warning: true },
      { t: "채굴 시작", d: "매일 한 번 번개 버튼을 눌러 활동을 시작하세요." }
    ],
    devRecruitTitle: "파이 코어팀 개발자 공식 모집", devRecruitDesc: "파이 생태계를 함께 구축할 글로벌 개발자를 모집합니다.", devRecruitBtn: "공지 확인 및 지원하기",
    copyPrompt: "복사하려면 클릭", inviteReveal: "초대 코드 확인 및 복사 (클릭)", copiedAlert: "추천인 코드가 복사되었습니다!"
  },
  EN: {
    rookie: "ROOKIE", pioneer: "PIONEER",
    assets: "ASSETS",
    accountHint: "Sign in with π to see your BEOM balance from the server ledger.",
    rookieBanner: "New to Pi Network? 8-step sign-up guide & invite code",
    hubTitle: "Kedheon.pi Linked Apps", hubDesc: "Six apps with Kedheon — one π account carries across all of them.",
    hubNote: "The apps submitted to the Pi Next hackathon are Kedheon, FactFilter and Hangang. Civil, Vendor and XAEA12 are linked extension apps that were not submitted for review, so they are marked ‘Coming soon’. The Wolnambbong K-play is not part of the submission either, but it is open now as a free play in the K-play section 06.",
    piReassure: "Username & payment approval only — never asks for password or passphrase; payments run only when you approve",
    apps: [
      { name: "Civil", role: "Same Pi account, one vote · 238 nations", url: HUB_LINKS.civil },
      { name: "FactFilter", role: "Primary-source fact-check · ledger of distorted reports", url: HUB_LINKS.factfilter },
      { name: "Hangang", role: "K-real economy · Korea visit Pi pass", url: HUB_LINKS.hangang },
      { name: "XAEA12", role: "Game points · gifting hub", url: HUB_LINKS.xaea12 },
      { name: "Vendor", role: "Labor · local · B2B rails, 238 countries", url: HUB_LINKS.vendor }
    ],
    exchange: "PI PAYMENTS & CONTRIBUTION",
    exchangeDesc: "Join Pi payments and ecosystem contribution, and accrue BEOM rewards in the server ledger.",
    exList: [
      "1. Contribution rewards — one attendance credit a day (+50 BEOM), ×1.5 with Kedheon.pi Pass",
      "2. Exact accounting — rewards are recorded only in the server ledger (beom_logs); the screen shows that total",
      "3. Kedheon.pi Pass (30 days) — one pass for Kedheon · FactFilter · Hangang",
      "4. Kedheon.pi linked apps — carry one π account across six apps"
    ],
    convertTitle: "Ecosystem contribution bonus",
    convertBtn: "CLAIM ATTENDANCE & REWARD (+50 BEOM)",
    convDoneAlert: "Attendance & contribution reward +50 BEOM credited.",
    convAlreadyAlert: "Today's attendance reward is already credited. Come back tomorrow!",
    convFailAlert: "Reward could not be credited now. Please try again shortly.",
    auth: "SMART SECURITY QR",
    authDesc: "A one-time payment QR that never exposes a wallet address. Enter an amount, issue it now, and the person who scans pays in Pi.",
    authSample: "PREVIEW",
    authNote: "A real security QR carrying a one-time signed token. No wallet address is exposed, and it expires automatically after 5 minutes.",
    walletType: "Wallet type", personal: "Personal", corporate: "Business",
    bizPlaceholder: "Enter your business name", encodedQR: "Encoded QR",
    activate: "GENERATE SECURITY QR",
    amountLabel: "AMOUNT (π)", memoLabel: "MEMO (OPTIONAL)", memoPlaceholder: "e.g. December service fee",
    newQr: "ISSUE NEW", openPay: "OPEN SCAN PAYMENT SCREEN", copyLink: "COPY PAYMENT LINK",
    linkCopied: "Payment link copied.", copyFail: "Could not copy. Press and hold the link in the address bar to copy it.",
    expiresIn: "Expires in", expired: "This QR has expired. Issue a new one.",
    demoBadge: "DEMO", demoNote: "Demo QR — the real payee link is applied automatically when issued after signing in with Pi Browser.",
    liveBadge: "LIVE", liveNote: "A live security QR linked to your Pi authentication.", payeeLabel: "Payee account",
    qrAlt: "Smart security payment QR", qrPlaceholder: "Enter an amount and press Generate Security QR to see a real, scannable QR here.",
    amountError: "Enter an amount between 0.01 and 10000 π.", bizError: "Enter a business name of at least 2 characters.",
    issueFail: "Could not issue the QR. Please try again shortly.",
    partnership: "GLOBAL PARTNERSHIP",
    partnershipDesc: "Submit a business proposal for global partnership. Sign in with π to submit.",
    partnerLead: "Your proposal is stored on our server; use the receipt number to follow up.",
    corpName: "Company", manager: "Manager", email: "Email", contact: "Phone",
    vision: "Proposal details", submit: "SUBMIT PROPOSAL",
    ticketLabel: "Receipt No.", propRequired: "Please fill in company, manager, email or phone, and details (10+ characters).",
    propDoneAlert: "Your proposal has been received. Keep the receipt number for follow-up.",
    propFailAlert: "Submission failed. Please try again shortly.",
    procedure: "Getting Started with Pi Network", piJoinDesc: "Join the Pi ecosystem that Pioneers around the world are building together.",
    steps: [
      { t: "Install", d: "Download the official app for your phone.", links: { AOS: "https://minepi.com/#download", iOS: "https://minepi.com/#download" } },
      { t: "Method", d: "Select 'Continue with phone number'." },
      { t: "Country", d: "Select South Korea (+82) and enter your number." },
      { t: "Password", d: "Combine upper/lower case letters and numbers." },
      { t: "Profile", d: "Enter your passport name and ID." },
      { t: "Invite Code (optional)", d: "This is an existing Pioneer's Pi username. Entering it links you to their referral team; you can also skip it. Tap the box below to reveal the code." },
      { t: "Passphrase", d: "Handwrite the 24 words on paper. (Digital copies are a hacking risk: never capture, note or email them.)", warning: true },
      { t: "Mining", d: "Tap the lightning bolt once every 24 hours." }
    ],
    devRecruitTitle: "Pi Core Team Developer Recruitment", devRecruitDesc: "Join the global developers building the Pi ecosystem.", devRecruitBtn: "CHECK & APPLY",
    copyPrompt: "Click to copy", inviteReveal: "Reveal & copy invite code (tap)", copiedAlert: "Invite code copied!"
  },
  CN: {
    rookie: "新手", pioneer: "先锋",
    assets: "我的资产",
    accountHint: "通过 π 登录后显示服务器账本中的 BEOM 余额。",
    rookieBanner: "初次接触 Pi Network？8 步注册指南与邀请码",
    hubTitle: "Kedheon.pi 关联应用", hubDesc: "包含 Kedheon 的 6 大应用 — 一个 π 账号全部通用。",
    hubNote: "提交至 Pi Next 黑客松的主体是 Kedheon · FactFilter · Hangang 三个应用。Civil · Vendor · XAEA12 是未提交审核的关联扩展应用，因此标注为‘即将推出’。月南朋 K-游戏也不在提交范围内，但在本页 06 区域现在即可免费体验。",
    piReassure: "仅用于用户名与支付授权 · 不索取密码或 24 词密码短语 · 仅在本人批准时才进行支付",
    apps: [
      { name: "Civil", role: "同一 Pi 账号一票 · 238 国主权投票", url: HUB_LINKS.civil },
      { name: "FactFilter", role: "一手信源事实核查 · 歪曲报道账本", url: HUB_LINKS.factfilter },
      { name: "Hangang", role: "K-实体经济 · 访韩 Pi 通行证", url: HUB_LINKS.hangang },
      { name: "XAEA12", role: "游戏积分 · 礼物枢纽", url: HUB_LINKS.xaea12 },
      { name: "Vendor", role: "人力·本地·B2B 三轨 · 238 国实物交易", url: HUB_LINKS.vendor }
    ],
    exchange: "PI 支付与生态贡献奖励",
    exchangeDesc: "参与 Pi 支付与生态贡献，奖励 BEOM 记入服务器账本。",
    exList: [
      "1. 生态贡献奖励 — 每天一次签到（+50 BEOM），Kedheon.pi Pass 用户 ×1.5",
      "2. 精确统计 — 只记录在服务器账本（beom_logs），画面显示合计",
      "3. Kedheon.pi Pass（30 天）— Kedheon·FactFilter·Hangang 三应用通行证",
      "4. Kedheon.pi 关联应用 — 一个 π 账号使用 6 大应用"
    ],
    convertTitle: "生态贡献奖励积分",
    convertBtn: "领取签到奖励 (+50 BEOM)",
    convDoneAlert: "签到与贡献奖励 +50 BEOM 已到账。",
    convAlreadyAlert: "今天的签到奖励已经领取，明天再来！",
    convFailAlert: "暂时无法发放。请稍后再试。",
    auth: "智能安全 QR",
    authDesc: "不暴露钱包地址的一次性支付 QR。输入金额即可生成，扫码者用 Pi 支付。",
    authSample: "预览",
    authNote: "内含一次性签名令牌的真实安全 QR。不暴露钱包地址，5 分钟后自动失效。",
    walletType: "钱包类型", personal: "个人", corporate: "商户",
    bizPlaceholder: "请输入商户名称", encodedQR: "加密二维码",
    activate: "生成安全 QR",
    amountLabel: "请求金额 (π)", memoLabel: "支付备注（可选）", memoPlaceholder: "例：12月服务费",
    newQr: "重新生成", openPay: "打开扫码支付页面", copyLink: "复制支付链接",
    linkCopied: "已复制支付链接。", copyFail: "复制失败，请长按地址栏中的链接复制。",
    expiresIn: "剩余有效时间", expired: "QR 已过期，请重新生成。",
    demoBadge: "体验用", demoNote: "体验用 QR —— 使用 Pi Browser 登录后生成时会自动绑定真实收款账户。",
    liveBadge: "LIVE", liveNote: "已连接 Pi 认证的真实安全 QR。", payeeLabel: "收款账户",
    qrAlt: "智能安全支付 QR", qrPlaceholder: "输入金额并点击生成安全 QR，这里会显示可扫描的真实 QR。",
    amountError: "请输入 0.01 ~ 10000 π 之间的金额。", bizError: "商户名称至少输入 2 个字。",
    issueFail: "QR 生成失败，请稍后重试。",
    partnership: "全球合作伙伴",
    partnershipDesc: "接收全球合作商业提案。通过 π 登录后可提交。",
    partnerLead: "提案将保存到服务器，可用受理编号查询进度。",
    corpName: "公司名称", manager: "负责人", email: "电子邮件", contact: "联系方式",
    vision: "提案内容", submit: "提交提案",
    ticketLabel: "受理编号", propRequired: "请填写公司名、负责人、邮箱或电话、提案内容（10 字以上）。",
    propDoneAlert: "提案已受理，请保存受理编号以便查询。",
    propFailAlert: "提交失败，请稍后再试。",
    procedure: "开始使用 Pi Network", piJoinDesc: "加入全球先锋共同建设的 Pi 生态。",
    steps: [
      { t: "安装", d: "下载官方应用程序。", links: { AOS: "https://minepi.com/#download", iOS: "https://minepi.com/#download" } },
      { t: "方式", d: "选择使用手机号码继续。" },
      { t: "国家", d: "选择 South Korea(+82) 并输入号码。" },
      { t: "密码", d: "结合大小写字母与数字。" },
      { t: "个人资料", d: "输入护照姓名与用户 ID。" },
      { t: "邀请码（可选）", d: "这是已有先锋的 Pi 用户名。填写后会归入对方的推荐团队，没有也可以跳过。点击下方邀请码框查看并输入。" },
      { t: "助记词", d: "在纸上手写 24 个单词。（禁止数字化保存，以防黑客攻击）", warning: true },
      { t: "挖矿", d: "每 24 小时点击一次闪电图标。" }
    ],
    devRecruitTitle: "Pi 核心团队开发者招募", devRecruitDesc: "加入官方全球开发者团队，共同构建 Pi 生态系统。", devRecruitBtn: "查看并申请",
    copyPrompt: "点击复制", inviteReveal: "查看并复制邀请码（点击）", copiedAlert: "邀请码已复制！"
  },
  JP: {
    rookie: "ルーキー", pioneer: "パイオニア",
    assets: "資産",
    accountHint: "π ログイン後にサーバー台帳の BEOM 残高が表示されます。",
    rookieBanner: "Pi Network は初めてですか？8ステップ登録ガイド＆招待コード",
    hubTitle: "Kedheon.pi 連携アプリ", hubDesc: "Kedheon を含む 6 アプリ — ひとつの π アカウントでつながります。",
    hubNote: "Pi Next ハッカソンに提出した本体は Kedheon · FactFilter · Hangang の3アプリです。Civil · Vendor · XAEA12 は提出していない連携拡張アプリのため「準備中」と表示します。月南朋の K-花札ゲームも提出対象外ですが、このページの 06 で今すぐ無料体験できます。",
    piReassure: "ユーザー名と支払い承認のみ · パスワード・24語のパスフレーズは要求しません · 支払いは本人が承認したときだけ実行",
    apps: [
      { name: "Civil", role: "同じ Pi アカウント基準 1票 · 238 か国の主権投票", url: HUB_LINKS.civil },
      { name: "FactFilter", role: "一次資料ファクトチェック · 歪曲報道の台帳", url: HUB_LINKS.factfilter },
      { name: "Hangang", role: "K-リアル経済 · 訪韓 Pi パス", url: HUB_LINKS.hangang },
      { name: "XAEA12", role: "ゲームポイント · ギフトハブ", url: HUB_LINKS.xaea12 },
      { name: "Vendor", role: "人材·地域·B2B 3レール · 238 か国", url: HUB_LINKS.vendor }
    ],
    exchange: "Pi 決済＆エコシステム貢献リワード",
    exchangeDesc: "Pi 決済とエコシステムへの貢献で BEOM リワードをサーバー台帳に積み立てます。",
    exList: [
      "1. 貢献リワード — 1日1回の出席で +50 BEOM、Kedheon.pi Pass は ×1.5",
      "2. 正確な集計 — 記録はサーバー台帳(beom_logs)のみ、画面は合計を表示",
      "3. Kedheon.pi Pass（30日）— Kedheon·FactFilter·Hangang の3アプリ共通",
      "4. Kedheon.pi 連携アプリ — ひとつの π アカウントで6アプリ"
    ],
    convertTitle: "エコシステム貢献リワード獲得",
    convertBtn: "出席リワードを受け取る (+50 BEOM)",
    convDoneAlert: "出席・貢献リワード +50 BEOM を加算しました。",
    convAlreadyAlert: "本日の出席リワードは受け取り済みです。明日またどうぞ！",
    convFailAlert: "いまは加算できませんでした。しばらくしてからお試しください。",
    auth: "スマートセキュリティ QR",
    authDesc: "ウォレットアドレスを公開しない一回限りの決済 QR です。金額を入力してすぐ発行でき、読み取った人が Pi で支払います。",
    authSample: "プレビュー",
    authNote: "一回限りの署名トークン入りの本物のセキュリティ QR です。ウォレットアドレスは表示されず、5 分で自動的に失効します。",
    walletType: "ウォレット種別", personal: "個人", corporate: "事業者",
    bizPlaceholder: "事業者名を入力してください", encodedQR: "エンコードQR",
    activate: "セキュリティ QR を発行",
    amountLabel: "請求金額 (π)", memoLabel: "決済メモ（任意）", memoPlaceholder: "例：12月利用料",
    newQr: "再発行", openPay: "スキャン決済画面を開く", copyLink: "決済リンクをコピー",
    linkCopied: "決済リンクをコピーしました。", copyFail: "コピーできませんでした。アドレスバーのリンクを長押ししてコピーしてください。",
    expiresIn: "有効期限まで", expired: "期限切れの QR です。再発行してください。",
    demoBadge: "体験用", demoNote: "体験用 QR — Pi Browser でログインして発行すると受取口座が自動で紐づきます。",
    liveBadge: "LIVE", liveNote: "Pi 認証に紐づいた本番のセキュリティ QR です。", payeeLabel: "受取アカウント",
    qrAlt: "スマートセキュリティ決済 QR", qrPlaceholder: "金額を入力し「セキュリティ QR を発行」を押すと、読み取り可能な本物の QR がここに表示されます。",
    amountError: "金額は 0.01 〜 10000 π の範囲で入力してください。", bizError: "事業者名を 2 文字以上入力してください。",
    issueFail: "QR を発行できませんでした。しばらくしてから再度お試しください。",
    partnership: "グローバルパートナーシップ",
    partnershipDesc: "グローバルパートナーシップのご提案を受け付けます。π ログイン後に送信できます。",
    partnerLead: "提案はサーバーに保存され、受付番号で確認できます。",
    corpName: "会社名", manager: "担当者", email: "メールアドレス", contact: "連絡先",
    vision: "提案内容", submit: "提案を送信",
    ticketLabel: "受付番号", propRequired: "会社名・担当者・メールまたは電話・提案内容（10文字以上）を入力してください。",
    propDoneAlert: "提案を受け付けました。受付番号でお問い合わせください。",
    propFailAlert: "送信できませんでした。しばらくしてからお試しください。",
    procedure: "Pi Network 参加ガイド", piJoinDesc: "世界中のパイオニアが一緒につくる Pi エコシステムに参加しましょう。",
    steps: [
      { t: "インストール", d: "公式アプリをダウンロードします。", links: { AOS: "https://minepi.com/#download", iOS: "https://minepi.com/#download" } },
      { t: "方法", d: "電話番号で続行を選択します。" },
      { t: "国", d: "South Korea(+82) を選択し、番号を入力します。" },
      { t: "パスワード", d: "大文字・小文字・数字を組み合わせます。" },
      { t: "プロフィール", d: "パスポートの名前と ID を入力します。" },
      { t: "招待コード（任意）", d: "既存のパイオニアの Pi ユーザー名です。入力するとその人の紹介チームに加わります。なくてもスキップして登録できます。下の欄をタップして確認し、入力してください。" },
      { t: "パスフレーズ", d: "24個の単語を紙に手書きして保管してください。(デジタル保存禁止)", warning: true },
      { t: "マイニング", d: "24時間ごとに雷のアイコンをタップします。" }
    ],
    devRecruitTitle: "Pi コアチーム開発者募集", devRecruitDesc: "Pi エコシステムを構築する公式グローバル開発者に参加してください。", devRecruitBtn: "確認して応募",
    copyPrompt: "クリックしてコピー", inviteReveal: "招待コードを表示してコピー（タップ）", copiedAlert: "招待コードがコピーされました！"
  },
  ES: {
    rookie: "NOVATO", pioneer: "PIONERO",
    assets: "ACTIVOS",
    accountHint: "Inicia sesión con π para ver tu saldo BEOM del libro mayor del servidor.",
    rookieBanner: "¿Nuevo en Pi Network? Guía de registro en 8 pasos y código de invitación",
    hubTitle: "Apps vinculadas a Kedheon.pi", hubDesc: "Seis apps con Kedheon — una sola cuenta π las conecta.",
    hubNote: "Las apps presentadas al hackathon Pi Next son Kedheon, FactFilter y Hangang. Civil, Vendor y XAEA12 son apps de extensión vinculadas que no se presentaron, por lo que se marcan como «Próximamente». El juego K Wolnambbong tampoco forma parte de la presentación, pero ya se puede probar gratis en la sección 06 de esta página.",
    piReassure: "Solo nombre de usuario y aprobación de pagos · nunca pide contraseña ni frase de 24 palabras · los pagos solo se ejecutan cuando tú los apruebas",
    apps: [
      { name: "Civil", role: "Misma cuenta Pi, un voto · 238 países", url: HUB_LINKS.civil },
      { name: "FactFilter", role: "Verificación de datos con fuentes primarias · registro de medios distorsionados", url: HUB_LINKS.factfilter },
      { name: "Hangang", role: "Economía real K · pase Pi para visitar Corea", url: HUB_LINKS.hangang },
      { name: "XAEA12", role: "Puntos de juego · regalos", url: HUB_LINKS.xaea12 },
      { name: "Vendor", role: "Trabajo · local · B2B, 238 países", url: HUB_LINKS.vendor }
    ],
    exchange: "PAGOS PI Y RECOMPENSAS POR CONTRIBUCIÓN",
    exchangeDesc: "Participa en pagos Pi y contribución al ecosistema y acumula BEOM en el libro mayor del servidor.",
    exList: [
      "1. Recompensas por contribución — una asistencia al día (+50 BEOM), ×1.5 con Kedheon.pi Pass",
      "2. Registro exacto — solo se guarda en el libro del servidor (beom_logs); la pantalla muestra el total",
      "3. Kedheon.pi Pass (30 días) — un pase para Kedheon · FactFilter · Hangang",
      "4. Apps vinculadas — una cuenta π en seis apps"
    ],
    convertTitle: "Bono de contribución al ecosistema",
    convertBtn: "RECLAMAR ASISTENCIA (+50 BEOM)",
    convDoneAlert: "Recompensa de asistencia +50 BEOM acreditada.",
    convAlreadyAlert: "La recompensa de hoy ya está acreditada. ¡Vuelve mañana!",
    convFailAlert: "No se pudo acreditar ahora. Inténtalo de nuevo en un momento.",
    auth: "QR DE SEGURIDAD INTELIGENTE",
    authDesc: "QR de pago de un solo uso que nunca expone la dirección de tu billetera. Introduce un importe, emítelo ahora y quien lo escanee paga en Pi.",
    authSample: "VISTA PREVIA",
    authNote: "QR de seguridad real con un token firmado de un solo uso. No se expone la dirección de la billetera y caduca automáticamente a los 5 minutos.",
    walletType: "Tipo de billetera", personal: "Personal", corporate: "Empresa",
    bizPlaceholder: "Introduce el nombre de la empresa", encodedQR: "QR Codificado",
    activate: "GENERAR QR DE SEGURIDAD",
    amountLabel: "IMPORTE (π)", memoLabel: "NOTA (OPCIONAL)", memoPlaceholder: "Ej.: cuota de diciembre",
    newQr: "EMITIR NUEVO", openPay: "ABRIR PANTALLA DE PAGO", copyLink: "COPIAR ENLACE DE PAGO",
    linkCopied: "Enlace de pago copiado.", copyFail: "No se pudo copiar. Mantén pulsado el enlace en la barra de direcciones para copiarlo.",
    expiresIn: "Caduca en", expired: "Este QR ha caducado. Emite uno nuevo.",
    demoBadge: "DEMO", demoNote: "QR de prueba: el vínculo real con el beneficiario se aplica al emitirlo tras iniciar sesión en Pi Browser.",
    liveBadge: "LIVE", liveNote: "QR de seguridad real vinculado a tu autenticación Pi.", payeeLabel: "Cuenta receptora",
    qrAlt: "QR de pago de seguridad inteligente", qrPlaceholder: "Introduce un importe y pulsa Generar QR de seguridad para ver aquí un QR real y escaneable.",
    amountError: "Introduce un importe entre 0.01 y 10000 π.", bizError: "Introduce un nombre de empresa de al menos 2 caracteres.",
    issueFail: "No se pudo emitir el QR. Inténtalo de nuevo en un momento.",
    partnership: "ALIANZA GLOBAL",
    partnershipDesc: "Envía una propuesta de negocio para alianzas globales. Inicia sesión con π para enviarla.",
    partnerLead: "La propuesta se guarda en el servidor; usa el número de recibo para seguimiento.",
    corpName: "Empresa", manager: "Responsable", email: "Correo", contact: "Teléfono",
    vision: "Detalles de la propuesta", submit: "ENVIAR PROPUESTA",
    ticketLabel: "N.º de recibo", propRequired: "Completa empresa, responsable, correo o teléfono y detalles (10+ caracteres).",
    propDoneAlert: "Propuesta recibida. Conserva el número de recibo.",
    propFailAlert: "No se pudo enviar. Inténtalo de nuevo en un momento.",
    procedure: "Comenzar con Pi Network", piJoinDesc: "Únete al ecosistema Pi que los pioneros de todo el mundo construyen juntos.",
    steps: [
      { t: "Instalar", d: "Descarga la aplicación oficial.", links: { AOS: "https://minepi.com/#download", iOS: "https://minepi.com/#download" } },
      { t: "Método", d: "Selecciona 'Continuar con número'." },
      { t: "País", d: "Selecciona South Korea (+82) e ingresa tu número." },
      { t: "Contraseña", d: "Combina mayúsculas, minúsculas y números." },
      { t: "Perfil", d: "Ingresa el nombre del pasaporte y el ID." },
      { t: "Código (opcional)", d: "Es el nombre de usuario de Pi de un pionero. Al ingresarlo te une a su equipo de referidos; también puedes omitirlo. Toca el cuadro de abajo para verlo." },
      { t: "Frase", d: "Escribe 24 palabras en papel. (NO guardar en digital por riesgo de hackeo)", warning: true },
      { t: "Minería", d: "Toca el rayo cada 24 h." }
    ],
    devRecruitTitle: "Reclutamiento del Core Team", devRecruitDesc: "Únete a los desarrolladores oficiales de Pi.", devRecruitBtn: "REVISAR Y APLICAR",
    copyPrompt: "Clic para copiar", copiedAlert: "¡Código copiado!", inviteReveal: "Ver y copiar el código (toca aquí)"
  },
  VN: {
    rookie: "NGƯỜI MỚI", pioneer: "TIÊN PHONG",
    assets: "TÀI SẢN",
    accountHint: "Đăng nhập bằng π để xem số dư BEOM từ sổ cái máy chủ.",
    rookieBanner: "Lần đầu dùng Pi Network? Hướng dẫn đăng ký 8 bước & mã mời",
    hubTitle: "Ứng dụng liên kết Kedheon.pi", hubDesc: "Sáu ứng dụng cùng Kedheon — một tài khoản π dùng chung.",
    hubNote: "Ba ứng dụng nộp cho hackathon Pi Next là Kedheon, FactFilter và Hangang. Civil, Vendor và XAEA12 là ứng dụng mở rộng liên kết chưa nộp nên được ghi là ‘Sắp ra mắt’. Trò chơi K Wolnambbong cũng không nằm trong hồ sơ dự thi, nhưng bạn có thể chơi miễn phí ngay ở mục 06 trên trang này.",
    piReassure: "Chỉ dùng tên người dùng và phê duyệt thanh toán · không bao giờ hỏi mật khẩu hay cụm từ 24 từ · giao dịch chỉ chạy khi bạn tự duyệt",
    apps: [
      { name: "Civil", role: "Cùng tài khoản Pi, 1 phiếu · 238 quốc gia", url: HUB_LINKS.civil },
      { name: "FactFilter", role: "Kiểm chứng dữ kiện từ nguồn sơ cấp · sổ cái báo chí sai lệch", url: HUB_LINKS.factfilter },
      { name: "Hangang", role: "Kinh tế thực K · thẻ Pi du lịch Hàn", url: HUB_LINKS.hangang },
      { name: "XAEA12", role: "Điểm game · tặng quà", url: HUB_LINKS.xaea12 },
      { name: "Vendor", role: "Nhân lực · địa phương · B2B, 238 quốc gia", url: HUB_LINKS.vendor }
    ],
    exchange: "THANH TOÁN PI & THƯỞNG ĐÓNG GÓP",
    exchangeDesc: "Tham gia thanh toán Pi và đóng góp hệ sinh thái, tích lũy BEOM trong sổ cái máy chủ.",
    exList: [
      "1. Thưởng đóng góp — một lần điểm danh mỗi ngày (+50 BEOM), ×1.5 với Kedheon.pi Pass",
      "2. Ghi nhận chính xác — chỉ lưu trong sổ cái máy chủ (beom_logs); màn hình hiển thị tổng",
      "3. Kedheon.pi Pass (30 ngày) — một thẻ cho Kedheon · FactFilter · Hangang",
      "4. Ứng dụng liên kết — một tài khoản π cho sáu ứng dụng"
    ],
    convertTitle: "Thưởng đóng góp hệ sinh thái",
    convertBtn: "NHẬN THƯỞNG ĐIỂM DANH (+50 BEOM)",
    convDoneAlert: "Đã cộng thưởng điểm danh +50 BEOM.",
    convAlreadyAlert: "Hôm nay đã nhận thưởng điểm danh. Mai quay lại nhé!",
    convFailAlert: "Chưa thể cộng thưởng. Vui lòng thử lại sau.",
    auth: "MÃ QR BẢO MẬT",
    authDesc: "QR thanh toán dùng một lần, không lộ địa chỉ ví. Nhập số tiền và phát hành ngay; người quét sẽ trả bằng Pi.",
    authSample: "XEM TRƯỚC",
    authNote: "QR bảo mật thật chứa mã ký dùng một lần. Không lộ địa chỉ ví và tự hết hạn sau 5 phút.",
    walletType: "Loại ví", personal: "Cá nhân", corporate: "Doanh nghiệp",
    bizPlaceholder: "Nhập tên doanh nghiệp", encodedQR: "QR Mã hóa",
    activate: "TẠO QR BẢO MẬT",
    amountLabel: "SỐ TIỀN (π)", memoLabel: "GHI CHÚ (TÙY CHỌN)", memoPlaceholder: "Ví dụ: phí tháng 12",
    newQr: "PHÁT HÀNH MỚI", openPay: "MỞ TRANG THANH TOÁN QUÉT", copyLink: "SAO CHÉP LIÊN KẾT",
    linkCopied: "Đã sao chép liên kết thanh toán.", copyFail: "Không sao chép được. Nhấn giữ liên kết trên thanh địa chỉ để sao chép.",
    expiresIn: "Còn lại", expired: "QR đã hết hạn. Hãy phát hành QR mới.",
    demoBadge: "DÙNG THỬ", demoNote: "QR dùng thử — liên kết người nhận thật được áp dụng tự động khi phát hành sau khi đăng nhập Pi Browser.",
    liveBadge: "LIVE", liveNote: "QR bảo mật thật đã liên kết xác thực Pi của bạn.", payeeLabel: "Tài khoản nhận",
    qrAlt: "QR thanh toán bảo mật", qrPlaceholder: "Nhập số tiền và nhấn Tạo QR bảo mật để thấy QR thật có thể quét tại đây.",
    amountError: "Nhập số tiền từ 0.01 đến 10000 π.", bizError: "Nhập tên doanh nghiệp từ 2 ký tự.",
    issueFail: "Không thể phát hành QR. Vui lòng thử lại sau.",
    partnership: "ĐỐI TÁC TOÀN CẦU",
    partnershipDesc: "Gửi đề xuất kinh doanh cho hợp tác toàn cầu. Đăng nhập bằng π để gửi.",
    partnerLead: "Đề xuất được lưu trên máy chủ; dùng mã tiếp nhận để theo dõi.",
    corpName: "Công ty", manager: "Người phụ trách", email: "Email", contact: "Điện thoại",
    vision: "Nội dung đề xuất", submit: "GỬI ĐỀ XUẤT",
    ticketLabel: "Mã tiếp nhận", propRequired: "Vui lòng nhập công ty, người phụ trách, email hoặc điện thoại, nội dung (10+ ký tự).",
    propDoneAlert: "Đã tiếp nhận đề xuất. Hãy giữ mã tiếp nhận.",
    propFailAlert: "Gửi không thành công. Vui lòng thử lại sau.",
    procedure: "Bắt đầu với Pi Network", piJoinDesc: "Tham gia hệ sinh thái Pi do các Pioneer trên toàn thế giới cùng xây dựng.",
    steps: [
      { t: "Cài đặt", d: "Tải ứng dụng chính thức.", links: { AOS: "https://minepi.com/#download", iOS: "https://minepi.com/#download" } },
      { t: "Phương thức", d: "Chọn 'Tiếp tục với số điện thoại'." },
      { t: "Quốc gia", d: "Chọn South Korea (+82) và nhập số." },
      { t: "Mật khẩu", d: "Kết hợp chữ hoa, chữ thường và số." },
      { t: "Hồ sơ", d: "Nhập tên hộ chiếu và ID." },
      { t: "Mã mời (không bắt buộc)", d: "Đây là tên người dùng Pi của một Pioneer. Nhập vào sẽ nối bạn với nhóm giới thiệu của họ; có thể bỏ qua. Nhấn ô bên dưới để xem mã." },
      { t: "Cụm mật khẩu", d: "Ghi 24 từ ra giấy. (Không lưu kỹ thuật số để tránh bị hack)", warning: true },
      { t: "Khai thác", d: "Nhấn nút tia sét mỗi 24 giờ." }
    ],
    devRecruitTitle: "Tuyển dụng Nhà phát triển Pi", devRecruitDesc: "Tham gia nhóm phát triển xây dựng hệ sinh thái Pi.", devRecruitBtn: "KIỂM TRA & ỨNG TUYỂN",
    copyPrompt: "Nhấn để sao chép", inviteReveal: "Xem và sao chép mã mời (nhấn)", copiedAlert: "Đã sao chép mã mời!"
  },
  FR: {
    rookie: "NOVICE", pioneer: "PIONNIER",
    assets: "ACTIFS",
    accountHint: "Connectez-vous avec π pour voir votre solde BEOM du registre serveur.",
    rookieBanner: "Nouveau sur Pi Network ? Guide d'inscription en 8 étapes et code d'invitation",
    hubTitle: "Applications liées à Kedheon.pi", hubDesc: "Six applications avec Kedheon — un seul compte π les relie.",
    hubNote: "Les applications soumises au hackathon Pi Next sont Kedheon, FactFilter et Hangang. Civil, Vendor et XAEA12 sont des applications d’extension liées qui n’ont pas été soumises, elles portent donc la mention « Bientôt disponible ». Le jeu K Wolnambbong ne fait pas non plus partie de la soumission, mais il est ouvert en essai gratuit dans la section 06 ci-dessous.",
    piReassure: "Nom d’utilisateur et approbation des paiements uniquement · ne demande jamais de mot de passe ni de phrase de 24 mots · les paiements ne s’exécutent que lorsque vous les approuvez",
    apps: [
      { name: "Civil", role: "Même compte Pi, 1 vote · 238 pays", url: HUB_LINKS.civil },
      { name: "FactFilter", role: "Vérification par sources primaires · registre des médias déformés", url: HUB_LINKS.factfilter },
      { name: "Hangang", role: "Économie réelle K · pass Pi pour la Corée", url: HUB_LINKS.hangang },
      { name: "XAEA12", role: "Points de jeu · cadeaux", url: HUB_LINKS.xaea12 },
      { name: "Vendor", role: "Travail · local · B2B, 238 pays", url: HUB_LINKS.vendor }
    ],
    exchange: "PAIEMENTS PI & RÉCOMPENSES DE CONTRIBUTION",
    exchangeDesc: "Participez aux paiements Pi et à la contribution à l'écosystème, et cumulez des BEOM dans le registre serveur.",
    exList: [
      "1. Récompenses de contribution — une présence par jour (+50 BEOM), ×1,5 avec Kedheon.pi Pass",
      "2. Comptage exact — enregistré uniquement dans le registre serveur (beom_logs) ; l'écran affiche le total",
      "3. Kedheon.pi Pass (30 jours) — un pass pour Kedheon · FactFilter · Hangang",
      "4. Applications liées — un compte π sur six applications"
    ],
    convertTitle: "Bonus de contribution",
    convertBtn: "RÉCUPÉRER LA RÉCOMPENSE (+50 BEOM)",
    convDoneAlert: "Récompense de présence +50 BEOM créditée.",
    convAlreadyAlert: "La récompense du jour est déjà créditée. Revenez demain !",
    convFailAlert: "Crédit impossible pour l'instant. Réessayez bientôt.",
    auth: "QR DE SÉCURITÉ",
    authDesc: "Un QR de paiement à usage unique qui n’expose jamais l’adresse du portefeuille. Saisissez un montant, émettez-le et la personne qui le scanne paie en Pi.",
    authSample: "APERÇU",
    authNote: "Un vrai QR de sécurité contenant un jeton signé à usage unique. Aucune adresse de portefeuille n’est exposée ; il expire automatiquement après 5 minutes.",
    walletType: "Type de portefeuille", personal: "Personnel", corporate: "Entreprise",
    bizPlaceholder: "Saisissez le nom de l’entreprise", encodedQR: "QR Encodé",
    activate: "GÉNÉRER LE QR DE SÉCURITÉ",
    amountLabel: "MONTANT (π)", memoLabel: "NOTE (FACULTATIF)", memoPlaceholder: "Ex. : abonnement de décembre",
    newQr: "ÉMETTRE À NOUVEAU", openPay: "OUVRIR L’ÉCRAN DE PAIEMENT", copyLink: "COPIER LE LIEN DE PAIEMENT",
    linkCopied: "Lien de paiement copié.", copyFail: "Copie impossible. Appuyez longuement sur le lien dans la barre d’adresse pour le copier.",
    expiresIn: "Expire dans", expired: "Ce QR a expiré. Émettez-en un nouveau.",
    demoBadge: "DÉMO", demoNote: "QR de démo — le lien bénéficiaire réel s’applique automatiquement lors d’une émission après connexion via Pi Browser.",
    liveBadge: "LIVE", liveNote: "QR de sécurité réel lié à votre authentification Pi.", payeeLabel: "Compte bénéficiaire",
    qrAlt: "QR de paiement sécurisé", qrPlaceholder: "Saisissez un montant et appuyez sur Générer le QR de sécurité pour afficher ici un vrai QR scannable.",
    amountError: "Saisissez un montant entre 0,01 et 10 000 π.", bizError: "Saisissez un nom d’entreprise d’au moins 2 caractères.",
    issueFail: "Impossible d’émettre le QR. Réessayez dans un instant.",
    partnership: "PARTENARIAT MONDIAL",
    partnershipDesc: "Déposez une proposition commerciale de partenariat mondial. Connectez-vous avec π pour envoyer.",
    partnerLead: "La proposition est enregistrée sur notre serveur ; gardez le numéro de reçu.",
    corpName: "Entreprise", manager: "Responsable", email: "E-mail", contact: "Téléphone",
    vision: "Détails de la proposition", submit: "SOUMETTRE",
    ticketLabel: "N° de reçu", propRequired: "Renseignez entreprise, responsable, e-mail ou téléphone et détails (10+ caractères).",
    propDoneAlert: "Proposition reçue. Conservez le numéro de reçu.",
    propFailAlert: "Envoi impossible. Réessayez bientôt.",
    procedure: "Débuter avec Pi Network", piJoinDesc: "Rejoignez l’écosystème Pi que les Pioneers du monde entier construisent ensemble.",
    steps: [
      { t: "Installer", d: "Téléchargez l'application officielle.", links: { AOS: "https://minepi.com/#download", iOS: "https://minepi.com/#download" } },
      { t: "Méthode", d: "Sélectionnez 'Continuer avec le numéro'." },
      { t: "Pays", d: "Sélectionnez South Korea (+82) et entrez votre numéro." },
      { t: "Mot de passe", d: "Combinez majuscules, minuscules et chiffres." },
      { t: "Profil", d: "Entrez votre nom et ID." },
      { t: "Code d'invitation (facultatif)", d: "C'est le nom d'utilisateur Pi d'un Pioneer. Le saisir vous rattache à son équipe de parrainage ; vous pouvez aussi l'ignorer. Touchez la case ci-dessous pour l'afficher." },
      { t: "Phrase secrète", d: "Écrivez 24 mots sur papier. (Ne pas sauvegarder numériquement)", warning: true },
      { t: "Minage", d: "Appuyez sur l'éclair toutes les 24 h." }
    ],
    devRecruitTitle: "Recrutement Core Team Pi", devRecruitDesc: "Rejoignez les développeurs mondiaux officiels.", devRecruitBtn: "POSTULER",
    copyPrompt: "Cliquez pour copier", inviteReveal: "Afficher et copier le code (toucher)", copiedAlert: "Code copié !"
  },
  PT: {
    rookie: "NOVATO", pioneer: "PIONEIRO",
    assets: "ATIVOS",
    accountHint: "Entre com π para ver seu saldo BEOM do livro-razão do servidor.",
    rookieBanner: "Novo no Pi Network? Guia de cadastro em 8 passos e código de convite",
    hubTitle: "Apps vinculados ao Kedheon.pi", hubDesc: "Seis apps com Kedheon — uma conta π conecta todas.",
    hubNote: "As apps enviadas ao hackathon Pi Next são Kedheon, FactFilter e Hangang. Civil, Vendor e XAEA12 são apps de extensão vinculadas que não foram enviadas, por isso aparecem como ‘Em breve’. O jogo K Wolnambbong também não faz parte do envio, mas já pode ser experimentado grátis na seção 06 abaixo.",
    piReassure: "Apenas nome de usuário e aprovação de pagamentos · nunca pede senha nem frase de 24 palavras · os pagamentos só ocorrem quando você aprova",
    apps: [
      { name: "Civil", role: "Mesma conta Pi, 1 voto · 238 países", url: HUB_LINKS.civil },
      { name: "FactFilter", role: "Checagem por fontes primárias · registro de mídia distorcida", url: HUB_LINKS.factfilter },
      { name: "Hangang", role: "Economia real K · passe Pi para a Coreia", url: HUB_LINKS.hangang },
      { name: "XAEA12", role: "Pontos de jogo · presentes", url: HUB_LINKS.xaea12 },
      { name: "Vendor", role: "Trabalho · local · B2B, 238 países", url: HUB_LINKS.vendor }
    ],
    exchange: "PAGAMENTOS PI & RECOMPENSAS DE CONTRIBUIÇÃO",
    exchangeDesc: "Participe de pagamentos Pi e contribuição ao ecossistema e acumule BEOM no livro-razão do servidor.",
    exList: [
      "1. Recompensas de contribuição — uma presença por dia (+50 BEOM), ×1,5 com Kedheon.pi Pass",
      "2. Contagem exata — só no livro do servidor (beom_logs); a tela mostra o total",
      "3. Kedheon.pi Pass (30 dias) — um passe para Kedheon · FactFilter · Hangang",
      "4. Apps vinculados — uma conta π em seis apps"
    ],
    convertTitle: "Bônus de contribuição",
    convertBtn: "RESGATAR PRESENÇA (+50 BEOM)",
    convDoneAlert: "Recompensa de presença +50 BEOM creditada.",
    convAlreadyAlert: "A recompensa de hoje já foi creditada. Volte amanhã!",
    convFailAlert: "Não foi possível creditar agora. Tente novamente em breve.",
    auth: "QR DE SEGURANÇA",
    authDesc: "Um QR de pagamento de uso único que nunca expõe o endereço da carteira. Informe um valor, emita agora e quem escanear paga em Pi.",
    authSample: "PRÉVIA",
    authNote: "QR de segurança real com token assinado de uso único. Nenhum endereço de carteira é exposto e ele expira automaticamente após 5 minutos.",
    walletType: "Tipo de carteira", personal: "Pessoal", corporate: "Empresa",
    bizPlaceholder: "Informe o nome da empresa", encodedQR: "QR Codificado",
    activate: "GERAR QR DE SEGURANÇA",
    amountLabel: "VALOR (π)", memoLabel: "OBSERVAÇÃO (OPCIONAL)", memoPlaceholder: "Ex.: mensalidade de dezembro",
    newQr: "EMITIR NOVO", openPay: "ABRIR TELA DE PAGAMENTO", copyLink: "COPIAR LINK DE PAGAMENTO",
    linkCopied: "Link de pagamento copiado.", copyFail: "Não foi possível copiar. Pressione e segure o link na barra de endereços para copiar.",
    expiresIn: "Expira em", expired: "Este QR expirou. Emita um novo.",
    demoBadge: "DEMO", demoNote: "QR de teste — o vínculo real com o beneficiário é aplicado ao emitir após entrar no Pi Browser.",
    liveBadge: "LIVE", liveNote: "QR de segurança real vinculado à sua autenticação Pi.", payeeLabel: "Conta recebedora",
    qrAlt: "QR de pagamento seguro", qrPlaceholder: "Informe um valor e toque em Gerar QR de segurança para ver aqui um QR real e escaneável.",
    amountError: "Informe um valor entre 0.01 e 10000 π.", bizError: "Informe um nome de empresa com pelo menos 2 caracteres.",
    issueFail: "Não foi possível emitir o QR. Tente novamente em instantes.",
    partnership: "PARCERIA GLOBAL",
    partnershipDesc: "Envie uma proposta comercial de parceria global. Entre com π para enviar.",
    partnerLead: "A proposta é guardada no servidor; use o número de recibo para acompanhar.",
    corpName: "Empresa", manager: "Responsável", email: "E-mail", contact: "Telefone",
    vision: "Detalhes da proposta", submit: "ENVIAR PROPOSTA",
    ticketLabel: "N.º do recibo", propRequired: "Preencha empresa, responsável, e-mail ou telefone e detalhes (10+ caracteres).",
    propDoneAlert: "Proposta recebida. Guarde o número do recibo.",
    propFailAlert: "Não foi possível enviar. Tente novamente em breve.",
    procedure: "Começar com Pi Network", piJoinDesc: "Junte-se ao ecossistema Pi que os pioneiros do mundo todo constroem juntos.",
    steps: [
      { t: "Instalar", d: "Baixe o aplicativo oficial.", links: { AOS: "https://minepi.com/#download", iOS: "https://minepi.com/#download" } },
      { t: "Método", d: "Selecione 'Continuar com número'." },
      { t: "País", d: "Selecione South Korea (+82) e insira seu número." },
      { t: "Senha", d: "Combine maiúsculas, minúsculas e números." },
      { t: "Perfil", d: "Insira nome e ID." },
      { t: "Código (opcional)", d: "É o nome de usuário Pi de um pioneiro. Ao inserir, você entra na equipe de indicação dele; também pode pular. Toque no quadro abaixo para ver o código." },
      { t: "Frase secreta", d: "Escreva 24 palavras no papel.", warning: true },
      { t: "Mineração", d: "Toque no raio a cada 24 h." }
    ],
    devRecruitTitle: "Recrutamento Core Team", devRecruitDesc: "Junte-se aos desenvolvedores globais.", devRecruitBtn: "CANDIDATAR-SE",
    copyPrompt: "Clique para copiar", inviteReveal: "Ver e copiar o código (toque)", copiedAlert: "Código copiado!"
  },
  RU: {
    rookie: "НОВИЧОК", pioneer: "ПИОНЕР",
    assets: "АКТИВЫ",
    accountHint: "Войдите через π, чтобы увидеть баланс BEOM из серверного реестра.",
    rookieBanner: "Впервые в Pi Network? Пошаговая инструкция из 8 шагов и код приглашения",
    hubTitle: "Приложения Kedheon.pi", hubDesc: "Шесть приложений с Kedheon — один аккаунт π связывает все.",
    hubNote: "В хакатон Pi Next поданы три приложения: Kedheon, FactFilter и Hangang. Civil, Vendor и XAEA12 — связанные расширения, которые не подавались, поэтому отмечены как «Скоро». Игра Wolnambbong тоже не входит в заявку, но уже доступна бесплатно в разделе 06 ниже.",
    piReassure: "Только имя пользователя и подтверждение платежей · пароль и фразу из 24 слов не запрашиваем · платёж проходит только после вашего подтверждения",
    apps: [
      { name: "Civil", role: "Один аккаунт Pi — один голос · 238 стран", url: HUB_LINKS.civil },
      { name: "FactFilter", role: "Проверка фактов по первоисточникам · реестр искажений", url: HUB_LINKS.factfilter },
      { name: "Hangang", role: "Реальная экономика К · пропуск Pi в Корею", url: HUB_LINKS.hangang },
      { name: "XAEA12", role: "Игровые баллы · подарки", url: HUB_LINKS.xaea12 },
      { name: "Vendor", role: "Труд · локально · B2B, 238 стран", url: HUB_LINKS.vendor }
    ],
    exchange: "ПЛАТЕЖИ PI И НАГРАДЫ ЗА ВКЛАД",
    exchangeDesc: "Участвуйте в платежах Pi и вкладе в экосистему — награды BEOM пишутся в серверный реестр.",
    exList: [
      "1. Награды за вклад — одно посещение в день (+50 BEOM), ×1,5 с Kedheon.pi Pass",
      "2. Точный учёт — только в серверном реестре (beom_logs); экран показывает итог",
      "3. Kedheon.pi Pass (30 дней) — пропуск в Kedheon · FactFilter · Hangang",
      "4. Приложения Kedheon.pi — один аккаунт π на шесть приложений"
    ],
    convertTitle: "Бонус за вклад в экосистему",
    convertBtn: "ПОЛУЧИТЬ НАГРАДУ (+50 BEOM)",
    convDoneAlert: "Награда за посещение +50 BEOM начислена.",
    convAlreadyAlert: "Награда за сегодня уже начислена. Вернитесь завтра!",
    convFailAlert: "Сейчас начислить не удалось. Повторите позже.",
    auth: "БЕЗОПАСНЫЙ QR",
    authDesc: "Одноразовый платёжный QR, не раскрывающий адрес кошелька. Укажите сумму и выпустите QR — сканирующий платит в Pi.",
    authSample: "ПРОСМОТР",
    authNote: "Настоящий защищённый QR с одноразовым подписанным токеном. Адрес кошелька не раскрывается, срок действия — 5 минут.",
    walletType: "Тип кошелька", personal: "Личный", corporate: "Бизнес",
    bizPlaceholder: "Введите название организации", encodedQR: "Закодированный QR",
    activate: "СОЗДАТЬ ЗАЩИЩЁННЫЙ QR",
    amountLabel: "СУММА (π)", memoLabel: "ПРИМЕЧАНИЕ (НЕОБЯЗ.)", memoPlaceholder: "Например: взнос за декабрь",
    newQr: "ВЫПУСТИТЬ НОВЫЙ", openPay: "ОТКРЫТЬ ЭКРАН ОПЛАТЫ", copyLink: "СКОПИРОВАТЬ ССЫЛКУ",
    linkCopied: "Ссылка на оплату скопирована.", copyFail: "Не удалось скопировать. Нажмите и удерживайте ссылку в адресной строке.",
    expiresIn: "Осталось", expired: "Срок действия QR истёк. Выпустите новый.",
    demoBadge: "ТЕСТ", demoNote: "Тестовый QR — реальная привязка получателя применяется при выпуске после входа в Pi Browser.",
    liveBadge: "LIVE", liveNote: "Настоящий защищённый QR, привязанный к вашей аутентификации Pi.", payeeLabel: "Счёт получателя",
    qrAlt: "Защищённый платёжный QR", qrPlaceholder: "Укажите сумму и нажмите «Создать защищённый QR», чтобы увидеть здесь настоящий QR для сканирования.",
    amountError: "Укажите сумму от 0,01 до 10 000 π.", bizError: "Введите название организации не короче 2 символов.",
    issueFail: "Не удалось выпустить QR. Повторите попытку позже.",
    partnership: "ГЛОБАЛЬНОЕ ПАРТНЁРСТВО",
    partnershipDesc: "Отправьте деловое предложение о глобальном партнёрстве. Войдите через π.",
    partnerLead: "Предложение сохраняется на сервере; используйте номер для связи.",
    corpName: "Компания", manager: "Ответственный", email: "E-mail", contact: "Телефон",
    vision: "Детали предложения", submit: "ОТПРАВИТЬ",
    ticketLabel: "Номер заявки", propRequired: "Заполните компанию, ответственного, e-mail или телефон и детали (10+ символов).",
    propDoneAlert: "Предложение получено. Сохраните номер заявки.",
    propFailAlert: "Отправить не удалось. Повторите позже.",
    procedure: "Начало работы с Pi Network", piJoinDesc: "Присоединяйтесь к экосистеме Pi, которую вместе строят пионеры по всему миру.",
    steps: [
      { t: "Установка", d: "Скачайте официальное приложение.", links: { AOS: "https://minepi.com/#download", iOS: "https://minepi.com/#download" } },
      { t: "Метод", d: "Выберите 'Продолжить с номером'." },
      { t: "Страна", d: "Выберите South Korea (+82) и введите номер." },
      { t: "Пароль", d: "Смешайте заглавные, строчные буквы и цифры." },
      { t: "Профиль", d: "Введите имя по паспорту и ID." },
      { t: "Код приглашения (необязательно)", d: "Это имя пользователя Pi действующего пионера. Введя его, вы попадёте в его реферальную команду; можно и пропустить. Нажмите на поле ниже, чтобы увидеть код." },
      { t: "Фраза", d: "Запишите 24 слова на бумаге.", warning: true },
      { t: "Майнинг", d: "Нажимайте молнию каждые 24 ч." }
    ],
    devRecruitTitle: "Набор Core Team", devRecruitDesc: "Присоединяйтесь к разработчикам.", devRecruitBtn: "ПОДАТЬ ЗАЯВКУ",
    copyPrompt: "Копировать", inviteReveal: "Показать и скопировать код (нажмите)", copiedAlert: "Скопировано!"
  },
  ID: {
    rookie: "PEMULA", pioneer: "PELOPOR",
    assets: "ASET",
    accountHint: "Masuk dengan π untuk melihat saldo BEOM dari buku besar server.",
    rookieBanner: "Baru di Pi Network? Panduan daftar 8 langkah & kode undangan",
    hubTitle: "Aplikasi Terhubung Kedheon.pi", hubDesc: "Enam aplikasi bersama Kedheon — satu akun π menghubungkan semuanya.",
    hubNote: "Aplikasi yang diajukan ke hackathon Pi Next adalah Kedheon, FactFilter, dan Hangang. Civil, Vendor, dan XAEA12 adalah aplikasi ekstensi tertaut yang tidak diajukan, sehingga ditandai ‘Segera hadir’. Permainan K Wolnambbong juga bukan bagian dari pengajuan, tetapi sudah bisa dimainkan gratis di bagian 06 di bawah.",
    piReassure: "Hanya nama pengguna dan persetujuan pembayaran · tidak pernah meminta kata sandi atau frasa 24 kata · pembayaran hanya berjalan saat Anda menyetujuinya",
    apps: [
      { name: "Civil", role: "Akun Pi yang sama, 1 suara · 238 negara", url: HUB_LINKS.civil },
      { name: "FactFilter", role: "Cek fakta sumber primer · catatan media menyimpang", url: HUB_LINKS.factfilter },
      { name: "Hangang", role: "Ekonomi nyata K · pas Pi untuk Korea", url: HUB_LINKS.hangang },
      { name: "XAEA12", role: "Poin game · hadiah", url: HUB_LINKS.xaea12 },
      { name: "Vendor", role: "Tenaga kerja · lokal · B2B, 238 negara", url: HUB_LINKS.vendor }
    ],
    exchange: "PEMBAYARAN PI & HADIAH KONTRIBUSI",
    exchangeDesc: "Ikut pembayaran Pi dan kontribusi ekosistem, kumpulkan BEOM di buku besar server.",
    exList: [
      "1. Hadiah kontribusi — satu kehadiran per hari (+50 BEOM), ×1,5 dengan Kedheon.pi Pass",
      "2. Pencatatan tepat — hanya di buku server (beom_logs); layar menampilkan total",
      "3. Kedheon.pi Pass (30 hari) — satu pas untuk Kedheon · FactFilter · Hangang",
      "4. Aplikasi terhubung — satu akun π untuk enam aplikasi"
    ],
    convertTitle: "Bonus kontribusi ekosistem",
    convertBtn: "KLAIM HADIAH KEHADIRAN (+50 BEOM)",
    convDoneAlert: "Hadiah kehadiran +50 BEOM sudah ditambahkan.",
    convAlreadyAlert: "Hadiah hari ini sudah diklaim. Kembali besok!",
    convFailAlert: "Belum bisa menambahkan. Coba lagi nanti.",
    auth: "QR AMAN",
    authDesc: "QR pembayaran sekali pakai yang tidak pernah membuka alamat dompet. Masukkan jumlah, terbitkan sekarang, dan pemindai membayar dengan Pi.",
    authSample: "PRATINJAU",
    authNote: "QR keamanan asli dengan token bertanda tangan sekali pakai. Alamat dompet tidak dibuka dan QR kedaluwarsa otomatis setelah 5 menit.",
    walletType: "Jenis dompet", personal: "Pribadi", corporate: "Usaha",
    bizPlaceholder: "Masukkan nama usaha", encodedQR: "QR Enkode",
    activate: "BUAT QR KEAMANAN",
    amountLabel: "JUMLAH (π)", memoLabel: "CATATAN (OPSIONAL)", memoPlaceholder: "Contoh: iuran Desember",
    newQr: "TERBITKAN BARU", openPay: "BUKA LAYAR PEMBAYARAN PINDAI", copyLink: "SALIN TAUTAN PEMBAYARAN",
    linkCopied: "Tautan pembayaran disalin.", copyFail: "Tidak dapat menyalin. Tekan lama tautan di bilah alamat untuk menyalin.",
    expiresIn: "Berakhir dalam", expired: "QR ini sudah kedaluwarsa. Terbitkan yang baru.",
    demoBadge: "UJI COBA", demoNote: "QR uji coba — tautan penerima sebenarnya diterapkan otomatis saat diterbitkan setelah masuk dengan Pi Browser.",
    liveBadge: "LIVE", liveNote: "QR keamanan asli yang terhubung ke autentikasi Pi Anda.", payeeLabel: "Akun penerima",
    qrAlt: "QR pembayaran keamanan", qrPlaceholder: "Masukkan jumlah lalu tekan Buat QR Keamanan untuk melihat QR asli yang dapat dipindai di sini.",
    amountError: "Masukkan jumlah antara 0.01 dan 10000 π.", bizError: "Masukkan nama usaha minimal 2 karakter.",
    issueFail: "Gagal menerbitkan QR. Coba lagi sebentar lagi.",
    partnership: "KEMITRAAN GLOBAL",
    partnershipDesc: "Kirim proposal bisnis untuk kemitraan global. Masuk dengan π untuk mengirim.",
    partnerLead: "Proposal disimpan di server; gunakan nomor tanda terima untuk menindaklanjuti.",
    corpName: "Perusahaan", manager: "Penanggung jawab", email: "Email", contact: "Telepon",
    vision: "Detail proposal", submit: "KIRIM PROPOSAL",
    ticketLabel: "No. tanda terima", propRequired: "Isi perusahaan, penanggung jawab, email atau telepon, dan detail (10+ karakter).",
    propDoneAlert: "Proposal diterima. Simpan nomor tanda terima.",
    propFailAlert: "Gagal mengirim. Coba lagi nanti.",
    procedure: "Mulai dengan Pi Network", piJoinDesc: "Bergabunglah dengan ekosistem Pi yang dibangun bersama oleh para Pioneer di seluruh dunia.",
    steps: [
      { t: "Instal", d: "Unduh aplikasi resmi.", links: { AOS: "https://minepi.com/#download", iOS: "https://minepi.com/#download" } },
      { t: "Metode", d: "Pilih 'Lanjutkan dengan nomor'." },
      { t: "Negara", d: "Pilih South Korea (+82) dan masukkan nomor." },
      { t: "Sandi", d: "Gabungkan huruf besar, kecil dan angka." },
      { t: "Profil", d: "Masukkan nama paspor dan ID." },
      { t: "Kode (opsional)", d: "Ini nama pengguna Pi seorang Pioneer. Memasukkannya menghubungkan Anda ke tim rujukannya; boleh juga dilewati. Ketuk kotak di bawah untuk melihat kodenya." },
      { t: "Frasa", d: "Tulis 24 kata di kertas.", warning: true },
      { t: "Menambang", d: "Ketuk petir setiap 24 jam." }
    ],
    devRecruitTitle: "Rekrutmen Core Team", devRecruitDesc: "Bergabunglah dengan pengembang.", devRecruitBtn: "DAFTAR",
    copyPrompt: "Klik untuk menyalin", inviteReveal: "Lihat & salin kode (ketuk)", copiedAlert: "Kode tersalin!"
  }
};

// Keep <html lang> aligned with the language the visitor actually picked, and shield brand
// names / proper nouns from browser auto-translation (Chrome would turn "ohsangjo" into a
// surname). Words matching these tokens are rendered inside translate="no" spans.
const LANG_TAG: Record<Lang, string> = {
  KR: 'ko', EN: 'en', CN: 'zh', JP: 'ja', ES: 'es', VN: 'vi', FR: 'fr', PT: 'pt', RU: 'ru', ID: 'id'
};
const NO_TRANSLATE_TOKENS = ['ohsangjo', 'KEDHEON', 'CIVIL', 'FACTFILTER', 'HANGANG', 'XAEA12', 'VENDOR', 'BEOM', 'KYC', 'PI', 'Pi', 'ROOKIE', 'PIONEER'];
const NO_TRANSLATE_RE = new RegExp(`\\b(${NO_TRANSLATE_TOKENS.join('|')})\\b`, 'g');

const SafeText = ({ text }: { text: string }) => (
  <>
    {(text || '').split(NO_TRANSLATE_RE).map((part, i) =>
      NO_TRANSLATE_TOKENS.includes(part) ? (
        <span key={i} translate="no" className="notranslate">{part}</span>
      ) : (
        <React.Fragment key={i}>{part}</React.Fragment>
      )
    )}
  </>
);

const SectionHeader = ({ no, title, desc, id, variant }: { no: string; title: React.ReactNode; desc: React.ReactNode; id?: string; variant?: 'card' | 'editorial' }) => (
  <SectionHead
    id={id}
    no={no}
    variant={variant}
    title={typeof title === 'string' ? <SafeText text={title} /> : title}
    desc={typeof desc === 'string' ? <SafeText text={desc} /> : desc}
  />
);

/** BEOM 서버 호출 공통 (Authorization: Bearer accessToken) */
async function beomFetch(action: 'GET' | 'POST', token: string, body?: Record<string, unknown>) {
  const res = await fetch('/api/beom', {
    method: action,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body ? { 'Content-Type': 'application/json' } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    cache: 'no-store'
  });
  const data = (await res.json().catch(() => null)) as
    | { ok?: boolean; beomTotal?: number; recorded?: boolean; already?: boolean; delta?: number }
    | null;
  return { ok: res.ok, data };
}

export default function KedheonDesignSystemFinal({ initialLang }: { initialLang?: Lang } = {}) {
  const { requireAuth, authenticated, setGateLang, accessToken } = usePi();
  const [hasMounted, setHasMounted] = useState(false);
  /**
   * 2026-12-13 브랜드 1단계(주군 승인) — 기본 언어는 **영어(EN)**.
   *  `?lang=ko` 공유 링크는 서버(app/page.tsx)가 initialLang 으로 넘겨 첫 페인트부터 국문이다.
   */
  const [lang, setLang] = useState<Lang>(initialLang ?? 'EN');
  const [tab, setTab] = useState<'ROOKIE' | 'PIONEER'>('PIONEER');
  /** 보유 BEOM — 서버 원장(/api/beom)의 합계만 쓴다. 미로그인은 0. */
  const [beomToken, setBeomToken] = useState(0);
  /** 스마트 보안 QR — 입력값(지갑 유형·사업자명·금액·메모)과 실제 발급 결과 */
  const [qrState, setQrState] = useState<{ type: 'PERSONAL' | 'BUSINESS'; biz: string; amount: string; memo: string }>({
    type: 'PERSONAL',
    biz: '',
    amount: '1',
    memo: ''
  });
  const [qrIssue, setQrIssue] = useState<null | {
    dataUrl: string;
    url: string;
    token: string;
    mode: 'LIVE' | 'DEMO';
    exp: number;
    label: string;
    amount: number;
    memo: string;
    payeeUsername: string | null;
    authError: string | null;
  }>(null);
  const [qrBusy, setQrBusy] = useState(false);
  const [qrLeft, setQrLeft] = useState(0);
  /** alert() 금지 — QR 발급·복사 안내도 화면 안 문장(aria-live)으로 준다. */
  const [qrNotice, setQrNotice] = useState<{ kind: 'ok' | 'info' | 'error'; text: string } | null>(null);
  const [partner, setPartner] = useState({ corp: '', manager: '', email: '', contact: '', msg: '' });
  const [partnerTicket, setPartnerTicket] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [showInviteCode, setShowInviteCode] = useState(false);
  /** alert() 금지 — 복사·출석·제안 안내는 화면 안 문장(aria-live)으로 준다. */
  const [copyNotice, setCopyNotice] = useState('');
  const [rewardNotice, setRewardNotice] = useState<RewardNotice | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [partnerNotice, setPartnerNotice] = useState<string>('');
  const passSnap = usePass();
  const passBadge = passSnap.pass?.badge || '';

  useEffect(() => {
    /* `?lang=` 공유 링크 — 서버가 넘긴 initialLang 과 같은 표(app/lib/homeLang.ts)로 다시 읽는다.
       뒤로가기·클라이언트 이동처럼 서버 prop 이 갱신되지 않는 경우에도 언어가 어긋나지 않게.
       2026-12-19 — 첫 접속 기본값은 영어(EN) 그대로 두고, `?lang=` 이 없으면 마운트 시
       드롭다운에서 고른 저장값(kedheon:lang)을 복원한다(새로고침해도 선택 언어 유지). */
    try {
      const urlLang = new URLSearchParams(window.location.search).get('lang');
      let savedLang: string | null = null;
      try {
        savedLang = window.localStorage.getItem(HOME_LANG_STORAGE_KEY);
      } catch {
        /* 저장소를 못 읽으면 저장값 없이 진행 */
      }
      const next = resolveHomeLang(urlLang, savedLang);
      if (next) setLang(prev => (prev === next ? prev : next));
    } catch {
      /* URL 을 읽지 못하면 서버가 준 언어 그대로 */
    }
    setHasMounted(true);
  }, []);

  /** 언어 드롭다운 변경 — 화면 언어를 바꾸고 이 브라우저에 저장해 새로고침 후에도 유지한다. */
  const handleLangChange = useCallback((value: string) => {
    const next = value as Lang;
    setLang(next);
    try {
      window.localStorage.setItem(HOME_LANG_STORAGE_KEY, next);
    } catch {
      /* 사생활 보호 모드·저장소 차단 — 이번 화면에만 적용하고 넘어간다 */
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = HOME_LANG_TAG[lang] || LANG_TAG[lang] || 'en';
  }, [lang]);

  // 실행 권한 안내 패널도 같은 언어로 (10개국어)
  useEffect(() => {
    setGateLang(lang);
  }, [lang, setGateLang]);

  // 로그인(Pi KYC) 후 서버 원장(beom_logs)의 누적분만 보여 준다. 실패하면 0 그대로 둔다.
  useEffect(() => {
    if (!accessToken) {
      setBeomToken(0);
      return;
    }
    let alive = true;
    beomFetch('GET', accessToken)
      .then(({ ok, data }) => {
        if (!alive || !ok || !data?.ok) return;
        const total = Number(data.beomTotal ?? 0);
        if (Number.isFinite(total)) setBeomToken(total);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [accessToken]);

  const L = DICT[lang];
  const heroLang = lang === 'KR' ? 'KR' : 'EN';
  const H = HERO[heroLang];

  const handleDownload = useCallback((url: string | undefined) => {
    if (typeof window !== 'undefined' && url) window.open(url, '_blank');
  }, []);

  // Web2(YouTube·X·인스타·검색) → Web3(Pi 가입) 전환 퍼널 측정
  //  · pi_signup_click : ROOKIE 가이드 01번의 minepi.com 가입 이동 버튼(Android / iPhone)
  //  · invite_reveal   : 초대코드 박스를 처음 눌러 코드를 확인한 순간
  //  · invite_copy     : 초대코드가 클립보드로 복사된 순간
  //  분석이 꺼져 있어도(미활성·Hobby 플랜) 예외 없이 화면 동작은 그대로다.
  const handlePiSignup = useCallback((url: string | undefined, platform: 'android' | 'ios') => {
    trackEvent('pi_signup_click', { platform, page: 'rookie_guide' });
    handleDownload(url);
  }, [handleDownload]);

  const handleCopy = useCallback(() => {
    if (typeof window === 'undefined') return;
    try {
      // Pi Browser(WebView) 일부 버전은 클립보드 권한을 거부할 수 있다 — 거부되어도 안내는 그대로 준다.
      const copying = navigator.clipboard?.writeText(PI_INVITE_CODE);
      if (copying && typeof copying.catch === 'function') copying.catch(() => undefined);
    } catch {
      // 클립보드 API 자체가 없는 구형 WebView — 아래 복사 안내는 유지
    }
    trackEvent('invite_copy', { trigger: 'invite_box' });
    setCopyNotice(L.copiedAlert);
  }, [L.copiedAlert]);

  // ── 스마트 보안 QR : 실제 발급(/api/qr/issue) → 5분 카운트다운 → /qr 결제 화면 ──
  //  · 로그인(Pi KYC) 상태면 accessToken을 함께 보내 서버가 /v2/me로 발급자를 확인하고
  //    mode=LIVE · payeeUid 로 묶는다. 로그인 없이도 막지 않고 DEMO로 발급한다.
  useEffect(() => {
    if (!qrIssue) {
      setQrLeft(0);
      return;
    }
    const tick = () => setQrLeft(Math.max(0, qrIssue.exp - Math.floor(Date.now() / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [qrIssue]);

  const qrExpired = Boolean(qrIssue) && qrLeft <= 0;

  const handleQrIssue = useCallback(async () => {
    if (qrBusy) return;
    const amount = Number(qrState.amount.replace(',', '.'));
    if (!Number.isFinite(amount) || amount < 0.01 || amount > 10000) {
      setQrNotice({ kind: 'error', text: L.amountError });
      return;
    }
    if (qrState.type === 'BUSINESS' && qrState.biz.trim().length < 2) {
      setQrNotice({ kind: 'error', text: L.bizError });
      return;
    }

    setQrBusy(true);
    setQrNotice(null);
    try {
      const res = await fetch('/api/qr/issue', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {})
        },
        body: JSON.stringify({
          kind: qrState.type,
          label: qrState.type === 'BUSINESS' ? qrState.biz.trim() : undefined,
          amount,
          memo: qrState.memo.trim() || undefined,
          lang
        }),
        cache: 'no-store'
      });
      const data = (await res.json().catch(() => null)) as QrIssueResponse | null;
      if (!res.ok || !data?.ok || !data.url || !data.token) {
        setQrNotice({ kind: 'error', text: data?.error || L.issueFail });
        return;
      }

      // 표준 스캐너가 읽는 실제 QR(PNG DataURL) — 이미지 샘플이 아니라 서명 토큰 URL 그 자체다.
      const QRCode = (await import('qrcode')).default;
      const dataUrl = await QRCode.toDataURL(data.url, {
        width: 640,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: { dark: '#000000', light: '#ffffff' }
      });

      setQrIssue({
        dataUrl,
        url: data.url,
        token: data.token,
        mode: data.mode === 'LIVE' ? 'LIVE' : 'DEMO',
        exp: Number(data.exp) || Math.floor(Date.now() / 1000) + 300,
        label: String(data.payload?.label || L.personal),
        amount: Number(data.payload?.amount) || amount,
        memo: String(data.payload?.memo || ''),
        payeeUsername: data.payload?.payeeUsername ?? null,
        authError: data.authError ?? null
      });
      if (data.authError) setQrNotice({ kind: 'info', text: data.authError });
      trackEvent('qr_issue', { mode: data.mode === 'LIVE' ? 'live' : 'demo', kind: qrState.type, lang });
    } catch {
      setQrNotice({ kind: 'error', text: L.issueFail });
    } finally {
      setQrBusy(false);
    }
  }, [qrBusy, qrState, accessToken, lang, L]);

  const handleQrCopy = useCallback(async () => {
    if (!qrIssue) return;
    let ok = false;
    try {
      await navigator.clipboard.writeText(qrIssue.url);
      ok = true;
    } catch {
      // Pi Browser(WebView) 구형은 클립보드 API를 거부할 수 있다 — textarea 폴백 1회
      try {
        const el = document.createElement('textarea');
        el.value = qrIssue.url;
        el.setAttribute('readonly', '');
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        ok = document.execCommand('copy');
        document.body.removeChild(el);
      } catch {
        ok = false;
      }
    }
    setQrNotice({ kind: ok ? 'ok' : 'error', text: ok ? L.linkCopied : L.copyFail });
  }, [qrIssue, L]);

  const handleFinanceConversion = useCallback(async () => {
    // Daily attendance & contribution reward (+50 BEOM) — 실행 권한 게이트
    if (!requireAuth(L.convertBtn)) return;
    if (!accessToken) return;
    setClaiming(true);
    setRewardNotice(null);
    try {
      const { ok, data } = await beomFetch('POST', accessToken, { app: 'kedheon', action: 'attendance' });
      if (ok && data?.ok && typeof data.beomTotal === 'number') {
        setBeomToken(Number(data.beomTotal) || 0);
        setRewardNotice(
          data.recorded
            ? { kind: 'ok', text: L.convDoneAlert }
            : { kind: 'info', text: L.convAlreadyAlert }
        );
        return;
      }
      setRewardNotice({ kind: 'error', text: L.convFailAlert });
    } catch {
      /* 네트워크 실패 → 아래 안내 */
      setRewardNotice({ kind: 'error', text: L.convFailAlert });
    } finally {
      setClaiming(false);
    }
  }, [requireAuth, L, accessToken]);

  const handlePartnerSubmit = useCallback(async () => {
    if (!requireAuth(L.submit)) return;
    if (!accessToken) return;
    const corp = partner.corp.trim();
    const manager = partner.manager.trim();
    const email = partner.email.trim();
    const contact = partner.contact.trim();
    const msg = partner.msg.trim();
    if (corp.length < 2 || manager.length < 2 || (!email && !contact) || msg.length < 10) {
      setPartnerNotice(L.propRequired);
      return;
    }
    setSending(true);
    setPartnerNotice('');
    try {
      const res = await fetch('/api/partnerships', {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ corp, manager, email, contact, body: msg, lang: lang === 'KR' ? 'kr' : 'en' }),
        cache: 'no-store'
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; ticket?: string } | null;
      if (res.ok && data?.ok && data.ticket) {
        setPartnerTicket(data.ticket);
        setPartner({ corp: '', manager: '', email: '', contact: '', msg: '' });
        trackEvent('partnership_submit', { lang });
        return;
      }
    } catch {
      /* 아래 안내 */
    } finally {
      setSending(false);
    }
    setPartnerNotice(L.propFailAlert);
  }, [requireAuth, L, accessToken, partner, lang]);

  /* 문서 안 해시(#wolna 등) — 이 화면은 마운트 뒤에 본문을 그리므로 브라우저 기본 앵커 스크롤이
     동작하지 않는다. 본문이 그려진 직후 한 번 직접 그 위치로 옮겨 준다.
     예: 월남뽕 주소를 kedheon.com 하나로 통일(2026-12-19)하면서 게임의 ← 허브 → /#wolna 가
     케데헌 본진의 K-놀이(월남뽕) 섹션으로 바로 이어진다. */
  useEffect(() => {
    if (!hasMounted) return;
    try {
      const id = decodeURIComponent((window.location.hash || '').slice(1));
      if (!id) return;
      const el = document.getElementById(id);
      if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView();
    } catch (e) {
      /* 해시를 읽지 못해도 화면은 그대로 뜬다 */
    }
  }, [hasMounted]);

  if (!hasMounted) return <div className="bg-white min-h-dvh" />;

  /*
   * 상단 약속 줄 — 2026-12-13 브랜드 1단계.
   *   · 첫 화면 맨 위에 포지셔닝 한 줄과 발음 안내(`Kedheon (케데헌)` / `케데헌(kedheon)`)를 고정한다.
   *   · 바로 아래 줄에 **Pi Sign-In 상태(PiBadge) · Kedheon.pi Pass(PassBadge) · powered by Pi · 언어 전환**을
   *     함께 둔다 — Hangang 을 01 로 앞세워도 Pi 유틸리티 정체성이 첫 화면 위쪽에서 바로 보이게(심사 안전장치).
   *   · 오른쪽 끝 `About Kedheon` 이 독립 브랜드 소개(/about)로 들어가는 입구다.
   */
  const brandPromise = (
    <div className="w-full border-b border-[#e5e8eb] bg-white">
      <div className="mx-auto w-full max-w-5xl px-4 pb-2 pt-3">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
          <p className="min-w-0 flex-1 text-left text-[length:calc(14px*var(--pi-scale))] font-medium leading-[1.5] text-[#191f28] break-keep">
            <SafeText text={H.promise} />
          </p>
          <a
            href="/about"
            className="tap-target shrink-0 inline-flex min-h-[24px] items-center gap-1 t-tag font-semibold text-[#191f28] hover:text-[#4e5968] transition-colors"
          >
            <SafeText text={H.about} />
            <span aria-hidden="true">→</span>
          </a>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <PiBadge en={lang !== 'KR'} />
            <PassBadge lang={lang} app="kedheon" />
            <span className="t-tag text-[#6b7684] whitespace-nowrap"><SafeText text={H.poweredBy} /></span>
          </div>
          <LangSelect
            value={lang}
            onChange={handleLangChange}
            options={[
              { value: 'EN', label: '🇺🇸 EN' }, { value: 'KR', label: '🇰🇷 KR' },
              { value: 'CN', label: '🇨🇳 CN' }, { value: 'JP', label: '🇯🇵 JP' },
              { value: 'ES', label: '🇪🇸 ES' }, { value: 'VN', label: '🇻🇳 VN' },
              { value: 'FR', label: '🇫🇷 FR' }, { value: 'PT', label: '🇵🇹 PT' },
              { value: 'RU', label: '🇷🇺 RU' }, { value: 'ID', label: '🇮🇩 ID' }
            ]}
          />
        </div>
      </div>
    </div>
  );

  /*
   * 탭 줄 — ROOKIE / PIONEER (밑줄 탭).
   *   2026-12-07 주군 지시("타이틀 위에 있는걸 아래로")대로 이 줄은 대표 타이틀 아래에 둔다.
   *   파이 배지·패스 배지·언어 선택은 2026-12-13 브랜드 1단계에서 위 약속 줄로 올렸다.
   */
  const controls = (
    <div className="mt-1 border-b border-[#e5e8eb] pb-1.5">
      <div className="grid grid-cols-2 gap-4 w-full shrink-0 sm:flex sm:items-center sm:gap-5">
        <button
          onClick={() => setTab('ROOKIE')}
          aria-pressed={tab === 'ROOKIE'}
          className={`w-full sm:w-auto shrink-0 pb-1.5 pt-1 border-b-2 t-btn transition-colors whitespace-nowrap ${
            tab === 'ROOKIE' ? 'border-[#191f28] text-[#191f28]' : 'border-transparent text-[#6b7684] hover:text-[#191f28]'
          }`}
        >
          {L.rookie}
        </button>
        <button
          onClick={() => setTab('PIONEER')}
          aria-pressed={tab === 'PIONEER'}
          className={`w-full sm:w-auto shrink-0 pb-1.5 pt-1 border-b-2 t-btn transition-colors whitespace-nowrap ${
            tab === 'PIONEER' ? 'border-[#191f28] text-[#191f28]' : 'border-transparent text-[#6b7684] hover:text-[#191f28]'
          }`}
        >
          {L.pioneer}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col items-center bg-white min-h-dvh text-[#191f28] font-sans w-full kd-dock-space selection:bg-[#e5e8eb] overflow-x-hidden">

      {/* 화면낭독기·키보드 첫 탭 — 본문으로 바로 건너뛰기 */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[3000] focus:bg-[#191f28] focus:text-white focus:px-3 focus:py-2 focus:rounded-lg t-tag"
      >
        <SafeText text={H.skip} />
      </a>

      <AppHeader
        brand={
          <>
            {/* 상단 헤더는 타이틀 글자만 — 작은 아이콘은 두지 않는다(2026-12-08 주군 지시).
                앱을 알아보는 얼굴은 바로 아래 대문 대표 이미지(귀여운 범)가 맡는다. */}
            <div className="text-left leading-tight font-bold min-w-0">
              <p className="notranslate t-brand text-[#191f28] italic uppercase" translate="no">Kedheon</p>
              <span className="notranslate block text-[#6b7684] t-tag font-mono uppercase whitespace-nowrap" translate="no">KEDHEON.PI PORTAL</span>
            </div>
          </>
        }
      />

      {/* 첫 화면 맨 위 — 포지셔닝 한 줄 + 발음 안내 + Pi Sign-In · Pass · 언어 · About */}
      {brandPromise}

      <main id="main" className="w-full max-w-5xl px-4 py-3">
        {tab === 'ROOKIE' ? (
          <div className="kd-ed flex flex-col py-1 animate-in fade-in duration-500">
            {controls}
            <PiReadOnlyBanner variant="editorial" />

            {/* 대표 — 겉박스 없이 열린 지면 위에 전신 캐릭터 + 제목 1줄 */}
            <div className="flex items-center gap-4 py-5 md:py-7">
              <img
                src="/kedheon-character.webp"
                className="w-[80px] h-[80px] md:w-36 md:h-36 object-contain shrink-0"
                alt="K"
              />
              <div className="min-w-0 text-left">
                <h1 className="t-hero text-[#191f28] uppercase"><SafeText text={L.procedure} /></h1>
                <p className="t-sub text-[#4e5968] mt-1.5 leading-[1.65]"><SafeText text={L.piJoinDesc} /></p>
              </div>
            </div>

            {/* Pi 앱·브라우저 카테고리 & 기능 가이드 — 평소엔 1줄, 누르면 7개 카테고리 펼침 (2026-12-16 주군 승인) */}
            <PiCategoryGuide lang={lang} />

            {/* 8단계 — 박스 대신 얇은 구분선의 열린 목록 */}
            <ol className="border-t border-[#e5e8eb] divide-y divide-[#e5e8eb]">
              {L.steps.map((s, i) => (
                <li key={i} className="py-3.5 flex items-start gap-3 text-left">
                  <span
                    translate="no"
                    className={`notranslate shrink-0 w-6 mt-0.5 font-mono font-bold leading-none text-[length:calc(13px*var(--pi-scale))] ${
                      s.warning ? 'text-[#dc2626]' : 'text-[#6b7684]'
                    }`}
                  >
                    0{i + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <h3 className={`t-card uppercase ${s.warning ? 'text-[#dc2626]' : 'text-[#191f28]'}`}><SafeText text={s.t} /></h3>
                    <p className={`t-body mt-1 leading-[1.65] ${s.warning ? 'text-[#dc2626]' : 'text-[#4e5968]'}`}><SafeText text={s.d} /></p>
                    {s.links && (
                      <div className="grid grid-cols-2 gap-2 mt-2.5 max-w-sm">
                        <button onClick={() => handlePiSignup(s.links?.AOS, 'android')} className="bg-[#191f28] text-white py-2 rounded-md t-tag uppercase whitespace-nowrap hover:bg-[#2b3340] transition-all">Android</button>
                        <button onClick={() => handlePiSignup(s.links?.iOS, 'ios')} className="bg-[#191f28] text-white py-2 rounded-md t-tag uppercase whitespace-nowrap hover:bg-[#2b3340] transition-all">iPhone</button>
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ol>

            {/* 파이 코어팀 개발자 모집 — 구분선 아래 열린 안내 + 주요 액션 버튼 */}
            <div className="border-t border-[#e5e8eb] mt-6 pt-5 flex flex-col md:flex-row md:items-center gap-4 text-left">
              <div className="flex-1 min-w-0">
                <h3 className="t-card text-[#191f28] uppercase"><SafeText text={L.devRecruitTitle} /></h3>
                <p className="t-sub text-[#4e5968] mt-1.5 leading-[1.6]"><SafeText text={L.devRecruitDesc} /></p>
              </div>
              <button
                onClick={() => handleDownload("https://minepi.com/developers/")}
                className="w-full md:w-auto shrink-0 bg-[#191f28] text-white px-5 py-3 rounded-md t-btn uppercase whitespace-nowrap active:scale-95 hover:bg-[#2b3340] transition-all"
              >
                {L.devRecruitBtn}
              </button>
            </div>

            {/* 초대 코드 — 누르면 확인·복사되는 주요 액션이라 얇은 프레임만 남긴다.
                data-beom-clear — 범 도우미 런처가 이 버튼을 덮으면 스스로 비켜난다. */}
            <button
              type="button"
              data-beom-clear
              className="w-full mt-6 border border-[#191f28] rounded-md px-4 py-4 text-center cursor-pointer active:scale-[0.99] hover:bg-[#f4f5f7] transition-colors"
              onClick={() => { if (!showInviteCode) trackEvent('invite_reveal', { lang }); setShowInviteCode(true); handleCopy(); }}
            >
              <span className="block t-sub text-[#4e5968] mb-1.5">{showInviteCode ? L.copyPrompt : L.inviteReveal}</span>
              <span translate="no" className="notranslate block t-code text-[#191f28]">{showInviteCode ? PI_INVITE_CODE : '••••••••'}</span>
            </button>
            <div aria-live="polite" role="status" className="min-h-[18px] text-center mt-1">
              {copyNotice && <p className="t-sub text-[#191f28]"><SafeText text={copyNotice} /></p>}
            </div>

            <button onClick={() => setTab('PIONEER')} className="w-full t-tag text-[#6b7684] hover:text-[#191f28] py-3 border-t border-[#e5e8eb] mt-4 transition-colors">
              {L.pioneer} →
            </button>
          </div>
        ) : (
          <div className="kd-ed flex flex-col py-1 animate-in slide-in-from-bottom-5 duration-700 text-left">

            {/* ── 1단 · 앱 정체성 (케데헌 기준 1호 — 무박스 편집 레이아웃) ─────────── */}
            <AppIdentity
              variant="editorial"
              identity={<SafeText text={H.identity} />}
              summary={<SafeText text={H.summary} />}
              detail={<SafeText text={`${H.title[0]} ${H.title[1]} — ${H.sub}`} />}
              detailLabel={H.more}
              /* 대표 얼굴 — 원래의 귀여운 케데헌 범 캐릭터 그대로(2026-12-08 내부 복원).
                 한지 K는 앱 아이콘·파비콘(밖에서 보는 얼굴)으로 남기고, 안으로 들어온 사람에게는 이 아이가 인사한다. */
              symbol={<img src="/kedheon-character.webp" alt="" aria-hidden="true" width={512} height={512} className="w-full h-full object-cover" />}
              /* 이름표 — 그림과 '범'이라는 이름을 잇는다(2026-12-15 범 컨셉 통합) */
              symbolLabel={<SafeText text={H.beomName} />}
              symbolCaption={<SafeText text={H.beomCaption} />}
              footer={
              /* 상태 바 — 내 BEOM + 배지 1줄 · 우측 ROOKIE 8단계 가이드 */
              <div>
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                  {/* 내 BEOM 상태 줄 앞의 범 메달 — 표지에서 한지 K로 바꾸며 사라졌던
                      아기 흑표범 메달(beom-token)을 안쪽에 그대로 복원했다. */}
                  <img
                    src="/beom-token-512.webp"
                    alt=""
                    aria-hidden="true"
                    width={32}
                    height={32}
                    className="w-8 h-8 rounded-full border border-[#e5e8eb] object-cover shrink-0"
                  />
                  {authenticated ? (
                    <>
                      <span className="t-tag uppercase text-[#6b7684]">{H.beom}</span>
                      <strong translate="no" className="notranslate t-card text-[#191f28] font-mono leading-none">
                        {Math.floor(beomToken).toLocaleString()}
                      </strong>
                      {passBadge ? (
                        <span translate="no" className="notranslate t-tag bg-[#191f28] text-white rounded px-1.5 py-0.5 font-mono leading-none">
                          {passBadge}
                        </span>
                      ) : (
                        <span className="t-tag text-[#6b7684]">{H.noBadge}</span>
                      )}
                      <span translate="no" className="notranslate t-tag text-[#6b7684] leading-none">{H.daily}</span>
                    </>
                  ) : (
                    <span className="t-sub text-[#6b7684]"><SafeText text={H.login} /></span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => { trackEvent('rookie_banner_click', { lang, from: 'hero_status' }); setTab('ROOKIE'); }}
                  className="tap-target inline-flex min-h-[28px] items-center gap-1.5 t-tag font-semibold text-[#191f28] hover:text-[#4e5968] transition-colors"
                >
                  <span><SafeText text={H.guide} /></span>
                  {lang !== 'KR' && (
                    <span translate="no" className="notranslate t-tag font-mono text-[#6b7684] leading-none">ROOKIE</span>
                  )}
                  <span aria-hidden="true">→</span>
                </button>
              </div>
              {/* 잔액 바로 아래 — 가치 없음·전환 미보장 고지 (심사 안전) + 접이식 규칙 */}
              <BeomValueNote lang={heroLang} className="mt-1.5" />
              <BeomRules lang={heroLang} app="kedheon" className="mt-1.5" />
              </div>
              }
            />

            {/* 대표 타이틀 바로 아래 — 파이 배지·언어·ROOKIE/PIONEER (밑줄 탭) */}
            {controls}

            <div className="pt-2">
              <PiReadOnlyBanner variant="editorial" />
            </div>

            {/* ── 01 Hangang — 이름이 끌어온 기대와 직접 맞닿는 앞문 (2026-12-13 브랜드 1단계) ── */}
            <SectionHeader variant="editorial" no="01" id="hangang" title={H.hangang.title} desc={H.hangang.desc} />
            {/* 겉박스 없는 한 줄 입구 — 한지 H 아이콘 + 범위 키워드 + '열기' */}
            <a
              href={HUB_LINKS.hangang}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackEvent('hub_click', { app: 'Hangang', lang, from: 'front_door' })}
              className="group flex items-center gap-3 border-t border-[#e5e8eb] py-3"
            >
              <img
                src="/hangang-icon.png"
                alt=""
                aria-hidden="true"
                width={56}
                height={56}
                className="shrink-0 w-12 h-12 md:w-14 md:h-14 rounded-lg border border-[#e5e8eb] object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="t-sub text-[#4e5968] leading-[1.55] break-keep"><SafeText text={H.hangang.chips} /></p>
                <p className="mt-1 inline-flex items-center gap-1 t-tag font-semibold text-[#191f28] group-hover:text-[#4e5968] transition-colors">
                  <SafeText text={H.hangang.cta} />
                  <span aria-hidden="true" className="group-hover:translate-x-0.5 transition-transform">↗</span>
                </p>
              </div>
            </a>

            {/* ── 02 Pi 로그인·결제 — 스마트 보안 QR · Kedheon.pi Pass (심사 안전장치) ── */}
            <SectionHeader variant="editorial" no="02" id="qr" title={H.pi.title} desc={H.pi.desc} />
            {/* 안심 문구 — 실제 Pi.authenticate 스코프(username·payments)와 일치 (무박스 1줄) */}
            <p className="border-t border-[#e5e8eb] pt-2.5 pb-1 t-tag text-[#6b7684] leading-[1.6] break-keep">
              <SafeText text={L.piReassure} />
            </p>
            {/* 패스 한 줄 — 로그인 전에도 'Pi 로그인·결제' 정체성이 보인다 */}
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pb-1">
              <p className="min-w-0 t-sub text-[#4e5968] leading-[1.55] break-keep"><SafeText text={H.pi.passLine} /></p>
              <a
                href="/pass"
                className="tap-target shrink-0 inline-flex min-h-[24px] items-center gap-1 t-tag font-semibold text-[#191f28] hover:text-[#4e5968] transition-colors"
              >
                <SafeText text={H.pi.passCta} />
                <span aria-hidden="true">→</span>
              </a>
            </div>
            {/* 겉박스 없음 — 지면 위에 QR(도해 썸네일)과 입력칸만 놓는다. 입력칸·버튼은 프레임 유지. */}
            <div
              className={`text-left flex flex-col md:flex-row items-start ${
                qrIssue && !qrExpired ? 'gap-5 md:gap-7' : ''
              }`}
            >
              {/* 실제 발급 QR — 서명 토큰 URL을 qrcode 로 그린다(샘플 이미지 아님).
                  발급 전에는 빈 정사각 자리·'미리보기' 라벨을 그리지 않고 폼만 남겨 모바일 높이를 줄인다.
                  배지·이름표는 QR 아래에 두어 모서리 파인더를 가리지 않는다. */}
              {qrIssue && !qrExpired && (
                <div className="w-full md:w-auto shrink-0 mx-auto md:mx-0 flex flex-col items-center gap-1.5">
                  <div className="bg-white border border-[#e5e8eb] rounded-lg p-2 flex items-center justify-center">
                    <img
                      src={qrIssue.dataUrl}
                      alt={L.qrAlt}
                      width={220}
                      height={220}
                      className="w-[186px] h-[186px] md:w-[220px] md:h-[220px] object-contain"
                    />
                  </div>
                  <div className="flex items-center justify-center gap-1.5 min-w-0">
                    <span className={`shrink-0 t-tag px-1.5 py-0.5 rounded-full uppercase ${qrIssue.mode === 'LIVE' ? 'bg-[#191f28] text-white' : 'bg-white text-[#4e5968] border border-dashed border-[#8b95a1]'}`}>
                      {qrIssue.mode === 'LIVE' ? L.liveBadge : L.demoBadge}
                    </span>
                    <span className="t-tag text-[#4e5968] truncate">{qrIssue.label}</span>
                  </div>
                  {/* 만료 카운트다운은 QR 바로 아래 — 스캔하는 사람과 발급한 사람이 같은 화면에서 본다. */}
                  <span className="t-tag text-[#6b7684]">
                    {L.expiresIn}{' '}
                    <span translate="no" role="timer" aria-live="off" className="notranslate font-mono text-[#191f28]">
                      {formatQrClock(qrLeft)}
                    </span>
                  </span>
                </div>
              )}

              <div className="flex-1 w-full space-y-3 min-w-0">
                <div className="space-y-3">
                  <div className="flex items-center gap-2.5">
                    <p className="text-[#191f28] t-tag uppercase border-l-2 border-[#191f28] pl-2 shrink-0">{L.walletType}</p>
                    <div className="flex flex-1 gap-1.5 min-w-0 sm:max-w-sm" role="group" aria-label={L.walletType}>
                      <button type="button" aria-pressed={qrState.type === 'PERSONAL'} onClick={() => setQrState({ ...qrState, type: 'PERSONAL' })} className={`flex-1 py-1.5 rounded-md border t-tag whitespace-nowrap transition-all ${qrState.type === 'PERSONAL' ? 'bg-[#191f28] text-white border-[#191f28]' : 'bg-white text-[#4e5968] border-[#e5e8eb] hover:border-[#8b95a1]'}`}>{L.personal}</button>
                      <button type="button" aria-pressed={qrState.type === 'BUSINESS'} onClick={() => setQrState({ ...qrState, type: 'BUSINESS' })} className={`flex-1 py-1.5 rounded-md border t-tag whitespace-nowrap transition-all ${qrState.type === 'BUSINESS' ? 'bg-[#191f28] text-white border-[#191f28]' : 'bg-white text-[#4e5968] border-[#e5e8eb] hover:border-[#8b95a1]'}`}>{L.corporate}</button>
                    </div>
                  </div>
                  {qrState.type === 'BUSINESS' && (
                    <div>
                      <label htmlFor="qr-biz" className="block t-tag uppercase text-[#6b7684] mb-1">{L.bizPlaceholder}</label>
                      <input
                        id="qr-biz"
                        value={qrState.biz}
                        onChange={e => setQrState({ ...qrState, biz: e.target.value.toUpperCase() })}
                        placeholder={L.bizPlaceholder}
                        maxLength={40}
                        autoComplete="organization"
                        className="w-full bg-[#f4f5f7] border border-[#e5e8eb] rounded-lg t-body text-[#191f28] placeholder-[#6b7684] outline-none transition-colors focus:bg-white focus:border-[#191f28] focus:ring-2 focus:ring-[#191f28]/10 px-2.5 py-2"
                      />
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="qr-amount" className="block t-tag text-[#6b7684] mb-1">{L.amountLabel}</label>
                      <input
                        id="qr-amount"
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        value={qrState.amount}
                        onChange={e => {
                          const raw = e.target.value.replace(',', '.').replace(/[^\d.]/g, '');
                          const [head, ...rest] = raw.split('.');
                          const next = rest.length ? `${head}.${rest.join('').slice(0, 2)}` : head;
                          setQrState(s => ({ ...s, amount: next.slice(0, 9) }));
                        }}
                        onBlur={() => {
                          const n = Number(qrState.amount);
                          if (Number.isFinite(n) && n > 0) setQrState(s => ({ ...s, amount: n.toFixed(2) }));
                        }}
                        aria-describedby="qr-amount-hint"
                        className="w-full bg-[#f4f5f7] border border-[#e5e8eb] rounded-lg t-body text-[#191f28] placeholder-[#6b7684] outline-none transition-colors focus:bg-white focus:border-[#191f28] focus:ring-2 focus:ring-[#191f28]/10 px-2.5 py-2"
                      />
                      <span id="qr-amount-hint" className="block t-tag text-[#6b7684] mt-0.5">0.01 ~ 10000 π</span>
                    </div>
                    <div>
                      <label htmlFor="qr-memo" className="block t-tag uppercase text-[#6b7684] mb-1">{L.memoLabel}</label>
                      <input
                        id="qr-memo"
                        type="text"
                        value={qrState.memo}
                        onChange={e => setQrState({ ...qrState, memo: e.target.value })}
                        placeholder={L.memoPlaceholder}
                        maxLength={120}
                        autoComplete="off"
                        className="w-full bg-[#f4f5f7] border border-[#e5e8eb] rounded-lg t-body text-[#191f28] placeholder-[#6b7684] outline-none transition-colors focus:bg-white focus:border-[#191f28] focus:ring-2 focus:ring-[#191f28]/10 px-2.5 py-2"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleQrIssue}
                  disabled={qrBusy}
                  aria-busy={qrBusy}
                  className="w-full bg-[#191f28] text-white border border-[#191f28] py-3 rounded-lg t-btn hover:bg-[#2b3340] transition-all disabled:opacity-60"
                >
                  {qrBusy ? '…' : qrIssue ? L.newQr : L.activate}
                </button>

                {qrIssue && !qrExpired && (
                  <div className="border-t border-[#e5e8eb] pt-3 space-y-2">
                    <p className="t-body text-[#191f28] break-words">
                      {qrIssue.label}
                      {' · '}
                      <span translate="no" className="notranslate">{qrIssue.amount.toFixed(2)} π</span>
                      {qrIssue.memo && <span className="block t-sub text-[#6b7684]">{qrIssue.memo}</span>}
                    </p>
                    {qrIssue.mode === 'LIVE' ? (
                      <p className="t-tag text-[#4e5968]">
                        {L.payeeLabel}:{' '}
                        <span translate="no" className="notranslate">@{qrIssue.payeeUsername || 'pioneer'}</span> ✓ — {L.liveNote}
                      </p>
                    ) : (
                      <p className="t-tag text-[#4e5968]">{L.demoNote}</p>
                    )}
                    <div data-beom-clear className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <a href={qrIssue.url} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-1 border border-[#e5e8eb] bg-[#f4f5f7] text-[#191f28] py-2.5 rounded-lg t-tag hover:border-[#191f28] transition-all">
                        {L.openPay} <span aria-hidden="true">↗</span>
                      </a>
                      <button type="button" onClick={handleQrCopy} className="border border-[#e5e8eb] bg-[#f4f5f7] text-[#191f28] py-2.5 rounded-lg t-tag hover:border-[#191f28] transition-all">
                        {L.copyLink}
                      </button>
                    </div>
                  </div>
                )}

                {qrIssue && qrExpired && (
                  <p className="t-sub text-[#dc2626] border-l-2 border-[#dc2626] pl-2.5 py-0.5">{L.expired}</p>
                )}

                <div aria-live="polite" role="status" className="min-h-[1px]">
                  {qrNotice && (
                    <p className={`t-sub border-l-2 pl-2.5 py-0.5 ${qrNotice.kind === 'error' ? 'text-[#dc2626] border-[#dc2626]' : 'text-[#4e5968] border-[#8b95a1]'}`}>
                      {qrNotice.text}
                    </p>
                  )}
                </div>

                {/* 긴 안내 — 화면을 늘리지 않고 '자세히'를 눌렀을 때만 펼친다 */}
                <details className="border-t border-[#e5e8eb] pt-2">
                  <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden t-tag text-[#6b7684]">
                    <SafeText text={H.more} /> <span aria-hidden="true">▾</span>
                  </summary>
                  <p className="t-sub text-[#6b7684] mt-1"><SafeText text={L.authNote} /></p>
                </details>
              </div>
            </div>

            {/* 내 패스 상태·갱신 — QR 과 같은 02 안에서 나란히 (로그인·패스가 있을 때만 그려진다) */}
            <PassCard lang={lang} />

            {/* ── 03 Kedheon.pi 연계 앱 (Kedheon 포함 6대) — 박스 없는 열린 목록 ─── */}
            <SectionHeader variant="editorial" no="03" id="hub" title={L.hubTitle} desc={L.hubDesc} />
            <ul className="divide-y divide-[#e5e8eb] border-t border-[#e5e8eb]">
              {[...L.apps].sort((a, b) => HUB_ORDER.indexOf(a.url) - HUB_ORDER.indexOf(b.url)).map(a => (
                <li key={a.url}>
                  <a
                    href={appHref(a.url, HUB_LANG_PARAM[lang])}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackEvent('hub_click', { app: a.name, lang })}
                    className="flex items-center justify-between gap-3 py-3.5 group"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <h3 className="t-card text-[#191f28] uppercase leading-snug tracking-tight"><SafeText text={a.name} /></h3>
                        {/* 심사 미제출 앱 표시 — 본체 3앱(Kedheon·FactFilter·Hangang)과 즉시 구분 */}
                        {HUB_SOON_URLS.includes(a.url) && <SoonBadge lang={lang} />}
                      </div>
                      <p className="t-sub text-[#4e5968] mt-1 leading-[1.55] break-keep"><SafeText text={a.role} /></p>
                    </div>
                    <span aria-hidden="true" className="shrink-0 t-tag text-[#6b7684] group-hover:text-[#191f28] group-hover:translate-x-0.5 transition-all">↗</span>
                  </a>
                </li>
              ))}
            </ul>
            {/* 해커톤 본체 3앱 vs 연계 확장 앱 구분 — 위치만 정확히, 3대 앱 구조·디자인은 그대로 */}
            {L.hubNote && (
              <p className="t-tag text-[#6b7684] leading-[1.6] break-keep mt-2"><SafeText text={L.hubNote} /></p>
            )}

            {/* ── 04 범(Beom) 이야기 — 네 앱의 캐릭터가 왜 모두 범인가 (2026-12-15 컨셉 통합) ── */}
            <SectionHeader
              variant="editorial"
              no="04"
              id="beom-story"
              title={H.beomStory.title}
              desc={H.beomStory.desc}
            />
            <BeomStory lang={heroLang} />

            {/* ── 05 유저 보상 & 범 마패 4종 (선착순 3,141 · 3,141 · 1,000 · 314명) ── */}
            <SectionHeader variant="editorial" no="05" title={H.rewardsTitle} desc={H.rewardsDesc} />
            <MapaeRewards
              lang={lang}
              beomTotal={beomToken}
              authenticated={authenticated}
              claiming={claiming}
              notice={rewardNotice}
              onClaim={handleFinanceConversion}
              claimLabel={L.convertBtn}
            >
              {/* 05 안쪽 — 마패 등급(1 / 3 / 5 π) 실결제 · 서버 원장 판독 */}
              <MapaeGrade lang={lang} />
            </MapaeRewards>

            {/* ── 06 K-놀이 체험 · 월남뽕 — 마패 다음, 가볍게 한 판(설치·로그인 없이) ── */}
            <SectionHeader
              variant="editorial"
              no="06"
              id="wolna-head"
              title={
                <>
                  {WNB_HEAD[lang === 'KR' ? 'KR' : 'EN'].title}
                  {/* 월남뽕은 심사 제출 대상은 아니지만 지금 무료로 플레이할 수 있다 — '준비 중'이 아니라 '무료 체험' */}
                  <FreePlayBadge lang={lang} className="ml-2 align-middle" />
                </>
              }
              desc={WNB_HEAD[lang === 'KR' ? 'KR' : 'EN'].desc}
            />
            <WolnambbongSection lang={lang} />

            {/* ── 07 파트너십 · 생태계 ── */}
            <SectionHeader variant="editorial" no="07" title={L.partnership} desc={L.partnershipDesc} />
            {/* 기본 접힘 — 필요할 때만 펼쳐 보는 B2B 제안 폼 (겉박스 없음) */}
            <details className="border-t border-[#e5e8eb]">
              <summary className="cursor-pointer select-none list-none py-3 flex items-center justify-between gap-2 text-[#191f28] transition-colors group">
                <span className="flex items-center gap-2 min-w-0">
                  <span translate="no" className="notranslate t-tag font-mono text-[#6b7684] leading-none shrink-0">B2B</span>
                  <span className="t-card truncate tracking-tight"><SafeText text={H.partnerToggle} /></span>
                </span>
                <span className="shrink-0 t-tag text-[#6b7684] group-hover:text-[#191f28]"><SafeText text={H.partnerHint} /> ▾</span>
              </summary>
              <div className="pb-2 space-y-3">
                <p className="text-[#4e5968] t-sub leading-[1.6]"><SafeText text={L.partnerLead} /></p>
                {partnerTicket && (
                  <div className="border-l-2 border-black pl-3 py-1">
                    <p className="text-[#6b7684] t-tag uppercase">{L.ticketLabel}</p>
                    <p translate="no" className="notranslate text-[#191f28] t-card font-mono mt-1">{partnerTicket}</p>
                    <p className="text-[#4e5968] t-sub mt-1"><SafeText text={L.propDoneAlert} /></p>
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 z-10 relative">
                    <input value={partner.corp} onChange={e => setPartner({ ...partner, corp: e.target.value })} placeholder={L.corpName} className="bg-[#f4f5f7] border border-[#e5e8eb] rounded-lg p-3 t-body text-[#191f28] placeholder-[#6b7684] outline-none focus:bg-white focus:border-[#191f28]" />
                    <input value={partner.manager} onChange={e => setPartner({ ...partner, manager: e.target.value })} placeholder={L.manager} className="bg-[#f4f5f7] border border-[#e5e8eb] rounded-lg p-3 t-body text-[#191f28] placeholder-[#6b7684] outline-none focus:bg-white focus:border-[#191f28]" />
                    <input value={partner.email} onChange={e => setPartner({ ...partner, email: e.target.value })} type="email" inputMode="email" placeholder={L.email} className="bg-[#f4f5f7] border border-[#e5e8eb] rounded-lg p-3 t-body text-[#191f28] placeholder-[#6b7684] outline-none focus:bg-white focus:border-[#191f28]" />
                    <input value={partner.contact} onChange={e => setPartner({ ...partner, contact: e.target.value })} type="tel" inputMode="tel" placeholder={L.contact} className="bg-[#f4f5f7] border border-[#e5e8eb] rounded-lg p-3 t-body text-[#191f28] placeholder-[#6b7684] outline-none focus:bg-white focus:border-[#191f28]" />
                </div>
                <textarea value={partner.msg} onChange={e => setPartner({ ...partner, msg: e.target.value })} placeholder={L.vision} className="w-full bg-[#f4f5f7] border border-[#e5e8eb] rounded-lg p-4 t-body text-[#191f28] placeholder-[#6b7684] h-24 outline-none focus:bg-white focus:border-[#191f28] z-10 relative text-left" />
                <button onClick={handlePartnerSubmit} disabled={sending} className="w-full bg-[#191f28] text-white py-3.5 rounded-md t-btn hover:bg-[#2b3340] transition-colors uppercase active:scale-[0.99] disabled:opacity-60">{L.submit}{!authenticated && ' 🔒'}</button>
                <div aria-live="polite" role="status" className="min-h-[18px]">
                  {partnerNotice && (
                    <p className="t-sub text-[#dc2626] border-l-2 border-[#dc2626] pl-2.5 py-0.5"><SafeText text={partnerNotice} /></p>
                  )}
                </div>
              </div>
            </details>
          </div>
        )}
        {/* 독립 브랜드 소개 — 법적 문서 바로 위에 같은 규격으로 */}
        <div className="mt-4 flex justify-center">
          <a
            href="/about"
            className="t-tag inline-flex min-h-[24px] items-center text-neutral-500 hover:text-[#191f28] underline underline-offset-2 decoration-neutral-300 transition-colors px-1 py-1"
          >
            <SafeText text={H.about} />
          </a>
        </div>
        {/* 해커톤 본체 3앱 구분 — 푸터에서도 같은 문장(허브·범 도우미 FAQ와 일치) */}
        <HackathonNote ko={lang === 'KR'} className="mt-4" />
        <LegalLinks lang={lang} className="mt-1 mb-2" />
      </main>

      <AppDock active="KEDHEON" />
    </div>
  );
}
