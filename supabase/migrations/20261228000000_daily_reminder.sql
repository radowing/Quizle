-- ─────────────────────────────────────────────────────────────────
-- Daily reminder (push notifications)
--
-- Devices that turn on "Daily reminder" in the settings are kept in
-- push_subscriptions. At 20:00 Europe/Athens a scheduled job calls the
-- daily-reminder Edge Function (supabase/functions/), which takes the
-- devices that are due from claim_due_reminders() and notifies them.
--
-- A device is due once a day, during the 20:00 hour, unless it has finished
-- today's quiz or its signed-in player has a score for today. The claim marks
-- the device as reminded, so calling the function more often, or at another
-- time, sends nothing extra.
--
-- To test on real devices, open a test window in the SQL editor:
--   update public.push_subscriptions set test_until = now() + interval '1 hour';
-- Until then every call of the Edge Function notifies those devices, whatever
-- the time and whether they have played or not.
--
-- The anon key can't read the table. The functions it may call need the
-- device's own endpoint, a long random URL that only that device knows.
--
-- Safe to run more than once. Run it in the Supabase SQL editor.
-- ─────────────────────────────────────────────────────────────────

create table if not exists public.push_subscriptions (
  -- Only the browsers' own push services, so the Edge Function can't be made
  -- to call anything else
  endpoint      text primary key check (
    length(endpoint) <= 2000 and
    endpoint ~ '^https://(([a-z0-9-]+\.)+(googleapis|google)\.com|([a-z0-9-]+\.)+push\.services\.mozilla\.com|([a-z0-9-]+\.)+push\.apple\.com|([a-z0-9-]+\.)+notify\.windows\.com)/'
  ),
  user_id       text check (length(user_id) <= 64),  -- users.id of the signed-in player, if any
  last_played   date,
  last_reminded date,
  test_until    timestamptz,
  created_at    timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;

-- ── Called by the app ────────────────────────────────────────────
-- Adds the device, or updates who is signed in and the last day played.
create or replace function public.save_push_subscription(
  p_endpoint    text,
  p_user_id     text default null,
  p_last_played date default null
)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  insert into public.push_subscriptions as p (endpoint, user_id, last_played)
  values (p_endpoint, p_user_id, p_last_played)
  on conflict (endpoint) do update
  set user_id     = excluded.user_id,
      last_played = greatest(p.last_played, excluded.last_played)
$$;

create or replace function public.delete_push_subscription(p_endpoint text)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  delete from public.push_subscriptions where endpoint = p_endpoint
$$;

-- ── Called by the Edge Function ──────────────────────────────────
-- The endpoints to notify now, marked as reminded for today.
create or replace function public.claim_due_reminders(p_now timestamptz default now())
returns setof text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  athens timestamp := p_now at time zone 'Europe/Athens';
  today  date      := athens::date;
begin
  return query
    select p.endpoint from public.push_subscriptions p where p.test_until > p_now;
  if extract(hour from athens) <> 20 then
    return;
  end if;
  return query
    update public.push_subscriptions p
    set last_reminded = today
    where (p.test_until > p_now) is not true  -- already returned above
      and p.last_reminded is distinct from today
      and p.last_played is distinct from today
      and not exists (
        select 1 from public.scores s
        where s.user_id::text = p.user_id and s.played_at::date = today
      )
    returning p.endpoint;
end
$$;

revoke all on function public.save_push_subscription(text, text, date) from public;
revoke all on function public.delete_push_subscription(text)           from public;
revoke all on function public.claim_due_reminders(timestamptz)         from public, anon, authenticated;
grant execute on function public.save_push_subscription(text, text, date) to anon, authenticated, service_role;
grant execute on function public.delete_push_subscription(text)           to anon, authenticated, service_role;
grant execute on function public.claim_due_reminders(timestamptz)         to service_role;

-- ── Schedule ─────────────────────────────────────────────────────
-- pg_cron runs in UTC: 20:00 in Athens is 17:00 in summer and 18:00 in
-- winter. It runs at both, and claim_due_reminders() ignores the wrong one.
-- Skipped where pg_cron doesn't exist (the local tests). The key is the
-- public anon key from js/config.js: change it here too if it ever changes.
do $$
begin
  if not exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    raise notice 'pg_cron is not available: the reminder was not scheduled.';
    return;
  end if;
  create extension if not exists pg_cron;
  create extension if not exists pg_net;
  perform cron.schedule('daily-reminder', '0 17,18 * * *', $job$
    select net.http_post(
      url     := 'https://hdoikttjsbdtnbsinyxb.supabase.co/functions/v1/daily-reminder',
      headers := '{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imhkb2lrdHRqc2JkdG5ic2lueXhiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ0NDM0ODAsImV4cCI6MjA5MDAxOTQ4MH0.gyaxk7C9KwhB1VO2dXvp83d7w0ai2vs5q0dde6HD160"}'::jsonb,
      body    := '{}'::jsonb,
      timeout_milliseconds := 30000
    )
  $job$);
end
$$;

-- Make the new functions visible to the API right away.
notify pgrst, 'reload schema';
