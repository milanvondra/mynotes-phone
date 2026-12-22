// Offline cache for the phone app. The build writes a new BUILD_ID into this file
// (scripts/stamp-sw.mjs), so every deploy reinstalls the worker, precaches the new
// shell and assets, and drops the old cache on activate.
const BUILD_ID = "f226360ad354";
const CACHE = `milan-notes-${BUILD_ID}`;
// Every built file under assets/ (written by the build). Unstamped, it is a string.
const PRECACHE = ["assets/PhoneApp-C4NvvE_e.css","assets/PhoneApp-MxQFSUWY.js","assets/index-BJjJJYY3.js","assets/index-Dd_W8EC6.css"];
const INDEX = new URL("./index.html", self.registration.scope).href;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // Cache the shell and every built asset (lazy chunks included), so the
      // first offline start works.
      const res = await fetch(INDEX, { cache: "reload" });
      await cache.put(INDEX, res);
      const files = Array.isArray(PRECACHE) ? PRECACHE : [];
      await Promise.all(
        files.map((f) => cache.add(new URL(f, self.registration.scope).href).catch(() => {})),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((n) => n !== CACHE).map((n) => caches.delete(n)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Never touch other hosts (api.github.com in particular).
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(req, { ignoreSearch: req.mode === "navigate" });
      const refresh = fetch(req)
        .then((res) => {
          if (res.ok) cache.put(req, res.clone());
          return res;
        })
        .catch(() => undefined);
      if (cached) {
        event.waitUntil(refresh);
        return cached;
      }
      const res = await refresh;
      if (res) return res;
      if (req.mode === "navigate") {
        const index = await cache.match(INDEX);
        if (index) return index;
      }
      return Response.error();
    })(),
  );
});
