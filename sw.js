const CACHE_NAME = 'pmg-hub-v83.0';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') {
    return;
  }
  const isSameOrigin = req.url.startsWith(self.location.origin);
  if (isSameOrigin) {
    event.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
  } else {
    event.respondWith(
      fetch(req).catch(() => caches.match(req))
    );
  }
});

// Client postMessage notification handler
self.addEventListener('message', (event) => {
  if (event.data && event.data.action === 'showNotification') {
    const title = event.data.title || "⚡ PMG Performance Hub";
    const options = {
      body: event.data.body || "New update in PMG Sales Hub.",
      icon: "https://cdn-icons-png.flaticon.com/512/2966/2966327.png",
      badge: "https://cdn-icons-png.flaticon.com/512/2966/2966327.png",
      vibrate: [200, 100, 200],
      data: { url: event.data.url || "./index.html" }
    };
    self.registration.showNotification(title, options);
  }
});

// Native Web Push Event Handler (W3C VAPID Lockscreen & Foreground)
self.addEventListener('push', (event) => {
  let title = "⚡ PMG Performance Hub";
  let body = "New update in PMG Sales Hub.";
  let url = "./index.html";
  let tag = "pmg-alert-" + Date.now();

  if (event.data) {
    try {
      const data = event.data.json();
      if (data.message && typeof data.message === "object") {
        title = data.message.title || data.title || title;
        body = data.message.message || data.message.body || body;
        url = data.message.click || data.message.url || data.click || data.url || url;
        tag = data.message.tag || data.tag || tag;
      } else {
        title = data.title || title;
        body = data.body || data.message || body;
        url = data.url || data.click || url;
        tag = data.tag || tag;
      }
    } catch (e) {
      body = event.data.text() || body;
    }
  }

  const options = {
    body: body,
    icon: "https://cdn-icons-png.flaticon.com/512/2966/2966327.png",
    badge: "https://cdn-icons-png.flaticon.com/512/2966/2966327.png",
    vibrate: [200, 100, 200],
    data: { url: url },
    tag: tag,
    renotify: true
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const rawUrl = (event.notification.data && event.notification.data.url) || './index.html';
  const targetUrl = new URL(rawUrl, self.location.href).href;

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.includes('pmgareasales')) {
          if (client.url !== targetUrl && 'navigate' in client) {
            return client.navigate(targetUrl).then((navClient) => {
              return (navClient && 'focus' in navClient) ? navClient.focus() : client.focus();
            }).catch(() => ('focus' in client ? client.focus() : undefined));
          }
          if ('focus' in client) {
            return client.focus();
          }
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
