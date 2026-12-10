import { hangangMetadata } from './lib/meta';

/**
 * Hangang 세그먼트 기본 메타데이터(국문).
 *  · 실제 카드 문구·주소·이미지는 lib/meta.ts 한 곳에 있다 — page.tsx 의 generateMetadata 가
 *    `?lang=` 에 따라 같은 표에서 언어별 카드를 골라 내보낸다.
 *  · 여기 값은 언어 파라미터가 없을 때의 기본값이자, page 가 메타를 내지 못하는 경우의 안전망이다.
 */
export const metadata = hangangMetadata('KR');

export default function HangangLayout({ children }: { children: React.ReactNode }) {
  return children;
}
