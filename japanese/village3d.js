/* Kotoba Samurai, the 3D world: builds the castle town, the warriors and the weather, moves the player and plays the duels.
   It knows nothing about missions; village.js (the game) drives it through the object start() returns.
   Axes: the street runs along z, from z = 26 (start) to z = -34 (shrine). +y is up. */
import * as T from "./vendor/three.min.js";
import {stroll} from "./crowd.js";

const rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2;

/* ---------- toon look: one shared set of materials, geometry merged with vertex colours ---------- */
const ramp = steps => { const t = new T.DataTexture(new Uint8Array(steps.flatMap(v => [v, v, v, 255])), steps.length, 1); t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t; };
const RAMP = {anime: ramp([120, 200, 255]), soft: ramp(Array.from({length: 64}, (_, i) => 90 + i * 165 / 63 | 0))};
RAMP.pixel = RAMP.anime;
const mats = [];
const toon = (o = {}) => { if (REAL) return REAL.real.surface({side: T.DoubleSide, ...o}); const m = new T.MeshToonMaterial({vertexColors: true, gradientMap: RAMP.anime, ...o}); mats.push(m); return m; };
const lineMat = new T.MeshBasicMaterial({color: 0x2a1c1a, side: T.BackSide});
const uLine = {value: 0.028};
lineMat.onBeforeCompile = s => { s.uniforms.uT = uLine; s.vertexShader = "attribute vec3 on; uniform float uT;\n" + s.vertexShader.replace("#include <begin_vertex>", "vec3 transformed = position + on * uT;"); };

class Build {   // collects coloured primitives, then merges them into one mesh
  constructor() { this.g = []; }
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.deleteAttribute("uv");
    const P = g.attributes.position, N = g.attributes.normal, n = P.count, map = new Map(), key = i => [P.getX(i), P.getY(i), P.getZ(i)].map(v => Math.round(v * 500)).join();
    for (let i = 0; i < n; i++) { const k = key(i), v = map.get(k) || new T.Vector3(); map.set(k, v.add(new T.Vector3().fromBufferAttribute(N, i))); }
    const on = new Float32Array(n * 3), col = new Float32Array(n * 3), c = new T.Color(color);
    for (let i = 0; i < n; i++) { const v = map.get(key(i)).clone().normalize(); on.set([v.x, v.y, v.z], i * 3); col.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute("on", new T.BufferAttribute(on, 3)); g.setAttribute("color", new T.BufferAttribute(col, 3)); if (REAL) g.setAttribute("lay", new T.BufferAttribute(new Float32Array(n).fill(layOf(color)), 1));
    const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));
    g.applyMatrix4(m); const nm = new T.Matrix3().getNormalMatrix(m), o = g.attributes.on, v = new T.Vector3();
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(o, i).applyMatrix3(nm).normalize(); o.setXYZ(i, v.x, v.y, v.z); }
    this.g.push(g); return this;
  }
  box(w, h, d, c, x, y, z, rx, ry, rz) { return this.add(new T.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz); }
  cyl(r1, r2, h, c, x, y, z, rx, ry, rz, seg = 14) { return this.add(new T.CylinderGeometry(r1, r2, h, seg), c, x, y, z, rx, ry, rz); }
  sph(r, c, x, y, z, sx, sy, sz, seg = 16) { return this.add(new T.SphereGeometry(r, seg, Math.max(6, seg * .7 | 0)), c, x, y, z, 0, 0, 0, sx, sy, sz); }
  cone(r, h, c, x, y, z, rx, ry, rz, seg = 12) { return this.add(new T.ConeGeometry(r, h, seg), c, x, y, z, rx, ry, rz); }
  tor(r, t, c, x, y, z, rx, ry, rz) { return this.add(new T.TorusGeometry(r, t, 8, 22), c, x, y, z, rx, ry, rz); }
  mesh(mat, line = true) {
    const geo = T.mergeGeometries(this.g); const m = new T.Mesh(geo, mat); m.castShadow = m.receiveShadow = true;
    if (REAL) { geo.deleteAttribute("on"); const L = REAL.real.L, l = mat === M.roof ? L.tiles : mat === M.leaf ? L.leaves : mat === M.ground ? L.grass : -1; if (l >= 0) geo.attributes.lay.array.fill(l); } else if (line) { const l = new T.Mesh(geo, lineMat); l.userData.line = true; m.add(l); }
    return m;
  }
}
const M = {};   // named materials, made in start()

function label(text, {w = 2, h = .6, bg = "#8f2a1e", fg = "#fff8e6", vertical = false, font = 800} = {}) {
  const s = 128, c = document.createElement("canvas"); c.width = w * s; c.height = h * s; const x = c.getContext("2d");
  const draw = () => {
    x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); x.fillStyle = fg; x.textAlign = "center"; x.textBaseline = "middle";
    const ch = [...text], size = vertical ? Math.min(c.width * .78, c.height / ch.length * .86) : Math.min(c.height * .74, c.width / ch.length * .86);
    x.font = `${font} ${size}px "Shippori Mincho","Hiragino Mincho ProN","Noto Serif CJK JP",serif`;
    if (vertical) ch.forEach((k, i) => x.fillText(k, c.width / 2, c.height * (i + .5) / ch.length)); else x.fillText(text, c.width / 2, c.height * .53);
  };
  draw(); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  document.fonts?.load(`${font} 40px "Shippori Mincho"`, text).then(() => { draw(); t.needsUpdate = true; }).catch(() => {});
  return new T.Mesh(new T.PlaneGeometry(w, h), REAL ? new T.MeshStandardMaterial({map: t, roughness: .85, side: T.DoubleSide}) : new T.MeshToonMaterial({map: t, gradientMap: RAMP.soft, side: T.DoubleSide}));
}
const put = (m, x, y, z, ry = 0) => { m.position.set(x, y, z); m.rotation.y = ry; return m; };

/* ---------- things you can pick up or touch (origin on the ground) ---------- */
const THING = {
  katana: b => { b.box(.9, .07, .22, 0x3a2418, 0, .04, 0); for (const x of [-.3, .3]) b.box(.06, .3, .12, 0x3a2418, x, .2, 0); b.cyl(.026, .026, .32, 0x2a2438, -.52, .37, 0, 0, 0, 1.57).cyl(.075, .075, .02, GOLD, -.35, .37, 0, 0, 0, 1.57).box(.92, .05, .03, 0x8c1f1a, .12, .37, 0).box(.05, .06, .04, GOLD, .57, .37, 0); },
  water: b => b.cyl(.24, .19, .36, 0xa8703c, 0, .19, 0).cyl(.215, .215, .02, 0x4fb4e6, 0, .345, 0).cyl(.245, .24, .035, 0x4a4f57, 0, .3, 0).cyl(.215, .21, .035, 0x4a4f57, 0, .1, 0).tor(.23, .014, 0x4a4f57, 0, .4, 0),
  meat: b => b.cyl(.035, .035, .74, 0xf4ecd8, 0, .2, 0, 0, 0, 1.57).sph(.06, 0xf4ecd8, -.38, .23, 0).sph(.06, 0xf4ecd8, -.38, .17, 0).sph(.06, 0xf4ecd8, .38, .23, 0).sph(.06, 0xf4ecd8, .38, .17, 0).sph(.2, 0x9a4a22, 0, .2, 0, 1.25, .95, .95).sph(.17, 0xb8602c, 0, .24, .03, 1.1, .8, .8),
  map: b => b.box(.62, .02, .42, 0xe9d3a0, 0, .05, 0).cyl(.04, .04, .5, 0x8a5a2e, -.32, .06, 0, 1.57).cyl(.04, .04, .5, 0x8a5a2e, .32, .06, 0, 1.57).box(.3, .012, .03, 0x3f6fa5, -.05, .065, .06, 0, .5).box(.22, .012, .03, 0x6b4426, .06, .065, -.08, 0, -.4).box(.09, .014, .025, 0xc8291c, .18, .066, .1, 0, .78).box(.09, .014, .025, 0xc8291c, .18, .067, .1, 0, -.78),
  key: b => b.tor(.12, .034, GOLD, 0, .36, 0).cyl(.028, .028, .34, GOLD, 0, .13, 0).box(.12, .045, .045, GOLD, .07, .02, 0).box(.09, .045, .045, GOLD, .06, .11, 0),
  letter: b => b.box(.5, .03, .24, 0xfffaf0, 0, .04, 0).box(.5, .034, .02, 0xb9a98c, 0, .041, -.04).cyl(.05, .05, .03, 0xa8231c, .1, .055, .04),
  medicine: b => b.cyl(.15, .17, .28, 0x4a6b58, 0, .15, 0).cyl(.09, .13, .07, 0x4a6b58, 0, .32, 0).cyl(.08, .08, .07, 0xa8703c, 0, .38, 0).box(.18, .14, .02, 0xf4ecd8, 0, .16, .165).box(.09, .025, .022, 0xa8231c, 0, .16, .17).box(.025, .09, .022, 0xa8231c, 0, .16, .17),
  money: b => { for (let i = 0; i < 5; i++) b.cyl(.17, .17, .035, i % 2 ? 0xf2c13a : GOLD, (i % 2) * .03, .03 + i * .037, 0, 0, i, 0); b.cyl(.17, .17, .035, 0xf2c13a, .27, .1, .05, 0, 0, .9).box(.06, .012, .06, 0x8a6414, .03, .215, 0); },
  brazier: b => { for (const a of [0, 2.09, 4.19]) b.cyl(.03, .035, 1.05, 0x24242b, Math.cos(a) * .22, .5, Math.sin(a) * .22, Math.sin(a) * -.25, 0, Math.cos(a) * .25); b.cyl(.38, .26, .3, 0x33333b, 0, 1.05, 0).tor(.38, .025, 0x24242b, 0, 1.2, 0, 1.57); for (let i = 0; i < 5; i++) b.cyl(.04, .04, .5, 0x5b3a1c, 0, 1.24, 0, 1.35, i * 1.26, 0); },
  boat: b => { b.box(.95, .1, 3, 0x7a4a2a, 0, .1, 0); for (const s of [-1, 1]) b.box(.09, .42, 3.1, 0x8a5a2e, s * .5, .3, 0, 0, 0, -s * .2); b.box(1, .42, .1, 0x8a5a2e, 0, .3, -1.5).box(.75, .1, .9, 0x8a5a2e, 0, .42, 1.75, -.45).box(.9, .06, .3, 0xb07a45, 0, .4, -.6).box(.9, .06, .3, 0xb07a45, 0, .4, .5).cyl(.03, .03, 2.6, 0x5b3a1c, .25, .5, 0, 1.5, .1); },
  box: b => { b.box(.9, .45, .6, 0x6b3a1e, 0, .24, 0).box(.92, .06, .62, GOLD, 0, .05, 0).box(.92, .06, .62, GOLD, 0, .44, 0).box(.14, .16, .04, GOLD, 0, .38, .31); for (const x of [-.36, .36]) b.box(.07, .46, .62, GOLD, x, .24, 0); },
  stone: b => b.add(new T.IcosahedronGeometry(.75, 1), 0x8d9299, 0, .45, 0, .3, .4, 0, 1.15, .8, 1).add(new T.IcosahedronGeometry(.3, 1), 0x9aa0a6, .85, .15, .3).tor(.66, .06, 0xe9dcb8, 0, .55, 0, 1.45, 0, 0)
};
const thing = k => { const b = new Build(); THING[k](b); return b.mesh(M.std); };

/* ---------- people: warriors built from limbs so they can walk, ride, swing and fall ----------
   Head parts are placed around the head's centre (radius .2); bodies are about 1.85 tall. */
const COLORS = {own: null, red: 0xa8231c, blue: 0x274b9c, green: 0x2a6b45, purple: 0x55358c, black: 0x2b2b33, gold: 0xb8862b};
const STEEL = 0xaeb7c2, DARK = 0x24242b, GOLD = 0xd9a62e, WOOD = 0x6b4426;
function face(b, skin, {brow = 0x231a18, beard, mustache, goatee, eye = 0x1a1414} = {}) {
  b.sph(.2, skin, 0, 0, 0, .94, 1.12, 1).box(.2, .1, .16, skin, 0, -.15, .06).box(.045, .08, .06, skin, 0, -.02, .2);
  for (const s of [-1, 1]) b.box(.06, .028, .02, 0xffffff, s * .078, .025, .183, 0, s * .28).box(.028, .032, .022, eye, s * .072, .025, .19, 0, s * .28).box(.085, .022, .03, brow, s * .08, .068, .186, 0, s * .28, s * .24).sph(.04, skin, s * .19, -.01, 0, .5, 1, .8, 8);
  if (beard) b.sph(.17, beard, 0, -.17, .06, 1.02, .95, .95, 10).box(.16, .035, .05, beard, 0, -.075, .19).cone(.12, .22, beard, 0, -.32, .1, Math.PI, 0, 0, 7);
  if (mustache) for (const s of [-1, 1]) b.box(.09, .025, .03, mustache, s * .045, -.075, .2, 0, 0, -s * .35);
  if (goatee) b.cone(.045, .12, goatee, 0, -.23, .15, Math.PI, 0, 0, 6);
  return b;
}
/* weapons: grip at the origin, blade along +y */
const blade = (b, len, w, c = 0xe4eaf0) => b.box(w, len, .02, c, 0, .12 + len / 2, 0).cone(w * .6, w * 1.8, c, 0, .12 + len + w * .7, 0, 0, .78, 0, 4);
const ARM = {
  katana: b => { b.cyl(.024, .024, .3, 0x2a2438, 0, 0, 0).cyl(.07, .07, .02, GOLD, 0, .16, 0); for (let i = 0; i < 4; i++) b.box(.045, .24, .018, 0xe4eaf0, 0, .28 + i * .22, i * i * -.012, -.05 * i); },
  ninjato: b => blade(b.cyl(.022, .022, .24, DARK, 0, 0, 0).box(.1, .02, .1, DARK, 0, .12, 0), .62, .04),
  axe: b => b.cyl(.025, .03, 1, WOOD, 0, .25, 0).box(.2, .26, .035, STEEL, .12, .62, 0).box(.06, .4, .03, 0xe4eaf0, .23, .62, 0).cyl(.035, .035, .05, GOLD, 0, .78, 0),
  rapier: b => blade(b.cyl(.02, .02, .18, DARK, 0, 0, 0).sph(.085, GOLD, 0, .1, 0, 1, .5, 1, 10).box(.24, .02, .02, GOLD, 0, .13, 0), .95, .022),
  spanish: b => blade(b.cyl(.024, .024, .2, 0x7a2418, 0, 0, 0).tor(.09, .014, STEEL, 0, .06, .04, 0, 1.57).box(.26, .03, .03, STEEL, 0, .12, 0), .86, .045),
  long: b => blade(b.cyl(.024, .024, .28, 0x4a2c18, 0, -.02, 0).box(.34, .04, .04, STEEL, 0, .13, 0).sph(.04, STEEL, 0, -.18, 0), .95, .062),
  spear: b => b.cyl(.02, .024, 1.25, 0x5b3a1c, 0, .1, 0).cone(.06, .42, 0xd4dbe2, 0, .92, 0, 0, 0, 0, 4).cyl(.03, .03, .1, 0xc9b48a, 0, .7, 0),
  takouba: b => blade(b.cyl(.024, .024, .2, 0x7a3a1c, 0, 0, 0).box(.2, .035, .035, GOLD, 0, .12, 0).sph(.04, GOLD, 0, -.12, 0), .84, .075),
  club: b => { b.cyl(.035, .04, .4, 0x3a2418, 0, 0, 0).cyl(.13, .06, .95, 0x33333b, 0, .62, 0, 0, 0, 0, 8); for (let i = 0; i < 16; i++) { const a = i * 1.57 + (i >> 2) * .78, y = .4 + (i >> 2) * .2; b.cone(.028, .07, 0xc9ced6, Math.cos(a) * (.085 + y * .045), y, Math.sin(a) * (.085 + y * .045), 0, -a, -1.57, 5); } }
};
/* shields: held in front of the left forearm, facing +z */
const SHIELD = {
  round: (b, c) => { b.cyl(.36, .36, .05, c, 0, 0, 0, 1.57, 0, 0, 20).tor(.36, .025, STEEL, 0, 0, 0).sph(.09, STEEL, 0, 0, .03, 1, 1, .7); for (let i = 0; i < 4; i++) b.box(.3, .09, .012, 0xe8dcc0, Math.cos(i * 1.571 + .785) * .2, Math.sin(i * 1.571 + .785) * .2, .03, 0, 0, i * 1.571 + .785); },
  buckler: b => b.cyl(.24, .24, .04, STEEL, 0, 0, 0, 1.57, 0, 0, 18).sph(.08, GOLD, 0, 0, .03, 1, 1, .7).tor(.24, .02, 0x7d8691, 0, 0, 0),
  heater: (b, c) => b.box(.46, .34, .045, 0xf2f2ee, 0, .12, 0).add(new T.CylinderGeometry(.27, .27, .045, 3), 0xf2f2ee, 0, -.12, 0, 1.57, 0, 0, 1, 1, 1.25).box(.1, .62, .05, c, 0, -.02, .006).box(.46, .1, .05, c, 0, .12, .006),
  hide: b => { b.sph(.3, 0xf0e6d2, 0, 0, 0, 1, 2, .14, 18).cyl(.014, .014, 1.5, 0x5b3a1c, 0, 0, -.05); for (const [x, y, r] of [[.1, .3, .13], [-.12, .05, .12], [.08, -.28, .14], [-.1, -.4, .08], [-.08, .42, .07]]) b.sph(r, 0x6b3a1e, x, y, .025, 1, 1.1, .16, 10); for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) b.box(.05, .035, .012, 0x2a1c14, s * .035, i * .14, .045); },
  leather: b => b.cyl(.33, .33, .05, 0x8a5428, 0, 0, 0, 1.57, 0, 0, 18).tor(.33, .022, GOLD, 0, 0, 0).tor(.2, .012, GOLD, 0, 0, .025).sph(.07, GOLD, 0, 0, .03, 1, 1, .7)
};
const S1 = 0xf0c8a0, S2 = 0xe2b48c, S3 = 0x6e4428, S4 = 0x5a3620;   // skin tones
const plates = (b, c, trim) => { b.box(.5, .4, .32, c, 0, .28, 0).box(.52, .03, .34, trim, 0, .14, 0).box(.52, .03, .34, trim, 0, .28, 0).box(.52, .03, .34, trim, 0, .42, 0); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.box(.16, .11, .32, i % 2 ? trim : c, s * (.31 + i * .025), .43 - i * .1, 0, 0, 0, s * .2); for (let i = 0; i < 5; i++) b.box(.15, .3, .04, i % 2 ? trim : c, (i - 2) * .135, -.12, .19 - Math.abs(i - 2) * .03, -.14, (i - 2) * .22).box(.15, .3, .04, i % 2 ? trim : c, (i - 2) * .135, -.12, -.19 + Math.abs(i - 2) * .03, .14, -(i - 2) * .22); };
const KIND = {
  samurai: {name: "Samurai", from: "Japan", main: 0xa8231c, skin: S1, sleeve: c => c, legs: 0x2b2b38, boot: 0x3a2a20, weapon: "katana",
    torso: (b, c) => { plates(b, c, 0x24242b); b.box(.5, .07, .36, GOLD, 0, .06, 0); },
    head: (b, c) => { face(b, S1); b.sph(.235, DARK, 0, .07, -.01, 1, .95, 1.05).cyl(.25, .29, .05, c, 0, .085, 0); for (let i = 0; i < 3; i++) b.cyl(.27 + i * .03, .3 + i * .035, .06, i % 2 ? DARK : c, 0, .03 - i * .065, -.05 - i * .012, .12); b.box(.24, .06, .02, GOLD, 0, .16, .235); for (const s of [-1, 1]) b.box(.04, .3, .02, GOLD, s * .13, .31, .23, 0, 0, -s * .5).box(.03, .14, .02, GOLD, s * .235, .47, .23, 0, 0, -s * .12); b.sph(.05, GOLD, 0, .2, .24, 1, 1, .5); }},
  master: {name: "The master", from: "Japan", main: 0x2c3a5c, skin: S1, sleeve: () => 0x2c3a5c, legs: 0x4a4a55, boot: 0x3a2a20, weapon: "katana",
    torso: b => { b.cyl(.23, .27, .52, 0xd8d2c4, 0, .26, 0).box(.2, .54, .35, 0x2c3a5c, -.19, .25, 0).box(.2, .54, .35, 0x2c3a5c, .19, .25, 0).cyl(.29, .29, .09, DARK, 0, .03, 0).cyl(.29, .42, .72, 0x4a4a55, 0, -.36, 0, 0, 0, 0, 8); for (let i = -2; i <= 2; i++) b.box(.02, .68, .03, 0x33333d, i * .11, -.37, .34, -.17); for (const s of [-1, 1]) b.box(.3, .1, .34, 0x2c3a5c, s * .3, .47, 0, 0, 0, -s * .25).cyl(.03, .03, .01, 0xffffff, s * .19, .4, .18, 1.57); },
    head: b => { face(b, S1, {brow: 0xd9d9d9, beard: 0xe4e2dc}); b.sph(.21, 0xcfcdc8, 0, .05, -.05, 1.02, 1, .95).sph(.07, 0xcfcdc8, 0, .28, -.05).cyl(.03, .03, .05, 0xa8231c, 0, .235, -.05).box(.012, .13, .01, 0xb06a5a, .1, .03, .185, 0, .3, .3); }},
  ninja: {name: "Ninja", mask: true, from: "Japan", main: 0x2b2b38, skin: S1, sleeve: c => c, legs: 0x22222c, boot: 0x1a1a22, weapon: "ninjato",
    torso: (b, c) => { b.cyl(.21, .23, .54, c, 0, .26, 0).box(.4, .06, .02, 0x44444f, 0, .3, .2, 0, 0, .75).box(.4, .06, .02, 0x44444f, 0, .3, .2, 0, 0, -.75).cyl(.25, .25, .09, 0xa8231c, 0, .03, 0); for (const s of [-1, 1]) b.sph(.12, c, s * .24, .44, 0); b.cyl(.025, .025, .85, 0x111118, .02, .3, -.24, 0, 0, .7); },
    head: (b, c) => { face(b, S1); b.sph(.225, c, 0, .06, -.035, 1, 1.06, 1).box(.36, .15, .24, c, 0, -.12, .085).box(.34, .075, .05, STEEL, 0, .115, .185).box(.07, .34, .03, 0xa8231c, .1, -.12, -.24, .5, 0, .2).box(.07, .3, .03, 0xa8231c, -.02, -.1, -.24, .6, 0, -.15); }},
  viking: {name: "Viking", from: "Scandinavia", main: 0x2f5d4a, skin: S2, sleeve: c => c, legs: 0x5a4634, boot: 0x3a2418, weapon: "axe", shield: "round", big: 1.1,
    torso: (b, c) => { b.cyl(.27, .29, .56, 0x8d96a0, 0, .27, 0).cyl(.3, .36, .3, c, 0, -.1, 0).cyl(.305, .305, .08, 0x4a2c18, 0, .05, 0).box(.1, .1, .04, GOLD, 0, .05, .3); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; b.sph(.12, i % 2 ? 0x6b5138 : 0x7d6248, Math.cos(a) * .27, .5, Math.sin(a) * .2, 1, .75, 1, 8); } },
    head: b => { face(b, S2, {brow: 0xa8481c, beard: 0xb5501f}); b.sph(.225, STEEL, 0, .09, 0, 1, 1, 1.02).cone(.09, .14, STEEL, 0, .33, 0).cyl(.232, .235, .055, GOLD, 0, .1, 0).box(.045, .17, .03, GOLD, 0, .02, .225).box(.03, .42, .24, GOLD, 0, .16, 0); for (const s of [-1, 1]) b.cyl(.035, .025, .3, 0xb5501f, s * .15, -.27, .1, 0, 0, s * .15); }},
  musketeer: {name: "Musketeer", from: "France", main: 0x2549a0, skin: S1, sleeve: () => 0xe9e4d8, legs: 0x3a2f2a, boot: 0x4a2c18, weapon: "rapier",
    torso: (b, c) => { b.cyl(.22, .3, .74, c, 0, .16, 0).box(.09, .4, .02, 0xffffff, 0, .2, .275, -.1).box(.27, .09, .02, 0xffffff, 0, .27, .27, -.1).cyl(.12, .2, .06, 0xffffff, 0, .52, 0).box(.06, .75, .02, 0x6b4426, 0, .22, .285, -.1, 0, .65).cyl(.27, .27, .05, 0x4a2c18, 0, .06, 0); for (const s of [-1, 1]) b.box(.2, .05, .36, c, s * .28, .5, 0, 0, 0, -s * .3); b.box(.56, .85, .04, 0x7a1f1a, 0, .05, -.27, .12); },
    head: b => { face(b, S1, {brow: 0x3a2418, mustache: 0x3a2418, goatee: 0x3a2418}); b.sph(.225, 0x3a2418, 0, .02, -.06, 1.05, 1.1, .9).cyl(.42, .42, .03, 0x2a2a33, 0, .15, 0, .06, 0, .1, 20).cyl(.19, .22, .18, 0x2a2a33, 0, .24, -.01).cyl(.225, .225, .04, GOLD, 0, .18, -.01); for (let i = 0; i < 5; i++) b.sph(.075 - i * .006, 0xffffff, .2 + i * .02, .28 - i * .012, -.02 - i * .085, 1, .6, 1.2, 8); }},
  spaniard: {name: "Swordsman", from: "Spain", main: 0xb5281e, skin: S2, sleeve: c => c, legs: 0xc9962c, boot: 0x3a2418, weapon: "spanish", shield: "buckler",
    torso: (b, c) => { b.cyl(.25, .22, .46, STEEL, 0, .3, 0).cone(.2, .12, STEEL, 0, .24, .16, 1.2, 0, 0, 10).cyl(.26, .33, .2, c, 0, -.02, 0).cyl(.17, .21, .06, 0xffffff, 0, .54, 0, 0, 0, 0, 18).cyl(.25, .25, .05, 0x4a2c18, 0, .08, 0); for (const s of [-1, 1]) b.sph(.14, c, s * .27, .42, 0).box(.03, .24, .29, GOLD, s * .27, .42, 0).sph(.15, c, s * .13, -.14, 0, 1, 1, 1.1).box(.03, .28, .33, GOLD, s * .13, -.14, 0); },
    head: b => { face(b, S2, {brow: 0x1c1414, mustache: 0x1c1414, goatee: 0x1c1414}); b.sph(.225, STEEL, 0, .09, -.01, 1, 1.05, 1).cyl(.28, .3, .025, STEEL, 0, .1, 0).cone(.1, .2, STEEL, 0, .13, .3, 1.15, 0, 0, 4).cone(.1, .2, STEEL, 0, .13, -.3, -1.15, 0, 0, 4).box(.025, .16, .46, 0xc9d1da, 0, .32, 0).box(.028, .05, .3, GOLD, 0, .4, 0); }},
  knight: {name: "Knight", mask: true, from: "England", main: 0xc0211b, skin: S1, sleeve: () => 0x8d96a0, legs: 0x8d96a0, boot: 0x77808a, weapon: "long", shield: "heater", big: 1.04,
    torso: (b, c) => { b.cyl(.25, .27, .54, 0xf2f2ee, 0, .26, 0).cyl(.27, .37, .46, 0xf2f2ee, 0, -.2, 0).box(.1, .92, .02, c, 0, .06, .29, -.1).box(.42, .1, .02, c, 0, .3, .245).cyl(.285, .285, .06, 0x4a2c18, 0, .03, 0); for (const s of [-1, 1]) b.sph(.16, STEEL, s * .29, .45, 0, 1, .85, 1).sph(.1, 0xc9d1da, s * .33, .36, 0); },
    head: (b, c) => { b.cyl(.215, .22, .36, STEEL, 0, .0, 0).sph(.215, STEEL, 0, .17, 0, 1, .55, 1).box(.3, .035, .03, 0x101014, 0, .045, .205).box(.03, .3, .05, GOLD, 0, -.02, .21).box(.34, .035, .05, GOLD, 0, .085, .195).cyl(.24, .27, .08, 0x8d96a0, 0, -.2, 0); for (let i = 0; i < 6; i++) b.cyl(.012, .012, .02, 0x101014, (i % 3 - 1) * .045 + .08, -.07 - (i / 3 | 0) * .05, .21, 1.57); for (let i = 0; i < 5; i++) b.sph(.07, c, 0, .32 - i * .025, -.03 - i * .075, .7, 1, 1.1, 8); }},
  zulu: {name: "Zulu warrior", from: "South Africa", main: 0xb87a34, skin: S3, sleeve: () => S3, legs: S3, boot: S3, bare: true, weapon: "spear", shield: "hide", big: 1.04,
    torso: (b, c) => { b.cyl(.27, .2, .5, S3, 0, .28, 0).sph(.13, S3, -.11, .4, .1, 1.1, .8, .8).sph(.13, S3, .11, .4, .1, 1.1, .8, .8); for (let i = 0; i < 4; i++) b.sph(.05, 0x643c22, (i % 2 ? 1 : -1) * .06, .2 - (i >> 1) * .1, .17, 1, .8, .6, 8); for (const s of [-1, 1]) b.sph(.13, S3, s * .27, .44, 0); b.cyl(.235, .25, .08, 0x3a2418, 0, .01, 0); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; b.box(.09, .34, .035, i % 3 ? c : 0xf0e6d2, Math.cos(a) * .245, -.16, Math.sin(a) * .235, 0, -a + 1.57, 0); if (i % 2) b.sph(.022, 0x3a2418, Math.cos(a) * .27, -.12, Math.sin(a) * .26, 1, 1, 1, 6); } for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; b.sph(.028, i % 3 ? 0xffffff : 0xc8291c, Math.cos(a) * .15, .52 + Math.sin(a) * -.05, Math.sin(a) * .14, 1, 1, 1, 6); } },
    limbs: b => b.cyl(.105, .125, .14, 0xf4efe2, 0, -.3, 0, 0, 0, 0, 10), shin: b => b.cyl(.1, .15, .22, 0xf4efe2, 0, -.55, 0, 0, 0, 0, 10),
    head: b => { face(b, S3, {brow: 0x140d0a}); b.sph(.21, 0x17100d, 0, .05, -.03, .98, 1.02, .98).tor(.17, .028, 0x2a1c14, 0, .19, -.02, 1.57).tor(.205, .03, 0xc99a4a, 0, .1, 0, 1.62); for (let i = 0; i < 4; i++) b.sph(.02, 0x3a2418, (i - 1.5) * .09, .105, .215, 1, 1, 1, 6); b.cone(.03, .34, 0xf4efe2, .06, .34, -.1, -.25, 0, -.15, 5).cone(.03, .3, 0x2857a8, -.02, .33, -.12, -.25, 0, .12, 5); }},
  mali: {name: "Warrior", from: "the Mali Empire", main: 0x2b3f8c, skin: S4, sleeve: c => c, legs: 0xe9e2d0, boot: 0x7a4a26, weapon: "takouba", shield: "leather", big: 1.02,
    torso: (b, c) => { b.cyl(.23, .36, .92, c, 0, .08, 0).box(.16, .3, .02, GOLD, 0, .34, .235, -.13).tor(.05, .012, 0xfff1c0, 0, .3, .26, -.13).cyl(.29, .3, .08, 0xe9e2d0, 0, .05, 0).box(.1, .4, .03, 0xe9e2d0, .12, -.14, .3, -.13); for (const s of [-1, 1]) b.box(.26, .1, .34, c, s * .28, .47, 0, 0, 0, -s * .3).box(.03, .85, .03, GOLD, s * .13, .08, .285, -.15); b.tor(.14, .025, GOLD, 0, .52, .02, 1.35).sph(.045, GOLD, 0, .42, .2); },
    head: b => { face(b, S4, {brow: 0x120b08, goatee: 0x120b08}); for (let i = 0; i < 4; i++) b.tor(.17 - i * .012, .055, i % 2 ? 0xf6f0e0 : 0xe6dcc4, 0, .12 + i * .055, -.01, 1.57 + (i % 2 ? .12 : -.1), i * .4); b.sph(.16, 0xf6f0e0, 0, .26, -.01, 1, .6, 1).box(.12, .4, .05, 0xf6f0e0, .1, -.12, -.2, .1, 0, .1).sph(.035, GOLD, 0, .15, .21); }},
  oni: {name: "The oni", from: "the mountain", main: 0xb5271f, skin: 0xb5271f, sleeve: c => c, legs: 0xb5271f, boot: 0xb5271f, bare: true, weapon: "club", big: 1.55,
    torso: (b, c) => { b.cyl(.34, .24, .54, c, 0, .28, 0).sph(.16, c, -.14, .42, .12, 1.1, .8, .8).sph(.16, c, .14, .42, .12, 1.1, .8, .8); for (const s of [-1, 1]) b.sph(.17, c, s * .32, .47, 0); for (let i = 0; i < 6; i++) b.sph(.06, 0x9c1f18, (i % 2 ? 1 : -1) * .07, .24 - (i >> 1) * .1, .19, 1, .8, .6, 8); b.cyl(.27, .34, .34, 0xe0a52c, 0, -.1, 0); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; b.box(.05, .2, .03, 0x17120e, Math.cos(a) * .31, -.1 + (i % 2) * .05, Math.sin(a) * .31, 0, -a + 1.57, .3); } for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; b.sph(.06, 0x3a2418, Math.cos(a) * .22, .55, Math.sin(a) * .19, 1, 1, 1, 8); } },
    head: (b, c) => { face(b, c, {brow: 0x17120e, eye: 0xf2c13a}); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; b.cone(.075, .22, 0x17120e, Math.cos(a) * .15, .15 + (i % 3) * .03, Math.sin(a) * .15 - .03, Math.sin(a) * .8, 0, -Math.cos(a) * .8, 5); } for (const s of [-1, 1]) b.cone(.055, .3, 0xf4e8c8, s * .1, .32, .1, .15, 0, -s * .25, 7).cone(.022, .09, 0xffffff, s * .055, -.09, .21, 0, 0, 0, 5); b.box(.15, .03, .03, 0x3a0c0a, 0, -.12, .2); }}
};
/* shop owners, and the enemies who stop you with riddles */
const keeper = (main, apron, skin, o, extra) => ({main, skin, sleeve: () => main, legs: 0x3a3430, boot: 0x3a2a20, torso: b => { b.cyl(.25, .29, .56, main, 0, .26, 0).box(.42, .62, .04, apron, 0, .02, .28).box(.3, .3, .04, apron, 0, .36, .245, -.06).cyl(.3, .3, .06, apron, 0, .06, 0).cyl(.28, .32, .3, main, 0, -.12, 0); for (const s of [-1, 1]) b.sph(.13, main, s * .27, .44, 0); }, head: b => { face(b, skin, o); extra(b); }});
Object.assign(KIND, {
  smith: keeper(0x3f4652, 0x5b3a24, S2, {brow: 0x1c1414, beard: 0x1f1815}, b => b.sph(.215, 0x1f1815, 0, .05, -.05, 1, 1, .95).cyl(.226, .23, .07, 0xf2efe8, 0, .12, 0, .05).box(.1, .22, .03, 0xf2efe8, .05, .02, -.24, .3, 0, .2)),
  doctor: keeper(0x2a5a44, 0xe4dfd2, S1, {brow: 0x6a6a6a, goatee: 0x7a7a7a, mustache: 0x7a7a7a}, b => { b.sph(.215, 0x6a6a6a, 0, .05, -.05, 1, 1, .95).cyl(.2, .215, .12, 0x24242b, 0, .22, -.02); for (const s of [-1, 1]) b.tor(.055, .01, 0x24242b, s * .078, .02, .205); }),
  armourer: keeper(0x6a221c, 0x33333b, S4, {brow: 0x120b08, beard: 0x17100d}, b => b.sph(.208, 0x17100d, 0, .05, -.03, 1, 1, .98).cyl(.224, .228, .06, 0xa8231c, 0, .12, 0, .05)),
  butcher: keeper(0xd8d2c4, 0x8a2a20, S1, {brow: 0x3a2418, mustache: 0x3a2418}, b => b.sph(.2, S1, 0, .06, -.02, 1, 1.02, 1).cyl(.224, .228, .08, 0x1f2a4d, 0, .11, 0, .05).box(.12, .1, .06, 0x1f2a4d, .16, .16, -.17)),
  shadow: {...KIND.ninja, main: 0x3f2a63}, ronin: {...KIND.samurai, main: 0x3a3f4a}, blueoni: {...KIND.oni, main: 0x24508f, skin: 0x24508f, legs: 0x24508f, boot: 0x24508f, big: 1.35}
});
/* ---------- the Realistic look. Its people, pictures and materials (cast.js, real.js, post.js, world.js, world/) are only fetched when it is chosen ---------- */
let pack = null, packing = null, packTell = null, REAL = null;   // REAL: the pack while a Realistic world is on screen, else null
const CREW = "samurai master man lady manb ninja viking musket spain knight zulu mali oni".split(" ");   // the bodies this town uses
export const realReady = () => !!pack;
export function loadReal(tell) {
  packTell = tell; if (pack) return Promise.resolve(); let a = 0, b = 0; const say = () => packTell?.(a * .35 + b * .55);
  return packing ||= (async () => {
    const [real, cast, people, post, world, beasts, epic, fight] = await Promise.all([import("./real.js"), import("./cast.js"), import("./people.js"), import("./post.js"), import("./world.js"), import("./beasts.js"), import("./epic.js"), import("./fight.js")]);
    await Promise.all([real.load(false, v => { a = v; say(); }), cast.loadCast(CREW, v => { b = v; say(); }), beasts.loadBeasts()]); packTell?.(1); pack = {real, cast, people, post, world, beasts, epic, fight};
  })().finally(() => { packing = null; });
}
/* the neon street: its houses, its three fighters and the people in suits (about 3 MB) are only fetched when somebody walks through the gate */
let night = null, nighting = null; export const STREET = 700;   // so far from the town that neither can ever be seen from the other
export const nightReady = () => !!night;
export function loadNight(tell) { if (night) return Promise.resolve(); return nighting ||= (async () => { const [n] = await Promise.all([import("./neon.js"), pack.cast.loadCast(["neon", "pink", "wine", "citym", "cityj", "cityf"], tell)]); night = n; })().finally(() => { nighting = null; }); }
/* the temple path: the same way, about 0.3 MB; its people are made from the bodies the town already has */
let hill = null, hilling = null; export const HILL = 1400;
export const placeReady = n => n === 2 ? !!hill : !!night;
export const loadPlace = (n, tell) => n === 1 ? loadNight(tell) : hill ? Promise.resolve() : hilling ||= (async () => { const h = await import("./temple.js"); tell?.(1); hill = h; })().finally(() => { hilling = null; });
/* which photo surface suits a colour of the simple models */
const layOf = c => { const h = {}; new T.Color(c).getHSL(h, T.SRGBColorSpace); const L = REAL.real.L; return c === 0xd9cdb6 || c === 0xc6b99f ? L.dirt : h.s < .14 ? h.l > .72 ? L.plaster : h.l > .3 ? L.slab : L.plain : h.h > .02 && h.h < .13 && h.s < .62 ? h.l > .72 ? L.plaster : L.planks : L.plain; };
const LIT = {temple: {sun: 0xffecd2, i: 6.4, env: [0xc8ccca, 0x8f8470], e: .85, x: .9}, street: {sun: 0xa8b0ff, i: 1.5, env: [0x6a5a9a, 0x4a3a48], e: 2.3, x: 1}, day: {sun: 0xffeed8, i: 5.2, env: [0xa9bccb, 0x8a745c], e: .5, x: .9}, sunset: {sun: 0xff9a50, i: 5, env: [0xb98a86, 0x5a4038], e: .5, x: .95}, night: {sun: 0x86a0ff, i: 1.7, env: [0x34406e, 0x1c1a2c], e: .8, x: 1.35}};
/* the soft dark patch where a foot meets the ground: one for each foot and a wide one for the body */
let footShade = null; const footMat = () => { if (footShade) return footShade; const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(0,0,0,1)"); g.addColorStop(.45, "rgba(0,0,0,.62)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return footShade = new T.MeshBasicMaterial({map: new T.CanvasTexture(c), color: 0x000000, transparent: true, opacity: .5, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3}); };
/* a person from cast.js, answering to the same calls as warrior() below */
function realWarrior(kind, colorName) {
  const {actor, step, guard, carry, carries, hold, grip, TILT, gait, stanceOf, C} = REAL.cast, a = actor(kind, M.std, REAL.people.COLORS[colorName]), {K, wp, sh} = a, big = a.big, g = new T.Group(), k = KIND[kind] || {}, B = C.bones[a.k.b], G0 = gait(kind), PC = REAL.cast.pace(a); g.add(a.g); g.scale.setScalar(big);
  const belt = a.k.sword != null ? K.hips.children.filter(o => o.isMesh) : [], shield = !!a.k.shield, holds = !!a.k.weapon, mesh = []; a.g.traverse(o => { if (o.isMesh && o.castShadow) mesh.push(o); });
  const trail = new T.Mesh(new T.RingGeometry(.75, 1.3, 24, 1, .5, 2.2), new T.MeshBasicMaterial({color: 0x000000, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending})); trail.position.set(0, 1.25, .25); trail.rotation.set(1.05, .3, 0); trail.visible = false; g.add(trail);
  const under = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), footMat(), 3); under.frustumCulled = false; under.renderOrder = 1; g.add(under); const um = new T.Matrix4(), up3 = new T.Vector3(), us = new T.Vector3(), uq = new T.Quaternion();
  const ground = () => { under.visible = !A.ride; if (A.ride) return; g.updateWorldMatrix(true, true); ['L', 'R'].forEach((s, i) => { K['foot' + s].getWorldPosition(up3); g.worldToLocal(up3); const h = Math.max(0, up3.y - B[12][1]), f = Math.max(.25, 1 - h * 3.2); under.setMatrixAt(i, um.compose(up3.set(up3.x, .024, up3.z + .05), uq, us.set(.3 * f, 1, .46 * f))); }); K.hips.getWorldPosition(up3); g.worldToLocal(up3); under.setMatrixAt(2, um.compose(up3.set(up3.x, .022, up3.z), uq, us.set(1.05, 1, .95))); under.instanceMatrix.needsUpdate = true; };
  const A = {g, K, pace: PC, body: a.body, head: a.head, L: a.L, wp, sh, k, kind, big, inner: a.g, talking: false, speed: 0, t: rand(0, 9), ride: false, wave: 0, act: null, at: 0, guard: 0, off: 0, rb: 0, armed: true, ph: 0, amp: 0, dark: true}, S = {}, F = {}, qe = new T.Quaternion(), ee = new T.Euler(), hp = new T.Vector3(), hq = new T.Vector3(); for (const n in K) F[n] = new T.Quaternion(); let lean = 0, twist = 0, G = 0;
  const own = stanceOf(kind), F2 = REAL.fight; let from = null; const tipA = new T.Vector3(), tipB = new T.Vector3(); let edge = null; A.now = null; A.hold = null; A.hop = A.side = A.spin = 0;
  /* a fight move from fight.js; a move that starts in the middle of another one takes over from where the body is */
  A.play = (name, hold = null) => { from = A.move && A.now ? {...A.now, t: 0} : null; A.move = name; A.act = null; A.at = 0; A.dur = F2.MOVES[name].d; A.hold = hold; A.air = hold == null ? 1 : 0; };
  A.do = (what, dur = .5) => { A.move = null; A.now = null; A.hop = A.side = A.spin = 0; A.act = what; A.at = 0; A.dur = dur; };
  A.blade = () => { if (!edge) { const bx = new T.Box3(), t = new T.Box3(), i = new T.Matrix4(); wp.updateWorldMatrix(true, true); i.copy(wp.matrixWorld).invert(); wp.traverse(o => { if (o.isMesh) { o.geometry.computeBoundingBox(); bx.union(t.copy(o.geometry.boundingBox).applyMatrix4(new T.Matrix4().multiplyMatrices(i, o.matrixWorld))); } }); const s = bx.getSize(new T.Vector3()), x = s.x > s.y && s.x > s.z ? "x" : s.y > s.z ? "y" : "z", c = bx.getCenter(new T.Vector3()), far = Math.abs(bx.max[x]) > Math.abs(bx.min[x]) ? bx.max[x] : bx.min[x]; edge = [c.clone(), c.clone()]; edge[0][x] = far * .5; edge[1][x] = far; } wp.updateWorldMatrix(true, false); return [tipA.copy(edge[0]).applyMatrix4(wp.matrixWorld), tipB.copy(edge[1]).applyMatrix4(wp.matrixWorld)]; };
  A.shade = on => { if (on !== A.dark) { A.dark = on; for (const m of mesh) m.castShadow = on; } };
  A.tick = dt => {
    const moving = A.speed > .1, gd = A.guard, sc = g.scale.x, to = {}, pose = (n, x, y = 0, z = 0, w = 1) => { to[n] = [x, y, z, w]; }; let lx = 0, tw = 0, wx = 1.4, off = 0, op = 0, fast = 12; A.t += dt * 1.6;
    /* steps as long as the pace asks for, taken exactly as fast as the ground goes by, so no foot slides. Above a brisk walk people start to run */
    if (PC) { const v = A.speed / sc, goal = moving && v > (A.jog ? PC.walk * 1.35 : PC.walk * 1.6) ? 1 : 0; A.jog = goal; a.run = (a.run || 0) + (goal - (a.run || 0)) * (1 - Math.exp(-dt * 7)); if (Math.abs(goal - a.run) < .01) a.run = goal; const nat = PC.walk * (1 - a.run) + PC.run * a.run; A.amp += ((moving ? clamp(Math.sqrt(v / nat), .5, 1.2) : 0) - A.amp) * (1 - Math.exp(-dt * 9)); if (moving) A.ph += dt * TAU * v / PC.stride(a.run, Math.max(.3, A.amp)); } else {
    A.amp += ((moving ? clamp(A.speed / (sc * G0.L * 1.9), .5, 1.9) : 0) - A.amp) * (1 - Math.exp(-dt * 10)); if (moving) A.ph += dt * TAU * A.speed / (G0.L * Math.max(.3, A.amp) * sc); }
    G += ((gd > .5 && !A.ride && !A.carry ? 1 : 0) - G) * (1 - Math.exp(-dt * 9)); if (G < .004) G = 0; else if (G > .996) G = 1;
    if (A.ride) { pose("thighL", -1.05, 0, .42); pose("thighR", -1.05, 0, -.42); pose("shinL", 1.05); pose("shinR", 1.05); pose("footL", 0); pose("footR", 0); if (!A.act && !A.carry) { pose("armL", -.55, 0, -.1); pose("armR", -.55, 0, .1); pose("foreL", -.05); pose("foreR", -.05); } }
    if (A.wave > 0) { A.wave -= dt; pose("armR", -2.5, 0, -.35); pose("foreR", .15, 0, -.2 + Math.sin(A.t * 7) * .35); }
    if (A.act) { A.at += dt; fast = 26; const p = Math.min(1, A.at / A.dur), s = Math.sin(p * Math.PI);
      if (A.act === "slash") { const up = p < .35; pose("armR", up ? -2.75 : -.85 - .1 * p, 0, up ? -.15 : .3); pose("foreR", up ? -.75 : .4); if (!shield) { pose("armL", up ? -2.3 : -.8, 0, up ? .1 : -.45); pose("foreL", up ? -.6 : .15, 0, -.3); } wx = up ? 1.1 : 2.35; pose("handR", 0); if (!shield) pose("handL", 0); tw = up ? .45 : -.55 * (1 - p); lx = up ? -.12 : .34 * (1 - p); off = up ? p * .8 : .62 * (1 - p) + .3 * s; op = p > .3 && p < .62 ? .75 * (1 - Math.abs(p - .45) / .17) : 0; }
      if (A.act === "hit") { const q = 1 - (1 - Math.min(1, p / .28)) ** 3, r = Math.max(0, (p - .45) / .55); off = -.62 * q * (1 - r * r * (3 - 2 * r)); lx = -.42 * s; tw = .4 * s; pose("armR", -.3, 0, -.3 * s); pose("armL", -.8 * s, 0, .4 * s); }
      if (A.act === "block") { pose("armL", -1.5, 0, -.2); pose("armR", -1.4, 0, .2); lx = -.12 * s; off = -.12 * s; }
      if (A.act === "fall") { const q = 1 - (1 - p) ** 3; pose("thighL", -1.5 * q); pose("shinL", 1.5 * q); pose("footL", 0); pose("thighR", .05); pose("shinR", 1.6 * q); pose("footR", .3); pose("armR", -.3); pose("armL", -.7, 0, -.1); pose("foreL", -.2); pose("foreR", .2); lx = .35 * q; wx = 2.2; }
      if (A.act === "bow") lx = .75 * s;
      if (A.act === "win") { pose("armR", -2.9, 0, -.12); pose("foreR", .45); wx = 2.9; }
      if (p >= 1 && A.act !== "fall") A.act = null; }
    if (A.move) { A.at += dt; let p = Math.min(1, A.at / A.dur); if (A.hold != null && p > A.hold) { A.at = A.hold * A.dur; p = A.hold; } const s = F2.stance(A.move, p, own); if (from) { from.t += dt; const u = Math.min(1, from.t / .11), e = u * u * (3 - 2 * u); for (const n in s) { const o = from[n]; if (o == null || n === "spin") continue; if (Array.isArray(o)) for (let i = 0; i < 3; i++) s[n][i] = o[i] + (s[n][i] - o[i]) * e; else s[n] = o + (s[n] - o) * e; } if (u >= 1) from = null; }
      A.now = JSON.parse(JSON.stringify(s)); off = s.off || 0; if (A.hold == null) A.air += (1 - A.air) * Math.min(1, dt * 14); A.hop = (s.hop || 0) * A.air; A.side = s.side || 0; A.spin = s.spin || 0; if (p >= 1 && A.hold == null) { A.move = null; A.now = null; A.hop = A.side = A.spin = 0; } }
    a.g.position.set(A.side, A.hop, 0); a.g.rotation.y = A.spin;
    if (A.rb > 0) { A.rb -= dt; off -= .2 * Math.sin(Math.max(0, A.rb) / .28 * Math.PI); }
    A.off = off; trail.material.opacity = op; trail.visible = op > .01; const show = () => { wp.visible = holds && A.armed && !A.carry && (!belt.length || gd > .5 || !!A.act); sh.visible = shield && !A.carry; for (const o of belt) o.visible = A.armed; if (a.belt) a.belt.visible = A.armed && !wp.visible; const f = A.ride ? 1 : 0; grip(a, wp.visible ? 1 : f, sh.visible || (a.belt && wp.visible) ? 1 : f); }; show(); if (!a.g.visible) return;
    if (G < 1) { step(a, A.ph, A.amp, 0); if (holds && !a.belt && A.armed && !A.carry && !A.ride && !A.wave) carry(a, A.ph, A.amp); } if (G) { if (G < 1) { for (const n in F) F[n].copy(K[n].quaternion); hp.copy(K.hips.position); } guard(a, A.t, A.now); if (G < 1) { for (const n in F) K[n].quaternion.slerpQuaternions(F[n], qe.copy(K[n].quaternion), G); K.hips.position.lerpVectors(hp, hq.copy(K.hips.position), G); } show(); }
    const m = 1 - Math.exp(-dt * fast); let legs = 0;
    for (const n in {...S, ...to}) { const q = S[n] ||= [0, 0, 0, 0], v = to[n]; if (v) { if (q[3] < .02) { q[0] = v[0]; q[1] = v[1]; q[2] = v[2]; } for (let i = 0; i < 4; i++) q[i] += (v[i] - q[i]) * m; } else q[3] -= q[3] * m; if (q[3] < .01) { q[3] = 0; continue; } K[n].quaternion.slerp(qe.setFromEuler(ee.set(q[0], q[1], q[2])), q[3]); if (/^(thigh|shin)/.test(n)) legs = 1; }
    lean += (lx - lean) * m; twist += (tw - twist) * m; wp.rotation.x += (wx - 1.4 + TILT - wp.rotation.x) * m; K.spine.rotation.x += lean * .6; K.chest.rotation.x += lean * .4 + Math.sin(A.t) * .012; K.spine.rotation.y += twist; K.head.rotation.x -= lean * .6 - (A.talking ? Math.sin(performance.now() / 120) * .06 : 0); K.head.rotation.y -= twist * .8;
    if (A.ride) K.hips.position.y = B[0][1]; else if (legs) { let y = 0; for (const [q, o] of [["L", 10], ["R", 13]]) { const t = K["thigh" + q].rotation.x, n = K["shin" + q].rotation.x, lt = B[o][1] - B[o + 1][1], ls = B[o + 1][1] - B[o + 2][1]; y = Math.max(y, lt * Math.cos(t) + ls * Math.cos(t + n) + B[o + 2][1], lt * Math.cos(t) + .06); } K.hips.position.y = B[0][1] - B[10][1] + y; }
    if (dt > 0) REAL.cast.alive(a, dt, A.talking); if (A.brolly) hold(a, "brolly", A.brolly, 1, 0); if (A.carry && A.item) { A.had = A.item.k; A.hw = Math.min(1, (A.hw || 0) + dt * 5); } else A.hw = Math.max(0, (A.hw || 0) - dt * 5); if (A.hw) hold(a, A.had, A.carry ? A.item.o : null, A.hw * A.hw * (3 - 2 * A.hw), Math.sin(A.ph) * Math.min(1, A.amp) * .2, A.ride);
    ground();
  };
  return A;
}
function warrior(kind, colorName) {
  if (REAL) return realWarrior(KIND[kind] ? kind : "samurai", colorName);
  const k = KIND[kind] || KIND.samurai, c = COLORS[colorName] ?? k.main, big = k.big || 1, g = new T.Group(), body = new T.Group(), head = new T.Group();
  const mk = f => { const b = new Build(); f(b); return b.mesh(M.std); }; g.add(body); body.position.y = .84; body.add(mk(b => k.torso(b, c))); head.position.set(0, .76, .02); head.add(mk(b => { b.cyl(.08, .09, .14, k.skin, 0, -.22, -.02); k.head(b, c); })); body.add(head); g.scale.setScalar(big);
  const limb = (parent, x, y, len, col, end, r, extra) => { const p = new T.Group(); p.position.set(x, y, 0); p.add(mk(b => { b.cyl(r, r * .82, len * .55, col, 0, -len * .26, 0, 0, 0, 0, 10).cyl(r * .84, r * .72, len * .5, k.bare ? k.skin : end === k.skin ? col : end, 0, -len * .72, 0, 0, 0, 0, 10); end === k.skin ? b.sph(r * .95, end, 0, -len, .01, 1, 1.1, 1, 8) : b.box(r * 1.7, r * 1.1, r * 3.1, end, 0, -len, r * .7); extra?.(b); })); parent.add(p); return p; };
  const legEnd = k.boot === k.skin ? k.skin : k.boot, L = {la: limb(body, -.31, .44, .52, k.sleeve(c), k.skin, .075, k.limbs), ra: limb(body, .31, .44, .52, k.sleeve(c), k.skin, .075, k.limbs), ll: limb(g, -.13, .84, .79, k.legs, legEnd, .1, k.shin), rl: limb(g, .13, .84, .79, k.legs, legEnd, .1, k.shin)};
  if (k.boot === k.skin) for (const p of [L.ll, L.rl]) p.add(mk(b => b.box(.13, .08, .26, k.skin, 0, -.8, .05)));
  const wp = new T.Group(); wp.position.set(0, -.52, .02); wp.rotation.x = 1.45; if (k.weapon) { wp.add(mk(ARM[k.weapon])); } L.ra.add(wp);
  const sh = new T.Group(); if (k.shield) { sh.add(mk(b => SHIELD[k.shield](b, c))); sh.position.set(-.08, -.36, .16); sh.rotation.set(1.0, 0, 0); L.la.add(sh); }
  const mouth = new T.Mesh(new T.SphereGeometry(.035, 8, 6), new T.MeshBasicMaterial({color: 0x3a0f0f})); mouth.position.set(0, -.105, .19); mouth.scale.set(1.2, .18, .5); if (!k.mask) head.add(mouth);
  const trail = new T.Mesh(new T.RingGeometry(.75, 1.45, 24, 1, .5, 2.2), new T.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending})); trail.position.set(0, 1.25, .25); trail.rotation.set(1.05, .3, 0); g.add(trail);
  const A = {g, body, head, L, wp, sh, k, kind, big, talking: false, speed: 0, t: rand(0, 9), ride: false, wave: 0, act: null, at: 0, guard: 0, off: 0, rb: 0, armed: true};
  A.do = (what, dur = .5) => { A.act = what; A.at = 0; A.dur = dur; };
  A.tick = dt => {
    A.t += dt * (A.speed > .1 ? 2.6 + A.speed * 1.05 : 1.6); const moving = A.speed > .1, w = moving ? Math.sin(A.t * 2.2) * .7 : 0, gd = A.guard; wp.visible = A.armed && !A.carry; sh.visible = !A.carry;
    let ra = -w * .7 - gd * 1.15, raz = .12, la = w * .7 - gd * (k.shield ? 1.35 : 1.1), laz = -.12 + gd * (k.shield ? .3 : .55), lean = moving ? .08 : gd * .1, by = moving ? Math.abs(Math.cos(A.t * 2.2)) * .05 : Math.sin(A.t) * .008, twist = gd * -.35, ll = w - gd * .32, rl = -w + gd * .38, wx = 1.45 - gd * .55, op = 0, off = 0, roll = 0;
    if (A.carry) { ra = la = -1.25; raz = -.15; laz = .15; } const rz = A.ride ? .5 : 0; if (A.ride) { ll = rl = -.75; by = 0; if (!A.act) { ra = la = -.7; lean = .06; } }
    if (A.wave > 0) { A.wave -= dt; ra = -2.6; raz = .25 + Math.sin(A.t * 8) * .25; }
    if (A.act) { A.at += dt; const p = Math.min(1, A.at / A.dur), s = Math.sin(p * Math.PI);
      if (A.act === "slash") { const q = p < .35 ? p / .35 : 1 - (p - .35) / .65, z = p < .35 ? 0 : Math.min(1, (p - .35) / .22); ra = -2.9 * q * (1 - z) - (1 - q) * .9 - (p < .35 ? 0 : -.1); wx = p < .35 ? .6 : 1.75; twist = p < .35 ? .55 : -.6 * (1 - p); lean = p < .35 ? -.12 : .3 * (1 - p); off = p < .35 ? p * .8 : .62 * (1 - p) + .3 * s; op = p > .3 && p < .62 ? .75 * (1 - Math.abs(p - .45) / .17) : 0; }
      if (A.act === "hit") { const k = 1 - (1 - Math.min(1, p / .28)) ** 3, r = Math.max(0, (p - .45) / .55); off = -.62 * k * (1 - r * r * (3 - 2 * r)); lean = -.5 * s; twist = .4 * s; ra = -.4; la = -.9 * s; }   /* knocked back fast, back in place before the next swing */
      if (A.act === "block") { la = -1.7 * s; ra = -1.6 * s; lean = -.12 * s; off = -.12 * s; }
      if (A.act === "fall") { const q = 1 - (1 - p) ** 3; by = -.42 * q; ll = -1.5 * q; rl = .55 * q; lean = .32 * q; ra = -.35; wx = 2.1; }
      if (A.act === "bow") lean = .75 * s;
      if (A.act === "win") { ra = -2.95; wx = .1; by = .06 * Math.abs(Math.sin(p * 9)); }
      if (p >= 1 && A.act !== "fall") A.act = null; }
    if (A.rb > 0) { A.rb -= dt; off -= .2 * Math.sin(Math.max(0, A.rb) / .28 * Math.PI); }   // the one who struck bounces back a little
    const m = Math.min(1, dt * 26), to = (o, a, v) => { o.rotation[a] += (v - o.rotation[a]) * m; };
    to(L.ra, "x", ra); to(L.ra, "z", raz); to(L.la, "x", la); to(L.la, "z", laz); to(L.ll, "x", ll); to(L.rl, "x", rl); to(L.ll, "z", -rz); to(L.rl, "z", rz); to(body, "x", lean); to(body, "y", twist); wp.rotation.x += (wx - wp.rotation.x) * m;
    body.position.y = .84 + by; L.ll.position.y = L.rl.position.y = .84 + Math.min(0, by); A.off = off; trail.material.opacity = op; head.rotation.x = -lean * .7 + (A.talking ? Math.sin(performance.now() / 120) * .05 : 0); head.rotation.y = -twist * .8; mouth.scale.y = A.talking ? .25 + Math.abs(Math.sin(performance.now() / 70)) * .8 : .16;
  };
  return A;
}
function DOG() {
  if (REAL) { const d = REAL.beasts.dog(); d.g.scale.setScalar(1.12); return {g: d.g, real: d, tail: {rotation: {}}}; }
  const g = new T.Group(), b = new Build(), c = 0x5a626e, w = 0xe8e4dc;
  b.sph(.26, c, 0, .56, -.02, .95, .95, 1.75).sph(.2, w, 0, .5, .2, .9, .95, 1.1).sph(.19, c, 0, .88, .46, 1, .95, 1.05).box(.14, .11, .24, w, 0, .82, .66).sph(.035, 0x14100f, 0, .86, .78).tor(.17, .03, 0xa8231c, 0, .72, .36, 1.1);
  for (const s of [-1, 1]) { b.cone(.075, .2, c, s * .11, 1.09, .42, 0, 0, -s * .12, 4).sph(.026, 0xf2c13a, s * .08, .93, .625); for (const z of [-.32, .3]) b.cyl(.06, .045, .46, z > 0 ? w : c, s * .13, .24, z); }
  g.add(b.mesh(M.std)); const t = new T.Group(); t.position.set(0, .68, -.44); const tb = new Build(); tb.sph(.1, c, 0, .02, -.2, .9, .9, 2.2); t.add(tb.mesh(M.std)); g.add(t); return {g, tail: t};
}
function HORSE() {
  if (REAL) { const h = REAL.beasts.horse(); return {g: h.g, real: h, tick: (dt, v) => h.tick(dt, v, true) * 0}; }
  const g = new T.Group(), c = 0x3f2a20, mane = 0x14100f, mk = f => { const b = new Build(); f(b); return b.mesh(M.std); };
  g.add(mk(b => { b.sph(.42, c, 0, 1.18, 0, .82, .9, 1.75).cyl(.17, .28, .8, c, 0, 1.62, .72, .65).box(.2, .24, .56, c, 0, 1.92, 1.12, .5).box(.17, .15, .2, 0x2a1a14, 0, 1.79, 1.36, .5).box(.05, .02, .34, 0xf0ece2, 0, 2.03, 1.17, .5); for (const s of [-1, 1]) b.cone(.05, .16, c, s * .08, 2.14, .92, 0, 0, 0, 5).sph(.028, 0x0c0a0a, s * .105, 1.98, 1.1); for (let i = 0; i < 7; i++) b.box(.06, .22, .14, mane, 0, 2.06 - i * .115, .84 - i * .085, .6); b.box(.72, .08, .8, 0xa8231c, 0, 1.54, -.02).box(.4, .12, .5, 0x4a2c18, 0, 1.6, -.02).box(.38, .16, .07, 0x4a2c18, 0, 1.7, -.28).box(.03, .03, .8, 0x2a1a14, .14, 1.8, .62, .3).box(.03, .03, .8, 0x2a1a14, -.14, 1.8, .62, .3); }));
  const legs = [[-.2, .48], [.2, .48], [-.2, -.48], [.2, -.48]].map(([x, z]) => { const p = new T.Group(); p.position.set(x, 1, z); p.add(mk(b => b.cyl(.1, .065, .8, c, 0, -.42, 0).cyl(.075, .085, .16, mane, 0, -.91, 0))); g.add(p); return p; });
  const tail = new T.Group(); tail.position.set(0, 1.4, -.68); tail.add(mk(b => b.sph(.11, mane, 0, -.32, -.1, .8, 3.2, .9))); g.add(tail);
  return {g, legs, tail, t: 0, tick(dt, v) { this.t += dt * (v > .1 ? 3 + v * 1.1 : 1); legs.forEach((l, i) => { l.rotation.x = v > .1 ? Math.sin(this.t * 1.7 + [0, 2.4, 3.4, 5.6][i]) * .65 : 0; }); tail.rotation.x = .15 + (v > .1 ? .5 : 0) + Math.sin(this.t) * .1; return v > .1 ? Math.abs(Math.sin(this.t * 1.7)) * .1 : 0; }};
}

/* tree crowns for the Realistic look: cards with a painted spray of blossom or leaves, all in one mesh */
function leafCards(list) {
  const P = [], N = [], V = [], C = [], I = [], q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3();
  for (const [x, y, z, w, u] of list) { q.setFromEuler(e.set(rand(-1.2, 1.2), rand(0, TAU), rand(0, TAU))); const k = P.length / 3, d = .62 + .38 * (u * .5 + .5); for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { v.set((a - .5) * w, (b - .5) * w, 0).applyQuaternion(q); P.push(x + v.x, y + v.y, z + v.z); N.push(0, .9, .43); V.push(a, b); C.push(d, d, d); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  const g = new T.BufferGeometry(); for (const [n, a, s] of [["position", P, 3], ["normal", N, 3], ["uv", V, 2], ["color", C, 3]]) g.setAttribute(n, new T.Float32BufferAttribute(a, s)); g.setIndex(I);
  const m = new T.Mesh(g, new T.MeshStandardMaterial({vertexColors: true, alphaTest: .42, side: T.DoubleSide, roughness: .85})); m.material.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", "if (vViewPosition.z < 3.2) discard;\n#include <map_fragment>"); };   /* a crown never hangs in front of the camera */ m.customDepthMaterial = new T.MeshDepthMaterial({alphaTest: .42, side: T.DoubleSide}); m.castShadow = m.receiveShadow = true; return m;
}
/* the game picks its own quality: a device that was slow in the last week starts where it ran well */
function slowOnce() { try { const [q, t] = (localStorage["nihongo.village.auto"] || "").split("|"); return ["medium", "low"].includes(q) && Date.now() - t < 6048e5 ? q : null; } catch { return null; } }
/* the steps down for a device that can't keep up: first a slightly softer picture, then simpler light. Kept for a week */
const STEPS = [["high", 1], ["high", .8], ["medium", 1], ["medium", .8], ["low", 1]];
function sharpOnce() { try { const [q, t, r] = (localStorage["nihongo.village.auto"] || "").split("|"); return Date.now() - t < 6048e5 && +r === .8 && q !== "low" ? .8 : 1; } catch { return 1; } }
/* one curled petal for the Realistic look */
function petalGeo(r) { const s = new T.Shape(); s.moveTo(0, -r * 1.2); s.bezierCurveTo(r * 1.1, -r * .5, r * .9, r * .9, r * .2, r); s.lineTo(0, r * .78); s.lineTo(-r * .2, r); s.bezierCurveTo(-r * .9, r * .9, -r * 1.1, -r * .5, 0, -r * 1.2); const g = new T.ShapeGeometry(s, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, (p.getX(i) ** 2 + p.getY(i) ** 2 * .5) / r * .5); return g; }
/* ================================================================== */
export async function start({root, set, words, onLost, ctl: ctl0}) {
  REAL = set.style === "real" && pack ? pack : null; const real = REAL;   // the Realistic look and the drawn looks are two separate worlds: village.js starts a new one to change over
  const canvas = document.createElement("canvas"); canvas.className = "vl-canvas"; root.prepend(canvas);
  const R = new T.WebGLRenderer({canvas, antialias: true, powerPreference: "high-performance"}); R.info.autoReset = false;
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap;
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); if (!stopped) onLost?.(); });
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(55, 1, .1, 320); scene.fog = new T.Fog(0xffffff, 40, 150);
  mats.length = 0;
  M.std = toon(); M.leaf = toon({color: 0xffffff}); M.ground = real ? real.real.surface({}, {ground: true}) : toon({color: 0xffffff}); for (const [k, v] of [['polygonOffset', true], ['polygonOffsetFactor', 1.5], ['polygonOffsetUnits', 6]]) M.ground[k] = v; M.roof = toon({color: 0xffffff}); M.glow = new T.MeshBasicMaterial({vertexColors: true}); M.lamp = toon({emissive: 0xffb45a, emissiveIntensity: 0});
  const add = (o, ...p) => { if (p.length) put(o, ...p); scene.add(o); return o; };

  const epic = real ? new real.epic.Epic(R, scene) : null;

  /* solid things for walking: rectangles and circles on the ground */
  const rects = [], circles = [], camWalls = [];   // camWalls: roofs and counters the camera must not go under
  const wall = (x0, x1, z0, z1, h = 4) => { const r = {x0, x1, z0, z1, h}; rects.push(r); return r; };
  const post = (x, z, r) => circles.push({x, z, r});

  /* ---------- ground, river, mountain ---------- */
  { const b = new Build();
    b.box(120, .4, 60, 0xffffff, 0, -.2, 18.3).box(120, .4, 60, 0xffffff, 0, -.2, -46.5); add(b.mesh(M.ground, false));
    const s = new Build(); s.box(7.6, .06, 38, 0xd9cdb6, 0, -.022, 7.4).box(4.4, .06, 17, 0xd9cdb6, 0, -.022, -25);   // its top is where people stand: any higher and their feet sink in
    for (let z = 25; z > -11; z -= 1.6) for (const x of [-3.9, 3.9]) s.box(.3, .1, 1.5, 0xb8ab95, x, .05, z);
    for (let i = 0; i < 46; i++) { const z = rand(-32, 25); if (z < -10.5 && z > -18) continue; s.cyl(rand(.18, .4), rand(.2, .42), .03, 0xc6b99f, rand(-1, 1) * (z < -10 ? 1.7 : 3.3), .001, z, 0, 0, 0, 7); }
    const sm = s.mesh(M.std, false); add(sm);
    const q = new Build(); for (const [z, r] of [[-11.8, .1], [-16.4, -.1]]) for (let x = -40; x < 40; x += 1.5) q.box(1.45, 1.4, .5, (x * 7 | 0) % 2 ? 0x8f949b : 0xa0a5ab, x, -.62 + r * .1, z); add(q.mesh(M.std)); }
  const water = new T.Mesh(new T.PlaneGeometry(120, 6, 80, 6).rotateX(-Math.PI / 2), real ? new T.MeshStandardMaterial({color: 0x2c4a4c, roughness: .12, transparent: true, opacity: .93}) : new T.MeshToonMaterial({color: 0x3fa3d8, gradientMap: RAMP.soft, transparent: true, opacity: .88})); add(water, 0, -.75, -14.1);
  add(new T.Mesh(new T.PlaneGeometry(120, 6).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({color: 0x24506a})), 0, -1.4, -14.1);
  wall(-60, -2.05, -16.6, -11.6, 0); wall(2.05, 60, -16.6, -11.6, 0);
  if (epic) epic.hills(real.real, M.leaf); else { const fuji = new T.Group(); const b = new Build(); b.cyl(9, 62, 62, 0x5f78a8, 0, 20, 0, 0, 0, 0, 28); fuji.add(b.mesh(M.std, false)); const s = new Build(); s.cyl(9.1, 26.5, 20.5, 0xfafcff, 0, 41.2, 0, 0, 0, 0, 28); for (let i = 0; i < 14; i++) s.cone(4.6, 13, 0xfafcff, Math.cos(i * TAU / 14) * 27, 28, Math.sin(i * TAU / 14) * 27, Math.PI + Math.sin(i * TAU / 14) * .5, 0, -Math.cos(i * TAU / 14) * .5, 5); fuji.add(s.mesh(M.std, false)); add(fuji, -26, -10, -190); fuji.traverse(o => { o.castShadow = o.receiveShadow = false; if (o.material) { const m = o.material; o.material = real ? toon({fog: false}) : m.clone(); o.material.fog = false; mats.push(o.material); } }); }
  if (!real) { const b = new Build(); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; b.sph(rand(12, 20), 0xffffff, Math.cos(a) * rand(62, 78), -5, Math.sin(a) * rand(62, 78) - 4, 1, .7, 1, 10); } const h = b.mesh(M.leaf, false); h.castShadow = false; add(h); }

  /* ---------- buildings ---------- */
  const glowWin = []; const town = real && {out: new real.real.Build(), lamps: []};   // the new street's shop fronts, all in one mesh, with each shop's two lanterns on their own
  function shop(side, z, {w = 7, h = 3.2, wallc = 0xf2e4c8, wood = 0x7a4a2a, sign, signBg, noren, open = true}) {   // front faces the street
    const x = side * 7.4, f = -side, b = new Build(), d = 5, fx = x + f * d / 2;
    if (real) {   // the shop from world.js on the same ground: same walls to bump into, same counter, same place for the owner
      const paper = new real.real.Build(); real.world.shop(town.out, paper, add, side, z, {w, sign, bg: signBg, wall: 0xe9e2d2, two: !open, closed: !open}); for (const s of [0, 1]) { const g = new real.real.Build(), c = new real.real.Build(); c.g = town.out.g.splice(-3); g.g = [paper.g[1 - s]]; town.lamps.push({x: side * 4.15, z: 0, g, c}); }
      if (open) { b.box(.1, 2.7, w - .3, 0x4a382a, fx - f * 1.75, 1.6, z); add(b.mesh(M.std)); const g = new Build(); g.box(.04, 1.5, w * .8, 0xffe2a6, fx - f * 1.68, 1.95, z); const gm = g.mesh(M.glow, false); gm.castShadow = false; add(gm); glowWin.push(gm); }
      wall(Math.min(x - d / 2, x + d / 2) - .1, Math.max(x - d / 2, x + d / 2) + .1, z - w / 2, z + w / 2, h + 1.5); camWalls.push({x0: side > 0 ? 3.7 : -12, x1: side > 0 ? 12 : -3.7, z0: z - w / 2 - .4, z1: z + w / 2 + .4, h: open ? 5 : 6.8}); return {x, fx, f};
    }
    if (open) { b.box(d - 1.4, h, w, wallc, x - f * .7, h / 2, z).box(1.5, .18, w, wood, x + f * 1.8, h - .1, z); for (const s of [-1, 1]) b.box(1.5, h, .16, wallc, x + f * 1.8, h / 2, z + s * (w / 2 - .08)).box(.18, h, .18, wood, fx, h / 2, z + s * (w / 2 - .1)); }
    else b.box(d, h, w, wallc, x, h / 2, z);
    for (let i = 0; i <= 4; i++) b.box(.06, h, .12, wood, x + f * (open ? 1.12 : d / 2), h / 2, z - w / 2 + w * i / 4);
    b.box(d + .1, .3, w + .1, wood, x, .15, z); add(b.mesh(M.std));
    const r = new Build();   // tiled gable roof
    for (const s of [-1, 1]) { r.box(3.4, .22, w + 1, 0xffffff, x + s * 1.5, h + .72, z, 0, 0, -s * .46); for (let k = 0; k < 9; k++) r.box(3.3, .1, .12, 0xd4d8e0, x + s * 1.5 + s * .05, h + .86, z - w / 2 - .3 + (w + .6) * k / 8, 0, 0, -s * .46); }
    r.box(.4, .3, w + 1.2, 0xc3c8d2, x, h + 1.5, z); add(r.mesh(M.roof));
    const gb = new Build(); for (const s of [-1, 1]) gb.add(new T.CylinderGeometry(2.2, 2.2, .12, 3), wallc, x, h + .45, z + s * (w / 2 - .06), 1.57, 0, 0, 1.1, 1, .5); add(gb.mesh(M.std, false));
    if (sign) { const s = label(sign, {w: Math.min(3.6, 1 + sign.length * .62), h: .8, bg: signBg || "#7a2418"}); add(s, fx + f * .8, h + .62, z, f * Math.PI / 2); const sb = new Build(); sb.box(.1, .96, Math.min(3.6, 1 + sign.length * .62) + .16, wood, fx + f * .72, h + .62, z); add(sb.mesh(M.std)); }
    if (noren) [...noren].forEach((c, i, a) => add(label(c, {w: .95, h: 1, bg: "#c8291c"}), fx + f * .02, h - .75, z - f * (i - (a.length - 1) / 2) * 1.02, f * Math.PI / 2));
    const g = new Build(); if (open) g.box(.04, h * .5, w * .8, 0xffe2a6, x + f * 1.13, h * .55, z); else for (const s of [-1, 1]) g.box(.04, .95, 1.2, 0xffe2a6, fx + f * .02, 1.75, z + s * w * .3); const gm = g.mesh(M.glow, false); gm.castShadow = false; add(gm); glowWin.push(gm);
    wall(Math.min(x - d / 2, x + d / 2) - .1, Math.max(x - d / 2, x + d / 2) + .1, z - w / 2, z + w / 2, h + 1.5); camWalls.push({x0: side > 0 ? 4.1 : -12, x1: side > 0 ? 12 : -4.1, z0: z - w / 2 - .4, z1: z + w / 2 + .4, h: h + 1.6}); return {x, fx, f};
  }
  const stall = (x, z, w, c = 0xa8703c) => { const b = new Build(); b.box(1.1, .7, w, c, x, .35, z).box(1.25, .08, w + .15, 0xc48c50, x, .74, z); add(b.mesh(M.std)); wall(x - .62, x + .62, z - w / 2, z + w / 2, .7); };
  const rack = (b, x, z, n) => { for (let i = 0; i < n; i++) { const zz = z + (i - (n - 1) / 2) * .55; b.box(.05, 1.15, .07, [0x8c1f1a, 0x24242b, 0x2c3a5c][i % 3], x, 1.75, zz, 0, 0, .12).cyl(.03, .03, .3, 0x2a2438, x - .08, 2.45, zz, 0, 0, .12).cyl(.07, .07, .025, GOLD, x - .06, 2.32, zz, 0, 0, .12); } };
  shop(-1, 18, {sign: "刀屋", signBg: "#2b2b33"}); stall(-4.5, 18, 5.2, 0x4a3428);
  { const b = new Build(); rack(b, -6, 18, 9); for (const [z, c] of [[20, 0x2c3a5c], [18.6, 0x24242b]]) b.box(.3, .08, 1.1, 0x3a2418, -4.5, .84, z).box(.05, .06, 1.05, c, -4.5, .95, z).box(.12, .1, .04, GOLD, -4.5, .95, z - .3); add(b.mesh(M.std)); }
  shop(1, 18.5, {sign: "薬屋", signBg: "#23523a", wallc: 0xdcd8c6}); stall(4.5, 18.5, 4.6, 0x5a6b52);
  { const b = new Build(); for (let i = 0; i < 5; i++) { const z = 20.3 - i * .55; b.cyl(.14, .16, .3, [0x4a6b58, 0x7a4a2a, 0x3f5f8a][i % 3], 4.6, .95, z).cyl(.09, .09, .08, 0xe9dcb8, 4.6, 1.13, z); } add(b.mesh(M.std)); }
  shop(-1, 8, {sign: "武具屋", signBg: "#5a1c18", wallc: 0xd9cbb0}); stall(-4.5, 8, 4.8, 0x3f3a45);
  { const b = new Build(), A = (z, c) => { b.sph(.2, DARK, -4.6, 1.02, z, 1, .9, 1).cyl(.24, .3, .1, c, -4.6, .93, z).box(.03, .24, .03, GOLD, -4.38, 1.2, z - .08, .4).box(.03, .24, .03, GOLD, -4.38, 1.2, z + .08, -.4); }; A(6.2, 0xa8231c); A(7.1, 0x2c3a5c); A(8, 0x2a6b45);
    for (const [z, c] of [[6.5, 0xa8231c], [8, 0x2c3a5c], [9.5, 0x24242b]]) { b.box(.35, .85, .75, c, -5.95, 1.6, z); for (let i = 0; i < 4; i++) b.box(.38, .04, .78, GOLD, -5.94, 1.3 + i * .2, z); } add(b.mesh(M.std)); }
  shop(1, 8, {sign: "ラーメン", signBg: "#a3201a", noren: "らーめん", wallc: 0xe3cba0}); stall(4.4, 8, 5.4, 0x6a2c1e);
  const bowl = new T.Group(); { const b = new Build(); b.cyl(.3, .17, .2, 0xc8291c, 0, .12, 0).cyl(.27, .27, .03, 0xe8b060, 0, .21, 0).sph(.09, 0xfff8ea, .1, .23, .06, 1, .5, 1).sph(.045, 0xf5a52a, .1, .26, .06, 1, .5, 1).box(.16, .02, .12, 0xc98a6a, -.1, .235, 0, 0, .3).box(.16, .16, .02, 0x1f2d25, -.02, .28, -.2, -.2).box(.02, .02, .6, 0x5b3a1c, .1, .27, 0, 0, .5); bowl.add(b.mesh(M.std)); bowl.visible = false; add(bowl, 4.05, .78, 7.2); }
  shop(1, -5, {sign: "肉屋", signBg: "#7a2418", wallc: 0xdccfb0, w: 6}); stall(4.5, -5, 3.4, 0x6b4426);
  { const b = new Build(); for (let i = 0; i < 4; i++) b.sph(.2, 0x8a3a22, 6, 2.1, -6.6 + i * 1.05, .8, 1.6, .8, 10).cyl(.015, .015, .5, DARK, 6, 2.6, -6.6 + i * 1.05); b.sph(.17, 0xa8502c, 4.6, .92, -6.1, 1.2, .8, 1); add(b.mesh(M.std)); }
  shop(-1, -4, {sign: "道場", signBg: "#24242b", open: false, w: 6.4, wallc: 0xe4d9c2});
  if (real) { add(town.out.mesh(M.std)); M.paper = toon({emissive: 0xffa040, emissiveIntensity: 0}); for (const q of town.lamps) { q.m = [q.g.mesh(M.paper), q.c.mesh(M.std)]; const p = q.m[0].geometry; p.computeBoundingSphere(); q.x = p.boundingSphere.center.x; q.z = p.boundingSphere.center.z; q.m.forEach(m => add(m)); } }
  /* the town gate: it closes the street until its mission */
  const GZ = -9.2, gates = []; { const b = new Build(), wd = 0x4a3020, iron = 0x24242b;
    for (const s of [-1, 1]) { b.box(9.5, 1, 1, 0x7f858d, s * 7.15, .5, GZ).box(9.5, 1.7, .5, 0xefe9da, s * 7.15, 1.8, GZ).box(.55, 4, .55, wd, s * 2.15, 2, GZ); wall(s < 0 ? -12.4 : 2.05, s < 0 ? -2.05 : 12.4, GZ - .35, GZ + .35, 3); }
    b.box(5.4, .45, .6, wd, 0, 3.75, GZ).box(4.6, .3, .4, wd, 0, 3.2, GZ); for (let i = -4; i <= 4; i++) b.sph(.06, iron, i * .5, 3.75, GZ + .32, 1, 1, .5, 6); add(b.mesh(M.std));
    const t = new Build(); for (const s of [-1, 1]) { t.box(6.4, .2, 1.5, 0xffffff, 0, 4.45, GZ + s * .6, s * .45); for (const q of [-1, 1]) t.box(9.6, .16, .75, 0xffffff, q * 7.2, 2.85, GZ + s * .28, s * .5); } t.box(6.7, .3, .35, 0xc3c8d2, 0, 4.82, GZ); add(t.mesh(M.roof));
    for (const s of [-1, 1]) { const g = new T.Group(), d = new Build(); d.box(1.86, 3, .16, 0x6b4426, -s * .93, 1.55, 0); for (const y of [.5, 1.5, 2.6]) d.box(1.88, .16, .2, iron, -s * .93, y, 0); for (let i = 0; i < 12; i++) d.sph(.05, GOLD, -s * (.25 + (i % 4) * .45), [.5, 1.5, 2.6][i / 4 | 0], .11, 1, 1, .6, 6); d.tor(.13, .025, iron, -s * 1.6, 1.3, .13); g.add(d.mesh(M.std)); add(g, s * 1.87, .03, GZ); gates.push([g, s]); }
    add(label("門", {w: .9, h: .9, bg: "#24242b", fg: "#f2c13a"}), 0, 3.75, GZ + .36); }
  camWalls.push({x0: -12.5, x1: 12.5, z0: GZ - 1.6, z1: GZ + 1.6, y0: 2.7, h: 5.4}, {x0: -3.3, x1: 3.3, z0: -24.1, z1: -22.9, y0: 3.1, h: 4.9});   // the gate roof and the top of the red shrine gate
  const gateWall = wall(-2.05, 2.05, GZ - .3, GZ + .3, 3.4);
  /* the castle on its stone base */
  if (epic) epic.castle(real.real); else { const b = new Build(), t = new Build(), cx = 25, cz = -62; b.add(new T.CylinderGeometry(13, 17, 11, 4), 0x7f858d, cx, 4, cz, 0, .785);
    let y = 9.5, w = 17; for (let i = 0; i < 4; i++) { b.box(w, 4.2, w * .85, 0xf4efe4, cx, y + 2.1, cz).box(w + .1, .8, w * .85 + .1, 0x3a2f2c, cx, y + .4, cz); for (let k = -2; k <= 2; k++) b.box(.8, 1.2, .2, 0x2a2430, cx + k * w * .17, y + 2.5, cz + w * .425); t.add(new T.CylinderGeometry(w * .5, w * .86, 2, 4), 0xffffff, cx, y + 5, cz, 0, .785, 0, 1, 1, .88); y += 5.4; w *= .74; }
    t.add(new T.CylinderGeometry(.3, w * .8, 2.6, 4), 0xffffff, cx, y + .4, cz, 0, .785); for (const s of [-1, 1]) b.cone(.35, 1.5, GOLD, cx + s * w * .28, y + 1.9, cz, 0, 0, -s * .5, 6); const a = b.mesh(M.std), c = t.mesh(M.roof); a.castShadow = c.castShadow = false; add(a); add(c); }
  /* war banners */
  { const p = new Build(); [["侍", -3.75, 21.6, "#a8231c"], ["武", -3.75, 11.4, "#1f2a4d"], ["勇", -3.75, 1.6, "#24242b"], ["力", -3.75, -7.6, "#a8231c"], ["風", -2.9, -18.6, "#1f2a4d"], ["火", -4.6, -27.4, "#a8231c"], ["山", -2.9, -24.6, "#24242b"]].forEach(([c, x, z, bg]) => { p.cyl(.03, .04, 3.6, 0x3a2418, x, 1.8, z).cyl(.02, .02, .7, 0x3a2418, x + .3 * -Math.sign(x), 3.5, z, 0, 0, 1.57); add(label(c, {w: .6, h: 1.9, bg}), x + .33 * -Math.sign(x), 2.5, z); post(x, z, .12); }); add(p.mesh(M.std)); }
  /* back rows so the street never looks empty, hedges and small life */
  { const b = new Build(), r = new Build(); for (const [x, z, c] of [[-16, 22, 0xe3cfae], [-17, 11, 0xd6c7b8], [-16, 0, 0xe9d7bd], [16, 21, 0xdcd3c0], [17, 10, 0xead9b6], [16, -1, 0xd9c6ab]]) { b.box(6, 5.4, 7, c, x, 2.7, z); for (const s of [-1, 1]) r.box(4, .25, 8, 0xffffff, x + s * 1.75, 6, z, 0, 0, -s * .46); r.box(.4, .3, 8.2, 0xc3c8d2, x, 6.9, z); } add(b.mesh(M.std)); add(r.mesh(M.roof)); }
  const FOL = [], twigs = []; const leafB = new Build(), trunkB = new Build();
  const tree = (x, z, s = 1, hedge) => { if (hedge) { leafB.sph(.8 * s, 0xffffff, x, .5 * s, z, 1.2, .9, 1, 9); return; }
    trunkB.cyl(.17 * s, .28 * s, 2.2 * s, 0x6a4a35, x, 1.1 * s, z).cyl(.07 * s, .12 * s, 1.2 * s, 0x6a4a35, x + .42 * s, 2.2 * s, z, 0, 0, -.7).cyl(.07 * s, .12 * s, 1.2 * s, 0x6a4a35, x - .4 * s, 2.3 * s, z + .1, 0, 0, .7);
    for (const [a, y, c, q] of [[0, 3.3, 0, 1.25], [.95, 2.9, .2, .85], [-.95, 3, -.1, .9], [.2, 3, .85, .8], [-.1, 3.1, -.85, .85]]) { if (real) for (let i = 0; i < 26; i++) { const u = rand(-1, 1), v = rand(0, TAU), k = q * s * rand(.45, .95), l = Math.sqrt(1 - u * u); twigs.push([x + a * s + Math.cos(v) * l * k, y * s + u * k * .75, z + c * s + Math.sin(v) * l * k, s * rand(.8, 1.35), u]); } else leafB.sph(q * s, 0xffffff, x + a * s, y * s, z + c * s, 1, .82, 1, 11); } post(x, z, .35 * s); };
  for (const [x, z, s] of [real ? [-8.7, 24.6, 1.1] : [-3.4, 24.4, .8], [7, 13.6, .9], [-4.2, -20, 1.15], [4.6, -21.5, 1.05], [-6.5, -26, 1.3], [7, -28, 1.2], [-9, -20, 1.1], [10, -21, 1.2], [-11, -30, 1.2], [11, -32, 1.1]]) tree(x, z, s);
  for (let z = 25; z > -11; z -= 1.7) for (const x of [-12.5, 12.5]) tree(x + rand(-.3, .3), z, rand(.8, 1.2), true);
  { const lf = leafB.mesh(M.leaf); add(lf); add(trunkB.mesh(M.std)); }
  const crown = real && twigs.length ? leafCards(twigs) : null, sprigs = {}; if (crown) { add(crown); const L = []; for (const [a, y, c, q] of [[0, 3, 0, 1.3], [1, 2.6, .2, .9], [-1, 2.7, -.1, .95], [.2, 2.7, .9, .85], [-.1, 2.8, -.9, .85]]) for (let i = 0; i < 9; i++) { const u = rand(-1, 1), t = rand(0, TAU), l = Math.sqrt(1 - u * u), k = q * rand(.5, .95); L.push([a + Math.cos(t) * l * k, y + u * k * .75, c + Math.sin(t) * l * k, rand(1.2, 1.8), u]); } const m = leafCards(L); m.material.dispose(); m.material = crown.material; m.customDepthMaterial = crown.customDepthMaterial; epic.grove(m.geometry, m, real.real, M.leaf); }
  { const b = new Build(); for (let i = 0; i < 60; i++) { const s = i % 2 ? 1 : -1, x = s * rand(2.8, 10), z = rand(-33, -18); if (Math.abs(x) < 3) continue; b.cyl(.012, .015, .22, 0x4b9b3a, x, .1, z, 0, 0, 0, 5).sph(.07, [0xffd23f, 0xffffff, 0xff9ec2, 0x9db2ff][i % 4], x, .23, z, 1, .6, 1, 7); } add(b.mesh(M.std, false)); }
  /* red bridge */
  const arch = z => { const t = clamp((z + 17.2) / 6.2, 0, 1); return Math.sin(t * Math.PI) * .95; };
  { const b = new Build(); for (let z = -17.1; z < -11; z += .34) b.box(4.1, .12, .33, (z * 10 | 0) % 2 ? 0xa9713f : 0xb87d48, 0, arch(z) - .02, z, -Math.atan((arch(z + .1) - arch(z - .1)) / .2) );
    for (const s of [-1, 1]) { for (let z = -17; z <= -11; z += 1) b.box(.15, .95, .15, 0xc8291c, s * 2, arch(z) + .45, z).sph(.1, 0xf2c744, s * 2, arch(z) + .98, z, 1, 1, 1, 8); for (let z = -16.5; z < -11; z += 1) for (const y of [.42, .8]) b.box(.09, .09, 1.06, 0xd9382a, s * 2, arch(z) + y, z, -Math.atan((arch(z + .5) - arch(z - .5)))); } add(b.mesh(M.std)); wall(-2.2, -1.85, -17.2, -11, 1); wall(1.85, 2.2, -17.2, -11, 1); }
  /* shrine */
  { const b = new Build(), red = 0xd23b2a; for (const s of [-1, 1]) { b.cyl(.2, .24, 4.2, red, s * 1.9, 2.1, -23.5, 0, 0, s * .04).cyl(.3, .32, .4, 0x2a1c1a, s * 1.98, .2, -23.5); post(s * 1.9, -23.5, .35); }
    b.box(5.6, .3, .42, red, 0, 4.2, -23.5).box(6, .22, .55, 0x2a1c1a, 0, 4.45, -23.5).box(4.6, .24, .26, red, 0, 3.4, -23.5).box(.3, .6, .2, red, 0, 3.8, -23.5);
    b.box(7, .5, 5.4, 0x9a9fa6, 0, .25, -33.2).box(3, .25, .6, 0xaab0b6, 0, .12, -30.2).box(5, 2.5, 3, 0xf6ecd6, 0, 1.75, -34); for (const x of [-2.6, -.9, .9, 2.6]) b.cyl(.13, .13, 2.7, red, x, 1.85, -31.9);
    b.box(1.6, .7, .8, 0x7a4a2a, 0, .85, -31.4).box(1.7, .08, .9, 0x4a2c18, 0, 1.22, -31.4).sph(.24, 0xf2c13a, 0, 2.9, -31.6).cyl(.05, .05, 1.5, 0xe9dcb8, 0, 2.1, -31.5); b.cyl(.09, .09, 5, 0xe9dcb8, 0, 3.05, -31.8, 0, 0, 1.57); for (const x of [-1.6, -.8, .8, 1.6]) b.box(.16, .36, .02, 0xffffff, x, 2.78, -31.75); add(b.mesh(M.std));
    const r = new Build(); for (const s of [-1, 1]) r.box(8, .26, 3.5, 0xffffff, 0, 3.95, -33.4 + s * 1.5, s * .5); r.box(8.3, .36, .5, 0xc3c8d2, 0, 4.75, -33.4); add(r.mesh(M.roof)); wall(-3.6, 3.6, -36, -30.9, 4.6);
    const n = label("言葉神社", {w: .5, h: 1.05, vertical: true, bg: "#1f2643"}); add(n, 0, 3.85, -23.26); }
  /* lamps, lanterns across the street, vending machine */
  const lamps = [], strings = []; { const b = new Build(), p = new Build(), st = new Build();
    for (const z of [22.5, 13.3, 3, -7.4]) { { const b = new Build(), p = new Build(); for (let i = 0; i < 7; i++) { const x = -3.9 + i * 1.3, y = 4.2 - Math.sin(i / 6 * Math.PI) * .7; b.sph(.24, i % 2 ? 0xfff1d6 : 0xe23c2c, x, y, z, 1, 1.15, 1, 12); p.cyl(.1, .1, .06, 0x2a1c1a, x, y + .28, z).cyl(.1, .1, .06, 0x2a1c1a, x, y - .28, z); if (i < 6) { const y2 = 4.2 - Math.sin((i + 1) / 6 * Math.PI) * .7; p.cyl(.012, .012, 1.35, 0x2a1c1a, x + .65, (y + y2) / 2 + .32, z, 0, 0, Math.PI / 2 + Math.atan((y2 - y) / 1.3), 5); } }
      const m = [b.mesh(M.lamp), p.mesh(M.std)]; m.forEach(q => add(q)); strings.push({z, m}); }   // one string at a time, so it can step aside for the camera
      for (const s of [-1, 1]) { p.cyl(.07, .09, 4.6, 0x4a3428, s * 3.95, 2.3, z); post(s * 3.95, z, .15); } lamps.push([0, 3.6, z]); }
    for (const z of [-20, -27.5]) for (const s of [-1, 1]) { st.cyl(.22, .3, .25, 0x9aa0a6, s * 2.7, .12, z).cyl(.11, .13, .8, 0x9aa0a6, s * 2.7, .6, z).box(.5, .12, .5, 0x9aa0a6, s * 2.7, 1.03, z).cone(.44, .32, 0x868c93, s * 2.7, 1.62, z, 0, .78, 0, 4); b.box(.3, .34, .3, 0xffe2a6, s * 2.7, 1.28, z); post(s * 2.7, z, .3); } lamps.push([0, 1.7, -27]);
    add(b.mesh(M.lamp)); add(p.mesh(M.std)); add(st.mesh(M.std)); }
  if (town) strings.push(...town.lamps);   // the new shops' lanterns step aside for the camera too
  /* everything in town that never moves is drawn together: same picture, far fewer orders to the graphics chip */
  if (real) { const mine = new Set([...strings.flatMap(q => q.m), ...glowWin]), sets = {}; for (const o of scene.children) { if (o.type !== "Mesh" || o.isInstancedMesh || !o.visible || mine.has(o) || o.children.length || o.material.transparent || o.material.isShaderMaterial || o.position.lengthSq() || o.rotation.x || o.rotation.y || !o.geometry.index) continue; o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox, far = b.max.z < -10; (sets[[o.material.id, o.castShadow, o.receiveShadow, far, o.customDepthMaterial ? o.id : 0, Object.keys(o.geometry.attributes).sort()]] ||= []).push(o); }
    for (const L of Object.values(sets)) if (L.length > 1) { const q = T.mergeGeometries(L.map(o => o.geometry)); if (!q) continue; const m = new T.Mesh(q, L[0].material); m.castShadow = L[0].castShadow; m.receiveShadow = L[0].receiveShadow; for (const o of L) { scene.remove(o); o.geometry.dispose(); } scene.add(m); }
    for (const q of town.lamps) q.m[1].castShadow = false; }
  const plights = lamps.map(p => { const l = new T.PointLight(0xffa24a, 0, 13, 1.5); add(l, ...p); return l; });

  /* ---------- sky, light, weather ---------- */
  const sky = new T.Mesh(new T.SphereGeometry(280, 24, 14), new T.ShaderMaterial({side: T.BackSide, depthWrite: false, fog: false, uniforms: {a: {value: new T.Color()}, b: {value: new T.Color()}, n: {value: 0}},
    vertexShader: "varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
    fragmentShader: "varying vec3 p; uniform vec3 a,b; uniform float n; float h(vec3 q){ return fract(sin(dot(q, vec3(12.9,78.2,37.7)))*43758.5); } void main(){ float t = smoothstep(-.02,.55,p.y); vec3 c = mix(b,a,t); vec3 g = floor(p*95.); float s = step(.9965, h(g)) * n * smoothstep(.05,.4,p.y); gl_FragColor = vec4(c + s, 1.);\n#include <colorspace_fragment>\n }"})); sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);
  const orb = new T.Mesh(new T.SphereGeometry(9, 24, 16), new T.MeshBasicMaterial({color: 0xfff3c0, fog: false})); scene.add(orb);
  const clouds = new T.Group(); for (let i = 0; i < 9; i++) { const b = new Build(); for (let k = 0; k < 5; k++) b.sph(rand(3, 5.5), 0xffffff, (k - 2) * 4.2, rand(-.6, 1.2), rand(-1, 1), 1, .6, 1, 10); const m = b.mesh(new T.MeshBasicMaterial({color: 0xffffff, fog: false, transparent: true, opacity: .93}), false); m.castShadow = m.receiveShadow = false; const a = rand(-2.6, -.5); m.position.set(Math.cos(a) * 150, rand(38, 75), Math.sin(a) * 150); clouds.add(m); } scene.add(clouds);
  if (real) sky.visible = orb.visible = clouds.visible = false;   // epic.js paints these
  const hemi = new T.HemisphereLight(0xffffff, 0x9a8a70, 1.4), sun = new T.DirectionalLight(0xffffff, 2.4); scene.add(hemi, sun, sun.target);
  sun.shadow.camera.left = sun.shadow.camera.bottom = -17; sun.shadow.camera.right = sun.shadow.camera.top = 17; sun.shadow.camera.near = 1; sun.shadow.camera.far = 80; sun.shadow.bias = -.0012; sun.shadow.normalBias = .03;
  const TIMES = {
    day: {a: 0x3f9be8, b: 0xcfeefc, fog: 0xcfeefc, sun: 0xfff2d8, si: 2.5, hi: 1.55, hc: 0xe8f4ff, glow: .0, dir: [18, 30, 14], orb: 0xfff6cf, stars: 0, cloud: 0xffffff},
    sunset: {a: 0x5b4a9c, b: 0xffb27a, fog: 0xffb890, sun: 0xffa35c, si: 2.4, hi: 1.15, hc: 0xffd2c0, glow: .75, dir: [-26, 13, -12], orb: 0xffd08a, stars: .15, cloud: 0xffc7ae},
    night: {a: 0x070b24, b: 0x2b3a78, fog: 0x1d2856, sun: 0x9db6ff, si: .95, hi: .75, hc: 0x8fa4ff, glow: 1.25, dir: [-16, 28, 10], orb: 0xf4f1da, stars: 1, cloud: 0x46558f}};
  const SEASON = {spring: {leaf: 0xf0a8bf, ground: 0x93b868, roof: 0x5a6a86, fall: [0xffc3d8, 0xff9ec2]}, summer: {leaf: 0x57b04b, ground: 0x7cc05a, roof: 0x4d6a8c, fall: [0x7ccf5f, 0xd8f0a0]}, autumn: {leaf: 0xc9401f, ground: 0xc9b061, roof: 0x5f5a72, fall: [0xe8542a, 0xf2b13a]}, winter: {leaf: 0xeef5fb, ground: 0xf3f8fc, roof: 0xe6eef6, fall: [0xffffff, 0xf0f8ff]}};
  /* falling petals, leaves or snow; rain is a second set */
  const NP = 420, fall = new T.InstancedMesh(real ? petalGeo(.05) : new T.PlaneGeometry(.13, .09), new T.MeshBasicMaterial({side: T.DoubleSide}), NP), FP = Array.from({length: NP}, () => ({x: rand(-16, 16), y: rand(0, 9), z: rand(-16, 16), r: rand(0, 6), s: rand(.6, 1.3)})); fall.frustumCulled = false; scene.add(fall);
  const NR = 700, rainG = new T.BufferGeometry(), rp = new Float32Array(NR * 6); for (let i = 0; i < NR; i++) { const x = rand(-13, 13), y = rand(0, 11), z = rand(-13, 13); rp.set([x, y, z, x + .03, y + .5, z], i * 6); } rainG.setAttribute("position", new T.BufferAttribute(rp, 3)); const rain = new T.LineSegments(rainG, new T.LineBasicMaterial({color: 0xbfe0ff, transparent: true, opacity: .55})); rain.visible = false; rain.frustumCulled = false; scene.add(rain);
  /* sparkles and fireworks share one pool */
  const NS = 1600, sg = new T.BufferGeometry(), sp = new Float32Array(NS * 3).fill(-999), sc = new Float32Array(NS * 3), S = Array.from({length: NS}, () => ({l: 0})); let si = 0; sg.setAttribute("position", new T.BufferAttribute(sp, 3)); sg.setAttribute("color", new T.BufferAttribute(sc, 3));
  const dot = document.createElement("canvas"); dot.width = dot.height = 32; { const x = dot.getContext("2d"), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, "#fff"); g.addColorStop(.35, "#ffffffcc"); g.addColorStop(1, "#fff0"); x.fillStyle = g; x.fillRect(0, 0, 32, 32); }
  const spark = new T.Points(sg, new T.PointsMaterial({size: .34, map: new T.CanvasTexture(dot), vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false})); spark.frustumCulled = false; scene.add(spark);
  function burst(x, y, z, {n = 40, v = 2.6, up = 2, g = 4, life = 1, cols = [0xffd23f, 0xff7fa8, 0x7fe0ff, 0xffffff], dir = 0} = {}) { const c = new T.Color(); for (let i = 0; i < n; i++) { const o = S[si], a = rand(0, TAU), b = Math.acos(rand(-1, 1)), q = v * rand(.75, 1.05); Object.assign(o, {x, y, z, vx: Math.sin(b) * Math.cos(a) * q, vy: Math.cos(b) * q + up, vz: Math.sin(b) * Math.sin(a) * q, g, l: life * rand(.7, 1.1), m: life}); if (dir) { o.vx *= .5; o.vy = Math.cos(b) * q * .5 + up; o.vz = o.vz * .35 + dir * q * rand(.7, 1.5); } c.set(cols[i % cols.length]); o.c = [c.r, c.g, c.b]; si = (si + 1) % NS; } }

  /* ---------- items ---------- */
  const items = {}, HOME = {katana: [-4.35, .78, 16.8], water: [-3.1, 0, 22.4], meat: [4.15, .8, -4.6], map: [-4.2, .8, 9.2], key: [2.3, .1, 12.6], letter: [-2.9, 0, -10.6], medicine: [4.15, .8, 17], money: [3.6, 0, -25.8], stone: [-3.9, 0, -28.6], fire: [-2.9, 0, .8], boat: [-4.4, -.72, -13.2], box: [4.5, 0, -29.2]};
  for (const k in HOME) { const o = thing(k === "fire" ? "brazier" : k); put(o, ...HOME[k]); scene.add(o); items[k] = {k, o, take: !["stone", "fire", "boat", "box"].includes(k), r: {stone: 1.9, boat: 3.1, fire: 1.7, box: 1.7}[k] || 1.8}; }
  items.katana.o.rotation.y = 1.57; items.meat.o.rotation.y = 1.57; items.map.o.rotation.y = 1.57; items.boat.o.rotation.y = 1.45; items.box.o.rotation.y = -.6; post(-3.9, -28.6, 1); post(-2.9, .8, .4); post(4.5, -29.2, .55);
  const lid = new T.Group(); { const b = new Build(); b.add(new T.CylinderGeometry(.3, .3, .9, 14, 1, false, 0, Math.PI), 0x7a4424, 0, 0, .3, 0, 0, 1.57).box(.1, .1, .1, GOLD, 0, .02, .6); for (const x of [-.36, .36]) b.add(new T.CylinderGeometry(.315, .315, .08, 14, 1, false, 0, Math.PI), GOLD, x, 0, .3, 0, 0, 1.57); lid.add(b.mesh(M.std)); lid.position.set(0, .47, -.3); items.box.o.add(lid); }
  const flame = new T.Group(); { for (const [r, h, c] of [[.3, .95, 0xff6a1c], [.2, .7, 0xffb02e], [.1, .42, 0xfff0a0]]) { const b = new Build(); b.cone(r, h, c, 0, h / 2, 0, 0, 0, 0, 9); const m = b.mesh(new T.MeshBasicMaterial({vertexColors: true, side: h > .5 ? T.BackSide : T.FrontSide}), false); m.castShadow = false; flame.add(m); } flame.position.y = 1.2; flame.visible = false; items.fire.o.add(flame); }
  items.gate = {k: "gate", o: gates[0][0], at: [0, 1.2, GZ], r: 2.6}; const dog = DOG(); scene.add(dog.g); dog.g.position.set(5.5, 0, -19); items.dog = {k: "dog", o: dog.g, r: 1.9};
  const horse = HORSE(), horsePost = {x: -2.9, z: 12.6, r: .75}; scene.add(horse.g); horse.g.position.set(-2.9, 0, 12.6); horse.g.rotation.y = 2.6; circles.push(horsePost); items.horse = {k: "horse", o: horse.g, r: 2.1};
  if (real) { const o = new T.Group(), b = new Build(), w = 0x3a261a; for (const s of [-1, 1]) b.box(.26, 3.1, .26, w, 0, 1.55, s * 1.35).box(.4, .3, .4, 0x7f858d, 0, .15, s * 1.35); b.box(.32, .28, 3.6, w, 0, 3.1, 0).box(.2, .18, 3, w, 0, 2.62, 0).box(.12, 2.9, 2.6, 0x1c1418, .75, 1.45, 0); for (const s of [-1, 1]) b.box(.9, 2.9, .1, 0x2a1c16, .4, 1.45, s * 1.38); b.box(1.5, .16, 4, 0x4a4e58, .2, 3.34, 0, 0, 0, -.12); o.add(b.mesh(M.std));   // the way to the neon street
    for (let i = 0; i < 4; i++) { const l = label("夜の街へ"[i], {w: .62, h: .95, bg: "#1f2a4d", fg: "#fff1d6"}); l.position.set(-.06, 2.06, -.96 + i * .64); l.rotation.y = -Math.PI / 2; o.add(l); } { const p = new real.real.Build(), c = new real.real.Build(); for (const s of [-1, 1]) real.world.paperLamp(c, p, -.3, 2.2, s * 1.35, .2, .52, s > 0); const m = [p.mesh(M.paper), c.mesh(M.std)]; m[0].castShadow = false; o.add(...m); } o.position.set(5.9, 0, 24.2); scene.add(o); wall(5.75, 7, 22.6, 25.8, 3.4); items.street = {k: "street", o, at: [5.6, 1.2, 24.2], r: 2.1}; }
  if (real) { const o = new T.Group(), b = new real.real.Build(), RL = real.real.L, R0 = 0xa65a38; for (const s of [-1, 1]) b.as(RL.red).box(.42, 2.9, .75, R0, 0, 1.45, s * 1.5).as(RL.slab).box(.58, .45, .85, 0x6e6353, 0, .2, s * 1.5); b.as(RL.red).box(.42, .5, 3.7, R0, 0, 2.75, 0).as(RL.slab).box(.5, .14, 3.8, 0x6a5a48, 0, 3.02, 0); for (const t of [-1, 1]) { b.as(RL.tiles).box(.78, .07, 3.9, 0x33322f, t * .32, 3.2, 0, 0, 0, -t * .5); for (let i = 0; i <= 14; i++) b.as(RL.slab).cyl(.055, .055, .78, 0x2c2b29, t * .33, 3.25, -1.9 + i * .271, 0, 0, t * 1.07, 6); } b.cyl(.12, .12, 3.9, 0x2a2927, 0, 3.46, 0, 1.571, 0, 0, 9).as(RL.wood).box(.1, 2.5, 2.3, 0x1c1610, -.7, 1.25, 0);   // the way to the temple path: a red wall with a door and the first steps
    for (let i = 0; i < 3; i++) b.as(RL.slab).box(.34, .16 * (i + 1), 2.2, [0x9a8b74, 0x82745f, 0xa89a82][i], .1 - i * .3, .08 * (i + 1), 0); o.add(b.mesh(M.std)); { const l = label("寺の道", {w: 1.9, h: .62, bg: "#3a2116", fg: "#f3dfae"}); l.position.set(.26, 2.72, 0); l.rotation.y = Math.PI / 2; o.add(l); } { const p = new real.real.Build(), c = new real.real.Build(); for (const s of [-1, 1]) real.world.paperLamp(c, p, .36, 2.1, s * 1.5, .18, .46, 0); const m = [p.mesh(M.paper), c.mesh(M.std)]; m[0].castShadow = false; o.add(...m); } o.position.set(-5.9, 0, 24.2); scene.add(o); wall(-7, -5.65, 22.3, 26.1, 3.4); items.temple = {k: "temple", o, at: [-5.6, 1.2, 24.2], r: 2.1}; }
  let gateOpen = 0, gateTo = 0, lidTo = 0, riding = false;
  const marker = new T.Group(); { const b = new Build(); b.cone(.17, .3, 0xffd23f, 0, 0, 0, Math.PI, 0, 0, 4); marker.add(b.mesh(M.std)); marker.visible = false; scene.add(marker); }
  const beacon = new T.Mesh(new T.CylinderGeometry(.5, .5, 9, 20, 1, true), new T.MeshBasicMaterial({color: 0xffd23f, transparent: true, opacity: .32, side: T.DoubleSide, depthWrite: false, fog: false, blending: T.AdditiveBlending})); beacon.visible = false; scene.add(beacon); if (real) { const q = document.createElement("canvas"); q.width = 4; q.height = 128; const x = q.getContext("2d"), g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, "#000"); g.addColorStop(.55, "#555"); g.addColorStop(1, "#fff"); x.fillStyle = g; x.fillRect(0, 0, 4, 128); beacon.material.map = new T.CanvasTexture(q); beacon.material.color.set(0xffc070); beacon.material.blending = T.AdditiveBlending; beacon.material.depthWrite = false; beacon.material.opacity = .2; beacon.geometry = new T.CylinderGeometry(.62, .42, 9, 28, 1, true); }

  /* ---------- people ---------- */
  const npc = {}, npcPost = {}, SPOT = {master: [1.4, 20.5], ninja: [-2.1, 15], viking: [2.7, 8.9], musketeer: [2.2, 3.6], spaniard: [-2.4, -1.6], knight: [2.2, -5.6], zulu: [2, -20.6], mali: [-2, -26.8], oni: [0, -28.4],
    smith: [-5.5, 18], doctor: [5.5, 18.5], armourer: [-5.4, 8], butcher: [5.5, -5], shadow: [0, 60], ronin: [0, 62], blueoni: [0, 64]}, KEEPERS = ["smith", "doctor", "armourer", "butcher"]; if (real) for (const k of KEEPERS) SPOT[k][1] += .85;   // the new shop fronts have a post in the middle: stand in the open bay beside it
  for (const k in SPOT) { const a = warrior(k); a.g.position.set(SPOT[k][0], 0, SPOT[k][1]); if (KEEPERS.includes(k)) a.g.rotation.y = SPOT[k][0] < 0 ? 1.57 : -1.57; if (SPOT[k][1] > 50) a.g.visible = false; scene.add(a.g); npc[k] = {k, a, r: KEEPERS.includes(k) ? 3.1 : 2.6}; npcPost[k] = {x: SPOT[k][0], z: SPOT[k][1], r: .5}; circles.push(npcPost[k]); }
  /* townspeople of the Realistic look: they only walk by. They step round the player and each other and are away during duels and shop quests, so nothing is ever blocked */
  const folk = [], LANE = [["man1", -.9, 10, 1], ["lady1", 1, 5, -1], ["man2", .7, 15, -1], ["lady2", -1.1, 1, 1], ["man3", 1.2, -3, 1], ["lady3", -.6, 18, -1], ["man4", -1.3, -6, 1], ["lady4", .4, 12, 1]];
  const crowd = n => { while (folk.length < n) { const [k, x, z, d] = LANE[folk.length], a = warriorOf(k); a.g.position.set(x, 0, z); a.g.rotation.y = d > 0 ? 0 : Math.PI; a.g.scale.setScalar(set.size / 100); scene.add(a.g); folk.push({a, lane: x, x, z, r: .28, d, v: a.pace.walk * .7 * rand(.94, 1.06), on: true}); } folk.forEach((f, i) => { f.on = i < n; }); };
  const warriorOf = k => realWarrior(k, null);
  const SELF = {x: 0, z: 0, r: .3, vx: 0, vz: 0};
  function strollers(L, dt, away, side, z0, z1) {
    const W = []; for (const f of L) { const g = f.a.g; g.visible = f.on && !away; if (!g.visible) { f.vx = f.vz = undefined; continue; } if (f.z > z1) f.d = -1; if (f.z < z0) f.d = 1; W.push(f); } if (!W.length || !dt) return;
    SELF.r = riding ? .75 : .3; SELF.vx = clamp((P.x - SELF.x) / dt, -7, 7); SELF.vz = clamp((P.z - SELF.z) / dt, -7, 7); SELF.x = P.x; SELF.z = P.z;
    const size = set.size / 70, things = [SELF]; for (const c of circles) if (c.r > 0 && Math.abs(c.x) < side + 1) things.push({x: c.x, z: c.z, r: Math.min(c.r, .5) * .8}); if (horse.g.visible && !riding && !place) things.push({x: horse.g.position.x, z: horse.g.position.z, r: .8});
    for (const f of W) f.v0 ??= f.v; for (const f of W) f.v = f.v0 * size; stroll(W, things, dt, side, size);
    for (const f of W) { const g = f.a.g; g.position.set(f.x, place === 2 ? ground(f.x, f.z) : 0, f.z); f.a.speed = f.go < .12 ? 0 : Math.min(f.go, f.v * 1.35); g.rotation.y = lerpA(g.rotation.y, f.a.speed ? Math.atan2(f.vx, f.vz) : f.d > 0 ? 0 : Math.PI, 1 - Math.exp(-dt * 6)); }
  }
  /* only draw the people who can be seen, and only let the near ones throw a shadow */
  const fr = new T.Frustum(), ball = new T.Sphere();
  function see() {
    if (!place) { let b = null, bd = 1e9; for (const k of KEEPERS) { const [x, z] = SPOT[k], d = Math.hypot(x - P.x, z - P.z); if (d < bd) { bd = d; b = SPOT[k]; } } shopLamp.position.set(b[0] * .72, 2, b[1]); }
    const q = autoQ || set.quality, far = q === "low" ? 18 : q === "high" ? 60 : 30, sh = q === "high" ? 20 : 10; fr.setFromProjectionMatrix(mtx.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const one = a => { const p = a.g.position, s = a.g.scale.x, d = Math.hypot(p.x - P.x, p.z - P.z); ball.center.set(p.x, p.y + s, p.z); ball.radius = 1.5 * s; a.inner.visible = d < far && (d < 4 || fr.intersectsSphere(ball)); a.shade(d < sh); }; for (const k in npc) if (npc[k].a.g.visible) one(npc[k].a); for (const f of place ? walkers[place] : folk) if (f.a.g.visible) one(f.a);
  }
  const lift = () => { if (real) for (const k of KEEPERS) { const s = set.size / 100; npc[k].a.inner.position.set(0, (.26 + Math.max(0, 1 - s) * .75) / s, -.42 / s); } };
  const shopLamp = real ? new T.PointLight(0xffd0a0, 9, 6, 1.4) : null; if (shopLamp) scene.add(shopLamp);   // one lamp that is always in the shop nearest to the player
  const HERO = () => { const w = warrior(KIND[set.hero] ? set.hero : "samurai", set.outfit); w.armed = armed; return w; }; let armed = true;
  let me = HERO(); scene.add(me.g); const P = {x: 0, y: 0, z: 25, yaw: Math.PI, vx: 0, vz: 0}; let carry = null, target = null, duel = null, shake = 0;
  /* a hit you can feel: white flash, a short freeze, and a pop when it's over */
  let hold = 0, flash = null, pop = null, line = null, ribs = null; const white = new T.MeshBasicMaterial({color: 0xffffff}), calm = matchMedia("(prefers-reduced-motion: reduce)");
  function unflash() { if (flash) for (const [m, mat] of flash.list) m.material = mat; flash = null; }
  function flashOn(a, ms) { unflash(); const list = []; a.g.traverse(m => { if (m.isMesh && !m.userData.dusk && !m.material.transparent) { list.push([m, m.material]); m.material = white; } }); flash = {list, t: performance.now() + ms, n: 0}; }
  const NPET = 90, bits = new T.InstancedMesh(real ? petalGeo(.075) : new T.PlaneGeometry(.17, .12), new T.MeshBasicMaterial({side: T.DoubleSide}), NPET), BP = []; bits.count = 0; bits.frustumCulled = false; scene.add(bits);   // petals and paper scraps
  function petals(x, y, z, big) { BP.length = 0; const c = new T.Color(); for (let i = 0; i < NPET; i++) { const a = rand(0, TAU), u = rand(-.35, 1), q = rand(1.6, 4.6) * big, r = Math.sqrt(1 - u * u); BP.push({x: x + rand(-.25, .25) * big, y: y + rand(-.6, .6) * big, z: z + rand(-.2, .2) * big, vx: Math.cos(a) * r * q, vy: u * q + 1, vz: Math.sin(a) * r * q, r: rand(0, TAU), w: rand(5, 13), s: rand(.7, 1.5), l: rand(1.3, 2.1)}); bits.setColorAt(i, c.set([0xf27aa0, 0xffa9c4, 0xe8557f, 0xfff4e2, 0xc8291c][i % 5])); } bits.count = NPET; bits.instanceColor.needsUpdate = true; }
  function petalTick(dt) { let any = false; BP.forEach((o, i) => { o.l -= dt; const k = Math.exp(-dt * 2.6); o.vx *= k; o.vz *= k; o.vy = o.vy * k - 2.6 * dt; o.x += (o.vx + Math.sin(o.r) * .4) * dt; o.y = Math.max(.03, o.y + o.vy * dt); o.z += o.vz * dt; o.r += o.w * dt * (o.y > .04 ? 1 : 0); any ||= o.l > 0; mtx.compose(v3.set(o.x, o.y, o.z), qt.setFromEuler(eu.set(o.y > .04 ? o.r : 1.57, o.r * .6, i)), one.setScalar(o.s * clamp(o.l * 3, .001, 1))); bits.setMatrixAt(i, mtx); }); bits.instanceMatrix.needsUpdate = true; if (!any) { BP.length = 0; bits.count = 0; } }
  function unpop() { if (pop) { pop.a.g.scale.setScalar(pop.size); pop.a.g.visible = true; } pop = null; }
  /* shop quests: up to four magic barriers across the town, and the wooden word boards at the end of the hunt */
  const bars = Array.from({length: 4}, () => { const g = new T.Group(), m = new T.Mesh(new T.PlaneGeometry(24.8, 3.2), new T.MeshBasicMaterial({color: 0x5a2fd0, transparent: true, opacity: .3, side: T.DoubleSide, depthWrite: false})); m.position.y = 1.6; g.add(m); for (let i = -3; i <= 3; i++) if (i) { const l = label("止", {w: .8, h: .8, bg: "#2a1650", fg: "#e8dcff"}); l.position.set(i * 1.25, 2.3, .03); g.add(l); } g.visible = false; scene.add(g); const w = wall(-12.4, 12.4, 90, 90.3, 0); w.off = true; return {g, m, w}; });
  const signs = []; const bangs = {}; for (const k of KEEPERS) { const l = label("！", {w: .5, h: .5, bg: "#f2c13a", fg: "#201a1c"}); l.position.set(SPOT[k][0] * .82, 2.75, SPOT[k][1]); l.visible = false; scene.add(l); bangs[k] = l; }
  /* a small picture of each warrior's face for the game's cards */
  const faces = {}; const shoot = list => { const ps = new T.Scene(), pc = new T.PerspectiveCamera(26, 1, .1, 20), l = new T.DirectionalLight(0xffffff, 2.4); l.position.set(1.5, 2, 3); ps.add(l, new T.HemisphereLight(0xffffff, 0x8a7a6a, 1.6)); R.setPixelRatio(1); R.setSize(144, 144, false); const old = uLine.value; uLine.value = .012;
    if (real) { R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.1; }
    for (const k of list) { const tint = KIND[k]?.main ?? 0x5a3a8c; if (real) { const a = npc[k]?.a || (me.kind === k ? me : warrior(k)), i = a.inner, p = i.position.clone(), h = new T.Vector3(); i.position.set(0, 0, 0); i.visible = true; ps.add(i); a.shade(false); ps.background = new T.Color(tint).lerp(new T.Color(0xffffff), .55); i.updateMatrixWorld(true); a.head.getWorldPosition(h); h.y += .07; pc.position.set(h.x + .32, h.y + .04, h.z + 1.25); pc.lookAt(h); const held = [a.wp.visible, a.sh.visible]; a.wp.visible = a.sh.visible = false; R.render(ps, pc); [a.wp.visible, a.sh.visible] = held; faces[k] = canvas.toDataURL("image/png"); i.position.copy(p); a.g.add(i); a.shade(true); continue; } const w = warrior(k); w.g.scale.setScalar(1); ps.add(w.g); ps.background = new T.Color(tint).lerp(new T.Color(0xffffff), .55); pc.position.set(.45, 1.72, 2.1); pc.lookAt(0, 1.66, 0); R.render(ps, pc); faces[k] = canvas.toDataURL("image/png"); ps.remove(w.g); w.g.traverse(o => o.geometry?.dispose()); } uLine.value = old; R.toneMapping = T.NoToneMapping; }; shoot(Object.keys(KIND));
  /* ---------- the neon street: a second place. Built the first time somebody goes there; the town keeps standing far away ---------- */
  let place = 0, street = null, mind = null; const walkers = {1: [], 2: []}, solid = () => place === 2 ? temple.rects : place ? street.rects : rects; let temple = null;
  const ground = (x, z) => place === 2 ? hill.height(x, z - HILL) : place ? 0 : Math.abs(x) < 2.2 ? arch(z) : 0;
  const lampAll = real ? [...plights, shopLamp, ...epic.nl] : [], lampHome = lampAll.map(l => [l.position.clone(), l.color.clone(), l.intensity, l.distance, l.decay]);
  function buildStreet() {
    street = night.build(real, M); street.g.position.z = STREET; scene.add(street.g); for (const r of street.rects) { r.z0 += STREET; r.z1 += STREET; } for (const q of street.strings) strings.push({z: q.z + STREET, m: q.m});
    for (const [k, z, x] of night.DUELS) { const a = realWarrior(k, null); a.g.position.set(x, 0, z + STREET); a.g.rotation.y = x < 0 ? .7 : -.7; scene.add(a.g); npc[k] = {k, a, r: 2.6}; npcPost[k] = {x, z: z + STREET, r: .5}; circles.push(npcPost[k]); }
    shoot(night.DUELS.map(d => d[0])); resize();
  }
  /* the temple path: the third place, always in warm daylight, dry and quiet */
  function buildTemple() {
    temple = hill.build(real, M); temple.g.position.z = HILL; scene.add(temple.g); for (const r of temple.rects) { r.z0 += HILL; r.z1 += HILL; }
    for (const [k, z, x] of hill.DUELS) { const a = realWarrior(k, null); a.g.position.set(x, hill.height(x, z), z + HILL); a.g.rotation.y = x < 0 ? .5 : x > 0 ? -.5 : 0; scene.add(a.g); npc[k] = {k, a, r: 2.6}; npcPost[k] = {x, z: z + HILL, r: .5}; circles.push(npcPost[k]); }
    items.bell = {k: "bell", o: temple.g, at: [temple.bell[0], temple.bell[1], temple.bell[2] + HILL], r: 2.4, off: true}; shoot(hill.DUELS.map(d => d[0])); resize();
  }
  function pilgrims(n) { const L = walkers[2]; while (L.length < n) { const i = L.length, a = realWarrior(["man3", "lady2", "man1", "lady4", "man2", "lady1"][i % 6], null), d = i % 2 ? 1 : -1, x = d * -.7 + rand(-.3, .3); a.g.position.set(x, 0, HILL - 9 - i * 11); a.g.rotation.y = d > 0 ? 0 : Math.PI; scene.add(a.g); L.push({a, lane: x, x, z: a.g.position.z, r: .28, d, v: a.pace.walk * .7 * rand(.85, .95)}); } L.forEach((f, i) => { f.on = i < n; f.a.g.scale.setScalar(set.size / 100); }); }
  function templeLook(s, q) {
    const l = LIT.temple; scene.environment = air("temple"); scene.environmentIntensity = l.e; sun.color.set(l.sun); sun.intensity = l.i; time = {...time, dir: [15, 22, 3]}; Object.assign(lens.look, real.post.LOOKS.temple, {exposure: .86, contrast: 1.08, sat: .84, vig: .3}); lens.look.exposure *= s.bright / 100; lens.look.sat *= s.color / 100; R.toneMappingExposure = (q === "low" ? 1.15 : 1.7) * lens.look.exposure; real.real.U.uWet.value = 0; pilgrims(q === "low" ? 2 : q === "high" ? 6 : 4);
    const u = epic.u; u.top.value.set(0x8fa2ac); u.mid.value.set(0xd9d6c6); u.low.value.set(0xefe0c0); scene.fog.color.set(0xc4bca6); scene.fog.near = 30; scene.fog.far = 230; lens.air = {fogC: new T.Color(0xb8b09a).multiplyScalar(.8), sunC: new T.Color(0xffdca0).multiplyScalar(.3), sunD: new T.Vector3(15, 22, 3).normalize(), wet: 0, fogD: .0075, ray: .1};
  }
  function people(n) { const L = walkers[1]; while (L.length < n) { const i = L.length, a = realWarrior("city" + (i % 4 + 1), null), d = i % 2 ? 1 : -1, x = d * -1.5 + rand(-.9, .9); a.g.position.set(x, 0, STREET - 4 - i * 5.6); a.g.rotation.y = d > 0 ? 0 : Math.PI; if (i % 3 !== 2) { a.brolly = night.brolly(M, i); a.inner.add(a.brolly); } scene.add(a.g); L.push({a, lane: x, x, z: a.g.position.z, r: a.brolly ? .46 : .28, d, v: a.pace.walk * .7 * rand(.95, 1.1)}); } L.forEach((f, i) => { f.on = i < n; f.a.g.scale.setScalar(set.size / 100); }); }
  function lampsTo(on) { lampAll.forEach((l, i) => { const h = lampHome[i]; if (on) { const [x, y, z, c] = street.lights[i % street.lights.length]; l.position.set(x, y, z + STREET); l.color.set(c).lerp(new T.Color(0xffe2c8), .4); l.distance = 15; l.decay = 1.4; l.intensity = 20; if (l === shopLamp) { l.color.set(0xffd2b8); l.distance = 9; l.intensity = 13; } } else { l.position.copy(h[0]); l.color.copy(h[1]); l.distance = h[3]; l.decay = h[4]; if (l === shopLamp) l.intensity = h[2]; } }); }
  /* always night, always rain, whatever is set for the town; brightness and colour still follow the settings */
  function streetLook(s, q) {
    const l = LIT.street; scene.environment = air("street"); scene.environmentIntensity = l.e; sun.color.set(l.sun); sun.intensity = l.i; Object.assign(lens.look, real.post.LOOKS.city); lens.look.exposure *= s.bright / 100; lens.look.sat *= s.color / 100; R.toneMappingExposure = 1.7 * lens.look.exposure; real.real.U.uWet.value = 1; lampsTo(true); people(q === "low" ? 3 : q === "high" ? 9 : 6);
    const u = epic.u; u.top.value.set(0x05060f); u.mid.value.set(0x1a1638); u.low.value.set(0x4a2a5c); scene.fog.color.set(0x1e1734); scene.fog.near = 12; scene.fog.far = 90; lens.air = {fogC: new T.Color(0x3a2a62).multiplyScalar(.5), sunC: new T.Color(0x9a4a9a).multiplyScalar(.12), sunD: new T.Vector3(.1, .12, -1).normalize(), wet: 1, fogD: .024, ray: 0};
  }

  const ctl = ctl0 || {x: 0, y: 0, yaw: 0, pitch: .32, drag: 0};

  /* ---------- real physics for loose things (Jolt), loaded after the game starts ---------- */
  let phys = null, physState = "off"; const DYN = [];
  async function loadPhys() {
    if (physState !== "off") return; physState = "loading";
    try {
      const J = await (await import("./vendor/jolt.js")).default(); const st = new J.JoltSettings(); st.mMaxWorkerThreads = 0;
      const of = new J.ObjectLayerPairFilterTable(2); of.EnableCollision(0, 1); of.EnableCollision(1, 1); const bp = new J.BroadPhaseLayerInterfaceTable(2, 2); bp.MapObjectToBroadPhaseLayer(0, new J.BroadPhaseLayer(0)); bp.MapObjectToBroadPhaseLayer(1, new J.BroadPhaseLayer(1));
      st.mObjectLayerPairFilter = of; st.mBroadPhaseLayerInterface = bp; st.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(bp, 2, of, 2);
      const jolt = new J.JoltInterface(st); J.destroy(st); const bi = jolt.GetPhysicsSystem().GetBodyInterface();
      const body = (shape, x, y, z, motion, layer, tweak) => { const c = new J.BodyCreationSettings(shape, new J.RVec3(x, y, z), new J.Quat(0, 0, 0, 1), motion, layer); tweak?.(c); const b = bi.CreateBody(c); J.destroy(c); bi.AddBody(b.GetID(), J.EActivation_Activate); return b; };
      const box = (x, y, z) => new J.BoxShape(new J.Vec3(x, y, z), .02);
      body(box(60, 1, 30), 0, -.95, 18.35, J.EMotionType_Static, 0); body(box(60, 1, 30), 0, -.95, -46.6, J.EMotionType_Static, 0);
      for (const r of rects) if (r.h) { const h = r.h / 2; body(box(Math.max(.05, (r.x1 - r.x0) / 2), h, Math.max(.05, (r.z1 - r.z0) / 2)), (r.x0 + r.x1) / 2, h, (r.z0 + r.z1) / 2, J.EMotionType_Static, 0); }
      for (const x of [-13, 13]) body(box(.3, 3, 32), x, 3, -4, J.EMotionType_Static, 0); body(box(14, 3, .3), 0, 3, 27.5, J.EMotionType_Static, 0);
      const pl = body(new J.CapsuleShape(.45, .38), P.x, .85, P.z, J.EMotionType_Kinematic, 1);
      const dyn = (mesh, shape, x, y, z, bounce, mass) => { const b = body(shape, x, y, z, J.EMotionType_Dynamic, 1, c => { c.mRestitution = bounce; c.mFriction = .6; c.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia; c.mMassPropertiesOverride.mMass = mass; c.mAngularDamping = .35; c.mLinearDamping = .12; }); scene.add(mesh); DYN.push({mesh, b, home: [x, y, z], down: 0}); };
      const ball = c => { const b = new Build(); b.sph(.32, c, 0, 0, 0).tor(.322, .03, 0xfff1d6, 0, 0, 0).tor(.322, .03, 0xfff1d6, 0, 0, 0, 1.57); const o = b.mesh(M.std); shy.push(o); return o; };
      const crate = () => { const b = new Build(); b.box(.62, .62, .62, 0xc48c50, 0, 0, 0); for (const s of [-1, 1]) b.box(.66, .1, .66, 0x9a6a38, 0, s * .27, 0); return b.mesh(M.std); };
      const daruma = () => { const b = new Build(); b.sph(.3, 0xd8281f, 0, 0, 0, 1, 1.05, 1).sph(.2, 0xfff1d6, 0, .06, .14, 1, .85, .9).sph(.04, 0x111111, -.08, .1, .31).sph(.04, 0x111111, .08, .1, .31).box(.14, .025, .02, 0x111111, 0, -.02, .325); const o = b.mesh(M.std); shy.push(o); return o; };
      const sp = r => new J.SphereShape(r);
      dyn(ball(0x8a2a20), sp(.32), -1.2, 1, 15, .72, 1.2); dyn(ball(0x33405f), sp(.32), 1.6, 1, 1, .72, 1.2); dyn(ball(0x4a3a2c), sp(.32), 1.4, 1, -21, .72, 1.2);
      for (const [x, y, z] of [[-3.1, .32, 4.4], [-2.42, .32, 4.4], [-2.76, .96, 4.4]]) dyn(crate(), box(.31, .31, .31), x, y, z, .08, 3);
      dyn(daruma(), sp(.3), -2.76, 1.7, 4.4, .3, 1); dyn(daruma(), sp(.3), 1.8, .6, 14.6, .3, 1);
      const pv = new J.RVec3(0, 0, 0), pq = new J.Quat(0, 0, 0, 1), zero = new J.Vec3(0, 0, 0);
      phys = {step(dt) { pv.Set(P.x, P.y + .85, P.z); bi.MoveKinematic(pl.GetID(), pv, pq, Math.max(dt, .008)); jolt.Step(dt, 1);
        for (const d of DYN) { const p = d.b.GetPosition(), q = d.b.GetRotation(); d.mesh.position.set(p.GetX(), p.GetY(), p.GetZ()); d.mesh.quaternion.set(q.GetX(), q.GetY(), q.GetZ(), q.GetW());
          if (p.GetY() < -.5) { if (!d.down) burst(p.GetX(), -.5, p.GetZ(), {n: 24, cols: [0xffffff, 0xbfe6ff], v: 1.6, up: 3, g: 8}); d.down += dt; if (d.down > 1.6) { d.down = 0; pv.Set(...d.home); bi.SetPosition(d.b.GetID(), pv, J.EActivation_Activate); bi.SetLinearVelocity(d.b.GetID(), zero); bi.SetAngularVelocity(d.b.GetID(), zero); } } } },
        kick(x, z) { let n = 0; for (const d of DYN) { const p = d.b.GetPosition(), dx = p.GetX() - x, dz = p.GetZ() - z, l = Math.hypot(dx, dz); if (l < 1.35) { const v = new J.Vec3(dx / l * 5.5, 3.6, dz / l * 5.5); bi.ActivateBody(d.b.GetID()); bi.SetLinearVelocity(d.b.GetID(), v); J.destroy(v); n++; } } return n; }};
      physState = "on"; DYN.forEach(d => d.mesh.visible = set.physics);
    } catch (e) { console.warn("physics unavailable", e); physState = "failed"; }
  }

  /* ---------- settings ---------- */
  let mood = null, wet = false, party = 0, time, W = 1, H = 1, autoQ = slowOnce(), sharp = sharpOnce(), seen = "anime"; const style = () => real ? "real" : set.style === "real" ? seen : seen = set.style;   // Realistic is chosen but still loading: keep the look that is on screen
  const lens = real ? new real.post.Camera2(R) : null, airs = {}; if (lens) Object.assign(lens.look, real.post.LOOKS.street);
  function air(k) { return airs[k] ||= (() => { const e = new T.Scene(), q = LIT[k].env, m = new T.Mesh(new T.SphereGeometry(5), new T.MeshBasicMaterial({color: q[1], side: T.BackSide})), g = new T.PMREMGenerator(R); e.background = new T.Color(q[0]); m.position.y = -5.5; e.add(m); const t = g.fromScene(e, .05).texture; g.dispose(); m.geometry.dispose(); return t; })(); }
  function applyReal(s, q) {   // light, colours and crowd of the Realistic look
    const k = TIMES[mood || s.time] ? mood || s.time : "day", l = LIT[k]; scene.environment = air(k); scene.environmentIntensity = l.e; hemi.intensity = 0; sun.color.set(l.sun); sun.intensity = l.i * (wet ? .4 : 1); sun.shadow.radius = 2.5; R.toneMapping = q === "low" ? T.ACESFilmicToneMapping : T.NoToneMapping; const K = real.epic.SKY[k], thick = s.fog === "thick" ? 1.35 : s.fog === "none" ? .15 : 1; epic.set(k, {season: s.season, wet, q}); real.real.U.uWet.value = wet ? 1 : s.season === "winter" ? 0 : {day: 0, sunset: .3, night: .8}[k];
    Object.assign(lens.look, real.post.LOOKS[k]); lens.look.exposure *= s.bright / 100; lens.look.sat *= s.color / 100; scene.fog.near = 45; scene.fog.far = s.fog === "none" ? 900 : s.fog === "thick" ? 210 : 340; R.toneMappingExposure = 1.7 * lens.look.exposure; lens.air = {fogC: new T.Color(K.fog).multiplyScalar(k === "night" ? .55 : .8), sunC: new T.Color(K.sun).multiplyScalar(wet ? .15 : {day: .5, sunset: .9, night: .2}[k]), sunD: new T.Vector3(...K.dir).normalize(), wet: wet ? 1 : s.season === "winter" ? 0 : {day: .3, sunset: .6, night: .95}[k], fogD: K.mist * thick * (wet ? 1.6 : 1) * .034, ray: wet ? 0 : {day: .1, sunset: .5, night: .26}[k]};
    const white = s.season === "winter"; M.leaf.color.set({spring: 0x6d8248, summer: 0x5f7f3c, autumn: 0x9a5a2c, winter: 0xdfe6ea}[s.season]); M.ground.color.set({spring: 0x8a9060, summer: 0x7f9250, autumn: 0xa08a58, winter: 0xe6ecf0}[s.season]); M.roof.color.set(white ? 0xe8eef2 : 0x6f7378); M.glow.color.setScalar(.3); M.lamp.emissiveIntensity = time.glow * .95; M.paper.emissiveIntensity = time.glow * .85; plights.forEach((p, i) => { p.visible = time.glow > 0 && (q === "high" || i % 2 === 0); p.intensity = time.glow * (q === "high" ? 7 : 11); });
    if (crown) { const n = s.season === "spring" ? "blossom" : s.season === "autumn" ? "leaf" : "pine", t = sprigs[n] ||= real.world.sprig(n), m = crown.material; m.map = crown.customDepthMaterial.map = t; m.color.set({spring: 0xf6bccb, summer: 0xb8d090, autumn: 0xe07838, winter: 0xeaf2f8}[s.season]); m.emissive.copy(m.color).multiplyScalar(s.time === "night" ? .16 : .05); m.emissiveMap = t; m.needsUpdate = true; } crowd(q === "low" ? 2 : q === "high" ? 8 : 4); lift(); if (place === 1) streetLook(s, q); else if (street) lampsTo(false); if (place === 2) templeLook(s, q);
  }
  function apply(key) {
    const s = set, look = style(), night = mood || s.time; time = TIMES[night] || TIMES.day; if (real) time = {...time, dir: real.epic.SKY[night in TIMES ? night : "day"].light || real.epic.SKY.day.dir, fog: real.epic.SKY[night in TIMES ? night : "day"].fog}; const se = SEASON[s.season] || SEASON.spring;
    if (key === "outfit" || key === "hero") { const old = me; me = HERO(); me.carry = old.carry; me.ride = old.ride; me.guard = old.guard; if (carry) take(carry); scene.remove(old.g); scene.add(me.g); }
    sky.material.uniforms.a.value.set(time.a); sky.material.uniforms.b.value.set(time.b); sky.material.uniforms.n.value = time.stars; scene.fog.color.set(time.fog); orb.material.color.set(time.orb); clouds.children.forEach(c => c.material.color.set(time.cloud));
    const br = s.bright / 100; sun.color.set(time.sun); sun.intensity = time.si * br * (wet ? .55 : 1); hemi.color.set(time.hc); hemi.intensity = time.hi * br; { const f = time.stars > .5 ? .16 : time.glow ? .06 : 0; fillF = f; REAL?.cast.FILL.value.setRGB(f * 1.06, f, f * .95); } R.toneMappingExposure = 1;
    M.lamp.emissiveIntensity = time.glow * .8; plights.forEach(l => l.intensity = time.glow * 8); glowWin.forEach(g => g.visible = time.glow > .1);
    M.leaf.color.set(se.leaf); M.ground.color.set(se.ground); M.roof.color.set(se.roof); if (wet) { sky.material.uniforms.a.value.lerp(new T.Color(0x6b7a8c), .7); sky.material.uniforms.b.value.lerp(new T.Color(0xaab6c0), .7); scene.fog.color.lerp(new T.Color(0xaab6c0), .7); }
    const c = new T.Color(); for (let i = 0; i < NP; i++) fall.setColorAt(i, real ? c.set(se.fall[i % 2]).multiplyScalar(s.time === "night" ? .5 : .85) : c.set(se.fall[i % 2])); fall.instanceColor.needsUpdate = true; fall.count = wet ? 0 : Math.round(NP * s.petals / 100); rain.visible = wet;
    mats.forEach(m => { m.gradientMap = RAMP[look] || RAMP.anime; }); const lines = look !== "soft" && s.outline > 0; uLine.value = .009 + .035 * s.outline / 100; lineMat.visible = lines;
    const q = autoQ || s.quality; sun.castShadow = q !== "low" && s.shadows; const sz = q === "high" ? 2048 : 1024; if (sun.shadow.mapSize.x !== sz) { sun.shadow.mapSize.set(sz, sz); sun.shadow.map?.dispose(); sun.shadow.map = null; }
    plights.forEach((l, i) => l.visible = q !== "low" || i % 2 === 0); scene.fog.near = 30; scene.fog.far = s.fog === "none" ? 400 : s.fog === "thick" ? 62 : 150;
    canvas.style.filter = s.color === 100 || real && q !== "low" ? "" : `saturate(${s.color / 100})`; canvas.style.imageRendering = look === "pixel" ? "pixelated" : ""; if (real) applyReal(s, q);
    const sc = s.size / 100; me.g.scale.setScalar(sc * me.big); for (const k in npc) npc[k].a.g.scale.setScalar(sc * npc[k].a.big); for (const f of folk) f.a.g.scale.setScalar(sc);
    DYN.forEach(d => d.mesh.visible = s.physics); if (s.physics) loadPhys(); resize();
  }
  let hurry = 0, pace0 = 0;   // how long the stick has been at the edge, and the speed right now
  let raise = .2, liftTo = 0;   // how far the picture moves up in a duel, so the question box doesn't cover the fighters
  const liftNow = () => liftTo || (W < H ? .2 : .17);
  function resize() { W = root.clientWidth || 1; H = root.clientHeight || 1; const q = autoQ || set.quality, d = devicePixelRatio || 1; R.setPixelRatio(style() === "pixel" ? 170 / Math.min(W, H) : q === "low" ? Math.min(d, 1) : (q === "high" ? Math.min(d, 2) : Math.min(d, 1.5)) * sharp); R.setSize(W, H, false); cam.aspect = W / H; cam.fov = Math.min(95, set.fov * (W < H ? 1.22 : 1)); if (duel) cam.setViewOffset(W, H, W < H ? 0 : 0, H * raise, W, H); else cam.clearViewOffset(); cam.updateProjectionMatrix(); }
  /* where the duel camera stands: far enough back, and turned, so that both fighters fit in the picture even when one is knocked back */
  function duelView() {
    const b = duel.a.big, s = set.size / 100, cz = duel.z + duel.gap / 2, half = Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect) * .94, near = [duel.z + duel.gap + .62 + .6 * s * me.big, .0], far = [duel.z - .62 - .6 * s * b, 0]; let D = (W < H ? 5.1 : 4.3) * (.75 + .25 * b), x, z, a0, a1;
    for (;; D += .15) { x = Math.min(W < H ? 4.2 : 9, Math.sin(.95) * D); z = cz + Math.sqrt(D * D - x * x); a0 = Math.atan2(near[0] - z, -x); a1 = Math.atan2(far[0] - z, -x); let w = a1 - a0; if (w < -Math.PI) w += TAU; if (w > Math.PI) w -= TAU; if (Math.abs(w) / 2 <= half || D > 12) { const m = a0 + w / 2; return {x, y: 1.75 * b, z, lx: x + Math.cos(m) * D, lz: z + Math.sin(m) * D}; } }
  }
  const ro = new ResizeObserver(resize); ro.observe(root);

  /* ---------- walking ---------- */
  function solve(p, r = .36) {
    for (const c of circles) { const dx = p.x - c.x, dz = p.z - c.z, l = Math.hypot(dx, dz), m = r + c.r; if (l < m && l > 1e-4) { p.x = c.x + dx / l * m; p.z = c.z + dz / l * m; } }
    if (!duel) for (const f of place ? walkers[place] : folk) { if (!f.a.g.visible) continue; const dx = p.x - f.x, dz = p.z - f.z, l = Math.hypot(dx, dz), m = (r * .7 + f.r) * set.size / 70 * .85; if (l < m && l > 1e-4) { p.x = f.x + dx / l * m; p.z = f.z + dz / l * m; } }
    for (const q of solid()) { if (q.off) continue; const nx = clamp(p.x, q.x0, q.x1), nz = clamp(p.z, q.z0, q.z1), dx = p.x - nx, dz = p.z - nz, l = Math.hypot(dx, dz); if (l > 1e-6) { if (l < r) { p.x = nx + dx / l * r; p.z = nz + dz / l * r; } } else { const e = [[p.x - q.x0, -1, 0], [q.x1 - p.x, 1, 0], [p.z - q.z0, 0, -1], [q.z1 - p.z, 0, 1]].sort((a, b) => a[0] - b[0])[0]; p.x += e[1] * (e[0] + r); p.z += e[2] * (e[0] + r); } }
    if (place === 2) { p.x = clamp(p.x, -5.9, 13.6); p.z = clamp(p.z, HILL - hill.LEN + .4, HILL + 5.4); return; } if (place) { p.x = clamp(p.x, -5.6, 13.2); p.z = clamp(p.z, STREET - night.LEN + 2.4, STREET + 8); return; } p.x = clamp(p.x, -11.6, 11.6); p.z = clamp(p.z, -35, 26.6);
  }
  const take = i => { if (me.inner) { me.item = i; me.inner.add(i.o); } else { i.o.position.set(0, .14, .52); me.body.add(i.o); } };
  const itemPos = i => { if (i.at) return i.at; const p = i.o.position; return [p.x, p.y, p.z]; };
  /* a tap on a person or thing walks up to it and uses it */
  function tapped(sx, sy) {
    let best = null, bd = 1e9; const test = (e, p, h, w) => { const a = v3.set(p[0], p[1], p[2]).project(cam); if (a.z > 1) return; const x = (a.x + 1) / 2 * W, y0 = (1 - a.y) / 2 * H, b = v3.set(p[0], p[1] + h, p[2]).project(cam), y1 = (1 - b.y) / 2 * H, s = Math.max(26, (y0 - y1) * w), d = Math.hypot(p[0] - cam.position.x, p[2] - cam.position.z); if (Math.abs(sx - x) < s && sy < y0 + 14 && sy > y1 - 22 && d < 34) { const q = Math.abs(sx - x) / s + Math.abs(sy - (y0 + y1) / 2) / (y0 - y1 + 36) * 2 + d * .02 + (e.item ? .35 : 0); if (q < bd) { bd = q; best = e; } } };
    for (const k in npc) if (npc[k].a.g.visible) test({npc: k}, api.pos(k), 1.95 * npc[k].a.big, .3); for (const k in items) { const i = items[k]; if (i.o.visible && i !== carry && !i.off) test({item: k}, itemPos(i), k === "horse" ? 2 : k === "gate" ? 2.6 : .7, k === "gate" ? .6 : .55); }
    return best;
  }
  function nearest(only) {
    let best = null, bd = 9; const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw);
    const test = (e, x, z, r) => { const dx = x - P.x, dz = z - P.z, l = Math.hypot(dx, dz); if (l > r) return; const d = l - (dx * fx + dz * fz) / (l || 1) * .55; if (d < bd) { bd = d; best = e; } };
    for (const k in npc) { const g = npc[k].a.g.position; if (npc[k].a.g.visible && (!only || only.includes(k))) test({npc: k}, g.x, g.z, npc[k].r); }
    if (!only) for (const k in items) { const i = items[k]; if (!i.o.visible || i === carry || i.off) continue; const p = itemPos(i); test({item: k}, p[0], p[2], i.r); }
    return best;
  }
  let near = null, nearK = null, frame = null, stopped = false, last = performance.now(), fps = 60, slowT = 0, steady = false, first = null, cnt = {n: 0, t: 0}, age = 0, camD = 6, fillF = 0, shot = null, shotMe = false; const shotV = new T.Vector3(), shotL = new T.Vector3(), ray = new T.Raycaster(), look = new T.Vector3(), mtx = new T.Matrix4(), qt = new T.Quaternion(), eu = new T.Euler(), v3 = new T.Vector3(), one = new T.Vector3(), size2 = new T.Vector2();
  const lerpA = (a, b, t) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d * t; };
  const api = {
    real: !!real, beaconKey: () => beacon.visible ? beacon.userData.k : null, P, npc, KIND, items, ctl, burst, near: () => near, keeperNear: () => nearK, apply, loadPhys,
    onFrame: f => frame = f,
    pos: k => { if (npc[k]) { const g = npc[k].a.g.position; return [g.x, g.y, g.z]; } if (items[k]) return itemPos(items[k]); return {bridge: [0, .9, -14.1], shrine: [0, .5, -29.6], ramen: [4.05, .8, 7.2]}[k]; },
    walkTo(sx, sy) { const e = tapped(sx, sy); if (e) { const p = api.pos(e.npc || e.item), r = (e.npc ? npc[e.npc].r : items[e.item].r) - .45; if (Math.hypot(p[0] - P.x, p[2] - P.z) <= r) { P.yaw = Math.atan2(p[0] - P.x, p[2] - P.z); api.onReach?.(e); return; } target = {x: p[0], z: p[2], t: 0, r, e}; burst(p[0], p[1] + 1, p[2], {n: 10, v: .8, up: .5, life: .5}); return; } ray.setFromCamera(new T.Vector2(sx / W * 2 - 1, -(sy / H) * 2 + 1), cam); let p = null, h = place === 2 ? P.y : 0; for (let i = 0; i < (place === 2 ? 5 : 1); i++) { p = ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -h), new T.Vector3()); if (!p) break; if (place === 2) h = ground(p.x, p.z); } if (p && Math.hypot(p.x - P.x, p.z - P.z) < 45) { target = {x: p.x, z: p.z, t: 0}; burst(p.x, h + .1, p.z, {n: 10, v: .8, up: .5, life: .5}); } },
    clearTarget() { target = null; }, screen(k) { const p = api.pos(k), a = new T.Vector3(p[0], p[1] + 1.2, p[2]).project(cam); return [(a.x + 1) / 2 * W, (1 - a.y) / 2 * H]; },
    barrier(i, z) { const b = bars[i]; b.w.off = z == null; b.g.visible = z != null; if (z != null) { b.g.position.z = z; b.w.z0 = z - .15; b.w.z1 = z + .15; } },
    boards(list, z) { for (const [k, o] of signs) { delete items[k]; scene.remove(o); o.traverse(x => { x.geometry?.dispose(); if (x.material?.map) { x.material.map.dispose(); x.material.dispose(); } }); } signs.length = 0;
      (list || []).forEach((t, i) => { const o = new T.Group(), b = new Build(), x = (i - (list.length - 1) / 2) * 1.75; b.cyl(.05, .06, 1.5, 0x4a3020, 0, .75, 0).box(1.6, .84, .08, 0x4a3020, 0, 1.75, 0).add(new T.CylinderGeometry(.5, .5, 1.75, 3), 0x7a2418, 0, 2.2, 0, 0, 0, 1.57, .28, 1, .28); o.add(b.mesh(M.std)); for (const s of [-1, 1]) { const l = label(t, {w: 1.45, h: .68, bg: "#e9d3a0", fg: "#201a1c"}); l.position.set(0, 1.75, s * .05); l.rotation.y = s < 0 ? Math.PI : 0; o.add(l); } o.position.set(x, 0, z); scene.add(o); items["w" + i] = {k: "w" + i, o, r: 1.6}; signs.push(["w" + i, o]); burst(x, 1.7, z, {n: 14}); }); },
    clear(z) { for (const k in npc) { const g = npc[k].a.g; if (!KEEPERS.includes(k) && g.visible && Math.abs(g.position.z - z) < 2.6) api.show(k, false); } }, bang(k, on) { bangs[k].visible = on; }, beaconPos: () => beacon.visible ? beacon.position : null,
    pick(k) { api.drop(true); const i = items[k]; carry = i; me.carry = true; scene.remove(i.o); i.rot = i.rot || i.o.rotation.clone(); i.o.rotation.set(0, 0, 0); take(i); },
    drop(home) { if (!carry) return; const i = carry; carry = null; me.carry = false; me.item = null; i.o.removeFromParent(); i.o.scale.setScalar(1); scene.add(i.o); if (i.rot) i.o.rotation.copy(i.rot); if (home) i.o.position.set(...HOME[i.k]); },
    give(who) { if (!carry) return; const i = carry; api.drop(false); const g = npc[who].a.g.position; i.o.position.set(g.x - .7, .02, g.z + .5); i.off = true; burst(g.x, 1.6, g.z); setTimeout(() => { if (stopped) return; i.o.position.set(...HOME[i.k]); i.off = false; }, 4500); },
    carrying: () => carry?.k || null,
    talk(who, on) { if (npc[who]) npc[who].a.talking = on; if (shot && shot.k === who) shot.said = shot.t; },
    /* the camera glides in to the face of the one who is being talked to. stay: a function that says whether it should wait there */
    closeUp(k, stay) { if (!real || !npc[k] || duel || cine || riding || set.talkcam === false) return; if (shot?.k === k && !shot.out) { shot.t = Math.min(shot.t, 1); shot.said = shot.t; shot.stay = stay; return; } shot = {k, a: npc[k].a, t: 0, e: shot?.e || 0, said: 0, stay, yaw: null, drag: ctl.drag}; }, closing: () => shot ? Math.max(.01, shot.e) : 0, wave(who) { (who === "me" ? me : npc[who].a).wave = 1.5; },
    show(who, on) { npc[who].a.g.visible = on; npcPost[who].r = on ? .5 : -9; },
    moveNpc(who, x, z) { const g = npc[who].a.g; g.position.set(x, 0, z); npcPost[who].x = x; npcPost[who].z = z; },
    gate(open, now) { gateTo = open ? 1 : 0; if (now) gateOpen = gateTo; gateWall.off = open; items.gate.off = open; }, arm(on) { armed = me.armed = on; items.katana.o.visible = !on; }, light(on) { flame.visible = on; }, lid(on) { lidTo = on ? 1 : 0; },
    ride(on) { if (on === riding) return; riding = me.ride = on; items.horse.off = on; target = null; if (on) { P.x = horse.g.position.x; P.z = horse.g.position.z; P.yaw = horse.g.rotation.y; horsePost.r = -9; } else { horse.g.position.set(P.x, P.y, P.z); Object.assign(horsePost, {x: P.x, z: P.z, r: .75}); P.x += Math.cos(P.yaw) * 1.2; P.z -= Math.sin(P.yaw) * 1.2; solve(P); } }, gait: () => ({ph: me.ph || 0, jog: me.jog || 0}), riding: () => riding,
    /* a duel: both fighters step into the middle of the street and the camera moves to the side */
    face(k) { const g = npc[k].a.g; target = null; P.yaw = Math.atan2(g.position.x - P.x, g.position.z - P.z); npc[k].a.guard = .4; ctl.yaw = P.yaw + Math.PI + .75; ctl.pitch = .16; ctl.drag = performance.now(); },
    duel(k) { target = null; if (!k) { if (!duel) return; unflash(); unpop(); hold = 0; line = null; slow = null; for (const a of [duel.a, me]) if (a.play) { a.do("none", .01); a.act = null; a.hold = null; } duel.a.act = me.act = null; duel.a.guard = me.guard = 0; duel.a.off = me.off = 0; const [x, z] = duel.at; npcPost[duel.k].x = x; npcPost[duel.k].z = z; npcPost[duel.k].r = .5; duel.a.g.position.set(x, ground(x, z), z); for (const n of duel.hid) npc[n].a.g.visible = true; duel = null; ctl.yaw = 0; ctl.pitch = .32; resize(); return; }
      api.drop(true); api.ride(false); const a = npc[k].a, at = [npcPost[k].x, npcPost[k].z]; duel = {k, a, at, y: place ? ground(0, at[1]) : 0, z: at[1], gap: 1.55 + .5 * a.big, hid: [], t: 0}; npcPost[k].r = -9; for (const n in npc) if (n !== k && npc[n].a.g.visible && Math.abs(npc[n].a.g.position.x) < 4 && Math.abs(npc[n].a.g.position.z - at[1] - 1) < 6) { npc[n].a.g.visible = false; duel.hid.push(n); } a.guard = me.guard = 1; a.act = me.act = null; resize(); },
    /* the other fighter lifts the weapon and waits: the player has a moment to block */
    panel(f) { liftTo = f ? clamp(f / 2, .17, .3) : 0; }, windup() { if (!duel) return; const a = duel.a; duel.held = real ? real.fight.heavy(a.kind) : "slash"; if (real) a.play(duel.held, real.fight.MOVES[duel.held].k[0][0]); else a.do("block", 9); },
    /* one exchange. mine: the player wins it. o: {power, foiled, on(kind, blow)} -> on("done") when both stand ready again */
    strike(mine, last, o = {}) { if (!duel) return; const A = mine ? me : duel.a, B = mine ? duel.a : me, held = mine ? null : duel.held; duel.held = null; const kd = a => real && a.kind;
      if (!real) { const blows = [{t: .21, who: 0, kind: last ? "last" : o.foiled ? "clash" : "big", move: "men"}]; line = {A, B, mine, on: o.on, t: 0, dur: .75, blows, beats: [{t: 0, who: 0, move: "slash"}, ...(o.foiled ? [{t: .1, who: 1, move: "block"}] : [])]}; return; }
      line = {A, B, mine, on: o.on, t: 0, ...real.fight.plan(kd(A), kd(B), o.power ?? 1, {last, foiled: !!o.foiled, held})}; if (held) { const h = line.beats[0], m = real.fight.MOVES[held], skip = m.d * m.k[0][0]; line.t = skip; h.skip = true; A.hold = null; } }, dueling: () => !!duel, faces,
    film(T, done, go) { cine = {t: 0, T, done, go, a: [-7, 23, P.z - 6]}; }, filmAt(t) { if (cine) { cine.t = t; cine.hold = true; } }, skip(now) { if (cine) { cine.t = Math.max(cine.t, cine.T - .6); if (now) { cine = null; resize(); } } }, flame: () => flame.visible, wet: () => wet,
    ramen(on) { bowl.visible = on; }, rain(on) { if (mind) mind.wet = on; else wet = on; apply(); }, mood(m) { if (mind) mind.mood = m; else mood = m; apply(); },
    /* through the gate and back. The first time it builds the street, so loadNight() has to be done */
    place: () => place, go(n) { if (place === n) return; api.drop(true); api.ride(false); target = null; api.beacon(null); const from = place; if (n === 1 && !street) buildStreet(); if (n === 2 && !temple) buildTemple(); if (n) mind ||= {wet, mood}; if (n === 1) { wet = true; mood = "night"; place = 1; items.home = {k: "home", o: street.g, at: [-4.7, 1.2, STREET + 1.6], r: 2.1}; api.warp(-3.4, STREET + 1.6, Math.PI * .8); } else if (n) { wet = false; mood = "day"; place = 2; items.home = {k: "home", o: temple.g, at: [0, 1.2, HILL + 5.2], r: 2.2}; api.warp(0, HILL + 2, Math.PI); } else { ({wet, mood} = mind); mind = null; place = 0; delete items.home; api.warp(from === 2 ? -3.6 : 3.6, 24.2, from === 2 ? Math.PI * .6 : -Math.PI * .6); } age = Math.min(age, 1); slowT = cnt.n = cnt.t = 0; P.y = ground(P.x, P.z); items.street.off = items.temple.off = !!n; if (items.bell) items.bell.off = n !== 2; ctl.pitch = .32; camD = 4; apply(); },
    ringBell() { temple?.ring(); },
    words(list) { street?.ticker(list); }, party(on) { party = on ? 1 : 0; },
    beacon(k) { const p = k && (Array.isArray(k) ? k : api.pos(k)); beacon.visible = !!p; if (p) beacon.position.set(p[0], 4.4 + (place === 2 ? ground(p[0], p[2]) : 0), p[2]); beacon.userData.k = k; }, beaconOn: () => beacon.visible,
    kick: () => phys && set.physics ? phys.kick(P.x, P.z) : 0,
    warp(x, z, yaw) { P.x = x; P.z = z; if (yaw != null) { P.yaw = yaw; ctl.yaw = yaw + Math.PI; } },
    cam, hero: () => me, folk: () => (place ? walkers[place] : folk).filter(f => f.a.g.visible), solids: () => [solid(), circles], spawn: k => { const a = realWarrior(k, null); scene.add(a.g); return a; }, stats: () => ({fps: Math.round(fps), quality: autoQ ? autoQ + " (lowered automatically)" : set.quality, physics: physState, calls: R.info.render.calls, tris: R.info.render.triangles}),
    pause(on) { paused = on; last = performance.now(); },
    stop() { stopped = true; ro.disconnect(); R.setAnimationLoop(null); scene.traverse(o => { o.geometry?.dispose?.(); if (o.material) [].concat(o.material).forEach(m => { m.map?.dispose?.(); m.dispose(); }); o.skeleton?.dispose(); }); if (real) { lens.free(); epic.free(); street?.free(); temple?.free(); Object.values(airs).forEach(t => t.dispose()); for (const t of [...Object.values(real.cast.C.tex), ...Object.values(real.real.A.tex), ...Object.values(sprigs), real.real.U.tD.value, real.real.U.tN.value]) t?.dispose(); real.real.U.uWet.value = 0; } R.dispose(); R.forceContextLoss?.(); canvas.remove(); }
  };
  /* a blow lands, is stopped by steel, or cuts the air */
  function blow(l, b) {
    const A = b.who ? l.B : l.A, B = b.who ? l.A : l.B, mineHit = A === me, big = set.punch, kind = b.kind, last = kind === "last", sc = set.size / 100, s0 = real ? sc : 1, q = real ? real.fight.MOVES[b.move] : {}; l.on?.(kind, b); if (kind === "miss") return;
    const az = A.g.position.z, bz = B.g.position.z, z = kind === "clash" ? (az + bz) / 2 : bz + Math.sign(az - bz) * .22, gy = duel?.y || 0, y = gy + (kind === "clash" ? 1.3 : 1.12) * s0 * (kind === "clash" ? 1 : B.big), dir = big ? mineHit ? -1 : 1 : 0;
    if (kind === "clash") burst(0, y, z, {n: 34, v: 3.6, up: 1.4, g: 8, life: .4, cols: [0xffffff, 0xffe9a8, 0xffb040]}); else burst(0, y, z, {n: last ? 90 : kind === "big" ? 44 : 22, v: last ? 4.5 : 3.2, up: 1, g: 7, life: .5, cols: [0xffffff, 0xffe08a, 0xffa03a], dir});
    if (q.quake) burst(0, gy + .1, z, {n: 60, v: 3.4, up: 1.6, g: 6, life: .7, cols: [0xb8a48c, 0x8a7a68, 0xd8c8b0]}); const small = kind === "hit" || kind === "clash";
    if (set.shake && !calm.matches) shake = last || q.quake ? .34 : small ? .07 : .18; if (big) { if (!small) flashOn(B, last ? 110 : 60); hold = performance.now() + (last ? 140 : small ? 40 : 80); }
    if (!last) { if (!real) B.do(kind === "clash" ? "block" : "hit", .5); return; } B.guard = 0; if (real && !calm.matches) slow = {t: 0}; const my = duel; if (big && l.mine && !real) pop = {a: B, size: B.g.scale.x, t: 0}; else B.do("fall", .6); setTimeout(() => { if (!stopped && duel === my) { if (real) A.play(real.fight.ending(A.kind)); else { A.guard = 0; A.do("win", 1.6); } } }, real ? 1500 : 650);
  }
  let paused = false, slow = null, cine = null; const shy = [];   // shy: toys that step out of the picture during a duel
  function tick() {
    R.info.reset(); const now = performance.now(), raw = Math.min(.25, (now - last) / 1000), dt = Math.min(.05, raw); last = now; if (stopped || document.hidden) return; age += dt; if (raw > 0) fps += (1 / raw - fps) * .04;
    /* step down by itself if the phone can't keep up */
    if (age > 5 && !paused && !steady) { cnt.n++; cnt.t += raw; if (cnt.t > 2.5) { const f = cnt.n / cnt.t; cnt.n = cnt.t = 0; const now = STEPS.findIndex(([q, r]) => q === (autoQ || set.quality) && r === sharp), at = now < 0 ? 0 : now; slowT = f < 45 ? slowT + 1 : 0;
      const go = i => { [autoQ, sharp] = STEPS[i]; try { localStorage["nihongo.village.auto"] = autoQ + "|" + Date.now() + "|" + sharp; } catch {} slowT = 0; age = 3; apply(); resize(); };
      if (slowT > 1) { first ||= {at, f}; if (at < STEPS.length - 1) go(at + 1); else { steady = true; if (first.at < at && first.f >= 25 && f < first.f * 1.2) go(first.at); } } } }   // nothing helped: the screen itself is limited (saving power), so the good picture comes back
    if (slow && (slow.t += raw) > 1.5) slow = null; for (const o of shy) o.visible = !duel && set.physics; const fd = duel && now < hold ? 0 : slow ? dt * (slow.t < 1 ? .22 : .22 + (slow.t - 1) * 1.5) : dt; if (flash && flash.n++ && now > flash.t) unflash();   // only the fighters and the sparks freeze, never the buttons or the clock
    if (line && !duel) line = null; spark.material.size = real && duel ? .12 : .34; if (line) { const l = line; l.t += fd; while (l.beats.length && l.beats[0].t <= l.t) { const b = l.beats.shift(), a = b.who ? l.B : l.A; if (b.skip) continue; if (real) a.play(b.move); else a.do(b.move, .55); if (real && real.fight.MOVES[b.move].hit) l.on?.("swing", b); } while (l.blows.length && l.blows[0].t <= l.t) blow(l, l.blows.shift()); if (l.t > l.dur && !l.beats.length && !l.blows.length) { line = null; l.on?.("done"); } }
    if (pop && !pop.done && fd) { pop.t += dt; const e = Math.min(1, pop.t / .13), g = pop.a.g; g.scale.setScalar(pop.size * (1 + .3 * e * e)); if (e >= 1) { pop.done = true; unflash(); g.visible = false; const b = pop.a.big, p = g.position; petals(p.x, 1.05 * b, p.z, b); burst(p.x, 1.05 * b, p.z, {n: 30, v: 4 * b, up: 1, g: 5, life: .35, cols: [0xffffff, 0xffc3d8]}); if (set.shake && !calm.matches) shake = .2; api.onPop?.(); } }
    if (duel && Math.abs(raise - liftNow()) > .002) { raise += (liftNow() - raise) * (1 - Math.exp(-dt * 7)); cam.setViewOffset(W, H, 0, H * raise, W, H); }
    if (BP.length) petalTick(fd); if (real) { ribs ||= [new real.fight.Ribbon(scene, 0xffd9a0), new real.fight.Ribbon(scene, 0xff8a7a)]; [me, duel?.a].forEach((a, i) => { const m = a?.move && real.fight.MOVES[a.move], p = m ? a.at / a.dur : 0, on = m?.hit && !m.dull && duel && p > m.hit - .22 && p < m.hit + .24; if (on && fd) ribs[i].tick(fd, true, ...a.blade()); else if (!on) ribs[i].tick(fd || dt, false); }); }
    let ix = ctl.x, iy = ctl.y, mag = Math.min(1, Math.hypot(ix, iy)), dirYaw = null, far = mag > .92; if (paused || cine) mag = 0;
    if (duel) { mag = 0; target = null; }
    if (mag > .08) { target = null; dirYaw = Math.atan2(ix, iy) + ctl.yaw; }
    else if (target && !paused) { const dx = target.x - P.x, dz = target.z - P.z; target.t += dt; if (Math.hypot(dx, dz) < (target.r || .25) || target.t > 12) { const e = target.t <= 12 && target.e; target = null; if (e) { P.yaw = Math.atan2(dx, dz); api.onReach?.(e); } } else { dirYaw = Math.atan2(dx, dz); mag = 1; far = Math.hypot(dx, dz) > (hurry > .5 ? 1.6 : 4.5); } } else mag = 0;
    /* a push walks, at the pace of a real person of this size; the stick held right at the edge (or a far goal) breaks into a jog after a moment */
    const sz = clamp(set.size / 70, .85, 1.6) * set.speed / 90; hurry = dirYaw !== null && far && !duel ? Math.min(1, hurry + dt / 1.4) : 0; const goal = dirYaw === null ? 0 : riding ? 7 * set.speed / 90 * mag : hurry >= 1 ? 2.75 * sz : clamp((me.pace?.walk || 1.5) * 1.1, 1.05, 1.6) * .7 * sz * clamp(mag * 1.15, .45, 1); pace0 = riding || goal < pace0 && !goal ? goal : pace0 + (goal - pace0) * (1 - Math.exp(-dt * 6)); const sp0 = pace0; if (dirYaw !== null) { P.yaw = lerpA(P.yaw, dirYaw, 1 - Math.exp(-dt * 14)); P.x += Math.sin(dirYaw) * sp0 * dt; P.z += Math.cos(dirYaw) * sp0 * dt; }
    if (duel) { const m = 1 - Math.exp(-dt * 7); duel.t += dt; P.x += (0 - P.x) * m; P.z += (duel.z + duel.gap - P.z) * m; P.yaw = lerpA(P.yaw, Math.PI, m); const g = duel.a.g; duel.x = (duel.x ?? duel.at[0]) * (1 - m); g.position.set(duel.x, duel.y, duel.z + duel.a.off); g.rotation.y = lerpA(g.rotation.y, 0, m); } else solve(P, riding ? .6 : .36); P.y = place === 2 ? P.y + (ground(P.x, P.z) - P.y) * (1 - Math.exp(-dt * 16)) : ground(P.x, P.z); me.speed = dirYaw !== null ? sp0 : 0; { const h = riding ? horse.tick(dt, me.speed) : 0; if (riding) { horse.g.position.set(P.x, P.y + h, P.z); horse.g.rotation.y = P.yaw; } me.g.position.set(P.x, P.y + (riding ? .8 + h : 0), P.z - (duel ? me.off : 0)); if (riding) me.speed = 0; } me.g.rotation.y = P.yaw; me.tick(fd); if (!riding) horse.tick(dt, 0);
    if (set.follow && mag > .1 && now - ctl.drag > 900) { const b = Math.abs(((P.yaw + Math.PI - ctl.yaw) % TAU + TAU + Math.PI) % TAU - Math.PI); if (b < 2.5) ctl.yaw = lerpA(ctl.yaw, P.yaw + Math.PI, 1 - Math.exp(-dt * 1.3)); }
    for (const k in npc) { const a = npc[k].a, g = a.g.position, d = Math.hypot(g.x - P.x, g.z - P.z); if (!a.g.visible || d > 300) continue; if (d < 6 && !(duel && duel.k === k)) a.g.rotation.y = lerpA(a.g.rotation.y, Math.atan2(P.x - g.x, P.z - g.z), 1 - Math.exp(-dt * 5)); a.tick(duel && duel.k === k ? fd : dt); }
    { const t = now / 1000, r = 1.5, dx = P.x - 5.5, dz = P.z + 19, by = Math.hypot(dog.g.position.x - P.x, dog.g.position.z - P.z) < 2.2; if (!by) { dog.a = (dog.a || 0) + dt * .8; dog.g.position.set(6 + Math.cos(dog.a) * r, dog.real ? 0 : Math.abs(Math.sin(t * 9)) * .06, -18.8 + Math.sin(dog.a) * .75); dog.g.rotation.y = Math.atan2(-Math.sin(dog.a) * r, Math.cos(dog.a) * .75); } else dog.g.rotation.y = lerpA(dog.g.rotation.y, Math.atan2(P.x - dog.g.position.x, P.z - dog.g.position.z), .1); dog.tail.rotation.y = Math.sin(t * (by ? 22 : 9)) * .6; if (dog.real) { const g = dog.g, ax = g.position.x, az = g.position.z; dog.v = by ? 0 : Math.hypot(ax - (dog.lx ?? ax), az - (dog.lz ?? az)) / Math.max(dt, .001); dog.lx = ax; dog.lz = az; dog.real.tick(dt, dog.v / 1.12, by, Math.atan2(Math.sin(Math.atan2(P.x - ax, P.z - az) - g.rotation.y), Math.cos(Math.atan2(P.x - ax, P.z - az) - g.rotation.y))); dog.real.far(cam.position.distanceTo(g.position)); } }
    if (place) { const away = !!duel, two = place === 2, Z0 = two ? HILL : STREET, W2 = walkers[place], side = two ? 1.1 : 3.4; strollers(W2, dt, away, side, Z0 - (two ? 63 : 45), Z0 + (two ? 3 : 4)); see(); for (const f of W2) if (f.a.g.visible) f.a.tick(dt); if (two) temple.tick(dt); else { shopLamp.position.set(P.x + (duel ? 2.6 : Math.sin(ctl.yaw + .7) * 2.4), 3, P.z + (duel ? -duel.gap / 2 : Math.cos(ctl.yaw + .7) * 2.4)); street.tick(dt, P, H * R.getPixelRatio()); } } else if (real) { strollers(folk, dt, !!duel || signs.length > 0 || bars.some(b => b.g.visible), 2.9, -7.4, 24); see(); for (const f of folk) if (f.a.g.visible) f.a.tick(dt); }
    gateOpen += (gateTo - gateOpen) * (1 - Math.exp(-dt * 2.2)); for (const [g, s] of gates) g.rotation.y = s * gateOpen * 1.45; lid.rotation.x += (lidTo * -1.7 - lid.rotation.x) * (1 - Math.exp(-dt * 5)); items.boat.o.position.y = -.72 + Math.sin(now / 700) * .05; items.boat.o.rotation.z = Math.sin(now / 900) * .04;
    if (flame.visible) { flame.children.forEach((f, i) => { f.scale.set(1 + Math.sin(now / 70 + i) * .1, 1 + Math.sin(now / 90 + i * 2) * .18, 1); }); if (api.f % 9 === 0) burst(-2.9, 2, .8, {n: 1, v: .3, up: 1.4, g: -.5, life: 1, cols: [0xffb02e]}); }
    if (phys && set.physics && !paused) phys.step(Math.max(dt, .004));
    /* camera behind the player, pulled in when a wall is in the way */
    const cp = clamp(ctl.pitch, .05, 1.25), want = set.dist, hx = Math.sin(ctl.yaw) * Math.cos(cp), hz = Math.cos(ctl.yaw) * Math.cos(cp), hy = Math.sin(cp), ey = P.y + 1.4 * set.size / 100 + (riding ? .8 : 0); let d = want;
    for (let s = .6; s < want; s += .25) { const x = P.x + hx * s, y = ey + hy * s, z = P.z + hz * s; if (solid().some(r => !r.off && x > r.x0 - .25 && x < r.x1 + .25 && z > r.z0 - .25 && z < r.z1 + .25 && y < r.h + .2) || camWalls.some(r => Math.abs(P.x) < 4 && x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1 && y < r.h && y > (r.y0 ?? -9))) { d = Math.max(.9, s - .3); break; } }
    camD += (d - camD) * (d < camD ? .35 : 1 - Math.exp(-dt * 3)); look.set(P.x, ey + .13 * camD, P.z); cam.position.set(P.x + hx * camD, Math.max(.25 + (place === 2 ? ground(P.x + hx * camD, P.z + hz * camD) : 0), ey + hy * camD), P.z + hz * camD); cam.lookAt(look);
    for (const q of strings) { const v = Math.hypot(q.x == null ? 0 : cam.position.x - q.x, cam.position.z - q.z) > 3; for (const m of q.m) m.visible = v; }
    if (duel) { const e = 1 - Math.pow(1 - Math.min(1, duel.t / .7), 3), b = duel.a.big, v = duelView(); v3.set(v.x, duel.y + v.y, v.z); cam.position.lerp(v3, e); look.lerp(new T.Vector3(v.lx, duel.y + 1.05 * b, v.lz), e);
      if (real) { duel.push = (duel.push || 0) + ((line ? .13 : 0) - (duel.push || 0)) * (1 - Math.exp(-dt * 5)); cam.position.lerp(look, duel.push); const w = Math.sin(duel.t * .22) * .35 * e, k = slow ? Math.sin(Math.min(1, slow.t / 1.5) * Math.PI) : 0; cam.position.z += w; cam.position.y += Math.sin(duel.t * .31) * .08 * e - k * .55; cam.position.lerp(look, k * .24); } cam.lookAt(look); }
    if (shot) {
      const S = shot, A = S.a; S.t += Math.min(raw, .1); if (A.talking || S.stay?.()) S.said = S.t; if (mag > .08 || duel || cine || riding || S.drag !== ctl.drag || !A.g.visible) S.out = true; else if (S.t > 3.2 && S.t - S.said > 1.2 && !S.stay?.()) S.out = true;
      S.e = calm.matches ? (S.out ? 0 : 1) : Math.max(0, Math.min(1, S.e + (S.out ? -raw / .55 : raw / .9))); const e = S.e * S.e * (3 - 2 * S.e);
      (A.K?.head || A.head).getWorldPosition(shotV); const z = set.size / 100, gx = A.g.position.x, gz = A.g.position.z, to = Math.atan2(P.x - gx, P.z - gz), D = 1.2 * z * A.big, hyy = shotV.y + .05 * z * A.big; shotL.set(shotV.x, 0, shotV.z); S.low = (S.low || 0) + ((S.stay?.() ? 1 : 0) - (S.low || 0)) * (1 - Math.exp(-dt * 5)); const flat = H < 480 && W > H; shotL.y = hyy + (flat ? .085 : -.055 - .05 * S.low) * z * A.big;
      if (S.yaw == null) { const free = y => { for (let s = .3; s <= D + .1; s += .1) { const x = gx + Math.sin(y) * s, zz = gz + Math.cos(y) * s; if (solid().some(r => !r.off && !(gx > r.x0 && gx < r.x1 && gz > r.z0 && gz < r.z1) && x > r.x0 - .06 && x < r.x1 + .06 && zz > r.z0 - .06 && zz < r.z1 + .06 && hyy < (r.h ?? 9) + .1)) return false; } return true; }, side = Math.sin(ctl.yaw - to) < 0 ? -1 : 1; S.yaw = [.42 * side, -.42 * side, .15 * side, .8 * side, -.8 * side].map(o => to + o).find(free) ?? null; if (S.yaw == null) { S.out = true; S.yaw = to; S.e = 0; } }
      if (S.e > 0) { if (flat) { shotL.x += Math.cos(S.yaw) * .27 * S.low * z; shotL.z -= Math.sin(S.yaw) * .27 * S.low * z; } v3.set(shotV.x + Math.sin(S.yaw) * D, hyy + (A.kind === "monk" ? -.34 : .03) * z, shotV.z + Math.cos(S.yaw) * D); cam.position.lerp(v3, e); look.lerp(shotL, e); cam.lookAt(look); cam.fov = Math.min(95, set.fov * (W < H ? 1.22 : 1)) * (1 - e) + (W < H ? 36 : 27) * e; cam.updateProjectionMatrix(); }
      { const f = Math.max(fillF, fillF + (.24 - fillF) * e); REAL.cast.FILL.value.setRGB(f * 1.06, f, f * .95); }   // a little light on the face of who is talking
      const hide = e > .45 && Math.hypot(cam.position.x - P.x, cam.position.z - P.z) < 1.1 * z; if (hide !== shotMe) { shotMe = hide; me.g.visible = !hide; }
      if (S.out && S.e <= 0) { shot = null; if (shotMe) { shotMe = false; me.g.visible = true; } REAL.cast.FILL.value.setRGB(fillF * 1.06, fillF, fillF * .95); resize(); }
    }
    if (cine) { if (!cine.hold) cine.t += Math.min(raw, .12); if (cine.go) { cine.go(); cine.go = null; } const u = Math.min(1, cine.t / cine.T), e = u * u * u * (u * (u * 6 - 15) + 10), s = Math.sin(e * Math.PI), A = cine.a; cam.position.set(A[0] + (cam.position.x - A[0]) * e + s * 1.5, A[1] + (cam.position.y - A[1]) * Math.pow(e, .8), A[2] + (cam.position.z - A[2]) * e); look.lerp(v3.set(1.5 - 8 * (1 - e), 21, -130), Math.pow(1 - e, 1.25)); cam.lookAt(look); cam.fov = 38 + (Math.min(95, set.fov * (W < H ? 1.22 : 1)) - 38) * e; cam.updateProjectionMatrix(); if (u >= 1) { const f = cine.done; cine = null; resize(); f?.(); } }
    if (shake > .003) { cam.position.x += rand(-shake, shake) * .5; cam.position.y += rand(-shake, shake) * .4; shake *= Math.exp(-dt * 9); }
    REAL?.cast.EYE.copy(cam.position); const by = place === 2 ? P.y : 0; sun.target.position.set(P.x, by, P.z - 3); sun.position.set(P.x + time.dir[0], by + time.dir[1], P.z - 3 + time.dir[2]); sky.position.copy(cam.position); v3.set(...time.dir).normalize(); orb.position.copy(cam.position).addScaledVector(mood === "night" || set.time === "night" ? v3.set(-.55, .5, -.8).normalize() : set.time === "sunset" ? v3.set(.35, .13, -1).normalize() : v3.set(.7, .75, -.8).normalize(), 220); clouds.rotation.y = now / 9e5; epic?.tick(dt, cam, P, H * R.getPixelRatio());
    { const p = water.geometry.attributes.position, t = now / 900; for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(p.getX(i) * .9 + t) * .06 + Math.sin(p.getZ(i) * 2 - t * 1.4) * .05); p.needsUpdate = true; if (++api.f % 4 === 0) water.geometry.computeVertexNormals(); }
    if (fall.count) { const snow = set.season === "winter", v = snow ? .9 : 1.1; for (let i = 0; i < fall.count; i++) { const o = FP[i]; o.y -= dt * v * o.s; o.r += dt * 2; o.x += Math.sin(o.r + i) * dt * .6 + dt * .35; if (o.y < 0) o.y += 9; const x = P.x + (((o.x - P.x) % 32) + 48) % 32 - 16, z = P.z + (((o.z - P.z) % 32) + 48) % 32 - 16; mtx.compose(v3.set(x, o.y + by, z), qt.setFromEuler(eu.set(o.r, o.r * .7, i)), one.setScalar(o.s)); fall.setMatrixAt(i, mtx); } fall.instanceMatrix.needsUpdate = true; }
    if (wet) { rain.position.set(P.x, -((now / 55) % 11) * .0, P.z); const p = rainG.attributes.position; for (let i = 0; i < NR; i++) { let y = p.getY(i * 2) - dt * 15; if (y < 0) y += 11; p.setY(i * 2, y); p.setY(i * 2 + 1, y + .5); } p.needsUpdate = true; }
    if (party && (party += dt) > 1.55) { party = 1; const c = [[0xff5a5a, 0xffd23f], [0x7fe0ff, 0xffffff], [0xff8fd0, 0xb48cff], [0x8dff9a, 0xfff27a]][rand(0, 4) | 0]; burst(P.x + rand(-13, 13), rand(13, 20), P.z - rand(16, 26), {n: 130, v: 6, up: .6, g: 2.4, life: 2, cols: c}); }
    let any = false; for (let i = 0; i < NS; i++) { const o = S[i]; if (o.l <= 0) continue; any = true; o.l -= fd; if (o.l <= 0) { sp[i * 3 + 1] = -999; continue; } o.vy -= o.g * fd; o.vx *= 1 - fd * .8; o.vz *= 1 - fd * .8; o.x += o.vx * fd; o.y += o.vy * fd; o.z += o.vz * fd; sp[i * 3] = o.x; sp[i * 3 + 1] = o.y; sp[i * 3 + 2] = o.z; const f = Math.min(1, o.l / o.m * 1.6); sc[i * 3] = o.c[0] * f; sc[i * 3 + 1] = o.c[1] * f; sc[i * 3 + 2] = o.c[2] * f; } if (any || api.f % 30 === 0) { sg.attributes.position.needsUpdate = sg.attributes.color.needsUpdate = true; }
    for (const b of bars) if (b.g.visible) b.m.material.opacity = .26 + Math.sin(now / 300) * .08; for (const k in bangs) if (bangs[k].visible) { bangs[k].position.y = 2.75 + Math.sin(now / 250) * .08; bangs[k].lookAt(cam.position); }
    if (beacon.visible) { beacon.material.opacity = (.22 + Math.sin(now / 260) * .1) * (real ? .4 : 1) * (shot ? 1 - shot.e : 1); if (npc[beacon.userData.k] || ["dog", "horse"].includes(beacon.userData.k)) { const p = api.pos(beacon.userData.k); beacon.position.x = p[0]; beacon.position.z = p[2]; } }
    near = duel ? null : nearest(); nearK = duel ? null : nearest(KEEPERS)?.npc || null; marker.visible = !!near; if (near) { const p = api.pos(near.npc || near.item), h = near.npc ? 2.35 * npc[near.npc].a.big * set.size / 100 + (real && KEEPERS.includes(near.npc) ? .5 : 0) : {gate: 1.6, stone: 1.6, dog: 1.6, horse: 2.6, fire: 2.5, boat: 1.6, box: 1.3}[near.item] || (near.item?.[0] === "w" && near.item !== "water" ? 2.6 : .85); marker.position.set(p[0], p[1] + h + Math.sin(now / 180) * .08, p[2]); marker.rotation.y = now / 500; }
    frame?.(dt); if (stopped) return; const q = autoQ || set.quality;
    if (lens && q !== "low") { const z = R.getDrawingBufferSize(size2), aa = q === "high" ? 4 : 2; if (lens.aa !== aa) { lens.aa = aa; lens.w = 0; } lens.size(z.x, z.y, aa); lens.render(scene, cam, camD); } else R.render(scene, cam);
  }
  api.f = 0; ctl.yaw = 0; apply(); R.setAnimationLoop(tick);
  return api;
}
