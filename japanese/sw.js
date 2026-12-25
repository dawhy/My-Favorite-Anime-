// Offline cache for Nihongo dojo. Bump VERSION when files change.
const VERSION = "nihongo-v24";
const CORE = ["./","./index.html","./app.js","./overlay.js","./puzzles.js","./speak.js","./kana.js","./watch.js","./game.js","./toons.js","./quests.js","./village.js","./village3d.js","./vendor/three.min.js","./stick.js","./manifest.webmanifest","./icons/icon-192.png","./icons/icon-512.png",
  "./data/kanji.json","./data/vocab.json","./data/sentences.json","./data/grammar.json","./data/memory.json","./data/strokes.json","./data/hooks.json","./data/overlays.json","./voices/index.json","./voices/common.mp3","./voices/village.mp3","./voices/kana.mp3","./data/village.json"];
self.addEventListener("install", e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  const sameOrigin = url.origin === location.origin;
  const font = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!sameOrigin && !font) return;
  // Network first for app code (so updates arrive), cache first for data and fonts.
  const code = sameOrigin && (/\.(html|js)$|\/$/.test(url.pathname) || /\/feed\/[^/]+\.json$/.test(url.pathname));
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    if (code) {
      try { const r = await fetch(e.request); if (r.ok) cache.put(e.request, r.clone()); return r; }
      catch (x) { return (await cache.match(e.request, {ignoreSearch: true})) || cache.match("./index.html"); }
    }
    const hit = await cache.match(e.request, {ignoreSearch: true});
    if (hit) return hit;
    const r = await fetch(e.request);
    if (r.ok || r.type === "opaque") cache.put(e.request, r.clone());
    return r;
  })());
});
