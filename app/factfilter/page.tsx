import type { Metadata } from 'next';
import FactFilterApp from './FactFilterApp';
import { FACTFILTER_ORIGIN, factTopicUrl, findFactTopic } from './topics';

/**
 * /factfilter — 서버 진입점.
 *
 *  · 화면 본체는 'use client' 인 FactFilterApp(구 page.tsx)이 그대로 담당한다.
 *  · 이 파일이 서버에 남아 있는 이유는 `?topic=<slug>` 공유 주소의 메타데이터 때문이다.
 *    클라이언트 컴포넌트는 metadata/generateMetadata 를 내보낼 수 없어서, X·구글 크롤러가
 *    보는 제목·설명·canonical·OpenGraph 는 여기서 토픽별로 만든다.
 *  · 토픽 목록은 app/factfilter/topics.ts — 사이트맵(app/sitemap.ts)과 같은 출처를 쓴다.
 */

const SITE_URL = FACTFILTER_ORIGIN;
const OG_IMAGE = '/factfilter-og.png';

/** 토픽 파라미터가 없을 때(=앱 기본 화면)의 제목·설명. layout.tsx 와 같은 톤을 유지한다. */
const BASE_TITLE = 'FactFilter · 케데헌 AI 팩트체크 원장';
const BASE_DESCRIPTION =
  '케데헌(Kedheon)의 팩트체크 앱 FactFilter — 사토시 지갑 이동 루머 · OpenAI P=BQP · BNPi $BOPI · 162조 미래대응기금 · CEX.IO 파이 상폐까지 최신 이슈를 1차 원문과 대조하고, 238개국 언론 책임 원장과 제보 증거 SHA-256 봉인을 제공합니다.';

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
  const topic = findFactTopic(firstValue(params.topic) || firstValue(params.t));

  // 알 수 없는 slug 면 기본 화면 그대로 — canonical 만 앱 대문으로 못박는다.
  if (!topic) {
    return {
      title: BASE_TITLE,
      description: BASE_DESCRIPTION,
      alternates: { canonical: `${SITE_URL}/` },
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
      publishedTime: topic.date.replace(/\./g, '-'),
      images: [
        {
          url: OG_IMAGE,
          width: 1200,
          height: 630,
          alt: ogAlt,
          type: 'image/png',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [OG_IMAGE],
    },
  };
}

export default function FactFilterPage() {
  return <FactFilterApp />;
}
