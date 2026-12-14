/**
 * 하단 시스템 내비게이션 여백 측정 스크립트 — `--pi-nav-inset`
 * ---------------------------------------------------------------
 * 문제
 *  - 2026-12-15 주군 안드로이드 실기기 캡처(Pi Browser): 하단 독(KEDHEON · FACTFILTER …)이
 *    폰의 시스템 3버튼 내비게이션(`||| ○ <`)과 겹쳐 라벨 아래가 가렸다.
 *  - 안드로이드 15부터 앱이 edge-to-edge 로 그려지면 WebView 내용이 **내비게이션 바 밑까지**
 *    내려간다. 그런데 `env(safe-area-inset-bottom)` 은 뷰포트 메타에 `viewport-fit=cover` 가
 *    없거나 WebView 가 값을 안 알려주면 **0px** 이라, 종전 `bottom-[calc(0.75rem+env(...))]`
 *    만으로는 12px 밖에 안 띄워졌다.
 *
 * 해법
 *  - 화면 밖 프로브로 `env(safe-area-inset-bottom)` 실제 값을 잰다.
 *    · 값이 있으면(> 1px) 그 값을 그대로 쓴다 — iOS 홈 인디케이터·안드로이드 제스처 바.
 *    · 값이 0이고 **안드로이드 WebView(Pi Browser)** 면 3버튼 내비 높이 48px 을 바닥값으로 준다.
 *      (일반 안드로이드 크롬은 브라우저가 자기 UI 를 따로 그리므로 0 으로 둔다.)
 *  - 결과를 `--pi-nav-inset` 에 넣고, 독·본문 여백이 이 값을 `max(env(...), var(--pi-nav-inset))`
 *    로 함께 읽는다. 그래서 값이 두 번 더해지지 않는다.
 *  - 첫 페인트 전에 정해야 독이 한 번 내려갔다 올라오지 않으므로 <head> 인라인으로 동기 실행한다.
 *    (PiTextScale 과 같은 이유·같은 방식. 일반 브라우저에서 --pi-nav-inset 은 0px 그대로다.)
 *
 * 확인용 표식
 *  - <html data-nav-inset="48"> : 마지막 측정에서 쓴 여백(px)
 *  - window.__piNavInset()      : 수동 재측정
 */
export const SAFE_BOTTOM_SCRIPT = `(function () {
  var NAV_FALLBACK = 48; /* 안드로이드 3버튼 내비게이션 바 높이(48dp) */
  var root = document.documentElement;
  if (!root) return;

  function measureEnv() {
    var el = document.createElement('div');
    el.setAttribute('aria-hidden', 'true');
    el.setAttribute('data-pi-nav-probe', '1');
    el.style.cssText =
      'position:fixed;left:-9999px;bottom:0;width:0;' +
      'height:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none;z-index:-1;';
    (document.body || root).appendChild(el);
    var h = el.getBoundingClientRect().height;
    if (el.parentNode) el.parentNode.removeChild(el);
    return isFinite(h) && h > 0 ? h : 0;
  }

  function sync() {
    var inset = measureEnv();
    if (inset <= 1) {
      var ua = navigator.userAgent || '';
      var android = /Android/i.test(ua);
      var webview = /;\\s*wv\\)/i.test(ua) || /PiBrowser|Pi Browser/i.test(ua) ||
        typeof window.Pi !== 'undefined'; /* Pi Browser 가 주입하는 SDK 도 앱 안 판별에 쓴다 */
      if (android && webview) inset = NAV_FALLBACK;
      else inset = 0;
    }
    root.style.setProperty('--pi-nav-inset', inset.toFixed(1) + 'px');
    root.setAttribute('data-nav-inset', String(Math.round(inset)));
  }

  window.__piNavInset = sync;
  sync();

  var timer = 0;
  function again() {
    clearTimeout(timer);
    timer = setTimeout(sync, 60);
  }
  window.addEventListener('resize', again, { passive: true });
  window.addEventListener('orientationchange', again, { passive: true });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) again();
  });
  document.addEventListener('DOMContentLoaded', sync, { once: true });
  window.addEventListener('load', sync, { once: true });
})();`;
