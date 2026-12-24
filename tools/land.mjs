// Land made of stacked paper: a height function is cut into contour layers, the
// way a topographic map is, and every layer becomes one sheet of coloured card.
// Coordinates: x to the right, w away from the reader (world z = -w), y up.
import * as THREE from 'three';
import { lin } from './geo.mjs';
export const TOP = 4, LINE = 5, TRAIL = 6;
export const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (x, y, s) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const noise = (x, y, s = 0) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return mix(mix(hash(i, j, s), hash(i + 1, j, s), a), mix(hash(i, j + 1, s), hash(i + 1, j + 1, s), a), b) * 2 - 1; };
export const fbm = (x, y, s = 0, o = 3) => { let a = 0.5, f = 1, t = 0; for (let k = 0; k < o; k++) { t += a * noise(x * f, y * f, s + k * 17); a *= 0.5; f *= 2.03; } return t; };
export const bump = (x, w, cx, cw, rx, rw, h, p = 1) => h * Math.exp(-((((x - cx) / rx) ** 2 + ((w - cw) / rw) ** 2) ** p));
// smooth curve through control points, sampled every `step`
export function curve(pts, step = 0.1) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], 0, p[1])), false, 'centripetal'), n = Math.ceil(c.getLength() / step);
  return c.getSpacedPoints(n).map((v) => [v.x, v.z]);
}
export const distTo = (line, x, w) => { let d = 1e9; for (const p of line) { const q = (p[0] - x) ** 2 + (p[1] - w) ** 2; if (q < d) d = q; } return Math.sqrt(d); };

function contour(g, nx, nw, step, W, iso) {
  const at = (i, j) => g[j * (nx + 1) + i], next = new Map(), pt = new Map();
  const H = (i, j) => { const k = `h${i},${j}`; if (!pt.has(k)) { const a = at(i, j), b = at(i + 1, j); pt.set(k, [-W / 2 + (i + clamp((iso - a) / (b - a), 0.02, 0.98)) * step, j * step]); } return k; };
  const V = (i, j) => { const k = `v${i},${j}`; if (!pt.has(k)) { const a = at(i, j), b = at(i, j + 1); pt.set(k, [-W / 2 + i * step, (j + clamp((iso - a) / (b - a), 0.02, 0.98)) * step]); } return k; };
  for (let j = 0; j < nw; j++) for (let i = 0; i < nx; i++) {
    const a = at(i, j) > iso, b = at(i + 1, j) > iso, c = at(i + 1, j + 1) > iso, d = at(i, j + 1) > iso, q = a | (b << 1) | (c << 2) | (d << 3); if (q === 0 || q === 15) continue;
    const mid = (at(i, j) + at(i + 1, j) + at(i + 1, j + 1) + at(i, j + 1)) / 4 > iso, go = (s) => { const f = { B: () => H(i, j), T: () => H(i, j + 1), L: () => V(i, j), R: () => V(i + 1, j) }; next.set(f[s[0]](), f[s[1]]()); };
    const t = { 1: ['BL'], 2: ['RB'], 3: ['RL'], 4: ['TR'], 5: mid ? ['BR', 'TL'] : ['BL', 'TR'], 6: ['TB'], 7: ['TL'], 8: ['LT'], 9: ['BT'], 10: mid ? ['LB', 'RT'] : ['RB', 'LT'], 11: ['RT'], 12: ['LR'], 13: ['BR'], 14: ['LB'] }[q]; for (const s of t) go(s);
  }
  const out = []; while (next.size) { const s = next.keys().next().value, l = []; let k = s; while (next.has(k)) { l.push(pt.get(k)); const n = next.get(k); next.delete(k); k = n; } if (l.length > 5) out.push(l); }
  return out;
}
const area = (l) => { let a = 0; for (let i = 0, n = l.length; i < n; i++) { const p = l[i], q = l[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
const inside = (l, x, y) => { let c = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (l[i][1] > y !== l[j][1] > y && x < ((l[j][0] - l[i][0]) * (y - l[i][1])) / (l[j][1] - l[i][1]) + l[i][0]) c = !c; return c; };
function thin(l, eps, max) { // Douglas-Peucker on a closed loop, then no edge longer than max
  const dp = (a) => { if (a.length < 3) return a; const p = a[0], q = a[a.length - 1], dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1e-9; let m = 0, k = 0; for (let i = 1; i < a.length - 1; i++) { const d = Math.abs((a[i][0] - p[0]) * dy - (a[i][1] - p[1]) * dx) / L; if (d > m) { m = d; k = i; } } return m > eps ? [...dp(a.slice(0, k + 1)).slice(0, -1), ...dp(a.slice(k))] : [p, q]; };
  const h = l.length >> 1, r = [...dp(l.slice(0, h + 1)).slice(0, -1), ...dp([...l.slice(h), l[0]]).slice(0, -1)], o = [];
  for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length], n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / max); for (let a = 0; a < n; a++) o.push([mix(p[0], q[0], a / n), mix(p[1], q[1], a / n)]); }
  return o;
}

// o: { W, L, T, h(x, w) in layers, ramp: [hex per layer], ink, line }
export function land(k, o) {
  const { W, L, T, h, ramp, step = 0.1 } = o, nx = Math.round(W / step), nw = Math.round(L / step), g = new Float64Array((nx + 1) * (nw + 1)); let top = 0;
  for (let j = 0; j <= nw; j++) for (let i = 0; i <= nx; i++) { const v = i === 0 || j === 0 || i === nx || j === nw ? -1 : h(-W / 2 + i * step, j * step); g[j * (nx + 1) + i] = v; top = Math.max(top, Math.floor(v + 0.5)); }
  const put = (P, N, I, c, mat, ghost) => { const b = k.M.length; k.raw(P, N, I, c, { mat: 'matte', ghost, tag: 'land' }); for (let i = b; i < k.M.length; i++) k.M[i] = mat; };
  put([-W / 2, 0, 0, W / 2, 0, 0, W / 2, 0, -L, -W / 2, 0, -L], [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], [0, 1, 2, 0, 2, 3], ramp[0], TOP);
  const levels = [];
  for (let l = 1; l <= top; l++) {
    const loops = contour(g, nx, nw, step, W, l - 0.5).filter((q) => Math.abs(area(q)) > 0.06).map((q) => thin(q, 0.011, 0.5)).map((p) => ({ p, a: area(p) })), y = l * T, c = ramp[Math.min(l, ramp.length - 1)], cl = lin(c), dark = cl.map((v) => v * 0.8);
    levels.push({ y, loops: loops.map((q) => q.p) });
    const outer = loops.filter((q) => q.a > 0), holes = loops.filter((q) => q.a < 0); for (const q of outer) q.h = [];
    for (const q of holes) { const [x, w] = q.p[0]; let best = null; for (const u of outer) if (u.a > -q.a && inside(u.p, x, w) && (!best || u.a < best.a)) best = u; best?.h.push(q.p); }
    for (const q of outer) {
      const all = [q.p, ...q.h].flat(), F = THREE.ShapeUtils.triangulateShape(q.p.map((v) => new THREE.Vector2(v[0], v[1])), q.h.map((r) => r.map((v) => new THREE.Vector2(v[0], v[1])))), I = [];
      for (const [a, b, d] of F) { const A = all[a], B = all[b], D = all[d], s = (B[0] - A[0]) * (D[1] - A[1]) - (D[0] - A[0]) * (B[1] - A[1]); if (Math.abs(s) < 1e-9) continue; s > 0 ? I.push(a, b, d) : I.push(a, d, b); }
      put(all.flatMap((v) => [v[0], y, -v[1]]), all.flatMap(() => [0, 1, 0]), I, c, TOP);
    }
    for (const { p } of loops) {
      const n = p.length, nn = p.map((_, i) => { const a = p[(i + n - 1) % n], b = p[(i + 1) % n], dx = b[0] - a[0], dw = b[1] - a[1], q = Math.hypot(dx, dw) || 1; return [dw / q, dx / q]; }), P = [], N = [], I = [], P2 = [], N2 = [], I2 = [];
      p.forEach((v, i) => { const [a, b] = nn[i]; P.push(v[0], y - T, -v[1], v[0], y, -v[1]); N.push(a, 0, b, a, 0, b); const e = o.line ?? 0.036; P2.push(v[0] - a * 0.012, y + 0.005, -v[1] - b * 0.012, v[0] - a * (0.012 + e), y + 0.005, -v[1] - b * (0.012 + e)); N2.push(0, 1, 0, 0, 1, 0); const j = (i + 1) % n, s = i * 2, t = j * 2; I.push(s, t, t + 1, s, t + 1, s + 1); I2.push(s, t, t + 1, s, t + 1, s + 1); });
      put(P, N, I, () => dark, 0); put(P2, N2, I2, () => cl.map((x) => x * 0.42), LINE, true);
    }
  }
  const lv = (x, w) => { const a = clamp((x + W / 2) / step, 0, nx - 1e-6), b = clamp(w / step, 0, nw - 1e-6), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, q = (c, d) => g[d * (nx + 1) + c]; return Math.max(0, Math.floor(mix(mix(q(i, j), q(i + 1, j), u), mix(q(i, j + 1), q(i + 1, j + 1), u), v) + 0.5)); };
  k.land = { W, L, T, levels, level: lv, y: (x, w) => lv(x, w) * T }; return k.land;
}
// dashes along a walk, laid on whatever layer is under them; also keeps the walk for the site
export function trail(k, line, c = '#f0442b') {
  const ld = k.land, H = (x, z) => Math.max(ld.y(x, z), ld.deck?.(x, z) ?? 0), P = [], N = [], I = [], w = 0.05, ys = line.map((p) => H(p[0], p[1])); k.trail = line.filter((_, i) => i % 3 === 0 || i === line.length - 1).map((p) => [+p[0].toFixed(3), +H(p[0], p[1]).toFixed(3), +(-p[1]).toFixed(3)]);
  for (let i = 1; i + 4 < line.length; i += 6) { if (new Set(ys.slice(i - 1, i + 6)).size > 1) continue; for (let j = 0; j < 3; j++) { const a = line[i + j], b = line[i + j + 1], dx = b[0] - a[0], dw = b[1] - a[1], q = Math.hypot(dx, dw) || 1, ox = (-dw / q) * w, ow = (dx / q) * w, y = ys[i] + 0.012, s = P.length / 3; P.push(a[0] - ox, y, -(a[1] - ow), b[0] - ox, y, -(b[1] - ow), b[0] + ox, y, -(b[1] + ow), a[0] + ox, y, -(a[1] + ow)); for (let z = 0; z < 4; z++) N.push(0, 1, 0); I.push(s, s + 1, s + 2, s, s + 2, s + 3); } }
  const b = k.M.length; k.raw(P, N, I, c, { ghost: true }); for (let i = b; i < k.M.length; i++) k.M[i] = TRAIL;
}
// which layer each texel of the light picture shows
export function raster(ld, tw, th) {
  const out = new Uint8Array(tw * th);
  ld.levels.forEach((lv, li) => { for (let j = 0; j < th; j++) { const w = ((j + 0.5) / th) * ld.L, xs = []; for (const l of lv.loops) for (let i = 0, n = l.length; i < n; i++) { const p = l[i], q = l[(i + 1) % n]; if (p[1] > w !== q[1] > w) xs.push(p[0] + ((w - p[1]) / (q[1] - p[1])) * (q[0] - p[0])); } xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) { const a = Math.max(0, Math.ceil((xs[i] / ld.W + 0.5) * tw - 0.5)), b = Math.min(tw - 1, Math.floor((xs[i + 1] / ld.W + 0.5) * tw - 0.5)); for (let t = a; t <= b; t++) out[j * tw + t] = li + 1; } } });
  return out;
}
