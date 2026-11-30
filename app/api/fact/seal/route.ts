import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { rateLimit } from '../../../lib/rateLimit';
import { bearerToken, readJson, verifyPiAccessToken } from '../../../lib/piServerAuth';
import { sbFetch, sbSelect, sbUpdate, supabaseConfigured } from '../../../lib/supabaseAdmin';
import { kstTicket, kstStamp } from '../../../lib/factTicket';

/**
 * /api/fact/seal — FactFilter 공익제보 증거 봉인 (진짜 SHA-256)
 *
 *  POST { text, sha256, country }  Authorization: Bearer <Pi accessToken>
 *    · 브라우저가 Web Crypto(`crypto.subtle.digest('SHA-256')`)로 계산한 `0x…` 지문을 받아,
 *      서버가 같은 원문으로 다시 계산해 두 값이 일치할 때만 봉인을 기록한다(위조·오타 차단).
 *    · 저장하는 것은 지문·바이트 길이·국가·시각·접수번호뿐이다. 증거 원문은 저장하지 않는다.
 *    · 반환: { ok, hash, ticket: 'FFS-YYMMDD-0001', country, size, at }
 *    · 남용 방지: IP 분당 10회 + 같은 uid 분당 6회(메모리), 같은 uid 15초 쿨타임·하루 100건(DB).
 *  - 예전 화면의 `Math.random()` 가짜 해시를 대신한다. 실패하면 실패로 끝나고 가짜 값을 만들지 않는다.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' } as const;
const TEXT_MAX = 20000;
const DAILY_CAP = 100;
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
  if (today.ok && (today.data ?? []).length >= DAILY_CAP) {
    return json({ ok: false, error: 'daily_limit', used: (today.data ?? []).length, hash }, 429);
  }

  const inserted = await sbFetch<SealRow[]>('fact_evidence_seals', {
    method: 'POST',
    body: { sha256: hash, size_bytes: bytes.length, country, uid, pi_username: username },
    prefer: 'return=representation'
  });

  if (!inserted.ok) {
    const ready = !isMissingTable(inserted.status, inserted.error);
    return json({ ok: false, error: ready ? 'seal_failed' : 'db_not_ready', detail: inserted.error, hash }, 503);
  }

  const row = Array.isArray(inserted.data) ? inserted.data[0] : null;
  if (!row) return json({ ok: false, error: 'seal_failed', hash }, 503);

  const ticket = kstTicket('FFS', row.id);
  await sbUpdate('fact_evidence_seals', `id=eq.${row.id}`, { ticket });

  return json({ ok: true, hash, ticket, country, size: bytes.length, at: kstStamp() });
}
