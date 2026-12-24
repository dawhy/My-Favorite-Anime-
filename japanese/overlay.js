/* Picture letters: a drawing laid over a character's real strokes, so the letter itself looks like the picture.
   Drawings live in data/overlays.json (source: scripts/overlays.txt); strokes come from KanjiVG. */
(() => {
  const COL = {r: "#f2705f", o: "#f7a14a", y: "#ffd95a", g: "#86cf83", b: "#6fa8f0", l: "#cfeaff", p: "#ffb9cf", v: "#b79bea", n: "#c08a5a",
    w: "#ffffff", k: "#4a4652", a: "#bcc3cf", s: "#ffd9b8", t: "#efd9b0"};
  function shape(s) {
    const [op, ...a] = s.split(" "), line = `stroke="#0003" stroke-width="1"`;
    if (op === "c") return `<circle cx="${a[0]}" cy="${a[1]}" r="${a[2]}" fill="${COL[a[3]]}" ${line}/>`;
    if (op === "e") return `<ellipse cx="${a[0]}" cy="${a[1]}" rx="${a[2]}" ry="${a[3]}" fill="${COL[a[4]]}" ${line}/>`;
    if (op === "p") return `<path d="${a.slice(1).join(" ")}" fill="${COL[a[0]]}" ${line} stroke-linejoin="round"/>`;
    if (op === "s") return `<path d="${a.slice(2).join(" ")}" fill="none" stroke="${COL[a[0]]}" stroke-width="${a[1]}" stroke-linecap="round" stroke-linejoin="round"/>`;
    if (op === "y") return `<circle cx="${a[0]}" cy="${a[1]}" r="4" fill="#fff" stroke="#222" stroke-width="1"/><circle cx="${+a[0] + .8}" cy="${a[1]}" r="1.9" fill="#111"/>`;
    return "";
  }
  const ink = st => (st || []).map(([d]) => `<path d="${d}" fill="none" stroke="#1b1720" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round"/>`).join("");
  // art: drawing code, or null with an emoji to sit behind the strokes instead
  function svg(ch, strokes, art, emoji, extra) {
    const parts = (art || "").split(";").filter(Boolean), top = s => s[0] === "^" || s[0] === "y";
    return `<svg class="ov-svg" viewBox="0 0 109 109" role="img" aria-label="${ch}"><rect width="109" height="109" rx="9" fill="#fffdf7"/>
    <g class="ov-art">${parts.filter(s => !top(s)).map(shape).join("")}${!art && emoji ? `<text x="54.5" y="82" font-size="78" text-anchor="middle" opacity=".38">${emoji}</text>` : ""}</g>
    <g class="ov-ink">${ink(strokes)}${extra || ""}</g><g class="ov-art">${parts.filter(top).map(s => shape(s.replace("^", ""))).join("")}</g></svg>`;
  }
  /* data, fetched once and shared with the stroke-order boxes */
  const get = n => fetch("data/" + n + ".json").then(r => r.ok ? r.json() : null).catch(() => null);
  let strokesP = null, artP = null, S = null, A = null;
  const strokes = () => strokesP = strokesP || get("strokes").then(d => S = d || {});
  const art = () => artP = artP || get("overlays").then(d => A = d || {});
  const ready = () => Promise.all([strokes(), art()]);

  // が = か + two dashes, ぱ = は + a circle, small ゃ っ = their big letters drawn smaller
  const SMALL = {"ぁ": "あ", "ぃ": "い", "ぅ": "う", "ぇ": "え", "ぉ": "お", "ゃ": "や", "ゅ": "ゆ", "ょ": "よ", "っ": "つ", "ゎ": "わ",
    "ァ": "ア", "ィ": "イ", "ゥ": "ウ", "ェ": "エ", "ォ": "オ", "ャ": "ヤ", "ュ": "ユ", "ョ": "ヨ", "ッ": "ツ"};
  function base(ch) {
    const small = !!SMALL[ch], d = (SMALL[ch] || ch).normalize("NFD");
    return {b: d[0], mark: d[1] === "\u3099" ? "dak" : d[1] === "\u309a" ? "han" : "", small};
  }
  const MARK = {dak: `<path d="M87 9L94 21M98 5L105 17" stroke="#c8291c" stroke-width="5" stroke-linecap="round" fill="none"/>`,
    han: `<circle cx="97" cy="13" r="7.5" stroke="#c8291c" stroke-width="4.5" fill="#fffdf7"/>`};
  // needs ready(); returns null when we have no strokes for this character
  function draw(ch) {
    const {b, mark} = base(ch);
    if (!S || !S[b]) return null;
    const k = window.NIHONGO && NIHONGO.items.get("kj:" + ch);
    return svg(ch, S[b], A && A[b] && A[b][1], k && k.d && k.d.pic, MARK[mark]);
  }
  function caption(ch) {
    const {b, mark, small} = base(ch), c = A && A[b] && A[b][0];
    if (!c) return "";
    return mark ? `${b} with ${mark === "dak" ? "two dashes" : "a small circle"}. ${c}` : small ? `A small ${b}. ${c}` : c;
  }
  const hasArt = ch => !!(A && A[base(ch).b]);

  /* <ov-tile ch="あ" cap> draws itself wherever it appears */
  customElements.define("ov-tile", class extends HTMLElement {
    connectedCallback() {
      const ch = this.getAttribute("ch");
      this.classList.toggle("small", base(ch).small);
      ready().then(() => {
        const d = draw(ch);
        this.innerHTML = d || `<span class="ov-txt jp">${ch.replace(/[<&]/g, "")}</span>`;
        if (this.hasAttribute("cap") && caption(ch)) { const p = document.createElement("p"); p.className = "ov-cap"; p.textContent = caption(ch); this.append(p); }
      });
    }
  });
  const attr = s => String(s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
  const tile = (ch, cap) => `<ov-tile ch="${attr(ch)}"${cap ? " cap" : ""}></ov-tile>`;
  const word = s => `<div class="ov-word">${Array.from(String(s)).filter(c => !/[\s・〜～]/.test(c)).map(c => tile(c)).join("")}</div>`;
  window.OVERLAY = {svg, strokes, art, ready, draw, caption, hasArt, base, tile, word};
})();
