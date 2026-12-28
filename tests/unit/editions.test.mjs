import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveEditions, trophyFor, DEFAULT_SETTINGS } from '../../js/editions.js';

test('no edition on an ordinary day', () => {
  const e = resolveEditions('2026-03-10', '');
  assert.deepEqual(e.active, []);
  assert.deepEqual(e.settings, DEFAULT_SETTINGS);
  assert.equal(e.questionsDate, null);
  assert.equal(e.preview, false);
});

test('100-day edition on its date, and as a preview elsewhere', () => {
  const onDay = resolveEditions('2026-07-04', '');
  assert.ok(onDay.isActive('100day'));
  assert.equal(onDay.questionsDate, '2026-07-04');
  assert.equal(onDay.settings.compact, true);
  assert.equal(onDay.preview, false);

  const preview = resolveEditions('2026-03-10', '?edition100day=1&reset=1');
  assert.ok(preview.isActive('100day'));
  assert.equal(preview.preview, true);
});

test('editions combine in order', () => {
  const editions = [
    { id: 'a', from: '2026-03-01', to: '2026-03-31', previewParam: 'a', settings: { hit: '⚽', compact: true } },
    { id: 'b', from: '2026-03-10', to: '2026-03-10', previewParam: 'b', settings: { hit: '🎄' } },
  ];
  const both = resolveEditions('2026-03-10', '', editions);
  assert.equal(both.settings.compact, true);
  assert.equal(both.settings.hit, '🎄');
  assert.equal(both.settings.miss, DEFAULT_SETTINGS.miss);
  assert.ok(!resolveEditions('2026-03-11', '', editions).isActive('b'));
  // A skin that keeps the day's questions is never a no-save preview
  assert.equal(resolveEditions('2026-03-11', '?b=1', editions).preview, false);
});

test('trophyFor', () => {
  const t = DEFAULT_SETTINGS.trophies;
  assert.equal(trophyFor(1, t), '◆');
  assert.equal(trophyFor(7 / 9, t), '◈');
  assert.equal(trophyFor(4 / 9, t), '◇');
  assert.equal(trophyFor(3 / 9, t), '○');
});
