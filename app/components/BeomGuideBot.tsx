'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { usePi } from './PiProvider';

/* ------------------------------------------------------------------
 * 🐆 범 도우미 — 6대 앱 공통 스마트 가이드 봇 (API 비용 0원)
 *
 *  · AI/외부 API를 한 번도 부르지 않는다. 아래 FAQ 표가 유일한 지식원이고,
 *    검색은 브라우저 안에서 문자열 매칭으로 끝나므로 0.01초 안에 결과가 뜬다.
 *  · 현재 앱은 window.location.hostname(서브도메인)과 usePathname()을 모두 보고 판별한다.
 *    (hangang.kedheon.com 은 미들웨어가 /hangang 으로 리라이트하므로 주소창 경로가 '/'다.
 *     그래서 호스트 판별이 먼저다.)
 *  · /privacy · /terms 같은 공통 문서에서는 깔끔하게 아무것도 그리지 않는다.
 *  · 디자인: White / Black / Red(#DC2626) · 하단 독(z-1000) 위 bottom-24 에 뜬다.
 *  · 접근성: 44px 이상 터치 영역, aria-label·aria-expanded, Escape 로 닫기,
 *    alert() 미사용(모든 안내는 화면 안 문장), 스크린리더용 aria-live 안내.
 * ------------------------------------------------------------------ */

type Lang = 'KR' | 'EN';
type AppKey = 'kedheon' | 'civil' | 'factfilter' | 'hangang' | 'xaea12' | 'vendor';
type FeedbackCategory = 'idea' | 'bug' | 'other';
type Bi = { ko: string; en: string };

interface Faq {
  id: string;
  app: AppKey;
  q: Bi;
  a: Bi;
  /** 검색 키워드 — 한국어·영어를 함께 둔다 */
  kw: string[];
  /** 같은 페이지 안에서 이동할 섹션 id ('top' = 맨 위) */
  anchor?: string;
  /** 앱·게임으로 보내는 링크 */
  href?: string;
  linkLabel?: Bi;
}

const APP_META: Record<AppKey, { name: string; role: Bi; home: string }> = {
  kedheon: { name: 'Kedheon', role: { ko: '계정·포털', en: 'Account · portal' }, home: 'https://kedheon.com' },
  civil: { name: 'Civil', role: { ko: 'KYC 1인 1표 투표', en: 'KYC one-person-one-vote' }, home: 'https://civil.kedheon.com' },
  factfilter: { name: 'FactFilter', role: { ko: '팩트체크·언론 책임', en: 'Fact-check · press ledger' }, home: 'https://factfilter.kedheon.com' },
  hangang: { name: 'Hangang', role: { ko: '방한 K-실물 경제', en: 'K-real economy for visitors' }, home: 'https://hangang.kedheon.com' },
  xaea12: { name: 'XAEA12', role: { ko: '게임 포인트 · 선물하기', en: 'Game points · gifting hub' }, home: 'https://xaea12.kedheon.com' },
  vendor: { name: 'Vendor', role: { ko: '인력·중고·B2B 실물거래', en: 'Work · local · B2B trade' }, home: 'https://vendor.kedheon.com' }
};

const APP_KEYS = Object.keys(APP_META) as AppKey[];

/** 앱별 맞춤 질문 — 앱당 5개, 모두 실제 화면의 기능·문구와 맞춘 답이다. */
const FAQS: Faq[] = [
  /* ── KEDHEON ───────────────────────────────────────────────── */
  {
    id: 'k-apps',
    app: 'kedheon',
    q: { ko: '6대 앱에는 무엇이 있나요?', en: 'What are the six apps?' },
    a: {
      ko: 'Kedheon(포털·계정·K-놀이) · Civil(KYC 1인 1표 투표) · FactFilter(팩트체크·언론 책임 원장) · Hangang(방한 K-실물 경제) · XAEA12(게임 포인트·선물하기 허브) · Vendor(인력·중고·B2B 실물거래)입니다. 이 중 Pi Next 해커톤 제출 본체는 Kedheon · FactFilter · Hangang 3개 앱이고, Civil · Vendor · XAEA12 는 심사에 제출하지 않은 연계 확장 앱이라 화면에 ‘준비 중’으로 표시됩니다. 월남뽕 K-놀이도 제출 대상은 아니지만 지금 무료로 플레이할 수 있고, 월남뽕 화투 게임은 Kedheon의 K-놀이 체험(/wolnambbong.html)에서 즐깁니다.',
      en: 'Kedheon (portal, account and K-play), Civil (KYC one-person-one-vote), FactFilter (fact-check and press accountability ledger), Hangang (the K-real economy for visitors), XAEA12 (the game-point and gifting hub) and Vendor (work, local and B2B trade) — all carried by one π account, with the Wolnambbong hwatu game played in Kedheon\'s K-play section (/wolnambbong.html). The three apps submitted to the Pi Next hackathon are Kedheon, FactFilter and Hangang; Civil, Vendor and XAEA12 are linked extension apps that were not submitted for review, so they are marked ‘Coming soon’. The Wolnambbong K-play is not part of the submission either, but it is open now as a free play.'
    },
    kw: ['6대', '앱', '소개', '연계', '허브', '어떤', '종류', 'apps', 'six', 'hub', 'kedheon', 'portfolio'],
    anchor: 'hub'
  },
  {
    id: 'k-login',
    app: 'kedheon',
    q: { ko: 'Pi 로그인은 어떻게 하나요?', en: 'How do I sign in with Pi?' },
    a: {
      ko: 'Pi Browser 안에서 이 앱을 열면 Pi로 로그인해 π 계정(닉네임·uid)을 확인합니다. 로그인한 파이오니어만 투표·결제 같은 실행 버튼이 열리고, 일반 브라우저에서는 읽기 전용으로 보입니다.',
      en: 'Open the app inside Pi Browser and it signs in with Pi, confirming your π username and uid. Signed-in Pioneers get the action buttons (vote, pay); in a normal browser the app stays read-only.'
    },
    kw: ['로그인', '인증', '파이', 'pi', 'kyc', 'login', 'sign in', 'connect', '지갑', 'wallet'],
    anchor: 'top'
  },
  {
    id: 'k-pass',
    app: 'kedheon',
    q: { ko: 'Kedheon.pi Pass(구독)는 무엇인가요?', en: 'What is the Kedheon.pi Pass?' },
    a: {
      ko: '30일 통합 이용권으로 Kedheon·FactFilter·Hangang 3개 앱에 함께 적용됩니다. 회원번호에 따라 갱신가가 0.5 / 0.7 / 1 Pi이고, Genesis(1~3,141번)는 첫 30일이 무료입니다. Hangang 저장은 패스 사용자에게 무제한입니다.',
      en: 'A 30-day pass that covers three apps at once: Kedheon, FactFilter and Hangang. Renewal is 0.5 / 0.7 / 1 Pi by member number, Genesis (No. 1–3,141) gets the first 30 days free, and Hangang saves are unlimited with the pass.'
    },
    kw: ['패스', 'pass', '구독', '이용권', '가격', '무료', 'subscription', '결제', 'pi', 'genesis'],
    anchor: 'top'
  },
  {
    id: 'k-beom',
    app: 'kedheon',
    q: { ko: '🐾 BEOM(발자국)은 무엇인가요?', en: 'What is 🐾 BEOM?' },
    a: {
      ko: 'BEOM(발자국)은 서버 원장(/api/beom) 하나에 쌓이는 활동 포인트입니다. Kedheon · FactFilter · Hangang 3개 앱의 잔액과 등급이 100% 연동되어, 어느 앱에서 적립해도 같은 잔액입니다. 출석은 하루 1회 +50(Kedheon.pi Pass 사용자는 ×1.5 → +75), 팩트필터 검증 사례 읽기는 1건당 +1(하루 최대 10), 의견·건의는 하루 1회 +10(3개 앱 합산)입니다. 유효기간은 없고 — 자진 탈퇴나 부정 적립이 확인될 때만 회수됩니다. 현금 교환·출금·토큰 전환은 보장되지 않으며, 사용처는 마패 등급·한정 배지·향후 기능 우대입니다. Civil 은 시범 운영이라 정식 원장 연동 뒤에 같은 원장으로 들어옵니다.',
      en: 'BEOM is an activity point kept in a single server ledger (/api/beom). Balances and tiers are fully linked across Kedheon, FactFilter and Hangang, so earning in one app shows the same balance in all three. Attendance is +50 once a day (×1.5 → +75 with Kedheon.pi Pass), reading a FactFilter case is +1 (up to 10 a day), and an opinion or suggestion is +10 once a day (combined across the three apps). It never expires — points are recovered only when you close your account yourself or abuse is confirmed. Cash exchange, withdrawal and token conversion are not guaranteed; it is used for mapae tiers, limited badges and priority in future features. Civil is in pilot and joins the same ledger once the formal ledger is connected.'
    },
    kw: ['beom', '범', '포인트', '발자국', '리워드', '적립', '출석', '유효기간', '소멸', 'point', 'reward', 'attendance', 'expire', 'ledger'],
    anchor: 'beom-story'
  },
  {
    id: 'k-move',
    app: 'kedheon',
    q: { ko: '다른 앱으로 어떻게 이동하나요?', en: 'How do I move to another app?' },
    a: {
      ko: '화면 맨 아래 하단 독에서 KEDHEON · CIVIL · FACTFILTER · HANGANG · XAEA12 · VENDOR 로 바로 이동합니다. 서브도메인(civil.kedheon.com 등)으로 열어도 같은 앱이며, 로그인 상태는 앱마다 따로 확인합니다.',
      en: 'Use the dock at the bottom of the screen to jump between KEDHEON, CIVIL, FACTFILTER, HANGANG, XAEA12 and VENDOR. Opening a subdomain (civil.kedheon.com etc.) is the same app, and sign-in is checked per app.'
    },
    kw: ['이동', '독', '메뉴', '전환', 'dock', 'navigate', 'switch', '앱'],
    anchor: 'hub'
  },

  /* ── CIVIL ─────────────────────────────────────────────────── */
  {
    id: 'c-1p1v',
    app: 'civil',
    q: { ko: '1인 1표 KYC 원칙이 뭔가요?', en: 'What is the KYC one-person-one-vote rule?' },
    a: {
      ko: '목표는 Pi KYC를 마친 파이오니어 한 사람의 1표입니다. 한 안건에 투표하면 그 안건에는 다시 투표할 수 없습니다. 지금은 시범 단계라 표가 이 기기에만 기록되고, 서버 원장이 연결되면 Pi 인증을 마친 계정만 1인 1표로 집계됩니다.',
      en: 'The goal is one vote per Pi KYC-verified Pioneer, and you cannot vote twice on one agenda. Today it is a pilot: a vote is kept on this device only, and once the server ledger is connected only Pi-verified accounts count, one vote each.'
    },
    kw: ['1인1표', '1인 1표', 'kyc', '실명', '투표', '원칙', 'one person one vote', 'vote', 'identity'],
    anchor: 'civil-agenda'
  },
  {
    id: 'c-ledger',
    app: 'civil',
    q: { ko: '중립 원장은 어떻게 지켜지나요?', en: 'How is the neutral ledger kept?' },
    a: {
      ko: '중립 원장은 표를 한 사람 1표로만 세고 결과를 조작하거나 지우지 않는 \'정확한 집계\' 원칙입니다. 그래서 한 안건에는 한 번만 투표할 수 있고, 다른 나라 안건은 참관(읽기)만 됩니다. 서버 원장은 지금 연동 중이라 화면에는 참여자 수·찬반율 숫자 대신 「시범 안건 · 로컬 테스트 / 서버 실집계 준비 중」만 표시합니다.',
      en: 'The neutral ledger is the "count exactly" rule: one vote per person, results neither edited nor erased. That is why you can vote only once per agenda and other countries\u2019 agendas are view-only. The server ledger is still being connected, so the screen shows "pilot agenda / live tally pending" instead of voter counts or approval percentages.'
    },
    kw: ['중립', '원장', '집계', '조작', '정확', 'ledger', 'neutral', 'count', 'tamper'],
    anchor: 'civil-agenda'
  },
  {
    id: 'c-vote',
    app: 'civil',
    q: { ko: '투표는 어떻게 참여하나요?', en: 'How do I take part in a vote?' },
    a: {
      ko: '국가를 고르면 그 나라 투표방이 열립니다. 내 국가와 글로벌 안건에는 1표를 남길 수 있고, 다른 나라 안건은 참관(읽기)만 됩니다. 안건은 시민이 직접 제안하면 그 투표방에 바로 올라갑니다. 링크 공유는 로그인 없이도 되고, 투표·제안에만 Pi 인증이 필요합니다.',
      en: 'Pick a country and its voting room opens. You can leave one vote on your own country and on Global agendas; other countries are view-only. Citizens can propose an agenda, which appears in that room right away. Sharing a link needs no sign-in; only voting and proposing ask for Pi authentication.'
    },
    kw: ['투표', '참여', '방법', '국가', '참관', '안건', '제안', 'vote', 'propose', 'agenda'],
    anchor: 'civil-agenda'
  },
  {
    id: 'c-238',
    app: 'civil',
    q: { ko: '지원 국가가 몇 개인가요?', en: 'How many countries are supported?' },
    a: {
      ko: '238개국 지원(ISO 3166-1) — 현재는 주요국을 시범 운영하고 있고, 전용 안건이 없는 나라는 기본 의제 3건으로 열려 첫 제안을 받을 수 있습니다. 상단의 🌐 전체 국가에서 이름이나 ISO 코드로 검색합니다.',
      en: '238 countries supported (ISO 3166-1) — major countries run in pilot now, and a country without its own agenda opens with three default agendas and can take the first proposal. Search by name or ISO code under 🌐 All countries.'
    },
    kw: ['238', '국가', '검색', '목록', 'country', 'iso', '글로벌'],
    anchor: 'civil-agenda'
  },
  {
    /* 해커톤 구분 — 제출 본체는 3대 앱, Civil 은 연계 확장 앱 (2026-12-15) */
    id: 'c-position',
    app: 'civil',
    q: { ko: 'Civil은 해커톤 3대 앱에 들어가나요?', en: 'Is Civil one of the three hackathon apps?' },
    a: {
      ko: '아닙니다. Pi Next 해커톤 제출 본체는 Kedheon · FactFilter · Hangang 3개 앱이고, Civil · Vendor · XAEA12 는 심사에 제출하지 않은 연계 확장 앱이라 이 화면에도 ‘준비 중’ 배지가 붙어 있습니다. Civil 은 그 3대 앱의 투표·제보를 맡는 확장으로, 본체 3앱의 구조와 디자인은 그대로입니다.',
      en: 'No. The apps submitted to the Pi Next hackathon are Kedheon, FactFilter and Hangang. Civil, Vendor and XAEA12 are linked extension apps that were not submitted for review, which is why this screen carries a ‘Coming soon’ badge. Civil extends the three with voting and citizen reports; the three core apps keep their structure and design.'
    },
    kw: ['해커톤', '본체', '확장', '연계', '3대', 'hackathon', 'core', 'extension', 'kedheon', 'factfilter', 'hangang'],
    anchor: 'top'
  },
  {
    id: 'c-beom',
    app: 'civil',
    q: { ko: 'Civil에서도 BEOM이 쌓이나요?', en: 'Does Civil earn BEOM?' },
    a: {
      ko: '지금은 아닙니다. Civil 은 시범 운영 단계라 투표·제안이 이 기기에만 기록되고 BEOM 원장도 아직 연결되지 않았습니다. 정식 원장이 붙으면 3대 앱(Kedheon · FactFilter · Hangang)과 같은 원장으로 통합됩니다. BEOM 은 현금 교환·출금·토큰 전환이 보장되지 않는 비금전적 기여 포인트입니다.',
      en: 'Not yet. Civil is in pilot: votes and proposals stay on this device and the BEOM ledger is not connected. Once the formal ledger is in place it joins the same ledger as Kedheon, FactFilter and Hangang. BEOM is a non-monetary contribution point — cash exchange, withdrawal and token conversion are not guaranteed.'
    },
    kw: ['beom', '범', '포인트', '적립', 'civil', '시범', '원장', 'point', 'ledger', 'pilot'],
    anchor: 'top'
  },
  {
    id: 'c-pool',
    app: 'civil',
    q: { ko: '1 Pi 시민 검증 풀은 무엇인가요?', en: 'What is the 1 Pi citizen pool?' },
    a: {
      ko: '안건 검증·감사 비용을 시민이 1 Pi로 후원하는 풀입니다. 후원한 파이는 238개국 안건의 KYC 검증·감사에만 쓰이고 지출 내역은 온체인에 공개됩니다. 결제는 Pi Browser 안에서만 진행됩니다.',
      en: 'A pool where citizens support verification and audits with 1 Pi. Contributions are used only for KYC checks and audits of agendas across 238 countries, and every spend is published on-chain. Payment runs inside Pi Browser only.'
    },
    kw: ['1pi', '후원', '검증', '풀', '기부', 'pool', 'donate', '결제', '감사'],
    anchor: 'civil-pool'
  },

  /* ── FACTFILTER ────────────────────────────────────────────── */
  {
    id: 'f-check',
    app: 'factfilter',
    q: { ko: '팩트체크는 어떻게 요청하나요?', en: 'How do I request a fact-check?' },
    a: {
      ko: '검증할 기사 URL이나 의심 문장을 🔍 팩트체크 요청에 넣으면 검증 큐에 접수되고 대기 순번이 나옵니다. Kedheon.pi Pass 사용자는 우선 큐로 배치됩니다. 판정은 루머/팩트로 원장에 남습니다.',
      en: 'Paste an article URL or a suspicious claim into 🔍 Fact-check Request and it enters the review queue with a position number. Kedheon.pi Pass holders go to the priority queue. Verdicts stay on the ledger as Rumour or Fact.'
    },
    kw: ['팩트체크', '검증', '요청', '큐', 'factcheck', 'verify', 'queue', 'url', '판정'],
    anchor: 'ff-tools'
  },
  {
    id: 'f-source',
    app: 'factfilter',
    q: { ko: '공식 1차 출처는 어떻게 확인하나요?', en: 'How do I check the official primary source?' },
    a: {
      ko: '결론보다 원문이 먼저입니다. 코어팀·기관의 공식 페이지(예: minepi.com 공식 공지)와 원문 문서를 직접 열어 날짜와 조항을 확인하세요. 2차 보도만 있는 주장은 \'미확인\'으로 다룹니다.',
      en: 'The original document comes before the conclusion. Open the official page (for example minepi.com announcements) and the source document to check dates and clauses yourself. A claim that exists only in second-hand reports is treated as unconfirmed.'
    },
    kw: ['출처', '원문', '공식', '1차', '확인', 'source', 'official', 'primary', '미확인'],
    anchor: 'ff-tools'
  },
  {
    id: 'f-topic',
    app: 'factfilter',
    q: { ko: '주제 링크(?topic=)는 어떻게 공유하나요?', en: 'How do I share a topic link (?topic=)?' },
    a: {
      ko: '팩트체크 카드의 주소 끝에 ?topic=<슬러그>를 붙이면 그 주제가 맨 위에 확대되어 열립니다(#슬러그도 같습니다). 주소창의 링크를 그대로 복사해 공유하면 받는 사람도 같은 카드를 봅니다.',
      en: 'Add ?topic=<slug> to the page address and that fact-check opens enlarged at the top (#slug works the same). Copy the address bar as it is — the person you send it to sees the same card.'
    },
    kw: ['공유', '링크', '주제', 'topic', 'share', 'slug', 'url', '확대'],
    href: 'https://factfilter.kedheon.com',
    linkLabel: { ko: 'FactFilter 열기', en: 'Open FactFilter' }
  },
  {
    id: 'f-report',
    app: 'factfilter',
    q: { ko: '제보할 때 2 Pi는 돌려받나요?', en: 'Is the 2 Pi report stake refunded?' },
    a: {
      ko: '네. 악성 채널·기자 제보는 2 Pi를 예치하면 KYC 시민 검증이 시작됩니다. 검증을 통과하면 환급을 신청할 수 있고, 확인 후 지갑으로 지급합니다. 허위·보복 제보를 막기 위한 장치이며, 결제는 Pi Browser 안에서만 진행됩니다.',
      en: 'Yes. Stake 2 Pi on a report about a malicious channel or reporter and KYC citizen review begins. If the report passes, you can request a refund — it is paid to your wallet after review. It exists to deter false or retaliatory reports, and payment runs inside Pi Browser only.'
    },
    kw: ['제보', '2pi', '에스크로', '환급', '보증금', 'report', 'refund', 'escrow', 'stake'],
    anchor: 'ff-tools'
  },
  {
    id: 'f-beom',
    app: 'factfilter',
    q: { ko: '팩트필터에서는 BEOM이 어떻게 쌓이나요?', en: 'How does FactFilter earn BEOM?' },
    a: {
      ko: '검증 사례를 펼쳐 읽으면 1건당 +1(하루 최대 10), 제보 +10, 증거 봉인 +5, 검증 +2, 좋아요·지지 +1이 적립됩니다(각 항목별 하루 상한). 잔액은 Kedheon · Hangang 과 같은 서버 원장(/api/beom)의 합계이고, Kedheon.pi Pass 사용자는 모든 기본 적립이 ×1.5입니다. 유효기간은 없으며 현금 교환·출금·토큰 전환은 보장되지 않습니다.',
      en: 'Opening a case to read earns +1 (up to 10 a day), a report +10, an evidence seal +5, verification +2 and a like or endorsement +1 — each with its own daily cap. The balance is the total in the same server ledger (/api/beom) as Kedheon and Hangang, and Kedheon.pi Pass holders get ×1.5 on every base award. Points do not expire, and cash exchange, withdrawal or token conversion is not guaranteed.'
    },
    kw: ['beom', '범', '포인트', '적립', '읽기', '제보', '봉인', 'point', 'earn', 'read', 'report', 'seal'],
    anchor: 'top'
  },
  {
    id: 'f-seal',
    app: 'factfilter',
    q: { ko: '증거 봉인은 무엇을 하나요?', en: 'What does sealing evidence do?' },
    a: {
      ko: '공익제보 증거를 SHA-256 해시로 봉인해 fact_evidence_seals에 남깁니다. 원문이 나중에 바뀌어도 봉인 시점의 해시가 남아 있어 위·변조 여부를 확인할 수 있습니다.',
      en: 'It seals evidence with a SHA-256 hash in fact_evidence_seals. Even if the original changes later, the hash from the moment of sealing remains, so tampering can be checked.'
    },
    kw: ['증거', '봉인', '해시', 'sha', 'evidence', 'seal', '위변조', '공익제보'],
    anchor: 'ff-tools'
  },

  /* ── HANGANG ───────────────────────────────────────────────── */
  {
    id: 'h-hangul',
    app: 'hangang',
    q: { ko: '한글 자판 도우미는 어디 있나요?', en: 'Where is the Korean keyboard helper?' },
    a: {
      ko: '#한글 자판 도우미 한 곳에 OS별 10초 설정, 레고 자모 조합, 내 이름 한글 변환, 카드·이름 발음 듣기(ko-KR)까지 모았습니다. 한국어를 처음 입력하는 팬은 여기서 시작하세요.',
      en: 'The Korean keyboard helper collects the 10-second OS setup, brick-style jamo assembly, your name in Hangul, and audio for card and name pronunciation (ko-KR). Start here if you are typing Korean for the first time.'
    },
    kw: ['자판', '한글', '키보드', 'keyboard', 'hangul', '입력', '이름', '발음', 'keyboard helper'],
    anchor: 'hangul'
  },
  {
    id: 'h-transit',
    app: 'hangang',
    q: { ko: '교통카드는 어떻게 사고 충전하나요?', en: 'How do I buy and load a transit card?' },
    a: {
      ko: '여권만으로 WOWPASS를 5,000원에 발급하고, 전국 키오스크 446대에서 외화를 원화로 충전할 수 있습니다. 티머니 학생·어린이 요금이 적용되고 잔액은 환불됩니다. 기후동행카드 단기권·KTX·따릉이는 \'02 교통·결제\'에 정리했습니다.',
      en: 'WOWPASS is issued for ₩5,000 with just a passport, and 446 kiosks nationwide load foreign cash as won. T-money student and child fares apply and the balance is refundable. The Climate Card short pass, KTX and Ttareungyi are under "02 Transit & payment".'
    },
    kw: ['교통', '카드', '티머니', '충전', '지하철', '버스', 'transit', 'tmoney', 'climate card', '결제'],
    anchor: 'journey-transit'
  },
  {
    id: 'h-tax',
    app: 'hangang',
    q: { ko: '택스리펀(환급)은 어디서 보나요?', en: 'Where do I find tax refund info?' },
    a: {
      ko: '택스리펀은 영수증 1건 15,000원 이상·여권 필수이고, 즉시환급은 1회 100만원 미만·총 500만원 이하입니다(실환급 5~8%). 전압·교통카드·휴관일까지 \'08 실속 정보\'에 모았습니다.',
      en: 'Tax refund needs a receipt of ₩15,000 or more plus your passport; instant refund is under ₩1M per time and ₩5M in total (5–8% back). Voltage, transit cards and closing days are in "08 Value packs".'
    },
    kw: ['택스리펀', '환급', '면세', 'tax refund', 'refund', 'taxfree', '실속 정보', '공항'],
    anchor: 'journey-tips'
  },
  {
    id: 'h-fan',
    app: 'hangang',
    q: { ko: 'K-컬처 팬심방은 무엇인가요?', en: 'What is the K-culture fan room?' },
    a: {
      ko: '아이돌·K-드라마·콘서트·문화·뷰티 등 6개 주제로 나뉜 팬 커뮤니티입니다. π로 로그인하면 글과 좋아요가 서버에 남고, 로그인 없이도 읽을 수 있습니다.',
      en: 'A fan community split into six topics — idol, K-drama, concert, culture, beauty and more. Sign in with π to save posts and likes on the server; reading needs no sign-in.'
    },
    kw: ['팬심방', '팬덤', '커뮤니티', 'fan', 'fanroom', '아이돌', 'kpop', '케이팝'],
    anchor: 'journey-fanroom'
  },
  {
    id: 'h-beom',
    app: 'hangang',
    q: { ko: '여행 중 쌓인 BEOM은 어디에 쓰나요?', en: 'Where does BEOM earned here go?' },
    a: {
      ko: '예약 +5, 요청·맛집 +2, 팬심방 글 +3이 서버 원장(/api/beom)에 적립되고, Kedheon · FactFilter 와 같은 잔액으로 합쳐집니다(항목별 하루 상한, Pass 사용자 ×1.5). 사용처는 마패 등급(ORIGIN · HUNTER · HONOR · PLATINUM), 한정 배지, 향후 생태계 기능 우대이며, 현금·출금·토큰 전환은 보장되지 않습니다.',
      en: 'A booking earns +5, a request or food note +2 and a fan-room post +3 in the server ledger (/api/beom), added to the same balance as Kedheon and FactFilter (daily cap per action, ×1.5 with Pass). It is used for mapae tiers (ORIGIN · HUNTER · HONOR · PLATINUM), limited badges and priority in future features; cash, withdrawal and token conversion are not guaranteed.'
    },
    kw: ['beom', '범', '포인트', '적립', '예약', 'point', 'earn', 'booking', 'mapae', '여행'],
    anchor: 'top'
  },
  {
    id: 'h-ticket',
    app: 'hangang',
    q: { ko: '콘서트 티켓은 어디서 예매하나요?', en: 'Where do I book concert tickets?' },
    a: {
      ko: '해외 팬은 NOL World · Melon Global · YES24 English · Ticketlink Global · KOPIS 5개 창구를 먼저 보세요. 여권 인증, 현장 수령, 관람 연령 규정을 \'04 콘서트·예매\'의 10단계로 정리했습니다.',
      en: 'International fans should start with the five global windows: NOL World, Melon Global, YES24 English, Ticketlink Global and KOPIS. Passport checks, on-site pickup and age rules are laid out in 10 steps under "04 Concert tickets".'
    },
    kw: ['콘서트', '예매', '티켓', '공연', 'ticket', 'concert', 'booking', 'nolo world', 'interpark'],
    anchor: 'journey-tickets'
  },

  /* ── 월남뽕 · K-놀이 — 게임은 Kedheon 포털(/wolnambbong.html)에 있다 ── */
  {
    id: 'x-rule',
    app: 'kedheon',
    q: { ko: '월남뽕 룰을 알려 주세요', en: 'How do you play Wolnambbong?' },
    a: {
      ko: '화투 48장의 숫자 1~12(1을 A로 읽습니다)로 하는 30초 승부입니다. 두 장을 깔고 세 번째 장이 두 숫자 사이에 들어오면 건 만큼 판돈에서 받고, 경계와 같거나 바깥이면 건 만큼 판돈에 넣습니다.',
      en: 'A 30-second game with the numbers 1–12 of a 48-card hwatu deck (1 reads as A). Two cards are laid down; if the third falls between them you take your stake from the pot, if it matches an edge or falls outside you pay your stake into the pot.'
    },
    kw: ['월남뽕', '룰', '규칙', '화투', '게임', 'hwatu', 'rule', 'game', 'between', '사이'],
    href: 'https://kedheon.com/wolnambbong.html',
    linkLabel: { ko: '월남뽕 시작', en: 'Play Wolnambbong' }
  },
  {
    id: 'x-ttaeng',
    app: 'kedheon',
    q: { ko: '땡이 나오면 어떻게 거나요?', en: 'What happens when I get a pair?' },
    a: {
      ko: '두 장이 같은 숫자(땡)면 업(더 높은 숫자) 또는 다운(더 낮은 숫자)을 골라 겁니다. 세 번째 장이 같은 숫자면 업·다운 모두 패배하고, 배당은 일반 사이값과 같은 1배입니다.',
      en: 'If the two cards match (a pair) you choose UP (a higher number) or DOWN (a lower one). If the third card is the same number, both UP and DOWN lose, and the payout is 1× like a normal between bet.'
    },
    kw: ['땡', '업', '다운', '같은숫자', 'pair', 'up', 'down', 'pair bet'],
    href: 'https://kedheon.com/wolnambbong.html',
    linkLabel: { ko: '월남뽕 시작', en: 'Play Wolnambbong' }
  },
  {
    id: 'x-ado',
    app: 'kedheon',
    q: { ko: '아도·쇼당은 무엇인가요?', en: 'What are ado and shodang?' },
    a: {
      ko: '아도는 판에 쌓인 머니 전액을 걸고, 이기면 팟을 통째로 쓸어가는 최대 베팅입니다(영문판 MAX). 고스톱에서 말하는 쇼당(판돈 걸기)은 이 게임에서 \'판돈 올리기\'(2,000~50,000원 단계)와 아도로 표현됩니다.',
      en: 'Ado stakes the entire pot and sweeps it all on a win — the maximum bet (MAX in English). What go-stop players call shodang (betting into the pot) appears here as "raise the pot" (2,000–50,000 steps) and ado.'
    },
    kw: ['아도', '쇼당', '베팅', '판돈', 'ado', 'max', 'bet', 'raise'],
    href: 'https://kedheon.com/wolnambbong.html',
    linkLabel: { ko: '월남뽕 시작', en: 'Play Wolnambbong' }
  },
  {
    id: 'x-point',
    app: 'xaea12',
    q: { ko: '포인트와 선물하기는 어떻게 쓰나요?', en: 'How do points and gifting work?' },
    a: {
      ko: '게임 포인트와 BEOM을 함께 씁니다. 응원 1회 15 BEOM, 선물 기록 +10, 출석 +10(7일 연속 +20)이고, 다른 앱의 선물하기와 매칭해 실물·서비스로 이어집니다.',
      en: 'Game points work together with BEOM: a cheer costs 15 BEOM, recording a gift earns +10, attendance +10 (7-day streak +20). Gifts match with the gifting boards of the other apps and lead to real goods and services.'
    },
    kw: ['포인트', '선물', '선물하기', 'beom', '응원', '출석', 'gift', 'point'],
    href: 'https://xaea12.kedheon.com',
    linkLabel: { ko: 'XAEA12 열기', en: 'Open XAEA12' }
  },
  {
    id: 'x-gift',
    app: 'xaea12',
    q: { ko: 'XAEA12는 어떤 앱의 선물을 잇나요?', en: 'Which apps does XAEA12 connect?' },
    a: {
      ko: 'BoPi World의 BOPIES, Pi ELF의 Sigil·Gems, Hangang·Kedheon의 🐾 BEOM처럼 각 앱의 게임 포인트가 모자랄 때 사연을 올리면, 여유 있는 파이오니어가 그 앱의 선물하기로 채워 줍니다. XAEA12는 그 선물을 정확히 기록하는 허브이고, 포인트를 발행·교환·보관하지는 않습니다.',
      en: 'When you are short of the game points of each app — BOPIES in BoPi World, Sigil and Gems in Pi ELF, 🐾 BEOM in Hangang and Kedheon — you post the shortfall and pioneers with a surplus fill it through that app’s gifting feature. XAEA12 is the hub that records each gift accurately; it never issues, exchanges or holds points.'
    },
    kw: ['선물', '선물하기', '매칭', '허브', 'bopies', 'sigil', 'gems', 'beom', 'gift', 'match', 'hub'],
    href: 'https://xaea12.kedheon.com',
    linkLabel: { ko: 'XAEA12 열기', en: 'Open XAEA12' }
  },
  {
    id: 'x-hall',
    app: 'kedheon',
    q: { ko: '명예의 전당과 등급은 어떻게 되나요?', en: 'How do the hall of fame and grades work?' },
    a: {
      ko: '1등급 풋내기부터 7등급 \'신\'까지 7단계이고, 전 등급을 합쳐 59,058석에 고유 번호가 붙습니다. 등급별로 하루 한 번 시드가 지급되고(미등급 50,000 ~ 7등급 150,000), 최초 달성 기록은 등급이 내려가도 남습니다.',
      en: 'Seven grades, from grade 1 rookie to grade 7 "God", with 59,058 seats across all grades, each with a unique number. A daily seed is granted by grade (50,000 unranked to 150,000 at grade 7), and the record of first achievement stays even if your grade drops.'
    },
    kw: ['명예의전당', '등급', '시드', '순위', 'hall of fame', 'rank', 'grade', 'seed', '좌석'],
    href: 'https://kedheon.com/wolnambbong.html',
    linkLabel: { ko: '명예의 전당 보기', en: 'See the hall of fame' }
  },

  /* ── VENDOR ────────────────────────────────────────────────── */
  {
    id: 'v-pay',
    app: 'vendor',
    q: { ko: 'Pi 결제는 어떻게 진행되나요?', en: 'How does Pi payment work?' },
    a: {
      ko: '정산은 \'Pi 직거래\'와 \'30/70 분할 지급\' 두 가지입니다. 보관형 에스크로(수령 후 정산)는 아직 준비 중이라 화면에도 \'준비 중\'으로만 표시합니다. 결제는 Pi Browser 안에서 진행됩니다.',
      en: 'There are two settlements: direct in Pi, and a 30/70 split. Held-in-escrow payment (settled on receipt) is not live yet and is labelled "not live yet" on screen. Payment runs inside Pi Browser.'
    },
    kw: ['결제', '파이', 'pi', '정산', '에스크로', 'escrow', 'payment', '분할', '정산'],
    anchor: 'deals'
  },
  {
    id: 'v-post',
    app: 'vendor',
    q: { ko: '입점·상품 등록은 어떻게 하나요?', en: 'How do I list an item or job?' },
    a: {
      ko: '\'거래·일감 직접 올리기\'에서 분류(👷인력 · 🥕당근 · 🛰️B2B), 국가·도시, 조건(Pi), 설명을 넣고 등록합니다. 0단계라 글은 이 기기에만 저장되고, 서버 원장 연동은 다음 단계입니다.',
      en: 'Use "Post your own listing": choose a rail (👷 Work, 🥕 Local, 🛰️ B2B), country and city, terms in Pi, and a description. At stage 0 posts are saved on this device only; the server ledger comes next.'
    },
    kw: ['입점', '등록', '상품', '올리기', '판매', 'post', 'listing', 'sell', '일감'],
    anchor: 'post'
  },
  {
    id: 'v-order',
    app: 'vendor',
    q: { ko: '주문은 어디서 확인하나요?', en: 'Where do I check my order?' },
    a: {
      ko: '지금은 \'내 거래함\'에서 내가 올린 글의 상태(모집중 → 예약중 → 완료)를 확인합니다. 실제 주문·결제 확인은 서버 원장 단계에서 열립니다.',
      en: 'For now, "My deals" shows the status of your listings (open → reserved → done). Real order and payment tracking opens with the server ledger stage.'
    },
    kw: ['주문', '확인', '거래함', '상태', 'order', 'status', 'my deals', '예약중'],
    anchor: 'deals'
  },
  {
    id: 'v-rail',
    app: 'vendor',
    q: { ko: '3개 레일은 무엇인가요?', en: 'What are the three rails?' },
    a: {
      ko: '👷인력(일감 ↔ 내 기술·시간), 🥕당근(팔기·구하기·나눔), 🛰️B2B(판매·견적 요청)입니다. 반경은 동네·도시·국가·글로벌 4단계로 좁힐 수 있습니다.',
      en: '👷 Work (jobs ↔ your skills and time), 🥕 Local (sell, want, give away) and 🛰️ B2B (sell, request a quote). The radius narrows in four steps: neighbourhood, city, country, global.'
    },
    kw: ['레일', '인력', '당근', 'b2b', '일감', '중고', '거래', 'rail', 'radius'],
    anchor: 'deals'
  },
  {
    id: 'v-safe',
    app: 'vendor',
    q: { ko: '거래할 때 안전장치는 있나요?', en: 'What keeps a deal safe?' },
    a: {
      ko: '만남은 공공장소에서, 대형 실물·B2B는 30/70 분할로 하고 잔금은 인도·검수 후에 지급합니다. 신뢰는 지어낸 완료율 대신 측정값(발자국)만 보여 줍니다.',
      en: 'Meet in a public place; heavy goods and B2B use a 30/70 split with the balance after delivery and inspection. Trust is shown with measured values (footprints) instead of invented completion rates.'
    },
    kw: ['안전', '사기', '신뢰', '검수', 'safety', 'trust', 'scam', 'inspect'],
    anchor: 'safety'
  }
];

const UI = {
  KR: {
    open: '범 도우미 열기',
    close: '닫기',
    title: '범 도우미',
    subtitle: '이 앱 안내',
    intro: '이 앱에 대해 바로 답해 드립니다. AI 호출 없이 앱 안에서 답합니다.',
    search: '키워드 검색 — 자판, KYC, 결제, 환급…',
    searchLabel: '질문 키워드 검색',
    common: '자주 묻는 질문',
    results: (n: number) => `검색 결과 ${n}개`,
    noResult: '일치하는 질문이 없습니다. 다른 키워드로 찾아보세요.',
    answer: '답변',
    back: '← 질문 목록',
    goSection: '이 섹션으로 이동',
    goApp: (name: string) => `${name} 앱 열기`,
    fromOther: (name: string) => `이 답변은 ${name} 앱의 안내입니다.`,
    moved: '해당 섹션으로 이동했습니다.',
    footer: 'API 비용 0원 · 6대 앱 공통',
    langLabel: '언어 선택',
    langKr: '한국어',
    langEn: 'English',
    /* ── 의견·건의 ── */
    tabGuide: '안내',
    tabFeedback: '💬 의견·건의',
    fbTabLabel: '범 도우미 보기 선택',
    fbTitle: '의견·건의 보내기',
    fbIntro: '불편한 점이나 아이디어를 남겨 주세요. 운영자가 직접 읽습니다.',
    fbCategory: '분류',
    fbCats: { idea: '기능 제안', bug: '불편·오류', other: '기타' } as Record<FeedbackCategory, string>,
    fbMessage: '내용',
    fbPlaceholder: '5~500자로 적어 주세요. 예: 한글 자판 안내에 베트남어가 있으면 좋겠어요.',
    fbCount: (n: number) => `${n}/500`,
    fbSend: '보내기',
    fbSending: '보내는 중…',
    fbAs: (u: string) => `π @${u} 이름으로 함께 보냅니다.`,
    fbAnon: '로그인하지 않아도 보낼 수 있습니다.',
    fbPrivacy: '서비스 개선에만 씁니다. 이름·전화번호는 받지 않습니다.',
    fbThanks: (ref: string) => `잘 받았습니다. 접수번호 ${ref}`,
    fbBeom: (n: number) => `· 의견 참여 +${n} BEOM 적립`,
    fbErrShort: '5자 이상 적어 주세요.',
    fbErrLong: '500자까지 보낼 수 있습니다.',
    fbErrCooldown: (s: number) => `방금 보내셨습니다. ${s}초 뒤에 다시 보낼 수 있습니다.`,
    fbErrWait: (s: number) => `잠시 뒤 다시 보내 주세요. (${s}초) 네트워크에 요청이 몰렸습니다.`,
    fbErrLimit: '오늘 보낼 수 있는 건수를 넘었습니다. 내일 다시 보내 주세요.',
    fbErrDb: '지금은 접수 저장소에 연결하지 못했습니다. 잠시 뒤 다시 보내 주세요.',
    fbErrNet: '연결이 잠시 끊겼습니다. 잠시 뒤 다시 보내 주세요.'
  },
  EN: {
    open: 'Open Beom Guide',
    close: 'Close',
    title: 'Beom Guide',
    subtitle: 'Guide for this app',
    intro: 'Instant answers about this app — no AI calls, answered inside the app.',
    search: 'Search — keyboard, KYC, payment, refund…',
    searchLabel: 'Search questions by keyword',
    common: 'Common questions',
    results: (n: number) => `${n} result${n === 1 ? '' : 's'}`,
    noResult: 'No matching question. Try another keyword.',
    answer: 'Answer',
    back: '← All questions',
    goSection: 'Go to this section',
    goApp: (name: string) => `Open ${name}`,
    fromOther: (name: string) => `This answer comes from the ${name} app.`,
    moved: 'Moved to the section.',
    footer: 'Zero API cost · shared by all six apps',
    langLabel: 'Language',
    langKr: '한국어',
    langEn: 'English',
    /* ── feedback ── */
    tabGuide: 'Guide',
    tabFeedback: '💬 Feedback',
    fbTabLabel: 'Beom Guide view',
    fbTitle: 'Send feedback',
    fbIntro: 'Leave a problem or an idea — the operator reads every note.',
    fbCategory: 'Category',
    fbCats: { idea: 'Feature idea', bug: 'Problem or bug', other: 'Other' } as Record<FeedbackCategory, string>,
    fbMessage: 'Message',
    fbPlaceholder: 'Write 5–500 characters. e.g. Please add Vietnamese to the Korean keyboard guide.',
    fbCount: (n: number) => `${n}/500`,
    fbSend: 'Send',
    fbSending: 'Sending…',
    fbAs: (u: string) => `Sent with your π @${u}.`,
    fbAnon: 'You can send this without signing in.',
    fbPrivacy: 'Used only to improve the service. No name or phone number is collected.',
    fbThanks: (ref: string) => `Received. Reference ${ref}`,
    fbBeom: (n: number) => `· +${n} BEOM for your contribution`,
    fbErrShort: 'Please write at least 5 characters.',
    fbErrLong: 'Up to 500 characters.',
    fbErrCooldown: (s: number) => `You just sent one. Try again in ${s}s.`,
    fbErrWait: (s: number) => `Please try again shortly (${s}s). The network is busy.`,
    fbErrLimit: 'You reached today’s limit. Please try again tomorrow.',
    fbErrDb: 'The feedback store is not reachable right now. Please try again shortly.',
    fbErrNet: 'The connection dropped. Please try again shortly.'
  }
} as const;

/** 호스트·경로로 현재 앱을 판별한다. 공통 문서(/privacy·/terms)는 null(미노출). */
function detectApp(hostname: string, pathname: string): AppKey | null {
  const host = (hostname || '').toLowerCase();
  const path = (pathname || '/').toLowerCase();

  // 공통 문서에서는 깔끔하게 노출하지 않는다.
  if (/^\/(privacy|terms)(\/|$)/.test(path)) return null;

  const sub = host.match(/^([a-z0-9-]+)\.kedheon\.com$/)?.[1];
  if (sub && (APP_KEYS as string[]).includes(sub)) return sub as AppKey;
  if (sub === 'www') return 'kedheon';

  for (const key of APP_KEYS) {
    if (path === `/${key}` || path.startsWith(`/${key}/`)) return key;
  }

  // 미리보기 도메인·로컬 등에서 루트면 Kedheon 기본 안내.
  if (path === '/' || path === '') return 'kedheon';
  return null;
}

/** 검색 점수 — 0이면 결과에서 뺀다. 표가 작아 선형 탐색으로도 즉시 끝난다. */
function scoreOf(f: Faq, query: string): number {
  const q = query.toLowerCase().trim();
  if (!q) return 0;
  const meta = APP_META[f.app];
  const hay = [
    f.q.ko, f.q.en, f.a.ko, f.a.en,
    f.kw.join(' '), meta.name, meta.role.ko, meta.role.en
  ].join(' ').toLowerCase();

  let score = 0;
  if (f.kw.some(k => k.toLowerCase() === q)) score += 8;
  else if (f.kw.some(k => k.toLowerCase().includes(q))) score += 4;
  if (f.q.ko.toLowerCase().includes(q)) score += 5;
  if (f.q.en.toLowerCase().includes(q)) score += 5;
  if (score === 0 && hay.includes(q)) score += 2;
  if (score === 0) {
    const tokens = q.split(/\s+/).filter(Boolean);
    if (tokens.length > 1 && tokens.every(t => hay.includes(t))) score += 1;
  }
  return score;
}

const noSubscribe = () => () => {};
const getTrue = () => true;
const getFalse = () => false;
const getHost = () => window.location.hostname;
const getEmpty = () => '';

/** 브라우저가 만든 무작위 세션 값 — 같은 사람의 연속 제출을 30초 막는 데만 쓴다(개인정보 아님). */
function feedbackSession(): string {
  const KEY = 'beom-feedback-session';
  try {
    const saved = window.localStorage.getItem(KEY);
    if (saved && /^[a-z0-9-]{8,64}$/.test(saved)) return saved;
    const bytes = new Uint8Array(12);
    if (typeof window.crypto?.getRandomValues === 'function') window.crypto.getRandomValues(bytes);
    else for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
    const id = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    window.localStorage.setItem(KEY, id);
    return id;
  } catch {
    return '';
  }
}

/** 결과 문구는 코드로 보관하고 그릴 때 현재 언어로 만든다 — 보낸 뒤 언어를 바꿔도 문구가 따라온다. */
type NoticeCode = 'thanks' | 'short' | 'long' | 'cooldown' | 'wait' | 'limit' | 'db' | 'net';
interface Notice {
  tone: 'ok' | 'err';
  code: NoticeCode;
  retry?: number;
  ref?: string;
  /** 적립된 BEOM (의견·건의 +10) — 서버가 실제로 기록했을 때만 붙는다 */
  beom?: number;
}

type UiStrings = (typeof UI)['KR'] | (typeof UI)['EN'];

function noticeText(n: Notice, t: UiStrings): string {
  switch (n.code) {
    case 'thanks':
      return n.beom && n.beom > 0
        ? `${t.fbThanks(n.ref || '')} ${t.fbBeom(n.beom)}`
        : t.fbThanks(n.ref || '');
    case 'short':
      return t.fbErrShort;
    case 'long':
      return t.fbErrLong;
    case 'cooldown':
      return t.fbErrCooldown(Math.max(1, n.retry || 30));
    case 'wait':
      return t.fbErrWait(Math.max(1, n.retry || 60));
    case 'limit':
      return t.fbErrLimit;
    case 'db':
      return t.fbErrDb;
    default:
      return t.fbErrNet;
  }
}

/** 범 도우미 안의 「의견·건의」 폼 — 비로그인도 보낼 수 있다. 결과는 alert 없이 화면 안 문장으로. */
function FeedbackForm({ app, lang }: { app: AppKey; lang: Lang }) {
  const t = UI[lang];
  const { username, accessToken } = usePi();
  const [category, setCategory] = useState<FeedbackCategory>('idea');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const trimmed = text.trim();

  const send = useCallback(async () => {
    if (sending) return;
    if (trimmed.length < 5) {
      setNotice({ tone: 'err', code: 'short' });
      return;
    }
    if (trimmed.length > 500) {
      setNotice({ tone: 'err', code: 'long' });
      return;
    }

    setSending(true);
    setNotice(null);
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          app,
          lang,
          category,
          message: trimmed,
          piUsername: username,
          session: feedbackSession()
        })
      });
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; ref?: string; id?: number; error?: string; retry?: number }
        | null;

      if (res.ok && data?.ok) {
        setText('');
        setNotice({ tone: 'ok', code: 'thanks', ref: data.ref || (data.id ? `#${data.id}` : '') });
        /* 의견·건의 적립 — 3대 본체 앱에서만 +10 BEOM(서버가 1일 1회·3앱 합산으로 판정).
           Civil·XAEA12·Vendor 는 원장 미연동(시범)이라 적립을 부르지 않는다. */
        if (accessToken && (app === 'kedheon' || app === 'factfilter' || app === 'hangang')) {
          void (async () => {
            try {
              const beomRes = await fetch('/api/beom', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
                body: JSON.stringify({ app, action: 'opinion' })
              });
              const beom = (await beomRes.json().catch(() => null)) as
                | { ok?: boolean; recorded?: boolean; delta?: number }
                | null;
              if (beom?.ok && beom.recorded && Number(beom.delta) > 0) {
                setNotice({
                  tone: 'ok',
                  code: 'thanks',
                  ref: data.ref || (data.id ? `#${data.id}` : ''),
                  beom: Number(beom.delta)
                });
              }
            } catch {
              /* 적립 실패는 접수를 되돌리지 않는다 — 잔액은 다음 조회에서 맞춰진다. */
            }
          })();
        }
      } else if (data?.error === 'cooldown') {
        setNotice({ tone: 'err', code: 'cooldown', retry: Number(data.retry) || 30 });
      } else if (data?.error === 'too_many_requests') {
        setNotice({ tone: 'err', code: 'wait', retry: Number(data.retry) || 60 });
      } else if (data?.error === 'daily_limit') {
        setNotice({ tone: 'err', code: 'limit' });
      } else if (data?.error === 'message_too_short') {
        setNotice({ tone: 'err', code: 'short' });
      } else if (data?.error === 'message_too_long') {
        setNotice({ tone: 'err', code: 'long' });
      } else if (data?.error === 'db_unconfigured' || data?.error === 'db_error') {
        setNotice({ tone: 'err', code: 'db' });
      } else {
        setNotice({ tone: 'err', code: 'net' });
      }
    } catch {
      setNotice({ tone: 'err', code: 'net' });
    } finally {
      setSending(false);
    }
  }, [app, category, lang, sending, trimmed, username]);

  return (
    <form
      data-beom-guide="feedback-form"
      onSubmit={e => {
        e.preventDefault();
        void send();
      }}
    >
      <h3 className="t-card text-black leading-snug">{t.fbTitle}</h3>
      <p className="t-sub text-neutral-500 mt-0.5 mb-1.5">{t.fbIntro}</p>

      {/* 분류 — 44px 칩 3개 */}
      <div role="radiogroup" aria-label={t.fbCategory} className="mb-1.5">
        <p className="t-tag uppercase text-neutral-400 mb-0.5" aria-hidden>
          {t.fbCategory}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(t.fbCats) as FeedbackCategory[]).map(key => {
            const on = category === key;
            return (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => {
                  setCategory(key);
                  setNotice(null);
                }}
                className={`min-h-[44px] rounded-full border px-3 t-body transition-colors ${
                  on
                    ? 'border-[#dc2626] bg-[#dc2626] text-white'
                    : 'border-neutral-300 bg-white text-neutral-700 hover:border-black hover:text-black'
                }`}
              >
                {t.fbCats[key]}
              </button>
            );
          })}
        </div>
      </div>

      {/* 내용 */}
      <label htmlFor="beom-feedback-message" className="sr-only">
        {t.fbMessage}
      </label>
      <textarea
        id="beom-feedback-message"
        value={text}
        onChange={e => {
          setText(e.target.value);
          setNotice(null);
        }}
        placeholder={t.fbPlaceholder}
        maxLength={500}
        rows={3}
        aria-describedby="beom-feedback-count"
        className="w-full min-h-[84px] resize-y rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-2 t-body text-black placeholder-neutral-400 outline-none transition-colors focus:bg-white focus:border-black focus:ring-2 focus:ring-black/10"
      />
      <div className="flex items-center justify-between gap-2 mt-0.5 mb-1.5">
        <span className="t-tag text-neutral-400">{username ? t.fbAs(username) : t.fbAnon}</span>
        <span
          id="beom-feedback-count"
          className={`t-tag shrink-0 tabular-nums ${trimmed.length > 0 && trimmed.length < 5 ? 'text-[#dc2626]' : 'text-neutral-400'}`}
        >
          {t.fbCount(text.length)}
        </span>
      </div>

      <button
        type="submit"
        disabled={sending}
        className="w-full min-h-[44px] rounded-xl bg-[#dc2626] text-white t-btn hover:bg-black transition-colors active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {sending ? t.fbSending : t.fbSend}
      </button>

      {/* 결과 — alert 대신 화면 안 문장(스크린리더에도 안내) */}
      <div role="status" aria-live="polite" className="min-h-[1px]">
        {notice && (
          <p
            className={`mt-2 rounded-xl border px-3 py-2 t-sub leading-relaxed ${
              notice.tone === 'ok'
                ? 'border-[#dc2626]/25 bg-[#fef2f2] text-black'
                : 'border-[#dc2626] bg-[#fef2f2] text-[#991b1b]'
            }`}
          >
            {noticeText(notice, t)}
          </p>
        )}
      </div>

      <p className="t-tag text-neutral-400 mt-1.5 leading-relaxed">{t.fbPrivacy}</p>
    </form>
  );
}

/** 런처를 접어 두는 '맨 위' 구간(px). 첫 화면에서 카드·버튼 위에 얹히지 않게 한다. */
const TOP_HIDE_PX = 24;

/** 화면이 실제로 스크롤되는지 — 스크롤이 없는 짧은 화면에서는 접지 않는다(도우미를 잃지 않게). */
function pageScrolls(): boolean {
  if (typeof window === 'undefined') return false;
  return document.documentElement.scrollHeight > window.innerHeight + 40;
}

/** 지금이 '맨 위 첫 화면'인지. */
function atTop(): boolean {
  return typeof window !== 'undefined' && window.scrollY <= TOP_HIDE_PX;
}

export default function BeomGuideBot() {
  const pathname = usePathname() || '/';
  // 서버 렌더와 어긋나지 않도록 마운트 뒤에만 그린다(호스트는 브라우저에만 있다).
  const mounted = useSyncExternalStore(noSubscribe, getTrue, getFalse);
  const host = useSyncExternalStore(noSubscribe, getHost, getEmpty);

  const app = useMemo(() => detectApp(host, pathname), [host, pathname]);

  if (!mounted || !app) return null;
  return <BotPanel app={app} />;
}

function BotPanel({ app }: { app: AppKey }) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'guide' | 'feedback'>('guide');
  const [lang, setLang] = useState<Lang>('KR');
  const [query, setQuery] = useState('');
  const [answer, setAnswer] = useState<Faq | null>(null);
  const [status, setStatus] = useState('');
  /**
   * M-5 — 아래로 스크롤할 때 런처를 숨겨 카드 제목·출처 링크를 덮지 않게 한다.
   * 2026-12-11 — 맨 위(첫 화면)에서도 접어 둔다. 48px 런처가 첫 카드 우측 끝을 스치던 문제.
   *   · 스크롤을 조금이라도 내리면 바로 나타나므로 도우미를 못 찾는 일은 없다.
   */
  const [launcherHidden, setLauncherHidden] = useState<boolean>(() => atTop() && pageScrolls());
  const launcherRef = useRef<HTMLButtonElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  /**
   * '비켜 줄 구역' — 앱이 data-beom-clear 로 표시한 곳(예: Civil 의 링크 복사 카드)이
   * 런처 자리 아래로 들어오면 런처를 접는다(2026-12-15 Civil 390 검수).
   *  · 48px 고정 버튼이 390×844 에서 꼭짓점이 겹치는 전체 폭 버튼(`링크 복사`)과 그 아래 설명 줄을 덮었다.
   *  · 페이지 여백만으로는 스크롤 중간 위치를 막을 수 없어, 실제로 겹치는 순간을 보고 비켜난다.
   *  · 표시한 구역이 없는 화면에서는 아무 일도 일어나지 않는다(기존 6앱 동작 그대로).
   */
  const [clearZoneHit, setClearZoneHit] = useState(false);

  /*
   * 스크롤 방향으로 런처를 접는다 (2026-12-10 감사 M-5)
   *  · 48×48 고정 버튼이 카드 제목·`🔗 연합뉴스` 링크·K-놀이 열 제목을 가려 링크 클릭까지 먹었다.
   *  · 읽으려고 아래로 내리는 동안에는 숨기고(translate-y + opacity), 위로 올리면 다시 보인다.
   *  · 패널이 열려 있을 때는 절대 숨기지 않는다(쓰는 중에 사라지면 안 된다).
   */
  useEffect(() => {
    if (open) {
      setLauncherHidden(false);
      return;
    }
    let lastY = typeof window !== 'undefined' ? window.scrollY : 0;
    const startY = lastY;
    // 공유 링크(?topic=…)로 들어와 이미 카드까지 내려와 있으면 처음부터 접어 둔다 —
    // 첫 화면부터 카드 제목·‘목록으로’ 글자 위에 얹히지 않게.
    if (lastY > 200) setLauncherHidden(true);
    let ticking = false;
    const apply = () => {
      ticking = false;
      const y = window.scrollY;
      const delta = y - lastY;
      if (Math.abs(delta) < 8) return;
      // 맨 위(첫 카드가 보이는 자리)에서는 접어 둔다 — 카드 우측 끝을 스치지 않게.
      // 그 아래에서는 아래로 내릴 때 접고, 위로 올리면 다시 보인다.
      setLauncherHidden(y <= TOP_HIDE_PX && pageScrolls() ? true : delta > 0 && y > 160);
      lastY = y;
    };
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(apply);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    // 딥링크의 자동 스크롤은 마운트 뒤에 일어난다 — 0.8초 뒤 한 번 더 보고 접는다.
    const settle = window.setTimeout(() => {
      if (window.scrollY > startY + 100) setLauncherHidden(true);
    }, 800);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.clearTimeout(settle);
    };
  }, [open]);

  /*
   * 첫 화면 접기 — 레이아웃이 늦게 잡히는 화면에서 처음 상태가 '펼짐'으로 남던 문제(2026-12-12 P2-2)
   *  · 마운트 시점에는 이미지·아코디언 때문에 scrollHeight 를 못 재는 경우가 있다. 그러면
   *    pageScrolls() 가 false 라 런처가 그대로 떠서, Hangang 첫 화면의 `01부터 06까지` 지도 안내
   *    글자와 우하단 카드를 48px 버튼이 덮었다(360×640·390×844).
   *  · 첫 페인트 뒤 로딩이 끝난 시점에도 한 번 더 재고, 창 크기가 바뀌어도 다시 본다.
   *  · 한 번도 스크롤하지 않은 첫 화면에서만 접는다 — 읽는 중에 도우미를 잃지 않게 한다.
   */
  useEffect(() => {
    if (open) return;
    const recheck = () => {
      if (atTop() && pageScrolls()) setLauncherHidden(true);
    };
    recheck();
    const t1 = window.setTimeout(recheck, 400);
    const t2 = window.setTimeout(recheck, 1200);
    window.addEventListener('load', recheck);
    window.addEventListener('resize', recheck);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('load', recheck);
      window.removeEventListener('resize', recheck);
    };
  }, [open]);

  /*
   * 런처 자리 아래에 '비켜 줄 구역'(data-beom-clear)이 있는지 본다.
   *  · elementsFromPoint 로 런처 중심점 아래의 요소를 읽고, 그 중 하나라도 data-beom-clear 안이면 접는다.
   *  · 접힌 런처(pointer-events-none)는 목록에 안 나오므로, 구역이 지나가면 바로 다시 뜬다.
   *  · 패널이 열려 있는 동안에는 건드리지 않는다.
   */
  useEffect(() => {
    if (open) return; // 패널이 열려 있는 동안에는 재지 않는다
    let raf = 0;
    const check = () => {
      raf = 0;
      const el = launcherRef.current;
      const doc = document as Document & { elementsFromPoint?: (x: number, y: number) => Element[] };
      if (!el || typeof doc.elementsFromPoint !== 'function') return;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      const x = Math.min(window.innerWidth - 1, r.left + r.width / 2);
      const y = Math.min(window.innerHeight - 1, r.top + r.height / 2);
      const stack = doc.elementsFromPoint(x, y) || [];
      const hit = stack.some(n => n !== el && !el.contains(n) && !!(n as HTMLElement).closest?.('[data-beom-clear]'));
      setClearZoneHit(prev => (prev === hit ? prev : hit));
    };
    const schedule = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(check);
    };
    schedule();
    const t1 = window.setTimeout(check, 600);
    const t2 = window.setTimeout(check, 1500);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [open]);

  /* 앱이 정한 언어를 따라간다 — 각 앱은 document.documentElement.lang 를 자기 언어로 맞춘다
     (FactFilter `?lang=en` → 'en'). 런처·패널이 한국어로 남지 않게 그 값을 읽고, 이후 바뀌어도 따라간다. */
  useEffect(() => {
    const sync = () => {
      const docLang = (document.documentElement.lang || '').toLowerCase();
      if (docLang.startsWith('en')) {
        setLang('EN');
        return;
      }
      if (docLang.startsWith('ko')) {
        setLang('KR');
        return;
      }
      const nav = typeof navigator !== 'undefined' ? (navigator.language || '').toLowerCase() : 'ko';
      if (!nav.startsWith('ko')) setLang('EN');
    };
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    return () => obs.disconnect();
  }, []);

  const t = UI[lang];
  const meta = APP_META[app];
  const chips = useMemo(() => FAQS.filter(f => f.app === app), [app]);

  /*
   * Hangang 전용 '작은 한쪽' 런처 — 2026-12-12 주군 결정("한쪽이 작게")
   *  · Hangang 은 본문이 카드 없이 01~06 지도·긴 문장으로 이어져, 48px 런처가
   *    읽는 줄의 오른쪽 끝을 덮었다(360·390·540 폭 전 구간).
   *  · 그래서 Hangang 에서만 36px 아이콘 버튼을 오른쪽 가장자리에 붙이고,
   *    겹침은 HangangApp 본문의 오른쪽 안전 여백(pr-14)이 맡는다.
   *  · 읽는 중에도 늘 보이게 한다(접지 않음) — 대신 본문을 가리지 않는 자리에만 둔다.
   *  · 보이는 원은 36px 이지만 누를 수 있는 상자(버튼)는 44px — 테두리만 숨긴다.
   */
  const compact = app === 'hangang';
  const launcherOff = !compact && (launcherHidden || (clearZoneHit && !open));

  const results = useMemo(() => {
    const q = query.trim();
    if (!q) return [];
    return FAQS
      .map((f, i) => ({ f, i, score: scoreOf(f, q) }))
      .filter(r => r.score > 0)
      .sort((a, b) => b.score - a.score || (a.f.app === app ? -1 : b.f.app === app ? 1 : 0) || a.i - b.i)
      .slice(0, 12)
      .map(r => r.f);
  }, [query, app]);

  const close = useCallback(() => {
    setOpen(false);
    // 닫힌 자리가 맨 위(첫 화면)면 런처는 다시 접어 둔다 — 카드 위에 얹히지 않게.
    setLauncherHidden(atTop() && pageScrolls());
    // 포커스는 열었던 버튼으로 돌려준다(키보드 사용자). 접힌 런처도 Tab·포커스로는 드러난다.
    window.setTimeout(() => launcherRef.current?.focus(), 0);
  }, []);

  // Escape 로 닫기 — 열려 있을 때만 듣는다.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, close]);

  // 열릴 때 포커스 — 마우스·키보드 환경에서만 검색창으로 보낸다.
  // 터치 기기에서 자동 포커스는 소프트 키보드를 띄워 패널을 가리므로 건드리지 않는다.
  useEffect(() => {
    if (!open) return;
    const fine = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: fine)').matches;
    if (!fine) return;
    const timer = window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 60);
    return () => window.clearTimeout(timer);
  }, [open]);

  const openAnswer = useCallback((f: Faq) => {
    setAnswer(f);
    setQuery('');
    setStatus(f.a[lang === 'KR' ? 'ko' : 'en']);
  }, [lang]);

  /** 섹션으로 이동 — 닫고, 고정 헤더(약 84px)를 뺀 위치로 스크롤한다. */
  const goSection = useCallback((anchor: string) => {
    setOpen(false);
    setStatus(t.moved);
    window.setTimeout(() => {
      if (anchor === 'top') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        const el = document.getElementById(anchor);
        if (!el) return;
        const top = el.getBoundingClientRect().top + window.scrollY - 84;
        window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
      }
      launcherRef.current?.focus({ preventScroll: true });
    }, 80);
  }, [t.moved]);

  const otherApp = answer && answer.app !== app ? APP_META[answer.app] : null;

  return (
    <>
      {/* 스크린리더 안내 — alert() 대신 화면 밖 라이브 리전 */}
      <p role="status" aria-live="polite" className="sr-only">{status}</p>

      {/* 런처 — 하단 독(z-1000) 위, bottom-24 */}
      <button
        ref={launcherRef}
        type="button"
        data-beom-guide="launcher"
        data-compact={compact ? '1' : undefined}
        aria-label={`${t.open} — ${meta.name}`}
        aria-expanded={open}
        aria-controls="beom-guide-panel"
        title={compact ? `${t.open} — ${meta.name}` : undefined}
        onClick={() => { setStatus(''); setOpen(v => !v); }}
        className={compact
          ? `group fixed right-1 kd-dock-fab-bottom z-[1100] inline-flex h-11 w-11 items-center justify-center cursor-pointer transition-opacity ${open ? 'opacity-0 pointer-events-none' : 'opacity-100'}`
          : `fixed right-3 sm:right-4 kd-dock-fab-bottom z-[1100] inline-flex min-h-[44px] sm:min-h-[48px] items-center justify-center gap-1.5 rounded-full bg-black text-white px-2.5 sm:pl-3 sm:pr-4 py-2 shadow-[0_4px_14px_rgba(16,24,40,0.25)] border border-black hover:bg-[#dc2626] hover:border-[#dc2626] transition-all duration-200 active:scale-95 cursor-pointer ${
            launcherOff
              ? 'translate-y-2 opacity-0 pointer-events-none focus-visible:translate-y-0 focus-visible:opacity-100 focus-visible:pointer-events-auto'
              : 'translate-y-0 opacity-100'
          }`}
      >
        {compact ? (
          /* 보이는 원은 36px, 실제 터치 상자(버튼)는 44px — 누를 수 있는 자리를 줄이지 않는다. */
          <span
            aria-hidden
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-black text-white border border-black/70 shadow-[0_3px_10px_rgba(16,24,40,0.22)] text-[15px] leading-none transition-colors group-hover:bg-[#dc2626] group-hover:border-[#dc2626] group-active:scale-95"
          >
            🐆
          </span>
        ) : (
          <>
            <span aria-hidden className="text-[17px] sm:text-[18px] leading-none">🐆</span>
            {/* 390px 폰에서는 내용을 가리지 않도록 아이콘만 — 이름은 aria-label이 읽어 준다. */}
            <span className="t-btn whitespace-nowrap hidden min-[420px]:inline">{t.title}</span>
          </>
        )}
      </button>

      {open && (
        <section
          id="beom-guide-panel"
          role="dialog"
          aria-modal="false"
          aria-labelledby="beom-guide-title"
          data-beom-guide="panel"
          className="fixed right-3 sm:right-4 kd-dock-fab-bottom z-[1100] flex w-[min(92vw,360px)] max-h-[min(70dvh,540px)] flex-col rounded-2xl border border-[#E5E7EB] bg-white shadow-[0_12px_36px_rgba(16,24,40,0.22)] overflow-hidden"
        >
          {/* 헤더 */}
          <div className="shrink-0 border-b border-[#E5E7EB] px-3 pt-2.5 pb-2">
            <div className="flex items-start gap-2">
              <span aria-hidden className="text-[20px] leading-none mt-0.5">🐆</span>
              <div className="min-w-0 flex-1">
                <h2 id="beom-guide-title" aria-label={`${t.title} — ${meta.name}`} className="t-card text-black leading-tight">
                  {t.title}
                  <span aria-hidden className="ml-1.5 t-tag align-middle text-[#dc2626]">{meta.name}</span>
                </h2>
                <p className="t-tag text-neutral-500 mt-0.5 truncate">{meta.role[lang === 'KR' ? 'ko' : 'en']}</p>
              </div>

              {/* KR / EN 토글 — 44px 터치 영역 */}
              <div className="shrink-0 flex rounded-lg border border-neutral-300 overflow-hidden" role="group" aria-label={t.langLabel}>
                <button
                  type="button"
                  aria-pressed={lang === 'KR'}
                  aria-label={t.langKr}
                  onClick={() => setLang('KR')}
                  className={`min-h-[44px] min-w-[44px] px-2 t-tag transition-colors ${lang === 'KR' ? 'bg-black text-white' : 'bg-white text-neutral-500 hover:text-black'}`}
                >
                  KR
                </button>
                <button
                  type="button"
                  aria-pressed={lang === 'EN'}
                  aria-label={t.langEn}
                  onClick={() => setLang('EN')}
                  className={`min-h-[44px] min-w-[44px] px-2 t-tag border-l border-neutral-300 transition-colors ${lang === 'EN' ? 'bg-black text-white' : 'bg-white text-neutral-500 hover:text-black'}`}
                >
                  EN
                </button>
              </div>

              <button
                type="button"
                onClick={close}
                aria-label={t.close}
                className="shrink-0 -mr-1 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-neutral-500 hover:text-black hover:bg-neutral-100 transition-colors"
              >
                <span aria-hidden className="text-[20px] leading-none">✕</span>
              </button>
            </div>
          </div>

          {/* 보기 전환 — 안내 / 의견·건의 (44px 터치 영역) */}
          <div className="shrink-0 border-b border-[#E5E7EB] px-3 pt-2 pb-2">
            <div role="tablist" aria-label={t.fbTabLabel} className="flex gap-1 rounded-lg bg-neutral-100 p-0.5">
              <button
                type="button"
                role="tab"
                aria-selected={view === 'guide'}
                onClick={() => { setView('guide'); setStatus(''); }}
                className={`flex-1 min-h-[44px] rounded-md t-btn transition-colors ${
                  view === 'guide' ? 'bg-white text-black shadow-sm' : 'text-neutral-500 hover:text-black'
                }`}
              >
                {t.tabGuide}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === 'feedback'}
                aria-controls="beom-feedback-panel"
                onClick={() => { setView('feedback'); setStatus(''); }}
                className={`flex-1 min-h-[44px] rounded-md t-btn transition-colors ${
                  view === 'feedback' ? 'bg-white text-[#dc2626] shadow-sm' : 'text-neutral-500 hover:text-black'
                }`}
              >
                {t.tabFeedback}
              </button>
            </div>
          </div>

          {/* 검색 — 안내 보기에서만 */}
          {view === 'guide' && (
          <div className="shrink-0 px-3 pt-2 pb-2 border-b border-neutral-100">
            <label htmlFor="beom-guide-search" className="sr-only">{t.searchLabel}</label>
            <input
              id="beom-guide-search"
              ref={inputRef}
              type="search"
              value={query}
              onChange={e => { setQuery(e.target.value); setAnswer(null); }}
              placeholder={t.search}
              autoComplete="off"
              className="w-full min-h-[44px] rounded-xl border border-neutral-300 bg-neutral-50 px-3 t-body text-black placeholder-neutral-400 outline-none transition-colors focus:bg-white focus:border-black focus:ring-2 focus:ring-black/10"
            />
          </div>
          )}

          {/* 본문 */}
          <div
            id={view === 'feedback' ? 'beom-feedback-panel' : undefined}
            role={view === 'feedback' ? 'tabpanel' : undefined}
            className="flex-1 overflow-y-auto overscroll-contain px-3 py-2"
          >
            {view === 'feedback' ? (
              <FeedbackForm app={app} lang={lang} />
            ) : answer ? (
              <div>
                <button
                  type="button"
                  onClick={() => { setAnswer(null); setStatus(''); inputRef.current?.focus({ preventScroll: true }); }}
                  className="min-h-[44px] -ml-1 px-1 t-tag text-neutral-500 hover:text-black underline underline-offset-2"
                >
                  {t.back}
                </button>

                {otherApp && (
                  <p className="t-tag text-[#dc2626] mb-1">{t.fromOther(otherApp.name)}</p>
                )}

                <p className="t-tag uppercase text-neutral-400 mb-1">{t.answer}</p>
                <h3 className="t-card text-black leading-snug">{answer.q[lang === 'KR' ? 'ko' : 'en']}</h3>
                <p className="t-body text-neutral-700 mt-1.5 leading-relaxed">{answer.a[lang === 'KR' ? 'ko' : 'en']}</p>

                <div className="mt-2.5 flex flex-col gap-1.5">
                  {answer.anchor && (
                    <button
                      type="button"
                      onClick={() => goSection(answer.anchor as string)}
                      className="w-full min-h-[44px] rounded-xl bg-[#dc2626] text-white t-btn hover:bg-black transition-colors active:scale-[0.99]"
                    >
                      {t.goSection}
                    </button>
                  )}
                  {answer.href && (
                    <a
                      href={answer.href}
                      className="w-full min-h-[44px] inline-flex items-center justify-center rounded-xl border border-black bg-white text-black t-btn hover:bg-black hover:text-white transition-colors"
                    >
                      {answer.linkLabel ? answer.linkLabel[lang === 'KR' ? 'ko' : 'en'] : t.goApp(APP_META[answer.app].name)}
                    </a>
                  )}
                  {otherApp && (
                    <a
                      href={otherApp.home}
                      className="w-full min-h-[44px] inline-flex items-center justify-center rounded-xl border border-neutral-300 bg-white text-neutral-700 t-btn hover:border-black hover:text-black transition-colors"
                    >
                      {t.goApp(otherApp.name)}
                    </a>
                  )}
                </div>
              </div>
            ) : query.trim() ? (
              <div>
                <p className="t-tag uppercase text-neutral-400 mb-1.5">{t.results(results.length)}</p>
                {results.length === 0 ? (
                  <p className="t-body text-neutral-500 py-3">{t.noResult}</p>
                ) : (
                  <ul className="space-y-1.5">
                    {results.map(f => (
                      <li key={f.id}>
                        <button
                          type="button"
                          onClick={() => openAnswer(f)}
                          className="w-full min-h-[44px] rounded-xl border border-[#E5E7EB] bg-white px-2.5 py-2 text-left hover:border-black transition-colors"
                        >
                          <span className={`t-tag ${f.app === app ? 'text-[#dc2626]' : 'text-neutral-400'}`}>
                            {APP_META[f.app].name}
                          </span>
                          <span className="block t-body text-black leading-snug mt-0.5">{f.q[lang === 'KR' ? 'ko' : 'en']}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <div>
                <p className="t-sub text-neutral-500 mb-2">{t.intro}</p>
                <p className="t-tag uppercase text-neutral-400 mb-1.5">{t.common}</p>
                <div className="flex flex-wrap gap-1.5">
                  {chips.map(f => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => openAnswer(f)}
                      className="min-h-[44px] max-w-full rounded-full border border-neutral-300 bg-white px-3 py-2 text-left t-body text-black leading-snug hover:border-[#dc2626] hover:text-[#dc2626] transition-colors"
                    >
                      {f.q[lang === 'KR' ? 'ko' : 'en']}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <p className="shrink-0 border-t border-neutral-100 px-3 py-1.5 t-tag text-neutral-400 text-center">
            {t.footer}
          </p>
        </section>
      )}
    </>
  );
}
