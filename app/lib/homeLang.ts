/**
 * 케데헌 대문(kedheon.com) · 소개(/about) 언어 규칙 — 한 곳에서만 정한다.
 *
 * 2026-12-13 브랜드 1단계(주군 승인): 해외 유입을 받는 입구이므로 **영어(EN)가 기본**이다.
 *   - 언어 없음          → EN
 *   - `?lang=en`         → EN (예전 영문 공유 링크 — 그대로 살린다)
 *   - `?lang=ko` / `kr`  → KR
 *   - 그 밖의 값(zh·ja·es·vi·fr·pt·ru·id) → 화면이 그 언어를 갖고 있으면 그 언어
 *
 * 서버(page.tsx·about/page.tsx)와 클라이언트(HomeApp·AboutApp)가 같은 표를 읽어
 * 첫 페인트부터 언어가 어긋나지 않게 한다. 화면 언어 코드는 HomeApp 의 Lang 과 같다.
 */

export type HomeLang = 'KR' | 'EN' | 'CN' | 'JP' | 'ES' | 'VN' | 'FR' | 'PT' | 'RU' | 'ID';

/** URL 언어 코드 → 화면 언어. `ko-KR` 처럼 지역이 붙어도 앞 두 글자로 읽는다. */
export const HOME_LANG_PARAM: Record<string, HomeLang> = {
  ko: 'KR', kr: 'KR',
  en: 'EN',
  zh: 'CN', cn: 'CN',
  ja: 'JP', jp: 'JP',
  es: 'ES',
  vi: 'VN', vn: 'VN',
  fr: 'FR',
  pt: 'PT',
  ru: 'RU',
  id: 'ID'
};

/** 언어를 정하지 못했을 때의 기본값 — 영어. */
export const HOME_DEFAULT_LANG: HomeLang = 'EN';

/**
 * 사용자가 언어 드롭다운에서 고른 언어를 남기는 저장 키 (2026-12-19).
 * 첫 접속 기본값은 영어 그대로, `?lang=` 없이 새로고침하면 이 값을 복원한다.
 * PiFirstVisitModal 도 같은 키를 읽어 팝업이 배경과 같은 언어로 뜬다.
 */
export const HOME_LANG_STORAGE_KEY = 'kedheon:lang';

/** `?lang=` 값(문자열·문자열 배열·undefined)을 화면 언어로. 모르는 값이면 null. */
export function homeLangFromParam(raw: string | string[] | null | undefined): HomeLang | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const code = String(value ?? '').trim().toLowerCase();
  if (!code) return null;
  return HOME_LANG_PARAM[code] ?? HOME_LANG_PARAM[code.split('-')[0]] ?? null;
}

/** `?lang=` 이 없거나 모르는 값이면 영어 — 서버·클라이언트 공통 기본값 계산. */
export function homeLangOrDefault(raw: string | string[] | null | undefined): HomeLang {
  return homeLangFromParam(raw) ?? HOME_DEFAULT_LANG;
}

/**
 * 마운트 시 언어 결정 — `?lang=` 이 있으면 그 값, 없으면(또는 모르는 값이면) 저장된 선택.
 * 둘 다 없으면 null(호출부는 서버가 넘긴 기본값·영어를 유지한다).
 * 저장값은 드롭다운이 남기는 화면 코드(`KR`·`EN`)와 `ko`·`en` 표기 둘 다 받는다.
 */
export function resolveHomeLang(
  urlLang: string | string[] | null | undefined,
  savedLang: string | string[] | null | undefined
): HomeLang | null {
  return homeLangFromParam(urlLang) ?? homeLangFromParam(savedLang);
}

/** 문서 언어(`<html lang>`) 코드. */
export const HOME_LANG_TAG: Record<HomeLang, string> = {
  KR: 'ko', EN: 'en', CN: 'zh', JP: 'ja', ES: 'es', VN: 'vi', FR: 'fr', PT: 'pt', RU: 'ru', ID: 'id'
};
