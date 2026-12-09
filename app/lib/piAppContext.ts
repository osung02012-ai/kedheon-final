/**
 * Pi 앱 컨텍스트 — 요청이 어느 앱(Kedheon / FactFilter / Hangang / Civil / XAEA12 / Vendor)으로
 * 들어왔는지 판정하고 그 앱의 Pi 서버 키를 고른다.
 *
 *  - Pi 개발자 콘솔에는 앱이 **앱별로 따로 등록**되어 있고 서버 키도 앱마다 다르다.
 *    한 키로 여러 앱을 처리하면 결제 조회가 404/502로 끝나고, 더 나쁘게는 공용 키로
 *    남의 앱 결제를 승인하게 된다.
 *  - 앱 정본은 `lib/registry/apps.ts` 다(호스트·키env·패스 적용 여부).
 *  - 앱 판정은 호스트에서만 한다(x-forwarded-host → host, middleware와 같은 규칙).
 *    본문의 app 값은 신뢰하지 않는다.
 *  - 공용 fallback(PI_NETWORK_API_KEY / PI_API_KEY)은 `allowSharedKey: true` 인 기존 3앱만 쓴다.
 *    civil·xaea12·vendor 는 전용 키가 없으면 **결제를 열지 않는다**(설계서 G3).
 */

import { APPS, SHARED_KEY_ENVS as REGISTRY_SHARED_KEYS, appOf } from './registry';
import type { AppId } from './registry/types';
import type { PassAppId } from './passPlan';

/** 모든 앱이 공통으로 인정하는 예전 이름 — allowSharedKey 인 앱만 쓴다. */
export const SHARED_KEY_ENVS = REGISTRY_SHARED_KEYS;

/** 앱별 전용 키 환경변수 이름 (값은 절대 응답에 담지 않는다) */
export const APP_KEY_ENVS: Record<AppId, readonly string[]> = APPS.reduce(
  (acc, app) => {
    acc[app.id] = [app.piKeyEnv];
    return acc;
  },
  {} as Record<AppId, readonly string[]>
);

/** 요청 헤더에서 호스트 후보(신뢰 순)를 만든다 */
export function requestHosts(req: Request): string[] {
  const raw = [req.headers.get('x-forwarded-host'), req.headers.get('host')];
  const hosts: string[] = [];
  for (const value of raw) {
    if (!value) continue;
    for (const part of value.split(',')) {
      const host = part.trim().toLowerCase().split(':')[0];
      if (host && !hosts.includes(host)) hosts.push(host);
    }
  }
  return hosts;
}

/** 호스트 판정 — 매핑에 없으면 kedheon(본도메인·미리보기·pinet 기본값) */
export function appIdFromHosts(hosts: string[]): AppId {
  const hostsOfApps = APPS.map(a => a);
  for (const host of hosts) {
    for (const app of hostsOfApps) {
      for (const match of app.hostMatch) {
        if (host.includes(match)) return app.id;
      }
    }
  }
  return 'kedheon';
}

export function appIdFromRequest(req: Request): AppId {
  return appIdFromHosts(requestHosts(req));
}

/**
 * 패스 DB(pass_app_links·pass_touch)는 3앱에만 적용된다.
 * civil·xaea12·vendor 요청은 패스 대상이 아니므로 null 을 돌려준다(패스 UI·DB 접근 금지).
 */
export function passAppIdOf(app: AppId): PassAppId | null {
  const def = appOf(app);
  if (!def?.passApp) return null;
  return app as PassAppId;
}

function firstEnv(names: readonly string[]): string {
  for (const name of names) {
    const value = process.env[name];
    if (value && value.trim()) return value.trim();
  }
  return '';
}

/** 앱 전용 키 → (허용된 앱만) 공용 키 순으로 고른다. 값은 응답에 담지 않는다. */
export function piApiKeyFor(app: AppId): string {
  const own = firstEnv(APP_KEY_ENVS[app] ?? []);
  if (own) return own;
  const def = appOf(app);
  if (!def?.allowSharedKey) return '';
  return firstEnv(SHARED_KEY_ENVS);
}

export function hasPiApiKeyFor(app: AppId): boolean {
  return piApiKeyFor(app).length > 0;
}

/** 앱 전용 키가 실제로 설정돼 있는가(공용 fallback 제외) — 진단용 */
export function hasDedicatedKey(app: AppId): boolean {
  return firstEnv(APP_KEY_ENVS[app] ?? []).length > 0;
}

/**
 * 지금 이 앱에서 **실결제**를 만들고 승인·완료할 수 있는가.
 *  - 앱 서버 키가 있어야 approve/complete가 Pi Platform에 닿는다.
 *  - SDK가 sandbox 모드(NEXT_PUBLIC_PI_SANDBOX=true)면 테스트넷 결제이므로,
 *    운영에서 이용권을 팔지 않는다(PASS_ALLOW_TESTNET=true로 명시해야 허용).
 */
export function paymentsReadyFor(app: AppId): boolean {
  if (!hasPiApiKeyFor(app)) return false;
  const sandbox = (process.env.NEXT_PUBLIC_PI_SANDBOX || '').toLowerCase() === 'true';
  const allowTestnet = (process.env.PASS_ALLOW_TESTNET || '').toLowerCase() === 'true';
  return !sandbox || allowTestnet;
}

/** 진단 응답용 — 이름과 설정 여부만, 값은 절대 담지 않는다. */
export function keyStatus(app: AppId) {
  const def = appOf(app);
  return {
    app,
    envs: [...(APP_KEY_ENVS[app] ?? []), ...(def?.allowSharedKey ? SHARED_KEY_ENVS : [])],
    dedicatedKeySet: hasDedicatedKey(app),
    anyKeySet: hasPiApiKeyFor(app),
    paymentsReady: paymentsReadyFor(app)
  };
}
