-- ============================================================================
-- 월남뽕 · 선점 원장(pioneer ledger) · 동률 방어권 정렬 · 등급별 1일 1회 시드
--   XAEA12  ·  2026-11-29 · 대상: kedheon-db (서울) — xaea12.kedheon.com
--
--   실행: Supabase SQL Editor (또는 Vercel → Storage → kedheon-db → Query)에
--         아래 `do $do$ begin execute $sql$ ... $sql$; end $do$;` 한 덩어리를 그대로.
--         편집기가 "한 번에 한 문장"만 받기 때문에 DO 블록으로 묶었다. 다시 돌려도 안전하다.
--
--   ① 선점 원장 (불변)
--      · pioneer_seq  : 처음 등록된 순번(1부터). 한 번 정해지면 바뀌지 않는다.
--      · pi_verified_at: π 실인증을 처음 통과한 시각. 이후 어떤 경로로도 덮어쓰지 않는다.
--      · wnb_throne_ledger: 기기×등급마다 '그 등급에 처음 도달한 시각·그때 승수'를
--        한 줄만 남긴다(insert-only, on conflict do nothing). 등급이 내려가도 줄은 남는다.
--        → 메인넷 전환 시 리워드·우선권의 기준이 되는 원장. 게임 머니와 분리돼 있다.
--
--   ② 동률·방어권 정렬 (명예의 전당 순위)
--      · 승수 중심. 같은 승수면 먼저 달성한 선점자가 위.
--      · 도전자가 기존 자리를 밀어내려면 최소 +2승 앞서야 한다 → +1승으로는 못 넘는다.
--        (wnb_ahead_of / wnb_rank 가 API·보드 정렬에서 같은 규칙을 쓴다)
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

-- 기존 선수: 가입 시각 순으로 선점 순번을 매긴다(이미 있으면 건드리지 않는다).
with o as (
  select device_id, row_number() over (order by created_at asc, device_id asc) as rn
  from public.wnb_players where pioneer_seq is null
)
update public.wnb_players p set pioneer_seq = o.rn from o where p.device_id = o.device_id;
select setval('public.wnb_pioneer_seq',
  greatest(1, (select coalesce(max(pioneer_seq), 0) from public.wnb_players)), true)
  from public.wnb_players limit 1;
alter table public.wnb_players alter column pioneer_seq set default nextval('public.wnb_pioneer_seq');

update public.wnb_players
   set grade_achieved_at = coalesce(grade_achieved_at, created_at),
       grade_achieved_wins = coalesce(grade_achieved_wins, wins)
 where best_grade > 0 and (grade_achieved_at is null or grade_achieved_wins is null);
update public.wnb_players set pi_verified_at = coalesce(pi_verified_at, updated_at) where pi_verified and pi_verified_at is null;

create table if not exists public.wnb_throne_ledger (
  device_id text not null,
  grade int not null check (grade between 1 and 7),
  achieved_at timestamptz not null default now(),
  wins int not null default 0,
  source text not null default 'touch',
  primary key (device_id, grade)
);
create index if not exists wnb_throne_ledger_grade_idx on public.wnb_throne_ledger (grade, achieved_at asc);

-- 기존 선수 백필(그 등급에 처음 도달한 시각은 알 수 없어 가입 시각으로 보수적으로 남긴다)
insert into public.wnb_throne_ledger (device_id, grade, achieved_at, wins, source)
select device_id, best_grade, coalesce(grade_achieved_at, created_at), greatest(0, wins), 'backfill'
  from public.wnb_players where best_grade between 1 and 7
on conflict (device_id, grade) do nothing;

-- ---------------------------------------------------------------- ② 방어권 정렬
/* a 가 b 보다 앞서는가.
     · 2승 이상 앞서면 무조건 앞선다(선점자도 밀어낼 수 있다 — 최소 +2승 룰).
     · 같거나 1승 차이면 먼저 도달한 쪽이 앞선다(동률 선점자 우선 · 도전 방어권). */
create or replace function public.wnb_ahead_of(p_wins_a int, p_at_a timestamptz, p_wins_b int, p_at_b timestamptz)
returns boolean language sql immutable as $fn$
  select case
    when coalesce(p_wins_a, 0) >= coalesce(p_wins_b, 0) + 2 then true
    when coalesce(p_wins_a, 0) >= coalesce(p_wins_b, 0)
      then coalesce(p_at_a, 'epoch'::timestamptz) < coalesce(p_at_b, 'epoch'::timestamptz)
    else false
  end;
$fn$;

/* 내 순위 = 나보다 '확실히 앞서는' 선수 수 + 1 */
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
  if p_device is null or char_length(btrim(p_device)) < 8 or char_length(btrim(p_device)) > 64 then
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
    'claimedGrade', coalesce(v_g.grade, v_grade),
    'at', case when v_g.device_id is not null then to_char(v_g.created_at at time zone 'Asia/Seoul', 'HH24:MI') else null end);
end; $fn$;

create or replace function public.wnb_seed_claim(p_device text) returns jsonb
language plpgsql security definer set search_path = public as $fn$
declare v_dev text; v_grade int := 0; v_day date; v_amount bigint; v_g public.wnb_seed_grants; v_ins int := 0;
begin
  if p_device is null or char_length(btrim(p_device)) < 8 or char_length(btrim(p_device)) > 64 then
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
    'at', case when v_g.device_id is not null then to_char(v_g.created_at at time zone 'Asia/Seoul', 'HH24:MI') else null end);
end; $fn$;

-- ---------------------------------------------------------------- ④ 등급 도달 기록
create or replace function public.wnb_player_touch(p_device text, p_nickname text, p_grade int, p_money bigint, p_wins int, p_plays int) returns jsonb language plpgsql security definer set search_path = public as $fn$
declare v_row wnb_players; v_nick text; v_dev text; v_prev int;
begin
 if p_device is null or char_length(p_device) < 8 or char_length(p_device) > 64 then return jsonb_build_object('ok', false, 'error', 'bad_device'); end if;
 v_dev := coalesce(wnb_resolve_device(p_device), lower(btrim(p_device)));
 v_nick := left(coalesce(nullif(btrim(coalesce(p_nickname, '')), ''), 'Player'), 16);
 select best_grade into v_prev from wnb_players where device_id = v_dev;
 insert into wnb_players (device_id, nickname, best_grade, best_money, wins, plays) values (v_dev, v_nick, greatest(0, least(7, coalesce(p_grade, 0))), greatest(0, coalesce(p_money, 0)), greatest(0, coalesce(p_wins, 0)), greatest(0, coalesce(p_plays, 0)))
 on conflict (device_id) do update set nickname = case when excluded.nickname = 'Player' and wnb_players.nickname <> 'Player' then wnb_players.nickname else excluded.nickname end, best_grade = greatest(wnb_players.best_grade, excluded.best_grade), best_money = greatest(wnb_players.best_money, excluded.best_money), wins = greatest(wnb_players.wins, excluded.wins), plays = greatest(wnb_players.plays, excluded.plays), updated_at = now()
 returning * into v_row;
 /* 등급이 처음 올라간 순간만 시각을 남긴다 — 이후에는 어떤 호출도 이 시각을 바꾸지 않는다. */
 if v_row.best_grade > coalesce(v_prev, 0) and v_row.best_grade between 1 and 7 then
  update wnb_players set grade_achieved_at = now(), grade_achieved_wins = v_row.wins where device_id = v_dev;
  insert into wnb_throne_ledger (device_id, grade, achieved_at, wins, source)
  values (v_dev, v_row.best_grade, now(), v_row.wins, 'touch') on conflict (device_id, grade) do nothing;
  select * into v_row from wnb_players where device_id = v_dev;
 end if;
 update wnb_seats set nickname = v_row.nickname where device_id = v_dev;
 return jsonb_build_object('ok', true, 'nickname', v_row.nickname, 'grade', v_row.best_grade, 'money', v_row.best_money, 'wins', v_row.wins, 'invites', v_row.invites, 'pi', v_row.pi_username, 'piVerified', v_row.pi_verified, 'pioneerSeq', v_row.pioneer_seq, 'gradeAchievedAt', to_char(v_row.grade_achieved_at at time zone 'Asia/Seoul', 'YYYY-MM-DD'));
end; $fn$;

-- π 실인증 시각은 처음 한 번만 남긴다.
create or replace function public.wnb_pi_link(p_device text, p_username text, p_verified boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $fn$
declare v_dev text; v_user text; v_other text; v_declared text; v_verified boolean := coalesce(p_verified, false); v_keep text; v_drop text; v_merged jsonb; v_row wnb_players;
begin
 if p_device is null or char_length(p_device) < 8 then return jsonb_build_object('ok', false, 'error', 'bad_device'); end if;
 v_dev := coalesce(wnb_resolve_device(p_device), lower(btrim(p_device)));
 v_user := left(btrim(coalesce(p_username, '')), 32);
 if v_user = '' then return jsonb_build_object('ok', false, 'error', 'bad_username'); end if;

 select device_id into v_other from wnb_players
  where lower(btrim(coalesce(pi_username, ''))) = lower(v_user) and pi_verified and device_id <> v_dev
  order by wins desc, created_at asc limit 1;

 if v_other is not null and not v_verified then
  return jsonb_build_object('ok', false, 'error', 'verified_elsewhere', 'pi', v_user);
 end if;

 if v_verified then
  insert into wnb_players (device_id) values (v_dev) on conflict (device_id) do nothing;
  if v_other is null then
   select device_id into v_declared from wnb_players
    where lower(btrim(coalesce(pi_username, ''))) = lower(v_user) and not pi_verified and device_id <> v_dev
    order by wins desc, created_at asc limit 1;
   if v_declared is not null then
    if exists (select 1 from wnb_players d1, wnb_players d2 where d1.device_id = v_declared and d2.device_id = v_dev
      and (d1.wins, d1.best_grade) >= (d2.wins, d2.best_grade)) then
     v_other := v_declared;
    else
     update wnb_players set pi_username = null, pi_verified = false, pi_verified_at = null, updated_at = now() where device_id = v_declared;
     update wnb_seats set pi_username = null where device_id = v_declared;
    end if;
   end if;
  end if;
  select device_id into v_keep from wnb_players
   where device_id in (v_dev, v_other)
   order by wins desc, best_grade desc, created_at asc limit 1;
  if v_keep is null then v_keep := v_dev; end if;
  v_drop := case when v_keep = v_dev then v_other else v_dev end;
  if v_drop is not null and v_drop <> v_keep then
   v_merged := wnb_merge_devices(v_keep, v_drop);
  end if;
  update wnb_players set pi_username = v_user, pi_verified = true, pi_verified_at = coalesce(pi_verified_at, now()), updated_at = now()
   where device_id = v_keep returning * into v_row;
  update wnb_seats set pi_username = v_user, nickname = v_row.nickname where device_id = v_keep;
  return jsonb_build_object('ok', true, 'pi', v_user, 'piVerified', true, 'merged', coalesce(v_merged->>'merged', 'false') = 'true', 'device', v_keep,
    'nickname', v_row.nickname, 'grade', v_row.best_grade, 'money', v_row.best_money, 'wins', v_row.wins, 'plays', v_row.plays, 'invites', v_row.invites);
 end if;

 insert into wnb_players (device_id, pi_username, pi_verified) values (v_dev, v_user, false)
 on conflict (device_id) do update set pi_username = excluded.pi_username, updated_at = now()
 returning * into v_row;
 update wnb_seats set pi_username = v_user where device_id = v_dev;
 return jsonb_build_object('ok', true, 'pi', v_user, 'piVerified', v_row.pi_verified, 'merged', false, 'device', v_dev,
   'nickname', v_row.nickname, 'grade', v_row.best_grade, 'money', v_row.best_money, 'wins', v_row.wins, 'plays', v_row.plays, 'invites', v_row.invites);
end; $fn$;

-- 기기 병합 — 원장(선점 순번·인증 시각·등급 도달 기록)도 함께 합친다.
create or replace function public.wnb_merge_devices(p_keep text, p_drop text) returns jsonb language plpgsql security definer set search_path = public as $fn$
declare k wnb_players; d wnb_players; v_nick text; v_grade int; v_money bigint; v_wins int; v_plays int; v_invites int; v_seq bigint;
begin
 if p_keep is null or p_drop is null or p_keep = p_drop then return jsonb_build_object('ok', false, 'error', 'bad_pair'); end if;
 insert into wnb_players (device_id) values (p_keep) on conflict (device_id) do nothing;
 insert into wnb_players (device_id) values (p_drop) on conflict (device_id) do nothing;
 select * into k from wnb_players where device_id = p_keep;
 select * into d from wnb_players where device_id = p_drop;
 if k.device_id is null or d.device_id is null then return jsonb_build_object('ok', false, 'error', 'missing_player'); end if;

 v_nick := case when k.nickname is null or btrim(k.nickname) = '' or k.nickname = 'Player' then coalesce(nullif(btrim(d.nickname), ''), k.nickname) else k.nickname end;
 v_grade := greatest(coalesce(k.best_grade, 0), coalesce(d.best_grade, 0));
 v_money := greatest(coalesce(k.best_money, 0), coalesce(d.best_money, 0));
 v_wins := coalesce(k.wins, 0) + coalesce(d.wins, 0);
 v_plays := coalesce(k.plays, 0) + coalesce(d.plays, 0);
 v_invites := coalesce(k.invites, 0) + coalesce(d.invites, 0);
 v_seq := least(k.pioneer_seq, d.pioneer_seq);

 update wnb_seat_counter c set taken = greatest(0, c.taken - x.n) from (select s.grade, count(*) as n from wnb_seats s where s.device_id = p_drop and exists (select 1 from wnb_seats q where q.device_id = p_keep and q.grade = s.grade) group by s.grade) x where c.grade = x.grade;
 delete from wnb_seats s where s.device_id = p_drop and exists (select 1 from wnb_seats q where q.device_id = p_keep and q.grade = s.grade);
 update wnb_seats set device_id = p_keep, nickname = v_nick where device_id = p_drop;

 delete from wnb_invites i where i.invited_device = p_drop and exists (select 1 from wnb_invites q where q.invited_device = p_keep);
 update wnb_invites set invited_device = p_keep where invited_device = p_drop;
 update wnb_invites set inviter_device = p_keep where inviter_device = p_drop;
 update wnb_aliases set target_device = p_keep where target_device = p_drop;

 /* 원장: 같은 등급이 양쪽에 있으면 '먼저 도달한' 시각을 남기고, 승수는 큰 쪽을 쓴다. */
 insert into wnb_throne_ledger (device_id, grade, achieved_at, wins, source)
 select p_keep, grade, min(achieved_at), max(wins), 'merge' from (
   select grade, achieved_at, wins from wnb_throne_ledger where device_id in (p_keep, p_drop)
 ) t group by grade
 on conflict (device_id, grade) do update
   set achieved_at = least(wnb_throne_ledger.achieved_at, excluded.achieved_at),
       wins = greatest(wnb_throne_ledger.wins, excluded.wins);
 delete from wnb_throne_ledger where device_id = p_drop;

 update wnb_players set nickname = v_nick, best_grade = v_grade, best_money = v_money, wins = v_wins, plays = v_plays, invites = v_invites,
   pi_username = coalesce(nullif(btrim(coalesce(d.pi_username, '')), ''), k.pi_username),
   pi_verified = coalesce(k.pi_verified, false) or coalesce(d.pi_verified, false),
   pi_verified_at = least(k.pi_verified_at, d.pi_verified_at),
   pioneer_seq = v_seq,
   grade_achieved_at = least(k.grade_achieved_at, d.grade_achieved_at),
   grade_achieved_wins = greatest(coalesce(k.grade_achieved_wins, 0), coalesce(d.grade_achieved_wins, 0)),
   created_at = least(k.created_at, d.created_at), updated_at = now()
  where device_id = p_keep
  returning * into k;

 delete from wnb_players where device_id = p_drop;
 insert into wnb_aliases (device_id, target_device, reason) values (p_drop, p_keep, 'pi_merge') on conflict (device_id) do update set target_device = excluded.target_device, reason = excluded.reason;

 return jsonb_build_object('ok', true, 'merged', true, 'keep', p_keep, 'drop', p_drop, 'nickname', k.nickname, 'grade', k.best_grade, 'money', k.best_money, 'wins', k.wins, 'plays', k.plays, 'invites', k.invites, 'pi', k.pi_username, 'piVerified', k.pi_verified, 'pioneerSeq', k.pioneer_seq);
end; $fn$;

-- 보드 — 승수 중심 + 동률 선점자 우선 + +2승 방어권, 선점 순번·인증 시각 노출
create or replace function public.wnb_board(p_device text default null, p_top int default 10) returns jsonb language sql security definer set search_path = public as $fn$
 select jsonb_build_object(
  'seats', coalesce((select jsonb_agg(jsonb_build_object('grade', grade, 'taken', taken, 'capacity', capacity) order by grade) from wnb_seat_counter), '[]'::jsonb),
  'top', coalesce((select jsonb_agg(row_to_json(t)::jsonb order by t.rank, t.seq) from (
     select public.wnb_rank(p.device_id) as rank, p.nickname, p.best_grade as grade, p.best_money as money,
            p.wins, p.plays, p.invites, p.pi_username as pi, p.pi_verified as "piVerified",
            p.pioneer_seq as seq,
            to_char(coalesce(p.grade_achieved_at, p.created_at) at time zone 'Asia/Seoul', 'YYYY-MM-DD') as "achievedOn"
       from wnb_players p
      order by public.wnb_rank(p.device_id) asc, p.pioneer_seq asc nulls last
      limit greatest(1, least(50, coalesce(p_top, 10)))
   ) t), '[]'::jsonb),
  'players', (select count(*) from wnb_players),
  'pioneers', (select count(*) from wnb_players where pi_verified),
  'me', case when p_device is null or char_length(p_device) < 8 then null else (
    select jsonb_build_object('nickname', p.nickname, 'grade', p.best_grade, 'money', p.best_money, 'wins', p.wins, 'plays', p.plays, 'invites', p.invites, 'pi', p.pi_username, 'piVerified', p.pi_verified, 'device', p.device_id,
      'rank', public.wnb_rank(p.device_id),
      'seq', p.pioneer_seq,
      'piVerifiedAt', to_char(p.pi_verified_at at time zone 'Asia/Seoul', 'YYYY-MM-DD'),
      'gradeAchievedAt', to_char(p.grade_achieved_at at time zone 'Asia/Seoul', 'YYYY-MM-DD'),
      'seats', coalesce((select jsonb_object_agg(grade, seat_no) from wnb_seats where device_id = p.device_id), '{}'::jsonb))
    from wnb_players p where p.device_id = coalesce(wnb_resolve_device(p_device), lower(btrim(p_device)))) end
 );
$fn$;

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
revoke all on function public.wnb_player_touch(text, text, int, bigint, int, int) from public, anon, authenticated;
revoke all on function public.wnb_pi_link(text, text, boolean) from public, anon, authenticated;
revoke all on function public.wnb_merge_devices(text, text) from public, anon, authenticated;
$sql$; end $do$;
