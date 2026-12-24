// Everything that moves. Each part is modelled around its own pivot and gets
// self-shadowing baked in; src/floors.js places and animates them.
import { Kit, rng } from './geo.mjs';
const part = (fn, tess = 0.5) => () => { const k = new Kit('part', tess); fn(k); return k; };
const INK = '#1a1614', CREAM = '#fff0d6', SKIN = '#c98a5e', GOLD = '#f5b52e', RED = '#e2483d', PI = Math.PI, B = { r: 0.04, tess: 0 };

// shared bean shape: jumper bands, face, optional mask
function bean(k, bands, mask) {
  const pr = [[0, -0.62], [0.2, -0.6], [0.34, -0.5], [0.4, -0.36], [0.42, -0.24], [0.43, -0.12], [0.43, 0], [0.43, 0.12], [0.42, 0.22]], s = { seg: 26, smooth: true, tess: 0 };
  k.lathe(0, 0, 0, pr, bands, s); k.lathe(0, 0, 0, [[0.42, 0.22], [0.415, 0.34], [0.41, 0.42]], SKIN, s);
  if (mask) k.lathe(0, 0, 0, [[0.41, 0.42], [0.432, 0.43], [0.425, 0.6], [0.4, 0.62]], INK, { ...s, smooth: false }); else k.lathe(0, 0, 0, [[0.41, 0.42], [0.4, 0.62]], SKIN, s);
  k.lathe(0, 0, 0, [[0.4, 0.62], [0.36, 0.72], [0.27, 0.82], [0.14, 0.89], [0, 0.91]], SKIN, s);
}
export const parts = {
  cube: part((k) => k.box(0, -0.5, 0, 1, 1, 1, '#ffffff', { r: 0.05, tess: 0 })),
  slab: part((k) => k.box(0, -0.5, 0, 1, 1, 1, '#ffffff', { r: 0, tess: 0 })),
  ball: part((k) => k.sph(0, 0, 0, 1, '#ffffff', { seg: 16 })),
  disc: part((k) => k.lathe(0, 0, 0, [[0, 0], [1, 0], [1, 0.02], [0, 0.02]], '#ffffff', { rx: PI / 2, seg: 90, tess: 0 })),
  leaf: part((k) => k.sph(0, 0, 0, 1, '#ffffff', { seg: 8 })),
  rod: part((k) => k.lathe(0, 0, 0, [[0, -0.02], [1, 0.02], [1, 0.98], [0, 1.02]], '#ffffff', { seg: 9, tess: 0 })),
  twig: part((k) => k.lathe(0, 0, 0, [[1, 0], [0.8, 1]], '#ffffff', { seg: 6, tess: 0 })),
  bean: part((k) => {
    bean(k, [INK, INK, INK, CREAM, INK, CREAM, INK, CREAM], true); const s = { seg: 26, tess: 0 };
    k.lathe(0, 0, 0, [[0.4, 0.66], [0.42, 0.7], [0.41, 0.77], [0.38, 0.77]], RED, s); k.lathe(0, 0, 0, [[0.385, 0.76], [0.35, 0.88], [0.24, 0.98], [0.1, 1.03], [0, 1.04]], '#c8352c', { ...s, smooth: true }); k.sph(0, 1.08, 0, 0.075, CREAM, { seg: 10 });
    k.torus(0, -0.2, 0, 0.44, 0.035, GOLD, { rx: PI / 2 });
  }),
  // the architect, at the bottom of the building
  host: part((k) => {
    const C = '#1f8fae', D = '#176f88'; bean(k, [D, D, C, C, C, C, C, D], false);
    k.torus(0, 0.24, -0.02, 0.36, 0.1, D, { rx: PI / 2, ts: 8 }); // hood
    k.lathe(0, 0, 0, [[0.43, 0.6], [0.44, 0.72], [0.38, 0.86], [0.24, 0.97], [0, 1.0]], INK, { seg: 24, smooth: true, tess: 0, arc: PI * 1.25, ry: PI * 0.375 }); k.lathe(0, 0, 0, [[0.415, 0.72], [0.4, 0.8], [0.3, 0.93], [0, 1.0]], INK, { seg: 24, smooth: true, tess: 0 });
    for (const [x, y, z, r] of [[-0.16, 0.92, 0.2, 0.13], [0.04, 0.96, 0.22, 0.14], [0.22, 0.9, 0.16, 0.12]]) k.sph(x, y, z, r, INK, { seg: 10 });
    k.torus(0, 0.38, 0.4, 0.09, 0.018, '#7a3b26', { arc: PI, rz: PI, seg: 10, ts: 5 });
  }),
  eye: part((k) => k.sph(0, 0, 0, 1, '#ffffff', { seg: 14, s: [1, 1.15, 0.5] })),
  pupil: part((k) => k.sph(0, 0, 0, 1, INK, { seg: 10, s: [1, 1, 0.5] })),
  hand: part((k) => { k.sph(0, 0, 0, 0.14, CREAM, { seg: 12 }); k.sph(0.1, 0.06, 0.02, 0.06, CREAM, { seg: 8 }); }),
  palm: part((k) => { k.sph(0, 0, 0, 0.13, SKIN, { seg: 12 }); k.sph(0.09, 0.06, 0.02, 0.055, SKIN, { seg: 8 }); }),
  foot: part((k) => { k.sph(0, 0, 0.05, 0.17, INK, { seg: 12, s: [0.8, 0.62, 1.25] }); k.sph(0, -0.05, 0.05, 0.175, CREAM, { seg: 12, s: [0.8, 0.36, 1.25] }); }),
  sack: part((k) => { k.lathe(0, 0, 0, [[0, -0.42], [0.22, -0.4], [0.34, -0.24], [0.34, -0.06], [0.22, 0.12], [0.08, 0.2], [0.07, 0.24], [0.14, 0.32], [0, 0.3]], '#d9b98a', { seg: 18, smooth: true, tess: 0 }); k.torus(0, 0.21, 0, 0.085, 0.025, '#8a5a2b', { rx: PI / 2, seg: 12 }); k.text('₹', 0, -0.3, 0.31, 0.36, 0.05, INK, { tess: 0 }); }),
  cctv: part((k) => { k.box(0, -0.16, 0.05, 0.36, 0.32, 0.7, CREAM, { r: 0.08, seg: 2, tess: 0 }); k.cyl(0, 0, 0.36, 0.13, 0.12, INK, { rx: PI / 2, seg: 16 }); k.box(0, 0.16, 0.08, 0.42, 0.04, 0.86, INK, { r: 0.02, tess: 0 }); }),
  lens: part((k) => k.sph(0, 0, 0.47, 0.085, '#ffffff', { seg: 10, s: [1, 1, 0.5], mat: 'glow' })),
  // front desk
  phone: part((k) => { k.box(0, -0.3, 0, 0.32, 0.6, 0.05, INK, { r: 0.04, seg: 2, tess: 0 }); k.box(0, -0.26, 0.026, 0.27, 0.5, 0.01, '#7fe0d0', { r: 0.02, tess: 0 }); }),
  mask: part((k) => { k.sph(0, 0, 0, 0.26, SKIN, { seg: 14, s: [0.85, 1.1, 0.35] }); for (const s of [-1, 1]) k.sph(0.09 * s, 0.05, 0.08, 0.035, INK, { seg: 8 }); k.torus(0, -0.07, 0.07, 0.07, 0.014, INK, { arc: PI, rz: PI, seg: 8, ts: 5 }); k.box(0, -0.62, 0, 0.04, 0.36, 0.03, '#a8733f', { r: 0, tess: 0 }); }),
  // verdicts, as rubber stamps: ink plate, border, letters. The colour comes from the page.
  ...Object.fromEntries([['dup', 'DUPLICATE', 0.52], ['paid', 'PAID', 0.8], ['short', '−₹1', 1.0], ['blocked', 'BLOCKED', 0.72], ['clean', 'CLEAN', 0.72], ['flagged', 'FLAGGED', 0.92], ['nope', 'NOPE', 0.86], ['human', 'HUMAN', 0.92], ['swapped', 'REPLACED', 0.62], ['hello', 'COME IN', 0.62]].map(([id, word, size]) => [id, part((k) => {
    const o = { r: 0.01, tess: 0 }, t = size * 0.075, w = k.textWidth(word, size, 'rozha', 0.03) / 2 + size * 0.3, h = size * 0.56; k.box(0, -h - t * 2, -0.06, (w + t * 2) * 2, (h + t * 2) * 2, 0.1, INK, { r: 0.05, tess: 0 });
    for (const q of [-1, 1]) { k.box(0, q * h - t / 2, 0.02, w * 2 + t, t, 0.08, '#fff0d6', o); k.box(q * w, -h, 0.02, t, h * 2, 0.08, '#fff0d6', o); }
    k.text(word, 0, -size * 0.35, -0.02, size, 0.14, '#fff0d6', { bevel: 0.014, tess: 0, track: 0.03 });
  })])),
  // payments
  btn: part((k) => k.lathe(0, 0, 0, [[0.46, 0], [0.46, 0.12], [0.42, 0.2], [0.3, 0.26], [0, 0.28]], RED, { seg: 26, smooth: true, tess: 0 })),
  capsule: part((k) => { k.lathe(0, -0.26, 0, [[0, 0], [0.11, 0.01], [0.145, 0.05], [0.145, 0.12], [0.12, 0.13], [0.12, 0.39], [0.145, 0.4], [0.145, 0.47], [0.11, 0.51], [0, 0.52]], '#ffffff', { seg: 14, tess: 0 }); }),
  coin: part((k) => { k.lathe(0, 0, 0, [[0, 0.0], [0.3, 0], [0.34, 0.02], [0.34, 0.08], [0.3, 0.1], [0.27, 0.1], [0.26, 0.085], [0, 0.085]], GOLD, { seg: 16, tess: 0, mat: 'metal' }); }),
  // archive
  drawer: part((k) => { k.box(0, -0.5, -0.45, 0.9, 0.86, 0.9, '#ffffff', { r: 0, tess: 0 }); k.box(0, -0.1, 0.02, 0.4, 0.22, 0.06, '#d8d8d8', { r: 0, tess: 0 }); }),
  card: part((k) => { k.box(0, 0, 0, 0.9, 0.62, 0.02, '#fff6df', { r: 0.008, tess: 0 }); for (let i = 0; i < 4; i++) k.box(-0.08 + (i % 2) * 0.04, 0.12 + i * 0.1, 0.012, 0.56 - (i % 3) * 0.08, 0.025, 0.01, '#2a6f8a', { r: 0, tess: 0 }); }),
  // night shift
  bot: part((k) => { k.box(0, -0.42, 0, 0.74, 0.72, 0.56, '#ffffff', { r: 0.14, seg: 2, tess: 0 }); k.cyl(0, -0.62, 0, 0.24, 0.22, INK, { seg: 16 }); k.cyl(0, 0.28, 0, 0.1, 0.12, INK, { seg: 10 }); k.box(0, -0.2, 0.27, 0.34, 0.2, 0.04, INK, { r: 0.02, tess: 0 }); }),
  bothead: part((k) => { k.box(0, 0, 0, 0.84, 0.58, 0.6, '#ffffff', { r: 0.15, seg: 2, tess: 0 }); k.box(0, 0.09, 0.27, 0.64, 0.38, 0.06, INK, { r: 0.05, tess: 0 }); k.cyl(0, 0.56, 0, 0.025, 0.2, INK, { seg: 6, b: 0 }); for (const s of [-1, 1]) k.cyl(s * 0.4, 0.28, 0, 0.12, 0.1, INK, { rz: -s * PI / 2, seg: 12 }); }),
  boteye: part((k) => k.box(0, -0.5, 0, 1, 1, 0.3, '#ffffff', { mat: 'glow', r: 0.1, tess: 0 })),
  claw: part((k) => k.sph(0, 0, 0, 0.09, INK, { seg: 10 })),
  stamp: part((k) => { k.box(0, 0, 0, 0.62, 0.14, 0.5, INK, { r: 0.03, tess: 0 }); k.cyl(0, 0.14, 0, 0.09, 0.42, '#a8733f', { seg: 12 }); k.sph(0, 0.6, 0, 0.15, '#a8733f', { seg: 12 }); }),
  glass: part((k) => { k.torus(0, 0, 0, 0.17, 0.03, INK, { seg: 18, ts: 6 }); k.cyl(0, 0, -0.01, 0.16, 0.015, '#bfeee6', { rx: PI / 2, seg: 18 }); k.cyl(0, -0.46, 0, 0.03, 0.3, RED, { seg: 8 }); }),
  // engine room
  box: part((k) => { k.box(0, 0, 0, 1.56, 0.96, 1.2, '#ffffff', { r: 0.03, tess: 0 }); for (let i = 0; i < 9; i++) k.box(-0.64 + i * 0.16, 0.09, 0.6, 0.07, 0.78, 0.05, '#e4e4e4', { r: 0.01, tess: 0 }); k.box(0, 0.02, 0.61, 1.56, 0.07, 0.05, '#8d8d8d', { r: 0, tess: 0 }); k.box(0, 0.87, 0.61, 1.56, 0.07, 0.05, '#8d8d8d', { r: 0, tess: 0 }); }),
  crane: part((k) => { k.box(0, 0, 0, 0.8, 0.24, 0.6, INK, { r: 0.04, tess: 0 }); for (const s of [-1, 1]) k.cyl(s * 0.24, 0.3, -0.2, 0.1, 0.4, GOLD, { rx: PI / 2, seg: 12 }); }),
  grab: part((k) => { k.box(0, 0, 0, 1.4, 0.1, 0.9, RED, { r: 0.03, tess: 0 }); k.box(0, 0.1, 0, 0.3, 0.16, 0.3, INK, { r: 0.03, tess: 0 }); }),
  helm: part((k) => { k.torus(0, 0, 0, 0.56, 0.06, '#8a4a22', { seg: 30 }); k.cyl(0, 0, -0.09, 0.15, 0.18, GOLD, { rx: PI / 2, seg: 16, mat: 'metal' }); for (let i = 0; i < 7; i++) { const a = (i / 7) * PI * 2; k.tube([[0, 0, 0], [Math.sin(a) * 0.8, Math.cos(a) * 0.8, 0]], 0.035, '#8a4a22', { seg: 7, n: 1 }); k.sph(Math.sin(a) * 0.8, Math.cos(a) * 0.8, 0, 0.055, '#6b3517', { seg: 8 }); } }),
  needle: part((k) => k.poly([[-0.018, -0.03], [0.018, -0.03], [0.004, 0.18], [-0.004, 0.18]], 0.012, 0, 0, 0, RED, { tess: 0 })),
  // evidence
  cap: part((k) => { k.cyl(0, 0.12, 0, 0.3, 0.26, INK, { r2: 0.33, seg: 20 }); k.box(0, 0.38, 0, 0.98, 0.05, 0.98, '#24324f', { ry: PI / 4, r: 0.01, tess: 0 }); k.sph(0, 0.44, 0, 0.04, GOLD, { seg: 8 }); k.tube([[0, 0.45, 0], [0.42, 0.45, 0.2], [0.44, 0.1, 0.21]], 0.018, GOLD, { seg: 5, bend: 0.06 }); k.cyl(0.44, 0.0, 0.21, 0.045, 0.14, GOLD, { r2: 0.02, seg: 8 }); }),
  cartridge: part((k) => { k.box(0, 0, 0, 0.86, 0.92, 0.22, '#55606e', { r: 0.05, tess: 0 }); k.box(0, 0.16, 0.11, 0.66, 0.56, 0.02, RED, { r: 0.01, tess: 0 }); k.box(0, 0.26, 0.13, 0.34, 0.28, 0.02, CREAM, { r: 0.02, tess: 0 }); for (const s of [-1, 1]) k.box(s * 0.08, 0.38, 0.145, 0.07, 0.07, 0.01, INK, { r: 0, tess: 0 }); k.box(0, 0.3, 0.145, 0.2, 0.03, 0.01, INK, { r: 0, tess: 0 }); for (let i = 0; i < 3; i++) k.box(0, 0.76 + i * 0.05, 0.11, 0.6, 0.02, 0.02, INK, { r: 0, tess: 0 }); }),
  pointer: part((k) => { const o = { r: 0.07, seg: 2, tess: 0 }; k.box(0, 0.06, 0, 0.56, 0.44, 0.22, CREAM, { ...o, r: 0.1 }); k.box(-0.18, 0.36, 0, 0.16, 0.6, 0.2, CREAM, o); k.box(0, 0.36, 0.03, 0.16, 0.24, 0.2, CREAM, o); k.box(0.17, 0.34, 0.03, 0.15, 0.2, 0.2, CREAM, o); k.box(-0.36, 0.2, 0.03, 0.14, 0.34, 0.18, CREAM, { ...o, rz: 0.5 }); k.box(0, 0, 0, 0.46, 0.14, 0.26, '#2bb9da', { r: 0.03, tess: 0 }); }),
  graph: part((k) => { const n = [[0, 0.5, 0, 0.16, RED], [-0.4, 0.78, 0.05, 0.1, GOLD], [0.38, 0.84, -0.06, 0.11, '#2bb9da'], [-0.42, 0.22, 0.1, 0.1, '#5aa56c'], [0.42, 0.24, 0.08, 0.12, GOLD], [0, 0.98, 0.12, 0.09, '#5aa56c'], [0.02, 0.09, 0, 0.09, '#2bb9da']]; for (const [x, y, z, r, c] of n) k.sph(x, y, z, r, c, { seg: 12 }); for (const [a, b] of [[0, 1], [0, 2], [0, 3], [0, 4], [0, 6], [1, 5], [2, 5], [3, 1], [4, 2]]) k.tube([n[a].slice(0, 3), n[b].slice(0, 3)], 0.022, INK, { seg: 5, n: 1 }); }),
  trophy: part((k) => { k.box(0, 0, 0, 0.6, 0.2, 0.5, INK, { r: 0.03, tess: 0 }); k.lathe(0, 0.2, 0, [[0.2, 0], [0.16, 0.05], [0.06, 0.12], [0.06, 0.24], [0.2, 0.34], [0.33, 0.55], [0.36, 0.82], [0.33, 0.82], [0.28, 0.56], [0, 0.42]], GOLD, { seg: 24, smooth: true, tess: 0, mat: 'metal' }); for (const s of [-1, 1]) k.torus(s * 0.36, 0.78, 0, 0.15, 0.035, GOLD, { seg: 14, ts: 6, mat: 'metal' }); k.text('1', 0, 0.62, 0.3, 0.3, 0.05, INK, { tess: 0 }); }),
  balloon: part((k) => { k.lathe(0, 0.42, 0, [[0.02, 0], [0.14, 0.08], [0.3, 0.3], [0.33, 0.48], [0.26, 0.66], [0.12, 0.76], [0, 0.78]], '#e2483d', { seg: 20, smooth: true, tess: 0 }); k.cyl(0, 0.37, 0, 0.05, 0.06, '#c8352c', { r2: 0.015, seg: 8 }); k.tube([[0, 0.38, 0], [0.05, 0.2, 0.02], [0, 0.04, 0]], 0.01, INK, { seg: 4, bend: 0.1 }); k.box(0, 0, 0, 0.18, 0.08, 0.18, INK, { r: 0.02, tess: 0 }); }),
  virus: part((k) => { k.sph(0, 0.48, 0, 0.27, '#7a4fc2', { seg: 18 }); for (let i = 0; i < 18; i++) { const y = 1 - (i + 0.5) / 9, r = Math.sqrt(1 - y * y), a = i * 2.39996, d = [r * Math.cos(a), y, r * Math.sin(a)], p = (q) => [d[0] * q, 0.48 + d[1] * q, d[2] * q]; k.tube([p(0.24), p(0.4)], 0.028, '#9fe05a', { seg: 5, n: 1 }); k.sph(...p(0.42), 0.055, '#9fe05a', { seg: 7 }); } k.cyl(0, 0, 0, 0.26, 0.06, INK, { seg: 18 }); k.cyl(0, 0.05, 0, 0.03, 0.2, INK, { seg: 6 }); }),
  flag: part((k) => { k.cyl(-0.3, 0, 0, 0.2, 0.07, INK, { seg: 16 }); k.cyl(-0.3, 0.05, 0, 0.03, 1.05, '#a8733f', { seg: 8 }); k.poly([[0, 0], [0.24, 0.05], [0.44, -0.03], [0.68, 0.04], [0.56, 0.22], [0.68, 0.42], [0.44, 0.36], [0.24, 0.43], [0, 0.38]], 0.04, -0.28, 0.66, -0.02, RED, { tess: 0 }); k.sph(-0.3, 1.13, 0, 0.055, GOLD, { seg: 10 }); }),
  knight: part((k) => { const C = '#f4e6c8'; k.lathe(0, 0, 0, [[0.36, 0], [0.36, 0.07], [0.3, 0.12], [0.31, 0.16], [0.22, 0.22], [0.2, 0.27], [0, 0.27]], C, { seg: 22, tess: 0 }); k.poly([[-0.2, 0], [0.24, 0], [0.22, 0.12], [0.27, 0.34], [0.24, 0.54], [0.14, 0.7], [0.05, 0.76], [0.03, 0.88], [-0.06, 0.76], [-0.17, 0.66], [-0.36, 0.46], [-0.38, 0.37], [-0.3, 0.3], [-0.18, 0.36], [-0.06, 0.36], [-0.17, 0.18]], 0.16, 0, 0.26, -0.08, C, { bevel: 0.03, tess: 0 }); for (const s of [-1, 1]) k.sph(-0.13, 0.82, s * 0.1, 0.025, INK, { seg: 7 }); }),
  medal: part((k) => { k.poly([[-0.26, 0.98], [-0.06, 0.98], [0.08, 0.5], [-0.08, 0.5]], 0.03, 0, 0, 0, '#2bb9da', { tess: 0 }); k.poly([[0.26, 0.98], [0.06, 0.98], [-0.08, 0.5], [0.08, 0.5]], 0.03, 0, 0, 0.03, RED, { tess: 0 }); k.cyl(0, 0.3, -0.01, 0.27, 0.08, '#c98a4a', { rx: PI / 2, seg: 24, mat: 'metal' }); k.text('3', 0, 0.18, 0.06, 0.34, 0.03, INK, { tess: 0 }); }),
  // vault; the door pivots on its hinge at x = 0
  door: part((k) => { const S = '#e9e3ee', c = 2.3; k.lathe(c, 0, -0.25, [[0, 0], [2.02, 0], [2.02, 0.22], [2.1, 0.22], [2.1, 0.44], [1.86, 0.5], [0, 0.5]], S, { rx: PI / 2, seg: 48, tess: 0 }); k.torus(c, 0, 0.26, 1.5, 0.06, GOLD, { mat: 'metal', seg: 48 }); k.torus(c, 0, 0.26, 0.98, 0.04, '#b8a9c9', { seg: 40 }); k.torus(c, 0, -0.26, 1.72, 0.07, GOLD, { mat: 'metal', seg: 48 }); k.cyl(c, 0, -0.52, 0.5, 0.28, '#b8a9c9', { rx: PI / 2, seg: 30 }); k.cyl(c, 0, -0.58, 0.26, 0.1, GOLD, { rx: PI / 2, seg: 24, mat: 'metal' }); for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2 + 0.2; k.at(c, 0, -0.33, () => { k.box(1.08, -0.09, 0, 1.2, 0.18, 0.14, '#b8a9c9', { r: 0.03, tess: 0 }); k.box(1.78, -0.15, 0, 0.3, 0.3, 0.2, GOLD, { r: 0.04, tess: 0, mat: 'metal' }); }, { rz: a }); } for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; k.sph(c + Math.cos(a) * 1.75, Math.sin(a) * 1.75, 0.25, 0.09, GOLD, { mat: 'metal', seg: 9 }); } for (const y of [-1, 1]) k.box(0.1, y - 0.25, 0, 0.5, 0.5, 0.34, '#b8a9c9', { r: 0.06, tess: 0 }); }),
  wheel: part((k) => { k.torus(0, 0, 0.3, 0.62, 0.07, GOLD, { mat: 'metal', seg: 34 }); k.cyl(0, 0, 0, 0.18, 0.36, GOLD, { rx: PI / 2, mat: 'metal', seg: 18 }); for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2; k.tube([[0, 0, 0.3], [Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0.3]], 0.05, GOLD, { mat: 'metal', seg: 8, n: 1 }); } }),
  chair: part((k) => { const C = '#a81d4f', D = '#6e1235'; k.cyl(0, 0, 0, 0.5, 0.08, INK, { seg: 22 }); k.cyl(0, 0.06, 0, 0.08, 0.36, INK, { seg: 10 }); k.box(0, 0.4, 0, 1.3, 0.3, 1.1, C, { r: 0.12, seg: 2, tess: 0 }); k.box(0, 0.5, -0.46, 1.42, 1.9, 0.34, C, { r: 0.16, seg: 2, tess: 0 }); for (const s of [-1, 1]) { k.box(s * 0.66, 0.5, 0.02, 0.24, 0.5, 1.1, D, { r: 0.1, seg: 2, tess: 0 }); k.box(s * 0.62, 1.45, -0.3, 0.2, 0.8, 0.4, D, { r: 0.09, seg: 2, tess: 0 }); } for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) k.sph(-0.32 + i * 0.32, 1.15 + j * 0.45, -0.635, 0.045, GOLD, { seg: 8, mat: 'metal' }); }),
  laptop: part((k) => { k.box(0, 0, 0, 0.62, 0.035, 0.42, '#d8d4de', { r: 0.012, tess: 0 }); k.box(0, 0.02, -0.21, 0.62, 0.42, 0.03, '#d8d4de', { r: 0.012, tess: 0, rx: -0.3 }); }),
};
