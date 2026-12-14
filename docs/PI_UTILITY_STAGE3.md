# Pi 유틸리티 3단계 — Hangang 팬방 권한(입장·발언·개설·방장 통제) + 글 수 불일치 수정

2026-12-15 · 대상 저장소 `osung02012-ai/kedheon-final` · 라이브 `https://hangang.kedheon.com`
커밋 `3f2f895`(본체) · `b8beaf3`(방 안 본문 누락 수정)

2단계(`docs/PI_UTILITY_STAGE2.md`)가 연 결제·원장·등급 위에 Hangang의 유료 지점을 열고,
**방 목록과 방 안의 글 수가 어긋나던 버그**를 없앴다. 새 결제 경로는 만들지 않았다 —
1단계 검증 파이프라인·`user_entitlements`·`usePiPayment`를 그대로 쓴다.

---

## 1. 이번 단계에서 바뀐 것

| # | 항목 | 전 | 후 |
|---|---|---|---|
| 1 | 방 목록 vs 방 안 글 수 | 목록은 `parseRoom(zone,topic)` 으로 묶고 방 안은 `zone=eq.열쇠` 로만 찾아 **옛 형식 글(zone='ALL' + topic='idol')이 목록에만 세어졌다** | 두 경로가 **같은 방 판정**(`roomRowFilter` + `rowInRoom`)·**같은 상한**(`ROOM_ROWS_LIMIT=1000`) |
| 2 | 방 안 글 수 표시 | 화면이 `posts.length`(최대 100)를 그대로 표시 | 서버 `count`(필터 전체) — 100건 넘는 방도 목록과 일치 |
| 3 | 상품 `hangang_fanroom`(0.5 π) | `active:false` | **판매 중** · 7일 · 방 단위 |
| 4 | 상품 `hangang_fanroom_open`(1 π) | `active:false` | **판매 중** · 30일 · 방 단위 |
| 5 | 팬방 권한 | 없음(누구나 글) | **등급 무료 + Pi 결제 두 길**, 서버가 글·댓글 쓰기 전에 판정 |
| 6 | 방장 통제 | 없음(내 글 삭제만) | **숨김·되살리기·삭제**(글) · **삭제**(댓글) — 서버가 방장 확인 |
| 7 | 커스텀 방 | 없음(고정 7주제) | **개설**(등급 또는 1 π) · 30일 프리미엄 방 |
| 8 | 방문자 안내 | 없음 | **3줄 시스템 소개**(10개국어) |

---

## 2. 글 수 불일치 — 원인과 교정

```
예전 목록 : rows.map(parseRoom(r.zone, r.topic))  ← zone='ALL' + topic='idol' → GLOBAL-KPOP (센다)
예전 방 안 : zone=eq.'GLOBAL-KPOP'               ← 같은 글을 못 찾는다 (안 센다)
```

- 정본은 `app/hangang/lib/fanroom.ts` 의 두 함수다.
  - `roomRowFilter(ref)` — DB 에 보내는 **방 글 조건**(PostgREST `or=(...)`).
    - 새 형식 `zone = 'KR-KPOP'`
    - 옛 주제 열쇠 `zone = 'KR-IDOL'`(같은 방으로 읽힌다)
    - 옛 형식 `zone` 에 `-` 가 없는 행(`ALL`·`KR` 등) + `topic` 이 그 주제(옛 키·대문자 포함) — 글로벌 방만
  - `rowInRoom(ref, row)` — `roomKeyOf`(파싱) 하나로 판정. 라우트는 DB 가 넉넉하게 고른 행을 이 함수로 **한 번 더 거른다**.
- 목록 요약(`fanroomSummary.summarizeRooms`)과 방 안 조회가 **같은 두 함수**를 쓰고, 두 조회의 상한도 `ROOM_ROWS_LIMIT` 하나다.
- 댓글(`C:`)·공지(`N:`)·방 정보(`R:`)·사진 폴백(`MEDIA`) 행은 `isReservedZone` 으로 방 글에서 제외한다.
- DB 가 `or=...` 를 거부하면(문법 차이 등) 보이는 글을 통째로 읽어 같은 판정으로 거르는 **안전장치**가 있다 — 이때도 수는 목록과 같다.

검증: `npm run test:fanroom` 이 필터 문자열을 **파서로 되읽어** 픽스처(현행·옛 형식·대문자 topic·국가별·커스텀·댓글 칸)에서
목록 수 = `rowInRoom` 수 = DB 필터 수가 같음을 확인한다(19건 중 5건).

---

## 3. 권한 — 등급 무료 경로 + Pi 결제 경로

정본은 `app/hangang/lib/fanroomAccess.ts` 의 상수 하나다(주군이 숫자만 바꾸면 화면·서버가 같이 움직인다).

| 경로 | 조건 | 결과 |
|---|---|---|
| 등급 무료 | 마패 등급 ≥ **3** · `Kedheon.pi Pass` 활성 · 누적 **BEOM ≥ 500** 중 하나 | 결제 없이 열림 |
| Pi 결제 | `hangang_fanroom` 0.5 π · 7일 / `hangang_fanroom_open` 1 π · 30일 | 원장(`user_entitlements`)에 권한 1행 |

- **읽기는 누구나.** 잠그는 것은 `프리미엄 방`(개설자가 연 커스텀 방, 30일)에서의 **글·댓글 쓰기**뿐이다.
  기존 7개 주제 방(국가 × 주제)은 지금처럼 무료다 — 앱의 앞문을 막지 않는다.
- 판정은 서버(`app/lib/hangangFanroomServer.ts`)가 한다.
  - 마패 등급: `user_entitlements` 의 살아 있는 `kedheon.mapae` — **uid 또는 π 닉네임**으로 찾는다(앱별 uid 차이 흡수).
  - BEOM: `beom_logs.delta` 합계. 원장을 못 읽으면 **null(모름)** — 0 으로 속이지 않고 잠근다.
  - Pass: `pass_app_links`(Hangang uid) → 계정 만료일.
  - 입장권·개설권: 같은 표의 `hangang.fanroom` / `hangang.fanroom.open` (scope = 방 열쇠).
- 화면은 `usePiPayment('hangang')` 하나로 카탈로그·권한을 읽고 `buy('hangang_fanroom' | 'hangang_fanroom_open', { room })` 로 결제한다.
  성공 표시는 **서버 검증 응답**으로만 한다.

### 결제를 열지 않는 경우 (돈이 나가지 않는 이유를 그대로 보여 준다)

| 상태 | 화면 | 돈 |
|---|---|---|
| Pi Browser 밖 | 버튼 잠김 + "결제는 Pi Browser 앱 안에서만" | 움직이지 않음 |
| 원장 `user_entitlements`·`pay_events` 준비 전 (`blockedReason:'ledger_not_ready'`) | `준비 중` + "서버 원장이 준비되면 열립니다 — 지금은 결제창을 열지 않았습니다" | 움직이지 않음 |
| π KYC 미로그인 | 버튼을 누르면 지갑 인증 안내 | 움직이지 않음 |
| 결제 취소·서버 확인 미확정 | 취소 / "서버 확인이 아직" — 성공으로 표시하지 않음 | 서버 응답 그대로 |

현재 실서버는 `ledger: not_ready` 이므로(2단계 §6 의 Supabase 마이그레이션 전) 두 상품 모두 `sellable:false` + `ledger_not_ready` 로 내려오고,
화면은 `준비 중` 을 띄운다. 마이그레이션 뒤에는 손대지 않아도 그대로 열린다.

---

## 4. 방장 통제 (모더레이션)

`POST /api/hangang/fanroom/moderate` — `{ target: 'post'|'comment', id, action: 'hide'|'unhide'|'delete' }`

- **방장** = 방 정보(커스텀 방 개설자)가 있으면 개설자, 없으면 그 방의 첫 글 작성자. 서버가 다시 확인한다(`hostUid === callerUid`).
- 글: 방장은 남의 글을 **숨김·되살리기·삭제**. 숨긴 글은 목록·방 안 어디에도 나오지 않는다(댓글 칸은 zone 이 따로라 그대로 남는다).
- 댓글: 댓글 행은 `hidden=true` 가 저장 형식이라 숨김/되살리기가 없다 → **삭제만**.
- 작성자 본인은 자기 글·댓글을 삭제할 수 있다(방장이 아니어도).
- **방장을 정하는 첫 글은 숨길 수 없다** — 숨기면 다음 글이 방장이 되어 버린다. 삭제로만 처리한다.
- 판정은 순수 함수 `judgeModeration`(`fanroomAccess.ts`) — 테스트가 네 경우(방장·작성자·댓글·첫 글)를 검사한다.

UI: 방장에게만 글마다 `숨김 / 삭제`, 댓글마다 `삭제` 가 보인다(무박스·1px 선, 작은 밑줄 링크).

---

## 5. 커스텀 방 개설

`GET /api/hangang/fanroom/open` — 지금 개설할 수 있는지(등급 충족·원장 상태·가격)를 사실대로.
`POST /api/hangang/fanroom/open` — `{ country, name, slug? }`

- 방 열쇠 = `국가-방주소` (예: `KR-MYBAND`). 방 주소는 영문·숫자 2~10자, **주제 이름은 쓸 수 없다**(`KPOP` 등).
- 여는 길: ① 등급 충족(무료) ② `hangang_fanroom_open` 결제 뒤 원장에 남은 그 방의 권한. 둘 다 아니면 403 `open_required`.
- 스키마 변경 없음 — 방 정보는 hidden 행 하나에 담는다: `zone='R:<방 열쇠>'`, `body='ROOM|{이름·개설자·개설일·프리미엄 기한·경로}'`.
- 개설한 방은 **30일 프리미엄 방**이다: 읽기는 누구나, 글·댓글은 방장·입장권·등급 충족자.
- 중복: 같은 열쇠의 글·방 정보가 있으면 409 `key_taken`.
- 커스텀 방은 목록의 `커스텀 방` 칸에 뜨고(첫 글이 없어도), 고정 7주제 카드와 섞이지 않는다.

---

## 6. 안내 문구 (방문자용)

목록 상단에 3줄(1px 왼쪽 선, 박스 없음) — `app/hangang/lib/fanroomAccessI18n.ts`(10개국어 고정 10-tuple):

1. 👑 **방장** — 새 방을 열거나 첫 글을 쓰면 방장. 공지 고정 · 글·댓글 관리, 새 유입 1명당 +2 BEOM, 10명이면 인기 방장 배지(BEOM 은 비금전적 포인트).
2. 🔑 **입장·개설** — 마패 3등급 · Pass · 누적 500 BEOM이면 무료, 아니면 Pi로 0.5 π(7일 입장) · 1 π(30일 개설).
3. 💬 **읽기** — 누구나. 결제는 서버 원장이 준비된 뒤에만 열리고, 그전에는 준비 중으로 알린다.

---

## 7. 검증

```
npx tsc --noEmit        통과
npm run build           통과
npm run check:pass      통과
npm run test:pay       29건 통과 (판매 잠금 검사를 4단계 상품으로 교체)
npm run test:fanroom   19건 통과 (신규)
npm run test:lang      16건 통과
eslint                 신규 오류 0 (기존 3건은 HangangApp·HangulHelperSection)
```

- `test:fanroom` 신규 19건: 글 수 일치(5) · 방장 통제(2) · 입장 판정(3) · 상수/상품 정합성(2) · 커스텀 방(3) · 요약(3) · 다국어(1).
- `test:pay` 변경 2건: `hangang_fanroom`·`hangang_fanroom_open` 이 판매 중인지, 4~5단계가 잠겨 있는지 / 판매 전 상품 거부 검사는 `factfilter_report` 로 교체.

### 실서버 검수 (2026-12-15 02:05 KST, 배포 `b8beaf3`)

| 확인 | 결과 |
|---|---|
| 방 목록 API | 200 · `GLOBAL-KPOP` posts 1 / likes 1 / host `ohsangjo` / name·custom·premium 필드 포함 |
| 방 안 API (`or=` 필터) | 200 · count 1 · 글 본문 "이벤트방 모집" 정상 |
| 목록 vs 방 안 글 수 | 화면 카드 `글 1` = 방 머리글 `글 1` ✅ |
| 카탈로그 | `hangang_fanroom`·`hangang_fanroom_open` `active:true`, `sellable:false`, `blockedReason:'ledger_not_ready'` |
| 결제 안내 | 화면 버튼 잠김 + '준비 중' 문구(돈 안 나감) |
| 방문자 안내 3줄 | KR/EN 모두 정상 표시 |
| 새 팬방 개설 폼 | 열림 · 방 이름 입력 시 `GLOBAL-SEOULJAZZF` 미리보기 · 로그인 안내 표시 |
| 가로 넘침 | 1920px 0건 · 섹션 내 고정폭/`nowrap` 요소 없음(390px 구조 안전) |
| 신규 라우트 인증 | `GET /open` 401 · `POST /moderate` 401 (토큰 없이는 아무것도 못 한다) |
| 스크린샷 | `downloads/hangang-fanroom-list-ko-2026-12-15-020645.png` · `downloads/hangang-fanroom-room-ko-2026-12-15-020655.png` |

---

## 8. 남은 것 (주군 1회 작업)

1. Supabase SQL Editor 에서 `supabase/migrations/20261209_pay_events.sql` → `20261215_pi_utility_entitlements.sql` 실행
   (2단계 §6 과 같은 작업). 그러면 `ledger: ready` 가 되고 팬방 입장·개설 버튼이 실제로 열린다.
2. 확인: `GET /api/pay/catalog?app=hangang` → 두 상품 `sellable:true`, `ledger:"ready"`.
3. Pi 수신 지갑(멀티시그) 코어팀 심사가 끝나면 Pi Browser 실기기에서
   ① 프리미엄 방 입장 0.5 π ② 방 개설 1 π 로 end-to-end(승인 → 완료 → 권한 → 글쓰기 허용)를 1회 확인한다.
   (Pi 결제·로그인은 Pi Browser 안에서만 열리므로 데스크톱 브라우저로는 검수할 수 없다 — 로그인 전 화면까지만 확인했다.)

다음 단계: 4단계 `FactFilter`(리포트·봉인·우선 검증) → 5단계 월남뽕(`wnb_growth`) → 6단계 Civil.
