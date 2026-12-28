// The Edge Function that sends the daily reminder, run in Node with a stand-in
// for Deno and the network.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { generateKeyPairSync, createPublicKey, verify } from 'node:crypto';

const source = await readFile(new URL('../../supabase/functions/daily-reminder/index.ts', import.meta.url), 'utf8');
const jwk = generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ format: 'jwk' });

let handler;
let env;
globalThis.Deno = { env: { get: name => env[name] }, serve: fn => { handler = fn; } };
await import(`data:text/javascript,${encodeURIComponent(source)}`);

/** Runs the function; `push` answers the push services. */
async function run({ endpoints = [], push = () => new Response(null, { status: 201 }), secrets = {} }) {
  env = {
    SUPABASE_URL: 'https://db.test', SUPABASE_SERVICE_ROLE_KEY: 'eyJservice',
    VAPID_PRIVATE_KEY: JSON.stringify(jwk), ...secrets,
  };
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, ...options });
    if (url.endsWith('/claim_due_reminders')) return Response.json(endpoints);
    if (url.startsWith('https://db.test/')) return new Response(null, { status: 204 });
    return push(url);
  };
  const res = await handler();
  return { status: res.status, body: await res.json(), calls };
}

test('sends an empty push signed with the VAPID key', async () => {
  const endpoint = 'https://web.push.apple.com/abc';
  const { body, calls } = await run({ endpoints: [endpoint] });
  assert.deepEqual(body, { sent: 1, removed: 0, failed: 0 });

  const push = calls.find(c => c.url === endpoint);
  assert.equal(push.method, 'POST');
  assert.equal(push.body, undefined);
  assert.equal(push.headers.TTL, '14400');

  const [, header, claims, signature, k] = push.headers.Authorization.match(/^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/);
  const decode = part => JSON.parse(Buffer.from(part, 'base64url'));
  assert.deepEqual(decode(header), { typ: 'JWT', alg: 'ES256' });
  const { aud, exp, sub } = decode(claims);
  assert.equal(aud, 'https://web.push.apple.com');
  assert.match(sub, /^https:/);
  const hours = (exp - Date.now() / 1000) / 3600;
  assert.ok(hours > 1 && hours < 24, `expires in ${hours} hours`);

  // The signature checks out against the key sent along with it
  const raw = Buffer.from(k, 'base64url');
  assert.equal(raw.length, 65);
  const publicKey = createPublicKey({ format: 'jwk', key: {
    kty: 'EC', crv: 'P-256', x: raw.subarray(1, 33).toString('base64url'), y: raw.subarray(33).toString('base64url'),
  } });
  assert.ok(verify('sha256', Buffer.from(`${header}.${claims}`), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url')));
});

test('forgets devices that are gone and carries on after a failure', async t => {
  t.mock.method(console, 'error', () => {});
  const statuses = { gone: 410, down: 500, fine: 201 };
  const { body, calls } = await run({
    endpoints: Object.keys(statuses).map(name => `https://fcm.googleapis.com/${name}`),
    push: url => new Response(null, { status: statuses[url.split('/').pop()] }),
  });
  assert.deepEqual(body, { sent: 1, removed: 1, failed: 1 });
  const deleted = calls.filter(c => c.url.endsWith('/delete_push_subscription'));
  assert.deepEqual(deleted.map(c => JSON.parse(c.body)), [{ p_endpoint: 'https://fcm.googleapis.com/gone' }]);
});

test('a missing secret claims nothing', async t => {
  t.mock.method(console, 'error', () => {});
  const { status, calls } = await run({ endpoints: ['https://fcm.googleapis.com/x'], secrets: { VAPID_PRIVATE_KEY: undefined } });
  assert.equal(status, 500);
  assert.deepEqual(calls, []);
});

test('uses the newer secret key when the project has one', async () => {
  const { calls } = await run({ secrets: { SUPABASE_SECRET_KEYS: '{"default":"sb_secret_x"}' } });
  assert.equal(calls[0].headers.apikey, 'sb_secret_x');
  assert.equal(calls[0].headers.Authorization, undefined);
});
