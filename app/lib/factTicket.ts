/**
 * 접수번호·시각 — 한국(Asia/Seoul) 기준.
 *  `FFR-261130-0001`(제보) · `FFS-261130-0001`(증거 봉인) 처럼 일자와 행 id로 만든다.
 *  Date의 로캘 문자열 대신 formatToParts로 연·월·일만 뽑아 서버 시간대와 무관하게 같은 값이 나온다.
 */

function kstParts(now: Date): { y: string; m: string; d: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: '2-digit',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(now);
  const pick = (type: string) => parts.find(p => p.type === type)?.value ?? '00';
  return { y: pick('year'), m: pick('month'), d: pick('day') };
}

/** 접수번호 — 예: kstTicket('FFR', 12) → `FFR-261130-0012` */
export function kstTicket(prefix: string, id: number, now = new Date()): string {
  const { y, m, d } = kstParts(now);
  return `${prefix}-${y}${m}${d}-${String(id).padStart(4, '0')}`;
}

/** 접수 시각 — 예: `2026-11-30 13:42` (KST) */
export function kstStamp(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(now);
  const pick = (type: string) => parts.find(p => p.type === type)?.value ?? '';
  return `${pick('year')}-${pick('month')}-${pick('day')} ${pick('hour')}:${pick('minute')}`;
}
