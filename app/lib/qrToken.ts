/**
 * 스마트 보안 QR — 일회용 서명 토큰 (HMAC-SHA256)
 *
 *  · QR 에는 지갑 주소를 절대 싣지 않는다. 서버가 서명한 짧은 토큰만 싣고,
 *    스캔한 기기의 /qr 화면이 서버(/api/qr/verify)에서 서명·만료를 다시 확인한다.
 *  · 페이로드는 base64url(JSON) + '.' + base64url(HMAC) 구조라 stateless 로 검증된다
 *    (서버 인스턴스가 여러 개인 Vercel 에서도 동작).
 *  · 유효기간 5분. 만료 뒤에는 서명이 맞아도 무효다.
 *  · LIVE  = Pi KYC 로그인으로 확인한 발급자(payeeUid)가 붙은 QR (실결제 수취 연결)
 *    DEMO  = 로그인 없이(또는 Pi 인증 확인 실패) 발급한 체험용 QR — 결제 실행 불가
 *
 * 이 파일은 서버 전용이다. `crypto` 를 쓰므로 클라이언트 컴포넌트에서 import 하지 않는다.
 */

import { createHmac, randomUUID, timingSafeEqual } from 'crypto';

export const QR_TTL_SEC = 300; // 5분
export const QR_AMOUNT_MIN = 0.01;
export const QR_AMOUNT_MAX = 10000;

export type QrKind = 'PERSONAL' | 'BUSINESS';
export type QrMode = 'LIVE' | 'DEMO';

export interface QrPayload {
  /** 토큰 고유 id (1회 발급 단위) */
  jti: string;
  kind: QrKind;
  /** 수취인 표시명 — 사업자명 또는 '개인 지갑' (지갑 주소 아님) */
  label: string;
  /** 요청 금액 (π, 소수 2자리) */
  amount: number;
  memo: string;
  /** 발급 시각 (epoch sec) */
  iat: number;
  /** 만료 시각 (epoch sec) */
  exp: number;
  /** LIVE = Pi 인증 발급자 연결, DEMO = 체험용(수취 연결 없음) */
  mode: QrMode;
  /** Pi KYC 로그인으로 서버가 확인한 발급자 uid (DEMO 는 null) */
  payeeUid: string | null;
  /** Pi 사용자명 (@ 없이) (DEMO 는 null) */
  payeeUsername: string | null;
}

export interface QrVerifyResult {
  /** 서명·형식·만료를 모두 통과했는가 */
  valid: boolean;
  /** 서명은 맞지만 만료된 경우 true */
  expired: boolean;
  payload: QrPayload | null;
  /** 남은 유효 시간(초). 만료·무효면 0 */
  remainingSec: number;
  /** 무효 사유 (valid=true 면 null) */
  reason: 'malformed' | 'bad_signature' | 'expired' | 'invalid_payload' | null;
}

/**
 * 서명 키 — 서버 전용 환경변수만 쓴다.
 *  · QR_SIGNING_SECRET 이 정식 이름. 없으면 Pi 서버 키를 재사용해 즉시 동작하게 하고,
 *    그마저 없으면(로컬·프리뷰) 개발용 상수로 폴백해 500 없이 흐른다.
 *  · 폴백 키는 공개 상수이므로 운영에서는 QR_SIGNING_SECRET 을 반드시 설정한다(README/보고 참고).
 */
export function qrSigningSecret(): string {
  const candidates = [
    process.env.QR_SIGNING_SECRET,
    process.env.PI_API_KEY_KEDHEON,
    process.env.PI_SERVER_API_KEY
  ];
  for (const value of candidates) {
    if (value && value.trim()) return value.trim();
  }
  return 'kedheon-qr-ephemeral-dev-key';
}

function b64url(buf: Buffer | string): string {
  return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromB64url(value: string): Buffer | null {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) return null;
  try {
    const padded = value.replace(/-/g, '+').replace(/_/g, '/');
    return Buffer.from(padded + '='.repeat((4 - (padded.length % 4)) % 4), 'base64');
  } catch {
    return null;
  }
}

function sign(encodedPayload: string, secret: string): string {
  return b64url(createHmac('sha256', secret).update(encodedPayload).digest());
}

/** 소수 2자리로 반올림하고 범위를 검사한다. 범위 밖이면 null. */
export function normalizeQrAmount(value: unknown): number | null {
  const n = typeof value === 'string' ? Number(value.trim()) : Number(value);
  if (!Number.isFinite(n)) return null;
  const rounded = Math.round(n * 100) / 100;
  if (rounded < QR_AMOUNT_MIN || rounded > QR_AMOUNT_MAX) return null;
  return rounded;
}

export interface IssueQrInput {
  kind: QrKind;
  label: string;
  amount: number;
  memo?: string;
  mode: QrMode;
  payeeUid?: string | null;
  payeeUsername?: string | null;
}

/** 서명 토큰을 만든다. 입력은 라우트에서 이미 검증·정규화된 값이어야 한다. */
export function issueQrToken(input: IssueQrInput, now = Date.now()): { token: string; payload: QrPayload } {
  const iat = Math.floor(now / 1000);
  const payload: QrPayload = {
    jti: randomUUID(),
    kind: input.kind,
    label: input.label,
    amount: input.amount,
    memo: input.memo ?? '',
    iat,
    exp: iat + QR_TTL_SEC,
    mode: input.mode,
    payeeUid: input.mode === 'LIVE' ? (input.payeeUid ?? null) : null,
    payeeUsername: input.mode === 'LIVE' ? (input.payeeUsername ?? null) : null
  };
  const encoded = b64url(JSON.stringify(payload));
  return { token: `${encoded}.${sign(encoded, qrSigningSecret())}`, payload };
}

function isQrPayload(value: unknown): value is QrPayload {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const p = value as Record<string, unknown>;
  if (typeof p.jti !== 'string' || !p.jti) return false;
  if (p.kind !== 'PERSONAL' && p.kind !== 'BUSINESS') return false;
  if (typeof p.label !== 'string' || !p.label) return false;
  if (typeof p.amount !== 'number' || !Number.isFinite(p.amount)) return false;
  if (p.amount < QR_AMOUNT_MIN || p.amount > QR_AMOUNT_MAX) return false;
  if (typeof p.memo !== 'string') return false;
  if (typeof p.iat !== 'number' || typeof p.exp !== 'number') return false;
  if (p.exp <= p.iat) return false;
  if (p.mode !== 'LIVE' && p.mode !== 'DEMO') return false;
  if (p.payeeUid !== null && typeof p.payeeUid !== 'string') return false;
  if (p.payeeUsername !== null && typeof p.payeeUsername !== 'string') return false;
  return true;
}

/**
 * 서명·형식만 확인한다(만료는 보지 않는다).
 *  - 결제 승인 시점에는 QR 유효기간(5분)이 지났을 수 있다. 결제가 그 QR 이 살아 있던 동안
 *    만들어졌는지는 `payment.created_at <= payload.exp` 로 따로 판단한다.
 */
export function verifyQrTokenSignature(token: string): {
  valid: boolean;
  payload: QrPayload | null;
  reason: QrVerifyResult['reason'];
} {
  if (!token || token.length > 4096) return { valid: false, payload: null, reason: 'malformed' };
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return { valid: false, payload: null, reason: 'malformed' };

  const given = Buffer.from(parts[1], 'utf8');
  const expected = Buffer.from(sign(parts[0], qrSigningSecret()), 'utf8');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return { valid: false, payload: null, reason: 'bad_signature' };
  }

  const decoded = fromB64url(parts[0]);
  if (!decoded) return { valid: false, payload: null, reason: 'malformed' };

  let payload: unknown = null;
  try {
    payload = JSON.parse(decoded.toString('utf8'));
  } catch {
    return { valid: false, payload: null, reason: 'malformed' };
  }
  if (!isQrPayload(payload)) return { valid: false, payload: null, reason: 'invalid_payload' };
  return { valid: true, payload, reason: null };
}

/** 토큰을 검증한다 — 형식 → 서명(상수시간 비교) → 만료 → 페이로드 범위. */
export function verifyQrToken(token: string, now = Date.now()): QrVerifyResult {
  const invalid = (reason: QrVerifyResult['reason']): QrVerifyResult => ({
    valid: false,
    expired: reason === 'expired',
    payload: null,
    remainingSec: 0,
    reason
  });

  if (!token || token.length > 4096) return invalid('malformed');
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return invalid('malformed');

  const given = Buffer.from(parts[1], 'utf8');
  const expected = Buffer.from(sign(parts[0], qrSigningSecret()), 'utf8');
  // timingSafeEqual 은 길이가 같아야 한다 — 길이 차이는 곧 위조다.
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return invalid('bad_signature');
  }

  const decoded = fromB64url(parts[0]);
  if (!decoded) return invalid('malformed');

  let payload: unknown = null;
  try {
    payload = JSON.parse(decoded.toString('utf8'));
  } catch {
    return invalid('malformed');
  }
  if (!isQrPayload(payload)) return invalid('invalid_payload');

  const remainingSec = Math.max(0, payload.exp - Math.floor(now / 1000));
  if (remainingSec <= 0) return { valid: false, expired: true, payload, remainingSec: 0, reason: 'expired' };

  return { valid: true, expired: false, payload, remainingSec, reason: null };
}
