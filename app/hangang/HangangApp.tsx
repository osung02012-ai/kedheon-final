'use client';

import React, { useCallback, useEffect, useState } from 'react';
import PiBadge from '../components/PiBadge';
import PiReadOnlyBanner from '../components/PiReadOnlyBanner';
import AppDock from '../components/AppDock';
import LegalLinks from '../components/LegalLinks';
import HackathonNote from '../components/HackathonNote';
import { BeomValueNote, BeomRules } from '../components/BeomPoints';
import AppHeader from '../components/AppHeader';
import AppIdentity from '../components/AppIdentity';
import PassBadge from '../components/PassBadge';
import PassStrip from '../components/PassStrip';
import LangSelect from '../components/LangSelect';
import JourneySection from './components/JourneySection';
import TicketsSection from './components/TicketsSection';
import FoodMapSection from './components/FoodMapSection';
import SafetySection from './components/SafetySection';
import ZoneSection from './components/ZoneSection';
import FanRoomSection from './components/FanRoomSection';
import HangulHelperSection from './components/HangulHelperSection';
import CourseSection from './components/CourseSection';
import { PaywallHost } from '../components/Paywall';
import { usePi } from '../components/PiProvider';
import {
  LANGS, LANG_TAG, LANG_PARAM, detectLang, readSavedLang, saveLang, tr, ui,
  type Lang, type L10, type UIKey
} from './lib/i18n';
import { SEC, ARRIVAL, TRANSIT, STAY, BYPASS } from './lib/journey';

/* ------------------------------------------------------------------
 * Hangang — K-culture pass (Kedheon ecosystem)
 * 디자인 시스템: 케데헌과 동일 (White / Black / Red #DC2626)
 *
 *  2026-12-07 개편 — '퍼즐 조각'에서 '완성된 지도'로
 *   · 2026-12-06 의 4탭 허브는 고른 탭 하나만 그려서, 처음 들어온 사람에게는
 *     "뭐 별거 없네"로 보였다(주군 지적). 탭을 걷어내고 **01~06 전체 기능**을
 *     번호·제목·설명과 함께 첫 화면에 세로로 늘어놓는다.
 *   · 01은 기본으로 펼쳐 두고, 02~06은 제목 + "무엇이고 어떻게 쓰는지" 1~2줄 설명 +
 *     핵심 태그가 늘 보인다 → 6장이 한눈에 '지도'로 읽힌다.
 *   · 번호를 누르면 그 자리에서 펼쳐지고, 펼친 내용은 예전 컴포넌트를 그대로 쓴다
 *     (카드가 이미 제목·설명을 쓰므로 안쪽 대주제 머리글은 nested 로 숨긴다).
 *   · 실제로 이행할 수 없는 오프라인 대리 주문·예약 대행의 Pi 가격·결제 버튼은 없다.
 *     Pi 결제는 앱 안에서 즉시 작동하는 **팬심방 상단 부스트(0.5 Pi)** 하나뿐이다.
 * ------------------------------------------------------------------ */

type MapId = '01' | '02' | '03' | '04' | '05' | '06';
type SeoulTab = 'tickets' | 'food' | 'safety' | 'zones' | 'tips';

const MAP: { id: MapId; icon: string; title: UIKey; desc: UIKey; tags: UIKey; short: UIKey }[] = [
  { id: '01', icon: '✈️', title: 'mapTitle01', desc: 'mapDesc01', tags: 'mapTags01', short: 'mapShort01' },
  { id: '02', icon: '🚇', title: 'mapTitle02', desc: 'mapDesc02', tags: 'mapTags02', short: 'mapShort02' },
  { id: '03', icon: '🎟️', title: 'mapTitle03', desc: 'mapDesc03', tags: 'mapTags03', short: 'mapShort03' },
  { id: '04', icon: '🔤', title: 'mapTitle04', desc: 'mapDesc04', tags: 'mapTags04', short: 'mapShort04' },
  { id: '05', icon: '💬', title: 'mapTitle05', desc: 'mapDesc05', tags: 'mapTags05', short: 'mapShort05' },
  { id: '06', icon: '✨', title: 'mapTitle06', desc: 'mapDesc06', tags: 'mapTags06', short: 'mapShort06' }
];

const SEOUL_TABS: { id: SeoulTab; key: UIKey }[] = [
  { id: 'tickets', key: 'seoulTabTickets' },
  { id: 'food', key: 'seoulTabFood' },
  { id: 'safety', key: 'seoulTabSafety' },
  { id: 'zones', key: 'seoulTabZones' },
  { id: 'tips', key: 'seoulTabTips' }
];

const TIPS: { icon: string; title: UIKey; body: UIKey }[] = [
  { icon: '💳', title: 'util1Title', body: 'util1Body' },
  { icon: '🔌', title: 'util2Title', body: 'util2Body' },
  { icon: '🧾', title: 'util3Title', body: 'util3Body' },
  { icon: '🚪', title: 'util4Title', body: 'util4Body' }
];

/** `?lang=` 코드 → 앱 언어 표는 lib/i18n.ts 에 있다(서버 메타데이터와 같은 표). */

/** 카드 안쪽 소제목 — 대주제 번호(18~20px)보다 한 단계 작게, 빨간 세로선 대신 먹색 글자만 */
function SubHead({ title, desc, first }: { title?: string; desc?: string; first?: boolean }) {
  return (
    <div className={`${first ? 'mt-0.5' : 'mt-4'} mb-2 text-left`}>
      {title && <h3 className="t-subhead text-[#191f28]">{title}</h3>}
      {desc && <p className="t-sub text-[#4e5968] mt-1 leading-[1.65] max-w-[52ch]">{desc}</p>}
    </div>
  );
}

export default function HangangApp() {
  const { accessToken, setGateLang } = usePi();
  const [lang, setLang] = useState<Lang>('KR');
  const [mounted, setMounted] = useState(false);
  const [openId, setOpenId] = useState<MapId | null>('01');
  const [seoulTab, setSeoulTab] = useState<SeoulTab>('tickets');
  const [roomLink, setRoomLink] = useState<string | null>(null);
  const [beom, setBeom] = useState(0);

  const T = (k: UIKey) => ui(k, lang);
  const L = (v: L10) => tr(v, lang);

  const scrollToCard = useCallback((id: MapId) => {
    window.setTimeout(() => {
      document.getElementById(`map-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  }, []);

  /* 번호 칩·카드 머리글 — 누르면 그 카드가 펼쳐지고 그 자리로 이동한다. */
  const pickCard = useCallback(
    (id: MapId) => {
      setOpenId(prev => {
        const next = prev === id ? null : id;
        if (next) scrollToCard(id);
        return next;
      });
    },
    [scrollToCard]
  );

  const jumpTo = useCallback(
    (id: MapId) => {
      setOpenId(id);
      scrollToCard(id);
    },
    [scrollToCard]
  );

  useEffect(() => {
    /* `?lang=en` 같은 공유 링크가 브라우저 언어보다 우선한다. */
    let nextLang: Lang | null = null;
    let target: MapId | null = null;
    let targetSeoul: SeoulTab | null = null;
    let room: string | null = null;

    try {
      const params = new URLSearchParams(window.location.search);
      const raw = (params.get('lang') || '').trim().toLowerCase();
      if (raw) nextLang = LANG_PARAM[raw] ?? LANG_PARAM[raw.split('-')[0]] ?? null;

      /* 예전 4탭 링크(`?tab=fan`, `?room=...`)도 그대로 살린다. */
      const t = (params.get('tab') || '').trim().toLowerCase();
      if (t === 'fan') target = '05';
      else if (t === 'hangul') target = '04';
      else if (t === 'course') target = '06';
      else if (t === 'guide' || t === 'seoul') target = t === 'guide' ? '01' : '03';

      const isRoom = (params.get('room') || '').trim();
      if (isRoom) {
        room = isRoom.toUpperCase();
        target = '05';
      }

      const sec = (params.get('section') || params.get('s') || '').trim().toLowerCase();
      if (sec) {
        if (sec === 'arrival' || sec === 'journey-arrival') target = '01';
        else if (sec === 'transit' || sec === 'journey-transit' || sec === 'stay' || sec === 'journey-stay') target = '02';
        else if (sec === 'tickets' || sec === 'journey-tickets') { target = '03'; targetSeoul = 'tickets'; }
        else if (sec === 'eat' || sec === 'food' || sec === 'journey-eat') { target = '03'; targetSeoul = 'food'; }
        else if (sec === 'safety' || sec === 'journey-safety') { target = '03'; targetSeoul = 'safety'; }
        else if (sec === 'zones' || sec === 'journey-zones') { target = '03'; targetSeoul = 'zones'; }
        else if (sec === 'tips' || sec === 'journey-tips') { target = '03'; targetSeoul = 'tips'; }
      }
    } catch {
      /* URL을 읽지 못하면 기본값 */
    }

    /* 언어 우선순위 — ① `?lang=` 공유 링크 ② 이 브라우저에서 직접 고른 언어 ③ 브라우저 언어 ④ EN */
    setLang(nextLang ?? readSavedLang() ?? detectLang());
    if (room) setRoomLink(room);
    if (targetSeoul) setSeoulTab(targetSeoul);
    if (target) {
      setOpenId(target);
      scrollToCard(target);
    }
    setMounted(true);
  }, [scrollToCard]);

  useEffect(() => {
    document.documentElement.lang = LANG_TAG[lang] || 'en';
  }, [lang]);

  useEffect(() => {
    setGateLang(lang);
  }, [lang, setGateLang]);

  useEffect(() => {
    if (!accessToken) {
      setBeom(0);
      return;
    }
    let alive = true;
    fetch('/api/beom', { headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store' })
      .then(r => r.json())
      .then((data: { ok?: boolean; beomTotal?: number } | null) => {
        if (alive && data?.ok && typeof data.beomTotal === 'number') setBeom(data.beomTotal);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [accessToken]);

  const earnBeom = useCallback(
    async (action: 'fanpost') => {
      if (!accessToken) return;
      try {
        const res = await fetch('/api/beom', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
          body: JSON.stringify({ app: 'hangang', action })
        });
        const data = (await res.json().catch(() => null)) as { ok?: boolean; beomTotal?: number } | null;
        if (data?.ok && typeof data.beomTotal === 'number') setBeom(data.beomTotal);
      } catch {
        /* 적립 실패는 이미 저장된 글을 되돌리지 않는다 */
      }
    },
    [accessToken]
  );

  if (!mounted) return <div className="bg-white min-h-dvh" />;

  /** 03 안에서 고른 소탭 하나만 그린다 */
  const seoulBody = () => {
    if (seoulTab === 'tickets') {
      return (
        <>
          <SubHead first title={L(SEC.tickets.title)} desc={L(SEC.tickets.desc)} />
          <TicketsSection lang={lang} nested />
        </>
      );
    }
    if (seoulTab === 'food') {
      return (
        <>
          <SubHead first title={L(SEC.food.title)} desc={L(SEC.food.desc)} />
          <FoodMapSection lang={lang} nested bypass={[BYPASS[3]]} />
        </>
      );
    }
    if (seoulTab === 'safety') {
      return (
        <>
          <SubHead first title={T('sec4Title')} desc={T('sec4Desc')} />
          <SafetySection lang={lang} nested />
        </>
      );
    }
    if (seoulTab === 'zones') {
      return (
        <>
          <SubHead first title={T('sec1Title')} desc={T('zoneOptionsDesc')} />
          <ZoneSection lang={lang} nested />
        </>
      );
    }
    return (
      <>
        <SubHead first title={T('sec3Title')} desc={T('sec3Desc')} />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {TIPS.map(u => (
            <div key={u.title} className="border-t border-[#e5e8eb] pt-2.5 text-left">
              <p className="text-[#191f28] t-card flex items-center gap-1.5">
                <span aria-hidden className="text-[length:calc(16px*var(--pi-scale))] leading-none">{u.icon}</span>
                {T(u.title)}
              </p>
              <p className="text-[#4e5968] t-body mt-1.5">{T(u.body)}</p>
            </div>
          ))}
        </div>
      </>
    );
  };

  const cardBody = (id: MapId) => {
    if (id === '01') {
      return <JourneySection id="journey-arrival" cards={ARRIVAL} lang={lang} bypass={[BYPASS[1]]} nested />;
    }
    if (id === '02') {
      return (
        <>
          <SubHead first title={L(SEC.transit.title)} desc={L(SEC.transit.desc)} />
          <JourneySection id="journey-transit" cards={TRANSIT} lang={lang} nested />
          <SubHead title={L(SEC.stay.title)} desc={L(SEC.stay.desc)} />
          <JourneySection id="journey-stay" cards={STAY} lang={lang} bypass={[BYPASS[2]]} nested />
        </>
      );
    }
    if (id === '03') {
      return (
        <>
          <div role="tablist" aria-label={T('mapTitle03')} className="grid grid-cols-5 gap-0 border-b border-[#e5e8eb]">
            {SEOUL_TABS.map(s => {
              const on = seoulTab === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  aria-controls="seoul-panel"
                  onClick={() => setSeoulTab(s.id)}
                  className={`-mb-px min-h-[40px] px-0.5 py-2 border-b-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#191f28] ${
                    on
                      ? 'border-[#191f28] text-[#191f28] font-bold'
                      : 'border-transparent text-[#6b7684] hover:text-[#191f28]'
                  }`}
                >
                  <span className="t-tag">{T(s.key)}</span>
                </button>
              );
            })}
          </div>
          <div role="tabpanel" id="seoul-panel" className="mt-3">
            {seoulBody()}
          </div>
        </>
      );
    }
    if (id === '04') return <HangulHelperSection lang={lang} nested />;
    if (id === '05') {
      return (
        <FanRoomSection
          lang={lang}
          nested
          initialRoom={roomLink}
          onEarn={action => void earnBeom(action)}
        />
      );
    }
    return <CourseSection lang={lang} nested />;
  };

  /* 하단 여백 — 고정 독(약 61px)과 우하단 범 도우미(96~144px)를 모두 넘겨 마지막 푸터·법적 링크가
     독이나 도우미 박스에 걸치지 않게 한다. 아이폰 홈 인디케이터 영역(safe-area)도 더한다. */
  return (
    <div className={`flex flex-col items-center bg-white min-h-dvh text-[#191f28] font-sans w-full kd-dock-space selection:bg-[#e5e8eb] overflow-x-hidden ${lang === 'KR' ? 'break-keep' : ''}`}>

      {/* 화면낭독기·키보드 첫 탭 — 본문으로 바로 건너뛰기 */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[3000] focus:bg-[#191f28] focus:text-white focus:px-3 focus:py-2 focus:rounded-lg t-tag"
      >
        {T('skipMain')}
      </a>

      {/* ── 상단 네비게이션 (케데헌 규격 · 10개국어) — 타이틀 글자만 ─────────── */}
      <AppHeader
        brand={
          <div className="text-left leading-tight font-bold min-w-0">
            <p className="notranslate t-brand text-[#191f28] italic uppercase truncate" translate="no">Hangang</p>
            <span className="block text-[#6b7684] t-tag font-mono uppercase whitespace-nowrap">K-CULTURE PASS</span>
          </div>
        }
      />

      {/* 오른쪽 여백(pr-14) — 2026-12-12: Hangang 의 🐆 범 도우미는 오른쪽 가장자리에 붙은
          36px 소형 버튼으로 뜬다(BeomGuideBot compact). 본문이 그 자리로 흘러들지 않도록
          오른쪽에만 안전 여백을 둔다 — 독(하단 고정)이 좌우 여백을 쓰지 않는 것과 같은 이유다.
          xl(1280px) 이상에서는 본문 상자(max-w-5xl)가 가운데로 들어가 버튼과 겹치지 않으므로
          여백을 원래 값(1rem)으로 되들린다. */}
      <main id="main" className="kd-ed kd-ed-flat w-full max-w-5xl pl-4 pr-14 xl:pr-4 py-3">

        {/* ── 1. 정체성 (케데헌 기준 1호 — 무박스 편집 레이아웃) ─── */}
        <AppIdentity
          variant="editorial"
          identity={T('appIdentity')}
          summary={T('appSummary')}
          detail={`${T('heroTitle')} — ${T('heroDesc')} ${T('heroTag1')} · ${T('heroTag2')}`}
          detailLabel={T('moreLabel')}
          symbol={
            /* 원본 아래쪽의 'hangang.pi' 명판은 작은 얼굴에서 검은 얼룩으로 뭉개지므로
               1.25배 확대해 위쪽(달·바다·호랑이 얼굴)만 담는다. */
            <img
              src="/hangang-hero-emerald.jpg"
              alt={T('imgAlt')}
              width={1024}
              height={1024}
              className="w-full h-full object-cover scale-[1.25] origin-top"
            />
          }
          /* 이름표 — 한강 갓을 쓴 범은 안식함을 맡는다 (2026-12-15 범 컨셉 통합) */
          symbolLabel={T('beomName')}
          symbolCaption={T('beomCaption')}
          footer={
            <div>
              <div className="grid grid-cols-4 items-center gap-x-2 md:max-w-3xl">
                {[
                  { v: T('statFeeValue'), label: T('statFee'), short: T('statFeeS') },
                  { v: '7', label: T('statZones'), short: T('statZonesS') },
                  { v: '1330', label: T('statHotline'), short: T('statHotlineS') },
                  { v: `🐾 ${beom}`, label: T('statBeom'), short: T('statBeomS') }
                ].map((s, i) => (
                  <div key={i} className="flex flex-col items-start gap-0">
                    <p translate="no" className="notranslate text-[#191f28] t-card font-bold whitespace-nowrap">{s.v}</p>
                    <p className="text-[#6b7684] t-tag mt-0.5 whitespace-nowrap">
                      <span className="md:hidden">{s.short}</span>
                      <span className="hidden md:inline">{s.label}</span>
                    </p>
                  </div>
                ))}
              </div>
              {/* 지표 아래 한 줄 — 무료 범위와 별도 비용을 같이 적는다(2026-12-12 P1-1) */}
              <p className="mt-1.5 t-tag text-[#8b95a1] leading-[1.55] max-w-[62ch] text-left break-keep">
                {T('statFeeNote')}
              </p>
            </div>
          }
        />

        {/* 대표 타이틀 바로 아래 — 파이 연결 · 언어 (케데헌과 같은 밑줄 컨트롤 바) */}
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-b border-[#e5e8eb] pb-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0">
            <PassBadge lang={lang} app="hangang" />
            <PiBadge en={lang !== 'KR'} />
            <LangSelect
              value={lang}
              onChange={v => {
                const next = v as Lang;
                setLang(next);
                saveLang(next);
              }}
              options={LANGS.map(l => ({ value: l.code, label: `${l.flag} ${l.label}` }))}
            />
          </div>
          <span translate="no" className="notranslate shrink-0 t-tag text-[#6b7684] font-mono uppercase">hangang.pi</span>
        </div>

        <PiReadOnlyBanner variant="editorial" className="mt-1" />

        {/* BEOM 잔액(지표 4칸)과 바로 이어지는 안내 — 가치 없음 고지 + 접이식 적립 규칙 */}
        <div className="pt-1">
          <BeomValueNote lang={lang === 'KR' ? 'KR' : 'EN'} />
          <BeomRules lang={lang === 'KR' ? 'KR' : 'EN'} app="hangang" className="mt-1" showHomeLink />
        </div>

        {/* Kedheon.pi Pass 한 줄 — FactFilter 와 같은 자리·같은 규격(본진 통합 결제·3앱 공용) */}
        <PassStrip app="hangang" lang={lang} className="mt-2" />

        {/* 만 18세 미만 안내 — Pi 연결 바로 아래, 무료 기능은 모두 열려 있음을 함께 밝힌다. */}
        <aside
          aria-label={T('minorTitle')}
          className="mt-2 border-l-2 border-[#d1d6db] pl-2.5 text-left"
        >
          <p className="t-tag text-[#191f28] font-semibold">
            <span aria-hidden className="notranslate mr-1">🔒</span>
            {T('minorTitle')}
          </p>
          <p className="t-sub text-[#4e5968] mt-0.5 leading-[1.6] max-w-[62ch]">{T('minorNotice')}</p>
        </aside>

        {/* ── 2. 01~06 전체 지도 — 박스 없이 얇은 선 아래 번호·이름만 ── */}
        <p className="t-tag text-[#6b7684] text-left mt-4 mb-1.5">{T('mapHint')}</p>
        <nav aria-label={T('mapHint')} className="grid grid-cols-3 md:grid-cols-6 border-y border-[#e5e8eb]">
          {MAP.map(m => {
            const on = openId === m.id;
            return (
              <button
                key={m.id}
                type="button"
                aria-current={on ? 'true' : undefined}
                aria-label={`${m.id} ${T(m.title)}`}
                onClick={() => jumpTo(m.id)}
                className={`min-h-[48px] px-0 py-2 text-left transition-colors active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#191f28] border-b-2 ${
                  on ? 'border-[#191f28]' : 'border-transparent'
                }`}
              >
                <span translate="no" className={`notranslate block font-mono font-bold leading-none text-[length:calc(15px*var(--pi-scale))] ${on ? 'text-[#191f28]' : 'text-[#6b7684]'}`}>
                  {m.id}
                </span>
                <span className={`block t-tag mt-1 leading-tight truncate ${on ? 'text-[#191f28] font-semibold' : 'text-[#6b7684]'}`}>
                  {T(m.short)}
                </span>
              </button>
            );
          })}
        </nav>

        {/* ── 3. 지도 카드 01~06 — 겉박스 없이 머리카락 선으로만 나뉜다 ─────── */}
        <div>
          {MAP.map(m => {
            const on = openId === m.id;
            const tags = T(m.tags).split(' · ').map(s => s.trim()).filter(Boolean);
            return (
              <article
                key={m.id}
                id={`map-${m.id}`}
                className="scroll-mt-20 mt-7 md:mt-10 border-t border-[#e5e8eb] pt-5 md:pt-6"
              >
                <button
                  type="button"
                  aria-expanded={on}
                  aria-controls={`map-panel-${m.id}`}
                  onClick={() => pickCard(m.id)}
                  className="w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#191f28]"
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 flex items-baseline">
                      <span
                        aria-hidden
                        translate="no"
                        className="notranslate shrink-0 font-mono font-bold leading-none text-[#191f28] text-[length:calc(18px*var(--pi-scale))] md:text-[length:calc(20px*var(--pi-scale))] tracking-[-0.01em]"
                      >
                        {m.id}
                      </span>
                      <span role="heading" aria-level={2} className="min-w-0 ml-2.5 pl-2.5 border-l-2 border-[#d1d6db] text-[length:calc(18px*var(--pi-scale))] md:text-[length:calc(20px*var(--pi-scale))] font-bold leading-[1.25] tracking-[-0.025em] text-[#191f28] break-keep">
                        <span aria-hidden className="mr-1.5 notranslate">{m.icon}</span>
                        {T(m.title)}
                      </span>
                    </span>
                    <span className={`shrink-0 t-tag whitespace-nowrap ${on ? 'text-[#191f28]' : 'text-[#6b7684]'}`}>
                      {on ? T('mapClose') : T('mapOpen')}{' '}
                      <span aria-hidden>{on ? '▴' : '▾'}</span>
                    </span>
                  </span>

                  <span className="block t-sub text-[#4e5968] mt-2 leading-[1.65] max-w-[52ch]">{T(m.desc)}</span>

                  <span className="mt-1.5 flex flex-wrap gap-x-2 gap-y-0.5">
                    {tags.map((tg, i) => (
                      <span key={i} className="t-tag text-[#6b7684]">
                        {i > 0 && <span aria-hidden className="mr-2 text-[#d1d6db]">·</span>}
                        {tg}
                      </span>
                    ))}
                  </span>
                </button>

                {on && (
                  <div id={`map-panel-${m.id}`} className="pt-3">
                    {cardBody(m.id)}
                  </div>
                )}
              </article>
            );
          })}
        </div>

        <p className="text-center text-[#6b7684] t-tag mt-6 mb-2">
          <span translate="no" className="notranslate">Hangang</span> · <span translate="no" className="notranslate">hangang.pi</span> · {T('footerTag')}
        </p>
        <HackathonNote ko={lang === 'KR'} className="mb-2" />
        <LegalLinks className="mt-1 mb-2" />
      </main>

      {/* 잠금은 항상 "열 수 있는 문"과 함께 — 저장 4번째·패스 기능에서 1회 팝업 */}
      <PaywallHost lang={lang} />

      {/* ── 하단 고정 푸터 (6개 앱) ──────────────────────────── */}
      <AppDock active="HANGANG" />
    </div>
  );
}
