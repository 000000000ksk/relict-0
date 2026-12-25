const CACHE_NAME = "relict-0-v2.10";
const ASSETS = [
  "./",
  "./index.html",
  "./relict-theme.css",
  "./relict-layout.css",
  "./relict-bedrock.js",
  "./relict-core.js",
  "./relict-crypto.js",
  "./relict-storage.js",
  "./relict-alice-audio.js",
  "./relict-vault.js",
  "./relict-cassette.js",
  "./relict-app.js",
  "./manifest.json",
  "./favicon.svg",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches.match(event.request).then(cached => cached || fetch(event.request))
  );
});
