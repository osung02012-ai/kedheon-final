'use client';

import React, { useEffect, useState } from 'react';
import AppHeader from '../components/AppHeader';
import AppDock from '../components/AppDock';
import LegalLinks from '../components/LegalLinks';
import LangSelect from '../components/LangSelect';
import SectionHead from '../components/SectionHead';
import BeomStory from '../components/BeomStory';
import { HOME_LANG_TAG, homeLangFromParam, type HomeLang } from '../lib/homeLang';

/**
 * /about — kedheon 독립 브랜드 소개 (2026-12-13 브랜드 1단계)
 *
 *  · 목적: `케데헌 뜻`·`kedheon meaning`·`what is kedheon` 검색에 답하는 한 페이지.
 *      이름의 유래(케데헌 로마자 표기) → 무엇을 하는 곳인지(4대 앱 역할) → 지키는 원칙
 *      → `공식 제휴 아님` 고지.
 *  · IP 가드레일: 작품의 캐릭터·로고·OST·극중 그룹명은 쓰지 않는다. 작품 이름은
 *      "무엇과 제휴가 아닌지" 밝히는 고지 범위에서만 언급한다.
 *  · 기본 언어는 영어(EN). 한국어는 상단 선택 또는 `?lang=ko` 로 전환한다.
 *  · 디자인은 대문과 같은 무박스·모노크롬 기준(먹색 #191f28 + 쿨그레이, 빨강은 경고만).
 */

type AboutLang = 'EN' | 'KR';

type AboutCopy = {
  kicker: string;
  title: string;
  promise: string;
  lead: string;
  home: string;
  nameTitle: string; nameDesc: string;
  nameBody: string[]; namePlain: string;
  /** 02 범(Beom) 이야기 — 어원·수호신·한 줄 정의·4대 범 (2026-12-15) */
  beomTitle: string; beomDesc: string;
  appsTitle: string; appsDesc: string;
  apps: { name: string; role: string; note: string; href?: string }[];
  rulesTitle: string; rulesDesc: string;
  rules: { t: string; d: string }[];
  faqTitle: string;
  faqLead: string;
  faq: { q: string; a: string }[];
  /** 06 Pi 로그인과 KYC — 실행하는 것·저장하는 것·받지 않는 것 (2026-12-23 P0-A) */
  verifyTitle: string;
  verifyDesc: string;
  verifyCheckTitle: string;
  verifyCheckBody: string;
  verifyKycTitle: string;
  verifyKycBody: string;
  verifyStoreTitle: string;
  verifyStoreHead: [string, string];
  verifyStoreRows: { key: string; desc: string }[];
  verifyStoreNote: string;
  verifyAppsTitle: string;
  verifyAppsBody: string;
  verifyNote: string;
  noticeTitle: string;
  noticeBody: string;
  backHome: string;
};

const COPY: Record<AboutLang, AboutCopy> = {
  EN: {
    kicker: 'ABOUT KEDHEON',
    title: 'About Kedheon',
    promise: 'Kedheon (케데헌) — your gateway to Korean culture, powered by Pi.',
    lead:
      'Kedheon is an independent brand for people who met Korea through its music, drama and food — and want to walk into the country itself. Hangang is the front door, and Pi is how you sign in, pay and keep a record.',
    home: 'Home',
    nameTitle: 'Where the name comes from',
    nameDesc: 'Say it ke-de-heon. kedheon (케데헌) is a romanization, not a made-up word.',
    nameBody: [
      'Kedheon is the Romanized spelling of 케데헌 — the three-syllable short form Korean viewers gave a 2025 animated musical about a K-pop trio. The short form travelled faster than the full title, so the Latin spelling kedheon became an entrance for everyone who searched for the name.',
      'We did not make that work and we are not connected to it. Nothing from it is used here: no characters, no logos, no music, and none of the group names inside its story. What we kept is the word people were already typing, and the audience that came with it.'
    ],
    namePlain:
      'In one line: kedheon = Korean 케데헌 written in Latin letters = the front door to Korean culture that leads on to Pi.',
    beomTitle: 'Why a beom',
    beomDesc: 'One Korean word for tiger, leopard, lynx and cat — and the guardian the minhwa painters put beside people.',
    appsTitle: 'What runs here',
    appsDesc: 'Four roles, in the order a first-time visitor meets them.',
    apps: [
      {
        name: '01 Hangang',
        role: 'K-culture and the Seoul experience',
        note: 'Arrival and airport in the first three hours, transit without a card, stays, concert tickets, a traveller-only food map and a safety net — in ten languages.',
        href: 'https://hangang.kedheon.com'
      },
      {
        name: '02 Kedheon',
        role: 'The guide — Pi sign-in and payment',
        note: 'This site. Pi sign-in, a one-time QR that never exposes a wallet address, one Kedheon.pi Pass across three apps, and BEOM rewards recorded only in the server ledger.'
      },
      {
        name: '03 FactFilter',
        role: 'Trust — primary-source fact-checking',
        note: 'Viral claims checked against original sources, with a 238-country accountability ledger and evidence sealed by SHA‑256.',
        href: 'https://factfilter.kedheon.com'
      },
      {
        name: '04 Wolnambbong',
        role: 'Play — the reason to come back',
        note: '48 Korean hwatu cards, one round in thirty seconds, no install and no sign-in. Chips are free activity points, never cash.',
        href: 'https://kedheon.com/wolnambbong.html'
      }
    ],
    rulesTitle: 'What we stand for',
    rulesDesc: 'Three rules that decide what we build and what we refuse.',
    rules: [
      {
        t: 'An independent brand',
        d: 'Kedheon borrows no story, character or soundtrack. The name is shared Korean shorthand; the brand stands on its own as a culture gateway.'
      },
      {
        t: 'Your wallet stays yours',
        d: 'Kedheon is not a wallet or an exchange. A wallet address never appears on screen — a signed, one-time QR does the paying, and it expires in five minutes.'
      },
      {
        t: 'Count exactly, once',
        d: 'One π account carries across the apps: one person, one vote, one ledger. Rewards are written to the server ledger and the screen shows that total — nothing is edited or erased.'
      }
    ],
    faqTitle: 'Two questions people search for',
    faqLead: 'If you arrived from a search box, these are the two lines you were probably looking for.',
    faq: [
      {
        q: 'What is Kedheon?',
        a: 'An independent gateway to Korean culture, powered by Pi. Start with Hangang for the Seoul experience, then sign in with Pi for the fact-check ledger, the hwatu game and the Kedheon.pi Pass.'
      },
      {
        q: 'What does “kedheon” mean?',
        a: 'It is not a dictionary word. 케데헌 is the Korean short form of a 2025 animated musical’s Korean title, and kedheon is how that short form is written in Latin letters.'
      }
    ],
    verifyTitle: 'What Pi sign-in checks — and what it does not',
    verifyDesc: 'Pi sign-in and Pi KYC are two different things. This is exactly what Kedheon receives, stores and never sees.',
    verifyCheckTitle: '1. What signing in confirms',
    verifyCheckBody:
      'When you tap Pi sign-in, Pi returns an access token for the username and payments permissions. Our server sends that token to api.minepi.com/v2/me and confirms two things only: your uid (the account ID Pi issues to this app) and your username. Nothing else comes back.',
    verifyKycTitle: '2. Pi KYC stays inside Pi',
    verifyKycBody:
      'Pi KYC — verifying your identity — is completed in the Pi Network app, not here. Pi does not pass a KYC result or your real name to this app, and Kedheon neither receives nor stores either. Because of that, this app cannot tell whether your Pi account has passed KYC.',
    verifyStoreTitle: '3. What Kedheon stores',
    verifyStoreHead: ['Field', 'What it is'],
    verifyStoreRows: [
      { key: 'uid', desc: 'The account ID Pi issues to this app. It differs from app to app.' },
      { key: 'username', desc: 'Your Pi nickname — the same across the Kedheon apps.' },
      { key: 'first_seen_at', desc: 'When you first signed in here.' },
      { key: 'last_seen_at', desc: 'When you last signed in here.' }
    ],
    verifyStoreNote:
      'That is the whole user record (pi_users). Activity points such as BEOM are kept in the server ledger separately, and nothing is edited or erased.',
    verifyAppsTitle: '4. One account across the apps',
    verifyAppsBody:
      'Moving between kedheon.com, hangang.kedheon.com, factfilter.kedheon.com and civil.kedheon.com never creates a new account. Each app receives its own uid from Pi, but your Pi username is the global key that ties the apps together, and pass_app_links links each app’s uid to that one account. Sign in with Pi once in each app — the same account follows you.',
    verifyNote:
      'Kedheon never asks for your Pi passphrase (the 24 words), your wallet private key or your password. Anything that asks for them is not us.',
    noticeTitle: 'Not affiliated',
    noticeBody:
      'Not affiliated with Netflix or KPop Demon Hunters. Kedheon is an independent project. No characters, logos, music or in-story group names from the work are used on this site.',
    backHome: 'Back to Kedheon'
  },
  KR: {
    kicker: 'ABOUT KEDHEON',
    title: '케데헌 소개',
    promise: '케데헌(kedheon), 한국 문화를 만나는 입구 — 그리고 Pi로 이어지는 길',
    lead:
      '케데헌은 한국의 음악·드라마·음식으로 한국을 처음 만나고, 이제 그 나라로 직접 들어가 보려는 사람을 위한 독립 브랜드입니다. 앞문은 한강(Hangang), 로그인과 결제, 기록은 Pi로 이어집니다.',
    home: '대문',
    nameTitle: '이름의 유래',
    nameDesc: '‘케-데-헌’ 세 박자로 읽습니다. kedheon(케데헌)은 지어낸 단어가 아니라 로마자 표기입니다.',
    nameBody: [
      '케데헌은 2025년 공개된 K-팝 삼인조 애니메이션 뮤지컬의 국문 제목을 한국 관객이 세 글자로 줄여 부른 말이고, kedheon은 그 줄임말을 로마자로 적은 것입니다. 줄임말이 원제보다 빠르게 퍼져, 그 철자의 .com이 이름을 검색하던 사람들의 입구가 되었습니다.',
      '우리는 그 작품을 만들지 않았고, 작품과 아무런 제휴 관계도 없습니다. 작품의 캐릭터·로고·음악·극중 그룹명은 이 사이트에서 쓰지 않습니다. 우리가 가져온 것은 사람들이 이미 입력하던 그 단어와, 그 단어를 따라온 사람들입니다.'
    ],
    namePlain: '한 줄로: kedheon = 케데헌의 로마자 표기 = 한국 문화의 입구, 그리고 Pi로 이어지는 길.',
    beomTitle: '왜 범인가',
    beomDesc: '호랑이·표범·시라소니·고양이를 한 식구로 아우르던 우리말, 그리고 사람 곁을 지키는 수호신.',
    appsTitle: '무엇이 있나',
    appsDesc: '처음 온 사람이 만나는 순서대로 네 가지 역할이 있습니다.',
    apps: [
      {
        name: '01 한강 Hangang',
        role: 'K-컬처와 서울 경험',
        note: '입국·공항 첫 3시간, 카드 없이 움직이는 교통, 숙소, 공연 예매, 관광객 맛집 지도, 응급 안전망까지 10개국어로 정리했습니다.',
        href: 'https://hangang.kedheon.com'
      },
      {
        name: '02 케데헌 Kedheon',
        role: '안내자 — Pi 로그인·결제',
        note: '지금 보고 있는 사이트. Pi 로그인, 지갑 주소를 드러내지 않는 일회용 QR, 세 앱을 잇는 Kedheon.pi Pass, 서버 원장에만 기록되는 BEOM 활동 포인트.'
      },
      {
        name: '03 팩트필터 FactFilter',
        role: '신뢰 — 1차 원문 팩트체크',
        note: '떠도는 주장을 1차 원문과 대조하고, 238개국 언론 책임 원장과 SHA‑256 증거 봉인을 제공합니다.',
        href: 'https://factfilter.kedheon.com'
      },
      {
        name: '04 월남뽕 Wolnambbong',
        role: '재미 — 다시 오게 하는 이유',
        note: '한국 숫자 화투 48장으로 30초에 한 판, 설치도 로그인도 없이. 칩은 무료 활동 점수이며 현금이 아닙니다.',
        /* 월남뽕은 게임 화면으로 바로 연결한다 — XAEA12 허브로 보내면 둘이 한 앱처럼 읽힌다(2026-12-15 주군 지시). */
        href: 'https://kedheon.com/wolnambbong.html'
      }
    ],
    rulesTitle: '지키는 원칙',
    rulesDesc: '무엇을 만들고 무엇을 만들지 않는지를 정하는 세 가지 규칙입니다.',
    rules: [
      {
        t: '독립 브랜드',
        d: '작품의 이야기·캐릭터·음악을 빌리지 않습니다. 이름은 한국에서 이미 쓰이던 줄임말일 뿐이고, 브랜드는 K-컬처 입구로 스스로 섭니다.'
      },
      {
        t: '지갑은 주인 것',
        d: '케데헌은 지갑도 거래소도 아닙니다. 지갑 주소는 화면에 드러나지 않고, 서명이 담긴 일회용 QR이 5분 만에 만료되며 결제를 대신합니다.'
      },
      {
        t: '정확한 집계, 한 번만',
        d: '하나의 π 계정이 앱들을 잇습니다. 1인 1표, 하나의 원장. 리워드는 서버 원장에 기록되고 화면은 그 합계를 보여 줍니다. 수정도 삭제도 없습니다.'
      }
    ],
    faqTitle: '사람들이 검색하는 두 가지',
    faqLead: '검색창에서 들어오셨다면, 아마 이 두 줄을 찾고 계셨을 겁니다.',
    faq: [
      {
        q: '케데헌은 무엇인가요?',
        a: 'Pi로 이어지는 한국 문화의 입구입니다. 한강(Hangang)에서 서울 경험을 시작하고, Pi로 로그인해 팩트체크 원장·화투 놀이·Kedheon.pi Pass로 이어집니다.'
      },
      {
        q: 'kedheon(케데헌)은 무슨 뜻인가요?',
        a: '사전에 있는 단어가 아닙니다. 케데헌은 2025년 애니메이션 뮤지컬의 국문 제목을 줄여 부른 말이고, kedheon은 그 줄임말의 로마자 표기입니다.'
      }
    ],
    verifyTitle: 'Pi 로그인이 확인하는 것 — 그리고 확인하지 않는 것',
    verifyDesc: 'Pi 로그인과 Pi KYC는 서로 다른 제도입니다. 케데헌이 실제로 받는 것, 저장하는 것, 받지 않는 것을 그대로 적었습니다.',
    verifyCheckTitle: '1. 로그인이 확인하는 것',
    verifyCheckBody:
      'Pi 로그인을 누르면 Pi가 username·payments 권한의 액세스 토큰을 돌려줍니다. 서버가 그 토큰을 api.minepi.com/v2/me 로 보내 확인하는 것은 두 가지뿐입니다 — 이 앱에 발급된 계정 아이디(uid)와 사용자 이름(username). 그 밖의 정보는 오지 않습니다.',
    verifyKycTitle: '2. Pi KYC는 Pi 안에서 끝납니다',
    verifyKycBody:
      '본인확인(Pi KYC)은 Pi Network 앱 안에서 완료되는 절차이고, 이 앱에서 하는 것이 아닙니다. Pi는 KYC 결과나 실명을 이 앱에 전달하지 않으며, 케데헌은 그것을 받지도 저장하지도 않습니다. 그래서 이 앱은 회원님의 Pi 계정이 KYC를 통과했는지 알 수 없습니다.',
    verifyStoreTitle: '3. 케데헌이 저장하는 항목',
    verifyStoreHead: ['항목', '내용'],
    verifyStoreRows: [
      { key: 'uid', desc: 'Pi가 이 앱에 발급한 계정 아이디. 앱마다 값이 다릅니다.' },
      { key: 'username', desc: 'Pi 닉네임. 케데헌 연계 앱에서 같은 값입니다.' },
      { key: 'first_seen_at', desc: '이 앱에 처음 로그인한 시각.' },
      { key: 'last_seen_at', desc: '이 앱에 마지막으로 로그인한 시각.' }
    ],
    verifyStoreNote:
      '회원 기록(pi_users)은 이 네 항목입니다. BEOM 같은 활동 점수는 서버 원장에 따로 쌓이며, 수정·삭제하지 않습니다.',
    verifyAppsTitle: '4. 연계 앱은 같은 계정으로 이어집니다',
    verifyAppsBody:
      'kedheon.com · hangang.kedheon.com · factfilter.kedheon.com · civil.kedheon.com 을 오가도 새 계정을 만들지 않습니다. 앱마다 Pi가 주는 uid는 다르지만, Pi 닉네임(username)이 연계 앱을 잇는 전역 키이고, pass_app_links가 앱별 uid를 하나의 계정에 연결합니다. 앱마다 Pi로 한 번씩 로그인하면 같은 계정이 그대로 따라옵니다.',
    verifyNote:
      '케데헌은 Pi 비밀구절(24단어), 지갑 개인키, 비밀번호를 묻지 않습니다. 그것을 요구하는 곳은 케데헌이 아닙니다.',
    noticeTitle: '공식 제휴 아님',
    noticeBody:
      '공식 제휴 아님 (Not affiliated with Netflix or KPop Demon Hunters). 케데헌은 독립 프로젝트입니다. 작품의 캐릭터·로고·음악·극중 그룹명을 이 사이트에서 사용하지 않습니다.',
    backHome: '케데헌 대문으로'
  }
};

export default function AboutApp({ initialLang }: { initialLang?: HomeLang }) {
  const [lang, setLang] = useState<AboutLang>(initialLang === 'KR' ? 'KR' : 'EN');

  useEffect(() => {
    /* `?lang=` 공유 링크 — 서버가 넘긴 값과 같은 표(app/lib/homeLang.ts)로 다시 읽는다. */
    try {
      const next = homeLangFromParam(new URLSearchParams(window.location.search).get('lang'));
      if (next) setLang(next === 'KR' ? 'KR' : 'EN');
    } catch {
      /* URL 을 읽지 못하면 서버가 준 언어 그대로 */
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = HOME_LANG_TAG[lang];
  }, [lang]);

  const C = COPY[lang];

  return (
    <div className="flex flex-col items-center bg-white min-h-dvh text-[#191f28] font-sans w-full kd-dock-space selection:bg-[#e5e8eb] overflow-x-hidden">
      <a
        href="#about-main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[3000] focus:bg-[#191f28] focus:text-white focus:px-3 focus:py-2 focus:rounded-lg t-tag"
      >
        {lang === 'KR' ? '본문으로 바로 건너뛰기' : 'Skip to main content'}
      </a>

      <AppHeader
        brand={
          <div className="text-left leading-tight font-bold min-w-0">
            <a href="/" className="notranslate block t-brand text-[#191f28] italic uppercase" translate="no">
              Kedheon
            </a>
            <span className="notranslate block text-[#6b7684] t-tag font-mono uppercase whitespace-nowrap" translate="no">
              KEDHEON.COM
            </span>
          </div>
        }
      >
        <a
          href="/"
          className="t-tag font-semibold text-[#191f28] hover:text-[#4e5968] transition-colors whitespace-nowrap px-1"
        >
          ← {C.home}
        </a>
        <LangSelect
          value={lang}
          onChange={v => setLang(v === 'KR' ? 'KR' : 'EN')}
          options={[
            { value: 'EN', label: '🇺🇸 EN' },
            { value: 'KR', label: '🇰🇷 KR' }
          ]}
        />
      </AppHeader>

      <main id="about-main" className="w-full max-w-3xl px-4 py-4">
        {/* 대표 — 무박스. 이름·발음 한 줄 약속을 맨 위에 고정한다. */}
        <header className="border-b border-[#e5e8eb] pb-4 pt-2">
          <h1 className="text-[length:calc(24px*var(--pi-scale))] md:text-[length:calc(28px*var(--pi-scale))] font-bold leading-[1.25] tracking-[-0.03em] text-[#191f28] break-keep">{C.title}</h1>
          <p className="mt-2 text-[length:calc(14px*var(--pi-scale))] font-medium leading-[1.55] text-[#191f28] break-keep">
            {C.promise}
          </p>
          <p className="mt-2 t-body leading-[1.7] text-[#4e5968] break-keep">{C.lead}</p>
        </header>

        {/* 01 이름의 유래 */}
        <SectionHead variant="editorial" no="01" title={C.nameTitle} desc={C.nameDesc} />
        <div className="space-y-2.5">
          {C.nameBody.map((p, i) => (
            <p key={i} className="t-body leading-[1.75] text-[#4e5968] break-keep">
              {p}
            </p>
          ))}
          <p className="border-l-2 border-[#191f28] pl-2.5 py-0.5 t-body leading-[1.7] text-[#191f28] break-keep">
            {C.namePlain}
          </p>
        </div>

        {/* 02 범(Beom) 이야기 — 본문은 메인 04와 같은 부품(BeomStory)을 쓴다 */}
        <div id="beom" className="scroll-mt-24">
          <SectionHead variant="editorial" no="02" title={C.beomTitle} desc={C.beomDesc} />
          <BeomStory lang={lang} />
        </div>

        {/* 03 역할 4가지 */}
        <SectionHead variant="editorial" no="03" title={C.appsTitle} desc={C.appsDesc} />
        <ul className="divide-y divide-[#e5e8eb] border-t border-[#e5e8eb]">
          {C.apps.map(a => (
            <li key={a.name} className="py-3.5">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="t-card uppercase tracking-tight text-[#191f28] break-keep">{a.name}</h3>
                {a.href && (
                  <a
                    href={a.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 t-tag font-semibold text-[#6b7684] hover:text-[#191f28] transition-colors"
                  >
                    ↗
                  </a>
                )}
              </div>
              <p className="t-sub text-[#191f28] mt-1">{a.role}</p>
              <p className="t-body text-[#4e5968] mt-1 leading-[1.65] break-keep">{a.note}</p>
            </li>
          ))}
        </ul>

        {/* 04 원칙 */}
        <SectionHead variant="editorial" no="04" title={C.rulesTitle} desc={C.rulesDesc} />
        <ol className="border-t border-[#e5e8eb] divide-y divide-[#e5e8eb]">
          {C.rules.map((r, i) => (
            <li key={r.t} className="py-3.5 flex items-start gap-3">
              <span
                translate="no"
                className="notranslate shrink-0 w-6 mt-0.5 font-mono font-bold leading-none text-[length:calc(13px*var(--pi-scale))] text-[#6b7684]"
              >
                0{i + 1}
              </span>
              <div className="min-w-0">
                <h3 className="t-card text-[#191f28] break-keep">{r.t}</h3>
                <p className="t-body text-[#4e5968] mt-1 leading-[1.65] break-keep">{r.d}</p>
              </div>
            </li>
          ))}
        </ol>

        {/* 검색 질문 2개 */}
        <SectionHead variant="editorial" no="05" title={C.faqTitle} desc={C.faqLead} />
        <dl className="border-t border-[#e5e8eb] divide-y divide-[#e5e8eb]">
          {C.faq.map(f => (
            <div key={f.q} className="py-3.5">
              <dt className="t-card text-[#191f28] break-keep">{f.q}</dt>
              <dd className="t-body text-[#4e5968] mt-1 leading-[1.7] break-keep">{f.a}</dd>
            </div>
          ))}
        </dl>

        {/* 06 Pi 로그인 vs Pi KYC — 실제로 확인·저장·미수신 하는 것 (2026-12-23 P0-A) */}
        <div id="verify" className="scroll-mt-24">
          <SectionHead variant="editorial" no="06" title={C.verifyTitle} desc={C.verifyDesc} />
          <div className="space-y-4">
            <div>
              <h3 className="t-card text-[#191f28] break-keep">{C.verifyCheckTitle}</h3>
              <p className="t-body text-[#4e5968] mt-1 leading-[1.75] break-keep">{C.verifyCheckBody}</p>
            </div>
            <div>
              <h3 className="t-card text-[#191f28] break-keep">{C.verifyKycTitle}</h3>
              <p className="t-body text-[#4e5968] mt-1 leading-[1.75] break-keep">{C.verifyKycBody}</p>
            </div>
            <div>
              <h3 className="t-card text-[#191f28] break-keep">{C.verifyStoreTitle}</h3>
              <table className="w-full text-left border-t border-[#e5e8eb] mt-2">
                <thead>
                  <tr className="border-b border-[#e5e8eb]">
                    <th scope="col" className="t-tag font-semibold text-[#6b7684] py-2 pr-3 w-[34%] align-top">{C.verifyStoreHead[0]}</th>
                    <th scope="col" className="t-tag font-semibold text-[#6b7684] py-2 align-top">{C.verifyStoreHead[1]}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e8eb]">
                  {C.verifyStoreRows.map(r => (
                    <tr key={r.key}>
                      <th scope="row" translate="no" className="notranslate font-mono t-tag font-semibold text-[#191f28] py-2 pr-3 align-top break-all">
                        {r.key}
                      </th>
                      <td className="t-sub text-[#4e5968] py-2 align-top leading-[1.6] break-keep">{r.desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="t-tag text-[#6b7684] mt-2 leading-[1.6] break-keep">{C.verifyStoreNote}</p>
            </div>
            <div>
              <h3 className="t-card text-[#191f28] break-keep">{C.verifyAppsTitle}</h3>
              <p className="t-body text-[#4e5968] mt-1 leading-[1.75] break-keep">{C.verifyAppsBody}</p>
            </div>
            <p className="border-l-2 border-[#191f28] pl-2.5 py-0.5 t-sub text-[#191f28] leading-[1.7] break-keep">
              {C.verifyNote}
            </p>
          </div>
        </div>

        {/* IP 가드레일 — 공식 제휴 아님 고지 */}
        <section aria-labelledby="not-affiliated" className="mt-8 border-l-2 border-[#dc2626] pl-3">
          <h2 id="not-affiliated" className="t-card uppercase text-[#dc2626]">
            {C.noticeTitle}
          </h2>
          <p className="t-body text-[#4e5968] mt-1.5 leading-[1.7] break-keep">{C.noticeBody}</p>
        </section>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <a
            href="/"
            className="inline-flex items-center gap-1.5 t-tag font-semibold text-[#191f28] hover:text-[#4e5968] transition-colors"
          >
            ← {C.backHome}
          </a>
          <a
            href="https://hangang.kedheon.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 t-tag font-semibold text-[#191f28] hover:text-[#4e5968] transition-colors"
          >
            Hangang ↗
          </a>
        </div>

        <LegalLinks lang={lang} className="mt-5 mb-2" />
      </main>

      <AppDock active="KEDHEON" />
    </div>
  );
}
