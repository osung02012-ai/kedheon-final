import { NextRequest, NextResponse } from 'next/server';

/**
 * 앱별 서브도메인 라우팅.
 * Pi 개발자 콘솔은 앱의 Public URL을 오리진(경로 없는 https://호스트)으로만 받는다.
 * 그래서 Civil은 civil.kedheon.com, FactFilter는 factfilter.kedheon.com,
 * Hangang은 hangang.kedheon.com, XAEA12는 xaea12.kedheon.com, Vendor는
 * vendor.kedheon.com 에서 각 앱 화면을 루트(/)로 열어 준다.
 * kedheon.com 본도메인은 그대로 동작한다.
 */
const HOST_PREFIX: Record<string, string> = {
  'civil.kedheon.com': '/civil',
  'factfilter.kedheon.com': '/factfilter',
  'hangang.kedheon.com': '/hangang',
  'xaea12.kedheon.com': '/xaea12',
  'vendor.kedheon.com': '/vendor'
};

/**
 * 어느 호스트에서든 그대로 서빙해야 하는 공통 경로.
 *  - /privacy        : 개인정보 처리방침(6개 앱 공통 · Pi Next/메인넷 리스팅 요건)
 *  - /terms          : 이용약관(6개 앱 공통 · Pi 메인넷 리스팅 terms_of_service_url)
 *  - /api/*          : Pi 결제 승인·완료 서버 라우트
 *  - /_next/*        : 빌드 자산
 *  - /pass           : 통합 패스 허브(서브도메인에서도 같은 화면 — 리라이트하면 /hangang/pass 로 가 404)
 *  - /verify         : /pass 로 301 (예전 링크 호환)
 *  - /validation-key, /robots.txt, /sitemap.xml : 도메인·검색 검증 파일
 * 이 경로들은 서브도메인에서 앱 접두어(/civil 등)를 붙이면 404가 되므로 절대 리라이트하지 않는다.
 */
const COMMON_PREFIXES = ['/_next', '/api', '/privacy', '/terms', '/pass', '/verify', '/about'];
const COMMON_EXACT = new Set([
  '/validation-key.txt',
  '/robots.txt',
  '/sitemap.xml',
  '/favicon.ico',
  '/manifest.webmanifest'
]);

/** public/ 정적 자산(qr-personal.png 등)은 파일 확장자로 구분해 리라이트하지 않는다. */
const STATIC_FILE = /\.[a-z0-9]{2,5}$/i;

/**
 * 월남뽕 단일 주소 (2026-12-19 주군 결정).
 *   월남뽕은 이제 `https://kedheon.com/wolnambbong.html` 하나로만 연다.
 *   옛 XAEA12 단독 주소(xaea12.kedheon.com/wolnambbong.html · /wolnambbong-about.html)로
 *   들어오는 링크·북마크는 쿼리(?room= · ?ref= · ?lang= · ?embed=1 …)까지 그대로 살려
 *   https://kedheon.com/<같은 경로> 로 308 영구 이동한다.
 *   → 두 오리진에 브라우저 저장소(칩 지갑)가 갈라지던 과도기 문제를 끝내고,
 *     '월남뽕 ↔ XAEA12 분리' 원칙에도 맞춘다. XAEA12 허브(xaea12.kedheon.com/)·API 는 그대로 둔다.
 */
const WOLNAMBONG_LEGACY_HOSTS = new Set(['xaea12.kedheon.com']);
const WOLNAMBONG_PATHS = new Set(['/wolnambbong.html', '/wolnambbong-about.html']);
const WOLNAMBONG_CANONICAL_ORIGIN = 'https://kedheon.com';

function legacyWolnambbongRedirect(hosts: string[], pathname: string, search: string): NextResponse | null {
  if (!hosts.some(h => WOLNAMBONG_LEGACY_HOSTS.has(h))) return null;
  if (!WOLNAMBONG_PATHS.has(pathname)) return null;
  const target = new URL(pathname, WOLNAMBONG_CANONICAL_ORIGIN);
  target.search = search;
  return NextResponse.redirect(target, 308);
}

/**
 * 화면 언어를 `?lang=` 으로 바꾸는 앱 — 이 경로·호스트에서만 <html lang> 을 요청 언어로 내려보낸다.
 *
 * 왜: 2026-12-10 감사(H-1)에서 `?lang=en` 공유 링크의 서버 HTML 이 `<html lang="ko">` 이고
 *   본문도 한국어로 내려와, 하이드레이션 전에 한 번 깜빡이고 크롤러·스크린리더가 문서 언어를
 *   `ko` 로 읽는 문제가 확인됐다. 여기서 요청 헤더(x-kd-lang)로 언어를 실어 보내면
 *   루트 레이아웃(app/layout.tsx)이 첫 페인트부터 올바른 lang 을 그린다.
 *
 * 케데헌 대문(kedheon.com)은 한국어 고정 화면이라 여기에 넣지 않는다(엉뚱한 lang 방지).
 *
 * 2026-12-13 브랜드 1단계 — 대문(`/`)과 소개(`/about`)도 언어를 받는다.
 *   대문·소개는 **영어가 기본**이므로, 언어 파라미터가 없어도 `en` 을 실어 보낸다(EN_DEFAULT_PATHS).
 */
const LANG_APPS = ['/about', '/factfilter', '/hangang', '/privacy', '/terms'];
const LANG_HOSTS = new Set(['factfilter.kedheon.com', 'hangang.kedheon.com']);

/** 언어 파라미터가 없으면 영어로 그리는 경로 — 본도메인 대문·소개 페이지. */
const EN_DEFAULT_PATHS = new Set(['/', '/about']);

function requestLang(req: NextRequest, hosts: string[], pathname: string): string | null {
  const raw = (req.nextUrl.searchParams.get('lang') || '').trim().toLowerCase();
  if (!raw) return null;
  const code = raw.split('-')[0];
  if (!/^[a-z]{2}$/.test(code)) return null;
  const isLangApp =
    LANG_HOSTS.has(hosts[0] || '') ||
    pathname === '/' ||
    LANG_APPS.some(p => pathname === p || pathname.startsWith(`${p}/`));
  return isLangApp ? code : null;
}

/**
 * 요청이 실제로 어떤 호스트로 들어왔는지 판별한다.
 *  - 프록시(Vercel·PiNet·Cloudflare 등) 뒤에서는 `x-forwarded-host` 가 진짜 도메인이고
 *    `host` 는 내부 오리진인 경우가 있다. 그래서 x-forwarded-host 를 먼저 본다.
 *  - x-forwarded-host 는 `a.com, b.com` 처럼 쉼표로 여러 개가 올 수 있어 첫 값을 쓴다.
 *  - 포트·공백·대소문자를 정리한다.
 */
function candidateHosts(req: NextRequest): string[] {
  const raw = [req.headers.get('x-forwarded-host'), req.headers.get('host')];
  const hosts: string[] = [];
  for (const value of raw) {
    if (!value) continue;
    for (const part of value.split(',')) {
      const host = part.trim().toLowerCase().split(':')[0];
      if (host && !hosts.includes(host)) hosts.push(host);
    }
  }
  return hosts;
}

export function middleware(req: NextRequest) {
  // 매핑된 앱 서브도메인이 하나도 없으면(= kedheon.com 본도메인, *.pinet.com 프록시 경로,
  // 미리보기 도메인 등) 아무것도 리라이트하지 않고 그대로 서빙한다. 여기서 절대 막지 않는다.
  const hosts = candidateHosts(req);
  const { pathname, search } = req.nextUrl;

  /* 월남뽕 옛 주소(xaea12.kedheon.com/wolnambbong*.html) → kedheon.com 본진으로 308 영구 이동.
     아래 '정적 파일 통과'(STATIC_FILE)보다 먼저 처리해야 한다 — .html 은 확장자만으로 통과되어
     지금까지 그대로 서빙됐기 때문이다. */
  const legacyRedirect = legacyWolnambbongRedirect(hosts, pathname, search);
  if (legacyRedirect) return legacyRedirect;

  const host = hosts.find(h => HOST_PREFIX[h]);

  /* 요청 언어를 헤더로 실어 보낸다 — 루트 <html lang> 이 첫 페인트부터 맞게 그려진다.
     대문(`/`)·소개(`/about`)는 파라미터가 없어도 영어가 기본이다(앱 서브도메인은 해당 없음). */
  const lang = requestLang(req, hosts, pathname) ?? (!host && EN_DEFAULT_PATHS.has(pathname) ? 'en' : null);
  const requestHeaders = new Headers(req.headers);
  if (lang) requestHeaders.set('x-kd-lang', lang);
  else requestHeaders.delete('x-kd-lang');

  if (!host) return NextResponse.next({ request: { headers: requestHeaders } });

  const prefix = HOST_PREFIX[host];

  // 정적 자산, API 라우트, 공통 문서(/privacy·/terms), 이미 앱 경로인 요청, 도메인 검증 파일은 그대로 통과.
  //  - /api/* 는 서브도메인에서도 그대로 살아 있어야 Pi 결제 서버 승인/완료가 동작한다.
  if (
    COMMON_PREFIXES.some(p => pathname === p || pathname.startsWith(`${p}/`)) ||
    pathname.startsWith(prefix) ||
    STATIC_FILE.test(pathname) ||
    COMMON_EXACT.has(pathname)
  ) {
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  const url = req.nextUrl.clone();
  url.pathname = pathname === '/' ? prefix : `${prefix}${pathname}`;
  return NextResponse.rewrite(url, { request: { headers: requestHeaders } });
}

export const config = {
  matcher: ['/((?!_next/static|_next/image).*)']
};
