// @ts-check
// Who is playing: the automatic save, switching player, changing the PIN and
// signing out, against a mocked Supabase that remembers scores.

const { test, expect } = require('@playwright/test');
const { TODAY, DAY, PATTERN, pageErrors, setUp } = require('./helpers');

test.afterEach(() => {
  expect(pageErrors.splice(0)).toEqual([]);
});

const TOMORROW    = '2026-03-11';
const ANN         = { quizle_user: JSON.stringify({ id: 'u1', username: 'Ann' }) };
const FINISHED    = { [`quizle_answers_${TODAY}`]: JSON.stringify(PATTERN), [`quizle_finished_${TODAY}`]: '1' };
const ALL_BUT_ONE = { [`quizle_answers_${TODAY}`]: JSON.stringify([[true, true, true], [true, true, true], [true, true]]) };

/** A database with Ann and Bob; `down` makes it refuse new scores. */
function database({ scores = /** @type {any[]} */ ([]), down = false, changePin = () => ({ ok: true }) } = {}) {
  const eq = (url, column) => url.searchParams.get(column)?.replace('eq.', '');
  const db = {
    scores, down, calls: /** @type {any[]} */ ([]),
    rpc: {
      active_users: () => [{ user_id: 'u1', username: 'Ann' }, { user_id: 'u2', username: 'Bob' }],
      check_pin: () => ({ ok: true, id: 'u2', username: 'Bob' }),
      change_pin: changePin,
      daily_leaderboard: () => db.scores.filter(s => s.played_at === TODAY)
        .map((s, i) => ({ user_id: s.user_id, username: s.user_id, score: s.score, rank: i + 1 })),
      weekly_leaderboard: () => [],
    },
    rest: {
      'GET scores': ({ url }) => db.scores.filter(s => s.user_id === eq(url, 'user_id') && s.played_at === eq(url, 'played_at')),
      'POST scores': ({ body }) => {
        if (db.down) throw new Error('down');
        db.scores.push(body);
        return [];
      },
      'GET users':   () => [{ streak: 1, streak_last: '2026-03-09' }],
      'PATCH users': () => [],
    },
  };
  return db;
}

/** New scores fail with a server error while `db.down`. */
async function open(page, db, options = {}) {
  await setUp(page, { ...options, supabase: db });
  await page.route('https://*.supabase.co/rest/v1/scores*', route =>
    db.down && route.request().method() === 'POST' ? route.abort() : route.fallback());
  await page.goto('/');
  await expect(page.locator('#splash')).toHaveCount(0);
}

const user = page => page.evaluate(() => JSON.parse(localStorage.getItem('quizle_user') || 'null')?.username ?? null);

async function switchToBob(page, button = '#switchPlayerBtn') {
  await page.locator('#settingsBtn').click();
  await page.locator(button).click();
  await page.locator('#saveUserList .save-user-item', { hasText: 'Bob' }).click();
  for (const i of [1, 2, 3, 4]) await page.locator(`#pinD${i}`).fill('1');
  await page.locator('#pinSubmitBtn').click();
}

// ── Automatic save ────────────────────────────────────────

test('a signed-in player\'s score is saved by itself, and the results offer the leaderboard', async ({ page }) => {
  const db = database();
  await open(page, db, { storage: { ...ANN, ...ALL_BUT_ONE } });
  await page.locator('#btnStartQuiz').click();
  await page.locator('#opt_0').click();
  await expect(page.locator('#screenResults')).toBeVisible();
  await expect(page.locator('#toast')).toHaveText('Saved as Ann');
  await expect(page.locator('#scoreBtnLabel')).toHaveText('View Leaderboard');
  expect(db.scores).toEqual([{ user_id: 'u1', score: 9, played_at: TODAY }]);
  await page.locator('#btnSaveScore').click();
  await expect(page.locator('#lbList .lb-score')).toHaveText(['9/9']);
});

test('it is saved even if the page closes right after the last answer', async ({ page }) => {
  const db = database();
  await open(page, db, { storage: { ...ANN, ...ALL_BUT_ONE } });
  await page.locator('#btnStartQuiz').click();
  await page.locator('#opt_0').click();
  await page.reload();
  await expect(page.locator('#scoreBtnLabel')).toHaveText('View Leaderboard');
  await expect.poll(() => db.scores).toEqual([{ user_id: 'u1', score: 9, played_at: TODAY }]);
  await expect(page.locator('.result-cat-score')).toHaveText(['3/3', '3/3', '3/3']); // the breakdown stays
});

test('when saving fails the button saves again', async ({ page }) => {
  const db = database({ down: true });
  await open(page, db, { storage: { ...ANN, ...FINISHED } });
  await expect(page.locator('#toast')).toHaveText("Couldn't save your score. Try again.");
  await expect(page.locator('#scoreBtnLabel')).toHaveText('Save to Leaderboard');
  db.down = false;
  await page.locator('#btnSaveScore').click();
  await expect(page.locator('#toast')).toHaveText('Saved as Ann');
  await expect(page.locator('#scoreBtnLabel')).toHaveText('View Leaderboard');
  expect(db.scores).toEqual([{ user_id: 'u1', score: 6, played_at: TODAY }]);
});

test('a score that couldn\'t be saved is saved the next day', async ({ page }) => {
  const db = database({ down: true });
  await open(page, db, { storage: { ...ANN, ...FINISHED }, questions: { [TODAY]: DAY, [TOMORROW]: DAY } });
  await expect(page.locator('#scoreBtnLabel')).toHaveText('Save to Leaderboard');
  db.down = false;
  await page.clock.setFixedTime(new Date('2026-03-11T08:00:00Z'));
  await page.reload();
  await expect(page.locator('#screenIntro')).toBeVisible();
  await expect.poll(() => db.scores).toEqual([{ user_id: 'u1', score: 6, played_at: TODAY }]);
  await expect.poll(() => page.evaluate(() => localStorage.getItem('quizle_pending_saves'))).toBe('{}');
});

test('without a player nothing is saved until they sign in', async ({ page }) => {
  const db = database();
  await open(page, db, { storage: FINISHED });
  await expect(page.locator('#scoreBtnLabel')).toHaveText('Save to Leaderboard');
  expect(db.scores).toEqual([]);
  await switchToBob(page, '#signInBtn');
  await expect(page.locator('#screenResults')).toBeVisible();
  await expect(page.locator('#scoreBtnLabel')).toHaveText('View Leaderboard');
  await expect.poll(() => db.scores).toEqual([{ user_id: 'u2', score: 6, played_at: TODAY }]);
});

// ── Switching player ──────────────────────────────────────

test('switching before the end saves the score for the new player', async ({ page }) => {
  const db = database();
  await open(page, db, { storage: { ...ANN, ...ALL_BUT_ONE } });
  await page.locator('#btnStartQuiz').click();
  await switchToBob(page);
  await expect(page.locator('#toast')).toHaveText('Playing as Bob');
  await page.locator('#btnStartQuiz').click(); // the game is where Ann left it
  await expect(page.locator('#questionText')).toHaveText(DAY.categories[2].questions[2].q);
  await page.locator('#opt_0').click();
  await expect(page.locator('#screenResults')).toBeVisible();
  expect(db.scores).toEqual([{ user_id: 'u2', score: 9, played_at: TODAY }]);
});

test('switching after the end leaves the score with the player who made it', async ({ page }) => {
  const db = database();
  await open(page, db, { storage: { ...ANN, ...FINISHED } });
  await expect(page.locator('#toast')).toHaveText('Saved as Ann');
  await switchToBob(page);
  await expect(page.locator('#toast')).toHaveText('Playing as Bob');
  await expect(page.locator('#screenResults')).toBeVisible();
  await expect(page.locator('#scoreBtnLabel')).toHaveText('View Leaderboard');
  expect(db.scores).toEqual([{ user_id: 'u1', score: 6, played_at: TODAY }]);
});

test('a score waiting to be saved doesn\'t go to the next player', async ({ page }) => {
  const db = database({ down: true });
  await open(page, db, { storage: { ...ANN, ...FINISHED } });
  await expect(page.locator('#scoreBtnLabel')).toHaveText('Save to Leaderboard');
  db.down = false;
  await switchToBob(page);
  await expect(page.locator('#toast')).toHaveText('Playing as Bob');
  await expect(page.locator('#scoreBtnLabel')).toHaveText('View Leaderboard');
  expect(db.scores).toEqual([]);
});

test('someone who already played elsewhere doesn\'t use up the owner\'s quiz', async ({ page }) => {
  const db = database({ scores: [{ user_id: 'u2', score: 4, played_at: TODAY }] });
  await open(page, db, { storage: ANN });
  await switchToBob(page);
  await expect(page.locator('#resultsScore')).toHaveText('4 / 9');
  await page.locator('#settingsBtn').click();
  await page.locator('#signOutBtn').click();
  await expect(page.locator('#screenIntro')).toBeVisible();
});

test('going back from "Switch" keeps the player and the game', async ({ page }) => {
  await open(page, database(), { storage: ANN });
  await page.locator('#btnStartQuiz').click();
  await page.locator('#settingsBtn').click();
  await page.locator('#switchPlayerBtn').click();
  await expect(page.locator('#saveTitle')).toHaveText('Switch Player');
  await expect(page.locator('#saveUserList .save-user-item')).toHaveCount(2);
  await page.locator('#saveBackBtn').click();
  await expect(page.locator('#questionText')).toHaveText(DAY.categories[0].questions[0].q);
  expect(await user(page)).toBe('Ann');
});

// ── Signing out and the PIN ───────────────────────────────

test('signing out keeps the progress and forgets the player', async ({ page }) => {
  await open(page, database(), { storage: { ...ANN, ...ALL_BUT_ONE, quizle_streak: '5', quizle_streak_last: '2026-03-09' } });
  await page.locator('#settingsBtn').click();
  await page.locator('#signOutBtn').click();
  await expect(page.locator('#toast')).toHaveText('Signed out');
  expect(await user(page)).toBeNull();
  await expect(page.locator('#streakCount')).toHaveText('0');
  await page.locator('#btnStartQuiz').click();
  await expect(page.locator('#progressLabel')).toHaveText('8 / 9');
});

async function changePin(page, ...pins) {
  for (const [prefix, pin] of [['oldPinD', pins[0]], ['newPinD', pins[1]], ['newConD', pins[2]]]) {
    for (const [i, digit] of [...pin].entries()) await page.locator(`#${prefix}${i + 1}`).fill(digit);
  }
  await page.locator('#changePinSubmitBtn').click();
}

test('changing the PIN', async ({ page }) => {
  const answers = [{ ok: false }, { ok: true }];
  const db = database({ changePin: () => /** @type {any} */ (answers.shift()) });
  await open(page, db, { storage: ANN });
  await page.locator('#settingsBtn').click();
  await page.locator('#changePinBtn').click();
  await expect(page.locator('#changePinUsername')).toHaveText('Ann');

  await changePin(page, '1111', '2222', '3333');
  await expect(page.locator('#changePinError')).toHaveText("The new PINs don't match.");
  expect(answers).toHaveLength(2); // the database wasn't asked

  await changePin(page, '1111', '2222', '2222');
  await expect(page.locator('#changePinError')).toHaveText('Wrong current PIN.');
  await expect(page.locator('#oldPinD1')).toBeFocused();

  await changePin(page, '4444', '2222', '2222');
  await expect(page.locator('#toast')).toHaveText('PIN changed');
  await expect(page.locator('#screenIntro')).toBeVisible();
  const [, last] = db.calls.filter(c => c.rpc === 'change_pin');
  expect(last.args.p_username_normalized).toBe('ann');
  expect(last.args.p_new_pin_hash).toMatch(/^[0-9a-f]{64}$/);
  expect(last.args.p_new_pin_hash).not.toBe(last.args.p_pin_hash);
});
