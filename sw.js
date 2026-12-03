const CACHE_VERSION = "danceflix-pwa-v1";
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const DATA_CACHE = `${CACHE_VERSION}-data`;
const APP_SHELL = [
  new URL("./index.html", self.registration.scope).href,
  new URL("./styles.css", self.registration.scope).href,
  new URL("./app.js", self.registration.scope).href,
  new URL("./manifest.json", self.registration.scope).href
];
const APP_PATHS = new Map(APP_SHELL.map((asset) => [new URL(asset).pathname, asset]));

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    await Promise.all(APP_SHELL.map(async (asset) => {
      const request = new Request(asset, { cache: "reload" });
      const response = await fetch(request);
      if (!response.ok) throw new Error(`No se pudo precargar el recurso de la aplicación: ${asset}`);
      await cache.put(asset, response);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith("danceflix-pwa-") && key !== SHELL_CACHE && key !== DATA_CACHE)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin === "https://docs.google.com" && url.pathname.includes("/gviz/tq")) {
    event.respondWith(networkFirstCsv(request));
    return;
  }

  if (url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    const indexUrl = new URL("./index.html", self.registration.scope).href;
    event.respondWith(cacheFirst(request, indexUrl));
    return;
  }

  const shellAsset = APP_PATHS.get(url.pathname);
  if (shellAsset) event.respondWith(cacheFirst(request, shellAsset));
});

async function cacheFirst(request, cacheKey) {
  const cache = await caches.open(SHELL_CACHE);
  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  const response = await fetch(request);
  if (response.ok) await cache.put(cacheKey, response.clone());
  return response;
}

async function networkFirstCsv(request) {
  const cache = await caches.open(DATA_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) {
      try {
        await cache.put(request.url, response.clone());
      } catch (error) {
        console.warn("No se pudo actualizar la copia offline de Google Sheets:", error);
      }
      return response;
    }
    return (await cache.match(request.url)) || response;
  } catch (error) {
    const cached = await cache.match(request.url);
    if (cached) return cached;
    return new Response("No hay conexión ni una copia guardada de la hoja.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" }
    });
  }
}
