# 🏷️ '준비 중' 표시와 월남뽕 · XAEA12 분리 (2026-12-15)

주군 지시 두 가지를 코드 규칙으로 고정한 기록이다.

1. **"앱 심사 안 들어갈 것들은 준비 중이라고 표시라도 해둬야 되는 거 아닌가?"**
2. **"울렁폭이랑 X12랑 붙이지 좀 마."** (월남뽕과 XAEA12 를 이름·설명에서 붙이지 말 것)

## 1. 심사 본체 / 미제출 앱

| 구분 | 앱 | 표시 |
|---|---|---|
| 본체 (Pi Next 해커톤 제출) | Kedheon · FactFilter · Hangang | 배지 없음 |
| 연계 확장 앱 (심사 미제출) | Civil · Vendor · XAEA12 | `준비 중` (Coming soon) |
| K-놀이 (심사 미제출) | 월남뽕 (kedheon.com/wolnambbong.html) | `준비 중` |

- 배지 컴포넌트: `app/components/SoonBadge.tsx` (10개국어, 1px 옅은 회색 테두리 + 회색 글자, 색 박스 없음).
  글자 크기는 `t-tag`(= `calc(11px * var(--pi-scale))`) 라 Pi Browser 글자 배율에서도 함께 커진다.
- 붙는 자리
  - `HomeApp.tsx` 03 연계 앱 허브 목록 — Civil · XAEA12 · Vendor 행 이름 옆
    (`HUB_SOON_URLS` 상수 하나로 관리하므로 10개국어 목록에 자동 적용된다)
  - `HomeApp.tsx` 06 K-놀이 체험 · 월남뽕 머리글
  - `app/civil/page.tsx` · `app/vendor/page.tsx` · `app/xaea12/page.tsx` 상단 앱 이름 옆
- 같은 문장을 쓰는 곳(문구가 갈라지면 '본체가 몇 개인가'가 흔들린다): `components/HackathonNote.tsx`
  (= Kedheon 홈·FactFilter·Hangang 푸터), `HomeApp.tsx` 의 `hubNote`(10개국어), `BeomGuideBot.tsx`
  의 '6대 앱'·'Civil 은 해커톤 3대 앱인가요?' 답변.
  문장: *"제출 본체는 Kedheon · FactFilter · Hangang 3개 앱이고, Civil · Vendor · XAEA12 는 심사에
  제출하지 않은 연계 확장 앱이며, 월남뽕 K-놀이도 제출 대상이 아니다 → 모두 '준비 중'으로 표시."*

## 2. 월남뽕 / XAEA12 분리

- 두 이름을 한 항목으로 묶던 표기를 전부 없앴다(예: `월남뽕(XAEA12)`, `XAEA12(게임 포인트·선물하기)와 월남뽕 화투`).
- `public/wolnambbong.html` (게임 화면 = 월남뽕의 자기 자리)
  - 상단 뒤로가기 링크 이름 `XAEA12` → **`허브` / `HUB`** (좁은 화면은 화살표만, 본진 임베드 `?embed=1` 은 `✕ KEDHEON` 그대로).
  - 메타 설명의 `A 30-second Korean traditional card game by XAEA12.` → `... with 48 numbered hwatu cards.`
- `/about` 의 '04 월남뽕' 링크: `https://xaea12.kedheon.com`(선물 허브) → `https://kedheon.com/wolnambbong.html`(게임).
- `layout.tsx` 메타 설명: 월남뽕은 `Kedheon의 K-놀이 체험`으로 따로 적는다.
- **URL `/xaea12` · 라우팅 · 레지스트리(`lib/registry/apps.ts`)의 id/키는 그대로 둔다** (결제·Pi 키·호환성).
  화면에 보이는 이름·설명만 분리했다.

## 3. 상태

- 허브 목록의 앱 수는 **6대** 그대로다(월남뽕은 허브의 앱이 아니라 Kedheon 의 K-놀이 섹션 06).
  그래서 '6대 앱' 문구·`HUB_ORDER` 는 건드리지 않았다.
- 배지 텍스트는 컴포넌트 한 곳(`SOON_LABEL`)에서만 관리한다. 앱마다 언어 코드가 달라(KR/KO · CN/zh · JP/ja)
  두 글자로 정규화해 읽는다.
