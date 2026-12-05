/**
 * QR 결제 링크의 공개 오리진 판정.
 *  · Vercel·PiNet 프록시 뒤에서는 x-forwarded-host / x-forwarded-proto 가 진짜 도메인이다.
 *  · 우리 도메인(kedheon.com, *.kedheon.com), Vercel 프리뷰, localhost 만 신뢰하고
 *    그 밖의 호스트(프록시 내부 주소·IP)는 운영 도메인으로 고정한다.
 *    — 임의 호스트가 서명 QR 링크에 섞여 피싱 도메인으로 유도되는 것을 막는다.
 */
const ALLOWED_HOST = /(^|\.)kedheon\.com$|(^|\.)vercel\.app$|^localhost(:\d+)?$|^127\.0\.0\.1(:\d+)?$/;

function firstHeader(value: string | null): string {
  if (!value) return '';
  return value.split(',')[0].trim();
}

export function qrPublicOrigin(req: Request): string {
  const host = firstHeader(req.headers.get('x-forwarded-host') || null) || firstHeader(req.headers.get('host') || null);
  const lower = host.toLowerCase();
  const proto = (firstHeader(req.headers.get('x-forwarded-proto') || null) || '').toLowerCase();
  if (!ALLOWED_HOST.test(lower)) return 'https://kedheon.com';
  const scheme = lower.startsWith('localhost') || lower.startsWith('127.0.0.1') ? 'http' : proto === 'http' ? 'http' : 'https';
  return `${scheme}://${lower}`;
}

export function qrPublicUrl(req: Request, token: string, lang?: string): string {
  const params = new URLSearchParams({ t: token });
  if (lang && /^[A-Za-z]{2,5}$/.test(lang)) params.set('l', lang.toUpperCase());
  return `${qrPublicOrigin(req)}/qr?${params.toString()}`;
}
