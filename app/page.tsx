import type { Metadata } from 'next';
import HomeApp from './HomeApp';
import { homeLangFromParam } from './lib/homeLang';

/**
 * kedheon.com 대문 — 서버 진입점.
 *
 *  · 화면 본체는 'use client' 인 HomeApp 이 그대로 담당한다(예전 page.tsx).
 *  · 이 파일이 서버에 남아 있는 이유는 ① 공유 주소의 메타데이터 ② 첫 페인트 언어 때문이다.
 *    클라이언트 컴포넌트는 metadata/generateMetadata 를 내보낼 수 없어서, X·구글 크롤러가
 *    보는 title·description·OpenGraph·Twitter 카드는 여기서 언어별로 만든다.
 *
 *  · 2026-12-13 브랜드 1단계(주군 승인) — 대문의 기본 언어가 **영어**로 바뀌었다.
 *      - 언어 없음 / `?lang=en` → 영문 카드 (예전 영문 공유 링크도 그대로 산다)
 *      - `?lang=ko`·`?lang=kr`  → 국문 카드
 *      - 그 밖의 언어 코드       → 화면은 EN 문구로 폴백하므로 영문 카드
 *    언어 해석은 app/lib/homeLang.ts 한 곳에서만 한다(HomeApp·/about 과 같은 표).
 *  · 첫 페인트부터 올바른 언어로 그리도록 계산한 언어를 HomeApp 에 initialLang 으로 넘긴다.
 *    (`<html lang>` 은 middleware.ts 의 x-kd-lang 헤더 → 루트 layout 이 맞춘다.)
 */

type KedheonHomeProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** `?lang=` 값이 배열로 와도 첫 값만 쓴다. */
function firstValue(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

const ORIGIN = 'https://kedheon.com';
const EN_URL = `${ORIGIN}/?lang=en`;
const KR_URL = `${ORIGIN}/?lang=ko`;
const OG_IMAGE = '/kedheon-og.jpg';

const EN_TITLE = 'Kedheon (케데헌) — your gateway to Korean culture, powered by Pi';
const EN_DESCRIPTION =
  'Kedheon is an independent gateway to Korean culture, powered by Pi. Start with Hangang for the Seoul experience — arrival, transit, stays, tickets, food and safety in ten languages — then FactFilter for primary-source fact-checking, the Wolnambbong K-play game and the Kedheon.pi Pass. Sign in with Pi, pay with a one-time secure QR and earn BEOM rewards.';
const EN_OG_DESCRIPTION =
  'Your gateway to Korean culture, powered by Pi — Hangang for the Seoul experience, FactFilter, Wolnammbong and Kedheon.pi Pass with Pi sign-in and secure QR.';

const KR_TITLE = '케데헌 (Kedheon) — 한국 문화를 만나는 입구, 그리고 Pi로 이어지는 길';
const KR_DESCRIPTION =
  '케데헌(Kedheon)은 한국 문화를 만나는 입구입니다. 한강(Hangang)에서 서울 경험을 시작하고, 팩트필터(FactFilter)로 1차 원문을 확인하고, 월남뽕 K-놀이와 Kedheon.pi Pass로 Pi 로그인·간편 결제까지 — 하나의 π 계정으로 이어집니다.';

/** 영문 카드(기본) — canonical 은 공유 주소를 그대로 둔다. */
function enMetadata(canonical: string): Metadata {
  return {
    title: EN_TITLE,
    description: EN_DESCRIPTION,
    alternates: { canonical },
    openGraph: {
      title: EN_TITLE,
      description: EN_OG_DESCRIPTION,
      url: canonical,
      siteName: 'Kedheon',
      locale: 'en_US',
      type: 'website',
      images: [
        {
          url: OG_IMAGE,
          width: 1200,
          height: 630,
          alt: 'Kedheon — gateway to Korean culture, powered by Pi',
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

export async function generateMetadata({ searchParams }: KedheonHomeProps): Promise<Metadata> {
  const params = await searchParams;
  const raw = String(firstValue(params.lang)).trim().toLowerCase();
  const lang = homeLangFromParam(raw);

  // 국문 공유 주소 — `?lang=ko` 만 국문 카드를 쓴다.
  if (lang === 'KR') {
    return {
      title: KR_TITLE,
      description: KR_DESCRIPTION,
      alternates: { canonical: KR_URL },
      openGraph: {
        title: KR_TITLE,
        description: KR_DESCRIPTION,
        url: KR_URL,
        siteName: '케데헌 (Kedheon)',
        locale: 'ko_KR',
        type: 'website',
        images: [
          {
            url: OG_IMAGE,
            width: 1200,
            height: 630,
            alt: '케데헌(Kedheon) — 흑표범 마패와 KEDHEON.PI 무대',
            type: 'image/jpeg'
          }
        ]
      },
      twitter: {
        card: 'summary_large_image',
        title: KR_TITLE,
        description: KR_DESCRIPTION,
        images: [OG_IMAGE]
      }
    };
  }

  // `?lang=en` 은 예전 영문 공유 주소를 canonical 로 유지하고, 기본(언어 없음)은 대문 자신.
  return enMetadata(raw === 'en' ? EN_URL : ORIGIN + '/');
}

export default async function KedheonHome({ searchParams }: KedheonHomeProps) {
  const params = await searchParams;
  // 첫 페인트 언어 — HomeApp 이 그대로 초기 state 로 쓴다(기본 EN).
  return <HomeApp initialLang={homeLangFromParam(firstValue(params.lang)) ?? undefined} />;
}
