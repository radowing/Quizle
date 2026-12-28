#!/usr/bin/env node
// Makes the key pair that signs the daily reminder's push notifications.
// Usage: node scripts/generate-vapid-keys.js
//
// The public key goes in js/config.js (VAPID_PUBLIC_KEY) and the private one in
// the Supabase secret VAPID_PRIVATE_KEY, never in git. New keys turn the reminder
// off on every device that had it on.

'use strict';

const { generateKeyPairSync } = require('crypto');

const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const { kty, crv, x, y, d } = privateKey.export({ format: 'jwk' });
const publicKey = Buffer.concat([Buffer.from([4]), Buffer.from(x, 'base64url'), Buffer.from(y, 'base64url')]);

console.log(`VAPID_PUBLIC_KEY=${publicKey.toString('base64url')}`);
console.log(`VAPID_PRIVATE_KEY=${JSON.stringify({ kty, crv, x, y, d })}`);
