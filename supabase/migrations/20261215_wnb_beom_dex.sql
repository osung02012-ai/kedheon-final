-- ============================================================================
-- 월남뽕 · 범 도감 원장 (조각 적립 · 투자 · 특별 범 추첨)          2026-12-15 (5단계)
--   대상: kedheon-db (서울) — kedheon.com/xaea12 · kedheon.com/wolnambbong.html
--   실행: Supabase SQL Editor 에 아래 DO 블록 한 벌을 그대로 붙여 넣는다.
--         다시 돌려도 안전하다(전부 if not exists / create or replace).
--
--   왜 필요한가
--     조각은 **기기 단위**로 쌓이는 수집 기록이다. 지금은 브라우저 저장소(wnb_beom_v1)에만
--     있어 기기를 바꾸면 사라진다. 이 마이그레이션을 적용하면 같은 함수 이름 하나
--     (`wnb_beom`)로 적립·투자·조회가 DB 안에서 원자적으로 끝나고, 두 문
--     (kedheon.com · xaea12.kedheon.com)이 같은 기기ID로 같은 기록을 본다.
--
--   구조
--     ① wnb_beom_ledger  : 기기마다 한 줄 — 오늘 조각(day/today)·누적(total)·투자(spent)·
--                          종별 조각(species jsonb)·특별 범(specials jsonb)
--     ② wnb_beom_special : 특별 범 보유 원장(append-only) — (device, species) UNIQUE.
--                          시즌(species, season) 행 수가 곧 정원 소진량이다.
--     ③ wnb_beom_state_json(행, cap) : 응답용 상태 요약(순수 표시)
--     ④ wnb_beom(device, action, ...) : state | earn | invest — 행 잠금(for update) 한 번으로 처리
--
--   규칙(정본은 app/xaea12/lib/beomDex.ts — 숫자를 바꾸면 그 파일도 함께 고친다)
--     · 판당 조각: 승리 2 · 아도 승리 3 · 패배 1 · 패스 0  (서버가 계산해 넘긴다)
--     · 하루 상한: 20 (성장 가속권 보유 시 라우트가 30 을 넘긴다). DB 가 다시 자른다.
--     · 단계: 아기 0 → 청소년 30 → 어른 100. 투자는 남은 조각(total - spent) 안에서만.
--     · 특별 범: 종 하나가 단계에 **새로** 닿을 때 1회 추첨.
--         청소년 — 붉은 범 10% · 청색 호랑이 5% · 꽝 85%
--         어른   — 붉은 범 6%  · 청색 호랑이 12% · 꽝 82%
--       정원(시즌=분기): 붉은 범 100 · 청색 호랑이 30. 정원이 찬 칸은 꽝과 같다.
--
--   안전
--     · 기기ID는 `^[a-z0-9]{8,40}$` 만 받는다(개인정보 아님). 대표 기기 병합은
--       wnb_resolve_device() 를 따른다(계정 통합 뒤에도 조각이 이어진다).
--     · anon·authenticated 는 테이블·함수 권한을 모두 회수한다(서버 service_role 만).
--     · 환금성 없음: 조각·도감은 무료 활동 기록이고 돈·코인·현금 필드가 없다.
--     · 왕좌·랭킹(wnb_players·wnb_seats)은 이 파일이 건드리지 않는다 — 축 분리.
-- ============================================================================

do $do$ begin execute $sql$
-- ---------------------------------------------------------------- ① 기기 장부
create table if not exists public.wnb_beom_ledger (
  device text primary key,
  day text not null default '',
  today int not null default 0 check (today >= 0),
  total int not null default 0 check (total >= 0),
  spent int not null default 0 check (spent >= 0),
  species jsonb not null default '{}'::jsonb,
  specials jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- ② 특별 범 원장
create table if not exists public.wnb_beom_special (
  id bigserial primary key,
  device text not null,
  species text not null check (species in ('red_beom', 'blue_tiger')),
  season text not null,
  stage text not null check (stage in ('teen', 'adult')),
  roll numeric(6, 5) not null,
  created_at timestamptz not null default now(),
  unique (device, species)
);
create index if not exists wnb_beom_special_quota_idx on public.wnb_beom_special (species, season);

-- ---------------------------------------------------------------- ③ 상태 요약
create or replace function public.wnb_beom_state_json(p_row public.wnb_beom_ledger, p_cap int)
returns jsonb language plpgsql stable security definer set search_path = public as $fn$
declare v_sp jsonb;
begin
  select coalesce(jsonb_object_agg(
           s.species,
           jsonb_build_object(
             'stage', s.stage,
             'season', s.season,
             'at', to_char(s.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
           )), '{}'::jsonb)
    into v_sp
    from public.wnb_beom_special s
   where s.device = p_row.device;

  return jsonb_build_object(
    'day', p_row.day,
    'today', p_row.today,
    'cap', greatest(1, coalesce(p_cap, 20)),
    'total', p_row.total,
    'spent', p_row.spent,
    'left', greatest(0, p_row.total - p_row.spent),
    'species', coalesce(p_row.species, '{}'::jsonb),
    'specials', v_sp
  );
end; $fn$;

-- ---------------------------------------------------------------- ④ 장부 함수
create or replace function public.wnb_beom(
  p_device text,
  p_action text,
  p_amount int default 0,
  p_species text default null,
  p_day text default null,
  p_cap int default 20,
  p_season text default null
) returns jsonb language plpgsql security definer set search_path = public as $fn$
declare
  v_dev text;
  v_row public.wnb_beom_ledger%rowtype;
  v_cap int;
  v_left int;
  v_want int;
  v_old int;
  v_new int;
  v_old_stage int;
  v_new_stage int;
  v_stage text;
  v_roll numeric;
  v_red_left int;
  v_blue_left int;
  v_owned_red boolean;
  v_owned_blue boolean;
  v_awards jsonb := '[]'::jsonb;
  i int;
begin
  if p_device is null or p_device !~ '^[a-z0-9]{8,40}$' then
    return jsonb_build_object('ok', false, 'error', 'device_invalid');
  end if;

  v_dev := coalesce(public.wnb_resolve_device(p_device), lower(btrim(p_device)));
  v_cap := greatest(1, least(coalesce(p_cap, 20), 60));

  insert into public.wnb_beom_ledger (device) values (v_dev)
  on conflict (device) do nothing;
  select * into v_row from public.wnb_beom_ledger where device = v_dev for update;

  /* 날짜 경계(KST) — 오늘 조각은 새 날에 0 으로 돌아간다 */
  if p_day is not null and p_day <> '' and v_row.day is distinct from p_day then
    update public.wnb_beom_ledger set day = p_day, today = 0, updated_at = now() where device = v_dev;
    v_row.day := p_day;
    v_row.today := 0;
  end if;

  /* ── 조회 ─────────────────────────────────────────────────────── */
  if p_action = 'state' then
    return jsonb_build_object('ok', true, 'state', public.wnb_beom_state_json(v_row, v_cap));
  end if;

  /* ── 적립 ─────────────────────────────────────────────────────── */
  if p_action = 'earn' then
    if p_day is null or p_day = '' then
      return jsonb_build_object('ok', false, 'error', 'day_missing');
    end if;
    if v_row.today >= v_cap then
      return jsonb_build_object('ok', true, 'granted', false, 'reason', 'daily_cap', 'added', 0,
        'state', public.wnb_beom_state_json(v_row, v_cap));
    end if;

    v_want := greatest(0, least(coalesce(p_amount, 0), v_cap - v_row.today));
    if v_want <= 0 then
      return jsonb_build_object('ok', true, 'granted', false, 'reason', 'no_amount', 'added', 0,
        'state', public.wnb_beom_state_json(v_row, v_cap));
    end if;

    update public.wnb_beom_ledger
       set today = today + v_want, total = total + v_want, updated_at = now()
     where device = v_dev;
    v_row.today := v_row.today + v_want;
    v_row.total := v_row.total + v_want;

    return jsonb_build_object('ok', true, 'granted', true, 'added', v_want,
      'state', public.wnb_beom_state_json(v_row, v_cap));
  end if;

  /* ── 투자(조각을 종 하나에 넣기) ───────────────────────────────── */
  if p_action = 'invest' then
    if p_species is null or p_species not in
       ('tiger', 'leopard', 'leopard_cross', 'black_panther', 'white_tiger', 'sirosoni', 'cat') then
      return jsonb_build_object('ok', false, 'error', 'species_invalid');
    end if;

    v_left := greatest(0, v_row.total - v_row.spent);
    v_want := greatest(0, least(coalesce(p_amount, 0), v_left));
    if v_want <= 0 then
      return jsonb_build_object('ok', true, 'granted', false, 'reason', 'no_shards', 'gained', 0,
        'awards', v_awards, 'state', public.wnb_beom_state_json(v_row, v_cap));
    end if;

    v_old := coalesce((v_row.species ->> p_species)::int, 0);
    v_new := v_old + v_want;
    v_old_stage := case when v_old >= 100 then 2 when v_old >= 30 then 1 else 0 end;
    v_new_stage := case when v_new >= 100 then 2 when v_new >= 30 then 1 else 0 end;

    update public.wnb_beom_ledger
       set spent = spent + v_want,
           species = jsonb_set(coalesce(species, '{}'::jsonb), array[p_species], to_jsonb(v_new), true),
           updated_at = now()
     where device = v_dev;

    v_row.spent := v_row.spent + v_want;
    v_row.species := jsonb_set(coalesce(v_row.species, '{}'::jsonb), array[p_species], to_jsonb(v_new), true);

    /* 새로 열린 단계마다 특별 범 추첨 1회 — 시즌 정원 안에서, 아직 없는 종만 */
    for i in (v_old_stage + 1)..v_new_stage loop
      v_stage := case i when 1 then 'teen' when 2 then 'adult' else null end;
      if v_stage is not null and p_season is not null and p_season <> '' then
        select exists (select 1 from public.wnb_beom_special where device = v_dev and species = 'red_beom'),
               exists (select 1 from public.wnb_beom_special where device = v_dev and species = 'blue_tiger'),
               (select count(*) from public.wnb_beom_special where species = 'red_beom' and season = p_season),
               (select count(*) from public.wnb_beom_special where species = 'blue_tiger' and season = p_season)
          into v_owned_red, v_owned_blue, v_red_left, v_blue_left;

        /* 한 번의 추첨값으로 최대 한 종 — 붉은 범 칸 [0, red), 청색 칸 [red, red+blue) */
        v_roll := random();
        if v_roll < (case i when 1 then 0.10 else 0.06 end)
           and not v_owned_red and v_red_left < 100 then
          insert into public.wnb_beom_special (device, species, season, stage, roll)
          values (v_dev, 'red_beom', p_season, v_stage, v_roll)
          on conflict (device, species) do nothing;
          v_awards := v_awards || jsonb_build_array(jsonb_build_object('species', 'red_beom', 'stage', v_stage));
        elsif v_roll >= (case i when 1 then 0.10 else 0.06 end)
              and v_roll < (case i when 1 then 0.15 else 0.18 end)
              and not v_owned_blue and v_blue_left < 30 then
          insert into public.wnb_beom_special (device, species, season, stage, roll)
          values (v_dev, 'blue_tiger', p_season, v_stage, v_roll)
          on conflict (device, species) do nothing;
          v_awards := v_awards || jsonb_build_array(jsonb_build_object('species', 'blue_tiger', 'stage', v_stage));
        end if;
      end if;
    end loop;

    return jsonb_build_object('ok', true, 'granted', true, 'gained', v_want,
      'awards', v_awards, 'state', public.wnb_beom_state_json(v_row, v_cap));
  end if;

  return jsonb_build_object('ok', false, 'error', 'action_invalid');
end; $fn$;

-- ---------------------------------------------------------------- ⑤ 권한
alter table public.wnb_beom_ledger enable row level security;
alter table public.wnb_beom_special enable row level security;
revoke all on public.wnb_beom_ledger from anon, authenticated;
revoke all on public.wnb_beom_special from anon, authenticated;
revoke all on sequence public.wnb_beom_special_id_seq from anon, authenticated;
revoke all on function public.wnb_beom_state_json(public.wnb_beom_ledger, int) from public, anon, authenticated;
revoke all on function public.wnb_beom(text, text, int, text, text, int, text) from public, anon, authenticated;
grant execute on function public.wnb_beom(text, text, int, text, text, int, text) to service_role;
grant execute on function public.wnb_beom_state_json(public.wnb_beom_ledger, int) to service_role;
$sql$; end $do$;

-- ============================================================================
-- 6. 운영 참고
--   · 상태 확인: select public.wnb_beom('<기기ID>', 'state', 0, null, to_char((now() at time zone 'Asia/Seoul'), 'YYYY-MM-DD'), 20, null);
--   · 시즌 정원 소진: select species, season, count(*) from public.wnb_beom_special group by 1,2;
--   · 어뷰징 의심(하루 상한에 반복 도달): select device, day, today from public.wnb_beom_ledger where today >= 20 order by updated_at desc limit 20;
--   · 회수: update public.wnb_beom_ledger set total = spent, today = 0 where device = '<기기ID>';
-- ============================================================================
