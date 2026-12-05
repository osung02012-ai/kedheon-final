import type { Metadata } from 'next';
import QrPayClient from './QrPayClient';
import { normalizeQrLang, qrLangFromAcceptLanguage } from './qr-i18n';
import { headers } from 'next/headers';

/**
 * /qr?t=<token>&l=<lang> — QR 스캔 결제 페이지 (서버 래퍼)
 *  · 토큰 검증·카운트다운·Pi 결제는 QrPayClient(클라이언트)가 한다.
 *  · 여기서는 언어(l 파라미터 → 없으면 브라우저 Accept-Language → EN)만 정해 넘긴다.
 *  · 결제 링크는 검색에 노출되면 안 되므로 noindex.
 */

export const metadata: Metadata = {
  title: '스마트 보안 QR 결제 · 케데헌 (Kedheon)',
  description: '지갑 주소를 노출하지 않는 일회용 서명 토큰으로 Pi 결제를 검증합니다.',
  robots: { index: false, follow: false }
};

export const dynamic = 'force-dynamic';

export default async function QrPage({
  searchParams
}: {
  searchParams: Promise<{ t?: string | string[]; l?: string | string[] }>;
}) {
  const sp = await searchParams;
  const rawToken = Array.isArray(sp.t) ? sp.t[0] : sp.t;
  const rawLang = Array.isArray(sp.l) ? sp.l[0] : sp.l;

  let lang = normalizeQrLang(rawLang);
  if (!lang) {
    const headerList = await headers();
    lang = qrLangFromAcceptLanguage(headerList.get('accept-language'));
  }

  return <QrPayClient token={(rawToken || '').slice(0, 4096)} lang={lang} />;
}
