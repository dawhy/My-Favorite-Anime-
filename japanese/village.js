/* Kotoba Samurai: the game around the 3D world in village3d.js.
   Missions, the eight ranks and their duels, shop quests with pop quizzes, controls, settings, and the report of the player's settings that goes to Claude when they leave.
   Mission text and spoken lines: data/village.json (recorded by scripts/build_voices.py). */
(() => {
  const N = window.NIHONGO, $ = s => document.querySelector(s), esc = N.esc;
  const KEY = "nihongo.village", load = (k, d) => { try { return Object.assign(d, JSON.parse(localStorage.getItem(k) || "{}")); } catch (e) { return d; } };
  const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  /* ---------- settings: [tab, key, label, kind, options, default] ---------- */
  const DEF = [
    ["look", "time", "Time of day", "pick", [["day", "Day"], ["sunset", "Sunset"], ["night", "Night"]], "night"],
    ["look", "season", "Season", "pick", [["spring", "Spring"], ["summer", "Summer"], ["autumn", "Autumn"], ["winter", "Winter"]], "spring"],
    ["look", "style", "Art style", "pick", [["anime", "Anime"], ["soft", "Soft"], ["pixel", "Retro pixels"], ["real", "Realistic"]], "real"],
    ["look", "outline", "Ink outlines", "range", [0, 100, 5, "%"], 20],
    ["look", "color", "Colour strength", "range", [0, 180, 10, "%"], 160],
    ["look", "bright", "Brightness", "range", [50, 160, 5, "%"], 120],
    ["look", "petals", "Petals, leaves or snow", "range", [0, 100, 10, "%"], 80],
    ["look", "fog", "Distance haze", "pick", [["none", "None"], ["normal", "Normal"], ["thick", "Thick"]], "thick"],
    ["look", "size", "Character size", "range", [60, 160, 5, "%"], 70],
    ["look", "hero", "You are a", "pick", [["samurai", "Samurai"], ["ninja", "Ninja"], ["viking", "Viking"], ["musketeer", "French musketeer"], ["spaniard", "Spanish swordsman"], ["knight", "English knight"], ["zulu", "Zulu warrior"], ["mali", "Mali warrior"]], "zulu"],
    ["look", "outfit", "Your colour", "pick", [["own", "Original"], ["red", "Red"], ["blue", "Blue"], ["green", "Green"], ["purple", "Purple"], ["black", "Black"], ["gold", "Gold"]], "own"],
    ["look", "shadows", "Shadows", "flag", 0, true],
    ["look", "quality", "Graphics quality", "pick", [["low", "Low"], ["medium", "Medium"], ["high", "High"]], "high"],
    ["play", "wins", "Duels to win for each rank", "pick", [["1", "1"], ["3", "3"], ["5", "5"], ["10", "10"]], "3"],
    ["play", "fresh", "New things to learn before a duel", "pick", [["0", "None"], ["3", "3"], ["5", "5"], ["8", "8"]], "5"],
    ["play", "timer", "Time to answer", "pick", [["0", "No limit"], ["25", "25 s"], ["15", "15 s"], ["8", "8 s"]], "25"],
    ["play", "hearts", "Your lives in a duel", "pick", [["3", "3"], ["5", "5"], ["8", "8"]], "5"],
    ["play", "hear", "Listening questions", "flag", 0, true],
    ["play", "punch", "Strong hits: flash, freeze and pop", "flag", 0, true],
    ["play", "shake", "Screen shakes on a hit", "flag", 0, true],
    ["play", "listen", "Times a shop owner says the word", "pick", [["2", "2"], ["3", "3"], ["5", "5"]], "2"],
    ["play", "foes", "Enemies on a shop quest", "pick", [["1", "1"], ["2", "2"], ["3", "3"], ["4", "4"]], "3"],
    ["play", "speed", "Walking speed", "range", [60, 200, 10, "%"], 90],
    ["play", "dist", "Camera distance", "range", [3, 16, .5, " m"], 10],
    ["play", "fov", "Camera width", "range", [40, 80, 5, "°"], 60],
    ["play", "sens", "Camera turn speed", "range", [30, 250, 10, "%"], 70],
    ["play", "follow", "Camera follows behind you", "flag", 0, true],
    ["play", "talkcam", "Camera moves close when you talk", "flag", 0, true],
    ["play", "invert", "Flip up and down when looking", "flag", 0, false],
    ["play", "tap", "Tap the ground to walk there", "flag", 0, true],
    ["play", "side", "Walking thumb", "pick", [["left", "Left"], ["right", "Right"]], "left"],
    ["play", "hints", "Light beam to the answer", "pick", [["auto", "After 40 s"], ["always", "Always"], ["ask", "Only when I ask"]], "auto"],
    ["play", "names", "Names on things", "pick", [["found", "After I find them"], ["always", "Always"], ["never", "Never"]], "found"],
    ["play", "ro", "Show romaji", "flag", 0, true],
    ["play", "en", "Show English", "pick", [["hint", "With a hint"], ["always", "Always"], ["never", "Never"]], "hint"],
    ["play", "text", "Text size", "range", [80, 160, 10, "%"], 100],
    ["play", "physics", "Balls and boxes you can knock over", "flag", 0, true],
    ["sound", "voice", "Voices", "range", [0, 100, 10, "%"], 100],
    ["sound", "vrate", "Voice speed", "pick", [["0.75", "Slow"], ["1", "Normal"]], "1"],
    ["sound", "fx", "Sound effects", "range", [0, 100, 10, "%"], 60],
    ["sound", "music", "Music", "range", [0, 100, 10, "%"], 30],
    ["sound", "buzz", "Buttons buzz when pressed (phones that can)", "flag", 0, true]
  ];
  const base = Object.fromEntries(DEF.map(d => [d[1], d[5]])), set = load(KEY + ".set", {...base}), FIXED = ["style", "outline", "quality"];   // one look, and it is part of the game: these are not settings any more
  for (const k of FIXED) set[k] = base[k];
  for (const d of DEF) if (d[3] === "pick" && !d[4].some(o => o[0] === set[d[1]])) set[d[1]] = d[5];
  const note = load(KEY + ".note", {text: "", tags: []}), out = load(KEY + ".sent", {last: "", thread: "", pending: false, at: 0});
  if (!out.last) for (const [k, v] of [["size", 100], ["speed", 100], ["dist", 5.5], ["fov", 55], ["sens", 100]]) if (set[k] === v) set[k] = base[k];   // the defaults moved to what the player asked for
  /* the Realistic look didn't load this time: play in another look, but keep the player's choice for next time */
  let realLost = false, drawn = "anime"; const keepSet = () => store(KEY + ".set", realLost ? {...set, style: "real"} : set);
  const TAGS = ["Characters look bad", "Still too cute", "Too dark", "Too bright", "Hard to walk", "Camera feels wrong", "Too easy", "Too hard", "Runs slowly", "I want more places", "I want more characters", "I want more fights", "I want more shop quests", "I want more missions", "I love it"];
  const save = load(KEY, {i: 0, found: {}, miss: {}, done: false, streak: 0, best: 0, know: {}, wins: {}, pass: {}, quest: null, quests: 0});
  const show = (d, v) => d[3] === "pick" ? d[4].find(o => o[0] === v)?.[1] : d[3] === "flag" ? (v ? "On" : "Off") : v + d[4][3];

  /* ---------- the ranks: one warrior guards each step of the study path; kanji comes last ---------- */
  const RANK = [["ninja", "Kindergarten", "Hiragana"], ["viking", "Kindergarten", "Katakana"], ["musketeer", "N5 · Beginner", "First words", 5], ["spaniard", "N4 · Elementary", "Daily conversation", 4], ["knight", "N3 · Intermediate", "Everyday reading", 3], ["zulu", "N2 · Upper", "News, work, nuance", 2], ["mali", "N1 · Professional", "Formal and business", 1], ["oni", "Kanji master", "Reading kanji alone"]]
    .map(([who, stage, what, lvl], n) => ({who, stage, what, lvl, n}));
  const WHO = {master: ["師", "The master", "Japan"], ninja: ["忍", "Ninja", "Japan"], viking: ["斧", "Viking", "Scandinavia"], musketeer: ["剣", "Musketeer", "France"], spaniard: ["盾", "Swordsman", "Spain"], knight: ["騎", "Knight", "England"], zulu: ["槍", "Zulu warrior", "South Africa"], mali: ["勇", "Warrior", "Mali Empire"], oni: ["鬼", "The oni", "the mountain"],
    smith: ["刀", "Swordsmith", "the sword shop"], doctor: ["薬", "Doctor", "the medicine shop"], armourer: ["鎧", "Armourer", "the armour shop"], butcher: ["肉", "Butcher", "the meat shop"], shadow: ["影", "Shadow ninja"], ronin: ["浪", "Rogue samurai"], blueoni: ["青", "Blue oni"], pink: ["桃", "Momo", "the neon street"], wine: ["紅", "Beni", "the neon street"], neon: ["零", "Rei", "the neon street"],
    monk: ["玄", "Gen", "the temple path"], tomoe: ["巴", "Tomoe", "the temple path"], abbot: ["尚", "The abbot", "the temple path"]};
  const KEEPERS = ["smith", "doctor", "armourer", "butcher"], FOES = ["shadow", "ronin", "blueoni"];
  const pools = {};
  function pool(n) {   // everything a rank teaches, in learning order
    if (pools[n]) return pools[n]; const I = [...N.items], R = RANK[n]; let p;
    if (n < 2) p = I.filter(([, x]) => x.kind === (n ? "kata" : "hira")).map(x => x[0]);
    else if (R.lvl) { const w = I.filter(([, x]) => x.kind === "vocab" && !x.rev && x.stage === R.lvl).map(x => x[0]), q = I.filter(([, x]) => x.kind === "sent" && x.stage === R.lvl).map(x => x[0]); p = []; const every = Math.max(2, Math.floor(w.length / (q.length || 1))); w.forEach((id, i) => { p.push(id); if ((i + 1) % every === 0 && q.length) p.push(q.shift()); }); p.push(...q); }
    else p = I.filter(([, x]) => x.kind === "kanji").sort((a, b) => b[1].stage - a[1].stage).map(x => x[0]);
    if (p.length) pools[n] = p; return p;
  }
  const learned = n => pool(n).filter(id => save.know[id] > 0).length;

  /* ---------- the report to Claude ---------- */
  const finger = () => JSON.stringify([set, note.text.trim(), note.tags]);
  const untouched = JSON.stringify([base, "", []]);
  const changed = () => finger() !== (out.last || untouched);
  let stats = null, played = 0;
  function report() {
    const diff = DEF.filter(d => !FIXED.includes(d[1]) && set[d[1]] !== d[5]), L = ["Kotoba Samurai: my game settings, sent when I left the game. Please make the game fit them."];
    if (note.text.trim()) L.push("", "What I want changed: " + note.text.trim().slice(0, 1500)); if (note.tags.length) L.push("", "I ticked: " + note.tags.join("; "));
    L.push("", diff.length ? "Settings I changed:" : "I left every setting on its default."); diff.forEach(d => L.push(`- ${d[2]}: ${show(d, set[d[1]])} (was ${show(d, d[5])}) [${d[1]}]`));
    L.push("", `Progress: ${save.done ? "finished the story" : `mission ${save.i + 1} of ${DATA?.missions.length || 29}`}, ${RANK.filter(k => save.pass[k.n]).length} of 8 ranks passed, ${Object.values(save.know).filter(v => v > 0).length} things learned, ${save.quests} shop quests done${save.quest ? " and one still open" : ""}. Played ${Math.max(1, Math.round(played / 60))} min.`);
    if (stats) L.push(`Ran at about ${stats.fps} frames a second, quality ${stats.quality}, screen ${innerWidth}x${innerHeight}.`);
    return L.join("\n");
  }
  let cm = null, db = null;
  (async () => { try { cm = window.claude?.use ? await claude.use("comments") : null; } catch (e) {} })();
  (async () => { try { db = window.claude?.use ? await claude.use("db") : null; } catch (e) {} })();
  async function keep() { if (!db) return false; try { await db.doc("village/settings").set({text: report(), settings: {...set}, note: note.text, tags: [...note.tags], at: Date.now()}); return true; } catch (e) { return false; } }
  /* called from the tap that leaves the game (or, for a report left over from last time, the tap that enters it) */
  async function send() {
    if (!changed()) return "same";
    const text = report(), f = finger(); out.pending = true; store(KEY + ".sent", out); const kept = keep();
    if (cm) try {
      const can = await cm.canSendToClaude(); if (can !== "available") throw {code: can};
      let r; if (out.thread) try { r = await cm.sendToClaude({threadId: out.thread, text}); } catch (e) { if (!["not_found", "invalid", "reply_limit"].includes(e?.code)) throw e; }
      if (!r) r = await cm.sendToClaude({anchor: await cm.anchorFor($("#vl-body")), text});
      Object.assign(out, {last: f, thread: r.threadId, pending: false, at: Date.now()}); store(KEY + ".sent", out);
      if (finger() === f) { note.text = ""; note.tags = []; store(KEY + ".note", note); out.last = finger(); store(KEY + ".sent", out); }
      return "sent";
    } catch (e) { return (await kept) ? "kept:" + (e?.code || "") : "local"; }
    return (await kept) ? "kept" : "local";
  }
  const STATUS = {same: "", sending: "Sending your settings to Claude…", sent: "✓ Your settings are on their way to Claude. The reply will come in your chat.",
    kept: "Your settings are saved, but Claude wasn't told yet. In your chat, say “read my village settings”, or press Send again.", local: "Your settings are saved on this device only. Copy them and paste them to Claude in your chat."};
  async function sendAndShow() {
    const el = () => $("#vl-status"); if (!changed()) return; if (el()) el().textContent = STATUS.sending;
    const r = await send(), k = r.split(":")[0]; if (!el()) return;
    el().innerHTML = `<p>${esc(r === "kept:consent_required" ? "You chose not to let the game send comments, so nothing went to Claude. Your settings are saved in the game." : STATUS[k])}</p>` + (k === "sent" || k === "same" ? "" : `<div class="row"><button class="sm" id="vl-again">Send again</button><button class="sm" id="vl-copy">Copy settings</button></div>`);
    if ($("#vl-again")) { $("#vl-again").onclick = sendAndShow; $("#vl-copy").onclick = async e => { try { await navigator.clipboard.writeText(report()); e.target.textContent = "Copied"; } catch (x) { el().insertAdjacentHTML("beforeend", `<textarea readonly rows="8">${esc(report())}</textarea>`); } }; }
  }

  /* ---------- sound ---------- */
  let ac = null, fxG, muG, muT = null;
  function audioOn() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); if (!fxG) { fxG = ac.createGain(); muG = ac.createGain(); fxG.connect(ac.destination); muG.connect(ac.destination); } levels(); } catch (e) { ac = null; } }
  const levels = () => { if (!ac) return; fxG.gain.value = set.fx / 100 * .5; muG.gain.value = set.music / 100 * .28; };
  function note1(f, t, d, g, type = "sine", v = .4, bend) { const o = ac.createOscillator(), e = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (bend) o.frequency.exponentialRampToValueAtTime(bend, t + d); e.gain.setValueAtTime(.0001, t); e.gain.exponentialRampToValueAtTime(v, t + .012); e.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(e).connect(g); o.start(t); o.stop(t + d + .05); }
  const FX = {pop: [[1300, 0, .09], [620, .02, .16], [1568, .07, .3], [2093, .13, .35]], pick: [[660, 0, .12], [990, .07, .16]], good: [[523, 0, .16], [659, .09, .16], [784, .18, .2], [1047, .27, .4]], bad: [[233, 0, .2], [196, .13, .28]], bell: [[1760, 0, .5], [2093, .12, .5], [1760, .3, .5], [2093, .42, .6]], door: [[150, 0, .25], [110, .12, .35]], tap: [[420, 0, .06]], kick: [[180, 0, .12]], boom: [[90, 0, .5]], bark: [[260, 0, .1], [220, .17, .12]], neigh: [[900, 0, .5]], clang: [[1900, 0, .28], [2730, 0, .2], [3410, .01, .16]], hurt: [[150, 0, .22]], drum: [[95, 0, .3], [95, .22, .3], [120, .44, .4]]};
  const fx = k => { if (!ac || !set.fx) return; for (const [f, t, d] of FX[k]) note1(f, ac.currentTime + t, d, fxG, ["bad", "door", "bark"].includes(k) ? "triangle" : k === "clang" || k === "neigh" ? "square" : "sine", k === "clang" || k === "neigh" ? .12 : .5, ["boom", "kick", "hurt", "drum", "neigh"].includes(k) ? f * .45 : k === "bark" ? f * .6 : 0); };
  /* a sharp whack: instant snap of noise over a short low thump */
  function whack(big) { if (!ac || !set.fx) return; const t = ac.currentTime, L = big ? .13 : .085, n = ac.sampleRate * L | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 4; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); f.type = "lowpass"; f.frequency.value = big ? 3800 : 5200; g.gain.value = big ? .9 : .65; s.buffer = b; s.connect(f).connect(g).connect(fxG); s.start(t); note1(big ? 150 : 190, t, big ? .2 : .12, fxG, "sine", big ? .7 : .5, 48); }
  function swish() { if (!ac || !set.fx) return; const n = ac.sampleRate * .22 | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(i / n * Math.PI); const s = ac.createBufferSource(), f = ac.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 1.4; f.frequency.setValueAtTime(900, ac.currentTime); f.frequency.exponentialRampToValueAtTime(3800, ac.currentTime + .2); s.buffer = b; s.connect(f).connect(fxG); s.start(); }
  /* a big bronze bell: a few slowly dying tones that beat against each other */
  const gong = () => { if (!ac || !set.fx) return; for (const [f, d, v] of [[98, 6, .9], [98.7, 6, .7], [196, 4.5, .5], [261, 3.5, .35], [392, 2.4, .22], [523, 1.4, .14], [784, .7, .1]]) note1(f, ac.currentTime, d, fxG, "sine", v); };
  let snd = null, SM = null;
  function music(on) { clearInterval(muT); if (!on) { snd?.stop(); snd = null; return; } if (!ac) return; if (!SM) return oldMusic(on); try { snd = SM.town(ac, fxG, muG); } catch (e) { console.warn("Town sounds not started:", e); return oldMusic(on); } let at = ac.currentTime + (G?.real ? 8.5 : .4), was = false; muT = setInterval(() => { if (!G || document.hidden || !ac || ac.state !== "running") return; const f = !!duel; if (f !== was) { was = f; at = Math.min(at, ac.currentTime + .3); } if (at < ac.currentTime) at = ac.currentTime + .1; if (at < ac.currentTime + 1) at += set.music ? snd.bar(at, f) : 2; }, 250); }
  function oldMusic(on) {   // a slow plucked tune in the Japanese "in" scale, made up as it goes
    clearInterval(muT); if (!on || !ac) return; const S = [220, 233.1, 293.7, 329.6, 349.2, 440, 466.2, 587.3, 659.3], ph = [0, 2, 3, 2, 4, 3, 2, 0]; let i = 4, b = 0, at = ac.currentTime + .2;
    muT = setInterval(() => { if (!G || document.hidden || !ac) return; if (at < ac.currentTime) at = ac.currentTime + .1; while (at < ac.currentTime + 1.2) { if (set.music) { if (b % 8 === 0) note1(S[ph[(b / 8 | 0) % 8] % 5] / 2, at, 2.6, muG, "triangle", .5); if (Math.random() < .62) { i = Math.max(0, Math.min(8, i + [-2, -1, -1, 1, 1, 2][Math.random() * 6 | 0])); note1(S[i], at, 1.3, muG, "triangle", .42); note1(S[i] * 2, at, .5, muG, "sine", .12); } } if (duel && set.music) { if (b % 2 === 0) note1(b % 8 === 0 ? 70 : 92, at, .3, muG, "sine", .9, 40); if (b % 8 === 7) note1(110, at + .18, .2, muG, "sine", .7, 50); } b++; at += duel ? .27 : .36; } }, 400);
  }

  /* ---------- the game ---------- */
  let DATA = null, G = null, ui = null, sheet = null, busy = false, startAt = 0;
  const W = k => DATA.words[k], cid = k => W(k).jp + "|" + W(k).kana, ZONE = {bridge: 1.5, shrine: 1.8};
  /* ---------- buttons: drawn icons, the Japanese for what the round button does, and an answer to every press ---------- */
  const ICON = {ear: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>', bulb: '<path d="M9 17.5h6M10 20.5h4M8.6 14.5A6 6 0 1 1 15.4 14.5c-.6.6-.9 1.100-.9 1.700h-5c0-.6-.3-1.100-.9-1.700z"/>', gear: '<path d="M10.300 2.500h3.400l.5 2.700 1.900.8 2.300-1.600 2.400 2.400-1.600 2.300.8 1.900 2.700.5v3.400l-2.700.5-.8 1.900 1.600 2.300-2.400 2.400-2.300-1.600-1.900.8-.5 2.700h-3.400l-.5-2.700-1.900-.8-2.300 1.600-2.400-2.400 1.600-2.300-.8-1.900-2.700-.5v-3.400l2.700-.5.8-1.900-1.600-2.300 2.400-2.400 2.300 1.600 1.900-.8z" transform="translate(1.300 .7) scale(.9)"/><circle cx="12" cy="12" r="3"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>'};
  const icon = k => `<svg class="vl-i" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;
  const KANJI = {Talk: "話", Fight: "戦", Answer: "答", Take: "取", Give: "渡", Kick: "蹴", "Get off": "降", Open: "開", Pet: "撫", Ride: "乗", Light: "灯", Push: "押", Board: "乗", Enter: "入", "Go back": "帰", Ring: "鳴"};
  const PRESS = ".vl-game button, .vl-hero button, .vs-p label", lift = () => document.querySelectorAll(".vl-down").forEach(b => b.classList.remove("vl-down"));
  document.addEventListener("pointerdown", e => { const b = e.target.closest?.(PRESS); if (!b || b.disabled) return; b.classList.add("vl-down"); if (set.buzz) try { navigator.vibrate?.(b.matches(".vl-act") ? 16 : 9); } catch {} if (!b.closest(".vd-o")) fx("tap"); }, true);
  for (const k of ["pointerup", "pointercancel", "blur"]) addEventListener(k, lift, true);
  const VERB = {gate: "Open", box: "Open", dog: "Pet", horse: "Ride", fire: "Light", stone: "Push", boat: "Board", street: "Enter", temple: "Enter", bell: "Ring", home: "Go back"};
  const M = () => DATA.missions[save.i];
  let hint = 0, clock = 0, free = null, after = null;
  let era = 0; const later = (f, ms) => { const e = era; setTimeout(() => { if (G && e === era) f(); }, ms); };   // still counts after the look is changed, but not after leaving
  function speak(ids, who, text) { const v = window.TOONS?.voice; if (!v || !set.voice) return Promise.resolve(); return v.play(ids, {text, volume: set.voice / 100, rate: +set.vrate, on: b => who && G?.talk(who, b)}); }
  const mark = (jp, w) => w ? esc(jp).replace(esc(w), `<mark>${esc(w)}</mark>`) : esc(jp);
  const face = k => `<img src="${G.faces[k]}" alt="" width="52" height="52">`;
  function card({who, jp, kana, en, word, showEn}) {
    if (Q()) return qcard();
    const e = showEn || set.en === "always" || (set.en === "hint" && hint > 0);
    ui.card.innerHTML = `<div class="vl-who">${face(who)}<small>${esc(WHO[who][1])}</small></div><div class="vl-say"><div class="jp">${mark(jp, word)}</div>${set.ro && kana ? `<div class="vl-ro">${esc(N.romaOf(kana))}</div>` : ""}${e && set.en !== "never" ? `<div class="vl-en">${esc(en)}</div>` : ""}</div>` +
      `<div class="vl-cb"><button data-a="again" aria-label="Hear it again">${icon("ear")}</button><button data-a="hint" aria-label="Hint">${icon("bulb")}</button></div>`;
    ui.bar.textContent = G?.place?.() ? `${SPOTS[G.place()].name} · ${beaten(G.place())} of 3 beaten` : free ? `Free play · streak ${save.streak} · best ${save.best}` : `${Math.min(save.i + 1, DATA.missions.length)} / ${DATA.missions.length}`;
  }
  let cur = null;   // the line on the card
  function say(id, more = {}) { const l = DATA.lines[id]; cur = {...l, ids: ["v:" + id], ...more}; card(cur); return speak(cur.ids, l.who, l.jp); }
  function toast(t, cls = "") { ui.toast.className = "vl-toast on " + cls; ui.toast.innerHTML = t; clearTimeout(ui.toast._t); const el = ui.toast; el._t = setTimeout(() => el.classList.remove("on"), Math.max(2600, el.textContent.length * 75)); }
  const nameOf = k => `<b class="jp">${esc(W(k).jp)}</b> ${W(k).kana !== W(k).jp ? `<span>${esc(W(k).kana)}</span> ` : ""}${set.ro ? `<i>${esc(N.romaOf(W(k).kana))}</i> ` : ""}<span>${esc(W(k).en.split(/[;(]/)[0])}</span>`;

  function place() {   // where everyone stands for the current mission (also used when a saved game is opened)
    const i = save.done ? 99 : save.i, at = l => DATA.missions.findIndex(m => m.line === l), M0 = i >= at("shrine") ? [2, -28.9] : i > at("bridge") ? [-1.9, -21.6] : i >= at("key") ? [-2.3, -6.6] : [1.4, 20.5]; G.moveNpc("master", ...M0);
    for (const r of RANK) G.show(r.who, i >= at(r.who) || r.who === "viking"); G.arm(i > at("katana")); G.gate(i > at("gate"), !G.dueling() && i !== at("gate") + 1); G.light(i > at("fire")); G.lid(i > at("box")); G.ramen(i > at("order") && i < at("map")); KEEPERS.forEach(k => G.bang(k, save.quest ? save.quest.who === k && !!save.quest.later : true));
  }
  function mission() {
    if (save.done) return ask(); hint = 0; clock = 0; place(); const m = M(); say(m.line, {word: m.word && W(m.word).jp, showEn: m.type === "talk" || m.type === "duel"});
    if (!save.i) toast(matchMedia("(pointer:coarse)").matches ? "Slide your left thumb to walk to the light. Then tap <b>Talk</b>." : "Walk to the light with the arrow keys or WASD. Then press <b>E</b> to talk.");
    window.TOONS?.voice?.load([m.word ? "f:" + cid(m.word) : "v:thanks_m"]);
    G.drop(true); G.beacon(m.type === "talk" || m.type === "order" || m.type === "duel" || m.type === "quest" ? m.to : set.hints === "always" ? m.word : null);
  }
  function win(k, delay = 1500) {
    const m = M(), p = k ? G.pos(k) : [G.P.x, 1, G.P.z]; fx("good"); G.burst(p[0], p[1] + 1, p[2], {n: 60}); G.beacon(null); busy = true;
    if (k) { save.found[k] = 1; toast(nameOf(k), "good"); }
    save.i++; if (save.i >= DATA.missions.length) { save.done = true; store(KEY, save); later(finale, 900); return; }
    store(KEY, save); later(() => { busy = false; mission(); }, delay);
  }
  async function finale() {
    G.mood("night"); G.party(true); place(); say("end", {showEn: true}); const boom = setInterval(() => G ? fx("boom") : clearInterval(boom), 1550);
    later(() => { clearInterval(boom); busy = false; box(`<h3>You beat the oni!</h3><p>The town is safe and the story is finished. Every warrior still trains here: talk to one to duel again and learn the rest of their rank.</p><div class="row"><button class="pri" data-m="free">Keep playing</button><button data-m="new">Start again</button></div>`); }, 6500);
  }
  const box = h => { ui.modal.hidden = false; ui.modal.innerHTML = `<div class="vl-box">${h}</div>`; };

  /* ---------- two more places: the neon street, for going over everything that has been learned, and the temple path, for kanji. The missions wait in the town ---------- */
  const NIGHT = {   // hp, seconds for an answer (0: as set), what each one asks for
    pink: {hp: 6, time: 8, what: "She is fast. You have 8 seconds for each answer.", hi: ["雨の夜へようこそ。速く答えて！", "あめ の よる へ ようこそ。 はやく こたえて！", "Welcome to the rainy night. Answer fast!"], lost: ["速いね！まいった。", "はやい ね！ まいった。", "You're fast! I give up."]},
    wine: {hp: 8, time: 0, weak: true, what: "She asks for the words you find hardest.", hi: ["忘れた言葉は、ここにある。", "わすれた ことば は、 ここ に ある。", "The words you forgot are here."], lost: ["もう忘れないね。", "もう わすれない ね。", "You won't forget them now."]},
    neon: {hp: 12, time: 0, what: "The strongest one here. She asks for everything you know.", hi: ["全部、覚えているか。", "ぜんぶ、 おぼえて いる か。", "Do you remember everything?"], lost: ["見事だ。夜は君のものだ。", "みごと だ。 よる は きみ の もの だ。", "Splendid. The night is yours."]},
    monk: {at: 2, hp: 6, calm: true, kind: "kanji", ask: ["mean", "big"], who: "He", what: "He shows you kanji and asks what they mean. No clock.", hi: ["漢字は絵のようだ。よく見なさい。", "かんじ は え の よう だ。 よく みなさい。", "Kanji are like pictures. Look closely."], lost: ["よく見えている。上へどうぞ。", "よく みえて いる。 うえ へ どうぞ。", "You see well. Please go on up."]},
    tomoe: {at: 2, hp: 8, calm: true, kind: "kanji", ask: ["read"], who: "She", what: "She asks how kanji words are read. No clock.", hi: ["声に出して、読んでみて。", "こえ に だして、 よんで みて。", "Try reading it aloud."], lost: ["きれいな読み方ね。", "きれい な よみかた ね。", "You read beautifully."]},
    abbot: {at: 2, hp: 12, calm: true, kind: "kanji", who: "He", what: "The last guardian. He asks everything about the kanji you know. No clock.", hi: ["急がなくてよい。心で読みなさい。", "いそがなくて よい。 こころ で よみなさい。", "There is no hurry. Read with your heart."], lost: ["道は、もう君の中にある。", "みち は、 もう きみ の なか に ある。", "The path is already inside you."]}};
  const at = k => NIGHT[k].at || 1, beaten = p => Object.keys(NIGHT).filter(k => at(k) === p && save.street?.[k]).length;
  const SPOTS = {
    1: {name: "Neon street", glyph: "夜", to: "To the neon street…", load: "Building the neon street (about 3 MB, only the first time)", lost: "The neon street couldn't load. Check your connection and try again.", hi: ["夜の街だ。気をつけろ。", "よる の まち だ。 き を つけろ。", "This is the night town. Be careful."], tip: "Three fighters wait here. They ask about words you have already learned.", champ: ["夜の王者", "Champion of the night. You beat all three fighters of the neon street. They will fight you again whenever you want to practise."]},
    2: {name: "Temple path", glyph: "寺", to: "To the temple path…", load: "Building the temple path", lost: "The temple path couldn't load. Check your connection and try again.", hi: ["寺の道だ。静かに漢字を読もう。", "てら の みち だ。 しずか に かんじ を よもう。", "This is the temple path. Let's read kanji in peace."], tip: "Three guardians wait on the way up. They ask about kanji, and there is no clock.", champ: ["漢字の道", "The way of kanji. You beat all three guardians of the temple path. Ring the bell on the top terrace, and come back whenever you want to practise."]}};
  let away = null; const nightLeft = () => Object.keys(NIGHT).find(k => at(k) === G.place() && !save.street?.[k]);   // away: what was on the card in the town
  const tell = (who, [jp, kana, en]) => { cur = {who, jp, kana, en, ids: [], showEn: true}; card(cur); return speak([], who, jp); };
  async function travel(to = G.place() ? 0 : 1) {
    if (busy || swapping) return; const g = G, there = to, S = SPOTS[to || g.place()], veil = document.createElement("div"), e = era; busy = true; fx("door"); veil.className = "vl-load"; veil.innerHTML = `${there ? S.glyph : "侍"}<span role="status">${there ? S.to : "Back to the castle town…"}</span>`; ui.root.append(veil); const pause = ms => new Promise(f => setTimeout(f, ms)), gone = () => G !== g || e !== era;
    try { if (there && !V3.placeReady(there)) { let t; await Promise.race([V3.loadPlace(there, v => { veil.lastChild.textContent = `${S.load}: ${Math.round(v * 100)}%`; }), new Promise((_, no) => { t = setTimeout(() => no(new Error("no answer for 60 seconds")), 60000); })]).finally(() => clearTimeout(t)); } await pause(60); if (gone()) return veil.remove(); if (there) { away = {cur, beam: g.beaconKey()}; } g.go(there); }
    catch (x) { console.warn(S.name + " not opened:", x?.message || x); veil.remove(); if (!gone()) { busy = false; away = null; if (g.place()) g.go(0); toast(S.lost, "bad"); } return; }
    await pause(350); if (gone()) return veil.remove(); veil.remove(); busy = false; lastNear = "";
    if (there) { if (there === 1) { const w = knownIds().map(id => info(id).big).filter(Boolean); g.words(w.length ? sample(w, 40) : ["言葉の侍", "ようこそ", "夜の町"]); } tell("master", S.hi); if (set.hints !== "ask") g.beacon(nightLeft() || null); if (!beaten(there)) toast(S.tip); }
    else { cur = away?.cur || cur; const b = away?.beam; away = null; if (b) g.beacon(b); if (cur) card(cur); clock = 0; }
  }
  function nightOffer(k) {
    const w = WHO[k], o = NIGHT[k], n = knownIds().filter(id => inRank(id) && (!o.kind || N.items.get(id).kind === o.kind)).length, thing = o.kind || "thing"; tell(k, o.hi);
    box(`<div class="vd-head">${face(k)}<div><h3>${esc(w[1])} <small>from ${esc(w[2])}</small></h3><p>${o.what}</p></div></div><p>${n ? `You have learned ${n} ${n === 1 || o.kind ? thing : "things"} so far.${n < 8 ? ` ${o.who || "She"} teaches you a few new ones first.` : ""}` : `You have learned no${o.kind ? " kanji" : "thing"} yet, so ${(o.who || "She").toLowerCase()} teaches you a few first.`} ${save.street?.[k] ? `Duels won here: ${save.street[k]}.` : ""}</p><div class="row"><button class="pri" data-d="night" data-n="${k}">Fight</button><button data-d="no">Not now</button></div><p class="small">Fights here are extra practice. They don't change your rank or your mission.</p>`);
  }
  let ranked = null; const inRank = id => (ranked ||= new Set([...Array(8).keys()].flatMap(n => pool(n) || []))).has(id);
  function nightFight(k) {
    const o = NIGHT[k], n = o.kind === "kanji" ? 7 : Math.max(0, RANK.findIndex(r => !save.pass[r.n])), known = knownIds().filter(id => inRank(id) && (!o.kind || N.items.get(id).kind === o.kind)), hard = id => (save.miss[id] || 0) - (save.know[id] || 0); let list = o.weak ? [...new Set([...Object.keys(save.know).filter(id => save.know[id] === 0 && inRank(id)), ...known.sort((a, b) => hard(b) - hard(a))])].slice(0, 12) : sample(known, 24);
    const fresh = list.length < 8 ? pool(n).filter(id => !(id in save.know) && !list.includes(id)).slice(0, Math.min(4, 8 - list.length)) : []; list.push(...fresh); if (!pool(n).length) return toast("The lessons are still loading. Try again in a moment."); if (list.length < 4) list.push(...sample(pool(n).filter(id => !list.includes(id)), 6));
    begin({n, r: {who: k}, night: k, time: o.time, calm: o.calm, ask: o.ask, hp: o.hp, me: +set.hearts, list}, fresh);
  }
  function nightEnd(d) {
    const k = d.night, won = d.hp <= 0, first = won && !save.street?.[k]; ui.duel.hidden = true; if (won) { save.street = {...save.street, [k]: (save.street?.[k] || 0) + 1}; } store(KEY, save); fx(won ? "good" : "bad"); if (won) tell(k, NIGHT[k].lost); else say("lose", {showEn: true});
    later(() => { close(); if (won) { const l = nightLeft(); G.beacon(set.hints !== "ask" && l || null); if (first && !l) { G.burst(G.P.x, 2, G.P.z - 2, {n: 140, v: 5, up: 2, life: 1.8}); const c = SPOTS[at(k)].champ; return box(`<h3><span class="jp" lang="ja">${c[0]}</span></h3><p>${c[1]}</p><div class="row"><button class="pri" data-d="no">Keep going</button></div>`); } return toast(first ? `You beat ${esc(WHO[k][1])}! Follow the arrow to the next fighter.` : "You win!", "good"); }
      box(`<h3>You lost this one</h3><p>${d.miss} ${d.miss === 1 ? "answer was" : "answers were"} wrong. They come up again, so you get another chance at them.</p><div class="row"><button class="pri" data-d="night" data-n="${k}">Fight again</button><button data-d="no">Not now</button></div>`);
    }, won ? 2600 : 2200);
  }

  /* ---------- duels: a right answer is your blow, a wrong one is theirs ---------- */
  let duel = null;
  const sample = (a, n) => { a = [...a]; const o = []; while (a.length && o.length < n) o.push(a.splice(Math.random() * a.length | 0, 1)[0]); return o; };
  const short = e => String(e || "").split(/[;(]/)[0].trim() || e, H = c => window.KANA.toH(c);
  function info(id) {   // what an item looks like, sounds like and means
    const x = N.items.get(id), d = x.d;
    if (x.kind === "hira" || x.kind === "kata") return {id, kind: "kana", big: x.c, read: x.r, mean: x.r, eg: Array.isArray(x.pic) ? `${x.pic[1]} ${x.pic[0]} = ${x.pic[2]}` : "", tip: x.tip, rec: ["k:" + H(x.c)], say: x.c};
    if (x.kind === "kanji") return {id, kind: "kanji", big: d.k, mean: short(d.m), read: d.ex[0].r, ex: d.ex[0], pic: d.pic, tip: d.tip, rec: ["j:" + d.k], say: d.ex[0].r};
    if (x.kind === "sent") return {id, kind: "sent", big: d.jp, mean: d.en, read: d.kana, rec: ["s:" + d.id], say: d.jp};
    return {id, kind: "word", big: d.jp, mean: short(d.en), read: d.kana, pic: d.pic, cat: d.cat, rec: ["f:" + id.slice(2)], say: d.kana};
  }
  const big = (q, bare) => `<div class="vd-big jp ${q.kind}">${esc(q.big)}</div>` + (!bare && q.kind !== "kana" && q.read !== q.big ? `<div class="vd-read jp">${esc(q.read)}${set.ro ? ` <i>${esc(N.romaOf(q.read))}</i>` : ""}</div>` : "");
  function others(q, key, n, from) {   // wrong answers that look like right ones
    const seen = new Set([q[key]]), o = [], P = sample(pool(from), 90).map(info).filter(x => x.kind === q.kind && x.id !== q.id); P.sort((a, b) => (b.cat === q.cat) - (a.cat === q.cat));
    for (const x of P) { if (o.length >= n) break; if (seen.has(x[key]) || x.mean === q.mean || (q.kind === "kana" && x.read === q.read)) continue; seen.add(x[key]); o.push(x); } return o;
  }
  function question(id, ask) {   // ask: only these kinds of question, for kanji
    const q = info(id), n = [...Array(8).keys()].find(k => pool(k).includes(id)), roll = ask && N.items.get(id).kind === "kanji" ? {read: .1, big: .5, mean: .9}[ask[Math.random() * ask.length | 0]] : Math.random(), ear = set.hear && set.voice > 0 && window.TOONS?.voice; let key = "mean", head, sub = "", play = false;
    if (q.kind === "kana") { if (ear && roll < .4) { key = "big"; head = `<button class="vd-ear" data-q="ear" aria-label="Hear it again">${icon("ear")}</button>`; sub = "Which one do you hear?"; play = true; } else if (roll < .6) { key = "big"; head = `<div class="vd-big">${esc(q.read)}</div>`; sub = "Which one is it?"; } else { head = big(q); sub = "How is it read?"; } }
    else if (q.kind === "word") { if (ear && roll < .3) { head = `<button class="vd-ear" data-q="ear" aria-label="Hear it again">${icon("ear")}</button>`; sub = "What does it mean?"; play = true; } else if (roll < .55) { key = "big"; head = `<div class="vd-big en">${esc(q.mean)}</div>`; sub = "Which word is it?"; } else { head = big(q); sub = "What does it mean?"; } }
    else if (q.kind === "sent") { head = big(q); sub = "What does it mean?"; }
    else if (roll < .4) { head = `<div class="vd-big jp">${esc(q.ex.w)}</div>`; sub = "How is it read?"; key = "read"; } else if (roll < .6) { key = "big"; head = `<div class="vd-big en">${esc(q.mean)}</div>`; sub = "Which kanji is it?"; } else { head = big(q, true); sub = "What does it mean?"; }
    const opts = sample([q, ...others(q, key, q.kind === "sent" ? 2 : 3, n)], 4).map(o => ({ok: o.id === q.id, t: o[key], sub: key === "big" && o.kind === "word" && o.read !== o.big ? o.read : ""}));
    return {...q, key, head, sub, play, opts};
  }
  function offer(n) {   // what the warrior says before a duel
    const r = RANK[n], w = WHO[r.who], need = +set.wins, all = pool(n).length; if (!all) return toast("The lessons are still loading. Try again in a moment."); const got = learned(n);
    box(`<div class="vd-head">${face(r.who)}<div><h3>${esc(w[1])} <small>from ${esc(w[2])}</small></h3><p>Rank ${n + 1} of 8: <b>${esc(r.stage)}</b><br>${esc(r.what)}</p></div></div><div class="vd-prog"><i style="width:${got / all * 100}%"></i></div><p>${got} of ${all} learned. ${save.pass[n] ? "Rank passed." : `Duels won: ${save.wins[n] || 0} of ${need}.`}</p><div class="row"><button class="pri" data-d="go" data-n="${n}">Fight</button>${save.pass[n] ? "" : `<button data-d="test" data-n="${n}">I know this: test me</button>`}<button data-d="no">Not now</button></div>${save.pass[n] ? "" : `<p class="small">The test has 12 questions from the whole rank. Pass it with no more than one mistake and you move straight up.</p>`}<p class="small"><b>Fast</b> answers hit harder. <b>Four in a row</b> is a special attack (奥義). After a wrong answer you can still block twice: tap the right one in time.</p>`);
  }
  function fight(n, test) {
    const r = RANK[n], P = pool(n), k = save.know, hp = test ? 12 : 8, lives = test ? 2 : +set.hearts; let list, fresh = [];
    if (test) list = sample(P, 24); else {
      fresh = P.filter(id => !(id in k)).slice(0, +set.fresh); const weak = sample(P.filter(id => k[id] === 0), 5), known = sample(P.filter(id => k[id] > 0), 4), back = n ? sample(pool(n - 1).filter(id => k[id] > 0), 2) : []; list = [...fresh, ...weak, ...known, ...back]; if (!+set.fresh || list.length < 6) list.push(...P.filter(id => !list.includes(id) && !(k[id] > 0)).slice(0, 8)); if (list.length < 4) list.push(...sample(P, 8));
    }
    begin({n, r, test, hp, me: lives, list}, fresh);
  }
  function begin(o, fresh) {
    const list = [...new Set(o.list)], r = o.r; duel = {...o, list, max: o.hp, lives: o.me, q: [], lock: true, miss: 0, left: 0, run: 0, guards: o.test ? 0 : 2, block: null}; ui.root.classList.add("dueling"); ui.modal.hidden = true; ui.duel.hidden = false; G.beacon(null); G.duel(r.who); fx("drum"); watchBox(); window.TOONS?.voice?.load(list.slice(0, 12).flatMap(id => info(id).rec));
    bars(); fresh.length ? lesson(fresh, 0) : (say("ready"), next());
  }
  const pips = (n, max) => `<span class="vd-hp" role="img" aria-label="${n} of ${max} left">${Array.from({length: max}, (_, i) => `<i class="${i < n ? "on" : ""}"></i>`).join("")}</span>`;
  function bars() { const d = duel; ui.vs.innerHTML = `<div class="vd-f">${face(set.hero)}<div><b>You${d.test ? "" : ` <small class="vd-gd" role="img" aria-label="${d.guards} of 2 blocks left">${`<i class="on">盾</i>`.repeat(d.guards)}${"<i>盾</i>".repeat(2 - d.guards)}</small>`}</b>${pips(d.me, d.lives)}</div></div><div class="vd-f them"><div><b>${esc(WHO[d.r.who][1])}</b>${pips(d.hp, d.max)}</div>${face(d.r.who)}</div>`; }
  function lesson(ids, i) {   // new things are taught before they are asked
    const q = info(ids[i]), d = duel; d.teach = [ids, i]; d.lock = true;
    ui.duel.innerHTML = `<div class="vd-top"><span>New ${i + 1} of ${ids.length}</span><button data-q="quit">Stop</button></div><div class="vd-q">${q.kind === "kanji" ? `<div class="vd-big jp">${esc(q.big)}</div><div class="vd-read jp">${esc(q.ex.w)} (${esc(q.ex.r)})${set.ro ? ` <i>${esc(N.romaOf(q.ex.r))}</i>` : ""}</div>` : big(q)}<div class="vd-mean">${q.pic ? esc(q.pic) + " " : ""}${esc(q.mean)}</div>${q.eg ? `<div class="vd-read">${esc(q.eg)}</div>` : ""}${q.tip ? `<p class="vd-tip">${esc(q.tip)}</p>` : ""}</div><div class="vd-row"><button data-q="ear" aria-label="Hear it again">${icon("ear")} Again</button><button class="pri" data-q="ok">${i + 1 < ids.length ? "Next" : "Fight!"}</button></div>`;
    d.cur = q; speak(q.rec, "master", q.say);
  }
  function lessonNext() { const [ids, i] = duel.teach; if (i + 1 < ids.length) return lesson(ids, i + 1); say("ready"); next(); }
  function next() {
    const d = duel; if (!d) return; d.teach = null; d.q = d.q.length ? d.q : sample(d.list, 99); let id = d.q.shift(); if (id === d.last && d.q.length) { d.q.push(id); id = d.q.shift(); } d.last = id; d.asked = performance.now(); const q = d.cur = question(id, d.ask); d.lock = false; d.limit = d.left = d.calm ? 0 : (d.time ? Math.min(d.time, +set.timer || 99) : +set.timer) * (q.kind === "sent" ? 1.8 : 1);
    ui.duel.innerHTML = `<div class="vd-top"><span>${q.sub}</span><button data-q="quit">Stop</button></div>${d.left ? `<div class="vd-time"><i></i></div>` : ""}<div class="vd-q">${q.head}</div><div class="vd-o ${q.kind} ${q.key}">${q.opts.map((o, i) => `<button data-o2="${i}"><span class="${q.key === "mean" ? "" : "jp"}">${esc(o.t)}</span>${o.sub ? `<small class="jp">${esc(o.sub)}</small>` : ""}</button>`).join("")}</div>`;
    if (q.play) speak(q.rec, null, q.say); else window.TOONS?.voice?.load(q.rec);
  }
  const shout = (jp, en, big) => { const e = document.createElement("div"); e.className = "vl-shout" + (big ? " big" : ""); e.innerHTML = `<b class="jp" lang="ja">${jp}</b><span>${en}</span>`; ui.root.querySelectorAll(".vl-shout").forEach(x => x.remove()); ui.root.append(e); setTimeout(() => e.remove(), 1500); };
  /* what every moment of a blow sounds like. Gives a promise that ends when both stand ready again */
  const clashFx = (d, mine, last, o) => new Promise(done => { setTimeout(done, 9000); G.strike(mine, last, {...o, on: (k, b) => {
    if (k === "done") return done(); if (k === "swing" || k === "miss") { swish(); if (k === "miss") shout("避けた", b.who === (mine ? 1 : 0) ? "Dodged" : "It dodged"); return; }
    const hard = k === "last" || k === "big"; if (snd && set.fx) { if (k === "clash" || hard) snd.steel(hard); if (k === "last" || b.move === "slam") snd.boom(); if (hard && !mine) fx("hurt"); } else fx(k === "clash" || mine ? "clang" : "hurt"); if (set.punch && k !== "clash") whack(hard); if (hard && duel === d) bars(); }}); });
  const answered = (d, q) => { ui.duel.querySelector(".vd-q").innerHTML = (q.kind === "kanji" ? `<div class="vd-big jp">${esc(q.big)}</div><div class="vd-read jp">${esc(q.ex.w)} (${esc(q.ex.r)})</div>` : big(q)) + `<div class="vd-mean">${esc(q.mean)}</div>`; };
  const then = async (d, q, fought, min) => { const said = speak(q.rec, null, q.say), over = d.hp <= 0 || d.me <= 0; await Promise.all([fought, new Promise(f => setTimeout(f, min)), Promise.race([said, new Promise(f => setTimeout(f, 6000))])]); if (duel !== d || !G) return; over ? end(d) : next(); };
  function answer(i) {
    const d = duel, q = d?.cur; if (d?.block) return i >= 0 && q.opts[i]?.ok ? parry(true) : undefined; if (!d || d.lock || (i >= 0 && !q.opts[i])) return; d.lock = true; const ok = i >= 0 && q.opts[i].ok, k = save.know, B = [...ui.duel.querySelectorAll("[data-o2]")]; B.forEach((b, j) => { b.disabled = true; if (q.opts[j].ok) b.classList.add("yes"); else if (j === i) b.classList.add("no"); });
    if (!ok) { k[q.id] = 0; d.run = 0; d.miss++; d.q.splice(2, 0, q.id); if ((save.miss[q.id] = (save.miss[q.id] || 0) + 1) === 2) N.addCards([q.id]); store(KEY, save); answered(d, q);
      if (d.test || !d.guards) { d.me--; then(d, q, clashFx(d, false, d.me <= 0), 1900); return; }
      /* a moment to block: the right answer lights up, and touching it in time stops the blow */
      d.block = {left: 3.2, max: 3.2}; G.windup(); shout("守れ！", "Block! Tap the right answer", true); B.forEach((b, j) => { if (q.opts[j].ok) { b.disabled = false; b.classList.add("guard"); b.focus?.({preventScroll: true}); } }); const t = ui.duel.querySelector(".vd-top span"); if (t) t.textContent = "Block! Tap the right answer"; if (!ui.duel.querySelector(".vd-time")) { const e = document.createElement("div"); e.className = "vd-time"; e.innerHTML = "<i></i>"; ui.duel.querySelector(".vd-top").after(e); } return; }
    k[q.id] = Math.min(5, (k[q.id] || 0) + 1); store(KEY, save); d.run = (d.run || 0) + 1; const f = d.limit ? d.left / d.limit : performance.now() - d.asked < 7000 ? .7 : .4, art = d.run % 4 === 0; d.hp = Math.max(0, d.hp - (art && !d.test ? 2 : 1));
    if (art) shout("奥義！", "Special attack", true); else if (d.run > 1) shout(d.run + "連", d.run + " in a row"); then(d, q, clashFx(d, true, d.hp <= 0, {power: art ? 3 : f > .6 ? 2 : f > .25 ? 1 : 0}), 900);
  }
  function parry(ok) { const d = duel, q = d.cur; d.block = null; ui.duel.querySelectorAll("[data-o2]").forEach(b => { b.disabled = true; b.classList.remove("guard"); }); if (ok) { d.guards--; shout("受けた！", "Blocked"); bars(); } else d.me--; then(d, q, clashFx(d, false, d.me <= 0, {foiled: ok}), ok ? 1100 : 1700); }
  function end(d) {
    if (d.night) return nightEnd(d);
    const n = d.n, won = d.hp <= 0, need = +set.wins, m = save.done ? null : M(), story = m?.type === "duel" && m.to === d.r.who, was = save.pass[n]; ui.duel.hidden = true;
    if (won) { save.wins[n] = (save.wins[n] || 0) + 1; if (d.test || save.wins[n] >= need) save.pass[n] = 1; } store(KEY, save); say(won ? "win_" + d.r.who : "lose", {showEn: true}); fx(won ? "good" : "bad"); if (won) toast(!was && save.pass[n] ? `Rank ${n + 1} passed: ${esc(d.r.stage)}` : was ? "You win!" : `You win! ${save.wins[n]} of ${need}`, "good");
    later(() => {
      close(); if (won && story && save.pass[n]) { if (n < 7) say("rank", {showEn: true}); return win(m.word || null, 3400); }
      if (won) { if (save.pass[n] && !story) return card(cur); return offer(n); }
      box(`<h3>You lost this one</h3><p>${d.miss} ${d.miss === 1 ? "answer was" : "answers were"} wrong. They come up again in your next duel, so you get another chance at them.</p><div class="row"><button class="pri" data-d="go" data-n="${n}">Fight again</button><button data-d="no">Not now</button></div>`);
    }, won ? 2600 : 2200);
  }
  let boxEye = null; const watchBox = () => { boxEye?.disconnect(); boxEye = new ResizeObserver(() => { const b = ui.duel, r = ui.root; if (G && duel && b.offsetHeight) G.panel(b.offsetWidth > r.offsetWidth * .9 ? b.offsetHeight / r.offsetHeight : 0); }); boxEye.observe(ui.duel); };
  function close() { boxEye?.disconnect(); boxEye = null; duel = null; ui.root.classList.remove("dueling"); ui.duel.hidden = true; G.duel(null); lastNear = ""; if (cur) card(cur); }
  /* ---------- shop quests: hear a word (twice at most), find it in the town, answer the pop quiz of whoever is in the way ---------- */
  let rid = null; const Q = () => save.quest && !save.quest.later ? save.quest : null, SITES = [23.6, 6.2, -7.6, -18.4, -27];
  const keepSave = () => store(KEY, save), wordId = id => N.items.get(id)?.kind === "vocab";
  function knownIds() {   // the questions only use what has been learned: here, in the reviews, or found in the town
    const o = new Set(Object.keys(save.know).filter(id => save.know[id] > 0)); for (const [id, c] of Object.entries(N.cards())) if (c.reps > 0) o.add(id); for (const k in save.found) if (DATA.words[k]) o.add("v:" + cid(k));
    return [...o].filter(id => ["hira", "kata", "vocab", "kanji"].includes(N.items.get(id)?.kind) && !N.items.get(id).rev);
  }
  function newQuest(who) {
    const lvl = RANK.find(r => r.lvl && !save.pass[r.n])?.lvl || [5, 4, 3, 2, 1][Math.random() * 5 | 0], len = x => x.kana.length, lim = save.pass[1] ? 9 : 4;   // short words first
    const V = N.D.vocab.filter(v => v.lvl === lvl && len(v) > 1 && len(v) <= lim && !/[〜~・（(]/.test(v.jp)), v = V[Math.random() * V.length | 0], z0 = G.npc[who].a.g.position.z, open = save.done || save.i > DATA.missions.findIndex(m => m.line === "gate");
    const zs = SITES.filter(z => Math.abs(z - z0) > 10 && (open || z > -9)), known = knownIds(), n = +set.foes, w = sample(known.filter(wordId), n); while (w.length < n && known.length) { const rest = known.filter(id => !w.includes(id)); w.push(...sample(rest.length ? rest : known, n - w.length)); }   // a word only comes twice when nothing else is known yet
    save.quest = {who, jp: v.jp, kana: v.kana, z: zs[Math.random() * zs.length | 0], ids: w.sort(() => Math.random() - .5), won: 0, heard: 0, wrong: 0, got: false, later: null, boards: null}; keepSave();
  }
  const qid = q => "v:" + q.jp + "|" + q.kana, today = () => N.today();
  function near2(q) {   // boards that sound close to the word, so listening matters
    const sim = v => { let n = -Math.abs(v.kana.length - q.kana.length) * 1.5; for (let i = 0; i < v.kana.length; i++) { if (v.kana[i] === q.kana[i]) n += 1.2; else if (q.kana.includes(v.kana[i])) n += .5; } return n + Math.random(); };
    return N.D.vocab.filter(v => v.kana !== q.kana && v.kana.length < 10).map(v => [sim(v), v.kana]).sort((a, b) => b[0] - a[0]).map(x => x[1]).filter((k, i, a) => a.indexOf(k) === i).slice(0, 8);
  }
  function setUp() {   // puts the open quest into the town
    const q = Q(); for (let i = 0; i < 4; i++) G.barrier(i, null); FOES.forEach(f => G.show(f, false)); KEEPERS.forEach(k => G.bang(k, save.quest ? save.quest.who === k && !!save.quest.later : true)); if (!q) { G.boards(null); place(); return; }
    const z0 = G.npc[q.who].a.g.position.z, n = q.ids.length, dir = Math.sign(z0 - q.z); place();
    q.at = q.ids.map((_, i) => { let z = z0 + (q.z - z0) * (i + 1) / (n + 1); if (z < -10.6 && z > -17.6) z = z > -14 ? -10.6 : -17.8; if (Math.abs(z + 9.2) < .8) z = -10.6; return z; });
    q.ids.forEach((_, i) => { if (i < q.won || q.got) return; G.barrier(i, q.at[i]); }); foe();
    if (!q.got) { G.clear(q.z); q.boards = q.boards || sample([q.kana, ...sample(near2(q), 3)], 4); G.boards(q.boards, q.z); } else G.boards(null);
    G.beacon(q.got ? q.who : [0, 0, q.z]); qcard();
  }
  function foe() {   // the next enemy stands in front of their barrier
    const q = Q(); FOES.forEach(f => G.show(f, false)); if (!q || q.got || q.won >= q.ids.length) return; const z0 = G.npc[q.who].a.g.position.z, f = FOES[q.won % 3]; G.clear(q.at[q.won]); G.moveNpc(f, 0, q.at[q.won] + Math.sign(z0 - q.z) * .75); G.show(f, true);
  }
  function qcard() {
    const q = Q(); if (!q) return; const left = +set.listen - q.heard, line = q.got ? "You found it. Take it back." : q.heard ? "Follow the arrow and find the word you heard." : "Listen, then find the word.";
    ui.card.innerHTML = `<div class="vl-who">${face(q.who)}<small>${esc(WHO[q.who][1])}</small></div><div class="vl-say"><div class="jp">${q.got ? esc(q.kana) : "「？？？」"}</div><div class="vl-en">${line}${q.wrong > 1 && !q.got ? ` It means “${esc(short(N.items.get(qid(q)).d.en))}”.` : ""}</div></div><div class="vl-cb"><button data-a="qhear" ${left > 0 && !q.got ? "" : "disabled"} aria-label="Hear the word, ${Math.max(0, left)} left">${icon("ear")} ${Math.max(0, left)}</button><button data-a="later">Later</button></div>`;
    ui.bar.textContent = `Shop quest · enemies ${q.got ? q.ids.length : q.won} / ${q.ids.length}`;
  }
  async function hear() {
    const q = Q(); if (!q || q.got || q.heard >= +set.listen || rid) return; q.heard++; keepSave(); qcard(); const v = window.TOONS?.voice, txt = q.kana; await v?.play(["c:" + q.jp + "|" + q.kana], {text: txt, volume: Math.max(.5, set.voice / 100), rate: +set.vrate, on: b => G?.talk(q.who, b)});
  }
  function keeper(k) {
    const q = save.quest, lost = q && !q.later, w = WHO[k];
    if (q && q.who !== k) { fx("tap"); return toast(`Finish the quest from the ${esc(WHO[q.who][1].toLowerCase())} first.`); }
    if (lost && q.got) { const l = DATA.lines["ty_" + k], id = qid(q); save.quest = null; save.quests++; save.know[id] = Math.max(1, save.know[id] || 0); N.addCards([id]); const m = save.done ? null : M(), story = m?.type === "quest"; keepSave(); setUp(); G.beacon(null); cur = {...l, ids: ["v:ty_" + k], showEn: true}; card(cur); speak(cur.ids, k, l.jp); toast(`<b class="jp">${esc(q.jp)}</b> ${q.kana !== q.jp ? `<span>${esc(q.kana)}</span> ` : ""}<span>${esc(short(N.items.get(id).d.en))}</span>`, "good"); fx("good"); G.burst(G.P.x, 1.6, G.P.z, {n: 60}); if (story) return win(null, 3400); busy = true; return later(() => { busy = false; save.done ? ask() : mission(); }, 3400); }
    if (lost) { fx("tap"); return qcard(); }
    if (q) { q.later = null; keepSave(); setUp(); return speak(["v:on_" + k], k, DATA.lines["on_" + k].jp); }
    box(`<div class="vd-head">${face(k)}<div><h3>${esc(w[1])}</h3><p>“Find a word for me.” You hear it ${set.listen} times and never see it written.</p></div></div><p>Follow the arrow to the word boards. ${!knownIds().length ? "No enemies yet: they only ask about words you have already learned." : `${set.foes === "1" ? "One enemy blocks" : `${set.foes} enemies block`} the way with a pop quiz. Each one asks a question about a word you have already learned.`}</p><div class="row"><button class="pri" data-k="${k}">Take the quest</button><button data-k="no">Not now</button></div>`);
  }
  async function takeQuest(k) { newQuest(k); setUp(); const q = Q(); await speak(["v:ask_" + k], k, DATA.lines["ask_" + k].jp); if (G && Q() === q && !q.heard) hear(); }
  function postpone() {
    const q = Q(); if (!q) return; q.later = today(); keepSave(); endQuiz(); setUp(); G.beacon(null); G.boards(null); const l = DATA.lines["later_" + q.who], m = save.done ? null : M(); toast("Saved for another day. This quest starts again tomorrow, or talk to the shop owner to go on sooner."); speak(["v:later_" + q.who], q.who, l.jp);
    if (m?.type === "quest") { save.i++; keepSave(); } later(() => { if (Q()) return; save.done ? ask() : mission(); }, 3600);
  }
  /* a pop quiz: one plain question with four answers, asked again until it is right */
  function startQuiz() {
    const q = Q(), id = q.ids[q.won]; rid = {foe: FOES[q.won % 3], id, x: info(id), tries: 0, lock: false}; G.pause(false); ui.root.classList.add("quizzing"); G.beacon(null); G.face(rid.foe); speak(["v:stop_" + rid.foe], rid.foe, DATA.lines["stop_" + rid.foe].jp); drawQuiz();
  }
  function drawQuiz() {
    const d = rid, x = d.x, q = Q(); let k = question(d.id); for (let i = 0; i < 20 && k.play; i++) k = question(d.id); d.lock = false; d.opts = k.opts;   // no listening questions: the enemy is talking
    ui.duel.hidden = false; ui.duel.innerHTML = `<div class="vd-top"><span>${esc(WHO[d.foe][1])}, question ${q.won + 1} of ${q.ids.length}: ${k.sub}</span><button data-q="back">Step back</button></div><div class="vd-q">${k.head}${d.tries ? `<p class="vd-tip">${d.tries > 1 ? `Hint: <span class="jp">${esc(x.big)}</span> (${esc(x.read)}) means “${esc(x.mean)}”.` : "Not right yet. Try again."}</p>` : ""}</div><div class="vd-o ${k.kind} ${k.key}">${k.opts.map((o, i) => `<button data-r="${i}"><span class="${k.key === "mean" ? "" : "jp"}">${esc(o.t)}</span>${o.sub ? `<small class="jp">${esc(o.sub)}</small>` : ""}</button>`).join("")}</div>`;
  }
  function judge(ok) {
    const d = rid; if (!d || d.lock) return; d.lock = true; fx(ok ? "good" : "bad"); const k = save.know, line = (ok ? "ok_" : "no_") + d.foe;
    if (ok) { if (!d.tries) k[d.id] = Math.min(5, (k[d.id] || 0) + 1); const q = Q(); G.barrier(q.won, null); q.won++; keepSave(); speak([...d.x.rec, "v:" + line], d.foe, DATA.lines[line].jp); ui.duel.querySelectorAll("[data-r]").forEach(b => b.disabled = true); later(() => { if (rid !== d) return; const p = G.pos(d.foe); G.burst(p[0], 1.2, p[2], {n: 70, cols: [0x7a4dff, 0xffffff, 0x3a3f4a]}); endQuiz(); foe(); G.beacon([0, 0, q.z]); qcard(); toast(q.won < q.ids.length ? "The way is open. Keep going!" : "The way is clear. Find the word!", "good"); }, 1500); }
    else { d.tries++; if (d.tries === 1 && k[d.id] > 1) k[d.id]--; keepSave(); speak(["v:" + line], d.foe, DATA.lines[line].jp); later(() => { if (rid === d) drawQuiz(); }, 1300); }
  }
  function endQuiz() { if (!rid) return; rid = null; ui.root.classList.remove("quizzing"); ui.duel.hidden = true; lastNear = ""; const q = Q(); if (q) { G.beacon(q.got ? q.who : [0, 0, q.z]); qcard(); } }
  function quizTap(b) { const d = rid; if (!d || d.lock) return; const ok = d.opts[+b.dataset.r].ok; b.classList.add(ok ? "yes" : "no"); judge(ok); }
  function board(i) {
    const q = Q(); if (!q || q.got) return; const t = q.boards[i];
    if (t === q.kana) { q.got = true; keepSave(); const p = G.pos("w" + i); G.burst(p[0], 1.8, p[2], {n: 80}); fx("good"); toast(`<b class="jp">${esc(q.kana)}</b> That's the word!`, "good"); speak(["c:" + qid(q).slice(2)], null, q.kana); setUp(); return; }
    q.wrong++; q.boards = null; keepSave(); fx("bad"); toast(`<b class="jp">${esc(t)}</b> isn't the word you heard. The boards have changed. Try again.`, "bad"); setUp();
  }

  function ask() {   // free play: one word after another, anywhere in the village
    const ks = Object.keys(DATA.words).filter(k => !["ramen", "gate", "katana", "ninja", "oni"].includes(k) && k !== free), g = ks[Math.random() * ks.length | 0]; free = g; hint = 0; clock = 0; busy = false; G.beacon(set.hints === "always" ? g : null);
    const w = W(g); cur = {who: "master", jp: `「${w.jp}」。どこだ？`, kana: `「${w.kana}」。 どこ だ？`, en: `“${w.en.split(/[;(]/)[0]}”. Where is it?`, word: w.jp, ids: ["f:" + cid(g), "v:where"]}; card(cur); speak(cur.ids, "master", cur.jp);
  }
  function freeHit(k) {
    if (k === free) { save.streak++; save.best = Math.max(save.best, save.streak); store(KEY, save); fx("good"); const p = G.pos(k); G.burst(p[0], p[1] + 1, p[2], {n: 60}); toast(nameOf(k), "good"); G.beacon(null); busy = true; speak(["c:" + cid(k)], null, W(k).kana); later(() => { G.drop(true); ask(); }, 1900); }
    else { save.streak = 0; wrong(k); }
  }
  function wrong(k) {
    fx("bad"); const t = free || M()?.word; if (t) save.miss[t] = (save.miss[t] || 0) + 1; if (t && save.miss[t] === 2) N.addCards(["v:" + cid(t)]);   // missed twice: into the review deck
    save.found[k] = 1; store(KEY, save); const who = !save.done && M().to === "viking" ? "viking" : "master"; toast("That is " + nameOf(k), "bad"); speak(["v:sore_" + who[0], "f:" + cid(k)], who, "それは、" + W(k).kana); later(() => { if (G.carrying() === k) G.drop(true); }, 1700);
  }
  function order() {
    const o = ["ramen", "medicine", "stone"].sort(() => Math.random() - .5); ui.modal.hidden = false;
    ui.modal.innerHTML = `<div class="vl-box"><h3>Order in Japanese</h3><p>You want ramen. What do you say?</p>${o.map(k => `<button class="vl-opt jp" data-o="${k}">${esc(W(k).jp)}をください。${set.ro ? `<small>${esc(N.romaOf(W(k).kana))} o kudasai</small>` : ""}</button>`).join("")}</div>`;
  }
  function act(want) {
    if (!G || busy || sheet || duel || rid || !ui.modal.hidden) return; const n = want || G.near(), m = save.done ? null : M(), c = G.carrying(); if (!n) { if (G.riding()) { G.ride(false); lastNear = ""; } else if (G.kick()) fx("kick"); return; } if (n.npc && G.riding()) G.ride(false);
    if (n.npc && !(Q() && FOES.includes(n.npc))) { G.closeUp?.(n.npc, () => !ui.modal.hidden); ui.modal.classList.toggle("low", !!G.closing?.()); }
    if (n.npc && KEEPERS.includes(n.npc)) { G.wave("me"); G.drop(true); return keeper(n.npc); }
    if ((n.item === "street" || n.item === "temple") && Q()) { fx("tap"); return toast("Finish the shop quest first, or tap Later to postpone it."); } if (n.item === "street" || n.item === "home" || n.item === "temple") return travel({street: 1, temple: 2, home: 0}[n.item]); if (n.item === "bell") { G.wave("me"); G.ringBell(); gong(); toast(`<b class="jp">鐘</b> <span>かね</span> ${set.ro ? "<i>kane</i> " : ""}<span>temple bell</span>`); return speak([], null, "かね"); } if (NIGHT[n.npc]) return nightOffer(n.npc);
    if (Q()) { if (FOES.includes(n.npc)) return startQuiz(); if (n.npc) { fx("tap"); return toast("Finish the shop quest first, or tap Later to postpone it."); } if (/^w\d$/.test(n.item)) return board(+n.item[1]); if (n.item === "gate") return toast("The gate is locked."); if (n.item === "horse") { G.ride(true); fx("neigh"); return; } fx("tap"); toast(nameOf(n.item)); return speak(["c:" + cid(n.item)], null, W(n.item).kana); }
    if (n.npc) {
      G.wave("me");
      if (m && n.npc === m.to) {
        if (m.type === "duel") return offer(RANK.findIndex(r => r.who === m.to)); if (m.type === "talk") return win(null, 700); if (m.type === "order") return order();
        if (m.type === "bring" && c) { if (c === m.word) { G.give(n.npc); const t = "thanks_" + n.npc[0]; speak(["v:" + t], n.npc, DATA.lines[t].jp); return win(c, 2300); } return wrong(c); }
      }
      const rk = RANK.findIndex(r => r.who === n.npc); if (rk >= 0 && (save.done || save.pass[rk])) return offer(rk);
      fx("tap"); return speak(cur.ids, n.npc, cur.jp);
    }
    const k = n.item, it = G.items[k];
    if (k === "gate") { if (m && m.line !== "gate") { fx("bad"); return toast("The gate is locked."); } fx("door"); fx("boom"); G.gate(true); speak(["c:" + cid("gate")], null, W("gate").kana); return win("gate", 2600); }
    if (G.riding() && k !== "horse") G.ride(false);
    const known = () => speak(["c:" + cid(k)], null, W(k).kana);
    if (it.take) {
      G.pick(k); fx("pick"); if (save.done) return freeHit(k); if (m.type === "bring" || m.type === "touch") { if (k !== m.word) return wrong(k); if (m.type === "touch") { known(); if (k === "katana") { G.arm(true); G.drop(true); } return win(k); } save.found[k] = 1; store(KEY, save); toast(nameOf(k), "good"); G.beacon(m.to); hint = Math.max(hint, 0); return known(); }
      toast(nameOf(k)); return known();
    }
    if (k === "horse") { G.ride(true); fx("neigh"); } if (k === "dog") { fx("bark"); G.wave("me"); } if (k === "fire") { G.light(true); fx("boom"); } if (k === "box") { G.lid(true); fx("door"); } if (k === "stone") fx("kick"); if (k === "boat") fx("tap");
    if (k === "horse" && k !== (save.done ? free : m.word)) { toast(nameOf(k)); return known(); }   // riding is always allowed
    if (save.done) return freeHit(k); if (m.word === k) { known(); return win(k, k === "horse" ? 2600 : 1700); }
    if (m.type === "touch" || m.type === "zone") return wrong(k); toast(nameOf(k)); known();
  }
  function hintNow() {
    if (busy || duel || rid || Q()) return; if (G.place()) { fx("tap"); return G.beacon(nightLeft() || "home"); } hint++; card(cur); fx("tap"); const m = save.done ? null : M(), t = save.done ? free : G.carrying() && m.type === "bring" && G.carrying() === m.word ? m.to : m.word || m.to;
    if (hint > 1 || set.en === "always") G.beacon(t); else toast("Tap 💡 again for a light beam.");
  }
  let lastNear = "";
  /* ---------- the Realistic look: about 18 MB, fetched only when it is chosen. The drawn look stays on screen until it is ready, and comes back if it fails ---------- */
  let V3 = null, fetching = null, swapping = false, booted = false;
  function prog(v) { if (!ui) return; ui.prog.hidden = v == null; if (v == null) return; const n = Math.round(v * 100); ui.prog.firstChild.textContent = `Building the town (about 18 MB, only the first time): ${n}%`; ui.prog.lastChild.firstChild.style.transform = `scaleX(${v})`; }
  const styleName = k => DEF.find(d => d[1] === "style")[4].find(o => o[0] === k)[1];
  function getReal(entering) {   // gives true when ready, false when it failed; the game goes on meanwhile
    if (V3.realReady()) return Promise.resolve(true); prog(0);
    return fetching ||= new Promise((ok, no) => { let t; const alive = () => { clearTimeout(t); t = setTimeout(() => no(new Error("no answer for 60 seconds")), 60000); }; alive(); V3.loadReal(v => { alive(); prog(v); }).then(ok, no).finally(() => clearTimeout(t)); })
      .then(() => { prog(null); if ("serviceWorker" in navigator) navigator.serviceWorker.controller?.postMessage("keep-realistic"); return true; }, e => { console.warn("Realistic look not loaded:", e?.message || e); prog(null); if (set.style === "real") backToDrawn(true, "The full town couldn't load"); return false; }).finally(() => { fetching = null; });
  }
  function backToDrawn(keepChoice, why) { set.style = drawn; realLost = !!keepChoice; keepSet(); const say2 = () => toast(`${why}. This is a simpler version of it. The full town is tried again next time you enter.`, "bad"); if (G) { say2(); if (sheet === "look") openSheet("look"); if (!G.real) G.apply("style"); } else later2 = say2; }
  let later2 = null;
  const world = ctl => V3.start({root: ui.root, set, words: DATA.words, ctl, onLost: () => { if (!ui) return; if (!G?.real) return toast("The graphics stopped. Leave the town and enter again.", "bad"); if (duel) close(); endQuiz(); backToDrawn(true, "This device ran out of graphics memory"); swap(); }});
  const hook = () => { ui.root.classList.toggle("real", G.real); G.onReach = act; G.onPop = () => fx("pop"); G.onFrame(frame); };
  async function build(ctl) { try { return await world(ctl); } catch (e) { if (set.style !== "real") throw e; console.warn("Realistic look not started:", e); ui.root.querySelectorAll(".vl-canvas").forEach(c => c.remove()); backToDrawn(true, "The full town couldn't start on this device"); return world(ctl); } }
  async function swap() {   // changing between a drawn look and the Realistic one builds the town again, with everything where it was
    if (swapping || !G) return; swapping = true; const old = G, box0 = ui.root, veil = document.createElement("div"); veil.className = "vl-load"; veil.innerHTML = "侍<span>Changing the look…</span>"; box0.append(veil); await new Promise(f => setTimeout(f, 80));
    if (G !== old) { swapping = false; return; } const nt = old.place?.(), {x, z, yaw} = nt ? {x: nt === 2 ? -3.6 : 3.6, z: 24.2, yaw: Math.PI} : old.P, C = old.ctl, cy = C.yaw, cp = C.pitch, had = old.carrying(), rode = old.riding(), lit = nt ? away?.beam : old.beaconKey(); if (nt) { cur = away?.cur || cur; away = null; } C.x = C.y = 0; G = null; old.stop();
    try { G = await build(C); } catch (e) { console.error(e); swapping = false; ui.off?.(); era++; box0.remove(); ui = null; sheet = null; duel = rid = null; document.documentElement.classList.remove("vl-on"); await lobby(); if ($("#vl-status")) $("#vl-status").textContent = "The graphics stopped. Enter the town again to go on."; return; }
    hook(); Q() ? setUp() : place(); if (rode) G.ride(true); else if (had) G.pick(had); G.warp(x, z, yaw); C.yaw = cy; C.pitch = cp; if (!Q()) { G.beacon(lit); if (cur) card(cur); } if (sheet) G.pause(true); lastNear = ""; veil.remove(); swapping = false; if (later2) { later2(); later2 = null; }
  }
  function frame(dt) {
    if (booted && !swapping && !duel && !rid && !busy && ui.modal.hidden && (set.style === "real" && V3.realReady()) !== G.real) { setTimeout(swap); return; }   // never in the middle of a fight
    if (ui.modal.hidden && !G.closing?.()) ui.modal.classList.remove("low");
    snd?.tick(dt, {...G.gait(), x: G.P.x, z: G.P.z, ride: G.riding(), night: set.time === "night", wet: G.wet(), winter: set.season === "winter", on: set.fx > 0, flame: G.flame()}); played += dt; clock += dt; if (duel) { const d = duel; if (d.limit && !d.lock && !sheet) { d.left -= dt; const b = ui.duel.querySelector(".vd-time i"); if (b) b.style.transform = `scaleX(${Math.max(0, d.left / d.limit)})`; if (d.left <= 0) answer(-1); } if (d.block && !sheet) { d.block.left -= dt; const b = ui.duel.querySelector(".vd-time i"); if (b) b.style.transform = `scaleX(${Math.max(0, d.block.left / d.block.max)})`; if (d.block.left <= 0) parry(false); } } if (G.beaconPos() && !duel && !rid) { const p = G.beaconPos(), dx = p.x - G.P.x, dz = p.z - G.P.z, y = G.ctl.yaw, f = -(dx * Math.sin(y) + dz * Math.cos(y)), e = dx * Math.cos(y) - dz * Math.sin(y), l = Math.hypot(dx, dz); ui.arrow.hidden = l < 2.2; ui.arrow.firstChild.style.transform = `rotate(${Math.atan2(e, f)}rad)`; const t = Math.round(l) + " m"; if (ui.arrow.lastChild.textContent !== t) ui.arrow.lastChild.textContent = t; } else ui.arrow.hidden = true;
    if (busy || duel || rid) { ui.act.hidden = ui.talk.hidden = true; ui.tag.hidden = true; lastNear = ""; return; }
    const nt = G.place?.(), qz = Q(), m = save.done || nt ? null : M(), z = qz || nt ? null : save.done ? free : m.type === "zone" ? m.word : null;
    if (z && ZONE[z]) { const p = G.pos(z); if (Math.hypot(p[0] - G.P.x, p[2] - G.P.z) < ZONE[z]) { speak(["c:" + cid(z)], null, W(z).kana); return save.done ? freeHit(z) : win(z, z === "shrine" ? 0 : 1900); } }
    if (!qz && !nt && set.hints === "auto" && clock > 40 && !G.beaconOn()) { const t = save.done ? free : m.type === "bring" && G.carrying() === m.word ? m.to : m.word || m.to; G.beacon(t); }
    const n = G.near(), id = (n ? (n.npc || n.item) + (G.carrying() || "") + set.names : "kick") + G.riding() + G.keeperNear(); if (id === lastNear) return; lastNear = id; const kp = n?.npc !== G.keeperNear() && G.keeperNear(); ui.talk.hidden = !kp; if (kp) ui.talk.textContent = `Talk to the ${WHO[kp][1].toLowerCase()}`;
    const verb = !n ? (G.riding() ? "Get off" : set.physics ? "Kick" : "…") : FOES.includes(n.npc) ? "Answer" : /^w\d$/.test(n.item || "") ? "Take" : n.npc ? (G.carrying() && !KEEPERS.includes(n.npc) ? "Give" : NIGHT[n.npc] || m?.type === "duel" && m.to === n.npc ? "Fight" : "Talk") : VERB[n.item] || "Take", K = KANJI[verb]; ui.act.hidden = false; ui.act.innerHTML = (K ? `<b class="jp" lang="ja" aria-hidden="true">${K}</b>` : "") + `<span>${verb}</span>`; ui.act.classList.remove("pop"); if (n) { void ui.act.offsetWidth; ui.act.classList.add("pop"); }; ui.act.classList.toggle("dim", !n && !G.riding());
    const k = /^(w\d|street|temple|bell|home)$/.test(n?.item || "") ? null : n?.item, on = k && set.names !== "never" && (set.names === "always" || save.found[k]); ui.tag.hidden = !k || set.names === "never"; if (k) ui.tag.innerHTML = on ? `<b class="jp">${esc(W(k).jp)}</b>${set.ro ? ` <i>${esc(N.romaOf(W(k).kana))}</i>` : ""}` : "?";
  }

  /* ---------- controls ---------- */
  function controls(root) {
    const st = {id: null}, cv = {id: null}, keys = new Set(); const C = G.ctl;
    const onDown = e => {
      if (e.target.closest("button,.vl-card,.vl-sheet,.vl-modal,.vl-duel")) return; if (duel || rid) return; root.setPointerCapture?.(e.pointerId); const left = e.clientX < innerWidth / 2, walk = e.pointerType !== "mouse" && (set.side === "left") === left && e.clientY > innerHeight * .3;
      if (walk && st.id === null) { Object.assign(st, {id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), far: 0}); ui.stick.hidden = false; ui.stick.style.transform = `translate(${st.x - 55}px,${st.y - 55}px)`; ui.knob.style.transform = ""; }
      else if (cv.id === null) Object.assign(cv, {id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), far: 0});
    };
    const onMove = e => {
      if (e.pointerId === st.id) { let dx = e.clientX - st.x, dy = e.clientY - st.y, l = Math.hypot(dx, dy); st.far = Math.max(st.far, l); const k = l > 48 ? 48 / l : 1; dx *= k; dy *= k; ui.knob.style.transform = `translate(${dx}px,${dy}px)`; C.x = dx / 48; C.y = dy / 48; }
      else if (e.pointerId === cv.id) { const s = set.sens / 100 * .0062; C.yaw -= (e.clientX - cv.x) * s; C.pitch = Math.max(.05, Math.min(1.25, C.pitch + (e.clientY - cv.y) * s * .7 * (set.invert ? -1 : 1))); cv.x = e.clientX; cv.y = e.clientY; cv.far = Math.max(cv.far, Math.hypot(e.clientX - cv.x0, e.clientY - cv.y0)); if (cv.far > 8) C.drag = performance.now(); }
    };
    const onUp = e => { const tap = o => e.type === "pointerup" && o.far < 9 && performance.now() - o.t < 350 && set.tap && !sheet && G.walkTo(e.clientX, e.clientY); if (e.pointerId === st.id) { st.id = null; C.x = C.y = 0; ui.stick.hidden = true; tap(st); } else if (e.pointerId === cv.id) { cv.id = null; tap(cv); } };
    const KM = {ArrowUp: "u", KeyW: "u", ArrowDown: "d", KeyS: "d", ArrowLeft: "l", KeyA: "l", ArrowRight: "r", KeyD: "r"};
    const kset = () => { C.x = (keys.has("r") ? 1 : 0) - (keys.has("l") ? 1 : 0); C.y = (keys.has("d") ? 1 : 0) - (keys.has("u") ? 1 : 0); };
    const onKey = e => { if (e.target.matches?.("textarea,input,select")) return; const d = e.type === "keydown", m = KM[e.code];
      if (d && e.key === "Escape") { e.preventDefault(); return sheet ? closeSheet() : openSheet("look"); } if (sheet || !ui.modal.hidden) return;
      if (rid) { if (d && /^[1-9]$/.test(e.key)) ui.duel.querySelectorAll("[data-r],[data-l]")[e.key - 1]?.click(); else if (d && e.key === "Backspace") ui.duel.querySelectorAll("[data-s]")[rid.put?.length - 1]?.click(); return; }
      if (duel) { if (d && /^[1-4]$/.test(e.key)) answer(e.key - 1); else if (d && e.key === "Enter" && duel.teach && !e.target.closest?.("button")) lessonNext(); return; }
      if (m) { e.preventDefault(); d ? keys.add(m) : keys.delete(m); kset(); } else if (d && !e.repeat && (e.code === "KeyE" || ((e.code === "Space" || e.code === "Enter") && !e.target.closest?.("button")))) { e.preventDefault(); act(); } else if (d && e.code === "KeyH") hintNow(); };
    const blur = () => { keys.clear(); C.x = C.y = 0; }, wheel = e => { if (!sheet) { set.dist = Math.max(3, Math.min(16, set.dist + Math.sign(e.deltaY) * .5)); keepSet(); } };
    root.addEventListener("pointerdown", onDown); root.addEventListener("pointermove", onMove); root.addEventListener("pointerup", onUp); root.addEventListener("pointercancel", onUp); root.addEventListener("wheel", wheel, {passive: true}); addEventListener("keydown", onKey); addEventListener("keyup", onKey); addEventListener("blur", blur);
    return () => { removeEventListener("keydown", onKey); removeEventListener("keyup", onKey); removeEventListener("blur", blur); };
  }

  /* ---------- settings panel ---------- */
  function openSheet(tab) {
    if (!G) return; sheet = tab; G.pause(true); G.ctl.x = G.ctl.y = 0; ui.sheet.hidden = false; const tabs = [["look", "Look"], ["play", "Play"], ["sound", "Sound"], ["tell", "Tell Claude"]];
    const row = d => { const [, k, l, kind, o] = d, id = "vs-" + k; return kind === "pick" ? `<fieldset class="vs-r"><legend>${l}</legend><div class="vs-p">${o.map(([v, t]) => `<label><input type="radio" name="${id}" value="${v}" ${set[k] === v ? "checked" : ""}><span>${t}</span></label>`).join("")}</div></fieldset>` : kind === "flag" ? `<label class="vs-r vs-f"><span>${l}</span><input type="checkbox" id="${id}" ${set[k] ? "checked" : ""}></label>` : `<div class="vs-r"><label for="${id}">${l} <output>${show(d, set[k])}</output></label><input type="range" id="${id}" min="${o[0]}" max="${o[1]}" step="${o[2]}" value="${set[k]}"></div>`; };
    ui.sheet.innerHTML = `<div class="vs-top"><div class="vs-tabs" role="tablist">${tabs.map(([k, t]) => `<button role="tab" aria-selected="${k === tab}" data-t="${k}">${t}</button>`).join("")}</div><button data-t="x" aria-label="Close settings">${icon("x")}</button></div><div class="vs-body">` +
      (tab === "tell" ? `<p>Tick what fits, or write what you want changed. It goes to Claude with your settings when you tap <b>Leave town</b>.</p><div class="vs-p">${TAGS.map(t => `<label><input type="checkbox" data-tag="${t}" ${note.tags.includes(t) ? "checked" : ""}><span>${t}</span></label>`).join("")}</div><textarea id="vs-note" maxlength="1500" placeholder="For example: make the village bigger and add a train station">${esc(note.text)}</textarea><p class="small">Also sent: your progress, how smoothly the game ran and your screen size.</p>` : DEF.filter(d => d[0] === tab && !FIXED.includes(d[1])).map(row).join("") + `<button class="sm" data-t="reset">Put these back to normal</button>`) + `</div>`;
    ui.sheet.querySelector(`[data-t="${tab}"]`).focus({preventScroll: true});
  }
  function closeSheet() { sheet = null; ui.sheet.hidden = true; G?.pause(false); lastNear = ""; if (cur) card(cur); }
  function changedOne(k) {
    keepSet(); if (!G) return; if (["voice", "vrate", "fx", "music"].includes(k)) { levels(); if (k === "fx") fx("pick"); if (k === "voice" || k === "vrate") speak(["v:ready"], null, "始めろ"); } else if (k === "style") {
      realLost = false; keepSet(); if (set.style !== "real") drawn = set.style; else getReal(); if (set.style !== "real") prog(null); if (!G.real && set.style !== "real") G.apply(k); else if (duel || rid || !ui.modal.hidden) toast("The new look starts after this.");
    } else G.apply(k);
    if (k === "text") ui.root.style.setProperty("--vt", set.text / 100); if (k === "hints" && set.hints !== "always") G.beacon(null); if (["ro", "en", "names"].includes(k)) { lastNear = ""; card(cur); }
  }

  /* ---------- enter and leave ---------- */
  const lessons = async () => { for (let i = 0; i < 80 && !(N.D.vocab?.length && N.D.kanji?.length && N.D.sent?.length && pool(7).length); i++) await new Promise(f => setTimeout(f, 100)); };
  async function enter(btn) {
    if (G || startAt) return; startAt = 1; btn && (btn.disabled = true, btn.textContent = "Opening the gate…"); audioOn(); window.TOONS?.voice?.unlock();
    const left = out.pending && changed() ? sendAndShow() : null;
    const root = document.createElement("div"); root.className = "vl-game"; root.setAttribute("role", "application"); root.setAttribute("aria-label", "Kotoba Samurai, a 3D game");
    root.innerHTML = `<div class="vl-load">侍<span>Building the castle town…</span></div><div class="vl-stick" hidden><i></i></div><div class="vl-top"><div class="vl-card" aria-live="polite"></div><div class="vl-vs"></div><div class="vl-side"><button data-a="set" aria-label="Settings">${icon("gear")}</button><button data-a="leave">Leave town</button></div></div><div class="vl-bar"></div><div class="vl-duel" hidden></div><div class="vl-arrow" hidden><i>⬆</i><b></b></div><div class="vl-toast" role="status"></div><div class="vl-prog" role="status" hidden><span></span><div><i></i></div></div><div class="vl-tag" hidden></div><button class="vl-act" hidden></button><button class="vl-talk" hidden></button><div class="vl-modal" hidden></div><div class="vl-sheet" hidden></div>`;
    const q = s => root.querySelector(s); ui = {root, card: q(".vl-card"), bar: q(".vl-bar"), duel: q(".vl-duel"), vs: q(".vl-vs"), arrow: q(".vl-arrow"), toast: q(".vl-toast"), tag: q(".vl-tag"), prog: q(".vl-prog"), act: q(".vl-act"), talk: q(".vl-talk"), modal: q(".vl-modal"), sheet: q(".vl-sheet"), stick: q(".vl-stick"), knob: q(".vl-stick i")};
    root.style.setProperty("--vt", set.text / 100); root.dataset.side = set.side; document.body.append(root); document.documentElement.classList.add("vl-on"); root.oncontextmenu = e => e.preventDefault();
    try {
      const [m, d] = await Promise.all([import("./village3d.js"), DATA || fetch("data/village.json").then(r => r.json()), lessons(), import("./sound.js").then(s => { SM = s; }, () => {})]); DATA = d; V3 = m; if (!root.isConnected) { startAt = 0; return; } era++; booted = false; swapping = false; realLost = false; set.style = "real";
      if (set.style === "real") await Promise.race([getReal(true), new Promise(f => setTimeout(f, 60000))]); if (!root.isConnected) { startAt = 0; return; }   // a slow line: start in the drawn look, change over when it is here
      G = await build();
    } catch (e) { console.error(e); startAt = 0; root.remove(); document.documentElement.classList.remove("vl-on"); ui = null; lobby(); $("#vl-status").textContent = /webgl/i.test(e?.message || "") ? "This browser can't show 3D graphics. Try an up-to-date Chrome, Edge or Safari." : "The town couldn't load. Check your connection and try again."; return; }
    q(".vl-load").remove(); startAt = 0; busy = false; free = null; sheet = null; lastNear = ""; played = 0; ui.off = controls(root); hook(); music(true); if (later2) { later(later2, 900); later2 = null; }
    save.i = Math.min(save.i, DATA.missions.length - 1); place(); if (save.done) G.warp(0, -27, Math.PI); else if (save.i) { const m0 = M(), p = G.pos(m0.to); G.warp(0, p[2] + 2.6, Math.PI); }
    root.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return; const a = b.dataset.a;
      if (b === ui.act) return act(); if (b === ui.talk) return act({npc: G.keeperNear()}); if (a === "again") { hint = Math.max(hint, 0); return speak(cur.ids, cur.who, cur.jp); } if (a === "hint") return hintNow(); if (a === "qhear") return hear(); if (a === "later") return postpone(); if (a === "set") return sheet ? closeSheet() : openSheet("look"); if (a === "leave") return leave(true);
      const t = b.dataset.t; if (t === "x") return closeSheet(); if (t === "reset") { DEF.filter(d => d[0] === sheet).forEach(d => { if (set[d[1]] !== d[5]) { set[d[1]] = d[5]; changedOne(d[1]); } }); root.dataset.side = set.side; return openSheet(sheet); } if (t) return openSheet(t);
      const o = b.dataset.o; if (o) { ui.modal.hidden = true; if (o === "ramen") { G.ramen(true); say("served", {showEn: true}); return win("ramen", 3200); } return wrong(o); }
      if (b.dataset.o2) return answer(+b.dataset.o2); const dq = b.dataset.q; if (dq === "ear") return speak(duel.cur.rec, null, duel.cur.say); if (dq === "ok") return lessonNext(); if (dq === "quit") return close(); if (dq === "back") return endQuiz(); if (b.dataset.r) return quizTap(b);
      if (b.dataset.k) { ui.modal.hidden = true; if (b.dataset.k !== "no") takeQuest(b.dataset.k); return; }
      const dd = b.dataset.d; if (dd) { ui.modal.hidden = true; if (dd === "night") return nightFight(b.dataset.n); if (dd !== "no") fight(+b.dataset.n, dd === "test"); return; }
      const mm = b.dataset.m; if (mm === "free") { ui.modal.hidden = true; G.party(false); G.mood(null); ask(); } if (mm === "new") { ui.modal.hidden = true; restart(); G.party(false); G.mood(null); free = null; G.warp(0, 25, Math.PI); mission(); }
    });
    const inp = e => { const t = e.target; if (t.dataset.tag) { note.tags = TAGS.filter(x => x === t.dataset.tag ? t.checked : note.tags.includes(x)); return store(KEY + ".note", note); } if (t.id === "vs-note") { note.text = t.value; return store(KEY + ".note", note); }
      const k = (t.name || t.id || "").replace("vs-", ""), d = DEF.find(x => x[1] === k); if (!d) return; const v = d[3] === "flag" ? t.checked : d[3] === "range" ? +t.value : t.value; if (v === set[k]) return; set[k] = v; if (d[3] === "range") t.previousElementSibling.querySelector("output").textContent = show(d, v); if (k === "side") root.dataset.side = v; changedOne(k); };
    root.addEventListener("input", inp);
    const sq = save.quest; if (sq && (sq.ids.some(id => !N.items.has(id)) || !N.items.has(qid(sq)))) save.quest = null; else if (sq && sq.later && sq.later !== today()) { sq.later = null; keepSave(); }   // a postponed quest starts again on another day
    if (G.real && !matchMedia("(prefers-reduced-motion:reduce)").matches) await new Promise(ok => {   // the opening film; one tap ends it
      const t = document.createElement("div"); t.className = "vl-film"; t.innerHTML = `<i></i><div><b class="jp" lang="ja">言葉の侍</b><span>Kotoba Samurai</span></div><small>Tap to skip</small><i></i>`; root.append(t); root.classList.add("cine"); let done = false; const end = () => { if (done) return; done = true; clearTimeout(guard); root.classList.remove("cine"); t.classList.add("off"); setTimeout(() => t.remove(), 700); ok(); }, stop = () => { G?.skip(true); end(); }, guard = setTimeout(stop, 30000);
      t.addEventListener("pointerdown", e => { e.stopPropagation(); G ? G.skip() : end(); }); if (snd && set.music) snd.open(); G.film(7.6, end, () => clearTimeout(guard)); });
    if (!root.isConnected || !G) return left; later(() => { booted = true; const q = Q(); if (G.real && (save.told || 0) < 2 && save.i) later(() => { if (!duel && !rid && !G.place()) { toast((save.told || save.street) ? "New: the red wall gate 寺の道 at the start of town leads to the temple path. Learn kanji there." : "New at the start of town: the gate 夜の街へ leads to the neon street, and 寺の道 to the temple path."); save.told = 2; keepSave(); } }, 6000); if (!q) return mission(); G.warp(0, G.npc[q.who].a.g.position.z, q.z < G.npc[q.who].a.g.position.z ? Math.PI : 0); setUp(); toast("Your quest from the " + esc(WHO[q.who][1].toLowerCase()) + " goes on."); speak(["v:on_" + q.who], q.who, DATA.lines["on_" + q.who].jp); }, 500); return left;
  }
  function restart() { Object.assign(save, {i: 0, done: false, streak: 0, wins: {}, pass: {}, quest: null}); store(KEY, save); }
  function leave(tapped) {
    if (!G) return; stats = G.stats(); ui.off?.(); music(false); window.TOONS?.voice?.stop(); G.stop(); G = null; era++; ui.root.remove(); ui = null; sheet = null; busy = false; duel = rid = null; document.documentElement.classList.remove("vl-on"); store(KEY, save); keepSet();
    if (changed()) { out.pending = true; store(KEY + ".sent", out); } if (!tapped) { if (changed()) keep(); return; } lobby(); return sendAndShow();
  }
  addEventListener("pagehide", () => { if (G && changed()) { out.pending = true; store(KEY + ".sent", out); keepSet(); store(KEY + ".note", note); } });

  /* ---------- the page outside the game ---------- */
  async function lobby() {
    const started = save.i > 0 || save.done, ok = n => save.pass[n] || save.done, nowAt = RANK.find(r => !ok(r.n)); await Promise.race([lessons(), new Promise(f => setTimeout(f, 1500))]); if (!$("#vl-body")) return;
    $("#vl-body").innerHTML = `<div class="vl-hero"><div><p class="jp vl-big">言葉の侍</p><p>${save.done ? "Story finished. Keep training with every warrior." : started ? `Mission ${save.i + 1} of 29` : "29 missions, 8 ranks, 8 warriors to beat"}</p><button class="pri" id="vl-go">${started ? "Continue" : "Enter the town"}</button>${started ? ` <button id="vl-new">Start again</button>` : ""}</div></div>
      <div id="vl-status" class="vl-status" role="status">${out.pending && changed() ? "Settings from last time haven't reached Claude yet. They'll be sent when you enter." : ""}</div>
      ${save.quest ? `<p class="vl-status">Open shop quest from the ${esc(WHO[save.quest.who][1].toLowerCase())}${save.quest.later === N.today() ? ", saved for tomorrow" : ". It goes on when you enter"}.</p>` : ""}<h3>Your path</h3><ol class="vl-road">${RANK.map(r => { const all = pool(r.n).length, got = all ? learned(r.n) : 0, w = WHO[r.who]; return `<li class="${ok(r.n) ? "ok" : r === nowAt ? "now" : ""}"><span class="vl-crest jp">${w[0]}</span><div><b>${esc(r.stage)}</b><span>${esc(r.what)}. Guard: ${esc(w[1])}, ${esc(w[2])}</span><div class="vd-prog"><i style="width:${all ? got / all * 100 : 0}%"></i></div></div><small>${ok(r.n) ? "Passed<br>" : ""}${got} / ${all}</small></li>`; }).join("")}</ol>
      <p class="small muted">Before a duel you learn a few new things, then each right answer is a sword stroke and each wrong one costs you a life. Anything you miss twice goes into your reviews. Shop owners also give quests: listen to a word, find it, and answer the pop quizzes of the enemies on the way. Shop quests done: ${save.quests}.</p>
      <p class="small muted"><b>Phone:</b> slide your left thumb to walk and your right thumb to look, or tap the ground. <b>Computer:</b> arrow keys or WASD, drag to look, E to act, 1 to 4 to answer, H for a hint. ⚙ changes how the game looks and plays. When you tap Leave town, anything you changed is sent to Claude as a comment, so the game can be adjusted for you.</p>
      <p class="small muted">Voices: <span class="jp">VOICEVOX:玄野武宏</span>, <span class="jp">VOICEVOX:白上虎太郎</span>, <span class="jp">VOICEVOX:青山龍星</span> and <span class="jp">VOICEVOX:剣崎雌雄</span>. 3D by three.js, physics by Jolt.</p>`;
    $("#vl-go").onclick = e => enter(e.target); if ($("#vl-new")) $("#vl-new").onclick = e => { restart(); enter(e.target); };
  }
  const css = document.createElement("style"); css.textContent = `
.vl-hero{border-radius:16px;overflow:hidden;color:#fff;background:linear-gradient(#0000 30%,#120b10e6),radial-gradient(circle at 76% 34%,#d8321f 0 62px,#0000 64px),linear-gradient(#2a1a2e,#7a2a22 58%,#1b1216 58%);min-height:300px;display:flex;align-items:flex-end;padding:22px}
.vl-hero p{margin:0 0 10px;font-weight:700;text-shadow:0 1px 6px #0008}.vl-big{font-size:46px;line-height:1.1}.vl-hero button{min-height:50px;font-size:18px}.vl-hero button:not(.pri){background:#fff;color:#17161a}
.vl-status{margin:12px 0;font-weight:600}.vl-status p{margin:0 0 8px}
.vl-road{list-style:none;padding:0;margin:0 0 16px;display:grid;gap:8px}.vl-road li{display:flex;gap:12px;align-items:center;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:var(--card)}.vl-road li>div{flex:1;min-width:0;line-height:1.35}.vl-road li>div>span{display:block;font-size:14px;color:var(--mute)}.vl-road small{font-size:13px;text-align:right;color:var(--mute);white-space:nowrap}.vl-road .now{border:2px solid var(--red)}
.vl-crest{width:46px;height:46px;border-radius:8px;display:grid;place-items:center;font-size:25px;font-weight:800;background:#24242b;color:#fff;flex:none}.ok .vl-crest{background:#1d6a40}.now .vl-crest{background:#a8231c}
.vd-prog{height:7px;border-radius:9px;background:#8884;overflow:hidden;margin:7px 0 2px}.vd-prog i{display:block;height:100%;background:#c8291c}
html.vl-on,html.vl-on body{overflow:hidden}
.vl-game{--vt:1;position:fixed;inset:0;z-index:60;background:#9fd3f2;color:#201a1c;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;overscroll-behavior:none;font-size:calc(16px*var(--vt))}
.vl-shout{position:absolute;left:0;right:0;top:62px;z-index:2;text-align:center;color:#fff;pointer-events:none;text-shadow:0 2px 14px #000,0 0 3px #000;animation:vlshout 1.45s both}.vl-shout b{display:block;font:800 28px/1.1 "Shippori Mincho",serif}.vl-shout span{font:600 14px system-ui;color:#ffdf9c}.vl-shout.big b{font-size:clamp(36px,7vw,64px);color:#ffe9b8;text-shadow:0 0 26px #ff5a2a,0 2px 12px #000}@keyframes vlshout{0%{opacity:0;transform:scale(1.6)}14%,70%{opacity:1;transform:none}100%{opacity:0;transform:translateY(-14px)}}@media(prefers-reduced-motion:reduce){.vl-shout{animation:none}}
.vd-gd i{font:700 13px "Shippori Mincho",serif;opacity:.28;margin-left:4px}.vd-gd .on{opacity:1;color:#ffd98a}.vl-duel .vd-o .guard,.vl-game.real .vl-duel .vd-o .guard{animation:vlguard .5s infinite alternate;border-color:#fff}@keyframes vlguard{to{box-shadow:0 0 0 4px #7fe0a0aa,0 0 26px #7fe0a0}}
.vl-film{position:absolute;inset:0;z-index:5;display:flex;flex-direction:column;justify-content:space-between;color:#fff}.vl-film>i{height:11%;background:#000;transition:transform .7s}.vl-film>div{text-align:center;text-shadow:0 2px 30px #000c;animation:vlfilm 7s both}.vl-film b{display:block;font:800 clamp(52px,13vw,118px)/1.1 "Shippori Mincho","Hiragino Mincho ProN",serif;letter-spacing:.08em}.vl-film span{display:block;margin-top:10px;font:600 clamp(14px,2.4vw,20px) system-ui;letter-spacing:.42em;text-indent:.42em;text-transform:uppercase;color:#f3dfc0}.vl-film small{position:absolute;right:18px;bottom:calc(11% + 12px);font:500 13px system-ui;opacity:.75}.vl-film.off{pointer-events:none}.vl-film.off>i:first-child{transform:translateY(-100%)}.vl-film.off>i:last-child{transform:translateY(100%)}.vl-film.off>div,.vl-film.off small{visibility:hidden}.cine>:not(.vl-canvas):not(.vl-film){display:none!important}@keyframes vlfilm{0%,12%{opacity:0;letter-spacing:.02em;filter:blur(8px)}32%,74%{opacity:1;filter:blur(0)}100%{opacity:0}}
.vl-canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.vl-load{position:absolute;inset:0;z-index:3;display:grid;place-content:center;justify-items:center;font:800 90px "Shippori Mincho",serif;color:#fff;background:#1b1216}.vl-load span{font:600 17px system-ui;color:#e8d9c8}
.vl-game button{background:#fffdf8;color:#201a1c;border:2px solid #201a1c}
.vl-top{position:absolute;left:10px;right:10px;top:10px;display:flex;gap:8px;align-items:flex-start;pointer-events:none}.vl-top>*{pointer-events:auto}
.vl-card{flex:1;max-width:560px;display:flex;gap:10px;align-items:center;background:#fffdf8f2;border:2px solid #201a1c;border-radius:14px;padding:8px 10px}.vl-card:empty{visibility:hidden}
.vl-who{line-height:1;text-align:center;width:62px}.dueling .vl-toast{top:24%}.vl-game img{border-radius:8px;border:2px solid #201a1c;display:block;margin:auto}.vl-who small{display:block;font-size:12px;font-weight:700;margin-top:3px}.vl-say{flex:1;line-height:1.35}.vl-say .jp{font-size:1.18em;font-weight:700}.vl-say mark{background:#ffe08a;color:inherit;border-radius:4px;padding:0 2px}.vl-ro{font-size:.88em;color:#9a4d00}.vl-en{font-size:.88em;color:#4c4548}
.vl-cb{display:flex;flex-direction:column;gap:5px}.vl-cb button{width:44px;min-height:44px;padding:0;font-size:19px}
.vl-side{display:flex;flex-direction:column;gap:6px;align-items:flex-end;margin-left:auto}.vl-side button{min-height:44px;padding:0 10px;font-size:14px;font-weight:700;line-height:1.15;max-width:86px}.vl-side [data-a=set]{width:48px;font-size:22px;padding:0}
.vl-bar{position:absolute;left:12px;bottom:12px;background:#201a1ccc;color:#fff;border-radius:20px;padding:4px 12px;font-size:13px;font-weight:700;pointer-events:none}.vl-game[data-side=left] .vl-bar{left:auto;right:12px}
.vl-act{position:absolute;right:20px;bottom:56px;width:92px;height:92px;border-radius:50%!important;background:#c8291c!important;color:#fff!important;border:3px solid #fff!important;box-shadow:0 0 0 2px #201a1c;font-size:20px;font-weight:800;padding:0}.vl-act.dim{opacity:.6}.vl-game[data-side=right] .vl-act{right:auto;left:20px}
.vl-tag{position:absolute;right:20px;bottom:158px;background:#fffdf8;border:2px solid #201a1c;border-radius:10px;padding:3px 10px;font-size:1.1em;pointer-events:none}.vl-tag i{font-style:normal;font-size:.8em;color:#9a4d00}.vl-game[data-side=right] .vl-tag{right:auto;left:20px}
.vl-toast{position:absolute;left:50%;top:36%;transform:translate(-50%,12px);opacity:0;transition:.2s;background:#201a1ce6;color:#fff;border-radius:14px;padding:10px 16px;font-size:1.05em;text-align:center;max-width:88vw;pointer-events:none}.vl-toast.on{opacity:1;transform:translate(-50%,0)}.vl-toast b.jp{font-size:1.5em}.vl-toast i{font-style:normal;color:#ffd98a}.vl-toast.good{background:#1d6a40ee}.vl-toast.bad{background:#7a2a20ee}
.vl-prog{position:absolute;z-index:4;left:50%;top:190px;transform:translateX(-50%);width:min(330px,86vw);background:#201a1ce6;color:#fff;border-radius:12px;padding:8px 14px 11px;font-size:14px;font-weight:600;text-align:center;pointer-events:none}.vl-prog[hidden]{display:none}.vl-prog div{height:6px;border-radius:6px;background:#fff3;overflow:hidden;margin-top:6px}.vl-prog i{display:block;height:100%;background:#f2c13a;transform-origin:left;transform:scaleX(0)}
.vl-stick{position:absolute;left:0;top:0;width:110px;height:110px;border-radius:50%;border:3px solid #fffc;background:#0003;pointer-events:none}.vl-stick i{position:absolute;left:29px;top:29px;width:46px;height:46px;border-radius:50%;background:#fffd}
.vl-duel[hidden],.vl-stick[hidden],.vl-modal[hidden],.vl-sheet[hidden],.vl-act[hidden],.vl-talk[hidden],.vl-tag[hidden]{display:none}
.vl-talk{position:absolute;right:126px;bottom:76px;min-height:52px;max-width:132px;border-radius:26px!important;background:#f2c13a!important;font-size:15px;font-weight:800;line-height:1.15;padding:4px 14px}.vl-game[data-side=right] .vl-talk{right:auto;left:126px}
.vl-modal{position:absolute;inset:0;display:grid;place-items:center;background:#0006;padding:16px}.vl-modal.low{place-items:end center;background:linear-gradient(#0000 35%,#0009);padding-bottom:max(16px,env(safe-area-inset-bottom))}.vl-box{background:#fffdf8;border:2px solid #201a1c;border-radius:16px;padding:18px;width:min(420px,100%)}.vl-box .row{margin-top:10px}.vl-opt{display:block;width:100%;margin-top:8px;min-height:56px;font-size:1.15em;font-weight:700}.vl-opt small{display:block;font:500 13px system-ui;color:#9a4d00}.vl-box .pri{background:#c8291c;color:#fff}
.vl-vs{display:none;flex:1;gap:8px}.quizzing .vl-bar,.quizzing .vl-card,.quizzing [data-a=leave]{display:none}.vl-arrow{position:absolute;left:14px;bottom:52px;display:flex;align-items:center;gap:8px;background:#17131acc;color:#fff;border-radius:30px;padding:5px 14px 5px 6px;pointer-events:none;font-size:15px}.vl-arrow[hidden]{display:none}.vl-arrow i{font-style:normal;font-size:24px;line-height:38px;width:38px;text-align:center;border-radius:50%;background:#f2c13a;color:#201a1c}.vl-game[data-side=right] .vl-arrow{left:auto;right:14px}
.vl-cb [data-a=qhear],.vl-cb [data-a=later]{width:62px;font-size:15px;font-weight:700}.vl-cb button:disabled{opacity:.45}
.dueling .vl-vs{display:flex}.dueling .vl-card,.dueling .vl-bar,.dueling [data-a=leave]{display:none}.vd-f{flex:1;display:flex;gap:7px;align-items:center;background:#17131acc;color:#fff;border-radius:10px;padding:5px 7px;min-width:0;max-width:300px;font-size:14px}.vd-f>div{flex:1;min-width:0}.vd-f b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.vd-f img{margin:0;width:38px;height:38px}.them{text-align:right;margin-left:auto}
.vd-hp{display:flex;gap:2px;margin-top:4px}.vd-hp i{flex:1;height:10px;border-radius:2px;background:#fff3}.vd-hp .on{background:#4cc06a}.them .vd-hp{transform:scaleX(-1)}.them .vd-hp .on{background:#e0402c}
.vl-duel{position:absolute;left:0;right:0;bottom:0;max-height:60%;overflow-y:auto;background:#17131af2;color:#fff;border-top:3px solid #c8291c;padding:8px 12px 14px;touch-action:pan-y}.vl-duel>*{max-width:640px;margin-left:auto;margin-right:auto}
.vd-top{display:flex;justify-content:space-between;align-items:center;font-size:.95em;color:#e8d9c8}.vl-duel .vd-top button{background:none;color:#e8d9c8;border:0;min-height:44px;padding:0 6px;font-size:14px;text-decoration:underline;white-space:nowrap;flex:none}
.vd-time{height:6px;background:#fff2;border-radius:9px;overflow:hidden}.vd-time i{display:block;height:100%;background:#f2c13a;transform-origin:left}
.vd-q{text-align:center;padding:6px 0 12px}.vd-big{font-size:3.1em;font-weight:800;line-height:1.2}.vd-big.word{font-size:2.3em}.vd-big.sent{font-size:1.35em;line-height:1.5}.vd-big.en{font-size:1.6em}.vd-read{font-size:1.05em;color:#ffd98a}.vd-read i{font-style:normal;color:#d9c8b8;font-size:.9em}.vd-mean{font-size:1.25em;font-weight:700;margin-top:4px}.vd-tip{margin:6px 0 0;font-size:.95em;color:#d9c8b8}
.vl-duel .vd-ear{width:74px;height:74px;border-radius:50%;font-size:32px;padding:0}.vd-o{display:grid;grid-template-columns:1fr 1fr;gap:8px}.vd-o.sent{grid-template-columns:1fr}.vl-duel .vd-o button{min-height:54px;font-size:1.05em;font-weight:700;line-height:1.25;padding:6px 8px;opacity:1}.vd-o.big button,.vd-o.read button{font-size:1.4em}.vd-o small{display:block;font-size:.62em;font-weight:500}.vl-duel .vd-o .yes{background:#1d6a40;color:#fff;border-color:#7fe0a0}.vl-duel .vd-o .no{background:#8c1f1a;color:#fff;border-color:#ff9a8a}
.vd-row{display:flex;gap:8px}.vd-row button{flex:1;min-height:52px;font-size:1.05em;font-weight:700}.vl-duel .pri{background:#c8291c;color:#fff}.vd-head{display:flex;gap:12px;align-items:center}.vd-head h3,.vd-head p{margin:0}.vd-head img{margin:0;width:72px;height:72px;flex:none}.vd-head small{font-weight:500;font-size:14px}.vl-box .row{flex-wrap:wrap}
.vl-sheet{position:absolute;left:0;right:0;bottom:0;height:56%;background:#fffdf8;border-top:2px solid #201a1c;border-radius:16px 16px 0 0;display:flex;flex-direction:column;touch-action:auto;font-size:16px;user-select:auto;-webkit-user-select:auto}
.vs-top{display:flex;gap:6px;padding:8px 10px;border-bottom:1px solid #d9cfc4}.vs-tabs{display:flex;gap:4px;flex:1}.vs-top button{min-height:44px;padding:0 10px;font-size:14px;font-weight:700;border-color:#0000}.vs-tabs button{flex:1;line-height:1.1}.vs-top [aria-selected=true]{background:#201a1c;color:#fff}
.vs-body{overflow-y:auto;padding:10px 14px 24px;overscroll-behavior:contain;touch-action:pan-y}.vs-r{display:block;border:0;margin:0 0 14px;padding:0;font-weight:700}.vs-r legend{padding:0;margin-bottom:5px}.vs-r output{float:right;color:#c8291c}.vs-r input[type=range]{width:100%;padding:0;min-height:36px;accent-color:#c8291c;background:none;border:0;touch-action:pan-y}
.vs-f{display:flex;align-items:center;justify-content:space-between;min-height:44px}.vs-f input{width:26px;height:26px;min-height:0;accent-color:#c8291c}
.vs-p{display:flex;flex-wrap:wrap;gap:6px}.vs-p label{position:relative}.vs-p input{position:absolute;opacity:0;inset:0;width:100%;height:100%;min-height:0;margin:0;cursor:pointer}.vs-p span{display:flex;align-items:center;min-height:42px;padding:0 13px;border:2px solid #cfc4b8;border-radius:10px;font-size:15px;font-weight:600}.vs-p input:checked+span{background:#c8291c;border-color:#c8291c;color:#fff}.vs-p input:focus-visible+span{outline:3px solid #243a8c;outline-offset:2px}
.vs-body textarea{margin-top:12px;background:#fff;color:#201a1c;border:2px solid #cfc4b8}
@media(min-width:800px){.vl-sheet{left:auto;top:0;height:100%;width:390px;border-radius:0;border-top:0;border-left:2px solid #201a1c}.vl-side{flex-direction:row}.vl-side button{max-width:none}}
/* buttons stand up like keys and sink when pressed */
.vl-i{width:1.500em;height:1.500em;vertical-align:-.38em;flex:none}.vl-cb .vl-i,.vl-side .vl-i,.vs-top .vl-i{width:24px;height:24px;vertical-align:middle}.vl-game button>*,.vl-hero button>*{pointer-events:none}
.vl-game button,.vl-hero button{--edge:#201a1c;--up:4px;box-shadow:0 var(--up) 0 var(--edge);transition:transform .09s,box-shadow .09s,background .15s,opacity .15s;border-radius:12px;-webkit-tap-highlight-color:#0000;touch-action:manipulation}
.vl-game button.vl-down,.vl-hero button.vl-down{transform:translateY(var(--up));box-shadow:0 0 0 var(--edge);transition-duration:.03s}.vl-game button:focus-visible{outline:3px solid #5aa9ff;outline-offset:3px}
.vl-game .pri,.vl-hero .pri{--edge:#6d120b}.vl-hero button:not(.pri){--edge:#0008;border-color:#fff}.vl-duel button{--edge:#a89a8c;border-color:#fffdf8}.vl-duel .pri{border-color:#c8291c}.vl-duel .vd-top button,.vs-top button{box-shadow:none;--up:2px}.vl-game button:disabled{box-shadow:none;transform:translateY(var(--up))}
.vl-cb{gap:9px}.vl-side{gap:10px}.vd-o{gap:11px 9px;padding-bottom:5px}.vd-row{padding-bottom:5px}.vl-box .row{gap:9px;row-gap:12px;padding-bottom:4px}.vl-opt{margin-top:12px}.vl-duel .vd-ear .vl-i{width:38px;height:38px;vertical-align:middle}
/* the Realistic look has quiet, dark glass menus with thin gold lines */
.vl-game.real{--gold:#d9b878;background:#05070f}.real .vl-card,.real .vl-side button,.real .vl-tag,.real .vl-box,.real .vl-sheet{background:#0c0f18d9;color:#f6efe2;border:1px solid #d9b87855;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}.real .vl-card{border-radius:6px;border-left:3px solid var(--gold);padding:10px 12px}
.real .vl-say mark{background:none;color:#ffd98a;border-bottom:2px solid #ffd98a}.real .vl-ro{color:#e9bd86}.real .vl-en{color:#cfc8bb}.real .vl-say .jp{font-size:1.3em}.vl-game.real img{border:1px solid #d9b87888;border-radius:4px}
.vl-game.real button{background:#161b28;color:#f6efe2;border:1px solid #d9b87877;border-radius:6px;--edge:#0008;--up:2px}.real .vl-side button{border-radius:6px}.vl-game.real .pri,.vl-game.real .vl-duel .pri{background:linear-gradient(#b52a1d,#851a11);border-color:#e58a6a}.vl-game.real .vl-act{background:radial-gradient(circle at 50% 35%,#c2301f,#6f140c)!important;border:1px solid #f0cf96!important;box-shadow:0 0 0 5px #0c0f1899,0 0 0 6px #d9b87866,0 6px 26px #0009}.vl-game.real .vl-act.pop{box-shadow:0 0 0 5px #0c0f1899,0 0 0 6px #ffdc9a,0 0 34px #ff7a3a99}
.vl-game.real .vl-talk{background:#e3c184!important;color:#1a140c;border-radius:6px!important}.real .vl-arrow,.real .vl-bar{background:#0c0f18c9;border:1px solid #d9b87844}.real .vl-arrow i{background:none;color:var(--gold)}.real .vl-tag i,.real .vl-opt small{color:#e9bd86}.real .vl-toast{background:#0c0f18e6;border:1px solid #d9b87866;border-radius:6px}.real .vl-toast.good{border-color:#6fcf97}.real .vl-toast.bad{border-color:#ff8a70}
.real .vl-duel{background:linear-gradient(#0a0c14e8,#0a0c14fa);border-top:1px solid var(--gold)}.vl-game.real .vd-top button{background:none;border:0}.real .vd-f{background:none;padding:2px 0;text-shadow:0 1px 5px #000}.real .vd-hp i{height:7px;border-radius:0;background:#0009;outline:1px solid #ffffff2e}.real .vd-hp .on{background:linear-gradient(#f3d9a0,#c9973f)}.real .them .vd-hp .on{background:linear-gradient(#f07a5a,#a81f12)}.vl-game.real .vd-o .yes{background:#1d6a40;border-color:#7fe0a0}.vl-game.real .vd-o .no{background:#8c1f1a;border-color:#ff9a8a}
.real .vs-top{border-color:#d9b87844}.vl-game.real .vs-top [aria-selected=true]{background:#d9b878;color:#1a140c}.real .vs-r output{color:var(--gold)}.real .vs-p span{border:1px solid #d9b87855;border-radius:6px}.real .vs-body textarea{background:#05070f;color:#f6efe2;border-color:#d9b87855}.real .vl-load{background:#05070f}
.vl-act{--edge:#6d120b!important;--up:6px!important;width:98px;height:98px;bottom:60px;border:3px solid #fff!important;background:radial-gradient(circle at 50% 28%,#e5483a,#c8291c 62%)!important;box-shadow:0 var(--up) 0 var(--edge),0 calc(var(--up) + 5px) 14px #0007!important;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;line-height:1.050;font-size:16px}
.vl-act b{font-size:39px;line-height:1.050;font-weight:800}.vl-act.vl-down{box-shadow:0 0 0 var(--edge),0 2px 5px #0007!important}.vl-act.dim{opacity:.72;filter:saturate(.45)}.vl-act::after{content:"";position:absolute;inset:-3px;border-radius:50%;border:4px solid #ffd45e;opacity:0;pointer-events:none}
.vl-act.pop:not(.vl-down){animation:vl-pop .28s}.vl-act.pop::after{animation:vl-ring 1.600s .2s infinite}
.vl-talk{--edge:#8a6410!important;right:134px;bottom:82px;border-radius:26px!important}.vl-game[data-side=right] .vl-talk{left:134px}.vl-tag{bottom:172px}
.vd-o button{position:relative}.vl-duel .vd-o .yes{--edge:#0d3d23;animation:vl-yes .34s}.vl-duel .vd-o .no{--edge:#4f0d0a;animation:vl-no .34s}.vl-duel .vd-o button:disabled{box-shadow:0 var(--up) 0 var(--edge);transform:none}.vl-duel .vd-o button:disabled:not(.yes,.no){opacity:.38}
.vd-o .yes::after,.vd-o .no::after{position:absolute;right:-5px;top:-8px;width:26px;height:26px;border-radius:50%;font:800 16px/26px system-ui;background:#fff;color:#14663a;content:"✓"}.vd-o .no::after{content:"✕";color:#a3221b}
.vs-p span{box-shadow:0 3px 0 #cfc4b8;transition:transform .09s,box-shadow .09s,background .15s}.vs-p input:checked+span{box-shadow:0 3px 0 #6d120b}.vs-p label.vl-down span{transform:translateY(3px);box-shadow:none}.vs-p{gap:9px 7px}
@keyframes vl-pop{0%{transform:scale(.86)}60%{transform:scale(1.070)}}@keyframes vl-ring{0%{opacity:.9;transform:scale(1)}70%,to{opacity:0;transform:scale(1.340)}}@keyframes vl-yes{40%{transform:scale(1.060)}}@keyframes vl-no{20%,60%{transform:translateX(-6px)}40%,80%{transform:translateX(6px)}}
@media(hover:hover){.vl-game button:not(:disabled,.vl-down):hover,.vl-hero button:not(.vl-down):hover{filter:brightness(1.070)}}
@media(prefers-reduced-motion:reduce){.vl-game button,.vl-game button::after{animation:none!important}.vl-act.pop::after{opacity:.9}}
@media(max-height:480px){.vl-modal.low{place-items:end}.vl-modal.low .vl-box{width:min(420px,52%)}.vl-sheet{height:78%}.vl-duel{max-height:82%;left:42%;padding-top:2px}.vd-q{padding:0 0 8px}.vd-big{font-size:2.200em}.vl-duel .vd-ear{width:56px;height:56px}.vl-duel .vd-o button{min-height:46px;padding:2px 8px}.vl-act{width:80px;height:80px;bottom:46px;font-size:14px}.vl-act b{font-size:30px}.vl-talk{right:112px;bottom:58px}.vl-game[data-side=right] .vl-talk{left:112px}.vl-tag{bottom:140px}}`;
  document.head.append(css);
  window.VILLAGE = {show: lobby, hide: () => leave(false), _: {get G() { return G; }, save, set, act, report, get busy() { return busy; }, get free() { return free; }, get duel() { return duel; }, get rid() { return rid; }, answer, fight, travel, nightFight}};
})();
