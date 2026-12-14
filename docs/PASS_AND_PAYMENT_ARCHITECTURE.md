# Kedheon 결제·패스 표준 아키텍처 (5~10년 · 앱 20개 확장 대비)

- **문서 목적**: 지금 3개 앱에 붙은 결제·패스를, 앱이 20개로 늘어도 화면·DB·권한이 흩어지지 않는 표준으로 고정한다.
- **범위**: 통합 패스(Kedheon.pi Pass), 단건 Pi 결제, 권한 판정, 결제 영수증 검증 UX. 코드 수정·배포는 이 문서의 범위가 아니다(리스팅 통과 후 즉시 착수 가능한 실행 설계).
- **기준 코드**: `kedheon` 저장소 `e907ac8`(Phase 1) + 2026-12-09 4단계 범 마패 반영. 문서의 모든 "현재" 서술은 이 리비전의 실제 파일을 읽고 확인한 것이다.
- **용어**
  - **패스(Pass)**: 30일 유틸리티 이용권. Pi를 한 번 내고 여러 앱의 **기능 해금(Capability)**을 얻는다.
  - **단건 결제(Action)**: 특정 행동 1회에 대한 Pi 결제. 원장에 남고, 상대(수취인)·생태계에 영향이 간다.
  - **Capability**: `hangang.saves.unlimited`처럼 서버가 판정하는 해금 단위. 문구가 아니라 키로 존재한다.

---

## 0. 한 장 요약

| 구분 | 현재 (As-Is) | 표준 (To-Be) |
|---|---|---|
| 앱 목록 | `PASS_APPS = ['kedheon','factfilter','hangang']` 코드 상수 + DB CHECK + 호스트 규칙 + prop 유니온에 **8곳 하드코딩** | `app/lib/registry/` 단일 정본. 앱 추가 = 엔트리 1개 + DB `insert 1행` |
| 패스 혜택 | 5줄 문구 중 **서버 강제 3개**(BEOM ×1.5, 우선 검증, 저장 API 한도), **화면만 1개**(원장 필터), **실체 없음 2개**(프리미엄 3일 코스=전면 무료, 저장 무제한=저장 UI 자체가 없음) | 문구 1줄 = Capability 키 1개 = 서버 라우트 1개. 자동 테스트가 이 1:1을 강제 |
| 결제 원장 | 패스(`pass_orders`)·부스트(`hangang_fan_posts` hidden행)만 기록. **Civil 후원·FactFilter 에스크로·QR 결제는 서버 기록 0** | `pay_events` 단일 원장. 모든 Pi 결제가 `pay_settle()` 하나를 지나간다 |
| 검증 UX | PassSheet(바텀시트) + PassCard. 결제 후 "완료" 문구만. 낸 Pi의 행방을 볼 화면 없음 | `/pass` 허브: 마패·앱별 해금 매트릭스·전체 결제 내역·원장/온체인 3단 검증 |
| 잠금 안내 | FactFilter 4개 호출 지점에서 `setPassOpen(true)` 직접 호출, Hangang은 안내 0곳 | `usePaywall()` 단일 진입 + 맥락형 팝업(1탭 결제) |

**핵심 판단 3가지**

1. **패스는 "기능", 단건 결제는 "사건"이다.** 저장·내보내기·필터·배율은 패스(구독)로, 후원·에스크로·부스트·QR·P2P는 단건 결제로만 판다. 이 경계를 넘는 상품은 만들지 않는다(§2.1).
2. **화면은 서버가 준 권한 목록을 그린다.** 혜택 문구를 `pass-i18n.ts`에 손으로 적는 구조를 끊고, `/api/pass/status`가 `capabilities[]`를 돌려주면 화면이 그대로 렌더한다(§2.4).
3. **모든 결제는 한 원장을 지난다.** `pay_events` 1행 = 1결제. 패스 부여·에스크로 보관·부스트 표식은 이 행에 붙는 "효과"다(§2.3).

---

## 1. 현재 상태 진단 (As-Is & Gap)

### 1.1 지금 돈이 움직이는 지점 — 5곳

| # | 앱 | 행동 | 금액 | 서버 검증 | 서버 원장 | 사용자에게 보이는가 |
|---|---|---|---|---|---|---|
| 1 | Kedheon | Pass 30일 갱신 | 1 Pi (전 등급 통일 · 2026-12-15) | **강함** — `/api/pass/quote`가 금액 확정 → approve가 견적·소유자·만료·금액 재검증 | `pass_orders` | PassSheet·PassCard·PassBadge |
| 2 | Kedheon | QR 자유결제 | 발급자가 정한 0.01~10,000 Pi (`QR_AMOUNT_MIN/MAX`) | **약함** — approve/complete는 통과시키지만 `kedheon_qr` 상품에 대한 서버 금액·수취인 대조 없음 | **없음** | QR 화면 결제 버튼 |
| 3 | Civil | 시민 검증 풀 후원 | 1 Pi 고정 | **약함** — approve가 소유자만 확인, 금액·상품 대조 없음 | **없음** | 후원 버튼 |
| 4 | FactFilter | 제보 에스크로 | 2 Pi 고정 | **약함** — 동일 | **없음** | "2 Pi 에스크로 예치" |
| 5 | Hangang | 팬룸 상단 부스트 | 0.5 Pi (`BOOST_PI`) | **강함** — 결제 원본 조회로 소유자·금액·`metadata.room` 확인 | `hangang_fan_posts` hidden 행 | 부스트 버튼 |

근거:
- `app/api/pass/quote/route.ts` — 견적 15분 TTL, 분당 5회 제한, `paymentsReadyFor(app)`가 false면 견적 자체를 발급하지 않는다.
- `app/api/pi/approve/route.ts` — (a) 호스트로 앱 판정 (b) Bearer accessToken → `/v2/me` (c) Pi 원본 결제 조회로 `user_uid` 대조 (d) 취소·testnet 거부 (e) `pass_30d`만 견적 검증 (f) 통과분만 Pi approve. **`isPass`가 아닌 상품은 검증 없이 통과**한다(코드상 `if (isPass) { … }` 블록 밖).
- `app/api/pi/complete/route.ts` — `status.transaction_verified === true`일 때만 `pass_redeem` 호출, `payment_id UNIQUE`로 멱등. **패스가 아닌 상품은 `ok:true`만 돌려주고 아무것도 기록하지 않는다.**
- `app/api/hangang/fanroom/boost/route.ts` — `fetchPayment`로 소유자·금액·metadata 대조 후 hidden 행 1개 기록. 중복 결제는 `payment_id` 문자열 포함 여부로 회피(원장이 아니라 `body like` 검색).
- `app/qr/QrPayClient.tsx:13` 주석은 "서버 정산이 누구 몫인지 추적한다"고 적혀 있지만, `payeeUid`/`qrJti`를 **읽어서 정산하는 서버 라우트가 없다**(grep 결과 API 쪽 소비자 0곳).

**G1 (높음) — 단건 결제 4종 중 3종은 원장이 없다.**
Civil 후원 · FactFilter 에스크로 · QR 결제는 돈만 앱 지갑으로 들어오고, 누가·얼마·무엇 때문에 냈는지 남지 않는다. 그 결과:
- "내가 낸 Pi"를 보여줄 수 없다(§3 허브의 전제가 무너진다).
- 에스크로는 **환급 대상 추적 자체가 불가능**하다.
- QR은 수취인(`payeeUid`)에게 정산할 근거가 없다.
- 회계·정산·분쟁 대응이 전부 수기다.

**G2 (높음) — 에스크로 문구가 실행 불가한 약속을 한다.**
`FactFilterApp.tsx:3405` "검증을 통과하면 전액 환급됩니다", `BeomGuideBot.tsx:207` 동일. 그러나 (a) 예치 기록이 없고 (b) 환급 실행 경로가 없다. Pi Platform에서 환급은 **A2U(앱→사용자) 결제**로만 가능한데, 공식 문서는 A2U가 **현재 Testnet 전용**이라고 명시하고(https://pi-apps.github.io/pi-sdk-docs/platform/PaymentsAdvanced), 메인넷 환급은 지갑 개인키로 직접 블록체인 트랜잭션을 서명하는 방법뿐이다(SDK/API 환급 메서드 없음 — https://github.com/pi-apps/pi-platform-docs/issues/44). 즉 지금 문구는 **지킬 수 없는 약속**이다.

**G3 (중간) — 패스 3앱 밖의 결제는 앱 키를 못 찾는다.**
`app/lib/piAppContext.ts`의 `HOST_RULES`에 `civil.`이 없다. `civil.kedheon.com` 요청은 `kedheon`으로 판정되어 **Kedheon 키로 조회·승인을 시도**한다. Pi는 앱별로 결제가 분리되므로 다른 앱 키로는 그 결제가 조회되지 않아(→ 502) Civil 결제는 완료까지 가지 못하고, 공용 fallback 키(`PI_NETWORK_API_KEY`/`PI_API_KEY`)가 있으면 그것으로 처리된다. 어느 쪽이든 Civil 전용 키로는 승인되지 않는다. 같은 이유로 XAEA12·Vendor에 결제를 붙이는 순간 같은 문제가 반복된다.

### 1.2 패스 혜택 5줄의 실제 구현 상태

패스 시트가 파는 혜택은 `app/components/pass-i18n.ts`의 3줄(`benefitKedheon` 111행, `benefitFact` 123행, `benefitHangang` 135행)이고, `PassSheet.tsx:196`이 이 3개를 그대로 나열한다. 실측 대조:

| 혜택 문구 | 서버 강제 지점 | 실제 동작 | 판정 |
|---|---|---|---|
| Kedheon — BEOM 적립 ×1.5 · 통합 패스 관리 | `/api/beom` `PASS_MULTIPLIER = 1.5` (서버 판정) | 출석 50→75 등 정상 적용 | **정상**. 단 "통합 패스 관리"는 전용 화면이 없어 PassCard/PassSheet가 전부 |
| FactFilter — 우선 검증 요청 | `/api/fact/request`가 패스 보유 시 `priority = 1` (서버 계산) | 정상 | **정상** |
| FactFilter — 원장 필터·CSV | CSV: `/api/pass/export`가 `summary.active` 확인 후 403/CSV. 필터: 클라이언트 상태만(`setPassOpen`) | CSV 버튼은 **원장이 아니라** `beom_logs`·`fact_votes`·`hangang_bookmarks`를 내보낸다. 필터는 표시용 상태라 서버 잠금 개념이 없음 | **부분/오표기** |
| Hangang — 저장 무제한 | `/api/hangang/bookmark`가 무료 3곳 제한(`FREE_BOOKMARK_LIMIT`) | **호출하는 화면이 0곳.** Hangang UI 어디에도 장소 저장 버튼이 없다(`grep` 결과 `/api/hangang/bookmark` 소비자 없음) | **미배선** |
| Hangang — 프리미엄 3일 코스 | 없음 | `CourseSection.tsx`는 "무료 권역별 추천 동선"으로 **전면 무료**이고, `hangang/lib/i18n.ts`도 "무료 3일 서울 코스 / 1~3일차 · 무료"로 표기 | **모순**(유료 혜택으로 팔지만 무료) |

**G4 (높음) — 혜택 5줄 중 사용자가 실제로 체감하는 것은 2~3줄이다.**
"프리미엄"이라 판매하는 코스가 무료인 것은 단순 미구현이 아니라 **표시·광고 정합성 문제**다(전자상거래 표시광고 관점에서도 위험). 리스팅 심사에서 결제 페이지 문구와 실제 동작 불일치는 반려 사유가 되기 쉽다.

**G5 (중간) — 무료 한도와 잠금 안내가 연결되어 있지 않다.**
Hangang 저장 API는 `limited:true`를 돌려주지만 이 응답을 받아 팝업을 띄우는 클라이언트가 없다. FactFilter는 3개 함수에서 `setPassOpen(true)`를 직접 호출(`2631`·`2638`은 CSV 내려받기 함수, `3178`은 우선 검증, `3485`는 원장 필터)해 잠금 안내가 **바텀시트 전체**로만 존재한다. "저장 4번째를 누르는 순간"의 맥락형 안내가 없다.

**G6 (중간) — QR 결제는 서명된 QR과 금액이 대조되지 않는다.**
`/api/pi/approve`의 금액 대조(`amountMatches`)는 `isPass` 블록 안에만 있다. QR 결제는 `metadata.product='kedheon_qr'`로 들어오지만 서버가 `metadata.qrJti`의 발급 원본(금액·수취인·만료)을 확인하지 않으므로 **10 Pi짜리 QR에 0.01 Pi를 결제해도 승인·완료된다.** 수취인 귀속도 서버에 남지 않아 정산 근거가 없다. (Phase 1 P1-4에서 금액·수취인 대조를 함께 고친다.)

### 1.3 확장 한계 — `PASS_APPS` 하드코딩 8곳

| # | 위치 | 내용 | 앱 20개일 때 |
|---|---|---|---|
| 1 | `app/lib/passPlan.ts:37-38` | `PASS_APPS` / `PassAppId` 유니온 | 타입이 3개로 닫혀 새 앱은 컴파일 불가 |
| 2 | `app/lib/piAppContext.ts:19` | `HOST_RULES` (factfilter·hangang만) | 새 앱 호스트가 **kedheon 키로 오귀속** |
| 3 | `app/lib/piAppContext.ts:26` | `APP_KEY_ENVS` 레코드 | 키 env 이름 수동 추가 |
| 4 | `app/api/pi/lib.ts:19` | `PI_API_KEY_ENVS` 목록(3앱) | 폐기 예정 상수인데 여전히 3앱 고정 |
| 5 | `supabase/migrations/2026-11-23_kedheon_pass.sql:58` | `app_id … check (app_id in ('kedheon','factfilter','hangang'))` | 새 앱 INSERT가 **DB에서 거부** |
| 6 | 같은 파일 `pass_touch()` | `if p_app_id not in (...)` 예외 | 로그인 자체가 실패 |
| 7 | `app/components/PassSheet.tsx:31`, `PassCard.tsx:17` | `app: 'kedheon' \| 'factfilter' \| 'hangang'`, `APPS` 배열 | 유니온·배열 2곳 동시 수정 |
| 8 | `app/components/pass-i18n.ts` | 앱별 문구(`stripFact`, `stripHangang`, `benefit*`), `PassSheet`의 3줄 고정 | 앱마다 10개 언어 문구를 손으로 추가 |

여기에 더해:
- **화면**: PassSheet가 3줄 혜택을 하드코딩해 앱별 혜택을 표현할 방법이 없다.
- **DB**: `app_id`가 CHECK 문자열이라 앱 추가가 마이그레이션이다(운영 중 배포 필요).
- **권한**: 앱별 권한 판정이 라우트마다 손으로 반복된다(`hasActivePass`·`passMultiplier`·`passActive` …). 20개 앱 × 기능 수만큼 복제된다.
- **관측**: 앱별 결제 실패·전환율을 한 화면에서 볼 수 있는 집계가 없다(원장이 흩어져 있으므로).

### 1.4 그 밖의 실무 제약 (설계에 반영해야 하는 것)

| 제약 | 근거 | 설계 반영 |
|---|---|---|
| 앱마다 서버 키가 다르다 | `piAppContext.ts` 헤더 주석, `pi/api/lib.ts` | 레지스트리 엔트리가 `piKeyEnv`를 가진다 |
| 클라이언트 금액 불신 | `pass/quote` 주석 | 단건 상품도 **가격은 서버**(고정가도 서버 상수)만 |
| 견적 15분·1회용 | `pass_quotes.expires_at`, `used_payment_id` | 단건 상품에 동일 규약 확장 |
| Pi API 12초 타임아웃 | `piRequest` | approve/complete는 재시도 가능한 멱등 설계 유지 |
| testnet 결제는 운영에서 거부 | `approve` `PASS_ALLOW_TESTNET` | 동일 정책을 단건에도 |
| 레이트리밋은 인스턴스 메모리 | `lib/rateLimit.ts` | 20앱 규모에서 DB/Upstash 기반으로 승격(Phase 2) |
| RLS로 anon 차단, 서버만 접근 | 마이그레이션 §9 | 신규 표도 동일 원칙 |
| 문구는 10개 언어 10-tuple | `pass-i18n.ts` 헤더 | 신규 문구도 10-tuple 강제 |

---

## 2. To-Be — 3층 표준 아키텍처

```
┌──────────────────────────────────────────────────────────────────────┐
│  L3  화면 계층      /pass 허브 · PassSheet · Paywall(맥락형)          │
│      ─ 서버가 준 capabilities[] 를 그린다. 문구를 스스로 만들지 않는다 │
├──────────────────────────────────────────────────────────────────────┤
│  L2  결제 계층      quote → pay → approve → complete → pay_settle     │
│      ─ 상품 정의는 Registry, 실행은 pipeline, 기록은 pay_events 1원장  │
├──────────────────────────────────────────────────────────────────────┤
│  L1  레지스트리·권한 apps / products / capabilities / entitlement      │
│      ─ 앱 20개 추가 = 엔트리 + insert. 코드 수정 없음                  │
└──────────────────────────────────────────────────────────────────────┘
```

### 2.1 역할 분리 원칙 — 패스(Capability) vs 단건 결제(Action)

**한 문장 규칙**: *돈이 우리 밖으로 나가거나, 상대가 생기거나, 되돌릴 수 없는 사건이면 단건 결제. 우리 앱 안에서 "쓸 수 있는 범위"가 넓어지는 것이면 패스.*

| 질문 | 예 → 패스 | 예 → 단건 결제 |
|---|---|---|
| 이 행동에 **상대**가 있나? | — | 후원, 부스트(노출 순서), QR 송금, P2P |
| 돈이 **제3자·앱 지갑 밖**으로 가나? | — | QR 수취인, P2P 정산 |
| **되돌려야** 할 수 있나(에스크로·환급)? | — | 제보 예치, 보증금 |
| **내 데이터·내 화면**의 한도/기능인가? | 저장 무제한, CSV 내보내기, 고급 필터, 광고 제거, BEOM ×1.5 | — |
| **기간** 동안 반복 사용하나? | 30일 패스 | — |

**금지 사항(20앱 시대에 반드시 지킬 선)**
1. 패스로 **타인에게 영향 가는 행동**을 열지 않는다(부스트·후원은 패스에 넣지 않는다). 패스는 "내 화면"만 바꾼다.
2. 단건 결제로 **무한 반복 기능**을 팔지 않는다(그건 패스의 일이다). 단건은 "1회성 사건"만.
3. 같은 기능을 패스와 단건 양쪽에서 팔지 않는다(가격 붕괴·환불 분쟁).
4. 패스 만료 후에도 **이미 받은 결과물**(내려받은 CSV, 작성한 글, 저장된 3곳)은 회수하지 않는다.

**상품 taxonomy (Registry `kind`)**

| kind | 정산 | 원장 효과 | 현재/예정 |
|---|---|---|---|
| `pass` | platform | `pass_orders` +30일 | pass_30d |
| `donation` | platform | `pay_events` (공개 집계) | civil_pool_1pi |
| `escrow` | platform(보관) → 환급 | `pay_events` status `held`→`refunded` | fact_report_escrow_2pi |
| `boost` | platform | `pay_events` + 노출 만료 | hangang_fan_boost_0_5pi |
| `qr` | recipient | `pay_events` + payee 귀속 | kedheon_qr |
| `p2p` | recipient | `pay_events` + 정산 상태 | vendor 30/70 (Phase 3) |

### 2.2 L1 — 중앙 앱·과금 레지스트리

**정본은 코드, 운영 스위치만 DB.** `passPlan.ts`가 가격의 유일한 출처인 기존 원칙을 그대로 확장한다. 코드 레지스트리는 타입 안전하고 빌드 타임에 검증되며, DB는 "지금 이 앱을 잠시 멈춘다" 같은 **운영 상태**만 가진다(둘을 동시에 정본으로 두지 않는다).

#### 2.2.1 파일 배치

```
app/lib/registry/
  types.ts        # AppId, ProductDef, CapabilityDef …
  apps.ts         # 앱 20개 엔트리 (id·호스트·키env·상태)
  products.ts     # 단건/패스 상품 정의
  capabilities.ts # 패스 해금 단위 정의 + 강제 지점(route·file)
  index.ts        # 조회 함수 (appOfHost, productOf, capabilitiesForApp …)
```

#### 2.2.2 타입 (초안 그대로 구현 가능)

```ts
// app/lib/registry/types.ts
export type AppStatus = 'live' | 'beta' | 'planned' | 'paused';

export interface AppDef {
  id: string;                       // 'kedheon' | 'civil' | 'factfilter' | 'hangang' | 'xaea12' | 'vendor' | …
  name: string;                     // 화면 표기 (고유명사 — 번역하지 않음)
  hostMatch: string[];              // ['factfilter.', 'factfiltersfm'] — 없으면 본도메인
  pathPrefix: string | null;        // '/factfilter'
  piKeyEnv: string;                 // 'PI_API_KEY_FACTFILTER'
  status: AppStatus;                // 출시 상태 (DB app_flags가 덮어쓸 수 있음)
  sortOrder: number;
  accent?: string;                  // 앱 대표색 (매트릭스 아이콘)
  publicUrl: string;                // 'https://factfilter.kedheon.com'
}

export type ProductKind = 'pass' | 'donation' | 'escrow' | 'boost' | 'qr' | 'p2p';
export type Settlement = 'platform' | 'recipient' | 'escrow';

export interface ProductDef {
  id: string;                       // 'pass_30d' | 'fact_report_escrow_2pi' | …
  appId: string;                    // 판매 주체 앱
  kind: ProductKind;
  /** 고정가(서버 상수). 'tiered'=패스 등급가, 'dynamic'=QR/견적형 */
  pricePi: number | 'tiered' | 'dynamic';
  settlement: Settlement;
  /** approve에서 반드시 존재·일치를 확인할 metadata 키 */
  metadata: { required: string[]; optional?: string[] };
  requiresKyc: boolean;
  active: boolean;
  /** 패스 보유자 할인 (Phase 3, 지금은 모두 0) */
  passDiscountPct?: number;
}

export interface CapabilityDef {
  key: string;                      // 'hangang.saves.unlimited'
  appId: string | '*';              // '*' = 전 앱 공통
  /** 무료 사용자 한도. null이면 "패스 전용" */
  freeLimit: number | null;
  unit: 'count' | 'per_day' | 'boolean' | 'multiplier';
  /** 서버 강제 지점 — 1개 이상 필수. 비어 있으면 '문구만 있는 혜택'으로 간주해 빌드 실패 */
  enforce: Array<{ route: string; file: string }>;
  /** 사용량을 읽는 방법 (중복 카운터를 만들지 않는다) */
  usage: 'none' | 'hangang.bookmarks' | 'fact.requests.today' | 'export.today';
  /** 패스 시트·허브에 노출할 문구 키 (pass-i18n의 키) */
  copyKey: string;
}
```

#### 2.2.3 앱 엔트리 예시 (현재 6개 — 20개까지 같은 형식으로 추가)

```ts
// app/lib/registry/apps.ts (발췌)
export const APPS: AppDef[] = [
  { id: 'kedheon',    name: 'Kedheon',    hostMatch: [], pathPrefix: null,
    piKeyEnv: 'PI_API_KEY_KEDHEON',    status: 'live', sortOrder: 10,
    publicUrl: 'https://kedheon.com' },
  { id: 'factfilter', name: 'FactFilter', hostMatch: ['factfilter.', 'factfiltersfm'], pathPrefix: '/factfilter',
    piKeyEnv: 'PI_API_KEY_FACTFILTER', status: 'live', sortOrder: 20,
    publicUrl: 'https://factfilter.kedheon.com' },
  { id: 'hangang',    name: 'Hangang',    hostMatch: ['hangang.', 'hangangyet'], pathPrefix: '/hangang',
    piKeyEnv: 'PI_API_KEY_HANGANG',    status: 'live', sortOrder: 30,
    publicUrl: 'https://hangang.kedheon.com' },
  { id: 'civil',      name: 'Civil',      hostMatch: ['civil.'], pathPrefix: '/civil',
    piKeyEnv: 'PI_API_KEY_CIVIL',      status: 'live', sortOrder: 40,
    publicUrl: 'https://civil.kedheon.com' },
  { id: 'xaea12',     name: 'XAEA12',     hostMatch: ['xaea12.'], pathPrefix: '/xaea12',
    piKeyEnv: 'PI_API_KEY_XAEA12',     status: 'beta', sortOrder: 50,
    publicUrl: 'https://xaea12.kedheon.com' },
  { id: 'vendor',     name: 'Vendor',     hostMatch: ['vendor.'], pathPrefix: '/vendor',
    piKeyEnv: 'PI_API_KEY_VENDOR',     status: 'beta', sortOrder: 60,
    publicUrl: 'https://vendor.kedheon.com' }
  // 이후 앱은 이 배열에 1개 추가 + supabase에 insert 1행
];
```

> **G3 수정**: `civil`의 `piKeyEnv`가 생기면 `appIdFromHosts`가 civil을 정확히 판정한다. 그 전에는 `paymentsReady=false`로 두어 **키 없는 앱의 결제를 열지 않는다**. 지금 civil은 Kedheon 키로 조회·승인을 시도해 결제가 완료되지 않거나 공용 fallback 키로 처리되므로, Phase 1에서 **civil 키를 등록하거나 civil 단건 결제를 잠시 닫는다**(둘 중 하나는 반드시).

#### 2.2.4 DB 쪽 — CHECK를 FK로 바꾼다

```sql
-- 2026-12-XX_registry_apps.sql  (Phase 2)
create table if not exists public.apps (
  id          text primary key,
  status      text not null default 'live' check (status in ('live','beta','planned','paused')),
  sort_order  int  not null default 100,
  updated_at  timestamptz not null default now()
);
insert into public.apps (id, status, sort_order) values
  ('kedheon','live',10), ('factfilter','live',20), ('hangang','live',30),
  ('civil','live',40), ('xaea12','beta',50), ('vendor','beta',60)
on conflict (id) do nothing;

-- 하드코딩 CHECK 제거 → FK
alter table public.pass_app_links drop constraint if exists pass_app_links_app_id_check;
alter table public.pass_app_links
  add constraint pass_app_links_app_id_fk foreign key (app_id) references public.apps(id);

-- pass_touch 안의 'if p_app_id not in (...) raise' 도 FK 위반으로 자연 실패하게 바꾼다.
```

**앱 온보딩 절차(1클릭에 가까운 5단계)** — 새 앱 담당자가 하는 일:
1. `apps.ts`에 엔트리 1개 추가(호스트·키 env·상태).
2. Supabase `insert into apps values(…)` 1행.
3. Pi 콘솔에 앱 등록 → 발급 키를 Vercel env에 `PI_API_KEY_<APP>`으로 등록.
4. 상품이 있으면 `products.ts`에 1개, 기능 해금이면 `capabilities.ts`에 1개(+강제 라우트).
5. `npm run check:pass` 통과(문구↔강제 1:1, 키 env 존재, 앱 상태 정합) → 배포.

매트릭스·가격·키 판정은 **자동으로 따라온다**(허브가 registry를 읽으므로).

#### 2.2.5 20개 앱 규모의 조회 비용

- 권한 판정은 **앱 수와 무관하게 O(1) 쿼리**: (1) `pass_app_links`+`pass_accounts` 1회, (2) 사용량 리졸버가 필요한 capability만 개별 1회(대부분 0~2회). 앱 20개 매트릭스를 그리기 위해 20번 질의하지 않는다.
- 허브 응답은 `capabilities[]` 배열 하나로 내려주고, 화면은 그 배열만 순회한다.

### 2.3 L2 — 결제 실행 계층: 한 파이프라인, 한 원장

#### 2.3.1 파이프라인 (패스·단건 공통)

```
① 견적   POST /api/pay/quote      { productId, context? }   → { quoteId, amountPi, expiresAt }
② 결제   Pi.createPayment(amountPi, memo, metadata{ productId, quoteId, app, …context })
③ 승인   POST /api/pi/approve     { paymentId }              → Pi 원본 대조 + 견적 대조 + 원장 'approved'
④ 완료   POST /api/pi/complete    { paymentId, txid }        → Pi complete + transaction_verified 확인
⑤ 정산   pay_settle(productId, …)  → pay_events 1행 + 상품 효과(pass +30일 / escrow held / boost)
```

- **패스 전용 견적(`/api/pass/quote`)은 `/api/pay/quote`의 특수형으로 흡수**한다(하위 호환 유지).
- 고정가 상품(`donation`, `escrow`, `boost`)도 **견적을 발급**한다. 이유: (a) 가격을 서버만 알게 유지 (b) approve에서 "그 견적의 그 상품·그 금액"을 대조 (c) 클라이언트가 금액을 바꿔 결제하는 경로를 구조적으로 봉쇄. 견적 TTL은 15분으로 통일.
- QR은 `pricePi: 'dynamic'`, 견적 대신 **서명된 QR payload(`jti`)**를 견적으로 쓴다(이미 `qrToken.ts`가 서명·만료 검증을 한다). approve는 `metadata.qrJti`로 발급 원본을 찾아 금액·수취인을 대조한다.

#### 2.3.2 단일 원장 `pay_events`

```sql
create table if not exists public.pay_events (
  id           uuid primary key default gen_random_uuid(),
  receipt_no   bigint generated always as identity,      -- 사람이 읽는 영수증 번호
  app_id       text not null references public.apps(id),
  product_id   text not null,
  kind         text not null,                            -- pass|donation|escrow|boost|qr|p2p
  account_id   uuid references public.pass_accounts(id), -- 패스 계정(있으면)
  uid          text not null,                            -- 그 앱의 Pi uid
  username     text,
  payment_id   text unique,                              -- Pi payment identifier (멱등 키)
  quote_id     uuid references public.pass_quotes(id),
  txid         text,
  amount_pi    numeric(18,7) not null,
  network      text not null default 'mainnet' check (network in ('mainnet','testnet')),
  direction    text not null default 'u2a' check (direction in ('u2a','a2u')),
  status       text not null default 'created' check (status in
                 ('created','approved','completed','held','refund_pending','refunded',
                  'released','cancelled','failed')),
  metadata     jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now(),
  completed_at timestamptz,
  verified_at  timestamptz
);
create index if not exists pay_events_account_idx on public.pay_events(account_id, created_at desc);
create index if not exists pay_events_uid_idx     on public.pay_events(app_id, uid, created_at desc);
create index if not exists pay_events_status_idx  on public.pay_events(status, kind);

alter table public.pay_events enable row level security;
revoke all on table public.pay_events from anon, authenticated;
```

원칙:
- **1결제 = 1행**, `payment_id UNIQUE`가 최종 방어(기존 `pass_orders`와 동일 규약).
- 패스는 `pay_events(kind='pass')` + `pass_orders`(만료 전후·일수) 두 곳에 쓰이되 **같은 RPC 트랜잭션 안**에서 쓴다. `pay_orders`는 "부여의 의미", `pay_events`는 "결제의 사실"이다.
- 부스트는 `hangang_fan_posts` hidden 행을 계속 쓰되(노출 로직이 이미 그 행을 읽는다) 출처를 `pay_events.id`로 남긴다.
- 에스크로는 `status='held'` → 검증 통과 시 `refund_pending` → 지급 완료 `refunded`. 환급 사실도 `direction='a2u'` 행으로 남긴다.

#### 2.3.3 정산 디스패처 `pay_settle`

```ts
// app/lib/paySettle.ts (설계)
export async function pay_settle(input: {
  app: AppId; product: ProductDef; paymentId: string; txid: string | null;
  uid: string; username: string; amountPi: number; network: string;
  quoteId: string | null; metadata: Record<string, unknown>;
}): Promise<{ ok: boolean; eventId?: string; effect?: 'pass' | 'escrow' | 'boost' | 'none'; error?: string }> {
  // 1) pay_events upsert (payment_id 기준, 멱등)
  // 2) kind 별 효과:
  //    pass   → redeemPass()  (기존 함수 재사용, payment_id UNIQUE 유지)
  //    escrow → pay_events.status='held' + 만료/환급 정책 metadata
  //    boost  → hangang_fan_posts hidden 행 + pay_events.id 참조
  //    qr     → payeeUid 귀속(정산 대기) 기록
  //    donation → 집계만 (개별 표시 + 공개 합계)
  // 3) 실패 시 효과만 롤백, 결제 사실은 남긴다(status='completed', effect='failed' 로그)
}
```

**왜 디스패처인가**: 지금은 `/api/pi/complete` 안에 패스 분기가 있고, 부스트는 자기 라우트에서 따로 검증·기록한다. 앱이 20개가 되면 "완료 → 효과" 코드가 20곳으로 복제된다. 디스패처 1곳 + 상품 정의 1줄이면 새 상품이 붙는다.

### 2.4 L3 — 권한 판정 계층(entitlement)과 서버 강제 1:1

#### 2.4.1 단일 판정 함수

```ts
// app/lib/entitlement.ts
export type DenyReason = 'login' | 'limit' | 'pass_required' | 'unavailable';

export interface Entitlement {
  key: string;
  allowed: boolean;
  reason: 'pass' | 'free' | DenyReason;
  limit: number | null;     // null = 무제한
  used: number | null;
  remaining: number | null;
  passExpiresAt: string | null;
  upgrade?: { productId: 'pass_30d'; amountPi: number };
}

export async function entitlementOf(
  app: AppId, uid: string, username: string, key: CapabilityKey
): Promise<Entitlement>;
```

호출 규칙(전 라우트 공통):
```ts
const ent = await entitlementOf(app, uid, username, 'hangang.saves.unlimited');
if (!ent.allowed) return json({ ok: false, reason: ent.reason, entitlement: ent }, 200);
```
- **거부는 200 + `reason`**으로 돌려준다(400/403이 아니라). 이유: 화면이 "무엇이 막혔고 어떻게 열 수 있는지"를 그대로 렌더할 수 있어야 한다. 인증 실패만 401.
- 라우트마다 `hasActivePass`/`passMultiplier`를 복제하지 않는다(현재 3곳 복제: `hangang/bookmark.ts`, `beom/route.ts`, `fact/request/route.ts`).

#### 2.4.2 문구 ↔ 서버 1:1 표 (Phase 1 목표 상태)

| Capability | 무료 | 패스 | 강제 지점(라우트) | 화면 |
|---|---|---|---|---|
| `kedheon.beom.multiplier` | ×1 | ×1.5 | `/api/beom` POST | 출석·적립 화면 |
| `factfilter.priority` | 순번 뒤 | 큐 상단(priority=1) | `/api/fact/request` POST | 검증 요청 탭 |
| `factfilter.ledger.filter` | 국가 축만 | 상태 필터 | 화면 상태 + `/api/pass/hub`가 `allowed` 제공 | 원장 탭 |
| `factfilter.export.csv` | ✕ | ✓ | `/api/fact/ledger/export` **(신설)** | 원장 탭 CSV |
| `factfilter.export.account` | ✕ | ✓ | `/api/pass/export`(기존) | PassSheet |
| `hangang.saves.unlimited` | 3곳 | 무제한 | `/api/hangang/bookmark` POST | 장소 저장 버튼 **(신설)** |
| `hangang.course.premium` | ✕ | ✓ | `/api/hangang/course/premium` **(신설)** | 3일 코스 |
| `ads.remove` | 광고 | 광고 없음 | (Phase 2, 광고 도입 시) | — |
| `analytics.advanced` | 기본 | 상세 | (Phase 2) | — |

**규칙**: `pass-i18n.ts`에 새 혜택 문구를 추가하려면 `capabilities.ts`에 `enforce` 1개 이상이 있어야 한다. 없으면 `npm run check:pass`가 실패한다.

```js
// tests/pass_copy_enforcement_test.js (개요)
// 1) PASS_TEXT의 benefit* 키 집합 ⊆ CAPABILITIES의 copyKey 집합
// 2) 모든 CapabilityDef.enforce.length >= 1 이고, route가 app/api 아래 실재
// 3) products.ts의 모든 product.id가 pay_events.kind별 정산 규칙을 가짐
// 4) apps.ts의 piKeyEnv가 process.env 목록(문서 .env.example)에 존재
```

이 테스트 하나가 "문구는 있는데 서버는 안 막는" 상태(현재 G4·G5)의 재발을 막는다.

#### 2.4.3 잠금은 항상 "열 수 있는 문"과 함께

`Entitlement.upgrade`를 응답에 넣어, 화면이 가격을 스스로 계산하지 않게 한다(가격 정본은 서버). 팝업은 `reason`별로 문구만 바꾼다:

| reason | 제목(예) | 본문 | CTA |
|---|---|---|---|
| `limit` | 저장 3곳을 모두 썼어요 | 이곳을 저장하려면 패스가 필요합니다 · 기존 3곳은 그대로 남습니다 | 30일 패스 보기 (1 Pi) |
| `pass_required` | CSV 내려받기는 패스 기능이에요 | 패스로 원장·내 기록을 파일로 받을 수 있습니다 | 30일 패스 보기 |
| `pass_required`(만료) | 패스가 12월 19일에 끝났어요 | 남은 기록은 그대로 있고, 다시 열면 이어서 쓸 수 있습니다 | 다시 열기 (1 Pi) |
| `login` | Pi로 로그인하면 바로 저장됩니다 | 1탭 로그인 후 같은 화면으로 돌아옵니다 | Pi 로그인 |

---

## 3. 유저가 직접 보고 체감하는 검증 UX

### 3.1 통합 검증 허브 `/pass`

**경로 결정**: `kedheon.com/pass` 하나를 정본으로 하고, `/verify`는 `/pass`로 301 리다이렉트(외부에 뿌린 링크 호환). 서브도메인에서도 같은 화면이 열려야 하므로 **`middleware.ts`의 `COMMON_PREFIXES`에 `'/pass'`를 추가**해야 한다(지금은 `/privacy`·`/terms`·`/api`만 통과 — 추가하지 않으면 `hangang.kedheon.com/pass`가 `/hangang/pass`로 리라이트되어 404).

**화면 4블록**

1. **내 마패** — 등급·회원번호(`Genesis #0042` / `Early #03142` / `MEMBER`), 만료일·D-day, 진행 바, 갱신 CTA, "Human-Verified · Pi KYC" 배지.
2. **앱별 해금 매트릭스** — 앱 × capability. 상태는 3가지: `해금` / `무료 n/m` / `준비 중`. 각 줄을 누르면 그 기능 설명 + 해당 앱으로 이동.
3. **내 결제 내역** — `pay_events` 전체(패스·부스트·에스크로·후원·QR). 영수증 번호·날짜·앱·상품·금액·상태·txid 축약 + `[검증]`.
4. **데이터 내보내기** — CSV/JSON(패스 entitlement).

**모바일 390px 와이어프레임 (매트릭스를 표로 그리지 않는다 — 390px에서 3열 이상은 읽히지 않는다)**

```
┌────────────────────────────────────┐
│ π Kedheon.pi Pass                  │  ← t-card, 1줄
│ 내 마패와 결제 내역                    │  ← t-tag, 회색
├────────────────────────────────────┤
│ Genesis #0042        Human ✓ KYC   │
│ 2026-12-19까지 · D-10               │
│ ▓▓▓▓▓▓▓▓▓▓░░░░░░  10/30일           │
│ [ 0.5 Pi로 30일 연장 ]               │  ← 레드 1개만
├────────────────────────────────────┤
│ 앱별 해금 상태                        │
│ ┌ Kedheon ─────────────── 해금 ┐    │
│ │  BEOM 적립 ×1.5               │    │
│ ├ FactFilter ───────────── 해금 ┤   │
│ │  우선 검증 · 원장 필터          │    │
│ │  CSV 내보내기                 │    │
│ ├ Hangang ──────── 무료 3/3 ───┤   │
│ │  저장 무제한     ← 누르면 팝업  │    │
│ │  3일 코스        준비 중        │    │
│ ├ XAEA12 ─────────── 준비 중 ──┤    │
│ └──────────────────────────────┘    │
├────────────────────────────────────┤
│ 내 결제 내역 (12)                    │
│ #00128 · 12-09 · 패스 30일 · 0.7π   │
│           완료  [검증]               │
│ #00127 · 12-05 · 부스트 24h · 0.5π  │
│           완료  [검증]               │
│ #00126 · 12-01 · 제보 예치 · 2π     │
│           보관 중 [상세]             │
│ …                                  │
├────────────────────────────────────┤
│ 내 데이터 내보내기   CSV · JSON      │
│ 결제는 Pi Browser 안에서만 됩니다.     │
│ 영수증은 Pi 원장과 대조해 검증합니다.   │
└────────────────────────────────────┘
```

데스크톱(`md:`): 2열 — 좌측 마패+매트릭스, 우측 결제 내역(스크롤). 표 형태 허용.

**데이터 계약** — `GET /api/pass/hub` (Bearer accessToken)

```json
{
  "ok": true,
  "account": { "memberNumber": 42, "tier": "genesis", "badge": "Genesis #0042" },
  "pass": { "active": true, "passExpiresAt": "2026-12-19T…", "daysLeft": 10, "priceNextPi": 0.5 },
  "counter": { "remaining": 3099, "limit": 3141 },
  "apps": [ { "id": "hangang", "name": "Hangang", "status": "live", "url": "https://hangang.kedheon.com" } ],
  "capabilities": [
    { "key": "hangang.saves.unlimited", "appId": "hangang", "label": "저장 무제한",
      "allowed": false, "reason": "limit", "limit": 3, "used": 3, "remaining": 0,
      "upgrade": { "productId": "pass_30d", "amountPi": 0.5 } }
  ],
  "payments": {
    "items": [ { "receiptNo": 128, "appId": "factfilter", "productId": "fact_report_escrow_2pi",
                 "kind": "escrow", "amountPi": 2, "status": "held",
                 "createdAt": "2026-12-01T…", "txidShort": "7a7ed20d…9e7",
                 "paymentId": "…", "verifyUrl": "/api/pay/receipt/…/verify" } ],
    "nextCursor": null
  },
  "totals": { "spentPi": 12.4, "passPi": 9.1, "boostPi": 1.5, "escrowHeldPi": 2 }
}
```

- 인증 없는 방문자에게는 `apps`+`capabilities`의 **가격표 형태**(개인 수치 제외)만 공개한다. 결제 내역·회원번호는 절대 비공개.
- `Cache-Control: no-store`, `robots: noindex`(개인 데이터 페이지), 사이트맵 제외.

### 3.2 영수증 검증 — "내가 낸 Pi가 어떻게 쓰였는지"

`GET /api/pay/receipt/{paymentId}/verify` (Bearer, 본인 uid만)

3단 대조를 각각 **true/false + 시각**으로 돌려준다. 어느 하나라도 실패하면 그 사실을 숨기지 않고 표시한다(투명성의 핵심).

| 단계 | 확인 내용 | 실패 시 표시 |
|---|---|---|
| ① 결제 사실 | Pi Platform `GET /payments/{id}`: `user_uid`=내 uid, `amount`=원장 금액, `status.transaction_verified`, `status.developer_completed`, `cancelled` | "Pi 원장에서 확인되지 않음" |
| ② 서버 기록 | `pay_events` 행 존재·금액 일치·`txid` 일치 | "서버 기록 없음 — 문의 필요" |
| ③ 혜택 반영 | 상품 효과 행 존재(`pass_orders` completed / escrow held / boost 행 / 정산 대기) | "결제는 확인됐지만 혜택 반영 전 — 자동 재시도 중" |

응답 예:
```json
{ "ok": true, "receiptNo": 128, "amountPi": 0.7, "network": "mainnet",
  "checks": {
    "onchain": { "ok": true,  "transactionVerified": true, "completedAt": "2026-12-09T04:11:22Z" },
    "ledger":  { "ok": true,  "recordedAt": "2026-12-09T04:11:25Z" },
    "grant":   { "ok": true,  "effect": "pass", "passExpiresAt": "2027-01-08T…" }
  },
  "txid": "7a7ed20d…", "verifiedAt": "2026-12-09T04:11:26Z" }
```

- txid는 Pi 블록 탐색기 링크로 연결한다(주소는 출시 전 최종 확인 후 상수로 고정, `lib/explorer.ts`).
- 에스크로 영수증은 `[환급 상태]`를 함께 보여준다: `보관 중 → 검증 통과 → 환급 대기 → 지급 완료`(각 단계 시각). **환급 실행 방식은 §5 D3 결정에 따른다.**

### 3.3 맥락형 인라인 안내 & 잠금 팝업 (Just-in-Time Paywall)

**원칙**: 잠금은 "쓸 수 없다"가 아니라 "지금 열 수 있다"로 말한다. 팝업은 **행동 직전 1회**, 같은 세션에서 같은 capability로 두 번 뜨지 않는다.

**트리거 4종**

| # | 시점 | 구현 |
|---|---|---|
| T1 | 무료 한도 도달(저장 4번째) | API가 `reason:'limit'` → `usePaywall().show(entitlement)` |
| T2 | 패스 전용 버튼(CSV·고급 필터·프리미엄 코스) | 버튼이 `allowed` 확인 후 show |
| T3 | 만료 후 첫 사용(만료 D+1 이내) | `reason:'pass_required'` + "남은 기록은 그대로" 안내 |
| T4 | 성과 직후 1회(내보내기 완료·코스 저장 완료) | 하단 인라인 스트립(팝업 아님) — 과잉 방지 |

**팝업 해부 (390px, 1초 이해)**

```
┌──────────────────────────────────┐
│ 저녁의 한강, 저장 3곳을 다 썼어요   │ ← 제목 1줄 · 사실만
│ 이곳을 저장하려면 패스가 필요합니다  │ ← 본문 1줄 · 이중부정 없음
│                                  │
│ 1 Pi · 30일 · 세 앱 모두           │ ← 가격은 서버 값 그대로
│ ┌──────────────────────────────┐ │
│ │   30일 패스 보기 →            │ │ ← 레드 1개 (유일한 강조)
│ └──────────────────────────────┘ │
│ 지금은 넘어가기                    │ ← 보조(닫기와 동일)
│ 이미 저장한 3곳은 그대로 남습니다    │ ← 안심 1줄(회수 없음)
└──────────────────────────────────┘
```

**문구·디자인 규칙**
- 제목·본문 합쳐 **2줄**, 전체 5줄 이내. 스크롤 없이 한 화면.
- 색 박스는 **1개**(CTA). 경고색 남용 금지 — 잠금은 실패가 아니라 선택지다.
- 이중부정 금지("저장하지 못합니다" ❌ → "패스로 저장할 수 있어요").
- 금액은 `Entitlement.upgrade.amountPi`만 사용(클라이언트 계산 금지).
- **데이터를 가리지 않는다**: 팝업은 사용자가 누른 카드/행 위가 아니라 하단 시트로 띄운다(맥락 유지).
- 접근성: `role="dialog" aria-modal="true" aria-labelledby`, 포커스 트랩, ESC·배경 탭 닫기, 열릴 때 제목에 포커스, `aria-live="polite"` 완료 안내. 색 대비 4.5:1 이상.
- 1탭 경로: `[30일 패스 보기]` → `/pass?cap=hangang.saves.unlimited&from=hangang` (허브에서 그 capability를 펼친 상태로 착지 → 결제 → 돌아오면 원래 화면).

**컴포넌트 계약**

```tsx
// app/components/Paywall.tsx
export function PaywallProvider({ children }: { children: React.ReactNode });
export function usePaywall(): {
  show: (e: Entitlement, opts?: { title?: string; body?: string }) => void;
  hide: () => void;
};
// 사용 예 (Hangang 저장)
const { show } = usePaywall();
const res = await saveSpot(spotId);
if (!res.ok && res.reason) show(res.entitlement);
```

기존 `setPassOpen(true)` 직접 호출 4곳(FactFilter `2631`·`2638`·`3178`·`3485`)을 이 훅으로 교체한다.

### 3.4 허브·팝업의 공통 시각 규칙 (기존 앱 톤 유지)

- 서체·간격은 기존 `t-card`, `t-body`, `t-sub`, `t-tag` 스케일을 그대로 쓴다(새 타입 스케일 만들지 않는다).
- 카드 반경 `rounded-xl`~`rounded-2xl`, 테두리 `#e5e8eb` 수준, 배경 흰색. 강조색은 레드 `#dc2626` 1곳.
- π 글리프는 `translate="no" class="notranslate"` 유지, 색 `#7d4698`.
- 숫자·금액은 `tabular-nums`로 자리 흔들림 방지.
- 390px 검수 체크: ①가로 스크롤 없음 ②제목 2줄 클램프 ③CTA 엄지 닿는 하단 ④회색 텍스트 최소 12px 상당 ⑤빈 상태 문구 존재.

### 3.5 다국어

- 신규 문구는 `pass-i18n.ts` 규칙대로 **10-tuple**(KR·EN·CN·JP·ES·VN·FR·PT·RU·ID). FactFilter만 KO/EN(`passLangOf`).
- 금액·날짜는 숫자 그대로 + 단위만 번역. `formatPassDate`(YYYY-MM-DD) 유지.
- 허브의 앱 이름은 고유명사이므로 번역하지 않는다.

### 3.6 범 마패 4단계 위계 (PIONEER 탭 · `/pass` 마패 블록)

마패는 결제 등급(Genesis/Early/MEMBER)과 별개인 **활동 증명 디지털 기념 배지**다. 등급은 패스 가격을 정하고, 마패는 무엇을 했는지를 남긴다. 2026-12-09 확정 위계는 4단계이며, 단계마다 선착순 정원이 따로 있다.

| 단계 | 재질 | 정원 | 요건 |
|---|---|---|---|
| `ORIGIN` | 한지 | 3,141 | 입문 — ROOKIE 신규 가입 + Pi KYC 로그인 + 첫 출석 |
| `HUNTER` | 먹지 | 3,141 | 중급 — Pi KYC 로그인 + 연계 앱 3곳 이상 활동 |
| `HONOR` | 금빛 | 1,000 | 숙련 — 월남뽕 참여 + 실결제 또는 팩트체크 제보 등 생태계 기여 |
| `PLATINUM` | 백금 | 314 | 최상위 — 연계 앱 전종 활동 + 장기 누적 기여 + 핵심 커뮤니티 수호자 |

- 화면: `app/components/MapaeRewards.tsx`가 4종을 그린다. 모바일 390px은 2×2, 640px 이상은 4열이며, 카드를 누르면 확대 모달에서 요건·정원을 함께 보여준다.
- 이미지: `public/images/mapae-{origin,hunter,honor,platinum}.jpg`(720×1049). 명판 표기(`ORIGIN 3,141` / `HONOR #0001 / 1,000` / `PLATINUM #001 / 314`)는 위 표의 정원과 반드시 같아야 한다.
- `/pass` 허브는 회원 등급(Genesis/Early/MEMBER)만 표시하고 마패 이미지는 싣지 않는다 — 두 체계를 화면에서 섮지 않는다.
- 문구 기준은 그대로다: 현금·환전·수익 보장·사행성 경품 표현 금지, 정원 마감 시 종료 고지.

---

## 4. 단계별 이행 로드맵

### Phase 0 — 현재 (완료 기준: 리스팅·첫 실결제)

- [x] 3앱 앱별 서버 키 분리(`piAppContext.ts`), approve/complete 서버 검증
- [x] Pass 30일: 견적→승인→완료→부여 멱등 파이프라인
- [x] 창립/얼리 회원번호 원자 발급, Genesis 첫 30일 무료
- [x] BEOM ×1.5, FactFilter 우선 검증, Hangang 저장 한도(API), 부스트 결제 검증
- [ ] Pi 코어팀 지갑 심사 통과, 3앱 첫 실결제 1건씩 검증(영수증 확보)

**Phase 0 종료 조건(측정)**: 3앱 각 1건의 실결제에서 (a) `pass_orders` 또는 부스트 행 존재 (b) `transaction_verified=true` (c) Pi 콘솔 지갑 잔액 증가 — 셋이 같은 paymentId로 일치.

### Phase 1 — 리스팅 직후 (2~3주): "문구 = 실제"

| # | 작업 | 파일 | 수용 기준 |
|---|---|---|---|
| P1-1 | **혜택 문구 정합성** (G4) | `pass-i18n.ts`, `FactFilterApp.tsx:3405`, `BeomGuideBot.tsx:207` | 화면에 적힌 모든 혜택이 실제 동작과 일치. "프리미엄 3일 코스"는 §5 D1 결정대로 처리 |
| P1-2 | **CSV를 원장으로 바로잡기** | `api/fact/ledger/export/route.ts` 신설, `FactFilterApp` CSV 버튼 교체 | 패스 사용자가 원장 항목을 CSV로 받는다. 무료는 `200 + reason`(§2.4.1 통일 규칙). 기존 `/api/pass/export`는 "내 계정 기록"으로 라벨 분리 |
| P1-3 | **Hangang 저장 UI + 팝업** (G5) | `hangang/components/SpotSaveButton.tsx` 신설, `api/hangang/bookmark` 응답에 `entitlement` 추가 | 4번째 저장에서 팝업 1회, `[패스 보기]` 1탭, 돌아오면 저장 완료 |
| P1-4 | **단건 결제 원장·검증 기록** (G1·G6) | `pay_events` 마이그레이션, `paySettle.ts`, approve/complete에 연결 | 후원·에스크로·QR 각 1건이 `pay_events`에 남고 영수증 번호가 발급된다. QR은 서명 payload의 금액·수취인과 결제 원본이 일치한 때만 승인된다 |
| P1-5 | **에스크로 상태·환급 정직성** (G2) | `FactFilterApp.tsx`, `BeomGuideBot.tsx`, `pay_events.status` 흐름 | 환급 실행 경로(§5 D3)가 문구와 일치. "자동 환급" 주장 제거 또는 구현 |
| P1-6 | **Civil 결제 키 정리** (G3) | `apps.ts` civil 엔트리, env 등록 | civil 결제가 civil 키로 승인되거나, 아니면 결제 버튼이 "준비 중"으로 닫힌다 |
| P1-7 | **`/pass` 허브 MVP** | `app/pass/page.tsx`, `api/pass/hub/route.ts`, `middleware.ts` COMMON_PREFIXES에 `/pass`, `robots` noindex | 마패·매트릭스·결제 내역·내보내기 4블록. 390px 검수 통과 |
| P1-8 | **영수증 검증** | `api/pay/receipt/[paymentId]/verify/route.ts` | 3단 체크가 실제 값으로 표시, 실패도 표시 |
| P1-9 | **팝업 통합** | `Paywall.tsx` + FactFilter 4곳 교체 | `setPassOpen` 직접 호출 0곳 |
| P1-10 | **문구↔강제 자동 검사** | `tests/pass_copy_enforcement_test.js`, `package.json` `check:pass` | 검사가 CI에서 돈다. 일부러 없는 라우트를 넣으면 실패 |

**Phase 1 종료 조건**
- 패스 시트의 혜택 5줄 각각에 대응하는 서버 라우트가 있고, 그 라우트 없이 기능이 동작하는 경로가 없다.
- `/pass`에서 내 결제 전부가 보이고, 각 건이 [검증]으로 Pi 원장과 대조된다.
- 무료 사용자가 잠긴 기능을 누르면 **항상 팝업 1회**가 뜨고 1탭으로 결제 도달(전환 퍼널 계측 가능 상태).

### Phase 2 — 앱 5~20개 확장 (4~8주, 진행형)

| # | 작업 | 내용 |
|---|---|---|
| P2-1 | 레지스트리 전환 | `passPlan.PASS_APPS` 제거 → `registry/`. DB CHECK→FK(`apps`). `pass_touch` 앱 검사 일반화 |
| P2-2 | entitlement 통일 | `/api/pass/status`에 `capabilities[]` 포함, 혜택 3줄 하드코딩 제거, `PassSheet`가 서버 목록 렌더 |
| P2-3 | 신규 앱 온보딩 | §2.2.4 5단계 문서화 + `npm run new:app` 스크립트(엔트리·마이그레이션 초안·env 체크 생성) |
| P2-4 | 운영 관측 | 결제 퍼널(견적→결제시작→승인→완료) 앱별 집계, 실패 사유 분류, `pay_events` 대시보드 |
| P2-5 | 레이트리밋 승격 | 인스턴스 메모리 → DB/Upstash. 20앱 트래픽에서 견적·검증 남용 방어 |
| P2-6 | 정산 자동화 | QR 수취인 귀속·P2P 30/70 분할 상태표, 운영자 정산 화면(읽기 전용 우선) |
| P2-7 | 접근성·성능 | 허브 LCP, 스켈레톤, 오프라인(마지막 조회 캐시) |

### Phase 3 — 장기 (1년+)

- **환급 자동화**: A2U가 메인넷에 열리면 `pay_events(direction='a2u')`로 환급 실행. 그때까지는 수동 지갑 송금 + 상태 기록.
- **온체인 구독(PiRC2)**: `pass_orders.subscription_id`/`chain_contract` 컬럼이 이미 예약되어 있다. 30일 갱신을 온체인 정기결제로 승격.
- **패스 등급 확장**: 현재 등급은 "가입 순번"만 뜻한다(혜택 차등 없음). 유료 등급 차등을 넣을 경우 `PASS_PRICE_PI`·`capabilities.freeLimit`를 등급 축으로 확장(가격표는 반드시 서버).

---

## 5. 결정이 필요한 사항 (문서만으로 정할 수 없는 것)

| # | 결정 | 선택지 | 권고 | 이유 |
|---|---|---|---|---|
| **D1** | "프리미엄 3일 코스" | (A) 코스는 무료 유지 + 패스 문구에서 제거, "권역별 3일 동선(무료)"로 표기 / (B) 실제 프리미엄 코스 신설(상세 예산·예약 링크·동선 최적화, 일부 권역 잠금) | **A 즉시 + B는 Phase 2 상품화** | 지금은 무료 코스를 유료 혜택으로 팔고 있어 표시광고 리스크. 문구 수정은 즉시 가능, B는 콘텐츠 제작 비용 발생 |
| **D2** | Hangang "저장" 기능 | (A) 장소 저장 버튼 신설 + 4번째에서 팝업 / (B) 저장 혜택 문구 삭제 | **A** | 저장은 여행 앱의 핵심 재방문 훅이고 API·한도가 이미 있다. UI만 없어서 혜택이 죽어 있다 |
| **D3** | 에스크로 환급 실행 | (A) 수동 지갑 송금 + `pay_events` 상태 추적, 문구는 "검증 후 환급 신청 → 확인 후 지급" / (B) 에스크로 판매 중단(제보는 무료, 신뢰는 다른 장치) / (C) Testnet에서 A2U 자동 환급 검증 후 메인넷 대기 | **A (+C를 리허설로 병행)** | 메인넷 A2U는 현재 불가(공식 문서: Testnet 전용, 환급 SDK 없음). "전액 자동 환급" 문구는 지금 상태로 유지 불가 |
| **D4** | Civil 후원 "지출 내역 온체인 공개" 문구 | (A) 월 1회 정산 공개 페이지(앱 지갑 → 검증·감사 지출) / (B) 문구를 "투명하게 공개합니다(정산 페이지)"로 완화 | **A** | 후원 화면이 온체인 공개를 약속하고 있는데, 집행 지출을 자동 공개하는 장치가 없다 |
| **D5** | 허브 주소 | `kedheon.com/pass` 단일 + `/verify`→301 | **권고대로** | 링크·SEO·문서·CSV 파일명(`kedheon-pass-…`)이 이미 pass 기준 |
| **D6** | 단건 결제 패스 할인 | 도입 시점 | **Phase 3까지 보류** | 지금 도입하면 문구·정산·환불 규칙이 함께 흔들린다 |

---

## 6. 부록

### 6.1 신설·수정 파일 목록 (실행 순서)

```
# 신설
app/lib/registry/{types,apps,products,capabilities,index}.ts
app/lib/entitlement.ts
app/lib/paySettle.ts
app/api/pay/quote/route.ts
app/api/pay/receipt/[paymentId]/verify/route.ts
app/api/pass/hub/route.ts
app/api/fact/ledger/export/route.ts
app/api/hangang/course/premium/route.ts        (D1=B 인 경우)
app/components/Paywall.tsx
app/components/paywall-i18n.ts                 (10-tuple)
app/pass/page.tsx
app/verify/page.tsx                            (301 → /pass 호환)
supabase/migrations/2026-12-XX_pay_events.sql
supabase/migrations/2026-12-XX_registry_apps.sql
tests/pass_copy_enforcement_test.js
tests/pass_entitlement_test.js

# 수정
app/lib/passPlan.ts            (PASS_APPS → registry 재노출, 가격은 유지)
app/lib/piAppContext.ts        (HOST_RULES → registry.apps 파생)
app/api/pi/approve|complete    (pay_settle 연결, 비패스 상품 검증)
app/api/hangang/bookmark       (응답에 entitlement 포함)
app/components/{PassSheet,PassCard}.tsx (혜택 목록 서버 렌더)
app/components/pass-i18n.ts    (P1-1 문구 정합, 신규 키 10-tuple)
app/factfilter/FactFilterApp.tsx (팝업 훅, CSV 라우트 교체, 에스크로 문구)
app/components/BeomGuideBot.tsx  (에스크로·환급 답변 정합)
middleware.ts                  (COMMON_PREFIXES += '/pass')
app/robots.ts, app/sitemap.ts  (/pass 제외)
```

### 6.2 `/api/pass/status` 응답 확장(하위 호환)

기존 필드(`enabled`, `available`, `app`, `pass`, `counter`, `paymentsReady`, `priceNextPi`)는 그대로 두고 추가만 한다:

```json
{ "capabilities": [ { "key": "...", "allowed": true, "reason": "pass", "limit": null,
                      "used": null, "remaining": null } ],
  "upgrade": { "productId": "pass_30d", "amountPi": 0.7 } }
```

화면은 `snap.available && snap.pass`로 패스 UI를 숨기는 현재 규칙을 유지하되, 혜택 목록만 서버 값으로 바꾼다(마이그레이션 전 배포에서도 `pass:null`이면 기존과 동일).

### 6.3 검증 체크리스트 (출시 전)

- [ ] 무료 사용자로 5개 잠금 지점을 모두 눌러 본다 → 팝업 1회, 1탭 결제 도달
- [ ] 패스 사용자로 같은 5곳 → 팝업 0회, 즉시 동작
- [ ] 패스 만료 상태 → 데이터 유지 + 재개 안내
- [ ] 결제 후 `/pass`에서 그 건이 ①온체인 ②원장 ③혜택 3단 모두 ✓
- [ ] 결제 취소·실패·중복 호출(paymentId 재사용)에서 만료일이 늘지 않는다(`pass_orders.payment_id UNIQUE`)
- [ ] 390px 실기기: 가로 스크롤 0, CTA 엄지 도달, 텍스트 잘림 0
- [ ] 스크린리더: 팝업 제목 낭독 → CTA 순서, ESC 닫기
- [ ] 문구에 "패스 전용"과 "무료"가 **한 기능에 동시에** 붙어 있지 않다
- [ ] `hangang.kedheon.com/pass`가 리라이트 없이 열린다
- [ ] `npm run check:pass` 통과

### 6.4 이 문서가 의도적으로 하지 않은 것

- 코드 변경·마이그레이션 실행·배포(리스팅 후 착수).
- 커밋·푸시(사용자 확인 후).
- 가격 변경(작성 시점 기준).  ※ 2026-12-15 §6.6 에서 패스 전 등급 1 π 통일로 갱신됨.
- Pi 코어팀과의 요건 협의(리스팅 심사 결과에 따름).

### 6.5 1단계 구현 메모 (2026-12-15 — Pi 유틸리티 실체화)

§2~§3 의 검증·원장·권한 설계가 코드로 올라갔다. 이 문서의 상세 계약은
**`docs/PI_UTILITY_STAGE1.md`** 가 정본이며, 여기서는 연결만 적는다.

- 검증은 `app/lib/payments/verify.ts` 한 곳으로 모였다(approve · complete · incomplete 공통).
  클라이언트 신고가 아니라 Pi Platform 원본 `GET /v2/payments/{id}` 로 판정하고,
  효과 부여는 `transaction_verified === true` 일 때만 한다.
- 권한은 `user_entitlements`(마이그레이션 `20261215_pi_utility_entitlements.sql`)에 남는다.
  `pay_events` 는 결제의 사실, `user_entitlements` 는 그 결제가 연 범위 — 둘을 섞지 않는다.
- 상품 카탈로그는 `app/lib/registry/products.ts` 하나이며, 2~5단계 상품은 `active:false` 로
  잠가 두고 각 단계 UI와 같은 커밋에서 켠다. 화면은 `GET /api/pay/catalog` 만 읽는다.
- 보류: 4~5단계 가격 확정.

### 6.6 2단계 구현 메모 (2026-12-15 — Kedheon 마패 1/3/5 π · Pass 1 π 통일)

- **패스 가격은 전 등급 1 π 단일가**로 확정됐다. 등급(Genesis/Early/Member)은 배지 표기만 가르고,
  이미 결제된 이용권의 만료일은 그대로 남는다(`passPlan.ts` · `PASS_PRICE_PI`).
  `npm run check:pass` 가 문구·계산 양쪽에서 0.5/0.7 잔존을 잡는다.
- **마패 등급 상품(`mapae_1·3·5`) 판매 개시.** 화면은 `GET /api/pay/catalog` + `GET /api/pay/entitlements`
  만 읽고, 결제는 `usePiPayment('kedheon').buy()` 한 경로다.
- 카탈로그가 **권한 상품의 판매 가능 여부에 원장 준비 상태를 반영**한다(`blockedReason`).
  원장이 없으면 결제창을 열지 않는다 — complete 503 `ledger_not_ready` 로 돈이 멈추는 경로를 화면에서 미리 막는다.
- 상세 계약은 `docs/PI_UTILITY_STAGE2.md`.
