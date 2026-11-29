-- ============================================================================
-- 월남뽕 · 오류·개선 제보 창구 — XAEA12  ·  2026-11-29
--   대상: kedheon-db (서울) — xaea12.kedheon.com/wolnambbong.html
--   실행: Supabase SQL Editor (또는 Vercel → Storage → kedheon-db → Query)에
--         아래 `do $do$ begin execute $sql$ ... $sql$; end $do$;` 한 덩어리를 그대로.
--         편집기가 "한 번에 한 문장"만 받기 때문에 DO 블록으로 묶었다. 다시 돌려도 안전하다.
--
--   요점
--     · 유저가 앱 안에서 바로 버그·개선을 남긴다. 외부 AI·유료 API 없음(비용 0원).
--     · 저장하는 것은 닉네임·기기ID·π 유저명(선택)·제목·내용뿐. 이메일·전화번호 등
--       개인정보는 받지 않는다(입력칸도 없다). 기기ID는 브라우저가 만든 무작위 영숫자다.
--     · 어뷰징 방지: 한 기기 30초 쿨타임 + 하루 10건 상한(DB에서 최종 판정).
--     · 접수 번호(ticket)는 `FB-YYMMDD-0001` 형식으로 유저에게 돌려준다(문의 대조용).
--     · 모든 접근은 서버(service_role) API 경유. anon·authenticated는 RLS + 권한 회수로 차단.
--     · 환금성 없음: 돈·코인·현금 필드가 없다.
-- ============================================================================

do $do$ begin execute $sql$
create table if not exists public.wnb_feedback (
  id bigserial primary key,
  ticket text,
  device_id text not null,
  nickname text not null default 'Player',
  pi_username text,
  kind text not null default 'bug',
  title text not null,
  body text not null,
  lang text not null default 'kr',
  status text not null default 'new',
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists wnb_feedback_created_idx on public.wnb_feedback (created_at desc);
create index if not exists wnb_feedback_device_idx on public.wnb_feedback (device_id, created_at desc);
create index if not exists wnb_feedback_status_idx on public.wnb_feedback (status, created_at desc);

create or replace function public.wnb_feedback_submit(
  p_device text,
  p_nickname text,
  p_kind text,
  p_title text,
  p_body text,
  p_pi text default null,
  p_lang text default 'kr'
) returns jsonb language plpgsql security definer set search_path = public as $fn$
declare
  v_dev text; v_kind text; v_title text; v_body text; v_nick text; v_pi text; v_lang text;
  v_wait int; v_day int; v_id bigint; v_ticket text;
begin
  if p_device is null or char_length(btrim(p_device)) < 8 or char_length(btrim(p_device)) > 64 then
    return jsonb_build_object('ok', false, 'error', 'bad_device');
  end if;
  v_dev := lower(btrim(p_device));

  v_kind := lower(btrim(coalesce(p_kind, 'bug')));
  if v_kind not in ('bug', 'idea') then return jsonb_build_object('ok', false, 'error', 'bad_kind'); end if;

  v_title := left(btrim(coalesce(p_title, '')), 60);
  if char_length(v_title) < 2 then return jsonb_build_object('ok', false, 'error', 'title_short'); end if;

  v_body := left(btrim(coalesce(p_body, '')), 1000);
  if char_length(v_body) < 4 then return jsonb_build_object('ok', false, 'error', 'body_short'); end if;

  v_nick := left(coalesce(nullif(btrim(coalesce(p_nickname, '')), ''), 'Player'), 16);
  v_pi := nullif(left(btrim(coalesce(p_pi, '')), 32), '');
  v_lang := case when lower(btrim(coalesce(p_lang, 'kr'))) = 'en' then 'en' else 'kr' end;

  -- 같은 기기 연타 방지: 30초 쿨타임
  select coalesce(ceil(extract(epoch from (max(created_at) + interval '30 seconds' - now()))), 0)
    into v_wait
    from public.wnb_feedback
   where device_id = v_dev and created_at > now() - interval '30 seconds';
  if v_wait > 0 then
    return jsonb_build_object('ok', false, 'error', 'cooldown', 'retry', v_wait);
  end if;

  -- 하루 10건 상한(기기 기준)
  select count(*) into v_day
    from public.wnb_feedback
   where device_id = v_dev and created_at > now() - interval '24 hours';
  if v_day >= 10 then
    return jsonb_build_object('ok', false, 'error', 'daily_limit', 'used', v_day);
  end if;

  insert into public.wnb_feedback (device_id, nickname, pi_username, kind, title, body, lang)
  values (v_dev, v_nick, v_pi, v_kind, v_title, v_body, v_lang)
  returning id into v_id;

  v_ticket := 'FB-' || to_char(now() at time zone 'Asia/Seoul', 'YYMMDD') || '-' || lpad(v_id::text, 4, '0');
  update public.wnb_feedback set ticket = v_ticket where id = v_id;

  return jsonb_build_object('ok', true, 'ticket', v_ticket, 'id', v_id,
    'kind', v_kind, 'at', to_char(now() at time zone 'Asia/Seoul', 'YYYY-MM-DD HH24:MI'));
end; $fn$;

create or replace function public.wnb_feedback_mine(p_device text) returns jsonb language sql security definer set search_path = public as $fn$
  select case when p_device is null or char_length(btrim(p_device)) < 8 then jsonb_build_object('ok', false, 'error', 'bad_device')
    else jsonb_build_object('ok', true,
      'mine', (select count(*) from public.wnb_feedback where device_id = lower(btrim(p_device))),
      'last', (select to_char(max(created_at) at time zone 'Asia/Seoul', 'YYYY-MM-DD HH24:MI') from public.wnb_feedback where device_id = lower(btrim(p_device))))
  end;
$fn$;

alter table public.wnb_feedback enable row level security;
revoke all on public.wnb_feedback from anon, authenticated;
revoke all on sequence public.wnb_feedback_id_seq from anon, authenticated;
revoke all on function public.wnb_feedback_submit(text, text, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.wnb_feedback_mine(text) from public, anon, authenticated;
$sql$; end $do$;
