'use client';

/*
 * 임시 검수 프레임 — 390px·1280px iframe 으로 실제 CSS 픽셀 렌더를 캡처한 뒤 삭제한다.
 *  · 같은 오리진 iframe 이라 지갑 localStorage 도 본진과 똑같이 동작한다.
 *  · iframe 안 스크롤바를 숨겨 390/1280 렌더 폭이 실제 기기 폭과 같게 만든다.
 *  · 로드 직후 #wolna 로 스크롤해 섹션만 프레임 안에 담는다.
 */

import React from 'react';

function prep(e: React.SyntheticEvent<HTMLIFrameElement>) {
  const w = e.currentTarget.contentWindow;
  if (!w) return;
  const go = () => {
    try {
      const d = w.document;
      d.documentElement.style.scrollbarWidth = 'none';
      const el = d.getElementById('wolna');
      if (!el) return;
      const y = el.getBoundingClientRect().top + w.scrollY - 64;
      w.scrollTo(0, Math.max(0, y));
    } catch {
      /* 다른 오리진이면 그냥 둔다 */
    }
  };
  [250, 700, 1400, 2400, 3800].forEach(ms => setTimeout(go, ms));
}

export default function WolnacheckTmpPage() {
  return (
    <div className="bg-neutral-200 min-h-screen p-4">
      <p className="text-black text-sm font-bold mb-2">390px — 월남뽕 (#wolna)</p>
      <iframe
        src="/"
        title="wolna 390"
        onLoad={prep}
        style={{ width: 390, height: 660, border: 0, background: '#fff' }}
      />
      <p className="text-black text-sm font-bold mt-6 mb-2">1280px — 월남뽕 (#wolna)</p>
      <iframe
        src="/"
        title="wolna 1280"
        onLoad={prep}
        style={{ width: 1280, height: 600, border: 0, background: '#fff' }}
      />
    </div>
  );
}
