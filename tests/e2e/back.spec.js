// @ts-check
// The browser's back, which is what the phone's back button does: one screen
// back at a time, and out of the app only from home.

const { test, expect } = require('@playwright/test');
const { TODAY, DAY, PATTERN, pageErrors, setUp } = require('./helpers');

test.afterEach(() => {
  expect(pageErrors.splice(0)).toEqual([]);
});

const FINISHED    = { [`quizle_answers_${TODAY}`]: JSON.stringify(PATTERN), [`quizle_finished_${TODAY}`]: '1' };
const ALL_BUT_ONE = { [`quizle_answers_${TODAY}`]: JSON.stringify([[true, true, true], [true, true, true], [true, true]]) };
const ANN         = { quizle_user: JSON.stringify({ id: 'u1', username: 'Ann' }) };
const OUTSIDE     = '/manifest.json'; // any other page
const RANKED      = [{ user_id: 'u1', username: 'Ann', score: 6, total: 6, rank: 1 }];

const supabase = () => ({
  rpc: {
    active_users: () => [{ user_id: 'u1', username: 'Ann' }, { user_id: 'u2', username: 'Bob' }],
    check_pin: () => ({ ok: true, id: 'u2', username: 'Bob' }),
    daily_leaderboard: () => RANKED,
    weekly_leaderboard: () => RANKED,
    past_week_winners: () => [{ week_num: 1, monday: '2026-03-02', sunday: '2026-03-08', winners: ['Ann'], top_total: 6 }],
  },
  rest: {
    'GET scores': () => [], 'POST scores': () => [], 'PATCH users': () => [],
    'GET users': () => [{ streak: 1, streak_last: '2026-03-09' }],
  },
});

/** Opens the app from another page, so that leaving it shows. */
async function open(page, storage = {}) {
  await setUp(page, { storage, supabase: supabase() });
  await page.goto(OUTSIDE);
  await page.goto('/');
  await expect(page.locator('#splash')).toHaveCount(0);
}

const screen = (page, name) => expect(page.locator(`#screen${name}`)).toBeVisible();

/** Home is the last stop: one more step back leaves the app. */
async function backLeaves(page) {
  await page.goBack();
  await expect(page).toHaveURL(OUTSIDE);
}

async function enterPin(page) {
  for (const i of [1, 2, 3, 4]) await page.locator(`#pinD${i}`).fill('1');
  await page.locator('#pinSubmitBtn').click();
}

test('from a game back to the start, with the progress kept', async ({ page }) => {
  await open(page);
  await page.locator('#btnStartQuiz').click();
  await page.locator('#opt_0').click();
  await page.goBack();
  await screen(page, 'Intro');
  await page.locator('#btnStartQuiz').click();
  await expect(page.locator('#questionText')).toHaveText(DAY.categories[0].questions[1].q);
  await page.goBack();
  await backLeaves(page);
});

test('from a past week, one step at a time', async ({ page }) => {
  await open(page, FINISHED);
  await page.locator('#leaderboardBtn').click();
  await page.locator('#lbTabWeek').click();
  await page.locator('#lbPastBtn').click();
  await page.locator('#lbPastBody .lb-week-item').click();
  await expect(page.locator('#lbPastTitle')).toHaveText('Week 1');

  await page.goBack();
  await expect(page.locator('#lbPastTitle')).toHaveText('Past Leaderboards');
  await expect(page.locator('#lbPastBody .lb-week-item')).toHaveCount(1);
  await page.goBack();
  await expect(page.locator('#lbMainView')).toBeVisible();
  await expect(page.locator('#lbTabWeek')).toHaveAttribute('aria-selected', 'true'); // the tab they left
  await page.goBack();
  await screen(page, 'Results');
  await backLeaves(page);
});

test('the arrows on the page take the same steps', async ({ page }) => {
  await open(page, FINISHED);
  await page.locator('#leaderboardBtn').click();
  await page.locator('#lbPastBtn').click();
  await page.locator('#lbPastBackBtn').click();
  await expect(page.locator('#lbMainView')).toBeVisible();
  await page.locator('#statsBtn').click();
  await page.locator('#statsBackBtn').click();
  await screen(page, 'Leaderboard');
  await page.locator('#lbBackBtn').click();
  await screen(page, 'Results');
  await backLeaves(page);
});

test('the results are home: back doesn\'t return to the finished game', async ({ page }) => {
  await open(page, ALL_BUT_ONE);
  await page.locator('#btnStartQuiz').click();
  await page.locator('#opt_0').click();
  await screen(page, 'Results');
  await page.goForward(); // the game's entry is still ahead, but there is no game
  await screen(page, 'Results');
  await expect(page.locator('#resultsScore')).toHaveText('9 / 9');
  await backLeaves(page);
});

test('the logo goes home in one step', async ({ page }) => {
  await open(page, FINISHED);
  await page.locator('#leaderboardBtn').click();
  await page.locator('#lbPastBtn').click();
  await page.locator('#statsBtn').click();
  await screen(page, 'Stats');
  await page.locator('.logo-text').click();
  await screen(page, 'Results');
  await backLeaves(page);
});

test('opening the screen that is already open adds no step', async ({ page }) => {
  await open(page);
  await page.locator('#statsBtn').click();
  await page.locator('#statsBtn').click();
  await page.locator('#statsBtn').click();
  await page.goBack();
  await screen(page, 'Intro');
});

test('signing in: from the PIN to the list and out, and never back into it once done', async ({ page }) => {
  await open(page, FINISHED);
  await page.locator('#btnSaveScore').click();
  await page.locator('#saveUserList .save-user-item', { hasText: 'Bob' }).click();
  await expect(page.locator('#pinD1')).toBeFocused();
  await page.goBack();
  await expect(page.locator('#saveUserList .save-user-item')).toHaveCount(2);
  await page.locator('#saveCreateBtn').click();
  await page.goBack();
  await expect(page.locator('#savePanelUsers')).toBeVisible();
  await page.goBack();
  await screen(page, 'Results');

  await page.locator('#btnSaveScore').click();
  await page.locator('#saveUserList .save-user-item', { hasText: 'Bob' }).click();
  await enterPin(page);
  await expect(page.locator('#saveDoneMsg')).toContainText('Score saved!');
  await page.locator('#saveDoneLbBtn').click();
  await screen(page, 'Leaderboard');
  await page.goBack();
  await screen(page, 'Results');
  await backLeaves(page);
});

test('switching player halfway ends at home', async ({ page }) => {
  await open(page, { ...ANN, ...ALL_BUT_ONE });
  await page.locator('#btnStartQuiz').click();
  await page.locator('#settingsBtn').click();
  await page.locator('#switchPlayerBtn').click();
  await page.locator('#saveUserList .save-user-item', { hasText: 'Bob' }).click();
  await enterPin(page);
  await expect(page.locator('#toast')).toHaveText('Playing as Bob');
  await screen(page, 'Intro');
  await backLeaves(page);
});

test('back closes the settings menu', async ({ page }) => {
  await open(page);
  await page.locator('#statsBtn').click();
  await page.locator('#settingsBtn').click();
  await expect(page.locator('#settingsMenu')).toBeVisible();
  await page.goBack(); // where the browser has no CloseWatcher, the screen changes too
  await expect(page.locator('#settingsMenu')).toBeHidden();
});

test('after a reload the page starts at home, with nothing left behind', async ({ page }) => {
  await open(page, FINISHED);
  await page.locator('#leaderboardBtn').click();
  await page.locator('#lbPastBtn').click();
  await expect(page.locator('#lbPastTitle')).toHaveText('Past Leaderboards');
  await page.reload();
  await screen(page, 'Results');
  await expect(page.locator('#splash')).toHaveCount(0);
  await screen(page, 'Results');
  await backLeaves(page);
});

test('back from the statistics when the questions failed to load', async ({ page }) => {
  await setUp(page, { questions: {} });
  await page.goto('/');
  await expect(page.locator('#loadingRetryBtn')).toBeVisible();
  await page.locator('#statsBtn').click();
  await page.goBack();
  await expect(page.locator('#loadingRetryBtn')).toBeVisible();
});
