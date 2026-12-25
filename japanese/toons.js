/* Cartoons: two animated characters act out each vocabulary word and talk it through.
   The samurai master ("fox" in the code, after the first drawing) teaches, his student Kenta ("cat") repeats and answers. Built live from the app's own data,
   so every word in the word list is an episode. Voices are recordings in voices/ (made by
   scripts/build_voices.py); a line with no recording falls back to the device's speech engine. */
(() => {
  const N = window.NIHONGO, $ = s => document.querySelector(s), esc = N.esc;
  const PK = "nihongo.toons";
  const pref = Object.assign({cat: "", lvl: "", slow: false, ro: true, en: true, mic: false}, JSON.parse(localStorage.getItem(PK) || "{}"));
  const savePref = () => localStorage.setItem(PK, JSON.stringify(pref));
  let built = false, playing = false, run = 0, word = null, history = [], hi = -1, speakTimer = null;

  /* ---------- characters (SVG) ---------- */
  const fox = `<svg viewBox="0 0 200 230" class="tc-svg" aria-hidden="true">
    <ellipse cx="100" cy="222" rx="66" ry="7" fill="#0003"/>
    <path d="M150 128 L182 34" stroke="#24242b" stroke-width="7" stroke-linecap="round"/><path d="M143 131 L160 137" stroke="#d9a62e" stroke-width="6" stroke-linecap="round"/>
    <path d="M40 226 Q46 160 78 148 L122 148 Q154 160 160 226Z" fill="#2c3a5c"/><path d="M30 178 Q44 150 72 150 L66 196Z M170 178 Q156 150 128 150 L134 196Z" fill="#22304f"/>
    <path d="M78 148 L100 196 L122 148Z" fill="#e4dfd2"/><path d="M78 148 L100 196 L104 188 L86 148Z M122 148 L100 196 L96 188 L114 148Z" fill="#1c2742"/><rect x="50" y="202" width="100" height="12" fill="#24242b"/>
    <g class="tc-head">
      <path d="M90 32 Q100 12 110 32 L108 44 L92 44Z" fill="#cfcdc8"/><rect x="90" y="38" width="20" height="7" rx="2" fill="#a8231c"/>
      <path d="M54 96 Q50 46 100 42 Q150 46 146 96 L138 84 Q100 66 62 84Z" fill="#cfcdc8"/>
      <path d="M60 86 Q64 60 100 60 Q136 60 140 86 L138 118 Q130 148 100 152 Q70 148 62 118Z" fill="#e9bd92"/><path d="M57 96 q-7 8 4 20 M143 96 q7 8 -4 20" fill="#e0b083"/>
      <path d="M62 116 Q68 126 82 124 Q100 114 118 124 Q132 126 138 116 Q138 160 100 190 Q62 160 62 116Z" fill="#ecebe6"/>
      <g class="tc-eyes"><path d="M70 98 Q80 91 90 99 Q80 105 70 98Z M110 99 Q120 91 130 98 Q120 105 110 99Z" fill="#fff"/><circle cx="81" cy="98" r="4" fill="#1d1a22"/><circle cx="119" cy="98" r="4" fill="#1d1a22"/></g>
      <path d="M66 84 L92 92 L91 86 L70 76Z M134 84 L108 92 L109 86 L130 76Z" fill="#dedcd6"/><path d="M126 78 L134 112" stroke="#a8604c" stroke-width="3" stroke-linecap="round"/>
      <path d="M100 98 L95 114 L105 114" fill="none" stroke="#b98a62" stroke-width="3" stroke-linejoin="round"/>
      <ellipse class="tc-mouth" cx="100" cy="132" rx="9" ry="2.5" fill="#5a1d1a"/>
    </g></svg>`;
  const cat = `<svg viewBox="0 0 200 230" class="tc-svg" aria-hidden="true">
    <ellipse cx="100" cy="222" rx="66" ry="7" fill="#0003"/>
    <path d="M46 126 L16 40" stroke="#24242b" stroke-width="7" stroke-linecap="round"/><path d="M39 135 L56 128" stroke="#d9a62e" stroke-width="6" stroke-linecap="round"/>
    <path d="M44 226 Q50 162 80 150 L120 150 Q150 162 156 226Z" fill="#a8231c"/><path d="M26 160 L72 150 L68 190 L32 196Z M174 160 L128 150 L132 190 L168 196Z" fill="#24242b"/>
    <path d="M30 170 L70 162 M31 182 L69 175 M170 170 L130 162 M169 182 L131 175" stroke="#d9a62e" stroke-width="3"/>
    <path d="M60 172 L140 172 M57 188 L143 188 M54 204 L146 204" stroke="#24242b" stroke-width="5"/><path d="M80 150 L100 176 L120 150Z" fill="#24242b"/>
    <g class="tc-head">
      <path d="M50 92 L40 52 L62 58 L66 28 L88 46 L104 18 L118 44 L142 28 L142 58 L162 54 L150 92Z" fill="#17131a"/>
      <path d="M58 84 Q62 58 100 58 Q138 58 142 84 L138 116 Q128 142 100 152 Q72 142 62 116Z" fill="#f0c8a0"/><path d="M56 94 q-7 8 5 20 M144 94 q7 8 -5 20" fill="#e6ba90"/>
      <path d="M54 76 Q100 60 146 76 L146 90 Q100 74 54 90Z" fill="#f2efe8"/><circle cx="100" cy="75" r="6" fill="#c8291c"/><path d="M54 84 L30 96 L38 78Z" fill="#f2efe8"/>
      <g class="tc-eyes"><path d="M68 104 Q80 94 92 105 Q80 113 68 104Z M108 105 Q120 94 132 104 Q120 113 108 105Z" fill="#fff"/><circle cx="81" cy="104" r="5" fill="#1d1a22"/><circle cx="119" cy="104" r="5" fill="#1d1a22"/></g>
      <path d="M64 92 L92 100 L91 95 L66 86Z M136 92 L108 100 L109 95 L134 86Z" fill="#17131a"/>
      <path d="M100 104 L96 119 L104 119" fill="none" stroke="#c4946c" stroke-width="3" stroke-linejoin="round"/><path d="M124 118 L134 126" stroke="#b0634c" stroke-width="3" stroke-linecap="round"/>
      <ellipse class="tc-mouth" cx="100" cy="133" rx="9" ry="2.5" fill="#5a1d1a"/>
    </g></svg>`;

  const BG = {"Food & drink": ["#ffe7c2", "#ffcf8a"], "Nature & weather": ["#cdeccf", "#8fd19a"], "Places & travel": ["#d5e6ff", "#9cc2ff"],
    "Home & daily life": ["#f6e3d3", "#e8c4a5"], "Body & health": ["#ffe0e6", "#ffb8c6"], "Anime & pop culture": ["#eadcff", "#c4a8ff"],
    "Time & calendar": ["#e0ecf7", "#b4cfe8"], "School & work": ["#e6f0d8", "#c3dca2"], "Feelings & personality": ["#ffe3ef", "#ffb3d1"],
    "Business & formal": ["#e3e6ec", "#bcc4d2"], "Colors & shapes": ["#fff1b8", "#ffd66b"], "People & family": ["#ffe9d6", "#ffc89e"]};

  /* ---------- recorded voices ----------
     voices/index.json: {common: {name: [offset, length]}, words: {"jp|kana": [pack, offset, fox, cat, english]},
     sentences: {id: [pack, offset, length]}, village: the same}. A pack is plain MP3 clips one after another, cut by byte range. */
  let vIndex = null, audio = null, audioUrl = null, endLine = null;
  const packs = new Map();
  function loadIndex() {
    return vIndex = vIndex || fetch("voices/index.json").then(r => { if (!r.ok) throw 0; return r.json(); }).catch(() => { vIndex = null; return null; });
  }
  function loadPack(name) {
    if (!packs.has(name)) {
      packs.set(name, fetch(`voices/${name}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).catch(() => { packs.delete(name); return null; }));
      if (packs.size > 24) packs.delete([...packs.keys()].find(k => k !== "common" && k !== name));
    }
    return packs.get(name);
  }
  // a clip is "intro" (common), "f:"/"c:"/"e:" + jp|kana (fox, cat, English), "s:" + sentence id, "v:" + a line of the 3D game, "k:" + hiragana, or "j:" + a kanji
  async function clip(id) {
    const ix = await loadIndex(); if (!ix) return null;
    const k = id.slice(2); let at;
    if (id[1] !== ":") at = ix.common[id] && ["common", ...ix.common[id]];
    else if (id[0] === "s") at = ix.sentences[k];
    else if (id[0] === "v") at = ix.village?.[k];
    else if (id[0] === "k") at = ix.kana?.[k];
    else if (id[0] === "j") at = ix.kanji?.[k];
    else { const w = ix.words[k]; at = w && {f: [w[0], w[1], w[2]], c: [w[0], w[1] + w[2], w[3]], e: [w[0], w[1] + w[2] + w[3], w[4]]}[id[0]]; }
    if (!at) return null;
    const buf = await loadPack(at[0]);
    return buf && buf.slice(at[1], at[1] + at[2]);
  }
  const player = () => { if (!audio) { audio = new Audio(); audio.preload = "auto"; audio.preservesPitch = audio.webkitPreservesPitch = true; } return audio; };
  const setRate = () => { if (audio) audio.defaultPlaybackRate = audio.playbackRate = pref.slow ? 0.75 : 1; };
  // say one line: its recording if there is one, else the device's voice. Ends when the line has been spoken or stop() is pressed.
  async function sayLine(line, my) {
    const parts = await Promise.all((line.rec || []).map(clip));
    if (my !== run) return;
    if (parts.length && parts.every(Boolean) && await playRec(parts, line.who)) return;
    if (my !== run) return;
    await speak(line.jp.replace(/[「」]/g, ""), line.lang, line.who);
  }
  function playRec(parts, who) {   // resolves false if the browser would not play it
    return new Promise(res => {
      const a = player(), bytes = parts.reduce((n, p) => n + p.byteLength, 0);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      audioUrl = URL.createObjectURL(new Blob(parts, {type: "audio/mpeg"}));
      let done = false;
      const fin = ok => { if (done) return; done = true; endLine = null; clearTimeout(t); a.onended = a.onerror = a.onplaying = null; talk(who, false); res(ok); };
      const t = setTimeout(() => { a.pause(); fin(true); }, bytes / 5000 / 0.75 * 1000 + 4000);   // 40 kbit/s; only if "ended" never comes
      endLine = () => { a.pause(); fin(true); };
      a.onended = () => fin(true); a.onerror = () => fin(false); a.onplaying = () => talk(who, true);
      a.src = audioUrl; setRate();
      a.play().catch(() => fin(false));
    });
  }

  /* ---------- device speech (fallback): returns a promise that ends when the line is spoken ---------- */
  const voices = () => { try { return speechSynthesis.getVoices(); } catch (e) { return []; } };
  function pickVoice(lang, who) {
    const vs = voices().filter(v => lang === "ja" ? /^ja/i.test(v.lang) : /^en/i.test(v.lang));
    if (!vs.length) return null;
    // two different voices if the device has them, so the characters sound different
    const best = v => /natural|neural|premium|enhanced|siri|online|google/i.test(v.name) ? 1 : 0;
    vs.sort((a, b) => best(b) - best(a));   // the clearest voices first
    const male = vs.find(v => /otoya|ichiro|keita|hattori|\bmale|daniel|alex|fred/i.test(v.name));
    return (who === "fox" ? male || vs[0] : male || vs[vs.length - 1] || vs[0]);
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
        u.pitch = who === "cat" ? 1 : 0.8; u.rate = (lang === "ja" ? 0.9 : 1) * (pref.slow ? 0.75 : 1);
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
    const k = v.jp + "|" + v.kana, F = "f:" + k, C = "c:" + k;
    const L = [
      {who: "fox", lang: "ja", jp: `今日の言葉は…「${v.jp}」。`, kana: `きょう の ことば は… 「${v.kana}」。`, en: `Today's word is… "${v.jp}".`, prop: "in", rec: ["intro", F]},
      {who: "cat", lang: "ja", jp: `${v.kana}！`, kana: v.kana, en: "(repeating)", prop: "bounce", rec: [C]},
      ...(pref.mic && window.SPEAK?.supported ? [{who: "fox", lang: "ja", jp: "一緒に言ってみて！", kana: "いっしょ に いって みて！", en: "Your turn: say it!", you: 1, rec: ["your"]}] : []),
      {who: "fox", lang: "ja", jp: `「${v.jp}」。英語で何ですか？`, kana: `「${v.kana}」。 えいご で なん です か？`, en: `"${v.jp}". What is it in English?`, rec: [F, "ask"]},
      {who: "cat", lang: "en", jp: /[?!]$/.test(en) ? en : `${en}!`, en: `It means "${v.en}".`, prop: "spin", rec: ["e:" + k]},
    ];
    if (ex) L.push({who: "fox", lang: "ja", jp: ex.jp, kana: ex.kana, en: ex.en, ex: 1, rec: ["s:" + ex.id]},
                   {who: "cat", lang: "ja", jp: "なるほど！", kana: "なるほど！", en: "I see!", rec: ["see"]});
    else L.push({who: "fox", lang: "ja", jp: `もう一度。${v.jp}。`, kana: `もう いちど。${v.kana}。`, en: `One more time: ${v.jp}.`, rec: ["again", F]},
                {who: "cat", lang: "ja", jp: `${v.kana}！`, kana: v.kana, en: "(repeating)", prop: "bounce", rec: [C]});
    L.push({who: "fox", lang: "ja", jp: "よくできました！", kana: "よく できました！", en: "Well done!", prop: "out", rec: ["done"]});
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
    const lines = script(v);
    lines.forEach(l => (l.rec || []).forEach(clip));   // fetch this word's recordings up front, so there are no gaps
    for (const line of lines) {
      if (my !== run) return;
      showLine(line);
      await sayLine(line, my);
      if (my !== run) return;
      if (line.you) {   // the learner's turn: listen, check, react
        const box = $("#tc-speak");
        const r = await window.SPEAK.ask({jp: v.jp, kana: v.kana, en: v.en, id: "v:" + v.jp + "|" + v.kana}, box,
          {title: "Your turn: say it", auto: true, closeOnResult: true, skipLabel: "Skip"});
        box.innerHTML = "";
        if (my !== run) return;
        if (r) {
          const reply = r.score >= 0.92 ? {who: "cat", lang: "ja", jp: "すごい！", kana: "すごい！", en: "Amazing!", prop: "spin", rec: ["wow"]}
            : {who: "fox", lang: "ja", jp: `おしい！「${v.kana}」。`, kana: `おしい！「${v.kana}」。`, en: `So close! It's "${v.kana}".`, rec: ["close", "f:" + v.jp + "|" + v.kana]};
          showLine(reply); await sayLine(reply, my);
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
  const SILENCE = (() => {   // 0.05 s of silence as a WAV
    const n = 400, h = [0x52,0x49,0x46,0x46, 36+n&255,36+n>>8,0,0, 0x57,0x41,0x56,0x45, 0x66,0x6d,0x74,0x20, 16,0,0,0, 1,0,1,0, 0x40,0x1f,0,0, 0x40,0x1f,0,0, 1,0,8,0, 0x64,0x61,0x74,0x61, n&255,n>>8,0,0];
    return "data:audio/wav;base64," + btoa(String.fromCharCode(...h, ...Array(n).fill(128)));
  })();
  function play() {
    if (playing) return;
    playing = true; run++; setBtn();
    try { speechSynthesis.cancel(); speechSynthesis.resume(); } catch (e) {}
    // iPhone only allows speech that starts inside a tap: say a silent blip now to unlock it
    try { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u); } catch (e) {}
    // the same rule for the recordings: start the shared player inside the tap, with a moment of silence
    try { const a = player(); a.src = SILENCE; a.play().catch(() => {}); } catch (e) {}
    if (cur && !word) word = cur;
    loop(run);
  }
  function stop() {
    playing = false; run++; setBtn();
    if (endLine) endLine(); else if (audio) audio.pause();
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
        <div class="tc-char fox" id="tc-fox">${fox}<div class="tc-name">The master</div></div>
        <div class="tc-prop" id="tc-prop"></div>
        <div class="tc-char cat" id="tc-cat">${cat}<div class="tc-name">Kenta</div></div>
        <div class="tc-bubble fox" id="tb-fox" hidden></div>
        <div class="tc-bubble cat" id="tb-cat" hidden></div>
      </div>
      <div class="tc-speak" id="tc-speak"></div>
      <div class="tc-cap" id="tc-cap"><p class="muted">Press <b>Play</b>: The samurai master and his student Kenta will act out a word, say it, and use it in a sentence. Episodes keep going, one word after another.</p></div>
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
      <p class="small muted">Voices: the master is <span class="jp">VOICEVOX:玄野武宏</span>, Kenta is <span class="jp">VOICEVOX:白上虎太郎</span>, and Kenta's English is Kokoro. If a recording can't load, your device's own voice reads the line. No sound? Check the volume and the silent switch.</p>
    </div>`;
    $("#tc-play").onclick = () => playing ? stop() : play();
    $("#tc-next").onclick = () => skip(1);
    $("#tc-prev").onclick = () => skip(-1);
    $("#tc-slow").onclick = e => { pref.slow = !pref.slow; savePref(); setRate(); e.target.textContent = pref.slow ? "0.75×" : "1×"; };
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
    voices(); loadIndex(); loadPack("common");
  }
  function hide() { if (playing) stop(); }
  /* the same recordings for other parts of the app (the 3D samurai game) */
  const voice = {
    unlock() { try { const a = player(); a.src = SILENCE; a.play().catch(() => {}); } catch (e) {} },
    load: ids => Promise.all(ids.map(clip)),
    stop() { voice.n++; if (endLine) endLine(); if (audio) audio.volume = 1; try { speechSynthesis.cancel(); } catch (e) {} },
    n: 0,
    async play(ids, {text = "", lang = "ja", volume = 1, rate = 1, on} = {}) {   // resolves when spoken, or when something newer replaces it
      voice.stop(); const my = voice.n, parts = await Promise.all(ids.map(clip)); if (my !== voice.n || !volume) return;
      if (parts.length && parts.every(Boolean)) {
        on?.(true); const p = playRec(parts, "none"); audio.volume = volume; audio.defaultPlaybackRate = audio.playbackRate = rate; const ok = await p; on?.(false); if (my === voice.n) audio.volume = 1;
        if (ok || my !== voice.n) return;
      }
      if (text) { on?.(true); await speak(text, lang, "none"); on?.(false); }
    }
  };
  window.TOONS = {show, hide, voice};
})();
