/* ------------------------------------------------------------------
 * Hangang — 한글 자판 · K-팬 도우미 데이터
 *  - 레고처럼 합쳐지는 한글(자모 → 글자) 체험용 단어 22개
 *  - 자유 조합용 초성·중성·종성 목록과 자모 로마자
 *  - OS별 한글 자판 추가 3단계 · 한/영 순간 전환 키
 *  - K-컬처 문구 카드 6개 카테고리(카페·여행·드라마·K팝·민화·Pi)
 *  - 이름·한자·숫자 아이디 → 영어 닉네임 3안 + K-이름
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

/** 자유 조합(Free Builder)이 쓰는 초성 19자 · 중성 21자 · 종성 27자(+없음). */
export const CHO_LIST = CHO.split('');
export const JUNG_LIST = JUNG.split('');
export const JONG_LIST = JONG.slice(1).split('');

/** 자모 → 로마자(국어의 로마자 표기법 근사). */
const CHO_ROMAN = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
const JUNG_ROMAN = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'];
const JONG_ROMAN = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'p', 'l', 'l', 'l', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't'];

/** 초성·중성·종성 세 조각의 로마자 발음(근사). */
export function romanizeSyllable(cho: string, jung: string, jong = ''): string {
  const ci = CHO_LIST.indexOf(cho);
  const ji = JUNG_LIST.indexOf(jung);
  const ni = jong ? JONG_LIST.indexOf(jong) + 1 : 0;
  if (ci < 0 || ji < 0 || ni < 0) return '';
  return `${CHO_ROMAN[ci]}${JUNG_ROMAN[ji]}${JONG_ROMAN[ni]}`;
}

/** 완성된 한글 문장 → 로마자(글자 단위 근사). */
export function hangulToRoman(text: string): string {
  const out: string[] = [];
  for (const ch of text) {
    const code = ch.charCodeAt(0) - 0xac00;
    if (code >= 0 && code < 11172) {
      const ci = Math.floor(code / 588);
      const ji = Math.floor((code % 588) / 28);
      const ni = code % 28;
      out.push(`${CHO_ROMAN[ci]}${JUNG_ROMAN[ji]}${JONG_ROMAN[ni]}`);
    } else if (ch === ' ') {
      out.push(' ');
    }
  }
  return out.join('').trim();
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
  },
  {
    id: 'annyeong',
    label: '안녕',
    syllables: [
      { jamo: ['ㅇ', 'ㅏ', 'ㄴ'], roman: 'an' },
      { jamo: ['ㄴ', 'ㅕ', 'ㅇ'], roman: 'nyeong' }
    ],
    roman: 'annyeong',
    meaning: {
      ko: '안녕 — 만날 때도 헤어질 때도 쓰는 인사',
      en: 'annyeong — hello and goodbye in one word'
    },
    note: {
      ko: '같은 ㅇ이 앞에서는 묵음, 뒤에서는 받침 [ng] 소리예요. 한 글자가 자리에 따라 다르게 들립니다.',
      en: 'The same ㅇ is silent first and [ng] as a final — one letter, two jobs.'
    }
  },
  {
    id: 'gomawo',
    label: '고마워',
    syllables: [
      { jamo: ['ㄱ', 'ㅗ'], roman: 'go' },
      { jamo: ['ㅁ', 'ㅏ'], roman: 'ma' },
      { jamo: ['ㅇ', 'ㅝ'], roman: 'wo' }
    ],
    roman: 'gomawo',
    meaning: {
      ko: '고마워 — 친구에게 하는 “thanks”',
      en: 'gomawo — “thanks”, said to friends'
    },
    note: {
      ko: 'ㅜ+ㅓ가 ㅝ로 접힌 글자가 워. ㅇ은 조용한 첫소리입니다.',
      en: 'ㅜ+ㅓ folds into ㅝ (워) — and ㅇ quietly holds the first slot.'
    }
  },
  {
    id: 'sarang',
    label: '사랑',
    syllables: [
      { jamo: ['ㅅ', 'ㅏ'], roman: 'sa' },
      { jamo: ['ㄹ', 'ㅏ', 'ㅇ'], roman: 'rang' }
    ],
    roman: 'sarang',
    meaning: {
      ko: '사랑 — love',
      en: 'sarang — love'
    },
    note: {
      ko: '랑의 받침 ㅇ은 [ng]. 사 + 랑, 두 블록이 나란히 서면 한 단어가 됩니다.',
      en: 'The final ㅇ in 랑 is [ng]; two blocks side by side make one word.'
    }
  },
  {
    id: 'keopi',
    label: '커피',
    syllables: [
      { jamo: ['ㅋ', 'ㅓ'], roman: 'keo' },
      { jamo: ['ㅍ', 'ㅣ'], roman: 'pi' }
    ],
    roman: 'keopi',
    meaning: {
      ko: '커피 — coffee (영어 coffee를 소리대로 적은 말)',
      en: 'keopi — coffee, written the way it sounds'
    },
    note: {
      ko: '외래어는 소리대로 적어요. ㅋ·ㅍ 같은 거센소리가 영어의 k·p를 대신합니다.',
      en: 'Loanwords are spelled by sound — ㅋ and ㅍ stand in for k and p.'
    }
  },
  {
    id: 'kimchi',
    label: '김치',
    syllables: [
      { jamo: ['ㄱ', 'ㅣ', 'ㅁ'], roman: 'kim' },
      { jamo: ['ㅊ', 'ㅣ'], roman: 'chi' }
    ],
    roman: 'kimchi',
    meaning: {
      ko: '김치 — 밥상마다 오르는 발효 반찬',
      en: 'kimchi — the fermented side dish on every table'
    },
    note: {
      ko: '받침 ㅁ이 김을 닫고, 치는 받침 없이 열려 있어요. 닫힘과 열림의 대비가 보입니다.',
      en: 'The final ㅁ closes 김, while 치 stays open — closed block, open block.'
    }
  },
  {
    id: 'chikin',
    label: '치킨',
    syllables: [
      { jamo: ['ㅊ', 'ㅣ'], roman: 'chi' },
      { jamo: ['ㅋ', 'ㅣ', 'ㄴ'], roman: 'kin' }
    ],
    roman: 'chikin',
    meaning: {
      ko: '치킨 — 한국의 야식 문화를 대표하는 닭튀김',
      en: 'chikin — Korean fried chicken, a late-night ritual'
    },
    note: {
      ko: '킨 = ㅋ+ㅣ+ㄴ. ㄴ 받침은 혀끝을 윗잇몸에 붙여 냅니다.',
      en: '킨 is ㅋ+ㅣ+ㄴ; the ㄴ final is made with the tongue on the ridge.'
    }
  },
  {
    id: 'hangang',
    label: '한강',
    syllables: [
      { jamo: ['ㅎ', 'ㅏ', 'ㄴ'], roman: 'han' },
      { jamo: ['ㄱ', 'ㅏ', 'ㅇ'], roman: 'gang' }
    ],
    roman: 'hangang',
    meaning: {
      ko: '한강 — 서울을 가로지르는 강',
      en: 'hangang — the river through Seoul'
    },
    note: {
      ko: '두 글자 모두 ㅏ 모음. 앞은 ㄴ 받침, 뒤는 ㅇ 받침이라 소리가 다릅니다.',
      en: 'Both blocks use ㅏ — the first ends in ㄴ, the second in ㅇ.'
    }
  },
  {
    id: 'aidol',
    label: '아이돌',
    syllables: [
      { jamo: ['ㅇ', 'ㅏ'], roman: 'a' },
      { jamo: ['ㅇ', 'ㅣ'], roman: 'i' },
      { jamo: ['ㄷ', 'ㅗ', 'ㄹ'], roman: 'dol' }
    ],
    roman: 'aidol',
    meaning: {
      ko: '아이돌 — K-pop 무대의 주인공',
      en: 'aidol — the star of a K-pop stage'
    },
    note: {
      ko: '세 블록이 나란히. 아·이의 ㅇ은 묵음이고 돌의 ㄹ은 혀를 살짝 튕깁니다.',
      en: 'Three blocks in a row — ㅇ is silent in 아 and 이, while ㄹ taps in 돌.'
    }
  },
  {
    id: 'eungwon',
    label: '응원',
    syllables: [
      { jamo: ['ㅇ', 'ㅡ', 'ㅇ'], roman: 'eung' },
      { jamo: ['ㅇ', 'ㅝ', 'ㄴ'], roman: 'won' }
    ],
    roman: 'eungwon',
    meaning: {
      ko: '응원 — 누군가를 위해 소리 내는 일',
      en: 'eungwon — cheering someone on'
    },
    note: {
      ko: '응은 ㅇ+ㅡ+ㅇ. 받침 ㅇ은 코로 울리는 [ng] 소리입니다.',
      en: '응 is ㅇ+ㅡ+ㅇ, and the ㅇ final hums through the nose as [ng].'
    }
  },
  {
    id: 'seollem',
    label: '설렘',
    syllables: [
      { jamo: ['ㅅ', 'ㅓ', 'ㄹ'], roman: 'seol' },
      { jamo: ['ㄹ', 'ㅔ', 'ㅁ'], roman: 'lem' }
    ],
    roman: 'seollem',
    meaning: {
      ko: '설렘 — 가슴이 두근거리는 그 느낌',
      en: 'seollem — the flutter in your chest'
    },
    note: {
      ko: '앞 글자 받침 ㄹ과 뒤 글자 첫소리 ㄹ이 만나 길게 이어집니다.',
      en: 'A final ㄹ meets an initial ㄹ and the sound runs long across the seam.'
    }
  },
  {
    id: 'haengbok',
    label: '행복',
    syllables: [
      { jamo: ['ㅎ', 'ㅐ', 'ㅇ'], roman: 'haeng' },
      { jamo: ['ㅂ', 'ㅗ', 'ㄱ'], roman: 'bok' }
    ],
    roman: 'haengbok',
    meaning: {
      ko: '행복 — happiness',
      en: 'haengbok — happiness'
    },
    note: {
      ko: 'ㅐ는 ㅏ+ㅣ가 합쳐진 모음. 복의 받침 ㄱ은 [k]로 닫힙니다.',
      en: 'ㅐ is a merged vowel (ㅏ+ㅣ); the ㄱ final closes as [k].'
    }
  },
  {
    id: 'hwaiting',
    label: '화이팅',
    syllables: [
      { jamo: ['ㅎ', 'ㅘ'], roman: 'hwa' },
      { jamo: ['ㅇ', 'ㅣ'], roman: 'i' },
      { jamo: ['ㅌ', 'ㅣ', 'ㅇ'], roman: 'ting' }
    ],
    roman: 'hwaiting',
    meaning: {
      ko: '화이팅 — “힘내!”를 외치는 한 마디',
      en: 'hwaiting — the shout for “you can do it!”'
    },
    note: {
      ko: '화는 ㅗ+ㅏ가 ㅘ로 접힌 글자. 영어 fighting이 ‘화이팅’으로 굳었어요.',
      en: '화 folds ㅗ+ㅏ into ㅘ; English “fighting” settled into 화이팅.'
    }
  },
  {
    id: 'uri',
    label: '우리',
    syllables: [
      { jamo: ['ㅇ', 'ㅜ'], roman: 'u' },
      { jamo: ['ㄹ', 'ㅣ'], roman: 'ri' }
    ],
    roman: 'uri',
    meaning: {
      ko: '우리 — we / us (한국어는 ‘나와 너’보다 ‘우리’를 자주 씁니다)',
      en: 'uri — we / us; Korean reaches for “our” more than “my”'
    },
    note: {
      ko: '우 + 리. 두 글자 모두 받침이 없어 열린 소리로 끝납니다.',
      en: '우 + 리 — both open, with no final consonant.'
    }
  },
  {
    id: 'bam',
    label: '밤',
    syllables: [{ jamo: ['ㅂ', 'ㅏ', 'ㅁ'], roman: 'bam' }],
    roman: 'bam',
    meaning: {
      ko: '밤 — night (같은 글자가 알밤의 ‘밤’도 됩니다)',
      en: 'bam — night (the same block also means chestnut)'
    },
    note: {
      ko: 'ㅂ+ㅏ+ㅁ 세 조각이 한 네모에 다 들어갑니다. 받침 하나로 뜻이 갈려요.',
      en: 'ㅂ+ㅏ+ㅁ fill one square — one final changes the meaning.'
    }
  },
  {
    id: 'byeol',
    label: '별',
    syllables: [{ jamo: ['ㅂ', 'ㅕ', 'ㄹ'], roman: 'byeol' }],
    roman: 'byeol',
    meaning: {
      ko: '별 — star',
      en: 'byeol — star'
    },
    note: {
      ko: 'ㅕ는 ㅣ 계열의 세로 모음. ㅂ+ㅕ+ㄹ이 한 칸에 들어갑니다.',
      en: 'ㅕ is a vertical vowel; ㅂ+ㅕ+ㄹ all fit in one square.'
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
export type CultureCat = 'cafe' | 'travel' | 'drama' | 'kpop' | 'minhwa' | 'global';

export const CULTURE_CATS: { id: CultureCat; label: Bilingual; icon: string }[] = [
  { id: 'cafe', label: { ko: '카페·식당', en: 'Café & food' }, icon: '☕' },
  { id: 'travel', label: { ko: '여행·인사', en: 'Travel & hello' }, icon: '🧭' },
  { id: 'drama', label: { ko: 'K-드라마', en: 'K-drama' }, icon: '🎬' },
  { id: 'kpop', label: { ko: 'K-팝 응원', en: 'K-pop cheers' }, icon: '💜' },
  { id: 'minhwa', label: { ko: '민화·전통', en: 'Minhwa' }, icon: '🐯' },
  { id: 'global', label: { ko: 'Pi·글로벌', en: 'Pi & global' }, icon: '🌏' }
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
    cat: 'kpop',
    ko: '대박',
    roman: 'daebak',
    nuance: {
      ko: '놀라움과 감탄을 한 번에 담은 감탄사. 무대 직후에 딱이에요.',
      en: 'Surprise plus awe in one word — perfect right after a stage.'
    }
  },
  {
    id: 'meotjyeo',
    cat: 'kpop',
    ko: '진짜 멋져요',
    roman: 'jinjja meotjyeo',
    nuance: {
      ko: '“정말 멋있다”는 가장 자연스러운 칭찬이에요.',
      en: '“Truly cool” — the most natural compliment a fan can leave.'
    }
  },
  {
    id: 'choego',
    cat: 'kpop',
    ko: '최고예요',
    roman: 'choegoyeyo',
    nuance: {
      ko: '‘최고’는 최상이라는 뜻. 짧고 힘이 세요.',
      en: '“Choego” means the very best — short and strong.'
    }
  },
  {
    id: 'gamsa',
    cat: 'travel',
    ko: '감사합니다',
    roman: 'gamsahamnida',
    nuance: {
      ko: '가장 안전한 감사 인사. 격식 있는 자리에서도 OK.',
      en: 'The safest thank-you — formal enough for any setting.'
    }
  },
  {
    id: 'hangang',
    cat: 'travel',
    ko: '한강',
    roman: 'hangang',
    nuance: {
      ko: '서울을 가로지르는 강. 밤에는 다리 불빛이 물에 번져요.',
      en: 'The river through Seoul — at night the bridge lights spill on the water.'
    }
  },
  {
    id: 'yagyeong',
    cat: 'travel',
    ko: '야경',
    roman: 'yagyeong',
    nuance: {
      ko: '밤 풍경. 한강 야경은 서울 여행의 기본 코스예요.',
      en: 'Night view — the Hangang skyline is a must on any Seoul trip.'
    }
  },
  {
    id: 'chimaek',
    cat: 'cafe',
    ko: '치맥',
    roman: 'chimaek',
    nuance: {
      ko: '치킨+맥주. 한강 돗자리 문화의 상징이에요.',
      en: 'Chicken + beer — the symbol of a Hangang picnic mat.'
    }
  },
  {
    id: 'seoul',
    cat: 'travel',
    ko: '서울',
    roman: 'seoul',
    nuance: {
      ko: '600년 수도. 로마자도 ‘서울’ 그대로 읽어요.',
      en: 'A 600-year capital — the romanized “Seoul” is read as it is.'
    }
  },
  {
    id: 'coffee1',
    cat: 'cafe',
    ko: '커피 한 잔 주세요',
    roman: 'keopi han jan juseyo',
    nuance: {
      ko: '카페에서 가장 무난한 주문. 숫자만 바꾸면 “두 잔”도 됩니다.',
      en: 'The safest café order — swap the number for 두 잔 (two cups).'
    }
  },
  {
    id: 'this1',
    cat: 'cafe',
    ko: '이거 주세요',
    roman: 'igeo juseyo',
    nuance: {
      ko: '메뉴를 가리키며 쓰는 만능 주문. 이름을 몰라도 됩니다.',
      en: 'Point and order — works even when you cannot read the menu name.'
    }
  },
  {
    id: 'mashisseoyo',
    cat: 'cafe',
    ko: '맛있어요',
    roman: 'masisseoyo',
    nuance: {
      ko: '식당 주인에게 하는 칭찬. 한 마디면 반찬이 하나 더 나옵니다.',
      en: 'A compliment to the owner — one word often earns a free side.'
    }
  },
  {
    id: 'jinjja',
    cat: 'drama',
    ko: '진짜?',
    roman: 'jinjja?',
    nuance: {
      ko: '믿기지 않을 때 올리는 짧은 감탄. 반전 장면의 기본값.',
      en: 'A one-word gasp of disbelief — the default at a plot twist.'
    }
  },
  {
    id: 'maldo',
    cat: 'drama',
    ko: '말도 안 돼',
    roman: 'maldo an dwae',
    nuance: {
      ko: '“그럴 리가”라는 뜻. 충격과 부정을 한 줄에 담습니다.',
      en: 'Literally “that cannot be” — shock and denial in one line.'
    }
  },
  {
    id: 'nunmul',
    cat: 'drama',
    ko: '눈물 나요',
    roman: 'nunmul nayo',
    nuance: {
      ko: '감동받았을 때. 웃다가 우는 장면에도 씁니다.',
      en: '“I’m tearing up” — also used for laughing until you cry.'
    }
  },
  {
    id: 'simjang',
    cat: 'drama',
    ko: '심장 터져요',
    roman: 'simjang teojyeoyo',
    nuance: {
      ko: '과장된 감탄. 명장면·무대 직후에 자주 붙습니다.',
      en: 'A happy exaggeration — for a big scene or right after a stage.'
    }
  },
  {
    id: 'saranghae',
    cat: 'kpop',
    ko: '사랑해요',
    roman: 'saranghaeyo',
    nuance: {
      ko: '팬이 아티스트에게 가장 많이 쓰는 말.',
      en: 'What fans say most to artists.'
    }
  },
  {
    id: 'annyeong',
    cat: 'travel',
    ko: '안녕하세요',
    roman: 'annyeonghaseyo',
    nuance: {
      ko: '하루 어느 때나 쓰는 인사. 처음 만나면 이것부터.',
      en: 'The all-day greeting — start with this with anyone new.'
    }
  },
  {
    id: 'eodiyeyo',
    cat: 'travel',
    ko: '여기가 어디예요?',
    roman: 'yeogiga eodiyeyo?',
    nuance: {
      ko: '지도에 점만 찍혀 있을 때. 지명을 몰라도 통합니다.',
      en: 'When the map only shows a dot — no place name needed.'
    }
  },
  {
    id: 'bangawayo',
    cat: 'global',
    ko: '반가워요',
    roman: 'bangawayo',
    nuance: {
      ko: '“Nice to meet you”의 가벼운 판. 채팅 첫 줄에 좋습니다.',
      en: 'A light “nice to meet you” — perfect first line in a chat.'
    }
  },
  {
    id: 'hamkke',
    cat: 'global',
    ko: '함께해요',
    roman: 'hamkkehaeyo',
    nuance: {
      ko: '“같이 하자”는 초대. Pi 커뮤니티에서 바로 씁니다.',
      en: 'A “let’s do it together” invite, ready for the Pi community.'
    }
  },
  {
    id: 'hwaiting',
    cat: 'global',
    ko: '화이팅',
    roman: 'hwaiting',
    nuance: {
      ko: '영어 fighting에서 왔지만 뜻은 “힘내”.',
      en: 'From English “fighting”, but it means “you can do it”.'
    }
  },
  {
    id: 'pai',
    cat: 'global',
    ko: '파이',
    roman: 'pai',
    nuance: {
      ko: 'Pi Network의 ‘Pi’. 한글로는 ‘파이’로 적습니다.',
      en: 'The Pi of Pi Network, written 파이 in Hangul.'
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
  },
  coffee1: {
    ko: '‘주세요’가 존댓말 기본. 반말 ‘줘’는 친구에게만.',
    en: '“주세요” is the polite base; “줘” only with close friends.'
  },
  this1: {
    ko: '가리키며 말해도 실례가 아니에요. 끝만 ‘주세요’.',
    en: 'Pointing while saying it is polite here — just keep 주세요.'
  },
  mashisseoyo: {
    ko: '반말 ‘맛있어’는 친구끼리. 사장님에겐 ‘맛있어요’.',
    en: '“맛있어” is casual; keep 요 for the owner.'
  },
  jinjja: {
    ko: '질문형이라 반말이어도 무례하지 않아요.',
    en: 'As a question it reads fine even in casual form.'
  },
  maldo: {
    ko: '반말 감탄. 웃으면서 쓰면 친근합니다.',
    en: 'A casual shout; with a smile it lands friendly.'
  },
  nunmul: {
    ko: '‘나요’가 붙어 존댓말. 반말은 ‘눈물 나’.',
    en: 'The 요 keeps it polite; “눈물 나” is casual.'
  },
  simjang: {
    ko: '과장 표현이라 존댓말로 해도 가벼워요.',
    en: 'Hyperbole stays light even in polite form.'
  },
  saranghae: {
    ko: '반말 ‘사랑해’는 아주 가까운 사이에만.',
    en: '“사랑해” without 요 is for very close ties.'
  },
  annyeong: {
    ko: '반말 ‘안녕’은 친구·아이에게.',
    en: '“안녕” is casual, for friends and kids.'
  },
  eodiyeyo: {
    ko: '‘예요’가 붙은 정중한 질문. 말끝을 올리세요.',
    en: 'Polite question — let your voice rise at the end.'
  },
  bangawayo: {
    ko: '격식은 ‘반갑습니다’. ‘반가워’는 반말.',
    en: '“반갑습니다” is formal; “반가워” is casual.'
  },
  hamkke: {
    ko: '권유형이라 반말 ‘함께하자’보다 부드러워요.',
    en: 'Softer than the casual “함께하자”.'
  },
  hwaiting: {
    ko: '감탄사라 그대로 써도 무례하지 않아요.',
    en: 'An interjection — fine with anyone.'
  },
  pai: {
    ko: '고유명사라 높임이 없습니다. 뒤에 동사를 붙이세요.',
    en: 'A proper noun — attach a polite verb after it.'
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
export const NAME_SAMPLES = ['Hans', 'Yuki', '888', '王伟', 'Sofia'];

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

/* ── 7. 글로벌 닉네임 + K-이름 생성기 ─────────────────────────────
 *  로마자 · 한자(중국/일본) · 숫자 아이디(Pi)를 모두 받는다.
 *  ① 부르기 쉬운 영어 닉네임 3안  ② K-스타일 한글 이름 + 로마자.
 *  같은 입력에는 항상 같은 결과가 나오도록 해시로만 고른다(랜덤 없음).
 * ------------------------------------------------------------------ */
const CJK = /[\u3400-\u9fff\uf900-\ufaff]/;

/** 문자열 해시(FNV-1a) — 결과를 고정한다. */
function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** 중국·일본에서 자주 쓰는 성씨·이름 한자의 한국 한자음. */
const HANJA_READING: Record<string, string> = {
  // 성씨
  王: '왕', 李: '이', 张: '장', 張: '장', 刘: '유', 劉: '유', 陈: '진', 陳: '진', 杨: '양', 楊: '양',
  赵: '조', 趙: '조', 黄: '황', 黃: '황', 吴: '오', 吳: '오', 周: '주', 徐: '서', 孙: '손', 孫: '손',
  马: '마', 馬: '마', 朱: '주', 胡: '호', 郭: '곽', 何: '하', 高: '고', 林: '임', 罗: '나', 羅: '나',
  郑: '정', 鄭: '정', 梁: '양', 谢: '사', 謝: '사', 宋: '송', 唐: '당', 许: '허', 許: '허', 韩: '한', 韓: '한',
  曾: '증', 邓: '등', 鄧: '등', 冯: '풍', 馮: '풍', 萧: '소', 蕭: '소', 程: '정', 蔡: '채', 彭: '팽',
  潘: '반', 袁: '원', 于: '어', 於: '어', 董: '동', 余: '여', 苏: '소', 蘇: '소', 叶: '엽', 葉: '엽',
  吕: '여', 呂: '여', 魏: '위', 蒋: '장', 蔣: '장', 田: '전', 杜: '두', 丁: '정', 沈: '심', 姜: '강',
  范: '범', 範: '범', 江: '강', 傅: '부', 钟: '종', 鍾: '종', 卢: '노', 盧: '노', 汪: '왕', 戴: '대',
  崔: '최', 任: '임', 陆: '육', 陸: '육', 廖: '료', 姚: '요', 方: '방', 金: '김', 邱: '구', 夏: '하',
  谭: '담', 譚: '담', 韦: '위', 韋: '위', 贾: '가', 賈: '가', 邹: '추', 鄒: '추', 石: '석', 孟: '맹',
  秦: '진', 薛: '설', 侯: '후', 雷: '뢰', 白: '백', 龙: '용', 龍: '용', 万: '만', 萬: '만', 段: '단',
  // 일본 성씨
  佐: '사', 藤: '등', 鈴: '영', 铃: '영', 木: '목', 橋: '교', 桥: '교', 渡: '도', 辺: '변', 邊: '변',
  伊: '이', 山: '산', 本: '본', 中: '중', 村: '촌', 小: '소', 加: '가', 吉: '길', 松: '송', 井: '정',
  上: '상', 清: '청', 水: '수', 崎: '기',
  // 이름자
  伟: '웨이', 偉: '위', 芳: '방', 娜: '나', 敏: '민', 静: '정', 靜: '정', 丽: '려', 麗: '려', 强: '강', 強: '강',
  磊: '뢰', 洋: '양', 艳: '염', 艶: '염', 勇: '용', 军: '군', 軍: '군', 杰: '걸', 傑: '걸', 娟: '연', 涛: '도', 濤: '도',
  明: '명', 超: '초', 秀: '수', 霞: '하', 平: '평', 刚: '강', 剛: '강', 浩: '호', 宇: '우', 轩: '헌', 軒: '헌',
  太: '태', 郎: '랑', 花: '화', 子: '자', 美: '미', 咲: '소', 結: '결', 结: '결', 衣: '의', 陽: '양', 阳: '양',
  菜: '채', 大: '대', 輔: '보', 辅: '보', 健: '건', 誠: '성', 诚: '성', 由: '유', 恵: '혜', 惠: '혜',
  直: '직', 樹: '수', 树: '수', 翔: '상', 葵: '규', 蓮: '련', 樱: '앵', 櫻: '앵', 凛: '름', 凜: '름'
};

const HANJA_FALLBACK = '가나다라마바사아자차카타파하서윤준지우민도연수진영호빈솔별'.split('');

/** 두 글자 이상 굳은 표기 — 한자 하나씩 읽으면 어색한 일본 성씨·이름. */
const HANJA_WORDS: Record<string, string> = {
  '佐藤': '사토', '鈴木': '스즈키', '铃木': '스즈키', '高橋': '다카하시', '高桥': '다카하시',
  '田中': '다나카', '渡辺': '와타나베', '渡邊': '와타나베', '伊藤': '이토', '山本': '야마모토',
  '中村': '나카무라', '小林': '고바야시', '加藤': '가토', '吉田': '요시다', '山田': '야마다',
  '佐々木': '사사키', '山口': '야마구치', '松本': '마쓰모토', '井上': '이노우에', '木村': '기무라',
  '清水': '시미즈', '山崎': '야마자키', '美咲': '미사키', '結衣': '유이', '结衣': '유이',
  '陽菜': '히나', '阳菜': '히나', '太郎': '타로', '花子': '하나코', '大輔': '다이스케', '大辅': '다이스케'
};

/** 한자 입력 → 한국 한자음. 사전에 없으면 글자 해시로 빈도를 맞춘다. */
export function hanjaToHangul(input: string): string {
  return input
    .split(/\s+/)
    .filter(Boolean)
    .map(tok => {
      if (HANJA_WORDS[tok]) return HANJA_WORDS[tok];
      const out: string[] = [];
      let idx = 0;
      for (const ch of tok) {
        if (!CJK.test(ch)) continue;
        const hit = HANJA_READING[ch];
        out.push(hit ?? HANJA_FALLBACK[(hashStr(ch) + idx) % HANJA_FALLBACK.length]);
        idx += 1;
      }
      return out.join('');
    })
    .join(' ')
    .trim();
}

const DIGIT_HANGUL = ['영', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
const DIGIT_ROMAN = ['yeong', 'il', 'i', 'sam', 'sa', 'o', 'yuk', 'chil', 'pal', 'gu'];

/** 숫자 하나가 지닌 길한 뜻 — 소리가 같은 한자에서 붙였다. */
const DIGIT_MEANING: Bilingual[] = [
  { ko: '0 영(零) — 여백·가능성', en: '0 (零) — open space, possibility' },
  { ko: '1 일(一) — 시작', en: '1 (一) — a beginning' },
  { ko: '2 이(二) — 조화', en: '2 (二) — balance' },
  { ko: '3 삼(三) — 성장', en: '3 (三) — growth' },
  { ko: '4 사(四) — 네 방위의 안정', en: '4 (四) — steady as four directions' },
  { ko: '5 오(五) — 균형', en: '5 (五) — the middle' },
  { ko: '6 육(六) — 순조', en: '6 (六) — smooth going' },
  { ko: '7 칠(七) — 행운', en: '7 (七) — luck' },
  { ko: '8 팔(八) — 發, 재물', en: '8 (八) — 發, wealth' },
  { ko: '9 구(九) — 久, 장수', en: '9 (九) — 久, long life' }
];

/** 숫자에 담긴 길한 뜻 — 8은 發(재물), 9는 久(장수)처럼 소리가 같다. */
const LUCKY_DIGITS = [
  { d: '8', word: 'Pal', why: { ko: '8(八)은 發과 소리가 같아 재물·번창을 뜻해요.', en: '8 (八) sounds like 發 “prosper” — wealth and growth.' } },
  { d: '7', word: 'Lucky', why: { ko: '7(七)은 동서양 모두 행운의 수로 씁니다.', en: '7 reads as luck in both East and West.' } },
  { d: '9', word: 'Gu', why: { ko: '9(九)는 久와 같은 소리로 장수를 뜻해요.', en: '9 (九) sounds like 久 “long-lasting” — longevity.' } },
  { d: '3', word: 'Sam', why: { ko: '3(三)은 생성·성장의 수로 봅니다.', en: '3 (三) is the number of growth.' } }
];

/** 부르기 쉬운 세련된 영어 이름. */
const EN_ELEGANT = [
  'Elara', 'Nova', 'Lumi', 'Aria', 'Kai', 'Luna', 'Sena', 'Rhea',
  'Mira', 'Aiden', 'Noel', 'Yuna', 'Sol', 'Iris', 'Ren', 'Leah',
  'Theo', 'Nari', 'Ezra', 'Lina', 'Sora', 'Milo', 'Hana', 'Evan'
];

/** K-바이브 영어 닉네임 — 서울·한글 로마자를 영어와 붙였다. */
const EN_KVIBE = [
  'SeoulSoul', 'HanRiver', 'K-Beom', 'MisoLuna', 'DaeBak', 'SeoVibe',
  'HaneulSky', 'Kkochi', 'Minari', 'SeoulRae', 'Banhana', 'Chimaek',
  'SarangHae', 'Noraebang', 'HanbokK', 'KdramaK', 'Ttokki', 'Aegyo',
  'DaebakD', 'Horang', 'ByeolBit', 'UriSeoul', 'KimchiK', 'Hallyu'
];

const K_SURNAMES = [
  { h: '김', hz: '金', r: 'Kim' }, { h: '이', hz: '李', r: 'Lee' }, { h: '박', hz: '朴', r: 'Park' },
  { h: '최', hz: '崔', r: 'Choi' }, { h: '정', hz: '鄭', r: 'Jung' }, { h: '강', hz: '姜', r: 'Kang' },
  { h: '조', hz: '趙', r: 'Cho' }, { h: '윤', hz: '尹', r: 'Yoon' }, { h: '장', hz: '張', r: 'Jang' },
  { h: '임', hz: '林', r: 'Lim' }, { h: '한', hz: '韓', r: 'Han' }, { h: '오', hz: '吳', r: 'Oh' },
  { h: '서', hz: '徐', r: 'Seo' }, { h: '신', hz: '申', r: 'Shin' }, { h: '권', hz: '權', r: 'Kwon' },
  { h: '황', hz: '黃', r: 'Hwang' }, { h: '안', hz: '安', r: 'Ahn' }, { h: '송', hz: '宋', r: 'Song' },
  { h: '류', hz: '柳', r: 'Ryu' }, { h: '홍', hz: '洪', r: 'Hong' }
];

type KGiven = { h: string; r: string; hz: string; why: Bilingual };

const K_GIVEN: KGiven[] = [
  { h: '서윤', r: 'Seoyun', hz: '瑞潤', why: { ko: '상서로움(瑞)과 윤택함(潤)', en: 'auspiciousness and abundance' } },
  { h: '하준', r: 'Hajun', hz: '河俊', why: { ko: '큰물(河)처럼 넓고 빼어남(俊)', en: 'wide as a river, outstanding' } },
  { h: '지우', r: 'Jiwoo', hz: '智祐', why: { ko: '지혜(智)와 복(祐)', en: 'wisdom and blessing' } },
  { h: '민서', r: 'Minseo', hz: '敏瑞', why: { ko: '민첩함(敏)과 상서로움(瑞)', en: 'quick wit and good fortune' } },
  { h: '도윤', r: 'Doyun', hz: '道潤', why: { ko: '바른 길(道)과 윤택함(潤)', en: 'the right path and richness' } },
  { h: '하늘', r: 'Haneul', hz: '', why: { ko: '하늘처럼 트인 사람', en: 'open like the sky' } },
  { h: '수아', r: 'Sua', hz: '秀雅', why: { ko: '빼어남(秀)과 우아함(雅)', en: 'refined and graceful' } },
  { h: '예준', r: 'Yejun', hz: '睿俊', why: { ko: '밝은 지혜(睿)와 빼어남(俊)', en: 'bright wisdom, outstanding' } },
  { h: '유나', r: 'Yuna', hz: '柔娜', why: { ko: '부드러움(柔)과 우아함(娜)', en: 'gentle and graceful' } },
  { h: '시우', r: 'Siwoo', hz: '時祐', why: { ko: '때를 아는(時) 복(祐)', en: 'good timing and blessing' } },
  { h: '서연', r: 'Seoyeon', hz: '瑞娟', why: { ko: '상서로움(瑞)과 아름다움(娟)', en: 'auspicious and lovely' } },
  { h: '준호', r: 'Junho', hz: '俊昊', why: { ko: '빼어남(俊)과 하늘(昊)', en: 'outstanding under a wide sky' } },
  { h: '하린', r: 'Harin', hz: '河璘', why: { ko: '큰물(河)과 옥빛(璘)', en: 'a river of jade light' } },
  { h: '도하', r: 'Doha', hz: '道夏', why: { ko: '바른 길(道)과 여름(夏)', en: 'the right path in summer' } },
  { h: '아린', r: 'Arin', hz: '雅璘', why: { ko: '우아함(雅)과 옥빛(璘)', en: 'elegant jade light' } },
  { h: '시온', r: 'Sion', hz: '始溫', why: { ko: '시작(始)과 따뜻함(溫)', en: 'a warm beginning' } },
  { h: '가온', r: 'Gaon', hz: '', why: { ko: '가운데·중심이라는 순우리말', en: 'the center, in pure Korean' } },
  { h: '루다', r: 'Ruda', hz: '', why: { ko: '빛나다의 옛말', en: 'an old word for shining' } },
  { h: '한별', r: 'Hanbyeol', hz: '', why: { ko: '‘큰 별’이라는 순우리말', en: '“one big star”, pure Korean' } },
  { h: '미르', r: 'Mireu', hz: '', why: { ko: '용의 옛말', en: 'an old word for dragon' } },
  { h: '다온', r: 'Daon', hz: '', why: { ko: '좋은 일이 다 오다', en: 'all good things come' } },
  { h: '온유', r: 'Onyu', hz: '溫柔', why: { ko: '따뜻함(溫)과 부드러움(柔)', en: 'warm and gentle' } },
  { h: '태오', r: 'Taeo', hz: '泰旿', why: { ko: '평안(泰)과 밝음(旿)', en: 'peace and brightness' } },
  { h: '세린', r: 'Serin', hz: '世璘', why: { ko: '세상(世)과 옥빛(璘)', en: 'jade light for the world' } }
];

export type NameIdea = {
  id: 'elegant' | 'lucky' | 'kvibe';
  label: Bilingual;
  value: string;
  why: Bilingual;
};

export type NameResult = {
  kind: 'latin' | 'hanja' | 'digits' | 'mixed';
  /** 입력을 한글로 적은 것(음차·한자음·숫자 읽기) */
  reading: string;
  readingRoman: string;
  korean: { full: string; roman: string; hanja: string; why: Bilingual };
  english: NameIdea[];
  lucky?: Bilingual;
};

/** 입력 한 줄 → ① 영어 닉네임 3안 ② K-스타일 한글 이름. 빈 입력은 null. */
export function generateNames(raw: string): NameResult | null {
  const input = raw.trim();
  if (!input) return null;

  const hasCjk = CJK.test(input);
  const onlyDigits = /^[\d\s\-_.]+$/.test(input) && /\d/.test(input);
  const hasLatin = /[a-zA-Z]/.test(input);
  const kind: NameResult['kind'] = hasCjk
    ? (hasLatin ? 'mixed' : 'hanja')
    : onlyDigits
      ? 'digits'
      : hasLatin ? 'latin' : 'mixed';

  const digits = input.replace(/\D/g, '');
  let reading = '';
  let readingRoman = '';

  if (kind === 'digits') {
    reading = digits.split('').map(d => DIGIT_HANGUL[Number(d)]).join('');
    readingRoman = digits.split('').map(d => DIGIT_ROMAN[Number(d)]).join(' ');
  } else {
    reading = input
      .split(/\s+/)
      .filter(Boolean)
      .map(tok => (/[\uac00-\ud7a3]/.test(tok) ? tok : CJK.test(tok) ? hanjaToHangul(tok) : romanToHangul(tok)))
      .join(' ');
    readingRoman = hangulToRoman(reading);
  }

  const h = hashStr(input.toLowerCase());
  const sur = K_SURNAMES[h % K_SURNAMES.length];
  const giv = K_GIVEN[(h >>> 5) % K_GIVEN.length];
  const hashLucky = LUCKY_DIGITS[h % LUCKY_DIGITS.length];
  const luckyHit = kind === 'digits'
    ? LUCKY_DIGITS.find(l => digits.includes(l.d)) ?? {
        d: '',
        word: 'Lucky',
        why: { ko: '입력한 숫자를 그대로 살린 닉네임', en: 'Your own digits, kept as they are.' }
      }
    : hashLucky;

  const english: NameIdea[] = [
    {
      id: 'elegant',
      label: { ko: '세련된 닉네임', en: 'Polished' },
      value: EN_ELEGANT[h % EN_ELEGANT.length],
      why: { ko: '짧고 부르기 쉬운 세련된 영어 이름', en: 'Short, easy to call, and polished.' }
    },
    {
      id: 'lucky',
      label: { ko: '숫자·길한 의미', en: 'Lucky number' },
      value: `${luckyHit.word}${kind === 'digits' ? digits.replace(/\D/g, '').slice(0, 4) : luckyHit.d}`,
      why: luckyHit.why
    },
    {
      id: 'kvibe',
      label: { ko: 'K-바이브 영어', en: 'K-vibe' },
      value: EN_KVIBE[(h >>> 7) % EN_KVIBE.length],
      why: { ko: '서울·한글 로마자를 영어와 붙인 닉네임', en: 'Seoul / Hangul romanization fused with English.' }
    }
  ];

  return {
    kind,
    reading,
    readingRoman,
    korean: {
      full: `${sur.h}${giv.h}`,
      roman: `${sur.r} ${giv.r}`,
      hanja: giv.hz ? `${sur.hz}${giv.hz}` : `${sur.hz} + 순우리말`,
      why: giv.why
    },
    english,
    lucky: kind === 'digits'
      ? {
          ko: [...new Set(digits.split(''))].map(d => DIGIT_MEANING[Number(d)].ko).join(' · '),
          en: [...new Set(digits.split(''))].map(d => DIGIT_MEANING[Number(d)].en).join(' · ')
        }
      : undefined
  };
}
