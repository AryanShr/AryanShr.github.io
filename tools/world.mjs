// The sheet of map paper, one panel per chapter. Each panel is a height function
// cut into paper layers (land.mjs) with paper models standing on it.
import { Kit, rng, lin } from './geo.mjs';
import { land, trail, curve, distTo, fbm, bump, sm, mix, clamp, LINE } from './land.mjs';
import { W, L, T, GUT, CHAPTERS } from '../src/map.js';
const PI = Math.PI, INK = '#1a2238', RED = '#f0442b';

// paper that has not been walked yet is lit by plain daylight (off); `on` is the mood of the chapter
const DAY = { top: [0.86, 0.95, 1.1], bot: [0.42, 0.4, 0.38], front: [0.1, 0.1, 0.1] }, SUN = { dir: [-0.82, 0.92, -0.34], soft: 0.13, on: [1.62, 1.5, 1.32], off: [1.3, 1.26, 1.2] };
const MOOD = {
  day: { env: { on: { top: [0.62, 0.8, 1.1], bot: [0.5, 0.46, 0.42], front: [0.12, 0.12, 0.12] }, off: DAY }, sun: SUN },
  night: { env: { on: { top: [0.13, 0.17, 0.42], bot: [0.1, 0.09, 0.2], front: [0.05, 0.05, 0.1] }, off: DAY }, sun: { ...SUN, on: [0.3, 0.36, 0.66] } },
  dusk: { env: { on: { top: [0.5, 0.42, 0.85], bot: [0.5, 0.32, 0.45], front: [0.12, 0.08, 0.1] }, off: DAY }, sun: { ...SUN, on: [1.15, 0.72, 0.62] } },
  storm: { env: { on: { top: [0.5, 0.55, 0.78], bot: [0.3, 0.3, 0.42], front: [0.1, 0.1, 0.14] }, off: DAY }, sun: { ...SUN, soft: 0.3, on: [0.62, 0.64, 0.78] } },
  cold: { env: { on: { top: [0.62, 0.84, 1.15], bot: [0.55, 0.6, 0.68], front: [0.1, 0.1, 0.12] }, off: DAY }, sun: { ...SUN, on: [1.5, 1.42, 1.3] } },
  warm: { env: { on: { top: [0.6, 0.66, 0.95], bot: [0.55, 0.42, 0.36], front: [0.12, 0.1, 0.08] }, off: DAY }, sun: { ...SUN, on: [2.05, 1.55, 1.05] } },
};

// ---------- paper props ----------
const IN = [4, 0], OUT = [4, L]; // every walk enters and leaves its panel here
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
export const rock = (k, x, w, r, c, sd = 1) => { const R = rng(sd * 97 + 3); k.at(x, on(k, x, w) - r * 0.15, -w, () => k.cyl(0, 0, 0, r, r * (0.7 + R() * 0.5), c, { seg: 7, r2: r * 0.62, b: 0.02, tess: 0.12 }), { ry: R() * 3, rz: (R() - 0.5) * 0.3 }); };

// four corners, both sides, enough points for soft light
const quad = (k, a, b, c, d, col, n = 4, o = {}) => sheet(k, Array.from({ length: n + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => { const u = i / n, v = j / n; return [0, 1, 2].map((q) => mix(mix(a[q], b[q], v), mix(d[q], c[q], v), u)); })), col, o);
// tree of stacked paper discs
const disc = (k, x, w, h, r, c, o = {}) => k.at(x, on(k, x, w), -w, () => { const n = o.n ?? 4; k.cyl(0, 0, 0, 0.07, h * 0.5, o.trunk ?? '#7a5232', { seg: 7, tess: 0.3 }); for (let i = 0; i < n; i++) { const t = i / Math.max(1, n - 1); k.cyl((i % 2 ? 0.05 : -0.04) * r, h * 0.36 + (i * h * 0.62) / n, 0.03 * i, r * (i ? 1 - 0.68 * t : 0.84), (h * 0.42) / n, c[i % c.length], { seg: 11, b: 0.02, tess: 0.5 }); } }, { ry: x * 3 + w });
const pine = (k, x, w, h, c, n = 3) => k.at(x, on(k, x, w), -w, () => { k.cyl(0, 0, 0, 0.06, h * 0.3, '#6d4a33', { seg: 6, tess: 0 }); for (let i = 0; i < n; i++) k.lathe(0, h * (0.16 + i * 0.24), 0, [[0, 0], [h * (0.3 - i * 0.07), 0], [0, h * 0.44]], c, { seg: 7, tess: 0.35 }); }, { ry: x * 5 });
const flag = (k, x, w, h, c, s = 1, y = on(k, x, w)) => k.at(x, y, -w, () => { k.cyl(0, 0, 0, 0.035, h, '#fff6ea', { seg: 8, tess: 0.5 }); k.sph(0, h, 0, 0.06, '#ffc94a', { seg: 8 }); sheet(k, Array.from({ length: 5 }, (_, i) => Array.from({ length: 9 }, (_, j) => { const u = j / 8, v = i / 4; return [0.03 + u * 1.1 * s, h - 0.06 - v * 0.62 * s + Math.sin(u * 5) * 0.05 * s - u * 0.05, Math.sin(u * 6.5) * 0.1 * s * u]; })), c); }, { ry: 0.25 });
const tent = (k, x, w, s, c, ry, dark = '#2a1a3a') => k.at(x, on(k, x, w), -w, () => { const a = 1, h = 1.35, d = 1.15; quad(k, [-a, 0, d], [-a, 0, -d], [-0.03, h, -d], [-0.03, h, d], c[0], 5); quad(k, [a, 0, d], [a, 0, -d], [0.03, h, -d], [0.03, h, d], c[1], 5); quad(k, [-a, 0, -d], [a, 0, -d], [0, h, -d], [0, h, -d], c[1]); quad(k, [-a, 0, d + 0.03], [-0.34, 0, d + 0.15], [-0.02, h - 0.04, d + 0.03], [-0.04, h - 0.05, d + 0.03], c[0], 5); quad(k, [a, 0, d + 0.03], [0.34, 0, d + 0.15], [0.02, h - 0.04, d + 0.03], [0.04, h - 0.05, d + 0.03], c[1], 5); k.cyl(0, h - 0.05, 0, 0.03, 0.4, '#fff6ea', { seg: 6 }); }, { ry, s });
const star = (k, x, y, z, r, c, o = {}) => { const p = []; for (let i = 0; i < 10; i++) { const q = i % 2 ? r * 0.44 : r, a = (i / 10) * PI * 2 + PI / 2; p.push([Math.cos(a) * q, Math.sin(a) * q]); } k.poly(p, 0.04, x, y, z, c, { tess: 0, mat: 'glow', on: o.on ?? [1.5, 1.25, 0.7], off: [0.55, 0.56, 0.58], ghost: true, ry: o.ry ?? -0.2, rx: -0.3 }); };
const cloud = (k, x, y, w, s, c = ['#5b6080', '#7b80a0', '#a9aec8']) => k.at(x, y, -w, () => { [[0, 0, 0, 1.1], [-0.95, 0.02, 0.1, 0.72], [0.98, 0.04, -0.1, 0.78], [0.25, 0.3, 0.05, 0.8], [-0.5, 0.28, -0.05, 0.62], [0.1, 0.58, 0, 0.5]].forEach(([a, b, d, r], i) => k.cyl(a, b, d, r, 0.24, c[Math.min(2, i >> 1)], { seg: 18, b: 0.05, tess: 0.5 })); }, { s });
const fire = (k, x, w, on_ = [9, 4.4, 1.3]) => k.at(x, on(k, x, w), -w, () => { for (let i = 0; i < 5; i++) k.box(Math.sin(i * 1.26) * 0.12, 0, Math.cos(i * 1.26) * 0.12, 0.09, 0.42, 0.09, '#6b4427', { r: 0.03, rz: Math.sin(i * 1.26) * 0.6, rx: -Math.cos(i * 1.26) * 0.6, tess: 0 }); for (let i = 0; i < 7; i++) k.sph(Math.sin(i * 0.9) * 0.36, 0.04, Math.cos(i * 0.9) * 0.36, 0.1, '#8d8aa0', { seg: 7 }); k.bulb(0, 0.42, 0, 0.13, on_, [0.4, 0.3, 0.2], { c: '#ffb347', gon: [2.4, 1.3, 0.35], goff: [0.8, 0.6, 0.4] }); });
// a paper hand standing up. fingers = [thumb, index, middle, ring, little] length 0..1
const hand = (k, x, w, s, c, fingers, o = {}) => k.at(x, o.y ?? on(k, x, w), -w, () => { const f = { r: 0.12, seg: 2, tess: 0.4 }; k.box(0, -0.4, 0, 0.62, 0.8, 0.26, c, { r: 0.1, tess: 0.4 }); k.box(0, 0.2, 0, 1.02, 1.0, 0.27, c, { r: 0.13, seg: 2, tess: 0.4 }); [[-0.38, 1.05, 0.12, 0.92], [-0.13, 1.1, 0.04, 1.06], [0.13, 1.08, -0.04, 0.98], [0.38, 1.0, -0.13, 0.76]].forEach(([a, b, r, l], i) => { const q = fingers[i + 1]; k.at(a, b - 0.1, 0, () => k.box(0, 0, 0, 0.23, 0.22 + l * q, 0.24, c, f), { rz: (o.close && i < 2 ? (i ? 0.1 : -0.1) : r) * (o.spread ?? 1) }); }); k.at(-0.42, 0.42, 0, () => k.box(0, 0, 0, 0.25, 0.2 + 0.62 * fingers[0], 0.24, c, f), { rz: 0.85 }); }, { s, ry: o.ry ?? 0, rz: o.rz ?? 0 });

// title and frame printed on the white paper between the pictures
function print(k, ch, i) {
  const ink = { font: 'yatra', mat: LINE };
  const x0 = -W / 2 + 1.0; if (i > 0) { k.print(ch.name, x0, 0.72, 0.6, INK, { ...ink, left: 1 }); k.print(ch.tag ?? `Chapter ${i}`, x0, 1.46, 0.25, RED, { ...ink, font: 'anek', left: 1 }); }
  for (const s of [-1, 1]) for (let q = 0; q < (i === CHAPTERS.length - 1 ? 3 : 10); q++) k.flatRect(s * (W / 2 - 0.3), q * 1.5 + 0.75, 0.1, 1.5, q % 2 ? INK : '#c9d0da');
}

// ---------- the panels: h = height in layers, ramp = paper colours from low to high ----------
const edge = (x, w, sd, x0 = 5.5, a = 2.5, b = L - 0.7) => { const n = fbm(x * 0.45, w * 0.45, sd) * 1.5; return Math.min(sm(0, 1.3, x0 - Math.abs(x) + n), sm(0, 1.3, w - a + n), sm(0, 1.3, b - w + n)); };
const lin2 = (h, k) => lin(h).map((v) => v * k), noiseR = (x, y) => fbm(x, y, 95, 3) * 1.6;
const PANELS = {
  beach: () => {
    const k = new Kit('beach', 0.45), walk = curve([IN, [3.2, 2.6], [1.0, 4.6], [0.3, 6.6], [1.7, 8.7], [0.4, 10.9], [1.4, 13], [3.4, 14.4], OUT]);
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

  camp: () => {
    const k = new Kit('camp', 0.45), walk = curve([[-1.2, 0.2], [-0.6, 3.2], [0.6, 5.4], [-0.2, 7.8], [1.6, 9.6], [1.8, 11.6], [3.4, 14], OUT]);
    land(k, { W, L, T, ramp: ['#ffffff', '#4b63f0', '#8fb2ff', '#fff0bf', '#d9ec8a', '#a5d86a', '#6cc06a', '#3fa06b', '#2c7f66', '#fff3dc', '#ffffff'],
      h: (x, w) => { const d = distTo(walk, x, w), m = edge(x, w, 11, 5.4, 2.7); let h = 4.6 + fbm(x * 0.4, w * 0.4, 12) * 2.4 + bump(x, w, -3.4, 11.4, 1.9, 1.7, 7.5) + bump(x, w, 4.2, 9.6, 1.3, 2.2, 3.4) + bump(x, w, -4.4, 6.6, 1.3, 1.2, 2.4); h = mix(clamp(h, 4.6, 5.4), h, sm(0.5, 1.5, d)); return h * m + (m > 0.02 ? 0.4 : 0); } });
    trail(k, walk); tent(k, 2.9, 6.6, 1.25, ['#ff8a3d', '#ffc42e'], -0.5); fire(k, 0.9, 7.3, [5, 2.4, 0.7]); flag(k, -3.4, 11.4, 2.3, RED, 1.25);
    for (const [x, w, h, c] of [[-3.9, 5.2, 1.7, 0], [-2.9, 6.0, 1.3, 1], [-4.5, 7.4, 1.5, 1], [4.3, 10.6, 1.8, 0], [3.5, 11.6, 1.4, 1], [-1.2, 12.6, 1.5, 0], [-0.4, 13.1, 1.1, 1]]) pine(k, x, w, h, c ? '#2f9a6b' : '#1f7f62');
    k.at(-2.1, on(k, -2.1, 8.6), -8.6, () => { k.box(0, 0, 0, 1.5, 0.08, 0.95, '#a9713f', { r: 0.03 }); for (const [a, b] of [[-0.62, -0.36], [0.62, -0.36], [-0.62, 0.36], [0.62, 0.36]]) k.box(a, -0.55, b, 0.08, 0.6, 0.08, '#7d5230', { r: 0.02 }); quad(k, [-0.55, 0.1, 0.36], [0.5, 0.1, 0.36], [0.5, 0.1, -0.34], [-0.55, 0.1, -0.34], '#ffffff', 3); k.cyl(0.62, 0.17, 0.36, 0.075, 0.72, '#f3f6fb', { rx: -PI / 2, seg: 12 }); k.cyl(-0.3, 0.09, 0.05, 0.1, 0.07, '#ffc94a', { seg: 14 }); }, { ry: 0.5, s: 1.1 });
    k.at(4.0, on(k, 4.0, 4.4), -4.4, () => { k.cyl(0, 0, 0, 0.06, 1.7, '#7d5230', { seg: 8 }); k.box(0.24, 1.25, 0.04, 1.0, 0.3, 0.07, '#ffe2a8', { r: 0.02, rz: 0.06 }); k.box(-0.14, 0.86, 0.04, 0.9, 0.28, 0.07, '#ffc42e', { r: 0.02, rz: -0.05 }); }, { ry: -0.15 });
    return k;
  },
  machine: () => {
    const k = new Kit('machine', 0.45), walk = curve([IN, [3.4, 2.6], [1.9, 4.4], [0.5, 6.2], [0.4, 8.6], [1.4, 10.8], [3.4, 12.8], [4.2, 14.4], OUT]), pit = (x, w) => Math.max(Math.abs(x + 2.75), Math.abs(w - 7.6));
    land(k, { W, L, T, ramp: ['#ffffff', '#1fb5ad', '#8f2f22', '#a93a28', '#c4512f', '#de7440', '#f2a05c', '#fbc887', '#ffe3b4', '#fff1d6'],
      h: (x, w) => { const d = distTo(walk, x, w), m = edge(x, w, 21, 5.6, 2.6), q = pit(x, w); let h = 6 + fbm(x * 0.35, w * 0.35, 23) * 1.6 + bump(x, w, -4.2, 12.6, 1.8, 1.3, 3.6) + bump(x, w, 4.9, 6.2, 0.9, 2.0, 2.6); h = mix(6, h, sm(0.5, 1.4, d) * sm(2.4, 3.1, q)); if (q < 2.35) h = Math.max(1, 6 - Math.floor((2.35 - q) / 0.36 + 0.75)); return h * m + (m > 0.02 ? 0.4 : 0); } });
    trail(k, walk); const S1 = '#e8894f', S2 = '#c9552f', S3 = '#ffd9a0';
    k.at(2.9, on(k, 2.9, 8.4), -8.0, () => { // the great triangle and its two arcs
      for (const z of [-0.42, 0.2]) k.poly([[-2.1, 0], [2.1, 0], [2.1, 3.1]], 0.22, 0, 0, z, S1, { tess: 0.35 }); for (let i = 0; i < 15; i++) k.box(-1.86 + i * 0.27, 0, -0.1, 0.27, 0.1 + i * 0.2, 0.44, i % 2 ? S3 : '#ffcb86', { r: 0.01, tess: 0.4 });
      for (const s of [-1, 1]) { const p = [], n = 16; for (let i = 0; i <= n; i++) { const a = -PI + (i / n) * PI * 0.5 * 1.0; p.push([Math.cos(a) * 1.5, Math.sin(a) * 1.5]); } for (let i = n; i >= 0; i--) { const a = -PI + (i / n) * PI * 0.5; p.push([Math.cos(a) * 1.12, Math.sin(a) * 1.12]); } k.at(1.25, 1.62, s * 0.62 - 0.12, () => { k.poly(p, 0.34, 0, 0, s > 0 ? 0 : -0.2, S2, { tess: 0.3 }); }); }
      k.text('A NOT B', -0.05, 0.16, 0.425, 0.0001, 0.02, S3, { font: 'anek' });
    }, { ry: -0.5 });
    ['A', 'X', 'L', 'PC', 'SW'].forEach((t, i) => k.at(-5.0 + i * 1.08, on(k, -5.0 + i * 1.08, 10.65), -10.65, () => { k.box(0, 0, 0, 0.74, 1.15 + (i % 2) * 0.25, 0.42, S2, { r: 0.05, tess: 0.3 }); k.box(0, 1.12 + (i % 2) * 0.25, 0, 0.9, 0.14, 0.56, S3, { r: 0.03 }); k.text(t, 0, 0.42, 0.205, t.length > 1 ? 0.4 : 0.56, 0.04, S3, { font: 'anek' }); }, { ry: -0.12 }));
    for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; k.at(3.3 + Math.cos(a) * 1.15, on(k, 1.2, 11.6), -12.2 + Math.sin(a) * 1.15, () => k.box(0, 0, 0, 0.24, 1.5, 0.24, i % 2 ? S1 : S2, { r: 0.03 }), { ry: -a }); } k.lathe(3.3, on(k, 1.2, 11.6) + 1.5, -12.2, [[0.95, 0], [1.4, 0], [1.4, 0.2], [0.95, 0.2], [0.95, 0]], S3, { seg: 32, tess: 0.5 });
    for (let i = 0; i < 6; i++) quad(k, [-3.7 + i * 0.34, on(k, 0, 4) + 0.03 + i * 0.012, -3.9], [-3.4 + i * 0.34, on(k, 0, 4) + 0.03 + i * 0.012, -3.9], [-3.35 + i * 0.34, on(k, 0, 4) + 0.05, -4.6], [-3.65 + i * 0.34, on(k, 0, 4) + 0.05, -4.6], i % 2 ? '#fff6ea' : '#ffe3b4', 1);
    return k;
  },
  hands: () => {
    const k = new Kit('hands', 0.45), walk = curve([IN, [3.6, 2.6], [1.6, 4.4], [0.4, 6.4], [0.6, 8.6], [0.2, 11.4], [0.4, 13.2], [3.2, 14.6], OUT]);
    land(k, { W, L, T, ramp: ['#ffffff', '#3a0f2d', '#5a1f3d', '#83284f', '#b23c60', '#dd6468', '#f59a72', '#ffc98c', '#ffe6bd', '#fff5e2'],
      h: (x, w) => { const d = distTo(walk, x, w), m = edge(x, w, 31, 5.6, 2.6), wall = sm(9.4, 11.6, w + Math.abs(x) * 0.12) * (3 + 5.5 * sm(1.1, 3.6, Math.abs(x - 0.3))) + bump(x, w, -4.6, 5.6, 1.3, 1.6, 4) + bump(x, w, 4.7, 7.2, 1.1, 1.8, 3.2); let h = 4 + fbm(x * 0.45, w * 0.45, 33) * 2 + wall; h = mix(4, h, sm(0.7, 1.7, d)); return h * m + (m > 0.02 ? 0.4 : 0); } });
    trail(k, walk); const y0 = 4 * T, C = ['#ffc98c', '#f59a72', '#dd6468', '#b23c60', '#83284f'];
    for (let i = 0; i < 5; i++) { // a tunnel of paper arches, lit from the far end
      const w = 10.0 + i * 0.62, ow = 3.5 - i * 0.34, oh = 3.3 - i * 0.24, o = [], R = rng(40 + i); for (let j = 0; j <= 22; j++) { const u = j / 22, a = PI * (1 - u); o.push([Math.cos(a) * (5.0 + R() * 0.35), Math.max(0, Math.sin(a) ** 0.7 * (4.9 + R() * 0.5))]); }
      const inn = []; for (let j = 0; j <= 18; j++) { const a = PI * (j / 18); inn.push([(Math.cos(a) * ow) / 2 * (1 + 0.05 * Math.sin(j * 2.1)), Math.sin(a) ** 0.62 * oh]); }
      k.poly([...o, ...inn], 0.13, 0.3, y0 - 0.1, -w, C[i], { tess: 0.5, curve: 2 });
      if (i < 2) for (const [x, y, z, s] of [[-2.7, 1.1, 0.2, 0.42], [-3.4, 2.1, -0.3, 0.34], [2.9, 1.0, -0.2, 0.4], [2.3, 3.1, 0.3, 0.33], [3.7, 2.0, 0.4, 0.36], [-1.6, 3.5, -0.15, 0.36]]) { k.az = -(w - 0.17); k.at(0.3 + x * (1 - i * 0.05), y0 + y, 0, () => hand(k, 0, w - 0.17, s, i ? '#ffe6bd' : '#5a1f3d', [1, 1, 1, 1, 1], { y: 0, rz: z }), { s: [1, 1, 1] }); k.az = undefined; }
    }
    k.bulb(0.3, y0 + 1.5, -13.6, 0.3, [16, 8.5, 3.4], [1, 0.9, 0.8], { hidden: true }); k.bulb(0.3, y0 + 1.7, -11.7, 0.2, [5, 2.6, 1.2], [0.3, 0.3, 0.3], { hidden: true });
    hand(k, -2.7, 6.4, 1.35, '#ffc98c', [0.25, 1, 0.12, 0.08, 0.06], { ry: 0.25, rz: 0.06 }); hand(k, 3.2, 8.2, 1.15, '#f59a72', [0.2, 1, 1, 0.08, 0.06], { ry: -0.3, rz: -0.08, close: 1 }); hand(k, -3.9, 8.6, 0.8, '#ffe6bd', [1, 1, 1, 1, 1], { ry: 0.4, rz: 0.1 }); hand(k, 4.2, 4.6, 0.62, '#ffc98c', [1, 1, 1, 1, 1], { ry: -0.2 });
    k.spots = { point: [-2.7, on(k, -2.7, 6.4), -6.4], pinch: [3.2, on(k, 3.2, 8.2), -8.2] };
    return k;
  },
  stars: () => {
    const k = new Kit('stars', 0.45), walk = curve([IN, [3.2, 2.8], [1.2, 4.8], [-0.2, 6.6], [0.8, 8.8], [2.2, 10.8], [2.6, 12.8], [3.6, 14.4], OUT]);
    land(k, { W, L, T, ramp: ['#ffffff', '#161a52', '#20246b', '#2f3290', '#4644b0', '#6259cc', '#8674e0', '#ab96ee', '#cdbdf8', '#e6dcff', '#f7f2ff', '#ffffff'],
      h: (x, w) => { const d = distTo(walk, x, w), m = edge(x, w, 41, 5.6, 2.6), lake = bump(x, w, -3.3, 5.3, 1.7, 1.5, 5, 2); let h = 4 + fbm(x * 0.5, w * 0.5, 43) * 2.2 + bump(x, w, -2.7, 11.2, 2.3, 1.9, 7.6) + bump(x, w, 4.6, 8.4, 1.2, 2.3, 5.2) + bump(x, w, 4.4, 12.6, 1.2, 1.1, 5) - lake; h = mix(4, h, sm(0.6, 1.6, d)); return Math.max(h, 1) * m + (m > 0.02 ? 0.3 : 0); } });
    trail(k, walk);
    k.at(-2.75, on(k, -2.75, 11.2), -11.2, () => { k.cyl(0, 0, 0, 1.02, 0.95, '#f3ecff', { seg: 28, tess: 0.35 }); k.lathe(0, 0.95, 0, [[1.08, 0], [1.08, 0.1], [1.0, 0.42], [0.76, 0.76], [0.4, 0.98], [0, 1.05]], '#a68df0', { seg: 28, smooth: true, tess: 0.4 }); k.box(0, 1.0, 0.62, 0.42, 1.0, 0.72, '#1a1440', { r: 0.06, rx: -0.35 }); k.cyl(0, 1.35, 0.35, 0.2, 1.35, '#ffd35a', { rx: 0.85, r2: 0.27, seg: 18 }); k.box(0, 0.02, 1.0, 0.36, 0.62, 0.08, '#ffd98a', { r: 0.03, mat: 'glow', on: [1.8, 1.2, 0.5], off: [0.5, 0.5, 0.45] }); }, { ry: 0.62 }); k.bulb(-1.7, on(k, -2.75, 11.2) + 0.7, -9.7, 0.12, [7, 4.4, 1.8], [0.2, 0.2, 0.2], { hidden: true });
    const R = rng(77), st = [[-0.6, 3.5, -8.2], [-4.3, 3.0, -6.6], [-2.6, 4.3, -5.6], [1.6, 4.4, -6.4], [3.5, 3.4, -8.6], [2.2, 4.6, -10.4], [-1.4, 5.1, -7.4], [4.4, 4.2, -6.2], [-3.6, 4.7, -8.4], [0.6, 5.2, -9.4], [-4.9, 3.9, -4.6], [2.9, 3.0, -4.8]]; for (const p of st) star(k, ...p, 0.2 + R() * 0.07, '#ffd35a', { ry: -0.2 + R() * 0.4 });
    for (let i = 0; i < 80; i++) star(k, (R() - 0.5) * 11.8, 2.9 + R() * 2.6, -(3.2 + R() * 11), 0.05 + R() * 0.07, '#fff6d8', { ry: -0.2 + R() * 0.5 }); k.spots = { stars: st };
    for (const [x, w, h] of [[-4.6, 7.6, 1.3], [-3.9, 8.2, 1.0], [3.6, 6.2, 1.5], [4.4, 5.6, 1.1], [0.2, 11.4, 1.3], [0.9, 12.2, 1.0], [-1.6, 4.0, 1.1], [1.9, 7.0, 0.9]]) pine(k, x, w, h, '#3d49b8');
    k.at(2.5, on(k, 2.5, 8.0), -8.0, () => { k.cyl(0, 0, 0, 0.16, 0.36, '#ffb347', { seg: 10, mat: 'glow', on: [2.2, 1.3, 0.4], off: [0.6, 0.5, 0.4] }); k.cyl(0, 0.36, 0, 0.2, 0.06, '#2a2f86', { seg: 10 }); }); k.bulb(2.2, on(k, 2.5, 8.0) + 0.6, -7.8, 0.1, [4.6, 2.6, 0.9], [0.2, 0.2, 0.2], { hidden: true });
    return k;
  },
  swamp: () => {
    const k = new Kit('swamp', 0.45), walk = curve([IN, [3.4, 2.6], [1.2, 4.2], [0.2, 6.4], [1.4, 8.8], [0.2, 11], [1.8, 13.2], [3.6, 14.6], OUT]);
    land(k, { W, L, T, ramp: ['#ffffff', '#0b5a55', '#12806a', '#2aa56a', '#72c244', '#b7d332', '#dcea58', '#f6f6a4'],
      h: (x, w) => { const d = distTo(walk, x, w), m = edge(x, w, 51, 5.6, 2.6); let h = 2.4 + fbm(x * 0.55, w * 0.55, 53, 4) * 6.2 + bump(x, w, -4.4, 12.4, 1.5, 1.4, 3); h = mix(4, clamp(h, 1, 7), sm(0.45, 1.2, d)); return h * m + (m > 0.02 ? 0.3 : 0); } });
    trail(k, walk); const G = ['#2f8f3f', '#5fb53a', '#9ccf3a', '#dcea58'];
    const mang = (x, w, h, r, c = G) => { k.at(x, Math.max(on(k, x, w), T), -w, () => { for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2 + x; k.tube([[Math.cos(a) * 0.62, -0.1, Math.sin(a) * 0.62], [Math.cos(a) * 0.42, h * 0.26, Math.sin(a) * 0.42], [0, h * 0.42, 0]], 0.045, '#6b4a34', { bend: 0.3, seg: 6 }); } k.cyl(0, h * 0.36, 0, 0.1, h * 0.32, '#6b4a34', { seg: 8 }); for (let i = 0; i < 4; i++) k.cyl((i % 2 ? 0.14 : -0.12) * r, h * 0.6 + i * 0.2 * r, 0.04 * i, r * (i ? 1.02 - i * 0.24 : 0.82), 0.15 * r, c[i], { seg: 13, b: 0.02, tess: 0.5 }); }); };
    mang(-2.6, 5.0, 2.5, 1.35); mang(-4.0, 8.6, 2.9, 1.3); mang(3.9, 6.6, 2.8, 1.4); mang(-1.9, 12.7, 3.0, 1.25); mang(4.1, 11.2, 2.4, 1.1); mang(-4.6, 3.9, 1.6, 0.8);
    k.at(-1.55, on(k, -1.55, 8.4), -8.4, () => { k.tube([[-1.5, 0, 0.1], [-1.1, 0.75, 0], [0.2, 1.05, 0], [1.5, 1.35, -0.1]], 0.13, '#7a5238', { bend: 0.5, seg: 9 }); }, { ry: 0.25 }); k.spots = { cham: [-1.45, on(k, -1.55, 8.4) + 1.62, -8.4] };
    for (let i = 0; i < 9; i++) { const R = rng(i + 5), x = -5 + R() * 10, w = 3.4 + R() * 10; if (distTo(walk, x, w) < 0.9) continue; k.at(x, on(k, x, w), -w, () => { for (let j = 0; j < 5; j++) quad(k, [-0.05, 0, 0], [0.05, 0, 0], [0.02 + (j - 2) * 0.12, 0.7 + (j % 2) * 0.2, 0.05], [0.0 + (j - 2) * 0.12, 0.7 + (j % 2) * 0.2, 0.05], '#1b7a4a', 1); }); }
    return k;
  },
  ridge: () => {
    const k = new Kit('ridge', 0.45), walk = curve([IN, [3.4, 2.6], [2.2, 4.4], [0.4, 5.6], [-0.8, 7.4], [0.6, 9.2], [2.4, 10.6], [2.6, 12.6], [3.7, 14.4], OUT]);
    const PK = [[-3.7, 5.4, 1.5, 5.5], [-3.2, 9.6, 2.0, 12.5], [-0.9, 11.9, 1.7, 9.5], [4.5, 7.4, 1.25, 7.5], [2.0, 7.4, 0.95, 3.6], [4.6, 11.6, 1.2, 6.5], [0.7, 13.6, 1.0, 5]];
    land(k, { W, L, T, ramp: ['#ffffff', '#2f7ea8', '#55a2c6', '#83c0db', '#add7e8', '#cfe8f2', '#e4f2f8', '#f1f8fb', '#fafdff', '#ffffff'],
      h: (x, w) => { const d = distTo(walk, x, w), m = edge(x, w, 61, 5.6, 2.6); let h = 2.6 + fbm(x * 0.6, w * 0.6, 63) * 1.6; for (const [a, b, r, t] of PK) h = Math.max(h, 2.4 + t * Math.max(0, 1 - Math.hypot(x - a, w - b) / (r * 1.45 + fbm(x * 1.1, w * 1.1, 65) * 0.9)) ** 1.05); h = mix(3, h, sm(0.45, 1.0, d)); return h * m + (m > 0.02 ? 0.4 : 0); } });
    trail(k, walk); const C = [RED, '#ffc42e', '#1f6fb2', '#0b6e4f', '#8a5bd0', '#ff7a59', '#1a2238']; k.spots = { flags: [] };
    PK.forEach(([x, w], i) => { const h = i === 1 ? 2.1 : 1.45; flag(k, x, w, h, C[i], i === 1 ? 1.5 : 1); k.spots.flags.push([x, +(on(k, x, w) + h).toFixed(2), -w]); });
    for (const [x, w, h] of [[3.6, 4.6, 1.2], [4.3, 5.2, 0.9], [-1.4, 5.0, 1.0], [-2.0, 6.6, 1.2], [1.2, 11.4, 0.9], [-4.8, 7.6, 1.1], [-4.4, 12.6, 1.2], [-3.6, 13.2, 0.9], [3.4, 9.2, 1.0]]) pine(k, x, w, h, '#2f7ea8');
    return k;
  },
  river: () => {
    const k = new Kit('river', 0.45), walk = curve([IN, [3.7, 2.6], [2.9, 4.6], [2.3, 6.8], [2.4, 8.6], [1.0, 10.2], [1.6, 12.2], [3.4, 14.2], OUT]), riv = curve([[-5.6, 13.6], [-3.4, 12.6], [-1.4, 11.8], [-1.6, 9.6], [-0.2, 7.8], [-1.0, 5.6], [-3.4, 4.6], [-5.8, 4.2]]);
    land(k, { W, L, T, ramp: ['#ffffff', '#125a9c', '#2f8bd0', '#7fc6ec', '#fff0c4', '#c8e487', '#93d06c', '#5cb865', '#379a62', '#267a58', '#f4fbe8'],
      h: (x, w) => { const d = distTo(walk, x, w), r = distTo(riv, x, w), m = edge(x, w, 71, 5.6, 2.6); let h = 5 + fbm(x * 0.4, w * 0.4, 73) * 2.6 + bump(x, w, -4.3, 8.4, 1.4, 1.5, 4.6) + bump(x, w, 4.7, 11.4, 1.3, 1.8, 4.4) + bump(x, w, 4.9, 5.2, 0.9, 1.4, 2.4); h = mix(5, h, sm(0.5, 1.5, d)); h = mix(1.4, h, sm(0.72, 1.7, r)); return h * m + (m > 0.02 ? 0.4 : 0); } });
    trail(k, walk); k.trailRiver = 1; k.spots = { river: riv.filter((_, i) => i % 6 === 0).map((p) => [+p[0].toFixed(2), +(-p[1]).toFixed(2)]).reverse(), wheels: [[0.72, 1.4, -7.4, 0.3], [-2.35, 1.4, -10.4, 0.2]] };
    const mill = (x, w, s, ry) => k.at(x, on(k, x, w), -w, () => { k.box(0, 0, 0, 1.25, 1.14, 1.1, '#fff3dc', { r: 0.04, tess: 0.16 }); quad(k, [-0.78, 1.12, 0.72], [-0.78, 1.12, -0.72], [-0.03, 1.85, -0.72], [-0.03, 1.85, 0.72], '#e2583e'); quad(k, [0.78, 1.12, 0.72], [0.78, 1.12, -0.72], [0.03, 1.85, -0.72], [0.03, 1.85, 0.72], '#f07a55'); k.poly([[-0.6, 1.15], [0.6, 1.15], [0, 1.78]], 1.06, 0, 0, -0.53, '#fff3dc', { tess: 0.16 }); k.box(0.1, 0.02, 0.55, 0.34, 0.62, 0.05, '#7d5230', { r: 0.02 }); k.box(-0.38, 0.55, 0.55, 0.26, 0.28, 0.05, '#2f8bd0', { r: 0.02 }); }, { s, ry }); mill(1.75, 7.5, 0.85, -0.2); mill(-3.4, 10.6, 0.8, 0.5);
    for (const [x, w, h, r] of [[-4.6, 8.4, 1.7, 0.75], [-3.9, 7.6, 1.3, 0.6], [4.6, 8.6, 1.6, 0.7], [3.9, 9.9, 1.3, 0.6], [4.4, 12.2, 1.7, 0.75], [-0.6, 13.6, 1.3, 0.6], [0.3, 13.2, 1.0, 0.45], [1.0, 4.2, 1.2, 0.55], [0.4, 5.0, 0.9, 0.42], [4.6, 4.3, 1.2, 0.5]]) disc(k, x, w, h, r, ['#2f8f55', '#4fae5a', '#7cc85f', '#b6e07c']);
    return k;
  },
  canyon: () => {
    const k = new Kit('canyon', 0.45), top = 11, walk = curve([IN, [3.5, 2.8], [1.4, 4.2], [0.2, 5.6], [0.2, 11.0], [1.6, 12.6], [3.6, 14.4], OUT]), DECK = top * T;
    const wall = (x) => 6.1 + fbm(x * 0.7, 3.1, 81) * 1.1, far = (x) => 10.5 + fbm(x * 0.7, 9.4, 83) * 1.1;
    const ld = land(k, { W, L, T, ramp: ['#ffffff', '#1f9fb5', '#5a1231', '#7a1c42', '#9c2f58', '#bd476e', '#d96488', '#ec82a0', '#f7a2b2', '#fcbfc0', '#ffd8cc', '#ffe8d8', '#fff4e6', '#ffffff'],
      h: (x, w) => { const m = edge(x, w, 85, 5.6, 2.4), a = wall(x), b = far(x), g = sm(a - 0.5, a + 0.75, w) * sm(b + 0.5, b - 0.75, w), d = distTo(walk, x, w); let h = top + fbm(x * 0.5, w * 0.5, 87) * 1.4 * sm(0.6, 1.4, d) + bump(x, w, -3.8, 4.3, 1.2, 1.0, 2.6) + bump(x, w, -3.4, 12.6, 1.6, 1.0, 3); h = mix(h, 1.2 + fbm(x * 0.8, w * 0.8, 88) * 1.2, g); return Math.max(1, h) * m; } });
    ld.deck = (x, w) => (Math.abs(x - 0.2) < 0.6 && w > 5.5 && w < 11.2 ? DECK + 0.06 - 0.36 * Math.sin((clamp((w - 5.7) / 5.3)) * PI) : 0); trail(k, walk);
    const sag = (u) => DECK + 0.03 - 0.36 * Math.sin(u * PI), n = 26; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; k.box(0.2, sag(u) - 0.05, -mix(5.7, 11, u), 1.05, 0.07, 0.17, i % 2 ? '#a9713f' : '#c48a52', { r: 0.02, tess: 0.6 }); }
    for (const s of [-1, 1]) { const x = 0.2 + s * 0.5, up = (u) => [x, DECK + 0.95 - 0.62 * Math.sin(u * PI), -mix(5.7, 11, u)]; k.tube(Array.from({ length: 11 }, (_, i) => up(i / 10)), 0.035, '#fff4e6', { bend: 0.2, seg: 6 }); for (let i = 1; i < 14; i++) { const u = i / 14, a = up(u); k.cyl(x, sag(u), a[2], 0.014, a[1] - sag(u), '#fff4e6', { seg: 5, tess: 0 }); } for (const w of [5.7, 11]) { k.box(x + s * 0.06, DECK - 0.05, -w, 0.17, 1.25, 0.17, RED, { r: 0.04 }); } }
    for (const [x, w, h] of [[-2.2, 4.4, 1.3], [-1.5, 3.9, 1.0], [3.9, 4.6, 1.2], [-1.9, 12.4, 1.4], [-4.6, 11.9, 1.1], [3.9, 12.4, 1.2], [2.8, 4.0, 0.8]]) k.at(x, on(k, x, w), -w, () => { k.cyl(0, 0, 0, 0.17, h, '#2b9f7d', { b: 0.14, seg: 10 }); for (const s of [-1, 1]) k.tube([[0, h * (0.4 + s * 0.08), 0], [s * 0.34, h * (0.42 + s * 0.08), 0], [s * 0.36, h * (0.78 + s * 0.08), 0]], 0.1, '#2b9f7d', { bend: 0.14, seg: 8 }); k.sph(0, h, 0, 0.1, '#ffc42e', { seg: 8 }); });
    k.spots = { old: Array.from({ length: 60 }, (_, i) => { const u = i / 59, x = 0.9 + 3.7 * Math.sin(u * PI) ** 0.8, w = mix(5.4, 11.3, u); return [+x.toFixed(2), +(Math.max(on(k, x, w), T) + 0.05).toFixed(2), +(-w).toFixed(2)]; }) };
    return k;
  },
  storm: () => {
    const k = new Kit('storm', 0.45), walk = curve([IN, [3.5, 2.6], [2.0, 4.4], [1.0, 6.2], [1.6, 8.2], [0.6, 10.2], [1.4, 12.4], [3.5, 14.4], OUT]), A = [-3.3, 4.6], C = [-1.9, 12.6];
    land(k, { W, L, T, ramp: ['#ffffff', '#20243a', '#303551', '#454b6b', '#5f6688', '#8088a8', '#a6adc6', '#cbd1e1', '#e8ebf3', '#ffffff'],
      h: (x, w) => { const d = distTo(walk, x, w), m = edge(x, w, 91, 5.6, 2.6), rdg = (1 - Math.abs(noiseR(x * 0.42, w * 0.42))) ** 2 * 5.5; let h = 2 + rdg + bump(x, w, 4.6, 8, 1.6, 3.4, 5.4) + bump(x, w, ...A, 1.0, 1.0, 4) + bump(x, w, ...C, 1.2, 1.1, 6) - bump(x, w, -3.4, 8.7, 1.8, 2.2, 5); h = mix(4, Math.max(1, h), sm(0.5, 1.5, d)); return h * m + (m > 0.02 ? 0.4 : 0); } });
    trail(k, walk); const mast = ([x, w], h) => { k.at(x, on(k, x, w), -w, () => { for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.tube([[a * 0.42, 0, b * 0.42], [a * 0.12, h, b * 0.12]], 0.05, '#ffc42e', { seg: 6 }); for (let i = 1; i < 5; i++) { const q = 0.42 - (0.3 * i) / 5; k.box(0, (h * i) / 5, 0, q * 2.1, 0.05, q * 2.1, i % 2 ? '#f0a21c' : '#ffc42e', { r: 0.01 }); } k.box(0, h, 0, 0.5, 0.16, 0.5, RED, { r: 0.04 }); }); return [x, +(on(k, x, w) + h + 0.12).toFixed(2), -w]; }; const a = mast(A, 2.3), b = mast(C, 2.0); k.spots = { cable: [a, b] };
    k.tube([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.45, (a[2] + b[2]) / 2], b], 0.022, '#12151f', { bend: 3.6, seg: 5, step: 0.5 });
    cloud(k, -4.4, 5.3, 9.6, 1.1); cloud(k, -0.9, 6.1, 13.4, 0.85, ['#474c69', '#666c8d', '#979dba']); cloud(k, -4.6, 5.9, 12.6, 0.95, ['#474c69', '#666c8d', '#979dba']); cloud(k, 5.6, 4.9, 10.6, 0.75);
    for (const [x, w, h] of [[3.9, 4.0, 1.1], [3.1, 6.2, 0.9], [-1.2, 4.0, 1.0], [2.9, 10.4, 1.1], [-0.6, 7.4, 0.8], [2.6, 13.4, 0.8]]) pine(k, x, w, h, '#3b4567');
    return k;
  },
  jungle: () => {
    const k = new Kit('jungle', 0.5), walk = curve([IN, [3.6, 2.6], [2.4, 4.2], [0.2, 5.4], [-0.6, 7.4], [1.2, 9.0], [1.4, 11.2], [0.6, 13], [3.2, 14.5], OUT]), R = rng(19), huts = [];
    land(k, { W, L, T, ramp: ['#ffffff', '#07382c', '#0b5a42', '#0f7a52', '#1f9a62', '#58bb67', '#9ad66b', '#d8ee86', '#f7fbc4'],
      h: (x, w) => { const d = distTo(walk, x, w), m = edge(x, w, 101, 5.7, 2.5); let h = 4 + fbm(x * 0.5, w * 0.5, 103) * 3.6 + bump(x, w, -4.2, 11.6, 1.6, 1.8, 3.4) + bump(x, w, 4.6, 7.6, 1.2, 2, 2.8); h = mix(4, clamp(h, 2, 9), sm(0.4, 1.2, d)); return h * m + (m > 0.02 ? 0.4 : 0); } });
    trail(k, walk); const ok = (x, w, r) => distTo(walk, x, w) > 0.55 + r && huts.every((q) => Math.hypot(q[0] - x, q[2] + w) > r + 0.5) && on(k, x, w) > 0;
    for (let t = 0; huts.length < 19 && t < 4000; t++) { const x = (R() - 0.5) * 9.8, w = 3.3 + R() * 10.6; if (distTo(walk, x, w) < 0.62 || huts.some((q) => Math.hypot(q[0] - x, q[2] + w) < 1.35)) continue; huts.push([+x.toFixed(2), +on(k, x, w).toFixed(2), +(-w).toFixed(2)]); } // 19 databases
    for (const [x, y, z] of huts) k.at(x, y, z, () => { k.box(0, 0, 0, 0.5, 0.42, 0.46, '#fff3dc', { r: 0.03, tess: 0.4 }); k.lathe(0, 0.4, 0, [[0, 0], [0.48, 0], [0, 0.46]], '#f2a53c', { seg: 4, tess: 0.3, ry: PI / 4 }); k.box(0, 0.02, 0.23, 0.16, 0.26, 0.03, '#0b5a42', { r: 0.01, tess: 0 }); }, { ry: (x * 7) % 1 });
    const G = [['#0c6b47', '#169058', '#3fb964', '#8bdc78'], ['#0a5a44', '#0f7a52', '#23a062', '#5fc46b'], ['#177a3f', '#35a54c', '#76cb55', '#c4ea74']]; let n = 0;
    for (let t = 0; n < 62 && t < 3000; t++) { const x = (R() - 0.5) * 10.4, w = 3 + R() * 11.4, r = 0.42 + R() * 0.42; if (!ok(x, w, r * 0.72)) continue; disc(k, x, w, 1.0 + R() * 1.3, r, G[n % 3], { n: 3 + (n % 2) }); n++; }
    k.spots = { huts }; return k;
  },
  camp4: () => {
    const k = new Kit('camp4', 0.45), walk = curve([IN, [3.7, 2.6], [2.2, 4.2], [0.6, 5.8], [0.3, 8.0], [1.0, 10.2], [2.2, 12.4], [3.7, 14.4], OUT]);
    land(k, { W, L, T, ramp: ['#ffffff', '#4a2c78', '#6b479f', '#9069c2', '#b793e0', '#d6b9f2', '#ead8fa', '#f8edff', '#ffffff'],
      h: (x, w) => { const d = distTo(walk, x, w), m = edge(x, w, 111, 5.6, 2.6); let h = 4.6 + fbm(x * 0.35, w * 0.35, 113) * 1.4 + bump(x, w, -3.6, 13.0, 2.4, 1.3, 7) + bump(x, w, 4.6, 12.0, 1.3, 1.5, 5) + bump(x, w, -5.2, 8.6, 0.9, 2.6, 3); const c = Math.hypot(x + 0.2, (w - 7.9) * 0.95), tents = Math.min(...[[-3.6, 6.2], [-2.9, 9.7], [3.2, 9.9], [3.7, 6.6]].map((p) => Math.hypot(x - p[0], w - p[1]))); h = mix(5, h, sm(3.0, 4.6, c) * sm(0.5, 1.3, d) * sm(1.5, 2.1, tents)); return h * m + (m > 0.02 ? 0.4 : 0); } });
    trail(k, walk); tent(k, -3.6, 6.2, 0.98, ['#ff7a59', '#ffa07a'], 0.75); tent(k, -2.9, 9.7, 0.98, ['#1f6fb2', '#4b9ad8'], 0.35); tent(k, 3.2, 9.9, 0.98, ['#0b6e4f', '#2b9f6d'], -0.45); tent(k, 3.7, 6.6, 0.98, ['#ffc42e', '#ffdb75'], -0.85);
    fire(k, -0.5, 7.8, [13, 6.2, 1.9]); for (const [x, w] of [[-3.6, 6.2], [-2.9, 9.7], [3.2, 9.9], [3.7, 6.6]]) k.bulb(x * 0.86, on(k, x, w) + 0.5, -(w + (7.8 - w) * 0.34), 0.08, [1.9, 1.1, 0.5], [0.1, 0.1, 0.1], { hidden: true });
    flag(k, -3.6, 13.0, 1.9, RED, 1.2); for (const [x, w, h] of [[-4.7, 11.4, 1.5], [4.7, 11.0, 1.4], [0.0, 13.3, 1.6], [0.7, 13.8, 1.1], [-1.2, 13.4, 1.2], [4.7, 4.6, 1.2], [-4.6, 4.4, 1.3], [-1.6, 3.7, 1.0]]) pine(k, x, w, h, '#5d3d94');
    k.spots = { bots: [[-2.25, -6.3, 0.9], [-1.75, -9.3, 0.5], [1.95, -9.0, -0.7], [3.35, -4.7, -0.7]].map(([x, z, r]) => [x, +on(k, x, -z).toFixed(2), z, r]) }; return k;
  },
  city: () => {
    const k = new Kit('city', 0.5), walk = curve([IN, [3.8, 2.6], [2.2, 4.0], [0.6, 5.2], [0.4, 7.4], [1.2, 9.6], [2.6, 11.4], [3.0, 13.2], [3.8, 14.6], OUT]), R = rng(5);
    land(k, { W, L, T, ramp: ['#ffffff', '#0a2a55', '#123d72', '#1c5592', '#2c6fae', '#4c8dc8', '#7eb1de', '#b8d6f0'],
      h: (x, w) => { const d = distTo(walk, x, w), m = edge(x, w, 121, 5.6, 2.6), sea = sm(-1.2, -2.6, x + (w - 6) * 0.25 + fbm(x * 0.6, w * 0.6, 123) * 1.2) * sm(9.2, 7.4, w); let h = mix(4, 1.2, sea) + sm(8, 13, w) * 1.6 * sm(0.6, 2, d) + fbm(x * 0.4, w * 0.4, 125) * 0.9; h = mix(4, h, sm(0.5, 1.2, d)); return Math.max(1, h) * m + (m > 0.02 ? 0.3 : 0); } });
    trail(k, walk); const C = ['#1d3f78', '#27508f', '#16335f', '#335fa3', '#5b3f8f', '#2a6a86'], LIT = ['#ffd98a', '#ffc45a', '#fff0c4', '#8fe3ff'];
    const tower = (x, w, a, h, i) => k.at(x, on(k, x, w), -w, () => { const c = C[i % C.length]; k.box(0, 0, 0, a, h, a * 0.86, c, { r: 0.03, tess: 0.55 }); k.box(0, h, 0, a * 0.7, 0.12, a * 0.6, '#4c78bd', { r: 0.02 }); if (i % 3 === 0) k.cyl(0, h + 0.1, 0, 0.02, 0.6, '#cfe0ff', { seg: 5, tess: 0 }); const nx = Math.max(2, Math.round(a / 0.2)), ny = Math.floor(h / 0.24) - 1; for (const f of [0, 1]) for (let r = 0; r < ny; r++) for (let q = 0; q < nx; q++) { if (R() < 0.42) continue; const u = ((q + 0.5) / nx - 0.5) * a * 0.9, y = 0.2 + r * 0.24, g = LIT[Math.floor(R() * 4)], b = f ? 0.86 : 1; k.at(0, 0, 0, () => k.grid([u * b - 0.05, y, (f ? a : a * 0.86) / 2 + 0.006], [0.1, 0, 0], [0, 0.13, 0], 1, g, { mat: 'glow', on: lin2(g, 1.5), off: [0.5, 0.52, 0.55], ghost: true }), { ry: f ? -PI / 2 : 0 }); } }, { ry: -0.06 + (i % 3) * 0.05 });
    let i = 0; for (const [x, w, a, h] of [[-0.8, 9.6, 0.95, 2.6], [-2.1, 10.4, 1.1, 3.6], [-3.5, 10.2, 0.95, 2.4], [-4.5, 11.3, 0.8, 3.0], [-3.0, 12.2, 1.05, 4.2], [-1.5, 12.0, 0.95, 3.2], [-0.3, 11.5, 0.85, 2.2], [0.7, 12.8, 0.95, 3.4], [-0.7, 13.5, 0.8, 2.4], [4.3, 9.4, 0.95, 2.8], [4.6, 7.7, 0.8, 2.0], [3.2, 7.4, 0.85, 1.5], [4.4, 11.4, 0.95, 3.4], [4.4, 5.8, 0.7, 1.3], [1.6, 13.6, 0.7, 2.0]]) tower(x, w, a, h, i++);
    k.at(-4.0, on(k, -4.0, 5.2), -5.2, () => { k.cyl(0, 0, 0, 0.62, 0.3, '#16335f', { seg: 14 }); for (let q = 0; q < 4; q++) k.cyl(0, 0.3 + q * 0.52, 0, 0.4 - q * 0.055, 0.52, q % 2 ? RED : '#fff6ea', { r2: 0.345 - q * 0.055, b: 0.005, seg: 18, tess: 0.3 }); k.cyl(0, 2.38, 0, 0.3, 0.06, '#16335f', { seg: 16 }); k.cyl(0, 2.44, 0, 0.16, 0.34, '#fff0c4', { seg: 14, mat: 'glow', on: [3, 2.4, 1.3], off: [0.8, 0.8, 0.7] }); k.lathe(0, 2.78, 0, [[0, 0], [0.26, 0], [0, 0.3]], RED, { seg: 16 }); }); k.bulb(-4.0, on(k, -4.0, 5.2) + 2.6, -5.2, 0.16, [6, 4.6, 2.2], [0.2, 0.2, 0.2], { hidden: true });
    for (let q = 0; q < 9; q++) { const [x, z] = [mix(2.9, 0.9, q / 8) + (q % 2 ? 0.72 : -0.72), 3.6 + q * 1.05], y = on(k, x, z); k.cyl(x, y, -z, 0.025, 0.7, '#9fc0ea', { seg: 5, tess: 0 }); k.sph(x, y + 0.75, -z, 0.075, '#ffe2a0', { seg: 8, mat: 'glow', on: [2.4, 1.7, 0.8], off: [0.6, 0.6, 0.55], ghost: true }); if (q % 2 === 0) k.bulb(x, y + 0.75, -z, 0.06, [3.4, 2.3, 1.0], [0.1, 0.1, 0.1], { hidden: true }); }
    k.spots = { light: [-4.0, +(on(k, -4.0, 5.2) + 2.6).toFixed(2), -5.2] }; return k;
  },
  bench: () => { // the robot is taken apart here; the site floats its parts above the round table
    const k = new Kit('bench', 0.45), walk = curve([IN, [3.6, 2.6], [2.9, 4.4], [2.6, 6.4], [3.1, 8.8], [2.9, 11.4], [3.4, 13.4], [3.9, 14.6], OUT]), C = [-1.1, 7.9];
    land(k, { W, L, T, ramp: ['#ffffff', '#8a3f06', '#b8590a', '#dd7711', '#f79d1e', '#ffbb4d', '#ffd489', '#ffe8bd', '#fff6e2'],
      h: (x, w) => { const d = distTo(walk, x, w), m = edge(x, w, 131, 5.6, 2.6), c = Math.hypot(x - C[0], w - C[1]); let h = 3.6 + fbm(x * 0.4, w * 0.4, 133) * 1.8 + bump(x, w, -4.4, 12.6, 1.6, 1.2, 4) + bump(x, w, 4.9, 11.8, 0.9, 1.6, 3); h = mix(4, h, sm(0.5, 1.4, d)); h = mix(6, mix(5, h, sm(3.0, 3.5, c)), sm(2.5, 2.7, c)); return h * m + (m > 0.02 ? 0.4 : 0); } });
    trail(k, walk); const y = 6 * T + 0.012, B = '#1f6fb2'; k.flatRing(C[0], C[1], 0, 2.32, '#2b6fb8', y - 0.004); for (const r of [0.8, 1.5, 2.12]) k.flatRing(C[0], C[1], r, r + 0.03, '#dcecff', y); for (const a of [0, PI / 2]) k.flatRect(C[0], C[1], a ? 0.03 : 4.2, a ? 4.2 : 0.03, '#dcecff', y); for (let i = 0; i < 24; i++) { const a = (i / 24) * PI * 2; k.flatRing(C[0] + Math.cos(a) * 2.22, C[1] + Math.sin(a) * 2.22, 0, i % 6 ? 0.025 : 0.05, '#dcecff', y, 8); }
    const gear = (x, w, r, n, h, c, o = {}) => k.at(x, (o.y ?? on(k, x, w)) + 0.02, -w, () => { const p = []; for (let i = 0; i < n * 4; i++) { const q = i % 4, a = ((i + (q === 1 || q === 2 ? 0 : 0)) / (n * 4)) * PI * 2, z = q === 1 || q === 2 ? r : r * 0.8; p.push([Math.cos(a) * z, Math.sin(a) * z]); } k.poly(p, h, 0, 0, 0, c, { rx: -PI / 2, tess: 0.35 }); k.cyl(0, h, 0, r * 0.32, 0.05, '#7a3d08', { seg: 16 }); }, { rx: o.rx ?? 0, ry: o.ry ?? 0 });
    gear(-4.2, 4.5, 0.85, 11, 0.2, '#e2583e'); gear(-3.1, 3.75, 0.5, 8, 0.2, '#ffe8bd'); gear(4.6, 9.2, 0.7, 10, 0.2, '#ffe8bd'); gear(0.9, 12.3, 0.95, 12, 0.22, '#e2583e'); gear(2.1, 13.0, 0.5, 8, 0.22, '#fff6e2');
    k.at(-4.3, on(k, -4.3, 10.2), -10.2, () => { k.box(0, 0, 0, 1.5, 0.75, 0.8, '#d63a24', { r: 0.06, tess: 0.3 }); k.box(0, 0.7, 0, 1.56, 0.12, 0.86, '#a62a17', { r: 0.04 }); k.tube([[-0.4, 0.82, 0], [-0.4, 1.12, 0], [0.4, 1.12, 0], [0.4, 0.82, 0]], 0.05, '#33211f', { bend: 0.12 }); k.box(0, 0.42, 0.42, 0.3, 0.16, 0.06, '#ffd35a', { r: 0.02 }); }, { ry: 0.5 }); // toolbox
    k.at(-0.4, on(k, -0.4, 4.0) + 0.13, -4.0, () => { k.cyl(0, 0, 0, 0.14, 0.95, '#1f6fb2', { rz: PI / 2, seg: 12 }); k.cyl(-0.95, 0, 0, 0.05, 1.1, '#cfd6e2', { rz: PI / 2, seg: 8 }); }, { ry: 0.35 }); // screwdriver
    k.at(-4.9, on(k, -4.9, 7.4), -7.4, () => { k.cyl(0, 0, 0, 0.42, 0.14, '#33211f', { seg: 18 }); k.tube([[0, 0.1, 0], [-0.25, 1.5, 0], [1.05, 3.1, 0.1]], 0.055, '#33211f', { bend: 0.12 }); k.lathe(1.1, 3.1, 0.1, [[0.16, 0.1], [0.5, -0.36]], '#d63a24', { rz: 0.42, seg: 20, tess: 0.3 }); k.lathe(1.1, 3.1, 0.1, [[0.49, -0.358], [0.155, 0.098]], '#fff0d0', { rz: 0.42, seg: 20, tess: 0.3 }); k.bulb(1.24, 2.86, 0.1, 0.12, [9, 6.2, 3], [0.3, 0.3, 0.2]); }, { ry: -0.1 }); // desk lamp
    k.spots = { table: [C[0], +(6 * T).toFixed(2), -C[1]] }; return k;
  },
  edge: () => {
    const k = new Kit('edge', 0.4); land(k, { W, L, T, ramp: ['#ffffff'], h: () => -1 }); trail(k, curve([IN, [3.6, 1.6], [2.2, 3.0], [1.0, 4.2], [0.6, 4.9]])); k.print('Draw here', -5.3, 6.5, 1.8, '#d3d9e2', { font: 'yatra', left: 1 });
    return k;
  },
};

export const rooms = CHAPTERS.map((ch, i) => PANELS[ch.id] && { id: ch.id, build: () => { const k = PANELS[ch.id](); print(k, ch, i); return k; }, exposure: 1, ...MOOD[ch.mood ?? 'day'] }).filter(Boolean);
