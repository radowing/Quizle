// @ts-check
// Accessibility checks (axe-core, the engine behind Lighthouse's
// accessibility score) on every screen in light and dark themes, plus a
// keyboard-only game.

const { test, expect } = require('@playwright/test');
const { default: AxeBuilder } = require('@axe-core/playwright');
const { TODAY, DAY, PATTERN, pageErrors, setUp } = require('./helpers');

test.afterEach(() => {
  expect(pageErrors.splice(0)).toEqual([]);
});

const FINISHED = {
  [`quizle_answers_${TODAY}`]: JSON.stringify(PATTERN),
  [`quizle_finished_${TODAY}`]: '1',
};

const supabase = () => ({
  rpc: {
    daily_leaderboard: () => [
      { user_id: 'u1', username: 'Ann', score: 9, rank: 1 },
      { user_id: 'u2', username: 'bob', score: 7, rank: 2 },
    ],
    weekly_leaderboard: () => [],
    past_week_winners: () => [],
    active_users: () => [{ user_id: 'u1', username: 'Ann' }, { user_id: 'u2', username: 'bob' }],
  },
});

/** Runs axe on the visible page and lists the violations. */
async function violations(page) {
  // Let transitions finish so colours are final
  await page.waitForTimeout(400);
  const results = await new AxeBuilder({ page }).analyze();
  return results.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`);
}

for (const dark of [false, true]) {
  const theme   = dark ? 'dark' : 'light';
  const storage = dark ? { quizle_dark: '1' } : {};

  test(`no axe violations on intro, game and results (${theme})`, async ({ page }) => {
    await setUp(page, { storage });
    await page.goto('/');
    await expect(page.locator('#screenIntro')).toBeVisible();
    expect.soft(await violations(page)).toEqual([]);

    await page.locator('#settingsBtn').click();
    await expect(page.locator('#settingsMenu')).toBeVisible();
    expect.soft(await violations(page)).toEqual([]);
    await page.keyboard.press('Escape');

    await page.locator('#btnStartQuiz').click();
    await expect(page.locator('#questionText')).toBeVisible();
    expect.soft(await violations(page)).toEqual([]);

    // Right and wrong answers revealed
    await page.locator('#opt_1').click();
    await expect(page.locator('.option--wrong')).toBeVisible();
    expect.soft(await violations(page)).toEqual([]);
  });

  test(`no axe violations on results, leaderboard and save flow (${theme})`, async ({ page }) => {
    await setUp(page, { storage: { ...storage, ...FINISHED }, supabase: supabase() });
    await page.goto('/');
    await expect(page.locator('#screenResults')).toBeVisible();
    expect.soft(await violations(page)).toEqual([]);

    await page.locator('#leaderboardBtn').click();
    await expect(page.locator('#lbList .lb-row')).toHaveCount(2);
    expect.soft(await violations(page)).toEqual([]);

    await page.locator('#lbBackBtn').click();
    await page.locator('#btnSaveScore').click();
    await expect(page.locator('#saveUserList .save-user-item')).toHaveCount(2);
    expect.soft(await violations(page)).toEqual([]);

    await page.locator('#saveUserList .save-user-item').first().click();
    await expect(page.locator('#pinD1')).toBeVisible();
    expect.soft(await violations(page)).toEqual([]);

    await page.locator('#pinSubmitBtn').hover();
    expect.soft(await violations(page)).toEqual([]);

    await page.locator('#pinBackBtn').click();
    await page.locator('#saveFindBtn').click();
    await expect(page.locator('#findUsername')).toBeVisible();
    expect.soft(await violations(page)).toEqual([]);

    await page.locator('#findBackBtn').click();
    await page.locator('#saveCreateBtn').click();
    await expect(page.locator('#regUsername')).toBeVisible();
    expect.soft(await violations(page)).toEqual([]);

    await page.locator('#settingsBtn').click();
    await expect(page.locator('#reminderNote')).not.toBeEmpty();
    expect.soft(await violations(page)).toEqual([]);

    await page.locator('#statsBtn').click();
    await expect(page.locator('#statsBody .stats-grid')).toBeVisible();
    expect.soft(await violations(page)).toEqual([]);
  });
}

for (const dark of [false, true]) {
  test(`no axe violations on the account parts (${dark ? 'dark' : 'light'})`, async ({ page }) => {
    const user = { quizle_user: JSON.stringify({ id: 'u2', username: 'bob' }) };
    await setUp(page, { storage: { ...user, ...(dark ? { quizle_dark: '1' } : {}) }, supabase: supabase() });
    await page.goto('/');
    await page.locator('#settingsBtn').click();
    await expect(page.locator('#signOutBtn')).toBeVisible();
    expect.soft(await violations(page)).toEqual([]);

    await page.locator('#changePinBtn').click();
    await expect(page.locator('#oldPinD1')).toBeFocused();
    expect.soft(await violations(page)).toEqual([]);
  });
}

test('a full game by keyboard only, with ✓/✗ marks and spoken feedback', async ({ page }) => {
  await setUp(page);
  await page.goto('/');
  await expect(page.locator('#screenIntro')).toBeVisible();

  // Tab to the start button and press Enter
  for (let i = 0; i < 10; i++) {
    if (await page.evaluate(() => document.activeElement?.id) === 'btnStartQuiz') break;
    await page.keyboard.press('Tab');
  }
  await expect(page.locator('#btnStartQuiz')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#questionText')).toBeFocused();

  const keys = [['1', '2', '3', '4'], ['a', 'b', 'c', 'd'], ['A', 'B', 'C', 'D']];
  for (let ci = 0; ci < 3; ci++) {
    for (let qi = 0; qi < 3; qi++) {
      await expect(page.locator('#questionText')).toHaveText(DAY.categories[ci].questions[qi].q);
      await expect(page.locator('#questionText')).toBeFocused();
      const correct = DAY.categories[ci].questions[qi].answer;
      const pick    = PATTERN[ci][qi] ? correct : (correct + 1) % 4;
      await page.keyboard.press(keys[ci][pick]);
      // A second key during the reveal is ignored
      await page.keyboard.press(keys[ci][(pick + 2) % 4]);

      const picked = page.locator(`#opt_${pick} .option-letter`);
      if (PATTERN[ci][qi]) {
        await expect(picked).toHaveText('✓');
        await expect(page.locator('#srAnnouncer')).toHaveText('Correct!');
      } else {
        await expect(picked).toHaveText('✗');
        await expect(page.locator(`#opt_${correct} .option-letter`)).toHaveText('✓');
        await expect(page.locator('#srAnnouncer')).toHaveText(`Wrong. The answer is ${DAY.categories[ci].questions[qi].options[correct]}.`);
      }
      await expect(page.locator('#optionsGrid .option--correct, #optionsGrid .option--wrong')).toHaveCount(1);
    }
  }

  await expect(page.locator('#screenResults')).toBeVisible({ timeout: 10000 });
  await expect(page.locator('#resultsScore')).toHaveText('6 / 9');
  await expect(page.locator('.results-title')).toBeFocused();
  await expect(page.locator('.result-dot--marked.result-dot--miss')).toHaveCount(3);
});

test('number and letter keys do nothing outside the game screen', async ({ page }) => {
  await setUp(page);
  await page.goto('/');
  await expect(page.locator('#screenIntro')).toBeVisible();
  await page.keyboard.press('1');
  await page.keyboard.press('a');
  await expect(page.locator('#screenIntro')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('quizle_answers_2026-03-10'))).toBeNull();
});
