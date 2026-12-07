/* Service Worker – Friseurmobil Kasse
   Speichert alle App-Dateien im Cache, damit die Kasse ohne Internet läuft.
   WICHTIG: Bei jeder Änderung an der App die VERSION erhöhen,
   sonst laden die iPads weiter die alte Fassung aus dem Cache. */
const VERSION = 'fm-kasse-1.5.2';
const FILES = [
  './',
  './index.html',
  './manifest.json',
  './css/app.css',
  './js/db.js',
  './js/pdf.js',
  './js/tse.js',
  './js/app.js',
  './js/cloud.js',
  './js/team.js',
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
  './img/logo-pdf.jpg',
  './img/hermes.jpg',
  './img/bill-10.jpg',
  './img/bill-20.jpg',
  './img/bill-50.jpg',
  './img/bill-100.jpg',
  './media/idle.mp4'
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
  /* Videos fragt Safari stückweise an (Range). Aus dem Cache wird das passende Stück geliefert. */
  const range = req.headers.get('range');
  if (range) {
    e.respondWith(caches.match(req.url, { ignoreSearch: true }).then(async (hit) => {
      if (!hit) return fetch(req);
      const buf = await hit.arrayBuffer();
      const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
      let start = m[1] ? parseInt(m[1], 10) : 0, end = m[2] ? parseInt(m[2], 10) : buf.byteLength - 1;
      if (!m[1] && m[2]) { start = buf.byteLength - parseInt(m[2], 10); end = buf.byteLength - 1; }
      end = Math.min(end, buf.byteLength - 1);
      return new Response(buf.slice(start, end + 1), { status: 206, statusText: 'Partial Content', headers: { 'Content-Type': hit.headers.get('Content-Type') || 'video/mp4', 'Content-Range': 'bytes ' + start + '-' + end + '/' + buf.byteLength, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' } });
    }));
    return;
  }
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
