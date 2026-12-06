import type { Metadata } from "next";

export const metadata: Metadata = {
  // 검색 결과에서 '한강(Hangang)' · '케데헌' 키워드가 함께 읽히도록 한국어 제목을 앞세운다.
  title: "한강(Hangang) · 케데헌 K-컬처 여행 패스",
  description:
    "케데헌(Kedheon)의 한강(Hangang) — 서울 콘서트, 용인 민속촌, 부산·경주·제주·전주·강릉·DMZ까지 국내 7개 지역의 숙소·문화·맛집·교통을 Pi 하나로. 10개 언어 안내, Pi KYC 인증, 직거래 수수료 0%.",
  metadataBase: new URL("https://hangang.kedheon.com"),
  alternates: { canonical: "https://hangang.kedheon.com" },
  openGraph: {
    title: "한강(Hangang) · 케데헌 K-컬처 여행 패스",
    description:
      "케데헌(Kedheon)의 한강(Hangang) — 서울 콘서트·용인 민속촌·부산·경주·제주·전주·강릉·DMZ까지 Pi 하나로. 실제 교통 안내와 전국 안전망, 10개 언어, Pi KYC 인증.",
    url: "https://hangang.kedheon.com",
    siteName: "Hangang",
    locale: "ko_KR",
    type: "website",
    images: [
      {
        url: "/hangang-hero-emerald.jpg",
        width: 1024,
        height: 1024,
        alt: "Hangang tiger guardian — classic Korean minhwa painting with emerald night river, full moon and hangang.pi nameplate, Korea-wide K-Culture Pass for Pi",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "한강(Hangang) · 케데헌 K-컬처 여행 패스",
    description:
      "서울·용인·부산·경주·제주·전주·강릉·DMZ — 숙소·문화·맛집·교통을 Pi 하나로. 10개 언어, Pi KYC 인증.",
    images: ["/hangang-hero-emerald.jpg"],
  },
  robots: { index: true, follow: true },
};

export default function HangangLayout({ children }: { children: React.ReactNode }) {
  return children;
}
