// A small WebGL2 renderer. Light is baked, so a floor is one draw call and the
// moving parts are instanced batches lit by probes taken from the same bake.
import { viewProj } from './math.js';

const VS_STATIC = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec4 n; layout(location=2) in vec3 a; layout(location=3) in vec3 b;
uniform mat4 VP; uniform vec3 C, S; uniform float Y;
out vec3 A, B, N, W; flat out float M;
void main(){ W = p*S + C; W.y += Y; N = n.xyz; M = n.w*127.; A = a; B = b; gl_Position = VP*vec4(W,1.); }`;
const FS_STATIC = `#version 300 es
precision highp float;
in vec3 A, B, N, W; flat in float M; out vec4 o;
uniform float K, G, F; uniform vec4 T; uniform vec3 E, Q, H;
void main(){
  float t = smoothstep(T.z, T.z*.25, distance(gl_FragCoord.xy, T.xy))*T.w;
  float k = max(K, t); vec3 c = mix(B, A, min(k, 1.35));
  if (M > .5) {
    vec3 n = normalize(N), v = normalize(E - W), r = reflect(-v, n);
    if (M < 1.5) { float s = pow(max(dot(r, normalize(vec3(-.35,.75,.55))), 0.), 18.); c = c*(.7 + .7*smoothstep(-.3, .9, r.y)) + s*vec3(1.,.9,.68)*(.18 + .72*min(k,1.)); }
    if (G > .5) { float f = pow(1. - abs(dot(n, v)), 2.); float a = .1 + .62*f; o = vec4((c*1.1 + vec3(.25)*f)*a, a*.8); return; }
  }
  o = vec4(mix(c*Q, H, F), 1.);
}`;
const TONE = `
vec3 tone(vec3 x){ x = max(x, 0.); vec3 y = clamp((x*(2.51*x + .03))/(x*(2.43*x + .59) + .14), 0., 1.); return mix(y*12.92, 1.055*pow(y, vec3(1./2.4)) - .055, step(.0031308, y)); }`;
const VS_DYN = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec4 n; layout(location=2) in vec4 c;
layout(location=4) in vec4 r0; layout(location=5) in vec4 r1; layout(location=6) in vec4 r2; layout(location=7) in vec4 q;
uniform mat4 VP; uniform vec3 C, S; uniform vec3 PA[18], PB[18];
out vec3 A, B, N, W, D; flat out vec2 M;
vec3 cube(vec3 P[18], int i, vec3 n, vec3 w){ return (n.x>0. ? P[i] : P[i+1])*w.x + (n.y>0. ? P[i+2] : P[i+3])*w.y + (n.z>0. ? P[i+4] : P[i+5])*w.z; }
void main(){
  vec4 l = vec4(p*S + C, 1.); W = vec3(dot(r0,l), dot(r1,l), dot(r2,l));
  vec3 s = vec3(dot(vec3(r0.x,r1.x,r2.x), vec3(r0.x,r1.x,r2.x)), dot(vec3(r0.y,r1.y,r2.y), vec3(r0.y,r1.y,r2.y)), dot(vec3(r0.z,r1.z,r2.z), vec3(r0.z,r1.z,r2.z)));
  vec3 e = n.xyz/max(s, 1e-8); N = normalize(vec3(dot(r0.xyz,e), dot(r1.xyz,e), dot(r2.xyz,e)));
  vec3 w = N*N; float x = clamp(W.x/3.2, -1., 1.); int j = x < 0. ? 0 : 6; float f = x < 0. ? x + 1. : x;
  float ao = c.a*c.a; A = mix(cube(PA, j, N, w), cube(PA, j+6, N, w), f)*ao; B = mix(cube(PB, j, N, w), cube(PB, j+6, N, w), f)*ao;
  D = pow(c.rgb, vec3(2.2))*q.rgb; M = vec2(n.w*127., q.a); gl_Position = VP*vec4(W,1.);
}`;
const FS_DYN = `#version 300 es
precision highp float;
in vec3 A, B, N, W, D; flat in vec2 M; out vec4 o; uniform float K, F; uniform vec4 T; uniform vec3 E, Q, H;
${TONE}
void main(){
  float t = smoothstep(T.z, T.z*.25, distance(gl_FragCoord.xy, T.xy))*T.w, k = max(K, t);
  vec3 L = mix(B, A, min(k, 1.35)), n = normalize(N), v = normalize(E - W), c = D*L; float g = pow(1. - max(dot(n, v), 0.), 3.);
  vec3 h = normalize(v + normalize(vec3(-.35,.8,.5)));
  if (M.x > .5 && M.x < 1.5) { vec3 r = reflect(-v, n); float s = pow(max(dot(r, normalize(vec3(-.35,.75,.55))), 0.), 16.); c = c*(.55 + 1.1*smoothstep(-.4, .9, r.y)) + s*L*1.6 + g*L*.35; }
  else c += (pow(max(dot(n, h), 0.), 40.)*.1 + g*.12)*L;
  if (M.x > 1.5) c = D; c += D*M.y;
  o = vec4(mix(tone(c)*Q, H, F), 1.);
}`;
const VS_FLAT = `#version 300 es
layout(location=0) in vec3 p; layout(location=4) in vec4 r0; layout(location=5) in vec4 r1; layout(location=6) in vec4 r2; layout(location=7) in vec4 q;
uniform mat4 VP; uniform vec3 C, S; out vec4 c; void main(){ vec4 l = vec4(p*S + C, 1.); c = q; gl_Position = VP*vec4(dot(r0,l), dot(r1,l), dot(r2,l), 1.); }`;
// The page is one sheet of colour per floor, hinged on the slabs of the tower. Beside the
// words (left of XP) an edge may sit higher or lower than its slab, so it never cuts through text.
const EDGE = 'uniform vec4 SY, SL, XT; uniform float XP; float edge(int j){ return mix(SY[j], SL[j], clamp((XT[j] - gl_FragCoord.x)/max(XT[j] - XP, 1.), 0., 1.)); }';
const VS_BG = `#version 300 es
void main(){ gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`;
const FS_BG = `#version 300 es
precision highp float; out vec4 o; ${EDGE} uniform vec3 BG[5];
void main(){ vec3 c = BG[0]; for (int j = 0; j < 4; j++) c = mix(c, BG[j+1], clamp(edge(j) - gl_FragCoord.y + .5, 0., 1.)); o = vec4(c, 1.); }`;
// flat silhouettes take the colour of whichever band they stand in; q.a is how much ink to mix in (0 = keep the colour, -1 = only show it in the top band, 1.4 = mix in 40% of their own colour)
const FS_FLAT = `#version 300 es
precision highp float; in vec4 c; out vec4 o; ${EDGE} uniform vec3 BG[5], IN[5];
void main(){ if (c.a < -.5 && gl_FragCoord.y < edge(0)) discard; if (c.a <= 0.) { o = vec4(c.rgb, 1.); return; } int i = 0; for (int j = 0; j < 4; j++) if (gl_FragCoord.y < edge(j)) i = j + 1; o = vec4(mix(BG[i], c.a > 1. ? c.rgb : IN[i], c.a > 1. ? c.a - 1. : c.a), 1.); }`;
const VS_FX = `#version 300 es
layout(location=0) in vec2 p; layout(location=4) in vec4 r0; layout(location=5) in vec4 r1; layout(location=6) in vec4 r2; layout(location=7) in vec4 q; layout(location=8) in vec4 k;
uniform mat4 VP; out vec2 u; flat out vec4 c, z; void main(){ u = p; c = q; z = k; vec4 l = vec4(p, 0., 1.); gl_Position = VP*vec4(dot(r0,l), dot(r1,l), dot(r2,l), 1.); }`;
const FS_FX = `#version 300 es
precision highp float; in vec2 u; flat in vec4 c, z; out vec4 o;
void main(){ float a; float r = length(u);
  if (z.x < .5) { a = 1. - smoothstep(z.y, 1., r); a *= a; }
  else if (z.x < 1.5) { float v = u.y*.5 + .5, w = mix(1., z.y, v); a = (1. - smoothstep(.35, 1., abs(u.x)/w))*pow(v, z.z); }
  else { a = smoothstep(z.y - z.z, z.y, r)*(1. - smoothstep(z.y, z.y + z.z, r)); }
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
  if (h.table) p8(v, b8, 15, 20);
  const I = new Uint16Array(h.i + h.g); p16(h.i + h.g, I, 0, 1);
  return { h, buf, I };
}

export function createEngine(canvas, force) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, stencil: false, powerPreference: 'default', failIfMajorPerformanceCaveat: !force });
  if (!gl) return null;
  const blank = () => { gl.clearColor(0.941, 0.639, 0.71, 1); gl.clear(gl.COLOR_BUFFER_BIT); }; blank(); // the roof's pink, not black, until the first picture
  const prog = (vs, fs) => {
    const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, k); } return { p, u };
  };
  const PS = prog(VS_STATIC, FS_STATIC), PD = prog(VS_DYN, FS_DYN), PF = prog(VS_FLAT, FS_FLAT), PB = prog(VS_BG, FS_BG), PX = prog(VS_FX, FS_FX);
  const mesh = ({ h, buf, I }) => {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, true, 20, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 20, 8);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, h.table ? 4 : 3, gl.UNSIGNED_BYTE, true, 20, 12);
    if (!h.table) { gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 3, gl.UNSIGNED_BYTE, true, 20, 16); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao, h };
  };
  const rooms = {}; let parts = null; const inst = gl.createBuffer(), quadVao = gl.createVertexArray();
  gl.bindVertexArray(quadVao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); for (let i = 4; i < 9; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);

  let VP = new Float32Array(16), eye = [0, 0, 1], torch = [0, 0, 1, 0]; const SY = new Float32Array(4), SL = new Float32Array(4), XT = new Float32Array(4), bare = gl.createVertexArray(); let XP = 0; const cuts = (u) => { gl.uniform4fv(u.SY, SY); gl.uniform4fv(u.SL, SL); gl.uniform4fv(u.XT, XT); gl.uniform1f(u.XP, XP); gl.uniform3fv(u.BG, BG); }; const BG = new Float32Array(15), IN = new Float32Array(15); const batch = new Map(), fx = { d: new Float32Array(20 * 256), n: 0 };
  const bucket = (k) => { let b = batch.get(k); if (!b) batch.set(k, (b = { d: new Float32Array(16 * 32), n: 0 })); return b; };
  const E = {
    gl, rooms, y: 0, get vp() { return VP; }, stats: { draws: 0, tris: 0 },
    async room(id, url) { const d = await unpack(url), m = mesh(d), p = d.h.probes, on = [], off = []; for (let i = 0; i < p.length; i += 6) { on.push(p[i], p[i + 1], p[i + 2]); off.push(p[i + 3], p[i + 4], p[i + 5]); } rooms[id] = { ...m, on: new Float32Array(on), off: new Float32Array(off) }; },
    async parts(url) {
      parts = mesh(await unpack(url)); gl.bindVertexArray(parts.vao); gl.bindBuffer(gl.ARRAY_BUFFER, inst); for (let i = 4; i < 8; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);
    },
    get ready() { return !!parts; },
    size(w, h) { if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; blank(); } },
    // the camera first, so callers can project with E.vp before anything is drawn
    aim(cam) { eye = cam.eye; torch = cam.torch; VP = viewProj(cam.eye, cam.at, cam.fov, canvas.width / canvas.height, cam.sx, cam.sy); },
    // bands: [{ bg, ink, low, text, x }] from the top down, in buffer pixels: low = lower edge at the tower, text = the same edge beside the words, x = where the tower starts
    begin(bands, xp = 0) {
      E.stats.draws = E.stats.tris = 0; gl.viewport(0, 0, canvas.width, canvas.height); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); XP = xp;
      for (let i = 0; i < 5; i++) { const b = bands[Math.min(i, bands.length - 1)], end = i >= bands.length - 1; BG.set(b.bg, i * 3); IN.set(b.ink, i * 3); if (i < 4) { SY[i] = end ? -9 : b.low; SL[i] = end ? -9 : b.text ?? b.low; XT[i] = b.x ?? 0; } }
      gl.useProgram(PB.p); cuts(PB.u); gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.bindVertexArray(bare); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); E.stats.draws++;
    },
    // l = { k: lights 0..1, tint, fog, fogColor }
    static(id, y, l, glass) {
      const r = rooms[id]; if (!r || (glass && !r.h.g)) return; const { u, p } = PS, h = r.h; gl.useProgram(p); gl.uniformMatrix4fv(u.VP, false, VP); gl.uniform3fv(u.C, h.c); gl.uniform3fv(u.S, h.s); gl.uniform1f(u.Y, y); gl.uniform1f(u.K, l.k); gl.uniform1f(u.G, glass ? 1 : 0); gl.uniform4fv(u.T, torch); gl.uniform3fv(u.E, eye); gl.uniform3fv(u.Q, l.tint); gl.uniform1f(u.F, l.fog); gl.uniform3fv(u.H, l.fogColor);
      if (glass) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }
      gl.bindVertexArray(r.vao); gl.drawElements(gl.TRIANGLES, glass ? h.g : h.i, gl.UNSIGNED_SHORT, glass ? h.i * 2 : 0); E.stats.draws++; E.stats.tris += (glass ? h.g : h.i) / 3;
      if (glass) { gl.disable(gl.BLEND); gl.depthMask(true); }
    },
    put(part, m, c = [1, 1, 1], glow = 0) {
      const b = bucket(part); if (b.n * 16 === b.d.length) { const d = new Float32Array(b.d.length * 2); d.set(b.d); b.d = d; } const o = b.n++ * 16, d = b.d; for (let i = 0; i < 12; i++) d[o + i] = m[i]; d[o + 7] += E.y; d[o + 12] = c[0]; d[o + 13] = c[1]; d[o + 14] = c[2]; d[o + 15] = glow;
    },
    // draw everything put() since the last flush, lit by the probes of one floor
    flush(id, l, flat) {
      if (!parts) { batch.clear(); return; } const r = rooms[id] ?? Object.values(rooms)[0], q = flat ? PF : PD, { u } = q, h = parts.h; if (!r && !flat) { for (const b of batch.values()) b.n = 0; return; }
      gl.useProgram(q.p); gl.uniformMatrix4fv(u.VP, false, VP); gl.uniform3fv(u.C, h.c); gl.uniform3fv(u.S, h.s);
      if (!flat) { gl.uniform3fv(u.PA, r.on); gl.uniform3fv(u.PB, r.off); gl.uniform1f(u.K, l.k); gl.uniform4fv(u.T, torch); gl.uniform3fv(u.E, eye); gl.uniform3fv(u.Q, l.tint); gl.uniform1f(u.F, l.fog); gl.uniform3fv(u.H, l.fogColor); }
      if (flat) { cuts(u); gl.uniform3fv(u.IN, IN); }
      gl.bindVertexArray(parts.vao); gl.bindBuffer(gl.ARRAY_BUFFER, inst);
      for (const [name, b] of batch) {
        if (!b.n) continue; const t = h.table[name]; if (!t) { console.warn('no part', name); b.n = 0; continue; }
        gl.bufferData(gl.ARRAY_BUFFER, b.d.subarray(0, b.n * 16), gl.STREAM_DRAW); for (let i = 0; i < 4; i++) gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, 64, i * 16);
        gl.drawElementsInstanced(gl.TRIANGLES, t[1], gl.UNSIGNED_SHORT, t[0] * 2, b.n); E.stats.draws++; E.stats.tris += (t[1] / 3) * b.n; b.n = 0;
      }
    },
    // soft shadows (kind 0), light cones (1), rings (2). a = 1 covers, a = 0 adds light
    glow(m, rgb, a, kind, p1, p2, strength) { if (fx.n === 256) return; const o = fx.n++ * 20, d = fx.d; for (let i = 0; i < 12; i++) d[o + i] = m[i]; d[o + 7] += E.y; d[o + 12] = rgb[0]; d[o + 13] = rgb[1]; d[o + 14] = rgb[2]; d[o + 15] = a; d[o + 16] = kind; d[o + 17] = p1; d[o + 18] = p2; d[o + 19] = strength; },
    flushFx() {
      if (!fx.n) return; gl.useProgram(PX.p); gl.uniformMatrix4fv(PX.u.VP, false, VP); gl.bindVertexArray(quadVao); gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferData(gl.ARRAY_BUFFER, fx.d.subarray(0, fx.n * 20), gl.STREAM_DRAW); for (let i = 0; i < 5; i++) gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, 80, i * 16);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, fx.n); gl.enable(gl.CULL_FACE); gl.depthMask(true); gl.disable(gl.BLEND); E.stats.draws++; fx.n = 0;
    },
  };
  return E;
}
