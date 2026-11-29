import { NextResponse } from 'next/server';
import { rateLimit } from '../../../lib/rateLimit';
import { sbRpc, supabaseConfigured } from '../../../lib/supabaseAdmin';

/**
 * /api/wolnambbong/seed — 등급별 1일 1회 시드 · 테이블 MAX 한도
 *
 *  GET  ?device=<기기ID>
 *    → { ok, available, grade, seed, max, claimedToday, amount, at }
 *      grade  : 서버에 기록된 내 최고 왕좌 등급(0 = 미등급)
 *      seed   : 내 등급의 하루 시드 = 그 등급의 테이블 MAX 한도
 *      7(신) 150,000 · 6(전설) 125,000 · 5(타짜) 100,000 · 4(고수) 85,000
 *      3(승부사) 70,000 · 2(꾼) 60,000 · 1(풋내기)·미등급 50,000
 *
 *  POST { device } — 오늘의 시드 1회 지급
 *    → { ok, granted, amount, max, grade, at }
 *    · 하루 한 번만. 두 번째부터는 granted:false 로 오늘 지급분을 그대로 돌려준다
 *      (wnb_seed_grants 의 (device_id, day) 기본키가 최종 방어 — 서버 인스턴스가 여러 개여도 정확).
 *    · 지급은 '받은 기록'만 남긴다. 실제 보유 칩은 브라우저가 max(보유, 시드)로만 올린다
 *      (기존 보유금이 더 크면 깎지 않는다).
 *    · 파산 복구도 이 하루 1회 안에서만 — 무제한 리필은 없다. 우승으로 얻는 쿠폰은 별도.
 *
 *  - service_role 키는 서버에서만 쓰고 응답·로그로 내보내지 않는다.
 *  - 함수가 없으면(마이그레이션 전) available:false 로 끝나고 화면은 로컬 규칙으로 동작한다.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' } as const;

function json(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

function cleanDevice(v: unknown): string | null {
  const s = String(v ?? '').trim().toLowerCase();
  return /^[a-z0-9]{8,40}$/.test(s) ? s : null;
}

function isMissingObject(status: number, error: string | null): boolean {
  if (status === 404) return true;
  const m = (error || '').toLowerCase();
  return (
    m.includes('could not find the function') ||
    m.includes('does not exist') ||
    m.includes('schema cache') ||
    m.includes('pgrst202') ||
    m.includes('pgrst205')
  );
}

export async function GET(req: Request) {
  const device = cleanDevice(new URL(req.url).searchParams.get('device'));
  if (!device) return json({ ok: false, available: true, error: 'bad_device' }, 400);
  if (!supabaseConfigured()) return json({ ok: true, available: false, error: 'db_unconfigured' });

  const r = await sbRpc<Record<string, unknown>>('wnb_seed_state', { p_device: device });
  if (!r.ok) {
    return json({ ok: false, available: !isMissingObject(r.status, r.error), error: r.error });
  }
  const d = (r.data || {}) as Record<string, unknown>;
  if (d.ok === false) return json({ ok: false, available: true, error: String(d.error || 'bad_device') }, 400);
  return json({ ok: true, available: true, ...d });
}

export async function POST(req: Request) {
  const limiter = rateLimit('wnb-seed:' + (req.headers.get('x-forwarded-for') || 'local'), 20, 60_000);
  if (!limiter.ok) return json({ ok: false, error: 'too_many_requests', retry: limiter.retryAfterSeconds }, 429);

  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: 'bad_json' }, 400);
  }
  const device = cleanDevice(body.device);
  if (!device) return json({ ok: false, error: 'bad_device' }, 400);
  if (!supabaseConfigured()) return json({ ok: false, available: false, error: 'db_unconfigured' });

  const r = await sbRpc<Record<string, unknown>>('wnb_seed_claim', { p_device: device });
  if (!r.ok) {
    return json({ ok: false, available: !isMissingObject(r.status, r.error), error: r.error }, 503);
  }
  const d = (r.data || {}) as Record<string, unknown>;
  if (d.ok === false) return json({ ok: false, available: true, error: String(d.error || 'rejected') }, 400);
  return json({ ok: true, available: true, ...d });
}
