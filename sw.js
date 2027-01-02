// Cambia il numero a ogni modifica dell'app, altrimenti il telefono tiene la versione vecchia.
const CACHE = 'contanti-v21';
const FILE = ['./', 'index.html', 'tema.css', 'logic.js', 'quadro.js', 'museo.js', 'museo.css', 'compatto.css', 'karla.woff2', 'caveat.woff2', 'manifest.webmanifest', 'icon-192-granino-quadro.png', 'icon-512-granino-quadro.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(FILE.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((nomi) => Promise.all(nomi.filter((n) => n.startsWith('contanti-') && n !== CACHE).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request)));
});
