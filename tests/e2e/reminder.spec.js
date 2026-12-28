// @ts-check
// The daily reminder's switch in the settings and what it stores. The push
// service is a stand-in; service-worker.spec.js covers the notification.

const { test, expect } = require('@playwright/test');
const { TODAY, PATTERN, pageErrors, setUp } = require('./helpers');

test.afterEach(() => {
  expect(pageErrors.splice(0)).toEqual([]);
});

const ENDPOINT = 'https://fcm.googleapis.com/fcm/send/device-1';
const FINISHED = {
  [`quizle_answers_${TODAY}`]: JSON.stringify(PATTERN),
  [`quizle_finished_${TODAY}`]: '1',
};

const supabaseMock = () => ({
  calls: [],
  rpc: { save_push_subscription: () => null, delete_push_subscription: () => null },
  rest: { 'GET users': () => [{ streak: 1, streak_last: TODAY }] },
});

/** Stand-ins for the browser's permission prompt and push service. */
async function fakePush(page, { permission = 'default', answer = 'granted' } = {}) {
  await page.addInitScript(({ permission, answer, endpoint }) => {
    let current = permission;
    let subscription = null;
    Object.defineProperty(Notification, 'permission', { get: () => current });
    Notification.requestPermission = async () => (current = answer);
    PushManager.prototype.subscribe = async options => {
      window.__pushOptions = options;
      return (subscription = { endpoint, unsubscribe: async () => { subscription = null; return true; } });
    };
    PushManager.prototype.getSubscription = async () => subscription;
  }, { permission, answer, endpoint: ENDPOINT });
}

async function openSettings(page) {
  await page.goto('/');
  await page.locator('#settingsBtn').click();
}

test('the switch turns the reminder on and off', async ({ page }) => {
  const supabase = supabaseMock();
  await fakePush(page);
  await setUp(page, { supabase, storage: { quizle_user: JSON.stringify({ id: 'u2', username: 'bob' }) } });
  await openSettings(page);
  const toggle = page.getByRole('switch', { name: 'Daily reminder' });
  await expect(toggle).not.toBeChecked();
  await expect(page.locator('#reminderNote')).toHaveText("Every day at 20:00 (Greek time), only if you haven't played yet.");
  const row = await page.locator('.settings-switch').boundingBox();
  expect(row?.height).toBeGreaterThanOrEqual(44);

  await page.locator('.settings-switch').click();
  await expect(toggle).toBeEnabled();
  await expect(toggle).toBeChecked();
  await expect(toggle).toBeFocused();
  expect(supabase.calls.filter(c => c.rpc)).toEqual([
    { rpc: 'save_push_subscription', args: { p_endpoint: ENDPOINT, p_user_id: 'u2', p_last_played: null } },
  ]);
  expect(await page.evaluate(() => window.__pushOptions)).toMatchObject({ userVisibleOnly: true });

  await toggle.press('Space');
  await expect(toggle).toBeEnabled();
  await expect(toggle).not.toBeChecked();
  await expect.poll(() => supabase.calls.filter(c => c.rpc).at(-1))
    .toEqual({ rpc: 'delete_push_subscription', args: { p_endpoint: ENDPOINT } });
});

test('with the reminder on, a visit reports that today is played', async ({ page }) => {
  const supabase = supabaseMock();
  await fakePush(page, { permission: 'granted' });
  await setUp(page, { supabase, storage: { ...FINISHED, quizle_reminder: '1' } });
  await openSettings(page);
  await expect(page.locator('#reminderSwitch')).toBeChecked();
  await expect.poll(() => supabase.calls.find(c => c.rpc)?.args)
    .toEqual({ p_endpoint: ENDPOINT, p_user_id: null, p_last_played: TODAY });
});

test('a refused permission explains itself and disables the switch', async ({ page }) => {
  await fakePush(page, { answer: 'denied' });
  await setUp(page);
  await openSettings(page);
  await page.locator('.settings-switch').click();
  await expect(page.locator('#reminderNote')).toContainText('Notifications are blocked');
  await expect(page.locator('#reminderSwitch')).toBeDisabled();
  await expect(page.locator('#reminderSwitch')).not.toBeChecked();
});

test('the switch stays off when the database cannot be reached', async ({ page }) => {
  await fakePush(page);
  await setUp(page);
  await openSettings(page);
  await page.locator('.settings-switch').click();
  await expect(page.locator('#toast')).toHaveText("Couldn't turn on the reminder. Try again.");
  await expect(page.locator('#reminderSwitch')).toBeEnabled();
  await expect(page.locator('#reminderSwitch')).not.toBeChecked();
});

test.describe('on an iPhone', () => {
  test.use({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });

  test('Safari says to add Quizle to the Home Screen', async ({ page }) => {
    await fakePush(page);
    await setUp(page);
    await openSettings(page);
    await expect(page.locator('#reminderNote')).toContainText('add Quizle to your Home Screen first');
    await expect(page.locator('#reminderSwitch')).toBeDisabled();
  });

  test('the Home Screen app can turn it on', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
    await fakePush(page);
    await setUp(page);
    await openSettings(page);
    await expect(page.locator('#reminderSwitch')).toBeEnabled();
  });
});
