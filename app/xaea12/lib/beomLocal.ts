/* ------------------------------------------------------------------
 * 🐾 범 도감 — 이 기기 저장소(서버 원장이 준비되기 전의 안전한 대체)
 *
 *  · 서버(`/api/wolnambbong/beom`)가 `available:false` 로 답할 때만 쓴다.
 *    (마이그레이션 전·DB 미설정 — 500 으로 죽지 않고 도감이 그대로 동작한다)
 *  · 화면은 이 기록에 **"이 기기에만 저장"** 배지를 붙인다. 서버 기록과 섞지 않는다.
 *  · 특별 범 추첨은 서버에서만 한다 — 여기서는 확률표만 보여 주고 아무것도 지급하지 않는다.
 *  · 저장 키는 게임(wolnambbong.html)과 같은 `wnb_beom_v1` 이다. 두 화면이 같은 조각을 본다.
 * ------------------------------------------------------------------ */

import {
  DAILY_SHARD_CAP,
  EMPTY_PROGRESS,
  applyEarn,
  applyInvest,
  normalizeProgress,
  type BeomProgress,
  type BeomStage
} from './beomDex';

export const BEOM_STORE_KEY = 'wnb_beom_v1';

/** localStorage 최소 인터페이스 — 테스트가 가짜 저장소를 넣는다 */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function loadLocalProgress(store: KeyValueStore | null, cap: number = DAILY_SHARD_CAP): BeomProgress {
  if (!store) return { ...EMPTY_PROGRESS };
  try {
    const raw = store.getItem(BEOM_STORE_KEY);
    if (!raw) return { ...EMPTY_PROGRESS };
    return normalizeProgress(JSON.parse(raw), cap);
  } catch {
    return { ...EMPTY_PROGRESS };
  }
}

export function saveLocalProgress(store: KeyValueStore | null, progress: BeomProgress): void {
  if (!store) return;
  try {
    store.setItem(BEOM_STORE_KEY, JSON.stringify(progress));
  } catch {
    /* 저장이 막힌 브라우저(사생활 보호 모드) — 이번 화면만 동작한다 */
  }
}

export interface LocalEarnOutcome {
  progress: BeomProgress;
  added: number;
  missed: number;
}

/** 이 기기에서 조각 적립 — 하루 상한은 서버와 같은 규칙 */
export function localEarn(
  store: KeyValueStore | null,
  amount: number,
  day: string,
  cap: number = DAILY_SHARD_CAP
): LocalEarnOutcome {
  const before = loadLocalProgress(store, cap);
  const res = applyEarn(before, amount, day, cap);
  saveLocalProgress(store, res.progress);
  return { progress: res.progress, added: res.added, missed: res.missed };
}

export interface LocalInvestOutcome {
  progress: BeomProgress;
  gained: number;
  opened: BeomStage[];
}

/** 이 기기에서 조각 투자 — 특별 범은 넣을 수 없다 */
export function localInvest(
  store: KeyValueStore | null,
  species: string,
  amount: number,
  cap: number = DAILY_SHARD_CAP
): LocalInvestOutcome {
  const before = loadLocalProgress(store, cap);
  const res = applyInvest(before, species, amount);
  if (res.gained > 0) saveLocalProgress(store, res.progress);
  return { progress: res.progress, gained: res.gained, opened: res.opened };
}
