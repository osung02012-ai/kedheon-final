import { NextResponse } from 'next/server';

/**
 * GET /verify → 301 /pass
 *
 *  · 예전에 외부(X·블로그·메일)에 뿌린 /verify 링크의 호환용. 정본은 kedheon.com/pass 하나다.
 *  · middleware.ts 가 /verify 를 리라이트하지 않도록 COMMON_PREFIXES 에 넣어 두었다.
 */

export const dynamic = 'force-dynamic';

export function GET(req: Request) {
  const target = new URL('/pass', req.url);
  return NextResponse.redirect(target, 301);
}
