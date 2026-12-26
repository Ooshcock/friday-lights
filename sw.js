// Built into dist/sw.js by the plugin in vite.config.ts, which fills in VERSION and FILES.
const VERSION = "6af634b0ee647cbb";
const FILES = ["./","icon-180.png","icon-192.png","icon-512.png","index-CZFn6wWE.css","index-DfCRHup3.js","index.html","manifest.webmanifest"];

const PREFIX = `friday-lights:${self.registration.scope}:`;
const CACHE = PREFIX + VERSION;
const urlOf = (file) => new URL(file, self.registration.scope).href;

async function store(cache, file) {
  const res = await fetch(urlOf(file), { cache: 'reload' });
  if (!res.ok) throw new Error(`Could not download ${file}: ${res.status}`);
  // Safari refuses a redirected response for a page load, so store a plain copy.
  const clean = res.redirected ? new Response(await res.blob(), { headers: res.headers }) : res;
  await cache.put(urlOf(file), clean);
}

// Install fails as a whole if any file fails. A new version takes over at once instead of waiting for the next launch: an iPhone forgets a
// waiting version when the game is closed (WebKit bug 199110), so it would never start. The game that is open already has everything it needs in memory.
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => Promise.all(FILES.map((f) => store(cache, f)))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

// Check every file is still cached, and download any that iOS has thrown away.
self.addEventListener('message', (event) => {
  if (event.data !== 'verify') return;
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(CACHE);
      for (const file of FILES) {
        if (!(await cache.match(urlOf(file), { ignoreVary: true }))) await store(cache, file);
      }
      event.ports[0].postMessage(true);
    } catch {
      event.ports[0].postMessage(false);
    }
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = req.mode === 'navigate' ? urlOf('./') : req;
    return (await cache.match(key, { ignoreSearch: true, ignoreVary: true })) ?? fetch(req);
  })());
});
