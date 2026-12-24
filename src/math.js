// 3x4 affine matrices stored as rows: [m00,m01,m02,tx, m10,m11,m12,ty, m20,m21,m22,tz]
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => mix(b, a, Math.exp(-k * dt));
export const TAU = Math.PI * 2;
export const backOut = (t) => { const c = 1.70158, u = clamp(t) - 1; return 1 + (c + 1) * u * u * u + c * u * u; };
export const bounceOut = (t) => { t = clamp(t); const n = 7.5625, d = 2.75; return t < 1 / d ? n * t * t : t < 2 / d ? n * (t -= 1.5 / d) * t + 0.75 : t < 2.5 / d ? n * (t -= 2.25 / d) * t + 0.9375 : n * (t -= 2.625 / d) * t + 0.984375; };

// translate * rotateY * rotateX * rotateZ * scale (same order as the build tools)
export function trs(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz);
  return [(c * e + d * b * f) * sx, (d * b * e - c * f) * sy, a * d * sz, x, a * f * sx, a * e * sy, -b * sz, y, (c * b * f - d * e) * sx, (d * f + c * b * e) * sy, a * c * sz, z];
}
export function mul(a, b) {
  const o = new Array(12);
  for (let r = 0; r < 12; r += 4) { const x = a[r], y = a[r + 1], z = a[r + 2]; for (let c = 0; c < 4; c++) o[r + c] = x * b[c] + y * b[4 + c] + z * b[8 + c] + (c === 3 ? a[r + 3] : 0); }
  return o;
}
export const apply = (m, x, y, z) => [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]];
// unit rod (0..1 on y, radius 1) stretched from a to b
export function rod(a, b, r) {
  const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], l = Math.hypot(x, y, z) || 1e-6, ux = x / l, uy = y / l, uz = z / l;
  let px, py, pz; if (Math.abs(uy) < 0.99) { px = uz; py = 0; pz = -ux; } else { px = 1; py = 0; pz = 0; }
  const d = px * ux + py * uy + pz * uz; px -= d * ux; py -= d * uy; pz -= d * uz; const q = Math.hypot(px, py, pz); px /= q; py /= q; pz /= q;
  const cx = py * uz - pz * uy, cy = pz * ux - px * uz, cz = px * uy - py * ux;
  return [px * r, x, cx * r, a[0], py * r, y, cy * r, a[1], pz * r, z, cz * r, a[2]];
}
// column-major view-projection with a lens shift, so the tower can sit off-centre without skewing
export function viewProj(eye, at, fov, aspect, sx, sy, near = 1, far = 160) {
  let zx = eye[0] - at[0], zy = eye[1] - at[1], zz = eye[2] - at[2]; let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
  let xx = zz, xz = -zx; l = Math.hypot(xx, xz); xx /= l; xz /= l; const yx = zy * xz, yy = zz * xx - zx * xz, yz = -zy * xx;
  const f = 1 / Math.tan(fov / 2), a = f / aspect, c = (far + near) / (near - far), d = (2 * far * near) / (near - far);
  const tx = -(xx * eye[0] + xz * eye[2]), ty = -(yx * eye[0] + yy * eye[1] + yz * eye[2]), tz = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
  const o = new Float32Array(16), V = [[xx, 0, xz, tx], [yx, yy, yz, ty], [zx, zy, zz, tz]];
  for (let i = 0; i < 4; i++) { o[i * 4] = a * V[0][i] - sx * V[2][i]; o[i * 4 + 1] = f * V[1][i] - sy * V[2][i]; o[i * 4 + 2] = c * V[2][i] + (i === 3 ? d : 0); o[i * 4 + 3] = -V[2][i]; }
  return o;
}
export function project(vp, x, y, z, w, h) {
  const q = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
  return [((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / q * 0.5 + 0.5) * w, (0.5 - (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / q * 0.5) * h, q];
}
export const hexLin = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); };
export const hexRgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
// where the line of sight through a point of the picture meets the height h: [x, z]
export function ground(cam, px, py, w, h, y = 0) {
  let zx = cam.eye[0] - cam.at[0], zy = cam.eye[1] - cam.at[1], zz = cam.eye[2] - cam.at[2]; let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l; let xx = zz, xz = -zx; l = Math.hypot(xx, xz); xx /= l; xz /= l; const yx = zy * xz, yy = zz * xx - zx * xz, yz = -zy * xx;
  const f = 1 / Math.tan(cam.fov / 2), u = ((px / w) * 2 - 1 - cam.sx) / (f / (w / h)), v = (1 - (py / h) * 2 - cam.sy) / f, dx = xx * u + yx * v - zx, dy = yy * v - zy, dz = xz * u + yz * v - zz; if (dy > -1e-4) return null; const t = (y - cam.eye[1]) / dy; return [cam.eye[0] + dx * t, cam.eye[2] + dz * t];
}
