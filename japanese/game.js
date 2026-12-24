/* Dojo Quest: a game layer over Nihongo dojo's own study data.
   World map (six regions, kana to N1), battles against yokai, four arcade games,
   a coin shop and daily quests. Misses go into the review deck. */
(() => {
const K = window.KANA, N = () => window.NIHONGO;
const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const rnd = n => Math.floor(Math.random() * n);
const pick = a => a[rnd(a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const today = () => { const d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); };
const HAS_KANJI = /[㐀-鿿]/;

/* ---------- saved state ---------- */
const LSK = "nihongo.game";
const G = {xp: 0, coins: 0, avatar: "🥷", owned: ["🥷"], stars: {}, bosses: {}, best: {}, items: {onigiri: 1, hint: 2, freeze: 1}, omamori: false,
  quests: null, badges: [], wins: 0, correct: 0, bestCombo: 0, sound: true};
try { Object.assign(G, JSON.parse(localStorage.getItem(LSK) || "{}")); } catch (e) {}
const save = () => { try { localStorage.setItem(LSK, JSON.stringify(G)); } catch (e) {} };

/* ---------- levels and belts ---------- */
const xpFor = l => 40 * l * (l - 1);                  // total xp needed to reach level l
const level = () => { let l = 1; while (G.xp >= xpFor(l + 1)) l++; return l; };
const BELTS = [[1, "White belt", "#e9e6dd"], [4, "Yellow belt", "#f3c623"], [7, "Orange belt", "#f08a24"], [10, "Green belt", "#2f9e57"],
  [14, "Blue belt", "#2f6fd6"], [18, "Purple belt", "#7b4fd0"], [23, "Brown belt", "#8a5a2b"], [30, "Black belt", "#1b1b1f"]];
const belt = l => BELTS.filter(b => l >= b[0]).pop();

/* ---------- world ---------- */
const REGIONS = [
  {key: "kana", name: "Kana Village", icon: "🏯", sub: "Hiragana & katakana", boss: ["Kitsune of the Kana Gate", "🦊"], foes: ["🐸", "🦝", "🐌", "🦉", "🐀"]},
  {key: 5, name: "Bamboo Forest", icon: "🎋", sub: "N5 · first words", boss: ["Tanuki Trickster", "🦝"], foes: ["🐍", "🦇", "🕷️", "🐗", "🦂"]},
  {key: 4, name: "Lantern Market", icon: "🏮", sub: "N4 · daily life", boss: ["Lantern Ghost", "👻"], foes: ["👺", "🐺", "🦅", "🐊", "🦈"]},
  {key: 3, name: "Castle Town", icon: "🏰", sub: "N3 · reading", boss: ["Shadow Ninja", "🥷"], foes: ["💀", "🧟", "🦖", "🐙", "🦍"]},
  {key: 2, name: "Shrine Mountain", icon: "⛩️", sub: "N2 · news & work", boss: ["Oni Gatekeeper", "👹"], foes: ["🌪️", "🔥", "⚡", "🌊", "🌋"]},
  {key: 1, name: "Fuji Summit", icon: "🗻", sub: "N1 · professional", boss: ["Dragon of the Summit", "🐉"], foes: ["🐲", "☄️", "🌑", "🌀", "🗿"]}];
const STAGE_N = 5;
const regionOpen = r => r === 0 || !!G.bosses[REGIONS[r - 1].key] || !!G.bosses[REGIONS[r].key];
const stageOpen = (r, i) => regionOpen(r) && (i === 0 || (G.stars[REGIONS[r].key + ":" + (i - 1)] || 0) > 0);

/* ---------- question pools from the app's data ---------- */
const HIRA = K.table(false), KATA = K.table(true);
const kanaItem = (o, kata) => ({c: o.c, r: o.r, pic: o.pic, id: (kata ? "k:" : "h:") + (o.id || o.r)});
const KANA_POOLS = [
  HIRA.basic.slice(0, 23).map(o => kanaItem(o)), HIRA.basic.slice(23).map(o => kanaItem(o)),
  KATA.basic.slice(0, 23).map(o => kanaItem(o, 1)), KATA.basic.slice(23).map(o => kanaItem(o, 1)),
  [...HIRA.dak, ...HIRA.yo].map(o => kanaItem(o)).concat([...KATA.dak, ...KATA.yo].map(o => kanaItem(o, 1)))];
const ALL_KANA = KANA_POOLS.flat();
const slice = (arr, i, n) => { if (i == null || i >= n) return arr; const k = Math.ceil(arr.length / n); const s = arr.slice(i * k, (i + 1) * k); return s.length >= 6 ? s : arr; };
function pools(lvl, stage) {
  const D = N().D;
  if (lvl === "kana") { const p = stage == null || stage >= STAGE_N ? ALL_KANA : KANA_POOLS[stage]; return {kana: p}; }
  const vocab = D.vocab.filter(v => v.lvl === lvl), kanji = D.kanji.filter(k => k.lvl === lvl);
  const sent = D.sent.filter(s => s.lvl === lvl && s.parts.length >= 2 && s.parts.length <= 7);
  return {vocab: slice(vocab, stage, STAGE_N), vocabAll: vocab, kanji: slice(kanji, stage, STAGE_N), kanjiAll: kanji,
    sent: sent.length ? sent : D.sent.filter(s => s.parts.length <= 7)};
}
const vid = v => "v:" + v.jp + "|" + v.kana;
const roma = s => K.sentenceRomaji(s || "");
const jpBox = (jp, kana, big) => `<span class="jp ${big ? "gq-big" : ""}">${esc(jp)}</span>${kana && kana !== jp ? `<span class="gq-kana jp">${esc(kana)}</span>` : ""}`;

function distract(right, all, key, n = 3) {
  const seen = new Set([key(right)]), out = [];
  for (const x of shuffle(all)) { const k = key(x); if (!seen.has(k) && k) { seen.add(k); out.push(x); if (out.length >= n) break; } }
  return out;
}
function choice(q, right, wrongs, info, extra) {
  const opts = shuffle([right, ...wrongs]);
  return {t: "choice", q, opts, ans: opts.indexOf(right), info, ...extra};
}
const PARTICLES = ["は", "が", "を", "に", "で", "へ", "と", "も", "の", "から", "まで", "か", "より", "や", "ね", "よ"];

const GEN = {
  kanaRead(P) { const it = pick(P.kana); const w = distract(it, ALL_KANA, x => x.r);
    return choice(`<div class="gq-p">What sound is this?</div><div class="jp gq-big">${esc(it.c)}</div>`, it.r, w.map(x => x.r),
      `${esc(it.c)} = <b>${esc(it.r)}</b>${it.pic ? ` · ${esc(it.pic[1])} <span class="jp">${esc(it.pic[0])}</span> (${esc(it.pic[2])})` : ""}`, {say: it.c, id: it.id}); },
  kanaWrite(P) { const it = pick(P.kana); const same = ALL_KANA.filter(x => (x.id[0] === it.id[0])); const w = distract(it, same, x => x.c);
    return choice(`<div class="gq-p">Which one is <b>${esc(it.r)}</b>?</div>`, it.c, w.map(x => x.c), `<b>${esc(it.r)}</b> = <span class="jp">${esc(it.c)}</span>`, {jp: 1, id: it.id}); },
  kanaHear(P) { const it = pick(P.kana); const same = ALL_KANA.filter(x => (x.id[0] === it.id[0])); const w = distract(it, same, x => x.c);
    return choice(`<div class="gq-p">Listen. Which kana did you hear?</div><button class="gq-hear" data-say="${esc(it.c)}">🔊</button>`, it.c, w.map(x => x.c), `You heard <span class="jp">${esc(it.c)}</span> (${esc(it.r)})`, {jp: 1, say: it.c, auto: 1, id: it.id}); },
  kanaWord(P) { const it = pick(P.kana.filter(x => x.pic) .concat([])); if (!it) return GEN.kanaRead(P);
    const w = distract(it, ALL_KANA.filter(x => x.pic), x => x.pic[0]);
    return choice(`<div class="gq-p">Read the word</div><div class="gq-emo">${esc(it.pic[1])}</div><div class="jp gq-big">${esc(it.pic[0])}</div>`, roma(it.pic[0]), w.map(x => roma(x.pic[0])),
      `<span class="jp">${esc(it.pic[0])}</span> = ${esc(roma(it.pic[0]))} · ${esc(it.pic[2])}`, {say: it.pic[0], id: it.id}); },
  vocabMean(P) { const v = pick(P.vocab); const w = distract(v, P.vocabAll, x => x.en);
    return choice(`<div class="gq-p">What does this mean?</div>${jpBox(v.jp, v.kana, 1)}`, v.en, w.map(x => x.en),
      `${v.pic ? esc(v.pic) + " " : ""}<span class="jp">${esc(v.jp)}</span> (${esc(v.kana)}, ${esc(roma(v.kana))}) = <b>${esc(v.en)}</b>`, {say: v.kana, id: vid(v)}); },
  vocabPick(P) { const v = pick(P.vocab); const w = distract(v, P.vocabAll, x => x.jp);
    return choice(`<div class="gq-p">Which word means…</div>${v.pic ? `<div class="gq-emo">${esc(v.pic)}</div>` : ""}<div class="gq-en">${esc(v.en)}</div>`, v.jp, w.map(x => x.jp),
      `<b>${esc(v.en)}</b> = <span class="jp">${esc(v.jp)}</span> (${esc(v.kana)})`, {jp: 1, say: v.kana, id: vid(v)}); },
  vocabHear(P) { const v = pick(P.vocab); const w = distract(v, P.vocabAll, x => x.en);
    return choice(`<div class="gq-p">Listen. What does it mean?</div><button class="gq-hear" data-say="${esc(v.kana)}">🔊</button>`, v.en, w.map(x => x.en),
      `You heard <span class="jp">${esc(v.kana)}</span> (${esc(v.jp)}) = <b>${esc(v.en)}</b>`, {say: v.kana, auto: 1, id: vid(v)}); },
  kanjiMean(P) { if (!P.kanji.length) return GEN.vocabMean(P); const k = pick(P.kanji); const w = distract(k, P.kanjiAll, x => x.m);
    return choice(`<div class="gq-p">What does this kanji mean?</div><div class="jp gq-big gq-kj">${esc(k.k)}</div>`, k.m, w.map(x => x.m),
      `${k.pic ? esc(k.pic) + " " : ""}<span class="jp">${esc(k.k)}</span> = <b>${esc(k.m)}</b>${k.tip ? `<br><span class="small">${esc(k.tip)}</span>` : ""}`, {id: "kj:" + k.k}); },
  kanjiRead(P) { const ks = P.kanji.filter(k => k.ex && k.ex.length); if (!ks.length) return GEN.vocabPick(P);
    const k = pick(ks), e = pick(k.ex); const others = P.kanjiAll.flatMap(x => x.ex || []);
    const w = distract(e, others, x => x.r);
    return choice(`<div class="gq-p">How do you read it?</div><div class="jp gq-big">${esc(e.w)}</div><div class="gq-en">${esc(e.m)}</div>`, e.r, w.map(x => x.r),
      `<span class="jp">${esc(e.w)}</span> is read <span class="jp">${esc(e.r)}</span> (${esc(roma(e.r))})`, {jp: 1, say: e.r, id: "kj:" + k.k}); },
  particle(P) {
    const cands = P.sent.filter(s => s.parts.some(p => /particle/.test(p.f) && PARTICLES.includes(p.t)));
    if (!cands.length) return GEN.vocabMean(P);
    const s = pick(cands), idxs = s.parts.map((p, i) => /particle/.test(p.f) && PARTICLES.includes(p.t) ? i : -1).filter(i => i >= 0), bi = pick(idxs), right = s.parts[bi].t;
    const w = shuffle(PARTICLES.filter(p => p !== right)).slice(0, 3);
    const line = s.parts.map((p, i) => i === bi ? `<span class="gq-blank">？</span>` : esc(p.t)).join("");
    return choice(`<div class="gq-p">Fill in the particle</div><div class="jp gq-line">${line}</div><div class="gq-en">${esc(s.en)}</div>`, right, w,
      `<span class="jp">${esc(s.jp)}</span><br><b class="jp">${esc(right)}</b>: ${esc(s.parts[bi].f)}${s.parts[bi].g ? " · " + esc(s.parts[bi].g) : ""}`, {jp: 1, say: s.kana, id: "s:" + s.id}); },
  order(P) {
    const s = pick(P.sent.filter(x => x.parts.length >= 3) .concat([])) || pick(P.sent);
    return {t: "order", q: `<div class="gq-p">Build the Japanese sentence</div><div class="gq-en">${esc(s.en)}</div>`, ans: s.parts.map(p => p.t),
      tiles: shuffle(s.parts.map(p => p.t)), say: s.kana, id: "s:" + s.id,
      info: `<span class="jp">${esc(s.jp)}</span><br><span class="small">${esc(roma(s.kana))}</span>${s.lit ? `<br><span class="small">Word for word: ${esc(s.lit)}</span>` : ""}`};
  }
};
const MIX = {
  kana: [["kanaRead", 4], ["kanaWrite", 3], ["kanaHear", 2], ["kanaWord", 2]],
  early: [["vocabMean", 4], ["vocabPick", 3], ["vocabHear", 2], ["kanjiMean", 2], ["particle", 1]],
  late: [["vocabMean", 3], ["vocabPick", 2], ["vocabHear", 1], ["kanjiMean", 2], ["kanjiRead", 2], ["particle", 2], ["order", 2]]};
function makeQ(lvl, stage) {
  const P = pools(lvl, stage);
  const mix = lvl === "kana" ? MIX.kana : (stage == null || stage >= 2 ? MIX.late : MIX.early);
  const bag = mix.flatMap(([k, w]) => Array(w).fill(k));
  for (let i = 0; i < 6; i++) { try { const q = GEN[pick(bag)](P); if (q) return q; } catch (e) {} }
  return GEN[lvl === "kana" ? "kanaRead" : "vocabMean"](P);
}

/* ---------- sound + feedback ---------- */
let AC = null;
function beep(kind) {
  if (!G.sound) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const notes = {ok: [660, 880], bad: [220, 160], win: [523, 659, 784, 1047], hit: [330], lose: [392, 330, 262]}[kind] || [440];
    notes.forEach((f, i) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = kind === "bad" ? "sawtooth" : "triangle"; o.frequency.value = f;
      const t = AC.currentTime + i * 0.09; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g).connect(AC.destination); o.start(t); o.stop(t + 0.2); });
  } catch (e) {}
  if (kind === "bad" && navigator.vibrate) navigator.vibrate(60);
}
function toast(msg) { const t = document.createElement("div"); t.className = "g-toast"; t.innerHTML = msg; document.body.append(t); setTimeout(() => t.remove(), 2600); }
function confetti(el) { const box = document.createElement("div"); box.className = "g-conf"; box.innerHTML = Array.from({length: 24}, (_, i) => `<i style="left:${rnd(100)}%;animation-delay:${(i % 8) * 60}ms">${pick(["🎉", "✨", "🌸", "⭐", "🎊"])}</i>`).join(""); el.append(box); setTimeout(() => box.remove(), 2200); }

/* ---------- rewards, quests, badges ---------- */
function newQuests() { return {day: today(), list: [
  {id: "win", text: "Win 3 battles", goal: 3, n: 0, coins: 30},
  {id: "ok", text: "Answer 40 questions right", goal: 40, n: 0, coins: 30},
  {id: "arc", text: "Play 2 arcade games", goal: 2, n: 0, coins: 20}]}; }
function quests() { if (!G.quests || G.quests.day !== today()) { G.quests = newQuests(); save(); } return G.quests.list; }
function questTick(id, by = 1) {
  quests().forEach(q => { if (q.id !== id || q.done) return; q.n = Math.min(q.goal, q.n + by);
    if (q.n >= q.goal) { q.done = true; G.coins += q.coins; toast(`📜 Quest done: ${esc(q.text)} · +${q.coins} 🪙`); } });
  save();
}
const BADGES = [
  ["first", "🥋", "First victory", () => G.wins >= 1], ["combo10", "🔥", "10 in a row", () => G.bestCombo >= 10],
  ["kana", "🏯", "Kana Village cleared", () => !!G.bosses.kana], ["n5", "🎋", "N5 cleared", () => !!G.bosses[5]],
  ["n4", "🏮", "N4 cleared", () => !!G.bosses[4]], ["n3", "🏰", "N3 cleared", () => !!G.bosses[3]],
  ["n2", "⛩️", "N2 cleared", () => !!G.bosses[2]], ["n1", "🐉", "Dragon slayer (N1)", () => !!G.bosses[1]],
  ["right500", "🎯", "500 right answers", () => G.correct >= 500], ["rain50", "🌧️", "Kana Rain: 50 points", () => (G.best.rain || 0) >= 50],
  ["black", "⚫", "Black belt", () => level() >= 30], ["rich", "💰", "Hold 1000 coins", () => G.coins >= 1000]];
function checkBadges() { BADGES.forEach(([id, ic, name, ok]) => { if (!G.badges.includes(id) && ok()) { G.badges.push(id); toast(`${ic} Badge earned: <b>${esc(name)}</b>`); } }); save(); }
function reward(xp, coins) {
  const before = level(); G.xp += xp; G.coins += coins; save();
  const after = level(); if (after > before) { beep("win"); toast(`⬆️ Level ${after}! ${belt(after)[1] !== belt(before)[1] ? "New belt: <b>" + belt(after)[1] + "</b>" : ""}`); }
  checkBadges();
}
function missed(q) { if (q && q.id) { try { N().addCards([q.id]); } catch (e) {} } }

/* ---------- screens ---------- */
let screen = "hub", run = null, timers = [], raf = 0, away = false;
const clearTimers = () => { timers.forEach(t => { clearInterval(t); clearTimeout(t); }); timers = []; cancelAnimationFrame(raf); raf = 0; };
const body = () => $("#gm-body");
function head() {
  const l = level(), b = belt(l), need = xpFor(l + 1) - xpFor(l), have = G.xp - xpFor(l);
  return `<div class="g-head"><div class="g-av" style="--belt:${b[2]}">${esc(G.avatar)}</div>
  <div class="g-who"><b>Level ${l} · ${b[1]}</b><div class="g-xp"><div style="width:${Math.round(have / need * 100)}%"></div></div><span class="small muted">${have} / ${need} XP</span></div>
  <div class="g-coins">🪙 ${G.coins}</div></div>`;
}
function hub() {
  clearTimers(); screen = "hub"; run = null;
  const qs = quests();
  const map = REGIONS.map((R, r) => {
    const open = regionOpen(r);
    const nodes = Array.from({length: STAGE_N}, (_, i) => { const st = G.stars[R.key + ":" + i] || 0, ok = stageOpen(r, i);
      return `<button class="g-node ${ok ? "" : "lock"} ${st ? "done" : ""}" data-play="${r}:${i}" ${ok ? "" : "disabled"} aria-label="Stage ${i + 1}${ok ? "" : " (locked)"}"><b>${i + 1}</b><span>${st ? "★".repeat(st) + "☆".repeat(3 - st) : ok ? "Play" : "🔒"}</span></button>`; }).join("");
    const bossDone = !!G.bosses[R.key];
    return `<div class="g-region ${open ? "" : "locked"}"><div class="g-rh"><span class="g-ri">${R.icon}</span><div><b>${esc(R.name)}</b><span class="small muted">${esc(R.sub)}</span></div>
      ${bossDone ? `<span class="g-clear">Cleared</span>` : ""}</div>
      <div class="g-nodes">${nodes}<button class="g-node boss ${bossDone ? "done" : ""}" data-play="${r}:boss"><b>${R.boss[1]}</b><span>${bossDone ? "Beaten" : open ? "Boss" : "Gate trial"}</span></button></div></div>`;
  }).join("");
  body().innerHTML = `${head()}
  <div class="g-grid">
    <div><h3>World map</h3><p class="small muted">Clear a stage to open the next. Beat a region's boss to open the next region. Already know it? Take a locked region's <b>gate trial</b> to skip ahead.</p>${map}</div>
    <aside>
      <h3>Arcade</h3>
      <div class="g-arc">
        <button data-arc="rain"><span>🌧️</span><b>Kana Rain</b><i>Type the romaji before the kana land · best ${G.best.rain || 0}</i></button>
        <button data-arc="match"><span>🀄</span><b>Memory Match</b><i>Flip and pair words with meanings · best ${G.best.match || 0}</i></button>
        <button data-arc="speed"><span>⚡</span><b>Speed Round</b><i>60 seconds, as many as you can · best ${G.best.speed || 0}</i></button>
        <button data-arc="build"><span>🧩</span><b>Sentence Builder</b><i>Put Japanese word order together · best ${G.best.build || 0}</i></button>
      </div>
      <label class="small muted g-lvl">Arcade level <select id="g-alvl">${REGIONS.map((R, r) => `<option value="${R.key}" ${String(R.key) === String(G.alvl ?? "kana") ? "selected" : ""}>${R.icon} ${esc(R.sub)}</option>`).join("")}</select></label>
      <h3>Daily quests</h3>
      <ul class="g-q">${qs.map(q => `<li class="${q.done ? "done" : ""}"><span>${q.done ? "✅" : "📜"} ${esc(q.text)}</span><span class="g-qbar"><i style="width:${q.n / q.goal * 100}%"></i></span><span class="small">${q.n}/${q.goal} · ${q.coins}🪙</span></li>`).join("")}</ul>
      <h3>Shop</h3>
      <div class="g-shop">${shopHTML()}</div>
      <h3>Badges <span class="small muted">${G.badges.length}/${BADGES.length}</span></h3>
      <div class="g-badges">${BADGES.map(([id, ic, name]) => `<span class="${G.badges.includes(id) ? "on" : ""}" title="${esc(name)}">${ic}<i>${esc(name)}</i></span>`).join("")}</div>
      <p class="small muted">Questions you miss go into your <a href="#review">review deck</a>, so the game and your flashcards work together. <button class="sm" id="g-snd">${G.sound ? "🔊 Sound on" : "🔇 Sound off"}</button></p>
    </aside>
  </div>`;
}
const AVATARS = [["🥷", 0], ["🧒", 40], ["👧", 40], ["🐱", 80], ["🐼", 80], ["🦊", 120], ["🐸", 120], ["🤖", 200], ["🧙", 250], ["👘", 300], ["🐯", 400], ["🐉", 800]];
const ITEMS = {onigiri: ["🍙", "Onigiri", "Heal 1 heart in battle", 30], hint: ["🔍", "Hint scroll", "Removes two wrong answers", 20], freeze: ["⏳", "Hourglass", "Stops a boss timer for one question", 25]};
function shopHTML() {
  return `<div class="g-items">${Object.entries(ITEMS).map(([k, [ic, nm, d, p]]) => `<button data-buy="${k}" title="${esc(d)}"><span>${ic}</span><b>${esc(nm)}</b><i>${esc(d)}</i><em>${p}🪙 · have ${G.items[k] || 0}</em></button>`).join("")}
  ${G.omamori ? "" : `<button data-buy="omamori" title="Start every battle with 4 hearts"><span>🧧</span><b>Omamori charm</b><i>Start every battle with 4 hearts</i><em>300🪙</em></button>`}</div>
  <div class="g-avs">${AVATARS.map(([a, p]) => `<button data-av="${a}" class="${G.avatar === a ? "on" : ""}" title="${G.owned.includes(a) ? "Wear" : p + " coins"}">${a}${G.owned.includes(a) ? "" : `<i>${p}</i>`}</button>`).join("")}</div>`;
}
function buy(k) {
  const price = k === "omamori" ? 300 : ITEMS[k][3];
  if (G.coins < price) { toast("Not enough coins yet. Win battles and quests to earn more."); beep("bad"); return; }
  G.coins -= price; if (k === "omamori") G.omamori = true; else G.items[k] = (G.items[k] || 0) + 1;
  save(); beep("ok"); hub();
}
function wear(a) {
  const p = (AVATARS.find(x => x[0] === a) || [a, 0])[1];
  if (!G.owned.includes(a)) { if (G.coins < p) { toast(`That costs ${p} 🪙.`); beep("bad"); return; } G.coins -= p; G.owned.push(a); }
  G.avatar = a; save(); beep("ok"); hub();
}

/* ---------- battle ---------- */
function startBattle(r, stage) {
  clearTimers();
  const R = REGIONS[r], boss = stage === "boss";
  run = {r, stage: boss ? null : +stage, boss, lvl: R.key, hp: boss ? 240 : 140, max: boss ? 240 : 140,
    hearts: G.omamori ? 4 : 3, maxH: G.omamori ? 4 : 3, combo: 0, right: 0, wrong: 0, n: 0,
    foe: boss ? R.boss : [["Wild", "Angry", "Sneaky", "Hungry", "Stubborn"][+stage] + " " + pick(["yokai", "spirit", "imp", "beast"]), R.foes[+stage]]};
  screen = "battle"; nextQ();
}
function battleHTML() {
  const b = run;
  return `<div class="g-bt">
  <div class="g-arena">
    <div class="g-me"><div class="g-av" style="--belt:${belt(level())[2]}">${esc(G.avatar)}</div><div class="g-hearts">${"❤️".repeat(b.hearts)}${"🖤".repeat(Math.max(0, b.maxH - b.hearts))}</div></div>
    <div class="g-vs">${b.combo >= 2 ? `<span class="g-combo">🔥 ${b.combo} combo</span>` : "VS"}</div>
    <div class="g-foe"><div class="g-foe-e" id="g-foe">${esc(b.foe[1])}</div><b>${esc(b.foe[0])}</b><div class="g-hp"><div style="width:${Math.max(0, b.hp / b.max * 100)}%"></div></div></div>
  </div>
  <div class="g-card" id="g-card"></div>
  <div class="g-tools"><button class="sm" data-g="quit">✕ Run away</button><span class="sp"></span>
    <button class="sm" data-g="onigiri" ${G.items.onigiri && b.hearts < b.maxH ? "" : "disabled"}>🍙 ${G.items.onigiri || 0}</button>
    <button class="sm" data-g="hint" ${G.items.hint ? "" : "disabled"}>🔍 ${G.items.hint || 0}</button>
    ${b.boss ? `<button class="sm" data-g="freeze" ${G.items.freeze ? "" : "disabled"}>⏳ ${G.items.freeze || 0}</button>` : ""}</div></div>`;
}
function nextQ() {
  clearTimers();
  run.q = makeQ(run.lvl, run.stage); run.t0 = Date.now(); run.answered = false; run.picked = [];
  body().innerHTML = battleHTML();
  renderQ($("#g-card"), run.q, answer);
  if (run.boss) { run.left = 15; const tick = () => { if (run.answered || run.frozen) return; run.left--; const el = $("#g-timer"); if (el) el.style.width = (run.left / 15 * 100) + "%"; if (run.left <= 0) answer(false); };
    $("#g-card").insertAdjacentHTML("afterbegin", `<div class="g-timer"><div id="g-timer" style="width:100%"></div></div>`); timers.push(setInterval(tick, 1000)); }
  run.frozen = false;
}
function renderQ(box, q, done) {
  if (q.t === "choice") {
    box.innerHTML = `${q.q}<div class="g-opts ${q.jp ? "jp" : ""}">${q.opts.map((o, i) => `<button data-o="${i}">${esc(o)}</button>`).join("")}</div><div class="g-info" hidden></div>`;
    box.querySelectorAll("[data-o]").forEach(b => b.onclick = () => {
      if (box._done) return; box._done = true; const i = +b.dataset.o, ok = i === q.ans;
      b.classList.add(ok ? "ok" : "bad"); box.querySelector(`[data-o="${q.ans}"]`).classList.add("ok");
      done(ok);
    });
  } else {
    box.innerHTML = `${q.q}<div class="g-ans jp" id="g-ans"></div><div class="g-tiles jp">${q.tiles.map((t, i) => `<button data-ti="${i}">${esc(t)}</button>`).join("")}</div>
      <div class="row"><button class="sm" data-undo>↶ Undo</button><span class="sp"></span><button class="pri" data-check disabled>Check</button></div><div class="g-info" hidden></div>`;
    const picked = [];
    const draw = () => { box.querySelector("#g-ans").innerHTML = picked.map(i => `<span>${esc(q.tiles[i])}</span>`).join("") || `<i class="muted">Tap the words in Japanese order</i>`;
      box.querySelectorAll("[data-ti]").forEach(b => b.disabled = picked.includes(+b.dataset.ti)); box.querySelector("[data-check]").disabled = picked.length !== q.tiles.length; };
    box.querySelectorAll("[data-ti]").forEach(b => b.onclick = () => { if (box._done) return; picked.push(+b.dataset.ti); draw(); });
    box.querySelector("[data-undo]").onclick = () => { if (!box._done) { picked.pop(); draw(); } };
    box.querySelector("[data-check]").onclick = () => { if (box._done) return; box._done = true; const ok = picked.map(i => q.tiles[i]).join("") === q.ans.join("");
      box.querySelector("#g-ans").classList.add(ok ? "ok" : "bad"); done(ok); };
    draw();
  }
  if (q.auto && q.say) setTimeout(() => N().say(q.say), 250);
}
function showInfo(box, q, ok, cont) {
  const inf = box.querySelector(".g-info"); inf.hidden = false;
  inf.innerHTML = `<div class="${ok ? "g-good" : "g-badm"}">${ok ? pick(["正解! Correct!", "すごい! Great!", "いいね! Nice!", "その通り! Exactly!"]) : "Not quite. Added to your reviews."}</div><div>${q.info}</div>
    <div class="row">${q.say ? `<button class="sm" data-say="${esc(q.say)}">▶ Hear it</button>` : ""}<span class="sp"></span><button class="pri" data-next>Continue ›</button></div>`;
  const go = () => { if (box._went) return; box._went = true; cont(); };
  inf.querySelector("[data-next]").onclick = go;
  inf.querySelector("[data-next]").focus({preventScroll: true});
  if (ok) timers.push(setTimeout(go, 1500));
}
function answer(ok) {
  if (!run || run.answered) return; run.answered = true;
  const b = run, q = b.q, card = $("#g-card"), quick = Date.now() - b.t0 < 5000;
  if (!card._done) { card._done = true; card.querySelectorAll("[data-o]").forEach(x => { if (+x.dataset.o === q.ans) x.classList.add("ok"); }); }
  if (ok) {
    b.combo++; b.right++; G.correct++; G.bestCombo = Math.max(G.bestCombo, b.combo);
    const dmg = 15 + (quick ? 5 : 0) + (b.combo >= 3 ? 5 : 0) + (b.combo >= 6 ? 5 : 0);
    b.hp -= dmg; beep("ok"); questTick("ok");
    const f = $("#g-foe"); if (f) { f.classList.remove("hit"); void f.offsetWidth; f.classList.add("hit"); f.insertAdjacentHTML("beforeend", `<span class="g-dmg">-${dmg}${quick ? " ⚡" : ""}</span>`); }
    const hp = document.querySelector(".g-hp div"); if (hp) hp.style.width = Math.max(0, b.hp / b.max * 100) + "%";
  } else {
    b.combo = 0; b.wrong++; b.hearts--; beep("bad"); missed(q);
    const a = $("#v-game .g-arena"); if (a) { a.classList.remove("shake"); void a.offsetWidth; a.classList.add("shake"); }
    const h = document.querySelector(".g-hearts"); if (h) h.innerHTML = "❤️".repeat(Math.max(0, b.hearts)) + "🖤".repeat(Math.max(0, b.maxH - b.hearts));
  }
  save();
  showInfo(card, q, ok, () => { if (b.hp <= 0) endBattle(true); else if (b.hearts <= 0) endBattle(false); else nextQ(); });
}
function endBattle(won) {
  clearTimers(); const b = run, R = REGIONS[b.r];
  const lost = b.maxH - b.hearts, stars = won ? (lost === 0 ? 3 : lost === 1 ? 2 : 1) : 0;
  let xp = b.right * 10 + (won ? (b.boss ? 150 : 50) : 0), coins = won ? (b.boss ? 60 : 5 * stars) : 2;
  let first = false;
  if (won) {
    G.wins++; questTick("win");
    if (b.boss) { first = !G.bosses[R.key]; G.bosses[R.key] = true; }
    else { const k = R.key + ":" + b.stage; first = !G.stars[k]; G.stars[k] = Math.max(G.stars[k] || 0, stars); }
    if (first) { coins += 20; }
  }
  reward(xp, coins); beep(won ? "win" : "lose");
  screen = "result";
  body().innerHTML = `${head()}<div class="g-res ${won ? "win" : "lose"}">
    <div class="g-res-e">${won ? esc(b.foe[1]) + "💥" : "😵"}</div>
    <h2>${won ? (b.boss ? `You beat the ${esc(b.foe[0])}!` : "Victory!") : "You were knocked out"}</h2>
    ${won && !b.boss ? `<div class="g-stars">${"★".repeat(stars)}${"☆".repeat(3 - stars)}</div>` : ""}
    ${won && b.boss && first && b.r + 1 < REGIONS.length ? `<p><b>${REGIONS[b.r + 1].icon} ${esc(REGIONS[b.r + 1].name)}</b> is now open.</p>` : ""}
    <p>${b.right} right · ${b.wrong} wrong · +${xp} XP · +${coins} 🪙${first ? " (first clear bonus)" : ""}</p>
    ${b.wrong ? `<p class="small muted">The ${b.wrong} you missed ${b.wrong === 1 ? "is" : "are"} in your review deck now.</p>` : ""}
    <div class="row" style="justify-content:center"><button data-g="again">${won ? "Play again" : "Try again"}</button><button class="pri" data-g="map">World map</button>${b.wrong ? `<button data-g="review">Review misses</button>` : ""}</div></div>`;
  if (won) confetti(body());
}

/* ---------- arcade ---------- */
const alvl = () => { const v = G.alvl ?? "kana"; return v === "kana" ? "kana" : +v; };
function arcadeEnd(id, score, extra) {
  clearTimers();
  const best = G.best[id] || 0, rec = score > best; if (rec) G.best[id] = score;
  const coins = Math.floor(score / 2) + (rec ? 10 : 0), xp = score * 3;
  questTick("arc"); reward(xp, coins); beep(score ? "win" : "lose");
  screen = "result";
  body().innerHTML = `${head()}<div class="g-res win"><div class="g-res-e">${{rain: "🌧️", match: "🀄", speed: "⚡", build: "🧩"}[id]}</div>
  <h2>${score} points${rec ? " · new best!" : ""}</h2>${extra ? `<p>${extra}</p>` : ""}<p>+${xp} XP · +${coins} 🪙</p>
  <div class="row" style="justify-content:center"><button data-arc="${id}">Play again</button><button class="pri" data-g="map">Back to the map</button></div></div>`;
  if (rec && score) confetti(body());
}
const ALT = {shi: ["si"], chi: ["ti"], tsu: ["tu"], fu: ["hu"], ji: ["zi", "di"], zu: ["du"], o: ["wo"], sha: ["sya"], shu: ["syu"], sho: ["syo"], cha: ["tya", "cya"], chu: ["tyu", "cyu"], cho: ["tyo", "cyo"], ja: ["zya", "jya"], ju: ["zyu", "jyu"], jo: ["zyo", "jyo"], n: ["nn"]};
const accepts = (r, typed) => typed === r || (ALT[r] || []).includes(typed);
function rain() {
  clearTimers(); screen = "arcade";
  const lv = alvl(), pool = lv === "kana" ? ALL_KANA : pools(lv).vocab.filter(v => v.kana.length <= 4).map(v => ({c: v.kana, r: K.kanaToRomaji(v.kana), pic: null, id: vid(v), en: v.en}));
  const st = {score: 0, lives: 3, drops: [], speed: 26, gap: 1900, last: 0, t: performance.now()};
  body().innerHTML = `<div class="g-arcade"><div class="row"><b>🌧️ Kana Rain</b><span class="sp"></span><span id="r-score">0</span> pts · <span id="r-lives">❤️❤️❤️</span><button class="sm" data-g="map">✕</button></div>
  <div class="g-rain" id="r-field"></div><input id="r-in" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="type romaji, e.g. ka" aria-label="Type the romaji">
  <p class="small muted">${lv === "kana" ? "Type each falling kana's romaji. It pops when it matches." : "Type the romaji of each falling word."} Three misses and it's over.</p></div>`;
  const field = $("#r-field"), inp = $("#r-in"); inp.focus();
  const H = () => field.clientHeight - 40;
  const spawn = () => { const it = pick(pool); const el = document.createElement("div"); el.className = "g-drop jp"; el.textContent = it.c; el.style.left = (4 + rnd(70)) + "%"; field.append(el); st.drops.push({it, el, y: -40}); };
  const pop = d => { d.el.classList.add("pop"); d.el.insertAdjacentHTML("beforeend", `<small>${esc(d.it.r)}</small>`); setTimeout(() => d.el.remove(), 400); st.drops = st.drops.filter(x => x !== d); };
  inp.oninput = () => {
    const v = inp.value.trim().toLowerCase().replace(/[^a-z']/g, ""); if (!v) return;
    const hit = st.drops.filter(d => accepts(d.it.r.replace(/'/g, ""), v.replace(/'/g, ""))).sort((a, b) => b.y - a.y)[0];
    if (hit) { pop(hit); st.score++; beep("ok"); inp.value = ""; $("#r-score").textContent = st.score; st.speed += 1.2; st.gap = Math.max(650, st.gap - 35); }
  };
  inp.onkeydown = e => { if (e.key === "Enter") inp.value = ""; };
  const loop = now => {
    const dt = Math.min(0.05, (now - st.t) / 1000); st.t = now;
    if (now - st.last > st.gap) { st.last = now; spawn(); }
    for (const d of st.drops.slice()) { d.y += st.speed * dt * 2.2; d.el.style.transform = `translateY(${d.y}px)`;
      if (d.y > H()) { d.el.classList.add("miss"); d.el.insertAdjacentHTML("beforeend", `<small>${esc(d.it.r)}</small>`); setTimeout(() => d.el.remove(), 700); st.drops = st.drops.filter(x => x !== d);
        st.lives--; beep("bad"); missed(d.it); $("#r-lives").textContent = "❤️".repeat(Math.max(0, st.lives)) + "🖤".repeat(3 - Math.max(0, st.lives));
        if (st.lives <= 0) { arcadeEnd("rain", st.score); return; } } }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
}
function match() {
  clearTimers(); screen = "arcade";
  const lv = alvl(); let pairs;
  if (lv === "kana") pairs = shuffle(ALL_KANA).slice(0, 6).map(k => [k.c, k.r, k.c, k.id]);
  else pairs = shuffle(pools(lv).vocab).filter((v, i, a) => a.findIndex(x => x.en === v.en) === i).slice(0, 6).map(v => [v.jp, (v.pic ? v.pic + " " : "") + v.en, v.kana, vid(v)]);
  const cards = shuffle(pairs.flatMap((p, i) => [{i, s: p[0], jp: 1}, {i, s: p[1]}]));
  let open = [], got = 0, moves = 0, t0 = Date.now(), lock = false;
  body().innerHTML = `<div class="g-arcade"><div class="row"><b>🀄 Memory Match</b><span class="sp"></span><span id="m-mv">0 moves</span> · <span id="m-t">0s</span><button class="sm" data-g="map">✕</button></div>
  <div class="g-match">${cards.map((c, k) => `<button data-k="${k}" class="${c.jp ? "jp" : ""}"><span>${esc(c.s)}</span></button>`).join("")}</div><p class="small muted">Find each Japanese word's meaning.</p></div>`;
  timers.push(setInterval(() => { const e = $("#m-t"); if (e) e.textContent = Math.round((Date.now() - t0) / 1000) + "s"; }, 1000));
  body().querySelectorAll("[data-k]").forEach(b => b.onclick = () => {
    if (lock || b.classList.contains("up") || b.classList.contains("got")) return;
    b.classList.add("up"); open.push(b);
    const c = cards[+b.dataset.k]; if (c.jp) N().say(pairs[c.i][2]);
    if (open.length < 2) return;
    moves++; $("#m-mv").textContent = moves + " moves";
    const [x, y] = open.map(o => cards[+o.dataset.k]);
    if (x.i === y.i && x !== y) { open.forEach(o => o.classList.add("got")); open = []; got++; beep("ok");
      if (got === pairs.length) { const secs = Math.round((Date.now() - t0) / 1000); timers.push(setTimeout(() => arcadeEnd("match", Math.max(5, 120 - moves * 4 - secs), `${moves} moves in ${secs}s`), 600)); } }
    else { lock = true; beep("bad"); timers.push(setTimeout(() => { open.forEach(o => o.classList.remove("up")); open = []; lock = false; }, 900)); }
  });
}
function speed() {
  clearTimers(); screen = "arcade";
  const lv = alvl(); let score = 0, combo = 0, left = 60;
  body().innerHTML = `<div class="g-arcade"><div class="row"><b>⚡ Speed Round</b><span class="sp"></span><span id="s-sc">0</span> pts · <span id="s-t">60s</span><button class="sm" data-g="map">✕</button></div>
  <div class="g-timer"><div id="s-bar" style="width:100%"></div></div><div class="g-card" id="s-card"></div></div>`;
  const next = () => {
    let q; for (let i = 0; i < 8; i++) { q = makeQ(lv, null); if (q.t === "choice") break; }
    if (q.t !== "choice") q = GEN[lv === "kana" ? "kanaRead" : "vocabMean"](pools(lv));
    q.auto = 0;
    renderQ($("#s-card"), q, ok => {
      if (ok) { combo++; score += 1 + (combo >= 5 ? 1 : 0); beep("ok"); G.correct++; questTick("ok"); }
      else { combo = 0; beep("bad"); missed(q); }
      $("#s-sc").textContent = score; timers.push(setTimeout(next, ok ? 250 : 900));
    });
  };
  timers.push(setInterval(() => { left--; const t = $("#s-t"), b = $("#s-bar"); if (t) t.textContent = left + "s"; if (b) b.style.width = (left / 60 * 100) + "%"; if (left <= 0) arcadeEnd("speed", score); }, 1000));
  next();
}
function build() {
  clearTimers(); screen = "arcade";
  const lv = alvl() === "kana" ? 5 : alvl(); let i = 0, score = 0; const P = pools(lv);
  const next = () => {
    if (i >= 5) { arcadeEnd("build", score, `${score / 10} of 5 sentences right`); return; }
    i++; const q = GEN.order(P);
    body().innerHTML = `<div class="g-arcade"><div class="row"><b>🧩 Sentence Builder</b><span class="sp"></span>Sentence ${i}/5 · ${score} pts<button class="sm" data-g="map">✕</button></div><div class="g-card" id="b-card"></div></div>`;
    const box = $("#b-card");
    renderQ(box, q, ok => { if (ok) { score += 10; beep("ok"); G.correct++; questTick("ok"); } else { beep("bad"); missed(q); } showInfo(box, q, ok, next); });
  };
  next();
}
const ARC = {rain, match, speed, build};

/* ---------- events ---------- */
document.addEventListener("click", e => {
  if (!e.target.closest("#v-game")) return;
  const t = e.target.closest("[data-play],[data-arc],[data-g],[data-buy],[data-av],#g-snd"); if (!t) return;
  if (t.dataset.play) { const [r, s] = t.dataset.play.split(":"); startBattle(+r, s); }
  else if (t.dataset.arc) ARC[t.dataset.arc]();
  else if (t.dataset.buy) buy(t.dataset.buy);
  else if (t.dataset.av) wear(t.dataset.av);
  else if (t.id === "g-snd") { G.sound = !G.sound; save(); hub(); }
  else {
    const g = t.dataset.g;
    if (g === "map") hub();
    else if (g === "review") location.hash = "#review";
    else if (g === "quit") { if (confirm("Run away? This battle won't count.")) hub(); }
    else if (g === "again") startBattle(run.r, run.boss ? "boss" : run.stage);
    else if (run && screen === "battle" && !run.answered) {
      if (g === "onigiri" && G.items.onigiri && run.hearts < run.maxH) { G.items.onigiri--; run.hearts++; save(); beep("ok"); t.disabled = !G.items.onigiri || run.hearts >= run.maxH; t.textContent = "🍙 " + G.items.onigiri;
        document.querySelector(".g-hearts").innerHTML = "❤️".repeat(run.hearts) + "🖤".repeat(run.maxH - run.hearts); }
      else if (g === "hint" && G.items.hint && run.q.t === "choice") { G.items.hint--; save(); t.textContent = "🔍 " + G.items.hint; t.disabled = !G.items.hint;
        let n = 0; document.querySelectorAll("#g-card [data-o]").forEach(b => { if (+b.dataset.o !== run.q.ans && n < 2 && !b.disabled) { b.disabled = true; b.classList.add("gone"); n++; } }); }
      else if (g === "freeze" && G.items.freeze && run.boss) { G.items.freeze--; run.frozen = true; save(); t.textContent = "⏳ " + G.items.freeze; t.disabled = true; const el = $("#g-timer"); if (el) el.classList.add("frozen"); }
    }
  }
});
document.addEventListener("change", e => { if (e.target.id === "g-alvl") { G.alvl = e.target.value; save(); } });
document.addEventListener("keydown", e => {
  if (location.hash !== "#game" || screen !== "battle" && screen !== "arcade" || e.target.matches("input,textarea,select")) return;
  const card = $("#g-card") || $("#s-card") || $("#b-card"); if (!card) return;
  if (/^[1-4]$/.test(e.key)) { const b = card.querySelector(`[data-o="${+e.key - 1}"]`); if (b && !b.disabled) b.click(); }
  else if (e.key === "Enter" || e.key === " ") { const n = card.querySelector("[data-next]"); if (n) { e.preventDefault(); n.click(); } }
});

function show() {
  if (!N() || !N().D.vocab.length) { body().innerHTML = `<div class="loading">Loading the dojo…</div>`; return; }
  const back = away; away = false;
  if (screen === "battle" && run && back && !run.answered) nextQ();          // timers were stopped while away
  else if (screen === "hub" || !body().innerHTML.trim() || body().querySelector(".loading")) hub();
}
function hide() {
  if (location.hash === "#game") return;
  away = true;
  if (screen === "arcade") { clearTimers(); screen = "hub"; } else if (screen === "battle") clearTimers();
}
window.GAME = {reward: (xp, coins) => { reward(xp, coins); questTick("arc"); }, beep, confetti, show, hide, state: () => ({screen, run, G})};
if (location.hash === "#game") addEventListener("load", show);
})();
