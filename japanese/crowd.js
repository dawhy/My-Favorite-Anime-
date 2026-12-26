/* Kotoba Samurai, people who walk about: each looks a few steps ahead and picks the way that meets nobody, goes round or waits, and nobody ever stands inside another.
   L: the walkers {x, z, vx, vz, d (1 or -1: which way along the street), lane, v (own pace), r (room they need)}
   things: whoever else is there {x, z, r, vx, vz}, the hero too; side: half the width they may use */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), SIDE = [0, .2, -.2, .45, -.45, .75, -.75], PACE = [1, .6, .25, 0];
export function stroll(L, things, dt, side, size = 1) {
  if (!dt) return; const all = [...L, ...things];
  for (const f of L) {
    f.vx ??= 0; f.vz ??= f.d * f.v; f.goX ??= 0; f.goZ ??= f.d * f.v;
    if ((f.think = (f.think ?? Math.random() * .1) - dt) <= 0) {
      f.think = .1; let best = 1e9; const pref = clamp((f.lane - f.x) * .8, -.4, .4), near = all.filter(o => o !== f && Math.abs(o.z - f.z) < 7 && Math.abs(o.x - f.x) < 4);
      for (const s of PACE) for (const q of SIDE) {
        const vx = (s ? q : q * .7) + (q ? 0 : pref), vz = f.d * f.v * s; let c = Math.abs(vx - pref) * .9 + (1 - s) * 1.1 + Math.abs(vx - f.goX) * .35 + Math.abs(vz - f.goZ) * .25 - vx * f.d * .1;   // when two meet, both keep left, as in Japan
        const ex = Math.abs(f.x + vx * .8) - side; if (ex > 0) c += 1 + ex * 6;
        for (const o of near) { const px = o.x - f.x, pz = o.z - f.z, wx = (o.vx || 0) - vx, wz = (o.vz || 0) - vz, w2 = wx * wx + wz * wz, need = (f.r + o.r) * size + .1, t = w2 > 1e-5 ? clamp(-(px * wx + pz * wz) / w2, 0, 3.2) : 0, m = Math.hypot(px + wx * t, pz + wz * t); if (m < need) c += (.35 + (need - m) / need) * 7 / (.5 + t); }
        if (c < best) { best = c; f.goX = vx; f.goZ = vz; }
      }
    }
    const k = 1 - Math.exp(-dt * 6); f.vx += (f.goX - f.vx) * k; f.vz += (f.goZ - f.vz) * k; f.ox = f.x; f.oz = f.z; f.x = clamp(f.x + f.vx * dt, -side, side); f.z += f.vz * dt;
  }
  /* and if two still touch, they part: never more than a quick side step */
  const most = 2.5 * dt; for (let n = 0; n < 2; n++) for (let i = 0; i < L.length; i++) { const f = L[i]; for (let j = i + 1; j < all.length; j++) { const o = all[j], both = j < L.length, m = (f.r + o.r) * size; let dx = f.x - o.x, dz = f.z - o.z, l = Math.hypot(dx, dz); if (l >= m) continue; if (l < 1e-3) { dx = f.d; dz = 0; l = 1; } const p = Math.min(most, (m - l) / (both ? 2 : 1)); f.x = clamp(f.x + dx / l * p, -side, side); f.z += dz / l * p; if (both) { o.x = clamp(o.x - dx / l * p, -side, side); o.z -= dz / l * p; } } }
  for (const f of L) { f.go = Math.hypot(f.x - f.ox, f.z - f.oz) / dt; }
}
