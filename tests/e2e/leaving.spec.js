// @ts-check
// Leaving the game at awkward moments: right after an answer, or past midnight.

const { test, expect } = require('@playwright/test');
const { TODAY, DAY, PATTERN, pageErrors, setUp } = require('./helpers');

test.afterEach(() => {
  expect(pageErrors.splice(0)).toEqual([]);
});

const TOMORROW     = '2026-03-11';
const NEXT_MORNING = new Date('2026-03-11T08:00:00Z');
const TWO_DAYS     = { [TODAY]: DAY, [TOMORROW]: { ...DAY, date: TOMORROW } };
const ALL_BUT_ONE  = { [`quizle_answers_${TODAY}`]: JSON.stringify([[true, true, true], [true, true, true], [true, true]]) };
const FINISHED     = { [`quizle_answers_${TODAY}`]: JSON.stringify(PATTERN), [`quizle_finished_${TODAY}`]: '1' };

const question = (ci, qi) => DAY.categories[ci].questions[qi].q;
const answers  = page => page.evaluate(day => JSON.parse(localStorage.getItem(`quizle_answers_${day}`) || '[]'), TODAY);

/** The page comes back to the front the next morning. */
async function nextMorning(page) {
  await page.clock.setFixedTime(NEXT_MORNING);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
}

// ── Right after an answer ─────────────────────────────────

test('closing the page right after the last answer still finishes the quiz', async ({ page }) => {
  await setUp(page, { storage: ALL_BUT_ONE });
  await page.goto('/');
  await page.locator('#btnStartQuiz').click();
  await expect(page.locator('#questionText')).toHaveText(question(2, 2));
  await page.locator('#opt_0').click();
  await page.reload();
  await expect(page.locator('#resultsScore')).toHaveText('9 / 9');
  await expect(page.locator('#streakCount')).toHaveText('1');
});

test('a quiz left with every answer but not finished opens on its results', async ({ page }) => {
  await setUp(page, { storage: { [`quizle_answers_${TODAY}`]: JSON.stringify(PATTERN) } });
  await page.goto('/');
  await expect(page.locator('#resultsScore')).toHaveText('6 / 9');
  await expect(page.locator('#streakCount')).toHaveText('1');
});

test('going home right after an answer neither repeats nor skips a question', async ({ page }) => {
  await setUp(page);
  await page.goto('/');
  await page.locator('#btnStartQuiz').click();
  await page.locator('#opt_0').click();
  await page.locator('.logo-text').click();
  await page.locator('#btnStartQuiz').click();
  // At once: waiting would let the first answer's timer hide a repeated question
  expect(await page.locator('#questionText').textContent()).toBe(question(0, 1));

  // That timer must not move the second question on
  await page.waitForTimeout(1800);
  await expect(page.locator('#questionText')).toHaveText(question(0, 1));
  await page.locator('#opt_0').click();
  await expect(page.locator('#questionText')).toHaveText(question(0, 2));
  expect(await answers(page)).toEqual([[true, false], [], []]);
});

test('statistics opened right after an answer lead back to the next question', async ({ page }) => {
  await setUp(page);
  await page.goto('/');
  await page.locator('#btnStartQuiz').click();
  await page.locator('#opt_0').click();
  await page.locator('#statsBtn').click();
  await page.waitForTimeout(1800);
  await expect(page.locator('#screenStats')).toBeVisible();
  await page.locator('#statsBackBtn').click();
  await expect(page.locator('#questionText')).toHaveText(question(0, 1));
  await expect(page.locator('#opt_0')).toBeEnabled();
});

test('statistics opened right after the last answer stay, and lead back to the results', async ({ page }) => {
  await setUp(page, { storage: ALL_BUT_ONE });
  await page.goto('/');
  await page.locator('#btnStartQuiz').click();
  await page.locator('#opt_0').click();
  await page.locator('#statsBtn').click();
  await page.waitForTimeout(1800);
  await expect(page.locator('#screenStats')).toBeVisible();
  await page.locator('#statsBackBtn').click();
  await expect(page.locator('#resultsScore')).toHaveText('9 / 9');
});

// ── Past midnight ─────────────────────────────────────────

test("coming back the next morning opens the new day's quiz", async ({ page }) => {
  await setUp(page, { questions: TWO_DAYS });
  await page.goto('/');
  await expect(page.locator('#introDate')).toHaveText('Mar 10, 2026');
  await nextMorning(page);
  await expect(page.locator('#introDate')).toHaveText('Mar 11, 2026');
});

test("Start plays the new day's quiz on a page open since yesterday", async ({ page }) => {
  await setUp(page, { questions: TWO_DAYS });
  await page.goto('/');
  await expect(page.locator('#introDate')).toHaveText('Mar 10, 2026');
  await page.clock.setFixedTime(NEXT_MORNING);
  await page.locator('#btnStartQuiz').click();
  await expect(page.locator('#introDate')).toHaveText('Mar 11, 2026');
  await page.locator('#btnStartQuiz').click();
  await page.locator('#opt_0').click();
  expect(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('quizle_answers_'))))
    .toEqual([`quizle_answers_${TOMORROW}`]);
});

test('a game under way at midnight can be finished', async ({ page }) => {
  await setUp(page, { questions: TWO_DAYS, storage: ALL_BUT_ONE });
  await page.goto('/');
  await page.locator('#btnStartQuiz').click();
  await nextMorning(page);
  await page.waitForTimeout(500); // time for a reload that must not happen
  await page.locator('#opt_0').click();
  await expect(page.locator('#resultsScore')).toHaveText('9 / 9');
});

test('yesterday\'s results give way to the new quiz only once the score is saved', async ({ page }) => {
  await setUp(page, { questions: TWO_DAYS, storage: FINISHED });
  await page.goto('/');
  await nextMorning(page);
  await expect(page.locator('#nextQuiz')).toHaveText('A new quiz is ready!');
  await page.waitForTimeout(500);
  await expect(page.locator('#screenResults')).toBeVisible();

  await page.evaluate(day => localStorage.setItem(`quizle_saved_${day}`, '1'), TODAY);
  await nextMorning(page);
  await expect(page.locator('#introDate')).toHaveText('Mar 11, 2026');
});

test("tapping the reminder opens today's quiz over yesterday's results", async ({ page }) => {
  await setUp(page, { questions: TWO_DAYS, storage: FINISHED });
  await page.goto('/');
  await expect(page.locator('#screenResults')).toBeVisible();
  await page.clock.setFixedTime(NEXT_MORNING);
  // What sw.js posts when the notification is tapped
  await page.evaluate(() => navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: 'open-today' })));
  await expect(page.locator('#introDate')).toHaveText('Mar 11, 2026');
});
