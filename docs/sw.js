// Keeps a complete copy of the game on the phone. Bump VERSION whenever any file changes.
const VERSION = 'groundwork-22';
const FILES = ['./', './index.html', './style.css', './ui.js', './engine.js', './data.js', './scene.js', './save.js',
  './town.js', './events.js', './matchview.js', './sound.js', './land.js', './face.js', './market.js', './marketui.js', './stadium.js', './stadiumui.js', './world.js', './worldui.js', './look.js', './condition.js', './office.js', './officeui.js', './europe.js', './staff.js', './training.js', './staffui.js', './people.js', './loans.js', './peopleui.js', './stats.js', './statsui.js', './takeover.js', './takeoverui.js',
  './manifest.webmanifest', './fonts/barlow-condensed-600.woff2', './fonts/barlow-condensed-800.woff2',
  './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', e => {
  // addAll fails as a whole if one file fails, so a half-saved copy can never be used.
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('groundwork-') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async c =>
    (await c.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' && await c.match('./index.html')) || fetch(e.request)));
});
