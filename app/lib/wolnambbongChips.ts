/**
 * 월남뽕 칩 지갑 · 케데헌 본진 무료 칩 루프
 * ------------------------------------------------------------
 *  · 게임(public/wolnambbong.html)이 쓰는 지갑 `wnb.bank_v1` 을 **그대로** 읽고 쓴다.
 *    (같은 오리진 kedheon.com 이므로 본진 화면과 게임이 같은 지갑을 본다.)
 *    - wnb.bank_v1 : { chips, seedDay, grade, init }   ← 게임이 만든 형식. 모르는 필드는 보존한다.
 *    - wnb_device_v1 : 기기 무작위 ID(게임·명예의 전당과 같은 키 · 개인정보 아님)
 *    - wnb.kedheon.v1 : 본진에서만 쓰는 루프 상태(웰컴·발자국 미션·친구 유입 보상)
 *  · 환금성 없음: 칩은 100% 무료 활동 점수다. Pi·현금으로 환전·출금할 수 없고
 *    Pi 결제·도박·베팅과 무관하다. (Pi 코어팀 심사 기준)
 *  · 이 파일은 브라우저에서만 동작한다. localStorage 가 없으면(사생활 보호 모드·SSR)
 *    조용히 기본값으로 돌아가고 화면은 그대로 뜬다.
 */

import { BANK_COOKIE, DEVICE_COOKIE, sharedRead, sharedWrite } from './wnbShare';

export const BANK_KEY = 'wnb.bank_v1';
export const TABLE_KEY = 'wnb.table_v1';
export const DEVICE_KEY = 'wnb_device_v1';
export const LOOP_KEY = 'wnb.kedheon.v1';

/** 신규 방문 시작 머니 — 게임의 첫 실행 규칙(seedFor(0))과 같은 50,000 */
export const START_CHIPS = 50_000;
/** (예전) 신규 방문자 웰컴 칩 — 시작 머니로 통합되어 더 이상 지급하지 않는다 */
export const WELCOME_CHIPS = START_CHIPS;
/** 발자국 미션 1회 충전량 */
export const FOOTPRINT_CHIPS = 10_000;
/** 발자국 미션 하루 최대 횟수 */
export const FOOTPRINT_DAILY_MAX = 3;
/** 친구 유입 1명 보상 */
export const INVITE_CHIPS = 20_000;
/** 친구 유입 보상 하루 최대 인원 */
export const INVITE_DAILY_MAX = 5;
/** '칩 부족' 안내 기준 — 최소 판돈(1,000)의 10배 */
export const LOW_CHIPS = 10_000;
/** 발자국 인정 최소 체류 시간 */
export const MISSION_MIN_AWAY_MS = 20_000;

/** 발자국 미션 3종 — FactFilter 이슈 확인 · Hangang 한글 체험 · Hangang 팬심방 */
export const MISSIONS = ['factfilter', 'hangul', 'fan'] as const;
export type MissionId = (typeof MISSIONS)[number];

export interface Wallet {
  chips: number;
  seedDay: string;
  grade: number;
  init: boolean;
}

export interface LoopBox {
  /** KST 기준일 — 날이 바뀌면 미션·초대 일일 한도가 초기화된다 */
  day: string;
  /** 웰컴 칩을 받은 시각(0 = 아직) */
  welcome: number;
  /** 그날 완료한 발자국 미션 */
  missions: Partial<Record<MissionId, number>>;
  /** 지금까지 보상한 친구 유입 수(누적) */
  invitesPaid: number;
  /** 그날 보상한 친구 유입 수 */
  invitesToday: number;
  /** 이 기기가 본진에서 받은 무료 칩 합계(표시용) */
  granted: number;
}

export function emptyBox(): LoopBox {
  return { day: '', welcome: 0, missions: {}, invitesPaid: 0, invitesToday: 0, granted: 0 };
}

/** 게임과 같은 한국 시간(KST) 날짜 — 서버 시드 지급일과 같은 기준 */
export function kstDay(now = Date.now()): string {
  try {
    return new Date(now + 9 * 3600 * 1000).toISOString().slice(0, 10);
  } catch {
    return '';
  }
}

function storage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function rawGet(key: string): string {
  const s = storage();
  if (!s) return '';
  try {
    return s.getItem(key) || '';
  } catch {
    return '';
  }
}

function rawSet(key: string, value: string): void {
  const s = storage();
  if (!s) return;
  try {
    s.setItem(key, value);
  } catch {
    /* 저장 실패(사생활 보호 모드·용량 초과)해도 이번 화면은 그대로 동작한다 */
  }
}

function readRawWallet(): Record<string, unknown> {
  try {
    const o = JSON.parse(rawGet(BANK_KEY) || 'null');
    return o && typeof o === 'object' ? (o as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** 지갑 읽기 — 게임 walletRead 와 같은 규칙(손상된 값은 0) + 두 오리진 지갑을 큰 값으로 합침 */
export function readWallet(): Wallet {
  const o = readRawWallet();
  const chips = Math.floor(Number(o.chips));
  const local: Wallet = {
    chips: Number.isFinite(chips) && chips > 0 ? chips : 0,
    seedDay: typeof o.seedDay === 'string' ? o.seedDay : '',
    grade: Math.max(0, Math.min(7, Math.floor(Number(o.grade) || 0))),
    init: o.init === true
  };
  let sh: Record<string, unknown> | null = null;
  try {
    const raw = sharedRead(BANK_COOKIE);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === 'object') sh = parsed as Record<string, unknown>;
  } catch {
    sh = null;
  }
  if (!sh) return local;
  const today = kstDay();
  const sd = typeof sh.seedDay === 'string' ? sh.seedDay : '';
  const merged: Wallet = {
    chips: Math.max(local.chips, Math.max(0, Math.floor(Number(sh.chips) || 0))),
    seedDay: local.seedDay === today || sd === today ? today : sd > local.seedDay ? sd : local.seedDay,
    grade: Math.max(local.grade, Math.max(0, Math.min(7, Math.floor(Number(sh.grade) || 0)))),
    init: local.init || sh.init === true
  };
  if (
    merged.chips !== local.chips ||
    merged.seedDay !== local.seedDay ||
    merged.grade !== local.grade ||
    merged.init !== local.init
  ) {
    /* 판이 돌아가는 중(테이블에 머니)에는 되쓰지 않는다 — 지갑 0 + 테이블 전액 상태에서
       쿠키를 읽어 지갑을 다시 채우면 같은 머니가 두 곳에 생긴다. */
    if (readTableChips() <= 0) {
      writeWalletLocal(merged);
      sharedWrite(BANK_COOKIE, JSON.stringify(merged));
    }
  }
  return merged;
}

/** 지갑 쓰기 — 게임이 넣은 다른 필드는 지우지 않는다 */
export function writeWallet(w: Wallet): void {
  const next: Record<string, unknown> = {
    ...readRawWallet(),
    chips: Math.max(0, Math.floor(Number(w.chips) || 0)),
    seedDay: w.seedDay,
    grade: Math.max(0, Math.min(7, Math.floor(Number(w.grade) || 0))),
    init: w.init
  };
  rawSet(BANK_KEY, JSON.stringify(next));
  sharedWrite(BANK_COOKIE, JSON.stringify(next));   /* 다른 문(오리진)에도 같은 잔액 */
}

function writeWalletLocal(w: Wallet): void {
  const next: Record<string, unknown> = {
    ...readRawWallet(),
    chips: Math.max(0, Math.floor(Number(w.chips) || 0)),
    seedDay: w.seedDay,
    grade: Math.max(0, Math.min(7, Math.floor(Number(w.grade) || 0))),
    init: w.init
  };
  rawSet(BANK_KEY, JSON.stringify(next));
}

/**
 * 첫 방문 시작 머니 — 게임 bankInit 과 **같은 규칙**으로 한 번만 준다.
 *  · 지갑이 아직 init 이 아니면 max(보유, 50,000) 으로 올리고 init=true.
 *  · seedDay 는 건드리지 않는다 — 오늘 시드는 따로 청구할 수 있다(가짜 '완료' 금지).
 *  · 이미 받았으면 granted:false 로 지금 잔액만 돌려준다.
 */
export function ensureStartChips(): { granted: boolean; chips: number; amount: number } {
  const w = readWallet();
  if (w.init) return { granted: false, chips: w.chips, amount: 0 };
  const chips = Math.max(w.chips, START_CHIPS);
  writeWallet({ ...w, chips, init: true });
  return { granted: true, chips, amount: chips };
}

/**
 * 칩 충전 — 지갑에 더하고 새 잔액을 돌려준다.
 *  · seedDay 는 건드리지 않는다 → 게임의 '오늘 시드(1일 1회)'는 그대로 남는다.
 *  · 처음 만들 때도 init=true 로 두어 게임이 같은 지갑을 이어 쓴다.
 */
export function grantChips(amount: number): number {
  const add = Math.max(0, Math.floor(Number(amount) || 0));
  const w = readWallet();
  const next: Wallet = { ...w, chips: w.chips + add, init: true };
  writeWallet(next);
  return next.chips;
}

/** 진행 중인 판의 내 자리 머니 — 게임이 적어 두는 wnb.table_v1 (없으면 0) */
export function readTableChips(): number {
  try {
    const o = JSON.parse(rawGet(TABLE_KEY) || 'null');
    const n = Math.floor(Number(o && o.chips));
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

/**
 * 지금 보여 줄 칩 — 게임의 bankInit 과 같은 규칙(지갑 vs 판 잔액 중 큰 값).
 * 판이 돌아가는 동안에는 지갑이 0 이므로 이 값이 아니면 '칩 0'으로 잘못 보인다.
 */
export function chipsNow(): number {
  return Math.max(readWallet().chips, readTableChips());
}

/** 기기 ID — 게임(deviceId)과 같은 형식·같은 키. 두 오리진이 같은 ID 를 쓴다. */
export function ensureDevice(): string {
  const shared = sharedRead(DEVICE_COOKIE);
  if (/^[a-z0-9]{8,40}$/.test(shared)) {
    if (rawGet(DEVICE_KEY) !== shared) rawSet(DEVICE_KEY, shared);
    return shared;
  }
  const saved = rawGet(DEVICE_KEY);
  if (/^[a-z0-9]{8,40}$/.test(saved)) {
    sharedWrite(DEVICE_COOKIE, saved);
    return saved;
  }
  const abc = 'abcdefghijkmnpqrstuvwxyz23456789';
  let out = '';
  for (let i = 0; i < 16; i += 1) out += abc.charAt(Math.floor(Math.random() * abc.length));
  rawSet(DEVICE_KEY, out);
  sharedWrite(DEVICE_COOKIE, out);
  return out;
}

/** 저장된 기기 ID(없으면 '') — 링크를 만들 때만 쓴다 */
export function peekDevice(): string {
  const saved = rawGet(DEVICE_KEY);
  return /^[a-z0-9]{8,40}$/.test(saved) ? saved : '';
}

export function readLoop(): LoopBox {
  let o: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(rawGet(LOOP_KEY) || 'null');
    if (parsed && typeof parsed === 'object') o = parsed as Record<string, unknown>;
  } catch {
    o = {};
  }
  const missions: Partial<Record<MissionId, number>> = {};
  const rawMissions = (o.missions && typeof o.missions === 'object' ? o.missions : {}) as Record<string, unknown>;
  for (const id of MISSIONS) {
    const at = Math.floor(Number(rawMissions[id]) || 0);
    if (at > 0) missions[id] = at;
  }
  return {
    day: typeof o.day === 'string' ? o.day : '',
    welcome: Math.max(0, Math.floor(Number(o.welcome) || 0)),
    missions,
    invitesPaid: Math.max(0, Math.floor(Number(o.invitesPaid) || 0)),
    invitesToday: Math.max(0, Math.floor(Number(o.invitesToday) || 0)),
    granted: Math.max(0, Math.floor(Number(o.granted) || 0))
  };
}

export function writeLoop(box: LoopBox): void {
  rawSet(LOOP_KEY, JSON.stringify(box));
}

/** 날짜가 바뀌었으면 그날 한도만 초기화한다(누적값은 유지) */
export function rollDay(box: LoopBox, today = kstDay()): LoopBox {
  if (box.day === today) return box;
  return { ...box, day: today, missions: {}, invitesToday: 0 };
}

/** 그날 남은 발자국 미션 횟수 */
export function missionsLeft(box: LoopBox): number {
  return Math.max(0, FOOTPRINT_DAILY_MAX - Object.keys(box.missions).length);
}

/** 공유 초대 링크 — 게임의 ref 규칙(영숫자 8~40자)과 같은 형식 */
export function inviteUrl(device: string): string {
  return `https://kedheon.com/?ref=${encodeURIComponent(device)}#wolna`;
}
