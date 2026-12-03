/* ------------------------------------------------------------------
 * Hangang — 한글 자판 · K-팬 도우미 데이터
 *  - 레고처럼 합쳐지는 한글(자모 → 글자) 체험용 단어
 *  - OS별 한글 자판 추가 3단계 · 한/영 순간 전환 키
 *  - K-컬처 문구 카드(민화·전통 / K-팬 응원 / 서울·한강)
 *  - 한·영 믹스 댓글 조합기용 칩
 *  - 문구는 KR이면 한국어, 그 외 언어는 영어 UI(ko/en 두 벌)로 둔다.
 * ------------------------------------------------------------------ */

import type { Lang } from './i18n';

/** 같은 문구를 한국어·영어 두 벌로. */
export type Bilingual = { ko: string; en: string };

/** 방문 언어가 한국어인지 (그 외는 영어 UI). */
export function isKo(lang: Lang): boolean {
  return lang === 'KR';
}

/** 두 벌 문구에서 화면 언어에 맞는 한 줄을 고른다. */
export function pick(v: Bilingual, lang: Lang): string {
  return isKo(lang) ? v.ko : v.en;
}

/* ── 1. 자모 → 한 글자 조합 ───────────────────────────────────────
 * 유니코드 한글 음절 = 0xAC00 + (초성×21 + 중성)×28 + 종성
 * 초성 19 · 중성 21 · 종성 28(빈 받침 포함) 순서는 KS X 1001 배열 그대로다.
 * ------------------------------------------------------------------ */
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const JONG = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';

/** 자모 세 조각(초성·중성·[종성])을 실제 한 글자로 합친다. */
export function composeSyllable(parts: string[]): string {
  const [cho = '', jung = '', jong = ''] = parts;
  const ci = CHO.indexOf(cho);
  const ji = JUNG.indexOf(jung);
  const ni = jong ? JONG.indexOf(jong) : 0;
  if (ci < 0 || ji < 0 || ni < 0) return parts.join('');
  return String.fromCharCode(0xac00 + (ci * 21 + ji) * 28 + ni);
}

export type HangulSyllable = {
  /** 초성 · 중성 · 받침 순서의 자모 조각 */
  jamo: string[];
  /** 이 글자만의 로마자 발음 */
  roman: string;
};

export type HangulWord = {
  id: string;
  /** 단어 표기 (한글) */
  label: string;
  syllables: HangulSyllable[];
  roman: string;
  meaning: Bilingual;
  /** 조합 원리 한 줄 해설 */
  note: Bilingual;
};

export const HANGUL_WORDS: HangulWord[] = [
  {
    id: 'han',
    label: '한',
    syllables: [{ jamo: ['ㅎ', 'ㅏ', 'ㄴ'], roman: 'han' }],
    roman: 'han',
    meaning: {
      ko: '하나 · 큰 · 한(韓) — 한강·한글의 ‘한’',
      en: 'one · great · the “Han” of Hangang and Hangul'
    },
    note: {
      ko: 'ㅎ과 ㅏ가 먼저 붙어 ‘하’, 받침 ㄴ이 아래를 닫아 ‘한’. 자음·모음·받침 세 조각이 한 네모에 들어갑니다.',
      en: 'ㅎ and ㅏ join first into 하, then the final ㄴ closes the square into 한 — three pieces nesting in one block.'
    }
  },
  {
    id: 'minhwa',
    label: '민화',
    syllables: [
      { jamo: ['ㅁ', 'ㅣ', 'ㄴ'], roman: 'min' },
      { jamo: ['ㅎ', 'ㅘ'], roman: 'hwa' }
    ],
    roman: 'minhwa',
    meaning: {
      ko: '민화(民畫) — 조선 백성이 그린 그림',
      en: 'minhwa — folk painting painted by ordinary people'
    },
    note: {
      ko: 'ㅁ+ㅣ+ㄴ = 민, ㅎ+ㅘ = 화. 블록 두 개가 나란히 서면 한 단어가 됩니다.',
      en: 'ㅁ+ㅣ+ㄴ makes 민 and ㅎ+ㅘ makes 화 — two blocks side by side become one word.'
    }
  },
  {
    id: 'horangi',
    label: '호랑이',
    syllables: [
      { jamo: ['ㅎ', 'ㅗ'], roman: 'ho' },
      { jamo: ['ㄹ', 'ㅏ', 'ㅇ'], roman: 'rang' },
      { jamo: ['ㅇ', 'ㅣ'], roman: 'i' }
    ],
    roman: 'horangi',
    meaning: {
      ko: '호랑이 — 민화의 익살스러운 수호신',
      en: 'horangi — the playful tiger guardian of minhwa'
    },
    note: {
      ko: 'ㅇ은 첫소리·받침 자리를 채우는 조용한 글자예요. 랑의 받침 ㅇ, 이의 첫소리 ㅇ이 그 예입니다.',
      en: 'ㅇ is the silent holder of a spot — the final in 랑 and the initial in 이 are both ㅇ.'
    }
  },
  {
    id: 'beom',
    label: '범',
    syllables: [{ jamo: ['ㅂ', 'ㅓ', 'ㅁ'], roman: 'beom' }],
    roman: 'beom',
    meaning: {
      ko: '범 — 호랑이의 또 다른 이름 (이 앱의 이름이기도 하죠)',
      en: 'beom — another name for a tiger (and the name of this app)'
    },
    note: {
      ko: '받침 ㅁ이 ㅂㅓ를 닫아 ‘범’. 민화 속 범과 같은 글자입니다.',
      en: 'The final ㅁ closes ㅂㅓ into 범 — the same tiger you meet in minhwa.'
    }
  },
  {
    id: 'kkachi',
    label: '까치',
    syllables: [
      { jamo: ['ㄲ', 'ㅏ'], roman: 'kka' },
      { jamo: ['ㅊ', 'ㅣ'], roman: 'chi' }
    ],
    roman: 'kkachi',
    meaning: {
      ko: '까치 — 좋은 소식을 물고 오는 새',
      en: 'kkachi — the magpie that carries good news'
    },
    note: {
      ko: 'ㄲ처럼 두 자음이 겹친 쌍자음은 두 조각이 아니라 한 조각으로 칩니다.',
      en: 'A doubled consonant like ㄲ counts as a single piece, not two.'
    }
  },
  {
    id: 'seoul',
    label: '서울',
    syllables: [
      { jamo: ['ㅅ', 'ㅓ'], roman: 'seo' },
      { jamo: ['ㅇ', 'ㅜ', 'ㄹ'], roman: 'ul' }
    ],
    roman: 'seoul',
    meaning: {
      ko: '서울 — 600년 수도',
      en: 'Seoul — the capital for 600 years'
    },
    note: {
      ko: '서 + 울. 로마자로는 seo-ul, 쓰인 그대로 읽습니다.',
      en: '서 + 울, read seo-ul — exactly as written.'
    }
  },
  {
    id: 'daebak',
    label: '대박',
    syllables: [
      { jamo: ['ㄷ', 'ㅐ'], roman: 'dae' },
      { jamo: ['ㅂ', 'ㅏ', 'ㄱ'], roman: 'bak' }
    ],
    roman: 'daebak',
    meaning: {
      ko: '대박 — “완전 좋아!”를 한 마디로',
      en: 'daebak — “that is amazing!” in one word'
    },
    note: {
      ko: 'ㅐ는 ㅏ+ㅣ가 합쳐진 모음. 대 + 박, 두 박자로 읽어요.',
      en: 'ㅐ is a merged vowel (ㅏ+ㅣ). 대 + 박 — two beats.'
    }
  }
];

/** 단어의 조각을 중복 없이 등장 순서대로 모은다(자모 버튼 줄). */
export function jamoPieces(word: HangulWord): string[] {
  const out: string[] = [];
  for (const s of word.syllables) {
    for (const j of s.jamo) if (!out.includes(j)) out.push(j);
  }
  return out;
}

/* ── 2. OS별 한글 자판 추가 · 전환 키 ────────────────────────────── */
export type OsId = 'iphone' | 'android' | 'windows' | 'mac';

export type OsGuide = {
  id: OsId;
  label: string;
  icon: string;
  /** 3단계 설정 경로 */
  steps: Bilingual[];
  /** 한/영 순간 전환 */
  toggle: Bilingual;
  /** 키 표기(번역하지 않음) */
  key: string;
  tip: Bilingual;
};

export const OS_GUIDES: OsGuide[] = [
  {
    id: 'iphone',
    label: 'iPhone',
    icon: '📱',
    steps: [
      { ko: '설정 → 일반 → 키보드', en: 'Settings → General → Keyboard' },
      { ko: '키보드 → 새로운 키보드 추가 → 한국어 → 2벌식', en: 'Keyboards → Add New Keyboard → Korean → 2-Bul' },
      { ko: '대화창에서 🌐 지구본 키를 눌러 English ↔ 한국어', en: 'In any chat, tap the 🌐 globe key to flip English ↔ Korean' }
    ],
    toggle: {
      ko: '🌐 지구본 키를 한 번 누르면 전환, 길게 누르면 키보드 목록이 열립니다. 스페이스바를 길게 눌러도 바뀝니다.',
      en: 'Tap 🌐 once to switch, hold it for the keyboard list. Holding the space bar works too.'
    },
    key: '🌐',
    tip: {
      ko: '지구본 키가 안 보인다면 키보드가 한 개뿐이에요. 한국어를 추가하면 그 자리에 나타납니다.',
      en: 'No globe key? You have only one keyboard — add Korean and it appears there.'
    }
  },
  {
    id: 'android',
    label: 'Android',
    icon: '🤖',
    steps: [
      { ko: '설정 → 시스템 → 언어 및 입력 → 화상 키보드 → Gboard', en: 'Settings → System → Languages & input → On-screen keyboard → Gboard' },
      { ko: 'Gboard → 언어 → 키보드 추가 → 한국어(2벌식)', en: 'Gboard → Languages → Add keyboard → Korean (2-Bul)' },
      { ko: '스페이스바의 🌐 아이콘을 길게 눌러 전환', en: 'Hold the 🌐 icon on the space bar to switch' }
    ],
    toggle: {
      ko: '스페이스바의 🌐를 길게 누르거나, 스페이스바를 좌우로 밀면 언어가 바뀝니다.',
      en: 'Hold 🌐 on the space bar, or swipe the space bar sideways, to change language.'
    },
    key: '🌐',
    tip: {
      ko: '삼성 키보드는 설정 → 일반 → 언어 및 키보드 → 화면 키보드에서 같은 순서로 추가합니다.',
      en: 'Samsung Keyboard: Settings → General → Language and input → On-screen keyboard, same order.'
    }
  },
  {
    id: 'windows',
    label: 'Windows',
    icon: '🪟',
    steps: [
      { ko: '설정 → 시간 및 언어 → 언어 및 지역 → 언어 추가 → 한국어', en: 'Settings → Time & language → Language & region → Add a language → Korean' },
      { ko: '한국어 ‘⋯’ → 언어 옵션 → 키보드 추가(Microsoft 입력기)', en: 'Korean “…” → Language options → Add a keyboard → Microsoft IME' },
      { ko: 'Win + Space (또는 오른쪽 Alt)로 한/영 전환', en: 'Win + Space (or Right Alt) toggles Korean / English' }
    ],
    toggle: {
      ko: 'Win + Space를 누르면 입력기가 바뀌고, 오른쪽 Alt는 한/영 키입니다.',
      en: 'Win + Space cycles input methods; Right Alt is the Han/Eng key.'
    },
    key: 'Win + Space',
    tip: {
      ko: '입력기 이름이 ‘Microsoft 입력기’로 보이면 정상입니다. 한자 변환은 오른쪽 Ctrl.',
      en: 'Seeing “Microsoft IME” means it worked. Right Ctrl converts to Hanja.'
    }
  },
  {
    id: 'mac',
    label: 'Mac',
    icon: '🖥️',
    steps: [
      { ko: '시스템 설정 → 키보드 → 입력 소스 → 편집(…)', en: 'System Settings → Keyboard → Input Sources → Edit (…)' },
      { ko: '+ → 한국어 → 2벌식 추가', en: '+ → Korean → 2-Set Korean' },
      { ko: 'Ctrl + Space로 전환 (메뉴 막대의 한/A 표시 확인)', en: 'Ctrl + Space to switch (check 한/A in the menu bar)' }
    ],
    toggle: {
      ko: 'Ctrl + Space가 기본 전환 키입니다. Caps Lock을 한/영 전환으로 바꿔 쓰는 사람도 많습니다.',
      en: 'Ctrl + Space is the default. Many people remap Caps Lock to switch Korean/English.'
    },
    key: 'Ctrl + Space',
    tip: {
      ko: '앱마다 입력 소스를 따로 기억할 수 있어요. 전환이 안 되면 메뉴 막대의 한/A를 확인하세요.',
      en: 'Each app can remember its own input source — if switching seems stuck, check 한/A in the menu bar.'
    }
  }
];

/* ── 3. K-컬처 문구 · 문화 해설 카드 ────────────────────────────── */
export type CultureCat = 'minhwa' | 'fan' | 'seoul';

export const CULTURE_CATS: { id: CultureCat; label: Bilingual; icon: string }[] = [
  { id: 'minhwa', label: { ko: '민화 · 전통', en: 'Minhwa · tradition' }, icon: '🐯' },
  { id: 'fan', label: { ko: 'K-팬 응원', en: 'K-fan cheers' }, icon: '💜' },
  { id: 'seoul', label: { ko: '서울 · 한강', en: 'Seoul · Hangang' }, icon: '🌉' }
];

export type CultureCard = {
  id: string;
  cat: CultureCat;
  /** 넣을 한글 문구 */
  ko: string;
  /** 로마자 발음 */
  roman: string;
  /** 문화적 뉘앙스 한 줄 */
  nuance: Bilingual;
};

export const CULTURE_CARDS: CultureCard[] = [
  {
    id: 'minhwa',
    cat: 'minhwa',
    ko: '민화',
    roman: 'minhwa',
    nuance: {
      ko: '조선 백성이 그린 그림. 사실보다 소망을 담아요.',
      en: 'Folk painting by ordinary Joseon people — wishes over realism.'
    }
  },
  {
    id: 'horangi',
    cat: 'minhwa',
    ko: '호랑이',
    roman: 'horangi',
    nuance: {
      ko: '민화 속 호랑이는 무섭지 않은 익살스러운 수호신이에요.',
      en: 'In minhwa the tiger is a funny, loyal guardian — never the villain.'
    }
  },
  {
    id: 'kkachi',
    cat: 'minhwa',
    ko: '까치',
    roman: 'kkachi',
    nuance: {
      ko: '까치가 울면 좋은 소식이 온다고 해요. 호랑이와 늘 짝을 이뤄요.',
      en: 'A magpie’s call means good news — it always pairs with the tiger.'
    }
  },
  {
    id: 'bok',
    cat: 'minhwa',
    ko: '복',
    roman: 'bok',
    nuance: {
      ko: '복(福). 새해 인사에 가장 많이 쓰는 한 글자예요.',
      en: 'bok (福) — the one character written most often for the new year.'
    }
  },
  {
    id: 'daebak',
    cat: 'fan',
    ko: '대박',
    roman: 'daebak',
    nuance: {
      ko: '놀라움과 감탄을 한 번에 담은 감탄사. 무대 직후에 딱이에요.',
      en: 'Surprise plus awe in one word — perfect right after a stage.'
    }
  },
  {
    id: 'meotjyeo',
    cat: 'fan',
    ko: '진짜 멋져요',
    roman: 'jinjja meotjyeo',
    nuance: {
      ko: '“정말 멋있다”는 가장 자연스러운 칭찬이에요.',
      en: '“Truly cool” — the most natural compliment a fan can leave.'
    }
  },
  {
    id: 'choego',
    cat: 'fan',
    ko: '최고예요',
    roman: 'choegoyeyo',
    nuance: {
      ko: '‘최고’는 최상이라는 뜻. 짧고 힘이 세요.',
      en: '“Choego” means the very best — short and strong.'
    }
  },
  {
    id: 'gamsa',
    cat: 'fan',
    ko: '감사합니다',
    roman: 'gamsahamnida',
    nuance: {
      ko: '가장 안전한 감사 인사. 격식 있는 자리에서도 OK.',
      en: 'The safest thank-you — formal enough for any setting.'
    }
  },
  {
    id: 'hangang',
    cat: 'seoul',
    ko: '한강',
    roman: 'hangang',
    nuance: {
      ko: '서울을 가로지르는 강. 밤에는 다리 불빛이 물에 번져요.',
      en: 'The river through Seoul — at night the bridge lights spill on the water.'
    }
  },
  {
    id: 'yagyeong',
    cat: 'seoul',
    ko: '야경',
    roman: 'yagyeong',
    nuance: {
      ko: '밤 풍경. 한강 야경은 서울 여행의 기본 코스예요.',
      en: 'Night view — the Hangang skyline is a must on any Seoul trip.'
    }
  },
  {
    id: 'chimaek',
    cat: 'seoul',
    ko: '치맥',
    roman: 'chimaek',
    nuance: {
      ko: '치킨+맥주. 한강 돗자리 문화의 상징이에요.',
      en: 'Chicken + beer — the symbol of a Hangang picnic mat.'
    }
  },
  {
    id: 'seoul',
    cat: 'seoul',
    ko: '서울',
    roman: 'seoul',
    nuance: {
      ko: '600년 수도. 로마자도 ‘서울’ 그대로 읽어요.',
      en: 'A 600-year capital — the romanized “Seoul” is read as it is.'
    }
  }
];

/* ── 4. 한·영 믹스 댓글 조합기 ──────────────────────────────────── */
export const MIX_PRESETS: { id: string; text: string }[] = [
  { id: 'stage', text: 'This stage was 대박! 진짜 멋져요 🙌' },
  { id: 'night', text: '한강 야경 + 치맥 = perfect night in 서울' },
  { id: 'thanks', text: '감사합니다! See you in Seoul ✈️' }
];
