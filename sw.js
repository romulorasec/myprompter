const CACHE_NAME = "teleprompter-pro-v10";
const APP_SHELL = ["./", "./index.html", "./manifest.json", "./icon.svg"];
const SHELL_URLS = new Set(APP_SHELL.map(path => new URL(path, self.registration.scope).href));
const INDEX_URL = new URL("./index.html", self.registration.scope).href;

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_SHELL.map(path => new Request(path, { cache: "reload" })));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith("teleprompter-pro-") && key !== CACHE_NAME)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  const isNavigation = request.mode === "navigate";
  // The OAuth callback uses the app shell, but its query must never enter the cache.
  if (isNavigation && url.search) return;
  if (!SHELL_URLS.has(url.href)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    if (!isNavigation) return (await cache.match(request)) || fetch(request);

    try {
      const response = await fetch(request, { cache: "no-cache" });
      if (response.ok) {
        try { await cache.put(request, response.clone()); } catch {}
      }
      return response;
    } catch {
      return (await cache.match(request)) || cache.match(INDEX_URL);
    }
  })());
});
