/* Jaanch service worker – makes the app open with no signal.
   App files: served from cache, refreshed in the background.
   Fonts and the text-reader engine: cached on first use.
   /api and weather: always live (the app keeps its own weather copy). */
const VERSION = 'jaanch-2.0.0';
const SHELL = [
  '/', '/index.html', '/css/app.css', '/manifest.webmanifest', '/assets/icon.svg', '/assets/icon-192.png',
  '/js/i18n.js', '/js/rules.js', '/js/vision.js', '/js/weather.js', '/js/core.js', '/js/views.js',
  '/data/local.json', '/data/problems.json', '/data/register.json'
];
const CDN = /^(https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net|unpkg\.com|tessdata\.projectnaptha\.com))/;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin && url.pathname.startsWith('/api/')) return;
  if (/open-meteo\.com$/.test(url.hostname)) return;

  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(r => { const c = r.clone(); caches.open(VERSION).then(x => x.put('/index.html', c)); return r; })
      .catch(() => caches.match('/index.html')));
    return;
  }
  if (CDN.test(req.url)) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => { const c = r.clone(); caches.open(VERSION).then(x => x.put(req, c)); return r; })));
    return;
  }
  if (url.origin === location.origin) {
    e.respondWith(caches.match(req).then(hit => {
      const net = fetch(req).then(r => { if (r.ok) { const c = r.clone(); caches.open(VERSION).then(x => x.put(req, c)); } return r; }).catch(() => hit);
      return hit || net;
    }));
  }
});
