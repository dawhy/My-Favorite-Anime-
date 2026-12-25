{
const K = window.KANA;
const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const DAY = 864e5, MIN = 6e4;
const LV = {5:"N5",4:"N4",3:"N3",2:"N2",1:"N1"};
const STAGES = [
  {key:"kana",name:"Kindergarten",sub:"Hiragana & katakana",go:"#hiragana"},
  {key:5,name:"N5 · Beginner",sub:"First words, です/ます",go:"#words"},
  {key:4,name:"N4 · Elementary",sub:"Daily conversation",go:"#words"},
  {key:3,name:"N3 · Intermediate",sub:"Everyday reading",go:"#kanji"},
  {key:2,name:"N2 · Upper",sub:"News, work, nuance",go:"#grammar"},
  {key:1,name:"N1 · Professional",sub:"Keigo, academic, business",go:"#grammar"}];

/* ---------- data ---------- */
const D = {kanji:[], vocab:[], sent:[], gram:[], mem:null, hooks:{}};
const ITEMS = new Map();
const HIRA = K.table(false), KATA = K.table(true);
function regKana(t, pre, kind){
  for (const set of ["basic","dak","yo"]) t[set].forEach(o=>ITEMS.set(pre+(o.id||o.r),{kind,set,c:o.c,r:o.r,tip:o.tip,pic:o.pic,stage:"kana"}));
}
regKana(HIRA,"h:","hira"); regKana(KATA,"k:","kata");
K.EXT.forEach(o=>ITEMS.set("k:x"+o.r,{kind:"kata",set:"ext",c:o.c,r:o.r,pic:o.pic,stage:"kana"}));

async function getJSON(name){
  try { const r = await fetch("data/"+name+".json"); if (!r.ok) return null; return await r.json(); }
  catch(e){ return null; }
}

/* ---------- storage + SRS ---------- */
const LS = "nihongo.v1";
let S = {cards:{}, set:{newPerDay:10, reverse:false, days:[], newLog:{}}};
try { const raw = localStorage.getItem(LS); if (raw){ const o = JSON.parse(raw); S.cards = o.cards||{}; Object.assign(S.set, o.set||{}); } } catch(e){}
function saveLocal(){ try { localStorage.setItem(LS, JSON.stringify(S)); } catch(e){} }
const today = () => { const d = new Date(); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); };

function newCard(id, x){ const c = {id, st:"new", step:0, ivl:0, ef:2.5, due:Date.now(), lapses:0, reps:0, t:Date.now()}; if (x) c.x = x; return c; }
function addCards(ids, xs){
  let n = 0;
  ids.forEach((id,i)=>{ if (!S.cards[id]){ S.cards[id] = newCard(id, xs && xs[i]); n++; push(S.cards[id]); } });
  saveLocal(); refreshCounts(); return n;
}
const STEPS = [1*MIN, 10*MIN];
const fuzz = d => d < 3 ? d : Math.round(d * (0.95 + Math.random()*0.1));
// returns new card state for grade g (1 again, 2 hard, 3 good, 4 easy)
function schedule(c, g, preview){
  c = {...c}; const now = Date.now();
  if (c.st==="new" || c.st==="learn"){
    if (g===1){ c.st="learn"; c.step=0; c.due=now+STEPS[0]; }
    else if (g===2){ c.st="learn"; c.due=now+(c.step===0 ? 6*MIN : STEPS[c.step]); }
    else if (g===3){
      if (c.step+1 < STEPS.length && c.st!=="new" || (c.st==="new" && STEPS.length>1)){ c.st="learn"; c.step = c.st==="new"?1:c.step+1; }
      if (c.step >= STEPS.length || (c.st==="learn" && c.step>=STEPS.length)){ }
      if (c.st==="learn" && c.step < STEPS.length && !(c.step===STEPS.length-1 && c.reps>0 && g===3 && c._grad)){ c.due = now+STEPS[c.step]; }
    }
    else { c.st="rev"; c.ivl=4; c.due=now+4*DAY; }
  } else if (c.st==="relearn"){
    if (g===1){ c.due=now+10*MIN; }
    else { c.st="rev"; c.ivl=Math.max(1,c.ivl); c.due=now+c.ivl*DAY; }
  } else {
    if (g===1){ c.lapses++; c.ef=Math.max(1.3,c.ef-0.2); c.ivl=Math.max(1,Math.round(c.ivl*0.5)); c.st="relearn"; c.due=now+10*MIN; }
    else {
      let n;
      if (g===2){ c.ef=Math.max(1.3,c.ef-0.15); n=c.ivl*1.2; }
      else if (g===3){ n=c.ivl*c.ef; }
      else { c.ef+=0.15; n=c.ivl*c.ef*1.3; }
      n = Math.min(365, Math.max(c.ivl+1, Math.round(n)));
      c.ivl = preview ? n : fuzz(n); c.due = now + c.ivl*DAY;
    }
  }
  if (!preview){ c.reps++; c.t = now; if (c.lapses>=8) c.leech = true; }
  return c;
}
// cleaner learning-step logic: new -> step0(1m) -> step1(10m) -> graduate 1d
function sched(c, g, preview){
  const now = Date.now();
  if (c.st==="new" || c.st==="learn"){
    const o = {...c};
    const step = c.st==="new" ? -1 : c.step;
    if (g===1){ o.st="learn"; o.step=0; o.due=now+STEPS[0]; }
    else if (g===2){ o.st="learn"; o.step=Math.max(0,step); o.due=now+(step<0?6*MIN:STEPS[o.step]); }
    else if (g===3){
      const ns = step+1;
      if (ns < STEPS.length){ o.st="learn"; o.step=ns; o.due=now+STEPS[ns]; }
      else { o.st="rev"; o.ivl=1; o.due=now+DAY; }
    } else { o.st="rev"; o.ivl=4; o.due=now+4*DAY; }
    if (!preview){ o.reps++; o.t=now; }
    return o;
  }
  return schedule(c, g, preview);
}
const fmtIvl = ms => { const m = Math.round(ms/MIN); if (m<60) return m+"m"; const h=Math.round(m/60); if (h<24) return h+"h"; const d=Math.round(ms/DAY); if (d<31) return d+"d"; const mo=d/30; return (mo<12?mo.toFixed(mo<10?1:0)+"mo":(d/365).toFixed(1)+"y"); };

/* cloud sync (Claude db, per person) */
let col = null, cloudReady = false; const pend = new Map(); let flushing = false;
const safeId = id => Array.from(id).map(ch=>/[A-Za-z0-9]/.test(ch)?ch:"_"+ch.codePointAt(0).toString(16)).join("");
function push(c){ if (!col) return; pend.set(c.id, c); flush(); }
function pushSet(){ if (!col) return; pend.set("__settings", {kind:"settings", ...S.set, t:Date.now()}); flush(); }
async function flush(){
  if (flushing || !col) return; flushing = true;
  try {
    while (pend.size){
      const [id, v] = pend.entries().next().value; pend.delete(id);
      try { await col.doc(id==="__settings"?"zz_settings":safeId(id)).set(JSON.parse(JSON.stringify(v))); }
      catch(e){ if (e && e.code==="rate_limited"){ pend.set(id,v); await new Promise(r=>setTimeout(r,4000)); } }
    }
  } finally { flushing = false; }
}
async function initCloud(){
  if (!window.claude?.use) return;
  try {
    const [db, user] = await Promise.all([claude.use("db"), claude.use("user")]);
    if (!db || !user) return;
    const uid = await user.id(); if (!uid) return;
    const c = db.collection("data/users/"+uid);
    const snap = await Promise.race([c.get(), new Promise((_,rej)=>setTimeout(()=>rej(new Error("timeout")),10000))]);
    const seen = new Set();
    snap.docs.forEach(d=>{
      const v = d.data(); if (!v) return;
      if (v.kind==="settings"){ const {kind,t,...rest} = v; if (!S.set._t || t > S.set._t) { Object.assign(S.set, rest); S.set._t = t; } return; }
      if (!v.id) return; seen.add(v.id);
      const l = S.cards[v.id]; if (!l || (v.t||0) > (l.t||0)) S.cards[v.id] = {...v};
    });
    col = c; cloudReady = true;
    if (!snap.metadata?.fromCache){ Object.values(S.cards).forEach(cd=>{ if (!seen.has(cd.id)) pend.set(cd.id, cd); }); flush(); }
    saveLocal(); refreshCounts(); route();
    $("#savestate").textContent = "Progress syncs to your Claude account on every device.";
  } catch(e){ /* stay local */ }
}

/* ---------- speech ---------- */
let tts = null;
(async()=>{ try { tts = window.claude?.use ? await claude.use("tts") : null; } catch(e){} })();
let sayUtt = null, sayWarned = false;   // keep a reference: some browsers stop speech whose utterance was garbage-collected
function sayNote(html){
  let n = document.getElementById("say-note");
  if (!n){ n = document.createElement("div"); n.id = "say-note"; n.setAttribute("role","status");
    n.style.cssText = "position:fixed;left:12px;right:12px;bottom:84px;z-index:9999;max-width:520px;margin:auto;background:#1d1d22;color:#fff;border:1px solid #c33;border-radius:12px;padding:12px 40px 12px 14px;font-size:14px;line-height:1.45;box-shadow:0 6px 24px #0008";
    document.body.append(n); }
  n.innerHTML = html + `<button aria-label="Close" style="position:absolute;right:8px;top:6px;background:none;border:0;color:#fff;font-size:20px">×</button>`;
  n.querySelector("button").onclick = () => n.remove();
  clearTimeout(n._t); n._t = setTimeout(() => n.remove(), 12000);
}
function jaVoices(){ try { return speechSynthesis.getVoices().filter(v => /^ja/i.test(v.lang) || /japan|日本/i.test(v.name)); } catch(e){ return []; } }
function voicesReady(){
  return new Promise(res => {
    if (!("speechSynthesis" in window)) return res([]);
    const v = speechSynthesis.getVoices(); if (v.length) return res(v);
    const done = () => res(speechSynthesis.getVoices());
    speechSynthesis.addEventListener("voiceschanged", done, {once:true}); setTimeout(done, 1200);
  });
}
const noVoiceHelp = () => /iPhone|iPad|iPod/.test(navigator.userAgent)
  ? "iPhone: Settings → Accessibility → Spoken Content → Voices → Japanese, download a voice (Kyoko or Otoya). Also check the side switch isn't on silent and the volume is up."
  : /Android/.test(navigator.userAgent)
  ? "Android: Settings → search “Text-to-speech” → Speech Services by Google → ⚙ → Install voice data → Japanese. Then reload this page."
  : "Install a Japanese voice in your system's speech / text-to-speech settings, or open the app in Chrome or Edge, which have one built in.";
voicesReady();   // start loading the voice list now, so the first tap can speak at once
async function say(text){
  if (!text) return;
  if (tts){ try { await tts.speak(text, {language:"ja", rate:0.9}); return; } catch(e){ if (e?.code==="not_granted") tts = null; } }  // any failure: use the device voice
  if (!("speechSynthesis" in window)){ sayNote("This browser can't speak text aloud. Try Chrome, Safari or Edge."); return; }
  // iPhone only lets speech start inside the tap itself, so don't wait when the voice list is already loaded.
  const all = speechSynthesis.getVoices().length ? speechSynthesis.getVoices() : await voicesReady(), ja = jaVoices();
  const u = new SpeechSynthesisUtterance(text); u.lang = "ja-JP"; u.rate = 0.9; u.volume = 1;
  const pick = ja.find(v => v.localService) || ja[0]; if (pick) u.voice = pick;
  if (!pick && !sayWarned){ sayWarned = true; sayNote("<b>No Japanese voice on this device</b>, so words may play silently. " + noVoiceHelp()); }
  u.onerror = e => { if (e.error !== "interrupted" && e.error !== "canceled") sayNote("Couldn't play the sound (" + esc(e.error || "error") + "). " + noVoiceHelp()); };
  sayUtt = u;
  try {
    speechSynthesis.resume();                      // Chrome can get stuck "paused"
    if (speechSynthesis.speaking || speechSynthesis.pending){
      speechSynthesis.cancel();
      setTimeout(() => speechSynthesis.speak(u), 80);   // speaking straight after cancel() is dropped by some browsers
    } else speechSynthesis.speak(u);
  } catch(e){ sayNote("Couldn't play the sound. " + noVoiceHelp()); }
}
document.addEventListener("click", e=>{ const b = e.target.closest("[data-say]"); if (b){ e.stopPropagation(); say(b.dataset.say); } });

/* ---------- pictures ---------- */
const picBox = (emoji, cap, size) => emoji ? `<div class="pic ${size||""}"><span class="em" aria-hidden="true">${esc(emoji)}</span>${cap?`<span class="cap">${cap}</span>`:""}</div>` : "";
const kanaPic = it => it.pic ? picBox(it.pic[1], `<span class="jp">${esc(it.pic[0]).replace(esc(it.c), `<b>${esc(it.c)}</b>`)}</span> · ${esc(it.pic[2])}`) : "";

/* ---------- picture memory hooks for words ---------- */
// Hand-written hook, or the loanword it comes from, or the pictures of its kanji. null when there is none.
function wordHook(v){
  const h = D.hooks[v.jp+"|"+v.kana];
  if (h) return {pics:[h[0], v.pic], text:h[1]};
  if (/^[ァ-ヶー・]+$/.test(v.jp)) return {pics:["🗣️", v.pic], text:`A borrowed word. Say ${K.kanaToRomaji(v.kana).toUpperCase()} out loud and listen for "${v.en.split(/[;(,]/)[0].trim()}".`};
  const ks = [...new Set(v.jp)].map(c=>ITEMS.get("kj:"+c)).filter(Boolean).map(i=>i.d);
  if (!ks.length) return null;
  return {pics:[...ks.map(k=>k.pic), v.pic], text:ks.map(k=>`${k.k} ${k.m.split(/[,;]/)[0].trim()}`).join(" + ")+` → ${v.en.split(/[;(]/)[0].trim()}.`};
}
const hookHTML = v => { const h = wordHook(v), own = SK.elab[vid(v)];
  return (h ? `<div class="hook"><div class="hook-p" aria-hidden="true">${h.pics.filter(Boolean).map((p,i,a)=>`<span class="em">${esc(p)}</span>${i<a.length-1?`<i>${i===a.length-2?"→":"+"}</i>`:""}`).join("")}</div><p>${esc(h.text)}</p></div>` : "")
    + (own ? `<div class="rv-note">✍️ <b>Your hook:</b> ${esc(own)}</div>` : ""); };
const wordPics = v => (v.jp!==v.kana ? OVERLAY.word(v.jp) : "") + OVERLAY.word(v.kana);
function hookDlg(v){
  const id = vid(v);
  openDlg(`<div class="hk"><div class="row"><h3 class="jp" style="margin:0;font-size:32px">${esc(v.jp)}</h3><span class="muted">${esc(romaOf(v.kana))}</span><button class="sm say" data-say="${esc(v.kana)}">▶ Hear</button></div>
    <p style="font-size:20px;margin:6px 0"><b>${esc(v.en)}</b></p>${hookHTML(v)}
    <h3>The letters as pictures</h3>${wordPics(v)}<p class="small muted">Tap a letter to see what it's drawn as.</p><div id="hk-cap"></div>
    <label class="small" for="hk-own"><b>✍️ Your own hook</b> (shown when you review this word)</label>
    <div class="row"><input id="hk-own" style="flex:1" value="${esc(SK.elab[id]||"")}" placeholder="What does it sound or look like to you?"><button class="sm" id="hk-save">Save</button></div></div>`);
  $("#hk-save").onclick = e=>{ const t = $("#hk-own").value.trim(); if (t) SK.elab[id] = t; else delete SK.elab[id]; skSave(); e.target.textContent = "Saved"; };
  $("#dlg-body .hk").onclick = e=>{ const t = e.target.closest("ov-tile"); if (!t) return; const c = t.getAttribute("ch"), k = ITEMS.get("kj:"+c);
    $("#hk-cap").innerHTML = `<p class="hook-c"><b class="jp">${esc(c)}</b> ${esc(OVERLAY.caption(c) || (k ? k.d.m+". "+(k.d.tip||"") : c==="ー" ? "Hold the sound for one more beat." : "No drawing for this one yet."))}</p>`; };
}

/* ---------- stroke order (KanjiVG) ---------- */
let STROKES = null, strokesP = null;
function loadStrokes(){ if (!strokesP) strokesP = OVERLAY.strokes().then(d=>{ STROKES = d||{}; mountStrokes(document); return STROKES; }); return strokesP; }
const RM = matchMedia("(prefers-reduced-motion: reduce)");
function strokeBox(ch, compact){
  loadStrokes();
  return `<div class="sb ${compact?"cmp-sb":""}" data-ch="${esc(ch)}"><div class="sbv"><span class="small muted">Loading strokes…</span></div>
  ${compact?"":`<div class="row sbc"><button class="sm" data-sb="play">▶ Animate</button><button class="sm" data-sb="prev" aria-label="Previous stroke">‹</button><span class="sbn small"></span><button class="sm" data-sb="next" aria-label="Next stroke">›</button><button class="sm" data-sb="trace">✍ Trace it</button></div>`}</div>`;
}
function mountStrokes(root){
  if (!STROKES) return;
  root.querySelectorAll(".sb:not([data-m])").forEach(el=>{
    const chars = Array.from(el.dataset.ch).filter(c=>STROKES[c]);
    if (!chars.length){ el.querySelector(".sbv").innerHTML = ""; el.hidden = true; return; }
    el.dataset.m = "1";
    const W = 109*chars.length;
    let n = 0;
    const paths = chars.map((c,ci)=>STROKES[c].map(([d,x,y])=>({d,x:x+ci*109,y,ci})).map(o=>o)).flat();
    el._paths = paths; el._step = paths.length;
    el.querySelector(".sbv").innerHTML = `<svg viewBox="0 0 ${W} 109" role="img" aria-label="Stroke order for ${esc(el.dataset.ch)}">
      ${chars.map((c,ci)=>`<g class="grid" transform="translate(${ci*109} 0)"><rect x="1" y="1" width="107" height="107" rx="6"/><path d="M54.5 2V107M2 54.5H107"/></g>`).join("")}
      <g class="ghost">${paths.map(p=>`<path transform="translate(${p.ci*109} 0)" d="${p.d}"/>`).join("")}</g>
      <g class="ink">${paths.map((p,i)=>`<path data-i="${i}" transform="translate(${p.ci*109} 0)" d="${p.d}"/>`).join("")}</g>
      <g class="num">${paths.map((p,i)=>`<text data-i="${i}" x="${(p.x-4).toFixed(1)}" y="${(p.y-2).toFixed(1)}">${i+1}</text>`).join("")}</g></svg><canvas class="trace" hidden></canvas>`;
    setStep(el, paths.length);
  });
}
function setStep(el, k){
  el._step = Math.max(0, Math.min(el._paths.length, k));
  el.querySelectorAll(".ink path").forEach((p,i)=>{ p.getAnimations().forEach(a=>a.cancel()); p.style.strokeDasharray=""; p.style.opacity = i < el._step ? 1 : 0; p.classList.toggle("cur", i === el._step-1 && el._step < el._paths.length); });
  el.querySelectorAll(".num text").forEach((t,i)=>{ t.style.opacity = i < el._step ? 1 : 0; });
  const nEl = el.querySelector(".sbn"); if (nEl) nEl.textContent = `${el._step} / ${el._paths.length} strokes`;
}
function animate(el){
  setStep(el, el._paths.length);
  if (RM.matches) return;
  let t = 0;
  el.querySelectorAll(".num text").forEach(x=>x.style.opacity=0);
  el.querySelectorAll(".ink path").forEach((p,i)=>{
    const L = p.getTotalLength(), dur = Math.max(280, L*9);
    p.style.strokeDasharray = L;
    const a = p.animate([{strokeDashoffset:L},{strokeDashoffset:0}], {duration:dur, delay:t, fill:"both", easing:"ease-in-out"});
    const num = el.querySelector(`.num text[data-i="${i}"]`);
    setTimeout(()=>{ if (num) num.style.opacity = 1; }, t);
    t += dur + 140;
  });
}
function trace(el, btn){
  const cv = el.querySelector("canvas.trace"), svg = el.querySelector("svg");
  const on = cv.hidden; cv.hidden = !on; el.classList.toggle("tracing", on);
  btn.textContent = on ? "Clear" : "✍ Trace it";
  if (!on) return;
  const r = svg.getBoundingClientRect(), dpr = devicePixelRatio||1;
  cv.width = r.width*dpr; cv.height = r.height*dpr; cv.style.width = r.width+"px"; cv.style.height = r.height+"px";
  const g = cv.getContext("2d"); g.scale(dpr,dpr); g.lineCap = g.lineJoin = "round"; g.lineWidth = Math.max(6, r.width/24);
  g.strokeStyle = getComputedStyle(el).color;
  setStep(el, 0); el.querySelectorAll(".num text").forEach(x=>x.style.opacity=1);
  let down = false, last = null;
  cv.onpointerdown = e=>{ down = true; cv.setPointerCapture(e.pointerId); last = [e.offsetX,e.offsetY]; };
  cv.onpointermove = e=>{ if (!down) return; g.beginPath(); g.moveTo(...last); g.lineTo(e.offsetX,e.offsetY); g.stroke(); last = [e.offsetX,e.offsetY]; };
  cv.onpointerup = cv.onpointercancel = ()=>{ down = false; };
  el._clear = ()=>{ g.save(); g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,cv.width,cv.height); g.restore(); };
  const done = document.createElement("button"); done.className="sm"; done.textContent="Done tracing";
  done.onclick = ev=>{ ev.stopPropagation(); cv.hidden = true; el.classList.remove("tracing"); btn.textContent="✍ Trace it"; el._clear=null; done.remove(); setStep(el, el._paths.length); };
  btn.after(done);
}
document.addEventListener("click", e=>{
  const b = e.target.closest("[data-sb]"); if (!b) return; e.stopPropagation();
  const el = b.closest(".sb"); if (!el._paths) return;
  const a = b.dataset.sb;
  if (a==="play") animate(el);
  else if (a==="prev") setStep(el, el._step-1);
  else if (a==="next") setStep(el, el._step>=el._paths.length ? 1 : el._step+1);
  else if (a==="trace"){ if (el._clear) el._clear(); else trace(el, b); }   // while tracing, this button is "Clear"
}, true);

/* ---------- item faces ---------- */
const romaOf = kana => K.sentenceRomaji(kana||"");
function item(id){
  if (ITEMS.has(id)) return ITEMS.get(id);
  const c = S.cards[id]; if (c && c.x) return {kind:"custom", ...c.x, stage:c.x.lvl||5};
  return null;
}
function face(id){
  const it = item(id); if (!it) return null;
  const sayBtn = t => `<button class="sm say" data-say="${esc(t)}" aria-label="Play audio">▶</button>`;
  switch(it.kind){
    case "hira": case "kata": return {front:`<div class="big jp">${esc(it.c)}</div><div class="muted small">${it.kind==="hira"?"Hiragana":"Katakana"}: how is it read?</div>`,
      back:`<div class="rd">${esc(it.r)} ${sayBtn(it.c)}</div><div class="ov-one">${OVERLAY.word(it.c)}<p class="small">${esc(it.c.length===1?OVERLAY.caption(it.c):"")}</p></div>${strokeBox(it.c,true)}${kanaPic(it)}`, ans:it.r, q:it.c, say:it.c};
    case "kanji": { const k = it.d; const ex = (k.ex||[]).slice(0,2).map(e=>`<div><span class="jp">${esc(e.w)}</span> <span class="muted">${esc(e.r)} · ${esc(romaOf(e.r))}</span> — ${esc(e.m)}</div>`).join("");
      return {front:`<div class="big jp">${esc(k.k)}</div><div class="muted small">Kanji ${LV[k.lvl]||""}: meaning?</div>`,
      back:`<div class="ov-one">${OVERLAY.tile(k.k)}<p class="small">${esc(OVERLAY.caption(k.k)||k.tip||"")}</p></div><div class="rd"><b>${esc(k.m)}</b></div>${strokeBox(k.k,true)}<div class="small">On: <span class="jp">${esc((k.on||[]).join("、"))}</span> · Kun: <span class="jp">${esc((k.kun||[]).join("、"))}</span></div><div class="small" style="margin-top:8px">${ex}</div>${k.ex?.[0]?sayBtn(k.ex[0].r):""}`,
      ans:(k.m||"").split(/[,;]/)[0].trim(), q:k.k, say:k.ex?.[0]?.r}; }
    case "vocab": { const v = it.d;
      if (it.rev) return {front:`${picBox(v.pic,"","lg")}<div class="big s">${esc(v.en)}</div><div class="muted small">Say it in Japanese</div>`,
        back:`<div class="big s jp">${esc(v.jp)}</div><div class="rd jp">${esc(v.kana)} <span class="muted">${esc(romaOf(v.kana))}</span> ${sayBtn(v.kana)}</div>${hookHTML(v)}`, ans:v.jp, q:v.en, say:v.kana};
      return {front:`<div class="big jp ${v.jp.length>3?"s":""}">${esc(v.jp)}</div><div class="muted small">Word ${LV[v.lvl]||""}: reading and meaning?</div>`,
      back:`${picBox(v.pic,"","lg")}<div class="rd jp">${esc(v.kana)} <span class="muted">${esc(romaOf(v.kana))}</span> ${sayBtn(v.kana)}</div><div style="font-size:20px;margin-top:6px"><b>${esc(v.en)}</b></div>${hookHTML(v)}<div class="small muted">${esc(v.pos||"")} · ${esc(v.cat||"")}</div>`,
      ans:v.en, q:v.jp, say:v.kana}; }
    case "sent": case "custom": { const s = it.d || it;
      return {front:`<div class="big s jp">${esc(s.jp)}</div><div class="muted small">What does it mean?</div>`,
      back:`<div class="jp">${esc(s.kana||"")}</div><div class="muted small">${esc(romaOf(s.kana||""))} ${sayBtn(s.jp)}</div><div style="font-size:19px;margin-top:8px"><b>${esc(s.en)}</b></div>${s.lit?`<div class="small lit"><b>Literally:</b> ${esc(s.lit)}</div>`:""}`,
      ans:s.en, q:s.jp, say:s.jp}; }
  }
  return null;
}

/* ---------- counts ---------- */
function dueList(){ const now = Date.now(); return Object.values(S.cards).filter(c=>c.st!=="new" && !c.leech && c.due<=now && item(c.id)); }
function newList(){ return Object.values(S.cards).filter(c=>c.st==="new" && item(c.id)).sort((a,b)=>a.t-b.t); }
function newLeft(){ return Math.max(0, S.set.newPerDay - (S.set.newLog[today()]||0)); }
function refreshCounts(){
  const due = dueList().length + Math.min(newList().length, newLeft());
  const nd = $("#navdue"); nd.hidden = !due; nd.textContent = due;
  const nd2 = $("#navdue2"); if (nd2){ nd2.hidden = !due; nd2.textContent = due; }
  $("#st-due").textContent = due;
  $("#st-learn").textContent = Object.keys(S.cards).length;
  $("#st-mature").textContent = Object.values(S.cards).filter(c=>c.st==="rev" && c.ivl>=21).length;
  $("#st-streak").textContent = streak();
}
function streak(){
  const set = new Set(S.set.days||[]); let n = 0; const d = new Date();
  if (!set.has(today())) d.setDate(d.getDate()-1);
  for(;;){ const k = d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); if (!set.has(k)) break; n++; d.setDate(d.getDate()-1); }
  return n;
}
function stageIds(st){
  const out = [];
  for (const [id,it] of ITEMS) if (it.stage===st && !it.rev) out.push(id);
  return out;
}
function renderLadder(){
  $("#ladder").innerHTML = STAGES.map((s,i)=>{
    const ids = stageIds(s.key); let sc = 0;
    ids.forEach(id=>{ const c = S.cards[id]; if (!c) return; sc += c.st==="rev" ? (c.ivl>=21?1:0.6) : c.st==="new" ? 0.05 : 0.2; });
    const p = ids.length ? Math.round(sc/ids.length*100) : 0;
    return `<button class="step" data-go="${s.go}" data-lv="${s.key}"><span><b>${esc(s.name)}</b><i>${esc(s.sub)} · ${ids.length} items</i></span><span class="track"><div style="width:${p}%"></div></span><span class="pct">${p}%</span></button>`;
  }).join("");
}
$("#ladder").addEventListener("click", e=>{
  const b = e.target.closest(".step"); if (!b) return;
  const lv = b.dataset.lv; if (lv!=="kana"){ wLv = +lv; kjLv = +lv; sLv = +lv; }
  location.hash = b.dataset.go;
});

/* ---------- hero card ---------- */
function heroCard(){
  const pool = [...HIRA.basic, ...KATA.basic];
  const o = pool[Math.floor(Math.random()*pool.length)];
  $("#p-ch").textContent = o.c; $("#p-ro").textContent = o.r; $("#p-tip").textContent = o.pic ? o.pic[1]+"  "+o.pic[0]+" · "+o.pic[2] : (o.tip||"");
  return o;
}
heroCard();
$("#paper").addEventListener("click", ()=>{ const o = heroCard(); say(o.c); });
$("#go-review").onclick = ()=> location.hash = "#review";
$("#go-next").onclick = ()=>{
  for (const s of STAGES){ const ids = stageIds(s.key); const have = ids.filter(id=>S.cards[id]).length; if (ids.length && have/ids.length < 0.8){ if (s.key!=="kana"){ wLv=s.key; kjLv=s.key; sLv=s.key; } location.hash = s.go; if (s.key==="kana" && stageIds("kana").filter(id=>id.startsWith("h:")&&S.cards[id]).length > 60) location.hash="#katakana"; return; } }
  location.hash = "#words";
};

/* ---------- dialog: flip deck + quiz ---------- */
const dlg = $("#dlg");
$("#dlg-x").onclick = ()=> dlg.close();
function openDlg(html){ $("#dlg-body").innerHTML = html; if (!dlg.open) dlg.showModal(); }
function flipDeck(ids, title){
  ids = ids.filter(id=>face(id)); if (!ids.length) return;
  openDlg(`<div class="row"><h3 style="margin:0">${esc(title)}</h3><span class="sp"></span><span class="small muted" id="fd-n"></span></div>
  <p class="small muted">Tap a card to flip it. Swipe, or use ← → keys.</p>
  <div class="deck" id="fd">${ids.map((id,i)=>{ const f = face(id); return `<div data-i="${i}"><div class="fcard" data-id="${esc(id)}"><div class="fr">${f.front}</div><div class="ans" hidden>${f.back}</div></div></div>`; }).join("")}</div>
  <div class="row"><button id="fd-p">← Previous</button><button id="fd-nx">Next →</button><span class="sp"></span><button class="sm" id="fd-add">Add all ${ids.length} to reviews</button></div>`);
  const deck = $("#fd"); let cur = 0;
  const go = i => { cur = Math.max(0, Math.min(ids.length-1, i)); deck.children[cur].scrollIntoView({behavior:"smooth", block:"nearest", inline:"center"}); };
  const upd = () => { cur = Math.round(deck.scrollLeft / deck.clientWidth); $("#fd-n").textContent = (cur+1)+" / "+ids.length; };
  deck.addEventListener("scroll", upd); upd();
  deck.addEventListener("click", e=>{ const c = e.target.closest(".fcard"); if (!c || e.target.closest("button")) return; const a = c.querySelector(".ans"); a.hidden = !a.hidden; mountStrokes(a); });
  $("#fd-p").onclick = ()=>go(cur-1); $("#fd-nx").onclick = ()=>go(cur+1);
  $("#fd-add").onclick = e=>{ const n = addCards(ids); e.target.textContent = n ? `Added ${n}` : "Already in reviews"; };
  dlg.onkeydown = e=>{ if (e.key==="ArrowRight") go(cur+1); if (e.key==="ArrowLeft") go(cur-1); };
}
function quiz(ids, title){
  ids = ids.filter(id=>face(id)); if (ids.length < 4){ openDlg("<p>Need at least four items for a quiz. Widen the filter.</p>"); return; }
  const qs = [...ids].sort(()=>Math.random()-.5).slice(0,10);
  let qi = 0, score = 0; const missed = [];
  const step = () => {
    if (qi >= qs.length){
      if (missed.length) addCards(missed);
      openDlg(`<h3>${esc(title)}: ${score} / ${qs.length}</h3><p>${missed.length?`The ${missed.length} you missed were added to your reviews so they come back soon.`:"Perfect. Every one right."}</p><div class="row"><button class="pri" id="qz-again">Another round</button></div>`);
      $("#qz-again").onclick = ()=>quiz(ids, title); return;
    }
    const id = qs[qi], f = face(id), it = item(id);
    const kana = it.kind==="hira"||it.kind==="kata";
    const rev = kana && Math.random()<0.4;
    const key = rev ? "q" : "ans";
    const opts = new Set([f[key]]);
    const pool = [...ids].sort(()=>Math.random()-.5);
    for (const o of pool){ if (opts.size>=4) break; const v = face(o)[key]; if (v) opts.add(v); }
    const arr = [...opts].sort(()=>Math.random()-.5);
    openDlg(`<div class="progress"><div style="width:${qi/qs.length*100}%"></div></div><div class="row"><b>${esc(title)}</b><span class="sp"></span><span class="small muted">${qi+1} / ${qs.length} · score ${score}</span></div>
      <div class="fcard" style="min-height:200px;cursor:default">${rev?`<div class="qz-q">Which kana makes this sound?</div><div class="big">${esc(f.ans)}</div>`:f.front}</div>
      <div class="opts">${arr.map(o=>`<button class="${rev||/[぀-鿿]/.test(o)?"jp":""}" data-o="${esc(o)}">${esc(o)}</button>`).join("")}</div><div id="qz-fb"></div>`);
    $("#dlg-body").querySelector(".opts").onclick = e=>{
      const b = e.target.closest("button"); if (!b || b.disabled) return;
      const ok = b.dataset.o === f[key];
      if (ok) score++; else missed.push(id);
      $("#dlg-body").querySelectorAll(".opts button").forEach(x=>{ x.disabled=true; if (x.dataset.o===f[key]) x.classList.add("right"); });
      if (!ok) b.classList.add("wrong");
      $("#qz-fb").innerHTML = `<div class="fcard" style="min-height:0;margin-top:12px;cursor:default">${f.back}</div><div class="row" style="margin-top:10px"><span class="fb ${ok?"ok":"no"}">${ok?"Correct":"Not quite"}</span><span class="sp"></span><button class="pri" id="qz-n">Next</button></div>`;
      if (f.say) say(f.say); mountStrokes($("#qz-fb"));
      $("#qz-n").onclick = ()=>{ qi++; step(); }; $("#qz-n").focus();
    };
  };
  step();
}

/* ---------- kana views ---------- */
let kanaPics = true; try { kanaPics = localStorage.getItem("nihongo.kanapics")!=="0"; } catch(e){}
const kanaSel = {hiragana:"basic", katakana:"basic"};
const KANA_INFO = {
  hiragana:`<h2>Hiragana ひらがな</h2><p class="lead">The first script to learn: 46 curvy characters, each one a syllable. Hiragana writes native Japanese words, grammar endings (食<b>べる</b>) and particles (は, を, に). Children's books use only hiragana, so once you know it you can read anything, just slowly.</p>`,
  katakana:`<h2>Katakana カタカナ</h2><p class="lead">The same 46 sounds in angular shapes. Katakana writes foreign loanwords (コーヒー <i>koohii</i>, coffee), foreign names, sound effects and emphasis, like italics. The bar ー makes a vowel long. Watch the look-alikes: シ shi / ツ tsu, ソ so / ン n.</p>`};
function kanaView(name){
  const t = name==="hiragana" ? HIRA : KATA, pre = name==="hiragana" ? "h:" : "k:";
  const set = kanaSel[name];
  let cells;
  if (set==="basic"){
    const b = t.basic, B = i => b[i];
    const rows = [];
    for (let r=0;r<7;r++) rows.push(b.slice(r*5,r*5+5));
    rows.push([B(35),null,B(36),null,B(37)]);
    rows.push(b.slice(38,43));
    rows.push([B(43),null,null,null,B(44)]);
    rows.push([B(45),null,null,null,null]);
    cells = rows.flat();
  } else if (set==="dak") cells = t.dak;
  else if (set==="yo") cells = t.yo;
  else cells = K.EXT;
  const idOf = o => set==="ext" ? "k:x"+o.r : pre+(o.id||o.r);
  const ids = cells.filter(Boolean).map(idOf);
  const sets = [["basic","Basic 46"],["dak","Dakuten ゛゜"],["yo","Combinations"]].concat(name==="katakana"?[["ext","Extended"]]:[]);
  const notes = {basic:"Read across rows: vowels a i u e o, then each consonant + vowel. Tap any character to hear it and see a memory hook.",
    dak:"Two dashes ゛ (dakuten) voice a sound: k→g, s→z, t→d, h→b. A circle ゜ (handakuten) turns h→p. ぢ/づ are rare; じ/ず are the usual ji/zu.",
    yo:"A small ゃ ゅ ょ after an i-column character blends into one syllable: き + ゃ = きゃ kya. Compare big や: きや is two syllables, ki-ya.",
    ext:"Modern combinations for foreign sounds: ファ fa, ティ ti, ヴ v. Used in loanwords like フォーク (fork) and パーティー (party)."};
  const v = $("#v-"+name);
  v.innerHTML = KANA_INFO[name] + `
  <div class="row" style="margin-bottom:14px"><div class="seg" id="ks">${sets.map(([k,l])=>`<button data-k="${k}" class="${k===set?"on":""}">${l}</button>`).join("")}</div><span class="sp"></span>
  <button class="sm ${kanaPics?"on":""}" id="kn-pics" aria-pressed="${kanaPics}">🖼️ Pictures ${kanaPics?"on":"off"}</button><button class="sm" id="kn-flip">Flip through</button><button class="sm" id="kn-quiz">Quiz me</button><button class="sm pri" id="kn-add">Add these to reviews</button></div>
  <p class="small muted">${notes[set]}</p>
  <div class="split"><div class="kgrid ${set==="yo"?"c3":""} ${kanaPics?"pics":""}">${cells.map(o=>o?`<button class="kc ${S.cards[idOf(o)]?"known":""}" data-id="${esc(idOf(o))}">${kanaPics?OVERLAY.word(o.c):`<span class="big jp">${esc(o.c)}</span>`}<small>${esc(o.r)}</small>${o.pic&&!kanaPics?`<span class="kp" aria-hidden="true">${esc(o.pic[1])}</span>`:""}</button>`:`<div class="kc blank"></div>`).join("")}</div>
  <div class="detail panel" id="kn-d"><p class="muted">Tap a character.</p>${name==="hiragana"?`<h3>Three rules worth knowing now</h3><p class="small"><b>Small っ</b> doubles the next consonant: きって <i>kitte</i> (stamp).<br><b>Long vowels</b>: おかあさん <i>okaasan</i>; え+い and お+う are often long e/o: せんせい <i>sensei</i>, がっこう <i>gakkou</i>.<br><b>Particles</b>: は is read <i>wa</i>, へ is <i>e</i>, を is <i>o</i>.</p>`:`<h3>Long vowels and the small ッ</h3><p class="small">ー stretches the vowel: ケーキ <i>keeki</i> (cake). ッ doubles the next consonant: ベッド <i>beddo</i> (bed). Loanwords follow Japanese sound rules, so "McDonald's" becomes マクドナルド <i>makudonarudo</i>.</p>`}</div></div>`;
  v.querySelector("#ks").onclick = e=>{ const b = e.target.closest("button"); if (b){ kanaSel[name]=b.dataset.k; kanaView(name); } };
  v.querySelector(".kgrid").onclick = e=>{
    const b = e.target.closest(".kc[data-id]"); if (!b) return;
    v.querySelectorAll(".kc.sel").forEach(x=>x.classList.remove("sel")); b.classList.add("sel");
    const it = item(b.dataset.id); say(it.pic && !/^\(/.test(it.pic[0]) ? it.c+"、"+it.pic[0] : it.c);
    const other = name==="hiragana" ? K.toK(it.c) : K.toH(it.c);
    $("#kn-d").innerHTML = `<div class="ov-pair"><div class="dbig jp">${esc(it.c)}</div>${OVERLAY.word(it.c)}</div>${[...it.c].map(c=>OVERLAY.caption(c)).filter(Boolean).map(t=>`<p class="hook-c">${esc(t)}</p>`).join("")}<div class="row" style="justify-content:center"><b style="font-size:26px">${esc(it.r)}</b><button class="sm say" data-say="${esc(it.c)}">▶ Hear</button>${window.SPEAK?SPEAK.btn(it.c,it.c,it.r,""):""}</div>
      ${kanaPic(it)}<dl class="kv"><dt>${name==="hiragana"?"Katakana":"Hiragana"}</dt><dd class="jp" style="font-size:24px">${esc(other)}</dd><dt>In review</dt><dd>${S.cards[b.dataset.id]?"Yes":"Not yet"}</dd></dl>
      <button class="sm" id="kn-one">${S.cards[b.dataset.id]?"In your deck":"Add to reviews"}</button><h3 style="margin-top:18px">Stroke order</h3>${strokeBox(it.c)}`;
    mountStrokes($("#kn-d")); const sbx = $("#kn-d .sb"); if (sbx && sbx._paths) animate(sbx);
    $("#kn-one").onclick = ev=>{ addCards([b.dataset.id]); ev.target.textContent="In your deck"; b.classList.add("known"); };
  };
  $("#kn-pics").onclick = ()=>{ kanaPics = !kanaPics; try { localStorage.setItem("nihongo.kanapics", kanaPics?"1":"0"); } catch(e){} kanaView(name); };
  $("#kn-flip").onclick = ()=>flipDeck(ids, name[0].toUpperCase()+name.slice(1));
  $("#kn-quiz").onclick = ()=>quiz(ids, name[0].toUpperCase()+name.slice(1));
  $("#kn-add").onclick = e=>{ const n = addCards(ids); e.target.textContent = n?`Added ${n}`:"All in reviews"; kanaView(name); };
}

/* ---------- romaji ---------- */
const RULES = [
  ["Vowels","a (father), i (machine), u (food, lips relaxed), e (get), o (old, short). Every syllable gets roughly equal time."],
  ["shi, chi, tsu, fu","Hepburn spells し shi, ち chi, つ tsu, ふ fu by sound. Other systems write si, ti, tu, hu; the IME on this page accepts both."],
  ["Long vowels","ああ = aa, おう / おお = ou/oo (often shown ō), えい = ei. Length changes meaning: おばさん obasan (aunt) vs おばあさん obaasan (grandmother)."],
  ["Double consonants","Small っ = a short pause, written by doubling: きって kitte, まっちゃ matcha."],
  ["ん","Written n, or n' before a vowel or y so it doesn't merge: こんや kon'ya (tonight) vs こにゃ."],
  ["Particles","は → wa, へ → e, を → o when they are particles. Written as spaced words here: watashi wa."],
  ["r","Japanese r is a light tap between English r, l and d."],
  ["Capitals in the converter","Type CAPITALS to get katakana: KOOHII → コーヒー, PAATII → パーティー."]];
function romajiView(){
  $("#rj-rules").innerHTML = `<h3>Hepburn rules in brief</h3>` + RULES.map(([a,b])=>`<p class="small"><b>${esc(a)}.</b> ${esc(b)}</p>`).join("") + `<div class="notice">Learn romaji in a day, then lean on kana. Romaji hides long vowels and pitch, so reading it for too long slows your reading speed later.</div>`;
  updRj();
}
function updRj(){
  const v = $("#rj-in").value;
  const kana = K.hasJa(v) ? v : K.romajiToKana(v);
  $("#rj-kana").textContent = kana;
  $("#rj-ro").textContent = K.isKana(kana) ? K.sentenceRomaji(kana) : "";
  $("#rj-gloss").innerHTML = glossHTML(kana);
}
$("#rj-in").addEventListener("input", updRj);
$("#rj-say").onclick = ()=>say($("#rj-kana").textContent);
$("#rj-copy").onclick = async e=>{ try { await navigator.clipboard.writeText($("#rj-kana").textContent); e.target.textContent="Copied"; } catch(x){ e.target.textContent="Copy blocked: select the text"; } };
$("#rj-tr").onclick = ()=>{ $("#wr-in").value = $("#rj-kana").textContent; location.hash="#write"; runWrite(); };

/* dictionary gloss (offline): greedy longest match */
const PARTICLES = {"は":"topic marker (as for)","が":"subject marker","を":"object marker","に":"to / at / in (time, target)","へ":"toward","で":"at (place of action) / by means of","の":"'s / of","も":"also / too","と":"and / with / (quote)","か":"? (question)","ね":"right? / isn't it","よ":"! (I'm telling you)","から":"from / because","まで":"until / up to","より":"than","や":"and (among others)","です":"is / am / are (polite)","ます":"(polite verb ending)","ません":"(polite negative)","でした":"was (polite)","ました":"(polite past)","ない":"not","たい":"want to","て":"(and / please, te-form)","ください":"please","だ":"is (plain)","けど":"but","でも":"but / even","しています":"is doing","します":"do","する":"do","います":"is (living) / is ~ing","あります":"is / exists (things)"};
let DICT = null;
function buildDict(){
  DICT = new Map();
  const put = (k,v)=>{ if (k && !DICT.has(k)) DICT.set(k,v); };
  Object.entries(PARTICLES).forEach(([k,g])=>put(k,{t:k,r:k,g,p:1}));
  D.vocab.forEach(v=>{ put(v.jp,{t:v.jp,r:v.kana,g:v.en}); put(v.kana,{t:v.kana,r:v.kana,g:v.en}); if (/^verb/.test(v.pos||"")){ const st = stem(v); if (st) { put(st.kana+"ます",{t:st.kana+"ます",r:st.kana+"ます",g:v.en+" (polite)"}); put(st.jp+"ます",{t:st.jp+"ます",r:st.kana+"ます",g:v.en+" (polite)"}); put(st.kana+"たい",{t:st.kana+"たい",r:st.kana+"たい",g:"want to "+v.en.replace(/^to /,"")}); put(st.jp+"たい",{t:st.jp+"たい",r:st.kana+"たい",g:"want to "+v.en.replace(/^to /,"")}); } } });
  D.kanji.forEach(k=>put(k.k,{t:k.k,r:(k.kun?.[0]||k.on?.[0]||"").replace(/[.\-]/g,""),g:(k.m||"").split(",")[0]}));
}
const UMAP = {"う":"い","く":"き","ぐ":"ぎ","す":"し","つ":"ち","ぬ":"に","ぶ":"び","む":"み","る":"り"};
function stem(v){
  const cut = (s,ch)=>s.slice(0,-1)+ch;
  if (v.pos==="verb-ru") return {kana:v.kana.slice(0,-1), jp:v.jp.slice(0,-1)};
  if (v.pos==="verb-u"){ const l = v.kana.slice(-1); if (!UMAP[l]) return null; return {kana:cut(v.kana,UMAP[l]), jp:cut(v.jp,UMAP[l])}; }
  if (v.pos==="verb-irr"){ if (/する$/.test(v.kana)) return {kana:v.kana.replace(/する$/,"し"), jp:v.jp.replace(/する$/,"し")}; if (v.kana==="くる") return {kana:"き",jp:"来"}; }
  return null;
}
function segment(text){
  if (!DICT) buildDict();
  const out = []; let i = 0, unk = "";
  const s = text.replace(/\s+/g,"");
  while (i < s.length){
    let hit = null;
    for (let L=Math.min(10,s.length-i); L>=1; L--){ const w = s.slice(i,i+L); if (DICT.has(w)){ hit = DICT.get(w); break; } }
    if (hit){ if (unk){ out.push({t:unk,g:"?"}); unk=""; } out.push(hit); i += hit.t.length; }
    else { unk += s[i]; i++; }
  }
  if (unk) out.push({t:unk,g:"?"});
  return out.filter(x=>!/^[。、？！?!.,]+$/.test(x.t));
}
function toksHTML(parts){
  return `<div class="toks">${parts.map(p=>{ const isP = p.p || /particle|copula|ending|auxiliary|marker|suffix/i.test(p.f||"");
    return `<span class="tok ${isP?"part":""}"><span class="jp">${esc(p.t)}</span><span class="rd">${esc(p.r && p.r!==p.t ? p.r+" · " : "")}${esc(K.kanaToRomaji(p.r||p.t))}</span><span class="gl">${esc(p.g||"")}</span></span>`; }).join("")}</div>`;
}
function glossHTML(text){
  if (!K.hasJa(text)) return "";
  const parts = segment(text);
  if (!parts.length) return "";
  return `<div class="small muted">Word by word (dictionary lookup)</div>` + toksHTML(parts) + `<div class="lit"><b>Literal order:</b> ${esc(parts.map(p=>p.g).join(" · "))}</div>`;
}

/* ---------- kanji ---------- */
let kjLv = 5, kjSel = null, kjAnim = null;
function kanjiList(){
  const q = $("#kj-q").value.trim().toLowerCase();
  return D.kanji.filter(k=>(kjLv===0||k.lvl===kjLv) && (!q || (k.m||"").toLowerCase().includes(q) || (k.on||[]).join(",").includes(K.toK(q)) || (k.kun||[]).join(",").includes(q) || k.k===q || (k.kun||[]).join(",").includes(K.romajiToKana(q))));
}
function kanjiView(){
  $("#kj-lv").innerHTML = [5,4,3,2,1,0].map(l=>`<button data-l="${l}" class="${l===kjLv?"on":""}">${l?LV[l]:"All"}</button>`).join("");
  const list = kanjiList();
  $("#kj-grid").innerHTML = D.kanji.length ? (list.map(k=>`<button class="jp ${S.cards["kj:"+k.k]?"known":""} ${kjSel===k.k?"sel":""}" data-k="${esc(k.k)}" title="${esc(k.m)}">${esc(k.k)}</button>`).join("") || `<p class="muted">No match.</p>`) : `<p class="muted">Kanji data is still being prepared. Check back shortly.</p>`;
  if (kjSel) kanjiDetail(kjSel);
}
function kanjiDetail(ch){
  const k = D.kanji.find(x=>x.k===ch); if (!k) return; kjSel = ch;
  const id = "kj:"+k.k;
  $("#kj-detail").innerHTML = `<div class="row"><span class="chip">${LV[k.lvl]}</span><span class="small muted">${k.s?k.s+" strokes":""}</span></div><div class="row" style="justify-content:center;gap:24px"><div class="dbig jp">${esc(k.k)}</div>${OVERLAY.tile(k.k)}</div>${OVERLAY.caption(k.k)?`<p class="hook-c">${esc(OVERLAY.caption(k.k))}</p>`:""}
  <h3 style="text-align:center">${esc(k.m)}</h3>
  <dl class="kv"><dt>On'yomi</dt><dd class="jp">${esc((k.on||[]).join("、")||"—")} <span class="muted small">${esc((k.on||[]).map(x=>K.kanaToRomaji(x)).join(", "))}</span></dd>
  <dt>Kun'yomi</dt><dd class="jp">${esc((k.kun||[]).join("、")||"—")} <span class="muted small">${esc((k.kun||[]).map(x=>K.kanaToRomaji(x.replace(/[.\-]/g,""))).join(", "))}</span></dd></dl>
  <h3>Stroke order</h3>${strokeBox(k.k)}
  ${k.tip?`<p><b>Memory story:</b> ${esc(k.tip)}</p>`:""}
  <div class="rv-elab"><label class="small"><b>✍️ Your own story</b> (one you make up sticks better than ours; it's shown on the card when you review):</label><div class="row"><input id="kj-el" value="${esc(SK.elab[id]||"")}" placeholder="e.g. a sun peeking through a window"><button class="sm" id="kj-el-s">Save</button></div></div>
  <h3>Examples</h3>${(k.ex||[]).map(e=>`<div class="row" style="padding:6px 0;border-bottom:1px solid var(--line)"><span class="jp" style="font-size:22px">${esc(e.w)}</span><span class="muted small">${esc(e.r)} · ${esc(romaOf(e.r))}</span><span class="sp"></span><span>${esc(e.m)}</span><button class="sm say" data-say="${esc(e.r)}">▶</button>${window.SPEAK?SPEAK.btn(e.w,e.r,e.m,""):""}</div>`).join("")}
  <div class="row" style="margin-top:12px"><button class="sm ${S.cards[id]?"":"pri"}" id="kj-one">${S.cards[id]?"In your deck":"Add to reviews"}</button></div>`;
  $("#kj-el-s").onclick = e=>{ const v = $("#kj-el").value.trim(); if (v) SK.elab[id] = v; else delete SK.elab[id]; skSave(); e.target.textContent = "Saved"; };
  $("#kj-one").onclick = e=>{ addCards([id]); e.target.textContent="In your deck"; kanjiView(); };
  mountStrokes($("#kj-detail")); const sbx = $("#kj-detail .sb"); if (sbx && sbx._paths && kjAnim!==ch){ kjAnim = ch; animate(sbx); }
}
$("#kj-lv").onclick = e=>{ const b = e.target.closest("button"); if (b){ kjLv=+b.dataset.l; kanjiView(); } };
$("#kj-q").oninput = kanjiView;
$("#kj-grid").onclick = e=>{ const b = e.target.closest("button[data-k]"); if (b){ kjSel=b.dataset.k; kanjiView(); if (innerWidth<960) $("#kj-detail").scrollIntoView({behavior:"smooth"}); } };
$("#kj-flip").onclick = ()=>flipDeck(kanjiList().map(k=>"kj:"+k.k), "Kanji "+(LV[kjLv]||""));
$("#kj-quiz").onclick = ()=>quiz(kanjiList().map(k=>"kj:"+k.k), "Kanji "+(LV[kjLv]||""));
$("#kj-add").onclick = e=>{ const n = addCards(kanjiList().map(k=>"kj:"+k.k)); e.target.textContent = n?`Added ${n}`:"All in reviews"; kanjiView(); };

/* ---------- words ---------- */
let wLv = 5, wShow = 150;
const vid = v => "v:"+v.jp+"|"+v.kana;
function wordsList(){
  const q = $("#w-q").value.trim().toLowerCase(), cat = $("#w-cat").value;
  const qk = q ? K.romajiToKana(q) : "";
  return D.vocab.filter(v=>(wLv===0||v.lvl===wLv) && (!cat||v.cat===cat) && (!q || v.en.toLowerCase().includes(q) || v.jp.includes(q) || v.kana.includes(q) || (qk && v.kana.includes(qk)) || romaOf(v.kana).includes(q)));
}
function wordsView(){
  $("#w-lv").innerHTML = [5,4,3,2,1,0].map(l=>`<button data-l="${l}" class="${l===wLv?"on":""}">${l?LV[l]:"All levels"}</button>`).join("");
  if (!D.vocab.length){ $("#w-body").innerHTML = `<tr><td class="muted">Word list is still being prepared. Check back shortly.</td></tr>`; return; }
  const cats = [...new Set(D.vocab.map(v=>v.cat))].sort();
  const cur = $("#w-cat").value;
  $("#w-cat").innerHTML = `<option value="">All categories</option>` + cats.map(c=>`<option ${c===cur?"selected":""}>${esc(c)}</option>`).join("");
  const list = wordsList();
  $("#w-count").textContent = `${list.length} words · ${list.filter(v=>S.cards[vid(v)]).length} in your reviews`;
  $("#w-body").innerHTML = list.slice(0,wShow).map(v=>`<tr><td class="jp">${v.pic?`<span class="wem" aria-hidden="true">${esc(v.pic)}</span>`:""}${esc(v.jp)}</td><td><span class="jp">${esc(v.kana)}</span><br><span class="small muted">${esc(romaOf(v.kana))}</span></td><td>${esc(v.en)}</td><td class="small muted">${esc(v.pos||"")} · ${LV[v.lvl]||""}</td><td style="white-space:nowrap"><button class="sm" data-hook="${esc(vid(v))}" aria-label="Memory picture for ${esc(v.jp)}" title="Memory picture">🖼️</button> <button class="sm say" data-say="${esc(v.kana)}" aria-label="Play">▶</button> ${window.SPEAK?SPEAK.btn(v.jp,v.kana,v.en,vid(v)):""} <button class="sm" data-add="${esc(vid(v))}">${S.cards[vid(v)]?"✓":"+"}</button></td></tr>`).join("") || `<tr><td class="muted">No words match.</td></tr>`;
  $("#w-more").hidden = list.length <= wShow;
}
const vIds = list => { const ids = list.map(vid); if (S.set.reverse) list.forEach(v=>ids.push("vr:"+v.jp+"|"+v.kana)); return ids; };
$("#w-lv").onclick = e=>{ const b = e.target.closest("button"); if (b){ wLv=+b.dataset.l; wShow=150; wordsView(); } };
$("#w-cat").onchange = ()=>{ wShow=150; wordsView(); };
$("#w-q").oninput = ()=>{ wShow=150; wordsView(); };
$("#w-more").onclick = ()=>{ wShow+=200; wordsView(); };
$("#w-body").onclick = e=>{ const hk = e.target.closest("[data-hook]"); if (hk) return hookDlg(item(hk.dataset.hook).d); const b = e.target.closest("[data-add]"); if (b){ const v = item(b.dataset.add).d; addCards(vIds([v])); b.textContent="✓"; } };
$("#w-flip").onclick = ()=>flipDeck(wordsList().slice(0,300).map(vid), "Words");
$("#w-quiz").onclick = ()=>quiz(wordsList().map(vid), "Words");
$("#w-add").onclick = e=>{ const n = addCards(vIds(wordsList())); e.target.textContent = n?`Added ${n}`:"All in reviews"; wordsView(); };

/* ---------- sentences ---------- */
let sLv = 5;
function sentList(){
  const q = $("#s-q").value.trim().toLowerCase(), cat = $("#s-cat").value;
  return D.sent.filter(s=>(sLv===0||s.lvl===sLv) && (!cat||s.cat===cat) && (!q || s.en.toLowerCase().includes(q) || s.jp.includes(q) || (s.kana||"").includes(q)));
}
function sentView(){
  $("#s-lv").innerHTML = [5,4,3,2,1,0].map(l=>`<button data-l="${l}" class="${l===sLv?"on":""}">${l?LV[l]:"All levels"}</button>`).join("");
  if (!D.sent.length){ $("#s-list").innerHTML = `<p class="muted">Sentences are still being prepared. Check back shortly.</p>`; return; }
  const cats = [...new Set(D.sent.map(s=>s.cat))]; const cur = $("#s-cat").value;
  $("#s-cat").innerHTML = `<option value="">All situations</option>` + cats.map(c=>`<option ${c===cur?"selected":""}>${esc(c)}</option>`).join("");
  const hide = $("#s-hide").checked;
  $("#s-list").innerHTML = sentList().map(s=>`<div class="sent" data-id="${esc(s.id)}">
    <div class="row"><span class="jp" style="font-size:24px">${esc(s.jp)}</span><button class="sm say" data-say="${esc(s.jp)}" aria-label="Play">▶</button>${window.SPEAK?SPEAK.btn(s.jp,(s.kana||"").replace(/\s/g,""),s.en,"s:"+s.id):""}<span class="sp"></span><span class="chip">${esc(s.cat)}</span><button class="sm" data-add="s:${esc(s.id)}">${S.cards["s:"+s.id]?"✓ In reviews":"+ Review"}</button></div>
    <div class="small muted">${esc(romaOf(s.kana))}</div>
    <div class="reveal" ${hide?"hidden":""}>${toksHTML(s.parts||[])}
    <div class="lit"><b>Literal (Japanese order):</b> ${esc(s.lit)}</div><div style="font-size:18px;margin-top:4px"><b>${esc(s.en)}</b></div>
    ${s.note?`<p class="small muted" style="margin:6px 0 0">${esc(s.note)}</p>`:""}</div></div>`).join("") || `<p class="muted">No sentences match.</p>`;
}
$("#s-lv").onclick = e=>{ const b = e.target.closest("button"); if (b){ sLv=+b.dataset.l; sentView(); } };
$("#s-cat").onchange = sentView; $("#s-q").oninput = sentView; $("#s-hide").onchange = sentView;
$("#s-list").onclick = e=>{
  const a = e.target.closest("[data-add]"); if (a){ addCards([a.dataset.add]); a.textContent="✓ In reviews"; return; }
  const s = e.target.closest(".sent"); if (s && !e.target.closest("button")) { const r = s.querySelector(".reveal"); if ($("#s-hide").checked) r.hidden = !r.hidden; }
};
$("#s-flip").onclick = ()=>flipDeck(sentList().map(s=>"s:"+s.id), "Sentences");
$("#s-quiz").onclick = ()=>quiz(sentList().map(s=>"s:"+s.id), "Sentences");
$("#s-add").onclick = e=>{ const n = addCards(sentList().map(s=>"s:"+s.id)); e.target.textContent = n?`Added ${n}`:"All in reviews"; sentView(); };

/* ---------- compare diagram ---------- */
const COLS = ["#2f5bd3","#c8291c","#1d7a46","#b26a00","#7a3db8","#0f7c8c","#b0306a","#55606e"];
function cmpHTML(enOrder, jaOrder, map){
  const colOf = i => COLS[i % COLS.length];
  return `<div class="cmp" data-map="${esc(JSON.stringify(map))}"><svg aria-hidden="true"></svg>
  <div class="lane"><span class="lbl">A · English order</span>${enOrder.map((w,i)=>`<span class="ch" data-e="${i}" style="color:${colOf(i)}">${esc(w)}</span>`).join("")}</div>
  <div class="lane"><span class="lbl">B · Japanese order</span>${jaOrder.map((w,i)=>`<span class="ch jp" data-j="${i}" style="color:${colOf(map[i]??i)}">${esc(w)}</span>`).join("")}</div></div>`;
}
function drawCmp(el){
  const svg = el.querySelector("svg"), map = JSON.parse(el.dataset.map||"[]"), box = el.getBoundingClientRect();
  svg.setAttribute("viewBox",`0 0 ${box.width} ${box.height}`);
  svg.innerHTML = map.map((ei,ji)=>{
    const a = el.querySelector(`[data-e="${ei}"]`), b = el.querySelector(`[data-j="${ji}"]`); if (!a||!b) return "";
    const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
    const x1 = ra.left+ra.width/2-box.left, y1 = ra.bottom-box.top, x2 = rb.left+rb.width/2-box.left, y2 = rb.top-box.top, my = (y1+y2)/2;
    return `<path d="M${x1} ${y1} C${x1} ${my} ${x2} ${my} ${x2} ${y2}" fill="none" stroke="${COLS[ei%COLS.length]}" stroke-width="2.5" stroke-opacity=".75"/>`;
  }).join("");
}
const cmpRO = new ResizeObserver(ents=>ents.forEach(en=>drawCmp(en.target)));
function wireCmp(root){ root.querySelectorAll(".cmp").forEach(el=>{ cmpRO.observe(el); drawCmp(el); }); }

/* ---------- grammar ---------- */
let gSel = null;
function grammarView(){
  if (!D.gram.length){ $("#g-list").innerHTML = `<p class="muted">Lessons are still being prepared. Check back shortly.</p>`; return; }
  if (!gSel) gSel = D.gram[0].id;
  $("#g-list").innerHTML = D.gram.map(g=>`<button data-g="${esc(g.id)}" class="${g.id===gSel?"on":""}"><span class="chip">${LV[g.lvl]||""}</span>${esc(g.title)}</button>`).join("");
  const g = D.gram.find(x=>x.id===gSel) || D.gram[0];
  $("#g-body").innerHTML = `<div class="panel"><div class="row"><span class="chip">${LV[g.lvl]||""}</span><span class="small muted">Lesson ${D.gram.indexOf(g)+1} of ${D.gram.length}</span></div>
  <h2 style="margin-top:8px">${esc(g.title)}</h2><p class="lead" style="margin-bottom:8px">${esc(g.summary)}</p>
  ${g.pattern?`<div class="notice jp" style="font-size:19px">${esc(g.pattern)}</div>`:""}
  <div class="ab"><div class="a"><h4>A · English</h4>${esc(g.en)}</div><div class="b"><h4>B · Japanese</h4>${esc(g.ja)}</div></div>
  <p>${esc(g.explain)}</p>
  ${(g.compare||[]).map(c=>`<div style="margin:22px 0"><div class="row"><b>${esc(c.en)}</b><span class="muted">→</span><span class="jp" style="font-size:20px">${esc(c.ja)}</span><button class="sm say" data-say="${esc(c.ja)}">▶</button></div>${cmpHTML(c.enOrder||[], c.jaOrder||[], c.map||[])}</div>`).join("")}
  <h3>Examples <span class="small muted" style="font-weight:400">· try each one yourself first</span></h3>${(g.examples||[]).map((x,j)=>`<div class="sent"><div><b>${esc(x.en)}</b></div>
    <div class="gx-try" data-j="${j}"><input placeholder="How would you say it? (kana or romaji, optional)" autocomplete="off"><button class="sm pri">Show</button></div>
    <div class="gx-hid" data-x="${j}"><div class="row"><span class="jp" style="font-size:21px">${esc(x.jp)}</span><button class="sm say" data-say="${esc(x.jp)}">▶</button></div><div class="small muted">${esc(romaOf(x.kana))}</div><div class="small gx-fb"></div></div></div>`).join("")}
  ${g.pitfall?`<div class="notice" style="background:var(--redbg)"><b>Common mistake:</b> ${esc(g.pitfall)}</div>`:""}
  <div class="row" style="margin-top:14px"><button class="sm pri" id="g-add">Add examples to reviews</button><span class="sp"></span><button class="sm" id="g-prev">← Previous</button><button class="sm" id="g-next">Next lesson →</button></div></div>`;
  wireCmp($("#g-body"));
  $("#g-body").querySelectorAll(".gx-try").forEach(t=>{
    const j = +t.dataset.j, x = g.examples[j], inp = t.querySelector("input");
    const show = ()=>{ const box = $(`#g-body [data-x="${j}"]`); box.classList.remove("gx-hid"); const a = inp.value.trim();
      if (a){ const ok = asKana(a)===kanaNorm(x.kana); box.querySelector(".gx-fb").innerHTML = ok ? `<span class="fb ok">Exactly right!</span>` : `<span class="muted">You wrote: ${esc(a)}. Trying first makes the real answer stick, right or wrong.</span>`; }
      t.remove(); say(x.jp); };
    t.querySelector("button").onclick = show; inp.onkeydown = e=>{ if (e.key==="Enter") show(); };
  });
  const i = D.gram.indexOf(g);
  $("#g-prev").disabled = i===0; $("#g-next").disabled = i===D.gram.length-1;
  $("#g-prev").onclick = ()=>{ gSel = D.gram[i-1].id; grammarView(); scrollTo({top:0}); };
  $("#g-next").onclick = ()=>{ gSel = D.gram[i+1].id; grammarView(); scrollTo({top:0}); };
  $("#g-add").onclick = e=>{
    const ex = g.examples||[]; const ids = ex.map((x,j)=>"g:"+g.id+":"+j);
    const n = addCards(ids, ex.map(x=>({jp:x.jp,kana:x.kana,en:x.en,lvl:g.lvl})));
    e.target.textContent = n?`Added ${n}`:"Already in reviews";
  };
}
$("#g-list").onclick = e=>{ const b = e.target.closest("[data-g]"); if (b){ gSel=b.dataset.g; grammarView(); if (innerWidth<860) $("#g-body").scrollIntoView({behavior:"smooth"}); } };

/* ---------- write & compare ---------- */
const EN_WORDS = /\b(the|a|an|i|you|he|she|we|they|is|are|am|was|to|my|your|want|like|have|do|go|eat|with|and|it|this|that|what|where|please|tomorrow|today|in|at|of|for|not)\b/i;
let sample = null, lastWrite = null;
(async()=>{ try { sample = window.claude?.use ? await claude.use("sample") : null; } catch(e){} $("#wr-hint").textContent = sample ? "" : "Offline mode: dictionary breakdown only. Full translation needs this page opened in Claude."; })();
async function runWrite(){
  const raw = $("#wr-in").value.trim(); if (!raw) return;
  const out = $("#wr-out");
  let jaIn = null;
  if (K.hasJa(raw)) jaIn = raw;
  else if (!EN_WORDS.test(raw)){ const k = K.romajiToKana(raw); if (!/[a-z]/i.test(k)) jaIn = k; }
  let html = "";
  if (jaIn){ html += `<div class="small muted">You wrote (kana)</div><div class="jp" style="font-size:26px">${esc(jaIn)}</div><div class="muted">${esc(K.isKana(jaIn)&&!/[㐀-鿿]/.test(jaIn)?K.sentenceRomaji(jaIn):"")}</div>` + glossHTML(jaIn); }
  out.innerHTML = html + (sample ? `<p class="muted" id="wr-wait">Asking Claude for the translation and comparison…</p>` : "");
  $("#wr-save").disabled = true; lastWrite = null;
  if (!sample) { if (!jaIn) out.innerHTML = `<p class="muted">English → Japanese translation needs this page opened in Claude. Meanwhile, search the Words and Sentences tabs, or type the Japanese in romaji to get a breakdown.</p>`; return; }
  const prompt = `You are a precise Japanese teacher for an English-speaking learner. The learner wrote this sentence (it may be English, romaji, or Japanese, possibly with mistakes):
"""${raw}"""
${jaIn?`(Converted to kana: ${jaIn})`:""}
Return ONLY JSON with these keys:
"inputLang": "en" or "ja";
"english": natural English;
"japanese": natural Japanese with kanji (polite です/ます form unless the input was clearly casual);
"kana": the Japanese entirely in hiragana/katakana with spaces between words and particles;
"literal": word-for-word English gloss in Japanese word order;
"parts": array of {"t": token as written, "r": kana reading as pronounced (particle は→わ, を→お, へ→え), "g": short English gloss, "f": grammatical role};
"enOrder": English split into meaning chunks; "jaOrder": Japanese split into matching chunks (word+particle together); "map": for each jaOrder chunk, the index of the enOrder chunk with the same meaning (same length as jaOrder; every index valid);
"differences": 2-4 short bullet strings contrasting how English (A) and Japanese (B) build this sentence (word order, particles, dropped subject, verb at end, etc.);
"corrections": if the input was Japanese and had errors, a short explanation of each fix; else "".`;
  try {
    const r = await sample.json(prompt, {modelTier:"default"});
    if (!r || !r.japanese) throw new Error("bad");
    lastWrite = r; $("#wr-save").disabled = false;
    const valid = Array.isArray(r.map) && Array.isArray(r.jaOrder) && Array.isArray(r.enOrder) && r.map.length===r.jaOrder.length && r.map.every(x=>Number.isInteger(x)&&x>=0&&x<r.enOrder.length);
    out.innerHTML = `${r.corrections?`<div class="notice" style="background:var(--redbg)"><b>Corrections:</b> ${esc(r.corrections)}</div>`:""}
      <div class="ab"><div class="a"><h4>A · English</h4><div style="font-size:19px">${esc(r.english)}</div></div>
      <div class="b"><h4>B · Japanese</h4><div class="jp" style="font-size:24px">${esc(r.japanese)} <button class="sm say" data-say="${esc(r.japanese)}">▶</button></div><div class="small">${esc(r.kana)}</div><div class="small muted">${esc(K.sentenceRomaji(r.kana||""))}</div></div></div>
      ${toksHTML((r.parts||[]).map(p=>({t:String(p.t||""),r:String(p.r||""),g:String(p.g||""),f:String(p.f||"")})))}
      <div class="lit"><b>Literal (Japanese order):</b> ${esc(r.literal)}</div>
      ${valid?`<div style="margin:22px 0">${cmpHTML(r.enOrder.map(String), r.jaOrder.map(String), r.map)}</div>`:""}
      ${(r.differences||[]).length?`<h3>What's different</h3><ul>${r.differences.map(d=>`<li>${esc(d)}</li>`).join("")}</ul>`:""}`;
    wireCmp(out);
  } catch(e){
    const w = $("#wr-wait"); if (w) w.textContent = e?.code==="rate_limited" ? "Claude is busy, try again in a minute." : e?.code==="not_granted" ? "Claude access was declined for this page." : "Couldn't get a translation this time.";
  }
}
$("#wr-go").onclick = runWrite;
$("#wr-in").addEventListener("keydown", e=>{ if (e.key==="Enter" && (e.ctrlKey||e.metaKey)) runWrite(); });
$("#wr-save").onclick = e=>{
  if (!lastWrite) return; const id = "w:"+safeId(lastWrite.japanese).slice(0,120);
  const n = addCards([id],[{jp:lastWrite.japanese, kana:lastWrite.kana, en:lastWrite.english, lit:lastWrite.literal, lvl:5}]);
  e.target.textContent = n?"Added to reviews":"Already in reviews";
};

/* ---------- Make It Stick: shared learning log ---------- */
const SKL = "nihongo.stick";
const SK = Object.assign({start:null, cal:[], elab:{}, miss:{}, log:{}, refl:[], tests:[], gread:[]}, (()=>{ try { return JSON.parse(localStorage.getItem(SKL)||"{}"); } catch(e){ return {}; } })());
function skSave(){ try { const ks = Object.keys(SK.log).sort(); while (ks.length > 60) delete SK.log[ks.shift()]; if (SK.cal.length > 800) SK.cal = SK.cal.slice(-800); localStorage.setItem(SKL, JSON.stringify(SK)); } catch(e){} }
const dayLog = (d=today()) => (SK.log[d] = SK.log[d] || {n:0, ss:[], intro:[], vis:[], last:0});
function logGrade(){ const L = dayLog(), now = Date.now(); if (now - (L.last||0) > 2*3600e3) L.ss.push(now); L.last = now; L.n++; skSave(); }
// put cards into the deck as "just learned" (they start their 1 min / 10 min steps now, outside the new-card limit)
function introduce(ids, xs){
  const L = dayLog(); let n = 0;
  ids.forEach((id,i)=>{ if (S.cards[id] || !(item(id) || (xs&&xs[i]))) return; const c = newCard(id, xs && xs[i]); c.st="learn"; c.step=0; c.due=Date.now()+STEPS[0]; S.cards[id]=c; push(c); n++; if (!L.intro.includes(id)) L.intro.push(id); });
  if (n){ S.set.newLog[today()] = (S.set.newLog[today()]||0)+n; pushSet(); }
  saveLocal(); skSave(); refreshCounts(); return n;
}
// bring cards back now (forgotten in a brain dump, missed in a test)
function pullForward(ids){ const now = Date.now(); ids.forEach(id=>{ const c = S.cards[id]; if (c && c.st!=="new" && c.due > now){ S.cards[id] = {...c, due:now, t:now}; push(S.cards[id]); } }); saveLocal(); refreshCounts(); }

/* ---------- answer checking ---------- */
const kanaNorm = s => K.toH(String(s||"")).replace(/[\s、。，．,.!?！？「」・〜~…\-'"（）()]/g,"");
const asKana = s => { s = String(s||"").trim(); if (/[a-z]/i.test(s)) s = K.romajiToKana(s.toLowerCase()); return kanaNorm(s); };
const STOPW = new Set("a an the to of be is are am it its one ones someone something sb sth do does".split(" "));
const enWords = s => String(s||"").toLowerCase().replace(/\(.*?\)/g," ").split(/[^a-z0-9']+/).filter(w=>w.length>1 && !STOPW.has(w)).map(w=>w.replace(/(ies)$/,"y").replace(/([^s])s$/,"$1"));
function meaningOk(input, en){
  const inp = String(input||"").toLowerCase().replace(/^\s*(to|a|an|the)\s+/,"").trim(); if (!inp) return false;
  const gl = String(en||"").toLowerCase().split(/[,;/]/).map(g=>g.replace(/\(.*?\)/g,"").replace(/^\s*(to|a|an|the)\s+/,"").trim()).filter(Boolean);
  if (gl.some(g=>g===inp || (inp.length>=3 && g.includes(inp) && inp.length >= g.length*0.5))) return true;
  const iw = enWords(inp), ew = new Set(enWords(en));
  return iw.length>0 && iw.filter(w=>ew.has(w)).length/iw.length >= 0.5 && iw.some(w=>ew.has(w));
}
function gistScore(input, en){ const ew = [...new Set(enWords(en))], iw = new Set(enWords(input)); if (!ew.length) return 0; return ew.filter(w=>iw.has(w)).length/ew.length; }
const kindOf = id => { const p = id.split(":")[0]; return p==="h"||p==="k" ? "kana" : p==="v"||p==="vr" ? "word" : p==="kj" ? "kanji" : "sent"; };

/* look-alike groups, used for answer choices and for look-alike rounds */
const LOOK = {
  kana:[["さ","ち"],["き","さ"],["ぬ","め"],["ね","れ","わ"],["る","ろ"],["は","ほ"],["い","り"],["あ","お"],["た","な"],["ま","も"],["う","ら"],["ソ","ン"],["シ","ツ"],["ク","ケ","タ"],["ウ","ワ","フ"],["コ","ユ"],["ノ","メ"],["チ","テ"],["ア","マ"],["ヌ","ス"],["ナ","メ"],["シ","ン","ソ","ツ"]],
  kanji:[["日","目","白"],["人","入","八"],["大","犬","太","天"],["土","士"],["末","未"],["千","干"],["右","石"],["午","牛"],["休","体"],["見","貝"],["白","百"],["王","玉"],["力","刀"],["木","本","休"],["間","問","聞"],["待","持"],["左","右"],["今","会"],["話","語","読"],["行","後"],["小","少"],["子","字","学"]]
};
const lookFor = ch => { const set = new Set(); [...LOOK.kana, ...LOOK.kanji].forEach(g=>{ if (g.includes(ch)) g.forEach(x=>set.add(x)); }); set.delete(ch); return [...set]; };
const kanaByChar = new Map(); // filled lazily
function kanaId(ch){ if (!kanaByChar.size) for (const [id,it] of ITEMS) if ((it.kind==="hira"||it.kind==="kata") && !kanaByChar.has(it.c)) kanaByChar.set(it.c, id); return kanaByChar.get(ch); }

/* ---------- varied practice: every card can be asked several ways ---------- */
const SR_OK = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
function sentWith(v){
  if (!v || v.jp.length < 2) return null;
  const s = D.sent.find(x=>x.jp.includes(v.jp) && x.jp.length > v.jp.length+2); return s || null;
}
function modesFor(id){
  const it = item(id); if (!it) return ["mean"];
  if (it.kind==="hira"||it.kind==="kata") return ["read","pick","listen"];
  if (it.kind==="kanji") return it.d.ex?.length ? ["mean","word","pick"] : ["mean","pick"];
  if (it.kind==="vocab"){ const m = it.rev ? ["produce","listen"] : ["mean","produce","listen"]; if (sentWith(it.d)) m.push("cloze"); if (SR_OK) m.push("say"); return m; }
  const m = ["gist","listen"]; if (SR_OK) m.push("say"); return m;
}
function pickMode(c){
  const ms = modesFor(c.id);
  if (c.st==="new" || !c.reps) return ms[0];           // first time: the plain way
  const i = ms.indexOf(c.lm); return ms[(i+1) % ms.length];   // then rotate, never the same way twice running
}
function options(right, pool, n=4){
  const out = [right]; for (const o of pool){ if (out.length>=n) break; if (o && !out.includes(o)) out.push(o); }
  return out.sort(()=>Math.random()-.5);
}
const shuffle = a => { a = [...a]; for (let i=a.length-1;i>0;i--){ const j = Math.floor(Math.random()*(i+1)); [a[i],a[j]] = [a[j],a[i]]; } return a; };
// builds the question side for one card in one mode. check(answer) -> {ok, part, note}
function ask(id, mode){
  const it = item(id), f = face(id), q = {mode, front:"", input:"text", ph:"", opts:null, check:null, audio:null, hint:""};
  const eye = t => `<div class="muted small rv-how">${t}</div>`;
  if (it.kind==="hira"||it.kind==="kata"){
    const same = [...ITEMS.values()].filter(x=>x.kind===it.kind && x.set==="basic").map(x=>x.c);
    if (mode==="read"){ q.front = `<div class="big jp">${esc(it.c)}</div>`+eye("How is it read? Type the romaji."); q.ph="romaji"; q.check = a=>({ok: a.trim().toLowerCase()===it.r || asKana(a)===K.toH(it.c)}); }
    else if (mode==="pick"){ q.front = `<div class="big">${esc(it.r)}</div>`+eye("Which "+(it.kind==="hira"?"hiragana":"katakana")+" is this? Watch out for look-alikes."); q.input="opts"; q.opts = options(it.c, [...lookFor(it.c), ...shuffle(same)]); q.check = a=>({ok:a===it.c}); }
    else { q.audio = it.c; q.front = `<div class="big">🔊</div>`+eye("Listen. Which one did you hear?"); q.input="opts"; q.opts = options(it.c, [...lookFor(it.c), ...shuffle(same)]); q.check = a=>({ok:a===it.c}); }
    return q;
  }
  if (it.kind==="kanji"){ const k = it.d;
    if (mode==="word" && k.ex?.[0]){ const e = k.ex[0]; q.front = `<div class="big s jp">${esc(e.w)}</div>`+eye(`A word with ${esc(k.k)}. Type its reading (kana or romaji).`); q.ph="reading"; q.check = a=>({ok: asKana(a)===kanaNorm(e.r)}); return q; }
    if (mode==="pick"){ const pool = [...lookFor(k.k), ...shuffle(D.kanji.filter(x=>x.lvl===k.lvl).map(x=>x.k))]; q.front = `<div class="big s">${esc(k.m.split(/[,;]/)[0])}</div>`+eye("Which kanji means this?"); q.input="opts"; q.opts = options(k.k, pool); q.check = a=>({ok:a===k.k}); return q; }
    q.front = `<div class="big jp">${esc(k.k)}</div>`+eye("What does it mean? Type it in English."); q.ph="meaning"; q.check = a=>({ok: meaningOk(a, k.m)}); return q;
  }
  if (it.kind==="vocab"){ const v = it.d, hasK = v.jp!==v.kana;
    const rd = a => asKana(a)===kanaNorm(v.kana) || a.trim()===v.jp;
    if (mode==="produce"){ q.front = `${picBox(v.pic,"","lg")}<div class="big s">${esc(v.en)}</div>`+eye("Say it in Japanese: type it in kana or romaji."); q.ph="Japanese (kana or romaji)"; q.check = a=>({ok: rd(a)}); return q; }
    if (mode==="listen"){ q.audio = v.kana; q.front = `<div class="big">🔊</div>`+eye("Listen. Type what it means, or what you heard."); q.ph="meaning or what you heard"; q.check = a=>({ok: meaningOk(a, v.en) || rd(a)}); return q; }
    if (mode==="cloze"){ const s = sentWith(v); q.front = `<div class="big s jp">${esc(s.jp.replace(v.jp, "＿＿"))}</div><div class="muted">${esc(s.en)}</div>`+eye("Which word fills the gap? Type it in kana or romaji."); q.ph="the missing word"; q.check = a=>({ok: rd(a)}); q.ctx = s; return q; }
    if (mode==="say"){ q.input="say"; q.front = `${picBox(v.pic,"","lg")}<div class="big s">${esc(v.en)}</div>`+eye("Say it out loud in Japanese."); q.target = {jp:v.jp, kana:v.kana, en:v.en, id}; return q; }
    q.front = `<div class="big jp ${v.jp.length>3?"s":""}">${esc(v.jp)}</div>`+eye(hasK?"What does it mean? (Typing the reading counts as half.)":"What does it mean? Type it in English."); q.ph="meaning";
    q.check = a=>{ if (meaningOk(a, v.en)) return {ok:true}; if (hasK && rd(a)) return {ok:false, part:true, note:"Reading right, but what does it mean?"}; return {ok:false}; };
    return q;
  }
  const s = it.d || it;
  if (mode==="say"){ q.input="say"; q.front = `<div class="big s">${esc(s.en)}</div>`+eye("Read it out loud. The app listens and checks."); q.target = {jp:s.jp, kana:s.kana, en:s.en, id}; q.show = true; return q; }
  if (mode==="listen"){ q.audio = s.kana||s.jp; q.front = `<div class="big">🔊</div>`+eye("Listen. What do you think it means? Guess in English: half right still helps."); }
  else q.front = `<div class="big s jp">${esc(s.jp)}</div>`+eye("Before you look: what do you think it means? Take a guess in English.");
  q.ph = "your guess"; q.gist = true; q.check = a=>{ const g = gistScore(a, s.en); return {ok: g>=0.6, part: g>=0.3 && g<0.6, score:g}; };
  return q;
}

/* ---------- review session ---------- */
let queue = [], rvCur = null, shown = false, sessionDone = 0, rvQ = null, rvRes = null, rvT0 = 0;
function interleave(ids){
  // mix kinds so two cards of the same kind rarely sit next to each other
  const rest = [...ids], out = [];
  while (rest.length){ const last = out.length ? kindOf(out[out.length-1]) : null; let i = rest.findIndex((id,j)=>j<8 && kindOf(id)!==last); if (i<0) i = 0; out.push(rest.splice(i,1)[0]); }
  return out;
}
function buildQueue(){
  const due = dueList().sort((a,b)=>a.due-b.due);
  const nw = newList().slice(0, newLeft());
  const q = []; let ni = 0; due.forEach((c,i)=>{ q.push(c.id); if (i%4===3 && ni<nw.length) q.push(nw[ni++].id); });
  while (ni<nw.length) q.push(nw[ni++].id);
  queue = interleave(q);
}
function reviewView(){
  $("#rv-new").value = String(S.set.newPerDay); $("#rv-rev").checked = !!S.set.reverse;
  buildQueue(); sessionDone = 0; nextCard();
  window.SPEAK?.renderList();
}
const MODE_NAME = {read:"Read it", pick:"Pick it", listen:"Listen", mean:"Meaning", word:"In a word", produce:"Say it in Japanese", cloze:"Fill the gap", say:"Speak", gist:"Guess the meaning"};
function nextCard(){
  const body = $("#rv-body");
  if (!queue.length){
    const soon = Object.values(S.cards).filter(c=>(c.st==="learn"||c.st==="relearn") && item(c.id)).sort((a,b)=>a.due-b.due)[0];
    const total = Object.keys(S.cards).length;
    if (soon && soon.due - Date.now() < 15*MIN){ queue.push(soon.id); }
    else {
      const nextDue = Object.values(S.cards).filter(c=>c.st!=="new").sort((a,b)=>a.due-b.due)[0];
      body.innerHTML = `<div class="flash"><div class="fcard" style="cursor:default"><div class="big s">${total?"お疲れさま！":"Your deck is empty"}</div><p class="muted">${total ? (sessionDone?`${sessionDone} reviews done. `:"")+"Nothing is due right now."+(nextDue?` Next card is due in ${fmtIvl(Math.max(0,nextDue.due-Date.now()))}.`:"") : "Open Today for your day's plan, or add hiragana, words, kanji or sentences from their tabs."}</p>
      <div class="row" style="justify-content:center"><button class="pri" onclick="location.hash='#today'">Back to Today</button>${total?`<button onclick="window.STICK&&STICK.lookalike()">Look-alike round</button>`:""}</div></div></div>`;
      refreshCounts(); return;
    }
  }
  rvCur = queue.shift(); shown = false; rvRes = null;
  const c = S.cards[rvCur], f = face(rvCur);
  if (!f){ nextCard(); return; }
  let mode = pickMode(c), q;
  try { q = ask(rvCur, mode); } catch(e){ q = ask(rvCur, modesFor(rvCur)[0]); }
  if (q.input==="say" && !window.SPEAK) q = ask(rvCur, modesFor(rvCur)[0]);
  rvQ = q; rvT0 = Date.now();
  const left = queue.length + 1;
  const ans = q.input==="opts"
    ? `<label class="small muted rv-guess"><input type="checkbox" id="rv-unsure"> 🤔 I'm guessing</label><div class="opts rv-opts">${q.opts.map(o=>`<button class="${/[぀-鿿]/.test(o)?"jp":""}" data-o="${esc(o)}">${esc(o)}</button>`).join("")}</div>`
    : q.input==="say" ? `<div id="rv-say"></div>`
    : `<input id="rv-type" placeholder="${esc(q.ph)}" autocomplete="off" autocapitalize="off" spellcheck="false" lang="${/Japanese|reading|romaji|kana|word/.test(q.ph)?"ja":"en"}">
       <div class="row rv-check"><button class="pri" id="rv-sure">Check: I'm sure <span class="small">(Enter)</span></button><button id="rv-unsure-b">Check: not sure</button><button class="sm" id="rv-idk">I don't know</button></div>`;
  body.innerHTML = `<div class="flash"><div class="progress"><div style="width:${sessionDone/(sessionDone+left)*100}%"></div></div>
  <div class="row small muted" style="margin-bottom:8px"><span>${left} left</span><span class="sp"></span><span class="chip">${esc(MODE_NAME[q.mode]||"")}</span><span>${c.st==="new"?"New card":c.st==="rev"?"Last gap "+c.ivl+"d":"Learning"}</span></div>
  <div class="fcard" id="rv-card" style="cursor:default"><div>${q.front}</div>${q.audio?`<button class="sm say" data-say="${esc(q.audio)}">▶ Play again</button>`:""}
  <div class="rv-in">${ans}</div>
  <div class="ans" id="rv-ans" hidden></div></div>
  <div id="rv-ctrl"></div></div>`;
  if (q.audio) say(q.audio);
  const inp = $("#rv-type");
  if (inp){
    inp.focus();
    inp.onkeydown = e=>{ if (e.key==="Enter"){ e.preventDefault(); submit(inp.value, !e.shiftKey); } };
    $("#rv-sure").onclick = ()=>submit(inp.value, true);
    $("#rv-unsure-b").onclick = ()=>submit(inp.value, false);
    $("#rv-idk").onclick = ()=>submit("", false, true);
  }
  const op = $("#rv-card .rv-opts");
  if (op) op.onclick = e=>{ const b = e.target.closest("button"); if (!b || shown) return; op.querySelectorAll("button").forEach(x=>{ x.disabled = true; if (x.dataset.o===q.opts.find(o=>q.check(o).ok)) x.classList.add("right"); }); const r = q.check(b.dataset.o); if (!r.ok) b.classList.add("wrong"); submit(b.dataset.o, !$("#rv-unsure").checked, false, r); };
  if (q.input==="say"){
    const box = $("#rv-say");
    window.SPEAK.ask(q.target, box, {title: q.show ? "Read it out loud" : "Say it in Japanese", hide: !q.show, skipLabel:"I don't know", onResult: r=>{ if (!shown) setTimeout(()=>submit("", true, false, {ok:r.score>=0.92, part:r.score>=0.7 && r.score<0.92, spoken:true}), 900); }})
      .then(r=>{ if (r===null && !shown) submit("", false, true); });
  }
}
function submit(answer, sure, idk, pre){
  if (shown) return;
  if (!idk && !pre && !String(answer).trim()){ $("#rv-type")?.focus(); return; }
  const q = rvQ, r = pre || (idk ? {ok:false} : q.check(answer));
  rvRes = {...r, sure: !!sure && !idk, idk, answer};
  if (!r.spoken && !idk) { SK.cal.push({d:today(), s:rvRes.sure?1:0, k:r.ok?1:0, id:rvCur}); }
  reveal();
}
function reveal(){
  if (shown) return; shown = true;
  const c = S.cards[rvCur], f = face(rvCur), r = rvRes || {ok:false, idk:true}, q = rvQ;
  const note = SK.elab[rvCur];
  $("#rv-ans").innerHTML = f.back + (q && q.ctx ? `<div class="small" style="margin-top:8px"><span class="jp">${esc(q.ctx.jp)}</span> · ${esc(q.ctx.en)}</div>` : "") + (note && kindOf(rvCur)!=="word" ? `<div class="rv-note">✍️ <b>Your note:</b> ${esc(note)}</div>` : "");
  $("#rv-ans").hidden = false; mountStrokes($("#rv-ans"));
  const ti = $("#rv-type"); if (ti) ti.disabled = true; $("#rv-card .rv-check")?.remove();
  if (f.say && !(q && q.audio)) say(f.say);
  // grade the answer for you; you can still change it
  const g = r.ok ? (r.sure===false ? 2 : 3) : (r.part ? 2 : 1);
  const lab = g => { const n = sched(c, g, true); return fmtIvl(n.due - Date.now()); };
  const msg = r.idk ? `<p class="fb no">No problem. Read it, say it, and it comes back soon.</p>`
    : r.ok ? `<p class="fb ok">${r.sure===false?"Right, even though you weren't sure: it comes back a bit sooner.":"Correct"}</p>`
    : r.part ? `<p class="fb">${esc(r.note || (q.gist ? `Close: about ${Math.round((r.score||0)*100)}% of the meaning. Compare with the answer.` : "Close. Check the part that was off."))}</p>`
    : `<p class="fb no">${q && q.gist ? "Not quite. Compare your guess with the answer: guessing first still helps it stick." : r.sure ? "Not quite, and you felt sure: that's a blind spot worth fixing." : "Not quite."}${rvRes?.answer && !r.spoken ? ` <span class="muted">You answered: ${esc(rvRes.answer)}</span>` : ""}</p>`;
  const kind = kindOf(rvCur), canNote = (kind==="word"||kind==="kanji") && (c.st==="new" || !r.ok);
  $("#rv-ctrl").innerHTML = `${msg}
  <div class="grades">${[1,2,3,4].map(n=>`<button class="${n===1?"g1":n===3?"g3":""} ${n===g?"sug":""}" data-g="${n}">${["","Again","Hard","Good","Easy"][n]}<small>${lab(n)}</small></button>`).join("")}</div>
  <p class="small muted" style="text-align:center">The app picked <b>${["","Again","Hard","Good","Easy"][g]}</b> from your answer. Enter accepts it, or press 1–4 / tap to change it.</p>
  ${canNote ? `<div class="rv-elab"><label class="small"><b>✍️ Make it stick</b> (optional): ${r.ok?"write your own sentence with it, or link it to something in your life.":"write a memory hook so it sticks next time."}</label>
    <div class="row"><input id="rv-elab" value="${esc(note||"")}" placeholder="${r.ok?"e.g. 毎日 coffee を のみます: I drink coffee every day":"e.g. 目 looks like an eye turned on its side"}"><button class="sm" id="rv-elab-s">Save</button></div></div>` : ""}`;
  $("#rv-ctrl .grades").onclick = e=>{ const b = e.target.closest("[data-g]"); if (b) grade(+b.dataset.g); };
  rvRes = {...r, sug:g};
  const es = $("#rv-elab-s"); if (es) es.onclick = ()=>{ const v = $("#rv-elab").value.trim(); if (v) SK.elab[rvCur] = v; else delete SK.elab[rvCur]; skSave(); es.textContent = "Saved"; };
  $(`#rv-ctrl [data-g="${g}"]`).focus({preventScroll:true});
}
function grade(g){
  const c = S.cards[rvCur]; if (!c) return;
  const wasNew = c.st==="new";
  const n = sched(c, g, false); if (rvQ) n.lm = rvQ.mode; S.cards[rvCur] = n;
  if (wasNew){ const d = today(); S.set.newLog[d] = (S.set.newLog[d]||0)+1; }
  const d = today(); if (!(S.set.days||[]).includes(d)){ S.set.days = [...(S.set.days||[]), d].slice(-400); pushSet(); }
  if (wasNew) pushSet();
  Object.keys(S.set.newLog).forEach(k=>{ if (k < d.slice(0,8)+"00" && Object.keys(S.set.newLog).length>40) delete S.set.newLog[k]; });
  // mistakes are fuel: remember misses, and celebrate them once they're fixed
  const m = SK.miss[rvCur];
  if (g===1) SK.miss[rvCur] = {n:(m?.n||0)+1, d, fixed:null};
  else if (m && !m.fixed && rvRes?.ok) m.fixed = d;
  logGrade();
  saveLocal(); push(n); sessionDone++;
  if (n.st==="learn"||n.st==="relearn") queue.splice(Math.min(queue.length, 4), 0, rvCur);
  refreshCounts(); nextCard();
}
document.addEventListener("keydown", e=>{
  if (location.hash!=="#review" || dlg.open || !shown) return;
  if (e.target.matches("input,textarea,select")) return;
  if (e.key==="Enter" && rvRes?.sug && !e.target.closest("button")){ e.preventDefault(); grade(rvRes.sug); }
  else if (/^[1-4]$/.test(e.key)) grade(+e.key);
});
$("#rv-new").onchange = e=>{ S.set.newPerDay = +e.target.value; saveLocal(); pushSet(); reviewView(); refreshCounts(); };
$("#rv-rev").onchange = e=>{
  S.set.reverse = e.target.checked; saveLocal(); pushSet();
  if (S.set.reverse){ const ids = Object.keys(S.cards).filter(id=>id.startsWith("v:")).map(id=>"vr:"+id.slice(2)); addCards(ids); reviewView(); }
};

/* ---------- memory ---------- */
function memoryView(){
  const m = D.mem; if (!m){ $("#m-body").innerHTML = `<p class="muted">Loading…</p>`; return; }
  const link = u => /^https:\/\//.test(u||"") ? ` <a href="${esc(u)}" target="_blank" rel="noopener">source</a>` : "";
  $("#m-body").innerHTML = `
  <div class="ab"><div class="a"><h4>How this app uses it</h4>Every tab feeds one review deck. Cards return on a schedule (1 min, 10 min, 1 day, then growing gaps) aimed at about ${Math.round((m.srs?.targetRetention||0.9)*100)}% recall. You recall before you see the answer, quizzes add your misses back to the deck, and new cards are mixed in among old ones.</div>
  <div class="b"><h4>Your daily routine</h4><ol style="margin:0;padding-left:20px">${(m.daily||[]).map(d=>`<li>${esc(d)}</li>`).join("")}</ol></div></div>
  <h3 style="margin-top:28px">The techniques, and the evidence</h3>
  <div class="mem">${(m.principles||[]).map(p=>`<article><h3>${esc(p.name)}</h3><p>${esc(p.why)}</p><p><b>Do this:</b> ${esc(p.how)}</p><p class="small muted">${esc(p.evidence)}${link(p.url)}</p></article>`).join("")}</div>
  <h3 style="margin-top:28px">Stages from zero to professional</h3>
  <div class="tl">${(m.stages||[]).map(s=>`<div><b>${esc(s.name)}<br><span class="small muted">${esc(s.weeks||"")}</span></b><span>${esc(s.goal)}<br><span class="small muted">${esc((s.focus||[]).join(" · "))}</span></span></div>`).join("")}</div>
  ${m.srs?.algorithm?`<details style="margin-top:20px"><summary>The scheduling rules in detail</summary><p class="small">${esc(m.srs.algorithm)}</p></details>`:""}`;
}

/* ---------- backup / restore ---------- */
function backupCode(){ return btoa(unescape(encodeURIComponent(JSON.stringify({v:1, at:Date.now(), cards:S.cards, set:S.set})))); }
$("#bk-export").onclick = ()=>{
  const code = backupCode();
  $("#bk-out").innerHTML = `<p class="small">Keep this code somewhere safe (notes app, email to yourself). ${Object.keys(S.cards).length} cards.</p><textarea id="bk-code" readonly>${esc(code)}</textarea>
  <div class="row"><button class="sm" id="bk-copy">Copy code</button><button class="sm" id="bk-file">Save as file</button><span class="small muted" id="bk-msg"></span></div>`;
  $("#bk-copy").onclick = async ()=>{ try { await navigator.clipboard.writeText(code); $("#bk-msg").textContent="Copied."; } catch(e){ $("#bk-code").select(); $("#bk-msg").textContent="Select the code and copy it."; } };
  $("#bk-file").onclick = ()=>{
    try { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([code],{type:"text/plain"})); a.download = "nihongo-backup-"+today()+".txt"; document.body.append(a); a.click(); a.remove(); $("#bk-msg").textContent="Saved (if your browser allows downloads here)."; }
    catch(e){ $("#bk-msg").textContent="Downloads are blocked here: copy the code instead."; }
  };
};
$("#bk-import").onclick = ()=>{
  $("#bk-out").innerHTML = `<p class="small">Paste a backup code, or pick a backup file. Cards are merged: whichever copy was reviewed more recently wins.</p><textarea id="bk-in" placeholder="Paste backup code"></textarea>
  <div class="row"><input type="file" id="bk-f" accept=".txt,text/plain" style="max-width:220px"><button class="sm pri" id="bk-go">Restore</button><span class="small muted" id="bk-msg"></span></div>`;
  $("#bk-f").onchange = async e=>{ const f = e.target.files[0]; if (f) $("#bk-in").value = (await f.text()).trim(); };
  $("#bk-go").onclick = ()=>{
    try {
      const o = JSON.parse(decodeURIComponent(escape(atob($("#bk-in").value.trim()))));
      if (!o || typeof o.cards!=="object") throw 0;
      let n = 0;
      Object.values(o.cards).forEach(c=>{ if (!c || !c.id) return; const l = S.cards[c.id]; if (!l || (c.t||0) > (l.t||0)){ S.cards[c.id] = c; push(c); n++; } });
      if (o.set){ S.set.days = [...new Set([...(S.set.days||[]), ...(o.set.days||[])])].sort().slice(-400); if (o.set.newPerDay) S.set.newPerDay = o.set.newPerDay; pushSet(); }
      saveLocal(); refreshCounts(); renderLadder();
      $("#bk-msg").textContent = `Restored ${n} cards.`;
    } catch(e){ $("#bk-msg").textContent = "That code didn't read correctly. Copy the whole thing."; }
  };
};

/* ---------- installable app (works outside Claude) ---------- */
const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
let installEvt = null;
addEventListener("beforeinstallprompt", e=>{ e.preventDefault(); installEvt = e; $("#pwa-install").hidden = false; });
$("#pwa-install").onclick = async ()=>{ if (!installEvt) return; installEvt.prompt(); const r = await installEvt.userChoice; $("#pwa-state").textContent = r.outcome==="accepted" ? "Installed." : ""; installEvt = null; $("#pwa-install").hidden = true; };
if (standalone) $("#pwa-state").textContent = "You're using the installed app.";
try { if ("serviceWorker" in navigator && !/claude\.ai|claudeusercontent/.test(location.hostname)) navigator.serviceWorker.register("sw.js").then(()=>{ if (!standalone) $("#pwa-state").textContent = "Works offline once loaded."; }).catch(()=>{}); } catch(e){}

/* ---------- routing ---------- */
const VIEWS = {village:()=>window.VILLAGE?.show(), puzzles:()=>window.PUZZLES?.show(), quests:()=>window.QUESTS?.show(), toons:()=>window.TOONS?.show(), game:()=>window.GAME?.show(), watch:()=>window.WATCH?.show(), home:()=>{renderLadder();refreshCounts();window.STICK?.homeBadge();}, today:()=>window.STICK?.show(), hiragana:()=>kanaView("hiragana"), katakana:()=>kanaView("katakana"), romaji:romajiView, kanji:kanjiView, words:wordsView, sentences:sentView, grammar:grammarView, write:()=>{}, review:reviewView, memory:memoryView};
function route(){
  const h = (location.hash||"#home").slice(1); const v = VIEWS[h] ? h : "home";
  if (v!=="watch") window.WATCH?.hide();
  if (v!=="game") window.GAME?.hide();
  if (v!=="toons") window.TOONS?.hide();
  if (v!=="village") window.VILLAGE?.hide();
  if (v!=="quests") window.QUESTS?.hide();
  window.STICK?.visit(v);
  document.querySelectorAll(".view").forEach(x=>x.classList.toggle("on", x.id==="v-"+v));
  document.querySelectorAll("#nav a").forEach(a=>a.classList.toggle("on", a.getAttribute("href")==="#"+v));
  const a = document.querySelector(`#nav a[href="#${v}"]`);
  if (a){ $("#navic").textContent = a.querySelector("span").textContent; $("#navcur").textContent = a.childNodes[1].textContent.trim(); }
  menuOpen(false);
  VIEWS[v]();
}
addEventListener("hashchange", ()=>{ route(); scrollTo({top:0}); });
/* dropdown menu */
function menuOpen(on){
  const btn = $("#navbtn"), nav = $("#nav"); if (!btn) return;
  nav.hidden = !on; btn.setAttribute("aria-expanded", on);
  if (on){ const cur = nav.querySelector("a.on") || nav.querySelector("a"); cur.focus({preventScroll:true}); cur.scrollIntoView({block:"nearest"}); }
}
$("#navbtn").addEventListener("click", e=>{ e.stopPropagation(); menuOpen($("#nav").hidden); });
document.addEventListener("click", e=>{ if (!e.target.closest("#menu")) menuOpen(false); });
$("#nav").addEventListener("click", e=>{ if (e.target.closest("a")) menuOpen(false); });
document.addEventListener("keydown", e=>{
  const nav = $("#nav"); if (nav.hidden) return;
  if (e.key==="Escape"){ menuOpen(false); $("#navbtn").focus(); }
  if (e.key==="ArrowDown"||e.key==="ArrowUp"){ e.preventDefault(); const L=[...nav.querySelectorAll("a")], i=L.indexOf(document.activeElement); L[(i+(e.key==="ArrowDown"?1:-1)+L.length)%L.length].focus(); }
});
const setHH = ()=>document.documentElement.style.setProperty("--hh", document.querySelector("header").offsetHeight+"px");
setHH(); addEventListener("resize", setHH);
window.NIHONGO = {hookHTML, hookDlg, wordHook, esc, say, addCards, D, romaOf, cards: ()=>S.cards, items: ITEMS, item, face, SK, skSave, dayLog, introduce, pullForward, today, asKana, kanaNorm, meaningOk, LOOK, kanaId, openDlg, quiz, flipDeck, dueCount: ()=>dueList().length, picBox, mountStrokes, openGrammar: id=>{ gSel = id; location.hash = "#grammar"; if (location.hash==="#grammar") grammarView(); }};
addEventListener("load", ()=>{ if (["#watch","#puzzles","#village"].includes(location.hash)) route(); });
route(); refreshCounts();

/* ---------- load data ---------- */
(async()=>{
  const [kanji, vocab, sent, gram, mem, hooks] = await Promise.all([...["kanji","vocab","sentences","grammar","memory","hooks"].map(getJSON), OVERLAY.art()]);
  D.hooks = hooks || {};
  D.kanji = Array.isArray(kanji)?kanji:[]; D.vocab = Array.isArray(vocab)?vocab:[]; D.sent = Array.isArray(sent)?sent:[]; D.gram = Array.isArray(gram)?gram:[]; D.mem = mem;
  D.kanji.forEach(k=>ITEMS.set("kj:"+k.k,{kind:"kanji",d:k,stage:k.lvl}));
  D.vocab.forEach(v=>{ ITEMS.set(vid(v),{kind:"vocab",d:v,stage:v.lvl}); ITEMS.set("vr:"+v.jp+"|"+v.kana,{kind:"vocab",d:v,rev:true,stage:v.lvl}); });
  D.sent.forEach(s=>ITEMS.set("s:"+s.id,{kind:"sent",d:s,stage:s.lvl}));
  DICT = null; route(); refreshCounts();
  initCloud();
})();
}
