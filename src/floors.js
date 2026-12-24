// What moves on each floor. Every function draws one frame from the clock, the
// scroll position inside the floor (c.q, 0..1) and the demo state in S.
import { SPOTS, STAND } from './layout.js';
import { trs, mul, apply, rod, mix, clamp, smooth, backOut, bounceOut, TAU, hexLin } from './math.js';
import { person, POSES } from './burglar.js';
import { walk } from './lib/iforest.js';

const C = Object.fromEntries(Object.entries({ red: '#e2483d', gold: '#f5b52e', cream: '#fff0d6', ink: '#1a1614', green: '#4fbf7a', teal: '#2bb9da', orange: '#f0762b', lav: '#cfc4fb', pink: '#ff7f9f', white: '#ffffff' }).map(([k, v]) => [k, hexLin(v)]));
const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const len3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// point and direction at fraction u of a pipe
function along(p, u) { let L = 0; const l = []; for (let i = 0; i < p.length - 1; i++) L += l[i] = len3(p[i], p[i + 1]); let d = clamp(u) * L, i = 0; while (i < l.length - 1 && d > l[i]) d -= l[i++]; const k = d / l[i], a = p[i], b = p[i + 1]; return { at: [0, 1, 2].map((n) => mix(a[n], b[n], k)), flat: Math.abs(b[1] - a[1]) < 0.1, axis: Math.abs(b[0] - a[0]) > Math.abs(b[2] - a[2]) ? 'x' : 'z' }; }

export const S = { // demo state, written by demos.js
  desk: { at: -9, kind: null, ok: false }, forest: { model: null, born: -9, x: [0, 0, 0, 0], score: 0.4, flagAt: -9, passAt: -9, solo: 1, bot: false, dash: -9 },
  pay: { caps: [], paidAt: -9, dupAt: -9, press: -9 }, count: { at: -9, col: 4 }, archive: { at: -9, picks: [], names: [], head: '', none: false },
  night: { at: -9, ok: true }, punch: { at: -9, x: 0, y: 2.5, sec: 2 }, pins: [], slip: null, thud: -9, engine: { gone: -9, i: 7, back: -9 }, evidence: { on: -1, k: 0, tips: [], lift: new Float32Array(10) }, vault: { open: 0 },
};

function cctv(E, c, x, y, z, s) { // follows the pointer, blinks when interested
  const look = c.look, m = trs(x, y, z, 0.42 - look[1] * 0.35, (x > 0 ? -0.7 : 0.7) + look[0] * 0.5 + Math.sin(c.t * 0.4 + x) * 0.12); E.put('rod', rod([x, y + 0.1, z - 0.1], [x, y + 0.7, z - 0.5], 0.05), C.ink); E.put('cctv', m); E.put('lens', m, C.red, 0.4 + (Math.sin(c.t * 4) > 0 ? 1.2 : 0) * c.on);
}
const blob = (E, y, x, z, r, a = 0.4, ry = 0.012) => E.glow(trs(x, y + ry, z, -Math.PI / 2, 0, 0, r), [0, 0, 0], 1, 0, 0.1, 0, a);

// a verdict, stamped onto the scene: comes down big, lands with a thud, leaves
function word(E, c, part, x, y, z, a, life, col, tilt = -0.07, from = 1.8, size = 1) {
  if (a <= 0 || a >= life) return; if (c.main) S.thud = Math.max(S.thud, c.t - a + 0.13); const u = clamp(a / 0.13), k = c.still ? 1 : (u < 1 ? mix(from, 0.93, u * u) : mix(0.93, 1, smooth(0.13, 0.26, a))) * (1 - smooth(life - 0.2, life, a) ** 2);
  E.put(part, trs(x, y, z + (1 - u) * 0.8, 0, -0.14, tilt + (1 - u) * 0.12, k * size), col, 0.55);
}
const BAD = [1, 0.2, 0.12], GOOD = [0.35, 1, 0.45];

const D = {};
D.roof = (E, c) => {
  E.put('cube', trs(0, 2.06, -2, 0, 0, 0, 0.3, 0.14, 0.3), C.gold); E.put('rod', rod([-0.24, 2.0, -2], [0.24, 2.0, -2], 0.1), C.red);
  for (const [x, z, r, p] of [[-4.6, -5.35, 0.5, 0], [-3.9, -5.35, -0.3, 2], [4.7, -5.38, 0.2, 4]]) { // pigeons
    const b = Math.max(0, Math.sin(c.t * 1.3 + p)) ** 8 * 0.5, y = 1.02; E.put('ball', trs(x, y, z, 0.25, r, 0, 0.13, 0.12, 0.2), shade(C.lav, 0.55)); E.put('ball', trs(x + Math.sin(r) * 0.16, y + 0.17 - b * 0.12, z + Math.cos(r) * 0.16, 0, r, 0, 0.075), shade(C.lav, 0.35)); E.put('leaf', trs(x + Math.sin(r) * 0.25, y + 0.16 - b * 0.14, z + Math.cos(r) * 0.25, 0, r, 0, 0.02, 0.02, 0.05), C.gold);
  }
};
D.desk = (E, c) => {
  const s = S.desk, a = c.t - s.at, [x, , z] = SPOTS.scanner.p, ry = SPOTS.scanner.ry, M = trs(x, 0, z, 0, ry), busy = a < 1.1;
  const y = busy ? 2.42 + Math.cos(a * 11) * 0.85 : 2.42 + Math.sin(c.t * 1.4) * 0.85; E.put('slab', mul(M, trs(0, y, 0.3, 0, 0, 0, 1.55, 0.05, 0.02)), busy ? C.gold : [0.25, 1, 0.8], 1.6);
  E.glow(mul(M, trs(0, y, 0.33, 0, 0, 0, 1.0, 0.45, 1)), busy ? [1, 0.7, 0.2] : [0.2, 1, 0.8], 0, 0, 0, 0, 0.5);
  if (!busy && a < 6) { const k = backOut((a - 1.1) * 3) * (1 - smooth(5.4, 6, a)); word(E, c, s.ok ? 'hello' : 'nope', x - 0.1, 2.85, z + 1.1, a - 1.05, 4.2, s.ok ? GOOD : BAD); E.glow(mul(M, trs(0, 2.4, 0.4, 0, 0, 0, 2.4 * k)), s.ok ? [0.2, 1, 0.5] : [1, 0.12, 0.06], 0, 0, 0, 0, 0.8); }
  cctv(E, c, -4.5, 4.3, -4.9);
};
const TREES = [[-4.1, -3.5, 0.95], [-3.0, -2.5, 0.9], [-2.0, -4.2, 1.02], [2.0, -4.3, 1.0], [2.9, -2.4, 0.92], [4.1, -3.4, 0.98], [-4.3, -1.2, 0.66], [4.3, -1.3, 0.7], [0.1, -5.0, 0.95]], GROW = new Map();
function layout(tree, i) { // turn a trained tree into twigs; same branching, laid out in 3D
  const [bx, bz, sc] = TREES[i], out = [], r = (k) => { const v = Math.sin((i + 1) * 91.7 + k * 47.3) * 43758.5; return v - Math.floor(v); }; let id = 0;
  const go = (n, p, dir, yaw, L, depth, path) => {
    const e = [p[0] + Math.sin(dir) * Math.cos(yaw) * L, p[1] + Math.cos(dir) * L, p[2] + Math.sin(dir) * Math.sin(yaw) * L * 0.75], rad = 0.12 * sc * 0.72 ** depth + 0.012; out.push({ m: rod(p, e, rad), p, depth, path, e, leaf: n.f === undefined, size: n.size, k: r(id++) });
    if (n.f !== undefined) { const q = 0.34 + r(id) * 0.3, w = yaw + 1.1 + r(id + 9) * 1.2, l2 = depth ? L * 0.77 : 0.86 * sc; go(n.l, e, dir * 0.72 + q, w, l2, depth + 1, path + '0'); go(n.r, e, dir * 0.72 + q, w + Math.PI, l2, depth + 1, path + '1'); }
  };
  go(tree, [bx, 0.05, bz], 0.03, i, 1.15 * sc, 0, ''); return out;
}
D.forest = (E, c) => {
  const f = S.forest, odd = clamp((f.score - 0.54) * 9), walks = f.model ? TREES.map((_, i) => walk(f.model.forest[i], f.x).path.join('')) : []; if (f.model && odd <= 0) f.solo = 1; else if (f.model && !f.held) f.solo = [1, 0, 2].reduce((b, i) => (walks[i].length < walks[b].length ? i : b)); f.held = odd > 0;
  if (f.model) TREES.forEach((T, i) => {
    const me = i === f.solo, dim = me ? 1 : 1 - odd * 0.92; let L = GROW.get(i); if (!L || L.m !== f.model) GROW.set(i, (L = { m: f.model, t: layout(f.model.forest[i], i) })); const lit = walks[i], g = clamp((c.t - f.born - i * 0.05) / 1.1) * 7; blob(E, c.y, T[0], T[1], 0.7 * T[2], 0.45);
    for (const n of L.t) {
      const k = clamp(g - n.depth); if (k <= 0) continue; const on = lit.startsWith(n.path), h = on ? 1 : 0, col = on ? (me ? [1, mix(0.56, 0.04, odd), 0.03] : [mix(0.085, 1, dim), mix(0.036, 0.56, dim), 0.03]) : [0.085, 0.036, 0.02]; let m = n.m; if (k < 1) { m = m.slice(); m[1] *= k; m[5] *= k; m[9] *= k; } E.put('twig', m, col, h * 1.25 * dim);
      if (on && g > 6.5 && dim > 0.3) { const run = (c.t * (0.75 + odd * 0.9) + i * 0.37) % 1 * (lit.length + 1) - n.depth; if (run > 0 && run < 1) { const at = [0, 1, 2].map((q) => mix(n.p[q], n.e[q], run)); E.put('ball', trs(at[0], at[1], at[2] + 0.06, 0, 0, 0, 0.1), [1, 0.93, 0.7], 2.4); E.glow(trs(at[0], at[1], at[2] + 0.16, 0, 0, 0, 0.7), col, 0, 0, 0, 0, 0.9); } }
      if (n.leaf && k > 0.9) { const s = (0.13 + Math.min(n.size, 9) * 0.022) * TREES[i][2] * (on ? 1.35 + Math.sin(c.t * 6) * 0.12 : 1), v = 0.75 + n.k * 0.5; E.put('leaf', trs(n.e[0], n.e[1], n.e[2], 0, n.k * 6, 0, s * 1.15, s * 0.9, s), on ? col : [0.045 * v, 0.33 * v, 0.12 * v], h * 1.5 * dim); if (on) E.glow(trs(n.e[0], n.e[1], n.e[2] + 0.1, 0, 0, 0, me ? 1.1 + odd * 0.7 : 0.95), col, 0, 0, 0, 0, 0.85 * dim); if (on && me && c.main) S.pins.push({ at: [n.e[0], n.e[1] + 0.3, n.e[2]], text: f.bot ? 'Bot' : 'You', me: true, bad: odd > 0.5 }); }
    }
  });
  word(E, c, 'flagged', -0.2, 4.1, -1.4, c.t - f.flagAt, 2.6, BAD); word(E, c, 'human', -0.2, 4.1, -1.4, c.t - f.passAt, 2.2, GOOD); if (odd > 0) E.glow(trs(0, 2.6, -0.6, 0, 0, 0, 7), [0.5, 0.02, 0], 0, 0, 0, 0, 0.35 * odd);
  for (const s of [-1, 1]) E.glow(trs(s * 3.2, 2.7, -2.6, 0, 0, 0, 1.9, -2.6, 1), [1, 1, 0.75], 0, 1, 0.55, 1.3, 0.1 * c.on * (1 - odd));
  cctv(E, c, 4.6, 4.5, -4.9);
};
D.payments = (E, c) => {
  const s = S.pay, [bx, , bz] = SPOTS.button, press = clamp(1 - (c.t - s.press) * 5); E.put('btn', trs(bx, 1.22 - press * 0.12, bz, 0, 0, 0, 1), C.white, press * 0.5);
  s.caps = s.caps.filter((q) => c.t - q.t < 2.7);
  for (const q of s.caps) { const a = c.t - q.t; if (a < 0) continue; let p, col = q.dup ? C.cream : C.gold;
    if (a < 1.1) p = along(SPOTS.tubeOut, a / 1.1); else if (!q.dup || a < 1.25) continue; else if (a < 1.65) { p = along(SPOTS.tubeDup, (a - 1.25) / 0.4); col = C.red; } else { const k = a - 1.65; p = { at: [SPOTS.bin[0] + q.r * 0.2, Math.max(0.3 + q.r * 0.3, 0.8 - k * k * 6), SPOTS.bin[2]], flat: false }; col = C.red; }
    E.put('capsule', trs(...p.at, p.flat && p.axis === 'z' ? Math.PI / 2 : 0, 0, p.flat && p.axis === 'x' ? Math.PI / 2 : 0), col, 0.25);
  }
  const [ix, , iz] = SPOTS.inbox, a = c.t - s.paidAt; E.put('needle', trs(ix, 1.62, iz + 0.56, 0, 0, Math.sin(c.t * 2) * 0.6 - 0.4, 2)); if (a > 0 && a < 1e6) { const k = bounceOut(a * 1.4); E.put('sack', trs(ix, mix(1.7, 1.02, k), iz + 0.86, 0, 0, 0, 0.86)); if (a < 1.6) E.glow(trs(ix, 1.2, iz + 1.2, 0, 0, 0, 1.4), [1, 0.75, 0.25], 0, 0, 0, 0, 0.9 * (1 - a / 1.6)); }
  word(E, c, 'paid', ix + 0.15, 3.75, iz + 1.1, a, 3, GOOD, 0.06); word(E, c, 'dup', -0.95, 1.95, -0.4, c.t - s.dupAt, 1.7, BAD, -0.07, 1.25, 0.84);
  // ambient mail: the tube is never idle
  if (!s.caps.length) { const u = (c.t * 0.16) % 1.6; if (u < 1) { const p = along(SPOTS.tubeOut, u); E.put('capsule', trs(...p.at, 0, 0, p.flat ? Math.PI / 2 : 0), C.teal); } }
  cctv(E, c, 4.6, 4.4, -3.4);
};
const STACK = [15, 11, 18, 9, 13];
D.counting = (E, c) => {
  const s = S.count, a = c.t - s.at, stolen = a > 0 && a < 3.2, belt = c.t * (0.55 + c.speed * 2);
  SPOTS.columns.forEach(([x], i) => { const n = STACK[i] - (stolen && i === s.col ? 1 : 0); for (let j = 0; j < n; j++) E.put('coin', trs(x + Math.sin(j * 9.1 + i) * 0.03, 1.12 + j * 0.105, SPOTS.colZ + Math.cos(j * 5.3 + i) * 0.03, 0, j, 0, 1.18, 1, 1.18)); const u = (belt * 0.9 + i * 0.37) % 1, top = 1.12 + STACK[i] * 0.105; if (u < 0.85) E.put('coin', trs(x, mix(4.3, top, u * u * 1.38), SPOTS.colZ, u * 9 * (1 - u), 0, u * 5 * (1 - u), 1.1)); });
  for (let i = 0; i < 15; i++) { const x = 5 - ((belt * 1.6 + i * 0.68) % 10.2); if (Math.abs(x) < 4.9) E.put('coin', trs(x, 4.55, SPOTS.colZ, 0, i, 0, 0.95)); }
  if (stolen) { const x = SPOTS.columns[s.col][0], k = clamp(a * 1.6), p = [mix(x, STAND.counting[0] - 0.92, k), mix(2.6, 1.76, k) + Math.sin(k * Math.PI) * 0.9, mix(SPOTS.colZ, STAND.counting[1] + 0.05, k)], back = smooth(2.2, 3.1, a), q = [mix(p[0], x, back), mix(p[1], 1.12 + STACK[s.col] * 0.105, back) + Math.sin(back * Math.PI) * 1.1, mix(p[2], SPOTS.colZ, back)]; E.put('coin', trs(...q, 1.3 * (1 - back), c.t * 6, 0, 1.18), C.white, 0.2); E.glow(trs(x, 2.6, SPOTS.colZ + 0.6, 0, 0, 0, 1.0, 1.8, 1), [1, 0.12, 0.04], 0, 0, 0, 0, a > 0.35 ? 0.55 + Math.sin(c.t * 18) * 0.35 : 0); }
  word(E, c, 'short', SPOTS.columns[s.col][0] * 0.94, 2.9, SPOTS.colZ + 1.2, a - 0.85, 2.3, BAD);
  cctv(E, c, -4.6, 4.9, -2.4);
};
const DRAWERS = (() => { const o = []; for (const [cx, cz, ry, w] of SPOTS.cabinets) { const M = trs(cx, 0, cz, 0, ry); for (let r = 0; r < 20; r++) for (let q = 0; q < 5; q++) { const h = Math.sin(o.length * 12.9) * 43758.5, v = h - Math.floor(h); o.push({ m: mul(M, trs(-w / 2 + (w / 5) * (q + 0.5), 0.1 + (r + 0.5) * 0.248, 0.29, 0, 0, 0, (w / 5) * 0.96, 0.236, 0.2)), c: shade([0.1, 0.47, 0.66], (0.78 + v * 0.4) * (0.62 + 0.38 * Math.sin((r / 19) * Math.PI) ** 0.5)), g: 0, n: ry ? [Math.sign(ry), 0, 0] : [0, 0, 1] }); } } return o; })();
export const drawerAt = (i) => [DRAWERS[i].m[3], DRAWERS[i].m[7]];
D.archive = (E, c) => {
  const s = S.archive, a = c.t - s.at, P = s.picks, hop = 0.34, on = P.length && a < 9;
  if (c.q > 0) for (let i = 0; i < 3; i++) DRAWERS[(Math.random() * DRAWERS.length) | 0].g = Math.max(DRAWERS[(Math.random() * 1900) | 0].g, 0.35);
  DRAWERS.forEach((d, i) => { d.g *= 0.94; let m = d.m; const k = on ? P.indexOf(i) : -1; if (k >= 0 && a > k * hop) { d.g = Math.max(d.g, 1.4); const o = backOut((a - k * hop) * 3) * (k === P.length - 1 ? 0.55 : 0.22) * (1 - smooth(8.2, 9, a)); m = m.slice(); m[3] += d.n[0] * o; m[11] += d.n[2] * o; } E.put('drawer', m, d.g > 0.02 ? [mix(d.c[0], 1, Math.min(d.g, 1)), mix(d.c[1], 0.62, Math.min(d.g, 1)), mix(d.c[2], 0.12, Math.min(d.g, 1))] : d.c, d.g * 0.8); });
  if (on) for (let k = 1; k < P.length; k++) { const u = clamp((a - (k - 1) * hop) / hop); if (u <= 0) break; const f = (i) => { const d = DRAWERS[P[i]]; return [d.m[3] + d.n[0] * 0.5, d.m[7], d.m[11] + d.n[2] * 0.5]; }, A = f(k - 1), B = f(k); E.put('rod', rod(A, A.map((v, i) => mix(v, B[i], u)), 0.03), [1, 0.5, 0.08], 2.2 * (1 - smooth(8.2, 9, a))); }
  if (on && c.main) P.forEach((q, k) => { if (a > k * hop + 0.1) { const d = DRAWERS[q].m; S.pins.push({ at: [d[3] * 0.96, d[7] + 0.16, d[11] + 0.3], text: s.names[k], good: k === P.length - 1 && !s.none, bad: k === P.length - 1 && s.none }); } });
  if (on && a > P.length * hop) { const d = DRAWERS[P[P.length - 1]], k = backOut((a - P.length * hop) * 1.7), e = 1 - smooth(8.2, 9, a); if (c.main) S.slip = { at: [mix(d.m[3], 1.35, k), mix(d.m[7], 1.45, k), mix(d.m[11], -0.8, k)], k: e * k, text: s.head }; }
  cctv(E, c, -4.4, 4.9, -1.0);
};
function bot(E, c, x, z, ry, tint, hands, o = {}) { // a robot with a job
  const t = c.t + x * 3, y = 1.05 + (o.y ?? 0) + Math.sin(t * 2.2) * 0.02, M = trs(x, y, z, 0, ry); E.put('bot', M, tint); const H = mul(M, trs(0, 0.36, 0, (o.nod ?? 0) + Math.sin(t * 1.7) * 0.05, Math.sin(t * 0.7) * 0.25 + (o.turn ?? 0))); E.put('bothead', H, tint); const b = (t * 0.27) % 1 > 0.96 ? 0.1 : 1; for (const s of [-1, 1]) E.put('boteye', mul(H, trs(s * 0.15, 0.29, 0.32, 0, 0, 0, 0.12, 0.17 * b, 0.1)), o.eye ?? [0.4, 1, 0.8], 0.8);
  hands.forEach((h, i) => { const s = i ? 1 : -1, a = [s * 0.4, 0.12, 0.1], e = [(a[0] + h[0]) / 2 + s * 0.14, (a[1] + h[1]) / 2 - 0.2, (a[2] + h[2]) / 2]; E.put('rod', mul(M, rod(a, e, 0.055)), C.ink); E.put('rod', mul(M, rod(e, h, 0.05)), C.ink); E.put('claw', mul(M, trs(...h)), C.white); }); blob(E, c.y, x, z, 0.6, 0.35); return M;
}
D.night = (E, c) => {
  const t = c.t, s = S.night, a = t - s.at, [gx, , gz] = SPOTS.gate, tap = (k) => Math.max(0, Math.sin(t * 9 + k)) * 0.07;
  bot(E, c, -3.05, -3.35, Math.PI - 0.1, C.lav, [[-0.24, 0.06 + tap(0), 0.55], [0.24, 0.06 + tap(2), 0.55]], { turn: 0.5 });
  const g = Math.sin(t * 0.9); let M = bot(E, c, -3.1, -1.15, -0.9, C.pink, [[-0.3, -0.1, 0.4], [0.1 + g * 0.14, 0.34, 0.62]], { nod: 0.2, eye: C.gold }); E.put('glass', mul(M, trs(0.1 + g * 0.14, 0.72, 0.62, 0, 0, 0.1)));
  const w = Math.floor(t * 0.7) % 4, u = (t * 0.7) % 1; bot(E, c, 1.6, -3.72, Math.PI + 0.25, C.gold, [[-0.2, 0.2 + u * 0.3, 0.55], [0.25, 0.2 + u * 0.3, 0.55]], { turn: -0.6, eye: [1, 0.5, 0.2] });
  // WinSec at the gate
  const hit = a > 1.15 && a < 1.5 ? 1 - Math.abs((a - 1.3) / 0.2) : 0, live = a < 5; M = bot(E, c, gx + 0.35, gz - 1.05, 0, [0.35, 0.85, 0.62], [[-0.35, 0.1, 0.35], [0.12, 0.72 - clamp(hit) * 0.75, 0.86]], { y: 0.12, eye: live && a > 1.15 && !s.ok ? [1, 0.1, 0.05] : [1, 0.95, 0.4] }); E.put('stamp', mul(M, trs(0.12, 0.1 - clamp(hit) * 0.75, 0.88)));
  const card = (x, y, z, rz, col, gl = 0) => E.put('card', trs(x, y, z, -1.35, 0, rz, 0.92), col, gl);
  if (live) { const fly = clamp(a / 0.38), x = a < 0.38 ? mix(STAND.night[0] + 0.95, gx - 1.2, fly) : mix(gx - 1.2, gx + 0.38, smooth(0.38, 1.05, a)); if (a < 1.5) card(x, mix(1.45, 0.76, fly) + Math.sin(fly * Math.PI) * 0.55, gz + 0.22, (1 - fly) * 5, C.white); else if (s.ok) card(mix(gx + 0.38, gx + 1.75, smooth(1.5, 2.6, a)), 0.76 - smooth(2.4, 2.9, a) * 0.8, gz + 0.22, 0, C.green, 0.25); else { const k = Math.min(a - 1.5, 0.72); card(gx + 0.38 - k * 1.7, Math.max(0.12, 0.76 + k * 3.2 - k * k * 6), gz + 0.22 + k * 0.25, k * 5, C.red, 0.3); } if (a > 1.2 && a < 2.6) E.glow(trs(gx + 0.38, 1.1, gz + 0.8, 0, 0, 0, 1.5), s.ok ? [0.2, 1, 0.4] : [1, 0.1, 0.05], 0, 0, 0, 0, 0.8 * (1 - (a - 1.2) / 1.4)); }
  { const down = live && !s.ok ? bounceOut((a - 1.2) * 2.6) * (1 - smooth(4.3, 4.9, a)) : 0, ang = mix(1.45, 0.02, clamp(down)), px = gx + 1.8, py = 1.28, pz = gz + 0.95; E.put('rod', rod([px, 0, pz], [px, 1.4, pz], 0.09), C.ink); for (let i = 0; i < 6; i++) { const r = 0.25 + i * 0.44; E.put('cube', trs(px - Math.cos(ang) * r, py + Math.sin(ang) * r, pz, 0, 0, -ang, 0.45, 0.17, 0.08), i % 2 ? C.cream : C.red, live && !s.ok ? 0.35 : 0); } }
  if (live) word(E, c, s.ok ? 'clean' : 'blocked', gx - 0.75, 3.95, gz + 0.9, a - 1.2, 2.8, s.ok ? GOOD : BAD);
  if (!live) { const k = (t * 0.22) % 1; card(mix(gx - 1.4, gx + 1.4, k), 0.76, gz + 0.22, 0, k > 0.62 ? shade(C.green, 1.2) : C.white); }
  cctv(E, c, 4.6, 4.6, -4.9);
};
const HUES = [C.orange, C.teal, C.cream, [0.75, 0.12, 0.05], [0.12, 0.35, 0.28]];
D.engine = (E, c) => {
  const s = S.engine, a = c.t - s.gone, b = c.t - s.back, P = SPOTS.containers, Z = SPOTS.craneZ, [tx, ty, tz] = P[s.i]; let cx = Math.sin(c.t * 0.35) * 3.4, drop = 0.7, held = null;
  P.forEach(([x, y, z], i) => { const col = HUES[(i * 3 + ((i / 5) | 0)) % 5]; if (i === s.i && a < 60 && b < 0) { if (a < 1.1) E.put('box', trs(x + a * 0.5, Math.max(0.05, y - a * a * 5), z + a * 2.6, -a * 1.6, a * 0.4, a * 0.7), shade(col, 1 - a * 0.4)); return; } E.put('box', trs(x, y, z, 0, 0, i === s.i && b > 0 && b < 0.4 ? Math.sin(b * 30) * 0.03 * (1 - b / 0.4) : 0), col, i === s.i && b > 0 && b < 1.2 ? 0.7 * (1 - b / 1.2) : 0); });
  if (a < 60 && b < 0) { const k = smooth(0.25, 0.8, a), l = smooth(0.8, 1.7, a); cx = mix(cx, tx, k); drop = mix(0.7, 4.7 - ty - 0.96, l); held = HUES[(s.i * 3 + ((s.i / 5) | 0)) % 5]; if (a > 1.75) { s.back = c.t; s.took = a; s.done?.(a); } }
  const zz = held ? mix(Z, tz, smooth(0.8, 1.6, a)) : Z, gy = 4.66 - drop; E.put('crane', trs(cx, 4.55, Z)); for (const q of [-0.22, 0.22]) E.put('rod', rod([cx + q, 4.6, Z], [cx + q, gy + 0.1, zz], 0.022), C.ink); E.put('grab', trs(cx, gy, zz)); if (held && a > 0.3) E.put('box', trs(cx, gy - 0.98, zz), held, 0.15);
  const [hx, , hz] = SPOTS.helm; E.put('helm', trs(hx, 1.62, hz + 0.16, 0, -0.35, Math.sin(c.t * 0.5) * 0.7 + (a < 2 ? a * 3 : 0)));
  const K = trs(-3.0, 0, -1.6, 0, 0.3); [0.5, 0.9, 0.3].forEach((v, i) => E.put('needle', mul(K, trs(-0.58 + i * 0.58, 1.255, 0.075, -0.55, 0, 1.6 - 2.6 * v + Math.sin(c.t * (2 + i)) * 0.14 - (a < 1.7 ? Math.sin(a * 20) * 0.5 : 0)))));
  if (a < 1.6 && b < 0) E.glow(trs(tx, ty + 0.5, tz + 0.9, 0, 0, 0, 1.6), [1, 0.15, 0.04], 0, 0, 0, 0, 0.6 + Math.sin(c.t * 20) * 0.3); cctv(E, c, -4.4, 4.2, -2.4);
  word(E, c, 'swapped', clamp(tx, -1.7, 1.3), ty > 2.4 ? ty - 0.9 : ty + 1.9, tz + 1.7, b - 0.2, 2.4, GOOD);
};
D.evidence = (E, c) => {
  const s = S.evidence, [hx, hz] = c.him; s.k = 0; SPOTS.exhibits.forEach(([part, x, y], i) => {
    const lit = s.on === i, near = lit && c.main && (c.still || Math.abs(clamp(x, -3.6, 2.9) - hx) < 0.4), u = (s.lift[i] = c.still ? (near ? 1 : 0) : clamp(s.lift[i] + (near ? c.dt / 0.42 : -c.dt / 0.3))), k = smooth(0, 1, u);
    E.put(part, trs(mix(x, hx, k), mix(y, 2.16, k) + Math.sin(u * Math.PI) * 0.35, mix(-4.75, hz + 0.1, k), 0, k * Math.sin(c.t * 1.6) * 0.55 - 0.1, 0, mix(1.12, 1.95, k)), C.white, (lit ? 0.12 : 0) + k * 0.14);
    if (lit) E.glow(trs(x, y + 0.55, -4.95, 0, 0, 0, 1.25), [1, 0.85, 0.5], 0, 0, 0, 0, 0.5); if (k > 0.02) E.glow(trs(hx, 3.0, hz - 0.5, 0, 0, 0, 2.3), [1, 0.8, 0.4], 0, 0, 0, 0, 0.5 * k); if (near) { s.k = k; if (c.main && k > 0.05) S.slip = { at: [hx + (hx > 0.2 ? -3.2 : 3.2), 3.1, hz + 0.6], k: backOut(clamp(k * 1.1)), text: s.tips[i], side: true }; }
  });
  E.glow(trs(-3.2, 2.2, -1.7, 0, 0, 0, 1.2, -1.5, 1), [1, 0.85, 0.55], 0, 1, 0.32, 1.2, 0.18); cctv(E, c, 4.6, 4.9, -2.2);
};
D.vault = (E, c) => {
  const v = S.vault, [x, y, z] = SPOTS.door, o = (v.open = c.still ? 1 : smooth(0.18, 0.58, c.q)), turn = smooth(0, 0.24, c.q) * 7, M = trs(x - 2.3, y, z + 0.32, 0, -o * 2.05); if (o < 0.999 || true) { E.put('door', M); E.put('wheel', mul(M, trs(2.3, 0, 0.22, 0, 0, turn))); }
  const r = c.still ? 1 : smooth(0.52, 0.86, c.q), ry = Math.PI * (1 - r) - 0.12, K = trs(x, 0.39, mix(-4.3, -3.62, r), 0, ry, 0, 1.06); E.put('chair', K);
  const wave = r > 0.98 ? Math.sin(c.t * 7) * 0.16 : 0, pose = { t: 0, h: [[-0.42, -0.2, 0.62], r > 0.9 ? [0.78, 0.62 + wave * 0.4, 0.36] : [0.42, -0.2, 0.62]], f: [[-0.26, -0.72, 0.86], [0.26, -0.72, 0.86]] }; person(E, { who: 'host', x: 0, y: 0, z: 0, yaw: 0, pose, t: c.t, look: c.look, hand: 'palm', sleeve: [0.013, 0.27, 0.42], legs: [0.02, 0.03, 0.06], s: 1, still: true, at: mul(K, trs(0, 1.32, 0.02)) });
  E.put('laptop', mul(K, trs(-0.1, 0.98, 0.62, 0, Math.PI, 0))); E.glow(trs(x, 2.6, -3.0, 0, 0, 0, 3.4), [1, 0.72, 0.25], 0, 0, 0, 0, 0.3 * o); cctv(E, c, -4.5, 5.0, -2.2);
};
export const drawFloor = (E, id, c) => D[id]?.(E, c);
export { C, blob };
