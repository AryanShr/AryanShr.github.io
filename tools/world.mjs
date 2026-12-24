// The sheet of map paper, one panel per chapter. Each panel is a height function
// cut into paper layers (land.mjs) with paper models standing on it.
import { Kit, rng } from './geo.mjs';
import { land, trail, curve, distTo, fbm, bump, sm, mix, clamp, LINE } from './land.mjs';
import { W, L, T, GUT, CHAPTERS } from '../src/map.js';
const PI = Math.PI, INK = '#1a2238', RED = '#f0442b';

// paper that has not been walked yet is lit by plain daylight (off); `on` is the mood of the chapter
const DAY = { top: [0.86, 0.95, 1.1], bot: [0.42, 0.4, 0.38], front: [0.1, 0.1, 0.1] }, SUN = { dir: [-0.82, 0.92, -0.34], soft: 0.13, on: [1.62, 1.5, 1.32], off: [1.3, 1.26, 1.2] };
const MOOD = {
  day: { env: { on: { top: [0.62, 0.8, 1.1], bot: [0.5, 0.46, 0.42], front: [0.12, 0.12, 0.12] }, off: DAY }, sun: SUN },
  warm: { env: { on: { top: [0.6, 0.66, 0.95], bot: [0.55, 0.42, 0.36], front: [0.12, 0.1, 0.08] }, off: DAY }, sun: { ...SUN, on: [2.05, 1.55, 1.05] } },
};

// ---------- paper props ----------
// a two-sided sheet from rows of points
function sheet(k, rows, c, o = {}) {
  const P = [], N = [], I = [], m = rows[0].length, at = (i, j) => rows[clamp(i, 0, rows.length - 1)][clamp(j, 0, m - 1)];
  for (const s of [1, -1]) { const b = P.length / 3; rows.forEach((r, i) => r.forEach((p, j) => { const a = at(i + 1, j), d = at(i - 1, j), e = at(i, j + 1), f = at(i, j - 1), u = a.map((v, q) => v - d[q]), v = e.map((x, q) => x - f[q]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; P.push(...p.map((x, q) => x + (n[q] / l) * 0.004 * s)); N.push(...n.map((x) => (x / l) * s)); })); for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < m; j++) { const a = b + i * m + j, d = a + 1, e = a + m, f = e + 1; s > 0 ? I.push(a, e, d, d, e, f) : I.push(a, d, e, d, f, e); } }
  const M = k.top.elements, w = (x, y, z, q) => [M[0] * x + M[4] * y + M[8] * z + M[12] * q, M[1] * x + M[5] * y + M[9] * z + M[13] * q, M[2] * x + M[6] * y + M[10] * z + M[14] * q], PP = [], NN = [];
  for (let i = 0; i < P.length; i += 3) { PP.push(...w(P[i], P[i + 1], P[i + 2], 1)); const n = w(N[i], N[i + 1], N[i + 2], 0), l = Math.hypot(...n) || 1; NN.push(n[0] / l, n[1] / l, n[2] / l); }
  k.raw(PP, NN, I, c, o);
}
const on = (k, x, w) => k.land.y(x, w); // height of the paper there
export function palm(k, x, w, h = 2, lean = 0.3, ry = 0, c = ['#0f8f6b', '#2bb37f'], s = 1) {
  k.at(x, on(k, x, w), -w, () => {
    const n = 6, p = (t) => [lean * t * t * h * 0.5, h * t, 0]; for (let i = 0; i < n; i++) { const a = p(i / n), b = p((i + 1) / n); k.lathe(a[0], a[1], 0, [[0.1 - i * 0.008, 0], [0.075 - i * 0.008, b[1] - a[1]]], i % 2 ? '#b98352' : '#a06f45', { seg: 8, rz: -Math.atan2(b[0] - a[0], b[1] - a[1]), tess: 0.4 }); }
    const e = p(1); k.at(e[0], e[1], 0, () => { for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2 + 0.3, len = 1.05 + (i % 3) * 0.12; k.at(0, 0, 0, () => sheet(k, Array.from({ length: 7 }, (_, r) => { const t = r / 6, y = 0.34 * Math.sin(t * 2.0) - t * t * 0.62, b = 0.2 * Math.sin(Math.min(1, t * 1.15 + 0.12) * PI) + 0.015; return [[-b, y - b * 0.55, t * len], [0, y, t * len], [b, y - b * 0.55, t * len]]; }), i % 2 ? c[0] : c[1]), { ry: a }); } k.sph(0.08, -0.06, 0.08, 0.09, '#7a4a2a', { seg: 8 }); k.sph(-0.09, -0.07, 0.02, 0.09, '#8a5632', { seg: 8 }); });
  }, { ry, s });
}
export const rock = (k, x, w, r, c, sd = 1) => { const R = rng(sd * 97 + 3); k.at(x, on(k, x, w) - r * 0.15, -w, () => k.cyl(0, 0, 0, r, r * (0.7 + R() * 0.5), c, { seg: 6, r2: r * 0.62, b: 0.02, tess: 0.3 }), { ry: R() * 3, rz: (R() - 0.5) * 0.3 }); };

// title and frame printed on the white paper between the pictures
function print(k, ch, i) {
  const ink = { font: 'yatra', mat: LINE };
  if (i > 0) { k.print(ch.name, 0, 1.02, 0.62, INK, ink); k.print(`Chapter ${i}`, 0, 1.78, 0.24, RED, { ...ink, font: 'anek' }); }
  for (const s of [-1, 1]) for (let q = 0; q < 10; q++) k.flatRect(s * (W / 2 - 0.3), q * 1.5 + 0.75, 0.1, 1.5, q % 2 ? INK : '#c9d0da');
}

// ---------- the panels: h = height in layers, ramp = paper colours from low to high ----------
const edge = (x, w, sd, x0 = 5.5, a = 2.5, b = L - 0.7) => { const n = fbm(x * 0.45, w * 0.45, sd) * 1.5; return Math.min(sm(0, 1.3, x0 - Math.abs(x) + n), sm(0, 1.3, w - a + n), sm(0, 1.3, b - w + n)); };
const PANELS = {
  beach: () => {
    const k = new Kit('beach', 0.45), walk = curve([[0.4, 2.1], [1.2, 4], [0.2, 6.2], [1.6, 8.4], [0.4, 10.8], [1.0, 13], [0.6, 14.9]]);
    land(k, { W, L, T, ramp: ['#ffffff', '#0a5c6b', '#0f8793', '#2fb0b0', '#8fd9cd', '#ffe3b0', '#ffd08a', '#ffb072', '#ff8f63', '#f4714f', '#dc5641', '#b8433a', '#8f3434'],
      h: (x, w) => { const d = distTo(walk, x, w), m = edge(x, w, 3), sea = mix(1.2, 5, sm(-4.6, -0.4, x + Math.sin(w * 0.8) * 0.8 + fbm(x * 0.5, w * 0.5, 8) * 2)), cliff = sm(1.4, 5, x + fbm(x * 0.4, w * 0.4, 5) * 2.4) * (3.6 + 5 * sm(7, 12.5, w)) + bump(x, w, -2.6, 12.4, 1.8, 1.3, 7.5); let h = sea + cliff + fbm(x * 0.7, w * 0.7, 2) * 1.6; h = mix(Math.max(5, Math.min(h, 5.4)), h, sm(0.55, 1.7, d)); return h * m + (m > 0.02 ? 0.3 : 0); } });
    trail(k, walk);
    // the head of a very old robot, half buried
    k.at(-2.5, on(k, -2.5, 8.4) - 0.5, -8.6, () => {
      const R = (p) => { const n = fbm(p[0] * 2.1, p[2] * 2.1 + p[1] * 1.7, 4); return [0.5 + n * 0.2, 0.115 + n * 0.06, 0.05 + n * 0.02]; };
      k.box(0, 0, 0, 2.9, 2.3, 2.3, R, { r: 0.42, seg: 3, tess: 0.3 }); k.box(0, 0.62, 1.06, 2.3, 1.05, 0.2, '#33211f', { r: 0.1, tess: 0.3 });
      for (const s of [-1, 1]) { k.cyl(s * 0.55, 1.15, 1.2, 0.34, 0.14, '#6d2f23', { rx: PI / 2, seg: 20 }); k.cyl(s * 0.55, 1.15, 1.28, 0.2, 0.08, s > 0 ? '#ffd35a' : '#1c1414', { rx: PI / 2, seg: 16, ...(s > 0 ? { on: [1.2, 0.8, 0.2], off: [0.4, 0.3, 0.1] } : {}) }); k.cyl(s * 1.45, 1.1, 0, 0.36, 0.2, '#7d3324', { rz: -s * PI / 2, seg: 14 }); }
      for (let i = 0; i < 6; i++) k.sph(-1.05 + i * 0.42, 2.08, 0.98, 0.055, '#6d2f23', { seg: 8 }); k.cyl(0.7, 2.25, 0, 0.05, 0.8, '#6d2f23', { rz: -0.35, seg: 8 }); k.sph(0.98, 3.05, 0, 0.13, '#ffb072', { seg: 10 });
    }, { ry: 0.45, rz: 0.2, rx: -0.16 });
    palm(k, 2.7, 4.4, 2.3, 0.5, 0.4); palm(k, 3.4, 5.4, 1.9, 0.35, 2.4); palm(k, -0.9, 11.4, 2.0, 0.4, 2.9); palm(k, 2.7, 11.6, 1.6, 0.4, 1.2);
    for (const [x, w, r, s] of [[-0.9, 4.2, 0.24, 1], [-1.3, 4.7, 0.15, 2], [2.4, 7.2, 0.22, 3], [-0.7, 13, 0.2, 4]]) rock(k, x, w, r, '#d9694a', s);
    return k;
  },
};

export const rooms = CHAPTERS.map((ch, i) => PANELS[ch.id] && { id: ch.id, build: () => { const k = PANELS[ch.id](); print(k, ch, i); return k; }, exposure: 1, ...MOOD[ch.mood ?? 'day'] }).filter(Boolean);
