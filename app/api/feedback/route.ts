import { NextResponse } from 'next/server';
import { createHash, timingSafeEqual } from 'crypto';
import { rateLimit } from '../../lib/rateLimit';
import { sbSelect, sbUpsert, supabaseConfigured } from '../../lib/supabaseAdmin';

/**
 * /api/feedback — 범 도우미 「의견·건의 보내기」 (6대 앱 공통)
 *
 *  POST { app, lang, category, message, piUsername?, session? }
 *    app      : kedheon | civil | factfilter | hangang | xaea12 | vendor
 *    lang     : KR | EN
 *    category : idea(기능 제안) | bug(불편·오류) | other(기타)
 *    message  : 5~500자
 *    session  : 브라우저가 만든 무작위 값(선택) — 같은 사람의 연타를 30초 막는 데만 쓴다
 *    → { ok: true, id, ref: 'BF-YYYYMMDD-0001', at }
 *
 *  · 저장 위치: kedheon-db → public.beom_feedback
 *    (마이그레이션 supabase/migrations/2026-12-07_beom_feedback.sql)
 *  · 메모리 배열 같은 가짜 저장은 하지 않는다. DB가 연결되지 않았으면 503으로 실패한다.
 *  · 어느 앱에서 보냈는지는 호스트로 서버가 판정하고(서브도메인), 본문 값은
 *    호스트가 앱을 알려 주지 못할 때(로컬·미리보기)만 쓴다.
 *  · 도배 방지: IP당 분당 5회(메모리) + 같은 IP·세션 30초 쿨타임·하루 20건(DB 판정).
 *  · 개인정보: 이름·이메일·전화번호는 받지 않는다. IP 원문은 저장하지 않고
 *    IP+세션을 SHA-256으로 섞은 client_hash만 남긴다(되돌릴 수 없음).
 *  · XSS: 내용은 제어문자·태그 꺾쇠(<, >)를 중화해 저장하고, 화면에서는 항상
 *    React 텍스트 노드로만 그린다(dangerouslySetInnerHTML 미사용).
 *
 *  GET (관리자 확인용 · 최신 50건)
 *    헤더 `x-beom-key: <BEOM_FEEDBACK_KEY>` 또는 `?key=<BEOM_FEEDBACK_KEY>`
 *    → { ok: true, count, items: [{ id, app, lang, category, message, pi_username, created_at }] }
 *  · 키가 설정되지 않았으면 503, 틀리면 401. 민감정보(client_hash·IP)는 절대 돌려주지 않는다.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' } as const;

const APPS = ['kedheon', 'civil', 'factfilter', 'hangang', 'xaea12', 'vendor'] as const;
type AppKey = (typeof APPS)[number];
const CATEGORIES = ['idea', 'bug', 'other'] as const;
type Category = (typeof CATEGORIES)[number];

const MSG_MIN = 5;
const MSG_MAX = 500;
const COOLDOWN_SECONDS = 30;
const DAILY_CAP = 20;

const USERNAME_RE = /^[a-z0-9_-]{2,32}$/;
const SESSION_RE = /^[a-z0-9-]{8,64}$/;

function json(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

/** 저장 전 정리 — 줄바꿈은 살리고 제어문자·제로폭 문자를 지우며 태그 꺾쇠를 중화한다. */
function cleanMessage(value: unknown): string {
  return String(value ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/</g, '\u2039')
    .replace(/>/g, '\u203a')
    .trim();
}

function cleanApp(value: unknown): AppKey | null {
  const v = String(value ?? '').trim().toLowerCase();
  return (APPS as readonly string[]).includes(v) ? (v as AppKey) : null;
}

function cleanCategory(value: unknown): Category {
  const v = String(value ?? '').trim().toLowerCase();
  return (CATEGORIES as readonly string[]).includes(v) ? (v as Category) : 'other';
}

function cleanLang(value: unknown): 'KR' | 'EN' {
  return String(value ?? '').trim().toUpperCase() === 'EN' ? 'EN' : 'KR';
}

function cleanUsername(value: unknown): string | null {
  const v = String(value ?? '').replace(/^@/, '').trim().toLowerCase();
  return USERNAME_RE.test(v) ? v : null;
}

function cleanSession(value: unknown): string {
  const v = String(value ?? '').trim().toLowerCase();
  return SESSION_RE.test(v) ? v : '';
}

/** 요청이 들어온 호스트로 앱을 판정한다. 서브도메인이 아니면 null. */
function appFromHost(req: Request): AppKey | null {
  const raw = [req.headers.get('x-forwarded-host'), req.headers.get('host')];
  for (const value of raw) {
    if (!value) continue;
    for (const part of value.split(',')) {
      const host = part.trim().toLowerCase().split(':')[0];
      const sub = host.match(/^([a-z0-9-]+)\.kedheon\.com$/)?.[1];
      if (sub && (APPS as readonly string[]).includes(sub)) return sub as AppKey;
      if (sub === 'www') return 'kedheon';
    }
  }
  return null;
}

/** IP + 브라우저 세션을 섞은 값 — 원문 IP는 저장하지 않는다. */
function clientHash(req: Request, session: string): string {
  const forwarded = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim();
  const ip = forwarded || req.headers.get('x-real-ip') || 'local';
  const salt = process.env.BEOM_FEEDBACK_SALT || 'beom-feedback';
  return createHash('sha256').update(`${salt}|${ip}|${session}`).digest('hex').slice(0, 32);
}

function refOf(id: number, at: string): string {
  const d = new Date(at);
  const kst = new Date(d.getTime() + 9 * 3600 * 1000);
  const ymd = `${String(kst.getUTCFullYear()).slice(2)}${String(kst.getUTCMonth() + 1).padStart(2, '0')}${String(
    kst.getUTCDate()
  ).padStart(2, '0')}`;
  return `BF-${ymd}-${String(id).padStart(4, '0')}`;
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

interface FeedbackRow {
  id: number;
  app: string;
  lang: string;
  category: string;
  message: string;
  pi_username: string | null;
  created_at: string;
}

export async function POST(req: Request) {
  const ip = (req.headers.get('x-forwarded-for') || 'local').split(',')[0].trim();
  const limiter = rateLimit('beom-feedback:' + ip, 5, 60_000);
  if (!limiter.ok) {
    return json({ ok: false, error: 'too_many_requests', retry: limiter.retryAfterSeconds }, 429);
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: 'bad_json' }, 400);
  }

  const app = appFromHost(req) ?? cleanApp(body.app) ?? 'kedheon';
  const lang = cleanLang(body.lang);
  const category = cleanCategory(body.category);
  const message = cleanMessage(body.message);

  if (message.length < MSG_MIN) return json({ ok: false, error: 'message_too_short' }, 400);
  if (message.length > MSG_MAX) return json({ ok: false, error: 'message_too_long' }, 400);

  if (!supabaseConfigured()) {
    return json({ ok: false, error: 'db_unconfigured', detail: 'supabase env missing' }, 503);
  }

  const hash = clientHash(req, cleanSession(body.session));
  const now = Date.now();

  // 30초 쿨타임 — 같은 IP·세션의 연속 제출을 DB에서 최종 판정한다.
  const since = new Date(now - COOLDOWN_SECONDS * 1000).toISOString();
  const recent = await sbSelect<{ id: number; created_at: string }>(
    'beom_feedback',
    `select=id,created_at&client_hash=eq.${hash}&created_at=gte.${encodeURIComponent(since)}&order=created_at.desc&limit=1`
  );
  if (!recent.ok) {
    return json({ ok: false, error: 'db_error', detail: recent.error }, 503);
  }
  if (Array.isArray(recent.data) && recent.data.length > 0) {
    const last = new Date(recent.data[0].created_at).getTime();
    const retry = Math.max(1, Math.ceil((last + COOLDOWN_SECONDS * 1000 - now) / 1000));
    return json({ ok: false, error: 'cooldown', retry }, 429);
  }

  // 하루 20건 상한
  const dayAgo = new Date(now - 24 * 3600 * 1000).toISOString();
  const today = await sbSelect<{ id: number }>(
    'beom_feedback',
    `select=id&client_hash=eq.${hash}&created_at=gte.${encodeURIComponent(dayAgo)}&limit=${DAILY_CAP + 1}`
  );
  if (!today.ok) {
    return json({ ok: false, error: 'db_error', detail: today.error }, 503);
  }
  if (Array.isArray(today.data) && today.data.length > DAILY_CAP) {
    return json({ ok: false, error: 'daily_limit' }, 429);
  }

  const inserted = await sbUpsert<FeedbackRow>('beom_feedback', {
    app,
    lang,
    category,
    message,
    pi_username: cleanUsername(body.piUsername),
    client_hash: hash
  });

  if (!inserted.ok || !Array.isArray(inserted.data) || inserted.data.length === 0) {
    return json({ ok: false, error: 'db_error', detail: inserted.error }, 503);
  }

  const row = inserted.data[0];
  return json({ ok: true, id: row.id, ref: refOf(row.id, row.created_at), at: row.created_at });
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const expected = (process.env.BEOM_FEEDBACK_KEY || '').trim();
  if (!expected) {
    return json({ ok: false, error: 'admin_key_unconfigured' }, 503);
  }

  const given = (req.headers.get('x-beom-key') || url.searchParams.get('key') || '').trim();
  if (!safeEqual(given, expected)) {
    return json({ ok: false, error: 'unauthorized' }, 401);
  }

  if (!supabaseConfigured()) {
    return json({ ok: false, error: 'db_unconfigured' }, 503);
  }

  const rows = await sbSelect<FeedbackRow>(
    'beom_feedback',
    'select=id,app,lang,category,message,pi_username,created_at&order=created_at.desc&limit=50'
  );
  if (!rows.ok) return json({ ok: false, error: 'db_error', detail: rows.error }, 503);

  return json({ ok: true, count: rows.data?.length ?? 0, items: rows.data ?? [] });
}
