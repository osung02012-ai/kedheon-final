import { NextResponse } from 'next/server';
import { appIdFromRequest, paymentsReadyFor } from '../../../lib/piAppContext';
import { catalogFor } from '../../../lib/payments';
import { PASS_PRODUCT } from '../../../lib/passPlan';

/**
 * GET /api/pay/catalog — 지금 살 수 있는 상품과 가격(서버 상수)
 *
 *  · 화면은 이 응답의 금액을 **표시**만 한다. 실제 결제 금액은 검증 모듈이
 *    Pi 결제 원본과 다시 대조하므로, 클라이언트가 금액을 바꿔도 승인되지 않는다.
 *  · `sellable:false` 는 "결제 버튼을 그리지 말라"는 뜻이다(가격·개통 확정 전).
 *  · 개인정보·비밀값은 담지 않는다. `paymentsReady` 는 이 앱에서 실결제가 가능한지만 알린다.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' } as const;

export async function GET(req: Request) {
  const app = appIdFromRequest(req);
  const url = new URL(req.url);
  const stageParam = Number(url.searchParams.get('stage') || '');
  const stage = Number.isFinite(stageParam) && stageParam > 0 ? stageParam : null;

  const items = catalogFor(app)
    .filter(item => !stage || item.stage === stage)
    // 이 앱에서 실결제가 안 되면(서버 키·sandbox) 어떤 상품도 "지금 살 수 있음"이 아니다.
    .map(item => ({ ...item, sellable: item.sellable && paymentsReadyFor(app) }));

  return NextResponse.json(
    {
      ok: true,
      app,
      paymentsReady: paymentsReadyFor(app),
      passProductId: PASS_PRODUCT.id,
      passDays: PASS_PRODUCT.days,
      stage,
      items
    },
    { headers: NO_STORE }
  );
}
