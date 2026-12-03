import type { Metadata } from 'next';

/**
 * Civil 전용 메타데이터 — civil.kedheon.com(미들웨어 rewrite)으로 들어와도
 * 브라우저 탭·검색 결과에 Kedheon 기본 제목이 아니라 Civil의 고유 제목이 뜨게 한다.
 *  · 페이지(app/civil/page.tsx)는 'use client'라 metadata를 내보낼 수 없어 이 layout에서 설정한다.
 *  · 검색 결과에서 '케데헌' 한글 키워드와 앱 이름이 함께 읽히도록 한국어 제목을 앞세운다.
 */

const SITE_URL = 'https://civil.kedheon.com';

const TITLE = 'Civil · 케데헌 KYC 1인 1표 거버넌스';
const DESCRIPTION =
  '케데헌(Kedheon)의 Civil — KYC 실명 인증으로 1인 1표를 보장하는 238개국 거버넌스 DApp. 내 국가 안건만 투표하고 다른 나라는 참관하며, 시민이 직접 안건을 올리면 즉시 투표가 열립니다.';
const OG_TITLE = 'Civil · 케데헌 KYC 1인 1표 거버넌스';
const OG_DESCRIPTION =
  '케데헌(Kedheon) Civil — 238개국 KYC 실명 1인 1표 거버넌스. 내 국가 안건만 투표, 타국은 참관, 시민 제안은 즉시 투표로.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: SITE_URL },
  openGraph: {
    title: OG_TITLE,
    description: OG_DESCRIPTION,
    url: SITE_URL,
    siteName: 'Civil',
    locale: 'ko_KR',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: OG_TITLE,
    description: OG_DESCRIPTION,
  },
  robots: { index: true, follow: true },
};

export default function CivilLayout({ children }: { children: React.ReactNode }) {
  return children;
}
