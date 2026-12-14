/**
 * 상품 카탈로그 — 단건 결제(Action)와 패스(Subscription)의 정본
 *
 *  한 문장 규칙: 돈이 우리 밖으로 나가거나, 상대가 생기거나, 되돌릴 수 없는 사건이면 **단건 결제**.
 *  우리 앱 안에서 "쓸 수 있는 범위"가 넓어지는 것이면 **패스**.
 *
 *  - 가격은 서버만 안다. 고정가 상품도 `app/lib/payments/verify.ts` 가 이 표의 금액과
 *    Pi 결제 원본(GET /v2/payments/{id})을 대조한 뒤에만 승인·완료·권한 부여로 넘어간다.
 *  - `metadata.required` 키가 결제 metadata 에 없으면 승인하지 않는다(다른 상품·다른 방 결제 차단).
 *  - `grant` 가 있으면 완료 시 `user_entitlements` 에 권한 1행이 남는다(payment_id 멱등).
 *  - `active:false` 는 **팔지 않는 상품**이다. 서버가 approve 단계에서 거부하므로
 *    화면이 실수로 결제창을 띄워도 돈이 나가지 않는다. 단계별로 UI와 같은 커밋에서 켠다.
 *
 *  로드맵(1~5단계) 연결
 *    1단계(이 모듈)   : 상품 등록·검증·원장·권한 기반
 *    2단계 Kedheon   : mapae_1 · mapae_3 · mapae_5 (+ 기존 pass_30d)
 *    3단계 Hangang   : hangang_fanroom(0.5 π) · hangang_fanroom_open(1 π)
 *    4단계 FactFilter: factfilter_report · factfilter_seal · factfilter_priority
 *    5단계 월남뽕    : wnb_growth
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
    active: true,
    stage: 2,
    // 가격: 전 등급 1 π 단일가(2026-12-15 확정) — passPlan.ts. 견적(pass_quotes)이 금액을 확정한다.
    // pass_30d 는 Kedheon·FactFilter·Hangang 세 앱에서 공용으로 판다(검증 모듈이 예외로 허용).
    note: '3대 앱 공용 — appId 는 대표 앱(kedheon)으로 두고 검증에서 passApp 여부로 판단한다.'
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
  },

  // ── 2단계 Kedheon: 마패 등급(1 / 3 / 5 π) ────────────────────────────────
  //   등급은 오르기만 한다(서버가 greatest 로 합친다). 같은 결제로 두 번 부여되지 않는다.
  //   2026-12-15 주군 확정 — 세 등급 모두 판매 개시(active:true).
  {
    id: 'mapae_1',
    appId: 'kedheon',
    kind: 'entitlement',
    pricePi: 1,
    settlement: 'platform',
    metadata: { required: ['product'], optional: ['app'] },
    requiresKyc: true,
    active: true,
    grant: { key: 'kedheon.mapae', level: 1 },
    stage: 2,
    note: '2단계 판매 중(주군 확정가 1 π). 부여는 complete + transaction_verified 뒤에 원장에만 남는다.'
  },
  {
    id: 'mapae_3',
    appId: 'kedheon',
    kind: 'entitlement',
    pricePi: 3,
    settlement: 'platform',
    metadata: { required: ['product'], optional: ['app'] },
    requiresKyc: true,
    active: true,
    grant: { key: 'kedheon.mapae', level: 3 },
    stage: 2,
    note: '주군 확정가 3 π · 2단계 판매 중. 등급은 내려가지 않는다.'
  },
  {
    id: 'mapae_5',
    appId: 'kedheon',
    kind: 'entitlement',
    pricePi: 5,
    settlement: 'platform',
    metadata: { required: ['product'], optional: ['app'] },
    requiresKyc: true,
    active: true,
    grant: { key: 'kedheon.mapae', level: 5 },
    stage: 2,
    note: '주군 확정가 5 π · 2단계 판매 중. 등급은 내려가지 않는다.'
  },

  // ── 3단계 Hangang: 팬방 권한(0.5 ~ 1 π) ─────────────────────────────────
  //   금액은 서버 고정가 두 단계로 둔다(클라이언트가 금액을 못 고른다).
  //   0.5 π = 7일 입장·발언 / 1 π = 30일 방 개설. scope 는 metadata.room.
  //   2026-12-15 주군 확정 — 두 상품 모두 판매 개시(active:true).
  //   등급 무료 경로(마패 3 · Pass · 누적 500 BEOM)는 서버 판정(hangang/lib/fanroomAccess.ts)이
  //   상품보다 먼저 열어 준다 — 두 길을 다 열어 둔다.
  {
    id: 'hangang_fanroom',
    appId: 'hangang',
    kind: 'entitlement',
    pricePi: 0.5,
    settlement: 'platform',
    metadata: { required: ['product', 'room'], optional: ['topic', 'app'] },
    requiresKyc: true,
    active: true,
    grant: { key: 'hangang.fanroom', level: 1, scopeFrom: 'room', days: 7 },
    stage: 3,
    note: '0.5 π · 7일 · 방 단위 입장·발언. 프리미엄 방에서만 필요하고 읽기는 무료다.'
  },
  {
    id: 'hangang_fanroom_open',
    appId: 'hangang',
    kind: 'entitlement',
    pricePi: 1,
    settlement: 'platform',
    metadata: { required: ['product', 'room'], optional: ['topic', 'app'] },
    requiresKyc: true,
    active: true,
    grant: { key: 'hangang.fanroom.open', level: 1, scopeFrom: 'room', days: 30 },
    stage: 3,
    note: '1 π · 30일 · 방 단위 개설. 개설한 방은 그 30일 동안 프리미엄 방이 된다.'
  },

  // ── 4단계 FactFilter: 리포트·봉인·우선 검증 ──────────────────────────────
  //   2026-12-15 4단계 — 세 상품 모두 판매 개시(active:true).
  //   이중 과금 방지의 정본은 `app/factfilter/lib/factPay.ts` 다(무료 한도·Pass 혜택을 먼저 쓴다).
  //   · 봉인: 무료 하루 100건을 **먼저** 쓰고, 넘긴 1건에만 이 크레딧을 쓴다(scope=구매 때 만든 열쇠).
  //   · 우선 검증: Pass 보유자는 무료 — Pass 사용자에게는 이 상품을 팔지 않고, 서버도 크레딧을 소모하지 않는다.
  //   · 리포트: 제보 1건 단위(scope=reportId). 같은 제보를 두 번 사도 원장 행은 하나다.
  //   기존 2 π 에스크로 상품(fact_report_escrow_2pi)과는 별개다 — 그쪽은 제보 접수 보증금이다.
  {
    id: 'factfilter_report',
    appId: 'factfilter',
    kind: 'entitlement',
    pricePi: 2,
    settlement: 'platform',
    metadata: { required: ['product', 'reportId'], optional: ['topic', 'app'] },
    requiresKyc: true,
    active: true,
    grant: { key: 'factfilter.report', level: 1, scopeFrom: 'reportId' },
    stage: 4,
    note: '2 π · 제보 1건 심층 리포트 영구 열람(scope=reportId). 확정 판정이 아니라 원장 근거 묶음이다.'
  },
  {
    id: 'factfilter_seal',
    appId: 'factfilter',
    kind: 'entitlement',
    pricePi: 0.5,
    settlement: 'platform',
    metadata: { required: ['product', 'seal'], optional: ['country', 'app'] },
    requiresKyc: true,
    active: true,
    grant: { key: 'factfilter.seal', level: 1, scopeFrom: 'seal', days: 30 },
    stage: 4,
    note: '0.5 π · 무료 하루 한도(100건) 초과분 1건. 1회분 크레딧(scope=구매 열쇠, 30일) — 한도가 남아 있으면 팔지 않는다.'
  },
  {
    id: 'factfilter_priority',
    appId: 'factfilter',
    kind: 'entitlement',
    pricePi: 0.5,
    settlement: 'platform',
    metadata: { required: ['product', 'request'], optional: ['app'] },
    requiresKyc: true,
    active: true,
    grant: { key: 'factfilter.priority', level: 1, scopeFrom: 'request', days: 30 },
    stage: 4,
    note: '0.5 π · 비Pass 이용자의 검증 요청 1건 우선 큐 등록. 1회분 크레딧(scope=구매 열쇠, 30일) — Pass 보유자에게는 팔지 않는다.'
  },

  // ── 5단계 월남뽕: 범 도감 성장 가속(조각 적립은 무료, 가속만 결제) ─────────
  //   2026-12-15 5단계 — 판매 개시(active:true). 주군 확정가 1 π · 30일.
  //   · 효과는 **하루 조각 상한 20 → 30** 하나뿐이다. 판당 조각(1~3)과 단계 기준(30/100)은
  //     그대로라 무료 사용자의 규칙을 바꾸지 않고, 승률·판수·왕좌에는 아무 영향이 없다.
  //   · scope 는 **기기ID**(metadata.device)다 — 조각 원장(wnb_beom)이 기기 단위라서
  //     같은 기기에서만 가속이 열린다(다른 기기로 옮겨 가지 않는다).
  //   · 원장(user_entitlements)이나 지갑 키가 준비되지 않았으면 화면은 결제창을 열지 않고
  //     "준비 중 — 돈은 나가지 않습니다"만 보여 준다(app/api/wolnambbong/beom).
  {
    id: 'wnb_growth',
    appId: 'xaea12',
    kind: 'entitlement',
    pricePi: 1,
    settlement: 'platform',
    metadata: { required: ['product', 'device'], optional: ['characterId', 'app'] },
    requiresKyc: true,
    active: true,
    grant: { key: 'wnb.growth', level: 1, scopeFrom: 'device', days: 30 },
    stage: 5,
    note: '주군 확정가 1 π · 30일 · 기기 단위(scope=device). 왕좌(실력)는 결제와 무관하다.'
  }
];

/** metadata.product 값으로 상품을 찾는다(id + 예전 alias). 모르는 값이면 null. */
export function productOfMeta(value: unknown): ProductDef | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  const key = value.trim();
  return PRODUCTS.find(p => p.id === key || (p.aliases ?? []).includes(key)) ?? null;
}

/** 단계(1~5)별 상품 — 화면이 자기 단계 상품만 그릴 때 쓴다. */
export function productsOfStage(stage: number): ProductDef[] {
  return PRODUCTS.filter(p => p.stage === stage);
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
