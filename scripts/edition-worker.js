const prefix = "noticias-edition-";
const version = prefix + "EDITION_VERSION";
const files = ASSET_INTEGRITY;
self.addEventListener("install", (event) => {
  const requests = Object.entries(files).map(
    ([file, integrity]) => new Request(file, { cache: "reload", integrity }),
  );
  event.waitUntil(caches.open(version).then((cache) => cache.addAll(requests)));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith(prefix) && name !== version)
          await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    (url.search && request.mode !== "navigate")
  )
    return;
  const path = url.pathname === "/index.html" ? "/" : url.pathname;
  if (!Object.hasOwn(files, path)) return;
  event.respondWith(
    (async () => {
      const stored = await caches.match(path, { cacheName: version });
      return stored ?? fetch(request);
    })(),
  );
});
