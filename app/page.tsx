import type { Metadata } from 'next';
import HomeApp from './HomeApp';

/**
 * kedheon.com 대문 — 서버 진입점.
 *
 *  · 화면 본체는 'use client' 인 HomeApp 이 그대로 담당한다(예전 page.tsx).
 *  · 이 파일이 서버에 남아 있는 이유는 공유 주소의 메타데이터 때문이다.
 *    클라이언트 컴포넌트는 metadata/generateMetadata 를 내보낼 수 없어서, X·구글 크롤러가
 *    보는 title·description·OpenGraph·Twitter 카드는 여기서 언어별로 만든다.
 *      - `?lang=en` → 영문 카드 (영문 X 답글의 링크 카드만 국문으로 뜨던 문제, 2026-12-10 보고)
 *      - 언어 없음 / 그 밖의 값 → 국문 카드 (루트 layout.tsx 의 기본값 그대로 — 중복 canonical 없음)
 *  · FactFilter(app/factfilter/page.tsx)·Hangang(app/hangang/page.tsx)과 같은 방식이다.
 *
 *  · 대문 본문은 지금처럼 한국어가 기본이다(2026-12-10 확정: 케데헌 대문은 한국어 고정).
 *    `?lang=en` 은 크롤러·미리보기가 읽는 카드만 영문으로 내려보낸다.
 */

type KedheonHomeProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** `?lang=` 값이 배열로 와도 첫 값만 쓴다. */
function firstValue(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

/** 영문 카드의 표준 주소 — 같은 화면의 영문 공유 주소. */
const EN_URL = 'https://kedheon.com/?lang=en';
const OG_IMAGE = '/kedheon-og.jpg';

const EN_TITLE = 'Kedheon — Pi ecosystem & Web3 infrastructure portal';
const EN_DESCRIPTION =
  'Kedheon is a Web3 infrastructure portal for six apps on Pi Network — Civil (KYC one-person-one-vote governance), FactFilter (AI fact-check ledger), Hangang (K-culture travel pass), Vendor, XAEA12 (game points & gifting) and the Korean hwatu game Wolnamppong, with Pi payments, secure QR and BEOM rewards.';
const EN_OG_DESCRIPTION =
  'Six apps on Pi Network in one place — Civil · FactFilter · Hangang · Vendor · XAEA12 (game points & gifting) · Wolnamppong hwatu. Pi payments, secure QR and BEOM rewards.';

export async function generateMetadata({ searchParams }: KedheonHomeProps): Promise<Metadata> {
  const params = await searchParams;
  const raw = String(firstValue(params.lang)).trim().toLowerCase().split('-')[0];

  // 국문(기본)은 루트 layout.tsx 의 메타데이터를 그대로 쓴다 — canonical 을 두 곳에서 겹쳐 쓰지 않는다.
  if (raw !== 'en') return {};

  return {
    title: EN_TITLE,
    description: EN_DESCRIPTION,
    alternates: { canonical: EN_URL },
    openGraph: {
      title: EN_TITLE,
      description: EN_OG_DESCRIPTION,
      url: EN_URL,
      siteName: 'Kedheon',
      locale: 'en_US',
      type: 'website',
      images: [
        {
          url: OG_IMAGE,
          width: 1200,
          height: 630,
          alt: 'Kedheon — black leopard mapae and the KEDHEON.PI stage',
          type: 'image/jpeg'
        }
      ]
    },
    twitter: {
      card: 'summary_large_image',
      title: EN_TITLE,
      description: EN_OG_DESCRIPTION,
      images: [OG_IMAGE]
    }
  };
}

export default function KedheonHome() {
  return <HomeApp />;
}
