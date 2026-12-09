-- ============================================================================
-- 결제 단일 원장 `pay_events` (+ 앱 레지스트리 표 `apps`)
--   2026-12-09 · 대상: Kedheon · FactFilter · Hangang · Civil · XAEA12 · Vendor
--   설계: docs/PASS_AND_PAYMENT_ARCHITECTURE.md §2.3.2
--
--   실행 방법 (주군 또는 콘솔 권한자):
--     1) Supabase 대시보드 → kedheon-db(서울) → SQL Editor → 이 파일 전체 붙여넣기 → Run
--     2) 또는 psql "$SUPABASE_DB_URL" -f 20261209_pay_events.sql
--   이 파일은 **여러 번** 실행해도 안전하다(if not exists / on conflict).
--   앱은 이 표가 없어도 결제·패스·부스트를 그대로 처리하고, 원장 기록만 건너뛴다
--   (paySettle.ts 의 tableMissing 처리 — 어떤 경우에도 500 으로 죽지 않는다).
--
--   설계 요점
--     · 1결제 = 1행. payment_id UNIQUE 가 최종 방어(멱등).
--     · kind: pass | donation | escrow | boost | qr | p2p
--     · status: created → approved → completed / (escrow) held → refund_pending → refunded
--     · 패스는 pay_orders(“부여의 의미”)와 pay_events(“결제의 사실”) 두 곳에 쓰인다.
--     · 부스트는 hangang_fan_posts hidden 행을 계속 쓰고, 출처를 이 표의 metadata 로 남긴다.
--     · QR 은 metadata.payeeUid 로 수취인 귀속(정산 대기)을 남긴다.
--     · 모든 접근은 서버(service_role)만. anon·authenticated 는 RLS 로 전면 차단.
-- ============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 0. 앱 레지스트리 (코드 app/lib/registry/apps.ts 와 같은 id)
--    · pay_events.app_id 의 FK 대상. Phase 2 에서 pass_app_links 의 CHECK 도 이 표 FK 로 바꾼다.
-- ---------------------------------------------------------------------------
create table if not exists public.apps (
  id          text primary key,
  status      text not null default 'live' check (status in ('live','beta','planned','paused')),
  sort_order  int  not null default 100,
  updated_at  timestamptz not null default now()
);
insert into public.apps (id, status, sort_order) values
  ('kedheon','live',10),
  ('factfilter','live',20),
  ('hangang','live',30),
  ('civil','live',40),
  ('xaea12','beta',50),
  ('vendor','beta',60)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- 1. 결제 원장
-- ---------------------------------------------------------------------------
create table if not exists public.pay_events (
  id           uuid primary key default gen_random_uuid(),
  receipt_no   bigint generated always as identity,       -- 사람이 읽는 영수증 번호
  app_id       text not null references public.apps(id),
  product_id   text not null,
  kind         text not null check (kind in ('pass','donation','escrow','boost','qr','p2p')),
  account_id   uuid references public.pass_accounts(id) on delete set null,
  uid          text not null,                             -- 그 앱의 Pi uid
  username     text,
  payment_id   text unique,                               -- Pi payment identifier (멱등 키)
  quote_id     uuid references public.pass_quotes(id) on delete set null,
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
create index if not exists pay_events_kind_idx    on public.pay_events(kind, created_at desc);

-- ---------------------------------------------------------------------------
-- 2. 접근 통제 — 서버(service_role)만
-- ---------------------------------------------------------------------------
alter table public.pay_events enable row level security;
alter table public.apps      enable row level security;
revoke all on table public.pay_events from anon, authenticated;
revoke all on table public.apps      from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. 운영 참고 (에스크로 환급 D3=A · 수동 지갑 송금)
--    · 사용자가 /pass 에서 [환급 신청] → POST /api/pay/escrow/refund 가 status='refund_pending' 으로 바꾼다.
--    · 운영자가 지갑에서 실제 송금한 뒤 아래처럼 'refunded'(지급 완료)로 기록하고,
--      같은 금액의 direction='a2u' 행을 하나 더 남겨 원장에 환급 사실을 남긴다.
--
--      update public.pay_events
--         set status = 'refunded',
--             metadata = metadata || jsonb_build_object('refundedAt', now())
--       where payment_id = '<Pi paymentId>' and status = 'refund_pending';
--
--      insert into public.pay_events (app_id, product_id, kind, uid, amount_pi, direction, status, metadata)
--      values ('factfilter','fact_report_escrow_2pi','escrow','<uid>', 2, 'a2u', 'refunded',
--              jsonb_build_object('refundFor','<Pi paymentId>'));
-- ---------------------------------------------------------------------------
