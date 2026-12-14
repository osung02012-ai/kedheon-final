# Pi 유틸리티 4단계 — FactFilter 심층 리포트 · 증거 봉인(한도 초과분) · 우선 검증

2026-12-15 · 대상 저장소 `osung02012-ai/kedheon-final` · 라이브 `https://factfilter.kedheon.com`

1단계 검증 파이프라인(`verify.ts`) · 권한 원장(`user_entitlements`) · `usePiPayment` 위에
FactFilter 의 유료 지점 세 곳을 올리고, **무료·한도제 봉인과 Pass 우선 검증 혜택이 이중 과금이 되지 않게** 나눴다.
새 결제 경로는 만들지 않았다.

---

## 1. 이번 단계에서 바뀐 것

| # | 항목 | 전 | 후 |
|---|---|---|---|
| 1 | 상품 `factfilter_report`(2 π) | `active:false` | **판매 중** · 제보 1건 심층 리포트 영구 열람(scope=reportId) |
| 2 | 상품 `factfilter_seal`(0.5 π) | `active:false` | **판매 중** · 무료 하루 한도를 넘긴 봉인 **1건**(1회분 크레딧, 30일) |
| 3 | 상품 `factfilter_priority`(0.5 π) | `active:false` | **판매 중** · **비Pass** 이용자의 요청 1건 우선 큐(1회분 크레딧, 30일) |
| 4 | 증거 봉인(`/api/fact/seal`) | 무료·하루 100건에서 끝 | 한도 초과분은 크레딧 1건으로만 기록(무료 한도를 **먼저** 쓴다) |
| 5 | 우선 검증(`/api/fact/request`) | Pass 만 우선 | **Pass 먼저(무료)** → 비Pass 는 0.5 π 크레딧 1건 |
| 6 | 심층 리포트 | 없음 | `GET /api/fact/report/[id]` — 원장 근거 묶음(단계·지표·관련 제보) |
| 7 | 결제 게이트 | 은퇴한 토글 | `usePiPayment('factfilter')` — 잠금 사유를 사실대로("돈은 나가지 않습니다") |

---

## 2. 상품 3종의 역할 (겹치지 않게 나눈 경계)

| 상품 | 가격 | 무엇을 여는가 | 원장(scope) | 기간 |
|---|---|---|---|---|
| `factfilter_report` | 2 π | 그 제보 1건의 심층 리포트 | `factfilter.report` · scope=**reportId** | 영구 |
| `factfilter_seal` | 0.5 π | 무료 하루 한도를 넘긴 **봉인 1건** | `factfilter.seal` · scope=**구매 열쇠** | 30일(미사용 시 만료) |
| `factfilter_priority` | 0.5 π | **비Pass** 이용자의 **요청 1건** 우선 큐 | `factfilter.priority` · scope=**구매 열쇠** | 30일(미사용 시 만료) |

- 기존 2 π 에스크로 상품 `fact_report_escrow_2pi` 와는 별개다(그쪽은 제보 접수 보증금).
- `scopeFrom` 은 세 상품 모두 **필수 metadata** 에 묶여 있다 — 범위 값 없이 지급하면 전체 권한이 되므로
  `grantSpecsFor` 가 빈 배열을 돌려주고 서버가 지급하지 않는다(1단계 규칙 그대로).

### 크레딧의 정체 — 1행 = 1회분
- 구매할 때 클라이언트가 **무작위 열쇠**(`seal-…` / `req-…`)를 만들어 metadata 로 넘긴다.
- 원장 행 하나가 그 열쇠를 scope 로 갖고, 쓰면 서버가 `status='expired'` 로 닫는다
  (`status=eq.active` 조건의 UPDATE = compare-and-set, 같은 열쇠로 두 번 쓰지 못한다).
- 그래서 "결제했는데 안 쓴 크레딧"은 사라지지 않고, 같은 열쇠로 두 번 쓰지도 못한다.

---

## 3. 이중 과금 없음 — 순서가 곧 규칙

정본은 `app/factfilter/lib/factPay.ts` 의 순수 함수다(화면·서버·테스트가 같은 함수를 쓴다).

| 지점 | 규칙 | 코드 |
|---|---|---|
| 봉인 | 무료 한도가 **남아 있으면 결제도 크레딧 소모도 없다** | `sealRouteOf` → `free` / `credit` / `payment_required` |
| 봉인 | 한도를 넘겼고 보유 크레딧이 있으면 **새로 팔지 않고** 남은 것을 쓴다 | 화면 `creditScopeOf`, 서버 `findCredit` |
| 우선 검증 | **Pass 보유자는 무료** — Pass 사용자에게 결제 버튼을 그리지 않고, 서버도 크레딧을 건드리지 않는다 | `priorityRouteOf` → `pass` 우선 |
| 우선 검증 | Pass 와 유료 크레딧은 **같은 우선 큐**(priority=1) — 서로 줄 세우지 않는다 | `priorityLevelOf` |
| 리포트 | 제보 1건 단위. 같은 제보를 두 번 사도 원장 행은 하나(멱등) | scope=reportId + `entitlement_grant` upsert |
| 공통 | 원장이 준비되지 않았으면 **결제창을 열지 않는다**(돈이 먼저 나가는 일 방지) | 카탈로그 `blockedReason:'ledger_not_ready'` |

### 서버 순서 (봉인)
```
① 한도 확인(24시간 내 건수) → 남아 있으면 그대로 무료 봉인 (크레딧 조회조차 하지 않는다)
② 넘겼으면: 열쇠 없음 → 402 {daily_limit, payable:true, pricePi:0.5}
③ 열쇠 있음 → 원장에서 살아 있는 크레딧 찾기(없으면 402 credit_missing, 원장 미적용이면 503)
④ 크레딧 소모(compare-and-set) → 봉인 기록 → 실패하면 소모를 **되돌린다**(status='active')
```
### 서버 순서 (우선 검증)
```
① Pass 판정(무료) → ② Pass 가 없을 때만 열쇠의 크레딧 소모 → ③ 큐 INSERT → 실패 시 크레딧 복구
```

---

## 4. 심층 리포트 — "없던 판정"이 아니라 "원장 근거 묶음"

`GET /api/fact/report/[id]` (Bearer accessToken 필수)

| 응답 | 의미 |
|---|---|
| 401 | π KYC 로그인 없음 |
| 404 `report_not_found` | 서버 원장에 그 제보가 없음(시드·가짜 항목은 열리지 않는다) |
| 503 `ledger_not_ready` | `user_entitlements` 미적용 — 결제 버튼도 그리지 않는다 |
| 402 `report_locked` | 아직 안 산 제보 — `pricePi:2`, `productId:factfilter_report` |
| 200 | 아래 내용 |

담는 것은 서버가 실제로 가진 것뿐이다(`app/factfilter/lib/deepReport.ts`):
- 접수 내용·유형·국가·접수번호, 근거 원문 URL, 현재 **단계**(접수 → 근거 확인 → 시민 패널 → 원장 확정)
- 지표: 접수 후 경과일 · 같은 대상 제보 수 · 시민 참여 수 · 판정 분포(지지·반대·보류)
- 같은 대상을 가리키는 다른 제보(이름 일치 + 근거 URL 일치, DB 에서 실제 조회)
- 고지: **확정 판정이 아니라는 문장**을 항상 함께 내려보낸다. 모르는 상태는 가장 낮은 단계로 둔다.

---

## 5. 화면 (`app/factfilter/FactFilterApp.tsx` · `app/factfilter/DeepReportPanel.tsx`)

- `usePiPayment('factfilter')` 하나로 카탈로그·권한·결제를 읽는다. 금액은 카탈로그(서버 상수)만 표시한다.
- 결제를 열지 않는 경우 — **돈이 나가지 않는 이유를 그대로** 보여 준다.
  | 상태 | 화면 | 돈 |
  |---|---|---|
  | Pi Browser 밖 | "결제는 Pi Browser 앱 안에서만 됩니다 … 돈은 나가지 않습니다" | 움직이지 않음 |
  | 원장 `not_ready` | "준비 중 — 서버 원장이 준비되면 열립니다 … 돈은 나가지 않습니다" | 움직이지 않음 |
  | π KYC 미로그인 | 지갑 인증 안내 | 움직이지 않음 |
  | 결제 취소·서버 확인 미확정 | 취소 / "서버 확인이 아직" — 성공으로 표시하지 않음 | 서버 응답 그대로 |
- 봉인 화면: `오늘 무료 봉인 used/cap · 남은 N건` → 한도가 남아 있으면 그대로 봉인 버튼,
  소진되면 버튼이 `추가 봉인 0.5 π (무료 한도 초과분 1건)` 로 바뀐다(보유 크레딧이 있으면 그 크레딧으로).
- 우선 검증 줄: Pass 면 `Pass · 무료 혜택`, 아니면 `우선 접수 0.5 π` 버튼 + **결제 전에 무엇을 사는지** 한 줄 설명.
- 심층 리포트: 원장 목록의 **서버 제보에만** `심층 검증 리포트 열람` 이 붙고, 잠겨 있으면 가격과 이유를 보여 준다.
- 무박스·모노크롬 1px 선, KR/EN. `?topic=` SSR 구조와 `?lang=` 첫 페인트는 건드리지 않았다.

---

## 6. 테스트

```
npx tsc --noEmit        통과
npm run build           통과 (/api/fact/report/[id] 라우트 포함)
npm run check:pass      통과 (앱 6 · 상품 14 · capability 5)
npm run test:pay        29건 통과 (판매 잠금 검사를 5단계 상품으로 교체)
npm run test:fanroom    19건 통과 (4단계는 판매 중, 5단계만 잠김으로 갱신)
npm run test:lang       16건 통과
npm run test:factfilter 19건 통과 (신규)
eslint                  신규 오류 0 (기존 3건: CountryPicker setQ · 탭 `as any` 2곳)
```

`test:factfilter` 19건: 상품 역할·scope(4) · 이중 과금 순서(4) · 크레딧 열쇠·만료 집계(3) ·
심층 리포트 단계·지표·결론 금지(3) · 서버/화면 배선 정적 검사(5).

---

## 7. 실서버 검수 (2026-12-15 02:2x KST, 배포 `41b7ec1`)

| 확인 | 결과 |
|---|---|
| `GET /api/pay/catalog?app=factfilter` | 세 상품 `active:true` · `metadataRequired` 가 `["product","seal"]`·`["product","request"]`·`["product","reportId"]` 로 갱신 · `ledger:"not_ready"` 라 `sellable:false` + `blockedReason:'ledger_not_ready'` (마이그레이션 전 — 화면은 '준비 중') |
| `GET /api/fact/seal` (익명) | 200 · `cap:100` `cooldownSeconds:15` `productId:factfilter_seal` `pricePi:0.5` `used:null` `authenticated:false` |
| `GET /api/fact/seal` (위조 토큰) | 200 · `authenticated:false` (오류로 죽지 않고 원장 숫자만 숨김) |
| `GET /api/fact/report/1` (익명) | 401 `unauthorized` |
| `GET /api/fact/report/1` (위조 토큰) | 401 `Pi accessToken rejected` |
| `GET /api/fact/report/abc` | 400 `report_id_invalid` |
| `POST /api/fact/seal` (익명) | 401 — 토큰 없이는 아무것도 기록되지 않는다 |
| `POST /api/fact/request` (익명) | 401 |
| 화면 KR — 팩트체크 탭 | `⚡ 우선 검증 · 0.5 π` + `우선 접수 0.5 π 🔒` 버튼 + "0.5 π 결제 1건으로 이 요청 1건만 우선 큐에 …Pass 보유자는 무료" |
| 화면 KR — 증거 봉인 탭 | `무료 봉인은 하루 100건입니다` + `SHA-256 지문으로 원장 봉인 (+5 BEOM)` (미로그인 → 결제 없음) |
| 화면 EN | `⚡ Priority review · 0.5 π` · `Priority 0.5 π` · `100 free seals a day` — KR/EN 모두 노출 |
| 우선 접수 버튼 클릭(미로그인) | "Pi wallet verification required" 안내 시트만 열림 — **결제창 없음, 돈 안 나감** |
| 콘솔 오류·미처리 예외 | 탭 전환·버튼 클릭 동안 0건(`window.onerror`·`unhandledrejection` 캡처) |
| 가로 넘침 | 1280px `scrollWidth 1270` 0건 · 390px(iframe 측정) `scrollWidth 380` 0건 |
| `?topic=pi-surge-enterprise-2026` | 200 · 서버 HTML 에 `aria-expanded="true"` 카드·결론·출처 포함(SSR 유지) · 우선 검증 줄도 SSR 에 포함 |
| 스크린샷 | `downloads/factfilter-stage4-priority-ko-2026-12-15.png` · `downloads/factfilter-stage4-seal-quota-ko-2026-12-15.png` · `downloads/factfilter-stage4-seal-en-2026-12-15.png` · `downloads/factfilter-stage4-topic-ssr-ko-2026-12-15.png` |

검수하지 못한 것: **Pi Browser 실기기 결제 end-to-end**. Pi 로그인·결제는 Pi Browser 안에서만 열리고,
지금은 원장(`user_entitlements`)도 아직 적용 전이라 결제 자체가 잠겨 있다(§8). 서버 쪽 규칙·권한·크레딧 소모는
단위 테스트 19건으로 덮었고, 실제 돈이 오가는 경로는 마이그레이션 뒤 실기기에서 1회 확인해야 한다.

---

## 8. 남은 것 (주군 1회 작업)

1. Supabase SQL Editor 에서 `supabase/migrations/20261209_pay_events.sql` → `20261215_pi_utility_entitlements.sql` 실행
   (2·3단계와 같은 작업). 그러면 `ledger: ready` 가 되고 세 상품이 `sellable:true` 로 열린다.
2. 확인: `GET /api/pay/catalog?app=factfilter` → `factfilter_report`·`factfilter_seal`·`factfilter_priority`
  `sellable:true`, `ledger:"ready"`.
3. Pi Browser 실기기에서 ① 한도 초과 봉인 0.5 π ② 우선 접수 0.5 π ③ 심층 리포트 2 π 를 각 1회 end-to-end
   (승인 → 완료 → `transaction_verified` → 원장 → 효과) 확인. Pi 결제·로그인은 Pi Browser 안에서만 열린다.

다음 단계: 5단계 월남뽕(`wnb_growth`) → 6단계 Civil.
