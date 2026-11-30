/**
 * 임시 검수용 — 390px 실화면 캡처 후 삭제한다(검색 노출 금지).
 */
import React from 'react';

export const metadata = {
  title: 'shotcheck',
  robots: { index: false, follow: false }
};

export default function ShotCheck() {
  return (
    <div style={{ margin: 0, background: '#fff' }}>
      <iframe
        src="https://hangang.kedheon.com/?v=6123d66"
        title="hangang 390"
        style={{ width: 390, height: 844, border: 0, display: 'block' }}
      />
    </div>
  );
}
