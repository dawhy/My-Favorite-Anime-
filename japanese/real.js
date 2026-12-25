/* Kotoba Samurai, the realistic look: photo materials, a builder that knows them, and people with real faces, hair, hands and cloth.
   Every surface picks one layer of a shared texture stack, so a whole street is one material. No UVs: textures are projected from the shape itself. */
import * as T from "./vendor/three.min.js";
export const TAU = Math.PI * 2, L = {plain: 0, plaster: 1, red: 2, planks: 3, wood: 4, tiles: 5, dirt: 6, slab: 7, wall: 8, rock: 9, grass: 10, leaves: 11, asphalt: 12, bark: 13, cloth: 14, leather: 15, wave: 16, check: 17, stripe: 18, scale: 19};
const N = 20, SC = [1, .35, .3, .55, .8, .5, .3, .42, .5, .28, .4, .5, .35, .8, 2.2, 1.6, 2.4, 3, 3.2, 3.4], BUMP = [.3, 1.2, 1.6, 1, 1, 1, 1.2, 1.1, 1, 1.3, 1, 1, 1, 1, .7, .8, .6, .6, .6, .5], RG = [1, 1, 1, .95, 1.8, 1.05, 1, .95, 1, 1, 1.1, 1.15, .95, 1.3, 1.1, .8, 1.1, 1.1, 1.1, .5];
export const U = {tD: {value: null}, tN: {value: null}, uS: {value: SC}, uB: {value: BUMP}, uR: {value: RG}, uWet: {value: 0}, uGrime: {value: 1}};
const img = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("missing " + u)); i.src = u; });

/* cloth patterns are drawn here: white ground with ink, tinted by the vertex colour */
const PATTERN = {
  wave: (x, s) => { x.lineWidth = s / 90; const r = s / 8; for (let j = 0; j < 18; j++) for (let i = -1; i < 9; i++) { const cx = (i + (j % 2) / 2) * r * 2 * .5 * 2 + r / 2, cy = j * r * .5; x.fillStyle = "#c9c4ba"; for (const q of [1, .68, .36]) { x.beginPath(); x.arc(cx, cy + r, r * q, Math.PI, TAU); x.fill(); x.strokeStyle = "#5c5a58"; x.stroke(); } } },
  check: (x, s) => { const n = 8, q = s / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { x.fillStyle = (i + j) % 2 ? "#6a6763" : "#d8d3c8"; x.fillRect(i * q, j * q, q, q); } },
  stripe: (x, s) => { for (let i = 0; i < 16; i++) { x.fillStyle = i % 4 === 0 ? "#4c4a48" : "#b9b4aa"; x.fillRect(i * s / 16, 0, s / 40, s); } },
  scale: (x, s) => { const q = s / 8; for (let j = 0; j < 8; j++) for (let i = -1; i < 9; i++) { const g = x.createLinearGradient(0, j * q, 0, (j + 1) * q); g.addColorStop(0, "#efe9dc"); g.addColorStop(1, "#4a4744"); x.fillStyle = g; x.fillRect((i + (j % 2) / 2) * q + 2, j * q, q - 4, q - 3); } }
};
export const A = {parts: null, tex: {}};
export async function load(hi, tell) {
  if (A.parts && A.hi === hi) return; const base = new URL("./world/", import.meta.url).href, h = hi ? "2" : "";
  let n = 0; const step = p => p.then(v => { tell?.(++n / 6); return v; });
  const [d, nr, sk, hr, pr, bin] = await Promise.all([img(base + `tex${h}.webp`), img(base + `nor${h}.webp`), img(base + "skin.webp"), img(base + "hair.webp"), img(base + "props.webp"), fetch(base + "people.bin").then(r => { if (!r.ok) throw new Error("missing people"); return r.arrayBuffer(); })].map(step));
  A.hi = hi; const S = hi ? 1024 : 512, stack = (im, srgb) => {
    const c = document.createElement("canvas"); c.width = c.height = S; const x = c.getContext("2d", {willReadFrequently: true}), data = new Uint8Array(S * S * 4 * N);
    for (let i = 0; i < N; i++) {
      if (i < 16) x.drawImage(im, i % 4 * S, (i >> 2) * S, S, S, 0, 0, S, S);
      else { x.drawImage(im, 14 % 4 * S, (14 >> 2) * S, S, S, 0, 0, S, S); if (srgb) { x.globalCompositeOperation = "source-over"; const p = document.createElement("canvas"); p.width = p.height = S; const px = p.getContext("2d"); px.fillStyle = "#c4beb2"; px.fillRect(0, 0, S, S); PATTERN[Object.keys(L)[i]](px, S); x.globalAlpha = .82; x.drawImage(p, 0, 0); x.globalAlpha = 1; } }
      data.set(x.getImageData(0, 0, S, S).data, i * S * S * 4);
    }
    const t = new T.DataArrayTexture(data, S, S, N); t.format = T.RGBAFormat; t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; };
  U.tD.value = stack(d, true); U.tN.value = stack(nr, false);
  const tx = i => { const t = new T.Texture(i); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t; }; A.tex = {skin: tx(sk), hair: tx(hr), props: tx(pr)};
  const n0 = new DataView(bin).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 4, n0))), o0 = 4 + n0; A.parts = {};
  for (const k in head) { const p = head[k]; let o = o0 + p.o; const P = new Int16Array(bin.slice(o, o + p.n * 8)); o += p.n * 8; const Nn = new Int8Array(bin.slice(o, o + p.n * 4)); o += p.n * 4; const uv = new Uint16Array(bin.slice(o, o + p.n * 4)); o += p.n * 4; const ix = new Uint16Array(bin.slice(o, o + p.i * 2));
    const g = new T.BufferGeometry(), a = new Float32Array(p.n * 3), b = new Float32Array(p.n * 3), u = new Float32Array(p.n * 2); for (let i = 0; i < p.n; i++) { for (let j = 0; j < 3; j++) { a[i * 3 + j] = P[i * 4 + j] / 32767 * p.s; b[i * 3 + j] = Nn[i * 4 + j] / 127; } u[i * 2] = uv[i * 2] / 65535; u[i * 2 + 1] = uv[i * 2 + 1] / 65535; }
    g.setAttribute("position", new T.BufferAttribute(a, 3)); g.setAttribute("normal", new T.BufferAttribute(b, 3)); g.setAttribute("uv", new T.BufferAttribute(u, 2)); g.setIndex(new T.BufferAttribute(ix, 1)); g.userData = p; A.parts[k] = g; }
}

/* ---------- one physically based material for everything that is built ---------- */
export function surface(o = {}, {ground = false} = {}) {
  const m = new T.MeshStandardMaterial({vertexColors: true, roughness: 1, metalness: 0, ...o}); m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.vertexShader = "attribute float lay; varying vec3 vOP; varying vec3 vON; varying float vLay; varying vec3 vWP;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP = position; vON = normal; vLay = lay; vWP = (modelMatrix * vec4(position, 1.)).xyz;");
    s.fragmentShader = `varying vec3 vOP; varying vec3 vON; varying float vLay; varying vec3 vWP; uniform mat3 normalMatrix; uniform highp sampler2DArray tD, tN; uniform float uS[${N}], uB[${N}], uR[${N}], uWet, uGrime; vec3 tT, tB, nT; float wetK;\nfloat h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }\n` + s.fragmentShader
      .replace("#include <color_fragment>", `#include <color_fragment>
        int li = int(vLay + .01); float sw = fract(vLay + .01), sc = uS[li]; vec3 an = abs(vON), dx = dFdx(vOP), dy = dFdy(vOP); vec2 q, qx, qy;
        if (an.y > an.x && an.y > an.z) { q = vOP.xz; qx = dx.xz; qy = dy.xz; tT = vec3(1,0,0); tB = vec3(0,0,1); } else if (an.x > an.z) { q = vOP.zy; qx = dx.zy; qy = dy.zy; tT = vec3(0,0,1); tB = vec3(0,1,0); } else { q = vOP.xy; qx = dx.xy; qy = dy.xy; tT = vec3(1,0,0); tB = vec3(0,1,0); }
        if (sw > .2) { q = q.yx; qx = qx.yx; qy = qy.yx; vec3 t3 = tT; tT = tB; tB = t3; }
        q *= sc; qx *= sc; qy *= sc; vec3 td = textureGrad(tD, vec3(q, float(li)), qx, qy).rgb; nT = textureGrad(tN, vec3(q, float(li)), qx, qy).rgb;
        diffuseColor.rgb *= td * 3.33;
        ${ground ? "{ float big = vn(vWP.xz * .23) * .6 + vn(vWP.xz * .9) * .4; diffuseColor.rgb *= .78 + big * .44; }" : "diffuseColor.rgb *= mix(1., .62 + .38 * smoothstep(-.1, .75, vWP.y + (vn(vWP.xz * 3.) - .5) * .5), uGrime);"}
        wetK = uWet * ${ground ? "(.55 + .45 * smoothstep(.42, .6, vn(vWP.xz * .55) * .7 + vn(vWP.xz * 2.1) * .3))" : "(.35 + .4 * step(.6, vON.y))"}; diffuseColor.rgb *= mix(1., .5, wetK);`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(nT.b * uR[int(vLay + .01)] * roughness, .06, 1.); roughnessFactor = mix(roughnessFactor, .09, wetK * wetK);")
      .replace("#include <normal_fragment_maps>", "{ vec2 b2 = (nT.rg * 2. - 1.) * uB[int(vLay + .01)] * (1. - wetK * .85); normal = normalize(normal + normalMatrix * (tT * b2.x + tB * b2.y)); }"); };
  m.customProgramCacheKey = () => "surface" + ground; return m;
}

/* ---------- builder ---------- */
const TMP = new T.Vector3();
export class Build {
  constructor() { this.g = []; this.l = 0; }
  as(l) { this.l = l; return this; }
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    const g = geo.index ? geo.clone() : (() => { const h = geo.clone(), n = h.attributes.position.count; h.setIndex(Array.from({length: n}, (_, i) => i)); return h; })(); for (const k in g.attributes) if (!["position", "normal"].includes(k)) g.deleteAttribute(k);
    const n = g.attributes.position.count, col = new Float32Array(n * 3), c = new T.Color(color), la = new Float32Array(n).fill(this.l); for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    if (!g.attributes.normal) g.computeVertexNormals(); g.setAttribute("color", new T.BufferAttribute(col, 3)); g.setAttribute("lay", new T.BufferAttribute(la, 1));
    g.applyMatrix4(new T.Matrix4().compose(TMP.set(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz))); this.g.push(g); return this;
  }
  box(w, h, d, c, x, y, z, rx, ry, rz) { return this.add(new T.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz); }
  cyl(r1, r2, h, c, x, y, z, rx, ry, rz, seg = 14) { return this.add(new T.CylinderGeometry(r1, r2, h, seg), c, x, y, z, rx, ry, rz); }
  sph(r, c, x, y, z, sx, sy, sz, seg = 16) { return this.add(new T.SphereGeometry(r, seg, Math.max(6, seg * .7 | 0)), c, x, y, z, 0, 0, 0, sx, sy, sz); }
  cone(r, h, c, x, y, z, rx, ry, rz, seg = 12) { return this.add(new T.ConeGeometry(r, h, seg), c, x, y, z, rx, ry, rz); }
  tor(r, t, c, x, y, z, rx, ry, rz) { return this.add(new T.TorusGeometry(r, t, 8, 22), c, x, y, z, rx, ry, rz); }
  /* a tube through ellipses: [y, rx, rz, cx, cz, pleat]; cloth, sleeves, legs, jars and roofs all come from this */
  loft(R, c, {seg = 20, pleats = 0, cap = false, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, box = 0} = {}) {
    const P = [], I = [], m = R.length; for (const [yy, a, b, cx = 0, cz = 0, pl = 0] of R) for (let i = 0; i <= seg; i++) { const t = i / seg * TAU, f = 1 + pl * Math.cos(t * pleats), k = box ? 1 / Math.pow(Math.abs(Math.cos(t)) ** (2 + box) + Math.abs(Math.sin(t)) ** (2 + box), 1 / (2 + box)) : 1; P.push(cx + Math.sin(t) * a * f * k, yy, cz + Math.cos(t) * b * f * k); }
    const up = R[m - 1][0] > R[0][0]; for (let j = 0; j < m - 1; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + 1, d = a + seg + 1, e = d + 1; up ? I.push(a, b, d, b, e, d) : I.push(a, d, b, b, d, e); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const n = g.attributes.normal; for (let j = 0; j < m; j++) { const a = j * (seg + 1), b = a + seg; TMP.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); for (const q of [a, b]) n.setXYZ(q, TMP.x, TMP.y, TMP.z); }
    this.add(g, c, x, y, z, rx, ry, rz); if (cap) for (const r of [R[0], R[m - 1]]) { const top = (r === R[m - 1]) === up; this.add(new T.CircleGeometry(1, seg), c, x + (r[3] || 0), y + r[0], z + (r[4] || 0), top ? -Math.PI / 2 : Math.PI / 2, 0, 0, r[1], r[2], 1); } return this;
  }
  /* a flat band along points, facing outwards: collars, belts, ropes of cloth */
  band(pts, w, c, out = 0) { const P = [], I = [], up = new T.Vector3(), a = new T.Vector3(), o = new T.Vector3(); pts.forEach((p, i) => { const q = pts[Math.max(0, i - 1)], r = pts[Math.min(pts.length - 1, i + 1)]; a.set(r[0] - q[0], r[1] - q[1], r[2] - q[2]).normalize(); o.set(p[0], 0, p[2] + .02).normalize(); up.crossVectors(o, a).normalize().multiplyScalar(w / 2); P.push(p[0] + up.x + o.x * out, p[1] + up.y, p[2] + up.z + o.z * out, p[0] - up.x + o.x * out, p[1] - up.y, p[2] - up.z + o.z * out); if (i) { const k = i * 2; I.push(k - 2, k - 1, k, k - 1, k + 1, k, k, k - 1, k - 2, k, k + 1, k - 1); } });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setIndex(I.slice()); const nn = []; for (const p of pts) { o.set(p[0], 0, p[2] + .02).normalize(); nn.push(o.x, o.y, o.z, o.x, o.y, o.z); } g.setAttribute("normal", new T.Float32BufferAttribute(nn, 3)); return this.add(g, c); }
  geo() { return T.mergeGeometries(this.g); }
  mesh(mat) { const m = new T.Mesh(this.geo(), mat); m.castShadow = m.receiveShadow = true; this.g = []; return m; }
}
