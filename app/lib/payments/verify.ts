/**
 * Pi 결제 **공통 검증 파이프라인** — approve · complete · incomplete 가 같은 규칙을 탄다.
 *
 *  원칙 (Pi 코어팀 규정 · 설계서 §2.3)
 *   1. 결제의 진위는 **Pi Platform이 가진 원본**(GET /v2/payments/{id})으로만 판정한다.
 *      클라이언트가 보낸 uid·amount·metadata·"승인 완료" 콜백은 근거가 아니다.
 *   2. 소유자(user_uid) · 취소 여부 · testnet 정책 · 상품(metadata) · 앱 소속 · 금액을
 *      **모두 통과한 결제만** 승인/완료/권한 부여로 넘어간다.
 *   3. 금액의 정본은 `registry/products.ts`(고정가) 또는 서버가 발급한 견적(pass_quotes)이다.
 *      QR은 서명 토큰이 금액을 정한다. 클라이언트가 금액을 고를 수 있는 경로는 없다.
 *   4. 멱등성은 `payment_id` 로 보장한다 — 같은 결제는 몇 번을 불러도 권한이 한 번만 붙는다.
 *
 *  이 파일은 네트워크·DB 호출을 `VerifyDeps` 로 주입받을 수 있게 두어,
 *  실제 Pi 없이도 규칙을 단위 테스트할 수 있다(tests/pay_verify_test.js).
 */

import { amountMatches, fetchPayment, isCancelled, paymentMetadataOf } from '../piPayment';
import type { PaymentLookup, PiPaymentRecord } from '../piPayment';
import { metadataComplete, productOfMeta } from '../registry';
import { verifyQrPayment } from '../qrPayment';
import { sbSelect } from '../supabaseAdmin';
import { lookupAccount } from '../passServer';
import { PASS_PRODUCT, type PassAccountRow } from '../passPlan';
import type { AppId, ProductDef } from '../registry/types';
import { passAppIdOf } from '../piAppContext';

/** 검증 단계 — 승인 전(approve) · 완료(complete) · 미완료 정리(incomplete) */
export type VerifyStage = 'approve' | 'complete' | 'incomplete';

export type VerifyCode =
  | 'pi_unavailable'
  | 'not_found'
  | 'payment_id_mismatch'
  | 'not_owner'
  | 'cancelled'
  | 'testnet_blocked'
  | 'unknown_product'
  | 'inactive_product'
  | 'wrong_app'
  | 'app_metadata_mismatch'
  | 'pass_not_available'
  | 'metadata_missing'
  | 'amount_mismatch'
  | 'quote_missing'
  | 'quote_unavailable'
  | 'quote_invalid'
  | 'quote_expired'
  | 'quote_used'
  | 'qr_invalid'
  | 'not_approved'
  | 'invalid_amount';

/** pass_quotes 1행 — 패스 갱신가 견적 */
export interface PassQuoteRow {
  id: string;
  account_id: string;
  app_id: string;
  product_id: string;
  tier: string;
  amount_pi: number | string;
  expires_at: string;
  used_payment_id: string | null;
}

export interface VerifiedPayment {
  ok: true;
  payment: PiPaymentRecord;
  /** 결제 metadata (Pi 원본 기준) */
  meta: Record<string, unknown>;
  /** incomplete 단계는 상품 판정을 하지 않으므로 null */
  product: ProductDef | null;
  /** 이 결제가 실제로 낸 금액(Pi 원본) */
  amountPi: number;
  network: 'mainnet' | 'testnet';
  /** 견적형(패스) 상품일 때 확정 견적 */
  quote: PassQuoteRow | null;
  quoteId: string | null;
  /** 견적 소유 계정(패스) */
  account: PassAccountRow | null;
  /** QR 결제일 때 검증된 발급 원본 */
  qr: { payeeUid: string | null } | null;
  /**
   * Pi가 이미 완료 처리한 결제인가 — true면 완료 호출을 다시 보내지 않고
   * 권한 부여만 멱등하게 다시 시도한다.
   */
  alreadyCompleted: boolean;
  /** 완료 단계에서 Pi가 돌려준 transaction_verified (이미 완료된 결제는 true) */
  transactionVerified: boolean | null;
}

export interface VerifyFailure {
  ok: false;
  code: VerifyCode;
  /** HTTP 상태 — 라우트가 그대로 쓴다 */
  status: number;
  error: string;
  /** 화면·로그에 도움이 되는 사실(기대 금액·받은 금액·필요 metadata 등) */
  detail?: Record<string, unknown>;
}

export type VerifyResult = VerifiedPayment | VerifyFailure;

export interface VerifyInput {
  app: AppId;
  paymentId: string;
  /** Pi /v2/me 로 확인한 uid (요청 본문의 uid 아님) */
  uid: string;
  username: string;
  stage: VerifyStage;
}

export interface VerifyDeps {
  fetchPayment?: (app: AppId, paymentId: string) => Promise<PaymentLookup>;
  loadQuote?: (quoteId: string) => Promise<{ ok: boolean; row: PassQuoteRow | null; error: string | null; status: number }>;
  loadAccount?: (app: AppId, uid: string, username: string) => Promise<{ account: PassAccountRow | null; available: boolean }>;
  /** 테스트넷 결제 허용 여부(기본은 PASS_ALLOW_TESTNET 환경변수) */
  allowTestnet?: boolean;
  /** 현재 시각(테스트 주입) */
  now?: number;
}

function fail(code: VerifyCode, status: number, error: string, detail?: Record<string, unknown>): VerifyFailure {
  return detail ? { ok: false, code, status, error, detail } : { ok: false, code, status, error };
}

/** metadata 안의 상품 id — `product`(정본) → `product_id`(구 별칭) */
export function metaProductId(meta: Record<string, unknown>): string {
  for (const key of ['product', 'product_id']) {
    const value = meta[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

/** metadata 안의 앱 id — `app`(정본) → `app_id`(구 별칭). 없으면 null. */
export function metaAppId(meta: Record<string, unknown>): string | null {
  for (const key of ['app', 'app_id']) {
    const value = meta[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return null;
}

function metaString(meta: Record<string, unknown>, key: string): string {
  const value = meta[key];
  return typeof value === 'string' ? value.trim() : '';
}

function defaultAllowTestnet(): boolean {
  return (process.env.PASS_ALLOW_TESTNET || '').toLowerCase() === 'true';
}

async function defaultLoadQuote(quoteId: string) {
  const res = await sbSelect<PassQuoteRow>(
    'pass_quotes',
    `select=id,account_id,app_id,product_id,tier,amount_pi,expires_at,used_payment_id&id=eq.${encodeURIComponent(quoteId)}&limit=1`
  );
  if (!res.ok) return { ok: false, row: null, error: res.error ?? 'quote lookup failed', status: res.status };
  const row = Array.isArray(res.data) ? res.data[0] ?? null : null;
  return { ok: true, row, error: null, status: res.status };
}

async function defaultLoadAccount(app: AppId, uid: string, username: string) {
  const lookup = await lookupAccount(app, uid, username, false);
  return { account: lookup.account, available: lookup.available };
}

function numberOrNull(value: unknown): number | null {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/**
 * 완료 단계에서 효과(권한·정산·이용권)를 부여해도 되는가.
 * Pi가 `transaction_verified === true` 를 확인해 준 결제만 부여한다 — 클라이언트의 "결제했다"는 말은 근거가 아니다.
 */
export function grantAllowed(transactionVerified: boolean | null | undefined): boolean {
  return transactionVerified === true;
}

/**
 * 결제 1건을 검증한다. **네트워크·DB를 타는 유일한 입구**이며,
 * 아래 `decide` 가 규칙의 전부(순수 함수)다.
 */
export async function verifyPayment(input: VerifyInput, deps: VerifyDeps = {}): Promise<VerifyResult> {
  const getPayment = deps.fetchPayment ?? fetchPayment;
  const lookup = await getPayment(input.app, input.paymentId);

  if (!lookup.ok || !lookup.payment) {
    const notFound = lookup.status === 404;
    return fail(
      notFound ? 'not_found' : 'pi_unavailable',
      notFound ? 404 : 502,
      lookup.error || 'payment not found',
      { piStatus: lookup.status }
    );
  }

  const payment = lookup.payment;
  const meta = paymentMetadataOf(payment);

  // ── 상품·견적 해석 (순수 판정에 필요한 사실만 먼저 모은다) ──────────────
  const productKey = metaProductId(meta);
  const product = input.stage === 'incomplete' ? null : productOfMeta(productKey);

  let quote: PassQuoteRow | null = null;
  let quoteError: { code: VerifyCode; status: number; error: string } | null = null;
  let account: PassAccountRow | null = null;

  if (product && product.pricePi === 'tiered') {
    const quoteId = metaString(meta, 'quoteId');
    if (quoteId) {
      const loadQuote = deps.loadQuote ?? defaultLoadQuote;
      const res = await loadQuote(quoteId);
      if (!res.ok) {
        quoteError = { code: 'quote_unavailable', status: 502, error: res.error ?? 'quote lookup failed' };
      } else if (!res.row) {
        quoteError = { code: 'quote_invalid', status: 400, error: 'quote not found' };
      } else {
        quote = res.row;
      }
      if (quote) {
        const loadAccount = deps.loadAccount ?? defaultLoadAccount;
        const found = await loadAccount(input.app, input.uid, input.username);
        account = found.account;
      }
    }
  }

  let qr: { payeeUid: string | null } | null = null;
  if (product && product.pricePi === 'dynamic') {
    const checked = verifyQrPayment(meta, payment);
    if (!checked.ok || !checked.payload) {
      return fail('qr_invalid', 400, checked.error ?? 'qr verification failed');
    }
    qr = { payeeUid: checked.payload.payeeUid ?? null };
  }

  return decide({
    input,
    payment,
    meta,
    product,
    quote,
    quoteError,
    account,
    qr,
    allowTestnet: deps.allowTestnet ?? defaultAllowTestnet(),
    now: deps.now ?? Date.now()
  });
}

interface DecideArgs {
  input: VerifyInput;
  payment: PiPaymentRecord;
  meta: Record<string, unknown>;
  product: ProductDef | null;
  quote: PassQuoteRow | null;
  quoteError: { code: VerifyCode; status: number; error: string } | null;
  account: PassAccountRow | null;
  qr: { payeeUid: string | null } | null;
  allowTestnet: boolean;
  now: number;
}

/**
 * 규칙의 전부 — Pi 원본 1건 + 서버가 아는 사실만으로 승인/거부를 정한다.
 * (네트워크도 DB도 타지 않는다 → 단위 테스트가 이 함수를 직접 부른다.)
 */
export function decide(args: DecideArgs): VerifyResult {
  const { input, payment, meta, product, quote, quoteError, account, qr, allowTestnet, now } = args;
  const { app, paymentId, uid, stage } = input;

  if (payment.identifier && payment.identifier !== paymentId) {
    return fail('payment_id_mismatch', 400, 'payment identifier does not match');
  }
  if (!payment.user_uid || !uid || payment.user_uid !== uid) {
    return fail('not_owner', 403, 'payment does not belong to this user');
  }
  if (isCancelled(payment)) {
    return fail('cancelled', 409, 'payment was cancelled');
  }

  const network: 'mainnet' | 'testnet' = (payment.network || 'mainnet').toLowerCase() === 'testnet' ? 'testnet' : 'mainnet';
  // 미완료 정리는 지갑 이동이 없는 정리 동작이라 testnet 도 허용한다.
  if (network === 'testnet' && !allowTestnet && stage !== 'incomplete') {
    return fail('testnet_blocked', 400, 'testnet payment is not accepted for paid products');
  }

  const amountPi = Number(payment.amount);
  if (!Number.isFinite(amountPi) || amountPi <= 0) {
    return fail('invalid_amount', 400, 'payment amount is invalid', { received: payment.amount });
  }

  const appClaim = metaAppId(meta);
  if (appClaim && appClaim !== app) {
    return fail('app_metadata_mismatch', 403, 'payment metadata belongs to another app', { claimed: appClaim, app });
  }

  // ── incomplete: 신원·소유권만 확인하고 상품 검증은 하지 않는다 ────────────
  if (stage === 'incomplete' || !product) {
    if (stage !== 'incomplete' && !product) {
      return fail('unknown_product', 400, 'unknown product in payment metadata', { product: metaProductId(meta) || null });
    }
    return {
      ok: true,
      payment,
      meta,
      product: null,
      amountPi,
      network,
      quote: null,
      quoteId: null,
      account: null,
      qr: null,
      alreadyCompleted: payment.status?.developer_completed === true,
      transactionVerified: payment.status?.transaction_verified ?? null
    };
  }

  // ── 상품 소속 ────────────────────────────────────────────────────────────
  if (product.kind === 'pass') {
    // 패스는 3대 앱 공용 — 대표 appId(kedheon)와 요청 앱이 달라도 passApp 이면 허용한다.
    if (!passAppIdOf(app)) {
      return fail('pass_not_available', 404, 'pass is not available for this app');
    }
  } else if (product.appId !== app) {
    return fail('wrong_app', 403, 'product does not belong to this app', { productApp: product.appId, app });
  }

  // 판매 중이 아닌 상품은 **승인 단계에서** 막는다.
  // (이미 승인된 결제의 완료는 막지 않는다 — 사용자가 낸 Pi를 되돌릴 수 없기 때문)
  if (stage === 'approve' && !product.active) {
    return fail('inactive_product', 400, 'product is not on sale', { productId: product.id });
  }

  if (!metadataComplete(product, meta)) {
    return fail('metadata_missing', 400, 'required metadata missing', {
      productId: product.id,
      required: product.metadata.required
    });
  }

  // ── 금액 검증 ────────────────────────────────────────────────────────────
  if (product.pricePi === 'tiered') {
    if (!quote) {
      const err = quoteError ?? { code: 'quote_missing' as VerifyCode, status: 400, error: 'quoteId missing in payment metadata' };
      return fail(err.code, err.status, err.error);
    }
    if (quote.product_id !== PASS_PRODUCT.id || quote.product_id !== product.id) {
      return fail('quote_invalid', 400, 'quote product mismatch', { quoteProduct: quote.product_id, productId: product.id });
    }
    if (quote.app_id !== app) {
      return fail('quote_invalid', 400, 'quote app mismatch', { quoteApp: quote.app_id, app });
    }
    if (quote.used_payment_id && quote.used_payment_id !== paymentId) {
      return fail('quote_used', 409, 'quote already used');
    }
    const expected = numberOrNull(quote.amount_pi);
    if (expected === null || !amountMatches(amountPi, expected)) {
      return fail('amount_mismatch', 400, 'amount does not match the quote', { expected, received: amountPi });
    }
    if (!account || account.id !== quote.account_id) {
      return fail('quote_invalid', 403, 'quote does not belong to this user');
    }
    const approvedInTime = payment.status?.developer_approved === true || payment.status?.developer_completed === true;
    if (!approvedInTime && Date.parse(quote.expires_at) <= now) {
      return fail('quote_expired', 409, 'quote expired');
    }
    // 승인 후 완료만 남은 결제 — 완료 호출 전제(developer_approved)를 확인한다.
    if (stage === 'complete' && !approvedInTime) {
      return fail('not_approved', 409, 'payment was not approved by the server');
    }
  } else if (product.pricePi === 'dynamic') {
    // QR: 서명 토큰의 금액과 결제 금액이 이미 대조됐다(verifyQrPayment).
    const qrAmount = metaString(meta, 'qrAmount');
    if (qrAmount && !amountMatches(amountPi, Number(qrAmount))) {
      return fail('amount_mismatch', 400, 'amount does not match the QR', { expected: Number(qrAmount), received: amountPi });
    }
  } else {
    const expected = product.pricePi;
    if (!amountMatches(amountPi, expected)) {
      return fail('amount_mismatch', 400, 'amount does not match the product price', { expected, received: amountPi });
    }
  }

  // ── 완료 단계 전제: 승인된 결제만 완료할 수 있다 ───────────────────────────
  const alreadyCompleted = payment.status?.developer_completed === true;
  if (stage === 'complete' && !alreadyCompleted && payment.status?.developer_approved !== true) {
    return fail('not_approved', 409, 'payment was not approved by the server');
  }

  return {
    ok: true,
    payment,
    meta,
    product,
    amountPi,
    network,
    quote,
    quoteId: quote?.id ?? (metaString(meta, 'quoteId') || null),
    account,
    qr,
    alreadyCompleted,
    transactionVerified: alreadyCompleted ? true : payment.status?.transaction_verified ?? null
  };
}
