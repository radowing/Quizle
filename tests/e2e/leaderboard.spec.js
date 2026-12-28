// @ts-check
// Leaderboards and the save-flow player list against a mocked Supabase:
// the app must call the database functions with the right arguments and
// render the ranked rows they return.

const { test, expect } = require('@playwright/test');
const { TODAY, PATTERN, pageErrors, setUp } = require('./helpers');

test.afterEach(() => {
  expect(pageErrors.splice(0)).toEqual([]);
});

const FINISHED = {
  [`quizle_answers_${TODAY}`]: JSON.stringify(PATTERN),
  [`quizle_finished_${TODAY}`]: '1',
};
const SIGNED_IN_AS_BOB = { quizle_user: JSON.stringify({ id: 'u2', username: 'bob' }) };

const DAILY = [
  { user_id: 'u1', username: 'Ann', score: 9, rank: 1 },
  { user_id: 'u2', username: 'bob', score: 9, rank: 1 },
  { user_id: 'u3', username: '<Cleo>', score: 7, rank: 3 },
  { user_id: 'u4', username: 'dan', score: 5, rank: 4 },
];
const WEEKLY = {
  '2026-03-09': [
    { user_id: 'u2', username: 'bob', total: 16, rank: 1 },
    { user_id: 'u1', username: 'Ann', total: 12, rank: 2 },
  ],
  '2026-02-23': [
    { user_id: 'u1', username: 'Ann', total: 50, rank: 1 },
    { user_id: 'u2', username: 'bob', total: 50, rank: 1 },
    { user_id: 'u4', username: 'dan', total: 31, rank: 3 },
    { user_id: 'u5', username: 'eve', total: 20, rank: 4 },
  ],
};
const PAST_WEEKS = [
  { week_num: 1, monday: '2026-02-23', sunday: '2026-03-01', winners: ['Ann', 'bob'], top_total: 50 },
  { week_num: 2, monday: '2026-03-02', sunday: '2026-03-08', winners: [], top_total: null },
];

function supabaseMock(overrides = {}) {
  const calls = [];
  return {
    calls,
    rpc: {
      daily_leaderboard: () => DAILY,
      weekly_leaderboard: ({ monday }) => WEEKLY[monday] || [],
      past_week_winners: () => PAST_WEEKS,
      active_users: () => [
        { user_id: 'u3', username: 'cleo' },
        { user_id: 'u1', username: 'Ann' },
        { user_id: 'u2', username: 'bob' },
      ],
      ...overrides,
    },
  };
}

const rows = page => page.locator('#lbList .lb-row');

test('daily, weekly and past leaderboards come from the database functions', async ({ page }) => {
  const supabase = supabaseMock();
  await setUp(page, { storage: { ...FINISHED, ...SIGNED_IN_AS_BOB }, supabase });
  await page.goto('/');
  await page.locator('#leaderboardBtn').click();

  // Today
  await expect(rows(page)).toHaveCount(4);
  await expect(page.locator('#lbList .lb-username')).toHaveText(['Ann', 'bob you', '<Cleo>', 'dan']);
  await expect(page.locator('#lbList .lb-score')).toHaveText(['9/9', '9/9', '7/9', '5/9']);
  await expect(page.locator('#lbList .lb-rank--top')).toHaveCount(3);
  await expect(page.locator('#lbList .lb-rank').nth(3)).toHaveText('#4');
  await expect(rows(page).nth(1)).toHaveClass(/lb-row--me/);

  // This week
  await page.locator('#lbTabWeek').click();
  await expect(page.locator('#lbList .lb-score')).toHaveText(['16 pts', '12 pts']);
  await expect(page.locator('#lbList .lb-username')).toHaveText(['bob you', 'Ann']);

  // Past weeks, newest first, with winners
  await page.locator('#lbPastBtn').click();
  const weeks = page.locator('#lbPastBody .lb-week-item');
  await expect(weeks).toHaveCount(2);
  await expect(weeks.locator('.lb-week-num')).toHaveText(['Week 2', 'Week 1']);
  await expect(weeks.locator('.lb-week-range')).toHaveText(['Mar 2 – Mar 8', 'Feb 23 – Mar 1']);
  await expect(weeks.nth(0).locator('.lb-week-winner')).toHaveCount(0);
  await expect(weeks.nth(1).locator('.lb-week-winner')).toHaveText(['Ann', 'bob']);

  // One past week
  await weeks.nth(1).click();
  await expect(page.locator('#lbPastTitle')).toHaveText('Week 1');
  const weekRows = page.locator('#lbPastBody .lb-row');
  await expect(weekRows.locator('.lb-score')).toHaveText(['50 pts', '50 pts', '31 pts', '20 pts']);
  await expect(weekRows.locator('.lb-rank').nth(3)).toHaveText('#4');
  await expect(weekRows.nth(1)).toHaveClass(/lb-row--me/);

  await page.locator('#lbPastBackBtn').click();
  await expect(page.locator('#lbPastTitle')).toHaveText('Past Leaderboards');
  await expect(weeks).toHaveCount(2);
  await page.locator('#lbPastBackBtn').click();
  await expect(page.locator('#lbMainView')).toBeVisible();

  // Each screen asks again in the background, so some calls repeat
  const calls = [...new Set(supabase.calls.map(c => `${c.rpc} ${JSON.stringify(c.args)}`))].sort();
  expect(calls).toEqual([
    'daily_leaderboard {"day":"2026-03-10"}',
    'past_week_winners {"current_monday":"2026-03-09"}',
    'weekly_leaderboard {"monday":"2026-02-23"}',
    'weekly_leaderboard {"monday":"2026-03-09"}',
  ]);
});

test('empty leaderboards', async ({ page }) => {
  const supabase = supabaseMock({
    daily_leaderboard: () => [],
    weekly_leaderboard: () => [],
    past_week_winners: () => [],
  });
  await setUp(page, { storage: FINISHED, supabase });
  await page.goto('/');
  await page.locator('#leaderboardBtn').click();
  await expect(page.locator('#lbEmpty')).toHaveText('No scores yet today.');
  await page.locator('#lbTabWeek').click();
  await expect(page.locator('#lbEmpty')).toHaveText('No scores this week yet.');
  await page.locator('#lbPastBtn').click();
  await expect(page.locator('#lbPastBody')).toHaveText('No past weeks yet.');
});

test('a database error shows the retry message', async ({ page }) => {
  const supabase = supabaseMock();
  delete supabase.rpc.daily_leaderboard; // the mock answers 404
  await setUp(page, { storage: FINISHED, supabase });
  await page.goto('/');
  await page.locator('#leaderboardBtn').click();
  await expect(page.locator('#lbEmpty')).toHaveText('Failed to load leaderboard. Try again.');
});

test('both tabs are loaded ahead, show at once and refresh in the background', async ({ page }) => {
  let daily = DAILY;
  let gate  = Promise.resolve(); // holds every answer back while it's pending
  const supabase = supabaseMock({
    daily_leaderboard:  async () => { await gate; return daily; },
    weekly_leaderboard: async () => { await gate; return WEEKLY['2026-03-09']; },
  });
  await setUp(page, { storage: FINISHED, supabase });
  await page.goto('/');
  await expect.poll(() => supabase.calls.map(c => c.rpc).sort()).toEqual(['daily_leaderboard', 'weekly_leaderboard']);
  await page.waitForLoadState('networkidle');

  // From here on the database doesn't answer, and both tabs still show
  let open = () => {};
  gate  = new Promise(resolve => { open = () => resolve(undefined); });
  daily = [{ user_id: 'u9', username: 'zoe', score: 9, rank: 1 }];
  await page.locator('#leaderboardBtn').click();
  await expect(rows(page)).toHaveCount(4);
  await page.locator('#lbTabWeek').click();
  await expect(page.locator('#lbList .lb-score')).toHaveText(['16 pts', '12 pts']);
  await expect(page.locator('#lbLoading')).toBeHidden();

  // Today's late answer doesn't replace the week, and is there on the way back
  const answered = page.waitForResponse(/daily_leaderboard/);
  open();
  await answered;
  await expect(page.locator('#lbList .lb-score')).toHaveText(['16 pts', '12 pts']);
  await page.locator('#lbTabDay').click();
  await expect(page.locator('#lbList .lb-username')).toHaveText(['zoe']);
});

test('after a refresh fails, the last leaderboard stays on show', async ({ page }) => {
  const supabase = supabaseMock();
  await setUp(page, { storage: FINISHED, supabase });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  delete supabase.rpc.daily_leaderboard; // the mock answers 404
  const failed = page.waitForResponse(/daily_leaderboard/);
  await page.locator('#leaderboardBtn').click();
  await failed;
  await expect(rows(page)).toHaveCount(4);
  await expect(page.locator('#lbEmpty')).toBeHidden();
});

test('a saved score is on the leaderboard as soon as it opens', async ({ page }) => {
  let daily = DAILY.slice(0, 1);
  const supabase = {
    ...supabaseMock({ daily_leaderboard: () => daily }),
    rest: {
      'GET scores':  () => [],
      'POST scores': () => { daily = DAILY; return []; },
      'GET users':   () => [{ streak: 1, streak_last: TODAY }],
    },
  };
  await setUp(page, { storage: { ...FINISHED, ...SIGNED_IN_AS_BOB }, supabase });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.locator('#btnSaveScore').click();
  await page.locator('#saveConfirmBtn').click();
  await expect(page.locator('#saveDoneMsg')).toContainText('Score saved!');
  await page.locator('#saveDoneLbBtn').click();
  await expect(rows(page).first()).toBeVisible();
  expect(await rows(page).count()).toBe(4); // not the list from before the save
});

test('the save flow lists active players from active_users', async ({ page }) => {
  const supabase = supabaseMock();
  await setUp(page, { storage: FINISHED, supabase });
  await page.goto('/');
  await page.locator('#btnSaveScore').click();
  const players = page.locator('#saveUserList .save-user-item');
  await expect(players).toHaveText(['Ann', 'bob', 'cleo']);
  await players.nth(1).click();
  await expect(page.locator('#pinUsername')).toHaveText('bob');
  expect(supabase.calls.filter(c => c.rpc === 'active_users')).toEqual([{ rpc: 'active_users', args: { days: 30, today: '2026-03-10' } }]);
});
