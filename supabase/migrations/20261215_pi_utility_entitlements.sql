-- ============================================================================
-- 1단계 · Pi 공통 결제 검증 모듈 — 권한 원장 `user_entitlements` (+ pay_events kind 확장)
--   2026-12-15 · 대상: Kedheon · FactFilter · Hangang · XAEA12(월남뽕) · Civil
--   설계: docs/PASS_AND_PAYMENT_ARCHITECTURE.md §2.3 · app/lib/payments/*
--
--   실행 방법 (주군 또는 콘솔 권한자):
--     1) Supabase 대시보드 → kedheon-db(서울) → SQL Editor → 이 파일 전체 붙여넣기 → Run
--     2) 또는 psql "$SUPABASE_DB_URL" -f 20261215_pi_utility_entitlements.sql
--   **이 파일은 여러 번 실행해도 안전하다**(if not exists / create or replace).
--   ★ 순서: `20261209_pay_events.sql` 을 **먼저** 실행하고 이 파일을 실행한다.
--     (이 파일을 먼저 실행했다면, 20261209 실행 뒤에 이 파일을 한 번 더 실행하면 된다 — 재실행은 무해)
--     이유: pay_events 표가 없을 때는 kind 확장을 건너뛰므로, 나중에 만들어진 표의 옛 제약이 남을 수 있다.
--
--   왜 필요한가
--     · 마패 등급·팬방 권한·리포트 열람처럼 "결제로 열린 범위"는 패스 만료일과 다른 축이다.
--       이를 결제 원장(pay_events, 사실)과 분리해 **권한 원장 1행 = 1권한**으로 남긴다.
--     · 지급은 서버(complete + transaction_verified)만 한다. 같은 payment_id 는 다시 지급되지 않는다.
--     · 결제가 완료됐는데 권한을 못 주는 상태를 막기 위해, 앱은 complete 호출 **전에**
--       이 표가 준비됐는지 확인한다(app/api/pi/complete — ledger_not_ready → 503, 돈은 움직이지 않음).
--
--   접근 통제
--     · 모든 접근은 서버(service_role)만. anon·authenticated 는 RLS·권한 회수로 전면 차단.
--     · 지급 함수(entitlement_grant)는 security definer + service_role 전용 execute.
-- ============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 0. 앱 레지스트리 (20261209 와 같은 내용 — 없으면 만든다)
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
-- 1. pay_events.kind 확장 — 'entitlement' (권한 상품)
--    · 제약 이름을 고정하지 않고, kind 를 언급하는 check 제약을 모두 걷어낸 뒤 하나만 다시 건다
--      (20261209 의 인라인 check 이름과 어긋나도 옛 제약이 남지 않는다).
--    · 표가 없으면(20261209 미적용) 조용히 건너뛴다 — 그때는 20261209 실행 뒤 이 파일을 다시 실행한다.
-- ---------------------------------------------------------------------------
do $do$
declare
  r record;
begin
  if exists (
    select 1 from information_schema.tables
     where table_schema = 'public' and table_name = 'pay_events'
  ) then
    for r in
      select conname
        from pg_constraint
       where conrelid = 'public.pay_events'::regclass
         and contype = 'c'
         and pg_get_constraintdef(oid) ilike '%kind%'
    loop
      execute format('alter table public.pay_events drop constraint %I', r.conname);
    end loop;

    alter table public.pay_events add constraint pay_events_kind_check check (kind in
      ('pass','donation','escrow','boost','qr','p2p','entitlement'));
  end if;
end $do$;

-- ---------------------------------------------------------------------------
-- 2. 권한 원장
--    · (app_id, uid, entitlement_key, scope) 가 한 사람의 한 권한이다 → upsert 대상.
--    · scope 가 '' 이면 범위 없는(전역) 권한. 방·리포트 권한은 scope 에 id 를 넣는다.
--    · level 은 마패처럼 단계가 있는 권한만 쓴다(내려가지 않는다 — greatest).
--    · expires_at null = 영구(서비스 유지 중). 유효기간이 있으면 만료 시각을 남긴다.
--    · payment_id 는 지급의 출처(멱등 키). 같은 결제로 두 번 지급되지 않는다.
-- ---------------------------------------------------------------------------
create table if not exists public.user_entitlements (
  id              uuid primary key default gen_random_uuid(),
  app_id          text not null references public.apps(id),
  uid             text not null,
  username        text,
  entitlement_key text not null,
  scope           text not null default '',
  level           int  not null default 1 check (level >= 1),
  mode            text not null default 'boolean' check (mode in ('level','boolean')),
  status          text not null default 'active' check (status in ('active','revoked','expired')),
  source          text not null default 'pi_payment' check (source in ('pi_payment','beom','manual')),
  payment_id      text,
  amount_pi       numeric(18,7),
  metadata        jsonb not null default '{}'::jsonb,
  granted_at      timestamptz not null default now(),
  expires_at      timestamptz,
  revoked_at      timestamptz
);

create unique index if not exists user_entitlements_identity_idx
  on public.user_entitlements (app_id, uid, entitlement_key, scope);

create unique index if not exists user_entitlements_payment_idx
  on public.user_entitlements (payment_id, entitlement_key, scope)
  where payment_id is not null;

create index if not exists user_entitlements_uid_idx
  on public.user_entitlements (uid, entitlement_key, granted_at desc);

create index if not exists user_entitlements_key_idx
  on public.user_entitlements (entitlement_key, expires_at);

-- ---------------------------------------------------------------------------
-- 3. 접근 통제 — 서버(service_role)만
-- ---------------------------------------------------------------------------
alter table public.user_entitlements enable row level security;
revoke all on table public.user_entitlements from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. 지급 함수 — 멱등 · 단계는 내려가지 않음 · 만료일은 늘어나는 쪽
--    같은 payment_id 로 이미 지급된 행이 있으면 그 행을 그대로 돌려준다(재시도·중복 완료 방어).
-- ---------------------------------------------------------------------------
create or replace function public.entitlement_grant(
  p_app_id     text,
  p_uid        text,
  p_key        text,
  p_scope      text    default '',
  p_level      int     default 1,
  p_mode       text    default 'boolean',
  p_source     text    default 'pi_payment',
  p_payment_id text    default null,
  p_amount_pi  numeric default null,
  p_days       int     default null,
  p_username   text    default null,
  p_metadata   jsonb   default '{}'::jsonb
) returns public.user_entitlements
language plpgsql
security definer
set search_path = public
as $$
declare
  v_scope text := coalesce(p_scope, '');
  v_row   public.user_entitlements;
begin
  if p_app_id is null or p_app_id = '' then
    raise exception 'app_id is required';
  end if;
  if p_uid is null or p_uid = '' then
    raise exception 'uid is required';
  end if;
  if p_key is null or p_key = '' then
    raise exception 'entitlement_key is required';
  end if;

  -- 같은 결제 → 이미 준 권한을 그대로 돌려준다(재호출 멱등)
  if p_payment_id is not null and p_payment_id <> '' then
    select * into v_row
      from public.user_entitlements
     where payment_id = p_payment_id
       and entitlement_key = p_key
       and scope = v_scope
     limit 1;
    if found then
      return v_row;
    end if;
  end if;

  insert into public.user_entitlements (
    app_id, uid, username, entitlement_key, scope, level, mode, source,
    payment_id, amount_pi, metadata, expires_at
  ) values (
    p_app_id, p_uid, p_username, p_key, v_scope, greatest(coalesce(p_level, 1), 1),
    coalesce(p_mode, 'boolean'), coalesce(p_source, 'pi_payment'),
    nullif(p_payment_id, ''), p_amount_pi, coalesce(p_metadata, '{}'::jsonb),
    case when p_days is null then null else now() + (p_days || ' days')::interval end
  )
  on conflict (app_id, uid, entitlement_key, scope) do update
     set level      = greatest(user_entitlements.level, excluded.level),
         mode       = excluded.mode,
         status     = 'active',
         revoked_at = null,
         username   = coalesce(excluded.username, user_entitlements.username),
         source     = excluded.source,
         payment_id = coalesce(excluded.payment_id, user_entitlements.payment_id),
         amount_pi  = coalesce(excluded.amount_pi, user_entitlements.amount_pi),
         metadata   = user_entitlements.metadata || excluded.metadata,
         -- 영구(null) 가 섞이면 영구가 이긴다(GREATEST 는 NULL 을 무시하고, 모두 NULL 이면 NULL)
         expires_at = greatest(
                        user_entitlements.expires_at,
                        excluded.expires_at
                      )
  returning * into v_row;

  return v_row;
end $$;

revoke all on function public.entitlement_grant(text, text, text, text, int, text, text, text, numeric, int, text, jsonb) from public, anon, authenticated;
grant execute on function public.entitlement_grant(text, text, text, text, int, text, text, text, numeric, int, text, jsonb) to service_role;

-- ---------------------------------------------------------------------------
-- 5. 운영 참고
--    · 권한 회수(어뷰징): update public.user_entitlements
--        set status='revoked', revoked_at=now()
--        where uid='<uid>' and entitlement_key='kedheon.mapae';
--    · 만료 정리: 만료된 행은 status 를 건드리지 않아도 조회에서 active=false 로 판정된다
--      (app/lib/payments/entitlements.ts isEntitlementActive).
--    · 결제는 완료됐는데 권한이 비어 있는 행을 찾는 점검:
--        select e.payment_id, e.product_id, e.uid
--          from public.pay_events e
--          left join public.user_entitlements u on u.payment_id = e.payment_id
--         where e.kind = 'entitlement' and e.status = 'completed' and u.id is null;
--      → 나온 결제는 같은 payment_id 로 완료를 다시 호출하면 멱등 지급된다.
-- ============================================================================
