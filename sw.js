// Робота без інтернету. Під час кожного оновлення додатка змінюйте VERSION.
// Тут лежать лише файли додатка: історія тренувань зберігається окремо й не зачіпається.
const VERSION = '1.7.0';
const PREFIX = 'trenuvannya-vdoma-';
const CACHE = PREFIX + VERSION;
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'logic.js', 'program.js', 'art.js', 'manifest.webmanifest',
  'schemes/goblet-squat-side.webp', 'schemes/goblet-squat-angle.webp', 'schemes/goblet-squat-front.webp',
  'schemes/goblet-squat-side.mp4', 'schemes/goblet-squat-angle.mp4', 'schemes/goblet-squat-front.mp4',
  'schemes/floor-press-side.webp', 'schemes/floor-press-angle.webp', 'schemes/floor-press-front.webp',
  'schemes/floor-press-side.mp4', 'schemes/floor-press-angle.mp4', 'schemes/floor-press-front.mp4',
  'schemes/one-arm-row-side.webp', 'schemes/one-arm-row-angle.webp', 'schemes/one-arm-row-front.webp',
  'schemes/one-arm-row-side.mp4', 'schemes/one-arm-row-angle.mp4', 'schemes/one-arm-row-front.mp4',
  'schemes/romanian-deadlift-side.webp', 'schemes/romanian-deadlift-angle.webp', 'schemes/romanian-deadlift-front.webp',
  'schemes/romanian-deadlift-side.mp4', 'schemes/romanian-deadlift-angle.mp4', 'schemes/romanian-deadlift-front.mp4',
  'schemes/plank-side.webp', 'schemes/plank-angle.webp', 'schemes/plank-front.webp',
  'schemes/plank-side.mp4', 'schemes/plank-angle.mp4', 'schemes/plank-front.mp4',
  'schemes/reverse-lunge-side.webp', 'schemes/reverse-lunge-angle.webp', 'schemes/reverse-lunge-front.webp',
  'schemes/reverse-lunge-side.mp4', 'schemes/reverse-lunge-angle.mp4', 'schemes/reverse-lunge-front.mp4',
  'schemes/squat-to-press-side.webp', 'schemes/squat-to-press-angle.webp', 'schemes/squat-to-press-front.webp',
  'schemes/squat-to-press-side.mp4', 'schemes/squat-to-press-angle.mp4', 'schemes/squat-to-press-front.mp4',
  'schemes/bent-over-row-side.webp', 'schemes/bent-over-row-angle.webp', 'schemes/bent-over-row-front.webp',
  'schemes/bent-over-row-side.mp4', 'schemes/bent-over-row-angle.mp4', 'schemes/bent-over-row-front.mp4',
  'schemes/hammer-curl-side.webp', 'schemes/hammer-curl-angle.webp', 'schemes/hammer-curl-front.webp',
  'schemes/hammer-curl-side.mp4', 'schemes/hammer-curl-angle.mp4', 'schemes/hammer-curl-front.mp4',
  'schemes/triceps-extension-side.webp', 'schemes/triceps-extension-angle.webp', 'schemes/triceps-extension-front.webp',
  'schemes/triceps-extension-side.mp4', 'schemes/triceps-extension-angle.mp4', 'schemes/triceps-extension-front.mp4',
  'schemes/side-plank-side.webp', 'schemes/side-plank-angle.webp', 'schemes/side-plank-front.webp',
  'schemes/side-plank-side.mp4', 'schemes/side-plank-angle.mp4', 'schemes/side-plank-front.mp4',
  'schemes/front-squat-side.webp', 'schemes/front-squat-angle.webp', 'schemes/front-squat-front.webp',
  'schemes/front-squat-side.mp4', 'schemes/front-squat-angle.mp4', 'schemes/front-squat-front.mp4',
  'schemes/push-up-side.webp', 'schemes/push-up-angle.webp', 'schemes/push-up-front.webp',
  'schemes/push-up-side.mp4', 'schemes/push-up-angle.mp4', 'schemes/push-up-front.mp4',
  'schemes/floor-bridge-side.webp', 'schemes/floor-bridge-angle.webp', 'schemes/floor-bridge-front.webp',
  'schemes/floor-bridge-side.mp4', 'schemes/floor-bridge-angle.mp4', 'schemes/floor-bridge-front.mp4',
  'schemes/dead-bug-side.webp', 'schemes/dead-bug-angle.webp', 'schemes/dead-bug-front.webp',
  'schemes/dead-bug-side.mp4', 'schemes/dead-bug-angle.mp4', 'schemes/dead-bug-front.mp4',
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
