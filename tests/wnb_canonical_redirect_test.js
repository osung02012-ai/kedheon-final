/*
 * 월남뽕 단일 주소(kedheon.com) 회귀 테스트 — 2026-12-19
 * ------------------------------------------------------------------
 *  주군 결정: 월남뽕 주소를 https://kedheon.com/wolnambbong.html 하나로 통일.
 *  A. middleware.ts — xaea12.kedheon.com 으로 들어오는
 *       /wolnambbong.html · /wolnambbong-about.html 요청을
 *       쿼리(?room= ?ref= ?lang= ?embed=1 …) 그대로 살려 https://kedheon.com/<같은 경로> 로 308.
 *     · kedheon.com 본진의 /wolnambbong.html 은 그대로 통과(리다이렉트 없음)
 *     · xaea12.kedheon.com/ (XAEA12 허브) · /api/* 는 그대로 동작
 *  B. public/wolnambbong.html — href="/xaea12" 잔여 없음, ← 허브 는 본진 /#wolna
 *  C. public/wolnambbong-about.html — xaea12 잔여 없음
 *  D. app/xaea12/page.tsx — 월남뽕 플레이 링크는 https://kedheon.com/wolnambbong.html
 *
 *  실행: node tests/wnb_canonical_redirect_test.js
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const ts = require('typescript');

const ROOT = path.join(__dirname, '..');
const MIDDLEWARE = path.join(ROOT, 'middleware.ts');
const HTML = path.join(ROOT, 'public', 'wolnambbong.html');
const ABOUT = path.join(ROOT, 'public', 'wolnambbong-about.html');
const XAEA12_PAGE = path.join(ROOT, 'app', 'xaea12', 'page.tsx');

let pass = 0, fail = 0;
function ok(cond, label, extra) {
  if (cond) { pass++; console.log('  ✓ ' + label); }
  else { fail++; console.log('  ✗ ' + label + (extra !== undefined ? '  → ' + JSON.stringify(extra) : '')); }
}
function eq(a, b, label) { ok(a === b, label + ' (' + JSON.stringify(a) + ')', a); }

/* ── middleware.ts 를 그대로 메모리로 옮겨 실제로 호출한다 ────────────── */
function loadMiddleware() {
  const src = fs.readFileSync(MIDDLEWARE, 'utf8');
  let js = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
  }).outputText;
  /* 임시 폴더에서도 next/server 를 찾게 경로를 박아 둔다 */
  js = js.replace(/require\((['"])next\/server\1\)/g, `require(${JSON.stringify(require.resolve('next/server'))})`);
  const file = path.join(os.tmpdir(), `wnb-mw-${process.pid}-${Date.now()}.js`);
  fs.writeFileSync(file, js);
  try {
    return require(file).middleware;
  } finally {
    try { fs.unlinkSync(file); } catch (e) {}
  }
}

function run() {
  console.log('[A] middleware — xaea12 → kedheon.com 308 영구 이동');
  const { NextRequest } = require('next/server');
  const middleware = loadMiddleware();

  function call(url, headers) {
    const res = middleware(new NextRequest(url, { headers }));
    return {
      status: res.status,
      location: res.headers.get('location'),
      rewrite: res.headers.get('x-middleware-rewrite'),
      pass: res.headers.get('x-middleware-next')
    };
  }
  const X = { host: 'xaea12.kedheon.com' };

  let r = call('https://xaea12.kedheon.com/wolnambbong.html?room=1234', X);
  eq(r.status, 308, '게임 주소 + ?room= → 308');
  eq(r.location, 'https://kedheon.com/wolnambbong.html?room=1234', '?room= 보존해 kedheon.com 으로');

  r = call('https://xaea12.kedheon.com/wolnambbong-about.html?lang=en', X);
  eq(r.status, 308, '유래 소개 주소 + ?lang=en → 308');
  eq(r.location, 'https://kedheon.com/wolnambbong-about.html?lang=en', '?lang=en 보존해 kedheon.com 으로');

  r = call('https://xaea12.kedheon.com/wolnambbong.html?ref=dev123&room=4821&embed=1', X);
  eq(r.location, 'https://kedheon.com/wolnambbong.html?ref=dev123&room=4821&embed=1', '?ref=·?room=·?embed=1 전부 보존');

  r = call('https://xaea12.kedheon.com/wolnambbong.html', X);
  eq(r.location, 'https://kedheon.com/wolnambbong.html', '쿼리 없으면 그대로 (뒤에 ? 안 붙음)');

  r = call('http://localhost:3000/wolnambbong.html?room=1234', { host: 'localhost:3000', 'x-forwarded-host': 'xaea12.kedheon.com' });
  eq(r.status, 308, 'x-forwarded-host(프록시 뒤)도 xaea12 로 인식');
  eq(r.location, 'https://kedheon.com/wolnambbong.html?room=1234', '프록시 뒤에서도 kedheon.com 으로');

  r = call('https://kedheon.com/wolnambbong.html?room=1234', { host: 'kedheon.com' });
  eq(r.status, 200, 'kedheon.com 본진 /wolnambbong.html 은 리다이렉트 없음');
  eq(r.location, null, '본진은 Location 헤더 없음');
  eq(r.pass, '1', '본진 정적 파일은 그대로 통과');

  r = call('https://xaea12.kedheon.com/', X);
  eq(r.status, 200, 'XAEA12 허브(xaea12.kedheon.com/)는 그대로');
  eq(r.rewrite, 'https://xaea12.kedheon.com/xaea12', 'XAEA12 허브는 /xaea12 로 리라이트 유지');

  r = call('https://xaea12.kedheon.com/api/wolnambbong/board', X);
  eq(r.status, 200, 'xaea12 /api/* 는 그대로');
  eq(r.pass, '1', '/api 는 리다이렉트·리라이트 없음');
  eq(r.location, null, '/api 는 Location 없음');

  console.log('\n[B] public/wolnambbong.html — xaea12 링크 정리');
  const html = fs.readFileSync(HTML, 'utf8');
  ok(!/href=["']\/xaea12["']/.test(html), 'href="/xaea12" 잔여 없음');
  ok(html.includes('class="tbtn back" href="/#wolna"'), '상단 ← 허브 는 본진 /#wolna 로');
  ok(html.includes("'<a class=\"mini\" href=\"/\">' + hx(t('hallPiGuide')) + '</a>'"), '전당 Kedheon 안내 링크는 본진 / 로');

  console.log('\n[C] public/wolnambbong-about.html — xaea12 잔여 없음');
  const about = fs.readFileSync(ABOUT, 'utf8');
  ok(!/xaea12/i.test(about), '유래 소개 페이지에 xaea12 언급 없음');
  ok(about.includes('href="/wolnambbong.html"'), '소개 페이지 ← 월남뽕 링크는 /wolnambbong.html');

  console.log('\n[D] app/xaea12/page.tsx — 월남뽕 플레이 링크');
  const page = fs.readFileSync(XAEA12_PAGE, 'utf8');
  ok(page.includes('href="https://kedheon.com/wolnambbong.html"'), '절대 주소 https://kedheon.com/wolnambbong.html');
  ok(!/href=["']\/wolnambbong\.html["']/.test(page), '상대 경로 /wolnambbong.html 잔여 없음');

  console.log('\n[E] app/HomeApp.tsx — 본진 /#wolna 해시 스크롤');
  const home = fs.readFileSync(path.join(ROOT, 'app', 'HomeApp.tsx'), 'utf8');
  ok(home.includes("window.location.hash") && home.includes('scrollIntoView'), '마운트 뒤 해시 앵커로 직접 스크롤 (본진은 클라이언트 렌더링이라 기본 앵커 스크롤이 안 먹는다)');

  console.log('\n결과: ' + pass + ' 통과 / ' + fail + ' 실패');
  if (fail) process.exit(1);
}

run();
