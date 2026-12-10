'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import SectionHead from './SectionHead';
import { ui, type Lang } from '../lib/i18n';
import {
  HANGUL_WORDS, OS_GUIDES, CULTURE_CATS, CULTURE_CARDS, MIX_PRESETS, REGION_TIPS,
  NAME_SAMPLES, cardPoliteness, generateNames,
  composeSyllable, romanizeSyllable, jamoPieces, isKo, pick,
  CHO_LIST, JUNG_LIST, JONG_LIST,
  type Bilingual, type CultureCat
} from '../lib/hangul';

/**
 * ⌨️ 한글 자판 · K-팬 도우미 (#hangul)
 *  · 상단 5개 탭 중 고른 1개만 그 자리에 그린다(세로로 늘어놓지 않는다).
 *  · 해설·원리는 ‘자세히’ 토글로 접어 두고, 기본 화면은 입력 + 실행 버튼만.
 *  · alert() 없음 — 모든 피드백은 인라인 + aria-live="polite".
 */

type TabId = 'lab' | 'kbd' | 'culture' | 'name' | 'mix';

const TABS: { id: TabId; no: string; anchor: string; icon: string; label: Bilingual }[] = [
  { id: 'lab', no: '01', anchor: 'hangul-lab', icon: '🧱', label: { ko: '레고', en: 'Blocks' } },
  { id: 'kbd', no: '02', anchor: 'hangul-keyboard', icon: '⌨️', label: { ko: '자판', en: 'Keys' } },
  { id: 'culture', no: '03', anchor: 'hangul-culture', icon: '💬', label: { ko: '문구', en: 'Phrases' } },
  { id: 'name', no: '04', anchor: 'hangul-name', icon: '🪪', label: { ko: '이름', en: 'Name' } },
  { id: 'mix', no: '05', anchor: 'hangul-mix', icon: '✍️', label: { ko: '섞기', en: 'Mix' } }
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

/* ────────────────────────────────────────────────────────────────
 * 큰 글씨 · 소장 카드 (Canvas → PNG)
 *  · 식당·카페·택시에서 현지인에게 그대로 보여 주거나, 여행 기록으로
 *    사진첩에 남길 수 있는 한지 바탕 카드 한 장을 그린다.
 *  · 1080×1440 PNG · 먹색 이중 테 · 한글 크게 + 로마자 발음 + 뜻 + hangang.pi
 *  · 외부 라이브러리 없음 — Canvas 2D만 쓴다(번들 증가 0).
 * ──────────────────────────────────────────────────────────────── */
const CARD_FONT = '"Noto Sans KR","Noto Sans CJK KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';

type CardSpec = { ko: string; roman: string; meaning: string };

/** 카드 섬유 결을 매번 같은 자리에 그리기 위한 고정 시드 난수. */
function cardRandom() {
  let seed = 20261208;
  return () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
}

/** 공백 위치 중 가운데에 가장 가까운 곳에서 두 줄로 나눈니다. */
function splitTwo(text: string): string[] {
  const mid = text.length / 2;
  let at = -1;
  let best = Infinity;
  for (let i = 1; i < text.length; i += 1) {
    if (text[i] !== ' ') continue;
    const diff = Math.abs(i - mid);
    if (diff < best) {
      best = diff;
      at = i;
    }
  }
  if (at < 0) return [text];
  return [text.slice(0, at).trim(), text.slice(at + 1).trim()].filter(Boolean);
}

/** 폭에 맞는 글자 크기 — 300px부터 4px씩 줄여 내려간다. */
function fitCardSize(ctx: CanvasRenderingContext2D, lines: string[], maxWidth: number, start: number): number {
  let size = start;
  for (; size > 84; size -= 4) {
    ctx.font = `700 ${size}px ${CARD_FONT}`;
    if (lines.every(line => ctx.measureText(line).width <= maxWidth)) break;
  }
  return size;
}

/** 한지·먹선 카드 한 장을 그려 캔버스로 돌려준다. */
function drawCard(spec: CardSpec, labels: { meaning: string; say: string }): HTMLCanvasElement {
  const W = 1080;
  const H = 1440;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas unavailable');

  /* ① 한지 바탕 — 섬유 결을 옅게 깔고 이중 먹 테를 두른다. */
  ctx.fillStyle = '#F7F1E3';
  ctx.fillRect(0, 0, W, H);
  const rnd = cardRandom();
  ctx.lineWidth = 1;
  for (let i = 0; i < 460; i += 1) {
    const x = rnd() * W;
    const y = rnd() * H;
    const len = 10 + rnd() * 80;
    ctx.strokeStyle = rnd() > 0.5 ? 'rgba(118,98,62,0.06)' : 'rgba(118,98,62,0.035)';
    ctx.beginPath();
    if (rnd() > 0.5) {
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y);
    } else {
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + len);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = '#1C1A17';
  ctx.lineWidth = 4;
  ctx.strokeRect(44, 44, W - 88, H - 88);
  ctx.strokeStyle = 'rgba(28,26,23,0.32)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(64, 64, W - 128, H - 128);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  /* ② 머리글 */
  ctx.fillStyle = '#6B6459';
  ctx.font = `600 26px ${CARD_FONT}`;
  ctx.fillText('HANGANG · K-CULTURE PASS', W / 2, 172);

  /* ③ 큰 한글 — 한 줄에 안 들어가면 가운데서 두 줄로 나눈다. */
  const safe = spec.ko.trim() || '—';
  ctx.font = `700 200px ${CARD_FONT}`;
  const lines = ctx.measureText(safe).width <= 840 ? [safe] : splitTwo(safe);
  const size = fitCardSize(ctx, lines, 840, lines.length === 1 ? 300 : 240);
  const lineH = size * 1.14;
  const blockCenter = 600;
  const firstY = blockCenter - ((lines.length - 1) * lineH) / 2;
  ctx.fillStyle = '#101010';
  ctx.font = `700 ${size}px ${CARD_FONT}`;
  lines.forEach((line, i) => ctx.fillText(line, W / 2, firstY + i * lineH));
  const afterBig = firstY + (lines.length - 1) * lineH;

  /* ④ 로마자 발음 */
  const romanY = Math.min(afterBig + 132, 940);
  ctx.fillStyle = '#8A8172';
  ctx.font = `600 24px ${CARD_FONT}`;
  ctx.fillText(labels.say.toUpperCase(), W / 2, romanY - 46);
  ctx.fillStyle = '#4A453D';
  ctx.font = `500 46px ${CARD_FONT}`;
  ctx.fillText(spec.roman || '—', W / 2, romanY);

  /* ⑤ 짧은 선 하나, 그 다음 뜻 */
  ctx.strokeStyle = 'rgba(28,26,23,0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 64, romanY + 54);
  ctx.lineTo(W / 2 + 64, romanY + 54);
  ctx.stroke();

  ctx.fillStyle = '#8A8172';
  ctx.font = `600 24px ${CARD_FONT}`;
  ctx.fillText(labels.meaning.toUpperCase(), W / 2, romanY + 112);

  ctx.fillStyle = '#3C3830';
  ctx.font = `400 34px ${CARD_FONT}`;
  const words = spec.meaning.split(/\s+/).filter(Boolean);
  const rows: string[] = [];
  let cur = '';
  for (const word of words) {
    const next = cur ? `${cur} ${word}` : word;
    if (ctx.measureText(next).width > 780 && cur) {
      rows.push(cur);
      cur = word;
    } else {
      cur = next;
    }
  }
  if (cur) rows.push(cur);
  rows.slice(0, 3).forEach((row, i) => ctx.fillText(row, W / 2, romanY + 168 + i * 48));

  /* ⑥ 낙관 한 칸 + hangang.pi */
  ctx.save();
  ctx.translate(W / 2, 1246);
  ctx.fillStyle = '#1C1A17';
  ctx.fillRect(-33, -33, 66, 66);
  ctx.fillStyle = '#F7F1E3';
  ctx.font = `700 34px ${CARD_FONT}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('한', 0, 2);
  ctx.restore();

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#1C1A17';
  ctx.font = `600 34px ${CARD_FONT}`;
  ctx.fillText('hangang.pi', W / 2, 1322);

  return canvas;
}

/** 캔버스 → PNG 다운로드. 파일명은 카드의 한글을 쓰고, 실패하면 onFail로 알린다. */
function downloadCard(canvas: HTMLCanvasElement, name: string, onFail: () => void) {
  canvas.toBlob(blob => {
    if (!blob) {
      onFail();
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hangang-${name}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
  }, 'image/png');
}

/** 큰 글씨 화면의 글자 크기 — 화면 폭·높이에 꽉 차게. 낱말(띄어쓰기)은 쪼개지 않는다. */
function bigFontSize(text: string): number {
  const vw = typeof window === 'undefined' ? 390 : window.innerWidth;
  const vh = typeof window === 'undefined' ? 844 : window.innerHeight;
  const maxW = Math.min(vw - 32, 980);
  const maxH = Math.max(140, vh * 0.44);
  const chars = Math.max(1, [...text.replace(/\s+/g, '')].length);
  const lines = /\s/.test(text) && chars > 3 ? 2 : 1;
  const perLine = Math.ceil(chars / lines);
  const byWidth = Math.floor((maxW / perLine) * 0.98);
  const byHeight = Math.floor(maxH / lines);
  return Math.max(56, Math.min(byWidth, byHeight, 300));
}

/** 작은 토글 — 접힌 해설을 펼치는 버튼. */
function MoreToggle({ open, onClick, ko }: { open: boolean; onClick: () => void; ko: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      className="t-tag text-gray-500 hover:text-black underline decoration-dotted underline-offset-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
    >
      {open ? (ko ? '접기' : 'Less') : (ko ? '자세히' : 'More')}
    </button>
  );
}

export default function HangulHelperSection({ lang, nested }: { lang: Lang; nested?: boolean }) {
  const ko = isKo(lang);
  const T = useCallback((v: Bilingual) => pick(v, lang), [lang]);

  const [tab, setTab] = useState<TabId>('lab');

  /* ── 공통 피드백(복사·음성 안내) ─────────────────────────────── */
  const [msg, setMsg] = useState('');
  const [copied, setCopied] = useState('');

  /* ── 03 문구 · 04 이름 공용 — 큰 글씨 모달 · PNG 카드 ────── */
  const [bigCard, setBigCard] = useState<CardSpec | null>(null);
  const [cardMsg, setCardMsg] = useState('');

  const saveCard = (spec: CardSpec) => {
    try {
      const canvas = drawCard(spec, { meaning: ui('cardMeaning', lang), say: ui('cardSay', lang) });
      const slug = spec.ko.trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'hangang';
      downloadCard(canvas, slug, () => setCardMsg(ui('cardFailed', lang)));
      setCardMsg(ui('cardSaved', lang));
    } catch {
      setCardMsg(ui('cardFailed', lang));
    }
  };

  /* 큰 글씨 모달 — Esc로도 닫힌다 */
  useEffect(() => {
    if (!bigCard) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBigCard(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [bigCard]);

  const copy = async (key: string, text: string) => {
    if (!text.trim()) return;
    const ok = await copyText(text);
    setCopied(ok ? key : '');
    setMsg(ok
      ? pick({ ko: `복사됨: ${text}`, en: `Copied: ${text}` }, lang)
      : pick({ ko: '복사가 막혔습니다. 글자를 길게 눌러 직접 복사해 주세요.', en: 'Copy was blocked — long-press the text to copy it.' }, lang));
    if (ok) window.setTimeout(() => setCopied(p => (p === key ? '' : p)), 1800);
  };

  /** 한국어 발음 — Web Speech API(ko-KR). 미지원 브라우저는 인라인 안내만. */
  const speak = (text: string) => {
    if (!text.trim()) return;
    try {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setMsg(pick({
          ko: '이 브라우저에는 음성 듣기 기능이 없습니다. 자판 앱의 듣기 기능을 써 보세요.',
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
      setMsg(pick({ ko: '음성을 재생하지 못했습니다.', en: 'Could not play the voice.' }, lang));
    }
  };

  /* ── 01 · 프리셋 조합 ───────────────────────────────────────── */
  const [mode, setMode] = useState<'preset' | 'free'>('preset');
  const [wordId, setWordId] = useState(HANGUL_WORDS[0].id);
  const [filled, setFilled] = useState<number[]>(() => HANGUL_WORDS[0].syllables.map(() => 0));
  const [split, setSplit] = useState<boolean[]>(() => HANGUL_WORDS[0].syllables.map(() => false));
  const [labDetail, setLabDetail] = useState(false);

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
    setMsg('');
  };

  const tapJamo = (j: string) => {
    if (complete || activeIdx < 0) return;
    const need = word.syllables[activeIdx].jamo[filled[activeIdx]];
    if (j !== need) {
      setMsg(pick({ ko: `지금은 ‘${need}’ 차례예요.`, en: `Next piece is ‘${need}’.` }, lang));
      return;
    }
    setFilled(prev => {
      const next = prev.slice();
      next[activeIdx] = next[activeIdx] + 1;
      return next;
    });
    setMsg('');
  };

  const resetWord = () => {
    setFilled(word.syllables.map(() => 0));
    setSplit(word.syllables.map(() => false));
    setMsg('');
  };

  const toggleSplit = (i: number) => setSplit(prev => prev.map((v, idx) => (idx === i ? !v : v)));

  /* ── 01 · 자유 조합 ────────────────────────────────────────── */
  const [fbCho, setFbCho] = useState('ㅎ');
  const [fbJung, setFbJung] = useState('ㅏ');
  const [fbJong, setFbJong] = useState('ㄴ');
  const fbChar = composeSyllable([fbCho, fbJung, fbJong]);
  const fbRoman = romanizeSyllable(fbCho, fbJung, fbJong);

  /* ── 02 · 자판 가이드 ──────────────────────────────────────── */
  const [osId, setOsId] = useState(OS_GUIDES[0].id);
  const osGuide = OS_GUIDES.find(g => g.id === osId) ?? OS_GUIDES[0];
  const [osDetail, setOsDetail] = useState(false);
  const [regionId, setRegionId] = useState('');

  /* ── 03 · 문화 문구 ───────────────────────────────────────── */
  const [cat, setCat] = useState<CultureCat>('cafe');
  const [cardId, setCardId] = useState(CULTURE_CARDS.find(c => c.cat === 'cafe')?.id ?? '');
  const cards = CULTURE_CARDS.filter(c => c.cat === cat);
  const card = cards.find(c => c.id === cardId) ?? cards[0];

  const pickCat = (id: CultureCat) => {
    setCat(id);
    const first = CULTURE_CARDS.find(c => c.cat === id);
    setCardId(first ? first.id : '');
  };

  /* ── 04 · 이름 ────────────────────────────────────────────── */
  const [name, setName] = useState('');
  const [nameDetail, setNameDetail] = useState(false);
  const result = useMemo(() => generateNames(name), [name]);

  /* ── 05 · 섞어 쓰기 ───────────────────────────────────────── */
  const [mix, setMix] = useState('');
  const mixRef = useRef<HTMLTextAreaElement | null>(null);

  const insertAtCursor = (snippet: string) => {
    const el = mixRef.current;
    const start = el && typeof el.selectionStart === 'number' ? el.selectionStart : mix.length;
    const end = el && typeof el.selectionEnd === 'number' ? el.selectionEnd : start;
    const before = mix.slice(0, start);
    const after = mix.slice(end);
    const pad = before.length > 0 && !/[\s(]$/.test(before) && /^[A-Za-z0-9가-힣]/.test(snippet) ? ' ' : '';
    const next = (before + pad + snippet + after).slice(0, 300);
    setMix(next);
    requestAnimationFrame(() => {
      const t = mixRef.current;
      if (!t) return;
      const pos = Math.min(next.length, before.length + pad.length + snippet.length);
      t.focus();
      t.setSelectionRange(pos, pos);
    });
  };

  /* ── 언어 변경 시 안내 문구 정리 ───────────────────────────── */
  useEffect(() => {
    setMsg('');
    setCopied('');
  }, [lang]);

  /* ── #hangul · #hangul-* 진입 → 해당 탭 활성 + 섹션으로 스크롤 ── */
  useEffect(() => {
    const sync = (smooth: boolean) => {
      const hash = window.location.hash.replace('#', '').toLowerCase();
      const hit = TABS.find(t => t.anchor === hash);
      if (hit) setTab(hit.id);
      const wanted = hash === 'hangul' || !!hit ||
        (new URLSearchParams(window.location.search).get('tab')?.toLowerCase() === 'hangul');
      if (!wanted) return;
      const el = document.getElementById('hangul');
      if (!el) return;
      el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
      el.focus({ preventScroll: true });
    };
    const onHash = () => sync(true);
    const first = window.setTimeout(() => sync(false), 200);
    const settle = window.setTimeout(() => sync(true), 1000);
    window.addEventListener('hashchange', onHash);
    return () => {
      window.clearTimeout(first);
      window.clearTimeout(settle);
      window.removeEventListener('hashchange', onHash);
    };
  }, []);

  const goTab = (id: TabId) => {
    setTab(id);
    setMsg('');
    const hit = TABS.find(t => t.id === id);
    if (hit) window.history.replaceState(null, '', `#${hit.anchor}`);
  };

  return (
    <section id="hangul" tabIndex={-1} className="scroll-mt-3 focus:outline-none">
      {!nested && (
        <SectionHead
          no="🔤"
          title={ko ? '한글 자판 · K-팬 도우미' : 'Hangul keyboard · K-fan helper'}
          desc={ko
            ? '탭 하나만 골라 바로 실행합니다.'
            : 'Pick one tab — the tool opens right there.'}
        />
      )}

      {/* 5탭 — 고른 1개만 아래에 그린다 */}
      <div
        role="tablist"
        aria-label={ko ? '한글 도우미 5개 탭' : 'Hangul helper, 5 tabs'}
        className="grid grid-cols-5 gap-1 mt-2"
      >
        {TABS.map(t => {
          const on = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`hangul-tab-${t.id}`}
              aria-selected={on}
              aria-controls={`hangul-panel-${t.id}`}
              onClick={() => goTab(t.id)}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[46px] rounded-xl border-2 px-1 py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                on ? 'bg-neutral-50 text-black border-neutral-900' : 'bg-white text-neutral-600 border-neutral-200 hover:border-neutral-400 hover:text-black'
              }`}
            >
              <span aria-hidden className="text-[length:calc(13px*var(--pi-scale))] leading-none">{t.icon}</span>
              <span className="t-tag leading-none whitespace-nowrap">
                <span translate="no" className="notranslate font-mono opacity-60">{t.no}</span> {T(t.label)}
              </span>
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`hangul-panel-${tab}`}
        aria-labelledby={`hangul-tab-${tab}`}
        className="mt-2 border-t border-[#e5e8eb] pt-3"
      >
        {/* ══ 01 레고 한글 ═══════════════════════════════════════ */}
        {tab === 'lab' && (
          <div>
            <div className="grid grid-cols-2 gap-1" role="group" aria-label={ko ? '조합 방식' : 'Build mode'}>
              {([['preset', ko ? '프리셋 단어' : 'Preset word'], ['free', ko ? '자유 조합' : 'Free build']] as const).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={mode === id}
                  onClick={() => { setMode(id); setMsg(''); setLabDetail(false); }}
                  className={`min-h-[40px] rounded-xl border-2 t-tag transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                    mode === id ? 'bg-neutral-50 text-black border-neutral-900' : 'bg-white text-neutral-600 border-neutral-200 hover:border-neutral-400 hover:text-black'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {mode === 'preset' ? (
              <>
                <div className="flex gap-1.5 overflow-x-auto pb-1 mt-2 no-scrollbar">
                  {HANGUL_WORDS.map(w => (
                    <button
                      key={w.id}
                      type="button"
                      translate="no"
                      onClick={() => selectWord(w.id)}
                      aria-pressed={w.id === wordId}
                      className={`notranslate shrink-0 t-card rounded-lg px-2.5 py-1.5 border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                        w.id === wordId
                          ? 'bg-black text-white border-black'
                          : 'bg-white text-neutral-600 border-neutral-200 hover:border-neutral-400 hover:text-black'
                      }`}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>

                <div className="mt-2 border-t border-[#e5e8eb] pt-3">
                  <div className="flex flex-wrap items-end justify-center gap-2">
                    {word.syllables.map((syl, i) => {
                      const done = filled[i];
                      const fused = done === syl.jamo.length;
                      const isSplit = fused && split[i];
                      const isActive = i === activeIdx;
                      return (
                        <React.Fragment key={`${word.id}-${i}`}>
                          {i > 0 && (
                            <span aria-hidden translate="no" className="notranslate pb-5 t-sub text-gray-300">+</span>
                          )}
                          <div className="flex flex-col items-center gap-1">
                            <div
                              className={`relative grid place-items-center w-[62px] h-[70px] rounded-xl border-2 transition-colors ${
                                fused ? 'border-black bg-black' : isActive ? 'border-black bg-white' : 'border-neutral-300 bg-white'
                              }`}
                            >
                              {fused && !isSplit ? (
                                <span
                                  key={`${word.id}-${i}-fused`}
                                  translate="no"
                                  aria-label={`${syl.jamo.join(' + ')} = ${composeSyllable(syl.jamo)}`}
                                  className="notranslate hangul-fuse text-white leading-none font-bold text-[length:calc(28px*var(--pi-scale))]"
                                >
                                  {composeSyllable(syl.jamo)}
                                </span>
                              ) : (
                                <div className="flex flex-col items-center justify-center gap-[3px]">
                                  {syl.jamo.map((j, k) => (
                                    <span
                                      key={`${j}-${k}`}
                                      translate="no"
                                      aria-hidden
                                      className={`notranslate hangul-tile grid place-items-center w-[38px] h-[17px] rounded-[5px] border text-[length:calc(11px*var(--pi-scale))] leading-none font-bold ${
                                        k < done
                                          ? 'bg-black text-white border-black'
                                          : k === done
                                            ? 'bg-white text-neutral-400 border-neutral-400 border-dashed'
                                            : 'bg-white text-neutral-200 border-neutral-200 border-dashed'
                                      }`}
                                    >
                                      {j}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                            <span translate="no" className="notranslate t-tag font-mono text-gray-400 leading-none">{syl.roman}</span>
                            {fused && (
                              <button
                                type="button"
                                onClick={() => toggleSplit(i)}
                                className="t-tag text-gray-500 hover:text-black underline decoration-dotted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] rounded"
                              >
                                {isSplit ? (ko ? '합치기' : 'Join') : (ko ? '분해' : 'Split')}
                              </button>
                            )}
                          </div>
                        </React.Fragment>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 mt-2">
                  {palette.map(j => {
                    const glow = !complete && j === nextJamo;
                    return (
                      <button
                        key={j}
                        type="button"
                        translate="no"
                        onClick={() => tapJamo(j)}
                        disabled={complete}
                        aria-label={ko ? `${j} 조각 놓기` : `Place piece ${j}`}
                        className={`notranslate shrink-0 min-w-[44px] min-h-[44px] rounded-xl border-2 t-card font-bold transition-all active:scale-95 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                          glow ? 'bg-[#dc2626] text-white border-[#dc2626]' : 'bg-white text-black border-neutral-300 hover:border-black'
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

                {complete && (
                  <div className="mt-2 rounded-xl border-l-[3px] border-black bg-neutral-50 px-3 py-2 text-left">
                    <div className="flex items-baseline justify-between gap-2">
                      <p translate="no" className="notranslate text-black font-bold text-[length:calc(20px*var(--pi-scale))] leading-none">
                        {word.label}
                      </p>
                      <p translate="no" className="notranslate t-tag font-mono text-gray-500">{word.roman}</p>
                    </div>
                    <p className="t-tag text-neutral-700 mt-1 line-clamp-2">{T(word.meaning)}</p>
                    <div className="flex items-center gap-2 mt-1.5">
                      <button
                        type="button"
                        onClick={() => speak(word.label)}
                        className="t-tag rounded-lg border border-neutral-300 px-2.5 py-1.5 text-neutral-600 hover:border-black hover:text-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                      >
                        🔊 {ko ? '듣기' : 'Hear'}
                      </button>
                      <MoreToggle open={labDetail} onClick={() => setLabDetail(v => !v)} ko={ko} />
                    </div>
                    {labDetail && <p className="t-tag text-gray-500 mt-1 leading-snug">{T(word.note)}</p>}
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="mt-2 border-t border-[#e5e8eb] pt-3 flex items-center justify-center gap-3">
                  <span translate="no" className="notranslate text-black font-bold text-[length:calc(40px*var(--pi-scale))] leading-none">
                    {fbChar}
                  </span>
                  <span translate="no" className="notranslate t-sub font-mono text-gray-500">{fbRoman}</span>
                </div>

                <div className="flex items-center gap-1.5 mt-1.5">
                  <button
                    type="button"
                    onClick={() => speak(fbChar)}
                    className="t-tag rounded-lg border border-neutral-300 px-2.5 py-1.5 text-neutral-600 hover:border-black hover:text-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                  >
                    🔊 {ko ? '듣기' : 'Hear'}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setFbCho('ㅎ'); setFbJung('ㅏ'); setFbJong('ㄴ'); setMsg(''); }}
                    className="t-tag rounded-lg border border-neutral-200 px-2.5 py-1.5 text-neutral-500 hover:border-black hover:text-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                  >
                    ↺ {ko ? '초기화' : 'Reset'}
                  </button>
                </div>

                {([
                  ['cho', ko ? '초성' : 'INITIAL', CHO_LIST],
                  ['jung', ko ? '중성' : 'VOWEL', JUNG_LIST]
                ] as const).map(([kind, label, list]) => (
                  <div key={kind} className="mt-2">
                    <p className="t-tag uppercase text-gray-400 text-left mb-1">{label}</p>
                    <div className="grid grid-cols-7 gap-1">
                      {list.map(j => {
                        const on = kind === 'cho' ? fbCho === j : fbJung === j;
                        return (
                          <button
                            key={`${kind}-${j}`}
                            type="button"
                            translate="no"
                            onClick={() => { if (kind === 'cho') setFbCho(j); else setFbJung(j); setMsg(''); }}
                            aria-pressed={on}
                            aria-label={`${label} ${j}`}
                            className={`notranslate h-9 rounded-lg border t-card font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                              on ? 'bg-black text-white border-black' : 'bg-white text-neutral-700 border-neutral-200 hover:border-black'
                            }`}
                          >
                            {j}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}

                <div className="mt-2 flex items-center gap-2">
                  <label htmlFor="hangul-fb-jong" className="t-tag uppercase text-gray-400 shrink-0">
                    {ko ? '받침' : 'FINAL'}
                  </label>
                  <select
                    id="hangul-fb-jong"
                    value={fbJong}
                    onChange={e => { setFbJong(e.target.value); setMsg(''); }}
                    className="flex-1 min-h-[40px] rounded-lg border border-neutral-300 bg-neutral-50 px-2 t-body text-[#191f28] outline-none focus:border-black focus:ring-2 focus:ring-black/10"
                  >
                    <option value="">{ko ? '없음' : 'none'}</option>
                    {JONG_LIST.map(j => (
                      <option key={`jong-${j}`} value={j}>{j}</option>
                    ))}
                  </select>
                </div>
              </>
            )}
          </div>
        )}

        {/* ══ 02 자판 10초 ══════════════════════════════════════ */}
        {tab === 'kbd' && (
          <div>
            <div role="group" aria-label={ko ? '기기 선택' : 'Device'} className="flex gap-1 overflow-x-auto pb-1 no-scrollbar">
              {OS_GUIDES.map(g => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => { setOsId(g.id); setMsg(''); }}
                  aria-pressed={g.id === osId}
                  className={`shrink-0 flex items-center gap-1 min-h-[40px] rounded-xl px-2.5 t-tag border-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                    g.id === osId ? 'bg-neutral-50 text-black border-neutral-900' : 'bg-white text-neutral-600 border-neutral-200 hover:border-neutral-400 hover:text-black'
                  }`}
                >
                  <span aria-hidden>{g.icon}</span>
                  <span translate="no" className="notranslate">{g.label}</span>
                </button>
              ))}
            </div>

            <ol className="mt-2 space-y-1.5">
              {osGuide.steps.map((step, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span translate="no" className="notranslate shrink-0 w-5 h-5 rounded-full bg-black text-white grid place-items-center t-tag leading-none mt-0.5">
                    {i + 1}
                  </span>
                  <span className="t-body text-neutral-700 text-left">{T(step)}</span>
                </li>
              ))}
            </ol>

            <div className="mt-2 flex items-center gap-1.5">
              <span className="t-tag uppercase text-gray-400">{ko ? '전환' : 'SWITCH'}</span>
              <kbd translate="no" className="notranslate t-tag font-mono bg-black text-white rounded-md px-2 py-0.5">{osGuide.key}</kbd>
              <MoreToggle open={osDetail} onClick={() => setOsDetail(v => !v)} ko={ko} />
            </div>
            {osDetail && (
              <div className="mt-1 space-y-1">
                <p className="t-tag text-neutral-600 text-left">{T(osGuide.toggle)}</p>
                <p className="t-tag text-gray-400 text-left">💡 {T(osGuide.tip)}</p>
                <div className="pt-1 space-y-1">
                  {REGION_TIPS.map(tip => {
                    const open = regionId === tip.id;
                    return (
                      <div key={tip.id} className="rounded-lg border border-neutral-200">
                        <button
                          type="button"
                          onClick={() => setRegionId(open ? '' : tip.id)}
                          aria-expanded={open}
                          className="w-full flex items-center justify-between gap-2 px-2.5 py-2 text-left rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                        >
                          <span className="t-tag text-neutral-700 truncate">{tip.icon} {T(tip.label)}</span>
                          <span aria-hidden className={`t-tag text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`}>▾</span>
                        </button>
                        {open && (
                          <div className="px-2.5 pb-2">
                            <p className="t-tag text-black font-semibold text-left">{T(tip.headline)}</p>
                            <ul className="mt-1 space-y-1">
                              {tip.lines.map((line, i) => (
                                <li key={i} className="t-tag text-neutral-600 leading-snug text-left">· {T(line)}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ══ 03 문화 문구 ══════════════════════════════════════ */}
        {tab === 'culture' && (
          <div>
            <div role="group" aria-label={ko ? '문구 카테고리' : 'Phrase categories'} className="grid grid-cols-3 gap-1">
              {CULTURE_CATS.map(c => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => { pickCat(c.id); setMsg(''); }}
                  aria-pressed={cat === c.id}
                  className={`flex items-center justify-center gap-1 min-h-[38px] rounded-xl px-1 t-tag border-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                    cat === c.id ? 'bg-neutral-50 text-black border-neutral-900' : 'bg-white text-neutral-600 border-neutral-200 hover:border-neutral-400 hover:text-black'
                  }`}
                >
                  <span aria-hidden>{c.icon}</span>
                  <span className="whitespace-nowrap">{T(c.label)}</span>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-1.5 mt-2">
              {cards.map(c => (
                <button
                  key={c.id}
                  type="button"
                  translate="no"
                  onClick={() => { setCardId(c.id); setMsg(''); }}
                  aria-pressed={card?.id === c.id}
                  className={`notranslate text-left rounded-xl border px-2.5 py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                    card?.id === c.id ? 'border-black bg-neutral-50' : 'border-neutral-200 bg-white hover:border-neutral-400'
                  }`}
                >
                  <span className="block t-card font-bold text-black leading-tight">{c.ko}</span>
                  <span className="block t-tag font-mono text-gray-400 truncate">{c.roman}</span>
                </button>
              ))}
            </div>

            {card && (
              <div className="mt-2 border-t border-[#e5e8eb] pt-2 text-left">
                <div className="flex items-baseline justify-between gap-2">
                  <p translate="no" className="notranslate text-black font-bold text-[length:calc(18px*var(--pi-scale))] leading-tight">{card.ko}</p>
                  <p translate="no" className="notranslate t-tag font-mono text-gray-500 shrink-0">{card.roman}</p>
                </div>
                <p className="t-tag text-neutral-700 mt-1 leading-snug">{T(card.nuance)}</p>
                <p className="t-tag text-gray-500 mt-0.5 leading-snug">💬 {T(cardPoliteness(card.id))}</p>
                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  <button
                    type="button"
                    onClick={() => speak(card.ko)}
                    aria-label={ko ? `‘${card.ko}’ 발음 듣기` : `Hear ‘${card.ko}’`}
                    className="t-tag rounded-lg border border-neutral-300 px-2 py-1.5 text-neutral-600 hover:border-black hover:text-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                  >
                    🔊 {ko ? '듣기' : 'Hear'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void copy(`card-${card.id}`, card.ko)}
                    aria-label={ko ? `‘${card.ko}’ 복사` : `Copy ‘${card.ko}’`}
                    className={`t-tag rounded-lg border px-2 py-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                      copied === `card-${card.id}` ? 'bg-black text-white border-black' : 'border-neutral-300 text-neutral-600 hover:border-black hover:text-black'
                    }`}
                  >
                    {copied === `card-${card.id}` ? (ko ? '복사됨' : 'Copied') : (ko ? '복사' : 'Copy')}
                  </button>
                  <button
                    type="button"
                    onClick={() => { insertAtCursor(card.ko); goTab('mix'); }}
                    aria-label={ko ? `‘${card.ko}’를 댓글에 넣기` : `Add ‘${card.ko}’ to the comment`}
                    className="t-tag rounded-lg bg-[#dc2626] text-white px-2 py-1.5 hover:bg-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
                  >
                    {ko ? '댓글에 넣기' : 'To comment'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBigCard({ ko: card.ko, roman: card.roman, meaning: T(card.nuance) })}
                    aria-label={`‘${card.ko}’ ${ui('bigShow', lang)}`}
                    className="t-tag rounded-lg border-2 border-neutral-900 px-2 py-1.5 text-black hover:bg-neutral-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                  >
                    🔍 {ui('bigShow', lang)}
                  </button>
                  <button
                    type="button"
                    onClick={() => saveCard({ ko: card.ko, roman: card.roman, meaning: T(card.nuance) })}
                    aria-label={`‘${card.ko}’ ${ui('savePng', lang)}`}
                    className="t-tag rounded-lg bg-black text-white px-2 py-1.5 hover:bg-[#2b3340] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                  >
                    🖼️ {ui('savePng', lang)}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ══ 04 내 이름 ════════════════════════════════════════ */}
        {tab === 'name' && (
          <div>
            <label className="block">
              <span className="sr-only">{ko ? '이름·한자·숫자 아이디' : 'Name, Hanja or numeric ID'}</span>
              <input
                value={name}
                onChange={e => { setName(e.target.value.slice(0, 30)); setMsg(''); setCopied(''); }}
                maxLength={30}
                type="text"
                autoComplete="off"
                spellCheck={false}
                placeholder={ko ? '이름 · 王伟 · 888' : 'Name · 王伟 · 888'}
                aria-label={ko ? '한글로 바꿀 이름·한자·숫자' : 'Name, Hanja or number'}
                className="w-full bg-white border border-[#d1d6db] rounded-md t-body text-[#191f28] placeholder-[#6b7684] outline-none px-2.5 py-2.5 focus:border-[#191f28]"
              />
            </label>

            <div className="flex gap-1 overflow-x-auto pb-1 mt-1.5 no-scrollbar">
              {NAME_SAMPLES.map(n => (
                <button
                  key={n}
                  type="button"
                  translate="no"
                  onClick={() => { setName(n); setMsg(''); setCopied(''); }}
                  className="notranslate shrink-0 t-tag rounded-full bg-neutral-100 text-neutral-600 px-2.5 py-1 hover:bg-black hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                >
                  {n}
                </button>
              ))}
            </div>

            {!result ? (
              <p className="t-tag text-neutral-400 text-left mt-2">
                {ko ? '이름을 넣으면 한국어 표기와 닉네임 3안이 바로 나옵니다.' : 'Type a name — Hangul and 3 nicknames appear right here.'}
              </p>
            ) : (
              <>
                {/* ② 내 이름 한글 표기 */}
                <div className="mt-2 border-t border-[#e5e8eb] pt-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="t-tag uppercase text-gray-400 text-left">{ko ? '한글 표기' : 'IN HANGUL'}</p>
                      <p translate="no" className="notranslate text-black font-bold text-[length:calc(22px*var(--pi-scale))] leading-tight break-all">
                        {result.reading || '—'}
                      </p>
                      <p translate="no" className="notranslate t-tag font-mono text-gray-400 break-all">{result.readingRoman}</p>
                    </div>
                    <div className="flex flex-col gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => speak(result.reading)}
                        aria-label={ko ? '발음 듣기' : 'Hear it'}
                        className="t-tag rounded-lg border border-neutral-300 px-2 py-1 text-neutral-600 hover:border-black hover:text-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                      >
                        🔊
                      </button>
                      <button
                        type="button"
                        onClick={() => void copy('reading', result.reading)}
                        className={`t-tag rounded-lg border px-2 py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                          copied === 'reading' ? 'bg-black text-white border-black' : 'border-neutral-300 text-neutral-600 hover:border-black hover:text-black'
                        }`}
                      >
                        {copied === 'reading' ? (ko ? '복사됨' : 'Copied') : (ko ? '복사' : 'Copy')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setBigCard({ ko: result.reading, roman: result.readingRoman, meaning: name })}
                        aria-label={ui('bigShow', lang)}
                        title={ui('bigShow', lang)}
                        className="t-tag rounded-lg border border-neutral-300 px-2 py-1 text-neutral-600 hover:border-black hover:text-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                      >
                        🔍
                      </button>
                      <button
                        type="button"
                        onClick={() => saveCard({ ko: result.reading, roman: result.readingRoman, meaning: name })}
                        aria-label={ui('savePng', lang)}
                        title={ui('savePng', lang)}
                        className="t-tag rounded-lg border border-neutral-300 px-2 py-1 text-neutral-600 hover:border-black hover:text-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                      >
                        🖼️
                      </button>
                    </div>
                  </div>
                </div>

                {/* ② K-스타일 한글 이름 */}
                <div className="mt-1.5 rounded-xl border border-black bg-white px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="t-tag uppercase text-gray-400 text-left">K-NAME</p>
                      <p translate="no" className="notranslate text-black font-bold text-[length:calc(20px*var(--pi-scale))] leading-tight">
                        {result.korean.full}
                        <span className="t-tag font-mono font-normal text-gray-500 ml-1.5">{result.korean.hanja}</span>
                      </p>
                      <p translate="no" className="notranslate t-tag font-mono text-gray-500">{result.korean.roman}</p>
                    </div>
                    <div className="flex flex-col gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => speak(result.korean.full)}
                        aria-label={ko ? 'K-이름 발음 듣기' : 'Hear the K-name'}
                        className="t-tag rounded-lg border border-neutral-300 px-2 py-1 text-neutral-600 hover:border-black hover:text-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                      >
                        🔊
                      </button>
                      <button
                        type="button"
                        onClick={() => void copy('kname', `${result.korean.full} (${result.korean.roman})`)}
                        className={`t-tag rounded-lg border px-2 py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                          copied === 'kname' ? 'bg-black text-white border-black' : 'border-neutral-300 text-neutral-600 hover:border-black hover:text-black'
                        }`}
                      >
                        {copied === 'kname' ? (ko ? '복사됨' : 'Copied') : (ko ? '복사' : 'Copy')}
                      </button>
                    </div>
                  </div>
                  <p className="t-tag text-neutral-600 mt-1 leading-snug text-left">{T(result.korean.why)}</p>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    <button
                      type="button"
                      onClick={() => setBigCard({ ko: result.korean.full, roman: result.korean.roman, meaning: T(result.korean.why) })}
                      aria-label={`${result.korean.full} ${ui('bigShow', lang)}`}
                      className="t-tag rounded-lg border-2 border-neutral-900 px-2.5 py-1.5 text-black hover:bg-neutral-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                    >
                      🔍 {ui('bigShow', lang)}
                    </button>
                    <button
                      type="button"
                      onClick={() => saveCard({ ko: result.korean.full, roman: result.korean.roman, meaning: T(result.korean.why) })}
                      aria-label={`${result.korean.full} ${ui('savePng', lang)}`}
                      className="t-tag rounded-lg bg-black text-white px-2.5 py-1.5 hover:bg-[#2b3340] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                    >
                      🖼️ {ui('savePng', lang)}
                    </button>
                  </div>
                </div>

                {/* ① 글로벌 영어 닉네임 3안 */}
                <div className="flex items-center justify-between gap-2 mt-2 mb-1">
                  <p className="t-tag uppercase text-gray-400 text-left">{ko ? '영어 닉네임 3안' : 'ENGLISH NICKNAMES'}</p>
                  <MoreToggle open={nameDetail} onClick={() => setNameDetail(v => !v)} ko={ko} />
                </div>
                <ul className="space-y-1">
                  {result.english.map(idea => (
                    <li key={idea.id} className="flex items-center justify-between gap-2 rounded-lg border border-neutral-200 px-2.5 py-1">
                      <div className="min-w-0 text-left">
                        <span className="t-tag text-gray-400 leading-none">{T(idea.label)}</span>
                        <p translate="no" className="notranslate t-card font-bold text-black leading-tight truncate">{idea.value}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void copy(idea.id, idea.value)}
                        aria-label={ko ? `${idea.value} 복사` : `Copy ${idea.value}`}
                        className={`shrink-0 t-tag rounded-lg border px-2 py-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                          copied === idea.id ? 'bg-black text-white border-black' : 'border-neutral-300 text-neutral-600 hover:border-black hover:text-black'
                        }`}
                      >
                        {copied === idea.id ? (ko ? '복사됨' : 'Copied') : (ko ? '복사' : 'Copy')}
                      </button>
                    </li>
                  ))}
                </ul>

                {nameDetail && (
                  <p className="t-tag text-gray-500 text-left mt-1 leading-snug">
                    {ko
                      ? '규칙 기반 근사 변환입니다 — 같은 이름도 표기가 갈릴 수 있어요. 숫자는 8=發(재물), 9=久(장수)처럼 소리로 뜻을 붙였습니다.'
                      : 'Rule-based approximation — spellings can vary. Numbers take meaning by sound: 8 = 發 (wealth), 9 = 久 (long life).'}
                  </p>
                )}

                <div className="flex gap-1.5 mt-1.5">
                  <a
                    href="#journey-fanroom"
                    className="flex-1 min-h-[38px] grid place-items-center rounded-xl border-2 border-neutral-300 t-tag text-neutral-700 hover:border-neutral-900 hover:text-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                  >
                    💜 {ko ? 'K-팬심방' : 'Fan room'}
                  </a>
                  <a
                    href="https://kedheon.com/wolnambbong.html"
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 min-h-[38px] grid place-items-center rounded-xl border-2 border-neutral-900 bg-white text-black t-tag hover:bg-neutral-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                  >
                    🎴 {ko ? '월남뽕 화투' : 'Wolnambbong hwatu'}
                  </a>
                </div>
              </>
            )}
          </div>
        )}

        {/* ══ 05 섞어 쓰기 ══════════════════════════════════════ */}
        {tab === 'mix' && (
          <div>
            <div className="flex gap-1 overflow-x-auto pb-1 no-scrollbar" role="group" aria-label={ko ? '한국어 칩' : 'Korean chips'}>
              {CULTURE_CARDS.map(c => (
                <button
                  key={`chip-${c.id}`}
                  type="button"
                  translate="no"
                  onClick={() => insertAtCursor(c.ko)}
                  aria-label={ko ? `‘${c.ko}’ 넣기` : `Insert ‘${c.ko}’`}
                  className="notranslate shrink-0 min-h-[40px] rounded-full border border-neutral-300 bg-white px-3 t-tag text-black hover:border-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                >
                  {c.ko}
                </button>
              ))}
            </div>

            <label className="block mt-2">
              <span className="sr-only">{ko ? '한·영 믹스 댓글 입력창' : 'English–Korean comment box'}</span>
              <textarea
                ref={mixRef}
                value={mix}
                onChange={e => setMix(e.target.value.slice(0, 300))}
                maxLength={300}
                rows={3}
                placeholder={ko ? '예: This stage was 대박! 진짜 멋져요 🙌' : 'e.g. This stage was 대박! 진짜 멋져요 🙌'}
                aria-label={ko ? '한·영 믹스 댓글 입력창' : 'English–Korean comment box'}
                className="w-full bg-white border border-[#d1d6db] rounded-md t-body text-[#191f28] placeholder-[#6b7684] outline-none p-2.5 h-20 resize-y focus:border-[#191f28]"
              />
            </label>

            <div className="flex items-center justify-between gap-2 mt-1.5">
              <p translate="no" className="notranslate t-tag text-gray-400">{mix.length} / 300</p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => { setMix(''); setMsg(''); setCopied(''); mixRef.current?.focus(); }}
                  className="t-tag rounded-lg border border-neutral-300 px-2.5 py-2 text-neutral-600 hover:border-black hover:text-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                >
                  {ko ? '지우기' : 'Clear'}
                </button>
                <button
                  type="button"
                  onClick={() => void copy('mix', mix)}
                  className="t-btn rounded-lg bg-[#dc2626] text-white px-4 py-2.5 hover:bg-black transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
                >
                  {copied === 'mix' ? (ko ? '복사됨' : 'Copied') : (ko ? '전체 복사' : 'Copy all')}
                </button>
              </div>
            </div>

            <div className="flex gap-1 overflow-x-auto pb-1 mt-1.5 no-scrollbar">
              {MIX_PRESETS.map(p => (
                <button
                  key={p.id}
                  type="button"
                  translate="no"
                  onClick={() => { setMix(p.text); setMsg(''); }}
                  className="notranslate shrink-0 t-tag rounded-full bg-neutral-100 text-neutral-600 px-2.5 py-1 hover:bg-black hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                >
                  {p.text}
                </button>
              ))}
            </div>

            <details className="mt-2">
              <summary className="t-tag text-gray-500 cursor-pointer hover:text-black">{ko ? '섞어 쓰는 원리' : 'How mixing works'}</summary>
              <ul className="mt-1 space-y-1">
                {[
                  { ko: '① 한 글자 = 한 블록 — 자음·모음·받침이 한 네모에 들어간다.', en: '① One letter = one block — consonant, vowel and final share a square.' },
                  { ko: '② 감정은 한글, 정보는 영어 — “대박”은 번역하면 힘이 빠진다.', en: '② Feeling in Korean, facts in English — “daebak” loses its punch once translated.' },
                  { ko: '③ 경계엔 띄어쓰기 한 칸.', en: '③ One space at the seam.' }
                ].map((line, i) => (
                  <li key={i} className="t-tag text-neutral-600 text-left leading-snug">{T(line)}</li>
                ))}
              </ul>
            </details>
          </div>
        )}

        {/* 공통 상태 — 모든 피드백은 여기 한 곳 */}
        <div aria-live="polite" role="status" className="min-h-[16px]">
          {msg && <p className="t-tag text-neutral-800 text-left mt-1 break-all">{msg}</p>}
          {!msg && cardMsg && <p className="t-tag text-neutral-800 text-left mt-1">{cardMsg}</p>}
        </div>
      </div>

      {/* ── 큰 글씨 보기 — 현지인에게 그대로 보여 주는 고대비 화면 ───────── */}
      {bigCard && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={ui('bigShow', lang)}
          className="fixed inset-0 z-[3000] bg-white flex flex-col"
        >
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#e5e8eb]">
            <span className="t-tag uppercase text-[#6b7684] truncate">
              <span translate="no" className="notranslate">Hangang</span> · {ui('bigShow', lang)}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => saveCard(bigCard)}
                className="t-tag rounded-lg bg-[#191f28] text-white px-2.5 py-1.5 hover:bg-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
              >
                🖼️ {ui('savePng', lang)}
              </button>
              <button
                type="button"
                onClick={() => setBigCard(null)}
                className="t-tag rounded-lg border border-[#d1d6db] px-2.5 py-1.5 text-[#4e5968] hover:border-black hover:text-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
              >
                {ui('bigClose', lang)}
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto grid place-items-center px-4 py-6">
            <div className="w-full text-center">
              <p
                translate="no"
                style={{ fontSize: `${bigFontSize(bigCard.ko)}px`, lineHeight: 1.05 }}
                className="notranslate text-[#101010] font-bold break-keep"
              >
                {bigCard.ko}
              </p>
              <p translate="no" className="notranslate font-mono text-[#4e5968] mt-5 text-[length:clamp(20px,2.2vw,34px)]">
                {bigCard.roman}
              </p>
              <p className="text-[#4e5968] mt-2 max-w-[52ch] mx-auto px-2 leading-[1.55] break-words text-[length:clamp(15px,1.4vw,20px)]">
                {bigCard.meaning}
              </p>
            </div>
          </div>

          <p translate="no" className="notranslate text-center t-tag text-[#6b7684] pb-6">hangang.pi</p>
        </div>
      )}
    </section>
  );
}
