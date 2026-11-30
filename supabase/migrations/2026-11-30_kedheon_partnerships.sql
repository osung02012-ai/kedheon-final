-- ============================================================================
-- Kedheon 메인 앱 · B2B 글로벌 파트너십 접수 —  2026-11-30
--   대상: kedheon-db (서울) — kedheon.com `03. 글로벌 파트너십`
--   실행: Supabase SQL Editor(프로젝트 kedheon-db)에 아래 DO 블록 한 덩어리를 그대로.
--         편집기가 "한 번에 한 문장"만 받기 때문에 DO 블록으로 묶었다. 다시 돌려도 안전하다.
--
--   요점
--     · 화면에서 받은 기업/단체명·담당자명·이메일·연락처·제안 내용을 실제 DB에 남긴다.
--       (예전에는 alert만 띄우고 아무 데도 저장하지 않았다.)
--     · 저장 위치: public.kedheon_partnerships. 접수번호 `PTN-YYMMDD-0001`(KST 기준 일자)를
--       화면에 돌려줘 문의 대조에 쓴다.
--     · 서버(service_role) API 경유만 허용: RLS + anon/authenticated 권한 회수 + 함수 EXECUTE 회수.
--     · 개인정보 최소 수집: 회사·담당자·연락처(이메일 또는 전화)·제안 내용, 그리고 접수자 π uid(선택).
--       비밀번호·카드 등 결제 정보는 받지 않는다. 환금성 없음.
-- ============================================================================

do $do$ begin execute $sql$
create table if not exists public.kedheon_partnerships (
  id bigserial primary key,
  ticket text unique,
  corp text not null,
  manager text not null,
  email text,
  contact text,
  body text not null,
  uid text,
  pi_username text,
  lang text not null default 'kr',
  status text not null default 'new',
  note text,
  created_at timestamptz not null default now()
);
create index if not exists kedheon_partnerships_created_idx on public.kedheon_partnerships (created_at desc);
create index if not exists kedheon_partnerships_status_idx on public.kedheon_partnerships (status, created_at desc);

create or replace function public.kedheon_partnership_submit(
  p_corp text,
  p_manager text,
  p_email text,
  p_contact text,
  p_body text,
  p_uid text default null,
  p_username text default null,
  p_lang text default 'kr'
) returns jsonb language plpgsql security definer set search_path = public as $fn$
declare
  v_corp text; v_manager text; v_email text; v_contact text; v_body text;
  v_uid text; v_user text; v_lang text; v_day int; v_id bigint; v_ticket text;
begin
  v_corp := left(btrim(coalesce(p_corp, '')), 120);
  if char_length(v_corp) < 2 then return jsonb_build_object('ok', false, 'error', 'corp_required'); end if;

  v_manager := left(btrim(coalesce(p_manager, '')), 80);
  if char_length(v_manager) < 2 then return jsonb_build_object('ok', false, 'error', 'manager_required'); end if;

  v_email := lower(left(btrim(coalesce(p_email, '')), 160));
  v_contact := left(btrim(coalesce(p_contact, '')), 60);
  if v_email = '' and v_contact = '' then
    return jsonb_build_object('ok', false, 'error', 'contact_required');
  end if;

  v_body := left(btrim(coalesce(p_body, '')), 4000);
  if char_length(v_body) < 10 then return jsonb_build_object('ok', false, 'error', 'body_required'); end if;

  v_uid := nullif(left(btrim(coalesce(p_uid, '')), 64), '');
  v_user := nullif(left(btrim(coalesce(p_username, '')), 32), '');
  v_lang := case when lower(btrim(coalesce(p_lang, 'kr'))) = 'en' then 'en' else 'kr' end;

  -- 같은 사람 연타 방지: π uid(또는 이메일) 기준 60초 쿨타임 · 하루 5건 상한
  if v_uid is not null or v_email <> '' then
    select count(*) into v_day
      from public.kedheon_partnerships
     where created_at > now() - interval '24 hours'
       and ((v_uid is not null and uid = v_uid) or (v_email <> '' and email = v_email));
    if v_day >= 5 then
      return jsonb_build_object('ok', false, 'error', 'daily_limit', 'used', v_day);
    end if;
    if exists (
      select 1 from public.kedheon_partnerships
       where created_at > now() - interval '60 seconds'
         and ((v_uid is not null and uid = v_uid) or (v_email <> '' and email = v_email))
    ) then
      return jsonb_build_object('ok', false, 'error', 'cooldown', 'retry', 60);
    end if;
  end if;

  insert into public.kedheon_partnerships (corp, manager, email, contact, body, uid, pi_username, lang)
  values (v_corp, v_manager, nullif(v_email, ''), nullif(v_contact, ''), v_body, v_uid, v_user, v_lang)
  returning id into v_id;

  v_ticket := 'PTN-' || to_char(now() at time zone 'Asia/Seoul', 'YYMMDD') || '-' || lpad(v_id::text, 4, '0');
  update public.kedheon_partnerships set ticket = v_ticket where id = v_id;

  return jsonb_build_object('ok', true, 'ticket', v_ticket, 'id', v_id,
    'at', to_char(now() at time zone 'Asia/Seoul', 'YYYY-MM-DD HH24:MI'));
end; $fn$;

alter table public.kedheon_partnerships enable row level security;
revoke all on public.kedheon_partnerships from anon, authenticated;
revoke all on sequence public.kedheon_partnerships_id_seq from anon, authenticated;
revoke all on function public.kedheon_partnership_submit(text, text, text, text, text, text, text, text) from public, anon, authenticated;
$sql$; end $do$;
