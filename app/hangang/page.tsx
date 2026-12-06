'use client';

import React, { useCallback, useEffect, useState } from 'react';
import PiBadge from '../components/PiBadge';
import PiReadOnlyBanner from '../components/PiReadOnlyBanner';
import AppDock from '../components/AppDock';
import LegalLinks from '../components/LegalLinks';
import AppHeader from '../components/AppHeader';
import AppIdentity from '../components/AppIdentity';
import LangSelect from '../components/LangSelect';
import SectionHead from './components/SectionHead';
import QuickStart, { type GuideId } from './components/QuickStart';
import JourneyRail from './components/JourneyRail';
import JourneySection from './components/JourneySection';
import TicketsSection from './components/TicketsSection';
import FoodMapSection from './components/FoodMapSection';
import SafetySection from './components/SafetySection';
import ZoneSection from './components/ZoneSection';
import FanRoomSection from './components/FanRoomSection';
import HangulHelperSection from './components/HangulHelperSection';
import CourseSection from './components/CourseSection';
import { usePi } from '../components/PiProvider';
import {
  LANGS, LANG_TAG, detectLang, tr, ui,
  type Lang, type L10, type UIKey
} from './lib/i18n';
import { SEC, ARRIVAL, TRANSIT, STAY, BYPASS } from './lib/journey';

/* ------------------------------------------------------------------
 * Hangang — K-culture pass (Kedheon ecosystem)
 * 디자인 시스템: 케데헌과 동일 (White / Black / Red #DC2626)
 *
 *  2026-12-06 개편
 *   · 첫 화면은 **4탭 허브** — 고른 탭 하나의 내용만 그린다(여행 가이드 / 한글 도우미 / 팬심방 / 3일 코스).
 *   · 여행 가이드 안에서도 '지금 어디에 계신가요?' · '여정 순서대로' 중 하나를 골라
 *     **한 구간만** 연다 — 390px 첫 화면이 한눈에 들어오게.
 *   · 실제로 이행할 수 없는 오프라인 대리 주문·예약 대행(치맥 배달·짐보관·굿즈·한복·패스)의
 *     Pi 가격·결제 버튼은 전부 걷어냈다. Pi 결제는 앱 안에서 즉시 작동하는
 *     **팬심방 상단 부스트(0.5 Pi)** 하나만 남는다.
 * ------------------------------------------------------------------ */

type HubTab = 'guide' | 'hangul' | 'fan' | 'course';

const HUB: { id: HubTab; icon: string; key: UIKey }[] = [
  { id: 'guide', icon: '🗺️', key: 'hubGuide' },
  { id: 'hangul', icon: '🔤', key: 'hubHangul' },
  { id: 'fan', icon: '💬', key: 'hubFan' },
  { id: 'course', icon: '✨', key: 'hubCourse' }
];

const GUIDE_WHERE: GuideId[] = ['arrival', 'transit', 'tickets', 'safety'];
const GUIDE_ORDER = ['journey-arrival', 'journey-transit', 'journey-stay', 'journey-tickets', 'journey-eat', 'journey-safety', 'journey-zones', 'journey-tips'];

const TIPS: { icon: string; title: UIKey; body: UIKey }[] = [
  { icon: '💳', title: 'util1Title', body: 'util1Body' },
  { icon: '🔌', title: 'util2Title', body: 'util2Body' },
  { icon: '🧾', title: 'util3Title', body: 'util3Body' },
  { icon: '🚪', title: 'util4Title', body: 'util4Body' }
];

export default function HangangPage() {
  const { accessToken, setGateLang } = usePi();
  const [lang, setLang] = useState<Lang>('KR');
  const [mounted, setMounted] = useState(false);
  const [tab, setTab] = useState<HubTab>('guide');
  const [mode, setMode] = useState<'where' | 'order'>('where');
  const [section, setSection] = useState<string | null>(null);
  const [roomLink, setRoomLink] = useState<string | null>(null);
  const [beom, setBeom] = useState(0);

  const T = (k: UIKey) => ui(k, lang);
  const L = (v: L10) => tr(v, lang);

  useEffect(() => {
    setLang(detectLang());
    /* 공유 링크 `?tab=fan&room=KR-KPOP` 로 들어오면 그 방을 바로 연다. */
    try {
      const params = new URLSearchParams(window.location.search);
      const t = params.get('tab');
      if (t === 'fan' || t === 'hangul' || t === 'course' || t === 'guide') setTab(t);
      const room = params.get('room');
      if (room) {
        setRoomLink(room.trim().toUpperCase());
        setTab('fan');
      }
    } catch {
      /* URL을 읽지 못하면 기본 탭 */
    }
    setMounted(true);
  }, []);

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

  if (!mounted) return <div className="bg-white min-h-screen" />;

  const pickSection = (id: string) => setSection(prev => (prev === id ? null : id));

  return (
    <div className={`flex flex-col items-center bg-white min-h-screen text-black font-sans w-full pb-24 selection:bg-red-50 overflow-x-hidden ${lang === 'KR' ? 'break-keep' : ''}`}>

      {/* 화면낭독기·키보드 첫 탭 — 본문으로 바로 건너뛰기 */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[3000] focus:bg-black focus:text-white focus:px-3 focus:py-2 focus:rounded-lg t-tag"
      >
        {T('skipMain')}
      </a>

      {/* ── 상단 네비게이션 (케데헌 규격 · 10개국어) ─────────────── */}
      <AppHeader
        brand={
          <div className="flex items-center gap-2 md:gap-3 min-w-0">
            <div className="w-8 h-8 md:w-11 md:h-11 rounded-lg border border-black bg-black flex items-center justify-center shrink-0">
              <span className="text-white t-card" translate="no">H</span>
            </div>
            <div className="text-left leading-tight font-bold min-w-0">
              <h1 className="notranslate t-brand text-black italic uppercase truncate" translate="no">Hangang</h1>
              <span className="block text-gray-400 t-tag font-mono uppercase whitespace-nowrap">K-CULTURE PASS</span>
            </div>
          </div>
        }
      >
        <PiBadge en={lang !== 'KR'} />
        <LangSelect
          value={lang}
          onChange={v => setLang(v as Lang)}
          options={LANGS.map(l => ({ value: l.code, label: `${l.flag} ${l.label}` }))}
        />
      </AppHeader>

      <main id="main" className="w-full max-w-5xl px-4 py-3">

        {/* ── 1. 정체성 (6대 앱 공통 규격: 대표 얼굴 + 1줄 정체성) ─── */}
        <AppIdentity
          identity={T('appIdentity')}
          summary={T('appSummary')}
          detail={`${T('heroTitle')} — ${T('heroDesc')} ${T('heroTag1')} · ${T('heroTag2')}`}
          detailLabel={T('moreLabel')}
          symbol={
            <img
              src="/hangang-hero-emerald.jpg"
              alt={T('imgAlt')}
              width={1024}
              height={1024}
              className="w-full h-full object-cover"
            />
          }
          footer={
            <div className="grid grid-cols-4 items-center gap-x-1 md:gap-2 md:max-w-3xl md:mx-auto">
              {[
                { v: '0%', label: T('statFee'), short: T('statFeeS') },
                { v: '7', label: T('statZones'), short: T('statZonesS') },
                { v: '1330', label: T('statHotline'), short: T('statHotlineS') },
                { v: `🐾 ${beom}`, label: T('statBeom'), short: T('statBeomS') }
              ].map((s, i) => (
                <div key={i} className="flex flex-col items-center gap-0 md:items-start md:gap-0 md:bg-white md:border md:border-neutral-200 md:rounded-xl md:px-2 md:py-2">
                  <p translate="no" className="notranslate text-black t-tag font-black md:text-[length:var(--t-stat)] whitespace-nowrap">{s.v}</p>
                  <p className="text-gray-400 t-tag md:mt-0.5 whitespace-nowrap">
                    <span className="md:hidden">{s.short}</span>
                    <span className="hidden md:inline">{s.label}</span>
                  </p>
                </div>
              ))}
            </div>
          }
        />

        <PiReadOnlyBanner className="mt-2" />

        {/* ── 2. 4탭 허브 — 고른 탭 하나만 아래에 그린다 ─────────── */}
        <p className="t-tag uppercase text-gray-400 text-left mt-3 mb-1">{T('hubHint')}</p>
        <div role="tablist" aria-label={T('hubHint')} className="grid grid-cols-2 md:grid-cols-4 gap-1.5">
          {HUB.map(h => {
            const on = tab === h.id;
            return (
              <button
                key={h.id}
                type="button"
                role="tab"
                aria-selected={on}
                aria-controls={`hub-panel-${h.id}`}
                id={`hub-tab-${h.id}`}
                onClick={() => setTab(h.id)}
                className={`flex items-center justify-center gap-1.5 min-h-[48px] px-2 py-2 rounded-xl border-2 transition-colors active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                  on
                    ? 'bg-neutral-50 text-black border-neutral-900'
                    : 'bg-white text-neutral-600 border-neutral-200 hover:border-neutral-400 hover:text-black'
                }`}
              >
                <span aria-hidden translate="no" className="notranslate shrink-0 t-card leading-none">{h.icon}</span>
                <span className="t-card leading-tight">{T(h.key)}</span>
              </button>
            );
          })}
        </div>

        <div role="tabpanel" id={`hub-panel-${tab}`} aria-labelledby={`hub-tab-${tab}`} className="mt-2">

          {/* ══ 🗺️ 여행 가이드 ═══════════════════════════════════ */}
          {tab === 'guide' && (
            <>
              <div className="flex gap-1" role="group" aria-label={T('qsNav')}>
                {([
                  ['where', 'modeWhere'],
                  ['order', 'modeOrder']
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={mode === key}
                    onClick={() => {
                      setMode(key);
                      setSection(null);
                    }}
                    className={`t-tag rounded-lg px-2.5 py-1.5 border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                      mode === key ? 'bg-[#dc2626] text-white border-[#dc2626]' : 'bg-white text-neutral-600 border-neutral-200 hover:border-neutral-400'
                    }`}
                  >
                    {T(label)}
                  </button>
                ))}
              </div>

              {mode === 'where' ? (
                <QuickStart
                  lang={lang}
                  active={section && GUIDE_WHERE.includes(section as GuideId) ? (section as GuideId) : null}
                  onPick={id => pickSection(id)}
                />
              ) : (
                <JourneyRail lang={lang} active={section} onPick={pickSection} />
              )}

              {!section && (
                <p className="t-body text-gray-400 text-left mt-3">{T('chooseSection')}</p>
              )}

              {/* 고른 1구간만 */}
              {section === 'arrival' && (
                <JourneySection id="journey-arrival" no="01" title={SEC.arrival.title} desc={SEC.arrival.desc} cards={ARRIVAL} lang={lang} bypass={[BYPASS[1]]} />
              )}
              {section === 'transit' && (
                <JourneySection id="journey-transit" no="02" title={SEC.transit.title} desc={SEC.transit.desc} cards={TRANSIT} lang={lang} />
              )}
              {section === 'journey-stay' && (
                <JourneySection id="journey-stay" no="03" title={SEC.stay.title} desc={SEC.stay.desc} cards={STAY} lang={lang} bypass={[BYPASS[2]]} />
              )}
              {section === 'tickets' && <TicketsSection lang={lang} />}
              {section === 'journey-eat' && <FoodMapSection lang={lang} bypass={[BYPASS[3]]} />}
              {section === 'safety' && <SafetySection lang={lang} />}
              {section === 'journey-zones' && <ZoneSection lang={lang} />}
              {section === 'journey-tips' && (
                <section id="journey-tips" className="scroll-mt-3">
                  <SectionHead no="08" title={T('sec3Title')} desc={T('sec3Desc')} />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {TIPS.map(u => (
                      <div key={u.title} className="bg-white border border-neutral-200 rounded-xl p-3 text-left">
                        <p className="text-black t-card flex items-center gap-1.5">
                          <span aria-hidden className="text-[length:calc(16px*var(--pi-scale))] leading-none">{u.icon}</span>
                          {T(u.title)}
                        </p>
                        <p className="text-neutral-600 t-body mt-1.5">{T(u.body)}</p>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}

          {/* ══ 🔤 한글 도우미 ═══════════════════════════════════ */}
          {tab === 'hangul' && <HangulHelperSection lang={lang} />}

          {/* ══ 💬 팬심방 ════════════════════════════════════════ */}
          {tab === 'fan' && (
            <FanRoomSection
              lang={lang}
              initialRoom={roomLink}
              onEarn={action => void earnBeom(action)}
            />
          )}

          {/* ══ ✨ 3일 코스 (무료) ═══════════════════════════════ */}
          {tab === 'course' && <CourseSection lang={lang} />}
        </div>

        <p className="text-center text-gray-300 t-tag mt-6 mb-2">
          <span translate="no" className="notranslate">Hangang</span> · <span translate="no" className="notranslate">hangang.pi</span> · {T('footerTag')}
        </p>
        <LegalLinks className="mt-1 mb-2" />
      </main>

      {/* ── 하단 고정 푸터 (6개 앱) ──────────────────────────── */}
      <AppDock active="HANGANG" soonMessage={T('alertSoon')} />
    </div>
  );
}
