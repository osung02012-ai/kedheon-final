/**
 * 카탈로그 뷰 — 화면·클라이언트에 내보내도 되는 상품 정보만 골라 낸다.
 *
 *  · 금액은 서버 상수에서만 나온다. 화면은 이 값을 **표시**하고, 결제 금액은
 *    검증 모듈이 Pi 원본과 다시 대조한다(클라이언트가 보낸 금액은 신뢰하지 않는다).
 *  · `sellable:false` 는 "지금 결제할 수 없음"이다(가격·개통 확정 전, 또는 앱 중지).
 *    화면은 결제 버튼 대신 준비 중 안내를 그린다 — 누르면 실패하는 버튼을 만들지 않는다.
 *  · 운영 메모(`note`)는 내보내지 않는다.
 */

import { PRODUCTS, appOf, productSellable } from '../registry';
import type { AppId, ProductKind } from '../registry/types';

export interface CatalogItem {
  id: string;
  appId: AppId;
  kind: ProductKind;
  stage: number | null;
  /** 고정가(π). 견적·동적 상품은 null */
  pricePi: number | null;
  priceKind: 'fixed' | 'tiered' | 'dynamic';
  /** tiered 상품의 가격 범위(π) — 표시용 */
  priceRange: { min: number; max: number } | null;
  active: boolean;
  sellable: boolean;
  /** 지금 살 수 없을 때 그 이유(화면이 정직하게 안내) — 없으면 null */
  blockedReason?: 'ledger_not_ready' | 'payments_not_ready' | null;
  metadataRequired: string[];
  grant: { key: string; level: number; scopeFrom: string | null; days: number | null } | null;
}

/** 패스 가격(passPlan.ts) — 2026-12-15 전 등급 1 π 단일가. 금액 확정은 서버 견적이 한다. */
const PASS_RANGE = { min: 1, max: 1 };

export function catalogItemOf(id: string): CatalogItem | null {
  const product = PRODUCTS.find(p => p.id === id);
  return product ? toItem(product) : null;
}

function toItem(product: (typeof PRODUCTS)[number]): CatalogItem {
  const priceKind = typeof product.pricePi === 'number' ? 'fixed' : product.pricePi;
  return {
    id: product.id,
    appId: product.appId,
    kind: product.kind,
    stage: product.stage ?? null,
    pricePi: typeof product.pricePi === 'number' ? product.pricePi : null,
    priceKind,
    priceRange: priceKind === 'tiered' ? PASS_RANGE : null,
    active: product.active,
    sellable: productSellable(product),
    metadataRequired: product.metadata.required,
    grant: product.grant
      ? {
          key: product.grant.key,
          level: Math.max(1, Math.trunc(product.grant.level ?? 1)),
          scopeFrom: product.grant.scopeFrom ?? null,
          days: product.grant.days === undefined ? null : product.grant.days
        }
      : null
  };
}

/** 앱별(없으면 전체) 카탈로그 — 판매 중 상품이 앞, 준비 중 상품이 뒤.
 *  패스는 3대 앱(패스 적용 앱)에서만 보여 준다 — civil·xaea12·vendor 에는 팔지 않는다.
 */
export function catalogFor(app?: AppId | null): CatalogItem[] {
  const passApp = app ? Boolean(appOf(app)?.passApp) : true;
  return PRODUCTS.filter(product => {
    if (!app) return true;
    if (product.kind === 'pass') return passApp;
    return product.appId === app;
  })
    .map(toItem)
    .sort((a, b) => {
      if (a.sellable !== b.sellable) return a.sellable ? -1 : 1;
      if ((a.stage ?? 99) !== (b.stage ?? 99)) return (a.stage ?? 99) - (b.stage ?? 99);
      return (a.pricePi ?? 0) - (b.pricePi ?? 0);
    });
}
