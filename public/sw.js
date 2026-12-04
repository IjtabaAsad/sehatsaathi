/* SehatSaathi Parent PWA minimal service worker */
const CACHE_NAME = "sehatsaathi-pwa-v1";

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(["/pwa-icon.svg", "/manifest.json"]).catch(() => undefined);
    })
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  // Always hit live network for API calls and page navigations so medical state stays real-time.
  if (event.request.method !== "GET" || url.pathname.startsWith("/api/")) {
    return;
  }
  if (url.pathname === "/pwa-icon.svg" || url.pathname === "/manifest.json") {
    event.respondWith(
      caches.match(event.request).then((cached) => cached || fetch(event.request))
    );
  }
});
