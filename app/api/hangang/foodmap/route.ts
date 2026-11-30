import { bearerToken, readJson, verifyPiAccessToken } from '../../../lib/piServerAuth';
import { sbDelete, sbFetch, sbSelect, supabaseConfigured } from '../../../lib/supabaseAdmin';
import { cleanText, clientIp, hasRecent, isMissingTable, json, usedToday } from '../../../lib/hangangServer';
import { rateLimit } from '../../../lib/rateLimit';
import { FOOD_AREAS } from '../../../hangang/lib/foodmap';

/**
 * /api/hangang/foodmap — 05 순수 관광객 맛집 지도 · 방문객 공유 원장 (실DB)
 *
 *  GET    : 누구나 읽는다. 모든 방문자가 같은 원장을 본다(로그인 불필요).
 *           Authorization 헤더가 있으면 `mine`(내가 쓴 글 여부)만 채워 준다.
 *  POST   : { name, area, place, menu, rating, note }
 *           Authorization: Bearer <Pi accessToken> — 검증한 uid만 기록한다.
 *           남용 방지: 같은 uid 60초 쿨타임·하루 10건. 가게명/한 줄 평 필수.
 *  DELETE : ?id=<행 번호> — 내가 쓴 글만 지운다(남의 글 삭제 불가).
 *  - uid·π 닉네임 중 uid는 응답에 넣지 않는다(내부 대조용). 닉네임은 화면 표시용.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const COOLDOWN_MS = 60_000;
const DAILY_CAP = 10;
const NAME_MAX = 40;
const PLACE_MAX = 40;
const MENU_MAX = 40;
const NOTE_MAX = 100;

const AREA_KEYS = new Set(FOOD_AREAS.map(a => a.key));

interface FoodRow {
  id: number;
  uid: string | null;
  pi_username: string | null;
  area: string | null;
  name: string | null;
  place: string | null;
  menu: string | null;
  rating: number | null;
  note: string | null;
  created_at: string | null;
}

function publicRow(r: FoodRow, viewerUid: string) {
  return {
    id: r.id,
    area: r.area || 'MYEONGDONG',
    name: r.name || '',
    place: r.place || '',
    menu: r.menu || '',
    rating: Number(r.rating ?? 0) || 0,
    note: r.note || '',
    username: r.pi_username || '',
    mine: Boolean(viewerUid) && r.uid === viewerUid,
    createdAt: r.created_at
  };
}

export async function GET(req: Request) {
  const limited = rateLimit(`hangangfood:get:${clientIp(req)}`, 120, 60_000);
  if (!limited.ok) return json({ ok: false, error: 'too_many_requests', retry: limited.retryAfterSeconds }, 429);

  // 토큰은 있어도 되고 없어도 된다 — `mine` 표시에만 쓴다.
  let viewerUid = '';
  const token = bearerToken(req);
  if (token) {
    const verified = await verifyPiAccessToken(token);
    if (verified.ok) viewerUid = verified.user.uid;
  }

  if (!supabaseConfigured()) return json({ ok: true, db: 'unconfigured', count: 0, spots: [] });

  const rows = await sbSelect<FoodRow>(
    'hangang_food_spots',
    'select=id,uid,pi_username,area,name,place,menu,rating,note,created_at&hidden=eq.false&order=created_at.desc&limit=200'
  );

  if (!rows.ok) {
    return json({
      ok: true,
      db: isMissingTable(rows.status, rows.error) ? 'not_ready' : 'error',
      count: 0,
      spots: []
    });
  }

  const spots = (rows.data ?? []).map(r => publicRow(r, viewerUid));
  return json({ ok: true, db: 'ready', count: spots.length, spots });
}

export async function POST(req: Request) {
  const token = bearerToken(req);
  if (!token) return json({ ok: false, error: 'unauthorized' }, 401);

  const verified = await verifyPiAccessToken(token);
  if (!verified.ok) return json({ ok: false, error: 'unauthorized', detail: verified.error }, verified.status);
  const { uid, username } = verified.user;

  const input = await readJson(req);
  const name = cleanText(input.name, NAME_MAX);
  const area = cleanText(input.area, 24).toUpperCase();
  const place = cleanText(input.place, PLACE_MAX);
  const menu = cleanText(input.menu, MENU_MAX);
  const note = cleanText(input.note, NOTE_MAX);
  const rating = Math.round(Number(input.rating));

  if (!AREA_KEYS.has(area)) return json({ ok: false, error: 'area_invalid' }, 400);
  if (name.length < 1) return json({ ok: false, error: 'name_required' }, 400);
  if (note.length < 1) return json({ ok: false, error: 'note_required' }, 400);
  if (!Number.isFinite(rating) || rating < 1 || rating > 5) return json({ ok: false, error: 'rating_invalid' }, 400);

  if (!supabaseConfigured()) return json({ ok: false, error: 'db_unconfigured' }, 503);

  const recent = await hasRecent('hangang_food_spots', uid, COOLDOWN_MS);
  if (!recent.ok && recent.missing) return json({ ok: false, error: 'db_not_ready' }, 503);
  if (recent.recent) return json({ ok: false, error: 'cooldown', retry: Math.ceil(COOLDOWN_MS / 1000) }, 429);

  const today = await usedToday('hangang_food_spots', uid, DAILY_CAP);
  if (today.ok && today.used >= DAILY_CAP) return json({ ok: false, error: 'daily_limit', used: today.used }, 429);

  const inserted = await sbFetch<FoodRow[]>('hangang_food_spots', {
    method: 'POST',
    body: {
      uid,
      pi_username: username,
      area,
      name,
      place,
      menu,
      rating,
      note
    },
    prefer: 'return=representation'
  });

  if (!inserted.ok) {
    return json({ ok: false, error: isMissingTable(inserted.status, inserted.error) ? 'db_not_ready' : 'submit_failed', detail: inserted.error }, 503);
  }

  const row = Array.isArray(inserted.data) ? inserted.data[0] : null;
  if (!row) return json({ ok: false, error: 'submit_failed' }, 503);

  return json({ ok: true, recorded: true, spot: publicRow(row, uid) });
}

export async function DELETE(req: Request) {
  const token = bearerToken(req);
  if (!token) return json({ ok: false, error: 'unauthorized' }, 401);

  const verified = await verifyPiAccessToken(token);
  if (!verified.ok) return json({ ok: false, error: 'unauthorized', detail: verified.error }, verified.status);
  const { uid } = verified.user;

  const url = new URL(req.url);
  const body = await readJson(req);
  const raw = (url.searchParams.get('id') || String(body.id ?? '')).trim();
  const id = Number.parseInt(raw, 10);
  if (!Number.isInteger(id) || id <= 0) return json({ ok: false, error: 'id_invalid' }, 400);

  if (!supabaseConfigured()) return json({ ok: false, error: 'db_unconfigured' }, 503);

  const removed = await sbDelete<{ id: number }>(
    'hangang_food_spots',
    `id=eq.${id}&uid=eq.${encodeURIComponent(uid)}`
  );

  if (!removed.ok) {
    return json({ ok: false, error: isMissingTable(removed.status, removed.error) ? 'db_not_ready' : 'delete_failed', detail: removed.error }, 503);
  }

  const removedRows = Array.isArray(removed.data) ? removed.data.length : 0;
  return json({ ok: true, removed: removedRows > 0, id });
}
