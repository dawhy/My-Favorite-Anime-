// Watch: an endless vertical feed of Japanese video clips with tappable subtitles.
{
const N = window.NIHONGO, K = window.KANA, esc = N.esc;
const $ = s => document.querySelector(s);
const root = $("#v-watch");
const LSK = "nihongo.watch";
let pref = {furi: true, ro: true, en: true, slow: false, sound: false, lvl: 5, target: 0.8, parrot: false};
let kw = new Set();   // words you told us you know ("Too easy")
let seen = new Set();
try { const o = JSON.parse(localStorage.getItem(LSK) || "{}"); Object.assign(pref, o.pref || {}); seen = new Set(o.seen || []); kw = new Set(o.kw || []);
  if (!o.v2) { pref.ro = true; pref.en = true; } } catch (e) {}   // v2: all three subtitle lines on by default
const savePref = () => { try { localStorage.setItem(LSK, JSON.stringify({v2: 1, pref, seen: [...seen].slice(-5000), kw: [...kw].slice(-8000)})); } catch (e) {} };

let index = null, chunkQueue = [], pool = [], queue = [], slides = [], active = -1, player = null, ticker = null, loading = false, ytReady = null, started = false;
let fails = 0;   // clips in a row that failed to load
const HAS_KANJI = /[㐀-鿿]/;

/* ---------- data ---------- */
async function loadIndex() {
  try { const r = await fetch("data/feed/index.json", {cache: "no-cache"}); index = r.ok ? await r.json() : {chunks: []}; }
  catch (e) { index = {chunks: []}; }
  chunkQueue = [...(index.chunks || [])].sort(() => Math.random() - .5);
}
async function nextChunk() {
  while (chunkQueue.length) {
    const c = chunkQueue.shift();
    try { const r = await fetch("data/feed/" + c.f); if (r.ok) { const arr = await r.json(); if (Array.isArray(arr)) return arr; } } catch (e) {}
  }
  return null;
}
/* ---------- level matching: show clips where you know about 80% of the words ---------- */
const SKIP_POS = /助詞|助動詞|補助記号|記号|空白|接尾辞|接頭辞/;
let VLV = null;
function vocabLevels() {
  if (VLV && VLV.size) return VLV;
  VLV = new Map();
  (N.D.vocab || []).forEach(v => { [v.jp, K.toH(v.kana || "")].forEach(w => { if (w && (!VLV.has(w) || VLV.get(w) < v.lvl)) VLV.set(w, v.lvl); }); });
  return VLV;
}
function cardWords() {
  const out = new Set(), C = N.cards ? N.cards() : {};
  for (const id in C) {
    const c = C[id]; if (!(c.reps > 0 || c.st === "rev")) continue;
    const m = /^(?:v|vr|w):([^|]+)\|(.*)$/.exec(id); if (m) { out.add(m[1]); out.add(K.toH(m[2])); }
  }
  return out;
}
function clipWords(c) {
  if (c._w) return c._w;
  const ws = new Map();
  c.lines.forEach(L => L.k.forEach(([s, key]) => {
    if (!key) return; const [lemma, reading, pos] = key.split("|");
    if (SKIP_POS.test(pos || "") || /^[0-9０-９]+$/.test(s)) return;
    ws.set(lemma, K.toH(reading || ""));
  }));
  return (c._w = ws);
}
function isKnown(lemma, reading, ctx) {
  if (kw.has(lemma) || ctx.cards.has(lemma)) return true;
  const lv = ctx.lv.get(lemma) ?? ctx.lv.get(reading);
  if (lv != null) return pref.lvl > 0 && lv >= pref.lvl;        // N5 learner knows N5 words; N3 learner knows N5–N3
  return pref.lvl > 0 && pref.lvl <= 2;                         // not in the app's lists: assume advanced learners know it
}
function fit(c, ctx) {
  ctx = ctx || {lv: vocabLevels(), cards: cardWords()};
  const ws = clipWords(c); let k = 0;
  ws.forEach((r, l) => { if (isKnown(l, r, ctx)) k++; });
  return ws.size ? k / ws.size : 1;
}
const added = new Set();
async function more() {
  if (loading) return; loading = true;
  try {
    // keep a few chunks loaded so there is a choice of clips at your level
    let avail = () => pool.filter(c => !added.has(c.id) && !seen.has(c.id));
    while (avail().length < 60) { const arr = await nextChunk(); if (!arr) break; pool.push(...arr); }
    let cand = avail();
    if (cand.length < 12) cand = cand.concat(pool.filter(c => !added.has(c.id) && seen.has(c.id)));   // watched everything: allow repeats
    if (!cand.length && pool.length) { added.clear(); slides.forEach(x => added.add(x._clip.id)); cand = pool.filter(c => !added.has(c.id)); }
    const ctx = {lv: vocabLevels(), cards: cardWords()};
    cand.forEach(c => { c._fit = fit(c, ctx); c._rank = Math.abs(c._fit - pref.target) + Math.random() * 0.06; });
    cand.sort((a, b) => a._rank - b._rank).slice(0, 12).forEach(c => { added.add(c.id); addSlide(c); });
  } finally { loading = false; }
}

/* ---------- rendering ---------- */
function tokHTML(line, li) {
  return line.k.map(([s, key, r], ti) => {
    if (!key) return `<span class="pn">${esc(s)}</span>`;
    const ruby = pref.furi && HAS_KANJI.test(s) && r && r !== s ? `<ruby>${esc(s)}<rt>${esc(r)}</rt></ruby>` : esc(s);
    const pos = (key.split("|")[2] || "");
    return `<button class="w ${/助詞|助動詞/.test(pos) ? "gp" : ""}" data-l="${li}" data-t="${ti}">${ruby}</button>`;
  }).join("");
}
function addSlide(clip) {
  const el = document.createElement("section");
  el.className = "slide"; el.dataset.i = slides.length;
  const link = clip.v ? `https://www.youtube.com/watch?v=${encodeURIComponent(clip.v)}&t=${Math.floor(clip.s)}s` : (/^https:\/\//.test(clip.page || "") ? clip.page : "");
  el.innerHTML = `<div class="vid">${clip.v ? `<img loading="lazy" alt="" onerror="this.remove()" src="https://i.ytimg.com/vi/${encodeURIComponent(clip.v)}/hqdefault.jpg">` : `<div class="vtitle">${esc(clip.title)}</div>`}<div class="ph"></div></div>
  <div class="subs"><div class="prv"></div><div class="cur"></div><div class="ro"></div><div class="en"></div><div class="rp" hidden></div></div>
  <div class="vbar"><div class="vt"><b>${esc(clip.title)}</b><span>${esc(clip.ch)}</span></div>
  <div class="vfit">${fitBadge(clip)}<span class="sp"></span><button data-a="hard" title="Show me easier clips">😵 Too hard</button><button data-a="easy" title="I know these words: show harder clips">😎 Too easy</button></div>
  <div class="vc"><button data-a="prev" aria-label="Previous line">⏮</button><button data-a="replay" aria-label="Replay line">⟲</button><button data-a="next" aria-label="Next line">⏭</button><button data-a="say" aria-label="Say this line" title="Say this line">🎤</button><button data-a="parrot" class="${pref.parrot ? "on" : ""}" aria-label="Repeat after each line" title="Parrot Back: pause after each line so you can repeat it">🦜</button><button data-a="lvl" aria-label="My level" title="My level">🎯</button>
  <button data-a="slow" class="${pref.slow ? "on" : ""}" aria-label="Slow down">0.75×</button><button data-a="furi" class="${pref.furi ? "on" : ""}" aria-label="Furigana">あ</button><button data-a="ro" class="${pref.ro ? "on" : ""}" aria-label="Romaji">Ro</button><button data-a="en" class="${pref.en ? "on" : ""}" aria-label="English">EN</button><button data-a="guess" class="${pref.guess ? "on" : ""}" aria-label="Guess first" title="Guess first: the English stays blurred until you tap it">🤔</button>
  ${link ? `<a href="${esc(link)}" target="_blank" rel="noopener" aria-label="Open the original video">↗</a>` : ""}</div></div>`;
  el._clip = clip; el._line = -1; el._asked = new Set(); el._asking = false;
  showLine(el, 0, true);
  $("#feed").append(el); slides.push(el); io.observe(el);
}
function showLine(el, li, force) {
  const c = el._clip; if (!c.lines.length) return;
  li = Math.max(0, Math.min(c.lines.length - 1, li));
  if (li === el._line && !force) return;
  el._line = li;
  const L = c.lines[li], P = c.lines[li - 1];
  el.querySelector(".prv").innerHTML = P ? esc(P.t) : "";
  el.querySelector(".cur").innerHTML = tokHTML(L, li);
  const ro = el.querySelector(".ro"); ro.textContent = lineRomaji(L); ro.hidden = !pref.ro;
  const en = el.querySelector(".en"), lit = L.en ? "" : literal(c, L);
  en.innerHTML = L.en ? esc(L.en) + (L.mt ? ` <span class="mt" title="Machine translation">auto</span>` : "") : lit ? `<span class="lit">≈ ${esc(lit)}</span>` : "";
  en.hidden = !pref.en || !en.innerHTML;
  en.classList.toggle("blur", !!pref.guess && !!L.en);   // guess first: tap to see the English
  en.onclick = () => en.classList.remove("blur");
}
/* romaji for a whole line, built from each word's reading; endings stick to their word */
const PUNCT = {"。": ".", "、": ",", "？": "?", "！": "!", "?": "?", "!": "!", "…": "…", "「": "\"", "」": "\""};
const GLUE = /助動詞|接尾辞/, GLUE_P = new Set(["て", "で", "ば", "たり", "だり", "ちゃ", "じゃ"]);
function lineRomaji(L) {
  const words = [];
  for (const [s, key, r] of L.k) {
    if (!key) { const p = PUNCT[s.trim()]; if (p && words.length) words[words.length - 1].tail += p; continue; }
    const pos = key.split("|")[2] || "", kana = r || (/^[\u3040-\u30ff]+$/.test(s) ? s : "");
    const lemma = key.split("|")[0], glue = words.length && ((GLUE.test(pos) && lemma !== "だ" && lemma !== "です") || (pos === "助詞" && GLUE_P.has(s)));
    if (glue && kana) { words[words.length - 1].kana += kana; continue; }
    words.push({kana, raw: kana ? "" : s.replace(/[０-９Ａ-Ｚａ-ｚ]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0)), part: pos === "助詞" ? s : "", tail: ""});
  }
  return words.map(w => {
    const r = w.raw || (w.part === "は" ? "wa" : w.part === "へ" ? "e" : w.part === "を" ? "o" : K.kanaToRomaji(w.kana));
    return r + w.tail;
  }).join(" ").replace(/\s+/g, " ").trim();
}
/* word-by-word meaning, shown until a line has a real English translation */
function literal(c, L) {
  const out = [];
  for (const [s, key] of L.k) {
    if (!key) continue; const d = c.d[key]; if (!d) continue;
    if (/助詞|助動詞|接尾辞/.test(key.split("|")[2] || "")) continue;
    const g = (d[2] || "").split(/[;,(]/)[0].trim(); if (g && out[out.length - 1] !== g) out.push(g);
  }
  return out.slice(0, 12).join(" · ");
}
function lineAt(c, t) { let li = 0; c.lines.forEach((L, i) => { if (t >= L.a - 0.15) li = i; }); return li; }

/* ---------- YouTube player ---------- */
function loadYT() {
  if (ytReady) return ytReady;
  ytReady = new Promise((res, rej) => {
    if (window.YT && YT.Player) return res();
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev && prev(); res(); };
    const s = document.createElement("script"); s.src = "https://www.youtube.com/iframe_api"; s.onerror = rej; document.head.append(s);
    setTimeout(() => rej(new Error("timeout")), 12000);
  });
  return ytReady;
}
function stop() {
  clearInterval(ticker); ticker = null;
  if (player) { try { player.destroy(); } catch (e) {} player = null; }
  slides.forEach(s => s.classList.remove("live"));
}
async function activate(i) {
  if (i === active && player) return;
  active = i; stop();
  const el = slides[i]; if (!el) return;
  const c = el._clip; seen.add(c.id); savePref();
  if (i > slides.length - 5) more();
  if (!started) return;
  if (!c.v) {
    el.classList.add("live");
    const box = el.querySelector(".ph"); box.innerHTML = "";
    player = htmlPlayer(c, box, el, i);
    ticker = setInterval(() => {
      if (!player) return;
      const t = player.getCurrentTime();
      if (t > c.e || t < c.s - 2) { if (t > c.e && parrotEnd(el, c)) return; el._asked.clear(); player.seekTo(c.s); return; }
      tick(el, c, t);
    }, 150);
    return;
  }
  try { await loadYT(); } catch (e) { unavailable(); return; }
  if (active !== i) return;
  el.classList.add("live");
  const box = el.querySelector(".ph"); box.innerHTML = "<div></div>";
  let playing = false;
  player = new YT.Player(box.firstChild, {
    videoId: c.v, width: "100%", height: "100%",
    playerVars: {start: Math.floor(c.s), end: Math.ceil(c.e), playsinline: 1, rel: 0, modestbranding: 1, cc_load_policy: 0, iv_load_policy: 3, controls: 1, fs: 0, autoplay: 1, mute: pref.sound ? 0 : 1},
    events: {
      onReady: e => { if (pref.slow) e.target.setPlaybackRate(.75); e.target.playVideo(); if (!pref.sound) soundBtn(el, true); },
      onStateChange: e => { if (e.data === 1) playing = true; if (e.data === 0) { player.seekTo(c.s, true); player.playVideo(); } },
      onError: () => { el.classList.add("bad"); el.querySelector(".ph").innerHTML = `<p class="err">This video can't play here. Swipe on.</p>`; setTimeout(() => { if (active === i) go(i + 1); }, 1200); }
    }
  });
  ticker = setInterval(() => {
    if (!player || !player.getCurrentTime) return;
    const t = player.getCurrentTime();
    if (t > c.e) { if (parrotEnd(el, c)) return; el._asked.clear(); player.seekTo(c.s, true); return; }
    tick(el, c, t);
  }, 200);
}
/* ---------- Parrot Back: repeat each line after the speaker ---------- */
const lineKana = L => L.k.map(([s, key, r]) => key ? (r || s) : "").join("");
const lineTarget = (c, li) => { const L = c.lines[li]; return {jp: L.t, kana: lineKana(L), ro: lineRomaji(L), en: L.en || "", id: "vl:" + c.id + ":" + li}; };
function tick(el, c, t) {
  if (el._asking) return;
  const li = lineAt(c, t);
  if (pref.parrot && window.SPEAK?.supported && li === el._line + 1 && el._line >= 0 && !el._asked.has(el._line)) { parrotBack(el, c, el._line); return; }
  showLine(el, li);
}
function parrotEnd(el, c) {
  if (el._asking) return true;
  const last = c.lines.length - 1;
  if (pref.parrot && window.SPEAK?.supported && last >= 0 && el._line === last && !el._asked.has(last)) { parrotBack(el, c, last); return true; }
  return false;
}
function parrotBack(el, c, li) {
  el._asking = true; el._asked.add(li);
  try { player && player.pauseVideo(); } catch (e) {}
  showLine(el, li, true);
  const box = el.querySelector(".rp"); box.hidden = false; el.classList.add("asking"); el.querySelector(".subs").scrollTop = 0;
  SPEAK.ask(lineTarget(c, li), box, {title: "🦜 Your turn: say the line you just heard", auto: true, closeOnResult: true, skipLabel: "Skip ▶"}).then(() => {
    box.innerHTML = ""; box.hidden = true; el._asking = false; el.classList.remove("asking");
    if (slides[active] === el && player) { if (li < c.lines.length - 1) showLine(el, li + 1, true); player.playVideo(); }
  });
}
function fitBadge(c) {
  const f = c._fit ?? fit(c), p = Math.round(f * 100);
  const cls = f >= 0.9 ? "easy" : f >= 0.65 ? "good" : "hard";
  return `<span class="fitb ${cls}" title="Share of this clip's words you know">🎯 You know ${p}% of the words</span>`;
}
function levelSheet() {
  const sheet = $("#wsheet");
  const opts = [[0, "Just starting"], [5, "N5 · Beginner"], [4, "N4 · Elementary"], [3, "N3 · Intermediate"], [2, "N2 · Upper-intermediate"], [1, "N1 · Advanced"]];
  sheet.innerHTML = `<div class="wsh"><h3 style="margin-top:0">🎯 Your level</h3>
    <p class="small muted">The feed picks clips where you know about ${Math.round(pref.target * 100)}% of the words, so you understand most of it and stretch a little. Words you've reviewed and words from clips you marked “Too easy” count as known.</p>
    <div class="row">${opts.map(([v, t]) => `<button class="sm ${pref.lvl === v ? "pri" : ""}" data-lv="${v}">${t}</button>`).join("")}</div>
    <div class="row" style="margin-top:12px"><span class="small muted">${kw.size} words marked known</span><span class="sp"></span>${kw.size ? `<button class="sm" id="lv-reset">Reset known words</button>` : ""}<button class="sm" id="lv-x">Close</button></div></div>`;
  sheet.hidden = false;
  const close = () => { sheet.hidden = true; };
  $("#lv-x").onclick = close; sheet.onclick = e => { if (e.target === sheet) close(); };
  if ($("#lv-reset")) $("#lv-reset").onclick = () => { kw.clear(); savePref(); refit(); levelSheet(); };
  sheet.querySelectorAll("[data-lv]").forEach(b => b.onclick = () => { pref.lvl = +b.dataset.lv; savePref(); refit(); close(); toast("Level set. New clips will match it."); });
}
function refit() {
  const ctx = {lv: vocabLevels(), cards: cardWords()};
  slides.forEach(s => { s._clip._fit = fit(s._clip, ctx); const b = s.querySelector(".fitb"); if (b) b.outerHTML = fitBadge(s._clip); });
  // drop clips not yet watched, so the next ones are picked for the new level
  slides.slice(active + 2).forEach(s => { io.unobserve(s); added.delete(s._clip.id); s.remove(); });
  slides = slides.slice(0, Math.max(active + 2, 0)); more();
}
function toast(msg) {
  let t = $("#w-toast"); if (!t) { t = document.createElement("div"); t.id = "w-toast"; document.body.append(t); }
  t.textContent = msg; t.className = "show"; clearTimeout(t._t); t._t = setTimeout(() => t.className = "", 2600);
}
function htmlPlayer(c, box, el, i) {
  const v = document.createElement("video");
  v.playsInline = true; v.setAttribute("playsinline", ""); v.preload = "auto"; v.muted = !pref.sound; v.controls = false;
  // Try each copy in turn. WebM first where the browser plays it (Chrome, Android, Firefox); MP4 first otherwise (iPhone).
  // A copy that loads with no picture (0×0, sound only) counts as a failure, and the next one is tried.
  const webmOK = !!v.canPlayType('video/webm; codecs="vp9"');
  const list = (c.srcs || []).filter(s => /^(https:\/\/|data\/)/.test(s.src) && (!s.type || v.canPlayType(s.type)))
    .sort((x, y) => webmOK ? /webm/.test(y.type) - /webm/.test(x.type) : /mp4/.test(y.type) - /mp4/.test(x.type));
  const fail = () => {
    el.classList.add("bad"); fails++;
    const link = c.page ? `<a href="${esc(c.page)}" target="_blank" rel="noopener">Open it on Wikimedia</a>` : "";
    if (fails >= 4) { box.innerHTML = `<p class="err">Videos aren't loading on this connection right now. The subtitles below still work; tap words to learn them. ${link}</p>`; return; }
    box.innerHTML = `<p class="err">This video can't play here. Skipping… ${link}</p>`;
    setTimeout(() => { if (active === i) go(i + 1); }, 1500);
  };
  v.addEventListener("playing", () => { fails = 0; }, {once: true});
  let k = -1, seeked = false;
  const next = () => { k++; if (k >= list.length) { fail(); return; } seeked = false; v.src = list[k].src; v.load(); };
  const start = () => v.play().catch(() => { v.muted = true; soundBtn(el, true); v.play().catch(() => {}); });
  v.addEventListener("error", () => { if (v.getAttribute("src")) next(); });
  v.addEventListener("loadedmetadata", () => {
    if (!v.videoWidth) { next(); return; }
    if (!seeked) { seeked = true; v.currentTime = c.s; }
    v.playbackRate = pref.slow ? .75 : 1; start();
  });
  setTimeout(next);
  v.addEventListener("ended", () => { v.currentTime = c.s; v.play().catch(() => {}); });
  v.addEventListener("click", () => v.paused ? v.play() : v.pause());
  box.append(v);
  if (v.muted) soundBtn(el, true);
  return {
    getCurrentTime: () => v.currentTime, seekTo: t => { v.currentTime = t; }, playVideo: () => v.play().catch(() => {}), pauseVideo: () => v.pause(),
    getPlayerState: () => v.paused ? 2 : 1, setPlaybackRate: r => { v.playbackRate = r; }, unMute: () => { v.muted = false; }, setVolume: () => {},
    destroy: () => { v.pause(); v.removeAttribute("src"); v.innerHTML = ""; v.load(); v.remove(); }
  };
}
function soundBtn(el, on) {
  let b = el.querySelector(".snd");
  if (!on) { b && b.remove(); return; }
  if (b) return;
  b = document.createElement("button"); b.className = "snd"; b.textContent = "🔇 Tap for sound";
  b.onclick = () => { pref.sound = true; savePref(); try { player.unMute(); player.setVolume(100); player.playVideo(); } catch (e) {} b.remove(); };
  el.querySelector(".vid").append(b);
}
function unavailable() {
  $("#feed").innerHTML = `<div class="wempty"><h3>Videos play in the phone app</h3><p>This window can't load outside video. Open the app at its own address (and add it to your home screen) to watch:</p><p><a href="https://dawhy.github.io/My-Favorite-Anime-/japanese/#watch" target="_blank" rel="noopener">dawhy.github.io/My-Favorite-Anime-/japanese</a></p></div>`;
}
function go(i) { const el = slides[Math.max(0, i)]; if (el) el.scrollIntoView({behavior: "smooth"}); }

const io = new IntersectionObserver(es => { es.forEach(e => { if (e.isIntersecting && e.intersectionRatio > .6) activate(+e.target.dataset.i); }); }, {threshold: [.6]});

/* ---------- word sheet ---------- */
function vocabMatch(lemma, reading) {
  return (N.D.vocab || []).find(v => v.jp === lemma) || (N.D.vocab || []).find(v => v.kana === reading && (v.jp === lemma || v.jp === reading));
}
function openWord(el, li, ti) {
  const c = el._clip, L = c.lines[li], [surf, key, sr] = L.k[ti], d = c.d[key] || [surf, sr || "", "", ""];
  const [lemma, reading, gloss, pos] = d;
  const wasPlaying = player && player.getPlayerState && player.getPlayerState() === 1;
  if (wasPlaying) player.pauseVideo();
  const v = vocabMatch(lemma, reading);
  const roma = K.sentenceRomaji(sr || reading || surf);
  const sheet = $("#wsheet");
  sheet.innerHTML = `<div class="wsh"><div class="row"><span class="jp wbig">${esc(surf)}</span>${v && v.pic ? `<span class="em" style="font-size:52px">${esc(v.pic)}</span>` : ""}<span class="sp"></span><button class="sm say" data-say="${esc(reading || surf)}">▶ Hear</button></div>
  <div class="wrd"><span class="jp">${esc(sr || reading)}</span> · ${esc(roma)}</div>
  ${lemma !== surf ? `<div class="small">Dictionary form: <b class="jp">${esc(lemma)}</b> <span class="muted">${esc(reading)} · ${esc(K.kanaToRomaji(reading))}</span></div>` : ""}
  <div class="row" style="margin:8px 0"><span class="chip">${esc(pos || "word")}</span>${v ? `<span class="chip r">JLPT N${esc(v.lvl)}</span>` : ""}</div>
  <p class="wgl">${esc((v && v.en) || gloss || "No dictionary entry found.")}</p>
  ${v && gloss && v.en !== gloss ? `<p class="small muted">Dictionary: ${esc(gloss)}</p>` : ""}
  <div class="wline jp">${L.k.map(([s], j) => j === ti ? `<mark>${esc(s)}</mark>` : esc(s)).join("")}</div>
  ${L.en ? `<div class="small muted">${esc(L.en)}</div>` : ""}
  <div class="row" style="margin-top:12px"><button class="sm pri" id="ws-add">+ Add word to reviews</button><button class="sm" id="ws-line">+ Save this line</button><span class="sp"></span><button class="sm" id="ws-x">Close</button></div></div>`;
  sheet.hidden = false;
  const close = () => { sheet.hidden = true; if (wasPlaying && player) player.playVideo(); };
  $("#ws-x").onclick = close;
  sheet.onclick = e => { if (e.target === sheet) close(); };
  $("#ws-add").onclick = e => {
    const id = v ? "v:" + v.jp + "|" + v.kana : "w:" + lemma + "|" + reading;
    const n = v ? N.addCards([id]) : N.addCards([id], [{jp: lemma, kana: reading, en: gloss || "", lit: "From a video: " + L.t, lvl: 3}]);
    e.target.textContent = n ? "Added" : "Already in reviews";
  };
  $("#ws-line").onclick = e => {
    const kana = L.k.map(([s, k2, r]) => r || s).join(" ");
    const n = N.addCards(["vl:" + c.id + ":" + li], [{jp: L.t, kana, en: L.en || (literal(c, L) ? "≈ " + literal(c, L) : "(from a video; no translation)"), lvl: 3}]);
    e.target.textContent = n ? "Saved" : "Already saved";
  };
  N.say(reading || surf);
}

/* ---------- controls ---------- */
root.addEventListener("click", e => {
  const w = e.target.closest("button.w");
  const el = e.target.closest(".slide");
  if (w && el) { openWord(el, +w.dataset.l, +w.dataset.t); return; }
  const b = e.target.closest("[data-a]"); if (!b || !el) return;
  const c = el._clip, a = b.dataset.a;
  const seekLine = li => { li = Math.max(0, Math.min(c.lines.length - 1, li)); showLine(el, li, true); if (player && el.classList.contains("live")) { player.seekTo(c.lines[li].a, true); player.playVideo(); } };
  if (a === "say") {
    try { player && player.pauseVideo(); } catch (x) {}
    if (window.SPEAK) SPEAK.open(lineTarget(c, Math.max(0, el._line)));
    return;
  }
  if (a === "parrot") {
    pref.parrot = !pref.parrot; savePref(); document.querySelectorAll('[data-a="parrot"]').forEach(x => x.classList.toggle("on", pref.parrot));
    toast(pref.parrot ? (window.SPEAK?.supported ? "🦜 Parrot Back on: the video pauses after each line so you can say it." : "This browser can't listen. Use Chrome, Edge, or Safari on iPhone.") : "Parrot Back off.");
    return;
  }
  if (a === "lvl") { levelSheet(); return; }
  if (a === "hard" || a === "easy") {
    if (a === "easy") clipWords(c).forEach((r, l) => kw.add(l));
    pref.target = Math.max(0.6, Math.min(0.95, pref.target + (a === "hard" ? 0.05 : -0.05)));
    savePref(); refit();
    toast(a === "hard" ? "Got it: easier clips coming up." : "Nice! Marked these words as known; harder clips coming up.");
    return;
  }
  if (a === "replay") seekLine(el._line);
  else if (a === "prev") seekLine(el._line - 1);
  else if (a === "next") seekLine(el._line + 1);
  else if (a === "slow") { pref.slow = !pref.slow; savePref(); document.querySelectorAll('[data-a="slow"]').forEach(x => x.classList.toggle("on", pref.slow)); if (player) player.setPlaybackRate(pref.slow ? .75 : 1); }
  else if (a === "furi" || a === "en" || a === "ro" || a === "guess") { if (a === "guess" && !pref.guess) { pref.en = true; document.querySelectorAll('[data-a="en"]').forEach(x => x.classList.add("on")); toast("Guess first: work out each line, then tap the blurred English to check."); } pref[a] = !pref[a]; savePref(); document.querySelectorAll(`[data-a="${a}"]`).forEach(x => x.classList.toggle("on", pref[a])); slides.forEach(s => showLine(s, s._line, true)); }
});
$("#w-start").onclick = () => { started = true; pref.sound = true; savePref(); $("#wstart").hidden = true; const i = active < 0 ? 0 : active; active = -1; activate(i); };
document.addEventListener("keydown", e => {
  if (location.hash !== "#watch" || e.target.matches("input,textarea,select") || !$("#wsheet").hidden) return;
  if (e.key === "ArrowDown" || e.key === "j") { e.preventDefault(); go(active + 1); }
  if (e.key === "ArrowUp" || e.key === "k") { e.preventDefault(); go(active - 1); }
  if (e.key === " " && player) { e.preventDefault(); player.getPlayerState() === 1 ? player.pauseVideo() : player.playVideo(); }
});

/* ---------- view lifecycle ---------- */
let booted = false;
async function show() {
  document.body.classList.add("watching");
  if (window.claude?.use) {               // inside Claude: the page may not load outside video, so point to the app's own address
    $("#wstart").hidden = true; unavailable(); return;
  }
  if (!booted) {
    booted = true;
    await loadIndex();
    for (let i = 0; i < 40 && !(N.D.vocab || []).length; i++) await new Promise(r => setTimeout(r, 150));   // word levels are needed to pick clips
    if (!index.chunks || !index.chunks.length) {
      $("#feed").innerHTML = `<div class="wempty"><h3>The first videos are on their way</h3><p>A builder in the app's GitHub repository collects openly licensed Japanese clips with subtitles every day. Check back after its next run.</p></div>`;
      $("#wstart").hidden = true; return;
    }
    await more();
  }
  if (started && active >= 0) { const i = active; active = -1; activate(i); }
}
function hide() { document.body.classList.remove("watching"); stop(); }
window.WATCH = {show, hide};
}
