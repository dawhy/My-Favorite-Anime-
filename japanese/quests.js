/* Quests: a step-by-step path of small themed lessons with an "I can…" goal.
   Each quest: hear a few real sentences, say each one back (checked by speech recognition),
   then a quick meaning check. Quests unlock in order within each level. Built from the app's sentence data. */
(() => {
  const N = window.NIHONGO, K = window.KANA, $ = s => document.querySelector(s), esc = N.esc;
  const LS = "nihongo.quests";
  let P = {done: {}, lvl: 5}; try { Object.assign(P, JSON.parse(localStorage.getItem(LS) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(LS, JSON.stringify(P)); } catch (e) {} };

  const CANDO = {
    "Greetings": ["👋", "Say hello", "I can greet people at any time of day."],
    "Introductions": ["🙇", "Meet someone new", "I can introduce myself and ask about others."],
    "Daily life": ["🏠", "My day", "I can talk about my everyday routine."],
    "Restaurant": ["🍜", "At the restaurant", "I can order food and pay the bill."],
    "Shopping": ["🛍️", "Shopping", "I can ask about prices and buy things."],
    "Directions & travel": ["🚉", "Getting around", "I can ask the way and get where I'm going."],
    "Questions": ["❓", "Asking questions", "I can ask simple questions and follow the answer."],
    "Requests & permission": ["🙏", "Asking for things", "I can ask for things and ask for permission."],
    "Time & plans": ["🗓️", "Making plans", "I can talk about time and make plans."],
    "Feelings & opinions": ["💭", "How I feel", "I can say how I feel and what I think."],
    "Emergencies & health": ["🚑", "Getting help", "I can ask for help when something's wrong."],
    "Casual with friends": ["😄", "Hanging out", "I can chat casually with friends."],
    "Anime phrases": ["🎌", "Anime lines", "I can understand lines I hear in anime."],
    "At work (polite/keigo)": ["💼", "At work", "I can speak politely at work."],
    "Phone & email": ["📞", "Calls & messages", "I can handle phone calls and messages."],
  };
  const ORDER = Object.keys(CANDO);
  const LVLNAME = {5: "N5 · Beginner", 4: "N4 · Elementary", 3: "N3 · Intermediate", 2: "N2 · Upper-intermediate", 1: "N1 · Advanced"};

  let Q = null;
  function quests() {
    if (Q) return Q;
    const S = N.D.sent || []; if (!S.length) return [];
    Q = [];
    for (const lvl of [5, 4, 3, 2, 1]) {
      for (const cat of ORDER) {
        const L = S.filter(s => s.lvl === lvl && s.cat === cat);
        const per = 4, parts = Math.ceil(L.length / per);
        for (let i = 0; i < parts; i++) {
          const ss = L.slice(i * per, i * per + per); if (ss.length < 2 && parts > 1) { Q[Q.length - 1].s.push(...ss); continue; }
          const [ic, name, can] = CANDO[cat];
          Q.push({id: `${lvl}-${cat}-${i}`, lvl, cat, ic, name: name + (parts > 1 ? ` ${i + 1}` : ""), can, s: ss});
        }
      }
    }
    return Q;
  }
  const isOpen = (q, list) => { const i = list.indexOf(q); return i === 0 || P.done[list[i - 1].id] != null || P.done[q.id] != null; };

  /* ---------- map ---------- */
  function renderMap() {
    const all = quests(); if (!all.length) { $("#qs-body").innerHTML = `<p class="muted">Loading…</p>`; setTimeout(renderMap, 300); return; }
    const L = all.filter(q => q.lvl === P.lvl);
    const doneN = L.filter(q => P.done[q.id] != null).length;
    $("#qs-body").innerHTML = `
      <div class="row qs-tabs">${[5, 4, 3, 2, 1].map(l => { const t = all.filter(q => q.lvl === l), d = t.filter(q => P.done[q.id] != null).length;
        return `<button class="sm ${l === P.lvl ? "on" : ""}" data-lv="${l}">N${l} <span class="muted small">${d}/${t.length}</span></button>`; }).join("")}</div>
      <div class="qs-head"><b>${esc(LVLNAME[P.lvl])}</b><span class="small muted">${doneN} of ${L.length} quests done</span>
        <div class="qs-bar"><i style="width:${L.length ? Math.round(100 * doneN / L.length) : 0}%"></i></div></div>
      <div class="qs-path">${L.map((q, i) => {
        const open = isOpen(q, L), st = P.done[q.id];
        return `<button class="qs-node ${st != null ? "done" : open ? "open" : "locked"}" data-q="${esc(q.id)}" ${open ? "" : "disabled"}>
          <span class="qs-ic">${open ? q.ic : "🔒"}</span>
          <span class="qs-txt"><b>${esc(q.name)}</b><span>${esc(q.can)}</span>
          <span class="qs-meta">${q.s.length} lines · ${st != null ? "★".repeat(st) + "☆".repeat(3 - st) : open ? "Start →" : "Finish the quest before"}</span></span></button>`;
      }).join("")}</div>`;
    $("#qs-body").querySelectorAll("[data-lv]").forEach(b => b.onclick = () => { P.lvl = +b.dataset.lv; save(); renderMap(); });
    $("#qs-body").querySelectorAll("[data-q]").forEach(b => b.onclick = () => play(all.find(q => q.id === b.dataset.q)));
  }

  /* ---------- playing a quest ---------- */
  let cur = null;
  function partsHTML(s) {
    return `<div class="qs-parts">${(s.parts || []).map(p => `<button class="qs-part" title="${esc(p.g)}"><span class="qs-r">${p.r && p.r !== p.t ? esc(p.r) : "&nbsp;"}</span><span class="jp">${esc(p.t)}</span><span class="qs-g">${esc(p.g)}</span></button>`).join("") || `<span class="jp">${esc(s.jp)}</span>`}</div>`;
  }
  function play(q) {
    cur = {q, i: 0, phase: "listen", said: [], right: 0};
    step();
    document.querySelector("#v-quests").scrollIntoView({block: "start"});
  }
  function frame(inner, progress) {
    const q = cur.q;
    $("#qs-body").innerHTML = `<div class="qs-play">
      <div class="row"><button class="sm" id="qs-back">← Quests</button><span class="sp"></span><span class="small muted">${esc(q.ic)} ${esc(q.name)}</span></div>
      <div class="qs-bar"><i style="width:${Math.round(progress * 100)}%"></i></div>
      <p class="qs-can">🎯 ${esc(q.can)}</p>
      ${inner}</div>`;
    $("#qs-back").onclick = () => { cur = null; renderMap(); };
  }
  const kanaOf = s => (s.kana || s.jp).replace(/\s/g, "");
  function step() {
    const q = cur.q, n = q.s.length, total = n * 2 + 1;
    if (cur.i < n) {
      const s = q.s[cur.i];
      if (cur.phase === "listen") {
        frame(`<div class="qs-card"><div class="small muted">Line ${cur.i + 1} of ${n} · Listen and understand</div>
          ${partsHTML(s)}
          <div class="qs-ro">${esc(N.romaOf(s.kana || s.jp))}</div>
          <div class="qs-en">${esc(s.en)}</div>
          ${s.note ? `<div class="small muted qs-note">💡 ${esc(s.note)}</div>` : ""}
          <div class="row" style="margin-top:14px"><button class="sm" id="qs-hear">▶ Hear it</button><button class="sm" id="qs-slow">🐢 Slowly</button><span class="sp"></span><button class="pri" id="qs-next">Now say it →</button></div></div>`,
          (cur.i * 2) / total);
        $("#qs-hear").onclick = () => N.say(s.jp);
        $("#qs-slow").onclick = () => { try { const u = new SpeechSynthesisUtterance(s.jp); u.lang = "ja-JP"; u.rate = 0.6; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { N.say(s.jp); } };
        $("#qs-next").onclick = () => { cur.phase = "say"; step(); };
        $("#qs-body").querySelectorAll(".qs-part").forEach(b => b.onclick = () => { b.classList.toggle("show"); N.say(b.querySelector(".jp").textContent); });
        N.say(s.jp);
      } else {
        frame(`<div class="qs-say" id="qs-say"></div><div class="row" style="margin-top:12px"><span class="sp"></span><button class="pri" id="qs-cont" disabled>Continue →</button></div>`, (cur.i * 2 + 1) / total);
        const cont = $("#qs-cont");
        cont.onclick = () => { cur.i++; cur.phase = "listen"; step(); };
        if (!window.SPEAK || !SPEAK.supported) { $("#qs-say").innerHTML = `<div class="sp-res bad">This browser can't listen, so say it out loud to yourself and continue. (Speaking checks work in Chrome, Edge, and Safari on iPhone.)</div>`; cont.disabled = false; cur.said.push(null); return; }
        let got = null;
        SPEAK.ask({jp: s.jp, kana: kanaOf(s), en: s.en, id: "s:" + s.id}, $("#qs-say"), {title: `Line ${cur.i + 1} of ${n} · Say it out loud`, skipLabel: "Skip",
          onResult: r => { got = r; cont.disabled = false; }}).then(() => { cur.said.push(got ? got.score : null); cur.i++; cur.phase = "listen"; step(); });
        cont.onclick = () => { cur.said.push(got ? got.score : null); cur.i++; cur.phase = "listen"; step(); };
      }
      return;
    }
    if (cur.phase !== "check") { cur.phase = "check"; cur.ci = 0; cur.qs = makeChecks(q); }
    if (cur.ci < cur.qs.length) {
      const c = cur.qs[cur.ci];
      frame(`<div class="qs-card"><div class="small muted">Check ${cur.ci + 1} of ${cur.qs.length} · What does it mean?</div>
        <div class="qs-big jp">${esc(c.jp)}</div><button class="sm" id="qs-hear">▶ Hear it</button>
        <div class="qs-opts">${c.opts.map((o, k) => `<button class="qs-opt" data-k="${k}">${esc(o)}</button>`).join("")}</div><div id="qs-fb"></div></div>`,
        (n * 2 + cur.ci / cur.qs.length) / total);
      $("#qs-hear").onclick = () => N.say(c.jp); N.say(c.jp);
      $("#qs-body").querySelectorAll(".qs-opt").forEach(b => b.onclick = () => {
        const ok = c.opts[+b.dataset.k] === c.en;
        $("#qs-body").querySelectorAll(".qs-opt").forEach(x => { x.disabled = true; if (c.opts[+x.dataset.k] === c.en) x.classList.add("right"); });
        if (!ok) b.classList.add("wrong"); else cur.right++;
        $("#qs-fb").innerHTML = `<div class="row" style="margin-top:12px"><b>${ok ? "✓ Right!" : "Not quite."}</b><span class="sp"></span><button class="pri" id="qs-n">Next →</button></div>`;
        $("#qs-n").onclick = () => { cur.ci++; step(); };
      });
      return;
    }
    finish();
  }
  function makeChecks(q) {
    const pool = (N.D.sent || []).filter(s => s.lvl === q.lvl);
    return q.s.slice(0, 3).map(s => {
      const others = pool.filter(x => x.en !== s.en).sort(() => Math.random() - .5).slice(0, 3).map(x => x.en);
      return {jp: s.jp, en: s.en, opts: [s.en, ...others].sort(() => Math.random() - .5)};
    });
  }
  function finish() {
    const q = cur.q, said = cur.said.filter(x => x != null);
    const speak = said.length ? said.reduce((a, b) => a + b, 0) / said.length : 0.7;
    const check = cur.qs.length ? cur.right / cur.qs.length : 1;
    const stars = Math.max(1, Math.round((speak * 0.5 + check * 0.5) * 3));
    P.done[q.id] = Math.max(P.done[q.id] || 0, stars); save();
    const added = N.addCards(q.s.map(s => "s:" + s.id));
    const L = quests().filter(x => x.lvl === q.lvl), next = L[L.indexOf(q) + 1];
    $("#qs-body").innerHTML = `<div class="qs-play qs-done"><div class="qs-stars">${"★".repeat(stars)}${"☆".repeat(3 - stars)}</div>
      <h3>Quest complete!</h3><p class="qs-can">✅ ${esc(q.can)}</p>
      <p class="small muted">Speaking ${Math.round(speak * 100)}% · Meaning check ${cur.right}/${cur.qs.length}${added ? ` · ${added} line${added > 1 ? "s" : ""} added to your reviews` : ""}</p>
      ${said.some(x => x < 0.92) ? `<p class="small">Lines you didn't nail are in your <a href="#review">“Say it again” list</a>.</p>` : ""}
      <div class="row" style="justify-content:center;margin-top:14px"><button class="sm" id="qs-again">↺ Redo</button><button class="sm" id="qs-map">All quests</button>${next ? `<button class="pri" id="qs-next">Next: ${esc(next.name)} →</button>` : ""}</div></div>`;
    $("#qs-again").onclick = () => play(q);
    $("#qs-map").onclick = () => { cur = null; renderMap(); };
    if (next) $("#qs-next").onclick = () => play(next);
  }

  function show() { if (!cur) renderMap(); }
  function hide() { try { speechSynthesis.cancel(); } catch (e) {} }
  window.QUESTS = {show, hide};
})();
