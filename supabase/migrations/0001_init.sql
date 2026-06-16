-- 2026 월드컵 승부 예측 — 초기 스키마
-- 설계 원칙: 프론트엔드가 anon 키로 직접 CRUD 하므로 모든 비즈니스 규칙을
--           DB 제약 + RLS 정책으로 강제한다 (별도 서버/RPC 없음).
--   · 1시간 게이트  → picks INSERT 의 RLS WITH CHECK 가 matches.kickoff 로 검증
--   · 기록 불변      → picks/players 에 UPDATE/DELETE 정책 미부여 → 거부
--   · 경기당 1표      → UNIQUE(match_id, name)
--   · 이름 unique     → players.name PRIMARY KEY (FK 로 picks.name 무결성 보장)

-- ──────────────────────────────────────────────
-- 테이블
-- ──────────────────────────────────────────────
create table if not exists public.matches (
  id          text        primary key,
  no          int         not null,
  stage       text        not null,
  is_group    boolean     not null,
  knockout    boolean     not null,
  korea       boolean     not null,
  team1       jsonb       not null,
  team2       jsonb       not null,
  ground      text        not null,
  ground_raw  text        not null,
  kickoff     timestamptz not null
);

create table if not exists public.players (
  name        text        primary key check (char_length(name) between 1 and 16),
  created_at  timestamptz not null default now()
);

create table if not exists public.picks (
  id          bigint      generated always as identity primary key,
  match_id    text        not null references public.matches(id),
  name        text        not null references public.players(name),
  outcome     text        not null check (outcome in ('W', 'D', 'L')),
  score       text        not null default '' check (char_length(score) <= 9),
  created_at  timestamptz not null default now(),
  unique (match_id, name)            -- 경기당 1표
);

create index if not exists idx_picks_match on public.picks(match_id);

-- ──────────────────────────────────────────────
-- RLS
-- ──────────────────────────────────────────────
alter table public.matches enable row level security;
alter table public.players enable row level security;
alter table public.picks   enable row level security;

-- matches: 누구나 조회. 쓰기 정책 없음 → 시드(service_role)만 RLS 우회로 적재.
drop policy if exists matches_select on public.matches;
create policy matches_select on public.matches
  for select using (true);

-- players: 누구나 조회 + 등록(INSERT)만 허용. UPDATE/DELETE 정책 없음 → 이름 불변.
-- PK(name) 가 전역 unique 를 보장 → 중복 등록 시 23505.
drop policy if exists players_select on public.players;
create policy players_select on public.players
  for select using (true);

drop policy if exists players_insert on public.players;
create policy players_insert on public.players
  for insert with check (char_length(name) between 1 and 16);

-- picks: 누구나 조회 + 게이트를 통과한 INSERT 만 허용.
-- UPDATE/DELETE 정책 없음 → 기록 불변. UNIQUE(match_id,name) → 경기당 1표.
-- name 의 FK 가 players 존재를 보장하므로 별도 EXISTS 검사는 불필요.
drop policy if exists picks_select on public.picks;
create policy picks_select on public.picks
  for select using (true);

drop policy if exists picks_insert on public.picks;
create policy picks_insert on public.picks
  for insert with check (
    outcome in ('W', 'D', 'L')
    -- 오픈: 킥오프 1시간 전부터
    and now() >= (select m.kickoff from public.matches m where m.id = match_id) - interval '1 hour'
    -- 마감: 킥오프 이후 잠금
    and now() <  (select m.kickoff from public.matches m where m.id = match_id)
  );

-- ──────────────────────────────────────────────
-- 서버 시각 뷰 (클라이언트 카운트다운 스큐 보정용)
-- ──────────────────────────────────────────────
create or replace view public.server_time as select now() as now;

-- ──────────────────────────────────────────────
-- 권한 (Supabase anon/authenticated 역할)
-- ──────────────────────────────────────────────
grant select on public.matches to anon, authenticated;
grant select on public.players to anon, authenticated;
grant insert on public.players to anon, authenticated;
grant select on public.picks   to anon, authenticated;
grant insert on public.picks   to anon, authenticated;
grant select on public.server_time to anon, authenticated;

-- ──────────────────────────────────────────────
-- Realtime: picks 변경을 구독 가능하게
-- ──────────────────────────────────────────────
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.picks;
  end if;
exception when duplicate_object then
  null;  -- 이미 추가됨
end $$;
