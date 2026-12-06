import type { Metadata } from "next";

export const metadata: Metadata = {
  // 검색 결과에서 '케데헌' 한글 키워드와 앱 이름이 함께 읽히도록 한국어 제목을 앞세운다.
  title: "XAEA12 · 케데헌 N Pi 모자람 채우기",
  description:
    "케데헌(Kedheon)의 XAEA12 — BNPi 집·한강 여행·생태계 주문이 N Pi 모자랄 때 파이오니어가 1 Pi씩 채우거나 한 번에 마무리합니다. Test-Pi 리허설 → 메인넷 2단계, 10개 언어, 유명인·개인정보·추첨 없는 3대 안전장치.",
  metadataBase: new URL("https://xaea12.kedheon.com"),
  alternates: { canonical: "https://xaea12.kedheon.com" },
  openGraph: {
    title: "XAEA12 · 케데헌 N Pi 모자람 채우기",
    description:
      "케데헌(Kedheon) 생태계의 상호부조 놀이터: N Pi 모자란 이야기를 파이오니어들이 1 Pi씩, 또는 한 번에 채웁니다. @사용자명과 순수 Pi만, 상품·추첨 없음.",
    url: "https://xaea12.kedheon.com",
    siteName: "XAEA12",
    locale: "ko_KR",
    type: "website",
    images: [
      {
        url: "/xaea12-hero.jpg",
        width: 1024,
        height: 1024,
        alt: "XAEA12 — neon panther with an X emblem and PIONEER, gold coins in its paw, xaea12.pi nameplate",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "XAEA12 · 케데헌 N Pi 모자람 채우기",
    description:
      "N Pi 모자란 이야기를 1 Pi씩 또는 한 번에. 지금은 Test-Pi 리허설, 다음은 온체인 Pi.",
    images: ["/xaea12-hero.jpg"],
  },
  robots: { index: true, follow: true },
};

export default function Xaea12Layout({ children }: { children: React.ReactNode }) {
  return children;
}
