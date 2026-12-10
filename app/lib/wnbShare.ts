/**
 * 월남뽕 오리진 공유 — kedheon.com 본진 ↔ xaea12.kedheon.com 단독판
 * ------------------------------------------------------------------
 *  · 게임(public/wolnambbong.html)은 두 호스트에서 같은 파일로 열린다.
 *    그런데 localStorage 는 오리진마다 따로라, 같은 사람이 문에 따라
 *    기기ID·지갑 잔액·명예의 전당 기록을 두 벌로 갖고 있었다.
 *  · 두 호스트는 같은 상위 도메인(kedheon.com)이므로 **도메인 쿠키** 하나를
 *    두 문이 함께 읽고 쓴다 — 기기ID 는 하나로, 지갑은 큰 값(max)으로 합친다.
 *    (서버 시드·전당·좌석 기록은 기기ID 로 매겨지므로 함께 하나가 된다.)
 *  · 쿠키를 못 쓰는 환경(사생활 보호 모드·SSR·저장 차단 WebView)에서는
 *    이 모듈이 조용히 빈 값을 돌려주고, 호출부는 예전처럼 localStorage 로만 동작한다.
 *  · 여기 담기는 값은 무작위 기기ID와 무료 칩 잔액뿐이다(개인정보 아님).
 */

export const DEVICE_COOKIE = 'wnb_dev';
export const BANK_COOKIE = 'wnb_bank';

/** 쿠키를 나눠 쓸 상위 도메인 — 게임(public/wolnambbong.html)의 SHARE 와 같은 값 */
const SHARE_DOMAIN = 'kedheon.com';
/** 400일 — 브라우저가 허용하는 최대치에 가깝게 두어 잔액이 사라지지 않게 */
const MAX_AGE = 400 * 86400;

function shareHost(): string {
  try {
    if (typeof window === 'undefined') return '';
    return String(window.location.hostname || '').toLowerCase();
  } catch {
    return '';
  }
}

/** 이 화면이 오리진 공유 대상인가(kedheon.com 과 그 서브도메인) */
export function shareOn(): boolean {
  const h = shareHost();
  return h === SHARE_DOMAIN || h.endsWith('.' + SHARE_DOMAIN);
}

export function sharedRead(name: string): string {
  if (!shareOn()) return '';
  try {
    const all = String(document.cookie || '').split(';');
    const prefix = name + '=';
    for (const part of all) {
      const s = part.replace(/^\s+/, '');
      if (s.indexOf(prefix) === 0) {
        const v = s.slice(prefix.length);
        try {
          return decodeURIComponent(v);
        } catch {
          return v;
        }
      }
    }
  } catch {
    /* 쿠키 접근 차단 — 오리진별 저장소로만 동작한다 */
  }
  return '';
}

export function sharedWrite(name: string, value: string): boolean {
  if (!shareOn()) return false;
  try {
    const secure = typeof window !== 'undefined' && window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie =
      `${name}=${encodeURIComponent(String(value))}; domain=${SHARE_DOMAIN}; path=/; ` +
      `max-age=${MAX_AGE}; SameSite=Lax${secure}`;
    return true;
  } catch {
    return false;
  }
}
