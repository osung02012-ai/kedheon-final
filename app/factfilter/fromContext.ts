/**
 * `?from=<key>` 문맥 바 — 화이트리스트 (2026-12-23 P0-D)
 *
 * 다른 앱(Hangang)에서 FactFilter 카드로 들어왔을 때, <main> 맨 위에 「돌아가기」 한 줄을 띄운다.
 *  · 외부에서 온 `?from=` 값을 그대로 href 로 쓰지 않는다 — 이 표에 있는 키만 인정하고,
 *    돌아갈 주소도 아래 상수만 쓴다.
 *  · 모르는 값이면 아무것도 그리지 않는다.
 */
export interface FactFromContext {
  key: string;
  ko: string;
  en: string;
  hrefKo: string;
  hrefEn: string;
}

export const FACT_FROM_CONTEXTS: Record<string, FactFromContext> = {
  'hangang-arrival': {
    key: 'hangang-arrival',
    ko: '← Hangang · 도착·입국 가이드로 돌아가기',
    en: '← Back to Hangang · Arrival Guide',
    hrefKo: 'https://hangang.kedheon.com/?section=arrival&lang=ko',
    hrefEn: 'https://hangang.kedheon.com/?section=arrival&lang=en'
  }
};

export function findFromContext(raw: string | null | undefined): FactFromContext | null {
  const key = String(raw ?? '').trim().toLowerCase();
  if (!key) return null;
  return Object.prototype.hasOwnProperty.call(FACT_FROM_CONTEXTS, key) ? FACT_FROM_CONTEXTS[key] : null;
}
