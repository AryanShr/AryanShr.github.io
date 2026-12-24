// The burglar (you). Bean body, noodle limbs, posed every frame from a few numbers.
import { trs, mul, apply, rod, mix, clamp } from './math.js';
const INK = [0.012, 0.01, 0.009], RED = [0.76, 0.06, 0.04];

// Named poses: hands and feet in body space, tilt = how far he lies on his side
const P = {
  hang: { t: 1.12, h: [[-0.98, 0.36, 0.2], [0.92, 0.5, 0.25]], f: [[-0.42, -1.12, 0.1], [0.34, -1.2, 0.05]] },
  up: { t: 0.05, h: [[-0.62, 1.12, 0.2], [0.62, 1.12, 0.2]], f: [[-0.24, -1.08, 0.08], [0.26, -1.02, 0.05]] },
  sneak: { t: 0.18, h: [[-0.5, 0.2, 0.62], [0.52, 0.28, 0.66]], f: [[-0.34, -1.0, 0.12], [0.42, -0.86, 0.1]] },
  reach: { t: 0.55, h: [[-0.8, -0.1, 0.2], [1.02, 0.42, 0.3]], f: [[-0.5, -1.02, 0.02], [0.02, -1.16, 0.1]] },
  shrug: { t: 0.02, h: [[-0.86, 0.12, 0.32], [0.86, 0.12, 0.32]], f: [[-0.22, -1.1, 0.06], [0.22, -1.1, 0.06]] },
  phone: { t: 0.12, h: [[-0.6, -0.25, 0.3], [0.5, 0.5, 0.66]], f: [[-0.24, -1.08, 0.05], [0.26, -1.02, 0.08]] },
  press: { t: 0.1, h: [[-0.55, -0.1, 0.3], [1.0, 0.3, -0.1]], f: [[-0.21, -0.98, 0.04], [0.21, -0.98, 0.04]] },
  take: { t: 0.08, h: [[-0.9, 0.66, 0.05], [0.55, -0.1, 0.3]], f: [[-0.21, -0.98, 0.04], [0.21, -0.98, 0.04]] },
  caught: { t: 0.02, h: [[-0.68, 0.72, 0.16], [0.68, 0.72, 0.16]], f: [[-0.24, -0.98, 0.04], [0.24, -0.98, 0.04]] },
  steer: { t: 0.04, h: [[0.62, 0.42, 0.34], [0.98, 0.62, -0.02]], f: [[-0.21, -0.98, 0.04], [0.21, -0.98, 0.04]] },
  hold: { t: 0, h: [[-0.42, 1.12, 0.24], [0.42, 1.12, 0.24]], f: [[-0.21, -0.98, 0.04], [0.21, -0.98, 0.04]] },
  cheer: { t: 0, h: [[-0.62, 0.95, 0.2], [0.62, 0.95, 0.2]], f: [[-0.21, -0.98, 0.04], [0.21, -0.98, 0.04]] },
  stand: { t: 0, h: [[-0.6, -0.3, 0.2], [0.6, -0.3, 0.2]], f: [[-0.21, -0.98, 0.04], [0.21, -0.98, 0.04]] },
};
const L3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
export const blend = (a, b, k) => { a = typeof a === 'string' ? P[a] : a; b = typeof b === 'string' ? P[b] : b; return { t: mix(a.t, b.t, k), h: [L3(a.h[0], b.h[0], k), L3(a.h[1], b.h[1], k)], f: [L3(a.f[0], b.f[0], k), L3(a.f[1], b.f[1], k)] }; };

// the same pose with both feet on the floor
export const ground = (p, k) => { p = typeof p === 'string' ? P[p] : p; return { t: mix(p.t, Math.min(p.t, 0.6) * 0.18, k), h: p.h, f: [L3(p.f[0], P.stand.f[0], k), L3(p.f[1], P.stand.f[1], k)] }; };
// one step of a trot: feet swing, hands swing against them
export const stride = (p, a, k) => { const s = Math.sin(a), c = Math.cos(a), up = (v) => Math.max(0, v) * 0.24 * k; return { t: p.t, h: [[p.h[0][0], p.h[0][1], p.h[0][2] - s * 0.3 * k], [p.h[1][0], p.h[1][1], p.h[1][2] + s * 0.3 * k]], f: [[p.f[0][0], p.f[0][1] + up(c), p.f[0][2] + s * 0.4 * k], [p.f[1][0], p.f[1][1] + up(-c), p.f[1][2] - s * 0.4 * k]] }; };

// two-bone limb through a soft elbow
function limb(E, M, a, b, len, bend, r, c, endPart, endRot) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], d = Math.hypot(dx, dy, dz) || 1e-5, q = Math.min(d, len * 0.999), k = q / d;
  const e = [a[0] + dx * k, a[1] + dy * k, a[2] + dz * k], s = Math.sqrt(Math.max(0, (len * len - q * q) / 4)) * 0.9;
  const m = [(a[0] + e[0]) / 2 + bend[0] * s, (a[1] + e[1]) / 2 + bend[1] * s, (a[2] + e[2]) / 2 + bend[2] * s];
  E.put('rod', mul(M, rod(a, m, r)), c); E.put('rod', mul(M, rod(m, e, r * 0.94)), c); E.put('ball', mul(M, trs(m[0], m[1], m[2], 0, 0, 0, r)), c);
  E.put(endPart, mul(M, trs(e[0], e[1], e[2], ...endRot)));
}

// o: { x,y,z, yaw, swing, pose, t, look:[x,y], fear 0..1, still, who }
export function person(E, o) {
  const who = o.who ?? 'bean', t = o.t, w = o.still ? 0 : 1, p = o.pose, wob = Math.sin(t * 2.1) * 0.06 * w * (0.4 + p.t);
  const M = mul(o.at ?? trs(o.x, o.y, o.z, 0, o.yaw ?? 0, (o.swing ?? 0)), trs(0, 0, 0, 0, 0, p.t + wob, o.s ?? 1));
  E.put(who, M);
  const kick = (i, a) => Math.sin(t * 3.1 + i * 2.2) * a * w * (0.25 + p.t * 0.75 + (o.fear ?? 0) * 1.6), c = o.sleeve ?? INK;
  for (const i of [0, 1]) {
    const s = i ? 1 : -1, h = p.h[i], f = p.f[i];
    limb(E, M, [0.37 * s, 0.06, 0.05], [h[0] + kick(i, 0.05), h[1] + kick(i + 3, 0.09), h[2]], 0.82, [0.35 * s, -0.8, -0.35], 0.085, c, o.hand ?? 'hand', [0, 0, i ? -0.5 : 0.5, s, 1, 1].slice(0, 3));
    limb(E, M, [0.2 * s, -0.5, 0.02], [f[0] + kick(i + 1, 0.07), f[1] + kick(i + 5, 0.05), f[2]], 0.72, [0.25 * s, 0.1, 0.9], 0.1, o.legs ?? INK, o.foot ?? 'foot', [p.t > 0.4 ? 0.5 : 0, 0.18 * s, 0]);
  }
  const L = o.look ?? [0, 0], blink = !o.still && (t * 0.31) % 1 > 0.975 ? 0.12 : 1, big = 1 + (o.fear ?? 0) * 0.35;
  if (!o.noEyes) for (const s of [-1, 1]) {
    E.put('eye', mul(M, trs(0.15 * s, o.eyeY ?? 0.515, 0.37, 0, 0.32 * s, 0, 0.098 * big, 0.098 * big * blink, 0.098)));
    E.put('pupil', mul(M, trs(0.15 * s + clamp(L[0], -1, 1) * 0.04 + 0.012 * s, (o.eyeY ?? 0.515) + clamp(L[1], -1, 1) * 0.045, 0.425, 0, 0.32 * s, 0, 0.045, 0.045 * blink, 0.05)));
  }
  return M;
}
export function burglar(E, o) {
  const M = person(E, { ...o, pose: o.pose });
  E.put('sack', mul(M, trs(-0.44, -0.5, -0.24, 0.1, 0.5, -0.35 - o.pose.t * 0.5 + Math.sin(o.t * 1.7) * 0.05, 0.72)));
  return { M, ring: apply(M, mix(0, -0.42, clamp(o.pose.t)), mix(1.02, -0.12, clamp(o.pose.t * 1.4)), mix(0, 0.02, o.pose.t)) };
}
export { P as POSES, RED };
