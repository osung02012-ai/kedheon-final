import type { Metadata } from 'next';

/**
 * Civil 전용 메타데이터 — civil.kedheon.com(미들웨어 rewrite)으로 들어와도
 * 브라우저 탭·검색 결과에 Kedheon 기본 제목이 아니라 Civil의 고유 제목이 뜨게 한다.
 *  · 페이지(app/civil/page.tsx)는 'use client'라 metadata를 내보낼 수 없어 이 layout에서 설정한다.
 *  · 검색 결과에서 '케데헌' 한글 키워드와 앱 이름이 함께 읽히도록 한국어 제목을 앞세운다.
 */

const SITE_URL = 'https://civil.kedheon.com';

const TITLE = 'Civil · π KYC 1인 1표 지향 현안·선거 투표·시민 제보';
const DESCRIPTION =
  '케데헌(Kedheon)의 연계 확장 앱 Civil — π KYC 1인 1표를 지향하는 시범 투표로 238개국 현안과 선거를 다룹니다(현재 주요국 시범 운영 · 표는 이 기기에 기록, 서버 원장 연동 중). 부정·불합리·생활 피해는 시민 제보로 모아 1표와 서명으로 공유하고, 금전·노동·소비자 피해 구제가 필요할 때만 공식 기관 창구를 안내합니다. 해커톤 제출 본체는 Kedheon · FactFilter · Hangang 3개 앱입니다.';
const OG_TITLE = 'Civil · π KYC 1인 1표 지향 시범 투표·시민 제보';
const OG_DESCRIPTION =
  '케데헌 연계 확장 앱 Civil — π KYC 1인 1표를 지향하는 시범 투표와 시민 제보. 238개국 지원(주요국 시범 운영), 피해 제보·공유, 필요할 때만 여는 공식 구제 창구. 해커톤 제출 본체 3앱은 Kedheon · FactFilter · Hangang입니다.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: SITE_URL },
  // 탭·홈화면 아이콘 — K·F·H 와 같은 한지·호랑이 물결 바탕에 뮤즈 붓글씨 'C' + 원형 PI 인장
  //  (앱 안의 대표 얼굴 civil-hero.webp 암행어사 범은 그대로 둔다)
  icons: {
    icon: [{ url: '/civil-icon.png', sizes: '256x256', type: 'image/png' }],
    apple: [{ url: '/apple-icon-civil.png', sizes: '180x180', type: 'image/png' }]
  },
  openGraph: {
    title: OG_TITLE,
    description: OG_DESCRIPTION,
    url: SITE_URL,
    siteName: 'Civil',
    locale: 'ko_KR',
    type: 'website',
    // 링크 공유 카드에도 앱의 얼굴(암행어사 범)이 뜨게 한다.
    // 카카오톡·페이스북 같은 크롤러는 WebP 썸네일을 읽지 못하는 경우가 있어
    // 같은 그림의 PNG를 먼저 두고(다른 앱의 og.png 관례와 동일) WebP를 함께 둔다.
    images: [
      {
        url: `${SITE_URL}/civil-hero-og.png`,
        width: 512,
        height: 512,
        alt: 'Civil · π KYC 1인 1표 현안·선거 투표·시민 제보',
      },
      {
        url: `${SITE_URL}/civil-hero.webp`,
        width: 512,
        height: 512,
        alt: 'Civil · π KYC 1인 1표 현안·선거 투표·시민 제보',
      },
    ],
  },
  twitter: {
    card: 'summary',
    title: OG_TITLE,
    description: OG_DESCRIPTION,
    images: [`${SITE_URL}/civil-hero-og.png`, `${SITE_URL}/civil-hero.webp`],
  },
  robots: { index: true, follow: true },
};

export default function CivilLayout({ children }: { children: React.ReactNode }) {
  return children;
}
