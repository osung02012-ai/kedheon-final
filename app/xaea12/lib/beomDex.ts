/* ------------------------------------------------------------------
 * 🐾 범 도감 규칙 — 화면·API·테스트가 함께 쓰는 정본 (2026-12-15 5단계)
 *
 *  축 분리(주군 확정)
 *   · 왕좌(명예의 전당)는 **실력**만 본다 — 조각·가속권은 왕좌·승률·판수에 닿지 않는다.
 *   · 이 파일은 **수집 축**만 다룬다: 플레이로 조각을 모으고, 조각을 범 한 종에 넣어
 *     아기 → 청소년(30) → 어른(100) 으로 키운다.
 *
 *  숫자는 한 곳에서만 정한다(화면이 숫자를 만들지 않는다)
 *   · 판당 조각: 승리 +2 · 아도(올인) 승리 +3 · 패배 +1 · 패스 0  → 참여한 판은 +1~3
 *   · 하루 상한: 20조각 (성장 가속권 보유 시 30조각) — 상한은 어뷰징 방지선이다
 *   · 특별 범(붉은 범·청색 호랑이)은 **투자 대상이 아니다** — 단계 도달 추첨으로만 나온다
 *
 *  특별 범 확률표(%) — 도감 화면에 그대로 공개한다
 *   | 종 하나가 도달 | 붉은 범 | 청색 호랑이 | 꽝  |
 *   | 청소년(30)     | 10%     | 5%          | 85% |
 *   | 어른(100)      | 6%      | 12%         | 82% |
 *   · 시즌(분기) 정원: 붉은 범 100명 · 청색 호랑이 30명 — 정원이 차면 그 칸은 나오지 않는다(꽝과 같다).
 *   · 한 종은 한 번만 추첨한다(이미 가진 특별 범은 다시 나오지 않는다).
 *
 *  환금성 없음: 조각·도감은 수집 기록일 뿐, 현금·코인·토큰으로 바꿀 수 없다.
 * ------------------------------------------------------------------ */

export const DEX_VERSION = 1;

/* ── 성장 단계 ─────────────────────────────────────────────────── */

export type BeomStage = 'baby' | 'teen' | 'adult';

export interface StageDef {
  id: BeomStage;
  /** 이 단계가 열리는 조각 수 */
  at: number;
}

export const BEOM_STAGES: readonly StageDef[] = [
  { id: 'baby', at: 0 },
  { id: 'teen', at: 30 },
  { id: 'adult', at: 100 }
] as const;

/* ── 조각 적립 ─────────────────────────────────────────────────── */

/** 하루 상한 — 무료 */
export const DAILY_SHARD_CAP = 20;
/** 성장 가속권(30일) 보유 시 하루 상한 */
export const PASS_DAILY_SHARD_CAP = 30;

/** 판 하나에서 받는 조각 — 참여한 판은 1~3 */
export const SHARD_RULES = {
  win: 2,
  winAdo: 3,
  loss: 1,
  pass: 0
} as const;

export type BeomHandResult = 'win' | 'loss' | 'pass';

/**
 * 판 결과 → 조각. 금액은 **서버가 계산한다**(클라이언트가 보낸 숫자를 믿지 않는다).
 * 아도 승리는 올인까지 간 판이라 3조각 — 그래도 참여한 판의 범위(1~3)를 넘지 않는다.
 */
export function shardForHand(input: { result: BeomHandResult; ado?: boolean }): number {
  if (input.result === 'pass') return SHARD_RULES.pass;
  if (input.result === 'win') return input.ado ? SHARD_RULES.winAdo : SHARD_RULES.win;
  return SHARD_RULES.loss;
}

/* ── 9종 ───────────────────────────────────────────────────────── */

export type BeomSpeciesId =
  | 'tiger'
  | 'leopard'
  | 'leopard_cross'
  | 'black_panther'
  | 'white_tiger'
  | 'sirosoni'
  | 'cat'
  | 'red_beom'
  | 'blue_tiger';

export interface BeomSpecies {
  id: BeomSpeciesId;
  ko: string;
  en: string;
  zh: string;
  ja: string;
  /** 특별 범 — 투자 불가, 추첨으로만 */
  special: boolean;
  /** 민화 카드의 그림 결(BeomSigil 이 읽는다) */
  coat: 'stripes' | 'spots' | 'mixed' | 'dark' | 'white' | 'taft' | 'plain' | 'red' | 'blue';
  /** 한 줄 설명(도감 상세) — KR/EN */
  lore: { ko: string; en: string };
}

export const BEOM_SPECIES: readonly BeomSpecies[] = [
  {
    id: 'tiger',
    ko: '호랑이',
    en: 'Tiger',
    zh: '虎',
    ja: '虎',
    special: false,
    coat: 'stripes',
    lore: {
      ko: '민화의 산신. 이마의 세 줄과 뺨의 먹선이 위엄을 만든다.',
      en: 'The mountain spirit of minhwa — three forehead strokes and ink cheeks give the calm authority.'
    }
  },
  {
    id: 'leopard',
    ko: '표범',
    en: 'Leopard',
    zh: '豹',
    ja: '豹',
    special: false,
    coat: 'spots',
    lore: {
      ko: '점무늬가 촘촘한 범. 조용히 다가와 한 판에 다 걸어 버린다.',
      en: 'Dense spots and a quiet approach — stakes everything in a single hand.'
    }
  },
  {
    id: 'leopard_cross',
    ko: '호표',
    en: 'Leopard-Tiger',
    zh: '豹虎',
    ja: '豹虎',
    special: false,
    coat: 'mixed',
    lore: {
      ko: '호랑이와 표범 사이. 줄과 점이 섞여 어느 쪽으로도 읽힌다.',
      en: 'Between tiger and leopard — stripes and spots mixed, reads either way.'
    }
  },
  {
    id: 'black_panther',
    ko: '흑표',
    en: 'Black Panther',
    zh: '黑豹',
    ja: '黒豹',
    special: false,
    coat: 'dark',
    lore: {
      ko: '먹빛 털에 줄무늬가 희미하게 배어 있다. 밤의 테이블.',
      en: 'Ink-dark fur with faint stripes showing through — the night table.'
    }
  },
  {
    id: 'white_tiger',
    ko: '백호',
    en: 'White Tiger',
    zh: '白虎',
    ja: '白虎',
    special: false,
    coat: 'white',
    lore: {
      ko: '서쪽을 지키는 수호신. 흰 바탕에 가는 먹선만 남긴다.',
      en: 'Guardian of the west — white ground, thin ink lines only.'
    }
  },
  {
    id: 'sirosoni',
    ko: '시라소니',
    en: 'Lynx',
    zh: '猞猁',
    ja: 'オオヤマネコ',
    special: false,
    coat: 'taft',
    lore: {
      ko: '귀 끝의 술과 뾰족한 뺨. 눈이 마주치면 먼저 접는다.',
      en: 'Ear tufts and sharp cheeks — if your eyes meet, it folds first.'
    }
  },
  {
    id: 'cat',
    ko: '고양이',
    en: 'Cat',
    zh: '猫',
    ja: '猫',
    special: false,
    coat: 'plain',
    lore: {
      ko: '범의 작은 사촌. 판돈은 작아도 손은 가장 빠르다.',
      en: 'The tiger’s small cousin — smallest stack, fastest hands.'
    }
  },
  {
    id: 'red_beom',
    ko: '붉은 범',
    en: 'Red Beom',
    zh: '赤虎',
    ja: '赤虎',
    special: true,
    coat: 'red',
    lore: {
      ko: '이마의 붉은 획. 청소년 단계에 가장 먼저 닿은 소수에게만 열린다.',
      en: 'A red stroke on the brow — only for the few who reach the teen stage first.'
    }
  },
  {
    id: 'blue_tiger',
    ko: '청색 호랑이',
    en: 'Blue Tiger',
    zh: '青虎',
    ja: '青虎',
    special: true,
    coat: 'blue',
    lore: {
      ko: '동쪽의 푸른 기운. 어른 단계에 먼저 닿은 소수에게만 열린다.',
      en: 'The blue of the east — only for the few who reach the adult stage first.'
    }
  }
] as const;

/** 투자할 수 있는 종(일반 7종) — 특별 범은 여기 없다 */
export const INVESTABLE_SPECIES: readonly BeomSpeciesId[] = BEOM_SPECIES.filter(s => !s.special).map(
  s => s.id
);

export function speciesOf(id: string): BeomSpecies | null {
  return BEOM_SPECIES.find(s => s.id === id) ?? null;
}

export function isInvestable(id: string): boolean {
  return (INVESTABLE_SPECIES as readonly string[]).includes(id);
}

/* ── 특별 범(희소 조건 + 확률표) ───────────────────────────────── */

export type SpecialId = 'red_beom' | 'blue_tiger';

export interface SpecialRoll {
  /** 어느 단계에 도달했을 때 */
  at: 'teen' | 'adult';
  red: number;
  blue: number;
}

/** 화면의 확률표와 서버 추첨이 같은 숫자를 쓴다. */
export const SPECIAL_ROLLS: readonly SpecialRoll[] = [
  { at: 'teen', red: 0.1, blue: 0.05 },
  { at: 'adult', red: 0.06, blue: 0.12 }
] as const;

/** 시즌(분기) 정원 — 이 수를 넘으면 그 시즌에는 더 나오지 않는다. */
export const SPECIAL_QUOTA: Record<SpecialId, number> = {
  red_beom: 100,
  blue_tiger: 30
};

export function chanceOf(at: 'teen' | 'adult'): { red: number; blue: number; none: number } {
  const row = SPECIAL_ROLLS.find(r => r.at === at) ?? SPECIAL_ROLLS[0];
  return { red: row.red, blue: row.blue, none: Math.max(0, 1 - row.red - row.blue) };
}

export interface SpecialRollInput {
  at: 'teen' | 'adult';
  /** 0~1 균등 추첨값(서버가 만든다) */
  roll: number;
  ownedRed: boolean;
  ownedBlue: boolean;
  /** 이번 시즌 남은 정원 */
  redLeft: number;
  blueLeft: number;
}

/**
 * 특별 범 추첨(순수 함수) — 한 번의 추첨값으로 최대 한 종.
 *  · 붉은 범 칸 [0, red) → 붉은 범이 정원에 남아 있고 아직 없을 때만
 *  · 청색 호랑이 칸 [red, red+blue) → 청색이 정원에 남아 있고 아직 없을 때만
 *  · 그 밖은 꽝. 정원이 찬 칸은 꽝과 같다(확률을 다른 종에 몰아주지 않는다).
 */
export function rollSpecial(input: SpecialRollInput): SpecialId | null {
  const { red, blue } = chanceOf(input.at);
  const roll = Number.isFinite(input.roll) ? Math.min(Math.max(input.roll, 0), 0.999999) : 1;
  if (roll < red) {
    return !input.ownedRed && input.redLeft > 0 ? 'red_beom' : null;
  }
  if (roll < red + blue) {
    return !input.ownedBlue && input.blueLeft > 0 ? 'blue_tiger' : null;
  }
  return null;
}

/* ── 무료/유료 상한 ───────────────────────────────────────────── */

export function dailyCapFor(passActive: boolean): number {
  return passActive ? PASS_DAILY_SHARD_CAP : DAILY_SHARD_CAP;
}

/* ── 진행 상태(도감) ──────────────────────────────────────────── */

export interface SpecialOwned {
  stage: string;
  season?: string;
  at?: string;
}

export interface BeomProgress {
  /** 마지막 적립일 YYYY-MM-DD (KST) */
  day: string;
  /** 그날 받은 조각 */
  today: number;
  /** 누적 획득 */
  total: number;
  /** 종에 넣은 누적 */
  spent: number;
  /** 종별 성장 조각 */
  species: Record<string, number>;
  /** 특별 범 보유 */
  specials: Record<string, SpecialOwned>;
}

export const EMPTY_PROGRESS: BeomProgress = {
  day: '',
  today: 0,
  total: 0,
  spent: 0,
  species: {},
  specials: {}
};

/** 남은 조각(아직 종에 넣지 않은 것) */
export function leftShards(p: BeomProgress): number {
  return Math.max(0, Math.floor(Number(p.total) || 0) - Math.floor(Number(p.spent) || 0));
}

/** 종 하나의 조각 */
export function shardsOf(p: BeomProgress, species: string): number {
  const n = Math.floor(Number(p.species?.[species]) || 0);
  return n > 0 ? n : 0;
}

/** 조각 → 단계(0 아기 · 1 청소년 · 2 어른) */
export function stageIndexOf(shards: number): 0 | 1 | 2 {
  const n = Math.max(0, Math.floor(Number(shards) || 0));
  if (n >= BEOM_STAGES[2].at) return 2;
  if (n >= BEOM_STAGES[1].at) return 1;
  return 0;
}

export function stageIdOf(shards: number): BeomStage {
  return BEOM_STAGES[stageIndexOf(shards)].id;
}

/** 다음 단계까지 남은 조각(어른이면 0) */
export function toNextStage(shards: number): number {
  const i = stageIndexOf(shards);
  if (i >= 2) return 0;
  return Math.max(0, BEOM_STAGES[i + 1].at - Math.max(0, Math.floor(Number(shards) || 0)));
}

/** KST 기준 날짜 키 — 적립·상한의 경계는 한국 시간 자정이다 */
export function dayKeyKst(now: number = Date.now()): string {
  const d = new Date(now + 9 * 60 * 60 * 1000);
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${d.getUTCFullYear()}-${m}-${day}`;
}

/** KST 기준 시즌 키(분기) — 특별 범 정원이 리셋되는 단위 */
export function seasonKeyKst(now: number = Date.now()): string {
  const d = new Date(now + 9 * 60 * 60 * 1000);
  return `${d.getUTCFullYear()}-Q${Math.floor(d.getUTCMonth() / 3) + 1}`;
}

/** 서버·저장소에서 온 값을 안전하게 다듬는다(모르는 값은 0/빈 값) */
export function normalizeProgress(raw: unknown, cap: number = DAILY_SHARD_CAP): BeomProgress {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const speciesRaw = (o.species && typeof o.species === 'object' ? o.species : {}) as Record<string, unknown>;
  const species: Record<string, number> = {};
  for (const id of BEOM_SPECIES.map(s => s.id)) {
    const n = Math.floor(Number(speciesRaw[id]) || 0);
    if (n > 0) species[id] = n;
  }
  const specialsRaw = (o.specials && typeof o.specials === 'object' ? o.specials : {}) as Record<string, unknown>;
  const specials: Record<string, SpecialOwned> = {};
  for (const id of ['red_beom', 'blue_tiger'] as const) {
    const v = specialsRaw[id];
    if (!v || typeof v !== 'object') continue;
    const row = v as Record<string, unknown>;
    specials[id] = {
      stage: typeof row.stage === 'string' ? row.stage : 'teen',
      season: typeof row.season === 'string' ? row.season : undefined,
      at: typeof row.at === 'string' ? row.at : undefined
    };
  }
  const total = Math.max(0, Math.floor(Number(o.total) || 0));
  const spent = Math.max(0, Math.min(total, Math.floor(Number(o.spent) || 0)));
  const today = Math.max(0, Math.min(cap, Math.floor(Number(o.today) || 0)));
  return {
    day: typeof o.day === 'string' ? o.day : '',
    today,
    total,
    spent,
    species,
    specials
  };
}

export interface EarnResult {
  progress: BeomProgress;
  added: number;
  /** 상한에 걸려 못 받은 양 */
  missed: number;
  reset: boolean;
}

/**
 * 조각 적립(순수) — 같은 날이면 오늘 합계에 더하고, 날짜가 바뀌면 오늘을 0으로 되돌린다.
 * 하루 상한을 넘겨 받지 않는다(서버·로컬이 같은 함수를 쓴다).
 */
export function applyEarn(
  p: BeomProgress,
  amount: number,
  day: string,
  cap: number = DAILY_SHARD_CAP
): EarnResult {
  const want = Math.max(0, Math.floor(Number(amount) || 0));
  const sameDay = p.day === day;
  const today = sameDay ? p.today : 0;
  const room = Math.max(0, Math.floor(cap) - today);
  const added = Math.min(want, room);
  return {
    progress: {
      ...p,
      day,
      today: today + added,
      total: p.total + added
    },
    added,
    missed: want - added,
    reset: !sameDay
  };
}

export interface InvestResult {
  progress: BeomProgress;
  gained: number;
  /** 이번 투자로 새로 열린 단계(없으면 빈 배열) */
  opened: BeomStage[];
  /** 넣으려던 양 중 남은 조각이 모자라 못 넣은 양 */
  short: number;
}

/**
 * 조각을 종 하나에 넣는다(순수).
 *  · 있는 조각(left)보다 많이 넣을 수 없다. 0 이하·특별 범은 아무것도 하지 않는다.
 */
export function applyInvest(p: BeomProgress, species: string, amount: number): InvestResult {
  const want = Math.max(0, Math.floor(Number(amount) || 0));
  const left = leftShards(p);
  if (!isInvestable(species) || want <= 0 || left <= 0) {
    return { progress: p, gained: 0, opened: [], short: want };
  }
  const gained = Math.min(want, left);
  const before = shardsOf(p, species);
  const after = before + gained;
  const opened: BeomStage[] = [];
  const from = stageIndexOf(before);
  const to = stageIndexOf(after);
  for (let i = from + 1; i <= to; i += 1) opened.push(BEOM_STAGES[i].id);
  return {
    progress: {
      ...p,
      spent: p.spent + gained,
      species: { ...p.species, [species]: after }
    },
    gained,
    opened,
    short: want - gained
  };
}

/** 도감 전체 요약 — 화면 헤더(모은 종·연 단계) */
export function dexSummary(p: BeomProgress): { species: number; stages: number; specials: number } {
  let stages = 0;
  let speciesOpen = 0;
  for (const id of INVESTABLE_SPECIES) {
    const n = shardsOf(p, id);
    const i = stageIndexOf(n) + 1; // 아기(0조각도 아기) = 1
    stages += n > 0 ? i : 0;
    if (n > 0) speciesOpen += 1;
  }
  return { species: speciesOpen, stages, specials: Object.keys(p.specials).length };
}
