# Pi 유틸리티 1단계 — 공통 결제 검증 모듈 · 원장 · 권한

2026-12-15 · 대상 저장소 `osung02012-ai/kedheon-final` · 라이브 `https://kedheon.com`

2~5단계(마패·Pass / Hangang 팬방 / FactFilter 리포트·봉인·우선 / 월남뽕 성장)가
**같은 검증·원장·권한 경로**에 올라탈 수 있게 만든 기반이다. 새 화면은 상품 1개를 등록하고
`usePiPayment` 로 결제하면 되고, 결제 경로를 다시 만들지 않는다.

---

## 1. 파일 지도

| 파일 | 역할 |
|---|---|
| `app/lib/payments/verify.ts` | **검증 파이프라인** — approve · complete · incomplete 공통 규칙 |
| `app/lib/payments/entitlements.ts` | 권한 원장 지급·조회 (payment_id 멱등) |
| `app/lib/payments/catalog.ts` | 화면에 내보내는 카탈로그(서버 상수만) |
| `app/lib/registry/products.ts` | 상품 정본 — 가격·필수 metadata·권한(`grant`)·`active` |
| `app/lib/registry/entitlements.ts` | 권한 키 정본 (`kedheon.mapae`, `hangang.fanroom` …) |
| `app/api/pay/catalog` | `GET` 판매 상품·가격·판매 여부 |
| `app/api/pay/entitlements` | `GET` 내 권한 조회 / 로그인 없으면 원장 준비 상태만 |
| `app/lib/piPaymentClient.ts` | 클라이언트 결제 헬퍼 (카탈로그 → 결제 → **서버 검증**) |
| `app/components/usePiPayment.ts` | 위 헬퍼의 React 훅 |
| `supabase/migrations/20261215_pi_utility_entitlements.sql` | `user_entitlements` 표 + `entitlement_grant()` + `pay_events.kind` 확장 |
| `tests/pay_verify_test.js` | 규칙 단위 테스트 29건 (`npm run test:pay`) |

---

## 2. 검증 규칙 (한 결제가 통과해야 하는 것)

`verifyPayment({ app, paymentId, uid, stage })` 가 Pi Platform 원본 `GET /v2/payments/{id}` 를
읽어 아래를 **모두** 확인한다. 하나라도 어긋나면 승인·완료·권한 부여로 넘어가지 않는다.

| # | 확인 | 실패 코드 |
|---|---|---|
| 1 | 결제 원본이 존재하고 id 가 요청과 같다 | `not_found` · `payment_id_mismatch` |
| 2 | `user_uid` = accessToken으로 확인한 uid (본문 uid 불신) | `not_owner` |
| 3 | 취소되지 않았다 | `cancelled` |
| 4 | 운영에서 testnet 결제가 아니다 (정리 단계 예외) | `testnet_blocked` |
| 5 | 금액 > 0 | `invalid_amount` |
| 6 | metadata 의 `app`/`app_id` 가 요청 앱과 같다 | `app_metadata_mismatch` |
| 7 | 상품 id 를 카탈로그에서 찾는다 | `unknown_product` |
| 8 | 상품이 요청 앱 소속이다 (패스는 3대 앱 공용 예외) | `wrong_app` · `pass_not_available` |
| 9 | 승인 시점에 상품이 판매 중이다 (`active`) | `inactive_product` |
| 10 | 필수 metadata 가 있다 | `metadata_missing` |
| 11 | 금액이 서버 가격/견적/QR 토큰과 일치한다 | `amount_mismatch` · `quote_*` · `qr_invalid` |
| 12 | 완료는 서버가 승인한 결제만 | `not_approved` |

그리고 **효과 부여(이용권·권한·정산)는 `transaction_verified === true` 일 때만** 한다
(`grantAllowed()` — complete 라우트가 이 함수 하나로 판단).

### 순서가 곧 안전장치
- `approve`: 검증 → `pass_orders`/`pay_events` 기록 → Pi approve
- `complete`: 검증 → **(권한 상품이면) 원장 준비 확인** → Pi complete → `transaction_verified` 확인 → 효과 부여
- `incomplete`: 검증(신원 단계) → Pi incomplete — 남의 결제 id 로 결제를 취소시키지 못한다

권한 상품에서 원장이 준비되지 않았으면 **complete 를 부르지 않고 503** 을 돌려준다.
Pi는 complete 시점에 돈을 옮기므로, 권한을 줄 수 없는 상태에서 돈만 가져가는 일을 만들지 않는다.

---

## 3. 상품·권한

| 단계 | 상품 id | 가격 | 권한(`grant`) | 상태 |
|---|---|---|---|---|
| 2 | `pass_30d` | **1 π 단일가** (전 등급 통일 · 견적) | 패스(기존 `pass_accounts`) | 판매 중 |
| 2 | `mapae_1` / `mapae_3` / `mapae_5` | 1 / 3 / 5 π | `kedheon.mapae` level 1/3/5 (영구) | **판매 중(2단계)** |
| 3 | `hangang_fanroom` | 0.5 π | `hangang.fanroom` (scope=room, 7일) | **대기** |
| 3 | `hangang_fanroom_open` | 1 π | `hangang.fanroom.open` (scope=room, 30일) | **대기** |
| 4 | `factfilter_report` | 2 π | `factfilter.report` (scope=reportId) | **판매 중(4단계)** |
| 4 | `factfilter_seal` | 0.5 π | `factfilter.seal` (scope=구매 열쇠, 30일) | **판매 중(4단계)** |
| 4 | `factfilter_priority` | 0.5 π | `factfilter.priority` (scope=구매 열쇠, 30일) | **판매 중(4단계)** |
| 5 | `wnb_growth` | 잠정 1 π | `wnb.growth` (30일) | **대기** |

- **대기 = `active:false`** — 서버가 승인 단계에서 거부하므로 화면이 실수로 결제창을 띄워도 돈이 나가지 않는다.
- 등급은 내려가지 않는다(`greatest`). 같은 방 권한을 다시 사면 만료일이 늘어난다(같은 행).
- 범위 권한(`scopeFrom`)은 필수 metadata 키와 묶여 있다 — 방 id 없이 지급하면 전체 권한이 되므로 서버가 거부한다.

### 새 단계를 켜는 순서 (2~5단계 공통)
1. 그 단계 상품 `active: true` (UI 커밋과 같은 커밋에서)
2. 화면에서 `usePiPayment(app)` 로 `buy(productId, metadata)`
3. 미로그인 → Pi 지갑 인증 안내, Pi Browser 밖 → 결제창 없이 안내, 미판매 → 결제 버튼 대신 준비 중
4. `npm run test:pay` · `tsc --noEmit` · `npm run build` → 배포 → 실서버 `GET /api/pay/catalog` 에서 `sellable:true` 확인

> **2단계 적용 결과** — 마패 1/3/5 π 판매 중, 권한 상품은 원장(`user_entitlements`)이 준비된
> 앱에서만 `sellable:true` 다(준비 전이면 `blockedReason:'ledger_not_ready'`). 상세는 `docs/PI_UTILITY_STAGE2.md`.

### 견적이 필요한 상품(패스)
`POST /api/pass/quote` 가 금액을 확정하고 `pass_quotes` 1행을 남긴다. 클라이언트는 그 `quoteId` 를
metadata 에 넣는다. 검증은 Pi가 보관한 metadata 의 `quoteId` 로 행을 찾아 소유자·앱·상품·미사용·만료·금액을 대조한다.
승인 시점 이후 견적이 만료돼도 **이미 승인된 결제의 완료는 막지 않는다**(돈은 이미 사용자 지갑에서 나갔다).

---

## 4. DB 마이그레이션 (수동 1회)

`supabase/migrations/20261215_pi_utility_entitlements.sql` 를 Supabase SQL Editor 에 붙여 실행한다.
순서는 `20261209_pay_events.sql` → `20261215_pi_utility_entitlements.sql` 이다(둘 다 idempotent).
이 파일을 먼저 실행했다면 20261209 뒤에 한 번 더 실행하면 된다.

앱은 표가 없어도 500 으로 죽지 않는다:
- `pay_events` 없음 → 원장 기록만 건너뜀(`ledger:'not_ready'`)
- `user_entitlements` 없음 → 권한 상품 complete 가 `503 ledger_not_ready`(돈 이동 없음), 조회는 `not_ready`

적용 확인: `GET https://kedheon.com/api/pay/entitlements` (로그인 없이) →
`tables: { user_entitlements: 'ready', pay_events: 'ready' }` 면 적용 완료.

---

## 5. 테스트

```
npm run test:pay    # 규칙 29건 — ①금액·상품 변조 ②미검증 차단 ③payment_id 멱등 ④권한 부여 흐름 + 카탈로그 정합성
npx tsc --noEmit
npm run build
```

실기기 확인: `/api/pay/catalog` 응답, `/api/pay/entitlements` 준비 상태, `/api/pi/approve` GET 모드.

---

## 6. 남은 결정 (주군 확인 필요)

1. **패스 가격 표기** — ~~현행 코드는 등급가(Genesis 0.5 / Early 0.7 / Standard 1)~~ → **2026-12-15 2단계에서 전 등급 1 π 단일가로 확정**
   (`passPlan.PASS_PRICE_PI`, 10개국어 문구·약관 포함 정리. 상세는 `docs/PI_UTILITY_STAGE2.md`).
2. **4단계 가격** — 2026-12-15 4단계에서 2 π / 0.5 π / 0.5 π 로 확정·판매 개시.
   이중 과금은 `app/factfilter/lib/factPay.ts` 규칙으로 없앴다 — 봉인은 **무료 한도를 먼저**, 우선 검증은 **Pass 를 먼저**
   (Pass 사용자에게는 팔지 않는다). 상세는 `docs/PI_UTILITY_STAGE4.md`.
3. **5단계 가격** — `wnb_growth` 잠정 1 π · 30일. 조각 적립은 무료, 왕좌(실력)는 결제와 무관하게 유지.
4. **Hangang 팬방 무료 경로** — "등급 또는 결제" 중 등급 기준(마패 3 이상? BEOM 몇 점?)은 3단계에서 정한다.
