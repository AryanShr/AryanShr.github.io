// src/layout.js
var W = 10;
var H = 5.6;
var SLAB = 0.8;
var PITCH = H + SLAB;
var ROPE_Z = -2;
var FLOORS = [
  { id: "roof", note: 1, name: "The roof", bg: "#f0a3b5", ink: "#0f3a2e" },
  { id: "desk", note: 2, name: "Front desk", bg: "#c5341f", ink: "#fff0d9" },
  { id: "forest", note: 5, name: "The forest", bg: "#1f7a4d", ink: "#fdf3d3" },
  { id: "payments", note: 10, name: "Payments", bg: "#5b3320", ink: "#ffe9c7" },
  { id: "counting", note: 20, name: "Counting room", bg: "#cfd63c", ink: "#23280a" },
  { id: "archive", note: 50, name: "The archive", bg: "#2bb9da", ink: "#04283a" },
  { id: "night", note: 100, name: "Night shift", bg: "#a99be0", ink: "#20134a" },
  { id: "engine", note: 200, name: "Engine room", bg: "#fbb41c", ink: "#2c1a02" },
  { id: "evidence", note: 500, name: "Evidence", bg: "#a9a695", ink: "#1d1c17" },
  { id: "vault", note: 2e3, name: "The vault", bg: "#a81d6d", ink: "#fff0df" }
];
var GROUND = 7;
var SPOTS = {
  scanner: { p: [2.85, 0, -3], ry: -0.42 },
  button: [2.5, 0, -1.9],
  inbox: [-3.2, 0, -2.7],
  bin: [-1.75, 0, -0.75],
  tubeOut: [[2.5, 1.7, -2.75], [2.5, 4.95, -2.75], [-3.2, 4.95, -2.75], [-3.2, 3, -2.75]],
  tubeDup: [[-2.35, 1.2, -2.1], [-1.75, 1.2, -2.1], [-1.75, 1.2, -0.75], [-1.75, 0.86, -0.75]],
  columns: [[-3.8, "Revenue"], [-1.9, "Demand gen"], [0, "Payroll"], [1.9, "Assets"], [3.8, "Equity"]],
  colZ: -4.3,
  // 11 along the back, 4 on each side: 19 cabinets, 100 drawers each
  cabinets: [...Array.from({ length: 11 }, (_, i) => [-4.45 + i * 0.89, -5.2, 0, 0.87]), ...Array.from({ length: 4 }, (_, i) => [-4.72, -4.35 + i * 1.06, Math.PI / 2, 1.04]), ...Array.from({ length: 4 }, (_, i) => [4.72, -4.35 + i * 1.06, -Math.PI / 2, 1.04])],
  gate: [2.7, 0, -1.6],
  craneZ: -3.2,
  helm: [3.3, 0, -1.5],
  containers: Array.from({ length: 15 }, (_, i) => [-3.62 + i % 5 * 1.81, 0.3 + Math.floor(i / 5) * 1.27, -4.4]),
  // [part, x, y]
  exhibits: [["cap", -3.9, 4.04], ["cartridge", -2.4, 4.04], ["pointer", -0.8, 4.04], ["graph", 0.8, 4.04], ["trophy", 2.4, 4.04], ["balloon", 3.9, 4.04], ["virus", 3.9, 2.38], ["flag", 2.4, 2.38], ["knight", -2.4, 2.38], ["medal", -3.9, 2.38]],
  door: [1.7, 2.62, -3.2]
};

// src/math.js
var clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
var mix = (a, b, t) => a + (b - a) * t;
var smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
var damp = (a, b, k, dt) => mix(b, a, Math.exp(-k * dt));
var TAU = Math.PI * 2;
var backOut = (t) => {
  const c = 1.70158, u = clamp(t) - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
};
var bounceOut = (t) => {
  t = clamp(t);
  const n = 7.5625, d = 2.75;
  return t < 1 / d ? n * t * t : t < 2 / d ? n * (t -= 1.5 / d) * t + 0.75 : t < 2.5 / d ? n * (t -= 2.25 / d) * t + 0.9375 : n * (t -= 2.625 / d) * t + 0.984375;
};
function trs(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz);
  return [(c * e + d * b * f) * sx, (d * b * e - c * f) * sy, a * d * sz, x, a * f * sx, a * e * sy, -b * sz, y, (c * b * f - d * e) * sx, (d * f + c * b * e) * sy, a * c * sz, z];
}
function mul(a, b) {
  const o = new Array(12);
  for (let r = 0; r < 12; r += 4) {
    const x = a[r], y = a[r + 1], z = a[r + 2];
    for (let c = 0; c < 4; c++) o[r + c] = x * b[c] + y * b[4 + c] + z * b[8 + c] + (c === 3 ? a[r + 3] : 0);
  }
  return o;
}
var apply = (m, x, y, z) => [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]];
function rod(a, b, r) {
  const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], l = Math.hypot(x, y, z) || 1e-6, ux = x / l, uy = y / l, uz = z / l;
  let px, py, pz;
  if (Math.abs(uy) < 0.99) {
    px = uz;
    py = 0;
    pz = -ux;
  } else {
    px = 1;
    py = 0;
    pz = 0;
  }
  const d = px * ux + py * uy + pz * uz;
  px -= d * ux;
  py -= d * uy;
  pz -= d * uz;
  const q = Math.hypot(px, py, pz);
  px /= q;
  py /= q;
  pz /= q;
  const cx = py * uz - pz * uy, cy = pz * ux - px * uz, cz = px * uy - py * ux;
  return [px * r, x, cx * r, a[0], py * r, y, cy * r, a[1], pz * r, z, cz * r, a[2]];
}
function viewProj(eye, at, fov, aspect, sx, sy, near = 1, far = 160) {
  let zx = eye[0] - at[0], zy = eye[1] - at[1], zz = eye[2] - at[2];
  let l = Math.hypot(zx, zy, zz);
  zx /= l;
  zy /= l;
  zz /= l;
  let xx = zz, xz = -zx;
  l = Math.hypot(xx, xz);
  xx /= l;
  xz /= l;
  const yx = zy * xz, yy = zz * xx - zx * xz, yz = -zy * xx;
  const f = 1 / Math.tan(fov / 2), a = f / aspect, c = (far + near) / (near - far), d = 2 * far * near / (near - far);
  const tx2 = -(xx * eye[0] + xz * eye[2]), ty2 = -(yx * eye[0] + yy * eye[1] + yz * eye[2]), tz = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
  const o = new Float32Array(16), V = [[xx, 0, xz, tx2], [yx, yy, yz, ty2], [zx, zy, zz, tz]];
  for (let i = 0; i < 4; i++) {
    o[i * 4] = a * V[0][i] - sx * V[2][i];
    o[i * 4 + 1] = f * V[1][i] - sy * V[2][i];
    o[i * 4 + 2] = c * V[2][i] + (i === 3 ? d : 0);
    o[i * 4 + 3] = -V[2][i];
  }
  return o;
}
function project(vp, x, y, z, w, h) {
  const q = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
  return [((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / q * 0.5 + 0.5) * w, (0.5 - (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / q * 0.5) * h, q];
}
var hexLin = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [n >> 16, n >> 8 & 255, n & 255].map((v) => {
    v /= 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
};
var hexRgb = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
};

// src/engine.js
var VS_STATIC = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec4 n; layout(location=2) in vec3 a; layout(location=3) in vec3 b;
uniform mat4 VP; uniform vec3 C, S; uniform float Y;
out vec3 A, B, N, W; flat out float M;
void main(){ W = p*S + C; W.y += Y; N = n.xyz; M = n.w*127.; A = a; B = b; gl_Position = VP*vec4(W,1.); }`;
var FS_STATIC = `#version 300 es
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
var TONE = `
vec3 tone(vec3 x){ x = max(x, 0.); vec3 y = clamp((x*(2.51*x + .03))/(x*(2.43*x + .59) + .14), 0., 1.); return mix(y*12.92, 1.055*pow(y, vec3(1./2.4)) - .055, step(.0031308, y)); }`;
var VS_DYN = `#version 300 es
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
var FS_DYN = `#version 300 es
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
var VS_FLAT = `#version 300 es
layout(location=0) in vec3 p; layout(location=4) in vec4 r0; layout(location=5) in vec4 r1; layout(location=6) in vec4 r2; layout(location=7) in vec4 q;
uniform mat4 VP; uniform vec3 C, S; out vec4 c; void main(){ vec4 l = vec4(p*S + C, 1.); c = q; gl_Position = VP*vec4(dot(r0,l), dot(r1,l), dot(r2,l), 1.); }`;
var FS_FLAT = `#version 300 es
precision highp float; in vec4 c; out vec4 o; uniform float SY[4]; uniform vec3 BG[5], IN[5];
void main(){ if (c.a <= 0.) { o = vec4(c.rgb, 1.); return; } int i = 0; for (int j = 0; j < 4; j++) if (gl_FragCoord.y < SY[j]) i = j + 1; o = vec4(mix(BG[i], IN[i], c.a), 1.); }`;
var VS_FX = `#version 300 es
layout(location=0) in vec2 p; layout(location=4) in vec4 r0; layout(location=5) in vec4 r1; layout(location=6) in vec4 r2; layout(location=7) in vec4 q; layout(location=8) in vec4 k;
uniform mat4 VP; out vec2 u; flat out vec4 c, z; void main(){ u = p; c = q; z = k; vec4 l = vec4(p, 0., 1.); gl_Position = VP*vec4(dot(r0,l), dot(r1,l), dot(r2,l), 1.); }`;
var FS_FX = `#version 300 es
precision highp float; in vec2 u; flat in vec4 c, z; out vec4 o;
void main(){ float a; float r = length(u);
  if (z.x < .5) { a = 1. - smoothstep(z.y, 1., r); a *= a; }
  else if (z.x < 1.5) { float v = u.y*.5 + .5, w = mix(1., z.y, v); a = (1. - smoothstep(.35, 1., abs(u.x)/w))*pow(v, z.z); }
  else { a = smoothstep(z.y - z.z, z.y, r)*(1. - smoothstep(z.y, z.y + z.z, r)); }
  a *= z.w; o = vec4(c.rgb*a, c.a*a); }`;
async function unpack(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + " " + r.status);
  const b = await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  const u = new Uint8Array(b), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + n)));
  let at = 4 + n;
  const take = (k) => u.subarray(at, at += k);
  const p16 = (k, out, off, st2) => {
    const lo = take(k), hi = take(k);
    let p = 0;
    for (let i = 0; i < k; i++) {
      const z = lo[i] | hi[i] << 8;
      p += z & 1 ? -(z + 1 >> 1) : z >> 1;
      out[off + i * st2] = p;
    }
  };
  const p8 = (k, out, off, st2, add) => {
    const s = take(k);
    let p = 0;
    for (let i = 0; i < k; i++) {
      p = p + s[i] & 255;
      out[off + i * st2] = add === void 0 ? p : p + out[add + i * st2];
    }
  };
  const v = h.v, buf = new ArrayBuffer(v * 20), s16 = new Int16Array(buf), b8 = new Uint8Array(buf);
  for (let a = 0; a < 3; a++) p16(v, s16, a, 10);
  for (let a = 0; a < 4; a++) p8(v, b8, 8 + a, 20);
  for (const o of h.table ? [12] : [12, 16]) {
    p8(v, b8, o + 1, 20);
    p8(v, b8, o, 20, o + 1);
    p8(v, b8, o + 2, 20, o + 1);
  }
  if (h.table) p8(v, b8, 15, 20);
  const I = new Uint16Array(h.i + h.g);
  p16(h.i + h.g, I, 0, 1);
  return { h, buf, I };
}
function createEngine(canvas, force) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, stencil: false, powerPreference: "default", failIfMajorPerformanceCaveat: !force });
  if (!gl) return null;
  const prog = (vs, fs) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const h = gl.createShader(t);
      gl.shaderSource(h, s);
      gl.compileShader(h);
      gl.attachShader(p, h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h));
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
      const k = gl.getActiveUniform(p, i).name.replace("[0]", "");
      u[k] = gl.getUniformLocation(p, k);
    }
    return { p, u };
  };
  const PS = prog(VS_STATIC, FS_STATIC), PD = prog(VS_DYN, FS_DYN), PF = prog(VS_FLAT, FS_FLAT), PX = prog(VS_FX, FS_FX);
  const mesh = ({ h, buf, I }) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.SHORT, true, 20, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.BYTE, true, 20, 8);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, h.table ? 4 : 3, gl.UNSIGNED_BYTE, true, 20, 12);
    if (!h.table) {
      gl.enableVertexAttribArray(3);
      gl.vertexAttribPointer(3, 3, gl.UNSIGNED_BYTE, true, 20, 16);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, h };
  };
  const rooms = {};
  let parts = null;
  const inst = gl.createBuffer(), quadVao = gl.createVertexArray();
  gl.bindVertexArray(quadVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  for (let i = 4; i < 9; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribDivisor(i, 1);
  }
  gl.bindVertexArray(null);
  let VP = new Float32Array(16), eye = [0, 0, 1], torch2 = [0, 0, 1, 0];
  const SY = new Float32Array(4), BG = new Float32Array(15), IN = new Float32Array(15);
  const batch = /* @__PURE__ */ new Map(), fx = { d: new Float32Array(20 * 256), n: 0 };
  const bucket = (k) => {
    let b = batch.get(k);
    if (!b) batch.set(k, b = { d: new Float32Array(16 * 32), n: 0 });
    return b;
  };
  const E2 = {
    gl,
    rooms,
    y: 0,
    get vp() {
      return VP;
    },
    stats: { draws: 0, tris: 0 },
    async room(id, url) {
      const d = await unpack(url), m = mesh(d), p = d.h.probes, on = [], off = [];
      for (let i = 0; i < p.length; i += 6) {
        on.push(p[i], p[i + 1], p[i + 2]);
        off.push(p[i + 3], p[i + 4], p[i + 5]);
      }
      rooms[id] = { ...m, on: new Float32Array(on), off: new Float32Array(off) };
    },
    async parts(url) {
      parts = mesh(await unpack(url));
      gl.bindVertexArray(parts.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, inst);
      for (let i = 4; i < 8; i++) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribDivisor(i, 1);
      }
      gl.bindVertexArray(null);
    },
    get ready() {
      return !!parts;
    },
    size(w, h) {
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    },
    // the camera first, so callers can project with E.vp before anything is drawn
    aim(cam) {
      eye = cam.eye;
      torch2 = cam.torch;
      VP = viewProj(cam.eye, cam.at, cam.fov, canvas.width / canvas.height, cam.sx, cam.sy);
    },
    // bands: [{ bg, ink, low }] from the top down, low = lower edge in buffer pixels
    begin(bands) {
      E2.stats.draws = E2.stats.tris = 0;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.SCISSOR_TEST);
      let top = canvas.height;
      for (let i = 0; i < 5; i++) {
        const b = bands[Math.min(i, bands.length - 1)], low = i >= bands.length - 1 ? 0 : Math.round(b.low);
        BG.set(b.bg, i * 3);
        IN.set(b.ink, i * 3);
        if (i < 4) SY[i] = low;
        if (top > low && top > 0) {
          gl.scissor(0, Math.max(0, low), canvas.width, top - Math.max(0, low));
          gl.clearColor(b.bg[0], b.bg[1], b.bg[2], 1);
          gl.clear(gl.COLOR_BUFFER_BIT);
        }
        top = Math.min(top, low);
      }
      gl.disable(gl.SCISSOR_TEST);
    },
    // l = { k: lights 0..1, tint, fog, fogColor }
    static(id, y, l, glass) {
      const r = rooms[id];
      if (!r || glass && !r.h.g) return;
      const { u, p } = PS, h = r.h;
      gl.useProgram(p);
      gl.uniformMatrix4fv(u.VP, false, VP);
      gl.uniform3fv(u.C, h.c);
      gl.uniform3fv(u.S, h.s);
      gl.uniform1f(u.Y, y);
      gl.uniform1f(u.K, l.k);
      gl.uniform1f(u.G, glass ? 1 : 0);
      gl.uniform4fv(u.T, torch2);
      gl.uniform3fv(u.E, eye);
      gl.uniform3fv(u.Q, l.tint);
      gl.uniform1f(u.F, l.fog);
      gl.uniform3fv(u.H, l.fogColor);
      if (glass) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
      }
      gl.bindVertexArray(r.vao);
      gl.drawElements(gl.TRIANGLES, glass ? h.g : h.i, gl.UNSIGNED_SHORT, glass ? h.i * 2 : 0);
      E2.stats.draws++;
      E2.stats.tris += (glass ? h.g : h.i) / 3;
      if (glass) {
        gl.disable(gl.BLEND);
        gl.depthMask(true);
      }
    },
    put(part, m, c = [1, 1, 1], glow = 0) {
      const b = bucket(part);
      if (b.n * 16 === b.d.length) {
        const d2 = new Float32Array(b.d.length * 2);
        d2.set(b.d);
        b.d = d2;
      }
      const o = b.n++ * 16, d = b.d;
      for (let i = 0; i < 12; i++) d[o + i] = m[i];
      d[o + 7] += E2.y;
      d[o + 12] = c[0];
      d[o + 13] = c[1];
      d[o + 14] = c[2];
      d[o + 15] = glow;
    },
    // draw everything put() since the last flush, lit by the probes of one floor
    flush(id, l, flat2) {
      if (!parts) {
        batch.clear();
        return;
      }
      const r = rooms[id] ?? Object.values(rooms)[0], q = flat2 ? PF : PD, { u } = q, h = parts.h;
      if (!r && !flat2) {
        for (const b of batch.values()) b.n = 0;
        return;
      }
      gl.useProgram(q.p);
      gl.uniformMatrix4fv(u.VP, false, VP);
      gl.uniform3fv(u.C, h.c);
      gl.uniform3fv(u.S, h.s);
      if (!flat2) {
        gl.uniform3fv(u.PA, r.on);
        gl.uniform3fv(u.PB, r.off);
        gl.uniform1f(u.K, l.k);
        gl.uniform4fv(u.T, torch2);
        gl.uniform3fv(u.E, eye);
        gl.uniform3fv(u.Q, l.tint);
        gl.uniform1f(u.F, l.fog);
        gl.uniform3fv(u.H, l.fogColor);
      }
      if (flat2) {
        gl.uniform1fv(u.SY, SY);
        gl.uniform3fv(u.BG, BG);
        gl.uniform3fv(u.IN, IN);
      }
      gl.bindVertexArray(parts.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, inst);
      for (const [name, b] of batch) {
        if (!b.n) continue;
        const t = h.table[name];
        if (!t) {
          console.warn("no part", name);
          b.n = 0;
          continue;
        }
        gl.bufferData(gl.ARRAY_BUFFER, b.d.subarray(0, b.n * 16), gl.STREAM_DRAW);
        for (let i = 0; i < 4; i++) gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, 64, i * 16);
        gl.drawElementsInstanced(gl.TRIANGLES, t[1], gl.UNSIGNED_SHORT, t[0] * 2, b.n);
        E2.stats.draws++;
        E2.stats.tris += t[1] / 3 * b.n;
        b.n = 0;
      }
    },
    // soft shadows (kind 0), light cones (1), rings (2). a = 1 covers, a = 0 adds light
    glow(m, rgb, a, kind, p1, p2, strength) {
      if (fx.n === 256) return;
      const o = fx.n++ * 20, d = fx.d;
      for (let i = 0; i < 12; i++) d[o + i] = m[i];
      d[o + 7] += E2.y;
      d[o + 12] = rgb[0];
      d[o + 13] = rgb[1];
      d[o + 14] = rgb[2];
      d[o + 15] = a;
      d[o + 16] = kind;
      d[o + 17] = p1;
      d[o + 18] = p2;
      d[o + 19] = strength;
    },
    flushFx() {
      if (!fx.n) return;
      gl.useProgram(PX.p);
      gl.uniformMatrix4fv(PX.u.VP, false, VP);
      gl.bindVertexArray(quadVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, inst);
      gl.bufferData(gl.ARRAY_BUFFER, fx.d.subarray(0, fx.n * 20), gl.STREAM_DRAW);
      for (let i = 0; i < 5; i++) gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, 80, i * 16);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, fx.n);
      gl.enable(gl.CULL_FACE);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      E2.stats.draws++;
      fx.n = 0;
    }
  };
  return E2;
}

// src/view.js
var GAP = 2.4;
var baseY = (i) => -i * PITCH - (i > GROUND ? GAP : 0);
var edgeY = (i) => i === GROUND ? baseY(i) - 0.8 : baseY(i) - 0.4;
var depthY = (s) => {
  const i = clamp(Math.floor(s), 0, 9);
  return mix(baseY(i), baseY(Math.min(9, i + 1)), s - i);
};
var SHOT = [[-0.2, 0.085], [-0.24, 0.13], [-0.16, 0.15], [-0.26, 0.13], [-0.18, 0.15], [-0.12, 0.11], [-0.24, 0.15], [-0.2, 0.13], [-0.14, 0.12], [-0.1, 0.09]];
var FOV = 0.42;
function camera(s, view2, sway) {
  const i = clamp(Math.floor(s), 0, 8), f = smooth(0, 1, s - i), a = SHOT[i], b = SHOT[i + 1], yaw = mix(a[0], b[0], f) + sway[0], pit = mix(a[1], b[1], f) + sway[1], p = view2.push ?? 0;
  const span = view2.span * (1 - 0.16 * p), dist = span / 2 / Math.tan(FOV / 2), y = depthY(s) + (s < 1 ? mix(view2.roof, view2.mid, s) : view2.mid) - 0.1 * p, at = [0.55 * p, y, -2.4];
  return { at, eye: [at[0] + Math.sin(yaw) * Math.cos(pit) * dist, y + Math.sin(pit) * dist, at[2] + Math.cos(yaw) * Math.cos(pit) * dist], fov: FOV, sx: view2.sx, sy: 0 };
}
function rope(E2, from, to, swing2, r = 0.035, c = [0.96, 0.72, 0.32]) {
  const n = 12;
  let p = from;
  for (let i = 1; i <= n; i++) {
    const k = i / n, b = Math.sin(k * Math.PI) * swing2, q = [mix(from[0], to[0], k) + b, mix(from[1], to[1], k), mix(from[2], to[2], k)];
    E2.put("rod", rod(p, q, r), c);
    p = q;
  }
}
var R = /* @__PURE__ */ ((s) => () => (s = s * 16807 % 2147483647) / 2147483647)(4242);
var G = baseY(GROUND) - 0.8;
var SHAPES = [];
var K = [0, 0, 0];
var NIGHT = [1, 0.86, 0.5];
var slab = (x, y, z, w, h, d, ink) => SHAPES.push({ m: trs(x, y, z, 0, 0, 0, w, h, d), y0: y - h / 2, y1: y + h / 2, z, p: "slab", c: K, k: ink });
for (let l = 0; l < 3; l++) {
  const z = -15 - l * 10, ink = [0.17, 0.115, 0.07][l];
  for (let x = -58 - l * 14; x < 58 + l * 14; ) {
    const w = 2.6 + R() * 3.6, top = (l === 0 ? -9 : l === 1 ? -3.5 : 1.5) - R() * (l === 0 ? 26 : 17), h = Math.max(3, top - G), y = G + h;
    x += w / 2;
    slab(x, G + h / 2, z, w, h, 2, ink);
    const q = R();
    if (q > 0.72) slab(x, y + 1, z, 0.12, 2, 0.1, ink);
    else if (q > 0.5) {
      slab(x + w * 0.18, y + 0.55, z, w * 0.3, 0.7, 0.6, ink);
      slab(x + w * 0.18, y + 0.1, z, w * 0.2, 0.3, 0.4, ink);
    } else if (q < 0.2) slab(x, y + 0.35, z, w * 0.6, 0.7, 1.6, ink);
    if (l < 2) {
      const cols = Math.floor(w / 0.95);
      for (let r = 0; r < Math.min(16, h / 1.5 - 1); r++) for (let c = 0; c < cols; c++) if (R() < 0.2) SHAPES.push({ m: trs(x + (c - (cols - 1) / 2) * 0.95, y - 1.2 - r * 1.5, z + 1.04, 0, 0, 0, 0.42, 0.62, 0.03), y0: y - 2 - r * 1.5, y1: y - r * 1.5, z, p: "slab", c: NIGHT, k: 0 });
    }
    x += w / 2 + R() * 1.4;
  }
}
slab(0, G - 40, -14, 170, 80, 2, 0.13);
slab(0, G - 0.12, -12.4, 170, 0.34, 1, 0.55);
for (let i = 0; i < 54; i++) {
  const r = 0.35 + R() * 1.5, y = G - 1.4 - R() * 22;
  SHAPES.push({ m: trs((R() - 0.5) * 66, y, -10.5 - R() * 2, 0, 0, R() * 3, r, r * 0.62, 0.3), y0: y - r, y1: y + r, z: -10, p: "ball", c: K, k: 0.2 + R() * 0.1 });
}
function skyline(E2, eyeY, half, sun) {
  for (const q of SHAPES) {
    const reach = half * (1 + -q.z / 19) + 2;
    if (q.y0 > eyeY + reach || q.y1 < eyeY - reach) continue;
    E2.put(q.p, q.m, q.c, q.k);
  }
  if (sun) E2.put("disc", trs(-9.4, 2.2, -46, 0, 0, 0, 7.6), [0.985, 0.71, 0.17], 0);
  E2.flush(null, null, true);
}

// src/burglar.js
var INK = [0.012, 0.01, 9e-3];
var P = {
  hang: { t: 1.12, h: [[-0.98, 0.36, 0.2], [0.92, 0.5, 0.25]], f: [[-0.42, -1.12, 0.1], [0.34, -1.2, 0.05]] },
  up: { t: 0.05, h: [[-0.62, 1.12, 0.2], [0.62, 1.12, 0.2]], f: [[-0.24, -1.08, 0.08], [0.26, -1.02, 0.05]] },
  sneak: { t: 0.18, h: [[-0.5, 0.2, 0.62], [0.52, 0.28, 0.66]], f: [[-0.34, -1, 0.12], [0.42, -0.86, 0.1]] },
  reach: { t: 0.55, h: [[-0.8, -0.1, 0.2], [1.02, 0.42, 0.3]], f: [[-0.5, -1.02, 0.02], [0.02, -1.16, 0.1]] },
  shrug: { t: 0.02, h: [[-0.86, 0.12, 0.32], [0.86, 0.12, 0.32]], f: [[-0.22, -1.1, 0.06], [0.22, -1.1, 0.06]] },
  phone: { t: 0.12, h: [[-0.6, -0.25, 0.3], [0.5, 0.5, 0.66]], f: [[-0.24, -1.08, 0.05], [0.26, -1.02, 0.08]] },
  stand: { t: 0, h: [[-0.6, -0.3, 0.2], [0.6, -0.3, 0.2]], f: [[-0.21, -0.98, 0.04], [0.21, -0.98, 0.04]] }
};
var L3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
var blend = (a, b, k) => {
  a = typeof a === "string" ? P[a] : a;
  b = typeof b === "string" ? P[b] : b;
  return { t: mix(a.t, b.t, k), h: [L3(a.h[0], b.h[0], k), L3(a.h[1], b.h[1], k)], f: [L3(a.f[0], b.f[0], k), L3(a.f[1], b.f[1], k)] };
};
function limb(E2, M, a, b, len2, bend, r, c, endPart, endRot) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], d = Math.hypot(dx, dy, dz) || 1e-5, q = Math.min(d, len2 * 0.999), k = q / d;
  const e = [a[0] + dx * k, a[1] + dy * k, a[2] + dz * k], s = Math.sqrt(Math.max(0, (len2 * len2 - q * q) / 4)) * 0.9;
  const m = [(a[0] + e[0]) / 2 + bend[0] * s, (a[1] + e[1]) / 2 + bend[1] * s, (a[2] + e[2]) / 2 + bend[2] * s];
  E2.put("rod", mul(M, rod(a, m, r)), c);
  E2.put("rod", mul(M, rod(m, e, r * 0.94)), c);
  E2.put("ball", mul(M, trs(m[0], m[1], m[2], 0, 0, 0, r)), c);
  E2.put(endPart, mul(M, trs(e[0], e[1], e[2], ...endRot)));
}
function person(E2, o) {
  const who = o.who ?? "bean", t = o.t, w = o.still ? 0 : 1, p = o.pose, wob = Math.sin(t * 2.1) * 0.06 * w * (0.4 + p.t);
  const M = mul(o.at ?? trs(o.x, o.y, o.z, 0, o.yaw ?? 0, o.swing ?? 0), trs(0, 0, 0, 0, 0, p.t + wob, o.s ?? 1));
  E2.put(who, M);
  const kick = (i, a) => Math.sin(t * 3.1 + i * 2.2) * a * w * (0.25 + p.t * 0.75 + (o.fear ?? 0) * 1.6), c = o.sleeve ?? INK;
  for (const i of [0, 1]) {
    const s = i ? 1 : -1, h = p.h[i], f = p.f[i];
    limb(E2, M, [0.37 * s, 0.06, 0.05], [h[0] + kick(i, 0.05), h[1] + kick(i + 3, 0.09), h[2]], 0.82, [0.35 * s, -0.8, -0.35], 0.085, c, o.hand ?? "hand", [0, 0, i ? -0.5 : 0.5, s, 1, 1].slice(0, 3));
    limb(E2, M, [0.2 * s, -0.5, 0.02], [f[0] + kick(i + 1, 0.07), f[1] + kick(i + 5, 0.05), f[2]], 0.72, [0.25 * s, 0.1, 0.9], 0.1, o.legs ?? INK, o.foot ?? "foot", [p.t > 0.4 ? 0.5 : 0, 0.18 * s, 0]);
  }
  const L = o.look ?? [0, 0], blink = !o.still && t * 0.31 % 1 > 0.975 ? 0.12 : 1, big = 1 + (o.fear ?? 0) * 0.35;
  if (!o.noEyes) for (const s of [-1, 1]) {
    E2.put("eye", mul(M, trs(0.15 * s, o.eyeY ?? 0.515, 0.37, 0, 0.32 * s, 0, 0.098 * big, 0.098 * big * blink, 0.098)));
    E2.put("pupil", mul(M, trs(0.15 * s + clamp(L[0], -1, 1) * 0.04 + 0.012 * s, (o.eyeY ?? 0.515) + clamp(L[1], -1, 1) * 0.045, 0.425, 0, 0.32 * s, 0, 0.045, 0.045 * blink, 0.05)));
  }
  return M;
}
function burglar(E2, o) {
  const M = person(E2, { ...o, pose: o.pose });
  E2.put("sack", mul(M, trs(-0.44, -0.5, -0.24, 0.1, 0.5, -0.35 - o.pose.t * 0.5 + Math.sin(o.t * 1.7) * 0.05, 0.72)));
  return { M, ring: apply(M, mix(0, -0.42, clamp(o.pose.t)), mix(1.02, -0.12, clamp(o.pose.t * 1.4)), mix(0, 0.02, o.pose.t)) };
}

// src/lib/iforest.js
var EULER = 0.5772156649;
var avgPath = (n) => n <= 1 ? 0 : n === 2 ? 1 : 2 * (Math.log(n - 1) + EULER) - 2 * (n - 1) / n;
function grow(rows, depth, limit, rnd) {
  if (depth >= limit || rows.length <= 1) return { size: rows.length };
  const dims = rows[0].length, start2 = rnd() * dims | 0;
  for (let k = 0; k < dims; k++) {
    const f = (start2 + k) % dims;
    let lo = Infinity, hi = -Infinity;
    for (const r2 of rows) {
      if (r2[f] < lo) lo = r2[f];
      if (r2[f] > hi) hi = r2[f];
    }
    if (hi - lo < 1e-9) continue;
    const at = lo + rnd() * (hi - lo), l = [], r = [];
    for (const x of rows) (x[f] < at ? l : r).push(x);
    if (!l.length || !r.length) continue;
    return { f, at, l: grow(l, depth + 1, limit, rnd), r: grow(r, depth + 1, limit, rnd) };
  }
  return { size: rows.length };
}
function train(rows, { trees = 64, sample = 64, rnd = Math.random } = {}) {
  const n = Math.min(sample, rows.length), limit = Math.ceil(Math.log2(Math.max(2, n))), forest = [];
  for (let t = 0; t < trees; t++) {
    const pick = rows.slice();
    for (let i = 0; i < n; i++) {
      const j = i + (rnd() * (pick.length - i) | 0);
      [pick[i], pick[j]] = [pick[j], pick[i]];
    }
    forest.push(grow(pick.slice(0, n), 0, limit, rnd));
  }
  return { forest, norm: avgPath(n), n };
}
function walk(tree, x) {
  const path = [];
  let node = tree, depth = 0;
  while (node.f !== void 0) {
    const left = x[node.f] < node.at;
    path.push(left ? 0 : 1);
    node = left ? node.l : node.r;
    depth++;
  }
  return { path, length: depth + avgPath(node.size) };
}
function score(model, x) {
  let s = 0;
  for (const t of model.forest) s += walk(t, x).length;
  return 2 ** (-s / model.forest.length / model.norm);
}

// src/floors.js
var C = Object.fromEntries(Object.entries({ red: "#e2483d", gold: "#f5b52e", cream: "#fff0d6", ink: "#1a1614", green: "#4fbf7a", teal: "#2bb9da", orange: "#f0762b", lav: "#cfc4fb", pink: "#ff7f9f", white: "#ffffff" }).map(([k, v]) => [k, hexLin(v)]));
var shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
var len3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
function along(p, u) {
  let L = 0;
  const l = [];
  for (let i2 = 0; i2 < p.length - 1; i2++) L += l[i2] = len3(p[i2], p[i2 + 1]);
  let d = clamp(u) * L, i = 0;
  while (i < l.length - 1 && d > l[i]) d -= l[i++];
  const k = d / l[i], a = p[i], b = p[i + 1];
  return { at: [0, 1, 2].map((n) => mix(a[n], b[n], k)), flat: Math.abs(b[1] - a[1]) < 0.1, axis: Math.abs(b[0] - a[0]) > Math.abs(b[2] - a[2]) ? "x" : "z" };
}
var S = {
  // demo state, written by demos.js
  desk: { at: -9, kind: null, ok: false },
  forest: { model: null, born: -9, x: [0, 0, 0, 0], score: 0.4 },
  pay: { caps: [], paidAt: -9, press: -9 },
  count: { at: -9, col: 4 },
  archive: { at: -9, picks: [], none: false },
  night: { at: -9, ok: true },
  engine: { gone: -9, i: 7, back: -9 },
  evidence: { on: -1, lift: new Float32Array(10) },
  vault: { open: 0 }
};
function cctv(E2, c, x, y, z, s) {
  const look2 = c.look, m = trs(x, y, z, 0.42 - look2[1] * 0.35, (x > 0 ? -0.7 : 0.7) + look2[0] * 0.5 + Math.sin(c.t * 0.4 + x) * 0.12);
  E2.put("rod", rod([x, y + 0.1, z - 0.1], [x, y + 0.7, z - 0.5], 0.05), C.ink);
  E2.put("cctv", m);
  E2.put("lens", m, C.red, 0.4 + (Math.sin(c.t * 4) > 0 ? 1.2 : 0) * c.on);
}
var blob = (E2, y, x, z, r, a = 0.4, ry = 0.012) => E2.glow(trs(x, y + ry, z, -Math.PI / 2, 0, 0, r), [0, 0, 0], 1, 0, 0.1, 0, a);
var D = {};
D.roof = (E2, c) => {
  E2.put("cube", trs(0, 2.06, -2, 0, 0, 0, 0.3, 0.14, 0.3), C.gold);
  E2.put("rod", rod([-0.24, 2, -2], [0.24, 2, -2], 0.1), C.red);
  for (const [x, z, r, p] of [[-4.6, -5.35, 0.5, 0], [-3.9, -5.35, -0.3, 2], [4.7, -5.38, 0.2, 4]]) {
    const b = Math.max(0, Math.sin(c.t * 1.3 + p)) ** 8 * 0.5, y = 1.02;
    E2.put("ball", trs(x, y, z, 0.25, r, 0, 0.13, 0.12, 0.2), shade(C.lav, 0.55));
    E2.put("ball", trs(x + Math.sin(r) * 0.16, y + 0.17 - b * 0.12, z + Math.cos(r) * 0.16, 0, r, 0, 0.075), shade(C.lav, 0.35));
    E2.put("leaf", trs(x + Math.sin(r) * 0.25, y + 0.16 - b * 0.14, z + Math.cos(r) * 0.25, 0, r, 0, 0.02, 0.02, 0.05), C.gold);
  }
};
D.desk = (E2, c) => {
  const s = S.desk, a = c.t - s.at, [x, , z] = SPOTS.scanner.p, ry = SPOTS.scanner.ry, M = trs(x, 0, z, 0, ry), busy2 = a < 1.1;
  const y = busy2 ? 2.42 + Math.cos(a * 11) * 0.85 : 2.42 + Math.sin(c.t * 1.4) * 0.85;
  E2.put("slab", mul(M, trs(0, y, 0.3, 0, 0, 0, 1.55, 0.05, 0.02)), busy2 ? C.gold : [0.25, 1, 0.8], 1.6);
  E2.glow(mul(M, trs(0, y, 0.33, 0, 0, 0, 1, 0.45, 1)), busy2 ? [1, 0.7, 0.2] : [0.2, 1, 0.8], 0, 0, 0, 0, 0.5);
  if (!busy2 && a < 6) {
    const k = backOut((a - 1.1) * 3) * (1 - smooth(5.4, 6, a));
    if (!s.ok) {
      E2.put("nope", mul(M, trs(0, 2.45, 0.75, 0, 0, -0.14 + Math.sin(c.t * 30) * 0.03 * (a < 1.6 ? 1 : 0), k * 0.9)), C.white, 0.25);
    }
    E2.glow(mul(M, trs(0, 2.4, 0.4, 0, 0, 0, 2.4 * k)), s.ok ? [0.2, 1, 0.5] : [1, 0.12, 0.06], 0, 0, 0, 0, 0.8);
  }
  cctv(E2, c, -4.5, 4.3, -4.9);
};
var TREES = [[-4.1, -3.5, 0.95], [-3, -2.5, 0.9], [-2, -4.2, 1.02], [2, -4.3, 1], [2.9, -2.4, 0.92], [4.1, -3.4, 0.98], [-4.3, -1.2, 0.66], [4.3, -1.3, 0.7], [0.1, -5, 0.95]];
var GROW = /* @__PURE__ */ new Map();
function layout(tree, i) {
  const [bx, bz, sc] = TREES[i], out = [], r = (k) => {
    const v = Math.sin((i + 1) * 91.7 + k * 47.3) * 43758.5;
    return v - Math.floor(v);
  };
  let id = 0;
  const go = (n, p, dir, yaw, L, depth, path) => {
    const e = [p[0] + Math.sin(dir) * Math.cos(yaw) * L, p[1] + Math.cos(dir) * L, p[2] + Math.sin(dir) * Math.sin(yaw) * L * 0.75], rad = 0.12 * sc * 0.72 ** depth + 0.012;
    out.push({ m: rod(p, e, rad), depth, path, e, leaf: n.f === void 0, size: n.size, k: r(id++) });
    if (n.f !== void 0) {
      const q = 0.34 + r(id) * 0.3, w = yaw + 1.1 + r(id + 9) * 1.2, l2 = depth ? L * 0.77 : 0.86 * sc;
      go(n.l, e, dir * 0.72 + q, w, l2, depth + 1, path + "0");
      go(n.r, e, dir * 0.72 + q, w + Math.PI, l2, depth + 1, path + "1");
    }
  };
  go(tree, [bx, 0.05, bz], 0.03, i, 1.15 * sc, 0, "");
  return out;
}
D.forest = (E2, c) => {
  const f = S.forest;
  if (f.model) TREES.forEach((T, i) => {
    let L = GROW.get(i);
    if (!L || L.m !== f.model) GROW.set(i, L = { m: f.model, t: layout(f.model.forest[i], i) });
    const { path } = walk(f.model.forest[i], f.x), lit = path.join(""), g = clamp((c.t - f.born - i * 0.05) / 1.1) * 7, odd = clamp((f.score - 0.5) * 5);
    blob(E2, c.y, T[0], T[1], 0.7 * T[2], 0.45);
    for (const n of L.t) {
      const k = clamp(g - n.depth);
      if (k <= 0) continue;
      const on = lit.startsWith(n.path), h = on ? 1 : 0, col = on ? [mix(0.95, 1, odd), mix(0.75, 0.16, odd), mix(0.22, 0.06, odd)] : [0.2, 0.09, 0.045];
      let m = n.m;
      if (k < 1) {
        m = m.slice();
        m[1] *= k;
        m[5] *= k;
        m[9] *= k;
      }
      E2.put("twig", m, col, h * 0.9 * c.on);
      if (n.leaf && k > 0.9) {
        const s = (0.13 + Math.min(n.size, 9) * 0.022) * TREES[i][2] * (on ? 1.35 + Math.sin(c.t * 6) * 0.12 : 1), v = 0.75 + n.k * 0.5;
        E2.put("leaf", trs(n.e[0], n.e[1], n.e[2], 0, n.k * 6, 0, s * 1.15, s * 0.9, s), on ? col : [0.07 * v, 0.46 * v, 0.16 * v], h * 1.1 * c.on);
        if (on) E2.glow(trs(n.e[0], n.e[1], n.e[2] + 0.1, 0, 0, 0, 0.55), col, 0, 0, 0, 0, 0.55 * c.on);
      }
    }
  });
  for (const s of [-1, 1]) E2.glow(trs(s * 3.2, 2.7, -2.6, 0, 0, 0, 1.9, -2.6, 1), [1, 1, 0.75], 0, 1, 0.55, 1.3, 0.1 * c.on);
  cctv(E2, c, 4.6, 4.5, -4.9);
};
D.payments = (E2, c) => {
  const s = S.pay, [bx, , bz] = SPOTS.button, press = clamp(1 - (c.t - s.press) * 5);
  E2.put("btn", trs(bx, 1.22 - press * 0.12, bz, 0, 0, 0, 1), C.white, press * 0.5);
  s.caps = s.caps.filter((q) => c.t - q.t < 3.4);
  for (const q of s.caps) {
    const a2 = c.t - q.t;
    let p, col = q.dup ? C.cream : C.gold;
    if (a2 < 1.5) p = along(SPOTS.tubeOut, a2 / 1.5);
    else if (!q.dup || a2 < 1.75) continue;
    else if (a2 < 2.35) {
      p = along(SPOTS.tubeDup, (a2 - 1.75) / 0.6);
      col = C.red;
    } else {
      const k = a2 - 2.35;
      p = { at: [SPOTS.bin[0] + q.r * 0.2, Math.max(0.3 + q.r * 0.3, 0.8 - k * k * 6), SPOTS.bin[2]], flat: false };
      col = C.red;
    }
    E2.put("capsule", trs(...p.at, p.flat && p.axis === "z" ? Math.PI / 2 : 0, 0, p.flat && p.axis === "x" ? Math.PI / 2 : 0), col, 0.25);
  }
  const [ix, , iz] = SPOTS.inbox, a = c.t - s.paidAt;
  E2.put("needle", trs(ix, 1.62, iz + 0.56, 0, 0, Math.sin(c.t * 2) * 0.6 - 0.4, 2));
  if (a > 0 && a < 1e6) {
    const k = bounceOut(a * 1.4);
    E2.put("sack", trs(ix, mix(1.7, 1.02, k), iz + 0.86, 0, 0, 0, 0.86));
    if (a < 1.6) E2.glow(trs(ix, 1.2, iz + 1.2, 0, 0, 0, 1.4), [1, 0.75, 0.25], 0, 0, 0, 0, 0.9 * (1 - a / 1.6));
  }
  if (!s.caps.length) {
    const u = c.t * 0.16 % 1.6;
    if (u < 1) {
      const p = along(SPOTS.tubeOut, u);
      E2.put("capsule", trs(...p.at, 0, 0, p.flat ? Math.PI / 2 : 0), C.teal);
    }
  }
  cctv(E2, c, 4.6, 4.4, -3.4);
};
var STACK = [15, 11, 18, 9, 13];
D.counting = (E2, c) => {
  const s = S.count, a = c.t - s.at, stolen = a > 0 && a < 3.2, belt = c.t * (0.55 + c.speed * 2);
  SPOTS.columns.forEach(([x], i) => {
    const n = STACK[i] - (stolen && i === s.col ? 1 : 0);
    for (let j = 0; j < n; j++) E2.put("coin", trs(x + Math.sin(j * 9.1 + i) * 0.03, 1.12 + j * 0.105, SPOTS.colZ + Math.cos(j * 5.3 + i) * 0.03, 0, j, 0, 1.18, 1, 1.18));
    const u = (belt * 0.9 + i * 0.37) % 1, top = 1.12 + STACK[i] * 0.105;
    if (u < 0.85) E2.put("coin", trs(x, mix(4.3, top, u * u * 1.38), SPOTS.colZ, u * 9 * (1 - u), 0, u * 5 * (1 - u), 1.1));
  });
  for (let i = 0; i < 15; i++) {
    const x = 5 - (belt * 1.6 + i * 0.68) % 10.2;
    if (Math.abs(x) < 4.9) E2.put("coin", trs(x, 4.55, SPOTS.colZ, 0, i, 0, 0.95));
  }
  if (stolen) {
    const x = SPOTS.columns[s.col][0], k = clamp(a * 1.6), p = [mix(x, 0.7, k), mix(2.6, 2.6, k) + Math.sin(k * Math.PI) * 0.9, mix(SPOTS.colZ, -1.3, k)], back = smooth(2.2, 3.1, a), q = [mix(p[0], x, back), mix(p[1], 1.12 + STACK[s.col] * 0.105, back) + Math.sin(back * Math.PI) * 1.1, mix(p[2], SPOTS.colZ, back)];
    E2.put("coin", trs(...q, 1.3 * (1 - back), c.t * 6, 0, 1.18), C.white, 0.2);
    E2.glow(trs(x, 2.6, SPOTS.colZ + 0.6, 0, 0, 0, 1, 1.8, 1), [1, 0.12, 0.04], 0, 0, 0, 0, a > 0.35 ? 0.55 + Math.sin(c.t * 18) * 0.35 : 0);
  }
  cctv(E2, c, -4.6, 4.9, -2.4);
};
var DRAWERS = (() => {
  const o = [];
  for (const [cx, cz, ry, w] of SPOTS.cabinets) {
    const M = trs(cx, 0, cz, 0, ry);
    for (let r = 0; r < 20; r++) for (let q = 0; q < 5; q++) {
      const h = Math.sin(o.length * 12.9) * 43758.5, v = h - Math.floor(h);
      o.push({ m: mul(M, trs(-w / 2 + w / 5 * (q + 0.5), 0.1 + (r + 0.5) * 0.248, 0.29, 0, 0, 0, w / 5 * 0.96, 0.236, 0.2)), c: shade([0.1, 0.47, 0.66], (0.78 + v * 0.4) * (0.62 + 0.38 * Math.sin(r / 19 * Math.PI) ** 0.5)), g: 0, n: ry ? [Math.sign(ry), 0, 0] : [0, 0, 1] });
    }
  }
  return o;
})();
var drawerCount = DRAWERS.length;
D.archive = (E2, c) => {
  const s = S.archive, a = c.t - s.at, P2 = s.picks, hop = 0.34, on = P2.length && a < 9;
  if (c.q > 0) for (let i = 0; i < 3; i++) DRAWERS[Math.random() * DRAWERS.length | 0].g = Math.max(DRAWERS[Math.random() * 1900 | 0].g, 0.35);
  DRAWERS.forEach((d, i) => {
    d.g *= 0.94;
    let m = d.m;
    const k = on ? P2.indexOf(i) : -1;
    if (k >= 0 && a > k * hop) {
      d.g = Math.max(d.g, 1.4);
      const o = backOut((a - k * hop) * 3) * (k === P2.length - 1 ? 0.55 : 0.22) * (1 - smooth(8.2, 9, a));
      m = m.slice();
      m[3] += d.n[0] * o;
      m[11] += d.n[2] * o;
    }
    E2.put("drawer", m, d.g > 0.02 ? [mix(d.c[0], 1, Math.min(d.g, 1)), mix(d.c[1], 0.62, Math.min(d.g, 1)), mix(d.c[2], 0.12, Math.min(d.g, 1))] : d.c, d.g * 0.8);
  });
  if (on) for (let k = 1; k < P2.length; k++) {
    const u = clamp((a - (k - 1) * hop) / hop);
    if (u <= 0) break;
    const f = (i) => {
      const d = DRAWERS[P2[i]];
      return [d.m[3] + d.n[0] * 0.5, d.m[7], d.m[11] + d.n[2] * 0.5];
    }, A = f(k - 1), B = f(k);
    E2.put("rod", rod(A, A.map((v, i) => mix(v, B[i], u)), 0.03), [1, 0.5, 0.08], 2.2 * (1 - smooth(8.2, 9, a)));
  }
  if (on && a > P2.length * hop) {
    const d = DRAWERS[P2[P2.length - 1]], k = backOut((a - P2.length * hop) * 1.7), e = 1 - smooth(8.2, 9, a);
    E2.put("card", trs(mix(d.m[3], 1.75, k), mix(d.m[7], 2.5, k), mix(d.m[11], -1, k), 0, Math.sin(c.t) * 0.12 - 0.2, 0.06, 1.7 * e * clamp(k)), s.none ? C.pink : C.white, 0.15);
  }
  cctv(E2, c, -4.4, 4.9, -1);
};
function bot(E2, c, x, z, ry, tint, hands, o = {}) {
  const t = c.t + x * 3, y = 1.05 + (o.y ?? 0) + Math.sin(t * 2.2) * 0.02, M = trs(x, y, z, 0, ry);
  E2.put("bot", M, tint);
  const H2 = mul(M, trs(0, 0.36, 0, (o.nod ?? 0) + Math.sin(t * 1.7) * 0.05, Math.sin(t * 0.7) * 0.25 + (o.turn ?? 0)));
  E2.put("bothead", H2, tint);
  const b = t * 0.27 % 1 > 0.96 ? 0.1 : 1;
  for (const s of [-1, 1]) E2.put("boteye", mul(H2, trs(s * 0.15, 0.29, 0.32, 0, 0, 0, 0.12, 0.17 * b, 0.1)), o.eye ?? [0.4, 1, 0.8], 0.8);
  hands.forEach((h, i) => {
    const s = i ? 1 : -1, a = [s * 0.4, 0.12, 0.1], e = [(a[0] + h[0]) / 2 + s * 0.14, (a[1] + h[1]) / 2 - 0.2, (a[2] + h[2]) / 2];
    E2.put("rod", mul(M, rod(a, e, 0.055)), C.ink);
    E2.put("rod", mul(M, rod(e, h, 0.05)), C.ink);
    E2.put("claw", mul(M, trs(...h)), C.white);
  });
  blob(E2, c.y, x, z, 0.6, 0.35);
  return M;
}
D.night = (E2, c) => {
  const t = c.t, s = S.night, a = t - s.at, [gx, , gz] = SPOTS.gate, tap = (k) => Math.max(0, Math.sin(t * 9 + k)) * 0.07;
  bot(E2, c, -3.05, -3.35, Math.PI - 0.1, C.lav, [[-0.24, 0.06 + tap(0), 0.55], [0.24, 0.06 + tap(2), 0.55]], { turn: 0.5 });
  const g = Math.sin(t * 0.9);
  let M = bot(E2, c, -3.1, -1.15, -0.9, C.pink, [[-0.3, -0.1, 0.4], [0.1 + g * 0.14, 0.34, 0.62]], { nod: 0.2, eye: C.gold });
  E2.put("glass", mul(M, trs(0.1 + g * 0.14, 0.72, 0.62, 0, 0, 0.1)));
  const w = Math.floor(t * 0.7) % 4, u = t * 0.7 % 1;
  bot(E2, c, 4.15, -3.45, Math.PI + 0.3, C.gold, [[-0.2, 0.2 + u * 0.3, 0.55], [0.25, 0.2 + u * 0.3, 0.55]], { turn: -0.6, eye: [1, 0.5, 0.2] });
  const hit = a > 1.15 && a < 1.5 ? 1 - Math.abs((a - 1.3) / 0.2) : 0, live = a < 5;
  M = bot(E2, c, gx + 0.35, gz - 1.05, 0, [0.35, 0.85, 0.62], [[-0.35, 0.1, 0.35], [0.12, 0.72 - clamp(hit) * 0.75, 0.86]], { y: 0.12, eye: live && a > 1.15 && !s.ok ? [1, 0.1, 0.05] : [1, 0.95, 0.4] });
  E2.put("stamp", mul(M, trs(0.12, 0.1 - clamp(hit) * 0.75, 0.88)));
  const card = (x, y, z, rz, col, gl = 0) => E2.put("card", trs(x, y, z, -1.35, 0, rz, 0.92), col, gl);
  if (live) {
    const x = a < 1 ? mix(gx - 1.7, gx + 0.38, smooth(0, 1, a)) : gx + 0.38;
    if (a < 1.5) card(x, 0.76, gz + 0.22, 0, C.white);
    else if (s.ok) card(mix(gx + 0.38, gx + 1.9, smooth(1.5, 2.6, a)), 0.76 - smooth(2.4, 2.9, a) * 0.8, gz + 0.22, 0, C.green, 0.25);
    else {
      const k = a - 1.5;
      card(gx + 0.38 - k * 1.6, Math.max(0.12, 0.76 + k * 3.2 - k * k * 6), gz + 0.22 + k * 0.7, k * 5 * (k < 0.75 ? 1 : 0.75 / k), C.red, 0.3);
    }
    if (a > 1.2 && a < 2.6) E2.glow(trs(gx + 0.38, 1.1, gz + 0.8, 0, 0, 0, 1.5), s.ok ? [0.2, 1, 0.4] : [1, 0.1, 0.05], 0, 0, 0, 0, 0.8 * (1 - (a - 1.2) / 1.4));
  } else {
    const k = t * 0.22 % 1;
    card(mix(gx - 1.7, gx + 1.7, k), 0.76, gz + 0.22, 0, k > 0.62 ? shade(C.green, 1.2) : C.white);
  }
  cctv(E2, c, 4.6, 4.6, -4.9);
};
var HUES = [C.orange, C.teal, C.cream, [0.75, 0.12, 0.05], [0.12, 0.35, 0.28]];
D.engine = (E2, c) => {
  const s = S.engine, a = c.t - s.gone, b = c.t - s.back, P2 = SPOTS.containers, Z = SPOTS.craneZ, [tx2, ty2, tz] = P2[s.i];
  let cx = Math.sin(c.t * 0.35) * 3.4, drop = 0.7, held = null;
  P2.forEach(([x, y, z], i) => {
    const col = HUES[(i * 3 + (i / 5 | 0)) % 5];
    if (i === s.i && a < 60 && b < 0) {
      if (a < 1.1) E2.put("box", trs(x + a * 0.5, Math.max(0.05, y - a * a * 5), z + a * 2.6, -a * 1.6, a * 0.4, a * 0.7), shade(col, 1 - a * 0.4));
      return;
    }
    E2.put("box", trs(x, y, z, 0, 0, i === s.i && b > 0 && b < 0.4 ? Math.sin(b * 30) * 0.03 * (1 - b / 0.4) : 0), col, i === s.i && b > 0 && b < 1.2 ? 0.7 * (1 - b / 1.2) : 0);
  });
  if (a < 60 && b < 0) {
    const k = smooth(0.25, 0.8, a), l = smooth(0.8, 1.7, a);
    cx = mix(cx, tx2, k);
    drop = mix(0.7, 4.7 - ty2 - 0.96, l);
    held = HUES[(s.i * 3 + (s.i / 5 | 0)) % 5];
    if (a > 1.75) {
      s.back = c.t;
      s.took = a;
      s.done?.(a);
    }
  }
  const zz = held ? mix(Z, tz, smooth(0.8, 1.6, a)) : Z, gy = 4.66 - drop;
  E2.put("crane", trs(cx, 4.55, Z));
  for (const q of [-0.22, 0.22]) E2.put("rod", rod([cx + q, 4.6, Z], [cx + q, gy + 0.1, zz], 0.022), C.ink);
  E2.put("grab", trs(cx, gy, zz));
  if (held && a > 0.3) E2.put("box", trs(cx, gy - 0.98, zz), held, 0.15);
  const [hx, , hz] = SPOTS.helm;
  E2.put("helm", trs(hx, 1.62, hz + 0.16, 0, -0.35, Math.sin(c.t * 0.5) * 0.7 + (a < 2 ? a * 3 : 0)));
  const K2 = trs(-3, 0, -1.6, 0, 0.3);
  [0.5, 0.9, 0.3].forEach((v, i) => E2.put("needle", mul(K2, trs(-0.58 + i * 0.58, 1.255, 0.075, -0.55, 0, 1.6 - 2.6 * v + Math.sin(c.t * (2 + i)) * 0.14 - (a < 1.7 ? Math.sin(a * 20) * 0.5 : 0)))));
  if (a < 1.6 && b < 0) E2.glow(trs(tx2, ty2 + 0.5, tz + 0.9, 0, 0, 0, 1.6), [1, 0.15, 0.04], 0, 0, 0, 0, 0.6 + Math.sin(c.t * 20) * 0.3);
  cctv(E2, c, -4.4, 4.2, -2.4);
};
D.evidence = (E2, c) => {
  const s = S.evidence;
  SPOTS.exhibits.forEach(([part, x, y], i) => {
    const k = s.lift[i] = mix(s.lift[i], s.on === i ? 1 : 0, 0.12);
    E2.put(part, trs(x, y + k * 0.12, -4.75 + k * 0.7, 0, Math.sin(c.t * 1.4) * 0.5 * k - 0.1, 0, 1.12 + k * 0.22), C.white, k * 0.22);
    if (k > 0.02) {
      E2.glow(trs(x, y + 0.55, -4.95, 0, 0, 0, 1.25), [1, 0.85, 0.5], 0, 0, 0, 0, 0.55 * k);
    }
  });
  E2.glow(trs(-3.2, 2.2, -1.7, 0, 0, 0, 1.2, -1.5, 1), [1, 0.85, 0.55], 0, 1, 0.32, 1.2, 0.18);
  cctv(E2, c, 4.6, 4.9, -2.2);
};
D.vault = (E2, c) => {
  const v = S.vault, [x, y, z] = SPOTS.door, o = v.open = c.still ? 1 : smooth(0.02, 0.6, c.q), turn = smooth(0, 0.28, c.q) * 7, M = trs(x - 2.3, y, z + 0.32, 0, -o * 2.05);
  if (o < 0.999 || true) {
    E2.put("door", M);
    E2.put("wheel", mul(M, trs(2.3, 0, 0.22, 0, 0, turn)));
  }
  const r = c.still ? 1 : smooth(0.5, 0.92, c.q), ry = Math.PI * (1 - r) - 0.12, K2 = trs(x, 0.39, -4.3, 0, ry);
  E2.put("chair", K2);
  const wave = r > 0.98 ? Math.sin(c.t * 7) * 0.16 : 0, pose = { t: 0, h: [[-0.42, -0.2, 0.62], r > 0.9 ? [0.78, 0.62 + wave * 0.4, 0.36] : [0.42, -0.2, 0.62]], f: [[-0.26, -0.72, 0.86], [0.26, -0.72, 0.86]] };
  person(E2, { who: "host", x: 0, y: 0, z: 0, yaw: 0, pose, t: c.t, look: c.look, hand: "palm", sleeve: [0.013, 0.27, 0.42], legs: [0.02, 0.03, 0.06], s: 1, still: true, at: mul(K2, trs(0, 1.32, 0.02)) });
  E2.put("laptop", mul(K2, trs(-0.1, 0.98, 0.62, 0, Math.PI, 0)));
  E2.glow(trs(x, 2.6, -3, 0, 0, 0, 3.4), [1, 0.72, 0.25], 0, 0, 0, 0, 0.3 * o);
  cctv(E2, c, -4.5, 5, -2.2);
};
var drawFloor = (E2, id, c) => D[id]?.(E2, c);

// src/lib/behaviour.js
function watch() {
  const rows = [], now = { x: null, y: null, dist: 0, turn: 0, scroll: 0, flips: 0, ang: null, dir: 0, sy: window.scrollY }, recent = [];
  addEventListener("pointermove", (e) => {
    if (now.x !== null) {
      const dx = e.clientX - now.x, dy = e.clientY - now.y, d = Math.hypot(dx, dy);
      if (d > 2) {
        const a = Math.atan2(dy, dx);
        if (now.ang !== null) {
          let t = Math.abs(a - now.ang);
          if (t > Math.PI) t = 2 * Math.PI - t;
          now.turn += t;
          if (t > 2.2) now.flips++;
        }
        now.ang = a;
        now.dist += d;
      }
    }
    now.x = e.clientX;
    now.y = e.clientY;
  }, { passive: true });
  addEventListener("scroll", () => {
    const d = window.scrollY - now.sy;
    now.sy = window.scrollY;
    now.scroll += Math.abs(d);
    const s = Math.sign(d);
    if (s && now.dir && s !== now.dir) now.flips++;
    if (s) now.dir = s;
  }, { passive: true });
  const api = {
    rows,
    own: 0,
    boost: 0,
    tick() {
      const b = api.boost;
      if (b) api.boost = Math.max(0, b - 1);
      const v = [Math.log1p((now.dist + b * 90) / 12), Math.min(6, now.turn + b * 0.7), Math.log1p((now.scroll + b * 25) / 12), Math.min(5, now.flips + (b ? 2 : 0))];
      now.dist = now.turn = now.scroll = now.flips = 0;
      recent.push(v);
      if (recent.length > 4) recent.shift();
      if (!b && v.some((q) => q > 0)) {
        rows.push(v);
        api.own++;
        if (rows.length > 512) rows.shift();
      }
      return recent.reduce((m, r) => m.map((q, i) => q + r[i] / recent.length), [0, 0, 0, 0]);
    }
  };
  return api;
}
function typical(n, rnd = Math.random) {
  const g = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd()), out = [];
  for (let i = 0; i < n; i++) {
    const still = rnd() < 0.3, sc = rnd() < 0.45;
    out.push([still ? 0 : Math.max(0, 1.3 + g() * 0.6), still ? 0 : Math.max(0, 0.45 + g() * 0.35), sc ? Math.max(0, 1.9 + g() * 0.6) : 0, rnd() < 0.06 ? 1 : 0]);
  }
  return out;
}

// src/lib/ask.js
var FACTS = [
  ["who is aryan about introduce yourself summary name", "Aryan Shrivastav, an AI engineer in Pune who ships production fintech systems.", "SELECT name, role, city FROM people WHERE id = 1"],
  ["study studied college university degree education school nit goa gpa grade btech graduate", "B.Tech in Computer Science and Engineering at NIT Goa, 2020 to 2024. GPA 8.93 out of 10.", "SELECT school, degree, gpa FROM education"],
  ["work job company employer current role title position winjit doing now", "Project Engineer (SDE-2) and AI Initiative Lead at Winjit Technologies. Joined June 2024, promoted April 2026.", "SELECT title, company, since FROM jobs WHERE until IS NULL"],
  ["experience years long career history seniority", "2.5+ years building production systems since June 2024, after two internships.", "SELECT sum(years) FROM jobs"],
  ["won win wins winner winning hackathon hackathons prize award awards first place hackai iit bombay travel assistant achievement anything", "Yes. First of 500+ teams at HackAI, IIT Bombay Techfest, in December 2023, with an AI travel assistant.", "SELECT event, place FROM contests ORDER BY place LIMIT 1"],
  ["ctf capture flag security cybersecurity hack hacker hacking contest vapt", "First place in a 14-hour Capture the Flag contest at Goa College of Engineering in April 2024. At work, WinSec checks code before every push.", "SELECT event, place FROM contests WHERE kind = 'security'"],
  ["icpc leetcode competitive programming algorithm algorithms data structures dsa coding rating knight problems", "ICPC Asia Amritapuri regionalist, top 228 of 3,368 teams. LeetCode Knight, rated 1909, 600+ problems solved.", "SELECT site, rating, solved FROM practice"],
  ["hackrx recommendation graph recommender bajaj products janusgraph", "Top 36 of 4,000+ teams at HackRx 4.0, with a graph recommendation engine over 500K+ products.", "SELECT project, teams FROM contests WHERE event = 'HackRx 4.0'"],
  ["ai ml machine learning llm llms genai generative rag agent agents agentic mcp claude prompt model models", "LLM orchestration with Claude Code and MCP, agentic workflows, RAG, pgvector, scikit-learn and PyTorch. In production: a fraud model, a natural-language query engine and a suite of coding agents.", "SELECT skill FROM skills JOIN projects USING (skill_id) WHERE area = 'ai'"],
  ["java spring boot backend microservices api rest service", "Java and Spring Boot are the daily tools: microservices across 4 enterprise fintech and banking platforms with 10,000+ concurrent users.", "SELECT stack, users FROM platforms WHERE stack ~ 'spring'"],
  ["kubernetes docker aws cloud devops cicd pipeline terraform infrastructure linux nginx jenkins deploy deployment k8s", "Yes. 15+ containerised services on Docker, Kubernetes, Nginx and AWS. Deployment lead time down 40%, recovery time down 35%.", "SELECT service, status FROM containers"],
  ["kafka redis streaming events queue cache realtime analytics", "Kafka at 10,000+ events a minute with Redis caching on a planning and analytics platform. Analytical queries ran 70% faster.", "SELECT avg(events_per_min) FROM streams"],
  ["fraud detection isolation forest anomaly attestation liveness spoof", "Device attestation and liveness checks that block 98% of automated and spoofed attempts, plus an Isolation Forest that scores behaviour beside MFA.", "SELECT layer, blocked FROM defences"],
  ["loan loans lending micro disbursement payout payments payment card fintech money", "Student loans of $35 to $500, paid out in under 5 minutes. It used to take 2 days.", "SELECT before, after FROM payouts WHERE product = 'micro loan'"],
  ["mobile banking app android ios react native flutter bank", "He leads full-stack architecture for a regional bank's mobile app: 50,000+ users, React Native in front, a Spring Boot BFF behind.", "SELECT app, users FROM platforms WHERE kind = 'mobile'"],
  ["frontend react angular nextjs next javascript ui web gfial", "React, React Native, Angular and Next.js. His first internship, at GFIAL in 2022, was frontend.", "SELECT skill FROM skills WHERE area = 'frontend'"],
  ["research intern internship bits pilani spatial cognition paper", "Research intern at BITS Pilani, Goa campus, June to July 2023, studying spatial cognition to automate industrial processes.", "SELECT topic, lab FROM research"],
  ["malware gan gans diffusion pytorch adversarial antivirus final year deep learning", "His final-year project used GANs and diffusion models to mutate malware samples, stress-testing antivirus detection so it can be hardened.", "SELECT project FROM projects WHERE stack ~ 'pytorch'"],
  ["where live based location city pune relocate relocation remote hybrid onsite india move", "Pune, India. Open to on-site, hybrid or remote work across India.", "SELECT city, open_to FROM people WHERE id = 1"],
  ["hire hiring available open looking opportunity opportunities vacancy join recruit notice", "Yes, he is open to AI/ML engineer roles. The vault has his email.", "SELECT open_to_work FROM people WHERE id = 1"],
  ["contact email reach linkedin github message talk", "Email, LinkedIn and GitHub are in the vault, two floors under the street.", "SELECT channel FROM contacts"],
  ["speak spoken human hindi english konkani marathi languages", "English and Hindi fluently, proficient Konkani, and beginner Marathi.", "SELECT language, level FROM languages"],
  ["programming language languages code python typescript c++ sql know", "Java, TypeScript, Python, SQL, JavaScript, C and C++.", "SELECT skill FROM skills WHERE area = 'language'"],
  ["game games fun hobby side project roboslayer hover pointer gesture opencv", "RoboSlayer, an action RPG written in C, and Hover Pointer, which moves the mouse with finger gestures. Both from 2022.", "SELECT name, year FROM side_projects ORDER BY year"],
  ["extra miler recognition colleague performance promotion promoted", "Two Extra Miler Awards in 2025 for production stability and CI/CD, then a promotion in April 2026.", "SELECT award, year FROM recognition"],
  ["lead leader leadership team manage mentor initiative adoption", "AI Initiative Lead: he brought Claude Code, custom MCP servers and agentic VS Code extensions to the whole company. Delivery velocity rose 25%.", "SELECT initiative, effect FROM leadership"],
  ["test testing tdd junit quality latency performance fast speed monitoring", "JUnit, TDD and p99 latency alerts. The lending API averages under 120 ms.", "SELECT p99, avg_ms FROM latency"],
  ["database databases postgres postgresql sql tables schema query foreign keys", "PostgreSQL daily, and a query engine that reads 19 databases and 1,900+ tables with no foreign keys between them.", "SELECT count(*) FROM information_schema.tables"],
  ["salary pay ctc expected compensation package lpa", "That drawer is locked. Email him and ask.", "SELECT expected_ctc FROM people -- permission denied"],
  ["phone number whatsapp call mobile number", "Not on file here. Email works best.", "SELECT phone FROM people -- 0 rows"],
  ["rob steal cash vault code combination password pin gold", "Nice try. That request has been logged.", "SELECT combination FROM vault -- nice try"]
];
var STOP = new Set("a an the is are was were be do does did has have had he his him she her they i you your my me of in on at to for with and or what which how can could would will about any it this that there who tell give".split(" "));
var words = (s) => s.toLowerCase().replace(/[^a-z0-9+# ]+/g, " ").split(/\s+/).filter((w) => w && !STOP.has(w));
var grams = (w) => {
  const p = `^${w}$`, o = [];
  for (let i = 0; i < p.length - 2; i++) o.push(p.slice(i, i + 3));
  return o;
};
var vec = (s, extra = "") => {
  const m = /* @__PURE__ */ new Map(), add = (k, v) => m.set(k, (m.get(k) ?? 0) + v);
  for (const w of words(s)) {
    add(w, w === "experience" ? 0.8 : 3);
    for (const g of grams(w)) add(g, 0.6);
  }
  for (const w of words(extra)) add(w, 0.5);
  return m;
};
var docs = FACTS.map(([k, a]) => vec(k, a));
var df = /* @__PURE__ */ new Map();
for (const d of docs) for (const k of d.keys()) df.set(k, (df.get(k) ?? 0) + 1);
var idf = (k) => Math.log(1 + docs.length / (df.get(k) ?? 0.5));
var norm = (d) => Math.sqrt([...d].reduce((s, [k, v]) => s + (v * idf(k)) ** 2, 0));
var len = docs.map(norm);
var vocab = [...new Set(FACTS.flatMap(([k]) => words(k)))].map((w) => [w, new Set(grams(w))]);
var fix = (w) => {
  if (df.has(w) || w.length < 4) return w;
  const g = grams(w);
  let b = 0.42, o = w;
  for (const [v, s] of vocab) {
    const n = g.filter((x) => s.has(x)).length, j = n / (g.length + s.size - n);
    if (j > b) {
      b = j;
      o = v;
    }
  }
  return o;
};
var LIMIT = 0.8;
function ask(question) {
  const q = vec(words(question).map(fix).join(" ") || (question.trim() ? "about yourself" : ""));
  if (!q.size) return null;
  let best = -1, top = 0, miss = 0;
  for (const k of [...q.keys()]) if (!df.has(k)) {
    if (k.length !== 3) miss++;
    q.delete(k);
  }
  const n = norm(q) * (1 + miss * 0.12) || 1;
  docs.forEach((d, i) => {
    let s = 0;
    for (const [k, v] of q) if (d.has(k)) s += v * d.get(k) * idf(k) ** 2;
    s /= n * len[i] ** 0.6;
    if (s > top) {
      top = s;
      best = i;
    }
  });
  return top > LIMIT ? { answer: FACTS[best][1], sql: FACTS[best][2], id: best, top } : { answer: "Nothing filed under that. Try his studies, wins, skills or current job.", sql: null, id: -1, top };
}

// src/lib/winsec.js
var RULES = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY/, "Private key in the code"],
  [/\bAKIA[0-9A-Z]{8,}/, "AWS access key in the code"],
  [/(pass(word|wd)?|pwd|secret|api[_-]?key|token)\w*\s*[:=]+\s*["'`][^"'`\s]{2,}/i, "Hard-coded secret"],
  [/\b(select|insert|update|delete)\b[^;]*(["'`]\s*\+|\+\s*["'`]|\$\{|%s|f["'])/i, "SQL glued together from input"],
  [/\b(eval|exec|execSync|system|popen)\s*\(/, "Runs whatever it is given"],
  [/innerHTML\s*=|dangerouslySetInnerHTML|document\.write\(/, "Unescaped HTML, open to XSS"],
  [/verify\s*=\s*False|rejectUnauthorized\s*:\s*false|TrustAll|InsecureSkipVerify/i, "TLS checks switched off"],
  [/\b(md5|sha1)\b/i, "Weak hash"],
  [/chmod\s+777|rm\s+-rf\s+\//, "Dangerous shell command"],
  [/["'`]http:\/\/(?!localhost|127\.)/i, "Plain HTTP call"]
];
var inspect = (line) => {
  for (const [re, why] of RULES) if (re.test(line)) return { ok: false, why };
  return { ok: true, why: line.trim() ? "Clean" : "Nothing to push" };
};

// src/demos.js
var $ = (q, e = document) => e.querySelector(q);
var $$ = (q, e = document) => [...e.querySelectorAll(q)];
function initDemos({ st: st2, S: S2, mail: mail2, wake, act }) {
  const log = { t0: performance.now(), no: 0, yes: 0, peak: 0, sent: 0, paid: 0, dup: 0, coins: 0, boxes: 0, caught: 0, pushed: 0 }, spots2 = [], say = (box, text) => {
    $(".say", box).textContent = text;
  }, T = () => st2.clock, spot = (o) => spots2.push({ ...o, key: o.floor + spots2.length });
  {
    const box = $("#d-desk"), LINES = { emulator: "NOPE. That is a laptop doing an impression of a phone.", clone: "NOPE. That app was not signed by us. Nice icon, though.", photo: "NOPE. Photos do not blink. We checked.", real: "Real phone, real face. Welcome in. Please don\u2019t rob us." }, btns = $$("button", box);
    let turn = 0;
    const run = (k) => {
      const ok = k === "real";
      S2.desk.at = T();
      S2.desk.ok = ok;
      ok ? log.yes++ : log.no++;
      btns.forEach((b) => b.setAttribute("aria-pressed", b.dataset.k === k));
      say(box, "Checking the device, then the face\u2026");
      wake(7);
      act("phone", 0, 1.2);
      clearTimeout(run.t);
      run.t = setTimeout(() => {
        say(box, LINES[k]);
        act(ok ? "stand" : "shrug", ok ? 0 : 1, 2.2);
      }, 1100);
    };
    btns.forEach((b) => b.addEventListener("click", () => run(b.dataset.k)));
    spot({ floor: "desk", p: [2.85, 2.4, -2.8], r: 1.5, tip: "Try a disguise", run: () => run(["photo", "emulator", "clone"][turn++ % 3]) });
  }
  const bee = watch();
  {
    const box = $("#d-forest"), num = $("#score"), bar = $(".meter i i", box), note = $("#trained");
    let model = null, shown = 0.4, mood = "", since = 0;
    const learn = () => {
      const need = Math.max(24, 160 - bee.own), rows2 = [...bee.rows, ...typical(need)];
      model = train(rows2, { trees: 64, sample: 64 });
      S2.forest.model = model;
      S2.forest.born = T();
      note.textContent = `Trained just now, in this tab, on ${bee.own} of your movements and ${need} typical ones. Nothing is stored or sent.`;
      wake(3);
    };
    const suspicious = () => {
      bee.boost = 26;
      wake(5);
      act("shrug", 1, 2.4);
    };
    $("button", box).addEventListener("click", suspicious);
    spot({ floor: "forest", p: [-3, 2.3, -2.5], r: 1.5, tip: "Your path is the lit one", run: suspicious });
    setInterval(() => {
      if (document.hidden) return;
      const x = bee.tick(), on = Math.round(st2.s) === 2;
      if (on && !model) learn();
      if (!model) return;
      const v = score(model, x);
      shown += (v - shown) * 0.35;
      S2.forest.x = x;
      S2.forest.score = shown;
      log.peak = Math.max(log.peak, shown);
      if (!on) return;
      num.textContent = shown.toFixed(2);
      bar.style.transform = `scaleX(${shown.toFixed(3)})`;
      const m = shown > 0.62 ? "odd" : shown > 0.54 ? "jumpy" : "calm";
      if (m !== mood && performance.now() - since > 900) {
        mood = m;
        since = performance.now();
        box.classList.toggle("odd", m === "odd");
        say(box, { calm: "Moving like a person so far.", jumpy: "A little jumpy. The trees are leaning in.", odd: "People do not move like that. You have been flagged." }[m]);
      }
    }, 100);
    spots2.learn = learn;
  }
  {
    const box = $("#d-pay"), P2 = S2.pay;
    let key = 1, paidKey = 0;
    const show = () => {
      $("#p-sent").textContent = log.sent;
      $("#p-paid").textContent = log.paid;
      $("#p-dup").textContent = log.dup;
    };
    const run = () => {
      const dup = paidKey === key;
      log.sent++;
      if (dup) log.dup++;
      else {
        log.paid++;
        paidKey = key;
        setTimeout(() => {
          P2.paidAt = T();
        }, 1500);
      }
      P2.press = T();
      if (P2.caps.length < 40) P2.caps.push({ t: T(), dup, r: Math.random() * 2 - 1 });
      show();
      wake(4);
      say(box, dup ? ["Same key. Already paid. Into the bin.", "Still the same key. Still \u20B9100.", "The machine remembers you.", "You can stop now.", "Your thumb must be tired."][Math.min(4, Math.floor(log.dup / 2))] : `Request ${log.sent} carries a new key. \u20B9100, coming up.`);
      if (dup) act("reach", 0.4, 0.8);
    };
    $("[data-k=go]", box).addEventListener("click", run);
    $("[data-k=new]", box).addEventListener("click", () => {
      if (paidKey === key) key++;
      say(box, "Fresh key. The next press will pay, once.");
    });
    spot({ floor: "payments", p: [2.5, 1, -1.9], r: 0.95, tip: "Withdraw \u20B9100", run });
  }
  {
    const box = $("#d-count"), names = SPOTS.columns.map((c) => c[1]), run = (i) => {
      if (T() - S2.count.at < 3) return;
      S2.count.col = i ?? Math.floor(Math.random() * 5);
      S2.count.at = T();
      log.coins++;
      const n = names[S2.count.col], seen = 6 + Math.floor(Math.random() * 30);
      wake(5);
      act("reach", 0, 1.4);
      say(box, "Got one. Easy.");
      setTimeout(() => {
        say(box, `${n} is \u20B91 short. Noticed after ${seen} events. Put it back.`);
        act("shrug", 1, 1.8);
      }, 1300);
    };
    $("button", box).addEventListener("click", () => run());
    SPOTS.columns.forEach(([x], i) => spot({ floor: "counting", p: [x, 2.3, SPOTS.colZ], r: 0.85, tip: `Take one from ${names[i]}`, run: () => run(i) }));
  }
  {
    const box = $("#d-ask"), input = $("#ask"), sql = $(".sql", box), hash = (s, k) => {
      let h = 2166136261 ^ k;
      for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
      return (h >>> 0) % drawerCount;
    };
    const run = (q) => {
      const r = ask(q);
      if (!r) {
        say(box, "Ask in a few words, like \u201Chis best project\u201D.");
        return;
      }
      const found = r.id !== void 0 && r.id !== null && r.id !== -1, seed = found ? String(r.id) : q;
      S2.archive.picks = [0, 1, 2, 3, 4].map((k) => k < 4 ? hash(q, k + 7) : hash(seed, 99));
      S2.archive.none = !found;
      S2.archive.at = T();
      wake(10);
      act("reach", 0, 1.6);
      say(box, r.answer);
      sql.hidden = !r.sql;
      sql.textContent = r.sql ?? "";
    };
    box.addEventListener("submit", (e) => {
      e.preventDefault();
      run(input.value.trim() || input.placeholder);
    });
    $$(".chips button", box).forEach((b) => b.addEventListener("click", () => {
      input.value = b.textContent;
      run(b.textContent);
    }));
    const qs = ["Has he won anything?", "What is his biggest project?", "Which languages does he know?", "What does he do with AI?"];
    let n = 0;
    for (const [x, y] of [[-2.6, 3.4], [2.6, 3.4], [-1, 4], [1.2, 4]]) spot({ floor: "archive", p: [x, y, -5], r: 1.4, tip: "Open a drawer", run: () => {
      const q = qs[n++ % qs.length];
      input.value = q;
      run(q);
    } });
  }
  {
    const box = $("#d-push"), input = $("#line"), run = () => {
      const r = inspect(input.value);
      S2.night.at = T();
      S2.night.ok = r.ok;
      r.ok ? log.pushed++ : log.caught++;
      wake(6);
      say(box, "WinSec is reading it\u2026");
      clearTimeout(run.t);
      run.t = setTimeout(() => {
        say(box, r.ok ? input.value.trim() ? "Clean. Off it goes." : "Nothing to push. Suspicious, but allowed." : `Stopped at the gate. ${r.why}.`);
        if (!r.ok) act("shrug", 1, 1.8);
      }, 1300);
    };
    box.addEventListener("submit", (e) => {
      e.preventDefault();
      run();
    });
    $$(".chips button", box).forEach((b) => b.addEventListener("click", () => {
      input.value = b.dataset.l;
      run();
    }));
    spot({ floor: "night", p: [3, 1.4, -1.6], r: 1.4, tip: "Push it", run });
  }
  {
    const box = $("#d-engine"), G2 = S2.engine, run = (i) => {
      if (T() - G2.gone < 2.2 && T() - G2.back < 0) return;
      G2.i = i ?? Math.floor(Math.random() * 15);
      G2.gone = T();
      G2.back = 1e9;
      log.boxes++;
      const t0 = performance.now();
      say(box, "14 of 15 running. Crane on its way.");
      wake(4);
      act("reach", 0.7, 1.2);
      G2.done = () => say(box, `15 of 15 running. Replaced in ${((performance.now() - t0) / 1e3).toFixed(1)} seconds.`);
    };
    G2.back = 1e9 * 0 - 9;
    $("button", box).addEventListener("click", () => run());
    SPOTS.containers.forEach(([x, y, z], i) => spot({ floor: "engine", p: [x, y + 0.5, z + 0.6], r: 0.85, tip: "Knock this one out", run: () => run(i) }));
  }
  const rows = $$("#d-shelf li");
  let held = -1, lit = -1;
  const light = (i) => {
    if (i === lit) return;
    lit = i;
    S2.evidence.on = i;
    rows.forEach((r, k) => r.classList.toggle("on", k === i));
  };
  rows.forEach((r, i) => {
    r.addEventListener("pointerenter", () => {
      held = i;
      light(i);
      wake(1.5);
    });
    r.addEventListener("pointerleave", () => {
      held = -1;
    });
  });
  SPOTS.exhibits.forEach(([, x, y], i) => spot({ floor: "evidence", p: [x, y + 0.5, -4.6], r: 0.8, tip: null, over: (on) => {
    held = on ? i : -1;
    if (on) light(i);
    wake(1.5);
  } }));
  setInterval(() => {
    if (Math.round(st2.s) === 8 && held < 0) light(st2.q > 0.02 ? Math.min(9, Math.floor(st2.q * 10.4)) : -1);
    if (Math.round(st2.s) === 9) report();
  }, 120);
  const rep = $("#d-report"), dl = $("dl", rep), lines = () => {
    const sec = Math.round((performance.now() - log.t0) / 1e3), out = [["Time inside", `${Math.floor(sec / 60)} min ${sec % 60} s`]];
    if (log.no + log.yes) out.push(["Disguises rejected", `${log.no} of ${log.no + log.yes}`]);
    if (log.peak) out.push(["Highest anomaly score", log.peak.toFixed(2)]);
    if (log.sent) out.push(["Withdrawals", `${log.sent} sent, ${log.paid} paid`]);
    if (log.coins) out.push(["Coins returned", log.coins]);
    if (log.caught + log.pushed) out.push(["Pushes stopped", `${log.caught} of ${log.caught + log.pushed}`]);
    if (log.boxes) out.push(["Containers replaced", log.boxes]);
    out.push(["Cash still in your bag", "\u20B90"]);
    return out;
  };
  let sig = "";
  const report = () => {
    const l = lines(), k = JSON.stringify(l.slice(1));
    if (k === sig) {
      dl.children[1].textContent = l[0][1];
      return;
    }
    sig = k;
    rep.hidden = false;
    dl.replaceChildren(...l.flatMap(([a, b]) => {
      const t = document.createElement("dt"), d = document.createElement("dd");
      t.textContent = a;
      d.textContent = b;
      return [t, d];
    }));
  };
  $("button", rep).addEventListener("click", async (e) => {
    const text = "I tried to rob Aryan Shrivastav\u2019s bank.\n" + lines().map(([a, b]) => `${a}: ${b}`).join("\n") + "\nhttps://aryanshr.github.io/";
    try {
      await navigator.clipboard.writeText(text);
      e.target.textContent = "Copied";
    } catch {
      e.target.textContent = "Could not copy";
    }
    setTimeout(() => {
      e.target.textContent = "Copy my report";
    }, 1800);
  });
  return { spots: spots2, log, enter(id) {
    if (id === "forest") spots2.learn();
    if (id === "vault") report();
  } };
}

// src/app.js
var root = document.documentElement;
var $2 = (q, e = document) => e.querySelector(q);
var $$2 = (q, e = document) => [...e.querySelectorAll(q)];
var query = new URLSearchParams(location.search);
var cv = $2("#stage");
var secs = $$2(".floor");
var panels = secs.map((s) => $2(".panel", s));
var links = $$2("#lift a");
var wide = matchMedia("(min-width: 900px)");
var calm = matchMedia("(prefers-reduced-motion: reduce)");
var PAL = FLOORS.map((f) => ({ bg: hexRgb(f.bg), ink: hexRgb(f.ink) }));
var HOLD = [0.3, 0.5, 0.6, 0.5, 0.5, 0.55, 0.55, 0.5, 0.9, 1];
var st = { paused: calm.matches, clock: 0, wake: 0, s: 0, i: 0, q: 0, speed: 0, react: null, hot: null };
var ptr = { x: 0, y: 0, on: false, seen: -9 };
var view = { span: 8.8, sx: 0.3, roof: 3.1, mid: 2.55, push: 0 };
var E = null;
var vw = 1;
var vh = 1;
var ch = 1;
var dpr = 1;
var quality = 1;
var stops = [];
var mail = ["aryanshrivastav603", "gmail.com"].join("@");
for (const a of $$2("[data-mail]")) a.href = "mailto:" + mail + "?subject=" + encodeURIComponent("You left the vault open");
function edge(i, s) {
  E.aim({ ...camera(s, { ...view, push: 0 }, [0, 0]), torch: [0, 0, 1, 0] });
  return project(E.vp, -W / 2 - 0.5, edgeY(i), 0, vw, ch)[1];
}
function measure() {
  vw = root.clientWidth;
  vh = innerHeight;
  ch = cv.clientHeight || vh;
  const desk = wide.matches;
  dpr = Math.min(devicePixelRatio || 1, desk ? 2 : 2) * quality;
  E.size(Math.round(vw * dpr), Math.round(ch * dpr));
  if (desk) {
    const left = panels[1].getBoundingClientRect().right + 26, room = vw - left - 44;
    view.span = Math.max(8.6, 11.1 * ch / room);
    view.sx = clamp((left + Math.max(room, 11.1 * ch / view.span) / 2) / vw * 2 - 1, 0, 0.6);
    view.mid = 2.55;
    view.roof = 3.15;
  } else {
    view.span = Math.max(8, 10.7 * ch / vw);
    view.sx = 0;
    view.mid = view.roof = view.span / 2 - 0.4;
    for (let n = 0; n < 4; n++) {
      view.mid += (edge(4, 4) - ch) / ch * -view.span;
    }
    view.roof = view.mid + 0.1;
  }
  const T = scrollY;
  if (desk) {
    const pitch = edge(4, 4) - edge(3, 4), mid = (edge(4, 4) + edge(3, 4)) / 2;
    const geo = panels.map((p, i) => {
      const h = p.offsetHeight, fits = h < vh - 90, c = i ? mid : vh * 0.47, t = fits ? Math.max(70, c - h / 2) : vh - h - 26;
      return { h, t, up: Math.max(30, pitch / 2 - (c - t)), down: Math.max(30, pitch / 2 + (c - t) - h) };
    });
    geo.forEach((g, i) => {
      const fall = i < 9 ? edge(i, i) - edge(i, i + 1) - pitch : 0, down = i === 9 ? vh - g.t - g.h : g.down + Math.max(0, fall);
      g.d = down;
      secs[i].style.height = `${Math.round(g.up + g.h + down + HOLD[i] * vh)}px`;
      panels[i].style.marginTop = `${Math.round(g.up)}px`;
      panels[i].style.marginBottom = `${Math.round(down)}px`;
      panels[i].style.setProperty("--t", `${Math.round(g.t)}px`);
    });
    stops = secs.map((e, i) => {
      const g = geo[i], top = e.getBoundingClientRect().top + T, bottom = top + e.offsetHeight, late = Math.min(g.t, 70) - g.t;
      return { in: Math.max(0, top + g.up - g.t + (g.h >= vh - 90 ? g.t - 70 : 0)), out: bottom - g.d - g.h - g.t };
    });
  } else {
    panels.forEach((p, i) => {
      p.style.marginTop = p.style.marginBottom = secs[i].style.height = "";
    });
    const tops = secs.map((e) => e.getBoundingClientRect().top + T);
    stops = tops.map((t, i) => ({ in: i ? t - ch - (vh - ch) * 0.3 : 0, out: i < 9 ? tops[i + 1] - vh * 0.93 : t + secs[9].offsetHeight - vh }));
    stops.forEach((q, i) => {
      if (q.out < q.in + 40) q.out = q.in + 40;
      if (i && q.in < stops[i - 1].out + 60) q.in = stops[i - 1].out + 60;
    });
  }
}
function locate(y) {
  let i = 0;
  while (i < 9 && y >= stops[i + 1].in) i++;
  const a = stops[i], b = stops[i + 1];
  if (y <= a.out || !b) return { s: i, i, q: clamp((y - a.in) / (a.out - a.in)), f: 0 };
  const f = clamp((y - a.out) / Math.max(1, b.in - a.out));
  return { s: i + f, i, q: 1, f };
}
var lamps = FLOORS.map(() => ({ k: 0.1, on: false, at: -9, tint: [1, 1, 1], fog: 0, fogColor: [0, 0, 0] }));
lamps[0].k = 1;
lamps[0].on = true;
var swing = { a: 0, v: 0 };
var last = 0;
var drawn = 0;
var slow = 0;
var look = [0, 0];
var torch = 0;
var tx = 0;
var ty = 0;
var lastY = 0;
var busy = 0;
var dirty = true;
var here = -1;
var poke = () => {
  busy = performance.now() + 5e3;
  dirty = true;
};
function lamp(l, want, dt) {
  if (want !== l.on) {
    l.on = want;
    l.at = st.clock;
  }
  const a = st.clock - l.at;
  l.k = want ? st.paused ? 1 : a < 0.05 ? 0.8 : a < 0.13 ? 0.15 : a < 0.2 ? 0.7 : a < 0.29 ? 0.25 : damp(l.k, 1, 14, dt) : st.paused ? 0.12 : damp(l.k, 0.12, 7, dt);
}
function frame(now) {
  requestAnimationFrame(frame);
  const y = scrollY, moved = y !== lastY, dt = Math.min(0.05, (now - last) / 1e3 || 0.016);
  if (moved) {
    poke();
    lastY = y;
  }
  const awake = !st.paused || now < st.wake;
  if (!awake && !dirty) {
    last = now;
    return;
  }
  if (now > busy && now - drawn < 30) return;
  if (awake) st.clock += dt;
  const T = st.clock, L = locate(y);
  last = now;
  drawn = now;
  dirty = false;
  const before = st.s;
  st.s = st.paused ? L.f ? L.f < 0.5 ? L.i : L.i + 1 : L.s : Math.abs(L.s - st.s) < 4e-4 ? L.s : damp(st.s, L.s, 17, dt);
  st.i = L.i;
  st.q = st.paused && L.f >= 0.5 ? 0 : L.q;
  if (st.s !== L.s && !st.paused) dirty = true;
  const s = st.s, near = Math.round(s), v = (st.s - before) / dt;
  st.speed = damp(st.speed, Math.min(1, Math.abs(v) / 2), 5, dt);
  view.push = near === 9 ? smooth(0.1, 0.75, st.q) : 0;
  if (near !== here) {
    here = near;
    links.forEach((a, i2) => i2 === near ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));
    if (!wide.matches) $2("meta[name=theme-color]").content = FLOORS[near].bg;
    onFloor(near);
  }
  const seen = now / 1e3 - ptr.seen, sway = st.paused ? [0, 0] : [Math.sin(T * 0.23) * 8e-3, Math.sin(T * 0.31) * 4e-3];
  if (ptr.on && !st.paused) {
    sway[0] += (ptr.x / vw - 0.5) * -0.05;
    sway[1] += (ptr.y / vh - 0.5) * 0.03;
  }
  torch = damp(torch, ptr.on && seen < 5 ? 1 : 0, 6, dt);
  tx = damp(tx, ptr.x, 22, dt);
  ty = damp(ty, ptr.y, 22, dt);
  const cam = camera(s, view, sway);
  cam.torch = [tx * dpr, (ch - ty) * dpr, ch * 0.24 * dpr, torch];
  E.aim(cam);
  const lo = Math.max(0, Math.floor(s - 0.4) - 1), hi = Math.min(9, Math.ceil(s + 0.4) + 1), bands = [];
  for (let r = lo; r <= hi; r++) bands.push({ ...PAL[r], low: (ch - project(E.vp, -W / 2 - 0.5, edgeY(r), 0, vw, ch)[1]) * dpr });
  E.begin(bands);
  skyline(E, cam.at[1], view.span / 2, s < 1.2);
  const tight = L.f || Math.abs(s - near) > 0.02 ? smooth(0, 0.16, s - Math.floor(s)) * (1 - smooth(0.84, 1, s - Math.floor(s))) : 0, i = Math.min(9, Math.floor(s + 1e-6)), f = s - i, top = (r) => baseY(r) + (r ? 3.75 : 1.12), low = (r) => baseY(r) + (r === 9 ? 1.02 : r ? 2.05 : 0.72), q = i === L.i || s === near ? near < L.i ? 1 : near > L.i ? 0 : st.q : 1;
  const land = near === 9 ? smooth(0, 0.42, st.q) : 0, by = f > 1e-3 ? mix(low(i), top(Math.min(9, i + 1)), f) : mix(top(i), low(i), i === 9 ? land : q);
  swing.v += (-swing.a * 26 - swing.v * 2.2 + (st.paused ? 0 : v * -0.9 + Math.sin(T * 1.1) * 0.35)) * dt;
  swing.a = clamp(swing.a + swing.v * dt, -0.35, 0.35);
  const R2 = st.react && T < st.react.until ? st.react : null, rk = R2 ? smooth(0, 0.18, T - R2.at) * (1 - smooth(-0.35, 0, T - R2.until)) : 0;
  let pose = blend(near === 0 && s < 0.5 ? "sneak" : "hang", "up", near === 0 && s < 0.5 ? smooth(0.02, 0.2, s) : tight);
  if (land) pose = blend(pose, near === 9 && st.q > 0.62 ? "shrug" : "stand", smooth(0.75, 1, land));
  if (rk) pose = blend(pose, R2.pose, rk * (1 - tight));
  const bp = project(E.vp, 0, by, ROPE_Z, vw, ch), aim = ptr.on ? [clamp((tx - bp[0]) / (vw * 0.22), -1, 1), clamp((bp[1] - ty) / (ch * 0.3), -1, 1)] : near === 9 ? [0.9, 0.3] : [-0.8, 0.1];
  look = [damp(look[0], aim[0], 9, dt), damp(look[1], aim[1], 9, dt)];
  const B = burglar(E, { x: Math.sin(swing.a) * 0.9, y: by, z: ROPE_Z, yaw: near === 9 ? 0.55 * land : 0.12 + look[0] * 0.12, swing: swing.a * 0.6, pose, t: st.paused && !awake ? 1 : T, look, fear: rk * (R2?.fear ?? 0), still: st.paused && !awake });
  if (land < 0.9) rope(E, [0, s < 0.9 ? 2.02 : Math.min(2.02, by + view.span * 1.3), ROPE_Z], B.ring, swing.a * 0.4);
  else rope(E, [0, by + view.span * 1.3, ROPE_Z], [0, by + 1.7, ROPE_Z], 0.05);
  E.flush(FLOORS[clamp(Math.round(s + (f > 0.5 ? 0 : 0)), 0, 9)].id, lamps[near]);
  const half = view.span / 2 + 0.9;
  for (let r = 0; r < 10; r++) {
    const b = baseY(r);
    if (b > cam.at[1] + half || b + (r ? 5.8 : 9) < cam.at[1] - half) {
      if (Math.abs(r - s) > 1.4) lamps[r].on = false;
      continue;
    }
    if (!E.rooms[FLOORS[r].id]) continue;
    lamp(lamps[r], Math.abs(r - s) < 0.3, dt);
    E.static(FLOORS[r].id, b, lamps[r]);
    E.y = b;
    drawFloor(E, FLOORS[r].id, { t: T, y: 0, q: r === near ? q : r < near ? 1 : 0, on: lamps[r].k, look, speed: st.speed, still: st.paused });
    E.flush(FLOORS[r].id, lamps[r]);
    E.static(FLOORS[r].id, b, lamps[r], true);
    E.y = 0;
  }
  E.flushFx();
  hover(now);
  if (now < busy && dt < 0.05) {
    slow = slow * 0.96 + (dt > 0.0235 ? 0.04 : 0);
    if (slow > 0.6 && quality > 0.5) {
      quality *= 0.8;
      slow = 0;
      dpr = Math.min(devicePixelRatio || 1, 2) * quality;
      E.size(Math.round(vw * dpr), Math.round(ch * dpr));
    }
  }
}
var tip = $2("#tip");
var spots = [];
function hover(now) {
  let best = null;
  if (ptr.on && !ptr.blocked && now / 1e3 - ptr.seen < 8) {
    const near = Math.round(st.s);
    if (Math.abs(st.s - near) < 0.05) {
      let d = 1;
      for (const h of spots) {
        if (FLOORS[near].id !== h.floor) continue;
        const p = project(E.vp, h.p[0], h.p[1] + baseY(near), h.p[2], vw, ch), k = Math.hypot(p[0] - ptr.x, p[1] - ptr.y) / (h.r * ch / view.span);
        if (k < d) {
          d = k;
          best = { ...h, sx: p[0], sy: p[1] };
        }
      }
    }
  }
  if (best?.key !== st.hot?.key) {
    best?.over?.(true);
    if (!best) st.hot?.over?.(false);
    root.style.cursor = best?.run ? "pointer" : "";
    tip.textContent = best?.tip ?? tip.textContent;
    tip.classList.toggle("on", !!best?.tip);
  }
  st.hot = best;
  if (best) tip.style.transform = `translate(${Math.round(best.sx)}px, ${Math.round(best.sy - best.r * ch / view.span)}px) translate(-50%, -110%)`;
}
addEventListener("pointermove", (e) => {
  if (e.pointerType === "touch") return;
  ptr.x = e.clientX;
  ptr.y = e.clientY;
  if (!ptr.on) {
    tx = ptr.x;
    ty = ptr.y;
  }
  ptr.on = true;
  ptr.seen = performance.now() / 1e3;
  ptr.blocked = !!e.target.closest?.(".panel, .bar, .lift, footer");
  poke();
}, { passive: true });
root.addEventListener("pointerleave", () => {
  ptr.on = false;
  dirty = true;
});
addEventListener("click", (e) => {
  if (e.target.closest(".panel, .bar, .lift, footer, a, button, input") || !E) return;
  if (e.pointerType === "touch" || !ptr.on) {
    ptr.x = e.clientX;
    ptr.y = e.clientY;
    const on = ptr.on, seen = ptr.seen;
    ptr.on = true;
    ptr.blocked = false;
    ptr.seen = performance.now() / 1e3;
    hover(performance.now());
    ptr.on = on;
    ptr.seen = seen;
  }
  st.hot?.run?.();
  poke();
});
var pause = $2("#pause");
var setPaused = (p) => {
  st.paused = p;
  pause.setAttribute("aria-pressed", p);
  $2("span", pause).textContent = p ? "Play motion" : "Pause motion";
  dirty = true;
};
pause.addEventListener("click", () => setPaused(!st.paused));
calm.addEventListener("change", () => setPaused(calm.matches));
setPaused(st.paused);
var lift = $2("#lift");
var menu = $2(".floors");
var openLift = (o) => {
  lift.classList.toggle("open", o);
  menu.setAttribute("aria-expanded", o);
};
menu.addEventListener("click", () => openLift(!lift.classList.contains("open")));
lift.addEventListener("click", (e) => e.target.closest("a") && openLift(false));
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && lift.classList.contains("open")) {
    openLift(false);
    menu.focus();
  }
});
var demos = initDemos({ st, S, mail, say: () => poke(), wake: (sec) => {
  st.wake = performance.now() + sec * 1e3;
  poke();
}, act: (pose, fear, sec) => {
  st.react = { pose, fear, at: st.clock, until: st.clock + sec };
} });
spots = demos.spots;
function onFloor(i) {
  demos.enter(FLOORS[i].id);
}
var flat = (why) => {
  E = null;
  root.classList.remove("js", "live");
  root.classList.add("js", "flat");
  panels.forEach((p, i) => {
    p.style.marginTop = p.style.marginBottom = secs[i].style.height = "";
  });
  if (query.has("debug")) console.warn("flat:", why);
};
async function start() {
  if (query.has("flat") || typeof DecompressionStream === "undefined") return flat("unsupported");
  try {
    E = createEngine(cv, query.has("gl"));
  } catch (e) {
    E = null;
  }
  if (!E) return flat("no webgl");
  cv.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    flat("context lost");
  });
  const v = document.currentScript?.src ?? "", url = (id) => `assets/world/${id}.bin${"" ? "?v=" : ""}`, left = FLOORS.map((f, i) => i), first = clamp(secs.findIndex((e) => "#" + e.id === location.hash), 0, 9);
  try {
    await Promise.race([Promise.all([E.parts(url("parts")), E.room(FLOORS[first].id, url(FLOORS[first].id)), document.fonts.ready]), new Promise((_, no) => setTimeout(() => no(new Error("slow")), 15e3))]);
  } catch (e) {
    return flat(e.message);
  }
  left.splice(first, 1);
  const anchor = location.hash && $2(location.hash.replace(/[^#\w-]/g, ""));
  root.classList.add("live");
  measure();
  if (anchor) anchor.scrollIntoView({ behavior: "instant" });
  st.s = locate(scrollY).s;
  requestAnimationFrame(frame);
  poke();
  let t = 0;
  const again = () => {
    clearTimeout(t);
    t = setTimeout(() => {
      if (!E) return;
      const L = locate(scrollY), keep = L.s;
      measure();
      const n = stops[Math.floor(keep)];
      if (Math.abs(locate(scrollY).s - keep) > 0.3) scrollTo({ top: mix(n.in, n.out, L.q), behavior: "instant" });
      poke();
    }, 120);
  };
  let w0 = innerWidth, h0 = innerHeight;
  addEventListener("resize", () => {
    if (!wide.matches && innerWidth === w0 && Math.abs(innerHeight - h0) < 140) return;
    w0 = innerWidth;
    h0 = innerHeight;
    again();
  });
  new ResizeObserver(() => {
    const sum = panels.reduce((a, p) => a + p.offsetHeight, 0);
    if (Math.abs(sum - st.sum) > 6) again();
    st.sum = sum;
  }).observe($2("#main"));
  panels.forEach((p) => new ResizeObserver(() => {
    const sum = panels.reduce((a, q) => a + q.offsetHeight, 0);
    if (Math.abs(sum - st.sum) > 6) {
      st.sum = sum;
      again();
    }
  }).observe(p));
  st.sum = panels.reduce((a, p) => a + p.offsetHeight, 0);
  const work = async () => {
    while (left.length && E) {
      left.sort((a, b) => Math.abs(a - st.s - 0.4) - Math.abs(b - st.s - 0.4));
      const i = left.shift();
      try {
        await E.room(FLOORS[i].id, url(FLOORS[i].id));
        poke();
      } catch {
        await new Promise((r) => setTimeout(r, 1500));
        left.push(i);
      }
    }
  };
  await Promise.all([work(), work()]);
  root.dataset.ready = "1";
}
start();
if (query.has("debug")) window.bank = { st, S, view, demos, get E() {
  return E;
}, get stops() {
  return stops;
}, locate, measure };
export {
  poke
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL2xheW91dC5qcyIsICIuLi9zcmMvbWF0aC5qcyIsICIuLi9zcmMvZW5naW5lLmpzIiwgIi4uL3NyYy92aWV3LmpzIiwgIi4uL3NyYy9idXJnbGFyLmpzIiwgIi4uL3NyYy9saWIvaWZvcmVzdC5qcyIsICIuLi9zcmMvZmxvb3JzLmpzIiwgIi4uL3NyYy9saWIvYmVoYXZpb3VyLmpzIiwgIi4uL3NyYy9saWIvYXNrLmpzIiwgIi4uL3NyYy9saWIvd2luc2VjLmpzIiwgIi4uL3NyYy9kZW1vcy5qcyIsICIuLi9zcmMvYXBwLmpzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvLyBTaGFyZWQgYnkgdGhlIGJ1aWxkLXRpbWUgZ2VvbWV0cnkgKHRvb2xzLykgYW5kIHRoZSBzaXRlIChzcmMvKS5cclxuZXhwb3J0IGNvbnN0IFcgPSAxMCwgSCA9IDUuNiwgRCA9IDUuNSwgU0xBQiA9IDAuOCwgUElUQ0ggPSBIICsgU0xBQiwgV0FMTCA9IDAuNTtcclxuZXhwb3J0IGNvbnN0IEhPTEUgPSB7IHgwOiAtMSwgeDE6IDEsIHowOiAtMywgejE6IC0xIH07XHJcbmV4cG9ydCBjb25zdCBST1BFX1ogPSAtMjtcclxuXHJcbi8vIFRlbiBmbG9vcnMsIHRlbiBJbmRpYW4gbm90ZXMuIFRoZSBzdGFrZXMgcmlzZSBhcyB5b3UgZ28gZG93bi5cclxuLy8gYmcgZmlsbHMgdGhlIHBhZ2UsIGluayBpcyB0aGUgdGV4dCBvbiBpdC5cclxuZXhwb3J0IGNvbnN0IEZMT09SUyA9IFtcclxuICB7IGlkOiAncm9vZicsIG5vdGU6IDEsIG5hbWU6ICdUaGUgcm9vZicsIGJnOiAnI2YwYTNiNScsIGluazogJyMwZjNhMmUnIH0sXHJcbiAgeyBpZDogJ2Rlc2snLCBub3RlOiAyLCBuYW1lOiAnRnJvbnQgZGVzaycsIGJnOiAnI2M1MzQxZicsIGluazogJyNmZmYwZDknIH0sXHJcbiAgeyBpZDogJ2ZvcmVzdCcsIG5vdGU6IDUsIG5hbWU6ICdUaGUgZm9yZXN0JywgYmc6ICcjMWY3YTRkJywgaW5rOiAnI2ZkZjNkMycgfSxcclxuICB7IGlkOiAncGF5bWVudHMnLCBub3RlOiAxMCwgbmFtZTogJ1BheW1lbnRzJywgYmc6ICcjNWIzMzIwJywgaW5rOiAnI2ZmZTljNycgfSxcclxuICB7IGlkOiAnY291bnRpbmcnLCBub3RlOiAyMCwgbmFtZTogJ0NvdW50aW5nIHJvb20nLCBiZzogJyNjZmQ2M2MnLCBpbms6ICcjMjMyODBhJyB9LFxyXG4gIHsgaWQ6ICdhcmNoaXZlJywgbm90ZTogNTAsIG5hbWU6ICdUaGUgYXJjaGl2ZScsIGJnOiAnIzJiYjlkYScsIGluazogJyMwNDI4M2EnIH0sXHJcbiAgeyBpZDogJ25pZ2h0Jywgbm90ZTogMTAwLCBuYW1lOiAnTmlnaHQgc2hpZnQnLCBiZzogJyNhOTliZTAnLCBpbms6ICcjMjAxMzRhJyB9LFxyXG4gIHsgaWQ6ICdlbmdpbmUnLCBub3RlOiAyMDAsIG5hbWU6ICdFbmdpbmUgcm9vbScsIGJnOiAnI2ZiYjQxYycsIGluazogJyMyYzFhMDInIH0sXHJcbiAgeyBpZDogJ2V2aWRlbmNlJywgbm90ZTogNTAwLCBuYW1lOiAnRXZpZGVuY2UnLCBiZzogJyNhOWE2OTUnLCBpbms6ICcjMWQxYzE3JyB9LFxyXG4gIHsgaWQ6ICd2YXVsdCcsIG5vdGU6IDIwMDAsIG5hbWU6ICdUaGUgdmF1bHQnLCBiZzogJyNhODFkNmQnLCBpbms6ICcjZmZmMGRmJyB9LFxyXG5dO1xyXG5leHBvcnQgY29uc3QgR1JPVU5EID0gNzsgLy8gdGhlIHN0cmVldCBydW5zIHVuZGVyIHRoaXMgZmxvb3IgaW5kZXhcclxuXHJcbi8vIFBsYWNlcyB0aGUgcnVudGltZSBuZWVkcyB0byBmaW5kIGFnYWluOiBbeCwgeSwgel0gaW4gZmxvb3Igc3BhY2UuXHJcbmV4cG9ydCBjb25zdCBTUE9UUyA9IHtcclxuICBzY2FubmVyOiB7IHA6IFsyLjg1LCAwLCAtMy4wXSwgcnk6IC0wLjQyIH0sXHJcbiAgYnV0dG9uOiBbMi41LCAwLCAtMS45XSxcclxuICBpbmJveDogWy0zLjIsIDAsIC0yLjddLFxyXG4gIGJpbjogWy0xLjc1LCAwLCAtMC43NV0sXHJcbiAgdHViZU91dDogW1syLjUsIDEuNywgLTIuNzVdLCBbMi41LCA0Ljk1LCAtMi43NV0sIFstMy4yLCA0Ljk1LCAtMi43NV0sIFstMy4yLCAzLjAsIC0yLjc1XV0sXHJcbiAgdHViZUR1cDogW1stMi4zNSwgMS4yLCAtMi4xXSwgWy0xLjc1LCAxLjIsIC0yLjFdLCBbLTEuNzUsIDEuMiwgLTAuNzVdLCBbLTEuNzUsIDAuODYsIC0wLjc1XV0sXHJcbiAgY29sdW1uczogW1stMy44LCAnUmV2ZW51ZSddLCBbLTEuOSwgJ0RlbWFuZCBnZW4nXSwgWzAsICdQYXlyb2xsJ10sIFsxLjksICdBc3NldHMnXSwgWzMuOCwgJ0VxdWl0eSddXSwgY29sWjogLTQuMyxcclxuICAvLyAxMSBhbG9uZyB0aGUgYmFjaywgNCBvbiBlYWNoIHNpZGU6IDE5IGNhYmluZXRzLCAxMDAgZHJhd2VycyBlYWNoXHJcbiAgY2FiaW5ldHM6IFsuLi5BcnJheS5mcm9tKHsgbGVuZ3RoOiAxMSB9LCAoXywgaSkgPT4gWy00LjQ1ICsgaSAqIDAuODksIC01LjIsIDAsIDAuODddKSwgLi4uQXJyYXkuZnJvbSh7IGxlbmd0aDogNCB9LCAoXywgaSkgPT4gWy00LjcyLCAtNC4zNSArIGkgKiAxLjA2LCBNYXRoLlBJIC8gMiwgMS4wNF0pLCAuLi5BcnJheS5mcm9tKHsgbGVuZ3RoOiA0IH0sIChfLCBpKSA9PiBbNC43MiwgLTQuMzUgKyBpICogMS4wNiwgLU1hdGguUEkgLyAyLCAxLjA0XSldLFxyXG4gIGdhdGU6IFsyLjcsIDAsIC0xLjZdLFxyXG4gIGNyYW5lWjogLTMuMixcclxuICBoZWxtOiBbMy4zLCAwLCAtMS41XSxcclxuICBjb250YWluZXJzOiBBcnJheS5mcm9tKHsgbGVuZ3RoOiAxNSB9LCAoXywgaSkgPT4gWy0zLjYyICsgKGkgJSA1KSAqIDEuODEsIDAuMyArIE1hdGguZmxvb3IoaSAvIDUpICogMS4yNywgLTQuNF0pLFxyXG4gIC8vIFtwYXJ0LCB4LCB5XVxyXG4gIGV4aGliaXRzOiBbWydjYXAnLCAtMy45LCA0LjA0XSwgWydjYXJ0cmlkZ2UnLCAtMi40LCA0LjA0XSwgWydwb2ludGVyJywgLTAuOCwgNC4wNF0sIFsnZ3JhcGgnLCAwLjgsIDQuMDRdLCBbJ3Ryb3BoeScsIDIuNCwgNC4wNF0sIFsnYmFsbG9vbicsIDMuOSwgNC4wNF0sIFsndmlydXMnLCAzLjksIDIuMzhdLCBbJ2ZsYWcnLCAyLjQsIDIuMzhdLCBbJ2tuaWdodCcsIC0yLjQsIDIuMzhdLCBbJ21lZGFsJywgLTMuOSwgMi4zOF1dLFxyXG4gIGRvb3I6IFsxLjcsIDIuNjIsIC0zLjJdLFxyXG59O1xyXG4iLCAiLy8gM3g0IGFmZmluZSBtYXRyaWNlcyBzdG9yZWQgYXMgcm93czogW20wMCxtMDEsbTAyLHR4LCBtMTAsbTExLG0xMix0eSwgbTIwLG0yMSxtMjIsdHpdXG5leHBvcnQgY29uc3QgY2xhbXAgPSAoeCwgYSA9IDAsIGIgPSAxKSA9PiAoeCA8IGEgPyBhIDogeCA+IGIgPyBiIDogeCk7XG5leHBvcnQgY29uc3QgbWl4ID0gKGEsIGIsIHQpID0+IGEgKyAoYiAtIGEpICogdDtcbmV4cG9ydCBjb25zdCBzbW9vdGggPSAoYSwgYiwgeCkgPT4geyBjb25zdCB0ID0gY2xhbXAoKHggLSBhKSAvIChiIC0gYSkpOyByZXR1cm4gdCAqIHQgKiAoMyAtIDIgKiB0KTsgfTtcbmV4cG9ydCBjb25zdCBkYW1wID0gKGEsIGIsIGssIGR0KSA9PiBtaXgoYiwgYSwgTWF0aC5leHAoLWsgKiBkdCkpO1xuZXhwb3J0IGNvbnN0IFRBVSA9IE1hdGguUEkgKiAyO1xuZXhwb3J0IGNvbnN0IGJhY2tPdXQgPSAodCkgPT4geyBjb25zdCBjID0gMS43MDE1OCwgdSA9IGNsYW1wKHQpIC0gMTsgcmV0dXJuIDEgKyAoYyArIDEpICogdSAqIHUgKiB1ICsgYyAqIHUgKiB1OyB9O1xuZXhwb3J0IGNvbnN0IGJvdW5jZU91dCA9ICh0KSA9PiB7IHQgPSBjbGFtcCh0KTsgY29uc3QgbiA9IDcuNTYyNSwgZCA9IDIuNzU7IHJldHVybiB0IDwgMSAvIGQgPyBuICogdCAqIHQgOiB0IDwgMiAvIGQgPyBuICogKHQgLT0gMS41IC8gZCkgKiB0ICsgMC43NSA6IHQgPCAyLjUgLyBkID8gbiAqICh0IC09IDIuMjUgLyBkKSAqIHQgKyAwLjkzNzUgOiBuICogKHQgLT0gMi42MjUgLyBkKSAqIHQgKyAwLjk4NDM3NTsgfTtcblxuLy8gdHJhbnNsYXRlICogcm90YXRlWSAqIHJvdGF0ZVggKiByb3RhdGVaICogc2NhbGUgKHNhbWUgb3JkZXIgYXMgdGhlIGJ1aWxkIHRvb2xzKVxuZXhwb3J0IGZ1bmN0aW9uIHRycyh4LCB5LCB6LCByeCA9IDAsIHJ5ID0gMCwgcnogPSAwLCBzeCA9IDEsIHN5ID0gc3gsIHN6ID0gc3gpIHtcbiAgY29uc3QgYSA9IE1hdGguY29zKHJ4KSwgYiA9IE1hdGguc2luKHJ4KSwgYyA9IE1hdGguY29zKHJ5KSwgZCA9IE1hdGguc2luKHJ5KSwgZSA9IE1hdGguY29zKHJ6KSwgZiA9IE1hdGguc2luKHJ6KTtcbiAgcmV0dXJuIFsoYyAqIGUgKyBkICogYiAqIGYpICogc3gsIChkICogYiAqIGUgLSBjICogZikgKiBzeSwgYSAqIGQgKiBzeiwgeCwgYSAqIGYgKiBzeCwgYSAqIGUgKiBzeSwgLWIgKiBzeiwgeSwgKGMgKiBiICogZiAtIGQgKiBlKSAqIHN4LCAoZCAqIGYgKyBjICogYiAqIGUpICogc3ksIGEgKiBjICogc3osIHpdO1xufVxuZXhwb3J0IGZ1bmN0aW9uIG11bChhLCBiKSB7XG4gIGNvbnN0IG8gPSBuZXcgQXJyYXkoMTIpO1xuICBmb3IgKGxldCByID0gMDsgciA8IDEyOyByICs9IDQpIHsgY29uc3QgeCA9IGFbcl0sIHkgPSBhW3IgKyAxXSwgeiA9IGFbciArIDJdOyBmb3IgKGxldCBjID0gMDsgYyA8IDQ7IGMrKykgb1tyICsgY10gPSB4ICogYltjXSArIHkgKiBiWzQgKyBjXSArIHogKiBiWzggKyBjXSArIChjID09PSAzID8gYVtyICsgM10gOiAwKTsgfVxuICByZXR1cm4gbztcbn1cbmV4cG9ydCBjb25zdCBhcHBseSA9IChtLCB4LCB5LCB6KSA9PiBbbVswXSAqIHggKyBtWzFdICogeSArIG1bMl0gKiB6ICsgbVszXSwgbVs0XSAqIHggKyBtWzVdICogeSArIG1bNl0gKiB6ICsgbVs3XSwgbVs4XSAqIHggKyBtWzldICogeSArIG1bMTBdICogeiArIG1bMTFdXTtcbi8vIHVuaXQgcm9kICgwLi4xIG9uIHksIHJhZGl1cyAxKSBzdHJldGNoZWQgZnJvbSBhIHRvIGJcbmV4cG9ydCBmdW5jdGlvbiByb2QoYSwgYiwgcikge1xuICBjb25zdCB4ID0gYlswXSAtIGFbMF0sIHkgPSBiWzFdIC0gYVsxXSwgeiA9IGJbMl0gLSBhWzJdLCBsID0gTWF0aC5oeXBvdCh4LCB5LCB6KSB8fCAxZS02LCB1eCA9IHggLyBsLCB1eSA9IHkgLyBsLCB1eiA9IHogLyBsO1xuICBsZXQgcHgsIHB5LCBwejsgaWYgKE1hdGguYWJzKHV5KSA8IDAuOTkpIHsgcHggPSB1ejsgcHkgPSAwOyBweiA9IC11eDsgfSBlbHNlIHsgcHggPSAxOyBweSA9IDA7IHB6ID0gMDsgfVxuICBjb25zdCBkID0gcHggKiB1eCArIHB5ICogdXkgKyBweiAqIHV6OyBweCAtPSBkICogdXg7IHB5IC09IGQgKiB1eTsgcHogLT0gZCAqIHV6OyBjb25zdCBxID0gTWF0aC5oeXBvdChweCwgcHksIHB6KTsgcHggLz0gcTsgcHkgLz0gcTsgcHogLz0gcTtcbiAgY29uc3QgY3ggPSBweSAqIHV6IC0gcHogKiB1eSwgY3kgPSBweiAqIHV4IC0gcHggKiB1eiwgY3ogPSBweCAqIHV5IC0gcHkgKiB1eDtcbiAgcmV0dXJuIFtweCAqIHIsIHgsIGN4ICogciwgYVswXSwgcHkgKiByLCB5LCBjeSAqIHIsIGFbMV0sIHB6ICogciwgeiwgY3ogKiByLCBhWzJdXTtcbn1cbi8vIGNvbHVtbi1tYWpvciB2aWV3LXByb2plY3Rpb24gd2l0aCBhIGxlbnMgc2hpZnQsIHNvIHRoZSB0b3dlciBjYW4gc2l0IG9mZi1jZW50cmUgd2l0aG91dCBza2V3aW5nXG5leHBvcnQgZnVuY3Rpb24gdmlld1Byb2ooZXllLCBhdCwgZm92LCBhc3BlY3QsIHN4LCBzeSwgbmVhciA9IDEsIGZhciA9IDE2MCkge1xuICBsZXQgenggPSBleWVbMF0gLSBhdFswXSwgenkgPSBleWVbMV0gLSBhdFsxXSwgenogPSBleWVbMl0gLSBhdFsyXTsgbGV0IGwgPSBNYXRoLmh5cG90KHp4LCB6eSwgenopOyB6eCAvPSBsOyB6eSAvPSBsOyB6eiAvPSBsO1xuICBsZXQgeHggPSB6eiwgeHogPSAteng7IGwgPSBNYXRoLmh5cG90KHh4LCB4eik7IHh4IC89IGw7IHh6IC89IGw7IGNvbnN0IHl4ID0genkgKiB4eiwgeXkgPSB6eiAqIHh4IC0genggKiB4eiwgeXogPSAtenkgKiB4eDtcbiAgY29uc3QgZiA9IDEgLyBNYXRoLnRhbihmb3YgLyAyKSwgYSA9IGYgLyBhc3BlY3QsIGMgPSAoZmFyICsgbmVhcikgLyAobmVhciAtIGZhciksIGQgPSAoMiAqIGZhciAqIG5lYXIpIC8gKG5lYXIgLSBmYXIpO1xuICBjb25zdCB0eCA9IC0oeHggKiBleWVbMF0gKyB4eiAqIGV5ZVsyXSksIHR5ID0gLSh5eCAqIGV5ZVswXSArIHl5ICogZXllWzFdICsgeXogKiBleWVbMl0pLCB0eiA9IC0oenggKiBleWVbMF0gKyB6eSAqIGV5ZVsxXSArIHp6ICogZXllWzJdKTtcbiAgY29uc3QgbyA9IG5ldyBGbG9hdDMyQXJyYXkoMTYpLCBWID0gW1t4eCwgMCwgeHosIHR4XSwgW3l4LCB5eSwgeXosIHR5XSwgW3p4LCB6eSwgenosIHR6XV07XG4gIGZvciAobGV0IGkgPSAwOyBpIDwgNDsgaSsrKSB7IG9baSAqIDRdID0gYSAqIFZbMF1baV0gLSBzeCAqIFZbMl1baV07IG9baSAqIDQgKyAxXSA9IGYgKiBWWzFdW2ldIC0gc3kgKiBWWzJdW2ldOyBvW2kgKiA0ICsgMl0gPSBjICogVlsyXVtpXSArIChpID09PSAzID8gZCA6IDApOyBvW2kgKiA0ICsgM10gPSAtVlsyXVtpXTsgfVxuICByZXR1cm4gbztcbn1cbmV4cG9ydCBmdW5jdGlvbiBwcm9qZWN0KHZwLCB4LCB5LCB6LCB3LCBoKSB7XG4gIGNvbnN0IHEgPSB2cFszXSAqIHggKyB2cFs3XSAqIHkgKyB2cFsxMV0gKiB6ICsgdnBbMTVdO1xuICByZXR1cm4gWygodnBbMF0gKiB4ICsgdnBbNF0gKiB5ICsgdnBbOF0gKiB6ICsgdnBbMTJdKSAvIHEgKiAwLjUgKyAwLjUpICogdywgKDAuNSAtICh2cFsxXSAqIHggKyB2cFs1XSAqIHkgKyB2cFs5XSAqIHogKyB2cFsxM10pIC8gcSAqIDAuNSkgKiBoLCBxXTtcbn1cbmV4cG9ydCBjb25zdCBoZXhMaW4gPSAoaCkgPT4geyBjb25zdCBuID0gcGFyc2VJbnQoaC5zbGljZSgxKSwgMTYpOyByZXR1cm4gW24gPj4gMTYsIChuID4+IDgpICYgMjU1LCBuICYgMjU1XS5tYXAoKHYpID0+IHsgdiAvPSAyNTU7IHJldHVybiB2IDw9IDAuMDQwNDUgPyB2IC8gMTIuOTIgOiAoKHYgKyAwLjA1NSkgLyAxLjA1NSkgKiogMi40OyB9KTsgfTtcbmV4cG9ydCBjb25zdCBoZXhSZ2IgPSAoaCkgPT4geyBjb25zdCBuID0gcGFyc2VJbnQoaC5zbGljZSgxKSwgMTYpOyByZXR1cm4gWyhuID4+IDE2KSAvIDI1NSwgKChuID4+IDgpICYgMjU1KSAvIDI1NSwgKG4gJiAyNTUpIC8gMjU1XTsgfTtcbiIsICIvLyBBIHNtYWxsIFdlYkdMMiByZW5kZXJlci4gTGlnaHQgaXMgYmFrZWQsIHNvIGEgZmxvb3IgaXMgb25lIGRyYXcgY2FsbCBhbmQgdGhlXHJcbi8vIG1vdmluZyBwYXJ0cyBhcmUgaW5zdGFuY2VkIGJhdGNoZXMgbGl0IGJ5IHByb2JlcyB0YWtlbiBmcm9tIHRoZSBzYW1lIGJha2UuXHJcbmltcG9ydCB7IHZpZXdQcm9qIH0gZnJvbSAnLi9tYXRoLmpzJztcclxuXHJcbmNvbnN0IFZTX1NUQVRJQyA9IGAjdmVyc2lvbiAzMDAgZXNcclxubGF5b3V0KGxvY2F0aW9uPTApIGluIHZlYzMgcDsgbGF5b3V0KGxvY2F0aW9uPTEpIGluIHZlYzQgbjsgbGF5b3V0KGxvY2F0aW9uPTIpIGluIHZlYzMgYTsgbGF5b3V0KGxvY2F0aW9uPTMpIGluIHZlYzMgYjtcclxudW5pZm9ybSBtYXQ0IFZQOyB1bmlmb3JtIHZlYzMgQywgUzsgdW5pZm9ybSBmbG9hdCBZO1xyXG5vdXQgdmVjMyBBLCBCLCBOLCBXOyBmbGF0IG91dCBmbG9hdCBNO1xyXG52b2lkIG1haW4oKXsgVyA9IHAqUyArIEM7IFcueSArPSBZOyBOID0gbi54eXo7IE0gPSBuLncqMTI3LjsgQSA9IGE7IEIgPSBiOyBnbF9Qb3NpdGlvbiA9IFZQKnZlYzQoVywxLik7IH1gO1xyXG5jb25zdCBGU19TVEFUSUMgPSBgI3ZlcnNpb24gMzAwIGVzXHJcbnByZWNpc2lvbiBoaWdocCBmbG9hdDtcclxuaW4gdmVjMyBBLCBCLCBOLCBXOyBmbGF0IGluIGZsb2F0IE07IG91dCB2ZWM0IG87XHJcbnVuaWZvcm0gZmxvYXQgSywgRywgRjsgdW5pZm9ybSB2ZWM0IFQ7IHVuaWZvcm0gdmVjMyBFLCBRLCBIO1xyXG52b2lkIG1haW4oKXtcclxuICBmbG9hdCB0ID0gc21vb3Roc3RlcChULnosIFQueiouMjUsIGRpc3RhbmNlKGdsX0ZyYWdDb29yZC54eSwgVC54eSkpKlQudztcclxuICBmbG9hdCBrID0gbWF4KEssIHQpOyB2ZWMzIGMgPSBtaXgoQiwgQSwgbWluKGssIDEuMzUpKTtcclxuICBpZiAoTSA+IC41KSB7XHJcbiAgICB2ZWMzIG4gPSBub3JtYWxpemUoTiksIHYgPSBub3JtYWxpemUoRSAtIFcpLCByID0gcmVmbGVjdCgtdiwgbik7XHJcbiAgICBpZiAoTSA8IDEuNSkgeyBmbG9hdCBzID0gcG93KG1heChkb3Qociwgbm9ybWFsaXplKHZlYzMoLS4zNSwuNzUsLjU1KSkpLCAwLiksIDE4Lik7IGMgPSBjKiguNyArIC43KnNtb290aHN0ZXAoLS4zLCAuOSwgci55KSkgKyBzKnZlYzMoMS4sLjksLjY4KSooLjE4ICsgLjcyKm1pbihrLDEuKSk7IH1cclxuICAgIGlmIChHID4gLjUpIHsgZmxvYXQgZiA9IHBvdygxLiAtIGFicyhkb3QobiwgdikpLCAyLik7IGZsb2F0IGEgPSAuMSArIC42MipmOyBvID0gdmVjNCgoYyoxLjEgKyB2ZWMzKC4yNSkqZikqYSwgYSouOCk7IHJldHVybjsgfVxyXG4gIH1cclxuICBvID0gdmVjNChtaXgoYypRLCBILCBGKSwgMS4pO1xyXG59YDtcclxuY29uc3QgVE9ORSA9IGBcclxudmVjMyB0b25lKHZlYzMgeCl7IHggPSBtYXgoeCwgMC4pOyB2ZWMzIHkgPSBjbGFtcCgoeCooMi41MSp4ICsgLjAzKSkvKHgqKDIuNDMqeCArIC41OSkgKyAuMTQpLCAwLiwgMS4pOyByZXR1cm4gbWl4KHkqMTIuOTIsIDEuMDU1KnBvdyh5LCB2ZWMzKDEuLzIuNCkpIC0gLjA1NSwgc3RlcCguMDAzMTMwOCwgeSkpOyB9YDtcclxuY29uc3QgVlNfRFlOID0gYCN2ZXJzaW9uIDMwMCBlc1xyXG5sYXlvdXQobG9jYXRpb249MCkgaW4gdmVjMyBwOyBsYXlvdXQobG9jYXRpb249MSkgaW4gdmVjNCBuOyBsYXlvdXQobG9jYXRpb249MikgaW4gdmVjNCBjO1xyXG5sYXlvdXQobG9jYXRpb249NCkgaW4gdmVjNCByMDsgbGF5b3V0KGxvY2F0aW9uPTUpIGluIHZlYzQgcjE7IGxheW91dChsb2NhdGlvbj02KSBpbiB2ZWM0IHIyOyBsYXlvdXQobG9jYXRpb249NykgaW4gdmVjNCBxO1xyXG51bmlmb3JtIG1hdDQgVlA7IHVuaWZvcm0gdmVjMyBDLCBTOyB1bmlmb3JtIHZlYzMgUEFbMThdLCBQQlsxOF07XHJcbm91dCB2ZWMzIEEsIEIsIE4sIFcsIEQ7IGZsYXQgb3V0IHZlYzIgTTtcclxudmVjMyBjdWJlKHZlYzMgUFsxOF0sIGludCBpLCB2ZWMzIG4sIHZlYzMgdyl7IHJldHVybiAobi54PjAuID8gUFtpXSA6IFBbaSsxXSkqdy54ICsgKG4ueT4wLiA/IFBbaSsyXSA6IFBbaSszXSkqdy55ICsgKG4uej4wLiA/IFBbaSs0XSA6IFBbaSs1XSkqdy56OyB9XHJcbnZvaWQgbWFpbigpe1xyXG4gIHZlYzQgbCA9IHZlYzQocCpTICsgQywgMS4pOyBXID0gdmVjMyhkb3QocjAsbCksIGRvdChyMSxsKSwgZG90KHIyLGwpKTtcclxuICB2ZWMzIHMgPSB2ZWMzKGRvdCh2ZWMzKHIwLngscjEueCxyMi54KSwgdmVjMyhyMC54LHIxLngscjIueCkpLCBkb3QodmVjMyhyMC55LHIxLnkscjIueSksIHZlYzMocjAueSxyMS55LHIyLnkpKSwgZG90KHZlYzMocjAueixyMS56LHIyLnopLCB2ZWMzKHIwLnoscjEueixyMi56KSkpO1xyXG4gIHZlYzMgZSA9IG4ueHl6L21heChzLCAxZS04KTsgTiA9IG5vcm1hbGl6ZSh2ZWMzKGRvdChyMC54eXosZSksIGRvdChyMS54eXosZSksIGRvdChyMi54eXosZSkpKTtcclxuICB2ZWMzIHcgPSBOKk47IGZsb2F0IHggPSBjbGFtcChXLngvMy4yLCAtMS4sIDEuKTsgaW50IGogPSB4IDwgMC4gPyAwIDogNjsgZmxvYXQgZiA9IHggPCAwLiA/IHggKyAxLiA6IHg7XHJcbiAgZmxvYXQgYW8gPSBjLmEqYy5hOyBBID0gbWl4KGN1YmUoUEEsIGosIE4sIHcpLCBjdWJlKFBBLCBqKzYsIE4sIHcpLCBmKSphbzsgQiA9IG1peChjdWJlKFBCLCBqLCBOLCB3KSwgY3ViZShQQiwgais2LCBOLCB3KSwgZikqYW87XHJcbiAgRCA9IHBvdyhjLnJnYiwgdmVjMygyLjIpKSpxLnJnYjsgTSA9IHZlYzIobi53KjEyNy4sIHEuYSk7IGdsX1Bvc2l0aW9uID0gVlAqdmVjNChXLDEuKTtcclxufWA7XHJcbmNvbnN0IEZTX0RZTiA9IGAjdmVyc2lvbiAzMDAgZXNcclxucHJlY2lzaW9uIGhpZ2hwIGZsb2F0O1xyXG5pbiB2ZWMzIEEsIEIsIE4sIFcsIEQ7IGZsYXQgaW4gdmVjMiBNOyBvdXQgdmVjNCBvOyB1bmlmb3JtIGZsb2F0IEssIEY7IHVuaWZvcm0gdmVjNCBUOyB1bmlmb3JtIHZlYzMgRSwgUSwgSDtcclxuJHtUT05FfVxyXG52b2lkIG1haW4oKXtcclxuICBmbG9hdCB0ID0gc21vb3Roc3RlcChULnosIFQueiouMjUsIGRpc3RhbmNlKGdsX0ZyYWdDb29yZC54eSwgVC54eSkpKlQudywgayA9IG1heChLLCB0KTtcclxuICB2ZWMzIEwgPSBtaXgoQiwgQSwgbWluKGssIDEuMzUpKSwgbiA9IG5vcm1hbGl6ZShOKSwgdiA9IG5vcm1hbGl6ZShFIC0gVyksIGMgPSBEKkw7IGZsb2F0IGcgPSBwb3coMS4gLSBtYXgoZG90KG4sIHYpLCAwLiksIDMuKTtcclxuICB2ZWMzIGggPSBub3JtYWxpemUodiArIG5vcm1hbGl6ZSh2ZWMzKC0uMzUsLjgsLjUpKSk7XHJcbiAgaWYgKE0ueCA+IC41ICYmIE0ueCA8IDEuNSkgeyB2ZWMzIHIgPSByZWZsZWN0KC12LCBuKTsgZmxvYXQgcyA9IHBvdyhtYXgoZG90KHIsIG5vcm1hbGl6ZSh2ZWMzKC0uMzUsLjc1LC41NSkpKSwgMC4pLCAxNi4pOyBjID0gYyooLjU1ICsgMS4xKnNtb290aHN0ZXAoLS40LCAuOSwgci55KSkgKyBzKkwqMS42ICsgZypMKi4zNTsgfVxyXG4gIGVsc2UgYyArPSAocG93KG1heChkb3QobiwgaCksIDAuKSwgNDAuKSouMSArIGcqLjEyKSpMO1xyXG4gIGlmIChNLnggPiAxLjUpIGMgPSBEOyBjICs9IEQqTS55O1xyXG4gIG8gPSB2ZWM0KG1peCh0b25lKGMpKlEsIEgsIEYpLCAxLik7XHJcbn1gO1xyXG5jb25zdCBWU19GTEFUID0gYCN2ZXJzaW9uIDMwMCBlc1xyXG5sYXlvdXQobG9jYXRpb249MCkgaW4gdmVjMyBwOyBsYXlvdXQobG9jYXRpb249NCkgaW4gdmVjNCByMDsgbGF5b3V0KGxvY2F0aW9uPTUpIGluIHZlYzQgcjE7IGxheW91dChsb2NhdGlvbj02KSBpbiB2ZWM0IHIyOyBsYXlvdXQobG9jYXRpb249NykgaW4gdmVjNCBxO1xyXG51bmlmb3JtIG1hdDQgVlA7IHVuaWZvcm0gdmVjMyBDLCBTOyBvdXQgdmVjNCBjOyB2b2lkIG1haW4oKXsgdmVjNCBsID0gdmVjNChwKlMgKyBDLCAxLik7IGMgPSBxOyBnbF9Qb3NpdGlvbiA9IFZQKnZlYzQoZG90KHIwLGwpLCBkb3QocjEsbCksIGRvdChyMixsKSwgMS4pOyB9YDtcclxuLy8gZmxhdCBzaWxob3VldHRlcyB0YWtlIHRoZSBjb2xvdXIgb2Ygd2hpY2hldmVyIGJhbmQgdGhleSBzdGFuZCBpbjsgcS5hIGlzIGhvdyBtdWNoIGluayB0byBtaXggaW5cclxuY29uc3QgRlNfRkxBVCA9IGAjdmVyc2lvbiAzMDAgZXNcclxucHJlY2lzaW9uIGhpZ2hwIGZsb2F0OyBpbiB2ZWM0IGM7IG91dCB2ZWM0IG87IHVuaWZvcm0gZmxvYXQgU1lbNF07IHVuaWZvcm0gdmVjMyBCR1s1XSwgSU5bNV07XHJcbnZvaWQgbWFpbigpeyBpZiAoYy5hIDw9IDAuKSB7IG8gPSB2ZWM0KGMucmdiLCAxLik7IHJldHVybjsgfSBpbnQgaSA9IDA7IGZvciAoaW50IGogPSAwOyBqIDwgNDsgaisrKSBpZiAoZ2xfRnJhZ0Nvb3JkLnkgPCBTWVtqXSkgaSA9IGogKyAxOyBvID0gdmVjNChtaXgoQkdbaV0sIElOW2ldLCBjLmEpLCAxLik7IH1gO1xyXG5jb25zdCBWU19GWCA9IGAjdmVyc2lvbiAzMDAgZXNcclxubGF5b3V0KGxvY2F0aW9uPTApIGluIHZlYzIgcDsgbGF5b3V0KGxvY2F0aW9uPTQpIGluIHZlYzQgcjA7IGxheW91dChsb2NhdGlvbj01KSBpbiB2ZWM0IHIxOyBsYXlvdXQobG9jYXRpb249NikgaW4gdmVjNCByMjsgbGF5b3V0KGxvY2F0aW9uPTcpIGluIHZlYzQgcTsgbGF5b3V0KGxvY2F0aW9uPTgpIGluIHZlYzQgaztcclxudW5pZm9ybSBtYXQ0IFZQOyBvdXQgdmVjMiB1OyBmbGF0IG91dCB2ZWM0IGMsIHo7IHZvaWQgbWFpbigpeyB1ID0gcDsgYyA9IHE7IHogPSBrOyB2ZWM0IGwgPSB2ZWM0KHAsIDAuLCAxLik7IGdsX1Bvc2l0aW9uID0gVlAqdmVjNChkb3QocjAsbCksIGRvdChyMSxsKSwgZG90KHIyLGwpLCAxLik7IH1gO1xyXG5jb25zdCBGU19GWCA9IGAjdmVyc2lvbiAzMDAgZXNcclxucHJlY2lzaW9uIGhpZ2hwIGZsb2F0OyBpbiB2ZWMyIHU7IGZsYXQgaW4gdmVjNCBjLCB6OyBvdXQgdmVjNCBvO1xyXG52b2lkIG1haW4oKXsgZmxvYXQgYTsgZmxvYXQgciA9IGxlbmd0aCh1KTtcclxuICBpZiAoei54IDwgLjUpIHsgYSA9IDEuIC0gc21vb3Roc3RlcCh6LnksIDEuLCByKTsgYSAqPSBhOyB9XHJcbiAgZWxzZSBpZiAoei54IDwgMS41KSB7IGZsb2F0IHYgPSB1LnkqLjUgKyAuNSwgdyA9IG1peCgxLiwgei55LCB2KTsgYSA9ICgxLiAtIHNtb290aHN0ZXAoLjM1LCAxLiwgYWJzKHUueCkvdykpKnBvdyh2LCB6LnopOyB9XHJcbiAgZWxzZSB7IGEgPSBzbW9vdGhzdGVwKHoueSAtIHoueiwgei55LCByKSooMS4gLSBzbW9vdGhzdGVwKHoueSwgei55ICsgei56LCByKSk7IH1cclxuICBhICo9IHoudzsgbyA9IHZlYzQoYy5yZ2IqYSwgYy5hKmEpOyB9YDtcclxuXHJcbmFzeW5jIGZ1bmN0aW9uIHVucGFjayh1cmwpIHtcclxuICBjb25zdCByID0gYXdhaXQgZmV0Y2godXJsKTsgaWYgKCFyLm9rKSB0aHJvdyBuZXcgRXJyb3IodXJsICsgJyAnICsgci5zdGF0dXMpO1xyXG4gIGNvbnN0IGIgPSBhd2FpdCBuZXcgUmVzcG9uc2Uoci5ib2R5LnBpcGVUaHJvdWdoKG5ldyBEZWNvbXByZXNzaW9uU3RyZWFtKCdnemlwJykpKS5hcnJheUJ1ZmZlcigpO1xyXG4gIGNvbnN0IHUgPSBuZXcgVWludDhBcnJheShiKSwgbiA9IG5ldyBEYXRhVmlldyhiKS5nZXRVaW50MzIoMCwgdHJ1ZSksIGggPSBKU09OLnBhcnNlKG5ldyBUZXh0RGVjb2RlcigpLmRlY29kZSh1LnN1YmFycmF5KDQsIDQgKyBuKSkpOyBsZXQgYXQgPSA0ICsgbjtcclxuICBjb25zdCB0YWtlID0gKGspID0+IHUuc3ViYXJyYXkoYXQsIChhdCArPSBrKSk7XHJcbiAgY29uc3QgcDE2ID0gKGssIG91dCwgb2ZmLCBzdCkgPT4geyBjb25zdCBsbyA9IHRha2UoayksIGhpID0gdGFrZShrKTsgbGV0IHAgPSAwOyBmb3IgKGxldCBpID0gMDsgaSA8IGs7IGkrKykgeyBjb25zdCB6ID0gbG9baV0gfCAoaGlbaV0gPDwgOCk7IHAgKz0geiAmIDEgPyAtKCh6ICsgMSkgPj4gMSkgOiB6ID4+IDE7IG91dFtvZmYgKyBpICogc3RdID0gcDsgfSB9O1xyXG4gIGNvbnN0IHA4ID0gKGssIG91dCwgb2ZmLCBzdCwgYWRkKSA9PiB7IGNvbnN0IHMgPSB0YWtlKGspOyBsZXQgcCA9IDA7IGZvciAobGV0IGkgPSAwOyBpIDwgazsgaSsrKSB7IHAgPSAocCArIHNbaV0pICYgMjU1OyBvdXRbb2ZmICsgaSAqIHN0XSA9IGFkZCA9PT0gdW5kZWZpbmVkID8gcCA6IHAgKyBvdXRbYWRkICsgaSAqIHN0XTsgfSB9O1xyXG4gIGNvbnN0IHYgPSBoLnYsIGJ1ZiA9IG5ldyBBcnJheUJ1ZmZlcih2ICogMjApLCBzMTYgPSBuZXcgSW50MTZBcnJheShidWYpLCBiOCA9IG5ldyBVaW50OEFycmF5KGJ1Zik7XHJcbiAgZm9yIChsZXQgYSA9IDA7IGEgPCAzOyBhKyspIHAxNih2LCBzMTYsIGEsIDEwKTtcclxuICBmb3IgKGxldCBhID0gMDsgYSA8IDQ7IGErKykgcDgodiwgYjgsIDggKyBhLCAyMCk7XHJcbiAgZm9yIChjb25zdCBvIG9mIGgudGFibGUgPyBbMTJdIDogWzEyLCAxNl0pIHsgcDgodiwgYjgsIG8gKyAxLCAyMCk7IHA4KHYsIGI4LCBvLCAyMCwgbyArIDEpOyBwOCh2LCBiOCwgbyArIDIsIDIwLCBvICsgMSk7IH1cclxuICBpZiAoaC50YWJsZSkgcDgodiwgYjgsIDE1LCAyMCk7XHJcbiAgY29uc3QgSSA9IG5ldyBVaW50MTZBcnJheShoLmkgKyBoLmcpOyBwMTYoaC5pICsgaC5nLCBJLCAwLCAxKTtcclxuICByZXR1cm4geyBoLCBidWYsIEkgfTtcclxufVxyXG5cclxuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZUVuZ2luZShjYW52YXMsIGZvcmNlKSB7XHJcbiAgY29uc3QgZ2wgPSBjYW52YXMuZ2V0Q29udGV4dCgnd2ViZ2wyJywgeyBhbnRpYWxpYXM6IHRydWUsIGFscGhhOiBmYWxzZSwgc3RlbmNpbDogZmFsc2UsIHBvd2VyUHJlZmVyZW5jZTogJ2RlZmF1bHQnLCBmYWlsSWZNYWpvclBlcmZvcm1hbmNlQ2F2ZWF0OiAhZm9yY2UgfSk7XHJcbiAgaWYgKCFnbCkgcmV0dXJuIG51bGw7XHJcbiAgY29uc3QgcHJvZyA9ICh2cywgZnMpID0+IHtcclxuICAgIGNvbnN0IHAgPSBnbC5jcmVhdGVQcm9ncmFtKCk7IGZvciAoY29uc3QgW3QsIHNdIG9mIFtbZ2wuVkVSVEVYX1NIQURFUiwgdnNdLCBbZ2wuRlJBR01FTlRfU0hBREVSLCBmc11dKSB7IGNvbnN0IGggPSBnbC5jcmVhdGVTaGFkZXIodCk7IGdsLnNoYWRlclNvdXJjZShoLCBzKTsgZ2wuY29tcGlsZVNoYWRlcihoKTsgZ2wuYXR0YWNoU2hhZGVyKHAsIGgpOyBpZiAoIWdsLmdldFNoYWRlclBhcmFtZXRlcihoLCBnbC5DT01QSUxFX1NUQVRVUykgJiYgIWdsLmlzQ29udGV4dExvc3QoKSkgdGhyb3cgbmV3IEVycm9yKGdsLmdldFNoYWRlckluZm9Mb2coaCkpOyB9XHJcbiAgICBnbC5saW5rUHJvZ3JhbShwKTsgaWYgKCFnbC5nZXRQcm9ncmFtUGFyYW1ldGVyKHAsIGdsLkxJTktfU1RBVFVTKSAmJiAhZ2wuaXNDb250ZXh0TG9zdCgpKSB0aHJvdyBuZXcgRXJyb3IoZ2wuZ2V0UHJvZ3JhbUluZm9Mb2cocCkpO1xyXG4gICAgY29uc3QgdSA9IHt9OyBmb3IgKGxldCBpID0gMCwgbiA9IGdsLmdldFByb2dyYW1QYXJhbWV0ZXIocCwgZ2wuQUNUSVZFX1VOSUZPUk1TKTsgaSA8IG47IGkrKykgeyBjb25zdCBrID0gZ2wuZ2V0QWN0aXZlVW5pZm9ybShwLCBpKS5uYW1lLnJlcGxhY2UoJ1swXScsICcnKTsgdVtrXSA9IGdsLmdldFVuaWZvcm1Mb2NhdGlvbihwLCBrKTsgfSByZXR1cm4geyBwLCB1IH07XHJcbiAgfTtcclxuICBjb25zdCBQUyA9IHByb2coVlNfU1RBVElDLCBGU19TVEFUSUMpLCBQRCA9IHByb2coVlNfRFlOLCBGU19EWU4pLCBQRiA9IHByb2coVlNfRkxBVCwgRlNfRkxBVCksIFBYID0gcHJvZyhWU19GWCwgRlNfRlgpO1xyXG4gIGNvbnN0IG1lc2ggPSAoeyBoLCBidWYsIEkgfSkgPT4ge1xyXG4gICAgY29uc3QgdmFvID0gZ2wuY3JlYXRlVmVydGV4QXJyYXkoKTsgZ2wuYmluZFZlcnRleEFycmF5KHZhbyk7IGdsLmJpbmRCdWZmZXIoZ2wuQVJSQVlfQlVGRkVSLCBnbC5jcmVhdGVCdWZmZXIoKSk7IGdsLmJ1ZmZlckRhdGEoZ2wuQVJSQVlfQlVGRkVSLCBidWYsIGdsLlNUQVRJQ19EUkFXKTtcclxuICAgIGdsLmVuYWJsZVZlcnRleEF0dHJpYkFycmF5KDApOyBnbC52ZXJ0ZXhBdHRyaWJQb2ludGVyKDAsIDMsIGdsLlNIT1JULCB0cnVlLCAyMCwgMCk7IGdsLmVuYWJsZVZlcnRleEF0dHJpYkFycmF5KDEpOyBnbC52ZXJ0ZXhBdHRyaWJQb2ludGVyKDEsIDQsIGdsLkJZVEUsIHRydWUsIDIwLCA4KTtcclxuICAgIGdsLmVuYWJsZVZlcnRleEF0dHJpYkFycmF5KDIpOyBnbC52ZXJ0ZXhBdHRyaWJQb2ludGVyKDIsIGgudGFibGUgPyA0IDogMywgZ2wuVU5TSUdORURfQllURSwgdHJ1ZSwgMjAsIDEyKTtcclxuICAgIGlmICghaC50YWJsZSkgeyBnbC5lbmFibGVWZXJ0ZXhBdHRyaWJBcnJheSgzKTsgZ2wudmVydGV4QXR0cmliUG9pbnRlcigzLCAzLCBnbC5VTlNJR05FRF9CWVRFLCB0cnVlLCAyMCwgMTYpOyB9XHJcbiAgICBnbC5iaW5kQnVmZmVyKGdsLkVMRU1FTlRfQVJSQVlfQlVGRkVSLCBnbC5jcmVhdGVCdWZmZXIoKSk7IGdsLmJ1ZmZlckRhdGEoZ2wuRUxFTUVOVF9BUlJBWV9CVUZGRVIsIEksIGdsLlNUQVRJQ19EUkFXKTsgZ2wuYmluZFZlcnRleEFycmF5KG51bGwpOyByZXR1cm4geyB2YW8sIGggfTtcclxuICB9O1xyXG4gIGNvbnN0IHJvb21zID0ge307IGxldCBwYXJ0cyA9IG51bGw7IGNvbnN0IGluc3QgPSBnbC5jcmVhdGVCdWZmZXIoKSwgcXVhZFZhbyA9IGdsLmNyZWF0ZVZlcnRleEFycmF5KCk7XHJcbiAgZ2wuYmluZFZlcnRleEFycmF5KHF1YWRWYW8pOyBnbC5iaW5kQnVmZmVyKGdsLkFSUkFZX0JVRkZFUiwgZ2wuY3JlYXRlQnVmZmVyKCkpOyBnbC5idWZmZXJEYXRhKGdsLkFSUkFZX0JVRkZFUiwgbmV3IEZsb2F0MzJBcnJheShbLTEsIC0xLCAxLCAtMSwgLTEsIDEsIDEsIDFdKSwgZ2wuU1RBVElDX0RSQVcpOyBnbC5lbmFibGVWZXJ0ZXhBdHRyaWJBcnJheSgwKTsgZ2wudmVydGV4QXR0cmliUG9pbnRlcigwLCAyLCBnbC5GTE9BVCwgZmFsc2UsIDAsIDApOyBmb3IgKGxldCBpID0gNDsgaSA8IDk7IGkrKykgeyBnbC5lbmFibGVWZXJ0ZXhBdHRyaWJBcnJheShpKTsgZ2wudmVydGV4QXR0cmliRGl2aXNvcihpLCAxKTsgfSBnbC5iaW5kVmVydGV4QXJyYXkobnVsbCk7XHJcblxyXG4gIGxldCBWUCA9IG5ldyBGbG9hdDMyQXJyYXkoMTYpLCBleWUgPSBbMCwgMCwgMV0sIHRvcmNoID0gWzAsIDAsIDEsIDBdOyBjb25zdCBTWSA9IG5ldyBGbG9hdDMyQXJyYXkoNCksIEJHID0gbmV3IEZsb2F0MzJBcnJheSgxNSksIElOID0gbmV3IEZsb2F0MzJBcnJheSgxNSk7IGNvbnN0IGJhdGNoID0gbmV3IE1hcCgpLCBmeCA9IHsgZDogbmV3IEZsb2F0MzJBcnJheSgyMCAqIDI1NiksIG46IDAgfTtcclxuICBjb25zdCBidWNrZXQgPSAoaykgPT4geyBsZXQgYiA9IGJhdGNoLmdldChrKTsgaWYgKCFiKSBiYXRjaC5zZXQoaywgKGIgPSB7IGQ6IG5ldyBGbG9hdDMyQXJyYXkoMTYgKiAzMiksIG46IDAgfSkpOyByZXR1cm4gYjsgfTtcclxuICBjb25zdCBFID0ge1xyXG4gICAgZ2wsIHJvb21zLCB5OiAwLCBnZXQgdnAoKSB7IHJldHVybiBWUDsgfSwgc3RhdHM6IHsgZHJhd3M6IDAsIHRyaXM6IDAgfSxcclxuICAgIGFzeW5jIHJvb20oaWQsIHVybCkgeyBjb25zdCBkID0gYXdhaXQgdW5wYWNrKHVybCksIG0gPSBtZXNoKGQpLCBwID0gZC5oLnByb2Jlcywgb24gPSBbXSwgb2ZmID0gW107IGZvciAobGV0IGkgPSAwOyBpIDwgcC5sZW5ndGg7IGkgKz0gNikgeyBvbi5wdXNoKHBbaV0sIHBbaSArIDFdLCBwW2kgKyAyXSk7IG9mZi5wdXNoKHBbaSArIDNdLCBwW2kgKyA0XSwgcFtpICsgNV0pOyB9IHJvb21zW2lkXSA9IHsgLi4ubSwgb246IG5ldyBGbG9hdDMyQXJyYXkob24pLCBvZmY6IG5ldyBGbG9hdDMyQXJyYXkob2ZmKSB9OyB9LFxyXG4gICAgYXN5bmMgcGFydHModXJsKSB7XHJcbiAgICAgIHBhcnRzID0gbWVzaChhd2FpdCB1bnBhY2sodXJsKSk7IGdsLmJpbmRWZXJ0ZXhBcnJheShwYXJ0cy52YW8pOyBnbC5iaW5kQnVmZmVyKGdsLkFSUkFZX0JVRkZFUiwgaW5zdCk7IGZvciAobGV0IGkgPSA0OyBpIDwgODsgaSsrKSB7IGdsLmVuYWJsZVZlcnRleEF0dHJpYkFycmF5KGkpOyBnbC52ZXJ0ZXhBdHRyaWJEaXZpc29yKGksIDEpOyB9IGdsLmJpbmRWZXJ0ZXhBcnJheShudWxsKTtcclxuICAgIH0sXHJcbiAgICBnZXQgcmVhZHkoKSB7IHJldHVybiAhIXBhcnRzOyB9LFxyXG4gICAgc2l6ZSh3LCBoKSB7IGlmIChjYW52YXMud2lkdGggIT09IHcgfHwgY2FudmFzLmhlaWdodCAhPT0gaCkgeyBjYW52YXMud2lkdGggPSB3OyBjYW52YXMuaGVpZ2h0ID0gaDsgfSB9LFxyXG4gICAgLy8gdGhlIGNhbWVyYSBmaXJzdCwgc28gY2FsbGVycyBjYW4gcHJvamVjdCB3aXRoIEUudnAgYmVmb3JlIGFueXRoaW5nIGlzIGRyYXduXHJcbiAgICBhaW0oY2FtKSB7IGV5ZSA9IGNhbS5leWU7IHRvcmNoID0gY2FtLnRvcmNoOyBWUCA9IHZpZXdQcm9qKGNhbS5leWUsIGNhbS5hdCwgY2FtLmZvdiwgY2FudmFzLndpZHRoIC8gY2FudmFzLmhlaWdodCwgY2FtLnN4LCBjYW0uc3kpOyB9LFxyXG4gICAgLy8gYmFuZHM6IFt7IGJnLCBpbmssIGxvdyB9XSBmcm9tIHRoZSB0b3AgZG93biwgbG93ID0gbG93ZXIgZWRnZSBpbiBidWZmZXIgcGl4ZWxzXHJcbiAgICBiZWdpbihiYW5kcykge1xyXG4gICAgICBFLnN0YXRzLmRyYXdzID0gRS5zdGF0cy50cmlzID0gMDsgZ2wudmlld3BvcnQoMCwgMCwgY2FudmFzLndpZHRoLCBjYW52YXMuaGVpZ2h0KTsgZ2wuZW5hYmxlKGdsLkRFUFRIX1RFU1QpOyBnbC5lbmFibGUoZ2wuQ1VMTF9GQUNFKTsgZ2wuZGlzYWJsZShnbC5CTEVORCk7IGdsLmRlcHRoTWFzayh0cnVlKTsgZ2wuY2xlYXIoZ2wuREVQVEhfQlVGRkVSX0JJVCk7IGdsLmVuYWJsZShnbC5TQ0lTU09SX1RFU1QpOyBsZXQgdG9wID0gY2FudmFzLmhlaWdodDtcclxuICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCA1OyBpKyspIHsgY29uc3QgYiA9IGJhbmRzW01hdGgubWluKGksIGJhbmRzLmxlbmd0aCAtIDEpXSwgbG93ID0gaSA+PSBiYW5kcy5sZW5ndGggLSAxID8gMCA6IE1hdGgucm91bmQoYi5sb3cpOyBCRy5zZXQoYi5iZywgaSAqIDMpOyBJTi5zZXQoYi5pbmssIGkgKiAzKTsgaWYgKGkgPCA0KSBTWVtpXSA9IGxvdzsgaWYgKHRvcCA+IGxvdyAmJiB0b3AgPiAwKSB7IGdsLnNjaXNzb3IoMCwgTWF0aC5tYXgoMCwgbG93KSwgY2FudmFzLndpZHRoLCB0b3AgLSBNYXRoLm1heCgwLCBsb3cpKTsgZ2wuY2xlYXJDb2xvcihiLmJnWzBdLCBiLmJnWzFdLCBiLmJnWzJdLCAxKTsgZ2wuY2xlYXIoZ2wuQ09MT1JfQlVGRkVSX0JJVCk7IH0gdG9wID0gTWF0aC5taW4odG9wLCBsb3cpOyB9XHJcbiAgICAgIGdsLmRpc2FibGUoZ2wuU0NJU1NPUl9URVNUKTtcclxuICAgIH0sXHJcbiAgICAvLyBsID0geyBrOiBsaWdodHMgMC4uMSwgdGludCwgZm9nLCBmb2dDb2xvciB9XHJcbiAgICBzdGF0aWMoaWQsIHksIGwsIGdsYXNzKSB7XHJcbiAgICAgIGNvbnN0IHIgPSByb29tc1tpZF07IGlmICghciB8fCAoZ2xhc3MgJiYgIXIuaC5nKSkgcmV0dXJuOyBjb25zdCB7IHUsIHAgfSA9IFBTLCBoID0gci5oOyBnbC51c2VQcm9ncmFtKHApOyBnbC51bmlmb3JtTWF0cml4NGZ2KHUuVlAsIGZhbHNlLCBWUCk7IGdsLnVuaWZvcm0zZnYodS5DLCBoLmMpOyBnbC51bmlmb3JtM2Z2KHUuUywgaC5zKTsgZ2wudW5pZm9ybTFmKHUuWSwgeSk7IGdsLnVuaWZvcm0xZih1LkssIGwuayk7IGdsLnVuaWZvcm0xZih1LkcsIGdsYXNzID8gMSA6IDApOyBnbC51bmlmb3JtNGZ2KHUuVCwgdG9yY2gpOyBnbC51bmlmb3JtM2Z2KHUuRSwgZXllKTsgZ2wudW5pZm9ybTNmdih1LlEsIGwudGludCk7IGdsLnVuaWZvcm0xZih1LkYsIGwuZm9nKTsgZ2wudW5pZm9ybTNmdih1LkgsIGwuZm9nQ29sb3IpO1xyXG4gICAgICBpZiAoZ2xhc3MpIHsgZ2wuZW5hYmxlKGdsLkJMRU5EKTsgZ2wuYmxlbmRGdW5jKGdsLk9ORSwgZ2wuT05FX01JTlVTX1NSQ19BTFBIQSk7IGdsLmRlcHRoTWFzayhmYWxzZSk7IH1cclxuICAgICAgZ2wuYmluZFZlcnRleEFycmF5KHIudmFvKTsgZ2wuZHJhd0VsZW1lbnRzKGdsLlRSSUFOR0xFUywgZ2xhc3MgPyBoLmcgOiBoLmksIGdsLlVOU0lHTkVEX1NIT1JULCBnbGFzcyA/IGguaSAqIDIgOiAwKTsgRS5zdGF0cy5kcmF3cysrOyBFLnN0YXRzLnRyaXMgKz0gKGdsYXNzID8gaC5nIDogaC5pKSAvIDM7XHJcbiAgICAgIGlmIChnbGFzcykgeyBnbC5kaXNhYmxlKGdsLkJMRU5EKTsgZ2wuZGVwdGhNYXNrKHRydWUpOyB9XHJcbiAgICB9LFxyXG4gICAgcHV0KHBhcnQsIG0sIGMgPSBbMSwgMSwgMV0sIGdsb3cgPSAwKSB7XHJcbiAgICAgIGNvbnN0IGIgPSBidWNrZXQocGFydCk7IGlmIChiLm4gKiAxNiA9PT0gYi5kLmxlbmd0aCkgeyBjb25zdCBkID0gbmV3IEZsb2F0MzJBcnJheShiLmQubGVuZ3RoICogMik7IGQuc2V0KGIuZCk7IGIuZCA9IGQ7IH0gY29uc3QgbyA9IGIubisrICogMTYsIGQgPSBiLmQ7IGZvciAobGV0IGkgPSAwOyBpIDwgMTI7IGkrKykgZFtvICsgaV0gPSBtW2ldOyBkW28gKyA3XSArPSBFLnk7IGRbbyArIDEyXSA9IGNbMF07IGRbbyArIDEzXSA9IGNbMV07IGRbbyArIDE0XSA9IGNbMl07IGRbbyArIDE1XSA9IGdsb3c7XHJcbiAgICB9LFxyXG4gICAgLy8gZHJhdyBldmVyeXRoaW5nIHB1dCgpIHNpbmNlIHRoZSBsYXN0IGZsdXNoLCBsaXQgYnkgdGhlIHByb2JlcyBvZiBvbmUgZmxvb3JcclxuICAgIGZsdXNoKGlkLCBsLCBmbGF0KSB7XHJcbiAgICAgIGlmICghcGFydHMpIHsgYmF0Y2guY2xlYXIoKTsgcmV0dXJuOyB9IGNvbnN0IHIgPSByb29tc1tpZF0gPz8gT2JqZWN0LnZhbHVlcyhyb29tcylbMF0sIHEgPSBmbGF0ID8gUEYgOiBQRCwgeyB1IH0gPSBxLCBoID0gcGFydHMuaDsgaWYgKCFyICYmICFmbGF0KSB7IGZvciAoY29uc3QgYiBvZiBiYXRjaC52YWx1ZXMoKSkgYi5uID0gMDsgcmV0dXJuOyB9XHJcbiAgICAgIGdsLnVzZVByb2dyYW0ocS5wKTsgZ2wudW5pZm9ybU1hdHJpeDRmdih1LlZQLCBmYWxzZSwgVlApOyBnbC51bmlmb3JtM2Z2KHUuQywgaC5jKTsgZ2wudW5pZm9ybTNmdih1LlMsIGgucyk7XHJcbiAgICAgIGlmICghZmxhdCkgeyBnbC51bmlmb3JtM2Z2KHUuUEEsIHIub24pOyBnbC51bmlmb3JtM2Z2KHUuUEIsIHIub2ZmKTsgZ2wudW5pZm9ybTFmKHUuSywgbC5rKTsgZ2wudW5pZm9ybTRmdih1LlQsIHRvcmNoKTsgZ2wudW5pZm9ybTNmdih1LkUsIGV5ZSk7IGdsLnVuaWZvcm0zZnYodS5RLCBsLnRpbnQpOyBnbC51bmlmb3JtMWYodS5GLCBsLmZvZyk7IGdsLnVuaWZvcm0zZnYodS5ILCBsLmZvZ0NvbG9yKTsgfVxyXG4gICAgICBpZiAoZmxhdCkgeyBnbC51bmlmb3JtMWZ2KHUuU1ksIFNZKTsgZ2wudW5pZm9ybTNmdih1LkJHLCBCRyk7IGdsLnVuaWZvcm0zZnYodS5JTiwgSU4pOyB9XHJcbiAgICAgIGdsLmJpbmRWZXJ0ZXhBcnJheShwYXJ0cy52YW8pOyBnbC5iaW5kQnVmZmVyKGdsLkFSUkFZX0JVRkZFUiwgaW5zdCk7XHJcbiAgICAgIGZvciAoY29uc3QgW25hbWUsIGJdIG9mIGJhdGNoKSB7XHJcbiAgICAgICAgaWYgKCFiLm4pIGNvbnRpbnVlOyBjb25zdCB0ID0gaC50YWJsZVtuYW1lXTsgaWYgKCF0KSB7IGNvbnNvbGUud2Fybignbm8gcGFydCcsIG5hbWUpOyBiLm4gPSAwOyBjb250aW51ZTsgfVxyXG4gICAgICAgIGdsLmJ1ZmZlckRhdGEoZ2wuQVJSQVlfQlVGRkVSLCBiLmQuc3ViYXJyYXkoMCwgYi5uICogMTYpLCBnbC5TVFJFQU1fRFJBVyk7IGZvciAobGV0IGkgPSAwOyBpIDwgNDsgaSsrKSBnbC52ZXJ0ZXhBdHRyaWJQb2ludGVyKDQgKyBpLCA0LCBnbC5GTE9BVCwgZmFsc2UsIDY0LCBpICogMTYpO1xyXG4gICAgICAgIGdsLmRyYXdFbGVtZW50c0luc3RhbmNlZChnbC5UUklBTkdMRVMsIHRbMV0sIGdsLlVOU0lHTkVEX1NIT1JULCB0WzBdICogMiwgYi5uKTsgRS5zdGF0cy5kcmF3cysrOyBFLnN0YXRzLnRyaXMgKz0gKHRbMV0gLyAzKSAqIGIubjsgYi5uID0gMDtcclxuICAgICAgfVxyXG4gICAgfSxcclxuICAgIC8vIHNvZnQgc2hhZG93cyAoa2luZCAwKSwgbGlnaHQgY29uZXMgKDEpLCByaW5ncyAoMikuIGEgPSAxIGNvdmVycywgYSA9IDAgYWRkcyBsaWdodFxyXG4gICAgZ2xvdyhtLCByZ2IsIGEsIGtpbmQsIHAxLCBwMiwgc3RyZW5ndGgpIHsgaWYgKGZ4Lm4gPT09IDI1NikgcmV0dXJuOyBjb25zdCBvID0gZngubisrICogMjAsIGQgPSBmeC5kOyBmb3IgKGxldCBpID0gMDsgaSA8IDEyOyBpKyspIGRbbyArIGldID0gbVtpXTsgZFtvICsgN10gKz0gRS55OyBkW28gKyAxMl0gPSByZ2JbMF07IGRbbyArIDEzXSA9IHJnYlsxXTsgZFtvICsgMTRdID0gcmdiWzJdOyBkW28gKyAxNV0gPSBhOyBkW28gKyAxNl0gPSBraW5kOyBkW28gKyAxN10gPSBwMTsgZFtvICsgMThdID0gcDI7IGRbbyArIDE5XSA9IHN0cmVuZ3RoOyB9LFxyXG4gICAgZmx1c2hGeCgpIHtcclxuICAgICAgaWYgKCFmeC5uKSByZXR1cm47IGdsLnVzZVByb2dyYW0oUFgucCk7IGdsLnVuaWZvcm1NYXRyaXg0ZnYoUFgudS5WUCwgZmFsc2UsIFZQKTsgZ2wuYmluZFZlcnRleEFycmF5KHF1YWRWYW8pOyBnbC5iaW5kQnVmZmVyKGdsLkFSUkFZX0JVRkZFUiwgaW5zdCk7IGdsLmJ1ZmZlckRhdGEoZ2wuQVJSQVlfQlVGRkVSLCBmeC5kLnN1YmFycmF5KDAsIGZ4Lm4gKiAyMCksIGdsLlNUUkVBTV9EUkFXKTsgZm9yIChsZXQgaSA9IDA7IGkgPCA1OyBpKyspIGdsLnZlcnRleEF0dHJpYlBvaW50ZXIoNCArIGksIDQsIGdsLkZMT0FULCBmYWxzZSwgODAsIGkgKiAxNik7XHJcbiAgICAgIGdsLmVuYWJsZShnbC5CTEVORCk7IGdsLmJsZW5kRnVuYyhnbC5PTkUsIGdsLk9ORV9NSU5VU19TUkNfQUxQSEEpOyBnbC5kZXB0aE1hc2soZmFsc2UpOyBnbC5kaXNhYmxlKGdsLkNVTExfRkFDRSk7IGdsLmRyYXdBcnJheXNJbnN0YW5jZWQoZ2wuVFJJQU5HTEVfU1RSSVAsIDAsIDQsIGZ4Lm4pOyBnbC5lbmFibGUoZ2wuQ1VMTF9GQUNFKTsgZ2wuZGVwdGhNYXNrKHRydWUpOyBnbC5kaXNhYmxlKGdsLkJMRU5EKTsgRS5zdGF0cy5kcmF3cysrOyBmeC5uID0gMDtcclxuICAgIH0sXHJcbiAgfTtcclxuICByZXR1cm4gRTtcclxufVxyXG4iLCAiLy8gQ2FtZXJhLCByb3BlIGFuZCBza3lsaW5lOiBldmVyeXRoaW5nIHRoYXQgc3BhbnMgZmxvb3JzLlxyXG5pbXBvcnQgeyBQSVRDSCwgR1JPVU5ELCBILCBXIH0gZnJvbSAnLi9sYXlvdXQuanMnO1xyXG5pbXBvcnQgeyB0cnMsIHJvZCwgbWl4LCBjbGFtcCwgc21vb3RoIH0gZnJvbSAnLi9tYXRoLmpzJztcclxuZXhwb3J0IGNvbnN0IEdBUCA9IDIuNDsgLy8gZWFydGggYmV0d2VlbiB0aGUgc3RyZWV0IGFuZCB0aGUgZXZpZGVuY2Ugcm9vbVxyXG5leHBvcnQgY29uc3QgYmFzZVkgPSAoaSkgPT4gLWkgKiBQSVRDSCAtIChpID4gR1JPVU5EID8gR0FQIDogMCk7XHJcbi8vIHRoZSBsaW5lIGJldHdlZW4gZmxvb3IgaSBhbmQgdGhlIG9uZSBiZWxvdyBpdCwgd2hlcmUgdGhlIHBhZ2UgY2hhbmdlcyBjb2xvdXJcclxuZXhwb3J0IGNvbnN0IGVkZ2VZID0gKGkpID0+IChpID09PSBHUk9VTkQgPyBiYXNlWShpKSAtIDAuOCA6IGJhc2VZKGkpIC0gMC40KTtcclxuZXhwb3J0IGNvbnN0IGRlcHRoWSA9IChzKSA9PiB7IGNvbnN0IGkgPSBjbGFtcChNYXRoLmZsb29yKHMpLCAwLCA5KTsgcmV0dXJuIG1peChiYXNlWShpKSwgYmFzZVkoTWF0aC5taW4oOSwgaSArIDEpKSwgcyAtIGkpOyB9O1xyXG4vLyBhIGxpdHRsZSB2YXJpZXR5IHBlciBmbG9vcjogW3lhdywgcGl0Y2hdXHJcbmNvbnN0IFNIT1QgPSBbWy0wLjIsIDAuMDg1XSwgWy0wLjI0LCAwLjEzXSwgWy0wLjE2LCAwLjE1XSwgWy0wLjI2LCAwLjEzXSwgWy0wLjE4LCAwLjE1XSwgWy0wLjEyLCAwLjExXSwgWy0wLjI0LCAwLjE1XSwgWy0wLjIsIDAuMTNdLCBbLTAuMTQsIDAuMTJdLCBbLTAuMSwgMC4wOV1dO1xyXG5jb25zdCBGT1YgPSAwLjQyO1xyXG5cclxuLy8gdmlldzogeyBzcGFuLCBzeCwgcm9vZiwgbWlkLCBwdXNoIH0gcHVzaCA9IDAuLjEgd2FsayB0b3dhcmRzIHRoZSB2YXVsdCBkb29yXHJcbmV4cG9ydCBmdW5jdGlvbiBjYW1lcmEocywgdmlldywgc3dheSkge1xyXG4gIGNvbnN0IGkgPSBjbGFtcChNYXRoLmZsb29yKHMpLCAwLCA4KSwgZiA9IHNtb290aCgwLCAxLCBzIC0gaSksIGEgPSBTSE9UW2ldLCBiID0gU0hPVFtpICsgMV0sIHlhdyA9IG1peChhWzBdLCBiWzBdLCBmKSArIHN3YXlbMF0sIHBpdCA9IG1peChhWzFdLCBiWzFdLCBmKSArIHN3YXlbMV0sIHAgPSB2aWV3LnB1c2ggPz8gMDtcclxuICBjb25zdCBzcGFuID0gdmlldy5zcGFuICogKDEgLSAwLjE2ICogcCksIGRpc3QgPSBzcGFuIC8gMiAvIE1hdGgudGFuKEZPViAvIDIpLCB5ID0gZGVwdGhZKHMpICsgKHMgPCAxID8gbWl4KHZpZXcucm9vZiwgdmlldy5taWQsIHMpIDogdmlldy5taWQpIC0gMC4xICogcCwgYXQgPSBbMC41NSAqIHAsIHksIC0yLjRdO1xyXG4gIHJldHVybiB7IGF0LCBleWU6IFthdFswXSArIE1hdGguc2luKHlhdykgKiBNYXRoLmNvcyhwaXQpICogZGlzdCwgeSArIE1hdGguc2luKHBpdCkgKiBkaXN0LCBhdFsyXSArIE1hdGguY29zKHlhdykgKiBNYXRoLmNvcyhwaXQpICogZGlzdF0sIGZvdjogRk9WLCBzeDogdmlldy5zeCwgc3k6IDAgfTtcclxufVxyXG4vLyBhIGhhbmdpbmcgbGluZSB3aXRoIGEgbGl0dGxlIHNsYWNrIHRoYXQgbGFncyBiZWhpbmQgdGhlIHN3aW5nXHJcbmV4cG9ydCBmdW5jdGlvbiByb3BlKEUsIGZyb20sIHRvLCBzd2luZywgciA9IDAuMDM1LCBjID0gWzAuOTYsIDAuNzIsIDAuMzJdKSB7XHJcbiAgY29uc3QgbiA9IDEyOyBsZXQgcCA9IGZyb207IGZvciAobGV0IGkgPSAxOyBpIDw9IG47IGkrKykgeyBjb25zdCBrID0gaSAvIG4sIGIgPSBNYXRoLnNpbihrICogTWF0aC5QSSkgKiBzd2luZywgcSA9IFttaXgoZnJvbVswXSwgdG9bMF0sIGspICsgYiwgbWl4KGZyb21bMV0sIHRvWzFdLCBrKSwgbWl4KGZyb21bMl0sIHRvWzJdLCBrKV07IEUucHV0KCdyb2QnLCByb2QocCwgcSwgciksIGMpOyBwID0gcTsgfVxyXG59XHJcblxyXG4vLyAtLS0tLS0tLS0tIHBhcGVyLWN1dCBjaXR5IGFib3ZlIHRoZSBzdHJlZXQsIHBlYmJsZXMgYmVsb3cgLS0tLS0tLS0tLVxyXG5jb25zdCBSID0gKChzKSA9PiAoKSA9PiAoKHMgPSAocyAqIDE2ODA3KSAlIDIxNDc0ODM2NDcpIC8gMjE0NzQ4MzY0NykpKDQyNDIpLCBHID0gYmFzZVkoR1JPVU5EKSAtIDAuOCwgU0hBUEVTID0gW10sIEsgPSBbMCwgMCwgMF0sIE5JR0hUID0gWzEsIDAuODYsIDAuNV07XHJcbmNvbnN0IHNsYWIgPSAoeCwgeSwgeiwgdywgaCwgZCwgaW5rKSA9PiBTSEFQRVMucHVzaCh7IG06IHRycyh4LCB5LCB6LCAwLCAwLCAwLCB3LCBoLCBkKSwgeTA6IHkgLSBoIC8gMiwgeTE6IHkgKyBoIC8gMiwgeiwgcDogJ3NsYWInLCBjOiBLLCBrOiBpbmsgfSk7XHJcbmZvciAobGV0IGwgPSAwOyBsIDwgMzsgbCsrKSB7XHJcbiAgY29uc3QgeiA9IC0xNSAtIGwgKiAxMCwgaW5rID0gWzAuMTcsIDAuMTE1LCAwLjA3XVtsXTtcclxuICBmb3IgKGxldCB4ID0gLTU4IC0gbCAqIDE0OyB4IDwgNTggKyBsICogMTQ7ICkge1xyXG4gICAgY29uc3QgdyA9IDIuNiArIFIoKSAqIDMuNiwgdG9wID0gKGwgPT09IDAgPyAtOSA6IGwgPT09IDEgPyAtMy41IDogMS41KSAtIFIoKSAqIChsID09PSAwID8gMjYgOiAxNyksIGggPSBNYXRoLm1heCgzLCB0b3AgLSBHKSwgeSA9IEcgKyBoOyB4ICs9IHcgLyAyO1xyXG4gICAgc2xhYih4LCBHICsgaCAvIDIsIHosIHcsIGgsIDIsIGluayk7IGNvbnN0IHEgPSBSKCk7XHJcbiAgICBpZiAocSA+IDAuNzIpIHNsYWIoeCwgeSArIDEsIHosIDAuMTIsIDIsIDAuMSwgaW5rKTsgZWxzZSBpZiAocSA+IDAuNSkgeyBzbGFiKHggKyB3ICogMC4xOCwgeSArIDAuNTUsIHosIHcgKiAwLjMsIDAuNywgMC42LCBpbmspOyBzbGFiKHggKyB3ICogMC4xOCwgeSArIDAuMSwgeiwgdyAqIDAuMiwgMC4zLCAwLjQsIGluayk7IH0gZWxzZSBpZiAocSA8IDAuMikgc2xhYih4LCB5ICsgMC4zNSwgeiwgdyAqIDAuNiwgMC43LCAxLjYsIGluayk7XHJcbiAgICBpZiAobCA8IDIpIHsgY29uc3QgY29scyA9IE1hdGguZmxvb3IodyAvIDAuOTUpOyBmb3IgKGxldCByID0gMDsgciA8IE1hdGgubWluKDE2LCBoIC8gMS41IC0gMSk7IHIrKykgZm9yIChsZXQgYyA9IDA7IGMgPCBjb2xzOyBjKyspIGlmIChSKCkgPCAwLjIpIFNIQVBFUy5wdXNoKHsgbTogdHJzKHggKyAoYyAtIChjb2xzIC0gMSkgLyAyKSAqIDAuOTUsIHkgLSAxLjIgLSByICogMS41LCB6ICsgMS4wNCwgMCwgMCwgMCwgMC40MiwgMC42MiwgMC4wMyksIHkwOiB5IC0gMiAtIHIgKiAxLjUsIHkxOiB5IC0gciAqIDEuNSwgeiwgcDogJ3NsYWInLCBjOiBOSUdIVCwgazogMCB9KTsgfVxyXG4gICAgeCArPSB3IC8gMiArIFIoKSAqIDEuNDtcclxuICB9XHJcbn1cclxuc2xhYigwLCBHIC0gNDAsIC0xNCwgMTcwLCA4MCwgMiwgMC4xMyk7IHNsYWIoMCwgRyAtIDAuMTIsIC0xMi40LCAxNzAsIDAuMzQsIDEsIDAuNTUpO1xyXG5mb3IgKGxldCBpID0gMDsgaSA8IDU0OyBpKyspIHsgY29uc3QgciA9IDAuMzUgKyBSKCkgKiAxLjUsIHkgPSBHIC0gMS40IC0gUigpICogMjI7IFNIQVBFUy5wdXNoKHsgbTogdHJzKChSKCkgLSAwLjUpICogNjYsIHksIC0xMC41IC0gUigpICogMiwgMCwgMCwgUigpICogMywgciwgciAqIDAuNjIsIDAuMyksIHkwOiB5IC0gciwgeTE6IHkgKyByLCB6OiAtMTAsIHA6ICdiYWxsJywgYzogSywgazogMC4yICsgUigpICogMC4xIH0pOyB9XHJcbi8vIHRoZSBzdW4gZ29lcyBkb3duIGJlaGluZCB0aGUgcm9vZiBzaWduIGFzIHlvdSBkb1xyXG5leHBvcnQgZnVuY3Rpb24gc2t5bGluZShFLCBleWVZLCBoYWxmLCBzdW4pIHtcclxuICBmb3IgKGNvbnN0IHEgb2YgU0hBUEVTKSB7IGNvbnN0IHJlYWNoID0gaGFsZiAqICgxICsgKC1xLnopIC8gMTkpICsgMjsgaWYgKHEueTAgPiBleWVZICsgcmVhY2ggfHwgcS55MSA8IGV5ZVkgLSByZWFjaCkgY29udGludWU7IEUucHV0KHEucCwgcS5tLCBxLmMsIHEuayk7IH1cclxuICBpZiAoc3VuKSBFLnB1dCgnZGlzYycsIHRycygtOS40LCAyLjIsIC00NiwgMCwgMCwgMCwgNy42KSwgWzAuOTg1LCAwLjcxLCAwLjE3XSwgMCk7XHJcbiAgRS5mbHVzaChudWxsLCBudWxsLCB0cnVlKTtcclxufVxyXG5leHBvcnQgeyBXLCBIIH07XHJcbiIsICIvLyBUaGUgYnVyZ2xhciAoeW91KS4gQmVhbiBib2R5LCBub29kbGUgbGltYnMsIHBvc2VkIGV2ZXJ5IGZyYW1lIGZyb20gYSBmZXcgbnVtYmVycy5cclxuaW1wb3J0IHsgdHJzLCBtdWwsIGFwcGx5LCByb2QsIG1peCwgY2xhbXAgfSBmcm9tICcuL21hdGguanMnO1xyXG5jb25zdCBJTksgPSBbMC4wMTIsIDAuMDEsIDAuMDA5XSwgUkVEID0gWzAuNzYsIDAuMDYsIDAuMDRdO1xyXG5cclxuLy8gTmFtZWQgcG9zZXM6IGhhbmRzIGFuZCBmZWV0IGluIGJvZHkgc3BhY2UsIHRpbHQgPSBob3cgZmFyIGhlIGxpZXMgb24gaGlzIHNpZGVcclxuY29uc3QgUCA9IHtcclxuICBoYW5nOiB7IHQ6IDEuMTIsIGg6IFtbLTAuOTgsIDAuMzYsIDAuMl0sIFswLjkyLCAwLjUsIDAuMjVdXSwgZjogW1stMC40MiwgLTEuMTIsIDAuMV0sIFswLjM0LCAtMS4yLCAwLjA1XV0gfSxcclxuICB1cDogeyB0OiAwLjA1LCBoOiBbWy0wLjYyLCAxLjEyLCAwLjJdLCBbMC42MiwgMS4xMiwgMC4yXV0sIGY6IFtbLTAuMjQsIC0xLjA4LCAwLjA4XSwgWzAuMjYsIC0xLjAyLCAwLjA1XV0gfSxcclxuICBzbmVhazogeyB0OiAwLjE4LCBoOiBbWy0wLjUsIDAuMiwgMC42Ml0sIFswLjUyLCAwLjI4LCAwLjY2XV0sIGY6IFtbLTAuMzQsIC0xLjAsIDAuMTJdLCBbMC40MiwgLTAuODYsIDAuMV1dIH0sXHJcbiAgcmVhY2g6IHsgdDogMC41NSwgaDogW1stMC44LCAtMC4xLCAwLjJdLCBbMS4wMiwgMC40MiwgMC4zXV0sIGY6IFtbLTAuNSwgLTEuMDIsIDAuMDJdLCBbMC4wMiwgLTEuMTYsIDAuMV1dIH0sXHJcbiAgc2hydWc6IHsgdDogMC4wMiwgaDogW1stMC44NiwgMC4xMiwgMC4zMl0sIFswLjg2LCAwLjEyLCAwLjMyXV0sIGY6IFtbLTAuMjIsIC0xLjEsIDAuMDZdLCBbMC4yMiwgLTEuMSwgMC4wNl1dIH0sXHJcbiAgcGhvbmU6IHsgdDogMC4xMiwgaDogW1stMC42LCAtMC4yNSwgMC4zXSwgWzAuNSwgMC41LCAwLjY2XV0sIGY6IFtbLTAuMjQsIC0xLjA4LCAwLjA1XSwgWzAuMjYsIC0xLjAyLCAwLjA4XV0gfSxcclxuICBzdGFuZDogeyB0OiAwLCBoOiBbWy0wLjYsIC0wLjMsIDAuMl0sIFswLjYsIC0wLjMsIDAuMl1dLCBmOiBbWy0wLjIxLCAtMC45OCwgMC4wNF0sIFswLjIxLCAtMC45OCwgMC4wNF1dIH0sXHJcbn07XHJcbmNvbnN0IEwzID0gKGEsIGIsIGspID0+IFttaXgoYVswXSwgYlswXSwgayksIG1peChhWzFdLCBiWzFdLCBrKSwgbWl4KGFbMl0sIGJbMl0sIGspXTtcclxuZXhwb3J0IGNvbnN0IGJsZW5kID0gKGEsIGIsIGspID0+IHsgYSA9IHR5cGVvZiBhID09PSAnc3RyaW5nJyA/IFBbYV0gOiBhOyBiID0gdHlwZW9mIGIgPT09ICdzdHJpbmcnID8gUFtiXSA6IGI7IHJldHVybiB7IHQ6IG1peChhLnQsIGIudCwgayksIGg6IFtMMyhhLmhbMF0sIGIuaFswXSwgayksIEwzKGEuaFsxXSwgYi5oWzFdLCBrKV0sIGY6IFtMMyhhLmZbMF0sIGIuZlswXSwgayksIEwzKGEuZlsxXSwgYi5mWzFdLCBrKV0gfTsgfTtcclxuXHJcbi8vIHR3by1ib25lIGxpbWIgdGhyb3VnaCBhIHNvZnQgZWxib3dcclxuZnVuY3Rpb24gbGltYihFLCBNLCBhLCBiLCBsZW4sIGJlbmQsIHIsIGMsIGVuZFBhcnQsIGVuZFJvdCkge1xyXG4gIGNvbnN0IGR4ID0gYlswXSAtIGFbMF0sIGR5ID0gYlsxXSAtIGFbMV0sIGR6ID0gYlsyXSAtIGFbMl0sIGQgPSBNYXRoLmh5cG90KGR4LCBkeSwgZHopIHx8IDFlLTUsIHEgPSBNYXRoLm1pbihkLCBsZW4gKiAwLjk5OSksIGsgPSBxIC8gZDtcclxuICBjb25zdCBlID0gW2FbMF0gKyBkeCAqIGssIGFbMV0gKyBkeSAqIGssIGFbMl0gKyBkeiAqIGtdLCBzID0gTWF0aC5zcXJ0KE1hdGgubWF4KDAsIChsZW4gKiBsZW4gLSBxICogcSkgLyA0KSkgKiAwLjk7XHJcbiAgY29uc3QgbSA9IFsoYVswXSArIGVbMF0pIC8gMiArIGJlbmRbMF0gKiBzLCAoYVsxXSArIGVbMV0pIC8gMiArIGJlbmRbMV0gKiBzLCAoYVsyXSArIGVbMl0pIC8gMiArIGJlbmRbMl0gKiBzXTtcclxuICBFLnB1dCgncm9kJywgbXVsKE0sIHJvZChhLCBtLCByKSksIGMpOyBFLnB1dCgncm9kJywgbXVsKE0sIHJvZChtLCBlLCByICogMC45NCkpLCBjKTsgRS5wdXQoJ2JhbGwnLCBtdWwoTSwgdHJzKG1bMF0sIG1bMV0sIG1bMl0sIDAsIDAsIDAsIHIpKSwgYyk7XHJcbiAgRS5wdXQoZW5kUGFydCwgbXVsKE0sIHRycyhlWzBdLCBlWzFdLCBlWzJdLCAuLi5lbmRSb3QpKSk7XHJcbn1cclxuXHJcbi8vIG86IHsgeCx5LHosIHlhdywgc3dpbmcsIHBvc2UsIHQsIGxvb2s6W3gseV0sIGZlYXIgMC4uMSwgc3RpbGwsIHdobyB9XHJcbmV4cG9ydCBmdW5jdGlvbiBwZXJzb24oRSwgbykge1xyXG4gIGNvbnN0IHdobyA9IG8ud2hvID8/ICdiZWFuJywgdCA9IG8udCwgdyA9IG8uc3RpbGwgPyAwIDogMSwgcCA9IG8ucG9zZSwgd29iID0gTWF0aC5zaW4odCAqIDIuMSkgKiAwLjA2ICogdyAqICgwLjQgKyBwLnQpO1xyXG4gIGNvbnN0IE0gPSBtdWwoby5hdCA/PyB0cnMoby54LCBvLnksIG8ueiwgMCwgby55YXcgPz8gMCwgKG8uc3dpbmcgPz8gMCkpLCB0cnMoMCwgMCwgMCwgMCwgMCwgcC50ICsgd29iLCBvLnMgPz8gMSkpO1xyXG4gIEUucHV0KHdobywgTSk7XHJcbiAgY29uc3Qga2ljayA9IChpLCBhKSA9PiBNYXRoLnNpbih0ICogMy4xICsgaSAqIDIuMikgKiBhICogdyAqICgwLjI1ICsgcC50ICogMC43NSArIChvLmZlYXIgPz8gMCkgKiAxLjYpLCBjID0gby5zbGVldmUgPz8gSU5LO1xyXG4gIGZvciAoY29uc3QgaSBvZiBbMCwgMV0pIHtcclxuICAgIGNvbnN0IHMgPSBpID8gMSA6IC0xLCBoID0gcC5oW2ldLCBmID0gcC5mW2ldO1xyXG4gICAgbGltYihFLCBNLCBbMC4zNyAqIHMsIDAuMDYsIDAuMDVdLCBbaFswXSArIGtpY2soaSwgMC4wNSksIGhbMV0gKyBraWNrKGkgKyAzLCAwLjA5KSwgaFsyXV0sIDAuODIsIFswLjM1ICogcywgLTAuOCwgLTAuMzVdLCAwLjA4NSwgYywgby5oYW5kID8/ICdoYW5kJywgWzAsIDAsIGkgPyAtMC41IDogMC41LCBzLCAxLCAxXS5zbGljZSgwLCAzKSk7XHJcbiAgICBsaW1iKEUsIE0sIFswLjIgKiBzLCAtMC41LCAwLjAyXSwgW2ZbMF0gKyBraWNrKGkgKyAxLCAwLjA3KSwgZlsxXSArIGtpY2soaSArIDUsIDAuMDUpLCBmWzJdXSwgMC43MiwgWzAuMjUgKiBzLCAwLjEsIDAuOV0sIDAuMSwgby5sZWdzID8/IElOSywgby5mb290ID8/ICdmb290JywgW3AudCA+IDAuNCA/IDAuNSA6IDAsIDAuMTggKiBzLCAwXSk7XHJcbiAgfVxyXG4gIGNvbnN0IEwgPSBvLmxvb2sgPz8gWzAsIDBdLCBibGluayA9ICFvLnN0aWxsICYmICh0ICogMC4zMSkgJSAxID4gMC45NzUgPyAwLjEyIDogMSwgYmlnID0gMSArIChvLmZlYXIgPz8gMCkgKiAwLjM1O1xyXG4gIGlmICghby5ub0V5ZXMpIGZvciAoY29uc3QgcyBvZiBbLTEsIDFdKSB7XHJcbiAgICBFLnB1dCgnZXllJywgbXVsKE0sIHRycygwLjE1ICogcywgby5leWVZID8/IDAuNTE1LCAwLjM3LCAwLCAwLjMyICogcywgMCwgMC4wOTggKiBiaWcsIDAuMDk4ICogYmlnICogYmxpbmssIDAuMDk4KSkpO1xyXG4gICAgRS5wdXQoJ3B1cGlsJywgbXVsKE0sIHRycygwLjE1ICogcyArIGNsYW1wKExbMF0sIC0xLCAxKSAqIDAuMDQgKyAwLjAxMiAqIHMsIChvLmV5ZVkgPz8gMC41MTUpICsgY2xhbXAoTFsxXSwgLTEsIDEpICogMC4wNDUsIDAuNDI1LCAwLCAwLjMyICogcywgMCwgMC4wNDUsIDAuMDQ1ICogYmxpbmssIDAuMDUpKSk7XHJcbiAgfVxyXG4gIHJldHVybiBNO1xyXG59XHJcbmV4cG9ydCBmdW5jdGlvbiBidXJnbGFyKEUsIG8pIHtcclxuICBjb25zdCBNID0gcGVyc29uKEUsIHsgLi4ubywgcG9zZTogby5wb3NlIH0pO1xyXG4gIEUucHV0KCdzYWNrJywgbXVsKE0sIHRycygtMC40NCwgLTAuNSwgLTAuMjQsIDAuMSwgMC41LCAtMC4zNSAtIG8ucG9zZS50ICogMC41ICsgTWF0aC5zaW4oby50ICogMS43KSAqIDAuMDUsIDAuNzIpKSk7XHJcbiAgcmV0dXJuIHsgTSwgcmluZzogYXBwbHkoTSwgbWl4KDAsIC0wLjQyLCBjbGFtcChvLnBvc2UudCkpLCBtaXgoMS4wMiwgLTAuMTIsIGNsYW1wKG8ucG9zZS50ICogMS40KSksIG1peCgwLCAwLjAyLCBvLnBvc2UudCkpIH07XHJcbn1cclxuZXhwb3J0IHsgUCBhcyBQT1NFUywgUkVEIH07XHJcbiIsICIvLyBJc29sYXRpb24gRm9yZXN0IChMaXUsIFRpbmcgYW5kIFpob3UsIDIwMDgpLiBSYW5kb20gc3BsaXRzIGlzb2xhdGUgb2RkIHBvaW50c1xuLy8gaW4gZmV3ZXIgc3RlcHMgdGhhbiBvcmRpbmFyeSBvbmVzOyB0aGUgYXZlcmFnZSBwYXRoIGxlbmd0aCBiZWNvbWVzIHRoZSBzY29yZS5cbmNvbnN0IEVVTEVSID0gMC41NzcyMTU2NjQ5O1xuZXhwb3J0IGNvbnN0IGF2Z1BhdGggPSAobikgPT4gKG4gPD0gMSA/IDAgOiBuID09PSAyID8gMSA6IDIgKiAoTWF0aC5sb2cobiAtIDEpICsgRVVMRVIpIC0gKDIgKiAobiAtIDEpKSAvIG4pO1xuXG5mdW5jdGlvbiBncm93KHJvd3MsIGRlcHRoLCBsaW1pdCwgcm5kKSB7XG4gIGlmIChkZXB0aCA+PSBsaW1pdCB8fCByb3dzLmxlbmd0aCA8PSAxKSByZXR1cm4geyBzaXplOiByb3dzLmxlbmd0aCB9O1xuICBjb25zdCBkaW1zID0gcm93c1swXS5sZW5ndGgsIHN0YXJ0ID0gKHJuZCgpICogZGltcykgfCAwO1xuICBmb3IgKGxldCBrID0gMDsgayA8IGRpbXM7IGsrKykge1xuICAgIGNvbnN0IGYgPSAoc3RhcnQgKyBrKSAlIGRpbXM7IGxldCBsbyA9IEluZmluaXR5LCBoaSA9IC1JbmZpbml0eTtcbiAgICBmb3IgKGNvbnN0IHIgb2Ygcm93cykgeyBpZiAocltmXSA8IGxvKSBsbyA9IHJbZl07IGlmIChyW2ZdID4gaGkpIGhpID0gcltmXTsgfVxuICAgIGlmIChoaSAtIGxvIDwgMWUtOSkgY29udGludWU7XG4gICAgY29uc3QgYXQgPSBsbyArIHJuZCgpICogKGhpIC0gbG8pLCBsID0gW10sIHIgPSBbXTsgZm9yIChjb25zdCB4IG9mIHJvd3MpICh4W2ZdIDwgYXQgPyBsIDogcikucHVzaCh4KTtcbiAgICBpZiAoIWwubGVuZ3RoIHx8ICFyLmxlbmd0aCkgY29udGludWU7XG4gICAgcmV0dXJuIHsgZiwgYXQsIGw6IGdyb3cobCwgZGVwdGggKyAxLCBsaW1pdCwgcm5kKSwgcjogZ3JvdyhyLCBkZXB0aCArIDEsIGxpbWl0LCBybmQpIH07XG4gIH1cbiAgcmV0dXJuIHsgc2l6ZTogcm93cy5sZW5ndGggfTtcbn1cbmV4cG9ydCBmdW5jdGlvbiB0cmFpbihyb3dzLCB7IHRyZWVzID0gNjQsIHNhbXBsZSA9IDY0LCBybmQgPSBNYXRoLnJhbmRvbSB9ID0ge30pIHtcbiAgY29uc3QgbiA9IE1hdGgubWluKHNhbXBsZSwgcm93cy5sZW5ndGgpLCBsaW1pdCA9IE1hdGguY2VpbChNYXRoLmxvZzIoTWF0aC5tYXgoMiwgbikpKSwgZm9yZXN0ID0gW107XG4gIGZvciAobGV0IHQgPSAwOyB0IDwgdHJlZXM7IHQrKykgeyBjb25zdCBwaWNrID0gcm93cy5zbGljZSgpOyBmb3IgKGxldCBpID0gMDsgaSA8IG47IGkrKykgeyBjb25zdCBqID0gaSArICgocm5kKCkgKiAocGljay5sZW5ndGggLSBpKSkgfCAwKTsgW3BpY2tbaV0sIHBpY2tbal1dID0gW3BpY2tbal0sIHBpY2tbaV1dOyB9IGZvcmVzdC5wdXNoKGdyb3cocGljay5zbGljZSgwLCBuKSwgMCwgbGltaXQsIHJuZCkpOyB9XG4gIHJldHVybiB7IGZvcmVzdCwgbm9ybTogYXZnUGF0aChuKSwgbiB9O1xufVxuZXhwb3J0IGZ1bmN0aW9uIHdhbGsodHJlZSwgeCkgeyBjb25zdCBwYXRoID0gW107IGxldCBub2RlID0gdHJlZSwgZGVwdGggPSAwOyB3aGlsZSAobm9kZS5mICE9PSB1bmRlZmluZWQpIHsgY29uc3QgbGVmdCA9IHhbbm9kZS5mXSA8IG5vZGUuYXQ7IHBhdGgucHVzaChsZWZ0ID8gMCA6IDEpOyBub2RlID0gbGVmdCA/IG5vZGUubCA6IG5vZGUucjsgZGVwdGgrKzsgfSByZXR1cm4geyBwYXRoLCBsZW5ndGg6IGRlcHRoICsgYXZnUGF0aChub2RlLnNpemUpIH07IH1cbmV4cG9ydCBmdW5jdGlvbiBzY29yZShtb2RlbCwgeCkgeyBsZXQgcyA9IDA7IGZvciAoY29uc3QgdCBvZiBtb2RlbC5mb3Jlc3QpIHMgKz0gd2Fsayh0LCB4KS5sZW5ndGg7IHJldHVybiAyICoqICgtcyAvIG1vZGVsLmZvcmVzdC5sZW5ndGggLyBtb2RlbC5ub3JtKTsgfVxuIiwgIi8vIFdoYXQgbW92ZXMgb24gZWFjaCBmbG9vci4gRXZlcnkgZnVuY3Rpb24gZHJhd3Mgb25lIGZyYW1lIGZyb20gdGhlIGNsb2NrLCB0aGVcclxuLy8gc2Nyb2xsIHBvc2l0aW9uIGluc2lkZSB0aGUgZmxvb3IgKGMucSwgMC4uMSkgYW5kIHRoZSBkZW1vIHN0YXRlIGluIFMuXHJcbmltcG9ydCB7IFNQT1RTLCBIT0xFIH0gZnJvbSAnLi9sYXlvdXQuanMnO1xyXG5pbXBvcnQgeyB0cnMsIG11bCwgYXBwbHksIHJvZCwgbWl4LCBjbGFtcCwgc21vb3RoLCBiYWNrT3V0LCBib3VuY2VPdXQsIFRBVSwgaGV4TGluIH0gZnJvbSAnLi9tYXRoLmpzJztcclxuaW1wb3J0IHsgcGVyc29uLCBQT1NFUyB9IGZyb20gJy4vYnVyZ2xhci5qcyc7XHJcbmltcG9ydCB7IHdhbGsgfSBmcm9tICcuL2xpYi9pZm9yZXN0LmpzJztcclxuXHJcbmNvbnN0IEMgPSBPYmplY3QuZnJvbUVudHJpZXMoT2JqZWN0LmVudHJpZXMoeyByZWQ6ICcjZTI0ODNkJywgZ29sZDogJyNmNWI1MmUnLCBjcmVhbTogJyNmZmYwZDYnLCBpbms6ICcjMWExNjE0JywgZ3JlZW46ICcjNGZiZjdhJywgdGVhbDogJyMyYmI5ZGEnLCBvcmFuZ2U6ICcjZjA3NjJiJywgbGF2OiAnI2NmYzRmYicsIHBpbms6ICcjZmY3ZjlmJywgd2hpdGU6ICcjZmZmZmZmJyB9KS5tYXAoKFtrLCB2XSkgPT4gW2ssIGhleExpbih2KV0pKTtcclxuY29uc3Qgc2hhZGUgPSAoYywgaykgPT4gW2NbMF0gKiBrLCBjWzFdICogaywgY1syXSAqIGtdO1xyXG5jb25zdCBsZW4zID0gKGEsIGIpID0+IE1hdGguaHlwb3QoYVswXSAtIGJbMF0sIGFbMV0gLSBiWzFdLCBhWzJdIC0gYlsyXSk7XHJcbi8vIHBvaW50IGFuZCBkaXJlY3Rpb24gYXQgZnJhY3Rpb24gdSBvZiBhIHBpcGVcclxuZnVuY3Rpb24gYWxvbmcocCwgdSkgeyBsZXQgTCA9IDA7IGNvbnN0IGwgPSBbXTsgZm9yIChsZXQgaSA9IDA7IGkgPCBwLmxlbmd0aCAtIDE7IGkrKykgTCArPSBsW2ldID0gbGVuMyhwW2ldLCBwW2kgKyAxXSk7IGxldCBkID0gY2xhbXAodSkgKiBMLCBpID0gMDsgd2hpbGUgKGkgPCBsLmxlbmd0aCAtIDEgJiYgZCA+IGxbaV0pIGQgLT0gbFtpKytdOyBjb25zdCBrID0gZCAvIGxbaV0sIGEgPSBwW2ldLCBiID0gcFtpICsgMV07IHJldHVybiB7IGF0OiBbMCwgMSwgMl0ubWFwKChuKSA9PiBtaXgoYVtuXSwgYltuXSwgaykpLCBmbGF0OiBNYXRoLmFicyhiWzFdIC0gYVsxXSkgPCAwLjEsIGF4aXM6IE1hdGguYWJzKGJbMF0gLSBhWzBdKSA+IE1hdGguYWJzKGJbMl0gLSBhWzJdKSA/ICd4JyA6ICd6JyB9OyB9XHJcblxyXG5leHBvcnQgY29uc3QgUyA9IHsgLy8gZGVtbyBzdGF0ZSwgd3JpdHRlbiBieSBkZW1vcy5qc1xyXG4gIGRlc2s6IHsgYXQ6IC05LCBraW5kOiBudWxsLCBvazogZmFsc2UgfSwgZm9yZXN0OiB7IG1vZGVsOiBudWxsLCBib3JuOiAtOSwgeDogWzAsIDAsIDAsIDBdLCBzY29yZTogMC40IH0sXHJcbiAgcGF5OiB7IGNhcHM6IFtdLCBwYWlkQXQ6IC05LCBwcmVzczogLTkgfSwgY291bnQ6IHsgYXQ6IC05LCBjb2w6IDQgfSwgYXJjaGl2ZTogeyBhdDogLTksIHBpY2tzOiBbXSwgbm9uZTogZmFsc2UgfSxcclxuICBuaWdodDogeyBhdDogLTksIG9rOiB0cnVlIH0sIGVuZ2luZTogeyBnb25lOiAtOSwgaTogNywgYmFjazogLTkgfSwgZXZpZGVuY2U6IHsgb246IC0xLCBsaWZ0OiBuZXcgRmxvYXQzMkFycmF5KDEwKSB9LCB2YXVsdDogeyBvcGVuOiAwIH0sXHJcbn07XHJcblxyXG5mdW5jdGlvbiBjY3R2KEUsIGMsIHgsIHksIHosIHMpIHsgLy8gZm9sbG93cyB0aGUgcG9pbnRlciwgYmxpbmtzIHdoZW4gaW50ZXJlc3RlZFxyXG4gIGNvbnN0IGxvb2sgPSBjLmxvb2ssIG0gPSB0cnMoeCwgeSwgeiwgMC40MiAtIGxvb2tbMV0gKiAwLjM1LCAoeCA+IDAgPyAtMC43IDogMC43KSArIGxvb2tbMF0gKiAwLjUgKyBNYXRoLnNpbihjLnQgKiAwLjQgKyB4KSAqIDAuMTIpOyBFLnB1dCgncm9kJywgcm9kKFt4LCB5ICsgMC4xLCB6IC0gMC4xXSwgW3gsIHkgKyAwLjcsIHogLSAwLjVdLCAwLjA1KSwgQy5pbmspOyBFLnB1dCgnY2N0dicsIG0pOyBFLnB1dCgnbGVucycsIG0sIEMucmVkLCAwLjQgKyAoTWF0aC5zaW4oYy50ICogNCkgPiAwID8gMS4yIDogMCkgKiBjLm9uKTtcclxufVxyXG5jb25zdCBibG9iID0gKEUsIHksIHgsIHosIHIsIGEgPSAwLjQsIHJ5ID0gMC4wMTIpID0+IEUuZ2xvdyh0cnMoeCwgeSArIHJ5LCB6LCAtTWF0aC5QSSAvIDIsIDAsIDAsIHIpLCBbMCwgMCwgMF0sIDEsIDAsIDAuMSwgMCwgYSk7XHJcblxyXG5jb25zdCBEID0ge307XHJcbkQucm9vZiA9IChFLCBjKSA9PiB7XHJcbiAgRS5wdXQoJ2N1YmUnLCB0cnMoMCwgMi4wNiwgLTIsIDAsIDAsIDAsIDAuMywgMC4xNCwgMC4zKSwgQy5nb2xkKTsgRS5wdXQoJ3JvZCcsIHJvZChbLTAuMjQsIDIuMCwgLTJdLCBbMC4yNCwgMi4wLCAtMl0sIDAuMSksIEMucmVkKTtcclxuICBmb3IgKGNvbnN0IFt4LCB6LCByLCBwXSBvZiBbWy00LjYsIC01LjM1LCAwLjUsIDBdLCBbLTMuOSwgLTUuMzUsIC0wLjMsIDJdLCBbNC43LCAtNS4zOCwgMC4yLCA0XV0pIHsgLy8gcGlnZW9uc1xyXG4gICAgY29uc3QgYiA9IE1hdGgubWF4KDAsIE1hdGguc2luKGMudCAqIDEuMyArIHApKSAqKiA4ICogMC41LCB5ID0gMS4wMjsgRS5wdXQoJ2JhbGwnLCB0cnMoeCwgeSwgeiwgMC4yNSwgciwgMCwgMC4xMywgMC4xMiwgMC4yKSwgc2hhZGUoQy5sYXYsIDAuNTUpKTsgRS5wdXQoJ2JhbGwnLCB0cnMoeCArIE1hdGguc2luKHIpICogMC4xNiwgeSArIDAuMTcgLSBiICogMC4xMiwgeiArIE1hdGguY29zKHIpICogMC4xNiwgMCwgciwgMCwgMC4wNzUpLCBzaGFkZShDLmxhdiwgMC4zNSkpOyBFLnB1dCgnbGVhZicsIHRycyh4ICsgTWF0aC5zaW4ocikgKiAwLjI1LCB5ICsgMC4xNiAtIGIgKiAwLjE0LCB6ICsgTWF0aC5jb3MocikgKiAwLjI1LCAwLCByLCAwLCAwLjAyLCAwLjAyLCAwLjA1KSwgQy5nb2xkKTtcclxuICB9XHJcbn07XHJcbkQuZGVzayA9IChFLCBjKSA9PiB7XHJcbiAgY29uc3QgcyA9IFMuZGVzaywgYSA9IGMudCAtIHMuYXQsIFt4LCAsIHpdID0gU1BPVFMuc2Nhbm5lci5wLCByeSA9IFNQT1RTLnNjYW5uZXIucnksIE0gPSB0cnMoeCwgMCwgeiwgMCwgcnkpLCBidXN5ID0gYSA8IDEuMTtcclxuICBjb25zdCB5ID0gYnVzeSA/IDIuNDIgKyBNYXRoLmNvcyhhICogMTEpICogMC44NSA6IDIuNDIgKyBNYXRoLnNpbihjLnQgKiAxLjQpICogMC44NTsgRS5wdXQoJ3NsYWInLCBtdWwoTSwgdHJzKDAsIHksIDAuMywgMCwgMCwgMCwgMS41NSwgMC4wNSwgMC4wMikpLCBidXN5ID8gQy5nb2xkIDogWzAuMjUsIDEsIDAuOF0sIDEuNik7XHJcbiAgRS5nbG93KG11bChNLCB0cnMoMCwgeSwgMC4zMywgMCwgMCwgMCwgMS4wLCAwLjQ1LCAxKSksIGJ1c3kgPyBbMSwgMC43LCAwLjJdIDogWzAuMiwgMSwgMC44XSwgMCwgMCwgMCwgMCwgMC41KTtcclxuICBpZiAoIWJ1c3kgJiYgYSA8IDYpIHsgY29uc3QgayA9IGJhY2tPdXQoKGEgLSAxLjEpICogMykgKiAoMSAtIHNtb290aCg1LjQsIDYsIGEpKTsgaWYgKCFzLm9rKSB7IEUucHV0KCdub3BlJywgbXVsKE0sIHRycygwLCAyLjQ1LCAwLjc1LCAwLCAwLCAtMC4xNCArIE1hdGguc2luKGMudCAqIDMwKSAqIDAuMDMgKiAoYSA8IDEuNiA/IDEgOiAwKSwgayAqIDAuOSkpLCBDLndoaXRlLCAwLjI1KTsgfSBFLmdsb3cobXVsKE0sIHRycygwLCAyLjQsIDAuNCwgMCwgMCwgMCwgMi40ICogaykpLCBzLm9rID8gWzAuMiwgMSwgMC41XSA6IFsxLCAwLjEyLCAwLjA2XSwgMCwgMCwgMCwgMCwgMC44KTsgfVxyXG4gIGNjdHYoRSwgYywgLTQuNSwgNC4zLCAtNC45KTtcclxufTtcclxuY29uc3QgVFJFRVMgPSBbWy00LjEsIC0zLjUsIDAuOTVdLCBbLTMuMCwgLTIuNSwgMC45XSwgWy0yLjAsIC00LjIsIDEuMDJdLCBbMi4wLCAtNC4zLCAxLjBdLCBbMi45LCAtMi40LCAwLjkyXSwgWzQuMSwgLTMuNCwgMC45OF0sIFstNC4zLCAtMS4yLCAwLjY2XSwgWzQuMywgLTEuMywgMC43XSwgWzAuMSwgLTUuMCwgMC45NV1dLCBHUk9XID0gbmV3IE1hcCgpO1xyXG5mdW5jdGlvbiBsYXlvdXQodHJlZSwgaSkgeyAvLyB0dXJuIGEgdHJhaW5lZCB0cmVlIGludG8gdHdpZ3M7IHNhbWUgYnJhbmNoaW5nLCBsYWlkIG91dCBpbiAzRFxyXG4gIGNvbnN0IFtieCwgYnosIHNjXSA9IFRSRUVTW2ldLCBvdXQgPSBbXSwgciA9IChrKSA9PiB7IGNvbnN0IHYgPSBNYXRoLnNpbigoaSArIDEpICogOTEuNyArIGsgKiA0Ny4zKSAqIDQzNzU4LjU7IHJldHVybiB2IC0gTWF0aC5mbG9vcih2KTsgfTsgbGV0IGlkID0gMDtcclxuICBjb25zdCBnbyA9IChuLCBwLCBkaXIsIHlhdywgTCwgZGVwdGgsIHBhdGgpID0+IHtcclxuICAgIGNvbnN0IGUgPSBbcFswXSArIE1hdGguc2luKGRpcikgKiBNYXRoLmNvcyh5YXcpICogTCwgcFsxXSArIE1hdGguY29zKGRpcikgKiBMLCBwWzJdICsgTWF0aC5zaW4oZGlyKSAqIE1hdGguc2luKHlhdykgKiBMICogMC43NV0sIHJhZCA9IDAuMTIgKiBzYyAqIDAuNzIgKiogZGVwdGggKyAwLjAxMjsgb3V0LnB1c2goeyBtOiByb2QocCwgZSwgcmFkKSwgZGVwdGgsIHBhdGgsIGUsIGxlYWY6IG4uZiA9PT0gdW5kZWZpbmVkLCBzaXplOiBuLnNpemUsIGs6IHIoaWQrKykgfSk7XHJcbiAgICBpZiAobi5mICE9PSB1bmRlZmluZWQpIHsgY29uc3QgcSA9IDAuMzQgKyByKGlkKSAqIDAuMywgdyA9IHlhdyArIDEuMSArIHIoaWQgKyA5KSAqIDEuMiwgbDIgPSBkZXB0aCA/IEwgKiAwLjc3IDogMC44NiAqIHNjOyBnbyhuLmwsIGUsIGRpciAqIDAuNzIgKyBxLCB3LCBsMiwgZGVwdGggKyAxLCBwYXRoICsgJzAnKTsgZ28obi5yLCBlLCBkaXIgKiAwLjcyICsgcSwgdyArIE1hdGguUEksIGwyLCBkZXB0aCArIDEsIHBhdGggKyAnMScpOyB9XHJcbiAgfTtcclxuICBnbyh0cmVlLCBbYngsIDAuMDUsIGJ6XSwgMC4wMywgaSwgMS4xNSAqIHNjLCAwLCAnJyk7IHJldHVybiBvdXQ7XHJcbn1cclxuRC5mb3Jlc3QgPSAoRSwgYykgPT4ge1xyXG4gIGNvbnN0IGYgPSBTLmZvcmVzdDsgaWYgKGYubW9kZWwpIFRSRUVTLmZvckVhY2goKFQsIGkpID0+IHtcclxuICAgIGxldCBMID0gR1JPVy5nZXQoaSk7IGlmICghTCB8fCBMLm0gIT09IGYubW9kZWwpIEdST1cuc2V0KGksIChMID0geyBtOiBmLm1vZGVsLCB0OiBsYXlvdXQoZi5tb2RlbC5mb3Jlc3RbaV0sIGkpIH0pKTsgY29uc3QgeyBwYXRoIH0gPSB3YWxrKGYubW9kZWwuZm9yZXN0W2ldLCBmLngpLCBsaXQgPSBwYXRoLmpvaW4oJycpLCBnID0gY2xhbXAoKGMudCAtIGYuYm9ybiAtIGkgKiAwLjA1KSAvIDEuMSkgKiA3LCBvZGQgPSBjbGFtcCgoZi5zY29yZSAtIDAuNSkgKiA1KTsgYmxvYihFLCBjLnksIFRbMF0sIFRbMV0sIDAuNyAqIFRbMl0sIDAuNDUpO1xyXG4gICAgZm9yIChjb25zdCBuIG9mIEwudCkge1xyXG4gICAgICBjb25zdCBrID0gY2xhbXAoZyAtIG4uZGVwdGgpOyBpZiAoayA8PSAwKSBjb250aW51ZTsgY29uc3Qgb24gPSBsaXQuc3RhcnRzV2l0aChuLnBhdGgpLCBoID0gb24gPyAxIDogMCwgY29sID0gb24gPyBbbWl4KDAuOTUsIDEsIG9kZCksIG1peCgwLjc1LCAwLjE2LCBvZGQpLCBtaXgoMC4yMiwgMC4wNiwgb2RkKV0gOiBbMC4yLCAwLjA5LCAwLjA0NV07IGxldCBtID0gbi5tOyBpZiAoayA8IDEpIHsgbSA9IG0uc2xpY2UoKTsgbVsxXSAqPSBrOyBtWzVdICo9IGs7IG1bOV0gKj0gazsgfSBFLnB1dCgndHdpZycsIG0sIGNvbCwgaCAqIDAuOSAqIGMub24pO1xyXG4gICAgICBpZiAobi5sZWFmICYmIGsgPiAwLjkpIHsgY29uc3QgcyA9ICgwLjEzICsgTWF0aC5taW4obi5zaXplLCA5KSAqIDAuMDIyKSAqIFRSRUVTW2ldWzJdICogKG9uID8gMS4zNSArIE1hdGguc2luKGMudCAqIDYpICogMC4xMiA6IDEpLCB2ID0gMC43NSArIG4uayAqIDAuNTsgRS5wdXQoJ2xlYWYnLCB0cnMobi5lWzBdLCBuLmVbMV0sIG4uZVsyXSwgMCwgbi5rICogNiwgMCwgcyAqIDEuMTUsIHMgKiAwLjksIHMpLCBvbiA/IGNvbCA6IFswLjA3ICogdiwgMC40NiAqIHYsIDAuMTYgKiB2XSwgaCAqIDEuMSAqIGMub24pOyBpZiAob24pIEUuZ2xvdyh0cnMobi5lWzBdLCBuLmVbMV0sIG4uZVsyXSArIDAuMSwgMCwgMCwgMCwgMC41NSksIGNvbCwgMCwgMCwgMCwgMCwgMC41NSAqIGMub24pOyB9XHJcbiAgICB9XHJcbiAgfSk7XHJcbiAgZm9yIChjb25zdCBzIG9mIFstMSwgMV0pIEUuZ2xvdyh0cnMocyAqIDMuMiwgMi43LCAtMi42LCAwLCAwLCAwLCAxLjksIC0yLjYsIDEpLCBbMSwgMSwgMC43NV0sIDAsIDEsIDAuNTUsIDEuMywgMC4xICogYy5vbik7XHJcbiAgY2N0dihFLCBjLCA0LjYsIDQuNSwgLTQuOSk7XHJcbn07XHJcbkQucGF5bWVudHMgPSAoRSwgYykgPT4ge1xyXG4gIGNvbnN0IHMgPSBTLnBheSwgW2J4LCAsIGJ6XSA9IFNQT1RTLmJ1dHRvbiwgcHJlc3MgPSBjbGFtcCgxIC0gKGMudCAtIHMucHJlc3MpICogNSk7IEUucHV0KCdidG4nLCB0cnMoYngsIDEuMjIgLSBwcmVzcyAqIDAuMTIsIGJ6LCAwLCAwLCAwLCAxKSwgQy53aGl0ZSwgcHJlc3MgKiAwLjUpO1xyXG4gIHMuY2FwcyA9IHMuY2Fwcy5maWx0ZXIoKHEpID0+IGMudCAtIHEudCA8IDMuNCk7XHJcbiAgZm9yIChjb25zdCBxIG9mIHMuY2FwcykgeyBjb25zdCBhID0gYy50IC0gcS50OyBsZXQgcCwgY29sID0gcS5kdXAgPyBDLmNyZWFtIDogQy5nb2xkO1xyXG4gICAgaWYgKGEgPCAxLjUpIHAgPSBhbG9uZyhTUE9UUy50dWJlT3V0LCBhIC8gMS41KTsgZWxzZSBpZiAoIXEuZHVwIHx8IGEgPCAxLjc1KSBjb250aW51ZTsgZWxzZSBpZiAoYSA8IDIuMzUpIHsgcCA9IGFsb25nKFNQT1RTLnR1YmVEdXAsIChhIC0gMS43NSkgLyAwLjYpOyBjb2wgPSBDLnJlZDsgfSBlbHNlIHsgY29uc3QgayA9IGEgLSAyLjM1OyBwID0geyBhdDogW1NQT1RTLmJpblswXSArIHEuciAqIDAuMiwgTWF0aC5tYXgoMC4zICsgcS5yICogMC4zLCAwLjggLSBrICogayAqIDYpLCBTUE9UUy5iaW5bMl1dLCBmbGF0OiBmYWxzZSB9OyBjb2wgPSBDLnJlZDsgfVxyXG4gICAgRS5wdXQoJ2NhcHN1bGUnLCB0cnMoLi4ucC5hdCwgcC5mbGF0ICYmIHAuYXhpcyA9PT0gJ3onID8gTWF0aC5QSSAvIDIgOiAwLCAwLCBwLmZsYXQgJiYgcC5heGlzID09PSAneCcgPyBNYXRoLlBJIC8gMiA6IDApLCBjb2wsIDAuMjUpO1xyXG4gIH1cclxuICBjb25zdCBbaXgsICwgaXpdID0gU1BPVFMuaW5ib3gsIGEgPSBjLnQgLSBzLnBhaWRBdDsgRS5wdXQoJ25lZWRsZScsIHRycyhpeCwgMS42MiwgaXogKyAwLjU2LCAwLCAwLCBNYXRoLnNpbihjLnQgKiAyKSAqIDAuNiAtIDAuNCwgMikpOyBpZiAoYSA+IDAgJiYgYSA8IDFlNikgeyBjb25zdCBrID0gYm91bmNlT3V0KGEgKiAxLjQpOyBFLnB1dCgnc2FjaycsIHRycyhpeCwgbWl4KDEuNywgMS4wMiwgayksIGl6ICsgMC44NiwgMCwgMCwgMCwgMC44NikpOyBpZiAoYSA8IDEuNikgRS5nbG93KHRycyhpeCwgMS4yLCBpeiArIDEuMiwgMCwgMCwgMCwgMS40KSwgWzEsIDAuNzUsIDAuMjVdLCAwLCAwLCAwLCAwLCAwLjkgKiAoMSAtIGEgLyAxLjYpKTsgfVxyXG4gIC8vIGFtYmllbnQgbWFpbDogdGhlIHR1YmUgaXMgbmV2ZXIgaWRsZVxyXG4gIGlmICghcy5jYXBzLmxlbmd0aCkgeyBjb25zdCB1ID0gKGMudCAqIDAuMTYpICUgMS42OyBpZiAodSA8IDEpIHsgY29uc3QgcCA9IGFsb25nKFNQT1RTLnR1YmVPdXQsIHUpOyBFLnB1dCgnY2Fwc3VsZScsIHRycyguLi5wLmF0LCAwLCAwLCBwLmZsYXQgPyBNYXRoLlBJIC8gMiA6IDApLCBDLnRlYWwpOyB9IH1cclxuICBjY3R2KEUsIGMsIDQuNiwgNC40LCAtMy40KTtcclxufTtcclxuY29uc3QgU1RBQ0sgPSBbMTUsIDExLCAxOCwgOSwgMTNdO1xyXG5ELmNvdW50aW5nID0gKEUsIGMpID0+IHtcclxuICBjb25zdCBzID0gUy5jb3VudCwgYSA9IGMudCAtIHMuYXQsIHN0b2xlbiA9IGEgPiAwICYmIGEgPCAzLjIsIGJlbHQgPSBjLnQgKiAoMC41NSArIGMuc3BlZWQgKiAyKTtcclxuICBTUE9UUy5jb2x1bW5zLmZvckVhY2goKFt4XSwgaSkgPT4geyBjb25zdCBuID0gU1RBQ0tbaV0gLSAoc3RvbGVuICYmIGkgPT09IHMuY29sID8gMSA6IDApOyBmb3IgKGxldCBqID0gMDsgaiA8IG47IGorKykgRS5wdXQoJ2NvaW4nLCB0cnMoeCArIE1hdGguc2luKGogKiA5LjEgKyBpKSAqIDAuMDMsIDEuMTIgKyBqICogMC4xMDUsIFNQT1RTLmNvbFogKyBNYXRoLmNvcyhqICogNS4zICsgaSkgKiAwLjAzLCAwLCBqLCAwLCAxLjE4LCAxLCAxLjE4KSk7IGNvbnN0IHUgPSAoYmVsdCAqIDAuOSArIGkgKiAwLjM3KSAlIDEsIHRvcCA9IDEuMTIgKyBTVEFDS1tpXSAqIDAuMTA1OyBpZiAodSA8IDAuODUpIEUucHV0KCdjb2luJywgdHJzKHgsIG1peCg0LjMsIHRvcCwgdSAqIHUgKiAxLjM4KSwgU1BPVFMuY29sWiwgdSAqIDkgKiAoMSAtIHUpLCAwLCB1ICogNSAqICgxIC0gdSksIDEuMSkpOyB9KTtcclxuICBmb3IgKGxldCBpID0gMDsgaSA8IDE1OyBpKyspIHsgY29uc3QgeCA9IDUgLSAoKGJlbHQgKiAxLjYgKyBpICogMC42OCkgJSAxMC4yKTsgaWYgKE1hdGguYWJzKHgpIDwgNC45KSBFLnB1dCgnY29pbicsIHRycyh4LCA0LjU1LCBTUE9UUy5jb2xaLCAwLCBpLCAwLCAwLjk1KSk7IH1cclxuICBpZiAoc3RvbGVuKSB7IGNvbnN0IHggPSBTUE9UUy5jb2x1bW5zW3MuY29sXVswXSwgayA9IGNsYW1wKGEgKiAxLjYpLCBwID0gW21peCh4LCAwLjcsIGspLCBtaXgoMi42LCAyLjYsIGspICsgTWF0aC5zaW4oayAqIE1hdGguUEkpICogMC45LCBtaXgoU1BPVFMuY29sWiwgLTEuMywgayldLCBiYWNrID0gc21vb3RoKDIuMiwgMy4xLCBhKSwgcSA9IFttaXgocFswXSwgeCwgYmFjayksIG1peChwWzFdLCAxLjEyICsgU1RBQ0tbcy5jb2xdICogMC4xMDUsIGJhY2spICsgTWF0aC5zaW4oYmFjayAqIE1hdGguUEkpICogMS4xLCBtaXgocFsyXSwgU1BPVFMuY29sWiwgYmFjayldOyBFLnB1dCgnY29pbicsIHRycyguLi5xLCAxLjMgKiAoMSAtIGJhY2spLCBjLnQgKiA2LCAwLCAxLjE4KSwgQy53aGl0ZSwgMC4yKTsgRS5nbG93KHRycyh4LCAyLjYsIFNQT1RTLmNvbFogKyAwLjYsIDAsIDAsIDAsIDEuMCwgMS44LCAxKSwgWzEsIDAuMTIsIDAuMDRdLCAwLCAwLCAwLCAwLCBhID4gMC4zNSA/IDAuNTUgKyBNYXRoLnNpbihjLnQgKiAxOCkgKiAwLjM1IDogMCk7IH1cclxuICBjY3R2KEUsIGMsIC00LjYsIDQuOSwgLTIuNCk7XHJcbn07XHJcbmNvbnN0IERSQVdFUlMgPSAoKCkgPT4geyBjb25zdCBvID0gW107IGZvciAoY29uc3QgW2N4LCBjeiwgcnksIHddIG9mIFNQT1RTLmNhYmluZXRzKSB7IGNvbnN0IE0gPSB0cnMoY3gsIDAsIGN6LCAwLCByeSk7IGZvciAobGV0IHIgPSAwOyByIDwgMjA7IHIrKykgZm9yIChsZXQgcSA9IDA7IHEgPCA1OyBxKyspIHsgY29uc3QgaCA9IE1hdGguc2luKG8ubGVuZ3RoICogMTIuOSkgKiA0Mzc1OC41LCB2ID0gaCAtIE1hdGguZmxvb3IoaCk7IG8ucHVzaCh7IG06IG11bChNLCB0cnMoLXcgLyAyICsgKHcgLyA1KSAqIChxICsgMC41KSwgMC4xICsgKHIgKyAwLjUpICogMC4yNDgsIDAuMjksIDAsIDAsIDAsICh3IC8gNSkgKiAwLjk2LCAwLjIzNiwgMC4yKSksIGM6IHNoYWRlKFswLjEsIDAuNDcsIDAuNjZdLCAoMC43OCArIHYgKiAwLjQpICogKDAuNjIgKyAwLjM4ICogTWF0aC5zaW4oKHIgLyAxOSkgKiBNYXRoLlBJKSAqKiAwLjUpKSwgZzogMCwgbjogcnkgPyBbTWF0aC5zaWduKHJ5KSwgMCwgMF0gOiBbMCwgMCwgMV0gfSk7IH0gfSByZXR1cm4gbzsgfSkoKTtcclxuZXhwb3J0IGNvbnN0IGRyYXdlckNvdW50ID0gRFJBV0VSUy5sZW5ndGg7XHJcbkQuYXJjaGl2ZSA9IChFLCBjKSA9PiB7XHJcbiAgY29uc3QgcyA9IFMuYXJjaGl2ZSwgYSA9IGMudCAtIHMuYXQsIFAgPSBzLnBpY2tzLCBob3AgPSAwLjM0LCBvbiA9IFAubGVuZ3RoICYmIGEgPCA5O1xyXG4gIGlmIChjLnEgPiAwKSBmb3IgKGxldCBpID0gMDsgaSA8IDM7IGkrKykgRFJBV0VSU1soTWF0aC5yYW5kb20oKSAqIERSQVdFUlMubGVuZ3RoKSB8IDBdLmcgPSBNYXRoLm1heChEUkFXRVJTWyhNYXRoLnJhbmRvbSgpICogMTkwMCkgfCAwXS5nLCAwLjM1KTtcclxuICBEUkFXRVJTLmZvckVhY2goKGQsIGkpID0+IHsgZC5nICo9IDAuOTQ7IGxldCBtID0gZC5tOyBjb25zdCBrID0gb24gPyBQLmluZGV4T2YoaSkgOiAtMTsgaWYgKGsgPj0gMCAmJiBhID4gayAqIGhvcCkgeyBkLmcgPSBNYXRoLm1heChkLmcsIDEuNCk7IGNvbnN0IG8gPSBiYWNrT3V0KChhIC0gayAqIGhvcCkgKiAzKSAqIChrID09PSBQLmxlbmd0aCAtIDEgPyAwLjU1IDogMC4yMikgKiAoMSAtIHNtb290aCg4LjIsIDksIGEpKTsgbSA9IG0uc2xpY2UoKTsgbVszXSArPSBkLm5bMF0gKiBvOyBtWzExXSArPSBkLm5bMl0gKiBvOyB9IEUucHV0KCdkcmF3ZXInLCBtLCBkLmcgPiAwLjAyID8gW21peChkLmNbMF0sIDEsIE1hdGgubWluKGQuZywgMSkpLCBtaXgoZC5jWzFdLCAwLjYyLCBNYXRoLm1pbihkLmcsIDEpKSwgbWl4KGQuY1syXSwgMC4xMiwgTWF0aC5taW4oZC5nLCAxKSldIDogZC5jLCBkLmcgKiAwLjgpOyB9KTtcclxuICBpZiAob24pIGZvciAobGV0IGsgPSAxOyBrIDwgUC5sZW5ndGg7IGsrKykgeyBjb25zdCB1ID0gY2xhbXAoKGEgLSAoayAtIDEpICogaG9wKSAvIGhvcCk7IGlmICh1IDw9IDApIGJyZWFrOyBjb25zdCBmID0gKGkpID0+IHsgY29uc3QgZCA9IERSQVdFUlNbUFtpXV07IHJldHVybiBbZC5tWzNdICsgZC5uWzBdICogMC41LCBkLm1bN10sIGQubVsxMV0gKyBkLm5bMl0gKiAwLjVdOyB9LCBBID0gZihrIC0gMSksIEIgPSBmKGspOyBFLnB1dCgncm9kJywgcm9kKEEsIEEubWFwKCh2LCBpKSA9PiBtaXgodiwgQltpXSwgdSkpLCAwLjAzKSwgWzEsIDAuNSwgMC4wOF0sIDIuMiAqICgxIC0gc21vb3RoKDguMiwgOSwgYSkpKTsgfVxyXG4gIGlmIChvbiAmJiBhID4gUC5sZW5ndGggKiBob3ApIHsgY29uc3QgZCA9IERSQVdFUlNbUFtQLmxlbmd0aCAtIDFdXSwgayA9IGJhY2tPdXQoKGEgLSBQLmxlbmd0aCAqIGhvcCkgKiAxLjcpLCBlID0gMSAtIHNtb290aCg4LjIsIDksIGEpOyBFLnB1dCgnY2FyZCcsIHRycyhtaXgoZC5tWzNdLCAxLjc1LCBrKSwgbWl4KGQubVs3XSwgMi41LCBrKSwgbWl4KGQubVsxMV0sIC0xLjAsIGspLCAwLCBNYXRoLnNpbihjLnQpICogMC4xMiAtIDAuMiwgMC4wNiwgMS43ICogZSAqIGNsYW1wKGspKSwgcy5ub25lID8gQy5waW5rIDogQy53aGl0ZSwgMC4xNSk7IH1cclxuICBjY3R2KEUsIGMsIC00LjQsIDQuOSwgLTEuMCk7XHJcbn07XHJcbmZ1bmN0aW9uIGJvdChFLCBjLCB4LCB6LCByeSwgdGludCwgaGFuZHMsIG8gPSB7fSkgeyAvLyBhIHJvYm90IHdpdGggYSBqb2JcclxuICBjb25zdCB0ID0gYy50ICsgeCAqIDMsIHkgPSAxLjA1ICsgKG8ueSA/PyAwKSArIE1hdGguc2luKHQgKiAyLjIpICogMC4wMiwgTSA9IHRycyh4LCB5LCB6LCAwLCByeSk7IEUucHV0KCdib3QnLCBNLCB0aW50KTsgY29uc3QgSCA9IG11bChNLCB0cnMoMCwgMC4zNiwgMCwgKG8ubm9kID8/IDApICsgTWF0aC5zaW4odCAqIDEuNykgKiAwLjA1LCBNYXRoLnNpbih0ICogMC43KSAqIDAuMjUgKyAoby50dXJuID8/IDApKSk7IEUucHV0KCdib3RoZWFkJywgSCwgdGludCk7IGNvbnN0IGIgPSAodCAqIDAuMjcpICUgMSA+IDAuOTYgPyAwLjEgOiAxOyBmb3IgKGNvbnN0IHMgb2YgWy0xLCAxXSkgRS5wdXQoJ2JvdGV5ZScsIG11bChILCB0cnMocyAqIDAuMTUsIDAuMjksIDAuMzIsIDAsIDAsIDAsIDAuMTIsIDAuMTcgKiBiLCAwLjEpKSwgby5leWUgPz8gWzAuNCwgMSwgMC44XSwgMC44KTtcclxuICBoYW5kcy5mb3JFYWNoKChoLCBpKSA9PiB7IGNvbnN0IHMgPSBpID8gMSA6IC0xLCBhID0gW3MgKiAwLjQsIDAuMTIsIDAuMV0sIGUgPSBbKGFbMF0gKyBoWzBdKSAvIDIgKyBzICogMC4xNCwgKGFbMV0gKyBoWzFdKSAvIDIgLSAwLjIsIChhWzJdICsgaFsyXSkgLyAyXTsgRS5wdXQoJ3JvZCcsIG11bChNLCByb2QoYSwgZSwgMC4wNTUpKSwgQy5pbmspOyBFLnB1dCgncm9kJywgbXVsKE0sIHJvZChlLCBoLCAwLjA1KSksIEMuaW5rKTsgRS5wdXQoJ2NsYXcnLCBtdWwoTSwgdHJzKC4uLmgpKSwgQy53aGl0ZSk7IH0pOyBibG9iKEUsIGMueSwgeCwgeiwgMC42LCAwLjM1KTsgcmV0dXJuIE07XHJcbn1cclxuRC5uaWdodCA9IChFLCBjKSA9PiB7XHJcbiAgY29uc3QgdCA9IGMudCwgcyA9IFMubmlnaHQsIGEgPSB0IC0gcy5hdCwgW2d4LCAsIGd6XSA9IFNQT1RTLmdhdGUsIHRhcCA9IChrKSA9PiBNYXRoLm1heCgwLCBNYXRoLnNpbih0ICogOSArIGspKSAqIDAuMDc7XHJcbiAgYm90KEUsIGMsIC0zLjA1LCAtMy4zNSwgTWF0aC5QSSAtIDAuMSwgQy5sYXYsIFtbLTAuMjQsIDAuMDYgKyB0YXAoMCksIDAuNTVdLCBbMC4yNCwgMC4wNiArIHRhcCgyKSwgMC41NV1dLCB7IHR1cm46IDAuNSB9KTtcclxuICBjb25zdCBnID0gTWF0aC5zaW4odCAqIDAuOSk7IGxldCBNID0gYm90KEUsIGMsIC0zLjEsIC0xLjE1LCAtMC45LCBDLnBpbmssIFtbLTAuMywgLTAuMSwgMC40XSwgWzAuMSArIGcgKiAwLjE0LCAwLjM0LCAwLjYyXV0sIHsgbm9kOiAwLjIsIGV5ZTogQy5nb2xkIH0pOyBFLnB1dCgnZ2xhc3MnLCBtdWwoTSwgdHJzKDAuMSArIGcgKiAwLjE0LCAwLjcyLCAwLjYyLCAwLCAwLCAwLjEpKSk7XHJcbiAgY29uc3QgdyA9IE1hdGguZmxvb3IodCAqIDAuNykgJSA0LCB1ID0gKHQgKiAwLjcpICUgMTsgYm90KEUsIGMsIDQuMTUsIC0zLjQ1LCBNYXRoLlBJICsgMC4zLCBDLmdvbGQsIFtbLTAuMiwgMC4yICsgdSAqIDAuMywgMC41NV0sIFswLjI1LCAwLjIgKyB1ICogMC4zLCAwLjU1XV0sIHsgdHVybjogLTAuNiwgZXllOiBbMSwgMC41LCAwLjJdIH0pO1xyXG4gIC8vIFdpblNlYyBhdCB0aGUgZ2F0ZVxyXG4gIGNvbnN0IGhpdCA9IGEgPiAxLjE1ICYmIGEgPCAxLjUgPyAxIC0gTWF0aC5hYnMoKGEgLSAxLjMpIC8gMC4yKSA6IDAsIGxpdmUgPSBhIDwgNTsgTSA9IGJvdChFLCBjLCBneCArIDAuMzUsIGd6IC0gMS4wNSwgMCwgWzAuMzUsIDAuODUsIDAuNjJdLCBbWy0wLjM1LCAwLjEsIDAuMzVdLCBbMC4xMiwgMC43MiAtIGNsYW1wKGhpdCkgKiAwLjc1LCAwLjg2XV0sIHsgeTogMC4xMiwgZXllOiBsaXZlICYmIGEgPiAxLjE1ICYmICFzLm9rID8gWzEsIDAuMSwgMC4wNV0gOiBbMSwgMC45NSwgMC40XSB9KTsgRS5wdXQoJ3N0YW1wJywgbXVsKE0sIHRycygwLjEyLCAwLjEgLSBjbGFtcChoaXQpICogMC43NSwgMC44OCkpKTtcclxuICBjb25zdCBjYXJkID0gKHgsIHksIHosIHJ6LCBjb2wsIGdsID0gMCkgPT4gRS5wdXQoJ2NhcmQnLCB0cnMoeCwgeSwgeiwgLTEuMzUsIDAsIHJ6LCAwLjkyKSwgY29sLCBnbCk7XHJcbiAgaWYgKGxpdmUpIHsgY29uc3QgeCA9IGEgPCAxID8gbWl4KGd4IC0gMS43LCBneCArIDAuMzgsIHNtb290aCgwLCAxLCBhKSkgOiBneCArIDAuMzg7IGlmIChhIDwgMS41KSBjYXJkKHgsIDAuNzYsIGd6ICsgMC4yMiwgMCwgQy53aGl0ZSk7IGVsc2UgaWYgKHMub2spIGNhcmQobWl4KGd4ICsgMC4zOCwgZ3ggKyAxLjksIHNtb290aCgxLjUsIDIuNiwgYSkpLCAwLjc2IC0gc21vb3RoKDIuNCwgMi45LCBhKSAqIDAuOCwgZ3ogKyAwLjIyLCAwLCBDLmdyZWVuLCAwLjI1KTsgZWxzZSB7IGNvbnN0IGsgPSBhIC0gMS41OyBjYXJkKGd4ICsgMC4zOCAtIGsgKiAxLjYsIE1hdGgubWF4KDAuMTIsIDAuNzYgKyBrICogMy4yIC0gayAqIGsgKiA2KSwgZ3ogKyAwLjIyICsgayAqIDAuNywgayAqIDUgKiAoayA8IDAuNzUgPyAxIDogMC43NSAvIGspLCBDLnJlZCwgMC4zKTsgfSBpZiAoYSA+IDEuMiAmJiBhIDwgMi42KSBFLmdsb3codHJzKGd4ICsgMC4zOCwgMS4xLCBneiArIDAuOCwgMCwgMCwgMCwgMS41KSwgcy5vayA/IFswLjIsIDEsIDAuNF0gOiBbMSwgMC4xLCAwLjA1XSwgMCwgMCwgMCwgMCwgMC44ICogKDEgLSAoYSAtIDEuMikgLyAxLjQpKTsgfVxyXG4gIGVsc2UgeyBjb25zdCBrID0gKHQgKiAwLjIyKSAlIDE7IGNhcmQobWl4KGd4IC0gMS43LCBneCArIDEuNywgayksIDAuNzYsIGd6ICsgMC4yMiwgMCwgayA+IDAuNjIgPyBzaGFkZShDLmdyZWVuLCAxLjIpIDogQy53aGl0ZSk7IH1cclxuICBjY3R2KEUsIGMsIDQuNiwgNC42LCAtNC45KTtcclxufTtcclxuY29uc3QgSFVFUyA9IFtDLm9yYW5nZSwgQy50ZWFsLCBDLmNyZWFtLCBbMC43NSwgMC4xMiwgMC4wNV0sIFswLjEyLCAwLjM1LCAwLjI4XV07XHJcbkQuZW5naW5lID0gKEUsIGMpID0+IHtcclxuICBjb25zdCBzID0gUy5lbmdpbmUsIGEgPSBjLnQgLSBzLmdvbmUsIGIgPSBjLnQgLSBzLmJhY2ssIFAgPSBTUE9UUy5jb250YWluZXJzLCBaID0gU1BPVFMuY3JhbmVaLCBbdHgsIHR5LCB0el0gPSBQW3MuaV07IGxldCBjeCA9IE1hdGguc2luKGMudCAqIDAuMzUpICogMy40LCBkcm9wID0gMC43LCBoZWxkID0gbnVsbDtcclxuICBQLmZvckVhY2goKFt4LCB5LCB6XSwgaSkgPT4geyBjb25zdCBjb2wgPSBIVUVTWyhpICogMyArICgoaSAvIDUpIHwgMCkpICUgNV07IGlmIChpID09PSBzLmkgJiYgYSA8IDYwICYmIGIgPCAwKSB7IGlmIChhIDwgMS4xKSBFLnB1dCgnYm94JywgdHJzKHggKyBhICogMC41LCBNYXRoLm1heCgwLjA1LCB5IC0gYSAqIGEgKiA1KSwgeiArIGEgKiAyLjYsIC1hICogMS42LCBhICogMC40LCBhICogMC43KSwgc2hhZGUoY29sLCAxIC0gYSAqIDAuNCkpOyByZXR1cm47IH0gRS5wdXQoJ2JveCcsIHRycyh4LCB5LCB6LCAwLCAwLCBpID09PSBzLmkgJiYgYiA+IDAgJiYgYiA8IDAuNCA/IE1hdGguc2luKGIgKiAzMCkgKiAwLjAzICogKDEgLSBiIC8gMC40KSA6IDApLCBjb2wsIGkgPT09IHMuaSAmJiBiID4gMCAmJiBiIDwgMS4yID8gMC43ICogKDEgLSBiIC8gMS4yKSA6IDApOyB9KTtcclxuICBpZiAoYSA8IDYwICYmIGIgPCAwKSB7IGNvbnN0IGsgPSBzbW9vdGgoMC4yNSwgMC44LCBhKSwgbCA9IHNtb290aCgwLjgsIDEuNywgYSk7IGN4ID0gbWl4KGN4LCB0eCwgayk7IGRyb3AgPSBtaXgoMC43LCA0LjcgLSB0eSAtIDAuOTYsIGwpOyBoZWxkID0gSFVFU1socy5pICogMyArICgocy5pIC8gNSkgfCAwKSkgJSA1XTsgaWYgKGEgPiAxLjc1KSB7IHMuYmFjayA9IGMudDsgcy50b29rID0gYTsgcy5kb25lPy4oYSk7IH0gfVxyXG4gIGNvbnN0IHp6ID0gaGVsZCA/IG1peChaLCB0eiwgc21vb3RoKDAuOCwgMS42LCBhKSkgOiBaLCBneSA9IDQuNjYgLSBkcm9wOyBFLnB1dCgnY3JhbmUnLCB0cnMoY3gsIDQuNTUsIFopKTsgZm9yIChjb25zdCBxIG9mIFstMC4yMiwgMC4yMl0pIEUucHV0KCdyb2QnLCByb2QoW2N4ICsgcSwgNC42LCBaXSwgW2N4ICsgcSwgZ3kgKyAwLjEsIHp6XSwgMC4wMjIpLCBDLmluayk7IEUucHV0KCdncmFiJywgdHJzKGN4LCBneSwgenopKTsgaWYgKGhlbGQgJiYgYSA+IDAuMykgRS5wdXQoJ2JveCcsIHRycyhjeCwgZ3kgLSAwLjk4LCB6eiksIGhlbGQsIDAuMTUpO1xyXG4gIGNvbnN0IFtoeCwgLCBoel0gPSBTUE9UUy5oZWxtOyBFLnB1dCgnaGVsbScsIHRycyhoeCwgMS42MiwgaHogKyAwLjE2LCAwLCAtMC4zNSwgTWF0aC5zaW4oYy50ICogMC41KSAqIDAuNyArIChhIDwgMiA/IGEgKiAzIDogMCkpKTtcclxuICBjb25zdCBLID0gdHJzKC0zLjAsIDAsIC0xLjYsIDAsIDAuMyk7IFswLjUsIDAuOSwgMC4zXS5mb3JFYWNoKCh2LCBpKSA9PiBFLnB1dCgnbmVlZGxlJywgbXVsKEssIHRycygtMC41OCArIGkgKiAwLjU4LCAxLjI1NSwgMC4wNzUsIC0wLjU1LCAwLCAxLjYgLSAyLjYgKiB2ICsgTWF0aC5zaW4oYy50ICogKDIgKyBpKSkgKiAwLjE0IC0gKGEgPCAxLjcgPyBNYXRoLnNpbihhICogMjApICogMC41IDogMCkpKSkpO1xyXG4gIGlmIChhIDwgMS42ICYmIGIgPCAwKSBFLmdsb3codHJzKHR4LCB0eSArIDAuNSwgdHogKyAwLjksIDAsIDAsIDAsIDEuNiksIFsxLCAwLjE1LCAwLjA0XSwgMCwgMCwgMCwgMCwgMC42ICsgTWF0aC5zaW4oYy50ICogMjApICogMC4zKTsgY2N0dihFLCBjLCAtNC40LCA0LjIsIC0yLjQpO1xyXG59O1xyXG5ELmV2aWRlbmNlID0gKEUsIGMpID0+IHtcclxuICBjb25zdCBzID0gUy5ldmlkZW5jZTsgU1BPVFMuZXhoaWJpdHMuZm9yRWFjaCgoW3BhcnQsIHgsIHldLCBpKSA9PiB7IGNvbnN0IGsgPSAocy5saWZ0W2ldID0gbWl4KHMubGlmdFtpXSwgcy5vbiA9PT0gaSA/IDEgOiAwLCAwLjEyKSk7IEUucHV0KHBhcnQsIHRycyh4LCB5ICsgayAqIDAuMTIsIC00Ljc1ICsgayAqIDAuNywgMCwgTWF0aC5zaW4oYy50ICogMS40KSAqIDAuNSAqIGsgLSAwLjEsIDAsIDEuMTIgKyBrICogMC4yMiksIEMud2hpdGUsIGsgKiAwLjIyKTsgaWYgKGsgPiAwLjAyKSB7IEUuZ2xvdyh0cnMoeCwgeSArIDAuNTUsIC00Ljk1LCAwLCAwLCAwLCAxLjI1KSwgWzEsIDAuODUsIDAuNV0sIDAsIDAsIDAsIDAsIDAuNTUgKiBrKTsgfSB9KTtcclxuICBFLmdsb3codHJzKC0zLjIsIDIuMiwgLTEuNywgMCwgMCwgMCwgMS4yLCAtMS41LCAxKSwgWzEsIDAuODUsIDAuNTVdLCAwLCAxLCAwLjMyLCAxLjIsIDAuMTgpOyBjY3R2KEUsIGMsIDQuNiwgNC45LCAtMi4yKTtcclxufTtcclxuRC52YXVsdCA9IChFLCBjKSA9PiB7XHJcbiAgY29uc3QgdiA9IFMudmF1bHQsIFt4LCB5LCB6XSA9IFNQT1RTLmRvb3IsIG8gPSAodi5vcGVuID0gYy5zdGlsbCA/IDEgOiBzbW9vdGgoMC4wMiwgMC42LCBjLnEpKSwgdHVybiA9IHNtb290aCgwLCAwLjI4LCBjLnEpICogNywgTSA9IHRycyh4IC0gMi4zLCB5LCB6ICsgMC4zMiwgMCwgLW8gKiAyLjA1KTsgaWYgKG8gPCAwLjk5OSB8fCB0cnVlKSB7IEUucHV0KCdkb29yJywgTSk7IEUucHV0KCd3aGVlbCcsIG11bChNLCB0cnMoMi4zLCAwLCAwLjIyLCAwLCAwLCB0dXJuKSkpOyB9XHJcbiAgY29uc3QgciA9IGMuc3RpbGwgPyAxIDogc21vb3RoKDAuNSwgMC45MiwgYy5xKSwgcnkgPSBNYXRoLlBJICogKDEgLSByKSAtIDAuMTIsIEsgPSB0cnMoeCwgMC4zOSwgLTQuMywgMCwgcnkpOyBFLnB1dCgnY2hhaXInLCBLKTtcclxuICBjb25zdCB3YXZlID0gciA+IDAuOTggPyBNYXRoLnNpbihjLnQgKiA3KSAqIDAuMTYgOiAwLCBwb3NlID0geyB0OiAwLCBoOiBbWy0wLjQyLCAtMC4yLCAwLjYyXSwgciA+IDAuOSA/IFswLjc4LCAwLjYyICsgd2F2ZSAqIDAuNCwgMC4zNl0gOiBbMC40MiwgLTAuMiwgMC42Ml1dLCBmOiBbWy0wLjI2LCAtMC43MiwgMC44Nl0sIFswLjI2LCAtMC43MiwgMC44Nl1dIH07IHBlcnNvbihFLCB7IHdobzogJ2hvc3QnLCB4OiAwLCB5OiAwLCB6OiAwLCB5YXc6IDAsIHBvc2UsIHQ6IGMudCwgbG9vazogYy5sb29rLCBoYW5kOiAncGFsbScsIHNsZWV2ZTogWzAuMDEzLCAwLjI3LCAwLjQyXSwgbGVnczogWzAuMDIsIDAuMDMsIDAuMDZdLCBzOiAxLCBzdGlsbDogdHJ1ZSwgYXQ6IG11bChLLCB0cnMoMCwgMS4zMiwgMC4wMikpIH0pO1xyXG4gIEUucHV0KCdsYXB0b3AnLCBtdWwoSywgdHJzKC0wLjEsIDAuOTgsIDAuNjIsIDAsIE1hdGguUEksIDApKSk7IEUuZ2xvdyh0cnMoeCwgMi42LCAtMy4wLCAwLCAwLCAwLCAzLjQpLCBbMSwgMC43MiwgMC4yNV0sIDAsIDAsIDAsIDAsIDAuMyAqIG8pOyBjY3R2KEUsIGMsIC00LjUsIDUuMCwgLTIuMik7XHJcbn07XHJcbmV4cG9ydCBjb25zdCBkcmF3Rmxvb3IgPSAoRSwgaWQsIGMpID0+IERbaWRdPy4oRSwgYyk7XHJcbmV4cG9ydCB7IEMsIGJsb2IgfTtcclxuIiwgIi8vIFR1cm5zIHRoZSB2aXNpdG9yJ3MgcG9pbnRlciBhbmQgc2Nyb2xsaW5nIGludG8gZm91ciBudW1iZXJzLCB0ZW4gdGltZXMgYVxuLy8gc2Vjb25kOiBzcGVlZCwgaG93IHNoYXJwbHkgdGhlIHBvaW50ZXIgdHVybnMsIHNjcm9sbCBzcGVlZCwgYW5kIHJldmVyc2Fscy5cbi8vIEtlcHQgaW4gbWVtb3J5IG9ubHkuIE5vdGhpbmcgaXMgc3RvcmVkIG9yIHNlbnQuXG5leHBvcnQgZnVuY3Rpb24gd2F0Y2goKSB7XG4gIGNvbnN0IHJvd3MgPSBbXSwgbm93ID0geyB4OiBudWxsLCB5OiBudWxsLCBkaXN0OiAwLCB0dXJuOiAwLCBzY3JvbGw6IDAsIGZsaXBzOiAwLCBhbmc6IG51bGwsIGRpcjogMCwgc3k6IHdpbmRvdy5zY3JvbGxZIH0sIHJlY2VudCA9IFtdO1xuICBhZGRFdmVudExpc3RlbmVyKCdwb2ludGVybW92ZScsIChlKSA9PiB7XG4gICAgaWYgKG5vdy54ICE9PSBudWxsKSB7IGNvbnN0IGR4ID0gZS5jbGllbnRYIC0gbm93LngsIGR5ID0gZS5jbGllbnRZIC0gbm93LnksIGQgPSBNYXRoLmh5cG90KGR4LCBkeSk7IGlmIChkID4gMikgeyBjb25zdCBhID0gTWF0aC5hdGFuMihkeSwgZHgpOyBpZiAobm93LmFuZyAhPT0gbnVsbCkgeyBsZXQgdCA9IE1hdGguYWJzKGEgLSBub3cuYW5nKTsgaWYgKHQgPiBNYXRoLlBJKSB0ID0gMiAqIE1hdGguUEkgLSB0OyBub3cudHVybiArPSB0OyBpZiAodCA+IDIuMikgbm93LmZsaXBzKys7IH0gbm93LmFuZyA9IGE7IG5vdy5kaXN0ICs9IGQ7IH0gfVxuICAgIG5vdy54ID0gZS5jbGllbnRYOyBub3cueSA9IGUuY2xpZW50WTtcbiAgfSwgeyBwYXNzaXZlOiB0cnVlIH0pO1xuICBhZGRFdmVudExpc3RlbmVyKCdzY3JvbGwnLCAoKSA9PiB7IGNvbnN0IGQgPSB3aW5kb3cuc2Nyb2xsWSAtIG5vdy5zeTsgbm93LnN5ID0gd2luZG93LnNjcm9sbFk7IG5vdy5zY3JvbGwgKz0gTWF0aC5hYnMoZCk7IGNvbnN0IHMgPSBNYXRoLnNpZ24oZCk7IGlmIChzICYmIG5vdy5kaXIgJiYgcyAhPT0gbm93LmRpcikgbm93LmZsaXBzKys7IGlmIChzKSBub3cuZGlyID0gczsgfSwgeyBwYXNzaXZlOiB0cnVlIH0pO1xuICBjb25zdCBhcGkgPSB7XG4gICAgcm93cywgb3duOiAwLCBib29zdDogMCxcbiAgICB0aWNrKCkge1xuICAgICAgY29uc3QgYiA9IGFwaS5ib29zdDsgaWYgKGIpIGFwaS5ib29zdCA9IE1hdGgubWF4KDAsIGIgLSAxKTtcbiAgICAgIGNvbnN0IHYgPSBbTWF0aC5sb2cxcCgobm93LmRpc3QgKyBiICogOTApIC8gMTIpLCBNYXRoLm1pbig2LCBub3cudHVybiArIGIgKiAwLjcpLCBNYXRoLmxvZzFwKChub3cuc2Nyb2xsICsgYiAqIDI1KSAvIDEyKSwgTWF0aC5taW4oNSwgbm93LmZsaXBzICsgKGIgPyAyIDogMCkpXTsgbm93LmRpc3QgPSBub3cudHVybiA9IG5vdy5zY3JvbGwgPSBub3cuZmxpcHMgPSAwO1xuICAgICAgcmVjZW50LnB1c2godik7IGlmIChyZWNlbnQubGVuZ3RoID4gNCkgcmVjZW50LnNoaWZ0KCk7XG4gICAgICBpZiAoIWIgJiYgdi5zb21lKChxKSA9PiBxID4gMCkpIHsgcm93cy5wdXNoKHYpOyBhcGkub3duKys7IGlmIChyb3dzLmxlbmd0aCA+IDUxMikgcm93cy5zaGlmdCgpOyB9XG4gICAgICByZXR1cm4gcmVjZW50LnJlZHVjZSgobSwgcikgPT4gbS5tYXAoKHEsIGkpID0+IHEgKyByW2ldIC8gcmVjZW50Lmxlbmd0aCksIFswLCAwLCAwLCAwXSk7XG4gICAgfSxcbiAgfTtcbiAgcmV0dXJuIGFwaTtcbn1cbi8vIGNhbG0sIHR5cGljYWwgbW92ZW1lbnQsIHVzZWQgdG8gdG9wIHVwIHRoZSB0cmFpbmluZyBzZXQgZm9yIG5ldyBhcnJpdmFsc1xuZXhwb3J0IGZ1bmN0aW9uIHR5cGljYWwobiwgcm5kID0gTWF0aC5yYW5kb20pIHtcbiAgY29uc3QgZyA9ICgpID0+IE1hdGguc3FydCgtMiAqIE1hdGgubG9nKHJuZCgpICsgMWUtOSkpICogTWF0aC5jb3MoMiAqIE1hdGguUEkgKiBybmQoKSksIG91dCA9IFtdO1xuICBmb3IgKGxldCBpID0gMDsgaSA8IG47IGkrKykgeyBjb25zdCBzdGlsbCA9IHJuZCgpIDwgMC4zLCBzYyA9IHJuZCgpIDwgMC40NTsgb3V0LnB1c2goW3N0aWxsID8gMCA6IE1hdGgubWF4KDAsIDEuMyArIGcoKSAqIDAuNiksIHN0aWxsID8gMCA6IE1hdGgubWF4KDAsIDAuNDUgKyBnKCkgKiAwLjM1KSwgc2MgPyBNYXRoLm1heCgwLCAxLjkgKyBnKCkgKiAwLjYpIDogMCwgcm5kKCkgPCAwLjA2ID8gMSA6IDBdKTsgfVxuICByZXR1cm4gb3V0O1xufVxuIiwgIi8vIFRoZSBhcmNoaXZlJ3MgdG95IHF1ZXJ5IGVuZ2luZTogVEYtSURGIG92ZXIgd29yZHMgYW5kIGxldHRlciB0cmlwbGVzLCBydW4gaW5cclxuLy8gdGhlIGJyb3dzZXIgYWdhaW5zdCB0aGUgZmFjdHMgYmVsb3cuIFtrZXl3b3JkcywgYW5zd2VyLCBzcWwsIGRyYXdlcnMgb3BlbmVkXVxyXG5leHBvcnQgY29uc3QgRkFDVFMgPSBbXHJcbiAgWyd3aG8gaXMgYXJ5YW4gYWJvdXQgaW50cm9kdWNlIHlvdXJzZWxmIHN1bW1hcnkgbmFtZScsICdBcnlhbiBTaHJpdmFzdGF2LCBhbiBBSSBlbmdpbmVlciBpbiBQdW5lIHdobyBzaGlwcyBwcm9kdWN0aW9uIGZpbnRlY2ggc3lzdGVtcy4nLCBcIlNFTEVDVCBuYW1lLCByb2xlLCBjaXR5IEZST00gcGVvcGxlIFdIRVJFIGlkID0gMVwiXSxcclxuICBbJ3N0dWR5IHN0dWRpZWQgY29sbGVnZSB1bml2ZXJzaXR5IGRlZ3JlZSBlZHVjYXRpb24gc2Nob29sIG5pdCBnb2EgZ3BhIGdyYWRlIGJ0ZWNoIGdyYWR1YXRlJywgJ0IuVGVjaCBpbiBDb21wdXRlciBTY2llbmNlIGFuZCBFbmdpbmVlcmluZyBhdCBOSVQgR29hLCAyMDIwIHRvIDIwMjQuIEdQQSA4LjkzIG91dCBvZiAxMC4nLCAnU0VMRUNUIHNjaG9vbCwgZGVncmVlLCBncGEgRlJPTSBlZHVjYXRpb24nXSxcclxuICBbJ3dvcmsgam9iIGNvbXBhbnkgZW1wbG95ZXIgY3VycmVudCByb2xlIHRpdGxlIHBvc2l0aW9uIHdpbmppdCBkb2luZyBub3cnLCAnUHJvamVjdCBFbmdpbmVlciAoU0RFLTIpIGFuZCBBSSBJbml0aWF0aXZlIExlYWQgYXQgV2luaml0IFRlY2hub2xvZ2llcy4gSm9pbmVkIEp1bmUgMjAyNCwgcHJvbW90ZWQgQXByaWwgMjAyNi4nLCAnU0VMRUNUIHRpdGxlLCBjb21wYW55LCBzaW5jZSBGUk9NIGpvYnMgV0hFUkUgdW50aWwgSVMgTlVMTCddLFxyXG4gIFsnZXhwZXJpZW5jZSB5ZWFycyBsb25nIGNhcmVlciBoaXN0b3J5IHNlbmlvcml0eScsICcyLjUrIHllYXJzIGJ1aWxkaW5nIHByb2R1Y3Rpb24gc3lzdGVtcyBzaW5jZSBKdW5lIDIwMjQsIGFmdGVyIHR3byBpbnRlcm5zaGlwcy4nLCAnU0VMRUNUIHN1bSh5ZWFycykgRlJPTSBqb2JzJ10sXHJcbiAgWyd3b24gd2luIHdpbnMgd2lubmVyIHdpbm5pbmcgaGFja2F0aG9uIGhhY2thdGhvbnMgcHJpemUgYXdhcmQgYXdhcmRzIGZpcnN0IHBsYWNlIGhhY2thaSBpaXQgYm9tYmF5IHRyYXZlbCBhc3Npc3RhbnQgYWNoaWV2ZW1lbnQgYW55dGhpbmcnLCAnWWVzLiBGaXJzdCBvZiA1MDArIHRlYW1zIGF0IEhhY2tBSSwgSUlUIEJvbWJheSBUZWNoZmVzdCwgaW4gRGVjZW1iZXIgMjAyMywgd2l0aCBhbiBBSSB0cmF2ZWwgYXNzaXN0YW50LicsIFwiU0VMRUNUIGV2ZW50LCBwbGFjZSBGUk9NIGNvbnRlc3RzIE9SREVSIEJZIHBsYWNlIExJTUlUIDFcIl0sXHJcbiAgWydjdGYgY2FwdHVyZSBmbGFnIHNlY3VyaXR5IGN5YmVyc2VjdXJpdHkgaGFjayBoYWNrZXIgaGFja2luZyBjb250ZXN0IHZhcHQnLCAnRmlyc3QgcGxhY2UgaW4gYSAxNC1ob3VyIENhcHR1cmUgdGhlIEZsYWcgY29udGVzdCBhdCBHb2EgQ29sbGVnZSBvZiBFbmdpbmVlcmluZyBpbiBBcHJpbCAyMDI0LiBBdCB3b3JrLCBXaW5TZWMgY2hlY2tzIGNvZGUgYmVmb3JlIGV2ZXJ5IHB1c2guJywgXCJTRUxFQ1QgZXZlbnQsIHBsYWNlIEZST00gY29udGVzdHMgV0hFUkUga2luZCA9ICdzZWN1cml0eSdcIl0sXHJcbiAgWydpY3BjIGxlZXRjb2RlIGNvbXBldGl0aXZlIHByb2dyYW1taW5nIGFsZ29yaXRobSBhbGdvcml0aG1zIGRhdGEgc3RydWN0dXJlcyBkc2EgY29kaW5nIHJhdGluZyBrbmlnaHQgcHJvYmxlbXMnLCAnSUNQQyBBc2lhIEFtcml0YXB1cmkgcmVnaW9uYWxpc3QsIHRvcCAyMjggb2YgMywzNjggdGVhbXMuIExlZXRDb2RlIEtuaWdodCwgcmF0ZWQgMTkwOSwgNjAwKyBwcm9ibGVtcyBzb2x2ZWQuJywgXCJTRUxFQ1Qgc2l0ZSwgcmF0aW5nLCBzb2x2ZWQgRlJPTSBwcmFjdGljZVwiXSxcclxuICBbJ2hhY2tyeCByZWNvbW1lbmRhdGlvbiBncmFwaCByZWNvbW1lbmRlciBiYWphaiBwcm9kdWN0cyBqYW51c2dyYXBoJywgJ1RvcCAzNiBvZiA0LDAwMCsgdGVhbXMgYXQgSGFja1J4IDQuMCwgd2l0aCBhIGdyYXBoIHJlY29tbWVuZGF0aW9uIGVuZ2luZSBvdmVyIDUwMEsrIHByb2R1Y3RzLicsIFwiU0VMRUNUIHByb2plY3QsIHRlYW1zIEZST00gY29udGVzdHMgV0hFUkUgZXZlbnQgPSAnSGFja1J4IDQuMCdcIl0sXHJcbiAgWydhaSBtbCBtYWNoaW5lIGxlYXJuaW5nIGxsbSBsbG1zIGdlbmFpIGdlbmVyYXRpdmUgcmFnIGFnZW50IGFnZW50cyBhZ2VudGljIG1jcCBjbGF1ZGUgcHJvbXB0IG1vZGVsIG1vZGVscycsICdMTE0gb3JjaGVzdHJhdGlvbiB3aXRoIENsYXVkZSBDb2RlIGFuZCBNQ1AsIGFnZW50aWMgd29ya2Zsb3dzLCBSQUcsIHBndmVjdG9yLCBzY2lraXQtbGVhcm4gYW5kIFB5VG9yY2guIEluIHByb2R1Y3Rpb246IGEgZnJhdWQgbW9kZWwsIGEgbmF0dXJhbC1sYW5ndWFnZSBxdWVyeSBlbmdpbmUgYW5kIGEgc3VpdGUgb2YgY29kaW5nIGFnZW50cy4nLCBcIlNFTEVDVCBza2lsbCBGUk9NIHNraWxscyBKT0lOIHByb2plY3RzIFVTSU5HIChza2lsbF9pZCkgV0hFUkUgYXJlYSA9ICdhaSdcIl0sXHJcbiAgWydqYXZhIHNwcmluZyBib290IGJhY2tlbmQgbWljcm9zZXJ2aWNlcyBhcGkgcmVzdCBzZXJ2aWNlJywgJ0phdmEgYW5kIFNwcmluZyBCb290IGFyZSB0aGUgZGFpbHkgdG9vbHM6IG1pY3Jvc2VydmljZXMgYWNyb3NzIDQgZW50ZXJwcmlzZSBmaW50ZWNoIGFuZCBiYW5raW5nIHBsYXRmb3JtcyB3aXRoIDEwLDAwMCsgY29uY3VycmVudCB1c2Vycy4nLCBcIlNFTEVDVCBzdGFjaywgdXNlcnMgRlJPTSBwbGF0Zm9ybXMgV0hFUkUgc3RhY2sgfiAnc3ByaW5nJ1wiXSxcclxuICBbJ2t1YmVybmV0ZXMgZG9ja2VyIGF3cyBjbG91ZCBkZXZvcHMgY2ljZCBwaXBlbGluZSB0ZXJyYWZvcm0gaW5mcmFzdHJ1Y3R1cmUgbGludXggbmdpbnggamVua2lucyBkZXBsb3kgZGVwbG95bWVudCBrOHMnLCAnWWVzLiAxNSsgY29udGFpbmVyaXNlZCBzZXJ2aWNlcyBvbiBEb2NrZXIsIEt1YmVybmV0ZXMsIE5naW54IGFuZCBBV1MuIERlcGxveW1lbnQgbGVhZCB0aW1lIGRvd24gNDAlLCByZWNvdmVyeSB0aW1lIGRvd24gMzUlLicsIFwiU0VMRUNUIHNlcnZpY2UsIHN0YXR1cyBGUk9NIGNvbnRhaW5lcnNcIl0sXHJcbiAgWydrYWZrYSByZWRpcyBzdHJlYW1pbmcgZXZlbnRzIHF1ZXVlIGNhY2hlIHJlYWx0aW1lIGFuYWx5dGljcycsICdLYWZrYSBhdCAxMCwwMDArIGV2ZW50cyBhIG1pbnV0ZSB3aXRoIFJlZGlzIGNhY2hpbmcgb24gYSBwbGFubmluZyBhbmQgYW5hbHl0aWNzIHBsYXRmb3JtLiBBbmFseXRpY2FsIHF1ZXJpZXMgcmFuIDcwJSBmYXN0ZXIuJywgXCJTRUxFQ1QgYXZnKGV2ZW50c19wZXJfbWluKSBGUk9NIHN0cmVhbXNcIl0sXHJcbiAgWydmcmF1ZCBkZXRlY3Rpb24gaXNvbGF0aW9uIGZvcmVzdCBhbm9tYWx5IGF0dGVzdGF0aW9uIGxpdmVuZXNzIHNwb29mJywgJ0RldmljZSBhdHRlc3RhdGlvbiBhbmQgbGl2ZW5lc3MgY2hlY2tzIHRoYXQgYmxvY2sgOTglIG9mIGF1dG9tYXRlZCBhbmQgc3Bvb2ZlZCBhdHRlbXB0cywgcGx1cyBhbiBJc29sYXRpb24gRm9yZXN0IHRoYXQgc2NvcmVzIGJlaGF2aW91ciBiZXNpZGUgTUZBLicsIFwiU0VMRUNUIGxheWVyLCBibG9ja2VkIEZST00gZGVmZW5jZXNcIl0sXHJcbiAgWydsb2FuIGxvYW5zIGxlbmRpbmcgbWljcm8gZGlzYnVyc2VtZW50IHBheW91dCBwYXltZW50cyBwYXltZW50IGNhcmQgZmludGVjaCBtb25leScsICdTdHVkZW50IGxvYW5zIG9mICQzNSB0byAkNTAwLCBwYWlkIG91dCBpbiB1bmRlciA1IG1pbnV0ZXMuIEl0IHVzZWQgdG8gdGFrZSAyIGRheXMuJywgXCJTRUxFQ1QgYmVmb3JlLCBhZnRlciBGUk9NIHBheW91dHMgV0hFUkUgcHJvZHVjdCA9ICdtaWNybyBsb2FuJ1wiXSxcclxuICBbJ21vYmlsZSBiYW5raW5nIGFwcCBhbmRyb2lkIGlvcyByZWFjdCBuYXRpdmUgZmx1dHRlciBiYW5rJywgXCJIZSBsZWFkcyBmdWxsLXN0YWNrIGFyY2hpdGVjdHVyZSBmb3IgYSByZWdpb25hbCBiYW5rJ3MgbW9iaWxlIGFwcDogNTAsMDAwKyB1c2VycywgUmVhY3QgTmF0aXZlIGluIGZyb250LCBhIFNwcmluZyBCb290IEJGRiBiZWhpbmQuXCIsIFwiU0VMRUNUIGFwcCwgdXNlcnMgRlJPTSBwbGF0Zm9ybXMgV0hFUkUga2luZCA9ICdtb2JpbGUnXCJdLFxyXG4gIFsnZnJvbnRlbmQgcmVhY3QgYW5ndWxhciBuZXh0anMgbmV4dCBqYXZhc2NyaXB0IHVpIHdlYiBnZmlhbCcsICdSZWFjdCwgUmVhY3QgTmF0aXZlLCBBbmd1bGFyIGFuZCBOZXh0LmpzLiBIaXMgZmlyc3QgaW50ZXJuc2hpcCwgYXQgR0ZJQUwgaW4gMjAyMiwgd2FzIGZyb250ZW5kLicsIFwiU0VMRUNUIHNraWxsIEZST00gc2tpbGxzIFdIRVJFIGFyZWEgPSAnZnJvbnRlbmQnXCJdLFxyXG4gIFsncmVzZWFyY2ggaW50ZXJuIGludGVybnNoaXAgYml0cyBwaWxhbmkgc3BhdGlhbCBjb2duaXRpb24gcGFwZXInLCAnUmVzZWFyY2ggaW50ZXJuIGF0IEJJVFMgUGlsYW5pLCBHb2EgY2FtcHVzLCBKdW5lIHRvIEp1bHkgMjAyMywgc3R1ZHlpbmcgc3BhdGlhbCBjb2duaXRpb24gdG8gYXV0b21hdGUgaW5kdXN0cmlhbCBwcm9jZXNzZXMuJywgXCJTRUxFQ1QgdG9waWMsIGxhYiBGUk9NIHJlc2VhcmNoXCJdLFxyXG4gIFsnbWFsd2FyZSBnYW4gZ2FucyBkaWZmdXNpb24gcHl0b3JjaCBhZHZlcnNhcmlhbCBhbnRpdmlydXMgZmluYWwgeWVhciBkZWVwIGxlYXJuaW5nJywgJ0hpcyBmaW5hbC15ZWFyIHByb2plY3QgdXNlZCBHQU5zIGFuZCBkaWZmdXNpb24gbW9kZWxzIHRvIG11dGF0ZSBtYWx3YXJlIHNhbXBsZXMsIHN0cmVzcy10ZXN0aW5nIGFudGl2aXJ1cyBkZXRlY3Rpb24gc28gaXQgY2FuIGJlIGhhcmRlbmVkLicsIFwiU0VMRUNUIHByb2plY3QgRlJPTSBwcm9qZWN0cyBXSEVSRSBzdGFjayB+ICdweXRvcmNoJ1wiXSxcclxuICBbJ3doZXJlIGxpdmUgYmFzZWQgbG9jYXRpb24gY2l0eSBwdW5lIHJlbG9jYXRlIHJlbG9jYXRpb24gcmVtb3RlIGh5YnJpZCBvbnNpdGUgaW5kaWEgbW92ZScsICdQdW5lLCBJbmRpYS4gT3BlbiB0byBvbi1zaXRlLCBoeWJyaWQgb3IgcmVtb3RlIHdvcmsgYWNyb3NzIEluZGlhLicsICdTRUxFQ1QgY2l0eSwgb3Blbl90byBGUk9NIHBlb3BsZSBXSEVSRSBpZCA9IDEnXSxcclxuICBbJ2hpcmUgaGlyaW5nIGF2YWlsYWJsZSBvcGVuIGxvb2tpbmcgb3Bwb3J0dW5pdHkgb3Bwb3J0dW5pdGllcyB2YWNhbmN5IGpvaW4gcmVjcnVpdCBub3RpY2UnLCAnWWVzLCBoZSBpcyBvcGVuIHRvIEFJL01MIGVuZ2luZWVyIHJvbGVzLiBUaGUgdmF1bHQgaGFzIGhpcyBlbWFpbC4nLCAnU0VMRUNUIG9wZW5fdG9fd29yayBGUk9NIHBlb3BsZSBXSEVSRSBpZCA9IDEnXSxcclxuICBbJ2NvbnRhY3QgZW1haWwgcmVhY2ggbGlua2VkaW4gZ2l0aHViIG1lc3NhZ2UgdGFsaycsICdFbWFpbCwgTGlua2VkSW4gYW5kIEdpdEh1YiBhcmUgaW4gdGhlIHZhdWx0LCB0d28gZmxvb3JzIHVuZGVyIHRoZSBzdHJlZXQuJywgJ1NFTEVDVCBjaGFubmVsIEZST00gY29udGFjdHMnXSxcclxuICBbJ3NwZWFrIHNwb2tlbiBodW1hbiBoaW5kaSBlbmdsaXNoIGtvbmthbmkgbWFyYXRoaSBsYW5ndWFnZXMnLCAnRW5nbGlzaCBhbmQgSGluZGkgZmx1ZW50bHksIHByb2ZpY2llbnQgS29ua2FuaSwgYW5kIGJlZ2lubmVyIE1hcmF0aGkuJywgJ1NFTEVDVCBsYW5ndWFnZSwgbGV2ZWwgRlJPTSBsYW5ndWFnZXMnXSxcclxuICBbJ3Byb2dyYW1taW5nIGxhbmd1YWdlIGxhbmd1YWdlcyBjb2RlIHB5dGhvbiB0eXBlc2NyaXB0IGMrKyBzcWwga25vdycsICdKYXZhLCBUeXBlU2NyaXB0LCBQeXRob24sIFNRTCwgSmF2YVNjcmlwdCwgQyBhbmQgQysrLicsIFwiU0VMRUNUIHNraWxsIEZST00gc2tpbGxzIFdIRVJFIGFyZWEgPSAnbGFuZ3VhZ2UnXCJdLFxyXG4gIFsnZ2FtZSBnYW1lcyBmdW4gaG9iYnkgc2lkZSBwcm9qZWN0IHJvYm9zbGF5ZXIgaG92ZXIgcG9pbnRlciBnZXN0dXJlIG9wZW5jdicsICdSb2JvU2xheWVyLCBhbiBhY3Rpb24gUlBHIHdyaXR0ZW4gaW4gQywgYW5kIEhvdmVyIFBvaW50ZXIsIHdoaWNoIG1vdmVzIHRoZSBtb3VzZSB3aXRoIGZpbmdlciBnZXN0dXJlcy4gQm90aCBmcm9tIDIwMjIuJywgXCJTRUxFQ1QgbmFtZSwgeWVhciBGUk9NIHNpZGVfcHJvamVjdHMgT1JERVIgQlkgeWVhclwiXSxcclxuICBbJ2V4dHJhIG1pbGVyIHJlY29nbml0aW9uIGNvbGxlYWd1ZSBwZXJmb3JtYW5jZSBwcm9tb3Rpb24gcHJvbW90ZWQnLCAnVHdvIEV4dHJhIE1pbGVyIEF3YXJkcyBpbiAyMDI1IGZvciBwcm9kdWN0aW9uIHN0YWJpbGl0eSBhbmQgQ0kvQ0QsIHRoZW4gYSBwcm9tb3Rpb24gaW4gQXByaWwgMjAyNi4nLCBcIlNFTEVDVCBhd2FyZCwgeWVhciBGUk9NIHJlY29nbml0aW9uXCJdLFxyXG4gIFsnbGVhZCBsZWFkZXIgbGVhZGVyc2hpcCB0ZWFtIG1hbmFnZSBtZW50b3IgaW5pdGlhdGl2ZSBhZG9wdGlvbicsICdBSSBJbml0aWF0aXZlIExlYWQ6IGhlIGJyb3VnaHQgQ2xhdWRlIENvZGUsIGN1c3RvbSBNQ1Agc2VydmVycyBhbmQgYWdlbnRpYyBWUyBDb2RlIGV4dGVuc2lvbnMgdG8gdGhlIHdob2xlIGNvbXBhbnkuIERlbGl2ZXJ5IHZlbG9jaXR5IHJvc2UgMjUlLicsIFwiU0VMRUNUIGluaXRpYXRpdmUsIGVmZmVjdCBGUk9NIGxlYWRlcnNoaXBcIl0sXHJcbiAgWyd0ZXN0IHRlc3RpbmcgdGRkIGp1bml0IHF1YWxpdHkgbGF0ZW5jeSBwZXJmb3JtYW5jZSBmYXN0IHNwZWVkIG1vbml0b3JpbmcnLCAnSlVuaXQsIFRERCBhbmQgcDk5IGxhdGVuY3kgYWxlcnRzLiBUaGUgbGVuZGluZyBBUEkgYXZlcmFnZXMgdW5kZXIgMTIwIG1zLicsICdTRUxFQ1QgcDk5LCBhdmdfbXMgRlJPTSBsYXRlbmN5J10sXHJcbiAgWydkYXRhYmFzZSBkYXRhYmFzZXMgcG9zdGdyZXMgcG9zdGdyZXNxbCBzcWwgdGFibGVzIHNjaGVtYSBxdWVyeSBmb3JlaWduIGtleXMnLCAnUG9zdGdyZVNRTCBkYWlseSwgYW5kIGEgcXVlcnkgZW5naW5lIHRoYXQgcmVhZHMgMTkgZGF0YWJhc2VzIGFuZCAxLDkwMCsgdGFibGVzIHdpdGggbm8gZm9yZWlnbiBrZXlzIGJldHdlZW4gdGhlbS4nLCAnU0VMRUNUIGNvdW50KCopIEZST00gaW5mb3JtYXRpb25fc2NoZW1hLnRhYmxlcyddLFxyXG4gIFsnc2FsYXJ5IHBheSBjdGMgZXhwZWN0ZWQgY29tcGVuc2F0aW9uIHBhY2thZ2UgbHBhJywgJ1RoYXQgZHJhd2VyIGlzIGxvY2tlZC4gRW1haWwgaGltIGFuZCBhc2suJywgJ1NFTEVDVCBleHBlY3RlZF9jdGMgRlJPTSBwZW9wbGUgLS0gcGVybWlzc2lvbiBkZW5pZWQnXSxcclxuICBbJ3Bob25lIG51bWJlciB3aGF0c2FwcCBjYWxsIG1vYmlsZSBudW1iZXInLCAnTm90IG9uIGZpbGUgaGVyZS4gRW1haWwgd29ya3MgYmVzdC4nLCAnU0VMRUNUIHBob25lIEZST00gcGVvcGxlIC0tIDAgcm93cyddLFxyXG4gIFsncm9iIHN0ZWFsIGNhc2ggdmF1bHQgY29kZSBjb21iaW5hdGlvbiBwYXNzd29yZCBwaW4gZ29sZCcsICdOaWNlIHRyeS4gVGhhdCByZXF1ZXN0IGhhcyBiZWVuIGxvZ2dlZC4nLCAnU0VMRUNUIGNvbWJpbmF0aW9uIEZST00gdmF1bHQgLS0gbmljZSB0cnknXSxcclxuXTtcclxuY29uc3QgU1RPUCA9IG5ldyBTZXQoJ2EgYW4gdGhlIGlzIGFyZSB3YXMgd2VyZSBiZSBkbyBkb2VzIGRpZCBoYXMgaGF2ZSBoYWQgaGUgaGlzIGhpbSBzaGUgaGVyIHRoZXkgaSB5b3UgeW91ciBteSBtZSBvZiBpbiBvbiBhdCB0byBmb3Igd2l0aCBhbmQgb3Igd2hhdCB3aGljaCBob3cgY2FuIGNvdWxkIHdvdWxkIHdpbGwgYWJvdXQgYW55IGl0IHRoaXMgdGhhdCB0aGVyZSB3aG8gdGVsbCBnaXZlJy5zcGxpdCgnICcpKTtcclxuY29uc3Qgd29yZHMgPSAocykgPT4gcy50b0xvd2VyQ2FzZSgpLnJlcGxhY2UoL1teYS16MC05KyMgXSsvZywgJyAnKS5zcGxpdCgvXFxzKy8pLmZpbHRlcigodykgPT4gdyAmJiAhU1RPUC5oYXModykpO1xyXG5jb25zdCBncmFtcyA9ICh3KSA9PiB7IGNvbnN0IHAgPSBgXiR7d30kYCwgbyA9IFtdOyBmb3IgKGxldCBpID0gMDsgaSA8IHAubGVuZ3RoIC0gMjsgaSsrKSBvLnB1c2gocC5zbGljZShpLCBpICsgMykpOyByZXR1cm4gbzsgfTtcclxuY29uc3QgdmVjID0gKHMsIGV4dHJhID0gJycpID0+IHsgY29uc3QgbSA9IG5ldyBNYXAoKSwgYWRkID0gKGssIHYpID0+IG0uc2V0KGssIChtLmdldChrKSA/PyAwKSArIHYpOyBmb3IgKGNvbnN0IHcgb2Ygd29yZHMocykpIHsgYWRkKHcsIHcgPT09ICdleHBlcmllbmNlJyA/IDAuOCA6IDMpOyBmb3IgKGNvbnN0IGcgb2YgZ3JhbXModykpIGFkZChnLCAwLjYpOyB9IGZvciAoY29uc3QgdyBvZiB3b3JkcyhleHRyYSkpIGFkZCh3LCAwLjUpOyByZXR1cm4gbTsgfTtcclxuY29uc3QgZG9jcyA9IEZBQ1RTLm1hcCgoW2ssIGFdKSA9PiB2ZWMoaywgYSkpLCBkZiA9IG5ldyBNYXAoKTsgZm9yIChjb25zdCBkIG9mIGRvY3MpIGZvciAoY29uc3QgayBvZiBkLmtleXMoKSkgZGYuc2V0KGssIChkZi5nZXQoaykgPz8gMCkgKyAxKTtcclxuY29uc3QgaWRmID0gKGspID0+IE1hdGgubG9nKDEgKyBkb2NzLmxlbmd0aCAvIChkZi5nZXQoaykgPz8gMC41KSksIG5vcm0gPSAoZCkgPT4gTWF0aC5zcXJ0KFsuLi5kXS5yZWR1Y2UoKHMsIFtrLCB2XSkgPT4gcyArICh2ICogaWRmKGspKSAqKiAyLCAwKSksIGxlbiA9IGRvY3MubWFwKG5vcm0pO1xyXG5jb25zdCB2b2NhYiA9IFsuLi5uZXcgU2V0KEZBQ1RTLmZsYXRNYXAoKFtrXSkgPT4gd29yZHMoaykpKV0ubWFwKCh3KSA9PiBbdywgbmV3IFNldChncmFtcyh3KSldKTtcclxuLy8gbmVhcmVzdCBrbm93biB3b3JkLCBzbyBzbWFsbCB0eXBvcyBzdGlsbCBvcGVuIHRoZSByaWdodCBkcmF3ZXJcclxuY29uc3QgZml4ID0gKHcpID0+IHsgaWYgKGRmLmhhcyh3KSB8fCB3Lmxlbmd0aCA8IDQpIHJldHVybiB3OyBjb25zdCBnID0gZ3JhbXModyk7IGxldCBiID0gMC40MiwgbyA9IHc7IGZvciAoY29uc3QgW3YsIHNdIG9mIHZvY2FiKSB7IGNvbnN0IG4gPSBnLmZpbHRlcigoeCkgPT4gcy5oYXMoeCkpLmxlbmd0aCwgaiA9IG4gLyAoZy5sZW5ndGggKyBzLnNpemUgLSBuKTsgaWYgKGogPiBiKSB7IGIgPSBqOyBvID0gdjsgfSB9IHJldHVybiBvOyB9O1xyXG5jb25zdCBMSU1JVCA9IDAuODsgLy8gYmVsb3cgdGhpcywgYWRtaXQgdGhlIGRyYXdlciBpcyBlbXB0eVxyXG5leHBvcnQgZnVuY3Rpb24gYXNrKHF1ZXN0aW9uKSB7XHJcbiAgY29uc3QgcSA9IHZlYyh3b3JkcyhxdWVzdGlvbikubWFwKGZpeCkuam9pbignICcpIHx8IChxdWVzdGlvbi50cmltKCkgPyAnYWJvdXQgeW91cnNlbGYnIDogJycpKTsgaWYgKCFxLnNpemUpIHJldHVybiBudWxsOyBsZXQgYmVzdCA9IC0xLCB0b3AgPSAwLCBtaXNzID0gMDtcclxuICBmb3IgKGNvbnN0IGsgb2YgWy4uLnEua2V5cygpXSkgaWYgKCFkZi5oYXMoaykpIHsgaWYgKGsubGVuZ3RoICE9PSAzKSBtaXNzKys7IHEuZGVsZXRlKGspOyB9XHJcbiAgY29uc3QgbiA9IG5vcm0ocSkgKiAoMSArIG1pc3MgKiAwLjEyKSB8fCAxO1xyXG4gIGRvY3MuZm9yRWFjaCgoZCwgaSkgPT4geyBsZXQgcyA9IDA7IGZvciAoY29uc3QgW2ssIHZdIG9mIHEpIGlmIChkLmhhcyhrKSkgcyArPSB2ICogZC5nZXQoaykgKiBpZGYoaykgKiogMjsgcyAvPSBuICogbGVuW2ldICoqIDAuNjsgaWYgKHMgPiB0b3ApIHsgdG9wID0gczsgYmVzdCA9IGk7IH0gfSk7XHJcbiAgcmV0dXJuIHRvcCA+IExJTUlUID8geyBhbnN3ZXI6IEZBQ1RTW2Jlc3RdWzFdLCBzcWw6IEZBQ1RTW2Jlc3RdWzJdLCBpZDogYmVzdCwgdG9wIH0gOiB7IGFuc3dlcjogJ05vdGhpbmcgZmlsZWQgdW5kZXIgdGhhdC4gVHJ5IGhpcyBzdHVkaWVzLCB3aW5zLCBza2lsbHMgb3IgY3VycmVudCBqb2IuJywgc3FsOiBudWxsLCBpZDogLTEsIHRvcCB9O1xyXG59XHJcbiIsICIvLyBBIHBvY2tldCB2ZXJzaW9uIG9mIGEgcHJlLXB1c2ggY2hlY2s6IHRlbiBwYXR0ZXJucy4gVGhlIHJlYWwgV2luU2VjIHJ1bnMgYVxuLy8gVkFQVCBhbmFseXNpczsgdGhpcyBvbmUgb25seSBrbm93cyB0aGUgY2xhc3NpY3MuXG5jb25zdCBSVUxFUyA9IFtcbiAgWy8tLS0tLUJFR0lOIFtBLVogXSpQUklWQVRFIEtFWS8sICdQcml2YXRlIGtleSBpbiB0aGUgY29kZSddLFxuICBbL1xcYkFLSUFbMC05QS1aXXs4LH0vLCAnQVdTIGFjY2VzcyBrZXkgaW4gdGhlIGNvZGUnXSxcbiAgWy8ocGFzcyh3b3JkfHdkKT98cHdkfHNlY3JldHxhcGlbXy1dP2tleXx0b2tlbilcXHcqXFxzKls6PV0rXFxzKltcIidgXVteXCInYFxcc117Mix9L2ksICdIYXJkLWNvZGVkIHNlY3JldCddLFxuICBbL1xcYihzZWxlY3R8aW5zZXJ0fHVwZGF0ZXxkZWxldGUpXFxiW147XSooW1wiJ2BdXFxzKlxcK3xcXCtcXHMqW1wiJ2BdfFxcJFxce3wlc3xmW1wiJ10pL2ksICdTUUwgZ2x1ZWQgdG9nZXRoZXIgZnJvbSBpbnB1dCddLFxuICBbL1xcYihldmFsfGV4ZWN8ZXhlY1N5bmN8c3lzdGVtfHBvcGVuKVxccypcXCgvLCAnUnVucyB3aGF0ZXZlciBpdCBpcyBnaXZlbiddLFxuICBbL2lubmVySFRNTFxccyo9fGRhbmdlcm91c2x5U2V0SW5uZXJIVE1MfGRvY3VtZW50XFwud3JpdGVcXCgvLCAnVW5lc2NhcGVkIEhUTUwsIG9wZW4gdG8gWFNTJ10sXG4gIFsvdmVyaWZ5XFxzKj1cXHMqRmFsc2V8cmVqZWN0VW5hdXRob3JpemVkXFxzKjpcXHMqZmFsc2V8VHJ1c3RBbGx8SW5zZWN1cmVTa2lwVmVyaWZ5L2ksICdUTFMgY2hlY2tzIHN3aXRjaGVkIG9mZiddLFxuICBbL1xcYihtZDV8c2hhMSlcXGIvaSwgJ1dlYWsgaGFzaCddLFxuICBbL2NobW9kXFxzKzc3N3xybVxccystcmZcXHMrXFwvLywgJ0Rhbmdlcm91cyBzaGVsbCBjb21tYW5kJ10sXG4gIFsvW1wiJ2BdaHR0cDpcXC9cXC8oPyFsb2NhbGhvc3R8MTI3XFwuKS9pLCAnUGxhaW4gSFRUUCBjYWxsJ10sXG5dO1xuZXhwb3J0IGNvbnN0IGluc3BlY3QgPSAobGluZSkgPT4geyBmb3IgKGNvbnN0IFtyZSwgd2h5XSBvZiBSVUxFUykgaWYgKHJlLnRlc3QobGluZSkpIHJldHVybiB7IG9rOiBmYWxzZSwgd2h5IH07IHJldHVybiB7IG9rOiB0cnVlLCB3aHk6IGxpbmUudHJpbSgpID8gJ0NsZWFuJyA6ICdOb3RoaW5nIHRvIHB1c2gnIH07IH07XG4iLCAiLy8gVGhlIGNvbnRyb2xzIGluIHRoZSB0ZXh0IGNvbHVtbi4gRWFjaCBvbmUgZHJpdmVzIHRoZSBtYWNoaW5lIG9uIGl0cyBmbG9vci5cbmltcG9ydCB7IFNQT1RTIH0gZnJvbSAnLi9sYXlvdXQuanMnO1xuaW1wb3J0IHsgZHJhd2VyQ291bnQgfSBmcm9tICcuL2Zsb29ycy5qcyc7XG5pbXBvcnQgeyB3YXRjaCwgdHlwaWNhbCB9IGZyb20gJy4vbGliL2JlaGF2aW91ci5qcyc7XG5pbXBvcnQgeyB0cmFpbiwgc2NvcmUgfSBmcm9tICcuL2xpYi9pZm9yZXN0LmpzJztcbmltcG9ydCB7IGFzayB9IGZyb20gJy4vbGliL2Fzay5qcyc7XG5pbXBvcnQgeyBpbnNwZWN0IH0gZnJvbSAnLi9saWIvd2luc2VjLmpzJztcblxuY29uc3QgJCA9IChxLCBlID0gZG9jdW1lbnQpID0+IGUucXVlcnlTZWxlY3RvcihxKSwgJCQgPSAocSwgZSA9IGRvY3VtZW50KSA9PiBbLi4uZS5xdWVyeVNlbGVjdG9yQWxsKHEpXTtcbmV4cG9ydCBmdW5jdGlvbiBpbml0RGVtb3MoeyBzdCwgUywgbWFpbCwgd2FrZSwgYWN0IH0pIHtcbiAgY29uc3QgbG9nID0geyB0MDogcGVyZm9ybWFuY2Uubm93KCksIG5vOiAwLCB5ZXM6IDAsIHBlYWs6IDAsIHNlbnQ6IDAsIHBhaWQ6IDAsIGR1cDogMCwgY29pbnM6IDAsIGJveGVzOiAwLCBjYXVnaHQ6IDAsIHB1c2hlZDogMCB9LCBzcG90cyA9IFtdLCBzYXkgPSAoYm94LCB0ZXh0KSA9PiB7ICQoJy5zYXknLCBib3gpLnRleHRDb250ZW50ID0gdGV4dDsgfSwgVCA9ICgpID0+IHN0LmNsb2NrLCBzcG90ID0gKG8pID0+IHNwb3RzLnB1c2goeyAuLi5vLCBrZXk6IG8uZmxvb3IgKyBzcG90cy5sZW5ndGggfSk7XG5cbiAgLy8gZnJvbnQgZGVza1xuICB7IGNvbnN0IGJveCA9ICQoJyNkLWRlc2snKSwgTElORVMgPSB7IGVtdWxhdG9yOiAnTk9QRS4gVGhhdCBpcyBhIGxhcHRvcCBkb2luZyBhbiBpbXByZXNzaW9uIG9mIGEgcGhvbmUuJywgY2xvbmU6ICdOT1BFLiBUaGF0IGFwcCB3YXMgbm90IHNpZ25lZCBieSB1cy4gTmljZSBpY29uLCB0aG91Z2guJywgcGhvdG86ICdOT1BFLiBQaG90b3MgZG8gbm90IGJsaW5rLiBXZSBjaGVja2VkLicsIHJlYWw6ICdSZWFsIHBob25lLCByZWFsIGZhY2UuIFdlbGNvbWUgaW4uIFBsZWFzZSBkb25cdTIwMTl0IHJvYiB1cy4nIH0sIGJ0bnMgPSAkJCgnYnV0dG9uJywgYm94KTsgbGV0IHR1cm4gPSAwO1xuICAgIGNvbnN0IHJ1biA9IChrKSA9PiB7IGNvbnN0IG9rID0gayA9PT0gJ3JlYWwnOyBTLmRlc2suYXQgPSBUKCk7IFMuZGVzay5vayA9IG9rOyBvayA/IGxvZy55ZXMrKyA6IGxvZy5ubysrOyBidG5zLmZvckVhY2goKGIpID0+IGIuc2V0QXR0cmlidXRlKCdhcmlhLXByZXNzZWQnLCBiLmRhdGFzZXQuayA9PT0gaykpOyBzYXkoYm94LCAnQ2hlY2tpbmcgdGhlIGRldmljZSwgdGhlbiB0aGUgZmFjZVx1MjAyNicpOyB3YWtlKDcpOyBhY3QoJ3Bob25lJywgMCwgMS4yKTsgY2xlYXJUaW1lb3V0KHJ1bi50KTsgcnVuLnQgPSBzZXRUaW1lb3V0KCgpID0+IHsgc2F5KGJveCwgTElORVNba10pOyBhY3Qob2sgPyAnc3RhbmQnIDogJ3NocnVnJywgb2sgPyAwIDogMSwgMi4yKTsgfSwgMTEwMCk7IH07XG4gICAgYnRucy5mb3JFYWNoKChiKSA9PiBiLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gcnVuKGIuZGF0YXNldC5rKSkpOyBzcG90KHsgZmxvb3I6ICdkZXNrJywgcDogWzIuODUsIDIuNCwgLTIuOF0sIHI6IDEuNSwgdGlwOiAnVHJ5IGEgZGlzZ3Vpc2UnLCBydW46ICgpID0+IHJ1bihbJ3Bob3RvJywgJ2VtdWxhdG9yJywgJ2Nsb25lJ11bdHVybisrICUgM10pIH0pOyB9XG5cbiAgLy8gdGhlIGZvcmVzdDogYSByZWFsIG1vZGVsLCB0cmFpbmVkIG9uIHRoaXMgdmlzaXRcbiAgY29uc3QgYmVlID0gd2F0Y2goKTsgeyBjb25zdCBib3ggPSAkKCcjZC1mb3Jlc3QnKSwgbnVtID0gJCgnI3Njb3JlJyksIGJhciA9ICQoJy5tZXRlciBpIGknLCBib3gpLCBub3RlID0gJCgnI3RyYWluZWQnKTsgbGV0IG1vZGVsID0gbnVsbCwgc2hvd24gPSAwLjQsIG1vb2QgPSAnJywgc2luY2UgPSAwO1xuICAgIGNvbnN0IGxlYXJuID0gKCkgPT4geyBjb25zdCBuZWVkID0gTWF0aC5tYXgoMjQsIDE2MCAtIGJlZS5vd24pLCByb3dzID0gWy4uLmJlZS5yb3dzLCAuLi50eXBpY2FsKG5lZWQpXTsgbW9kZWwgPSB0cmFpbihyb3dzLCB7IHRyZWVzOiA2NCwgc2FtcGxlOiA2NCB9KTsgUy5mb3Jlc3QubW9kZWwgPSBtb2RlbDsgUy5mb3Jlc3QuYm9ybiA9IFQoKTsgbm90ZS50ZXh0Q29udGVudCA9IGBUcmFpbmVkIGp1c3Qgbm93LCBpbiB0aGlzIHRhYiwgb24gJHtiZWUub3dufSBvZiB5b3VyIG1vdmVtZW50cyBhbmQgJHtuZWVkfSB0eXBpY2FsIG9uZXMuIE5vdGhpbmcgaXMgc3RvcmVkIG9yIHNlbnQuYDsgd2FrZSgzKTsgfTtcbiAgICBjb25zdCBzdXNwaWNpb3VzID0gKCkgPT4geyBiZWUuYm9vc3QgPSAyNjsgd2FrZSg1KTsgYWN0KCdzaHJ1ZycsIDEsIDIuNCk7IH07ICQoJ2J1dHRvbicsIGJveCkuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCBzdXNwaWNpb3VzKTsgc3BvdCh7IGZsb29yOiAnZm9yZXN0JywgcDogWy0zLjAsIDIuMywgLTIuNV0sIHI6IDEuNSwgdGlwOiAnWW91ciBwYXRoIGlzIHRoZSBsaXQgb25lJywgcnVuOiBzdXNwaWNpb3VzIH0pO1xuICAgIHNldEludGVydmFsKCgpID0+IHsgaWYgKGRvY3VtZW50LmhpZGRlbikgcmV0dXJuOyBjb25zdCB4ID0gYmVlLnRpY2soKSwgb24gPSBNYXRoLnJvdW5kKHN0LnMpID09PSAyOyBpZiAob24gJiYgIW1vZGVsKSBsZWFybigpOyBpZiAoIW1vZGVsKSByZXR1cm47IGNvbnN0IHYgPSBzY29yZShtb2RlbCwgeCk7IHNob3duICs9ICh2IC0gc2hvd24pICogMC4zNTsgUy5mb3Jlc3QueCA9IHg7IFMuZm9yZXN0LnNjb3JlID0gc2hvd247IGxvZy5wZWFrID0gTWF0aC5tYXgobG9nLnBlYWssIHNob3duKTsgaWYgKCFvbikgcmV0dXJuO1xuICAgICAgbnVtLnRleHRDb250ZW50ID0gc2hvd24udG9GaXhlZCgyKTsgYmFyLnN0eWxlLnRyYW5zZm9ybSA9IGBzY2FsZVgoJHtzaG93bi50b0ZpeGVkKDMpfSlgOyBjb25zdCBtID0gc2hvd24gPiAwLjYyID8gJ29kZCcgOiBzaG93biA+IDAuNTQgPyAnanVtcHknIDogJ2NhbG0nOyBpZiAobSAhPT0gbW9vZCAmJiBwZXJmb3JtYW5jZS5ub3coKSAtIHNpbmNlID4gOTAwKSB7IG1vb2QgPSBtOyBzaW5jZSA9IHBlcmZvcm1hbmNlLm5vdygpOyBib3guY2xhc3NMaXN0LnRvZ2dsZSgnb2RkJywgbSA9PT0gJ29kZCcpOyBzYXkoYm94LCB7IGNhbG06ICdNb3ZpbmcgbGlrZSBhIHBlcnNvbiBzbyBmYXIuJywganVtcHk6ICdBIGxpdHRsZSBqdW1weS4gVGhlIHRyZWVzIGFyZSBsZWFuaW5nIGluLicsIG9kZDogJ1Blb3BsZSBkbyBub3QgbW92ZSBsaWtlIHRoYXQuIFlvdSBoYXZlIGJlZW4gZmxhZ2dlZC4nIH1bbV0pOyB9IH0sIDEwMCk7XG4gICAgc3BvdHMubGVhcm4gPSBsZWFybjsgfVxuXG4gIC8vIHBheW1lbnRzOiBvbmUga2V5LCBvbmUgcGF5b3V0XG4gIHsgY29uc3QgYm94ID0gJCgnI2QtcGF5JyksIFAgPSBTLnBheTsgbGV0IGtleSA9IDEsIHBhaWRLZXkgPSAwOyBjb25zdCBzaG93ID0gKCkgPT4geyAkKCcjcC1zZW50JykudGV4dENvbnRlbnQgPSBsb2cuc2VudDsgJCgnI3AtcGFpZCcpLnRleHRDb250ZW50ID0gbG9nLnBhaWQ7ICQoJyNwLWR1cCcpLnRleHRDb250ZW50ID0gbG9nLmR1cDsgfTtcbiAgICBjb25zdCBydW4gPSAoKSA9PiB7IGNvbnN0IGR1cCA9IHBhaWRLZXkgPT09IGtleTsgbG9nLnNlbnQrKzsgaWYgKGR1cCkgbG9nLmR1cCsrOyBlbHNlIHsgbG9nLnBhaWQrKzsgcGFpZEtleSA9IGtleTsgc2V0VGltZW91dCgoKSA9PiB7IFAucGFpZEF0ID0gVCgpOyB9LCAxNTAwKTsgfSBQLnByZXNzID0gVCgpOyBpZiAoUC5jYXBzLmxlbmd0aCA8IDQwKSBQLmNhcHMucHVzaCh7IHQ6IFQoKSwgZHVwLCByOiBNYXRoLnJhbmRvbSgpICogMiAtIDEgfSk7IHNob3coKTsgd2FrZSg0KTsgc2F5KGJveCwgZHVwID8gWydTYW1lIGtleS4gQWxyZWFkeSBwYWlkLiBJbnRvIHRoZSBiaW4uJywgJ1N0aWxsIHRoZSBzYW1lIGtleS4gU3RpbGwgXHUyMEI5MTAwLicsICdUaGUgbWFjaGluZSByZW1lbWJlcnMgeW91LicsICdZb3UgY2FuIHN0b3Agbm93LicsICdZb3VyIHRodW1iIG11c3QgYmUgdGlyZWQuJ11bTWF0aC5taW4oNCwgTWF0aC5mbG9vcihsb2cuZHVwIC8gMikpXSA6IGBSZXF1ZXN0ICR7bG9nLnNlbnR9IGNhcnJpZXMgYSBuZXcga2V5LiBcdTIwQjkxMDAsIGNvbWluZyB1cC5gKTsgaWYgKGR1cCkgYWN0KCdyZWFjaCcsIDAuNCwgMC44KTsgfTtcbiAgICAkKCdbZGF0YS1rPWdvXScsIGJveCkuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCBydW4pOyAkKCdbZGF0YS1rPW5ld10nLCBib3gpLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4geyBpZiAocGFpZEtleSA9PT0ga2V5KSBrZXkrKzsgc2F5KGJveCwgJ0ZyZXNoIGtleS4gVGhlIG5leHQgcHJlc3Mgd2lsbCBwYXksIG9uY2UuJyk7IH0pOyBzcG90KHsgZmxvb3I6ICdwYXltZW50cycsIHA6IFsyLjUsIDEuMCwgLTEuOV0sIHI6IDAuOTUsIHRpcDogJ1dpdGhkcmF3IFx1MjBCOTEwMCcsIHJ1biB9KTsgfVxuXG4gIC8vIGNvdW50aW5nIHJvb21cbiAgeyBjb25zdCBib3ggPSAkKCcjZC1jb3VudCcpLCBuYW1lcyA9IFNQT1RTLmNvbHVtbnMubWFwKChjKSA9PiBjWzFdKSwgcnVuID0gKGkpID0+IHsgaWYgKFQoKSAtIFMuY291bnQuYXQgPCAzKSByZXR1cm47IFMuY291bnQuY29sID0gaSA/PyBNYXRoLmZsb29yKE1hdGgucmFuZG9tKCkgKiA1KTsgUy5jb3VudC5hdCA9IFQoKTsgbG9nLmNvaW5zKys7IGNvbnN0IG4gPSBuYW1lc1tTLmNvdW50LmNvbF0sIHNlZW4gPSA2ICsgTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogMzApOyB3YWtlKDUpOyBhY3QoJ3JlYWNoJywgMCwgMS40KTsgc2F5KGJveCwgJ0dvdCBvbmUuIEVhc3kuJyk7IHNldFRpbWVvdXQoKCkgPT4geyBzYXkoYm94LCBgJHtufSBpcyBcdTIwQjkxIHNob3J0LiBOb3RpY2VkIGFmdGVyICR7c2Vlbn0gZXZlbnRzLiBQdXQgaXQgYmFjay5gKTsgYWN0KCdzaHJ1ZycsIDEsIDEuOCk7IH0sIDEzMDApOyB9O1xuICAgICQoJ2J1dHRvbicsIGJveCkuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiBydW4oKSk7IFNQT1RTLmNvbHVtbnMuZm9yRWFjaCgoW3hdLCBpKSA9PiBzcG90KHsgZmxvb3I6ICdjb3VudGluZycsIHA6IFt4LCAyLjMsIFNQT1RTLmNvbFpdLCByOiAwLjg1LCB0aXA6IGBUYWtlIG9uZSBmcm9tICR7bmFtZXNbaV19YCwgcnVuOiAoKSA9PiBydW4oaSkgfSkpOyB9XG5cbiAgLy8gdGhlIGFyY2hpdmVcbiAgeyBjb25zdCBib3ggPSAkKCcjZC1hc2snKSwgaW5wdXQgPSAkKCcjYXNrJyksIHNxbCA9ICQoJy5zcWwnLCBib3gpLCBoYXNoID0gKHMsIGspID0+IHsgbGV0IGggPSAyMTY2MTM2MjYxIF4gazsgZm9yIChjb25zdCBjIG9mIHMpIGggPSBNYXRoLmltdWwoaCBeIGMuY2hhckNvZGVBdCgwKSwgMTY3Nzc2MTkpOyByZXR1cm4gKGggPj4+IDApICUgZHJhd2VyQ291bnQ7IH07XG4gICAgY29uc3QgcnVuID0gKHEpID0+IHsgY29uc3QgciA9IGFzayhxKTsgaWYgKCFyKSB7IHNheShib3gsICdBc2sgaW4gYSBmZXcgd29yZHMsIGxpa2UgXHUyMDFDaGlzIGJlc3QgcHJvamVjdFx1MjAxRC4nKTsgcmV0dXJuOyB9IGNvbnN0IGZvdW5kID0gci5pZCAhPT0gdW5kZWZpbmVkICYmIHIuaWQgIT09IG51bGwgJiYgci5pZCAhPT0gLTEsIHNlZWQgPSBmb3VuZCA/IFN0cmluZyhyLmlkKSA6IHE7IFMuYXJjaGl2ZS5waWNrcyA9IFswLCAxLCAyLCAzLCA0XS5tYXAoKGspID0+IChrIDwgNCA/IGhhc2gocSwgayArIDcpIDogaGFzaChzZWVkLCA5OSkpKTsgUy5hcmNoaXZlLm5vbmUgPSAhZm91bmQ7IFMuYXJjaGl2ZS5hdCA9IFQoKTsgd2FrZSgxMCk7IGFjdCgncmVhY2gnLCAwLCAxLjYpOyBzYXkoYm94LCByLmFuc3dlcik7IHNxbC5oaWRkZW4gPSAhci5zcWw7IHNxbC50ZXh0Q29udGVudCA9IHIuc3FsID8/ICcnOyB9O1xuICAgIGJveC5hZGRFdmVudExpc3RlbmVyKCdzdWJtaXQnLCAoZSkgPT4geyBlLnByZXZlbnREZWZhdWx0KCk7IHJ1bihpbnB1dC52YWx1ZS50cmltKCkgfHwgaW5wdXQucGxhY2Vob2xkZXIpOyB9KTsgJCQoJy5jaGlwcyBidXR0b24nLCBib3gpLmZvckVhY2goKGIpID0+IGIuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7IGlucHV0LnZhbHVlID0gYi50ZXh0Q29udGVudDsgcnVuKGIudGV4dENvbnRlbnQpOyB9KSk7IGNvbnN0IHFzID0gWydIYXMgaGUgd29uIGFueXRoaW5nPycsICdXaGF0IGlzIGhpcyBiaWdnZXN0IHByb2plY3Q/JywgJ1doaWNoIGxhbmd1YWdlcyBkb2VzIGhlIGtub3c/JywgJ1doYXQgZG9lcyBoZSBkbyB3aXRoIEFJPyddOyBsZXQgbiA9IDA7IGZvciAoY29uc3QgW3gsIHldIG9mIFtbLTIuNiwgMy40XSwgWzIuNiwgMy40XSwgWy0xLCA0XSwgWzEuMiwgNF1dKSBzcG90KHsgZmxvb3I6ICdhcmNoaXZlJywgcDogW3gsIHksIC01XSwgcjogMS40LCB0aXA6ICdPcGVuIGEgZHJhd2VyJywgcnVuOiAoKSA9PiB7IGNvbnN0IHEgPSBxc1tuKysgJSBxcy5sZW5ndGhdOyBpbnB1dC52YWx1ZSA9IHE7IHJ1bihxKTsgfSB9KTsgfVxuXG4gIC8vIG5pZ2h0IHNoaWZ0XG4gIHsgY29uc3QgYm94ID0gJCgnI2QtcHVzaCcpLCBpbnB1dCA9ICQoJyNsaW5lJyksIHJ1biA9ICgpID0+IHsgY29uc3QgciA9IGluc3BlY3QoaW5wdXQudmFsdWUpOyBTLm5pZ2h0LmF0ID0gVCgpOyBTLm5pZ2h0Lm9rID0gci5vazsgci5vayA/IGxvZy5wdXNoZWQrKyA6IGxvZy5jYXVnaHQrKzsgd2FrZSg2KTsgc2F5KGJveCwgJ1dpblNlYyBpcyByZWFkaW5nIGl0XHUyMDI2Jyk7IGNsZWFyVGltZW91dChydW4udCk7IHJ1bi50ID0gc2V0VGltZW91dCgoKSA9PiB7IHNheShib3gsIHIub2sgPyAoaW5wdXQudmFsdWUudHJpbSgpID8gJ0NsZWFuLiBPZmYgaXQgZ29lcy4nIDogJ05vdGhpbmcgdG8gcHVzaC4gU3VzcGljaW91cywgYnV0IGFsbG93ZWQuJykgOiBgU3RvcHBlZCBhdCB0aGUgZ2F0ZS4gJHtyLndoeX0uYCk7IGlmICghci5vaykgYWN0KCdzaHJ1ZycsIDEsIDEuOCk7IH0sIDEzMDApOyB9O1xuICAgIGJveC5hZGRFdmVudExpc3RlbmVyKCdzdWJtaXQnLCAoZSkgPT4geyBlLnByZXZlbnREZWZhdWx0KCk7IHJ1bigpOyB9KTsgJCQoJy5jaGlwcyBidXR0b24nLCBib3gpLmZvckVhY2goKGIpID0+IGIuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7IGlucHV0LnZhbHVlID0gYi5kYXRhc2V0Lmw7IHJ1bigpOyB9KSk7IHNwb3QoeyBmbG9vcjogJ25pZ2h0JywgcDogWzMuMCwgMS40LCAtMS42XSwgcjogMS40LCB0aXA6ICdQdXNoIGl0JywgcnVuIH0pOyB9XG5cbiAgLy8gZW5naW5lIHJvb21cbiAgeyBjb25zdCBib3ggPSAkKCcjZC1lbmdpbmUnKSwgRyA9IFMuZW5naW5lLCBydW4gPSAoaSkgPT4geyBpZiAoVCgpIC0gRy5nb25lIDwgMi4yICYmIFQoKSAtIEcuYmFjayA8IDApIHJldHVybjsgRy5pID0gaSA/PyBNYXRoLmZsb29yKE1hdGgucmFuZG9tKCkgKiAxNSk7IEcuZ29uZSA9IFQoKTsgRy5iYWNrID0gMWU5OyBsb2cuYm94ZXMrKzsgY29uc3QgdDAgPSBwZXJmb3JtYW5jZS5ub3coKTsgc2F5KGJveCwgJzE0IG9mIDE1IHJ1bm5pbmcuIENyYW5lIG9uIGl0cyB3YXkuJyk7IHdha2UoNCk7IGFjdCgncmVhY2gnLCAwLjcsIDEuMik7IEcuZG9uZSA9ICgpID0+IHNheShib3gsIGAxNSBvZiAxNSBydW5uaW5nLiBSZXBsYWNlZCBpbiAkeygocGVyZm9ybWFuY2Uubm93KCkgLSB0MCkgLyAxMDAwKS50b0ZpeGVkKDEpfSBzZWNvbmRzLmApOyB9O1xuICAgIEcuYmFjayA9IDFlOSAqIDAgLSA5OyAkKCdidXR0b24nLCBib3gpLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gcnVuKCkpOyBTUE9UUy5jb250YWluZXJzLmZvckVhY2goKFt4LCB5LCB6XSwgaSkgPT4gc3BvdCh7IGZsb29yOiAnZW5naW5lJywgcDogW3gsIHkgKyAwLjUsIHogKyAwLjZdLCByOiAwLjg1LCB0aXA6ICdLbm9jayB0aGlzIG9uZSBvdXQnLCBydW46ICgpID0+IHJ1bihpKSB9KSk7IH1cblxuICAvLyBldmlkZW5jZTogcm93cyBhbmQgZXhoaWJpdHMgbGlnaHQgZWFjaCBvdGhlciB1cDsgc2Nyb2xsaW5nIHdhbGtzIHRocm91Z2ggdGhlbVxuICBjb25zdCByb3dzID0gJCQoJyNkLXNoZWxmIGxpJyk7IGxldCBoZWxkID0gLTEsIGxpdCA9IC0xOyBjb25zdCBsaWdodCA9IChpKSA9PiB7IGlmIChpID09PSBsaXQpIHJldHVybjsgbGl0ID0gaTsgUy5ldmlkZW5jZS5vbiA9IGk7IHJvd3MuZm9yRWFjaCgociwgaykgPT4gci5jbGFzc0xpc3QudG9nZ2xlKCdvbicsIGsgPT09IGkpKTsgfTtcbiAgcm93cy5mb3JFYWNoKChyLCBpKSA9PiB7IHIuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmVudGVyJywgKCkgPT4geyBoZWxkID0gaTsgbGlnaHQoaSk7IHdha2UoMS41KTsgfSk7IHIuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmxlYXZlJywgKCkgPT4geyBoZWxkID0gLTE7IH0pOyB9KTsgU1BPVFMuZXhoaWJpdHMuZm9yRWFjaCgoWywgeCwgeV0sIGkpID0+IHNwb3QoeyBmbG9vcjogJ2V2aWRlbmNlJywgcDogW3gsIHkgKyAwLjUsIC00LjZdLCByOiAwLjgsIHRpcDogbnVsbCwgb3ZlcjogKG9uKSA9PiB7IGhlbGQgPSBvbiA/IGkgOiAtMTsgaWYgKG9uKSBsaWdodChpKTsgd2FrZSgxLjUpOyB9IH0pKTtcbiAgc2V0SW50ZXJ2YWwoKCkgPT4geyBpZiAoTWF0aC5yb3VuZChzdC5zKSA9PT0gOCAmJiBoZWxkIDwgMCkgbGlnaHQoc3QucSA+IDAuMDIgPyBNYXRoLm1pbig5LCBNYXRoLmZsb29yKHN0LnEgKiAxMC40KSkgOiAtMSk7IGlmIChNYXRoLnJvdW5kKHN0LnMpID09PSA5KSByZXBvcnQoKTsgfSwgMTIwKTtcblxuICAvLyB0aGUgdmF1bHQ6IHdoYXQgdGhlIGJ1aWxkaW5nIHNhd1xuICBjb25zdCByZXAgPSAkKCcjZC1yZXBvcnQnKSwgZGwgPSAkKCdkbCcsIHJlcCksIGxpbmVzID0gKCkgPT4geyBjb25zdCBzZWMgPSBNYXRoLnJvdW5kKChwZXJmb3JtYW5jZS5ub3coKSAtIGxvZy50MCkgLyAxMDAwKSwgb3V0ID0gW1snVGltZSBpbnNpZGUnLCBgJHtNYXRoLmZsb29yKHNlYyAvIDYwKX0gbWluICR7c2VjICUgNjB9IHNgXV07IGlmIChsb2cubm8gKyBsb2cueWVzKSBvdXQucHVzaChbJ0Rpc2d1aXNlcyByZWplY3RlZCcsIGAke2xvZy5ub30gb2YgJHtsb2cubm8gKyBsb2cueWVzfWBdKTsgaWYgKGxvZy5wZWFrKSBvdXQucHVzaChbJ0hpZ2hlc3QgYW5vbWFseSBzY29yZScsIGxvZy5wZWFrLnRvRml4ZWQoMildKTsgaWYgKGxvZy5zZW50KSBvdXQucHVzaChbJ1dpdGhkcmF3YWxzJywgYCR7bG9nLnNlbnR9IHNlbnQsICR7bG9nLnBhaWR9IHBhaWRgXSk7IGlmIChsb2cuY29pbnMpIG91dC5wdXNoKFsnQ29pbnMgcmV0dXJuZWQnLCBsb2cuY29pbnNdKTsgaWYgKGxvZy5jYXVnaHQgKyBsb2cucHVzaGVkKSBvdXQucHVzaChbJ1B1c2hlcyBzdG9wcGVkJywgYCR7bG9nLmNhdWdodH0gb2YgJHtsb2cuY2F1Z2h0ICsgbG9nLnB1c2hlZH1gXSk7IGlmIChsb2cuYm94ZXMpIG91dC5wdXNoKFsnQ29udGFpbmVycyByZXBsYWNlZCcsIGxvZy5ib3hlc10pOyBvdXQucHVzaChbJ0Nhc2ggc3RpbGwgaW4geW91ciBiYWcnLCAnXHUyMEI5MCddKTsgcmV0dXJuIG91dDsgfTtcbiAgbGV0IHNpZyA9ICcnOyBjb25zdCByZXBvcnQgPSAoKSA9PiB7IGNvbnN0IGwgPSBsaW5lcygpLCBrID0gSlNPTi5zdHJpbmdpZnkobC5zbGljZSgxKSk7IGlmIChrID09PSBzaWcpIHsgZGwuY2hpbGRyZW5bMV0udGV4dENvbnRlbnQgPSBsWzBdWzFdOyByZXR1cm47IH0gc2lnID0gazsgcmVwLmhpZGRlbiA9IGZhbHNlOyBkbC5yZXBsYWNlQ2hpbGRyZW4oLi4ubC5mbGF0TWFwKChbYSwgYl0pID0+IHsgY29uc3QgdCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2R0JyksIGQgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkZCcpOyB0LnRleHRDb250ZW50ID0gYTsgZC50ZXh0Q29udGVudCA9IGI7IHJldHVybiBbdCwgZF07IH0pKTsgfTtcbiAgJCgnYnV0dG9uJywgcmVwKS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIGFzeW5jIChlKSA9PiB7IGNvbnN0IHRleHQgPSAnSSB0cmllZCB0byByb2IgQXJ5YW4gU2hyaXZhc3Rhdlx1MjAxOXMgYmFuay5cXG4nICsgbGluZXMoKS5tYXAoKFthLCBiXSkgPT4gYCR7YX06ICR7Yn1gKS5qb2luKCdcXG4nKSArICdcXG5odHRwczovL2FyeWFuc2hyLmdpdGh1Yi5pby8nOyB0cnkgeyBhd2FpdCBuYXZpZ2F0b3IuY2xpcGJvYXJkLndyaXRlVGV4dCh0ZXh0KTsgZS50YXJnZXQudGV4dENvbnRlbnQgPSAnQ29waWVkJzsgfSBjYXRjaCB7IGUudGFyZ2V0LnRleHRDb250ZW50ID0gJ0NvdWxkIG5vdCBjb3B5JzsgfSBzZXRUaW1lb3V0KCgpID0+IHsgZS50YXJnZXQudGV4dENvbnRlbnQgPSAnQ29weSBteSByZXBvcnQnOyB9LCAxODAwKTsgfSk7XG4gIHJldHVybiB7IHNwb3RzLCBsb2csIGVudGVyKGlkKSB7IGlmIChpZCA9PT0gJ2ZvcmVzdCcpIHNwb3RzLmxlYXJuKCk7IGlmIChpZCA9PT0gJ3ZhdWx0JykgcmVwb3J0KCk7IH0gfTtcbn1cbiIsICIvLyBTY3JvbGwgaXMgdGhlIHJvcGUuIFRoZSBwYWdlIHNjcm9sbHMgbmF0aXZlbHk7IHRoaXMgZmlsZSB0dXJucyB0aGUgc2Nyb2xsXHJcbi8vIHBvc2l0aW9uIGludG8gYSBkZXB0aCBpbnNpZGUgdGhlIHRvd2VyIGFuZCBkcmF3cyBpdC5cclxuaW1wb3J0IHsgRkxPT1JTLCBHUk9VTkQsIFJPUEVfWiwgVyB9IGZyb20gJy4vbGF5b3V0LmpzJztcclxuaW1wb3J0IHsgY3JlYXRlRW5naW5lIH0gZnJvbSAnLi9lbmdpbmUuanMnO1xyXG5pbXBvcnQgeyBoZXhSZ2IsIG1peCwgY2xhbXAsIHNtb290aCwgZGFtcCwgcHJvamVjdCB9IGZyb20gJy4vbWF0aC5qcyc7XHJcbmltcG9ydCB7IGNhbWVyYSwgYmFzZVksIGVkZ2VZLCByb3BlLCBza3lsaW5lIH0gZnJvbSAnLi92aWV3LmpzJztcclxuaW1wb3J0IHsgYnVyZ2xhciwgYmxlbmQgfSBmcm9tICcuL2J1cmdsYXIuanMnO1xyXG5pbXBvcnQgeyBTLCBkcmF3Rmxvb3IgfSBmcm9tICcuL2Zsb29ycy5qcyc7XHJcbmltcG9ydCB7IGluaXREZW1vcyB9IGZyb20gJy4vZGVtb3MuanMnO1xyXG5cclxuY29uc3Qgcm9vdCA9IGRvY3VtZW50LmRvY3VtZW50RWxlbWVudCwgJCA9IChxLCBlID0gZG9jdW1lbnQpID0+IGUucXVlcnlTZWxlY3RvcihxKSwgJCQgPSAocSwgZSA9IGRvY3VtZW50KSA9PiBbLi4uZS5xdWVyeVNlbGVjdG9yQWxsKHEpXTtcclxuY29uc3QgcXVlcnkgPSBuZXcgVVJMU2VhcmNoUGFyYW1zKGxvY2F0aW9uLnNlYXJjaCksIGN2ID0gJCgnI3N0YWdlJyksIHNlY3MgPSAkJCgnLmZsb29yJyksIHBhbmVscyA9IHNlY3MubWFwKChzKSA9PiAkKCcucGFuZWwnLCBzKSksIGxpbmtzID0gJCQoJyNsaWZ0IGEnKTtcclxuY29uc3Qgd2lkZSA9IG1hdGNoTWVkaWEoJyhtaW4td2lkdGg6IDkwMHB4KScpLCBjYWxtID0gbWF0Y2hNZWRpYSgnKHByZWZlcnMtcmVkdWNlZC1tb3Rpb246IHJlZHVjZSknKTtcclxuY29uc3QgUEFMID0gRkxPT1JTLm1hcCgoZikgPT4gKHsgYmc6IGhleFJnYihmLmJnKSwgaW5rOiBoZXhSZ2IoZi5pbmspIH0pKTtcclxuY29uc3QgSE9MRCA9IFswLjMsIDAuNSwgMC42LCAwLjUsIDAuNSwgMC41NSwgMC41NSwgMC41LCAwLjksIDEuMF07IC8vIHNjcmVlbnMgb2Ygc2Nyb2xsIHNwZW50IG9uIGVhY2ggZmxvb3JcclxuXHJcbmNvbnN0IHN0ID0geyBwYXVzZWQ6IGNhbG0ubWF0Y2hlcywgY2xvY2s6IDAsIHdha2U6IDAsIHM6IDAsIGk6IDAsIHE6IDAsIHNwZWVkOiAwLCByZWFjdDogbnVsbCwgaG90OiBudWxsIH0sIHB0ciA9IHsgeDogMCwgeTogMCwgb246IGZhbHNlLCBzZWVuOiAtOSB9O1xyXG5jb25zdCB2aWV3ID0geyBzcGFuOiA4LjgsIHN4OiAwLjMsIHJvb2Y6IDMuMSwgbWlkOiAyLjU1LCBwdXNoOiAwIH07XHJcbmxldCBFID0gbnVsbCwgdncgPSAxLCB2aCA9IDEsIGNoID0gMSwgZHByID0gMSwgcXVhbGl0eSA9IDEsIHN0b3BzID0gW107XHJcblxyXG4vLyAtLS0tLS0tLS0tIGVtYWlsLCBhc3NlbWJsZWQgaGVyZSBzbyBzY3JhcGVycyBkbyBub3QgZ2V0IGl0IGZvciBmcmVlIC0tLS0tLS0tLS1cclxuY29uc3QgbWFpbCA9IFsnYXJ5YW5zaHJpdmFzdGF2NjAzJywgJ2dtYWlsLmNvbSddLmpvaW4oJ0AnKTtcclxuZm9yIChjb25zdCBhIG9mICQkKCdbZGF0YS1tYWlsXScpKSBhLmhyZWYgPSAnbWFpbHRvOicgKyBtYWlsICsgJz9zdWJqZWN0PScgKyBlbmNvZGVVUklDb21wb25lbnQoJ1lvdSBsZWZ0IHRoZSB2YXVsdCBvcGVuJyk7XHJcblxyXG4vLyAtLS0tLS0tLS0tIGxheW91dDogbWVhc3VyZSBvbmNlLCB0aGVuIHNjcm9sbGluZyBpcyBhcml0aG1ldGljIC0tLS0tLS0tLS1cclxuZnVuY3Rpb24gZWRnZShpLCBzKSB7IEUuYWltKHsgLi4uY2FtZXJhKHMsIHsgLi4udmlldywgcHVzaDogMCB9LCBbMCwgMF0pLCB0b3JjaDogWzAsIDAsIDEsIDBdIH0pOyByZXR1cm4gcHJvamVjdChFLnZwLCAtVyAvIDIgLSAwLjUsIGVkZ2VZKGkpLCAwLCB2dywgY2gpWzFdOyB9XHJcbmZ1bmN0aW9uIG1lYXN1cmUoKSB7XHJcbiAgdncgPSByb290LmNsaWVudFdpZHRoOyB2aCA9IGlubmVySGVpZ2h0OyBjaCA9IGN2LmNsaWVudEhlaWdodCB8fCB2aDsgY29uc3QgZGVzayA9IHdpZGUubWF0Y2hlcztcclxuICBkcHIgPSBNYXRoLm1pbihkZXZpY2VQaXhlbFJhdGlvIHx8IDEsIGRlc2sgPyAyIDogMikgKiBxdWFsaXR5OyBFLnNpemUoTWF0aC5yb3VuZCh2dyAqIGRwciksIE1hdGgucm91bmQoY2ggKiBkcHIpKTtcclxuICBpZiAoZGVzaykge1xyXG4gICAgY29uc3QgbGVmdCA9IHBhbmVsc1sxXS5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKS5yaWdodCArIDI2LCByb29tID0gdncgLSBsZWZ0IC0gNDQ7IHZpZXcuc3BhbiA9IE1hdGgubWF4KDguNiwgKDExLjEgKiBjaCkgLyByb29tKTsgdmlldy5zeCA9IGNsYW1wKChsZWZ0ICsgTWF0aC5tYXgocm9vbSwgKDExLjEgKiBjaCkgLyB2aWV3LnNwYW4pIC8gMikgLyB2dyAqIDIgLSAxLCAwLCAwLjYpOyB2aWV3Lm1pZCA9IDIuNTU7IHZpZXcucm9vZiA9IDMuMTU7XHJcbiAgfSBlbHNlIHsgdmlldy5zcGFuID0gTWF0aC5tYXgoOCwgKDEwLjcgKiBjaCkgLyB2dyk7IHZpZXcuc3ggPSAwOyB2aWV3Lm1pZCA9IHZpZXcucm9vZiA9IHZpZXcuc3BhbiAvIDIgLSAwLjQ7IGZvciAobGV0IG4gPSAwOyBuIDwgNDsgbisrKSB7IHZpZXcubWlkICs9ICgoZWRnZSg0LCA0KSAtIGNoKSAvIGNoKSAqIC12aWV3LnNwYW47IH0gdmlldy5yb29mID0gdmlldy5taWQgKyAwLjE7IH1cclxuICBjb25zdCBUID0gc2Nyb2xsWTtcclxuICBpZiAoZGVzaykge1xyXG4gICAgY29uc3QgcGl0Y2ggPSBlZGdlKDQsIDQpIC0gZWRnZSgzLCA0KSwgbWlkID0gKGVkZ2UoNCwgNCkgKyBlZGdlKDMsIDQpKSAvIDI7IGNvbnN0IGdlbyA9IHBhbmVscy5tYXAoKHAsIGkpID0+IHsgY29uc3QgaCA9IHAub2Zmc2V0SGVpZ2h0LCBmaXRzID0gaCA8IHZoIC0gOTAsIGMgPSBpID8gbWlkIDogdmggKiAwLjQ3LCB0ID0gZml0cyA/IE1hdGgubWF4KDcwLCBjIC0gaCAvIDIpIDogdmggLSBoIC0gMjY7IHJldHVybiB7IGgsIHQsIHVwOiBNYXRoLm1heCgzMCwgcGl0Y2ggLyAyIC0gKGMgLSB0KSksIGRvd246IE1hdGgubWF4KDMwLCBwaXRjaCAvIDIgKyAoYyAtIHQpIC0gaCkgfTsgfSk7XHJcbiAgICBnZW8uZm9yRWFjaCgoZywgaSkgPT4geyBjb25zdCBmYWxsID0gaSA8IDkgPyAoZWRnZShpLCBpKSAtIGVkZ2UoaSwgaSArIDEpKSAtIHBpdGNoIDogMCwgZG93biA9IGkgPT09IDkgPyB2aCAtIGcudCAtIGcuaCA6IGcuZG93biArIE1hdGgubWF4KDAsIGZhbGwpOyBnLmQgPSBkb3duOyBzZWNzW2ldLnN0eWxlLmhlaWdodCA9IGAke01hdGgucm91bmQoZy51cCArIGcuaCArIGRvd24gKyBIT0xEW2ldICogdmgpfXB4YDsgcGFuZWxzW2ldLnN0eWxlLm1hcmdpblRvcCA9IGAke01hdGgucm91bmQoZy51cCl9cHhgOyBwYW5lbHNbaV0uc3R5bGUubWFyZ2luQm90dG9tID0gYCR7TWF0aC5yb3VuZChkb3duKX1weGA7IHBhbmVsc1tpXS5zdHlsZS5zZXRQcm9wZXJ0eSgnLS10JywgYCR7TWF0aC5yb3VuZChnLnQpfXB4YCk7IH0pO1xyXG4gICAgc3RvcHMgPSBzZWNzLm1hcCgoZSwgaSkgPT4geyBjb25zdCBnID0gZ2VvW2ldLCB0b3AgPSBlLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpLnRvcCArIFQsIGJvdHRvbSA9IHRvcCArIGUub2Zmc2V0SGVpZ2h0LCBsYXRlID0gTWF0aC5taW4oZy50LCA3MCkgLSBnLnQ7IHJldHVybiB7IGluOiBNYXRoLm1heCgwLCB0b3AgKyBnLnVwIC0gZy50ICsgKGcuaCA+PSB2aCAtIDkwID8gZy50IC0gNzAgOiAwKSksIG91dDogYm90dG9tIC0gZy5kIC0gZy5oIC0gZy50IH07IH0pO1xyXG4gIH0gZWxzZSB7XHJcbiAgICBwYW5lbHMuZm9yRWFjaCgocCwgaSkgPT4geyBwLnN0eWxlLm1hcmdpblRvcCA9IHAuc3R5bGUubWFyZ2luQm90dG9tID0gc2Vjc1tpXS5zdHlsZS5oZWlnaHQgPSAnJzsgfSk7XHJcbiAgICBjb25zdCB0b3BzID0gc2Vjcy5tYXAoKGUpID0+IGUuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCkudG9wICsgVCk7IHN0b3BzID0gdG9wcy5tYXAoKHQsIGkpID0+ICh7IGluOiBpID8gdCAtIGNoIC0gKHZoIC0gY2gpICogMC4zIDogMCwgb3V0OiBpIDwgOSA/IHRvcHNbaSArIDFdIC0gdmggKiAwLjkzIDogdCArIHNlY3NbOV0ub2Zmc2V0SGVpZ2h0IC0gdmggfSkpOyBzdG9wcy5mb3JFYWNoKChxLCBpKSA9PiB7IGlmIChxLm91dCA8IHEuaW4gKyA0MCkgcS5vdXQgPSBxLmluICsgNDA7IGlmIChpICYmIHEuaW4gPCBzdG9wc1tpIC0gMV0ub3V0ICsgNjApIHEuaW4gPSBzdG9wc1tpIC0gMV0ub3V0ICsgNjA7IH0pO1xyXG4gIH1cclxufVxyXG4vLyBzY3JvbGwgcG9zaXRpb24gLT4geyBzOiBkZXB0aCBpbiBmbG9vcnMsIGk6IGZsb29yIGhlbGQgKG9yIGJlaW5nIGxlZnQpLCBxOiBwcm9ncmVzcyB0aHJvdWdoIGl0cyBob2xkIH1cclxuZnVuY3Rpb24gbG9jYXRlKHkpIHtcclxuICBsZXQgaSA9IDA7IHdoaWxlIChpIDwgOSAmJiB5ID49IHN0b3BzW2kgKyAxXS5pbikgaSsrOyBjb25zdCBhID0gc3RvcHNbaV0sIGIgPSBzdG9wc1tpICsgMV07XHJcbiAgaWYgKHkgPD0gYS5vdXQgfHwgIWIpIHJldHVybiB7IHM6IGksIGksIHE6IGNsYW1wKCh5IC0gYS5pbikgLyAoYS5vdXQgLSBhLmluKSksIGY6IDAgfTtcclxuICBjb25zdCBmID0gY2xhbXAoKHkgLSBhLm91dCkgLyBNYXRoLm1heCgxLCBiLmluIC0gYS5vdXQpKTsgcmV0dXJuIHsgczogaSArIGYsIGksIHE6IDEsIGYgfTtcclxufVxyXG5cclxuLy8gLS0tLS0tLS0tLSBvbmUgZnJhbWUgLS0tLS0tLS0tLVxyXG5jb25zdCBsYW1wcyA9IEZMT09SUy5tYXAoKCkgPT4gKHsgazogMC4xLCBvbjogZmFsc2UsIGF0OiAtOSwgdGludDogWzEsIDEsIDFdLCBmb2c6IDAsIGZvZ0NvbG9yOiBbMCwgMCwgMF0gfSkpOyBsYW1wc1swXS5rID0gMTsgbGFtcHNbMF0ub24gPSB0cnVlO1xyXG5jb25zdCBzd2luZyA9IHsgYTogMCwgdjogMCB9OyBsZXQgbGFzdCA9IDAsIGRyYXduID0gMCwgc2xvdyA9IDAsIGxvb2sgPSBbMCwgMF0sIHRvcmNoID0gMCwgdHggPSAwLCB0eSA9IDAsIGxhc3RZID0gMCwgYnVzeSA9IDAsIGRpcnR5ID0gdHJ1ZSwgaGVyZSA9IC0xO1xyXG5leHBvcnQgY29uc3QgcG9rZSA9ICgpID0+IHsgYnVzeSA9IHBlcmZvcm1hbmNlLm5vdygpICsgNTAwMDsgZGlydHkgPSB0cnVlOyB9O1xyXG5mdW5jdGlvbiBsYW1wKGwsIHdhbnQsIGR0KSB7IC8vIHR1YmVzIGZsaWNrZXIgb24sIHRoZW4gc2V0dGxlXHJcbiAgaWYgKHdhbnQgIT09IGwub24pIHsgbC5vbiA9IHdhbnQ7IGwuYXQgPSBzdC5jbG9jazsgfSBjb25zdCBhID0gc3QuY2xvY2sgLSBsLmF0O1xyXG4gIGwuayA9IHdhbnQgPyAoc3QucGF1c2VkID8gMSA6IGEgPCAwLjA1ID8gMC44IDogYSA8IDAuMTMgPyAwLjE1IDogYSA8IDAuMiA/IDAuNyA6IGEgPCAwLjI5ID8gMC4yNSA6IGRhbXAobC5rLCAxLCAxNCwgZHQpKSA6IHN0LnBhdXNlZCA/IDAuMTIgOiBkYW1wKGwuaywgMC4xMiwgNywgZHQpO1xyXG59XHJcbmZ1bmN0aW9uIGZyYW1lKG5vdykge1xyXG4gIHJlcXVlc3RBbmltYXRpb25GcmFtZShmcmFtZSk7IGNvbnN0IHkgPSBzY3JvbGxZLCBtb3ZlZCA9IHkgIT09IGxhc3RZLCBkdCA9IE1hdGgubWluKDAuMDUsIChub3cgLSBsYXN0KSAvIDEwMDAgfHwgMC4wMTYpOyBpZiAobW92ZWQpIHsgcG9rZSgpOyBsYXN0WSA9IHk7IH1cclxuICBjb25zdCBhd2FrZSA9ICFzdC5wYXVzZWQgfHwgbm93IDwgc3Qud2FrZTsgaWYgKCFhd2FrZSAmJiAhZGlydHkpIHsgbGFzdCA9IG5vdzsgcmV0dXJuOyB9IGlmIChub3cgPiBidXN5ICYmIG5vdyAtIGRyYXduIDwgMzApIHJldHVybjsgLy8gcmVzdCBhdCAzMCBmcHMgd2hlbiBub2JvZHkgaXMgZG9pbmcgYW55dGhpbmdcclxuICBpZiAoYXdha2UpIHN0LmNsb2NrICs9IGR0OyBjb25zdCBUID0gc3QuY2xvY2ssIEwgPSBsb2NhdGUoeSk7IGxhc3QgPSBub3c7IGRyYXduID0gbm93OyBkaXJ0eSA9IGZhbHNlO1xyXG4gIGNvbnN0IGJlZm9yZSA9IHN0LnM7IHN0LnMgPSBzdC5wYXVzZWQgPyAoTC5mID8gKEwuZiA8IDAuNSA/IEwuaSA6IEwuaSArIDEpIDogTC5zKSA6IE1hdGguYWJzKEwucyAtIHN0LnMpIDwgMC4wMDA0ID8gTC5zIDogZGFtcChzdC5zLCBMLnMsIDE3LCBkdCk7IHN0LmkgPSBMLmk7IHN0LnEgPSBzdC5wYXVzZWQgJiYgTC5mID49IDAuNSA/IDAgOiBMLnE7IGlmIChzdC5zICE9PSBMLnMgJiYgIXN0LnBhdXNlZCkgZGlydHkgPSB0cnVlO1xyXG4gIGNvbnN0IHMgPSBzdC5zLCBuZWFyID0gTWF0aC5yb3VuZChzKSwgdiA9IChzdC5zIC0gYmVmb3JlKSAvIGR0OyBzdC5zcGVlZCA9IGRhbXAoc3Quc3BlZWQsIE1hdGgubWluKDEsIE1hdGguYWJzKHYpIC8gMiksIDUsIGR0KTsgdmlldy5wdXNoID0gbmVhciA9PT0gOSA/IHNtb290aCgwLjEsIDAuNzUsIHN0LnEpIDogMDtcclxuICBpZiAobmVhciAhPT0gaGVyZSkgeyBoZXJlID0gbmVhcjsgbGlua3MuZm9yRWFjaCgoYSwgaSkgPT4gKGkgPT09IG5lYXIgPyBhLnNldEF0dHJpYnV0ZSgnYXJpYS1jdXJyZW50JywgJ3RydWUnKSA6IGEucmVtb3ZlQXR0cmlidXRlKCdhcmlhLWN1cnJlbnQnKSkpOyBpZiAoIXdpZGUubWF0Y2hlcykgJCgnbWV0YVtuYW1lPXRoZW1lLWNvbG9yXScpLmNvbnRlbnQgPSBGTE9PUlNbbmVhcl0uYmc7IG9uRmxvb3IobmVhcik7IH1cclxuXHJcbiAgY29uc3Qgc2VlbiA9IG5vdyAvIDEwMDAgLSBwdHIuc2Vlbiwgc3dheSA9IHN0LnBhdXNlZCA/IFswLCAwXSA6IFtNYXRoLnNpbihUICogMC4yMykgKiAwLjAwOCwgTWF0aC5zaW4oVCAqIDAuMzEpICogMC4wMDRdOyBpZiAocHRyLm9uICYmICFzdC5wYXVzZWQpIHsgc3dheVswXSArPSAocHRyLnggLyB2dyAtIDAuNSkgKiAtMC4wNTsgc3dheVsxXSArPSAocHRyLnkgLyB2aCAtIDAuNSkgKiAwLjAzOyB9XHJcbiAgdG9yY2ggPSBkYW1wKHRvcmNoLCBwdHIub24gJiYgc2VlbiA8IDUgPyAxIDogMCwgNiwgZHQpOyB0eCA9IGRhbXAodHgsIHB0ci54LCAyMiwgZHQpOyB0eSA9IGRhbXAodHksIHB0ci55LCAyMiwgZHQpO1xyXG4gIGNvbnN0IGNhbSA9IGNhbWVyYShzLCB2aWV3LCBzd2F5KTsgY2FtLnRvcmNoID0gW3R4ICogZHByLCAoY2ggLSB0eSkgKiBkcHIsIGNoICogMC4yNCAqIGRwciwgdG9yY2hdOyBFLmFpbShjYW0pO1xyXG4gIC8vIGNvbG91ciBiYW5kczogb25lIHBlciB2aXNpYmxlIGZsb29yLCBoaW5nZWQgb24gdGhlIHNsYWJzIG9mIHRoZSB0b3dlclxyXG4gIGNvbnN0IGxvID0gTWF0aC5tYXgoMCwgTWF0aC5mbG9vcihzIC0gMC40KSAtIDEpLCBoaSA9IE1hdGgubWluKDksIE1hdGguY2VpbChzICsgMC40KSArIDEpLCBiYW5kcyA9IFtdOyBmb3IgKGxldCByID0gbG87IHIgPD0gaGk7IHIrKykgYmFuZHMucHVzaCh7IC4uLlBBTFtyXSwgbG93OiAoY2ggLSBwcm9qZWN0KEUudnAsIC1XIC8gMiAtIDAuNSwgZWRnZVkociksIDAsIHZ3LCBjaClbMV0pICogZHByIH0pO1xyXG4gIEUuYmVnaW4oYmFuZHMpOyBza3lsaW5lKEUsIGNhbS5hdFsxXSwgdmlldy5zcGFuIC8gMiwgcyA8IDEuMik7XHJcblxyXG4gIC8vIHRoZSBidXJnbGFyOiBkb3duIHRoZSByb3BlIGF0IGEgc3RlYWR5IHBhY2UsIHRoaW4gZW5vdWdoIHRvIGZpdCB0aHJvdWdoIHRoZSBoYXRjaFxyXG4gIGNvbnN0IHRpZ2h0ID0gTC5mIHx8IE1hdGguYWJzKHMgLSBuZWFyKSA+IDAuMDIgPyBzbW9vdGgoMCwgMC4xNiwgcyAtIE1hdGguZmxvb3IocykpICogKDEgLSBzbW9vdGgoMC44NCwgMSwgcyAtIE1hdGguZmxvb3IocykpKSA6IDAsIGkgPSBNYXRoLm1pbig5LCBNYXRoLmZsb29yKHMgKyAxZS02KSksIGYgPSBzIC0gaSwgdG9wID0gKHIpID0+IGJhc2VZKHIpICsgKHIgPyAzLjc1IDogMS4xMiksIGxvdyA9IChyKSA9PiBiYXNlWShyKSArIChyID09PSA5ID8gMS4wMiA6IHIgPyAyLjA1IDogMC43MiksIHEgPSBpID09PSBMLmkgfHwgcyA9PT0gbmVhciA/IChuZWFyIDwgTC5pID8gMSA6IG5lYXIgPiBMLmkgPyAwIDogc3QucSkgOiAxO1xyXG4gIGNvbnN0IGxhbmQgPSBuZWFyID09PSA5ID8gc21vb3RoKDAsIDAuNDIsIHN0LnEpIDogMCwgYnkgPSBmID4gMC4wMDEgPyBtaXgobG93KGkpLCB0b3AoTWF0aC5taW4oOSwgaSArIDEpKSwgZikgOiBtaXgodG9wKGkpLCBsb3coaSksIGkgPT09IDkgPyBsYW5kIDogcSk7IHN3aW5nLnYgKz0gKC1zd2luZy5hICogMjYgLSBzd2luZy52ICogMi4yICsgKHN0LnBhdXNlZCA/IDAgOiB2ICogLTAuOSArIE1hdGguc2luKFQgKiAxLjEpICogMC4zNSkpICogZHQ7IHN3aW5nLmEgPSBjbGFtcChzd2luZy5hICsgc3dpbmcudiAqIGR0LCAtMC4zNSwgMC4zNSk7XHJcbiAgY29uc3QgUiA9IHN0LnJlYWN0ICYmIFQgPCBzdC5yZWFjdC51bnRpbCA/IHN0LnJlYWN0IDogbnVsbCwgcmsgPSBSID8gc21vb3RoKDAsIDAuMTgsIFQgLSBSLmF0KSAqICgxIC0gc21vb3RoKC0wLjM1LCAwLCBUIC0gUi51bnRpbCkpIDogMDsgbGV0IHBvc2UgPSBibGVuZChuZWFyID09PSAwICYmIHMgPCAwLjUgPyAnc25lYWsnIDogJ2hhbmcnLCAndXAnLCBuZWFyID09PSAwICYmIHMgPCAwLjUgPyBzbW9vdGgoMC4wMiwgMC4yLCBzKSA6IHRpZ2h0KTsgaWYgKGxhbmQpIHBvc2UgPSBibGVuZChwb3NlLCBuZWFyID09PSA5ICYmIHN0LnEgPiAwLjYyID8gJ3NocnVnJyA6ICdzdGFuZCcsIHNtb290aCgwLjc1LCAxLCBsYW5kKSk7IGlmIChyaykgcG9zZSA9IGJsZW5kKHBvc2UsIFIucG9zZSwgcmsgKiAoMSAtIHRpZ2h0KSk7XHJcbiAgY29uc3QgYnAgPSBwcm9qZWN0KEUudnAsIDAsIGJ5LCBST1BFX1osIHZ3LCBjaCksIGFpbSA9IHB0ci5vbiA/IFtjbGFtcCgodHggLSBicFswXSkgLyAodncgKiAwLjIyKSwgLTEsIDEpLCBjbGFtcCgoYnBbMV0gLSB0eSkgLyAoY2ggKiAwLjMpLCAtMSwgMSldIDogbmVhciA9PT0gOSA/IFswLjksIDAuM10gOiBbLTAuOCwgMC4xXTsgbG9vayA9IFtkYW1wKGxvb2tbMF0sIGFpbVswXSwgOSwgZHQpLCBkYW1wKGxvb2tbMV0sIGFpbVsxXSwgOSwgZHQpXTtcclxuICBjb25zdCBCID0gYnVyZ2xhcihFLCB7IHg6IE1hdGguc2luKHN3aW5nLmEpICogMC45LCB5OiBieSwgejogUk9QRV9aLCB5YXc6IG5lYXIgPT09IDkgPyAwLjU1ICogbGFuZCA6IDAuMTIgKyBsb29rWzBdICogMC4xMiwgc3dpbmc6IHN3aW5nLmEgKiAwLjYsIHBvc2UsIHQ6IHN0LnBhdXNlZCAmJiAhYXdha2UgPyAxIDogVCwgbG9vaywgZmVhcjogcmsgKiAoUj8uZmVhciA/PyAwKSwgc3RpbGw6IHN0LnBhdXNlZCAmJiAhYXdha2UgfSk7XHJcbiAgaWYgKGxhbmQgPCAwLjkpIHJvcGUoRSwgWzAsIHMgPCAwLjkgPyAyLjAyIDogTWF0aC5taW4oMi4wMiwgYnkgKyB2aWV3LnNwYW4gKiAxLjMpLCBST1BFX1pdLCBCLnJpbmcsIHN3aW5nLmEgKiAwLjQpOyBlbHNlIHJvcGUoRSwgWzAsIGJ5ICsgdmlldy5zcGFuICogMS4zLCBST1BFX1pdLCBbMCwgYnkgKyAxLjcsIFJPUEVfWl0sIDAuMDUpO1xyXG4gIEUuZmx1c2goRkxPT1JTW2NsYW1wKE1hdGgucm91bmQocyArIChmID4gMC41ID8gMCA6IDApKSwgMCwgOSldLmlkLCBsYW1wc1tuZWFyXSk7XHJcblxyXG4gIGNvbnN0IGhhbGYgPSB2aWV3LnNwYW4gLyAyICsgMC45OyBmb3IgKGxldCByID0gMDsgciA8IDEwOyByKyspIHtcclxuICAgIGNvbnN0IGIgPSBiYXNlWShyKTsgaWYgKGIgPiBjYW0uYXRbMV0gKyBoYWxmIHx8IGIgKyAociA/IDUuOCA6IDkpIDwgY2FtLmF0WzFdIC0gaGFsZikgeyBpZiAoTWF0aC5hYnMociAtIHMpID4gMS40KSBsYW1wc1tyXS5vbiA9IGZhbHNlOyBjb250aW51ZTsgfVxyXG4gICAgaWYgKCFFLnJvb21zW0ZMT09SU1tyXS5pZF0pIGNvbnRpbnVlOyBsYW1wKGxhbXBzW3JdLCBNYXRoLmFicyhyIC0gcykgPCAwLjMsIGR0KTsgRS5zdGF0aWMoRkxPT1JTW3JdLmlkLCBiLCBsYW1wc1tyXSk7IEUueSA9IGI7XHJcbiAgICBkcmF3Rmxvb3IoRSwgRkxPT1JTW3JdLmlkLCB7IHQ6IFQsIHk6IDAsIHE6IHIgPT09IG5lYXIgPyBxIDogciA8IG5lYXIgPyAxIDogMCwgb246IGxhbXBzW3JdLmssIGxvb2ssIHNwZWVkOiBzdC5zcGVlZCwgc3RpbGw6IHN0LnBhdXNlZCB9KTsgRS5mbHVzaChGTE9PUlNbcl0uaWQsIGxhbXBzW3JdKTsgRS5zdGF0aWMoRkxPT1JTW3JdLmlkLCBiLCBsYW1wc1tyXSwgdHJ1ZSk7IEUueSA9IDA7XHJcbiAgfVxyXG4gIEUuZmx1c2hGeCgpOyBob3Zlcihub3cpO1xyXG4gIC8vIGRyb3AgcmVzb2x1dGlvbiBpZiB0aGUgbWFjaGluZSBpcyBzdHJ1Z2dsaW5nXHJcbiAgaWYgKG5vdyA8IGJ1c3kgJiYgZHQgPCAwLjA1KSB7IHNsb3cgPSBzbG93ICogMC45NiArIChkdCA+IDAuMDIzNSA/IDAuMDQgOiAwKTsgaWYgKHNsb3cgPiAwLjYgJiYgcXVhbGl0eSA+IDAuNSkgeyBxdWFsaXR5ICo9IDAuODsgc2xvdyA9IDA7IGRwciA9IE1hdGgubWluKGRldmljZVBpeGVsUmF0aW8gfHwgMSwgMikgKiBxdWFsaXR5OyBFLnNpemUoTWF0aC5yb3VuZCh2dyAqIGRwciksIE1hdGgucm91bmQoY2ggKiBkcHIpKTsgfSB9XHJcbn1cclxuXHJcbi8vIC0tLS0tLS0tLS0gdGhpbmdzIHlvdSBjYW4gcHJlc3MgaW4gdGhlIHNjZW5lIGl0c2VsZiAtLS0tLS0tLS0tXHJcbmNvbnN0IHRpcCA9ICQoJyN0aXAnKTsgbGV0IHNwb3RzID0gW107XHJcbmZ1bmN0aW9uIGhvdmVyKG5vdykge1xyXG4gIGxldCBiZXN0ID0gbnVsbDsgaWYgKHB0ci5vbiAmJiAhcHRyLmJsb2NrZWQgJiYgbm93IC8gMTAwMCAtIHB0ci5zZWVuIDwgOCkgeyBjb25zdCBuZWFyID0gTWF0aC5yb3VuZChzdC5zKTsgaWYgKE1hdGguYWJzKHN0LnMgLSBuZWFyKSA8IDAuMDUpIHsgbGV0IGQgPSAxOyBmb3IgKGNvbnN0IGggb2Ygc3BvdHMpIHsgaWYgKEZMT09SU1tuZWFyXS5pZCAhPT0gaC5mbG9vcikgY29udGludWU7IGNvbnN0IHAgPSBwcm9qZWN0KEUudnAsIGgucFswXSwgaC5wWzFdICsgYmFzZVkobmVhciksIGgucFsyXSwgdncsIGNoKSwgayA9IE1hdGguaHlwb3QocFswXSAtIHB0ci54LCBwWzFdIC0gcHRyLnkpIC8gKChoLnIgKiBjaCkgLyB2aWV3LnNwYW4pOyBpZiAoayA8IGQpIHsgZCA9IGs7IGJlc3QgPSB7IC4uLmgsIHN4OiBwWzBdLCBzeTogcFsxXSB9OyB9IH0gfSB9XHJcbiAgaWYgKGJlc3Q/LmtleSAhPT0gc3QuaG90Py5rZXkpIHsgYmVzdD8ub3Zlcj8uKHRydWUpOyBpZiAoIWJlc3QpIHN0LmhvdD8ub3Zlcj8uKGZhbHNlKTsgcm9vdC5zdHlsZS5jdXJzb3IgPSBiZXN0Py5ydW4gPyAncG9pbnRlcicgOiAnJzsgdGlwLnRleHRDb250ZW50ID0gYmVzdD8udGlwID8/IHRpcC50ZXh0Q29udGVudDsgdGlwLmNsYXNzTGlzdC50b2dnbGUoJ29uJywgISFiZXN0Py50aXApOyB9IHN0LmhvdCA9IGJlc3Q7XHJcbiAgaWYgKGJlc3QpIHRpcC5zdHlsZS50cmFuc2Zvcm0gPSBgdHJhbnNsYXRlKCR7TWF0aC5yb3VuZChiZXN0LnN4KX1weCwgJHtNYXRoLnJvdW5kKGJlc3Quc3kgLSAoYmVzdC5yICogY2gpIC8gdmlldy5zcGFuKX1weCkgdHJhbnNsYXRlKC01MCUsIC0xMTAlKWA7XHJcbn1cclxuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcm1vdmUnLCAoZSkgPT4geyBpZiAoZS5wb2ludGVyVHlwZSA9PT0gJ3RvdWNoJykgcmV0dXJuOyBwdHIueCA9IGUuY2xpZW50WDsgcHRyLnkgPSBlLmNsaWVudFk7IGlmICghcHRyLm9uKSB7IHR4ID0gcHRyLng7IHR5ID0gcHRyLnk7IH0gcHRyLm9uID0gdHJ1ZTsgcHRyLnNlZW4gPSBwZXJmb3JtYW5jZS5ub3coKSAvIDEwMDA7IHB0ci5ibG9ja2VkID0gISFlLnRhcmdldC5jbG9zZXN0Py4oJy5wYW5lbCwgLmJhciwgLmxpZnQsIGZvb3RlcicpOyBwb2tlKCk7IH0sIHsgcGFzc2l2ZTogdHJ1ZSB9KTtcclxucm9vdC5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybGVhdmUnLCAoKSA9PiB7IHB0ci5vbiA9IGZhbHNlOyBkaXJ0eSA9IHRydWU7IH0pO1xyXG5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChlKSA9PiB7IGlmIChlLnRhcmdldC5jbG9zZXN0KCcucGFuZWwsIC5iYXIsIC5saWZ0LCBmb290ZXIsIGEsIGJ1dHRvbiwgaW5wdXQnKSB8fCAhRSkgcmV0dXJuOyBpZiAoZS5wb2ludGVyVHlwZSA9PT0gJ3RvdWNoJyB8fCAhcHRyLm9uKSB7IHB0ci54ID0gZS5jbGllbnRYOyBwdHIueSA9IGUuY2xpZW50WTsgY29uc3Qgb24gPSBwdHIub24sIHNlZW4gPSBwdHIuc2VlbjsgcHRyLm9uID0gdHJ1ZTsgcHRyLmJsb2NrZWQgPSBmYWxzZTsgcHRyLnNlZW4gPSBwZXJmb3JtYW5jZS5ub3coKSAvIDEwMDA7IGhvdmVyKHBlcmZvcm1hbmNlLm5vdygpKTsgcHRyLm9uID0gb247IHB0ci5zZWVuID0gc2VlbjsgfSBzdC5ob3Q/LnJ1bj8uKCk7IHBva2UoKTsgfSk7XHJcblxyXG4vLyAtLS0tLS0tLS0tIGNvbnRyb2xzIC0tLS0tLS0tLS1cclxuY29uc3QgcGF1c2UgPSAkKCcjcGF1c2UnKSwgc2V0UGF1c2VkID0gKHApID0+IHsgc3QucGF1c2VkID0gcDsgcGF1c2Uuc2V0QXR0cmlidXRlKCdhcmlhLXByZXNzZWQnLCBwKTsgJCgnc3BhbicsIHBhdXNlKS50ZXh0Q29udGVudCA9IHAgPyAnUGxheSBtb3Rpb24nIDogJ1BhdXNlIG1vdGlvbic7IGRpcnR5ID0gdHJ1ZTsgfTtcclxucGF1c2UuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiBzZXRQYXVzZWQoIXN0LnBhdXNlZCkpOyBjYWxtLmFkZEV2ZW50TGlzdGVuZXIoJ2NoYW5nZScsICgpID0+IHNldFBhdXNlZChjYWxtLm1hdGNoZXMpKTsgc2V0UGF1c2VkKHN0LnBhdXNlZCk7XHJcbmNvbnN0IGxpZnQgPSAkKCcjbGlmdCcpLCBtZW51ID0gJCgnLmZsb29ycycpLCBvcGVuTGlmdCA9IChvKSA9PiB7IGxpZnQuY2xhc3NMaXN0LnRvZ2dsZSgnb3BlbicsIG8pOyBtZW51LnNldEF0dHJpYnV0ZSgnYXJpYS1leHBhbmRlZCcsIG8pOyB9O1xyXG5tZW51LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gb3BlbkxpZnQoIWxpZnQuY2xhc3NMaXN0LmNvbnRhaW5zKCdvcGVuJykpKTsgbGlmdC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChlKSA9PiBlLnRhcmdldC5jbG9zZXN0KCdhJykgJiYgb3BlbkxpZnQoZmFsc2UpKTsgYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiB7IGlmIChlLmtleSA9PT0gJ0VzY2FwZScgJiYgbGlmdC5jbGFzc0xpc3QuY29udGFpbnMoJ29wZW4nKSkgeyBvcGVuTGlmdChmYWxzZSk7IG1lbnUuZm9jdXMoKTsgfSB9KTtcclxuXHJcbi8vIC0tLS0tLS0tLS0gZGVtb3MgLS0tLS0tLS0tLVxyXG5jb25zdCBkZW1vcyA9IGluaXREZW1vcyh7IHN0LCBTLCBtYWlsLCBzYXk6ICgpID0+IHBva2UoKSwgd2FrZTogKHNlYykgPT4geyBzdC53YWtlID0gcGVyZm9ybWFuY2Uubm93KCkgKyBzZWMgKiAxMDAwOyBwb2tlKCk7IH0sIGFjdDogKHBvc2UsIGZlYXIsIHNlYykgPT4geyBzdC5yZWFjdCA9IHsgcG9zZSwgZmVhciwgYXQ6IHN0LmNsb2NrLCB1bnRpbDogc3QuY2xvY2sgKyBzZWMgfTsgfSB9KTsgc3BvdHMgPSBkZW1vcy5zcG90cztcclxuZnVuY3Rpb24gb25GbG9vcihpKSB7IGRlbW9zLmVudGVyKEZMT09SU1tpXS5pZCk7IH1cclxuXHJcbi8vIC0tLS0tLS0tLS0gc3RhcnQ6IHRleHQgZmlyc3QsIHRvd2VyIHdoZW4gaXQgaXMgcmVhZHksIHN0aWxsIHBpY3R1cmVzIGlmIGl0IG5ldmVyIGlzIC0tLS0tLS0tLS1cclxuY29uc3QgZmxhdCA9ICh3aHkpID0+IHsgRSA9IG51bGw7IHJvb3QuY2xhc3NMaXN0LnJlbW92ZSgnanMnLCAnbGl2ZScpOyByb290LmNsYXNzTGlzdC5hZGQoJ2pzJywgJ2ZsYXQnKTsgcGFuZWxzLmZvckVhY2goKHAsIGkpID0+IHsgcC5zdHlsZS5tYXJnaW5Ub3AgPSBwLnN0eWxlLm1hcmdpbkJvdHRvbSA9IHNlY3NbaV0uc3R5bGUuaGVpZ2h0ID0gJyc7IH0pOyBpZiAocXVlcnkuaGFzKCdkZWJ1ZycpKSBjb25zb2xlLndhcm4oJ2ZsYXQ6Jywgd2h5KTsgfTtcclxuYXN5bmMgZnVuY3Rpb24gc3RhcnQoKSB7XHJcbiAgaWYgKHF1ZXJ5LmhhcygnZmxhdCcpIHx8IHR5cGVvZiBEZWNvbXByZXNzaW9uU3RyZWFtID09PSAndW5kZWZpbmVkJykgcmV0dXJuIGZsYXQoJ3Vuc3VwcG9ydGVkJyk7XHJcbiAgdHJ5IHsgRSA9IGNyZWF0ZUVuZ2luZShjdiwgcXVlcnkuaGFzKCdnbCcpKTsgfSBjYXRjaCAoZSkgeyBFID0gbnVsbDsgfSBpZiAoIUUpIHJldHVybiBmbGF0KCdubyB3ZWJnbCcpO1xyXG4gIGN2LmFkZEV2ZW50TGlzdGVuZXIoJ3dlYmdsY29udGV4dGxvc3QnLCAoZSkgPT4geyBlLnByZXZlbnREZWZhdWx0KCk7IGZsYXQoJ2NvbnRleHQgbG9zdCcpOyB9KTtcclxuICBjb25zdCB2ID0gZG9jdW1lbnQuY3VycmVudFNjcmlwdD8uc3JjID8/ICcnLCB1cmwgPSAoaWQpID0+IGBhc3NldHMvd29ybGQvJHtpZH0uYmluJHtWRVJTSU9OID8gJz92PScgKyBWRVJTSU9OIDogJyd9YCwgbGVmdCA9IEZMT09SUy5tYXAoKGYsIGkpID0+IGkpLCBmaXJzdCA9IGNsYW1wKHNlY3MuZmluZEluZGV4KChlKSA9PiAnIycgKyBlLmlkID09PSBsb2NhdGlvbi5oYXNoKSwgMCwgOSk7XHJcbiAgdHJ5IHsgYXdhaXQgUHJvbWlzZS5yYWNlKFtQcm9taXNlLmFsbChbRS5wYXJ0cyh1cmwoJ3BhcnRzJykpLCBFLnJvb20oRkxPT1JTW2ZpcnN0XS5pZCwgdXJsKEZMT09SU1tmaXJzdF0uaWQpKSwgZG9jdW1lbnQuZm9udHMucmVhZHldKSwgbmV3IFByb21pc2UoKF8sIG5vKSA9PiBzZXRUaW1lb3V0KCgpID0+IG5vKG5ldyBFcnJvcignc2xvdycpKSwgMTUwMDApKV0pOyB9IGNhdGNoIChlKSB7IHJldHVybiBmbGF0KGUubWVzc2FnZSk7IH1cclxuICBsZWZ0LnNwbGljZShmaXJzdCwgMSk7IGNvbnN0IGFuY2hvciA9IGxvY2F0aW9uLmhhc2ggJiYgJChsb2NhdGlvbi5oYXNoLnJlcGxhY2UoL1teI1xcdy1dL2csICcnKSk7IHJvb3QuY2xhc3NMaXN0LmFkZCgnbGl2ZScpOyBtZWFzdXJlKCk7IGlmIChhbmNob3IpIGFuY2hvci5zY3JvbGxJbnRvVmlldyh7IGJlaGF2aW9yOiAnaW5zdGFudCcgfSk7IHN0LnMgPSBsb2NhdGUoc2Nyb2xsWSkuczsgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKGZyYW1lKTsgcG9rZSgpO1xyXG4gIGxldCB0ID0gMDsgY29uc3QgYWdhaW4gPSAoKSA9PiB7IGNsZWFyVGltZW91dCh0KTsgdCA9IHNldFRpbWVvdXQoKCkgPT4geyBpZiAoIUUpIHJldHVybjsgY29uc3QgTCA9IGxvY2F0ZShzY3JvbGxZKSwga2VlcCA9IEwuczsgbWVhc3VyZSgpOyBjb25zdCBuID0gc3RvcHNbTWF0aC5mbG9vcihrZWVwKV07IGlmIChNYXRoLmFicyhsb2NhdGUoc2Nyb2xsWSkucyAtIGtlZXApID4gMC4zKSBzY3JvbGxUbyh7IHRvcDogbWl4KG4uaW4sIG4ub3V0LCBMLnEpLCBiZWhhdmlvcjogJ2luc3RhbnQnIH0pOyBwb2tlKCk7IH0sIDEyMCk7IH07XHJcbiAgbGV0IHcwID0gaW5uZXJXaWR0aCwgaDAgPSBpbm5lckhlaWdodDsgYWRkRXZlbnRMaXN0ZW5lcigncmVzaXplJywgKCkgPT4geyBpZiAoIXdpZGUubWF0Y2hlcyAmJiBpbm5lcldpZHRoID09PSB3MCAmJiBNYXRoLmFicyhpbm5lckhlaWdodCAtIGgwKSA8IDE0MCkgcmV0dXJuOyB3MCA9IGlubmVyV2lkdGg7IGgwID0gaW5uZXJIZWlnaHQ7IGFnYWluKCk7IH0pOyBuZXcgUmVzaXplT2JzZXJ2ZXIoKCkgPT4geyBjb25zdCBzdW0gPSBwYW5lbHMucmVkdWNlKChhLCBwKSA9PiBhICsgcC5vZmZzZXRIZWlnaHQsIDApOyBpZiAoTWF0aC5hYnMoc3VtIC0gc3Quc3VtKSA+IDYpIGFnYWluKCk7IHN0LnN1bSA9IHN1bTsgfSkub2JzZXJ2ZSgkKCcjbWFpbicpKTsgcGFuZWxzLmZvckVhY2goKHApID0+IG5ldyBSZXNpemVPYnNlcnZlcigoKSA9PiB7IGNvbnN0IHN1bSA9IHBhbmVscy5yZWR1Y2UoKGEsIHEpID0+IGEgKyBxLm9mZnNldEhlaWdodCwgMCk7IGlmIChNYXRoLmFicyhzdW0gLSBzdC5zdW0pID4gNikgeyBzdC5zdW0gPSBzdW07IGFnYWluKCk7IH0gfSkub2JzZXJ2ZShwKSk7IHN0LnN1bSA9IHBhbmVscy5yZWR1Y2UoKGEsIHApID0+IGEgKyBwLm9mZnNldEhlaWdodCwgMCk7XHJcbiAgY29uc3Qgd29yayA9IGFzeW5jICgpID0+IHsgd2hpbGUgKGxlZnQubGVuZ3RoICYmIEUpIHsgbGVmdC5zb3J0KChhLCBiKSA9PiBNYXRoLmFicyhhIC0gc3QucyAtIDAuNCkgLSBNYXRoLmFicyhiIC0gc3QucyAtIDAuNCkpOyBjb25zdCBpID0gbGVmdC5zaGlmdCgpOyB0cnkgeyBhd2FpdCBFLnJvb20oRkxPT1JTW2ldLmlkLCB1cmwoRkxPT1JTW2ldLmlkKSk7IHBva2UoKTsgfSBjYXRjaCB7IGF3YWl0IG5ldyBQcm9taXNlKChyKSA9PiBzZXRUaW1lb3V0KHIsIDE1MDApKTsgbGVmdC5wdXNoKGkpOyB9IH0gfTsgYXdhaXQgUHJvbWlzZS5hbGwoW3dvcmsoKSwgd29yaygpXSk7IHJvb3QuZGF0YXNldC5yZWFkeSA9ICcxJztcclxufVxyXG5zdGFydCgpO1xyXG5pZiAocXVlcnkuaGFzKCdkZWJ1ZycpKSB3aW5kb3cuYmFuayA9IHsgc3QsIFMsIHZpZXcsIGRlbW9zLCBnZXQgRSgpIHsgcmV0dXJuIEU7IH0sIGdldCBzdG9wcygpIHsgcmV0dXJuIHN0b3BzOyB9LCBsb2NhdGUsIG1lYXN1cmUgfTtcclxuIl0sCiAgIm1hcHBpbmdzIjogIjtBQUNPLElBQU0sSUFBSTtBQUFWLElBQWMsSUFBSTtBQUFsQixJQUFnQyxPQUFPO0FBQXZDLElBQTRDLFFBQVEsSUFBSTtBQUV4RCxJQUFNLFNBQVM7QUFJZixJQUFNLFNBQVM7QUFBQSxFQUNwQixFQUFFLElBQUksUUFBUSxNQUFNLEdBQUcsTUFBTSxZQUFZLElBQUksV0FBVyxLQUFLLFVBQVU7QUFBQSxFQUN2RSxFQUFFLElBQUksUUFBUSxNQUFNLEdBQUcsTUFBTSxjQUFjLElBQUksV0FBVyxLQUFLLFVBQVU7QUFBQSxFQUN6RSxFQUFFLElBQUksVUFBVSxNQUFNLEdBQUcsTUFBTSxjQUFjLElBQUksV0FBVyxLQUFLLFVBQVU7QUFBQSxFQUMzRSxFQUFFLElBQUksWUFBWSxNQUFNLElBQUksTUFBTSxZQUFZLElBQUksV0FBVyxLQUFLLFVBQVU7QUFBQSxFQUM1RSxFQUFFLElBQUksWUFBWSxNQUFNLElBQUksTUFBTSxpQkFBaUIsSUFBSSxXQUFXLEtBQUssVUFBVTtBQUFBLEVBQ2pGLEVBQUUsSUFBSSxXQUFXLE1BQU0sSUFBSSxNQUFNLGVBQWUsSUFBSSxXQUFXLEtBQUssVUFBVTtBQUFBLEVBQzlFLEVBQUUsSUFBSSxTQUFTLE1BQU0sS0FBSyxNQUFNLGVBQWUsSUFBSSxXQUFXLEtBQUssVUFBVTtBQUFBLEVBQzdFLEVBQUUsSUFBSSxVQUFVLE1BQU0sS0FBSyxNQUFNLGVBQWUsSUFBSSxXQUFXLEtBQUssVUFBVTtBQUFBLEVBQzlFLEVBQUUsSUFBSSxZQUFZLE1BQU0sS0FBSyxNQUFNLFlBQVksSUFBSSxXQUFXLEtBQUssVUFBVTtBQUFBLEVBQzdFLEVBQUUsSUFBSSxTQUFTLE1BQU0sS0FBTSxNQUFNLGFBQWEsSUFBSSxXQUFXLEtBQUssVUFBVTtBQUM5RTtBQUNPLElBQU0sU0FBUztBQUdmLElBQU0sUUFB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QUFFLFFBQU0sSUFBSSxTQUFTLElBQUksTUFBTSxDQUFDLElBQUk7QUFBRyxTQUFPLEtBQUssSUFBSSxLQUFLLElBQUksSUFBSSxJQUFJLElBQUksSUFBSTtBQUFHO0FBQzFHLElBQU0sWUFBWSxDQUFDLE1BQU07QUFBRSxNQUFJLE1BQU0sQ0FBQztBQUFHLFFBQU0sSUFBSSxRQUFRLElBQUk7QUFBTSxTQUFPLElBQUksSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJLEtBQUssS0FBSyxNQUFNLEtBQUssSUFBSSxPQUFPLElBQUksTUFBTSxJQUFJLEtBQUssS0FBSyxPQUFPLEtBQUssSUFBSSxTQUFTLEtBQUssS0FBSyxRQUFRLEtBQUssSUFBSTtBQUFVO0FBR3RPLFNBQVMsSUFBSSxHQUFHLEdBQUcsR0FBRyxLQUFLLEdBQUcsS0FBSyxHQUFHLEtBQUssR0FBRyxLQUFLLEdBQUcsS0FBSyxJQUFJLEtBQUssSUFBSTtBQUM3RSxRQUFNLElBQUksS0FBSyxJQUFJLEVBQUUsR0FBRyxJQUFJLEtBQUssSUFBSSxFQUFFLEdBQUcsSUFBSSxLQUFLLElBQUksRUFBRSxHQUFHLElBQUksS0FBSyxJQUFJLEVBQUUsR0FBRyxJQUFJLEtBQUssSUFBSSxFQUFFLEdBQUcsSUFBSSxLQUFLLElBQUksRUFBRTtBQUMvRyxTQUFPLEVBQUUsSUFBSSxJQUFJLElBQUksSUFBSSxLQUFLLEtBQUssSUFBSSxJQUFJLElBQUksSUFBSSxLQUFLLElBQUksSUFBSSxJQUFJLElBQUksR0FBRyxJQUFJLElBQUksSUFBSSxJQUFJLElBQUksSUFBSSxDQUFDLElBQUksSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJLElBQUksS0FBSyxLQUFLLElBQUksSUFBSSxJQUFJLElBQUksS0FBSyxJQUFJLElBQUksSUFBSSxJQUFJLENBQUM7QUFDbEw7QUFDTyxTQUFTLElBQUksR0FBRyxHQUFHO0FBQ3hCLFFBQU0sSUFBSSxJQUFJLE1BQU0sRUFBRTtBQUN0QixXQUFTLElBQUksR0FBRyxJQUFJLElBQUksS0FBSyxHQUFHO0FBQUUsVUFBTSxJQUFJLEVBQUUsQ0FBQyxHQUFHLElBQUksRUFBRSxJQUFJLENBQUMsR0FBRyxJQUFJLEVBQUUsSUFBSSxDQUFDO0FBQUcsYUFBUyxJQUFJLEdBQUcsSUFBSSxHQUFHLElBQUssR0FBRSxJQUFJLENBQUMsSUFBSSxJQUFJLEVBQUUsQ0FBQyxJQUFJLElBQUksRUFBRSxJQUFJLENBQUMsSUFBSSxJQUFJLEVBQUUsSUFBSSxDQUFDLEtBQUssTUFBTSxJQUFJLEVBQUUsSUFBSSxDQUFDLElBQUk7QUFBQSxFQUFJO0FBQ3hMLFNBQU87QUFDVDtBQUNPLElBQU0sUUFBUSxDQUFDLEdBQUcsR0FBRyxHQUFHLE1BQU0sQ0FBQyxFQUFFLENBQUMsSUFBSSxJQUFJLEVBQUUsQ0FBQyxJQUFJLElBQUksRUFBRSxDQUFDLElBQUksSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsSUFBSSxJQUFJLEVBQUUsQ0FBQyxJQUFJLElBQUksRUFBRSxDQUFDLElBQUksSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsSUFBSSxJQUFJLEVBQUUsQ0FBQyxJQUFJLElBQUksRUFBRSxFQUFFLElBQUksSUFBSSxFQUFFLEVBQUUsQ0FBQztBQUVwSixTQUFTLElBQUksR0FBRyxHQUFHLEdBQUc7QUFDM0IsUUFBTSxJQUFJLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxHQUFHLElBQUksRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLEdBQUcsSUFBSSxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsR0FBRyxJQUFJLEtBQUssTUFBTSxHQUFHLEdBQUcsQ0FBQyxLQUFLLE1BQU0sS0FBSyxJQUFJLEdBQUcsS0FBSyxJQUFJLEdBQUcsS0FBSyxJQUFJO0FBQzNILE1BQUksSUFBSSxJQUFJO0FBQUksTUFBSSxLQUFLLElBQUksRUFBRSxJQUFJLE1BQU07QUFBRSxTQUFLO0FBQUksU0FBSztBQUFHLFNBQUssQ0FBQztBQUFBLEVBQUksT0FBTztBQUFFLFNBQUs7QUFBRyxTQUFLO0FBQUcsU0FBSztBQUFBLEVBQUc7QUFDdkcsUUFBTSxJQUFJLEtBQUssS0FBSyxLQUFLLEtBQUssS0FBSztBQUFJLFFBQU0sSUFBSTtBQUFJLFFBQU0sSUFBSTtBQUFJLFFBQU0sSUFBSTtBQUFJLFFBQU0sSUFBSSxLQUFLLE1BQU0sSUFBSSxJQUFJLEVBQUU7QUFBRyxRQUFNO0FBQUcsUUFBTTtBQUFHLFFBQU07QUFDM0ksUUFBTSxLQUFLLEtBQUssS0FBSyxLQUFLLElBQUksS0FBSyxLQUFLLEtBQUssS0FBSyxJQUFJLEtBQUssS0FBSyxLQUFLLEtBQUs7QUFDMUUsU0FBTyxDQUFDLEtBQUssR0FBRyxHQUFHLEtBQUssR0FBRyxFQUFFLENBQUMsR0FBRyxLQUFLLEdBQUcsR0FBRyxLQUFLLEdBQUcsRUFBRSxDQUFDLEdBQUcsS0FBSyxHQUFHLEdBQUcsS0FBSyxHQUFHLEVBQUUsQ0FBQyxDQUFDO0FBQ25GO0FBRU8sU0FBUyxTQUFTLEtBQUssSUFBSSxLQUFLLFFBQVEsSUFBSSxJQUFJLE9BQU8sR0FBRyxNQUFNLEtBQUs7QUFDMUUsTUFBSSxLQUFLLElBQUksQ0FBQyxJQUFJLEdBQUcsQ0FBQyxHQUFHLEtBQUssSUFBSSxDQUFDLElBQUksR0FBRyxDQUFDLEdBQUcsS0FBSyxJQUFJLENBQUMsSUFBSSxHQUFHLENBQUM7QUFBRyxNQUFJLElBQUksS0FBSyxNQUFNLElBQUksSUFBSSxFQUFFO0FBQUcsUUFBTTtBQUFHLFFBQU07QUFBRyxRQUFNO0FBQzNILE1BQUksS0FBSyxJQUFJLEtBQUssQ0FBQztBQUFJLE1BQUksS0FBSyxNQUFNLElBQUksRUFBRTtBQUFHLFFBQU07QUFBRyxRQUFNO0FBQUcsUUFBTSxLQUFLLEtBQUssSUFBSSxLQUFLLEtBQUssS0FBSyxLQUFLLElBQUksS0FBSyxDQUFDLEtBQUs7QUFDeEgsUUFBTSxJQUFJLElBQUksS0FBSyxJQUFJLE1BQU0sQ0FBQyxHQUFHLElBQUksSUFBSSxRQUFRLEtBQUssTUFBTSxTQUFTLE9BQU8sTUFBTSxJQUFLLElBQUksTUFBTSxRQUFTLE9BQU87QUFDakgsUUFBTUEsTUFBSyxFQUFFLEtBQUssSUFBSSxDQUFDLElBQUksS0FBSyxJQUFJLENBQUMsSUFBSUMsTUFBSyxFQUFFLEtBQUssSUFBSSxDQUFDLElBQUksS0FBSyxJQUFJLENBQUMsSUFBSSxLQUFLLElBQUksQ0FBQyxJQUFJLEtBQUssRUFBRSxLQUFLLElBQUksQ0FBQyxJQUFJLEtBQUssSUFBSSxDQUFDLElBQUksS0FBSyxJQUFJLENBQUM7QUFDdkksUUFBTSxJQUFJLElBQUksYUFBYSxFQUFFLEdBQUcsSUFBSSxDQUFDLENBQUMsSUFBSSxHQUFHLElBQUlELEdBQUUsR0FBRyxDQUFDLElBQUksSUFBSSxJQUFJQyxHQUFFLEdBQUcsQ0FBQyxJQUFJLElBQUksSUFBSSxFQUFFLENBQUM7QUFDeEYsV0FBUyxJQUFJLEdBQUcsSUFBSSxHQUFHLEtBQUs7QUFBRSxNQUFFLElBQUksQ0FBQyxJQUFJLElBQUksRUFBRSxDQUFDLEVBQUUsQ0FBQyxJQUFJLEtBQUssRUFBRSxDQUFDLEVBQUUsQ0FBQztBQUFHLE1BQUUsSUFBSSxJQUFJLENBQUMsSUFBSSxJQUFJLEVBQUUsQ0FBQyxFQUFFLENBQUMsSUFBSSxLQUFLLEVBQUUsQ0FBQyxFQUFFLENBQUM7QUFBRyxNQUFFLElBQUksSUFBSSxDQUFDLElBQUksSUFBSSxFQUFFLENBQUMsRUFBRSxDQUFDLEtBQUssTUFBTSxJQUFJLElBQUk7QUFBSSxNQUFFLElBQUksSUFBSSxDQUFDLElBQUksQ0FBQyxFQUFFLENBQUMsRUFBRSxDQUFDO0FBQUEsRUFBRztBQUN6TCxTQUFPO0FBQ1Q7QUFDTyxTQUFTLFFBQVEsSUFBSSxHQUFHLEdBQUcsR0FBRyxHQUFHLEdBQUc7QUFDekMsUUFBTSxJQUFJLEdBQUcsQ0FBQyxJQUFJLElBQUksR0FBRyxDQUFDLElBQUksSUFBSSxHQUFHLEVBQUUsSUFBSSxJQUFJLEdBQUcsRUFBRTtBQUNwRCxTQUFPLEdBQUcsR0FBRyxDQUFDLElBQUksSUFBSSxHQUFHLENBQUMsSUFBSSxJQUFJLEdBQUcsQ0FBQyxJQUFJLElBQUksR0FBRyxFQUFFLEtBQUssSUFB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RyxNQUFBQSxHQUFFLE1BQU07QUFBUyxTQUFHLElBQUk7QUFBQSxJQUN0UTtBQUFBLEVBQ0Y7QUFDQSxTQUFPQTtBQUNUOzs7QUN2Sk8sSUFBTSxNQUFNO0FBQ1osSUFBTSxRQUFRLENBQUMsTUFBTSxDQUFDLElBQUksU0FBUyxJQUFJLFNBQVMsTUFBTTtBQUV0RCxJQUFNLFFBQVEsQ0FBQyxNQUFPLE1BQU0sU0FBUyxNQUFNLENBQUMsSUFBSSxNQUFNLE1BQU0sQ0FBQyxJQUFJO0FBQ2pFLElBQU0sU0FBUyxDQUFDLE1BQU07QUFBRSxRQUFNLElBQUksTUFBTSxLQUFLLE1BQU0sQ0FBQyxHQUFHLEdBQUcsQ0FBQztBQUFHLFNBQU8sSUFBSSxNQUFNLENBQUMsR0FBRyxNQUFNLEtBQUssSUFBSSxHQUFHLElBQUksQ0FBQyxDQUFDLEdBQUcsSUFBSSxDQUFDO0FBQUc7QUFFN0gsSUFBTSxPQUFPLENBQUMsQ0FBQyxNQUFNLEtBQUssR0FBRyxDQUFDLE9BQU8sSUFBSSxHQUFHLENBQUMsT0FBTyxJQUFJLEdBQUcsQ0FBQyxPQUFPLElBQUksR0FBRyxDQUFDLE9BQU8sSUFBSSxHQUFHLENBQUMsT0FBTyxJQUFJLEdBQUcsQ0FBQyxPQUFPLElBQUksR0FBRyxDQUFDLE1BQU0sSUFBSSxHQUFHLENBQUMsT0FBTyxJQUFJLEdBQUcsQ0FBQyxNQUFNLElBQUksQ0FBQztBQUNoSyxJQUFNLE1BQU07QUFHTCxTQUFTLE9BQU8sR0FBR0csT0FBTSxNQUFNO0FBQ3BDLFFBQU0sSUFBSSxNQUFNLEtBQUssTUFBTSxDQUFDLEdBQUcsR0FBRyxDQUFDLEdBQUcsSUFBSSxPQUFPLEdBQUcsR0FBRyxJQUFJLENBQUMsR0FBRyxJQUFJLEtBQUssQ0FBQyxHQUFHLElBQUksS0FBSyxJQUFJLENBQUMsR0FBRyxNQUFNLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsQ0FBQyxJQUFJLEtBQUssQ0FBQyxHQUFHLE1BQU0sSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxDQUFDLElBQUksS0FBSyxDQUFDLEdBQUcsSUFBSUEsTUFBSyxRQUFRO0FBQ3RMLFFBQU0sT0FBT0EsTUFBSyxRQUFRLElBQUksT0FBTyxJQUFJLE9BQU8sT0FBTyxJQUFJLEtBQUssSUFBSSxNQUFNLENBQUMsR0FBRyxJQUFJLE9BQU8sQ0FBQyxLQUFLLElBQUksSUFBSSxJQUFJQSxNQUFLLE1BQU1BLE1BQUssS0FBSyxDQUFDLElBQUlBLE1BQUssT0FBTyxNQUFNLEdBQUcsS0FBSyxDQUFDLE9BQU8sR0FBRyxHQUFHLElBQUk7QUFDakwsU0FBTyxFQUFFLElBQUksS0FBSyxDQUFDLEdBQUcsQ0FBQyxJQUFJLEtBQUssSUFBSSxHQUFHLElBQUksS0FBSyxJQUFJLEdBQUcsSUFBSSxNQUFNLElBQUksS0FBSyxJQUFJLEdBQUcsSUFBSSxNQUFNLEdBQUcsQ0FBQyxJQUFJLEtBQUssSUFBSSxHQUFHLElBQUksS0FBSyxJQUFJLEdBQUcsSUFBSSxJQUFJLEdBQUcsS0FBSyxLQUFLLElBQUlBLE1BQUssSUFBSSxJQUFJLEVBQUU7QUFDeks7QUFFTyxTQUFTLEtBQUtDLElBQUcsTUFBTSxJQUFJQyxRQUFPLElBQUksT0FBTyxJQUFJLENBQUMsTUFBTSxNQUFNLElBQUksR0FBRztBQUMxRSxRQUFNLElBQUk7QUFBSSxNQUFJLElBQUk7QUFBTSxXQUFTLElBQUksR0FBRyxLQUFLLEdBQUcsS0FBSztBQUFFLFVBQU0sSUFBSSxJQUFJLEdBQUcsSUFBSSxLQUFLLElBQUksSUFBSSxLQUFLLEVBQUUsSUFBSUEsUUFBTyxJQUFJLENBQUMsSUFBSSxLQUFLLENBQUMsR0FBRyxHQUFHLENBQUMsR0FBRyxDQUFDLElBQUksR0FBRyxJQUFJLEtBQUssQ0FBQyxHQUFHLEdBQUcsQ0FBQyxHQUFHLENBQUMsR0FBRyxJQUFJLEtBQUssQ0FBQyxHQUFHLEdBQUcsQ0FBQyxHQUFHLENBQUMsQ0FBQztBQUFHLElBQUFELEdBQUUsSUFBSSxPQUFPLElBQUksR0FBRyxHQUFHLENBQUMsR0FBRyxDQUFDO0FBQUcsUUFBSTtBQUFBLEVBQUc7QUFDek87QUFHQSxJQUFNLElBQUssa0JBQUMsTUFBTSxPQUFRLElBQUssSUFBSSxRQUFTLGNBQWMsWUFBYSxJQUFJO0FBQTNFLElBQThFLElBQUksTUFBTSxNQUFNLElBQUk7QUFBbEcsSUFBdUcsU0FBUyxDQUFDO0FBQWpILElBQW9ILElBQUksQ0FBQyxHQUFHLEdBQUcsQ0FBQztBQUFoSSxJQUFtSSxRQUFRLENBQUMsR0FBRyxNQUFNLEdBQUc7QUFDeEosSUFBTSxPQUFPLENBQUMsR0FBRyxHQUFHLEdBQUcsR0FBRyxHQUFHLEdBQUcsUUFBUSxPQUFPLEtBQUssRUFBRSxHQUFHLElBQUksR0FBRyxHQUFHLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxHQUFHLENBQUMsR0FBRyxJQUFJLElBQUksSUFBSSxHQUFHLElBQUksSUFBSSxJQUFJLEdBQUcsR0FBRyxHQUFHLFFBQVEsR0FBRyxHQUFHLEdBQUcsSUFBSSxDQUFDO0FBQ25KLFNBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLO0FBQzFCLFFBQU0sSUFBSSxNQUFNLElBQUksSUFBSSxNQUFNLENBQUMsTUFBTSxPQUFPLElBQUksRUFBRSxDQUFDO0FBQ25ELFdBQVMsSUFBSSxNQUFNLElBQUksSUFBSSxJQUFJLEtBQUssSUFBSSxNQUFNO0FBQzVDLFVBQU0sSUFBSSxNQUFNLEVBQUUsSUFBSSxLQUFLLE9BQU8sTUFBTSxJQUFJLEtBQUssTUFBTSxJQUFJLE9BQU8sT0FBTyxFQUFFLEtBQUssTUFBTSxJQUFJLEtBQUssS0FBSyxJQUFJLEtBQUssSUFBSSxHQUFHLE1BQU0sQ0FBQyxHQUFHLElBQUksSUFBSTtBQUFHLFNBQUssSUFBSTtBQUNsSixTQUFLLEdBQUcsSUFBSSxJQUFJLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxHQUFHO0FBQUcsVUFBTSxJQUFJLEVBQUU7QUFDakQsUUFBSSxJQUFJLEtBQU0sTUFBSyxHQUFHLElBQUksR0FBRyxHQUFHLE1BQU0sR0FBRyxLQUFLLEdBQUc7QUFBQSxhQUFZLElBQUksS0FBSztBQUFFLFdBQUssSUFBSSxJQUFJLE1BQU0sSUFBSSxNQUFNLEdBQUcsSUFBSSxLQUFLLEtBQUssS0FBSyxHQUFHO0FBQUcsV0FBSyxJQUFJLElBQUksTUFBTSxJQUFJLEtBQUssR0FBRyxJQUFJLEtBQUssS0FBSyxLQUFLLEdBQUc7QUFBQSxJQUFHLFdBQVcsSUFBSSxJQUFLLE1BQUssR0FBRyxJQUFJLE1BQU0sR0FBRyxJQUFJLEtBQUssS0FBSyxLQUFLLEdBQUc7QUFDeFAsUUFBSSxJQUFJLEdBQUc7QUFBRSxZQUFNLE9BQU8sS0FBSyxNQUFNLElBQUksSUFBSTtBQUFHLGVBQVMsSUFBSSxHQUFHLElBQUksS0FBSyxJQUFJLElBQUksSUFBSSxNQUFNLENBQUMsR0FBRyxJQUFLLFVBQVMsSUFBSSxHQUFHLElBQUksTUFBTSxJQUFLLEtBQUksRUFBRSxJQUFJLElBQUssUUFBTyxLQUFLLEVBQUUsR0FBRyxJQUFJLEtBQUssS0FBSyxPQUFPLEtBQUssS0FBSyxNQUFNLElBQUksTUFBTSxJQUFJLEtBQUssSUFBSSxNQUFNLEdBQUcsR0FBRyxHQUFHLE1BQU0sTUFBTSxJQUFJLEdBQUcsSUFBSSxJQUFJLElBQUksSUFBSSxLQUFLLElBQUksSUFBSSxJQUFJLEtBQUssR0FBRyxHQUFHLFFBQVEsR0FBRyxPQUFPLEdBQUcsRUFBRSxDQUFDO0FBQUEsSUFBRztBQUN4VSxTQUFLLElBQUksSUFBSSxFQUFFLElBQUk7QUFBQSxFQUNyQjtBQUNGO0FBQ0EsS0FBSyxHQUFHLElBQUksSUFBSSxLQUFLLEtBQUssSUFBSSxHQUFHLElBQUk7QUFBRyxLQUFLLEdBQUcsSUFBSSxNQUFNLE9BQU8sS0FBSyxNQUFNLEdBQUcsSUFBSTtBQUNuRixTQUFTLElBQUksR0FBRyxJQUFJLElBQUksS0FBSztBQUFFLFFBQU0sSUFBSSxPQUFPLEVBQUUsSUFBSSxLQUFLLElBQUksSUFBSSxNQUFNLEVBQUUsSUFBSTtBQUFJLFNBQU8sS0FBSyxFQUFFLEdBQUcsS0FBSyxFQUFFLElBQUksT0FBTyxJQUFJLEdBQUcsUUFBUSxFQUFFLElBQUksR0FBRyxHQUFHLEdBQUcsRUFBRSxJQUFJLEdBQUcsR0FBRyxJQUFJLE1BQU0sR0FBRyxHQUFHLElBQUksSUFBSSxHQUFHLElBQUksSUFBSSxHQUFHLEdBQUcsS0FBSyxHQUFHLFFBQVEsR0FBRyxHQUFHLEdBQUcsTUFBTSxFQUFFLElBQUksSUFBSSxDQUFDO0FBQUc7QUFFL08sU0FBUyxRQUFRQSxJQUFHLE1BQU0sTUFBTSxLQUFLO0FBQzFDLGFBQVcsS0FBSyxRQUFRO0FBQUUsVUFBTSxRQUFRLFFBQVEsSUFBSyxDQUFDLEVBQUUsSUFBSyxNQUFNO0FBQUcsUUFBSSxFQUFFLEtBQUssT0FBTyxTQUFTLEVBQUUsS0FBSyxPQUFPLE1BQU87QUFBVSxJQUFBQSxHQUFFLElBQUksRUFBRSxHQUFHLEVBQUUsR0FBRyxFQUFFLEdBQUcsRUFBRSxDQUFDO0FBQUEsRUFBRztBQUMzSixNQUFJLElBQUssQ0FBQUEsR0FBRSxJQUFJLFFBQVEsSUFBSSxNQUFNLEtBQUssS0FBSyxHQUFHLEdBQUcsR0FBRyxHQUFHLEdBQUcsQ0FBQyxPQUFPLE1BQU0sSUFBSSxHQUFHLENBQUM7QUFDaEYsRUFBQUEsR0FBRSxNQUFNLE1BQU0sTUFBTSxJQUFJO0FBQzFCOzs7QUN6Q0EsSUFBTSxNQUFNLENBQUMsT0FBTyxNQUFNLElBQUs7QUFHL0IsSUFBTSxJQUFJO0FBQUEsRUFDUixNQUFNLEVBQUUsR0FBRyxNQUFNLEdBQUcsQ0FBQyxDQUFDLE9BQU8sTUFBTSxHQUFHLEdBQUcsQ0FBQyxNQUFNLEtBQUssSUFBSSxDQUFDLEdBQUcsR0FBRyxDQUFDLENBQUMsT0FBTyxPQUFPLEdBQUcsR0FBRyxDQUFDLE1BQU0sTUFBTSxJQUFJLENBQUMsRUFBRTtBQUFBLEVBQzFHLElBQUksRUFBRSxHQUFHLE1BQU0sR0FBRyxDQUFDLENBQUMsT0FBTyxNQUFNLEdBQUcsR0FBRyxDQUFDLE1BQU0sTUFBTSxHQUFHLENBQUMsR0FBRyxHQUFHLENBQUMsQ0FBQyxPQUFPLE9BQU8sSUFBSSxHQUFHLENBQUMsTUFBTSxPQUFPLElBQUksQ0FBQyxFQUFFO0FBQUEsRUFDMUcsT0FBTyxFQUFFLEdBQUcsTUFBTSxHQUFHLENBQUMsQ0FBQyxNQUFNLEtBQUssSUFBSSxHQUFHLENBQUMsTUFBTSxNQUFNLElBQUksQ0FBQyxHQUFHLEdBQUcsQ0FBQyxDQUFDLE9BQU8sSUFBTSxJQUFJLEdBQUcsQ0FBQyxNQUFNLE9BQU8sR0FBRyxDQUFDLEVBQUU7QUFBQSxFQUMzRyxPQUFPLEVBQUUsR0FBRyxNQUFNLEdBQUcsQ0FBQyxDQUFDLE1BQU0sTUFBTSxHQUFHLEdBQUcsQ0FBQyxNQUFNLE1BQU0sR0FBRyxDQUFDLEdBQUcsR0FBRyxDQUFDLENBQUMsTUFBTSxPQUFPLElBQUksR0FBRyxDQUFDLE1BQU0sT0FBTyxHQUFHLENBQUMsRUFBRTtBQUFBLEVBQzFHLE9BQU8sRUFBRSxHQUFHLE1BQU0sR0FBRyxDQUFDLENBQUMsT0FBTyxNQUFNLElBQUksR0FBRyxDQUFDLE1BQU0sTUFBTSxJQUFJLENBQUMsR0FBRyxHQUFHLENBQUMsQ0FBQyxPQUFPLE1BQU0sSUFBSSxHQUFHLENBQUMsTUFBTSxNQUFNLElBQUksQ0FBQyxFQUFFO0FBQUEsRUFDN0csT0FBTyxFQUFFLEdBQUcsTUFBTSxHQUFHLENBQUMsQ0FBQyxNQUFNLE9BQU8sR0FBRyxHQUFHLENBQUMsS0FBSyxLQUFLLElBQUksQ0FBQyxHQUFHLEdBQUcsQ0FBQyxDQUFDLE9BQU8sT0FBTyxJQUFJLEdBQUcsQ0FBQyxNQUFNLE9BQU8sSUFBSSxDQUFDLEVBQUU7QUFBQSxFQUM1RyxPQUFPLEVBQUUsR0FBRyxHQUFHLEdBQUcsQ0FBQyxDQUFDLE1BQU0sTUFBTSxHQUFHLEdBQUcsQ0FBQyxLQUFLLE1BQU0sR0FBRyxDQUFDLEdBQUcsR0FBRyxDQUFDLENBQUMsT0FBTyxPQUFPLElBQUksR0FBRyxDQUFDLE1BQU0sT0FBTyxJQUFJLENBQUMsRUFBRTtBQUMxRztBQUNBLElBQU0sS0FBSyxDQUFDLEdBQUcsR0FBRyxNQUFNLENBQUMsSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxDQUFDLEdBQUcsSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxDQUFDLEdBQUcsSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxDQUFDLENBQUM7QUFDNUUsSUFBTSxRQUFRLENBQUMsR0FBRyxHQUFHLE1BQU07QUFBRSxNQUFJLE9BQU8sTUFBTSxXQUFXLEVBQUUsQ0FBQyxJQUFJO0FBQUcsTUFBSSxPQUFPLE1BQU0sV0FBVyxFQUFFLENBQUMsSUFBSTtBQUFHLFNBQU8sRUFBRSxHQUFHLElBQUksRUFBRSxHQUFHLEVBQUUsR0FBRyxDQUFDLEdBQUcsR0FBRyxDQUFDLEdBQUcsRUFBRSxFQUFFLENBQUMsR0FBRyxFQUFFLEVBQUUsQ0FBQyxHQUFHLENBQUMsR0FBRyxHQUFHLEVBQUUsRUFBRSxDQUFDLEdBQUcsRUFBRSxFQUFFLENBQUMsR0FBRyxDQUFDLENBQUMsR0FBRyxHQUFHLENBQUMsR0FBRyxFQUFFLEVBQUUsQ0FBQyxHQUFHLEVBQUUsRUFBRSxDQUFDLEdBQUcsQ0FBQyxHQUFHLEdBQUcsRUFBRSxFQUFFLENBQUMsR0FBRyxFQUFFLEVBQUUsQ0FBQyxHQUFHLENBQUMsQ0FBQyxFQUFFO0FBQUc7QUFHdFAsU0FBUyxLQUFLRSxJQUFHLEdBQUcsR0FBRyxHQUFHQyxNQUFLLE1BQU0sR0FBRyxHQUFHLFNBQVMsUUFBUTtBQUMxRCxRQUFNLEtBQUssRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLEdBQUcsS0FBSyxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsR0FBRyxLQUFLLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxHQUFHLElBQUksS0FBSyxNQUFNLElBQUksSUFBSSxFQUFFLEtBQUssTUFBTSxJQUFJLEtBQUssSUFBSSxHQUFHQSxPQUFNLEtBQUssR0FBRyxJQUFJLElBQUk7QUFDdEksUUFBTSxJQUFJLENBQUMsRUFBRSxDQUFDLElBQUksS0FBSyxHQUFHLEVBQUUsQ0FBQyxJQUFJLEtBQUssR0FBRyxFQUFFLENBQUMsSUFBSSxLQUFLLENBQUMsR0FBRyxJQUFJLEtBQUssS0FBSyxLQUFLLElBQUksSUFBSUEsT0FBTUEsT0FBTSxJQUFJLEtBQUssQ0FBQyxDQUFDLElBQUk7QUFDL0csUUFBTSxJQUFJLEVBQUUsRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLEtBQUssSUFBSSxLQUFLLENBQUMsSUFBSSxJQUFJLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxLQUFLLElBQUksS0FBSyxDQUFDLElBQUksSUFBSSxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsS0FBSyxJQUFJLEtBQUssQ0FBQyxJQUFJLENBQUM7QUFDNUcsRUFBQUQsR0FBRSxJQUFJLE9BQU8sSUFBSSxHQUFHLElBQUksR0FBRyxHQUFHLENBQUMsQ0FBQyxHQUFHLENBQUM7QUFBRyxFQUFBQSxHQUFFLElBQUksT0FBTyxJQUFJLEdBQUcsSUFBSSxHQUFHLEdBQUcsSUFBSSxJQUFJLENBQUMsR0FBRyxDQUFDO0FBQUcsRUFBQUEsR0FBRSxJQUFJLFFBQVEsSUFBSSxHQUFHLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsR0FBRyxHQUFHLEdBQUcsQ0FBQyxDQUFDLEdBQUcsQ0FBQztBQUMvSSxFQUFBQSxHQUFFLElBQUksU0FBUyxJQUFJLEdBQUcsSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxHQUFHLE1BQU0sQ0FBQyxDQUFDO0FBQ3pEO0FBR08sU0FBUyxPQUFPQSxJQUFHLEdBQUc7QUFDM0IsUUFBTSxNQUFNLEVBQUUsT0FBTyxRQUFRLElBQUksRUFBRSxHQUFHLElBQUksRUFBRSxRQUFRLElBQUksR0FBRyxJQUFJLEVBQUUsTUFBTSxNQUFNLEtBQUssSUFBSSxJQUFJLEdBQUcsSUFBSSxPQUFPLEtBQUssTUFBTSxFQUFFO0FBQ3JILFFBQU0sSUFBSSxJQUFJLEVBQUUsTUFBTSxJQUFJLEVBQUUsR0FBRyxFQUFFLEdBQUcsRUFBRSxHQUFHLEdBQUcsRUFBRSxPQUFPLEdBQUksRUFBRSxTQUFTLENBQUUsR0FBRyxJQUFJLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxFQUFFLElBQUksS0FBSyxFQUFFLEtBQUssQ0FBQyxDQUFDO0FBQ2hILEVBQUFBLEdBQUUsSUFBSSxLQUFLLENBQUM7QUFDWixRQUFNLE9BQU8sQ0FBQyxHQUFHLE1BQU0sS0FBSyxJQUFJLElBQUksTUFBTSxJQUFJLEdBQUcsSUFBSSxJQUFJLEtBQUssT0FBTyxFQUFFLElBQUksUUFBUSxFQUFFLFFBQVEsS0FBSyxNQUFNLElBQUksRUFBRSxVQUFVO0FBQ3hILGFBQVcsS0FBSyxDQUFDLEdBQUcsQ0FBQyxHQUFHO0FBQ3RCLFVBQU0sSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJLEVBQUUsRUFBRSxDQUFDLEdBQUcsSUFBSSxFQUFFLEVBQUUsQ0FBQztBQUMzQyxTQUFLQSxJQUFHLEdBQUcsQ0FBQyxPQUFPLEdBQUcsTUFBTSxJQUFJLEdBQUcsQ0FBQyxFQUFFLENBQUMsSUFBSSxLQUFLLEdBQUcsSUFBSSxHQUFHLEVBQUUsQ0FBQyxJQUFJLEtBQUssSUFBSSxHQUFHLElBQUksR0FBRyxFQUFFLENBQUMsQ0FBQyxHQUFHLE1BQU0sQ0FBQyxPQUFPLEdBQUcsTUFBTSxLQUFLLEdBQUcsT0FBTyxHQUFHLEVBQUUsUUFBUSxRQUFRLENBQUMsR0FBRyxHQUFHLElBQUksT0FBTyxLQUFLLEdBQUcsR0FBRyxDQUFDLEVBQUUsTUFBTSxHQUFHLENBQUMsQ0FBQztBQUNqTSxTQUFLQSxJQUFHLEdBQUcsQ0FBQyxNQUFNLEdBQUcsTUFBTSxJQUFJLEdBQUcsQ0FBQyxFQUFFLENBQUMsSUFBSSxLQUFLLElBQUksR0FBRyxJQUFJLEdBQUcsRUFBRSxDQUFDLElBQUksS0FBSyxJQUFJLEdBQUcsSUFBSSxHQUFHLEVBQUUsQ0FBQyxDQUFDLEdBQUcsTUFBTSxDQUFDLE9BQU8sR0FBRyxLQUFLLEdBQUcsR0FBRyxLQUFLLEVBQUUsUUFBUSxLQUFLLEVBQUUsUUFBUSxRQUFRLENBQUMsRUFBRSxJQUFJLE1BQU0sTUFBTSxHQUFHLE9BQU8sR0FBRyxDQUFDLENBQUM7QUFBQSxFQUNwTTtBQUNBLFFBQU0sSUFBSSxFQUFFLFFBQVEsQ0FBQyxHQUFHLENBQUMsR0FBRyxRQUFRLENBQUMsRUFBRSxTQUFVLElBQUksT0FBUSxJQUFJLFFBQVEsT0FBTyxHQUFHLE1BQU0sS0FBSyxFQUFFLFFBQVEsS0FBSztBQUM3RyxNQUFJLENBQUMsRUFBRSxPQUFRLFlBQVcsS0FBSyxDQUFDLElBQUksQ0FBQyxHQUFHO0FBQ3RDLElBQUFBLEdBQUUsSUFBSSxPQUFPLElBQUksR0FBRyxJQUFJLE9BQU8sR0FBRyxFQUFFLFFBQVEsT0FBTyxNQUFNLEdBQUcsT0FBTyxHQUFHLEdBQUcsUUFBUSxLQUFLLFFBQVEsTUFBTSxPQUFPLEtBQUssQ0FBQyxDQUFDO0FBQ2xILElBQUFBLEdBQUUsSUFBSSxTQUFTLElBQUksR0FBRyxJQUFJLE9BQU8sSUFBSSxNQUFNLEVBQUUsQ0FBQyxHQUFHLElBQUksQ0FBQyxJQUFJLE9BQU8sUUFBUSxJQUFJLEVBQUUsUUFBUSxTQUFTLE1BQU0sRUFBRSxDQUFDLEdBQUcsSUFBSSxDQUFDLElBQUksT0FBTyxPQUFPLEdBQUcsT0FBTyxHQUFHLEdBQUcsT0FBTyxRQUFRLE9BQU8sSUFBSSxDQUFDLENBQUM7QUFBQSxFQUNqTDtBQUNBLFNBQU87QUFDVDtBQUNPLFNBQVMsUUFBUUEsSUFBRyxHQUFHO0FBQzVCLFFBQU0sSUFBSSxPQUFPQSxJQUFHLEVBQUUsR0FBRyxHQUFHLE1BQU0sRUFBRSxLQUFLLENBQUM7QUFDMUMsRUFBQUEsR0FBRSxJQUFJLFFBQVEsSUFBSSxHQUFHLElBQUksT0FBTyxNQUFNLE9BQU8sS0FBSyxLQUFLLFFBQVEsRUFBRSxLQUFLLElBQUksTUFBTSxLQUFLLElBQUksRUFBRSxJQUFJLEdBQUcsSUFBSSxNQUFNLElBQUksQ0FBQyxDQUFDO0FBQ2xILFNBQU8sRUFBRSxHQUFHLE1BQU0sTUFBTSxHQUFHLElBQUksR0FBRyxPQUFPLE1BQU0sRUFBRSxLQUFLLENBQUMsQ0FBQyxHQUFHLElBQUksTUFBTSxPQUFPLE1BQU0sRUFBRSxLQUFLLElBQUksR0FBRyxDQUFDLEdBQUcsSUFBSSxHQUFHLE1BQU0sRUFBRSxLQUFLLENBQUMsQ0FBQyxFQUFFO0FBQzlIOzs7QUM5Q0EsSUFBTSxRQUFRO0FBQ1AsSUFBTSxVQUFVLENBQUMsTUFBTyxLQUFLLElBQUksSUFBSSxNQUFNLElBQUksSUFBSSxLQUFLLEtBQUssSUFBSSxJQUFJLENBQUMsSUFBSSxTQUFVLEtBQUssSUFBSSxLQUFNO0FBRTFHLFNBQVMsS0FBSyxNQUFNLE9BQU8sT0FBTyxLQUFLO0FBQ3JDLE1BQUksU0FBUyxTQUFTLEtBQUssVUFBVSxFQUFHLFFBQU8sRUFBRSxNQUFNLEtBQUssT0FBTztBQUNuRSxRQUFNLE9BQU8sS0FBSyxDQUFDLEVBQUUsUUFBUUUsU0FBUyxJQUFJLElBQUksT0FBUTtBQUN0RCxXQUFTLElBQUksR0FBRyxJQUFJLE1BQU0sS0FBSztBQUM3QixVQUFNLEtBQUtBLFNBQVEsS0FBSztBQUFNLFFBQUksS0FBSyxVQUFVLEtBQUs7QUFDdEQsZUFBV0MsTUFBSyxNQUFNO0FBQUUsVUFBSUEsR0FBRSxDQUFDLElBQUksR0FBSSxNQUFLQSxHQUFFLENBQUM7QUFBRyxVQUFJQSxHQUFFLENBQUMsSUFBSSxHQUFJLE1BQUtBLEdBQUUsQ0FBQztBQUFBLElBQUc7QUFDNUUsUUFBSSxLQUFLLEtBQUssS0FBTTtBQUNwQixVQUFNLEtBQUssS0FBSyxJQUFJLEtBQUssS0FBSyxLQUFLLElBQUksQ0FBQyxHQUFHLElBQUksQ0FBQztBQUFHLGVBQVcsS0FBSyxLQUFNLEVBQUMsRUFBRSxDQUFDLElBQUksS0FBSyxJQUFJLEdBQUcsS0FBSyxDQUFDO0FBQ25HLFFBQUksQ0FBQyxFQUFFLFVBQVUsQ0FBQyxFQUFFLE9BQVE7QUFDNUIsV0FBTyxFQUFFLEdBQUcsSUFBSSxHQUFHLEtBQUssR0FBRyxRQUFRLEdBQUcsT0FBTyxHQUFHLEdBQUcsR0FBRyxLQUFLLEdBQUcsUUFBUSxHQUFHLE9BQU8sR0FBRyxFQUFFO0FBQUEsRUFDdkY7QUFDQSxTQUFPLEVBQUUsTUFBTSxLQUFLLE9BQU87QUFDN0I7QUFDTyxTQUFTLE1BQU0sTUFBTSxFQUFFLFFBQVEsSUFBSSxTQUFTLElBQUksTUFBTSxLQUFLLE9BQU8sSUFBSSxDQUFDLEdBQUc7QUFDL0UsUUFBTSxJQUFJLEtBQUssSUFBSSxRQUFRLEtBQUssTUFBTSxHQUFHLFFBQVEsS0FBSyxLQUFLLEtBQUssS0FBSyxLQUFLLElBQUksR0FBRyxDQUFDLENBQUMsQ0FBQyxHQUFHLFNBQVMsQ0FBQztBQUNqRyxXQUFTLElBQUksR0FBRyxJQUFJLE9BQU8sS0FBSztBQUFFLFVBQU0sT0FBTyxLQUFLLE1BQU07QUFBRyxhQUFTLElBQUksR0FBRyxJQUFJLEdBQUcsS0FBSztBQUFFLFlBQU0sSUFBSSxLQUFNLElBQUksS0FBSyxLQUFLLFNBQVMsS0FBTTtBQUFJLE9BQUMsS0FBSyxDQUFDLEdBQUcsS0FBSyxDQUFDLENBQUMsSUFBSSxDQUFDLEtBQUssQ0FBQyxHQUFHLEtBQUssQ0FBQyxDQUFDO0FBQUEsSUFBRztBQUFFLFdBQU8sS0FBSyxLQUFLLEtBQUssTUFBTSxHQUFHLENBQUMsR0FBRyxHQUFHLE9BQU8sR0FBRyxDQUFDO0FBQUEsRUFBRztBQUMzTyxTQUFPLEVBQUUsUUFBUSxNQUFNLFFBQVEsQ0FBQyxHQUFHLEVBQUU7QUFDdkM7QUFDTyxTQUFTLEtBQUssTUFBTSxHQUFHO0FBQUUsUUFBTSxPQUFPLENBQUM7QUFBRyxNQUFJLE9BQU8sTUFBTSxRQUFRO0FBQUcsU0FBTyxLQUFLLE1BQU0sUUFBVztBQUFFLFVBQU0sT0FBTyxFQUFFLEtBQUssQ0FBQyxJQUFJLEtBQUs7QUFBSSxTQUFLLEtBQUssT0FBTyxJQUFJLENBQUM7QUFBRyxXQUFPLE9BQU8sS0FBSyxJQUFJLEtBQUs7QUFBRztBQUFBLEVBQVM7QUFBRSxTQUFPLEVBQUUsTUFBTSxRQUFRLFFBQVEsUUFBUSxLQUFLLElBQUksRUFBRTtBQUFHO0FBQy9QLFNBQVMsTUFBTSxPQUFPLEdBQUc7QUFBRSxNQUFJLElBQUk7QUFBRyxhQUFXLEtBQUssTUFBTSxPQUFRLE1BQUssS0FBSyxHQUFHLENBQUMsRUFBRTtBQUFRLFNBQU8sTUFBTSxDQUFDLElBQUksTUFBTSxPQUFPLFNBQVMsTUFBTTtBQUFPOzs7QUNqQnhKLElBQU0sSUFBSSxPQUFPLFlBQVksT0FBTyxRQUFRLEVBQUUsS0FBSyxXQUFXLE1BQU0sV0FBVyxPQUFPLFdBQVcsS0FBSyxXQUFXLE9BQU8sV0FBVyxNQUFNLFdBQVcsUUFBUSxXQUFXLEtBQUssV0FBVyxNQUFNLFdBQVcsT0FBTyxVQUFVLENBQUMsRUFBRSxJQUFJLENBQUMsQ0FBQyxHQUFHLENBQUMsTUFBTSxDQUFDLEdBQUcsT0FBTyxDQUFDLENBQUMsQ0FBQyxDQUFDO0FBQzNQLElBQU0sUUFBUSxDQUFDLEdBQUcsTUFBTSxDQUFDLEVBQUUsQ0FBQyxJQUFJLEdBQUcsRUFBRSxDQUFDLElBQUksR0FBRyxFQUFFLENBQUMsSUFBSSxDQUFDO0FBQ3JELElBQU0sT0FBTyxDQUFDLEdBQUcsTUFBTSxLQUFLLE1BQU0sRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLENBQUM7QUFFdkUsU0FBUyxNQUFNLEdBQUcsR0FBRztBQUFFLE1BQUksSUFBSTtBQUFHLFFBQU0sSUFBSSxDQUFDO0FBQUcsV0FBU0MsS0FBSSxHQUFHQSxLQUFJLEVBQUUsU0FBUyxHQUFHQSxLQUFLLE1BQUssRUFBRUEsRUFBQyxJQUFJLEtBQUssRUFBRUEsRUFBQyxHQUFHLEVBQUVBLEtBQUksQ0FBQyxDQUFDO0FBQUcsTUFBSSxJQUFJLE1BQU0sQ0FBQyxJQUFJLEdBQUcsSUFBSTtBQUFHLFNBQU8sSUFBSSxFQUFFLFNBQVMsS0FBSyxJQUFJLEVBQUUsQ0FBQyxFQUFHLE1BQUssRUFBRSxHQUFHO0FBQUcsUUFBTSxJQUFJLElBQUksRUFBRSxDQUFDLEdBQUcsSUFBSSxFQUFFLENBQUMsR0FBRyxJQUFJLEVBQUUsSUFBSSxDQUFDO0FBQUcsU0FBTyxFQUFFLElBQUksQ0FBQyxHQUFHLEdBQUcsQ0FBQyxFQUFFLElBQUksQ0FBQyxNQUFNLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsQ0FBQyxDQUFDLEdBQUcsTUFBTSxLQUFLLElBQUksRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLENBQUMsSUFBSSxLQUFLLE1BQU0sS0FBSyxJQUFJLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxDQUFDLElBQUksS0FBSyxJQUFJLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxDQUFDLElBQUksTUFBTSxJQUFJO0FBQUc7QUFFMVksSUFBTSxJQUFJO0FBQUE7QUFBQSxFQUNmLE1BQU0sRUFBRSxJQUFJLElBQUksTUFBTSxNQUFNLElBQUksTUFBTTtBQUFBLEVBQUcsUUFBUSxFQUFFLE9BQU8sTUFBTSxNQUFNLElBQUksR0FBRyxDQUFDLEdBQUcsR0FBRyxHQUFHLENBQUMsR0FBRyxPQUFPLElBQUk7QUFBQSxFQUN0RyxLQUFLLEVBQUUsTUFBTSxDQUFDLEdBQUcsUUFBUSxJQUFJLE9BQU8sR0FBRztBQUFBLEVBQUcsT0FBTyxFQUFFLElBQUksSUFBSSxLQUFLLEVBQUU7QUFBQSxFQUFHLFNBQVMsRUFBRSxJQUFJLElBQUksT0FBTyxDQUFDLEdBQUcsTUFBTSxNQUFNO0FBQUEsRUFDL0csT0FBTyxFQUFFLElBQUksSUFBSSxJQUFJLEtBQUs7QUFBQSxFQUFHLFFBQVEsRUFBRSxNQUFNLElBQUksR0FBRyxHQUFHLE1BQU0sR0FBRztBQUFBLEVBQUcsVUFBVSxFQUFFLElBQUksSUFBSSxNQUFNLElBQUksYUFBYSxFQUFFLEVBQUU7QUFBQSxFQUFHLE9BQU8sRUFBRSxNQUFNLEVBQUU7QUFDeEk7QUFFQSxTQUFTLEtBQUtDLElBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxHQUFHO0FBQzlCLFFBQU1DLFFBQU8sRUFBRSxNQUFNLElBQUksSUFBSSxHQUFHLEdBQUcsR0FBRyxPQUFPQSxNQUFLLENBQUMsSUFBSSxPQUFPLElBQUksSUFBSSxPQUFPLE9BQU9BLE1BQUssQ0FBQyxJQUFJLE1BQU0sS0FBSyxJQUFJLEVBQUUsSUFBSSxNQUFNLENBQUMsSUFBSSxJQUFJO0FBQUcsRUFBQUQsR0FBRSxJQUFJLE9BQU8sSUFBSSxDQUFDLEdBQUcsSUFBSSxLQUFLLElBQUksR0FBRyxHQUFHLENBQUMsR0FBRyxJQUFJLEtBQUssSUFBSSxHQUFHLEdBQUcsSUFBSSxHQUFHLEVBQUUsR0FBRztBQUFHLEVBQUFBLEdBQUUsSUFBSSxRQUFRLENBQUM7QUFBRyxFQUFBQSxHQUFFLElBQUksUUFBUSxHQUFHLEVBQUUsS0FBSyxPQUFPLEtBQUssSUFBSSxFQUFFLElBQUksQ0FBQyxJQUFJLElBQUksTUFBTSxLQUFLLEVBQUUsRUFBRTtBQUM3UztBQUNBLElBQU0sT0FBTyxDQUFDQSxJQUFHLEdBQUcsR0FBRyxHQUFHLEdBQUcsSUFBSSxLQUFLLEtBQUssVUFBVUEsR0FBRSxLQUFLLElBQUksR0FBRyxJQUFJLElBQUksR0FBRyxDQUFDLEtBQUssS0FBSyxHQUFHLEdBQUcsR0FBRyxDQUFDLEdBQUcsQ0FBQyxHQUFHLEdBQUcsQ0FBQyxHQUFHLEdBQUcsR0FBRyxLQUFLLEdBQUcsQ0FBQztBQUVoSSxJQUFNLElBQUksQ0FBQztBQUNYLEVBQUUsT0FBTyxDQUFDQSxJQUFHLE1BQU07QUFDakIsRUFBQUEsR0FBRSxJQUFJLFFBQVEsSUFBSSxHQUFHLE1BQU0sSUFBSSxHQUFHLEdBQUcsR0FBRyxLQUFLLE1BQU0sR0FBRyxHQUFHLEVBQUUsSUFBSTtBQUFHLEVBQUFBLEdBQUUsSUFBSSxPQUFPLElBQUksQ0FBQyxPQUFPLEdBQUssRUFBRSxHQUFHLENBQUMsTUFBTSxHQUFLLEVBQUUsR0FBRyxHQUFHLEdBQUcsRUFBRSxHQUFHO0FBQ2pJLGFBQVcsQ0FBQyxHQUFHLEdBQUcsR0FBRyxDQUFDLEtBQUssQ0FBQyxDQUFDLE1BQU0sT0FBTyxLQUFLLENBQUMsR0FBRyxDQUFDLE1BQU0sT0FBTyxNQUFNLENBQUMsR0FBRyxDQUFDLEtBQUssT0FBTyxLQUFLLENBQUMsQ0FBQyxHQUFHO0FBQ2hHLFVBQU0sSUFBSSxLQUFLLElBQUksR0FBRyxLQUFLLElBQUksRUFBRSxJQUFJLE1BQU0sQ0FBQyxDQUFDLEtBQUssSUFBSSxLQUFLLElBQUk7QUFBTSxJQUFBQSxHQUFFLElBQUksUUFBUSxJQUFJLEdBQUcsR0FBRyxHQUFHLE1BQU0sR0FBRyxHQUFHLE1BQU0sTUFBTSxHQUFHLEdBQUcsTUFBTSxFQUFFLEtBQUssSUFBSSxDQUFDO0FBQUcsSUFBQUEsR0FBRSxJQUFJLFFBQVEsSUFBSSxJQUFJLEtBQUssSUFBSSxDQUFDLElBQUksTUFBTSxJQUFJLE9BQU8sSUFBSSxNQUFNLElBQUksS0FBSyxJQUFJLENBQUMsSUFBSSxNQUFNLEdBQUcsR0FBRyxHQUFHLEtBQUssR0FBRyxNQUFNLEVBQUUsS0FBSyxJQUFJLENBQUM7QUFBRyxJQUFBQSxHQUFFLElBQUksUUFBUSxJQUFJLElBQUksS0FBSyxJQUFJLENBQUMsSUFBSSxNQUFNLElBQUksT0FBTyxJQUFJLE1BQU0sSUFBSSxLQUFLLElBQUksQ0FBQyxJQUFJLE1BQU0sR0FBRyxHQUFHLEdBQUcsTUFBTSxNQUFNLElBQUksR0FBRyxFQUFFLElBQUk7QUFBQSxFQUMzWTtBQUNGO0FBQ0EsRUFBRSxPQUFPLENBQUNBLElBQUcsTUFBTTtBQUNqQixRQUFNLElBQUksRUFBRSxNQUFNLElBQUksRUFBRSxJQUFJLEVBQUUsSUFBSSxDQUFDLEdBQUcsRUFBRSxDQUFDLElBQUksTUFBTSxRQUFRLEdBQUcsS0FBSyxNQUFNLFFBQVEsSUFBSSxJQUFJLElBQUksR0FBRyxHQUFHLEdBQUcsR0FBRyxFQUFFLEdBQUdFLFFBQU8sSUFBSTtBQUN6SCxRQUFNLElBQUlBLFFBQU8sT0FBTyxLQUFLLElBQUksSUFBSSxFQUFFLElBQUksT0FBTyxPQUFPLEtBQUssSUFBSSxFQUFFLElBQUksR0FBRyxJQUFJO0FBQU0sRUFBQUYsR0FBRSxJQUFJLFFBQVEsSUFBSSxHQUFHLElBQUksR0FBRyxHQUFHLEtBQUssR0FBRyxHQUFHLEdBQUcsTUFBTSxNQUFNLElBQUksQ0FBQyxHQUFHRSxRQUFPLEVBQUUsT0FBTyxDQUFDLE1BQU0sR0FBRyxHQUFHLEdBQUcsR0FBRztBQUN6TCxFQUFBRixHQUFFLEtBQUssSUFBSSxHQUFHLElBQUksR0FBRyxHQUFHLE1BQU0sR0FBRyxHQUFHLEdBQUcsR0FBSyxNQUFNLENBQUMsQ0FBQyxHQUFHRSxRQUFPLENBQUMsR0FBRyxLQUFLLEdBQUcsSUFBSSxDQUFDLEtBQUssR0FBRyxHQUFHLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxHQUFHO0FBQzVHLE1BQUksQ0FBQ0EsU0FBUSxJQUFJLEdBQUc7QUFBRSxVQUFNLElBQUksU0FBUyxJQUFJLE9BQU8sQ0FBQyxLQUFLLElBQUksT0FBTyxLQUFLLEdBQUcsQ0FBQztBQUFJLFFBQUksQ0FBQyxFQUFFLElBQUk7QUFBRSxNQUFBRixHQUFFLElBQUksUUFBUSxJQUFJLEdBQUcsSUFBSSxHQUFHLE1BQU0sTUFBTSxHQUFHLEdBQUcsUUFBUSxLQUFLLElBQUksRUFBRSxJQUFJLEVBQUUsSUFBSSxRQUFRLElBQUksTUFBTSxJQUFJLElBQUksSUFBSSxHQUFHLENBQUMsR0FBRyxFQUFFLE9BQU8sSUFBSTtBQUFBLElBQUc7QUFBRSxJQUFBQSxHQUFFLEtBQUssSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLLEtBQUssR0FBRyxHQUFHLEdBQUcsTUFBTSxDQUFDLENBQUMsR0FBRyxFQUFFLEtBQUssQ0FBQyxLQUFLLEdBQUcsR0FBRyxJQUFJLENBQUMsR0FBRyxNQUFNLElBQUksR0FBRyxHQUFHLEdBQUcsR0FBRyxHQUFHLEdBQUc7QUFBQSxFQUFHO0FBQzlVLE9BQUtBLElBQUcsR0FBRyxNQUFNLEtBQUssSUFBSTtBQUM1QjtBQUNBLElBQU0sUUFBUSxDQUFDLENBQUMsTUFBTSxNQUFNLElBQUksR0FBRyxDQUFDLElBQU0sTUFBTSxHQUFHLEdBQUcsQ0FBQyxJQUFNLE1BQU0sSUFBSSxHQUFHLENBQUMsR0FBSyxNQUFNLENBQUcsR0FBRyxDQUFDLEtBQUssTUFBTSxJQUFJLEdBQUcsQ0FBQyxLQUFLLE1BQU0sSUFBSSxHQUFHLENBQUMsTUFBTSxNQUFNLElBQUksR0FBRyxDQUFDLEtBQUssTUFBTSxHQUFHLEdBQUcsQ0FBQyxLQUFLLElBQU0sSUFBSSxDQUFDO0FBQXpMLElBQTRMLE9BQU8sb0JBQUksSUFBSTtBQUMzTSxTQUFTLE9BQU8sTUFBTSxHQUFHO0FBQ3ZCLFFBQU0sQ0FBQyxJQUFJLElBQUksRUFBRSxJQUFJLE1BQU0sQ0FBQyxHQUFHLE1BQU0sQ0FBQyxHQUFHLElBQUksQ0FBQyxNQUFNO0FBQUUsVUFBTSxJQUFJLEtBQUssS0FBSyxJQUFJLEtBQUssT0FBTyxJQUFJLElBQUksSUFBSTtBQUFTLFdBQU8sSUFBSSxLQUFLLE1BQU0sQ0FBQztBQUFBLEVBQUc7QUFBRyxNQUFJLEtBQUs7QUFDckosUUFBTSxLQUFLLENBQUMsR0FBRyxHQUFHLEtBQUssS0FBSyxHQUFHLE9BQU8sU0FBUztBQUM3QyxVQUFNLElBQUksQ0FBQyxFQUFFLENBQUMsSUFBSSxLQUFLLElBQUksR0FBRyxJQUFJLEtBQUssSUFBSSxHQUFHLElBQUksR0FBRyxFQUFFLENBQUMsSUFBSSxLQUFLLElBQUksR0FBRyxJQUFJLEdBQUcsRUFBRSxDQUFDLElBQUksS0FBSyxJQUFJLEdBQUcsSUFBSSxLQUFLLElBQUksR0FBRyxJQUFJLElBQUksSUFBSSxHQUFHLE1BQU0sT0FBTyxLQUFLLFFBQVEsUUFBUTtBQUFPLFFBQUksS0FBSyxFQUFFLEdBQUcsSUFBSSxHQUFHLEdBQUcsR0FBRyxHQUFHLE9BQU8sTUFBTSxHQUFHLE1BQU0sRUFBRSxNQUFNLFFBQVcsTUFBTSxFQUFFLE1BQU0sR0FBRyxFQUFFLElBQUksRUFBRSxDQUFDO0FBQzNRLFFBQUksRUFBRSxNQUFNLFFBQVc7QUFBRSxZQUFNLElBQUksT0FBTyxFQUFFLEVBQUUsSUFBSSxLQUFLLElBQUksTUFBTSxNQUFNLEVBQUUsS0FBSyxDQUFDLElBQUksS0FBSyxLQUFLLFFBQVEsSUFBSSxPQUFPLE9BQU87QUFBSSxTQUFHLEVBQUUsR0FBRyxHQUFHLE1BQU0sT0FBTyxHQUFHLEdBQUcsSUFBSSxRQUFRLEdBQUcsT0FBTyxHQUFHO0FBQUcsU0FBRyxFQUFFLEdBQUcsR0FBRyxNQUFNLE9BQU8sR0FBRyxJQUFJLEtBQUssSUFBSSxJQUFJLFFBQVEsR0FBRyxPQUFPLEdBQUc7QUFBQSxJQUFHO0FBQUEsRUFDM1A7QUFDQSxLQUFHLE1BQU0sQ0FBQyxJQUFJLE1BQU0sRUFBRSxHQUFHLE1BQU0sR0FBRyxPQUFPLElBQUksR0FBRyxFQUFFO0FBQUcsU0FBTztBQUM5RDtBQUNBLEVBQUUsU0FBUyxDQUFDQSxJQUFHLE1BQU07QUFDbkIsUUFBTSxJQUFJLEVBQUU7QUFBUSxNQUFJLEVBQUUsTUFBTyxPQUFNLFFBQVEsQ0FBQyxHQUFHLE1BQU07QUFDdkQsUUFBSSxJQUFJLEtBQUssSUFBSSxDQUFDO0FBQUcsUUFBSSxDQUFDLEtBQUssRUFBRSxNQUFNLEVBQUUsTUFBTyxNQUFLLElBQUksR0FBSSxJQUFJLEVBQUUsR0FBRyxFQUFFLE9BQU8sR0FBRyxPQUFPLEVBQUUsTUFBTSxPQUFPLENBQUMsR0FBRyxDQUFDLEVBQUUsQ0FBRTtBQUFHLFVBQU0sRUFBRSxLQUFLLElBQUksS0FBSyxFQUFFLE1BQU0sT0FBTyxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsTUFBTSxLQUFLLEtBQUssRUFBRSxHQUFHLElBQUksT0FBTyxFQUFFLElBQUksRUFBRSxPQUFPLElBQUksUUFBUSxHQUFHLElBQUksR0FBRyxNQUFNLE9BQU8sRUFBRSxRQUFRLE9BQU8sQ0FBQztBQUFHLFNBQUtBLElBQUcsRUFBRSxHQUFHLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxHQUFHLE1BQU0sRUFBRSxDQUFDLEdBQUcsSUFBSTtBQUNuVCxlQUFXLEtBQUssRUFBRSxHQUFHO0FBQ25CLFlBQU0sSUFBSSxNQUFNLElBQUksRUFBRSxLQUFLO0FBQUcsVUFBSSxLQUFLLEVBQUc7QUFBVSxZQUFNLEtBQUssSUFBSSxXQUFXLEVBQUUsSUFBSSxHQUFHLElBQUksS0FBSyxJQUFJLEdBQUcsTUFBTSxLQUFLLENBQUMsSUFBSSxNQUFNLEdBQUcsR0FBRyxHQUFHLElBQUksTUFBTSxNQUFNLEdBQUcsR0FBRyxJQUFJLE1BQU0sTUFBTSxHQUFHLENBQUMsSUFBSSxDQUFDLEtBQUssTUFBTSxLQUFLO0FBQUcsVUFBSSxJQUFJLEVBQUU7QUFBRyxVQUFJLElBQUksR0FBRztBQUFFLFlBQUksRUFBRSxNQUFNO0FBQUcsVUFBRSxDQUFDLEtBQUs7QUFBRyxVQUFFLENBQUMsS0FBSztBQUFHLFVBQUUsQ0FBQyxLQUFLO0FBQUEsTUFBRztBQUFFLE1BQUFBLEdBQUUsSUFBSSxRQUFRLEdBQUcsS0FBSyxJQUFJLE1BQU0sRUFBRSxFQUFFO0FBQ3hULFVBQUksRUFBRSxRQUFRLElBQUksS0FBSztBQUFFLGNBQU0sS0FBSyxPQUFPLEtBQUssSUFBSSxFQUFFLE1BQU0sQ0FBQyxJQUFJLFNBQVMsTUFBTSxDQUFDLEVBQUUsQ0FBQyxLQUFLLEtBQUssT0FBTyxLQUFLLElBQUksRUFBRSxJQUFJLENBQUMsSUFBSSxPQUFPLElBQUksSUFBSSxPQUFPLEVBQUUsSUFBSTtBQUFLLFFBQUFBLEdBQUUsSUFBSSxRQUFRLElBQUksRUFBRSxFQUFFLENBQUMsR0FBRyxFQUFFLEVBQUUsQ0FBQyxHQUFHLEVBQUUsRUFBRSxDQUFDLEdBQUcsR0FBRyxFQUFFLElBQUksR0FBRyxHQUFHLElBQUksTUFBTSxJQUFJLEtBQUssQ0FBQyxHQUFHLEtBQUssTUFBTSxDQUFDLE9BQU8sR0FBRyxPQUFPLEdBQUcsT0FBTyxDQUFDLEdBQUcsSUFBSSxNQUFNLEVBQUUsRUFBRTtBQUFHLFlBQUksR0FBSSxDQUFBQSxHQUFFLEtBQUssSUFBSSxFQUFFLEVBQUUsQ0FBQyxHQUFHLEVBQUUsRUFBRSxDQUFDLEdBQUcsRUFBRSxFQUFFLENBQUMsSUFBSSxLQUFLLEdBQUcsR0FBRyxHQUFHLElBQUksR0FBRyxLQUFLLEdBQUcsR0FBRyxHQUFHLEdBQUcsT0FBTyxFQUFFLEVBQUU7QUFBQSxNQUFHO0FBQUEsSUFDeFk7QUFBQSxFQUNGLENBQUM7QUFDRCxhQUFXLEtBQUssQ0FBQyxJQUFJLENBQUMsRUFBRyxDQUFBQSxHQUFFLEtBQUssSUFBSSxJQUFJLEtBQUssS0FBSyxNQUFNLEdBQUcsR0FBRyxHQUFHLEtBQUssTUFBTSxDQUFDLEdBQUcsQ0FBQyxHQUFHLEdBQUcsSUFBSSxHQUFHLEdBQUcsR0FBRyxNQUFNLEtBQUssTUFBTSxFQUFFLEVBQUU7QUFDekgsT0FBS0EsSUFBRyxHQUFHLEtBQUssS0FBSyxJQUFJO0FBQzNCO0FBQ0EsRUFBRSxXQUFXLENBQUNBLElBQUcsTUFBTTtBQUNyQixRQUFNLElBQUksRUFBRSxLQUFLLENBQUMsSUFBSSxFQUFFLEVBQUUsSUFBSSxNQUFNLFFBQVEsUUFBUSxNQUFNLEtBQUssRUFBRSxJQUFJLEVBQUUsU0FBUyxDQUFDO0FBQUcsRUFBQUEsR0FBRSxJQUFJLE9BQU8sSUFBSSxJQUFJLE9BQU8sUUFBUSxNQUFNLElBQUksR0FBRyxHQUFHLEdBQUcsQ0FBQyxHQUFHLEVBQUUsT0FBTyxRQUFRLEdBQUc7QUFDbkssSUFBRSxPQUFPLEVBQUUsS0FBSyxPQUFPLENBQUMsTUFBTSxFQUFFLElBQUksRUFBRSxJQUFJLEdBQUc7QUFDN0MsYUFBVyxLQUFLLEVBQUUsTUFBTTtBQUFFLFVBQU1HLEtBQUksRUFBRSxJQUFJLEVBQUU7QUFBRyxRQUFJLEdBQUcsTUFBTSxFQUFFLE1BQU0sRUFBRSxRQUFRLEVBQUU7QUFDOUUsUUFBSUEsS0FBSSxJQUFLLEtBQUksTUFBTSxNQUFNLFNBQVNBLEtBQUksR0FBRztBQUFBLGFBQVksQ0FBQyxFQUFFLE9BQU9BLEtBQUksS0FBTTtBQUFBLGFBQW1CQSxLQUFJLE1BQU07QUFBRSxVQUFJLE1BQU0sTUFBTSxVQUFVQSxLQUFJLFFBQVEsR0FBRztBQUFHLFlBQU0sRUFBRTtBQUFBLElBQUssT0FBTztBQUFFLFlBQU0sSUFBSUEsS0FBSTtBQUFNLFVBQUksRUFBRSxJQUFJLENBQUMsTUFBTSxJQUFJLENBQUMsSUFBSSxFQUFFLElBQUksS0FBSyxLQUFLLElBQUksTUFBTSxFQUFFLElBQUksS0FBSyxNQUFNLElBQUksSUFBSSxDQUFDLEdBQUcsTUFBTSxJQUFJLENBQUMsQ0FBQyxHQUFHLE1BQU0sTUFBTTtBQUFHLFlBQU0sRUFBRTtBQUFBLElBQUs7QUFDOVQsSUFBQUgsR0FBRSxJQUFJLFdBQVcsSUFBSSxHQUFHLEVBQUUsSUFBSSxFQUFFLFFBQVEsRUFBRSxTQUFTLE1BQU0sS0FBSyxLQUFLLElBQUksR0FBRyxHQUFHLEVBQUUsUUFBUSxFQUFFLFNBQVMsTUFBTSxLQUFLLEtBQUssSUFBSSxDQUFDLEdBQUcsS0FBSyxJQUFJO0FBQUEsRUFDckk7QUFDQSxRQUFNLENBQUMsSUFBSSxFQUFFLEVBQUUsSUFBSSxNQUFNLE9BQU8sSUFBSSxFQUFFLElBQUksRUFBRTtBQUFRLEVBQUFBLEdBQUUsSUFBSSxVQUFVLElBQUksSUFBSSxNQUFNLEtBQUssTUFBTSxHQUFHLEdBQUcsS0FBSyxJQUFJLEVBQUUsSUFBSSxDQUFDLElBQUksTUFBTSxLQUFLLENBQUMsQ0FBQztBQUFHLE1BQUksSUFBSSxLQUFLLElBQUksS0FBSztBQUFFLFVBQU0sSUFBSSxVQUFVLElBQUksR0FBRztBQUFHLElBQUFBLEdBQUUsSUFBSSxRQUFRLElBQUksSUFBSSxJQUFJLEtBQUssTUFBTSxDQUFDLEdBQUcsS0FBSyxNQUFNLEdBQUcsR0FBRyxHQUFHLElBQUksQ0FBQztBQUFHLFFBQUksSUFBSSxJQUFLLENBQUFBLEdBQUUsS0FBSyxJQUFJLElBQUksS0FBSyxLQUFLLEtBQUssR0FBRyxHQUFHLEdBQUcsR0FBRyxHQUFHLENBQUMsR0FBRyxNQUFNLElBQUksR0FBRyxHQUFHLEdBQUcsR0FBRyxHQUFHLE9BQU8sSUFBSSxJQUFJLElBQUk7QUFBQSxFQUFHO0FBRS9XLE1BQUksQ0FBQyxFQUFFLEtBQUssUUFBUTtBQUFFLFVBQU0sSUFBSyxFQUFFLElBQUksT0FBUTtBQUFLLFFBQUksSUFBSSxHQUFHO0FBQUUsWUFBTSxJQUFJLE1BQU0sTUFBTSxTQUFTLENBQUM7QUFBRyxNQUFBQSxHQUFFLElBQUksV0FBVyxJQUFJLEdBQUcsRUFBRSxJQUFJLEdBQUcsR0FBRyxFQUFFLE9BQU8sS0FBSyxLQUFLLElBQUksQ0FBQyxHQUFHLEVBQUUsSUFBSTtBQUFBLElBQUc7QUFBQSxFQUFFO0FBQzlLLE9BQUtBLElBQUcsR0FBRyxLQUFLLEtBQUssSUFBSTtBQUMzQjtBQUNBLElBQU0sUUFBUSxDQUFDLElBQUksSUFBSSxJQUFJLEdBQUcsRUFBRTtBQUNoQyxFQUFFLFdBQVcsQ0FBQ0EsSUFBRyxNQUFNO0FBQ3JCLFFBQU0sSUFBSSxFQUFFLE9BQU8sSUFBSSxFQUFFLElBQUksRUFBRSxJQUFJLFNBQVMsSUFBSSxLQUFLLElBQUksS0FBSyxPQUFPLEVBQUUsS0FBSyxPQUFPLEVBQUUsUUFBUTtBQUM3RixRQUFNLFFBQVEsUUFBUSxDQUFDLENBQUMsQ0FBQyxHQUFHLE1BQU07QUFBRSxVQUFNLElBQUksTUFBTSxDQUFDLEtBQUssVUFBVSxNQUFNLEVBQUUsTUFBTSxJQUFJO0FBQUksYUFBUyxJQUFJLEdBQUcsSUFBSSxHQUFHLElBQUssQ0FBQUEsR0FBRSxJQUFJLFFBQVEsSUFBSSxJQUFJLEtBQUssSUFBSSxJQUFJLE1BQU0sQ0FBQyxJQUFJLE1BQU0sT0FBTyxJQUFJLE9BQU8sTUFBTSxPQUFPLEtBQUssSUFBSSxJQUFJLE1BQU0sQ0FBQyxJQUFJLE1BQU0sR0FBRyxHQUFHLEdBQUcsTUFBTSxHQUFHLElBQUksQ0FBQztBQUFHLFVBQU0sS0FBSyxPQUFPLE1BQU0sSUFBSSxRQUFRLEdBQUcsTUFBTSxPQUFPLE1BQU0sQ0FBQyxJQUFJO0FBQU8sUUFBSSxJQUFJLEtBQU0sQ0FBQUEsR0FBRSxJQUFJLFFBQVEsSUFBSSxHQUFHLElBQUksS0FBSyxLQUFLLElBQUksSUFBSSxJQUFJLEdBQUcsTUFBTSxNQUFNLElBQUksS0FBSyxJQUFJLElBQUksR0FBRyxJQUFJLEtBQUssSUFBSSxJQUFJLEdBQUcsQ0FBQztBQUFBLEVBQUcsQ0FBQztBQUNoYyxXQUFTLElBQUksR0FBRyxJQUFJLElBQUksS0FBSztBQUFFLFVBQU0sSUFBSSxLQUFNLE9BQU8sTUFBTSxJQUFJLFFBQVE7QUFBTyxRQUFJLEtBQUssSUFBSSxDQUFDLElBQUksSUFBSyxDQUFBQSxHQUFFLElBQUksUUFBUSxJQUFJLEdBQUcsTUFBTSxNQUFNLE1BQU0sR0FBRyxHQUFHLEdBQUcsSUFBSSxDQUFDO0FBQUEsRUFBRztBQUM5SixNQUFJLFFBQVE7QUFBRSxVQUFNLElBQUksTUFBTSxRQUFRLEVBQUUsR0FBRyxFQUFFLENBQUMsR0FBRyxJQUFJLE1BQU0sSUFBSSxHQUFHLEdBQUcsSUFBSSxDQUFDLElBQUksR0FBRyxLQUFLLENBQUMsR0FBRyxJQUFJLEtBQUssS0FBSyxDQUFDLElBQUksS0FBSyxJQUFJLElBQUksS0FBSyxFQUFFLElBQUksS0FBSyxJQUFJLE1BQU0sTUFBTSxNQUFNLENBQUMsQ0FBQyxHQUFHLE9BQU8sT0FBTyxLQUFLLEtBQUssQ0FBQyxHQUFHLElBQUksQ0FBQyxJQUFJLEVBQUUsQ0FBQyxHQUFHLEdBQUcsSUFBSSxHQUFHLElBQUksRUFBRSxDQUFDLEdBQUcsT0FBTyxNQUFNLEVBQUUsR0FBRyxJQUFJLE9BQU8sSUFBSSxJQUFJLEtBQUssSUFBSSxPQUFPLEtBQUssRUFBRSxJQUFJLEtBQUssSUFBSSxFQUFFLENBQUMsR0FBRyxNQUFNLE1BQU0sSUFBSSxDQUFDO0FBQUcsSUFBQUEsR0FBRSxJQUFJLFFBQVEsSUFBSSxHQUFHLEdBQUcsT0FBTyxJQUFJLE9BQU8sRUFBRSxJQUFJLEdBQUcsR0FBRyxJQUFJLEdBQUcsRUFBRSxPQUFPLEdBQUc7QUFBRyxJQUFBQSxHQUFFLEtBQUssSUFBSSxHQUFHLEtBQUssTUFBTSxPQUFPLEtBQUssR0FBRyxHQUFHLEdBQUcsR0FBSyxLQUFLLENBQUMsR0FBRyxDQUFDLEdBQUcsTUFBTSxJQUFJLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxJQUFJLE9BQU8sT0FBTyxLQUFLLElBQUksRUFBRSxJQUFJLEVBQUUsSUFBSSxPQUFPLENBQUM7QUFBQSxFQUFHO0FBQzloQixPQUFLQSxJQUFHLEdBQUcsTUFBTSxLQUFLLElBQUk7QUFDNUI7QUFDQSxJQUFNLFdBQVcsTUFBTTtBQUFFLFFBQU0sSUFBSSxDQUFDO0FBQUcsYUFBVyxDQUFDLElBQUksSUFBSSxJQUFJLENBQUMsS0FBSyxNQUFNLFVBQVU7QUFBRSxVQUFNLElBQUksSUFBSSxJQUFJLEdBQUcsSUFBSSxHQUFHLEVBQUU7QUFBRyxhQUFTLElBQUksR0FBRyxJQUFJLElBQUksSUFBSyxVQUFTLElBQUksR0FBRyxJQUFJLEdBQUcsS0FBSztBQUFFLFlBQU0sSUFBSSxLQUFLLElBQUksRUFBRSxTQUFTLElBQUksSUFBSSxTQUFTLElBQUksSUFBSSxLQUFLLE1BQU0sQ0FBQztBQUFHLFFBQUUsS0FBSyxFQUFFLEdBQUcsSUFBSSxHQUFHLElBQUksQ0FBQyxJQUFJLElBQUssSUFBSSxLQUFNLElBQUksTUFBTSxPQUFPLElBQUksT0FBTyxPQUFPLE1BQU0sR0FBRyxHQUFHLEdBQUksSUFBSSxJQUFLLE1BQU0sT0FBTyxHQUFHLENBQUMsR0FBRyxHQUFHLE1BQU0sQ0FBQyxLQUFLLE1BQU0sSUFBSSxJQUFJLE9BQU8sSUFBSSxRQUFRLE9BQU8sT0FBTyxLQUFLLElBQUssSUFBSSxLQUFNLEtBQUssRUFBRSxLQUFLLElBQUksR0FBRyxHQUFHLEdBQUcsR0FBRyxLQUFLLENBQUMsS0FBSyxLQUFLLEVBQUUsR0FBRyxHQUFHLENBQUMsSUFBSSxDQUFDLEdBQUcsR0FBRyxDQUFDLEVBQUUsQ0FBQztBQUFBLElBQUc7QUFBQSxFQUFFO0FBQUUsU0FBTztBQUFHLEdBQUc7QUFDdmhCLElBQU0sY0FBYyxRQUFRO0FBQ25DLEVBQUUsVUFBVSxDQUFDQSxJQUFHLE1BQU07QUFDcEIsUUFBTSxJQUFJLEVBQUUsU0FBUyxJQUFJLEVBQUUsSUFBSSxFQUFFLElBQUlJLEtBQUksRUFBRSxPQUFPLE1BQU0sTUFBTSxLQUFLQSxHQUFFLFVBQVUsSUFBSTtBQUNuRixNQUFJLEVBQUUsSUFBSSxFQUFHLFVBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxJQUFLLFNBQVMsS0FBSyxPQUFPLElBQUksUUFBUSxTQUFVLENBQUMsRUFBRSxJQUFJLEtBQUssSUFBSSxRQUFTLEtBQUssT0FBTyxJQUFJLE9BQVEsQ0FBQyxFQUFFLEdBQUcsSUFBSTtBQUMvSSxVQUFRLFFBQVEsQ0FBQyxHQUFHLE1BQU07QUFBRSxNQUFFLEtBQUs7QUFBTSxRQUFJLElBQUksRUFBRTtBQUFHLFVBQU0sSUFBSSxLQUFLQSxHQUFFLFFBQVEsQ0FBQyxJQUFJO0FBQUksUUFBSSxLQUFLLEtBQUssSUFBSSxJQUFJLEtBQUs7QUFBRSxRQUFFLElBQUksS0FBSyxJQUFJLEVBQUUsR0FBRyxHQUFHO0FBQUcsWUFBTSxJQUFJLFNBQVMsSUFBSSxJQUFJLE9BQU8sQ0FBQyxLQUFLLE1BQU1BLEdBQUUsU0FBUyxJQUFJLE9BQU8sU0FBUyxJQUFJLE9BQU8sS0FBSyxHQUFHLENBQUM7QUFBSSxVQUFJLEVBQUUsTUFBTTtBQUFHLFFBQUUsQ0FBQyxLQUFLLEVBQUUsRUFBRSxDQUFDLElBQUk7QUFBRyxRQUFFLEVBQUUsS0FBSyxFQUFFLEVBQUUsQ0FBQyxJQUFJO0FBQUEsSUFBRztBQUFFLElBQUFKLEdBQUUsSUFBSSxVQUFVLEdBQUcsRUFBRSxJQUFJLE9BQU8sQ0FBQyxJQUFJLEVBQUUsRUFBRSxDQUFDLEdBQUcsR0FBRyxLQUFLLElBQUksRUFBRSxHQUFHLENBQUMsQ0FBQyxHQUFHLElBQUksRUFBRSxFQUFFLENBQUMsR0FBRyxNQUFNLEtBQUssSUFBSSxFQUFFLEdBQUcsQ0FBQyxDQUFDLEdBQUcsSUFBSSxFQUFFLEVBQUUsQ0FBQyxHQUFHLE1BQU0sS0FBSyxJQUFJLEVBQUUsR0FBRyxDQUFDLENBQUMsQ0FBQyxJQUFJLEVBQUUsR0FBRyxFQUFFLElBQUksR0FBRztBQUFBLEVBQUcsQ0FBQztBQUMvYyxNQUFJLEdBQUksVUFBUyxJQUFJLEdBQUcsSUFBSUksR0FBRSxRQUFRLEtBQUs7QUFBRSxVQUFNLElBQUksT0FBTyxLQUFLLElBQUksS0FBSyxPQUFPLEdBQUc7QUFBRyxRQUFJLEtBQUssRUFBRztBQUFPLFVBQU0sSUFBSSxDQUFDLE1BQU07QUFBRSxZQUFNLElBQUksUUFBUUEsR0FBRSxDQUFDLENBQUM7QUFBRyxhQUFPLENBQUMsRUFBRSxFQUFFLENBQUMsSUFBSSxFQUFFLEVBQUUsQ0FBQyxJQUFJLEtBQUssRUFBRSxFQUFFLENBQUMsR0FBRyxFQUFFLEVBQUUsRUFBRSxJQUFJLEVBQUUsRUFBRSxDQUFDLElBQUksR0FBRztBQUFBLElBQUcsR0FBRyxJQUFJLEVBQUUsSUFBSSxDQUFDLEdBQUcsSUFBSSxFQUFFLENBQUM7QUFBRyxJQUFBSixHQUFFLElBQUksT0FBTyxJQUFJLEdBQUcsRUFBRSxJQUFJLENBQUMsR0FBRyxNQUFNLElBQUksR0FBRyxFQUFFLENBQUMsR0FBRyxDQUFDLENBQUMsR0FBRyxJQUFJLEdBQUcsQ0FBQyxHQUFHLEtBQUssSUFBSSxHQUFHLE9BQU8sSUFBSSxPQUFPLEtBQUssR0FBRyxDQUFDLEVBQUU7QUFBQSxFQUFHO0FBQ2hXLE1BQUksTUFBTSxJQUFJSSxHQUFFLFNBQVMsS0FBSztBQUFFLFVBQU0sSUFBSSxRQUFRQSxHQUFFQSxHQUFFLFNBQVMsQ0FBQyxDQUFDLEdBQUcsSUFBSSxTQUFTLElBQUlBLEdBQUUsU0FBUyxPQUFPLEdBQUcsR0FBRyxJQUFJLElBQUksT0FBTyxLQUFLLEdBQUcsQ0FBQztBQUFHLElBQUFKLEdBQUUsSUFBSSxRQUFRLElBQUksSUFBSSxFQUFFLEVBQUUsQ0FBQyxHQUFHLE1BQU0sQ0FBQyxHQUFHLElBQUksRUFBRSxFQUFFLENBQUMsR0FBRyxLQUFLLENBQUMsR0FBRyxJQUFJLEVBQUUsRUFBRSxFQUFFLEdBQUcsSUFBTSxDQUFDLEdBQUcsR0FBRyxLQUFLLElBQUksRUFBRSxDQUFDLElBQUksT0FBTyxLQUFLLE1BQU0sTUFBTSxJQUFJLE1BQU0sQ0FBQyxDQUFDLEdBQUcsRUFBRSxPQUFPLEVBQUUsT0FBTyxFQUFFLE9BQU8sSUFBSTtBQUFBLEVBQUc7QUFDeFQsT0FBS0EsSUFBRyxHQUFHLE1BQU0sS0FBSyxFQUFJO0FBQzVCO0FBQ0EsU0FBUyxJQUFJQSxJQUFHLEdBQUcsR0FBRyxHQUFHLElBQUksTUFBTSxPQUFPLElBQUksQ0FBQyxHQUFHO0FBQ2hELFFBQU0sSUFBSSxFQUFFLElBQUksSUFBSSxHQUFHLElBQUksUUFBUSxFQUFFLEtBQUssS0FBSyxLQUFLLElBQUksSUFBSSxHQUFHLElBQUksTUFBTSxJQUFJLElBQUksR0FBRyxHQUFHLEdBQUcsR0FBRyxFQUFFO0FBQUcsRUFBQUEsR0FBRSxJQUFJLE9BQU8sR0FBRyxJQUFJO0FBQUcsUUFBTUssS0FBSSxJQUFJLEdBQUcsSUFBSSxHQUFHLE1BQU0sSUFBSSxFQUFFLE9BQU8sS0FBSyxLQUFLLElBQUksSUFBSSxHQUFHLElBQUksTUFBTSxLQUFLLElBQUksSUFBSSxHQUFHLElBQUksUUFBUSxFQUFFLFFBQVEsRUFBRSxDQUFDO0FBQUcsRUFBQUwsR0FBRSxJQUFJLFdBQVdLLElBQUcsSUFBSTtBQUFHLFFBQU0sSUFBSyxJQUFJLE9BQVEsSUFBSSxPQUFPLE1BQU07QUFBRyxhQUFXLEtBQUssQ0FBQyxJQUFJLENBQUMsRUFBRyxDQUFBTCxHQUFFLElBQUksVUFBVSxJQUFJSyxJQUFHLElBQUksSUFBSSxNQUFNLE1BQU0sTUFBTSxHQUFHLEdBQUcsR0FBRyxNQUFNLE9BQU8sR0FBRyxHQUFHLENBQUMsR0FBRyxFQUFFLE9BQU8sQ0FBQyxLQUFLLEdBQUcsR0FBRyxHQUFHLEdBQUc7QUFDMWIsUUFBTSxRQUFRLENBQUMsR0FBRyxNQUFNO0FBQUUsVUFBTSxJQUFJLElBQUksSUFBSSxJQUFJLElBQUksQ0FBQyxJQUFJLEtBQUssTUFBTSxHQUFHLEdBQUcsSUFBSSxFQUFFLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxLQUFLLElBQUksSUFBSSxPQUFPLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxLQUFLLElBQUksTUFBTSxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsS0FBSyxDQUFDO0FBQUcsSUFBQUwsR0FBRSxJQUFJLE9BQU8sSUFBSSxHQUFHLElBQUksR0FBRyxHQUFHLEtBQUssQ0FBQyxHQUFHLEVBQUUsR0FBRztBQUFHLElBQUFBLEdBQUUsSUFBSSxPQUFPLElBQUksR0FBRyxJQUFJLEdBQUcsR0FBRyxJQUFJLENBQUMsR0FBRyxFQUFFLEdBQUc7QUFBRyxJQUFBQSxHQUFFLElBQUksUUFBUSxJQUFJLEdBQUcsSUFBSSxHQUFHLENBQUMsQ0FBQyxHQUFHLEVBQUUsS0FBSztBQUFBLEVBQUcsQ0FBQztBQUFHLE9BQUtBLElBQUcsRUFBRSxHQUFHLEdBQUcsR0FBRyxLQUFLLElBQUk7QUFBRyxTQUFPO0FBQzlVO0FBQ0EsRUFBRSxRQUFRLENBQUNBLElBQUcsTUFBTTtBQUNsQixRQUFNLElBQUksRUFBRSxHQUFHLElBQUksRUFBRSxPQUFPLElBQUksSUFBSSxFQUFFLElBQUksQ0FBQyxJQUFJLEVBQUUsRUFBRSxJQUFJLE1BQU0sTUFBTSxNQUFNLENBQUMsTUFBTSxLQUFLLElBQUksR0FBRyxLQUFLLElBQUksSUFBSSxJQUFJLENBQUMsQ0FBQyxJQUFJO0FBQ25ILE1BQUlBLElBQUcsR0FBRyxPQUFPLE9BQU8sS0FBSyxLQUFLLEtBQUssRUFBRSxLQUFLLENBQUMsQ0FBQyxPQUFPLE9BQU8sSUFBSSxDQUFDLEdBQUcsSUFBSSxHQUFHLENBQUMsTUFBTSxPQUFPLElBQUksQ0FBQyxHQUFHLElBQUksQ0FBQyxHQUFHLEVBQUUsTUFBTSxJQUFJLENBQUM7QUFDeEgsUUFBTSxJQUFJLEtBQUssSUFBSSxJQUFJLEdBQUc7QUFBRyxNQUFJLElBQUksSUFBSUEsSUFBRyxHQUFHLE1BQU0sT0FBTyxNQUFNLEVBQUUsTUFBTSxDQUFDLENBQUMsTUFBTSxNQUFNLEdBQUcsR0FBRyxDQUFDLE1BQU0sSUFBSSxNQUFNLE1BQU0sSUFBSSxDQUFDLEdBQUcsRUFBRSxLQUFLLEtBQUssS0FBSyxFQUFFLEtBQUssQ0FBQztBQUFHLEVBQUFBLEdBQUUsSUFBSSxTQUFTLElBQUksR0FBRyxJQUFJLE1BQU0sSUFBSSxNQUFNLE1BQU0sTUFBTSxHQUFHLEdBQUcsR0FBRyxDQUFDLENBQUM7QUFDMU4sUUFBTSxJQUFJLEtBQUssTUFBTSxJQUFJLEdBQUcsSUFBSSxHQUFHLElBQUssSUFBSSxNQUFPO0FBQUcsTUFBSUEsSUFBRyxHQUFHLE1BQU0sT0FBTyxLQUFLLEtBQUssS0FBSyxFQUFFLE1BQU0sQ0FBQyxDQUFDLE1BQU0sTUFBTSxJQUFJLEtBQUssSUFBSSxHQUFHLENBQUMsTUFBTSxNQUFNLElBQUksS0FBSyxJQUFJLENBQUMsR0FBRyxFQUFFLE1BQU0sTUFBTSxLQUFLLENBQUMsR0FBRyxLQUFLLEdBQUcsRUFBRSxDQUFDO0FBRWxNLFFBQU0sTUFBTSxJQUFJLFFBQVEsSUFBSSxNQUFNLElBQUksS0FBSyxLQUFLLElBQUksT0FBTyxHQUFHLElBQUksR0FBRyxPQUFPLElBQUk7QUFBRyxNQUFJLElBQUlBLElBQUcsR0FBRyxLQUFLLE1BQU0sS0FBSyxNQUFNLEdBQUcsQ0FBQyxNQUFNLE1BQU0sSUFBSSxHQUFHLENBQUMsQ0FBQyxPQUFPLEtBQUssSUFBSSxHQUFHLENBQUMsTUFBTSxPQUFPLE1BQU0sR0FBRyxJQUFJLE1BQU0sSUFBSSxDQUFDLEdBQUcsRUFBRSxHQUFHLE1BQU0sS0FBSyxRQUFRLElBQUksUUFBUSxDQUFDLEVBQUUsS0FBSyxDQUFDLEdBQUcsS0FBSyxJQUFJLElBQUksQ0FBQyxHQUFHLE1BQU0sR0FBRyxFQUFFLENBQUM7QUFBRyxFQUFBQSxHQUFFLElBQUksU0FBUyxJQUFJLEdBQUcsSUFBSSxNQUFNLE1BQU0sTUFBTSxHQUFHLElBQUksTUFBTSxJQUFJLENBQUMsQ0FBQztBQUMzVixRQUFNLE9BQU8sQ0FBQyxHQUFHLEdBQUcsR0FBRyxJQUFJLEtBQUssS0FBSyxNQUFNQSxHQUFFLElBQUksUUFBUSxJQUFJLEdBQUcsR0FBRyxHQUFHLE9BQU8sR0FBRyxJQUFJLElBQUksR0FBRyxLQUFLLEVBQUU7QUFDbEcsTUFBSSxNQUFNO0FBQUUsVUFBTSxJQUFJLElBQUksSUFBSSxJQUFJLEtBQUssS0FBSyxLQUFLLE1BQU0sT0FBTyxHQUFHLEdBQUcsQ0FBQyxDQUFDLElBQUksS0FBSztBQUFNLFFBQUksSUFBSSxJQUFLLE1BQUssR0FBRyxNQUFNLEtBQUssTUFBTSxHQUFHLEVBQUUsS0FBSztBQUFBLGFBQVksRUFBRSxHQUFJLE1BQUssSUFBSSxLQUFLLE1BQU0sS0FBSyxLQUFLLE9BQU8sS0FBSyxLQUFLLENBQUMsQ0FBQyxHQUFHLE9BQU8sT0FBTyxLQUFLLEtBQUssQ0FBQyxJQUFJLEtBQUssS0FBSyxNQUFNLEdBQUcsRUFBRSxPQUFPLElBQUk7QUFBQSxTQUFRO0FBQUUsWUFBTSxJQUFJLElBQUk7QUFBSyxXQUFLLEtBQUssT0FBTyxJQUFJLEtBQUssS0FBSyxJQUFJLE1BQU0sT0FBTyxJQUFJLE1BQU0sSUFBSSxJQUFJLENBQUMsR0FBRyxLQUFLLE9BQU8sSUFBSSxLQUFLLElBQUksS0FBSyxJQUFJLE9BQU8sSUFBSSxPQUFPLElBQUksRUFBRSxLQUFLLEdBQUc7QUFBQSxJQUFHO0FBQUUsUUFBSSxJQUFJLE9BQU8sSUFBSSxJQUFLLENBQUFBLEdBQUUsS0FBSyxJQUFJLEtBQUssTUFBTSxLQUFLLEtBQUssS0FBSyxHQUFHLEdBQUcsR0FBRyxHQUFHLEdBQUcsRUFBRSxLQUFLLENBQUMsS0FBSyxHQUFHLEdBQUcsSUFBSSxDQUFDLEdBQUcsS0FBSyxJQUFJLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxPQUFPLEtBQUssSUFBSSxPQUFPLElBQUk7QUFBQSxFQUFHLE9BQzFrQjtBQUFFLFVBQU0sSUFBSyxJQUFJLE9BQVE7QUFBRyxTQUFLLElBQUksS0FBSyxLQUFLLEtBQUssS0FBSyxDQUFDLEdBQUcsTUFBTSxLQUFLLE1BQU0sR0FBRyxJQUFJLE9BQU8sTUFBTSxFQUFFLE9BQU8sR0FBRyxJQUFJLEVBQUUsS0FBSztBQUFBLEVBQUc7QUFDakksT0FBS0EsSUFBRyxHQUFHLEtBQUssS0FBSyxJQUFJO0FBQzNCO0FBQ0EsSUFBTSxPQUFPLENBQUMsRUFBRSxRQUFRLEVBQUUsTUFBTSxFQUFFLE9BQU8sQ0FBQyxNQUFNLE1BQU0sSUFBSSxHQUFHLENBQUMsTUFBTSxNQUFNLElBQUksQ0FBQztBQUMvRSxFQUFFLFNBQVMsQ0FBQ0EsSUFBRyxNQUFNO0FBQ25CLFFBQU0sSUFBSSxFQUFFLFFBQVEsSUFBSSxFQUFFLElBQUksRUFBRSxNQUFNLElBQUksRUFBRSxJQUFJLEVBQUUsTUFBTUksS0FBSSxNQUFNLFlBQVksSUFBSSxNQUFNLFFBQVEsQ0FBQ0UsS0FBSUMsS0FBSSxFQUFFLElBQUlILEdBQUUsRUFBRSxDQUFDO0FBQUcsTUFBSSxLQUFLLEtBQUssSUFBSSxFQUFFLElBQUksSUFBSSxJQUFJLEtBQUssT0FBTyxLQUFLLE9BQU87QUFDL0ssRUFBQUEsR0FBRSxRQUFRLENBQUMsQ0FBQyxHQUFHLEdBQUcsQ0FBQyxHQUFHLE1BQU07QUFBRSxVQUFNLE1BQU0sTUFBTSxJQUFJLEtBQU0sSUFBSSxJQUFLLE1BQU0sQ0FBQztBQUFHLFFBQUksTUFBTSxFQUFFLEtBQUssSUFBSSxNQUFNLElBQUksR0FBRztBQUFFLFVBQUksSUFBSSxJQUFLLENBQUFKLEdBQUUsSUFBSSxPQUFPLElBQUksSUFBSSxJQUFJLEtBQUssS0FBSyxJQUFJLE1BQU0sSUFBSSxJQUFJLElBQUksQ0FBQyxHQUFHLElBQUksSUFBSSxLQUFLLENBQUMsSUFBSSxLQUFLLElBQUksS0FBSyxJQUFJLEdBQUcsR0FBRyxNQUFNLEtBQUssSUFBSSxJQUFJLEdBQUcsQ0FBQztBQUFHO0FBQUEsSUFBUTtBQUFFLElBQUFBLEdBQUUsSUFBSSxPQUFPLElBQUksR0FBRyxHQUFHLEdBQUcsR0FBRyxHQUFHLE1BQU0sRUFBRSxLQUFLLElBQUksS0FBSyxJQUFJLE1BQU0sS0FBSyxJQUFJLElBQUksRUFBRSxJQUFJLFFBQVEsSUFBSSxJQUFJLE9BQU8sQ0FBQyxHQUFHLEtBQUssTUFBTSxFQUFFLEtBQUssSUFBSSxLQUFLLElBQUksTUFBTSxPQUFPLElBQUksSUFBSSxPQUFPLENBQUM7QUFBQSxFQUFHLENBQUM7QUFDdmIsTUFBSSxJQUFJLE1BQU0sSUFBSSxHQUFHO0FBQUUsVUFBTSxJQUFJLE9BQU8sTUFBTSxLQUFLLENBQUMsR0FBRyxJQUFJLE9BQU8sS0FBSyxLQUFLLENBQUM7QUFBRyxTQUFLLElBQUksSUFBSU0sS0FBSSxDQUFDO0FBQUcsV0FBTyxJQUFJLEtBQUssTUFBTUMsTUFBSyxNQUFNLENBQUM7QUFBRyxXQUFPLE1BQU0sRUFBRSxJQUFJLEtBQU0sRUFBRSxJQUFJLElBQUssTUFBTSxDQUFDO0FBQUcsUUFBSSxJQUFJLE1BQU07QUFBRSxRQUFFLE9BQU8sRUFBRTtBQUFHLFFBQUUsT0FBTztBQUFHLFFBQUUsT0FBTyxDQUFDO0FBQUEsSUFBRztBQUFBLEVBQUU7QUFDalAsUUFBTSxLQUFLLE9BQU8sSUFBSSxHQUFHLElBQUksT0FBTyxLQUFLLEtBQUssQ0FBQyxDQUFDLElBQUksR0FBRyxLQUFLLE9BQU87QUFBTSxFQUFBUCxHQUFFLElBQUksU0FBUyxJQUFJLElBQUksTUFBTSxDQUFDLENBQUM7QUFBRyxhQUFXLEtBQUssQ0FBQyxPQUFPLElBQUksRUFBRyxDQUFBQSxHQUFFLElBQUksT0FBTyxJQUFJLENBQUMsS0FBSyxHQUFHLEtBQUssQ0FBQyxHQUFHLENBQUMsS0FBSyxHQUFHLEtBQUssS0FBSyxFQUFFLEdBQUcsS0FBSyxHQUFHLEVBQUUsR0FBRztBQUFHLEVBQUFBLEdBQUUsSUFBSSxRQUFRLElBQUksSUFBSSxJQUFJLEVBQUUsQ0FBQztBQUFHLE1BQUksUUFBUSxJQUFJLElBQUssQ0FBQUEsR0FBRSxJQUFJLE9BQU8sSUFBSSxJQUFJLEtBQUssTUFBTSxFQUFFLEdBQUcsTUFBTSxJQUFJO0FBQ3pULFFBQU0sQ0FBQyxJQUFJLEVBQUUsRUFBRSxJQUFJLE1BQU07QUFBTSxFQUFBQSxHQUFFLElBQUksUUFBUSxJQUFJLElBQUksTUFBTSxLQUFLLE1BQU0sR0FBRyxPQUFPLEtBQUssSUFBSSxFQUFFLElBQUksR0FBRyxJQUFJLE9BQU8sSUFBSSxJQUFJLElBQUksSUFBSSxFQUFFLENBQUM7QUFDaEksUUFBTVEsS0FBSSxJQUFJLElBQU0sR0FBRyxNQUFNLEdBQUcsR0FBRztBQUFHLEdBQUMsS0FBSyxLQUFLLEdBQUcsRUFBRSxRQUFRLENBQUMsR0FBRyxNQUFNUixHQUFFLElBQUksVUFBVSxJQUFJUSxJQUFHLElBQUksUUFBUSxJQUFJLE1BQU0sT0FBTyxPQUFPLE9BQU8sR0FBRyxNQUFNLE1BQU0sSUFBSSxLQUFLLElBQUksRUFBRSxLQUFLLElBQUksRUFBRSxJQUFJLFFBQVEsSUFBSSxNQUFNLEtBQUssSUFBSSxJQUFJLEVBQUUsSUFBSSxNQUFNLEVBQUUsQ0FBQyxDQUFDLENBQUM7QUFDdk8sTUFBSSxJQUFJLE9BQU8sSUFBSSxFQUFHLENBQUFSLEdBQUUsS0FBSyxJQUFJTSxLQUFJQyxNQUFLLEtBQUssS0FBSyxLQUFLLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxDQUFDLEdBQUcsTUFBTSxJQUFJLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxNQUFNLEtBQUssSUFBSSxFQUFFLElBQUksRUFBRSxJQUFJLEdBQUc7QUFBRyxPQUFLUCxJQUFHLEdBQUcsTUFBTSxLQUFLLElBQUk7QUFDbEs7QUFDQSxFQUFFLFdBQVcsQ0FBQ0EsSUFBRyxNQUFNO0FBQ3JCLFFBQU0sSUFBSSxFQUFFO0FBQVUsUUFBTSxTQUFTLFFBQVEsQ0FBQyxDQUFDLE1BQU0sR0FBRyxDQUFDLEdBQUcsTUFBTTtBQUFFLFVBQU0sSUFBSyxFQUFFLEtBQUssQ0FBQyxJQUFJLElBQUksRUFBRSxLQUFLLENBQUMsR0FBRyxFQUFFLE9BQU8sSUFBSSxJQUFJLEdBQUcsSUFBSTtBQUFJLElBQUFBLEdBQUUsSUFBSSxNQUFNLElBQUksR0FBRyxJQUFJLElBQUksTUFBTSxRQUFRLElBQUksS0FBSyxHQUFHLEtBQUssSUFBSSxFQUFFLElBQUksR0FBRyxJQUFJLE1BQU0sSUFBSSxLQUFLLEdBQUcsT0FBTyxJQUFJLElBQUksR0FBRyxFQUFFLE9BQU8sSUFBSSxJQUFJO0FBQUcsUUFBSSxJQUFJLE1BQU07QUFBRSxNQUFBQSxHQUFFLEtBQUssSUFBSSxHQUFHLElBQUksTUFBTSxPQUFPLEdBQUcsR0FBRyxHQUFHLElBQUksR0FBRyxDQUFDLEdBQUcsTUFBTSxHQUFHLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxPQUFPLENBQUM7QUFBQSxJQUFHO0FBQUEsRUFBRSxDQUFDO0FBQ2xYLEVBQUFBLEdBQUUsS0FBSyxJQUFJLE1BQU0sS0FBSyxNQUFNLEdBQUcsR0FBRyxHQUFHLEtBQUssTUFBTSxDQUFDLEdBQUcsQ0FBQyxHQUFHLE1BQU0sSUFBSSxHQUFHLEdBQUcsR0FBRyxNQUFNLEtBQUssSUFBSTtBQUFHLE9BQUtBLElBQUcsR0FBRyxLQUFLLEtBQUssSUFBSTtBQUN4SDtBQUNBLEVBQUUsUUFBUSxDQUFDQSxJQUFHLE1BQU07QUFDbEIsUUFBTSxJQUFJLEVBQUUsT0FBTyxDQUFDLEdBQUcsR0FBRyxDQUFDLElBQUksTUFBTSxNQUFNLElBQUssRUFBRSxPQUFPLEVBQUUsUUFBUSxJQUFJLE9BQU8sTUFBTSxLQUFLLEVBQUUsQ0FBQyxHQUFJLE9BQU8sT0FBTyxHQUFHLE1BQU0sRUFBRSxDQUFDLElBQUksR0FBRyxJQUFJLElBQUksSUFBSSxLQUFLLEdBQUcsSUFBSSxNQUFNLEdBQUcsQ0FBQyxJQUFJLElBQUk7QUFBRyxNQUFJLElBQUksU0FBUyxNQUFNO0FBQUUsSUFBQUEsR0FBRSxJQUFJLFFBQVEsQ0FBQztBQUFHLElBQUFBLEdBQUUsSUFBSSxTQUFTLElBQUksR0FBRyxJQUFJLEtBQUssR0FBRyxNQUFNLEdBQUcsR0FBRyxJQUFJLENBQUMsQ0FBQztBQUFBLEVBQUc7QUFDaFIsUUFBTSxJQUFJLEVBQUUsUUFBUSxJQUFJLE9BQU8sS0FBSyxNQUFNLEVBQUUsQ0FBQyxHQUFHLEtBQUssS0FBSyxNQUFNLElBQUksS0FBSyxNQUFNUSxLQUFJLElBQUksR0FBRyxNQUFNLE1BQU0sR0FBRyxFQUFFO0FBQUcsRUFBQVIsR0FBRSxJQUFJLFNBQVNRLEVBQUM7QUFDOUgsUUFBTSxPQUFPLElBQUksT0FBTyxLQUFLLElBQUksRUFBRSxJQUFJLENBQUMsSUFBSSxPQUFPLEdBQUcsT0FBTyxFQUFFLEdBQUcsR0FBRyxHQUFHLENBQUMsQ0FBQyxPQUFPLE1BQU0sSUFBSSxHQUFHLElBQUksTUFBTSxDQUFDLE1BQU0sT0FBTyxPQUFPLEtBQUssSUFBSSxJQUFJLENBQUMsTUFBTSxNQUFNLElBQUksQ0FBQyxHQUFHLEdBQUcsQ0FBQyxDQUFDLE9BQU8sT0FBTyxJQUFJLEdBQUcsQ0FBQyxNQUFNLE9BQU8sSUFBSSxDQUFDLEVBQUU7QUFBRyxTQUFPUixJQUFHLEVBQUUsS0FBSyxRQUFRLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxHQUFHLEtBQUssR0FBRyxNQUFNLEdBQUcsRUFBRSxHQUFHLE1BQU0sRUFBRSxNQUFNLE1BQU0sUUFBUSxRQUFRLENBQUMsT0FBTyxNQUFNLElBQUksR0FBRyxNQUFNLENBQUMsTUFBTSxNQUFNLElBQUksR0FBRyxHQUFHLEdBQUcsT0FBTyxNQUFNLElBQUksSUFBSVEsSUFBRyxJQUFJLEdBQUcsTUFBTSxJQUFJLENBQUMsRUFBRSxDQUFDO0FBQ3haLEVBQUFSLEdBQUUsSUFBSSxVQUFVLElBQUlRLElBQUcsSUFBSSxNQUFNLE1BQU0sTUFBTSxHQUFHLEtBQUssSUFBSSxDQUFDLENBQUMsQ0FBQztBQUFHLEVBQUFSLEdBQUUsS0FBSyxJQUFJLEdBQUcsS0FBSyxJQUFNLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxDQUFDLEdBQUcsTUFBTSxJQUFJLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxNQUFNLENBQUM7QUFBRyxPQUFLQSxJQUFHLEdBQUcsTUFBTSxHQUFLLElBQUk7QUFDMUs7QUFDTyxJQUFNLFlBQVksQ0FBQ0EsSUFBRyxJQUFJLE1BQU0sRUFBRSxFQUFFLElBQUlBLElBQUcsQ0FBQzs7O0FDekg1QyxTQUFTLFFBQVE7QUFDdEIsUUFBTSxPQUFPLENBQUMsR0FBRyxNQUFNLEVBQUUsR0FBRyxNQUFNLEdBQUcsTUFBTSxNQUFNLEdBQUcsTUFBTSxHQUFHLFFBQVEsR0FBRyxPQUFPLEdBQUcsS0FBSyxNQUFNLEtBQUssR0FBRyxJQUFJLE9BQU8sUUFBUSxHQUFHLFNBQVMsQ0FBQztBQUNySSxtQkFBaUIsZUFBZSxDQUFDLE1BQU07QUFDckMsUUFBSSxJQUFJLE1BQU0sTUFBTTtBQUFFLFlBQU0sS0FBSyxFQUFFLFVBQVUsSUFBSSxHQUFHLEtBQUssRUFBRSxVQUFVLElBQUksR0FBRyxJQUFJLEtBQUssTUFBTSxJQUFJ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LE9BQU8sTUFBTSxJQUFJLENBQUMsQ0FBQyxHQUFHLENBQUMsTUFBTSxJQUFJLEdBQUcsQ0FBQyxDQUFDO0FBQTVDLElBQStDLEtBQUssb0JBQUksSUFBSTtBQUFHLFdBQVcsS0FBSyxLQUFNLFlBQVcsS0FBSyxFQUFFLEtBQUssRUFBRyxJQUFHLElBQUksSUFBSSxHQUFHLElBQUksQ0FBQyxLQUFLLEtBQUssQ0FBQztBQUM3SSxJQUFNLE1BQU0sQ0FBQyxNQUFNLEtBQUssSUFBSSxJQUFJLEtBQUssVUFBVSxHQUFHLElBQUksQ0FBQyxLQUFLLElBQUk7QUFBaEUsSUFBbUUsT0FBTyxDQUFDLE1BQU0sS0FBSyxLQUFLLENBQUMsR0FBRyxDQUFDLEVBQUUsT0FBTyxDQUFDLEdBQUcsQ0FBQyxHQUFHLENBQUMsTUFBTSxLQUFLLElBQUksSUFBSSxDQUFDLE1BQU0sR0FBRyxDQUFDLENBQUM7QUFBakosSUFBb0osTUFBTSxLQUFLLElBQUksSUFBSTtBQUN2SyxJQUFNLFFBQVEsQ0FBQyxHQUFHLElBQUksSUFBSSxNQUFNLFFBQVEsQ0FBQyxDQUFDLENBQUMsTUFBTSxNQUFNLENBQUMsQ0FBQyxDQUFDLENBQUMsRUFBRSxJQUFJLENBQUMsTUFBTSxDQUFDLEdBQUcsSUFBSSxJQUFJLE1BQU0sQ0FBQyxDQUFDLENBQUMsQ0FBQztBQUU5RixJQUFNLE1BQU0sQ0FBQyxNQUFNO0FBQUUsTUFBSSxHQUFHLElBQUksQ0FBQyxLQUFLLEVBQUUsU0FBUyxFQUFHLFFBQU87QUFBRyxRQUFNLElBQUksTUFBTSxDQUFDO0FBQUcsTUFBSSxJQUFJLE1BQU0sSUFBSTtBQUFHLGFBQVcsQ0FBQyxHQUFHLENBQUMsS0FBSyxPQUFPO0FBQUUsVUFBTSxJQUFJLEVBQUUsT0FBTyxDQUFDLE1BQU0sRUFBRSxJQUFJLENBQUMsQ0FBQyxFQUFFLFFBQVEsSUFBSSxLQUFLLEVBQUUsU0FBUyxFQUFFLE9BQU87QUFBSSxRQUFJLElBQUksR0FBRztBQUFFLFVBQUk7QUFBRyxVQUFJO0FBQUEsSUFBRztBQUFBLEVBQUU7QUFBRSxTQUFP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QUFTLE1BQU0sSUFBSSxDQUFDO0FBQUcsVUFBTSxRQUFRLFFBQVEsQ0FBQyxDQUFDLENBQUMsR0FBRyxNQUFNLEtBQUssRUFBRSxPQUFPLFlBQVksR0FBRyxDQUFDLEdBQUcsS0FBSyxNQUFNLElBQUksR0FBRyxHQUFHLE1BQU0sS0FBSyxpQkFBaUIsTUFBTSxDQUFDLENBQUMsSUFBSSxLQUFLLE1BQU0sSUFBSSxDQUFDLEVBQUUsQ0FBQyxDQUFDO0FBQUEsRUFBRztBQUdsTjtBQUFFLFVBQU0sTUFBTSxFQUFFLFFBQVEsR0FBRyxRQUFRLEVBQUUsTUFBTSxHQUFHLE1BQU0sRUFBRSxRQUFRLEdBQUcsR0FBRyxPQUFPLENBQUMsR0FBRyxNQUFNO0FBQUUsVUFBSSxJQUFJLGFBQWE7QUFBRyxpQkFBVyxLQUFLLEVBQUcsS0FBSSxLQUFLLEtBQUssSUFBSSxFQUFFLFdBQVcsQ0FBQyxHQUFHLFFBQVE7QUFBRyxjQUFRLE1BQU0sS0FBSztBQUFBLElBQWE7QUFDOU0sVUFBTSxNQUFNLENBQUMsTUFBTTtBQUFFLFlBQU0sSUFBSSxJQUFJLENBQUM7QUFBRyxVQUFJLENBQUMsR0FBRztBQUFFLFlBQUksS0FBSyx3REFBOEM7QUFBRztBQUFBLE1BQVE7QUFBRSxZQUFNLFFBQVEsRUFBRSxPQUFPLFVBQWEsRUFBRSxPQUFPLFFBQVEsRUFBRSxPQUFPLElBQUksT0FBTyxRQUFRLE9BQU8sRUFBRSxFQUFFLElBQUk7QUFBRyxNQUFBQSxHQUFFLFFBQVEsUUFBUSxDQUFDLEdBQUcsR0FBRyxHQUFHLEdBQUcsQ0FBQyxFQUFFLElBQUksQ0FBQyxNQUFPLElBQUksSUFBSSxLQUFLLEdBQUcsSUFBSSxDQUFDLElBQUksS0FBSyxNQUFNLEVBQUUsQ0FBRTtBQUFHLE1BQUFBLEdBQUUsUUFBUSxPQUFPLENBQUM7QUFBTyxNQUFBQSxHQUFFLFFBQVEsS0FBSyxFQUFFO0FBQUcsV0FBSyxFQUFFO0FBQUcsVUFBSSxTQUFTLEdBQUcsR0FBRztBQUFHLFVBQUksS0FBSyxFQUFFLE1BQU07QUFBRyxVQUFJLFNBQVMsQ0FBQyxFQUFFO0FBQUssVUFBSSxjQUFjLEVBQUUsT0FBTztBQUFBLElBQUk7QUFDdGMsUUFBSSxpQkFBaUIsVUFBVSxDQUFDLE1BQU07QUFBRSxRQUFFLGVBQWU7QUFBRyxVQUFJLE1BQU0sTUFBTSxLQUFLLEtBQUssTUFBTSxXQUFXO0FBQUEsSUFBRyxDQUFDO0FBQUcsT0FBRyxpQkFBaUIsR0FBRyxFQUFFLFFBQVEsQ0FBQyxNQUFNLEVBQUUsaUJBQWlCLFNBQVMsTUFBTTtBQUFFLFlBQU0sUUFBUSxFQUFFO0FBQWEsVUFBSSxFQUFFLFdBQVc7QUFBQSxJQUFHLENBQUMsQ0FBQztBQUFHLFVBQU0sS0FBSyxDQUFDLHdCQUF3QixnQ0FBZ0MsaUNBQWlDLDBCQUEwQjtBQUFHLFFBQUksSUFBSTtBQUFHLGVBQVcsQ0FBQyxHQUFHLENBQUMsS0FBSyxDQUFDLENBQUMsTUFBTSxHQUFHLEdBQUcsQ0FBQyxLQUFLLEdBQUcsR0FBRyxDQUFDLElBQUksQ0FBQyxHQUFHLENBQUMsS0FBSyxDQUFDLENBQUMsRUFBRyxNQUFLLEVBQUUsT0FBTyxXQUFXLEdBQUcsQ0FBQyxHQUFHLEdBQUcsRUFBRSxHQUFHLEdBQUcsS0FBSyxLQUFLLGlCQUFpQixLQUFLLE1BQU07QUFBRSxZQUFNLElBQUksR0FBRyxNQUFNLEdBQUcsTUFBTTtBQUFHLFlBQU0sUUFBUTtBQUFHLFVBQUksQ0FBQztBQUFBLElBQUcsRUFBRSxDQUFDO0FBQUEsRUFBRztBQUdubEI7QUFBRSxVQUFNLE1BQU0sRUFBRSxTQUFTLEdBQUcsUUFBUSxFQUFFLE9BQU8sR0FBRyxNQUFNLE1BQU07QUFBRSxZQUFNLElBQUksUUFBUSxNQUFNLEtBQUs7QUFBRyxNQUFBQSxHQUFFLE1BQU0sS0FBSyxFQUFFO0FBQUcsTUFBQUEsR0FBRSxNQUFNLEtBQUssRUFBRTtBQUFJLFFBQUUsS0FBSyxJQUFJLFdBQVcsSUFBSTtBQUFVLFdBQUssQ0FBQztBQUFHLFVBQUksS0FBSyw0QkFBdUI7QUFBRyxtQkFBYSxJQUFJLENBQUM7QUFBRyxVQUFJLElBQUksV0FBVyxNQUFNO0FBQUUsWUFBSSxLQUFLLEVBQUUsS0FBTSxNQUFNLE1BQU0sS0FBSyxJQUFJLHdCQUF3Qiw4Q0FBK0Msd0JBQXdCLEVBQUUsR0FBRyxHQUFHO0FBQUcsWUFBSSxDQUFDLEVBQUUsR0FBSSxLQUFJLFNBQVMsR0FBRyxHQUFHO0FBQUEsTUFBRyxHQUFHLElBQUk7QUFBQSxJQUFHO0FBQzViLFFBQUksaUJBQWlCLFVBQVUsQ0FBQyxNQUFNO0FBQUUsUUFBRSxlQUFlO0FBQUcsVUFBSTtBQUFBLElBQUcsQ0FBQztBQUFHLE9BQUcsaUJBQWlCLEdBQUcsRUFBRSxRQUFRLENBQUMsTUFBTSxFQUFFLGlCQUFpQixTQUFTLE1BQU07QUFBRSxZQUFNLFFBQVEsRUFBRSxRQUFRO0FBQUcsVUFBSTtBQUFBLElBQUcsQ0FBQyxDQUFDO0FBQUcsU0FBSyxFQUFFLE9BQU8sU0FBUyxHQUFHLENBQUMsR0FBSyxLQUFLLElBQUksR0FBRyxHQUFHLEtBQUssS0FBSyxXQUFXLElBQUksQ0FBQztBQUFBLEVBQUc7QUFHeFE7QUFBRSxVQUFNLE1BQU0sRUFBRSxXQUFXLEdBQUdLLEtBQUlMLEdBQUUsUUFBUSxNQUFNLENBQUMsTUFBTTtBQUFFLFVBQUksRUFBRSxJQUFJSyxHQUFFLE9BQU8sT0FBTyxFQUFFLElBQUlBLEdBQUUsT0FBTyxFQUFHO0FBQVEsTUFBQUEsR0FBRSxJQUFJLEtBQUssS0FBSyxNQUFNLEtBQUssT0FBTyxJQUFJLEVBQUU7QUFBRyxNQUFBQSxHQUFFLE9BQU8sRUFBRTtBQUFHLE1BQUFBLEdBQUUsT0FBTztBQUFLLFVBQUk7QUFBUyxZQUFNLEtBQUssWUFBWSxJQUFJO0FBQUcsVUFBSSxLQUFLLHFDQUFxQztBQUFHLFdBQUssQ0FBQztBQUFHLFVBQUksU0FBUyxLQUFLLEdBQUc7QUFBRyxNQUFBQSxHQUFFLE9BQU8sTUFBTSxJQUFJLEtBQUssbUNBQW1DLFlBQVksSUFBSSxJQUFJLE1BQU0sS0FBTSxRQUFRLENBQUMsQ0FBQyxXQUFXO0FBQUEsSUFBRztBQUNwYSxJQUFBQSxHQUFFLE9BQU8sTUFBTSxJQUFJO0FBQUcsTUFBRSxVQUFVLEdBQUcsRUFBRSxpQkFBaUIsU0FBUyxNQUFNLElBQUksQ0FBQztBQUFHLFVBQU0sV0FBVyxRQUFRLENBQUMsQ0FBQyxHQUFHLEdBQUcsQ0FBQyxHQUFHLE1BQU0sS0FBSyxFQUFFLE9BQU8sVUFBVSxHQUFHLENBQUMsR0FBRyxJQUFJLEtBQUssSUFBSSxHQUFHLEdBQUcsR0FBRyxNQUFNLEtBQUssc0JBQXNCLEtBQUssTUFBTSxJQUFJLENBQUMsRUFBRSxDQUFDLENBQUM7QUFBQSxFQUFHO0FBR3pPLFFBQU0sT0FBTyxHQUFHLGFBQWE7QUFBRyxNQUFJLE9BQU8sSUFBSSxNQUFNO0FBQUksUUFBTSxRQUFRLENBQUMsTUFBTTtBQUFFLFFBQUksTUFBTSxJQUFLO0FBQVEsVUFBTTtBQUFHLElBQUFMLEdBQUUsU0FBUyxLQUFLO0FBQUcsU0FBSyxRQUFRLENBQUMsR0FBRyxNQUFNLEVBQUUsVUFBVSxPQUFPLE1BQU0sTUFBTSxDQUFDLENBQUM7QUFBQSxFQUFHO0FBQzlMLE9BQUssUUFBUSxDQUFDLEdBQUcsTUFBTTtBQUFFLE1BQUUsaUJBQWlCLGdCQUFnQixNQUFNO0FBQUUsYUFBTztBQUFHLFlBQU0sQ0FBQztBQUFHLFdBQUssR0FBRztBQUFBLElBQUcsQ0FBQztBQUFHLE1BQUUsaUJBQWlCLGdCQUFnQixNQUFNO0FBQUUsYUFBTztBQUFBLElBQUksQ0FBQztBQUFBLEVBQUcsQ0FBQztBQUFHLFFBQU0sU0FBUyxRQUFRLENBQUMsQ0FBQyxFQUFFLEdBQUcsQ0FBQyxHQUFHLE1BQU0sS0FBSyxFQUFFLE9BQU8sWUFBWSxHQUFHLENBQUMsR0FBRyxJQUFJLEtBQUssSUFBSSxHQUFHLEdBQUcsS0FBSyxLQUFLLE1BQU0sTUFBTSxDQUFDLE9BQU87QUFBRSxXQUFPLEtBQUssSUFBSTtBQUFJLFFBQUksR0FBSSxPQUFNLENBQUM7QUFBRyxTQUFLLEdBQUc7QUFBQSxFQUFHLEVBQUUsQ0FBQyxDQUFDO0FBQ3RWLGNBQVksTUFBTTtBQUFFLFFBQUksS0FBSyxNQUFNRCxJQUFHLENBQUMsTUFBTSxLQUFLLE9BQU8sRUFBRyxPQUFNQSxJQUFHLElBQUksT0FBTyxLQUFLLElBQUksR0FBRyxLQUFLLE1BQU1BLElBQUcsSUFBSSxJQUFJLENBQUMsSUFBSSxFQUFFO0FBQUcsUUFBSSxLQUFLLE1BQU1BLElBQUcsQ0FBQyxNQUFNLEVBQUcsUUFBTztBQUFBLEVBQUcsR0FBRyxHQUFHO0FBR3hLLFFBQU0sTUFBTSxFQUFFLFdBQVcsR0FBRyxLQUFLLEVBQUUsTUFBTSxHQUFHLEdBQUcsUUFBUSxNQUFNO0FBQUUsVUFBTSxNQUFNLEtBQUssT0FBTyxZQUFZLElBQUksSUFBSSxJQUFJLE1BQU0sR0FBSSxHQUFHLE1BQU0sQ0FBQyxDQUFDLGVBQWUsR0FBRyxLQUFLLE1BQU0sTUFBTSxFQUFFLENBQUMsUUFBUSxNQUFNLEVBQUUsSUFBSSxDQUFDO0FBQUcsUUFBSSxJQUFJLEtBQUssSUFBSSxJQUFLLEtBQUksS0FBSyxDQUFDLHNCQUFzQixHQUFHLElBQUksRUFBRSxPQUFPLElBQUksS0FBSyxJQUFJLEdBQUcsRUFBRSxDQUFDO0FBQUcsUUFBSSxJQUFJLEtBQU0sS0FBSSxLQUFLLENBQUMseUJBQXlCLElBQUksS0FBSyxRQUFRLENBQUMsQ0FBQyxDQUFDO0FBQUcsUUFBSSxJQUFJLEtBQU0sS0FBSSxLQUFLLENBQUMsZUFBZSxHQUFHLElBQUksSUFBSSxVQUFVLElBQUksSUFBSSxPQUFPLENBQUM7QUFBRyxRQUFJLElBQUksTUFBTyxLQUFJLEtBQUssQ0FBQyxrQkFBa0IsSUFBSSxLQUFLLENBQUM7QUFBRyxRQUFJLElBQUksU0FBUyxJQUFJLE9BQVEsS0FBSSxLQUFLLENBQUMsa0JBQWtCLEdBQUcsSUFBSSxNQUFNLE9BQU8sSUFBSSxTQUFTLElBQUksTUFBTSxFQUFFLENBQUM7QUFBRyxRQUFJLElBQUksTUFBTyxLQUFJLEtBQUssQ0FBQyx1QkFBdUIsSUFBSSxLQUFLLENBQUM7QUFBRyxRQUFJLEtBQUssQ0FBQywwQkFBMEIsU0FBSSxDQUFDO0FBQUcsV0FBTztBQUFBLEVBQUs7QUFDNXNCLE1BQUksTUFBTTtBQUFJLFFBQU0sU0FBUyxNQUFNO0FBQUUsVUFBTSxJQUFJLE1BQU0sR0FBRyxJQUFJLEtBQUssVUFBVSxFQUFFLE1BQU0sQ0FBQyxDQUFDO0FBQUcsUUFBSSxNQUFNLEtBQUs7QUFBRSxTQUFHLFNBQVMsQ0FBQyxFQUFFLGNBQWMsRUFBRSxDQUFDLEVBQUUsQ0FBQztBQUFHO0FBQUEsSUFBUTtBQUFFLFVBQU07QUFBRyxRQUFJLFNBQVM7QUFBTyxPQUFHLGdCQUFnQixHQUFHLEVBQUUsUUFBUSxDQUFDLENBQUMsR0FBRyxDQUFDLE1BQU07QUFBRSxZQUFNLElBQUksU0FBUyxjQUFjLElBQUksR0FBRyxJQUFJLFNBQVMsY0FBYyxJQUFJO0FBQUcsUUFBRSxjQUFjO0FBQUcsUUFBRSxjQUFjO0FBQUcsYUFBTyxDQUFDLEdBQUcsQ0FBQztBQUFBLElBQUcsQ0FBQyxDQUFDO0FBQUEsRUFBRztBQUN4VyxJQUFFLFVBQVUsR0FBRyxFQUFFLGlCQUFpQixTQUFTLE9BQU8sTUFBTTtBQUFFLFVBQU0sT0FBTyxtREFBOEMsTUFBTSxFQUFFLElBQUksQ0FBQyxDQUFDLEdBQUcsQ0FBQyxNQUFNLEdBQUcsQ0FBQyxLQUFLLENBQUMsRUFBRSxFQUFFLEtBQUssSUFBSSxJQUFJO0FBQWlDLFFBQUk7QUFBRSxZQUFNLFVBQVUsVUFBVSxVQUFVLElBQUk7QUFBRyxRQUFFLE9BQU8sY0FBYztBQUFBLElBQVUsUUFBUTtBQUFFLFFBQUUsT0FBTyxjQUFjO0FBQUEsSUFBa0I7QUFBRSxlQUFXLE1BQU07QUFBRSxRQUFFLE9BQU8sY0FBYztBQUFBLElBQWtCLEdBQUcsSUFBSTtBQUFBLEVBQUcsQ0FBQztBQUN2WixTQUFPLEVBQUUsT0FBQUcsUUFBTyxLQUFLLE1BQU0sSUFBSTtBQUFFLFFBQUksT0FBTyxTQUFVLENBQUFBLE9BQU0sTUFBTTtBQUFHLFFBQUksT0FBTyxRQUFTLFFBQU87QUFBQSxFQUFHLEVBQUU7QUFDdkc7OztBQy9DQSxJQUFNLE9BQU8sU0FBUztBQUF0QixJQUF1Q0ksS0FBSSxDQUFDLEdBQUcsSUFBSSxhQUFhLEVBQUUsY0FBYyxDQUFDO0FBQWpGLElBQW9GQyxNQUFLLENBQUMsR0FBRyxJQUFJLGFBQWEsQ0FBQyxHQUFHLEVBQUUsaUJBQWlCLENBQUMsQ0FBQztBQUN2SSxJQUFNLFFBQVEsSUFBSSxnQkFBZ0IsU0FBUyxNQUFNO0FBQWpELElBQW9ELEtBQUtELEdBQUUsUUFBUTtBQUFuRSxJQUFzRSxPQUFPQyxJQUFHLFFBQVE7QUFBeEYsSUFBMkYsU0FBUyxLQUFLLElBQUksQ0FBQyxNQUFNRCxHQUFFLFVBQVUsQ0FBQyxDQUFDO0FBQWxJLElBQXFJLFFBQVFDLElBQUcsU0FBUztBQUN6SixJQUFNLE9BQU8sV0FBVyxvQkFBb0I7QUFBNUMsSUFBK0MsT0FBTyxXQUFXLGtDQUFrQztBQUNuRyxJQUFNLE1BQU0sT0FBTyxJQUFJLENBQUMsT0FBTyxFQUFFLElBQUksT0FBTyxFQUFFLEVBQUUsR0FBRyxLQUFLLE9BQU8sRUFBRSxHQUFHLEVBQUUsRUFBRTtBQUN4RSxJQUFNLE9BQU8sQ0FBQyxLQUFLLEtBQUssS0FBSyxLQUFLLEtBQUssTUFBTSxNQUFNLEtBQUssS0FBSyxDQUFHO0FBRWhFLElBQU0sS0FBSyxFQUFFLFFBQVEsS0FBSyxTQUFTLE9BQU8sR0FBRyxNQUFNLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxHQUFHLEdBQUcsT0FBTyxHQUFHLE9BQU8sTUFBTSxLQUFLLEtBQUs7QUFBekcsSUFBNEcsTUFBTSxFQUFFLEdBQUcsR0FBRyxHQUFHLEdBQUcsSUFBSSxPQUFPLE1BQU0sR0FBRztBQUNwSixJQUFNLE9BQU8sRUFBRSxNQUFNLEtBQUssSUFBSSxLQUFLLE1BQU0sS0FBSyxLQUFLLE1BQU0sTUFBTSxFQUFFO0FBQ2pFLElBQUksSUFBSTtBQUFSLElBQWMsS0FBSztBQUFuQixJQUFzQixLQUFLO0FBQTNCLElBQThCLEtBQUs7QUFBbkMsSUFBc0MsTUFBTTtBQUE1QyxJQUErQyxVQUFVO0FBQXpELElBQTRELFFBQVEsQ0FBQztBQUdyRSxJQUFNLE9BQU8sQ0FBQyxzQkFBc0IsV0FBVyxFQUFFLEtBQUssR0FBRztBQUN6RCxXQUFXLEtBQUtBLElBQUcsYUFBYSxFQUFHLEdBQUUsT0FBTyxZQUFZLE9BQU8sY0FBYyxtQkFBbUIseUJBQXlCO0FBR3pILFNBQVMsS0FBSyxHQUFHLEdBQUc7QUFBRSxJQUFFLElBQUksRUFBRSxHQUFHLE9BQU8sR0FBRyxFQUFFLEdBQUcsTUFBTSxNQUFNLEVBQUUsR0FBRyxDQUFDLEdBQUcsQ0FBQyxDQUFDLEdBQUcsT0FBTyxDQUFDLEdBQUcsR0FBRyxHQUFHLENBQUMsRUFBRSxDQUFDO0FBQUcsU0FBTyxRQUFRLEVBQUUsSUFBSSxDQUFDLElBQUksSUFBSSxLQUFLLE1BQU0sQ0FBQyxHQUFHLEdBQUcsSUFBSSxFQUFFLEVBQUUsQ0FBQztBQUFHO0FBQzlKLFNBQVMsVUFBVTtBQUNqQixPQUFLLEtBQUs7QUFBYSxPQUFLO0FBQWEsT0FBSyxHQUFHLGdCQUFnQjtBQUFJLFFBQU0sT0FBTyxLQUFLO0FBQ3ZGLFFBQU0sS0FBSyxJQUFJLG9CQUFvQixHQUFHLE9BQU8sSUFBSSxDQUFDLElBQUk7QUFBUyxJQUFFLEtBQUssS0FBSyxNQUFNLEtBQUssR0FBRyxHQUFHLEtBQUssTUFBTSxLQUFLLEdBQUcsQ0FBQztBQUNoSCxNQUFJLE1BQU07QUFDUixVQUFNLE9BQU8sT0FBTyxDQUFDLEVBQUUsc0JBQXNCLEVBQUUsUUFBUSxJQUFJLE9BQU8sS0FBSyxPQUFPO0FBQUksU0FBSyxPQUFPLEtBQUssSUFBSSxLQUFNLE9BQU8sS0FBTSxJQUFJO0FBQUcsU0FBSyxLQUFLLE9BQU8sT0FBTyxLQUFLLElBQUksTUFBTyxPQUFPLEtBQU0sS0FBSyxJQUFJLElBQUksS0FBSyxLQUFLLElBQUksR0FBRyxHQUFHLEdBQUc7QUFBRyxTQUFLLE1BQU07QUFBTSxTQUFLLE9BQU87QUFBQSxFQUM1UCxPQUFPO0FBQUUsU0FBSyxPQUFPLEtBQUssSUFBSSxHQUFJLE9BQU8sS0FBTSxFQUFFO0FBQUcsU0FBSyxLQUFLO0FBQUcsU0FBSyxNQUFNLEtBQUssT0FBTyxLQUFLLE9BQU8sSUFBSTtBQUFLLGFBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLO0FBQUUsV0FBSyxRQUFTLEtBQUssR0FBRyxDQUFDLElBQUksTUFBTSxLQUFNLENBQUMsS0FBSztBQUFBLElBQU07QUFBRSxTQUFLLE9BQU8sS0FBSyxNQUFNO0FBQUEsRUFBSztBQUM1TixRQUFNLElBQUk7QUFDVixNQUFJLE1BQU07QUFDUixVQUFNLFFBQVEsS0FBSyxHQUFHLENBQUMsSUFBSSxLQUFLLEdBQUcsQ0FBQyxHQUFHLE9BQU8sS0FBSyxHQUFHLENBQUMsSUFBSSxLQUFLLEdBQUcsQ0FBQyxLQUFLO0FBQUcsVUFBTSxNQUFNLE9BQU8sSUFBSSxDQUFDLEdBQUcsTUFBTTtBQUFFLFlBQU0sSUFBSSxFQUFFLGNBQWMsT0FBTyxJQUFJLEtBQUssSUFBSSxJQUFJLElBQUksTUFBTSxLQUFLLE1BQU0sSUFBSSxPQUFPLEtBQUssSUFBSSxJQUFJLElBQUksSUFBSSxDQUFDLElBQUksS0FBSyxJQUFJO0FBQUksYUFBTyxFQUFFLEdBQUcsR0FBRyxJQUFJLEtBQUssSUFBSSxJQUFJLFFBQVEsS0FBSyxJQUFJLEVBQUUsR0FBRyxNQUFNLEtBQUssSUFBSSxJQUFJLFFBQVEsS0FBSyxJQUFJLEtBQUssQ0FBQyxFQUFFO0FBQUEsSUFBRyxDQUFDO0FBQzlVLFFBQUksUUFBUSxDQUFDLEdBQUcsTUFBTTtBQUFFLFlBQU0sT0FBTyxJQUFJLElBQUssS0FBSyxHQUFHLENBQUMsSUFBSSxLQUFLLEdBQUcsSUFBSSxDQUFDLElBQUssUUFBUSxHQUFHLE9BQU8sTUFBTSxJQUFJLEtBQUssRUFBRSxJQUFJLEVBQUUsSUFBSSxFQUFFLE9BQU8sS0FBSyxJQUFJLEdBQUcsSUFBSTtBQUFHLFFBQUUsSUFBSTtBQUFNLFdBQUssQ0FBQyxFQUFFLE1BQU0sU0FBUyxHQUFHLEtBQUssTUFBTSxFQUFFLEtBQUssRUFBRSxJQUFJLE9BQU8sS0FBSyxDQUFDLElBQUksRUFBRSxDQUFDO0FBQU0sYUFBTyxDQUFDLEVBQUUsTUFBTSxZQUFZLEdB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TztBQUFBLEVBQU07QUFDbk8sVUFBUSxLQUFLLE9BQU8sSUFBSSxNQUFNLE9BQU8sSUFBSSxJQUFJLEdBQUcsR0FBRyxFQUFFO0FBQUcsT0FBSyxLQUFLLElBQUksSUFBSSxHQUFHLElBQUksRUFBRTtBQUFHLE9BQUssS0FBSyxJQUFJLElBQUksR0FBRyxJQUFJLEVBQUU7QUFDakgsUUFBTSxNQUFNLE9BQU8sR0FBRyxNQUFNLElBQUk7QUFBRyxNQUFJLFFBQVEsQ0FBQyxLQUFLLE1BQU0sS0FBSyxNQUFNLEtBQUssS0FBSyxPQUFPLEtBQUssS0FBSztBQUFHLElBQUUsSUFBSSxHQUFHO0FBRTdHLFFBQU0sS0FBSyxLQUFLLElBQUksR0FBRyxLQUFLLE1BQU0sSUFBSSxHQUFHLElBQUksQ0FBQyxHQUFHLEtBQUssS0FBSyxJQUFJLEdBQUcsS0FBSyxLQUFLLElBQUksR0FBRyxJQUFJLENBQUMsR0FBRyxRQUFRLENBQUM7QUFBRyxXQUFTLElBQUksSUFBSSxLQUFLLElBQUksSUFBSyxPQUFNLEtBQUssRUFBRSxHQUFHLElBQUksQ0FBQyxHQUFHLE1BQU0sS0FBSyxRQUFRLEVBQUUsSUFBSSxDQUFDLElBQUksSUFBSSxLQUFLLE1BQU0sQ0FBQyxHQUFHLEdBQUcsSUFBSSxFQUFFLEVBQUUsQ0FBQyxLQUFLLElBQUksQ0FBQztBQUNyTyxJQUFFLE1BQU0sS0FBSztBQUFHLFVBQVEsR0FBRyxJQUFJLEdBQUcsQ0FBQyxHQUFHLEtBQUssT0FBTyxHQUFHLElBQUksR0FBRztBQUc1RCxRQUFNLFFBQVEsRUFBRSxLQUFLLEtBQUssSUFBSSxJQUFJLElBQUksSUFBSSxPQUFPLE9BQU8sR0FBRyxNQUFNLElBQUksS0FBSyxNQUFNLENBQUMsQ0FBQyxLQUFLLElBQUksT0FBTyxNQUFNLEdBQUcsSUFBSSxLQUFLLE1BQU0sQ0FBQyxDQUFDLEtBQUssR0FBRyxJQUFJLEtBQUssSUFBSSxHQUFHLEtBQUssTUFBTSxJQUFJLElBQUksQ0FBQyxHQUFHLElBQUksSUFBSSxHQUFHLE1BQU0sQ0FBQyxNQUFNLE1BQU0sQ0FBQyxLQUFLLElBQUksT0FBTyxPQUFPLE1BQU0sQ0FBQyxNQUFNLE1BQU0sQ0FBQyxLQUFLLE1BQU0sSUFBSSxPQUFPLElBQUksT0FBTyxPQUFPLElBQUksTUFBTSxFQUFFLEtBQUssTUFBTSxPQUFRLE9BQU8sRUFBRSxJQUFJLElBQUksT0FBTyxFQUFFLElBQUksSUFBSSxHQUFHLElBQUs7QUFDdFcsUUFBTSxPQUFPLFNBQVMsSUFBSSxPQUFPLEdBQUcsTUFBTSxHQUFHLENBQUMsSUFBSSxHQUFHLEtBQUssSUFBSSxPQUFRLElBQUksSUFBSSxDQUFDLEdBQUcsSUFBSSxLQUFLLElBQUksR0FBRyxJQUFJLENBQUMsQ0FBQyxHQUFHLENBQUMsSUFBSSxJQUFJLElBQUksQ0FBQyxHQUFHLElBQUksQ0FBQyxHQUFHLE1BQU0sSUFBSSxPQUFPLENBQUM7QUFBRyxRQUFNLE1BQU0sQ0FBQyxNQUFNLElBQUksS0FBSyxNQUFNLElBQUksT0FBTyxHQUFHLFNBQVMsSUFBSSxJQUFJLE9BQU8sS0FBSyxJQUFJLElBQUksR0FBRyxJQUFJLFNBQVM7QUFBSSxRQUFNLElBQUksTUFBTSxNQUFNLElBQUksTUFBTSxJQUFJLElBQUksT0FBTyxJQUFJO0FBQ3JULFFBQU1HLEtBQUksR0FBRyxTQUFTLElBQUksR0FBRyxNQUFNLFFBQVEsR0FBRyxRQUFRLE1BQU0sS0FBS0EsS0FBSSxPQUFPLEdBQUcsTUFBTSxJQUFJQSxHQUFFLEVBQUUsS0FBSyxJQUFJLE9BQU8sT0FBTyxHQUFHLElBQUlBLEdBQUUsS0FBSyxLQUFLO0FBQUcsTUFBSSxPQUFPLE1BQU0sU0FBUyxLQUFLLElBQUksTUFBTSxVQUFVLFFBQVEsTUFBTSxTQUFTLEtBQUssSUFBSSxNQUFNLE9BQU8sTUFBTSxLQUFLLENBQUMsSUFBSSxLQUFLO0FBQUcsTUFBSSxLQUFNLFFBQU8sTUFBTSxNQUFNLFNBQVMsS0FBSyxHQUFHLElBQUksT0FBTyxVQUFVLFNBQVMsT0FBTyxNQUFNLEdBQUcsSUFBSSxDQUFDO0FBQUcsTUFBSSxHQUFJLFFBQU8sTUFBTSxNQUFNQSxHQUFFLE1BQU0sTUFBTSxJQUFJLE1BQU07QUFDelosUUFBTSxLQUFLLFFBQVEsRUFBRSxJQUFJLEdBQUcsSUFBSSxRQUFRLElBQUksRUFBRSxHQUFHLE1BQU0sSUFBSSxLQUFLLENBQUMsT0FBTyxLQUFLLEdBQUcsQ0FBQyxNQUFNLEtBQUssT0FBTyxJQUFJLENBQUMsR0FBRyxPQUFPLEdBQUcsQ0FBQyxJQUFJLE9BQU8sS0FBSyxNQUFNLElBQUksQ0FBQyxDQUFDLElBQUksU0FBUyxJQUFJLENBQUMsS0FBSyxHQUFHLElBQUksQ0FBQyxNQUFNLEdBQUc7QUFBRyxTQUFPLENBQUMsS0FBSyxLQUFLLENBQUMsR0FBRyxJQUFJLENBQUMsR0FBRyxHQUFHLEVBQUUsR0FBRyxLQUFLLEtBQUssQ0FBQyxHQUFHLElBQUksQ0FBQyxHQUFHLEdBQUcsRUFBRSxDQUFDO0FBQy9QLFFBQU0sSUFBSSxRQUFRLEdBQUcsRUFBRSxHQUFHLEtBQUssSUFBSSxNQUFNLENBQUMsSUFBSSxLQUFLLEdBQUcsSUFBSSxHQUFHLFFBQVEsS0FBSyxTQUFTLElBQUksT0FBTyxPQUFPLE9BQU8sS0FBSyxDQUFDLElBQUksTUFBTSxPQUFPLE1BQU0sSUFBSSxLQUFLLE1BQU0sR0FBRyxHQUFHLFVBQVUsQ0FBQyxRQUFRLElBQUksR0FBRyxNQUFNLE1BQU0sTUFBTUEsSUFBRyxRQUFRLElBQUksT0FBTyxHQUFHLFVBQVUsQ0FBQyxNQUFNLENBQUM7QUFDclAsTUFBSSxPQUFPLElBQUssTUFBSyxHQUFHLENBQUMsR0FBRyxJQUFJLE1BQU0sT0FBTyxLQUFLLElBQUksTUFBTSxLQUFLLEtBQUssT0FBTyxHQUFHLEdBQUcsTUFBTSxHQUFHLEVBQUUsTUFBTSxNQUFNLElBQUksR0FBRztBQUFBLE1BQVEsTUFBSyxHQUFHLENBQUMsR0FBRyxLQUFLLEtBQUssT0FBTyxLQUFLLE1BQU0sR0FBRyxDQUFDLEdBQUcsS0FBSyxLQUFLLE1BQU0sR0FBRyxJQUFJO0FBQy9MLElBQUUsTUFBTSxPQUFPLE1BQU0sS0FBSyxNQUFNLEtBQUssSUFBSSxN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LFFBQVE7QUFBRSxjQUFNLElBQUksUUFBUSxDQUFDLE1BQU0sV0FBVyxHQUFHLElBQUksQ0FBQztBQUFHLGFBQUssS0FBSyxDQUFDO0FBQUEsTUFBRztBQUFBLElBQUU7QUFBQSxFQUFFO0FBQUcsUUFBTSxRQUFRLElBQUksQ0FBQyxLQUFLLEdBQUcsS0FBSyxDQUFDLENBQUM7QUFBRyxPQUFLLFFBQVEsUUFBUTtBQUMvVjtBQUNBLE1BQU07QUFDTixJQUFJLE1BQU0sSUFBSSxPQUFPLEVBQUcsUUFBTyxPQUFPLEVBQUUsSUFBSSxHQUFHLE1BQU0sT0FBTyxJQUFJLElBQUk7QUFBRSxTQUFPO0FBQUcsR0FBRyxJQUFJLFFBQVE7QUFBRSxTQUFPO0FBQU8sR0FBRyxRQUFRLFFBQVE7IiwKICAibmFtZXMiOiBbInR4IiwgInR5IiwgInN0IiwgInRvcmNoIiwgIkUiLCAiZCIsICJmbGF0IiwgInZpZXciLCAiRSIsICJzd2luZyIsICJFIiwgImxlbiIsICJzdGFydCIsICJyIiwgImkiLCAiRSIsICJsb29rIiwgImJ1c3kiLCAiYSIsICJQIiwgIkgiLCAidHgiLCAidHkiLCAiSyIsICJzdCIsICJTIiwgIm1haWwiLCAic3BvdHMiLCAicm93cyIsICJQIiwgIkciLCAiJCIsICIkJCIsICJpIiwgIlIiXQp9Cg==
