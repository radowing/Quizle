-- ─────────────────────────────────────────────────────────────────
-- Protect PINs (Phase 6, light version)
--
-- Until now the anon key could read users.pin_hash (unsalted SHA-256 of a
-- 4-digit PIN, so effectively the PIN itself) and could update any column
-- of any user, so anyone could set a new PIN on someone else's account.
--
-- After this migration:
--   * pin_hash can no longer be read or changed with the anon key;
--   * the PIN is checked in the database by check_pin(), which locks a
--     player's sign-in for 15 minutes after 5 wrong PINs in a row;
--   * of users, the anon key may read only the public columns, insert new
--     players and update streaks; it can no longer update or delete scores.
--
-- Stored hashes and the browser's PIN hashing stay the same, so nobody has
-- to enter their PIN again and signed-in players stay signed in.
-- Players are trusted: scores and streaks are still written by the browser.
--
-- Safe to run more than once. Run it in the Supabase SQL editor right
-- before deploying the app version that calls check_pin().
-- ─────────────────────────────────────────────────────────────────

alter table public.users add column if not exists pin_failures     integer not null default 0;
alter table public.users add column if not exists pin_locked_until timestamptz;

-- ── PIN check ────────────────────────────────────────────────────
-- Returns {"ok": true, "id": ..., "username": ...} for the right PIN,
-- {"ok": false} for a wrong PIN or unknown player, and
-- {"ok": false, "locked_until": ...} while sign-in is locked.
-- A wrong PIN returns instead of raising, so the failure count is kept.
create or replace function public.check_pin(p_username_normalized text, p_pin_hash text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  u public.users%rowtype;
  max_failures constant integer  := 5;
  lock_time    constant interval := interval '15 minutes';
begin
  select * into u
  from public.users
  where username_normalized = p_username_normalized
  for update;

  if not found then
    return jsonb_build_object('ok', false);
  end if;

  if u.pin_locked_until > now() then
    return jsonb_build_object('ok', false, 'locked_until', u.pin_locked_until);
  end if;

  if u.pin_hash = p_pin_hash then
    if u.pin_failures <> 0 or u.pin_locked_until is not null then
      update public.users set pin_failures = 0, pin_locked_until = null where id = u.id;
    end if;
    return jsonb_build_object('ok', true, 'id', u.id, 'username', u.username);
  end if;

  if u.pin_failures + 1 >= max_failures then
    update public.users
    set pin_failures = 0, pin_locked_until = now() + lock_time
    where id = u.id
    returning pin_locked_until into u.pin_locked_until;
    return jsonb_build_object('ok', false, 'locked_until', u.pin_locked_until);
  end if;

  update public.users set pin_failures = pin_failures + 1 where id = u.id;
  return jsonb_build_object('ok', false);
end
$$;

revoke execute on function public.check_pin(text, text) from public;
grant  execute on function public.check_pin(text, text) to anon, authenticated;

-- ── Table privileges for the anon key ────────────────────────────
-- Column-level grants: what is not listed here is not readable or
-- writable with the anon key. The leaderboard functions (SECURITY INVOKER)
-- need only users.id, users.username and scores.
revoke all on public.users from anon, authenticated;
grant select (id, username, username_normalized, created_at, streak, streak_last)
  on public.users to anon, authenticated;
grant insert (username, username_normalized, pin_hash, created_at)
  on public.users to anon, authenticated;
grant update (streak, streak_last)
  on public.users to anon, authenticated;

revoke all on public.scores from anon, authenticated;
grant select, insert on public.scores to anon, authenticated;

-- Make the new function visible to the API right away.
notify pgrst, 'reload schema';
