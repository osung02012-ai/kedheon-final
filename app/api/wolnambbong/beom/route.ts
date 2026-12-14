import { NextResponse } from 'next/server';
import { rateLimit } from '../../../lib/rateLimit';
import { sbRpc, sbSelect, supabaseConfigured } from '../../../lib/supabaseAdmin';
import { appIdFromRequest, paymentsReadyFor } from '../../../lib/piAppContext';
import { productOf } from '../../../lib/registry';
import { entitlementsReady } from '../../../lib/payments';
import {
  BEOM_SPECIES,
  BEOM_STAGES,
  DAILY_SHARD_CAP,
  DEX_VERSION,
  INVESTABLE_SPECIES,
  PASS_DAILY_SHARD_CAP,
  SHARD_RULES,
  SPECIAL_QUOTA,
  SPECIAL_ROLLS,
  chanceOf,
  dailyCapFor,
  dayKeyKst,
  isInvestable,
  normalizeProgress,
  seasonKeyKst,
  shardForHand,
  type BeomHandResult
} from '../../../xaea12/lib/beomDex';

/**
 * /api/wolnambbong/beom — 범 도감 원장(조각 적립·투자) + 성장 가속 상품 상태
 *
 *  GET  ?device=<기기ID>
 *    → { ok, available, device, dex, state, growth }
 *      available : 서버 원장(wnb_beom)을 쓸 수 있는가. false 면 화면은 **이 기기 저장소**로
 *                  같은 규칙을 적용한다(마이그레이션 전에도 500 없이 도감이 동작).
 *      state     : { day, today, cap, total, spent, left, species, specials }
 *      growth    : 성장 가속권(wnb_growth 1 π · 30일) — 지금 이 화면에서 살 수 있는지와 이유
 *
 *  POST { action:'earn', device, result:'win'|'loss'|'pass', ado?, mode? }
 *    → 조각은 **서버가 계산한다**(클라이언트가 보낸 숫자를 믿지 않는다).
 *      하루 상한(20 / 가속권 30)은 DB 안에서 다시 잘린다.
 *      { ok, available:true, added, state }
 *      { ok, available:false, local:true, shards } ← 원장 미준비: 화면이 이 기기에 적립
 *
 *  POST { action:'invest', device, species, amount }
 *    → 남은 조각 안에서만 넣는다. 특별 범(붉은 범·청색 호랑이)은 넣을 수 없다.
 *      단계가 새로 열리면 DB 가 특별 범 추첨을 하고 awards 로 돌려준다.
 *
 *  · 왕좌·랭킹(board)은 이 라우트와 무관하다 — 조각·결제는 승률·등급에 닿지 않는다.
 *  · 환금성 없음: 조각은 무료 활동 기록이고 현금·코인·토큰으로 바꿀 수 없다.
 *  · service_role 키는 서버에서만 쓰고 응답·로그로 내보내지 않는다.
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

/** 화면·API·테스트가 같은 숫자를 보게 하는 공개용 요약(비밀값 없음) */
function dexPayload() {
  return {
    version: DEX_VERSION,
    dailyCap: DAILY_SHARD_CAP,
    passCap: PASS_DAILY_SHARD_CAP,
    shards: SHARD_RULES,
    stages: BEOM_STAGES,
    investable: INVESTABLE_SPECIES,
    species: BEOM_SPECIES.map(s => ({ id: s.id, special: s.special })),
    specials: {
      quota: SPECIAL_QUOTA,
      rolls: SPECIAL_ROLLS,
      table: [
        { at: 'teen', ...chanceOf('teen') },
        { at: 'adult', ...chanceOf('adult') }
      ]
    }
  };
}

/** 성장 가속권(wnb.growth)이 이 기기에 살아 있는가 — 결제 때 scope=device 로 남는다 */
async function passFor(device: string): Promise<{ active: boolean; until: string | null }> {
  if (!supabaseConfigured() || !device) return { active: false, until: null };
  const res = await sbSelect<{ status: string | null; expires_at: string | null }>(
    'user_entitlements',
    `select=status,expires_at&entitlement_key=eq.wnb.growth&scope=eq.${encodeURIComponent(device)}&limit=5`
  );
  if (!res.ok) return { active: false, until: null };
  const now = Date.now();
  const live = (res.data ?? []).filter(row => {
    if (row.status && row.status !== 'active') return false;
    if (!row.expires_at) return true;
    const t = Date.parse(row.expires_at);
    return Number.isFinite(t) && t > now;
  });
  const until = live
    .map(row => row.expires_at)
    .filter((v): v is string => typeof v === 'string' && v.length > 0)
    .sort()
    .pop();
  return { active: live.length > 0, until: until ?? null };
}

interface LedgerState {
  available: boolean;
  state: ReturnType<typeof normalizeProgress> | null;
  error: string | null;
  awards: { species: string; stage: string }[];
  added?: number;
  gained?: number;
  reason?: string;
}

/** DB 원장 호출 — 마이그레이션 전이면 available:false 로만 답한다(500 없음). */
async function callLedger(args: {
  device: string;
  action: 'state' | 'earn' | 'invest';
  amount?: number;
  species?: string | null;
  day?: string | null;
  cap?: number;
  season?: string | null;
}): Promise<LedgerState> {
  const empty: LedgerState = { available: false, state: null, error: null, awards: [] };
  if (!supabaseConfigured()) return empty;

  const res = await sbRpc<Record<string, unknown>>('wnb_beom', {
    p_device: args.device,
    p_action: args.action,
    p_amount: Math.max(0, Math.floor(Number(args.amount) || 0)),
    p_species: args.species ?? null,
    p_day: args.day ?? null,
    p_cap: Math.max(1, Math.floor(Number(args.cap) || DAILY_SHARD_CAP)),
    p_season: args.season ?? null
  });
  if (!res.ok) {
    const missing = isMissingObject(res.status, res.error);
    if (!missing) console.error('[wnb/beom] ledger failed', { status: res.status, error: res.error });
    return { ...empty, error: missing ? 'db_not_ready' : res.error ?? 'db_error' };
  }

  const data = (res.data || {}) as Record<string, unknown>;
  if (data.ok === false) {
    return { ...empty, available: true, error: String(data.error || 'rejected') };
  }
  const state = normalizeProgress(data.state, args.cap ?? DAILY_SHARD_CAP);
  const awards = Array.isArray(data.awards)
    ? (data.awards as Record<string, unknown>[]).map(a => ({
        species: String(a.species || ''),
        stage: String(a.stage || '')
      }))
    : [];
  return {
    available: true,
    state,
    error: null,
    awards,
    added: Number(data.added) || 0,
    gained: Number(data.gained) || 0,
    reason: typeof data.reason === 'string' ? data.reason : undefined
  };
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const device = cleanDevice(url.searchParams.get('device'));
  const hostApp = appIdFromRequest(req);

  const pass = device ? await passFor(device) : { active: false, until: null };
  const cap = dailyCapFor(pass.active);
  const ledger = device ? await callLedger({ device, action: 'state', day: dayKeyKst(), cap }) : null;

  /* 성장 가속권 — 결제가 실제로 통할 수 있는 자리인지까지 본다.
     승인은 요청 호스트의 앱 키로 이뤄지므로(xaea12 전용 키), 본도메인 화면에서는
     상품이 xaea12 소속이라는 이유로 승인이 거부된다 — 그래서 wrong_host 를 먼저 본다. */
  const product = productOf('wnb_growth');
  const pricePi = product && typeof product.pricePi === 'number' ? product.pricePi : null;
  let blockedReason: 'inactive' | 'wrong_host' | 'payments_not_ready' | 'ledger_not_ready' | null = null;
  if (!product || !product.active) blockedReason = 'inactive';
  else if (hostApp !== 'xaea12') blockedReason = 'wrong_host';
  else if (!paymentsReadyFor('xaea12')) blockedReason = 'payments_not_ready';
  else if ((await entitlementsReady()).state !== 'ready') blockedReason = 'ledger_not_ready';

  return json({
    ok: true,
    device,
    available: Boolean(ledger?.available),
    day: dayKeyKst(),
    season: seasonKeyKst(),
    dex: dexPayload(),
    state: ledger?.state ?? null,
    growth: {
      productId: 'wnb_growth',
      pricePi,
      days: product?.grant?.days ?? 30,
      active: Boolean(product?.active),
      passActive: pass.active,
      passUntil: pass.until,
      cap,
      sellable: blockedReason === null,
      blockedReason,
      hostApp
    }
  });
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return json({ ok: false, error: 'bad_body' }, 400);

  const device = cleanDevice(body.device);
  if (!device) return json({ ok: false, error: 'device_invalid' }, 400);

  const limited = rateLimit(`wnb-beom:${device}`, 30, 60_000);
  if (!limited.ok) {
    return json({ ok: false, error: 'too_many_requests', retryAfter: limited.retryAfterSeconds }, 429);
  }

  const action = String(body.action || '');
  const pass = await passFor(device);
  const cap = dailyCapFor(pass.active);

  if (action === 'earn') {
    const result = String(body.result || '') as BeomHandResult;
    if (!['win', 'loss', 'pass'].includes(result)) return json({ ok: false, error: 'result_invalid' }, 400);
    const shards = shardForHand({ result, ado: body.ado === true });
    if (shards <= 0) return json({ ok: true, added: 0, available: false }, 200);

    const ledger = await callLedger({
      device,
      action: 'earn',
      amount: shards,
      day: dayKeyKst(),
      cap
    });
    if (!ledger.available || !ledger.state) {
      /* 원장 미준비 — 화면이 이 기기에 같은 규칙으로 적립한다(돈·권한과 무관) */
      return json({ ok: true, available: false, local: true, shards, cap, day: dayKeyKst() }, 200);
    }
    return json({
      ok: true,
      available: true,
      added: ledger.added ?? 0,
      reason: ledger.reason ?? null,
      cap,
      state: ledger.state
    });
  }

  if (action === 'invest') {
    const species = String(body.species || '');
    if (!isInvestable(species)) return json({ ok: false, error: 'species_invalid' }, 400);
    const amount = Math.floor(Number(body.amount) || 0);
    if (amount <= 0) return json({ ok: false, error: 'amount_invalid' }, 400);

    const ledger = await callLedger({
      device,
      action: 'invest',
      amount,
      species,
      day: dayKeyKst(),
      cap,
      season: seasonKeyKst()
    });
    if (!ledger.available || !ledger.state) {
      return json({ ok: true, available: false, local: true, requested: amount, cap }, 200);
    }
    return json({
      ok: true,
      available: true,
      gained: ledger.gained ?? 0,
      awards: ledger.awards,
      reason: ledger.reason ?? null,
      state: ledger.state
    });
  }

  return json({ ok: false, error: 'action_invalid' }, 400);
}
