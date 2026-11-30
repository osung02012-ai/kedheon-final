-- ============================================================================
-- Hangang · 예약·대행요청·맛집 원장·K-컬처 팬심방 — 2026-12-01
--   대상: kedheon-db (서울) — hangang.kedheon.com
--   실행: Supabase SQL Editor / Vercel Storage `kedheon-db` → Query.
--         이 콘솔은 한 문장씩 실행한다 — 아래 문장을 세미콜론(;) 단위로 하나씩.
--         다시 돌려도 안전하다(IF NOT EXISTS).
--
--   요점
--     · 화면에서만 살던 세 곳(예약·대행요청·맛집 등록)을 실제 DB로 옮긴다.
--       ① hangang_bookings  예약 접수   접수번호 `HGB-YYMMDD-0001`(KST 기준 일자)
--       ② hangang_requests  대행 요청   접수번호 `HGR-YYMMDD-0001`
--       ③ hangang_food_spots 관광객 맛집 공유 원장(모든 방문자에게 같은 목록)
--       ④ hangang_fan_posts  💜 K-컬처 팬심방 응원 글 + 공감 수(likes)
--     · 접수번호·검증·쿨타임·하루 상한은 PL/pgSQL 함수가 아니라 서버 API 라우트가 처리한다
--       (FactFilter 2026-11-30 방식과 동일). 함수 없음 → 함수 권한 회수도 필요 없다.
--     · 서버(service_role) 경유만 허용: RLS 활성화 + anon/authenticated 권한 0.
--     · 개인정보 최소 수집: 접수자 π uid·π 닉네임(내부 대조용), 화면에 쓴 내용.
--       비밀번호·카드 등 결제 정보는 받지 않는다. 환금성 없음.
-- ============================================================================

create table if not exists public.hangang_bookings (
  id bigserial primary key,
  ticket text unique,
  uid text not null,
  pi_username text,
  zone text not null,
  picks jsonb not null default '{}'::jsonb,
  total_pi numeric(10, 2) not null default 0,
  lang text not null default 'kr',
  status text not null default 'reserved',
  created_at timestamptz not null default now()
);

create index if not exists hangang_bookings_uid_idx on public.hangang_bookings (uid, created_at desc);

create index if not exists hangang_bookings_created_idx on public.hangang_bookings (created_at desc);

create index if not exists hangang_bookings_ticket_idx on public.hangang_bookings (ticket);

create table if not exists public.hangang_requests (
  id bigserial primary key,
  ticket text unique,
  uid text not null,
  pi_username text,
  goods text not null,
  zone text not null,
  note text not null,
  status text not null default 'open',
  created_at timestamptz not null default now()
);

create index if not exists hangang_requests_uid_idx on public.hangang_requests (uid, created_at desc);

create index if not exists hangang_requests_status_idx on public.hangang_requests (status, created_at desc);

create index if not exists hangang_requests_ticket_idx on public.hangang_requests (ticket);

create table if not exists public.hangang_food_spots (
  id bigserial primary key,
  uid text not null,
  pi_username text,
  area text not null,
  name text not null,
  place text,
  menu text,
  rating smallint not null default 5 check (rating between 1 and 5),
  note text not null,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists hangang_food_spots_area_idx on public.hangang_food_spots (area, created_at desc);

create index if not exists hangang_food_spots_uid_idx on public.hangang_food_spots (uid, created_at desc);

create index if not exists hangang_food_spots_created_idx on public.hangang_food_spots (created_at desc);

create table if not exists public.hangang_fan_posts (
  id bigserial primary key,
  uid text not null,
  pi_username text,
  zone text not null default 'ALL',
  topic text not null default 'concert',
  body text not null,
  likes integer not null default 0,
  liked_uids jsonb not null default '[]'::jsonb,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists hangang_fan_posts_zone_idx on public.hangang_fan_posts (zone, created_at desc);

create index if not exists hangang_fan_posts_created_idx on public.hangang_fan_posts (created_at desc);

alter table public.hangang_bookings enable row level security;

alter table public.hangang_requests enable row level security;

alter table public.hangang_food_spots enable row level security;

alter table public.hangang_fan_posts enable row level security;

revoke all on public.hangang_bookings from anon, authenticated;

revoke all on public.hangang_requests from anon, authenticated;

revoke all on public.hangang_food_spots from anon, authenticated;

revoke all on public.hangang_fan_posts from anon, authenticated;

revoke all on sequence public.hangang_bookings_id_seq from anon, authenticated;

revoke all on sequence public.hangang_requests_id_seq from anon, authenticated;

revoke all on sequence public.hangang_food_spots_id_seq from anon, authenticated;

revoke all on sequence public.hangang_fan_posts_id_seq from anon, authenticated;
