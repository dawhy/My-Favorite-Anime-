// Watch: an endless vertical feed of Japanese video clips with tappable subtitles.
{
const N = window.NIHONGO, K = window.KANA, esc = N.esc;
const $ = s => document.querySelector(s);
const root = $("#v-watch");
const LSK = "nihongo.watch";
let pref = {furi: true, ro: true, en: true, slow: false, sound: false};
let seen = new Set();
try { const o = JSON.parse(localStorage.getItem(LSK) || "{}"); Object.assign(pref, o.pref || {}); seen = new Set(o.seen || []);
  if (!o.v2) { pref.ro = true; pref.en = true; } } catch (e) {}   // v2: all three subtitle lines on by default
const savePref = () => { try { localStorage.setItem(LSK, JSON.stringify({v2: 1, pref, seen: [...seen].slice(-5000)})); } catch (e) {} };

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
async function more() {
  if (loading) return; loading = true;
  try {
    let arr = await nextChunk();
    if (arr) { pool.push(...arr); arr = arr.filter(c => !seen.has(c.id)).concat(arr.filter(c => seen.has(c.id))); }
    else if (pool.length) { // everything loaded: reshuffle and keep going, unseen first
      const un = pool.filter(c => !seen.has(c.id)), old = pool.filter(c => seen.has(c.id));
      arr = [...un.sort(() => Math.random() - .5), ...old.sort(() => Math.random() - .5)].slice(0, 30);
    }
    if (arr && arr.length) arr.forEach(addSlide);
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
  <div class="subs"><div class="prv"></div><div class="cur"></div><div class="ro"></div><div class="en"></div></div>
  <div class="vbar"><div class="vt"><b>${esc(clip.title)}</b><span>${esc(clip.ch)}</span></div>
  <div class="vc"><button data-a="prev" aria-label="Previous line">⏮</button><button data-a="replay" aria-label="Replay line">⟲</button><button data-a="next" aria-label="Next line">⏭</button>
  <button data-a="slow" class="${pref.slow ? "on" : ""}" aria-label="Slow down">0.75×</button><button data-a="furi" class="${pref.furi ? "on" : ""}" aria-label="Furigana">あ</button><button data-a="ro" class="${pref.ro ? "on" : ""}" aria-label="Romaji">Ro</button><button data-a="en" class="${pref.en ? "on" : ""}" aria-label="English">EN</button>
  ${link ? `<a href="${esc(link)}" target="_blank" rel="noopener" aria-label="Open the original video">↗</a>` : ""}</div></div>`;
  el._clip = clip; el._line = -1;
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
      if (t > c.e || t < c.s - 2) { player.seekTo(c.s); return; }
      showLine(el, lineAt(c, t));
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
    if (t > c.e) { player.seekTo(c.s, true); return; }
    showLine(el, lineAt(c, t));
  }, 200);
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
  if (a === "replay") seekLine(el._line);
  else if (a === "prev") seekLine(el._line - 1);
  else if (a === "next") seekLine(el._line + 1);
  else if (a === "slow") { pref.slow = !pref.slow; savePref(); document.querySelectorAll('[data-a="slow"]').forEach(x => x.classList.toggle("on", pref.slow)); if (player) player.setPlaybackRate(pref.slow ? .75 : 1); }
  else if (a === "furi" || a === "en" || a === "ro") { pref[a] = !pref[a]; savePref(); document.querySelectorAll(`[data-a="${a}"]`).forEach(x => x.classList.toggle("on", pref[a])); slides.forEach(s => showLine(s, s._line, true)); }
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
