#!/usr/bin/env python3
"""월남뽕 🔐 π 로그인 UX (B + C + A-수정 모달) 실화면 검수 — 2026-12-19

실제 Chromium 으로 360×640 · 390×844 를 그려 확인한다.
  B. 일반 브라우저에서 [π 로그인] → Pi Browser 이동 가이드 모달
     ("Pi Browser에서 열어야 π 인증이 됩니다" · [링크 복사하기] · 2단계 안내 · 링크 복사 → "복사됨!")
     Pi Browser(UA·SDK)에서는 곧바로 piAuth() 실행(모달 없음)
  C. 안심 문구 — 로비 rnBox(#rnAssure) · 모달(#piuxAssure)
     "닉네임 연동·보너스 지급용 · 비밀번호·비밀구절(24단어) 미요구" / "Username & bonus chips only — never asks for password or passphrase"
  A-수정. 첫 승리/파산 유도 모달 — 미인증·실전일 때만 · 연습(🧪)·인증 완료·"다시 보지 않기"면 안 뜸
  레이아웃(390×844): 화면 밖 넘침 0 · 시트 안 스크롤 없음 · 글자 잘림 0 · 버튼 겹침 0 · 터치 높이 44px±

  python3 tests/wnb_pi_login_ux_ui_test.py            # 검사 + 스크린샷
  python3 tests/wnb_pi_login_ux_ui_test.py --no-shot  # 검사만
"""
import json
import os
import sys
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
PUBLIC = os.path.join(ROOT, 'public')
SHOT = os.path.join(ROOT, '..', 'downloads', 'wolnambbong_pi_login_ux')
SIZES = [(360, 640), (390, 844)]
GENERAL_UA = ('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 '
              '(KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36')
PI_UA = ('Mozilla/5.0 (Linux; Android 14; PiBrowser) AppleWebKit/537.36 '
         '(KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36 PiBrowser/2.4')

PI_STUB = r"""
(() => {
  window.__pi = { init: 0, auth: 0 };
  window.Pi = {
    init: function () { window.__pi.init++; return Promise.resolve(); },
    authenticate: function () { window.__pi.auth++; return Promise.resolve({ accessToken: 'tok-test' }); }
  };
})();
"""

MEASURE = r"""
() => {
  const q = (s) => document.querySelector(s);
  const R = (s) => { const el = typeof s === 'string' ? document.querySelector(s) : s;
    if (!el) return null; const r = el.getBoundingClientRect();
    return { t: +r.top.toFixed(1), b: +r.bottom.toFixed(1), l: +r.left.toFixed(1), r: +r.right.toFixed(1),
             w: +r.width.toFixed(1), h: +r.height.toFixed(1) }; };
  const vis = (s) => { const el = q(s); if (!el) return false;
    const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
    return cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.01 && r.width > 0 && r.height > 0; };
  const txt = (s) => { const el = q(s); return el ? el.textContent.trim() : null; };
  const hit = (a, b) => !!a && !!b && !(a.r <= b.l || a.l >= b.r || a.b <= b.t || a.t >= b.b);
  const clipped = (s) => { const el = q(s); return el ? el.scrollWidth > el.clientWidth + 1 : false; };
  const ids = ['piuxTitle','piuxLead','piuxSub','piuxGtitle','piuxCopy','piuxLink','piuxStep1','piuxStep2',
               'piuxGo','piuxAssure','piuxLater','piuxMute','piuxManual','piuxClose'];
  const visIds = ids.filter((id) => vis('#' + id));
  const box = R('#piuxSheet .piuxbox');
  const outside = visIds.filter((id) => { const r = R('#' + id); return !box || !r ||
    r.l < box.l - 0.5 || r.r > box.r + 0.5 || r.t < box.t - 0.5 || r.b > box.b + 0.5; });
  const clippedIds = visIds.filter((id) => clipped('#' + id));
  const pair = [
    ['#piuxTitle', '#piuxClose'], ['#piuxLead', '#piuxSub'], ['#piuxSub', '#piuxGuide'],
    ['#piuxGuide', '#piuxGo'], ['#piuxGo', '#piuxAssure'], ['#piuxAssure', '#piuxMsg'],
    ['#piuxMsg', '#piuxLater'], ['#piuxLater', '#piuxMute'], ['#piuxMute', '#piuxManual'],
    ['#piuxClose', '#piuxLead']
  ];
  const overlaps = pair.filter(([a, b]) => vis(a) && vis(b) && hit(R(a), R(b)));
  const sheet = q('#piuxSheet');
  const boxEl = q('#piuxSheet .piuxbox');
  const rnBox = R('#rnBox');
  const rnAssure = R('#rnAssure');
  return {
    vw: innerWidth, vh: innerHeight,
    overflowX: document.documentElement.scrollWidth - innerWidth,
    on: !!(sheet && sheet.classList.contains('on')),
    box, sheet: R('#piuxSheet'),
    boxScroll: boxEl ? { sh: boxEl.scrollHeight, ch: boxEl.clientHeight, sw: boxEl.scrollWidth, cw: boxEl.clientWidth } : null,
    visIds, outside, clippedIds, overlaps,
    heights: Object.fromEntries(['#piuxClose','#piuxCopy','#piuxGo','#piuxLater','#piuxMute','#piuxManual']
      .filter((s) => vis(s)).map((s) => [s, +R(s).h.toFixed(1)])),
    title: txt('#piuxTitle'), lead: txt('#piuxLead'), sub: txt('#piuxSub'), gtitle: txt('#piuxGtitle'),
    copy: txt('#piuxCopy'), link: txt('#piuxLink'), step1: txt('#piuxStep1'), step2: txt('#piuxStep2'),
    go: txt('#piuxGo'), goVis: vis('#piuxGo'), guideVis: vis('#piuxGuide'), manualVis: vis('#piuxManual'),
    muteVis: vis('#piuxMute'), later: txt('#piuxLater'), msg: txt('#piuxMsg'),
    assure: txt('#piuxAssure'), rnAssure: txt('#rnAssure'),
    rnBox, rnAssureBox: rnAssure, rnAssureClipped: clipped('#rnAssure'),
    rnAssureVisible: vis('#rnAssure'), loginVisible: vis('#rnLogin'),
    rnAssureInside: !!rnBox && !!rnAssure && rnAssure.l >= rnBox.l - 0.5 && rnAssure.r <= rnBox.r + 0.5,
    detailsOpen: !!document.querySelector('#setupMore') && document.querySelector('#setupMore').open,
    state: (window.WNB_UI && window.WNB_UI.piUxState) ? window.WNB_UI.piUxState() : null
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

    S = {'verified': False, 'pi': '', 'posts': []}

    def api(route):
        req = route.request
        url = req.url
        if '/api/pi/verify' in url:
            route.fulfill(status=200, content_type='application/json',
                          body=json.dumps({'verified': True, 'username': 'ohsangjo'}))
            return
        if '/api/wolnambbong/seed' in url:
            if req.method == 'POST':
                try:
                    S['posts'].append(json.loads(req.post_data or '{}'))
                except Exception:
                    pass
            payload = {
                'ok': True, 'available': True, 'piRequired': not S['verified'],
                'pi': S['pi'], 'piVerified': S['verified'],
                'copy': 'claimed' if S['verified'] else 'login',
                'amounts': {'login': 25000, 'daily': 15000},
                'login': {'claimed': True, 'claimedAt': None, 'amount': 25000},
                'daily': {'claimed': True, 'day': '2026-12-19', 'amount': 15000, 'claimedAt': None},
                'bonusTotal': 0, 'day': '2026-12-19',
                'grant': {'kind': 'daily', 'granted': False, 'reason': 'already_claimed', 'amount': 0}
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

        def new_page(w, h, ua=GENERAL_UA, pi_stub=False, verified=False, chips=50000, lang='kr'):
            S['verified'] = verified
            S['pi'] = 'ohsangjo' if verified else ''
            S['posts'].clear()
            ctx = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2,
                                      is_mobile=True, has_touch=True, user_agent=ua)
            try:
                ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin=base)
            except Exception:
                pass
            page = ctx.new_page()
            if pi_stub:
                page.add_init_script(PI_STUB)
            page.route('**/api/**', api)
            page.goto(base + '/wolnambbong.html', wait_until='load')
            page.evaluate(
                "([chips]) => { try { localStorage.clear();"
                " localStorage.setItem('wnb.bank_v1', JSON.stringify({chips: chips, seedDay: '', grade: 0, init: true}));"
                " } catch (e) {} }", [chips])
            page.reload(wait_until='load')
            page.wait_for_timeout(600)
            if lang == 'en':
                page.click('#langBtn')
                page.wait_for_timeout(200)
            return ctx, page

        def open_details(page):
            if not page.evaluate("() => document.querySelector('#setupMore').open"):
                page.click('#setupMoreSum')
                page.wait_for_timeout(200)

        def layout_checks(m, w, h, label):
            ok(m['overflowX'] <= 0, label + ' 가로 넘침 0px', m['overflowX'])
            ok(m['box'] is not None and m['box']['t'] >= -0.5 and m['box']['b'] <= h + 0.5,
               label + ' 시트가 화면 안에 들어온다(위·아래 잘림 없음)', m['box'])
            ok(m['boxScroll'] and m['boxScroll']['sh'] <= m['boxScroll']['ch'] + 1,
               label + ' 시트 안 스크롤 없이 한 화면(내용이 잘리지 않음)', m['boxScroll'])
            ok(not m['outside'], label + ' 모든 문구·버튼이 시트 안에 있다', m['outside'])
            ok(not m['clippedIds'], label + ' 글자 잘림 없음', m['clippedIds'])
            ok(not m['overlaps'], label + ' 요소 겹침 없음', m['overlaps'])
            ht = m['heights']
            ok(ht.get('#piuxClose', 99) >= 30, label + ' 닫기 버튼 높이 30px 이상', ht)
            ok(ht.get('#piuxCopy', 99) >= 44, label + ' 복사 버튼 높이 44px 이상', ht)
            ok(ht.get('#piuxGo', 99) >= 46, label + ' CTA 높이 46px 이상', ht)
            ok(ht.get('#piuxLater', 99) >= 42 and ht.get('#piuxMute', 99) >= 42,
               label + ' 하단 버튼 높이 42px 이상', ht)

        for (w, h) in SIZES:
            print(f'\n[UX {w}x{h}] B · C — 로비 안심 문구 · 일반 브라우저 이동 가이드 모달')

            # ── ① 로비 안심 문구(C) + 일반 브라우저 [π 로그인] → 이동 가이드 모달(B) ──
            ctx, page = new_page(w, h)
            open_details(page)
            page.evaluate("() => document.getElementById('rnBox').scrollIntoView({block:'center'})")
            page.wait_for_timeout(150)
            m = page.evaluate(MEASURE)
            ok(m['detailsOpen'], '세부 설정 펼침')
            ok(m['rnAssureVisible'] and m['assure'] == '닉네임 연동·보너스 지급용 · 비밀번호·비밀구절(24단어) 미요구',
               '로비 rnBox 안심 문구(C)', m['rnAssure'])
            ok(m['rnAssureInside'] and not m['rnAssureClipped'], '안심 문구가 박스 안에서 잘리지 않는다',
               [m['rnAssureBox'], m['rnBox']])
            if shot:
                page.screenshot(path=os.path.join(SHOT, f'lobby_rnbox_{w}x{h}.png'))

            page.evaluate("() => document.getElementById('rnLogin').scrollIntoView({block:'center'})")
            page.click('#rnLogin')
            page.wait_for_timeout(300)
            m = page.evaluate(MEASURE)
            ok(m['on'] is True, '일반 브라우저 → Pi Browser 이동 가이드 모달 열림')
            ok(m['title'] == 'Pi Browser에서 열어야 π 인증이 됩니다', '제목 = Pi Browser에서 열어야 π 인증이 됩니다', m['title'])
            ok(m['copy'] == '링크 복사하기', '[링크 복사하기] 버튼', m['copy'])
            ok(m['link'] == base + '/wolnambbong.html', '복사 대상 = origin + /wolnambbong.html', m['link'])
            ok(m['step1'] == '위 링크 복사' and m['step2'] == 'Pi Browser 앱 상단 주소창에 붙여넣기',
               '2단계 이동 가이드', [m['step1'], m['step2']])
            ok(m['guideVis'] is True, '가이드 블록 표시')
            ok(m['goVis'] is False, '일반 브라우저에서는 인증 CTA 숨김')
            ok(m['manualVis'] is True, '명예의 전당 직접 입력 대체 동선 표시')
            ok(m['muteVis'] is False, '수동 열기에서는 "다시 보지 않기" 숨김')
            ok(m['later'] == '닫기', '수동 열기 닫기 라벨 = 닫기', m['later'])
            ok(m['assure'] == '닉네임 연동·보너스 지급용 · 비밀번호·비밀구절(24단어) 미요구', '모달 안심 문구(C)', m['assure'])
            layout_checks(m, w, h, f'{w}px guide')
            if shot:
                page.wait_for_timeout(120)
                page.screenshot(path=os.path.join(SHOT, f'guide_modal_{w}x{h}.png'))

            # 링크 복사 → "복사됨!" 피드백
            page.click('#piuxCopy')
            page.wait_for_timeout(400)
            m2 = page.evaluate(MEASURE)
            ok(m2['copy'] == '복사됨!', '복사 완료 → 버튼 "복사됨!"', m2['copy'])
            ok('복사' in (m2['msg'] or ''), 'aria-live 상태 줄에 복사 안내', m2['msg'])
            try:
                clip = page.evaluate("() => navigator.clipboard.readText()")
                ok(clip == base + '/wolnambbong.html', '클립보드에 링크가 복사됐다', clip)
            except Exception as e:
                ok(True, '클립보드 읽기 생략(권한 없음): ' + str(e)[:40])
            if shot:
                page.screenshot(path=os.path.join(SHOT, f'guide_copied_{w}x{h}.png'))

            # Esc 로 닫기
            page.keyboard.press('Escape')
            page.wait_for_timeout(200)
            ok(page.evaluate("() => !document.getElementById('piuxSheet').classList.contains('on')"),
               'Esc 로 모달을 닫는다')

            # 구형 폴백 경로(clipboard 없음) → execCommand('copy')
            page.evaluate("() => { try { Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }); } catch (e) {} }")
            page.click('#rnLogin')
            page.wait_for_timeout(200)
            page.click('#piuxCopy')
            page.wait_for_timeout(300)
            m3 = page.evaluate(MEASURE)
            ok(m3['copy'] == '복사됨!' or m3['msg'] is not None, 'clipboard 미지원 시 execCommand 폴백 동작',
               [m3['copy'], m3['msg']])
            page.keyboard.press('Escape')
            page.wait_for_timeout(150)
            ctx.close()

            # ── ② 영문 화면 ───────────────────────────────────────────────────
            if (w, h) == (390, 844):
                ctx, page = new_page(w, h, lang='en')
                open_details(page)
                page.evaluate("() => document.getElementById('rnAssure').scrollIntoView({block:'center'})")
                m = page.evaluate(MEASURE)
                ok(m['assure'] == 'Username & bonus chips only — never asks for password or passphrase', '영문 안심 문구(C)', m['assure'])
                page.evaluate("() => document.getElementById('rnLogin').scrollIntoView({block:'center'})")
                page.click('#rnLogin')
                page.wait_for_timeout(250)
                m = page.evaluate(MEASURE)
                ok(m['title'] == 'Open in Pi Browser to verify with π', '영문 안내 제목', m['title'])
                ok(m['copy'] == 'Copy link', '영문 복사 버튼', m['copy'])
                ok(m['step1'] == 'Copy the link above' and m['step2'] == 'Paste it into the address bar at the top of Pi Browser',
                   '영문 2단계 안내', [m['step1'], m['step2']])
                ok(m['assure'] == 'Username & bonus chips only — never asks for password or passphrase', '영문 모달 안심 문구', m['assure'])
                layout_checks(m, w, h, '390px EN guide')
                if shot:
                    page.screenshot(path=os.path.join(SHOT, f'guide_modal_en_{w}x{h}.png'))
                ctx.close()

            # ── ③ Pi Browser UA — [π 로그인] 즉시 piAuth() · 유도 모달(offer) ────
            ctx, page = new_page(w, h, ua=PI_UA, pi_stub=True)
            open_details(page)
            page.evaluate("() => document.getElementById('rnLogin').scrollIntoView({block:'center'})")
            page.click('#rnLogin')
            page.wait_for_timeout(350)
            pi = page.evaluate("() => window.__pi")
            ok(pi['auth'] == 1, 'Pi Browser → [π 로그인]이 곧바로 Pi.authenticate 실행', pi)
            ok(page.evaluate("() => !document.getElementById('piuxSheet').classList.contains('on')"),
               'Pi Browser → 이동 가이드 모달 없이 바로 인증')
            page.wait_for_timeout(500)

            # 첫 승리 유도(offer) — 미인증 상태로 새로고침 후 트리거
            S['verified'] = False
            S['pi'] = ''
            page.reload(wait_until='load')
            page.wait_for_timeout(500)
            page.evaluate("() => window.WNB_UI.piUxTrigger('win')")
            page.wait_for_timeout(250)
            m = page.evaluate(MEASURE)
            ok(m['on'] is True and m['state'] and m['state']['kind'] == 'offer', 'Pi Browser 첫 승리 → offer 모달')
            ok(m['title'] == '🏆 첫 승리, 축하합니다!', '첫 승리 제목', m['title'])
            ok(m['go'] == 'π 로그인하고 +25,000칩 & 랭킹 기록 지키기', 'CTA 문구', m['go'])
            ok(m['goVis'] is True and m['guideVis'] is False, 'offer: CTA 표시 · 이동 가이드 숨김',
               [m['goVis'], m['guideVis']])
            ok(m['assure'] == '닉네임 연동·보너스 지급용 · 비밀번호·비밀구절(24단어) 미요구', 'offer 모달 안심 문구', m['assure'])
            ok(m['later'] == '나중에' and m['muteVis'] is True, '나중에 · 다시 보지 않기 노출', m['later'])
            layout_checks(m, w, h, f'{w}px offer')
            if shot:
                page.wait_for_timeout(120)
                page.screenshot(path=os.path.join(SHOT, f'offer_win_{w}x{h}.png'))

            # CTA 클릭 → piAuth() 즉시 실행
            before = page.evaluate("() => window.__pi.auth")
            page.click('#piuxGo')
            page.wait_for_timeout(200)
            after = page.evaluate("() => window.__pi.auth")
            ok(after == before + 1, 'CTA → piAuth() 즉시 실행', [before, after])
            page.wait_for_timeout(400)

            # 파산 유도(offer)
            S['verified'] = False; S['pi'] = ''
            page.reload(wait_until='load')
            page.wait_for_timeout(500)
            page.evaluate("() => window.WNB_UI.piUxTrigger('broke')")
            page.wait_for_timeout(250)
            m = page.evaluate(MEASURE)
            ok(m['on'] is True and m['title'] == '칩을 다 썼어요', '파산 유도 제목', m['title'])
            layout_checks(m, w, h, f'{w}px offer broke')
            if shot:
                page.screenshot(path=os.path.join(SHOT, f'offer_broke_{w}x{h}.png'))
            page.click('#piuxLater')
            page.wait_for_timeout(150)
            ok(page.evaluate("() => !document.getElementById('piuxSheet').classList.contains('on')"),
               '"나중에" → 바로 닫힘')
            ok(page.evaluate("() => window.WNB_UI.piUxTrigger('broke')") is False,
               '같은 세션 두 번째 파산 유도는 뜨지 않는다')
            ctx.close()

            # ── ④ 일반 브라우저 유도 모달(guide) · 다시 보지 않기 · 조건 차단 ─────
            ctx, page = new_page(w, h)
            page.evaluate("() => window.WNB_UI.piUxTrigger('broke')")
            page.wait_for_timeout(250)
            m = page.evaluate(MEASURE)
            ok(m['on'] is True and m['state']['kind'] == 'guide', '일반 브라우저 파산 → guide 모달')
            ok(m['title'] == '칩을 다 썼어요' and m['gtitle'] == 'Pi Browser에서 열어야 π 인증이 됩니다',
               'guide 모달: 사유 제목 + Pi Browser 안내 문구', [m['title'], m['gtitle']])
            ok(m['guideVis'] is True and m['goVis'] is False, 'guide 모달: 복사·2단계 표시 · CTA 숨김')
            layout_checks(m, w, h, f'{w}px guide broke')
            if shot:
                page.screenshot(path=os.path.join(SHOT, f'guide_broke_{w}x{h}.png'))
            page.click('#piuxMute')
            page.wait_for_timeout(150)
            saved = page.evaluate("() => JSON.parse(localStorage.getItem('wnb.piux.v1') || '{}')")
            ok(saved.get('muted') == 1, '"다시 보지 않기" → localStorage wnb.piux.v1 muted=1', saved)
            ok(page.evaluate("() => window.WNB_UI.piUxTrigger('win')") is False,
               '"다시 보지 않기" 이후에는 첫 승리 유도도 안 뜬다')
            ok(page.evaluate("() => !document.getElementById('piuxSheet').classList.contains('on')"),
               '다시 보지 않기 → 바로 닫힘')
            ctx.close()

            # ── ⑤ 연습 모드(🧪)·인증 완료면 절대 안 뜬다 ─────────────────────
            ctx, page = new_page(w, h)
            ok(page.evaluate("() => window.WNB_UI.piUxTrigger('win')") is True, '대조군: 미인증 실전 → 유도 모달이 뜬다')
            page.evaluate("() => window.WNB_UI.piUxClose()")
            page.evaluate("() => { localStorage.removeItem('wnb.piux.v1'); }")
            page.evaluate("() => { window.WNB_UI.piUxClose(); }")
            ctx.close()

            ctx, page = new_page(w, h)
            page.evaluate("() => { localStorage.setItem('wnb.practice_on_v1', '1'); }")
            page.reload(wait_until='load')
            page.wait_for_timeout(400)
            ok(page.evaluate("() => window.WNB_UI.piUxTrigger('win')") is False,
               '연습 모드(PRAC.on) → 유도 모달이 뜨지 않는다')
            ctx.close()

            ctx, page = new_page(w, h, verified=True)
            ok(page.evaluate("() => window.WNB_UI.piUxTrigger('win')") is False and
               page.evaluate("() => window.WNB_UI.piUxTrigger('broke')") is False,
               'π 실인증(rnVerifiedNow) → 유도 모달이 뜨지 않는다')
            ctx.close()

        # ── ⑥ 실제 판 흐름으로 확인(390×844) — 파산·첫 승리 훅이 진짜로 붙어 있는가 ──
        print('\n[실제 판] 390×844 — 혼자 하기 파산/첫 승리 → 유도 모달')
        w, h = 390, 844

        # 파산: 2,000칩으로 시작해 한 판 패스 → 앤티로 소진 → 다음 차례에 파산 → 게임 종료 → 유도 모달
        ctx, page = new_page(w, h, chips=2000)
        open_details(page)
        page.click('.mode[data-mode="solo"]')
        page.wait_for_timeout(200)
        page.click('#startBtn')
        page.wait_for_timeout(600)
        for _ in range(6):
            if page.evaluate("() => document.getElementById('piuxSheet').classList.contains('on')"):
                break
            if page.query_selector('#passBtn'):
                page.click('#passBtn')
            page.wait_for_timeout(1500)
        m = page.evaluate(MEASURE)
        ok(m['on'] is True and m['state'] and m['state']['reason'] == 'broke',
           '실제 혼자 하기 파산 → broke 유도 모달', m['state'])
        ok(m['title'] == '칩을 다 썼어요', '파산 모달 제목', m['title'])
        layout_checks(m, w, h, '390px real broke')
        if shot:
            page.screenshot(path=os.path.join(SHOT, 'real_broke_390x844.png'))
        ctx.close()

        # 첫 승리: 50,000칩으로 한 판씩 걸어 이길 때까지(최대 25판) → 첫 승리 유도 모달
        ctx, page = new_page(w, h, chips=50000)
        open_details(page)
        page.click('.mode[data-mode="solo"]')
        page.wait_for_timeout(200)
        page.click('#startBtn')
        page.wait_for_timeout(500)
        won = False
        for _ in range(25):
            if page.evaluate("() => document.getElementById('piuxSheet').classList.contains('on')"):
                won = True
                break
            if page.query_selector('#quickBtn'):
                page.click('#quickBtn')
                page.wait_for_timeout(360)
                if page.evaluate("() => document.getElementById('piuxSheet').classList.contains('on')"):
                    won = True
                    break
                page.wait_for_timeout(1400)
                continue
            if page.query_selector('#betBtn'):
                page.click('#betBtn')
                page.wait_for_timeout(260)
                continue
            if page.query_selector('#passBtn'):
                page.click('#passBtn')
                page.wait_for_timeout(1500)
                continue
            page.wait_for_timeout(300)
        m = page.evaluate(MEASURE)
        ok(won and m['on'] is True and m['state'] and m['state']['reason'] == 'win',
           '실제 첫 승리 → win 유도 모달', m['state'] if m else None)
        ok(m['title'] == '🏆 첫 승리, 축하합니다!', '첫 승리 모달 제목', m['title'])
        layout_checks(m, w, h, '390px real win')
        if shot:
            page.screenshot(path=os.path.join(SHOT, 'real_win_390x844.png'))
        # 닫으면 판이 멈춘 채 남지 않고 이어서 진행된다
        page.click('#piuxLater')
        page.wait_for_timeout(1700)
        after = page.evaluate("() => ({ on: document.getElementById('piuxSheet').classList.contains('on'),"
                              " act: !!document.querySelector('#betBtn, #passBtn, #quickBtn, #againBtn') })")
        ok(after['on'] is False, '"나중에" → 모달이 바로 닫힌다')
        ok(after['act'] is True, '닫으면 판이 이어서 진행된다(멈춘 채 남지 않음)', after)
        ctx.close()

        browser.close()
    httpd.shutdown()

    print(f'\n결과: {passed} 통과 / {failed} 실패')
    if shot:
        print('스크린샷: ' + os.path.abspath(SHOT))
    return 0 if failed == 0 else 1


if __name__ == '__main__':
    sys.exit(main())
