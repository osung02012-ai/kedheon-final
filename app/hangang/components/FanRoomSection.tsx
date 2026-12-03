'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import SectionHead from './SectionHead';
import { usePi } from '../../components/PiProvider';
import {
  FAN_LABEL,
  FAN_LOGIN_HINT,
  FAN_TOPIC_EMOJI,
  FAN_TOPIC_ORDER,
  FAN_TOPICS,
  normalizeFanTopic,
  type FanTopic
} from '../lib/fanroom';
import { tr, ui, type Lang } from '../lib/i18n';

/**
 * 💜 K-컬처 팬심방 — 6대 K-팬 주제로 응원 글을 남기고 공감(♥)한다.
 *  - 글·공감은 `/api/hangang/fanroom`(실DB hangang_fan_posts)에 남는다. 새로고침해도 유지된다.
 *  - 권역(지역) 필터는 화면에서 뺐다. 옛 글의 zone 값은 API가 'ALL'로 조용히 채운다.
 *  - 쓰기·공감은 π KYC 로그인(requireAuth) 뒤에만. 읽기는 누구나.
 *  - 공감은 같은 글에 한 번 더 누르면 풀리고, 같은 uid 60초 쿨타임이 있다(서버 판정).
 */
type FanPost = {
  id: number;
  zone?: string;
  topic: string;
  body: string;
  likes: number;
  username: string;
  mine: boolean;
  liked: boolean;
  createdAt: string | null;
};

type FanResponse = { ok?: boolean; posts?: FanPost[]; error?: string; post?: FanPost };

export default function FanRoomSection({ lang, onEarn }: { lang: Lang; onEarn?: (action: 'fanpost') => void }) {
  const { accessToken, requireAuth } = usePi();
  const [topic, setTopic] = useState<FanTopic | ''>('');
  const [posts, setPosts] = useState<FanPost[]>([]);
  const [loaded, setLoaded] = useState(false);

  const [fTopic, setFTopic] = useState<FanTopic>('idol');
  const [body, setBody] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const topicChips = useMemo(() => FAN_TOPIC_ORDER, []);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (topic) params.set('topic', topic);
    const qs = params.toString();
    try {
      const res = await fetch(`/api/hangang/fanroom${qs ? `?${qs}` : ''}`, {
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
        cache: 'no-store'
      });
      const data = (await res.json().catch(() => null)) as FanResponse | null;
      if (data?.ok && Array.isArray(data.posts)) setPosts(data.posts);
    } catch {
      /* 다음 조회에서 다시 읽는다 */
    } finally {
      setLoaded(true);
    }
  }, [topic, accessToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async () => {
    const text = body.trim();
    if (text.length < 2) {
      setErr(tr(FAN_LABEL.needBody, lang));
      setMsg('');
      return;
    }
    if (!requireAuth(tr(FAN_LABEL.title, lang))) return;
    if (!accessToken) return;

    setBusy(true);
    setErr('');
    try {
      const res = await fetch('/api/hangang/fanroom', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ zone: 'ALL', topic: fTopic, body: text.slice(0, 300) })
      });
      const data = (await res.json().catch(() => null)) as FanResponse | null;
      if (res.ok && data?.ok && data.post) {
        setPosts(prev => [data.post as FanPost, ...prev]);
        setBody('');
        setMsg(tr(FAN_LABEL.saved, lang));
        onEarn?.('fanpost');
        return;
      }
      if (data?.error === 'cooldown') setErr(ui('cooldownWait', lang));
      else setErr(ui('saveFailed', lang));
    } catch {
      setErr(ui('saveFailed', lang));
    } finally {
      setBusy(false);
    }
  };

  const toggleLike = async (post: FanPost) => {
    if (!requireAuth(tr(FAN_LABEL.like, lang))) return;
    if (!accessToken) return;
    try {
      const res = await fetch('/api/hangang/fanroom/like', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ id: post.id })
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; liked?: boolean; likes?: number; error?: string } | null;
      if (res.ok && data?.ok) {
        setPosts(prev =>
          prev.map(p => (p.id === post.id ? { ...p, liked: Boolean(data.liked), likes: Number(data.likes ?? p.likes) } : p))
        );
        setErr('');
        return;
      }
      if (data?.error === 'cooldown') setErr(ui('cooldownWait', lang));
    } catch {
      setErr(ui('saveFailed', lang));
    }
  };

  return (
    <section id="journey-fanroom" className="scroll-mt-3">
      <SectionHead no="💜" title={tr(FAN_LABEL.title, lang)} desc={tr(FAN_LABEL.desc, lang)} />

      {/* 주제 필터 — 6대 K-팬 주제. 같은 칩을 한 번 더 누르면 전체로 돌아간다. */}
      <div className="flex items-end justify-between gap-2 mb-1">
        <p className="t-tag uppercase text-gray-400 text-left" id="fan-topic-label">
          {tr(FAN_LABEL.topic, lang)}
        </p>
        {topic && (
          <button
            type="button"
            onClick={() => setTopic('')}
            className="shrink-0 whitespace-nowrap t-tag text-gray-400 hover:text-black underline underline-offset-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] rounded"
          >
            {tr(FAN_LABEL.allTopics, lang)}
          </button>
        )}
      </div>
      <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar" role="group" aria-labelledby="fan-topic-label">
        {topicChips.map(t => (
          <button
            key={t}
            type="button"
            onClick={() => setTopic(prev => (prev === t ? '' : t))}
            aria-pressed={topic === t}
            className={`shrink-0 t-tag rounded-lg px-2.5 py-1.5 whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${topic === t ? 'bg-[#dc2626] text-white' : 'bg-neutral-100 text-neutral-600 hover:text-black'}`}
          >
            <span aria-hidden>{FAN_TOPIC_EMOJI[t]}</span> {tr(FAN_TOPICS[t], lang)}
          </button>
        ))}
      </div>

      {/* 글쓰기 — 실DB 저장 */}
      <div className="mt-2 bg-white border border-neutral-200 rounded-2xl p-3">
        <label className="block">
          <span className="block t-tag uppercase text-gray-400 mb-1">{tr(FAN_LABEL.topic, lang)}</span>
          <select
            value={fTopic}
            onChange={e => setFTopic(normalizeFanTopic(e.target.value))}
            className="w-full bg-white border border-neutral-300 rounded-lg px-2.5 py-2 t-tag text-black outline-none cursor-pointer focus:border-black focus:ring-2 focus:ring-black/10"
          >
            {FAN_TOPIC_ORDER.map(t => (
              <option key={t} value={t}>
                {FAN_TOPIC_EMOJI[t]} {tr(FAN_TOPICS[t], lang)}
              </option>
            ))}
          </select>
        </label>

        <label className="block mt-1.5">
          <span className="block t-tag uppercase text-gray-400 mb-1">{tr(FAN_LABEL.write, lang)}</span>
          <textarea
            value={body}
            onChange={e => { setBody(e.target.value); if (err) setErr(''); }}
            maxLength={300}
            placeholder={tr(FAN_LABEL.writePh, lang)}
            className="w-full bg-neutral-50 border border-neutral-300 rounded-lg t-body text-black placeholder-neutral-400 outline-none p-2.5 h-16 focus:bg-white focus:border-black focus:ring-2 focus:ring-black/10"
          />
        </label>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mt-2">
          <p className="t-tag text-gray-400">
            {accessToken ? tr(FAN_LABEL.shared, lang) : tr(FAN_LOGIN_HINT, lang)}
          </p>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={busy}
            className="shrink-0 self-end bg-black hover:bg-[#dc2626] disabled:opacity-60 text-white t-btn px-4 py-2.5 rounded-lg transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
          >
            {tr(FAN_LABEL.submit, lang)}
          </button>
        </div>

        <div aria-live="polite" role="status">
          {err && <p className="t-tag text-[#dc2626] mt-1">{err}</p>}
          {!err && msg && <p className="t-tag text-[#dc2626] mt-1">{msg}</p>}
        </div>
      </div>

      {/* 응원 글 목록 */}
      <div className="space-y-1.5 mt-2">
        {posts.map(p => {
          const t = normalizeFanTopic(p.topic);
          return (
            <article key={p.id} className="bg-white border border-neutral-200 rounded-xl px-3 py-2.5 text-left">
              <div className="flex flex-wrap items-center gap-1">
                <span className="t-tag bg-neutral-100 text-neutral-600 rounded-full px-1.5 py-0.5">
                  <span aria-hidden>{FAN_TOPIC_EMOJI[t]}</span> {tr(FAN_TOPICS[t], lang)}
                </span>
                {p.username && (
                  <span translate="no" className="notranslate t-tag text-gray-400">π {p.username}</span>
                )}
                {p.mine && <span className="t-tag text-[#dc2626]">{tr(FAN_LABEL.mine, lang)}</span>}
              </div>
              <p className="t-body text-black mt-1.5 whitespace-pre-line break-words">{p.body}</p>
              <div className="flex items-center justify-between gap-2 mt-1.5">
                <span className="t-tag text-gray-400">
                  {p.createdAt ? new Date(p.createdAt).toLocaleString(lang === 'KR' ? 'ko-KR' : 'en-US', {
                    month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
                  }) : ''}
                </span>
                <button
                  type="button"
                  onClick={() => void toggleLike(p)}
                  aria-pressed={p.liked}
                  aria-label={`${tr(p.liked ? FAN_LABEL.liked : FAN_LABEL.like, lang)} ${p.likes}`}
                  className={`shrink-0 t-tag rounded-full px-2.5 py-1 border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${p.liked ? 'bg-[#dc2626] text-white border-[#dc2626]' : 'bg-white text-neutral-600 border-neutral-200 hover:border-[#dc2626] hover:text-[#dc2626]'}`}
                >
                  <span aria-hidden>♥</span> <span translate="no" className="notranslate">{p.likes}</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {loaded && posts.length === 0 && (
        <p className="t-body text-gray-400 mt-2 text-left">{tr(FAN_LABEL.empty, lang)}</p>
      )}
    </section>
  );
}
