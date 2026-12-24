// Where the camera, the roll and the colour are for any point s of the walk (3.5 = halfway from chapter 3 to 4).
import { L, W } from './map.js';
import { clamp, mix } from './math.js';
export const FOV = 0.42;
// v = { span: world height in view, sx, sy: lens shift, pitch, yaw, x: aim }
export function camera(s, v) {
  const z = -(s * L + (v.z ?? 9.4)), d = v.span / 2 / Math.tan(FOV / 2), p = v.pitch ?? 0.74, y = v.yaw ?? 0, at = [v.x ?? 0, v.y ?? 0.6, z];
  return { at, eye: [at[0] + Math.sin(y) * Math.cos(p) * d, at[1] + Math.sin(p) * d, at[2] + Math.cos(y) * Math.cos(p) * d], fov: FOV, sx: v.sx ?? 0, sy: v.sy ?? 0 };
}
// how much paper is still rolled up, and where the roll touches the table. open: 0..1, the opening shot
export const roll = (s, n, open = 1) => { const z = -(s * L + L + 5.4), end = -(n * L) + 2.5, zz = Math.max(z, end), left = clamp((zz + n * L) / (n * L)); return { z: open < 1 ? mix(1.2, zz, open) : zz, r: 0.3 + 0.55 * Math.sqrt(left) }; };
// the near side folds flat, and sooner between two chapters, so nothing stands in front of the walkers
export const world = (s, n, walked, open = 1) => ({ roll: [roll(s, n, open).z, 0.7, 5.6, Math.max(walked + 3.4, -(s * L) + 0.6 - 6.5 * Math.sin((s - Math.floor(s)) * Math.PI))], front: open < 1 ? mix(2, -(s * L + L - 0.6), clamp(open * 1.25 - 0.25)) : -(s * L + L - 0.6), walked, ink: [0.13, 0.17, 0.29] });
export { W, L };
