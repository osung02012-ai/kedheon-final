'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import SectionHead from './SectionHead';
import PiPayButton from '../../components/PiPayButton';
import { usePi } from '../../components/PiProvider';
import {
  BOOST_PI,
  COMMENT_MAX,
  FAN_COUNTRIES,
  FAN_COUNTRY_FLAG,
  FAN_COUNTRY_ORDER,
  FAN_LABEL,
  FAN_TOPIC_EMOJI,
  FAN_TOPIC_ORDER,
  FAN_TOPICS,
  HOST_BADGE_AT,
  INFLOW_BEOM,
  POST_MAX,
  isYoutubeShort,
  parseRoom,
  roomIdOf,
  youtubeId,
  type FanCountry,
  type FanTopic
} from '../lib/fanroom';
import { tr, ui, type Lang } from '../lib/i18n';
import { FAN_GUIDES, FAN_GUIDE_LABEL } from '../lib/fanSeed';

/**
 * 💬 팬심방 — 나라 × 주제 커뮤니티방
 *
 *  실제 팬·동네 커뮤니티(위버스 피드, 당근 동네생활)의 기본기를 그대로 갖춘다:
 *   · 방 머리글 — 방 이름·방장·인기방장 배지·한 줄 소개(방장이 수정)·글/공감/유입 현황·공유 버튼
 *   · 글쓰기 — 여러 줄 본문 + 📷 사진(올리기 전 브라우저에서 960px·JPEG로 줄임) + 🎬 유튜브/쇼츠 링크
 *   · 피드 — 작성자·방장/내 글 배지·시각·내 글 삭제, 사진(탭하면 크게), 영상(방 안에서 재생)
 *   · 액션 바 — ❤️ 공감 N · 💬 댓글 N (그 자리에서 댓글 목록·답글 입력)
 *  · 읽기는 누구나. 글·사진·댓글·공감은 π KYC 로그인 뒤에만(requireAuth).
 *  · 사진은 Supabase Storage 공개 버킷에, 안 되면 DB 폴백으로 — 어느 쪽이든 화면에는 그대로 뜬다.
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

type PostMedia = { img?: string; video?: string; short?: boolean };

type Comment = {
  id: number;
  body: string;
  username: string;
  mine: boolean;
  isHost: boolean;
  createdAt: string | null;
};

type FanPost = {
  id: number;
  room: string;
  topic: FanTopic;
  body: string;
  media: PostMedia | null;
  likes: number;
  username: string;
  mine: boolean;
  liked: boolean;
  isHost: boolean;
  commentCount: number;
  comments: Comment[];
  createdAt: string | null;
};

type RoomMeta = {
  host: { username: string; mine: boolean };
  inflow: number;
  notice: string;
  boosted: boolean;
};

type SortKey = 'popular' | 'inflow' | 'new';

const IMG_EDGE = 960;
const IMG_CHARS_MAX = 520_000;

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

/** 고른 사진을 브라우저에서 바로 줄인다 — 긴 변 960px·JPEG. EXIF·위치정보는 다시 그리며 사라진다. */
async function compressImage(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('decode'));
      el.src = url;
    });
    const scale = Math.min(1, IMG_EDGE / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    for (const quality of [0.72, 0.6, 0.5]) {
      const data = canvas.toDataURL('image/jpeg', quality);
      if (data.length <= IMG_CHARS_MAX) return data;
    }
    return canvas.toDataURL('image/jpeg', 0.45);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function roomName(country: FanCountry, topic: FanTopic, lang: Lang) {
  return `${FAN_COUNTRY_FLAG[country]} ${tr(FAN_COUNTRIES[country], lang)} · ${FAN_TOPIC_EMOJI[topic]} ${tr(FAN_TOPICS[topic], lang)}`;
}

function fmtTime(iso: string | null, lang: Lang) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const diff = Date.now() - d.getTime();
  if (diff >= 0 && diff < 60_000) return lang === 'KR' ? '방금' : 'now';
  if (diff >= 0 && diff < 3_600_000) {
    const m = Math.max(1, Math.floor(diff / 60_000));
    return lang === 'KR' ? `${m}분 전` : `${m}m`;
  }
  return d.toLocaleString(lang === 'KR' ? 'ko-KR' : 'en-US', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

/** 유튜브 카드 — 썸네일을 누르면 그 자리에서 재생(개인정보 보호 임베드는 nocookie). */
function YouTubeCard({ id, short, label }: { id: string; short?: boolean; label: string }) {
  const [playing, setPlaying] = useState(false);
  const frame = short ? 'w-full aspect-[9/16]' : 'w-full aspect-video';
  return (
    <div className={`mt-2 rounded-xl overflow-hidden border border-neutral-200 bg-black ${short ? 'max-w-[220px]' : ''}`}>
      {playing ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`}
          title={label}
          className={frame}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          loading="lazy"
        />
      ) : (
        <button type="button" onClick={() => setPlaying(true)} className="relative block w-full" aria-label={label}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`}
            alt=""
            loading="lazy"
            className={`${frame} object-cover`}
          />
          <span className="absolute inset-0 flex items-center justify-center" aria-hidden>
            <span className="w-12 h-12 rounded-full bg-black/75 text-white flex items-center justify-center text-[length:calc(18px*var(--pi-scale))]">▶</span>
          </span>
          <span className="absolute left-2 bottom-2 t-tag bg-black/80 text-white rounded px-1.5 py-0.5" aria-hidden>
            YouTube
          </span>
        </button>
      )}
    </div>
  );
}

export default function FanRoomSection({
  lang,
  onEarn,
  initialRoom,
  nested
}: {
  lang: Lang;
  onEarn?: (action: 'fanpost') => void;
  initialRoom?: string | null;
  nested?: boolean;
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
  const [meta, setMeta] = useState<RoomMeta | null>(null);
  const [postsLoaded, setPostsLoaded] = useState(false);

  const [body, setBody] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [showVideo, setShowVideo] = useState(false);
  const [videoUrl, setVideoUrl] = useState('');
  const [busy, setBusy] = useState(false);

  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [rewardMsg, setRewardMsg] = useState('');
  const [boostMsg, setBoostMsg] = useState('');

  const [openComments, setOpenComments] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [sendingComment, setSendingComment] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);

  const [noticeEditing, setNoticeEditing] = useState(false);
  const [noticeDraft, setNoticeDraft] = useState('');
  const [noticeBusy, setNoticeBusy] = useState(false);

  const [lightbox, setLightbox] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement | null>(null);
  const textRef = useRef<HTMLTextAreaElement | null>(null);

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
        const data = (await res.json().catch(() => null)) as
          | { ok?: boolean; posts?: FanPost[]; host?: RoomMeta['host']; inflow?: number; notice?: string; boosted?: boolean }
          | null;
        if (data?.ok && Array.isArray(data.posts)) {
          setPosts(data.posts);
          setMeta({
            host: data.host ?? { username: '', mine: false },
            inflow: Number(data.inflow ?? 0) || 0,
            notice: data.notice ?? '',
            boosted: Boolean(data.boosted)
          });
        }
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
    setMeta(null);
    setOpenComments(null);
    setNoticeEditing(false);
    setErr('');
    setMsg('');
    void loadPosts(openRoom);
  }, [openRoom, loadPosts]);

  /* 성공·안내 문구는 4초 뒤 스스로 사라진다 — 빨간 오류만 남겨 두지 않는다. */
  useEffect(() => {
    if (!msg) return;
    const timer = window.setTimeout(() => setMsg(''), 4000);
    return () => window.clearTimeout(timer);
  }, [msg]);

  /* 사진 크게 보기 — Esc로 닫기 */
  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox]);

  const active = parseRoom(openRoom ?? roomIdOf(country, cat || 'free'));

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

  const videoPreviewId = useMemo(() => youtubeId(videoUrl), [videoUrl]);

  const pickPhoto = async (file: File | null | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErr(T('photoFail'));
      return;
    }
    setPhotoBusy(true);
    setErr('');
    try {
      const data = await compressImage(file);
      setPhoto(data);
    } catch {
      setErr(T('photoFail'));
    } finally {
      setPhotoBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const submit = async () => {
    const text = body.trim();
    const videoRaw = videoUrl.trim();
    if (videoRaw && !videoPreviewId) {
      setErr(T('videoBad'));
      setMsg('');
      return;
    }
    if (!text && !photo && !videoPreviewId) {
      setErr(T('needBody'));
      setMsg('');
      return;
    }
    if (!requireAuth(T('write'))) return;
    if (!accessToken) return;
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      let imageUrl = '';
      if (photo) {
        const up = await fetch('/api/hangang/fanroom/media', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
          body: JSON.stringify({ data: photo })
        });
        const upData = (await up.json().catch(() => null)) as { ok?: boolean; url?: string } | null;
        if (!up.ok || !upData?.ok || !upData.url) {
          setErr(T('photoFail'));
          return;
        }
        imageUrl = upData.url;
      }

      const res = await fetch('/api/hangang/fanroom', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          room: active.key,
          topic: active.topic,
          body: text.slice(0, POST_MAX),
          image: imageUrl,
          video: videoRaw,
          short: videoRaw ? isYoutubeShort(videoRaw) : false
        })
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; post?: FanPost; error?: string; retry?: number } | null;
      if (res.ok && data?.ok && data.post) {
        setPosts(prev => [data.post as FanPost, ...prev]);
        setBody('');
        setPhoto(null);
        setVideoUrl('');
        setShowVideo(false);
        setPostsLoaded(true);
        setMsg(T('saved'));
        void loadRooms();
        onEarn?.('fanpost');
        return;
      }
      if (data?.error === 'cooldown') {
        setErr(`${data.retry ?? 5}${T('retryIn')}`);
      } else if (data?.error === 'daily_limit') {
        setErr(T('dailyLimit'));
      } else if (data?.error === 'video_invalid') {
        setErr(T('videoBad'));
      } else {
        setErr(ui('saveFailed', lang));
      }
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

  const sendComment = async (post: FanPost) => {
    const text = (drafts[post.id] ?? '').trim();
    if (!text) return;
    if (!requireAuth(T('comment'))) return;
    if (!accessToken) return;
    setSendingComment(post.id);
    setErr('');
    try {
      const res = await fetch('/api/hangang/fanroom/comment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ id: post.id, body: text.slice(0, COMMENT_MAX) })
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; comment?: Comment; error?: string } | null;
      if (res.ok && data?.ok && data.comment) {
        const saved = data.comment;
        setPosts(prev =>
          prev.map(p =>
            p.id === post.id
              ? { ...p, comments: [...p.comments, saved], commentCount: p.commentCount + 1 }
              : p
          )
        );
        setDrafts(prev => ({ ...prev, [post.id]: '' }));
        return;
      }
      if (data?.error === 'cooldown') setErr(T('comment'));
      else if (data?.error === 'daily_limit') setErr(T('dailyLimit'));
      else setErr(ui('saveFailed', lang));
    } catch {
      setErr(ui('saveFailed', lang));
    } finally {
      setSendingComment(null);
    }
  };

  const removePost = async (post: FanPost) => {
    if (!accessToken) return;
    setConfirmDelete(null);
    try {
      const res = await fetch(`/api/hangang/fanroom?id=${post.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean } | null;
      if (res.ok && data?.ok) {
        setPosts(prev => prev.filter(p => p.id !== post.id));
        setMsg(T('deleted'));
        void loadRooms();
      } else {
        setErr(ui('saveFailed', lang));
      }
    } catch {
      setErr(ui('saveFailed', lang));
    }
  };

  const share = async () => {
    const url = `${window.location.origin}/?tab=fan&room=${active.key}`;
    const ok = await copyText(url);
    setMsg(ok ? T('copied') : url);
  };

  const saveNotice = async () => {
    if (!accessToken) return;
    setNoticeBusy(true);
    setErr('');
    try {
      const res = await fetch('/api/hangang/fanroom/notice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ room: active.key, topic: active.topic, text: noticeDraft })
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; notice?: string; error?: string } | null;
      if (res.ok && data?.ok) {
        setMeta(prev => (prev ? { ...prev, notice: data.notice ?? '' } : prev));
        setNoticeEditing(false);
        setMsg(T('saved'));
      } else {
        setErr(data?.error === 'not_host' ? T('boostOnlyHost') : ui('saveFailed', lang));
      }
    } catch {
      setErr(ui('saveFailed', lang));
    } finally {
      setNoticeBusy(false);
    }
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

  const likeCount = posts.reduce((n, p) => n + p.likes, 0);

  const noticeText = meta?.notice?.trim() ?? '';

  return (
    <section id="journey-fanroom" className="scroll-mt-3">
      {!nested && <SectionHead no="💬" title={T('title')} desc={T('desc')} />}

      {!openRoom && (
        <>
          {/* 국가 칩 — 주요 국가별 커뮤니티방 */}
          <p className="t-tag uppercase text-[#6b7684] text-left mb-1">{T('country')}</p>
          <div className="flex gap-4 overflow-x-auto border-b border-[#e5e8eb] no-scrollbar" role="group" aria-label={T('country')}>
            {FAN_COUNTRY_ORDER.map(c => (
              <button
                key={c}
                type="button"
                onClick={() => setCountry(c)}
                aria-pressed={country === c}
                className={`shrink-0 -mb-px t-tag py-2 border-b-2 whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#191f28] ${
                  country === c ? 'border-[#191f28] text-[#191f28] font-bold' : 'border-transparent text-[#6b7684] hover:text-[#191f28]'
                }`}
              >
                <span aria-hidden>{FAN_COUNTRY_FLAG[c]}</span> {tr(FAN_COUNTRIES[c], lang)}
              </button>
            ))}
          </div>

          {/* 주제 칩 — 다시 누르면 전체 */}
          <p className="t-tag uppercase text-[#6b7684] text-left mt-3 mb-1">{T('topic')}</p>
          <div className="flex gap-4 overflow-x-auto border-b border-[#e5e8eb] no-scrollbar" role="group" aria-label={T('topic')}>
            {FAN_TOPIC_ORDER.map(t => (
              <button
                key={t}
                type="button"
                onClick={() => setCat(prev => (prev === t ? '' : t))}
                aria-pressed={cat === t}
                className={`shrink-0 -mb-px t-tag py-2 border-b-2 whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#191f28] ${
                  cat === t ? 'border-[#191f28] text-[#191f28] font-bold' : 'border-transparent text-[#6b7684] hover:text-[#191f28]'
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
                  className={`t-tag px-0.5 pb-0.5 border-b-2 transition-colors ${
                    sort === key
                      ? 'border-[#191f28] text-[#191f28] font-bold'
                      : 'border-transparent text-[#6b7684] hover:text-[#191f28]'
                  }`}
                >
                  {T(label)}
                </button>
              ))}
            </div>
            <span className="t-tag text-[#6b7684]">
              🔥 {T('boost')} · {T('boostPrice')}
            </span>
          </div>

          {/* 방 카드 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 mt-1 border-t border-[#e5e8eb]">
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
                className="text-left border-b border-[#e5e8eb] py-3 hover:bg-[#f8f9fa] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#191f28]"
              >
                <div className="flex items-center justify-between gap-1">
                  <p className="t-card text-[#191f28] truncate">
                    <span aria-hidden>{FAN_TOPIC_EMOJI[r.topic]}</span> {tr(FAN_TOPICS[r.topic], lang)}
                  </p>
                  <div className="flex items-center gap-1 shrink-0">
                    {boosted(r) && (
                      <span className="t-tag text-[#191f28] font-bold">🔥 {T('boost')}</span>
                    )}
                    {r.hostMine && <span className="t-tag text-[#6b7684]">{T('myRoom')}</span>}
                  </div>
                </div>
                <p className="t-tag text-[#6b7684] mt-1 truncate">
                  {r.host ? `${T('host')} π ${r.host}` : T('openFirst')}
                </p>
                <p className="t-tag text-[#6b7684] mt-0.5">
                  {T('posts')} {r.posts} · ♥ {r.likes} · {T('inflow')} {r.inflow}
                </p>
              </button>
            ))}
          </div>

          {roomsLoaded && cards.length === 0 && <p className="t-body text-[#6b7684] mt-2 text-left">{T('empty')}</p>}

          {/* 내 방 · 방장 보상 */}
          {myRooms.length > 0 && (
            <div className="mt-4 border-t border-[#e5e8eb] pt-3 text-left">
              <p className="t-card text-[#191f28]">🏅 {T('hostReward')}</p>
              <p className="t-tag text-[#6b7684] mt-1">{T('hostRule')}</p>
              <p className="t-tag text-[#4e5968] mt-1.5">
                {T('myRoom')} {myRooms.length} · {T('inflow')} {myInflow}
                {myInflow >= HOST_BADGE_AT && ` · ${T('popularHost')}`}
              </p>
              <button
                type="button"
                onClick={() => void claimReward()}
                disabled={!authenticated}
                className="mt-2 bg-[#191f28] hover:bg-[#2b3340] disabled:opacity-50 text-white t-btn px-3 py-2 rounded-md transition-colors"
              >
                {T('claim')}{!authenticated && ' 🔒'}
              </button>
              {rewardMsg && (
                <p aria-live="polite" className="t-tag text-[#b91c1c] mt-1.5">
                  {rewardMsg}
                </p>
              )}
            </div>
          )}
        </>
      )}

      {/* ── 방 하나 열기 ── */}
      {openRoom && (
        <div className="mx-auto w-full max-w-[820px]">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setOpenRoom(null)}
              className="t-tag text-[#6b7684] hover:text-[#191f28] underline underline-offset-2"
            >
              ← {T('title')}
            </button>
            <button
              type="button"
              onClick={() => void share()}
              className="tap-target t-tag px-0.5 pb-0.5 text-[#4e5968] underline decoration-[#8b95a1]/40 underline-offset-2 hover:text-[#191f28] hover:decoration-[#191f28]"
            >
              🔗 {T('share')}
            </button>
          </div>

          {/* ── 방 머리글 (정체성 · 방장 · 소개 · 현황 · 공유) ── */}
          <div className="mt-3 border-t border-[#e5e8eb] pt-4 text-left">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="t-card text-[#191f28] break-keep">{roomName(active.country, active.topic, lang)}</h3>
                <p className="t-tag text-[#6b7684] mt-0.5 flex flex-wrap items-center gap-1">
                  <span>
                    {meta?.host.username
                      ? `${T('host')} π ${meta.host.username}`
                      : T('openFirst')}
                  </span>
                  {meta?.host.mine && <span className="text-[#6b7684]">{T('myRoom')}</span>}
                  {meta && meta.inflow >= HOST_BADGE_AT && (
                    <span className="text-[#191f28] font-bold">🏅 {T('popularHost')}</span>
                  )}
                </p>
              </div>
              {meta?.boosted && (
                <span className="shrink-0 t-tag text-[#191f28] font-bold">🔥 {T('boostActive')}</span>
              )}
            </div>

            {/* 한 줄 소개 — 방장은 바로 고칠 수 있다 */}
            {noticeEditing ? (
              <div className="mt-2">
                <textarea
                  value={noticeDraft}
                  onChange={e => setNoticeDraft(e.target.value)}
                  maxLength={120}
                  placeholder={T('introPh')}
                  className="w-full bg-white border border-[#d1d6db] rounded-md t-body p-2 h-16 outline-none focus:border-[#191f28]"
                />
                <div className="flex gap-1.5 mt-1.5">
                  <button
                    type="button"
                    onClick={() => void saveNotice()}
                    disabled={noticeBusy}
                    className="bg-[#191f28] text-white t-btn px-3 py-1.5 rounded-md disabled:opacity-60"
                  >
                    {T('introSave')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setNoticeEditing(false)}
                    className="t-btn px-3 py-1.5 rounded-md border border-[#d1d6db] text-[#4e5968]"
                  >
                    {T('cancel')}
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-2 border-l border-[#e5e8eb] pl-3">
                <p className="t-body text-[#4e5968] whitespace-pre-line break-words">
                  {noticeText || T('introDefault')}
                </p>
                {meta?.host.mine && (
                  <button
                    type="button"
                    onClick={() => {
                      setNoticeDraft(noticeText);
                      setNoticeEditing(true);
                    }}
                    className="t-tag text-[#6b7684] underline underline-offset-2 hover:text-[#191f28] mt-1"
                  >
                    ✎ {T('editIntro')}
                  </button>
                )}
              </div>
            )}

            <p className="t-tag text-[#6b7684] mt-3">
              {T('posts')} <span translate="no" className="notranslate">{posts.length}</span> · ❤️{' '}
              <span translate="no" className="notranslate">{likeCount}</span> · {T('inflow')}{' '}
              <span translate="no" className="notranslate">{meta?.inflow ?? 0}</span>
            </p>

            <button
              type="button"
              onClick={() => void share()}
              className="mt-3 w-full min-h-[44px] bg-[#191f28] hover:bg-[#2b3340] text-white t-btn rounded-md transition-colors active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#191f28]"
            >
              🔗 {T('share')}
            </button>

            {/* 부스트 — 누구나 방을 밀어 줄 수 있다(0.5 Pi · 24시간). 방장은 그만큼 유입을 받는다. */}
            <div className="mt-3 border-t border-[#e5e8eb] pt-3">
              <p className="t-tag text-[#191f28]">🔥 {T('boost')} · {T('boostPrice')}</p>
              <p className="t-tag text-[#6b7684] mt-0.5">{T('boostRule')}</p>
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
                <p aria-live="polite" className="t-tag text-[#b91c1c] mt-1">
                  {boostMsg}
                </p>
              )}
            </div>
          </div>

          {/* ── 글쓰기 ── */}
          <div className="mt-4 border-t border-[#e5e8eb] pt-3 text-left">
            <label className="block">
              <span className="block t-tag uppercase text-gray-400 mb-1">{T('write')}</span>
              <textarea
                ref={textRef}
                value={body}
                onChange={e => {
                  setBody(e.target.value);
                  if (err) setErr('');
                  if (msg) setMsg('');
                }}
                maxLength={POST_MAX}
                rows={3}
                placeholder={T('writePh')}
                className="w-full bg-white border border-[#d1d6db] rounded-md t-body text-[#191f28] placeholder-[#6b7684] outline-none p-2.5 min-h-[84px] focus:border-[#191f28]"
              />
            </label>

            {/* 고른 사진 미리보기 — 올리기 전에 지울 수 있다 */}
            {photo && (
              <div className="mt-2 flex items-start gap-2">
                <div className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo} alt="" className="w-24 h-24 object-cover rounded-md border border-[#e5e8eb]" />
                  <button
                    type="button"
                    onClick={() => setPhoto(null)}
                    aria-label={T('delete')}
                    className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-black text-white t-tag leading-none"
                  >
                    ✕
                  </button>
                </div>
                <p className="t-tag text-gray-400 pt-1">{T('photo')} · 960px</p>
              </div>
            )}

            {/* 고른 영상 미리보기 */}
            {showVideo && (
              <div className="mt-2">
                <input
                  type="url"
                  inputMode="url"
                  value={videoUrl}
                  onChange={e => {
                    setVideoUrl(e.target.value);
                    if (err) setErr('');
                  }}
                  placeholder={T('videoPh')}
                  className="w-full bg-white border border-[#d1d6db] rounded-md t-body text-[#191f28] placeholder-[#6b7684] outline-none px-2.5 py-2 focus:bg-white focus:border-black"
                />
                {videoUrl.trim() && !videoPreviewId && <p className="t-tag text-[#b91c1c] mt-1">{T('videoBad')}</p>}
                {videoPreviewId && (
                  <div className="mt-1.5 flex items-start gap-2">
                    <div className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`https://i.ytimg.com/vi/${videoPreviewId}/hqdefault.jpg`}
                        alt=""
                        className="w-32 h-[72px] object-cover rounded-md border border-[#e5e8eb]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setVideoUrl('');
                          setShowVideo(false);
                        }}
                        aria-label={T('delete')}
                        className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-black text-white t-tag leading-none"
                      >
                        ✕
                      </button>
                    </div>
                    <p className="t-tag text-gray-400 pt-1">▶ {T('video')}</p>
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-1.5 mt-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                aria-label={T('photo')}
                tabIndex={-1}
                className="sr-only"
                onChange={e => void pickPhoto(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={photoBusy}
                aria-label={T('photo')}
                className="t-btn min-h-[40px] px-3 rounded-lg border border-neutral-300 text-neutral-700 hover:border-black hover:text-black disabled:opacity-60"
              >
                📷 {photoBusy ? '…' : T('photo')}
              </button>
              <button
                type="button"
                onClick={() => setShowVideo(v => !v)}
                aria-pressed={showVideo}
                aria-label={T('video')}
                className={`t-btn min-h-[40px] px-3 rounded-lg border transition-colors ${
                  showVideo ? 'bg-neutral-900 text-white border-neutral-900' : 'border-neutral-300 text-neutral-700 hover:border-black hover:text-black'
                }`}
              >
                🎬 {T('video')}
              </button>
              <span translate="no" className="notranslate t-tag text-gray-400 ml-auto">
                {body.length}/{POST_MAX}
              </span>
              <button
                type="button"
                onClick={() => void submit()}
                disabled={busy}
                className="shrink-0 min-h-[44px] bg-black hover:bg-[#dc2626] disabled:opacity-60 text-white t-btn px-4 rounded-lg transition-all active:scale-95"
              >
                {busy ? T('posting') : T('submit')}
                {!authenticated && ' 🔒'}
              </button>
            </div>

            <div aria-live="polite" role="status">
              {err && <p className="t-tag text-[#b91c1c] mt-1">{err}</p>}
              {!err && msg && <p className="t-tag text-[#191f28] mt-1">✓ {msg}</p>}
            </div>
            <p className="t-tag text-[#6b7684] mt-1">{accessToken ? T('shared') : T('loginHint')}</p>
          </div>

          {/* ── 피드 ── */}
          <div className="mt-3 border-t border-[#e5e8eb]">
            {posts.map(p => (
              <article key={p.id} className="border-b border-[#e5e8eb] py-3 text-left">
                <div className="flex flex-wrap items-center gap-1">
                  <span translate="no" className="notranslate t-tag text-[#6b7684]">
                    π {p.username || 'π'}
                  </span>
                  {p.isHost && (
                    <span className="t-tag text-[#191f28] font-bold">👑 {T('host')}</span>
                  )}
                  {p.mine && <span className="t-tag text-[#6b7684]">{T('mine')}</span>}
                  <span className="ml-auto flex items-center gap-2 shrink-0">
                    <span className="t-tag text-[#6b7684]">{fmtTime(p.createdAt, lang)}</span>
                    {p.mine && confirmDelete !== p.id && (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(p.id)}
                        className="t-tag text-[#6b7684] hover:text-[#b91c1c] underline underline-offset-2"
                      >
                        {T('delete')}
                      </button>
                    )}
                  </span>
                </div>

                {confirmDelete === p.id && (
                  <div className="mt-1.5 flex items-center gap-1.5 border-l border-[#e5e8eb] pl-2 py-1">
                    <span className="t-tag text-[#4e5968]">{T('deleteAsk')}</span>
                    <button
                      type="button"
                      onClick={() => void removePost(p)}
                      className="t-tag bg-[#191f28] text-white rounded px-2 py-1"
                    >
                      {T('delete')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(null)}
                      className="t-tag text-[#4e5968] rounded px-2 py-1 border border-[#d1d6db]"
                    >
                      {T('cancel')}
                    </button>
                  </div>
                )}

                {p.body && <p className="t-body text-[#191f28] mt-1.5 whitespace-pre-line break-words">{p.body}</p>}

                {p.media?.img && (
                  <button
                    type="button"
                    onClick={() => setLightbox(p.media?.img ?? null)}
                    aria-label={T('viewPhoto')}
                    className="mt-2 block w-full aspect-[4/3] max-h-[420px] rounded-md overflow-hidden border border-[#e5e8eb] bg-[#f4f5f7]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.media.img} alt="" loading="lazy" className="w-full h-full object-cover" />
                  </button>
                )}

                {p.media?.video && <YouTubeCard id={p.media.video} short={p.media.short} label={T('video')} />}

                <div className="flex items-center gap-1.5 mt-2 pt-2 border-t border-[#e5e8eb]">
                  <button
                    type="button"
                    onClick={() => void toggleLike(p)}
                    aria-pressed={p.liked}
                    aria-label={`${T(p.liked ? 'liked' : 'like')} ${p.likes}`}
                    className={`min-h-[36px] t-tag px-0 border-b-2 transition-colors ${
                      p.liked
                        ? 'border-[#191f28] text-[#191f28] font-bold'
                        : 'border-transparent text-[#6b7684] hover:text-[#191f28]'
                    }`}
                  >
                    <span aria-hidden>❤️</span> {p.liked ? T('liked') : T('like')}{' '}
                    <span translate="no" className="notranslate">
                      {p.likes}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpenComments(prev => (prev === p.id ? null : p.id))}
                    aria-expanded={openComments === p.id}
                    aria-controls={`comments-${p.id}`}
                    className={`min-h-[36px] t-tag px-0 ml-4 border-b-2 transition-colors ${
                      openComments === p.id
                        ? 'border-[#191f28] text-[#191f28] font-bold'
                        : 'border-transparent text-[#6b7684] hover:text-[#191f28]'
                    }`}
                  >
                    <span aria-hidden>💬</span> {T('comment')}{' '}
                    <span translate="no" className="notranslate">
                      {p.commentCount}
                    </span>
                  </button>
                </div>

                {openComments === p.id && (
                  <div id={`comments-${p.id}`} className="mt-2">
                    {p.comments.length === 0 ? (
                      <p className="t-tag text-[#6b7684]">{T('commentEmpty')}</p>
                    ) : (
                      <ul className="space-y-1.5">
                        {p.comments.map(c => (
                          <li key={c.id} className="flex flex-wrap items-baseline gap-x-1.5">
                            <span translate="no" className="notranslate t-tag text-[#6b7684] shrink-0">
                              π {c.username || 'π'}
                              {c.isHost && ' 👑'}
                            </span>
                            <span className="t-body text-[#4e5968] break-words">{c.body}</span>
                            <span className="t-tag text-[#6b7684] ml-auto shrink-0">{fmtTime(c.createdAt, lang)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <input
                        type="text"
                        value={drafts[p.id] ?? ''}
                        onChange={e => setDrafts(prev => ({ ...prev, [p.id]: e.target.value }))}
                        onKeyDown={e => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            void sendComment(p);
                          }
                        }}
                        maxLength={COMMENT_MAX}
                        placeholder={T('commentPh')}
                        aria-label={T('comment')}
                        className="flex-1 min-w-0 bg-white border border-[#d1d6db] rounded-md t-body text-[#191f28] placeholder-[#6b7684] outline-none px-3 py-2 focus:border-[#191f28]"
                      />
                      <button
                        type="button"
                        onClick={() => void sendComment(p)}
                        disabled={sendingComment === p.id || !(drafts[p.id] ?? '').trim()}
                        className="shrink-0 min-h-[36px] bg-[#191f28] hover:bg-[#2b3340] disabled:opacity-50 text-white t-btn px-3 rounded-md"
                      >
                        {T('commentSend')}
                      </button>
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>

          {postsLoaded && posts.length === 0 && (
            <div className="mt-3 text-left">
              <p className="t-body text-[#6b7684]">{T('empty')}</p>

              {/* 빈 방 안내 — Hangang 공식 팁 1~2장(글·방장·유입 집계에는 잡히지 않는다) */}
              <div className="mt-2 border-t border-[#e5e8eb] pt-3">
                <p className="t-tag uppercase text-[#191f28] font-semibold">
                  📌 {tr(FAN_GUIDE_LABEL.title, lang)}
                </p>
                <p className="t-tag text-[#6b7684] mt-1 leading-[1.6]">{tr(FAN_GUIDE_LABEL.note, lang)}</p>
                <ul className="mt-2 space-y-2">
                  {FAN_GUIDES[active.topic].map(g => (
                    <li key={g.id} className="border-l-2 border-[#d1d6db] pl-2.5 py-0.5">
                      <p className="t-card text-[#191f28] leading-snug">{tr(g.title, lang)}</p>
                      <p className="t-body text-[#4e5968] mt-1 leading-[1.65] break-words">{tr(g.body, lang)}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* 하단 독 여백 — 안드로이드 내비게이션 바와 겹치지 않게 */}
          <div className="h-8" aria-hidden />
        </div>
      )}

      {/* 사진 크게 보기 */}
      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={T('viewPhoto')}
          className="fixed inset-0 z-[2500] bg-black/90 flex items-center justify-center p-3"
          onClick={() => setLightbox(null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lightbox} alt="" className="max-h-full max-w-full object-contain" onClick={e => e.stopPropagation()} />
          <button
            type="button"
            onClick={() => setLightbox(null)}
            className="absolute top-4 right-4 min-h-[40px] px-3 rounded-full bg-white text-black t-btn"
          >
            {T('close')}
          </button>
        </div>
      )}
    </section>
  );
}
