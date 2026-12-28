// Edge Function: sends the daily reminder to every device that is due.
// Called by the pg_cron job in supabase/migrations/20261228000000_daily_reminder.sql.
//
// The pushes carry no content (sw.js holds the text), so nothing has to be
// encrypted and no library is needed: each one is a POST signed with the
// app's VAPID key (RFC 8292).
//
// Secret: VAPID_PRIVATE_KEY, made by scripts/generate-vapid-keys.js. Its public
// half is VAPID_PUBLIC_KEY in js/config.js.
//
// Plain JavaScript without types, so tests/unit/daily-reminder.test.mjs can run it in Node.

const SUBJECT     = 'https://github.com/radowing/Quizle'; // who to contact about these pushes
const TTL_SECONDS = 4 * 3600;                             // undelivered by midnight: drop it

const base64url = bytes =>
  btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
const fromBase64url = text =>
  Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));

/** The Authorization header for one push service. */
async function vapidHeader(endpoint, jwk) {
  const encode   = value => base64url(new TextEncoder().encode(JSON.stringify(value)));
  const unsigned = `${encode({ typ: 'JWT', alg: 'ES256' })}.${encode({
    aud: new URL(endpoint).origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: SUBJECT,
  })}`;
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(unsigned));
  const publicKey = base64url([4, ...fromBase64url(jwk.x), ...fromBase64url(jwk.y)]);
  return `vapid t=${unsigned}.${base64url(signature)}, k=${publicKey}`;
}

/** Calls a database function with the project's secret key. */
async function rpc(name, args) {
  const key = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default
    || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const headers = { apikey: key, 'Content-Type': 'application/json' };
  if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`; // the older keys are JWTs
  const res = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/${name}`, {
    method: 'POST', headers, body: JSON.stringify(args),
  });
  if (!res.ok) throw new Error(`${name}: ${res.status} ${await res.text()}`);
  return res.status === 204 ? null : res.json();
}

async function sendReminder(endpoint, jwk) {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { TTL: String(TTL_SECONDS), Urgency: 'normal', Authorization: await vapidHeader(endpoint, jwk) },
  });
  if (res.ok) return 'sent';
  // The browser dropped the subscription: forget the device
  if (res.status === 404 || res.status === 410) {
    await rpc('delete_push_subscription', { p_endpoint: endpoint });
    return 'removed';
  }
  throw new Error(`${new URL(endpoint).host}: ${res.status} ${await res.text()}`);
}

Deno.serve(async () => {
  const counts = { sent: 0, removed: 0, failed: 0 };
  try {
    // Read the key first: a missing secret must not use up today's reminders
    const jwk       = JSON.parse(Deno.env.get('VAPID_PRIVATE_KEY'));
    const endpoints = await rpc('claim_due_reminders', {});
    for (const result of await Promise.allSettled(endpoints.map(e => sendReminder(e, jwk)))) {
      if (result.status === 'rejected') console.error('Push failed:', result.reason.message);
      counts[result.status === 'fulfilled' ? result.value : 'failed']++;
    }
  } catch (e) {
    console.error('Daily reminder failed:', e.message);
    return Response.json({ error: 'failed, see the function logs' }, { status: 500 });
  }
  return Response.json(counts);
});
