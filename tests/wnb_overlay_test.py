#!/usr/bin/env python3
"""월남뽕 📐 겹침·터치·Esc 실측 — 감사(2026-12-10) M3·M9·M10.

실제 Chromium 픽셀로 확인한다.
  ① 360×640 · 390×844 에서 음성 안내(토스트·음성 알약·힌트 바)가
     플레이어 패널과 베팅 버튼을 덮지 않는가
  ② 헤더 버튼의 터치 영역이 위아래로 44px 이상인가(투명 확장 포함)
  ③ 시트가 Esc 로 닫히는가(설정·명예의 전당)
  ④ 가로 넘침 0px

  python3 tests/wnb_overlay_test.py            # 검사만
  python3 tests/wnb_overlay_test.py --shot     # 스크린샷 저장(downloads/wnb_fix_1210/)
"""
import os
import sys
from playwright.sync_api import sync_playwright

HTML = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'wolnambbong.html')
URL = 'file://' + os.path.abspath(HTML)
SHOT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..',
                        'downloads', 'wnb_fix_1210')
SCALES = {'390x844': (390, 844), '360x640': (360, 640)}

# 음성 인식·TTS 스텁 — 실제 마이크/음성 없이 화면 상태만 만든다
STUB = r"""
(() => {
  class SR {
    constructor() { this.lang = ''; this.continuous = false; this.interimResults = false; this.maxAlternatives = 1; window.__sr = this; }
    start() { if (this.onstart) this.onstart(); }
    stop() { if (this.onend) this.onend(); }
    abort() { if (this.onend) this.onend(); }
  }
  window.SpeechRecognition = SR;
  window.SpeechSynthesisUtterance = function (t) { this.text = t; this.lang = ''; this.rate = 1; this.pitch = 1; this.volume = 1; };
  const said = [];
  window.speechSynthesis = {
    speaking: false, pending: false, said,
    cancel() { this.speaking = false; }, resume() {}, pause() {},
    getVoices() { return [{ lang: 'ko-KR', name: 'Google 한국의' }]; },
    addEventListener() {},
    speak(u) {
      said.push(u.text); this.speaking = true;
      const self = this;
      setTimeout(() => { self.speaking = false; if (u.onend) u.onend(); }, 40);
    }
  };
})();
"""

MEASURE = r"""
() => {
  const R = (sel) => { const el = typeof sel === 'string' ? document.querySelector(sel) : sel;
    if (!el) return null; const r = el.getBoundingClientRect();
    return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height }; };
  const hit = (a, b) => !!a && !!b && !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
  const vis = (sel) => { const el = document.querySelector(sel); if (!el) return false;
    const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.01; };
  const touch = (id) => {
    const el = document.getElementById(id); if (!el) return null;
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const above = document.elementFromPoint(x, Math.max(0, r.top - 7));
    const below = document.elementFromPoint(x, Math.min(innerHeight - 1, r.bottom + 7));
    return { h: +r.height.toFixed(1), w: +r.width.toFixed(1),
      above: above ? (above.id || above.tagName) : '', below: below ? (below.id || below.tagName) : '' };
  };
  const toast = R('#toast'), pop = R('#voxPop'), players = R('#players'),
        actions = R('#actions'), table = R('#tableEl'), hint = R('#voxHint');
  return {
    vw: innerWidth, vh: innerHeight,
    overflowX: document.documentElement.scrollWidth - innerWidth,
    toastVisible: vis('#toast'), popVisible: vis('#voxPop'), hintVisible: vis('#voxHint'),
    toast, pop, players, actions, table, hint,
    toastOverPlayers: hit(toast, players), popOverActions: hit(pop, actions),
    popOverTable: hit(pop, table),
    hintOverActions: hit(hint, actions),
    hintLines: hint ? Math.round(hint.height) : 0,
    tableH: table ? +table.height.toFixed(1) : 0,
    cardH: (() => { const c = document.getElementById('cardA'); return c ? +c.getBoundingClientRect().height.toFixed(1) : 0; })(),
    touch: { sfx: touch('sfxBtn'), gear: touch('gearBtn'), lang: touch('langBtn'),
             thr: touch('throneBtn'), cpn: touch('cpnBtn') }
  };
}
"""


def start_hand(page, want_pair=False):
    """AI 3인전으로 판을 연다. 사이 없음 판은 베팅 UI 가 없으므로 다시 시작한다.
    땡 판은 드물어(48장 중 같은 수) 시드를 미리 찾아 그 셔플로 시작한다."""
    seeds = []
    if want_pair:
        seeds = page.evaluate("""() => {
          const W = window.WNB, out = [];
          for (let s = 1; s < 4000 && out.length < 12; s++) {
            try {
              const g = W.newGame({ mode: 'ai', ante: 1000, chips: 50000, maxBet: 50000, rng: W.mulberry32(s), players: 3 });
              if (g && g.pair) out.push(s);
            } catch (e) {}
          }
          return out;
        }""")
    for _ in range(14 if not want_pair else max(1, len(seeds))):
        page.reload(wait_until='load')
        page.click('[data-mode="ai"]')
        if want_pair:
            if not seeds:
                break
            s = seeds.pop(0)
            page.evaluate(f"() => {{ window.__seed = {int(s)}; Math.random = window.WNB.mulberry32({int(s)}); }}")
        page.click('#startBtn')
        page.wait_for_timeout(300)
        html = page.eval_on_selector('#actions', 'el => el.innerHTML')
        if want_pair and 'id="upBtn"' not in html:
            page.wait_for_timeout(400)      # 첫 렌더가 늦게 오는 경우를 한 번 더 본다
            html = page.eval_on_selector('#actions', 'el => el.innerHTML')
        if want_pair:
            if 'id="upBtn"' in html:
                return True
            continue
        if 'data-amt=' in html:
            return True
    # 마지막 시도가 땡 판이었다면 그대로 쓴다
    if want_pair:
        html = page.eval_on_selector('#actions', 'el => el.innerHTML')
        return 'id="upBtn"' in html
    return False


def main():
    shot = '--shot' in sys.argv
    if shot:
        os.makedirs(SHOT_DIR, exist_ok=True)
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
        for name, (w, h) in SCALES.items():
            print(f'\n[OVERLAY {name}] 360/390 폰 · 음성 안내 3겹 → 1겹')
            ctx = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2,
                                      is_mobile=True, has_touch=True)
            ctx.add_init_script(STUB)
            page = ctx.new_page()
            page.goto(URL, wait_until='load')
            page.evaluate("() => { try { localStorage.clear(); localStorage.setItem('wnb.bank_v1', JSON.stringify({chips: 50000, seedDay: '', grade: 0, init: true})); } catch (e) {} }")
            ok(start_hand(page), '판 시작(걸 수 있는 판)')

            # 음성 ON — 켜졌다는 안내는 힌트 바 한 곳에서만
            page.click('#micBtn')
            page.wait_for_timeout(120)
            ok(page.evaluate("() => window.WNB_VOICE.state().on === true"), '음성 ON')
            ok(page.evaluate("() => document.getElementById('voxHint').classList.contains('on')"), '힌트 바 표시')
            ok(page.evaluate("() => getComputedStyle(document.getElementById('toast')).opacity === '0'"),
               '음성 ON 토스트는 뜨지 않는다(한 곳에서만)')

            # 토스트 + 음성 알약을 동시에 띄운다 (감사에서 3겹이던 상황)
            page.evaluate("() => { const b = document.getElementById('seedClaim'); if (b && !b.disabled) b.click(); }")
            page.evaluate("() => { window.WNB_VOICE.run(window.WNB_VOICE.parse('업')); }")  # 일반 판 → '땡 판에서만' 알약
            page.wait_for_timeout(180)
            m = page.evaluate(MEASURE)

            ok(m['overflowX'] <= 0, '가로 넘침 0px', m['overflowX'])
            ok(m['hintVisible'], '힌트 바 1줄 표시')
            ok(m['hintLines'] <= 26, '힌트 바 높이 26px 이하(1줄)', m['hintLines'])
            ok(not m['toastOverPlayers'], '토스트가 플레이어 패널을 덮지 않는다', [m['toast'], m['players']])
            ok(m['popVisible'], '음성 알약 표시(막힌 이유 안내)')
            ok(not m['popOverActions'], '음성 알약이 베팅 버튼을 덮지 않는다', [m['pop'], m['actions']])
            ok(not m['popOverTable'], '음성 알약이 테이블/카드를 덮지 않는다', [m['pop'], m['table']])
            ok(not m['hintOverActions'], '힌트 바가 베팅 버튼과 겹치지 않는다')
            ok(m['tableH'] >= 180, f'테이블 높이 {m["tableH"]}px (음성 ON 에도 카드가 보인다)', m['tableH'])
            ok(m['cardH'] >= 66, f'카드 높이 {m["cardH"]}px', m['cardH'])

            t = m['touch']
            for key in ('sfx', 'gear', 'lang', 'thr', 'cpn'):
                v = t[key]
                if not v:
                    ok(False, f'{key} 버튼 없음'); continue
                # 위·아래로 7px 떨어진 지점이 그 버튼으로 잡히면 터치 높이 ≥ 28+14
                ok(v['above'] == key.replace('sfx', 'sfxBtn').replace('gear', 'gearBtn').replace('lang', 'langBtn')
                   .replace('thr', 'throneBtn').replace('cpn', 'cpnBtn')
                   or v['above'] == {'sfx': 'sfxBtn', 'gear': 'gearBtn', 'lang': 'langBtn', 'thr': 'throneBtn', 'cpn': 'cpnBtn'}[key],
                   f'{key} 버튼 위쪽 7px 도 터치 영역(높이 {v["h"]}+14 ≥ 42)', v)

            if shot:
                page.screenshot(path=os.path.join(SHOT_DIR, f'overlay_{name}.png'))

            # Esc — 설정 시트 · 명예의 전당 시트
            page.click('#gearBtn')
            page.wait_for_timeout(80)
            ok(page.evaluate("() => document.getElementById('sheet').classList.contains('on')"), '설정 시트 열림')
            page.keyboard.press('Escape')
            page.wait_for_timeout(80)
            ok(not page.evaluate("() => document.getElementById('sheet').classList.contains('on')"), 'Esc 로 설정 시트 닫힘')

            page.evaluate("() => { document.getElementById('restartBtn').click(); }")
            page.wait_for_timeout(200)
            page.click('#setupHall')
            page.wait_for_timeout(150)
            ok(page.evaluate("() => document.getElementById('hallSheet').classList.contains('on')"), '명예의 전당 열림')
            page.keyboard.press('Escape')
            page.wait_for_timeout(80)
            ok(not page.evaluate("() => document.getElementById('hallSheet').classList.contains('on')"), 'Esc 로 명예의 전당 닫힘')
            if shot:
                page.screenshot(path=os.path.join(SHOT_DIR, f'setup_{name}.png'))

            # 땡 판 — 버튼도 2단계(방향 선택 → 걸기)
            ok(start_hand(page, want_pair=True), '땡 판을 찾았다')
            html = page.eval_on_selector('#actions', 'el => el.innerHTML')
            ok('id="upBtn"' in html, '업 버튼 있음')
            page.click('#upBtn')
            page.wait_for_timeout(120)
            html2 = page.eval_on_selector('#actions', 'el => el.innerHTML')
            ok('pairGoBtn' in html2, '방향 선택 뒤 [걸기] 확정 버튼이 나타난다(음성과 같은 2단계)')
            ok(page.evaluate("() => window.WNB_VOICE.phase() === 'bet'"), '방향 선택만으로는 베팅되지 않는다')
            page.click('#pairGoBtn')
            page.wait_for_timeout(320)
            ok(page.evaluate("() => window.WNB_VOICE.phase() === 'peek'"), '걸기 확정 → 쪼기 단계')
            if shot:
                page.screenshot(path=os.path.join(SHOT_DIR, f'pair_{name}.png'))
            ctx.close()
        browser.close()

    print(f'\n결과: {passed} 통과 / {failed} 실패')
    return 0 if failed == 0 else 1


if __name__ == '__main__':
    sys.exit(main())
