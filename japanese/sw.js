// Offline cache for Nihongo dojo. Bump VERSION when files change.
const VERSION = "nihongo-v43";
const CORE = ["./","./index.html","./app.js","./overlay.js","./puzzles.js","./speak.js","./kana.js","./watch.js","./game.js","./toons.js","./quests.js","./village.js","./village3d.js","./crowd.js","./sound.js","./vendor/three.min.js","./stick.js","./manifest.webmanifest","./icons/icon-192.png","./icons/icon-512.png",
  "./data/kanji.json","./data/vocab.json","./data/sentences.json","./data/grammar.json","./data/memory.json","./data/strokes.json","./data/hooks.json","./data/overlays.json","./voices/index.json","./voices/common.mp3","./voices/village.mp3","./voices/kana.mp3","./data/village.json"];
// The Realistic look of the samurai game (about 11 MB). Never fetched at install: only kept for offline play once the player has chosen it.
const REALISTIC = ["./real.js","./cast.js","./people.js","./post.js","./world.js","./beasts.js","./epic.js","./fight.js","./neon.js","./temple.js","./carving.js",...["tex.webp","nor.webp","skin.webp","hair.webp","props.webp","people.bin","walks.bin","c/horse.bin","c/dog.bin"].map(f => "./world/" + f),
  ..."samurai master ronin ninja shadow oni blueoni viking musketeer spaniard knight zulu mali smith doctor armourer butcher lady1 lady2 lady3 lady4 man1 man2 man3 man4".split(" ").map(k => `./world/g/${k}.bin`),
  ..."samurai master man lady manb ninja viking musket spain knight zulu mali oni".split(" ").map(k => `./world/c/${k}.bin`),
  ..."young_asian_male old_asian_male middleage_asian_male young_asian_female young_caucasian_male young_caucasian_male2 middleage_caucasian_male young_caucasian_female young_african_male middleage_african_male eyebrow001 lash eyebrow006 ponytail01 short01 short02 short03 long01 male_casualsuit05 male_casualsuit05_n shoes02".split(" ").map(k => `./world/t/${k}.webp`)];
self.addEventListener("message", e => { if (e.data !== "keep-realistic") return; e.waitUntil(caches.open(VERSION).then(c => Promise.all(REALISTIC.map(async f => { if (!await c.match(f)) await c.add(f).catch(() => {}); })))); });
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
