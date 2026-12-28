-- ─────────────────────────────────────────────────────────────────
-- The players and scores tables, as they were first made in the Supabase
-- dashboard. For a brand new project only: production has them already.
--
-- To set one up, in the SQL editor: this file, then every file in
-- migrations/ (oldest first), then a backup if there is one (README,
-- "Backups"). The migrations add the rest: functions, the PIN lock's
-- columns, privileges and the reminder's table.
--
-- Checked on 2026-12-28 against production with checks/describe_tables.sql.
-- ─────────────────────────────────────────────────────────────────

create table public.users (
  id                  uuid primary key default gen_random_uuid(),
  username            text not null unique,
  username_normalized text not null unique,
  pin_hash            text not null,
  created_at          timestamp default now(),
  streak              integer not null default 0,
  streak_last         text                          -- 'YYYY-MM-DD'
);

create table public.scores (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid references public.users (id),
  score     integer not null,
  played_at date default current_date,
  constraint one_score_per_day unique (user_id, played_at)
);

-- What the public key may do is decided by grants (migrations/), not by row
-- level security, which newer projects turn on by themselves.
alter table public.users  disable row level security;
alter table public.scores disable row level security;
