# Pi 유틸리티 2단계 — Kedheon 마패 등급(1 / 3 / 5 π) · Kedheon.pi Pass 1 π 통일

2026-12-15 · 대상 저장소 `osung02012-ai/kedheon-final` · 라이브 `https://kedheon.com`

1단계(`docs/PI_UTILITY_STAGE1.md`)가 만든 **검증 · 원장 · 권한** 위에 Kedheon의 유료 지점을
처음으로 열었다. 새 결제 경로를 만들지 않고, 상품 3개를 켜고 화면 하나를 붙였다.

---

## 1. 이번 단계에서 바뀐 것

| # | 항목 | 전 | 후 |
|---|---|---|---|
| 1 | Kedheon.pi Pass 30일 가격 | 등급가 Genesis 0.5 · Early 0.7 · Member 1 π | **전 등급 1 π 단일가** |
| 2 | 마패 등급 상품 `mapae_1·3·5` | `active:false`(판매 잠금) | **`active:true` 판매 중** |
| 3 | 화면 | 마패 등급 구매 UI 없음 | **05 활동 기여 & 범 마패 안에 '마패 등급' 블록** |
| 4 | 카탈로그 판매 판정 | `paymentsReady`만 반영 | **+ 권한 상품은 원장 준비 상태까지 반영(`blockedReason`)** |
| 5 | `npm run check:pass` | 상품 kind `entitlement` 미인정으로 **9건 실패**(1단계 이후 잔존) | 통과 + 가격 회귀 검사 추가 |

---

## 2. Pass 전 등급 1 π 통일 (주군 확정)

- 정본은 `app/lib/passPlan.ts` 의 `PASS_PRICE_PI` · `PASS_UNIFIED_PRICE_PI` 다.
  `priceForTier()` 는 등급과 무관하게 1 π를 돌려준다(호출부 시그니처 유지).
- 견적(`POST /api/pass/quote`)은 그대로 서버가 금액을 확정한다 — **금액 검증 구조는 바뀌지 않았다**
  (`pass_quotes.amount_pi` = 1, approve/complete가 견적·소유자·만료·금액을 다시 대조).
- **기존 결제자 혜택은 그대로다.** 가격 변경은 `pass_accounts.pass_expires_at` 을 건드리지 않고,
  등급·회원번호·배지(`Genesis #0042` / `Early #03142` / `MEMBER`)도 유지된다. 바뀌는 것은
  "다음 갱신가"뿐이다. Genesis 첫 30일 무료 부여도 유지된다.
- 문구 정리(10개국어 전부): `app/components/pass-i18n.ts` 의 `tierGenesis` · `tierEarly` · `tierMember`,
  `app/components/MapaeRewards.tsx` 의 등급 3줄, `app/terms/TermsDoc.tsx` 제8조 가격 항목(국문·영문).
- 회귀 방지: `check:pass` 가 ⑴ `PASS_PRICE_PI`·`priceForTier()` 가 모두 1 π 인지, ⑵ 가격 문구에
  `0.5 Pi` · `0.7 Pi`(0,5·0,7 표기 포함) 가 남아 있지 않은지 검사한다. 가격을 다시 바꾸면 이 검사가 먼저 깨진다.

---

## 3. 마패 등급(1 / 3 / 5 π)

### 상품 (`app/lib/registry/products.ts`)

| 상품 | 가격 | 부여 권한 | 유효기간 |
|---|---|---|---|
| `mapae_1` | 1 π | `kedheon.mapae` level 1 | 영구 |
| `mapae_3` | 3 π | `kedheon.mapae` level 3 | 영구 |
| `mapae_5` | 5 π | `kedheon.mapae` level 5 | 영구 |

- `metadata.required = ['product']` — 화면이 다른 상품 결제로 이 상품을 주장할 수 없다.
- 부여는 **complete + `transaction_verified === true`** 뒤에만 원장에 남는다(`grantForPayment`).
- 등급은 **오르기만 한다**(원장 RPC `entitlement_grant` 의 `greatest`). 5 π 이후 1 π를 사도 5가 유지되고,
  같은 결제로 두 번 부여되지 않는다(payment_id 멱등).
- 3~5단계 상품(`hangang_fanroom`·`factfilter_*`·`wnb_growth`)은 **계속 `active:false`** 다.

### 화면 (`app/components/MapaeGrade.tsx` → `HomeApp` 05 섹션)

- `usePiPayment('kedheon')` 한 훅으로 카탈로그·권한을 읽고 `buy('mapae_1'|'mapae_3'|'mapae_5')` 로 결제한다.
- 표시: 내 등급(원장의 살아 있는 `kedheon.mapae` 최고 level) · Pass 상태(만료일·D-day, 없으면 '사용 안 함') ·
  Pass 가격(1 π / 30일) · 등급 3단 가격.
- 보유 등급은 `보유` 로 잠기고, 상위 등급만 구매할 수 있다.
- 디자인은 무박스·모노크롬(1px 선, 검정 1색 강조, 빨강은 오류 문장에만)이고 KR/EN 두 벌이다
  (나머지 8개 언어는 EN 폴백 — `MapaeRewards`·`HomeApp` 과 같은 규칙).
- **기념 배지 4종(ORIGIN·HUNTER·HONOR·PLATINUM)과 별개**임을 화면 문장으로 명시한다.
  유료 등급은 "서버 원장에 남는 후원 등급"이고, 배지는 활동으로 주어지는 기념 배지다 — 두 체계를 섞지 않는다.

### 결제를 열지 않는 경우 (화면이 이유를 그대로 보여 준다)

| 상태 | 화면 | 돈 |
|---|---|---|
| Pi Browser 밖 | 가격·등급은 보이고 버튼 잠김 + "Pi Browser 앱 안에서만 열립니다" | 움직이지 않음 |
| π KYC 미로그인 | 버튼을 누르면 지갑 인증 안내(`PiAuthSheet`) — 결제창은 열리지 않음 | 움직이지 않음 |
| 앱 Pi 서버 키 없음·sandbox (`paymentsReady:false`) | `준비 중` + 서버 키 대기 안내 | 움직이지 않음 |
| 권한 원장 준비 전 (`blockedReason:'ledger_not_ready'`) | `준비 중` + "권한 원장 준비 중 — 결제를 열지 않았습니다" | 움직이지 않음 |
| 결제 취소·서버 확인 미확정 | 취소 / "서버 확인이 아직" 안내(성공으로 표시하지 않음) | 서버 응답 그대로 |

원장 준비 전에는 서버 `complete` 자체가 **503 `ledger_not_ready`** 로 멈춰 Pi가 옮겨 가지 않는다(1단계 설계).
카탈로그가 같은 상태를 먼저 알려 주므로 화면은 결제창을 띄우지 않는다 — 두 겹의 안전장치다.

---

## 4. 카탈로그 응답 변화 (`GET /api/pay/catalog`)

```jsonc
{
  "ok": true, "app": "kedheon",
  "paymentsReady": true,
  "ledger": "ready",              // ready | not_ready | unconfigured | error
  "items": [
    { "id": "mapae_3", "pricePi": 3, "priceKind": "fixed",
      "active": true, "sellable": true, "blockedReason": null, "grant": { "key": "kedheon.mapae", "level": 3 } }
  ]
}
```

- `ledger`: 권한 원장(`user_entitlements`) 준비 상태 — 진단·화면 공용(비밀값 없음).
- `blockedReason`: `payments_not_ready` | `ledger_not_ready` | `null`.
- `sellable:false` 는 "결제 버튼을 그리지 말라"는 뜻이며, 패스(`pass_30d`)는 원장이 아니라 `pass_orders`를
  쓰므로 원장 준비 상태로 막지 않는다.

---

## 5. 검증

```
npx tsc --noEmit        # 통과
npm run build           # 통과
npm run check:pass      # 통과 (가격 회귀 검사 추가)
npm run test:pay        # 29건 통과
```

- `test:pay` 변경: 판매 잠금 검사는 이제 **3단계 상품(hangang_fanroom)** 으로 수행하고,
  마패 1·3·5 π가 판매 중인지·3~5단계가 잠겨 있는지를 함께 검사한다(테스트 1건 교체).
- `check:pass` 변경: 상품 kind `entitlement` 를 `pay_events.kind` 확장과 맞추고(1단계 이후 잔존 실패 9건 해소),
  §2 의 가격 회귀 검사를 추가했다.

---

## 6. 실서버 활성화에 남은 것 (주군 1회 작업)

실결제가 화면에서 열리려면 `GET https://kedheon.com/api/pay/entitlements` 의 두 표가 `ready` 여야 한다.

1. Supabase(kedheon-db, 서울) → SQL Editor 에서 **순서대로** 1회 실행
   - `supabase/migrations/20261209_pay_events.sql`
   - `supabase/migrations/20261215_pi_utility_entitlements.sql`
2. 확인: `GET /api/pay/entitlements` → `tables: { user_entitlements: "ready", pay_events: "ready" }`
3. 확인: `GET /api/pay/catalog?app=kedheon` → `ledger: "ready"`, `mapae_*` 의 `sellable: true`

그 전까지 마패 등급 버튼은 **`준비 중` + 정직 안내**로 잠겨 있다(돈이 나가지 않는다).
Pi 수신 지갑(멀티시그) 코어팀 심사가 끝나면 Pi Browser 실기기에서 1 π 결제 1건으로
end-to-end(승인 → 완료 → 원장 등급)를 확인한다.

다음 단계: 3단계 `Hangang` 팬방(방장 통제 권한 + 목록/방 안 글 수 불일치) → 4단계 `FactFilter` → 5단계 월남뽕 → 6단계 Civil.

---

## 7. 실서버 검수 기록 (2026-12-15 01:30 KST)

배포: `kedheon.com` (Vercel Production, 커밋 `3dc9442`)

| 확인 | 결과 |
|---|---|
| `GET /api/pay/catalog?app=kedheon` | `level:'not_ready'` · `mapae_1/3/5` `active:true` · `sellable:false` · `blockedReason:'ledger_not_ready'` |
| `GET /api/pay/entitlements` | `tables:{user_entitlements:'not_ready', pay_events:'not_ready'}` |
| 홈 `/?lang=ko` 05 섹션 | 'MAPAE GRADE · 마패 등급 · 내 등급 — · Pass 1 Pi / 30일 · 1 π / 3 π / 5 π 3단 · Pi Browser 안내' 표시, 등급 버튼 잠김(누르면 실패하는 버튼 없음) |
| 패스 등급 3줄 | 'Genesis … 이후 1 Pi / 30일' · 'Early … 1 Pi / 30일' · 'Standard … 1 Pi / 30일' |
| `/pass` 로그인 전 | '1 Pi / 30일' 표시 |
| 가로 넘침(384 CSS px 환산) | 홈 · `/pass` · `/factfilter` 모두 0px |
| 첫 진입 팝업(ko-KR 기기, 문서 언어 en) | **한국어 'Pi 로그인하시겠습니까?'** — `kedheon.com/factfilter` · `kedheon-final.vercel.app` 에서 확인 |
| 런타임 오류 | 계측 구간(새로고침·상세 펼치기·패스 시트 열기)에서 error·unhandledrejection 0건 |

남은 검수: **Pi Browser 실기기**에서 1 π 결제 1건(승인→완료→원장 등급)은 위 §6 의 DB 적용과 지갑 심사 통과 뒤에만 가능하다.
검수 이미지: `downloads/stage2_check/mapae_block_ko.png` · `first_visit_modal_ko.png` · `kedheon_home_stage2_ko_final-2026-12-15-013006.pdf`
