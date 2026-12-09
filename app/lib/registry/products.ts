/**
 * 상품 레지스트리 — 단건 결제(Action)와 패스(Subscription)의 정본
 *
 *  한 문장 규칙: 돈이 우리 밖으로 나가거나, 상대가 생기거나, 되돌릴 수 없는 사건이면 **단건 결제**.
 *  우리 앱 안에서 "쓸 수 있는 범위"가 넓어지는 것이면 **패스**.
 *
 *  - 가격은 서버만 안다. 고정가 상품도 approve 가 이 표의 금액과 Pi 결제 원본을 대조한다.
 *  - `metadata.required` 키가 결제 metadata 에 없으면 승인하지 않는다(다른 상품·다른 방 결제 차단).
 */

import type { ProductDef } from './types';

export const PRODUCTS: ProductDef[] = [
  {
    id: 'pass_30d',
    appId: 'kedheon',
    kind: 'pass',
    pricePi: 'tiered',
    settlement: 'platform',
    metadata: { required: ['product', 'quoteId'], optional: ['app'] },
    requiresKyc: true,
    active: true
  },
  {
    id: 'civil_pool_1pi',
    appId: 'civil',
    kind: 'donation',
    pricePi: 1,
    settlement: 'platform',
    metadata: { required: ['product'], optional: ['note'] },
    requiresKyc: true,
    active: true
  },
  {
    id: 'fact_report_escrow_2pi',
    appId: 'factfilter',
    kind: 'escrow',
    pricePi: 2,
    settlement: 'escrow',
    metadata: { required: ['product'], optional: ['reportId'] },
    requiresKyc: true,
    active: true
  },
  {
    id: 'hangang_fan_boost_0_5pi',
    aliases: ['hangang_boost'],
    appId: 'hangang',
    kind: 'boost',
    pricePi: 0.5,
    settlement: 'platform',
    metadata: { required: ['product', 'room'], optional: ['topic'] },
    requiresKyc: true,
    active: true
  },
  {
    id: 'kedheon_qr',
    appId: 'kedheon',
    kind: 'qr',
    pricePi: 'dynamic',
    settlement: 'recipient',
    metadata: {
      required: ['product', 'qrJti'],
      optional: ['qrToken', 'qrKind', 'qrLabel', 'qrMode', 'payeeUid', 'payeeUsername']
    },
    requiresKyc: true,
    active: true
  }
];

/** metadata.product 값으로 상품을 찾는다(id + 예전 alias). 모르는 값이면 null. */
export function productOfMeta(value: unknown): ProductDef | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  const key = value.trim();
  return PRODUCTS.find(p => p.id === key || (p.aliases ?? []).includes(key)) ?? null;
}

export function productOf(id: string): ProductDef | null {
  return PRODUCTS.find(p => p.id === id) ?? null;
}

/** approve 에서 metadata 필수 키가 모두 있는지 */
export function metadataComplete(product: ProductDef, meta: Record<string, unknown>): boolean {
  return product.metadata.required.every(key => {
    const value = meta[key];
    return value !== undefined && value !== null && String(value).trim() !== '';
  });
}
