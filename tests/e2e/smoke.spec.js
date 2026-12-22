// @ts-check
// Smoke tests of the player-facing behaviour: intro → quiz → results → share
// text, plus the special editions, persistence and failure states. They pin
// the behaviour the module split must keep unchanged.

const { test, expect } = require('@playwright/test');

const TODAY = '2026-03-10';                     // a Tuesday
const NOW   = new Date('2026-03-10T10:00:00Z'); // 12:00 in Europe/Athens
const EDITION_100DAY_DATE = '2026-07-04';

// 3 categories × 3 questions. The correct option is at index (qi + ci) % 4.
const DAY = {
  date: TODAY,
  categories: [
    { name: 'Geography', emoji: '🌍' },
    { name: 'Music', emoji: '🎵' },
    { name: 'Science', emoji: '🔬' },
  ].map((cat, ci) => ({
    ...cat,
    questions: [0, 1, 2].map(qi => ({
      q: `${cat.name} question ${qi + 1} <b>?</b>`,
      options: ['Alpha', 'Bravo', 'Charlie', 'Delta'].map(o => `${o} ${ci}${qi}`),
      answer: (qi + ci) % 4,
    })),
  })),
};

// 14 categories × 1 question, like the 100-day edition file.
const EDITION_DAY = {
  date: EDITION_100DAY_DATE,
  categories: Array.from({ length: 14 }, (_, ci) => ({
    name: `Category ${ci + 1}`,
    emoji: ['🧠', '📜', '🔬', '🌍', '⚽', '⚡', '🎨', '🎬', '🎵', '📺', '💻', '🦁', '🎮', '🌟'][ci],
    questions: [{ q: `Edition question ${ci + 1}`, options: ['A', 'B', 'C', 'D'], answer: 0 }],
  })),
};

// Which questions the full-day test answers correctly (6 of 9).
const PATTERN = [[true, false, true], [true, true, true], [false, false, true]];

const pageErrors = [];

// No uncaught errors in any page of any test.
test.afterEach(() => {
  const errors = pageErrors.splice(0);
  expect(errors).toEqual([]);
});

/** Fixed clock, no network beyond the local server, captured share text. */
async function setUp(page, { questions = { [TODAY]: DAY, [EDITION_100DAY_DATE]: EDITION_DAY }, storage = {} } = {}) {
  page.on('pageerror', err => pageErrors.push(err.message));
  await page.clock.setFixedTime(NOW);
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    return url.hostname === 'localhost' ? route.fallback() : route.abort();
  });
  await page.route('**/questions/*.json*', route => {
    const date = new URL(route.request().url()).pathname.match(/(\d{4}-\d{2}-\d{2})\.json$/)?.[1];
    const data = date && questions[date];
    return data ? route.fulfill({ json: data }) : route.fulfill({ status: 404, body: 'Not found' });
  });
  await page.addInitScript(seed => {
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, v);
    }
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async text => { window.__shared = text; } },
      configurable: true,
    });
  }, storage);
}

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
  await expect(page.locator('#dateBadge')).toHaveText('Mar 10, 2026');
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
      await expect(page.locator('#questionNumber')).toHaveText(`Category ${ci + 1} · Question ${qi + 1}`);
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
  await expect(page.locator('#resultsTrophy')).toHaveText('◇');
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
  await expect(page.locator('#dateBadge')).toHaveText('Mar 10, 2026');

  expect(await sharedText(page)).toBe([
    '🎉 Quizle · 100 Day Edition – Jul 4, 2026',
    '',
    '🧠🟩  📜🟩  🔬🟥',
    '🌍🟩  ⚽🟩  ⚡🟥',
    '🎨🟩  🎬🟩  🎵🟥',
    '📺🟩  💻🟩  🦁🟥',
    '🎮🟩  🌟🟩',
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

test('World Cup skin: trophy, dots and share text', async ({ page }) => {
  await setUp(page, {
    storage: {
      [`quizle_answers_${TODAY}`]: JSON.stringify(PATTERN),
      [`quizle_finished_${TODAY}`]: '1',
    },
  });
  await page.goto('/?worldcup=1');
  await expect(page.locator('body')).toHaveClass(/world-cup/);
  await expect(page.locator('#screenResults')).toHaveClass(/screen--active/);
  await expect(page.locator('#resultsTrophy')).toHaveText('🌍');
  await expect(page.locator('#leaderboardBtn')).toHaveText('⚽');
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', 'assets/favicon-worldcup.png');
  await expect(page.locator('.result-category-row').first().locator('.result-dot')).toHaveText(['⚽', '🧤', '⚽']);

  expect(await sharedText(page)).toBe([
    '🧩 Quizle – Mar 10, 2026',
    '',
    '🌍 Geography', '⚽🧤⚽', '',
    '🎵 Music', '⚽⚽⚽', '',
    '🔬 Science', '🧤🧤⚽', '',
    'Hat-tricks: 🎩',
    'Score: 6/9',
    'Play at quizle.me',
  ].join('\n'));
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

test('theme and icon pack toggles are remembered', async ({ page }) => {
  await setUp(page);
  await page.goto('/');
  await expect(page.locator('#screenIntro')).toHaveClass(/screen--active/);
  await expect(page.locator('body')).not.toHaveClass(/dark/);
  await page.locator('#themeToggle').click();
  await expect(page.locator('body')).toHaveClass(/dark/);

  await expect(page.locator('#introCategoryPreview use').first()).toHaveAttribute('href', 'assets/packs/2-tone-color.svg#icon-cat_geography');
  await page.locator('#styleToggleBtn').click(); // 2-tone-color → 2-tone
  await expect(page.locator('#introCategoryPreview use').first()).toHaveAttribute('href', 'assets/packs/2-tone.svg#icon-cat_geography');
  await page.locator('#styleToggleBtn').click(); // → filled
  await page.locator('#styleToggleBtn').click(); // → emoji
  await expect(page.locator('#introCategoryPreview .icon-slot').first()).toHaveText('🌍');

  await page.reload();
  await expect(page.locator('body')).toHaveClass(/dark/);
  await expect(page.locator('#introCategoryPreview .icon-slot').first()).toHaveText('🌍');
});
