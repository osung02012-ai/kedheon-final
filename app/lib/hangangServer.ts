import { NextResponse } from 'next/server';
import { kstTicket } from './factTicket';
import { sbSelect } from './supabaseAdmin';
import { startOfSeoulDay } from './piServerAuth';

/**
 * Hangang 서버 공통 — 예약·대행요청·맛집 원장·팬심방 라우트가 함께 쓴다.
 *
 *  - 접수번호는 PL/pgSQL 함수가 아니라 여기서 만든다(2026-11-30 FactFilter 방식).
 *    `HGB-YYMMDD-0001` — KST 기준 일자별 1번부터. 그날 마지막 접수번호를 읽어 +1.
 *    같은 번호가 동시에 들어오면 UNIQUE 충돌(409)이고, 호출부가 한 번 더 읽어 다시 시도한다.
 *  - 쿨타임·하루 상한도 DB가 아니라 라우트가 판정한다: 같은 uid의 최근 행 수를 센다.
 *  - 응답은 전부 no-store — 개인 접수 목록이 캐시에 남지 않게 한다.
 */

export const NO_STORE = { 'Cache-Control': 'no-store' } as const;

export function json(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

export function clientIp(req: Request): string {
  return (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local';
}

/** 제어문자·과도한 공백을 걷어내고 길이를 자른다. */
export function cleanText(v: unknown, max: number): string {
  return String(v ?? '')
    .replace(/\r\n?/g, '\n')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .trim()
    .slice(0, max);
}

/** 마이그레이션 전(테이블 없음)과 진짜 오류를 구분한다. */
export function isMissingTable(status: number, error: string | null): boolean {
  if (status === 404) return true;
  const m = (error || '').toLowerCase();
  return m.includes('does not exist') || m.includes('schema cache') || m.includes('pgrst205');
}

/** `HGB-261201` — 오늘(KST) 일자까지의 접수번호 앞부분. */
export function hangangTicketBase(prefix: string, now = new Date()): string {
  return kstTicket(prefix, 0, now).slice(0, -5);
}

/** 그날 마지막 접수번호 + 1. 예: `HGB-261201-0001` */
export async function nextHangangTicket(table: string, prefix: string): Promise<string> {
  const base = hangangTicketBase(prefix);
  const rows = await sbSelect<{ ticket: string | null }>(
    table,
    `select=ticket&ticket=like.${encodeURIComponent(base)}-*&order=ticket.desc&limit=1`
  );
  let seq = 1;
  if (rows.ok && Array.isArray(rows.data) && rows.data.length > 0) {
    const last = rows.data[0]?.ticket || '';
    const n = parseInt(last.slice(base.length + 1), 10);
    if (Number.isFinite(n) && n > 0) seq = n + 1;
  }
  return kstTicket(prefix, seq);
}

/** 같은 uid가 `windowMs` 안에 남긴 행이 있는가(쿨타임). 테이블이 없으면 통과시킨다. */
export interface RecentResult {
  ok: boolean;
  recent: boolean;
  missing: boolean;
  error: string | null;
}

export async function hasRecent(table: string, uid: string, windowMs: number): Promise<RecentResult> {
  const since = encodeURIComponent(new Date(Date.now() - windowMs).toISOString());
  const rows = await sbSelect<{ id: number }>(
    table,
    `select=id&uid=eq.${encodeURIComponent(uid)}&created_at=gte.${since}&limit=1`
  );
  if (!rows.ok) {
    return { ok: false, recent: false, missing: isMissingTable(rows.status, rows.error), error: rows.error };
  }
  return { ok: true, recent: (rows.data ?? []).length > 0, missing: false, error: null };
}

/** 같은 uid가 오늘(KST) 남긴 행 수 — 하루 상한 판정용. */
export async function usedToday(table: string, uid: string, cap: number): Promise<{ ok: boolean; used: number }> {
  const since = encodeURIComponent(startOfSeoulDay());
  const rows = await sbSelect<{ id: number }>(
    table,
    `select=id&uid=eq.${encodeURIComponent(uid)}&created_at=gte.${since}&limit=${cap + 1}`
  );
  return { ok: rows.ok, used: rows.ok && Array.isArray(rows.data) ? rows.data.length : 0 };
}
