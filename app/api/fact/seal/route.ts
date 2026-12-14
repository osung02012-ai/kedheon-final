import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { rateLimit } from '../../../lib/rateLimit';
import { bearerToken, readJson, verifyPiAccessToken } from '../../../lib/piServerAuth';
import { sbFetch, sbSelect, sbUpdate, supabaseConfigured } from '../../../lib/supabaseAdmin';
import { kstTicket, kstStamp } from '../../../lib/factTicket';
import { consumeCredit, countCredits, findCredit, type CreditRow } from '../../../lib/factPayServer';
import {
  FACT_ENTITLEMENT,
  FACT_PRICE_PI,
  FACT_PRODUCT,
  SEAL_FREE_DAILY_CAP,
  creditKeyValid,
  sealQuotaOf,
  sealRouteOf
} from '../../../factfilter/lib/factPay';

/**
 * /api/fact/seal — FactFilter 공익제보 증거 봉인 (진짜 SHA-256)
 *
 *  POST { text, sha256, country, seal? }  Authorization: Bearer <Pi accessToken>
 *    · 브라우저가 Web Crypto(`crypto.subtle.digest('SHA-256')`)로 계산한 `0x…` 지문을 받아,
 *      서버가 같은 원문으로 다시 계산해 두 값이 일치할 때만 봉인을 기록한다(위조·오타 차단).
 *    · 저장하는 것은 지문·바이트 길이·국가·시각·접수번호뿐이다. 증거 원문은 저장하지 않는다.
 *    · 반환: { ok, hash, ticket: 'FFS-YYMMDD-0001', country, size, at, paid, remaining }
 *    · 남용 방지: IP 분당 10회 + 같은 uid 분당 6회(메모리), 같은 uid 15초 쿨타임·하루 100건(DB).
 *  - 예전 화면의 `Math.random()` 가짜 해시를 대신한다. 실패하면 실패로 끝나고 가짜 값을 만들지 않는다.
 *
 *  4단계 — 무료 한도(하루 100건)를 넘긴 1건은 유료 크레딧(`factfilter_seal` 0.5 π)으로만 기록한다.
 *    · 무료 한도가 남아 있으면 **결제도 크레딧 소모도 없다**(이중 과금 없음 — 먼저 무료를 쓴다).
 *    · `seal` 은 구매할 때 metadata 로 넘긴 크레딧 열쇠다. 서버는 그 열쇠의 살아 있는 행을
 *      uid 로 찾아 compare-and-set 으로 소모하고, 봉인 기록이 실패하면 되돌린다.
 *    · 열쇠가 없거나 크레딧이 없으면 402 + `payable:true` 로 알린다(화면이 결제를 권한다).
 *
 *  GET — 오늘 무료 한도 사용량·남은 수·쿨타임·보유 크레딧(로그인 시). 화면은 이 값으로
 *    "무료로 지금 봉인" 인지 "0.5 π 추가 봉인" 인지 사실대로 그린다.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' } as const;
const TEXT_MAX = 20000;
const DAILY_CAP = SEAL_FREE_DAILY_CAP;
const COOLDOWN_SECONDS = 15;
const SHA_RE = /^0x[0-9a-f]{64}$/;

function json(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

function clientIp(req: Request): string {
  return (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local';
}

function cleanCountry(v: unknown): string {
  const code = String(v ?? '').trim().toUpperCase().slice(0, 8);
  return /^[A-Z]{2,8}$/.test(code) ? code : 'GLOBAL';
}

function isMissingTable(status: number, error: string | null): boolean {
  if (status === 404) return true;
  const m = (error || '').toLowerCase();
  return m.includes('does not exist') || m.includes('schema cache') || m.includes('pgrst205');
}

interface SealRow {
  id: number;
  ticket: string | null;
  sha256: string;
  size_bytes: number | null;
  country: string | null;
}

/** 오늘(24시간) 이 uid 의 봉인 수 — 쿨타임·한도 판정에 쓴다. */
async function usageToday(uid: string): Promise<{ ok: boolean; used: number; lastAt: string | null }> {
  const since = encodeURIComponent(new Date(Date.now() - 24 * 3600 * 1000).toISOString());
  const rows = await sbSelect<{ id: number; created_at: string | null }>(
    'fact_evidence_seals',
    `select=id,created_at&uid=eq.${encodeURIComponent(uid)}&created_at=gte.${since}&order=created_at.desc&limit=${DAILY_CAP + 5}`
  );
  if (!rows.ok) return { ok: false, used: 0, lastAt: null };
  const list = rows.data ?? [];
  return { ok: true, used: list.length, lastAt: list[0]?.created_at ?? null };
}

function cooldownRemainingOf(lastAt: string | null): number {
  if (!lastAt) return 0;
  const t = Date.parse(lastAt);
  if (!Number.isFinite(t)) return 0;
  const elapsed = (Date.now() - t) / 1000;
  return elapsed >= COOLDOWN_SECONDS ? 0 : Math.ceil(COOLDOWN_SECONDS - elapsed);
}

/** GET — 오늘 무료 한도·보유 크레딧. 로그인하지 않으면 한도 값만 알려 준다. */
export async function GET(req: Request) {
  const limited = rateLimit(`factseal:get:${clientIp(req)}`, 120, 60_000);
  if (!limited.ok) return json({ ok: false, error: 'too_many_requests', retry: limited.retryAfterSeconds }, 429);

  const base = {
    ok: true,
    cap: DAILY_CAP,
    cooldownSeconds: COOLDOWN_SECONDS,
    productId: FACT_PRODUCT.seal,
    pricePi: FACT_PRICE_PI.seal
  };

  if (!supabaseConfigured()) {
    return json({ ...base, db: 'unconfigured', authenticated: false, used: null, remaining: null, credits: null, route: null });
  }

  const token = bearerToken(req);
  const verified = token ? await verifyPiAccessToken(token) : null;
  if (!verified || !verified.ok) {
    return json({ ...base, db: 'ready', authenticated: false, used: null, remaining: null, credits: null, route: null });
  }

  const { uid } = verified.user;
  const usage = await usageToday(uid);
  if (!usage.ok) {
    return json({ ...base, db: 'not_ready', authenticated: true, used: null, remaining: null, credits: null, route: null });
  }

  const credits = await countCredits(uid, FACT_ENTITLEMENT.seal);
  const quota = sealQuotaOf(usage.used, DAILY_CAP);
  return json({
    ...base,
    db: 'ready',
    authenticated: true,
    used: quota.used,
    remaining: quota.remaining,
    credits: credits.available ? credits.count : null,
    ledger: credits.available ? 'ready' : 'not_ready',
    cooldownRemaining: cooldownRemainingOf(usage.lastAt),
    route: sealRouteOf({ used: quota.used, cap: DAILY_CAP, credits: credits.available ? credits.count : 0 })
  });
}

export async function POST(req: Request) {
  const ipLimited = rateLimit(`factseal:ip:${clientIp(req)}`, 10, 60_000);
  if (!ipLimited.ok) return json({ ok: false, error: 'too_many_requests', retry: ipLimited.retryAfterSeconds }, 429);

  const token = bearerToken(req);
  if (!token) return json({ ok: false, error: 'unauthorized' }, 401);

  const verified = await verifyPiAccessToken(token);
  if (!verified.ok) return json({ ok: false, error: 'unauthorized', detail: verified.error }, verified.status);
  const { uid, username } = verified.user;

  const uidLimited = rateLimit(`factseal:uid:${uid}`, 6, 60_000);
  if (!uidLimited.ok) return json({ ok: false, error: 'too_many_requests', retry: uidLimited.retryAfterSeconds }, 429);

  const input = await readJson(req);
  const text = typeof input.text === 'string' ? input.text : '';
  const claimed = String(input.sha256 ?? '').trim().toLowerCase();
  const country = cleanCountry(input.country);
  const creditKey = creditKeyValid(input.seal) ? String(input.seal).trim() : '';

  if (!text.trim()) return json({ ok: false, error: 'text_required' }, 400);
  if (text.length > TEXT_MAX) return json({ ok: false, error: 'text_too_long', max: TEXT_MAX }, 413);
  if (claimed && !SHA_RE.test(claimed)) return json({ ok: false, error: 'hash_invalid' }, 400);

  const bytes = Buffer.from(text, 'utf8');
  const hash = `0x${createHash('sha256').update(bytes).digest('hex')}`;

  // 브라우저가 보낸 지문과 서버 계산값이 다르면 봉인하지 않는다.
  if (claimed && claimed !== hash) return json({ ok: false, error: 'hash_mismatch', hash }, 409);

  if (!supabaseConfigured()) return json({ ok: false, error: 'db_unconfigured' }, 503);

  const now = Date.now();
  const userFilter = `uid=eq.${encodeURIComponent(uid)}`;
  const since = (msAgo: number) => encodeURIComponent(new Date(now - msAgo).toISOString());

  const recent = await sbSelect<{ id: number }>(
    'fact_evidence_seals',
    `select=id&${userFilter}&created_at=gte.${since(COOLDOWN_SECONDS * 1000)}&limit=1`
  );
  if (!recent.ok && isMissingTable(recent.status, recent.error)) return json({ ok: false, error: 'db_not_ready' }, 503);
  if (recent.ok && (recent.data ?? []).length > 0) return json({ ok: false, error: 'cooldown', retry: COOLDOWN_SECONDS, hash }, 429);

  const today = await sbSelect<{ id: number }>(
    'fact_evidence_seals',
    `select=id&${userFilter}&created_at=gte.${since(24 * 3600 * 1000)}&limit=${DAILY_CAP + 5}`
  );
  const used = (today.data ?? []).length;
  const overLimit = today.ok && used >= DAILY_CAP;

  /** 한도를 넘었을 때만 크레딧을 본다. 남아 있으면 유료 1건, 없으면 결제를 권한다. */
  let paidCredit: CreditRow | null = null;
  if (overLimit) {
    if (!creditKey) {
      return json(
        {
          ok: false,
          error: 'daily_limit',
          used,
          cap: DAILY_CAP,
          payable: true,
          productId: FACT_PRODUCT.seal,
          pricePi: FACT_PRICE_PI.seal,
          hash
        },
        402
      );
    }
    const found = await findCredit(uid, FACT_ENTITLEMENT.seal, creditKey);
    if (!found.available) {
      return json({ ok: false, error: 'ledger_not_ready', hash }, 503);
    }
    if (!found.credit) {
      // 결제는 됐는데 이 열쇠의 크레딧이 없다 — 새로 쓰지 않고 사실대로 알린다.
      return json(
        {
          ok: false,
          error: 'daily_limit',
          used,
          cap: DAILY_CAP,
          payable: true,
          credit: 'missing',
          productId: FACT_PRODUCT.seal,
          pricePi: FACT_PRICE_PI.seal,
          hash
        },
        402
      );
    }
    // 먼저 소모(compare-and-set) — 같은 크레딧으로 두 번 봉인하지 않는다.
    const consumed = await consumeCredit(found.credit, { action: 'seal', hash });
    if (!consumed) {
      return json({ ok: false, error: 'credit_already_used', hash, productId: FACT_PRODUCT.seal }, 409);
    }
    paidCredit = found.credit;
  }

  const inserted = await sbFetch<SealRow[]>('fact_evidence_seals', {
    method: 'POST',
    body: { sha256: hash, size_bytes: bytes.length, country, uid, pi_username: username },
    prefer: 'return=representation'
  });

  if (!inserted.ok || !Array.isArray(inserted.data) || !inserted.data[0]) {
    // 봉인이 실패하면 방금 쓴 크레딧을 되돌린다(돈을 낸 권한을 잃지 않게).
    if (paidCredit) {
      await sbUpdate('user_entitlements', `id=eq.${encodeURIComponent(paidCredit.id)}&status=eq.expired`, {
        status: 'active',
        metadata: paidCredit.metadata ?? {}
      });
    }
    const ready = !isMissingTable(inserted.status, inserted.error);
    return json({ ok: false, error: ready ? 'seal_failed' : 'db_not_ready', detail: inserted.error, hash }, 503);
  }

  const row = inserted.data[0];
  const ticket = kstTicket('FFS', row.id);
  await sbUpdate('fact_evidence_seals', `id=eq.${row.id}`, { ticket });

  const quota = sealQuotaOf(used + 1, DAILY_CAP);
  return json({
    ok: true,
    hash,
    ticket,
    country,
    size: bytes.length,
    at: kstStamp(),
    paid: Boolean(paidCredit),
    used: quota.used,
    cap: quota.cap,
    remaining: quota.remaining
  });
}
