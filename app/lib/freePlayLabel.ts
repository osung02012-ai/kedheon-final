/**
 * '무료 체험' 배지 낱말 — 월남뽕 K-놀이는 심사 제출 대상은 아니지만
 * 지금 바로 무료로 플레이할 수 있으므로 '준비 중'이 아니라 이 배지를 단다(2026-12-19).
 * SoonBadge 와 같은 규칙: 두 글자 언어 코드, 모르는 코드는 영어.
 */

export const FREE_PLAY_LABEL: Record<string, string> = {
  ko: '무료 체험',
  kr: '무료 체험',
  en: 'Free Play',
  zh: '免费体验',
  cn: '免费体验',
  ja: '無料体験',
  jp: '無料体験',
  es: 'Prueba gratis',
  vi: 'Chơi miễn phí',
  vn: 'Chơi miễn phí',
  fr: 'Essai gratuit',
  pt: 'Jogo grátis',
  ru: 'Бесплатно',
  id: 'Coba gratis'
};

/** 언어 코드 → '무료 체험' 낱말 (두 글자 정규화, 모르면 영어) */
export function freePlayLabel(lang?: string): string {
  const code = String(lang || 'en').trim().toLowerCase().slice(0, 2);
  return FREE_PLAY_LABEL[code] || FREE_PLAY_LABEL.en;
}
