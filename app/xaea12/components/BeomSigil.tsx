'use client';

import React from 'react';
import type { BeomStage, BeomSpecies } from '../lib/beomDex';

/* ------------------------------------------------------------------
 * 🐯 BeomSigil — 범 한 마리의 민화 카드(SVG)
 *
 *  왜 그림을 새로 만들지 않았나 (5단계 주의사항)
 *   · 이미지 생성 크레딧이 없고, 27장을 뽑아도 중국식 그림체로 흐르기 쉽다.
 *   · 그래서 **한지 바탕 + 먹선 + 종별 결(줄·점·귀술·뺨)** 만으로 9종×3단계를 그린다.
 *     (민화 호랑이 탈의 인상 — 둥근 얼굴, 굵은 눈썹, 코, 수염)
 *   · 정식 이미지가 나오면 `SIGIL_ART` 에 경로만 넣으면 그 자리에서 대체된다.
 *
 *  색: 먹 #14110f · 한지 #faf6ec · 붉은 범 #b3231c · 청색 호랑이 #1d4ed8
 *  단계: 아기(작고 눈이 큼) → 청소년(수염 한 쌍) → 어른(굵은 눈썹·수염 세 쌍·갈기)
 * ------------------------------------------------------------------ */

const INK = '#14110f';
const PAPER = '#faf6ec';
const RED = '#b3231c';
const BLUE = '#1d4ed8';

/** 정식 이미지가 준비되면 여기에 경로를 넣는다(없으면 SVG). */
export const SIGIL_ART: Partial<Record<string, Partial<Record<BeomStage, string>>>> = {};

interface CoatLook {
  face: string;
  stroke: string;
  accent: string;
  /** 눈 색 */
  eye: string;
}

function lookOf(coat: BeomSpecies['coat']): CoatLook {
  switch (coat) {
    case 'dark':
      return { face: '#22201d', stroke: '#0b0a09', accent: '#efe7d6', eye: '#f4eddc' };
    case 'white':
      return { face: '#fdfbf4', stroke: '#1b1916', accent: '#1b1916', eye: INK };
    case 'red':
      return { face: '#fbf1ec', stroke: '#5a1f1a', accent: RED, eye: RED };
    case 'blue':
      return { face: '#f0f3fb', stroke: '#152a5e', accent: BLUE, eye: BLUE };
    default:
      return { face: PAPER, stroke: INK, accent: INK, eye: INK };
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
  /** 한지 카드 테두리를 함께 그린다(도감 상세용) */
  card?: boolean;
  /** 아직 열리지 않은 단계 — 흐리게 */
  dim?: boolean;
  label?: string;
}) {
  const look = lookOf(species.coat);
  const baby = stage === 'baby';
  const teen = stage === 'teen';
  const adult = stage === 'adult';
  const scale = baby ? 0.84 : teen ? 0.94 : 1;
  const earR = baby ? 9 : teen ? 10.5 : 11.5;

  const ear = (cx: number) => (
    <g key={`ear${cx}`}>
      <circle cx={cx} cy={27} r={earR} fill={look.face} stroke={look.stroke} strokeWidth={1.7} />
      <circle cx={cx} cy={28} r={earR * 0.45} fill={look.accent} opacity={0.22} />
    </g>
  );

  const stripes = (side: -1 | 1) =>
    [0, 1, 2].map(i => (
      <path
        key={`st${side}${i}`}
        d={`M${50 + side * (20 + i * 1.5)} ${47 + i * 6} l${side * -7} ${i === 1 ? 2 : 3}`}
        stroke={look.accent}
        strokeWidth={adult ? 2.6 : 2.2}
        strokeLinecap="round"
        fill="none"
        opacity={species.coat === 'dark' ? 0.55 : 0.9}
      />
    ));

  const spots = () =>
    [
      [31, 47],
      [37, 41],
      [30, 56],
      [69, 47],
      [63, 41],
      [70, 56]
    ].map(([x, y], i) => (
      <circle key={`sp${i}`} cx={x} cy={y} r={1.9} fill={look.accent} opacity={0.75} />
    ));

  const whiskers = (n: number) => (
    <g stroke={look.stroke} strokeWidth={1.3} strokeLinecap="round" opacity={0.85}>
      {Array.from({ length: n }).map((_, i) => (
        <React.Fragment key={`w${i}`}>
          <path d={`M28 ${58 + i * 5} L${13 + i * 2} ${55 + i * 5}`} />
          <path d={`M72 ${58 + i * 5} L${87 - i * 2} ${55 + i * 5}`} />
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
      style={{ display: 'block', opacity: dim ? 0.32 : 1 }}
    >
      {card && (
        <rect x={0.6} y={0.6} width={98.8} height={98.8} rx={9} fill={PAPER} stroke={INK} strokeWidth={1.2} />
      )}
      <g transform={`translate(50 50) scale(${scale}) translate(-50 -50)`}>
        {species.coat === 'taft' ? (
          <g>
            <path d="M31 34 L24 15 L39 26 Z" fill={look.face} stroke={look.stroke} strokeWidth={1.7} strokeLinejoin="round" />
            <path d="M69 34 L76 15 L61 26 Z" fill={look.face} stroke={look.stroke} strokeWidth={1.7} strokeLinejoin="round" />
            <path d="M32 26 L28 18" stroke={look.stroke} strokeWidth={1.4} strokeLinecap="round" />
            <path d="M68 26 L72 18" stroke={look.stroke} strokeWidth={1.4} strokeLinecap="round" />
          </g>
        ) : (
          <g>
            {ear(species.coat === 'plain' ? 33 : 29)}
            {ear(species.coat === 'plain' ? 67 : 71)}
          </g>
        )}

        {/* 얼굴 */}
        <path
          d="M50 19 C70 19 82 32 82 52 C82 73 68 87 50 87 C32 87 18 73 18 52 C18 32 30 19 50 19 Z"
          fill={look.face}
          stroke={look.stroke}
          strokeWidth={1.9}
        />

        {/* 이마 표식 — 어른일수록 굵다 */}
        <g stroke={species.coat === 'red' || species.coat === 'blue' ? look.accent : look.stroke} strokeLinecap="round" fill="none">
          <path d={`M44 31 L44 ${adult ? 41 : 37}`} strokeWidth={adult ? 2.6 : 2} />
          <path d={`M50 29 L50 ${adult ? 43 : 39}`} strokeWidth={adult ? 2.8 : 2.2} />
          <path d={`M56 31 L56 ${adult ? 41 : 37}`} strokeWidth={adult ? 2.6 : 2} />
        </g>

        {/* 결(줄·점) */}
        {species.coat === 'stripes' && (
          <g>
            {stripes(-1)}
            {stripes(1)}
          </g>
        )}
        {species.coat === 'spots' && <g>{spots()}</g>}
        {species.coat === 'mixed' && (
          <g>
            {stripes(-1).slice(0, 2)}
            {spots().slice(0, 3)}
          </g>
        )}
        {(species.coat === 'dark' || species.coat === 'white' || species.coat === 'red' || species.coat === 'blue') && (
          <g>{stripes(-1)}{stripes(1)}</g>
        )}
        {species.coat === 'plain' && (
          <g opacity={0.5}>
            <path d="M30 44 l-6 3" stroke={look.stroke} strokeWidth={1.4} strokeLinecap="round" />
            <path d="M70 44 l6 3" stroke={look.stroke} strokeWidth={1.4} strokeLinecap="round" />
          </g>
        )}

        {/* 눈썹 — 청소년부터 */}
        {!baby && (
          <g stroke={look.stroke} strokeLinecap="round" fill="none" opacity={0.9}>
            <path d={`M33 ${44} q7 ${adult ? -5 : -3} 12 ${adult ? 0 : 1}`} strokeWidth={adult ? 3 : 2.2} />
            <path d={`M67 ${44} q-7 ${adult ? -5 : -3} -12 ${adult ? 0 : 1}`} strokeWidth={adult ? 3 : 2.2} />
          </g>
        )}

        {/* 눈 */}
        <g>
          <ellipse cx={39} cy={52} rx={baby ? 5.6 : adult ? 4.4 : 5} ry={baby ? 5 : adult ? 3.4 : 4.2} fill={look.eye} />
          <ellipse cx={61} cy={52} rx={baby ? 5.6 : adult ? 4.4 : 5} ry={baby ? 5 : adult ? 3.4 : 4.2} fill={look.eye} />
          {baby && (
            <g fill={look.face}>
              <circle cx={41} cy={50} r={1.6} />
              <circle cx={63} cy={50} r={1.6} />
            </g>
          )}
        </g>

        {/* 코·입 */}
        <path d="M50 58 l-5.5 4.5 q5.5 3.6 11 0 z" fill={look.stroke} opacity={0.92} />
        <path d="M50 64 v3.5" stroke={look.stroke} strokeWidth={1.5} strokeLinecap="round" />
        <path d="M50 67.5 q-4.5 4 -9 1.5" stroke={look.stroke} strokeWidth={1.4} strokeLinecap="round" fill="none" />
        <path d="M50 67.5 q4.5 4 9 1.5" stroke={look.stroke} strokeWidth={1.4} strokeLinecap="round" fill="none" />

        {/* 수염 — 단계별 0 · 2 · 3쌍 */}
        {baby ? null : whiskers(teen ? 2 : 3)}

        {/* 갈기 — 어른만 */}
        {adult && (
          <g stroke={look.stroke} strokeWidth={1.5} strokeLinecap="round" opacity={0.7} fill="none">
            <path d="M24 62 l-6 3" />
            <path d="M24 70 l-6 5" />
            <path d="M76 62 l6 3" />
            <path d="M76 70 l6 5" />
          </g>
        )}

        {/* 시라소니 뺨 술 */}
        {species.coat === 'taft' && (
          <g stroke={look.stroke} strokeWidth={1.4} strokeLinecap="round" fill="none" opacity={0.8}>
            <path d="M22 56 l-5 2" />
            <path d="M22 62 l-5 5" />
            <path d="M78 56 l5 2" />
            <path d="M78 62 l5 5" />
          </g>
        )}
      </g>
    </svg>
  );
}

export default BeomSigil;
