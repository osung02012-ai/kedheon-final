import { bearerToken, verifyPiAccessToken } from '../../../../lib/piServerAuth';
import { sbSelect, sbSum, sbUpdate, sbUpsert, supabaseConfigured } from '../../../../lib/supabaseAdmin';
import { json } from '../../../../lib/hangangServer';
import { HOST_BADGE_AT, INFLOW_BEOM, parseRoom } from '../../../../hangang/lib/fanroom';

/**
 * POST /api/hangang/fanroom/reward — 방장 유입 보상 청구
 *
 *  · 방장(그 방의 첫 글을 쓴 사람)이 자기 방에 새로 들어온 팬 수만큼 BEOM을 받는다.
 *  · 유입 1명당 2 BEOM. 이미 받은 인원은 `beom_logs`(app=hangang, action=fanroom_inflow) 행 수로
 *    세므로, 같은 사람에게 두 번 적립되지 않는다(청구할 때마다 차액만큼만 기록).
 *  · 10명을 채우면 인기 방장 배지(클라이언트가 유입 수로 판정).
 *  · 적립액은 서버가 정한 값(INFLOW_BEOM)뿐이다 — 클라이언트가 금액을 보내지 않는다.
 *  · 절대 규모가 커져도 한 번 청구에 최대 50명까지만 적립한다(원장 비대 방지).
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CLAIM_MAX = 50;

interface Row {
  id: number;
  uid: string | null;
  pi_username: string | null;
  zone: string | null;
  topic: string | null;
  liked_uids: unknown;
  created_at: string | null;
}

function likedUids(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
}

export async function POST(req: Request) {
  const token = bearerToken(req);
  if (!token) return json({ ok: false, error: 'unauthorized' }, 401);
  const verified = await verifyPiAccessToken(token);
  if (!verified.ok) return json({ ok: false, error: 'unauthorized', detail: verified.error }, verified.status);
  const { uid, username } = verified.user;

  if (!supabaseConfigured()) return json({ ok: false, error: 'db_unconfigured' }, 503);

  const rows = await sbSelect<Row>(
    'hangang_fan_posts',
    'select=id,uid,pi_username,zone,topic,liked_uids,created_at&hidden=eq.false&order=created_at.asc&limit=1000'
  );
  if (!rows.ok) return json({ ok: false, error: 'read_failed' }, 503);

  const hostOf = new Map<string, { uid: string; name: string }>();
  const people = new Map<string, Set<string>>();

  for (const r of rows.data ?? []) {
    const key = parseRoom(r.zone, r.topic ?? undefined).key;
    if (!hostOf.has(key) && r.uid) hostOf.set(key, { uid: r.uid, name: r.pi_username || '' });
    const set = people.get(key) ?? new Set<string>();
    if (r.uid) set.add(r.uid);
    likedUids(r.liked_uids).forEach(u => set.add(u));
    people.set(key, set);
  }

  const myRooms = [...hostOf.entries()].filter(([, h]) => h.uid === uid);
  if (myRooms.length === 0) {
    return json({ ok: true, recorded: false, rooms: 0, inflow: 0, credited: 0, beomTotal: null, badge: false });
  }

  let entitled = 0;
  let totalInflow = 0;
  myRooms.forEach(([key]) => {
    const set = people.get(key) ?? new Set<string>();
    const others = new Set(set);
    others.delete(uid);
    entitled += others.size;
    totalInflow += others.size;
  });

  const creditedRows = await sbSelect<{ id: number }>(
    'beom_logs',
    `select=id&uid=eq.${encodeURIComponent(uid)}&app=eq.hangang&action=eq.fanroom_inflow&limit=10000`
  );
  const credited = creditedRows.ok && Array.isArray(creditedRows.data) ? creditedRows.data.length : 0;

  const due = Math.min(Math.max(0, entitled - credited), CLAIM_MAX);

  if (due <= 0) {
    return json({
      ok: true,
      recorded: false,
      rooms: myRooms.length,
      inflow: totalInflow,
      credited,
      beomDelta: 0,
      badge: totalInflow >= HOST_BADGE_AT
    });
  }

  await sbUpsert('pi_users', { uid, username, last_seen_at: new Date().toISOString() }, 'uid');

  const batch = Array.from({ length: due }, () => ({ uid, app: 'hangang', action: 'fanroom_inflow', delta: INFLOW_BEOM }));
  const inserted = await sbUpsert<{ id: number }>('beom_logs', batch, undefined, false);
  if (!inserted.ok) return json({ ok: false, error: 'ledger_write_failed', detail: inserted.error }, 503);

  const sum = await sbSum('beom_logs', 'delta', `uid=eq.${encodeURIComponent(uid)}`);
  const total = sum.ok ? sum.sum : null;
  if (total !== null) {
    await sbUpdate('pi_users', `uid=eq.${encodeURIComponent(uid)}`, {
      beom_total: total,
      username,
      last_seen_at: new Date().toISOString()
    });
  }

  return json({
    ok: true,
    recorded: true,
    rooms: myRooms.length,
    inflow: totalInflow,
    added: due,
    beomDelta: due * INFLOW_BEOM,
    beomTotal: total,
    badge: totalInflow >= HOST_BADGE_AT
  });
}
