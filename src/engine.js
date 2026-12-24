// A small WebGL2 renderer. Light is baked: the paper reads it from a picture taken
// from above, upright models carry it per vertex, and moving parts are instanced
// batches lit by probes from the same bake.
import { viewProj } from './math.js';

// Everything stands up only near the walker: flat ink on blank paper just behind the
// roll, white relief next, full colour once he gets there.
//   R = [roll line z, gap before anything rises, rise length, z where the near side folds flat again], F = colour front z
const RISE = `float rise(float z){ float d = clamp((z - R.x - R.y)/R.z, 0., 1.), u = d - 1., e = clamp((R.w - z)/2., 0., 1.); return (1. + 2.4*u*u*u + 1.4*u*u)*e; } // the near side is a straight crease, so the layers never cross while it folds
float front(vec3 P){ return P.z - F + (sin(P.x*1.3 + P.z*.7)*.5 + sin(P.x*2.9 - P.z*2.1)*.26 + sin(P.x*.55)*.6)*.8; }`;
const VS_LAND = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec4 n; layout(location=2) in vec4 a; layout(location=3) in vec3 b;
uniform mat4 VP; uniform vec3 C, S; uniform float Z, F; uniform vec4 R; uniform vec2 D;
out vec3 A, B, P; out vec2 U; out float r; flat out float M;
${RISE}
void main(){ vec3 q = p*S + C; P = vec3(q.x, q.y, q.z + Z); r = rise(P.z + (a.w*255. - 128.)/16.); U = vec2(q.x/D.x + .5, -q.z/D.y); M = floor(n.w*127. + .5); A = a.rgb; B = b; P.y *= r; if (M > 3.5) P.y += q.y*.035*(1. - clamp(r, 0., 1.)); gl_Position = VP*vec4(P, 1.); }`;
const TONE = `
vec3 tone(vec3 x){ x = max(x, 0.); vec3 y = clamp((x*(2.51*x + .03))/(x*(2.43*x + .59) + .14), 0., 1.); return mix(y*12.92, 1.055*pow(y, vec3(1./2.4)) - .055, step(.0031308, y)); }`;
const FS_LAND = `#version 300 es
precision highp float; in vec3 A, B, P; in vec2 U; in float r; flat in float M; out vec4 o;
uniform sampler2D LM, LN; uniform float F, K; uniform vec4 R; uniform vec3 INK;
${RISE}
${TONE}
void main(){
  if (P.z < R.x) discard;
  float s = clamp(r, 0., 1.), e = front(P), f = smoothstep(0., .3, e); vec3 c, w = tone(vec3(.94, .955, .98)*1.62);
  if (M > 5.5) { if (P.z < K) discard; c = A; }
  else if (M > 4.5) c = mix(INK, A, P.y > .02 ? f : 1.);
  else if (M > 3.5) { vec3 l = texture(LM, U).rgb; l *= l*2.5; float d = texture(LN, U).r; d *= d*2.5; c = mix(tone(vec3(.94, .955, .98)*mix(1.62, d, s)), tone(pow(A, vec3(2.2))*mix(vec3(1.35), l, s)), f); }
  else { if (r < .07) discard; c = mix(mix(w, B, s), A, f); }
  c *= 1. - .2*smoothstep(0., .12, e)*(1. - smoothstep(.12, .8, e)); // the wet edge of the colour
  o = vec4(c, 1.);
}`;
const VS_DYN = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec4 n; layout(location=2) in vec4 c;
layout(location=4) in vec4 r0; layout(location=5) in vec4 r1; layout(location=6) in vec4 r2; layout(location=7) in vec4 q;
uniform mat4 VP; uniform vec3 C, S; uniform vec3 PA[18];
out vec3 A, N, W, D; flat out vec2 M;
vec3 cube(int i, vec3 n, vec3 w){ return (n.x>0. ? PA[i] : PA[i+1])*w.x + (n.y>0. ? PA[i+2] : PA[i+3])*w.y + (n.z>0. ? PA[i+4] : PA[i+5])*w.z; }
void main(){
  vec4 l = vec4(p*S + C, 1.); W = vec3(dot(r0,l), dot(r1,l), dot(r2,l));
  vec3 s = vec3(dot(vec3(r0.x,r1.x,r2.x), vec3(r0.x,r1.x,r2.x)), dot(vec3(r0.y,r1.y,r2.y), vec3(r0.y,r1.y,r2.y)), dot(vec3(r0.z,r1.z,r2.z), vec3(r0.z,r1.z,r2.z)));
  vec3 e = n.xyz/max(s, vec3(1e-8)); N = normalize(vec3(dot(r0.xyz,e), dot(r1.xyz,e), dot(r2.xyz,e)));
  vec3 w = N*N; float x = clamp(W.x/3.2, -1., 1.); int j = x < 0. ? 0 : 6; float f = x < 0. ? x + 1. : x;
  A = mix(cube(j, N, w), cube(j+6, N, w), f)*c.a*c.a; D = pow(c.rgb, vec3(2.2))*q.rgb; M = vec2(n.w*127., q.a); gl_Position = VP*vec4(W,1.);
}`;
const FS_DYN = `#version 300 es
precision highp float; in vec3 A, N, W, D; flat in vec2 M; out vec4 o; uniform vec3 E;
${TONE}
void main(){
  vec3 L = A, n = normalize(N), v = normalize(E - W), c = D*L, h = normalize(v + normalize(vec3(-.6,.8,.1))); float g = pow(1. - max(dot(n, v), 0.), 3.);
  c += (pow(max(dot(n, h), 0.), 50.)*(M.x > .5 && M.x < 1.5 ? .5 : .1) + g*.14)*L;
  if (M.x > 1.5) c = D*1.3; c += D*M.y; o = vec4(tone(c), 1.);
}`;
const VS_FX = `#version 300 es
layout(location=0) in vec2 p; layout(location=4) in vec4 r0; layout(location=5) in vec4 r1; layout(location=6) in vec4 r2; layout(location=7) in vec4 q; layout(location=8) in vec4 k;
uniform mat4 VP; out vec2 u; flat out vec4 c, z; void main(){ u = p; c = q; z = k; vec4 l = vec4(p, 0., 1.); gl_Position = VP*vec4(dot(r0,l), dot(r1,l), dot(r2,l), 1.); }`;
const FS_FX = `#version 300 es
precision highp float; in vec2 u; flat in vec4 c, z; out vec4 o;
void main(){ float a; float r = length(u);
  if (z.x < .5) { a = 1. - smoothstep(z.y, 1., r); a *= a; }
  else if (z.x < 1.5) { float v = u.y*.5 + .5, w = mix(1., z.y, v); a = (1. - smoothstep(.35, 1., abs(u.x)/w))*pow(v, z.z); }
  else if (z.x < 2.5) { a = smoothstep(z.y - z.z, z.y, r)*(1. - smoothstep(z.y, z.y + z.z, r)); }
  else { vec2 q = smoothstep(vec2(1.), vec2(1.) - z.yz, abs(u)); a = q.x*q.y; }
  a *= z.w; o = vec4(c.rgb*a, c.a*a); }`;

async function unpack(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  const b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const u = new Uint8Array(b), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + n))); let at = 4 + n;
  const take = (k) => u.subarray(at, (at += k));
  const p16 = (k, out, off, st) => { const lo = take(k), hi = take(k); let p = 0; for (let i = 0; i < k; i++) { const z = lo[i] | (hi[i] << 8); p += z & 1 ? -((z + 1) >> 1) : z >> 1; out[off + i * st] = p; } };
  const p8 = (k, out, off, st, add) => { const s = take(k); let p = 0; for (let i = 0; i < k; i++) { p = (p + s[i]) & 255; out[off + i * st] = add === undefined ? p : p + out[add + i * st]; } };
  const v = h.v, buf = new ArrayBuffer(v * 20), s16 = new Int16Array(buf), b8 = new Uint8Array(buf);
  for (let a = 0; a < 3; a++) p16(v, s16, a, 10);
  for (let a = 0; a < 4; a++) p8(v, b8, 8 + a, 20);
  for (const o of h.table ? [12] : [12, 16]) { p8(v, b8, o + 1, 20); p8(v, b8, o, 20, o + 1); p8(v, b8, o + 2, 20, o + 1); }
  p8(v, b8, 15, 20);
  const I = new Uint16Array(h.i + h.g); p16(h.i + h.g, I, 0, 1);
  return { h, buf, I };
}


export function createEngine(canvas, force) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, stencil: false, powerPreference: 'default', failIfMajorPerformanceCaveat: !force });
  if (!gl) return null; gl.clearColor(0, 0, 0, 0);
  const prog = (vs, fs) => {
    const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, k); } return { p, u };
  };
  const PS = prog(VS_LAND, FS_LAND), PD = prog(VS_DYN, FS_DYN), PX = prog(VS_FX, FS_FX), aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const mesh = ({ h, buf, I }) => {
    const vao = gl.createVertexArray(), bufs = [gl.createBuffer(), gl.createBuffer()]; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, bufs[0]); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, true, 20, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 20, 8);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 20, 12);
    if (!h.table) { gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 3, gl.UNSIGNED_BYTE, true, 20, 16); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bufs[1]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao, h, bufs };
  };
  const picture = async (url) => {
    const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); const b = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, b); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); b.close(); return t;
  };
  const rooms = {}; let parts = null; const inst = gl.createBuffer(), quadVao = gl.createVertexArray();
  gl.bindVertexArray(quadVao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); for (let i = 4; i < 9; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);
  let VP = new Float32Array(16), eye = [0, 0, 1]; const batch = new Map(), fx = { d: new Float32Array(20 * 256), n: 0 };
  const bucket = (k) => { let b = batch.get(k); if (!b) batch.set(k, (b = { d: new Float32Array(16 * 32), n: 0 })); return b; };
  const E = {
    gl, rooms, get vp() { return VP; }, quality: 1, stats: { draws: 0, tris: 0 },
    async room(id, base, v = '') { const [d, lm, ln] = await Promise.all([unpack(`${base}${id}.bin${v}`), picture(`${base}${id}.webp${v}`), picture(`${base}${id}-day.webp${v}`)]), m = mesh(d), p = d.h.probes, on = [], off = []; for (let i = 0; i < p.length; i += 6) { on.push(p[i], p[i + 1], p[i + 2]); off.push(p[i + 3], p[i + 4], p[i + 5]); } rooms[id] = { ...m, lm, ln, drop() { for (const b of m.bufs) gl.deleteBuffer(b); gl.deleteVertexArray(m.vao); gl.deleteTexture(lm); gl.deleteTexture(ln); delete rooms[id]; }, on: new Float32Array(on), off: new Float32Array(off) }; },
    async parts(url) { parts = mesh(await unpack(url)); gl.bindVertexArray(parts.vao); gl.bindBuffer(gl.ARRAY_BUFFER, inst); for (let i = 4; i < 8; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null); },
    get ready() { return !!parts; },
    size(w, h) { if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } },
    // the camera first, so callers can project with E.vp before anything is drawn
    aim(cam) { eye = cam.eye; VP = viewProj(cam.eye, cam.at, cam.fov, canvas.width / canvas.height, cam.sx, cam.sy); },
    begin() { E.stats.draws = E.stats.tris = 0; gl.viewport(0, 0, Math.round(canvas.width * E.quality), Math.round(canvas.height * E.quality)); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); },
    // w = { roll: [4], front, walked, ink }
    land(id, z, w, size) {
      const r = rooms[id]; if (!r) return; const { u, p } = PS, h = r.h; gl.useProgram(p); gl.uniformMatrix4fv(u.VP, false, VP); gl.uniform3fv(u.C, h.c); gl.uniform3fv(u.S, h.s); gl.uniform1f(u.Z, z); gl.uniform4fv(u.R, w.roll); gl.uniform1f(u.F, w.front); gl.uniform1f(u.K, w.walked); gl.uniform2fv(u.D, size); gl.uniform3fv(u.INK, w.ink);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, r.lm); gl.uniform1i(u.LM, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, r.ln); gl.uniform1i(u.LN, 1);
      gl.bindVertexArray(r.vao); gl.drawElements(gl.TRIANGLES, h.i, gl.UNSIGNED_SHORT, 0); E.stats.draws++; E.stats.tris += h.i / 3;
    },
    put(part, m, c = [1, 1, 1], glow = 0) { const b = bucket(part); if (b.n * 16 === b.d.length) { const d = new Float32Array(b.d.length * 2); d.set(b.d); b.d = d; } const o = b.n++ * 16, d = b.d; for (let i = 0; i < 12; i++) d[o + i] = m[i]; d[o + 12] = c[0]; d[o + 13] = c[1]; d[o + 14] = c[2]; d[o + 15] = glow; },
    // draw everything put() since the last flush, lit by the probes of one panel (day = plain daylight)
    flush(id, day) {
      const r = rooms[id] ?? Object.values(rooms)[0]; if (!parts || !r) { for (const b of batch.values()) b.n = 0; return; } const { u } = PD, h = parts.h;
      gl.useProgram(PD.p); gl.uniformMatrix4fv(u.VP, false, VP); gl.uniform3fv(u.C, h.c); gl.uniform3fv(u.S, h.s); gl.uniform3fv(u.PA, day ? r.off : r.on); gl.uniform3fv(u.E, eye); gl.bindVertexArray(parts.vao); gl.bindBuffer(gl.ARRAY_BUFFER, inst);
      for (const [name, b] of batch) {
        if (!b.n) continue; const t = h.table[name]; if (!t) { console.warn('no part', name); b.n = 0; continue; }
        gl.bufferData(gl.ARRAY_BUFFER, b.d.subarray(0, b.n * 16), gl.STREAM_DRAW); for (let i = 0; i < 4; i++) gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, 64, i * 16);
        gl.drawElementsInstanced(gl.TRIANGLES, t[1], gl.UNSIGNED_SHORT, t[0] * 2, b.n); E.stats.draws++; E.stats.tris += (t[1] / 3) * b.n; b.n = 0;
      }
    },
    // soft shadows (kind 0), light cones (1), rings (2), soft boxes (3). a = 1 covers, a = 0 adds light
    glow(m, rgb, a, kind, p1, p2, strength) { if (fx.n === 256) return; const o = fx.n++ * 20, d = fx.d; for (let i = 0; i < 12; i++) d[o + i] = m[i]; d[o + 12] = rgb[0]; d[o + 13] = rgb[1]; d[o + 14] = rgb[2]; d[o + 15] = a; d[o + 16] = kind; d[o + 17] = p1; d[o + 18] = p2; d[o + 19] = strength; },
    flushFx() {
      if (!fx.n) return; gl.useProgram(PX.p); gl.uniformMatrix4fv(PX.u.VP, false, VP); gl.bindVertexArray(quadVao); gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferData(gl.ARRAY_BUFFER, fx.d.subarray(0, fx.n * 20), gl.STREAM_DRAW); for (let i = 0; i < 5; i++) gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, 80, i * 16);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, fx.n); gl.enable(gl.CULL_FACE); gl.depthMask(true); gl.disable(gl.BLEND); E.stats.draws++; fx.n = 0;
    },
  };
  return E;
}
// the same curve on the CPU, for things that stand on the paper
export const riseAt = (R, z) => { const d = Math.min(1, Math.max(0, (z - R[0] - R[1]) / R[2])), u = d - 1, e = Math.min(1, Math.max(0, (R[3] - z) / 2)); return (1 + 2.4 * u * u * u + 1.4 * u * u) * e; };
