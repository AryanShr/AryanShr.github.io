// The ten floors. Static geometry and lamps only; anything that moves is in
// parts.mjs and is placed at run time by src/floors.js.
import { Kit, rng, lin, flat } from './geo.mjs';
import * as THREE from 'three';
import { W, H, D, SLAB, WALL, HOLE, FLOORS, GROUND, SPOTS as S } from '../src/layout.js';

const X = W / 2, PAPER = '#fff3da';
const hole = (x, z) => x > HOLE.x0 && x < HOLE.x1 && z > HOLE.z0 && z < HOLE.z1;
const amb = (top, bot, front) => ({ top: lin3(top), bot: lin3(bot), front: lin3(front) });
const lin3 = ([hex, k]) => lin(hex).map((v) => v * k);

// Floor slab, walls and ceiling, cut open at the front like a section drawing.
const LETTER = { desk: '#a3230f', forest: '#125236', payments: '#6a3a20', counting: '#4c5611', archive: '#0b5570', night: '#3d2b82', engine: '#6b430a', evidence: '#4d4b40', vault: '#7a1450' };
function shell(k, c, o = {}) {
  const f = FLOORS.find((q) => q.id === k.name), face = (g) => ({ mat: 'glow', on: flat(g), off: flat(g, 0.86), ghost: true });
  const fx = o.open ? X + WALL : X;
  k.grid([-fx, 0, 0], [fx * 2, 0, 0], [0, 0, -D], 0.2, c.floor, { skip: (u, v) => hole(u - fx, -v) });
  if (!o.open) {
    k.grid([-X, H, -D], [W, 0, 0], [0, 0, D], 0.4, c.ceil ?? c.wall, { skip: (u, v) => hole(u - X, v - D) });
    k.grid([-X, 0, -D], [W, 0, 0], [0, H, 0], 0.28, c.wall);
    k.grid([-X, 0, 0], [0, 0, -D], [0, H, 0], 0.32, c.side ?? c.wall);
    k.grid([X, 0, -D], [0, 0, D], [0, H, 0], 0.32, c.side ?? c.wall);
    for (const s of [-1, 1]) {
      k.grid([s > 0 ? X : -X - WALL, 0, 0], [WALL, 0, 0], [0, H, 0], 6, '#000000', face(PAPER));
      if (o.skirt !== false) { k.box(s * (X - 0.05), 0, -D / 2, 0.1, 0.3, D, c.trim ?? c.floor, { r: 0.02 }); }
    }
    if (o.skirt !== false) k.box(0, 0, -D + 0.05, W, 0.3, 0.1, c.trim ?? c.floor, { r: 0.02 });
  }
  // slab: cut face, hatch throat, outer skin
  k.grid([-X - WALL, -SLAB, 0], [W + 2 * WALL, 0, 0], [0, SLAB, 0], 12, '#000000', face(PAPER));
  k.grid([-1, -SLAB, HOLE.z0], [2, 0, 0], [0, SLAB, 0], 0.4, c.hatch ?? c.floor);
  k.grid([-1, -SLAB, HOLE.z1], [0, 0, -2], [0, SLAB, 0], 0.4, c.hatch ?? c.floor);
  k.grid([1, -SLAB, HOLE.z0], [0, 0, 2], [0, SLAB, 0], 0.4, c.hatch ?? c.floor);
  for (const [x, z, w, d] of [[0, -0.94, 2.24, 0.12], [0, -3.06, 2.24, 0.12], [-1.06, -2, 0.12, 2], [1.06, -2, 0.12, 2]]) k.box(x, 0, z, w, 0.07, d, c.rim ?? '#f2c14e', { r: 0.02 });
  const h = o.open ? 0 : H;
  k.grid([X + WALL, -SLAB, 0], [0, 0, -D], [0, SLAB + h, 0], 1.6, c.skin ?? c.wall);
  k.grid([-X - WALL, -SLAB, -D], [0, 0, D], [0, SLAB + h, 0], 1.6, c.skin ?? c.wall);
  // floor plate lettering on the cut face
  const t = { ghost: true, tess: 0, curve: 5, mat: 'glow', on: flat(c.letter ?? f.ink), off: flat(c.letter ?? f.ink) };
  const plate = (n, y) => { const g = FLOORS[n]; if (!g) return; const ink = { ...t, on: flat(LETTER[g.id]), off: flat(LETTER[g.id]) }, x = -X + 0.42, w = k.textWidth('₹' + g.note, 0.6); k.text('₹' + g.note, x, y + 0.2, 0, 0.6, 0.02, '#000000', { ...ink, align: 'left' }); k.text(g.name, x + w + 0.32, y + 0.21, 0, 0.5, 0.02, '#000000', { ...ink, align: 'left' }); const e = x + w + 0.32 + k.textWidth(g.name, 0.5) + 0.3; k.poly([[e, y + 0.56], [e + 0.2, y + 0.24], [e + 0.4, y + 0.56]], 0.01, 0, 0, 0.004, '#000000', { ...ink, curve: 1 }); };
  const i = FLOORS.indexOf(f); if (i !== GROUND) plate(i + 1, -SLAB); else k.text('Below the street', -X + 0.42, -SLAB + 0.23, 0, 0.44, 0.02, '#000000', { ...t, align: 'left' });
  // the first room under the street has nothing above it, so it brings its own lid
  if (i === GROUND + 1) {
    k.grid([-X - WALL, H, 0], [W + 2 * WALL, 0, 0], [0, SLAB, 0], 12, '#000000', face(PAPER)); k.grid([-fx - WALL, H + SLAB, 0], [W + 2 * WALL, 0, 0], [0, 0, -D], 0.4, '#000000', { ...face('#6d6a58'), skip: (u, v) => hole(u - X - WALL, -v) });
    k.grid([-1, H, HOLE.z0], [2, 0, 0], [0, SLAB, 0], 0.4, c.hatch ?? c.floor); k.grid([-1, H, HOLE.z1], [0, 0, -2], [0, SLAB, 0], 0.4, c.hatch ?? c.floor); k.grid([1, H, HOLE.z0], [0, 0, 2], [0, SLAB, 0], 0.4, c.hatch ?? c.floor);
    k.grid([X + WALL, H, 0], [0, 0, -D], [0, SLAB, 0], 1.6, c.skin ?? c.wall); k.grid([-X - WALL, H, -D], [0, 0, D], [0, SLAB, 0], 1.6, c.skin ?? c.wall); plate(i, H);
  }
}
const pendant = (k, x, z, drop, c, on, off, r = 0.55) => {
  const y = H - drop; k.cyl(x, y + 0.35, z, 0.025, drop - 0.35, '#2b2b2b', { b: 0, seg: 6, tess: 2 });
  k.lathe(x, y, z, [[r, 0], [r * 0.92, 0.12], [r * 0.4, 0.36], [0.09, 0.44], [0, 0.46]], c, { smooth: true, tess: 0 });
  k.lathe(x, y + 0.01, z, [[0, 0.3], [r * 0.38, 0.3], [r * 0.9, 0.05]], '#fff6e0', { smooth: true, tess: 0 });
  k.panel(x, y + 0.06, z, r * 1.2, r * 1.2, [0, -1, 0], on, off);
};


// ---- ₹1 roof ---------------------------------------------------------------
function roof() {
  const k = new Kit('roof', 0.5), G = '#237a5d', DK = '#0f4636', CR = '#ffe6c4', PK = '#ee7d9a', YE = '#f7c548';
  shell(k, { floor: '#34906f', wall: G, skin: DK, hatch: DK, rim: YE }, { open: true });
  k.box(0, 0, -D + 0.12, W + 1, 0.75, 0.24, G); k.box(0, 0.75, -D + 0.12, W + 1.1, 0.12, 0.4, CR);
  for (const s of [-1, 1]) { k.box(s * (X + 0.38), 0, -D / 2, 0.24, 0.75, D, G); k.box(s * (X + 0.38), 0.75, -D / 2, 0.4, 0.12, D, CR); }
  // the sign: steel frame, bulb-lit letters
  const st = '#0c4031', z = -4.6;
  for (const x of [-4.3, -1.45, 1.45, 4.3]) { k.box(x, 0, z - 0.16, 0.14, 7.0, 0.14, st, { tess: 1.2 }); k.tube([[x, 3.4, z - 0.16], [x, 0, -5.3]], 0.05, st, { seg: 6 }); }
  for (const y of [2.72, 4.46, 6.9]) k.box(0, y, z - 0.1, 9.4, 0.12, 0.12, st, { tess: 1.2 });
  for (const x of [-2.87, 0, 2.87]) for (const s of [-1, 1]) k.tube([[x - 1.38 * s, 0.2, z - 0.16], [x + 1.38 * s, 2.7, z - 0.16]], 0.035, st, { seg: 5 });
  const L = { curve: 5, bevel: 0.02, tess: 0.6, on: [0.16, 0.09, 0.035], off: [0.26, 0.13, 0.05] };
  // a sign painter's drop shade behind the letters, so the name reads from across the street
  k.text('ARYAN', 0.11, 4.62 - 0.1, z - 0.34, 2.62, 0.06, '#c5341f', { curve: 5, tess: 0.6, track: 0.04 }); k.text('SHRIVASTAV', 0.08, 2.9 - 0.07, z - 0.34, 1.46, 0.06, '#c5341f', { curve: 5, tess: 0.6, track: 0.03 });
  k.text('ARYAN', 0, 4.62, z, 2.62, 0.3, '#fff2d2', { ...L, track: 0.04 }); k.text('SHRIVASTAV', 0, 2.9, z, 1.46, 0.28, '#fff2d2', { ...L, track: 0.03 });
  k.box(0, 2.13, z - 0.06, 6.5, 0.64, 0.1, '#0f3a2e', { r: 0.04, tess: 0.4 }); k.text('LOANS   LEDGERS   LANGUAGE MODELS', 0, 2.3, z, 0.36, 0.08, YE, { font: 'anek', on: [0.5, 0.32, 0.06], off: [0.55, 0.34, 0.06], tess: 0, curve: 3, track: 0.03 });
  for (const x of [-3.4, -1.1, 1.1, 3.4]) k.panel(x, 5.4, -3.4, 1.6, 1.6, [0, -0.1, -1], [2.6, 1.9, 1.1], [2.0, 1.2, 0.5], { hidden: true });
  for (const x of [-3, 0, 3]) k.panel(x, 2.6, -3.9, 2.4, 0.5, [0, -1, 0.5], [3, 2, 0.9], [3, 1.8, 0.7], { hidden: true });
  // black water tank, a fixture on every Indian roof
  k.at(3.95, 0, -2.3, () => {
    for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) k.box(a, 0, b, 0.11, 0.42, 0.11, CR);
    k.box(0, 0.42, 0, 1.35, 0.1, 1.35, CR);
    const p = [[0, 0], [0.6, 0]]; for (let i = 0; i < 5; i++) { const y = 0.05 + i * 0.2; p.push([0.63, y], [0.63, y + 0.11], [0.57, y + 0.14], [0.57, y + 0.18]); } p.push([0.6, 1.08], [0.38, 1.26], [0.22, 1.3], [0.22, 1.4], [0, 1.42]);
    k.lathe(0, 0.52, 0, p, '#1b2b27', { seg: 26, tess: 0 });
    k.tube([[-0.5, 0.66, 0.3], [-0.95, 0.66, 0.3], [-0.95, 0.1, 0.3], [-1.7, 0.1, 0.3]], 0.05, PK, { seg: 8, bend: 0.12 });
  });
  k.at(-3.9, 0, -1.5, () => { k.box(0, 0.12, 0, 1.3, 0.86, 0.6, CR, { r: 0.08, tess: 0.3 }); k.torus(-0.2, 0.55, 0.31, 0.31, 0.03, DK); for (let i = 0; i < 4; i++) k.box(-0.2, 0.535, 0.32, 0.6, 0.03, 0.02, DK, { r: 0, rz: (i * Math.PI) / 4 }); for (let i = 0; i < 5; i++) k.box(0.42, 0.3 + i * 0.1, 0.305, 0.26, 0.04, 0.02, '#d9b88c', { r: 0 }); }, { ry: 0.35 });
  k.at(-4.5, 0, -3.5, () => { k.cyl(0, 0, 0, 0.06, 0.9, CR); k.lathe(0, 1.0, 0, [[0.05, 0], [0.42, 0.1], [0.62, 0.3], [0.6, 0.32], [0.4, 0.14], [0, 0.05]], PK, { rx: 0.9, ry: 0.5, smooth: true, tess: 0 }); });
  for (const [x, zz, s] of [[2.35, -3.9, 1], [-2.5, -3.7, 0.8]]) k.at(x, 0, zz, () => { k.cyl(0, 0, 0, 0.22, 0.5, CR); k.cyl(0, 0.5, 0, 0.32, 0.12, PK, { r2: 0.05 }); }, { s });
  // winch over the hatch
  for (const [a, b] of [[-1.3, 0.95], [1.3, 0.95], [-1.3, -0.95], [1.3, -0.95]]) k.tube([[a, 0, b - 2], [a * 0.1, 2.05, -2]], 0.055, YE, { seg: 8 });
  k.cyl(0, 1.98, -2, 0.12, 0.16, YE);
  k.box(-2.25, 0.02, -1.5, 1.9, 0.12, 1.9, PK, { ry: 0.22, r: 0.04 }); k.torus(-2.25, 0.2, -1.2, 0.16, 0.03, CR, { rx: Math.PI / 2 });
  return k;
}

// ---- ₹2 front desk ---------------------------------------------------------
function desk() {
  const k = new Kit('desk', 0.38), R = '#ea5a41', DK = '#8e2015', CR = '#ffe3bd', GO = '#f2b23e', TE = '#14474b';
  shell(k, { floor: '#c23a26', wall: R, side: '#dd4a33', ceil: '#d5442e', trim: DK, skin: DK, hatch: DK, letter: '#a3230f' });
  for (let i = 0; i < 9; i++) k.box(-4.4 + i * 1.1, 0.3, -5.44, 0.16, 4.6, 0.1, '#f7745a', { r: 0.03, tess: 0.9 });
  k.box(0, 4.92, -5.4, 10, 0.14, 0.2, GO, { mat: 'metal' });
  // the scanner: a phone the size of a wardrobe
  k.at(...S.scanner.p, () => {
    k.box(0, 0, 0, 2.5, 0.24, 1.3, DK, { r: 0.08 }); k.box(0, 0.24, 0, 2.05, 4.0, 0.34, TE, { r: 0.16, seg: 3, tess: 0.6 }); k.box(0, 0.44, 0.17, 1.8, 3.6, 0.04, '#0b2426', { r: 0.02 });
    k.panel(0, 2.24, 0.24, 1.7, 3.4, [0, 0, 1], [0.5, 1.9, 1.6], [0.14, 0.7, 0.58], { c: '#0a4a45', gon: [0.02, 0.22, 0.19], goff: [0.01, 0.12, 0.1] });
    const g = { mat: 'glow', on: [0.5, 1.7, 1.4], off: [0.2, 0.9, 0.68], ghost: true, r: 0.01, tess: 0 };
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) { k.box(sx * 0.5, 2.42 + sy * 0.8 - 0.03, 0.27, 0.32, 0.07, 0.02, '#fff', g); k.box(sx * 0.63, 2.42 + sy * 0.67 - 0.13, 0.27, 0.07, 0.3, 0.02, '#fff', g); }
    k.box(0, 3.98, 0.2, 0.4, 0.07, 0.03, '#0b2426', { r: 0.02 }); k.box(1.05, 2.7, 0, 0.06, 0.5, 0.14, GO, { r: 0.02 });
  }, { ry: S.scanner.ry });
  k.at(-3.05, 0, -3.4, () => {
    k.box(0, 0, 0, 3.0, 1.12, 0.9, CR, { r: 0.12, seg: 2, tess: 0.24 }); k.box(0, 1.12, 0.02, 3.2, 0.12, 1.1, DK, { r: 0.05, tess: 0.4 }); k.box(0, 0.42, 0.455, 2.5, 0.1, 0.03, GO, { r: 0.01, mat: 'metal', ghost: true }); k.box(0, 0.68, 0.455, 2.5, 0.1, 0.03, GO, { r: 0.01, mat: 'metal', ghost: true });
    k.lathe(-1.05, 1.24, 0.2, [[0.19, 0], [0.19, 0.03], [0.14, 0.1], [0.03, 0.15], [0.03, 0.19], [0, 0.2]], GO, { mat: 'metal', smooth: true }); k.box(0.2, 1.24, 0.05, 0.9, 0.04, 0.6, '#14474b', { r: 0.02 });
  }, { ry: 0.2 });
  for (const x of [-4.4, -1.7]) k.at(x, 0, -0.95, () => { k.cyl(0, 0, 0, 0.2, 0.05, GO, { mat: 'metal' }); k.cyl(0, 0.05, 0, 0.035, 0.85, GO, { mat: 'metal', b: 0.01, seg: 10 }); k.sph(0, 0.96, 0, 0.08, GO, { mat: 'metal', seg: 12 }); });
  k.tube([[-4.4, 0.86, -0.95], [-3.7, 0.55, -0.95], [-2.4, 0.55, -0.95], [-1.7, 0.86, -0.95]], 0.05, DK, { bend: 0.7, n: 18, seg: 8 });
  k.at(4.4, 0, -0.9, () => { k.lathe(0, 0, 0, [[0.2, 0], [0.32, 0.5], [0.34, 0.56], [0.26, 0.56]], CR); const r = rng(4); for (let i = 0; i < 11; i++) { const a = i * 2.4, q = 0.3 + r() * 0.25; k.sph(Math.cos(a) * q * 0.55, 0.9 + r() * 0.55, Math.sin(a) * q * 0.55, 0.2, '#1f7a5a', { s: [0.4, 1.6, 0.18], ry: a, rx: 0.5, seg: 9 }); } });
  for (const x of [-2.7, 2.7]) pendant(k, x, -2.3, 1.0, CR, [50, 36, 24], [0.9, 0.5, 0.4], 0.6);
  return k;
}

// ---- ₹5 the forest: ground, stones and grow lights; the trees are the model --
function forest() {
  const k = new Kit('forest', 0.4), G = '#3fae6c', DK = '#125236', CR = '#fdf0cf';
  shell(k, { floor: '#4fb86f', wall: '#37a068', side: '#2f945e', ceil: '#2c8a58', trim: DK, skin: DK, hatch: '#7a4a2a', letter: '#125236', rim: '#7a4a2a' }, { skirt: false });
  const r = rng(11), trunk = (x, z, w, h, c) => k.poly([[-w, 0], [w, 0], [w * 0.7, h], [-w * 0.7, h]], 0.03, x, 0, z, c, { tess: 1.4 });
  for (let i = 0; i < 13; i++) trunk(-4.7 + i * 0.78 + r() * 0.3, -5.46, 0.09 + r() * 0.14, 5.5, i % 2 ? '#2f945e' : '#48bd7a');
  for (const [x, z, a, b, c] of [[-3.4, -4.4, 1.9, 0.5, G], [3.5, -4.5, 1.9, 0.62, G], [0.2, -5.1, 2.0, 0.42, '#48b56f'], [-4.6, -1.4, 0.9, 0.3, '#5cc47c'], [4.4, -1.2, 1.0, 0.34, '#5cc47c']]) k.sph(x, 0, z, 1, c, { s: [a, b, a * 0.62], seg: 26 });
  for (let i = 0; i < 90; i++) { const x = -4.8 + r() * 9.6, z = -0.2 - r() * 4.9; if (hole(x * 0.8, z)) continue; k.lathe(x, 0, z, [[0.035, 0], [0, 0.16 + r() * 0.2]], r() > 0.5 ? '#6fd08c' : '#2f945e', { seg: 4, tess: 0, rz: (r() - 0.5) * 0.7 }); }
  for (const [x, z, s] of [[-1.6, -0.8, 0.3], [-2.2, -1.0, 0.2], [1.6, -3.5, 0.34], [2.1, -0.6, 0.22], [-1.5, -3.6, 0.26]]) k.sph(x, 0.04, z, s, CR, { s: [1.2, 0.6, 0.9], seg: 12, ry: s * 9 });
  for (const [x, z, s] of [[-2.9, -0.8, 1], [-2.62, -0.95, 0.7], [2.75, -0.75, 0.9], [4.0, -2.6, 0.8]]) k.at(x, 0, z, () => { k.cyl(0, 0, 0, 0.07, 0.26, CR, { r2: 0.05, seg: 10 }); k.lathe(0, 0.2, 0, [[0.24, 0], [0.22, 0.09], [0.12, 0.19], [0, 0.22]], '#e2483d', { smooth: true, seg: 16 }); for (const a of [0, 2, 4]) k.sph(Math.cos(a) * 0.13, 0.36, Math.sin(a) * 0.13, 0.035, CR, { seg: 7 }); }, { s });
  for (const x of [-3.2, 3.2]) { k.box(x, H - 0.3, -2.7, 2.6, 0.16, 1.5, DK, { r: 0.05 }); k.panel(x, H - 0.31, -2.7, 2.4, 1.3, [0, -1, 0], [15, 14, 9], [0.12, 0.3, 0.2]); }
  k.panel(0, H - 0.06, -4.5, 3, 0.5, [0, -1, 0], [10, 9.4, 6], [0.08, 0.2, 0.14]);
  return k;
}

// ---- ₹10 payments: wood, brass and pneumatic tubes --------------------------
function payments() {
  const k = new Kit('payments', 0.55), WD = '#a8633a', DK = '#6a3a20', LT = '#c98350', BR = '#e9a93a', CR = '#ffe9c7';
  shell(k, { floor: '#8a4c2b', wall: WD, side: '#9a5832', ceil: '#8f5130', trim: DK, skin: DK, hatch: DK, letter: '#6a3a20' });
  k.box(0, 0.02, -2, 6.4, 0.03, 3.4, '#b5452f', { r: 0.01, tess: 0.3 });
  // teller windows
  k.box(0, 0, -4.7, 10, 1.25, 1.0, DK, { r: 0.05, tess: 0.5 }); k.box(0, 1.25, -4.6, 10, 0.12, 1.3, LT, { r: 0.04, tess: 0.6 });
  for (let i = 0; i < 7; i++) k.box(-4.2 + i * 1.4, 0.22, -4.18, 1.1, 0.8, 0.05, WD, { r: 0.04, tess: 0.5 });
  for (const x of [-2.9, 0, 2.9]) {
    const s = new THREE.Shape(); s.moveTo(-1.42, 0); s.lineTo(1.42, 0); s.lineTo(1.42, 2.75); s.lineTo(-1.42, 2.75); const h = new THREE.Path(); h.moveTo(-0.95, 0.12); h.lineTo(-0.95, 1.35); h.absarc(0, 1.35, 0.95, Math.PI, 0, true); h.lineTo(0.95, 0.12); s.holes.push(h);
    k.extrude(s, 0.16, x, 1.37, -4.9, LT, { bevel: 0.02, tess: 0.6, curve: 10 }); k.box(x, 1.4, -5.4, 2.4, 2.4, 0.04, CR, { r: 0, tess: 0.6 });
    for (let i = -3; i <= 3; i++) k.cyl(x + i * 0.24, 1.48, -4.8, 0.022, Math.sqrt(Math.max(0, 0.9 - (i * 0.24) ** 2)) + 1.32, BR, { mat: 'metal', b: 0, seg: 7, tess: 1 });
  }
  k.box(0, 4.12, -4.95, 9.2, 0.7, 0.3, DK, { r: 0.05, tess: 0.6 }); k.text('ONE REQUEST, ONE PAYOUT', 0, 4.31, -4.79, 0.36, 0.04, BR, { font: 'anek', track: 0.05, tess: 0, mat: 'metal' });
  // outbox pedestal with the big button (cap is a moving part)
  k.at(...S.button, () => { k.cyl(0, 0, 0, 0.62, 0.14, DK); k.cyl(0, 0.14, 0, 0.44, 0.96, LT, { r2: 0.5 }); k.text('OUTBOX', 0, 0.62, 0.45, 0.19, 0.04, DK, { font: 'anek', tess: 0, ghost: true }); k.cyl(0, 1.1, 0, 0.62, 0.12, BR, { mat: 'metal' }); });
  // inbox machine
  k.at(...S.inbox, () => {
    k.box(0, 0, 0, 1.9, 0.5, 1.2, DK, { r: 0.06 }); k.box(0, 0.5, 0, 1.7, 1.9, 1.05, '#8c2f22', { r: 0.12, seg: 2, tess: 0.4 }); k.torus(0, 1.62, 0.54, 0.42, 0.06, BR, { mat: 'metal' }); k.cyl(0, 1.62, 0.5, 0.4, 0.04, '#2a120a', { rx: Math.PI / 2 });
    k.box(0, 0.72, 0.54, 1.1, 0.3, 0.06, '#2a120a', { r: 0.03 }); k.box(0, 0.5, 0.72, 1.3, 0.1, 0.5, BR, { r: 0.03, mat: 'metal' }); k.text('INBOX', 0, 2.13, 0.53, 0.26, 0.04, CR, { font: 'anek', track: 0.08, tess: 0 });
    for (const [i, c] of [[-0.5, '#3f8fb0'], [0, '#e9a93a'], [0.5, '#5aa56c']]) { k.box(i, 2.4, 0.1, 0.36, 0.34, 0.5, c, { r: 0.05 }); k.box(i, 2.74, 0.1, 0.12, 0.08, 0.3, CR, { r: 0.02 }); }
  });
  k.at(...S.bin, () => { k.lathe(0, 0, 0, [[0.34, 0], [0.42, 0.72], [0.45, 0.74], [0.45, 0.8], [0.39, 0.8], [0.32, 0.1], [0, 0.1]], '#3a3f45', { seg: 18 }); });
  const T = { mat: 'glass', seg: 14, bend: 0.5 }; k.tube(S.tubeOut, 0.2, '#ffe9c7', T); k.tube(S.tubeDup, 0.2, '#ffe9c7', T);
  for (const p of [S.tubeOut, S.tubeDup]) for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1], v = Math.abs(b[1] - a[1]) > 0.5; for (const f of [0.28, 0.72]) k.torus(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, 0.21, 0.035, BR, { mat: 'metal', seg: 14, ts: 6, ...(v ? { rx: Math.PI / 2 } : { ry: Math.PI / 2 }) }); }
  for (const x of [-1.5, 1.7]) pendant(k, x, -2.9, 0.75, '#2f7a5a', [56, 40, 22], [1.4, 0.8, 0.35], 0.5);
  k.panel(0, 3.6, -5.2, 8, 0.5, [0, -1, 0.3], [10, 7, 3.6], [1.2, 0.65, 0.25], { hidden: true });
  return k;
}

// ---- ₹20 counting room -----------------------------------------------------
function counting() {
  const k = new Kit('counting', 0.55), W1 = '#d9de5a', DK = '#5f6a17', LT = '#eef0a0', OR = '#ee7a30', CR = '#fff8d8';
  shell(k, { floor: '#aab733', wall: W1, side: '#ccd24a', ceil: '#c0c843', trim: DK, skin: DK, hatch: DK, letter: '#4c5611', rim: OR });
  k.box(0, 0, -4.35, 9.6, 0.9, 1.6, DK, { r: 0.07, tess: 0.5 }); k.box(0, 0.9, -4.35, 9.8, 0.1, 1.75, LT, { r: 0.04, tess: 0.4 });
  S.columns.forEach(([x, name]) => { k.cyl(x, 1.0, S.colZ, 0.6, 0.1, OR); k.text(name, x, 0.36, -3.53, 0.3, 0.03, CR, { font: 'anek', tess: 0 }); k.lathe(x, 1.1, S.colZ, [[0.5, 0], [0.5, 2.7]], '#ffffff', { mat: 'glass', seg: 20 }); k.torus(x, 3.8, S.colZ, 0.5, 0.045, OR, { rx: Math.PI / 2 }); });
  // coin conveyor along the top
  k.box(0, 4.42, S.colZ, 9.8, 0.12, 0.62, DK, { r: 0.04, tess: 0.6 }); k.box(0, 4.54, S.colZ + 0.3, 9.8, 0.1, 0.05, OR, { r: 0.02 }); k.box(0, 4.54, S.colZ - 0.3, 9.8, 0.1, 0.05, OR, { r: 0.02 }); for (let i = 0; i < 11; i++) k.cyl(-4.7 + i * 0.94, 4.36, S.colZ - 0.28, 0.07, 0.56, OR, { rx: Math.PI / 2, seg: 10 });
  // the open ledger and a short stack of books, low enough to leave the labels readable
  k.at(-3.3, 0, -1.35, () => { k.box(0, 0, 0, 2.0, 0.05, 1.15, '#b5452f', { r: 0.02 }); for (const q of [-1, 1]) { k.box(q * 0.47, 0.05, 0, 0.9, 0.1, 1.02, CR, { r: 0.03, rz: q * -0.04 }); for (let i = 0; i < 6; i++) k.box(q * 0.47, 0.155, -0.36 + i * 0.14, 0.66 - ((i * 5) % 3) * 0.08, 0.008, 0.03, DK, { r: 0, tess: 0, ghost: true, rz: q * -0.04 }); } }, { ry: 0.28 });
  for (let i = 0; i < 2; i++) { const c = ['#b5452f', '#2f7a5a'][i]; k.at(4.15, i * 0.2, -2.55, () => { k.box(0, 0, 0, 1.0, 0.2, 0.7, c, { r: 0.03 }); k.box(0.03, 0.03, 0.02, 0.98, 0.14, 0.68, CR, { r: 0.01 }); }, { ry: 0.2 - i * 0.35 }); }
  for (const x of [-2.6, 2.6]) pendant(k, x, -2.2, 0.8, OR, [44, 40, 26], [0.6, 0.6, 0.2], 0.5);
  k.panel(0, H - 0.05, -3.2, 6, 0.4, [0, -1, 0], [8, 7.4, 4.4], [0.1, 0.12, 0.04]);
  return k;
}

// ---- ₹50 the archive: 19 cabinets; the 1,900 drawers are instanced ----------
function archive() {
  const k = new Kit('archive', 0.36), DK = '#0e5f7d', CR = '#e8fbff', OR = '#ff8a3c';
  shell(k, { floor: '#1a8fb0', wall: '#2aa9ca', side: '#2aa9ca', ceil: '#1f97b8', trim: DK, skin: DK, hatch: DK, letter: '#0b5570', rim: OR }, { skirt: false });
  for (const [x, z, ry, w] of S.cabinets) k.at(x, 0, z, () => { k.box(0, 0, 0, w, 5.1, 0.5, DK, { r: 0.03, tess: 0.7 }); k.box(0, 5.1, 0.02, w, 0.1, 0.56, CR, { r: 0.02, tess: 0.9 }); }, { ry });
  // rolling ladder
  k.at(-3.2, 0, -4.1, () => { for (const s of [-0.34, 0.34]) k.tube([[s, 0, 0.75], [s, 4.7, -0.45]], 0.05, OR, { seg: 7 }); for (let i = 1; i < 10; i++) k.cyl(-0.34, i * 0.47, 0.75 - i * 0.12, 0.035, 0.68, OR, { rz: -Math.PI / 2, seg: 7, b: 0 }); });
  // reading desk with a query terminal
  k.at(3.1, 0, -1.35, () => { k.box(0, 0.84, 0, 2.0, 0.1, 1.0, CR, { r: 0.04, tess: 0.3 }); for (const a of [-0.86, 0.86]) k.box(a, 0, 0, 0.1, 0.84, 0.9, DK); k.box(-0.15, 0.94, -0.16, 0.9, 0.06, 0.4, DK, { r: 0.03 }); k.box(-0.15, 1.0, -0.2, 1.0, 0.72, 0.1, DK, { r: 0.05, rx: -0.12 }); k.panel(-0.15, 1.36, -0.135, 0.84, 0.54, [0, 0.12, 1], [1.4, 2.4, 2.6], [1.0, 1.9, 2.1], { gon: [0.3, 0.9, 1.0], goff: [0.25, 0.8, 0.9] }); k.cyl(0.72, 0.94, 0, 0.14, 0.04, OR); k.tube([[0.72, 0.96, 0], [0.72, 1.5, 0], [0.45, 1.75, 0.1]], 0.03, OR, { bend: 0.2, seg: 6 }); k.lathe(0.42, 1.62, 0.1, [[0.2, 0], [0.06, 0.18], [0, 0.18]], OR, { seg: 16 }); k.panel(0.42, 1.63, 0.1, 0.2, 0.2, [0, -1, 0], [40, 30, 16], [18, 12, 6]); }, { ry: -0.35 });
  k.at(-3.9, 0, -1.2, () => { k.box(0, 0, 0, 0.9, 0.6, 0.7, OR, { r: 0.05 }); for (let i = 0; i < 7; i++) k.box(-0.32 + i * 0.1, 0.35, 0, 0.03, 0.5 + (i % 3) * 0.05, 0.56, CR, { r: 0.005, rz: 0.06 }); }, { ry: 0.4 });
  for (const x of [-2.7, 0, 2.7]) k.panel(x, H - 0.05, -2.7, 1.5, 1.0, [0, -1, 0], [15, 18, 19], [0.1, 0.32, 0.42]);
  return k;
}

// ---- ₹100 night shift ------------------------------------------------------
function night() {
  const k = new Kit('night', 0.34), WL = '#b3a5ea', DK = '#4b3891', LT = '#d6ccfa', YE = '#ffd35a', PK = '#ff7f9f', CR = '#fff4e2';
  shell(k, { floor: '#8574cf', wall: WL, side: '#a596e2', ceil: '#9686d8', trim: DK, skin: DK, hatch: DK, letter: '#3d2b82', rim: YE });
  // window with a paper moon
  k.box(0, 1.7, -5.46, 4.3, 3.1, 0.08, DK, { r: 0.04, tess: 0.7 }); k.grid([-2, 1.85, -5.4], [4, 0, 0], [0, 2.8, 0], 0.7, '#2a1c66', { on: [0.012, 0.008, 0.05], off: [0.012, 0.008, 0.05] });
  k.cyl(1.0, 3.85, -5.4, 0.5, 0.03, CR, { rx: Math.PI / 2, seg: 30, mat: 'glow', on: flat('#ffe9b0'), off: flat('#ffe9b0'), ghost: true }); const r = rng(5); for (let i = 0; i < 16; i++) k.sph(-1.8 + r() * 3.6, 2.2 + r() * 2.3, -5.38, 0.025 + r() * 0.02, '#fff', { seg: 6, mat: 'glow', on: flat('#fff4d6'), off: flat('#fff4d6'), ghost: true });
  k.box(0, 1.85, -5.36, 0.1, 2.8, 0.06, LT, { ghost: true }); k.box(0, 3.2, -5.36, 4.1, 0.1, 0.06, LT, { ghost: true });
  const table = (x, z, w, ry, f) => k.at(x, 0, z, () => { k.box(0, 0.86, 0, w, 0.1, 0.95, CR, { r: 0.04, tess: 0.3 }); for (const s of [-1, 1]) k.box(s * (w / 2 - 0.12), 0, 0, 0.1, 0.86, 0.8, DK); f?.(); }, { ry });
  const screen = (x, y, z, w, h, c, ry = 0) => k.at(x, y, z, () => { k.cyl(0, 0, 0, 0.16, 0.04, DK); k.box(0, 0.04, 0, 0.06, 0.24, 0.05, DK); k.box(0, 0.24, 0, w, h, 0.07, DK, { r: 0.03 }); k.panel(0, 0.24 + h / 2, 0.05, w - 0.1, h - 0.1, [0, 0, 1], c.map((v) => v * 2.4), c.map((v) => v * 2), { gon: c.map((v) => v * 0.5), goff: c.map((v) => v * 0.45) }); for (let i = 0; i < 5; i++) k.box(-w / 2 + 0.16 + ((i * 7) % 3) * 0.06 + 0.16, 0.36 + i * 0.1, 0.052, 0.26 + ((i * 5) % 4) * 0.06, 0.035, 0.01, CR, { mat: 'glow', on: [0.9, 0.9, 0.9], off: [0.9, 0.9, 0.9], r: 0, tess: 0, ghost: true }); }, { ry });
  table(-3.5, -4.2, 2.3, 0.12, () => { screen(0.45, 0.96, -0.22, 1.0, 0.7, [0.35, 0.9, 0.75], -0.1); k.box(0.3, 0.96, 0.22, 0.7, 0.04, 0.24, DK, { r: 0.02 }); k.cyl(1.0, 0.96, 0.2, 0.09, 0.18, PK); });
  table(1.1, -4.55, 2.1, -0.06, () => { screen(-0.5, 0.96, -0.22, 0.95, 0.7, [0.95, 0.6, 0.3], 0.1); for (let i = 0; i < 6; i++) k.box(0.5, 0.96 + i * 0.12, 0, 0.7, 0.12, 0.5, [PK, YE, '#59c3a5'][i % 3], { r: 0.02, ry: (i % 2 ? 1 : -1) * 0.06 }); });
  // the review belt and its gate
  k.at(S.gate[0], 0, S.gate[2], () => { k.box(0, 0.5, 0, 2.9, 0.16, 0.86, DK, { r: 0.08 }); for (const x of [-1.2, 0, 1.2]) k.box(x, 0, 0, 0.12, 0.5, 0.7, DK); k.box(0, 0.66, 0, 2.8, 0.03, 0.74, '#2a1c66', { r: 0.01 }); for (const z of [-0.5, 0.5]) k.box(0.35, 0.5, z, 0.2, 1.9, 0.14, YE, { r: 0.05 }); k.box(0.35, 2.3, 0, 1.3, 0.5, 1.3, YE, { r: 0.08 }); k.text('WinSec', 0.35, 2.43, 0.65, 0.25, 0.03, DK, { font: 'anek', tess: 0 }); });
  // endless spec scroll
  k.at(-4.0, 0, -1.7, () => { k.box(0, 0, -0.1, 1.0, 1.0, 0.5, DK, { r: 0.06 }); k.box(0, 0.98, 0, 1.2, 0.08, 0.7, LT, { r: 0.03, rx: 0.4 }); for (let i = 0; i < 9; i++) { const a = i / 9; k.box(0, a < 0.2 ? 1.02 : 0.03, 0.34 + (a < 0.2 ? 0 : (i - 2) * 0.22), 0.72, 0.02, 0.24, CR, { r: 0, rx: i < 1 ? 0.4 : Math.sin(i * 1.4) * 0.16, tess: 0 }); } k.box(0, 0.05, 0.36, 0.72, 1.0, 0.02, CR, { r: 0, rx: -0.05, tess: 0.25 }); for (let i = 0; i < 7; i++) k.box(-0.05 + (i % 2) * 0.05, 0.2 + i * 0.11, 0.375, 0.44, 0.03, 0.02, DK, { r: 0, tess: 0, ghost: true }); }, { ry: 0.45 });
  for (const x of [-3.3, 3.3]) pendant(k, x, -2.9, 0.8, YE, [46, 38, 30], [1.6, 1.1, 0.6], 0.5);
  k.panel(0, H - 0.05, -2.2, 4, 0.5, [0, -1, 0], [9, 8.6, 10], [0.1, 0.08, 0.2]);
  return k;
}

// ---- ₹200 engine room ------------------------------------------------------
function engine() {
  const k = new Kit('engine', 0.42), YE = '#ffc53a', DK = '#3a2a12', OR = '#f0762b', CR = '#fff3d2', GR = '#6b5a3a';
  shell(k, { floor: '#d9932a', wall: YE, side: '#f7b62c', ceil: '#eaa626', trim: DK, skin: '#a86a10', hatch: DK, letter: '#6b430a', rim: DK });
  for (let i = -8; i <= 8; i++) k.poly([[0, 0], [0.24, 0], [0.44, 0.3], [0.2, 0.3]], 0.01, i * 0.58 - 0.2, 0.004, -0.12, DK, { rx: -Math.PI / 2, tess: 0 });
  // racking for fifteen containers
  for (const x of [-4.55, -2.7, -0.9, 0.9, 2.7, 4.55]) for (const z of [-5.05, -3.75]) k.box(x, 0, z, 0.12, 4.1, 0.12, DK, { r: 0.02, tess: 0.8 });
  for (const y of [0.18, 1.45, 2.72]) for (const z of [-5.05, -3.75]) k.box(0, y, z, 9.2, 0.12, 0.1, DK, { r: 0.02, tess: 0.8 });
  // crane rail, pipes, gauges, helm
  k.box(0, 4.85, S.craneZ, 9.9, 0.22, 0.3, OR, { r: 0.04, tess: 0.7 }); k.box(0, 4.8, S.craneZ, 9.9, 0.05, 0.42, DK, { r: 0.01, tess: 0.9 });
  k.tube([[-4.7, 0, -0.6], [-4.7, 4.3, -0.6], [-4.7, 4.3, -5.2]], 0.16, OR, { seg: 12, bend: 0.4 }); k.tube([[4.7, 0, -0.5], [4.7, 3.9, -0.5], [4.7, 3.9, -5.2]], 0.13, '#3f8fb0', { seg: 12, bend: 0.4 });
  for (const y of [0.9, 2.4]) { k.torus(-4.7, y, -0.6, 0.19, 0.05, DK, { rx: Math.PI / 2, seg: 16 }); k.torus(4.7, y, -0.5, 0.16, 0.05, DK, { rx: Math.PI / 2, seg: 16 }); }
  k.at(-3.0, 0, -1.6, () => { k.box(0, 0, 0, 1.9, 0.95, 0.8, GR, { r: 0.06, tess: 0.4 }); k.box(0, 0.93, 0.06, 1.9, 0.72, 0.16, DK, { r: 0.05, rx: -0.55 }); for (const x of [-0.58, 0, 0.58]) { k.cyl(x, 1.22, 0.02, 0.23, 0.05, CR, { rx: Math.PI / 2 - 0.55, seg: 20 }); k.torus(x, 1.245, 0.065, 0.23, 0.03, OR, { rx: -0.55, seg: 20 }); } for (let i = 0; i < 6; i++) k.sph(-0.7 + i * 0.28, 0.72, 0.41, 0.05, i % 3 ? '#4fbf7a' : '#e2483d', { seg: 9, mat: 'glow', on: i % 3 ? [0.05, 0.5, 0.16] : [0.7, 0.06, 0.04], off: i % 3 ? [0.05, 0.6, 0.2] : [0.8, 0.07, 0.05], ghost: true }); }, { ry: 0.3 });
  k.at(...S.helm, () => { k.cyl(0, 0, 0, 0.42, 0.12, DK); k.cyl(0, 0.12, 0, 0.11, 1.3, GR); });
  for (const x of [-2.6, 2.6]) pendant(k, x, -2.3, 0.62, DK, [48, 40, 26], [0.7, 0.45, 0.15], 0.5);
  k.panel(0, H - 0.05, -2.8, 5, 0.4, [0, -1, 0], [9, 7.8, 5], [0.12, 0.08, 0.02]);
  return k;
}

// ---- ₹500 evidence room ----------------------------------------------------
function evidence() {
  const k = new Kit('evidence', 0.42), WL = '#b9b9b0', DK = '#4a4a46', LT = '#dddbd0', RD = '#c8452f', CR = '#f6f1df';
  shell(k, { floor: '#92918a', wall: WL, side: '#acaca3', ceil: '#a0a098', trim: DK, skin: '#77745f', hatch: DK, letter: '#4d4b40', rim: RD });
  // block joints
  for (let j = 1; j < 7; j++) k.box(0, j * 0.8, -5.485, 10, 0.03, 0.03, '#94948c', { r: 0, tess: 1.4, ghost: true });
  for (const y of [0.62, 2.28, 3.94]) { k.box(0, y, -4.75, 9.4, 0.1, 1.1, LT, { r: 0.03, tess: 0.3 }); k.box(0, y - 0.06, -4.21, 9.4, 0.16, 0.06, DK, { r: 0.02, tess: 0.9 }); }
  for (const x of [-4.7, -1.57, 1.57, 4.7]) for (const z of [-5.25, -4.25]) k.box(x, 0, z, 0.1, 5.1, 0.1, DK, { r: 0.02, tess: 0.9 });
  // string from exhibit to exhibit
  const ex = S.exhibits.map(([, x, y]) => [x, y - 0.13, -4.15]); for (let i = 0; i < ex.length - 1; i++) { const a = ex[i], b = ex[i + 1]; k.tube([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.06, -4.1], b], 0.018, RD, { seg: 5, bend: 0.4 }); }
  for (const [, x, y] of S.exhibits) { k.box(x, y - 0.24, -4.16, 0.3, 0.2, 0.02, CR, { r: 0.01, tess: 0 }); k.sph(x, y - 0.13, -4.14, 0.035, RD, { seg: 8 }); }
  // interview table and lamp
  k.at(-3.3, 0, -1.7, () => { k.box(0, 0.86, 0, 2.2, 0.1, 1.1, LT, { r: 0.04, tess: 0.3 }); for (const a of [-0.95, 0.95]) for (const b of [-0.4, 0.4]) k.box(a, 0, b, 0.09, 0.86, 0.09, DK); k.box(0.2, 0.96, 0.05, 0.9, 0.05, 0.66, '#d9a45c', { ry: 0.15, r: 0.01 }); k.box(0.2, 1.01, 0.05, 0.72, 0.02, 0.52, CR, { ry: 0.05, r: 0.005 }); k.cyl(-0.7, 0.96, 0, 0.1, 0.2, RD); }, { ry: 0.2 });
  k.at(3.6, 0, -1.4, () => { for (let i = 0; i < 3; i++) k.box(0, i * 0.52, 0, 1.2 - i * 0.12, 0.5, 0.9, '#d9a45c', { r: 0.02, ry: i * 0.16, tess: 0.4 }); k.box(0, 0.34, 0.46, 0.5, 0.14, 0.02, CR, { r: 0 }); }, { ry: -0.25 });
  for (const x of [-3, 0, 3]) { k.box(x, H - 0.24, -3.4, 1.9, 0.12, 0.34, DK, { r: 0.03 }); k.panel(x, H - 0.25, -3.4, 1.8, 0.24, [0, -1, -0.25], [52, 42, 25], [0.5, 0.5, 0.45]); }
  pendant(k, -3.2, -1.7, 1.9, RD, [62, 46, 24], [6, 4.6, 2.6], 0.5);
  return k;
}

// ---- ₹2000 the vault -------------------------------------------------------
function vault() {
  const k = new Kit('vault', 0.4), M = '#d0358c', DK = '#7a1450', LT = '#ee6fb2', GO = '#f7b733', CR = '#fff0df', [cx, cy, wz] = S.door, R = 2.12;
  shell(k, { floor: '#b52a78', wall: '#f0a640', side: M, ceil: '#b52a78', trim: DK, skin: DK, hatch: DK, letter: '#7a1450', rim: GO }, { skirt: false });
  // wall with a round opening
  // meshed in rings around the opening, so the light falls off smoothly
  { const A = Array.from({ length: 168 }, (_, i) => (i / 168) * Math.PI * 2); for (const [x, y] of [[-X, 0], [X, 0], [X, H], [-X, H]]) A.push((Math.atan2(y - cy, x - cx) + Math.PI * 2) % (Math.PI * 2)); A.sort((a, b) => a - b); const N = 24, pos = [], nor = [], idx = [], q = A.length;
    for (const a of A) { const c = Math.cos(a), d = Math.sin(a), far = Math.min(c > 0 ? (X - cx) / c : c < 0 ? (-X - cx) / c : 1e9, d > 0 ? (H - cy) / d : d < 0 ? -cy / d : 1e9); for (let n = 0; n <= N; n++) { const r = R + (far - R) * (n / N) ** 1.5; pos.push(cx + c * r, cy + d * r, wz); nor.push(0, 0, 1); } }
    for (let i = 0; i < q; i++) for (let n = 0; n < N; n++) { const a = i * (N + 1) + n, b = ((i + 1) % q) * (N + 1) + n; idx.push(a, a + 1, b + 1, a, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); k.add(g, M, { tess: 0 });
    const s = new THREE.Shape(); s.absarc(cx, cy, R + 0.06, 0, Math.PI * 2, false); const h = new THREE.Path(); h.absarc(cx, cy, R, 0, Math.PI * 2, true); s.holes.push(h); k.extrude(s, 0.5, 0, 0, wz - 0.51, M, { curve: 30, tess: 0.5 }); }
  k.torus(cx, cy, wz + 0.02, R + 0.12, 0.17, GO, { mat: 'metal', seg: 56, ts: 10 }); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; k.sph(cx + Math.cos(a) * (R + 0.42), cy + Math.sin(a) * (R + 0.42), wz + 0.02, 0.09, GO, { mat: 'metal', seg: 9, ghost: true }); }
  // safe-deposit boxes
  for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) { const x = -4.55 + i * 0.86, y = 0.3 + j * 0.72; k.box(x, y, wz + 0.03, 0.78, 0.64, 0.1, (i * 3 + j) % 5 ? LT : '#f58fc4', { r: 0.04, tess: 0.5 }); k.sph(x + 0.22, y + 0.32, wz + 0.1, 0.05, GO, { mat: 'metal', seg: 8, ghost: true }); }
  // inner chamber: gold, warm, one chair
  k.box(cx, 0, -4.4, 4.4, 0.34, 2.1, '#c9782a', { r: 0.03, tess: 0.3 }); k.cyl(cx, 0.34, -4.35, 1.5, 0.05, '#8c1d4f', { seg: 34 });
  k.at(cx + 1.45, 0.34, -4.7, () => { k.cyl(0, 0, 0, 0.22, 0.05, DK); k.cyl(0, 0.05, 0, 0.035, 2.0, GO, { mat: 'metal', b: 0 }); k.lathe(0, 2.0, 0, [[0.42, 0], [0.24, 0.42], [0, 0.42]], CR, { seg: 20 }); k.bulb(0, 2.0, 0, 0.12, [120, 84, 40], [0.5, 0.2, 0.2]); });
  k.at(cx - 1.35, 0.34, -4.5, () => { k.cyl(0, 0, 0, 0.3, 0.06, DK); k.cyl(0, 0.06, 0, 0.05, 0.6, DK); k.cyl(0, 0.66, 0, 0.42, 0.07, CR); k.cyl(0.1, 0.73, 0.05, 0.11, 0.2, '#2bb9da'); });
  k.panel(cx, 5.2, -4.4, 3.2, 1.2, [0, -1, 0], [30, 20, 9], [0.1, 0.02, 0.06], { hidden: true });
  for (const x of [-2.6, 2.6]) k.panel(x, H - 0.05, -1.5, 1.4, 0.7, [0, -1, 0], [20, 16, 15], [0.5, 0.16, 0.34]);
  k.at(-3.2, 0, -1.2, () => { k.box(0, 0, 0, 1.5, 0.5, 0.7, DK, { r: 0.06 }); k.box(0, 0.5, 0, 1.6, 0.16, 0.8, GO, { r: 0.07 }); }, { ry: 0.25 });
  return k;
}

const E = (on, off) => ({ on: { front: lin3(on[0]), top: lin3(on[1]), bot: lin3(on[2]) }, off: { front: lin3(off[0]).map((v) => v * 3.2), top: lin3(off[1]).map((v) => v * 3), bot: lin3(off[2]).map((v) => v * 3) } });
const room = (id, build, on, off, o = {}) => ({ id, build, env: E(on, off), ...o });
export const rooms = [
  room('roof', roof, [['#ffc9b8', 1.0], ['#ffa3ba', 0.95], ['#5fae90', 0.2]], [['#e87f98', 0.4], ['#c75f8a', 0.42], ['#1f5a4a', 0.12]], { sun: { dir: [-0.5, 0.62, 0.62], soft: 0.09, on: [2.1, 1.6, 1.15], off: [0.45, 0.4, 0.5] } }),
  room('desk', desk, [['#ffe6cc', 1.7], ['#ff9a78', 0.3], ['#c0402c', 0.3]], [['#8a2a48', 0.34], ['#400c1a', 0.14], ['#2a0814', 0.1]]),
  room('forest', forest, [['#f4ffdc', 1.5], ['#9be3a8', 0.4], ['#3f9a5a', 0.3]], [['#1f7a6a', 0.3], ['#0c4030', 0.16], ['#06261c', 0.1]]),
  room('payments', payments, [['#ffe8c8', 1.6], ['#e0a070', 0.3], ['#8a4c2b', 0.3]], [['#6a3a4a', 0.3], ['#2c1410', 0.16], ['#1c0c08', 0.1]]),
  room('counting', counting, [['#fffbe0', 1.3], ['#e6ea80', 0.35], ['#98a42c', 0.3]], [['#5a7030', 0.34], ['#2a3410', 0.16], ['#1a2008', 0.1]]),
  room('archive', archive, [['#ecfbff', 1.5], ['#7fdcf2', 0.35], ['#1a8fb0', 0.3]], [['#155a80', 0.4], ['#08304a', 0.2], ['#041c30', 0.12]]),
  room('night', night, [['#fff2ff', 1.35], ['#c9bcff', 0.35], ['#7a68c8', 0.3]], [['#4636a0', 0.42], ['#1e1458', 0.24], ['#120a38', 0.12]]),
  room('engine', engine, [['#fff4d8', 1.3], ['#ffd070', 0.35], ['#c98420', 0.3]], [['#8a5010', 0.32], ['#3a2004', 0.16], ['#241200', 0.1]]),
  room('evidence', evidence, [['#fffcf0', 1.35], ['#d8d4c0', 0.35], ['#8f8c7b', 0.3]], [['#4a5058', 0.36], ['#22252a', 0.18], ['#14161a', 0.12]]),
  room('vault', vault, [['#ffe4ee', 1.4], ['#f090c0', 0.3], ['#a02068', 0.3]], [['#7a2068', 0.36], ['#38082c', 0.18], ['#200418', 0.12]]),
];
