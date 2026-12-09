# FactFilter 유입 채널(src) 표준 — 카페·X 공유 링크

2026-12-09 추가. 목적은 하나다: **카페·X에서 들어온 방문자가 Pi 인증까지 도달했는지** 나중에 세어
Pi 심사·성과 자료로 쓰는 것. 그 외의 개인정보는 담지 않는다(채널 이름만).

## 1. 링크 형식 (표준)

```
카페 : https://factfilter.kedheon.com/?topic=<slug>&src=cafe
X    : https://factfilter.kedheon.com/?topic=<slug>&src=x
```

- `<slug>` 는 `app/factfilter/topics.ts`·`FactFilterApp.tsx` 의 `LATEST_CHECKS` 슬러그
  (예: `pi-node-mainnet-relay-2026`). `?topic=` 은 그 카드를 펼친 채로 연다(기존 동작 그대로).
- `src` 값 규칙: **영숫자·`_`·`-` 최대 24자**. 그 밖의 값·누락은 전부 `direct`.
  - 쓰는 값: `cafe`(네이버 카페) · `x`(X/트위터) · `threads` · `blog`(네이버 블로그) · `direct`(직접)
- 링크 생성 로직(카드의 `공유 링크 복사`)은 **건드리지 않았다.** 그 버튼은 지금도 `?topic=<slug>` 만 만든다.
  외부에 붙일 때 위 형식으로 `&src=` 를 손으로 덧붙인다.

## 2. 동작

1. 방문 → `PiProvider` 가 주소의 `?src=` 를 읽어 **첫 유입만** `sessionStorage['kd.src']` 에 남긴다
   (`app/lib/attribution.ts` · first-touch, 탭을 닫으면 사라짐).
2. 일반 브라우저면 상단에 **Pi Browser 안내 배너**가 뜬다(`app/components/PiBrowserHintBanner.tsx`).
   - Pi Browser 안(`inPiBrowser === true`)에서는 뜨지 않는다.
   - `주소 복사` 는 **지금 주소 그대로**(`?topic=…&src=…` 포함)를 복사한다 → Pi Browser 주소창에 붙이면
     같은 카드가 펼쳐진 채 열리고 `src` 도 함께 넘어간다.
   - ✕ 로 닫으면 `sessionStorage['kd.pibrowser.hint.dismissed']` — 이번 방문(탭) 동안만 숨는다.
3. Pi 로그인이 성공하면 `PiProvider` 가 **세션(탭)당 1회** `POST /api/pi/session` 을 부른다
   (본문 `{ src }`, 헤더 `Authorization: Bearer <accessToken>`).
4. 서버(`app/api/pi/session/route.ts`)가 토큰을 Pi `/v2/me` 로 다시 검증하고 **한 줄 로그**만 남긴다:

```
[pi/session] uid=<uid> username=<username> app=factfilter src=cafe
```

- DB 테이블·지갑·결제는 건드리지 않는다(마이그레이션 미적용 상태 — 이 라우트는 DB를 쓰지 않는다).
- 실패(토큰 없음·위조·만료)는 `401 {"ok":false,"error":"unauthorized"}` — 클라이언트는 조용히 무시한다.

## 3. 세는 법

Vercel 프로젝트 로그에서 `[pi/session]` 으로 검색해 `src=` 별로 센다. 예:

```
[pi/session] uid=... username=... app=factfilter src=cafe   ← 카페에서 온 인증 1명
```

같은 사람이 탭을 닫고 다시 오면 한 번 더 찍힌다(세션 단위). 정확한 유니크 인원은 `uid` 로 중복을 지운다.

## 4. 검증

```bash
# 배포 확인
curl -sI "https://factfilter.kedheon.com/?topic=pi-node-mainnet-relay-2026&src=cafe" | head -1

# 토큰 없이 호출 → 401 이 정상
curl -s -X POST https://factfilter.kedheon.com/api/pi/session \
  -H 'content-type: application/json' -d '{"src":"cafe"}'
# -> {"ok":false,"error":"unauthorized"}
```
