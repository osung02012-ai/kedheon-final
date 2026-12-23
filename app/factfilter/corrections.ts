/**
 * FactFilter 정정 기록 — 게시 뒤 실제로 본문·문구를 고친 것만 적는다 (2026-12-23 P0-E)
 *
 *  · 공개 저장소 osung02012-ai/kedheon-final 의 git log 와 diff 를 직접 대조해 확인한 항목만 싣는다.
 *    추측·계획·없는 정정은 넣지 않는다.
 *  · 새 정정이 생기면 해당 카드(CheckBlock.corrections)에도 같은 날짜·내용을 넣어 카드 상단에 뜨게 한다.
 */
export interface CorrectionEntry {
  date: string;
  kind: 'correction' | 'addition' | 'update';
  /** 근거 커밋 해시 (짧은 해시) */
  commit: string;
  scope: { ko: string; en: string };
  beforeKo?: string;
  afterKo?: string;
  beforeEn?: string;
  afterEn?: string;
  ko: string;
  en: string;
}

export const CORRECTION_KIND_LABEL: Record<CorrectionEntry['kind'], { ko: string; en: string }> = {
  correction: { ko: '정정', en: 'Correction' },
  addition: { ko: '보강', en: 'Addition' },
  update: { ko: '갱신', en: 'Update' }
};

/** 최신이 위. 아래 세 건은 git log·diff 로 확인한 실제 이력이다. */
export const CORRECTION_LOG: CorrectionEntry[] = [
  {
    date: '2026.12.12',
    kind: 'update',
    commit: '136f2de',
    scope: { ko: 'FactFilter 카드 공개 범위·소개문', en: 'FactFilter card visibility and intro text' },
    ko: '판정 결과·판정 이유 요약·1차 출처·검증일을 로그인 없이도 볼 수 있게 공개 범위를 넓혔고(전에는 출처도 Pi 로그인 뒤에 있었습니다), 소개문을 실제 저장 구조(Supabase 서버 원장, SHA-256 지문)에 맞게 고쳤습니다.',
    en: 'Verdict, verdict summary, primary sources and the check date were opened to visitors without signing in (sources had been behind Pi sign-in), and the intro text was corrected to match the real storage — a Supabase server ledger and SHA-256 fingerprints.'
  },
  {
    date: '2026.12.04',
    kind: 'addition',
    commit: '5acc044',
    scope: { ko: 'quantum-pqc-2026 — AI·양자 암호 카드', en: 'quantum-pqc-2026 — AI and quantum encryption card' },
    ko: '게시 2분 뒤 같은 날, 팩트 1건과 출처 1건을 보강했습니다 — 파이 지갑 24단어 니모닉의 256비트 엔트로피와 그로버 알고리즘(2^128) 설명, BIP-39 규격 링크. 기존 문장은 바꾸지 않았습니다.',
    en: 'Two minutes after publication on the same day, one fact and one source were added — the 256-bit entropy of a Pi wallet’s 24-word phrase, Grover’s algorithm at 2^128, and the BIP-39 specification link. No existing sentence was changed.'
  },
  {
    date: '2026.11.30',
    kind: 'correction',
    commit: '5351ccf',
    scope: { ko: '제보 안내 문구', en: 'Report guidance wording' },
    beforeKo: '“…제보를 받는 즉시 이 원장 최상단에 등재됩니다.”',
    afterKo: '“…제보를 받는 즉시 이 원장에 접수됩니다. 검증 전에는 ‘검증 대기’ 상태로 표시됩니다.”',
    beforeEn: '“Reviewed by KYC citizens, then posted to the top of that country’s ledger.”',
    afterEn: '“Reports are stored on that country’s ledger and shown as ‘pending review’ until KYC citizens verify them.”',
    ko: '검증 전 제보를 ‘원장 최상단 등재’로 적던 표현을 접수·검증 대기 상태로 바로잡았습니다. 아직 하지 않은 검증을 암시하지 않기 위해서입니다.',
    en: 'Wording that described an unverified report as “posted to the top of the ledger” was corrected to “filed to the ledger, shown as pending review”, so the page does not imply a verification that has not happened.'
  }
];
