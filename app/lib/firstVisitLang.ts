/**
 * 첫 진입 팝업(PiFirstVisitModal)의 언어 판별 — 화면 밖에서도 검증할 수 있게 순수 함수로 분리
 *
 *  2026-12-19 주군 지적: 팝업이 배경 페이지와 다른 언어로 떠서 한영이 섞여 보인다.
 *  → 팝업은 **지금 보고 있는 화면의 언어(문서의 `<html lang>`)** 와 같아야 한다.
 *    브라우저 기기 언어(navigator.language)는 문서가 자기 언어를 정하지 못했을 때만 쓴다.
 *
 *  우선순위
 *    ① `?lang=` 공유 링크 (명시적으로 보낸 언어)
 *    ② 이 앱에서 직접 고른 언어 — 저장값(localStorage, 예: kedheon:lang)
 *    ③ 지금 문서의 `<html lang>` — 배경 페이지(HomeApp 등)가 쓰는 언어와 똑같아진다
 *    ④ 지원하지 않는 문서 언어면 영어 (앱이 영어로 폴백하므로 배경과 일치)
 *    ⑤ 문서 언어가 아예 없을 때만 브라우저 언어
 *    ⑥ 영어
 */

export type FirstVisitLang = 'ko' | 'en' | 'zh' | 'ja' | 'es' | 'vi' | 'fr' | 'pt' | 'ru' | 'id';

export const FIRST_VISIT_LANGS: FirstVisitLang[] = ['ko', 'en', 'zh', 'ja', 'es', 'vi', 'fr', 'pt', 'ru', 'id'];

/** 앱이 사용자가 직접 고른 언어를 남기는 저장 키 — 있는 앱만 값을 가진다. */
export const SAVED_LANG_KEYS = [
  'kedheon:lang',
  'hangang:lang',
  'factfilter:lang',
  'civil:lang',
  'xaea12:lang',
  'kd.lang'
];

/** `ko-KR` · `KR` · `cn` · `jp` · `vn` 같은 표기를 화면 언어 코드로. 모르는 값이면 null. */
export function toFirstVisitLang(raw: string | null | undefined): FirstVisitLang | null {
  if (!raw) return null;
  const code = String(raw).trim().toLowerCase().split(/[-_]/)[0];
  if (!code) return null;
  if (code === 'zh' || code === 'cn') return 'zh';
  if (code === 'jp') return 'ja';
  if (code === 'vn') return 'vi';
  if (code === 'kr') return 'ko';
  return (FIRST_VISIT_LANGS as string[]).includes(code) ? (code as FirstVisitLang) : null;
}

export interface LangChoices {
  /** `?lang=` 값(없으면 null/undefined) */
  urlLang?: string | null;
  /** 저장된 선택 언어(없으면 null/undefined) */
  savedLang?: string | null;
  /** 지금 문서의 `<html lang>` — 배경 페이지가 쓰는 언어 */
  docLang?: string | null;
  /** navigator.languages (문서 언어가 아예 없을 때만 쓴다) */
  navLangs?: Array<string | null | undefined>;
}

/** 언어 결정(순수) — 화면 없이 그대로 단위 테스트할 수 있다. */
export function chooseFirstVisitLang(input: LangChoices): FirstVisitLang {
  const fromUrl = toFirstVisitLang(input.urlLang);
  if (fromUrl) return fromUrl;

  const saved = toFirstVisitLang(input.savedLang);
  if (saved) return saved;

  const doc = toFirstVisitLang(input.docLang);
  if (doc) return doc;

  // 문서가 언어를 정했는데 우리가 지원하지 않는 언어라면, 배경 앱도 영어로 폴백한다.
  if (String(input.docLang ?? '').trim()) return 'en';

  for (const raw of input.navLangs ?? []) {
    const nav = toFirstVisitLang(raw);
    if (nav) return nav;
  }

  return 'en';
}
