// Where the camera, the roll and the colour are for any point s of the walk (3.5 = halfway from chapter 3 to 4).
import { L, W } from './map.js';
export const FOV = 0.42;
// v = { span: world height in view, sx, sy: lens shift, pitch, yaw, x: aim }
export function camera(s, v) {
  const z = -(s * L + (v.z ?? 9.4)), d = v.span / 2 / Math.tan(FOV / 2), p = v.pitch ?? 0.74, y = v.yaw ?? 0, at = [v.x ?? 0, v.y ?? 0.6, z];
  return { at, eye: [at[0] + Math.sin(y) * Math.cos(p) * d, at[1] + Math.sin(p) * d, at[2] + Math.cos(y) * Math.cos(p) * d], fov: FOV, sx: v.sx ?? 0, sy: v.sy ?? 0 };
}
export const roll = (s, n) => { const z = -(s * L + L + 6.6), end = -(n * L), left = Math.max(0, z - end); return { z: Math.max(z, end - 3), r: 0.34 + 0.5 * Math.sqrt(left / (n * L)) }; };
export const world = (s, n, walked, ink = [0.13, 0.17, 0.29]) => ({ roll: [roll(s, n).z, 0.7, 5.6, -(s * L) + 7.5], front: -(s * L + L - 0.6), walked, ink });
export { W, L };
