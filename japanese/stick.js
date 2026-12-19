/* Make It Stick: the ideas from Brown, Roediger & McDaniel's book, built into a 30-day plan.
   Today screen: the day's plan (adapts to what's already in your deck), a guess-first "learn" flow (generation),
   brain dump (free recall), evening top-up (spacing), reflection journal, confidence tracking (calibration),
   look-alike rounds (interleaving / discrimination), weekly test, "fix it" list, and grammar maps (structure). */
(() => {
  const N = window.NIHONGO, K = window.KANA, $ = s => document.querySelector(s), esc = N.esc;
  const SK = N.SK, today = N.today, DAY = 864e5;
  const dstr = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const shift = (k, n) => { const [y, m, d] = k.split("-").map(Number); return dstr(new Date(y, m - 1, d + n)); };
  const daysBetween = (a, b) => { const [y1, m1, d1] = a.split("-").map(Number), [y2, m2, d2] = b.split("-").map(Number); return Math.round((new Date(y2, m2 - 1, d2) - new Date(y1, m1 - 1, d1)) / DAY); };
  const dayNo = () => SK.start ? Math.min(30, daysBetween(SK.start, today()) + 1) : 0;
  const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* ---------- the 30-day plan ---------- */
  const CAT = ["Greetings & courtesy", "People & family", "Question words & pronouns", "Numbers & counting", "Time & calendar", "Food & drink", "Common verbs", "Places & travel", "Home & daily life", "Adjectives", "School & work", "Colors & shapes", "Body & health", "Nature & weather", "Feelings & personality", "Anime & pop culture"];
  let P = null;
  function pools() {
    if (P && P.w.length) return P;
    const ids = pre => [...N.items.entries()].filter(([id, it]) => id.startsWith(pre)).map(([id, it]) => [id, it]);
    const hira = ids("h:"), kata = ids("k:").filter(([id, it]) => it.set !== "ext");
    // words: one from each topic in turn (interleaved), most useful topics first
    const byCat = new Map(CAT.map(c => [c, []]));
    (N.D.vocab || []).filter(v => v.lvl === 5).forEach(v => { if (!byCat.has(v.cat)) byCat.set(v.cat, []); byCat.get(v.cat).push("v:" + v.jp + "|" + v.kana); });
    const lists = [...byCat.values()], w = [];
    for (let i = 0; lists.some(l => l.length > i); i++) lists.forEach(l => { if (l[i]) w.push(l[i]); });
    P = {
      hb: hira.filter(([, it]) => it.set === "basic").map(([id]) => id),
      hx: hira.filter(([, it]) => it.set !== "basic").map(([id]) => id),
      kb: kata.filter(([, it]) => it.set === "basic").map(([id]) => id),
      kx: kata.filter(([, it]) => it.set !== "basic").map(([id]) => id),
      ph: (N.D.sent || []).filter(s => s.lvl === 5).map(s => "s:" + s.id),
      w, kj: (N.D.kanji || []).filter(k => k.lvl === 5).map(k => "kj:" + k.k),
      g: (N.D.gram || []).filter(g => g.lvl === 5)
    };
    return P;
  }
  const lerp = (a, b, d, d0, d1) => d <= d0 ? a : d >= d1 ? b : Math.round(a + (b - a) * (d - d0) / (d1 - d0));
  // how many items of each pool you should have met by the end of day d
  function target(d) {
    const p = pools(), L = k => p[k].length, f = (k, x) => Math.round(L(k) * x);
    const t = {hb: 0, hx: 0, kb: 0, kx: 0, ph: 0, w: 0, kj: 0};
    t.hb = [0, f("hb", .35), f("hb", .7), L("hb")][Math.min(d, 3)];
    t.hx = d >= 4 ? L("hx") : d === 3 ? f("hx", .5) : 0;
    t.kb = d >= 6 ? L("kb") : d === 5 ? f("kb", .7) : d === 4 ? f("kb", .35) : 0;
    t.kx = d >= 7 ? L("kx") : d === 6 ? f("kx", .4) : 0;
    t.ph = d < 5 ? 0 : d <= 7 ? lerp(10, 50, d, 5, 7) : lerp(50, 100, d, 7, 28);
    t.w = d <= 7 ? 0 : d <= 14 ? lerp(0, 150, d, 7, 14) : d <= 21 ? lerp(150, 300, d, 14, 21) : lerp(300, 400, d, 21, 28);
    t.kj = d <= 14 ? 0 : d <= 21 ? lerp(0, 40, d, 14, 21) : lerp(40, 80, d, 21, 28);
    Object.keys(t).forEach(k => t[k] = Math.min(t[k], L(k)));
    return t;
  }
  const CAP = {hb: 20, hx: 30, kb: 20, kx: 30, ph: 12, w: 25, kj: 8};
  const WEEK = [
    {n: 1, goal: "Read hiragana and katakana smoothly, plus your first survival phrases."},
    {n: 2, goal: "About 150 core words. です/ます sentences. Particles は, が, を, に."},
    {n: 3, goal: "About 300 words. Verb forms. Your first 40 kanji. Watch clips at your level."},
    {n: 4, goal: "About 400 words and 80 kanji. Speaking quests. A full N5-style practice test."}
  ];
  // today's new items: what the plan says you should have met by tonight, minus what's already in your deck
  function todaysNew() {
    const d = dayNo(); if (!d) return {ids: [], by: {}, heavy: false};
    const p = pools(), t = target(d), cards = N.cards(), due = N.dueCount();
    const heavy = due > 120;    // reviews piling up: learn less today, so it never snowballs
    const out = [], by = {}; let room = heavy ? 20 : 40;   // never more than ~40 new items in one day, even if you're behind
    for (const k of Object.keys(CAP)) {
      const have = p[k].filter(id => cards[id]).length;
      let n = Math.max(0, Math.min(CAP[k], t[k] - have, room)); if (heavy) n = Math.floor(n / 2); room -= n;
      const pick = p[k].filter(id => !cards[id]).slice(0, n);
      by[k] = pick.length; out.push(...pick);
    }
    return {ids: out, by, heavy, due};
  }
  function todaysGrammar() {
    const d = dayNo(), g = pools().g; if (d < 8 || !g.length) return null;
    const idx = Math.min(g.length - 1, Math.floor((d - 8) * g.length / 21));
    return g.find(x => !SK.gread.includes(x.id) && g.indexOf(x) <= idx) || null;
  }
  const isTestDay = d => [7, 14, 21, 28, 30].includes(d);

  /* ---------- progress for the day's steps ---------- */
  const L = () => N.dayLog();
  function stepState() {
    const l = L(), due = N.dueCount();
    return {
      morning: l.ss.length >= 1 && due === 0 || l.n >= 20,
      learn: !todaysNew().ids.length && (l.intro.length > 0 || dayNo() > 0),
      dump: !!l.dump,
      evening: l.ss.length >= 2,
      speak: l.vis.some(v => ["watch", "quests", "toons"].includes(v)),
      reflect: SK.refl.some(r => r.d === today()),
      test: SK.tests.some(t => t.d === today())
    };
  }

  /* ---------- Today view ---------- */
  function show() {
    const box = $("#td-body"); if (!box) return;
    if (!SK.start) {
      box.innerHTML = `<div class="panel td-start"><h3 style="margin-top:0">Start your 30 days</h3>
        <p>Each day this page gives you a short plan (about 30–45 minutes) built on the learning science in <i>Make It Stick</i>: answer before you see it, spread practice out, mix topics, guess first, connect, reflect and test yourself honestly.</p>
        <p class="small muted">It adapts: anything already in your deck counts, so if you know hiragana, the plan skips ahead.</p>
        <button class="pri" id="td-go">Start Day 1 today</button></div>${principles()}`;
      $("#td-go").onclick = () => { SK.start = today(); N.skSave(); show(); };
      return;
    }
    const d = dayNo(), wk = WEEK[Math.min(3, Math.floor((d - 1) / 7))], st = stepState(), tn = todaysNew(), g = todaysGrammar();
    const hour = new Date().getHours(), yest = shift(today(), -1);
    const lastRefl = [...SK.refl].reverse().find(r => r.d < today() && r.tripped);
    const fix = fixList(), hard = Object.values(SK.miss).filter(m => m.fixed === today()).length;
    const yIntro = (SK.log[yest]?.intro || []).length || recentIntro().length;
    const step = (done, icon, title, sub, btn) => `<div class="td-step ${done ? "done" : ""}"><span class="td-ck">${done ? "✓" : icon}</span><div class="td-tx"><b>${title}</b><div class="small muted">${sub}</div></div>${btn || ""}</div>`;
    const lbl = {hb: "hiragana", hx: "hiragana with marks", kb: "katakana", kx: "katakana with marks", ph: "phrases", w: "words", kj: "kanji"};
    const newTxt = Object.entries(tn.by).filter(([, n]) => n).map(([k, n]) => `${n} ${lbl[k]}`).join(", ");
    box.innerHTML = `
    <div class="td-head"><div><div class="td-day">Day ${d} <span>of 30</span></div><div class="small muted">Week ${wk.n}: ${esc(wk.goal)}</div></div>
      <div class="td-bar"><div style="width:${d / 30 * 100}%"></div></div></div>
    ${lastRefl ? `<div class="notice small">📝 Last time you wrote that this tripped you up: <b>${esc(lastRefl.tripped)}</b>. Give it extra attention today.</div>` : ""}
    ${hard ? `<div class="notice small" style="background:var(--greenbg,#e8f5ec)">💪 ${hard} card${hard > 1 ? "s" : ""} you got wrong before, you got right today. Struggling first and then getting it right is how it sticks.</div>` : ""}
    ${tn.heavy ? `<div class="notice small">You have ${tn.due} reviews waiting, so today's new set is halved. Catching up first keeps the pile from growing.</div>` : ""}
    <div class="td-steps">
      ${step(st.morning, "1", hour < 15 ? "Morning mixed review" : "Mixed review", `${N.dueCount()} due. Everything is mixed together, and you answer before you see it.`, `<a class="btn ${st.morning ? "" : "pri"}" href="#review">Review</a>`)}
      ${step(st.learn, "2", "Learn today's new set", newTxt ? `${newTxt}. Guess each one first, then see it.` : d >= 29 ? "No new material today. Consolidate and test." : "Done for today.", newTxt ? `<button class="pri" id="td-learn">Learn ${tn.ids.length}</button>` : "")}
      ${g ? step(false, "📘", "Today's grammar: " + esc(g.title), esc(g.summary), `<button id="td-gram" data-g="${esc(g.id)}">Open</button>`) : ""}
      ${step(st.dump, "3", "Brain dump", yIntro ? `Write down everything you remember from yesterday, before any hints.` : "Write down every word you can remember. No peeking.", `<button id="td-dump">${st.dump ? "Again" : "Start"}</button>`)}
      ${step(st.speak, "4", hour >= 15 ? "Evening: speak or watch" : "Speak or watch (later today)", "A quest, Cartoons with Speak along, or Watch clips at your level.", `<span class="row" style="gap:6px"><a class="btn sm" href="#quests">Quest</a><a class="btn sm" href="#watch">Watch</a></span>`)}
      ${step(st.evening, "5", "Evening top-up review", "A second short review, hours after the first. Two sessions a day beat one long one.", `<a class="btn" href="#review">Review</a>`)}
      ${step(st.reflect, "6", "2-minute reflection", "What did I learn? What tripped me up? Where will I use it?", `<button id="td-refl">${st.reflect ? "Edit" : "Write"}</button>`)}
      ${isTestDay(d) ? step(st.test, "🏁", d === 30 ? "Final test" : `Week ${Math.ceil(d / 7)} test`, "A scored mini test in the style of JLPT N5. Shows where you really are.", `<button class="pri" id="td-test">Take it</button>`) : ""}
    </div>
    <div class="grid2" style="margin-top:22px">
      <div class="panel"><h3 style="margin-top:0">🔧 Fix it</h3>${fix.length ? `<p class="small">${fix.length} card${fix.length > 1 ? "s" : ""} you missed in the last few days and haven't got right since.</p><div class="td-chips">${fix.slice(0, 18).map(id => `<span class="chip jp">${esc(label(id))}</span>`).join("")}</div><button class="sm pri" id="td-fix">Drill them</button>` : `<p class="small muted">Nothing to fix. Cards you miss show up here until you get them right.</p>`}
        <hr><h3>👀 Look-alikes</h3><p class="small muted">シ or ツ? 日 or 目? は or が? Ten quick questions that put easily confused things side by side.</p><button class="sm" id="td-look">Start a round</button></div>
      <div class="panel" id="td-cal">${calibration()}</div>
    </div>
    ${testHistory()}
    ${journal()}
    <details class="td-more"><summary>Plan settings</summary><p class="small">Started ${esc(SK.start)}.</p><button class="sm" id="td-reset">Restart the plan from Day 1</button></details>
    ${principles()}`;
    const on = (id, f) => { const e = $(id); if (e) e.onclick = f; };
    on("#td-learn", () => learn(tn.ids));
    on("#td-gram", e => { SK.gread.push(e.target.dataset.g); N.skSave(); N.openGrammar(e.target.dataset.g); });
    on("#td-dump", dump); on("#td-refl", reflect); on("#td-test", () => test(d === 30 ? 30 : 20)); on("#td-look", lookalike);
    on("#td-fix", () => N.quiz(fix, "Fix it"));
    on("#td-reset", () => { if (confirm("Restart the 30-day plan from Day 1? Your cards and progress stay.")) { SK.start = today(); N.skSave(); show(); } });
    on("#td-blind", () => N.quiz(blindSpots(), "Blind spots"));
  }
  function label(id) { const it = N.item(id); if (!it) return id; if (it.c) return it.c; if (it.d) return it.d.jp || it.d.k; return it.jp || id; }
  const recentIntro = () => { const out = []; for (let i = 1; i <= 3; i++) out.push(...(SK.log[shift(today(), -i)]?.intro || [])); return out; };
  function fixList() { const cut = shift(today(), -4), c = N.cards(); return Object.entries(SK.miss).filter(([id, m]) => !m.fixed && m.d >= cut && c[id] && N.item(id)).map(([id]) => id); }

  /* ---------- learn: guess first (generation), then see it ---------- */
  function learn(ids) {
    ids = ids.filter(id => N.face(id)); if (!ids.length) return;
    let i = 0;
    const step = () => {
      if (i >= ids.length) {
        const n = N.introduce(ids);
        N.openDlg(`<h3>Today's set is in your deck</h3><p>${n} new card${n === 1 ? "" : "s"}. They come back in 1 minute, then 10 minutes, then tomorrow. Do a quick review now while they're fresh.</p>
          <div class="row"><button class="pri" id="ln-rv">Review them now</button><button id="ln-x">Later</button></div>`);
        $("#ln-rv").onclick = () => { $("#dlg").close(); location.hash = "#review"; };
        $("#ln-x").onclick = () => { $("#dlg").close(); show(); };
        return;
      }
      const id = ids[i], f = N.face(id), it = N.item(id);
      const kana = it.kind === "hira" || it.kind === "kata";
      const front = it.kind === "vocab" ? `${N.picBox(it.d.pic, "", "lg")}<div class="big jp ${it.d.jp.length > 3 ? "s" : ""}">${esc(it.d.jp)}</div>` : kana ? `<div class="big jp">${esc(it.c)}</div>${it.pic ? `<div class="muted">${esc(it.pic[1])} <span class="jp">${esc(it.pic[0])}</span></div>` : ""}` : f.front;
      const ask = kana ? "What sound do you think it makes? The picture word starts with it." : it.kind === "vocab" ? "What do you think it means? Use the picture. A wrong guess is fine: guessing first makes the answer stick." : "Take a guess at what it means before you see it.";
      N.openDlg(`<div class="progress"><div style="width:${i / ids.length * 100}%"></div></div><div class="row small muted"><b>Learn</b><span class="sp"></span>${i + 1} / ${ids.length}</div>
        <div class="fcard" style="cursor:default;min-height:180px">${front}<p class="small muted">${ask}</p>
        <input id="ln-g" placeholder="Your guess (optional)" autocomplete="off" style="width:min(320px,100%);text-align:center"></div>
        <div class="row" style="margin-top:12px"><button class="pri" id="ln-show">Show me</button></div><div id="ln-back"></div>`);
      const g = $("#ln-g"); g.focus();
      const reveal = () => {
        $("#ln-show").remove(); g.disabled = true;
        const guess = g.value.trim();
        let verdict = "";
        if (guess) { const ok = kana ? guess.toLowerCase() === it.r : it.kind === "vocab" ? N.meaningOk(guess, it.d.en) || N.asKana(guess) === N.kanaNorm(it.d.kana) : false; verdict = ok ? `<span class="fb ok">Good guess!</span>` : `<span class="fb">Now you'll remember the real one better.</span>`; }
        const w = it.kind === "vocab" ? it.d : null;
        $("#ln-back").innerHTML = `<div class="fcard" style="cursor:default;min-height:0;margin-top:10px">${f.back}</div>
          <div class="row" style="margin-top:10px">${verdict}<span class="sp"></span>${w && window.SPEAK ? SPEAK.btn(w.jp, w.kana, w.en, id) : ""}</div>
          ${w || it.kind === "kanji" ? `<div class="rv-elab"><label class="small"><b>✍️ Make it yours</b> (optional): link it to something you know, or make a sentence.</label><input id="ln-el" value="${esc(SK.elab[id] || "")}" placeholder="e.g. ${w ? esc(w.jp) + " reminds me of…" : "a story for this kanji"}"></div>` : ""}
          <div class="row" style="margin-top:10px"><span class="sp"></span><button class="pri" id="ln-next">${i + 1 < ids.length ? "Next" : "Finish"}</button></div>`;
        N.mountStrokes($("#ln-back")); if (f.say) N.say(f.say);
        $("#ln-next").onclick = () => { const el = $("#ln-el"); if (el && el.value.trim()) { SK.elab[id] = el.value.trim(); N.skSave(); } i++; step(); };
        $("#ln-next").focus();
      };
      $("#ln-show").onclick = reveal; g.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); reveal(); } };
    };
    step();
  }

  /* ---------- brain dump (free recall) ---------- */
  function dump() {
    const yest = shift(today(), -1);
    let pool = (SK.log[yest]?.intro || []).filter(id => N.item(id));
    let from = "yesterday";
    if (!pool.length) { pool = recentIntro().filter(id => N.item(id)); from = "the last few days"; }
    if (!pool.length) { const c = Object.values(N.cards()).filter(c => c.st !== "new" && N.item(c.id)).sort((a, b) => b.t - a.t).slice(0, 30); pool = c.map(c => c.id); from = "your recent reviews"; }
    if (!pool.length) { N.openDlg(`<h3>Brain dump</h3><p>Nothing to recall yet. Learn today's set first, then try this tomorrow.</p>`); return; }
    N.openDlg(`<h3>Brain dump</h3><p class="small">Write every word, kana, kanji or phrase you remember from <b>${from}</b> (${pool.length} items). Japanese, romaji or English all count. No peeking: the effort of pulling it out is what makes it stick.</p>
      <textarea id="bd-in" rows="7" placeholder="e.g. ねこ, inu, water, 日, ありがとう…" style="width:100%"></textarea>
      <div class="row"><button class="pri" id="bd-go">Check what I remembered</button><span class="small muted" id="bd-t"></span></div><div id="bd-out"></div>`);
    $("#bd-in").focus();
    $("#bd-go").onclick = () => {
      const raw = $("#bd-in").value; const toks = raw.split(/[\n,、。;；/]+|\s{2,}/).map(t => t.trim()).filter(Boolean);
      const words = raw.split(/[\s\n,、。;；/]+/).map(t => t.trim()).filter(Boolean);
      const all = [...new Set([...toks, ...words])];
      const got = [], miss = [];
      pool.forEach(id => {
        const it = N.item(id); let hit = false;
        if (it.c) hit = all.some(t => t === it.c || t.toLowerCase() === it.r);
        else { const d = it.d || it; const jp = d.jp || d.k, kana = d.kana, en = d.en || d.m;
          hit = all.some(t => t === jp || (kana && N.asKana(t) === N.kanaNorm(kana)) || (jp && t.length > 1 && jp.includes(t) && t.length >= jp.length / 2)) || toks.some(t => en && N.meaningOk(t, en) && (en.length < 40)); }
        (hit ? got : miss).push(id);
      });
      N.pullForward(miss);
      N.dayLog().dump = {got: got.length, of: pool.length}; N.skSave();
      $("#bd-out").innerHTML = `<h3>${got.length} of ${pool.length} remembered</h3>
        ${got.length ? `<p class="small"><b>Remembered:</b> ${got.map(id => `<span class="chip ok jp">${esc(label(id))}</span>`).join(" ")}</p>` : ""}
        ${miss.length ? `<p class="small"><b>Didn't come back:</b> ${miss.map(id => `<span class="chip no jp">${esc(label(id))}</span>`).join(" ")}</p><p class="small muted">These were moved to the front of your review queue.</p>` : `<p>Every one. 🎉</p>`}
        <div class="row"><button class="pri" id="bd-done">Done</button></div>`;
      $("#bd-go").disabled = true; $("#bd-done").onclick = () => { $("#dlg").close(); show(); };
    };
  }

  /* ---------- reflection ---------- */
  function reflect() {
    const cur = SK.refl.find(r => r.d === today()) || {};
    N.openDlg(`<h3>2-minute reflection</h3><p class="small muted">Thinking back over what you did, in your own words, is a form of recall and makes it stick. A few words each is enough.</p>
      <label class="small"><b>What did I learn today?</b></label><textarea id="rf-1" rows="2" style="width:100%">${esc(cur.learned || "")}</textarea>
      <label class="small"><b>What tripped me up?</b> <span class="muted">(shown to you tomorrow)</span></label><textarea id="rf-2" rows="2" style="width:100%">${esc(cur.tripped || "")}</textarea>
      <label class="small"><b>Where will I use it tomorrow?</b></label><textarea id="rf-3" rows="2" style="width:100%">${esc(cur.use || "")}</textarea>
      <div class="row"><button class="pri" id="rf-s">Save</button></div>`);
    $("#rf-1").focus();
    $("#rf-s").onclick = () => {
      const r = {d: today(), learned: $("#rf-1").value.trim(), tripped: $("#rf-2").value.trim(), use: $("#rf-3").value.trim()};
      SK.refl = SK.refl.filter(x => x.d !== today()); if (r.learned || r.tripped || r.use) SK.refl.push(r);
      SK.refl = SK.refl.slice(-120); N.skSave(); $("#dlg").close(); show();
    };
  }
  function journal() {
    const R = [...SK.refl].reverse().slice(0, 7); if (!R.length) return "";
    return `<details class="td-more"><summary>📝 Your journal (${SK.refl.length})</summary>${R.map(r => `<div class="td-j"><b>${esc(r.d)}</b>${r.learned ? `<div><span class="muted small">Learned:</span> ${esc(r.learned)}</div>` : ""}${r.tripped ? `<div><span class="muted small">Tripped up:</span> ${esc(r.tripped)}</div>` : ""}${r.use ? `<div><span class="muted small">Will use:</span> ${esc(r.use)}</div>` : ""}</div>`).join("")}</details>`;
  }

  /* ---------- calibration ---------- */
  function blindSpots() { const cut = shift(today(), -7), c = N.cards(); return [...new Set(SK.cal.filter(x => x.d >= cut && x.s && !x.k).map(x => x.id))].filter(id => c[id] && N.item(id)); }
  function calibration() {
    const cut = shift(today(), -14), C = SK.cal.filter(x => x.d >= cut);
    const sure = C.filter(x => x.s), uns = C.filter(x => !x.s);
    const pct = a => a.length ? Math.round(a.filter(x => x.k).length / a.length * 100) : null;
    const ps = pct(sure), pu = pct(uns), bs = blindSpots();
    if (C.length < 10) return `<h3 style="margin-top:0">🎯 How well do you know what you know?</h3><p class="small muted">In Review, you tell the app whether you're sure before you answer. After a few sessions this shows how often "sure" really meant right, so you can see what you only think you know.</p><p class="small muted">${C.length} answers so far. It needs 10.</p>`;
    const bar = (p, cls) => `<div class="td-cb"><div class="${cls}" style="width:${p || 0}%"></div></div>`;
    let verdict = "";
    if (ps !== null && ps < 85) verdict = `When you feel sure you're right only ${ps}% of the time. Slow down and recall fully before you answer.`;
    else if (pu !== null && pu > 75) verdict = `You're right ${pu}% of the time even when unsure: you know more than you think. Trust yourself a little more.`;
    else verdict = "Your confidence matches your results well. Keep answering honestly.";
    return `<h3 style="margin-top:0">🎯 How well do you know what you know?</h3><p class="small muted">The last 14 days, ${C.length} answers.</p>
      <div class="small">When <b>sure</b>: right ${ps ?? "–"}% <span class="muted">(${sure.length})</span></div>${bar(ps, "ok")}
      <div class="small">When <b>not sure</b>: right ${pu ?? "–"}% <span class="muted">(${uns.length})</span></div>${bar(pu, "mid")}
      <p class="small">${esc(verdict)}</p>
      ${bs.length ? `<p class="small"><b>Blind spots:</b> ${bs.length} you felt sure about but got wrong this week.</p><button class="sm pri" id="td-blind">Drill blind spots</button>` : ""}`;
  }

  /* ---------- look-alike round (interleaving that forces you to tell things apart) ---------- */
  const PART = [
    {q: "わたし＿学生です。", en: "I am a student.", a: "は", o: ["は", "が", "を", "に"], why: "は marks the topic: 'As for me, (I'm) a student.'"},
    {q: "だれ＿来ましたか。", en: "Who came?", a: "が", o: ["は", "が", "を", "で"], why: "Question words like だれ and なに take が, never は."},
    {q: "パン＿食べます。", en: "I eat bread.", a: "を", o: ["を", "が", "に", "で"], why: "を marks the thing the action is done to."},
    {q: "七時＿起きます。", en: "I get up at seven.", a: "に", o: ["に", "で", "を", "は"], why: "に marks a point in time (with a number: 7時に, 月曜日に)."},
    {q: "図書館＿勉強します。", en: "I study at the library.", a: "で", o: ["で", "に", "を", "へ"], why: "で marks where an action happens."},
    {q: "東京＿住んでいます。", en: "I live in Tokyo.", a: "に", o: ["に", "で", "を", "が"], why: "住む takes に: you live 'in' a place (existence), not 'do' living there."},
    {q: "ねこ＿好きです。", en: "I like cats.", a: "が", o: ["が", "を", "は", "に"], why: "好き, きらい, わかる, できる take が for the thing."},
    {q: "日本語＿わかります。", en: "I understand Japanese.", a: "が", o: ["が", "を", "に", "で"], why: "わかる takes が, not を."},
    {q: "友だち＿話します。", en: "I talk with a friend.", a: "と", o: ["と", "に", "で", "を"], why: "と means 'with (someone)'."},
    {q: "バス＿学校に行きます。", en: "I go to school by bus.", a: "で", o: ["で", "に", "と", "を"], why: "で also means 'by means of': バスで, はしで, 日本語で."},
    {q: "へや＿ねこがいます。", en: "There is a cat in the room.", a: "に", o: ["に", "で", "を", "は"], why: "います/あります take に for where something is."},
    {q: "公園＿あそびます。", en: "I play in the park.", a: "で", o: ["で", "に", "を", "が"], why: "Playing is an action, so the place takes で."},
    {q: "これはわたし＿本です。", en: "This is my book.", a: "の", o: ["の", "が", "は", "と"], why: "の links nouns: わたしの本 = my book."},
    {q: "わたし＿学生です。(you're one too)", en: "I'm a student too.", a: "も", o: ["も", "は", "が", "と"], why: "も means 'also, too' and replaces は or が."}
  ];
  function lookalike() {
    const c = N.cards(), d = dayNo();
    const known = ch => { const id = N.kanaId(ch); return !id || !Object.keys(c).length || c[id]; };
    const qs = [];
    const kanaG = N.LOOK.kana.filter(g => g.every(known));
    const kjG = N.LOOK.kanji.filter(g => g.every(k => (N.D.kanji || []).some(x => x.k === k)));
    const useKj = d >= 15 || Object.keys(c).some(id => id.startsWith("kj:"));
    const useP = d >= 8 || Object.keys(c).some(id => id.startsWith("v:"));
    for (let i = 0; i < 10; i++) {
      const r = Math.random();
      if (useP && r < 0.3) { const p = PART[Math.floor(Math.random() * PART.length)]; qs.push({t: "p", p}); }
      else if (useKj && r < 0.6 && kjG.length) { const g = kjG[Math.floor(Math.random() * kjG.length)], k = g[Math.floor(Math.random() * g.length)]; qs.push({t: "k", g, k}); }
      else { const g = (kanaG.length ? kanaG : N.LOOK.kana)[Math.floor(Math.random() * (kanaG.length || N.LOOK.kana.length))], k = g[Math.floor(Math.random() * g.length)]; qs.push({t: "a", g, k}); }
    }
    let i = 0, score = 0; const missed = [];
    const step = () => {
      if (i >= qs.length) {
        const ids = missed.filter(Boolean); if (ids.length) { N.addCards(ids); N.pullForward(ids); }
        N.openDlg(`<h3>Look-alikes: ${score} / ${qs.length}</h3><p>${score === qs.length ? "You can tell them all apart." : "The ones you mixed up were sent to your reviews."}</p><div class="row"><button class="pri" id="lk-again">Another round</button></div>`);
        $("#lk-again").onclick = lookalike; return;
      }
      const q = qs[i]; let prompt, opts, right, why = "", id = null;
      if (q.t === "p") { prompt = `<div class="big s jp">${esc(q.p.q)}</div><div class="muted">${esc(q.p.en)}</div><p class="small muted">Which particle fills the gap?</p>`; opts = shuffle(q.p.o); right = q.p.a; why = q.p.why; }
      else if (q.t === "k") { const k = N.D.kanji.find(x => x.k === q.k); prompt = `<div class="big s">${esc(k.m.split(/[,;]/)[0])}</div><p class="small muted">Which kanji means this?</p>`; opts = shuffle(q.g); right = q.k; id = "kj:" + q.k; why = q.g.map(x => { const kk = N.D.kanji.find(y => y.k === x); return `${x} = ${kk ? kk.m.split(/[,;]/)[0] : ""}`; }).join(" · "); }
      else { id = N.kanaId(q.k); const it = N.item(id); prompt = `<div class="big">${esc(it ? it.r : q.k)}</div><p class="small muted">Which one is it?</p>`; opts = shuffle(q.g); right = q.k; why = q.g.map(x => { const ii = N.item(N.kanaId(x)); return `${x} = ${ii ? ii.r : ""}`; }).join(" · "); }
      N.openDlg(`<div class="progress"><div style="width:${i / qs.length * 100}%"></div></div><div class="row"><b>👀 Look-alikes</b><span class="sp"></span><span class="small muted">${i + 1} / ${qs.length} · score ${score}</span></div>
        <div class="fcard" style="cursor:default;min-height:170px">${prompt}</div><div class="opts">${opts.map(o => `<button class="jp" data-o="${esc(o)}">${esc(o)}</button>`).join("")}</div><div id="lk-fb"></div>`);
      $("#dlg-body .opts").onclick = e => {
        const b = e.target.closest("button"); if (!b || b.disabled) return;
        const ok = b.dataset.o === right; if (ok) score++; else missed.push(id);
        $("#dlg-body").querySelectorAll(".opts button").forEach(x => { x.disabled = true; if (x.dataset.o === right) x.classList.add("right"); });
        if (!ok) b.classList.add("wrong");
        if (q.t === "a") N.say(q.k); else if (q.t === "p") N.say(q.p.q.replace("＿", right).replace(/\(.*\)/, ""));
        $("#lk-fb").innerHTML = `<p class="small" style="margin-top:10px"><span class="fb ${ok ? "ok" : "no"}">${ok ? "Right" : "Not quite"}</span> <span class="jp">${esc(why)}</span></p><div class="row"><span class="sp"></span><button class="pri" id="lk-n">Next</button></div>`;
        $("#lk-n").onclick = () => { i++; step(); }; $("#lk-n").focus();
      };
    };
    step();
  }

  /* ---------- weekly test ---------- */
  function test(n) {
    const c = N.cards();
    const mine = Object.keys(c).filter(id => N.item(id));
    const by = k => shuffle(mine.filter(id => N.item(id).kind === k || (k === "kana" && /^(hira|kata)$/.test(N.item(id).kind))));
    const kana = by("kana"), words = by("vocab").filter(id => !N.item(id).rev), kanji = by("kanji");
    const allWords = (N.D.vocab || []).filter(v => v.lvl === 5);
    const qs = [];
    const want = {kana: n === 30 ? 5 : 4, word: n === 30 ? 9 : 6, listen: n === 30 ? 6 : 4, kanji: n === 30 ? 5 : 3, part: n === 30 ? 5 : 3};
    kana.slice(0, want.kana).forEach(id => { const it = N.item(id); qs.push({sec: "Kana", id, prompt: `<div class="big jp">${esc(it.c)}</div><p class="small muted">How is it read?</p>`, right: it.r, opts: [it.r, ...shuffle([...N.items.values()].filter(x => x.kind === it.kind && x.set === "basic" && x.r !== it.r).map(x => x.r)).slice(0, 3)]}); });
    words.slice(0, want.word).forEach(id => { const v = N.item(id).d; qs.push({sec: "Vocabulary", id, prompt: `<div class="big s jp">${esc(v.jp)}</div><p class="small muted">What does it mean?</p>`, right: v.en, opts: [v.en, ...shuffle(allWords.filter(x => x.en !== v.en)).slice(0, 3).map(x => x.en)]}); });
    words.slice(want.word, want.word + want.listen).forEach(id => { const v = N.item(id).d; qs.push({sec: "Listening", id, audio: v.kana, prompt: `<div class="big">🔊</div><p class="small muted">What did you hear? <button class="sm say" data-say="${esc(v.kana)}">▶ Play again</button></p>`, right: v.en, opts: [v.en, ...shuffle(allWords.filter(x => x.en !== v.en)).slice(0, 3).map(x => x.en)]}); });
    kanji.slice(0, want.kanji).forEach(id => { const k = N.item(id).d, m = k.m.split(/[,;]/)[0]; qs.push({sec: "Kanji", id, prompt: `<div class="big jp">${esc(k.k)}</div><p class="small muted">What does it mean?</p>`, right: m, opts: [m, ...shuffle((N.D.kanji || []).filter(x => x.k !== k.k && x.lvl >= 4)).slice(0, 3).map(x => x.m.split(/[,;]/)[0])]}); });
    if (dayNo() >= 8 || words.length) shuffle(PART).slice(0, want.part).forEach(p => qs.push({sec: "Grammar", prompt: `<div class="big s jp">${esc(p.q)}</div><div class="muted">${esc(p.en)}</div>`, right: p.a, opts: p.o, why: p.why}));
    if (qs.length < 5) { N.openDlg(`<h3>Test</h3><p>Not enough in your deck to test yet. Learn a few days' sets first.</p>`); return; }
    const Q = shuffle(qs).slice(0, n); let i = 0; const res = {};
    const missed = [];
    const step = () => {
      if (i >= Q.length) {
        const tot = Object.values(res).reduce((a, r) => a + r.ok, 0);
        const t = {d: today(), day: dayNo(), score: tot, n: Q.length, by: res}; SK.tests.push(t); N.skSave();
        N.pullForward(missed.filter(Boolean));
        const prev = SK.tests.length > 1 ? SK.tests[SK.tests.length - 2] : null;
        N.openDlg(`<h3>Test result: ${tot} / ${Q.length} (${Math.round(tot / Q.length * 100)}%)</h3>
          ${prev ? `<p class="small muted">Last test (${esc(prev.d)}): ${Math.round(prev.score / prev.n * 100)}%</p>` : ""}
          <table class="td-tt">${Object.entries(res).map(([k, r]) => `<tr><td>${k}</td><td>${r.ok} / ${r.n}</td><td><div class="td-cb"><div class="ok" style="width:${r.ok / r.n * 100}%"></div></div></td></tr>`).join("")}</table>
          <p class="small">${missed.length ? "What you missed was moved to the front of your reviews." : "A perfect score."} ${tot / Q.length >= 0.8 ? "You're on track." : "Lean on the weakest section this week."}</p>
          <div class="row"><button class="pri" id="ts-done">Done</button></div>`);
        $("#ts-done").onclick = () => { $("#dlg").close(); show(); };
        return;
      }
      const q = Q[i]; const opts = shuffle([...new Set(q.opts)]);
      N.openDlg(`<div class="progress"><div style="width:${i / Q.length * 100}%"></div></div><div class="row"><b>🏁 Test</b> <span class="chip">${q.sec}</span><span class="sp"></span><span class="small muted">${i + 1} / ${Q.length}</span></div>
        <div class="fcard" style="cursor:default;min-height:170px">${q.prompt}</div><div class="opts">${opts.map(o => `<button class="${/[぀-鿿]/.test(o) ? "jp" : ""}" data-o="${esc(o)}">${esc(o)}</button>`).join("")}</div>`);
      if (q.audio) N.say(q.audio);
      $("#dlg-body .opts").onclick = e => {
        const b = e.target.closest("button"); if (!b) return;
        const ok = b.dataset.o === q.right; (res[q.sec] = res[q.sec] || {ok: 0, n: 0}).n++; if (ok) res[q.sec].ok++; else missed.push(q.id);
        i++; step();   // no feedback mid-test, like the real thing; the results come at the end
      };
    };
    step();
  }
  function testHistory() {
    if (!SK.tests.length) return "";
    return `<div class="panel" style="margin-top:18px"><h3 style="margin-top:0">🏁 Your tests</h3><div class="td-hist">${SK.tests.slice(-8).map(t => `<div><div class="td-hb"><div style="height:${t.score / t.n * 100}%"></div></div><span class="small">${Math.round(t.score / t.n * 100)}%</span><span class="small muted">Day ${t.day}</span></div>`).join("")}</div></div>`;
  }

  /* ---------- what the book says, and where it lives in the app ---------- */
  function principles() {
    const P = [
      ["Retrieval practice", "Pull answers out of memory instead of rereading.", "Review makes you type, pick or say the answer before it shows; Brain dump."],
      ["Spacing", "Spread practice out so you nearly forget between sessions.", "Spaced review schedule; morning and evening sessions; daily new-card amounts sized to the 30 days."],
      ["Interleaving", "Mix different kinds of problems in one session.", "Mixed review never shows the same kind twice in a row; Look-alike rounds."],
      ["Varied practice", "Practise the same thing in different ways.", "Each card is asked a different way each time: read, listen, produce, fill the gap, speak."],
      ["Generation", "Try to answer before you're taught.", "Guess first when learning new items, when reading sentences in Review, in grammar examples and in Watch."],
      ["Elaboration", "Connect new things to what you already know.", "“Make it stick” notes: your own sentence or link, shown back on the card."],
      ["Reflection", "Look back on what you learned and what went wrong.", "The 2-minute reflection; what tripped you up returns the next day."],
      ["Calibration", "Check what you know against reality, not feelings.", "Tell the app if you're sure before answering; blind spots; weekly tests."],
      ["Mnemonics & structure", "Hooks and mental maps hold knowledge together.", "Kana and kanji memory stories; grammar maps in Grammar."],
      ["Mistakes as fuel", "Effortful, error-full learning lasts longer.", "Fix it list; the app counts misses you've turned around."]
    ];
    return `<details class="td-more"><summary>📖 The ideas behind this plan (from <i>Make It Stick</i>)</summary><table class="td-tt">${P.map(p => `<tr><td><b>${p[0]}</b><div class="small muted">${p[1]}</div></td><td class="small">${p[2]}</td></tr>`).join("")}</table>
      <p class="small muted">Peter C. Brown, Henry L. Roediger III and Mark A. McDaniel, <i>Make It Stick: The Science of Successful Learning</i> (Harvard University Press, 2014).</p></details>`;
  }

  /* ---------- grammar maps (structure building) ---------- */
  const MAPS = `<details class="gmap" open><summary>🗺️ Grammar maps: the big picture on one screen</summary>
    <div class="gm-grid">
    <div class="gm"><h4>The sentence skeleton</h4><div class="gm-sk jp"><span>[Time]</span><span>[Topic] は</span><span>[Place] で</span><span>[Thing] を</span><span class="v">[Verb]</span></div><p class="small jp">きのう わたしは 図書館で 本を 読みました。</p><p class="small muted">Yesterday I read a book at the library. The verb always comes last; particles say who does what, so the middle can move around.</p></div>
    <div class="gm"><h4>です: "is / am / are"</h4><table class="td-tt jp"><tr><th></th><th>Now</th><th>Past</th></tr><tr><th>Yes</th><td>学生です</td><td>学生でした</td></tr><tr><th>No</th><td>学生じゃありません</td><td>学生じゃありませんでした</td></tr></table><p class="small muted">Casual: だ / だった / じゃない / じゃなかった</p></div>
    <div class="gm"><h4>ます verbs</h4><table class="td-tt jp"><tr><th></th><th>Now / future</th><th>Past</th></tr><tr><th>Yes</th><td>食べます</td><td>食べました</td></tr><tr><th>No</th><td>食べません</td><td>食べませんでした</td></tr></table><p class="small muted jp">Let's: 食べましょう · Want to: 食べたいです · Please: 食べてください</p></div>
    <div class="gm"><h4>Two kinds of adjective</h4><table class="td-tt jp"><tr><th></th><th>い: 高い</th><th>な: 静か</th></tr><tr><th>is</th><td>高いです</td><td>静かです</td></tr><tr><th>isn't</th><td>高くないです</td><td>静かじゃないです</td></tr><tr><th>was</th><td>高かったです</td><td>静かでした</td></tr><tr><th>+ noun</th><td>高い山</td><td>静かな町</td></tr></table><p class="small muted">Exception: いい → よくない, よかった</p></div>
    <div class="gm gm-wide"><h4>Particles: each word's job</h4><div class="gm-p jp">
      <div><b>は</b><span>topic: "as for…"</span></div><div><b>が</b><span>subject, new info, likes and abilities</span></div><div><b>を</b><span>the thing acted on</span></div>
      <div><b>に</b><span>time · destination · where something is</span></div><div><b>で</b><span>where an action happens · by means of</span></div><div><b>へ</b><span>toward</span></div>
      <div><b>と</b><span>and (full list) · with</span></div><div><b>の</b><span>'s / of: links nouns</span></div><div><b>も</b><span>also, too</span></div>
      <div><b>から・まで</b><span>from · until</span></div><div><b>か</b><span>? at the end</span></div><div><b>ね・よ</b><span>right? · I'm telling you</span></div></div></div>
    </div></details>`;
  function mountMaps() { const g = $("#g-maps"); if (g && !g.innerHTML) g.innerHTML = MAPS; }

  /* ---------- hooks ---------- */
  function visit(v) { if (v === "home" || v === "today") return; const l = N.dayLog(); if (!l.vis.includes(v)) { l.vis.push(v); N.skSave(); } if (v === "grammar") mountMaps(); }
  function homeBadge() { const b = $("#go-today"); if (b) b.textContent = SK.start ? `📅 Today: Day ${dayNo()} of 30` : "📅 Start the 30-day plan"; }
  mountMaps();
  window.STICK = {show, visit, homeBadge, lookalike, test, dump, reflect};
})();
