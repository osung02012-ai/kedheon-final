'use client';

import React, { useMemo, useState } from 'react';
import { tr, LANG_INDEX, type Lang, type L10 } from '../lib/i18n';
import { buildIcs, courseOf } from '../lib/premiumCourses';
import { ZONES } from '../lib/zones';

/**
 * ✨ 3일 코스 — 무료 권역별 추천 동선
 *
 *  · 유료 패스·Pi 결제·가격 표기 없이 누구나 눌러 보는 가이드다.
 *  · 코스 내용은 그 권역의 실제 선택지(ZONES)로만 엮는다 — 없는 장소를 만들지 않는다.
 *  · '내 달력에 저장(.ics)'은 브라우저가 바로 만드는 무료 파일이다.
 */

const L: Record<'title' | 'desc' | 'day' | 'ics' | 'icsDone' | 'zone', L10> = {
  title: [
    '권역별 3일 추천 동선 (무료)', 'Three days by region (free)', '分区 3 日推荐路线（免费）', 'エリア別3日モデルコース（無料）',
    'Tres días por región (gratis)', 'Ba ngày theo vùng (miễn phí)', 'Trois jours par région (gratuit)', 'Três dias por região (grátis)',
    'Три дня по регионам (бесплатно)', 'Tiga hari per wilayah (gratis)'
  ],
  desc: [
    '도착·숙소 → 문화 → 음식 순으로 3일을 묶었습니다. 마음에 안 드는 날은 03 서울 가이드의 7대 존에서 바꿔 보세요.',
    'Arrival and bed, then culture, then food — three days bundled. Swap any day from “By region”.',
    '按到达·住宿→文化→美食排了三天。不满意的一天可在“分区推荐”里替换。',
    '到着・宿→文化→グルメの順で3日を組みました。合わない日は「エリア別」で入れ替えを。',
    'Llegada y alojamiento, cultura y comida: tres días armados. Cambia cualquier día en «Por región».',
    'Đến & lưu trú → văn hoá → ẩm thực trong 3 ngày. Đổi ngày nào cũng được ở «Theo vùng».',
    'Arrivée et logement, culture, gastronomie : trois jours assemblés. Changez un jour dans « Par région ».',
    'Chegada e hospedagem, cultura e comida: três dias montados. Troque o dia em «Por região».',
    'Прилёт и жильё, культура, еда — три дня. Любой день можно заменить в «По регионам».',
    'Tiba & penginapan, budaya, kuliner — tiga hari. Ganti hari mana pun di “Per wilayah”.'
  ],
  day: ['일차', 'Day', '第', '日目', 'Día', 'Ngày', 'Jour', 'Dia', 'День', 'Hari'],
  ics: ['내 달력에 저장 (.ics)', 'Save to my calendar (.ics)', '存入我的日历 (.ics)', 'カレンダーに保存 (.ics)', 'Guardar en mi calendario (.ics)', 'Lưu vào lịch (.ics)', 'Enregistrer dans mon agenda (.ics)', 'Salvar no meu calendário (.ics)', 'Сохранить в календарь (.ics)', 'Simpan ke kalender (.ics)'],
  icsDone: ['달력 파일을 만들었습니다.', 'Calendar file created.', '已生成日历文件。', 'カレンダーファイルを作成しました。', 'Archivo de calendario creado.', 'Đã tạo tệp lịch.', 'Fichier d’agenda créé.', 'Arquivo de calendário criado.', 'Файл календаря создан.', 'Berkas kalender dibuat.'],
  zone: ['권역', 'Region', '分区', 'エリア', 'Región', 'Vùng', 'Région', 'Região', 'Регион', 'Wilayah']
};

export default function CourseSection({ lang, nested }: { lang: Lang; nested?: boolean }) {
  const [zoneKey, setZoneKey] = useState('SEOUL');
  const [msg, setMsg] = useState('');
  const course = useMemo(() => courseOf(zoneKey), [zoneKey]);
  const zone = ZONES.find(z => z.key === zoneKey) ?? ZONES[0];
  if (!course) return null;
  const T = (k: keyof typeof L) => tr(L[k], lang);

  const saveIcs = () => {
    try {
      const ics = buildIcs(course, LANG_INDEX[lang]);
      const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `hangang-${course.zoneKey.toLowerCase()}-3days.ics`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setMsg(T('icsDone'));
    } catch {
      setMsg('');
    }
  };

  return (
    <section id="journey-course" className="scroll-mt-3 text-left">
      {!nested && (
        <div className="border-t border-[#e5e8eb] pt-4">
          <h2 className="t-section-lg text-[#191f28]">{tr(L.title, lang)}</h2>
          <p className="t-sub text-[#4e5968] mt-1">{tr(L.desc, lang)}</p>
        </div>
      )}

      <p className="t-tag uppercase text-[#8b95a1] mt-3 mb-1">{T('zone')}</p>
      <div className="flex gap-4 overflow-x-auto border-b border-[#e5e8eb] no-scrollbar">
        {ZONES.map(z => (
          <button
            key={z.key}
            translate="no"
            onClick={() => {
              setZoneKey(z.key);
              setMsg('');
            }}
            aria-pressed={zoneKey === z.key}
            className={`notranslate shrink-0 -mb-px py-2 border-b-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#191f28] ${
              zoneKey === z.key ? 'border-[#191f28] text-[#191f28]' : 'border-transparent text-[#8b95a1] hover:text-[#191f28]'
            }`}
          >
            <span className="block t-tag">{z.code}</span>
            <span className="block t-tag mt-0.5 text-[#8b95a1]">
              {tr(z.sub, lang)}
            </span>
          </button>
        ))}
      </div>

      <div className="mt-3 border-t border-[#e5e8eb]">
        {course.days.map(day => (
          <div key={day.day} className="border-b border-[#e5e8eb] py-2.5">
            <p className="t-card text-[#191f28]">
              <span className="text-[#8b95a1] font-mono mr-1" translate="no">
                {lang === 'KR' ? `${day.day}일차` : lang === 'CN' ? `第${day.day}天` : lang === 'JP' ? `${day.day}日目` : `Day ${day.day}`}
              </span>
            </p>
            <ul className="mt-1 space-y-1">
              {day.items.map((it, i) => (
                <li key={i} className="flex gap-1.5">
                  <span className="shrink-0 t-tag text-[#8b95a1]" aria-hidden>·</span>
                  <span className="t-body text-[#4e5968]">{tr(it.label, lang)}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="t-tag text-[#8b95a1]">{tr(zone.venues, lang)}</p>
        <button
          type="button"
          onClick={saveIcs}
          className="t-tag border border-[#d1d6db] rounded-md px-2.5 py-1.5 text-[#191f28] hover:border-[#191f28] transition-colors"
        >
          📅 {T('ics')}
        </button>
      </div>
      <p aria-live="polite" className="t-tag text-[#b91c1c] mt-1">
        {msg}
      </p>
    </section>
  );
}
