/* ------------------------------------------------------------------
 * Hangang — 서버 메타데이터 (title · description · Open Graph · Twitter 카드)
 *
 *  · `?lang=en` 처럼 공유 주소에 언어가 붙어 있으면, 크롤러가 보는 카드도 그 언어로 내려보낸다.
 *    (영문으로 쓴 X 답글의 링크 카드만 국문으로 뜨던 문제)
 *  · 앱 본문(HangangApp)이 'use client' 라 metadata 를 스스로 낼 수 없어서, 서버 진입점
 *    (page.tsx)이 generateMetadata 로 이 표를 돌려준다. 국문 기본값은 layout.tsx 도 같은 표를 쓴다.
 *  · 국문·영문은 카드에 맞춰 직접 쓴 문장, 나머지 8개 언어는 앱 첫 화면에서 이미 쓰는 문장
 *    (UI.appIdentity · appSummary · heroTag1 · heroTag2)을 그대로 가져온다 — 화면과 카드가
 *    서로 다른 말을 하지 않게.
 *  · 대외 명칭은 `Kedheon.pi` (내부 은어 금지).
 * ------------------------------------------------------------------ */
import type { Metadata } from 'next';
import { LANG_TAG, ui, type Lang } from './i18n';

/** 표준 주소 — hangang.kedheon.com/ 와 kedheon.com/hangang 이 같은 화면이라 오리진 한 곳만 알린다. */
export const HANGANG_ORIGIN = 'https://hangang.kedheon.com/';

/**
 * 대표 이미지 — 1200×630 전용 영문 OG(2026-12-23).
 *  기존 1024×1024 정사각 아트를 그대로 쓰면 X·메신저 카드에서 좌우가 잘려 보이고
 *  영문 공유 링크에도 국문·정사각 카드가 뜨던 문제를 없앤다.
 *  원화(hangang-hero-emerald.jpg)는 앱 첫 화면 얼굴로 그대로 남기고, 공유 카드만 1.91:1 전용본이다.
 */
const OG_IMAGE = '/og/hangang-og-en.jpg';
const OG_IMAGE_WIDTH = 1200;
const OG_IMAGE_HEIGHT = 630;
const OG_IMAGE_ALT =
  'Hangang — K-culture travel guide, Seoul to Jeju. A tiger in hanbok and gat beneath a full moon over an emerald river; free in 10 languages.';

/** Open Graph 의 locale 표기(언어_지역). */
const OG_LOCALE: Record<Lang, string> = {
  KR: 'ko_KR', EN: 'en_US', CN: 'zh_CN', JP: 'ja_JP', ES: 'es_ES',
  VN: 'vi_VN', FR: 'fr_FR', PT: 'pt_PT', RU: 'ru_RU', ID: 'id_ID'
};

type Copy = { title: string; description: string; ogTitle: string; ogDescription: string };

/** 국문 — 검색 결과에서 '한강(Hangang)'·'케데헌' 키워드가 함께 읽히도록 한국어를 앞세운다. */
const KR: Copy = {
  title: '한강(Hangang) · 케데헌 K-컬처 여행 가이드',
  description:
    '케데헌(Kedheon)의 한강(Hangang) — 서울 콘서트, 용인 민속촌, 부산·경주·제주·전주·DMZ까지 국내 7개 지역의 숙소·문화·맛집·교통 안내를 10개 언어로 무료로. 도착·공연 예매·궁궐·안전망·한글 도우미까지 한곳에.',
  ogTitle: '한강(Hangang) · 케데헌 K-컬처 여행 가이드',
  ogDescription:
    '서울 콘서트·용인 민속촌·부산·경주·제주·전주·DMZ까지 실제 교통 안내와 전국 안전망, 10개 언어, 한글 도우미.'
};

/** 영문 — X 에 영어로 쓴 답글의 링크 카드가 국문으로 뜨던 문제를 없앤다. */
const EN: Copy = {
  title: 'Hangang · Kedheon.pi K-culture travel guide',
  description:
    'Hangang by Kedheon.pi — hotels, culture, food and real transit info for 7 regions across Korea, free in 10 languages. Airport arrival, concert booking, palaces, a safety net and a Hangul helper in one place.',
  ogTitle: 'Hangang · Kedheon.pi — K-culture travel guide, Seoul to Jeju',
  ogDescription:
    'Hotels, culture, food and real transit info for 7 regions — Seoul, Yongin, Busan, Gyeongju, Jeju, Jeonju and the DMZ — free in 10 languages. Concert booking, palaces, a safety net and a Hangul helper.'
};

/** 나머지 언어 — 앱 첫 화면의 문장(정체성 한 줄·요약·태그)을 그대로 쓴다(새로 지어낸 문장 없음). */
function localized(lang: Lang): Copy {
  const title = `Hangang · ${ui('appIdentity', lang)}`;
  const description = `${ui('appSummary', lang)} · ${ui('heroTag1', lang)} · ${ui('heroTag2', lang)}`;
  return { title, description, ogTitle: title, ogDescription: description };
}

function copyFor(lang: Lang): Copy {
  if (lang === 'KR') return KR;
  if (lang === 'EN') return EN;
  return localized(lang);
}

/** 그 언어의 공유 주소 — 국문은 쿼리 없이 대문 그대로. */
export function hangangUrl(lang: Lang): string {
  return lang === 'KR' ? HANGANG_ORIGIN : `${HANGANG_ORIGIN}?lang=${LANG_TAG[lang]}`;
}

/** hreflang — 같은 화면의 10개 언어판을 검색엔진에 알린다. 기본값은 국문 대문. */
const LANGUAGES: Record<string, string> = {
  'x-default': HANGANG_ORIGIN,
  ko: HANGANG_ORIGIN,
  en: hangangUrl('EN'),
  zh: hangangUrl('CN'),
  ja: hangangUrl('JP'),
  es: hangangUrl('ES'),
  vi: hangangUrl('VN'),
  fr: hangangUrl('FR'),
  pt: hangangUrl('PT'),
  ru: hangangUrl('RU'),
  id: hangangUrl('ID')
};

/** 한 언어의 완성된 메타데이터. layout.tsx(국문 기본값)와 page.tsx(?lang=)가 같이 쓴다. */
export function hangangMetadata(lang: Lang = 'KR'): Metadata {
  const c = copyFor(lang);
  const url = hangangUrl(lang);

  return {
    title: c.title,
    description: c.description,
    metadataBase: new URL(HANGANG_ORIGIN),
    alternates: { canonical: url, languages: LANGUAGES },
    // 탭·홈화면 아이콘은 한강 호랑이 얼굴 + 먹물 'H' (앱 안 대표 이미지는 아래 OG 가 따로 쓴다)
    icons: {
      icon: [{ url: '/hangang-icon.png', sizes: '256x256', type: 'image/png' }],
      apple: [{ url: '/apple-icon-hangang.png', sizes: '180x180', type: 'image/png' }]
    },
    openGraph: {
      title: c.ogTitle,
      description: c.ogDescription,
      url,
      siteName: 'Hangang · Kedheon.pi',
      locale: OG_LOCALE[lang],
      type: 'website',
      images: [
        {
          url: OG_IMAGE,
          width: OG_IMAGE_WIDTH,
          height: OG_IMAGE_HEIGHT,
          type: 'image/jpeg',
          alt: OG_IMAGE_ALT
        }
      ]
    },
    twitter: {
      card: 'summary_large_image',
      title: c.ogTitle,
      description: c.ogDescription,
      images: [OG_IMAGE]
    },
    robots: { index: true, follow: true }
  };
}
