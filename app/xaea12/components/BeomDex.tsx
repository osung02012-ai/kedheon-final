'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { usePiPayment } from '../../components/usePiPayment';
import { beomDeviceId } from '../lib/beomDevice';
import { loadLocalProgress, localInvest } from '../lib/beomLocal';
import {
  BEOM_SPECIES,
  BEOM_STAGES,
  DAILY_SHARD_CAP,
  EMPTY_PROGRESS,
  SPECIAL_QUOTA,
  chanceOf,
  dailyCapFor,
  dayKeyKst,
  leftShards,
  normalizeProgress,
  shardsOf,
  speciesOf,
  stageIdOf,
  stageIndexOf,
  toNextStage,
  type BeomProgress,
  type BeomStage
} from '../lib/beomDex';
import { dexText, fill, speciesNameOf, type DexKey } from '../lib/beomI18n';
import type { Lang } from '../lib/i18n';
import BeomSigil from './BeomSigil';

/* ------------------------------------------------------------------
 * 🐾 범 도감 (5단계)
 *
 *  · 조각은 **게임에서만** 쌓인다. 여기서는 모인 조각을 종 하나에 넣어 단계를 연다.
 *  · 서버 원장(/api/wolnambbong/beom)이 없으면 같은 규칙으로 **이 기기에** 기록하고
 *    그 사실을 배지로 밝힌다(500 으로 죽지도, 서버 기록인 척하지도 않는다).
 *  · 성장 가속권(1 π · 30일)은 이 화면에서 살 수 없을 때 이유를 그대로 보여 준다
 *    — 결제창을 열지 않고 "돈은 나가지 않습니다"를 말한다.
 *  · 왕좌(명예의 전당)는 이 컴포넌트가 건드리지 않는다(축 분리).
 * ------------------------------------------------------------------ */

interface GrowthInfo {
  productId: string;
  pricePi: number | null;
  days: number;
  active: boolean;
  passActive: boolean;
  passUntil: string | null;
  cap: number;
  sellable: boolean;
  blockedReason: 'inactive' | 'wrong_host' | 'payments_not_ready' | 'ledger_not_ready' | null;
  hostApp?: string;
}

interface DexResponse {
  ok?: boolean;
  available?: boolean;
  state?: unknown;
  growth?: GrowthInfo;
}

const STAGE_KEY = { baby: 'stageBaby', teen: 'stageTeen', adult: 'stageAdult' } as const;

export default function BeomDex({ lang, onToast }: { lang: Lang; onToast: (text: string) => void }) {
  const L = useCallback((key: DexKey) => dexText(key, lang), [lang]);
  const [mounted, setMounted] = useState(false);
  const [device, setDevice] = useState('');
  const [server, setServer] = useState<{ available: boolean; state: BeomProgress | null }>({
    available: false,
    state: null
  });
  const [local, setLocal] = useState<BeomProgress>(EMPTY_PROGRESS);
  const [growth, setGrowth] = useState<GrowthInfo | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [buying, setBuying] = useState(false);
  const pay = usePiPayment('xaea12');

  const cap = dailyCapFor(Boolean(growth?.passActive));
  const progress = server.available && server.state ? server.state : local;
  const byServer = server.available && Boolean(server.state);

  useEffect(() => {
    setMounted(true);
    const id = beomDeviceId();
    setDevice(id);
    try {
      setLocal(loadLocalProgress(window.localStorage, DAILY_SHARD_CAP));
    } catch {
      setLocal({ ...EMPTY_PROGRESS });
    }
  }, []);

  const refresh = useCallback(async (id: string) => {
    if (!id) return;
    try {
      const res = await fetch(`/api/wolnambbong/beom?device=${encodeURIComponent(id)}`, { cache: 'no-store' });
      const data = (await res.json().catch(() => null)) as DexResponse | null;
      if (!data || !data.ok) return;
      const available = data.available === true && data.state != null;
      setServer({
        available,
        state: available ? normalizeProgress(data.state, dailyCapFor(Boolean(data.growth?.passActive))) : null
      });
      if (data.growth) setGrowth(data.growth);
      if (!available) {
        try {
          setLocal(loadLocalProgress(window.localStorage, DAILY_SHARD_CAP));
        } catch {
          /* 저장소를 못 읽으면 지금 값 그대로 둔다 */
        }
      }
    } catch {
      /* 네트워크가 끊겨도 이 기기 기록으로 계속 쓸 수 있다 */
    }
  }, []);

  useEffect(() => {
    if (!device) return;
    void refresh(device);
  }, [device, refresh]);

  const buy = useCallback(async () => {
    if (buying || !growth?.sellable || !device) return;
    setBuying(true);
    try {
      const outcome = await pay.buy('wnb_growth', { device }, 'wnb_growth:30d');
      onToast(outcome.message);
      if (outcome.ok) await refresh(device);
    } finally {
      setBuying(false);
    }
  }, [buying, device, growth?.sellable, onToast, pay, refresh]);

  const left = leftShards(progress);
  const today = progress.day === dayKeyKst() ? progress.today : 0;
  const pickedInfo = picked ? speciesOf(picked) : null;
  const pickedShards = picked ? shardsOf(progress, picked) : 0;

  /* 선택한 종에 조각을 넣는다 — 서버가 있으면 서버가, 없으면 이 기기가 기록한다. */
  const investInto = useCallback(
    async (species: string, amount: number) => {
      if (busy || !device || amount <= 0) return;
      const info = speciesOf(species);
      if (!info) return;
      setBusy(true);
      try {
        if (byServer) {
          const res = await fetch('/api/wolnambbong/beom', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'invest', device, species, amount })
          });
          const data = (await res.json().catch(() => null)) as
            | {
                ok?: boolean;
                available?: boolean;
                gained?: number;
                awards?: { species: string; stage: string }[];
                state?: unknown;
              }
            | null;
          if (data?.ok && data.available && data.state) {
            setServer({ available: true, state: normalizeProgress(data.state, cap) });
            if (data.gained) onToast(fill(L('toastInvested'), { n: data.gained, name: speciesNameOf(info, lang) }));
            for (const award of data.awards ?? []) {
              const won = speciesOf(award.species);
              if (won) onToast(fill(L('toastAward'), { name: speciesNameOf(won, lang) }));
            }
            return;
          }
          if (data?.ok && data.available === false) {
            // 원장이 사라진 경우 — 이 기기로 이어서 기록한다.
            setServer({ available: false, state: null });
          }
        }
        const out = localInvest(window.localStorage, species, amount, DAILY_SHARD_CAP);
        setLocal(out.progress);
        if (out.gained) onToast(fill(L('toastInvested'), { n: out.gained, name: speciesNameOf(info, lang) }));
      } catch {
        onToast(L('toastNoShards'));
      } finally {
        setBusy(false);
      }
    },
    [busy, cap, byServer, device, lang, onToast, L]
  );

  if (!mounted) {
    return <div className="mt-3 h-24 rounded-2xl border border-neutral-200 bg-white" aria-hidden="true" />;
  }

  const pct = (n: number, of: number) => Math.min(100, Math.round((n / Math.max(1, of)) * 100));

  return (
    <div className="mt-1 bg-white border border-neutral-200 rounded-2xl p-3 md:p-4 text-left">
      {/* ── 조각 요약 ─────────────────────────────────────────── */}
      <div className="flex items-end justify-between gap-2">
        <div className="min-w-0">
          <p className="t-tag uppercase text-gray-400">🐾 {L('shard')}</p>
          <p translate="no" className="notranslate text-black text-[length:var(--t-stat)] font-black leading-none mt-1">
            {left}
          </p>
          <p translate="no" className="notranslate t-tag text-neutral-500 mt-1">
            {fill(L('left'), { n: left })} · {fill(L('total'), { n: progress.total })}
          </p>
        </div>
        <div className="text-right shrink-0">
          <span
            className={`inline-block t-tag rounded-full px-2 py-0.5 border ${
              byServer ? 'border-neutral-900 text-black' : 'border-neutral-300 text-neutral-500'
            }`}
          >
            {byServer ? L('serverTag') : L('localTag')}
          </span>
          <p translate="no" className="notranslate t-tag text-neutral-500 mt-1">
            {fill(L('today'), { n: today, cap })}
          </p>
        </div>
      </div>

      {/* 오늘 상한 진행 */}
      <div className="mt-2 h-1.5 w-full bg-neutral-100 rounded-full overflow-hidden" aria-hidden="true">
        <div className="h-full rounded-full bg-black transition-all" style={{ width: `${pct(today, cap)}%` }} />
      </div>

      <p className="t-tag text-neutral-500 mt-2">{L('rules')}</p>
      <p className="t-tag text-neutral-400 mt-0.5">{L('passCap')}</p>

      {/* ── 성장 가속권 (1 π · 30일) ───────────────────────────── */}
      <div className="mt-3 pt-3 border-t border-neutral-200">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-black t-card">{L('growthTitle')}</p>
            <p className="t-tag text-neutral-500 mt-0.5">{L('growthWhat')}</p>
          </div>
          {growth?.pricePi != null && (
            <span translate="no" className="notranslate shrink-0 t-tag font-black bg-neutral-100 border border-neutral-200 rounded px-1.5 py-0.5">
              {growth.pricePi} π
            </span>
          )}
        </div>

        {growth?.passActive ? (
          <p className="mt-2 bg-neutral-50 border border-neutral-200 rounded-lg px-2.5 py-2 t-tag text-black">
            ✓ {fill(L('growthActive'), { date: (growth.passUntil || '').slice(0, 10) || '—' })}
          </p>
        ) : growth?.sellable ? (
          <button
            type="button"
            onClick={buy}
            disabled={buying}
            className="w-full mt-2 bg-[#dc2626] hover:bg-black disabled:bg-neutral-300 text-white t-btn px-3 py-2.5 rounded-lg transition-all active:scale-95"
          >
            {fill(L('growthBuy'), { n: growth.pricePi ?? 1 })}
            {!pay.authenticated ? ' 🔒' : ''}
            {buying ? ' …' : ''}
          </button>
        ) : (
          <p className="mt-2 bg-neutral-50 border border-dashed border-neutral-300 rounded-lg px-2.5 py-2 t-tag text-neutral-600">
            {growth?.blockedReason === 'wrong_host'
              ? L('growthWrongHost')
              : growth?.blockedReason === 'payments_not_ready'
                ? L('growthPayPending')
                : growth?.blockedReason === 'ledger_not_ready'
                  ? L('growthLedgerPending')
                  : L('growthNotReady')}
          </p>
        )}
      </div>

      {/* ── 9종 도감 ─────────────────────────────────────────── */}
      <div className="mt-3 pt-3 border-t border-neutral-200">
        <p className="t-tag text-neutral-500">{L('pick')}</p>
        <div className="grid grid-cols-3 gap-1.5 mt-1.5">
          {BEOM_SPECIES.map(sp => {
            const n = shardsOf(progress, sp.id);
            const stage = sp.special ? null : stageIdOf(n);
            const owned = Boolean(progress.specials[sp.id]);
            const nextAt = toNextStage(n);
            const active = picked === sp.id;
            return (
              <button
                key={sp.id}
                type="button"
                onClick={() => setPicked(active ? null : sp.id)}
                aria-pressed={active}
                className={`text-left rounded-xl border p-1.5 transition-colors ${
                  active ? 'border-neutral-900 bg-neutral-50' : 'border-neutral-200 hover:border-neutral-400'
                }`}
              >
                <div className="flex justify-center">
                  {sp.special ? (
                    <BeomSigil
                      species={sp}
                      stage={(progress.specials[sp.id]?.stage as BeomStage) || 'adult'}
                      size={46}
                      dim={!owned}
                      label={speciesNameOf(sp, lang)}
                    />
                  ) : (
                    <BeomSigil species={sp} stage={stage || 'baby'} size={46} label={speciesNameOf(sp, lang)} />
                  )}
                </div>
                <p className="t-tag font-bold text-black truncate mt-1">{speciesNameOf(sp, lang)}</p>
                {sp.special ? (
                  <p className="t-tag text-neutral-400 truncate">
                    {owned ? L(STAGE_KEY[(progress.specials[sp.id]?.stage as BeomStage) || 'adult']) : L('locked')}
                  </p>
                ) : (
                  <>
                    <div className="mt-1 h-1 w-full bg-neutral-100 rounded-full overflow-hidden" aria-hidden="true">
                      <div
                        className="h-full rounded-full bg-[#dc2626]"
                        style={{ width: `${pct(n, BEOM_STAGES[2].at)}%` }}
                      />
                    </div>
                    <p translate="no" className="notranslate t-tag text-neutral-400 mt-0.5 truncate">
                      {n}/{nextAt ? BEOM_STAGES[stageIndexOf(n) + 1]?.at : BEOM_STAGES[2].at}
                    </p>
                  </>
                )}
              </button>
            );
          })}
        </div>

        {/* 선택한 범 — 단계 3장 + 조각 넣기 */}
        {pickedInfo && !pickedInfo.special && (
          <div className="mt-2 border border-neutral-200 rounded-xl p-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-black t-card">{speciesNameOf(pickedInfo, lang)}</p>
                <p className="t-tag text-neutral-500 mt-0.5">
                  {lang === 'KR' ? pickedInfo.lore.ko : pickedInfo.lore.en}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPicked(null)}
                aria-label="close"
                className="shrink-0 w-7 h-7 rounded-full bg-neutral-100 text-neutral-600 t-tag hover:bg-neutral-200"
              >
                ✕
              </button>
            </div>

            <div className="flex items-end justify-between gap-1 mt-2">
              {BEOM_STAGES.map((st, i) => {
                const open = stageIndexOf(pickedShards) >= i;
                return (
                  <div key={st.id} className="flex-1 flex flex-col items-center gap-1">
                    <BeomSigil species={pickedInfo} stage={st.id} size={62} dim={!open} label={`${speciesNameOf(pickedInfo, lang)} ${L(STAGE_KEY[st.id])}`} />
                    <span className={`t-tag ${open ? 'text-black' : 'text-neutral-400'}`}>{L(STAGE_KEY[st.id])}</span>
                    <span translate="no" className="notranslate t-tag text-neutral-400">
                      {st.at}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 mt-2">
              <p translate="no" className="notranslate t-tag text-neutral-500">
                {pickedShards} / {BEOM_STAGES[2].at}
              </p>
              <p translate="no" className="notranslate t-tag text-neutral-400">
                {toNextStage(pickedShards) > 0 ? `+${toNextStage(pickedShards)} →` : '✓'}
              </p>
            </div>

            <div className="flex gap-1.5 mt-2">
              {[10, 30, left].filter((v, i, arr) => v > 0 && arr.indexOf(v) === i).map((v, i) => (
                <button
                  key={`${v}-${i}`}
                  type="button"
                  disabled={busy || left <= 0}
                  onClick={() => {
                    // 넣는 양은 남은 조각까지 — 서버·로컬 모두 남은 조각에서 잘린다.
                    const spot = speciesOf(pickedInfo.id);
                    if (!spot) return;
                    void investInto(spot.id, Math.min(v, left));
                  }}
                  className={`flex-1 min-h-[40px] rounded-lg t-btn border transition-all active:scale-95 disabled:opacity-40 ${
                    i === 0 ? 'bg-black text-white border-black' : 'bg-white text-black border-neutral-300 hover:border-black'
                  }`}
                >
                  {v === left ? L('investAll') : `+${v}`}
                </button>
              ))}
            </div>
            <p className="t-tag text-neutral-400 mt-2">{L('investNote')}</p>
          </div>
        )}
      </div>

      {/* ── 특별 범 확률표 ───────────────────────────────────── */}
      <div className="mt-3 pt-3 border-t border-neutral-200">
        <p className="text-black t-card">{L('specialTitle')}</p>
        <p className="t-tag text-neutral-500 mt-0.5">{L('specialDesc')}</p>

        <table className="w-full mt-2 border-collapse t-tag">
          <thead>
            <tr className="text-neutral-400">
              <th className="text-left font-normal py-1 border-b border-neutral-200">{L('colStage')}</th>
              <th className="text-right font-normal py-1 border-b border-neutral-200">
                {speciesOf('red_beom') ? speciesNameOf(speciesOf('red_beom')!, lang) : 'Red Beom'}
              </th>
              <th className="text-right font-normal py-1 border-b border-neutral-200">
                {speciesOf('blue_tiger') ? speciesNameOf(speciesOf('blue_tiger')!, lang) : 'Blue Tiger'}
              </th>
              <th className="text-right font-normal py-1 border-b border-neutral-200">{L('colNone')}</th>
            </tr>
          </thead>
          <tbody>
            {(['teen', 'adult'] as const).map(at => {
              const c = chanceOf(at);
              return (
                <tr key={at} className="text-black">
                  <td className="py-1 border-b border-neutral-100">
                    {L(STAGE_KEY[at])} · {BEOM_STAGES[at === 'teen' ? 1 : 2].at}
                  </td>
                  <td translate="no" className="notranslate text-right py-1 border-b border-neutral-100">
                    {Math.round(c.red * 100)}%
                  </td>
                  <td translate="no" className="notranslate text-right py-1 border-b border-neutral-100">
                    {Math.round(c.blue * 100)}%
                  </td>
                  <td translate="no" className="notranslate text-right py-1 border-b border-neutral-100 text-neutral-400">
                    {Math.round(c.none * 100)}%
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <p translate="no" className="notranslate t-tag text-neutral-500 mt-1.5">
          {fill(L('quotaLine'), { r: SPECIAL_QUOTA.red_beom, b: SPECIAL_QUOTA.blue_tiger })}
        </p>
        {!byServer && <p className="t-tag text-neutral-400 mt-1">{L('specialLocal')}</p>}
      </div>

      {/* ── 고지 ─────────────────────────────────────────────── */}
      <p className="t-tag text-neutral-500 mt-3 border-l-2 border-neutral-300 pl-2 leading-[1.55] break-keep">
        {L('shardNote')}
      </p>
      <p className="t-tag text-neutral-400 mt-1 leading-[1.55] break-keep">{L('throneLine')}</p>
    </div>
  );
}

