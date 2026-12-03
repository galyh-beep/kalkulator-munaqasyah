/* Service worker PWA Kalkulator Munaqasyah (versi lengkap, mandiri) —
   network-first untuk halaman, cache-first untuk aset. Semua data
   pengguna tetap di localStorage dan tidak pernah dikirim ke server. */
const CACHE = 'kalkulator-munaqasyah-full-v1';
const ASSETS = [
  './', './index.html', './manifest.webmanifest',
  './styles.css', './app.js', './calc.js', './storage.js', './sheetConfig.js',
  './vendor/xlsx.full.min.js',
  './icon-192.png', './icon-512.png', './icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(event.request, copy));
          return response;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }
  event.respondWith(
    caches.match(event.request).then(
      (hit) =>
        hit ||
        fetch(event.request)
          .then((response) => {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(event.request, copy));
            return response;
          })
          .catch(() => caches.match(event.request))
    )
  );
});
