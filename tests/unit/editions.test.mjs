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

test('World Cup skin for its whole date range, never a no-save preview', () => {
  assert.ok(resolveEditions('2026-07-13').isActive('worldcup'));
  assert.ok(resolveEditions('2026-07-20').isActive('worldcup'));
  assert.ok(!resolveEditions('2026-07-21').isActive('worldcup'));
  const forced = resolveEditions('2026-03-10', '?worldcup=1');
  assert.ok(forced.isActive('worldcup'));
  assert.equal(forced.preview, false);
  assert.equal(forced.settings.hit, '⚽');
});

test('editions combine in order', () => {
  const both = resolveEditions('2026-03-10', '?edition100day=1&worldcup=1');
  assert.equal(both.settings.compact, true);
  assert.equal(both.settings.hit, '⚽');
  assert.equal(both.settings.shareTitle, '🎉 Quizle · 100 Day Edition');
});

test('trophyFor', () => {
  const t = DEFAULT_SETTINGS.trophies;
  assert.equal(trophyFor(1, t), '◆');
  assert.equal(trophyFor(7 / 9, t), '◈');
  assert.equal(trophyFor(4 / 9, t), '◇');
  assert.equal(trophyFor(3 / 9, t), '○');
});
