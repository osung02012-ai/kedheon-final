'use client';

import { useCallback, useEffect, useState } from 'react';
import { usePi } from './PiProvider';
import {
  loadCatalog,
  loadEntitlements,
  payProduct,
  type PayOutcome,
  type ReceiptGrantRow
} from '../lib/piPaymentClient';
import type { CatalogItem } from '../lib/payments/catalog';

/**
 * usePiPayment — 2~5단계 화면의 공통 결제 훅.
 *
 *   const { catalog, buy, last, entitlements } = usePiPayment('kedheon');
 *   await buy('mapae_3');
 *
 *  · 금액은 카탈로그(서버 상수)에서만 나온다.
 *  · 결제 후 상태는 **서버 검증 응답**(영수증·권한)으로 갱신한다 — 성공 표시를 콜백만으로 하지 않는다.
 *  · 미로그인은 Pi 지갑 인증 안내를 띄우고, 미판매 상품은 결제창을 열지 않는다.
 */
export function usePiPayment(app?: string) {
  const pi = usePi();
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [paymentsReady, setPaymentsReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [last, setLast] = useState<PayOutcome | null>(null);
  const [entitlements, setEntitlements] = useState<ReceiptGrantRow[]>([]);

  const refreshCatalog = useCallback(async () => {
    const res = await loadCatalog(app);
    setCatalog(res.items);
    setPaymentsReady(Boolean(res.paymentsReady));
    return res.items;
  }, [app]);

  const refreshEntitlements = useCallback(async () => {
    if (!pi.accessToken) {
      setEntitlements([]);
      return [];
    }
    const res = await loadEntitlements(pi.accessToken, { app });
    setEntitlements(res.entitlements);
    return res.entitlements;
  }, [app, pi.accessToken]);

  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  useEffect(() => {
    void refreshEntitlements();
  }, [refreshEntitlements]);

  const buy = useCallback(
    async (productId: string, metadata?: Record<string, unknown>, memo?: string): Promise<PayOutcome> => {
      setLoading(true);
      try {
        if (!pi.requireAuth(productId)) {
          const denied: PayOutcome = {
            ok: false,
            status: 'login_required',
            productId,
            message: 'π KYC 로그인이 필요합니다.'
          };
          setLast(denied);
          return denied;
        }
        const outcome = await payProduct({
          productId,
          accessToken: pi.accessToken,
          pay: pi.pay,
          metadata,
          memo,
          catalog
        });
        setLast(outcome);
        if (outcome.ok) await refreshEntitlements();
        return outcome;
      } finally {
        setLoading(false);
      }
    },
    [catalog, pi, refreshEntitlements]
  );

  return {
    catalog,
    paymentsReady,
    loading,
    last,
    entitlements,
    buy,
    refreshCatalog,
    refreshEntitlements,
    inPiBrowser: pi.inPiBrowser,
    authenticated: pi.authenticated
  };
}
