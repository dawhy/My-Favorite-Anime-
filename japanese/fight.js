/* Kotoba Samurai, the fights: every fighter's own moves, the way each blow is answered, and the light a blade leaves behind.
   A move is a list of moments [when 0..1, stance]. A stance says where the hands, the blade and the feet are; cast.js bends the body to reach it, so the feet stay
   on the ground and both hands stay on the handle. off = steps toward the other fighter (m), hop = height, spin = turn, hit = the moment it lands. */
import * as T from "./vendor/three.min.js";
const TAU = Math.PI * 2;
export const MOVES = {
  /* two hands: straight down on the head */
  men: {d: .62, hit: .5, k: [[.34, {R: [-.05, .36, .1], aim: [0, .75, -.8], lean: -.1, f: .12, b: -.3, off: -.12}], [.52, {R: [-.03, -.06, .52], aim: [0, -.05, 1], lean: .26, f: .56, b: -.5, kb: .75, up: .5, off: .78}], [.72, {R: [-.03, -.26, .46], aim: [0, -.5, 1], lean: .26, f: .56, b: -.5, kb: .75, up: .5, off: .72}]]},
  /* across the body, from the right hip out to the left */
  dou: {d: .6, hit: .5, k: [[.32, {R: [-.3, .02, .1], aim: [-1, .35, -.5], tu: -.5, cy: -.3, f: .2, b: -.32, off: -.05}], [.52, {R: [-.02, -.12, .5], aim: [.15, .02, 1], tu: .1, lean: .22, f: .5, b: -.46, kb: .8, off: .74}], [.7, {R: [.24, -.08, .32], aim: [1, .12, .25], tu: .5, cy: .3, lean: .16, f: .5, b: -.46, kb: .8, off: .7}]]},
  /* from low behind up into the air */
  rise: {d: .6, hit: .5, k: [[.32, {R: [-.26, -.44, .12], aim: [-.35, -.7, -.7], tu: -.4, lean: .3, f: .3, b: -.36, kb: .95, off: .05}], [.52, {R: [-.02, -.04, .52], aim: [.05, .3, 1], lean: .08, f: .5, b: -.46, kb: .6, off: .74}], [.7, {R: [.12, .32, .3], aim: [.3, 1, .1], tu: .3, lean: -.12, f: .5, b: -.46, kb: .5, off: .66}]]},
  /* a full turn with the blade level */
  whirl: {d: .78, hit: .62, k: [[.22, {R: [-.28, -.02, .14], aim: [-1, .1, -.3], tu: -.5, cy: -.3, f: .2, b: -.3, off: 0, spin: -.35}], [.62, {R: [-.02, -.06, .5], aim: [.1, .02, 1], tu: 0, lean: .15, f: .5, b: -.46, kb: .8, off: .76, spin: TAU}], [.78, {R: [.24, -.04, .32], aim: [1, .1, .3], tu: .45, cy: .3, lean: .14, f: .5, b: -.46, kb: .8, off: .72, spin: TAU}], [1, {spin: TAU, off: 0}]]},
  /* the point goes straight in */
  tsuki: {d: .5, hit: .5, k: [[.32, {R: [-.2, -.12, .1], aim: [.05, .05, 1], tu: -.35, lean: 0, f: .16, b: -.34, off: -.1}], [.5, {R: [-.06, .02, .62], aim: [.06, .04, 1], tu: .2, lean: .24, f: .64, b: -.56, kb: .85, up: .6, off: .8}], [.68, {R: [-.06, .02, .58], aim: [.06, .04, 1], tu: .2, lean: .22, f: .6, b: -.54, kb: .85, up: .6, off: .74}]]},
  /* a jump that comes down with the blade */
  tobi: {d: .84, hit: .62, k: [[.18, {R: [-.05, -.1, .3], lean: .3, kb: 1.15, off: -.1}], [.44, {R: [-.05, .4, .06], aim: [0, .6, -.9], lean: -.16, f: .2, b: -.3, kb: .9, off: .4, hop: .62}], [.62, {R: [-.03, -.1, .52], aim: [0, -.25, 1], lean: .36, f: .56, b: -.5, kb: 1.05, off: .82, hop: 0}], [.8, {R: [-.03, -.3, .44], aim: [0, -.6, 1], lean: .34, f: .56, b: -.5, kb: 1, off: .76}]]},
  /* one hand: the axe or long sword comes over the shoulder */
  hack: {d: .7, hit: .54, k: [[.38, {R: [-.3, .4, -.1], aim: [-.1, .7, -.8], tu: -.55, cy: -.2, lean: -.12, f: .1, b: -.34, off: -.15}], [.55, {R: [-.1, -.04, .54], aim: [.05, -.05, 1], tu: .25, lean: .32, f: .54, b: -.5, kb: .8, up: .5, off: .8}], [.74, {R: [.04, -.34, .4], aim: [.3, -.8, .7], tu: .4, lean: .34, f: .54, b: -.5, kb: .8, up: .5, off: .74}]]},
  /* one hand, level, from outside to inside and back again */
  side: {d: .58, hit: .5, k: [[.32, {R: [-.44, .06, .02], aim: [-1, .2, -.4], tu: -.5, f: .18, b: -.32, off: -.04}], [.52, {R: [-.08, -.04, .54], aim: [.1, .02, 1], tu: .15, lean: .2, f: .5, b: -.46, kb: .7, off: .76}], [.7, {R: [.2, -.02, .36], aim: [1, .1, .3], tu: .45, lean: .16, f: .5, b: -.46, kb: .7, off: .7}]]},
  back: {d: .54, hit: .5, k: [[.3, {R: [.2, .02, .28], aim: [1, .3, -.1], tu: .45, f: .3, b: -.34, off: .25}], [.52, {R: [-.1, 0, .54], aim: [-.05, .04, 1], tu: -.05, lean: .18, f: .52, b: -.46, kb: .7, off: .78}], [.7, {R: [-.42, .06, .28], aim: [-1, .2, .3], tu: -.4, lean: .12, f: .5, b: -.46, kb: .7, off: .7}]]},
  /* the fencer's lunge: the back leg straight, the arm long */
  lunge: {d: .56, hit: .46, k: [[.28, {R: [-.2, .04, .24], aim: [.04, .1, 1], tu: -.5, lean: -.04, f: .16, b: -.32, off: -.08}], [.46, {R: [-.12, .1, .68], aim: [.06, -.02, 1], tu: -.35, cy: .1, lean: .22, f: .76, b: -.62, kb: .95, off: .82}], [.66, {R: [-.12, .1, .64], aim: [.06, -.02, 1], tu: -.35, cy: .1, lean: .2, f: .74, b: -.6, kb: .95, off: .78}]]},
  jab: {d: .34, hit: .5, k: [[.24, {R: [-.2, .02, .3], aim: [.04, .05, 1], tu: -.4, f: .3, b: -.36, off: .3}], [.5, {R: [-.12, .08, .64], aim: [.05, 0, 1], tu: -.3, lean: .16, f: .56, b: -.46, kb: .7, off: .74}]]},
  /* spear: long reach, both the push and a stab from above */
  spear: {d: .54, hit: .48, k: [[.3, {R: [-.28, -.1, -.14], aim: [.08, .05, 1], tu: -.6, f: .24, b: -.36, off: -.12}], [.48, {R: [-.14, -.02, .56], aim: [.08, .02, 1], tu: .1, lean: .28, f: .66, b: -.56, kb: .9, up: .6, off: .62}], [.66, {R: [-.14, -.02, .5], aim: [.08, .02, 1], tu: .05, lean: .26, f: .64, b: -.54, kb: .9, up: .6, off: .56}]]},
  over: {d: .74, hit: .58, k: [[.38, {R: [-.26, .46, -.06], aim: [.1, -.12, 1], tu: -.5, lean: -.12, f: .16, b: -.34, off: .1, hop: .34}], [.58, {R: [-.14, .16, .56], aim: [.05, -.42, 1], tu: .15, lean: .34, f: .6, b: -.52, kb: .85, off: .66, hop: 0}], [.76, {R: [-.14, .1, .5], aim: [.05, -.45, 1], tu: .1, lean: .3, f: .58, b: -.5, kb: .85, off: .6}]]},
  /* the shield as a weapon */
  bash: {d: .5, hit: .5, dull: 1, k: [[.28, {S: [.3, 0, .12], tu: .4, f: .22, b: -.32, off: -.06, lean: .1}], [.5, {S: [.04, .04, .56], sa: [0, 1, .1], tu: -.4, lean: .3, f: .56, b: -.5, kb: .8, off: .86}], [.68, {S: [.04, .04, .52], tu: -.35, lean: .26, f: .54, b: -.48, kb: .8, off: .78}]]},
  /* the oni: the club comes down so hard that the ground shakes */
  slam: {d: .96, hit: .58, quake: 1, k: [[.4, {R: [-.24, .5, -.1], L: [.1, .5, 0], aim: [0, .6, -1], lean: -.26, f: .16, b: -.3, kb: .3, off: -.15, hop: .1}], [.58, {R: [-.1, -.2, .56], L: [.16, -.2, .5], aim: [0, -.4, 1], lean: .5, f: .5, b: -.4, kb: 1, off: .62, hop: 0}], [.84, {R: [-.1, -.3, .52], L: [.16, -.3, .46], aim: [0, -.55, 1], lean: .5, f: .5, b: -.4, kb: 1, off: .56}]]},
  sweep: {d: .8, hit: .54, k: [[.36, {R: [-.52, .02, -.06], aim: [-1, .1, -.5], tu: -.6, cy: -.3, f: .16, b: -.34, off: -.1}], [.55, {R: [-.1, -.1, .56], aim: [.1, .02, 1], tu: .2, lean: .28, f: .5, b: -.46, kb: .8, off: .68}], [.75, {R: [.3, -.04, .36], aim: [1, .1, .2], tu: .6, cy: .3, lean: .24, f: .5, b: -.46, kb: .8, off: .62}]]},
  /* answers to a blow */
  hurt: {d: .52, k: [[.24, {R: [-.34, -.2, .18], tu: -.3, lean: -.3, head: -.3, f: .3, b: -.3, off: -.4}], [.6, {R: [-.3, -.26, .24], lean: -.08, f: .24, b: -.3, off: -.34}]]},
  reel: {d: .8, k: [[.16, {R: [-.44, .02, .1], S: [.4, -.06, .1], tu: -.5, lean: -.42, head: -.4, f: .34, b: -.26, off: -.5, hop: .08}], [.45, {R: [-.36, -.34, .22], tu: .2, lean: .3, head: .2, f: .3, b: -.36, kb: .9, off: -.82}], [.75, {R: [-.28, -.3, .28], lean: .22, kb: .7, off: -.6}]]},
  guard2: {d: .44, k: [[.3, {R: [-.2, .24, .38], aim: [1, .22, .12], lean: -.04, f: .3, b: -.4, kb: .55, off: -.1}], [.62, {R: [-.2, .2, .34], aim: [1, .22, .12], lean: -.1, f: .3, b: -.4, kb: .6, off: -.26}]]},
  guard1: {d: .44, k: [[.3, {R: [-.02, .12, .44], aim: [.5, 1, .1], tu: -.2, f: .28, b: -.38, kb: .5, off: -.1}], [.62, {R: [-.02, .1, .4], aim: [.5, 1, .1], tu: -.25, f: .28, b: -.38, kb: .55, off: -.26}]]},
  guardS: {d: .44, k: [[.3, {S: [.06, .1, .46], sa: [0, 1, .05], tu: -.45, lean: .1, f: .3, b: -.38, kb: .65, off: -.1}], [.62, {S: [.06, .08, .4], tu: -.45, lean: .06, f: .3, b: -.38, kb: .7, off: -.26}]]},
  slip: {d: .56, k: [[.3, {tu: -.6, lean: .12, f: .26, b: -.36, kb: .85, off: -.16, side: .42}], [.66, {tu: -.5, lean: .1, kb: .8, off: -.1, side: .42}], [1, {off: 0, side: 0}]]},
  duck: {d: .52, k: [[.3, {lean: .62, head: -.3, f: .4, b: -.4, kb: 1.5, off: -.05}], [.66, {lean: .56, head: -.3, f: .4, b: -.4, kb: 1.45, off: 0}]]},
  leap: {d: .62, k: [[.16, {lean: .3, kb: 1.2}], [.5, {lean: .1, kb: .9, off: -.5, hop: .5}], [.78, {lean: .3, kb: 1.15, off: -.75, hop: 0}]]},
  /* the end of a fight: the sword is flicked clean and comes down slowly; spears, axes and clubs go up */
  flick: {d: 1.7, k: [[.16, {R: [-.36, .06, .2], aim: [-.8, .7, .1], tu: -.3, lean: -.04}], [.26, {R: [-.4, -.28, .2], aim: [-.7, -.6, .5], tu: -.2, lean: 0, head: .1}], [.62, {R: [-.38, -.32, .16], aim: [-.4, -.7, .5], f: .12, b: -.14, kb: .15, lean: -.02}], [1, {R: [-.38, -.32, .16], aim: [-.4, -.7, .5], f: .12, b: -.14, kb: .15, lean: -.02}]]},
  cheer: {d: 1.7, k: [[.24, {R: [-.26, .62, .08], aim: [.05, 1, .1], lean: -.12, head: -.2, f: .2, b: -.2, kb: .15, hop: 0}], [.34, {R: [-.26, .56, .1], aim: [.05, 1, .1], lean: -.06, head: -.16}], [.44, {R: [-.26, .64, .08], aim: [.05, 1, .1], lean: -.14, head: -.2}], [1, {R: [-.26, .64, .08], aim: [.05, 1, .1], lean: -.12, head: -.2}]]}
};
/* who fights how. light: quick cuts, heavy: a blow that is meant to land, art: the special in one flow, foil: how this one keeps a blow away */
export const STYLE = {
  samurai: {light: ["dou", "rise", "tsuki"], heavy: ["men", "dou"], art: ["dou", "rise", "tobi"], foil: ["guard2", "guard2", "slip"], end: "flick"},
  master: {light: ["tsuki", "dou"], heavy: ["men", "rise"], art: ["tsuki", "whirl", "men"], foil: ["slip", "guard2"], end: "flick"},
  ninja: {light: ["side", "back"], heavy: ["tobi", "whirl"], art: ["side", "back", "tobi"], foil: ["leap", "duck", "slip"], end: "flick"},
  viking: {light: ["bash", "side"], heavy: ["hack", "hack"], art: ["bash", "side", "hack"], foil: ["guardS"], end: "cheer"},
  musketeer: {light: ["jab", "lunge"], heavy: ["lunge", "lunge"], art: ["jab", "jab", "lunge"], foil: ["guard1", "slip"], end: "flick"},
  spaniard: {light: ["jab", "side"], heavy: ["lunge", "back"], art: ["jab", "back", "lunge"], foil: ["guard1", "guardS", "slip"], end: "flick"},
  knight: {light: ["bash", "side"], heavy: ["hack", "side"], art: ["bash", "back", "hack"], foil: ["guardS"], end: "cheer"},
  zulu: {light: ["spear", "bash"], heavy: ["over", "spear"], art: ["bash", "spear", "over"], foil: ["guardS", "slip"], end: "cheer"},
  mali: {light: ["side", "back"], heavy: ["whirl", "hack"], art: ["back", "side", "whirl"], foil: ["guardS", "slip"], end: "flick"},
  pink: {light: ["side", "back", "dou"], heavy: ["whirl", "tobi"], art: ["side", "whirl", "tobi"], foil: ["duck", "leap", "guard2"], end: "cheer"},
  wine: {light: ["tsuki", "lunge"], heavy: ["lunge", "back"], art: ["jab", "tsuki", "whirl"], foil: ["slip", "guard1"], end: "flick"},
  neon: {light: ["rise", "tsuki", "dou"], heavy: ["men", "whirl"], art: ["rise", "whirl", "tobi"], foil: ["guard2", "slip", "leap"], end: "flick"},
  oni: {light: ["sweep"], heavy: ["slam", "sweep"], art: ["sweep", "sweep", "slam"], foil: ["guard1"], end: "cheer"}
};
/* long weapons reach further, so the same cuts are made from a longer way off */
for (const k of ["men", "dou", "rise", "whirl", "tsuki", "sweep"]) { const m = JSON.parse(JSON.stringify(MOVES[k])); for (const [, s] of m.k) if (s.off > .4) s.off -= .3; MOVES["long_" + k] = m; }
/* the abbot hardly moves his feet */
for (const [k, h] of [["still_men", "men"], ["still_dou", "dou"]]) { const m = JSON.parse(JSON.stringify(MOVES["long_" + h])); m.d *= 1.15; for (const [, s] of m.k) { if (s.f) s.f *= .6; if (s.b) s.b *= .6; if (s.kb) s.kb *= .6; } MOVES[k] = m; }
Object.assign(STYLE, {
  monk: {light: ["long_tsuki", "long_dou"], heavy: ["long_men", "long_whirl"], art: ["long_tsuki", "long_dou", "long_whirl"], foil: ["guard2", "slip"], end: "cheer"},
  tomoe: {light: ["long_dou", "long_rise"], heavy: ["long_whirl", "long_men"], art: ["long_rise", "long_dou", "long_whirl"], foil: ["guard2", "leap"], end: "flick"},
  abbot: {light: ["still_dou"], heavy: ["still_men", "long_sweep"], art: ["still_dou", "still_men", "long_sweep"], foil: ["slip", "guard2"], end: "cheer"}
});
const pick = a => a[Math.random() * a.length | 0], of = k => STYLE[k] || STYLE.samurai;
/* the plan of one exchange: beats {t, who (0 the one who wins it, 1 the other), move}, blows {t, who, kind, move}
   power 0: the answer came late, so the other one strikes first and is turned away. 1: the first cut is parried. 2: fast, both cuts land. 3: the special */
export function plan(a, b, power, {last = false, foiled = false, held = null} = {}) {
  const A = of(a), B = of(b), beats = [], blows = []; let t = 0, prev = null; const at = (who, move, t0) => beats.push({t: Math.max(0, t0), who, move});
  const cut = (who, move, kind) => { const m = MOVES[move], from = beats.length && prev === who ? t : t, hit = from + m.d * m.hit; at(who, move, from); const o = 1 - who, s = of(o ? b : a); let ans; if (kind === "foil") { ans = pick(s.foil); if (move === "slam" && ans.startsWith("guard")) ans = "slip"; at(o, ans, hit - MOVES[ans].d * .32); } else if (kind === "hit" || kind === "big") at(o, kind === "big" ? "reel" : "hurt", hit - .02); blows.push({t: hit, who, kind: kind === "foil" ? /^guard/.test(ans) ? "clash" : "miss" : kind, move}); t = hit + m.d * (kind === "foil" ? .3 : .26); prev = who; return hit; };
  const end = m => last ? cut(0, m, "last") : cut(0, m, "big");
  if (foiled) { const m = held || pick(A.heavy); cut(0, m, "foil"); t += .1; }
  else if (held) cut(0, held, last ? "last" : "big");
  else if (power === 3) { cut(0, A.art[0], "hit"); cut(0, A.art[1], "hit"); end(A.art[2]); }
  else if (power === 2) { cut(0, pick(A.light), "hit"); end(pick(A.heavy)); }
  else if (power === 1) { cut(0, pick(A.light), "foil"); end(pick(A.heavy)); }
  else { cut(1, pick(B.light), "foil"); t += .04; end(pick(A.heavy)); }
  return {beats, blows, dur: t + .3};
}
export const heavy = k => pick(of(k).heavy), ending = k => of(k).end;
/* the stance at moment p (0..1) of a move, between base (the fighter's own guard) and its key moments */
const NUM = ["f", "b", "w", "kb", "tu", "bt", "up", "lean", "head", "cy", "off", "hop", "side", "spin"], VEC = ["R", "aim", "S", "sa", "L"], out = {};
export function stance(name, p, base) {
  const m = MOVES[name], K = m.k; let i = 0; while (i < K.length && K[i][0] <= p) i++; const a = i ? K[i - 1] : [0, null], b = i < K.length ? K[i] : [1, null], span = Math.max(1e-4, b[0] - a[0]); let u = Math.min(1, Math.max(0, (p - a[0]) / span)); const strike = m.hit != null && b[1] && Math.abs(b[0] - m.hit) < .06; u = strike ? u * u * (1.6 - .6 * u) : u * u * (3 - 2 * u);
  const dflt = k => k === "off" || k === "hop" || k === "side" || k === "spin" ? 0 : base[k]; for (const k in out) delete out[k];
  for (const k of NUM) { const x = a[1]?.[k] ?? dflt(k), y = b[1]?.[k] ?? dflt(k); if (x !== undefined && y !== undefined) out[k] = x + (y - x) * u; }
  for (const k of VEC) { const d = base[k] || (k === "sa" ? [0, 1, .06] : k === "S" ? [.2, -.1, .4] : null), x = a[1]?.[k] || d, y = b[1]?.[k] || d; if (!x || !y) continue; const o = [0, 0, 0], n = k === "aim" || k === "sa", lx = n ? Math.hypot(...x) : 1, ly = n ? Math.hypot(...y) : 1; for (let j = 0; j < 3; j++) o[j] = x[j] / lx + (y[j] / ly - x[j] / lx) * u; if (k === "aim" && x[2] * y[2] < 0 && Math.abs(o[0]) + Math.abs(o[1]) < .35) { if (Math.abs(x[0]) > .6) o[0] += Math.sign(x[0]) * .4; else o[1] += .4; } out[k] = o; }
  return out;
}
/* the ribbon of light behind a blade: it follows the real blade, so it always fits the cut */
export class Ribbon {
  constructor(scene, color) { const N = this.N = 40; this.p = []; this.g = new T.BufferGeometry(); this.g.setAttribute("position", new T.BufferAttribute(new Float32Array(N * 6), 3)); this.g.setAttribute("a", new T.BufferAttribute(new Float32Array(N * 4), 2)); const I = []; for (let i = 1; i < N; i++) { const q = i * 2; I.push(q - 2, q - 1, q, q - 1, q + 1, q); } this.g.setIndex(I);
    this.m = new T.Mesh(this.g, new T.ShaderMaterial({uniforms: {c: {value: new T.Color(color)}}, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: "attribute vec2 a; varying vec2 v; void main(){ v = a; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "varying vec2 v; uniform vec3 c; void main(){ float e = v.x * v.x * (.12 + .88 * pow(v.y, 3.)); gl_FragColor = vec4(mix(c, vec3(1.), pow(v.y, 6.) * v.x * .7) * e * 1.5, 1.); }"})); this.m.frustumCulled = false; this.m.visible = false; scene.add(this.m); }
  tick(dt, on, base, tip) { for (const q of this.p) q.t += dt; while (this.p.length && (this.p[0].t > .16 || this.p.length > 24)) this.p.shift(); if (on) this.p.push({b: base.clone(), e: tip.clone(), t: 0}); else if (this.p.length) this.p.shift(); const P = this.p, n = P.length; this.m.visible = n > 2; if (n < 3) return;
    const pos = this.g.attributes.position, at = this.g.attributes.a, cr = (k, i, u, o) => { const a = P[Math.max(0, i - 1)][k], b = P[i][k], c = P[Math.min(n - 1, i + 1)][k], d = P[Math.min(n - 1, i + 2)][k], u2 = u * u, u3 = u2 * u; for (const q of ["x", "y", "z"]) o[q] = .5 * (2 * b[q] + (c[q] - a[q]) * u + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * u2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * u3); return o; }, o = {x: 0, y: 0, z: 0};
    for (let j = 0; j < this.N; j++) { const s = j / (this.N - 1) * (n - 1), i = Math.min(n - 2, Math.floor(s)), u = s - i, f = Math.max(0, 1 - (P[i].t + (P[i + 1].t - P[i].t) * u) / .16); cr("b", i, u, o); pos.setXYZ(j * 2, o.x, o.y, o.z); cr("e", i, u, o); pos.setXYZ(j * 2 + 1, o.x, o.y, o.z); at.setXY(j * 2, f, 0); at.setXY(j * 2 + 1, f, 1); } pos.needsUpdate = at.needsUpdate = true; }
}
