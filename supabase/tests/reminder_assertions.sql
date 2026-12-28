-- Assertions for 20261228000000_daily_reminder.sql, run after it.
-- Each raises an exception when it fails. Changes are rolled back at the end.

begin;

do $$
declare
  winter_20 constant timestamptz := '2027-01-15 18:00+00';  -- 20:00 in Athens
  summer_20 constant timestamptz := '2027-07-15 17:00+00';  -- 20:00 in Athens
  idle   constant text := 'https://fcm.googleapis.com/fcm/send/idle';
  played constant text := 'https://web.push.apple.com/played';
  scored constant text := 'https://updates.push.services.mozilla.com/wpush/v2/scored';
  ann_id text;
  got    text[];
  bad    text;
begin
  select id::text into ann_id from public.users where username = 'Ann';
  execute format('insert into public.scores (user_id, score, played_at) select id, 5, %L from public.users where username = ''Ann''', '2027-01-15');

  set local role anon;
  perform public.save_push_subscription(idle);
  perform public.save_push_subscription(played, null, '2027-01-15');
  perform public.save_push_subscription(scored, ann_id);
  -- Saving again keeps the last day played
  perform public.save_push_subscription(played);

  -- Only real push services
  foreach bad in array array['https://example.com/x', 'http://fcm.googleapis.com/x', 'https://evil.com/fcm.googleapis.com/',
                             'https://fcm.googleapis.com.evil.com/x', 'https://x@evil.com/.push.apple.com/', 'https://evilgoogle.com/x'] loop
    begin
      perform public.save_push_subscription(bad);
      raise exception 'accepted endpoint %', bad;
    exception when check_violation then null;
    end;
  end loop;

  -- The anon key can't read the devices or claim reminders
  begin
    perform * from public.push_subscriptions;
    raise exception 'anon can read push_subscriptions';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.claim_due_reminders();
    raise exception 'anon can claim reminders';
  exception when insufficient_privilege then null;
  end;

  set local role service_role;

  -- Nothing outside the 20:00 hour, in winter (17:00 UTC is 19:00) or summer (18:00 UTC is 21:00)
  select array_agg(e) into got from public.claim_due_reminders('2027-01-15 17:00+00') e;
  if got is not null then raise exception 'claimed at 19:00: %', got; end if;
  select array_agg(e) into got from public.claim_due_reminders('2027-07-15 18:00+00') e;
  if got is not null then raise exception 'claimed at 21:00: %', got; end if;

  -- At 20:00 only the device that hasn't played, and only once
  select array_agg(e) into got from public.claim_due_reminders(winter_20) e;
  if got is distinct from array[idle] then raise exception 'winter claim: %', got; end if;
  select array_agg(e) into got from public.claim_due_reminders(winter_20 + interval '5 minutes') e;
  if got is not null then raise exception 'claimed twice: %', got; end if;

  -- Another day: everyone again
  select array_agg(e order by e) into got from public.claim_due_reminders(summer_20) e;
  if got is distinct from array[idle, scored, played] then raise exception 'summer claim: %', got; end if;

  -- Test window: every call, at any time, without a duplicate at 20:00
  reset role;
  update public.push_subscriptions set test_until = '2027-01-20 18:30+00' where endpoint = played;
  set local role service_role;
  for i in 1..2 loop
    select array_agg(e) into got from public.claim_due_reminders('2027-01-20 10:00+00') e;
    if got is distinct from array[played] then raise exception 'test window: %', got; end if;
  end loop;
  select array_agg(e order by e) into got from public.claim_due_reminders('2027-01-20 18:00+00') e;
  if got is distinct from array[idle, scored, played] then raise exception 'test window at 20:00: %', got; end if;
  select array_agg(e) into got from public.claim_due_reminders('2027-01-21 10:00+00') e;
  if got is not null then raise exception 'test window did not close: %', got; end if;

  -- Turning it off
  set local role anon;
  perform public.delete_push_subscription(idle);
  reset role;
  if exists (select 1 from public.push_subscriptions where endpoint = idle) then
    raise exception 'subscription not deleted';
  end if;

  raise notice 'reminder assertions passed';
end
$$;

rollback;
