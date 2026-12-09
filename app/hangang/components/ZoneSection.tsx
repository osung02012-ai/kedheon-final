'use client';

import React, { useState } from 'react';
import SectionHead from './SectionHead';
import SpotSaveButton from './SpotSaveButton';
import AccRow, { useAccordion } from './Accordion';
import { ZONES, PICK_ORDER, type PickKey } from '../lib/zones';
import { tr, ui, type Lang, type L10, type UIKey } from '../lib/i18n';

/**
 * 🧩 07 권역별 추천 — 실제 장소·동선만 적는다.
 *
 *  · 예전에는 숙박·문화·음식·교통을 골라 Pi 합계를 내고 '예약'을 받았지만,
 *    실제로 이행할 파트너가 없어 가짜 결제였다(2026-12-06 주군 지적).
 *  · 지금은 권역을 고르고, 네 갈래 추천을 1줄 아코디언으로 펼쳐 읽기만 한다. 가격·주문 버튼 없음.
 */

const PICK_ICON: Record<PickKey, string> = { stay: '🏨', culture: '🎫', food: '🍗', transit: '🚌' };
const PICK_LABEL_KEY: Record<PickKey, UIKey> = {
  stay: 'pickStay',
  culture: 'pickCulture',
  food: 'pickFood',
  transit: 'pickTransit'
};

/** 요금·예약은 각 장소 공식 창구에서 — 앱은 정보만 준다. */
const NOTE: L10 = [
  '요금과 예약은 각 장소 공식 창구에서 직접 확인·결재합니다. 앱은 위치·동선 정보만 전합니다.',
  'Prices and bookings are handled at each venue’s own official counter — the app only gives places and routes.',
  '票价与预约请在各地官方窗口直接确认与支付。应用只提供地点与路线信息。',
  '料金・予約は各施設の公式窓口で直接確認・決済してください。アプリは場所と動線の情報だけを伝えます。',
  'Precios y reservas se gestionan en la taquilla oficial de cada lugar: la app solo da sitios y rutas.',
  'Giá và đặt chỗ làm tại quầy chính thức của từng nơi — ứng dụng chỉ đưa địa điểm và lộ trình.',
  'Tarifs et réservations se règlent au guichet officiel de chaque lieu : l’app ne donne que lieux et trajets.',
  'Preços e reservas são tratados no balcão oficial de cada local — o app só mostra lugares e rotas.',
  'Цены и брони — в официальной кассе каждого места; приложение даёт только места и маршруты.',
  'Harga dan pemesanan diurus di loket resmi tiap tempat — aplikasi hanya memberi lokasi dan rute.'
];

export default function ZoneSection({ lang, nested }: { lang: Lang; nested?: boolean }) {
  const [zoneKey, setZoneKey] = useState('SEOUL');
  const { open, toggle } = useAccordion();
  const zone = ZONES.find(z => z.key === zoneKey) ?? ZONES[0];
  const T = (k: UIKey) => ui(k, lang);

  return (
    <section id="journey-zones" className="scroll-mt-3">
      {!nested && <SectionHead no="07" title={T('sec1Title')} desc={T('zoneOptionsDesc')} />}

      <div className="flex gap-4 overflow-x-auto border-b border-[#e5e8eb] no-scrollbar">
        {ZONES.map(z => (
          <button
            key={z.key}
            translate="no"
            onClick={() => setZoneKey(z.key)}
            aria-pressed={zoneKey === z.key}
            className={`notranslate shrink-0 -mb-px py-2 border-b-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#191f28] ${
              zone.key === z.key ? 'border-[#191f28] text-[#191f28]' : 'border-transparent text-[#8b95a1] hover:text-[#191f28]'
            }`}
          >
            <span className={`block t-card ${zone.key === z.key ? 'font-bold' : ''}`}>{z.code}</span>
            <span className="block t-tag mt-1 text-[#8b95a1]">{tr(z.sub, lang)}</span>
          </button>
        ))}
      </div>

      <div className="mt-3">
        <p className="t-tag uppercase text-[#8b95a1] mb-1.5">{T('tipsLabel')}</p>
        <ul className="space-y-1">
          {zone.tips.map((tip, i) => (
            <li key={i} className="flex gap-1.5 text-left">
              <span className="shrink-0 t-tag text-[#8b95a1]">{i + 1}</span>
              <span className="t-body text-[#4e5968]">{tr(tip, lang)}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-3 border-t border-[#e5e8eb]">
        {PICK_ORDER.map(k => (
          <AccRow
            key={k}
            id={`zone-${k}`}
            open={open === `zone-${k}`}
            onToggle={() => toggle(`zone-${k}`)}
            icon={PICK_ICON[k]}
            title={T(PICK_LABEL_KEY[k])}
            meta={<span className="t-tag text-[#8b95a1]">{zone.picks[k].length}</span>}
          >
            <ul className="space-y-1.5">
              {zone.picks[k].map((o, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <span className="shrink-0 t-tag text-[#8b95a1] pt-0.5">{i + 1}</span>
                  <span className="t-body text-[#4e5968] min-w-0 flex-1">{tr(o.t, lang)}</span>
                  <SpotSaveButton spotId={`hangang:${zone.key}:${k}:${i}`} lang={lang} />
                </li>
              ))}
            </ul>
            <p className="t-tag text-[#8b95a1]">{tr(NOTE, lang)}</p>
          </AccRow>
        ))}
      </div>
    </section>
  );
}
