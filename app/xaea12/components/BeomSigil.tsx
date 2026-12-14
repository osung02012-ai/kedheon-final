'use client';

import React from 'react';
import type { BeomStage, BeomSpecies } from '../lib/beomDex';

/* ------------------------------------------------------------------
 * 🐯 BeomSigil — 범 한 마리의 민화 카드(SVG)
 *
 *  왜 그림을 새로 만들지 않았나 (5단계 주의사항)
 *   · 이미지 생성 크레딧이 없고, 27장을 뽑아도 중국식 그림체로 흐르기 쉽다.
 *   · 그래서 **한지 바탕 + 먹선 + 종별 결(줄·점·귀·뺨)** 만으로 9종×3단계를 그린다.
 *     (민화 호랑이 탈 — 넓은 뺨, 둥근 흰 눈동자, 王 이마, 코와 수염)
 *   · 정식 이미지가 나오면 `SIGIL_ART` 에 경로만 넣으면 그 자리에서 대체된다.
 *
 *  색: 먹 #14110f · 한지 #faf6ec · 붉은 범 #b3231c · 청색 호랑이 #1d4ed8
 *  단계: 아기(작고 눈이 큼·수염 없음) → 청소년(눈썹·수염 두 쌍) → 어른(굵은 눈썹·수염 세 쌍·갈기)
 * ------------------------------------------------------------------ */

const INK = '#14110f';
const PAPER = '#faf6ec';
const RED = '#b3231c';
const BLUE = '#1d4ed8';

/** 정식 이미지가 준비되면 여기에 경로를 넣는다(없으면 SVG). */
export const SIGIL_ART: Partial<Record<string, Partial<Record<BeomStage, string>>>> = {};

interface CoatLook {
  /** 얼굴 바탕 */
  face: string;
  /** 먹선 */
  stroke: string;
  /** 줄·점·이마 표식 */
  accent: string;
  /** 눈동자 */
  pupil: string;
  /** 눈 흰자 */
  sclera: string;
  /** 주둥이 바탕 */
  muzzle: string;
}

function lookOf(coat: BeomSpecies['coat'], dim = false): CoatLook {
  if (dim) {
    /* 잠긴 특별 범은 색을 뺀 먹 실루엣 — 흐릿한 색보다 '아직 모르는 것'으로 읽힌다 */
    return { face: '#fdfcf9', stroke: '#b3ada1', accent: '#b3ada1', pupil: '#8d877c', sclera: '#ffffff', muzzle: '#ffffff' };
  }
  switch (coat) {
    case 'dark':
      return { face: '#26231f', stroke: '#0b0a09', accent: '#efe7d6', pupil: '#14110f', sclera: '#f4eddc', muzzle: '#3a352f' };
    case 'white':
      return { face: '#fdfbf4', stroke: '#1b1916', accent: '#1b1916', pupil: INK, sclera: '#ffffff', muzzle: '#f4eee0' };
    case 'red':
      return { face: '#fbf2ec', stroke: '#591f19', accent: RED, pupil: '#591f19', sclera: '#fffaf6', muzzle: '#f7e6dc' };
    case 'blue':
      return { face: '#eff3fc', stroke: '#16295c', accent: BLUE, pupil: '#16295c', sclera: '#fbfcff', muzzle: '#e3e9f8' };
    default:
      return { face: PAPER, stroke: INK, accent: INK, pupil: INK, sclera: '#ffffff', muzzle: '#f4eee0' };
  }
}

export function BeomSigil({
  species,
  stage = 'baby',
  size = 48,
  card = false,
  dim = false,
  label
}: {
  species: BeomSpecies;
  stage?: BeomStage;
  /** px */
  size?: number;
  /** 한지 카드 테두리를 함께 그린다 */
  card?: boolean;
  /** 아직 열리지 않은 단계 — 흐리게 */
  dim?: boolean;
  label?: string;
}) {
  const art = SIGIL_ART[species.id]?.[stage];
  const look = lookOf(species.coat, dim);
  const baby = stage === 'baby';
  const teen = stage === 'teen';
  const adult = stage === 'adult';
  const scale = baby ? 0.86 : teen ? 0.95 : 1;

  const lynx = species.coat === 'taft';
  const cat = species.coat === 'plain';
  const showMark = !cat;
  const earR = cat ? 8 : baby ? 10.5 : teen ? 12 : 13;
  const earY = cat ? 27 : 24;
  const earX = cat ? 26 : 27;
  const sclera = baby ? 8 : adult ? 7 : 7.4;
  const pupil = baby ? 4.2 : adult ? 3.1 : 3.5;

  const eye = (cx: number) => (
    <g key={`eye${cx}`}>
      <circle cx={cx} cy={53} r={sclera} fill={look.sclera} stroke={look.stroke} strokeWidth={1.8} />
      <circle cx={cx} cy={53.5} r={pupil} fill={look.pupil} />
      <circle cx={cx - pupil * 0.4} cy={53.5 - pupil * 0.45} r={pupil * 0.32} fill={look.sclera} />
    </g>
  );

  /** 뺨 줄무늬 — 눈 바깥(얼굴 테두리 안쪽)에서 눈 쪽으로 짧게. 눈동자와 겹치지 않는다 */
  const stripes = (side: -1 | 1) =>
    [0, 1, 2].map(i => (
      <path
        key={`st${side}${i}`}
        d={`M${50 + side * 29} ${39 + i * 7} L${50 + side * 21} ${41 + i * 7}`}
        stroke={look.accent}
        strokeWidth={adult ? 3 : 2.4}
        strokeLinecap="round"
        fill="none"
        opacity={species.coat === 'dark' ? 0.62 : 1}
      />
    ));

  const spots = () =>
    [
      [24, 44],
      [30, 35],
      [21, 54],
      [76, 44],
      [70, 35],
      [79, 54]
    ].map(([x, y], i) => <circle key={`sp${i}`} cx={x} cy={y} r={2.1} fill={look.accent} opacity={0.8} />);

  const whiskers = (n: number) => (
    <g stroke={look.stroke} strokeWidth={1.4} strokeLinecap="round" opacity={0.8} fill="none">
      {Array.from({ length: n }).map((_, i) => (
        <React.Fragment key={`w${i}`}>
          <path d={`M33 ${67 + i * 4.5} L${19 - i} ${64 + i * 4.5}`} />
          <path d={`M67 ${67 + i * 4.5} L${81 + i} ${64 + i * 4.5}`} />
        </React.Fragment>
      ))}
    </g>
  );

  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      role="img"
      aria-label={label || species.ko}
      style={{ display: 'block' }}
    >
      {card && (
        <rect x={0.6} y={0.6} width={98.8} height={98.8} rx={9} fill={PAPER} stroke={INK} strokeWidth={1.2} />
      )}

      {art ? (
        <image href={art} x={4} y={4} width={92} height={92} preserveAspectRatio="xMidYMid meet" />
      ) : (
        <g transform={`translate(50 50) scale(${scale}) translate(-50 -50)`}>
          {/* 귀 — 머리 뒤에 깔린다 */}
          {lynx ? (
            <g>
              <path d="M32 33 L21 12 L42 25 Z" fill={look.face} stroke={look.stroke} strokeWidth={1.8} strokeLinejoin="round" />
              <path d="M68 33 L79 12 L58 25 Z" fill={look.face} stroke={look.stroke} strokeWidth={1.8} strokeLinejoin="round" />
              <path d="M27 22 L23 14" stroke={look.stroke} strokeWidth={1.6} strokeLinecap="round" />
              <path d="M73 22 L77 14" stroke={look.stroke} strokeWidth={1.6} strokeLinecap="round" />
              <path d="M31 28 L26 24" stroke={look.accent} strokeWidth={1.6} strokeLinecap="round" opacity={0.7} />
              <path d="M69 28 L74 24" stroke={look.accent} strokeWidth={1.6} strokeLinecap="round" opacity={0.7} />
            </g>
          ) : cat ? (
            <g fill={look.face} stroke={look.stroke} strokeWidth={1.8} strokeLinejoin="round">
              <path d="M33 34 L29 14 L45 25 Z" />
              <path d="M67 34 L71 14 L55 25 Z" />
            </g>
          ) : (
            <g>
              <circle cx={50 - earX} cy={earY} r={earR} fill={look.face} stroke={look.stroke} strokeWidth={1.8} />
              <circle cx={50 + earX} cy={earY} r={earR} fill={look.face} stroke={look.stroke} strokeWidth={1.8} />
              <circle cx={50 - earX} cy={earY + 1} r={earR * 0.42} fill={look.accent} opacity={0.18} />
              <circle cx={50 + earX} cy={earY + 1} r={earR * 0.42} fill={look.accent} opacity={0.18} />
            </g>
          )}

          {/* 뺨 술 — 민화 호랑이의 뾰족한 뺨(고양이는 매끈) */}
          {!cat && (
            <g fill={look.face} stroke={look.stroke} strokeWidth={1.7} strokeLinejoin="round">
              <path d={lynx ? 'M19 54 L5 59 L19 63 L4 69 L19 73 L7 79 L22 82 Z' : 'M19 55 L8 59 L19 63 L7 68 L19 72 L9 77 L21 81 Z'} />
              <path d={lynx ? 'M81 54 L95 59 L81 63 L96 69 L81 73 L93 79 L78 82 Z' : 'M81 55 L92 59 L81 63 L93 68 L81 72 L91 77 L79 81 Z'} />
            </g>
          )}

          {/* 얼굴 — 넓은 뺨, 좁은 턱 */}
          <path
            d="M50 20 C72 20 84 34 84 54 C84 63 81 71 75 78 C69 84 60 88 50 88 C40 88 31 84 25 78 C19 71 16 63 16 54 C16 34 28 20 50 20 Z"
            fill={look.face}
            stroke={look.stroke}
            strokeWidth={2.4}
            strokeLinejoin="round"
          />

          {/* 이마 표식 — 王 */}
          {showMark && (
            <g stroke={look.accent} strokeLinecap="round" fill="none" opacity={species.coat === 'dark' ? 0.75 : 0.95}>
              <path d={`M43 ${adult ? 30 : 31} L57 ${adult ? 30 : 31}`} strokeWidth={adult ? 3.4 : 2.8} />
              <path d={`M41 ${adult ? 36 : 37} L59 ${adult ? 36 : 37}`} strokeWidth={adult ? 4 : 3.2} />
              {adult && <path d="M44 42 L56 42" strokeWidth={3} />}
            </g>
          )}

          {/* 결 */}
          {(species.coat === 'stripes' || species.coat === 'dark' || species.coat === 'white' || species.coat === 'red' || species.coat === 'blue') && (
            <g>
              {stripes(-1)}
              {stripes(1)}
            </g>
          )}
          {species.coat === 'spots' && <g>{spots()}</g>}
          {species.coat === 'mixed' && (
            <g>
              {stripes(-1).slice(0, 2)}
              {stripes(1).slice(0, 2)}
              {spots().slice(0, 2)}
            </g>
          )}
          {lynx && (
            <g stroke={look.accent} strokeWidth={1.8} strokeLinecap="round" fill="none" opacity={0.75}>
              <path d="M22 46 l-4 -3" />
              <path d="M22 55 l-5 0" />
              <path d="M22 64 l-4 3" />
              <path d="M78 46 l4 -3" />
              <path d="M78 55 l5 0" />
              <path d="M78 64 l4 3" />
            </g>
          )}

          {/* 눈썹 — 청소년부터 */}
          {!baby && (
            <g stroke={look.stroke} strokeLinecap="round" fill="none">
              <path d={`M29 ${45} Q35 ${adult ? 39.5 : 41} 44 44`} strokeWidth={adult ? 3.4 : 2.4} />
              <path d={`M71 ${45} Q65 ${adult ? 39.5 : 41} 56 44`} strokeWidth={adult ? 3.4 : 2.4} />
            </g>
          )}

          {/* 눈 */}
          <g>
            {eye(37)}
            {eye(63)}
          </g>

          {/* 주둥이 · 코 · 입 */}
          <ellipse cx={50} cy={72} rx={18} ry={10} fill={look.muzzle} opacity={0.85} />
          <path
            d="M50 60.5 C46.4 60.5 43.6 63 43.6 66 C43.6 68.9 46.4 71 50 71 C53.6 71 56.4 68.9 56.4 66 C56.4 63 53.6 60.5 50 60.5 Z"
            fill={look.stroke}
          />
          <path d="M50 71 V75" stroke={look.stroke} strokeWidth={1.6} strokeLinecap="round" />
          <path d="M50 75 Q45 79.5 40 76.5" stroke={look.stroke} strokeWidth={1.6} strokeLinecap="round" fill="none" />
          <path d="M50 75 Q55 79.5 60 76.5" stroke={look.stroke} strokeWidth={1.6} strokeLinecap="round" fill="none" />

          {/* 수염 — 고양이는 아기 때도 있어야 고양이로 읽힌다 */}
          {baby ? (cat ? whiskers(2) : null) : whiskers(teen ? 2 : 3)}

          {/* 갈기 — 어른만(턱 옆 결) */}
          {adult && (
            <g stroke={look.stroke} strokeWidth={1.6} strokeLinecap="round" opacity={0.65} fill="none">
              <path d="M23 74 l-5 4" />
              <path d="M26 80 l-5 5" />
              <path d="M77 74 l5 4" />
              <path d="M74 80 l5 5" />
            </g>
          )}

          {/* 시라소니 턱 술 */}
          {lynx && (
            <g stroke={look.stroke} strokeWidth={1.5} strokeLinecap="round" fill="none" opacity={0.8}>
              <path d="M42 85 l-2 5" />
              <path d="M50 87 l0 5" />
              <path d="M58 85 l2 5" />
            </g>
          )}
        </g>
      )}
    </svg>
  );
}

export default BeomSigil;
