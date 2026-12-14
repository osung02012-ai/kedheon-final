/**
 * 레지스트리 조회 — 앱/상품/capability/권한키를 한 곳에서 찾는다.
 *
 *  화면·API 는 이 파일(또는 payments 모듈)만 읽고, 앱별 분기를 새로 만들지 않는다.
 */

import { APPS, SHARED_KEY_ENVS } from './apps';
import { PRODUCTS, metadataComplete, productOf, productOfMeta, productsOfStage } from './products';
import { CAPABILITIES, capabilityOf, capabilitiesOf, capabilitiesForCopyKey } from './capabilities';
import { ENTITLEMENTS, entitlementKeyOf, entitlementsOf } from './entitlements';
import type { EntitlementDef } from './entitlements';
import type { AppDef, AppId, CapabilityDef, ProductDef } from './types';

export {
  APPS,
  PRODUCTS,
  CAPABILITIES,
  ENTITLEMENTS,
  SHARED_KEY_ENVS,
  productOf,
  productOfMeta,
  productsOfStage,
  metadataComplete,
  entitlementKeyOf,
  entitlementsOf
};
export { capabilityOf, capabilitiesOf, capabilitiesForCopyKey };
export type { AppDef, AppId, CapabilityDef, EntitlementDef, ProductDef };

/** id → 앱. 모르는 id 는 null. */
export function appOf(id: string): AppDef | null {
  return APPS.find(a => a.id === id) ?? null;
}

/** 호스트 목록 → 앱. 더 구체적인(먼저 매칭되는) 규칙이 이긴다. 없으면 kedheon(본도메인·미리보기). */
export function appOfHosts(hosts: string[]): AppDef {
  for (const host of hosts) {
    for (const app of APPS) {
      for (const match of app.hostMatch) {
        if (host.includes(match)) return app;
      }
    }
  }
  return APPS[0];
}

/** 허브 매트릭스에 그릴 앱 — live·beta만. 정렬은 sortOrder. */
export function visibleApps(): AppDef[] {
  return APPS.filter(a => a.status === 'live' || a.status === 'beta').sort((a, b) => a.sortOrder - b.sortOrder);
}

/** 상품이 지금 판매 가능한가 — 상품 active + 앱 상태(live/beta). */
export function productSellable(product: ProductDef): boolean {
  if (!product.active) return false;
  const app = appOf(product.appId);
  return Boolean(app && (app.status === 'live' || app.status === 'beta'));
}

/** 지금 실제로 팔 수 있는 상품 — 카탈로그 API·클라이언트가 이것만 그린다. */
export function sellableProducts(): ProductDef[] {
  return PRODUCTS.filter(productSellable);
}

/** 앱 전용 키 이름(값이 아니라 이름만). */
export function piKeyEnvOf(app: AppDef): string {
  return app.piKeyEnv;
}
