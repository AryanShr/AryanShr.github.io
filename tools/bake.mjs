// Builds every floor, path-traces its light on all CPU cores and writes the
// compact files the site streams. Usage: node tools/bake.mjs [--spp 64] [--only roof,desk]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { buildBVH, baker } from './trace.mjs';
import { tessellate } from './geo.mjs';

if (!isMainThread) {
  parentPort.on('message', ({ scene, P, N, out, from, to }) => {
    const f = baker(scene), w = scene.ao ? 1 : 6;
    for (let i = from; i < to; i++) { const r = f(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); for (let k = 0; k < w; k++) out[i * w + k] = r[k]; }
    parentPort.postMessage(0);
  });
} else await main();

async function main() {
  const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
  const spp = +arg('--spp', 192), only = arg('--only', '')?.split(',').filter(Boolean);
  const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..'), outDir = path.join(root, 'assets/world'), cacheDir = path.join(root, '.cache');
  fs.mkdirSync(outDir, { recursive: true }); fs.mkdirSync(cacheDir, { recursive: true });
  const { rooms } = await import('./world.mjs'), { parts } = await import('./cast.mjs'), { raster } = await import('./land.mjs'), res = +arg('--res', 1024), pics = [];
  os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL); // the computer stays usable while this runs
  const pool = Array.from({ length: Math.max(2, os.cpus().length >> 1) }, () => new Worker(fileURLToPath(import.meta.url), { workerData: 1 }));
  const shared = (a, T = Float32Array) => { const s = new T(new SharedArrayBuffer(a.length * T.BYTES_PER_ELEMENT)); s.set(a); return s; };

  const run = async (scene, P, N) => {
    const n = P.length / 3, w = scene.ao ? 1 : 6, out = shared(new Float32Array(n * w)), sp = shared(P), sn = shared(N), step = Math.max(24, Math.ceil(n / (pool.length * 8))); let next = 0;
    await Promise.all(pool.map((wk) => new Promise((res, rej) => {
      const go = () => { if (next >= n) { wk.off('message', go); wk.off('error', rej); return res(); } const from = next; next = Math.min(n, next + step); wk.postMessage({ scene, P: sp, N: sn, out, from, to: next }); };
      wk.on('message', go); wk.on('error', rej); go();
    })));
    return new Float32Array(out);
  };
  const cached = async (key, f) => { const p = path.join(cacheDir, key + '.f32'); if (fs.existsSync(p)) { const b = fs.readFileSync(p); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); } const r = await f(); fs.writeFileSync(p, Buffer.from(r.buffer)); return r; };
  const hash = (...a) => { const h = createHash('sha1'); for (const x of a) h.update(typeof x === 'string' ? x : Buffer.from(Float32Array.from(x).buffer)); return h.digest('hex').slice(0, 20); };

  let total = 0;
  for (const room of rooms) {
    if (only.length && !only.includes(room.id)) continue;
    const t0 = Date.now(), k = room.build(), n = k.P.length / 3;
    // three tries per probe, because one of them may land inside a prop
    const probes = []; for (const [dx, y, z] of [[0, 2.6, -7.5], [-0.5, 3.4, -9], [0.2, 2.2, -5.5]]) for (const x of [-3.2, 0, 3.2]) for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) probes.push([x + dx * Math.sign(x), y, z, ...d]);
    // only the upright parts need light per vertex: list those, then the probes, then the texels
    const up = k.M.flatMap((m, i) => (m < 4 ? [i] : [])), tw = res, th = Math.round((res * k.land.L) / k.land.W), lay = raster(k.land, tw, th), head = up.length + probes.length, P = new Float32Array((head + tw * th) * 3), N = new Float32Array(P.length);
    up.forEach((v, i) => { for (let c = 0; c < 3; c++) { P[i * 3 + c] = k.P[v * 3 + c]; N[i * 3 + c] = k.N[v * 3 + c]; } }); probes.forEach((p, i) => { P.set(p.slice(0, 3), (up.length + i) * 3); N.set(p.slice(3), (up.length + i) * 3); });
    for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) { const q = (head + j * tw + i) * 3; P[q] = ((i + 0.5) / tw - 0.5) * k.land.W; P[q + 1] = lay[j * tw + i] * k.land.T + 0.002; P[q + 2] = -((j + 0.5) / th) * k.land.L; N[q + 1] = 1; }
    const lights = k.lights.map((l) => ({ ...l, max: Math.max(...l.on, ...l.off) }));
    const sun = room.sun && (() => { const v = room.sun.dir, l = Math.hypot(...v), pts = []; for (let i = 0; i < 12; i++) { const a = i * 2.399963, r = room.sun.soft * Math.sqrt((i + 0.5) / 12), d = [v[0] / l + r * Math.cos(a), v[1] / l + r * Math.sin(a) * 0.6, v[2] / l + r * Math.sin(a)], q = Math.hypot(...d); pts.push(d[0] / q, d[1] / q, d[2] / q); } return { pts, on: room.sun.on, off: room.sun.off }; })();
    const key = hash(P, N, k.A, k.I, k.solid, JSON.stringify([lights.map((l) => [...l.pts, l.area, l.on, l.off]), room.env, sun, spp, 'v1']));
    const Z = await cached(`${room.id}-${key}`, () => run({ bvh: buildBVH(k.P, k.I, k.solid, k.A), lights, env: room.env, sun, spp }, P, N));
    refine(k); const n2 = k.P.length / 3, L = new Float32Array((n2 + probes.length) * 6); up.forEach((v, i) => L.set(Z.subarray(i * 6, i * 6 + 6), v * 6)); L.set(Z.subarray(up.length * 6, head * 6), n2 * 6);
    holes(Z, head, tw, th); const ex = room.exposure ?? 1, sq = (x) => Math.round(255 * Math.sqrt(Math.min(1, (ex * Math.max(0, x)) / 2.5))), lit = Buffer.alloc(tw * th * 4, 255), day = Buffer.alloc((tw >> 1) * (th >> 1) * 4, 255);
    for (let i = 0; i < tw * th; i++) for (let c = 0; c < 3; c++) lit[i * 4 + c] = sq(Z[(head + i) * 6 + c]);
    for (let j = 0; j < th >> 1; j++) for (let i = 0; i < tw >> 1; i++) { let s = 0; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) for (let c = 0; c < 3; c++) s += Z[(head + (j * 2 + b) * tw + i * 2 + a) * 6 + 3 + c]; const v = sq(s / 12); for (let c = 0; c < 3; c++) day[(j * (tw >> 1) + i) * 4 + c] = v; }
    pics.push([`${room.id}.webp`, tw, th, lit, 0.86], [`${room.id}-day.webp`, tw >> 1, th >> 1, day, 0.8]);
    const bytes = write(path.join(outDir, room.id + '.bin'), k, L, room, n2, probes.length); total += bytes;
    console.log(`${room.id.padEnd(10)} ${String(n2).padStart(6)} verts ${String((k.I.length + k.G.length) / 3).padStart(6)} tris ${(bytes / 1024).toFixed(0).padStart(5)} KB  ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }
  if (!only.length || only.includes('parts')) {
    const t0 = Date.now(), table = {}, all = { P: [], N: [], A: [], M: [], I: [], G: [], ao: [] };
    for (const [name, build] of Object.entries(parts)) {
      const k = build(), P = Float32Array.from(k.P), N = Float32Array.from(k.N), base = all.P.length / 3;
      const ao = await cached(`part-${name}-${hash(P, N, k.I)}`, () => run({ bvh: buildBVH(k.P, k.I, k.solid, null), ao: 1.1, spp: 96, lights: [] }, P, N));
      table[name] = [all.I.length, k.I.length, k.G.length ? 1 : 0]; for (const i of k.I) all.I.push(i + base);
      for (const key of ['P', 'N', 'A', 'M']) for (const v of k[key]) all[key].push(v); for (const v of ao) all.ao.push(v);
    }
    const bytes = writeParts(path.join(outDir, 'parts.bin'), all, table); total += bytes;
    console.log(`parts      ${String(all.P.length / 3).padStart(6)} verts ${String(all.I.length / 3).padStart(6)} tris ${(bytes / 1024).toFixed(0).padStart(5)} KB  ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }
  for (const w of pool) w.terminate();
  if (pics.length) { // the browser is the only WebP encoder around
    const { chromium } = await import('playwright-core'), b = await chromium.launch({ channel: 'msedge' }), p = await b.newPage();
    for (const [name, w, h, raw, q] of pics) { const z = Buffer.from(await p.evaluate(async ([s, w, h, q]) => { const u = Uint8ClampedArray.from(atob(s), (c) => c.charCodeAt(0)), c = new OffscreenCanvas(w, h); c.getContext('2d').putImageData(new ImageData(u, w, h), 0, 0); const o = new Uint8Array(await (await c.convertToBlob({ type: 'image/webp', quality: q })).arrayBuffer()); let t = ''; for (let i = 0; i < o.length; i += 8192) t += String.fromCharCode(...o.subarray(i, i + 8192)); return btoa(t); }, [raw.toString('base64'), w, h, q]), 'base64'); fs.writeFileSync(path.join(outDir, name), z); total += z.length; console.log(name.padEnd(18), (z.length / 1024).toFixed(0) + ' KB'); }
    await b.close();
  }
  console.log(`written ${(total / 1024).toFixed(0)} KB`);
}

// smaller triangles in the big flat sheets, after the light is done: the land bends as it rises and folds, and long triangles would show
function refine(k) {
  const by = new Map(), keep = []; for (let i = 0; i < k.I.length; i += 3) { const a = k.I[i], y = k.P[a * 3 + 1]; if (k.M[a] === 4 && y > 0) { if (!by.has(y)) by.set(y, []); by.get(y).push(k.I[i], k.I[i + 1], k.I[i + 2]); } else keep.push(k.I[i], k.I[i + 1], k.I[i + 2]); }
  for (const idx of by.values()) { const old = [...new Set(idx)], at = new Map(old.map((v, i) => [v, i])), pick = (a) => old.flatMap((v) => [a[v * 3], a[v * 3 + 1], a[v * 3 + 2]]), t = tessellate(pick(k.P), pick(k.N), idx.map((v) => at.get(v)), k.P.length > 135e3 ? 1.15 : 0.85), base = k.P.length / 3, col = [0, 1, 2].map((c) => k.A[old[0] * 3 + c]);
    for (let i = old.length; i < t.P.length / 3; i++) { k.P.push(t.P[i * 3], t.P[i * 3 + 1], t.P[i * 3 + 2]); k.N.push(0, 1, 0); k.A.push(...col); k.Eon.push(0, 0, 0); k.Eoff.push(0, 0, 0); k.M.push(4); k.Z.push(128); }
    for (const v of t.I) keep.push(v < old.length ? old[v] : base + v - old.length); }
  k.I = keep;
}
// paper hidden under a model is black; fill it from its surroundings, so nothing shows when the land folds flat
function holes(Z, head, w, h) {
  const lv = [{ w, h, d: new Float32Array(w * h * 6), k: new Float32Array(w * h) }]; for (let i = 0; i < w * h; i++) { const q = (head + i) * 6; if (Z[q + 3] + Z[q + 4] + Z[q + 5] > 0.12) { lv[0].k[i] = 1; for (let c = 0; c < 6; c++) lv[0].d[i * 6 + c] = Z[q + c]; } }
  while (Math.max(lv.at(-1).w, lv.at(-1).h) > 1) { const a = lv.at(-1), W2 = Math.max(1, (a.w + 1) >> 1), H2 = Math.max(1, (a.h + 1) >> 1), b = { w: W2, h: H2, d: new Float32Array(W2 * H2 * 6), k: new Float32Array(W2 * H2) }; for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { const i = y * a.w + x, j = (y >> 1) * W2 + (x >> 1); if (a.k[i]) { b.k[j] += 1; for (let c = 0; c < 6; c++) b.d[j * 6 + c] += a.d[i * 6 + c]; } } for (let j = 0; j < W2 * H2; j++) if (b.k[j]) { for (let c = 0; c < 6; c++) b.d[j * 6 + c] /= b.k[j]; b.k[j] = 1; } lv.push(b); }
  for (let l = lv.length - 2; l >= 0; l--) { const a = lv[l], b = lv[l + 1]; for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { const i = y * a.w + x; if (!a.k[i]) { const j = (y >> 1) * b.w + (x >> 1); for (let c = 0; c < 6; c++) a.d[i * 6 + c] = b.d[j * 6 + c]; } } }
  for (let i = 0; i < w * h; i++) if (!lv[0].k[i]) for (let c = 0; c < 6; c++) Z[(head + i) * 6 + c] = lv[0].d[i * 6 + c];
}

// ---- encoding: quantise, delta, split into byte planes, gzip ----------------
function curve(x) { x = Math.max(0, x); return Math.min(1, (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)); }
function enc(x) { const y = curve(x); return Math.round(255 * (y <= 0.0031308 ? y * 12.92 : 1.055 * y ** (1 / 2.4) - 0.055)); }
function planes16(vals) { const n = vals.length, lo = Buffer.alloc(n), hi = Buffer.alloc(n); let p = 0; for (let i = 0; i < n; i++) { let d = (vals[i] - p) << 16 >> 16; p = vals[i]; d = d < 0 ? -d * 2 - 1 : d * 2; lo[i] = d & 255; hi[i] = d >> 8; } return [lo, hi]; }
function plane8(vals) { const o = Buffer.alloc(vals.length); let p = 0; for (let i = 0; i < vals.length; i++) { o[i] = (vals[i] - p) & 255; p = vals[i]; } return o; }
function pack(file, head, bufs) {
  let j = Buffer.from(JSON.stringify(head)); j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 32)]);
  const h = Buffer.alloc(4); h.writeUInt32LE(j.length); const z = zlib.gzipSync(Buffer.concat([h, j, ...bufs]), { level: 9 }); fs.writeFileSync(file, z); return z.length;
}
function quant(P, n) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n * 3; i++) { lo[i % 3] = Math.min(lo[i % 3], P[i]); hi[i % 3] = Math.max(hi[i % 3], P[i]); }
  const c = lo.map((l, i) => (l + hi[i]) / 2), s = lo.map((l, i) => Math.max(1e-6, (hi[i] - l) / 2)), out = [];
  for (let a = 0; a < 3; a++) { const v = new Int32Array(n); for (let i = 0; i < n; i++) v[i] = Math.round(((P[i * 3 + a] - c[a]) / s[a]) * 32767); out.push(...planes16(v)); }
  return { c, s, out };
}
function col3(r, g, b) { return [plane8(g), plane8(r.map((v, i) => (v - g[i]) & 255)), plane8(b.map((v, i) => (v - g[i]) & 255))]; }
function normals(N, n) { const o = []; for (let a = 0; a < 3; a++) { const v = new Int32Array(n); for (let i = 0; i < n; i++) v[i] = Math.round(N[i * 3 + a] * 127) & 255; o.push(plane8(v)); } return o; }
function write(file, k, L, room, n, np) {
  if (n > 65535) throw new Error(`${room.id}: ${n} vertices, the limit is 65535`);
  const ex = room.exposure ?? 1, q = quant(k.P, n), ch = Array.from({ length: 6 }, () => new Int32Array(n));
  for (let i = 0; i < n; i++) { const day = (0.93 * (L[i * 6 + 3] + L[i * 6 + 4] + L[i * 6 + 5])) / 3; for (let c = 0; c < 3; c++) { ch[c][i] = k.M[i] > 3 ? Math.round(255 * Math.min(1, k.A[i * 3 + c]) ** (1 / 2.2)) : enc(ex * (k.A[i * 3 + c] * L[i * 6 + c] + k.Eon[i * 3 + c])); ch[3 + c][i] = enc(ex * day); } }
  // drop the darkest of the three tries for each of the 3 positions, average the rest
  const probes = []; for (let x = 0; x < 3; x++) { const tries = [0, 1, 2].map((a) => { const at = (n + a * 18 + x * 6) * 6, v = Array.from(L.slice(at, at + 36)); return { v, sum: v.reduce((p, q) => p + q, 0) }; }).sort((a, b) => b.sum - a.sum); for (let i = 0; i < 36; i++) probes.push(+(((tries[0].v[i] + tries[1].v[i]) / 2) * ex).toFixed(4)); }
  return pack(file, { v: n, i: k.I.length, g: k.G.length, c: q.c, s: q.s, probes, trail: k.trail, spots: k.spots, lv: k.land && { x: 55, w: 63, s: Array.from({ length: 63 }, (_, j) => Array.from({ length: 55 }, (_, i) => k.land.level(-k.land.W / 2 + ((i + 0.5) / 55) * k.land.W, ((j + 0.5) / 63) * k.land.L).toString(36)).join('')).join('') } }, [...q.out, ...normals(k.N, n), plane8(k.M), ...col3(ch[0], ch[1], ch[2]), ...col3(ch[3], ch[4], ch[5]), plane8(k.Z), ...planes16([...k.I, ...k.G])]);
}
function writeParts(file, k, table) {
  const n = k.P.length / 3, q = quant(k.P, n), ch = Array.from({ length: 3 }, () => new Int32Array(n)), ao = new Int32Array(n); if (n > 65535) throw new Error('parts need <= 65535 vertices, got ' + n);
  for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) ch[c][i] = Math.round(255 * Math.min(1, k.A[i * 3 + c]) ** (1 / 2.2)); ao[i] = Math.round(255 * Math.min(1, k.ao[i])); }
  return pack(file, { v: n, i: k.I.length, g: 0, c: q.c, s: q.s, table }, [...q.out, ...normals(k.N, n), plane8(k.M), ...col3(ch[0], ch[1], ch[2]), plane8(ao), ...planes16(k.I)]);
}
