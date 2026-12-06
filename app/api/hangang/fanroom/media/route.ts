import { bearerToken, readJson, verifyPiAccessToken } from '../../../../lib/piServerAuth';
import { sbFetch, sbSelect, sbStorageUpload, supabaseConfigured } from '../../../../lib/supabaseAdmin';
import { isMissingTable, json } from '../../../../lib/hangangServer';
import { rateLimit } from '../../../../lib/rateLimit';

/**
 * /api/hangang/fanroom/media — 📷 팬심방 사진
 *
 *  POST { data: "data:image/jpeg;base64,..." }  Authorization: Bearer <Pi accessToken>
 *    1. 브라우저가 이미 줄여 보낸 사진(≤ 400KB)만 받는다.
 *    2. Supabase Storage 공개 버킷(hangang-fan)에 올리고 공개 URL을 돌려준다.
 *    3. 스토리지가 없거나 공개 확인이 안 되면 DB 폴백: hidden 행(zone='MEDIA', body='IMGB|data:...')에
 *       넣고 `/api/hangang/fanroom/media?id=...` 주소를 돌려준다. → 스토리지 설정과 무관하게 사진은 뜬다.
 *  GET ?id=123 : DB 폴백 사진을 그대로 내려준다(1년 캐시). 버킷 사진은 Supabase CDN이 직접 준다.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BYTES = 400_000;
const DATA_URL = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/;

interface BlobRow {
  id: number;
  body: string | null;
}

export async function POST(req: Request) {
  const token = bearerToken(req);
  if (!token) return json({ ok: false, error: 'unauthorized' }, 401);
  const verified = await verifyPiAccessToken(token);
  if (!verified.ok) return json({ ok: false, error: 'unauthorized', detail: verified.error }, verified.status);
  const { uid, username } = verified.user;

  if (!supabaseConfigured()) return json({ ok: false, error: 'db_unconfigured' }, 503);

  const limited = rateLimit(`hangangfan:media:${uid}`, 20, 60 * 60_000);
  if (!limited.ok) return json({ ok: false, error: 'too_many_requests', retry: limited.retryAfterSeconds }, 429);

  const input = await readJson(req);
  const data = typeof input.data === 'string' ? input.data : '';
  const match = DATA_URL.exec(data);
  if (!match) return json({ ok: false, error: 'image_invalid' }, 400);

  const bytes = Buffer.from(match[2], 'base64');
  if (bytes.length < 64) return json({ ok: false, error: 'image_invalid' }, 400);
  if (bytes.length > MAX_BYTES) return json({ ok: false, error: 'image_too_large' }, 413);

  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const safeUid = uid.replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 40) || 'guest';
  const path = `${safeUid}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const upload = await sbStorageUpload(path, new Uint8Array(bytes), `image/${match[1]}`);
  if (upload.ok && upload.url) return json({ ok: true, url: upload.url, store: 'bucket' });

  /* 폴백 — 스토리지 없이 DB에 담고 우리 라우트로 내려준다. */
  const inserted = await sbFetch<BlobRow[]>('hangang_fan_posts', {
    method: 'POST',
    body: {
      uid,
      pi_username: username,
      zone: 'MEDIA',
      topic: 'free',
      body: `IMGB|${data}`,
      likes: 0,
      liked_uids: [],
      hidden: true
    },
    prefer: 'return=representation'
  });
  if (!inserted.ok) {
    return json(
      { ok: false, error: isMissingTable(inserted.status, inserted.error) ? 'db_not_ready' : 'upload_failed' },
      503
    );
  }
  const row = Array.isArray(inserted.data) ? inserted.data[0] : null;
  if (!row?.id) return json({ ok: false, error: 'upload_failed' }, 503);
  return json({ ok: true, url: `/api/hangang/fanroom/media?id=${row.id}`, store: 'db' });
}

export async function GET(req: Request) {
  const id = Number.parseInt(new URL(req.url).searchParams.get('id') ?? '', 10);
  if (!Number.isInteger(id) || id <= 0) return new Response('not found', { status: 404 });
  if (!supabaseConfigured()) return new Response('not found', { status: 404 });

  const rows = await sbSelect<BlobRow>('hangang_fan_posts', `select=id,body&id=eq.${id}&hidden=eq.true&limit=1`);
  const body = rows.ok ? (rows.data ?? [])[0]?.body ?? '' : '';
  const match = /^IMGB\|data:(image\/(?:jpeg|png|webp));base64,([\s\S]+)$/.exec(body);
  if (!match) return new Response('not found', { status: 404 });

  const bytes = Buffer.from(match[2], 'base64');
  return new Response(new Uint8Array(bytes), {
    status: 200,
    headers: {
      'Content-Type': match[1],
      'Content-Length': String(bytes.length),
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff'
    }
  });
}
