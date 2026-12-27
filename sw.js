/* Grow With Organic — Service Worker (App Shell Caching for Fast PWA Launch) */
const CACHE_NAME = "gwo-app-shell-v10";
const APP_SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./config.js",
  "./vegetables.js",
  "./firebase-sync.js",
  "./app.js",
  "./manifest.json",
  "./assets/icon-96.png",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/splash-logo-v2.jpg",
  "./assets/yam.jpg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  // Always fetch fresh config/network for external images (Wikimedia) & QR codes
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Network-first for app files so Netlify updates appear right away, fallback to cache offline
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
