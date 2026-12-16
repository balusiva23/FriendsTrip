self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// Minimal pass-through fetch listener for PWA installability
// without caching stale authenticated or real-time Firestore requests.
self.addEventListener("fetch", () => {});
