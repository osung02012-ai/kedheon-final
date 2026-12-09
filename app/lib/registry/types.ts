/**
 * Kedheon 결제·패스 레지스트리 — 타입 정의
 *
 *  - 앱 20개 시대의 정본은 **코드**다(타입 안전·빌드 검증). DB는 운영 상태만 담는다.
 *  - 여기 있는 값은 화면·API·서버 강제가 모두 읽는다. 클라이언트가 보낸 금액·앱 값은 신뢰하지 않는다.
 *  - 설계 기준: docs/PASS_AND_PAYMENT_ARCHITECTURE.md §2.2
 */

/** Pi 콘솔에 등록된 앱 단위 id. 새 앱은 이 유니온 + APPS 엔트리 + DB 1행으로 늘린다. */
export type AppId = 'kedheon' | 'factfilter' | 'hangang' | 'civil' | 'xaea12' | 'vendor';

export type AppStatus = 'live' | 'beta' | 'planned' | 'paused';

export interface AppDef {
  id: AppId;
  /** 화면 표기 (고유명사 — 번역하지 않는다) */
  name: string;
  /** 호스트 조각 매칭 (예: 'factfilter.') — 없으면 본도메인 */
  hostMatch: string[];
  /** 경로 접두어 (middleware 리라이트와 같은 값) */
  pathPrefix: string | null;
  /** 이 앱의 Pi 서버 키 환경변수 이름 */
  piKeyEnv: string;
  /** 공용 fallback 키(PI_API_KEY/PI_NETWORK_API_KEY)를 써도 되는 앱인가. 새 앱은 false — 전용 키가 없으면 결제를 열지 않는다. */
  allowSharedKey: boolean;
  /** Kedheon.pi Pass(30일 이용권)가 적용되는 앱인가 */
  passApp: boolean;
  status: AppStatus;
  sortOrder: number;
  /** 앱 대표색 (허브 매트릭스 아이콘) */
  accent?: string;
  publicUrl: string;
}

export type ProductKind = 'pass' | 'donation' | 'escrow' | 'boost' | 'qr' | 'p2p';
export type Settlement = 'platform' | 'recipient' | 'escrow';

export interface ProductDef {
  id: string;
  /** 결제 metadata.product 에 실려 오는 예전 값(하위 호환) */
  aliases?: string[];
  /** 판매 주체 앱 */
  appId: AppId;
  kind: ProductKind;
  /** 고정가(서버 상수) · 'tiered'=패스 등급가 · 'dynamic'=QR/견적형 */
  pricePi: number | 'tiered' | 'dynamic';
  settlement: Settlement;
  /** approve에서 반드시 존재를 확인할 metadata 키 */
  metadata: { required: string[]; optional?: string[] };
  requiresKyc: boolean;
  /** 판매 중인가. false면 서버가 승인하지 않고 화면은 준비 중으로 표시한다. */
  active: boolean;
  passDiscountPct?: number;
}

export interface CapabilityDef {
  /** 'hangang.saves.unlimited' */
  key: string;
  appId: AppId | '*';
  /** 무료 사용자 한도. null 이면 패스 전용 */
  freeLimit: number | null;
  unit: 'count' | 'per_day' | 'boolean' | 'multiplier';
  /** 서버 강제 지점 — 1개 이상 필수. 비어 있으면 문구만 있는 혜택으로 간주해 check:pass가 실패한다. */
  enforce: Array<{ route: string; file: string }>;
  /** 사용량을 읽는 방법 (별도 카운터를 만들지 않는다) */
  usage: 'none' | 'hangang.bookmarks' | 'fact.requests.today' | 'export.today';
  /** pass-i18n.ts 의 문구 키 */
  copyKey: string;
}
