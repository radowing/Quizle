// Every icon the app asks for must exist in every pack: a missing one just
// shows as an empty space.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { AVAILABLE_PACKS, EMOJI_MAP } from '../../js/icons.js';

const { CATEGORIES } = createRequire(import.meta.url)('../../scripts/lib/categories.js');

const sprite   = name => readFileSync(new URL(`../../assets/packs/${name}.svg`, import.meta.url), 'utf8');
const ids      = svg => [...svg.matchAll(/<symbol id="([^"]+)"/g)].map(m => m[1]).sort();
const svgPacks = AVAILABLE_PACKS.filter(p => p !== 'emoji');

test('every pack has every icon', () => {
  const expected = [...Object.keys(EMOJI_MAP), 'back'].map(k => `icon-${k}`).sort();
  for (const pack of svgPacks) assert.deepEqual(ids(sprite(pack)), expected, pack);
});

test('every pack has a preview', () => {
  assert.deepEqual(ids(sprite('previews')), svgPacks.map(p => `pack-${p}`).sort());
});

test('the emoji pack and the share text use the same category emoji', () => {
  const emoji = new Set(Object.values(EMOJI_MAP));
  for (const c of CATEGORIES) assert.ok(emoji.has(c.emoji), `${c.name}: ${c.emoji}`);
});
