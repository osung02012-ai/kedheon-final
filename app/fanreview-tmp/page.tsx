'use client';

/* 임시 검수 페이지 — 실제 커뮤니티처럼 보이는지 390/1280에서 확인한 뒤 삭제한다. */

import React from 'react';
import FanRoomSection from '../hangang/components/FanRoomSection';

const now = Date.now();
const at = (minutes: number) => new Date(now - minutes * 60_000).toISOString();

const POSTS = [
  {
    id: 901,
    room: 'GLOBAL-KPOP',
    topic: 'kpop',
    body: '어제 잠실 콘서트 다녀왔어요. 앙코르 때 찍은 사진 나눠요 📸 다음 주에 같이 갈 분 있으면 댓글 주세요!',
    media: { img: '/hangang-hero-emerald.jpg' },
    likes: 12,
    username: 'ohsangjo',
    mine: true,
    liked: false,
    isHost: true,
    commentCount: 2,
    comments: [
      { id: 1, body: '사진 너무 좋아요! 저도 다음 주에 갑니다 🙌', username: 'sora_j', mine: false, isHost: false, createdAt: at(38) },
      { id: 2, body: '같이 가요~ 몇 시에 만나요?', username: 'minho_k', mine: false, isHost: false, createdAt: at(21) }
    ],
    createdAt: at(64)
  },
  {
    id: 902,
    room: 'GLOBAL-KPOP',
    topic: 'kpop',
    body: '한강에서 찍은 직캠 올려요. 방 안에서 바로 재생됩니다 🎬',
    media: { video: 'M7lc1UVf-VE', short: false },
    likes: 8,
    username: 'sora_j',
    mine: false,
    liked: true,
    isHost: false,
    commentCount: 0,
    comments: [],
    createdAt: at(120)
  },
  {
    id: 903,
    room: 'GLOBAL-KPOP',
    topic: 'kpop',
    body: '이번 주 금요일 홍대에서 팬미팅 하는데 같이 가실 분? 처음이라 설레네요.',
    media: null,
    likes: 3,
    username: 'minho_k',
    mine: false,
    liked: false,
    isHost: false,
    commentCount: 0,
    comments: [],
    createdAt: at(200)
  }
];

if (typeof window !== 'undefined') {
  const original = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (url.includes('/api/hangang/fanroom?rooms=1')) {
      return new Response(
        JSON.stringify({
          ok: true,
          db: 'ready',
          rooms: [
            { key: 'GLOBAL-KPOP', country: 'GLOBAL', topic: 'kpop', posts: 3, likes: 23, inflow: 14, host: 'ohsangjo', hostMine: true, lastAt: at(64), boostUntil: new Date(now + 864e5).toISOString() },
            { key: 'KR-KPOP', country: 'KR', topic: 'kpop', posts: 1, likes: 1, inflow: 0, host: 'ohsangjo', hostMine: true, lastAt: at(30), boostUntil: null }
          ]
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url.includes('/api/hangang/fanroom?room=')) {
      return new Response(
        JSON.stringify({
          ok: true,
          db: 'ready',
          room: 'GLOBAL-KPOP',
          country: 'GLOBAL',
          topic: 'kpop',
          host: { username: 'ohsangjo', mine: true },
          inflow: 14,
          notice: '한강·K-팝 이야기와 오늘 찍은 사진을 나누는 방. 콘서트 같이 갈 사람 환영!',
          boosted: true,
          count: POSTS.length,
          posts: POSTS
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return original(input, init);
  };
}

export default function FanReviewPage() {
  return (
    <div className="bg-white min-h-screen">
      <div className="max-w-5xl mx-auto px-4 py-3">
        <FanRoomSection lang="KR" initialRoom="GLOBAL-KPOP" />
      </div>
    </div>
  );
}
