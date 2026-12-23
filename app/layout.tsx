import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Analytics } from "@vercel/analytics/next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import PiProvider from "./components/PiProvider";
import PiFirstVisitModal from "./components/PiFirstVisitModal";
import BeomGuideBot from "./components/BeomGuideBot";
import { PI_TEXT_SCALE_SCRIPT } from "./components/piTextScale";
import { SAFE_BOTTOM_SCRIPT } from "./components/safeAreaBottom";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  /*
    viewport-fit=cover — 2026-12-15 하단 독 겹침 보완
    · 이 값이 없으면 안드로이드 WebView·iOS 가 `env(safe-area-inset-bottom)` 을 0px 로 줄 수 있다.
      그러면 화면이 시스템 내비게이션 바 밑까지 내려가는데도 하단 독이 그 위로 안 올라간다.
    · cover 로 두면 값이 실제로 오고(값이 없는 기기에서는 0), components/safeAreaBottom.ts 의
      바닥값(--pi-nav-inset)이 그 0 을 메운다. 일반 데스크톱 브라우저 화면은 그대로다.
  */
  viewportFit: "cover",
};

export const metadata: Metadata = {  // 검색 결과·브라우저 탭에 한글 '케데헌'이 먼저 읽히도록 제목·설명을 한국어 우선으로 둔다.
  //  · 제목 형식: 케데헌 (Kedheon) — 한글 키워드 + 영문 표기 + 사이트 성격
  //  · 각 앱(/civil · /factfilter · /hangang · /xaea12 · /vendor)은 자기 layout에서 제목·설명을 덮어쓴다.
  title: "케데헌 (Kedheon) — Pi 생태계·Web3 인프라 포털",
  description:
    "케데헌(Kedheon)은 Pi Network 기반 6대 앱을 한곳에서 쓰는 Web3 인프라 포털입니다. 같은 Pi 계정 기준 1표 거버넌스(Civil), AI 팩트체크 원장(FactFilter), K-컬처 여행 패스(한강 Hangang), 실물 경제 거래소(Vendor), 게임 포인트·선물하기 허브(XAEA12). 여기에 Kedheon의 K-놀이 체험 월남뽕 화투와 Pi 결제·보안 QR·BEOM 활동 포인트가 더해집니다.",
  metadataBase: new URL("https://kedheon.com"),
  alternates: { canonical: "https://kedheon.com/" },
  // 브라우저 탭·홈화면 아이콘 — 2026-12-07 확정한 얼굴 확대 + 먹물 'K' 아이콘
  //  (앱 안의 대표 전신 이미지(AppIdentity)는 그대로 두고, 작은 아이콘 자리에만 쓴다.)
  icons: {
    icon: [
      { url: "/kedheon-icon.png", sizes: "256x256", type: "image/png" },
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48" },
    ],
    apple: [{ url: "/apple-icon-kedheon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: "케데헌 (Kedheon) — Pi 생태계·Web3 인프라 포털",
    description:
      "케데헌(Kedheon)은 Pi Network 기반 6대 앱을 한곳에서 쓰는 Web3 인프라 포털입니다. Civil · FactFilter · 한강(Hangang) · Vendor · XAEA12(게임 포인트 · 선물하기). 월남뽕 화투는 Kedheon의 K-놀이 체험입니다.",
    url: "https://kedheon.com",
    siteName: "케데헌 (Kedheon)",
    locale: "ko_KR",
    type: "website",
    images: [
      {
        url: "/kedheon-og.jpg",
        width: 1200,
        height: 630,
        alt: "케데헌(Kedheon) — 흑표범 마패와 KEDHEON.PI 무대",
        type: "image/jpeg",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "케데헌 (Kedheon) — Pi 생태계·Web3 인프라 포털",
    description:
      "케데헌(Kedheon) — Pi Network 기반 Civil · FactFilter · 한강(Hangang) · Vendor · XAEA12(게임 포인트 · 선물하기), 그리고 Kedheon의 K-놀이 체험 월남뽕 화투를 한곳에서.",
    images: ["/kedheon-og.jpg"],
  },
  robots: {
    index: true,
    follow: true,
  },
  verification: {
    google: "D7BsMZOx3-TbN9axPAReuljDMgmrwNKYAHvn9oAXfp0",
    other: {
      "naver-site-verification": "a1ff0c960e239c97b8dedc5864506199d0eed9cb",
    },
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  /*
    문서 언어는 서버가 정한다 — 2026-12-10 감사(H-1)
    · middleware.ts 가 `?lang=` 을 읽어 `x-kd-lang` 헤더로 실어 보낸다(팩트필터·한강).
    · 그래서 `?lang=en` 공유 링크는 첫 페인트부터 <html lang="en"> 이고,
      크롤러·번역기·스크린리더가 문서 언어를 잘못 읽지 않는다.
    · 헤더가 없으면 지금까지처럼 한국어(ko) — 케데헌 대문은 늘 한국어다.
  */
  const headerList = await headers();
  const requestLang = (headerList.get("x-kd-lang") || "ko").trim().toLowerCase();
  const htmlLang = /^[a-z]{2}$/.test(requestLang) ? requestLang : "ko";

  return (
    <html lang={htmlLang} suppressHydrationWarning>
      <head>
        {/*
          Pi Browser(안드로이드 WebView) 글자 배율 자동 보정 — 5개 앱 공통
          · 첫 페인트 전에 --pi-scale 을 정해야 큰 글씨로 그렸다가 줄어드는 깜빡임이 없다.
          · 일반 브라우저에서는 --pi-scale = 1 이라 화면이 예전과 완전히 동일하다.
          · <html> 의 style·data 속성을 하이드레이션 전에 건드리므로 suppressHydrationWarning.
        */}
        <script
          id="pi-text-scale"
          dangerouslySetInnerHTML={{ __html: PI_TEXT_SCALE_SCRIPT }}
        />
        {/*
          하단 시스템 내비게이션 여백 실측 — 2026-12-15 하단 독 겹침 보완
          · 안드로이드 WebView(Pi Browser)는 env(safe-area-inset-bottom) 이 0 으로 오면서
            화면은 내비게이션 바(`||| ○ <`) 밑까지 내려간다. 그 경우 --pi-nav-inset 에 48px 을 넣어
            하단 독(kd-dock-bottom)·범 도우미·본문 끝 여백이 함께 올라간다.
          · 첫 페인트 전에 정해야 독이 내려갔다 올라오지 않는다(PiTextScale 과 같은 이유).
        */}
        <script
          id="pi-nav-inset"
          dangerouslySetInnerHTML={{ __html: SAFE_BOTTOM_SCRIPT }}
        />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <PiProvider>
          {children}
          {/*
            🚪 첫 진입 Pi 로그인 팝업 — 5개 앱(Kedheon · FactFilter · Hangang · Civil · XAEA12) 공통
            · 호스트·경로로 앱을 스스로 판별하고(서브도메인 판별이 먼저), /privacy·/terms·/about·/qr·/verify
              와 공유 딥링크(?topic= · ?vote= …)에서는 스스로 숨는다.
            · 이미 Pi 로그인된 상태에서는 절대 뜨지 않고, [일반 화면 보기]로 닫으면 이 앱 기준 7일간 다시 뜨지 않는다.
            · PiProvider 안쪽에 두는 이유: connect()(Pi.authenticate)를 그대로 쓰기 위해서다.
          */}
          <PiFirstVisitModal />
        </PiProvider>
        {/*
          🐆 범 도우미 — 6대 앱 공통 가이드 봇(API 비용 0원)
          · 호스트·경로로 현재 앱을 스스로 판별하고, /privacy·/terms 에서는 스스로 숨는다.
          · 하단 독(z-1000) 위 bottom-24 에 떠서 독과 겹치지 않는다.
        */}
        <BeomGuideBot />
        {/*
          Vercel Web Analytics — 6개 앱(kedheon.com · civil · factfilter · hangang · xaea12 · vendor) 공통
          · 국가별 방문자, 유입 경로(YouTube·X·인스타·검색), 페이지뷰를 Vercel 대시보드에 자동 집계한다.
          · 데이터는 Vercel 프로젝트의 Analytics 탭에서 [Enable] 을 눌러야 실제로 수집된다(미사용 시 404 → 무해).
        */}
        <Analytics />
      </body>
    </html>
  );
}
