// Everything that moves. Each part is modelled around its own pivot and gets
// self-shadowing baked in; the site places and animates them.
import { Kit, rng } from './geo.mjs';
const part = (fn, tess = 0.5) => () => { const k = new Kit('part', tess); fn(k); return k; };
const PI = Math.PI, B = { r: 0.04, tess: 0 }, S = { seg: 26, smooth: true, tess: 0 }, H = { seg: 26, tess: 0 };
const SKIN = '#b97a50', HAIR = '#17110f', YEL = '#ffc42e', YELD = '#e8a313', NAVY = '#1f2d5a', RED = '#f0442b', REDD = '#b92f1b', WHITE = '#fff6ea', DARK = '#221512', GOLD = '#ffc94a', RB = '#ffffff', RBD = '#c4b4ae'; // the robot is modelled in white and painted by the site
export const parts = {
  slab: part((k) => k.box(0, -0.5, 0, 1, 1, 1, '#ffffff', { r: 0, tess: 0 })),
  cube: part((k) => k.box(0, -0.5, 0, 1, 1, 1, '#ffffff', { r: 0.05, tess: 0 })),
  ball: part((k) => k.sph(0, 0, 0, 1, '#ffffff', { seg: 16 })),
  rod: part((k) => k.lathe(0, 0, 0, [[0, -0.02], [1, 0.02], [1, 0.98], [0, 1.02]], '#ffffff', { seg: 9, tess: 0 })),
  eye: part((k) => k.sph(0, 0, 0, 1, '#ffffff', { seg: 14 })), pupil: part((k) => k.sph(0, 0, 0, 1, HAIR, { seg: 10 })),
  hand: part((k) => { k.sph(0, -0.02, 0, 0.115, SKIN, { seg: 10 }); k.sph(0.08, 0.04, 0.05, 0.05, SKIN, { seg: 8 }); }),
  foot: part((k) => k.box(0, -0.1, 0.09, 0.22, 0.17, 0.4, '#6b3d22', { r: 0.075, tess: 0 })),
  // the roll of paper still to come: radius 1, 1 wide along x
  roll: part((k) => { k.at(0, 0, 0, () => { k.lathe(0, -0.5, 0, [[1, 0], [1, 1]], '#f7f9fc', { seg: 48, tess: 0 }); for (const s of [0, 1]) { k.lathe(0, s - 0.5, 0, s ? [[1, 0], [0.2, 0]] : [[0.2, 0], [1, 0]], '#e3e8ef', { seg: 48, tess: 0 }); for (let i = 0; i < 6; i++) k.torus(0, s - 0.5, 0, 0.3 + i * 0.12, 0.009, '#9aa6b6', { rx: PI / 2, seg: 48, ts: 4, s: [1, 1, 0.12] }); } for (let i = 0; i < 12; i++) for (let j = 0; j < 9; j++) k.box(Math.sin((i / 12) * PI * 2) * 1.0, -0.47 + j * 0.105 + (i % 2) * 0.05, Math.cos((i / 12) * PI * 2) * 1.0, 0.05, 0.012, 0.004, '#aab6c8', { r: 0, tess: 0, ry: (i / 12) * PI * 2 }); }, { rz: PI / 2 }); }),
  // Aryan
  aryan: part((k) => {
    k.lathe(0, 0, 0, [[0, -0.62], [0.2, -0.6], [0.34, -0.5], [0.4, -0.36], [0.42, -0.24], [0.43, -0.12], [0.43, 0], [0.42, 0.12], [0.39, 0.2]], [NAVY, NAVY, NAVY, YEL, YEL, YEL, YEL, YEL], S);
    k.lathe(0, 0, 0, [[0.4, -0.4], [0.475, -0.42], [0.45, -0.26], [0.42, -0.2]], YELD, H); k.torus(0, 0.2, -0.02, 0.36, 0.1, YELD, { rx: PI / 2, ts: 8 });
    k.box(0, -0.38, 0.4, 0.035, 0.56, 0.05, WHITE, { r: 0.01, tess: 0, rx: -0.03 }); for (const s of [-1, 1]) k.box(s * 0.24, -0.26, 0.37, 0.17, 0.13, 0.04, YELD, { r: 0.02, tess: 0, ry: s * 0.6 });
    k.lathe(0, 0, 0, [[0.39, 0.2], [0.41, 0.34], [0.41, 0.5], [0.39, 0.64], [0.33, 0.78], [0.2, 0.87], [0, 0.9]], SKIN, S);
    k.lathe(0, 0.05, -0.05, [[0.435, 0.44], [0.455, 0.5], [0.45, 0.64], [0.4, 0.8], [0.27, 0.94], [0, 1.0]], HAIR, { ...S, rx: -0.3 }); for (const [x, y, z, r, rz] of [[-0.17, 0.86, 0.24, 0.17, 0.35], [0.05, 0.92, 0.24, 0.2, 0.1], [0.24, 0.86, 0.17, 0.16, -0.4], [-0.02, 0.98, 0.02, 0.24, 0]]) k.sph(x, y, z, r, HAIR, { seg: 12, s: [1.25, 0.62, 1], rz });
    for (const s of [-1, 1]) k.sph(s * 0.41, 0.42, 0, 0.08, SKIN, { seg: 8 });
  }),
  satchel: part((k) => { k.box(0.42, -0.42, 0.05, 0.16, 0.34, 0.42, '#8a5a34', B); k.box(0.5, -0.3, 0.05, 0.04, 0.2, 0.44, '#6f4526', { r: 0.02, tess: 0 }); k.torus(0.0, -0.02, 0.02, 0.47, 0.03, '#6f4526', { rz: 0.72, rx: 0, ry: 0, ts: 6, seg: 32 }); }),
  pack: part((k) => {
    k.box(0, -0.42, -0.56, 0.66, 0.78, 0.36, RED, { r: 0.12, seg: 2, tess: 0 }); k.box(0, -0.36, -0.78, 0.46, 0.34, 0.14, REDD, { r: 0.05, tess: 0 }); k.box(0, 0.24, -0.56, 0.6, 0.12, 0.34, REDD, B);
    k.cyl(-0.5, 0.47, -0.56, 0.12, 1.0, WHITE, { rz: -PI / 2, seg: 14 }); for (const s of [-1, 1]) { k.torus(s * 0.22, 0.47, -0.56, 0.13, 0.025, NAVY, { ry: PI / 2, ts: 6, seg: 16 }); k.tube([[s * 0.24, 0.3, -0.42], [s * 0.27, 0.32, 0.1], [s * 0.3, 0.05, 0.4], [s * 0.32, -0.3, 0.3], [s * 0.3, -0.36, -0.4]], 0.035, REDD, { bend: 0.16, seg: 6 }); }
  }),
  // carried once he leads the way
  banner: part((k) => { k.cyl(0.2, -0.1, -0.7, 0.028, 1.95, '#7d5230', { seg: 8, tess: 0 }); k.sph(0.2, 1.88, -0.7, 0.06, GOLD, { seg: 8 }); k.poly([[0, 0], [0.86, -0.1], [0.7, -0.29], [0.86, -0.5], [0, -0.58]], 0.03, 0.22, 1.8, -0.715, RED, { tess: 0.3 }); }),
  // the robot, one new part per chapter
  rbody: part((k) => { k.box(0, -0.3, 0, 0.72, 0.62, 0.56, RB, { r: 0.17, seg: 3, tess: 0.3 }); k.box(0, -0.36, 0, 0.6, 0.12, 0.46, RBD, B); k.cyl(0, -0.02, 0.265, 0.15, 0.04, WHITE, { rx: PI / 2, seg: 22 }); k.cyl(0, -0.02, 0.285, 0.105, 0.03, DARK, { rx: PI / 2, seg: 20 }); k.cyl(0, 0.3, 0, 0.13, 0.12, '#5b4a46', { seg: 14 }); for (const s of [-1, 1]) k.sph(s * 0.37, 0.12, 0, 0.11, RBD, { seg: 10 }); }),
  rheart: part((k) => k.sph(0, -0.02, 0.3, 0.085, GOLD, { seg: 12, mat: 'glow' })),
  rhead: part((k) => { k.box(0, 0, 0, 0.92, 0.62, 0.66, RB, { r: 0.2, seg: 3, tess: 0.3 }); k.box(0, 0.07, 0.3, 0.74, 0.46, 0.1, DARK, { r: 0.05, seg: 2, tess: 0 }); for (const s of [-1, 1]) k.cyl(s * 0.44, 0.31, 0, 0.13, 0.08, RBD, { rz: (-s * PI) / 2, seg: 14 }); k.cyl(0, 0.6, 0, 0.05, 0.05, RBD, { seg: 10 }); }),
  rcross: part((k) => { for (const a of [0.78, -0.78]) k.box(0, 0.25, 0.375, 0.24, 0.05, 0.02, '#7d6a64', { r: 0, tess: 0, rz: a }); }),
  reye: part((k) => { k.cyl(0, 0.3, 0.355, 0.19, 0.05, WHITE, { rx: PI / 2, seg: 24 }); k.cyl(0, 0.3, 0.39, 0.155, 0.02, '#8ff0ff', { rx: PI / 2, seg: 24, mat: 'glow' }); }),
  rcode: part((k) => { k.box(0, -0.28, 0.26, 0.34, 0.1, 0.05, DARK, { r: 0.01, tess: 0 }); for (let i = 0; i < 5; i++) if (i !== 2) k.box(-0.12 + i * 0.06, -0.25, 0.29, 0.03, 0.04, 0.01, '#8ff0ff', { r: 0, tess: 0, mat: 'glow' }); }),
  rstar: part((k) => { k.cyl(0, 0.62, 0, 0.022, 0.34, '#5b4a46', { seg: 8 }); const p = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.075 : 0.17, a = (i / 10) * PI * 2 + PI / 2; p.push([Math.cos(a) * r, Math.sin(a) * r]); } k.poly(p, 0.07, 0, 1.06, -0.035, GOLD, { tess: 0, mat: 'glow' }); }),
  rscarf: part((k) => { k.torus(0, 0.36, 0, 0.27, 0.075, '#ffffff', { rx: PI / 2, ts: 8, seg: 22 }); k.box(0.2, 0.0, 0.3, 0.16, 0.36, 0.05, '#ffffff', { r: 0.02, tess: 0, rz: 0.2 }); }),
  rcrate: part((k) => { k.box(0, -0.2, -0.46, 0.6, 0.5, 0.34, '#c98a4b', { r: 0.03, tess: 0.3 }); k.box(0, -0.06, -0.46, 0.62, 0.06, 0.36, '#8a5a34', { r: 0.01, tess: 0 }); }),
  rhand: part((k) => { k.sph(0, 0, 0, 0.1, RBD, { seg: 10 }); for (const s of [-1, 1]) k.box(s * 0.065, -0.2, 0, 0.05, 0.17, 0.1, WHITE, { r: 0.02, tess: 0, rz: s * 0.22 }); }),
  rfoot: part((k) => k.box(0, -0.1, 0.06, 0.26, 0.15, 0.38, RBD, { r: 0.06, tess: 0 })),
  rbeads: part((k) => { for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2; k.sph(Math.sin(a) * 0.42, -0.27, Math.cos(a) * 0.35, 0.05, i % 3 ? WHITE : GOLD, { seg: 8 }); } }),
  rvoice: part((k) => { for (let i = 0; i < 3; i++) k.box(0, 0.115 + i * 0.045 - 0.02, 0.375, 0.26 - i * 0.05, 0.022, 0.02, '#ffd9cf', { r: 0, tess: 0, mat: 'glow' }); }),
  rears: part((k) => { for (const s of [-1, 1]) { k.lathe(s * 0.5, 0.31, 0, [[0.03, 0], [0.2, 0.12]], WHITE, { rz: (-s * PI) / 2 * 0.8, seg: 18, tess: 0 }); k.lathe(s * 0.5, 0.31, 0, [[0.2, 0.121], [0.03, 0.001]], '#ffd0c2', { rz: (-s * PI) / 2 * 0.8, seg: 18, tess: 0 }); } }),
  // things that move in the chapters
  pin: part((k) => { k.lathe(0, 0, 0, [[0, 0], [0.09, 0.2], [0.23, 0.46], [0.29, 0.68], [0.26, 0.86], [0.15, 0.98], [0, 1.02]], '#ffffff', { ...S, seg: 20 }); k.sph(0, 0.7, 0.2, 0.13, WHITE, { seg: 12 }); }),
  heart: part((k) => { const p = []; for (let i = 0; i < 28; i++) { const t = (i / 28) * PI * 2; p.push([Math.sin(t) ** 3 * 0.5, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 32]); } k.poly(p.reverse(), 0.16, 0, 0, -0.08, '#ffffff', { tess: 0, bevel: 0.03 }); }),
  gun: part((k) => { k.cyl(0, 0, 0, 0.07, 0.42, '#5b4a46', { rx: PI / 2, seg: 10 }); k.cyl(0, 0, 0.38, 0.1, 0.08, '#2c2320', { rx: PI / 2, seg: 10 }); }),
  bolt: part((k) => k.poly([[0.1, 1.2], [-0.32, 0.45], [-0.04, 0.45], [-0.22, -0.2], [0.34, 0.68], [0.06, 0.68], [0.36, 1.2]], 0.08, 0, 0, -0.04, '#ffd23f', { tess: 0, mat: 'glow' })),
  parcel: part((k) => { k.box(0, 0, 0, 0.5, 0.36, 0.42, '#ffffff', { r: 0.03, tess: 0 }); k.box(0, -0.005, 0, 0.09, 0.372, 0.432, RED, { r: 0.005, tess: 0 }); }),
  gondola: part((k) => { k.box(0, -0.86, 0, 0.66, 0.4, 0.5, '#ffc42e', { r: 0.08, seg: 2, tess: 0 }); k.box(0, -0.84, 0, 0.68, 0.08, 0.52, RED, { r: 0.02, tess: 0 }); k.cyl(0, -0.5, 0, 0.025, 0.52, '#23263c', { seg: 7 }); k.cyl(0, 0, -0.06, 0.08, 0.12, '#23263c', { rx: PI / 2, seg: 12 }); }),
  boat: part((k) => { k.poly([[-0.55, 0.26], [-0.34, 0], [0.34, 0], [0.55, 0.26]], 0.34, 0, 0, -0.17, '#ffffff', { tess: 0, bevel: 0.02 }); k.poly([[-0.26, 0.24], [0.26, 0.24], [0, 0.68]], 0.04, 0, 0, -0.02, '#fff6ea', { tess: 0 }); }),
  // a page of accounts, floating downstream; the site paints its heading
  ledger: part((k) => { k.box(0, 0, 0, 0.9, 0.04, 0.62, '#fbfcff', { r: 0.01, tess: 0 }); for (let i = 0; i < 4; i++) { k.box(-0.22, 0.04, -0.05 + i * 0.09, 0.34, 0.006, 0.03, '#8b95ab', { r: 0, tess: 0 }); k.box(0.26, 0.04, -0.05 + i * 0.09, 0.2, 0.006, 0.03, '#4d5872', { r: 0, tess: 0 }); } }),
  band: part((k) => k.box(0, 0.04, -0.21, 0.82, 0.012, 0.12, '#ffffff', { r: 0, tess: 0 })),
  mill: part((k) => { k.torus(0, 0, 0, 0.86, 0.05, '#8a5a34', { ry: PI / 2, ts: 6, seg: 26 }); k.torus(0.3, 0, 0, 0.86, 0.05, '#8a5a34', { ry: PI / 2, ts: 6, seg: 26 }); for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2; k.at(0.15, 0, 0, () => { k.box(0, 0.68, 0, 0.42, 0.32, 0.05, '#c48a52', { r: 0.01, tess: 0 }); k.box(0, 0.05, 0, 0.06, 0.7, 0.05, '#8a5a34', { r: 0.01, tess: 0 }); }, { rx: a }); } k.cyl(-0.2, 0, 0, 0.09, 0.75, '#6f4526', { rz: -PI / 2, seg: 10 }); }),
  flame: part((k) => k.lathe(0, 0, 0, [[0, 0], [0.13, 0.08], [0.17, 0.2], [0.1, 0.42], [0, 0.66]], '#ffa53a', { ...S, seg: 12, mat: 'glow' })),
  hill: part((k) => { [[1, 0], [0.76, 0.2], [0.52, 0.4], [0.27, 0.6]].forEach(([r, y], i) => k.cyl(i * 0.05, y, -i * 0.04, r, 0.2, ['#c9d2c6', '#dfe6db', '#eef3ea', '#ffffff'][i], { seg: 15, b: 0.02, tess: 0.6, s: [1, 1, 0.82] })); }),
  dtree: part((k) => { k.cyl(0, 0, 0, 0.07, 0.5, '#7a5232', { seg: 7, tess: 0 }); ['#1f8a55', '#3fae60', '#74c95d', '#b9e27a'].forEach((c, i) => k.cyl((i % 2 ? 0.03 : -0.03), 0.42 + i * 0.22, 0, [0.42, 0.5, 0.34, 0.18][i], 0.16, c, { seg: 12, b: 0.02, tess: 0 })); }),
  dhut: part((k) => { k.box(0, 0, 0, 0.6, 0.46, 0.52, '#fff3dc', { r: 0.03, tess: 0 }); k.lathe(0, 0.44, 0, [[0, 0], [0.56, 0], [0, 0.5]], '#ffffff', { seg: 4, tess: 0, ry: PI / 4 }); k.box(0, 0.02, 0.26, 0.18, 0.28, 0.03, '#7d5230', { r: 0.01, tess: 0 }); }),
  dflag: part((k) => { k.cyl(0, 0, 0, 0.035, 1.2, '#7d5230', { seg: 7, tess: 0 }); k.poly([[0.03, 1.18], [0.72, 0.98], [0.03, 0.76]], 0.03, 0, 0, -0.015, '#ffffff', { tess: 0 }); }),
  pencil: part((k) => { k.cyl(0, 0.52, 0, 0.12, 1.7, '#ffc42e', { seg: 6, b: 0.001, tess: 0 }); k.cyl(0, 2.22, 0, 0.125, 0.14, '#c9d0da', { seg: 12, tess: 0 }); k.cyl(0, 2.36, 0, 0.12, 0.2, '#ff8fa3', { seg: 12, tess: 0 }); k.lathe(0, 0, 0, [[0, 0], [0.045, 0.14]], '#1a2238', { seg: 6, tess: 0 }); k.lathe(0, 0, 0, [[0.045, 0.14], [0.12, 0.52]], '#ffe0b0', { seg: 6, tess: 0 }); }),
  star: part((k) => { const p = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.44 : 1, a = (i / 10) * PI * 2 + PI / 2; p.push([Math.cos(a) * r, Math.sin(a) * r]); } k.poly(p, 0.18, 0, 0, -0.09, '#ffffff', { tess: 0, mat: 'glow' }); }),
  // a chameleon in white; the site gives it its colour
  cham: part((k) => {
    const c = '#ffffff', d = '#d9dfd3'; k.sph(0, 0.1, 0, 0.5, c, { s: [1.3, 0.72, 0.5], seg: 22 }); for (let i = 0; i < 9; i++) k.lathe(-0.52 + i * 0.12, 0.38 + 0.08 * Math.sin((i / 8) * PI), 0, [[0.05, 0], [0, 0.13]], d, { seg: 6, tess: 0 });
    k.sph(0.72, 0.2, 0, 0.3, c, { s: [1.15, 0.92, 0.86], seg: 18 }); k.lathe(0.58, 0.36, 0, [[0.2, 0], [0.02, 0.36]], d, { rz: 0.55, seg: 10, tess: 0 }); k.sph(1.0, 0.1, 0, 0.13, c, { s: [1.3, 0.7, 1], seg: 10 });
    for (const s of [-1, 1]) { k.sph(0.78, 0.27, s * 0.2, 0.13, d, { seg: 12 }); k.sph(0.83, 0.29, s * 0.295, 0.05, HAIR, { seg: 8 }); for (const [x, b] of [[0.38, 0.12], [-0.38, -0.1]]) { k.tube([[x, 0, s * 0.18], [x + b, -0.22, s * 0.34], [x + b * 0.3, -0.46, s * 0.12]], 0.065, c, { bend: 0.1, seg: 7 }); } }
    const t = []; for (let i = 0; i <= 26; i++) { const u = i / 26, a = -PI * 0.5 + u * PI * 3.1, r = 0.34 * (1 - u * 0.8); t.push([-0.92 - Math.cos(a) * r * 1.0 + 0.0, 0.0 - 0.34 + 0.34 + Math.sin(a) * r, 0]); } k.tube([[-0.5, 0.1, 0], [-0.78, -0.2, 0], ...t], 0.075, c, { bend: 0.06, seg: 8, step: 0.09 });
  }),
};
