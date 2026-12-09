import type { Metadata } from 'next';
import PassHub from './PassHub';

/**
 * /pass — Kedheon.pi Pass 통합 허브 (마패 · 해금 매트릭스 · 결제 내역 · 내보내기)
 *
 *  · 개인 결제 내역이 있는 페이지다 → 검색 비공개(noindex), 사이트맵 제외, Cache-Control no-store.
 *  · /verify 는 이 화면으로 301 (외부에 뿌린 링크 호환).
 *  · 서브도메인(hangang.kedheon.com 등)에서도 같은 화면이 열리도록 middleware COMMON_PREFIXES 에 '/pass' 가 있다.
 */
export const metadata: Metadata = {
  title: 'Kedheon.pi Pass — 내 마패와 결제 내역',
  description: 'Kedheon.pi Pass 30일 이용권의 해금 상태, 결제 내역, 영수증 검증을 한 화면에서 확인합니다.',
  robots: { index: false, follow: false },
  alternates: { canonical: 'https://kedheon.com/pass' }
};

export const dynamic = 'force-dynamic';

export default function PassPage() {
  return <PassHub />;
}
