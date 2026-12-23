// Offline copy of the site. scripts/build-static-site.mjs fills in these three values;
// unbuilt source never registers this file.
const VERSION = "dev";
const SHELL = [];
const PYODIDE = "";

const SITE_CACHE = `it1140-${VERSION}`;
const PYTHON_CACHE = "it1140-pyodide";

self.addEventListener("install", (event) => {
  event.waitUntil(install());
});

async function install() {
  const cache = await caches.open(SITE_CACHE);
  await Promise.all(
    SHELL.map(async (address) => {
      // An address carries its content hash, so an unchanged file need not be downloaded again.
      const known = address.includes("?v=") && (await caches.match(address));
      if (known) return cache.put(address, known);
      const response = await fetch(address, address.includes("?v=") ? {} : { cache: "reload" });
      if (!response.ok) throw new Error(`${response.status} ${address}`);
      return cache.put(address, response);
    }),
  );
}

// A new version waits until the learner accepts it or closes the site, so a page that
// is already open keeps the files it was built with.
self.addEventListener("message", (event) => {
  if (event.data === "activate") self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(activate());
});

async function activate() {
  for (const name of await caches.keys()) {
    if (name.startsWith("it1140-") && name !== SITE_CACHE && name !== PYTHON_CACHE) await caches.delete(name);
  }
  const python = await caches.open(PYTHON_CACHE);
  for (const request of await python.keys()) if (!request.url.startsWith(PYODIDE)) await python.delete(request);
  await self.clients.claim();
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (request.mode === "navigate" && url.origin === location.origin && url.pathname === new URL("./", location).pathname) {
    event.respondWith(openPage(request));
  } else if (url.origin === location.origin && url.searchParams.has("v")) {
    event.respondWith(cacheFirst(SITE_CACHE, request));
  } else if (PYODIDE && request.url.startsWith(PYODIDE)) {
    // About 10 MB, kept only once the learner has run some Python.
    event.respondWith(cacheFirst(PYTHON_CACHE, request));
  }
});

// The newest page when online, the saved one when offline or on a stalled connection.
async function openPage(request) {
  const saved = await caches.match("./", { cacheName: SITE_CACHE });
  const online = fetch(request);
  if (!saved) return online;
  const slow = new Promise((resolve) => setTimeout(resolve, 4000, saved));
  return Promise.race([online, slow]).catch(() => saved);
}

async function cacheFirst(name, request) {
  const saved = await caches.match(request, { cacheName: name });
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok) {
    const copy = response.clone();
    caches
      .open(name)
      .then((cache) => cache.put(request, copy))
      .catch(() => {}); // Out of space: the page still gets its file.
  }
  return response;
}
