// Geometry kit used at build time only. Everything in the bank is generated here:
// no downloaded models, no textures. A Kit collects triangles plus the light
// sources that tools/bake.mjs needs to path-trace the room.
import fs from 'node:fs';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import opentype from 'opentype.js';

const loadFont = (p) => {
  const b = fs.readFileSync(new URL(`../node_modules/${p}`, import.meta.url));
  return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
const FONTS = {
  rozha: loadFont('@fontsource/rozha-one/files/rozha-one-latin-400-normal.woff'),
  anek: loadFont('@fontsource/anek-latin/files/anek-latin-latin-800-normal.woff'),
  yatra: loadFont('@fontsource/yatra-one/files/yatra-one-latin-400-normal.woff'),
};
const EXT = { // the rupee sign lives in the extended subsets
  rozha: loadFont('@fontsource/rozha-one/files/rozha-one-latin-ext-400-normal.woff'),
  anek: loadFont('@fontsource/anek-latin/files/anek-latin-latin-ext-800-normal.woff'),
};
const fontFor = (name, ch) => (FONTS[name].charToGlyphIndex(ch) ? FONTS[name] : EXT[name]);

export const MAT = { matte: 0, metal: 1, glow: 2, glass: 3 };
export const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
// light value that survives the tone curve in bake.mjs and lands on exactly this colour
export const flat = (hex, k = 1) => lin(hex).map((y) => { y = Math.min(0.985, y * k); const a = 2.43 * y - 2.51, b = 0.59 * y - 0.03, c = 0.14 * y; return (-b - Math.sqrt(b * b - 4 * a * c)) / (2 * a); });
const M4 = THREE.Matrix4, V3 = THREE.Vector3;
const TAU = Math.PI * 2;

export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Split long edges at shared midpoints so per-vertex light has enough detail.
export function tessellate(pos, nrm, idx, max) {
  const P = Array.from(pos), N = Array.from(nrm), out = [], stack = Array.from(idx), mids = new Map(), m2 = max * max * 1.0001;
  const l2 = (a, b) => { const x = P[a * 3] - P[b * 3], y = P[a * 3 + 1] - P[b * 3 + 1], z = P[a * 3 + 2] - P[b * 3 + 2]; return x * x + y * y + z * z; };
  const mid = (a, b) => {
    const k = a < b ? a * 4194304 + b : b * 4194304 + a; let m = mids.get(k);
    if (m === undefined) {
      m = P.length / 3; mids.set(k, m);
      let nx = 0, ny = 0, nz = 0;
      for (let i = 0; i < 3; i++) P.push((P[a * 3 + i] + P[b * 3 + i]) / 2);
      nx = N[a * 3] + N[b * 3]; ny = N[a * 3 + 1] + N[b * 3 + 1]; nz = N[a * 3 + 2] + N[b * 3 + 2];
      const l = Math.hypot(nx, ny, nz) || 1; N.push(nx / l, ny / l, nz / l);
    }
    return m;
  };
  while (stack.length) {
    const c = stack.pop(), b = stack.pop(), a = stack.pop(), ab = l2(a, b), bc = l2(b, c), ca = l2(c, a), m = Math.max(ab, bc, ca);
    if (m <= m2) out.push(a, b, c);
    else if (m === ab) { const d = mid(a, b); stack.push(a, d, c, d, b, c); }
    else if (m === bc) { const d = mid(b, c); stack.push(a, b, d, a, d, c); }
    else { const d = mid(c, a); stack.push(a, b, d, d, b, c); }
  }
  return { P, N, I: out };
}

// Extrusions arrive as loose triangles. Share corners whose faces nearly agree:
// smooth curves, crisp edges, about a quarter of the vertices.
function weld(g) {
  const p = g.attributes.position, n = g.attributes.normal, map = new Map(), P = [], N = [], I = [];
  for (let i = 0; i < p.count; i++) {
    const k = `${Math.round(p.getX(i) * 2e3)},${Math.round(p.getY(i) * 2e3)},${Math.round(p.getZ(i) * 2e3)}`, a = [n.getX(i), n.getY(i), n.getZ(i)];
    let l = map.get(k); if (!l) map.set(k, (l = []));
    let v = l.find((q) => q.n[0] * a[0] + q.n[1] * a[1] + q.n[2] * a[2] > 0.8);
    if (!v) { v = { n: a, id: P.length / 3 }; l.push(v); P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(0, 0, 0); }
    for (let c = 0; c < 3; c++) N[v.id * 3 + c] += a[c]; I.push(v.id);
  }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
  const o = new THREE.BufferGeometry(), J = []; for (let i = 0; i < I.length; i += 3) if (I[i] !== I[i + 1] && I[i + 1] !== I[i + 2] && I[i] !== I[i + 2]) J.push(I[i], I[i + 1], I[i + 2]);
  o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setIndex(J); return o;
}

const cache = new Map();
const memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };

export class Kit {
  constructor(name, tess = 0.6) {
    this.name = name; this.tess = tess;
    this.P = []; this.N = []; this.A = []; this.Eon = []; this.Eoff = []; this.M = []; this.I = []; this.G = []; this.Z = [];
    this.lights = []; this.m = [new M4()];
  }
  get top() { return this.m[this.m.length - 1]; }
  at(x, y, z, fn, { ry = 0, rx = 0, rz = 0, s = 1 } = {}) {
    const k = Array.isArray(s) ? s : [s, s, s];
    const m = new M4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new V3(...k));
    // a model rises from the paper as one piece, so every point remembers how far it is from the middle of its base
    const own = this.m.length === 1 && this.az === undefined; if (own) this.az = z; this.m.push(this.top.clone().multiply(m)); fn(this); this.m.pop(); if (own) this.az = undefined; return this;
  }
  // Core: append a BufferGeometry. c = '#hex' or (p,n)=>[r,g,b] linear.
  add(geo, c, o = {}) {
    const g = geo.index ? geo : weld(geo), m = o.m ? this.top.clone().multiply(o.m) : this.top;
    const nm = new THREE.Matrix3().getNormalMatrix(m), flip = m.determinant() < 0;
    const p = g.attributes.position, n = g.attributes.normal, v = new V3();
    const pos = new Float64Array(p.count * 3), nrm = new Float64Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m); pos.set([v.x, v.y, v.z], i * 3);
      v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); nrm.set([v.x, v.y, v.z], i * 3);
    }
    let idx = g.index ? Array.from(g.index.array) : Array.from({ length: p.count }, (_, i) => i);
    if (flip) for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; }
    const t = o.tess === 0 ? null : tessellate(pos, nrm, idx, o.tess ?? this.tess);
    this.raw(t ? t.P : pos, t ? t.N : nrm, t ? t.I : idx, c, o); return this;
  }
  raw(P, N, I, c, o = {}) {
    (this.stat ??= {})[o.tag ?? 'misc'] = (this.stat[o.tag ?? 'misc'] ?? 0) + P.length / 3;
    const base = this.P.length / 3, n = P.length / 3, fc = typeof c === 'function', col = fc ? null : lin(c);
    const mat = MAT[o.mat ?? 'matte'], on = o.on ?? [0, 0, 0], off = o.off ?? [0, 0, 0];
    for (let i = 0; i < n; i++) {
      const p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], nn = [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]];
      this.P.push(...p); this.N.push(...nn); this.A.push(...(fc ? c(p, nn) : col)); this.M.push(mat);
      this.Eon.push(...on); this.Eoff.push(...off); this.Z.push(this.az === undefined ? 128 : Math.max(1, Math.min(255, Math.round((this.az - p[2]) * 16) + 128)));
    }
    // glass and light panels do not block light
    const dst = mat === MAT.glass ? this.G : this.I, solid = mat !== MAT.glass && !o.ghost;
    for (let i = 0; i < I.length; i += 3) dst.push(I[i] + base, I[i + 1] + base, I[i + 2] + base);
    if (mat !== MAT.glass) { this.solid ??= []; for (let i = 0; i < I.length; i += 3) this.solid.push(solid ? 1 : 0); }
  }
  // ---- primitives. (x,y,z) = centre of the base unless noted -----------------
  box(x, y, z, w, h, d, c, o = {}) {
    const r = Math.min(o.r ?? 0.05, w / 2.01, h / 2.01, d / 2.01), k = `b${w},${h},${d},${r},${o.seg}`;
    const g = memo(k, () => r <= 0.002 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, o.seg ?? 1, r));
    return this.add(g, c, { tag: 'box', ...o, m: this.tr(x, y + h / 2, z, o) });
  }
  tr(x, y, z, o) {
    return new M4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'YXZ')), new V3(...(o.s ?? [1, 1, 1])));
  }
  cyl(x, y, z, r, h, c, o = {}) {
    const b = Math.min(o.b ?? 0.03, h / 2.01, r / 1.5), r2 = o.r2 ?? r;
    const pts = o.open ? [[r, 0], [r2, h]] : [[0, 0], [r - b, 0], [r, b], [r2, h - b], [r2 - b, h], [0, h]];
    return this.lathe(x, y, z, pts, c, { seg: 20, ...o });
  }
  sph(x, y, z, r, c, o = {}) {
    const g = memo(`s${o.seg}`, () => new THREE.SphereGeometry(1, o.seg ?? 20, Math.round((o.seg ?? 20) * 0.6)));
    const s = o.s ?? [1, 1, 1];
    return this.add(g, c, { tess: 0, ...o, m: this.tr(x, y, z, { ...o, s: s.map((k) => k * r) }) });
  }
  // profile [[radius, y], ...]; hard edges where the profile turns sharply
  lathe(x, y, z, pts, c, o = {}) {
    const seg = o.seg ?? 24, P = [], N = [], I = [], arc = o.arc ?? TAU;
    const cols = [], fc = Array.isArray(c);
    for (let j = 0; j < pts.length - 1; j++) {
      const [r0, y0] = pts[j], [r1, y1] = pts[j + 1]; if (r0 === r1 && y0 === y1) continue;
      const nr = y1 - y0, ny = -(r1 - r0), l = Math.hypot(nr, ny) || 1, base = P.length / 3;
      const na = this.latheNormal(pts, j, 0, o.smooth), nb = this.latheNormal(pts, j, 1, o.smooth);
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * arc, s = Math.sin(a), k = Math.cos(a);
        P.push(r0 * s, y0, r0 * k, r1 * s, y1, r1 * k);
        const A = na ?? [nr / l, ny / l], B = nb ?? [nr / l, ny / l];
        N.push(A[0] * s, A[1], A[0] * k, B[0] * s, B[1], B[0] * k);
        if (fc) { cols.push(c[j % c.length], c[j % c.length]); }
      }
      for (let i = 0; i < seg; i++) { const a = base + i * 2; if (r0 > 1e-6) I.push(a, a + 2, a + 1); if (r1 > 1e-6) I.push(a + 1, a + 2, a + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I);
    if (!fc) return this.add(g, c, { ...o, m: this.tr(x, y, z, o) });
    let i = 0; const L = cols.map(lin); // banded colours: needs an untessellated append
    return this.add(g, () => L[i++], { ...o, tess: 0, m: this.tr(x, y, z, o) });
  }
  latheNormal(pts, j, end, smooth) {
    if (!smooth) return null;
    const seg = (a) => { if (a < 0 || a >= pts.length - 1) return null; const nr = pts[a + 1][1] - pts[a][1], ny = pts[a][0] - pts[a + 1][0], l = Math.hypot(nr, ny) || 1; return [nr / l, ny / l]; };
    const s0 = seg(j), s1 = seg(end ? j + 1 : j - 1); if (!s1) return s0;
    if (s0[0] * s1[0] + s0[1] * s1[1] < 0.6) return s0;
    const x = s0[0] + s1[0], y = s0[1] + s1[1], l = Math.hypot(x, y) || 1; return [x / l, y / l];
  }
  torus(x, y, z, R, r, c, o = {}) {
    const g = new THREE.TorusGeometry(R, r, o.ts ?? 8, o.seg ?? 28, o.arc ?? TAU);
    return this.add(g, c, { tess: 0, ...o, m: this.tr(x, y, z, o) });
  }
  // round pipe through points, corners filleted by `bend`
  tube(pts, r, c, o = {}) {
    const path = new THREE.CurvePath(), v = pts.map((p) => new V3(...p)), bend = o.bend ?? 0.3; let prev = v[0];
    for (let i = 1; i < v.length - 1; i++) {
      const a = v[i].clone().sub(v[i - 1]), b = v[i + 1].clone().sub(v[i]), k = Math.min(bend, a.length() / 2.01, b.length() / 2.01);
      const p = v[i].clone().addScaledVector(a.normalize(), -k), q = v[i].clone().addScaledVector(b.normalize(), k);
      path.add(new THREE.LineCurve3(prev, p)); path.add(new THREE.QuadraticBezierCurve3(p, v[i], q)); prev = q;
    }
    path.add(new THREE.LineCurve3(prev, v[v.length - 1]));
    const n = o.n ?? Math.max(4, Math.round(path.getLength() / (o.step ?? 0.35)));
    return this.add(new THREE.TubeGeometry(path, n, r, o.seg ?? 10, false), c, { tess: 0, ...o });
  }
  extrude(shape, depth, x, y, z, c, o = {}) {
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: !!o.bevel, bevelSize: o.bevel ?? 0, bevelThickness: o.bevel ?? 0, bevelSegments: 1, curveSegments: o.curve ?? 8, steps: 1 });
    return this.add(g, c, { ...o, m: this.tr(x, y, z, o) });
  }
  poly(points, depth, x, y, z, c, o = {}) { return this.extrude(new THREE.Shape(points.map((p) => new THREE.Vector2(p[0], p[1]))), depth, x, y, z, c, o); }
  textWidth(str, size, font = 'rozha', track = 0) { return [...str].reduce((w, ch) => w + fontFor(font, ch).getAdvanceWidth(ch, size), 0) + track * size * (str.length - 1); }
  // extruded lettering, centred on x, baseline at y, back face at z
  text(str, x, y, z, size, depth, c, o = {}) {
    const fn = o.font ?? 'rozha', tr = o.track ?? 0, w = this.textWidth(str, size, fn, tr);
    let pen = o.align === 'left' ? 0 : -w / 2;
    for (const ch of str) {
      const f = fontFor(fn, ch), path = new THREE.ShapePath();
      for (const q of f.getPath(ch, 0, 0, size).commands) {
        if (q.type === 'M') path.moveTo(q.x, -q.y); else if (q.type === 'L') path.lineTo(q.x, -q.y);
        else if (q.type === 'Q') path.quadraticCurveTo(q.x1, -q.y1, q.x, -q.y); else if (q.type === 'C') path.bezierCurveTo(q.x1, -q.y1, q.x2, -q.y2, q.x, -q.y);
      }
      const shapes = path.subPaths.length ? path.toShapes(o.ccw ?? false) : [];
      if (shapes.length) {
        const g = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: !!o.bevel, bevelSize: o.bevel ?? 0, bevelThickness: o.bevel ?? 0, bevelSegments: 1, curveSegments: o.curve ?? (size < 0.4 ? 2 : 4), steps: 1 });
        const m = this.tr(x, y, z, o).multiply(new M4().makeTranslation(pen, 0, 0));
        this.add(g, c, { tess: o.tess ?? 0.5, tag: 'text', ...o, m });
      }
      pen += f.getAdvanceWidth(ch, size) + tr * size;
    }
    return this;
  }
  // ink printed on the paper: letters lying flat, centred on x, baseline w metres up the sheet
  print(str, x, w, size, c, o = {}) {
    const b = this.M.length, f = FONTS[o.font ?? 'yatra'], tw = f.getAdvanceWidth(str, size), path = new THREE.ShapePath();
    for (const q of f.getPath(str, 0, 0, size).commands) { if (q.type === 'M') path.moveTo(q.x, -q.y); else if (q.type === 'L') path.lineTo(q.x, -q.y); else if (q.type === 'Q') path.quadraticCurveTo(q.x1, -q.y1, q.x, -q.y); else if (q.type === 'C') path.bezierCurveTo(q.x1, -q.y1, q.x2, -q.y2, q.x, -q.y); }
    this.add(new THREE.ShapeGeometry(path.toShapes(false), 5), c, { tess: 0, ghost: true, m: this.tr(o.left ? x : x - tw / 2, 0.006, -w, { rx: -Math.PI / 2 }) }); for (let i = b; i < this.M.length; i++) this.M[i] = 5; return this;
  }
  // a printed circle, r0 to r1, lying at height y
  flatRing(x, w, r0, r1, c, y = 0.006, seg = 64) { const n = this.M.length, P = [], N = [], I = []; for (let i = 0; i < seg; i++) { const a = (i / seg) * TAU; P.push(x + Math.cos(a) * r0, y, -w - Math.sin(a) * r0, x + Math.cos(a) * r1, y, -w - Math.sin(a) * r1); N.push(0, 1, 0, 0, 1, 0); const p = i * 2, q = ((i + 1) % seg) * 2; I.push(p, p + 1, q + 1, p, q + 1, q); } this.raw(P, N, I, c, { ghost: true }); for (let i = n; i < this.M.length; i++) this.M[i] = 5; return this; }
  flatRect(x, w, a, b, c, y = 0.006) { const n = this.M.length; this.raw([x - a / 2, y, -w + b / 2, x + a / 2, y, -w + b / 2, x + a / 2, y, -w - b / 2, x - a / 2, y, -w - b / 2], [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], [0, 1, 2, 0, 2, 3], c, { ghost: true }); for (let i = n; i < this.M.length; i++) this.M[i] = 5; return this; }
  // flat grid: origin o, edges u and v (arrays), cell size step; skip(u,v) in metres
  grid(o0, u, v, step, c, o = {}) {
    const U = new V3(...u), W = new V3(...v), lu = U.length(), lv = W.length(), nu = Math.max(1, Math.round(lu / step)), nv = Math.max(1, Math.round(lv / step));
    const n = U.clone().cross(W).normalize(), P = [], N = [], I = [], O = new V3(...o0), q = new V3();
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { q.copy(O).addScaledVector(U, i / nu).addScaledVector(W, j / nv); P.push(q.x, q.y, q.z); N.push(n.x, n.y, n.z); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      if (o.skip && o.skip(((i + 0.5) / nu) * lu, ((j + 0.5) / nv) * lv)) continue;
      const a = j * (nu + 1) + i, b = a + 1, d = a + nu + 1, e = d + 1; I.push(a, b, d, b, e, d);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I);
    return this.add(g, c, { tag: 'grid', ...o, tess: 0 });
  }
  // ---- light sources --------------------------------------------------------
  // rectangular area light centred at (x,y,z) facing dir; also draws the panel
  panel(x, y, z, w, h, dir, on, off = [0, 0, 0], o = {}) {
    const n = new V3(...dir).normalize(), up = Math.abs(n.y) > 0.9 ? new V3(0, 0, -1) : new V3(0, 1, 0), u = up.clone().cross(n).normalize(), v = n.clone().cross(u);
    const S = 4, pts = [], m = this.top, p = new V3(), nn = n.clone().transformDirection(m);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { p.set(x, y, z).addScaledVector(u, ((i + 0.5) / S - 0.5) * w).addScaledVector(v, ((j + 0.5) / S - 0.5) * h).addScaledVector(n, 0.02).applyMatrix4(m); pts.push(p.x, p.y, p.z, nn.x, nn.y, nn.z); }
    this.lights.push({ pts: new Float32Array(pts), n: S * S, area: w * h, on, off, omni: 0 });
    if (!o.hidden) {
      const a = new V3(x, y, z).addScaledVector(u, -w / 2).addScaledVector(v, -h / 2);
      this.grid([a.x, a.y, a.z], [u.x * w, u.y * w, u.z * w], [v.x * h, v.y * h, v.z * h], 1, o.c ?? '#ffffff', { mat: 'glow', on: o.gon ?? on.map((e) => e * 0.6), off: o.goff ?? off.map((e) => e * 0.6), ghost: true });
    }
    return this;
  }
  // small round lamp that shines every way
  bulb(x, y, z, r, on, off = [0, 0, 0], o = {}) {
    const m = this.top, pts = [], p = new V3(), S = 12;
    for (let i = 0; i < S; i++) { const t = (i + 0.5) / S, ph = i * 2.399963, k = Math.sqrt(1 - (1 - 2 * t) ** 2); p.set(x + r * k * Math.cos(ph), y + r * (1 - 2 * t), z + r * k * Math.sin(ph)).applyMatrix4(m); pts.push(p.x, p.y, p.z, 0, 0, 0); }
    this.lights.push({ pts: new Float32Array(pts), n: S, area: Math.PI * r * r, on, off, omni: 1 });
    if (!o.hidden) this.sph(x, y, z, r, o.c ?? '#ffffff', { mat: 'glow', on: o.gon ?? on.map((e) => Math.min(e, 3)), off: o.goff ?? off.map((e) => Math.min(e, 3)), ghost: true, seg: 12 });
    return this;
  }
}
