import { bearerToken, readJson, verifyPiAccessToken } from '../../../../lib/piServerAuth';
import { sbFetch, supabaseConfigured } from '../../../../lib/supabaseAdmin';
import { cleanText, json } from '../../../../lib/hangangServer';
import { rateLimit } from '../../../../lib/rateLimit';
import {
  CUSTOM_TOPIC,
  customRoomKey,
  encodeRoomMeta,
  normalizeFanCountry,
  parseRoom,
  ROOM_NAME_MAX,
  roomMetaZone,
  slugFromName
} from '../../../../hangang/lib/fanroom';
import { FANROOM_ACCESS, freePathsOf } from '../../../../hangang/lib/fanroomAccess';
import {
  ledgerStateOf,
  roomEntitlementOf,
  roomKeyTaken,
  roomMetaOf,
  viewerSignals
} from '../../../../lib/hangangFanroomServer';

/**
 * /api/hangang/fanroom/open — 🚪 새 팬방 개설 (등급 무료 경로 + 1 π 결제 경로)
 *
 *  GET  : 지금 개설할 수 있는지(등급 충족·원장 준비 상태·가격)를 사실대로 알려 준다.
 *  POST : { country, name, slug?, topic? } — 방 정보 행(zone='R:<방 열쇠>') 하나를 남긴다.
 *
 *  여는 길은 두 가지, 서버가 둘 다 판정한다.
 *    ① 등급 — 마패 등급 ≥ 3 · Pass 활성 · 누적 BEOM ≥ 500 중 하나 (무료, 30일)
 *    ② 결제 — `hangang_fanroom_open`(1 π · 30일) 완료 뒤 원장에 남은 그 방의 권한
 *  결제는 공통 파이프라인(/api/pi/approve·complete + user_entitlements)이 처리하고,
 *  이 라우트는 **원장에 남은 사실**만 읽는다(클라이언트의 '냈다'는 말을 믿지 않는다).
 *  원장·결제가 준비되기 전에는 결제창을 열지 않는다 — 화면이 '준비 중'을 띄운다(돈 안 나감).
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const token = bearerToken(req);
  if (!token) return json({ ok: false, error: 'unauthorized' }, 401);
  const verified = await verifyPiAccessToken(token);
  if (!verified.ok) return json({ ok: false, error: 'unauthorized', detail: verified.error }, verified.status);
  const { uid, username } = verified.user;

  const [signals, ledger] = await Promise.all([viewerSignals(uid, username), ledgerStateOf()]);
  const freePaths = freePathsOf(signals);
  return json({
    ok: true,
    signedIn: true,
    canOpenFree: freePaths.length > 0,
    freePaths,
    signals,
    freeRule: {
      mapaeLevel: FANROOM_ACCESS.freeMapaeLevel,
      beomTotal: FANROOM_ACCESS.freeBeomTotal,
      passGrants: FANROOM_ACCESS.passGrantsFree
    },
    prices: { open: { pi: FANROOM_ACCESS.openPi, days: FANROOM_ACCESS.openDays } },
    ledger
  });
}

export async function POST(req: Request) {
  const token = bearerToken(req);
  if (!token) return json({ ok: false, error: 'unauthorized' }, 401);
  const verified = await verifyPiAccessToken(token);
  if (!verified.ok) return json({ ok: false, error: 'unauthorized', detail: verified.error }, verified.status);
  const { uid, username } = verified.user;

  const limited = rateLimit(`hangangfan:open:${uid}`, 3, 3_600_000);
  if (!limited.ok) return json({ ok: false, error: 'too_many_requests', retry: limited.retryAfterSeconds }, 429);

  const input = await readJson(req);
  const country = normalizeFanCountry(cleanText(input.country, 8));
  const name = cleanText(input.name, ROOM_NAME_MAX).replace(/\s+/g, ' ');
  const slug = cleanText(input.slug, 12).toUpperCase() || slugFromName(name);

  if (name.length < 2) return json({ ok: false, error: 'name_short' }, 400);
  const key = customRoomKey(country, slug);
  if (!key) return json({ ok: false, error: 'slug_invalid' }, 400);

  if (!supabaseConfigured()) return json({ ok: false, error: 'db_unconfigured' }, 503);

  const ref = parseRoom(key);
  const existing = await roomMetaOf(ref);
  if (existing || (await roomKeyTaken(key))) return json({ ok: false, error: 'key_taken', room: key }, 409);

  /* ① 등급 무료 경로 */
  const signals = await viewerSignals(uid, username);
  const freePaths = freePathsOf(signals);
  let via: 'grade' | 'pi' | null = freePaths.length > 0 ? 'grade' : null;

  /* ② 결제 경로 — 원장에 남은 그 방의 개설 권한만 인정한다. */
  if (!via) {
    const paid = await roomEntitlementOf(key, uid, username, 'hangang.fanroom.open');
    if (paid.level > 0) via = 'pi';
  }

  if (!via) {
    const ledger = await ledgerStateOf();
    return json(
      {
        ok: false,
        error: 'open_required',
        room: key,
        freePaths,
        freeRule: {
          mapaeLevel: FANROOM_ACCESS.freeMapaeLevel,
          beomTotal: FANROOM_ACCESS.freeBeomTotal,
          passGrants: FANROOM_ACCESS.passGrantsFree
        },
        prices: { open: { pi: FANROOM_ACCESS.openPi, days: FANROOM_ACCESS.openDays } },
        ledger
      },
      403
    );
  }

  const now = Date.now();
  const until = new Date(now + FANROOM_ACCESS.premiumDays * 24 * 60 * 60 * 1000).toISOString();
  const body = encodeRoomMeta({
    name,
    topic: CUSTOM_TOPIC,
    hostUid: uid,
    hostName: username || '',
    openedAt: new Date(now).toISOString(),
    until,
    via
  });

  const inserted = await sbFetch<{ id: number }[]>('hangang_fan_posts', {
    method: 'POST',
    body: {
      uid,
      pi_username: username,
      zone: roomMetaZone(key),
      topic: CUSTOM_TOPIC,
      body,
      likes: 0,
      liked_uids: [],
      hidden: true
    },
    prefer: 'return=representation'
  });
  if (!inserted.ok) return json({ ok: false, error: 'open_failed', detail: inserted.error }, 503);

  return json({ ok: true, room: key, name, premiumUntil: until, via, host: username });
}
