'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import SectionHead from './SectionHead';
import PiPayButton from '../../components/PiPayButton';
import { usePi } from '../../components/PiProvider';
import {
  BOOST_PI,
  FAN_COUNTRIES,
  FAN_COUNTRY_FLAG,
  FAN_COUNTRY_ORDER,
  FAN_LABEL,
  FAN_TOPIC_EMOJI,
  FAN_TOPIC_ORDER,
  FAN_TOPICS,
  HOST_BADGE_AT,
  INFLOW_BEOM,
  parseRoom,
  roomIdOf,
  type FanCountry,
  type FanTopic
} from '../lib/fanroom';
import { tr, ui, type Lang } from '../lib/i18n';

/**
 * 💬 팬심방 — 나라 × 주제 방
 *
 *  · 방 목록은 서버 요약(`/api/hangang/fanroom?rooms=1`) 하나로 그린다. 방은 첫 글을 남기면 열린다.
 *  · 방 하나를 열면 그 방 글만 보고, 방장이면 공유 링크·상단 부스트(0.5 Pi)·유입 보상을 쓴다.
 *  · 읽기는 누구나. 글·공감·부스트는 π KYC 로그인 뒤에만(requireAuth).
 *  · 부스트 결제가 확인되면 서버가 숨김 표식 행을 남기고, 24시간 목록 맨 위 🔥 배지로 노출된다.
 */

type RoomSummary = {
  key: string;
  country: string;
  topic: FanTopic;
  posts: number;
  likes: number;
  inflow: number;
  host: string;
  hostMine: boolean;
  lastAt: string | null;
  boostUntil: string | null;
};

type FanPost = {
  id: number;
  room: string;
  topic: FanTopic;
  body: string;
  likes: number;
  username: string;
  mine: boolean;
  liked: boolean;
  createdAt: string | null;
};

type SortKey = 'popular' | 'inflow' | 'new';

async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* 폴백 */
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

function roomName(country: FanCountry, topic: FanTopic, lang: Lang) {
  return `${FAN_COUNTRY_FLAG[country]} ${tr(FAN_COUNTRIES[country], lang)} · ${FAN_TOPIC_EMOJI[topic]} ${tr(FAN_TOPICS[topic], lang)}`;
}

export default function FanRoomSection({
  lang,
  onEarn,
  initialRoom
}: {
  lang: Lang;
  onEarn?: (action: 'fanpost') => void;
  initialRoom?: string | null;
}) {
  const { accessToken, requireAuth, authenticated } = usePi();
  const T = (key: keyof typeof FAN_LABEL) => tr(FAN_LABEL[key], lang);

  const [country, setCountry] = useState<FanCountry>('GLOBAL');
  const [cat, setCat] = useState<FanTopic | ''>('');
  const [sort, setSort] = useState<SortKey>('popular');

  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [roomsLoaded, setRoomsLoaded] = useState(false);
  const [openRoom, setOpenRoom] = useState<string | null>(initialRoom ?? null);

  const [posts, setPosts] = useState<FanPost[]>([]);
  const [postsLoaded, setPostsLoaded] = useState(false);
  const [body, setBody] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [rewardMsg, setRewardMsg] = useState('');
  const [boostMsg, setBoostMsg] = useState('');

  const auth = useMemo(() => (accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined), [accessToken]);

  const loadRooms = useCallback(async () => {
    try {
      const res = await fetch('/api/hangang/fanroom?rooms=1', { headers: auth, cache: 'no-store' });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; rooms?: RoomSummary[] } | null;
      if (data?.ok && Array.isArray(data.rooms)) setRooms(data.rooms);
    } catch {
      /* 다음 조회에서 다시 읽는다 */
    } finally {
      setRoomsLoaded(true);
    }
  }, [auth]);

  const loadPosts = useCallback(
    async (room: string) => {
      try {
        const res = await fetch(`/api/hangang/fanroom?room=${encodeURIComponent(room)}`, {
          headers: auth,
          cache: 'no-store'
        });
        const data = (await res.json().catch(() => null)) as { ok?: boolean; posts?: FanPost[] } | null;
        if (data?.ok && Array.isArray(data.posts)) setPosts(data.posts);
      } catch {
        /* 무시 */
      } finally {
        setPostsLoaded(true);
      }
    },
    [auth]
  );

  useEffect(() => {
    void loadRooms();
  }, [loadRooms]);

  useEffect(() => {
    if (!openRoom) return;
    setPostsLoaded(false);
    setPosts([]);
    void loadPosts(openRoom);
  }, [openRoom, loadPosts]);

  const active = parseRoom(openRoom ?? roomIdOf(country, cat || 'free'));

  const roomCard = (key: string) => rooms.find(r => r.key === key);

  /** 국가 칩 + 주제 칩 + 정렬로 카드 목록을 만든다. 글이 없는 방도 '열 수 있는 방'으로 보여 준다. */
  const cards = useMemo(() => {
    const list: RoomSummary[] = [];
    const topics = cat ? [cat] : FAN_TOPIC_ORDER;
    for (const c of FAN_COUNTRY_ORDER) {
      if (c !== country) continue;
      for (const t of topics) {
        const key = roomIdOf(c, t);
        const found = rooms.find(r => r.key === key);
        list.push(
          found ?? {
            key,
            country: c,
            topic: t,
            posts: 0,
            likes: 0,
            inflow: 0,
            host: '',
            hostMine: false,
            lastAt: null,
            boostUntil: null
          }
        );
      }
    }
    const score = (r: RoomSummary) => (sort === 'inflow' ? r.inflow : sort === 'new' ? 0 : r.posts + r.likes);
    return list.sort((a, b) => {
      const ab = a.boostUntil ? 1 : 0;
      const bb = b.boostUntil ? 1 : 0;
      if (ab !== bb) return bb - ab;
      if (sort === 'new') return (b.lastAt ?? '').localeCompare(a.lastAt ?? '');
      return score(b) - score(a);
    });
  }, [rooms, country, cat, sort]);

  const myRooms = useMemo(() => rooms.filter(r => r.hostMine), [rooms]);
  const myInflow = myRooms.reduce((n, r) => n + r.inflow, 0);

  const boosted = (r: RoomSummary) => Boolean(r.boostUntil && Date.parse(r.boostUntil) > Date.now());

  const submit = async () => {
    const text = body.trim();
    if (text.length < 2) {
      setErr(T('needBody'));
      setMsg('');
      return;
    }
    if (!requireAuth(T('title'))) return;
    if (!accessToken) return;
    setBusy(true);
    setErr('');
    try {
      const res = await fetch('/api/hangang/fanroom', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ room: active.key, topic: active.topic, body: text.slice(0, 300) })
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; post?: FanPost; error?: string } | null;
      if (res.ok && data?.ok && data.post) {
        setPosts(prev => [data.post as FanPost, ...prev]);
        setBody('');
        setMsg(T('saved'));
        setPostsLoaded(true);
        void loadRooms();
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
    if (!requireAuth(T('like'))) return;
    if (!accessToken) return;
    try {
      const res = await fetch('/api/hangang/fanroom/like', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ id: post.id })
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        liked?: boolean;
        likes?: number;
        error?: string;
      } | null;
      if (res.ok && data?.ok) {
        setPosts(prev =>
          prev.map(p => (p.id === post.id ? { ...p, liked: Boolean(data.liked), likes: Number(data.likes ?? p.likes) } : p))
        );
        void loadRooms();
        return;
      }
      if (data?.error === 'cooldown') setErr(ui('cooldownWait', lang));
    } catch {
      setErr(ui('saveFailed', lang));
    }
  };

  const share = async () => {
    const url = `${window.location.origin}/?tab=fan&room=${active.key}`;
    const ok = await copyText(url);
    setMsg(ok ? T('copied') : url);
  };

  const claimReward = async () => {
    if (!accessToken) {
      requireAuth(T('hostReward'));
      return;
    }
    try {
      const res = await fetch('/api/hangang/fanroom/reward', {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; added?: number; beomDelta?: number; beomTotal?: number | null; inflow?: number; error?: string }
        | null;
      if (data?.ok) {
        setRewardMsg(
          data.added && data.added > 0
            ? `${tr(FAN_LABEL.inflow, lang)} ${data.added} × ${INFLOW_BEOM} = +${data.beomDelta ?? data.added * INFLOW_BEOM} BEOM`
            : T('claimNone')
        );
        void loadRooms();
      } else {
        setRewardMsg(T('claimNone'));
      }
    } catch {
      setRewardMsg(T('claimNone'));
    }
  };

  const boostPaid = async (paymentId?: string) => {
    if (!accessToken || !paymentId) return;
    try {
      const res = await fetch('/api/hangang/fanroom/boost', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ room: active.key, topic: active.topic, paymentId })
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      setBoostMsg(data?.ok ? T('boostDone') : T('boostOnlyHost'));
      void loadRooms();
    } catch {
      setBoostMsg(T('boostOnlyHost'));
    }
  };

  const current = roomCard(active.key);

  return (
    <section id="journey-fanroom" className="scroll-mt-3">
      <SectionHead no="💬" title={T('title')} desc={T('desc')} />

      {!openRoom && (
        <>
          {/* 국가 칩 — 주요 국가별 커뮤니티방 */}
          <p className="t-tag uppercase text-gray-400 text-left mb-1">{T('country')}</p>
          <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar" role="group" aria-label={T('country')}>
            {FAN_COUNTRY_ORDER.map(c => (
              <button
                key={c}
                type="button"
                onClick={() => setCountry(c)}
                aria-pressed={country === c}
                className={`shrink-0 t-tag rounded-lg px-2.5 py-1.5 whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                  country === c ? 'bg-black text-white' : 'bg-neutral-100 text-neutral-600 hover:text-black'
                }`}
              >
                <span aria-hidden>{FAN_COUNTRY_FLAG[c]}</span> {tr(FAN_COUNTRIES[c], lang)}
              </button>
            ))}
          </div>

          {/* 주제 칩 — 다시 누르면 전체 */}
          <p className="t-tag uppercase text-gray-400 text-left mt-2 mb-1">{T('topic')}</p>
          <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar" role="group" aria-label={T('topic')}>
            {FAN_TOPIC_ORDER.map(t => (
              <button
                key={t}
                type="button"
                onClick={() => setCat(prev => (prev === t ? '' : t))}
                aria-pressed={cat === t}
                className={`shrink-0 t-tag rounded-lg px-2.5 py-1.5 whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                  cat === t ? 'bg-[#dc2626] text-white' : 'bg-neutral-100 text-neutral-600 hover:text-black'
                }`}
              >
                <span aria-hidden>{FAN_TOPIC_EMOJI[t]}</span> {tr(FAN_TOPICS[t], lang)}
              </button>
            ))}
          </div>

          {/* 정렬 */}
          <div className="flex items-center justify-between gap-2 mt-2">
            <div className="flex gap-1" role="group" aria-label={T('sort')}>
              {([
                ['popular', 'sortPopular'],
                ['inflow', 'sortInflow'],
                ['new', 'sortNew']
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSort(key)}
                  aria-pressed={sort === key}
                  className={`t-tag rounded-full px-2 py-1 border transition-colors ${
                    sort === key
                      ? 'bg-black text-white border-black'
                      : 'bg-white text-neutral-500 border-neutral-200 hover:border-neutral-400'
                  }`}
                >
                  {T(label)}
                </button>
              ))}
            </div>
            <span className="t-tag text-gray-400">
              🔥 {T('boost')} · {T('boostPrice')}
            </span>
          </div>

          {/* 방 카드 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 mt-2">
            {cards.map(r => (
              <button
                key={r.key}
                type="button"
                onClick={() => {
                  setOpenRoom(r.key);
                  setMsg('');
                  setErr('');
                  setBoostMsg('');
                }}
                className="text-left bg-white border border-neutral-200 rounded-xl px-3 py-2.5 hover:border-neutral-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
              >
                <div className="flex items-center justify-between gap-1">
                  <p className="t-card text-black truncate">
                    <span aria-hidden>{FAN_TOPIC_EMOJI[r.topic]}</span> {tr(FAN_TOPICS[r.topic], lang)}
                  </p>
                  <div className="flex items-center gap-1 shrink-0">
                    {boosted(r) && (
                      <span className="t-tag bg-[#dc2626] text-white rounded-full px-1.5 py-0.5">🔥 {T('boost')}</span>
                    )}
                    {r.hostMine && <span className="t-tag bg-neutral-100 text-neutral-600 rounded-full px-1.5 py-0.5">{T('myRoom')}</span>}
                  </div>
                </div>
                <p className="t-tag text-gray-400 mt-1 truncate">
                  {r.host ? `${T('host')} π ${r.host}` : T('openFirst')}
                </p>
                <p className="t-tag text-gray-500 mt-1">
                  {T('posts')} {r.posts} · ♥ {r.likes} · {T('inflow')} {r.inflow}
                </p>
              </button>
            ))}
          </div>

          {roomsLoaded && cards.length === 0 && <p className="t-body text-gray-400 mt-2 text-left">{T('empty')}</p>}

          {/* 내 방 · 방장 보상 */}
          {myRooms.length > 0 && (
            <div className="mt-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-3 text-left">
              <p className="t-card text-black">🏅 {T('hostReward')}</p>
              <p className="t-tag text-neutral-500 mt-1">{T('hostRule')}</p>
              <p className="t-tag text-neutral-600 mt-1.5">
                {T('myRoom')} {myRooms.length} · {T('inflow')} {myInflow}
                {myInflow >= HOST_BADGE_AT && ` · ${T('popularHost')}`}
              </p>
              <button
                type="button"
                onClick={() => void claimReward()}
                disabled={!authenticated}
                className="mt-2 bg-black hover:bg-[#dc2626] disabled:opacity-50 text-white t-btn px-3 py-2 rounded-lg transition-colors"
              >
                {T('claim')}{!authenticated && ' 🔒'}
              </button>
              {rewardMsg && (
                <p aria-live="polite" className="t-tag text-[#dc2626] mt-1.5">
                  {rewardMsg}
                </p>
              )}
            </div>
          )}
        </>
      )}

      {/* ── 방 하나 열기 ── */}
      {openRoom && (
        <div>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setOpenRoom(null)}
              className="t-tag text-neutral-500 hover:text-black underline underline-offset-2"
            >
              ← {T('title')}
            </button>
            <button
              type="button"
              onClick={() => void share()}
              className="t-tag rounded-full px-2.5 py-1 border border-neutral-200 text-neutral-600 hover:border-black hover:text-black"
            >
              🔗 {T('share')}
            </button>
          </div>

          <div className="mt-1.5 bg-white border border-neutral-200 rounded-2xl p-3 text-left">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="t-card text-black">{roomName(active.country, active.topic, lang)}</p>
                <p className="t-tag text-gray-400 mt-0.5">
                  {current?.host ? `${T('host')} π ${current.host}` : T('openFirst')}
                </p>
              </div>
              {current && boosted(current) && (
                <span className="shrink-0 t-tag bg-[#dc2626] text-white rounded-full px-2 py-0.5">🔥 {T('boostActive')}</span>
              )}
            </div>

            <p className="t-tag text-gray-500 mt-1.5">
              {T('posts')} {current?.posts ?? posts.length} · ♥ {current?.likes ?? 0} · {T('inflow')} {current?.inflow ?? 0}
            </p>

            {/* 부스트 — 방장만. 실제 Pi 결제(0.5 Pi · 24시간) */}
            {current?.hostMine ? (
              <div className="mt-2 rounded-xl border border-neutral-200 bg-neutral-50 p-2.5">
                <p className="t-tag text-neutral-600">🔥 {T('boost')} · {T('boostPrice')}</p>
                <p className="t-tag text-gray-400 mt-0.5">{T('boostRule')}</p>
                <div className="mt-1.5">
                  <PiPayButton
                    amount={BOOST_PI}
                    memo={`Hangang fan room boost · ${active.key}`}
                    metadata={{ product: 'hangang_boost', room: active.key }}
                    label={`🔥 ${T('boost')} · ${T('boostPrice')}`}
                    doneLabel={T('boostActive')}
                    webHint={lang === 'KR' ? 'Pi 결제는 Pi Browser 앱 안에서만 진행됩니다.' : 'Pi payments open inside the Pi Browser app.'}
                    cancelHint={lang === 'KR' ? '결제를 취소했습니다.' : 'Payment cancelled.'}
                    failHint={lang === 'KR' ? '결제가 완료되지 않았습니다.' : 'Payment did not complete.'}
                    onPaid={pid => void boostPaid(pid)}
                  />
                </div>
                {boostMsg && (
                  <p aria-live="polite" className="t-tag text-[#dc2626] mt-1">
                    {boostMsg}
                  </p>
                )}
              </div>
            ) : (
              <p className="t-tag text-gray-400 mt-2">🔥 {T('boostRule')}</p>
            )}
          </div>

          {/* 글쓰기 */}
          <div className="mt-2 bg-white border border-neutral-200 rounded-2xl p-3">
            <label className="block">
              <span className="block t-tag uppercase text-gray-400 mb-1">{T('write')}</span>
              <textarea
                value={body}
                onChange={e => {
                  setBody(e.target.value);
                  if (err) setErr('');
                  if (msg) setMsg('');
                }}
                maxLength={300}
                placeholder={T('writePh')}
                className="w-full bg-neutral-50 border border-neutral-300 rounded-lg t-body text-black placeholder-neutral-400 outline-none p-2.5 h-16 focus:bg-white focus:border-black focus:ring-2 focus:ring-black/10"
              />
            </label>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mt-2">
              <p className="t-tag text-gray-400">{accessToken ? T('shared') : T('loginHint')}</p>
              <button
                type="button"
                onClick={() => void submit()}
                disabled={busy}
                className="shrink-0 self-end bg-black hover:bg-[#dc2626] disabled:opacity-60 text-white t-btn px-4 py-2.5 rounded-lg transition-all active:scale-95"
              >
                {T('submit')}{!authenticated && ' 🔒'}
              </button>
            </div>
            <div aria-live="polite" role="status">
              {err && <p className="t-tag text-[#dc2626] mt-1">{err}</p>}
              {!err && msg && <p className="t-tag text-[#dc2626] mt-1">{msg}</p>}
            </div>
          </div>

          {/* 글 목록 */}
          <div className="space-y-1.5 mt-2">
            {posts.map(p => (
              <article key={p.id} className="bg-white border border-neutral-200 rounded-xl px-3 py-2.5 text-left">
                <div className="flex flex-wrap items-center gap-1">
                  <span className="t-tag bg-neutral-100 text-neutral-600 rounded-full px-1.5 py-0.5">
                    <span aria-hidden>{FAN_TOPIC_EMOJI[p.topic]}</span> {tr(FAN_TOPICS[p.topic], lang)}
                  </span>
                  {p.username && <span translate="no" className="notranslate t-tag text-gray-400">π {p.username}</span>}
                  {p.mine && <span className="t-tag text-[#dc2626]">{T('mine')}</span>}
                </div>
                <p className="t-body text-black mt-1.5 whitespace-pre-line break-words">{p.body}</p>
                <div className="flex items-center justify-between gap-2 mt-1.5">
                  <span className="t-tag text-gray-400">
                    {p.createdAt
                      ? new Date(p.createdAt).toLocaleString(lang === 'KR' ? 'ko-KR' : 'en-US', {
                          month: '2-digit',
                          day: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit'
                        })
                      : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => void toggleLike(p)}
                    aria-pressed={p.liked}
                    aria-label={`${T(p.liked ? 'liked' : 'like')} ${p.likes}`}
                    className={`shrink-0 t-tag rounded-full px-2.5 py-1 border transition-colors ${
                      p.liked
                        ? 'bg-[#dc2626] text-white border-[#dc2626]'
                        : 'bg-white text-neutral-600 border-neutral-200 hover:border-[#dc2626] hover:text-[#dc2626]'
                    }`}
                  >
                    <span aria-hidden>♥</span> <span translate="no" className="notranslate">{p.likes}</span>
                  </button>
                </div>
              </article>
            ))}
          </div>

          {postsLoaded && posts.length === 0 && <p className="t-body text-gray-400 mt-2 text-left">{T('empty')}</p>}
        </div>
      )}
    </section>
  );
}
