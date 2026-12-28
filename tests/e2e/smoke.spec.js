// @ts-check
// Smoke tests of the player-facing behaviour: intro → quiz → results → share
// text, plus the special editions, persistence and failure states. They pin
// the behaviour the module split must keep unchanged.

const { test, expect } = require('@playwright/test');
const { TODAY, EDITION_100DAY_DATE, DAY, EDITION_DAY, PATTERN, pageErrors, setUp } = require('./helpers');

// No uncaught errors in any page of any test.
test.afterEach(() => {
  expect(pageErrors.splice(0)).toEqual([]);
});

async function answer(page, ci, qi, correct) {
  const q = DAY.categories[ci].questions[qi];
  await expect(page.locator('#questionText')).toHaveText(q.q);
  const idx = correct ? q.answer : (q.answer + 1) % 4;
  await page.locator(`#opt_${idx}`).click();
  await expect(page.locator(`#opt_${idx}`)).toHaveClass(new RegExp(correct ? 'option--correct' : 'option--wrong'));
  if (!correct) await expect(page.locator(`#opt_${q.answer}`)).toHaveClass(/option--reveal-correct/);
}

async function sharedText(page) {
  await page.locator('#btnCopyShare').click();
  await expect(page.locator('#toast')).toHaveText('Copied to clipboard! 🎉');
  return page.evaluate(() => window.__shared);
}

test('plays a full day: intro → quiz → results → share text', async ({ page }) => {
  await setUp(page);
  await page.goto('/');

  // Intro
  await expect(page.locator('#screenIntro')).toHaveClass(/screen--active/);
  await expect(page.locator('#introDate')).toHaveText('Mar 10, 2026');
  await expect(page.locator('#streakCount')).toHaveText('0');
  await expect(page.locator('#introCategoryPreview .intro-cat-pill')).toHaveText(['Geography', 'Music', 'Science']);
  await expect(page.locator('#leaderboardBtn')).toBeHidden();

  // Quiz
  await page.locator('#btnStartQuiz').click();
  await expect(page.locator('#screenGame')).toHaveClass(/screen--active/);
  await expect(page.locator('#progressLabel')).toHaveText('0 / 9');
  await expect(page.locator('#catName')).toHaveText('Geography');
  await expect(page.locator('#optionsGrid .option-btn')).toHaveCount(4);
  await expect(page.locator('#opt_0 .option-text')).toHaveText('Alpha 00');

  let done = 0;
  for (let ci = 0; ci < 3; ci++) {
    for (let qi = 0; qi < 3; qi++) {
      await expect(page.locator('#catName')).toHaveText(DAY.categories[ci].name);
      await expect(page.locator('#catQCount')).toHaveText(`Question ${qi + 1} of 3`);
      await answer(page, ci, qi, PATTERN[ci][qi]);
      done++;
      await expect(page.locator('#progressLabel')).toHaveText(`${done} / 9`);
      const dots = page.locator('#categoryTabs .category-tab').nth(ci).locator('.tab-dot');
      await expect(dots.nth(qi)).toHaveClass(PATTERN[ci][qi] ? /dot--correct/ : /dot--wrong/);
    }
  }

  // Results
  await expect(page.locator('#screenResults')).toHaveClass(/screen--active/, { timeout: 5000 });
  await expect(page.locator('#resultsScore')).toHaveText('6 / 9');
  await expect(page.getByRole('img', { name: 'Score: 6 out of 9' })).toBeVisible();
  await expect(page.locator('.score-piece--on')).toHaveCount(6);
  await expect(page.locator('.score-piece--off')).toHaveCount(3);
  await expect(page.locator('.result-cat-score')).toHaveText(['2/3', '3/3', '1/3']);
  await expect(page.locator('.result-category-row').first().locator('.result-dot')).toHaveText(['🟩', '🟥', '🟩']);
  await expect(page.locator('#leaderboardBtn')).toBeVisible();
  await expect(page.locator('#streakCount')).toHaveText('1');
  await expect(page.locator('#edition100dayResultsBanner')).toBeHidden();

  expect(await sharedText(page)).toBe([
    '🧩 Quizle – Mar 10, 2026',
    '',
    '🌍 Geography', '🟩🟥🟩', '',
    '🎵 Music', '🟩🟩🟩', '',
    '🔬 Science', '🟥🟥🟩', '',
    'Score: 6/9',
    'Play at quizle.me',
  ].join('\n'));

  // Progress survives a reload, and the logo goes back to the results.
  await page.reload();
  await expect(page.locator('#screenResults')).toHaveClass(/screen--active/);
  await expect(page.locator('#resultsScore')).toHaveText('6 / 9');
  await expect(page.locator('#streakCount')).toHaveText('1');
  await page.locator('.logo-text').click();
  await expect(page.locator('#screenResults')).toHaveClass(/screen--active/);
});

test('resumes mid-game after a reload', async ({ page }) => {
  await setUp(page);
  await page.goto('/');
  await page.locator('#btnStartQuiz').click();
  await answer(page, 0, 0, true);
  await answer(page, 0, 1, false);
  await expect(page.locator('#progressLabel')).toHaveText('2 / 9');

  await page.reload();
  await expect(page.locator('#screenIntro')).toHaveClass(/screen--active/);
  await page.locator('#btnStartQuiz').click();
  await expect(page.locator('#progressLabel')).toHaveText('2 / 9');
  await expect(page.locator('#catQCount')).toHaveText('Question 3 of 3');
  await expect(page.locator('#questionText')).toHaveText(DAY.categories[0].questions[2].q);
});

test('keeps the streak going from yesterday and resets it after a gap', async ({ page }) => {
  await setUp(page, { storage: { quizle_streak: '4', quizle_streak_last: '2026-03-09' } });
  await page.goto('/');
  await expect(page.locator('#streakCount')).toHaveText('4');

  const other = await page.context().newPage();
  await setUp(other, { storage: { quizle_streak: '4', quizle_streak_last: '2026-03-07' } });
  await other.goto('/');
  await expect(other.locator('#streakCount')).toHaveText('0');
});

test('shows a retry button when the questions fail to load', async ({ page }) => {
  const questions = {};
  await setUp(page, { questions });
  await page.goto('/');
  await expect(page.locator('#loadingRetryBtn')).toBeVisible();
  await expect(page.locator('#loadingText')).toHaveText("Couldn't load today's quiz. Check your connection and try again.");
  await expect(page.locator('#loadingSpinner')).toBeHidden();
  await page.locator('.logo-text').click(); // nothing to go back to yet
  await expect(page.locator('#screenLoading')).toHaveClass(/screen--active/);

  questions[TODAY] = DAY;
  await page.locator('#loadingRetryBtn').click();
  await expect(page.locator('#screenIntro')).toHaveClass(/screen--active/);
});

test('the results fit on a small phone without scrolling', async ({ page }) => {
  await setUp(page, {
    storage: {
      [`quizle_answers_${TODAY}`]: JSON.stringify(PATTERN),
      [`quizle_finished_${TODAY}`]: '1',
    },
  });
  for (const size of [{ width: 390, height: 664 }, { width: 360, height: 640 }]) {
    await page.setViewportSize(size);
    await page.goto('/');
    await expect(page.locator('#screenResults')).toHaveClass(/screen--active/);
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(size.height);
  }
});

test('100-day edition preview: layout and share text', async ({ page }) => {
  const answers = EDITION_DAY.categories.map((_, ci) => [ci % 3 !== 2]);
  await setUp(page, {
    storage: {
      [`quizle_answers_${EDITION_100DAY_DATE}`]: JSON.stringify(answers),
      [`quizle_finished_${EDITION_100DAY_DATE}`]: '1',
    },
  });
  await page.goto('/?edition100day=1');
  await expect(page.locator('body')).toHaveClass(/edition-100day/);
  await expect(page.locator('#edition100dayBadge')).toBeVisible();
  await expect(page.locator('#screenResults')).toHaveClass(/screen--active/);
  await expect(page.locator('#edition100dayResultsBanner')).toBeVisible();
  await expect(page.locator('#resultsScore')).toHaveText('10 / 14');
  await expect(page.locator('.score-piece--on')).toHaveCount(10);
  await expect(page.locator('.score-piece--off')).toHaveCount(4);
  await expect(page.locator('#introDate')).toHaveText('Mar 10, 2026');

  expect(await sharedText(page)).toBe([
    '🎉 Quizle · 100 Day Edition – Jul 4, 2026',
    '',
    '🧠🟩  📜🟩  🔬🟥',
    '🌍🟩  ⚽🟩  ⚡🟥',
    '🎭🟩  🎬🟩  🎵🟥',
    '📺🟩  💻🟩  🦁🟥',
    '🎮🟩  👑🟩',
    '',
    'Score: 10/14',
    'Play at quizle.me',
  ].join('\n'));

  // Preview mode never saves a score.
  await page.locator('#btnSaveScore').click();
  await expect(page.locator('#toast')).toHaveText('Preview mode: scores are not saved.');
  await expect(page.locator('#screenResults')).toHaveClass(/screen--active/);
});

test('100-day edition intro in preview mode', async ({ page }) => {
  await setUp(page);
  await page.goto('/?edition100day=1');
  await expect(page.locator('#screenIntro')).toHaveClass(/screen--active/);
  await expect(page.locator('#edition100dayBanner')).toBeVisible();
  await expect(page.locator('#introSubLabel')).toHaveText('14 categories · 1 question each · 1 special day');
  await expect(page.locator('#introCategoryPreview .intro-cat-pill')).toHaveCount(14);
});

test('score saved from another device: no breakdown and no share button', async ({ page }) => {
  await setUp(page, {
    storage: {
      [`quizle_answers_${TODAY}`]: JSON.stringify([[true, true, true], [true, true, false], [false, false, false]]),
      [`quizle_finished_${TODAY}`]: '1',
      [`quizle_crossdevice_${TODAY}`]: '1',
    },
  });
  await page.goto('/');
  await expect(page.locator('#resultsScore')).toHaveText('5 / 9');
  await expect(page.locator('.result-cat-score')).toHaveText(['—', '—', '—']);
  await expect(page.locator('.cross-device-note')).toHaveText('Detailed breakdown unavailable (saved from another device).');
  await expect(page.locator('#btnCopyShare')).toBeHidden();
});

test('leaderboard says it is unavailable when Supabase cannot load', async ({ page }) => {
  await setUp(page, {
    storage: {
      [`quizle_answers_${TODAY}`]: JSON.stringify(PATTERN),
      [`quizle_finished_${TODAY}`]: '1',
    },
  });
  await page.goto('/');
  await page.locator('#leaderboardBtn').click();
  await expect(page.locator('#screenLeaderboard')).toHaveClass(/screen--active/);
  await expect(page.locator('#lbEmpty')).toHaveText('Leaderboard is unavailable right now. Try again later.');
  await page.locator('#lbTabWeek').click();
  await expect(page.locator('#lbTabWeek')).toHaveClass(/lb-tab--active/);
  await expect(page.locator('#lbEmpty')).toHaveText('Leaderboard is unavailable right now. Try again later.');
  await page.locator('#lbPastBtn').click();
  await expect(page.locator('#lbPastBody')).toHaveText('Leaderboard is unavailable right now. Try again later.');
  await page.locator('#lbPastBackBtn').click();
  await expect(page.locator('#lbMainView')).toBeVisible();
  await page.locator('#lbBackBtn').click();
  await expect(page.locator('#screenResults')).toHaveClass(/screen--active/);

  // The save flow lists players from Supabase, so it falls back to the results.
  await page.locator('#btnSaveScore').click();
  await expect(page.locator('#toast')).toHaveText('Leaderboard is unavailable right now. Try again later.');
  await expect(page.locator('#screenResults')).toHaveClass(/screen--active/);
});

test('theme and icon pack from the settings menu are remembered', async ({ page }) => {
  await setUp(page);
  await page.goto('/');
  await expect(page.locator('#screenIntro')).toHaveClass(/screen--active/);
  await expect(page.locator('body')).not.toHaveClass(/dark/);
  await page.locator('#settingsBtn').click();
  await expect(page.locator('#themeLight')).toBeChecked();
  await page.locator('#themeDark').check();
  await expect(page.locator('body')).toHaveClass(/dark/);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#1c1c1a');

  const pack = name => page.locator(`#packOptions input[value="${name}"]`);
  await expect(pack('fluent')).toBeChecked();
  await expect(page.locator('#introCategoryPreview use').first()).toHaveAttribute('href', 'assets/packs/fluent.svg#icon-cat_geography');
  await pack('crayon').check();
  await expect(page.locator('#introCategoryPreview use').first()).toHaveAttribute('href', 'assets/packs/crayon.svg#icon-cat_geography');
  await pack('emoji').check();
  await expect(page.locator('#introCategoryPreview .icon-slot').first()).toHaveText('🌍');

  await page.reload();
  await expect(page.locator('body')).toHaveClass(/dark/);
  await expect(page.locator('#introCategoryPreview .icon-slot').first()).toHaveText('🌍');
  await page.locator('#settingsBtn').click();
  await expect(page.locator('#themeDark')).toBeChecked();
  await expect(pack('emoji')).toBeChecked();
});

test('the typeface comes with the site, Greek only when a page needs it', async ({ page }) => {
  await setUp(page, { storage: { quizle_user: JSON.stringify({ id: 'u1', username: 'Νίκος' }) } });
  const fonts = new Set();
  page.on('request', r => { if (r.resourceType() === 'font') fonts.add(new URL(r.url()).pathname.split('/').at(-1)); });
  await page.goto('/');
  await expect.poll(() => page.evaluate(() => document.fonts.check('700 16px Inter'))).toBe(true);
  await expect(page.locator('#screenIntro')).toBeVisible();
  expect([...fonts]).toEqual(['inter-v21-latin.woff2']);
  await page.locator('#settingsBtn').click();
  await expect.poll(() => [...fonts]).toEqual(['inter-v21-latin.woff2', 'inter-v21-greek.woff2']);
});

test('retired icon packs move to the closest new one', async ({ page }) => {
  await setUp(page, { storage: { activeIconPack: '2-tone' } });
  await page.goto('/');
  await expect(page.locator('#introCategoryPreview use').first()).toHaveAttribute('href', 'assets/packs/mono.svg#icon-cat_geography');
  expect(await page.evaluate(() => localStorage.getItem('activeIconPack'))).toBe('mono');
});

test('only the active icon pack is downloaded', async ({ page }) => {
  const packs = new Set();
  page.on('request', r => { const m = r.url().match(/packs\/(\w+)\.svg/); if (m) packs.add(m[1]); });
  await setUp(page);
  await page.goto('/');
  await page.locator('#settingsBtn').click();
  await expect(page.locator('#packOptions label')).toHaveText(['Fluent', 'Arcade', 'Crayon', 'Tiles', 'Mono', /Emoji/]);
  await expect.poll(() => [...packs].sort()).toEqual(['fluent', 'previews']);
});

test('the settings menu opens, names the player and closes', async ({ page }) => {
  await setUp(page, { storage: { quizle_user: JSON.stringify({ id: 'u2', username: 'bob' }) } });
  await page.goto('/');
  await expect(page.locator('#screenIntro')).toHaveClass(/screen--active/);
  const button = page.locator('#settingsBtn');
  const menu   = page.locator('#settingsMenu');
  await expect(menu).toBeHidden();
  await expect(button).toHaveAttribute('aria-expanded', 'false');

  // The button toggles it
  await button.click();
  await expect(menu).toBeVisible();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#settingsPlayer')).toHaveText('Playing as bob');
  for (const choice of await page.locator('.settings-choice').all()) {
    const size = await choice.boundingBox();
    expect(Math.min(size?.width ?? 0, size?.height ?? 0)).toBeGreaterThanOrEqual(44);
  }
  await button.click();
  await expect(menu).toBeHidden();

  // Escape closes it and gives the focus back
  await button.click();
  await page.locator('#themeDark').check();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(button).toBeFocused();

  // So does a click elsewhere, which still does its job
  await button.click();
  await page.locator('#statsBtn').click();
  await expect(menu).toBeHidden();
  await expect(page.locator('#screenStats')).toHaveClass(/screen--active/);

  // Signed out: no player line
  await page.evaluate(() => localStorage.removeItem('quizle_user'));
  await button.click();
  await expect(menu).toBeVisible();
  await expect(page.locator('#settingsPlayer')).toBeHidden();
  await expect(page.locator('#signInBtn')).toBeVisible();
});

test('the results count down to the next quiz, then offer it', async ({ page }) => {
  await setUp(page, { storage: { [`quizle_finished_${TODAY}`]: '1', [`quizle_answers_${TODAY}`]: JSON.stringify(PATTERN) } });
  await page.clock.install({ time: new Date('2026-03-10T21:58:30Z') }); // 23:58:30 in Athens
  await page.goto('/');
  await expect(page.locator('#nextQuiz')).toHaveText('Next quiz in 2m');
  await expect(page.locator('#btnNextQuiz')).toBeHidden();

  await page.clock.fastForward('01:00');
  await expect(page.locator('#nextQuiz')).toHaveText('Next quiz in 1m');
  await page.clock.fastForward('00:45');
  await expect(page.locator('#nextQuiz')).toHaveText('A new quiz is ready!');
  await expect(page.locator('#btnNextQuiz')).toBeVisible();
});

for (const width of [320, 360, 390]) {
  test(`the longest category names fit in the tabs at ${width}px`, async ({ page }) => {
    const names = ['General Knowledge', 'Famous People', 'Art & Culture'];
    const day   = { ...DAY, categories: DAY.categories.map((cat, i) => ({ ...cat, name: names[i] })) };
    await page.setViewportSize({ width, height: 700 });
    await setUp(page, { questions: { [TODAY]: day } });
    await page.goto('/');
    await page.locator('#btnStartQuiz').click();
    await expect(page.locator('.tab-label')).toHaveText(names);
    // Every name on one line, so the tabs are equally tall. Up to 360px there are only icons.
    const lines = await page.locator('.tab-label').evaluateAll(els => els.map(el => el.getClientRects().length));
    expect(lines).toEqual(width > 360 ? [1, 1, 1] : [0, 0, 0]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  });

  test(`the header fits and the streak stays centred at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await setUp(page, { storage: { [`quizle_finished_${TODAY}`]: '1', [`quizle_answers_${TODAY}`]: JSON.stringify(PATTERN) } });
    await page.goto('/');
    await expect(page.locator('#leaderboardBtn')).toBeVisible();
    const box = async sel => {
      const b = await page.locator(sel).boundingBox();
      if (!b) throw new Error(`${sel} is not visible`);
      return { left: b.x, right: b.x + b.width };
    };
    const [streak, logo, stats] = [await box('#streakBadge'), await box('.logo-text'), await box('#statsBtn')];
    expect(Math.abs((streak.left + streak.right) / 2 - width / 2)).toBeLessThan(1);
    expect(streak.left - logo.right).toBeGreaterThanOrEqual(8);
    expect(stats.left - streak.right).toBeGreaterThanOrEqual(8);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  });
}
