import { NextResponse } from 'next/server';
import { bearerToken, readJson, verifyPiAccessToken } from '../../../lib/piServerAuth';
import { appIdFromRequest } from '../../../lib/piAppContext';
import { sanitizeSrc } from '../../../lib/attribution';

/**
 * POST /api/pi/session — Pi 로그인 성공 기록(트래픽 집계)
 * ------------------------------------------------------
 * 목적: 네이버 카페·X 등에서 들어온 방문자가 **Pi 인증까지 도달**했는지 나중에 세어
 *       Pi 심사·성과 자료로 쓰기 위함이다. 그 외의 일은 하지 않는다.
 *
 *  - Authorization: Bearer <accessToken> 을 서버가 Pi Platform API /v2/me 로 **직접 검증**하고
 *    거기서 받은 uid·username 만 기록한다. 본문의 uid/username 은 신뢰하지 않는다
 *    (/api/pi/verify · /api/pi/approve 와 같은 방식).
 *  - 남기는 것은 **비밀값 없는 한 줄 로그**뿐이다(Vercel Function 로그):
 *      [pi/session] uid=<uid> username=<username> app=factfilter src=<src>
 *  - DB 테이블·지갑·결제는 건드리지 않는다(마이그레이션 미적용 상태 — 이 라우트는 DB를 쓰지 않는다).
 *  - src 는 유입 채널: 영숫자·`_`·`-` 최대 24자만 허용, 그 밖의 값은 direct (app/lib/attribution).
 *  - 실패는 전부 401 { ok:false, error:'unauthorized' } — 클라이언트는 조용히 무시한다.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** 로그 한 줄에 값이 끼어들지 못하게 개행·탭을 지우고 길이를 자른다. */
function oneLine(value: string, max = 64): string {
  return value.replace(/[\r\n\t]+/g, ' ').trim().slice(0, max);
}

export async function POST(req: Request) {
  const body = await readJson(req);
  const headerToken = bearerToken(req);
  const bodyToken = typeof body.accessToken === 'string' ? body.accessToken.trim() : '';
  const token = headerToken || bodyToken;
  const src = sanitizeSrc(body.src);

  if (!token) {
    return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });
  }

  const verified = await verifyPiAccessToken(token);
  if (!verified.ok) {
    return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });
  }

  const { uid, username } = verified.user;
  const app = appIdFromRequest(req);
  console.log(`[pi/session] uid=${oneLine(uid)} username=${oneLine(username)} app=${app} src=${src}`);

  return NextResponse.json({ ok: true, uid, username });
}
