import type { Metadata } from 'next';

/**
 * 검수용 임시 페이지 (2026-12-08, 배포 후 삭제)
 *
 * 라이브 화면을 실제 뷰포트 폭(390 / 1280)으로 렌더해 눈으로 확인하기 위한 틀이다.
 * iframe 안의 문서는 같은 프로덕션 서버에서 그대로 내려오므로, 폭에 따른 미디어쿼리·
 * 줄바꿈·가로 넘침이 실제 휴대폰/데스크톱과 같게 동작한다.
 */
export const metadata: Metadata = {
  title: '검수용 임시 화면 (배포 후 삭제)',
  robots: { index: false, follow: false }
};

const FRAMES = [
  { id: 'ff-m', label: 'FactFilter · 모바일 390×844', src: '/factfilter', w: 390, h: 844 },
  { id: 'ff-m-en', label: 'FactFilter · 모바일 390×844 · EN', src: '/factfilter?lang=en', w: 390, h: 844 },
  { id: 'ff-m-tall', label: 'FactFilter · 모바일 390×2600', src: '/factfilter', w: 390, h: 2600 },
  { id: 'ff-d', label: 'FactFilter · 데스크톱 1280×800', src: '/factfilter', w: 1280, h: 800 },
  { id: 'hg-m', label: 'Hangang · 모바일 390×844', src: '/hangang', w: 390, h: 844 },
  { id: 'hg-m-en', label: 'Hangang · 모바일 390×844 · EN', src: '/hangang?lang=en', w: 390, h: 844 },
  { id: 'hg-m-tall', label: 'Hangang · 모바일 390×2600', src: '/hangang', w: 390, h: 2600 },
  { id: 'hg-d', label: 'Hangang · 데스크톱 1280×800', src: '/hangang', w: 1280, h: 800 }
];

export default function ReviewPage() {
  return (
    <main className="p-4 space-y-6 bg-neutral-100">
      <h1 className="t-card text-black">검수용 임시 화면 — 배포 후 삭제</h1>
      {FRAMES.map(f => (
        <section key={f.id} className="space-y-1">
          <h2 className="t-tag text-neutral-600">{f.label}</h2>
          <div
            id={f.id}
            style={{ width: f.w, height: f.h }}
            className="bg-white border border-neutral-300 overflow-hidden"
          >
            <iframe src={f.src} title={f.label} width={f.w} height={f.h} style={{ border: 0 }} />
          </div>
        </section>
      ))}
    </main>
  );
}
