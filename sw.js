// Робота без інтернету. Під час кожного оновлення додатка змінюйте VERSION.
// Тут лежать лише файли додатка: історія тренувань зберігається окремо й не зачіпається.
const VERSION = '1.4.0';
const PREFIX = 'trenuvannya-vdoma-';
const CACHE = PREFIX + VERSION;
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'logic.js', 'program.js', 'art.js', 'manifest.webmanifest',
  'schemes/goblet-squat-side.webp', 'schemes/goblet-squat-angle.webp', 'schemes/goblet-squat-front.webp',
  'schemes/goblet-squat-side.mp4', 'schemes/goblet-squat-angle.mp4', 'schemes/goblet-squat-front.mp4',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  const key = e.request.mode === 'navigate' ? 'index.html' : e.request;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(key, { ignoreSearch: true });
    if (hit) return hit;
    // Файлів немає (наприклад, їх видалив інший додаток на тій самій адресі): беремо з мережі й зберігаємо знову.
    const res = await fetch(e.request);
    if (res.ok) await c.put(key, res.clone());
    return res;
  }));
});
