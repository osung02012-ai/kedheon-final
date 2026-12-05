import { NextResponse } from 'next/server';
import { verifyQrToken } from '../../../lib/qrToken';
import { rateLimit } from '../../../lib/rateLimit';

/**
 * GET /api/qr/verify?t=<token> — 스마트 보안 QR 토큰 검증
 *
 *  · 서명(HMAC-SHA256)·형식·만료(exp, 5분)를 서버에서 다시 확인한다.
 *  · valid=true 일 때만 payload 를 돌려주며, 그 안에도 지갑 주소는 없다.
 *  · 만료는 서명 오류와 구분해 expired=true 로 알린다(화면 문구가 달라진다).
 *
 * 응답: { ok, valid, expired, remainingSec, reason, payload }
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function clientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim() || 'unknown';
  return req.headers.get('x-real-ip')?.trim() || 'unknown';
}

export async function GET(req: Request) {
  const limit = rateLimit(`qr-verify:${clientIp(req)}`, 240, 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { ok: false, error: '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds), 'Cache-Control': 'no-store' } }
    );
  }

  const token = new URL(req.url).searchParams.get('t') || '';
  if (!token) {
    return NextResponse.json(
      { ok: true, valid: false, expired: false, remainingSec: 0, reason: 'malformed', payload: null },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const result = verifyQrToken(token);

  return NextResponse.json(
    {
      ok: true,
      valid: result.valid,
      expired: result.expired,
      remainingSec: result.remainingSec,
      reason: result.reason,
      payload: result.payload
    },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}
