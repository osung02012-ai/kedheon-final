import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { FACT_TOPICS, FACTFILTER_ORIGIN, factTopicUrl } from './factfilter/topics';

/**
 * 사이트맵 — 요청이 들어온 호스트에 맞는 URL 만 돌려준다.
 *
 *  · kedheon.com(본도메인) : 대문 · 6대 앱 경로 · 약관/개인정보 · FactFilter 토픽(경로형)
 *  · factfilter.kedheon.com : 앱 대문 + `?topic=<slug>` 토픽 8종 (이 호스트의 정식 주소)
 *  · 그 밖의 앱 서브도메인    : 그 앱 대문
 *
 *  왜 호스트별로 나누는가:
 *   - Search Console 의 URL 접두어 속성(https://kedheon.com/)에는 같은 호스트의 URL 만
 *     제출해야 한다. 다른 호스트(factfilter.kedheon.com 등)의 URL 을 섞으면
 *     'URL 이 허용되지 않음' 경고가 붙는다.
 *   - 그래서 서브도메인은 자기 호스트의 사이트맵(/sitemap.xml)으로 따로 제출한다.
 *   - middleware.ts 가 /sitemap.xml 을 모든 호스트에서 그대로 통과시키기 때문에,
 *     이 파일 하나가 x-forwarded-host 를 읽어 호스트별 목록을 만든다.
 */

/** 앱 서브도메인 — middleware.ts 의 HOST_PREFIX 와 같은 목록. */
const APP_HOSTS = ['civil.kedheon.com', 'factfilter.kedheon.com', 'hangang.kedheon.com', 'xaea12.kedheon.com', 'vendor.kedheon.com'];

const MAIN_ORIGIN = 'https://kedheon.com';

function requestHost(raw: string | null): string {
  if (!raw) return '';
  return raw.split(',')[0].trim().toLowerCase().split(':')[0];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const headerList = await headers();
  const host = requestHost(headerList.get('x-forwarded-host') || headerList.get('host'));
  const now = new Date();

  const entry = (url: string, priority: number, changeFrequency: 'daily' | 'weekly' | 'yearly' = 'daily'): MetadataRoute.Sitemap[number] => ({
    url,
    lastModified: now,
    changeFrequency,
    priority,
  });

  // 1) FactFilter 서브도메인 — 앱 대문 + 실제 존재하는 팩트체크 토픽 8종
  if (host === 'factfilter.kedheon.com') {
    return [
      entry(`${FACTFILTER_ORIGIN}/`, 1.0),
      ...FACT_TOPICS.map(topic => entry(factTopicUrl(topic.slug), 0.8)),
    ];
  }

  // 2) 그 밖의 앱 서브도메인 — 그 앱 대문 하나
  if (APP_HOSTS.includes(host)) {
    return [entry(`https://${host}/`, 1.0)];
  }

  // 3) kedheon.com 본도메인(그리고 미리보기·pinet 등 알 수 없는 호스트)
  return [
    entry(MAIN_ORIGIN, 1.0),
    entry(`${MAIN_ORIGIN}/civil`, 0.9),
    entry(`${MAIN_ORIGIN}/factfilter`, 0.9),
    entry(`${MAIN_ORIGIN}/hangang`, 0.9),
    entry(`${MAIN_ORIGIN}/xaea12`, 0.9),
    entry(`${MAIN_ORIGIN}/vendor`, 0.9),
    // FactFilter 토픽 — 본도메인 경로형 주소. canonical 은 factfilter.kedheon.com/?topic=… 로 모인다.
    ...FACT_TOPICS.map(topic => entry(`${MAIN_ORIGIN}/factfilter?topic=${topic.slug}`, 0.8)),
    entry(`${MAIN_ORIGIN}/privacy`, 0.5, 'yearly'),
    entry(`${MAIN_ORIGIN}/terms`, 0.5, 'yearly'),
  ];
}
