/* Nihongo Blocks service worker: network-first, so updates show up without bumping a version.
   Online: every file is fetched fresh (bypassing the browser's HTTP cache) and the copy is saved.
   Offline or slow (over 4 s): the saved copy is used, so the app still opens anywhere.
   CACHE only needs a new number to purge copies of files that were removed. */
try {
  importScripts("audio/manifest.js"); /* defines self.KANA_SOUNDS: the clips to keep for offline use */
} catch (e) {}
const CACHE = "nihongo-blocks-v28";
const FILES = [
  "./",
  "index.html",
  "styles.css",
  "app.js",
  "data.js",
  "kana.js",
  "sentences.js",
  "manifest.json",
  "icon.svg",
  "icon-192.png",
  "icon-512.png",
  "audio/manifest.js",
  ...(self.KANA_SOUNDS || "")
    .split(" ")
    .filter(Boolean)
    .map((c) => "audio/" + Array.from(c, (x) => x.codePointAt(0).toString(16)).join("-") + ".mp3"),
];
const SLOW_MS = 4000;

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(networkFirst(req));
});

async function fromCache(req) {
  const hit = await caches.match(req, { ignoreSearch: true });
  if (hit) return hit;
  if (req.mode === "navigate") {
    const page = (await caches.match("index.html")) || (await caches.match("./"));
    if (page) return page;
  }
  return Response.error();
}

async function networkFirst(req) {
  /* keep fetching in the background even if we give up waiting, so the saved copy still gets refreshed */
  const net = fetch(req, { cache: "no-cache" }).then(async (res) => {
    if (res && res.ok) {
      const c = await caches.open(CACHE);
      await c.put(req, res.clone());
    }
    return res;
  });
  net.catch(() => {});
  try {
    const res = await Promise.race([
      net,
      new Promise((_, rej) => setTimeout(() => rej(new Error("slow")), SLOW_MS)),
    ]);
    if (res.ok || res.status === 304) return res;
    return (await caches.match(req, { ignoreSearch: true })) || res;
  } catch (err) {
    return fromCache(req);
  }
}
