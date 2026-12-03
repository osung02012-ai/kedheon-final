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

/** 카드별 존댓말/반말 한 줄 팁 — 채널 주인·아티스트에게 실수 없이 쓰기. */
export const CARD_POLITENESS: Record<string, Bilingual> = {
  minhwa: {
    ko: '개념어라 높임이 없습니다. 동사를 존댓말로: “민화 좋아해요”.',
    en: 'A concept noun with no honorific form — make the verb polite: “민화 좋아해요”.'
  },
  horangi: {
    ko: '동물 이름은 그대로. “호랑이 같아요”는 칭찬, 이름만 던지면 무뚝뚝해요.',
    en: 'Animal names stay as-is; “호랑이 같아요” praises, a bare “호랑이” sounds blunt.'
  },
  kkachi: {
    ko: '“까치가 울었어요”처럼 서술은 존댓말로. 반말 “까치 울었어”는 친구에게만.',
    en: 'Describe it politely: “까치가 울었어요”; drop 요 only with close friends.'
  },
  bok: {
    ko: '“복 많이 받으세요”가 정답. 새해 인사는 항상 존댓말입니다.',
    en: '“복 많이 받으세요” is the safe form — New Year greetings are always polite.'
  },
  daebak: {
    ko: '감탄사라 반말처럼 들립니다. 아티스트·채널 주인에겐 “대박이에요!”.',
    en: 'A shout that reads casual — to an artist or channel owner write “대박이에요!”.'
  },
  meotjyeo: {
    ko: '이미 존댓말(요). 반말 “진짜 멋져”는 가까운 친구에게만.',
    en: 'Already polite (요); “진짜 멋져” without 요 is for close friends only.'
  },
  choego: {
    ko: '“최고야”는 반말. 처음 보는 사람에겐 “최고예요”.',
    en: '“최고야” is casual; use “최고예요” with strangers.'
  },
  gamsa: {
    ko: '가장 격식 있는 감사. 가까우면 “고마워요”, 아주 가까우면 “고마워”.',
    en: 'The most formal thanks; “고마워요” is warmer, “고마워” only for close friends.'
  },
  hangang: {
    ko: '지명이라 높임이 없습니다. “한강 좋아해요”처럼 동사만 존댓말로.',
    en: 'A place name with no honorific form — keep the verb polite: “한강 좋아해요”.'
  },
  yagyeong: {
    ko: '“야경이 예뻐요”가 안전. “예뻐”는 반말입니다.',
    en: '“야경이 예뻐요” is safe; “예뻐” on its own is casual.'
  },
  chimaek: {
    ko: '속어라 반말처럼 들립니다. “치맥 하러 가요?”처럼 권유형이 자연스러워요.',
    en: 'Slang that reads casual — invite instead: “치맥 하러 가요?”.'
  },
  seoul: {
    ko: '지명은 그대로. “서울에 가 봤어요?”처럼 동사를 존댓말로.',
    en: 'Place names stay as-is; keep the verb polite: “서울에 가 봤어요?”.'
  }
};

/** 카드의 예절 팁(없으면 기본 한 줄). */
export function cardPoliteness(id: string): Bilingual {
  return CARD_POLITENESS[id] ?? {
    ko: '처음 보는 사람에게는 문장 끝을 “~요”로 맺으세요.',
    en: 'With a stranger, end the line with the polite “~요”.'
  };
}

/* ── 4. 한·영 믹스 댓글 조합기 ──────────────────────────────────── */
export const MIX_PRESETS: { id: string; text: string }[] = [
  { id: 'stage', text: 'This stage was 대박! 진짜 멋져요 🙌' },
  { id: 'night', text: '한강 야경 + 치맥 = perfect night in 서울' },
  { id: 'thanks', text: '감사합니다! See you in Seoul ✈️' }
];

/* ── 5. 권역별 맞춤 키보드 팁 ─────────────────────────────────────
 * 중국어권·일본어권·아랍권에서 한글 자판을 처음 만질 때 걸리는 지점만 짚는다.
 * ------------------------------------------------------------------ */
export type RegionTip = {
  id: 'cn' | 'jp' | 'ar';
  label: Bilingual;
  icon: string;
  /** 한 줄 원리 */
  headline: Bilingual;
  lines: Bilingual[];
  /** 키 표기(번역 안 함) */
  key: string;
};

export const REGION_TIPS: RegionTip[] = [
  {
    id: 'cn',
    label: { ko: '중국어권 CN · TW', en: 'Chinese · CN / TW' },
    icon: '🇨🇳',
    headline: {
      ko: '병음은 “후보 고르기”, 한글은 “조각 조립”',
      en: 'Pinyin picks a candidate — Hangul snaps pieces together'
    },
    lines: [
      {
        ko: '병음은 로마자를 친 뒤 한자 후보를 고릅니다. 한글은 ㅎ → ㅏ → ㄴ을 누르면 그 자리에서 ‘한’ 한 글자로 합쳐져 후보 목록이 없습니다. 입력이 빨라 보이는 이유입니다.',
        en: 'With pinyin you type letters, then choose a character candidate. Hangul fuses ㅎ → ㅏ → ㄴ into 한 on the spot — no candidate list, which is why it feels faster.'
      },
      {
        ko: '중국 본토 안드로이드(소고우 搜狗 · 바이두 百度)는 입력기 설정 → 多语言/언어 → 한국어를 내려받아 추가합니다. 전환은 키보드의 中/한 또는 🌐.',
        en: 'On mainland Android (Sogou 搜狗, BaiDu 百度) open the IME settings → 多语言 / Languages → download Korean. Switch with 中/한 or 🌐.'
      }
    ],
    key: '中/한'
  },
  {
    id: 'jp',
    label: { ko: '일본어권 JP', en: 'Japanese · JP' },
    icon: '🇯🇵',
    headline: {
      ko: '12키 플릭에 익숙하면 26키 쿼티보다 천지인 10키가 빠릅니다',
      en: 'Used to 12-key flick? Ten-key Cheonjiin beats QWERTY'
    },
    lines: [
      {
        ko: '일본어 입력은 変換(변환) 키로 후보를 고르지만, 한글은 변환 키가 없습니다. 자음을 누르고 모음을 누르는 순간 글자가 확정됩니다 — 후보 선택 단계가 통째로 빠집니다.',
        en: 'Japanese input uses the 変換 key to pick candidates; Hangul has no convert key. The letter is fixed the moment you press consonant then vowel.'
      },
      {
        ko: '천지인은 ㅏㅓㅣ / ㅗㅜㅡ 여섯 모음만 배치해 한 손으로 조립합니다. Android는 설정 → 언어 및 입력 → 화상 키보드에서 천지인 계열을 추가하고, iOS는 서드파티 천지인 앱을 씁니다.',
        en: 'Cheonjiin lays out just six vowels (ㅏㅓㅣ / ㅗㅜㅡ) for one-thumb assembly — add a Cheonjiin keyboard in Android’s on-screen keyboard settings, or a Cheonjiin app on iOS.'
      }
    ],
    key: '10키 · 12키'
  },
  {
    id: 'ar',
    label: { ko: '아랍권 AR', en: 'Arabic · AR' },
    icon: '🇸🇦',
    headline: {
      ko: '아랍어(RTL) 옆에 한글(LTR)을 붙이면 커서와 ! ?가 반대로 튑니다',
      en: 'Arabic (RTL) beside Hangul (LTR) flips the cursor and ! ?'
    },
    lines: [
      {
        ko: '아랍어는 오른쪽→왼쪽, 한글·영어는 왼쪽→오른쪽입니다. 한 줄에 섞으면 문장부호(! ?)가 시각적으로 반대편에 붙고 커서가 엉뚱한 곳에 서기 쉽습니다.',
        en: 'Arabic runs right-to-left; Hangul and English run left-to-right. On one line the punctuation (! ?) lands visually at the wrong end and the cursor jumps.'
      },
      {
        ko: '해결 ① 아랍어 문장과 한글 문장을 줄로 나눈다 ② 이 조합기(05)에 한글을 먼저 넣고 [전체 복사]해 붙여넣는다 ③ 문장부호는 줄이 끝나는 쪽(시각적 왼쪽)에 한 번만.',
        en: 'Fix it: ① put Arabic and Korean on separate lines ② build the Korean part here in 05 and paste it ③ keep punctuation once, at the visual end of the line.'
      }
    ],
    key: 'RTL ↔ LTR'
  }
];

/* ── 6. 내 이름 한글 변환기 (오프라인 규칙 기반) ───────────────────
 * 1) 흔한 이름은 사전에서 바로(정확도 우선)
 * 2) 그 밖에는 로마자 → 자모 규칙 조합으로 근사 변환
 * ------------------------------------------------------------------ */
export const NAME_SAMPLES = ['Hans', 'Yuki', 'Emma', 'Omar', 'Wei', 'Sofia', 'Kenji', 'Mei'];

/** 흔한 서구·아시아 이름과 한국 성씨의 관용 표기. */
export const NAME_DICT: Record<string, string> = {
  hans: '한스', yuki: '유키', emma: '엠마', omar: '오마르', wei: '웨이',
  sofia: '소피아', sophia: '소피아', kenji: '겐지', mei: '메이',
  john: '존', michael: '마이클', david: '데이비드', sarah: '사라', jane: '제인',
  peter: '피터', paul: '폴', anna: '안나', maria: '마리아', lucas: '루카스',
  leo: '레오', nina: '니나', ali: '알리', aisha: '아이샤', ahmed: '아흐메드',
  fatima: '파티마', chen: '첸', wang: '왕', li: '리', zhang: '장', liu: '류',
  yamada: '야마다', tanaka: '다나카', sato: '사토', nguyen: '응우옌', minh: '민',
  ravi: '라비', priya: '프리야', diego: '디에고', chiara: '키아라', lena: '레나',
  kim: '김', park: '박', lee: '이', choi: '최', jung: '정', jeong: '정', kang: '강',
  cho: '조', yoon: '윤', jang: '장', lim: '임', im: '임', han: '한', oh: '오',
  seo: '서', shin: '신', kwon: '권', hwang: '황', ahn: '안', song: '송', yoo: '유',
  hong: '홍', moon: '문', baek: '백', nam: '남', sim: '심', noh: '노'
};

/** 모음 규칙 — 긴 것부터(2글자 → 1글자) */
const VOWEL_RULES: [string, string][] = [
  ['woo', 'ㅜ'], ['ee', 'ㅣ'], ['ea', 'ㅣ'], ['oo', 'ㅜ'], ['ou', 'ㅗ'], ['ow', 'ㅗ'], ['oa', 'ㅗ'],
  ['oe', 'ㅚ'], ['oi', 'ㅚ'], ['oy', 'ㅚ'], ['ai', 'ㅐ'], ['ay', 'ㅔ'], ['ey', 'ㅔ'],
  ['ei', 'ㅔ'], ['au', 'ㅗ'], ['aw', 'ㅗ'], ['ae', 'ㅐ'], ['ue', 'ㅠ'], ['ui', 'ㅟ'],
  ['ie', 'ㅣ'], ['uo', 'ㅝ'], ['ya', 'ㅑ'], ['yo', 'ㅛ'], ['yu', 'ㅠ'], ['ye', 'ㅖ'],
  ['wa', 'ㅘ'], ['we', 'ㅞ'], ['wi', 'ㅟ'], ['wo', 'ㅝ'], ['w', 'ㅜ'],
  ['a', 'ㅏ'], ['e', 'ㅔ'], ['i', 'ㅣ'], ['o', 'ㅗ'], ['u', 'ㅜ']
];

/** 자음 규칙 — 긴 것부터 */
const CONSONANT_RULES: [string, string][] = [
  ['sch', 'ㅅ'], ['tch', 'ㅊ'], ['ch', 'ㅊ'], ['sh', 'ㅅ'], ['th', 'ㅅ'], ['ph', 'ㅍ'],
  ['wh', 'ㅎ'], ['ck', 'ㄲ'], ['ng', 'ㅇ'], ['qu', 'ㅋ'], ['gh', 'ㄱ'], ['kn', 'ㄴ'],
  ['wr', 'ㄹ'], ['b', 'ㅂ'], ['c', 'ㅋ'], ['d', 'ㄷ'], ['f', 'ㅍ'], ['g', 'ㄱ'],
  ['h', 'ㅎ'], ['j', 'ㅈ'], ['k', 'ㅋ'], ['l', 'ㄹ'], ['m', 'ㅁ'], ['n', 'ㄴ'],
  ['p', 'ㅍ'], ['q', 'ㅋ'], ['r', 'ㄹ'], ['s', 'ㅅ'], ['t', 'ㅌ'], ['v', 'ㅂ'],
  ['x', 'ㅅ'], ['z', 'ㅈ']
];

/** 초성 자모를 받침으로 쓸 수 있는 형태로(ㄸ·ㅃ·ㅉ → ㄷ·ㅂ·ㅈ). */
const CODA_OF: Record<string, string> = {
  'ㄸ': 'ㄷ', 'ㅃ': 'ㅂ', 'ㅉ': 'ㅈ', 'ㅋ': 'ㄱ', 'ㅍ': 'ㅂ'
};

/** 받침 두 개(ㄹ+ㅋ 등)를 피하려고 한 글자 받침만 쓴다. */
function codaOf(jamo: string): string {
  const j = CODA_OF[jamo] ?? jamo;
  return 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ'.includes(j) ? j : '';
}

/** ㅗ+ㅏ=ㅘ처럼 두 모음을 한 모음으로 접을 수 있으면 접는다. */
function mergeVowel(a: string, b: string): string {
  const table: Record<string, string> = {
    'ㅗㅏ': 'ㅘ', 'ㅗㅐ': 'ㅙ', 'ㅗㅣ': 'ㅚ',
    'ㅜㅓ': 'ㅝ', 'ㅜㅔ': 'ㅞ', 'ㅜㅣ': 'ㅟ',
    'ㅡㅣ': 'ㅢ'
  };
  return table[`${a}${b}`] ?? '';
}

type Piece = { kind: 'c' | 'v'; j: string };

/** 로마자 문자열을 자모 조각 열로 토큰화한다. */
function tokenize(s: string): Piece[] {
  const out: Piece[] = [];
  let i = 0;
  const all: { g: string; kind: 'c' | 'v'; j: string }[] = [
    ...VOWEL_RULES.map(([g, j]) => ({ g, kind: 'v' as const, j })),
    ...CONSONANT_RULES.map(([g, j]) => ({ g, kind: 'c' as const, j }))
  ].sort((a, b) => b.g.length - a.g.length);

  while (i < s.length) {
    // c 뒤에 e·i·y가 오면 ㅅ (Celine → 셀린)
    if (s[i] === 'c' && /[eiy]/.test(s[i + 1] ?? '')) {
      out.push({ kind: 'c', j: 'ㅅ' });
      i += 1;
      continue;
    }
    const hit = all.find(r => s.startsWith(r.g, i));
    if (!hit) {
      i += 1;
      continue;
    }
    out.push({ kind: hit.kind, j: hit.j });
    i += hit.g.length;
  }
  return out;
}

/** 한 단어(공백·하이픈 없이)를 한글로 근사 변환. */
function translitWord(raw: string): string {
  const s = raw.toLowerCase().replace(/[^a-z]/g, '');
  if (!s) return '';
  if (NAME_DICT[s]) return NAME_DICT[s];

  const pieces = tokenize(s);
  // 단어 끝의 묵음 h는 버린다(Borah → 보라).
  while (pieces.length > 1 && s.endsWith('h') && pieces[pieces.length - 1].j === 'ㅎ') pieces.pop();
  // 단어 끝의 겹자음은 한 번만 친다(Bill → 빌).
  if (/([bcdfgklmnprstz])\1$/.test(s) && pieces.length > 1) pieces.pop();

  type Block = { cho: string; jung: string; jong: string };
  const blocks: Block[] = [];
  let cur: Partial<Block> = {};

  const flush = () => {
    if (!cur.jung && !cur.cho) return;
    blocks.push({
      cho: cur.cho ?? 'ㅇ',
      jung: cur.jung ?? 'ㅡ',
      jong: cur.jong ?? ''
    });
    cur = {};
  };

  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i];
    if (p.kind === 'v') {
      if (!cur.jung) {
        cur.jung = p.j;
      } else if (!cur.jong) {
        const merged = mergeVowel(cur.jung, p.j);
        if (merged) {
          cur.jung = merged;
        } else {
          flush();
          cur.jung = p.j;
        }
      } else {
        flush();
        cur.jung = p.j;
      }
    } else if (!cur.cho && !cur.jung) {
      cur.cho = p.j;
    } else if (cur.jung && !cur.jong) {
      const next = pieces[i + 1];
      if (next && next.kind === 'v') {
        // 다음이 모음이면 이 자음은 다음 글자의 첫소리
        flush();
        cur.cho = p.j;
      } else {
        cur.jong = codaOf(p.j);
      }
    } else {
      flush();
      cur.cho = p.j;
    }
  }
  flush();

  // 단어 끝 r → 르 (Omar → 오마르, Karl → 카를)
  const last = blocks[blocks.length - 1];
  if (last && last.jong === 'ㄹ' && s.endsWith('r')) {
    last.jong = '';
    blocks.push({ cho: 'ㄹ', jung: 'ㅡ', jong: '' });
  }
  // 단어 끝 s → 스 (Lukas → 루카스)
  if (last && last.jong === 'ㅅ' && s.endsWith('s')) {
    last.jong = '';
    blocks.push({ cho: 'ㅅ', jung: 'ㅡ', jong: '' });
  }
  // 단어 끝 f/ph → 프 (Yusuf → 유수프)
  if (last && last.jong === 'ㅂ' && (s.endsWith('f') || s.endsWith('ph'))) {
    last.jong = '';
    blocks.push({ cho: 'ㅍ', jung: 'ㅡ', jong: '' });
  }

  return blocks
    .map(b => {
      const cho = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'.indexOf(b.cho);
      const jung = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'.indexOf(b.jung);
      const jong = b.jong ? ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'.indexOf(b.jong) : 0;
      if (cho < 0 || jung < 0 || jong < 0) return '';
      return String.fromCharCode(0xac00 + (cho * 21 + jung) * 28 + jong);
    })
    .join('');
}

/** 로마자 이름 → 한글 음차. 공백·하이픈은 그대로 둔다. */
export function romanToHangul(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  const whole = NAME_DICT[trimmed.toLowerCase()];
  if (whole) return whole;
  return trimmed
    .split(/[\s\-_.]+/)
    .filter(Boolean)
    .map(translitWord)
    .join(' ');
}
