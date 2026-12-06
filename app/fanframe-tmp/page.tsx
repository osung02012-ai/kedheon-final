'use client';

/* 임시 검수 프레임 — 390px·1280px iframe으로 실제 CSS 픽셀 렌더를 캡처한 뒤 삭제한다. */

import React from 'react';

export default function FanFramePage() {
  return (
    <div className="bg-neutral-200 min-h-screen p-4">
      <p className="text-black text-sm font-bold mb-2">390px — mock</p>
      <iframe src="/fanreview-tmp" title="fan review 390" style={{ width: 390, height: 2100, border: 0, background: '#fff' }} />
      <p className="text-black text-sm font-bold mt-6 mb-2">1280px — mock</p>
      <iframe src="/fanreview-tmp" title="fan review 1280" style={{ width: 1280, height: 1500, border: 0, background: '#fff' }} />
      <p className="text-black text-sm font-bold mt-6 mb-2">390px — live</p>
      <iframe src="https://hangang.kedheon.com/?tab=fan&room=GLOBAL-KPOP" title="fan live 390" style={{ width: 390, height: 1400, border: 0, background: '#fff' }} />
    </div>
  );
}
