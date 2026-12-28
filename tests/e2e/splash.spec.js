// @ts-check
// The splash: the logo that covers the page while the app opens.

const { test, expect } = require('@playwright/test');
const { DAY, pageErrors, setUp } = require('./helpers');

test.afterEach(() => {
  expect(pageErrors.splice(0)).toEqual([]);
});

/** Holds back the day's questions until `release()` is called. */
async function holdQuestions(page) {
  let release = () => {};
  const held = new Promise(resolve => { release = () => resolve(undefined); });
  await page.route('**/questions/*.json*', async route => {
    await held;
    await route.fulfill({ json: DAY });
  });
  return release;
}

test('covers the page until the quiz is ready, then leaves', async ({ page }) => {
  await setUp(page);
  const release = await holdQuestions(page);
  await page.goto('/');
  await expect(page.locator('#splash')).toBeVisible();
  await expect(page.locator('#splash')).not.toHaveClass(/splash--done/);

  release();
  await expect(page.locator('#splash')).toHaveCount(0);
  await expect(page.locator('#screenIntro')).toBeVisible();
});

test('gives way to the loading screen on a slow connection', async ({ page }) => {
  await setUp(page);
  const release = await holdQuestions(page);
  await page.goto('/');
  await expect(page.locator('#splash')).toBeVisible();
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 5000 });
  await expect(page.locator('#loadingText')).toHaveText("Loading today's quiz…");

  release();
  await expect(page.locator('#screenIntro')).toBeVisible();
});

test('gives way to the retry button when the questions fail to load', async ({ page }) => {
  await setUp(page, { questions: {} });
  await page.goto('/');
  await expect(page.locator('#splash')).toHaveCount(0);
  await expect(page.locator('#loadingRetryBtn')).toBeVisible();
});

for (const [theme, storage, background, bar] of /** @type {const} */ ([
  ['light', {}, 'rgb(247, 247, 245)', '#ffffff'],
  ['dark', { quizle_dark: '1' }, 'rgb(17, 17, 16)', '#1c1c1a'],
])) {
  test(`is ${theme} from the first thing drawn`, async ({ page }) => {
    await setUp(page, { storage });
    await page.route('**/js/main.js', route => route.abort()); // only the page and its stylesheet
    await page.goto('/');
    await expect(page.locator('#splash')).toBeVisible();
    await expect(page.locator('#splash')).toHaveCSS('background-color', background);
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', bar);
  });
}

test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('the logo stays still, and the splash still leaves', async ({ page }) => {
    await setUp(page);
    const release = await holdQuestions(page);
    await page.goto('/');
    await expect(page.locator('.splash-logo')).toHaveCSS('animation-iteration-count', '1');
    await expect(page.locator('.splash-logo')).toHaveCSS('opacity', '1');
    release();
    await expect(page.locator('#splash')).toHaveCount(0);
  });
});
