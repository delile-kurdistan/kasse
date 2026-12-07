/* Service Worker – Friseurmobil Kasse
   Speichert alle App-Dateien im Cache, damit die Kasse ohne Internet läuft.
   WICHTIG: Bei jeder Änderung an der App die VERSION erhöhen,
   sonst laden die iPads weiter die alte Fassung aus dem Cache. */
const VERSION = 'fm-kasse-1.3.0';
const FILES = [
  './',
  './index.html',
  './manifest.json',
  './css/app.css',
  './js/db.js',
  './js/pdf.js',
  './js/tse.js',
  './js/app.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './img/herren.jpg',
  './img/bart.jpg',
  './img/augen.jpg',
  './img/waschen.jpg',
  './img/damen.jpg',
  './img/wachsg.jpg',
  './img/bartf.jpg',
  './img/shampoo.jpg',
  './img/wachs.jpg',
  './img/tru.jpg',
  './img/mobil.jpg',
  './img/capri.jpg',
  './img/logo.png',
  './img/logo-pdf.jpg'
];

self.addEventListener('install', (e) => {
  // cache: 'reload' umgeht den Zwischenspeicher des Browsers, damit garantiert die neuen Dateien geladen werden.
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req).catch(() => {
        if (req.mode === 'navigate') return caches.match('./index.html');
        return Response.error();
      });
    })
  );
});
