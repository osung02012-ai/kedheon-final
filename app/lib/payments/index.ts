/**
 * Pi 유틸리티 결제 계층의 공개 입구 — 라우트·클라이언트는 이 파일만 읽는다.
 *
 *   verify.ts        검증 파이프라인 (approve · complete · incomplete 공통)
 *   entitlements.ts  권한 원장 지급·조회 (payment_id 멱등)
 *   catalog.ts       화면에 내보내는 상품 카탈로그(서버 상수)
 */

export {
  verifyPayment,
  decide,
  grantAllowed,
  metaProductId,
  metaAppId,
  type VerifyStage,
  type VerifyCode,
  type VerifyInput,
  type VerifyResult,
  type VerifyDeps,
  type VerifiedPayment,
  type VerifyFailure,
  type PassQuoteRow
} from './verify';

export {
  grantForPayment,
  grantSpecsFor,
  listEntitlements,
  entitlementFor,
  entitlementsReady,
  isEntitlementActive,
  isMissingEntitlementObject,
  type GrantSpec,
  type GrantInput,
  type GrantResult,
  type GrantedEntitlement,
  type EntitlementRow,
  type EntitlementView,
  type ListResult
} from './entitlements';

export { catalogFor, catalogItemOf, type CatalogItem } from './catalog';
