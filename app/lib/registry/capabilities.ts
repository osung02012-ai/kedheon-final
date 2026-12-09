/**
 * Capability(패스 해금 단위) 레지스트리 — 문구 1줄 = 서버 강제 1곳
 *
 *  규칙(설계서 §2.4.2): pass-i18n.ts 에 혜택 문구를 추가하려면 여기에 enforce 가 1개 이상 있어야 한다.
 *  `npm run check:pass` 가 (1) 문구↔capability, (2) 강제 라우트 실재, (3) 10개국어 튜플을 검사한다.
 *
 *  freeLimit
 *    · 숫자  = 무료 사용자에게도 그만큼은 열려 있다(넘으면 잠금)
 *    · null  = 패스 전용
 */

import type { CapabilityDef } from './types';

export const CAPABILITIES: CapabilityDef[] = [
  {
    key: 'kedheon.beom.multiplier',
    appId: 'kedheon',
    freeLimit: 1,
    unit: 'multiplier',
    enforce: [{ route: '/api/beom', file: 'app/api/beom/route.ts' }],
    usage: 'none',
    copyKey: 'benefitKedheon'
  },
  {
    key: 'factfilter.priority',
    appId: 'factfilter',
    freeLimit: 0,
    unit: 'boolean',
    enforce: [{ route: '/api/fact/request', file: 'app/api/fact/request/route.ts' }],
    usage: 'none',
    copyKey: 'priorityLabel'
  },
  {
    key: 'factfilter.ledger.filter',
    appId: 'factfilter',
    freeLimit: 0,
    unit: 'boolean',
    // 필터는 표시 상태지만, 잠금 여부는 서버(/api/pass/hub)가 정한다 — 화면이 스스로 판단하지 않는다.
    enforce: [{ route: '/api/pass/hub', file: 'app/api/pass/hub/route.ts' }],
    usage: 'none',
    copyKey: 'ledgerFilter'
  },
  {
    key: 'factfilter.export.csv',
    appId: 'factfilter',
    freeLimit: 0,
    unit: 'boolean',
    enforce: [{ route: '/api/fact/ledger/export', file: 'app/api/fact/ledger/export/route.ts' }],
    usage: 'export.today',
    copyKey: 'exportBtn'
  },
  {
    key: 'hangang.saves.unlimited',
    appId: 'hangang',
    freeLimit: 3,
    unit: 'count',
    enforce: [{ route: '/api/hangang/bookmark', file: 'app/api/hangang/bookmark/route.ts' }],
    usage: 'hangang.bookmarks',
    copyKey: 'benefitHangang'
  }
];

export function capabilitiesOf(appId: string): CapabilityDef[] {
  return CAPABILITIES.filter(c => c.appId === appId || c.appId === '*');
}

export function capabilityOf(key: string): CapabilityDef | null {
  return CAPABILITIES.find(c => c.key === key) ?? null;
}

/** pass-i18n 의 혜택 문구가 가리키는 capability(허브·시트 라벨용) */
export function capabilitiesForCopyKey(copyKey: string): CapabilityDef[] {
  return CAPABILITIES.filter(c => c.copyKey === copyKey);
}
