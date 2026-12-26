/* the great figure in the mountain, carved as a relief: one height for every point (x, y), in units of half a face.
   Only its front is ever seen, so the back does not exist. */
const {sqrt, exp, abs, cos, sin, max, min, log, hypot, PI} = Math;
const G = (d, w) => exp(-(d * d) / (w * w)), st = (a, b, x) => { x = max(0, min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const smax = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return max(a, b) + h * h * k * .25; };
const FLOOR = -.9, egg = (x, y, cx, cy, cz, rx, ry, rz) => { const q = 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2; return q > 0 ? cz + rz * sqrt(q) : FLOOR; };
/* the small curls of the hair, in rows like bricks */
const curl = (x, y) => { const s = .17, r = Math.round(y / (s * .86)), o = r & 1 ? s / 2 : 0, cx = Math.round((x - o) / s) * s + o, d = hypot(x - cx, y - r * s * .86) / (s * .56); return d < 1 ? sqrt(1 - d * d) : 0; };
export function relief(x, y) {
  const m = abs(x);
  // the face: an egg that gets narrower to the chin
  const w = .76 - .1 * st(.05, -1, y), face = egg(x, y, 0, -.02, 0, w, 1.02, .8); let f = face;
  if (face > FLOOR) {
    const brow = .3 - .55 * (m - .3) ** 2 - .12 * st(.16, .02, m);
    f -= .1 * G(m - .31, .2) * G(y - .13, .11);                                         // the hollows of the eyes
    f += .035 * G(y - brow, .035) * st(.03, .1, m) * st(.64, .5, m);                    // brows
    f += .1 * G(m - .31, .15) * G(y - .07, .075);                                       // lowered lids
    f -= .05 * G(y - (.015 + .45 * (m - .31) ** 2), .016) * st(.17, .12, abs(m - .31)); // and where they close
    const nw = .055 + .06 * st(.15, -.2, y), nl = st(.32, .16, y) * st(-.28, -.2, y);
    f += (.07 + .15 * st(.25, -.19, y)) * G(x, nw) * nl + .07 * G(m - .1, .045) * G(y + .2, .05); // the nose
    f += .06 * G(x, .17) * G(y + .43, .035) * (1 - .3 * G(x, .03)) + .06 * G(x, .14) * G(y + .54, .05);   // lips
    f -= .06 * G(y - (-.485 + .5 * x * x), .014) * st(.25, .18, m); f -= .03 * G(m - .25, .04) * G(y + .45, .05);
    f += .05 * G(x, .16) * G(y + .8, .1) + .035 * G(m - .38, .16) * G(y + .28, .2);      // chin and cheeks
    f += .05 * G(hypot(x, y - .43), .035);                                              // the mark on the forehead
  }
  // hair: a cap of curls with the round top of wisdom
  const line = .56 - .5 * st(.3, .72, m), cap = smax(egg(x, y, 0, .42, -.05, .82, .78, .85), egg(x, y, 0, 1.12, -.1, .42, .42, .6), .15);
  if (cap > FLOOR + .1 && y > line) f = max(f, cap + .07 * curl(x, y) * st(line, line + .05, y));
  // long ears
  const ear = egg(x, y, x < 0 ? -.78 : .78, -.2, -.25, .115, .58, .3); if (ear > FLOOR) f = smax(f, ear - .1 * G(m - .79, .035) * G(y + .1, .3), .05);
  // neck with its three rings
  if (y < -.55 && y > -1.75) f = smax(f, egg(x, 0, 0, 0, -.3, .45 + .5 * st(-1.2, -1.75, y) ** 2, 1, .5 - .3 * st(-1.35, -1.75, y)) + .02 * cos((y + 1.2) * 34) * st(-.85, -1, y) * st(-1.5, -1.35, y), .06);
  // shoulders, arms and chest
  let b = smax(egg(x, y, 0, -3.1, -.7, 2.15, 1.65, 1.35), egg(m, y, 1.75, -3.35, -.75, .95, 1.6, 1.25), .5);
  if (b > FLOOR + .25) {
    b += .05 * G(m - .5, .5) * G(y + 2.45, .3);
    // the robe hangs from both shoulders in long curved folds; the chest between stays bare
    const u = (y + 3.25) - .62 * x * x, robe = st(.03, -.03, u);
    b += robe * (.09 + .05 * cos((u + .02) * 13) * st(0, -.15, u) * st(2.2, 1.5, m)) + .05 * G(u, .05);
  }
  else b = FLOOR;
  f = f > FLOOR && b > FLOOR ? smax(f, b, .12) : max(f, b);
  // a ring of light behind the head, worn by the weather
  const r = hypot(x, y - .1); f = max(f, FLOOR + .3 * st(2.02, 1.96, r) + .12 * (G(r - 1.86, .07) + G(r - 1.5, .04)) + (r < 1.8 && r > 1.54 ? .05 * cos(Math.atan2(y - .1, x) * 28) : 0));
  return f;
}
/* as a mesh for three.js: colours are darker where the stone is deep */
export function carving(T, nx = 170, ny = 200) {
  const X = 2.75, Y0 = -4.6, Y1 = 2.2, P = new Float32Array(nx * ny * 3), C = new Float32Array(nx * ny * 3), I = [], h = (i, j) => P[(max(0, min(ny - 1, j)) * nx + max(0, min(nx - 1, i))) * 3 + 2];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = (j * nx + i) * 3, t = i / (nx - 1) * 2 - 1, x = X * (.45 * t + .55 * t * t * t), y = Y0 + (Y1 - Y0) * j / (ny - 1); P[k] = x; P[k + 1] = y; P[k + 2] = relief(x, y); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = (j * nx + i) * 3, z = h(i, j); let o = 0; for (const d of [2, 5]) o += max(0, (h(i - d, j) + h(i + d, j) + h(i, j - d) + h(i, j + d)) / 4 - z) / d; const c = max(.35, 1 - o * 3.2); C[k] = C[k + 1] = C[k + 2] = c; if (i && j) { const a = j * nx + i; if (max(P[k + 2], P[(a - 1) * 3 + 2], P[(a - nx) * 3 + 2]) > FLOOR + .1 || hypot(P[k], P[k + 1] - .1) < 1.9) I.push(a - nx - 1, a - nx, a, a - nx - 1, a, a - 1); } }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("color", new T.BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
