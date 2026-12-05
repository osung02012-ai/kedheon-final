import { NextResponse } from 'next/server';
import {
  QR_AMOUNT_MAX,
  QR_AMOUNT_MIN,
  QR_TTL_SEC,
  issueQrToken,
  normalizeQrAmount,
  type QrKind,
  type QrMode
} from '../../../lib/qrToken';
import { qrPublicUrl } from '../../../lib/qrOrigin';
import { bearerToken, readJson, verifyPiAccessToken } from '../../../lib/piServerAuth';
import { rateLimit } from '../../../lib/rateLimit';

/**
 * POST /api/qr/issue — 스마트 보안 QR 일회용 서명 토큰 발급
 *
 *  · QR 에는 지갑 주소를 싣지 않는다. { jti, kind, label, amount, memo, iat, exp } 만 서명한다.
 *  · Authorization: Bearer <Pi accessToken> 이 있으면 서버가 Pi(/v2/me)로 검증해
 *    발급자 uid 를 확인하고 mode=LIVE 로 발급한다(수취 계정 연결).
 *  · 토큰이 없으면 mode=DEMO. 토큰이 왔는데 검증에 실패하면 DEMO 로 발급하되
 *    authError 를 함께 돌려주어 화면이 '체험용' 배지와 사유를 보여 줄 수 있게 한다.
 *    (Pi 장애로 QR 자체가 막히지 않게 하되, 조용히 LIVE 로 승격하지는 않는다.)
 *
 * 응답: { ok, token, url, jti, exp, ttlSec, mode, authError, payload }
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function clientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim() || 'unknown';
  return req.headers.get('x-real-ip')?.trim() || 'unknown';
}

/** 표시명 정리 — 제어문자 제거, 공백 접기, 40자 제한 */
function cleanLabel(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40);
}

/** 개인 지갑 기본 표시명 — 발급 화면 언어(lang)에 맞춰 준다. */
const PERSONAL_LABEL: Record<string, string> = {
  KR: '개인 지갑',
  EN: 'Personal wallet',
  CN: '个人钱包',
  JP: '個人ウォレット',
  ES: 'Billetera personal',
  VN: 'Ví cá nhân',
  FR: 'Portefeuille personnel',
  PT: 'Carteira pessoal',
  RU: 'Личный кошелёк',
  ID: 'Dompet pribadi'
};

function cleanMemo(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    action: 'qr-issue',
    method: 'POST',
    body: {
      kind: 'PERSONAL | BUSINESS',
      label: 'string (BUSINESS 필수, PERSONAL 기본 "개인 지갑")',
      amount: `${QR_AMOUNT_MIN} ~ ${QR_AMOUNT_MAX}`,
      memo: 'string (선택, 120자)'
    },
    auth: 'Authorization: Bearer <Pi accessToken> (선택 — 있으면 LIVE)',
    ttlSec: QR_TTL_SEC
  });
}

export async function POST(req: Request) {
  const limit = rateLimit(`qr-issue:${clientIp(req)}`, 20, 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { ok: false, error: '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.', retryAfter: limit.retryAfterSeconds },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds), 'Cache-Control': 'no-store' } }
    );
  }

  const body = await readJson(req);

  const rawKind = typeof body.kind === 'string' ? body.kind.trim().toUpperCase() : 'PERSONAL';
  if (rawKind !== 'PERSONAL' && rawKind !== 'BUSINESS') {
    return NextResponse.json({ ok: false, error: '지갑 유형이 올바르지 않습니다.' }, { status: 400 });
  }
  const kind = rawKind as QrKind;

  const amount = normalizeQrAmount(body.amount);
  if (amount === null) {
    return NextResponse.json(
      { ok: false, error: `금액은 ${QR_AMOUNT_MIN} ~ ${QR_AMOUNT_MAX} π 사이로 입력해 주세요.` },
      { status: 400 }
    );
  }

  const memo = cleanMemo(body.memo);
  if (typeof body.memo === 'string' && body.memo.trim().length > 120) {
    return NextResponse.json({ ok: false, error: '메모는 120자 이내로 입력해 주세요.' }, { status: 400 });
  }

  const rawLang = typeof body.lang === 'string' && /^[A-Za-z]{2,5}$/.test(body.lang.trim()) ? body.lang.trim().toUpperCase() : '';

  let label = cleanLabel(body.label);
  if (kind === 'BUSINESS') {
    if (label.length < 2) {
      return NextResponse.json({ ok: false, error: '사업자명을 2자 이상 입력해 주세요.' }, { status: 400 });
    }
  } else if (!label) {
    label = PERSONAL_LABEL[rawLang] || PERSONAL_LABEL.KR;
  }

  // 발급자 확인 — accessToken 이 있으면 Pi Platform 에서 실제 uid 를 받아 LIVE 로 묶는다.
  const token = bearerToken(req);
  let mode: QrMode = 'DEMO';
  let payeeUid: string | null = null;
  let payeeUsername: string | null = null;
  let authError: string | null = null;

  if (token) {
    const verified = await verifyPiAccessToken(token);
    if (verified.ok) {
      mode = 'LIVE';
      payeeUid = verified.user.uid;
      payeeUsername = verified.user.username;
    } else if (verified.status === 401) {
      authError = 'Pi 인증이 만료되었습니다. 다시 로그인하면 수취 계정이 연결된 QR로 발급됩니다.';
    } else {
      authError = 'Pi 인증 서버를 확인하지 못해 체험용 QR로 발급했습니다.';
    }
  }

  const { token: qrToken, payload } = issueQrToken({
    kind,
    label,
    amount,
    memo,
    mode,
    payeeUid,
    payeeUsername
  });

  const url = qrPublicUrl(req, qrToken, rawLang || undefined);

  return NextResponse.json(
    {
      ok: true,
      token: qrToken,
      url,
      jti: payload.jti,
      exp: payload.exp,
      ttlSec: QR_TTL_SEC,
      mode,
      authError,
      payload: {
        kind: payload.kind,
        label: payload.label,
        amount: payload.amount,
        memo: payload.memo,
        mode: payload.mode,
        exp: payload.exp,
        payeeUsername: payload.payeeUsername
      }
    },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}
