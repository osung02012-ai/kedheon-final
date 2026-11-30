import { NextResponse } from 'next/server';
import { rateLimit } from '../../lib/rateLimit';
import { bearerToken, readJson, verifyPiAccessToken } from '../../lib/piServerAuth';
import { sbRpc, supabaseConfigured } from '../../lib/supabaseAdmin';

/**
 * /api/partnerships — Kedheon 메인 앱 `글로벌 파트너십` B2B 제안 접수
 *
 *  POST { corp, manager, email, contact, body, lang? }   (Authorization: Bearer <Pi accessToken>)
 *    → { ok, ticket: 'PTN-YYMMDD-0001', at }
 *    · 필수: 기업/단체명 · 담당자명 · (이메일 또는 연락처) · 제안 내용(10자 이상)
 *    · 저장: kedheon-db → public.kedheon_partnerships (마이그레이션 2026-11-30_kedheon_partnerships.sql)
 *      접수번호는 DB 함수 kedheon_partnership_submit 이 KST 일자 기준으로 발급한다.
 *    · 화면의 `requireAuth`(Pi KYC 로그인) 게이트를 서버에서도 한 번 더 확인한다 —
 *      accessToken을 Pi Platform API 로 검증해 uid를 얻고, 본문의 uid는 신뢰하지 않는다.
 *    · 어뷰징 방지: IP당 분당 5회(메모리) + DB의 60초 쿨타임·하루 5건 상한.
 *    · 외부 AI·유료 API 없음. 받는 개인정보는 회사·담당자·연락처·제안 내용뿐이고
 *      비밀번호·카드 등 결제 정보는 받지 않는다.
 *    · 테이블·함수가 없으면(마이그레이션 전) 503 db_not_ready 로 끝난다.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' } as const;

const CORP_MAX = 120;
const MANAGER_MAX = 80;
const EMAIL_MAX = 160;
const CONTACT_MAX = 60;
const BODY_MAX = 4000;

function json(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

function cleanText(v: unknown, max: number): string {
  return String(v ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
    .slice(0, max);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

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

export async function POST(req: Request) {
  const limiter = rateLimit('partnerships:' + (req.headers.get('x-forwarded-for') || 'local'), 5, 60_000);
  if (!limiter.ok) return json({ ok: false, error: 'too_many_requests', retry: limiter.retryAfterSeconds }, 429);

  const token = bearerToken(req);
  if (!token) return json({ ok: false, error: 'unauthorized' }, 401);
  const verified = await verifyPiAccessToken(token);
  if (!verified.ok) return json({ ok: false, error: 'unauthorized', detail: verified.error }, verified.status);

  const input = await readJson(req);

  const corp = cleanText(input.corp, CORP_MAX);
  const manager = cleanText(input.manager, MANAGER_MAX);
  const email = cleanText(input.email, EMAIL_MAX).toLowerCase();
  const contact = cleanText(input.contact, CONTACT_MAX);
  const body = cleanText(input.body, BODY_MAX);

  if (corp.length < 2) return json({ ok: false, error: 'corp_required' }, 400);
  if (manager.length < 2) return json({ ok: false, error: 'manager_required' }, 400);
  if (!email && !contact) return json({ ok: false, error: 'contact_required' }, 400);
  if (email && !EMAIL_RE.test(email)) return json({ ok: false, error: 'email_invalid' }, 400);
  if (body.length < 10) return json({ ok: false, error: 'body_required' }, 400);

  if (!supabaseConfigured()) return json({ ok: false, error: 'db_unconfigured' }, 503);

  const r = await sbRpc<Record<string, unknown>>('kedheon_partnership_submit', {
    p_corp: corp,
    p_manager: manager,
    p_email: email || null,
    p_contact: contact || null,
    p_body: body,
    p_uid: verified.user.uid,
    p_username: verified.user.username,
    p_lang: String(input.lang ?? '').toLowerCase() === 'en' ? 'en' : 'kr'
  });

  if (!r.ok) {
    const available = !isMissingObject(r.status, r.error);
    return json(
      { ok: false, error: available ? 'submit_failed' : 'db_not_ready', detail: r.error },
      503
    );
  }

  const d = (r.data || {}) as Record<string, unknown>;
  if (d.ok === false) {
    const error = String(d.error || 'rejected');
    const status = error === 'cooldown' || error === 'daily_limit' ? 429 : 400;
    return json({ ok: false, error, retry: d.retry ?? null, used: d.used ?? null }, status);
  }

  return json({ ok: true, ticket: d.ticket ?? null, at: d.at ?? null });
}
