// Same-origin public application shell only. The app validates and stores
// match data separately. Network always takes precedence for HTML.
const store = "umt-shell-v1";
function asset(url) {
  return (
    url.origin === self.location.origin &&
    /^\/(?:_next\/static|assets|fonts|backgrounds|showroom|players)\//.test(
      url.pathname,
    )
  );
}
self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});
self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});
self.addEventListener("message", (event) => {
  if (event.data?.type !== "warm" || !Array.isArray(event.data.urls)) return;
  event.waitUntil(
    (async () => {
      const cache = await caches.open(store);
      await Promise.allSettled(
        ["/", ...event.data.urls.filter((s) => asset(new URL(s)))].map(
          async (path) => {
            if (path !== "/" && (await cache.match(path))) return;
            const response = await fetch(path);
            if (response.ok) await cache.put(path, response);
          },
        ),
      );
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const home =
    req.mode === "navigate" &&
    url.origin === self.location.origin &&
    url.pathname === "/";
  if (!home && !asset(url)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(store).catch(() => null);
      try {
        const response = await fetch(req);
        if (response.ok && cache) {
          const write = cache
            .put(home ? "/" : req, response.clone())
            .catch(() => {});
          event.waitUntil(write);
        }
        return response;
      } catch (error) {
        const saved = await cache?.match(home ? "/" : req);
        if (saved) return saved;
        throw error;
      }
    })(),
  );
});
