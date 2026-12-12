import type { Metadata } from 'next';
import AboutApp from './AboutApp';
import { homeLangFromParam } from '../lib/homeLang';

/**
 * /about — kedheon 독립 브랜드 소개 (2026-12-13 브랜드 1단계, 주군 승인)
 *
 *  · 검색 자산: `케데헌 뜻`·`kedheon meaning`·`what is kedheon` 에 답하는 한 페이지.
 *  · 기본은 영어(EN), `?lang=ko` 로 국문. 화면 본체는 'use client' 인 AboutApp 이 담당하고,
 *    이 파일은 크롤러·공유 카드가 읽는 메타데이터와 첫 페인트 언어를 맡는다.
 *  · IP 가드레일: 작품 캐릭터·로고·OST·극중 그룹명 금지. 작품 이름은 `공식 제휴 아님`
 *    고지 범위에서만 쓴다.
 */

type AboutPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function firstValue(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

const ORIGIN = 'https://kedheon.com';
const EN_URL = `${ORIGIN}/about`;
const KR_URL = `${ORIGIN}/about?lang=ko`;
const OG_IMAGE = '/kedheon-og.jpg';

const EN_TITLE = 'About Kedheon — what “kedheon (케데헌)” means';
const EN_DESCRIPTION =
  'Kedheon (케데헌) is an independent gateway to Korean culture, powered by Pi. Where the name comes from, what Hangang · Kedheon · FactFilter · Wolnambbong each do, and why this project is not affiliated with Netflix or KPop Demon Hunters.';
const KR_TITLE = '케데헌 소개 — kedheon(케데헌) 뜻과 하는 일';
const KR_DESCRIPTION =
  '케데헌(Kedheon)은 Pi로 이어지는 한국 문화의 입구입니다. kedheon은 케데헌의 로마자 표기이며, 한강(Hangang)·케데헌·팩트필터(FactFilter)·월남뽕 네 앱의 역할과 독립 브랜드 원칙, 공식 제휴 아님 고지를 정리했습니다.';

export async function generateMetadata({ searchParams }: AboutPageProps): Promise<Metadata> {
  const params = await searchParams;
  const lang = homeLangFromParam(firstValue(params.lang));

  if (lang === 'KR') {
    return {
      title: KR_TITLE,
      description: KR_DESCRIPTION,
      alternates: { canonical: KR_URL, languages: { en: EN_URL, ko: KR_URL } },
      openGraph: {
        title: KR_TITLE,
        description: KR_DESCRIPTION,
        url: KR_URL,
        siteName: '케데헌 (Kedheon)',
        locale: 'ko_KR',
        type: 'website',
        images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: '케데헌(Kedheon) 소개', type: 'image/jpeg' }]
      },
      twitter: {
        card: 'summary_large_image',
        title: KR_TITLE,
        description: KR_DESCRIPTION,
        images: [OG_IMAGE]
      }
    };
  }

  return {
    title: EN_TITLE,
    description: EN_DESCRIPTION,
    alternates: { canonical: EN_URL, languages: { en: EN_URL, ko: KR_URL } },
    openGraph: {
      title: EN_TITLE,
      description: EN_DESCRIPTION,
      url: EN_URL,
      siteName: 'Kedheon',
      locale: 'en_US',
      type: 'website',
      images: [
        {
          url: OG_IMAGE,
          width: 1200,
          height: 630,
          alt: 'About Kedheon — gateway to Korean culture, powered by Pi',
          type: 'image/jpeg'
        }
      ]
    },
    twitter: {
      card: 'summary_large_image',
      title: EN_TITLE,
      description: EN_DESCRIPTION,
      images: [OG_IMAGE]
    }
  };
}

export default async function AboutPage({ searchParams }: AboutPageProps) {
  const params = await searchParams;
  const lang = homeLangFromParam(firstValue(params.lang));
  return <AboutApp initialLang={lang === 'KR' ? 'KR' : 'EN'} />;
}
