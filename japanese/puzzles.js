/* Puzzles: six ways to find the letters and words of each alphabet (hiragana, katakana, romaji, kanji). */
(() => {
  const K = window.KANA, N = window.NIHONGO, O = window.OVERLAY, esc = N.esc, $ = s => document.querySelector(s);
  const HIRA = K.table(false), KATA = K.table(true);
  const LSK = "nihongo.puzzles";
  let P = {script: "hiragana", won: {}};
  try { P = Object.assign(P, JSON.parse(localStorage.getItem(LSK) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(LSK, JSON.stringify(P)); } catch (e) {} };
  const rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)];
  const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const uniq = a => [...new Set(a)];
  const SCRIPTS = [["hiragana", "あ Hiragana"], ["katakana", "ア Katakana"], ["romaji", "Aa Romaji"], ["kanji", "字 Kanji"]];
  const GAMES = {
    find: ["🔎", "Word search", "Drag across the letters to find the hidden words"],
    gaps: ["🕳️", "Missing letters", "Put the lost letters back where they belong"],
    spell: ["🔤", "Spell the picture", "See a picture, build its word letter by letter"],
    jig: ["🧩", "Letter jigsaw", "Swap the pieces until the letter appears"],
    hide: ["🫥", "Hidden in the picture", "Which letter is hiding in the drawing?"],
    hunt: ["👀", "Letter hunt", "Tap every copy, and don't fall for the look-alikes"]};
  let game = null, round = 0, slips = 0, tmr = 0;
  const jp = () => P.script === "romaji" ? "" : "jp";
  const beep = k => window.GAME?.beep(k);
  const kanaOf = ch => N.kanaId(ch);

  /* ---------- material ---------- */
  const short = en => en.split(/[;,(]/)[0].trim();
  const words = () => N.D.vocab.filter(v => v.pic && v.lvl >= 4 && !/expression/.test(v.pos || ""));
  const kjKnown = () => new Set(N.D.kanji.filter(k => k.lvl >= 4).map(k => k.k));
  let cache = {};
  // [{s: what you spell, kana, pic, en, id}]
  function wordList(sc = P.script) {
    if (cache[sc]) return cache[sc];
    const all = words(); let L;
    if (sc === "hiragana") L = all.filter(v => /^[ぁ-ゖ]+$/.test(v.kana)).map(v => ({...mk(v), s: v.kana}));
    else if (sc === "katakana") L = N.D.vocab.filter(v => v.pic && /^[ァ-ヶー]+$/.test(v.jp)).map(v => ({...mk(v), s: v.jp}));
    else if (sc === "romaji") L = all.map(v => ({...mk(v), s: K.kanaToRomaji(v.kana)})).filter(w => /^[a-z]+$/.test(w.s));
    else { const k = kjKnown(); L = N.D.vocab.filter(v => v.pic && v.jp.length >= 2 && [...v.jp].every(c => k.has(c))).map(v => ({...mk(v), s: v.jp})); }
    const seen = new Set(); L = L.filter(w => !seen.has(w.s) && seen.add(w.s));
    return cache[sc] = L;
  }
  const mk = v => ({kana: v.kana, pic: v.pic, en: short(v.en), id: "v:" + v.jp + "|" + v.kana, v});
  const filler = () => P.script === "hiragana" ? HIRA.basic.map(o => o.c) : P.script === "katakana" ? KATA.basic.map(o => o.c)
    : P.script === "romaji" ? [..."aaiiuueeookstnhmyrwgdb"] : [...kjKnown()];
  // letters with a real drawing: [{c, ask: how it's named, id}]
  function letters() {
    if (P.script === "kanji") return N.D.kanji.filter(k => O.hasArt(k.k)).map(k => ({c: k.k, name: short(k.m), id: "kj:" + k.k}));
    const L = P.script === "hiragana" ? HIRA.basic : P.script === "katakana" ? KATA.basic : [...HIRA.basic, ...KATA.basic];
    return L.map(o => ({c: o.c, name: o.r, id: kanaOf(o.c)}));
  }

  /* ---------- frame ---------- */
  function menu() {
    clearTimeout(tmr); game = null;
    const total = Object.values(P.won).reduce((a, b) => a + b, 0);
    $("#pz-body").innerHTML = `<div class="seg" id="pz-sc">${SCRIPTS.map(([k, l]) => `<button data-s="${k}" class="${k === P.script ? "on" : ""}">${l}</button>`).join("")}</div>
      <div class="pz-list">${Object.entries(GAMES).map(([k, [ic, n, d]]) => { const w = P.won[P.script + ":" + k] || 0; return `<button data-g="${k}"><span aria-hidden="true">${ic}</span><b>${n}</b><i>${d}</i><em>${w ? `Solved ${w}` : ""}</em></button>`; }).join("")}</div>
      <p class="small muted">${total ? `${total} puzzles solved. ` : ""}Each solved puzzle earns XP and coins in <a href="#game">Dojo Quest</a>. Letters and words you slip on go into your <a href="#review">reviews</a>.</p>`;
    $("#pz-sc").onclick = e => { const b = e.target.closest("[data-s]"); if (b) { P.script = b.dataset.s; save(); menu(); } };
    $("#pz-body .pz-list").onclick = e => { const b = e.target.closest("[data-g]"); if (b) start(b.dataset.g); };
  }
  function start(g) { clearTimeout(tmr); game = g; round++; slips = 0; PLAY[g](); }
  function frame(html, note) {
    $("#pz-body").innerHTML = `<div class="pz"><div class="row"><button class="sm" id="pz-back">‹ Puzzles</button><b>${GAMES[game][0]} ${GAMES[game][1]}</b><span class="sp"></span><button class="sm" id="pz-new">New one</button></div>
      <p class="pz-q">${note}</p>${html}<div id="pz-end" aria-live="polite"></div></div>`;
    $("#pz-back").onclick = menu; $("#pz-new").onclick = () => start(game);
  }
  const slip = id => { slips++; beep("bad"); if (id) N.addCards([id]); };
  function solved(html) {
    const key = P.script + ":" + game; P.won[key] = (P.won[key] || 0) + 1; save();
    const xp = Math.max(6, 20 - slips * 3), coins = Math.max(2, 8 - slips);
    window.GAME?.reward(xp, coins); beep("win");
    $("#pz-end").innerHTML = `<div class="g-card"><div class="g-good">${slips ? "できた！ Solved!" : "かんぺき！ Perfect!"}</div>${html || ""}<p class="small muted">+${xp} XP · +${coins} 🪙${slips ? ` · ${slips} slip${slips > 1 ? "s" : ""}` : ""}</p><button class="pri" id="pz-next">Next puzzle</button></div>`;
    $("#pz-next").onclick = () => start(game); $("#pz-next").focus({preventScroll: true});
    $("#pz-end").scrollIntoView({block: "nearest", behavior: "smooth"});
  }
  const flash = b => { b.classList.add("bad"); setTimeout(() => b.classList.remove("bad"), 500); };
  const clue = w => `${esc(w.pic)} ${esc(w.en)}`;

  /* ---------- 1. word search ---------- */
  function find() {
    const n = P.script === "romaji" ? 9 : P.script === "kanji" ? 6 : 7, max = P.script === "romaji" ? 8 : 5, want = P.script === "kanji" ? 6 : 5;
    const dirs = [[1, 0], [0, 1], [1, 1]], pool = shuffle(wordList().filter(w => [...w.s].length >= (P.script === "romaji" ? 3 : 2) && [...w.s].length <= max));
    const g = Array(n * n).fill(""), put = [];
    for (const w of pool) {
      if (put.length >= want) break;
      if (put.some(p => p.w.s.includes(w.s) || w.s.includes(p.w.s) || p.w.en === w.en)) continue;
      const cs = [...w.s];
      for (let t = 0; t < 40; t++) {
        const [dx, dy] = pick(dirs), x = rnd(n - dx * (cs.length - 1)), y = rnd(n - dy * (cs.length - 1));
        const at = cs.map((_, i) => (y + dy * i) * n + x + dx * i);
        if (at.every((a, i) => !g[a] || g[a] === cs[i])) { at.forEach((a, i) => g[a] = cs[i]); put.push({w, at}); break; }
      }
    }
    const fill = filler(); g.forEach((c, i) => { if (!c) g[i] = pick(fill); });
    frame(`<div class="pz-g" id="pz-g" style="grid-template-columns:repeat(${n},minmax(0,1fr))">${g.map((c, i) => `<button class="${jp()}" data-i="${i}">${esc(c)}</button>`).join("")}</div>
      <div class="pz-clue">${put.map((p, i) => `<span data-w="${i}">${clue(p.w)}</span>`).join("")}</div>
      <div class="row"><button class="sm" id="pz-hint">💡 Hint</button><span class="small muted" id="pz-msg">Words run across, down or diagonally. Drag, or tap the first and last letter.</span></div>`,
      `Find the Japanese for these ${put.length} pictures.`);
    const G = $("#pz-g"), B = [...G.children]; let a = null, drag = false, sel = [];
    const line = (p, q) => { const x = p % n, y = p / n | 0, dx = q % n - x, dy = (q / n | 0) - y, L = Math.max(Math.abs(dx), Math.abs(dy));
      if (dx && dy && Math.abs(dx) !== Math.abs(dy)) return [p]; return Array.from({length: L + 1}, (_, i) => (y + Math.sign(dy) * i) * n + x + Math.sign(dx) * i); };
    const show = s => { sel = s; B.forEach((b, i) => b.classList.toggle("sel", s.includes(i))); };
    const test = () => {
      const k = sel.join(), r = [...sel].reverse().join(), hit = put.findIndex(p => !p.got && (p.at.join() === k || p.at.join() === r));
      if (hit >= 0) { const p = put[hit]; p.got = true; p.at.forEach(i => B[i].classList.add("hit")); N.say(p.w.kana); beep("ok");
        const c = $(`[data-w="${hit}"]`); c.classList.add("got"); c.innerHTML = `${esc(p.w.pic)} <b class="${jp()}">${esc(p.w.s)}</b> ${esc(p.w.en)}`;
        $("#pz-hint").disabled = put.every(q => q.got); if (put.every(q => q.got)) solved(); }
      else if (sel.length > 1) { sel.forEach(i => flash(B[i])); $("#pz-msg").textContent = "Not one of these words. Keep looking."; }
      a = null; show([]); };
    const cell = e => { const b = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-i]"); return b && G.contains(b) ? +b.dataset.i : null; };
    G.onpointerdown = e => { const i = cell(e); if (i == null) return; e.preventDefault(); G.setPointerCapture(e.pointerId); drag = true;
      if (a != null && a !== i) { show(line(a, i)); drag = false; test(); } else { a = i; show([i]); } };
    G.onpointermove = e => { if (!drag) return; const i = cell(e); if (i != null && a != null) show(line(a, i)); };
    G.onpointerup = () => { if (drag && sel.length > 1) test(); drag = false; };
    G.onpointercancel = () => { drag = false; a = null; show([]); };
    G.onkeydown = e => { const i = B.indexOf(document.activeElement), d = {ArrowRight: 1, ArrowLeft: -1, ArrowDown: n, ArrowUp: -n}[e.key];
      if (d) { e.preventDefault(); B[i + d]?.focus(); }
      else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (a != null && a !== i) { show(line(a, i)); test(); } else { a = i; show([i]); } } };
    $("#pz-hint").onclick = () => { const p = put.find(q => !q.got); if (!p) return; slip(p.w.id); $("#pz-msg").innerHTML = `${esc(p.w.en)} is <b class="${jp()}">${esc(p.w.s)}</b>, and starts at the lit letter.`; const b = B[p.at[0]]; b.classList.add("sel"); };
  }

  /* ---------- 2. missing letters ---------- */
  function fillSlots(slots, tray, done) {   // slots: [{c, id, say}] in page order; tray: letters offered
    const S = [...document.querySelectorAll("#pz-body .pz-slot")]; let cur = 0;
    const act = i => { cur = i; S.forEach((s, k) => s.classList.toggle("act", k === i)); };
    S.forEach((s, i) => s.onclick = () => { if (!s.classList.contains("ok")) act(i); });
    $("#pz-tray").onclick = e => { const b = e.target.closest("button"); if (!b || cur < 0) return;
      if (b.dataset.c === slots[cur].c) { S[cur].textContent = slots[cur].c; S[cur].classList.add("ok"); S[cur].classList.remove("act"); b.disabled = true; if (slots[cur].say) N.say(slots[cur].say); beep("ok");
        const nx = S.findIndex(s => !s.classList.contains("ok")); if (nx < 0) { cur = -1; done(); } else act(nx); }
      else { flash(b); slip(slots[cur].id); } };
    act(0);
  }
  const trayHTML = t => `<div class="pz-tray" id="pz-tray">${shuffle(t).map(c => `<button class="${jp()}" data-c="${esc(c)}">${esc(c)}</button>`).join("")}</div>`;
  function gaps() {
    if (P.script === "kanji") {
      const L = [], used = new Set();
      for (const w of shuffle(wordList())) { const cs = [...w.s], i = rnd(cs.length); if (cs.some(c => used.has(c))) continue; cs.forEach(c => used.add(c)); L.push({w, i, c: cs[i], id: w.id, say: w.kana}); if (L.length >= 5) break; }
      frame(L.map(q => `<div class="pz-kw"><span class="em" style="font-size:34px">${esc(q.w.pic)}</span>${[...q.w.s].map((c, k) => k === q.i ? `<button class="pz-slot jp" aria-label="Missing kanji"></button>` : `<span class="jp">${esc(c)}</span>`).join("")}<span class="sp"></span><span>${esc(q.w.en)} <span class="muted small jp">${esc(q.w.kana)}</span></span></div>`).join("") + trayHTML(L.map(q => q.c)),
        "One kanji fell out of each word. Tap it to put it back in the red space.");
      return fillSlots(L, null, () => solved());
    }
    const kata = P.script === "katakana" || (P.script === "romaji" && Math.random() < .5), b = (kata ? KATA : HIRA).basic;
    const r0 = rnd(5), rows = [0, 1, 2].map(i => b.slice((r0 + i) * 5, (r0 + i) * 5 + 5)).filter(r => r.length === 5), cells = rows.flat();
    const ro = P.script === "romaji", txt = o => ro ? o.r : o.c, out = new Set(shuffle(cells.map((_, i) => i)).slice(0, 6));
    const slots = cells.filter((_, i) => out.has(i)).map(o => ({c: txt(o), id: kanaOf(o.c), say: o.c}));
    frame(rows.map((r, y) => `<div class="pz-row">${r.map((o, x) => out.has(y * 5 + x) ? `<button class="pz-slot ${jp()}" aria-label="Missing letter"></button>` : `<span class="${jp()}">${esc(txt(o))}</span>`).join("")}</div>`).join("") + trayHTML(slots.map(s => s.c)),
      ro ? "Part of the romaji chart. Each row keeps its first sound and runs a, i, u, e, o. Fill the red space." : "Part of the alphabet chart: each row runs a, i, u, e, o. Which letter goes in the red space?");
    fillSlots(slots, null, () => solved());
  }

  /* ---------- 3. spell the picture ---------- */
  function spell() {
    const w = pick(wordList().filter(w => { const l = [...w.s].length; return l >= (P.script === "romaji" ? 3 : 2) && l <= (P.script === "romaji" ? 9 : 6); }));
    const cs = [...w.s], extra = shuffle(uniq(filler()).filter(c => !cs.includes(c))).slice(0, P.script === "romaji" ? 3 : 4);
    frame(`<div class="pz-pic" aria-hidden="true">${esc(w.pic)}</div><p style="text-align:center;font-size:20px;margin:6px 0"><b>${esc(w.en)}</b> <button class="sm say" data-say="${esc(w.kana)}">▶ Hear</button></p>
      <div class="pz-tray">${cs.map(() => `<button class="pz-slot ${jp()}" aria-label="Letter space"></button>`).join("")}</div>${trayHTML([...cs, ...extra])}`, "Spell this in Japanese. Some of the letters don't belong.");
    fillSlots(cs.map(c => ({c, id: w.id, say: P.script === "romaji" || P.script === "kanji" ? "" : c})), null, () => { N.say(w.kana); solved(`<p><b class="${jp()}" style="font-size:26px">${esc(w.s)}</b> = ${esc(w.en)}</p>${N.hookHTML(w.v)}`); });
  }

  /* ---------- 4. jigsaw ---------- */
  const choices = (right, all, key) => shuffle([right, ...shuffle(all.filter(x => x[key] !== right[key]).filter((x, i, a) => a.findIndex(y => y[key] === x[key]) === i)).slice(0, 3)]);
  function name4(L, all, html, key, onOk) {
    const el = $("#pz-ask"), op = choices(L, all, key);
    el.innerHTML = `${html}<div class="g-opts ${key === "c" ? "jp" : ""}">${op.map((o, i) => `<button data-o="${i}">${esc(o[key])}</button>`).join("")}</div>`;
    el.onclick = e => { const b = e.target.closest("[data-o]"); if (!b || b.disabled) return;
      if (op[+b.dataset.o] === L) { b.classList.add("ok"); el.querySelectorAll("button").forEach(x => x.disabled = true); beep("ok"); onOk(); }
      else { b.classList.add("bad"); b.disabled = true; slip(L.id); } };
  }
  async function jig() {
    const my = round; await O.ready(); if (my !== round || game !== "jig") return;
    const all = letters(), L = pick(all);
    // a frame around the edge, so blank corners and sides each fit in only one place
    const pic = O.draw(L.c).replace("</svg>", `<rect x="2.5" y="2.5" width="104" height="104" fill="none" stroke="#c8291c" stroke-width="5"/></svg>`);
    let ord = shuffle([...Array(9).keys()]); while (ord.every((x, i) => x === i)) ord = shuffle(ord);
    const piece = k => pic.replace('viewBox="0 0 109 109"', `viewBox="${(k % 3) * 109 / 3} ${(k / 3 | 0) * 109 / 3} ${109 / 3} ${109 / 3}"`).replace(/role="img" aria-label="[^"]*"/, 'aria-hidden="true"');
    frame(`<div class="pz-j" id="pz-j"></div><div id="pz-ask"></div>`, "Tap two pieces to swap them. What letter is it?");
    let s = -1; const J = $("#pz-j");
    const paint = () => J.innerHTML = ord.map((k, i) => `<button data-i="${i}" class="${i === s ? "sel" : ""}" aria-label="Piece ${i + 1}">${piece(k)}</button>`).join("");
    paint();
    J.onclick = e => { const b = e.target.closest("[data-i]"); if (!b || J.classList.contains("done")) return; const i = +b.dataset.i;
      if (s < 0) { s = i; paint(); } else { [ord[s], ord[i]] = [ord[i], ord[s]]; s = -1; paint(); }
      J.children[i].focus({preventScroll: true});
      if (ord.every((x, k) => x === k)) { J.classList.add("done"); beep("ok");
        name4(L, all, `<p class="pz-q" style="text-align:center">${P.script === "kanji" ? "What does it mean?" : "How do you read it?"}</p>`, "name", () => { N.say(L.c); solved(`<p>${esc(O.caption(L.c))}</p>`); }); } };
  }

  /* ---------- 5. hidden in the picture ---------- */
  async function hide() {
    const my = round; await O.ready(); if (my !== round || game !== "hide") return;
    const all = letters(), L = pick(all), ro = P.script === "romaji";
    frame(`<div class="pz-art hide" id="pz-art">${O.draw(L.c).replace(/aria-label="[^"]*"/, 'aria-label="A drawing with a hidden letter"')}</div><div id="pz-ask"></div>`, ro ? "A letter was rubbed out of this drawing. What sound does it make?" : "A letter was rubbed out of this drawing. Which one fits?");
    name4(L, all, "", ro ? "name" : "c", () => { $("#pz-art").classList.remove("hide"); N.say(L.c); solved(`<p><b class="jp">${esc(L.c)}</b> ${esc(L.name)}. ${esc(O.caption(L.c))}</p>`); });
  }

  /* ---------- 6. letter hunt ---------- */
  function hunt() {
    let right, others, q, id, say;
    if (P.script === "romaji") {
      const i = rnd(HIRA.basic.length), o = HIRA.basic[i]; right = [o.c, KATA.basic[i].c]; id = kanaOf(o.c); say = o.c;
      // を also reads "o", へ and ヘ look the same: neither is a fair decoy for the other
      others = shuffle([...HIRA.basic, ...KATA.basic].filter(x => x.r !== o.r).map(x => x.c)).slice(0, 9);
      q = `Tap every letter that reads <b>${esc(o.r)}</b>, in hiragana or katakana.`;
    } else {
      const kj = P.script === "kanji", known = kj ? new Set(N.D.kanji.map(k => k.k)) : null, re = P.script === "hiragana" ? /^[ぁ-ゖ]$/ : /^[ァ-ヶ]$/;
      const sets = (kj ? N.LOOK.kanji : N.LOOK.kana).map(g => g.filter(c => kj ? known.has(c) : re.test(c))).filter(g => g.length > 1), g = pick(sets), c = pick(g);
      right = [c]; others = g.filter(x => x !== c); say = c; id = kj ? "kj:" + c : kanaOf(c);
      const nm = kj ? short(N.D.kanji.find(k => k.k === c).m) : (N.item(id) || {}).r;
      q = `Tap every <b class="jp" style="font-size:30px">${esc(c)}</b> (${esc(nm)}).`;
    }
    const n = 5, k = 6 + rnd(3), cells = shuffle(Array.from({length: n * n}, (_, i) => i < k ? {c: right[i % right.length], ok: 1} : {c: pick(others)})); let left = k;
    frame(`<div class="pz-g tap" id="pz-g" style="grid-template-columns:repeat(${n},minmax(0,1fr))">${cells.map((c, i) => `<button class="jp" data-i="${i}">${esc(c.c)}</button>`).join("")}</div><p id="pz-left" class="muted">${left} to find</p>`, q);
    $("#pz-g").onclick = e => { const b = e.target.closest("[data-i]"); if (!b || b.classList.contains("hit") || !left) return;
      if (cells[+b.dataset.i].ok) { b.classList.add("hit"); left--; beep("ok"); $("#pz-left").textContent = left ? `${left} to find` : "All found"; if (!left) { N.say(say); O.ready().then(() => { if (game === "hunt" && $("#pz-left")) solved(`<div class="ov-one">${right.map(c => O.tile(c)).join(" ")}<p>${esc(O.caption(right[0]))}</p></div>`); }); } }
      else { flash(b); slip(id); } };
  }

  const PLAY = {find, gaps, spell, jig, hide, hunt};
  function show() {
    if (!N.D.vocab.length || !N.D.kanji.length) { $("#pz-body").innerHTML = `<div class="loading">Loading puzzles…</div>`; return; }
    if (!game) menu();
  }
  window.PUZZLES = {show, start: (sc, g) => { P.script = sc; start(g); }};
})();
