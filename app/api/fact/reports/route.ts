import { NextResponse } from 'next/server';
import { rateLimit } from '../../../lib/rateLimit';
import { bearerToken, readJson, verifyPiAccessToken } from '../../../lib/piServerAuth';
import { sbFetch, sbSelect, sbUpdate, supabaseConfigured } from '../../../lib/supabaseAdmin';
import { kstTicket, kstStamp } from '../../../lib/factTicket';

/**
 * /api/fact/reports — FactFilter 악성 채널·기자·언론사 제보 원장 (실DB)
 *
 *  GET  : 저장된 제보를 공개 원장 형식으로 돌려준다(접수자 uid·π 닉네임은 절대 내보내지 않는다).
 *         페이지 로드 시 SEED_REPORTS와 합쳐 보여 주므로 새로고침해도 제보가 사라지지 않는다.
 *  POST : { type, targetName, targetUrl, detail, country }
 *         Authorization: Bearer <Pi accessToken> — Pi Platform API로 검증한 uid만 기록한다.
 *         필수값·URL(http/https)·길이 검증 → public.fact_reports 저장 → 접수번호 `FFR-YYMMDD-0001`(KST).
 *         남용 방지: IP 분당 6회 + 같은 uid 분당 4회(메모리), 같은 uid 60초 쿨타임·하루 20건(DB).
 *  - 테이블이 없으면(마이그레이션 전) 503 db_not_ready 로 끝난다. 가짜 성공을 만들지 않는다.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' } as const;

const NAME_MAX = 120;
const URL_MAX = 500;
const DETAIL_MAX = 2000;
const DAILY_CAP = 20;
const COOLDOWN_SECONDS = 60;
const TYPES = new Set(['channel', 'reporter', 'outlet']);

function json(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

function clientIp(req: Request): string {
  return (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local';
}

function cleanText(v: unknown, max: number): string {
  return String(v ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .trim()
    .slice(0, max);
}

function cleanCountry(v: unknown): string {
  const code = cleanText(v, 8).toUpperCase();
  return /^[A-Z]{2,8}$/.test(code) ? code : 'GLOBAL';
}

function isMissingTable(status: number, error: string | null): boolean {
  if (status === 404) return true;
  const m = (error || '').toLowerCase();
  return m.includes('does not exist') || m.includes('schema cache') || m.includes('pgrst205');
}

interface ReportRow {
  id: number;
  ticket: string | null;
  country: string | null;
  type: string | null;
  target_name: string | null;
  target_url: string | null;
  detail: string | null;
  status: string | null;
  votes: number | null;
  created_at: string | null;
}

/** DB 행 → 화면 원장 항목 (uid·pi_username은 제외) */
function publicRow(r: ReportRow) {
  return {
    id: r.id,
    ticket: r.ticket,
    country: r.country || 'GLOBAL',
    type: r.type || 'reporter',
    targetName: r.target_name || '',
    targetUrl: r.target_url || '',
    detail: r.detail || '',
    status: r.status || 'pending',
    votes: Number(r.votes ?? 0) || 0,
    createdAt: r.created_at
  };
}

export async function GET(req: Request) {
  const limited = rateLimit(`factreports:get:${clientIp(req)}`, 120, 60_000);
  if (!limited.ok) return json({ ok: false, error: 'too_many_requests', retry: limited.retryAfterSeconds }, 429);

  if (!supabaseConfigured()) return json({ ok: true, db: 'unconfigured', count: 0, reports: [] });

  const rows = await sbSelect<ReportRow>(
    'fact_reports',
    'select=id,ticket,country,type,target_name,target_url,detail,status,votes,created_at&status=in.(pending,verified)&order=created_at.desc&limit=200'
  );

  if (!rows.ok) {
    // 마이그레이션 전에는 원장이 비어 있는 것으로 조용히 끝난다(화면은 시드로 동작).
    return json({ ok: true, db: isMissingTable(rows.status, rows.error) ? 'not_ready' : 'error', count: 0, reports: [] });
  }

  const reports = (rows.data ?? []).map(publicRow);
  return json({ ok: true, db: 'ready', count: reports.length, reports });
}

export async function POST(req: Request) {
  const ipLimited = rateLimit(`factreports:post:${clientIp(req)}`, 6, 60_000);
  if (!ipLimited.ok) return json({ ok: false, error: 'too_many_requests', retry: ipLimited.retryAfterSeconds }, 429);

  const token = bearerToken(req);
  if (!token) return json({ ok: false, error: 'unauthorized' }, 401);

  const verified = await verifyPiAccessToken(token);
  if (!verified.ok) return json({ ok: false, error: 'unauthorized', detail: verified.error }, verified.status);
  const { uid, username } = verified.user;

  const uidLimited = rateLimit(`factreports:uid:${uid}`, 4, 60_000);
  if (!uidLimited.ok) return json({ ok: false, error: 'too_many_requests', retry: uidLimited.retryAfterSeconds }, 429);

  const input = await readJson(req);
  const type = cleanText(input.type, 16).toLowerCase();
  const targetName = cleanText(input.targetName, NAME_MAX);
  const targetUrl = cleanText(input.targetUrl, URL_MAX);
  const detail = cleanText(input.detail, DETAIL_MAX);
  const country = cleanCountry(input.country);

  if (!TYPES.has(type)) return json({ ok: false, error: 'type_invalid' }, 400);
  if (targetName.length < 2) return json({ ok: false, error: 'name_required' }, 400);
  if (!/^https?:\/\/[^\s]+$/i.test(targetUrl)) return json({ ok: false, error: 'url_invalid' }, 400);
  if (detail.length < 10) return json({ ok: false, error: 'detail_required' }, 400);

  if (!supabaseConfigured()) return json({ ok: false, error: 'db_unconfigured' }, 503);

  const now = Date.now();
  const userFilter = `uid=eq.${encodeURIComponent(uid)}`;
  const since = (msAgo: number) => encodeURIComponent(new Date(now - msAgo).toISOString());

  const recent = await sbSelect<{ id: number }>('fact_reports', `select=id&${userFilter}&created_at=gte.${since(COOLDOWN_SECONDS * 1000)}&limit=1`);
  if (!recent.ok && isMissingTable(recent.status, recent.error)) return json({ ok: false, error: 'db_not_ready' }, 503);
  if (recent.ok && (recent.data ?? []).length > 0) return json({ ok: false, error: 'cooldown', retry: COOLDOWN_SECONDS }, 429);

  const today = await sbSelect<{ id: number }>('fact_reports', `select=id&${userFilter}&created_at=gte.${since(24 * 3600 * 1000)}&limit=${DAILY_CAP + 5}`);
  if (today.ok && (today.data ?? []).length >= DAILY_CAP) {
    return json({ ok: false, error: 'daily_limit', used: (today.data ?? []).length }, 429);
  }

  const inserted = await sbFetch<ReportRow[]>('fact_reports', {
    method: 'POST',
    body: { country, type, target_name: targetName, target_url: targetUrl, detail, uid, pi_username: username },
    prefer: 'return=representation'
  });

  if (!inserted.ok) {
    const ready = !isMissingTable(inserted.status, inserted.error);
    return json({ ok: false, error: ready ? 'submit_failed' : 'db_not_ready', detail: inserted.error }, 503);
  }

  const row = Array.isArray(inserted.data) ? inserted.data[0] : null;
  if (!row) return json({ ok: false, error: 'submit_failed' }, 503);

  const ticket = kstTicket('FFR', row.id);
  await sbUpdate('fact_reports', `id=eq.${row.id}`, { ticket });

  return json({
    ok: true,
    id: row.id,
    ticket,
    country,
    status: 'pending',
    votes: 1,
    at: kstStamp()
  });
}
