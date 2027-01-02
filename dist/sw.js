const SHELL_CACHE = "swf-shell-v6.20270102104724-6d6d112";
const ASSET_CACHE = "swf-assets-92f3f6162e2e";
const PRECACHE_URLS = [
  "./",
  "./index.html",
  "./styles.css?v=v6.20270102104724-6d6d112",
  "./app.js?v=v6.20270102104724-6d6d112",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(PRECACHE_URLS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== SHELL_CACHE && k !== ASSET_CACHE)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const reqUrl = new URL(event.request.url);
  if (reqUrl.origin !== self.location.origin) return;

  // Never cache version.json so forced update checks always hit origin
  if (reqUrl.pathname.endsWith("/version.json")) {
    event.respondWith(fetch(event.request, { cache: "no-store" }));
    return;
  }

  // Bypass SW for byte-range requests and MP4 videos so iOS Safari 206 streaming works natively
  if (event.request.headers.has("range") || reqUrl.pathname.indexOf("/assets/video/") !== -1) {
    return;
  }

  // Version-stamped shell JS/CSS bundles: cache-first in SHELL_CACHE to unlock V8/SW bytecode caching
  if (
    (reqUrl.pathname.endsWith("/app.js") || reqUrl.pathname.endsWith("/styles.css")) &&
    reqUrl.search.indexOf("v=v6.20270102104724-6d6d112") !== -1
  ) {
    event.respondWith(
      caches.open(SHELL_CACHE).then((cache) =>
        cache.match(event.request).then((cached) => {
          if (cached) return cached;
          return fetch(event.request).then((res) => {
            if (res && res.status === 200) cache.put(event.request, res.clone());
            return res;
          });
        })
      )
    );
    return;
  }

  // Static media assets: cache-first in ASSET_CACHE to save mobile bandwidth on JS updates
  if (
    reqUrl.pathname.indexOf("/assets/webp/") !== -1 ||
    reqUrl.pathname.indexOf("/assets/audio/") !== -1
  ) {
    event.respondWith(
      caches.open(ASSET_CACHE).then((cache) =>
        cache.match(event.request).then((cached) => {
          if (cached) return cached;
          return fetch(event.request, { cache: "no-cache" }).then((res) => {
            if (res && res.status === 200) cache.put(event.request, res.clone());
            return res;
          });
        })
      )
    );
    return;
  }

  // App shell (HTML/manifest/icons): network-first with no-cache to bypass CDN TTL
  event.respondWith(
    fetch(event.request, { cache: "no-cache" })
      .then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(SHELL_CACHE).then((cache) => cache.put(event.request, clone));
        }
        return res;
      })
      .catch(() => caches.match(event.request).then((cached) => cached || caches.match("./index.html")))
  );
});
