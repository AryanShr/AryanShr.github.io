// Camera, rope and skyline: everything that spans floors.
import { PITCH, GROUND, H, W } from './layout.js';
import { trs, rod, mix, clamp, smooth, project } from './math.js';
export const GAP = 2.4; // earth between the street and the evidence room
export const baseY = (i) => -i * PITCH - (i > GROUND ? GAP : 0);
// the line between floor i and the one below it, where the page changes colour
export const edgeY = (i) => (i === GROUND ? baseY(i) - 0.8 : baseY(i) - 0.4);
export const depthY = (s) => { const i = clamp(Math.floor(s), 0, 9); return mix(baseY(i), baseY(Math.min(9, i + 1)), s - i); };
// a little variety per floor: [yaw, pitch]
const SHOT = [[-0.2, 0.085], [-0.24, 0.13], [-0.16, 0.15], [-0.26, 0.13], [-0.18, 0.15], [-0.12, 0.11], [-0.24, 0.15], [-0.2, 0.13], [-0.14, 0.12], [-0.1, 0.09]];
const FOV = 0.42;

// view: { span, sx, roof, mid, lean } lean = { x, y, z: how much closer, k: 0..1 } towards whatever just happened
export function camera(s, view, sway) {
  const i = clamp(Math.floor(s), 0, 8), f = smooth(0, 1, s - i), a = SHOT[i], b = SHOT[i + 1], yaw = mix(a[0], b[0], f) + sway[0], pit = mix(a[1], b[1], f) + sway[1];
  const l = view.lean, z = l ? l.z * l.k : 0, span = view.span * (1 - z), dist = span / 2 / Math.tan(FOV / 2), y0 = depthY(s) + (s < 1 ? mix(view.roof, view.mid, s) : view.mid), y = (l ? mix(y0, l.y, z) : y0) + (l ? view.jolt ?? 0 : 0), at = [l ? l.x * z : 0, y, -2.4];
  return { at, eye: [at[0] + Math.sin(yaw) * Math.cos(pit) * dist, y + Math.sin(pit) * dist, at[2] + Math.cos(yaw) * Math.cos(pit) * dist], fov: FOV, sx: view.sx, sy: 0 };
}
// a hanging line with a little slack that lags behind the swing
export function rope(E, from, to, swing, r = 0.035, c = [0.96, 0.72, 0.32]) {
  const n = 12; let p = from; for (let i = 1; i <= n; i++) { const k = i / n, b = Math.sin(k * Math.PI) * swing, q = [mix(from[0], to[0], k) + b, mix(from[1], to[1], k), mix(from[2], to[2], k)]; E.put('rod', rod(p, q, r), c); p = q; }
}

// ---------- paper-cut city above the street, pebbles below ----------
const R = ((s) => () => ((s = (s * 16807) % 2147483647) / 2147483647))(4242), G = baseY(GROUND) - 0.8, SHAPES = [], K = [0, 0, 0], NIGHT = [1, 0.86, 0.5];
const slab = (x, y, z, w, h, d, ink) => SHAPES.push({ m: trs(x, y, z, 0, 0, 0, w, h, d), x0: x - w / 2, y0: y - h / 2, y1: y + h / 2, z, p: 'slab', c: K, k: ink });
for (let l = 0; l < 3; l++) {
  const z = -15 - l * 10, ink = [0.115, 0.08, 0.055][l];
  for (let x = -58 - l * 14; x < 58 + l * 14; ) {
    const w = 2.6 + R() * 3.6, top = (l === 0 ? -9 : l === 1 ? -3.5 : 1.5) - R() * (l === 0 ? 26 : 17), h = Math.max(3, top - G), y = G + h; x += w / 2;
    slab(x, G + h / 2, z, w, h, 2, ink); const q = R();
    if (q > 0.72) slab(x, y + 1, z, 0.12, 2, 0.1, ink); else if (q > 0.5) { slab(x + w * 0.18, y + 0.55, z, w * 0.3, 0.7, 0.6, ink); slab(x + w * 0.18, y + 0.1, z, w * 0.2, 0.3, 0.4, ink); } else if (q < 0.2) slab(x, y + 0.35, z, w * 0.6, 0.7, 1.6, ink);
    if (l < 2) { const cols = Math.floor(w / 0.95); for (let r = 0; r < Math.min(16, h / 1.5 - 1); r++) for (let c = 0; c < cols; c++) if (R() < 0.2) SHAPES.push({ m: trs(x + (c - (cols - 1) / 2) * 0.95, y - 1.2 - r * 1.5, z + 1.04, 0, 0, 0, 0.42, 0.62, 0.03), x0: x - w / 2, y0: y - 2 - r * 1.5, y1: y - r * 1.5, z, p: 'slab', c: NIGHT, k: 1.42 }); }
    x += w / 2 + R() * 1.4;
  }
}
slab(0, G - 0.12, -12.4, 170, 0.34, 1, 0.55); SHAPES.at(-1).x0 = 1e9; // the street always runs the whole width
for (let i = 0; i < 54; i++) { const r = 0.35 + R() * 1.5, y = G - 1.4 - R() * 22; const x = (R() - 0.5) * 66; SHAPES.push({ m: trs(x, y, -10.5 - R() * 2, 0, 0, R() * 3, r, r * 0.62, 0.3), x0: x - r, y0: y - r, y1: y + r, z: -10, p: 'ball', c: K, k: 0.2 + R() * 0.1 }); }
// the sun goes down behind the roof sign as you do
// clear = 0..1: how far anything that would run behind the words (left of xp, 0..1 across the picture) has faded
export function skyline(E, eyeY, half, sun, xp, clear) {
  for (const q of SHAPES) { const reach = half * (1 + (-q.z) / 19) + 2; if (q.y0 > eyeY + reach || q.y1 < eyeY - reach) continue; let k = q.k; if (clear > 0 && project(E.vp, q.x0, eyeY, q.z, 1, 1)[0] < xp) { if (clear >= 1) continue; k = k > 1 ? 1 + (k - 1) * (1 - clear) : k * (1 - clear); } E.put(q.p, q.m, q.c, k); }
  if (sun) E.put('disc', trs(2.0, 0.2, -11, 0, 0, 0, 2.0), [0.985, 0.71, 0.17], -1);
  E.flush(null, null, true);
}
export { W, H };
