/**
 * 유입 채널(src) 캡처 — 네이버 카페·X 등 **외부 공유 링크의 첫 유입**만 기억한다.
 * -------------------------------------------------------------------------
 *  - 공유 링크 표준: `https://factfilter.kedheon.com/?topic=<slug>&src=cafe` (카페) · `&src=x` (X)
 *  - `src` 는 영숫자·`_`·`-` 최대 24자. 그 밖의 값·없음은 전부 `direct` 로 본다.
 *    (값을 그대로 로그에 넣으므로 개행·공백·URL 문자를 허용하지 않는다.)
 *  - 첫 유입 우선(first-touch): 한 세션에서 이미 값이 있으면 덮어쓰지 않는다.
 *    같은 사람이 카페 → X 순서로 두 번 와도 '어디서 처음 왔는지'를 센다.
 *  - 저장 위치는 sessionStorage — 탭을 닫으면 사라진다. 개인정보를 담지 않는다(채널 이름만).
 *  - 서버(app/api/pi/session)도 같은 sanitizeSrc 로 한 번 더 검사한다.
 */

export const SRC_STORAGE_KEY = 'kd.src';
export const SRC_DEFAULT = 'direct';
export const SRC_MAX_LENGTH = 24;

/** 유입 채널 값 위생 검사 — 허용 형식이 아니면 `direct`. */
export function sanitizeSrc(value: unknown): string {
  if (typeof value !== 'string') return SRC_DEFAULT;
  const trimmed = value.trim();
  if (!new RegExp(`^[A-Za-z0-9_-]{1,${SRC_MAX_LENGTH}}$`).test(trimmed)) return SRC_DEFAULT;
  return trimmed;
}

/** 저장된 첫 유입 값(없거나 읽을 수 없으면 `direct`). */
export function storedSrc(): string {
  if (typeof window === 'undefined') return SRC_DEFAULT;
  try {
    return sanitizeSrc(window.sessionStorage.getItem(SRC_STORAGE_KEY));
  } catch {
    return SRC_DEFAULT;
  }
}

/**
 * 주소의 `?src=` 를 읽어 **첫 유입만** sessionStorage 에 남기고, 지금 알게 된 값을 돌려준다.
 *  - 이미 저장된 값이 있으면 그대로 (first-touch 유지).
 *  - 저장이 막힌 WebView(프라이빗 모드·저장소 차단)에서도 예외 없이 값만 돌려준다.
 */
export function captureSource(search?: string): string {
  if (typeof window === 'undefined') return SRC_DEFAULT;
  const query = typeof search === 'string' ? search : window.location.search;
  let fromUrl = SRC_DEFAULT;
  try {
    fromUrl = sanitizeSrc(new URLSearchParams(query).get('src'));
  } catch {
    fromUrl = SRC_DEFAULT;
  }

  const previous = storedSrc();
  if (previous !== SRC_DEFAULT) return previous;
  if (fromUrl === SRC_DEFAULT) return previous;

  try {
    window.sessionStorage.setItem(SRC_STORAGE_KEY, fromUrl);
  } catch {
    /* 저장 실패해도 이번 호출 값은 살아 있다 */
  }
  return fromUrl;
}
