// @ts-check
// The streak on this device and the one in the database, against a mocked Supabase.

const { test, expect } = require('@playwright/test');
const { TODAY, PATTERN, pageErrors, setUp } = require('./helpers');

test.afterEach(() => {
  expect(pageErrors.splice(0)).toEqual([]);
});

const FINISHED = {
  [`quizle_answers_${TODAY}`]: JSON.stringify(PATTERN),
  [`quizle_finished_${TODAY}`]: '1',
};
const ANN = { quizle_user: JSON.stringify({ id: 'u1', username: 'Ann' }) };

/** Accounts by id, { streak, streak_last } each. New players get the id "new". */
function supabaseMock(users = {}) {
  const idIn = url => url.searchParams.get('id')?.replace('eq.', '') ?? '';
  return {
    rpc: {
      active_users: () => [{ user_id: 'u1', username: 'Ann' }, { user_id: 'u2', username: 'Bob' }],
      check_pin: () => ({ ok: true, id: 'u2', username: 'Bob' }),
      daily_leaderboard: () => [],
      weekly_leaderboard: () => [],
    },
    rest: {
      'GET scores':  () => [],
      'POST scores': () => [],
      'GET users':   ({ url }) => (users[idIn(url)] ? [users[idIn(url)]] : []),
      'POST users':  () => {
        users.new = { streak: 0, streak_last: null };
        return [{ id: 'new', username: 'Newbie' }];
      },
      'PATCH users': ({ url, body }) => {
        Object.assign(users[idIn(url)], body);
        return [];
      },
    },
  };
}

async function register(page) {
  await page.locator('#saveCreateBtn').click();
  await page.locator('#regUsername').fill('Newbie');
  for (const i of [1, 2, 3, 4]) {
    await page.locator(`#regPinD${i}`).fill('1');
    await page.locator(`#regConD${i}`).fill('1');
  }
  await page.locator('#regSubmitBtn').click();
}

test('a new account keeps the streak played without one', async ({ page }) => {
  const users = {};
  await setUp(page, { storage: { ...FINISHED, quizle_streak: '10', quizle_streak_last: TODAY }, supabase: supabaseMock(users) });
  await page.goto('/');
  await page.locator('#btnSaveScore').click();
  await register(page);
  await expect(page.locator('#saveDoneMsg')).toContainText('Score saved!');
  await expect(page.locator('#streakCount')).toHaveText('10');
  await expect.poll(() => users).toEqual({ new: { streak: 10, streak_last: TODAY } });
});

test("a new account on another player's phone doesn't get their streak", async ({ page }) => {
  const users = { u1: { streak: 10, streak_last: '2026-03-09' } };
  await setUp(page, { storage: { ...ANN, quizle_streak: '10', quizle_streak_last: '2026-03-09' }, supabase: supabaseMock(users) });
  await page.goto('/');
  await expect(page.locator('#streakCount')).toHaveText('10');
  await page.locator('#settingsBtn').click();
  await page.locator('#switchPlayerBtn').click();
  await register(page);
  await expect(page.locator('#toast')).toHaveText('Playing as Newbie');
  await expect(page.locator('#streakCount')).toHaveText('0');
  expect(users).toEqual({ u1: { streak: 10, streak_last: '2026-03-09' }, new: { streak: 0, streak_last: null } });
});

test('signing in as an existing player continues their own streak', async ({ page }) => {
  const users = { u2: { streak: 4, streak_last: '2026-03-09' } };
  await setUp(page, { storage: { ...FINISHED, quizle_streak: '10', quizle_streak_last: TODAY }, supabase: supabaseMock(users) });
  await page.goto('/');
  await page.locator('#btnSaveScore').click();
  await page.locator('#saveUserList .save-user-item', { hasText: 'Bob' }).click();
  for (const i of [1, 2, 3, 4]) await page.locator(`#pinD${i}`).fill('1');
  await page.locator('#pinSubmitBtn').click();
  await expect(page.locator('#saveDoneMsg')).toContainText('Score saved!');
  await expect(page.locator('#streakCount')).toHaveText('5');
  await expect.poll(() => users).toEqual({ u2: { streak: 5, streak_last: TODAY } });
});

test('a day finished without the database is not lost on the next visit', async ({ page }) => {
  const users = { u1: { streak: 5, streak_last: '2026-03-08' } };
  await setUp(page, { storage: { ...ANN, quizle_streak: '6', quizle_streak_last: '2026-03-09' }, supabase: supabaseMock(users) });
  await page.goto('/');
  await expect.poll(() => users).toEqual({ u1: { streak: 6, streak_last: '2026-03-09' } });
  await expect(page.locator('#streakCount')).toHaveText('6');
});

test('a streak that grew on another device shows here', async ({ page }) => {
  const users = { u1: { streak: 8, streak_last: '2026-03-09' } };
  await setUp(page, { storage: { ...ANN, quizle_streak: '3', quizle_streak_last: '2026-03-04' }, supabase: supabaseMock(users) });
  await page.goto('/');
  await expect(page.locator('#streakCount')).toHaveText('8');
  expect(users).toEqual({ u1: { streak: 8, streak_last: '2026-03-09' } });
});
