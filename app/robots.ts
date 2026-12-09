import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';

/**
 * robots.txt — 모든 호스트에서 크롤링 허용, 사이트맵은 그 호스트의 것으로 알린다.
 *  · 서브도메인(civil·factfilter·hangang·xaea12·vendor)에서도 /robots.txt 는
 *    middleware.ts 가 리라이트하지 않고 그대로 서빙된다.
 *  · 그래서 요청 호스트를 읽어 `Sitemap: https://<그 호스트>/sitemap.xml` 을 쓴다.
 */
function requestHost(raw: string | null): string {
  if (!raw) return '';
  return raw.split(',')[0].trim().toLowerCase().split(':')[0];
}

export default async function robots(): Promise<MetadataRoute.Robots> {
  const headerList = await headers();
  const host = requestHost(headerList.get('x-forwarded-host') || headerList.get('host'));
  const siteHost = host === 'kedheon.com' || host.endsWith('.kedheon.com') ? host : 'kedheon.com';
  const origin = `https://${siteHost}`;

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        // API·결제 서버 라우트는 검색 대상이 아니다(문서는 /privacy·/terms 로 안내).
        disallow: ['/api/', '/pass', '/verify'],
      },
    ],
    sitemap: `${origin}/sitemap.xml`,
    host: origin,
  };
}
