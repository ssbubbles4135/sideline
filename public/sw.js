// Keeps game and practice pages available when the signal drops.
const CACHE = "sideline-v1";
const OFFLINE_PAGES = /^\/(games|teams\/[^/]+\/practice)\/[^/]+$/;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  // Built files have a hash in their name, so a saved copy is always right.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(caches.match(request).then((hit) => hit ?? fetchAndSave(request)));
  } else if (request.mode === "navigate" && OFFLINE_PAGES.test(url.pathname)) {
    event.respondWith(fetchAndSave(request).catch(async () => (await caches.match(url.pathname)) ?? Response.error()));
  }
});

async function fetchAndSave(request) {
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(CACHE);
    await cache.put(request.mode === "navigate" ? new URL(request.url).pathname : request, response.clone());
  } else if (response.status === 404 && request.mode === "navigate") {
    // Deleted, or this coach was removed from the team.
    await (await caches.open(CACHE)).delete(new URL(request.url).pathname);
  }
  return response;
}
