// @ts-check
// sw.js shows the daily reminder. Needs the full Chromium: the headless shell
// that the other tests use always refuses notifications.

const { test, expect } = require('@playwright/test');
const { pageErrors, setUp } = require('./helpers');

test.use({ channel: 'chromium' });

test.afterEach(() => {
  expect(pageErrors.splice(0)).toEqual([]);
});

test('the service worker shows the reminder for an empty push', async ({ page, context }) => {
  await context.grantPermissions(['notifications']);
  await setUp(page);
  await page.goto('/');
  const cdp = await context.newCDPSession(page);
  const registered = new Promise(resolve => {
    cdp.on('ServiceWorker.workerRegistrationUpdated', ({ registrations }) => {
      if (registrations.length) resolve(registrations[0].registrationId);
    });
  });
  await cdp.send('ServiceWorker.enable');
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
  });
  const registrationId = await registered;
  await cdp.send('ServiceWorker.deliverPushMessage', { origin: new URL(page.url()).origin, registrationId, data: '' });
  await expect.poll(() => page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    return (await registration.getNotifications()).map(n => [n.title, n.body, n.tag]);
  })).toEqual([["Today's quiz is waiting", '9 questions. Keep your streak going!', 'daily-reminder']]);
});
