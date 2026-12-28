// Service worker: shows the daily reminder and opens the quiz from it.
// It caches nothing. The push has no content, so the text lives here.

self.addEventListener('push', event => {
  event.waitUntil(self.registration.showNotification("Today's quiz is waiting", {
    body: '9 questions. Keep your streak going!',
    icon: '/assets/icon-192.png',
    tag:  'daily-reminder',
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    return open ? open.focus() : self.clients.openWindow('/');
  })());
});
