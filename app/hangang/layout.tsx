import type { Metadata } from "next";

export const metadata: Metadata = {
  // 검색 결과에서 '한강(Hangang)' · '케데헌' 키워드가 함께 읽히도록 한국어 제목을 앞세운다.
  title: "한강(Hangang) · 케데헌 K-컬처 여행 가이드",
  description:
    "케데헌(Kedheon)의 한강(Hangang) — 서울 콘서트, 용인 민속촌, 부산·경주·제주·전주·강릉·DMZ까지 국내 7개 지역의 숙소·문화·맛집·교통 안내를 10개 언어로 무료로. 도착·공연 예매·궁궐·안전망·한글 도우미까지 한곳에.",
  // 표준 주소 — hangang.kedheon.com/ 와 kedheon.com/hangang 이 같은 화면이라 오리진 한 곳만 알린다.
  metadataBase: new URL("https://hangang.kedheon.com"),
  alternates: { canonical: "https://hangang.kedheon.com/" },
  // 탭·홈화면 아이콘은 한강 호랑이 얼굴 + 먹물 'H' (앱 안 대표 이미지는 layout/page가 따로 쓴다)
  icons: {
    icon: [{ url: "/hangang-icon.png", sizes: "256x256", type: "image/png" }],
    apple: [{ url: "/apple-icon-hangang.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: "한강(Hangang) · 케데헌 K-컬처 여행 가이드",
    description:
      "서울 콘서트·용인 민속촌·부산·경주·제주·전주·강릉·DMZ까지 실제 교통 안내와 전국 안전망, 10개 언어, 한글 도우미.",
    url: "https://hangang.kedheon.com/",
    siteName: "Hangang",
    locale: "ko_KR",
    type: "website",
    images: [
      {
        url: "/hangang-hero-emerald.jpg",
        width: 1024,
        height: 1024,
        alt: "Hangang tiger guardian — classic Korean minhwa painting with emerald night river, full moon and hangang.pi nameplate",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "한강(Hangang) · 케데헌 K-컬처 여행 가이드",
    description:
      "서울·용인·부산·경주·제주·전주·강릉·DMZ — 숙소·문화·맛집·교통 안내를 10개 언어로. 한글 도우미·팬심방까지.",
    images: ["/hangang-hero-emerald.jpg"],
  },
  robots: { index: true, follow: true },
};

export default function HangangLayout({ children }: { children: React.ReactNode }) {
  return children;
}
