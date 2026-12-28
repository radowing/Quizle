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
  // Asking for the notifications while Chromium is still showing one can lose it:
  // give it a moment, and push again if it's missing
  await expect(async () => {
    await cdp.send('ServiceWorker.deliverPushMessage', { origin: new URL(page.url()).origin, registrationId, data: '' });
    await page.waitForTimeout(500);
    const shown = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      return (await registration.getNotifications()).map(n => [n.title, n.body, n.tag, new URL(n.badge).pathname, n.renotify]);
    });
    expect(shown).toEqual([['A new quiz', 'is waiting for you 🔥', 'daily-reminder', '/assets/badge-96.png', true]]);
  }).toPass({ timeout: 10_000 });
});

test('tapping the reminder tells an open page to show today', async ({ page, context }) => {
  await context.grantPermissions(['notifications']);
  await setUp(page);
  await page.goto('/');
  const started = context.waitForEvent('serviceworker');
  await page.evaluate(async () => {
    window.__messages = [];
    navigator.serviceWorker.addEventListener('message', e => window.__messages.push(e.data));
    await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
  });
  // Stands in for the tap: the browser gives tests no way to click a notification
  await (await started).evaluate(() => {
    const tap = Object.assign(new Event('notificationclick'), { notification: { close() {} }, waitUntil: p => p.catch(() => {}) });
    self.dispatchEvent(tap);
  });
  await expect.poll(() => page.evaluate(() => window.__messages)).toEqual(['open-today']);
});
