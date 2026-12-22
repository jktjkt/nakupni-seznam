const CACHE = 'nakupni-seznam-12';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon.svg', 'favicon.svg', 'icon-180.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Prefers the network, but a bad signal must not keep the app from opening.
const PATIENCE = 3000;

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  url.search = '';
  const network = fetch(e.request, { cache: 'no-cache' }).then(async r => {
    if (r.type === 'opaqueredirect') return r;
    if (!r.ok) throw r;
    const copy = r.clone();
    const cache = await caches.open(CACHE);
    await cache.put(url.href, copy);
    return r;
  });
  e.waitUntil(network.catch(() => {}));
  e.respondWith((async () => {
    const cached = await caches.match(url.href);
    if (!cached) return network.catch(r => r instanceof Response ? r : Response.error());
    const late = new Promise(done => setTimeout(done, PATIENCE, cached));
    return Promise.race([network.catch(() => cached), late]);
  })());
});
