'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { usePi } from '../../components/PiProvider';
import { usePaywall, type PaywallEntitlement } from '../../components/Paywall';
import PassSheet from '../../components/PassSheet';
import { tr, type Lang, type L10 } from '../lib/i18n';

/**
 * SpotSaveButton — Hangang 장소 저장 버튼 (P1-3)
 *
 *  · 지금까지 저장 API(/api/hangang/bookmark)는 있었지만 누르는 화면이 없어 혜택이 죽어 있었다.
 *  · 저장은 Pi 로그인(KYC) 후에만. 무료 3곳, 패스는 무제한(서버 판정).
 *  · 4번째 저장에서 서버가 `entitlement.reason='limit'` 을 주면 맥락형 팝업 1회 → 1탭으로 패스 결제.
 *  · 이미 저장한 목록은 모듈 캐시로 한 번만 읽는다(스팟 84개가 각자 GET 하지 않는다).
 */

const L: Record<'save' | 'saved' | 'limitHint', L10> = {
  save: ['저장', 'Save', '收藏', '保存', 'Guardar', 'Lưu', 'Enregistrer', 'Salvar', 'Сохранить', 'Simpan'],
  saved: ['저장됨', 'Saved', '已收藏', '保存済み', 'Guardado', 'Đã lưu', 'Enregistré', 'Salvo', 'Сохранено', 'Tersimpan'],
  limitHint: [
    '무료 3곳 · 패스 무제한',
    '3 free · unlimited with Pass',
    '免费 3 处 · 通行证无限',
    '無料3件 · パス無制限',
    '3 gratis · ilimitado con pase',
    '3 miễn phí · không giới hạn với Pass',
    '3 gratuits · illimité avec le Pass',
    '3 grátis · ilimitado com Pass',
    '3 бесплатно · без лимита с Pass',
    '3 gratis · tanpa batas dengan Pass'
  ]
};

let savedCache: Set<string> | null = null;
let savedInflight: Promise<Set<string>> | null = null;
let savedToken: string | null = null;

async function loadSaved(token: string): Promise<Set<string>> {
  if (savedCache && savedToken === token) return savedCache;
  if (savedInflight) return savedInflight;
  savedInflight = (async () => {
    try {
      const res = await fetch('/api/hangang/bookmark', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store'
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; spotIds?: string[] } | null;
      savedCache = new Set(Array.isArray(data?.spotIds) ? data!.spotIds : []);
      savedToken = token;
    } catch {
      savedCache = savedCache ?? new Set();
    } finally {
      savedInflight = null;
    }
    return savedCache ?? new Set<string>();
  })();
  return savedInflight;
}

export default function SpotSaveButton({
  spotId,
  lang,
  className = ''
}: {
  spotId: string;
  lang: Lang;
  className?: string;
}) {
  const { accessToken } = usePi();
  const { show } = usePaywall();
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [hint, setHint] = useState(false);

  useEffect(() => {
    if (!accessToken) {
      setSaved(false);
      return;
    }
    let alive = true;
    void loadSaved(accessToken).then(set => {
      if (alive) setSaved(set.has(spotId));
    });
    return () => {
      alive = false;
    };
  }, [accessToken, spotId]);

  const toggle = useCallback(async () => {
    if (busy) return;
    if (!accessToken) {
      show(
        {
          key: 'hangang.saves.unlimited',
          allowed: false,
          reason: 'login',
          limit: 3,
          used: null,
          remaining: null,
          passExpiresAt: null
        },
        { onUpgrade: () => setSheetOpen(true) }
      );
      return;
    }
    setBusy(true);
    setHint(false);
    try {
      const res = await fetch('/api/hangang/bookmark', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ spotId })
      });
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; added?: boolean | null; limited?: boolean; entitlement?: PaywallEntitlement; error?: string }
        | null;

      if (data?.limited && data.entitlement) {
        setHint(true);
        show(data.entitlement, { onUpgrade: () => setSheetOpen(true) });
        return;
      }
      if (res.ok && data?.ok) {
        const next = Boolean(data.added);
        setSaved(next);
        if (savedCache) {
          if (next) savedCache.add(spotId);
          else savedCache.delete(spotId);
        }
      } else if (data?.error) {
        setHint(true);
      }
    } catch {
      setHint(true);
    } finally {
      setBusy(false);
    }
  }, [accessToken, busy, show, spotId]);

  return (
    <span className={`inline-flex items-center gap-1 shrink-0 ${className}`}>
      <button
        type="button"
        onClick={toggle}
        disabled={busy}
        aria-pressed={saved}
        aria-label={`${tr(L.save, lang)} · ${tr(L.limitHint, lang)}`}
        title={tr(L.limitHint, lang)}
        className={`t-tag px-2 py-1 rounded-md border transition-colors active:scale-95 ${
          saved
            ? 'border-[#191f28] text-[#191f28] font-bold bg-white'
            : 'border-[#e5e8eb] text-[#6b7684] hover:border-[#191f28] hover:text-[#191f28]'
        }`}
      >
        <span aria-hidden>{saved ? '★' : '☆'}</span> {saved ? tr(L.saved, lang) : tr(L.save, lang)}
      </button>
      {hint && <span className="t-tag text-[#6b7684]">{tr(L.limitHint, lang)}</span>}

      <PassSheet open={sheetOpen} onClose={() => setSheetOpen(false)} lang={lang} app="hangang" />
    </span>
  );
}
