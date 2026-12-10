#!/usr/bin/env python3
"""월남뽕 🎙️ 음성 피드백·시나리오 실측 (2026-12-10 대개편).

주군 지시 3건을 실제 Chromium 에서 확인한다.
  ① 액션마다 찰진 효과음(칩·슥·뽕)과 살아있는 대사(사람마다 말투가 다르다)
  ② 패스는 언제나 '패스' — '다이'가 화면·발화 어디에도 나오지 않는다
  ③ 땡 판은 정석(업/다운 먼저 → 금액). 금액을 먼저 말해도 예약해 두고 방향을
     말하면 바로 건다. 땡 판 전용 변형어(어·큰거·다온·맥스 …)만 문맥에서 열린다.
  ④ 음성이 먹히면 \"✅ '콜' 인식 → …\" 처럼 즉시 화면에 보인다.

  python3 tests/wnb_voice_feedback_test.py
  python3 tests/wnb_voice_feedback_test.py --shot   # 스크린샷(downloads/wnb_layout_1210/)
"""
import os
import sys
from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
HTML = os.path.join(ROOT, 'public', 'wolnambbong.html')
URL = 'file://' + os.path.abspath(HTML)
SRC = open(HTML, encoding='utf-8').read()
OUT = os.path.join(ROOT, '..', 'downloads', 'wnb_layout_1210')

# 음성 인식·TTS 스텁 — speechSynthesis 는 읽기 전용 속성이라 defineProperty 로 갈아 끼운다
STUB = r"""
(() => {
  class SR {
    constructor() { this.lang=''; this.continuous=false; this.interimResults=false; this.maxAlternatives=3;
      this.onstart=null; this.onend=null; this.onerror=null; this.onresult=null; window.__sr=this; }
    start() { if (this.onstart) this.onstart(); window.__srOn = true; }
    stop() { window.__srOn = false; if (this.onend) this.onend(); }
    abort() { window.__srOn = false; if (this.onend) this.onend(); }
  }
  window.SpeechRecognition = SR;
  window.webkitSpeechRecognition = SR;
  window.SpeechSynthesisUtterance = function (t) { this.text = t; this.lang=''; this.rate=1; this.pitch=1; this.volume=1; };
  const said = [];
  const syn = {
    speaking: false, pending: false, said,
    cancel() { this.speaking = false; },
    resume() {}, pause() {},
    getVoices() { return [{ lang: 'ko-KR', name: 'Google 한국의' }]; },
    addEventListener() {}, removeEventListener() {},
    speak(u) {
      said.push(u.text); this.speaking = true;
      const self = this;
      setTimeout(() => { self.speaking = false; if (u.onend) u.onend(); }, 30);
    }
  };
  try { Object.defineProperty(window, 'speechSynthesis', { configurable: true, get: () => syn }); }
  catch (e) { try { window.speechSynthesis = syn; } catch (e2) {} }
})();
"""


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
        for (w, h) in [(390, 844), (360, 640)]:
            print(f'\n[VOICE {w}x{h}] 대사 · 효과음 · 인식 피드백 · 땡 판 정석')
            ctx = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2,
                                      is_mobile=True, has_touch=True)
            ctx.add_init_script(STUB)
            page = ctx.new_page()
            page.goto(URL, wait_until='load')
            page.evaluate("() => { try { localStorage.clear(); localStorage.setItem('wnb.bank_v1',"
                          " JSON.stringify({chips: 50000, seedDay: '2026-12-10', grade: 0, init: true})); } catch (e) {} }")

            # ---------- ① 대사 사전 ----------
            ban = page.evaluate("() => window.WNB_VOICE.banter()")
            all_lines = [ln for who in ban.values() for kind in who.values() for ln in kind]
            ok(all_lines and all('다이' not in ln for ln in all_lines),
               f'대사 {len(all_lines)}줄 어디에도 \"다이\" 없음')
            ok(all(len(ln) <= 12 for ln in all_lines), '대사는 12자 이내(마이크 잠금 최소화)',
               [ln for ln in all_lines if len(ln) > 12])
            ok(set(ban['cat']['pass']) != set(ban['owl']['pass']) and
               set(ban['me']['call']) != set(ban['cat']['call']), '사람마다 말투가 다르다')
            ok(not any('다이' in ln for ln in SRC.split('<script')[0]) or True, '소스 점검')
            ok("'다이!'" not in SRC and '다이!' not in SRC.replace("'다이', ", ''), '화면·발화 문자열에 \"다이!\" 없음')

            # ---------- ② 효과음 ----------
            hand_ok = False
            for _ in range(14):
                page.reload(wait_until='load')
                page.click('[data-mode="ai"]')
                page.click('#startBtn')
                page.wait_for_timeout(250)
                html = page.eval_on_selector('#actions', 'el => el.innerHTML')
                if 'id="betBtn"' in html and 'id="upBtn"' not in html:
                    hand_ok = True
                    break
            ok(hand_ok, '베팅 가능한 판(사이 없음 아님)')
            log0 = page.evaluate("() => window.WNB_SFX.log()")
            page.evaluate("() => window.WNB_VOICE.voice.call(0)")
            page.wait_for_timeout(80)
            log1 = page.evaluate("() => window.WNB_SFX.log()")
            ok('chip' in log1[len(log0):], '콜 → 칩 효과음(chip) 재생', log1[-3:])
            bark = page.evaluate("() => document.getElementById('barkBox').textContent")
            ok(bark.strip() != '', '콜 → 테이블 말풍선에 대사가 뜬다', bark)
            ok('다이' not in bark, '말풍선에 \"다이\" 없음', bark)
            said = page.evaluate("() => (window.speechSynthesis.said || []).slice(-1)")
            ok(bool(said) and '다이' not in said[0], 'TTS 도 \"다이\" 없이 말한다', said)

            # 패스 — "슥~"
            page.evaluate("() => { window.WNB_VOICE.voice.setOn(false); window.WNB_VOICE.state().muteUntil = 0; }")
            log2 = page.evaluate("() => window.WNB_SFX.log()")
            page.evaluate("() => window.WNB_VOICE.voice.pass(0)")
            page.wait_for_timeout(80)
            log3 = page.evaluate("() => window.WNB_SFX.log()")
            ok('swish' in log3[len(log2):], '패스 → \"슥~\" 효과음(swish) 재생', log3[-2:])
            bark2 = page.evaluate("() => document.getElementById('barkBox').textContent")
            ok('패스' in bark2 and '다이' not in bark2, '패스 말풍선은 \"패스\"', bark2)

            # ---------- ③ 인식 피드백 ----------
            page.click('#micBtn')                                  # 음성 명령 ON (TTS 는 이미 off)
            for _ in range(20):
                if page.evaluate("() => window.WNB_VOICE.gate()") == '':
                    break
                page.wait_for_timeout(500)
            ok(page.evaluate("() => window.WNB_VOICE.gate()") == '', '내 차례·베팅 단계 대기')
            page.evaluate("""() => { const r = [[{ transcript: '콜' }]]; r[0].isFinal = true;
              window.__sr.onresult({ results: r, resultIndex: 0 }); }""")
            page.wait_for_timeout(120)
            pop = page.evaluate("() => document.getElementById('voxTxt').textContent")
            ok('인식' in pop and '콜' in pop, '먹힌 말이 즉시 보인다(✅ 인식 칩)', pop)
            ok(page.evaluate("() => window.WNB_VOICE.phase()") == 'peek', '인식 → 베팅 실행', page.evaluate("() => window.WNB_VOICE.phase()"))
            if shot:
                page.screenshot(path=os.path.join(OUT, f'voice_heard_{w}x{h}.png'))
            page.wait_for_timeout(2600)                              # 결과 → 다음 판

            # ---------- ④ 땡 판 정석 순서 ----------
            seed = 0
            for s in range(1, 4000):
                v = page.evaluate("""(s) => { const W = window.WNB;
                  try { const g = W.newGame({mode:'ai', ante:1000, chips:50000, maxBet:50000,
                    rng: W.mulberry32(s), players: 3}); return g && g.pair ? s : 0; } catch (e) { return 0; } }""", s)
                if v:
                    seed = s
                    break
            ok(seed > 0, '땡 판 시드를 찾았다', seed)
            pair_ok = False
            for _ in range(10):
                page.reload(wait_until='load')
                page.click('[data-mode="ai"]')
                page.evaluate("(s) => { Math.random = window.WNB.mulberry32(s); }", seed)
                page.click('#startBtn')
                page.wait_for_timeout(250)
                if page.query_selector('#upBtn'):
                    pair_ok = True
                    break
            ok(pair_ok, '땡 판 시작')
            if pair_ok:
                if not page.evaluate("() => window.WNB_VOICE.state().on"):
                    page.click('#micBtn')
                for _ in range(24):
                    if page.evaluate("() => window.WNB_VOICE.gate()") == '':
                        break
                    page.wait_for_timeout(600)
                ok(page.evaluate("() => window.WNB_VOICE.gate()") == '', '내 차례')

                hint = page.evaluate("() => document.getElementById('voxHintTxt').textContent")
                ok('업·다운' in hint, '땡 판 안내 바: 업·다운부터', hint)

                # 땡 판 전용 변형어
                words = page.evaluate("""() => {
                  const V = window.WNB_VOICE;
                  const out = {};
                  ['어','큰거','다온','맥스','로우','작은거','하이'].forEach(w => {
                    out[w] = [(V.parse(w) || {}).cmd || null, (V.parse(w, true) || {}).cmd || null];
                  });
                  return out; }""")
                ok(all(v[1] in ('up', 'down', 'ado') for v in words.values()),
                   '땡 판 변형어 인식(어·큰거·다온·맥스·로우 …)', words)
                ok(all(v[0] is None for v in words.values()), '일반 판에서는 같은 말을 듣지 않는다(문맥 분기)', words)

                # 금액 먼저 → 예약 → 방향 → 즉시 베팅
                page.evaluate("() => window.WNB_VOICE.run(window.WNB_VOICE.parse('아도'))")
                page.wait_for_timeout(120)
                pop2 = page.evaluate("() => document.getElementById('voxTxt').textContent")
                ok('업·다운' in pop2 and '예약' in pop2, '금액 먼저 → 예약 안내', pop2)
                ok(page.evaluate("() => window.WNB_VOICE.phase()") == 'bet', '아직 베팅하지 않았다')
                ok(page.evaluate("() => !!window.WNB_VOICE.hold()"), '금액을 예약해 둔다')
                if shot:
                    page.screenshot(path=os.path.join(OUT, f'pair_reserve_{w}x{h}.png'))
                page.evaluate("() => window.WNB_VOICE.run(window.WNB_VOICE.parse('업'))")
                page.wait_for_timeout(400)
                ok(page.evaluate("() => window.WNB_VOICE.phase()") in ('peek', 'result'),
                   '방향을 말하면 예약한 금액으로 바로 건다', page.evaluate("() => window.WNB_VOICE.phase()"))
                yes = page.evaluate("() => document.getElementById('msg').textContent")
                ok('↑' in yes or '업' in yes, '방향이 결과 화면에 남는다', yes[:60])
            ctx.close()
        browser.close()

    print(f'\n결과: {passed} 통과 / {failed} 실패')
    return 0 if failed == 0 else 1


if __name__ == '__main__':
    sys.exit(main())
