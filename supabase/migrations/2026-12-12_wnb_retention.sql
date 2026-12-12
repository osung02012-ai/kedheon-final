-- ============================================================================
-- 월남뽕 · 리텐션 원장 — Pi 로그인 전용 보너스(최초 1회 · 일일 1회)   2026-12-12
--   대상: kedheon-db (서울) — kedheon.com/wolnambbong
--   실행: Supabase SQL Editor 에 아래 DO 블록 한 벌을 그대로 붙여 넣는다.
--         다시 돌려도 안전하다(전부 if not exists / create or replace).
--
--   왜 필요한가
--     익명(기기ID) 기준이던 '오늘 시드'를 Pi 실인증 계정 기준 원장으로 옮긴다.
--     기기·브라우저·캐시를 바꿔도 같은 @계정이면 최초 보너스를 두 번 받을 수 없고,
--     일일 보너스도 한국 시간 하루 한 번만 나간다. 판정은 전부 DB 안에서 끝난다.
--
--   구조
--     ① wnb_chip_accounts  : 계정(π 유저명 정규화)마다 한 줄 — 최초 보너스 시각, 마지막 일일 수령일, 보너스 합계
--     ② wnb_chip_grants    : 지급 원장(append-only) — 계정·종류·금액·지급 전후 잔액·시각·기기
--                            grant_key UNIQUE 가 **최종 방어**다(동시 요청·재시도·서버 여러 대 모두 1건).
--     ③ wnb_retention_state(p_device)  : 그 기기의 π 인증 여부 + 오늘 수령 상태
--     ④ wnb_retention_claim(...)       : 지급 판정 — 계정 advisory lock → 원장 insert → 결과
--
--   안전
--     · 금액은 호출자(서버 라우트)가 설정값으로 넘긴다(기본 25,000 / 15,000). DB 는 1,000~500,000 만 받는다.
--     · p_kind 는 'pi_login' | 'daily' 두 값만. 'pi_login' 은 계정당 1회, 'daily' 는 (계정, 한국 날짜)당 1회.
--     · 인증 판정은 라우트가 Pi Platform API(/v2/me) 또는 이미 인증된 기기 연결로만 넘긴다.
--       DB 는 p_pi 를 그대로 신뢰하지 않고, wnb_players 에 그 기기의 실인증 @ 이 있는지도 함께 본다.
--     · anon·authenticated 는 테이블·함수 접근 권한을 모두 회수한다(서버 service_role 만).
--     · 환금성 없음: 보너스 칩도 무료 활동 점수다. 돈·코인·현금 필드가 없다.
-- ============================================================================

do $do$ begin execute $sql$
-- ---------------------------------------------------------------- ① 계정
create table if not exists public.wnb_chip_accounts (
  pi_key text primary key,
  pi_username text not null,
  bonus_total bigint not null default 0,
  login_bonus_at timestamptz,
  last_daily_day date,
  last_daily_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- ② 원장
create table if not exists public.wnb_chip_grants (
  id bigserial primary key,
  grant_key text not null unique,          -- 'pi_login:<계정>' | 'daily:<계정>:<YYYY-MM-DD>'
  pi_key text not null,
  pi_username text not null,
  kind text not null check (kind in ('pi_login', 'daily')),
  amount bigint not null check (amount > 0),
  balance_before bigint not null default 0,
  balance_after bigint not null default 0,
  day date not null,
  device_id text,
  created_at timestamptz not null default now()
);
create index if not exists wnb_chip_grants_account_idx on public.wnb_chip_grants (pi_key, created_at desc);
create index if not exists wnb_chip_grants_day_idx on public.wnb_chip_grants (day, kind);

-- ---------------------------------------------------------------- ③ 상태
create or replace function public.wnb_retention_state(p_device text) returns jsonb
language plpgsql stable security definer set search_path = public as $fn$
declare v_dev text; v_pi text; v_verified boolean := false;
        v_login_at timestamptz; v_daily_day date; v_daily_at timestamptz; v_total bigint := 0;
        v_today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if p_device is null or char_length(btrim(p_device)) < 8 then
    return jsonb_build_object('ok', false, 'error', 'bad_device');
  end if;
  v_dev := coalesce(public.wnb_resolve_device(p_device), lower(btrim(p_device)));
  select coalesce(nullif(btrim(pi_username), ''), ''), coalesce(pi_verified, false)
    into v_pi, v_verified from public.wnb_players where device_id = v_dev;
  v_pi := coalesce(v_pi, '');
  v_verified := coalesce(v_verified, false) and v_pi <> '';

  /* 계정 줄이 아직 없어도(처음 로그인) 오류 없이 빈 상태를 돌려준다 — 스칼라로 읽는다 */
  if v_verified then
    select a.login_bonus_at, a.last_daily_day, a.last_daily_at, coalesce(a.bonus_total, 0)
      into v_login_at, v_daily_day, v_daily_at, v_total
      from public.wnb_chip_accounts a where a.pi_key = lower(v_pi);
  end if;
  v_total := coalesce(v_total, 0);

  return jsonb_build_object(
    'ok', true,
    'device', v_dev,
    'pi', v_pi,
    'piVerified', v_verified,
    'loginClaimedAt', case when v_login_at is not null
      then to_char(v_login_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') else null end,
    'dailyClaimedDay', case when v_daily_day = v_today
      then to_char(v_daily_day, 'YYYY-MM-DD') else null end,
    'dailyClaimedAt', case when v_daily_day = v_today and v_daily_at is not null
      then to_char(v_daily_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') else null end,
    'bonusTotal', v_total,
    'today', to_char(v_today, 'YYYY-MM-DD')
  );
end; $fn$;

-- ---------------------------------------------------------------- ④ 지급
create or replace function public.wnb_retention_claim(
  p_device text, p_pi text, p_kind text, p_amount bigint, p_day date
) returns jsonb
language plpgsql security definer set search_path = public as $fn$
declare
  v_dev text; v_pi text; v_key text; v_kind text; v_amount bigint; v_day date;
  v_verified boolean := false; v_acct public.wnb_chip_accounts; v_before bigint := 0; v_after bigint := 0;
  v_key_grant text; v_g_at timestamptz; v_ins int := 0; v_reason text;
begin
  if p_device is null or char_length(btrim(p_device)) < 8 then
    return jsonb_build_object('ok', false, 'error', 'bad_device');
  end if;
  v_kind := lower(btrim(coalesce(p_kind, '')));
  if v_kind not in ('pi_login', 'daily') then
    return jsonb_build_object('ok', false, 'error', 'bad_kind');
  end if;
  v_amount := coalesce(p_amount, 0);
  if v_amount < 1000 or v_amount > 500000 then
    return jsonb_build_object('ok', false, 'error', 'bad_amount');
  end if;
  v_day := coalesce(p_day, (now() at time zone 'Asia/Seoul')::date);
  v_dev := coalesce(public.wnb_resolve_device(p_device), lower(btrim(p_device)));

  /* ① π 실인증 계정만 — 기기 연결(wnb_players.pi_verified)이 증거다.
        라우트가 Pi Platform API 로 확인한 @ 과 다르면 거절한다(사칭·오타 방지). */
  select coalesce(nullif(btrim(pi_username), ''), ''), coalesce(pi_verified, false)
    into v_pi, v_verified from public.wnb_players where device_id = v_dev;
  v_verified := coalesce(v_verified, false) and v_pi <> '';
  if not v_verified then
    return jsonb_build_object('ok', false, 'error', 'pi_required');
  end if;
  v_key := lower(v_pi);
  if p_pi is not null and btrim(p_pi) <> '' and lower(btrim(p_pi)) <> v_key then
    return jsonb_build_object('ok', false, 'error', 'identity_mismatch');
  end if;

  insert into public.wnb_chip_accounts (pi_key, pi_username) values (v_key, v_pi)
  on conflict (pi_key) do update set pi_username = excluded.pi_username;

  /* ② 계정 단위 직렬화 — 같은 계정의 동시 요청을 한 줄로 세운다 */
  perform pg_advisory_xact_lock(hashtext('wnb_chip_' || v_key));
  select * into v_acct from public.wnb_chip_accounts where pi_key = v_key;

  if v_kind = 'pi_login' then
    if v_acct.login_bonus_at is not null then
      return jsonb_build_object('ok', true, 'granted', false, 'reason', 'already_granted',
        'kind', v_kind, 'amount', 0, 'bonusTotal', coalesce(v_acct.bonus_total, 0),
        'day', to_char(v_day, 'YYYY-MM-DD'),
        'at', to_char(v_acct.login_bonus_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'));
    end if;
    v_key_grant := 'pi_login:' || v_key;
  else
    if v_acct.last_daily_day = v_day then
      return jsonb_build_object('ok', true, 'granted', false, 'reason', 'already_claimed',
        'kind', v_kind, 'amount', 0, 'bonusTotal', coalesce(v_acct.bonus_total, 0),
        'day', to_char(v_day, 'YYYY-MM-DD'),
        'at', case when v_acct.last_daily_at is not null
          then to_char(v_acct.last_daily_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') else null end);
    end if;
    v_key_grant := 'daily:' || v_key || ':' || to_char(v_day, 'YYYY-MM-DD');
  end if;

  /* ③ 원장 insert — grant_key UNIQUE 가 최종 방어(여기서 0건이면 이미 지급된 것) */
  v_before := coalesce(v_acct.bonus_total, 0);
  v_after := v_before + v_amount;
  insert into public.wnb_chip_grants (grant_key, pi_key, pi_username, kind, amount, balance_before, balance_after, day, device_id)
  values (v_key_grant, v_key, v_pi, v_kind, v_amount, v_before, v_after, v_day, v_dev)
  on conflict (grant_key) do nothing;
  get diagnostics v_ins = row_count;

  if v_ins = 0 then
    select created_at into v_g_at from public.wnb_chip_grants where grant_key = v_key_grant;
    return jsonb_build_object('ok', true, 'granted', false,
      'reason', case when v_kind = 'pi_login' then 'already_granted' else 'already_claimed' end,
      'kind', v_kind, 'amount', 0,
      'bonusTotal', coalesce(v_acct.bonus_total, 0),
      'day', to_char(v_day, 'YYYY-MM-DD'),
      'at', case when v_g_at is not null
        then to_char(v_g_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') else null end);
  end if;

  if v_kind = 'pi_login' then
    update public.wnb_chip_accounts
       set login_bonus_at = now(), bonus_total = v_after, updated_at = now()
     where pi_key = v_key;
    v_reason := 'granted';
  else
    update public.wnb_chip_accounts
       set last_daily_day = v_day, last_daily_at = now(), bonus_total = v_after, updated_at = now()
     where pi_key = v_key;
    v_reason := 'granted';
  end if;

  return jsonb_build_object('ok', true, 'granted', true, 'reason', v_reason,
    'kind', v_kind, 'amount', v_amount,
    'balanceBefore', v_before, 'balanceAfter', v_after, 'bonusTotal', v_after,
    'day', to_char(v_day, 'YYYY-MM-DD'),
    'at', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'));
end; $fn$;

-- ---------------------------------------------------------------- ⑤ 권한
alter table public.wnb_chip_accounts enable row level security;
alter table public.wnb_chip_grants enable row level security;
revoke all on public.wnb_chip_accounts from anon, authenticated;
revoke all on public.wnb_chip_grants from anon, authenticated;
revoke all on sequence public.wnb_chip_grants_id_seq from anon, authenticated;
revoke all on function public.wnb_retention_state(text) from public, anon, authenticated;
revoke all on function public.wnb_retention_claim(text, text, text, bigint, date) from public, anon, authenticated;
grant execute on function public.wnb_retention_state(text) to service_role;
grant execute on function public.wnb_retention_claim(text, text, text, bigint, date) to service_role;
$sql$; end $do$;
