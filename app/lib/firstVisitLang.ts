/**
 * 첫 진입 팝업(PiFirstVisitModal)의 언어 판별 — 화면 밖에서도 검증할 수 있게 순수 함수로 분리
 *
 *  2026-12-15 주군 지적: 한국어 폰(삼성 브라우저, navigator.language = ko-KR)으로 `kedheon.com`에
 *  들어갔는데 팝업이 영어로 떴다. 원인은 `<html lang="en">`(케데헌 대문의 기본값)을 브라우저 언어보다
 *  먼저 읽은 것이다. 기기 언어는 사용자의 것이고 문서 기본값은 앱의 기본값이므로, 사용자 쪽이 먼저다.
 *
 *  우선순위
 *    ① `?lang=` 공유 링크 (명시적으로 보낸 언어)
 *    ② 앱 안에서 직접 고른 언어 — 저장값(localStorage), 또는 열린 뒤 앱이 `<html lang>` 을 바꿔 쓴 경우
 *    ③ 브라우저 언어 — navigator.languages 순서대로, 없으면 navigator.language
 *    ④ 문서 기본 언어(`<html lang>`)
 *    ⑤ 영어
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
  /** 지금 문서의 `<html lang>` */
  docLang?: string | null;
  /** navigator.languages (없으면 navigator.language 하나) */
  navLangs?: Array<string | null | undefined>;
  /**
   * 언어를 처음 읽은 시점의 `<html lang>` — 이 값과 달라졌다면 앱이 **사용자의 선택으로** 바꿔 쓴 것이라
   * 기기 언어보다 우선한다. 처음 호출이면 null 을 넘기고 반환값으로 기억해 둔다.
   */
  baselineDocLang?: FirstVisitLang | null;
}

export interface LangChoice {
  lang: FirstVisitLang;
  /** 다음 호출에 넘길 기준값 */
  baselineDocLang: FirstVisitLang | null;
}

/** 언어 결정(순수) — 화면 없이 그대로 단위 테스트할 수 있다. */
export function chooseFirstVisitLang(input: LangChoices): LangChoice {
  const doc = toFirstVisitLang(input.docLang);
  const baseline = input.baselineDocLang ?? doc;

  const fromUrl = toFirstVisitLang(input.urlLang);
  if (fromUrl) return { lang: fromUrl, baselineDocLang: baseline };

  const saved = toFirstVisitLang(input.savedLang);
  if (saved) return { lang: saved, baselineDocLang: baseline };

  // 앱이 언어 선택으로 <html lang> 을 바꿔 썼으면 그것이 사용자의 최신 선택이다.
  if (doc && baseline && doc !== baseline) return { lang: doc, baselineDocLang: baseline };

  for (const raw of input.navLangs ?? []) {
    const nav = toFirstVisitLang(raw);
    if (nav) return { lang: nav, baselineDocLang: baseline };
  }

  if (doc) return { lang: doc, baselineDocLang: baseline };
  return { lang: 'en', baselineDocLang: baseline };
}
