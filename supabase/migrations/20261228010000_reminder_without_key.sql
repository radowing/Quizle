-- ─────────────────────────────────────────────────────────────────
-- Daily reminder: call the Edge Function without a key
--
-- The job sent the project's old anon key, which Supabase is retiring, and
-- the publishable key that replaces it doesn't pass the functions' JWT check.
-- The daily-reminder function needs no key: claim_due_reminders() decides who
-- gets a reminder and when, so an extra call sends nothing.
--
-- BEFORE running this, turn off "Verify JWT" in the function's settings
-- (Edge Functions → daily-reminder → Details), or the calls are refused.
--
-- Safe to run more than once. Run it in the Supabase SQL editor.
-- ─────────────────────────────────────────────────────────────────

do $$
begin
  if not exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    raise notice 'pg_cron is not available: the reminder was not scheduled.';
    return;
  end if;
  -- Same name as before, so it replaces the old job
  perform cron.schedule('daily-reminder', '0 17,18 * * *', $job$
    select net.http_post(
      url     := 'https://hdoikttjsbdtnbsinyxb.supabase.co/functions/v1/daily-reminder',
      body    := '{}'::jsonb,
      timeout_milliseconds := 30000
    )
  $job$);
end
$$;
