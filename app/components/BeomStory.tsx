'use client';

import React from 'react';

/**
 * 범(Beom) 이야기 — 2026-12-15 「범 컨셉 통합」
 *
 *  ▸ 왜 필요한가: 네 앱의 캐릭터는 종과 색이 달라, 설명이 없으면 '앱마다 다른 마스코트'로 보인다.
 *    어원(호표 도상) · 수호신(벽사) · 해학(까치호랑이) · 한 줄 정의를 한 자리에 두고
 *    네 얼굴이 '한 식구'임을 밝힌다. (주군: "이 범에 대한 어원을 정확하게 모르고 있다, 한 페이지로 정리")
 *
 *  ▸ 배치: Kedheon 메인(04 | 범 이야기)과 /about(02 | 범 이야기)이 같은 부품을 쓴다.
 *    제목·번호는 부모가 SectionHead 로 그리고, 이 부품은 몸통만 맡는다.
 *
 *  ▸ 디자인: 무박스 모노크롬. 문단은 1px 선으로만 나누고, 한 줄 정의만 인용(blockquote)로 세운다.
 *    빨강은 쓰지 않는다(먹색 #191f28 + 쿨그레이).
 */

type Lang = 'KR' | 'EN';

const COPY = {
  KR: {
    originLabel: '어원',
    origin:
      '범은 호랑이 한 종의 이름이 아닙니다. 호랑이 · 표범 · 시라소니 · 고양이를 한 식구로 아우르던 우리말이고, 민화에는 범과 표범을 나란히 그린 호표(虎豹) 도상으로 남았습니다. 그래서 네 앱의 얼굴은 서로 다른 종이 아니라, 같은 집안의 서로 다른 얼굴입니다.',
    guardianLabel: '수호신과 해학',
    guardian:
      '민화 속 범은 사람을 해치는 맹수가 아니라 집과 마을을 지키는 수호신(벽사)이었습니다. 까치와 마주 앉은 까치호랑이는 그 수호를 무서움이 아니라 해학과 친근함으로 그려 냈습니다. 무서워서 피하는 존재가 아니라, 곁에 두고 싶은 존재입니다.',
    lineLabel: '한 줄 정의',
    line: '범은 무섭기 때문에 지키는 것이 아니라, 곁에 있기 때문에 지킨다.',
    rolesLabel: '4대 범의 역할',
    roles: [
      {
        name: '수호자 범',
        app: 'Kedheon',
        role: '생태계 수호자 — 계정·원장·패스로 여섯 앱의 울타리를 지킵니다.',
        href: '/'
      },
      {
        name: '문지기 범',
        app: 'FactFilter',
        role: '루머와 가짜뉴스를 거르는 문지기 — 원문과 대조해 사실만 들입니다.',
        href: 'https://factfilter.kedheon.com'
      },
      {
        name: '안식처의 범',
        app: 'Hangang',
        role: '쉼과 일상의 안식처 — 낯선 도시의 첫 세 시간을 맡습니다.',
        href: 'https://hangang.kedheon.com'
      },
      {
        name: '암행어사 범',
        app: 'Civil',
        role: '부정과 생활 피해를 살피는 감찰관 — 시민의 목소리를 모아 1표로 세웁니다.',
        href: 'https://civil.kedheon.com'
      }
    ],
    close: '색도 복장도 다르지만 모두 범입니다. 곁에 있기 때문에 지킨다는 한 문장이 네 얼굴을 묶습니다.'
  },
  EN: {
    originLabel: 'The word',
    origin:
      '“Beom” is not the name of one species. It is the Korean word that gathered the tiger, the leopard, the lynx and the cat into one family, and it survives in minhwa paintings as the horo (虎豹) motif, where a tiger and a leopard sit side by side. The four app faces are not different species — they are different faces of one family.',
    guardianLabel: 'Guardian and humour',
    guardian:
      'In minhwa the beom is no man-eater; it is a guardian spirit (byeoksa) that keeps the house and the village. The magpie-and-tiger painting turns that guardianship into humour and closeness rather than fear. Not a creature to flee, but one to keep beside you.',
    lineLabel: 'In one line',
    line: 'The beom does not guard because it is fearsome — it guards because it stays beside you.',
    rolesLabel: 'The four beom',
    roles: [
      {
        name: 'Guardian Beom',
        app: 'Kedheon',
        role: 'Ecosystem guardian — account, ledger and pass fence in all six apps.',
        href: '/'
      },
      {
        name: 'Gatekeeper Beom',
        app: 'FactFilter',
        role: 'Gatekeeper of rumour — checks against primary sources and lets only facts in.',
        href: 'https://factfilter.kedheon.com'
      },
      {
        name: 'Beom of Rest',
        app: 'Hangang',
        role: 'A haven of rest and daily life — takes the first three hours in an unfamiliar city.',
        href: 'https://hangang.kedheon.com'
      },
      {
        name: 'Secret-Inspector Beom',
        app: 'Civil',
        role: 'Inspector of wrongdoing and everyday harm — gathers citizen voices into one vote.',
        href: 'https://civil.kedheon.com'
      }
    ],
    close:
      'Different colours, different dress, one family. One sentence holds the four faces together: it guards because it stays beside you.'
  }
} as const;

export default function BeomStory({ lang = 'KR', className = '' }: { lang?: Lang; className?: string }) {
  const t = COPY[lang];

  return (
    <section aria-label={t.lineLabel} className={`text-left ${className}`}>
      {/* 어원 · 수호신 — 1px 선으로만 나눈 두 문단 */}
      <dl className="divide-y divide-[#e5e8eb] border-t border-[#e5e8eb]">
        <div className="py-3">
          <dt className="t-tag font-bold text-[#191f28] uppercase tracking-wide">{t.originLabel}</dt>
          <dd className="t-body text-[#4e5968] leading-[1.7] break-keep mt-1">{t.origin}</dd>
        </div>
        <div className="py-3">
          <dt className="t-tag font-bold text-[#191f28] uppercase tracking-wide">{t.guardianLabel}</dt>
          <dd className="t-body text-[#4e5968] leading-[1.7] break-keep mt-1">{t.guardian}</dd>
        </div>
      </dl>

      {/* 한 줄 정의 — 이 페이지에서 유일하게 큰 글씨로 세우는 문장 */}
      <blockquote className="border-l-2 border-[#191f28] pl-3 py-2 my-3">
        <p className="t-tag text-[#6b7684] uppercase tracking-wide">{t.lineLabel}</p>
        <p className="text-[length:calc(16px*var(--pi-scale))] md:text-[length:calc(18px*var(--pi-scale))] font-bold leading-[1.5] text-[#191f28] mt-1 break-keep">
          “{t.line}”
        </p>
      </blockquote>

      {/* 4대 범 — 이름 · 앱 · 역할 한 줄. 앱 이름을 누르면 그 앱으로 간다. */}
      <p className="t-tag font-bold text-[#191f28] uppercase tracking-wide mt-4 mb-1">{t.rolesLabel}</p>
      <ul className="border-t border-[#e5e8eb] divide-y divide-[#e5e8eb]">
        {t.roles.map(r => (
          <li key={r.name} className="py-2.5">
            <a
              href={r.href}
              className="group flex items-start justify-between gap-3"
              {...(r.href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            >
              <span className="min-w-0">
                <span className="flex flex-wrap items-baseline gap-x-2">
                  <strong className="t-card font-bold text-[#191f28] break-keep">{r.name}</strong>
                  <span translate="no" className="notranslate t-tag font-mono uppercase text-[#6b7684]">
                    {r.app}
                  </span>
                </span>
                <span className="block t-tag text-[#4e5968] leading-[1.55] break-keep mt-0.5">{r.role}</span>
              </span>
              <span
                aria-hidden
                className="shrink-0 t-tag text-[#6b7684] group-hover:text-[#191f28] group-hover:translate-x-0.5 transition-all pt-1"
              >
                ↗
              </span>
            </a>
          </li>
        ))}
      </ul>

      <p className="t-tag text-[#6b7684] leading-[1.6] break-keep mt-3 border-t border-[#e5e8eb] pt-3">{t.close}</p>
    </section>
  );
}
