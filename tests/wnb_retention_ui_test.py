#!/usr/bin/env python3
"""월남뽕 🎁 리텐션(보너스) 실화면 검증 — 익명 안내 · 출석/부활 문구 · 수령 · 중복 클릭 방지.

실제 Chromium 으로 360×640 · 390×844 화면을 그려 확인한다.
서버는 `page.route` 로 대신 답한다(마이그레이션 전에도 화면 규칙을 검증하기 위해).
  · 익명        : 수령 버튼 대신 "Pi 로그인하면 보너스 칩(25,000)과 명예 좌석을 드립니다"
  · 인증·여유   : "오늘의 출석 보너스를 받으세요" + [출석 +15,000]
  · 인증·부족   : "칩이 부족합니다. 오늘의 부활 칩을 받으세요" + [부활 +15,000]
  · 수령 완료   : "내일 다시 오시면 또 드립니다" (버튼 잠금) + 지갑 +15,000
  · 최초 로그인 : 자동 1회 청구 → "Pi 로그인 보너스 +25,000"
  · 레이아웃    : 헤더 버튼·보유 칩 숫자를 가리지 않는다, 가로 넘침 0, 버튼 40px 이상

  python3 tests/wnb_retention_ui_test.py            # 검사 + 스크린샷
  python3 tests/wnb_retention_ui_test.py --no-shot  # 검사만
"""
import datetime
import json
import os
import sys
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
PUBLIC = os.path.join(ROOT, 'public')
SHOT = os.path.join(ROOT, '..', 'downloads', 'wolnambbong_retention_preview')
SIZES = [(360, 640), (390, 844)]
START_CHIPS = 50000
KST_DAY = (datetime.datetime.utcnow() + datetime.timedelta(hours=9)).strftime('%Y-%m-%d')

MEASURE = r"""
() => {
  const R = (sel) => { const el = typeof sel === 'string' ? document.querySelector(sel) : sel;
    if (!el) return null; const r = el.getBoundingClientRect();
    return { t: +r.top.toFixed(1), b: +r.bottom.toFixed(1), l: +r.left.toFixed(1), r: +r.right.toFixed(1),
             w: +r.width.toFixed(1), h: +r.height.toFixed(1) }; };
  const hit = (a, b) => !!a && !!b && !(a.r <= b.l || a.l >= b.r || a.b <= b.t || a.t >= b.b);
  const vis = (sel) => { const el = document.querySelector(sel); if (!el) return false;
    const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
    return cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.01 && r.width > 0 && r.height > 0; };
  const txt = (sel) => { const el = document.querySelector(sel); return el ? el.textContent.trim() : null; };
  const note = document.querySelector('#rnNote');
  const seedVal = document.querySelector('#seedVal');
  const sv = seedVal ? seedVal.getBoundingClientRect() : null;
  const over = sv ? document.elementFromPoint(sv.left + sv.width / 2, sv.top + sv.height / 2) : null;
  const claim = document.getElementById('rnClaim');
  const login = document.getElementById('rnLogin');
  const toast = document.getElementById('toast');
  return {
    vw: innerWidth, vh: innerHeight,
    overflowX: document.documentElement.scrollWidth - innerWidth,
    box: R('#rnBox'), note: R('#rnNote'), noteText: txt('#rnNote'),
    noteClipped: note ? note.scrollWidth > note.clientWidth + 1 : false,
    claim: R('#rnClaim'), claimText: txt('#rnClaim'), claimVisible: vis('#rnClaim'),
    seedClaimVisible: vis('#seedClaim'),
    claimDisabled: !!(claim && claim.disabled),
    login: R('#rnLogin'), loginText: txt('#rnLogin'), loginVisible: vis('#rnLogin'),
    noCash: txt('#rnNoCash'), msg: txt('#rnMsg'), assure: txt('#rnAssure'),
    piuxOn: (() => { const s = document.getElementById('piuxSheet'); return !!(s && s.classList.contains('on')); })(),
    piuxTitle: txt('#piuxTitle'), piuxCopy: txt('#piuxCopy'), piuxStep1: txt('#piuxStep1'),
    piuxStep2: txt('#piuxStep2'), piuxLink: txt('#piuxLink'), piuxGoVisible: vis('#piuxGo'),
    piuxAssure: txt('#piuxAssure'), piuxGuideVisible: vis('#piuxGuide'),
    seedRow: R('#seedRow'), seedVal: txt('#seedVal'),
    seedValHit: over ? (over.id || over.tagName) : '',
    tools: R('.tools'), header: R('header.top'), prac: R('#pracRow'),
    startBtn: R('#startBtn'), hero: R('#heroTitle'),
    toastVisible: vis('#toast'), toast: R('#toast'),
    toastText: toast ? toast.textContent.trim() : '',
    boxOverTools: hit(R('#rnBox'), R('.tools')),
    boxOverSeed: hit(R('#rnBox'), R('#seedRow')),
    boxOverStart: hit(R('#rnBox'), R('#startBtn')),
    toastOverTools: vis('#toast') ? hit(R('#toast'), R('.tools')) : false,
    toastOverBox: vis('#toast') ? hit(R('#toast'), R('#rnBox')) : false,
    toastOverSeedVal: (vis('#toast') && sv) ? hit(R('#toast'), sv) : false,
    toastPE: toast ? getComputedStyle(toast).pointerEvents : '',
    toolsHit: (() => { const t = document.querySelector('.tools'); if (!t) return '';
      const r = t.getBoundingClientRect(); const el = document.elementFromPoint(r.left + 8, r.top + r.height / 2);
      return el ? (el.id || el.tagName) : ''; })(),
    toastOverSeed: vis('#toast') ? hit(R('#toast'), R('#seedRow')) : false,
    chips: (() => { try { return JSON.parse(localStorage.getItem('wnb.bank_v1') || '{}').chips; } catch (e) { return null; } })(),
    lang: document.documentElement.lang
  };
}
"""

# 클릭 직후 버튼이 잠기는지 보려고, 지급 POST 만 0.5초 늦춰 보낸다(테스트 전용)
SLOW_FETCH = r"""
() => {
  if (window.__rnFetchWrapped) return;
  window.__rnFetchWrapped = true;
  const orig = window.fetch;
  window.fetch = function (url, opts) {
    if (String(url).indexOf('/api/wolnambbong/seed') >= 0 && opts && opts.method === 'POST') {
      window.__rnPostCount = (window.__rnPostCount || 0) + 1;
      return new Promise(function (resolve) {
        setTimeout(function () { resolve(orig(url, opts)); }, 500);
      });
    }
    return orig(url, opts);
  };
}
"""


class QuietHandler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=PUBLIC, **kw)

    def log_message(self, *a):
        pass


def serve():
    httpd = ThreadingHTTPServer(('127.0.0.1', 0), QuietHandler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, httpd.server_address[1]


def main():
    shot = '--no-shot' not in sys.argv
    if shot:
        os.makedirs(SHOT, exist_ok=True)
    passed = failed = 0

    def ok(cond, label, extra=None):
        nonlocal passed, failed
        if cond:
            passed += 1
            print('  ✓ ' + label)
        else:
            failed += 1
            print('  ✗ ' + label + ('' if extra is None else '  → ' + str(extra)))

    httpd, port = serve()
    base = f'http://127.0.0.1:{port}'

    # 서버 대역 상태 — 시나리오마다 바꾼다
    S = {
        'verified': False,
        'pi': '',
        'loginClaimed': True,
        'dailyClaimed': False,
        'bonusTotal': 0,
        'grant': 'granted',
        'posts': []
    }

    def api(route):
        req = route.request
        url = req.url
        if '/api/wolnambbong/seed' in url:
            if req.method == 'POST':
                body = {}
                try:
                    body = json.loads(req.post_data or '{}')
                except Exception:
                    body = {}
                S['posts'].append(body)
                kind = body.get('kind') or 'daily'
                amount = 25000 if kind == 'login' else 15000
                granted = S['grant'] == 'granted'
                if granted:
                    S['bonusTotal'] += amount
                    if kind == 'login':
                        S['loginClaimed'] = True
                    else:
                        S['dailyClaimed'] = True
                payload = {
                    'ok': True, 'available': True, 'piRequired': not S['verified'],
                    'pi': S['pi'], 'piVerified': S['verified'],
                    'copy': 'claimed' if S['dailyClaimed'] else 'attendance',
                    'amounts': {'login': 25000, 'daily': 15000},
                    'login': {'claimed': S['loginClaimed'], 'claimedAt': None, 'amount': 25000},
                    'daily': {'claimed': S['dailyClaimed'], 'day': KST_DAY, 'amount': 15000,
                              'claimedAt': None},
                    'bonusTotal': S['bonusTotal'],
                    'day': '2026-12-12',
                    'grant': {'kind': kind, 'granted': granted,
                              'reason': 'granted' if granted else 'already_claimed',
                              'amount': amount if granted else 0,
                              'balanceBefore': S['bonusTotal'] - (amount if granted else 0),
                              'balanceAfter': S['bonusTotal'],
                              'at': '2026-12-12T03:00:00Z'}
                }
                route.fulfill(status=200, content_type='application/json', body=json.dumps(payload))
                return
            chips = 50000
            try:
                chips = int(route.request.url.split('chips=')[1].split('&')[0])
            except Exception:
                pass
            payload = {
                'ok': True, 'available': True, 'piRequired': not S['verified'],
                'pi': S['pi'], 'piVerified': S['verified'],
                'copy': 'login' if not S['verified'] else ('claimed' if S['dailyClaimed'] else ('attendance' if chips >= 1000 else 'revive')),
                'amounts': {'login': 25000, 'daily': 15000},
                'login': {'claimed': S['loginClaimed'], 'claimedAt': None, 'amount': 25000},
                'daily': {'claimed': S['dailyClaimed'], 'day': KST_DAY, 'amount': 15000,
                          'claimedAt': None},
                'bonusTotal': S['bonusTotal'],
                'day': KST_DAY
            }
            route.fulfill(status=200, content_type='application/json', body=json.dumps(payload))
            return
        if '/api/wolnambbong/board' in url:
            route.fulfill(status=200, content_type='application/json', body=json.dumps({
                'ok': True, 'available': True, 'seats': [], 'top': [], 'players': 0, 'pioneers': 0,
                'me': {'nickname': 'Player', 'pi': S['pi'] or None, 'piVerified': S['verified'],
                       'wins': 0, 'plays': 0, 'invites': 0, 'seats': {}}
            }))
            return
        route.fulfill(status=200, content_type='application/json', body='{"ok":true}')

    with sync_playwright() as p:
        browser = p.chromium.launch()
        for (w, h) in SIZES:
            print(f'\n[RN {w}x{h}] 보너스 줄 — 익명 / 출석 / 부활 / 수령 완료')

            def new_page(chips=START_CHIPS, seed_day=''):
                S['posts'].clear()
                S['verified'] = False
                S['pi'] = ''
                S['dailyClaimed'] = False
                S['loginClaimed'] = True
                S['bonusTotal'] = 0
                S['grant'] = 'granted'
                ctx = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2,
                                          is_mobile=True, has_touch=True,
                                          user_agent='Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 '
                                                     '(KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36')
                page = ctx.new_page()
                page.route('**/api/**', api)
                page.goto(base + '/wolnambbong.html', wait_until='load')
                page.evaluate(
                    "([chips, day]) => { try { localStorage.clear();"
                    " localStorage.setItem('wnb.bank_v1', JSON.stringify({chips: chips, seedDay: day, grade: 0, init: true}));"
                    " } catch (e) {} }",
                    [chips, seed_day])
                page.reload(wait_until='load')
                page.wait_for_timeout(700)     # 시드 상태 GET + 렌더
                # 2026-12-19: 세부 설정(모드·앤티·보너스 줄)은 접이식(#setupMore) 안에 있다 — 펼쳐 놓고 잰다
                if not page.evaluate("() => document.querySelector('#setupMore').open"):
                    page.click('#setupMoreSum')
                    page.wait_for_timeout(250)
                return ctx, page

            def ensure_details(pg):
                # reload 뒤에는 접이식(#setupMore)이 닫혀 있다 — 보너스 줄을 재기 전에 펼친다
                if not pg.evaluate("() => document.querySelector('#setupMore').open"):
                    pg.click('#setupMoreSum')
                    pg.wait_for_timeout(250)

            # ── ① 익명 — 수령 버튼 대신 로그인 안내 ──────────────────────────
            ctx, page = new_page()
            m = page.evaluate(MEASURE)
            ok(m['noteText'] == 'Pi 로그인하면 최초 1회 보너스 칩(25,000)과 명예 좌석을 드립니다',
               '익명 안내 문구가 그대로 보인다', m['noteText'])
            ok(m['claimVisible'] is False, '익명에게는 수령 버튼이 보이지 않는다', m['claimVisible'])
            ok(m['seedClaimVisible'] is False, '익명·실전에서는 옛 시드 버튼도 숨긴다', m['seedClaimVisible'])
            ok(m['loginVisible'] and m['loginText'] == 'π 로그인', 'π 로그인 버튼이 보인다', m['loginText'])
            ok(m['noCash'] == '칩은 현금화·양도할 수 없습니다', '비환금성 안내 유지', m['noCash'])
            ok(m['assure'] == '닉네임 연동·보너스 지급용 · 비밀번호·비밀구절(24단어) 미요구',
               '안심 문구(C) — rnBox 에 "닉네임 연동·보너스 지급용 · 비밀번호·비밀구절(24단어) 미요구"', m['assure'])
            ok(m['overflowX'] <= 0, '가로 넘침 0px', m['overflowX'])
            ok(not m['boxOverTools'], '보너스 줄이 헤더 버튼 행을 덮지 않는다', [m['box'], m['tools']])
            ok(not m['boxOverSeed'], '보너스 줄이 보유 칩 줄을 덮지 않는다', [m['box'], m['seedRow']])
            ok(m['seedValHit'] in ('seedVal', 'B', 'I', ''), '보유 칩 숫자가 가려지지 않는다', m['seedValHit'])
            ok(m['login'] is not None and m['login']['h'] >= 36, '로그인 버튼 높이 36px 이상',
               m['login'] and m['login']['h'])
            ok(not m['noteClipped'], '안내 문구가 잘리지 않는다(줄바꿈)', [m['note'], m['noteClipped']])
            if shot:
                page.evaluate("() => document.getElementById('rnBox').scrollIntoView({block:'center'})")
                page.wait_for_timeout(200)
                page.screenshot(path=os.path.join(SHOT, f'anon_{w}x{h}.png'))
            page.click('#rnLogin')
            page.wait_for_timeout(400)
            ok(len([b for b in S['posts'] if b.get('kind') in (None, '', 'daily')]) == 0,
               '익명이 로그인 안내를 눌러도 지급 요청이 가지 않는다', S['posts'])
            # 2026-12-19 B — 일반 브라우저에서는 Pi Browser 이동 가이드 모달을 연다
            m = page.evaluate(MEASURE)
            ok(m['piuxOn'] is True, '일반 브라우저에서는 Pi Browser 이동 가이드 모달이 열린다')
            ok(m['piuxTitle'] == 'Pi Browser에서 열어야 π 인증이 됩니다', '모달 제목 = Pi Browser 안내', m['piuxTitle'])
            ok(m['piuxCopy'] == '링크 복사하기', '[링크 복사하기] 버튼', m['piuxCopy'])
            ok(m['piuxStep1'] == '위 링크 복사' and m['piuxStep2'] == 'Pi Browser 앱 상단 주소창에 붙여넣기',
               '2단계 이동 가이드', [m['piuxStep1'], m['piuxStep2']])
            ok((m['piuxLink'] or '').endswith('/wolnambbong.html'), '복사 대상 링크 표시', m['piuxLink'])
            ok(m['piuxGuideVisible'] is True and m['piuxGoVisible'] is False,
               '일반 브라우저: 가이드 블록 표시 · 인증 CTA 숨김', [m['piuxGuideVisible'], m['piuxGoVisible']])
            ok(m['piuxAssure'] == '닉네임 연동·보너스 지급용 · 비밀번호·비밀구절(24단어) 미요구', '모달 안심 문구', m['piuxAssure'])
            if shot:
                page.wait_for_timeout(150)
                page.screenshot(path=os.path.join(SHOT, f'anon_login_sheet_{w}x{h}.png'))
            ctx.close()

            # ── ② 인증·여유 — 출석 보너스 → 수령 → 내일 다시 ────────────────
            ctx, page = new_page()
            S['verified'] = True
            S['pi'] = 'ohsangjo'
            page.evaluate(SLOW_FETCH)
            page.reload(wait_until='load')
            page.wait_for_timeout(700)
            ensure_details(page)
            m = page.evaluate(MEASURE)
            ok(m['noteText'] == '오늘의 출석 보너스를 받으세요', '출석 보너스 문구', m['noteText'])
            ok(m['claimVisible'] and '출석 +15,000' in (m['claimText'] or ''), '버튼 라벨 = 출석 +15,000',
               m['claimText'])
            ok(m['claimDisabled'] is False, '수령 전 버튼은 눌린다')
            ok(m['loginVisible'] is False, '인증 유저에게는 로그인 버튼이 없다')
            ok(m['claim'] is not None and m['claim']['h'] >= 36, '수령 버튼 높이 36px 이상',
               m['claim'] and m['claim']['h'])
            ok(not m['boxOverTools'] and not m['boxOverSeed'], '보너스 줄이 헤더·보유 칩을 덮지 않는다')
            if shot:
                page.evaluate("() => document.getElementById('rnBox').scrollIntoView({block:'center'})")
                page.wait_for_timeout(200)
                page.screenshot(path=os.path.join(SHOT, f'attendance_{w}x{h}.png'))

            page.click('#rnClaim')
            page.wait_for_timeout(120)
            mid = page.evaluate("() => { const b = document.getElementById('rnClaim'); return { disabled: !!b.disabled, label: b.textContent }; }")
            ok(mid['disabled'] is True, '요청 중 버튼이 잠긴다(중복 클릭 방지)', mid)
            page.wait_for_timeout(1200)
            m2 = page.evaluate(MEASURE)
            ok(m2['chips'] == START_CHIPS + 15000, '지갑에 +15,000 반영', m2['chips'])
            ok(m2['noteText'] == '내일 다시 오시면 또 드립니다', '수령 뒤 문구 = 내일 다시', m2['noteText'])
            ok(m2['claimDisabled'] is True, '수령 뒤 버튼 잠금')
            ok(m2['claimText'] == '오늘 완료', '버튼 라벨 = 오늘 완료', m2['claimText'])
            ok('+15,000' in (m2['msg'] or ''), '보너스 줄에 지급액을 알린다', m2['msg'])
            ok(m2['toastVisible'] is False, '보너스 결과는 상단 토스트를 띄우지 않는다(헤더·숫자 보존)', m2['toastText'])
            ok(not m2['boxOverTools'] and not m2['boxOverSeed'], '수령 뒤에도 헤더·보유 칩을 덮지 않는다')
            if shot:
                page.evaluate("() => document.getElementById('rnBox').scrollIntoView({block:'center'})")
                page.wait_for_timeout(200)
                page.screenshot(path=os.path.join(SHOT, f'claimed_{w}x{h}.png'))
            ok(len([b for b in S['posts'] if b.get('kind') == 'daily']) == 1, '지급 요청은 1회만',
               [b.get('kind') for b in S['posts']])
            body = [b for b in S['posts'] if b.get('kind') == 'daily'][0]
            ok(bool(body.get('device')), '기기ID 를 함께 보낸다', body.get('device'))
            ok(body.get('ante') == 1000, '문구용 앤티를 보낸다', body.get('ante'))
            ctx.close()

            # ── ③ 인증·부족 — 부활 칩 문구 ──────────────────────────────────
            ctx, page = new_page(chips=500)
            S['verified'] = True
            S['pi'] = 'ohsangjo'
            page.reload(wait_until='load')
            page.wait_for_timeout(700)
            ensure_details(page)
            m = page.evaluate(MEASURE)
            ok(m['noteText'] == '칩이 부족합니다. 오늘의 부활 칩을 받으세요', '부활 칩 문구', m['noteText'])
            ok('부활 +15,000' in (m['claimText'] or ''), '버튼 라벨 = 부활 +15,000', m['claimText'])
            ok(m['seedVal'] == '500', '보유 칩 숫자는 그대로 보인다', m['seedVal'])
            ok(not m['boxOverSeed'], '부활 문구가 보유 칩 줄을 덮지 않는다')
            ok(m['overflowX'] <= 0, '가로 넘침 0px', m['overflowX'])
            if shot:
                page.evaluate("() => document.getElementById('rnBox').scrollIntoView({block:'center'})")
                page.wait_for_timeout(200)
                page.screenshot(path=os.path.join(SHOT, f'revive_{w}x{h}.png'))
            ctx.close()

            # ── ④ 최초 π 로그인 — 자동 1회 청구 ─────────────────────────────
            if (w, h) == (390, 844):
                ctx, page = new_page()
                S['verified'] = True
                S['pi'] = 'ohsangjo'
                S['loginClaimed'] = False
                page.reload(wait_until='load')
                page.wait_for_timeout(1400)
                ensure_details(page)
                kinds = [b.get('kind') for b in S['posts']]
                ok('login' in kinds, '최초 로그인 보너스를 자동으로 1회 청구', kinds)
                m = page.evaluate(MEASURE)
                ok(m['chips'] == START_CHIPS + 25000, '지갑에 +25,000 반영', m['chips'])
                ok('25,000' in (m['msg'] or ''), '보너스 줄에 로그인 보너스 금액', m['msg'])
                ok(m['toastVisible'] is False, '로그인 보너스도 토스트를 띄우지 않는다', m['toastText'])
                if shot:
                    page.screenshot(path=os.path.join(SHOT, f'login_bonus_{w}x{h}.png'))
                ctx.close()

            # ── ⑥ 지급 예정(pending) 복구 — 화면이 닫혀도 한 번만 반영 ──────
            if (w, h) == (390, 844):
                ctx, page = new_page()
                S['verified'] = True
                S['pi'] = 'ohsangjo'
                S['dailyClaimed'] = True          # 서버는 이미 오늘 지급됨
                page.evaluate("""() => {
                  const day = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
                  localStorage.setItem('wnb.rn.v1', JSON.stringify({
                    applied: 0, pending: { kind: 'daily', day: day, amount: 15000, at: Date.now() }
                  }));
                }""")
                page.reload(wait_until='load')
                page.wait_for_timeout(800)
                ensure_details(page)
                m = page.evaluate(MEASURE)
                ok(m['chips'] == START_CHIPS + 15000, '닫힌 화면의 지급을 다음 접속에 반영(중복 없음)', m['chips'])
                page.reload(wait_until='load')
                page.wait_for_timeout(800)
                ensure_details(page)
                m2 = page.evaluate(MEASURE)
                ok(m2['chips'] == START_CHIPS + 15000, '두 번 접속해도 한 번만 더한다', m2['chips'])
                ctx.close()

            # ── ⑤ 영문 화면 ────────────────────────────────────────────────
            if (w, h) == (360, 640):
                ctx, page = new_page()
                page.click('#langBtn')
                page.wait_for_timeout(400)
                m = page.evaluate(MEASURE)
                ok(m['noteText'] == 'Sign in with Pi for a one-time bonus of 25,000 chips and an honor seat',
                   '영문 익명 안내', m['noteText'])
                ok(m['noCash'] == 'Chips cannot be cashed out or transferred',
                   '영문 비환금성 안내', m['noCash'])
                ok(m['assure'] == 'Username & bonus chips only — never asks for password or passphrase',
                   '영문 안심 문구(C)', m['assure'])
                if shot:
                    page.evaluate("() => document.getElementById('rnBox').scrollIntoView({block:'center'})")
                    page.wait_for_timeout(200)
                    page.screenshot(path=os.path.join(SHOT, f'anon_en_{w}x{h}.png'))
                ctx.close()


        # ── 전체 화면 미리보기 — 세로가 긴 뷰포트에서 설정 화면 전체를 한 장에 ──
        if shot:
            for (w, h) in SIZES:
                S['verified'] = True
                S['pi'] = 'ohsangjo'
                S['dailyClaimed'] = False
                ctx = browser.new_context(viewport={'width': w, 'height': 1200}, device_scale_factor=2,
                                          is_mobile=True, has_touch=True)
                page = ctx.new_page()
                page.route('**/api/**', api)
                page.goto(base + '/wolnambbong.html', wait_until='load')
                page.evaluate("() => { try { localStorage.clear();"
                              " localStorage.setItem('wnb.bank_v1', JSON.stringify({chips: 50000, seedDay: '', grade: 0, init: true}));"
                              " } catch (e) {} }")
                page.reload(wait_until='load')
                page.wait_for_timeout(700)
                if not page.evaluate("() => document.querySelector('#setupMore').open"):
                    page.click('#setupMoreSum')
                    page.wait_for_timeout(250)
                page.screenshot(path=os.path.join(SHOT, f'tall_{w}x1200.png'))
                ctx.close()

        browser.close()
    httpd.shutdown()

    print(f'\n결과: {passed} 통과 / {failed} 실패')
    if shot:
        print('스크린샷: ' + os.path.abspath(SHOT))
    return 0 if failed == 0 else 1


if __name__ == '__main__':
    sys.exit(main())
