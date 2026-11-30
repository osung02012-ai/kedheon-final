import { bearerToken, readJson, verifyPiAccessToken } from '../../../lib/piServerAuth';
import { sbFetch, sbSelect, supabaseConfigured } from '../../../lib/supabaseAdmin';
import { cleanText, hasRecent, isMissingTable, json, nextHangangTicket, usedToday } from '../../../lib/hangangServer';
import { GOODS } from '../../../hangang/lib/packs';
import { ZONES } from '../../../hangang/lib/zones';

/**
 * /api/hangang/requests — 06 굿즈·한복·짐보관 대행 요청 (실DB)
 *
 *  GET  : 내가 접수한 대행 요청(최근 50) — 접수번호·품목·권역·내용·상태.
 *  POST : { goods, zone, note }
 *         Authorization: Bearer <Pi accessToken> — 검증한 uid만 기록한다.
 *         · 접수번호 `HGR-YYMMDD-0001`(KST 일자별), 서버가 만든다.
 *         · 남용 방지: 같은 uid 20초 쿨타임·하루 10건. 내용 2자 이상.
 *  - 테이블이 없으면 db_not_ready. 가짜 성공을 만들지 않는다.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const COOLDOWN_MS = 20_000;
const DAILY_CAP = 10;
const NOTE_MAX = 600;

interface RequestRow {
  id: number;
  ticket: string | null;
  goods: string | null;
  zone: string | null;
  note: string | null;
  status: string | null;
  created_at: string | null;
}

function publicRow(r: RequestRow) {
  return {
    id: r.id,
    ticket: r.ticket || '',
    goods: r.goods || '',
    zone: r.zone || '',
    note: r.note || '',
    status: r.status || 'open',
    createdAt: r.created_at
  };
}

export async function GET(req: Request) {
  const token = bearerToken(req);
  if (!token) return json({ ok: false, error: 'Authorization: Bearer <accessToken> required' }, 401);

  const verified = await verifyPiAccessToken(token);
  if (!verified.ok) return json({ ok: false, error: verified.error }, verified.status);

  if (!supabaseConfigured()) return json({ ok: true, db: 'unconfigured', uid: verified.user.uid, requests: [] });

  const rows = await sbSelect<RequestRow>(
    'hangang_requests',
    `select=id,ticket,goods,zone,note,status,created_at&uid=eq.${encodeURIComponent(
      verified.user.uid
    )}&order=created_at.desc&limit=50`
  );

  if (!rows.ok) {
    return json({ ok: true, db: isMissingTable(rows.status, rows.error) ? 'not_ready' : 'error', uid: verified.user.uid, requests: [] });
  }

  return json({ ok: true, db: 'ready', uid: verified.user.uid, requests: (rows.data ?? []).map(publicRow) });
}

export async function POST(req: Request) {
  const token = bearerToken(req);
  if (!token) return json({ ok: false, error: 'unauthorized' }, 401);

  const verified = await verifyPiAccessToken(token);
  if (!verified.ok) return json({ ok: false, error: 'unauthorized', detail: verified.error }, verified.status);
  const { uid, username } = verified.user;

  const input = await readJson(req);
  const goods = cleanText(input.goods, 32).toLowerCase();
  const zoneKey = cleanText(input.zone, 16).toUpperCase();
  const note = cleanText(input.note, NOTE_MAX);

  if (!GOODS.some(g => g.id === goods)) return json({ ok: false, error: 'goods_invalid' }, 400);
  const zone = ZONES.find(z => z.key === zoneKey);
  if (!zone) return json({ ok: false, error: 'zone_invalid' }, 400);
  if (note.length < 2) return json({ ok: false, error: 'note_required' }, 400);

  if (!supabaseConfigured()) return json({ ok: false, error: 'db_unconfigured' }, 503);

  const recent = await hasRecent('hangang_requests', uid, COOLDOWN_MS);
  if (!recent.ok && recent.missing) return json({ ok: false, error: 'db_not_ready' }, 503);
  if (recent.recent) return json({ ok: false, error: 'cooldown', retry: Math.ceil(COOLDOWN_MS / 1000) }, 429);

  const today = await usedToday('hangang_requests', uid, DAILY_CAP);
  if (today.ok && today.used >= DAILY_CAP) return json({ ok: false, error: 'daily_limit', used: today.used }, 429);

  let insertedRow: RequestRow | null = null;
  let lastError = 'submit_failed';
  for (let attempt = 0; attempt < 3 && !insertedRow; attempt += 1) {
    const ticket = await nextHangangTicket('hangang_requests', 'HGR');
    const inserted = await sbFetch<RequestRow[]>('hangang_requests', {
      method: 'POST',
      body: { ticket, uid, pi_username: username, goods, zone: zone.key, note },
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

  return json({ ok: true, recorded: true, request: publicRow(insertedRow) });
}
