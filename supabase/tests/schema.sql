-- Test-only stand-in for the production schema, built from what the app
-- reads and writes (the real tables live in Supabase and are not in git).
-- psql variables pick the column types, so the migration is tested with
-- both likely shapes: :id_type (uuid | bigint, with :id_column its full
-- column definition) and :date_type (date | text).

drop schema if exists public cascade;
create schema public;

do $$ begin
  create role anon nologin;
exception when duplicate_object then null; end $$;
do $$ begin
  create role authenticated nologin;
exception when duplicate_object then null; end $$;
do $$ begin
  create role service_role nologin;
exception when duplicate_object then null; end $$;
grant usage on schema public to anon, authenticated, service_role;

create extension if not exists pgcrypto;

create table public.users (
  id                  :id_column,
  username            text not null,
  username_normalized text not null unique,
  pin_hash            text not null,
  created_at          timestamptz default now(),
  streak              integer default 0,
  streak_last         :date_type
);

create table public.scores (
  id        bigint generated always as identity primary key,
  user_id   :id_type not null references public.users (id),
  score     integer not null,
  played_at :date_type not null
);

-- Supabase's default: the API roles get every privilege on new tables.
grant all on public.users, public.scores to anon, authenticated;
