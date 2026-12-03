'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import SectionHead from './SectionHead';
import type { Lang } from '../lib/i18n';
import {
  HANGUL_WORDS, OS_GUIDES, CULTURE_CATS, CULTURE_CARDS, MIX_PRESETS, REGION_TIPS,
  NAME_SAMPLES, cardPoliteness, romanToHangul,
  composeSyllable, jamoPieces, isKo, pick,
  type Bilingual, type CultureCat
} from '../lib/hangul';

/**
 * ⌨️ 한글 자판 · K-팬 도우미 (#hangul)
 *  ① Hangul Block Lab — 자모 조각을 눌러 한 글자로 합치고, 다시 분해해 본다.
 *  ② 10초 한글 자판 — iPhone·Android·Windows·Mac 3단계 경로 + 한/영 전환 키.
 *  ③ K-컬처 문구 카드 — 민화·전통 / K-팬 응원 / 서울·한강. 복사 · 댓글에 넣기.
 *  ④ Live Mix Composer — 영어 문장 중간에 한글 칩을 넣고 원클릭 복사.
 *  · KR이면 한국어, 그 외 언어는 영어 UI(pick).
 *  · alert() 없음 — 모든 피드백은 인라인 + aria-live="polite".
 */

const STEPS: { id: string; no: string; label: Bilingual }[] = [
  { id: 'hangul-lab', no: '01', label: { ko: '레고 한글', en: 'Block lab' } },
  { id: 'hangul-keyboard', no: '02', label: { ko: '자판 10초', en: '10-sec keyboard' } },
  { id: 'hangul-culture', no: '03', label: { ko: '문화 문구', en: 'Culture phrases' } },
  { id: 'hangul-name', no: '04', label: { ko: '내 이름', en: 'Name in Hangul' } },
  { id: 'hangul-mix', no: '05', label: { ko: '섞어 쓰기', en: 'Live mix' } }
];

/** 클립보드 복사 — https가 아니거나 권한이 막히면 옛 방식으로 한 번 더. */
async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* 아래 폴백으로 */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

export default function HangulHelperSection({ lang }: { lang: Lang }) {
  const ko = isKo(lang);
  const T = useCallback((v: Bilingual) => pick(v, lang), [lang]);

  /* ── ① Block Lab ─────────────────────────────────────────────── */
  const [wordId, setWordId] = useState(HANGUL_WORDS[0].id);
  const [filled, setFilled] = useState<number[]>(() => HANGUL_WORDS[0].syllables.map(() => 0));
  const [split, setSplit] = useState<boolean[]>(() => HANGUL_WORDS[0].syllables.map(() => false));
  const [labMsg, setLabMsg] = useState('');

  const word = HANGUL_WORDS.find(w => w.id === wordId) ?? HANGUL_WORDS[0];
  const complete = filled.every((f, i) => f === word.syllables[i].jamo.length);
  const activeIdx = filled.findIndex((f, i) => f < word.syllables[i].jamo.length);
  const nextJamo = activeIdx >= 0 ? word.syllables[activeIdx].jamo[filled[activeIdx]] : '';
  const palette = jamoPieces(word);

  const selectWord = (id: string) => {
    const next = HANGUL_WORDS.find(w => w.id === id) ?? HANGUL_WORDS[0];
    setWordId(next.id);
    setFilled(next.syllables.map(() => 0));
    setSplit(next.syllables.map(() => false));
    setLabMsg('');
  };

  const tapJamo = (j: string) => {
    if (complete) return;
    if (activeIdx < 0) return;
    const need = word.syllables[activeIdx].jamo[filled[activeIdx]];
    if (j !== need) {
      setLabMsg(pick({
        ko: `지금은 ‘${need}’ 차례예요. 빛나는 조각을 눌러 보세요.`,
        en: `Next piece is ‘${need}’ — tap the glowing one.`
      }, lang));
      return;
    }
    setFilled(prev => {
      const next = prev.slice();
      next[activeIdx] = next[activeIdx] + 1;
      return next;
    });
    setLabMsg('');
  };

  const resetWord = () => {
    setFilled(word.syllables.map(() => 0));
    setSplit(word.syllables.map(() => false));
    setLabMsg('');
  };

  const toggleSplit = (i: number) => {
    setSplit(prev => prev.map((v, idx) => (idx === i ? !v : v)));
  };

  /** 한국어 발음 — Web Speech API(ko-KR). 비용 0, 미지원 브라우저는 문구로만 알린다. */
  const speak = (text: string, onFail: (msg: string) => void) => {
    try {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        onFail(pick({
          ko: '이 브라우저에는 음성 듣기가 없어요. 자판 앱의 듣기 기능을 써 보세요.',
          en: 'This browser has no voice playback — try your keyboard app’s listen feature.'
        }, lang));
        return;
      }
      const synth = window.speechSynthesis;
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ko-KR';
      u.rate = 0.85;
      const koVoice = synth.getVoices().find(v => (v.lang || '').toLowerCase().startsWith('ko'));
      if (koVoice) u.voice = koVoice;
      synth.cancel();
      synth.speak(u);
    } catch {
      onFail(pick({ ko: '음성을 재생하지 못했어요.', en: 'Could not play the voice.' }, lang));
    }
  };

  /* ── ② OS 탭 + 권역별 팁 ───────────────────────────────────────── */
  const [osId, setOsId] = useState(OS_GUIDES[0].id);
  const osGuide = OS_GUIDES.find(g => g.id === osId) ?? OS_GUIDES[0];
  const [regionId, setRegionId] = useState<string>(REGION_TIPS[0].id);

  /* ── ③ 문화 카드 ─────────────────────────────────────────────── */
  const [cat, setCat] = useState<CultureCat>('minhwa');
  const [copiedId, setCopiedId] = useState('');
  const [cardMsg, setCardMsg] = useState('');
  const cards = CULTURE_CARDS.filter(c => c.cat === cat);

  /* ── ④ 내 이름 한글 변환기 ───────────────────────────────────── */
  const [name, setName] = useState('');
  const [nameMsg, setNameMsg] = useState('');
  const [copiedName, setCopiedName] = useState(false);
  const hangulName = useMemo(() => romanToHangul(name), [name]);

  /* ── ⑤ 조합기 ────────────────────────────────────────────────── */
  const [mix, setMix] = useState('');
  const [mixMsg, setMixMsg] = useState('');
  const [copiedAll, setCopiedAll] = useState(false);
  const mixRef = useRef<HTMLTextAreaElement | null>(null);

  /** 커서 위치에 한글 칩을 끼워 넣는다(영어 문장 중간 삽입). */
  const insertAtCursor = (snippet: string) => {
    const el = mixRef.current;
    const start = el && typeof el.selectionStart === 'number' ? el.selectionStart : mix.length;
    const end = el && typeof el.selectionEnd === 'number' ? el.selectionEnd : start;
    const before = mix.slice(0, start);
    const after = mix.slice(end);
    const pad = before.length > 0 && !/[\s(]$/.test(before) && /^[A-Za-z0-9가-힣]/.test(snippet) ? ' ' : '';
    const next = (before + pad + snippet + after).slice(0, 300);
    setMix(next);
    setMixMsg('');
    requestAnimationFrame(() => {
      const t = mixRef.current;
      if (!t) return;
      const pos = Math.min(next.length, before.length + pad.length + snippet.length);
      t.focus();
      t.setSelectionRange(pos, pos);
    });
  };

  const copyCard = async (card: { id: string; ko: string }) => {
    const ok = await copyText(card.ko);
    setCopiedId(ok ? card.id : '');
    setCardMsg(ok
      ? pick({ ko: `‘${card.ko}’ 복사됨`, en: `Copied ‘${card.ko}’` }, lang)
      : pick({ ko: '복사가 막혔어요. 글자를 길게 눌러 직접 복사해 주세요.', en: 'Copy was blocked — long-press the text to copy it yourself.' }, lang));
    if (ok) {
      window.setTimeout(() => setCopiedId(prev => (prev === card.id ? '' : prev)), 2000);
    }
  };

  const addToComment = (text: string) => {
    insertAtCursor(text);
    setCardMsg(pick({
      ko: `‘${text}’를 댓글 입력창(05)에 넣었어요.`,
      en: `Added ‘${text}’ to the comment box (05).`
    }, lang));
  };

  const copyName = async () => {
    if (!hangulName) return;
    const ok = await copyText(hangulName);
    setCopiedName(ok);
    setNameMsg(ok
      ? pick({ ko: `‘${hangulName}’ 복사됨`, en: `Copied ‘${hangulName}’` }, lang)
      : pick({ ko: '복사가 막혔어요. 글자를 길게 눌러 직접 복사해 주세요.', en: 'Copy was blocked — long-press the text to copy it yourself.' }, lang));
    if (ok) window.setTimeout(() => setCopiedName(false), 2000);
  };

  const copyAll = async () => {
    if (!mix.trim()) {
      setMixMsg(pick({ ko: '먼저 문장을 써 보세요.', en: 'Write a line first.' }, lang));
      return;
    }
    const ok = await copyText(mix.trim());
    setCopiedAll(ok);
    setMixMsg(ok
      ? pick({ ko: '복사됨 — 붙여넣기만 하면 됩니다.', en: 'Copied! Just paste it.' }, lang)
      : pick({ ko: '복사가 막혔어요. 글자를 길게 눌러 직접 복사해 주세요.', en: 'Copy was blocked — long-press the text to copy it yourself.' }, lang));
    if (ok) window.setTimeout(() => setCopiedAll(false), 2000);
  };

  /* ── 언어를 바꾸면 앞서 남긴 안내 문구는 지운다(다른 언어 문장이 남지 않도록) */
  useEffect(() => {
    setLabMsg('');
    setCardMsg('');
    setNameMsg('');
    setMixMsg('');
    setCopiedId('');
    setCopiedName(false);
    setCopiedAll(false);
  }, [lang]);

  /* ── #hangul · ?tab=hangul 진입 시 이 섹션으로 ───────────────────
   * 페이지가 클라이언트에서 그려지므로 브라우저 기본 앵커 이동이 먹지 않는다.
   * 첫 진입은 즉시(딥링크가 반드시 도착하도록), 늦게 붙는 이미지로 위치가
   * 밀리면 한 번 더 부드럽게 맞춘다. 주소 해시가 바뀌면 그때는 부드럽게. */
  useEffect(() => {
    const wantsHangul = () => {
      const hash = window.location.hash.replace('#', '').toLowerCase();
      const tab = new URLSearchParams(window.location.search).get('tab')?.toLowerCase() ?? '';
      return hash === 'hangul' || tab === 'hangul';
    };
    const go = (smooth: boolean) => {
      if (!wantsHangul()) return;
      const el = document.getElementById('hangul');
      if (!el) return;
      el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
      el.focus({ preventScroll: true });
    };
    const onHash = () => go(true);
    const first = window.setTimeout(() => go(false), 200);
    const settle = window.setTimeout(() => go(true), 1000);
    window.addEventListener('hashchange', onHash);
    return () => {
      window.clearTimeout(first);
      window.clearTimeout(settle);
      window.removeEventListener('hashchange', onHash);
    };
  }, []);

  return (
    <section id="hangul" tabIndex={-1} className="scroll-mt-3 focus:outline-none">
      <SectionHead
        no="09"
        title={ko ? '한글 자판 · K-팬 도우미' : 'Hangul keyboard · K-fan helper'}
        desc={ko
          ? '레고처럼 자모를 합쳐 한 글자를 만들고, 10초 만에 휴대폰·PC에 한글 자판을 더하고, K-컬처 문구와 내 이름을 한글로 바꿔 댓글에 섞어 씁니다.'
          : 'Snap jamo into real letters, add a Korean keyboard in 10 seconds, and mix K-culture phrases — even your own name in Hangul — into your comments.'}
      />

      {/* 4단계 미니 안내 */}
      <nav aria-label={ko ? '한글 도우미 5단계' : 'Hangul helper, 5 steps'} className="grid grid-cols-2 md:grid-cols-5 gap-1.5">
        {STEPS.map(s => (
          <a
            key={s.id}
            href={`#${s.id}`}
            className="flex items-center gap-1.5 min-h-[44px] rounded-xl border border-neutral-200 bg-white px-2.5 py-2 hover:border-black hover:bg-black hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
          >
            <span translate="no" className="notranslate t-tag font-mono text-[#dc2626] shrink-0">{s.no}</span>
            <span className="t-tag text-left leading-tight">{T(s.label)}</span>
          </a>
        ))}
      </nav>

      {/* ══ ① Hangul Block Lab ═══════════════════════════════════ */}
      <div id="hangul-lab" className="scroll-mt-3 mt-2 rounded-2xl border border-neutral-200 bg-white p-3">
        <p className="t-tag uppercase text-[#dc2626] text-left">01 · HANGUL BLOCK LAB</p>
        <h3 className="t-card text-black text-left mt-0.5">
          {ko ? '레고처럼 합쳐지는 한글' : 'Hangul, snapped together like bricks'}
        </h3>
        <p className="t-sub text-gray-500 text-left mt-0.5">
          {ko
            ? '조각을 하나씩 눌러 보세요. 자음·모음·받침이 한 네모 안으로 모여 한 글자가 됩니다.'
            : 'Tap the pieces one by one — consonant, vowel and final gather into a single square and become a letter.'}
        </p>

        {/* 단어 고르기 */}
        <div className="flex gap-1.5 overflow-x-auto pb-1 mt-2 no-scrollbar">
          {HANGUL_WORDS.map(w => (
            <button
              key={w.id}
              type="button"
              translate="no"
              onClick={() => selectWord(w.id)}
              aria-pressed={w.id === wordId}
              className={`notranslate shrink-0 t-card rounded-xl px-3 py-1.5 border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                w.id === wordId
                  ? 'bg-black text-white border-black'
                  : 'bg-white text-neutral-600 border-neutral-200 hover:border-neutral-400 hover:text-black'
              }`}
            >
              {w.label}
            </button>
          ))}
        </div>

        {/* 조립 무대 */}
        <div className="mt-2 rounded-xl bg-neutral-50 border border-neutral-200 px-2 py-3">
          <div className="flex flex-wrap items-end justify-center gap-2">
            {word.syllables.map((syl, i) => {
              const done = filled[i];
              const fused = done === syl.jamo.length;
              const isSplit = fused && split[i];
              const isActive = i === activeIdx;
              return (
                <React.Fragment key={`${word.id}-${i}`}>
                  {i > 0 && (
                    <span aria-hidden translate="no" className="notranslate pb-6 t-sub text-gray-300">+</span>
                  )}
                  <div className="flex flex-col items-center gap-1">
                    <div
                      className={`relative grid place-items-center w-[70px] h-[78px] sm:w-[86px] sm:h-[96px] rounded-2xl border-2 transition-colors ${
                        fused
                          ? 'border-black bg-black'
                          : isActive
                            ? 'border-[#dc2626] bg-white'
                            : 'border-neutral-300 bg-white'
                      }`}
                    >
                      {fused && !isSplit ? (
                        <span
                          key={`${word.id}-${i}-fused`}
                          translate="no"
                          aria-label={`${syl.jamo.join(' + ')} = ${composeSyllable(syl.jamo)}`}
                          className="notranslate hangul-fuse text-white leading-none font-bold text-[length:calc(30px*var(--pi-scale))] sm:text-[length:calc(38px*var(--pi-scale))]"
                        >
                          {composeSyllable(syl.jamo)}
                        </span>
                      ) : (
                        <div className="flex flex-col items-center justify-center gap-[3px]">
                          {syl.jamo.map((j, k) => {
                            const on = k < done;
                            return (
                              <span
                                key={`${j}-${k}`}
                                translate="no"
                                aria-hidden
                                className={`notranslate hangul-tile grid place-items-center w-[42px] h-[19px] rounded-[5px] border text-[length:calc(12px*var(--pi-scale))] leading-none font-bold ${
                                  on
                                    ? 'bg-black text-white border-black'
                                    : k === done
                                      ? 'bg-white text-neutral-300 border-[#dc2626] border-dashed'
                                      : 'bg-white text-neutral-200 border-neutral-200 border-dashed'
                                }`}
                              >
                                {j}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <span translate="no" className="notranslate t-tag font-mono text-gray-400 leading-none">
                      {syl.roman}
                    </span>

                    {fused && (
                      <button
                        type="button"
                        onClick={() => toggleSplit(i)}
                        aria-pressed={isSplit}
                        className="t-tag text-gray-400 hover:text-[#dc2626] underline decoration-dotted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] rounded"
                      >
                        {isSplit
                          ? (ko ? '합치기' : 'Join')
                          : (ko ? '분해' : 'Split')}
                      </button>
                    )}
                  </div>
                </React.Fragment>
              );
            })}
          </div>

          {/* 지금 조각 순서 */}
          {!complete && (
            <div className="mt-2 flex items-center justify-center gap-1.5 flex-wrap" aria-hidden>
              <span className="t-tag uppercase text-gray-400">{ko ? '순서' : 'ORDER'}</span>
              {word.syllables.map((syl, i) =>
                syl.jamo.map((j, k) => (
                  <span
                    key={`o-${i}-${k}`}
                    translate="no"
                    className={`notranslate t-tag font-bold rounded px-1.5 py-0.5 ${
                      filled[i] > k
                        ? 'bg-neutral-200 text-neutral-500'
                        : i === activeIdx && k === filled[i]
                          ? 'bg-[#dc2626] text-white'
                          : 'bg-white text-neutral-300 border border-neutral-200'
                    }`}
                  >
                    {j}
                  </span>
                ))
              )}
            </div>
          )}
        </div>

        {/* 자모 조각 버튼 */}
        <div className="mt-2">
          <p className="t-tag uppercase text-gray-400 text-left mb-1">{ko ? '조각을 눌러 쌓기' : 'TAP THE PIECES'}</p>
          <div className="flex flex-wrap gap-1.5">
            {palette.map(j => {
              const glow = !complete && j === nextJamo;
              const used = complete;
              return (
                <button
                  key={j}
                  type="button"
                  translate="no"
                  onClick={() => tapJamo(j)}
                  disabled={complete}
                  aria-label={ko ? `${j} 조각 놓기` : `Place piece ${j}`}
                  className={`notranslate shrink-0 min-w-[44px] min-h-[44px] rounded-xl border-2 t-card font-bold transition-all active:scale-95 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                    glow
                      ? 'bg-[#dc2626] text-white border-[#dc2626] shadow-sm'
                      : used
                        ? 'bg-white text-neutral-400 border-neutral-200'
                        : 'bg-white text-black border-neutral-300 hover:border-black'
                  }`}
                >
                  {j}
                </button>
              );
            })}
            <button
              type="button"
              onClick={resetWord}
              className="shrink-0 min-h-[44px] rounded-xl border border-neutral-200 px-2.5 t-tag text-neutral-500 hover:border-black hover:text-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
            >
              ↺ {ko ? '다시' : 'Reset'}
            </button>
          </div>
        </div>

        <div aria-live="polite" role="status" className="min-h-[18px]">
          {labMsg && <p className="t-tag text-[#dc2626] text-left mt-1">{labMsg}</p>}
        </div>

        {/* 완성 패널 */}
        {complete && (
          <div className="mt-2 rounded-xl border-l-[3px] border-[#dc2626] bg-neutral-50 px-3 py-2.5 text-left">
            <div className="flex items-baseline justify-between gap-2">
              <p translate="no" className="notranslate text-black font-bold text-[length:calc(22px*var(--pi-scale))] leading-none">
                {word.label}
              </p>
              <p translate="no" className="notranslate t-tag font-mono text-[#dc2626]">{word.roman}</p>
            </div>
            <p className="t-body text-neutral-700 mt-1.5">{T(word.meaning)}</p>
            <p className="t-tag text-gray-500 mt-1">{T(word.note)}</p>
            <div className="flex items-center gap-2 mt-2">
              <button
                type="button"
                onClick={() => speak(word.label, setLabMsg)}
                className="t-tag rounded-lg border border-neutral-300 px-2.5 py-1.5 text-neutral-600 hover:border-[#dc2626] hover:text-[#dc2626] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
              >
                🔊 {ko ? '발음 듣기' : 'Hear it'}
              </button>
              <button
                type="button"
                onClick={resetWord}
                className="t-tag rounded-lg bg-black text-white px-2.5 py-1.5 hover:bg-[#dc2626] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
              >
                ↺ {ko ? '다시 만들기' : 'Build again'}
              </button>
            </div>
          </div>
        )}

        {/* 한/영 섞어쓰기 원리 */}
        <div className="mt-2 bg-white border border-neutral-200 rounded-xl px-3 py-2.5 text-left">
          <p className="t-tag uppercase text-[#dc2626]">
            {ko ? '한국인은 한 문장에 영어와 한글을 어떻게 섞나?' : 'How do Koreans mix English and Hangul in one line?'}
          </p>
          <p className="t-body text-neutral-700 mt-1">
            {ko
              ? '한국인은 문장을 다 쓴 뒤 번역하지 않습니다. 영문 자판과 한글 자판을 문장 중간에 바꿔 끼우죠. 감정이 실린 말(대박!, 진짜?)은 한글로, 정보는 영어로 두는 식입니다. 두 문자 사이에 띄어쓰기만 지키면 한 줄에 섞여도 자연스럽습니다.'
              : 'Koreans rarely translate a finished sentence. They flip the input mode mid-sentence: feeling stays Korean (“대박!”), information stays English. Keep a space at the seam and both scripts read naturally on one line.'}
          </p>
          <ul className="mt-1.5 space-y-1">
            {[
              { ko: '① 한 글자 = 한 블록 — 자음·모음·받침이 한 네모에 들어간다.', en: '① One letter = one block — consonant, vowel and final share a square.' },
              { ko: '② 감정은 한글, 정보는 영어 — “대박”은 번역하면 힘이 빠진다.', en: '② Feeling in Korean, facts in English — “daebak” loses its punch once translated.' },
              { ko: '③ 경계엔 띄어쓰기 한 칸 — 붙여 쓰면 로마자와 한글이 한 덩어리로 보인다.', en: '③ One space at the seam — otherwise the two scripts merge into one blob.' }
            ].map((line, i) => (
              <li key={i} className="t-tag text-neutral-600">{T(line)}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* ══ ② 10초 한글 자판 ══════════════════════════════════════ */}
      <div id="hangul-keyboard" className="scroll-mt-3 mt-2 rounded-2xl border border-neutral-200 bg-white p-3">
        <p className="t-tag uppercase text-[#dc2626] text-left">02 · KEYBOARD IN 10 SECONDS</p>
        <h3 className="t-card text-black text-left mt-0.5">
          {ko ? '10초 한글 자판 추가 & 전환 키' : 'Add a Korean keyboard in 10 seconds'}
        </h3>
        <p className="t-sub text-gray-500 text-left mt-0.5">
          {ko
            ? '쓰는 기기를 고르면 3단계 경로가 나옵니다. 설치할 앱은 없습니다 — 설정에 한국어를 더하면 끝.'
            : 'Pick your device for the 3-step path. Nothing to install — just add Korean in Settings.'}
        </p>

        <div
          role="tablist"
          aria-label={ko ? '기기 선택' : 'Choose your device'}
          className="flex gap-1.5 overflow-x-auto pb-1 mt-2 no-scrollbar"
        >
          {OS_GUIDES.map(g => (
            <button
              key={g.id}
              type="button"
              role="tab"
              id={`hangul-tab-${g.id}`}
              aria-selected={g.id === osId}
              aria-controls={`hangul-panel-${g.id}`}
              onClick={() => setOsId(g.id)}
              className={`shrink-0 flex items-center gap-1.5 min-h-[44px] rounded-xl px-3 t-tag border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                g.id === osId
                  ? 'bg-black text-white border-black'
                  : 'bg-white text-neutral-600 border-neutral-200 hover:border-neutral-400 hover:text-black'
              }`}
            >
              <span aria-hidden className="text-[length:calc(14px*var(--pi-scale))] leading-none">{g.icon}</span>
              <span translate="no" className="notranslate">{g.label}</span>
            </button>
          ))}
        </div>

        <div
          role="tabpanel"
          id={`hangul-panel-${osGuide.id}`}
          aria-labelledby={`hangul-tab-${osGuide.id}`}
          className="mt-2 rounded-xl bg-neutral-50 border border-neutral-200 px-3 py-2.5 text-left"
        >
          <ol className="space-y-1.5">
            {osGuide.steps.map((step, i) => (
              <li key={i} className="flex items-start gap-2">
                <span translate="no" className="notranslate shrink-0 w-5 h-5 rounded-full bg-black text-white grid place-items-center t-tag leading-none mt-0.5">
                  {i + 1}
                </span>
                <span className="t-body text-neutral-700">{T(step)}</span>
              </li>
            ))}
          </ol>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="t-tag uppercase text-gray-400">{ko ? '한/영 전환' : 'SWITCH'}</span>
            <kbd translate="no" className="notranslate t-tag font-mono bg-black text-white rounded-md px-2 py-0.5">
              {osGuide.key}
            </kbd>
          </div>
          <p className="t-tag text-neutral-600 mt-1">{T(osGuide.toggle)}</p>
          <p className="t-tag text-gray-400 mt-1">💡 {T(osGuide.tip)}</p>
        </div>

        {/* 권역별 맞춤 팁 — 중국어권 · 일본어권 · 아랍권 */}
        <div className="mt-2">
          <p className="t-tag uppercase text-gray-400 text-left mb-1">
            {ko ? '권역별 맞춤 팁' : 'TIPS BY REGION'}
          </p>
          <div className="space-y-1">
            {REGION_TIPS.map(tip => {
              const open = regionId === tip.id;
              return (
                <div key={tip.id} className={`rounded-xl border bg-white transition-colors ${open ? 'border-black' : 'border-neutral-200'}`}>
                  <button
                    type="button"
                    onClick={() => setRegionId(open ? '' : tip.id)}
                    aria-expanded={open}
                    aria-controls={`hangul-region-${tip.id}`}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-left rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <span aria-hidden>{tip.icon}</span>
                      <span className="t-tag text-black truncate">{T(tip.label)}</span>
                    </span>
                    <span aria-hidden className={`t-tag text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`}>▾</span>
                  </button>
                  {open && (
                    <div id={`hangul-region-${tip.id}`} className="px-3 pb-2.5">
                      <p className="t-body text-[#dc2626]">{T(tip.headline)}</p>
                      <ul className="mt-1 space-y-1">
                        {tip.lines.map((line, i) => (
                          <li key={i} className="t-tag text-neutral-600 leading-snug">· {T(line)}</li>
                        ))}
                      </ul>
                      <p className="t-tag text-gray-400 mt-1.5">
                        {ko ? '키' : 'KEY'}:{' '}
                        <kbd translate="no" className="notranslate font-mono bg-neutral-100 rounded px-1 py-0.5 text-neutral-600">{tip.key}</kbd>
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ══ ③ K-컬처 문구 카드 ════════════════════════════════════ */}
      <div id="hangul-culture" className="scroll-mt-3 mt-2 rounded-2xl border border-neutral-200 bg-white p-3">
        <p className="t-tag uppercase text-[#dc2626] text-left">03 · CULTURE PHRASE CARDS</p>
        <h3 className="t-card text-black text-left mt-0.5">
          {ko ? 'K-컬처 문구 · 문화 해설 카드' : 'K-culture phrases, explained'}
        </h3>
        <p className="t-sub text-gray-500 text-left mt-0.5">
          {ko
            ? '한글 + 로마자 발음 + 뉘앙스 + 존댓말/반말 한 줄. 🔊로 발음을 듣고, [복사]하거나 [댓글에 넣기]로 05 입력창에 바로 넣으세요.'
            : 'Hangul + romanization + nuance + one line on polite vs casual. Tap 🔊 to hear it, copy it, or drop it into the composer in 05.'}
        </p>

        <div className="flex gap-1.5 overflow-x-auto pb-1 mt-2 no-scrollbar" role="group" aria-label={ko ? '문구 카테고리' : 'Phrase categories'}>
          {CULTURE_CATS.map(c => (
            <button
              key={c.id}
              type="button"
              onClick={() => { setCat(c.id); setCardMsg(''); }}
              aria-pressed={cat === c.id}
              className={`shrink-0 flex items-center gap-1.5 min-h-[44px] rounded-xl px-3 t-tag border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                cat === c.id
                  ? 'bg-[#dc2626] text-white border-[#dc2626]'
                  : 'bg-white text-neutral-600 border-neutral-200 hover:border-neutral-400 hover:text-black'
              }`}
            >
              <span aria-hidden>{c.icon}</span>
              {T(c.label)}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 mt-2">
          {cards.map(card => (
            <article key={card.id} className="rounded-xl border border-neutral-200 bg-white px-3 py-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <p translate="no" className="notranslate text-black font-bold text-[length:calc(19px*var(--pi-scale))] leading-tight">
                  {card.ko}
                </p>
                <p translate="no" className="notranslate t-tag font-mono text-gray-400 shrink-0">{card.roman}</p>
              </div>
              <p className="t-tag text-neutral-600 mt-1 leading-snug">{T(card.nuance)}</p>
              <p className="t-tag text-gray-500 mt-1 leading-snug border-t border-neutral-100 pt-1">
                <span aria-hidden>💬 </span>{T(cardPoliteness(card.id))}
              </p>
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                <button
                  type="button"
                  onClick={() => speak(card.ko, setCardMsg)}
                  aria-label={ko ? `‘${card.ko}’ 발음 듣기` : `Hear ‘${card.ko}’`}
                  className="t-tag rounded-lg border border-neutral-300 px-2 py-1 text-neutral-600 hover:border-[#dc2626] hover:text-[#dc2626] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                >
                  <span aria-hidden>🔊</span> {ko ? '듣기' : 'Hear'}
                </button>
                <button
                  type="button"
                  onClick={() => void copyCard(card)}
                  aria-label={ko ? `‘${card.ko}’ 복사` : `Copy ‘${card.ko}’`}
                  className={`t-tag rounded-lg border px-2 py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                    copiedId === card.id
                      ? 'bg-black text-white border-black'
                      : 'border-neutral-300 text-neutral-600 hover:border-black hover:text-black'
                  }`}
                >
                  {copiedId === card.id ? (ko ? '복사됨' : 'Copied!') : (ko ? '복사' : 'Copy')}
                </button>
                <button
                  type="button"
                  onClick={() => addToComment(card.ko)}
                  aria-label={ko ? `‘${card.ko}’를 댓글에 넣기` : `Add ‘${card.ko}’ to the comment`}
                  className="t-tag rounded-lg bg-[#dc2626] text-white px-2 py-1 hover:bg-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
                >
                  {ko ? '댓글에 넣기' : 'Add to comment'}
                </button>
              </div>
            </article>
          ))}
        </div>

        <div aria-live="polite" role="status" className="min-h-[18px]">
          {cardMsg && <p className="t-tag text-[#dc2626] text-left mt-1">{cardMsg}</p>}
        </div>
      </div>

      {/* ══ ④ 내 이름 한글 변환기 ══════════════════════════════════ */}
      <div id="hangul-name" className="scroll-mt-3 mt-2 rounded-2xl border border-neutral-200 bg-white p-3">
        <p className="t-tag uppercase text-[#dc2626] text-left">04 · NAME IN HANGUL</p>
        <h3 className="t-card text-black text-left mt-0.5">
          {ko ? '내 이름, 한글로' : 'Your name, in Hangul'}
        </h3>
        <p className="t-sub text-gray-500 text-left mt-0.5">
          {ko
            ? '로마자 이름을 넣으면 한글 음차로 바꿔 줍니다. 인터넷 없이 바로 동작하고, 복사하거나 05 조합기에 넣어 첫 댓글에 쓸 수 있어요.'
            : 'Type your name in Latin letters and get its Hangul reading — works offline. Copy it, or drop it into the composer below for your first comment.'}
        </p>

        <label className="block mt-2">
          <span className="block t-tag uppercase text-gray-400 text-left mb-1">
            {ko ? '이름 (로마자)' : 'YOUR NAME (LATIN)'}
          </span>
          <input
            value={name}
            onChange={e => { setName(e.target.value.slice(0, 30)); setNameMsg(''); setCopiedName(false); }}
            maxLength={30}
            type="text"
            autoComplete="off"
            spellCheck={false}
            placeholder={ko ? '예: Hans' : 'e.g. Hans'}
            aria-label={ko ? '한글로 바꿀 이름 입력' : 'Name to convert into Hangul'}
            className="w-full bg-neutral-50 border border-neutral-300 rounded-lg t-body text-black placeholder-neutral-400 outline-none px-2.5 py-2.5 focus:bg-white focus:border-black focus:ring-2 focus:ring-black/10"
          />
        </label>

        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
          <span className="t-tag uppercase text-gray-400">{ko ? '예시' : 'TRY'}</span>
          {NAME_SAMPLES.map(n => (
            <button
              key={n}
              type="button"
              translate="no"
              onClick={() => { setName(n); setNameMsg(''); setCopiedName(false); }}
              className="notranslate t-tag rounded-full bg-neutral-100 text-neutral-600 px-2.5 py-1 hover:bg-black hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
            >
              {n}
            </button>
          ))}
        </div>

        <div className="mt-2 rounded-xl bg-neutral-50 border border-neutral-200 px-3 py-3 min-h-[64px] grid place-items-center text-center">
          {hangulName ? (
            <p translate="no" className="notranslate text-black font-bold text-[length:calc(26px*var(--pi-scale))] leading-tight break-all">
              {hangulName}
            </p>
          ) : (
            <p className="t-body text-neutral-400">
              {ko ? '이름을 입력하면 여기에 한글로 나옵니다.' : 'Type a name — its Hangul reading appears here.'}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 mt-2">
          <button
            type="button"
            onClick={() => speak(hangulName, setNameMsg)}
            disabled={!hangulName}
            aria-label={ko ? '이름 발음 듣기' : 'Hear the name'}
            className="t-tag rounded-lg border border-neutral-300 px-2.5 py-1.5 text-neutral-600 hover:border-[#dc2626] hover:text-[#dc2626] disabled:opacity-40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
          >
            <span aria-hidden>🔊</span> {ko ? '발음 듣기' : 'Hear it'}
          </button>
          <button
            type="button"
            onClick={() => void copyName()}
            disabled={!hangulName}
            aria-label={ko ? '한글 이름 복사' : 'Copy the Hangul name'}
            className={`t-tag rounded-lg border px-2.5 py-1.5 disabled:opacity-40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${copiedName ? 'bg-black text-white border-black' : 'border-neutral-300 text-neutral-600 hover:border-black hover:text-black'}`}
          >
            {copiedName ? (ko ? '복사됨' : 'Copied!') : (ko ? '복사' : 'Copy')}
          </button>
          <button
            type="button"
            onClick={() => { addToComment(hangulName); setNameMsg(pick({ ko: `‘${hangulName}’를 댓글 입력창(05)에 넣었어요.`, en: `Added ‘${hangulName}’ to the comment box (05).` }, lang)); }}
            disabled={!hangulName}
            aria-label={ko ? '한글 이름을 댓글에 넣기' : 'Add the Hangul name to the comment'}
            className="t-tag rounded-lg bg-[#dc2626] text-white px-2.5 py-1.5 hover:bg-black disabled:opacity-40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
          >
            {ko ? '댓글에 넣기' : 'Add to comment'}
          </button>
        </div>

        <div aria-live="polite" role="status" className="min-h-[18px]">
          {nameMsg && <p className="t-tag text-[#dc2626] text-left mt-1">{nameMsg}</p>}
        </div>

        <p className="t-tag text-gray-400 text-left mt-0.5">
          {ko
            ? '규칙 기반 근사 변환입니다 — 같은 이름도 표기가 갈릴 수 있어요(예: Sofia → 소피아/소피야).'
            : 'A rule-based approximation — spellings can vary (Sofia → 소피아 / 소피야).'}
        </p>
      </div>

      {/* ══ ⑤ 한·영 믹스 댓글 조합기 ══════════════════════════════ */}
      <div id="hangul-mix" className="scroll-mt-3 mt-2 rounded-2xl border border-neutral-200 bg-white p-3">
        <p className="t-tag uppercase text-[#dc2626] text-left">05 · LIVE MIX COMPOSER</p>
        <h3 className="t-card text-black text-left mt-0.5">
          {ko ? '한·영 믹스 댓글 조합기' : 'English + Korean comment composer'}
        </h3>
        <p className="t-sub text-gray-500 text-left mt-0.5">
          {ko
            ? '영어로 쓰다가 한글 칩을 누르면 커서 자리에 바로 들어갑니다. [전체 복사]로 원클릭 복사.'
            : 'Write in English, then tap a Korean chip — it lands at your cursor. One tap to copy the whole line.'}
        </p>

        <div className="flex gap-1.5 overflow-x-auto pb-1 mt-2 no-scrollbar" role="group" aria-label={ko ? '한국어 칩' : 'Korean chips'}>
          {CULTURE_CARDS.map(c => (
            <button
              key={`chip-${c.id}`}
              type="button"
              translate="no"
              onClick={() => insertAtCursor(c.ko)}
              aria-label={ko ? `‘${c.ko}’ 넣기` : `Insert ‘${c.ko}’`}
              className="notranslate shrink-0 min-h-[44px] rounded-full border border-neutral-300 bg-white px-3 t-tag text-black hover:border-[#dc2626] hover:text-[#dc2626] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
            >
              {c.ko}
            </button>
          ))}
        </div>

        <label className="block mt-2">
          <span className="block t-tag uppercase text-gray-400 text-left mb-1">{ko ? '댓글' : 'YOUR COMMENT'}</span>
          <textarea
            ref={mixRef}
            value={mix}
            onChange={e => { setMix(e.target.value.slice(0, 300)); setMixMsg(''); }}
            maxLength={300}
            rows={3}
            placeholder={ko
              ? '예: This stage was 대박! 진짜 멋져요 🙌'
              : 'e.g. This stage was 대박! 진짜 멋져요 🙌'}
            aria-label={ko ? '한·영 믹스 댓글 입력창' : 'English–Korean comment box'}
            className="w-full bg-neutral-50 border border-neutral-300 rounded-lg t-body text-black placeholder-neutral-400 outline-none p-2.5 h-20 resize-y focus:bg-white focus:border-black focus:ring-2 focus:ring-black/10"
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-2 mt-2">
          <p translate="no" className="notranslate t-tag text-gray-400">
            {mix.length} / 300
          </p>
          <div className="flex items-center gap-1.5">
            {copiedAll && (
              <span aria-hidden translate="no" className="notranslate t-tag bg-black text-white rounded-full px-2 py-1">
                {ko ? '복사됨' : 'Copied!'}
              </span>
            )}
            <button
              type="button"
              onClick={() => { setMix(''); setMixMsg(''); setCopiedAll(false); mixRef.current?.focus(); }}
              className="t-tag rounded-lg border border-neutral-300 px-2.5 py-2 text-neutral-600 hover:border-black hover:text-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
            >
              {ko ? '지우기' : 'Clear'}
            </button>
            <button
              type="button"
              onClick={() => void copyAll()}
              className="t-btn rounded-lg bg-[#dc2626] text-white px-4 py-2.5 hover:bg-black transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
            >
              {ko ? '전체 복사' : 'Copy all'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
          <span className="t-tag uppercase text-gray-400">{ko ? '예시' : 'TRY'}</span>
          {MIX_PRESETS.map(p => (
            <button
              key={p.id}
              type="button"
              translate="no"
              onClick={() => { setMix(p.text); setMixMsg(''); }}
              className="notranslate t-tag rounded-full bg-neutral-100 text-neutral-600 px-2.5 py-1 hover:bg-black hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
            >
              {p.text}
            </button>
          ))}
        </div>

        <div aria-live="polite" role="status" className="min-h-[18px]">
          {mixMsg && <p className="t-tag text-[#dc2626] text-left mt-1">{mixMsg}</p>}
        </div>
      </div>
    </section>
  );
}
