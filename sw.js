// Service worker: shows the daily reminder and opens the quiz from it.
// It caches nothing. The push has no content, so the text lives here.

// A new version takes over at once, so a changed text shows from the next reminder
self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('push', event => {
  // One sentence on both: iPhones add "from Quizle" after the title, Android doesn't
  event.waitUntil(self.registration.showNotification('A new quiz', {
    body:  'is waiting for you 🔥',
    icon:  '/assets/icon-192.png',
    badge: '/assets/badge-96.png', // Android's small icon: only its shape counts
    tag:   'daily-reminder', // replaces yesterday's if it's still there…
    renotify: true,          // …and alerts again, which Android wouldn't otherwise
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (!open) return self.clients.openWindow('/');
    open.postMessage('open-today'); // it may still show an earlier day (js/next-quiz.js)
    return open.focus();
  })());
});
