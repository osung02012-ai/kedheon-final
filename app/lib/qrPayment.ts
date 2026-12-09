/**
 * QR 결제 검증 — 서명된 QR 발급 원본과 Pi 결제 원본을 대조한다 (설계서 G6).
 *
 *  · 금액: QR 에 찍힌 금액과 실제 결제 금액이 같아야 한다(10 Pi QR 에 0.01 Pi 결제 차단).
 *  · 수취인: LIVE(발급자 KYC 확인) QR 만, payeeUid 가 있어야 한다.
 *  · 시점: 결제가 만들어진 시각이 QR 만료 전이어야 한다(만료된 QR 로 뒤늦게 결제 금지).
 */

import { amountMatches, type PiPaymentRecord } from './piPayment';
import { verifyQrTokenSignature, type QrPayload } from './qrToken';

export interface QrPaymentCheck {
  ok: boolean;
  error?: string;
  payload?: QrPayload;
}

export function verifyQrPayment(meta: Record<string, unknown>, payment: PiPaymentRecord): QrPaymentCheck {
  const token = typeof meta.qrToken === 'string' ? meta.qrToken.trim() : '';
  if (!token) return { ok: false, error: 'qrToken missing in payment metadata' };

  const signed = verifyQrTokenSignature(token);
  if (!signed.valid || !signed.payload) return { ok: false, error: `qr token invalid (${signed.reason})` };
  const payload = signed.payload;

  const jti = typeof meta.qrJti === 'string' ? meta.qrJti.trim() : '';
  if (jti && jti !== payload.jti) return { ok: false, error: 'qr token does not match qrJti' };
  if (payload.mode !== 'LIVE' || !payload.payeeUid) return { ok: false, error: 'qr has no verified recipient' };
  if (!amountMatches(payment.amount, payload.amount)) {
    return { ok: false, error: `amount does not match the QR (expected ${payload.amount}, received ${payment.amount})` };
  }
  const createdAt = payment.created_at ? Date.parse(payment.created_at) : NaN;
  if (Number.isFinite(createdAt) && createdAt > payload.exp * 1000 + 60_000) {
    return { ok: false, error: 'qr was already expired when the payment was created' };
  }
  return { ok: true, payload };
}
