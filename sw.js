// Minimal passthrough service worker so ZYNK can be installed as a PWA
self.addEventListener("install", function () {
  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", function () {
  // Network-only passthrough: keeps API calls and assets always fresh
});
