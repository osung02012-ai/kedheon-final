#!/usr/bin/env python3
"""월남뽕 📐 화면 비율·패 크기 대개편 실측 (2026-12-10).

주군 실기기 지적 4건을 실제 Chromium 픽셀로 확인한다.
  ① 상단 헤더가 \"월.\" 처럼 잘리지 않는다(브랜드·도구가 한 줄에 다 들어온다)
  ② 쌓인 머니·상태줄이 슬림해지고, 그만큼 기준 패가 대폭 커진다(예전 상한 대비 +20% 이상)
  ③ 깐 패 3장(착지 포함)·쪼기 패가 테이블 밖으로 잘리지 않는다
  ④ [패스]·[걸기] 가 화면 아래(내비게이션 바 자리)에 가리지 않는다 — 스크롤 없이 한 화면

  python3 tests/wnb_layout_1210_test.py
  python3 tests/wnb_layout_1210_test.py --shot    # 스크린샷(downloads/wnb_layout_1210/)
"""
import os
import sys
from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
HTML = os.path.join(ROOT, 'public', 'wolnambbong.html')
URL = 'file://' + os.path.abspath(HTML)
OUT = os.path.join(ROOT, '..', 'downloads', 'wnb_layout_1210')
# 390×844(일반 안드로이드) · 360×640(짧은 화면) · 411×700(Pi Browser 주소창+내비 바)
SIZES = [(390, 844), (360, 640), (411, 700)]
MIN_CARD = {(390, 844): 132, (360, 640): 94, (411, 700): 118}

MEASURE = r"""() => {
  const R = (s) => { const e = typeof s === 'string' ? document.querySelector(s) : s;
    if (!e) return null; const r = e.getBoundingClientRect();
    return { t: +r.top.toFixed(1), b: +r.bottom.toFixed(1), l: +r.left.toFixed(1), r: +r.right.toFixed(1),
             w: +r.width.toFixed(1), h: +r.height.toFixed(1) }; };
  const vw = innerWidth, vh = innerHeight;
  const card = R('#cardA'), tb = R('#tableEl'), third = R('#thirdWrap'), act = R('#actions');
  const brand = document.getElementById('brandTitle');
  const tools = R('.tools'), pot = R('.potbar'), turn = R('#turnBadge');
  const raise = R('#raiseBtn');
  const board = R('#boardEl');
  const hit = (a, b) => !!a && !!b && !(a.r <= b.l || a.l >= b.r || a.b <= b.t || a.t >= b.b);
  return {
    vw, vh,
    scrollH: document.documentElement.scrollHeight, scrollW: document.documentElement.scrollWidth,
    card, table: tb, third, act, tools, pot, turn, raise, board,
    brandClipped: brand.scrollWidth > brand.clientWidth + 1,
    brandW: brand.getBoundingClientRect().width,
    toolsRight: tools.r, potOverTurn: hit(pot, turn), raiseOverBoard: hit(raise, board),
    cardInTable: card.l >= tb.l - 0.6 && card.r <= tb.r + 0.6 && card.t >= tb.t - 0.6 && card.b <= tb.b + 0.6,
    padBottom: getComputedStyle(document.getElementById('app')).paddingBottom
  };
}"""


def start(page, want_pair=False):
    page.goto(URL, wait_until='load')
    page.evaluate("() => { try { localStorage.clear(); localStorage.setItem('wnb.bank_v1',"
                  " JSON.stringify({chips: 50000, seedDay: '2026-12-10', grade: 0, init: true})); } catch (e) {} }")
    seed = 0
    if want_pair:
        for s in range(1, 4000):
            v = page.evaluate("""(s) => { const W = window.WNB;
              try { const g = W.newGame({mode:'ai', ante:1000, chips:50000, maxBet:50000,
                rng: W.mulberry32(s), players: 3}); return g && g.pair ? s : 0; } catch (e) { return 0; } }""", s)
            if v:
                seed = s
                break
    for _ in range(16):
        page.reload(wait_until='load')
        page.click('[data-mode="ai"]')
        if want_pair:
            page.evaluate("(s) => { Math.random = window.WNB.mulberry32(s); }", seed)
        page.click('#startBtn')
        page.wait_for_timeout(260)
        html = page.eval_on_selector('#actions', 'el => el.innerHTML')
        if want_pair and 'id="upBtn"' in html:
            return True
        if not want_pair and 'data-amt=' in html:
            return True
    return False


def main():
    shot = '--shot' in sys.argv
    if shot:
        os.makedirs(OUT, exist_ok=True)
    passed = failed = 0

    def ok(cond, label, extra=None):
        nonlocal passed, failed
        if cond:
            passed += 1
            print('  ✓ ' + label)
        else:
            failed += 1
            print('  ✗ ' + label + ('' if extra is None else '  → ' + str(extra)))

    with sync_playwright() as p:
        browser = p.chromium.launch()
        for (w, h) in SIZES:
            print(f'\n[LAYOUT {w}x{h}] 머리 슬림화 · 패 확대 · 하단 안전 여백')
            ctx = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2,
                                      is_mobile=True, has_touch=True,
                                      user_agent='Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 '
                                                 '(KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36')
            page = ctx.new_page()
            ok(start(page), '판 시작(걸 수 있는 판)')
            m = page.evaluate(MEASURE)
            card = m['card']
            old = min(0.278 * w, 120 if w < 390 else 120, max(0, (h - 434) / 2.744))
            print(f"    카드 {card['w']}×{card['h']} · 테이블 {m['table']['h']} · 예전 상한 {old:.0f}px")
            ok(card['w'] >= MIN_CARD[(w, h)], f"기준 패 확대(≥{MIN_CARD[(w, h)]}px)", card['w'])
            ok(card['w'] >= old * 1.2, f'예전 상한 대비 +20% 이상 ({old:.0f} → {card["w"]})',
               round(card['w'] / max(old, 1), 2))
            ok(not m['brandClipped'], '헤더 브랜드가 잘리지 않는다(월남뽕 온전)', m['brandW'])
            ok(m['toolsRight'] <= w - 11, '도구 버튼이 화면 밖으로 나가지 않는다', m['toolsRight'])
            ok(not m['potOverTurn'], '쌓인 머니 알약이 차례 배지를 덮지 않는다', [m['pot'], m['turn']])
            ok(m['cardInTable'], '기준 패가 테이블 안에 있다(위·아래 잘림 0)', [card, m['table']])
            ok(m['act']['b'] <= h - 17, '[패스]·[걸기] 아래로 안전 여백 확보(내비 바에 안 가림)',
               h - m['act']['b'])
            ok(m['act']['b'] <= h and m['act']['t'] > m['table']['b'], '액션 바가 테이블 아래에 온전히 있다',
               [m['act'], m['table']])
            ok(m['scrollH'] <= h + 1 and m['scrollW'] <= w + 1, '스크롤 없이 한 화면',
               [m['scrollH'], m['scrollW']])
            ok(not m['raiseOverBoard'], '[⤒ 판돈] 버튼이 패와 겹치지 않는다', [m['raise'], m['board']])
            ok('26' in str(m['padBottom']) or float(str(m['padBottom']).replace('px', '')) >= 26,
               '하단 안전 여백 26px 이상', m['padBottom'])
            if shot:
                page.screenshot(path=os.path.join(OUT, f'bet_{w}x{h}.png'))

            # 베팅 → 쪼기 패가 테이블 안에
            chips = page.query_selector_all('#actions .chip[data-amt]')
            if chips:
                chips[0].click()
                page.wait_for_timeout(60)
            if page.query_selector('#upBtn'):
                page.click('#upBtn')
                page.wait_for_timeout(60)
                if page.query_selector('#pairGoBtn'):
                    page.click('#pairGoBtn')
            elif page.query_selector('#betBtn'):
                page.click('#betBtn')
            page.wait_for_timeout(450)
            m2 = page.evaluate(MEASURE)
            ok(m2['third']['b'] <= m2['table']['b'] + 0.6 and m2['third']['t'] >= m2['table']['t'] - 0.6,
               '쪼기 패도 테이블 안(잘림 0)', [m2['third'], m2['table']])
            if shot:
                page.screenshot(path=os.path.join(OUT, f'peek_{w}x{h}.png'))

            # 공개 — 세 장이 테이블 폭 안에
            if page.query_selector('#quickBtn'):
                page.click('#quickBtn')
                page.wait_for_timeout(500)
            three = page.evaluate("""() => {
              const t = document.getElementById('tableEl').getBoundingClientRect();
              const a = document.getElementById('cardA').getBoundingClientRect();
              const b = document.getElementById('cardB').getBoundingClientRect();
              const l = document.getElementById('landWrap').getBoundingClientRect();
              return { tl: t.left, tr: t.right, tt: t.top, tb: t.bottom,
                       left: Math.min(a.left, b.left, l.left), right: Math.max(a.right, b.right, l.right),
                       top: Math.min(a.top, b.top, l.top), bottom: Math.max(a.bottom, b.bottom, l.bottom) };
            }""")
            ok(three['left'] >= three['tl'] - 0.6 and three['right'] <= three['tr'] + 0.6,
               '깐 패 3장이 테이블 폭 안(좌우 잘림 0)', three)
            ok(three['top'] >= three['tt'] - 0.6 and three['bottom'] <= three['tb'] + 0.6,
               '깐 패 3장이 테이블 높이 안', three)
            if shot:
                page.screenshot(path=os.path.join(OUT, f'reveal_{w}x{h}.png'))
            ctx.close()
        browser.close()

    print(f'\n결과: {passed} 통과 / {failed} 실패')
    return 0 if failed == 0 else 1


if __name__ == '__main__':
    sys.exit(main())
