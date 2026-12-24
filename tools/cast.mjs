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
    k.lathe(0, 0.02, -0.03, [[0.44, 0.4], [0.455, 0.5], [0.45, 0.64], [0.39, 0.8], [0.25, 0.93], [0, 0.98]], HAIR, { ...S, rx: -0.42 }); for (let i = 0; i < 5; i++) k.sph(-0.2 + i * 0.11, 0.79 + Math.sin(i * 1.3) * 0.03, 0.26 - Math.abs(i - 2) * 0.03, 0.13, HAIR, { seg: 8 });
    for (const s of [-1, 1]) k.sph(s * 0.41, 0.42, 0, 0.08, SKIN, { seg: 8 });
  }),
  satchel: part((k) => { k.box(0.42, -0.42, 0.05, 0.16, 0.34, 0.42, '#8a5a34', B); k.box(0.5, -0.3, 0.05, 0.04, 0.2, 0.44, '#6f4526', { r: 0.02, tess: 0 }); k.torus(0.0, -0.02, 0.02, 0.47, 0.03, '#6f4526', { rz: 0.72, rx: 0, ry: 0, ts: 6, seg: 32 }); }),
  pack: part((k) => {
    k.box(0, -0.42, -0.56, 0.66, 0.78, 0.36, RED, { r: 0.12, seg: 2, tess: 0 }); k.box(0, -0.36, -0.78, 0.46, 0.34, 0.14, REDD, { r: 0.05, tess: 0 }); k.box(0, 0.24, -0.56, 0.6, 0.12, 0.34, REDD, B);
    k.cyl(-0.5, 0.47, -0.56, 0.12, 1.0, WHITE, { rz: -PI / 2, seg: 14 }); for (const s of [-1, 1]) { k.torus(s * 0.22, 0.47, -0.56, 0.13, 0.025, NAVY, { ry: PI / 2, ts: 6, seg: 16 }); k.tube([[s * 0.24, 0.3, -0.42], [s * 0.27, 0.32, 0.1], [s * 0.3, 0.05, 0.4], [s * 0.32, -0.3, 0.3], [s * 0.3, -0.36, -0.4]], 0.035, REDD, { bend: 0.16, seg: 6 }); }
  }),
  // the robot, one new part per chapter
  rbody: part((k) => { k.box(0, -0.3, 0, 0.72, 0.62, 0.56, RB, { r: 0.17, seg: 3, tess: 0.3 }); k.box(0, -0.36, 0, 0.6, 0.12, 0.46, RBD, B); k.cyl(0, -0.02, 0.265, 0.15, 0.04, WHITE, { rx: PI / 2, seg: 22 }); k.cyl(0, -0.02, 0.285, 0.105, 0.03, DARK, { rx: PI / 2, seg: 20 }); k.cyl(0, 0.3, 0, 0.13, 0.12, '#5b4a46', { seg: 14 }); for (const s of [-1, 1]) k.sph(s * 0.37, 0.12, 0, 0.11, RBD, { seg: 10 }); }),
  rheart: part((k) => k.sph(0, -0.02, 0.3, 0.085, GOLD, { seg: 12, mat: 'glow' })),
  rhead: part((k) => { k.box(0, 0, 0, 0.92, 0.62, 0.66, RB, { r: 0.2, seg: 3, tess: 0.3 }); k.box(0, 0.09, 0.27, 0.72, 0.42, 0.1, DARK, { r: 0.05, seg: 2, tess: 0 }); for (const s of [-1, 1]) k.cyl(s * 0.44, 0.31, 0, 0.13, 0.08, RBD, { rz: (-s * PI) / 2, seg: 14 }); k.cyl(0, 0.6, 0, 0.05, 0.05, RBD, { seg: 10 }); }),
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
};
