-- ============================================================================
-- 월남뽕 · 선점 원장(pioneer ledger) · 동률 방어권 정렬 · 등급별 1일 1회 시드
--   XAEA12  ·  2026-11-29 · 대상: kedheon-db (서울) — xaea12.kedheon.com
--   상태: **이미 운영 DB에 적용 완료**(2026-11-29, Supabase SQL Editor).
--         아래 문장이 적용된 그대로다. 다시 돌려도 안전하도록 `drop trigger if exists`를
--         먼저 둔다(트리거는 create or replace 가 없다).
--
--   ① 선점 원장 (불변)
--      · pioneer_seq   : 처음 등록된 순번(1부터). 한 번 정해지면 바뀌지 않는다.
--      · pi_verified_at: π 실인증을 처음 통과한 시각. 이후 어떤 경로로도 덮어쓰지 않는다.
--      · wnb_throne_ledger: 기기×등급마다 '그 등급에 처음 도달한 시각·그때 승수'를
--        한 줄만 남긴다(insert-only, on conflict do nothing). 등급이 내려가도 줄은 남는다.
--        → 메인넷 전환 시 리워드·우선권의 기준이 되는 원장. 게임 머니와 분리돼 있다.
--      · 위 필드는 트리거(wnb_pioneer_touch/wnb_ledger_touch)가 채운다 — 기존 함수
--        (wnb_player_touch·wnb_pi_link·wnb_merge_devices)를 고치지 않아도 모든 경로에 적용된다.
--
--   ② 동률·방어권 정렬 (명예의 전당 순위)
--      · 승수 중심. 같은 승수면 먼저 달성한 선점자가 위.
--      · 도전자가 기존 자리를 밀어내려면 최소 +2승 앞서야 한다 → +1승으로는 못 넘는다.
--        (wnb_ahead_of / wnb_rank / wnb_board 가 같은 규칙을 쓴다)
--
--   ③ 등급별 1일 1회 시드 + MAX 한도 (인플레이션 방지)
--      · 하루 한 번만 지급(wnb_seed_grants 의 (device_id, day) 기본키가 최종 방어).
--        파산 복구도 같은 1일 1회 안에서 이뤄진다(별도 무제한 리필 없음).
--      · 금액 = 그 등급의 시드 = 그 등급의 테이블 MAX 한도.
--        앱 등급은 1(풋내기)~7(신)이고, 높은 등급일수록 크다.
--          7(신) 150,000 · 6(전설) 125,000 · 5(타짜) 100,000 · 4(고수) 85,000
--          3(승부사) 70,000 · 2(꾼) 60,000 · 1(풋내기)·미등급 50,000
--      · 기존 보유금이 더 크면 깎지 않는다 — 지급은 max(보유, 시드)로만 올린다(클라이언트).
--   ④ 모든 접근은 서버(service_role) API 경유. anon·authenticated는 RLS + 권한 회수로 차단.
-- ============================================================================

do $do$ begin execute $sql$
-- ---------------------------------------------------------------- ① 원장
create sequence if not exists public.wnb_pioneer_seq;
alter table public.wnb_players add column if not exists pioneer_seq bigint;
alter table public.wnb_players add column if not exists pi_verified_at timestamptz;
alter table public.wnb_players add column if not exists grade_achieved_at timestamptz;
alter table public.wnb_players add column if not exists grade_achieved_wins int;

with o as (
  select device_id, row_number() over (order by created_at asc, device_id asc) as rn
  from public.wnb_players where pioneer_seq is null
)
update public.wnb_players p set pioneer_seq = o.rn from o where p.device_id = o.device_id;
select setval('public.wnb_pioneer_seq',
  (select coalesce(max(pioneer_seq), 0) + 1 from public.wnb_players), false)
  from public.wnb_players limit 1;
alter table public.wnb_players alter column pioneer_seq set default nextval('public.wnb_pioneer_seq');

update public.wnb_players set grade_achieved_at = coalesce(grade_achieved_at, created_at),
  grade_achieved_wins = coalesce(grade_achieved_wins, wins)
 where best_grade > 0 and grade_achieved_at is null;
update public.wnb_players set pi_verified_at = coalesce(pi_verified_at, updated_at)
 where pi_verified and pi_verified_at is null;

create table if not exists public.wnb_throne_ledger (
  device_id text not null,
  grade int not null,
  achieved_at timestamptz not null default now(),
  wins int not null default 0,
  source text not null default 'manual',
  primary key (device_id, grade)
);
create index if not exists wnb_throne_ledger_grade_idx on public.wnb_throne_ledger (grade, achieved_at asc);

insert into public.wnb_throne_ledger (device_id, grade, achieved_at, wins, source)
select device_id, best_grade, coalesce(grade_achieved_at, created_at), greatest(0, wins), 'backfill'
  from public.wnb_players where best_grade between 1 and 7
on conflict (device_id, grade) do nothing;

/* π 인증 시각·등급 최초 도달 시각은 여기서만 정한다(이후 어떤 UPDATE 도 덮어쓰지 않는다). */
create or replace function public.wnb_pioneer_touch() returns trigger language plpgsql as $fn$
begin
  if new.pi_verified and new.pi_verified_at is null then new.pi_verified_at := now(); end if;
  if tg_op = 'INSERT' then
    if new.best_grade > 0 and new.grade_achieved_at is null then
      new.grade_achieved_at := now(); new.grade_achieved_wins := new.wins;
    end if;
  elsif new.best_grade > coalesce(old.best_grade, 0) and new.grade_achieved_at is null then
    new.grade_achieved_at := now(); new.grade_achieved_wins := new.wins;
  end if;
  return new;
end; $fn$;
drop trigger if exists wnb_players_pioneer on public.wnb_players;
create trigger wnb_players_pioneer before insert or update on public.wnb_players
  for each row execute function public.wnb_pioneer_touch();

create or replace function public.wnb_ledger_touch() returns trigger language plpgsql as $fn$
begin
  if new.best_grade between 1 and 7 then
    insert into public.wnb_throne_ledger (device_id, grade, achieved_at, wins, source)
    values (new.device_id, new.best_grade, coalesce(new.grade_achieved_at, now()), greatest(0, new.wins), 'auto')
    on conflict (device_id, grade) do nothing;
  end if;
  return null;
end; $fn$;
drop trigger if exists wnb_players_ledger on public.wnb_players;
create trigger wnb_players_ledger after insert or update of best_grade on public.wnb_players
  for each row execute function public.wnb_ledger_touch();

-- ---------------------------------------------------------------- ② 방어권 정렬
create or replace function public.wnb_ahead_of(p_wins_a int, p_at_a timestamptz, p_wins_b int, p_at_b timestamptz)
returns boolean language sql immutable as $fn$
  select case
    when coalesce(p_wins_a, 0) >= coalesce(p_wins_b, 0) + 2 then true
    when coalesce(p_wins_a, 0) >= coalesce(p_wins_b, 0)
      then coalesce(p_at_a, 'epoch'::timestamptz) < coalesce(p_at_b, 'epoch'::timestamptz)
    else false
  end;
$fn$;

create or replace function public.wnb_rank(p_device text) returns int
language sql stable security definer set search_path = public as $fn$
  select 1 + coalesce((
    select count(*) from public.wnb_players o
     where o.device_id <> m.device_id
       and public.wnb_ahead_of(o.wins, coalesce(o.grade_achieved_at, o.created_at),
                               m.wins, coalesce(m.grade_achieved_at, m.created_at))
  ), 0)
  from public.wnb_players m where m.device_id = p_device;
$fn$;

-- ---------------------------------------------------------------- ③ 1일 1회 시드
create table if not exists public.wnb_seed_grants (
  device_id text not null,
  day date not null,
  grade int not null default 0,
  amount bigint not null,
  created_at timestamptz not null default now(),
  primary key (device_id, day)
);

create or replace function public.wnb_seed_amount(p_grade int) returns bigint
language sql immutable as $fn$
  select case greatest(0, least(7, coalesce(p_grade, 0)))
    when 7 then 150000 when 6 then 125000 when 5 then 100000 when 4 then 85000
    when 3 then 70000 when 2 then 60000 else 50000 end::bigint;
$fn$;

create or replace function public.wnb_seed_state(p_device text) returns jsonb
language plpgsql stable security definer set search_path = public as $fn$
declare v_dev text; v_grade int := 0; v_day date; v_g public.wnb_seed_grants;
begin
  if p_device is null or char_length(btrim(p_device)) < 8 then
    return jsonb_build_object('ok', false, 'error', 'bad_device');
  end if;
  v_dev := lower(btrim(p_device));
  select best_grade into v_grade from public.wnb_players where device_id = v_dev;
  v_grade := coalesce(v_grade, 0);
  v_day := (now() at time zone 'Asia/Seoul')::date;
  select * into v_g from public.wnb_seed_grants where device_id = v_dev and day = v_day;
  return jsonb_build_object('ok', true, 'grade', v_grade,
    'seed', public.wnb_seed_amount(v_grade), 'max', public.wnb_seed_amount(v_grade),
    'claimedToday', v_g.device_id is not null,
    'amount', coalesce(v_g.amount, public.wnb_seed_amount(v_grade)),
    'at', case when v_g.device_id is not null
      then to_char(v_g.created_at at time zone 'Asia/Seoul', 'HH24:MI') else null end);
end; $fn$;

create or replace function public.wnb_seed_claim(p_device text) returns jsonb
language plpgsql security definer set search_path = public as $fn$
declare v_dev text; v_grade int := 0; v_day date; v_amount bigint;
        v_g public.wnb_seed_grants; v_ins int := 0;
begin
  if p_device is null or char_length(btrim(p_device)) < 8 then
    return jsonb_build_object('ok', false, 'error', 'bad_device');
  end if;
  v_dev := lower(btrim(p_device));
  insert into public.wnb_players (device_id) values (v_dev) on conflict (device_id) do nothing;
  select best_grade into v_grade from public.wnb_players where device_id = v_dev;
  v_grade := coalesce(v_grade, 0);
  v_amount := public.wnb_seed_amount(v_grade);
  v_day := (now() at time zone 'Asia/Seoul')::date;
  insert into public.wnb_seed_grants (device_id, day, grade, amount)
  values (v_dev, v_day, v_grade, v_amount)
  on conflict (device_id, day) do nothing;
  get diagnostics v_ins = row_count;
  select * into v_g from public.wnb_seed_grants where device_id = v_dev and day = v_day;
  return jsonb_build_object('ok', true, 'granted', v_ins > 0, 'grade', v_grade,
    'amount', coalesce(v_g.amount, v_amount), 'max', public.wnb_seed_amount(v_grade),
    'day', to_char(v_day, 'YYYY-MM-DD'),
    'at', case when v_g.device_id is not null
      then to_char(v_g.created_at at time zone 'Asia/Seoul', 'HH24:MI') else null end);
end; $fn$;

-- ---------------------------------------------------------------- ④ 보드
create or replace function public.wnb_board(p_device text default null, p_top int default 10) returns jsonb
language sql security definer set search_path = public as $fn$
 select jsonb_build_object(
  'seats', coalesce((select jsonb_agg(jsonb_build_object('grade', grade, 'taken', taken, 'capacity', capacity) order by grade) from wnb_seat_counter), '[]'::jsonb),
  'top', coalesce((select jsonb_agg(row_to_json(t)::jsonb order by t.rank, t.seq) from (
     select public.wnb_rank(p.device_id) as rank, p.nickname, p.best_grade as grade, p.best_money as money,
            p.wins, p.plays, p.invites, p.pi_username as pi, p.pi_verified as "piVerified",
            p.pioneer_seq as seq
       from wnb_players p
      order by public.wnb_rank(p.device_id) asc, p.pioneer_seq asc nulls last
      limit greatest(1, least(50, coalesce(p_top, 10)))
   ) t), '[]'::jsonb),
  'players', (select count(*) from wnb_players),
  'pioneers', (select count(*) from wnb_players where pi_verified),
  'me', case when p_device is null or char_length(p_device) < 8 then null else (
    select jsonb_build_object('nickname', p.nickname, 'grade', p.best_grade, 'money', p.best_money,
      'wins', p.wins, 'plays', p.plays, 'invites', p.invites, 'pi', p.pi_username, 'piVerified', p.pi_verified,
      'device', p.device_id, 'rank', public.wnb_rank(p.device_id), 'seq', p.pioneer_seq,
      'piVerifiedAt', to_char(p.pi_verified_at at time zone 'Asia/Seoul', 'YYYY-MM-DD'),
      'gradeAchievedAt', to_char(p.grade_achieved_at at time zone 'Asia/Seoul', 'YYYY-MM-DD'),
      'seats', coalesce((select jsonb_object_agg(grade, seat_no) from wnb_seats where device_id = p.device_id), '{}'::jsonb))
    from wnb_players p where p.device_id = coalesce(wnb_resolve_device(p_device), lower(btrim(p_device)))) end
 );
$fn$;

-- ---------------------------------------------------------------- ⑤ 권한
alter table public.wnb_throne_ledger enable row level security;
alter table public.wnb_seed_grants enable row level security;
revoke all on public.wnb_throne_ledger from anon, authenticated;
revoke all on public.wnb_seed_grants from anon, authenticated;
revoke all on sequence public.wnb_pioneer_seq from anon, authenticated;
revoke all on function public.wnb_ahead_of(int, timestamptz, int, timestamptz) from public, anon, authenticated;
revoke all on function public.wnb_rank(text) from public, anon, authenticated;
revoke all on function public.wnb_seed_amount(int) from public, anon, authenticated;
revoke all on function public.wnb_seed_state(text) from public, anon, authenticated;
revoke all on function public.wnb_seed_claim(text) from public, anon, authenticated;
revoke all on function public.wnb_board(text, int) from public, anon, authenticated;
$sql$; end $do$;
