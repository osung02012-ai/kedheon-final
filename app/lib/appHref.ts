/**
 * 연계 앱 이동 주소 — 공용 헬퍼 (2026-12-23 P0-C)
 *
 * 왜: 앱 서브도메인(factfilter.kedheon.com · hangang.kedheon.com · civil.kedheon.com …)은
 *     middleware.ts 가 루트(`/`)를 그 앱 경로로 리라이트한다. 그래서 서브도메인에서
 *     상대 경로 `/`로 돌아가면 본도메인이 아니라 **자기 자신**으로 다시 열리는 버그가 있었다.
 *   → 서브도메인에서는 `https://kedheon.com` + 경로, 본도메인에서는 상대 경로를 돌려준다.
 *   → 앱 간 이동에는 지금 화면 언어를 `?lang=`으로 함께 넘긴다(허용 코드만).
 *
 * 서버 렌더에서는 상대 경로를 돌려준다(window 없음). 지금까지 AppDock 이 쓰던 방식과 같다.
 */

/** 화면·문서 언어 코드(ko·zh·ja…)로 정규화하는 표. 앱들이 아는 코드만 통과시킨다. */
export const APP_LANG_PARAM: Record<string, string> = {
  kr: 'ko', ko: 'ko',
  en: 'en',
  zh: 'zh', cn: 'zh',
  ja: 'ja', jp: 'ja',
  es: 'es',
  vi: 'vi', vn: 'vi',
  fr: 'fr',
  pt: 'pt',
  ru: 'ru',
  id: 'id'
};

/** `?lang=` 값(또는 `<html lang>`·'KR' 같은 앱 코드)을 두 글자 코드로. 모르면 null. */
export function normalizeLangParam(raw?: string | null): string | null {
  const code = String(raw ?? '').trim().toLowerCase().split('-')[0];
  if (!code) return null;
  return APP_LANG_PARAM[code] ?? null;
}

/** 지금 화면의 언어 코드 — `?lang=` 우선, 없으면 문서의 `<html lang>`. */
export function currentLangParam(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const fromUrl = normalizeLangParam(new URLSearchParams(window.location.search).get('lang'));
    if (fromUrl) return fromUrl;
  } catch {
    /* URL 을 읽지 못하면 문서 언어로 */
  }
  return normalizeLangParam(document.documentElement.lang);
}

function withLang(href: string, lang?: string | null): string {
  const code = normalizeLangParam(lang);
  if (!code) return href;
  const hashAt = href.indexOf('#');
  const hash = hashAt >= 0 ? href.slice(hashAt) : '';
  const base = hashAt >= 0 ? href.slice(0, hashAt) : href;
  const qAt = base.indexOf('?');
  if (qAt >= 0 && /(?:^|[?&])lang=/.test(base.slice(qAt))) return href;
  return `${base}${qAt >= 0 ? '&' : '?'}lang=${code}${hash}`;
}

/**
 * 다른 앱으로 이동할 주소.
 *  - Vendor 처럼 오리진이 다른 앱은 절대 URL 을 그대로 쓴다(단, kedheon.com 하위 도메인이면 `?lang=`만 덧붙인다).
 *  - 경로 앱('/civil' 등)은 지금 호스트가 앱 서브도메인이면 본도메인(kedheon.com)으로 보낸다.
 */
export function appHref(path: string, lang?: string | null): string {
  if (/^https?:\/\//.test(path)) {
    try {
      const host = new URL(path).hostname;
      if (host === 'kedheon.com' || host.endsWith('.kedheon.com')) return withLang(path, lang);
    } catch {
      /* 잘못된 URL 이면 그대로 */
    }
    return path;
  }
  if (typeof window === 'undefined') return path;
  const host = window.location.hostname;
  const onSubdomain = /^[a-z0-9-]+\.kedheon\.com$/.test(host);
  return withLang(onSubdomain ? `https://kedheon.com${path}` : path, lang);
}
