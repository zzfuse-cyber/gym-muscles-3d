// מכונות כושר 3D – service worker (עובד גם בלי אינטרנט)
// כשמעדכנים קבצים: להעלות את מספר הגרסה כדי שהטלפונים יקבלו את העדכון
const CACHE = 'gym3d-2';
const FILES = [
  './',
  'index.html',
  'app.js',
  'machines.js',
  'face.js',
  'bmi.js',
  'body.bin.gz',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
  'vendor/three.module.min.js',
  'vendor/jsm/controls/OrbitControls.js',
  'vendor/jsm/environments/RoomEnvironment.js',
  'vendor/jsm/geometries/RoundedBoxGeometry.js'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(r => r || fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => req.mode === 'navigate' ? caches.match('./') : Response.error())));
});
