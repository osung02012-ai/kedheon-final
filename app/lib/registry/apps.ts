/**
 * 앱 레지스트리 — 호스트·Pi 서버 키·패스 적용 여부의 정본(코드)
 *
 *  - 앱을 추가하려면: 이 배열에 1개 + supabase `apps` 1행 + Pi 콘솔 키를 Vercel env에 등록.
 *  - `allowSharedKey: false` 인 앱(civil·xaea12·vendor)은 전용 키가 없으면 결제를 열지 않는다.
 *    (예전처럼 Kedheon 키로 남의 앱 결제를 조회·승인하는 사고를 막는다 — 설계서 G3)
 *  - 앱 이름은 고유명사이므로 번역하지 않는다.
 */

import type { AppDef } from './types';

export const APPS: AppDef[] = [
  {
    id: 'kedheon',
    name: 'Kedheon',
    hostMatch: [],
    pathPrefix: null,
    piKeyEnv: 'PI_API_KEY_KEDHEON',
    allowSharedKey: true,
    passApp: true,
    status: 'live',
    sortOrder: 10,
    accent: '#191f28',
    publicUrl: 'https://kedheon.com'
  },
  {
    id: 'factfilter',
    name: 'FactFilter',
    hostMatch: ['factfilter.', 'factfiltersfm'],
    pathPrefix: '/factfilter',
    piKeyEnv: 'PI_API_KEY_FACTFILTER',
    allowSharedKey: true,
    passApp: true,
    status: 'live',
    sortOrder: 20,
    accent: '#191f28',
    publicUrl: 'https://factfilter.kedheon.com'
  },
  {
    id: 'hangang',
    name: 'Hangang',
    hostMatch: ['hangang.', 'hangangyet'],
    pathPrefix: '/hangang',
    piKeyEnv: 'PI_API_KEY_HANGANG',
    allowSharedKey: true,
    passApp: true,
    status: 'live',
    sortOrder: 30,
    accent: '#dc2626',
    publicUrl: 'https://hangang.kedheon.com'
  },
  {
    id: 'civil',
    name: 'Civil',
    hostMatch: ['civil.'],
    pathPrefix: '/civil',
    piKeyEnv: 'PI_API_KEY_CIVIL',
    allowSharedKey: false,
    passApp: false,
    status: 'live',
    sortOrder: 40,
    accent: '#191f28',
    publicUrl: 'https://civil.kedheon.com'
  },
  {
    id: 'xaea12',
    name: 'XAEA12',
    hostMatch: ['xaea12.'],
    pathPrefix: '/xaea12',
    piKeyEnv: 'PI_API_KEY_XAEA12',
    allowSharedKey: false,
    passApp: false,
    status: 'beta',
    sortOrder: 50,
    accent: '#dc2626',
    publicUrl: 'https://xaea12.kedheon.com'
  },
  {
    id: 'vendor',
    name: 'Vendor',
    hostMatch: ['vendor.'],
    pathPrefix: '/vendor',
    piKeyEnv: 'PI_API_KEY_VENDOR',
    allowSharedKey: false,
    passApp: false,
    status: 'beta',
    sortOrder: 60,
    accent: '#191f28',
    publicUrl: 'https://vendor.kedheon.com'
  }
];

/** 공용(예전) 키 — allowSharedKey 인 앱만 쓴다. */
export const SHARED_KEY_ENVS = ['PI_NETWORK_API_KEY', 'PI_API_KEY'] as const;
