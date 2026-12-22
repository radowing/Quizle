// @ts-check
// Signing in with a PIN against a mocked Supabase: the PIN is checked by the
// check_pin database function, never by reading pin_hash.

const { test, expect } = require('@playwright/test');
const { TODAY, NOW, PATTERN, pageErrors, setUp } = require('./helpers');

test.afterEach(() => {
  expect(pageErrors.splice(0)).toEqual([]);
});

const FINISHED = {
  [`quizle_answers_${TODAY}`]: JSON.stringify(PATTERN),
  [`quizle_finished_${TODAY}`]: '1',
};
const SHA256_1234 = '03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4';

function supabaseMock(checkPin) {
  const calls = [];
  return {
    calls,
    rpc: {
      active_users: () => [{ user_id: 'u1', username: 'Ann' }, { user_id: 'u2', username: 'Bob' }],
      check_pin: checkPin,
    },
    rest: {
      'GET scores':  () => [],
      'POST scores': () => [],
      'GET users':   () => [{ streak: 2, streak_last: '2026-03-09' }],
      'PATCH users': () => [],
    },
  };
}

async function enterPin(page, player, pin) {
  await page.goto('/');
  await page.locator('#btnSaveScore').click();
  await page.locator('#saveUserList .save-user-item', { hasText: player }).click();
  for (const [i, digit] of [...pin].entries()) await page.locator(`#pinD${i + 1}`).fill(digit);
  await page.locator('#pinSubmitBtn').click();
}

test('a wrong PIN is rejected by check_pin', async ({ page }) => {
  const supabase = supabaseMock(() => ({ ok: false }));
  await setUp(page, { storage: FINISHED, supabase });
  await enterPin(page, 'Bob', '1234');
  await expect(page.locator('#pinError')).toHaveText('Wrong PIN.');
  expect(supabase.calls.filter(c => c.rpc === 'check_pin')).toEqual([
    { rpc: 'check_pin', args: { p_username_normalized: 'bob', p_pin_hash: SHA256_1234 } },
  ]);
  expect(supabase.calls.filter(c => c.rest)).toEqual([]);
  await expect(page.locator('#pinD1')).toHaveValue('');
});

test('a locked sign-in says how long to wait', async ({ page }) => {
  const lockedUntil = new Date(NOW.getTime() + 15 * 60000).toISOString();
  await setUp(page, { storage: FINISHED, supabase: supabaseMock(() => ({ ok: false, locked_until: lockedUntil })) });
  await enterPin(page, 'Bob', '1234');
  await expect(page.locator('#pinError')).toHaveText('Too many wrong PINs. Try again in 15 minutes.');
});

test('the right PIN signs in and saves the score', async ({ page }) => {
  const supabase = supabaseMock(() => ({ ok: true, id: 'u2', username: 'Bob' }));
  await setUp(page, { storage: FINISHED, supabase });
  await enterPin(page, 'Bob', '1234');
  await expect(page.locator('#saveDoneMsg')).toHaveText('Score saved! Bob scored 6/9 today.');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('quizle_user') || 'null')))
    .toEqual({ id: 'u2', username: 'Bob' });
  const insert = supabase.calls.find(c => c.rest === 'POST scores');
  expect(insert?.body).toEqual({ user_id: 'u2', score: 6, played_at: TODAY });
  const streak = supabase.calls.find(c => c.rest === 'PATCH users');
  expect(streak?.body).toEqual({ streak: 3, streak_last: TODAY });
});
