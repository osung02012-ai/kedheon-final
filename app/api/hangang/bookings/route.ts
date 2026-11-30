import { bearerToken, readJson, verifyPiAccessToken } from '../../../lib/piServerAuth';
import { sbFetch, sbSelect, supabaseConfigured } from '../../../lib/supabaseAdmin';
import { cleanText, hasRecent, isMissingTable, json, nextHangangTicket, usedToday } from '../../../lib/hangangServer';
import { PICK_ORDER, ZONES, type PickKey } from '../../../hangang/lib/zones';

/**
 * /api/hangang/bookings — 07 권역 올인원 빌더 예약 (실DB)
 *
 *  GET  : 내가 접수한 예약(최근 50) — 접수번호·권역·고른 항목·합계·시각.
 *  POST : { zone, picks: { stay, culture, food, transit }, lang }
 *         Authorization: Bearer <Pi accessToken> — Pi Platform API로 검증한 uid만 기록한다.
 *         · 합계는 클라이언트 값을 믿지 않고 서버가 zones.ts의 실제 π 단가로 다시 계산한다.
 *         · 접수번호 `HGB-YYMMDD-0001`(KST 일자별) — 서버가 그날 마지막 번호 + 1로 만든다.
 *         · 남용 방지: 같은 uid 10초 쿨타임·하루 10건.
 *  - 테이블이 없으면(마이그레이션 전) db_not_ready로 끝난다. 가짜 성공을 만들지 않는다.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const COOLDOWN_MS = 10_000;
const DAILY_CAP = 10;

interface BookingRow {
  id: number;
  ticket: string | null;
  zone: string | null;
  picks: Record<string, number> | null;
  total_pi: number | string | null;
  status: string | null;
  created_at: string | null;
}

function publicRow(r: BookingRow) {
  return {
    id: r.id,
    ticket: r.ticket || '',
    zone: r.zone || '',
    picks: r.picks && typeof r.picks === 'object' ? r.picks : {},
    totalPi: Number(r.total_pi ?? 0) || 0,
    status: r.status || 'reserved',
    createdAt: r.created_at
  };
}

export async function GET(req: Request) {
  const token = bearerToken(req);
  if (!token) return json({ ok: false, error: 'Authorization: Bearer <accessToken> required' }, 401);

  const verified = await verifyPiAccessToken(token);
  if (!verified.ok) return json({ ok: false, error: verified.error }, verified.status);

  if (!supabaseConfigured()) return json({ ok: true, db: 'unconfigured', uid: verified.user.uid, bookings: [] });

  const rows = await sbSelect<BookingRow>(
    'hangang_bookings',
    `select=id,ticket,zone,picks,total_pi,status,created_at&uid=eq.${encodeURIComponent(
      verified.user.uid
    )}&order=created_at.desc&limit=50`
  );

  if (!rows.ok) {
    return json({ ok: true, db: isMissingTable(rows.status, rows.error) ? 'not_ready' : 'error', uid: verified.user.uid, bookings: [] });
  }

  return json({ ok: true, db: 'ready', uid: verified.user.uid, bookings: (rows.data ?? []).map(publicRow) });
}

export async function POST(req: Request) {
  const token = bearerToken(req);
  if (!token) return json({ ok: false, error: 'unauthorized' }, 401);

  const verified = await verifyPiAccessToken(token);
  if (!verified.ok) return json({ ok: false, error: 'unauthorized', detail: verified.error }, verified.status);
  const { uid, username } = verified.user;

  const input = await readJson(req);
  const zoneKey = cleanText(input.zone, 16).toUpperCase();
  const lang = cleanText(input.lang, 8).toLowerCase() || 'kr';
  const picksInput = (input.picks && typeof input.picks === 'object' ? input.picks : {}) as Record<string, unknown>;

  const zone = ZONES.find(z => z.key === zoneKey);
  if (!zone) return json({ ok: false, error: 'zone_invalid' }, 400);

  const picks: Record<PickKey, number> = { stay: 0, culture: 0, food: 0, transit: 0 };
  for (const key of PICK_ORDER) {
    const raw = Number(picksInput[key]);
    if (!Number.isInteger(raw) || raw < 0 || raw >= zone.picks[key].length) {
      return json({ ok: false, error: 'picks_invalid', key }, 400);
    }
    picks[key] = raw;
  }

  // 합계는 서버가 실제 단가표로 다시 계산한다.
  const totalPi = PICK_ORDER.reduce((sum, key) => sum + zone.picks[key][picks[key]].pi, 0);
  if (!Number.isFinite(totalPi) || totalPi <= 0 || totalPi > 10000) {
    return json({ ok: false, error: 'total_invalid' }, 400);
  }

  if (!supabaseConfigured()) return json({ ok: false, error: 'db_unconfigured' }, 503);

  const recent = await hasRecent('hangang_bookings', uid, COOLDOWN_MS);
  if (!recent.ok && recent.missing) return json({ ok: false, error: 'db_not_ready' }, 503);
  if (recent.recent) return json({ ok: false, error: 'cooldown', retry: Math.ceil(COOLDOWN_MS / 1000) }, 429);

  const today = await usedToday('hangang_bookings', uid, DAILY_CAP);
  if (today.ok && today.used >= DAILY_CAP) return json({ ok: false, error: 'daily_limit', used: today.used }, 429);

  let insertedRow: BookingRow | null = null;
  let lastError = 'submit_failed';
  for (let attempt = 0; attempt < 3 && !insertedRow; attempt += 1) {
    const ticket = await nextHangangTicket('hangang_bookings', 'HGB');
    const inserted = await sbFetch<BookingRow[]>('hangang_bookings', {
      method: 'POST',
      body: { ticket, uid, pi_username: username, zone: zone.key, picks, total_pi: totalPi, lang },
      prefer: 'return=representation'
    });
    if (inserted.ok) {
      insertedRow = Array.isArray(inserted.data) ? inserted.data[0] ?? null : null;
      break;
    }
    lastError = inserted.error || 'submit_failed';
    if (inserted.status !== 409) {
      return json({ ok: false, error: isMissingTable(inserted.status, inserted.error) ? 'db_not_ready' : 'submit_failed', detail: inserted.error }, 503);
    }
  }

  if (!insertedRow) return json({ ok: false, error: 'submit_failed', detail: lastError }, 503);

  return json({ ok: true, recorded: true, booking: publicRow(insertedRow) });
}
