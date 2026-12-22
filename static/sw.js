const key = "beximco-pharma-v1";
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches.open(key).then(async (c) => {
      const response = await fetch("/", { cache: "no-store" });
      const html = await response.clone().text();
      await c.put("/", response);
      await c.addAll([
        "/icon192.png",
        "/icon512.png",
        "/manifest.webmanifest",
        ...Array.from(html.matchAll(/"(\/assets\/[^"]+)"/g), (m) => m[1]),
      ]);
      await self.skipWaiting();
    }),
  ),
);
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (
    e.request.method !== "GET" ||
    url.origin !== location.origin ||
    !/^\/(assets\/|icon\d+\.png|manifest\.webmanifest|$)/.test(url.pathname)
  )
    return;
  e.respondWith(
    (async () => {
      const c = await caches.open(key);
      try {
        const response = await fetch(e.request);
        if (response.ok) await c.put(e.request, response.clone());
        return response;
      } catch {
        return (await c.match(e.request)) || Response.error();
      }
    })(),
  );
});
