-- Assertions for 20261223000000_protect_pins.sql, run after it.
-- Each raises an exception when it fails. Changes are rolled back at the end.

begin;

do $$
declare
  ann_id text;
  r      jsonb;
  n      bigint;
begin
  select id::text into ann_id from public.users where username = 'Ann';

  set local role anon;

  -- pin_hash and the lock columns are not readable; public columns are
  begin
    perform pin_hash from public.users limit 1;
    raise exception 'anon can read pin_hash';
  exception when insufficient_privilege then null;
  end;
  begin
    perform pin_failures from public.users limit 1;
    raise exception 'anon can read pin_failures';
  exception when insufficient_privilege then null;
  end;
  perform id, username, username_normalized, created_at, streak, streak_last from public.users;

  -- Nobody can change someone else's PIN or name, or delete a player
  begin
    update public.users set pin_hash = 'hacked' where id::text = ann_id;
    raise exception 'anon can update pin_hash';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.users set username = 'hacked' where id::text = ann_id;
    raise exception 'anon can update username';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.users where id::text = ann_id;
    raise exception 'anon can delete users';
  exception when insufficient_privilege then null;
  end;

  -- Streaks can still be updated, players registered and scores inserted
  update public.users set streak = 3, streak_last = streak_last where id::text = ann_id;
  insert into public.users (username, username_normalized, pin_hash, created_at)
  values ('Newbie', 'newbie', 'h', now());
  begin
    insert into public.users (username, username_normalized, pin_hash, pin_failures)
    values ('Sneaky', 'sneaky', 'h', 0);
    raise exception 'anon can set pin_failures';
  exception when insufficient_privilege then null;
  end;

  -- Scores can be read and inserted, not changed or deleted
  perform * from public.scores limit 1;
  begin
    update public.scores set score = 0;
    raise exception 'anon can update scores';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.scores;
    raise exception 'anon can delete scores';
  exception when insufficient_privilege then null;
  end;

  -- The leaderboard functions still work for anon
  perform * from public.daily_leaderboard((now() at time zone 'Europe/Athens')::date);
  perform * from public.active_users(30, (now() at time zone 'Europe/Athens')::date);

  -- check_pin: right PIN, wrong PIN, unknown player (seeded pin_hash is 'x')
  r := public.check_pin('ann', 'x');
  if not (r->>'ok')::boolean or r->>'id' <> ann_id or r->>'username' <> 'Ann' then
    raise exception 'right PIN rejected: %', r;
  end if;
  r := public.check_pin('nobody', 'x');
  if (r->>'ok')::boolean or r ? 'locked_until' then raise exception 'unknown player: %', r; end if;

  -- 4 wrong PINs: not locked yet; the 5th locks, and then even the right PIN fails
  for i in 1..4 loop
    r := public.check_pin('ann', 'wrong');
    if (r->>'ok')::boolean or r ? 'locked_until' then raise exception 'wrong PIN %: %', i, r; end if;
  end loop;
  r := public.check_pin('ann', 'wrong');
  if (r->>'ok')::boolean or not r ? 'locked_until' then raise exception '5th wrong PIN did not lock: %', r; end if;
  r := public.check_pin('ann', 'x');
  if (r->>'ok')::boolean or not r ? 'locked_until' then raise exception 'locked account accepted the PIN: %', r; end if;

  -- A right PIN resets the failure count
  reset role;
  update public.users set pin_locked_until = now() - interval '1 second' where id::text = ann_id;
  set local role anon;
  r := public.check_pin('ann', 'wrong');
  r := public.check_pin('ann', 'x');
  if not (r->>'ok')::boolean then raise exception 'right PIN rejected after the lock ended: %', r; end if;
  reset role;
  select pin_failures into n from public.users where id::text = ann_id;
  if n <> 0 then raise exception 'failure count not reset: %', n; end if;

  raise notice 'PIN assertions passed';
end
$$;

rollback;
