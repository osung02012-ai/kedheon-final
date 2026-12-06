'use client';

/*
 * 임시 검수 프레임 — 390px·1280px iframe 으로 실제 CSS 픽셀 렌더를 캡처한 뒤 삭제한다.
 * (같은 오리진 iframe 이라 지갑 localStorage 도 본진과 똑같이 동작한다.)
 * iframe 이 #wolna 로 스크롤되지 않는 브라우저가 있어, 로드 후 한 번 직접 맞춘다.
 */

import React from 'react';

function jumpToWolna(e: React.SyntheticEvent<HTMLIFrameElement>) {
  const w = e.currentTarget.contentWindow;
  if (!w) return;
  const go = () => {
    try {
      const el = w.document.getElementById('wolna');
      if (!el) return;
      const top = el.getBoundingClientRect().top + w.scrollY - 10;
      w.scrollTo(0, Math.max(0, top));
    } catch {
      /* 다른 오리진이면 그냥 둔다 */
    }
  };
  setTimeout(go, 400);
  setTimeout(go, 1600);
}

export default function WolnacheckTmpPage() {
  return (
    <div className="bg-neutral-200 min-h-screen p-4">
      <p className="text-black text-sm font-bold mb-2">390px — 월남뽕 (#wolna)</p>
      <iframe
        src="/"
        title="wolna 390"
        onLoad={jumpToWolna}
        style={{ width: 390, height: 1080, border: 0, background: '#fff' }}
      />
      <p className="text-black text-sm font-bold mt-6 mb-2">1280px — 월남뽕 (#wolna)</p>
      <iframe
        src="/"
        title="wolna 1280"
        onLoad={jumpToWolna}
        style={{ width: 1280, height: 900, border: 0, background: '#fff' }}
      />
    </div>
  );
}
