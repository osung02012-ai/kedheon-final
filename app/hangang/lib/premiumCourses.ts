/* ------------------------------------------------------------------
 * Hangang — 무료 '권역별 3일 추천 동선'
 *
 *  · 유료 패스·결제·가격은 없다(2026-12-06 주군 지적: 실제 발급 시스템이 없는 유료 상품 제거).
 *  · 새로 지어낸 장소를 넣지 않는다. 권역 데이터(ZONES)의 실제 선택지로 3일을 엮는다.
 *  · .ics 달력 저장은 브라우저에서 바로 만들어지는 무료 기능이다(외부 서비스 없음).
 * ------------------------------------------------------------------ */

import { ZONES, type Zone } from './zones';
import type { L10 } from './i18n';

export interface CourseItem {
  label: L10;
}

export interface CourseDay {
  day: number;
  items: CourseItem[];
}

export interface Course {
  zoneKey: string;
  code: string;
  days: CourseDay[];
}

function item(zone: Zone, key: 'stay' | 'culture' | 'food' | 'transit', index: number): CourseItem {
  const option = zone.picks[key][Math.min(index, zone.picks[key].length - 1)];
  return { label: option.t };
}

/** 권역 하나의 3일 동선 — 도착·숙소 → 문화·음식 → 문화·음식 */
export function courseOf(zoneKey: string): Course | null {
  const zone = ZONES.find(z => z.key === zoneKey);
  if (!zone) return null;

  const planned: Array<Array<CourseItem>> = [
    [item(zone, 'stay', 0), item(zone, 'transit', 0), item(zone, 'food', 0)],
    [item(zone, 'culture', 0), item(zone, 'food', 1)],
    [item(zone, 'culture', 1), item(zone, 'food', 2)]
  ];

  return {
    zoneKey: zone.key,
    code: zone.code,
    days: planned.map((items, i) => ({ day: i + 1, items }))
  };
}

function icsDate(date: Date): string {
  return `${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, '0')}${String(date.getUTCDate()).padStart(2, '0')}`;
}

function icsEscape(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** 3일 동선을 내 달력 파일로 만든다. 내일부터 하루씩(종일 일정). */
export function buildIcs(course: Course, langIndex: number, startFrom = new Date()): string {
  const uidBase = `hangang-${course.zoneKey.toLowerCase()}-${Date.now().toString(36)}`;
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Kedheon//Hangang 3-day course//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH'
  ];

  course.days.forEach((day, index) => {
    const start = new Date(Date.UTC(startFrom.getUTCFullYear(), startFrom.getUTCMonth(), startFrom.getUTCDate() + 1 + index));
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
    const summary = `Hangang · ${course.code} · Day ${day.day}`;
    const description = day.items.map(it => it.label[langIndex] ?? it.label[1]).join(' / ');
    lines.push(
      'BEGIN:VEVENT',
      `UID:${uidBase}-${day.day}@kedheon.com`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${icsDate(start)}`,
      `DTEND;VALUE=DATE:${icsDate(end)}`,
      `SUMMARY:${icsEscape(summary)}`,
      `DESCRIPTION:${icsEscape(description)}`,
      `URL:https://hangang.kedheon.com`,
      'END:VEVENT'
    );
  });

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
