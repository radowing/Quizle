import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildShareText } from '../../js/share.js';
import { resolveEditions } from '../../js/editions.js';

const T = true, F = false;
const categories = [
  { name: 'Geography', emoji: '🌍' },
  { name: 'Music', emoji: '🎵' },
  { name: 'Science', emoji: '🔬' },
];
const answers = [[T, F, T], [T, T, T], [F, F, T]];
const base = { categories, answers, dateLabel: 'Mar 10, 2026', totalQ: 9, qPerCat: 3, crossDevice: false };
const settings = day => resolveEditions(day).settings;

test('standard share text', () => {
  assert.equal(buildShareText({ ...base, settings: settings('2026-03-10') }), [
    '🧩 Quizle – Mar 10, 2026', '',
    '🌍 Geography', '🟩🟥🟩', '',
    '🎵 Music', '🟩🟩🟩', '',
    '🔬 Science', '🟥🟥🟩', '',
    'Score: 6/9',
    'Play at quizle.me',
  ].join('\n'));
});

test('World Cup share text uses football emoji and counts hat-tricks', () => {
  const text = buildShareText({ ...base, settings: settings('2026-07-15') });
  assert.match(text, /^🌍 Geography\n⚽🧤⚽$/m);
  assert.match(text, /\nHat-tricks: 🎩\nScore: 6\/9\n/);
});

test('cross-device share text has no per-question rows', () => {
  assert.equal(buildShareText({ ...base, crossDevice: true, settings: settings('2026-03-10') }), [
    '🧩 Quizle – Mar 10, 2026', '',
    '🌍 Geography', '🎵 Music', '🔬 Science', '',
    'Score: 6/9',
    '📱 Played on another device',
    'Play at quizle.me',
  ].join('\n'));
});

test('compact (100-day) share text puts three categories per line', () => {
  const cats = Array.from({ length: 4 }, (_, i) => ({ name: `C${i}`, emoji: ['🧠', '📜', '🔬', '🌍'][i] }));
  const s = settings('2026-07-04');
  assert.equal(buildShareText({ ...base, categories: cats, answers: [[T], [F], [T], [T]], totalQ: 4, qPerCat: 1, settings: s }), [
    '🎉 Quizle · 100 Day Edition – Mar 10, 2026', '',
    '🧠🟩  📜🟥  🔬🟩',
    '🌍🟩', '',
    'Score: 3/4',
    'Play at quizle.me',
  ].join('\n'));
  assert.match(buildShareText({ ...base, categories: cats, answers: [[T], [F], [T], [T]], totalQ: 4, qPerCat: 1, crossDevice: true, settings: s }),
    /🧠⬛ {2}📜⬛ {2}🔬⬛\n🌍⬛\n\nScore: 3\/4\n📱 Played on another device/);
});
