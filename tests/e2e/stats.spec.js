// @ts-check
// Statistics screen: this device's days, plus scores saved from other
// devices for signed-in players (mocked Supabase).

const { test, expect } = require('@playwright/test');
const { TODAY, DAY, PATTERN, pageErrors, setUp } = require('./helpers');

test.afterEach(() => {
  expect(pageErrors.splice(0)).toEqual([]);
});

const T = true, F = false;
const dayFile = (date, names) => ({
  date,
  categories: names.map(name => ({ name, emoji: '❓', questions: [0, 1, 2].map(i => ({ q: `${name} ${i}`, options: ['a', 'b', 'c', 'd'], answer: 0 })) })),
});
const QUESTIONS = {
  [TODAY]: DAY, // Geography, Music, Science
  '2026-03-09': dayFile('2026-03-09', ['Geography', 'Art', 'Music']),
  '2026-03-08': dayFile('2026-03-08', ['Science', 'History', 'Geography']),
};

// Scores 5, 4 and 6 (today). Per category: Geography 6/9, Science 4/6,
// Music 4/6, Art 1/3, History 0/3.
const PLAYED = {
  'quizle_answers_2026-03-08': JSON.stringify([[T, T, T], [F, F, F], [T, T, F]]),
  'quizle_finished_2026-03-08': '1',
  'quizle_answers_2026-03-09': JSON.stringify([[T, T, F], [F, T, F], [T, F, F]]),
  'quizle_finished_2026-03-09': '1',
  [`quizle_answers_${TODAY}`]: JSON.stringify(PATTERN),
  [`quizle_finished_${TODAY}`]: '1',
  quizle_streak: '3',
  quizle_streak_last: TODAY,
};

const statNums = page => page.locator('#statsBody .stat-num');
const bars     = page => page.locator('#statsBody .dist-bar');

test('stats from this device: totals, distribution, streaks and categories', async ({ page }) => {
  await setUp(page, { questions: QUESTIONS, storage: PLAYED });
  await page.goto('/');
  await expect(page.locator('#screenResults')).toBeVisible();
  await page.locator('#btnStats').click();

  await expect(page.locator('#screenStats h1')).toBeFocused();
  await expect(statNums(page)).toHaveText(['3', '5.0/9', '3', '3']);
  await expect(bars(page)).toHaveText(['0', '0', '0', '0', '1', '1', '1', '0', '0', '0']);
  await expect(page.locator('#statsBody .dist-bar--today')).toHaveText('1');
  await expect(page.locator('#statsBody .dist-row').nth(6)).toHaveAttribute('aria-label', '6 right: 1 game (today)');

  // Geography wins the 67% tie with more questions; History is last
  await expect(page.locator('.cat-card--best .cat-card-name')).toHaveText('Geography');
  await expect(page.locator('.cat-card--best .cat-card-pct')).toHaveText('67% · 6 of 9 right');
  await expect(page.locator('.cat-card--worst .cat-card-name')).toHaveText('History');
  await expect(page.locator('.stats-note')).toHaveText('Categories count games played on this device.');

  // Category names of older days are remembered after the first visit
  const cached = await page.evaluate(() => JSON.parse(localStorage.getItem('quizle_day_categories') || '{}'));
  expect(Object.keys(cached).sort()).toEqual(['2026-03-08', '2026-03-09', TODAY]);

  // Back returns to the results
  await page.locator('#statsBackBtn').click();
  await expect(page.locator('#screenResults')).toBeVisible();
});

test('signed in: scores saved on other devices count too', async ({ page }) => {
  const supabase = {
    calls: [],
    rest: {
      'GET scores': () => [{ score: 9, played_at: '2026-03-05' }, { score: 7, played_at: '2026-03-09' }],
      'GET users':  () => [{ streak: 3, streak_last: TODAY }],
    },
  };
  await setUp(page, {
    questions: QUESTIONS,
    storage: { ...PLAYED, quizle_user: JSON.stringify({ id: 'u2', username: 'bob' }) },
    supabase,
  });
  await page.goto('/');
  await page.locator('#statsBtn').click();

  // 03-05 from Supabase only; 03-09 uses the saved 7 instead of this device's 4
  await expect(statNums(page)).toHaveText(['4', '6.8/9', '3', '3']);
  await expect(page.locator('.stats-note')).toContainText('signed in as bob');
  const scoresCall = supabase.calls.find(c => c.rest === 'GET scores');
  expect(scoresCall?.url).toContain('user_id=eq.u2');
});

test('signed in but Supabase fails: this device only, with a note', async ({ page }) => {
  await setUp(page, {
    questions: QUESTIONS,
    storage: { ...PLAYED, quizle_user: JSON.stringify({ id: 'u2', username: 'bob' }) },
    supabase: { rest: {} },
  });
  await page.goto('/');
  await page.locator('#statsBtn').click();
  await expect(statNums(page)).toHaveText(['3', '5.0/9', '3', '3']);
  await expect(page.locator('.stats-note')).toHaveText("Couldn't load scores saved on other devices. Showing this device only.");
});

test('before the first game the screen says so, and back returns to the intro', async ({ page }) => {
  await setUp(page);
  await page.goto('/');
  await expect(page.locator('#screenIntro')).toBeVisible();
  await page.locator('#statsBtn').click();
  await expect(page.locator('#statsBody')).toHaveText('Play your first quiz to see your statistics.');
  await page.locator('#statsBackBtn').click();
  await expect(page.locator('#screenIntro')).toBeVisible();
});

test('finishing a game remembers its category names', async ({ page }) => {
  await setUp(page, { storage: { [`quizle_answers_${TODAY}`]: JSON.stringify([[T, T, T], [T, T, T], [T, T]]) } });
  await page.goto('/');
  await page.locator('#btnStartQuiz').click();
  await page.locator('#opt_0').click();
  await expect(page.locator('#screenResults')).toBeVisible({ timeout: 5000 });
  const cached = await page.evaluate(() => JSON.parse(localStorage.getItem('quizle_day_categories') || '{}'));
  expect(cached[TODAY]).toEqual(['Geography', 'Music', 'Science']);
});
