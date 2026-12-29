import type { Metadata } from 'next';
import FactFilterApp from './FactFilterApp';
import { FACTFILTER_ORIGIN, factTopicUrl, findFactTopic } from './topics';
import { findFromContext } from './fromContext';

/**
 * /factfilter — 서버 진입점.
 *
 *  · 화면 본체는 'use client' 인 FactFilterApp(구 page.tsx)이 그대로 담당한다.
 *  · 이 파일이 서버에 남아 있는 이유는 `?topic=<slug>` 공유 주소의 메타데이터 때문이다.
 *    클라이언트 컴포넌트는 metadata/generateMetadata 를 내보낼 수 없어서, X·구글 크롤러가
 *    보는 제목·설명·canonical·OpenGraph 는 여기서 토픽별로 만든다.
 *  · `?lang=en` 으로 공유된 링크는 카드 제목·설명·이미지까지 전부 영문으로 내려보낸다.
 *    (X 에 영어로 답글을 달 때 한글 카드가 뜨던 문제)
 *  · 토픽 목록은 app/factfilter/topics.ts — 사이트맵(app/sitemap.ts)과 같은 출처를 쓴다.
 */

const SITE_URL = FACTFILTER_ORIGIN;
const OG_IMAGE = '/factfilter-og.png';
const OG_IMAGE_EN = '/factfilter-og-en.png';

/** 토픽 파라미터가 없을 때(=앱 기본 화면)의 제목·설명. layout.tsx 와 같은 톤을 유지한다. */
const BASE_TITLE = 'FactFilter · 케데헌 1차 출처 팩트체크 원장';
const BASE_DESCRIPTION =
  '케데헌(Kedheon)의 팩트체크 앱 FactFilter — 사토시 지갑 이동 루머 · 중국 디지털 위안 2027년 전면 강제 · OpenAI P=BQP · BNPi $BOPI · 162조 미래대응기금까지 최신 이슈를 1차 원문과 대조하고, 238개국 언론 책임 원장과 제보 증거 SHA-256 봉인을 제공합니다.';

/** 같은 기본 화면의 영문 메타(`?lang=en`). */
const BASE_TITLE_EN = 'FactFilter · Kedheon Primary-Source Fact-Check Ledger';
const BASE_DESCRIPTION_EN =
  'FactFilter by Kedheon checks viral claims against primary sources — the Satoshi wallet rumour, China’s “digital yuan everywhere in 2027” story, OpenAI P=BQP, BNPi $BOPI and Korea’s 162 trillion won fund — with a 238-country accountability ledger and SHA-256 sealed evidence.';

type FactFilterPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** `?topic=`·`?t=` 값이 배열로 와도 첫 값만 쓴다. */
function firstValue(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

export async function generateMetadata({ searchParams }: FactFilterPageProps): Promise<Metadata> {
  const params = await searchParams;
  const isEn = String(firstValue(params.lang)).toLowerCase() === 'en';
  const topic = findFactTopic(firstValue(params.topic) || firstValue(params.t));

  // 알 수 없는 slug 면 기본 화면 그대로 — canonical 만 앱 대문으로 못박는다.
  if (!topic) {
    if (isEn) {
      const url = `${SITE_URL}/?lang=en`;
      return {
        title: BASE_TITLE_EN,
        description: BASE_DESCRIPTION_EN,
        alternates: { canonical: url },
        openGraph: {
          title: BASE_TITLE_EN,
          description: BASE_DESCRIPTION_EN,
          url,
          siteName: 'FactFilter · Kedheon',
          locale: 'en_US',
          type: 'website',
          images: [
            {
              url: OG_IMAGE_EN,
              width: 1200,
              height: 630,
              alt: 'FactFilter — no room for false claims. Primary-source fact-checks, 238-country ledger, SHA-256 evidence seal.',
              type: 'image/png',
            },
          ],
        },
        twitter: {
          card: 'summary_large_image',
          title: BASE_TITLE_EN,
          description: BASE_DESCRIPTION_EN,
          images: [OG_IMAGE_EN],
        },
      };
    }
    return {
      title: BASE_TITLE,
      description: BASE_DESCRIPTION,
      alternates: { canonical: `${SITE_URL}/` },
    };
  }

  const publishedTime = topic.date.replace(/\./g, '-');
  /** 토픽 전용 OG 가 있으면 그것을, 없으면 사이트 기본 OG 를 쓴다. */
  const og = topic.ogImage ?? {
    url: isEn ? OG_IMAGE_EN : OG_IMAGE,
    width: 1200,
    height: 630,
    type: 'image/png',
  };

  if (isEn) {
    const url = `${factTopicUrl(topic.slug)}&lang=en`;
    const title = `${topic.titleEn} · FactFilter`;
    const description = `Kedheon FactFilter · ${topic.descEn}`;
    const ogAlt = `FactFilter fact-check — ${topic.titleEn}`;

    return {
      title,
      description,
      alternates: { canonical: url },
      openGraph: {
        title,
        description,
        url,
        siteName: 'FactFilter · Kedheon',
        locale: 'en_US',
        type: 'article',
        publishedTime,
        images: [
          {
            url: og.url,
            width: og.width,
            height: og.height,
            alt: ogAlt,
            type: og.type,
          },
        ],
      },
      twitter: {
        card: 'summary_large_image',
        title,
        description,
        images: [og.url],
      },
    };
  }

  const url = factTopicUrl(topic.slug);
  const title = `${topic.titleKo} · FactFilter`;
  const description = `케데헌 FactFilter · ${topic.descKo}`;
  const ogAlt = `FactFilter 팩트체크 — ${topic.titleKo}`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      siteName: 'FactFilter · 케데헌',
      locale: 'ko_KR',
      type: 'article',
      publishedTime,
      images: [
        {
          url: og.url,
          width: og.width,
          height: og.height,
          alt: ogAlt,
          type: og.type,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [og.url],
    },
  };
}

export default async function FactFilterPage({ searchParams }: FactFilterPageProps) {
  /*
    공유 링크의 첫 HTML 이 곧 그 기사다 — 2026-12-14(SSR)
    · 예전에는 클라이언트가 mount 뒤에 `?topic=` 을 읽어 카드를 펼쳤기 때문에,
      서버가 내려준 HTML 은 모든 `?topic=<slug>` 주소가 대문(`/`)과 똑같은 '접힌 목록'이었다.
      → 구글 서치콘솔 '사용자가 선택한 표준이 없는 중복 페이지' 경고의 원인.
    · 이제 서버가 같은 `?topic=`·`?t=` 값을 메타(generateMetadata)와 같은 findFactTopic 으로 읽어
      그 카드의 슬러그를 초기값으로 내려준다 — 서버 HTML 단계에서 `aria-expanded="true"` 와
      결론 요약·1차 출처 링크가 함께 실린다.
    · 없는 slug 면 null — 대문과 똑같은 접힌 목록 그대로(메타도 대문 기준).
  */

  /*
    공유 링크의 첫 페인트가 곧 화면 언어다 — 2026-12-10 감사(H-1)
    · 예전에는 클라이언트가 mount 뒤에 `?lang=` 을 읽어 setLang 해서,
      서버가 내려준 HTML 은 늘 한국어였고 하이드레이션 때 한 번 깜빡었다.
    · 이제 서버가 같은 `?lang=` 을 읽어 사실을 초기값으로 내려준다.
      `?lang=en` → 첫 화면부터 영문, `?lang=ko` → 한국어 고정.
      파라미터가 없으면 지금까지처럼 브라우저 언어를 본다(langFixed=false).
  */
  const params = await searchParams;
  const raw = String(firstValue(params.lang)).trim().toLowerCase().split('-')[0];
  const initialLang = raw === 'en' ? 'EN' : raw === 'ko' ? 'KO' : undefined;
  /** 토픽 슬러그 — `?topic=` 우선, `?t=` 도 같은 값으로 본다(메타와 동일한 findFactTopic). */
  const topic = findFactTopic(firstValue(params.topic) || firstValue(params.t));
  /** 돌아가기 문맥 바 — 화이트리스트에 있는 `?from=` 키만 서버 HTML 단계부터 실린다(2026-12-23 P0-D). */
  const fromContext = findFromContext(firstValue(params.from));
  return (
    <FactFilterApp
      initialLang={initialLang}
      langFixed={initialLang !== undefined}
      initialTopicSlug={topic?.slug ?? null}
      initialFrom={fromContext?.key ?? null}
    />
  );
}
