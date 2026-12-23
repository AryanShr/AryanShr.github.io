// A small CPU path tracer. Each vertex gathers light twice from the same rays:
// once with the room's lights on, once with them off. The site blends the two.
const PI = Math.PI;

export function buildBVH(P, I, solid, A, N) {
  const ids = []; for (let t = 0; t < I.length / 3; t++) if (!solid || solid[t]) ids.push(t);
  const n = ids.length, cen = new Float32Array(n * 3), bb = new Float32Array(n * 6), ord = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    ord[i] = i; const t = ids[i] * 3;
    for (let k = 0; k < 3; k++) {
      const a = P[I[t] * 3 + k], b = P[I[t + 1] * 3 + k], c = P[I[t + 2] * 3 + k];
      bb[i * 6 + k] = Math.min(a, b, c); bb[i * 6 + 3 + k] = Math.max(a, b, c); cen[i * 3 + k] = (bb[i * 6 + k] + bb[i * 6 + 3 + k]) / 2;
    }
  }
  const B = [], R = [], F = [], C = [], X = [];
  const build = (lo, hi) => {
    const id = R.length, b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], cb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (let i = lo; i < hi; i++) { const o = ord[i]; for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], bb[o * 6 + k]); b[k + 3] = Math.max(b[k + 3], bb[o * 6 + 3 + k]); cb[k] = Math.min(cb[k], cen[o * 3 + k]); cb[k + 3] = Math.max(cb[k + 3], cen[o * 3 + k]); } }
    B.push(...b); R.push(0); F.push(lo); C.push(0); X.push(0);
    if (hi - lo <= 4) { C[id] = hi - lo; return id; }
    // binned surface-area split
    let best = 1e30, bx = -1, bs = 0; const NB = 12;
    for (let k = 0; k < 3; k++) {
      const e = cb[k + 3] - cb[k]; if (e < 1e-6) continue;
      const cnt = new Int32Array(NB), mb = Array.from({ length: NB }, () => [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]);
      for (let i = lo; i < hi; i++) { const o = ord[i], q = Math.min(NB - 1, ((cen[o * 3 + k] - cb[k]) / e * NB) | 0), m = mb[q]; cnt[q]++; for (let a = 0; a < 3; a++) { m[a] = Math.min(m[a], bb[o * 6 + a]); m[a + 3] = Math.max(m[a + 3], bb[o * 6 + 3 + a]); } }
      const area = (m) => { const x = m[3] - m[0], y = m[4] - m[1], z = m[5] - m[2]; return x < 0 ? 0 : x * y + y * z + z * x; };
      const join = (a, m) => { for (let i = 0; i < 3; i++) { a[i] = Math.min(a[i], m[i]); a[i + 3] = Math.max(a[i + 3], m[i + 3]); } };
      const ra = [], rc = []; let acc = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], c = 0;
      for (let q = NB - 1; q > 0; q--) { join(acc, mb[q]); c += cnt[q]; ra[q] = area(acc); rc[q] = c; }
      acc = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; c = 0;
      for (let q = 0; q < NB - 1; q++) { join(acc, mb[q]); c += cnt[q]; if (!c || !rc[q + 1]) continue; const cost = area(acc) * c + ra[q + 1] * rc[q + 1]; if (cost < best) { best = cost; bx = k; bs = cb[k] + (e * (q + 1)) / NB; } }
    }
    let m = lo;
    if (bx >= 0) for (let i = lo; i < hi; i++) if (cen[ord[i] * 3 + bx] < bs) { const t = ord[i]; ord[i] = ord[m]; ord[m++] = t; }
    if (m === lo || m === hi) { if (hi - lo <= 12) { C[id] = hi - lo; return id; } m = (lo + hi) >> 1; bx = 0; }
    X[id] = bx; build(lo, m); R[id] = build(m, hi); return id;
  };
  if (n) build(0, n); else { B.push(0, 0, 0, 0, 0, 0); R.push(0); F.push(0); C.push(0); X.push(0); }
  const sh = (T, a) => { const s = new T(new SharedArrayBuffer(Math.max(4, a.length * T.BYTES_PER_ELEMENT))); s.set(a); return s; };
  const T = new Float32Array(n * 9), TN = new Float32Array(n * 3), TA = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const t = ids[ord[i]] * 3, a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
    for (let k = 0; k < 3; k++) { T[i * 9 + k] = P[a + k]; T[i * 9 + 3 + k] = P[b + k] - P[a + k]; T[i * 9 + 6 + k] = P[c + k] - P[a + k]; TA[i * 3 + k] = A ? (A[a + k] + A[b + k] + A[c + k]) / 3 : 0.5; }
    let x = T[i * 9 + 4] * T[i * 9 + 8] - T[i * 9 + 5] * T[i * 9 + 7], y = T[i * 9 + 5] * T[i * 9 + 6] - T[i * 9 + 3] * T[i * 9 + 8], z = T[i * 9 + 3] * T[i * 9 + 7] - T[i * 9 + 4] * T[i * 9 + 6];
    const l = Math.hypot(x, y, z) || 1; TN[i * 3] = x / l; TN[i * 3 + 1] = y / l; TN[i * 3 + 2] = z / l;
  }
  return { B: sh(Float32Array, B), R: sh(Int32Array, R), F: sh(Int32Array, F), C: sh(Int32Array, C), X: sh(Int32Array, X), T: sh(Float32Array, T), TN: sh(Float32Array, TN), TA: sh(Float32Array, TA), n };
}

export function tracer({ B, R, F, C, X, T, n: count }) {
  const st = new Int32Array(96); const hit = { t: 0, i: -1 };
  const run = (ox, oy, oz, dx, dy, dz, tmax, any) => {
    if (!count) return false;
    if (dx === 0) dx = 1e-9; if (dy === 0) dy = 1e-9; if (dz === 0) dz = 1e-9;
    const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz; let sp = 0, n = 0, best = tmax, bi = -1;
    for (;;) {
      const k = n * 6; let a = (B[k] - ox) * ix, b = (B[k + 3] - ox) * ix, lo, hi; if (a < b) { lo = a; hi = b; } else { lo = b; hi = a; }
      a = (B[k + 1] - oy) * iy; b = (B[k + 4] - oy) * iy; if (a > b) { const t = a; a = b; b = t; } if (a > lo) lo = a; if (b < hi) hi = b;
      a = (B[k + 2] - oz) * iz; b = (B[k + 5] - oz) * iz; if (a > b) { const t = a; a = b; b = t; } if (a > lo) lo = a; if (b < hi) hi = b;
      if (hi >= lo && hi >= 0 && lo < best) {
        const c = C[n];
        if (c > 0) {
          for (let i = F[n], e = i + c; i < e; i++) {
            const q = i * 9, e1x = T[q + 3], e1y = T[q + 4], e1z = T[q + 5], e2x = T[q + 6], e2y = T[q + 7], e2z = T[q + 8];
            const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
            if (det > -1e-10 && det < 1e-10) continue;
            const inv = 1 / det, sx = ox - T[q], sy = oy - T[q + 1], sz = oz - T[q + 2], u = (sx * px + sy * py + sz * pz) * inv; if (u < 0 || u > 1) continue;
            const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) continue;
            const t = (e2x * qx + e2y * qy + e2z * qz) * inv; if (t > 1e-4 && t < best) { if (any) return true; best = t; bi = i; }
          }
        } else { const ax = X[n], neg = ax === 0 ? dx < 0 : ax === 1 ? dy < 0 : dz < 0; if (neg) { st[sp++] = n + 1; n = R[n]; } else { st[sp++] = R[n]; n = n + 1; } continue; }
      }
      if (sp === 0) break; n = st[--sp];
    }
    if (any) return false; hit.t = best; hit.i = bi; return bi >= 0;
  };
  return { hit, closest: (...a) => run(...a, false), blocked: (...a) => run(...a, true) };
}

// R2 low-discrepancy set, cosine weighted. Same set for every vertex, so any
// remaining error is smooth instead of grainy.
const dirs = (n, sx, sy) => { const o = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const u = (sx + i * 0.7548776662) % 1, v = (sy + i * 0.569840291) % 1, r = Math.sqrt(u), p = 2 * PI * v; o[i * 3] = r * Math.cos(p); o[i * 3 + 1] = r * Math.sin(p); o[i * 3 + 2] = Math.sqrt(1 - u); } return o; };

export function baker(scene) {
  const { bvh, lights, env, spp, sun, ao } = scene, tr = tracer(bvh), { TN, TA } = bvh, { hit } = tr;
  const D1 = dirs(spp, 0.5, 0.5), D2 = dirs(spp, 0.17, 0.83), D3 = dirs(spp, 0.71, 0.29);
  const fr = new Float64Array(9), acc = new Float64Array(6), e6 = new Float64Array(6), d3 = new Float64Array(3);
  const frame = (nx, ny, nz) => {
    let tx, ty, tz; if (Math.abs(ny) < 0.95) { tx = nz; ty = 0; tz = -nx; } else { tx = 0; ty = -nz; tz = ny; }
    const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
    fr[0] = tx; fr[1] = ty; fr[2] = tz; fr[3] = ny * tz - nz * ty; fr[4] = nz * tx - nx * tz; fr[5] = nx * ty - ny * tx; fr[6] = nx; fr[7] = ny; fr[8] = nz;
  };
  const dir = (D, i) => { const a = D[i * 3], b = D[i * 3 + 1], c = D[i * 3 + 2]; d3[0] = a * fr[0] + b * fr[3] + c * fr[6]; d3[1] = a * fr[1] + b * fr[4] + c * fr[7]; d3[2] = a * fr[2] + b * fr[5] + c * fr[8]; };
  const sky = (x, y, z, w, wr, wg, wb, out) => {
    const t = y * 0.5 + 0.5, f = Math.max(0, z * 0.86 + y * 0.35), f2 = f * f;
    for (let s = 0; s < 2; s++) { const e = s ? env.off : env.on, k = s * 3; for (let c = 0; c < 3; c++) out[k + c] += w * (c === 0 ? wr : c === 1 ? wg : wb) * (e.bot[c] + (e.top[c] - e.bot[c]) * t + e.front[c] * f2); }
  };
  // light arriving straight from lamps; one = pick a single sample per lamp
  const direct = (x, y, z, nx, ny, nz, wr, wg, wb, one, out) => {
    for (let l = 0; l < lights.length; l++) {
      const L = lights[l], S = L.pts, m = L.n, a = one < 0 ? 0 : (one * 7 + l * 3) % m, b = one < 0 ? m : a + 1, ww = L.area / (PI * (b - a));
      for (let i = a; i < b; i++) {
        const q = i * 6, dx = S[q] - x, dy = S[q + 1] - y, dz = S[q + 2] - z, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2), cs = (dx * nx + dy * ny + dz * nz) / d; if (cs <= 0) continue;
        const cl = L.omni ? 1 : -(dx * S[q + 3] + dy * S[q + 4] + dz * S[q + 5]) / d; if (cl <= 0) continue;
        const w = (ww * cs * cl) / Math.max(d2, 0.02); if (w * L.max < 2e-4) continue;
        if (tr.blocked(x, y, z, dx / d, dy / d, dz / d, d - 0.03)) continue;
        out[0] += w * wr * L.on[0]; out[1] += w * wg * L.on[1]; out[2] += w * wb * L.on[2]; out[3] += w * wr * L.off[0]; out[4] += w * wg * L.off[1]; out[5] += w * wb * L.off[2];
      }
    }
    if (sun) {
      const m = sun.pts.length / 3, a = one < 0 ? 0 : one % m, b = one < 0 ? m : a + 1;
      for (let i = a; i < b; i++) {
        const dx = sun.pts[i * 3], dy = sun.pts[i * 3 + 1], dz = sun.pts[i * 3 + 2], cs = dx * nx + dy * ny + dz * nz; if (cs <= 0 || tr.blocked(x, y, z, dx, dy, dz, 1e3)) continue;
        const w = cs / (b - a); out[0] += w * wr * sun.on[0]; out[1] += w * wg * sun.on[1]; out[2] += w * wb * sun.on[2]; out[3] += w * wr * sun.off[0]; out[4] += w * wg * sun.off[1]; out[5] += w * wb * sun.off[2];
      }
    }
  };
  // returns light leaving a white surface at the vertex: [on rgb, off rgb]
  return (px, py, pz, nx, ny, nz) => {
    const E = 3e-3, ox = px + nx * E, oy = py + ny * E, oz = pz + nz * E;
    if (ao) { frame(nx, ny, nz); let s = 0; for (let i = 0; i < spp; i++) { dir(D1, i); if (!tr.closest(ox, oy, oz, d3[0], d3[1], d3[2], ao)) s++; else s += 0.55 * (hit.t / ao); } acc[0] = s / spp; return acc; }
    acc.fill(0); direct(ox, oy, oz, nx, ny, nz, 1, 1, 1, -1, acc); e6.fill(0);
    for (let i = 0; i < spp; i++) {
      frame(nx, ny, nz); dir(D1, i); let dx = d3[0], dy = d3[1], dz = d3[2], x = ox, y = oy, z = oz, wr = 1, wg = 1, wb = 1;
      for (let b = 0; b < 3; b++) {
        if (!tr.closest(x, y, z, dx, dy, dz, 1e3)) { sky(dx, dy, dz, 1, wr, wg, wb, e6); break; }
        const h = hit.i * 3, t = hit.t; let hx = TN[h], hy = TN[h + 1], hz = TN[h + 2]; if (hx * dx + hy * dy + hz * dz > 0) { hx = -hx; hy = -hy; hz = -hz; }
        wr *= TA[h]; wg *= TA[h + 1]; wb *= TA[h + 2]; x += dx * t + hx * E; y += dy * t + hy * E; z += dz * t + hz * E;
        direct(x, y, z, hx, hy, hz, wr, wg, wb, i + b, e6); if (b === 2) break;
        frame(hx, hy, hz); dir(b ? D3 : D2, i); dx = d3[0]; dy = d3[1]; dz = d3[2];
      }
    }
    for (let c = 0; c < 6; c++) acc[c] += e6[c] / spp;
    return acc;
  };
}
