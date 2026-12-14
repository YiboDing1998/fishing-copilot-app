/* Web preview notifications (src/services/push.web.ts): show the server's push, and open its link when tapped. */
self.addEventListener('push', (event) => {
  const m = event.data ? event.data.json() : {};
  event.waitUntil(self.registration.showNotification(m.title || 'Fishing Copilot', { body: m.body || '', tag: m.tag, data: { url: m.url || '/' } }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data.url;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((open) => {
      if (open.length) {
        open[0].postMessage({ type: 'fc-open', url });
        return open[0].focus();
      }
      return self.clients.openWindow(url);
    }),
  );
});
