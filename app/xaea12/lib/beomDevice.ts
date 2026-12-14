/* ------------------------------------------------------------------
 * 🐾 범 도감 — 기기ID (게임 wolnambbong.html 과 같은 사람으로 묶는다)
 *
 *  · 게임은 `wnb_device_v1`(localStorage) + `wnb_dev`(도메인 쿠키)를 쓴다.
 *    두 문(kedheon.com / xaea12.kedheon.com)이 같은 기록을 보게 하려고 쿠키가 정본이다.
 *  · 도감도 **같은 순서**로 찾는다: 쿠키 → localStorage → 새로 만들기(둘 다에 저장).
 *  · 형식은 서버·게임과 같은 `^[a-z0-9]{8,40}$`. 개인정보가 아닌 무작위 문자열이다.
 * ------------------------------------------------------------------ */

const DEVICE_KEY = 'wnb_device_v1';
const COOKIE_KEY = 'wnb_dev';
const ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789';
const VALID = /^[a-z0-9]{8,40}$/;

function readCookie(name: string): string {
  if (typeof document === 'undefined') return '';
  try {
    const all = String(document.cookie || '').split(';');
    const needle = `${name}=`;
    for (const part of all) {
      const s = part.replace(/^\s+/, '');
      if (s.indexOf(needle) === 0) {
        const raw = s.slice(needle.length);
        try {
          return decodeURIComponent(raw);
        } catch {
          return raw;
        }
      }
    }
  } catch {
    /* 쿠키를 못 읽으면 다음 단계로 */
  }
  return '';
}

function writeCookie(name: string, value: string): void {
  if (typeof document === 'undefined') return;
  try {
    const secure = typeof location !== 'undefined' && location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${name}=${encodeURIComponent(value)}; domain=kedheon.com; path=/; max-age=${400 * 86400}; SameSite=Lax${secure}`;
  } catch {
    /* localhost·미리보기에서는 쿠키가 안 될 수 있다 — localStorage 로 충분하다 */
  }
}

function newId(): string {
  let out = '';
  for (let i = 0; i < 16; i += 1) {
    out += ALPHABET.charAt(Math.floor(Math.random() * ALPHABET.length));
  }
  return out;
}

/** 지금 이 사람의 기기ID(없으면 만든다). 브라우저 밖(SSR)에서는 '' */
export function beomDeviceId(): string {
  if (typeof window === 'undefined') return '';

  let stored = '';
  try {
    stored = window.localStorage.getItem(DEVICE_KEY) || '';
  } catch {
    stored = '';
  }
  if (!VALID.test(stored)) stored = '';

  const shared = readCookie(COOKIE_KEY);
  if (VALID.test(shared)) {
    if (stored !== shared) {
      try {
        window.localStorage.setItem(DEVICE_KEY, shared);
      } catch {
        /* 저장 실패해도 쿠키 값으로 동작한다 */
      }
    }
    return shared;
  }

  const id = stored || newId();
  try {
    window.localStorage.setItem(DEVICE_KEY, id);
  } catch {
    /* 저장이 막혀도 이번 화면은 이 id 로 동작한다 */
  }
  writeCookie(COOKIE_KEY, id);
  return id;
}
