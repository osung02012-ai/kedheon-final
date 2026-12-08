import type { Metadata } from 'next';

/**
 * 검수용 임시 페이지 (2026-12-08, 배포 후 삭제)
 *
 * `?only=<id>` 로 부르면 그 프레임만 화면 왼쪽 위(0,0)에 붙는다 → 브라우저 창을 그대로 캡처한 뒤
 * 왼쪽 w×h 만 잘라 쓰면 실제 뷰포트 폭에서 렌더된 결과가 된다.
 * iframe 문서는 같은 프로덕션 서버가 내려주므로 미디어쿼리·줄바꿈·가로 넘침이 실제와 같다.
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

export default async function ReviewPage({
  searchParams
}: {
  searchParams: Promise<{ only?: string }>;
}) {
  const { only } = await searchParams;
  const picked = only ? FRAMES.find(f => f.id === only) : undefined;

  if (picked) {
    return (
      <div style={{ position: 'absolute', top: 0, left: 0, width: picked.w, height: picked.h, overflow: 'hidden' }}>
        <iframe
          id={`frame-${picked.id}`}
          src={picked.src}
          title={picked.label}
          width={picked.w}
          height={picked.h}
          style={{ border: 0, display: 'block' }}
        />
      </div>
    );
  }

  return (
    <main className="p-4 space-y-6 bg-neutral-100">
      <h1 className="t-card text-black">검수용 임시 화면 — 배포 후 삭제</h1>
      {FRAMES.map(f => (
        <section key={f.id} className="space-y-1">
          <h2 className="t-tag text-neutral-600">{f.label}</h2>
          <div style={{ width: f.w, height: f.h }} className="bg-white border border-neutral-300 overflow-hidden">
            <iframe src={f.src} title={f.label} width={f.w} height={f.h} style={{ border: 0 }} />
          </div>
        </section>
      ))}
    </main>
  );
}
