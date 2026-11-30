-- ============================================================================
-- FactFilter · 악성 채널·기자 제보 & 증거 봉인(SHA-256) — 2026-11-30
--   대상: kedheon-db (서울) — factfilter.kedheon.com
--   실행: Supabase SQL Editor / Vercel Storage `kedheon-db` → Query.
--         이 콘솔은 한 번에 한 문장만 실행한다 — 아래 문장을 세미콜론(;) 단위로
--         하나씩 실행하면 된다. 다시 돌려도 안전하다(IF NOT EXISTS).
--
--   요점
--     · `REPORT` 탭 제보가 새로고침하면 사라지던 문제 → public.fact_reports 에 실제 저장.
--       접수번호 `FFR-YYMMDD-0001`(KST 기준 일자)는 서버 라우트가 행 id로 만들어 남긴다.
--     · `VAULT` 탭의 가짜 Math.random() 해시 → 실제 SHA-256 지문만 public.fact_evidence_seals 에
--       저장한다. 증거 원문(제보 본문)은 저장하지 않는다 — 지문·길이·국가·시각만 남는다.
--     · 서버(service_role) 라우트 경유만 허용: RLS + anon/authenticated 권한 회수.
--     · 남용 방지(서버 라우트): 제보는 같은 π uid 60초 쿨타임·하루 20건,
--       봉인은 15초 쿨타임·하루 100건. IP 레이트리밋은 메모리로 한 겹 더 둔다.
--     · 개인정보 최소 수집: 제보 대상 명칭·URL·내용, 봉인 지문, 그리고 접수자 π uid(내부 대조용).
--       비밀번호·카드 등 결제 정보는 받지 않는다. 환금성 없음.
-- ============================================================================

create table if not exists public.fact_reports (
  id bigserial primary key,
  ticket text unique,
  country text not null default 'GLOBAL',
  type text not null,
  target_name text not null,
  target_url text not null,
  detail text not null,
  status text not null default 'pending',
  votes int not null default 1,
  uid text,
  pi_username text,
  created_at timestamptz not null default now()
);

create index if not exists fact_reports_country_idx on public.fact_reports (country, created_at desc);

create index if not exists fact_reports_status_idx on public.fact_reports (status, created_at desc);

create index if not exists fact_reports_uid_idx on public.fact_reports (uid, created_at desc);

create table if not exists public.fact_evidence_seals (
  id bigserial primary key,
  ticket text unique,
  sha256 text not null,
  size_bytes int not null default 0,
  country text not null default 'GLOBAL',
  uid text,
  pi_username text,
  created_at timestamptz not null default now()
);

create index if not exists fact_evidence_seals_created_idx on public.fact_evidence_seals (created_at desc);

create index if not exists fact_evidence_seals_uid_idx on public.fact_evidence_seals (uid, created_at desc);

create index if not exists fact_evidence_seals_hash_idx on public.fact_evidence_seals (sha256);

alter table public.fact_reports enable row level security;

alter table public.fact_evidence_seals enable row level security;

revoke all on public.fact_reports from anon, authenticated;

revoke all on public.fact_evidence_seals from anon, authenticated;

revoke all on sequence public.fact_reports_id_seq from anon, authenticated;

revoke all on sequence public.fact_evidence_seals_id_seq from anon, authenticated;
