/* eslint-disable no-restricted-globals */
// Vases Connect — Service Worker Web Push Handlers

self.addEventListener('push', function (event) {
  let payload = {
    title: 'Vases Connect',
    body: 'Nouveau message reçu sur votre espace Vases Connect.',
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    url: '/#chat',
    tag: 'vases-connect-msg',
    senderId: undefined,
    broadcastId: undefined,
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = {
        ...payload,
        ...parsed,
      };
    } catch {
      try {
        const text = event.data.text();
        if (text) payload.body = text;
      } catch {}
    }
  }

  const options = {
    body: payload.body,
    icon: payload.icon || '/pwa-192x192.png',
    badge: payload.badge || '/pwa-192x192.png',
    tag: payload.tag || 'vases-connect-msg',
    renotify: true,
    vibrate: [200, 100, 200],
    data: {
      url: payload.url || '/#chat',
      senderId: payload.senderId || null,
      broadcastId: payload.broadcastId || null,
    },
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();

  const notifData = (event.notification && event.notification.data) || {};
  const targetUrl = notifData.url || '/#chat';
  const senderId = notifData.senderId || null;

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then(function (clientList) {
        for (let i = 0; i < clientList.length; i++) {
          const client = clientList[i];
          if ('focus' in client) {
            client.focus();
            if ('postMessage' in client) {
              client.postMessage({
                type: 'vases:push-navigate',
                url: targetUrl,
                senderId: senderId,
              });
            }
            return;
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      })
  );
});
