'use client';

/*
 * 임시 검수 프레임 — 390px·1280px iframe 으로 실제 CSS 픽셀 렌더를 캡처한 뒤 삭제한다.
 * (같은 오리진 iframe 이라 지갑 localStorage 도 본진과 똑같이 동작한다.)
 */

import React from 'react';

export default function WolnacheckTmpPage() {
  return (
    <div className="bg-neutral-200 min-h-screen p-4">
      <p className="text-black text-sm font-bold mb-2">390px — 월남뽕 (#wolna)</p>
      <iframe
        src="/#wolna"
        title="wolna 390"
        style={{ width: 390, height: 1080, border: 0, background: '#fff' }}
      />
      <p className="text-black text-sm font-bold mt-6 mb-2">1280px — 월남뽕 (#wolna)</p>
      <iframe
        src="/#wolna"
        title="wolna 1280"
        style={{ width: 1280, height: 900, border: 0, background: '#fff' }}
      />
    </div>
  );
}
