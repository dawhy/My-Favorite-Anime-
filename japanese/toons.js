/* Cartoons: two animated characters act out each vocabulary word and talk it through.
   Sensei Kitsune (a fox) teaches, Mochi (a cat) repeats and answers. Built live from the app's own data,
   so every word in the word list is an episode. Voices use the device's speech engine. */
(() => {
  const N = window.NIHONGO, $ = s => document.querySelector(s), esc = N.esc;
  const PK = "nihongo.toons";
  const pref = Object.assign({cat: "", lvl: "", slow: false, ro: true, en: true, mic: false}, JSON.parse(localStorage.getItem(PK) || "{}"));
  const savePref = () => localStorage.setItem(PK, JSON.stringify(pref));
  let built = false, playing = false, run = 0, word = null, history = [], hi = -1, speakTimer = null;

  /* ---------- characters (SVG) ---------- */
  const fox = `<svg viewBox="0 0 200 230" class="tc-svg" aria-hidden="true">
    <ellipse cx="100" cy="222" rx="62" ry="7" fill="#0002"/>
    <path d="M60 225 Q60 150 100 148 Q140 150 140 225Z" fill="#3b5bb5"/><path d="M84 150 L100 178 L116 150" fill="#fff"/>
    <path d="M100 178 L94 196 L100 206 L106 196Z" fill="#c8291c"/>
    <g class="tc-head">
      <path d="M38 40 L62 92 L30 92Z" fill="#e8742a"/><path d="M42 54 L56 88 L36 88Z" fill="#3a2418"/>
      <path d="M162 40 L138 92 L170 92Z" fill="#e8742a"/><path d="M158 54 L144 88 L164 88Z" fill="#3a2418"/>
      <path d="M30 96 Q34 60 100 58 Q166 60 170 96 Q168 140 100 158 Q32 140 30 96Z" fill="#f08a3c"/>
      <path d="M58 118 Q100 104 142 118 Q132 152 100 158 Q68 152 58 118Z" fill="#fff6ea"/>
      <g class="tc-eyes"><ellipse cx="74" cy="100" rx="7" ry="9" fill="#1d1a22"/><ellipse cx="126" cy="100" rx="7" ry="9" fill="#1d1a22"/>
        <circle cx="76" cy="97" r="2.4" fill="#fff"/><circle cx="128" cy="97" r="2.4" fill="#fff"/></g>
      <circle cx="74" cy="100" r="17" fill="none" stroke="#2a2a33" stroke-width="3"/><circle cx="126" cy="100" r="17" fill="none" stroke="#2a2a33" stroke-width="3"/>
      <path d="M91 100 L109 100" stroke="#2a2a33" stroke-width="3"/>
      <ellipse cx="100" cy="124" rx="7" ry="5" fill="#2a1a14"/>
      <ellipse class="tc-mouth" cx="100" cy="139" rx="9" ry="2.5" fill="#7a1d22"/>
    </g></svg>`;
  const cat = `<svg viewBox="0 0 200 230" class="tc-svg" aria-hidden="true">
    <ellipse cx="100" cy="222" rx="58" ry="7" fill="#0002"/>
    <path d="M150 210 Q190 190 176 150" stroke="#f4f1ec" stroke-width="12" fill="none" stroke-linecap="round" class="tc-tail"/>
    <path d="M64 225 Q62 156 100 152 Q138 156 136 225Z" fill="#ef6f8c"/><circle cx="100" cy="186" r="6" fill="#ffd34d"/>
    <g class="tc-head">
      <path d="M40 46 L70 84 L36 96Z" fill="#f4f1ec" stroke="#d9d2c7" stroke-width="2"/><path d="M46 60 L62 82 L42 88Z" fill="#f6b3c2"/>
      <path d="M160 46 L130 84 L164 96Z" fill="#f4f1ec" stroke="#d9d2c7" stroke-width="2"/><path d="M154 60 L138 82 L158 88Z" fill="#f6b3c2"/>
      <ellipse cx="100" cy="108" rx="68" ry="56" fill="#f4f1ec" stroke="#d9d2c7" stroke-width="2"/>
      <path d="M100 52 Q92 66 100 74 Q108 66 100 52Z" fill="#a8a29a"/>
      <g class="tc-eyes"><ellipse cx="74" cy="104" rx="9" ry="12" fill="#1d1a22"/><ellipse cx="126" cy="104" rx="9" ry="12" fill="#1d1a22"/>
        <circle cx="77" cy="99" r="3.4" fill="#fff"/><circle cx="129" cy="99" r="3.4" fill="#fff"/></g>
      <ellipse cx="58" cy="124" rx="9" ry="5" fill="#f6b3c2" opacity=".8"/><ellipse cx="142" cy="124" rx="9" ry="5" fill="#f6b3c2" opacity=".8"/>
      <path d="M95 118 L105 118 L100 124Z" fill="#e5788f"/>
      <path d="M40 116 L18 112 M40 124 L18 128 M160 116 L182 112 M160 124 L182 128" stroke="#b9b1a6" stroke-width="2"/>
      <ellipse class="tc-mouth" cx="100" cy="133" rx="8" ry="2.5" fill="#7a1d22"/>
    </g></svg>`;

  const BG = {"Food & drink": ["#ffe7c2", "#ffcf8a"], "Nature & weather": ["#cdeccf", "#8fd19a"], "Places & travel": ["#d5e6ff", "#9cc2ff"],
    "Home & daily life": ["#f6e3d3", "#e8c4a5"], "Body & health": ["#ffe0e6", "#ffb8c6"], "Anime & pop culture": ["#eadcff", "#c4a8ff"],
    "Time & calendar": ["#e0ecf7", "#b4cfe8"], "School & work": ["#e6f0d8", "#c3dca2"], "Feelings & personality": ["#ffe3ef", "#ffb3d1"],
    "Business & formal": ["#e3e6ec", "#bcc4d2"], "Colors & shapes": ["#fff1b8", "#ffd66b"], "People & family": ["#ffe9d6", "#ffc89e"]};

  /* ---------- speech: returns a promise that ends when the line is spoken ---------- */
  const voices = () => { try { return speechSynthesis.getVoices(); } catch (e) { return []; } };
  function pickVoice(lang, who) {
    const vs = voices().filter(v => lang === "ja" ? /^ja/i.test(v.lang) : /^en/i.test(v.lang));
    if (!vs.length) return null;
    // two different voices if the device has them, so the characters sound different
    const male = vs.find(v => /otoya|ichiro|keita|male|daniel|alex|fred/i.test(v.name)), fem = vs.find(v => /kyoko|haruka|ayumi|nanami|female|samantha|karen/i.test(v.name));
    return (who === "fox" ? male || vs[0] : fem || vs[vs.length - 1] || vs[0]);
  }
  function speak(text, lang, who, id) {
    return new Promise(res => {
      const est = Math.min(9000, 700 + text.length * (lang === "ja" ? 230 : 75) * (pref.slow ? 1.35 : 1));
      let done = false; const fin = () => { if (done) return; done = true; talk(who, false); clearTimeout(t); res(); };
      const t = setTimeout(fin, est + 2500);
      talk(who, true);
      if (!("speechSynthesis" in window)) { setTimeout(fin, est); return; }
      try {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = lang === "ja" ? "ja-JP" : "en-US";
        const v = pickVoice(lang, who); if (v) u.voice = v;
        u.pitch = who === "cat" ? 1.45 : 0.85; u.rate = (lang === "ja" ? 0.9 : 1) * (pref.slow ? 0.75 : 1);
        u.onend = fin; u.onerror = () => setTimeout(fin, est);
        window.__toonUtt = u;
        if (!v && lang === "ja" && voices().length) { setTimeout(fin, est); return; }   // no Japanese voice: keep the cartoon moving on captions
        speechSynthesis.speak(u);
      } catch (e) { setTimeout(fin, est); }
    });
  }
  function talk(who, on) {
    const el = $("#tc-" + who); if (!el) return;
    el.classList.toggle("talking", on);
    clearInterval(el._m);
    const m = el.querySelector(".tc-mouth");
    if (on) { let k = 0; el._m = setInterval(() => { k++; m.setAttribute("ry", [2.5, 9, 5, 11, 3, 7][k % 6]); m.setAttribute("rx", [9, 8, 10, 7, 9, 8][k % 6]); }, 110); }
    else { m.setAttribute("ry", 2.5); m.setAttribute("rx", 9); }
  }
  const wait = ms => new Promise(r => setTimeout(r, ms));

  /* ---------- episodes ---------- */
  const shortEn = en => String(en || "").split(/[;,(]/)[0].trim() || en;
  const roma = k => N.romaOf(k);
  function exampleFor(v) {
    const L = (N.D.sent || []).filter(s => s.jp.includes(v.jp) && s.jp.length <= 40);
    return L.sort((a, b) => a.jp.length - b.jp.length)[0] || null;
  }
  function pool() {
    return (N.D.vocab || []).filter(v => v.pic && (!pref.cat || v.cat === pref.cat) && (!pref.lvl || String(v.lvl) === pref.lvl));
  }
  function nextWord() {
    if (hi < history.length - 1) return history[++hi];
    const P = pool(); if (!P.length) return null;
    let v; for (let i = 0; i < 6; i++) { v = P[Math.floor(Math.random() * P.length)]; if (!history.slice(-30).includes(v)) break; }
    history.push(v); hi = history.length - 1; return v;
  }
  function script(v) {
    const ex = exampleFor(v), en = shortEn(v.en);
    const L = [
      {who: "fox", lang: "ja", jp: `今日の言葉は「${v.jp}」です。`, kana: `きょう の ことば は 「${v.kana}」 です。`, en: `Today's word is "${v.jp}".`, prop: "in"},
      {who: "cat", lang: "ja", jp: `${v.kana}！`, kana: v.kana, en: "(repeating)", prop: "bounce"},
      ...(pref.mic && window.SPEAK?.supported ? [{who: "fox", lang: "ja", jp: "一緒に言ってみて！", kana: "いっしょ に いって みて！", en: "Your turn: say it!", you: 1}] : []),
      {who: "fox", lang: "ja", jp: `${v.jp}は英語で何ですか？`, kana: `${v.kana} は えいご で なん です か？`, en: `What is ${v.jp} in English?`},
      {who: "cat", lang: "en", jp: `${en}!`, en: `It means "${v.en}".`, prop: "spin"},
    ];
    if (ex) L.push({who: "fox", lang: "ja", jp: ex.jp, kana: ex.kana, en: ex.en, ex: 1},
                   {who: "cat", lang: "ja", jp: "なるほど！", kana: "なるほど！", en: "I see!"});
    else L.push({who: "fox", lang: "ja", jp: `もう一度。${v.jp}。`, kana: `もう いちど。${v.kana}。`, en: `One more time: ${v.jp}.`},
                {who: "cat", lang: "ja", jp: `${v.kana}！`, kana: v.kana, en: "(repeating)", prop: "bounce"});
    L.push({who: "fox", lang: "ja", jp: "よくできました！", kana: "よく できました！", en: "Well done!", prop: "out"});
    return L;
  }
  function setScene(v) {
    const [a, b] = BG[v.cat] || ["#e7ecff", "#c9d3ff"];
    $("#tc-stage").style.background = `linear-gradient(${a}, ${b})`;
    $("#tc-prop").innerHTML = `<span class="tc-emoji">${esc(v.pic)}</span><span class="tc-word jp">${esc(v.jp)}</span>`;
    $("#tc-meta").innerHTML = `<span class="chip">${esc(v.cat)}</span><span class="chip r">N${esc(v.lvl)}</span><span class="small muted">${esc(v.pos || "")}</span>`;
    $("#tc-add").textContent = "+ Add to reviews"; $("#tc-add").disabled = false;
  }
  function showLine(line) {
    ["fox", "cat"].forEach(w => { const b = $("#tb-" + w); b.hidden = w !== line.who; });
    const b = $("#tb-" + line.who);
    b.innerHTML = `<div class="${line.lang === "ja" ? "jp" : ""}">${esc(line.jp)}</div>`;
    b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop");
    $("#tc-cap").innerHTML = `<div class="tc-cjp ${line.lang === "ja" ? "jp" : ""}">${esc(line.jp)}</div>` +
      (pref.ro && line.kana ? `<div class="tc-cro">${esc(roma(line.kana))}</div>` : "") +
      (pref.en && line.lang === "ja" ? `<div class="tc-cen">${esc(line.en)}</div>` : "");
    const p = $("#tc-prop");
    if (line.prop) { p.className = "tc-prop " + line.prop; }
  }
  async function episode(v, my) {
    setScene(v);
    for (const line of script(v)) {
      if (my !== run) return;
      showLine(line);
      await speak(line.jp.replace(/[「」]/g, ""), line.lang, line.who);
      if (my !== run) return;
      if (line.you) {   // the learner's turn: listen, check, react
        const box = $("#tc-speak");
        const r = await window.SPEAK.ask({jp: v.jp, kana: v.kana, en: v.en, id: "v:" + v.jp + "|" + v.kana}, box,
          {title: "Your turn: say it", auto: true, closeOnResult: true, skipLabel: "Skip"});
        box.innerHTML = "";
        if (my !== run) return;
        if (r && r.score >= 0.92) { showLine({who: "cat", lang: "ja", jp: "すごい！", kana: "すごい！", en: "Amazing!", prop: "spin"}); await speak("すごい！", "ja", "cat"); }
        else if (r) {
          const again = {who: "fox", lang: "ja", jp: `おしい！「${v.kana}」です。`, kana: `おしい！「${v.kana}」 です。`, en: `So close! It's "${v.kana}".`};
          showLine(again); await speak(again.jp.replace(/[「」]/g, ""), "ja", "fox");
        }
        if (my !== run) return;
      }
      await wait(pref.slow ? 650 : 380);
    }
    ["fox", "cat"].forEach(w => $("#tb-" + w).hidden = true);
    await wait(500);
  }
  async function loop(my) {
    while (playing && my === run) {
      const v = word || nextWord(); word = null;
      if (!v) { $("#tc-cap").innerHTML = `<p class="muted">No words match these filters.</p>`; stop(); return; }
      cur = v;
      await episode(v, my);
    }
  }
  let cur = null;
  function play() {
    if (playing) return;
    playing = true; run++; setBtn();
    try { speechSynthesis.cancel(); speechSynthesis.resume(); } catch (e) {}
    // iPhone only allows speech that starts inside a tap: say a silent blip now to unlock it
    try { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u); } catch (e) {}
    if (cur && !word) word = cur;
    loop(run);
  }
  function stop() {
    playing = false; run++; setBtn();
    try { speechSynthesis.cancel(); } catch (e) {}
    talk("fox", false); talk("cat", false);
  }
  function skip(dir) {
    const wasPlaying = playing; stop();
    if (dir < 0) { if (hi > 0) hi--; word = history[hi]; } else word = nextWord();
    cur = word; setScene(word); showLine(script(word)[0]);
    if (wasPlaying) { word = cur; play(); }
  }
  function setBtn() { const b = $("#tc-play"); if (b) { b.textContent = playing ? "❚❚ Pause" : "▶ Play"; b.classList.toggle("pri", !playing); } }

  /* ---------- page ---------- */
  function build() {
    const cats = [...new Set((N.D.vocab || []).map(v => v.cat))].sort();
    $("#tc-body").innerHTML = `
    <div class="tc-wrap">
      <div class="tc-stage" id="tc-stage">
        <div class="tc-sun"></div><div class="tc-cloud c1"></div><div class="tc-cloud c2"></div>
        <div class="tc-ground"></div>
        <div class="tc-char fox" id="tc-fox">${fox}<div class="tc-name">Kitsune-sensei</div></div>
        <div class="tc-prop" id="tc-prop"></div>
        <div class="tc-char cat" id="tc-cat">${cat}<div class="tc-name">Mochi</div></div>
        <div class="tc-bubble fox" id="tb-fox" hidden></div>
        <div class="tc-bubble cat" id="tb-cat" hidden></div>
      </div>
      <div class="tc-speak" id="tc-speak"></div>
      <div class="tc-cap" id="tc-cap"><p class="muted">Press <b>Play</b>: Kitsune-sensei and Mochi will act out a word, say it, and use it in a sentence. Episodes keep going, one word after another.</p></div>
      <div class="row tc-ctl">
        <button id="tc-prev" class="sm" aria-label="Previous word">⏮</button>
        <button id="tc-play" class="pri">▶ Play</button>
        <button id="tc-next" class="sm" aria-label="Next word">⏭</button>
        <button id="tc-slow" class="sm">${pref.slow ? "0.75×" : "1×"}</button>
        <button id="tc-ro" class="sm ${pref.ro ? "on" : ""}">Ro</button>
        <button id="tc-en" class="sm ${pref.en ? "on" : ""}">EN</button>
        <button id="tc-mic" class="sm ${pref.mic ? "on" : ""}" title="The characters ask you to say each word, and check it">🎤 Speak along</button>
        <span class="sp"></span>
        <button id="tc-add" class="sm">+ Add to reviews</button>
      </div>
      <div class="row tc-ctl" id="tc-meta"></div>
      <div class="row tc-ctl">
        <label class="small">Topic <select id="tc-cat-f"><option value="">All topics</option>${cats.map(c => `<option ${c === pref.cat ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></label>
        <label class="small">Level <select id="tc-lvl-f"><option value="">All levels</option>${[5, 4, 3, 2, 1].map(l => `<option value="${l}" ${String(l) === pref.lvl ? "selected" : ""}>JLPT N${l}</option>`).join("")}</select></label>
      </div>
      <p class="small muted">The characters speak with your device's voices. If you hear nothing, install a Japanese voice (iPhone: Settings → Accessibility → Spoken Content → Voices → Japanese; Android: Settings → Text-to-speech → Google → Install voice data → Japanese). Captions keep playing either way.</p>
    </div>`;
    $("#tc-play").onclick = () => playing ? stop() : play();
    $("#tc-next").onclick = () => skip(1);
    $("#tc-prev").onclick = () => skip(-1);
    $("#tc-slow").onclick = e => { pref.slow = !pref.slow; savePref(); e.target.textContent = pref.slow ? "0.75×" : "1×"; };
    $("#tc-ro").onclick = e => { pref.ro = !pref.ro; savePref(); e.target.classList.toggle("on", pref.ro); };
    $("#tc-mic").onclick = e => { pref.mic = !pref.mic; savePref(); e.target.classList.toggle("on", pref.mic);
      if (pref.mic && !window.SPEAK?.supported) $("#tc-speak").innerHTML = `<p class="small" style="color:var(--red)">This browser can't listen. Use Chrome or Edge (computer or Android), or Safari on iPhone.</p>`; };
    $("#tc-en").onclick = e => { pref.en = !pref.en; savePref(); e.target.classList.toggle("on", pref.en); };
    $("#tc-add").onclick = e => { if (!cur) return; const n = N.addCards(["v:" + cur.jp + "|" + cur.kana]); e.target.textContent = n ? "✓ Added" : "Already in reviews"; e.target.disabled = true; };
    const refilter = () => { history = history.slice(0, hi + 1); const was = playing; stop(); word = nextWord(); cur = word; if (word) { setScene(word); showLine(script(word)[0]); } if (was) play(); };
    $("#tc-cat-f").onchange = e => { pref.cat = e.target.value; savePref(); refilter(); };
    $("#tc-lvl-f").onchange = e => { pref.lvl = e.target.value; savePref(); refilter(); };
    built = true;
    const v = nextWord(); if (v) { cur = v; setScene(v); }
  }
  function show() {
    if (!(N.D.vocab || []).length) { $("#tc-body").innerHTML = `<p class="muted">Loading words…</p>`; setTimeout(show, 300); return; }
    if (!built) build();
    voices();
  }
  function hide() { if (playing) stop(); }
  window.TOONS = {show, hide};
})();
