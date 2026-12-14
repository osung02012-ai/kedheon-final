# Pi 유틸리티 5단계 — 월남뽕 범 도감 · 조각 성장 · 성장 가속(1 π)

2026-12-15 · 대상 저장소 `osung02012-ai/kedheon-final` · 라이브 `https://kedheon.com/xaea12` (단독 문 `https://xaea12.kedheon.com`)

1~4단계에서 깔아 둔 **결제 검증 파이프라인 · 권한 원장(`user_entitlements`) · `usePiPayment`** 위에
월남뽕의 **수집 축**을 올렸다. 새 결제 경로는 만들지 않았고, 왕좌(실력) 쪽 코드는 한 줄도 건드리지 않았다.

---

## 1. 이번 단계에서 바뀐 것

| # | 항목 | 전 | 후 |
|---|---|---|---|
| 1 | 범 도감 | 없음 | **9종 × 3단계**(아기 → 청소년 30조각 → 어른 100조각) · `/xaea12` 02번 섹션 |
| 2 | 조각 적립 | 없음 | 판당 승리 +2 · 아도 승리 +3 · 패배 +1 · 패스 0, **하루 20조각**(가속권 30) |
| 3 | 특별 범 | 없음 | 붉은 범 · 청색 호랑이 — 단계 도달 1회 추첨(확률표 공개) + 시즌 정원 100·30 |
| 4 | 상품 `wnb_growth` | `active:false`(1 π) | **판매 중** · 30일 · **기기 단위(scope=device)** · 하루 상한 20→30 |
| 5 | 원장 | 없음 | `POST/GET /api/wolnambbong/beom` + `wnb_beom` 마이그레이션 (없으면 이 기기 저장) |
| 6 | 게임 | 왕좌 기록만 | `noteBeom()` — 판 결과를 도감 원장에 알리고 `🐾 +N` 토스트 (왕좌와 분리) |
| 7 | 이미지 | — | 이미지 생성 없이 **한지·먹선 민화 SVG** 27장(9종×3단계), `SIGIL_ART` 로 정식 이미지 교체 |

---

## 2. 축 분리 — 왕좌(실력) vs 도감(수집)

- 왕좌·랭킹(`wnb_players` · `wnb_seats` · `/api/wolnambbong/board`)은 **손대지 않았다**.
  조각은 `wnb_beom_ledger`/`wnb_beom_special` 에만 쌓이고, 승률·판수·등급·좌석에 닿는 코드가 없다
  (테스트가 마이그레이션에 `update public.wnb_players`·`insert into public.wnb_seats` 가 없음을 검사한다).
- 화면도 그렇게 말한다 — "왕좌(명예의 전당)는 실력으로만 오릅니다 — 조각·가속권으로는 오르지 않습니다."
- 가속권의 효과는 **하루 조각 상한 20 → 30** 하나뿐이다. 판당 조각(1~3)과 단계 기준(30/100)은 그대로라
  무료 사용자의 규칙을 바꾸지 않고, 승률·왕좌를 사는 길도 생기지 않는다.

---

## 3. 조각 — 적립 · 상한 · 단계

| 항목 | 값 | 정본 |
|---|---|---|
| 승리 | +2 | `app/xaea12/lib/beomDex.ts` `shardForHand()` |
| 아도(올인) 승리 | +3 | 〃 |
| 패배 | +1 | 〃 |
| 패스(참여 안 함) | 0 | 〃 |
| 하루 상한 | 20 (가속권 30) | 〃 `dailyCapFor()` |
| 단계 | 아기 0 · 청소년 30 · 어른 100 | 〃 `BEOM_STAGES` |
| 날짜 경계 | **KST 자정** | 〃 `dayKeyKst()` (서버·게임·화면 동일) |

- **금액은 서버가 계산한다.** 클라이언트는 결과(`win`/`loss`/`pass` + `ado`)만 보내고, 금액은
  `shardForHand()` 가 정한다. DB(`wnb_beom`)가 상한을 한 번 더 자른다.
- 조각은 **공용 화폐**다. 모은 조각을 원하는 종에 넣어(투자) 키운다 — 종별 진행이 따로 남는다.
  남은 조각(`total - spent`)보다 많이 넣을 수 없고, 특별 범에는 넣을 수 없다(투자 대상 아님).
- 어뷰징 방지: 하루 상한이 1차 방어선이고, 라우트에 기기별 분당 30회 레이트리밋이 있다.
  (같은 판이 두 번 올라가도 상한 안에서만 더해진다 — 별도 판 중복 원장은 두지 않았다.)

---

## 4. 특별 범 — 확률표와 시즌 정원

화면에 **그대로 공개**하는 표(도감 안):

| 종 하나가 도달 | 붉은 범 | 청색 호랑이 | 꽝 |
|---|---|---|---|
| 청소년(30조각) | 10% | 5% | 85% |
| 어른(100조각) | 6% | 12% | 82% |

- 시즌(분기, KST) 정원: **붉은 범 100명 · 청색 호랑이 30명** — 정원이 찬 칸은 꽝과 같다
  (확률을 다른 종에 몰아주지 않는다).
- 추첨은 **종 하나가 단계에 새로 닿을 때 1회**. 이미 가진 특별 범은 다시 나오지 않는다.
- 확률·추첨은 `SPECIAL_ROLLS` · `rollSpecial()`(순수 함수, 테스트 5건)이고, 실제 추첨은 DB 안에서
  `random()` 으로 한다 — 화면이 확률을 만들지 않는다.
- **정직성**: 서버 원장이 없으면 추첨 자체가 열리지 않는다. 화면은 표만 보여 주고
  "서버 원장이 열리면 추첨이 시작됩니다 — 지금은 확률만 공개합니다." 라고 말한다.

---

## 5. 성장 가속권 — 1 π · 30일

| 항목 | 값 |
|---|---|
| 상품 | `wnb_growth` · `xaea12` · entitlement · **1 π** |
| 기간 | 30일 |
| 범위 | **기기ID**(`metadata.device` → grant `scopeFrom:'device'`) — 조각 원장이 기기 단위라서 |
| 효과 | 하루 조각 상한 20 → 30 (그 외 없음) |
| 지급 | 결제 완료 + `transaction_verified` 뒤 `user_entitlements` 1행(멱등) |

결제창을 **열지 않는** 경우와 그 문구(화면이 사실대로 말한다):

| 상태 | 화면 | 돈 |
|---|---|---|
| 본도메인(`kedheon.com/xaea12`) | "XAEA12 앱(xaea12.kedheon.com)에서 결제할 수 있습니다 — 이 화면에서는 돈이 나가지 않습니다" | 움직이지 않음 |
| 지갑 키 없음(`paymentsReady:false`) | "지갑 심사 대기 중 — 준비 중, 돈은 나가지 않습니다" | 움직이지 않음 |
| 원장 `not_ready` | "서버 원장 준비 중 — 돈은 나가지 않습니다" | 움직이지 않음 |
| 가속 중 | "✓ 가속 중 · YYYY-MM-DD까지" | — |

- 왜 본도메인에서는 결제를 막나: 승인(`/api/pi/approve`)은 **요청 호스트의 앱 키**로 이뤄지고,
  상품 소속(`xaea12`)과 호스트 앱(`kedheon`)이 다르면 검증이 `wrong_app` 으로 거부한다.
  그래서 `/api/wolnambbong/beom` 이 `blockedReason:'wrong_host'` 로 먼저 알려 주고, 화면은 버튼을 그리지 않는다.
- 특별 방·토너먼트 참가권 상품은 **넣지 않았다** — 이번 단계에서 정의된 이용처가 없고, 검증되지 않은
  SKU 를 파는 것보다 `wnb_growth` 하나를 확실히 여는 편이 낫다(주군이 정하면 상품 1개 + 권한 1개로 늘어난다).

---

## 6. 원장 — API · DB · 이 기기 대체

### API `app/api/wolnambbong/beom/route.ts`

| 요청 | 응답(요지) |
|---|---|
| `GET ?device=` | `{ ok, available, day, season, dex, state, growth }` — `growth` 에 가격·기간·판매 가능 여부·막힌 이유 |
| `POST {action:'earn', device, result, ado?}` | 서버가 금액 계산 → `{ ok, available:true, added, cap, state }` / 원장 없으면 `{ ok, available:false, local:true, shards, cap }` |
| `POST {action:'invest', device, species, amount}` | 남은 조각 안에서만 → `{ ok, gained, awards, state }` (원장 없으면 `local:true`) |

- `available:false` 는 실패가 아니라 **"서버 원장을 쓸 수 없다"**는 뜻이고, 그때 화면·게임은 같은 규칙
  (`beomDex`)으로 **이 브라우저(`wnb_beom_v1`)** 에 기록한다. 500 으로 죽지 않고, 서버 기록인 척하지도
  않는다(화면에 "이 기기에만 저장" 배지).
- `rateLimit('wnb-beom:<device>', 30, 60초)`, `Cache-Control: no-store`.

### DB `supabase/migrations/20261215_wnb_beom_dex.sql`

- `wnb_beom_ledger`(기기 1행: day/today/total/spent/species jsonb) + `wnb_beom_special`((device,species) UNIQUE, 시즌 정원 집계용).
- `wnb_beom(p_device, p_action, p_amount, p_species, p_day, p_cap, p_season)` — 행 `for update` 잠금 한 번으로
  state/earn/invest. 날짜 경계·상한·잔액 검증은 전부 DB 안에서 끝난다.
- 기기 병합은 기존 `wnb_resolve_device()` 를 그대로 따른다(계정 통합 뒤에도 조각이 이어진다).
- anon·authenticated 권한 회수, service_role 만 실행.

---

## 7. 화면 — `/xaea12` 02번 "🐾 범 도감"

- **무박스·1px 선** 규칙. 조각 요약(남은 조각·누적·오늘 n/cap 진행선) → 규칙 → 가속권 → 9종 격자 →
  선택한 종 상세(3단계 도장 + 조각 넣기) → 특별 범 확률표 → 고지.
- 9종: 호랑이 · 표범 · 호표 · 흑표 · 백호 · 시라소니 · 고양이 · **붉은 범** · **청색 호랑이**.
- 도장(SVG `BeomSigil.tsx`): 한지 바탕 + 먹선 + 종별 결(줄·점·귀·뺨 술), 단계별로 눈 크기·눈썹·수염 수·갈기가 달라진다.
  잠긴 특별 범은 **색을 뺀 먹 실루엣**. 정식 이미지가 나오면 `SIGIL_ART[종][단계]` 에 경로만 넣으면 교체된다.
- 10개국어(KR·EN·CN·JP·ES·VN·FR·PT·RU·ID) — 종 이름은 ko/en/zh/ja, 나머지 문구는 10개국어 튜플(`beomI18n.ts`).
- BEOM 고지(원문 그대로)를 잔액 바로 아래에 두고, 도감에는 "조각·도감은 무료 활동 기록 · 현금 교환·출금·token 전환 미보장"을 붙였다.

---

## 8. 게임 훅 — `public/wolnambbong.html`

```
noteThrone(왕좌 기록) → pushProfile() → noteBeom(ev)   ← 조각은 여기서만
```
- `POST /api/wolnambbong/beom` 으로 결과만 보내고, 응답이 `available:true` 면 그 `state` 를
  `wnb_beom_v1` 에 그대로 남겨 도감 화면이 바로 읽는다. `local:true` 면 같은 규칙으로 직접 더한다.
- 연습(PRAC)·패스앤플레이(pass) 판은 아무것도 남기지 않는다. 1.2초 묶음으로 같은 판의 중복 전송을 줄인다.
- 피드백은 `🐾 +2 / 7 / 20` 토스트 한 줄(언어와 무관한 숫자 표기).

---

## 9. 테스트

```
npx tsc --noEmit        통과
npm run build           통과 (/api/wolnambbong/beom 라우트 포함)
npm run check:pass      통과 (앱 6 · 상품 14 · capability 5)
npm run test:pay        29건 통과 (5단계 상품 판매 개시로 잠금 검사를 '합성 inactive 상품'으로 교체)
npm run test:fanroom    19건 통과 (5단계도 판매 중으로 갱신)
npm run test:lang       16건 통과
npm run test:factfilter 19건 통과 (5단계 판매 개시 반영)
npm run test:beom       30건 통과 (신규)
eslint                  신규 오류 0 (기존 2건: xaea12 page.tsx set-state-in-effect — 이번 변경 전부터 있던 것)
```

`test:beom` 30건: 조각 규칙(2) · 상한·KST 경계(4) · 단계(2) · 투자(5) · 특별 범 확률·추첨·정원(4) ·
상품·권한 scope(4) · 배선(6) · 10개국어·고지(3).

---

## 10. 실서버 검수 (2026-12-15 02:52~03:00 KST, 배포 `8a005ca`)

| 확인 | 결과 |
|---|---|
| Vercel Production | `8a005ca` 배포 success (deployment 8543960635) |
| `GET /api/wolnambbong/beom?device=…` (kedheon.com) | 200 · `available:false`(원장 미적용) · `growth{pricePi:1, days:30, sellable:false, blockedReason:"wrong_host"}` |
| `GET /api/wolnambbong/beom` (xaea12.kedheon.com) | 200 · `blockedReason:"payments_not_ready"` · `cap:20` |
| `GET /api/pay/catalog?app=xaea12` (xaea12 호스트) | `wnb_growth` 1 π · `sellable:false` · `payments_not_ready` · `ledger:"not_ready"` |
| 도감 화면 KR | 조각·오늘 4/20 · 규칙 줄 · 가속권(1 π + 준비 중 문구) · 9종 3×3 · 특별 2종 `잠김` · 확률표 10/5/85 · 6/12/82 · 시즌 정원 100/30 |
| 투자 | 호랑이에 3조각 → `3/30`, 고양이에 1조각 → `1/30`, 토스트 "N조각을 OO에 넣었습니다", 조각 0이면 버튼 비활성 |
| 게임 → 도감 연결 | 아도 승 `🐾 +3`(3/20) → 패배 `🐾 +1`(4/20) → `/xaea12` 에서 같은 조각 확인(같은 `wnb_beom_v1`) |
| 왕좌 분리 | 게임의 왕좌·전당·좌석 기록은 그대로(조각과 다른 키·다른 테이블) |
| `PiFirstVisitModal` | `xaea12.kedheon.com` 첫 진입에서 "Pi 로그인하시겠습니까?" 표시 ✓ (본도메인은 이전에 닫은 기록이 있어 재노출 안 됨 — 정상) |
| EN 화면 | "Beom Dex" · "win +2 · ado win +3 · loss +1 · pass 0" · 표 머리글 "Red Beom / Blue Tiger / none" |
| 콘솔 오류·미처리 예외 | 카드 열기·투자·언어 전환 중 0건(`window.onerror`·`unhandledrejection` 캡처) |
| 실패 요청(4xx/5xx) | 0건 (`performance` 리소스 응답 상태 검사) |
| 가로 넘침 | 381px 뷰포트에서 `scrollWidth 381 = clientWidth 381` — 0건 |
| 스크린샷 | `downloads/xaea12-beom-dex-2026-12-15-p1.png` · `-p2.png` (실서버 인쇄 렌더) · `downloads/xaea12-beom-card-tiger/leopard/cat/red-locked-2026-12-15.png` |

검수하지 못한 것: **실제 Pi 결제 end-to-end**. ① `PI_API_KEY_XAEA12` 가 없고 ② 원장(`user_entitlements`)이
아직 적용 전이라 결제 자체가 잠겨 있다(§11). 서버 규칙·상한·확률·권한 scope 는 단위 테스트 30건으로 덮었고,
실제 돈이 오가는 경로는 마이그레이션 + 키 뒤 Pi Browser 실기기에서 1회 확인해야 한다.

---

## 11. 남은 것 (주군 1회 작업)

1. Supabase SQL Editor 에서 `supabase/migrations/20261209_pay_events.sql` → `20261215_pi_utility_entitlements.sql`
   → **`20261215_wnb_beom_dex.sql`** 실행. 그러면 `available:true` 가 되고 조각이 서버에 남으며 특별 범 추첨이 열린다.
2. 확인: `GET /api/wolnambbong/beom?device=<기기ID>` → `available:true`, `state` 에 조각.
3. Vercel 에 `PI_API_KEY_XAEA12` 등록(전용 키). 그러면 `xaea12.kedheon.com` 에서 `blockedReason` 이 사라지고
   가속권 1 π 가 `sellable:true` 가 된다.
4. Pi Browser 실기기에서 가속권 1 π 1회 end-to-end(승인 → 완료 → `transaction_verified` → `user_entitlements` 행
   → 화면 상한 30) 확인. Pi 결제·로그인은 Pi Browser 안에서만 열린다.

다음 단계: 6단계 Civil.
