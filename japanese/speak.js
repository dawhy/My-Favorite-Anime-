/* Speaking practice: say a word or sentence into the microphone, get it checked, see which part was off.
   Misses are kept in a list ("Say it again") shown in Review, and the item is added to the review deck.
   Uses the browser's own speech recognition (Chrome, Edge, Safari). It checks whether the right sounds were
   understood (each kana, small っ, long vowels, ゛ marks, ん); it cannot grade pitch accent. */
(() => {
  const N = window.NIHONGO, K = window.KANA, $ = s => document.querySelector(s), esc = N.esc;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const LS = "nihongo.speak";
  let M = []; try { M = JSON.parse(localStorage.getItem(LS) || "[]"); } catch (e) {}
  const save = () => { try { localStorage.setItem(LS, JSON.stringify(M)); } catch (e) {} };

  /* ---------- turning what was heard into kana ---------- */
  let DICT = null;
  function dict() {
    if (DICT) return DICT;
    DICT = new Map();
    const add = (w, r) => { if (w && r && /[\u4e00-\u9fff々]/.test(w) && !DICT.has(w)) DICT.set(w, K.toH(r).replace(/\s/g, "")); };
    (N.D.vocab || []).forEach(v => add(v.jp, v.kana));
    (N.D.sent || []).forEach(s => (s.parts || []).forEach(p => add(p.t, p.r)));
    (N.D.kanji || []).forEach(k => (k.ex || []).forEach(e => add(e.w, e.r)));
    (N.D.kanji || []).forEach(k => {   // single kanji: kun reading first, else on reading
      const arr = x => Array.isArray(x) ? x : String(x || "").split(/[、,\s]/);
      const kun = arr(k.kun).map(x => String(x).replace(/^-/, "").replace(/[.(（].*$/, "").replace(/-/g, "")).find(Boolean);
      const on = arr(k.on).map(String).find(Boolean);
      if (!DICT.has(k.k) && (kun || on)) DICT.set(k.k, K.toH(kun || on));
    });
    DICT.maxLen = Math.max(1, ...[...DICT.keys()].map(w => w.length));
    const d = DICT; if (!(N.D.vocab || []).length) DICT = null;   // data not loaded yet: build again next time
    return d;
  }
  const PUNCT = /[\s、。，．,.!?！？「」『』（）()・〜~ー\-…"'“”]/g;
  const norm = s => K.toH(String(s || "")).replace(/[Ａ-Ｚａ-ｚ０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(PUNCT, "").toLowerCase();
  const normKeepLong = s => K.toH(String(s || "")).replace(/[\s、。，．,.!?！？「」『』（）()・〜~…"'“”]/g, "");
  function toKana(text) {
    const d = dict(); let out = "", i = 0; const s = String(text || "");
    while (i < s.length) {
      let hit = null;
      for (let L = Math.min(d.maxLen, s.length - i); L >= 1; L--) { const w = s.substr(i, L); if (d.has(w)) { hit = w; break; } }
      if (hit) { out += d.get(hit); i += hit.length; } else { out += s[i]; i++; }
    }
    return K.toH(out);
  }
  // long-vowel mark: ー after a kana becomes that kana's vowel, so "コーヒー" == "こおひい"
  const VOW = {a: "あ", i: "い", u: "う", e: "え", o: "う"};
  function unLong(s) {
    let o = "";
    for (const c of s) {
      if (c === "ー" && o) { const r = K.kanaToRomaji(o.slice(-1)); o += VOW[r.slice(-1)] || ""; } else o += c;
    }
    return o;
  }
  const kanaForm = s => unLong(normKeepLong(toKana(s))).replace(PUNCT, "");

  /* ---------- comparing ---------- */
  function lcs(a, b) {
    const n = a.length, m = b.length, T = Array.from({length: n + 1}, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i][j] = a[i] === b[j] ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
    // walk: mark each char of a as hit or miss, collect b chars that were extra
    const hitA = new Array(n).fill(false), hitB = new Array(m).fill(false); let i = 0, j = 0;
    while (i < n && j < m) { if (a[i] === b[j]) { hitA[i] = hitB[j] = true; i++; j++; } else if (T[i + 1][j] >= T[i][j + 1]) i++; else j++; }
    return {len: T[0][0], hitA, hitB};
  }
  const VOICED = {"が": "か", "ぎ": "き", "ぐ": "く", "げ": "け", "ご": "こ", "ざ": "さ", "じ": "し", "ず": "す", "ぜ": "せ", "ぞ": "そ", "だ": "た", "ぢ": "ち", "づ": "つ", "で": "て", "ど": "と", "ば": "は", "び": "ひ", "ぶ": "ふ", "べ": "へ", "ぼ": "ほ", "ぱ": "は", "ぴ": "ひ", "ぷ": "ふ", "ぺ": "へ", "ぽ": "ほ"};
  const base = c => VOICED[c] || c;
  function hintsFor(seg, heardSeg) {
    const h = [];
    if (/^[あいうえおー]$/.test(seg)) h.push("Long vowel: hold the vowel twice as long. It's an extra beat, and it can change the word (おばさん aunt vs おばあさん grandmother).");
    if (/っ/.test(seg)) h.push("Small っ: hold a short pause before the next sound (like the gap in \"bookcase\").");
    if (/[ゃゅょ]/.test(seg)) h.push("Small ゃ/ゅ/ょ: blend into one beat (きゃ = kya, not ki-ya).");
    if (/ん/.test(seg)) h.push("ん is a full beat of its own: hum it, don't swallow it.");
    if (/(.)\1|[おこそとのほもよろごぞどぼぽ]う|[えけせてねへめれげぜでべぺ]い|ー/.test(seg)) h.push("Long vowel: hold the vowel twice as long. Japanese counts it as an extra beat.");
    if (heardSeg && seg.length === heardSeg.length && [...seg].some((c, i) => c !== heardSeg[i] && base(c) === base(heardSeg[i]))) h.push("゛ / ゜ marks change the sound: か ka vs が ga, は ha vs ば ba vs ぱ pa.");
    return h;
  }
  function compare(target, alternatives) {
    const tKana = kanaForm(target.kana || target.jp), tJp = norm(target.jp);
    let best = null;
    for (const alt of alternatives) {
      const raw = alt.transcript || "";
      const exact = norm(raw) === tJp || norm(raw) === norm(target.kana || "");
      const hKana = kanaForm(raw);
      const r = lcs(tKana, hKana);
      const score = exact ? 1 : (2 * r.len) / Math.max(1, tKana.length + hKana.length);
      if (!best || score > best.score) best = {score, raw, hKana, r, exact};
    }
    if (!best) return {score: 0, heard: "", parts: [{t: tKana, ok: false}], wrong: [tKana], hints: []};
    // group the target's kana into right / wrong runs
    const parts = []; [...tKana].forEach((c, i) => {
      const ok = best.exact || best.r.hitA[i]; const last = parts[parts.length - 1];
      if (last && last.ok === ok) last.t += c; else parts.push({t: c, ok});
    });
    const heardWrong = [...best.hKana].filter((c, j) => !best.r.hitB[j]).join("");
    const wrong = best.exact ? [] : parts.filter(p => !p.ok).map(p => p.t);
    const hints = [...new Set(wrong.flatMap(w => hintsFor(w, heardWrong)))];
    return {score: best.score, heard: best.raw, heardKana: best.hKana, parts, wrong, extra: best.exact ? "" : heardWrong, hints, target: tKana};
  }

  /* ---------- listening ---------- */
  let rec = null;
  function listen(onLevel) {
    return new Promise((res, rej) => {
      if (!SR) { rej({code: "unsupported"}); return; }
      try { rec && rec.abort(); } catch (e) {}
      rec = new SR(); rec.lang = "ja-JP"; rec.interimResults = true; rec.maxAlternatives = 5; rec.continuous = false;
      let finalAlts = null, interim = "", done = false;
      const end = () => { if (done) return; done = true; clearTimeout(t); res(finalAlts || (interim ? [{transcript: interim}] : [])); };
      const t = setTimeout(() => { try { rec.stop(); } catch (e) {} }, 9000);
      rec.onresult = e => {
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const r = e.results[i];
          if (r.isFinal) finalAlts = [...r].map(a => ({transcript: a.transcript, confidence: a.confidence}));
          else interim = r[0].transcript;
        }
        onLevel && onLevel(finalAlts ? finalAlts[0].transcript : interim);
      };
      rec.onerror = e => { if (done) return; if (e.error === "no-speech" || e.error === "aborted") { end(); return; } done = true; clearTimeout(t); rej({code: e.error}); };
      rec.onend = end;
      try { rec.start(); } catch (e) { done = true; clearTimeout(t); rej({code: "start"}); }
    });
  }
  const errText = c => ({
    "unsupported": "This browser can't listen. Use Chrome or Edge (computer or Android), or Safari on iPhone.",
    "not-allowed": "The microphone is blocked. Allow microphone access for this site in your browser settings, then try again. Inside the Claude app the microphone may be off: open the website version instead.",
    "service-not-allowed": "Speech recognition is turned off on this device. On iPhone: Settings → General → Keyboard → Enable Dictation, and Settings → Siri → allow it.",
    "audio-capture": "No microphone was found.",
    "network": "Speech recognition needs an internet connection.",
    "language-not-supported": "This device can't recognise Japanese speech. Add Japanese as a dictation / keyboard language, then try again.",
  })[c] || "Couldn't listen (" + c + "). Try again.";

  /* ---------- the "say it" card ---------- */
  function record(target, res) {
    const key = target.id || "sp:" + target.jp;
    const i = M.findIndex(m => m.key === key);
    if (res.score >= 0.92) {
      if (i >= 0) { M.splice(i, 1); save(); renderList(); return "removed"; }
      return "";
    }
    const item = {key, jp: target.jp, kana: target.kana || "", en: target.en || "", heard: res.heard, wrong: res.wrong, hints: res.hints, n: 1, t: Date.now()};
    if (i >= 0) { item.n = M[i].n + 1; M.splice(i, 1); }
    M.unshift(item); M = M.slice(0, 300); save(); renderList();
    // into the review deck as well
    if (/^(v|s|kj|h|k):/.test(key)) N.addCards([key]);
    else N.addCards([key], [{jp: target.jp, kana: target.kana || target.jp, en: target.en || "", lit: "From speaking practice", lvl: 3}]);
    return "added";
  }
  function resultHTML(target, r, saved) {
    const pct = Math.round(r.score * 100);
    const grade = r.score >= 0.92 ? ["ok", "✓ Correct!", "Nice, that's it."] : r.score >= 0.7 ? ["close", "Almost!", "Close. Look at the red part."] : ["bad", "Not quite", "Listen to it again, then try once more."];
    const said = r.heard ? `<div class="sp-heard">I heard: <b class="jp">${esc(r.heard)}</b>${r.heardKana && r.heardKana !== norm(r.heard) ? ` <span class="muted small">(${esc(r.heardKana)} · ${esc(K.sentenceRomaji(r.heardKana))})</span>` : ""}</div>` : `<div class="sp-heard">I didn't hear anything. Speak a little louder and closer to the phone.</div>`;
    const marked = r.parts.map(p => `<span class="${p.ok ? "sp-ok" : "sp-bad"}">${esc(p.t)}</span>`).join("");
    const where = r.wrong.length && r.heard ? `<div class="sp-where"><b>Where it went wrong:</b> ${r.wrong.map(w => `<span class="sp-bad jp">${esc(w)}</span> <span class="small muted">(${esc(K.sentenceRomaji(w))})</span>`).join(", ")}${r.extra ? ` · you also said <span class="jp">${esc(r.extra)}</span>` : ""}</div>` : "";
    return `<div class="sp-res ${grade[0]}"><div class="row"><b class="sp-grade">${grade[1]}</b><span class="sp-pct">${pct}%</span></div>
      <div class="small">${grade[2]}</div>
      <div class="sp-target jp">${marked}</div><div class="small muted">${esc(K.sentenceRomaji(r.target))}</div>
      ${said}${where}
      ${r.hints.length ? `<ul class="sp-hints">${r.hints.map(h => `<li>${esc(h)}</li>`).join("")}</ul>` : ""}
      ${saved === "added" ? `<div class="small sp-saved">Saved to your “Say it again” list in Review.</div>` : saved === "removed" ? `<div class="small sp-saved">Fixed! Removed from your “Say it again” list.</div>` : ""}</div>`;
  }
  // Renders a practice card into box. Resolves with the result (or null if skipped).
  function ask(target, box, opts = {}) {
    return new Promise(resolve => {
      let finished = false; const finish = v => { if (finished) return; finished = true; resolve(v); };
      box.innerHTML = `<div class="sp-card">
        <div class="small muted">${esc(opts.title || "Say it out loud")}</div>
        ${opts.hide ? `<div class="sp-reveal" hidden>` : ""}
        <div class="sp-big jp">${esc(target.jp)}</div>
        ${target.kana && target.kana !== target.jp ? `<div class="jp muted">${esc(target.kana)}</div>` : ""}
        <div class="small" style="color:#d08a2e">${esc(target.ro || K.sentenceRomaji(target.kana || target.jp))}</div>
        ${target.en && !opts.hide ? `<div class="small muted">${esc(target.en)}</div>` : ""}
        ${opts.hide ? `</div>` : ""}
        <div class="row sp-btns"><button class="sp-mic pri">🎤 Tap and speak</button>${opts.hide ? "" : `<button class="sm sp-hear">▶ Hear it</button>`}<span class="sp"></span>${opts.skip !== false ? `<button class="sm sp-skip">${esc(opts.skipLabel || "Skip")}</button>` : ""}</div>
        <div class="sp-live small muted" aria-live="polite"></div>
        <div class="sp-out"></div></div>`;
      const mic = box.querySelector(".sp-mic"), live = box.querySelector(".sp-live"), out = box.querySelector(".sp-out");
      const hr = box.querySelector(".sp-hear"); if (hr) hr.onclick = () => N.say(target.kana || target.jp);
      const unhide = () => { const rv = box.querySelector(".sp-reveal"); if (rv) rv.hidden = false; };
      const sk = box.querySelector(".sp-skip"); if (sk) sk.onclick = () => { try { rec && rec.abort(); } catch (e) {} finish(null); };
      const go = async () => {
        mic.disabled = true; mic.classList.add("rec"); mic.textContent = "● Listening…"; live.textContent = "Speak now."; out.innerHTML = "";
        try { speechSynthesis.cancel(); } catch (e) {}
        try {
          const alts = await listen(t => { live.textContent = t ? "… " + t : "Speak now."; });
          const r = compare(target, alts);
          const saved = alts.length ? record(target, r) : "";
          out.innerHTML = resultHTML(target, r, saved); live.textContent = ""; unhide();
          mic.textContent = r.score >= 0.92 ? "🎤 Say it again" : "🎤 Try again";
          if (opts.onResult) opts.onResult(r);
          if (opts.closeOnResult && alts.length) setTimeout(() => finish(r), r.score >= 0.92 ? 1600 : 3800);
        } catch (e) {
          out.innerHTML = `<div class="sp-res bad">${esc(errText(e.code))}</div>`; live.textContent = "";
          mic.textContent = "🎤 Try again";
          if (opts.closeOnResult) setTimeout(() => finish(null), 5000);
        }
        mic.disabled = false; mic.classList.remove("rec");
      };
      mic.onclick = go;
      if (!SR) { out.innerHTML = `<div class="sp-res bad">${esc(errText("unsupported"))}</div>`; mic.disabled = true; }
      else if (opts.auto) setTimeout(go, 50);
    });
  }
  // Pop-up version, for the 🎤 buttons around the app
  function open(target) {
    let ov = $("#sp-ov");
    if (!ov) { ov = document.createElement("div"); ov.id = "sp-ov"; ov.className = "sp-ov"; document.body.append(ov); }
    ov.innerHTML = `<div class="sp-sheet"><button class="sp-x" aria-label="Close">×</button><div class="sp-box"></div></div>`; ov.hidden = false;
    const close = () => { try { rec && rec.abort(); } catch (e) {} ov.hidden = true; ov.innerHTML = ""; };
    ov.querySelector(".sp-x").onclick = close; ov.onclick = e => { if (e.target === ov) close(); };
    ask(target, ov.querySelector(".sp-box"), {skipLabel: "Close"}).then(close);
  }
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-speak]"); if (!b) return;
    e.stopPropagation();
    try { open(JSON.parse(b.dataset.speak)); } catch (x) {}
  });
  const btn = (jp, kana, en, id) => `<button class="sm spk" data-speak="${esc(JSON.stringify({jp, kana, en, id}))}" aria-label="Say it: practise speaking" title="Say it">🎤</button>`;

  /* ---------- list in Review ---------- */
  function renderList() {
    const box = $("#sp-list"); if (!box) return;
    const cnt = $("#sp-count"); if (cnt) cnt.textContent = M.length ? `(${M.length})` : "";
    if (!M.length) { box.innerHTML = `<p class="small muted">Nothing here yet. Tap 🎤 next to any word or sentence (or turn on “Speak along” in Cartoons) and say it. Anything you get wrong lands here, with the part to work on.</p>`; return; }
    box.innerHTML = `<div class="row" style="margin-bottom:8px"><button class="sm pri" id="sp-drill">🎤 Practise all (${M.length})</button><span class="sp"></span><button class="sm" id="sp-clear">Clear list</button></div>` +
      M.map((m, i) => `<div class="sp-item"><div class="sp-it-main"><span class="jp sp-it-jp">${esc(m.jp)}</span>${m.kana && m.kana !== m.jp ? ` <span class="jp small muted">${esc(m.kana)}</span>` : ""}
        <div class="small muted">${esc(m.en || "")}</div>
        <div class="small">Work on: ${(m.wrong || []).length ? m.wrong.map(w => `<span class="sp-bad jp">${esc(w)}</span> <span class="muted">(${esc(K.sentenceRomaji(w))})</span>`).join(", ") : "<span class=muted>the whole thing</span>"}${m.heard ? ` · you said <span class="jp">${esc(m.heard)}</span>` : ""}${m.n > 1 ? ` · missed ${m.n}×` : ""}</div>
        ${(m.hints || []).length ? `<div class="small muted">${esc(m.hints[0])}</div>` : ""}</div>
        <div class="row"><button class="sm say" data-say="${esc(m.kana || m.jp)}" aria-label="Hear it">▶</button><button class="sm" data-sp-i="${i}">🎤</button></div></div>`).join("");
    box.querySelectorAll("[data-sp-i]").forEach(b => b.onclick = () => { const m = M[+b.dataset.spI]; open({jp: m.jp, kana: m.kana, en: m.en, id: m.key}); });
    $("#sp-clear").onclick = () => { if (confirm("Clear your “Say it again” list?")) { M = []; save(); renderList(); } };
    $("#sp-drill").onclick = drill;
  }
  async function drill() {
    let ov = $("#sp-ov");
    if (!ov) { ov = document.createElement("div"); ov.id = "sp-ov"; ov.className = "sp-ov"; document.body.append(ov); }
    ov.innerHTML = `<div class="sp-sheet"><button class="sp-x" aria-label="Close">×</button><div class="sp-box"></div></div>`; ov.hidden = false;
    let stop = false; ov.querySelector(".sp-x").onclick = () => { stop = true; try { rec && rec.abort(); } catch (e) {} ov.hidden = true; };
    const list = M.slice();
    for (let i = 0; i < list.length && !stop; i++) {
      const m = list[i];
      const r = await ask({jp: m.jp, kana: m.kana, en: m.en, id: m.key}, ov.querySelector(".sp-box"), {title: `Say it again · ${i + 1} of ${list.length}`, skipLabel: "Next →", closeOnResult: true});
      if (r === null && stop) break;
    }
    if (!stop) { ov.querySelector(".sp-box").innerHTML = `<div class="sp-card"><div class="sp-big">🎉</div><p>Round done. ${M.length ? `${M.length} still on your list.` : "Your list is empty!"}</p></div>`; }
  }

  window.SPEAK = {supported: !!SR, ask, open, btn, compare, list: () => M, renderList};
})();
