import type { Metadata } from "next";

/**
 * Vendor 전용 메타데이터.
 * 루트 레이아웃의 Kedheon 제목을 그대로 두면 브라우저 탭·공유 카드·검색 결과에
 * "Kedheon"만 뜨고 Vendor가 사라진다(설계서 5.1 · 12번). 그래서 앱 세그먼트에서 덮어쓴다.
 */
export const metadata: Metadata = {
  // 검색 결과에서 '케데헌' 한글 키워드와 앱 이름이 함께 읽히도록 한국어 제목을 앞세운다.
  title: "Vendor · 케데헌 실물 경제 거래소",
  description:
    "케데헌(Kedheon)의 Vendor — 238개국에서 인력·동네 당근·B2B 실물을 Pi로 직거래. 모집→예약→완료 상태 잠금, 이행(만남·택배·컨테이너·원격)과 정산(즉시·30/70 분할) 분리, Pi KYC 1계정과 실거래 원장만이 신뢰가 됩니다. 10개국어.",
  metadataBase: new URL("https://vendor.kedheon.com"),
  alternates: { canonical: "/" },
  openGraph: {
    title: "Vendor · 케데헌 실물 경제 거래소",
    description:
      "케데헌(Kedheon)의 Vendor — 인력·동네 장터·중장비를 238개국에서 Pi로 직거래. 상태·이행·정산을 나눠 두고, 신뢰는 검증된 실거래 원장에서만 나옵니다.",
    url: "https://vendor.kedheon.com",
    siteName: "Vendor",
    locale: "ko_KR",
    type: "website",
    images: [
      {
        url: "/vendor-hero.png",
        width: 1024,
        height: 1024,
        alt: "Vendor — merchant cat with a needle and a satellite, VENDOR nameplate",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Vendor · 케데헌 실물 경제 거래소",
    description:
      "바늘에서 위성까지 — 인력·물물교환·실물을 Pi KYC 1계정으로. 조건은 한 줄로, 신뢰는 원장에서.",
    images: ["/vendor-hero.png"],
  },
  robots: { index: true, follow: true },
};

export default function VendorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
