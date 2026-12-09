/* Bounce Lab service worker.
   Network first: when you're online you always get the newest files (no stale versions).
   Offline, it falls back to whatever you've played before. Only this site's own files are
   handled; Firebase, fonts and analytics go straight to the network. */
const CACHE = 'bouncelab-v8';
const CORE = ['./', 'index.html', 'games.js', 'lab/config.js', 'lab/store.js', 'lab/lab.js', 'lab/lab.css',
  'manifest.webmanifest', 'assets/concrete.png', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

// the four games too, so they open on a plane (each file on its own: one miss never blocks the rest)
const GAMES = ['games/bouncer/', 'games/bouncer/index.html', 'games/smashball/', 'games/smashball/index.html',
  'games/ascent/', 'games/ascent/index.html', 'games/summit/', 'games/summit/index.html', 'https://az-build.github.io/playground/back.js'];
['bouncer', 'smashball', 'ascent', 'summit'].forEach(g => GAMES.push(`games/${g}/manifest.webmanifest`, `games/${g}/icons/icon.svg`, `games/${g}/icons/apple-touch-icon.png`));

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled([...CORE, ...GAMES].map(u => c.add(u)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('bouncelab-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) { // fonts: saved copy first so games look right offline
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return res; })));
    return;
  }
  if (url.origin !== location.origin) return;
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
