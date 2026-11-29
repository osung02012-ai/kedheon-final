import { NextResponse } from 'next/server';
import { rateLimit } from '../../../lib/rateLimit';
import { sbRpc, supabaseConfigured } from '../../../lib/supabaseAdmin';

/**
 * /api/wolnambbong/feedback — 월남뽕 오류·개선 제보 창구 (비용 0원)
 *
 *  POST { device, nickname, kind, title, body, pi?, lang? }
 *    kind: 'bug'(오류) | 'idea'(개선)
 *    → { ok, ticket: 'FB-YYMMDD-0001', at }
 *    · 저장 위치: kedheon-db → public.wnb_feedback (마이그레이션 2026-11-29_wnb_feedback.sql)
 *    · 남기는 정보는 닉네임·기기ID(브라우저 무작위 값)·π 유저명(선택)·제목·내용뿐이다.
 *      이메일·전화번호 등 개인정보는 받지 않는다.
 *    · 어뷰징 방지: IP당 분당 요청 제한(메모리) + DB 함수의 기기 30초 쿨타임·하루 10건 상한.
 *      최종 판정은 DB가 한다(서버리스 인스턴스가 여러 개여도 정확하다).
 *    · 외부 AI·유료 API를 부르지 않는다 — DB 한 번 쓰고 끝이다.
 *
 *  GET ?device=<기기ID>
 *    → { ok, available, mine, last } — 내가 보낸 건수·마지막 접수 시각만(내용은 돌려주지 않는다).
 *
 *  - service_role 키는 서버에서만 쓰고 응답·로그로 내보내지 않는다.
 *  - 테이블·함수가 없으면(마이그레이션 전) available:false 로 끝나고, 화면은 기기에 임시 보관했다가
 *    연결되면 다시 보낸다.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' } as const;

const TITLE_MAX = 60;
const BODY_MAX = 1000;

function json(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

/** 기기ID — 보드 라우트와 같은 규칙(브라우저가 만든 무작위 영숫자, 개인정보 아님). */
function cleanDevice(v: unknown): string | null {
  const s = String(v ?? '').trim().toLowerCase();
  return /^[a-z0-9]{8,40}$/.test(s) ? s : null;
}

function cleanNick(v: unknown): string {
  const s = String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 8);
  return s || 'Player';
}

function cleanText(v: unknown, max: number): string {
  /* 줄바꿈은 살리되 연속 공백·제어문자는 정리한다(내용은 화면에서 textContent 로만 그린다). */
  return String(v ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
    .slice(0, max);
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
  if (!supabaseConfigured()) return json({ ok: true, available: false, mine: 0, last: null });
  const device = cleanDevice(new URL(req.url).searchParams.get('device'));
  if (!device) return json({ ok: false, available: true, error: 'bad_device' }, 400);

  const r = await sbRpc<Record<string, unknown>>('wnb_feedback_mine', { p_device: device });
  if (!r.ok) {
    return json({ ok: false, available: !isMissingObject(r.status, r.error), mine: 0, last: null, error: r.error });
  }
  const d = (r.data || {}) as Record<string, unknown>;
  if (d.ok === false) return json({ ok: false, available: true, error: String(d.error || 'bad_device') }, 400);
  return json({ ok: true, available: true, mine: Number(d.mine) || 0, last: d.last ?? null });
}

export async function POST(req: Request) {
  const limiter = rateLimit('wnb-feedback:' + (req.headers.get('x-forwarded-for') || 'local'), 10, 60_000);
  if (!limiter.ok) return json({ ok: false, error: 'too_many_requests', retry: limiter.retryAfterSeconds }, 429);

  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: 'bad_json' }, 400);
  }

  const device = cleanDevice(body.device);
  if (!device) return json({ ok: false, error: 'bad_device' }, 400);

  const kind = String(body.kind ?? 'bug').toLowerCase() === 'idea' ? 'idea' : 'bug';
  const title = cleanText(body.title, TITLE_MAX);
  const text = cleanText(body.body, BODY_MAX);
  if (title.length < 2) return json({ ok: false, error: 'title_short' }, 400);
  if (text.length < 4) return json({ ok: false, error: 'body_short' }, 400);

  if (!supabaseConfigured()) return json({ ok: false, available: false, error: 'db_unconfigured' });

  const r = await sbRpc<Record<string, unknown>>('wnb_feedback_submit', {
    p_device: device,
    p_nickname: cleanNick(body.nickname),
    p_kind: kind,
    p_title: title,
    p_body: text,
    p_pi: String(body.pi ?? '').replace(/^@/, '').trim().slice(0, 32) || null,
    p_lang: String(body.lang ?? '').toLowerCase() === 'en' ? 'en' : 'kr'
  });

  if (!r.ok) {
    const available = !isMissingObject(r.status, r.error);
    return json({ ok: false, available, error: available ? 'submit_failed' : 'db_not_ready', detail: r.error }, 503);
  }

  const d = (r.data || {}) as Record<string, unknown>;
  if (d.ok === false) {
    /* DB 함수가 돌려준 업무 규칙(쿨타임·하루 상한)은 그대로 화면에 전달한다. */
    const error = String(d.error || 'rejected');
    const status = error === 'cooldown' || error === 'daily_limit' ? 429 : 400;
    return json({ ok: false, available: true, error, retry: d.retry ?? null, used: d.used ?? null }, status);
  }

  return json({ ok: true, available: true, ticket: d.ticket ?? null, kind: d.kind ?? kind, at: d.at ?? null });
}
