/**
 * 권한(entitlement) 키 레지스트리 — "결제로 무엇이 열리는가"의 정본
 *
 *  - 상품(`products.ts`)의 `grant.key` 가 여기 있는 키만 부여할 수 있다.
 *  - 표(`user_entitlements`)는 **사실**만 담고, 열림/잠김 판정은 이 정의 + 지급 행으로 한다.
 *  - 범위(scoped) 권한은 반드시 scope(방 id·리포트 id)와 함께 부여한다.
 *    scope 없이 지급하면 전체 권한으로 승격되므로 서버가 지급을 거부한다.
 *  - `defaultDays: null` = 영구(서비스 유지 중). 유효기간이 있는 권한은 만료일을 행에 남긴다.
 *
 *  이 파일은 화면·API·서버 강제가 모두 읽는다. 새 권한은 키 1개 + 상품 1개로 늘린다.
 */

import type { AppId } from './types';

export type EntitlementMode = 'level' | 'boolean';

export interface EntitlementDef {
  /** `앱.기능` 꼴 — 다른 앱 키와 겹치지 않게 앱 접두어를 붙인다. */
  key: string;
  appId: AppId;
  /** 화면 표기(내부용 짧은 이름) */
  label: string;
  /** level = 단계(마패 1·3·5, 오르기만 함) · boolean = 있음/없음 */
  mode: EntitlementMode;
  /** scope(방·리포트 등) 단위 권한인가 */
  scoped: boolean;
  /** 기본 유효일수. null = 영구 */
  defaultDays: number | null;
  /** 운영 메모 */
  note?: string;
}

export const ENTITLEMENTS: EntitlementDef[] = [
  {
    key: 'kedheon.mapae',
    appId: 'kedheon',
    label: '범 마패 등급',
    mode: 'level',
    scoped: false,
    defaultDays: null,
    note: '1 / 3 / 5 π 결제로 등급 부여. 등급은 내려가지 않는다(서버가 greatest).'
  },
  {
    key: 'hangang.fanroom',
    appId: 'hangang',
    label: '팬방 입장·발언',
    mode: 'boolean',
    scoped: true,
    defaultDays: 7,
    note: '0.5 π · 7일. 마패 등급 보유자는 결제 없이 열 수 있다(3단계에서 판정 연결).'
  },
  {
    key: 'hangang.fanroom.open',
    appId: 'hangang',
    label: '팬방 개설',
    mode: 'boolean',
    scoped: true,
    defaultDays: 30,
    note: '1 π · 30일. 방 단위(scope=room id).'
  },
  {
    key: 'factfilter.report',
    appId: 'factfilter',
    label: '심층 검증 리포트 열람',
    mode: 'boolean',
    scoped: true,
    defaultDays: null,
    note: '2 π · 제보 1건 단위(scope=reportId) · 영구. 같은 제보를 다시 사도 행은 하나다(4단계).'
  },
  {
    key: 'factfilter.seal',
    appId: 'factfilter',
    label: '증거 봉인 1건(한도 초과분)',
    mode: 'boolean',
    scoped: true,
    defaultDays: 30,
    note: '0.5 π · 무료 하루 한도(100건)를 넘긴 봉인 1건. scope=구매 때 만든 열쇠 — 쓰면 status=expired(4단계).'
  },
  {
    key: 'factfilter.priority',
    appId: 'factfilter',
    label: '우선 검증 1건(비Pass)',
    mode: 'boolean',
    scoped: true,
    defaultDays: 30,
    note: '0.5 π · 비Pass 이용자의 요청 1건 우선 큐. scope=구매 열쇠. Pass 보유자는 무료라 팔지 않는다(4단계).'
  },
  {
    key: 'wnb.growth',
    appId: 'xaea12',
    label: '범 도감 성장 가속',
    mode: 'boolean',
    scoped: true,
    defaultDays: 30,
    note: '1 π · 30일 · scope=기기ID. 하루 조각 상한 20 → 30. 조각 적립(플레이)은 무료이고 왕좌(실력)와 무관하다.'
  }
];

export function entitlementKeyOf(key: string): EntitlementDef | null {
  return ENTITLEMENTS.find(e => e.key === key) ?? null;
}

export function entitlementsOf(appId: AppId): EntitlementDef[] {
  return ENTITLEMENTS.filter(e => e.appId === appId);
}
