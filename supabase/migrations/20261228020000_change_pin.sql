-- ─────────────────────────────────────────────────────────────────
-- Change PIN (settings → Change PIN)
--
-- The publishable key can't write pin_hash, so changing a PIN goes through
-- change_pin(). It checks the current PIN with check_pin(), which means the
-- same answers and the same lock: 5 wrong PINs in a row block it, and signing
-- in, for 15 minutes.
--
-- Safe to run more than once. Run it in the Supabase SQL editor right before
-- deploying the app version that has "Change PIN".
-- ─────────────────────────────────────────────────────────────────

create or replace function public.change_pin(p_username_normalized text, p_pin_hash text, p_new_pin_hash text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  if p_new_pin_hash is null or p_new_pin_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'The new PIN must be a SHA-256 hash';
  end if;
  result := public.check_pin(p_username_normalized, p_pin_hash);
  if (result ->> 'ok')::boolean then
    update public.users set pin_hash = p_new_pin_hash
    where username_normalized = p_username_normalized;
  end if;
  return result;
end
$$;

revoke execute on function public.change_pin(text, text, text) from public;
grant  execute on function public.change_pin(text, text, text) to anon, authenticated;

-- Make the new function visible to the API right away.
notify pgrst, 'reload schema';
