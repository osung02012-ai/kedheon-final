-- ============================================================================
-- 범 도우미 · 의견·건의 접수 — 6대 앱 공통 (Kedheon·Civil·FactFilter·Hangang·XAEA12·Vendor)
--   대상: kedheon-db (서울)   ·   2026-12-07
--   실행: Vercel → Storage `kedheon-db` → Query (또는 Supabase SQL Editor)에
--         아래 DO 블록 한 덩어리를 그대로. 다시 돌려도 안전하다(IF NOT EXISTS).
--
--   요점
--     · 범 도우미(BeomGuideBot) 안에서 유저가 직접 의견·건의를 남긴다.
--       저장은 public.beom_feedback → 서버 라우트(/api/feedback)만 거친다.
--     · 저장 필드: 어느 앱(app) · 언어(lang) · 분류(category) · 내용(message 5~500자)
--       · π 유저명(pi_username, 선택) · 접수 시각(created_at).
--     · 개인정보 최소 수집: 이름·이메일·전화번호는 받지 않는다(입력칸도 없다).
--       IP 원문도 저장하지 않는다 — 도배 방지용으로 IP+브라우저 세션을 SHA-256으로
--       섞은 값(client_hash)만 둔다. 되돌려 IP를 알아낼 수 없다.
--     · 도배 방지: 같은 client_hash 30초 쿨타임 + 하루 20건 상한(서버 라우트가 판정).
--     · 모든 접근은 서버(service_role) 경유. anon·authenticated는 RLS + 권한 회수로 차단.
--     · 환금성 없음: 돈·코인·현금 필드가 없다.
-- ============================================================================

do $do$ begin execute $sql$
create table if not exists public.beom_feedback (
  id bigserial primary key,
  app text not null default 'kedheon',
  lang text not null default 'KR',
  category text not null default 'other',
  message text not null,
  pi_username text,
  client_hash text not null,
  created_at timestamptz not null default now(),
  constraint beom_feedback_app_chk check (app in ('kedheon','civil','factfilter','hangang','xaea12','vendor')),
  constraint beom_feedback_lang_chk check (lang in ('KR','EN')),
  constraint beom_feedback_cat_chk check (category in ('idea','bug','other')),
  constraint beom_feedback_msg_chk check (char_length(message) between 5 and 500)
);
create index if not exists beom_feedback_created_idx on public.beom_feedback (created_at desc);
create index if not exists beom_feedback_app_idx on public.beom_feedback (app, created_at desc);
create index if not exists beom_feedback_client_idx on public.beom_feedback (client_hash, created_at desc);
alter table public.beom_feedback enable row level security;
revoke all on public.beom_feedback from anon, authenticated;
revoke all on sequence public.beom_feedback_id_seq from anon, authenticated;
$sql$; end $do$;
