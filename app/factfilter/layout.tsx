import type { Metadata } from 'next';

/**
 * FactFilter 전용 메타데이터 — X(트위터)·메신저 공유 시 대표 카드가 또렷이 나오게 한다.
 *  · 페이지(app/factfilter/page.tsx)는 'use client'라 metadata를 내보낼 수 없어 이 layout에서 설정한다.
 *  · 대표 이미지: /factfilter-og.png (1200×630) — 최신 팩트체크 주제(CEX.IO 파이 상폐 · WLFI · USAID Files) 반영.
 *  · 제목·설명은 최신 팩트체크와 원장 성격을 그대로 담되, 가짜 AI 판정 같은 과장은 쓰지 않는다.
 */

/**
 * 표준 주소(canonical) — 같은 앱이 두 주소로 열리기 때문이다.
 *   · https://factfilter.kedheon.com/  (Pi 개발자 콘솔에 등록한 오리진)
 *   · https://kedheon.com/factfilter   (본도메인 경로)
 * 둘 다 같은 화면이라, 검색엔진에는 오리진 한 곳만 표준으로 알린다(중복 페이지 알림 대응).
 * 끝의 `/`까지 포함해 본도메인 표기(https://kedheon.com/)와 같은 형식으로 맞춘다.
 */
const SITE_URL = 'https://factfilter.kedheon.com/';
const OG_IMAGE = '/factfilter-og.png';

// 검색 결과에서 '케데헌' 한글 키워드와 앱 이름이 함께 읽히도록 한국어 제목을 앞세운다.
const TITLE = 'FactFilter · 케데헌 1차 출처 팩트체크 원장';
const DESCRIPTION =
  '케데헌(Kedheon)의 팩트체크 앱 FactFilter — OpenAI P=BQP 루머 · BNPi $BOPI · 162조 미래대응기금 · CEX.IO 파이 상폐까지 최신 이슈를 1차 원문과 대조하고, 238개국 언론 책임 원장과 제보 증거 SHA-256 봉인을 제공합니다.';
const OG_TITLE = 'FactFilter · 케데헌 1차 출처 팩트체크 — 허위·왜곡 보도가 숨을 곳은 없다';
const OG_DESCRIPTION =
  '케데헌(Kedheon) FactFilter — OpenAI P=BQP 루머 · BNPi $BOPI · 162조 미래대응기금 · CEX.IO 파이 상폐를 1차 원문과 대조. 제보는 실DB 원장에 남고, 증거는 SHA-256 지문으로 봉인됩니다.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: SITE_URL },
  // 탭·홈화면 아이콘은 FactFilter 흑표범 얼굴 + 먹물 'F' (앱 안 OG·대표 이미지는 그대로)
  icons: {
    icon: [{ url: '/factfilter-icon.png', sizes: '256x256', type: 'image/png' }],
    apple: [{ url: '/apple-icon-factfilter.png', sizes: '180x180', type: 'image/png' }]
  },
  openGraph: {
    title: OG_TITLE,
    description: OG_DESCRIPTION,
    url: SITE_URL,
    siteName: 'FactFilter',
    locale: 'ko_KR',
    type: 'website',
    images: [
      {
        url: OG_IMAGE,
        width: 1200,
        height: 630,
        alt: 'FactFilter — 허위·왜곡 보도가 숨을 곳은 없다 (최신 팩트체크: OpenAI P=BQP · BNPi $BOPI · 162조 미래대응기금 · CEX.IO 파이 상폐)',
        type: 'image/png'
      }
    ]
  },
  twitter: {
    card: 'summary_large_image',
    title: OG_TITLE,
    description: OG_DESCRIPTION,
    images: [OG_IMAGE]
  },
  robots: { index: true, follow: true }
};

export default function FactFilterLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      {/*
        BoPi Avenue 소유권·방문자 적립 검증 스크립트 (bnpi.ch)
        · bnpi.ch 의 [확인] 버튼은 https://factfilter.kedheon.com/?lang=en 의 초기 HTML 을 서버에서 fetch 해
          <script src="https://bnpi.ch/avenue.js" data-app="…"> 태그를 찾는다.
        · 그래서 클라이언트 useEffect 주입이 아니라, 이 layout(서버 컴포넌트)이 SSR HTML 에 그대로 내려준다.
        · FactFilter 범위(app/factfilter)에만 두어 kedheon.com 대문·hangang 등 다른 서브도메인에는 들어가지 않는다.
        · data-app 값(24자)은 발급 그대로 고정 — 임의로 바꾸지 않는다.
      */}
      {/*
        · React 19 SSR 은 JSX <script async /> 를 async="" 로 직렬화하고 <head> 로 끌어올린다.
          그러면 bnpi.ch 검증이 찾는 원문 문자열과 어긋난다.
        · 그래서 원본 문자열 그대로 <body> 안(children 뒤)에 내려보낸다 — async="" 없음, 호이스팅 없음.
      */}
      <div
        aria-hidden="true"
        hidden
        suppressHydrationWarning
        dangerouslySetInnerHTML={{
          __html: '<script src="https://bnpi.ch/avenue.js" data-app="KKgGqxHjksU1060672w3kPI7" async></script>'
        }}
      />
    </>
  );
}
