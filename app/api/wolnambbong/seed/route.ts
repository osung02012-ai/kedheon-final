import { NextResponse } from 'next/server';
import { rateLimit } from '../../../lib/rateLimit';
import { sbRpc } from '../../../lib/supabaseAdmin';
import { bearerToken, verifyPiAccessToken } from '../../../lib/piServerAuth';
import {
  handleBonusClaim,
  handleBonusState,
  retentionConfig,
  type VerifyResult
} from '../../../lib/wolnambbongRetention';
import { supabaseRetentionStore } from '../../../lib/wolnambbongRetentionStore';

/**
 * /api/wolnambbong/seed — 오늘의 보너스 상태 조회 · 수령 (Pi 로그인 전용)
 *
 *  GET  ?device=<기기ID>&chips=<보유 칩>&ante=<최소 앤티>
 *    → { ok, available, piRequired, pi, piVerified, copy, amounts, login, daily, bonusTotal, day }
 *      copy : 화면 문구 키 — 'login'(미인증) · 'revive'(칩<앤티) · 'attendance' · 'claimed'(오늘 받음)
 *      (chips·ante 는 **문구 선택용**일 뿐, 지급 판정에는 쓰지 않는다)
 *
 *  POST { device, kind?: 'daily'|'login', accessToken?, chips?, ante? }
 *    · 기본 kind='daily'. 익명 요청은 401(또는 403) `pi_required` — 지급하지 않는다.
 *    · 신원은 서버가 정한다: accessToken → Pi Platform API(/v2/me) 확인, 없으면 이미 인증된
 *      기기 연결(wnb_players.pi_verified). 둘 다 아니면 지급 없음.
 *    · 같은 날 두 번째 요청은 200 + grant.granted=false + already_claimed (지급은 1회뿐).
 *    · 최초 로그인 보너스는 계정(정규화 @)당 1회 — 기기·캐시를 바꿔도 다시 나가지 않는다.
 *
 *  - 판정·원장은 DB(wnb_retention_claim)가 최종 방어한다(계정 락 + grant_key UNIQUE).
 *  - DB 미연결·마이그레이션 전에는 available:false 로 끝난다. **기기 기준 대체 지급은 없다**
 *    (예전처럼 로컬로 지급하던 폴백을 없앴다 — 보너스는 Pi 로그인 전용이 원칙).
 *  - service_role 키는 서버에서만 쓰고 응답·로그로 내보내지 않는다.
 *  - 환금성 없음: 보너스 칩도 무료 활동 점수다. 환전·출금·양도할 수 없다.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' } as const;

function json(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

/** 확인된 @ 을 기기와 연결한다 — 다음 요청은 토큰 없이도 같은 계정으로 인정된다. */
async function linkIdentity(device: string, username: string): Promise<void> {
  try {
    await sbRpc('wnb_pi_link', { p_device: device, p_username: username, p_verified: true });
  } catch {
    /* 연결은 보조 — 실패해도 이번 지급은 확인된 토큰으로 진행된다 */
  }
}

const deps = {
  store: supabaseRetentionStore,
  verifyToken: async (token: string): Promise<VerifyResult> => {
    const r = await verifyPiAccessToken(token);
    return r.ok ? { ok: true, username: r.user.username } : { ok: false, status: r.status, error: r.error };
  },
  linkIdentity
};

export async function GET(req: Request) {
  const url = new URL(req.url);
  const result = await handleBonusState(
    {
      device: url.searchParams.get('device'),
      chips: url.searchParams.get('chips'),
      ante: url.searchParams.get('ante'),
      config: retentionConfig(process.env)
    },
    { store: supabaseRetentionStore }
  );
  return json(result.body, result.status);
}

export async function POST(req: Request) {
  const limiter = rateLimit('wnb-seed:' + (req.headers.get('x-forwarded-for') || 'local'), 20, 60_000);
  if (!limiter.ok) return json({ ok: false, error: 'too_many_requests', retry: limiter.retryAfterSeconds }, 429);

  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: 'bad_json' }, 400);
  }

  const token = typeof body.accessToken === 'string' && body.accessToken.trim()
    ? body.accessToken.trim()
    : bearerToken(req);

  const result = await handleBonusClaim(
    {
      device: body.device,
      kind: body.kind,
      token,
      chips: body.chips,
      ante: body.ante,
      config: retentionConfig(process.env)
    },
    deps
  );
  return json(result.body, result.status);
}
