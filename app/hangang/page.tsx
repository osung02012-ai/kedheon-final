import type { Metadata } from 'next';
import HangangApp from './HangangApp';
import { LANG_PARAM, type Lang } from './lib/i18n';
import { hangangMetadata } from './lib/meta';

/**
 * /hangang — 서버 진입점.
 *
 *  · 화면 본체는 'use client' 인 HangangApp 이 그대로 담당한다(예전 page.tsx).
 *  · 이 파일이 서버에 남아 있는 이유는 공유 주소의 메타데이터 때문이다.
 *    클라이언트 컴포넌트는 metadata/generateMetadata 를 내보낼 수 없어서, X·구글 크롤러가
 *    보는 title·description·OpenGraph·Twitter 카드는 여기서 언어별로 만든다.
 *      - `?lang=en`  → 영문 카드 (영문 X 답글의 링크만 국문으로 뜨던 문제)
 *      - 언어 없음 / `?lang=ko` → 국문 카드 (예전과 같은 기본값)
 *      - 나머지 `?lang=zh·ja·es·vi·fr·pt·ru·id` → 앱 화면과 같은 언어의 카드
 *  · 문구·주소·이미지는 app/hangang/lib/meta.ts 한 곳에서 나온다(layout.tsx 와 같은 표).
 */

type HangangPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** `?lang=` 값이 배열로 와도 첫 값만 쓴다. */
function firstValue(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

/** URL 언어 코드 → 앱 언어. 앱 본문과 같은 표(LANG_PARAM)를 쓴다. */
function langFromParam(raw: string): Lang | null {
  const code = raw.trim().toLowerCase();
  if (!code) return null;
  return LANG_PARAM[code] ?? LANG_PARAM[code.split('-')[0]] ?? null;
}

export async function generateMetadata({ searchParams }: HangangPageProps): Promise<Metadata> {
  const params = await searchParams;
  const lang = langFromParam(firstValue(params.lang)) ?? 'KR';
  return hangangMetadata(lang);
}

export default function HangangPage() {
  return <HangangApp />;
}
