/* Service worker for مجمع سبأ روكب (PWA) */
const CACHE = 'saba-rokab-v1';
const SHELL = [
  './',
  './index.html',
  './manifest.json',
  './js/saba-effects.js',
  './js/push.js',
  './images/favicon-192.png',
  './images/apple-touch-icon.png',
  './images/logo.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(SHELL).catch(function () {}); })
  );
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  // Never cache Supabase API or external
  if (url.hostname !== self.location.hostname) return;
  if (url.pathname.indexOf('/rest/') !== -1) return;
  // Network-first for navigations
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
        return res;
      }).catch(function () { return caches.match(req).then(function (r) { return r || caches.match('./index.html'); }); })
    );
    return;
  }
  // Cache-first for static assets
  e.respondWith(
    caches.match(req).then(function (cached) {
      if (cached) return cached;
      return fetch(req).then(function (res) {
        if (res && res.status === 200) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return cached; });
    })
  );
});

self.addEventListener('push', function (e) {
  var data = {};
  try { data = e.data ? e.data.json() : {}; } catch (err) { data = { title: 'مجمع سبأ روكب', body: e.data ? e.data.text() : '' }; }
  var title = data.title || 'مجمع سبأ روكب للبنين';
  var options = {
    body: data.body || 'خبر جديد من المجمع',
    icon: 'images/favicon-192.png',
    badge: 'images/favicon-96.png',
    dir: 'rtl',
    lang: 'ar',
    data: { url: data.url || '/Almkla.cr7/#news' },
    vibrate: [100, 50, 100]
  };
  e.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var target = (e.notification.data && e.notification.data.url) ? e.notification.data.url : '/Almkla.cr7/#news';
  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        if (list[i].url.indexOf('/Almkla.cr7') !== -1) {
          list[i].focus();
          list[i].navigate(target);
          return;
        }
      }
      return clients.openWindow(target);
    })
  );
});