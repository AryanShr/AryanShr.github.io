// src/map.js
var W = 13.6;
var L = 15.5;
var T = 0.27;
var CHAPTERS = [
  { id: "camp", name: "Base camp", bg: "#2b3fd6", ink: "#ffffff" },
  { id: "beach", name: "Rust Beach", bg: "#0e7c86", ink: "#ffffff", mood: "warm" },
  { id: "machine", name: "The Imaginary Machine", bg: "#a93a28", ink: "#fff3e4", mood: "warm" },
  { id: "hands", name: "The Cave of Hands", bg: "#5a1f3d", ink: "#ffeef4", mood: "dusk" },
  { id: "stars", name: "Seventeen Thousand Stars", bg: "#1b1b4b", ink: "#eef0ff", mood: "night" },
  { id: "swamp", name: "Shapeshifter Swamp", bg: "#b7d332", ink: "#18230a" },
  { id: "ridge", name: "Flag Ridge", bg: "#bfe3f2", ink: "#0d2836", mood: "cold" },
  { id: "river", name: "The River That Never Stops", bg: "#1f6fb2", ink: "#ffffff" },
  { id: "canyon", name: "Two-Day Canyon", bg: "#f28aa5", ink: "#37091a", mood: "warm" },
  { id: "storm", name: "Storm Pass", bg: "#4a4e69", ink: "#ffffff", mood: "storm" },
  { id: "jungle", name: "The Jungle With No Signs", bg: "#0b6e4f", ink: "#f2fff4" },
  { id: "camp4", name: "Camp Four", bg: "#c9a7eb", ink: "#26103d", mood: "dusk" },
  { id: "city", name: "The City of 50,000 Lights", bg: "#0b2545", ink: "#eaf3ff", mood: "night" },
  { id: "edge", name: "The Edge of the Map", bg: "#f3f5f7", ink: "#1a2238" }
];
var at = (i) => -i * L;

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
  const cx2 = py * uz - pz * uy, cy = pz * ux - px * uz, cz = px * uy - py * ux;
  return [px * r, x, cx2 * r, a[0], py * r, y, cy * r, a[1], pz * r, z, cz * r, a[2]];
}
function viewProj(eye, at2, fov, aspect, sx, sy, near = 1, far = 160) {
  let zx = eye[0] - at2[0], zy = eye[1] - at2[1], zz = eye[2] - at2[2];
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
function ground(cam2, px, py, w, h, y = 0) {
  let zx = cam2.eye[0] - cam2.at[0], zy = cam2.eye[1] - cam2.at[1], zz = cam2.eye[2] - cam2.at[2];
  let l = Math.hypot(zx, zy, zz);
  zx /= l;
  zy /= l;
  zz /= l;
  let xx = zz, xz = -zx;
  l = Math.hypot(xx, xz);
  xx /= l;
  xz /= l;
  const yx = zy * xz, yy = zz * xx - zx * xz, yz = -zy * xx;
  const f = 1 / Math.tan(cam2.fov / 2), u = (px / w * 2 - 1 - cam2.sx) / (f / (w / h)), v = (1 - py / h * 2 - cam2.sy) / f, dx = xx * u + yx * v - zx, dy = yy * v - zy, dz = xz * u + yz * v - zz;
  if (dy > -1e-4) return null;
  const t = (y - cam2.eye[1]) / dy;
  return [cam2.eye[0] + dx * t, cam2.eye[2] + dz * t];
}

// src/engine.js
var RISE = `float rise(float z){ float d = clamp((z - R.x - R.y)/R.z, 0., 1.), u = d - 1., e = clamp((R.w - z)/3., 0., 1.); return (1. + 2.4*u*u*u + 1.4*u*u)*e*e*(3. - 2.*e); }
float front(vec3 P){ return P.z - F + (sin(P.x*1.3 + P.z*.7)*.5 + sin(P.x*2.9 - P.z*2.1)*.26 + sin(P.x*.55)*.6)*.8; }`;
var VS_LAND = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec4 n; layout(location=2) in vec3 a; layout(location=3) in vec3 b;
uniform mat4 VP; uniform vec3 C, S; uniform float Z, F; uniform vec4 R; uniform vec2 D;
out vec3 A, B, P; out vec2 U; out float r; flat out float M;
${RISE}
void main(){ vec3 q = p*S + C; P = vec3(q.x, q.y, q.z + Z); r = rise(P.z); U = vec2(q.x/D.x + .5, -q.z/D.y); M = floor(n.w*127. + .5); A = a; B = b; P.y *= r; if (M > 3.5) P.y += q.y*.012*(1. - clamp(r, 0., 1.)); gl_Position = VP*vec4(P, 1.); }`;
var TONE = `
vec3 tone(vec3 x){ x = max(x, 0.); vec3 y = clamp((x*(2.51*x + .03))/(x*(2.43*x + .59) + .14), 0., 1.); return mix(y*12.92, 1.055*pow(y, vec3(1./2.4)) - .055, step(.0031308, y)); }`;
var FS_LAND = `#version 300 es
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
var VS_DYN = `#version 300 es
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
var FS_DYN = `#version 300 es
precision highp float; in vec3 A, N, W, D; flat in vec2 M; out vec4 o; uniform vec3 E;
${TONE}
void main(){
  vec3 L = A, n = normalize(N), v = normalize(E - W), c = D*L, h = normalize(v + normalize(vec3(-.6,.8,.1))); float g = pow(1. - max(dot(n, v), 0.), 3.);
  c += (pow(max(dot(n, h), 0.), 50.)*(M.x > .5 && M.x < 1.5 ? .5 : .1) + g*.14)*L;
  if (M.x > 1.5) c = D*1.3; c += D*M.y; o = vec4(tone(c), 1.);
}`;
var VS_FX = `#version 300 es
layout(location=0) in vec2 p; layout(location=4) in vec4 r0; layout(location=5) in vec4 r1; layout(location=6) in vec4 r2; layout(location=7) in vec4 q; layout(location=8) in vec4 k;
uniform mat4 VP; out vec2 u; flat out vec4 c, z; void main(){ u = p; c = q; z = k; vec4 l = vec4(p, 0., 1.); gl_Position = VP*vec4(dot(r0,l), dot(r1,l), dot(r2,l), 1.); }`;
var FS_FX = `#version 300 es
precision highp float; in vec2 u; flat in vec4 c, z; out vec4 o;
void main(){ float a; float r = length(u);
  if (z.x < .5) { a = 1. - smoothstep(z.y, 1., r); a *= a; }
  else if (z.x < 1.5) { float v = u.y*.5 + .5, w = mix(1., z.y, v); a = (1. - smoothstep(.35, 1., abs(u.x)/w))*pow(v, z.z); }
  else if (z.x < 2.5) { a = smoothstep(z.y - z.z, z.y, r)*(1. - smoothstep(z.y, z.y + z.z, r)); }
  else { vec2 q = smoothstep(vec2(1.), vec2(1.) - z.yz, abs(u)); a = q.x*q.y; }
  a *= z.w; o = vec4(c.rgb*a, c.a*a); }`;
async function unpack(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + " " + r.status);
  const b = await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  const u = new Uint8Array(b), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + n)));
  let at2 = 4 + n;
  const take = (k) => u.subarray(at2, at2 += k);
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
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true, stencil: false, powerPreference: "default", failIfMajorPerformanceCaveat: !force });
  if (!gl) return null;
  gl.clearColor(0, 0, 0, 0);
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
  const PS = prog(VS_LAND, FS_LAND), PD = prog(VS_DYN, FS_DYN), PX = prog(VS_FX, FS_FX), aniso = gl.getExtension("EXT_texture_filter_anisotropic");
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
  const picture = async (url) => {
    const r = await fetch(url);
    if (!r.ok) throw new Error(url + " " + r.status);
    const b = await createImageBitmap(await r.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" }), t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, b);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    b.close();
    return t;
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
  let VP = new Float32Array(16), eye = [0, 0, 1];
  const batch = /* @__PURE__ */ new Map(), fx = { d: new Float32Array(20 * 256), n: 0 };
  const bucket = (k) => {
    let b = batch.get(k);
    if (!b) batch.set(k, b = { d: new Float32Array(16 * 32), n: 0 });
    return b;
  };
  const E2 = {
    gl,
    rooms,
    get vp() {
      return VP;
    },
    stats: { draws: 0, tris: 0 },
    async room(id, base, v = "") {
      const [d, lm, ln] = await Promise.all([unpack(`${base}${id}.bin${v}`), picture(`${base}${id}.webp${v}`), picture(`${base}${id}-day.webp${v}`)]), m = mesh(d), p = d.h.probes, on = [], off = [];
      for (let i = 0; i < p.length; i += 6) {
        on.push(p[i], p[i + 1], p[i + 2]);
        off.push(p[i + 3], p[i + 4], p[i + 5]);
      }
      rooms[id] = { ...m, lm, ln, on: new Float32Array(on), off: new Float32Array(off) };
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
    aim(cam2) {
      eye = cam2.eye;
      VP = viewProj(cam2.eye, cam2.at, cam2.fov, canvas.width / canvas.height, cam2.sx, cam2.sy);
    },
    begin() {
      E2.stats.draws = E2.stats.tris = 0;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    },
    // w = { roll: [4], front, walked, ink }
    land(id, z, w, size) {
      const r = rooms[id];
      if (!r) return;
      const { u, p } = PS, h = r.h;
      gl.useProgram(p);
      gl.uniformMatrix4fv(u.VP, false, VP);
      gl.uniform3fv(u.C, h.c);
      gl.uniform3fv(u.S, h.s);
      gl.uniform1f(u.Z, z);
      gl.uniform4fv(u.R, w.roll);
      gl.uniform1f(u.F, w.front);
      gl.uniform1f(u.K, w.walked);
      gl.uniform2fv(u.D, size);
      gl.uniform3fv(u.INK, w.ink);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, r.lm);
      gl.uniform1i(u.LM, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, r.ln);
      gl.uniform1i(u.LN, 1);
      gl.bindVertexArray(r.vao);
      gl.drawElements(gl.TRIANGLES, h.i, gl.UNSIGNED_SHORT, 0);
      E2.stats.draws++;
      E2.stats.tris += h.i / 3;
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
      d[o + 12] = c[0];
      d[o + 13] = c[1];
      d[o + 14] = c[2];
      d[o + 15] = glow;
    },
    // draw everything put() since the last flush, lit by the probes of one panel (day = plain daylight)
    flush(id, day) {
      const r = rooms[id] ?? Object.values(rooms)[0];
      if (!parts || !r) {
        for (const b of batch.values()) b.n = 0;
        return;
      }
      const { u } = PD, h = parts.h;
      gl.useProgram(PD.p);
      gl.uniformMatrix4fv(u.VP, false, VP);
      gl.uniform3fv(u.C, h.c);
      gl.uniform3fv(u.S, h.s);
      gl.uniform3fv(u.PA, day ? r.off : r.on);
      gl.uniform3fv(u.E, eye);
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
    // soft shadows (kind 0), light cones (1), rings (2), soft boxes (3). a = 1 covers, a = 0 adds light
    glow(m, rgb, a, kind, p1, p2, strength) {
      if (fx.n === 256) return;
      const o = fx.n++ * 20, d = fx.d;
      for (let i = 0; i < 12; i++) d[o + i] = m[i];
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
var riseAt = (R, z) => {
  const d = Math.min(1, Math.max(0, (z - R[0] - R[1]) / R[2])), u = d - 1, e = Math.min(1, Math.max(0, (R[3] - z) / 3));
  return (1 + 2.4 * u * u * u + 1.4 * u * u) * e * e * (3 - 2 * e);
};

// src/view.js
var FOV = 0.42;
function camera(s, v) {
  const z = -(s * L + (v.z ?? 9.4)), d = v.span / 2 / Math.tan(FOV / 2), p = v.pitch ?? 0.74, y = v.yaw ?? 0, at2 = [v.x ?? 0, v.y ?? 0.6, z];
  return { at: at2, eye: [at2[0] + Math.sin(y) * Math.cos(p) * d, at2[1] + Math.sin(p) * d, at2[2] + Math.cos(y) * Math.cos(p) * d], fov: FOV, sx: v.sx ?? 0, sy: v.sy ?? 0 };
}
var roll = (s, n, open2 = 1) => {
  const z = -(s * L + L + 5.4), end = -(n * L) + 2.5, zz = Math.max(z, end), left = clamp((zz + n * L) / (n * L));
  return { z: open2 < 1 ? mix(1.2, zz, open2) : zz, r: 0.3 + 0.55 * Math.sqrt(left) };
};
var world = (s, n, walked, open2 = 1, near = 1.3) => ({ roll: [roll(s, n, open2).z, 0.7, 5.6, -(s * L) + near], front: open2 < 1 ? mix(2, -(s * L + L - 0.6), clamp(open2 * 1.25 - 0.25)) : -(s * L + L - 0.6), walked, ink: [0.13, 0.17, 0.29] });

// src/cast.js
var INK = [0.055, 0.075, 0.2];
var YEL = hexLin("#ffc42e");
var VERMILION = hexLin("#f0442b");
var P = {
  hang: { t: 1.12, h: [[-0.98, 0.36, 0.2], [0.92, 0.5, 0.25]], f: [[-0.42, -1.12, 0.1], [0.34, -1.2, 0.05]] },
  up: { t: 0.05, h: [[-0.62, 1.12, 0.2], [0.62, 1.12, 0.2]], f: [[-0.24, -1.08, 0.08], [0.26, -1.02, 0.05]] },
  sneak: { t: 0.18, h: [[-0.5, 0.2, 0.62], [0.52, 0.28, 0.66]], f: [[-0.34, -1, 0.12], [0.42, -0.86, 0.1]] },
  reach: { t: 0.55, h: [[-0.8, -0.1, 0.2], [1.02, 0.42, 0.3]], f: [[-0.5, -1.02, 0.02], [0.02, -1.16, 0.1]] },
  shrug: { t: 0.02, h: [[-0.86, 0.12, 0.32], [0.86, 0.12, 0.32]], f: [[-0.22, -1.1, 0.06], [0.22, -1.1, 0.06]] },
  phone: { t: 0.12, h: [[-0.6, -0.25, 0.3], [0.5, 0.5, 0.66]], f: [[-0.24, -1.08, 0.05], [0.26, -1.02, 0.08]] },
  press: { t: 0.1, h: [[-0.55, -0.1, 0.3], [1, 0.3, -0.1]], f: [[-0.21, -0.98, 0.04], [0.21, -0.98, 0.04]] },
  take: { t: 0.08, h: [[-0.9, 0.66, 0.05], [0.55, -0.1, 0.3]], f: [[-0.21, -0.98, 0.04], [0.21, -0.98, 0.04]] },
  caught: { t: 0.02, h: [[-0.68, 0.72, 0.16], [0.68, 0.72, 0.16]], f: [[-0.24, -0.98, 0.04], [0.24, -0.98, 0.04]] },
  steer: { t: 0.04, h: [[0.62, 0.42, 0.34], [0.98, 0.62, -0.02]], f: [[-0.21, -0.98, 0.04], [0.21, -0.98, 0.04]] },
  hold: { t: 0, h: [[-0.42, 1.12, 0.24], [0.42, 1.12, 0.24]], f: [[-0.21, -0.98, 0.04], [0.21, -0.98, 0.04]] },
  cheer: { t: 0, h: [[-0.62, 0.95, 0.2], [0.62, 0.95, 0.2]], f: [[-0.21, -0.98, 0.04], [0.21, -0.98, 0.04]] },
  stand: { t: 0, h: [[-0.6, -0.3, 0.2], [0.6, -0.3, 0.2]], f: [[-0.21, -0.98, 0.04], [0.21, -0.98, 0.04]] }
};
var L3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
var blend = (a, b, k) => {
  a = typeof a === "string" ? P[a] : a;
  b = typeof b === "string" ? P[b] : b;
  return { t: mix(a.t, b.t, k), h: [L3(a.h[0], b.h[0], k), L3(a.h[1], b.h[1], k)], f: [L3(a.f[0], b.f[0], k), L3(a.f[1], b.f[1], k)] };
};
var stride = (p, a, k) => {
  const s = Math.sin(a), c = Math.cos(a), up = (v) => Math.max(0, v) * 0.24 * k;
  return { t: p.t, h: [[p.h[0][0], p.h[0][1], p.h[0][2] - s * 0.3 * k], [p.h[1][0], p.h[1][1], p.h[1][2] + s * 0.3 * k]], f: [[p.f[0][0], p.f[0][1] + up(c), p.f[0][2] + s * 0.4 * k], [p.f[1][0], p.f[1][1] + up(-c), p.f[1][2] - s * 0.4 * k]] };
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
  const who = o.who ?? "aryan", t = o.t, w = o.still ? 0 : 1, p = typeof o.pose === "string" ? P[o.pose] : o.pose, wob = Math.sin(t * 2.1) * 0.06 * w * (0.4 + p.t);
  const M = mul(o.at ?? trs(o.x, o.y, o.z, 0, o.yaw ?? 0, o.swing ?? 0), trs(0, 0, 0, 0, 0, p.t + wob, o.s ?? 1));
  E2.put(who, M);
  const kick = (i, a) => Math.sin(t * 3.1 + i * 2.2) * a * w * (0.25 + p.t * 0.75 + (o.fear ?? 0) * 1.6), c = o.sleeve ?? YEL;
  for (const i of [0, 1]) {
    const s = i ? 1 : -1, h = p.h[i], f = p.f[i];
    limb(E2, M, [0.37 * s, 0.06, 0.05], [h[0] + kick(i, 0.05), h[1] + kick(i + 3, 0.09), h[2]], 0.82, [0.35 * s, -0.8, -0.35], 0.085, c, o.hand ?? "hand", [0, 0, i ? -0.5 : 0.5, s, 1, 1].slice(0, 3));
    limb(E2, M, [0.2 * s, -0.5, 0.02], [f[0] + kick(i + 1, 0.07), f[1] + kick(i + 5, 0.05), f[2]], 0.72, [0.25 * s, 0.1, 0.9], 0.1, o.legs ?? INK, o.foot ?? "foot", [p.t > 0.4 ? 0.5 : 0, 0.18 * s, 0]);
  }
  const L2 = o.look ?? [0, 0], blink = !o.still && t * 0.31 % 1 > 0.975 ? 0.12 : 1, big = 1 + (o.fear ?? 0) * 0.35;
  if (!o.noEyes) for (const s of [-1, 1]) E2.put("pupil", mul(M, trs(0.155 * s + clamp(L2[0], -1, 1) * 0.05, (o.eyeY ?? 0.47) + clamp(L2[1], -1, 1) * 0.045, 0.385, 0, 0.3 * s, 0, 0.055 * big, 0.075 * big * blink, 0.03)));
  return M;
}
function aryan(E2, o) {
  const M = person(E2, o);
  E2.put(o.pack ? "pack" : "satchel", M);
  return M;
}
function robot(E2, o) {
  const t = o.t, k = o.k ?? 0, a = o.step ?? 0, n = o.friend ? 3.5 : o.n, c = o.paint ?? VERMILION, bob = Math.abs(Math.sin(a)) * 0.05 * k + (n ? Math.sin(t * 2.4) * 0.012 : 0), dead = n < 1;
  const M = mul(trs(o.x, o.y, o.z, 0, o.yaw ?? 0, 0, o.s ?? 1), trs(0, 0.62 + bob - (o.tilt ? 0.3 * Math.sin(o.tilt) : 0), 0, 0, 0, Math.sin(a) * 0.05 * k + (o.tilt ?? 0)));
  for (const i of [0, 1]) {
    const s = i ? 1 : -1, q = Math.sin(a + i * Math.PI), f = [0.18 * s, -0.5 - bob + Math.max(0, Math.cos(a + i * Math.PI)) * 0.13 * k, q * 0.2 * k];
    E2.put("rod", mul(M, rod([0.17 * s, -0.24, 0], f, 0.06)), [0.1, 0.07, 0.065]);
    E2.put("rfoot", mul(M, trs(f[0], f[1], f[2])), c);
  }
  E2.put("rbody", M, c);
  if (n >= 1) {
    const b = t * 1.1 % 1, p = b < 0.12 ? b / 0.12 : b < 0.3 ? 1 - (b - 0.12) / 0.18 : 0;
    E2.put("rheart", mul(M, trs(0, 0, 0, 0, 0, 0, 1 + p * 0.12)), [1, 1, 1], 0.2 + p);
  }
  if (n >= 2) E2.put("rcode", M);
  if (n >= 6) E2.put("rscarf", M, [0.78, 0.03, 0.05]);
  if (n >= 7) E2.put("rcrate", M);
  if (n >= 9) E2.put("rbeads", M);
  const L2 = o.look ?? [0, 0], hd = mul(M, trs(0, 0.36, 0, dead ? 0.42 : -clamp(L2[1], -1, 1) * 0.16, clamp(L2[0], -1, 1) * 0.42, dead ? 0.24 : Math.sin(t * 1.3) * 0.03));
  E2.put("rhead", hd, c);
  if (n >= 3) {
    const bl = 1 - (o.shut ?? (t * 0.27 % 1 > 0.965 ? 0.9 : 0));
    E2.put("reye", mul(hd, trs(0, 0.3 * (1 - bl), 0, 0, 0, 0, 1, bl, 1)));
    E2.put("pupil", mul(hd, trs(clamp(L2[0], -1, 1) * 0.075, 0.3 + clamp(L2[1], -1, 1) * 0.06, 0.41, 0, 0, 0, 0.075, 0.075 * bl, 0.02)));
  } else E2.put("rcross", hd);
  if (n >= 4) E2.put("rstar", hd, [1, 1, 1], 0.1 + 0.1 * Math.sin(t * 3));
  if (n >= 10) E2.put("rvoice", mul(hd, trs(0, 0, 0, 0, 0, 0, 1, 1 + (o.talk ?? 0) * 0.5 * Math.sin(t * 19), 1)), [1, 1, 1], 0.1);
  if (n >= 12) E2.put("rears", hd);
  if (n >= 8 || o.friend) for (const i of [0, 1]) {
    const s = i ? 1 : -1, w = o.arms?.[i] ?? [0.56 * s, -0.24, 0.14 + Math.sin(a + i * Math.PI) * 0.2 * k], m = [0.5 * s, (w[1] + 0.12) / 2 - 0.02, w[2] / 2 - 0.06];
    E2.put("rod", mul(M, rod([0.38 * s, 0.12, 0], m, 0.05)), [0.1, 0.07, 0.065]);
    E2.put("rod", mul(M, rod(m, w, 0.05)), [0.1, 0.07, 0.065]);
    E2.put("rhand", mul(M, trs(w[0], w[1], w[2], 0, 0, s * 0.2)), c);
  }
  return M;
}

// src/life.js
var RED = hexLin("#f0442b");
var YEL2 = hexLin("#ffc42e");
var WHITE = [0.92, 0.93, 0.95];
var S = { kills: 0, down: {}, reg: null, regAt: -9, sky: null, skyAt: -9, cham: 0, chamAt: -9, flag: 0, pay: { caps: [], flash: -9 }, ask: null, askAt: -9, gate: null, gateAt: -9, odd: 0.4, bot: false, line: [], lineAt: 0, tags: [], say: null, sayAt: -9 };
var ids = Object.fromEntries(CHAPTERS.map((c, i) => [c.id, i]));
var PAINT = { swamp: "#2f9e44", ridge: "#f0442b", river: "#ff8a3d", canyon: "#ffc42e", storm: "#ffd23f", jungle: "#ff7a59", camp4: "#f0442b", city: "#ffb3d1", edge: "#f0442b" };
function painter(E2, R) {
  let oz = 0;
  const K = {
    set(i) {
      oz = at(i);
    },
    up: (z) => riseAt(R, z + oz),
    pos: (x, y, z) => [x, y * K.up(z), z + oz],
    put(part, x, y, z, rx = 0, ry = 0, rz = 0, s = 1, c, glow) {
      const u = K.up(z);
      if (u < 0.03) return;
      const q = Array.isArray(s) ? s : [s, s, s];
      E2.put(part, trs(x, y * u, z + oz, rx, ry, rz, q[0], q[1] * Math.min(1, u), q[2]), c, glow);
    },
    line(a, b, r, c, glow) {
      const p = K.pos(...a), q = K.pos(...b);
      E2.put("rod", rod(p, q, r), c, glow);
    },
    glow(x, y, z, r, c, k = 1, soft = 0) {
      const u = K.up(z);
      if (u > 0.3) E2.glow(trs(x, y * u, z + oz, -0.74, 0, 0, r, r, 1), c, 0, 0, soft, 0, k * u);
    },
    // light, facing the camera
    shade(x, y, z, r, k = 0.5) {
      const u = K.up(z);
      E2.glow(trs(x + r * 0.2, y * u + 0.03, z + oz, -Math.PI / 2, 0, 0, r, r * 0.8, 1), [0.02, 0.02, 0.06], 1, 0, 0.1, 0, k * u);
    },
    pin(x, y, z, t, c = RED, s = 0.8) {
      K.put("pin", x, y + 0.12 + Math.abs(Math.sin(t * 2.6)) * 0.16, z, 0, 0.3, 0, s, c);
    },
    tag(x, y, z, text, kind = "") {
      if (K.up(z) > 0.6) S.tags.push({ p: K.pos(x, y, z), text, kind });
    }
  };
  return K;
}
var along = (pts, u) => {
  const f = clamp(u) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), a = pts[i], b = pts[i + 1], k = f - i;
  return a.map((v, q) => mix(v, b[q], k));
};
var fire = (K, x, y, z, t, s = 1) => {
  for (let i = 0; i < 3; i++) K.put("flame", x + Math.sin(t * 7 + i * 2) * 0.04 + (i - 1) * 0.1, y + 0.12, z + i % 2 * 0.05, 0, t + i, Math.sin(t * 9 + i) * 0.12, s * (0.8 + 0.25 * Math.sin(t * 11 + i * 1.7) + (i === 1 ? 0.35 : 0)), [1, 0.62, 0.3], 0.6);
  K.glow(x, y + 0.5, z, 1.6 * s, [1, 0.45, 0.12], 0.34 + 0.06 * Math.sin(t * 13));
};
var birds = (K, t, cx2, y, cz, c = WHITE, n = 3) => {
  for (let i = 0; i < n; i++) {
    const a = t * 0.35 + i * 0.55, x = cx2 + Math.cos(a) * 2.6, z = cz + Math.sin(a) * 1.8, f = Math.sin(t * 9 + i) * 0.5, h = y + i * 0.22 + Math.sin(t + i) * 0.1, d = -a - 0.2;
    for (const s of [-1, 1]) K.put("slab", x + Math.sin(d) * 0, h + Math.abs(f) * 0.05, z, 0, d + (s > 0 ? 0 : Math.PI), 0.25 + f, [0.34, 0.02, 0.15], c);
  }
};
var LIFE = {
  camp(K, o) {
    fire(K, 0.9, o.y(0.9, -7.3), -7.3, o.t, 0.75);
    birds(K, o.t, -1.5, 3.6, -9.5);
  },
  beach(K, o, E2) {
    const t = o.t, him = o.him;
    for (let i = 0; i < 3; i++) {
      const down = o.t - (S.down[i] ?? -99), d = clamp(down / 0.5), back = down > 9;
      if (back) delete S.down[i];
      const x = [-0.9, 2.5, -0.2][i] + Math.sin(t * 0.5 + i * 2.1) * 0.7, z = [-5.4, -9.9, -12.2][i], y = o.y(x, z), dir = Math.atan2(him[0] - x, him[2] - z);
      K.shade(x, y, z, 0.34);
      const u = K.up(z);
      if (u < 0.05) continue;
      const p = K.pos(x, y, z);
      robot(E2, { x: p[0], y: p[1], z: p[2], yaw: down < 9 ? dir + 0.4 : dir, t, n: 0.5, s: 0.52 * u, step: t * 5, k: down < 9 ? 0 : 1, paint: [[0.1, 0.28, 0.42], [0.45, 0.2, 0.08], [0.2, 0.22, 0.3]][i], tilt: down < 9 ? bounceOut(d) * 1.5 : 0 });
      if (down > 9) K.put("gun", x + Math.sin(dir) * 0.2 + Math.cos(dir) * 0.2, y + 0.34, z + Math.cos(dir) * 0.2 - Math.sin(dir) * 0.2, 0, dir, 0, 0.6);
      const beat2 = 3.1, b = (t + i * 1.03) % beat2 / 1.15;
      if (b < 1 && down > 9 && o.main) {
        const h = 0.5 + Math.sin(b * Math.PI) * 1.1;
        K.put("ball", mix(x, him[0] + (him[0] - x) * 0.25, b), mix(y, him[1], b) + h * (1 - b * 0.4), mix(z, him[2] + (him[2] - z) * 0.25, b), 0, 0, 0, 0.075, YEL2, 0.7);
      }
    }
    if (o.main) for (let i = 0; i < 5; i++) {
      const a = (i - 2) * 0.27;
      K.put("heart", him[0] + a, him[1] + 2.05 + 0.07 * Math.cos(a * 4) + (o.hop > 0.05 ? 0.05 : 0), him[2], -0.4, 0, 0, 0.21, [0.85, 0.05, 0.05], 0.12);
    }
  },
  machine(K, o) {
    const i = ["A", "X", "L", "PC", "SW"].indexOf(S.reg), a = o.t - S.regAt;
    if (i >= 0 && a < 5) {
      const x = -5 + i * 1.08, y = o.y(x, -10.65) + 1.55;
      K.pin(x, y, -10.65, a, RED);
      K.glow(x, y - 0.8, -10.4, 1.1, [1, 0.6, 0.2], 0.4 * smooth(0, 0.2, a));
    }
    K.glow(-2.75, 0.45, -7.6, 1.6, [0.1, 0.7, 0.65], 0.16 + 0.05 * Math.sin(o.t * 1.4));
    birds(K, o.t, 1.5, 4.2, -11, [0.5, 0.12, 0.06]);
  },
  hands(K, o) {
    const g = o.dot;
    if (g) {
      const y = o.y(g.x, g.z), sx = g.hx + Math.sin(o.t * 31) * 0.14 + Math.sin(o.t * 47) * 0.1, sz = g.hz + Math.cos(o.t * 37) * 0.12, sy = o.y(sx, sz);
      K.put("ball", sx, sy + 0.12, sz, 0, 0, 0, 0.09, [0.75, 0.7, 0.72]);
      K.put("pin", g.x, y + 0.02, g.z, 0, 0.3, 0, 0.62, RED);
      K.shade(g.x, y, g.z, 0.24, 0.45);
    }
    K.glow(0.3, 2.4, -10.4, 2.4, [1, 0.5, 0.2], 0.22 + 0.04 * Math.sin(o.t * 2));
  },
  stars(K, o) {
    const P2 = o.spots?.stars ?? [];
    P2.forEach((p, i) => K.glow(p[0], p[1], p[2], 0.55, [1, 0.8, 0.4], 0.24 + 0.14 * Math.sin(o.t * 1.7 + i * 2.4)));
    const sky = S.sky, a = o.t - S.skyAt;
    if (sky && P2.length) {
      const hub = P2[sky.pick[0]];
      sky.pick.slice(1).forEach((j, n) => {
        const u = clamp((a - n * 0.18) / 0.45);
        if (u <= 0) return;
        const q = P2[j].map((v, k) => mix(hub[k], v, u));
        K.line(hub, q, 0.022, [1, 0.78, 0.3], 0.5);
        if (u >= 1) {
          K.put("star", ...P2[j], 0, 0, 0, 0.3, [1, 0.74, 0.25], 0.4);
          K.tag(P2[j][0], P2[j][1] + 0.34, P2[j][2], sky.names[n + 1]);
        }
      });
      K.put("star", ...hub, 0, Math.sin(o.t) * 0.3, 0, 0.42 * backOut(clamp(a / 0.4)), [1, 0.16, 0.07], 0.6);
      K.tag(hub[0], hub[1] + 0.5, hub[2], sky.names[0], "good");
    }
  },
  swamp(K, o) {
    const p = o.spots?.cham;
    if (!p) return;
    const C = ["#f0442b", "#ffc42e", "#2f8fd0", "#a05bd6", "#6fbf3a"], n = S.cham, a = clamp((o.t - S.chamAt) / 0.8), c = hexLin(C[(n + 4) % 5]).map((v, i) => mix(v, hexLin(C[n % 5])[i], a));
    K.shade(p[0], p[1] - 0.55, p[2], 0.7, 0.35);
    K.put("cham", p[0], p[1] + 0.02 * Math.sin(o.t * 1.5), p[2], 0, -0.35 + 0.05 * Math.sin(o.t * 0.7), 0.06, 1.02, c);
  },
  ridge(K, o) {
    const F = o.spots?.flags ?? [], f = F[S.flag];
    if (f && o.main) {
      K.pin(f[0] + 0.02, f[1] + 0.1, f[2], o.t);
      K.tag(f[0], f[1] + 1.15, f[2], S.flagText?.[S.flag] ?? "", "good");
    }
    birds(K, o.t, 1.2, 4.4, -8, [0.05, 0.2, 0.32]);
  },
  river(K, o) {
    const R = o.spots?.river ?? [], C = ["#f0442b", "#ffc42e", "#ffffff", "#0b6e4f", "#ff8a3d"];
    if (R.length) for (let i = 0; i < 12; i++) {
      const u = (o.t * 0.028 + i / 12) % 1, p = along(R, u), q = along(R, Math.min(1, u + 0.02)), k = smooth(0, 0.05, u) * smooth(1, 0.95, u);
      K.put("boat", p[0] + Math.sin(i * 5) * 0.22, T * 1 + 0.03 + 0.03 * Math.sin(o.t * 2 + i), p[1] + Math.cos(i * 3) * 0.16, Math.sin(o.t * 1.6 + i) * 0.06, -Math.atan2(q[1] - p[1], q[0] - p[0]), Math.sin(o.t * 1.9 + i) * 0.07, 0.62 * k, hexLin(C[i % 5]));
    }
    for (const [x, y, z, r] of o.spots?.wheels ?? []) K.put("mill", x, y - 0.25, z, -o.t * 1.1, r, 0, 0.86);
    birds(K, o.t, -2.5, 3.6, -8);
  },
  canyon(K, o) {
    const trip = 2.6, t = o.main ? o.stay : 0, n = Math.floor(t / trip), u = t % trip / trip, deck = 11 * T, z = -mix(4.6, 12, u), y = z < -5.7 && z > -11 ? deck - 0.36 * Math.sin((-z - 5.7) / 5.3 * Math.PI) + 0.05 : deck + 0.02;
    if (o.main) K.put("parcel", 0.52, y + Math.abs(Math.sin(u * 28)) * 0.1, z, 0, 0.2, 0, 0.62 * smooth(0, 0.06, u) * smooth(1, 0.94, u), WHITE);
    const P2 = o.spots?.old ?? [], d = clamp(t / (trip * 576));
    for (let i = 0; i < P2.length; i++) if (i % 2 === 0) K.put("slab", P2[i][0], P2[i][1] + 0.03, P2[i][2], 0, 0.3, 0, [0.16, 0.03, 0.08], [0.95, 0.9, 0.85]);
    if (P2.length && o.main) {
      const q = along(P2, 0.13 + d * 0.87);
      K.put("parcel", q[0], q[1] + 0.05 + Math.abs(Math.sin(o.t * 5)) * 0.04, q[2], 0, 0.8, 0, 0.5, [0.7, 0.55, 0.5]);
      K.tag(q[0] + 0.2, q[1] + 0.75, q[2], `Old way: ${(d * 100).toFixed(1)}% there`);
      K.tag(0.2, deck + 1.9, -8.6, `Bridge: ${n} delivered`, "good");
    }
  },
  storm(K, o) {
    const c = o.spots?.cable;
    if (!c) return;
    const [a, b] = c, sag = (u) => [mix(a[0], b[0], u), mix(a[1], b[1], u) - 0.45 * Math.sin(u * Math.PI), mix(a[2], b[2], u)], P2 = S.pay;
    P2.caps = P2.caps.filter((q) => o.t - q.t < 3.2);
    for (const q of P2.caps) {
      const u = (o.t - q.t) / 1.5;
      if (u < 0) continue;
      if (u < 1) {
        const p = sag(u);
        K.put("gondola", ...p, 0, 0.45, Math.sin(o.t * 6 + q.t) * 0.09, 0.8, WHITE);
        K.put("parcel", p[0], p[1] - 0.42, p[2], 0, 0.45, 0, 0.5, WHITE);
      } else {
        const v = clamp((u - 1) / 0.5), e = sag(1);
        if (q.dup) K.put("parcel", e[0] + 0.5 + v * 1, e[1] - 0.5 + 0.9 * v - 3.4 * v * v, e[2] + 0.5 + v * 0.9, v * 5, v * 3, 0, 0.5, [0.35, 0.36, 0.42]);
        else K.put("parcel", e[0], e[1] + 0.2 + backOut(v) * 0.35, e[2], 0, o.t * 1.5, 0, 0.7, [1, 0.72, 0.18], 0.25);
      }
    }
    if (o.main && P2.flashText) K.tag(b[0], b[1] + 1.25, b[2], P2.flashText[0], P2.flashText[1]);
    const idle = sag(0.5 + 0.34 * Math.sin(o.t * 0.4));
    if (!P2.caps.length) K.put("gondola", ...idle, 0, 0.45, Math.sin(o.t * 1.7) * 0.05, 0.8, WHITE);
    const f = o.t - P2.flash;
    if (f >= 0 && f < 0.6) {
      const k = f < 0.08 ? 1 : f < 0.14 ? 0.25 : f < 0.22 ? 0.9 : 1 - (f - 0.22) / 0.38;
      K.put("bolt", -1, 2.7, -8.9, 0, 0.2, 0.06, [1.3, 1.6, 1], [1, 0.85, 0.35], 1.5 * k);
      K.glow(-1, 3.2, -8.8, 6.5, [0.75, 0.8, 1], 0.55 * k);
    }
  },
  jungle(K, o) {
    const H = o.spots?.huts ?? [], q = S.ask, a = o.t - S.askAt;
    if (!q || !H.length) return;
    let from = [o.him[0], o.him[1] + 0.1, o.him[2]];
    q.huts.forEach((h, n) => {
      const to = H[h % H.length], u = clamp((a - n * 0.35) / 0.35);
      if (u <= 0) return;
      const N2 = 9;
      for (let i = 0; i < N2 * u; i++) {
        const v = (i + 0.5) / N2, w = v + 0.06;
        const f = (k) => [mix(from[0], to[0], k), Math.max(mix(from[1], to[1] + 0.95, k), 0) + Math.sin(k * Math.PI) * 0.7, mix(from[2], to[2], k)];
        K.line(f(v - 0.05), f(w - 0.02), 0.035, [1, 0.72, 0.2], 0.5);
      }
      if (u >= 1) {
        K.pin(to[0], to[1] + 0.85, to[2], a + n, n === q.huts.length - 1 ? RED : YEL2, 0.62);
        K.tag(to[0], to[1] + 1.75, to[2], q.names[n], n === q.huts.length - 1 ? "good" : "");
      }
      from = [to[0], to[1] + 0.95, to[2]];
    });
  },
  camp4(K, o, E2) {
    fire(K, -0.5, o.y(-0.5, -7.8), -7.8, o.t, 1.1);
    const N2 = ["FSD Analyser", "WinSec", "WDocSense", "WinConvertX"], C = ["#ff8a5c", "#2f7fd0", "#1f9a62", "#ffc42e"];
    (o.spots?.bots ?? []).forEach(([x, y, z, r], i) => {
      K.shade(x, y, z, 0.42);
      const p = K.pos(x, y, z), u = K.up(z), g = i === 1 && o.t - S.gateAt < 3;
      robot(E2, { x: p[0], y: p[1] + (g && S.gate ? Math.abs(Math.sin(o.t * 8)) * 0.15 : 0), z: p[2], yaw: g ? 0.2 : r + Math.sin(o.t * 0.8 + i) * 0.3, t: o.t + i * 1.7, n: 8, s: 0.62 * u, paint: hexLin(C[i]), look: [Math.sin(o.t * 0.9 + i * 2), 0.1], arms: i === 1 && g && !S.gate ? [[-0.5, 0.5, 0.35], [0.5, 0.5, 0.35]] : [[-0.45, -0.12 + 0.1 * Math.sin(o.t * 9 + i), 0.4], [0.45, -0.12 + 0.1 * Math.cos(o.t * 9 + i), 0.4]], friend: true });
      if (o.main) K.tag(x, y + 1.35, z, N2[i], g ? S.gate ? "good" : "bad" : "");
    });
  },
  city(K, o) {
    const p = o.spots?.light;
    if (p) {
      const a = o.t * 0.7;
      for (const s of [0, Math.PI]) {
        const d = a + s, u = K.up(p[2]);
        if (u > 0.4) {
          const m = K.pos(p[0] + Math.sin(d) * 2.6, p[1], p[2] + Math.cos(d) * 2.6);
          E_beam(o.E, m, d, 2.6);
        }
      }
      K.glow(...p, 0.9, [1, 0.85, 0.5], 0.6);
    }
    for (let i = 0; i < 4; i++) {
      const u = (o.t * 0.04 + i / 4) % 1, x = mix(-5, -1.6, u), z = -7.2 + Math.sin(i * 2 + o.t * 0.2) * 1.1 + i * 0.7;
      K.put("boat", x, T + 0.04, z, 0, 0.1, Math.sin(o.t * 2 + i) * 0.06, 0.55 * smooth(0, 0.08, u) * smooth(1, 0.9, u), [0.75, 0.8, 0.95]);
      K.glow(x, T + 0.5, z, 0.5, [1, 0.75, 0.35], 0.4 * smooth(0, 0.08, u) * smooth(1, 0.9, u));
    }
    for (let i = 0; i < 7; i++) {
      const u = (o.t * 0.09 + i / 7) % 1, w = mix(3.2, 13.8, u), q = o.walk(w);
      K.glow(q[0] + (i % 2 ? 0.28 : -0.28), q[1] + 0.12, -w, 0.22, i % 2 ? [1, 0.3, 0.2] : [1, 0.9, 0.7], 0.8 * smooth(0, 0.06, u) * smooth(1, 0.94, u));
    }
    if (S.odd > 0.6) {
      K.pin(-3, 5.6, -12.2, o.t, RED, 1);
      K.tag(-3, 7, -12.2, "That one is odd", "bad");
    }
  },
  edge(K, o) {
    const P2 = S.line;
    for (let i = 1; i < P2.length; i++) if (i % 3 !== 0) {
      const a = P2[i - 1], b = P2[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (d < 2) K.put("slab", (a[0] + b[0]) / 2, 0.03, (a[1] + b[1]) / 2, 0, -Math.atan2(b[1] - a[1], b[0] - a[0]), 0, [d * 1.05, 0.02, 0.1], RED);
    }
    for (let i = 5; i < P2.length; i += 6) {
      const p = P2[i], q = P2[i - 1], dx = p[0] - q[0], dz = p[1] - q[1], l = Math.hypot(dx, dz) || 1, s = i / 6 % 2 < 1 ? 1 : -1, h = i * 7919 % 97 / 97, side = 0.85 + h * 0.5, x = p[0] - dz / l * side * s, z = p[1] + dx / l * side * s, u = backOut(clamp((o.t - p[2]) / 0.7));
      if (Math.abs(x) > 6.2 || z > -1.9 || z < -20) continue;
      const kind = Math.floor(i / 6) % 6, c = [[0.35, 0.68, 0.3], [0.2, 0.55, 0.6], [0.95, 0.55, 0.35], [0.55, 0.4, 0.8]][Math.floor(h * 4)];
      K.shade(x, 0, z, 0.55 * u, 0.4);
      if (kind === 0 || kind === 3) K.put("dtree", x, 0, z, 0, h * 6, 0, (0.85 + h * 0.5) * u);
      else if (kind === 1) K.put("hill", x, 0, z, 0, h * 6, 0, (0.75 + h * 0.45) * u, c);
      else if (kind === 2) K.put("dhut", x, 0, z, 0, h - 0.5, 0, 0.95 * u, [0.9, 0.12, 0.05]);
      else if (kind === 4) K.put("dflag", x, 0, z, 0, 0.2, 0, 0.95 * u, c);
      else {
        K.put("hill", x, 0, z, 0, h * 6, 0, 0.6 * u, c);
        K.put("dtree", x + 0.75, 0, z + 0.2, 0, h * 3, 0, 0.7 * u);
      }
    }
    const e = P2[P2.length - 1];
    if (e) K.put("pencil", e[0], 0.05, e[1], -0.35, 0, -0.5, 0.9);
  }
};
function E_beam(E2, m, d, r) {
  E2.glow(trs(m[0], m[1], m[2], -Math.PI / 2, d, 0, 0.75, r, 1), [1, 0.88, 0.6], 0, 1, 0.12, 0.6, 0.34);
}

// src/lib/sic.js
var OPS = { ADD: 24, AND: 64, COMP: 40, DIV: 36, J: 60, JEQ: 48, JGT: 52, JLT: 56, JSUB: 72, LDA: 0, LDCH: 80, LDL: 8, LDX: 4, MUL: 32, OR: 68, RD: 216, RSUB: 76, STA: 12, STCH: 84, STL: 20, STSW: 232, STX: 16, SUB: 28, TD: 224, TIX: 44, WD: 220 };
var DIR = /* @__PURE__ */ new Set(["START", "END", "BYTE", "WORD", "RESB", "RESW"]);
var hex = (n, w) => (n >>> 0).toString(16).toUpperCase().padStart(w, "0").slice(-w);
var REG = { ADD: "A", AND: "A", DIV: "A", LDA: "A", LDCH: "A", MUL: "A", OR: "A", RD: "A", SUB: "A", LDX: "X", TIX: "X", LDL: "L", JSUB: "L", COMP: "SW", TD: "SW", J: "PC", JEQ: "PC", JGT: "PC", JLT: "PC", RSUB: "PC" };
var read = (raw) => {
  const t = raw.replace(/\..*$/, "").trim().split(/\s+/).filter(Boolean);
  if (!t.length) return null;
  const up = (s) => s?.toUpperCase(), bare = up(t[0]) in OPS || DIR.has(up(t[0]));
  const [label, op, ...rest] = bare ? ["", ...t] : t;
  return { label: up(label), op: up(op), arg: rest.join("") };
};
var bytes = (a) => {
  const m = a.match(/^([cx])'(.*)'$/i);
  return !m ? null : m[1].toUpperCase() === "C" ? [...m[2]].map((c) => hex(c.charCodeAt(0), 2)).join("") : m[2].toUpperCase();
};
function assemble(text) {
  const lines = text.split("\n").map(read), map = /* @__PURE__ */ new Map(), out = [];
  let at2 = 4096;
  for (const l of lines) {
    if (!l) {
      out.push({});
      continue;
    }
    if (l.op === "START") {
      at2 = parseInt(l.arg, 16) || 0;
      out.push({ addr: hex(at2, 4) });
      continue;
    }
    if (l.label) map.set(l.label, at2);
    out.push({ addr: hex(at2, 4) });
    const n = parseInt(l.arg, 10) || 0;
    at2 += l.op in OPS || l.op === "WORD" ? 3 : l.op === "RESW" ? 3 * n : l.op === "RESB" ? n : l.op === "BYTE" ? (bytes(l.arg)?.length ?? 0) / 2 : 0;
  }
  lines.forEach((l, i) => {
    if (!l || ["START", "END", "RESB", "RESW"].includes(l.op)) return;
    const o = out[i];
    if (l.op === "WORD") o.code = hex(parseInt(l.arg, 10) || 0, 6);
    else if (l.op === "BYTE") {
      o.code = bytes(l.arg);
      if (!o.code) o.err = "needs C\u2019\u2026\u2019 or X\u2019\u2026\u2019";
    } else if (!(l.op in OPS)) o.err = l.op ? `${l.op}? no such instruction` : "needs an instruction";
    else if (l.op === "RSUB") {
      o.code = "4C0000";
      o.reg = "PC";
    } else {
      const x = /,X$/i.test(l.arg), name = l.arg.replace(/,X$/i, "").toUpperCase();
      if (!map.has(name)) o.err = name ? `${name} isn\u2019t on the map` : "where to?";
      else {
        o.code = hex(OPS[l.op] << 16 | (x ? 32768 : 0) | map.get(name), 6);
        o.reg = REG[l.op];
      }
    }
  });
  return { lines: out, map: [...map].map(([k, v]) => [k, hex(v, 4)]), size: at2 };
}

// src/lib/anime.js
var D = null;
async function load(url) {
  if (D) return D;
  const r = await fetch(url);
  if (!r.ok) throw new Error("no list");
  const [head, ...rows] = (await r.text()).split("\n"), genres = head.split("	"), A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!#$%&()*+,-./:;<=>?@^_{|}~";
  const list = rows.map((l) => {
    const [title, g, score2, rank] = l.split("	");
    return { title, g: [...g].map((c) => A.indexOf(c)), score: score2, rank: +rank };
  }), df2 = new Float32Array(genres.length);
  for (const a of list) for (const g of a.g) df2[g]++;
  const idf2 = df2.map((n) => Math.log((1 + list.length) / (1 + n)) + 1);
  for (const a of list) a.len = Math.sqrt(a.g.reduce((s, g) => s + idf2[g] ** 2, 0));
  return D = { list, genres, idf: idf2 };
}
var plain = (s) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
function find(q) {
  const p = plain(q);
  if (!p || !D) return null;
  const hit = (f) => D.list.find((a) => f(plain(a.title)));
  return hit((t) => t === p) ?? hit((t) => t.startsWith(p)) ?? hit((t) => t.includes(p)) ?? hit((t) => p.split(" ").every((w) => t.includes(w))) ?? null;
}
function alike(a, n = 5) {
  const near = D.list.filter((b) => b !== a).map((b) => {
    let s = 0;
    for (const g of b.g) if (a.g.includes(g)) s += D.idf[g] ** 2;
    return [s / (a.len * b.len), b];
  }).sort((x, y) => y[0] - x[0]).slice(0, 10);
  return near.map((x) => x[1]).sort((x, y) => x.rank - y.rank).slice(0, n);
}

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
    const still2 = rnd() < 0.3, sc = rnd() < 0.45;
    out.push([still2 ? 0 : Math.max(0, 1.3 + g() * 0.6), still2 ? 0 : Math.max(0, 0.45 + g() * 0.35), sc ? Math.max(0, 1.9 + g() * 0.6) : 0, rnd() < 0.06 ? 1 : 0]);
  }
  return out;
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
    const at2 = lo + rnd() * (hi - lo), l = [], r = [];
    for (const x of rows) (x[f] < at2 ? l : r).push(x);
    if (!l.length || !r.length) continue;
    return { f, at: at2, l: grow(l, depth + 1, limit, rnd), r: grow(r, depth + 1, limit, rnd) };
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

// src/lib/ask.js
var FACTS = [
  ["who is aryan about introduce yourself summary name background bio", "Aryan Shrivastav, an AI engineer in Pune who ships production fintech systems.", "SELECT name, role, city FROM people WHERE id = 1", "AI engineer, Pune"],
  ["study studied college university degree education school nit goa gpa grade btech graduate", "B.Tech in Computer Science and Engineering at NIT Goa, 2020 to 2024. GPA 8.93 out of 10.", "SELECT school, degree, gpa FROM education", "NIT Goa, GPA 8.93"],
  ["work job company employer current role title position winjit doing now", "Project Engineer (SDE-2) and AI Initiative Lead at Winjit Technologies. Joined June 2024, promoted April 2026.", "SELECT title, company, since FROM jobs WHERE until IS NULL", "SDE-2 at Winjit"],
  ["experience years long career history seniority", "2.5+ years building production systems since June 2024, after two internships.", "SELECT sum(years) FROM jobs", "2.5+ years"],
  ["won win wins winner winning hackathon hackathons prize award awards first place hackai iit bombay travel assistant achievement anything", "Yes. First place at HackAI, IIT Bombay Techfest, in December 2023, with an AI travel assistant. 818 people entered.", "SELECT event, place FROM contests ORDER BY place LIMIT 1", "1st at HackAI"],
  ["ctf capture flag security cybersecurity hack hacker hacking contest vapt", "First place in a 14-hour Capture the Flag contest at Goa College of Engineering in April 2024. At work, WinSec checks code before every push.", "SELECT event, place FROM contests WHERE kind = 'security'", "1st place"],
  ["data science scientist datathon datathons analysis recommender sentiment kaggle statistics pandas", "Third place at two datathons, BITS Pilani in 2022 and IIT BHU in 2023, plus recommender and sentiment projects.", "SELECT event, place FROM contests WHERE kind = 'datathon'", "3rd, twice"],
  ["icpc leetcode competitive programming algorithm algorithms data structures dsa coding rating knight problems", "ICPC Asia Amritapuri regionalist, top 228 of 3,368 teams. LeetCode Knight, rated 1909, 600+ problems solved.", "SELECT site, rating, solved FROM practice", "Rated 1909"],
  ["hackrx recommendation graph recommender bajaj products janusgraph", "Top 36 of 4,000+ teams at HackRx 4.0, with a graph recommendation engine over 500,000+ products.", "SELECT project, teams FROM contests WHERE event = 'HackRx 4.0'", "Top 36 of 4,000+"],
  ["ai ai ml machine learning llm llms genai generative rag agent agents agentic mcp claude prompt model models", "A plain-English query engine, a suite of coding agents and a model that spots odd behaviour, all in production. Tools: Claude Code, MCP, RAG, pgvector, scikit-learn and PyTorch.", "SELECT name FROM projects WHERE area = 'ai'", "LLMs, agents, ML"],
  ["query engine nl2sql sql natural language english question questions embeddings embedding pgvector graph traversal schema metadata enrichment retrieval works", "He built the pipeline that turns a plain question into SQL. pgvector embeddings find the tables and graph traversal links them, across 19 databases and 1,900+ tables with no foreign keys.", "SELECT step FROM query_engine ORDER BY step", "Question in, SQL out"],
  ["measure measured measurement metric metrics proof prove evidence accuracy accuracy accurate accurate precision recall false positive positives rate evaluate evaluated evaluation benchmark percent 98 25", "Good interview question. I only know the headline number. Email him and ask how it was measured.", "SELECT method FROM metrics -- ask him", "Ask him that"],
  ["payment payments idempotent idempotency duplicate outbox inbox requests transaction transactions card retry retries distributed consistency upi", "500,000+ API, payment and card requests a day, on the Outbox-Inbox pattern across three databases. A repeat never pays twice.", "SELECT id FROM requests WHERE paid > 1 -- 0 rows", "Paid once, every time"],
  ["java spring boot backend microservices api rest service", "Java and Spring Boot are his main tools: microservices across four enterprise fintech and banking platforms with 10,000+ concurrent users.", "SELECT stack, users FROM platforms WHERE stack ~ 'spring'", "10,000+ at once"],
  ["best biggest favourite favorite proudest greatest top hardest impressive project projects built build", "His query engine, which turns plain questions into SQL across 19 databases and 1,900+ tables with no foreign keys.", "SELECT name FROM projects ORDER BY difficulty DESC LIMIT 1", "1,900+ tables, one question"],
  ["fintech finance financial banking bank banks domain industry experience platforms clients", "Yes. Four enterprise fintech and banking platforms with 10,000+ concurrent users, including mobile banking, student lending and finance analytics.", "SELECT platform, users FROM platforms WHERE domain = 'fintech'", "4 platforms"],
  ["kubernetes docker aws cloud devops cicd pipeline terraform infrastructure linux nginx jenkins deploy deployment k8s", "Yes. 15+ containerised services on Docker, Kubernetes, Nginx and AWS. Deployment lead time down 40%, recovery time down 35%.", "SELECT service, status FROM containers", "Yes. 15+ services"],
  ["kafka redis streaming events queue cache realtime analytics", "Kafka at 10,000+ events a minute with Redis caching on a planning and analytics platform. Query latency fell 70%.", "SELECT avg(events_per_min) FROM streams", "10,000+ a minute"],
  ["fraud detection isolation forest anomaly attestation liveness spoof", "Device attestation and liveness checks that block 98% of automated and spoofed attempts, plus an Isolation Forest that scores behaviour beside MFA.", "SELECT layer, blocked FROM defences", "98% blocked"],
  ["loan loans app lending lend micro disbursement payout payouts student money", "Student loans of $35 to $500, paid out in under 5 minutes. It used to take 2 days.", "SELECT before, after FROM payouts WHERE product = 'micro loan'", "2 days to 5 minutes"],
  ["mobile banking app android ios react native flutter bank", "He leads full-stack architecture for a regional bank's mobile app: 50,000+ users, React Native in front, a Spring Boot BFF behind.", "SELECT app, users FROM platforms WHERE kind = 'mobile'", "50,000+ users"],
  ["frontend react angular nextjs next javascript ui web gfial", "React, React Native, Angular and Next.js. His first internship, at GFIAL in 2022, was frontend.", "SELECT skill FROM skills WHERE area = 'frontend'", "React, Angular, Next.js"],
  ["research intern internship bits pilani spatial cognition paper", "Research intern at BITS Pilani, Goa campus, June to July 2023, studying spatial cognition to automate industrial processes.", "SELECT topic, lab FROM research", "BITS Pilani, 2023"],
  ["malware gan gans diffusion pytorch adversarial antivirus final year deep learning", "His final-year project used GANs and diffusion models to mutate malware samples, stress-testing antivirus detection so it can be hardened.", "SELECT project FROM projects WHERE stack ~ 'pytorch'", "GANs vs antivirus"],
  ["where live based location city pune relocate relocation remote hybrid onsite india move", "Pune, India. Open to on-site, hybrid or remote work across India.", "SELECT city, open_to FROM people WHERE id = 1", "Pune, India"],
  ["hire hiring available open looking opportunity opportunities vacancy join recruit notice", "Yes, he is open to AI/ML engineer roles. His email is at the edge of the map.", "SELECT open_to_work FROM people WHERE id = 1", "Yes. Say hello."],
  ["contact email reach linkedin github message talk", "Email, LinkedIn and GitHub are at the edge of the map, three chapters on.", "SELECT channel FROM contacts", "At the edge of the map"],
  ["speak spoken human hindi english konkani marathi languages", "English and Hindi fluently, proficient Konkani, and beginner Marathi.", "SELECT language, level FROM languages", "Four languages"],
  ["programming language languages code python typescript c++ sql know", "Java, TypeScript, Python, SQL, JavaScript, C and C++.", "SELECT skill FROM skills WHERE area = 'language'", "Seven languages"],
  ["game games fun hobby side project roboslayer hover pointer gesture opencv", "RoboSlayer, a side-scrolling shooter written in C, and Hover Pointer, which moves the mouse with one finger in the air. Both from 2022.", "SELECT name, year FROM side_projects ORDER BY year", "RoboSlayer, 2022"],
  ["extra miler recognition colleague performance promotion promoted", "Two Extra Miler awards in 2025 for production stability and CI/CD, then a promotion in April 2026.", "SELECT award, year FROM recognition", "Extra Miler, twice"],
  ["lead leader leadership team manage mentor initiative adoption", "AI Initiative Lead: he brought Claude Code, custom MCP servers and agentic VS Code extensions to the whole company. Delivery velocity rose 25%.", "SELECT initiative, effect FROM leadership", "AI Initiative Lead"],
  ["test testing tdd junit quality latency performance fast speed monitoring", "JUnit, TDD and p99 latency alerts. The lending API averages under 120 ms.", "SELECT p99, avg_ms FROM latency", "Under 120 ms"],
  ["database databases postgres postgresql sql tables schema query foreign keys", "PostgreSQL at work, and a query engine that reads 19 databases and 1,900+ tables with no foreign keys between them.", "SELECT count(*) FROM information_schema.tables", "19 databases"],
  ["salary pay ctc expected compensation package lpa", "Not on my map. Email him and ask.", "SELECT expected_ctc FROM people -- permission denied", "Permission denied"],
  ["phone number whatsapp call mobile number", "Not on file here. Email works best.", "SELECT phone FROM people -- 0 rows", "0 rows"],
  ["robot robots who are you your name what are you yourself self", "I am the last robot from RoboSlayer. He took me along in 2022, and taught me one thing per chapter.", "SELECT parts FROM robots WHERE found = 2022", "The last one from RoboSlayer"],
  ["assembler sic compiler machine code assembly", "A two-pass assembler for SIC, written with a classmate in April 2022. Pass one maps the labels, pass two writes the object code.", "SELECT name FROM projects WHERE year = 2022", "Map first, then move"]
];
var STOP = new Set("a an the is are was were be do does did has have had he his him she her they i you your yours my me of in on at to for with and or what which how can could would will about any it this that there who tell give".split(" "));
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
var LIMIT = 0.5;
function ask(question) {
  const q = vec(words(question).map(fix).join(" ") || (question.trim() ? "introduce" : ""));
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
  return top > LIMIT ? { answer: FACTS[best][1], sql: FACTS[best][2], head: FACTS[best][3], id: best, top } : { answer: "That isn\u2019t on my map. I only know short facts about his studies, wins, skills and jobs. Email him the rest.", sql: null, head: "Not on my map", id: -1, top };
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
var esc = (s) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
function initDemos({ st: st2, S: S2, say: speak, rub: rub2, room, height, url, wake, act: move2 }) {
  const spots2 = [], T2 = () => st2.clock, spot = (o) => spots2.push({ ...o, key: o.at + spots2.length }), here2 = (box) => CHAPTERS[Math.round(st2.s)].id === box.closest(".ch").id, act = (box, ...a) => {
    if (here2(box)) move2(...a);
  };
  const say2 = (box, text) => {
    $(".say", box).textContent = text;
  }, after = (box, ms, fn) => {
    clearTimeout(box.wait);
    box.wait = setTimeout(fn, ms);
  };
  const plays = {}, used = /* @__PURE__ */ new Set(), see = (el) => requestAnimationFrame(() => {
    const low = el.getBoundingClientRect().bottom - innerHeight + 14;
    if (low > 0) scrollBy({ top: low + 20, behavior: st2.paused ? "instant" : "smooth" });
  }), mine = (id, box) => {
    used.add(id);
    const o = $(".say", box);
    if (o) {
      o.setAttribute("aria-live", "polite");
      see(o);
    }
  };
  const auto = (id) => {
    const p = plays[id];
    if (!p || used.has(id)) return;
    const o = $(".say", p.box);
    o?.setAttribute("aria-live", "off");
    setTimeout(() => o?.setAttribute("aria-live", "polite"), 7e3);
    p.run();
  };
  for (let i = 0; i < 3; i++) spot({ at: "beach", p: () => {
    const x = [-0.9, 2.5, -0.2][i] + Math.sin(T2() * 0.5 + i * 2.1) * 0.7, z = [-5.4, -9.9, -12.2][i];
    return [x, height("beach", x, z) + 0.4, z];
  }, r: 0.75, tip: "Tip it over", run: () => {
    if (T2() - (S2.down[i] ?? -99) < 9) return;
    S2.down[i] = T2();
    S2.kills++;
    move2("cheer", 0.9);
  } });
  {
    const box = $("#d-sic"), src = $("#asm"), out = $("output", box);
    let shown = 99, coded = 99;
    const draw = () => {
      const r = assemble(src.value), at2 = src.value.slice(0, src.selectionStart ?? 0).split("\n").length - 1;
      out.innerHTML = r.lines.map((l, i) => {
        const a = i < shown ? l.addr ?? "" : "", c = i < coded ? l.err ? `<i>${esc(l.err)}</i>` : `<b>${l.code ?? ""}</b>` : "";
        return `${document.activeElement === src && i === at2 ? '<span class="on">' : "<span>"}${a.padEnd(6)}${c || " "}</span>`;
      }).join("\n");
      return r;
    };
    const light = (r) => {
      const at2 = src.value.slice(0, src.selectionStart ?? 0).split("\n").length - 1, l = r.lines[at2];
      if (l?.reg) {
        S2.reg = l.reg;
        S2.regAt = T2();
        wake(3);
      }
    };
    src.addEventListener("input", () => {
      used.add("machine");
      shown = coded = 99;
      clearInterval(box.tick);
      light(draw());
    });
    for (const e of ["keyup", "click", "focus", "blur"]) src.addEventListener(e, () => {
      shown = coded = 99;
      clearInterval(box.tick);
      light(draw());
    });
    draw();
    plays.machine = { box, run: () => {
      shown = coded = 0;
      const n = src.value.split("\n").length;
      clearInterval(box.tick);
      box.tick = setInterval(() => {
        if (shown < n) shown++;
        else if (coded < n) {
          const l = assemble(src.value).lines[coded++];
          if (l?.reg) {
            S2.reg = l.reg;
            S2.regAt = T2();
          }
        } else clearInterval(box.tick);
        draw();
        wake(1);
      }, 260);
    } };
  }
  {
    const box = $("#d-sky"), input = $("#title"), list = $("#titles"), out = $(".say", box);
    let turn2 = 0;
    const get = () => load(url("assets/data/anime.txt")).then((d) => {
      if (!list.children.length) list.append(...d.list.slice(0, 160).map((a) => {
        const o = document.createElement("option");
        o.value = a.title;
        return o;
      }));
      return d;
    });
    const run = async (q, self) => {
      if (!self) mine("stars", box);
      try {
        await get();
      } catch {
        say2(box, "The list did not load. Try again in a moment.");
        return;
      }
      const a = find(q);
      if (!a) {
        say2(box, "Not among the 2,400 loaded here. Try its Japanese title.");
        return;
      }
      const near = alike(a), ul = document.createElement("ul");
      ul.className = "sky";
      ul.append(...near.map((b) => {
        const li = document.createElement("li");
        for (const t of [b.title, b.score]) {
          const s = document.createElement("span");
          s.textContent = t;
          li.append(s);
        }
        return li;
      }));
      out.replaceChildren(`If you liked ${a.title}:`, ul);
      const n = room("stars")?.spots?.stars?.length ?? 12, base = a.rank * 7 % n, cut = (s) => s.length > 26 ? s.slice(0, 25).trimEnd() + "\u2026" : s;
      S2.sky = { pick: [base, 1, 2, 3, 4, 5].map((k, i) => i ? (base + k * 5 - (k > 2 ? 1 : 0)) % n : base).filter((v, i, all) => all.indexOf(v) === i), names: [cut(a.title), ...near.map((b) => cut(b.title))] };
      S2.skyAt = T2();
      wake(6);
      act(box, "cheer", 1);
    };
    plays.stars = { box, run: () => run(input.placeholder, true) };
    box.addEventListener("submit", (e) => {
      e.preventDefault();
      run(input.value.trim() || input.placeholder);
    });
    input.addEventListener("focus", get, { once: true });
    const Q = ["Haikyuu!!", "Kimi no Na wa.", "Death Note", "Cowboy Bebop"];
    for (let i = 0; i < 12; i++) spot({ at: "stars", p: () => room("stars")?.spots?.stars?.[i], r: 0.5, tip: "Pick another", run: () => {
      input.value = Q[turn2++ % Q.length];
      run(input.value);
    } });
  }
  {
    const next = () => {
      S2.cham++;
      S2.chamAt = T2();
      wake(1.5);
    };
    setInterval(() => {
      if (Math.round(st2.s) === 5 && !st2.paused && T2() - S2.chamAt > 3.2) next();
    }, 400);
    spot({ at: "swamp", p: () => room("swamp")?.spots?.cham, r: 1.5, tip: "Try another colour", run: next });
  }
  {
    const rows = $$("#d-flags li");
    S2.flagText = rows.map((r) => r.dataset.tip);
    const ORDER = [1, 0, 2, 3, 5, 6, 4];
    let held = -1, tour = 0;
    const light = (i) => {
      S2.flag = ORDER[i];
      rows.forEach((r, k) => r.classList.toggle("on", k === i));
    };
    S2.flagText = ORDER.reduce((o, f, i) => {
      o[f] = rows[i].dataset.tip;
      return o;
    }, []);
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
    ORDER.forEach((f, i) => spot({ at: "ridge", p: () => room("ridge")?.spots?.flags?.[f], r: 1, over: (on) => {
      held = on ? i : -1;
      if (on) light(i);
      wake(1.5);
    } }));
    plays.ridge = { box: $("#d-flags"), run: () => {
      tour = T2();
    } };
    setInterval(() => {
      if (Math.abs(st2.s - 6) < 0.5) {
        if (held < 0) light(st2.paused ? 0 : Math.floor(Math.max(0, T2() - tour) / 2.2) % rows.length);
      } else rows.forEach((r) => r.classList.remove("on"));
    }, 150);
  }
  {
    const box = $("#d-pay"), P2 = S2.pay, n = { sent: 0, paid: 0, dup: 0 }, later = (sec, fn) => setTimeout(fn, sec * 1e3), show = () => {
      $("#p-sent").textContent = n.sent;
      $("#p-paid").textContent = n.paid;
      $("#p-dup").textContent = n.dup;
    };
    let any = false, again = 0;
    const flash = (t, k) => {
      P2.flashText = [t, k];
      clearTimeout(box.f);
      box.f = setTimeout(() => {
        P2.flashText = null;
      }, 1700);
    };
    const send = (dup, wait) => {
      if (P2.caps.length < 40) P2.caps.push({ t: T2() + wait, dup });
      later(wait, () => {
        n.sent++;
        show();
      });
      later(wait + 1.55, () => {
        if (dup) {
          n.dup++;
          flash("Seen it. Ignored", "bad");
        } else {
          n.paid++;
          flash("Paid \u20B9500", "good");
        }
        show();
      });
    };
    const run = (self) => {
      if (!self) mine("storm", box);
      any = true;
      again = 0;
      for (let k = 0; k < 5; k++) send(k > 0, k * 0.42);
      P2.flash = T2() + 0.35;
      wake(6);
      say2(box, "You pressed once. Lightning hits the line, so it is sent again, and again\u2026");
      act(box, "caught", 1.6);
      after(box, 3700, () => {
        say2(box, "Five arrived with the same key. One was paid, four were ignored.");
        act(box, "cheer", 1.1);
      });
    };
    const same = () => {
      if (!any) return run();
      mine("storm", box);
      send(true, 0);
      wake(4);
      again++;
      after(box, 60, () => say2(box, ["Same key as before. Already paid, so it is ignored.", "Still the same key. Still one payment.", "The robot counts beads. It remembers.", "Your thumb must be tired."][Math.min(3, again - 1)]));
    };
    plays.storm = { box, run: () => run(true) };
    $("[data-k=go]", box).addEventListener("click", () => run());
    $("[data-k=same]", box).addEventListener("click", same);
    spot({ at: "storm", p: () => room("storm")?.spots?.cable?.[0], r: 1.2, tip: "Send \u20B9500", run: () => run() });
  }
  {
    const box = $("#d-ask"), input = $("#ask"), sql = $(".sql", box), hash = (s, k) => {
      let h = 2166136261 ^ k;
      for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
      h ^= h >>> 13;
      h = Math.imul(h, 1540483477);
      return (h ^ h >>> 15) >>> 0;
    }, JUNK = ["tbl_cust_x2", "usr_mst_old", "tmp_2019_bak", "evt_log_v3", "mstr_dtl_new", "acct_hdr_2", "zz_do_not_use", "rpt_final_FINAL", "xref_17", "lkp_typ_cd"];
    const run = (q, self) => {
      const r = ask(q);
      if (!self) mine("jungle", box);
      if (!r) {
        say2(box, "Ask in a few words, like \u201Chis best project\u201D.");
        return;
      }
      const found = r.id !== -1, j = hash(q, 3), huts = [];
      for (let k = 0; huts.length < 3 && k < 50; k++) {
        const h = hash(q, k) % 19;
        if (!huts.includes(h)) huts.push(h);
      }
      const end = found ? hash(String(r.id), 9) % 19 : huts[0];
      const path = [...huts.filter((h) => h !== end).slice(0, 2), end];
      S2.ask = { huts: path, names: path.map((h, k) => k === path.length - 1 ? found ? r.sql.match(/FROM ([\w.]+)/)?.[1] ?? "found" : "0 rows" : JUNK[(j + k * 3) % 10]) };
      S2.askAt = T2();
      speak(r.head, 7);
      S2.sayAt = T2() + 1.3;
      wake(9);
      act(box, "cheer", 0.9);
      say2(box, (self ? `\u201C${q}\u201D ` : "") + r.answer);
      sql.hidden = !r.sql;
      sql.textContent = r.sql ? "Sample SQL: " + r.sql : "";
    };
    plays.jungle = { box, run: () => run(input.placeholder, true) };
    box.addEventListener("submit", (e) => {
      e.preventDefault();
      run(input.value.trim() || input.placeholder);
    });
    $$(".chips button", box).forEach((b) => b.addEventListener("click", () => {
      input.value = b.textContent;
      run(b.textContent);
    }));
    const Q = ["Has he won anything?", "What is his biggest project?", "Which languages does he know?", "What does he do with AI?"];
    let n = 0;
    for (let i = 0; i < 19; i++) spot({ at: "jungle", p: () => {
      const h = room("jungle")?.spots?.huts?.[i];
      return h && [h[0], h[1] + 0.4, h[2]];
    }, r: 0.6, tip: "Ask at this hut", run: () => {
      const q = Q[n++ % Q.length];
      input.value = q;
      run(q);
    } });
  }
  {
    const box = $("#d-push"), input = $("#line"), run = (self) => {
      const r = inspect(input.value);
      if (!self) mine("camp4", box);
      wake(5);
      say2(box, "WinSec is reading it\u2026");
      after(box, 900, () => {
        S2.gate = r.ok;
        S2.gateAt = T2();
        wake(4);
        say2(box, r.ok ? input.value.trim() ? "Clean. Off it goes." : "Nothing to push. Suspicious, but allowed." : `Stopped before the push. ${r.why}.`);
        act(box, r.ok ? "cheer" : "caught", 1.5);
      });
    };
    plays.camp4 = { box, run: () => run(true) };
    box.addEventListener("submit", (e) => {
      e.preventDefault();
      run();
    });
    $$(".chips button", box).forEach((b) => b.addEventListener("click", () => {
      input.value = b.dataset.l;
      run();
    }));
    const W2 = ["Finds the gaps in a spec", "Checks code before every push", "Explains a codebase", "Turns out checked PDFs"];
    W2.forEach((tip2, i) => spot({ at: "camp4", p: () => {
      const b = room("camp4")?.spots?.bots?.[i];
      return b && [b[0], b[1] + 0.5, b[2]];
    }, r: 0.85, tip: tip2, run: i === 1 ? () => run() : void 0 }));
  }
  const bee = watch();
  {
    const box = $("#d-odd"), num = $("#score"), bar = $(".meter i i", box), note = $("#trained");
    let model = null, shown = 0.4, mood = "", since2 = 0;
    const learn = () => {
      const need = Math.max(24, 160 - bee.own);
      model = train([...bee.rows, ...typical(need)], { trees: 64, sample: 64 });
      note.textContent = `A real Isolation Forest, trained just now in this tab on ${bee.own > 2 ? `${bee.own} of your moves and ${need} typical ones` : `${need} typical moves`}. Nothing is stored or sent.`;
    };
    plays.city = { box, run: () => {
      speak(shown > 0.6 ? "You move a little oddly." : "You move like a person. I checked.", 6);
      wake(6);
    } };
    setInterval(() => {
      if (document.hidden) return;
      const x = bee.tick(), on = Math.round(st2.s) === 12;
      if (on && !model) learn();
      if (!on) {
        model = null;
        S2.odd = 0.4;
        return;
      }
      const v = score(model, x);
      shown += (v - shown) * 0.3;
      S2.odd = shown;
      num.textContent = shown.toFixed(2);
      bar.style.transform = `scaleX(${shown.toFixed(3)})`;
      const m = shown > 0.62 ? "odd" : shown > 0.54 ? "jumpy" : "calm";
      if (m !== mood && performance.now() - since2 > 900) {
        mood = m;
        since2 = performance.now();
        box.classList.toggle("odd", m === "odd");
        say2(box, { calm: "Moving like a person so far.", jumpy: "A little jumpy. One ear is up.", odd: "People don\u2019t usually move like that. It noticed." }[m]);
      }
    }, 100);
  }
  {
    const box = $("#d-draw");
    $("button", box).addEventListener("click", rub2);
    plays.edge = { box, run: () => {
      speak("What should I learn next?", 12);
      wake(8);
    } };
  }
  return { spots: spots2, auto, enter(id) {
    if (id === "camp") speak("Come on, it\u2019s this way.", 60);
    else if (st2.s && !["jungle", "city", "edge"].includes(id)) S2.say = null;
    if (id === "stars") load(url("assets/data/anime.txt")).catch(() => {
    });
  } };
}

// src/app.js
var root = document.documentElement;
var $2 = (q, e = document) => e.querySelector(q);
var $$2 = (q, e = document) => [...e.querySelectorAll(q)];
var query = new URLSearchParams(location.search);
var cv = $2("#stage");
var secs = $$2(".ch");
var panels = secs.map((s) => $2(".panel", s));
var links = $$2(".trail a");
var wide = matchMedia("(min-width: 900px)");
var calm = matchMedia("(prefers-reduced-motion: reduce)");
var N = CHAPTERS.length;
var LAST = N - 1;
var PAL = CHAPTERS.map((c) => hexRgb(c.bg));
var idOf = (i) => CHAPTERS[i].id;
var HOLD = [0.25, 0.5, 0.5, 0.45, 0.5, 0.45, 0.7, 0.4, 0.45, 0.45, 0.5, 0.5, 0.45, 0.5];
var STAND = { camp: 7.5, beach: 8.9, machine: 8.4, hands: 8.4, stars: 8.6, swamp: 7.6, ridge: 8.4, river: 5.3, canyon: 4.3, storm: 7.8, jungle: 7.2, camp4: 6.7, city: 6.4, edge: 4.6 };
var BOT = { camp: [-1.3, 0.55], beach: [-1.35, 0.5], machine: [0.95, 0.35], hands: [-0.95, 0.35], stars: [-1, 0.3], swamp: [-1, 0.35], ridge: [-0.95, 0.3], river: [-1, 0.35], canyon: [-0.95, 0.1], storm: [0.95, 0.4], jungle: [-0.95, 0.3], camp4: [0.95, 0.4], city: [-0.95, 0.3], edge: [-1, 0.2] };
var GAIN = [, "a heartbeat", "instructions", "an eye", "taste", "a new coat", "a scarf", "a strong back", "hands", "a memory", "a voice", "friends", "a sixth sense"];
var st = { paused: calm.matches, clock: 0, wake: 0, s: 0, g: STAND.camp, i: 0, q: 0, react: null, hot: null };
var ptr = { x: 0, y: 0, on: false, seen: -9 };
var view = { span: 16, sx: 0.3, sy: 0, x: 0, z: 9.2, pitch: 0.7, yaw: -0.24 };
var E = null;
var vw = 1;
var vh = 1;
var cw = 1;
var ch = 1;
var cx = 0;
var dpr = 1;
var quality = 1;
var stops = [];
var cam = null;
var mail = ["aryanshrivastav603", "gmail.com"].join("@");
for (const a of $$2("[data-mail]")) a.href = "mailto:" + mail + "?subject=" + encodeURIComponent("I walked your map");
function measure() {
  vh = innerHeight;
  const desk = wide.matches;
  vw = root.clientWidth;
  cw = cv.clientWidth || vw;
  ch = cv.clientHeight || vh;
  cx = cv.getBoundingClientRect().left;
  dpr = Math.min(devicePixelRatio || 1, 2) * quality;
  E.size(Math.round(cw * dpr), Math.round(ch * dpr));
  const at_ = (x, w, y = 0) => project(E.vp, x, y, -w, cw, ch);
  if (desk) {
    view.span = 16;
    view.sx = 0.3;
    const left = panels[1].getBoundingClientRect().right + 30 - cx, right = vw - 22 - cx;
    view.yaw = -0.24;
    view.pitch = 0.64;
    view.x = 0;
    view.z = 9.4;
    view.sy = 0;
    for (let n = 0; n < 6; n++) {
      E.aim(camera(0, view));
      const a = Math.min(at_(-W / 2, 9)[0], at_(-W / 2, 4)[0]), b = Math.max(at_(5.4, 5)[0], at_(5.4, 9)[0]), k = (b - a) / (right - left);
      view.span = clamp(view.span * k, 13.5, 30);
      E.aim(camera(0, view));
      const c = (Math.min(at_(-W / 2, 9)[0], at_(-W / 2, 4)[0]) + Math.max(at_(5.4, 5)[0], at_(5.4, 9)[0])) / 2;
      view.sx = clamp(view.sx + ((left + right) / 2 - c) / cw * 2, -0.2, 0.9);
    }
    view.sx += 0.02;
    for (let n = 0; n < 4; n++) {
      E.aim(camera(0, view));
      view.sy = clamp(view.sy + (at_(-W / 2 + 1, 0.55)[1] - (ch - 16)) / ch * 2, -0.6, 0.6);
    }
    view.span = Math.max(view.span, ch / 92) * 1.07;
  } else {
    view.yaw = -0.16;
    view.pitch = 0.76;
    view.x = 0;
    view.sx = 0;
    view.sy = 0;
    view.span = 16;
    const pad = 6;
    for (let n = 0; n < 5; n++) {
      E.aim(camera(0, view));
      const a = at_(-5.7, 6)[0], b = at_(5.7, 6)[0];
      view.span = Math.max(13, view.span * ((b - a) / (cw - pad * 2)));
      E.aim(camera(0, view));
      view.sx += (cw / 2 - (at_(-5.7, 6)[0] + at_(5.7, 6)[0]) / 2) / cw * 2;
      view.sy = clamp(view.sy + (ch * 0.65 - at_(0, 7.4)[1]) / ch * -2, -0.5, 0.5);
    }
  }
  const Y = scrollY;
  if (desk) {
    const top = 74, low = 22, gap = Math.round(vh * 0.3);
    let y = 0;
    stops = panels.map((p, i) => {
      const h = p.offsetHeight, fits = h <= vh - top - low, t = fits ? Math.max(top, (vh - h) / 2 + 14) : vh - low - h, up = i ? gap + Math.max(0, top - 20) : Math.max(t, top), down = i === LAST ? Math.max(60, vh * 0.28) : gap, hold = HOLD[i] * vh, H = Math.round(up + h + hold + down), sec = secs[i];
      sec.style.height = H + "px";
      p.style.marginTop = Math.round(up) + "px";
      p.style.marginBottom = Math.round(down) + "px";
      p.style.setProperty("--t", Math.round(t) + "px");
      const o = { in: Math.max(0, y + up - Math.max(t, top)), out: y + H - down - h - t };
      y += H;
      return o;
    });
  } else {
    panels.forEach((p, i) => {
      p.style.marginTop = p.style.marginBottom = secs[i].style.height = "";
    });
    const tops = secs.map((e) => e.getBoundingClientRect().top + Y);
    stops = tops.map((t, i) => ({ in: i ? t - (ch < vh ? ch + (vh - ch) * 0.08 : vh * 0.3) : 0, out: i < LAST ? tops[i + 1] - vh * 0.93 : t + secs[LAST].offsetHeight - vh }));
    stops[LAST].out = Math.min(stops[LAST].out, stops[LAST].in + vh * 0.55);
    stops.forEach((q, i) => {
      if (q.out < q.in + 40) q.out = q.in + 40;
      if (i && q.in < stops[i - 1].out + 60) q.in = stops[i - 1].out + 60;
    });
  }
}
function locate(y) {
  let i = 0;
  while (i < LAST && y >= stops[i + 1].in) i++;
  const a = stops[i], b = stops[i + 1];
  if (y <= a.out || !b) return { s: i, i, q: clamp((y - a.in) / (a.out - a.in)), f: 0 };
  const f = clamp((y - a.out) / Math.max(1, b.in - a.out));
  return { s: i + f, i, q: 1, f };
}
var place = ([i, q, f]) => f && i < LAST ? mix(stops[i].out, stops[i + 1].in, f) : mix(stops[i].in, stops[i].out, q);
var reading = () => {
  let i = 0;
  secs.forEach((e, k) => {
    if (e.getBoundingClientRect().top <= innerHeight * 0.5) i = k;
  });
  return i;
};
var anchor = () => {
  try {
    return location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
  } catch {
    return null;
  }
};
var stop = (i, q) => i * L + STAND[idOf(i)] + (q - 0.5) * 0.7;
var trailOf = (i) => E?.rooms[idOf(i)]?.h.trail;
function walk2(g) {
  const i = clamp(Math.floor(g / L), 0, LAST), w = g - i * L, t = trailOf(i);
  if (!t) return [4, 0, -g];
  let k = 0;
  while (k < t.length - 2 && -t[k + 1][2] < w) k++;
  const a = t[k], b = t[k + 1], u = clamp((w + a[2]) / (a[2] - b[2] || 1));
  return [mix(a[0], b[0], u), mix(a[1], b[1], u), -g];
}
var heightAt = (i, x, z) => {
  const l = E?.rooms[idOf(i)]?.h.lv;
  if (!l) return 0;
  const a = clamp(Math.floor((x / W + 0.5) * l.x), 0, l.x - 1), b = clamp(Math.floor(-z / L * l.w), 0, l.w - 1);
  return parseInt(l.s[b * l.x + a], 36) * T;
};
var played = /* @__PURE__ */ new Set();
var learned = /* @__PURE__ */ new Map();
var beat = 1 / 60;
var fine = 0;
var tries = 0;
var since = 0;
var open = 9;
var last = 0;
var drawn = 0;
var slow = 0;
var lastY = 0;
var busy = 0;
var dirty = true;
var here = -1;
var look = [0, 0];
var tx = 0;
var ty = 0;
var busyName = false;
var me = { yaw: 0.2, step: 0, v: 0, go: 0, hop: 0, y: 0 };
var bot = { x: 0, z: 0, yaw: 0.2, step: 0, k: 0, y: 0, born: 0 };
var dot = { x: 0.3, z: -7, hx: 0, hz: -7 };
var pen = { u: 0, at: 0, own: false, me: 0 };
var poke = () => {
  busy = performance.now() + 5e3;
  dirty = true;
};
var turn = (a, b, k, dt) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * (1 - Math.exp(-k * dt));
};
function frame(now) {
  if (!E) return;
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
  if (now > busy && (now - drawn < 30 || now > busy + 6e4)) return;
  if (awake) st.clock += dt;
  const T0 = st.clock, P2 = locate(y);
  last = now;
  drawn = now;
  dirty = false;
  const goalS = st.paused ? P2.f < 0.5 ? P2.i : P2.i + 1 : P2.s, goalG = st.paused ? stop(goalS, 0.5) : P2.f ? mix(stop(P2.i, 1), stop(P2.i + 1, 0), P2.f) : stop(P2.i, P2.q), was = st.g;
  if (st.paused || Math.abs(goalG - st.g) > L * 2.5) {
    st.s = goalS;
    st.g = goalG;
  } else {
    st.s = Math.abs(goalS - st.s) < 4e-4 ? goalS : damp(st.s, goalS, 9, dt);
    st.g = Math.abs(goalG - st.g) < 2e-3 ? goalG : damp(st.g, goalG, 9, dt);
    if (st.g !== goalG) dirty = true;
  }
  st.i = P2.i;
  st.q = st.paused && P2.f >= 0.5 ? 0 : P2.q;
  const s = st.s, near = clamp(Math.round(s), 0, LAST), id = idOf(near), rest = Math.abs(s - near) < 0.05;
  if (!rest) since = T0;
  const stay = st.paused ? 9 : T0 - since;
  if (near !== here) arrive(near);
  if (rest && !st.paused && stay > 0.9 && open > 1 && !played.has(near)) {
    played.add(near);
    demos.auto(id);
  }
  if (open < 1) open = st.paused ? 9 : open + dt / 2.6 * (st.s > 0.03 ? 6 : 1);
  const op = open < 1 ? 1 - (1 - smooth(0, 1, open)) ** 1.6 : 1;
  if (!wide.matches || cw < vw) {
    const i = clamp(Math.floor(s), 0, LAST), f = smooth(0.35, 0.65, s - i), a = PAL[i], b = PAL[Math.min(LAST, i + 1)];
    cv.style.backgroundColor = `rgb(${a.map((v, k) => Math.round(mix(v, b[k], f) * 255)).join(" ")})`;
  }
  {
    const r = panels[near].getBoundingClientRect(), under = wide.matches && r.top < 66 && r.bottom > 0 || P2.f > 0.02 && P2.f < 0.98;
    if (busyName !== under) {
      busyName = under;
      root.classList.toggle("going", under);
    }
  }
  const seen = now / 1e3 - ptr.seen, V = { ...view };
  tx = damp(tx, ptr.x, 14, dt);
  ty = damp(ty, ptr.y, 14, dt);
  if (!st.paused) {
    V.yaw += Math.sin(T0 * 0.21) * 0.012;
    V.pitch += Math.sin(T0 * 0.29) * 6e-3;
    if (ptr.on) {
      V.yaw += (tx / vw - 0.5) * -0.05;
      V.pitch += (ty / vh - 0.5) * 0.03;
    }
  }
  const cs = s + (rest || P2.f ? 0 : 0) + (P2.f ? 0 : (st.q - 0.5) * 0.02);
  cam = camera(cs, V);
  E.aim(cam);
  const wd = world(s, N, -(st.g + 0.2), op), R = wd.roll, rl = roll(s, N, op), up = (z) => riseAt(R, z);
  E.begin();
  const z0 = Math.min(6, -(s * L) + 12), z1 = rl.z;
  E.glow(trs(0.55, -0.35, (z0 + z1) / 2, -Math.PI / 2, 0, 0, W / 2 + 1, Math.max(0.1, (z0 - z1) / 2 + 0.4), 1), [0, 0, 0], 1, 3, 0.15, 0.02, 0.33);
  E.flushFx();
  const lo = Math.max(0, Math.floor(s) - 1), hi = Math.min(LAST, Math.floor(s) + 2);
  for (let i = lo; i <= hi; i++) if (at(i) > rl.z) E.land(idOf(i), at(i), wd, [W, L]);
  E.glow(trs(0.25, 0.015, rl.z + rl.r * 1.1, -Math.PI / 2, 0, 0, W / 2, rl.r * 1.5, 1), [0.1, 0.14, 0.3], 1, 3, 0.08, 0.9, 0.34);
  E.put("roll", trs(0, rl.r, rl.z, -rl.z / rl.r, 0, 0, W, rl.r, rl.r));
  E.flush(id, true);
  const dg = st.g - was, speed = Math.abs(dg) / dt;
  me.v = damp(me.v, speed, 10, dt);
  let p, head;
  const edge = near === LAST && rest && S.line.length > 1;
  if (edge) {
    const n2 = S.line.length - 1, goal = Math.max(0, n2 - 4);
    pen.me = Math.min(goal, pen.me + dt * 7.5);
    const i = Math.floor(pen.me), f = pen.me - i, a = S.line[i], b = S.line[Math.min(n2, i + 1)];
    p = [mix(a[0], b[0], f), 0, mix(a[1], b[1], f) + at(LAST)];
    head = Math.atan2(b[0] - a[0], b[1] - a[1]);
    me.v = pen.me < goal - 0.05 ? 3 : 0;
    me.step += me.v * dt * 3.2;
  } else {
    pen.me = 0;
    p = walk2(st.g);
    const a = walk2(st.g + 0.25), b = walk2(st.g - 0.25);
    head = Math.atan2(a[0] - b[0], a[2] - b[2]) + (dg < 0 ? Math.PI : 0);
    me.step += Math.min(speed, 9) * dt * 3;
  }
  me.go = damp(me.go, me.v > 0.35 ? 1 : 0, 9, dt);
  const px = p[0], pz = p[2], fig = 0.74, dip = up(pz) * (open < 1 ? backOut(clamp((open - 0.62) / 0.3)) : 1), scr = project(E.vp, px, p[1] + 1, pz, cw, ch);
  const aim = ptr.on && seen < 20 ? [clamp((tx - cx - scr[0]) / (vw * 0.2), -1, 1), clamp((scr[1] - ty) / (ch * 0.3), -1, 1)] : [-0.5, 0.1];
  look = [damp(look[0], aim[0], 7, dt), damp(look[1], aim[1], 7, dt)];
  me.yaw = turn(me.yaw, me.go > 0.5 ? head : V.yaw + 0.1 + look[0] * 0.55, me.go > 0.5 ? 12 : 6, dt);
  me.y = Math.abs(p[1] - me.y) > 3 ? p[1] : damp(me.y, p[1], 22, dt);
  const R0 = st.react && T0 < st.react.until ? st.react : null, rk = R0 ? smooth(0, 0.16, T0 - R0.at) * (1 - smooth(-0.3, 0, T0 - R0.until)) : 0;
  let pose = stride(blend("stand", "stand", 0), me.step, me.go), hop = me.go * Math.abs(Math.sin(me.step)) * 0.07;
  if (near === 1 && rest && !st.paused) {
    let j = 0;
    for (let i = 0; i < 3; i++) {
      const b = (T0 + i * 1.03) % 3.1 / 1.15;
      if (T0 - (S.down[i] ?? -99) > 9 && b > 0.5 && b < 1) j = Math.max(j, Math.sin((b - 0.5) * 2 * Math.PI));
    }
    hop += j * 0.75;
    pose = blend(pose, "cheer", j * 0.8);
  }
  if (rk) pose = blend(pose, R0.pose, rk);
  me.hop = hop;
  if (dip > 0.03) {
    shade(px, me.y * up(pz), pz, 0.5, 0.5 * (1 - Math.min(0.6, hop)));
    aryan(E, { x: px, y: me.y * up(pz) + 0.81 * dip + hop, z: pz, yaw: me.yaw, pose, t: st.paused && !awake ? 1 : T0, look, s: fig * Math.max(0.05, dip), pack: near >= 7 || near === 0 && s < 0.45, still: st.paused && !awake });
  }
  const f0 = s < 1 ? s : 1, passed = s > near + 0.12, got = learned.has(near) || passed;
  if (near > 0 && rest && !learned.has(near) && (stay > 1.5 || st.paused)) {
    learned.set(near, T0);
    bot.born = T0;
    if (!st.paused) poke();
  }
  const n = near === 0 ? Math.round(mix(12, 0, smooth(0.08, 0.5, f0))) : got ? Math.min(12, near) : near - 1, lies = near <= 1 && n < 1 && s > 0.3, off = BOT[id];
  {
    let bx, bz;
    if (edge) {
      const i = Math.max(0, pen.me - 4.2), k = Math.floor(i), a = S.line[k], b = S.line[Math.min(S.line.length - 1, k + 1)];
      bx = mix(a[0], b[0], i - k);
      bz = mix(a[1], b[1], i - k) + at(LAST);
      if (pen.me < 1) {
        bx = px + off[0];
        bz = pz + off[1];
      }
    } else if (lies) {
      bx = walk2(L + STAND.beach)[0] + off[0];
      bz = -(L + STAND.beach) + off[1];
    } else {
      const b = walk2(st.g - 1.25), k = me.go;
      bx = mix(px + off[0], b[0] - 0.15, k);
      bz = mix(pz + off[1], b[2], k);
    }
    const far = Math.hypot(bx - bot.x, bz - bot.z) > 7;
    const ox = bot.x, oz = bot.z;
    bot.x = far || st.paused ? bx : damp(bot.x, bx, 9, dt);
    bot.z = far || st.paused ? bz : damp(bot.z, bz, 9, dt);
    const v = far ? 0 : Math.hypot(bot.x - ox, bot.z - oz) / dt;
    bot.k = damp(bot.k, v > 0.4 ? 1 : 0, 9, dt);
    bot.step += Math.min(v, 9) * dt * 4.2;
    const bi = clamp(Math.floor(-bot.z / L), 0, LAST), hy = Math.max(heightAt(bi, bot.x, bot.z - at(bi)), Math.abs(bot.z - pz) < 1.6 && id === "canyon" ? p[1] : 0);
    bot.y = Math.abs(hy - bot.y) > 3 ? hy : damp(bot.y, hy, 16, dt);
    bot.yaw = turn(bot.yaw, bot.k > 0.5 ? Math.atan2(bot.x - ox, bot.z - oz) : V.yaw - 0.15 + (n >= 3 ? look[0] * 0.35 : 0), 8, dt);
    const pop = T0 - bot.born, jump = pop < 0.7 ? Math.sin(clamp(pop / 0.7) * Math.PI) * 0.55 : 0, u = up(bot.z) * (open < 1 ? backOut(clamp((open - 0.74) / 0.24)) : 1), day = CHAPTERS[near].id, paint = near >= 5 && n >= 5 ? hexLin(PAINT[day]) : VERMILION;
    bot.paint = (bot.paint ?? paint).map((c, i) => st.paused ? paint[i] : damp(c, paint[i], 5, dt));
    if (u > 0.03) {
      shade(bot.x, bot.y * up(bot.z), bot.z, 0.46, 0.5);
      robot(E, { x: bot.x, y: bot.y * up(bot.z) + jump, z: bot.z, yaw: bot.yaw, s: 0.9 * u * (pop < 0.5 ? 1 + 0.18 * Math.sin(pop / 0.5 * Math.PI) : 1), t: T0, n, k: bot.k, step: bot.step, look: n >= 3 ? dotLook(dt) : [0.1, 0], paint: bot.paint, talk: T0 - S.sayAt < 2.4 ? 1 : 0, arms: rk && n >= 8 ? [[-0.5, 0.45, 0.3], [0.5, 0.45, 0.3]] : near === 0 && rest ? [[-0.56, -0.24, 0.14], [0.62, 0.42 + Math.sin(T0 * 6) * 0.08, 0.2]] : void 0 });
    }
    if (pop > 0 && pop < 0.9) E.glow(trs(bot.x, bot.y * up(bot.z) + 0.05, bot.z, -Math.PI / 2, 0, 0, 0.4 + pop * 1.8, 0.4 + pop * 1.8, 1), [1, 0.78, 0.25], 0, 2, 0.72, 0.2, 0.9 * (1 - pop / 0.9));
  }
  E.flush(id);
  S.tags.length = 0;
  for (let i = Math.max(0, near - 1); i <= Math.min(LAST, near + 1); i++) {
    const c = idOf(i);
    if (!E.rooms[c] || !LIFE[c] || at(i) < rl.z || Math.abs(i - s) > 0.9) continue;
    const K = painter(E, R);
    K.set(i);
    LIFE[c](K, { E, t: T0, main: i === near && rest && open > 1, stay, him: [px, me.y, pz - at(i)], hop, spots: E.rooms[c].h.spots, y: (x, z) => heightAt(i, x, z), walk: (w) => {
      const q = walk2(i * L + w);
      return [q[0], q[1], -w];
    }, dot: c === "hands" && i === near ? pointer(i, dt) : null }, E);
    E.flush(c);
  }
  if (near === LAST && rest) sketch(dt, stay);
  if (near > 0 && T0 - bot.born < 3.4 && learned.get(near) === bot.born && GAIN[near]) S.tags.push({ p: [bot.x, bot.y * up(bot.z) + 1.75, bot.z], text: "+ " + GAIN[near], kind: "good" });
  if (s > 0.2 && s < 0.62) S.tags.push({ p: [px, me.y + 2.1, pz], text: "Back to 2022" });
  E.flushFx();
  hover(now);
  labels(near, up, T0);
  if (now < busy && dt < 0.05) {
    slow = slow * 0.96 + (dt > Math.max(beat, 1 / 60) * 1.4 ? 0.04 : 0);
    fine = slow < 0.08 ? fine + dt : 0;
    if (slow > 0.6 && quality > 0.5) sharpen(quality * 0.8);
    else if (fine > 8 && quality < 1 && tries < 2) {
      tries++;
      sharpen(Math.min(1, quality * 1.25));
    }
  }
}
var shade = (x, y, z, r, k) => E.glow(trs(x + r * 0.22, y + 0.03, z, -Math.PI / 2, 0, 0, r, r * 0.8, 1), [0.02, 0.02, 0.07], 1, 0, 0.1, 0, k);
var eyeAt = [0, 0];
function dotLook(dt) {
  const b = project(E.vp, bot.x, bot.y + 1, bot.z, cw, ch), g = ptr.on ? [clamp((ptr.x - cx - b[0]) / (vw * 0.16), -1, 1), clamp((b[1] - ptr.y) / (ch * 0.26), -1, 1)] : [Math.sin(st.clock * 0.6) * 0.6, 0.1], k = 1 - (6 / 7) ** (dt * 60);
  eyeAt[0] += (g[0] - eyeAt[0]) * k;
  eyeAt[1] += (g[1] - eyeAt[1]) * k;
  return eyeAt;
}
function pointer(i, dt) {
  const g = ptr.on && !ptr.blocked && performance.now() / 1e3 - ptr.seen < 6 ? ground(cam, ptr.x - cx, ptr.y, cw, ch, 4 * T) : null, a = st.clock * 0.8;
  dot.hx = g ? clamp(g[0], -5, 5) : 0.6 + Math.sin(a) * 2.6;
  dot.hz = g ? clamp(g[1] - at(i), -9.6, -2.8) : -6 + Math.sin(a * 1.7) * 1.7;
  const k = 1 - (6 / 7) ** (dt * 60);
  dot.x += (dot.hx - dot.x) * k;
  dot.z += (dot.hz - dot.z) * k;
  return dot;
}
var START = [0.6, -4.9];
var rub = () => {
  S.line = [[...START, st.clock]];
  pen.me = 0;
  pen.u = 0;
  pen.own = true;
  poke();
};
function sketch(dt, stay) {
  if (!S.line.length) {
    S.line = [[...START, st.clock]];
    pen.u = 0;
    pen.own = false;
  }
  const e = S.line[S.line.length - 1];
  let to = null;
  const live = ptr.on && !ptr.blocked && performance.now() / 1e3 - ptr.seen < 0.5 ? ground(cam, ptr.x - cx, ptr.y, cw, ch, 0) : null;
  if (live && Math.abs(live[0]) < 6 && live[1] - at(LAST) < -2.2 && live[1] - at(LAST) > -16) {
    to = [live[0], live[1] - at(LAST)];
    pen.own = true;
  } else if (!pen.own && stay > 0.8 && pen.u < 1) {
    pen.u = Math.min(1, pen.u + dt / 6);
    to = [0.6 + 4.2 * Math.sin(pen.u * 5.6) * (1 - pen.u * 0.3), -4.9 - pen.u * 6.6];
  }
  if (st.paused) return;
  if (to) {
    let n = 0, [x, z] = e;
    while (n++ < 3) {
      const d = Math.hypot(to[0] - x, to[1] - z);
      if (d < 0.26) break;
      x += (to[0] - x) / d * 0.24;
      z += (to[1] - z) / d * 0.24;
      S.line.push([x, z, st.clock]);
    }
    while (S.line.length > 330) {
      S.line.shift();
      pen.me = Math.max(0, pen.me - 1);
    }
    poke();
  }
}
function sharpen(q) {
  quality = q;
  slow = fine = 0;
  dpr = Math.min(devicePixelRatio || 1, 2) * quality;
  E.size(Math.round(cw * dpr), Math.round(ch * dpr));
}
function arrive(i) {
  here = i;
  st.react = null;
  links.forEach((a, k) => k === i ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));
  $2("meta[name=theme-color]").content = CHAPTERS[i].bg;
  cv.style.touchAction = i === LAST ? "none" : "";
  demos.enter(idOf(i));
  poke();
}
var tags = $2("#tags");
var bubble = $2("#bubble");
var pool = [];
function labels(near, up, T0) {
  const px = ch / view.span, kept = [], pins = px > 34 ? S.tags : S.tags.filter((p) => p.kind || !kept.push(p) || kept.length < 3);
  pins.forEach((p, i) => {
    const el = pool[i] ??= tags.appendChild(document.createElement("span")), q = project(E.vp, ...p.p, cw, ch), w = el.offsetWidth / 2 + 6, x = clamp(q[0] + cx, cx + w, cx + cw - w);
    if (el.textContent !== p.text) el.textContent = p.text;
    if (el.className !== p.kind) el.className = p.kind ?? "";
    el.hidden = q[1] < 0 || q[1] > ch;
    el.style.transform = `translate(${x.toFixed(1)}px, ${q[1].toFixed(1)}px) translate(-50%, -100%)`;
  });
  for (let i = pins.length; i < pool.length; i++) pool[i].hidden = true;
  const a = T0 - S.sayAt, on = S.say && a > 0 && a < (S.sayFor ?? 6) && open > 1;
  if (bubble.hidden === !!on) bubble.hidden = !on;
  if (on) {
    if (bubble.textContent !== S.say) bubble.textContent = S.say;
    const q = project(E.vp, bot.x, bot.y * up(bot.z) + 1.55, bot.z, cw, ch), k = st.paused ? 1 : backOut(clamp(a / 0.3)), w = bubble.offsetWidth;
    const left = BOT[idOf(near)][0] < 0;
    bubble.classList.toggle("left", left);
    bubble.style.transform = `translate(${clamp(left ? q[0] + cx - w + 34 : q[0] + cx - 32, cx + 8, cx + cw - w - 8).toFixed(1)}px, ${Math.max(q[1] - 10, bubble.offsetHeight + 62).toFixed(1)}px) translateY(-100%) scale(${k.toFixed(3)})`;
    bubble.style.transformOrigin = left ? "calc(100% - 28px) 100%" : "28px 100%";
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
        if (idOf(near) !== h.at) continue;
        const w = typeof h.p === "function" ? h.p() : h.p;
        if (!w) continue;
        const p = project(E.vp, w[0], w[1], w[2] + at(near), cw, ch), k = Math.hypot(p[0] + cx - ptr.x, p[1] - ptr.y) / (h.r * ch / view.span);
        if (k < d) {
          d = k;
          best = { ...h, sx: p[0] + cx, sy: p[1] };
        }
      }
    }
  }
  if (best?.key !== st.hot?.key) {
    st.hot?.over?.(false);
    best?.over?.(true);
    root.style.cursor = best?.run ? "pointer" : "";
  }
  st.hot = best;
  const tag = best?.tip ? best : null;
  if (tag && tip.textContent !== tag.tip) tip.textContent = tag.tip;
  if (tip.classList.contains("on") !== !!tag) tip.classList.toggle("on", !!tag);
  if (tag) tip.style.transform = `translate(${Math.round(clamp(tag.sx, cx + 90, cx + cw - 90))}px, ${Math.round(tag.sy - tag.r * ch / view.span)}px) translate(-50%, -110%)`;
}
var OFF = ".panel, .bar, .trail, footer";
var move = (e) => {
  ptr.x = e.clientX;
  ptr.y = e.clientY;
  if (!ptr.on) {
    tx = ptr.x;
    ty = ptr.y;
  }
  ptr.on = true;
  ptr.seen = performance.now() / 1e3;
  ptr.blocked = !!e.target.closest?.(OFF);
  poke();
};
addEventListener("pointermove", (e) => {
  if (e.pointerType !== "touch") move(e);
  else if (here === LAST && e.target === cv) {
    move(e);
    ptr.blocked = false;
  }
}, { passive: true });
addEventListener("pointerup", (e) => {
  if (e.pointerType === "touch") ptr.on = false;
});
root.addEventListener("pointerleave", () => {
  ptr.on = false;
  dirty = true;
});
addEventListener("click", (e) => {
  if (!E || e.target.closest(".panel, .bar, .trail, footer, a, button, input, textarea")) return;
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
var films = $$2(".film video");
var inView = /* @__PURE__ */ new Set();
var roll_ = () => films.forEach((v) => {
  if (inView.has(v) && !st.paused && !document.hidden) v.play?.().catch(() => {
  });
  else if (!v.pause.held) v.pause();
});
var setPaused = (p) => {
  st.paused = p;
  pause.dataset.paused = p;
  pause.setAttribute("aria-label", p ? "Play motion" : "Pause motion");
  $2("span", pause).textContent = p ? "Play" : "Pause";
  films.forEach((v) => {
    v.controls = p;
  });
  roll_();
  dirty = true;
};
pause.addEventListener("click", () => setPaused(!st.paused));
calm.addEventListener("change", () => setPaused(calm.matches));
if ("IntersectionObserver" in window) {
  const io = new IntersectionObserver((es) => {
    es.forEach((e) => e.isIntersecting ? inView.add(e.target) : inView.delete(e.target));
    roll_();
  }, { threshold: 0.35 });
  films.forEach((v) => io.observe(v));
}
document.addEventListener("visibilitychange", roll_);
$$2(".film .big").forEach((b) => b.addEventListener("click", () => {
  const v = $2("video", b.closest(".film"));
  (v.requestFullscreen ?? v.webkitEnterFullscreen)?.call(v)?.catch?.(() => {
  });
  v.play().catch(() => {
  });
}));
films.forEach((v) => v.addEventListener("click", () => v.paused ? v.play() : v.pause()));
setPaused(st.paused);
var trail = $2("#trail");
var menu = $2(".chapters");
var openMap = (o) => {
  trail.classList.toggle("open", o);
  menu.setAttribute("aria-expanded", o);
};
menu.addEventListener("click", () => openMap(!trail.classList.contains("open")));
trail.addEventListener("click", (e) => {
  if (e.target.closest("a")) {
    openMap(false);
    document.activeElement?.blur?.();
  }
});
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && trail.classList.contains("open")) {
    openMap(false);
    menu.focus();
  }
});
var say = (text, sec = 6) => {
  S.say = text;
  S.sayAt = st.clock;
  S.sayFor = sec;
};
var demos = initDemos({ st, S, say, rub, room: (id) => E?.rooms[id]?.h, height: (id, x, z) => heightAt(CHAPTERS.findIndex((c) => c.id === id), x, z), url: (f) => f + ("" ? "?v=" : ""), wake: (sec) => {
  st.wake = performance.now() + sec * 1e3;
  poke();
}, act: (pose, sec) => {
  st.react = { pose, at: st.clock, until: st.clock + sec };
} });
spots = demos.spots;
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
var mark = () => {
  const P2 = E && stops.length ? locate(scrollY) : { i: reading(), q: 0.2, f: 0 };
  try {
    history.replaceState({ ...history.state, at: [P2.i, P2.q, P2.f] }, "");
  } catch {
  }
};
var glide = () => {
  if (document.readyState === "complete") setTimeout(() => root.classList.add("glide"), 60);
  else addEventListener("load", glide, { once: true });
};
var go = (to) => {
  if (to && E) scrollTo({ top: place(to), behavior: "instant" });
  else (to ? secs[to[0]] : anchor())?.scrollIntoView({ behavior: "instant" });
};
document.addEventListener("click", (e) => {
  const a = e.target.closest?.('a[href^="#"]');
  if (!a) return;
  mark();
  const i = secs.findIndex((x) => "#" + x.id === a.getAttribute("href"));
  if (i < 0 || !E || !stops.length || !wide.matches) return;
  e.preventDefault();
  history.pushState({ at: [i, 0.12, 0] }, "", "#" + secs[i].id);
  scrollTo({ top: place([i, i ? 0.12 : 0, 0]), behavior: st.paused || Math.abs(i - st.s) > 2.5 ? "instant" : "smooth" });
  panels[i].tabIndex = -1;
  panels[i].focus({ preventScroll: true });
}, true);
var still = 0;
addEventListener("scroll", () => {
  clearTimeout(still);
  still = setTimeout(mark, 250);
}, { passive: true });
addEventListener("pagehide", mark);
addEventListener("popstate", (e) => go(e.state?.at));
function flat(why) {
  const to = root.classList.contains("live") ? [here, 0, 0] : scrollY > 40 ? null : history.state?.at;
  E = null;
  root.classList.remove("live");
  root.classList.add("flat");
  tip.classList.remove("on");
  bubble.hidden = true;
  pool.forEach((p) => {
    p.hidden = true;
  });
  panels.forEach((p, i) => {
    p.style.marginTop = p.style.marginBottom = secs[i].style.height = "";
  });
  if (query.has("debug")) console.warn("flat:", why);
  root.classList.remove("glide");
  if (to?.[0] || anchor()) go(to);
  glide();
  setInterval(() => {
    st.clock += 0.1;
    const i = reading();
    st.s = st.i = i;
    if (i !== here) arrive(i);
  }, 100);
}
async function start() {
  if (query.has("flat") || typeof DecompressionStream === "undefined") return flat("unsupported");
  dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = Math.round((cv.clientWidth || root.clientWidth) * dpr);
  cv.height = Math.round((cv.clientHeight || innerHeight) * dpr);
  try {
    E = createEngine(cv, query.has("gl"));
  } catch (e) {
    if (query.has("debug")) console.error(e);
    E = null;
  }
  if (!E) return flat("no webgl");
  cv.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    if (E) flat("context lost");
  });
  const v = "" ? "?v=" : "", load2 = (i) => E.room(idOf(i), "assets/world/", v), left = CHAPTERS.map((c, i) => i), wasAt = history.state?.at, first = wasAt ? wasAt[0] : Math.max(0, secs.indexOf(anchor()));
  {
    const d = [];
    let p = 0;
    const tick = (t2) => {
      if (p) d.push(t2 - p);
      p = t2;
      if (d.length < 14) requestAnimationFrame(tick);
      else beat = clamp(d.sort((a, b) => a - b)[4] / 1e3, 1 / 144, 1 / 29);
    };
    requestAnimationFrame(tick);
  }
  try {
    await Promise.race([Promise.all([E.parts("assets/world/parts.bin" + v), load2(first), document.fonts.ready]), new Promise((_, no) => setTimeout(() => no(new Error("slow")), 15e3))]);
  } catch (e) {
    return flat(e.message);
  }
  if (!E) return;
  left.splice(first, 1);
  const goal = anchor(), to = scrollY > 40 && !goal ? [reading(), 0.2, 0] : wasAt;
  root.classList.add("live");
  measure();
  if (to || goal) go(to ?? [secs.indexOf(goal), 0.12, 0]);
  {
    const P2 = locate(scrollY);
    st.s = P2.s;
    st.g = P2.f ? mix(stop(P2.i, 1), stop(P2.i + 1, 0), P2.f) : stop(P2.i, P2.q);
    for (let i = 1; i < P2.i; i++) learned.set(i, -9);
  }
  if (st.s < 0.02 && !st.paused) open = 0;
  requestAnimationFrame(frame);
  poke();
  glide();
  let t = 0, turned = false;
  const again = (wait, size) => {
    turned ||= size;
    clearTimeout(t);
    t = setTimeout(() => {
      if (!E) return;
      const y0 = scrollY, P2 = locate(y0), a = stops[P2.i].in;
      measure();
      const b = stops[P2.i], y = turned || P2.f ? place([P2.i, P2.q, P2.f]) : clamp(y0 + b.in - a, b.in, P2.i < LAST ? b.out : Infinity);
      turned = false;
      if (Math.abs(y - scrollY) >= 1) scrollTo({ top: y, behavior: "instant" });
      poke();
    }, wait);
  }, sum = () => panels.reduce((a, p) => a + p.offsetHeight, 0);
  let w0 = innerWidth, h0 = innerHeight;
  addEventListener("resize", () => {
    if (!wide.matches && innerWidth === w0 && Math.abs(innerHeight - h0) < 140) return;
    w0 = innerWidth;
    h0 = innerHeight;
    again(120, true);
  });
  let was = sum();
  panels.forEach((p) => new ResizeObserver(() => {
    const n = sum();
    if (Math.abs(n - was) > 6) {
      was = n;
      again(0);
    }
  }).observe(p));
  const miss = {}, work = async () => {
    while (left.length && E) {
      left.sort((a, b) => Math.abs(a - st.s - 0.6) - Math.abs(b - st.s - 0.6));
      const i = left.shift();
      try {
        await load2(i);
        poke();
      } catch {
        miss[i] = (miss[i] ?? 0) + 1;
        if (miss[i] < 5) {
          await new Promise((r) => setTimeout(r, 1e3 * miss[i]));
          left.push(i);
        }
      }
    }
  };
  await Promise.all([work(), work()]);
  root.dataset.ready = "1";
}
start();
if (query.has("debug")) window.map = { st, S, view, demos, learned, get E() {
  return E;
}, get stops() {
  return stops;
}, locate, measure, place };
export {
  poke,
  rub
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21hcC5qcyIsICIuLi9zcmMvbWF0aC5qcyIsICIuLi9zcmMvZW5naW5lLmpzIiwgIi4uL3NyYy92aWV3LmpzIiwgIi4uL3NyYy9jYXN0LmpzIiwgIi4uL3NyYy9saWZlLmpzIiwgIi4uL3NyYy9saWIvc2ljLmpzIiwgIi4uL3NyYy9saWIvYW5pbWUuanMiLCAiLi4vc3JjL2xpYi9iZWhhdmlvdXIuanMiLCAiLi4vc3JjL2xpYi9pZm9yZXN0LmpzIiwgIi4uL3NyYy9saWIvYXNrLmpzIiwgIi4uL3NyYy9saWIvd2luc2VjLmpzIiwgIi4uL3NyYy9kZW1vcy5qcyIsICIuLi9zcmMvYXBwLmpzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvLyBUaGUgc2hlZXQgb2YgbWFwIHBhcGVyLCBzaGFyZWQgYnkgdGhlIGJ1aWxkIHRvb2xzIGFuZCB0aGUgc2l0ZS5cclxuZXhwb3J0IGNvbnN0IFcgPSAxMy42LCBMID0gMTUuNSwgVCA9IDAuMjcsIEdVVCA9IDIuMjtcclxuLy8gYmcgZmlsbHMgdGhlIHBhZ2UgYmVzaWRlIHRoZSBtYXAsIGluayBpcyB0aGUgdGV4dCBvbiBpdFxyXG5leHBvcnQgY29uc3QgQ0hBUFRFUlMgPSBbXHJcbiAgeyBpZDogJ2NhbXAnLCBuYW1lOiAnQmFzZSBjYW1wJywgYmc6ICcjMmIzZmQ2JywgaW5rOiAnI2ZmZmZmZicgfSxcclxuICB7IGlkOiAnYmVhY2gnLCBuYW1lOiAnUnVzdCBCZWFjaCcsIGJnOiAnIzBlN2M4NicsIGluazogJyNmZmZmZmYnLCBtb29kOiAnd2FybScgfSxcclxuICB7IGlkOiAnbWFjaGluZScsIG5hbWU6ICdUaGUgSW1hZ2luYXJ5IE1hY2hpbmUnLCBiZzogJyNhOTNhMjgnLCBpbms6ICcjZmZmM2U0JywgbW9vZDogJ3dhcm0nIH0sXHJcbiAgeyBpZDogJ2hhbmRzJywgbmFtZTogJ1RoZSBDYXZlIG9mIEhhbmRzJywgYmc6ICcjNWExZjNkJywgaW5rOiAnI2ZmZWVmNCcsIG1vb2Q6ICdkdXNrJyB9LFxyXG4gIHsgaWQ6ICdzdGFycycsIG5hbWU6ICdTZXZlbnRlZW4gVGhvdXNhbmQgU3RhcnMnLCBiZzogJyMxYjFiNGInLCBpbms6ICcjZWVmMGZmJywgbW9vZDogJ25pZ2h0JyB9LFxyXG4gIHsgaWQ6ICdzd2FtcCcsIG5hbWU6ICdTaGFwZXNoaWZ0ZXIgU3dhbXAnLCBiZzogJyNiN2QzMzInLCBpbms6ICcjMTgyMzBhJyB9LFxyXG4gIHsgaWQ6ICdyaWRnZScsIG5hbWU6ICdGbGFnIFJpZGdlJywgYmc6ICcjYmZlM2YyJywgaW5rOiAnIzBkMjgzNicsIG1vb2Q6ICdjb2xkJyB9LFxyXG4gIHsgaWQ6ICdyaXZlcicsIG5hbWU6ICdUaGUgUml2ZXIgVGhhdCBOZXZlciBTdG9wcycsIGJnOiAnIzFmNmZiMicsIGluazogJyNmZmZmZmYnIH0sXHJcbiAgeyBpZDogJ2NhbnlvbicsIG5hbWU6ICdUd28tRGF5IENhbnlvbicsIGJnOiAnI2YyOGFhNScsIGluazogJyMzNzA5MWEnLCBtb29kOiAnd2FybScgfSxcclxuICB7IGlkOiAnc3Rvcm0nLCBuYW1lOiAnU3Rvcm0gUGFzcycsIGJnOiAnIzRhNGU2OScsIGluazogJyNmZmZmZmYnLCBtb29kOiAnc3Rvcm0nIH0sXHJcbiAgeyBpZDogJ2p1bmdsZScsIG5hbWU6ICdUaGUgSnVuZ2xlIFdpdGggTm8gU2lnbnMnLCBiZzogJyMwYjZlNGYnLCBpbms6ICcjZjJmZmY0JyB9LFxyXG4gIHsgaWQ6ICdjYW1wNCcsIG5hbWU6ICdDYW1wIEZvdXInLCBiZzogJyNjOWE3ZWInLCBpbms6ICcjMjYxMDNkJywgbW9vZDogJ2R1c2snIH0sXHJcbiAgeyBpZDogJ2NpdHknLCBuYW1lOiAnVGhlIENpdHkgb2YgNTAsMDAwIExpZ2h0cycsIGJnOiAnIzBiMjU0NScsIGluazogJyNlYWYzZmYnLCBtb29kOiAnbmlnaHQnIH0sXHJcbiAgeyBpZDogJ2VkZ2UnLCBuYW1lOiAnVGhlIEVkZ2Ugb2YgdGhlIE1hcCcsIGJnOiAnI2YzZjVmNycsIGluazogJyMxYTIyMzgnIH0sXHJcbl07XHJcbmV4cG9ydCBjb25zdCBhdCA9IChpKSA9PiAtaSAqIEw7IC8vIHdvcmxkIHogb2YgdGhlIG5lYXIgZWRnZSBvZiBhIHBhbmVsXHJcbiIsICIvLyAzeDQgYWZmaW5lIG1hdHJpY2VzIHN0b3JlZCBhcyByb3dzOiBbbTAwLG0wMSxtMDIsdHgsIG0xMCxtMTEsbTEyLHR5LCBtMjAsbTIxLG0yMix0el1cclxuZXhwb3J0IGNvbnN0IGNsYW1wID0gKHgsIGEgPSAwLCBiID0gMSkgPT4gKHggPCBhID8gYSA6IHggPiBiID8gYiA6IHgpO1xyXG5leHBvcnQgY29uc3QgbWl4ID0gKGEsIGIsIHQpID0+IGEgKyAoYiAtIGEpICogdDtcclxuZXhwb3J0IGNvbnN0IHNtb290aCA9IChhLCBiLCB4KSA9PiB7IGNvbnN0IHQgPSBjbGFtcCgoeCAtIGEpIC8gKGIgLSBhKSk7IHJldHVybiB0ICogdCAqICgzIC0gMiAqIHQpOyB9O1xyXG5leHBvcnQgY29uc3QgZGFtcCA9IChhLCBiLCBrLCBkdCkgPT4gbWl4KGIsIGEsIE1hdGguZXhwKC1rICogZHQpKTtcclxuZXhwb3J0IGNvbnN0IFRBVSA9IE1hdGguUEkgKiAyO1xyXG5leHBvcnQgY29uc3QgYmFja091dCA9ICh0KSA9PiB7IGNvbnN0IGMgPSAxLjcwMTU4LCB1ID0gY2xhbXAodCkgLSAxOyByZXR1cm4gMSArIChjICsgMSkgKiB1ICogdSAqIHUgKyBjICogdSAqIHU7IH07XHJcbmV4cG9ydCBjb25zdCBib3VuY2VPdXQgPSAodCkgPT4geyB0ID0gY2xhbXAodCk7IGNvbnN0IG4gPSA3LjU2MjUsIGQgPSAyLjc1OyByZXR1cm4gdCA8IDEgLyBkID8gbiAqIHQgKiB0IDogdCA8IDIgLyBkID8gbiAqICh0IC09IDEuNSAvIGQpICogdCArIDAuNzUgOiB0IDwgMi41IC8gZCA/IG4gKiAodCAtPSAyLjI1IC8gZCkgKiB0ICsgMC45Mzc1IDogbiAqICh0IC09IDIuNjI1IC8gZCkgKiB0ICsgMC45ODQzNzU7IH07XHJcblxyXG4vLyB0cmFuc2xhdGUgKiByb3RhdGVZICogcm90YXRlWCAqIHJvdGF0ZVogKiBzY2FsZSAoc2FtZSBvcmRlciBhcyB0aGUgYnVpbGQgdG9vbHMpXHJcbmV4cG9ydCBmdW5jdGlvbiB0cnMoeCwgeSwgeiwgcnggPSAwLCByeSA9IDAsIHJ6ID0gMCwgc3ggPSAxLCBzeSA9IHN4LCBzeiA9IHN4KSB7XHJcbiAgY29uc3QgYSA9IE1hdGguY29zKHJ4KSwgYiA9IE1hdGguc2luKHJ4KSwgYyA9IE1hdGguY29zKHJ5KSwgZCA9IE1hdGguc2luKHJ5KSwgZSA9IE1hdGguY29zKHJ6KSwgZiA9IE1hdGguc2luKHJ6KTtcclxuICByZXR1cm4gWyhjICogZSArIGQgKiBiICogZikgKiBzeCwgKGQgKiBiICogZSAtIGMgKiBmKSAqIHN5LCBhICogZCAqIHN6LCB4LCBhICogZiAqIHN4LCBhICogZSAqIHN5LCAtYiAqIHN6LCB5LCAoYyAqIGIgKiBmIC0gZCAqIGUpICogc3gsIChkICogZiArIGMgKiBiICogZSkgKiBzeSwgYSAqIGMgKiBzeiwgel07XHJcbn1cclxuZXhwb3J0IGZ1bmN0aW9uIG11bChhLCBiKSB7XHJcbiAgY29uc3QgbyA9IG5ldyBBcnJheSgxMik7XHJcbiAgZm9yIChsZXQgciA9IDA7IHIgPCAxMjsgciArPSA0KSB7IGNvbnN0IHggPSBhW3JdLCB5ID0gYVtyICsgMV0sIHogPSBhW3IgKyAyXTsgZm9yIChsZXQgYyA9IDA7IGMgPCA0OyBjKyspIG9bciArIGNdID0geCAqIGJbY10gKyB5ICogYls0ICsgY10gKyB6ICogYls4ICsgY10gKyAoYyA9PT0gMyA/IGFbciArIDNdIDogMCk7IH1cclxuICByZXR1cm4gbztcclxufVxyXG5leHBvcnQgY29uc3QgYXBwbHkgPSAobSwgeCwgeSwgeikgPT4gW21bMF0gKiB4ICsgbVsxXSAqIHkgKyBtWzJdICogeiArIG1bM10sIG1bNF0gKiB4ICsgbVs1XSAqIHkgKyBtWzZdICogeiArIG1bN10sIG1bOF0gKiB4ICsgbVs5XSAqIHkgKyBtWzEwXSAqIHogKyBtWzExXV07XHJcbi8vIHVuaXQgcm9kICgwLi4xIG9uIHksIHJhZGl1cyAxKSBzdHJldGNoZWQgZnJvbSBhIHRvIGJcclxuZXhwb3J0IGZ1bmN0aW9uIHJvZChhLCBiLCByKSB7XHJcbiAgY29uc3QgeCA9IGJbMF0gLSBhWzBdLCB5ID0gYlsxXSAtIGFbMV0sIHogPSBiWzJdIC0gYVsyXSwgbCA9IE1hdGguaHlwb3QoeCwgeSwgeikgfHwgMWUtNiwgdXggPSB4IC8gbCwgdXkgPSB5IC8gbCwgdXogPSB6IC8gbDtcclxuICBsZXQgcHgsIHB5LCBwejsgaWYgKE1hdGguYWJzKHV5KSA8IDAuOTkpIHsgcHggPSB1ejsgcHkgPSAwOyBweiA9IC11eDsgfSBlbHNlIHsgcHggPSAxOyBweSA9IDA7IHB6ID0gMDsgfVxyXG4gIGNvbnN0IGQgPSBweCAqIHV4ICsgcHkgKiB1eSArIHB6ICogdXo7IHB4IC09IGQgKiB1eDsgcHkgLT0gZCAqIHV5OyBweiAtPSBkICogdXo7IGNvbnN0IHEgPSBNYXRoLmh5cG90KHB4LCBweSwgcHopOyBweCAvPSBxOyBweSAvPSBxOyBweiAvPSBxO1xyXG4gIGNvbnN0IGN4ID0gcHkgKiB1eiAtIHB6ICogdXksIGN5ID0gcHogKiB1eCAtIHB4ICogdXosIGN6ID0gcHggKiB1eSAtIHB5ICogdXg7XHJcbiAgcmV0dXJuIFtweCAqIHIsIHgsIGN4ICogciwgYVswXSwgcHkgKiByLCB5LCBjeSAqIHIsIGFbMV0sIHB6ICogciwgeiwgY3ogKiByLCBhWzJdXTtcclxufVxyXG4vLyBjb2x1bW4tbWFqb3Igdmlldy1wcm9qZWN0aW9uIHdpdGggYSBsZW5zIHNoaWZ0LCBzbyB0aGUgdG93ZXIgY2FuIHNpdCBvZmYtY2VudHJlIHdpdGhvdXQgc2tld2luZ1xyXG5leHBvcnQgZnVuY3Rpb24gdmlld1Byb2ooZXllLCBhdCwgZm92LCBhc3BlY3QsIHN4LCBzeSwgbmVhciA9IDEsIGZhciA9IDE2MCkge1xyXG4gIGxldCB6eCA9IGV5ZVswXSAtIGF0WzBdLCB6eSA9IGV5ZVsxXSAtIGF0WzFdLCB6eiA9IGV5ZVsyXSAtIGF0WzJdOyBsZXQgbCA9IE1hdGguaHlwb3QoengsIHp5LCB6eik7IHp4IC89IGw7IHp5IC89IGw7IHp6IC89IGw7XHJcbiAgbGV0IHh4ID0genosIHh6ID0gLXp4OyBsID0gTWF0aC5oeXBvdCh4eCwgeHopOyB4eCAvPSBsOyB4eiAvPSBsOyBjb25zdCB5eCA9IHp5ICogeHosIHl5ID0genogKiB4eCAtIHp4ICogeHosIHl6ID0gLXp5ICogeHg7XHJcbiAgY29uc3QgZiA9IDEgLyBNYXRoLnRhbihmb3YgLyAyKSwgYSA9IGYgLyBhc3BlY3QsIGMgPSAoZmFyICsgbmVhcikgLyAobmVhciAtIGZhciksIGQgPSAoMiAqIGZhciAqIG5lYXIpIC8gKG5lYXIgLSBmYXIpO1xyXG4gIGNvbnN0IHR4ID0gLSh4eCAqIGV5ZVswXSArIHh6ICogZXllWzJdKSwgdHkgPSAtKHl4ICogZXllWzBdICsgeXkgKiBleWVbMV0gKyB5eiAqIGV5ZVsyXSksIHR6ID0gLSh6eCAqIGV5ZVswXSArIHp5ICogZXllWzFdICsgenogKiBleWVbMl0pO1xyXG4gIGNvbnN0IG8gPSBuZXcgRmxvYXQzMkFycmF5KDE2KSwgViA9IFtbeHgsIDAsIHh6LCB0eF0sIFt5eCwgeXksIHl6LCB0eV0sIFt6eCwgenksIHp6LCB0el1dO1xyXG4gIGZvciAobGV0IGkgPSAwOyBpIDwgNDsgaSsrKSB7IG9baSAqIDRdID0gYSAqIFZbMF1baV0gLSBzeCAqIFZbMl1baV07IG9baSAqIDQgKyAxXSA9IGYgKiBWWzFdW2ldIC0gc3kgKiBWWzJdW2ldOyBvW2kgKiA0ICsgMl0gPSBjICogVlsyXVtpXSArIChpID09PSAzID8gZCA6IDApOyBvW2kgKiA0ICsgM10gPSAtVlsyXVtpXTsgfVxyXG4gIHJldHVybiBvO1xyXG59XHJcbmV4cG9ydCBmdW5jdGlvbiBwcm9qZWN0KHZwLCB4LCB5LCB6LCB3LCBoKSB7XHJcbiAgY29uc3QgcSA9IHZwWzNdICogeCArIHZwWzddICogeSArIHZwWzExXSAqIHogKyB2cFsxNV07XHJcbiAgcmV0dXJuIFsoKHZwWzBdICogeCArIHZwWzRdICogeSArIHZwWzhdICogeiArIHZwWzEyXSkgLyBxICogMC41ICsgMC41KSAqIHcsICgwLjUgLSAodnBbMV0gKiB4ICsgdnBbNV0gKiB5ICsgdnBbOV0gKiB6ICsgdnBbMTNdKSAvIHEgKiAwLjUpICogaCwgcV07XHJcbn1cclxuZXhwb3J0IGNvbnN0IGhleExpbiA9IChoKSA9PiB7IGNvbnN0IG4gPSBwYXJzZUludChoLnNsaWNlKDEpLCAxNik7IHJldHVybiBbbiA+PiAxNiwgKG4gPj4gOCkgJiAyNTUsIG4gJiAyNTVdLm1hcCgodikgPT4geyB2IC89IDI1NTsgcmV0dXJuIHYgPD0gMC4wNDA0NSA/IHYgLyAxMi45MiA6ICgodiArIDAuMDU1KSAvIDEuMDU1KSAqKiAyLjQ7IH0pOyB9O1xyXG5leHBvcnQgY29uc3QgaGV4UmdiID0gKGgpID0+IHsgY29uc3QgbiA9IHBhcnNlSW50KGguc2xpY2UoMSksIDE2KTsgcmV0dXJuIFsobiA+PiAxNikgLyAyNTUsICgobiA+PiA4KSAmIDI1NSkgLyAyNTUsIChuICYgMjU1KSAvIDI1NV07IH07XHJcbi8vIHdoZXJlIHRoZSBsaW5lIG9mIHNpZ2h0IHRocm91Z2ggYSBwb2ludCBvZiB0aGUgcGljdHVyZSBtZWV0cyB0aGUgaGVpZ2h0IGg6IFt4LCB6XVxyXG5leHBvcnQgZnVuY3Rpb24gZ3JvdW5kKGNhbSwgcHgsIHB5LCB3LCBoLCB5ID0gMCkge1xyXG4gIGxldCB6eCA9IGNhbS5leWVbMF0gLSBjYW0uYXRbMF0sIHp5ID0gY2FtLmV5ZVsxXSAtIGNhbS5hdFsxXSwgenogPSBjYW0uZXllWzJdIC0gY2FtLmF0WzJdOyBsZXQgbCA9IE1hdGguaHlwb3QoengsIHp5LCB6eik7IHp4IC89IGw7IHp5IC89IGw7IHp6IC89IGw7IGxldCB4eCA9IHp6LCB4eiA9IC16eDsgbCA9IE1hdGguaHlwb3QoeHgsIHh6KTsgeHggLz0gbDsgeHogLz0gbDsgY29uc3QgeXggPSB6eSAqIHh6LCB5eSA9IHp6ICogeHggLSB6eCAqIHh6LCB5eiA9IC16eSAqIHh4O1xyXG4gIGNvbnN0IGYgPSAxIC8gTWF0aC50YW4oY2FtLmZvdiAvIDIpLCB1ID0gKChweCAvIHcpICogMiAtIDEgLSBjYW0uc3gpIC8gKGYgLyAodyAvIGgpKSwgdiA9ICgxIC0gKHB5IC8gaCkgKiAyIC0gY2FtLnN5KSAvIGYsIGR4ID0geHggKiB1ICsgeXggKiB2IC0gengsIGR5ID0geXkgKiB2IC0genksIGR6ID0geHogKiB1ICsgeXogKiB2IC0geno7IGlmIChkeSA+IC0xZS00KSByZXR1cm4gbnVsbDsgY29uc3QgdCA9ICh5IC0gY2FtLmV5ZVsxXSkgLyBkeTsgcmV0dXJuIFtjYW0uZXllWzBdICsgZHggKiB0LCBjYW0uZXllWzJdICsgZHogKiB0XTtcclxufVxyXG4iLCAiLy8gQSBzbWFsbCBXZWJHTDIgcmVuZGVyZXIuIExpZ2h0IGlzIGJha2VkOiB0aGUgcGFwZXIgcmVhZHMgaXQgZnJvbSBhIHBpY3R1cmUgdGFrZW5cclxuLy8gZnJvbSBhYm92ZSwgdXByaWdodCBtb2RlbHMgY2FycnkgaXQgcGVyIHZlcnRleCwgYW5kIG1vdmluZyBwYXJ0cyBhcmUgaW5zdGFuY2VkXHJcbi8vIGJhdGNoZXMgbGl0IGJ5IHByb2JlcyBmcm9tIHRoZSBzYW1lIGJha2UuXHJcbmltcG9ydCB7IHZpZXdQcm9qIH0gZnJvbSAnLi9tYXRoLmpzJztcclxuXHJcbi8vIEV2ZXJ5dGhpbmcgc3RhbmRzIHVwIG9ubHkgbmVhciB0aGUgd2Fsa2VyOiBmbGF0IGluayBvbiBibGFuayBwYXBlciBqdXN0IGJlaGluZCB0aGVcclxuLy8gcm9sbCwgd2hpdGUgcmVsaWVmIG5leHQsIGZ1bGwgY29sb3VyIG9uY2UgaGUgZ2V0cyB0aGVyZS5cclxuLy8gICBSID0gW3JvbGwgbGluZSB6LCBnYXAgYmVmb3JlIGFueXRoaW5nIHJpc2VzLCByaXNlIGxlbmd0aCwgeiB3aGVyZSB0aGUgbmVhciBzaWRlIGZvbGRzIGZsYXQgYWdhaW5dLCBGID0gY29sb3VyIGZyb250IHpcclxuY29uc3QgUklTRSA9IGBmbG9hdCByaXNlKGZsb2F0IHopeyBmbG9hdCBkID0gY2xhbXAoKHogLSBSLnggLSBSLnkpL1IueiwgMC4sIDEuKSwgdSA9IGQgLSAxLiwgZSA9IGNsYW1wKChSLncgLSB6KS8zLiwgMC4sIDEuKTsgcmV0dXJuICgxLiArIDIuNCp1KnUqdSArIDEuNCp1KnUpKmUqZSooMy4gLSAyLiplKTsgfVxyXG5mbG9hdCBmcm9udCh2ZWMzIFApeyByZXR1cm4gUC56IC0gRiArIChzaW4oUC54KjEuMyArIFAueiouNykqLjUgKyBzaW4oUC54KjIuOSAtIFAueioyLjEpKi4yNiArIHNpbihQLngqLjU1KSouNikqLjg7IH1gO1xyXG5jb25zdCBWU19MQU5EID0gYCN2ZXJzaW9uIDMwMCBlc1xyXG5sYXlvdXQobG9jYXRpb249MCkgaW4gdmVjMyBwOyBsYXlvdXQobG9jYXRpb249MSkgaW4gdmVjNCBuOyBsYXlvdXQobG9jYXRpb249MikgaW4gdmVjMyBhOyBsYXlvdXQobG9jYXRpb249MykgaW4gdmVjMyBiO1xyXG51bmlmb3JtIG1hdDQgVlA7IHVuaWZvcm0gdmVjMyBDLCBTOyB1bmlmb3JtIGZsb2F0IFosIEY7IHVuaWZvcm0gdmVjNCBSOyB1bmlmb3JtIHZlYzIgRDtcclxub3V0IHZlYzMgQSwgQiwgUDsgb3V0IHZlYzIgVTsgb3V0IGZsb2F0IHI7IGZsYXQgb3V0IGZsb2F0IE07XHJcbiR7UklTRX1cclxudm9pZCBtYWluKCl7IHZlYzMgcSA9IHAqUyArIEM7IFAgPSB2ZWMzKHEueCwgcS55LCBxLnogKyBaKTsgciA9IHJpc2UoUC56KTsgVSA9IHZlYzIocS54L0QueCArIC41LCAtcS56L0QueSk7IE0gPSBmbG9vcihuLncqMTI3LiArIC41KTsgQSA9IGE7IEIgPSBiOyBQLnkgKj0gcjsgaWYgKE0gPiAzLjUpIFAueSArPSBxLnkqLjAxMiooMS4gLSBjbGFtcChyLCAwLiwgMS4pKTsgZ2xfUG9zaXRpb24gPSBWUCp2ZWM0KFAsIDEuKTsgfWA7XHJcbmNvbnN0IFRPTkUgPSBgXHJcbnZlYzMgdG9uZSh2ZWMzIHgpeyB4ID0gbWF4KHgsIDAuKTsgdmVjMyB5ID0gY2xhbXAoKHgqKDIuNTEqeCArIC4wMykpLyh4KigyLjQzKnggKyAuNTkpICsgLjE0KSwgMC4sIDEuKTsgcmV0dXJuIG1peCh5KjEyLjkyLCAxLjA1NSpwb3coeSwgdmVjMygxLi8yLjQpKSAtIC4wNTUsIHN0ZXAoLjAwMzEzMDgsIHkpKTsgfWA7XHJcbmNvbnN0IEZTX0xBTkQgPSBgI3ZlcnNpb24gMzAwIGVzXHJcbnByZWNpc2lvbiBoaWdocCBmbG9hdDsgaW4gdmVjMyBBLCBCLCBQOyBpbiB2ZWMyIFU7IGluIGZsb2F0IHI7IGZsYXQgaW4gZmxvYXQgTTsgb3V0IHZlYzQgbztcclxudW5pZm9ybSBzYW1wbGVyMkQgTE0sIExOOyB1bmlmb3JtIGZsb2F0IEYsIEs7IHVuaWZvcm0gdmVjNCBSOyB1bmlmb3JtIHZlYzMgSU5LO1xyXG4ke1JJU0V9XHJcbiR7VE9ORX1cclxudm9pZCBtYWluKCl7XHJcbiAgaWYgKFAueiA8IFIueCkgZGlzY2FyZDtcclxuICBmbG9hdCBzID0gY2xhbXAociwgMC4sIDEuKSwgZSA9IGZyb250KFApLCBmID0gc21vb3Roc3RlcCgwLiwgLjMsIGUpOyB2ZWMzIGMsIHcgPSB0b25lKHZlYzMoLjk0LCAuOTU1LCAuOTgpKjEuNjIpO1xyXG4gIGlmIChNID4gNS41KSB7IGlmIChQLnogPCBLKSBkaXNjYXJkOyBjID0gQTsgfVxyXG4gIGVsc2UgaWYgKE0gPiA0LjUpIGMgPSBtaXgoSU5LLCBBLCBQLnkgPiAuMDIgPyBmIDogMS4pO1xyXG4gIGVsc2UgaWYgKE0gPiAzLjUpIHsgdmVjMyBsID0gdGV4dHVyZShMTSwgVSkucmdiOyBsICo9IGwqMi41OyBmbG9hdCBkID0gdGV4dHVyZShMTiwgVSkucjsgZCAqPSBkKjIuNTsgYyA9IG1peCh0b25lKHZlYzMoLjk0LCAuOTU1LCAuOTgpKm1peCgxLjYyLCBkLCBzKSksIHRvbmUocG93KEEsIHZlYzMoMi4yKSkqbWl4KHZlYzMoMS4zNSksIGwsIHMpKSwgZik7IH1cclxuICBlbHNlIHsgaWYgKHIgPCAuMDcpIGRpc2NhcmQ7IGMgPSBtaXgobWl4KHcsIEIsIHMpLCBBLCBmKTsgfVxyXG4gIGMgKj0gMS4gLSAuMipzbW9vdGhzdGVwKDAuLCAuMTIsIGUpKigxLiAtIHNtb290aHN0ZXAoLjEyLCAuOCwgZSkpOyAvLyB0aGUgd2V0IGVkZ2Ugb2YgdGhlIGNvbG91clxyXG4gIG8gPSB2ZWM0KGMsIDEuKTtcclxufWA7XHJcbmNvbnN0IFZTX0RZTiA9IGAjdmVyc2lvbiAzMDAgZXNcclxubGF5b3V0KGxvY2F0aW9uPTApIGluIHZlYzMgcDsgbGF5b3V0KGxvY2F0aW9uPTEpIGluIHZlYzQgbjsgbGF5b3V0KGxvY2F0aW9uPTIpIGluIHZlYzQgYztcclxubGF5b3V0KGxvY2F0aW9uPTQpIGluIHZlYzQgcjA7IGxheW91dChsb2NhdGlvbj01KSBpbiB2ZWM0IHIxOyBsYXlvdXQobG9jYXRpb249NikgaW4gdmVjNCByMjsgbGF5b3V0KGxvY2F0aW9uPTcpIGluIHZlYzQgcTtcclxudW5pZm9ybSBtYXQ0IFZQOyB1bmlmb3JtIHZlYzMgQywgUzsgdW5pZm9ybSB2ZWMzIFBBWzE4XTtcclxub3V0IHZlYzMgQSwgTiwgVywgRDsgZmxhdCBvdXQgdmVjMiBNO1xyXG52ZWMzIGN1YmUoaW50IGksIHZlYzMgbiwgdmVjMyB3KXsgcmV0dXJuIChuLng+MC4gPyBQQVtpXSA6IFBBW2krMV0pKncueCArIChuLnk+MC4gPyBQQVtpKzJdIDogUEFbaSszXSkqdy55ICsgKG4uej4wLiA/IFBBW2krNF0gOiBQQVtpKzVdKSp3Lno7IH1cclxudm9pZCBtYWluKCl7XHJcbiAgdmVjNCBsID0gdmVjNChwKlMgKyBDLCAxLik7IFcgPSB2ZWMzKGRvdChyMCxsKSwgZG90KHIxLGwpLCBkb3QocjIsbCkpO1xyXG4gIHZlYzMgcyA9IHZlYzMoZG90KHZlYzMocjAueCxyMS54LHIyLngpLCB2ZWMzKHIwLngscjEueCxyMi54KSksIGRvdCh2ZWMzKHIwLnkscjEueSxyMi55KSwgdmVjMyhyMC55LHIxLnkscjIueSkpLCBkb3QodmVjMyhyMC56LHIxLnoscjIueiksIHZlYzMocjAueixyMS56LHIyLnopKSk7XHJcbiAgdmVjMyBlID0gbi54eXovbWF4KHMsIHZlYzMoMWUtOCkpOyBOID0gbm9ybWFsaXplKHZlYzMoZG90KHIwLnh5eixlKSwgZG90KHIxLnh5eixlKSwgZG90KHIyLnh5eixlKSkpO1xyXG4gIHZlYzMgdyA9IE4qTjsgZmxvYXQgeCA9IGNsYW1wKFcueC8zLjIsIC0xLiwgMS4pOyBpbnQgaiA9IHggPCAwLiA/IDAgOiA2OyBmbG9hdCBmID0geCA8IDAuID8geCArIDEuIDogeDtcclxuICBBID0gbWl4KGN1YmUoaiwgTiwgdyksIGN1YmUoais2LCBOLCB3KSwgZikqYy5hKmMuYTsgRCA9IHBvdyhjLnJnYiwgdmVjMygyLjIpKSpxLnJnYjsgTSA9IHZlYzIobi53KjEyNy4sIHEuYSk7IGdsX1Bvc2l0aW9uID0gVlAqdmVjNChXLDEuKTtcclxufWA7XHJcbmNvbnN0IEZTX0RZTiA9IGAjdmVyc2lvbiAzMDAgZXNcclxucHJlY2lzaW9uIGhpZ2hwIGZsb2F0OyBpbiB2ZWMzIEEsIE4sIFcsIEQ7IGZsYXQgaW4gdmVjMiBNOyBvdXQgdmVjNCBvOyB1bmlmb3JtIHZlYzMgRTtcclxuJHtUT05FfVxyXG52b2lkIG1haW4oKXtcclxuICB2ZWMzIEwgPSBBLCBuID0gbm9ybWFsaXplKE4pLCB2ID0gbm9ybWFsaXplKEUgLSBXKSwgYyA9IEQqTCwgaCA9IG5vcm1hbGl6ZSh2ICsgbm9ybWFsaXplKHZlYzMoLS42LC44LC4xKSkpOyBmbG9hdCBnID0gcG93KDEuIC0gbWF4KGRvdChuLCB2KSwgMC4pLCAzLik7XHJcbiAgYyArPSAocG93KG1heChkb3QobiwgaCksIDAuKSwgNTAuKSooTS54ID4gLjUgJiYgTS54IDwgMS41ID8gLjUgOiAuMSkgKyBnKi4xNCkqTDtcclxuICBpZiAoTS54ID4gMS41KSBjID0gRCoxLjM7IGMgKz0gRCpNLnk7IG8gPSB2ZWM0KHRvbmUoYyksIDEuKTtcclxufWA7XHJcbmNvbnN0IFZTX0ZYID0gYCN2ZXJzaW9uIDMwMCBlc1xyXG5sYXlvdXQobG9jYXRpb249MCkgaW4gdmVjMiBwOyBsYXlvdXQobG9jYXRpb249NCkgaW4gdmVjNCByMDsgbGF5b3V0KGxvY2F0aW9uPTUpIGluIHZlYzQgcjE7IGxheW91dChsb2NhdGlvbj02KSBpbiB2ZWM0IHIyOyBsYXlvdXQobG9jYXRpb249NykgaW4gdmVjNCBxOyBsYXlvdXQobG9jYXRpb249OCkgaW4gdmVjNCBrO1xyXG51bmlmb3JtIG1hdDQgVlA7IG91dCB2ZWMyIHU7IGZsYXQgb3V0IHZlYzQgYywgejsgdm9pZCBtYWluKCl7IHUgPSBwOyBjID0gcTsgeiA9IGs7IHZlYzQgbCA9IHZlYzQocCwgMC4sIDEuKTsgZ2xfUG9zaXRpb24gPSBWUCp2ZWM0KGRvdChyMCxsKSwgZG90KHIxLGwpLCBkb3QocjIsbCksIDEuKTsgfWA7XHJcbmNvbnN0IEZTX0ZYID0gYCN2ZXJzaW9uIDMwMCBlc1xyXG5wcmVjaXNpb24gaGlnaHAgZmxvYXQ7IGluIHZlYzIgdTsgZmxhdCBpbiB2ZWM0IGMsIHo7IG91dCB2ZWM0IG87XHJcbnZvaWQgbWFpbigpeyBmbG9hdCBhOyBmbG9hdCByID0gbGVuZ3RoKHUpO1xyXG4gIGlmICh6LnggPCAuNSkgeyBhID0gMS4gLSBzbW9vdGhzdGVwKHoueSwgMS4sIHIpOyBhICo9IGE7IH1cclxuICBlbHNlIGlmICh6LnggPCAxLjUpIHsgZmxvYXQgdiA9IHUueSouNSArIC41LCB3ID0gbWl4KDEuLCB6LnksIHYpOyBhID0gKDEuIC0gc21vb3Roc3RlcCguMzUsIDEuLCBhYnModS54KS93KSkqcG93KHYsIHoueik7IH1cclxuICBlbHNlIGlmICh6LnggPCAyLjUpIHsgYSA9IHNtb290aHN0ZXAoei55IC0gei56LCB6LnksIHIpKigxLiAtIHNtb290aHN0ZXAoei55LCB6LnkgKyB6LnosIHIpKTsgfVxyXG4gIGVsc2UgeyB2ZWMyIHEgPSBzbW9vdGhzdGVwKHZlYzIoMS4pLCB2ZWMyKDEuKSAtIHoueXosIGFicyh1KSk7IGEgPSBxLngqcS55OyB9XHJcbiAgYSAqPSB6Lnc7IG8gPSB2ZWM0KGMucmdiKmEsIGMuYSphKTsgfWA7XHJcblxyXG5hc3luYyBmdW5jdGlvbiB1bnBhY2sodXJsKSB7XHJcbiAgY29uc3QgciA9IGF3YWl0IGZldGNoKHVybCk7IGlmICghci5vaykgdGhyb3cgbmV3IEVycm9yKHVybCArICcgJyArIHIuc3RhdHVzKTtcclxuICBjb25zdCBiID0gYXdhaXQgbmV3IFJlc3BvbnNlKHIuYm9keS5waXBlVGhyb3VnaChuZXcgRGVjb21wcmVzc2lvblN0cmVhbSgnZ3ppcCcpKSkuYXJyYXlCdWZmZXIoKTtcclxuICBjb25zdCB1ID0gbmV3IFVpbnQ4QXJyYXkoYiksIG4gPSBuZXcgRGF0YVZpZXcoYikuZ2V0VWludDMyKDAsIHRydWUpLCBoID0gSlNPTi5wYXJzZShuZXcgVGV4dERlY29kZXIoKS5kZWNvZGUodS5zdWJhcnJheSg0LCA0ICsgbikpKTsgbGV0IGF0ID0gNCArIG47XHJcbiAgY29uc3QgdGFrZSA9IChrKSA9PiB1LnN1YmFycmF5KGF0LCAoYXQgKz0gaykpO1xyXG4gIGNvbnN0IHAxNiA9IChrLCBvdXQsIG9mZiwgc3QpID0+IHsgY29uc3QgbG8gPSB0YWtlKGspLCBoaSA9IHRha2Uoayk7IGxldCBwID0gMDsgZm9yIChsZXQgaSA9IDA7IGkgPCBrOyBpKyspIHsgY29uc3QgeiA9IGxvW2ldIHwgKGhpW2ldIDw8IDgpOyBwICs9IHogJiAxID8gLSgoeiArIDEpID4+IDEpIDogeiA+PiAxOyBvdXRbb2ZmICsgaSAqIHN0XSA9IHA7IH0gfTtcclxuICBjb25zdCBwOCA9IChrLCBvdXQsIG9mZiwgc3QsIGFkZCkgPT4geyBjb25zdCBzID0gdGFrZShrKTsgbGV0IHAgPSAwOyBmb3IgKGxldCBpID0gMDsgaSA8IGs7IGkrKykgeyBwID0gKHAgKyBzW2ldKSAmIDI1NTsgb3V0W29mZiArIGkgKiBzdF0gPSBhZGQgPT09IHVuZGVmaW5lZCA/IHAgOiBwICsgb3V0W2FkZCArIGkgKiBzdF07IH0gfTtcclxuICBjb25zdCB2ID0gaC52LCBidWYgPSBuZXcgQXJyYXlCdWZmZXIodiAqIDIwKSwgczE2ID0gbmV3IEludDE2QXJyYXkoYnVmKSwgYjggPSBuZXcgVWludDhBcnJheShidWYpO1xyXG4gIGZvciAobGV0IGEgPSAwOyBhIDwgMzsgYSsrKSBwMTYodiwgczE2LCBhLCAxMCk7XHJcbiAgZm9yIChsZXQgYSA9IDA7IGEgPCA0OyBhKyspIHA4KHYsIGI4LCA4ICsgYSwgMjApO1xyXG4gIGZvciAoY29uc3QgbyBvZiBoLnRhYmxlID8gWzEyXSA6IFsxMiwgMTZdKSB7IHA4KHYsIGI4LCBvICsgMSwgMjApOyBwOCh2LCBiOCwgbywgMjAsIG8gKyAxKTsgcDgodiwgYjgsIG8gKyAyLCAyMCwgbyArIDEpOyB9XHJcbiAgaWYgKGgudGFibGUpIHA4KHYsIGI4LCAxNSwgMjApO1xyXG4gIGNvbnN0IEkgPSBuZXcgVWludDE2QXJyYXkoaC5pICsgaC5nKTsgcDE2KGguaSArIGguZywgSSwgMCwgMSk7XHJcbiAgcmV0dXJuIHsgaCwgYnVmLCBJIH07XHJcbn1cclxuXHJcblxyXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlRW5naW5lKGNhbnZhcywgZm9yY2UpIHtcclxuICBjb25zdCBnbCA9IGNhbnZhcy5nZXRDb250ZXh0KCd3ZWJnbDInLCB7IGFudGlhbGlhczogdHJ1ZSwgYWxwaGE6IHRydWUsIHByZW11bHRpcGxpZWRBbHBoYTogdHJ1ZSwgc3RlbmNpbDogZmFsc2UsIHBvd2VyUHJlZmVyZW5jZTogJ2RlZmF1bHQnLCBmYWlsSWZNYWpvclBlcmZvcm1hbmNlQ2F2ZWF0OiAhZm9yY2UgfSk7XHJcbiAgaWYgKCFnbCkgcmV0dXJuIG51bGw7IGdsLmNsZWFyQ29sb3IoMCwgMCwgMCwgMCk7XHJcbiAgY29uc3QgcHJvZyA9ICh2cywgZnMpID0+IHtcclxuICAgIGNvbnN0IHAgPSBnbC5jcmVhdGVQcm9ncmFtKCk7IGZvciAoY29uc3QgW3QsIHNdIG9mIFtbZ2wuVkVSVEVYX1NIQURFUiwgdnNdLCBbZ2wuRlJBR01FTlRfU0hBREVSLCBmc11dKSB7IGNvbnN0IGggPSBnbC5jcmVhdGVTaGFkZXIodCk7IGdsLnNoYWRlclNvdXJjZShoLCBzKTsgZ2wuY29tcGlsZVNoYWRlcihoKTsgZ2wuYXR0YWNoU2hhZGVyKHAsIGgpOyBpZiAoIWdsLmdldFNoYWRlclBhcmFtZXRlcihoLCBnbC5DT01QSUxFX1NUQVRVUykgJiYgIWdsLmlzQ29udGV4dExvc3QoKSkgdGhyb3cgbmV3IEVycm9yKGdsLmdldFNoYWRlckluZm9Mb2coaCkpOyB9XHJcbiAgICBnbC5saW5rUHJvZ3JhbShwKTsgaWYgKCFnbC5nZXRQcm9ncmFtUGFyYW1ldGVyKHAsIGdsLkxJTktfU1RBVFVTKSAmJiAhZ2wuaXNDb250ZXh0TG9zdCgpKSB0aHJvdyBuZXcgRXJyb3IoZ2wuZ2V0UHJvZ3JhbUluZm9Mb2cocCkpO1xyXG4gICAgY29uc3QgdSA9IHt9OyBmb3IgKGxldCBpID0gMCwgbiA9IGdsLmdldFByb2dyYW1QYXJhbWV0ZXIocCwgZ2wuQUNUSVZFX1VOSUZPUk1TKTsgaSA8IG47IGkrKykgeyBjb25zdCBrID0gZ2wuZ2V0QWN0aXZlVW5pZm9ybShwLCBpKS5uYW1lLnJlcGxhY2UoJ1swXScsICcnKTsgdVtrXSA9IGdsLmdldFVuaWZvcm1Mb2NhdGlvbihwLCBrKTsgfSByZXR1cm4geyBwLCB1IH07XHJcbiAgfTtcclxuICBjb25zdCBQUyA9IHByb2coVlNfTEFORCwgRlNfTEFORCksIFBEID0gcHJvZyhWU19EWU4sIEZTX0RZTiksIFBYID0gcHJvZyhWU19GWCwgRlNfRlgpLCBhbmlzbyA9IGdsLmdldEV4dGVuc2lvbignRVhUX3RleHR1cmVfZmlsdGVyX2FuaXNvdHJvcGljJyk7XHJcbiAgY29uc3QgbWVzaCA9ICh7IGgsIGJ1ZiwgSSB9KSA9PiB7XHJcbiAgICBjb25zdCB2YW8gPSBnbC5jcmVhdGVWZXJ0ZXhBcnJheSgpOyBnbC5iaW5kVmVydGV4QXJyYXkodmFvKTsgZ2wuYmluZEJ1ZmZlcihnbC5BUlJBWV9CVUZGRVIsIGdsLmNyZWF0ZUJ1ZmZlcigpKTsgZ2wuYnVmZmVyRGF0YShnbC5BUlJBWV9CVUZGRVIsIGJ1ZiwgZ2wuU1RBVElDX0RSQVcpO1xyXG4gICAgZ2wuZW5hYmxlVmVydGV4QXR0cmliQXJyYXkoMCk7IGdsLnZlcnRleEF0dHJpYlBvaW50ZXIoMCwgMywgZ2wuU0hPUlQsIHRydWUsIDIwLCAwKTsgZ2wuZW5hYmxlVmVydGV4QXR0cmliQXJyYXkoMSk7IGdsLnZlcnRleEF0dHJpYlBvaW50ZXIoMSwgNCwgZ2wuQllURSwgdHJ1ZSwgMjAsIDgpO1xyXG4gICAgZ2wuZW5hYmxlVmVydGV4QXR0cmliQXJyYXkoMik7IGdsLnZlcnRleEF0dHJpYlBvaW50ZXIoMiwgaC50YWJsZSA/IDQgOiAzLCBnbC5VTlNJR05FRF9CWVRFLCB0cnVlLCAyMCwgMTIpO1xyXG4gICAgaWYgKCFoLnRhYmxlKSB7IGdsLmVuYWJsZVZlcnRleEF0dHJpYkFycmF5KDMpOyBnbC52ZXJ0ZXhBdHRyaWJQb2ludGVyKDMsIDMsIGdsLlVOU0lHTkVEX0JZVEUsIHRydWUsIDIwLCAxNik7IH1cclxuICAgIGdsLmJpbmRCdWZmZXIoZ2wuRUxFTUVOVF9BUlJBWV9CVUZGRVIsIGdsLmNyZWF0ZUJ1ZmZlcigpKTsgZ2wuYnVmZmVyRGF0YShnbC5FTEVNRU5UX0FSUkFZX0JVRkZFUiwgSSwgZ2wuU1RBVElDX0RSQVcpOyBnbC5iaW5kVmVydGV4QXJyYXkobnVsbCk7IHJldHVybiB7IHZhbywgaCB9O1xyXG4gIH07XHJcbiAgY29uc3QgcGljdHVyZSA9IGFzeW5jICh1cmwpID0+IHtcclxuICAgIGNvbnN0IHIgPSBhd2FpdCBmZXRjaCh1cmwpOyBpZiAoIXIub2spIHRocm93IG5ldyBFcnJvcih1cmwgKyAnICcgKyByLnN0YXR1cyk7IGNvbnN0IGIgPSBhd2FpdCBjcmVhdGVJbWFnZUJpdG1hcChhd2FpdCByLmJsb2IoKSwgeyBjb2xvclNwYWNlQ29udmVyc2lvbjogJ25vbmUnLCBwcmVtdWx0aXBseUFscGhhOiAnbm9uZScgfSksIHQgPSBnbC5jcmVhdGVUZXh0dXJlKCk7XHJcbiAgICBnbC5iaW5kVGV4dHVyZShnbC5URVhUVVJFXzJELCB0KTsgZ2wudGV4SW1hZ2UyRChnbC5URVhUVVJFXzJELCAwLCBnbC5SR0JBLCBnbC5SR0JBLCBnbC5VTlNJR05FRF9CWVRFLCBiKTsgZ2wuZ2VuZXJhdGVNaXBtYXAoZ2wuVEVYVFVSRV8yRCk7IGdsLnRleFBhcmFtZXRlcmkoZ2wuVEVYVFVSRV8yRCwgZ2wuVEVYVFVSRV9NSU5fRklMVEVSLCBnbC5MSU5FQVJfTUlQTUFQX0xJTkVBUik7IGdsLnRleFBhcmFtZXRlcmkoZ2wuVEVYVFVSRV8yRCwgZ2wuVEVYVFVSRV9XUkFQX1MsIGdsLkNMQU1QX1RPX0VER0UpOyBnbC50ZXhQYXJhbWV0ZXJpKGdsLlRFWFRVUkVfMkQsIGdsLlRFWFRVUkVfV1JBUF9ULCBnbC5DTEFNUF9UT19FREdFKTtcclxuICAgIGlmIChhbmlzbykgZ2wudGV4UGFyYW1ldGVyZihnbC5URVhUVVJFXzJELCBhbmlzby5URVhUVVJFX01BWF9BTklTT1RST1BZX0VYVCwgNCk7IGIuY2xvc2UoKTsgcmV0dXJuIHQ7XHJcbiAgfTtcclxuICBjb25zdCByb29tcyA9IHt9OyBsZXQgcGFydHMgPSBudWxsOyBjb25zdCBpbnN0ID0gZ2wuY3JlYXRlQnVmZmVyKCksIHF1YWRWYW8gPSBnbC5jcmVhdGVWZXJ0ZXhBcnJheSgpO1xyXG4gIGdsLmJpbmRWZXJ0ZXhBcnJheShxdWFkVmFvKTsgZ2wuYmluZEJ1ZmZlcihnbC5BUlJBWV9CVUZGRVIsIGdsLmNyZWF0ZUJ1ZmZlcigpKTsgZ2wuYnVmZmVyRGF0YShnbC5BUlJBWV9CVUZGRVIsIG5ldyBGbG9hdDMyQXJyYXkoWy0xLCAtMSwgMSwgLTEsIC0xLCAxLCAxLCAxXSksIGdsLlNUQVRJQ19EUkFXKTsgZ2wuZW5hYmxlVmVydGV4QXR0cmliQXJyYXkoMCk7IGdsLnZlcnRleEF0dHJpYlBvaW50ZXIoMCwgMiwgZ2wuRkxPQVQsIGZhbHNlLCAwLCAwKTsgZm9yIChsZXQgaSA9IDQ7IGkgPCA5OyBpKyspIHsgZ2wuZW5hYmxlVmVydGV4QXR0cmliQXJyYXkoaSk7IGdsLnZlcnRleEF0dHJpYkRpdmlzb3IoaSwgMSk7IH0gZ2wuYmluZFZlcnRleEFycmF5KG51bGwpO1xyXG4gIGxldCBWUCA9IG5ldyBGbG9hdDMyQXJyYXkoMTYpLCBleWUgPSBbMCwgMCwgMV07IGNvbnN0IGJhdGNoID0gbmV3IE1hcCgpLCBmeCA9IHsgZDogbmV3IEZsb2F0MzJBcnJheSgyMCAqIDI1NiksIG46IDAgfTtcclxuICBjb25zdCBidWNrZXQgPSAoaykgPT4geyBsZXQgYiA9IGJhdGNoLmdldChrKTsgaWYgKCFiKSBiYXRjaC5zZXQoaywgKGIgPSB7IGQ6IG5ldyBGbG9hdDMyQXJyYXkoMTYgKiAzMiksIG46IDAgfSkpOyByZXR1cm4gYjsgfTtcclxuICBjb25zdCBFID0ge1xyXG4gICAgZ2wsIHJvb21zLCBnZXQgdnAoKSB7IHJldHVybiBWUDsgfSwgc3RhdHM6IHsgZHJhd3M6IDAsIHRyaXM6IDAgfSxcclxuICAgIGFzeW5jIHJvb20oaWQsIGJhc2UsIHYgPSAnJykgeyBjb25zdCBbZCwgbG0sIGxuXSA9IGF3YWl0IFByb21pc2UuYWxsKFt1bnBhY2soYCR7YmFzZX0ke2lkfS5iaW4ke3Z9YCksIHBpY3R1cmUoYCR7YmFzZX0ke2lkfS53ZWJwJHt2fWApLCBwaWN0dXJlKGAke2Jhc2V9JHtpZH0tZGF5LndlYnAke3Z9YCldKSwgbSA9IG1lc2goZCksIHAgPSBkLmgucHJvYmVzLCBvbiA9IFtdLCBvZmYgPSBbXTsgZm9yIChsZXQgaSA9IDA7IGkgPCBwLmxlbmd0aDsgaSArPSA2KSB7IG9uLnB1c2gocFtpXSwgcFtpICsgMV0sIHBbaSArIDJdKTsgb2ZmLnB1c2gocFtpICsgM10sIHBbaSArIDRdLCBwW2kgKyA1XSk7IH0gcm9vbXNbaWRdID0geyAuLi5tLCBsbSwgbG4sIG9uOiBuZXcgRmxvYXQzMkFycmF5KG9uKSwgb2ZmOiBuZXcgRmxvYXQzMkFycmF5KG9mZikgfTsgfSxcclxuICAgIGFzeW5jIHBhcnRzKHVybCkgeyBwYXJ0cyA9IG1lc2goYXdhaXQgdW5wYWNrKHVybCkpOyBnbC5iaW5kVmVydGV4QXJyYXkocGFydHMudmFvKTsgZ2wuYmluZEJ1ZmZlcihnbC5BUlJBWV9CVUZGRVIsIGluc3QpOyBmb3IgKGxldCBpID0gNDsgaSA8IDg7IGkrKykgeyBnbC5lbmFibGVWZXJ0ZXhBdHRyaWJBcnJheShpKTsgZ2wudmVydGV4QXR0cmliRGl2aXNvcihpLCAxKTsgfSBnbC5iaW5kVmVydGV4QXJyYXkobnVsbCk7IH0sXHJcbiAgICBnZXQgcmVhZHkoKSB7IHJldHVybiAhIXBhcnRzOyB9LFxyXG4gICAgc2l6ZSh3LCBoKSB7IGlmIChjYW52YXMud2lkdGggIT09IHcgfHwgY2FudmFzLmhlaWdodCAhPT0gaCkgeyBjYW52YXMud2lkdGggPSB3OyBjYW52YXMuaGVpZ2h0ID0gaDsgfSB9LFxyXG4gICAgLy8gdGhlIGNhbWVyYSBmaXJzdCwgc28gY2FsbGVycyBjYW4gcHJvamVjdCB3aXRoIEUudnAgYmVmb3JlIGFueXRoaW5nIGlzIGRyYXduXHJcbiAgICBhaW0oY2FtKSB7IGV5ZSA9IGNhbS5leWU7IFZQID0gdmlld1Byb2ooY2FtLmV5ZSwgY2FtLmF0LCBjYW0uZm92LCBjYW52YXMud2lkdGggLyBjYW52YXMuaGVpZ2h0LCBjYW0uc3gsIGNhbS5zeSk7IH0sXHJcbiAgICBiZWdpbigpIHsgRS5zdGF0cy5kcmF3cyA9IEUuc3RhdHMudHJpcyA9IDA7IGdsLnZpZXdwb3J0KDAsIDAsIGNhbnZhcy53aWR0aCwgY2FudmFzLmhlaWdodCk7IGdsLmVuYWJsZShnbC5ERVBUSF9URVNUKTsgZ2wuZW5hYmxlKGdsLkNVTExfRkFDRSk7IGdsLmRpc2FibGUoZ2wuQkxFTkQpOyBnbC5kZXB0aE1hc2sodHJ1ZSk7IGdsLmNsZWFyKGdsLkNPTE9SX0JVRkZFUl9CSVQgfCBnbC5ERVBUSF9CVUZGRVJfQklUKTsgfSxcclxuICAgIC8vIHcgPSB7IHJvbGw6IFs0XSwgZnJvbnQsIHdhbGtlZCwgaW5rIH1cclxuICAgIGxhbmQoaWQsIHosIHcsIHNpemUpIHtcclxuICAgICAgY29uc3QgciA9IHJvb21zW2lkXTsgaWYgKCFyKSByZXR1cm47IGNvbnN0IHsgdSwgcCB9ID0gUFMsIGggPSByLmg7IGdsLnVzZVByb2dyYW0ocCk7IGdsLnVuaWZvcm1NYXRyaXg0ZnYodS5WUCwgZmFsc2UsIFZQKTsgZ2wudW5pZm9ybTNmdih1LkMsIGguYyk7IGdsLnVuaWZvcm0zZnYodS5TLCBoLnMpOyBnbC51bmlmb3JtMWYodS5aLCB6KTsgZ2wudW5pZm9ybTRmdih1LlIsIHcucm9sbCk7IGdsLnVuaWZvcm0xZih1LkYsIHcuZnJvbnQpOyBnbC51bmlmb3JtMWYodS5LLCB3LndhbGtlZCk7IGdsLnVuaWZvcm0yZnYodS5ELCBzaXplKTsgZ2wudW5pZm9ybTNmdih1LklOSywgdy5pbmspO1xyXG4gICAgICBnbC5hY3RpdmVUZXh0dXJlKGdsLlRFWFRVUkUwKTsgZ2wuYmluZFRleHR1cmUoZ2wuVEVYVFVSRV8yRCwgci5sbSk7IGdsLnVuaWZvcm0xaSh1LkxNLCAwKTsgZ2wuYWN0aXZlVGV4dHVyZShnbC5URVhUVVJFMSk7IGdsLmJpbmRUZXh0dXJlKGdsLlRFWFRVUkVfMkQsIHIubG4pOyBnbC51bmlmb3JtMWkodS5MTiwgMSk7XHJcbiAgICAgIGdsLmJpbmRWZXJ0ZXhBcnJheShyLnZhbyk7IGdsLmRyYXdFbGVtZW50cyhnbC5UUklBTkdMRVMsIGguaSwgZ2wuVU5TSUdORURfU0hPUlQsIDApOyBFLnN0YXRzLmRyYXdzKys7IEUuc3RhdHMudHJpcyArPSBoLmkgLyAzO1xyXG4gICAgfSxcclxuICAgIHB1dChwYXJ0LCBtLCBjID0gWzEsIDEsIDFdLCBnbG93ID0gMCkgeyBjb25zdCBiID0gYnVja2V0KHBhcnQpOyBpZiAoYi5uICogMTYgPT09IGIuZC5sZW5ndGgpIHsgY29uc3QgZCA9IG5ldyBGbG9hdDMyQXJyYXkoYi5kLmxlbmd0aCAqIDIpOyBkLnNldChiLmQpOyBiLmQgPSBkOyB9IGNvbnN0IG8gPSBiLm4rKyAqIDE2LCBkID0gYi5kOyBmb3IgKGxldCBpID0gMDsgaSA8IDEyOyBpKyspIGRbbyArIGldID0gbVtpXTsgZFtvICsgMTJdID0gY1swXTsgZFtvICsgMTNdID0gY1sxXTsgZFtvICsgMTRdID0gY1syXTsgZFtvICsgMTVdID0gZ2xvdzsgfSxcclxuICAgIC8vIGRyYXcgZXZlcnl0aGluZyBwdXQoKSBzaW5jZSB0aGUgbGFzdCBmbHVzaCwgbGl0IGJ5IHRoZSBwcm9iZXMgb2Ygb25lIHBhbmVsIChkYXkgPSBwbGFpbiBkYXlsaWdodClcclxuICAgIGZsdXNoKGlkLCBkYXkpIHtcclxuICAgICAgY29uc3QgciA9IHJvb21zW2lkXSA/PyBPYmplY3QudmFsdWVzKHJvb21zKVswXTsgaWYgKCFwYXJ0cyB8fCAhcikgeyBmb3IgKGNvbnN0IGIgb2YgYmF0Y2gudmFsdWVzKCkpIGIubiA9IDA7IHJldHVybjsgfSBjb25zdCB7IHUgfSA9IFBELCBoID0gcGFydHMuaDtcclxuICAgICAgZ2wudXNlUHJvZ3JhbShQRC5wKTsgZ2wudW5pZm9ybU1hdHJpeDRmdih1LlZQLCBmYWxzZSwgVlApOyBnbC51bmlmb3JtM2Z2KHUuQywgaC5jKTsgZ2wudW5pZm9ybTNmdih1LlMsIGgucyk7IGdsLnVuaWZvcm0zZnYodS5QQSwgZGF5ID8gci5vZmYgOiByLm9uKTsgZ2wudW5pZm9ybTNmdih1LkUsIGV5ZSk7IGdsLmJpbmRWZXJ0ZXhBcnJheShwYXJ0cy52YW8pOyBnbC5iaW5kQnVmZmVyKGdsLkFSUkFZX0JVRkZFUiwgaW5zdCk7XHJcbiAgICAgIGZvciAoY29uc3QgW25hbWUsIGJdIG9mIGJhdGNoKSB7XHJcbiAgICAgICAgaWYgKCFiLm4pIGNvbnRpbnVlOyBjb25zdCB0ID0gaC50YWJsZVtuYW1lXTsgaWYgKCF0KSB7IGNvbnNvbGUud2Fybignbm8gcGFydCcsIG5hbWUpOyBiLm4gPSAwOyBjb250aW51ZTsgfVxyXG4gICAgICAgIGdsLmJ1ZmZlckRhdGEoZ2wuQVJSQVlfQlVGRkVSLCBiLmQuc3ViYXJyYXkoMCwgYi5uICogMTYpLCBnbC5TVFJFQU1fRFJBVyk7IGZvciAobGV0IGkgPSAwOyBpIDwgNDsgaSsrKSBnbC52ZXJ0ZXhBdHRyaWJQb2ludGVyKDQgKyBpLCA0LCBnbC5GTE9BVCwgZmFsc2UsIDY0LCBpICogMTYpO1xyXG4gICAgICAgIGdsLmRyYXdFbGVtZW50c0luc3RhbmNlZChnbC5UUklBTkdMRVMsIHRbMV0sIGdsLlVOU0lHTkVEX1NIT1JULCB0WzBdICogMiwgYi5uKTsgRS5zdGF0cy5kcmF3cysrOyBFLnN0YXRzLnRyaXMgKz0gKHRbMV0gLyAzKSAqIGIubjsgYi5uID0gMDtcclxuICAgICAgfVxyXG4gICAgfSxcclxuICAgIC8vIHNvZnQgc2hhZG93cyAoa2luZCAwKSwgbGlnaHQgY29uZXMgKDEpLCByaW5ncyAoMiksIHNvZnQgYm94ZXMgKDMpLiBhID0gMSBjb3ZlcnMsIGEgPSAwIGFkZHMgbGlnaHRcclxuICAgIGdsb3cobSwgcmdiLCBhLCBraW5kLCBwMSwgcDIsIHN0cmVuZ3RoKSB7IGlmIChmeC5uID09PSAyNTYpIHJldHVybjsgY29uc3QgbyA9IGZ4Lm4rKyAqIDIwLCBkID0gZnguZDsgZm9yIChsZXQgaSA9IDA7IGkgPCAxMjsgaSsrKSBkW28gKyBpXSA9IG1baV07IGRbbyArIDEyXSA9IHJnYlswXTsgZFtvICsgMTNdID0gcmdiWzFdOyBkW28gKyAxNF0gPSByZ2JbMl07IGRbbyArIDE1XSA9IGE7IGRbbyArIDE2XSA9IGtpbmQ7IGRbbyArIDE3XSA9IHAxOyBkW28gKyAxOF0gPSBwMjsgZFtvICsgMTldID0gc3RyZW5ndGg7IH0sXHJcbiAgICBmbHVzaEZ4KCkge1xyXG4gICAgICBpZiAoIWZ4Lm4pIHJldHVybjsgZ2wudXNlUHJvZ3JhbShQWC5wKTsgZ2wudW5pZm9ybU1hdHJpeDRmdihQWC51LlZQLCBmYWxzZSwgVlApOyBnbC5iaW5kVmVydGV4QXJyYXkocXVhZFZhbyk7IGdsLmJpbmRCdWZmZXIoZ2wuQVJSQVlfQlVGRkVSLCBpbnN0KTsgZ2wuYnVmZmVyRGF0YShnbC5BUlJBWV9CVUZGRVIsIGZ4LmQuc3ViYXJyYXkoMCwgZngubiAqIDIwKSwgZ2wuU1RSRUFNX0RSQVcpOyBmb3IgKGxldCBpID0gMDsgaSA8IDU7IGkrKykgZ2wudmVydGV4QXR0cmliUG9pbnRlcig0ICsgaSwgNCwgZ2wuRkxPQVQsIGZhbHNlLCA4MCwgaSAqIDE2KTtcclxuICAgICAgZ2wuZW5hYmxlKGdsLkJMRU5EKTsgZ2wuYmxlbmRGdW5jKGdsLk9ORSwgZ2wuT05FX01JTlVTX1NSQ19BTFBIQSk7IGdsLmRlcHRoTWFzayhmYWxzZSk7IGdsLmRpc2FibGUoZ2wuQ1VMTF9GQUNFKTsgZ2wuZHJhd0FycmF5c0luc3RhbmNlZChnbC5UUklBTkdMRV9TVFJJUCwgMCwgNCwgZngubik7IGdsLmVuYWJsZShnbC5DVUxMX0ZBQ0UpOyBnbC5kZXB0aE1hc2sodHJ1ZSk7IGdsLmRpc2FibGUoZ2wuQkxFTkQpOyBFLnN0YXRzLmRyYXdzKys7IGZ4Lm4gPSAwO1xyXG4gICAgfSxcclxuICB9O1xyXG4gIHJldHVybiBFO1xyXG59XHJcbi8vIHRoZSBzYW1lIGN1cnZlIG9uIHRoZSBDUFUsIGZvciB0aGluZ3MgdGhhdCBzdGFuZCBvbiB0aGUgcGFwZXJcclxuZXhwb3J0IGNvbnN0IHJpc2VBdCA9IChSLCB6KSA9PiB7IGNvbnN0IGQgPSBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCAoeiAtIFJbMF0gLSBSWzFdKSAvIFJbMl0pKSwgdSA9IGQgLSAxLCBlID0gTWF0aC5taW4oMSwgTWF0aC5tYXgoMCwgKFJbM10gLSB6KSAvIDMpKTsgcmV0dXJuICgxICsgMi40ICogdSAqIHUgKiB1ICsgMS40ICogdSAqIHUpICogZSAqIGUgKiAoMyAtIDIgKiBlKTsgfTtcclxuIiwgIi8vIFdoZXJlIHRoZSBjYW1lcmEsIHRoZSByb2xsIGFuZCB0aGUgY29sb3VyIGFyZSBmb3IgYW55IHBvaW50IHMgb2YgdGhlIHdhbGsgKDMuNSA9IGhhbGZ3YXkgZnJvbSBjaGFwdGVyIDMgdG8gNCkuXHJcbmltcG9ydCB7IEwsIFcgfSBmcm9tICcuL21hcC5qcyc7XHJcbmltcG9ydCB7IGNsYW1wLCBtaXggfSBmcm9tICcuL21hdGguanMnO1xyXG5leHBvcnQgY29uc3QgRk9WID0gMC40MjtcclxuLy8gdiA9IHsgc3Bhbjogd29ybGQgaGVpZ2h0IGluIHZpZXcsIHN4LCBzeTogbGVucyBzaGlmdCwgcGl0Y2gsIHlhdywgeDogYWltIH1cclxuZXhwb3J0IGZ1bmN0aW9uIGNhbWVyYShzLCB2KSB7XHJcbiAgY29uc3QgeiA9IC0ocyAqIEwgKyAodi56ID8/IDkuNCkpLCBkID0gdi5zcGFuIC8gMiAvIE1hdGgudGFuKEZPViAvIDIpLCBwID0gdi5waXRjaCA/PyAwLjc0LCB5ID0gdi55YXcgPz8gMCwgYXQgPSBbdi54ID8/IDAsIHYueSA/PyAwLjYsIHpdO1xyXG4gIHJldHVybiB7IGF0LCBleWU6IFthdFswXSArIE1hdGguc2luKHkpICogTWF0aC5jb3MocCkgKiBkLCBhdFsxXSArIE1hdGguc2luKHApICogZCwgYXRbMl0gKyBNYXRoLmNvcyh5KSAqIE1hdGguY29zKHApICogZF0sIGZvdjogRk9WLCBzeDogdi5zeCA/PyAwLCBzeTogdi5zeSA/PyAwIH07XHJcbn1cclxuLy8gaG93IG11Y2ggcGFwZXIgaXMgc3RpbGwgcm9sbGVkIHVwLCBhbmQgd2hlcmUgdGhlIHJvbGwgdG91Y2hlcyB0aGUgdGFibGUuIG9wZW46IDAuLjEsIHRoZSBvcGVuaW5nIHNob3RcclxuZXhwb3J0IGNvbnN0IHJvbGwgPSAocywgbiwgb3BlbiA9IDEpID0+IHsgY29uc3QgeiA9IC0ocyAqIEwgKyBMICsgNS40KSwgZW5kID0gLShuICogTCkgKyAyLjUsIHp6ID0gTWF0aC5tYXgoeiwgZW5kKSwgbGVmdCA9IGNsYW1wKCh6eiArIG4gKiBMKSAvIChuICogTCkpOyByZXR1cm4geyB6OiBvcGVuIDwgMSA/IG1peCgxLjIsIHp6LCBvcGVuKSA6IHp6LCByOiAwLjMgKyAwLjU1ICogTWF0aC5zcXJ0KGxlZnQpIH07IH07XHJcbmV4cG9ydCBjb25zdCB3b3JsZCA9IChzLCBuLCB3YWxrZWQsIG9wZW4gPSAxLCBuZWFyID0gMS4zKSA9PiAoeyByb2xsOiBbcm9sbChzLCBuLCBvcGVuKS56LCAwLjcsIDUuNiwgLShzICogTCkgKyBuZWFyXSwgZnJvbnQ6IG9wZW4gPCAxID8gbWl4KDIsIC0ocyAqIEwgKyBMIC0gMC42KSwgY2xhbXAob3BlbiAqIDEuMjUgLSAwLjI1KSkgOiAtKHMgKiBMICsgTCAtIDAuNiksIHdhbGtlZCwgaW5rOiBbMC4xMywgMC4xNywgMC4yOV0gfSk7XHJcbmV4cG9ydCB7IFcsIEwgfTtcclxuIiwgIi8vIFRoZSB0d28gd2Fsa2Vycy4gQmVhbiBib2R5IGFuZCBub29kbGUgbGltYnMgZm9yIEFyeWFuLCBhIHNtYWxsIHRpbiByb2JvdCB0aGF0XG4vLyBnYWlucyBvbmUgcGFydCBwZXIgY2hhcHRlci4gQm90aCBhcmUgcG9zZWQgZXZlcnkgZnJhbWUgZnJvbSBhIGZldyBudW1iZXJzLlxuaW1wb3J0IHsgdHJzLCBtdWwsIGFwcGx5LCByb2QsIG1peCwgY2xhbXAsIGhleExpbiB9IGZyb20gJy4vbWF0aC5qcyc7XG5jb25zdCBJTksgPSBbMC4wNTUsIDAuMDc1LCAwLjJdLCBZRUwgPSBoZXhMaW4oJyNmZmM0MmUnKTtcbmV4cG9ydCBjb25zdCBWRVJNSUxJT04gPSBoZXhMaW4oJyNmMDQ0MmInKTtcblxuLy8gTmFtZWQgcG9zZXM6IGhhbmRzIGFuZCBmZWV0IGluIGJvZHkgc3BhY2UsIHRpbHQgPSBob3cgZmFyIGhlIGxpZXMgb24gaGlzIHNpZGVcbmNvbnN0IFAgPSB7XG4gIGhhbmc6IHsgdDogMS4xMiwgaDogW1stMC45OCwgMC4zNiwgMC4yXSwgWzAuOTIsIDAuNSwgMC4yNV1dLCBmOiBbWy0wLjQyLCAtMS4xMiwgMC4xXSwgWzAuMzQsIC0xLjIsIDAuMDVdXSB9LFxuICB1cDogeyB0OiAwLjA1LCBoOiBbWy0wLjYyLCAxLjEyLCAwLjJdLCBbMC42MiwgMS4xMiwgMC4yXV0sIGY6IFtbLTAuMjQsIC0xLjA4LCAwLjA4XSwgWzAuMjYsIC0xLjAyLCAwLjA1XV0gfSxcbiAgc25lYWs6IHsgdDogMC4xOCwgaDogW1stMC41LCAwLjIsIDAuNjJdLCBbMC41MiwgMC4yOCwgMC42Nl1dLCBmOiBbWy0wLjM0LCAtMS4wLCAwLjEyXSwgWzAuNDIsIC0wLjg2LCAwLjFdXSB9LFxuICByZWFjaDogeyB0OiAwLjU1LCBoOiBbWy0wLjgsIC0wLjEsIDAuMl0sIFsxLjAyLCAwLjQyLCAwLjNdXSwgZjogW1stMC41LCAtMS4wMiwgMC4wMl0sIFswLjAyLCAtMS4xNiwgMC4xXV0gfSxcbiAgc2hydWc6IHsgdDogMC4wMiwgaDogW1stMC44NiwgMC4xMiwgMC4zMl0sIFswLjg2LCAwLjEyLCAwLjMyXV0sIGY6IFtbLTAuMjIsIC0xLjEsIDAuMDZdLCBbMC4yMiwgLTEuMSwgMC4wNl1dIH0sXG4gIHBob25lOiB7IHQ6IDAuMTIsIGg6IFtbLTAuNiwgLTAuMjUsIDAuM10sIFswLjUsIDAuNSwgMC42Nl1dLCBmOiBbWy0wLjI0LCAtMS4wOCwgMC4wNV0sIFswLjI2LCAtMS4wMiwgMC4wOF1dIH0sXG4gIHByZXNzOiB7IHQ6IDAuMSwgaDogW1stMC41NSwgLTAuMSwgMC4zXSwgWzEuMCwgMC4zLCAtMC4xXV0sIGY6IFtbLTAuMjEsIC0wLjk4LCAwLjA0XSwgWzAuMjEsIC0wLjk4LCAwLjA0XV0gfSxcbiAgdGFrZTogeyB0OiAwLjA4LCBoOiBbWy0wLjksIDAuNjYsIDAuMDVdLCBbMC41NSwgLTAuMSwgMC4zXV0sIGY6IFtbLTAuMjEsIC0wLjk4LCAwLjA0XSwgWzAuMjEsIC0wLjk4LCAwLjA0XV0gfSxcbiAgY2F1Z2h0OiB7IHQ6IDAuMDIsIGg6IFtbLTAuNjgsIDAuNzIsIDAuMTZdLCBbMC42OCwgMC43MiwgMC4xNl1dLCBmOiBbWy0wLjI0LCAtMC45OCwgMC4wNF0sIFswLjI0LCAtMC45OCwgMC4wNF1dIH0sXG4gIHN0ZWVyOiB7IHQ6IDAuMDQsIGg6IFtbMC42MiwgMC40MiwgMC4zNF0sIFswLjk4LCAwLjYyLCAtMC4wMl1dLCBmOiBbWy0wLjIxLCAtMC45OCwgMC4wNF0sIFswLjIxLCAtMC45OCwgMC4wNF1dIH0sXG4gIGhvbGQ6IHsgdDogMCwgaDogW1stMC40MiwgMS4xMiwgMC4yNF0sIFswLjQyLCAxLjEyLCAwLjI0XV0sIGY6IFtbLTAuMjEsIC0wLjk4LCAwLjA0XSwgWzAuMjEsIC0wLjk4LCAwLjA0XV0gfSxcbiAgY2hlZXI6IHsgdDogMCwgaDogW1stMC42MiwgMC45NSwgMC4yXSwgWzAuNjIsIDAuOTUsIDAuMl1dLCBmOiBbWy0wLjIxLCAtMC45OCwgMC4wNF0sIFswLjIxLCAtMC45OCwgMC4wNF1dIH0sXG4gIHN0YW5kOiB7IHQ6IDAsIGg6IFtbLTAuNiwgLTAuMywgMC4yXSwgWzAuNiwgLTAuMywgMC4yXV0sIGY6IFtbLTAuMjEsIC0wLjk4LCAwLjA0XSwgWzAuMjEsIC0wLjk4LCAwLjA0XV0gfSxcbn07XG5jb25zdCBMMyA9IChhLCBiLCBrKSA9PiBbbWl4KGFbMF0sIGJbMF0sIGspLCBtaXgoYVsxXSwgYlsxXSwgayksIG1peChhWzJdLCBiWzJdLCBrKV07XG5leHBvcnQgY29uc3QgYmxlbmQgPSAoYSwgYiwgaykgPT4geyBhID0gdHlwZW9mIGEgPT09ICdzdHJpbmcnID8gUFthXSA6IGE7IGIgPSB0eXBlb2YgYiA9PT0gJ3N0cmluZycgPyBQW2JdIDogYjsgcmV0dXJuIHsgdDogbWl4KGEudCwgYi50LCBrKSwgaDogW0wzKGEuaFswXSwgYi5oWzBdLCBrKSwgTDMoYS5oWzFdLCBiLmhbMV0sIGspXSwgZjogW0wzKGEuZlswXSwgYi5mWzBdLCBrKSwgTDMoYS5mWzFdLCBiLmZbMV0sIGspXSB9OyB9O1xuXG4vLyB0aGUgc2FtZSBwb3NlIHdpdGggYm90aCBmZWV0IG9uIHRoZSBmbG9vclxuZXhwb3J0IGNvbnN0IGdyb3VuZCA9IChwLCBrKSA9PiB7IHAgPSB0eXBlb2YgcCA9PT0gJ3N0cmluZycgPyBQW3BdIDogcDsgcmV0dXJuIHsgdDogbWl4KHAudCwgTWF0aC5taW4ocC50LCAwLjYpICogMC4xOCwgayksIGg6IHAuaCwgZjogW0wzKHAuZlswXSwgUC5zdGFuZC5mWzBdLCBrKSwgTDMocC5mWzFdLCBQLnN0YW5kLmZbMV0sIGspXSB9OyB9O1xuLy8gb25lIHN0ZXAgb2YgYSB0cm90OiBmZWV0IHN3aW5nLCBoYW5kcyBzd2luZyBhZ2FpbnN0IHRoZW1cbmV4cG9ydCBjb25zdCBzdHJpZGUgPSAocCwgYSwgaykgPT4geyBjb25zdCBzID0gTWF0aC5zaW4oYSksIGMgPSBNYXRoLmNvcyhhKSwgdXAgPSAodikgPT4gTWF0aC5tYXgoMCwgdikgKiAwLjI0ICogazsgcmV0dXJuIHsgdDogcC50LCBoOiBbW3AuaFswXVswXSwgcC5oWzBdWzFdLCBwLmhbMF1bMl0gLSBzICogMC4zICoga10sIFtwLmhbMV1bMF0sIHAuaFsxXVsxXSwgcC5oWzFdWzJdICsgcyAqIDAuMyAqIGtdXSwgZjogW1twLmZbMF1bMF0sIHAuZlswXVsxXSArIHVwKGMpLCBwLmZbMF1bMl0gKyBzICogMC40ICoga10sIFtwLmZbMV1bMF0sIHAuZlsxXVsxXSArIHVwKC1jKSwgcC5mWzFdWzJdIC0gcyAqIDAuNCAqIGtdXSB9OyB9O1xuXG4vLyB0d28tYm9uZSBsaW1iIHRocm91Z2ggYSBzb2Z0IGVsYm93XG5mdW5jdGlvbiBsaW1iKEUsIE0sIGEsIGIsIGxlbiwgYmVuZCwgciwgYywgZW5kUGFydCwgZW5kUm90KSB7XG4gIGNvbnN0IGR4ID0gYlswXSAtIGFbMF0sIGR5ID0gYlsxXSAtIGFbMV0sIGR6ID0gYlsyXSAtIGFbMl0sIGQgPSBNYXRoLmh5cG90KGR4LCBkeSwgZHopIHx8IDFlLTUsIHEgPSBNYXRoLm1pbihkLCBsZW4gKiAwLjk5OSksIGsgPSBxIC8gZDtcbiAgY29uc3QgZSA9IFthWzBdICsgZHggKiBrLCBhWzFdICsgZHkgKiBrLCBhWzJdICsgZHogKiBrXSwgcyA9IE1hdGguc3FydChNYXRoLm1heCgwLCAobGVuICogbGVuIC0gcSAqIHEpIC8gNCkpICogMC45O1xuICBjb25zdCBtID0gWyhhWzBdICsgZVswXSkgLyAyICsgYmVuZFswXSAqIHMsIChhWzFdICsgZVsxXSkgLyAyICsgYmVuZFsxXSAqIHMsIChhWzJdICsgZVsyXSkgLyAyICsgYmVuZFsyXSAqIHNdO1xuICBFLnB1dCgncm9kJywgbXVsKE0sIHJvZChhLCBtLCByKSksIGMpOyBFLnB1dCgncm9kJywgbXVsKE0sIHJvZChtLCBlLCByICogMC45NCkpLCBjKTsgRS5wdXQoJ2JhbGwnLCBtdWwoTSwgdHJzKG1bMF0sIG1bMV0sIG1bMl0sIDAsIDAsIDAsIHIpKSwgYyk7XG4gIEUucHV0KGVuZFBhcnQsIG11bChNLCB0cnMoZVswXSwgZVsxXSwgZVsyXSwgLi4uZW5kUm90KSkpO1xufVxuXG4vLyBvOiB7IHgseSx6LCB5YXcsIHN3aW5nLCBwb3NlLCB0LCBsb29rOlt4LHldLCBmZWFyIDAuLjEsIHN0aWxsLCB3aG8gfVxuZXhwb3J0IGZ1bmN0aW9uIHBlcnNvbihFLCBvKSB7XG4gIGNvbnN0IHdobyA9IG8ud2hvID8/ICdhcnlhbicsIHQgPSBvLnQsIHcgPSBvLnN0aWxsID8gMCA6IDEsIHAgPSB0eXBlb2Ygby5wb3NlID09PSAnc3RyaW5nJyA/IFBbby5wb3NlXSA6IG8ucG9zZSwgd29iID0gTWF0aC5zaW4odCAqIDIuMSkgKiAwLjA2ICogdyAqICgwLjQgKyBwLnQpO1xuICBjb25zdCBNID0gbXVsKG8uYXQgPz8gdHJzKG8ueCwgby55LCBvLnosIDAsIG8ueWF3ID8/IDAsIChvLnN3aW5nID8/IDApKSwgdHJzKDAsIDAsIDAsIDAsIDAsIHAudCArIHdvYiwgby5zID8/IDEpKTtcbiAgRS5wdXQod2hvLCBNKTtcbiAgY29uc3Qga2ljayA9IChpLCBhKSA9PiBNYXRoLnNpbih0ICogMy4xICsgaSAqIDIuMikgKiBhICogdyAqICgwLjI1ICsgcC50ICogMC43NSArIChvLmZlYXIgPz8gMCkgKiAxLjYpLCBjID0gby5zbGVldmUgPz8gWUVMO1xuICBmb3IgKGNvbnN0IGkgb2YgWzAsIDFdKSB7XG4gICAgY29uc3QgcyA9IGkgPyAxIDogLTEsIGggPSBwLmhbaV0sIGYgPSBwLmZbaV07XG4gICAgbGltYihFLCBNLCBbMC4zNyAqIHMsIDAuMDYsIDAuMDVdLCBbaFswXSArIGtpY2soaSwgMC4wNSksIGhbMV0gKyBraWNrKGkgKyAzLCAwLjA5KSwgaFsyXV0sIDAuODIsIFswLjM1ICogcywgLTAuOCwgLTAuMzVdLCAwLjA4NSwgYywgby5oYW5kID8/ICdoYW5kJywgWzAsIDAsIGkgPyAtMC41IDogMC41LCBzLCAxLCAxXS5zbGljZSgwLCAzKSk7XG4gICAgbGltYihFLCBNLCBbMC4yICogcywgLTAuNSwgMC4wMl0sIFtmWzBdICsga2ljayhpICsgMSwgMC4wNyksIGZbMV0gKyBraWNrKGkgKyA1LCAwLjA1KSwgZlsyXV0sIDAuNzIsIFswLjI1ICogcywgMC4xLCAwLjldLCAwLjEsIG8ubGVncyA/PyBJTkssIG8uZm9vdCA/PyAnZm9vdCcsIFtwLnQgPiAwLjQgPyAwLjUgOiAwLCAwLjE4ICogcywgMF0pO1xuICB9XG4gIGNvbnN0IEwgPSBvLmxvb2sgPz8gWzAsIDBdLCBibGluayA9ICFvLnN0aWxsICYmICh0ICogMC4zMSkgJSAxID4gMC45NzUgPyAwLjEyIDogMSwgYmlnID0gMSArIChvLmZlYXIgPz8gMCkgKiAwLjM1O1xuICBpZiAoIW8ubm9FeWVzKSBmb3IgKGNvbnN0IHMgb2YgWy0xLCAxXSkgRS5wdXQoJ3B1cGlsJywgbXVsKE0sIHRycygwLjE1NSAqIHMgKyBjbGFtcChMWzBdLCAtMSwgMSkgKiAwLjA1LCAoby5leWVZID8/IDAuNDcpICsgY2xhbXAoTFsxXSwgLTEsIDEpICogMC4wNDUsIDAuMzg1LCAwLCAwLjMgKiBzLCAwLCAwLjA1NSAqIGJpZywgMC4wNzUgKiBiaWcgKiBibGluaywgMC4wMykpKTtcbiAgcmV0dXJuIE07XG59XG5leHBvcnQgZnVuY3Rpb24gYXJ5YW4oRSwgbykgeyBjb25zdCBNID0gcGVyc29uKEUsIG8pOyBFLnB1dChvLnBhY2sgPyAncGFjaycgOiAnc2F0Y2hlbCcsIE0pOyByZXR1cm4gTTsgfVxuXG4vLyBvOiB7IHgsIHksIHosIHlhdywgcywgdCwgbjogaG93IG1hbnkgY2hhcHRlcnMgaXQgaGFzIGxlYXJuZWQsIHN0ZXAsIGs6IHdhbGtpbmcgMC4uMSwgbG9vaywgcGFpbnQsIHNodXQ6IGV5ZSBjbG9zZWQgMC4uMSwgYXJtcyB9XG5leHBvcnQgZnVuY3Rpb24gcm9ib3QoRSwgbykge1xuICBjb25zdCB0ID0gby50LCBrID0gby5rID8/IDAsIGEgPSBvLnN0ZXAgPz8gMCwgbiA9IG8uZnJpZW5kID8gMy41IDogby5uLCBjID0gby5wYWludCA/PyBWRVJNSUxJT04sIGJvYiA9IE1hdGguYWJzKE1hdGguc2luKGEpKSAqIDAuMDUgKiBrICsgKG4gPyBNYXRoLnNpbih0ICogMi40KSAqIDAuMDEyIDogMCksIGRlYWQgPSBuIDwgMTtcbiAgY29uc3QgTSA9IG11bCh0cnMoby54LCBvLnksIG8ueiwgMCwgby55YXcgPz8gMCwgMCwgby5zID8/IDEpLCB0cnMoMCwgMC42MiArIGJvYiAtIChvLnRpbHQgPyAwLjMgKiBNYXRoLnNpbihvLnRpbHQpIDogMCksIDAsIDAsIDAsIE1hdGguc2luKGEpICogMC4wNSAqIGsgKyAoby50aWx0ID8/IDApKSk7XG4gIGZvciAoY29uc3QgaSBvZiBbMCwgMV0pIHsgY29uc3QgcyA9IGkgPyAxIDogLTEsIHEgPSBNYXRoLnNpbihhICsgaSAqIE1hdGguUEkpLCBmID0gWzAuMTggKiBzLCAtMC41IC0gYm9iICsgTWF0aC5tYXgoMCwgTWF0aC5jb3MoYSArIGkgKiBNYXRoLlBJKSkgKiAwLjEzICogaywgcSAqIDAuMiAqIGtdOyBFLnB1dCgncm9kJywgbXVsKE0sIHJvZChbMC4xNyAqIHMsIC0wLjI0LCAwXSwgZiwgMC4wNikpLCBbMC4xLCAwLjA3LCAwLjA2NV0pOyBFLnB1dCgncmZvb3QnLCBtdWwoTSwgdHJzKGZbMF0sIGZbMV0sIGZbMl0pKSwgYyk7IH1cbiAgRS5wdXQoJ3Jib2R5JywgTSwgYyk7IGlmIChuID49IDEpIHsgY29uc3QgYiA9ICh0ICogMS4xKSAlIDEsIHAgPSBiIDwgMC4xMiA/IGIgLyAwLjEyIDogYiA8IDAuMyA/IDEgLSAoYiAtIDAuMTIpIC8gMC4xOCA6IDA7IEUucHV0KCdyaGVhcnQnLCBtdWwoTSwgdHJzKDAsIDAsIDAsIDAsIDAsIDAsIDEgKyBwICogMC4xMikpLCBbMSwgMSwgMV0sIDAuMiArIHApOyB9XG4gIGlmIChuID49IDIpIEUucHV0KCdyY29kZScsIE0pOyBpZiAobiA+PSA2KSBFLnB1dCgncnNjYXJmJywgTSwgWzAuNzgsIDAuMDMsIDAuMDVdKTsgaWYgKG4gPj0gNykgRS5wdXQoJ3JjcmF0ZScsIE0pOyBpZiAobiA+PSA5KSBFLnB1dCgncmJlYWRzJywgTSk7XG4gIGNvbnN0IEwgPSBvLmxvb2sgPz8gWzAsIDBdLCBoZCA9IG11bChNLCB0cnMoMCwgMC4zNiwgMCwgZGVhZCA/IDAuNDIgOiAtY2xhbXAoTFsxXSwgLTEsIDEpICogMC4xNiwgY2xhbXAoTFswXSwgLTEsIDEpICogMC40MiwgZGVhZCA/IDAuMjQgOiBNYXRoLnNpbih0ICogMS4zKSAqIDAuMDMpKTsgRS5wdXQoJ3JoZWFkJywgaGQsIGMpO1xuICBpZiAobiA+PSAzKSB7IGNvbnN0IGJsID0gMSAtIChvLnNodXQgPz8gKCh0ICogMC4yNykgJSAxID4gMC45NjUgPyAwLjkgOiAwKSk7IEUucHV0KCdyZXllJywgbXVsKGhkLCB0cnMoMCwgMC4zICogKDEgLSBibCksIDAsIDAsIDAsIDAsIDEsIGJsLCAxKSkpOyBFLnB1dCgncHVwaWwnLCBtdWwoaGQsIHRycyhjbGFtcChMWzBdLCAtMSwgMSkgKiAwLjA3NSwgMC4zICsgY2xhbXAoTFsxXSwgLTEsIDEpICogMC4wNiwgMC40MSwgMCwgMCwgMCwgMC4wNzUsIDAuMDc1ICogYmwsIDAuMDIpKSk7IH0gZWxzZSBFLnB1dCgncmNyb3NzJywgaGQpO1xuICBpZiAobiA+PSA0KSBFLnB1dCgncnN0YXInLCBoZCwgWzEsIDEsIDFdLCAwLjEgKyAwLjEgKiBNYXRoLnNpbih0ICogMykpOyBpZiAobiA+PSAxMCkgRS5wdXQoJ3J2b2ljZScsIG11bChoZCwgdHJzKDAsIDAsIDAsIDAsIDAsIDAsIDEsIDEgKyAoby50YWxrID8/IDApICogMC41ICogTWF0aC5zaW4odCAqIDE5KSwgMSkpLCBbMSwgMSwgMV0sIDAuMSk7IGlmIChuID49IDEyKSBFLnB1dCgncmVhcnMnLCBoZCk7XG4gIGlmIChuID49IDggfHwgby5mcmllbmQpIGZvciAoY29uc3QgaSBvZiBbMCwgMV0pIHsgY29uc3QgcyA9IGkgPyAxIDogLTEsIHcgPSBvLmFybXM/LltpXSA/PyBbMC41NiAqIHMsIC0wLjI0LCAwLjE0ICsgTWF0aC5zaW4oYSArIGkgKiBNYXRoLlBJKSAqIDAuMiAqIGtdLCBtID0gWzAuNSAqIHMsICh3WzFdICsgMC4xMikgLyAyIC0gMC4wMiwgd1syXSAvIDIgLSAwLjA2XTsgRS5wdXQoJ3JvZCcsIG11bChNLCByb2QoWzAuMzggKiBzLCAwLjEyLCAwXSwgbSwgMC4wNSkpLCBbMC4xLCAwLjA3LCAwLjA2NV0pOyBFLnB1dCgncm9kJywgbXVsKE0sIHJvZChtLCB3LCAwLjA1KSksIFswLjEsIDAuMDcsIDAuMDY1XSk7IEUucHV0KCdyaGFuZCcsIG11bChNLCB0cnMod1swXSwgd1sxXSwgd1syXSwgMCwgMCwgcyAqIDAuMikpLCBjKTsgfVxuICByZXR1cm4gTTtcbn1cbmV4cG9ydCB7IFAgYXMgUE9TRVMgfTtcbiIsICIvLyBXaGF0IG1vdmVzIGluIGVhY2ggY2hhcHRlci4gRXZlcnl0aGluZyBpcyBkcmF3biBpbiB0aGUgcGFuZWwncyBvd24gY29vcmRpbmF0ZXM6XHJcbi8vIHggdG8gdGhlIHJpZ2h0LCB5IHVwIGZyb20gdGhlIHBhcGVyLCB6IGF3YXkgZnJvbSB0aGUgcmVhZGVyICgwIHRvIC0xNS41KS5cclxuaW1wb3J0IHsgQ0hBUFRFUlMsIFQsIEwsIGF0IH0gZnJvbSAnLi9tYXAuanMnO1xyXG5pbXBvcnQgeyB0cnMsIG11bCwgcm9kLCBtaXgsIGNsYW1wLCBzbW9vdGgsIGJhY2tPdXQsIGJvdW5jZU91dCwgaGV4TGluLCBkYW1wLCBUQVUgfSBmcm9tICcuL21hdGguanMnO1xyXG5pbXBvcnQgeyByaXNlQXQgfSBmcm9tICcuL2VuZ2luZS5qcyc7XHJcbmltcG9ydCB7IHJvYm90LCBhcnlhbiwgc3RyaWRlLCBQT1NFUyB9IGZyb20gJy4vY2FzdC5qcyc7XHJcbmNvbnN0IFJFRCA9IGhleExpbignI2YwNDQyYicpLCBZRUwgPSBoZXhMaW4oJyNmZmM0MmUnKSwgV0hJVEUgPSBbMC45MiwgMC45MywgMC45NV0sIElOSyA9IFswLjAxMywgMC4wMiwgMC4wNV0sIFdPT0QgPSBbMC40MiwgMC4yNCwgMC4xMV07XHJcbi8vIHdoYXQgdGhlIGRlbW9zIGFuZCB0aGUgcGFnZSB0ZWxsIHRoZSBzY2VuZVxyXG5leHBvcnQgY29uc3QgUyA9IHsga2lsbHM6IDAsIGRvd246IHt9LCByZWc6IG51bGwsIHJlZ0F0OiAtOSwgc2t5OiBudWxsLCBza3lBdDogLTksIGNoYW06IDAsIGNoYW1BdDogLTksIGZsYWc6IDAsIHBheTogeyBjYXBzOiBbXSwgZmxhc2g6IC05IH0sIGFzazogbnVsbCwgYXNrQXQ6IC05LCBnYXRlOiBudWxsLCBnYXRlQXQ6IC05LCBvZGQ6IDAuNCwgYm90OiBmYWxzZSwgbGluZTogW10sIGxpbmVBdDogMCwgdGFnczogW10sIHNheTogbnVsbCwgc2F5QXQ6IC05IH07XHJcbmNvbnN0IGlkcyA9IE9iamVjdC5mcm9tRW50cmllcyhDSEFQVEVSUy5tYXAoKGMsIGkpID0+IFtjLmlkLCBpXSkpO1xyXG4vLyB0aGUgcGFpbnQgdGhlIHJvYm90IHdlYXJzIG9uY2UgaXQgY2FuIGNoYW5nZSBjb2xvdXIgKGZyb20gY2hhcHRlciA1IG9uKVxyXG5leHBvcnQgY29uc3QgUEFJTlQgPSB7IHN3YW1wOiAnIzJmOWU0NCcsIHJpZGdlOiAnI2YwNDQyYicsIHJpdmVyOiAnI2ZmOGEzZCcsIGNhbnlvbjogJyNmZmM0MmUnLCBzdG9ybTogJyNmZmQyM2YnLCBqdW5nbGU6ICcjZmY3YTU5JywgY2FtcDQ6ICcjZjA0NDJiJywgY2l0eTogJyNmZmIzZDEnLCBlZGdlOiAnI2YwNDQyYicgfTtcclxuXHJcbmV4cG9ydCBmdW5jdGlvbiBwYWludGVyKEUsIFIpIHtcclxuICBsZXQgb3ogPSAwOyBjb25zdCBLID0ge1xyXG4gICAgc2V0KGkpIHsgb3ogPSBhdChpKTsgfSwgdXA6ICh6KSA9PiByaXNlQXQoUiwgeiArIG96KSwgcG9zOiAoeCwgeSwgeikgPT4gW3gsIHkgKiBLLnVwKHopLCB6ICsgb3pdLFxyXG4gICAgcHV0KHBhcnQsIHgsIHksIHosIHJ4ID0gMCwgcnkgPSAwLCByeiA9IDAsIHMgPSAxLCBjLCBnbG93KSB7IGNvbnN0IHUgPSBLLnVwKHopOyBpZiAodSA8IDAuMDMpIHJldHVybjsgY29uc3QgcSA9IEFycmF5LmlzQXJyYXkocykgPyBzIDogW3MsIHMsIHNdOyBFLnB1dChwYXJ0LCB0cnMoeCwgeSAqIHUsIHogKyBveiwgcngsIHJ5LCByeiwgcVswXSwgcVsxXSAqIE1hdGgubWluKDEsIHUpLCBxWzJdKSwgYywgZ2xvdyk7IH0sXHJcbiAgICBsaW5lKGEsIGIsIHIsIGMsIGdsb3cpIHsgY29uc3QgcCA9IEsucG9zKC4uLmEpLCBxID0gSy5wb3MoLi4uYik7IEUucHV0KCdyb2QnLCByb2QocCwgcSwgciksIGMsIGdsb3cpOyB9LFxyXG4gICAgZ2xvdyh4LCB5LCB6LCByLCBjLCBrID0gMSwgc29mdCA9IDApIHsgY29uc3QgdSA9IEsudXAoeik7IGlmICh1ID4gMC4zKSBFLmdsb3codHJzKHgsIHkgKiB1LCB6ICsgb3osIC0wLjc0LCAwLCAwLCByLCByLCAxKSwgYywgMCwgMCwgc29mdCwgMCwgayAqIHUpOyB9LCAvLyBsaWdodCwgZmFjaW5nIHRoZSBjYW1lcmFcclxuICAgIHNoYWRlKHgsIHksIHosIHIsIGsgPSAwLjUpIHsgY29uc3QgdSA9IEsudXAoeik7IEUuZ2xvdyh0cnMoeCArIHIgKiAwLjIsIHkgKiB1ICsgMC4wMywgeiArIG96LCAtTWF0aC5QSSAvIDIsIDAsIDAsIHIsIHIgKiAwLjgsIDEpLCBbMC4wMiwgMC4wMiwgMC4wNl0sIDEsIDAsIDAuMSwgMCwgayAqIHUpOyB9LFxyXG4gICAgcGluKHgsIHksIHosIHQsIGMgPSBSRUQsIHMgPSAwLjgpIHsgSy5wdXQoJ3BpbicsIHgsIHkgKyAwLjEyICsgTWF0aC5hYnMoTWF0aC5zaW4odCAqIDIuNikpICogMC4xNiwgeiwgMCwgMC4zLCAwLCBzLCBjKTsgfSxcclxuICAgIHRhZyh4LCB5LCB6LCB0ZXh0LCBraW5kID0gJycpIHsgaWYgKEsudXAoeikgPiAwLjYpIFMudGFncy5wdXNoKHsgcDogSy5wb3MoeCwgeSwgeiksIHRleHQsIGtpbmQgfSk7IH0sXHJcbiAgfTsgcmV0dXJuIEs7XHJcbn1cclxuY29uc3QgYWxvbmcgPSAocHRzLCB1KSA9PiB7IGNvbnN0IGYgPSBjbGFtcCh1KSAqIChwdHMubGVuZ3RoIC0gMSksIGkgPSBNYXRoLm1pbihwdHMubGVuZ3RoIC0gMiwgTWF0aC5mbG9vcihmKSksIGEgPSBwdHNbaV0sIGIgPSBwdHNbaSArIDFdLCBrID0gZiAtIGk7IHJldHVybiBhLm1hcCgodiwgcSkgPT4gbWl4KHYsIGJbcV0sIGspKTsgfTtcclxuY29uc3QgZmlyZSA9IChLLCB4LCB5LCB6LCB0LCBzID0gMSkgPT4geyBmb3IgKGxldCBpID0gMDsgaSA8IDM7IGkrKykgSy5wdXQoJ2ZsYW1lJywgeCArIE1hdGguc2luKHQgKiA3ICsgaSAqIDIpICogMC4wNCArIChpIC0gMSkgKiAwLjEsIHkgKyAwLjEyLCB6ICsgKGkgJSAyKSAqIDAuMDUsIDAsIHQgKyBpLCBNYXRoLnNpbih0ICogOSArIGkpICogMC4xMiwgcyAqICgwLjggKyAwLjI1ICogTWF0aC5zaW4odCAqIDExICsgaSAqIDEuNykgKyAoaSA9PT0gMSA/IDAuMzUgOiAwKSksIFsxLCAwLjYyLCAwLjNdLCAwLjYpOyBLLmdsb3coeCwgeSArIDAuNSwgeiwgMS42ICogcywgWzEsIDAuNDUsIDAuMTJdLCAwLjM0ICsgMC4wNiAqIE1hdGguc2luKHQgKiAxMykpOyB9O1xyXG5jb25zdCBiaXJkcyA9IChLLCB0LCBjeCwgeSwgY3osIGMgPSBXSElURSwgbiA9IDMpID0+IHsgZm9yIChsZXQgaSA9IDA7IGkgPCBuOyBpKyspIHsgY29uc3QgYSA9IHQgKiAwLjM1ICsgaSAqIDAuNTUsIHggPSBjeCArIE1hdGguY29zKGEpICogMi42LCB6ID0gY3ogKyBNYXRoLnNpbihhKSAqIDEuOCwgZiA9IE1hdGguc2luKHQgKiA5ICsgaSkgKiAwLjUsIGggPSB5ICsgaSAqIDAuMjIgKyBNYXRoLnNpbih0ICsgaSkgKiAwLjEsIGQgPSAtYSAtIDAuMjsgZm9yIChjb25zdCBzIG9mIFstMSwgMV0pIEsucHV0KCdzbGFiJywgeCArIE1hdGguc2luKGQpICogMCwgaCArIE1hdGguYWJzKGYpICogMC4wNSwgeiwgMCwgZCArIChzID4gMCA/IDAgOiBNYXRoLlBJKSwgMC4yNSArIGYsIFswLjM0LCAwLjAyLCAwLjE1XSwgYyk7IH0gfTtcclxuXHJcbmV4cG9ydCBjb25zdCBMSUZFID0ge1xyXG4gIGNhbXAoSywgbykgeyBmaXJlKEssIDAuOSwgby55KDAuOSwgLTcuMyksIC03LjMsIG8udCwgMC43NSk7IGJpcmRzKEssIG8udCwgLTEuNSwgMy42LCAtOS41KTsgfSxcclxuICBiZWFjaChLLCBvLCBFKSB7IC8vIHNtYWxsIHRpbiByb2JvdHMgb24gcGF0cm9sOyBldmVyeSBzaG90IGlzIGFuIGFyYywgYW5kIGhlIGhvcHMgb3ZlciBpdFxyXG4gICAgY29uc3QgdCA9IG8udCwgaGltID0gby5oaW07IGZvciAobGV0IGkgPSAwOyBpIDwgMzsgaSsrKSB7IGNvbnN0IGRvd24gPSBvLnQgLSAoUy5kb3duW2ldID8/IC05OSksIGQgPSBjbGFtcChkb3duIC8gMC41KSwgYmFjayA9IGRvd24gPiA5OyBpZiAoYmFjaykgZGVsZXRlIFMuZG93bltpXTsgY29uc3QgeCA9IFstMC45LCAyLjUsIC0wLjJdW2ldICsgTWF0aC5zaW4odCAqIDAuNSArIGkgKiAyLjEpICogMC43LCB6ID0gWy01LjQsIC05LjksIC0xMi4yXVtpXSwgeSA9IG8ueSh4LCB6KSwgZGlyID0gTWF0aC5hdGFuMihoaW1bMF0gLSB4LCBoaW1bMl0gLSB6KTsgSy5zaGFkZSh4LCB5LCB6LCAwLjM0KTsgY29uc3QgdSA9IEsudXAoeik7IGlmICh1IDwgMC4wNSkgY29udGludWU7IGNvbnN0IHAgPSBLLnBvcyh4LCB5LCB6KTsgcm9ib3QoRSwgeyB4OiBwWzBdLCB5OiBwWzFdLCB6OiBwWzJdLCB5YXc6IGRvd24gPCA5ID8gZGlyICsgMC40IDogZGlyLCB0LCBuOiAwLjUsIHM6IDAuNTIgKiB1LCBzdGVwOiB0ICogNSwgazogZG93biA8IDkgPyAwIDogMSwgcGFpbnQ6IFtbMC4xLCAwLjI4LCAwLjQyXSwgWzAuNDUsIDAuMiwgMC4wOF0sIFswLjIsIDAuMjIsIDAuM11dW2ldLCB0aWx0OiBkb3duIDwgOSA/IGJvdW5jZU91dChkKSAqIDEuNSA6IDAgfSk7IGlmIChkb3duID4gOSkgSy5wdXQoJ2d1bicsIHggKyBNYXRoLnNpbihkaXIpICogMC4yICsgTWF0aC5jb3MoZGlyKSAqIDAuMiwgeSArIDAuMzQsIHogKyBNYXRoLmNvcyhkaXIpICogMC4yIC0gTWF0aC5zaW4oZGlyKSAqIDAuMiwgMCwgZGlyLCAwLCAwLjYpO1xyXG4gICAgICBjb25zdCBiZWF0ID0gMy4xLCBiID0gKCh0ICsgaSAqIDEuMDMpICUgYmVhdCkgLyAxLjE1OyBpZiAoYiA8IDEgJiYgZG93biA+IDkgJiYgby5tYWluKSB7IGNvbnN0IGggPSAwLjUgKyBNYXRoLnNpbihiICogTWF0aC5QSSkgKiAxLjE7IEsucHV0KCdiYWxsJywgbWl4KHgsIGhpbVswXSArIChoaW1bMF0gLSB4KSAqIDAuMjUsIGIpLCBtaXgoeSwgaGltWzFdLCBiKSArIGggKiAoMSAtIGIgKiAwLjQpLCBtaXgoeiwgaGltWzJdICsgKGhpbVsyXSAtIHopICogMC4yNSwgYiksIDAsIDAsIDAsIDAuMDc1LCBZRUwsIDAuNyk7IH0gfVxyXG4gICAgaWYgKG8ubWFpbikgZm9yIChsZXQgaSA9IDA7IGkgPCA1OyBpKyspIHsgY29uc3QgYSA9IChpIC0gMikgKiAwLjI3OyBLLnB1dCgnaGVhcnQnLCBoaW1bMF0gKyBhLCBoaW1bMV0gKyAyLjA1ICsgMC4wNyAqIE1hdGguY29zKGEgKiA0KSArIChvLmhvcCA+IDAuMDUgPyAwLjA1IDogMCksIGhpbVsyXSwgLTAuNCwgMCwgMCwgMC4yMSwgWzAuODUsIDAuMDUsIDAuMDVdLCAwLjEyKTsgfSB9LFxyXG4gIG1hY2hpbmUoSywgbykgeyBjb25zdCBpID0gWydBJywgJ1gnLCAnTCcsICdQQycsICdTVyddLmluZGV4T2YoUy5yZWcpLCBhID0gby50IC0gUy5yZWdBdDsgaWYgKGkgPj0gMCAmJiBhIDwgNSkgeyBjb25zdCB4ID0gLTUuMCArIGkgKiAxLjA4LCB5ID0gby55KHgsIC0xMC42NSkgKyAxLjU1OyBLLnBpbih4LCB5LCAtMTAuNjUsIGEsIFJFRCk7IEsuZ2xvdyh4LCB5IC0gMC44LCAtMTAuNCwgMS4xLCBbMSwgMC42LCAwLjJdLCAwLjQgKiBzbW9vdGgoMCwgMC4yLCBhKSk7IH0gSy5nbG93KC0yLjc1LCAwLjQ1LCAtNy42LCAxLjYsIFswLjEsIDAuNywgMC42NV0sIDAuMTYgKyAwLjA1ICogTWF0aC5zaW4oby50ICogMS40KSk7IGJpcmRzKEssIG8udCwgMS41LCA0LjIsIC0xMSwgWzAuNSwgMC4xMiwgMC4wNl0pOyB9LFxyXG4gIGhhbmRzKEssIG8pIHsgLy8gdHdvIGRvdHM6IHRoZSBzaGFreSBmaW5nZXJ0aXAgYW5kIHRoZSBwb2ludGVyIHRoYXQgZ29lcyBhIHNldmVudGggb2YgdGhlIHdheSBlYWNoIGZyYW1lXHJcbiAgICBjb25zdCBnID0gby5kb3Q7IGlmIChnKSB7IGNvbnN0IHkgPSBvLnkoZy54LCBnLnopLCBzeCA9IGcuaHggKyBNYXRoLnNpbihvLnQgKiAzMSkgKiAwLjE0ICsgTWF0aC5zaW4oby50ICogNDcpICogMC4xLCBzeiA9IGcuaHogKyBNYXRoLmNvcyhvLnQgKiAzNykgKiAwLjEyLCBzeSA9IG8ueShzeCwgc3opOyBLLnB1dCgnYmFsbCcsIHN4LCBzeSArIDAuMTIsIHN6LCAwLCAwLCAwLCAwLjA5LCBbMC43NSwgMC43LCAwLjcyXSk7IEsucHV0KCdwaW4nLCBnLngsIHkgKyAwLjAyLCBnLnosIDAsIDAuMywgMCwgMC42MiwgUkVEKTsgSy5zaGFkZShnLngsIHksIGcueiwgMC4yNCwgMC40NSk7IH0gSy5nbG93KDAuMywgMi40LCAtMTAuNCwgMi40LCBbMSwgMC41LCAwLjJdLCAwLjIyICsgMC4wNCAqIE1hdGguc2luKG8udCAqIDIpKTsgfSxcclxuICBzdGFycyhLLCBvKSB7IGNvbnN0IFAgPSBvLnNwb3RzPy5zdGFycyA/PyBbXTsgUC5mb3JFYWNoKChwLCBpKSA9PiBLLmdsb3cocFswXSwgcFsxXSwgcFsyXSwgMC41NSwgWzEsIDAuOCwgMC40XSwgMC4yNCArIDAuMTQgKiBNYXRoLnNpbihvLnQgKiAxLjcgKyBpICogMi40KSkpOyBjb25zdCBza3kgPSBTLnNreSwgYSA9IG8udCAtIFMuc2t5QXQ7IGlmIChza3kgJiYgUC5sZW5ndGgpIHsgY29uc3QgaHViID0gUFtza3kucGlja1swXV07IHNreS5waWNrLnNsaWNlKDEpLmZvckVhY2goKGosIG4pID0+IHsgY29uc3QgdSA9IGNsYW1wKChhIC0gbiAqIDAuMTgpIC8gMC40NSk7IGlmICh1IDw9IDApIHJldHVybjsgY29uc3QgcSA9IFBbal0ubWFwKCh2LCBrKSA9PiBtaXgoaHViW2tdLCB2LCB1KSk7IEsubGluZShodWIsIHEsIDAuMDIyLCBbMSwgMC43OCwgMC4zXSwgMC41KTsgaWYgKHUgPj0gMSkgeyBLLnB1dCgnc3RhcicsIC4uLlBbal0sIDAsIDAsIDAsIDAuMywgWzEsIDAuNzQsIDAuMjVdLCAwLjQpOyBLLnRhZyhQW2pdWzBdLCBQW2pdWzFdICsgMC4zNCwgUFtqXVsyXSwgc2t5Lm5hbWVzW24gKyAxXSk7IH0gfSk7IEsucHV0KCdzdGFyJywgLi4uaHViLCAwLCBNYXRoLnNpbihvLnQpICogMC4zLCAwLCAwLjQyICogYmFja091dChjbGFtcChhIC8gMC40KSksIFsxLCAwLjE2LCAwLjA3XSwgMC42KTsgSy50YWcoaHViWzBdLCBodWJbMV0gKyAwLjUsIGh1YlsyXSwgc2t5Lm5hbWVzWzBdLCAnZ29vZCcpOyB9IH0sXHJcbiAgc3dhbXAoSywgbykgeyBjb25zdCBwID0gby5zcG90cz8uY2hhbTsgaWYgKCFwKSByZXR1cm47IGNvbnN0IEMgPSBbJyNmMDQ0MmInLCAnI2ZmYzQyZScsICcjMmY4ZmQwJywgJyNhMDViZDYnLCAnIzZmYmYzYSddLCBuID0gUy5jaGFtLCBhID0gY2xhbXAoKG8udCAtIFMuY2hhbUF0KSAvIDAuOCksIGMgPSBoZXhMaW4oQ1sobiArIDQpICUgNV0pLm1hcCgodiwgaSkgPT4gbWl4KHYsIGhleExpbihDW24gJSA1XSlbaV0sIGEpKTsgSy5zaGFkZShwWzBdLCBwWzFdIC0gMC41NSwgcFsyXSwgMC43LCAwLjM1KTsgSy5wdXQoJ2NoYW0nLCBwWzBdLCBwWzFdICsgMC4wMiAqIE1hdGguc2luKG8udCAqIDEuNSksIHBbMl0sIDAsIC0wLjM1ICsgMC4wNSAqIE1hdGguc2luKG8udCAqIDAuNyksIDAuMDYsIDEuMDIsIGMpOyB9LFxyXG4gIHJpZGdlKEssIG8pIHsgY29uc3QgRiA9IG8uc3BvdHM/LmZsYWdzID8/IFtdLCBmID0gRltTLmZsYWddOyBpZiAoZiAmJiBvLm1haW4pIHsgSy5waW4oZlswXSArIDAuMDIsIGZbMV0gKyAwLjEsIGZbMl0sIG8udCk7IEsudGFnKGZbMF0sIGZbMV0gKyAxLjE1LCBmWzJdLCBTLmZsYWdUZXh0Py5bUy5mbGFnXSA/PyAnJywgJ2dvb2QnKTsgfSBiaXJkcyhLLCBvLnQsIDEuMiwgNC40LCAtOCwgWzAuMDUsIDAuMiwgMC4zMl0pOyB9LFxyXG4gIHJpdmVyKEssIG8pIHsgY29uc3QgUiA9IG8uc3BvdHM/LnJpdmVyID8/IFtdLCBDID0gWycjZjA0NDJiJywgJyNmZmM0MmUnLCAnI2ZmZmZmZicsICcjMGI2ZTRmJywgJyNmZjhhM2QnXTsgaWYgKFIubGVuZ3RoKSBmb3IgKGxldCBpID0gMDsgaSA8IDEyOyBpKyspIHsgY29uc3QgdSA9IChvLnQgKiAwLjAyOCArIGkgLyAxMikgJSAxLCBwID0gYWxvbmcoUiwgdSksIHEgPSBhbG9uZyhSLCBNYXRoLm1pbigxLCB1ICsgMC4wMikpLCBrID0gc21vb3RoKDAsIDAuMDUsIHUpICogc21vb3RoKDEsIDAuOTUsIHUpOyBLLnB1dCgnYm9hdCcsIHBbMF0gKyBNYXRoLnNpbihpICogNSkgKiAwLjIyLCBUICogMSArIDAuMDMgKyAwLjAzICogTWF0aC5zaW4oby50ICogMiArIGkpLCBwWzFdICsgTWF0aC5jb3MoaSAqIDMpICogMC4xNiwgTWF0aC5zaW4oby50ICogMS42ICsgaSkgKiAwLjA2LCAtTWF0aC5hdGFuMihxWzFdIC0gcFsxXSwgcVswXSAtIHBbMF0pLCBNYXRoLnNpbihvLnQgKiAxLjkgKyBpKSAqIDAuMDcsIDAuNjIgKiBrLCBoZXhMaW4oQ1tpICUgNV0pKTsgfSBmb3IgKGNvbnN0IFt4LCB5LCB6LCByXSBvZiBvLnNwb3RzPy53aGVlbHMgPz8gW10pIEsucHV0KCdtaWxsJywgeCwgeSAtIDAuMjUsIHosIC1vLnQgKiAxLjEsIHIsIDAsIDAuODYpOyBiaXJkcyhLLCBvLnQsIC0yLjUsIDMuNiwgLTgpOyB9LFxyXG4gIGNhbnlvbihLLCBvKSB7IC8vIHRoZSBzYW1lIHRyaXAgdHdpY2U6IG92ZXIgdGhlIGJyaWRnZSwgYW5kIHRoZSB3YXkgaXQgdXNlZCB0byBiZSwgYXQgdGhlaXIgdHJ1ZSByYXRpbyAoMiBkYXlzIHRvIDUgbWludXRlcyBpcyA1NzYgdG8gMSlcclxuICAgIGNvbnN0IHRyaXAgPSAyLjYsIHQgPSBvLm1haW4gPyBvLnN0YXkgOiAwLCBuID0gTWF0aC5mbG9vcih0IC8gdHJpcCksIHUgPSAodCAlIHRyaXApIC8gdHJpcCwgZGVjayA9IDExICogVCwgeiA9IC1taXgoNC42LCAxMiwgdSksIHkgPSB6IDwgLTUuNyAmJiB6ID4gLTExID8gZGVjayAtIDAuMzYgKiBNYXRoLnNpbigoKC16IC0gNS43KSAvIDUuMykgKiBNYXRoLlBJKSArIDAuMDUgOiBkZWNrICsgMC4wMjsgaWYgKG8ubWFpbikgSy5wdXQoJ3BhcmNlbCcsIDAuNTIsIHkgKyBNYXRoLmFicyhNYXRoLnNpbih1ICogMjgpKSAqIDAuMSwgeiwgMCwgMC4yLCAwLCAwLjYyICogc21vb3RoKDAsIDAuMDYsIHUpICogc21vb3RoKDEsIDAuOTQsIHUpLCBXSElURSk7XHJcbiAgICBjb25zdCBQID0gby5zcG90cz8ub2xkID8/IFtdLCBkID0gY2xhbXAodCAvICh0cmlwICogNTc2KSk7IGZvciAobGV0IGkgPSAwOyBpIDwgUC5sZW5ndGg7IGkrKykgaWYgKGkgJSAyID09PSAwKSBLLnB1dCgnc2xhYicsIFBbaV1bMF0sIFBbaV1bMV0gKyAwLjAzLCBQW2ldWzJdLCAwLCAwLjMsIDAsIFswLjE2LCAwLjAzLCAwLjA4XSwgWzAuOTUsIDAuOSwgMC44NV0pOyBpZiAoUC5sZW5ndGggJiYgby5tYWluKSB7IGNvbnN0IHEgPSBhbG9uZyhQLCAwLjEzICsgZCAqIDAuODcpOyBLLnB1dCgncGFyY2VsJywgcVswXSwgcVsxXSArIDAuMDUgKyBNYXRoLmFicyhNYXRoLnNpbihvLnQgKiA1KSkgKiAwLjA0LCBxWzJdLCAwLCAwLjgsIDAsIDAuNSwgWzAuNywgMC41NSwgMC41XSk7IEsudGFnKHFbMF0gKyAwLjIsIHFbMV0gKyAwLjc1LCBxWzJdLCBgT2xkIHdheTogJHsoZCAqIDEwMCkudG9GaXhlZCgxKX0lIHRoZXJlYCk7IEsudGFnKDAuMiwgZGVjayArIDEuOSwgLTguNiwgYEJyaWRnZTogJHtufSBkZWxpdmVyZWRgLCAnZ29vZCcpOyB9IH0sXHJcbiAgc3Rvcm0oSywgbykgeyBjb25zdCBjID0gby5zcG90cz8uY2FibGU7IGlmICghYykgcmV0dXJuOyBjb25zdCBbYSwgYl0gPSBjLCBzYWcgPSAodSkgPT4gW21peChhWzBdLCBiWzBdLCB1KSwgbWl4KGFbMV0sIGJbMV0sIHUpIC0gMC40NSAqIE1hdGguc2luKHUgKiBNYXRoLlBJKSwgbWl4KGFbMl0sIGJbMl0sIHUpXSwgUCA9IFMucGF5OyBQLmNhcHMgPSBQLmNhcHMuZmlsdGVyKChxKSA9PiBvLnQgLSBxLnQgPCAzLjIpO1xyXG4gICAgZm9yIChjb25zdCBxIG9mIFAuY2FwcykgeyBjb25zdCB1ID0gKG8udCAtIHEudCkgLyAxLjU7IGlmICh1IDwgMCkgY29udGludWU7IGlmICh1IDwgMSkgeyBjb25zdCBwID0gc2FnKHUpOyBLLnB1dCgnZ29uZG9sYScsIC4uLnAsIDAsIDAuNDUsIE1hdGguc2luKG8udCAqIDYgKyBxLnQpICogMC4wOSwgMC44LCBXSElURSk7IEsucHV0KCdwYXJjZWwnLCBwWzBdLCBwWzFdIC0gMC40MiwgcFsyXSwgMCwgMC40NSwgMCwgMC41LCBXSElURSk7IH0gZWxzZSB7IGNvbnN0IHYgPSBjbGFtcCgodSAtIDEpIC8gMC41KSwgZSA9IHNhZygxKTsgaWYgKHEuZHVwKSBLLnB1dCgncGFyY2VsJywgZVswXSArIDAuNSArIHYgKiAxLjAsIGVbMV0gLSAwLjUgKyAwLjkgKiB2IC0gMy40ICogdiAqIHYsIGVbMl0gKyAwLjUgKyB2ICogMC45LCB2ICogNSwgdiAqIDMsIDAsIDAuNSwgWzAuMzUsIDAuMzYsIDAuNDJdKTsgZWxzZSBLLnB1dCgncGFyY2VsJywgZVswXSwgZVsxXSArIDAuMiArIGJhY2tPdXQodikgKiAwLjM1LCBlWzJdLCAwLCBvLnQgKiAxLjUsIDAsIDAuNywgWzEsIDAuNzIsIDAuMThdLCAwLjI1KTsgfSB9XHJcbiAgICBpZiAoby5tYWluICYmIFAuZmxhc2hUZXh0KSBLLnRhZyhiWzBdLCBiWzFdICsgMS4yNSwgYlsyXSwgUC5mbGFzaFRleHRbMF0sIFAuZmxhc2hUZXh0WzFdKTsgY29uc3QgaWRsZSA9IHNhZygwLjUgKyAwLjM0ICogTWF0aC5zaW4oby50ICogMC40KSk7IGlmICghUC5jYXBzLmxlbmd0aCkgSy5wdXQoJ2dvbmRvbGEnLCAuLi5pZGxlLCAwLCAwLjQ1LCBNYXRoLnNpbihvLnQgKiAxLjcpICogMC4wNSwgMC44LCBXSElURSk7XHJcbiAgICBjb25zdCBmID0gby50IC0gUC5mbGFzaDsgaWYgKGYgPj0gMCAmJiBmIDwgMC42KSB7IGNvbnN0IGsgPSBmIDwgMC4wOCA/IDEgOiBmIDwgMC4xNCA/IDAuMjUgOiBmIDwgMC4yMiA/IDAuOSA6IDEgLSAoZiAtIDAuMjIpIC8gMC4zODsgSy5wdXQoJ2JvbHQnLCAtMS4wLCAyLjcsIC04LjksIDAsIDAuMiwgMC4wNiwgWzEuMywgMS42LCAxXSwgWzEsIDAuODUsIDAuMzVdLCAxLjUgKiBrKTsgSy5nbG93KC0xLjAsIDMuMiwgLTguOCwgNi41LCBbMC43NSwgMC44LCAxXSwgMC41NSAqIGspOyB9IH0sXHJcbiAganVuZ2xlKEssIG8pIHsgY29uc3QgSCA9IG8uc3BvdHM/Lmh1dHMgPz8gW10sIHEgPSBTLmFzaywgYSA9IG8udCAtIFMuYXNrQXQ7IGlmICghcSB8fCAhSC5sZW5ndGgpIHJldHVybjsgbGV0IGZyb20gPSBbby5oaW1bMF0sIG8uaGltWzFdICsgMC4xLCBvLmhpbVsyXV07IHEuaHV0cy5mb3JFYWNoKChoLCBuKSA9PiB7IGNvbnN0IHRvID0gSFtoICUgSC5sZW5ndGhdLCB1ID0gY2xhbXAoKGEgLSBuICogMC4zNSkgLyAwLjM1KTsgaWYgKHUgPD0gMCkgcmV0dXJuOyBjb25zdCBOID0gOTsgZm9yIChsZXQgaSA9IDA7IGkgPCBOICogdTsgaSsrKSB7IGNvbnN0IHYgPSAoaSArIDAuNSkgLyBOLCB3ID0gdiArIDAuMDY7IGNvbnN0IGYgPSAoaykgPT4gW21peChmcm9tWzBdLCB0b1swXSwgayksIE1hdGgubWF4KG1peChmcm9tWzFdLCB0b1sxXSArIDAuOTUsIGspLCAwKSArIE1hdGguc2luKGsgKiBNYXRoLlBJKSAqIDAuNywgbWl4KGZyb21bMl0sIHRvWzJdLCBrKV07IEsubGluZShmKHYgLSAwLjA1KSwgZih3IC0gMC4wMiksIDAuMDM1LCBbMSwgMC43MiwgMC4yXSwgMC41KTsgfSBpZiAodSA+PSAxKSB7IEsucGluKHRvWzBdLCB0b1sxXSArIDAuODUsIHRvWzJdLCBhICsgbiwgbiA9PT0gcS5odXRzLmxlbmd0aCAtIDEgPyBSRUQgOiBZRUwsIDAuNjIpOyBLLnRhZyh0b1swXSwgdG9bMV0gKyAxLjc1LCB0b1syXSwgcS5uYW1lc1tuXSwgbiA9PT0gcS5odXRzLmxlbmd0aCAtIDEgPyAnZ29vZCcgOiAnJyk7IH0gZnJvbSA9IFt0b1swXSwgdG9bMV0gKyAwLjk1LCB0b1syXV07IH0pOyB9LFxyXG4gIGNhbXA0KEssIG8sIEUpIHsgZmlyZShLLCAtMC41LCBvLnkoLTAuNSwgLTcuOCksIC03LjgsIG8udCwgMS4xKTsgY29uc3QgTiA9IFsnRlNEIEFuYWx5c2VyJywgJ1dpblNlYycsICdXRG9jU2Vuc2UnLCAnV2luQ29udmVydFgnXSwgQyA9IFsnI2ZmOGE1YycsICcjMmY3ZmQwJywgJyMxZjlhNjInLCAnI2ZmYzQyZSddOyAoby5zcG90cz8uYm90cyA/PyBbXSkuZm9yRWFjaCgoW3gsIHksIHosIHJdLCBpKSA9PiB7IEsuc2hhZGUoeCwgeSwgeiwgMC40Mik7IGNvbnN0IHAgPSBLLnBvcyh4LCB5LCB6KSwgdSA9IEsudXAoeiksIGcgPSBpID09PSAxICYmIG8udCAtIFMuZ2F0ZUF0IDwgMzsgcm9ib3QoRSwgeyB4OiBwWzBdLCB5OiBwWzFdICsgKGcgJiYgUy5nYXRlID8gTWF0aC5hYnMoTWF0aC5zaW4oby50ICogOCkpICogMC4xNSA6IDApLCB6OiBwWzJdLCB5YXc6IGcgPyAwLjIgOiByICsgTWF0aC5zaW4oby50ICogMC44ICsgaSkgKiAwLjMsIHQ6IG8udCArIGkgKiAxLjcsIG46IDgsIHM6IDAuNjIgKiB1LCBwYWludDogaGV4TGluKENbaV0pLCBsb29rOiBbTWF0aC5zaW4oby50ICogMC45ICsgaSAqIDIpLCAwLjFdLCBhcm1zOiBpID09PSAxICYmIGcgJiYgIVMuZ2F0ZSA/IFtbLTAuNSwgMC41LCAwLjM1XSwgWzAuNSwgMC41LCAwLjM1XV0gOiBbWy0wLjQ1LCAtMC4xMiArIDAuMSAqIE1hdGguc2luKG8udCAqIDkgKyBpKSwgMC40XSwgWzAuNDUsIC0wLjEyICsgMC4xICogTWF0aC5jb3Moby50ICogOSArIGkpLCAwLjRdXSwgZnJpZW5kOiB0cnVlIH0pOyBpZiAoby5tYWluKSBLLnRhZyh4LCB5ICsgMS4zNSwgeiwgTltpXSwgZyA/IChTLmdhdGUgPyAnZ29vZCcgOiAnYmFkJykgOiAnJyk7IH0pOyB9LFxyXG4gIGNpdHkoSywgbykgeyBjb25zdCBwID0gby5zcG90cz8ubGlnaHQ7IGlmIChwKSB7IGNvbnN0IGEgPSBvLnQgKiAwLjc7IGZvciAoY29uc3QgcyBvZiBbMCwgTWF0aC5QSV0pIHsgY29uc3QgZCA9IGEgKyBzLCB1ID0gSy51cChwWzJdKTsgaWYgKHUgPiAwLjQpIHsgY29uc3QgbSA9IEsucG9zKHBbMF0gKyBNYXRoLnNpbihkKSAqIDIuNiwgcFsxXSwgcFsyXSArIE1hdGguY29zKGQpICogMi42KTsgRV9iZWFtKG8uRSwgbSwgZCwgMi42KTsgfSB9IEsuZ2xvdyguLi5wLCAwLjksIFsxLCAwLjg1LCAwLjVdLCAwLjYpOyB9IGZvciAobGV0IGkgPSAwOyBpIDwgNDsgaSsrKSB7IGNvbnN0IHUgPSAoby50ICogMC4wNCArIGkgLyA0KSAlIDEsIHggPSBtaXgoLTUuMCwgLTEuNiwgdSksIHogPSAtNy4yICsgTWF0aC5zaW4oaSAqIDIgKyBvLnQgKiAwLjIpICogMS4xICsgaSAqIDAuNzsgSy5wdXQoJ2JvYXQnLCB4LCBUICsgMC4wNCwgeiwgMCwgMC4xLCBNYXRoLnNpbihvLnQgKiAyICsgaSkgKiAwLjA2LCAwLjU1ICogc21vb3RoKDAsIDAuMDgsIHUpICogc21vb3RoKDEsIDAuOSwgdSksIFswLjc1LCAwLjgsIDAuOTVdKTsgSy5nbG93KHgsIFQgKyAwLjUsIHosIDAuNSwgWzEsIDAuNzUsIDAuMzVdLCAwLjQgKiBzbW9vdGgoMCwgMC4wOCwgdSkgKiBzbW9vdGgoMSwgMC45LCB1KSk7IH1cclxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgNzsgaSsrKSB7IGNvbnN0IHUgPSAoby50ICogMC4wOSArIGkgLyA3KSAlIDEsIHcgPSBtaXgoMy4yLCAxMy44LCB1KSwgcSA9IG8ud2Fsayh3KTsgSy5nbG93KHFbMF0gKyAoaSAlIDIgPyAwLjI4IDogLTAuMjgpLCBxWzFdICsgMC4xMiwgLXcsIDAuMjIsIGkgJSAyID8gWzEsIDAuMywgMC4yXSA6IFsxLCAwLjksIDAuN10sIDAuOCAqIHNtb290aCgwLCAwLjA2LCB1KSAqIHNtb290aCgxLCAwLjk0LCB1KSk7IH0gaWYgKFMub2RkID4gMC42KSB7IEsucGluKC0zLjAsIDUuNiwgLTEyLjIsIG8udCwgUkVELCAxKTsgSy50YWcoLTMuMCwgNy4wLCAtMTIuMiwgJ1RoYXQgb25lIGlzIG9kZCcsICdiYWQnKTsgfSB9LFxyXG4gIGVkZ2UoSywgbykgeyAvLyB0aGUgdmlzaXRvciBkcmF3czsgd2hhdGV2ZXIgaGUgZHJhd3MgbmV4dCB0byBncm93c1xyXG4gICAgY29uc3QgUCA9IFMubGluZTsgZm9yIChsZXQgaSA9IDE7IGkgPCBQLmxlbmd0aDsgaSsrKSBpZiAoaSAlIDMgIT09IDApIHsgY29uc3QgYSA9IFBbaSAtIDFdLCBiID0gUFtpXSwgZCA9IE1hdGguaHlwb3QoYlswXSAtIGFbMF0sIGJbMV0gLSBhWzFdKTsgaWYgKGQgPCAyKSBLLnB1dCgnc2xhYicsIChhWzBdICsgYlswXSkgLyAyLCAwLjAzLCAoYVsxXSArIGJbMV0pIC8gMiwgMCwgLU1hdGguYXRhbjIoYlsxXSAtIGFbMV0sIGJbMF0gLSBhWzBdKSwgMCwgW2QgKiAxLjA1LCAwLjAyLCAwLjFdLCBSRUQpOyB9XHJcbiAgICBmb3IgKGxldCBpID0gNTsgaSA8IFAubGVuZ3RoOyBpICs9IDYpIHsgY29uc3QgcCA9IFBbaV0sIHEgPSBQW2kgLSAxXSwgZHggPSBwWzBdIC0gcVswXSwgZHogPSBwWzFdIC0gcVsxXSwgbCA9IE1hdGguaHlwb3QoZHgsIGR6KSB8fCAxLCBzID0gKGkgLyA2KSAlIDIgPCAxID8gMSA6IC0xLCBoID0gKGkgKiA3OTE5KSAlIDk3IC8gOTcsIHNpZGUgPSAwLjg1ICsgaCAqIDAuNSwgeCA9IHBbMF0gLSAoZHogLyBsKSAqIHNpZGUgKiBzLCB6ID0gcFsxXSArIChkeCAvIGwpICogc2lkZSAqIHMsIHUgPSBiYWNrT3V0KGNsYW1wKChvLnQgLSBwWzJdKSAvIDAuNykpOyBpZiAoTWF0aC5hYnMoeCkgPiA2LjIgfHwgeiA+IC0xLjkgfHwgeiA8IC0yMCkgY29udGludWU7IGNvbnN0IGtpbmQgPSBNYXRoLmZsb29yKGkgLyA2KSAlIDYsIGMgPSBbWzAuMzUsIDAuNjgsIDAuM10sIFswLjIsIDAuNTUsIDAuNl0sIFswLjk1LCAwLjU1LCAwLjM1XSwgWzAuNTUsIDAuNCwgMC44XV1bTWF0aC5mbG9vcihoICogNCldOyBLLnNoYWRlKHgsIDAsIHosIDAuNTUgKiB1LCAwLjQpOyBpZiAoa2luZCA9PT0gMCB8fCBraW5kID09PSAzKSBLLnB1dCgnZHRyZWUnLCB4LCAwLCB6LCAwLCBoICogNiwgMCwgKDAuODUgKyBoICogMC41KSAqIHUpOyBlbHNlIGlmIChraW5kID09PSAxKSBLLnB1dCgnaGlsbCcsIHgsIDAsIHosIDAsIGggKiA2LCAwLCAoMC43NSArIGggKiAwLjQ1KSAqIHUsIGMpOyBlbHNlIGlmIChraW5kID09PSAyKSBLLnB1dCgnZGh1dCcsIHgsIDAsIHosIDAsIGggLSAwLjUsIDAsIDAuOTUgKiB1LCBbMC45LCAwLjEyLCAwLjA1XSk7IGVsc2UgaWYgKGtpbmQgPT09IDQpIEsucHV0KCdkZmxhZycsIHgsIDAsIHosIDAsIDAuMiwgMCwgMC45NSAqIHUsIGMpOyBlbHNlIHsgSy5wdXQoJ2hpbGwnLCB4LCAwLCB6LCAwLCBoICogNiwgMCwgMC42ICogdSwgYyk7IEsucHV0KCdkdHJlZScsIHggKyAwLjc1LCAwLCB6ICsgMC4yLCAwLCBoICogMywgMCwgMC43ICogdSk7IH0gfVxyXG4gICAgY29uc3QgZSA9IFBbUC5sZW5ndGggLSAxXTsgaWYgKGUpIEsucHV0KCdwZW5jaWwnLCBlWzBdLCAwLjA1LCBlWzFdLCAtMC4zNSwgMCwgLTAuNSwgMC45KTsgfSxcclxufTtcclxuZnVuY3Rpb24gRV9iZWFtKEUsIG0sIGQsIHIpIHsgRS5nbG93KHRycyhtWzBdLCBtWzFdLCBtWzJdLCAtTWF0aC5QSSAvIDIsIGQsIDAsIDAuNzUsIHIsIDEpLCBbMSwgMC44OCwgMC42XSwgMCwgMSwgMC4xMiwgMC42LCAwLjM0KTsgfVxyXG5leHBvcnQgeyBpZHMsIFJFRCwgWUVMIH07XHJcbiIsICIvLyBBIHR3by1wYXNzIGFzc2VtYmxlciBmb3IgU0lDLCBhIGNvbXB1dGVyIHRoYXQgb25seSBleGlzdHMgaW4gYSB0ZXh0Ym9vay5cbi8vIFBhc3Mgb25lIGdpdmVzIGV2ZXJ5IGxhYmVsIGFuIGFkZHJlc3MsIHBhc3MgdHdvIHR1cm5zIGVhY2ggbGluZSBpbnRvIG9iamVjdCBjb2RlLlxuZXhwb3J0IGNvbnN0IE9QUyA9IHsgQUREOiAweDE4LCBBTkQ6IDB4NDAsIENPTVA6IDB4MjgsIERJVjogMHgyNCwgSjogMHgzYywgSkVROiAweDMwLCBKR1Q6IDB4MzQsIEpMVDogMHgzOCwgSlNVQjogMHg0OCwgTERBOiAweDAwLCBMRENIOiAweDUwLCBMREw6IDB4MDgsIExEWDogMHgwNCwgTVVMOiAweDIwLCBPUjogMHg0NCwgUkQ6IDB4ZDgsIFJTVUI6IDB4NGMsIFNUQTogMHgwYywgU1RDSDogMHg1NCwgU1RMOiAweDE0LCBTVFNXOiAweGU4LCBTVFg6IDB4MTAsIFNVQjogMHgxYywgVEQ6IDB4ZTAsIFRJWDogMHgyYywgV0Q6IDB4ZGMgfTtcbmNvbnN0IERJUiA9IG5ldyBTZXQoWydTVEFSVCcsICdFTkQnLCAnQllURScsICdXT1JEJywgJ1JFU0InLCAnUkVTVyddKSwgaGV4ID0gKG4sIHcpID0+IChuID4+PiAwKS50b1N0cmluZygxNikudG9VcHBlckNhc2UoKS5wYWRTdGFydCh3LCAnMCcpLnNsaWNlKC13KTtcbi8vIHRoZSByZWdpc3RlciBlYWNoIGluc3RydWN0aW9uIHdyaXRlcyB0b1xuZXhwb3J0IGNvbnN0IFJFRyA9IHsgQUREOiAnQScsIEFORDogJ0EnLCBESVY6ICdBJywgTERBOiAnQScsIExEQ0g6ICdBJywgTVVMOiAnQScsIE9SOiAnQScsIFJEOiAnQScsIFNVQjogJ0EnLCBMRFg6ICdYJywgVElYOiAnWCcsIExETDogJ0wnLCBKU1VCOiAnTCcsIENPTVA6ICdTVycsIFREOiAnU1cnLCBKOiAnUEMnLCBKRVE6ICdQQycsIEpHVDogJ1BDJywgSkxUOiAnUEMnLCBSU1VCOiAnUEMnIH07XG5jb25zdCByZWFkID0gKHJhdykgPT4geyBjb25zdCB0ID0gcmF3LnJlcGxhY2UoL1xcLi4qJC8sICcnKS50cmltKCkuc3BsaXQoL1xccysvKS5maWx0ZXIoQm9vbGVhbik7IGlmICghdC5sZW5ndGgpIHJldHVybiBudWxsOyBjb25zdCB1cCA9IChzKSA9PiBzPy50b1VwcGVyQ2FzZSgpLCBiYXJlID0gdXAodFswXSkgaW4gT1BTIHx8IERJUi5oYXModXAodFswXSkpOyBjb25zdCBbbGFiZWwsIG9wLCAuLi5yZXN0XSA9IGJhcmUgPyBbJycsIC4uLnRdIDogdDsgcmV0dXJuIHsgbGFiZWw6IHVwKGxhYmVsKSwgb3A6IHVwKG9wKSwgYXJnOiByZXN0LmpvaW4oJycpIH07IH07XG5jb25zdCBieXRlcyA9IChhKSA9PiB7IGNvbnN0IG0gPSBhLm1hdGNoKC9eKFtjeF0pJyguKiknJC9pKTsgcmV0dXJuICFtID8gbnVsbCA6IG1bMV0udG9VcHBlckNhc2UoKSA9PT0gJ0MnID8gWy4uLm1bMl1dLm1hcCgoYykgPT4gaGV4KGMuY2hhckNvZGVBdCgwKSwgMikpLmpvaW4oJycpIDogbVsyXS50b1VwcGVyQ2FzZSgpOyB9O1xuZXhwb3J0IGZ1bmN0aW9uIGFzc2VtYmxlKHRleHQpIHtcbiAgY29uc3QgbGluZXMgPSB0ZXh0LnNwbGl0KCdcXG4nKS5tYXAocmVhZCksIG1hcCA9IG5ldyBNYXAoKSwgb3V0ID0gW107IGxldCBhdCA9IDB4MTAwMDtcbiAgZm9yIChjb25zdCBsIG9mIGxpbmVzKSB7IC8vIHBhc3Mgb25lOiBhIG1hcCBvZiB0aGUgbGFiZWxzXG4gICAgaWYgKCFsKSB7IG91dC5wdXNoKHt9KTsgY29udGludWU7IH0gaWYgKGwub3AgPT09ICdTVEFSVCcpIHsgYXQgPSBwYXJzZUludChsLmFyZywgMTYpIHx8IDA7IG91dC5wdXNoKHsgYWRkcjogaGV4KGF0LCA0KSB9KTsgY29udGludWU7IH1cbiAgICBpZiAobC5sYWJlbCkgbWFwLnNldChsLmxhYmVsLCBhdCk7IG91dC5wdXNoKHsgYWRkcjogaGV4KGF0LCA0KSB9KTtcbiAgICBjb25zdCBuID0gcGFyc2VJbnQobC5hcmcsIDEwKSB8fCAwOyBhdCArPSBsLm9wIGluIE9QUyB8fCBsLm9wID09PSAnV09SRCcgPyAzIDogbC5vcCA9PT0gJ1JFU1cnID8gMyAqIG4gOiBsLm9wID09PSAnUkVTQicgPyBuIDogbC5vcCA9PT0gJ0JZVEUnID8gKGJ5dGVzKGwuYXJnKT8ubGVuZ3RoID8/IDApIC8gMiA6IDA7XG4gIH1cbiAgbGluZXMuZm9yRWFjaCgobCwgaSkgPT4geyAvLyBwYXNzIHR3bzogdHJhbnNsYXRlLCBub3cgdGhhdCBldmVyeSBwbGFjZSBpcyBrbm93blxuICAgIGlmICghbCB8fCBbJ1NUQVJUJywgJ0VORCcsICdSRVNCJywgJ1JFU1cnXS5pbmNsdWRlcyhsLm9wKSkgcmV0dXJuOyBjb25zdCBvID0gb3V0W2ldO1xuICAgIGlmIChsLm9wID09PSAnV09SRCcpIG8uY29kZSA9IGhleChwYXJzZUludChsLmFyZywgMTApIHx8IDAsIDYpOyBlbHNlIGlmIChsLm9wID09PSAnQllURScpIHsgby5jb2RlID0gYnl0ZXMobC5hcmcpOyBpZiAoIW8uY29kZSkgby5lcnIgPSAnbmVlZHMgQ1x1MjAxOVx1MjAyNlx1MjAxOSBvciBYXHUyMDE5XHUyMDI2XHUyMDE5JzsgfVxuICAgIGVsc2UgaWYgKCEobC5vcCBpbiBPUFMpKSBvLmVyciA9IGwub3AgPyBgJHtsLm9wfT8gbm8gc3VjaCBpbnN0cnVjdGlvbmAgOiAnbmVlZHMgYW4gaW5zdHJ1Y3Rpb24nO1xuICAgIGVsc2UgaWYgKGwub3AgPT09ICdSU1VCJykgeyBvLmNvZGUgPSAnNEMwMDAwJzsgby5yZWcgPSAnUEMnOyB9IGVsc2UgeyBjb25zdCB4ID0gLyxYJC9pLnRlc3QobC5hcmcpLCBuYW1lID0gbC5hcmcucmVwbGFjZSgvLFgkL2ksICcnKS50b1VwcGVyQ2FzZSgpOyBpZiAoIW1hcC5oYXMobmFtZSkpIG8uZXJyID0gbmFtZSA/IGAke25hbWV9IGlzblx1MjAxOXQgb24gdGhlIG1hcGAgOiAnd2hlcmUgdG8/JzsgZWxzZSB7IG8uY29kZSA9IGhleCgoT1BTW2wub3BdIDw8IDE2KSB8ICh4ID8gMHg4MDAwIDogMCkgfCBtYXAuZ2V0KG5hbWUpLCA2KTsgby5yZWcgPSBSRUdbbC5vcF07IH0gfVxuICB9KTtcbiAgcmV0dXJuIHsgbGluZXM6IG91dCwgbWFwOiBbLi4ubWFwXS5tYXAoKFtrLCB2XSkgPT4gW2ssIGhleCh2LCA0KV0pLCBzaXplOiBhdCB9O1xufVxuIiwgIi8vIFRoZSByZWNvbW1lbmRlciBmcm9tIHRoZSBjb2xsZWdlIHByb2plY3QsIHNtYWxsIGVub3VnaCBmb3IgYSBwYWdlOiBURi1JREYgb3ZlclxuLy8gZ2VucmVzLCBuZWFyZXN0IG5laWdoYm91cnMgYnkgY29zaW5lLCB0aGUgY2xvc2VzdCB0ZW4gcHV0IGluIG9yZGVyIG9mIHJhbmsuXG5sZXQgRCA9IG51bGw7XG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbG9hZCh1cmwpIHtcbiAgaWYgKEQpIHJldHVybiBEOyBjb25zdCByID0gYXdhaXQgZmV0Y2godXJsKTsgaWYgKCFyLm9rKSB0aHJvdyBuZXcgRXJyb3IoJ25vIGxpc3QnKTsgY29uc3QgW2hlYWQsIC4uLnJvd3NdID0gKGF3YWl0IHIudGV4dCgpKS5zcGxpdCgnXFxuJyksIGdlbnJlcyA9IGhlYWQuc3BsaXQoJ1xcdCcpLCBBID0gJ0FCQ0RFRkdISUpLTE1OT1BRUlNUVVZXWFlaYWJjZGVmZ2hpamtsbW5vcHFyc3R1dnd4eXowMTIzNDU2Nzg5ISMkJSYoKSorLC0uLzo7PD0+P0BeX3t8fX4nO1xuICBjb25zdCBsaXN0ID0gcm93cy5tYXAoKGwpID0+IHsgY29uc3QgW3RpdGxlLCBnLCBzY29yZSwgcmFua10gPSBsLnNwbGl0KCdcXHQnKTsgcmV0dXJuIHsgdGl0bGUsIGc6IFsuLi5nXS5tYXAoKGMpID0+IEEuaW5kZXhPZihjKSksIHNjb3JlLCByYW5rOiArcmFuayB9OyB9KSwgZGYgPSBuZXcgRmxvYXQzMkFycmF5KGdlbnJlcy5sZW5ndGgpOyBmb3IgKGNvbnN0IGEgb2YgbGlzdCkgZm9yIChjb25zdCBnIG9mIGEuZykgZGZbZ10rKztcbiAgY29uc3QgaWRmID0gZGYubWFwKChuKSA9PiBNYXRoLmxvZygoMSArIGxpc3QubGVuZ3RoKSAvICgxICsgbikpICsgMSk7IGZvciAoY29uc3QgYSBvZiBsaXN0KSBhLmxlbiA9IE1hdGguc3FydChhLmcucmVkdWNlKChzLCBnKSA9PiBzICsgaWRmW2ddICoqIDIsIDApKTtcbiAgcmV0dXJuIChEID0geyBsaXN0LCBnZW5yZXMsIGlkZiB9KTtcbn1cbmNvbnN0IHBsYWluID0gKHMpID0+IHMudG9Mb3dlckNhc2UoKS5ub3JtYWxpemUoJ05GS0QnKS5yZXBsYWNlKC9bXmEtejAtOSBdKy9nLCAnICcpLnJlcGxhY2UoL1xccysvZywgJyAnKS50cmltKCk7XG5leHBvcnQgZnVuY3Rpb24gZmluZChxKSB7IGNvbnN0IHAgPSBwbGFpbihxKTsgaWYgKCFwIHx8ICFEKSByZXR1cm4gbnVsbDsgY29uc3QgaGl0ID0gKGYpID0+IEQubGlzdC5maW5kKChhKSA9PiBmKHBsYWluKGEudGl0bGUpKSk7IHJldHVybiBoaXQoKHQpID0+IHQgPT09IHApID8/IGhpdCgodCkgPT4gdC5zdGFydHNXaXRoKHApKSA/PyBoaXQoKHQpID0+IHQuaW5jbHVkZXMocCkpID8/IGhpdCgodCkgPT4gcC5zcGxpdCgnICcpLmV2ZXJ5KCh3KSA9PiB0LmluY2x1ZGVzKHcpKSkgPz8gbnVsbDsgfVxuZXhwb3J0IGZ1bmN0aW9uIGFsaWtlKGEsIG4gPSA1KSB7XG4gIGNvbnN0IG5lYXIgPSBELmxpc3QuZmlsdGVyKChiKSA9PiBiICE9PSBhKS5tYXAoKGIpID0+IHsgbGV0IHMgPSAwOyBmb3IgKGNvbnN0IGcgb2YgYi5nKSBpZiAoYS5nLmluY2x1ZGVzKGcpKSBzICs9IEQuaWRmW2ddICoqIDI7IHJldHVybiBbcyAvIChhLmxlbiAqIGIubGVuKSwgYl07IH0pLnNvcnQoKHgsIHkpID0+IHlbMF0gLSB4WzBdKS5zbGljZSgwLCAxMCk7XG4gIHJldHVybiBuZWFyLm1hcCgoeCkgPT4geFsxXSkuc29ydCgoeCwgeSkgPT4geC5yYW5rIC0geS5yYW5rKS5zbGljZSgwLCBuKTtcbn1cbmV4cG9ydCBjb25zdCBzaGFyZWQgPSAoYSwgYikgPT4gYS5nLmZpbHRlcigoZykgPT4gYi5nLmluY2x1ZGVzKGcpKS5tYXAoKGcpID0+IEQuZ2VucmVzW2ddKTtcbiIsICIvLyBUdXJucyB0aGUgdmlzaXRvcidzIHBvaW50ZXIgYW5kIHNjcm9sbGluZyBpbnRvIGZvdXIgbnVtYmVycywgdGVuIHRpbWVzIGFcclxuLy8gc2Vjb25kOiBzcGVlZCwgaG93IHNoYXJwbHkgdGhlIHBvaW50ZXIgdHVybnMsIHNjcm9sbCBzcGVlZCwgYW5kIHJldmVyc2Fscy5cclxuLy8gS2VwdCBpbiBtZW1vcnkgb25seS4gTm90aGluZyBpcyBzdG9yZWQgb3Igc2VudC5cclxuZXhwb3J0IGZ1bmN0aW9uIHdhdGNoKCkge1xyXG4gIGNvbnN0IHJvd3MgPSBbXSwgbm93ID0geyB4OiBudWxsLCB5OiBudWxsLCBkaXN0OiAwLCB0dXJuOiAwLCBzY3JvbGw6IDAsIGZsaXBzOiAwLCBhbmc6IG51bGwsIGRpcjogMCwgc3k6IHdpbmRvdy5zY3JvbGxZIH0sIHJlY2VudCA9IFtdO1xyXG4gIGFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJtb3ZlJywgKGUpID0+IHtcclxuICAgIGlmIChub3cueCAhPT0gbnVsbCkgeyBjb25zdCBkeCA9IGUuY2xpZW50WCAtIG5vdy54LCBkeSA9IGUuY2xpZW50WSAtIG5vdy55LCBkID0gTWF0aC5oeXBvdChkeCwgZHkpOyBpZiAoZCA+IDIpIHsgY29uc3QgYSA9IE1hdGguYXRhbjIoZHksIGR4KTsgaWYgKG5vdy5hbmcgIT09IG51bGwpIHsgbGV0IHQgPSBNYXRoLmFicyhhIC0gbm93LmFuZyk7IGlmICh0ID4gTWF0aC5QSSkgdCA9IDIgKiBNYXRoLlBJIC0gdDsgbm93LnR1cm4gKz0gdDsgaWYgKHQgPiAyLjIpIG5vdy5mbGlwcysrOyB9IG5vdy5hbmcgPSBhOyBub3cuZGlzdCArPSBkOyB9IH1cclxuICAgIG5vdy54ID0gZS5jbGllbnRYOyBub3cueSA9IGUuY2xpZW50WTtcclxuICB9LCB7IHBhc3NpdmU6IHRydWUgfSk7XHJcbiAgYWRkRXZlbnRMaXN0ZW5lcignc2Nyb2xsJywgKCkgPT4geyBjb25zdCBkID0gd2luZG93LnNjcm9sbFkgLSBub3cuc3k7IG5vdy5zeSA9IHdpbmRvdy5zY3JvbGxZOyBub3cuc2Nyb2xsICs9IE1hdGguYWJzKGQpOyBjb25zdCBzID0gTWF0aC5zaWduKGQpOyBpZiAocyAmJiBub3cuZGlyICYmIHMgIT09IG5vdy5kaXIpIG5vdy5mbGlwcysrOyBpZiAocykgbm93LmRpciA9IHM7IH0sIHsgcGFzc2l2ZTogdHJ1ZSB9KTtcclxuICBjb25zdCBhcGkgPSB7XHJcbiAgICByb3dzLCBvd246IDAsIGJvb3N0OiAwLFxyXG4gICAgdGljaygpIHtcclxuICAgICAgY29uc3QgYiA9IGFwaS5ib29zdDsgaWYgKGIpIGFwaS5ib29zdCA9IE1hdGgubWF4KDAsIGIgLSAxKTtcclxuICAgICAgY29uc3QgdiA9IFtNYXRoLmxvZzFwKChub3cuZGlzdCArIGIgKiA5MCkgLyAxMiksIE1hdGgubWluKDYsIG5vdy50dXJuICsgYiAqIDAuNyksIE1hdGgubG9nMXAoKG5vdy5zY3JvbGwgKyBiICogMjUpIC8gMTIpLCBNYXRoLm1pbig1LCBub3cuZmxpcHMgKyAoYiA/IDIgOiAwKSldOyBub3cuZGlzdCA9IG5vdy50dXJuID0gbm93LnNjcm9sbCA9IG5vdy5mbGlwcyA9IDA7XHJcbiAgICAgIHJlY2VudC5wdXNoKHYpOyBpZiAocmVjZW50Lmxlbmd0aCA+IDQpIHJlY2VudC5zaGlmdCgpO1xyXG4gICAgICBpZiAoIWIgJiYgdi5zb21lKChxKSA9PiBxID4gMCkpIHsgcm93cy5wdXNoKHYpOyBhcGkub3duKys7IGlmIChyb3dzLmxlbmd0aCA+IDUxMikgcm93cy5zaGlmdCgpOyB9XHJcbiAgICAgIHJldHVybiByZWNlbnQucmVkdWNlKChtLCByKSA9PiBtLm1hcCgocSwgaSkgPT4gcSArIHJbaV0gLyByZWNlbnQubGVuZ3RoKSwgWzAsIDAsIDAsIDBdKTtcclxuICAgIH0sXHJcbiAgfTtcclxuICByZXR1cm4gYXBpO1xyXG59XHJcbi8vIGNhbG0sIHR5cGljYWwgbW92ZW1lbnQsIHVzZWQgdG8gdG9wIHVwIHRoZSB0cmFpbmluZyBzZXQgZm9yIG5ldyBhcnJpdmFsc1xyXG5leHBvcnQgZnVuY3Rpb24gdHlwaWNhbChuLCBybmQgPSBNYXRoLnJhbmRvbSkge1xyXG4gIGNvbnN0IGcgPSAoKSA9PiBNYXRoLnNxcnQoLTIgKiBNYXRoLmxvZyhybmQoKSArIDFlLTkpKSAqIE1hdGguY29zKDIgKiBNYXRoLlBJICogcm5kKCkpLCBvdXQgPSBbXTtcclxuICBmb3IgKGxldCBpID0gMDsgaSA8IG47IGkrKykgeyBjb25zdCBzdGlsbCA9IHJuZCgpIDwgMC4zLCBzYyA9IHJuZCgpIDwgMC40NTsgb3V0LnB1c2goW3N0aWxsID8gMCA6IE1hdGgubWF4KDAsIDEuMyArIGcoKSAqIDAuNiksIHN0aWxsID8gMCA6IE1hdGgubWF4KDAsIDAuNDUgKyBnKCkgKiAwLjM1KSwgc2MgPyBNYXRoLm1heCgwLCAxLjkgKyBnKCkgKiAwLjYpIDogMCwgcm5kKCkgPCAwLjA2ID8gMSA6IDBdKTsgfVxyXG4gIHJldHVybiBvdXQ7XHJcbn1cclxuIiwgIi8vIElzb2xhdGlvbiBGb3Jlc3QgKExpdSwgVGluZyBhbmQgWmhvdSwgMjAwOCkuIFJhbmRvbSBzcGxpdHMgaXNvbGF0ZSBvZGQgcG9pbnRzXHJcbi8vIGluIGZld2VyIHN0ZXBzIHRoYW4gb3JkaW5hcnkgb25lczsgdGhlIGF2ZXJhZ2UgcGF0aCBsZW5ndGggYmVjb21lcyB0aGUgc2NvcmUuXHJcbmNvbnN0IEVVTEVSID0gMC41NzcyMTU2NjQ5O1xyXG5leHBvcnQgY29uc3QgYXZnUGF0aCA9IChuKSA9PiAobiA8PSAxID8gMCA6IG4gPT09IDIgPyAxIDogMiAqIChNYXRoLmxvZyhuIC0gMSkgKyBFVUxFUikgLSAoMiAqIChuIC0gMSkpIC8gbik7XHJcblxyXG5mdW5jdGlvbiBncm93KHJvd3MsIGRlcHRoLCBsaW1pdCwgcm5kKSB7XHJcbiAgaWYgKGRlcHRoID49IGxpbWl0IHx8IHJvd3MubGVuZ3RoIDw9IDEpIHJldHVybiB7IHNpemU6IHJvd3MubGVuZ3RoIH07XHJcbiAgY29uc3QgZGltcyA9IHJvd3NbMF0ubGVuZ3RoLCBzdGFydCA9IChybmQoKSAqIGRpbXMpIHwgMDtcclxuICBmb3IgKGxldCBrID0gMDsgayA8IGRpbXM7IGsrKykge1xyXG4gICAgY29uc3QgZiA9IChzdGFydCArIGspICUgZGltczsgbGV0IGxvID0gSW5maW5pdHksIGhpID0gLUluZmluaXR5O1xyXG4gICAgZm9yIChjb25zdCByIG9mIHJvd3MpIHsgaWYgKHJbZl0gPCBsbykgbG8gPSByW2ZdOyBpZiAocltmXSA+IGhpKSBoaSA9IHJbZl07IH1cclxuICAgIGlmIChoaSAtIGxvIDwgMWUtOSkgY29udGludWU7XHJcbiAgICBjb25zdCBhdCA9IGxvICsgcm5kKCkgKiAoaGkgLSBsbyksIGwgPSBbXSwgciA9IFtdOyBmb3IgKGNvbnN0IHggb2Ygcm93cykgKHhbZl0gPCBhdCA/IGwgOiByKS5wdXNoKHgpO1xyXG4gICAgaWYgKCFsLmxlbmd0aCB8fCAhci5sZW5ndGgpIGNvbnRpbnVlO1xyXG4gICAgcmV0dXJuIHsgZiwgYXQsIGw6IGdyb3cobCwgZGVwdGggKyAxLCBsaW1pdCwgcm5kKSwgcjogZ3JvdyhyLCBkZXB0aCArIDEsIGxpbWl0LCBybmQpIH07XHJcbiAgfVxyXG4gIHJldHVybiB7IHNpemU6IHJvd3MubGVuZ3RoIH07XHJcbn1cclxuZXhwb3J0IGZ1bmN0aW9uIHRyYWluKHJvd3MsIHsgdHJlZXMgPSA2NCwgc2FtcGxlID0gNjQsIHJuZCA9IE1hdGgucmFuZG9tIH0gPSB7fSkge1xyXG4gIGNvbnN0IG4gPSBNYXRoLm1pbihzYW1wbGUsIHJvd3MubGVuZ3RoKSwgbGltaXQgPSBNYXRoLmNlaWwoTWF0aC5sb2cyKE1hdGgubWF4KDIsIG4pKSksIGZvcmVzdCA9IFtdO1xyXG4gIGZvciAobGV0IHQgPSAwOyB0IDwgdHJlZXM7IHQrKykgeyBjb25zdCBwaWNrID0gcm93cy5zbGljZSgpOyBmb3IgKGxldCBpID0gMDsgaSA8IG47IGkrKykgeyBjb25zdCBqID0gaSArICgocm5kKCkgKiAocGljay5sZW5ndGggLSBpKSkgfCAwKTsgW3BpY2tbaV0sIHBpY2tbal1dID0gW3BpY2tbal0sIHBpY2tbaV1dOyB9IGZvcmVzdC5wdXNoKGdyb3cocGljay5zbGljZSgwLCBuKSwgMCwgbGltaXQsIHJuZCkpOyB9XHJcbiAgcmV0dXJuIHsgZm9yZXN0LCBub3JtOiBhdmdQYXRoKG4pLCBuIH07XHJcbn1cclxuZXhwb3J0IGZ1bmN0aW9uIHdhbGsodHJlZSwgeCkgeyBjb25zdCBwYXRoID0gW107IGxldCBub2RlID0gdHJlZSwgZGVwdGggPSAwOyB3aGlsZSAobm9kZS5mICE9PSB1bmRlZmluZWQpIHsgY29uc3QgbGVmdCA9IHhbbm9kZS5mXSA8IG5vZGUuYXQ7IHBhdGgucHVzaChsZWZ0ID8gMCA6IDEpOyBub2RlID0gbGVmdCA/IG5vZGUubCA6IG5vZGUucjsgZGVwdGgrKzsgfSByZXR1cm4geyBwYXRoLCBsZW5ndGg6IGRlcHRoICsgYXZnUGF0aChub2RlLnNpemUpIH07IH1cclxuZXhwb3J0IGZ1bmN0aW9uIHNjb3JlKG1vZGVsLCB4KSB7IGxldCBzID0gMDsgZm9yIChjb25zdCB0IG9mIG1vZGVsLmZvcmVzdCkgcyArPSB3YWxrKHQsIHgpLmxlbmd0aDsgcmV0dXJuIDIgKiogKC1zIC8gbW9kZWwuZm9yZXN0Lmxlbmd0aCAvIG1vZGVsLm5vcm0pOyB9XHJcbiIsICIvLyBUaGUgcm9ib3QncyB0b3kgcXVlcnkgZW5naW5lOiBURi1JREYgb3ZlciB3b3JkcyBhbmQgbGV0dGVyIHRyaXBsZXMsIHJ1biBpblxyXG4vLyB0aGUgYnJvd3NlciBhZ2FpbnN0IHRoZSBmYWN0cyBiZWxvdy4gW2tleXdvcmRzLCBhbnN3ZXIsIHNxbCwgdGhlIGZldyB3b3JkcyB3cml0dGVuIG9uIHRoZSBzbGlwXVxyXG5leHBvcnQgY29uc3QgRkFDVFMgPSBbXHJcbiAgWyd3aG8gaXMgYXJ5YW4gYWJvdXQgaW50cm9kdWNlIHlvdXJzZWxmIHN1bW1hcnkgbmFtZSBiYWNrZ3JvdW5kIGJpbycsICdBcnlhbiBTaHJpdmFzdGF2LCBhbiBBSSBlbmdpbmVlciBpbiBQdW5lIHdobyBzaGlwcyBwcm9kdWN0aW9uIGZpbnRlY2ggc3lzdGVtcy4nLCBcIlNFTEVDVCBuYW1lLCByb2xlLCBjaXR5IEZST00gcGVvcGxlIFdIRVJFIGlkID0gMVwiLCAnQUkgZW5naW5lZXIsIFB1bmUnXSxcclxuICBbJ3N0dWR5IHN0dWRpZWQgY29sbGVnZSB1bml2ZXJzaXR5IGRlZ3JlZSBlZHVjYXRpb24gc2Nob29sIG5pdCBnb2EgZ3BhIGdyYWRlIGJ0ZWNoIGdyYWR1YXRlJywgJ0IuVGVjaCBpbiBDb21wdXRlciBTY2llbmNlIGFuZCBFbmdpbmVlcmluZyBhdCBOSVQgR29hLCAyMDIwIHRvIDIwMjQuIEdQQSA4LjkzIG91dCBvZiAxMC4nLCAnU0VMRUNUIHNjaG9vbCwgZGVncmVlLCBncGEgRlJPTSBlZHVjYXRpb24nLCAnTklUIEdvYSwgR1BBIDguOTMnXSxcclxuICBbJ3dvcmsgam9iIGNvbXBhbnkgZW1wbG95ZXIgY3VycmVudCByb2xlIHRpdGxlIHBvc2l0aW9uIHdpbmppdCBkb2luZyBub3cnLCAnUHJvamVjdCBFbmdpbmVlciAoU0RFLTIpIGFuZCBBSSBJbml0aWF0aXZlIExlYWQgYXQgV2luaml0IFRlY2hub2xvZ2llcy4gSm9pbmVkIEp1bmUgMjAyNCwgcHJvbW90ZWQgQXByaWwgMjAyNi4nLCAnU0VMRUNUIHRpdGxlLCBjb21wYW55LCBzaW5jZSBGUk9NIGpvYnMgV0hFUkUgdW50aWwgSVMgTlVMTCcsICdTREUtMiBhdCBXaW5qaXQnXSxcclxuICBbJ2V4cGVyaWVuY2UgeWVhcnMgbG9uZyBjYXJlZXIgaGlzdG9yeSBzZW5pb3JpdHknLCAnMi41KyB5ZWFycyBidWlsZGluZyBwcm9kdWN0aW9uIHN5c3RlbXMgc2luY2UgSnVuZSAyMDI0LCBhZnRlciB0d28gaW50ZXJuc2hpcHMuJywgJ1NFTEVDVCBzdW0oeWVhcnMpIEZST00gam9icycsICcyLjUrIHllYXJzJ10sXHJcbiAgWyd3b24gd2luIHdpbnMgd2lubmVyIHdpbm5pbmcgaGFja2F0aG9uIGhhY2thdGhvbnMgcHJpemUgYXdhcmQgYXdhcmRzIGZpcnN0IHBsYWNlIGhhY2thaSBpaXQgYm9tYmF5IHRyYXZlbCBhc3Npc3RhbnQgYWNoaWV2ZW1lbnQgYW55dGhpbmcnLCAnWWVzLiBGaXJzdCBwbGFjZSBhdCBIYWNrQUksIElJVCBCb21iYXkgVGVjaGZlc3QsIGluIERlY2VtYmVyIDIwMjMsIHdpdGggYW4gQUkgdHJhdmVsIGFzc2lzdGFudC4gODE4IHBlb3BsZSBlbnRlcmVkLicsIFwiU0VMRUNUIGV2ZW50LCBwbGFjZSBGUk9NIGNvbnRlc3RzIE9SREVSIEJZIHBsYWNlIExJTUlUIDFcIiwgJzFzdCBhdCBIYWNrQUknXSxcclxuICBbJ2N0ZiBjYXB0dXJlIGZsYWcgc2VjdXJpdHkgY3liZXJzZWN1cml0eSBoYWNrIGhhY2tlciBoYWNraW5nIGNvbnRlc3QgdmFwdCcsICdGaXJzdCBwbGFjZSBpbiBhIDE0LWhvdXIgQ2FwdHVyZSB0aGUgRmxhZyBjb250ZXN0IGF0IEdvYSBDb2xsZWdlIG9mIEVuZ2luZWVyaW5nIGluIEFwcmlsIDIwMjQuIEF0IHdvcmssIFdpblNlYyBjaGVja3MgY29kZSBiZWZvcmUgZXZlcnkgcHVzaC4nLCBcIlNFTEVDVCBldmVudCwgcGxhY2UgRlJPTSBjb250ZXN0cyBXSEVSRSBraW5kID0gJ3NlY3VyaXR5J1wiLCAnMXN0IHBsYWNlJ10sXHJcbiAgWydkYXRhIHNjaWVuY2Ugc2NpZW50aXN0IGRhdGF0aG9uIGRhdGF0aG9ucyBhbmFseXNpcyByZWNvbW1lbmRlciBzZW50aW1lbnQga2FnZ2xlIHN0YXRpc3RpY3MgcGFuZGFzJywgJ1RoaXJkIHBsYWNlIGF0IHR3byBkYXRhdGhvbnMsIEJJVFMgUGlsYW5pIGluIDIwMjIgYW5kIElJVCBCSFUgaW4gMjAyMywgcGx1cyByZWNvbW1lbmRlciBhbmQgc2VudGltZW50IHByb2plY3RzLicsIFwiU0VMRUNUIGV2ZW50LCBwbGFjZSBGUk9NIGNvbnRlc3RzIFdIRVJFIGtpbmQgPSAnZGF0YXRob24nXCIsICczcmQsIHR3aWNlJ10sXHJcbiAgWydpY3BjIGxlZXRjb2RlIGNvbXBldGl0aXZlIHByb2dyYW1taW5nIGFsZ29yaXRobSBhbGdvcml0aG1zIGRhdGEgc3RydWN0dXJlcyBkc2EgY29kaW5nIHJhdGluZyBrbmlnaHQgcHJvYmxlbXMnLCAnSUNQQyBBc2lhIEFtcml0YXB1cmkgcmVnaW9uYWxpc3QsIHRvcCAyMjggb2YgMywzNjggdGVhbXMuIExlZXRDb2RlIEtuaWdodCwgcmF0ZWQgMTkwOSwgNjAwKyBwcm9ibGVtcyBzb2x2ZWQuJywgXCJTRUxFQ1Qgc2l0ZSwgcmF0aW5nLCBzb2x2ZWQgRlJPTSBwcmFjdGljZVwiLCAnUmF0ZWQgMTkwOSddLFxyXG4gIFsnaGFja3J4IHJlY29tbWVuZGF0aW9uIGdyYXBoIHJlY29tbWVuZGVyIGJhamFqIHByb2R1Y3RzIGphbnVzZ3JhcGgnLCAnVG9wIDM2IG9mIDQsMDAwKyB0ZWFtcyBhdCBIYWNrUnggNC4wLCB3aXRoIGEgZ3JhcGggcmVjb21tZW5kYXRpb24gZW5naW5lIG92ZXIgNTAwLDAwMCsgcHJvZHVjdHMuJywgXCJTRUxFQ1QgcHJvamVjdCwgdGVhbXMgRlJPTSBjb250ZXN0cyBXSEVSRSBldmVudCA9ICdIYWNrUnggNC4wJ1wiLCAnVG9wIDM2IG9mIDQsMDAwKyddLFxyXG4gIFsnYWkgYWkgbWwgbWFjaGluZSBsZWFybmluZyBsbG0gbGxtcyBnZW5haSBnZW5lcmF0aXZlIHJhZyBhZ2VudCBhZ2VudHMgYWdlbnRpYyBtY3AgY2xhdWRlIHByb21wdCBtb2RlbCBtb2RlbHMnLCAnQSBwbGFpbi1FbmdsaXNoIHF1ZXJ5IGVuZ2luZSwgYSBzdWl0ZSBvZiBjb2RpbmcgYWdlbnRzIGFuZCBhIG1vZGVsIHRoYXQgc3BvdHMgb2RkIGJlaGF2aW91ciwgYWxsIGluIHByb2R1Y3Rpb24uIFRvb2xzOiBDbGF1ZGUgQ29kZSwgTUNQLCBSQUcsIHBndmVjdG9yLCBzY2lraXQtbGVhcm4gYW5kIFB5VG9yY2guJywgXCJTRUxFQ1QgbmFtZSBGUk9NIHByb2plY3RzIFdIRVJFIGFyZWEgPSAnYWknXCIsICdMTE1zLCBhZ2VudHMsIE1MJ10sXHJcbiAgWydxdWVyeSBlbmdpbmUgbmwyc3FsIHNxbCBuYXR1cmFsIGxhbmd1YWdlIGVuZ2xpc2ggcXVlc3Rpb24gcXVlc3Rpb25zIGVtYmVkZGluZ3MgZW1iZWRkaW5nIHBndmVjdG9yIGdyYXBoIHRyYXZlcnNhbCBzY2hlbWEgbWV0YWRhdGEgZW5yaWNobWVudCByZXRyaWV2YWwgd29ya3MnLCAnSGUgYnVpbHQgdGhlIHBpcGVsaW5lIHRoYXQgdHVybnMgYSBwbGFpbiBxdWVzdGlvbiBpbnRvIFNRTC4gcGd2ZWN0b3IgZW1iZWRkaW5ncyBmaW5kIHRoZSB0YWJsZXMgYW5kIGdyYXBoIHRyYXZlcnNhbCBsaW5rcyB0aGVtLCBhY3Jvc3MgMTkgZGF0YWJhc2VzIGFuZCAxLDkwMCsgdGFibGVzIHdpdGggbm8gZm9yZWlnbiBrZXlzLicsICdTRUxFQ1Qgc3RlcCBGUk9NIHF1ZXJ5X2VuZ2luZSBPUkRFUiBCWSBzdGVwJywgJ1F1ZXN0aW9uIGluLCBTUUwgb3V0J10sXHJcbiAgWydtZWFzdXJlIG1lYXN1cmVkIG1lYXN1cmVtZW50IG1ldHJpYyBtZXRyaWNzIHByb29mIHByb3ZlIGV2aWRlbmNlIGFjY3VyYWN5IGFjY3VyYWN5IGFjY3VyYXRlIGFjY3VyYXRlIHByZWNpc2lvbiByZWNhbGwgZmFsc2UgcG9zaXRpdmUgcG9zaXRpdmVzIHJhdGUgZXZhbHVhdGUgZXZhbHVhdGVkIGV2YWx1YXRpb24gYmVuY2htYXJrIHBlcmNlbnQgOTggMjUnLCAnR29vZCBpbnRlcnZpZXcgcXVlc3Rpb24uIEkgb25seSBrbm93IHRoZSBoZWFkbGluZSBudW1iZXIuIEVtYWlsIGhpbSBhbmQgYXNrIGhvdyBpdCB3YXMgbWVhc3VyZWQuJywgJ1NFTEVDVCBtZXRob2QgRlJPTSBtZXRyaWNzIC0tIGFzayBoaW0nLCAnQXNrIGhpbSB0aGF0J10sXHJcbiAgWydwYXltZW50IHBheW1lbnRzIGlkZW1wb3RlbnQgaWRlbXBvdGVuY3kgZHVwbGljYXRlIG91dGJveCBpbmJveCByZXF1ZXN0cyB0cmFuc2FjdGlvbiB0cmFuc2FjdGlvbnMgY2FyZCByZXRyeSByZXRyaWVzIGRpc3RyaWJ1dGVkIGNvbnNpc3RlbmN5IHVwaScsICc1MDAsMDAwKyBBUEksIHBheW1lbnQgYW5kIGNhcmQgcmVxdWVzdHMgYSBkYXksIG9uIHRoZSBPdXRib3gtSW5ib3ggcGF0dGVybiBhY3Jvc3MgdGhyZWUgZGF0YWJhc2VzLiBBIHJlcGVhdCBuZXZlciBwYXlzIHR3aWNlLicsICdTRUxFQ1QgaWQgRlJPTSByZXF1ZXN0cyBXSEVSRSBwYWlkID4gMSAtLSAwIHJvd3MnLCAnUGFpZCBvbmNlLCBldmVyeSB0aW1lJ10sXHJcbiAgWydqYXZhIHNwcmluZyBib290IGJhY2tlbmQgbWljcm9zZXJ2aWNlcyBhcGkgcmVzdCBzZXJ2aWNlJywgJ0phdmEgYW5kIFNwcmluZyBCb290IGFyZSBoaXMgbWFpbiB0b29sczogbWljcm9zZXJ2aWNlcyBhY3Jvc3MgZm91ciBlbnRlcnByaXNlIGZpbnRlY2ggYW5kIGJhbmtpbmcgcGxhdGZvcm1zIHdpdGggMTAsMDAwKyBjb25jdXJyZW50IHVzZXJzLicsIFwiU0VMRUNUIHN0YWNrLCB1c2VycyBGUk9NIHBsYXRmb3JtcyBXSEVSRSBzdGFjayB+ICdzcHJpbmcnXCIsICcxMCwwMDArIGF0IG9uY2UnXSxcclxuICBbJ2Jlc3QgYmlnZ2VzdCBmYXZvdXJpdGUgZmF2b3JpdGUgcHJvdWRlc3QgZ3JlYXRlc3QgdG9wIGhhcmRlc3QgaW1wcmVzc2l2ZSBwcm9qZWN0IHByb2plY3RzIGJ1aWx0IGJ1aWxkJywgJ0hpcyBxdWVyeSBlbmdpbmUsIHdoaWNoIHR1cm5zIHBsYWluIHF1ZXN0aW9ucyBpbnRvIFNRTCBhY3Jvc3MgMTkgZGF0YWJhc2VzIGFuZCAxLDkwMCsgdGFibGVzIHdpdGggbm8gZm9yZWlnbiBrZXlzLicsICdTRUxFQ1QgbmFtZSBGUk9NIHByb2plY3RzIE9SREVSIEJZIGRpZmZpY3VsdHkgREVTQyBMSU1JVCAxJywgJzEsOTAwKyB0YWJsZXMsIG9uZSBxdWVzdGlvbiddLFxyXG4gIFsnZmludGVjaCBmaW5hbmNlIGZpbmFuY2lhbCBiYW5raW5nIGJhbmsgYmFua3MgZG9tYWluIGluZHVzdHJ5IGV4cGVyaWVuY2UgcGxhdGZvcm1zIGNsaWVudHMnLCAnWWVzLiBGb3VyIGVudGVycHJpc2UgZmludGVjaCBhbmQgYmFua2luZyBwbGF0Zm9ybXMgd2l0aCAxMCwwMDArIGNvbmN1cnJlbnQgdXNlcnMsIGluY2x1ZGluZyBtb2JpbGUgYmFua2luZywgc3R1ZGVudCBsZW5kaW5nIGFuZCBmaW5hbmNlIGFuYWx5dGljcy4nLCBcIlNFTEVDVCBwbGF0Zm9ybSwgdXNlcnMgRlJPTSBwbGF0Zm9ybXMgV0hFUkUgZG9tYWluID0gJ2ZpbnRlY2gnXCIsICc0IHBsYXRmb3JtcyddLFxyXG4gIFsna3ViZXJuZXRlcyBkb2NrZXIgYXdzIGNsb3VkIGRldm9wcyBjaWNkIHBpcGVsaW5lIHRlcnJhZm9ybSBpbmZyYXN0cnVjdHVyZSBsaW51eCBuZ2lueCBqZW5raW5zIGRlcGxveSBkZXBsb3ltZW50IGs4cycsICdZZXMuIDE1KyBjb250YWluZXJpc2VkIHNlcnZpY2VzIG9uIERvY2tlciwgS3ViZXJuZXRlcywgTmdpbnggYW5kIEFXUy4gRGVwbG95bWVudCBsZWFkIHRpbWUgZG93biA0MCUsIHJlY292ZXJ5IHRpbWUgZG93biAzNSUuJywgXCJTRUxFQ1Qgc2VydmljZSwgc3RhdHVzIEZST00gY29udGFpbmVyc1wiLCAnWWVzLiAxNSsgc2VydmljZXMnXSxcclxuICBbJ2thZmthIHJlZGlzIHN0cmVhbWluZyBldmVudHMgcXVldWUgY2FjaGUgcmVhbHRpbWUgYW5hbHl0aWNzJywgJ0thZmthIGF0IDEwLDAwMCsgZXZlbnRzIGEgbWludXRlIHdpdGggUmVkaXMgY2FjaGluZyBvbiBhIHBsYW5uaW5nIGFuZCBhbmFseXRpY3MgcGxhdGZvcm0uIFF1ZXJ5IGxhdGVuY3kgZmVsbCA3MCUuJywgXCJTRUxFQ1QgYXZnKGV2ZW50c19wZXJfbWluKSBGUk9NIHN0cmVhbXNcIiwgJzEwLDAwMCsgYSBtaW51dGUnXSxcclxuICBbJ2ZyYXVkIGRldGVjdGlvbiBpc29sYXRpb24gZm9yZXN0IGFub21hbHkgYXR0ZXN0YXRpb24gbGl2ZW5lc3Mgc3Bvb2YnLCAnRGV2aWNlIGF0dGVzdGF0aW9uIGFuZCBsaXZlbmVzcyBjaGVja3MgdGhhdCBibG9jayA5OCUgb2YgYXV0b21hdGVkIGFuZCBzcG9vZmVkIGF0dGVtcHRzLCBwbHVzIGFuIElzb2xhdGlvbiBGb3Jlc3QgdGhhdCBzY29yZXMgYmVoYXZpb3VyIGJlc2lkZSBNRkEuJywgXCJTRUxFQ1QgbGF5ZXIsIGJsb2NrZWQgRlJPTSBkZWZlbmNlc1wiLCAnOTglIGJsb2NrZWQnXSxcclxuICBbJ2xvYW4gbG9hbnMgYXBwIGxlbmRpbmcgbGVuZCBtaWNybyBkaXNidXJzZW1lbnQgcGF5b3V0IHBheW91dHMgc3R1ZGVudCBtb25leScsICdTdHVkZW50IGxvYW5zIG9mICQzNSB0byAkNTAwLCBwYWlkIG91dCBpbiB1bmRlciA1IG1pbnV0ZXMuIEl0IHVzZWQgdG8gdGFrZSAyIGRheXMuJywgXCJTRUxFQ1QgYmVmb3JlLCBhZnRlciBGUk9NIHBheW91dHMgV0hFUkUgcHJvZHVjdCA9ICdtaWNybyBsb2FuJ1wiLCAnMiBkYXlzIHRvIDUgbWludXRlcyddLFxyXG4gIFsnbW9iaWxlIGJhbmtpbmcgYXBwIGFuZHJvaWQgaW9zIHJlYWN0IG5hdGl2ZSBmbHV0dGVyIGJhbmsnLCBcIkhlIGxlYWRzIGZ1bGwtc3RhY2sgYXJjaGl0ZWN0dXJlIGZvciBhIHJlZ2lvbmFsIGJhbmsncyBtb2JpbGUgYXBwOiA1MCwwMDArIHVzZXJzLCBSZWFjdCBOYXRpdmUgaW4gZnJvbnQsIGEgU3ByaW5nIEJvb3QgQkZGIGJlaGluZC5cIiwgXCJTRUxFQ1QgYXBwLCB1c2VycyBGUk9NIHBsYXRmb3JtcyBXSEVSRSBraW5kID0gJ21vYmlsZSdcIiwgJzUwLDAwMCsgdXNlcnMnXSxcclxuICBbJ2Zyb250ZW5kIHJlYWN0IGFuZ3VsYXIgbmV4dGpzIG5leHQgamF2YXNjcmlwdCB1aSB3ZWIgZ2ZpYWwnLCAnUmVhY3QsIFJlYWN0IE5hdGl2ZSwgQW5ndWxhciBhbmQgTmV4dC5qcy4gSGlzIGZpcnN0IGludGVybnNoaXAsIGF0IEdGSUFMIGluIDIwMjIsIHdhcyBmcm9udGVuZC4nLCBcIlNFTEVDVCBza2lsbCBGUk9NIHNraWxscyBXSEVSRSBhcmVhID0gJ2Zyb250ZW5kJ1wiLCAnUmVhY3QsIEFuZ3VsYXIsIE5leHQuanMnXSxcclxuICBbJ3Jlc2VhcmNoIGludGVybiBpbnRlcm5zaGlwIGJpdHMgcGlsYW5pIHNwYXRpYWwgY29nbml0aW9uIHBhcGVyJywgJ1Jlc2VhcmNoIGludGVybiBhdCBCSVRTIFBpbGFuaSwgR29hIGNhbXB1cywgSnVuZSB0byBKdWx5IDIwMjMsIHN0dWR5aW5nIHNwYXRpYWwgY29nbml0aW9uIHRvIGF1dG9tYXRlIGluZHVzdHJpYWwgcHJvY2Vzc2VzLicsIFwiU0VMRUNUIHRvcGljLCBsYWIgRlJPTSByZXNlYXJjaFwiLCAnQklUUyBQaWxhbmksIDIwMjMnXSxcclxuICBbJ21hbHdhcmUgZ2FuIGdhbnMgZGlmZnVzaW9uIHB5dG9yY2ggYWR2ZXJzYXJpYWwgYW50aXZpcnVzIGZpbmFsIHllYXIgZGVlcCBsZWFybmluZycsICdIaXMgZmluYWwteWVhciBwcm9qZWN0IHVzZWQgR0FOcyBhbmQgZGlmZnVzaW9uIG1vZGVscyB0byBtdXRhdGUgbWFsd2FyZSBzYW1wbGVzLCBzdHJlc3MtdGVzdGluZyBhbnRpdmlydXMgZGV0ZWN0aW9uIHNvIGl0IGNhbiBiZSBoYXJkZW5lZC4nLCBcIlNFTEVDVCBwcm9qZWN0IEZST00gcHJvamVjdHMgV0hFUkUgc3RhY2sgfiAncHl0b3JjaCdcIiwgJ0dBTnMgdnMgYW50aXZpcnVzJ10sXHJcbiAgWyd3aGVyZSBsaXZlIGJhc2VkIGxvY2F0aW9uIGNpdHkgcHVuZSByZWxvY2F0ZSByZWxvY2F0aW9uIHJlbW90ZSBoeWJyaWQgb25zaXRlIGluZGlhIG1vdmUnLCAnUHVuZSwgSW5kaWEuIE9wZW4gdG8gb24tc2l0ZSwgaHlicmlkIG9yIHJlbW90ZSB3b3JrIGFjcm9zcyBJbmRpYS4nLCAnU0VMRUNUIGNpdHksIG9wZW5fdG8gRlJPTSBwZW9wbGUgV0hFUkUgaWQgPSAxJywgJ1B1bmUsIEluZGlhJ10sXHJcbiAgWydoaXJlIGhpcmluZyBhdmFpbGFibGUgb3BlbiBsb29raW5nIG9wcG9ydHVuaXR5IG9wcG9ydHVuaXRpZXMgdmFjYW5jeSBqb2luIHJlY3J1aXQgbm90aWNlJywgJ1llcywgaGUgaXMgb3BlbiB0byBBSS9NTCBlbmdpbmVlciByb2xlcy4gSGlzIGVtYWlsIGlzIGF0IHRoZSBlZGdlIG9mIHRoZSBtYXAuJywgJ1NFTEVDVCBvcGVuX3RvX3dvcmsgRlJPTSBwZW9wbGUgV0hFUkUgaWQgPSAxJywgJ1llcy4gU2F5IGhlbGxvLiddLFxyXG4gIFsnY29udGFjdCBlbWFpbCByZWFjaCBsaW5rZWRpbiBnaXRodWIgbWVzc2FnZSB0YWxrJywgJ0VtYWlsLCBMaW5rZWRJbiBhbmQgR2l0SHViIGFyZSBhdCB0aGUgZWRnZSBvZiB0aGUgbWFwLCB0aHJlZSBjaGFwdGVycyBvbi4nLCAnU0VMRUNUIGNoYW5uZWwgRlJPTSBjb250YWN0cycsICdBdCB0aGUgZWRnZSBvZiB0aGUgbWFwJ10sXHJcbiAgWydzcGVhayBzcG9rZW4gaHVtYW4gaGluZGkgZW5nbGlzaCBrb25rYW5pIG1hcmF0aGkgbGFuZ3VhZ2VzJywgJ0VuZ2xpc2ggYW5kIEhpbmRpIGZsdWVudGx5LCBwcm9maWNpZW50IEtvbmthbmksIGFuZCBiZWdpbm5lciBNYXJhdGhpLicsICdTRUxFQ1QgbGFuZ3VhZ2UsIGxldmVsIEZST00gbGFuZ3VhZ2VzJywgJ0ZvdXIgbGFuZ3VhZ2VzJ10sXHJcbiAgWydwcm9ncmFtbWluZyBsYW5ndWFnZSBsYW5ndWFnZXMgY29kZSBweXRob24gdHlwZXNjcmlwdCBjKysgc3FsIGtub3cnLCAnSmF2YSwgVHlwZVNjcmlwdCwgUHl0aG9uLCBTUUwsIEphdmFTY3JpcHQsIEMgYW5kIEMrKy4nLCBcIlNFTEVDVCBza2lsbCBGUk9NIHNraWxscyBXSEVSRSBhcmVhID0gJ2xhbmd1YWdlJ1wiLCAnU2V2ZW4gbGFuZ3VhZ2VzJ10sXHJcbiAgWydnYW1lIGdhbWVzIGZ1biBob2JieSBzaWRlIHByb2plY3Qgcm9ib3NsYXllciBob3ZlciBwb2ludGVyIGdlc3R1cmUgb3BlbmN2JywgJ1JvYm9TbGF5ZXIsIGEgc2lkZS1zY3JvbGxpbmcgc2hvb3RlciB3cml0dGVuIGluIEMsIGFuZCBIb3ZlciBQb2ludGVyLCB3aGljaCBtb3ZlcyB0aGUgbW91c2Ugd2l0aCBvbmUgZmluZ2VyIGluIHRoZSBhaXIuIEJvdGggZnJvbSAyMDIyLicsIFwiU0VMRUNUIG5hbWUsIHllYXIgRlJPTSBzaWRlX3Byb2plY3RzIE9SREVSIEJZIHllYXJcIiwgJ1JvYm9TbGF5ZXIsIDIwMjInXSxcclxuICBbJ2V4dHJhIG1pbGVyIHJlY29nbml0aW9uIGNvbGxlYWd1ZSBwZXJmb3JtYW5jZSBwcm9tb3Rpb24gcHJvbW90ZWQnLCAnVHdvIEV4dHJhIE1pbGVyIGF3YXJkcyBpbiAyMDI1IGZvciBwcm9kdWN0aW9uIHN0YWJpbGl0eSBhbmQgQ0kvQ0QsIHRoZW4gYSBwcm9tb3Rpb24gaW4gQXByaWwgMjAyNi4nLCBcIlNFTEVDVCBhd2FyZCwgeWVhciBGUk9NIHJlY29nbml0aW9uXCIsICdFeHRyYSBNaWxlciwgdHdpY2UnXSxcclxuICBbJ2xlYWQgbGVhZGVyIGxlYWRlcnNoaXAgdGVhbSBtYW5hZ2UgbWVudG9yIGluaXRpYXRpdmUgYWRvcHRpb24nLCAnQUkgSW5pdGlhdGl2ZSBMZWFkOiBoZSBicm91Z2h0IENsYXVkZSBDb2RlLCBjdXN0b20gTUNQIHNlcnZlcnMgYW5kIGFnZW50aWMgVlMgQ29kZSBleHRlbnNpb25zIHRvIHRoZSB3aG9sZSBjb21wYW55LiBEZWxpdmVyeSB2ZWxvY2l0eSByb3NlIDI1JS4nLCBcIlNFTEVDVCBpbml0aWF0aXZlLCBlZmZlY3QgRlJPTSBsZWFkZXJzaGlwXCIsICdBSSBJbml0aWF0aXZlIExlYWQnXSxcclxuICBbJ3Rlc3QgdGVzdGluZyB0ZGQganVuaXQgcXVhbGl0eSBsYXRlbmN5IHBlcmZvcm1hbmNlIGZhc3Qgc3BlZWQgbW9uaXRvcmluZycsICdKVW5pdCwgVEREIGFuZCBwOTkgbGF0ZW5jeSBhbGVydHMuIFRoZSBsZW5kaW5nIEFQSSBhdmVyYWdlcyB1bmRlciAxMjAgbXMuJywgJ1NFTEVDVCBwOTksIGF2Z19tcyBGUk9NIGxhdGVuY3knLCAnVW5kZXIgMTIwIG1zJ10sXHJcbiAgWydkYXRhYmFzZSBkYXRhYmFzZXMgcG9zdGdyZXMgcG9zdGdyZXNxbCBzcWwgdGFibGVzIHNjaGVtYSBxdWVyeSBmb3JlaWduIGtleXMnLCAnUG9zdGdyZVNRTCBhdCB3b3JrLCBhbmQgYSBxdWVyeSBlbmdpbmUgdGhhdCByZWFkcyAxOSBkYXRhYmFzZXMgYW5kIDEsOTAwKyB0YWJsZXMgd2l0aCBubyBmb3JlaWduIGtleXMgYmV0d2VlbiB0aGVtLicsICdTRUxFQ1QgY291bnQoKikgRlJPTSBpbmZvcm1hdGlvbl9zY2hlbWEudGFibGVzJywgJzE5IGRhdGFiYXNlcyddLFxyXG4gIFsnc2FsYXJ5IHBheSBjdGMgZXhwZWN0ZWQgY29tcGVuc2F0aW9uIHBhY2thZ2UgbHBhJywgJ05vdCBvbiBteSBtYXAuIEVtYWlsIGhpbSBhbmQgYXNrLicsICdTRUxFQ1QgZXhwZWN0ZWRfY3RjIEZST00gcGVvcGxlIC0tIHBlcm1pc3Npb24gZGVuaWVkJywgJ1Blcm1pc3Npb24gZGVuaWVkJ10sXHJcbiAgWydwaG9uZSBudW1iZXIgd2hhdHNhcHAgY2FsbCBtb2JpbGUgbnVtYmVyJywgJ05vdCBvbiBmaWxlIGhlcmUuIEVtYWlsIHdvcmtzIGJlc3QuJywgJ1NFTEVDVCBwaG9uZSBGUk9NIHBlb3BsZSAtLSAwIHJvd3MnLCAnMCByb3dzJ10sXHJcbiAgWydyb2JvdCByb2JvdHMgd2hvIGFyZSB5b3UgeW91ciBuYW1lIHdoYXQgYXJlIHlvdSB5b3Vyc2VsZiBzZWxmJywgJ0kgYW0gdGhlIGxhc3Qgcm9ib3QgZnJvbSBSb2JvU2xheWVyLiBIZSB0b29rIG1lIGFsb25nIGluIDIwMjIsIGFuZCB0YXVnaHQgbWUgb25lIHRoaW5nIHBlciBjaGFwdGVyLicsICdTRUxFQ1QgcGFydHMgRlJPTSByb2JvdHMgV0hFUkUgZm91bmQgPSAyMDIyJywgJ1RoZSBsYXN0IG9uZSBmcm9tIFJvYm9TbGF5ZXInXSxcclxuICBbJ2Fzc2VtYmxlciBzaWMgY29tcGlsZXIgbWFjaGluZSBjb2RlIGFzc2VtYmx5JywgJ0EgdHdvLXBhc3MgYXNzZW1ibGVyIGZvciBTSUMsIHdyaXR0ZW4gd2l0aCBhIGNsYXNzbWF0ZSBpbiBBcHJpbCAyMDIyLiBQYXNzIG9uZSBtYXBzIHRoZSBsYWJlbHMsIHBhc3MgdHdvIHdyaXRlcyB0aGUgb2JqZWN0IGNvZGUuJywgJ1NFTEVDVCBuYW1lIEZST00gcHJvamVjdHMgV0hFUkUgeWVhciA9IDIwMjInLCAnTWFwIGZpcnN0LCB0aGVuIG1vdmUnXSxcclxuXTtcclxuY29uc3QgU1RPUCA9IG5ldyBTZXQoJ2EgYW4gdGhlIGlzIGFyZSB3YXMgd2VyZSBiZSBkbyBkb2VzIGRpZCBoYXMgaGF2ZSBoYWQgaGUgaGlzIGhpbSBzaGUgaGVyIHRoZXkgaSB5b3UgeW91ciB5b3VycyBteSBtZSBvZiBpbiBvbiBhdCB0byBmb3Igd2l0aCBhbmQgb3Igd2hhdCB3aGljaCBob3cgY2FuIGNvdWxkIHdvdWxkIHdpbGwgYWJvdXQgYW55IGl0IHRoaXMgdGhhdCB0aGVyZSB3aG8gdGVsbCBnaXZlJy5zcGxpdCgnICcpKTtcclxuY29uc3Qgd29yZHMgPSAocykgPT4gcy50b0xvd2VyQ2FzZSgpLnJlcGxhY2UoL1teYS16MC05KyMgXSsvZywgJyAnKS5zcGxpdCgvXFxzKy8pLmZpbHRlcigodykgPT4gdyAmJiAhU1RPUC5oYXModykpO1xyXG5jb25zdCBncmFtcyA9ICh3KSA9PiB7IGNvbnN0IHAgPSBgXiR7d30kYCwgbyA9IFtdOyBmb3IgKGxldCBpID0gMDsgaSA8IHAubGVuZ3RoIC0gMjsgaSsrKSBvLnB1c2gocC5zbGljZShpLCBpICsgMykpOyByZXR1cm4gbzsgfTtcclxuY29uc3QgdmVjID0gKHMsIGV4dHJhID0gJycpID0+IHsgY29uc3QgbSA9IG5ldyBNYXAoKSwgYWRkID0gKGssIHYpID0+IG0uc2V0KGssIChtLmdldChrKSA/PyAwKSArIHYpOyBmb3IgKGNvbnN0IHcgb2Ygd29yZHMocykpIHsgYWRkKHcsIHcgPT09ICdleHBlcmllbmNlJyA/IDAuOCA6IDMpOyBmb3IgKGNvbnN0IGcgb2YgZ3JhbXModykpIGFkZChnLCAwLjYpOyB9IGZvciAoY29uc3QgdyBvZiB3b3JkcyhleHRyYSkpIGFkZCh3LCAwLjUpOyByZXR1cm4gbTsgfTtcclxuY29uc3QgZG9jcyA9IEZBQ1RTLm1hcCgoW2ssIGFdKSA9PiB2ZWMoaywgYSkpLCBkZiA9IG5ldyBNYXAoKTsgZm9yIChjb25zdCBkIG9mIGRvY3MpIGZvciAoY29uc3QgayBvZiBkLmtleXMoKSkgZGYuc2V0KGssIChkZi5nZXQoaykgPz8gMCkgKyAxKTtcclxuY29uc3QgaWRmID0gKGspID0+IE1hdGgubG9nKDEgKyBkb2NzLmxlbmd0aCAvIChkZi5nZXQoaykgPz8gMC41KSksIG5vcm0gPSAoZCkgPT4gTWF0aC5zcXJ0KFsuLi5kXS5yZWR1Y2UoKHMsIFtrLCB2XSkgPT4gcyArICh2ICogaWRmKGspKSAqKiAyLCAwKSksIGxlbiA9IGRvY3MubWFwKG5vcm0pO1xyXG5jb25zdCB2b2NhYiA9IFsuLi5uZXcgU2V0KEZBQ1RTLmZsYXRNYXAoKFtrXSkgPT4gd29yZHMoaykpKV0ubWFwKCh3KSA9PiBbdywgbmV3IFNldChncmFtcyh3KSldKTtcclxuLy8gbmVhcmVzdCBrbm93biB3b3JkLCBzbyBzbWFsbCB0eXBvcyBzdGlsbCBmaW5kIHRoZSByaWdodCBodXRcclxuY29uc3QgZml4ID0gKHcpID0+IHsgaWYgKGRmLmhhcyh3KSB8fCB3Lmxlbmd0aCA8IDQpIHJldHVybiB3OyBjb25zdCBnID0gZ3JhbXModyk7IGxldCBiID0gMC40MiwgbyA9IHc7IGZvciAoY29uc3QgW3YsIHNdIG9mIHZvY2FiKSB7IGNvbnN0IG4gPSBnLmZpbHRlcigoeCkgPT4gcy5oYXMoeCkpLmxlbmd0aCwgaiA9IG4gLyAoZy5sZW5ndGggKyBzLnNpemUgLSBuKTsgaWYgKGogPiBiKSB7IGIgPSBqOyBvID0gdjsgfSB9IHJldHVybiBvOyB9O1xyXG5jb25zdCBMSU1JVCA9IDAuNTsgLy8gYmVsb3cgdGhpcywgYWRtaXQgaXQgaXMgbm90IG9uIHRoZSBtYXBcclxuZXhwb3J0IGZ1bmN0aW9uIGFzayhxdWVzdGlvbikge1xyXG4gIGNvbnN0IHEgPSB2ZWMod29yZHMocXVlc3Rpb24pLm1hcChmaXgpLmpvaW4oJyAnKSB8fCAocXVlc3Rpb24udHJpbSgpID8gJ2ludHJvZHVjZScgOiAnJykpOyBpZiAoIXEuc2l6ZSkgcmV0dXJuIG51bGw7IGxldCBiZXN0ID0gLTEsIHRvcCA9IDAsIG1pc3MgPSAwO1xyXG4gIGZvciAoY29uc3QgayBvZiBbLi4ucS5rZXlzKCldKSBpZiAoIWRmLmhhcyhrKSkgeyBpZiAoay5sZW5ndGggIT09IDMpIG1pc3MrKzsgcS5kZWxldGUoayk7IH1cclxuICBjb25zdCBuID0gbm9ybShxKSAqICgxICsgbWlzcyAqIDAuMTIpIHx8IDE7XHJcbiAgZG9jcy5mb3JFYWNoKChkLCBpKSA9PiB7IGxldCBzID0gMDsgZm9yIChjb25zdCBbaywgdl0gb2YgcSkgaWYgKGQuaGFzKGspKSBzICs9IHYgKiBkLmdldChrKSAqIGlkZihrKSAqKiAyOyBzIC89IG4gKiBsZW5baV0gKiogMC42OyBpZiAocyA+IHRvcCkgeyB0b3AgPSBzOyBiZXN0ID0gaTsgfSB9KTtcclxuICByZXR1cm4gdG9wID4gTElNSVQgPyB7IGFuc3dlcjogRkFDVFNbYmVzdF1bMV0sIHNxbDogRkFDVFNbYmVzdF1bMl0sIGhlYWQ6IEZBQ1RTW2Jlc3RdWzNdLCBpZDogYmVzdCwgdG9wIH0gOiB7IGFuc3dlcjogJ1RoYXQgaXNuXHUyMDE5dCBvbiBteSBtYXAuIEkgb25seSBrbm93IHNob3J0IGZhY3RzIGFib3V0IGhpcyBzdHVkaWVzLCB3aW5zLCBza2lsbHMgYW5kIGpvYnMuIEVtYWlsIGhpbSB0aGUgcmVzdC4nLCBzcWw6IG51bGwsIGhlYWQ6ICdOb3Qgb24gbXkgbWFwJywgaWQ6IC0xLCB0b3AgfTtcclxufVxyXG4iLCAiLy8gQSBwb2NrZXQgdmVyc2lvbiBvZiBhIHByZS1wdXNoIGNoZWNrOiB0ZW4gcGF0dGVybnMuIFRoZSByZWFsIFdpblNlYyBydW5zIGFcclxuLy8gVkFQVCBhbmFseXNpczsgdGhpcyBvbmUgb25seSBrbm93cyB0aGUgY2xhc3NpY3MuXHJcbmNvbnN0IFJVTEVTID0gW1xyXG4gIFsvLS0tLS1CRUdJTiBbQS1aIF0qUFJJVkFURSBLRVkvLCAnUHJpdmF0ZSBrZXkgaW4gdGhlIGNvZGUnXSxcclxuICBbL1xcYkFLSUFbMC05QS1aXXs4LH0vLCAnQVdTIGFjY2VzcyBrZXkgaW4gdGhlIGNvZGUnXSxcclxuICBbLyhwYXNzKHdvcmR8d2QpP3xwd2R8c2VjcmV0fGFwaVtfLV0/a2V5fHRva2VuKVxcdypcXHMqWzo9XStcXHMqW1wiJ2BdW15cIidgXFxzXXsyLH0vaSwgJ0hhcmQtY29kZWQgc2VjcmV0J10sXHJcbiAgWy9cXGIoc2VsZWN0fGluc2VydHx1cGRhdGV8ZGVsZXRlKVxcYlteO10qKFtcIidgXVxccypcXCt8XFwrXFxzKltcIidgXXxcXCRcXHt8JXN8ZltcIiddKS9pLCAnU1FMIGdsdWVkIHRvZ2V0aGVyIGZyb20gaW5wdXQnXSxcclxuICBbL1xcYihldmFsfGV4ZWN8ZXhlY1N5bmN8c3lzdGVtfHBvcGVuKVxccypcXCgvLCAnUnVucyB3aGF0ZXZlciBpdCBpcyBnaXZlbiddLFxyXG4gIFsvaW5uZXJIVE1MXFxzKj18ZGFuZ2Vyb3VzbHlTZXRJbm5lckhUTUx8ZG9jdW1lbnRcXC53cml0ZVxcKC8sICdVbmVzY2FwZWQgSFRNTCwgb3BlbiB0byBYU1MnXSxcclxuICBbL3ZlcmlmeVxccyo9XFxzKkZhbHNlfHJlamVjdFVuYXV0aG9yaXplZFxccyo6XFxzKmZhbHNlfFRydXN0QWxsfEluc2VjdXJlU2tpcFZlcmlmeS9pLCAnVExTIGNoZWNrcyBzd2l0Y2hlZCBvZmYnXSxcclxuICBbL1xcYihtZDV8c2hhMSlcXGIvaSwgJ1dlYWsgaGFzaCddLFxyXG4gIFsvY2htb2RcXHMrNzc3fHJtXFxzKy1yZlxccytcXC8vLCAnRGFuZ2Vyb3VzIHNoZWxsIGNvbW1hbmQnXSxcclxuICBbL1tcIidgXWh0dHA6XFwvXFwvKD8hbG9jYWxob3N0fDEyN1xcLikvaSwgJ1BsYWluIEhUVFAgY2FsbCddLFxyXG5dO1xyXG5leHBvcnQgY29uc3QgaW5zcGVjdCA9IChsaW5lKSA9PiB7IGZvciAoY29uc3QgW3JlLCB3aHldIG9mIFJVTEVTKSBpZiAocmUudGVzdChsaW5lKSkgcmV0dXJuIHsgb2s6IGZhbHNlLCB3aHkgfTsgcmV0dXJuIHsgb2s6IHRydWUsIHdoeTogbGluZS50cmltKCkgPyAnQ2xlYW4nIDogJ05vdGhpbmcgdG8gcHVzaCcgfTsgfTtcclxuIiwgIi8vIFRoZSBjb250cm9scyBpbiB0aGUgdGV4dCBjb2x1bW4uIEVhY2ggb25lIGRyaXZlcyBzb21ldGhpbmcgb24gaXRzIHBhbmVsIG9mIHRoZSBtYXAuXG5pbXBvcnQgeyBhc3NlbWJsZSB9IGZyb20gJy4vbGliL3NpYy5qcyc7XG5pbXBvcnQgeyBsb2FkLCBmaW5kLCBhbGlrZSwgc2hhcmVkIH0gZnJvbSAnLi9saWIvYW5pbWUuanMnO1xuaW1wb3J0IHsgd2F0Y2gsIHR5cGljYWwgfSBmcm9tICcuL2xpYi9iZWhhdmlvdXIuanMnO1xuaW1wb3J0IHsgdHJhaW4sIHNjb3JlIH0gZnJvbSAnLi9saWIvaWZvcmVzdC5qcyc7XG5pbXBvcnQgeyBhc2sgfSBmcm9tICcuL2xpYi9hc2suanMnO1xuaW1wb3J0IHsgaW5zcGVjdCB9IGZyb20gJy4vbGliL3dpbnNlYy5qcyc7XG5pbXBvcnQgeyBDSEFQVEVSUyB9IGZyb20gJy4vbWFwLmpzJztcblxuY29uc3QgJCA9IChxLCBlID0gZG9jdW1lbnQpID0+IGUucXVlcnlTZWxlY3RvcihxKSwgJCQgPSAocSwgZSA9IGRvY3VtZW50KSA9PiBbLi4uZS5xdWVyeVNlbGVjdG9yQWxsKHEpXSwgZXNjID0gKHMpID0+IHMucmVwbGFjZSgvWyY8Pl0vZywgKGMpID0+ICh7ICcmJzogJyZhbXA7JywgJzwnOiAnJmx0OycsICc+JzogJyZndDsnIH0pW2NdKTtcbmV4cG9ydCBmdW5jdGlvbiBpbml0RGVtb3MoeyBzdCwgUywgc2F5OiBzcGVhaywgcnViLCByb29tLCBoZWlnaHQsIHVybCwgd2FrZSwgYWN0OiBtb3ZlIH0pIHtcbiAgY29uc3Qgc3BvdHMgPSBbXSwgVCA9ICgpID0+IHN0LmNsb2NrLCBzcG90ID0gKG8pID0+IHNwb3RzLnB1c2goeyAuLi5vLCBrZXk6IG8uYXQgKyBzcG90cy5sZW5ndGggfSksIGhlcmUgPSAoYm94KSA9PiBDSEFQVEVSU1tNYXRoLnJvdW5kKHN0LnMpXS5pZCA9PT0gYm94LmNsb3Nlc3QoJy5jaCcpLmlkLCBhY3QgPSAoYm94LCAuLi5hKSA9PiB7IGlmIChoZXJlKGJveCkpIG1vdmUoLi4uYSk7IH07XG4gIGNvbnN0IHNheSA9IChib3gsIHRleHQpID0+IHsgJCgnLnNheScsIGJveCkudGV4dENvbnRlbnQgPSB0ZXh0OyB9LCBhZnRlciA9IChib3gsIG1zLCBmbikgPT4geyBjbGVhclRpbWVvdXQoYm94LndhaXQpOyBib3gud2FpdCA9IHNldFRpbWVvdXQoZm4sIG1zKTsgfTtcbiAgLy8gZWFjaCBkZW1vIHBsYXlzIGl0c2VsZiBvbmNlIG9uIGFycml2YWwsIHNpbGVudGx5IGZvciBzY3JlZW4gcmVhZGVycywgdW5sZXNzIHNvbWVib2R5IGdvdCB0aGVyZSBmaXJzdFxuICBjb25zdCBwbGF5cyA9IHt9LCB1c2VkID0gbmV3IFNldCgpLCBzZWUgPSAoZWwpID0+IHJlcXVlc3RBbmltYXRpb25GcmFtZSgoKSA9PiB7IGNvbnN0IGxvdyA9IGVsLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpLmJvdHRvbSAtIGlubmVySGVpZ2h0ICsgMTQ7IGlmIChsb3cgPiAwKSBzY3JvbGxCeSh7IHRvcDogbG93ICsgMjAsIGJlaGF2aW9yOiBzdC5wYXVzZWQgPyAnaW5zdGFudCcgOiAnc21vb3RoJyB9KTsgfSksIG1pbmUgPSAoaWQsIGJveCkgPT4geyB1c2VkLmFkZChpZCk7IGNvbnN0IG8gPSAkKCcuc2F5JywgYm94KTsgaWYgKG8pIHsgby5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGl2ZScsICdwb2xpdGUnKTsgc2VlKG8pOyB9IH07XG4gIGNvbnN0IGF1dG8gPSAoaWQpID0+IHsgY29uc3QgcCA9IHBsYXlzW2lkXTsgaWYgKCFwIHx8IHVzZWQuaGFzKGlkKSkgcmV0dXJuOyBjb25zdCBvID0gJCgnLnNheScsIHAuYm94KTsgbz8uc2V0QXR0cmlidXRlKCdhcmlhLWxpdmUnLCAnb2ZmJyk7IHNldFRpbWVvdXQoKCkgPT4gbz8uc2V0QXR0cmlidXRlKCdhcmlhLWxpdmUnLCAncG9saXRlJyksIDcwMDApOyBwLnJ1bigpOyB9O1xuXG4gIC8vIFJ1c3QgQmVhY2g6IHRoZSBwYXRyb2xzIGNhbiBiZSBrbm9ja2VkIG92ZXIsIGxpa2UgaW4gdGhlIGdhbWVcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCAzOyBpKyspIHNwb3QoeyBhdDogJ2JlYWNoJywgcDogKCkgPT4geyBjb25zdCB4ID0gWy0wLjksIDIuNSwgLTAuMl1baV0gKyBNYXRoLnNpbihUKCkgKiAwLjUgKyBpICogMi4xKSAqIDAuNywgeiA9IFstNS40LCAtOS45LCAtMTIuMl1baV07IHJldHVybiBbeCwgaGVpZ2h0KCdiZWFjaCcsIHgsIHopICsgMC40LCB6XTsgfSwgcjogMC43NSwgdGlwOiAnVGlwIGl0IG92ZXInLCBydW46ICgpID0+IHsgaWYgKFQoKSAtIChTLmRvd25baV0gPz8gLTk5KSA8IDkpIHJldHVybjsgUy5kb3duW2ldID0gVCgpOyBTLmtpbGxzKys7IG1vdmUoJ2NoZWVyJywgMC45KTsgfSB9KTtcblxuICAvLyB0aGUgYXNzZW1ibGVyOiBib3RoIHBhc3NlcyBydW4gb24gZXZlcnkga2V5c3Ryb2tlXG4gIHsgY29uc3QgYm94ID0gJCgnI2Qtc2ljJyksIHNyYyA9ICQoJyNhc20nKSwgb3V0ID0gJCgnb3V0cHV0JywgYm94KTsgbGV0IHNob3duID0gOTksIGNvZGVkID0gOTk7IGNvbnN0IGRyYXcgPSAoKSA9PiB7IGNvbnN0IHIgPSBhc3NlbWJsZShzcmMudmFsdWUpLCBhdCA9IHNyYy52YWx1ZS5zbGljZSgwLCBzcmMuc2VsZWN0aW9uU3RhcnQgPz8gMCkuc3BsaXQoJ1xcbicpLmxlbmd0aCAtIDE7IG91dC5pbm5lckhUTUwgPSByLmxpbmVzLm1hcCgobCwgaSkgPT4geyBjb25zdCBhID0gaSA8IHNob3duID8gKGwuYWRkciA/PyAnJykgOiAnJywgYyA9IGkgPCBjb2RlZCA/IChsLmVyciA/IGA8aT4ke2VzYyhsLmVycil9PC9pPmAgOiBgPGI+JHtsLmNvZGUgPz8gJyd9PC9iPmApIDogJyc7IHJldHVybiBgJHtkb2N1bWVudC5hY3RpdmVFbGVtZW50ID09PSBzcmMgJiYgaSA9PT0gYXQgPyAnPHNwYW4gY2xhc3M9XCJvblwiPicgOiAnPHNwYW4+J30ke2EucGFkRW5kKDYpfSR7YyB8fCAnICd9PC9zcGFuPmA7IH0pLmpvaW4oJ1xcbicpOyByZXR1cm4gcjsgfTtcbiAgICBjb25zdCBsaWdodCA9IChyKSA9PiB7IGNvbnN0IGF0ID0gc3JjLnZhbHVlLnNsaWNlKDAsIHNyYy5zZWxlY3Rpb25TdGFydCA/PyAwKS5zcGxpdCgnXFxuJykubGVuZ3RoIC0gMSwgbCA9IHIubGluZXNbYXRdOyBpZiAobD8ucmVnKSB7IFMucmVnID0gbC5yZWc7IFMucmVnQXQgPSBUKCk7IHdha2UoMyk7IH0gfTsgc3JjLmFkZEV2ZW50TGlzdGVuZXIoJ2lucHV0JywgKCkgPT4geyB1c2VkLmFkZCgnbWFjaGluZScpOyBzaG93biA9IGNvZGVkID0gOTk7IGNsZWFySW50ZXJ2YWwoYm94LnRpY2spOyBsaWdodChkcmF3KCkpOyB9KTsgZm9yIChjb25zdCBlIG9mIFsna2V5dXAnLCAnY2xpY2snLCAnZm9jdXMnLCAnYmx1ciddKSBzcmMuYWRkRXZlbnRMaXN0ZW5lcihlLCAoKSA9PiB7IHNob3duID0gY29kZWQgPSA5OTsgY2xlYXJJbnRlcnZhbChib3gudGljayk7IGxpZ2h0KGRyYXcoKSk7IH0pOyBkcmF3KCk7XG4gICAgcGxheXMubWFjaGluZSA9IHsgYm94LCBydW46ICgpID0+IHsgc2hvd24gPSBjb2RlZCA9IDA7IGNvbnN0IG4gPSBzcmMudmFsdWUuc3BsaXQoJ1xcbicpLmxlbmd0aDsgY2xlYXJJbnRlcnZhbChib3gudGljayk7IGJveC50aWNrID0gc2V0SW50ZXJ2YWwoKCkgPT4geyBpZiAoc2hvd24gPCBuKSBzaG93bisrOyBlbHNlIGlmIChjb2RlZCA8IG4pIHsgY29uc3QgbCA9IGFzc2VtYmxlKHNyYy52YWx1ZSkubGluZXNbY29kZWQrK107IGlmIChsPy5yZWcpIHsgUy5yZWcgPSBsLnJlZzsgUy5yZWdBdCA9IFQoKTsgfSB9IGVsc2UgY2xlYXJJbnRlcnZhbChib3gudGljayk7IGRyYXcoKTsgd2FrZSgxKTsgfSwgMjYwKTsgfSB9OyB9XG5cbiAgLy8gdGhlIHNreTogaGlzIHJlY29tbWVuZGVyLCBvdmVyIHRoZSAyLDQwMCBiZXN0LWtub3duIHRpdGxlcyBoZSBzY3JhcGVkXG4gIHsgY29uc3QgYm94ID0gJCgnI2Qtc2t5JyksIGlucHV0ID0gJCgnI3RpdGxlJyksIGxpc3QgPSAkKCcjdGl0bGVzJyksIG91dCA9ICQoJy5zYXknLCBib3gpOyBsZXQgdHVybiA9IDA7IGNvbnN0IGdldCA9ICgpID0+IGxvYWQodXJsKCdhc3NldHMvZGF0YS9hbmltZS50eHQnKSkudGhlbigoZCkgPT4geyBpZiAoIWxpc3QuY2hpbGRyZW4ubGVuZ3RoKSBsaXN0LmFwcGVuZCguLi5kLmxpc3Quc2xpY2UoMCwgMTYwKS5tYXAoKGEpID0+IHsgY29uc3QgbyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ29wdGlvbicpOyBvLnZhbHVlID0gYS50aXRsZTsgcmV0dXJuIG87IH0pKTsgcmV0dXJuIGQ7IH0pO1xuICAgIGNvbnN0IHJ1biA9IGFzeW5jIChxLCBzZWxmKSA9PiB7IGlmICghc2VsZikgbWluZSgnc3RhcnMnLCBib3gpOyB0cnkgeyBhd2FpdCBnZXQoKTsgfSBjYXRjaCB7IHNheShib3gsICdUaGUgbGlzdCBkaWQgbm90IGxvYWQuIFRyeSBhZ2FpbiBpbiBhIG1vbWVudC4nKTsgcmV0dXJuOyB9IGNvbnN0IGEgPSBmaW5kKHEpOyBpZiAoIWEpIHsgc2F5KGJveCwgJ05vdCBhbW9uZyB0aGUgMiw0MDAgbG9hZGVkIGhlcmUuIFRyeSBpdHMgSmFwYW5lc2UgdGl0bGUuJyk7IHJldHVybjsgfSBjb25zdCBuZWFyID0gYWxpa2UoYSksIHVsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgndWwnKTsgdWwuY2xhc3NOYW1lID0gJ3NreSc7IHVsLmFwcGVuZCguLi5uZWFyLm1hcCgoYikgPT4geyBjb25zdCBsaSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2xpJyk7IGZvciAoY29uc3QgdCBvZiBbYi50aXRsZSwgYi5zY29yZV0pIHsgY29uc3QgcyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTsgcy50ZXh0Q29udGVudCA9IHQ7IGxpLmFwcGVuZChzKTsgfSByZXR1cm4gbGk7IH0pKTsgb3V0LnJlcGxhY2VDaGlsZHJlbihgSWYgeW91IGxpa2VkICR7YS50aXRsZX06YCwgdWwpO1xuICAgICAgY29uc3QgbiA9IHJvb20oJ3N0YXJzJyk/LnNwb3RzPy5zdGFycz8ubGVuZ3RoID8/IDEyLCBiYXNlID0gKGEucmFuayAqIDcpICUgbiwgY3V0ID0gKHMpID0+IChzLmxlbmd0aCA+IDI2ID8gcy5zbGljZSgwLCAyNSkudHJpbUVuZCgpICsgJ1x1MjAyNicgOiBzKTsgUy5za3kgPSB7IHBpY2s6IFtiYXNlLCAxLCAyLCAzLCA0LCA1XS5tYXAoKGssIGkpID0+IChpID8gKGJhc2UgKyBrICogNSAtIChrID4gMiA/IDEgOiAwKSkgJSBuIDogYmFzZSkpLmZpbHRlcigodiwgaSwgYWxsKSA9PiBhbGwuaW5kZXhPZih2KSA9PT0gaSksIG5hbWVzOiBbY3V0KGEudGl0bGUpLCAuLi5uZWFyLm1hcCgoYikgPT4gY3V0KGIudGl0bGUpKV0gfTsgUy5za3lBdCA9IFQoKTsgd2FrZSg2KTsgYWN0KGJveCwgJ2NoZWVyJywgMSk7IH07XG4gICAgcGxheXMuc3RhcnMgPSB7IGJveCwgcnVuOiAoKSA9PiBydW4oaW5wdXQucGxhY2Vob2xkZXIsIHRydWUpIH07IGJveC5hZGRFdmVudExpc3RlbmVyKCdzdWJtaXQnLCAoZSkgPT4geyBlLnByZXZlbnREZWZhdWx0KCk7IHJ1bihpbnB1dC52YWx1ZS50cmltKCkgfHwgaW5wdXQucGxhY2Vob2xkZXIpOyB9KTsgaW5wdXQuYWRkRXZlbnRMaXN0ZW5lcignZm9jdXMnLCBnZXQsIHsgb25jZTogdHJ1ZSB9KTsgY29uc3QgUSA9IFsnSGFpa3l1dSEhJywgJ0tpbWkgbm8gTmEgd2EuJywgJ0RlYXRoIE5vdGUnLCAnQ293Ym95IEJlYm9wJ107IGZvciAobGV0IGkgPSAwOyBpIDwgMTI7IGkrKykgc3BvdCh7IGF0OiAnc3RhcnMnLCBwOiAoKSA9PiByb29tKCdzdGFycycpPy5zcG90cz8uc3RhcnM/LltpXSwgcjogMC41LCB0aXA6ICdQaWNrIGFub3RoZXInLCBydW46ICgpID0+IHsgaW5wdXQudmFsdWUgPSBRW3R1cm4rKyAlIFEubGVuZ3RoXTsgcnVuKGlucHV0LnZhbHVlKTsgfSB9KTsgfVxuXG4gIC8vIHRoZSBjaGFtZWxlb24gdHJpZXMgb24gYSBuZXcgY29sb3VyIG5vdyBhbmQgdGhlbiwgb3Igd2hlbiB5b3UgYXNrXG4gIHsgY29uc3QgbmV4dCA9ICgpID0+IHsgUy5jaGFtKys7IFMuY2hhbUF0ID0gVCgpOyB3YWtlKDEuNSk7IH07IHNldEludGVydmFsKCgpID0+IHsgaWYgKE1hdGgucm91bmQoc3QucykgPT09IDUgJiYgIXN0LnBhdXNlZCAmJiBUKCkgLSBTLmNoYW1BdCA+IDMuMikgbmV4dCgpOyB9LCA0MDApOyBzcG90KHsgYXQ6ICdzd2FtcCcsIHA6ICgpID0+IHJvb20oJ3N3YW1wJyk/LnNwb3RzPy5jaGFtLCByOiAxLjUsIHRpcDogJ1RyeSBhbm90aGVyIGNvbG91cicsIHJ1bjogbmV4dCB9KTsgfVxuXG4gIC8vIEZsYWcgUmlkZ2U6IHJvd3MgYW5kIGZsYWdzIGxpZ2h0IGVhY2ggb3RoZXIgdXA7IHNjcm9sbGluZyB3YWxrcyBhbG9uZyB0aGVtXG4gIHsgY29uc3Qgcm93cyA9ICQkKCcjZC1mbGFncyBsaScpOyBTLmZsYWdUZXh0ID0gcm93cy5tYXAoKHIpID0+IHIuZGF0YXNldC50aXApOyBjb25zdCBPUkRFUiA9IFsxLCAwLCAyLCAzLCA1LCA2LCA0XTsgbGV0IGhlbGQgPSAtMSwgdG91ciA9IDA7IGNvbnN0IGxpZ2h0ID0gKGkpID0+IHsgUy5mbGFnID0gT1JERVJbaV07IHJvd3MuZm9yRWFjaCgociwgaykgPT4gci5jbGFzc0xpc3QudG9nZ2xlKCdvbicsIGsgPT09IGkpKTsgfTsgUy5mbGFnVGV4dCA9IE9SREVSLnJlZHVjZSgobywgZiwgaSkgPT4geyBvW2ZdID0gcm93c1tpXS5kYXRhc2V0LnRpcDsgcmV0dXJuIG87IH0sIFtdKTtcbiAgICByb3dzLmZvckVhY2goKHIsIGkpID0+IHsgci5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZW50ZXInLCAoKSA9PiB7IGhlbGQgPSBpOyBsaWdodChpKTsgd2FrZSgxLjUpOyB9KTsgci5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybGVhdmUnLCAoKSA9PiB7IGhlbGQgPSAtMTsgfSk7IH0pOyBPUkRFUi5mb3JFYWNoKChmLCBpKSA9PiBzcG90KHsgYXQ6ICdyaWRnZScsIHA6ICgpID0+IHJvb20oJ3JpZGdlJyk/LnNwb3RzPy5mbGFncz8uW2ZdLCByOiAxLjAsIG92ZXI6IChvbikgPT4geyBoZWxkID0gb24gPyBpIDogLTE7IGlmIChvbikgbGlnaHQoaSk7IHdha2UoMS41KTsgfSB9KSk7IHBsYXlzLnJpZGdlID0geyBib3g6ICQoJyNkLWZsYWdzJyksIHJ1bjogKCkgPT4geyB0b3VyID0gVCgpOyB9IH07XG4gICAgc2V0SW50ZXJ2YWwoKCkgPT4geyBpZiAoTWF0aC5hYnMoc3QucyAtIDYpIDwgMC41KSB7IGlmIChoZWxkIDwgMCkgbGlnaHQoc3QucGF1c2VkID8gMCA6IE1hdGguZmxvb3IoTWF0aC5tYXgoMCwgVCgpIC0gdG91cikgLyAyLjIpICUgcm93cy5sZW5ndGgpOyB9IGVsc2Ugcm93cy5mb3JFYWNoKChyKSA9PiByLmNsYXNzTGlzdC5yZW1vdmUoJ29uJykpOyB9LCAxNTApOyB9XG5cbiAgLy8gU3Rvcm0gUGFzczogb25lIHByZXNzLCBhIGxpbmUgdGhhdCBrZWVwcyBkcm9wcGluZywgb25lIHBheW1lbnRcbiAgeyBjb25zdCBib3ggPSAkKCcjZC1wYXknKSwgUCA9IFMucGF5LCBuID0geyBzZW50OiAwLCBwYWlkOiAwLCBkdXA6IDAgfSwgbGF0ZXIgPSAoc2VjLCBmbikgPT4gc2V0VGltZW91dChmbiwgc2VjICogMTAwMCksIHNob3cgPSAoKSA9PiB7ICQoJyNwLXNlbnQnKS50ZXh0Q29udGVudCA9IG4uc2VudDsgJCgnI3AtcGFpZCcpLnRleHRDb250ZW50ID0gbi5wYWlkOyAkKCcjcC1kdXAnKS50ZXh0Q29udGVudCA9IG4uZHVwOyB9OyBsZXQgYW55ID0gZmFsc2UsIGFnYWluID0gMDsgY29uc3QgZmxhc2ggPSAodCwgaykgPT4geyBQLmZsYXNoVGV4dCA9IFt0LCBrXTsgY2xlYXJUaW1lb3V0KGJveC5mKTsgYm94LmYgPSBzZXRUaW1lb3V0KCgpID0+IHsgUC5mbGFzaFRleHQgPSBudWxsOyB9LCAxNzAwKTsgfTtcbiAgICBjb25zdCBzZW5kID0gKGR1cCwgd2FpdCkgPT4geyBpZiAoUC5jYXBzLmxlbmd0aCA8IDQwKSBQLmNhcHMucHVzaCh7IHQ6IFQoKSArIHdhaXQsIGR1cCB9KTsgbGF0ZXIod2FpdCwgKCkgPT4geyBuLnNlbnQrKzsgc2hvdygpOyB9KTsgbGF0ZXIod2FpdCArIDEuNTUsICgpID0+IHsgaWYgKGR1cCkgeyBuLmR1cCsrOyBmbGFzaCgnU2VlbiBpdC4gSWdub3JlZCcsICdiYWQnKTsgfSBlbHNlIHsgbi5wYWlkKys7IGZsYXNoKCdQYWlkIFx1MjBCOTUwMCcsICdnb29kJyk7IH0gc2hvdygpOyB9KTsgfTtcbiAgICBjb25zdCBydW4gPSAoc2VsZikgPT4geyBpZiAoIXNlbGYpIG1pbmUoJ3N0b3JtJywgYm94KTsgYW55ID0gdHJ1ZTsgYWdhaW4gPSAwOyBmb3IgKGxldCBrID0gMDsgayA8IDU7IGsrKykgc2VuZChrID4gMCwgayAqIDAuNDIpOyBQLmZsYXNoID0gVCgpICsgMC4zNTsgd2FrZSg2KTsgc2F5KGJveCwgJ1lvdSBwcmVzc2VkIG9uY2UuIExpZ2h0bmluZyBoaXRzIHRoZSBsaW5lLCBzbyBpdCBpcyBzZW50IGFnYWluLCBhbmQgYWdhaW5cdTIwMjYnKTsgYWN0KGJveCwgJ2NhdWdodCcsIDEuNik7IGFmdGVyKGJveCwgMzcwMCwgKCkgPT4geyBzYXkoYm94LCAnRml2ZSBhcnJpdmVkIHdpdGggdGhlIHNhbWUga2V5LiBPbmUgd2FzIHBhaWQsIGZvdXIgd2VyZSBpZ25vcmVkLicpOyBhY3QoYm94LCAnY2hlZXInLCAxLjEpOyB9KTsgfTtcbiAgICBjb25zdCBzYW1lID0gKCkgPT4geyBpZiAoIWFueSkgcmV0dXJuIHJ1bigpOyBtaW5lKCdzdG9ybScsIGJveCk7IHNlbmQodHJ1ZSwgMCk7IHdha2UoNCk7IGFnYWluKys7IGFmdGVyKGJveCwgNjAsICgpID0+IHNheShib3gsIFsnU2FtZSBrZXkgYXMgYmVmb3JlLiBBbHJlYWR5IHBhaWQsIHNvIGl0IGlzIGlnbm9yZWQuJywgJ1N0aWxsIHRoZSBzYW1lIGtleS4gU3RpbGwgb25lIHBheW1lbnQuJywgJ1RoZSByb2JvdCBjb3VudHMgYmVhZHMuIEl0IHJlbWVtYmVycy4nLCAnWW91ciB0aHVtYiBtdXN0IGJlIHRpcmVkLiddW01hdGgubWluKDMsIGFnYWluIC0gMSldKSk7IH07XG4gICAgcGxheXMuc3Rvcm0gPSB7IGJveCwgcnVuOiAoKSA9PiBydW4odHJ1ZSkgfTsgJCgnW2RhdGEtaz1nb10nLCBib3gpLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gcnVuKCkpOyAkKCdbZGF0YS1rPXNhbWVdJywgYm94KS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIHNhbWUpOyBzcG90KHsgYXQ6ICdzdG9ybScsIHA6ICgpID0+IHJvb20oJ3N0b3JtJyk/LnNwb3RzPy5jYWJsZT8uWzBdLCByOiAxLjIsIHRpcDogJ1NlbmQgXHUyMEI5NTAwJywgcnVuOiAoKSA9PiBydW4oKSB9KTsgfVxuXG4gIC8vIHRoZSBqdW5nbGU6IGFzayBpbiBwbGFpbiB3b3Jkc1xuICB7IGNvbnN0IGJveCA9ICQoJyNkLWFzaycpLCBpbnB1dCA9ICQoJyNhc2snKSwgc3FsID0gJCgnLnNxbCcsIGJveCksIGhhc2ggPSAocywgaykgPT4geyBsZXQgaCA9IDIxNjYxMzYyNjEgXiBrOyBmb3IgKGNvbnN0IGMgb2YgcykgaCA9IE1hdGguaW11bChoIF4gYy5jaGFyQ29kZUF0KDApLCAxNjc3NzYxOSk7IGggXj0gaCA+Pj4gMTM7IGggPSBNYXRoLmltdWwoaCwgMTU0MDQ4MzQ3Nyk7IHJldHVybiAoaCBeIChoID4+PiAxNSkpID4+PiAwOyB9LCBKVU5LID0gWyd0YmxfY3VzdF94MicsICd1c3JfbXN0X29sZCcsICd0bXBfMjAxOV9iYWsnLCAnZXZ0X2xvZ192MycsICdtc3RyX2R0bF9uZXcnLCAnYWNjdF9oZHJfMicsICd6el9kb19ub3RfdXNlJywgJ3JwdF9maW5hbF9GSU5BTCcsICd4cmVmXzE3JywgJ2xrcF90eXBfY2QnXTtcbiAgICBjb25zdCBydW4gPSAocSwgc2VsZikgPT4geyBjb25zdCByID0gYXNrKHEpOyBpZiAoIXNlbGYpIG1pbmUoJ2p1bmdsZScsIGJveCk7IGlmICghcikgeyBzYXkoYm94LCAnQXNrIGluIGEgZmV3IHdvcmRzLCBsaWtlIFx1MjAxQ2hpcyBiZXN0IHByb2plY3RcdTIwMUQuJyk7IHJldHVybjsgfSBjb25zdCBmb3VuZCA9IHIuaWQgIT09IC0xLCBqID0gaGFzaChxLCAzKSwgaHV0cyA9IFtdOyBmb3IgKGxldCBrID0gMDsgaHV0cy5sZW5ndGggPCAzICYmIGsgPCA1MDsgaysrKSB7IGNvbnN0IGggPSBoYXNoKHEsIGspICUgMTk7IGlmICghaHV0cy5pbmNsdWRlcyhoKSkgaHV0cy5wdXNoKGgpOyB9IGNvbnN0IGVuZCA9IGZvdW5kID8gaGFzaChTdHJpbmcoci5pZCksIDkpICUgMTkgOiBodXRzWzBdOyBjb25zdCBwYXRoID0gWy4uLmh1dHMuZmlsdGVyKChoKSA9PiBoICE9PSBlbmQpLnNsaWNlKDAsIDIpLCBlbmRdO1xuICAgICAgUy5hc2sgPSB7IGh1dHM6IHBhdGgsIG5hbWVzOiBwYXRoLm1hcCgoaCwgaykgPT4gKGsgPT09IHBhdGgubGVuZ3RoIC0gMSA/IChmb3VuZCA/IHIuc3FsLm1hdGNoKC9GUk9NIChbXFx3Ll0rKS8pPy5bMV0gPz8gJ2ZvdW5kJyA6ICcwIHJvd3MnKSA6IEpVTktbKGogKyBrICogMykgJSAxMF0pKSB9OyBTLmFza0F0ID0gVCgpOyBzcGVhayhyLmhlYWQsIDcpOyBTLnNheUF0ID0gVCgpICsgMS4zOyB3YWtlKDkpOyBhY3QoYm94LCAnY2hlZXInLCAwLjkpOyBzYXkoYm94LCAoc2VsZiA/IGBcdTIwMUMke3F9XHUyMDFEIGAgOiAnJykgKyByLmFuc3dlcik7IHNxbC5oaWRkZW4gPSAhci5zcWw7IHNxbC50ZXh0Q29udGVudCA9IHIuc3FsID8gJ1NhbXBsZSBTUUw6ICcgKyByLnNxbCA6ICcnOyB9O1xuICAgIHBsYXlzLmp1bmdsZSA9IHsgYm94LCBydW46ICgpID0+IHJ1bihpbnB1dC5wbGFjZWhvbGRlciwgdHJ1ZSkgfTsgYm94LmFkZEV2ZW50TGlzdGVuZXIoJ3N1Ym1pdCcsIChlKSA9PiB7IGUucHJldmVudERlZmF1bHQoKTsgcnVuKGlucHV0LnZhbHVlLnRyaW0oKSB8fCBpbnB1dC5wbGFjZWhvbGRlcik7IH0pOyAkJCgnLmNoaXBzIGJ1dHRvbicsIGJveCkuZm9yRWFjaCgoYikgPT4gYi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHsgaW5wdXQudmFsdWUgPSBiLnRleHRDb250ZW50OyBydW4oYi50ZXh0Q29udGVudCk7IH0pKTsgY29uc3QgUSA9IFsnSGFzIGhlIHdvbiBhbnl0aGluZz8nLCAnV2hhdCBpcyBoaXMgYmlnZ2VzdCBwcm9qZWN0PycsICdXaGljaCBsYW5ndWFnZXMgZG9lcyBoZSBrbm93PycsICdXaGF0IGRvZXMgaGUgZG8gd2l0aCBBST8nXTsgbGV0IG4gPSAwOyBmb3IgKGxldCBpID0gMDsgaSA8IDE5OyBpKyspIHNwb3QoeyBhdDogJ2p1bmdsZScsIHA6ICgpID0+IHsgY29uc3QgaCA9IHJvb20oJ2p1bmdsZScpPy5zcG90cz8uaHV0cz8uW2ldOyByZXR1cm4gaCAmJiBbaFswXSwgaFsxXSArIDAuNCwgaFsyXV07IH0sIHI6IDAuNiwgdGlwOiAnQXNrIGF0IHRoaXMgaHV0JywgcnVuOiAoKSA9PiB7IGNvbnN0IHEgPSBRW24rKyAlIFEubGVuZ3RoXTsgaW5wdXQudmFsdWUgPSBxOyBydW4ocSk7IH0gfSk7IH1cblxuICAvLyBDYW1wIEZvdXI6IFdpblNlYyByZWFkcyB3aGF0IHlvdSBwdXNoXG4gIHsgY29uc3QgYm94ID0gJCgnI2QtcHVzaCcpLCBpbnB1dCA9ICQoJyNsaW5lJyksIHJ1biA9IChzZWxmKSA9PiB7IGNvbnN0IHIgPSBpbnNwZWN0KGlucHV0LnZhbHVlKTsgaWYgKCFzZWxmKSBtaW5lKCdjYW1wNCcsIGJveCk7IHdha2UoNSk7IHNheShib3gsICdXaW5TZWMgaXMgcmVhZGluZyBpdFx1MjAyNicpOyBhZnRlcihib3gsIDkwMCwgKCkgPT4geyBTLmdhdGUgPSByLm9rOyBTLmdhdGVBdCA9IFQoKTsgd2FrZSg0KTsgc2F5KGJveCwgci5vayA/IChpbnB1dC52YWx1ZS50cmltKCkgPyAnQ2xlYW4uIE9mZiBpdCBnb2VzLicgOiAnTm90aGluZyB0byBwdXNoLiBTdXNwaWNpb3VzLCBidXQgYWxsb3dlZC4nKSA6IGBTdG9wcGVkIGJlZm9yZSB0aGUgcHVzaC4gJHtyLndoeX0uYCk7IGFjdChib3gsIHIub2sgPyAnY2hlZXInIDogJ2NhdWdodCcsIDEuNSk7IH0pOyB9O1xuICAgIHBsYXlzLmNhbXA0ID0geyBib3gsIHJ1bjogKCkgPT4gcnVuKHRydWUpIH07IGJveC5hZGRFdmVudExpc3RlbmVyKCdzdWJtaXQnLCAoZSkgPT4geyBlLnByZXZlbnREZWZhdWx0KCk7IHJ1bigpOyB9KTsgJCQoJy5jaGlwcyBidXR0b24nLCBib3gpLmZvckVhY2goKGIpID0+IGIuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7IGlucHV0LnZhbHVlID0gYi5kYXRhc2V0Lmw7IHJ1bigpOyB9KSk7IGNvbnN0IFcgPSBbJ0ZpbmRzIHRoZSBnYXBzIGluIGEgc3BlYycsICdDaGVja3MgY29kZSBiZWZvcmUgZXZlcnkgcHVzaCcsICdFeHBsYWlucyBhIGNvZGViYXNlJywgJ1R1cm5zIG91dCBjaGVja2VkIFBERnMnXTsgVy5mb3JFYWNoKCh0aXAsIGkpID0+IHNwb3QoeyBhdDogJ2NhbXA0JywgcDogKCkgPT4geyBjb25zdCBiID0gcm9vbSgnY2FtcDQnKT8uc3BvdHM/LmJvdHM/LltpXTsgcmV0dXJuIGIgJiYgW2JbMF0sIGJbMV0gKyAwLjUsIGJbMl1dOyB9LCByOiAwLjg1LCB0aXAsIHJ1bjogaSA9PT0gMSA/ICgpID0+IHJ1bigpIDogdW5kZWZpbmVkIH0pKTsgfVxuXG4gIC8vIHRoZSBjaXR5OiBhIHJlYWwgbW9kZWwsIHRyYWluZWQgb24gdGhpcyB2aXNpdFxuICBjb25zdCBiZWUgPSB3YXRjaCgpOyB7IGNvbnN0IGJveCA9ICQoJyNkLW9kZCcpLCBudW0gPSAkKCcjc2NvcmUnKSwgYmFyID0gJCgnLm1ldGVyIGkgaScsIGJveCksIG5vdGUgPSAkKCcjdHJhaW5lZCcpOyBsZXQgbW9kZWwgPSBudWxsLCBzaG93biA9IDAuNCwgbW9vZCA9ICcnLCBzaW5jZSA9IDA7XG4gICAgY29uc3QgbGVhcm4gPSAoKSA9PiB7IGNvbnN0IG5lZWQgPSBNYXRoLm1heCgyNCwgMTYwIC0gYmVlLm93bik7IG1vZGVsID0gdHJhaW4oWy4uLmJlZS5yb3dzLCAuLi50eXBpY2FsKG5lZWQpXSwgeyB0cmVlczogNjQsIHNhbXBsZTogNjQgfSk7IG5vdGUudGV4dENvbnRlbnQgPSBgQSByZWFsIElzb2xhdGlvbiBGb3Jlc3QsIHRyYWluZWQganVzdCBub3cgaW4gdGhpcyB0YWIgb24gJHtiZWUub3duID4gMiA/IGAke2JlZS5vd259IG9mIHlvdXIgbW92ZXMgYW5kICR7bmVlZH0gdHlwaWNhbCBvbmVzYCA6IGAke25lZWR9IHR5cGljYWwgbW92ZXNgfS4gTm90aGluZyBpcyBzdG9yZWQgb3Igc2VudC5gOyB9OyBwbGF5cy5jaXR5ID0geyBib3gsIHJ1bjogKCkgPT4geyBzcGVhayhzaG93biA+IDAuNiA/ICdZb3UgbW92ZSBhIGxpdHRsZSBvZGRseS4nIDogJ1lvdSBtb3ZlIGxpa2UgYSBwZXJzb24uIEkgY2hlY2tlZC4nLCA2KTsgd2FrZSg2KTsgfSB9O1xuICAgIHNldEludGVydmFsKCgpID0+IHsgaWYgKGRvY3VtZW50LmhpZGRlbikgcmV0dXJuOyBjb25zdCB4ID0gYmVlLnRpY2soKSwgb24gPSBNYXRoLnJvdW5kKHN0LnMpID09PSAxMjsgaWYgKG9uICYmICFtb2RlbCkgbGVhcm4oKTsgaWYgKCFvbikgeyBtb2RlbCA9IG51bGw7IFMub2RkID0gMC40OyByZXR1cm47IH0gY29uc3QgdiA9IHNjb3JlKG1vZGVsLCB4KTsgc2hvd24gKz0gKHYgLSBzaG93bikgKiAwLjM7IFMub2RkID0gc2hvd247IG51bS50ZXh0Q29udGVudCA9IHNob3duLnRvRml4ZWQoMik7IGJhci5zdHlsZS50cmFuc2Zvcm0gPSBgc2NhbGVYKCR7c2hvd24udG9GaXhlZCgzKX0pYDsgY29uc3QgbSA9IHNob3duID4gMC42MiA/ICdvZGQnIDogc2hvd24gPiAwLjU0ID8gJ2p1bXB5JyA6ICdjYWxtJzsgaWYgKG0gIT09IG1vb2QgJiYgcGVyZm9ybWFuY2Uubm93KCkgLSBzaW5jZSA+IDkwMCkgeyBtb29kID0gbTsgc2luY2UgPSBwZXJmb3JtYW5jZS5ub3coKTsgYm94LmNsYXNzTGlzdC50b2dnbGUoJ29kZCcsIG0gPT09ICdvZGQnKTsgc2F5KGJveCwgeyBjYWxtOiAnTW92aW5nIGxpa2UgYSBwZXJzb24gc28gZmFyLicsIGp1bXB5OiAnQSBsaXR0bGUganVtcHkuIE9uZSBlYXIgaXMgdXAuJywgb2RkOiAnUGVvcGxlIGRvblx1MjAxOXQgdXN1YWxseSBtb3ZlIGxpa2UgdGhhdC4gSXQgbm90aWNlZC4nIH1bbV0pOyB9IH0sIDEwMCk7IH1cblxuICAvLyB0aGUgZWRnZSBvZiB0aGUgbWFwXG4gIHsgY29uc3QgYm94ID0gJCgnI2QtZHJhdycpOyAkKCdidXR0b24nLCBib3gpLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgcnViKTsgcGxheXMuZWRnZSA9IHsgYm94LCBydW46ICgpID0+IHsgc3BlYWsoJ1doYXQgc2hvdWxkIEkgbGVhcm4gbmV4dD8nLCAxMik7IHdha2UoOCk7IH0gfTsgfVxuICByZXR1cm4geyBzcG90cywgYXV0bywgZW50ZXIoaWQpIHsgaWYgKGlkID09PSAnY2FtcCcpIHNwZWFrKCdDb21lIG9uLCBpdFx1MjAxOXMgdGhpcyB3YXkuJywgNjApOyBlbHNlIGlmIChzdC5zICYmICFbJ2p1bmdsZScsICdjaXR5JywgJ2VkZ2UnXS5pbmNsdWRlcyhpZCkpIFMuc2F5ID0gbnVsbDsgaWYgKGlkID09PSAnc3RhcnMnKSBsb2FkKHVybCgnYXNzZXRzL2RhdGEvYW5pbWUudHh0JykpLmNhdGNoKCgpID0+IHt9KTsgfSB9O1xufVxuIiwgIi8vIFNjcm9sbCBpcyB0aGUgd2Fsay4gVGhlIHBhZ2Ugc2Nyb2xscyBuYXRpdmVseTsgdGhpcyBmaWxlIHR1cm5zIHRoZSBzY3JvbGxcclxuLy8gcG9zaXRpb24gaW50byBhIHBsYWNlIG9uIHRoZSBtYXAsIHVucm9sbHMgdGhlIHBhcGVyIHRoYXQgZmFyIGFuZCBkcmF3cyBpdC5cclxuaW1wb3J0IHsgQ0hBUFRFUlMsIEwsIFcsIFQsIGF0IH0gZnJvbSAnLi9tYXAuanMnO1xyXG5pbXBvcnQgeyBjcmVhdGVFbmdpbmUsIHJpc2VBdCB9IGZyb20gJy4vZW5naW5lLmpzJztcclxuaW1wb3J0IHsgaGV4UmdiLCBoZXhMaW4sIG1peCwgY2xhbXAsIHNtb290aCwgZGFtcCwgcHJvamVjdCwgYmFja091dCwgdHJzLCBncm91bmQgfSBmcm9tICcuL21hdGguanMnO1xyXG5pbXBvcnQgeyBjYW1lcmEsIHJvbGwsIHdvcmxkIH0gZnJvbSAnLi92aWV3LmpzJztcclxuaW1wb3J0IHsgYXJ5YW4sIHJvYm90LCBzdHJpZGUsIGJsZW5kLCBWRVJNSUxJT04gfSBmcm9tICcuL2Nhc3QuanMnO1xyXG5pbXBvcnQgeyBTLCBMSUZFLCBQQUlOVCwgcGFpbnRlciB9IGZyb20gJy4vbGlmZS5qcyc7XHJcbmltcG9ydCB7IGluaXREZW1vcyB9IGZyb20gJy4vZGVtb3MuanMnO1xyXG5cclxuY29uc3Qgcm9vdCA9IGRvY3VtZW50LmRvY3VtZW50RWxlbWVudCwgJCA9IChxLCBlID0gZG9jdW1lbnQpID0+IGUucXVlcnlTZWxlY3RvcihxKSwgJCQgPSAocSwgZSA9IGRvY3VtZW50KSA9PiBbLi4uZS5xdWVyeVNlbGVjdG9yQWxsKHEpXTtcclxuY29uc3QgcXVlcnkgPSBuZXcgVVJMU2VhcmNoUGFyYW1zKGxvY2F0aW9uLnNlYXJjaCksIGN2ID0gJCgnI3N0YWdlJyksIHNlY3MgPSAkJCgnLmNoJyksIHBhbmVscyA9IHNlY3MubWFwKChzKSA9PiAkKCcucGFuZWwnLCBzKSksIGxpbmtzID0gJCQoJy50cmFpbCBhJyk7XHJcbmNvbnN0IHdpZGUgPSBtYXRjaE1lZGlhKCcobWluLXdpZHRoOiA5MDBweCknKSwgY2FsbSA9IG1hdGNoTWVkaWEoJyhwcmVmZXJzLXJlZHVjZWQtbW90aW9uOiByZWR1Y2UpJyksIE4gPSBDSEFQVEVSUy5sZW5ndGgsIExBU1QgPSBOIC0gMTtcclxuY29uc3QgUEFMID0gQ0hBUFRFUlMubWFwKChjKSA9PiBoZXhSZ2IoYy5iZykpLCBpZE9mID0gKGkpID0+IENIQVBURVJTW2ldLmlkO1xyXG5jb25zdCBIT0xEID0gWzAuMjUsIDAuNSwgMC41LCAwLjQ1LCAwLjUsIDAuNDUsIDAuNywgMC40LCAwLjQ1LCAwLjQ1LCAwLjUsIDAuNSwgMC40NSwgMC41XTsgLy8gc2NyZWVucyBvZiBzY3JvbGwgc3BlbnQgaW4gZWFjaCBjaGFwdGVyXHJcbi8vIGhvdyBmYXIgaW50byBpdHMgcGFuZWwgaGUgc3RvcHMsIGFuZCB3aGVyZSB0aGUgcm9ib3Qgc3RhbmRzIGJlc2lkZSBoaW1cclxuY29uc3QgU1RBTkQgPSB7IGNhbXA6IDcuNSwgYmVhY2g6IDguOSwgbWFjaGluZTogOC40LCBoYW5kczogOC40LCBzdGFyczogOC42LCBzd2FtcDogNy42LCByaWRnZTogOC40LCByaXZlcjogNS4zLCBjYW55b246IDQuMywgc3Rvcm06IDcuOCwganVuZ2xlOiA3LjIsIGNhbXA0OiA2LjcsIGNpdHk6IDYuNCwgZWRnZTogNC42IH07XHJcbmNvbnN0IEJPVCA9IHsgY2FtcDogWy0xLjMsIDAuNTVdLCBiZWFjaDogWy0xLjM1LCAwLjVdLCBtYWNoaW5lOiBbMC45NSwgMC4zNV0sIGhhbmRzOiBbLTAuOTUsIDAuMzVdLCBzdGFyczogWy0xLjAsIDAuM10sIHN3YW1wOiBbLTEuMCwgMC4zNV0sIHJpZGdlOiBbLTAuOTUsIDAuM10sIHJpdmVyOiBbLTEuMCwgMC4zNV0sIGNhbnlvbjogWy0wLjk1LCAwLjFdLCBzdG9ybTogWzAuOTUsIDAuNF0sIGp1bmdsZTogWy0wLjk1LCAwLjNdLCBjYW1wNDogWzAuOTUsIDAuNF0sIGNpdHk6IFstMC45NSwgMC4zXSwgZWRnZTogWy0xLjAsIDAuMl0gfTtcclxuY29uc3QgR0FJTiA9IFssICdhIGhlYXJ0YmVhdCcsICdpbnN0cnVjdGlvbnMnLCAnYW4gZXllJywgJ3Rhc3RlJywgJ2EgbmV3IGNvYXQnLCAnYSBzY2FyZicsICdhIHN0cm9uZyBiYWNrJywgJ2hhbmRzJywgJ2EgbWVtb3J5JywgJ2Egdm9pY2UnLCAnZnJpZW5kcycsICdhIHNpeHRoIHNlbnNlJ107XHJcblxyXG5jb25zdCBzdCA9IHsgcGF1c2VkOiBjYWxtLm1hdGNoZXMsIGNsb2NrOiAwLCB3YWtlOiAwLCBzOiAwLCBnOiBTVEFORC5jYW1wLCBpOiAwLCBxOiAwLCByZWFjdDogbnVsbCwgaG90OiBudWxsIH0sIHB0ciA9IHsgeDogMCwgeTogMCwgb246IGZhbHNlLCBzZWVuOiAtOSB9O1xyXG5jb25zdCB2aWV3ID0geyBzcGFuOiAxNiwgc3g6IDAuMywgc3k6IDAsIHg6IDAsIHo6IDkuMiwgcGl0Y2g6IDAuNywgeWF3OiAtMC4yNCB9O1xyXG5sZXQgRSA9IG51bGwsIHZ3ID0gMSwgdmggPSAxLCBjdyA9IDEsIGNoID0gMSwgY3ggPSAwLCBkcHIgPSAxLCBxdWFsaXR5ID0gMSwgc3RvcHMgPSBbXSwgY2FtID0gbnVsbDtcclxuXHJcbi8vIC0tLS0tLS0tLS0gZW1haWwsIGFzc2VtYmxlZCBoZXJlIHNvIHNjcmFwZXJzIGRvIG5vdCBnZXQgaXQgZm9yIGZyZWUgLS0tLS0tLS0tLVxyXG5jb25zdCBtYWlsID0gWydhcnlhbnNocml2YXN0YXY2MDMnLCAnZ21haWwuY29tJ10uam9pbignQCcpO1xyXG5mb3IgKGNvbnN0IGEgb2YgJCQoJ1tkYXRhLW1haWxdJykpIGEuaHJlZiA9ICdtYWlsdG86JyArIG1haWwgKyAnP3N1YmplY3Q9JyArIGVuY29kZVVSSUNvbXBvbmVudCgnSSB3YWxrZWQgeW91ciBtYXAnKTtcclxuXHJcbi8vIC0tLS0tLS0tLS0gbGF5b3V0OiBtZWFzdXJlIG9uY2UsIHRoZW4gc2Nyb2xsaW5nIGlzIGFyaXRobWV0aWMgLS0tLS0tLS0tLVxyXG5mdW5jdGlvbiBtZWFzdXJlKCkge1xyXG4gIHZoID0gaW5uZXJIZWlnaHQ7IGNvbnN0IGRlc2sgPSB3aWRlLm1hdGNoZXM7IHZ3ID0gcm9vdC5jbGllbnRXaWR0aDsgY3cgPSBjdi5jbGllbnRXaWR0aCB8fCB2dzsgY2ggPSBjdi5jbGllbnRIZWlnaHQgfHwgdmg7IGN4ID0gY3YuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCkubGVmdDtcclxuICBkcHIgPSBNYXRoLm1pbihkZXZpY2VQaXhlbFJhdGlvIHx8IDEsIDIpICogcXVhbGl0eTsgRS5zaXplKE1hdGgucm91bmQoY3cgKiBkcHIpLCBNYXRoLnJvdW5kKGNoICogZHByKSk7IGNvbnN0IGF0XyA9ICh4LCB3LCB5ID0gMCkgPT4gcHJvamVjdChFLnZwLCB4LCB5LCAtdywgY3csIGNoKTtcclxuICBpZiAoZGVzaykgeyB2aWV3LnNwYW4gPSAxNjsgdmlldy5zeCA9IDAuMzsgLy8gdGhlIHNoZWV0IHN0YXJ0cyByaWdodCBvZiB0aGUgd29yZHM7IGl0cyBuZWFyIGNvcm5lciBtYXkgbGVhdmUgdGhlIHBpY3R1cmUsIHRoZSBsYW5kc2NhcGUgbWF5IG5vdFxyXG4gICAgY29uc3QgbGVmdCA9IHBhbmVsc1sxXS5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKS5yaWdodCArIDMwIC0gY3gsIHJpZ2h0ID0gdncgLSAyMiAtIGN4OyB2aWV3LnlhdyA9IC0wLjI0OyB2aWV3LnBpdGNoID0gMC42NDsgdmlldy54ID0gMDsgdmlldy56ID0gOS40OyB2aWV3LnN5ID0gMDtcclxuICAgIGZvciAobGV0IG4gPSAwOyBuIDwgNjsgbisrKSB7IEUuYWltKGNhbWVyYSgwLCB2aWV3KSk7IGNvbnN0IGEgPSBNYXRoLm1pbihhdF8oLVcgLyAyLCA5KVswXSwgYXRfKC1XIC8gMiwgNClbMF0pLCBiID0gTWF0aC5tYXgoYXRfKDUuNCwgNSlbMF0sIGF0Xyg1LjQsIDkpWzBdKSwgayA9IChiIC0gYSkgLyAocmlnaHQgLSBsZWZ0KTsgdmlldy5zcGFuID0gY2xhbXAodmlldy5zcGFuICogaywgMTMuNSwgMzApOyBFLmFpbShjYW1lcmEoMCwgdmlldykpOyBjb25zdCBjID0gKE1hdGgubWluKGF0XygtVyAvIDIsIDkpWzBdLCBhdF8oLVcgLyAyLCA0KVswXSkgKyBNYXRoLm1heChhdF8oNS40LCA1KVswXSwgYXRfKDUuNCwgOSlbMF0pKSAvIDI7IHZpZXcuc3ggPSBjbGFtcCh2aWV3LnN4ICsgKCgobGVmdCArIHJpZ2h0KSAvIDIgLSBjKSAvIGN3KSAqIDIsIC0wLjIsIDAuOSk7IH1cclxuICAgIHZpZXcuc3ggKz0gMC4wMjsgZm9yIChsZXQgbiA9IDA7IG4gPCA0OyBuKyspIHsgRS5haW0oY2FtZXJhKDAsIHZpZXcpKTsgdmlldy5zeSA9IGNsYW1wKHZpZXcuc3kgKyAoKGF0XygtVyAvIDIgKyAxLCAwLjU1KVsxXSAtIChjaCAtIDE2KSkgLyBjaCkgKiAyLCAtMC42LCAwLjYpOyB9IHZpZXcuc3BhbiA9IE1hdGgubWF4KHZpZXcuc3BhbiwgY2ggLyA5MikgKiAxLjA3O1xyXG4gIH0gZWxzZSB7IHZpZXcueWF3ID0gLTAuMTY7IHZpZXcucGl0Y2ggPSAwLjc2OyB2aWV3LnggPSAwOyB2aWV3LnN4ID0gMDsgdmlldy5zeSA9IDA7IHZpZXcuc3BhbiA9IDE2OyBjb25zdCBwYWQgPSA2OyBmb3IgKGxldCBuID0gMDsgbiA8IDU7IG4rKykgeyBFLmFpbShjYW1lcmEoMCwgdmlldykpOyBjb25zdCBhID0gYXRfKC01LjcsIDYpWzBdLCBiID0gYXRfKDUuNywgNilbMF07IHZpZXcuc3BhbiA9IE1hdGgubWF4KDEzLCB2aWV3LnNwYW4gKiAoKGIgLSBhKSAvIChjdyAtIHBhZCAqIDIpKSk7IEUuYWltKGNhbWVyYSgwLCB2aWV3KSk7IHZpZXcuc3ggKz0gKChjdyAvIDIgLSAoYXRfKC01LjcsIDYpWzBdICsgYXRfKDUuNywgNilbMF0pIC8gMikgLyBjdykgKiAyOyB2aWV3LnN5ID0gY2xhbXAodmlldy5zeSArICgoY2ggKiAwLjY1IC0gYXRfKDAsIDcuNClbMV0pIC8gY2gpICogLTIsIC0wLjUsIDAuNSk7IH0gfVxyXG4gIGNvbnN0IFkgPSBzY3JvbGxZO1xyXG4gIGlmIChkZXNrKSB7XHJcbiAgICBjb25zdCB0b3AgPSA3NCwgbG93ID0gMjIsIGdhcCA9IE1hdGgucm91bmQodmggKiAwLjMpOyBsZXQgeSA9IDA7IHN0b3BzID0gcGFuZWxzLm1hcCgocCwgaSkgPT4geyBjb25zdCBoID0gcC5vZmZzZXRIZWlnaHQsIGZpdHMgPSBoIDw9IHZoIC0gdG9wIC0gbG93LCB0ID0gZml0cyA/IE1hdGgubWF4KHRvcCwgKHZoIC0gaCkgLyAyICsgMTQpIDogdmggLSBsb3cgLSBoLCB1cCA9IGkgPyBnYXAgKyBNYXRoLm1heCgwLCB0b3AgLSAyMCkgOiBNYXRoLm1heCh0LCB0b3ApLCBkb3duID0gaSA9PT0gTEFTVCA/IE1hdGgubWF4KDYwLCB2aCAqIDAuMjgpIDogZ2FwLCBob2xkID0gSE9MRFtpXSAqIHZoLCBIID0gTWF0aC5yb3VuZCh1cCArIGggKyBob2xkICsgZG93biksIHNlYyA9IHNlY3NbaV07IHNlYy5zdHlsZS5oZWlnaHQgPSBIICsgJ3B4JzsgcC5zdHlsZS5tYXJnaW5Ub3AgPSBNYXRoLnJvdW5kKHVwKSArICdweCc7IHAuc3R5bGUubWFyZ2luQm90dG9tID0gTWF0aC5yb3VuZChkb3duKSArICdweCc7IHAuc3R5bGUuc2V0UHJvcGVydHkoJy0tdCcsIE1hdGgucm91bmQodCkgKyAncHgnKTsgY29uc3QgbyA9IHsgaW46IE1hdGgubWF4KDAsIHkgKyB1cCAtIE1hdGgubWF4KHQsIHRvcCkpLCBvdXQ6IHkgKyBIIC0gZG93biAtIGggLSB0IH07IHkgKz0gSDsgcmV0dXJuIG87IH0pO1xyXG4gIH0gZWxzZSB7XHJcbiAgICBwYW5lbHMuZm9yRWFjaCgocCwgaSkgPT4geyBwLnN0eWxlLm1hcmdpblRvcCA9IHAuc3R5bGUubWFyZ2luQm90dG9tID0gc2Vjc1tpXS5zdHlsZS5oZWlnaHQgPSAnJzsgfSk7XHJcbiAgICBjb25zdCB0b3BzID0gc2Vjcy5tYXAoKGUpID0+IGUuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCkudG9wICsgWSk7IHN0b3BzID0gdG9wcy5tYXAoKHQsIGkpID0+ICh7IGluOiBpID8gdCAtIChjaCA8IHZoID8gY2ggKyAodmggLSBjaCkgKiAwLjA4IDogdmggKiAwLjMpIDogMCwgb3V0OiBpIDwgTEFTVCA/IHRvcHNbaSArIDFdIC0gdmggKiAwLjkzIDogdCArIHNlY3NbTEFTVF0ub2Zmc2V0SGVpZ2h0IC0gdmggfSkpOyBzdG9wc1tMQVNUXS5vdXQgPSBNYXRoLm1pbihzdG9wc1tMQVNUXS5vdXQsIHN0b3BzW0xBU1RdLmluICsgdmggKiAwLjU1KTsgc3RvcHMuZm9yRWFjaCgocSwgaSkgPT4geyBpZiAocS5vdXQgPCBxLmluICsgNDApIHEub3V0ID0gcS5pbiArIDQwOyBpZiAoaSAmJiBxLmluIDwgc3RvcHNbaSAtIDFdLm91dCArIDYwKSBxLmluID0gc3RvcHNbaSAtIDFdLm91dCArIDYwOyB9KTtcclxuICB9XHJcbn1cclxuLy8gc2Nyb2xsIHBvc2l0aW9uIC0+IHsgczogcGxhY2Ugb24gdGhlIG1hcCBpbiBjaGFwdGVycywgaTogY2hhcHRlciBoZWxkIChvciBiZWluZyBsZWZ0KSwgcTogcHJvZ3Jlc3MgdGhyb3VnaCBpdHMgaG9sZCB9XHJcbmZ1bmN0aW9uIGxvY2F0ZSh5KSB7XHJcbiAgbGV0IGkgPSAwOyB3aGlsZSAoaSA8IExBU1QgJiYgeSA+PSBzdG9wc1tpICsgMV0uaW4pIGkrKzsgY29uc3QgYSA9IHN0b3BzW2ldLCBiID0gc3RvcHNbaSArIDFdO1xyXG4gIGlmICh5IDw9IGEub3V0IHx8ICFiKSByZXR1cm4geyBzOiBpLCBpLCBxOiBjbGFtcCgoeSAtIGEuaW4pIC8gKGEub3V0IC0gYS5pbikpLCBmOiAwIH07XHJcbiAgY29uc3QgZiA9IGNsYW1wKCh5IC0gYS5vdXQpIC8gTWF0aC5tYXgoMSwgYi5pbiAtIGEub3V0KSk7IHJldHVybiB7IHM6IGkgKyBmLCBpLCBxOiAxLCBmIH07XHJcbn1cclxuY29uc3QgcGxhY2UgPSAoW2ksIHEsIGZdKSA9PiAoZiAmJiBpIDwgTEFTVCA/IG1peChzdG9wc1tpXS5vdXQsIHN0b3BzW2kgKyAxXS5pbiwgZikgOiBtaXgoc3RvcHNbaV0uaW4sIHN0b3BzW2ldLm91dCwgcSkpO1xyXG5jb25zdCByZWFkaW5nID0gKCkgPT4geyBsZXQgaSA9IDA7IHNlY3MuZm9yRWFjaCgoZSwgaykgPT4geyBpZiAoZS5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKS50b3AgPD0gaW5uZXJIZWlnaHQgKiAwLjUpIGkgPSBrOyB9KTsgcmV0dXJuIGk7IH07XHJcbmNvbnN0IGFuY2hvciA9ICgpID0+IHsgdHJ5IHsgcmV0dXJuIGxvY2F0aW9uLmhhc2gubGVuZ3RoID4gMSA/IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKGRlY29kZVVSSUNvbXBvbmVudChsb2NhdGlvbi5oYXNoLnNsaWNlKDEpKSkgOiBudWxsOyB9IGNhdGNoIHsgcmV0dXJuIG51bGw7IH0gfTtcclxuXHJcbi8vIC0tLS0tLS0tLS0gdGhlIHdhbGs6IGcgaXMgdGhlIGRpc3RhbmNlIGFsb25nIHRoZSB3aG9sZSBzaGVldCAtLS0tLS0tLS0tXHJcbmNvbnN0IHN0b3AgPSAoaSwgcSkgPT4gaSAqIEwgKyBTVEFORFtpZE9mKGkpXSArIChxIC0gMC41KSAqIDAuNywgdHJhaWxPZiA9IChpKSA9PiBFPy5yb29tc1tpZE9mKGkpXT8uaC50cmFpbDtcclxuZnVuY3Rpb24gd2FsayhnKSB7XHJcbiAgY29uc3QgaSA9IGNsYW1wKE1hdGguZmxvb3IoZyAvIEwpLCAwLCBMQVNUKSwgdyA9IGcgLSBpICogTCwgdCA9IHRyYWlsT2YoaSk7IGlmICghdCkgcmV0dXJuIFs0LCAwLCAtZ107IGxldCBrID0gMDsgd2hpbGUgKGsgPCB0Lmxlbmd0aCAtIDIgJiYgLXRbayArIDFdWzJdIDwgdykgaysrO1xyXG4gIGNvbnN0IGEgPSB0W2tdLCBiID0gdFtrICsgMV0sIHUgPSBjbGFtcCgodyArIGFbMl0pIC8gKGFbMl0gLSBiWzJdIHx8IDEpKTsgcmV0dXJuIFttaXgoYVswXSwgYlswXSwgdSksIG1peChhWzFdLCBiWzFdLCB1KSwgLWddO1xyXG59XHJcbmNvbnN0IGhlaWdodEF0ID0gKGksIHgsIHopID0+IHsgY29uc3QgbCA9IEU/LnJvb21zW2lkT2YoaSldPy5oLmx2OyBpZiAoIWwpIHJldHVybiAwOyBjb25zdCBhID0gY2xhbXAoTWF0aC5mbG9vcigoeCAvIFcgKyAwLjUpICogbC54KSwgMCwgbC54IC0gMSksIGIgPSBjbGFtcChNYXRoLmZsb29yKCgteiAvIEwpICogbC53KSwgMCwgbC53IC0gMSk7IHJldHVybiBwYXJzZUludChsLnNbYiAqIGwueCArIGFdLCAzNikgKiBUOyB9O1xyXG5cclxuLy8gLS0tLS0tLS0tLSBvbmUgZnJhbWUgLS0tLS0tLS0tLVxyXG5jb25zdCBwbGF5ZWQgPSBuZXcgU2V0KCksIGxlYXJuZWQgPSBuZXcgTWFwKCk7IGxldCBiZWF0ID0gMSAvIDYwLCBmaW5lID0gMCwgdHJpZXMgPSAwLCBzaW5jZSA9IDAsIG9wZW4gPSA5LCBsYXN0ID0gMCwgZHJhd24gPSAwLCBzbG93ID0gMCwgbGFzdFkgPSAwLCBidXN5ID0gMCwgZGlydHkgPSB0cnVlLCBoZXJlID0gLTEsIGxvb2sgPSBbMCwgMF0sIHR4ID0gMCwgdHkgPSAwO1xyXG5sZXQgYnVzeU5hbWUgPSBmYWxzZTsgY29uc3QgbWUgPSB7IHlhdzogMC4yLCBzdGVwOiAwLCB2OiAwLCBnbzogMCwgaG9wOiAwLCB5OiAwIH0sIGJvdCA9IHsgeDogMCwgejogMCwgeWF3OiAwLjIsIHN0ZXA6IDAsIGs6IDAsIHk6IDAsIGJvcm46IDAgfSwgZG90ID0geyB4OiAwLjMsIHo6IC03LCBoeDogMCwgaHo6IC03IH0sIHBlbiA9IHsgdTogMCwgYXQ6IDAsIG93bjogZmFsc2UsIG1lOiAwIH07XHJcbmV4cG9ydCBjb25zdCBwb2tlID0gKCkgPT4geyBidXN5ID0gcGVyZm9ybWFuY2Uubm93KCkgKyA1MDAwOyBkaXJ0eSA9IHRydWU7IH07XHJcbmNvbnN0IHR1cm4gPSAoYSwgYiwgaywgZHQpID0+IHsgbGV0IGQgPSAoYiAtIGEpICUgKE1hdGguUEkgKiAyKTsgaWYgKGQgPiBNYXRoLlBJKSBkIC09IE1hdGguUEkgKiAyOyBpZiAoZCA8IC1NYXRoLlBJKSBkICs9IE1hdGguUEkgKiAyOyByZXR1cm4gYSArIGQgKiAoMSAtIE1hdGguZXhwKC1rICogZHQpKTsgfTtcclxuXHJcbmZ1bmN0aW9uIGZyYW1lKG5vdykge1xyXG4gIGlmICghRSkgcmV0dXJuOyByZXF1ZXN0QW5pbWF0aW9uRnJhbWUoZnJhbWUpOyBjb25zdCB5ID0gc2Nyb2xsWSwgbW92ZWQgPSB5ICE9PSBsYXN0WSwgZHQgPSBNYXRoLm1pbigwLjA1LCAobm93IC0gbGFzdCkgLyAxMDAwIHx8IDAuMDE2KTsgaWYgKG1vdmVkKSB7IHBva2UoKTsgbGFzdFkgPSB5OyB9XHJcbiAgY29uc3QgYXdha2UgPSAhc3QucGF1c2VkIHx8IG5vdyA8IHN0Lndha2U7IGlmICghYXdha2UgJiYgIWRpcnR5KSB7IGxhc3QgPSBub3c7IHJldHVybjsgfSBpZiAobm93ID4gYnVzeSAmJiAobm93IC0gZHJhd24gPCAzMCB8fCBub3cgPiBidXN5ICsgNjAwMDApKSByZXR1cm47IC8vIDMwIGZwcyB3aGVuIG5vYm9keSBpcyBkb2luZyBhbnl0aGluZywgbm90aGluZyBhdCBhbGwgYWZ0ZXIgYSBtaW51dGVcclxuICBpZiAoYXdha2UpIHN0LmNsb2NrICs9IGR0OyBjb25zdCBUMCA9IHN0LmNsb2NrLCBQID0gbG9jYXRlKHkpOyBsYXN0ID0gbm93OyBkcmF3biA9IG5vdzsgZGlydHkgPSBmYWxzZTtcclxuICBjb25zdCBnb2FsUyA9IHN0LnBhdXNlZCA/IChQLmYgPCAwLjUgPyBQLmkgOiBQLmkgKyAxKSA6IFAucywgZ29hbEcgPSBzdC5wYXVzZWQgPyBzdG9wKGdvYWxTLCAwLjUpIDogUC5mID8gbWl4KHN0b3AoUC5pLCAxKSwgc3RvcChQLmkgKyAxLCAwKSwgUC5mKSA6IHN0b3AoUC5pLCBQLnEpLCB3YXMgPSBzdC5nO1xyXG4gIGlmIChzdC5wYXVzZWQgfHwgTWF0aC5hYnMoZ29hbEcgLSBzdC5nKSA+IEwgKiAyLjUpIHsgc3QucyA9IGdvYWxTOyBzdC5nID0gZ29hbEc7IH0gZWxzZSB7IHN0LnMgPSBNYXRoLmFicyhnb2FsUyAtIHN0LnMpIDwgMC4wMDA0ID8gZ29hbFMgOiBkYW1wKHN0LnMsIGdvYWxTLCA5LCBkdCk7IHN0LmcgPSBNYXRoLmFicyhnb2FsRyAtIHN0LmcpIDwgMC4wMDIgPyBnb2FsRyA6IGRhbXAoc3QuZywgZ29hbEcsIDksIGR0KTsgaWYgKHN0LmcgIT09IGdvYWxHKSBkaXJ0eSA9IHRydWU7IH1cclxuICBzdC5pID0gUC5pOyBzdC5xID0gc3QucGF1c2VkICYmIFAuZiA+PSAwLjUgPyAwIDogUC5xOyBjb25zdCBzID0gc3QucywgbmVhciA9IGNsYW1wKE1hdGgucm91bmQocyksIDAsIExBU1QpLCBpZCA9IGlkT2YobmVhciksIHJlc3QgPSBNYXRoLmFicyhzIC0gbmVhcikgPCAwLjA1OyBpZiAoIXJlc3QpIHNpbmNlID0gVDA7IGNvbnN0IHN0YXkgPSBzdC5wYXVzZWQgPyA5IDogVDAgLSBzaW5jZTtcclxuICBpZiAobmVhciAhPT0gaGVyZSkgYXJyaXZlKG5lYXIpOyBpZiAocmVzdCAmJiAhc3QucGF1c2VkICYmIHN0YXkgPiAwLjkgJiYgb3BlbiA+IDEgJiYgIXBsYXllZC5oYXMobmVhcikpIHsgcGxheWVkLmFkZChuZWFyKTsgZGVtb3MuYXV0byhpZCk7IH1cclxuICBpZiAob3BlbiA8IDEpIG9wZW4gPSBzdC5wYXVzZWQgPyA5IDogb3BlbiArIChkdCAvIDIuNikgKiAoc3QucyA+IDAuMDMgPyA2IDogMSk7IGNvbnN0IG9wID0gb3BlbiA8IDEgPyAxIC0gKDEgLSBzbW9vdGgoMCwgMSwgb3BlbikpICoqIDEuNiA6IDE7XHJcbiAgaWYgKCF3aWRlLm1hdGNoZXMgfHwgY3cgPCB2dykgeyBjb25zdCBpID0gY2xhbXAoTWF0aC5mbG9vcihzKSwgMCwgTEFTVCksIGYgPSBzbW9vdGgoMC4zNSwgMC42NSwgcyAtIGkpLCBhID0gUEFMW2ldLCBiID0gUEFMW01hdGgubWluKExBU1QsIGkgKyAxKV07IGN2LnN0eWxlLmJhY2tncm91bmRDb2xvciA9IGByZ2IoJHthLm1hcCgodiwgaykgPT4gTWF0aC5yb3VuZChtaXgodiwgYltrXSwgZikgKiAyNTUpKS5qb2luKCcgJyl9KWA7IH1cclxuXHJcbiAgeyBjb25zdCByID0gcGFuZWxzW25lYXJdLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpLCB1bmRlciA9IHdpZGUubWF0Y2hlcyAmJiByLnRvcCA8IDY2ICYmIHIuYm90dG9tID4gMCB8fCBQLmYgPiAwLjAyICYmIFAuZiA8IDAuOTg7IGlmIChidXN5TmFtZSAhPT0gdW5kZXIpIHsgYnVzeU5hbWUgPSB1bmRlcjsgcm9vdC5jbGFzc0xpc3QudG9nZ2xlKCdnb2luZycsIHVuZGVyKTsgfSB9XHJcblxyXG4gIC8vIHRoZSBjYW1lcmEgc3dheXMgYSBsaXR0bGUgYW5kIGZvbGxvd3MgdGhlIHBvaW50ZXIgYSBsaXR0bGVcclxuICBjb25zdCBzZWVuID0gbm93IC8gMTAwMCAtIHB0ci5zZWVuLCBWID0geyAuLi52aWV3IH07IHR4ID0gZGFtcCh0eCwgcHRyLngsIDE0LCBkdCk7IHR5ID0gZGFtcCh0eSwgcHRyLnksIDE0LCBkdCk7IGlmICghc3QucGF1c2VkKSB7IFYueWF3ICs9IE1hdGguc2luKFQwICogMC4yMSkgKiAwLjAxMjsgVi5waXRjaCArPSBNYXRoLnNpbihUMCAqIDAuMjkpICogMC4wMDY7IGlmIChwdHIub24pIHsgVi55YXcgKz0gKHR4IC8gdncgLSAwLjUpICogLTAuMDU7IFYucGl0Y2ggKz0gKHR5IC8gdmggLSAwLjUpICogMC4wMzsgfSB9XHJcbiAgY29uc3QgY3MgPSBzICsgKHJlc3QgfHwgUC5mID8gMCA6IDApICsgKFAuZiA/IDAgOiAoc3QucSAtIDAuNSkgKiAwLjAyKTsgY2FtID0gY2FtZXJhKGNzLCBWKTsgRS5haW0oY2FtKTtcclxuICBjb25zdCB3ZCA9IHdvcmxkKHMsIE4sIC0oc3QuZyArIDAuMiksIG9wKSwgUiA9IHdkLnJvbGwsIHJsID0gcm9sbChzLCBOLCBvcCksIHVwID0gKHopID0+IHJpc2VBdChSLCB6KTsgRS5iZWdpbigpO1xyXG5cclxuICAvLyB0aGUgc2hhZG93IG9mIHRoZSBzaGVldCwgdGhlbiBldmVyeSBwYW5lbCB0aGF0IGlzIGluIHNpZ2h0XHJcbiAgY29uc3QgejAgPSBNYXRoLm1pbig2LCAtKHMgKiBMKSArIDEyKSwgejEgPSBybC56OyBFLmdsb3codHJzKDAuNTUsIC0wLjM1LCAoejAgKyB6MSkgLyAyLCAtTWF0aC5QSSAvIDIsIDAsIDAsIFcgLyAyICsgMS4wLCBNYXRoLm1heCgwLjEsICh6MCAtIHoxKSAvIDIgKyAwLjQpLCAxKSwgWzAsIDAsIDBdLCAxLCAzLCAwLjE1LCAwLjAyLCAwLjMzKTsgRS5mbHVzaEZ4KCk7XHJcbiAgY29uc3QgbG8gPSBNYXRoLm1heCgwLCBNYXRoLmZsb29yKHMpIC0gMSksIGhpID0gTWF0aC5taW4oTEFTVCwgTWF0aC5mbG9vcihzKSArIDIpOyBmb3IgKGxldCBpID0gbG87IGkgPD0gaGk7IGkrKykgaWYgKGF0KGkpID4gcmwueikgRS5sYW5kKGlkT2YoaSksIGF0KGkpLCB3ZCwgW1csIExdKTtcclxuICBFLmdsb3codHJzKDAuMjUsIDAuMDE1LCBybC56ICsgcmwuciAqIDEuMSwgLU1hdGguUEkgLyAyLCAwLCAwLCBXIC8gMiwgcmwuciAqIDEuNSwgMSksIFswLjEsIDAuMTQsIDAuM10sIDEsIDMsIDAuMDgsIDAuOSwgMC4zNCk7XHJcbiAgRS5wdXQoJ3JvbGwnLCB0cnMoMCwgcmwuciwgcmwueiwgLXJsLnogLyBybC5yLCAwLCAwLCBXLCBybC5yLCBybC5yKSk7IEUuZmx1c2goaWQsIHRydWUpO1xyXG5cclxuICAvLyBBcnlhbjogZm9sbG93cyB0aGUgd2FsaywgdHVybnMgcm91bmQgd2hlbiBoZSBzdG9wc1xyXG4gIGNvbnN0IGRnID0gc3QuZyAtIHdhcywgc3BlZWQgPSBNYXRoLmFicyhkZykgLyBkdDsgbWUudiA9IGRhbXAobWUudiwgc3BlZWQsIDEwLCBkdCk7IGxldCBwLCBoZWFkOyBjb25zdCBlZGdlID0gbmVhciA9PT0gTEFTVCAmJiByZXN0ICYmIFMubGluZS5sZW5ndGggPiAxO1xyXG4gIGlmIChlZGdlKSB7IGNvbnN0IG4gPSBTLmxpbmUubGVuZ3RoIC0gMSwgZ29hbCA9IE1hdGgubWF4KDAsIG4gLSA0KTsgcGVuLm1lID0gTWF0aC5taW4oZ29hbCwgcGVuLm1lICsgZHQgKiA3LjUpOyBjb25zdCBpID0gTWF0aC5mbG9vcihwZW4ubWUpLCBmID0gcGVuLm1lIC0gaSwgYSA9IFMubGluZVtpXSwgYiA9IFMubGluZVtNYXRoLm1pbihuLCBpICsgMSldOyBwID0gW21peChhWzBdLCBiWzBdLCBmKSwgMCwgbWl4KGFbMV0sIGJbMV0sIGYpICsgYXQoTEFTVCldOyBoZWFkID0gTWF0aC5hdGFuMihiWzBdIC0gYVswXSwgYlsxXSAtIGFbMV0pOyBtZS52ID0gcGVuLm1lIDwgZ29hbCAtIDAuMDUgPyAzIDogMDsgbWUuc3RlcCArPSBtZS52ICogZHQgKiAzLjI7IH0gZWxzZSB7IHBlbi5tZSA9IDA7IHAgPSB3YWxrKHN0LmcpOyBjb25zdCBhID0gd2FsayhzdC5nICsgMC4yNSksIGIgPSB3YWxrKHN0LmcgLSAwLjI1KTsgaGVhZCA9IE1hdGguYXRhbjIoYVswXSAtIGJbMF0sIGFbMl0gLSBiWzJdKSArIChkZyA8IDAgPyBNYXRoLlBJIDogMCk7IG1lLnN0ZXAgKz0gTWF0aC5taW4oc3BlZWQsIDkpICogZHQgKiAzLjA7IH1cclxuICBtZS5nbyA9IGRhbXAobWUuZ28sIG1lLnYgPiAwLjM1ID8gMSA6IDAsIDksIGR0KTsgY29uc3QgcHggPSBwWzBdLCBweiA9IHBbMl0sIGZpZyA9IDAuNzQsIGRpcCA9IHVwKHB6KSAqIChvcGVuIDwgMSA/IGJhY2tPdXQoY2xhbXAoKG9wZW4gLSAwLjYyKSAvIDAuMykpIDogMSksIHNjciA9IHByb2plY3QoRS52cCwgcHgsIHBbMV0gKyAxLCBweiwgY3csIGNoKTtcclxuICBjb25zdCBhaW0gPSBwdHIub24gJiYgc2VlbiA8IDIwID8gW2NsYW1wKCh0eCAtIGN4IC0gc2NyWzBdKSAvICh2dyAqIDAuMiksIC0xLCAxKSwgY2xhbXAoKHNjclsxXSAtIHR5KSAvIChjaCAqIDAuMyksIC0xLCAxKV0gOiBbLTAuNSwgMC4xXTsgbG9vayA9IFtkYW1wKGxvb2tbMF0sIGFpbVswXSwgNywgZHQpLCBkYW1wKGxvb2tbMV0sIGFpbVsxXSwgNywgZHQpXTtcclxuICBtZS55YXcgPSB0dXJuKG1lLnlhdywgbWUuZ28gPiAwLjUgPyBoZWFkIDogVi55YXcgKyAwLjEgKyBsb29rWzBdICogMC41NSwgbWUuZ28gPiAwLjUgPyAxMiA6IDYsIGR0KTsgbWUueSA9IE1hdGguYWJzKHBbMV0gLSBtZS55KSA+IDMgPyBwWzFdIDogZGFtcChtZS55LCBwWzFdLCAyMiwgZHQpO1xyXG4gIGNvbnN0IFIwID0gc3QucmVhY3QgJiYgVDAgPCBzdC5yZWFjdC51bnRpbCA/IHN0LnJlYWN0IDogbnVsbCwgcmsgPSBSMCA/IHNtb290aCgwLCAwLjE2LCBUMCAtIFIwLmF0KSAqICgxIC0gc21vb3RoKC0wLjMsIDAsIFQwIC0gUjAudW50aWwpKSA6IDA7IGxldCBwb3NlID0gc3RyaWRlKGJsZW5kKCdzdGFuZCcsICdzdGFuZCcsIDApLCBtZS5zdGVwLCBtZS5nbyksIGhvcCA9IG1lLmdvICogTWF0aC5hYnMoTWF0aC5zaW4obWUuc3RlcCkpICogMC4wNztcclxuICBpZiAobmVhciA9PT0gMSAmJiByZXN0ICYmICFzdC5wYXVzZWQpIHsgbGV0IGogPSAwOyBmb3IgKGxldCBpID0gMDsgaSA8IDM7IGkrKykgeyBjb25zdCBiID0gKChUMCArIGkgKiAxLjAzKSAlIDMuMSkgLyAxLjE1OyBpZiAoVDAgLSAoUy5kb3duW2ldID8/IC05OSkgPiA5ICYmIGIgPiAwLjUgJiYgYiA8IDEpIGogPSBNYXRoLm1heChqLCBNYXRoLnNpbigoYiAtIDAuNSkgKiAyICogTWF0aC5QSSkpOyB9IGhvcCArPSBqICogMC43NTsgcG9zZSA9IGJsZW5kKHBvc2UsICdjaGVlcicsIGogKiAwLjgpOyB9XHJcbiAgaWYgKHJrKSBwb3NlID0gYmxlbmQocG9zZSwgUjAucG9zZSwgcmspOyBtZS5ob3AgPSBob3A7XHJcbiAgaWYgKGRpcCA+IDAuMDMpIHsgc2hhZGUocHgsIG1lLnkgKiB1cChweiksIHB6LCAwLjUsIDAuNSAqICgxIC0gTWF0aC5taW4oMC42LCBob3ApKSk7IGFyeWFuKEUsIHsgeDogcHgsIHk6IG1lLnkgKiB1cChweikgKyAwLjgxICogZGlwICsgaG9wLCB6OiBweiwgeWF3OiBtZS55YXcsIHBvc2UsIHQ6IHN0LnBhdXNlZCAmJiAhYXdha2UgPyAxIDogVDAsIGxvb2ssIHM6IGZpZyAqIE1hdGgubWF4KDAuMDUsIGRpcCksIHBhY2s6IG5lYXIgPj0gNyB8fCBuZWFyID09PSAwICYmIHMgPCAwLjQ1LCBzdGlsbDogc3QucGF1c2VkICYmICFhd2FrZSB9KTsgfVxyXG5cclxuICAvLyB0aGUgcm9ib3Q6IGZpbmlzaGVkIGF0IGJhc2UgY2FtcCwgdGFrZW4gYXBhcnQgb24gdGhlIHdheSBiYWNrIHRvIDIwMjIsIHJlYnVpbHQgb25lIGxlc3NvbiBhdCBhIHRpbWVcclxuICBjb25zdCBmMCA9IHMgPCAxID8gcyA6IDEsIHBhc3NlZCA9IHMgPiBuZWFyICsgMC4xMiwgZ290ID0gbGVhcm5lZC5oYXMobmVhcikgfHwgcGFzc2VkOyBpZiAobmVhciA+IDAgJiYgcmVzdCAmJiAhbGVhcm5lZC5oYXMobmVhcikgJiYgKHN0YXkgPiAxLjUgfHwgc3QucGF1c2VkKSkgeyBsZWFybmVkLnNldChuZWFyLCBUMCk7IGJvdC5ib3JuID0gVDA7IGlmICghc3QucGF1c2VkKSBwb2tlKCk7IH1cclxuICBjb25zdCBuID0gbmVhciA9PT0gMCA/IE1hdGgucm91bmQobWl4KDEyLCAwLCBzbW9vdGgoMC4wOCwgMC41LCBmMCkpKSA6IGdvdCA/IE1hdGgubWluKDEyLCBuZWFyKSA6IG5lYXIgLSAxLCBsaWVzID0gbmVhciA8PSAxICYmIG4gPCAxICYmIHMgPiAwLjMsIG9mZiA9IEJPVFtpZF07XHJcbiAgeyBsZXQgYngsIGJ6OyBpZiAoZWRnZSkgeyBjb25zdCBpID0gTWF0aC5tYXgoMCwgcGVuLm1lIC0gNC4yKSwgayA9IE1hdGguZmxvb3IoaSksIGEgPSBTLmxpbmVba10sIGIgPSBTLmxpbmVbTWF0aC5taW4oUy5saW5lLmxlbmd0aCAtIDEsIGsgKyAxKV07IGJ4ID0gbWl4KGFbMF0sIGJbMF0sIGkgLSBrKTsgYnogPSBtaXgoYVsxXSwgYlsxXSwgaSAtIGspICsgYXQoTEFTVCk7IGlmIChwZW4ubWUgPCAxKSB7IGJ4ID0gcHggKyBvZmZbMF07IGJ6ID0gcHogKyBvZmZbMV07IH0gfSBlbHNlIGlmIChsaWVzKSB7IGJ4ID0gd2FsayhMICsgU1RBTkQuYmVhY2gpWzBdICsgb2ZmWzBdOyBieiA9IC0oTCArIFNUQU5ELmJlYWNoKSArIG9mZlsxXTsgfSBlbHNlIHsgY29uc3QgYiA9IHdhbGsoc3QuZyAtIDEuMjUpLCBrID0gbWUuZ287IGJ4ID0gbWl4KHB4ICsgb2ZmWzBdLCBiWzBdIC0gMC4xNSwgayk7IGJ6ID0gbWl4KHB6ICsgb2ZmWzFdLCBiWzJdLCBrKTsgfVxyXG4gICAgY29uc3QgZmFyID0gTWF0aC5oeXBvdChieCAtIGJvdC54LCBieiAtIGJvdC56KSA+IDc7IGNvbnN0IG94ID0gYm90LngsIG96ID0gYm90Lno7IGJvdC54ID0gZmFyIHx8IHN0LnBhdXNlZCA/IGJ4IDogZGFtcChib3QueCwgYngsIDksIGR0KTsgYm90LnogPSBmYXIgfHwgc3QucGF1c2VkID8gYnogOiBkYW1wKGJvdC56LCBieiwgOSwgZHQpOyBjb25zdCB2ID0gZmFyID8gMCA6IE1hdGguaHlwb3QoYm90LnggLSBveCwgYm90LnogLSBveikgLyBkdDsgYm90LmsgPSBkYW1wKGJvdC5rLCB2ID4gMC40ID8gMSA6IDAsIDksIGR0KTsgYm90LnN0ZXAgKz0gTWF0aC5taW4odiwgOSkgKiBkdCAqIDQuMjtcclxuICAgIGNvbnN0IGJpID0gY2xhbXAoTWF0aC5mbG9vcigtYm90LnogLyBMKSwgMCwgTEFTVCksIGh5ID0gTWF0aC5tYXgoaGVpZ2h0QXQoYmksIGJvdC54LCBib3QueiAtIGF0KGJpKSksIE1hdGguYWJzKGJvdC56IC0gcHopIDwgMS42ICYmIChpZCA9PT0gJ2NhbnlvbicpID8gcFsxXSA6IDApOyBib3QueSA9IE1hdGguYWJzKGh5IC0gYm90LnkpID4gMyA/IGh5IDogZGFtcChib3QueSwgaHksIDE2LCBkdCk7IGJvdC55YXcgPSB0dXJuKGJvdC55YXcsIGJvdC5rID4gMC41ID8gTWF0aC5hdGFuMihib3QueCAtIG94LCBib3QueiAtIG96KSA6IFYueWF3IC0gMC4xNSArIChuID49IDMgPyBsb29rWzBdICogMC4zNSA6IDApLCA4LCBkdCk7XHJcbiAgICBjb25zdCBwb3AgPSBUMCAtIGJvdC5ib3JuLCBqdW1wID0gcG9wIDwgMC43ID8gTWF0aC5zaW4oY2xhbXAocG9wIC8gMC43KSAqIE1hdGguUEkpICogMC41NSA6IDAsIHUgPSB1cChib3QueikgKiAob3BlbiA8IDEgPyBiYWNrT3V0KGNsYW1wKChvcGVuIC0gMC43NCkgLyAwLjI0KSkgOiAxKSwgZGF5ID0gQ0hBUFRFUlNbbmVhcl0uaWQsIHBhaW50ID0gbmVhciA+PSA1ICYmIG4gPj0gNSA/IGhleExpbihQQUlOVFtkYXldKSA6IFZFUk1JTElPTjsgYm90LnBhaW50ID0gKGJvdC5wYWludCA/PyBwYWludCkubWFwKChjLCBpKSA9PiAoc3QucGF1c2VkID8gcGFpbnRbaV0gOiBkYW1wKGMsIHBhaW50W2ldLCA1LCBkdCkpKTtcclxuICAgIGlmICh1ID4gMC4wMykgeyBzaGFkZShib3QueCwgYm90LnkgKiB1cChib3QueiksIGJvdC56LCAwLjQ2LCAwLjUpOyByb2JvdChFLCB7IHg6IGJvdC54LCB5OiBib3QueSAqIHVwKGJvdC56KSArIGp1bXAsIHo6IGJvdC56LCB5YXc6IGJvdC55YXcsIHM6IDAuOSAqIHUgKiAocG9wIDwgMC41ID8gMSArIDAuMTggKiBNYXRoLnNpbigocG9wIC8gMC41KSAqIE1hdGguUEkpIDogMSksIHQ6IFQwLCBuLCBrOiBib3Quaywgc3RlcDogYm90LnN0ZXAsIGxvb2s6IG4gPj0gMyA/IGRvdExvb2soZHQpIDogWzAuMSwgMF0sIHBhaW50OiBib3QucGFpbnQsIHRhbGs6IFQwIC0gUy5zYXlBdCA8IDIuNCA/IDEgOiAwLCBhcm1zOiByayAmJiBuID49IDggPyBbWy0wLjUsIDAuNDUsIDAuM10sIFswLjUsIDAuNDUsIDAuM11dIDogbmVhciA9PT0gMCAmJiByZXN0ID8gW1stMC41NiwgLTAuMjQsIDAuMTRdLCBbMC42MiwgMC40MiArIE1hdGguc2luKFQwICogNikgKiAwLjA4LCAwLjJdXSA6IHVuZGVmaW5lZCB9KTsgfVxyXG4gICAgaWYgKHBvcCA+IDAgJiYgcG9wIDwgMC45KSBFLmdsb3codHJzKGJvdC54LCBib3QueSAqIHVwKGJvdC56KSArIDAuMDUsIGJvdC56LCAtTWF0aC5QSSAvIDIsIDAsIDAsIDAuNCArIHBvcCAqIDEuOCwgMC40ICsgcG9wICogMS44LCAxKSwgWzEsIDAuNzgsIDAuMjVdLCAwLCAyLCAwLjcyLCAwLjIsIDAuOSAqICgxIC0gcG9wIC8gMC45KSk7IH1cclxuICBFLmZsdXNoKGlkKTtcclxuXHJcbiAgLy8gbGlmZSBpbiB0aGUgcGFuZWxzIGFyb3VuZCBoaW1cclxuICBTLnRhZ3MubGVuZ3RoID0gMDsgZm9yIChsZXQgaSA9IE1hdGgubWF4KDAsIG5lYXIgLSAxKTsgaSA8PSBNYXRoLm1pbihMQVNULCBuZWFyICsgMSk7IGkrKykgeyBjb25zdCBjID0gaWRPZihpKTsgaWYgKCFFLnJvb21zW2NdIHx8ICFMSUZFW2NdIHx8IGF0KGkpIDwgcmwueiB8fCBNYXRoLmFicyhpIC0gcykgPiAwLjkpIGNvbnRpbnVlOyBjb25zdCBLID0gcGFpbnRlcihFLCBSKTsgSy5zZXQoaSk7IExJRkVbY10oSywgeyBFLCB0OiBUMCwgbWFpbjogaSA9PT0gbmVhciAmJiByZXN0ICYmIG9wZW4gPiAxLCBzdGF5LCBoaW06IFtweCwgbWUueSwgcHogLSBhdChpKV0sIGhvcCwgc3BvdHM6IEUucm9vbXNbY10uaC5zcG90cywgeTogKHgsIHopID0+IGhlaWdodEF0KGksIHgsIHopLCB3YWxrOiAodykgPT4geyBjb25zdCBxID0gd2FsayhpICogTCArIHcpOyByZXR1cm4gW3FbMF0sIHFbMV0sIC13XTsgfSwgZG90OiBjID09PSAnaGFuZHMnICYmIGkgPT09IG5lYXIgPyBwb2ludGVyKGksIGR0KSA6IG51bGwgfSwgRSk7IEUuZmx1c2goYyk7IH1cclxuICBpZiAobmVhciA9PT0gTEFTVCAmJiByZXN0KSBza2V0Y2goZHQsIHN0YXkpOyBpZiAobmVhciA+IDAgJiYgVDAgLSBib3QuYm9ybiA8IDMuNCAmJiBsZWFybmVkLmdldChuZWFyKSA9PT0gYm90LmJvcm4gJiYgR0FJTltuZWFyXSkgUy50YWdzLnB1c2goeyBwOiBbYm90LngsIGJvdC55ICogdXAoYm90LnopICsgMS43NSwgYm90LnpdLCB0ZXh0OiAnKyAnICsgR0FJTltuZWFyXSwga2luZDogJ2dvb2QnIH0pOyBpZiAocyA+IDAuMiAmJiBzIDwgMC42MikgUy50YWdzLnB1c2goeyBwOiBbcHgsIG1lLnkgKyAyLjEsIHB6XSwgdGV4dDogJ0JhY2sgdG8gMjAyMicgfSk7XHJcbiAgRS5mbHVzaEZ4KCk7IGhvdmVyKG5vdyk7IGxhYmVscyhuZWFyLCB1cCwgVDApO1xyXG4gIC8vIGRyb3AgcmVzb2x1dGlvbiBpZiB0aGUgbWFjaGluZSBjYW5ub3Qga2VlcCB1cCB3aXRoIGl0cyBvd24gZGlzcGxheSwgYW5kIHRyeSBhZ2FpbiBsYXRlclxyXG4gIGlmIChub3cgPCBidXN5ICYmIGR0IDwgMC4wNSkgeyBzbG93ID0gc2xvdyAqIDAuOTYgKyAoZHQgPiBNYXRoLm1heChiZWF0LCAxIC8gNjApICogMS40ID8gMC4wNCA6IDApOyBmaW5lID0gc2xvdyA8IDAuMDggPyBmaW5lICsgZHQgOiAwOyBpZiAoc2xvdyA+IDAuNiAmJiBxdWFsaXR5ID4gMC41KSBzaGFycGVuKHF1YWxpdHkgKiAwLjgpOyBlbHNlIGlmIChmaW5lID4gOCAmJiBxdWFsaXR5IDwgMSAmJiB0cmllcyA8IDIpIHsgdHJpZXMrKzsgc2hhcnBlbihNYXRoLm1pbigxLCBxdWFsaXR5ICogMS4yNSkpOyB9IH1cclxufVxyXG5jb25zdCBzaGFkZSA9ICh4LCB5LCB6LCByLCBrKSA9PiBFLmdsb3codHJzKHggKyByICogMC4yMiwgeSArIDAuMDMsIHosIC1NYXRoLlBJIC8gMiwgMCwgMCwgciwgciAqIDAuOCwgMSksIFswLjAyLCAwLjAyLCAwLjA3XSwgMSwgMCwgMC4xLCAwLCBrKTtcclxuLy8gdGhlIGV5ZSBnb2VzIGEgc2V2ZW50aCBvZiB0aGUgd2F5IHRvIHRoZSBwb2ludGVyIGVhY2ggZnJhbWUsIGxpa2UgdGhlIHJlYWwgSG92ZXIgUG9pbnRlclxyXG5jb25zdCBleWVBdCA9IFswLCAwXTsgZnVuY3Rpb24gZG90TG9vayhkdCkgeyBjb25zdCBiID0gcHJvamVjdChFLnZwLCBib3QueCwgYm90LnkgKyAxLCBib3QueiwgY3csIGNoKSwgZyA9IHB0ci5vbiA/IFtjbGFtcCgocHRyLnggLSBjeCAtIGJbMF0pIC8gKHZ3ICogMC4xNiksIC0xLCAxKSwgY2xhbXAoKGJbMV0gLSBwdHIueSkgLyAoY2ggKiAwLjI2KSwgLTEsIDEpXSA6IFtNYXRoLnNpbihzdC5jbG9jayAqIDAuNikgKiAwLjYsIDAuMV0sIGsgPSAxIC0gKDYgLyA3KSAqKiAoZHQgKiA2MCk7IGV5ZUF0WzBdICs9IChnWzBdIC0gZXllQXRbMF0pICogazsgZXllQXRbMV0gKz0gKGdbMV0gLSBleWVBdFsxXSkgKiBrOyByZXR1cm4gZXllQXQ7IH1cclxuZnVuY3Rpb24gcG9pbnRlcihpLCBkdCkgeyBjb25zdCBnID0gcHRyLm9uICYmICFwdHIuYmxvY2tlZCAmJiBwZXJmb3JtYW5jZS5ub3coKSAvIDEwMDAgLSBwdHIuc2VlbiA8IDYgPyBncm91bmQoY2FtLCBwdHIueCAtIGN4LCBwdHIueSwgY3csIGNoLCA0ICogVCkgOiBudWxsLCBhID0gc3QuY2xvY2sgKiAwLjg7IGRvdC5oeCA9IGcgPyBjbGFtcChnWzBdLCAtNSwgNSkgOiAwLjYgKyBNYXRoLnNpbihhKSAqIDIuNjsgZG90Lmh6ID0gZyA/IGNsYW1wKGdbMV0gLSBhdChpKSwgLTkuNiwgLTIuOCkgOiAtNiArIE1hdGguc2luKGEgKiAxLjcpICogMS43OyBjb25zdCBrID0gMSAtICg2IC8gNykgKiogKGR0ICogNjApOyBkb3QueCArPSAoZG90Lmh4IC0gZG90LngpICogazsgZG90LnogKz0gKGRvdC5oeiAtIGRvdC56KSAqIGs7IHJldHVybiBkb3Q7IH1cclxuXHJcbi8vIC0tLS0tLS0tLS0gdGhlIGxhc3QgcGFuZWw6IHRoZSB2aXNpdG9yIGRyYXdzIHRoZSBuZXh0IHBhcnQgb2YgdGhlIG1hcCAtLS0tLS0tLS0tXHJcbmNvbnN0IFNUQVJUID0gWzAuNiwgLTQuOV07IGV4cG9ydCBjb25zdCBydWIgPSAoKSA9PiB7IFMubGluZSA9IFtbLi4uU1RBUlQsIHN0LmNsb2NrXV07IHBlbi5tZSA9IDA7IHBlbi51ID0gMDsgcGVuLm93biA9IHRydWU7IHBva2UoKTsgfTtcclxuZnVuY3Rpb24gc2tldGNoKGR0LCBzdGF5KSB7XHJcbiAgaWYgKCFTLmxpbmUubGVuZ3RoKSB7IFMubGluZSA9IFtbLi4uU1RBUlQsIHN0LmNsb2NrXV07IHBlbi51ID0gMDsgcGVuLm93biA9IGZhbHNlOyB9IGNvbnN0IGUgPSBTLmxpbmVbUy5saW5lLmxlbmd0aCAtIDFdOyBsZXQgdG8gPSBudWxsOyBjb25zdCBsaXZlID0gcHRyLm9uICYmICFwdHIuYmxvY2tlZCAmJiBwZXJmb3JtYW5jZS5ub3coKSAvIDEwMDAgLSBwdHIuc2VlbiA8IDAuNSA/IGdyb3VuZChjYW0sIHB0ci54IC0gY3gsIHB0ci55LCBjdywgY2gsIDApIDogbnVsbDtcclxuICBpZiAobGl2ZSAmJiBNYXRoLmFicyhsaXZlWzBdKSA8IDYgJiYgbGl2ZVsxXSAtIGF0KExBU1QpIDwgLTIuMiAmJiBsaXZlWzFdIC0gYXQoTEFTVCkgPiAtMTYpIHsgdG8gPSBbbGl2ZVswXSwgbGl2ZVsxXSAtIGF0KExBU1QpXTsgcGVuLm93biA9IHRydWU7IH0gZWxzZSBpZiAoIXBlbi5vd24gJiYgc3RheSA+IDAuOCAmJiBwZW4udSA8IDEpIHsgcGVuLnUgPSBNYXRoLm1pbigxLCBwZW4udSArIGR0IC8gNik7IHRvID0gWzAuNiArIDQuMiAqIE1hdGguc2luKHBlbi51ICogNS42KSAqICgxIC0gcGVuLnUgKiAwLjMpLCAtNC45IC0gcGVuLnUgKiA2LjZdOyB9XHJcbiAgaWYgKHN0LnBhdXNlZCkgcmV0dXJuOyBpZiAodG8pIHsgbGV0IG4gPSAwLCBbeCwgel0gPSBlOyB3aGlsZSAobisrIDwgMykgeyBjb25zdCBkID0gTWF0aC5oeXBvdCh0b1swXSAtIHgsIHRvWzFdIC0geik7IGlmIChkIDwgMC4yNikgYnJlYWs7IHggKz0gKCh0b1swXSAtIHgpIC8gZCkgKiAwLjI0OyB6ICs9ICgodG9bMV0gLSB6KSAvIGQpICogMC4yNDsgUy5saW5lLnB1c2goW3gsIHosIHN0LmNsb2NrXSk7IH0gd2hpbGUgKFMubGluZS5sZW5ndGggPiAzMzApIHsgUy5saW5lLnNoaWZ0KCk7IHBlbi5tZSA9IE1hdGgubWF4KDAsIHBlbi5tZSAtIDEpOyB9IHBva2UoKTsgfVxyXG59XHJcblxyXG5mdW5jdGlvbiBzaGFycGVuKHEpIHsgcXVhbGl0eSA9IHE7IHNsb3cgPSBmaW5lID0gMDsgZHByID0gTWF0aC5taW4oZGV2aWNlUGl4ZWxSYXRpbyB8fCAxLCAyKSAqIHF1YWxpdHk7IEUuc2l6ZShNYXRoLnJvdW5kKGN3ICogZHByKSwgTWF0aC5yb3VuZChjaCAqIGRwcikpOyB9XHJcbmZ1bmN0aW9uIGFycml2ZShpKSB7IGhlcmUgPSBpOyBzdC5yZWFjdCA9IG51bGw7IGxpbmtzLmZvckVhY2goKGEsIGspID0+IChrID09PSBpID8gYS5zZXRBdHRyaWJ1dGUoJ2FyaWEtY3VycmVudCcsICd0cnVlJykgOiBhLnJlbW92ZUF0dHJpYnV0ZSgnYXJpYS1jdXJyZW50JykpKTsgJCgnbWV0YVtuYW1lPXRoZW1lLWNvbG9yXScpLmNvbnRlbnQgPSBDSEFQVEVSU1tpXS5iZzsgY3Yuc3R5bGUudG91Y2hBY3Rpb24gPSBpID09PSBMQVNUID8gJ25vbmUnIDogJyc7IGRlbW9zLmVudGVyKGlkT2YoaSkpOyBwb2tlKCk7IH1cclxuXHJcbi8vIC0tLS0tLS0tLS0gd29yZHMgcGlubmVkIHRvIHRoaW5ncyBvbiB0aGUgbWFwIC0tLS0tLS0tLS1cclxuY29uc3QgdGFncyA9ICQoJyN0YWdzJyksIGJ1YmJsZSA9ICQoJyNidWJibGUnKSwgcG9vbCA9IFtdO1xyXG5mdW5jdGlvbiBsYWJlbHMobmVhciwgdXAsIFQwKSB7XHJcbiAgY29uc3QgcHggPSBjaCAvIHZpZXcuc3Bhbiwga2VwdCA9IFtdLCBwaW5zID0gcHggPiAzNCA/IFMudGFncyA6IFMudGFncy5maWx0ZXIoKHApID0+IHAua2luZCB8fCAha2VwdC5wdXNoKHApIHx8IGtlcHQubGVuZ3RoIDwgMyk7IC8vIHNtYWxsIHNjcmVlbnM6IHRoZSBsYWJlbCB0aGF0IG1hdHRlcnMgYW5kIHR3byBtb3JlXHJcbiAgcGlucy5mb3JFYWNoKChwLCBpKSA9PiB7IGNvbnN0IGVsID0gKHBvb2xbaV0gPz89IHRhZ3MuYXBwZW5kQ2hpbGQoZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpKSksIHEgPSBwcm9qZWN0KEUudnAsIC4uLnAucCwgY3csIGNoKSwgdyA9IGVsLm9mZnNldFdpZHRoIC8gMiArIDYsIHggPSBjbGFtcChxWzBdICsgY3gsIGN4ICsgdywgY3ggKyBjdyAtIHcpOyBpZiAoZWwudGV4dENvbnRlbnQgIT09IHAudGV4dCkgZWwudGV4dENvbnRlbnQgPSBwLnRleHQ7IGlmIChlbC5jbGFzc05hbWUgIT09IHAua2luZCkgZWwuY2xhc3NOYW1lID0gcC5raW5kID8/ICcnOyBlbC5oaWRkZW4gPSBxWzFdIDwgMCB8fCBxWzFdID4gY2g7IGVsLnN0eWxlLnRyYW5zZm9ybSA9IGB0cmFuc2xhdGUoJHt4LnRvRml4ZWQoMSl9cHgsICR7cVsxXS50b0ZpeGVkKDEpfXB4KSB0cmFuc2xhdGUoLTUwJSwgLTEwMCUpYDsgfSk7XHJcbiAgZm9yIChsZXQgaSA9IHBpbnMubGVuZ3RoOyBpIDwgcG9vbC5sZW5ndGg7IGkrKykgcG9vbFtpXS5oaWRkZW4gPSB0cnVlO1xyXG4gIGNvbnN0IGEgPSBUMCAtIFMuc2F5QXQsIG9uID0gUy5zYXkgJiYgYSA+IDAgJiYgYSA8IChTLnNheUZvciA/PyA2KSAmJiBvcGVuID4gMTsgaWYgKGJ1YmJsZS5oaWRkZW4gPT09ICEhb24pIGJ1YmJsZS5oaWRkZW4gPSAhb247IGlmIChvbikgeyBpZiAoYnViYmxlLnRleHRDb250ZW50ICE9PSBTLnNheSkgYnViYmxlLnRleHRDb250ZW50ID0gUy5zYXk7IGNvbnN0IHEgPSBwcm9qZWN0KEUudnAsIGJvdC54LCBib3QueSAqIHVwKGJvdC56KSArIDEuNTUsIGJvdC56LCBjdywgY2gpLCBrID0gc3QucGF1c2VkID8gMSA6IGJhY2tPdXQoY2xhbXAoYSAvIDAuMykpLCB3ID0gYnViYmxlLm9mZnNldFdpZHRoOyBjb25zdCBsZWZ0ID0gQk9UW2lkT2YobmVhcildWzBdIDwgMDsgYnViYmxlLmNsYXNzTGlzdC50b2dnbGUoJ2xlZnQnLCBsZWZ0KTsgYnViYmxlLnN0eWxlLnRyYW5zZm9ybSA9IGB0cmFuc2xhdGUoJHtjbGFtcChsZWZ0ID8gcVswXSArIGN4IC0gdyArIDM0IDogcVswXSArIGN4IC0gMzIsIGN4ICsgOCwgY3ggKyBjdyAtIHcgLSA4KS50b0ZpeGVkKDEpfXB4LCAke01hdGgubWF4KHFbMV0gLSAxMCwgYnViYmxlLm9mZnNldEhlaWdodCArIDYyKS50b0ZpeGVkKDEpfXB4KSB0cmFuc2xhdGVZKC0xMDAlKSBzY2FsZSgke2sudG9GaXhlZCgzKX0pYDsgYnViYmxlLnN0eWxlLnRyYW5zZm9ybU9yaWdpbiA9IGxlZnQgPyAnY2FsYygxMDAlIC0gMjhweCkgMTAwJScgOiAnMjhweCAxMDAlJzsgfVxyXG59XHJcblxyXG4vLyAtLS0tLS0tLS0tIHRoaW5ncyB5b3UgY2FuIHByZXNzIG9uIHRoZSBtYXAgaXRzZWxmIC0tLS0tLS0tLS1cclxuY29uc3QgdGlwID0gJCgnI3RpcCcpOyBsZXQgc3BvdHMgPSBbXTtcclxuZnVuY3Rpb24gaG92ZXIobm93KSB7XHJcbiAgbGV0IGJlc3QgPSBudWxsOyBpZiAocHRyLm9uICYmICFwdHIuYmxvY2tlZCAmJiBub3cgLyAxMDAwIC0gcHRyLnNlZW4gPCA4KSB7IGNvbnN0IG5lYXIgPSBNYXRoLnJvdW5kKHN0LnMpOyBpZiAoTWF0aC5hYnMoc3QucyAtIG5lYXIpIDwgMC4wNSkgeyBsZXQgZCA9IDE7IGZvciAoY29uc3QgaCBvZiBzcG90cykgeyBpZiAoaWRPZihuZWFyKSAhPT0gaC5hdCkgY29udGludWU7IGNvbnN0IHcgPSB0eXBlb2YgaC5wID09PSAnZnVuY3Rpb24nID8gaC5wKCkgOiBoLnA7IGlmICghdykgY29udGludWU7IGNvbnN0IHAgPSBwcm9qZWN0KEUudnAsIHdbMF0sIHdbMV0sIHdbMl0gKyBhdChuZWFyKSwgY3csIGNoKSwgayA9IE1hdGguaHlwb3QocFswXSArIGN4IC0gcHRyLngsIHBbMV0gLSBwdHIueSkgLyAoKGguciAqIGNoKSAvIHZpZXcuc3Bhbik7IGlmIChrIDwgZCkgeyBkID0gazsgYmVzdCA9IHsgLi4uaCwgc3g6IHBbMF0gKyBjeCwgc3k6IHBbMV0gfTsgfSB9IH0gfVxyXG4gIGlmIChiZXN0Py5rZXkgIT09IHN0LmhvdD8ua2V5KSB7IHN0LmhvdD8ub3Zlcj8uKGZhbHNlKTsgYmVzdD8ub3Zlcj8uKHRydWUpOyByb290LnN0eWxlLmN1cnNvciA9IGJlc3Q/LnJ1biA/ICdwb2ludGVyJyA6ICcnOyB9IHN0LmhvdCA9IGJlc3Q7XHJcbiAgY29uc3QgdGFnID0gYmVzdD8udGlwID8gYmVzdCA6IG51bGw7IGlmICh0YWcgJiYgdGlwLnRleHRDb250ZW50ICE9PSB0YWcudGlwKSB0aXAudGV4dENvbnRlbnQgPSB0YWcudGlwOyBpZiAodGlwLmNsYXNzTGlzdC5jb250YWlucygnb24nKSAhPT0gISF0YWcpIHRpcC5jbGFzc0xpc3QudG9nZ2xlKCdvbicsICEhdGFnKTtcclxuICBpZiAodGFnKSB0aXAuc3R5bGUudHJhbnNmb3JtID0gYHRyYW5zbGF0ZSgke01hdGgucm91bmQoY2xhbXAodGFnLnN4LCBjeCArIDkwLCBjeCArIGN3IC0gOTApKX1weCwgJHtNYXRoLnJvdW5kKHRhZy5zeSAtICh0YWcuciAqIGNoKSAvIHZpZXcuc3Bhbil9cHgpIHRyYW5zbGF0ZSgtNTAlLCAtMTEwJSlgO1xyXG59XHJcbmNvbnN0IE9GRiA9ICcucGFuZWwsIC5iYXIsIC50cmFpbCwgZm9vdGVyJywgbW92ZSA9IChlKSA9PiB7IHB0ci54ID0gZS5jbGllbnRYOyBwdHIueSA9IGUuY2xpZW50WTsgaWYgKCFwdHIub24pIHsgdHggPSBwdHIueDsgdHkgPSBwdHIueTsgfSBwdHIub24gPSB0cnVlOyBwdHIuc2VlbiA9IHBlcmZvcm1hbmNlLm5vdygpIC8gMTAwMDsgcHRyLmJsb2NrZWQgPSAhIWUudGFyZ2V0LmNsb3Nlc3Q/LihPRkYpOyBwb2tlKCk7IH07XHJcbmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJtb3ZlJywgKGUpID0+IHsgaWYgKGUucG9pbnRlclR5cGUgIT09ICd0b3VjaCcpIG1vdmUoZSk7IGVsc2UgaWYgKGhlcmUgPT09IExBU1QgJiYgZS50YXJnZXQgPT09IGN2KSB7IG1vdmUoZSk7IHB0ci5ibG9ja2VkID0gZmFsc2U7IH0gfSwgeyBwYXNzaXZlOiB0cnVlIH0pOyBhZGRFdmVudExpc3RlbmVyKCdwb2ludGVydXAnLCAoZSkgPT4geyBpZiAoZS5wb2ludGVyVHlwZSA9PT0gJ3RvdWNoJykgcHRyLm9uID0gZmFsc2U7IH0pO1xyXG5yb290LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJsZWF2ZScsICgpID0+IHsgcHRyLm9uID0gZmFsc2U7IGRpcnR5ID0gdHJ1ZTsgfSk7XHJcbmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKGUpID0+IHsgaWYgKCFFIHx8IGUudGFyZ2V0LmNsb3Nlc3QoJy5wYW5lbCwgLmJhciwgLnRyYWlsLCBmb290ZXIsIGEsIGJ1dHRvbiwgaW5wdXQsIHRleHRhcmVhJykpIHJldHVybjsgaWYgKGUucG9pbnRlclR5cGUgPT09ICd0b3VjaCcgfHwgIXB0ci5vbikgeyBwdHIueCA9IGUuY2xpZW50WDsgcHRyLnkgPSBlLmNsaWVudFk7IGNvbnN0IG9uID0gcHRyLm9uLCBzZWVuID0gcHRyLnNlZW47IHB0ci5vbiA9IHRydWU7IHB0ci5ibG9ja2VkID0gZmFsc2U7IHB0ci5zZWVuID0gcGVyZm9ybWFuY2Uubm93KCkgLyAxMDAwOyBob3ZlcihwZXJmb3JtYW5jZS5ub3coKSk7IHB0ci5vbiA9IG9uOyBwdHIuc2VlbiA9IHNlZW47IH0gc3QuaG90Py5ydW4/LigpOyBwb2tlKCk7IH0pO1xyXG5cclxuLy8gLS0tLS0tLS0tLSBjb250cm9scyAtLS0tLS0tLS0tXHJcbmNvbnN0IHBhdXNlID0gJCgnI3BhdXNlJyksIGZpbG1zID0gJCQoJy5maWxtIHZpZGVvJyksIGluVmlldyA9IG5ldyBTZXQoKSwgcm9sbF8gPSAoKSA9PiBmaWxtcy5mb3JFYWNoKCh2KSA9PiB7IGlmIChpblZpZXcuaGFzKHYpICYmICFzdC5wYXVzZWQgJiYgIWRvY3VtZW50LmhpZGRlbikgdi5wbGF5Py4oKS5jYXRjaCgoKSA9PiB7fSk7IGVsc2UgaWYgKCF2LnBhdXNlLmhlbGQpIHYucGF1c2UoKTsgfSk7XHJcbmNvbnN0IHNldFBhdXNlZCA9IChwKSA9PiB7IHN0LnBhdXNlZCA9IHA7IHBhdXNlLmRhdGFzZXQucGF1c2VkID0gcDsgcGF1c2Uuc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgcCA/ICdQbGF5IG1vdGlvbicgOiAnUGF1c2UgbW90aW9uJyk7ICQoJ3NwYW4nLCBwYXVzZSkudGV4dENvbnRlbnQgPSBwID8gJ1BsYXknIDogJ1BhdXNlJzsgZmlsbXMuZm9yRWFjaCgodikgPT4geyB2LmNvbnRyb2xzID0gcDsgfSk7IHJvbGxfKCk7IGRpcnR5ID0gdHJ1ZTsgfTtcclxucGF1c2UuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiBzZXRQYXVzZWQoIXN0LnBhdXNlZCkpOyBjYWxtLmFkZEV2ZW50TGlzdGVuZXIoJ2NoYW5nZScsICgpID0+IHNldFBhdXNlZChjYWxtLm1hdGNoZXMpKTtcclxuaWYgKCdJbnRlcnNlY3Rpb25PYnNlcnZlcicgaW4gd2luZG93KSB7IGNvbnN0IGlvID0gbmV3IEludGVyc2VjdGlvbk9ic2VydmVyKChlcykgPT4geyBlcy5mb3JFYWNoKChlKSA9PiAoZS5pc0ludGVyc2VjdGluZyA/IGluVmlldy5hZGQoZS50YXJnZXQpIDogaW5WaWV3LmRlbGV0ZShlLnRhcmdldCkpKTsgcm9sbF8oKTsgfSwgeyB0aHJlc2hvbGQ6IDAuMzUgfSk7IGZpbG1zLmZvckVhY2goKHYpID0+IGlvLm9ic2VydmUodikpOyB9IGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ3Zpc2liaWxpdHljaGFuZ2UnLCByb2xsXyk7XHJcbiQkKCcuZmlsbSAuYmlnJykuZm9yRWFjaCgoYikgPT4gYi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHsgY29uc3QgdiA9ICQoJ3ZpZGVvJywgYi5jbG9zZXN0KCcuZmlsbScpKTsgKHYucmVxdWVzdEZ1bGxzY3JlZW4gPz8gdi53ZWJraXRFbnRlckZ1bGxzY3JlZW4pPy5jYWxsKHYpPy5jYXRjaD8uKCgpID0+IHt9KTsgdi5wbGF5KCkuY2F0Y2goKCkgPT4ge30pOyB9KSk7IGZpbG1zLmZvckVhY2goKHYpID0+IHYuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiAodi5wYXVzZWQgPyB2LnBsYXkoKSA6IHYucGF1c2UoKSkpKTtcclxuc2V0UGF1c2VkKHN0LnBhdXNlZCk7XHJcbmNvbnN0IHRyYWlsID0gJCgnI3RyYWlsJyksIG1lbnUgPSAkKCcuY2hhcHRlcnMnKSwgb3Blbk1hcCA9IChvKSA9PiB7IHRyYWlsLmNsYXNzTGlzdC50b2dnbGUoJ29wZW4nLCBvKTsgbWVudS5zZXRBdHRyaWJ1dGUoJ2FyaWEtZXhwYW5kZWQnLCBvKTsgfTtcclxubWVudS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IG9wZW5NYXAoIXRyYWlsLmNsYXNzTGlzdC5jb250YWlucygnb3BlbicpKSk7IHRyYWlsLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKGUpID0+IHsgaWYgKGUudGFyZ2V0LmNsb3Nlc3QoJ2EnKSkgeyBvcGVuTWFwKGZhbHNlKTsgZG9jdW1lbnQuYWN0aXZlRWxlbWVudD8uYmx1cj8uKCk7IH0gfSk7IGFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4geyBpZiAoZS5rZXkgPT09ICdFc2NhcGUnICYmIHRyYWlsLmNsYXNzTGlzdC5jb250YWlucygnb3BlbicpKSB7IG9wZW5NYXAoZmFsc2UpOyBtZW51LmZvY3VzKCk7IH0gfSk7XHJcblxyXG4vLyAtLS0tLS0tLS0tIGRlbW9zIC0tLS0tLS0tLS1cclxuY29uc3Qgc2F5ID0gKHRleHQsIHNlYyA9IDYpID0+IHsgUy5zYXkgPSB0ZXh0OyBTLnNheUF0ID0gc3QuY2xvY2s7IFMuc2F5Rm9yID0gc2VjOyB9LCBkZW1vcyA9IGluaXREZW1vcyh7IHN0LCBTLCBzYXksIHJ1Yiwgcm9vbTogKGlkKSA9PiBFPy5yb29tc1tpZF0/LmgsIGhlaWdodDogKGlkLCB4LCB6KSA9PiBoZWlnaHRBdChDSEFQVEVSUy5maW5kSW5kZXgoKGMpID0+IGMuaWQgPT09IGlkKSwgeCwgeiksIHVybDogKGYpID0+IGYgKyAoVkVSU0lPTiA/ICc/dj0nICsgVkVSU0lPTiA6ICcnKSwgd2FrZTogKHNlYykgPT4geyBzdC53YWtlID0gcGVyZm9ybWFuY2Uubm93KCkgKyBzZWMgKiAxMDAwOyBwb2tlKCk7IH0sIGFjdDogKHBvc2UsIHNlYykgPT4geyBzdC5yZWFjdCA9IHsgcG9zZSwgYXQ6IHN0LmNsb2NrLCB1bnRpbDogc3QuY2xvY2sgKyBzZWMgfTsgfSB9KTsgc3BvdHMgPSBkZW1vcy5zcG90cztcclxuXHJcbi8vIC0tLS0tLS0tLS0gcmVtZW1iZXIgdGhlIHBsYWNlLCBzbyByZWxvYWQgYW5kIEJhY2sgcmV0dXJuIHRvIHRoZSBzYW1lIHN0ZXAgLS0tLS0tLS0tLVxyXG5pZiAoJ3Njcm9sbFJlc3RvcmF0aW9uJyBpbiBoaXN0b3J5KSBoaXN0b3J5LnNjcm9sbFJlc3RvcmF0aW9uID0gJ21hbnVhbCc7XHJcbmNvbnN0IG1hcmsgPSAoKSA9PiB7IGNvbnN0IFAgPSBFICYmIHN0b3BzLmxlbmd0aCA/IGxvY2F0ZShzY3JvbGxZKSA6IHsgaTogcmVhZGluZygpLCBxOiAwLjIsIGY6IDAgfTsgdHJ5IHsgaGlzdG9yeS5yZXBsYWNlU3RhdGUoeyAuLi5oaXN0b3J5LnN0YXRlLCBhdDogW1AuaSwgUC5xLCBQLmZdIH0sICcnKTsgfSBjYXRjaCB7IC8qIHByaXZhdGUgbW9kZXMgKi8gfSB9O1xyXG4vLyBsaW5rcyBnbGlkZSBvbmx5IG9uY2UgdGhlIHBhZ2UgaGFzIHNldHRsZWQ6IGEgYnJvd3NlciBzdGlsbCBnbGlkaW5nIHRvICNjaGFwdGVyIHdvdWxkIGNhcnJ5IG9uIHBhc3Qgb3VyIG93biBqdW1wXHJcbmNvbnN0IGdsaWRlID0gKCkgPT4geyBpZiAoZG9jdW1lbnQucmVhZHlTdGF0ZSA9PT0gJ2NvbXBsZXRlJykgc2V0VGltZW91dCgoKSA9PiByb290LmNsYXNzTGlzdC5hZGQoJ2dsaWRlJyksIDYwKTsgZWxzZSBhZGRFdmVudExpc3RlbmVyKCdsb2FkJywgZ2xpZGUsIHsgb25jZTogdHJ1ZSB9KTsgfTtcclxuY29uc3QgZ28gPSAodG8pID0+IHsgaWYgKHRvICYmIEUpIHNjcm9sbFRvKHsgdG9wOiBwbGFjZSh0byksIGJlaGF2aW9yOiAnaW5zdGFudCcgfSk7IGVsc2UgKHRvID8gc2Vjc1t0b1swXV0gOiBhbmNob3IoKSk/LnNjcm9sbEludG9WaWV3KHsgYmVoYXZpb3I6ICdpbnN0YW50JyB9KTsgfTtcclxuLy8gb24gdGhlIG1hcCBhIGxpbmsgbGFuZHMgd2hlcmUgdGhlIGNoYXB0ZXIgaGFzIHNldHRsZWQsIG5vdCBhdCB0aGUgdG9wIG9mIGl0cyBzZWN0aW9uXHJcbmRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKGUpID0+IHsgY29uc3QgYSA9IGUudGFyZ2V0LmNsb3Nlc3Q/LignYVtocmVmXj1cIiNcIl0nKTsgaWYgKCFhKSByZXR1cm47IG1hcmsoKTsgY29uc3QgaSA9IHNlY3MuZmluZEluZGV4KCh4KSA9PiAnIycgKyB4LmlkID09PSBhLmdldEF0dHJpYnV0ZSgnaHJlZicpKTsgaWYgKGkgPCAwIHx8ICFFIHx8ICFzdG9wcy5sZW5ndGggfHwgIXdpZGUubWF0Y2hlcykgcmV0dXJuOyBlLnByZXZlbnREZWZhdWx0KCk7IGhpc3RvcnkucHVzaFN0YXRlKHsgYXQ6IFtpLCAwLjEyLCAwXSB9LCAnJywgJyMnICsgc2Vjc1tpXS5pZCk7IHNjcm9sbFRvKHsgdG9wOiBwbGFjZShbaSwgaSA/IDAuMTIgOiAwLCAwXSksIGJlaGF2aW9yOiBzdC5wYXVzZWQgfHwgTWF0aC5hYnMoaSAtIHN0LnMpID4gMi41ID8gJ2luc3RhbnQnIDogJ3Ntb290aCcgfSk7IHBhbmVsc1tpXS50YWJJbmRleCA9IC0xOyBwYW5lbHNbaV0uZm9jdXMoeyBwcmV2ZW50U2Nyb2xsOiB0cnVlIH0pOyB9LCB0cnVlKTtcclxubGV0IHN0aWxsID0gMDsgYWRkRXZlbnRMaXN0ZW5lcignc2Nyb2xsJywgKCkgPT4geyBjbGVhclRpbWVvdXQoc3RpbGwpOyBzdGlsbCA9IHNldFRpbWVvdXQobWFyaywgMjUwKTsgfSwgeyBwYXNzaXZlOiB0cnVlIH0pOyBhZGRFdmVudExpc3RlbmVyKCdwYWdlaGlkZScsIG1hcmspOyBhZGRFdmVudExpc3RlbmVyKCdwb3BzdGF0ZScsIChlKSA9PiBnbyhlLnN0YXRlPy5hdCkpO1xyXG5cclxuLy8gLS0tLS0tLS0tLSBzdGFydDogd29yZHMgZmlyc3QsIHRoZSBtYXAgd2hlbiBpdCBpcyByZWFkeSwgc3RpbGwgcGljdHVyZXMgaWYgaXQgbmV2ZXIgaXMgLS0tLS0tLS0tLVxyXG5mdW5jdGlvbiBmbGF0KHdoeSkge1xyXG4gIGNvbnN0IHRvID0gcm9vdC5jbGFzc0xpc3QuY29udGFpbnMoJ2xpdmUnKSA/IFtoZXJlLCAwLCAwXSA6IHNjcm9sbFkgPiA0MCA/IG51bGwgOiBoaXN0b3J5LnN0YXRlPy5hdDsgRSA9IG51bGw7IHJvb3QuY2xhc3NMaXN0LnJlbW92ZSgnbGl2ZScpOyByb290LmNsYXNzTGlzdC5hZGQoJ2ZsYXQnKTsgdGlwLmNsYXNzTGlzdC5yZW1vdmUoJ29uJyk7IGJ1YmJsZS5oaWRkZW4gPSB0cnVlOyBwb29sLmZvckVhY2goKHApID0+IHsgcC5oaWRkZW4gPSB0cnVlOyB9KTsgcGFuZWxzLmZvckVhY2goKHAsIGkpID0+IHsgcC5zdHlsZS5tYXJnaW5Ub3AgPSBwLnN0eWxlLm1hcmdpbkJvdHRvbSA9IHNlY3NbaV0uc3R5bGUuaGVpZ2h0ID0gJyc7IH0pOyBpZiAocXVlcnkuaGFzKCdkZWJ1ZycpKSBjb25zb2xlLndhcm4oJ2ZsYXQ6Jywgd2h5KTtcclxuICByb290LmNsYXNzTGlzdC5yZW1vdmUoJ2dsaWRlJyk7IGlmICh0bz8uWzBdIHx8IGFuY2hvcigpKSBnbyh0byk7IGdsaWRlKCk7IHNldEludGVydmFsKCgpID0+IHsgc3QuY2xvY2sgKz0gMC4xOyBjb25zdCBpID0gcmVhZGluZygpOyBzdC5zID0gc3QuaSA9IGk7IGlmIChpICE9PSBoZXJlKSBhcnJpdmUoaSk7IH0sIDEwMCk7XHJcbn1cclxuYXN5bmMgZnVuY3Rpb24gc3RhcnQoKSB7XHJcbiAgaWYgKHF1ZXJ5LmhhcygnZmxhdCcpIHx8IHR5cGVvZiBEZWNvbXByZXNzaW9uU3RyZWFtID09PSAndW5kZWZpbmVkJykgcmV0dXJuIGZsYXQoJ3Vuc3VwcG9ydGVkJyk7XHJcbiAgZHByID0gTWF0aC5taW4oZGV2aWNlUGl4ZWxSYXRpbyB8fCAxLCAyKTsgY3Yud2lkdGggPSBNYXRoLnJvdW5kKChjdi5jbGllbnRXaWR0aCB8fCByb290LmNsaWVudFdpZHRoKSAqIGRwcik7IGN2LmhlaWdodCA9IE1hdGgucm91bmQoKGN2LmNsaWVudEhlaWdodCB8fCBpbm5lckhlaWdodCkgKiBkcHIpOyAvLyB0aGUgcmlnaHQgc2l6ZSBmcm9tIHRoZSBzdGFydCwgc28gbm90aGluZyBoYXMgdG8gYmUgdGhyb3duIGF3YXlcclxuICB0cnkgeyBFID0gY3JlYXRlRW5naW5lKGN2LCBxdWVyeS5oYXMoJ2dsJykpOyB9IGNhdGNoIChlKSB7IGlmIChxdWVyeS5oYXMoJ2RlYnVnJykpIGNvbnNvbGUuZXJyb3IoZSk7IEUgPSBudWxsOyB9IGlmICghRSkgcmV0dXJuIGZsYXQoJ25vIHdlYmdsJyk7XHJcbiAgY3YuYWRkRXZlbnRMaXN0ZW5lcignd2ViZ2xjb250ZXh0bG9zdCcsIChlKSA9PiB7IGUucHJldmVudERlZmF1bHQoKTsgaWYgKEUpIGZsYXQoJ2NvbnRleHQgbG9zdCcpOyB9KTtcclxuICBjb25zdCB2ID0gVkVSU0lPTiA/ICc/dj0nICsgVkVSU0lPTiA6ICcnLCBsb2FkID0gKGkpID0+IEUucm9vbShpZE9mKGkpLCAnYXNzZXRzL3dvcmxkLycsIHYpLCBsZWZ0ID0gQ0hBUFRFUlMubWFwKChjLCBpKSA9PiBpKSwgd2FzQXQgPSBoaXN0b3J5LnN0YXRlPy5hdCwgZmlyc3QgPSB3YXNBdCA/IHdhc0F0WzBdIDogTWF0aC5tYXgoMCwgc2Vjcy5pbmRleE9mKGFuY2hvcigpKSk7XHJcbiAgeyBjb25zdCBkID0gW107IGxldCBwID0gMDsgY29uc3QgdGljayA9ICh0KSA9PiB7IGlmIChwKSBkLnB1c2godCAtIHApOyBwID0gdDsgaWYgKGQubGVuZ3RoIDwgMTQpIHJlcXVlc3RBbmltYXRpb25GcmFtZSh0aWNrKTsgZWxzZSBiZWF0ID0gY2xhbXAoZC5zb3J0KChhLCBiKSA9PiBhIC0gYilbNF0gLyAxMDAwLCAxIC8gMTQ0LCAxIC8gMjkpOyB9OyByZXF1ZXN0QW5pbWF0aW9uRnJhbWUodGljayk7IH0gLy8gdGhlIGRpc3BsYXkncyBvd24gcmh5dGhtLCB0YWtlbiB3aGlsZSBub3RoaW5nIGlzIGJlaW5nIGRyYXduIHlldFxyXG4gIHRyeSB7IGF3YWl0IFByb21pc2UucmFjZShbUHJvbWlzZS5hbGwoW0UucGFydHMoJ2Fzc2V0cy93b3JsZC9wYXJ0cy5iaW4nICsgdiksIGxvYWQoZmlyc3QpLCBkb2N1bWVudC5mb250cy5yZWFkeV0pLCBuZXcgUHJvbWlzZSgoXywgbm8pID0+IHNldFRpbWVvdXQoKCkgPT4gbm8obmV3IEVycm9yKCdzbG93JykpLCAxNTAwMCkpXSk7IH0gY2F0Y2ggKGUpIHsgcmV0dXJuIGZsYXQoZS5tZXNzYWdlKTsgfVxyXG4gIGlmICghRSkgcmV0dXJuOyBsZWZ0LnNwbGljZShmaXJzdCwgMSk7IGNvbnN0IGdvYWwgPSBhbmNob3IoKSwgdG8gPSBzY3JvbGxZID4gNDAgJiYgIWdvYWwgPyBbcmVhZGluZygpLCAwLjIsIDBdIDogd2FzQXQ7IHJvb3QuY2xhc3NMaXN0LmFkZCgnbGl2ZScpOyBtZWFzdXJlKCk7IGlmICh0byB8fCBnb2FsKSBnbyh0byA/PyBbc2Vjcy5pbmRleE9mKGdvYWwpLCAwLjEyLCAwXSk7IHsgY29uc3QgUCA9IGxvY2F0ZShzY3JvbGxZKTsgc3QucyA9IFAuczsgc3QuZyA9IFAuZiA/IG1peChzdG9wKFAuaSwgMSksIHN0b3AoUC5pICsgMSwgMCksIFAuZikgOiBzdG9wKFAuaSwgUC5xKTsgZm9yIChsZXQgaSA9IDE7IGkgPCBQLmk7IGkrKykgbGVhcm5lZC5zZXQoaSwgLTkpOyB9IGlmIChzdC5zIDwgMC4wMiAmJiAhc3QucGF1c2VkKSBvcGVuID0gMDsgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKGZyYW1lKTsgcG9rZSgpOyBnbGlkZSgpO1xyXG4gIC8vIG5ldyBzaXplOiBzYW1lIHN0ZXAsIG5ldyBwYWdlLiBOZXcgd29yZHMgaW4gYSBwYW5lbDogaG9sZCB0aGUgbWFwIHN0aWxsIGFyb3VuZCB0aGVtLlxyXG4gIGxldCB0ID0gMCwgdHVybmVkID0gZmFsc2U7IGNvbnN0IGFnYWluID0gKHdhaXQsIHNpemUpID0+IHsgdHVybmVkIHx8PSBzaXplOyBjbGVhclRpbWVvdXQodCk7IHQgPSBzZXRUaW1lb3V0KCgpID0+IHsgaWYgKCFFKSByZXR1cm47IGNvbnN0IHkwID0gc2Nyb2xsWSwgUCA9IGxvY2F0ZSh5MCksIGEgPSBzdG9wc1tQLmldLmluOyBtZWFzdXJlKCk7IGNvbnN0IGIgPSBzdG9wc1tQLmldLCB5ID0gdHVybmVkIHx8IFAuZiA/IHBsYWNlKFtQLmksIFAucSwgUC5mXSkgOiBjbGFtcCh5MCArIGIuaW4gLSBhLCBiLmluLCBQLmkgPCBMQVNUID8gYi5vdXQgOiBJbmZpbml0eSk7IHR1cm5lZCA9IGZhbHNlOyBpZiAoTWF0aC5hYnMoeSAtIHNjcm9sbFkpID49IDEpIHNjcm9sbFRvKHsgdG9wOiB5LCBiZWhhdmlvcjogJ2luc3RhbnQnIH0pOyBwb2tlKCk7IH0sIHdhaXQpOyB9LCBzdW0gPSAoKSA9PiBwYW5lbHMucmVkdWNlKChhLCBwKSA9PiBhICsgcC5vZmZzZXRIZWlnaHQsIDApO1xyXG4gIGxldCB3MCA9IGlubmVyV2lkdGgsIGgwID0gaW5uZXJIZWlnaHQ7IGFkZEV2ZW50TGlzdGVuZXIoJ3Jlc2l6ZScsICgpID0+IHsgaWYgKCF3aWRlLm1hdGNoZXMgJiYgaW5uZXJXaWR0aCA9PT0gdzAgJiYgTWF0aC5hYnMoaW5uZXJIZWlnaHQgLSBoMCkgPCAxNDApIHJldHVybjsgdzAgPSBpbm5lcldpZHRoOyBoMCA9IGlubmVySGVpZ2h0OyBhZ2FpbigxMjAsIHRydWUpOyB9KTsgbGV0IHdhcyA9IHN1bSgpOyBwYW5lbHMuZm9yRWFjaCgocCkgPT4gbmV3IFJlc2l6ZU9ic2VydmVyKCgpID0+IHsgY29uc3QgbiA9IHN1bSgpOyBpZiAoTWF0aC5hYnMobiAtIHdhcykgPiA2KSB7IHdhcyA9IG47IGFnYWluKDApOyB9IH0pLm9ic2VydmUocCkpO1xyXG4gIGNvbnN0IG1pc3MgPSB7fSwgd29yayA9IGFzeW5jICgpID0+IHsgd2hpbGUgKGxlZnQubGVuZ3RoICYmIEUpIHsgbGVmdC5zb3J0KChhLCBiKSA9PiBNYXRoLmFicyhhIC0gc3QucyAtIDAuNikgLSBNYXRoLmFicyhiIC0gc3QucyAtIDAuNikpOyBjb25zdCBpID0gbGVmdC5zaGlmdCgpOyB0cnkgeyBhd2FpdCBsb2FkKGkpOyBwb2tlKCk7IH0gY2F0Y2ggeyBtaXNzW2ldID0gKG1pc3NbaV0gPz8gMCkgKyAxOyBpZiAobWlzc1tpXSA8IDUpIHsgYXdhaXQgbmV3IFByb21pc2UoKHIpID0+IHNldFRpbWVvdXQociwgMTAwMCAqIG1pc3NbaV0pKTsgbGVmdC5wdXNoKGkpOyB9IH0gfSB9OyBhd2FpdCBQcm9taXNlLmFsbChbd29yaygpLCB3b3JrKCldKTsgcm9vdC5kYXRhc2V0LnJlYWR5ID0gJzEnO1xyXG59XHJcbnN0YXJ0KCk7XHJcbmlmIChxdWVyeS5oYXMoJ2RlYnVnJykpIHdpbmRvdy5tYXAgPSB7IHN0LCBTLCB2aWV3LCBkZW1vcywgbGVhcm5lZCwgZ2V0IEUoKSB7IHJldHVybiBFOyB9LCBnZXQgc3RvcHMoKSB7IHJldHVybiBzdG9wczsgfSwgbG9jYXRlLCBtZWFzdXJlLCBwbGFjZSB9O1xyXG4iXSwKICAibWFwcGluZ3MiOiAiO0FBQ08sSUFBTSxJQUFJO0FBQVYsSUFBZ0IsSUFBSTtBQUFwQixJQUEwQixJQUFJO0FBRTlCLElBQU0sV0FBVztBQUFBLEVBQ3RCLEVBQUUsSUFBSSxRQUFRLE1BQU0sYUFBYSxJQUFJLFdBQVcsS0FBSyxVQUFVO0FBQUEsRUFDL0QsRUFBRSxJQUFJLFNBQVMsTUFBTSxjQUFjLElBQUksV0FBVyxLQUFLLFdBQVcsTUFBTSxPQUFPO0FBQUEsRUFDL0UsRUFBRSxJQUFJLFdBQVcsTUFBTSx5QkFBeUIsSUFBSSxXQUFXLEtBQUssV0FBVyxNQUFNLE9BQU87QUFBQSxFQUM1RixFQUFFLElBQUksU0FBUyxNQUFNLHFCQUFxQixJQUFJLFdBQVcsS0FBSyxXQUFXLE1BQU0sT0FBTztBQUFBLEVBQ3RGLEVBQUUsSUFBSSxTQUFTLE1BQU0sNEJBQTRCLElBQUksV0FBVyxLQUFLLFdBQVcsTUFBTSxRQUFRO0FBQUEsRUFDOUYsRUFBRSxJQUFJLFNBQVMsTUFBTSxzQkFBc0IsSUFBSSxXQUFXLEtBQUssVUFBVTtBQUFBLEVBQ3pFLEVBQUUsSUFBSSxTQUFTLE1BQU0sY0FBYyxJQUFJLFdBQVcsS0FBSyxXQUFXLE1BQU0sT0FBTztBQUFBLEVBQy9FLEVBQUUsSUFBSSxTQUFTLE1BQU0sOEJBQThCLElBQUksV0FBVyxLQUFLLFVBQVU7QUFBQSxFQUNqRixFQUFFLElBQUksVUFBVSxNQUFNLGtCQUFrQixJQUFJLFdBQVcsS0FBSyxXQUFXLE1BQU0sT0FBTztBQUFBLEVBQ3BGLEVBQUUsSUFBSSxTQUFTLE1BQU0sY0FBYyxJQUFJLFdBQVcsS0FBSyxXQUFXLE1BQU0sUUFBUTtBQUFBLEVBQ2hGLEVBQUUsSUFBSSxVQUFVLE1BQU0sNEJBQTRCLElBQUksV0FBVyxLQUFLLFVBQVU7QUFBQSxFQUNoRixFQUFFLElBQUksU0FBUyxNQUFNLGFBQWEsSUFBSSxXQUFXLEtBQUssV0FBVyxNQUFNLE9BQU87QUFBQSxFQUM5RSxFQUFFLElBQUksUUFBUSxNQUFNLDZCQUE2QixJQUFJLFdBQVcsS0FBSyxXQUFXLE1BQU0sUUFBUTtBQUFBLEVBQzlGLEVBQUUsSUFBSSxRQUFRLE1BQU0sdUJBQXVCLElBQUksV0FBVyxLQUFLLFVBQVU7QUFDM0U7QUFDTyxJQUFNLEtBQUssQ0FBQyxNQUFNLENBQUMsSUFBSTs7O0FDbEJ2QixJQUFNLFFBQVEsQ0FBQyxHQUFHLElBQUksR0FBRyxJQUFJLE1BQU8sSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJLElBQUk7QUFDNUQsSUFBTSxNQUFNLENBQUMsR0FBRyxHQUFHLE1BQU0sS0FBSyxJQUFJLEtBQUs7QUFDdkMsSUFBTSxTQUFTLENBQUMsR0FBRyxHQUFHLE1BQU07QUFBRSxRQUFNLElBQUksT0FBTyxJQUFJLE1BQU0sSUFBSSxFQUFFO0FBQUcsU0FBTyxJQUFJLEtBQUssSUFBSSxJQUFJO0FBQUk7QUFDOUYsSUFBTSxPQUFPLENBQUMsR0FBRyxHQUFHLEdBQUcsT0FBTyxJQUFJLEdBQUcsR0FBRyxLQUFLLElBQUksQ0FBQyxJQUFJLEVBQUUsQ0FBQztBQUN6RCxJQUFNLE1BQU0sS0FBSyxLQUFLO0FBQ3RCLElBQU0sVUFBVSxDQUFDLE1BQU07QUFBRSxRQUFNLElBQUksU0FBUyxJQUFJLE1BQU0sQ0FBQyxJQUFJO0FBQUcsU0FBTyxLQUFLLElBQUksS0FBSyxJQUFJLElBQUksSUFBSSxJQUFJLElBQUk7QUFBRztBQUMxRyxJQUFNLFlBQVksQ0FBQyxNQUFNO0FBQUUsTUFBSSxNQUFNLENBQUM7QUFBRyxRQUFNLElBQUksUUFBUSxJQUFJO0FBQU0sU0FBTyxJQUFJLElBQUksSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJLElBQUksSUFBSSxLQUFLLEtBQUssTUFBTSxLQUFLLElBQUksT0FBTyxJQUFJLE1BQU0sSUFBSSxLQUFLLEtBQUssT0FBTyxLQUFLLElBQUksU0FBUyxLQUFLLEtBQUssUUFBUSxLQUFLLElBQUk7QUFBVTtBQUd0TyxTQUFTLElBQUksR0FBRyxHQUFHLEdBQUcsS0FBSyxHQUFHLEtBQUssR0FBRyxLQUFLLEdBQUcsS0FBSyxHQUFHLEtBQUssSUFBSSxLQUFLLElBQUk7QUFDN0UsUUFBTSxJQUFJLEtBQUssSUFBSSxFQUFFLEdBQUcsSUFBSSxLQUFLLElBQUksRUFBRSxHQUFHLElBQUksS0FBSyxJQUFJLEVBQUUsR0FBRyxJQUFJLEtBQUssSUFBSSxFQUFFLEdBQUcsSUFBSSxLQUFLLElBQUksRUFBRSxHQUFHLElBQUksS0FBSyxJQUFJLEVBQUU7QUFDL0csU0FBTyxFQUFFLElBQUksSUFBSSxJQUFJLElBQUksS0FBSyxLQUFLLElBQUksSUFBSSxJQUFJLElBQUksS0FBSyxJQUFJLElBQUksSUFBSSxJQUFJLEdBQUcsSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJLElBQUksQ0FBQyxJQUFJLElBQUksSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJLEtBQUssS0FBSyxJQUFJLElBQUksSUFBSSxJQUFJLEtBQUssSUFBSSxJQUFJLElBQUksSUFBSSxDQUFDO0FBQ2xMO0FBQ08sU0FBUyxJQUFJLEdBQUcsR0FBRztBQUN4QixRQUFNLElBQUksSUFBSSxNQUFNLEVBQUU7QUFDdEIsV0FBUyxJQUFJLEdBQUcsSUFBSSxJQUFJLEtBQUssR0FBRztBQUFFLFVBQU0sSUFBSSxFQUFFLENBQUMsR0FBRyxJQUFJLEVBQUUsSUFBSSxDQUFDLEdBQUcsSUFBSSxFQUFFLElBQUksQ0FBQztBQUFHLGFBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxJQUFLLEdBQUUsSUFBSSxDQUFDLElBQUksSUFBSSxFQUFFLENBQUMsSUFBSSxJQUFJLEVBQUUsSUFBSSxDQUFDLElBQUksSUFBSSxFQUFFLElBQUksQ0FBQyxLQUFLLE1BQU0sSUFBSSxFQUFFLElBQUksQ0FBQyxJQUFJO0FBQUEsRUFBSTtBQUN4TCxTQUFPO0FBQ1Q7QUFHTyxTQUFTLElBQUksR0FBRyxHQUFHLEdBQUc7QUFDM0IsUUFBTSxJQUFJLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxHQUFHLElBQUksRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLEdBQUcsSUFBSSxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsR0FBRyxJQUFJLEtBQUssTUFBTSxHQUFHLEdBQUcsQ0FBQyxLQUFLLE1BQU0sS0FBSyxJQUFJLEdBQUcsS0FBSyxJQUFJLEdBQUcsS0FBSyxJQUFJO0FBQzNILE1BQUksSUFBSSxJQUFJO0FBQUksTUFBSSxLQUFLLElBQUksRUFBRSxJQUFJLE1BQU07QUFBRSxTQUFLO0FBQUksU0FBSztBQUFHLFNBQUssQ0FBQztBQUFBLEVBQUksT0FBTztBQUFFLFNBQUs7QUFBRyxTQUFLO0FBQUcsU0FBSztBQUFBLEVBQUc7QUFDdkcsUUFBTSxJQUFJLEtBQUssS0FBSyxLQUFLLEtBQUssS0FBSztBQUFJLFFBQU0sSUFBSTtBQUFJLFFBQU0sSUFBSTtBQUFJLFFBQU0sSUFBSTtBQUFJLFFBQU0sSUFBSSxLQUFLLE1BQU0sSUFBSSxJQUFJLEVBQUU7QUFBRyxRQUFNO0FBQUcsUUFBTTtBQUFHLFFBQU07QUFDM0ksUUFBTUEsTUFBSyxLQUFLLEtBQUssS0FBSyxJQUFJLEtBQUssS0FBSyxLQUFLLEtBQUssSUFBSSxLQUFLLEtBQUssS0FBSyxLQUFLO0FBQzFFLFNBQU8sQ0FBQyxLQUFLLEdBQUcsR0FBR0EsTUFBSyxHQUFHLEVBQUUsQ0FBQyxHQUFHLEtBQUssR0FBRyxHQUFHLEtBQUssR0FBRyxFQUFFLENBQUMsR0FBRyxLQUFLLEdBQUcsR0FBRyxLQUFLLEdBQUcsRUFBRSxDQUFDLENBQUM7QUFDbkY7QUFFTyxTQUFTLFNBQVMsS0FBS0MsS0FBSSxLQUFLLFFBQVEsSUFBSSxJQUFJLE9BQU8sR0FBRyxNQUFNLEtBQUs7QUFDMUUsTUFBSSxLQUFLLElBQUksQ0FBQyxJQUFJQSxJQUFHLENBQUMsR0FBRyxLQUFLLElBQUksQ0FBQyxJQUFJQSxJQUFHLENBQUMsR0FBRyxLQUFLLElBQUksQ0FBQyxJQUFJQSxJQUFHLENBQUM7QUFBRyxNQUFJLElBQUksS0FBSyxNQUFNLElBQUksSUFBSSxFQUFFO0FBQUcsUUFBTTtBQUFHLFFBQU07QUFBRyxRQUFNO0FBQzNILE1BQUksS0FBSyxJQUFJLEtBQUssQ0FBQztBQUFJLE1BQUksS0FBSyxNQUFNLElBQUksRUFBRTtBQUFHLFFBQU07QUFBRyxRQUFNO0FBQUcsUUFBTSxLQUFLLEtBQUssSUFBSSxLQUFLLEtBQUssS0FBSyxLQUFLLElBQUksS0FBSyxDQUFDLEtBQUs7QUFDeEgsUUFBTSxJQUFJLElBQUksS0FBSyxJQUFJLE1BQU0sQ0FBQyxHQUFHLElBQUksSUFBSSxRQUFRLEtBQUssTUFBTSxTQUFTLE9BQU8sTUFBTSxJQUFLLElBQUksTUFBTSxRQUFTLE9BQU87QUFDakgsUUFBTUMsTUFBSyxFQUFFLEtBQUssSUFBSSxDQUFDLElBQUksS0FBSyxJQUFJLENBQUMsSUFBSUMsTUFBSyxFQUFFLEtBQUssSUFBSSxDQUFDLElBQUksS0FBSyxJQUFJLENBQUMsSUFBSSxLQUFLLElBQUksQ0FBQyxJQUFJLEtBQUssRUFBRSxLQUFLLElBQUksQ0FBQyxJQUFJLEtBQUssSUFBSSxDQUFDLElBQUksS0FBSyxJQUFJLENBQUM7QUFDdkksUUFBTSxJQUFJLElBQUksYUFBYSxFQUFFLEdBQUcsSUFBSSxDQUFDLENBQUMsSUFBSSxHQUFHLElBQUlELEdBQUUsR0FBRyxDQUFDLElBQUksSUFBSSxJQUFJQyxHQUFFLEdBQUcsQ0FBQyxJQUFJLElBQUksSUFBSSxFQUFFLENBQUM7QUFDeEYsV0FBUyxJQUFJLEdBQUcsSUFBSSxHQUFHLEtBQUs7QUFBRSxNQUFFLElBQUksQ0FBQyxJQUFJLElBQUksRUFBRSxDQUFDLEVBQUUsQ0FBQyxJQUFJLEtBQUssRUFBRSxDQUFDLEVBQUUsQ0FBQztBQUFHLE1BQUUsSUFBSSxJQUFJLENBQUMsSUFBSSxJQUFJLEVBQUUsQ0FBQyxFQUFFLENBQUMsSUFBSSxLQUFLLEVBQUUsQ0FBQyxFQUFFLENBQUM7QUFBRyxNQUFFLElBQUksSUFBSSxDQUFDLElBQUksSUFBSSxFQUFFLENBQUMsRUFBRSxDQUFDLEtBQUssTUFBTSxJQUFJLElBQUk7QUFBSSxNQUFFLElBQUksSUFBSSxDQUFDLElBQUksQ0FBQyxFQUFFLENBQUMsRUFBRSxDQUFDO0FBQUEsRUFBRztBQUN6TCxTQUFPO0FBQ1Q7QUFDTyxTQUFTLFFBQVEsSUFBSSxHQUFHLEdBQUcsR0FBRyxHQUFHLEdBQUc7QUFDekMsUUFBTSxJQUFJLEdBQUcsQ0FBQyxJQUFJLElBQUksR0FBRyxDQUFDLElBQUksSUFBSSxHQUFHLEVBQUUsSUFBSSxJQUFJLEdBQUcsRUFBRTtBQUNwRCxTQUFPLEdBQUcsR0FBRyxDQUFDLElBQUksSUFBSSxHQUFHLENBQUMsSUFBSSxJQUFJLEdBQUcsQ0FBQyxJQUFJLElBQUksR0FBRyxFQUFFLEtBQUssSUFBSSxNQUFNLE9BQU8sSUFBSSxPQUFPLEdBQUcsQ0FBQyxJQUFJLElBQUksR0FBRyxDQUFDLElBQUksSUFBSSxHQUFHLENBQUMsSUFBSSxJQUFJLEdBQUcsRUFBRSxLQUFLLElBQUksT0FBTyxHQUFHLENBQUM7QUFDbko7QUFDTyxJQUFNLFNBQVMsQ0FBQyxNQUFNO0FBQUUsUUFBTSxJQUFJLFNBQVMsRUFBRSxNQUFNLENBQUMsR0FBRyxFQUFFO0FBQUcsU0FBTyxDQUFDLEtBQUssSUFBSyxLQUFLLElBQUssS0FBSyxJQUFJLEdBQUcsRUFBRSxJQUFJLENBQUMsTUFBTTtBQUFFLFNBQUs7QUFBSyxXQUFPLEtBQUssVUFBVSxJQUFJLFVBQVUsSUFBSSxTQUFTLFVBQVU7QUFBQSxFQUFLLENBQUM7QUFBRztBQUNqTSxJQUFNLFNBQVMsQ0FBQyxNQUFNO0FBQUUsUUFBTSxJQUFJLFNBQVMsRUFBRSxNQUFNLENBQUMsR0FBRyxFQUFFO0FBQUcsU0FBTyxFQUFFLEtBQUssTUFBTSxNQUFPLEtBQUssSUFBSyxPQUFPLE1BQU0sSUFBSSxPQUFPLEdBQUc7QUFBRztBQUUvSCxTQUFTLE9BQU9DLE1BQUssSUFBSSxJQUFJLEdBQUcsR0FBRyxJQUFJLEdBQUc7QUFDL0MsTUFBSSxLQUFLQSxLQUFJLElBQUksQ0FBQyxJQUFJQSxLQUFJLEdBQUcsQ0FBQyxHQUFHLEtBQUtBLEtBQUksSUFBSSxDQUFDLElBQUlBLEtBQUksR0FBRyxDQUFDLEdBQUcsS0FBS0EsS0FBSSxJQUFJLENBQUMsSUFBSUEsS0FBSSxHQUFHLENBQUM7QUFBRyxNQUFJLElBQUksS0FBSyxNQUFNLElBQUksSUFBSSxFQUFFO0FBQUcsUUFBTTtBQUFHLFFBQU07QUFBRyxRQUFNO0FBQUcsTUFBSSxLQUFLLElBQUksS0FBSyxDQUFDO0FBQUksTUFBSSxLQUFLLE1BQU0sSUFBSSxFQUFFO0FBQUcsUUFBTTtBQUFHLFFBQU07QUFBRyxRQUFNLEtBQUssS0FBSyxJQUFJLEtBQUssS0FBSyxLQUFLLEtBQUssSUFBSSxLQUFLLENBQUMsS0FBSztBQUM5USxRQUFNLElBQUksSUFBSSxLQUFLLElBQUlBLEtBQUksTUFBTSxDQUFDLEdBQUcsS0FBTSxLQUFLLElBQUssSUFBSSxJQUFJQSxLQUFJLE9BQU8sS0FBSyxJQUFJLEtBQUssS0FBSyxJQUFLLEtBQUssSUFBSyxJQUFJQSxLQUFJLE1BQU0sR0FBRyxLQUFLLEtBQUssSUFBSSxLQUFLLElBQUksSUFBSSxLQUFLLEtBQUssSUFBSSxJQUFJLEtBQUssS0FBSyxJQUFJLEtBQUssSUFBSTtBQUFJLE1BQUksS0FBSyxNQUFPLFFBQU87QUFBTSxRQUFNLEtBQUssSUFBSUEsS0FBSSxJQUFJLENBQUMsS0FBSztBQUFJLFNBQU8sQ0FBQ0EsS0FBSSxJQUFJLENBQUMsSUFBSSxLQUFLLEdBQUdBLEtBQUksSUFBSSxDQUFDLElBQUksS0FBSyxDQUFDO0FBQ25UOzs7QUN4Q0EsSUFBTSxPQUFPO0FBQUE7QUFFYixJQUFNLFVBQVU7QUFBQTtBQUFBO0FBQUE7QUFBQSxFQUlkLElBQUk7QUFBQTtBQUVOLElBQU0sT0FBTztBQUFBO0FBRWIsSUFBTSxVQUFVO0FBQUE7QUFBQTtBQUFBLEVBR2QsSUFBSTtBQUFBLEVBQ0osSUFBSTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBV04sSUFBTSxTQUFTO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBYWYsSUFBTSxTQUFTO0FBQUE7QUFBQSxFQUViLElBQUk7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBTU4sSUFBTSxRQUFRO0FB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QUFHLFFBQUksQ0FBQyxFQUFHLE9BQU0sSUFBSSxHQUFJLElBQUksRUFBRSxHQUFHLElBQUksYUFBYSxLQUFLLEVBQUUsR0FBRyxHQUFHLEVBQUUsQ0FBRTtBQUFHLFdBQU87QUFBQSxFQUFHO0FBQzVILFFBQU1DLEtBQUk7QUFBQSxJQUNSO0FBQUEsSUFBSTtBQUFBLElBQU8sSUFBSSxLQUFLO0FBQUUsYUFBTztBQUFBLElBQUk7QUFBQSxJQUFHLE9BQU8sRUFBRSxPQUFPLEdBQUcsTUFBTSxFQUFFO0FBQUEsSUFDL0QsTUFBTSxLQUFLLElBQUksTUFBTSxJQUFJLElBQUk7QUFBRSxZQUFNLENBQUMsR0FBRyxJQUFJLEVBQUUsSUFBSSxNQUFNLFFBQVEsSUFBSSxDQUFDLE9BQU8sR0FBRyxJQUFJLEdBQUcsRUFBRSxPQUFPLENBQUMsRUFBRSxHQUFHLFFBQVEsR0FBRyxJQUFJLEdBQUcsRUFBRSxRQUFRLENBQUMsRUFBRSxHQUFHLFFBQVEsR0FBRyxJQUFJLEdBQUcsRUFBRSxZQUFZLENBQUMsRUFBRSxDQUFDLENBQUMsR0FBRyxJQUFJLEtBQUssQ0FBQyxHQUFHLElBQUksRUFBRSxFQUFFLFFBQVEsS0FBSyxDQUFDLEdBQUcsTUFBTSxDQUFDO0FBQUcsZUFBUyxJQUFJLEdBQUcsSUFBSSxFQUFFLFFBQVEsS0FBSyxHQUFHO0FBQUUsV0FBRyxLQUFLLEVBQUUsQ0FBQyxHQUFHLEVBQUUsSUFBSSxDQUFDLEdBQUcsRUFBRSxJQUFJLENBQUMsQ0FBQztBQUFHLFlBQUksS0FBSyxFQUFFLElBQUksQ0FBQyxHQUFHLEVBQUUsSUFBSSxDQUFDLEdBQUcsRUFBRSxJQUFJLENBQUMsQ0FBQztBQUFBLE1BQUc7QUFBRSxZQUFNLEVBQUUsSUFBSSxFQUFFLEdBQUcsR0FBRyxJQUFJLElBQUksSUFBSSxJQUFJLGFBQWEsRUFBRSxHQUFHLEtBQUssSUFBSSxhQUFhLEdBQUcsRUFBRTtBQUFBLElBQUc7QUFBQSxJQUN6YSxNQUFNLE1BQU0sS0FBSztBQUFFLGNBQVEsS0FBSyxNQUFNLE9BQU8sR0FBRyxDQUFDO0FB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QUFFLFNBQVMsTUFBTSxJQUFJLEVBQUUsT0FBTyxHQUFHRyxNQUFLLENBQUMsRUFBRSxLQUFLLEdBQUcsRUFBRSxLQUFLLEtBQUssQ0FBQztBQUN6SSxTQUFPLEVBQUUsSUFBQUEsS0FBSSxLQUFLLENBQUNBLElBQUcsQ0FBQyxJQUFJLEtBQUssSUFBSSxDQUFDLElBQUksS0FBSyxJQUFJLENBQUMsSUFBSSxHQUFHQSxJQUFHLENBQUMsSUFBSSxLQUFLLElBQUksQ0FBQyxJQUFJLEdBQUdBLElBQUcsQ0FBQyxJQUFJLEtBQUssSUFBSSxDQUFDLElBQUksS0FBSyxJQUFJLENBQUMsSUFBSSxDQUFDLEdBQUcsS0FBSyxLQUFLLElBQUksRUFBRSxNQUFNLEdBQUcsSUFBSSxFQUFFLE1BQU0sRUFBRTtBQUNwSztBQUVPLElBQU0sT0FBTyxDQUFDLEdBQUcsR0FBR0MsUUFBTyxNQUFNO0FBQUUsUUFBTSxJQUFJLEVBQUUsSUFBSSxJQUFJLElBQUksTUFBTSxNQUFNLEVBQUUsSUFBSSxLQUFLLEtBQUssS0FBSyxLQUFLLElBQUksR0FBRyxHQUFHLEdBQUcsT0FBTyxPQUFPLEtBQUssSUFBSSxNQUFNLElBQUksRUFBRTtBQUFHLFNBQU8sRUFBRSxHQUFHQSxRQUFPLElBQUksSUFBSSxLQUFLLElBQUlBLEtBQUksSUFBSSxJQUFJLEdBQUcsTUFBTSxPQUFPLEtBQUssS0FBSyxJQUFJLEVBQUU7QUFBRztBQUN2TyxJQUFNLFFBQVEsQ0FBQyxHQUFHLEdBQUcsUUFBUUEsUUFBTyxHQUFHLE9BQU8sU0FBUyxFQUFFLE1BQU0sQ0FBQyxLQUFLLEdBQUcsR0FBR0EsS0FBSSxFQUFFLEdBQUcsS0FBSyxLQUFLLEVBQUUsSUFBSSxLQUFLLElBQUksR0FBRyxPQUFPQSxRQUFPLElBQUksSUFBSSxHQUFHLEVBQUUsSUFBSSxJQUFJLElBQUksTUFBTSxNQUFNQSxRQUFPLE9BQU8sSUFBSSxDQUFDLElBQUksRUFBRSxJQUFJLElBQUksSUFBSSxNQUFNLFFBQVEsS0FBSyxDQUFDLE1BQU0sTUFBTSxJQUFJLEVBQUU7OztBQ1JyUCxJQUFNLE1BQU0sQ0FBQyxPQUFPLE9BQU8sR0FBRztBQUE5QixJQUFpQyxNQUFNLE9BQU8sU0FBUztBQUNoRCxJQUFNLFlBQVksT0FBTyxTQUFTO0FBR3pDLElBQU0sSUFBSTtBQUFBLEVBQ1IsTUFBTSxFQUFFLEdBQUcsTUFBTSxHQUFHLENBQUMsQ0FBQyxPQUFPLE1BQU0sR0FBRyxHQUFHLENBQUMsTUFBTSxLQUFLLElBQUksQ0FBQyxHQUFHLEdBQUcsQ0FBQyxDQUFDLE9BQU8sT0FBTyxHQUFHLEdBQUcsQ0FBQyxNQUFNLE1BQU0sSUFBSSxDQUFDLEVBQUU7QUFBQSxFQUMxRyxJQUFJLEVBQUUsR0FBRyxNQUFNLEdBQUcsQ0FBQyxDQUFDLE9BQU8sTUFBTSxHQUFHLEdBQUcsQ0FBQyxNQUFNLE1BQU0sR0FBRyxDQUFDLEdBQUcsR0FBRyxDQUFDLENBQUMsT0FBTyxPQUFPLElBQUksR0FBRyxDQUFDLE1BQU0sT0FBTyxJQUFJLENBQUMsRUFBRTtBQUFBLEVBQzFHLE9BQU8sRUFBRSxHQUFHLE1BQU0sR0FBRyxDQUFDLENBQUMsTUFBTSxLQUFLLElBQUksR0FBRyxDQUFDLE1BQU0sTUFBTSxJQUFJLENBQUMsR0FBRyxHQUFHLENBQUMsQ0FBQyxPQUFPLElBQU0sSUFBSSxHQUFHLENBQUMsTUFBTSxPQUFPLEdBQUcsQ0FBQyxFQUFFO0FBQUEsRUFDM0csT0FBTyxFQUFFLEdBQUcsTUFBTSxHQUFHLENBQUMsQ0FBQyxNQUFNLE1BQU0sR0FBRyxHQUFHLENBQUMsTUFBTSxNQUFNLEdBQUcsQ0FBQyxHQUFHLEdBQUcsQ0FBQyxDQUFDLE1BQU0sT0FBTyxJQUFJLEdBQUcsQ0FBQyxNQUFNLE9BQU8sR0FBRyxDQUFDLEVBQUU7QUFBQSxFQUMxRyxPQUFPLEVBQUUsR0FBRyxNQUFNLEdBQUcsQ0FBQyxDQUFDLE9BQU8sTUFBTSxJQUFJLEdBQUcsQ0FBQyxNQUFNLE1BQU0sSUFBSSxDQUFDLEdBQUcsR0FBRyxDQUFDLENBQUMsT0FBTyxNQUFNLElBQUksR0FBRyxDQUFDLE1BQU0sTUFBTSxJQUFJLENBQUMsRUFBRTtBQUFBLEVBQzdHLE9BQU8sRUFBRSxHQUFHLE1BQU0sR0FBRyxDQUFDLENBQUMsTUFBTSxPQUFPLEdBQUcsR0FBRyxDQUFDLEtBQUssS0FBSyxJQUFJLENBQUMsR0FBRyxHQUFHLENBQUMsQ0FBQyxPQUFPLE9BQU8sSUFBSSxHQUFHLENBQUMsTUFBTSxPQUFPLElBQUksQ0FBQyxFQUFFO0FBQUEsRUFDNUcsT0FBTyxFQUFFLEdBQUcsS0FBSyxHQUFHLENBQUMsQ0FBQyxPQUFPLE1BQU0sR0FBRyxHQUFHLENBQUMsR0FBSyxLQUFLLElBQUksQ0FBQyxHQUFHLEdBQUcsQ0FBQyxDQUFDLE9BQU8sT0FBTyxJQUFJLEdBQUcsQ0FBQyxNQUFNLE9BQU8sSUFBSSxDQUFDLEVBQUU7QUFBQSxFQUMzRyxNQUFNLEVBQUUsR0FBRyxNQUFNLEdBQUcsQ0FBQyxDQUFDLE1BQU0sTUFBTSxJQUFJLEdBQUcsQ0FBQyxNQUFNLE1BQU0sR0FBRyxDQUFDLEdBQUcsR0FBRyxDQUFDLENBQUMsT0FBTyxPQUFPLElBQUksR0FBRyxDQUFDLE1BQU0sT0FBTyxJQUFJLENBQUMsRUFBRTtBQUFBLEVBQzVHLFFBQVEsRUFBRSxHQUFHLE1BQU0sR0FBRyxDQUFDLENBQUMsT0FBTyxNQUFNLElBQUksR0FBRyxDQUFDLE1BQU0sTUFBTSxJQUFJLENBQUMsR0FBRyxHQUFHLENBQUMsQ0FBQyxPQUFPLE9BQU8sSUFBSSxHQUFHLENBQUMsTUFBTSxPQUFPLElBQUksQ0FBQyxFQUFFO0FBQUEsRUFDaEgsT0FBTyxFQUFFLEdBQUcsTUFBTSxHQUFHLENBQUMsQ0FBQyxNQUFNLE1BQU0sSUFBSSxHQUFHLENBQUMsTUFBTSxNQUFNLEtBQUssQ0FBQyxHQUFHLEdBQUcsQ0FBQyxDQUFDLE9BQU8sT0FBTyxJQUFJLEdBQUcsQ0FBQyxNQUFNLE9BQU8sSUFBSSxDQUFDLEVBQUU7QUFBQSxFQUMvRyxNQUFNLEVBQUUsR0FBRyxHQUFHLEdBQUcsQ0FBQyxDQUFDLE9BQU8sTUFBTSxJQUFJLEdBQUcsQ0FBQyxNQUFNLE1BQU0sSUFBSSxDQUFDLEdBQUcsR0FBRyxDQUFDLENBQUMsT0FBTyxPQUFPLElBQUksR0FBRyxDQUFDLE1BQU0sT0FBTyxJQUFJLENBQUMsRUFBRTtBQUFBLEVBQzNHLE9BQU8sRUFBRSxHQUFHLEdBQUcsR0FBRyxDQUFDLENBQUMsT0FBTyxNQUFNLEdBQUcsR0FBRyxDQUFDLE1BQU0sTUFBTSxHQUFHLENBQUMsR0FBRyxHQUFHLENBQUMsQ0FBQyxPQUFPLE9BQU8sSUFBSSxHQUFHLENBQUMsTUFBTSxPQUFPLElBQUksQ0FBQyxFQUFFO0FBQUEsRUFDMUcsT0FBTyxFQUFFLEdBQUcsR0FBRyxHQUFHLENBQUMsQ0FBQyxNQUFNLE1BQU0sR0FBRyxHQUFHLENBQUMsS0FBSyxNQUFNLEdBQUcsQ0FBQyxHQUFHLEdBQUcsQ0FBQyxDQUFDLE9BQU8sT0FBTyxJQUFJLEdBQUcsQ0FBQyxNQUFNLE9BQU8sSUFBSSxDQUFDLEVBQUU7QUFDMUc7QUFDQSxJQUFNLEtBQUssQ0FBQyxHQUFHLEdBQUcsTUFBTSxDQUFDLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsQ0FBQyxHQUFHLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsQ0FBQyxHQUFHLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsQ0FBQyxDQUFDO0FBQzVFLElBQU0sUUFBUSxDQUFDLEdBQUcsR0FBRyxNQUFNO0FBQUUsTUFBSSxPQUFPLE1BQU0sV0FBVyxFQUFFLENBQUMsSUFBSTtBQUFHLE1BQUksT0FBTyxNQUFNLFdBQVcsRUFBRSxDQUFDLElBQUk7QUFBRyxTQUFPLEVBQUUsR0FBRyxJQUFJLEVBQUUsR0FBRyxFQUFFLEdBQUcsQ0FBQyxHQUFHLEdBQUcsQ0FBQyxHQUFHLEVBQUUsRUFBRSxDQUFDLEdBQUcsRUFBRSxFQUFFLENBQUMsR0FBRyxDQUFDLEdBQUcsR0FBRyxFQUFFLEVBQUUsQ0FBQyxHQUFHLEVBQUUsRUFBRSxDQUFDLEdBQUcsQ0FBQyxDQUFDLEdBQUcsR0FBRyxDQUFDLEdBQUcsRUFBRSxFQUFFLENBQUMsR0FBRyxFQUFFLEVBQUUsQ0FBQyxHQUFHLENBQUMsR0FBRyxHQUFHLEVBQUUsRUFBRSxDQUFDLEdBQUcsRUFBRSxFQUFFLENBQUMsR0FBRyxDQUFDLENBQUMsRUFBRTtBQUFHO0FBSy9PLElBQU0sU0FBUyxDQUFDLEdBQUcsR0FBRyxNQUFNO0FBQUUsUUFBTSxJQUFJLEtBQUssSUFBSSxDQUFDLEdBQUcsSUFBSSxLQUFLLElBQUksQ0FBQyxHQUFHLEtBQUssQ0FBQyxNQUFNLEtBQUssSUFBSSxHQUFHLENBQUMsSUFBSSxPQUFPO0FBQUcsU0FBTyxFQUFFLEdBQUcsRUFBRSxHQUFHLEdBQUcsQ0FBQyxDQUFDLEVBQUUsRUFBRSxDQUFDLEVBQUUsQ0FBQyxHQUFHLEVBQUUsRUFBRSxDQUFDLEVBQUUsQ0FBQyxHQUFHLEVBQUUsRUFBRSxDQUFDLEVBQUUsQ0FBQyxJQUFJLElBQUksTUFBTSxDQUFDLEdBQUcsQ0FBQyxFQUFFLEVBQUUsQ0FBQyxFQUFFLENBQUMsR0FBRyxFQUFFLEVBQUUsQ0FBQyxFQUFFLENBQUMsR0FBRyxFQUFFLEVBQUUsQ0FBQyxFQUFFLENBQUMsSUFBSSxJQUFJLE1BQU0sQ0FBQyxDQUFDLEdBQUcsR0FBRyxDQUFDLENBQUMsRUFBRSxFQUFFLENBQUMsRUFBRSxDQUFDLEdBQUcsRUFBRSxFQUFFLENBQUMsRUFBRSxDQUFDLElBQUksR0FBRyxDQUFDLEdBQUcsRUFBRSxFQUFFLENBQUMsRUFBRSxDQUFDLElBQUksSUFBSSxNQUFNLENBQUMsR0FBRyxDQUFDLEVBQUUsRUFBRSxDQUFDLEVBQUUsQ0FBQyxHQUFHLEVBQUUsRUFBRSxDQUFDLEVBQUUsQ0FBQyxJQUFJLEdBQUcsQ0FBQyxDQUFDLEdBQUcsRUFBRSxFQUFFLENBQUMsRUFBRSxDQUFDLElBQUksSUFBSSxNQUFNLENBQUMsQ0FBQyxFQUFFO0FBQUc7QUFHdFcsU0FBUyxLQUFLQyxJQUFHLEdBQUcsR0FBRyxHQUFHQyxNQUFLLE1BQU0sR0FBRyxHQUFHLFNBQVMsUUFBUTtBQUMxRCxRQUFNLEtBQUssRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLEdBQUcsS0FBSyxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsR0FBRyxLQUFLLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxHQUFHLElBQUksS0FBSyxNQUFNLElBQUksSUFBSSxFQUFFLEtBQUssTUFBTSxJQUFJLEtBQUssSUFBSSxHQUFHQSxPQUFNLEtBQUssR0FBRyxJQUFJLElBQUk7QUFDdEksUUFBTSxJQUFJLENBQUMsRUFBRSxDQUFDLElBQUksS0FBSyxHQUFHLEVBQUUsQ0FBQyxJQUFJLEtBQUssR0FBRyxFQUFFLENBQUMsSUFBSSxLQUFLLENBQUMsR0FBRyxJQUFJLEtBQUssS0FBSyxLQUFLLElBQUksSUFBSUEsT0FBTUEsT0FBTSxJQUFJLEtBQUssQ0FBQyxDQUFDLElBQUk7QUFDL0csUUFBTSxJQUFJLEVBQUUsRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLEtBQUssSUFBSSxLQUFLLENBQUMsSUFBSSxJQUFJLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxLQUFLLElBQUksS0FBSyxDQUFDLElBQUksSUFBSSxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsS0FBSyxJQUFJLEtBQUssQ0FBQyxJQUFJLENBQUM7QUFDNUcsRUFBQUQsR0FBRSxJQUFJLE9BQU8sSUFBSSxHQUFHLElBQUksR0FBRyxHQUFHLENBQUMsQ0FBQyxHQUFHLENBQUM7QUFBRyxFQUFBQSxHQUFFLElBQUksT0FBTyxJQUFJLEdBQUcsSUFBSSxHQUFHLEdBQUcsSUFBSSxJQUFJLENBQUMsR0FBRyxDQUFDO0FBQUcsRUFBQUEsR0FBRSxJQUFJLFFBQVEsSUFBSSxHQUFHLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsR0FBRyxHQUFHLEdBQUcsQ0FBQyxDQUFDLEdBQUcsQ0FBQztBQUMvSSxFQUFBQSxHQUFFLElBQUksU0FBUyxJQUFJLEdBQUcsSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxHQUFHLE1BQU0sQ0FBQyxDQUFDO0FBQ3pEO0FBR08sU0FBUyxPQUFPQSxJQUFHLEdBQUc7QUFDM0IsUUFBTSxNQUFNLEVBQUUsT0FBTyxTQUFTLElBQUksRUFBRSxHQUFHLElBQUksRUFBRSxRQUFRLElBQUksR0FBRyxJQUFJLE9BQU8sRUFBRSxTQUFTLFdBQVcsRUFBRSxFQUFFLElBQUksSUFBSSxFQUFFLE1BQU0sTUFBTSxLQUFLLElBQUksSUFBSSxHQUFHLElBQUksT0FBTyxLQUFLLE1BQU0sRUFBRTtBQUMvSixRQUFNLElBQUksSUFBSSxFQUFFLE1BQU0sSUFBSSxFQUFFLEdBQUcsRUFBRSxHQUFHLEVBQUUsR0FBRyxHQUFHLEVBQUUsT0FBTyxHQUFJLEVBQUUsU0FBUyxDQUFFLEdBQUcsSUFBSSxHQUFHLEdBQUcsR0FBRyxHQUFHLEdBQUcsRUFBRSxJQUFJLEtBQUssRUFBRSxLQUFLLENBQUMsQ0FBQztBQUNoSCxFQUFBQSxHQUFFLElBQUksS0FBSyxDQUFDO0FBQ1osUUFBTSxPQUFPLENBQUMsR0FBRyxNQUFNLEtBQUssSUFBSSxJQUFJLE1BQU0sSUFBSSxHQUFHLElBQUksSUFBSSxLQUFLLE9BQU8sRUFBRSxJQUFJLFFBQVEsRUFBRSxRQUFRLEtBQUssTUFBTSxJQUFJLEVBQUUsVUFBVTtBQUN4SCxhQUFXLEtBQUssQ0FBQyxHQUFHLENBQUMsR0FBRztBQUN0QixVQUFNLElBQUksSUFBSSxJQUFJLElBQUksSUFBSSxFQUFFLEVBQUUsQ0FBQyxHQUFHLElBQUksRUFBRSxFQUFFLENBQUM7QUFDM0MsU0FBS0EsSUFBRyxHQUFHLENBQUMsT0FBTyxHQUFHLE1BQU0sSUFBSSxHQUFHLENBQUMsRUFBRSxDQUFDLElBQUksS0FBSyxHQUFHLElBQUksR0FBRyxFQUFFLENBQUMsSUFBSSxLQUFLLElBQUksR0FBRyxJQUFJLEdBQUcsRUFBRSxDQUFDLENBQUMsR0FBRyxNQUFNLENBQUMsT0FBTyxHQUFHLE1BQU0sS0FBSyxHQUFHLE9BQU8sR0FBRyxFQUFFLFFBQVEsUUFBUSxDQUFDLEdBQUcsR0FBRyxJQUFJLE9BQU8sS0FBSyxHQUFHLEdBQUcsQ0FBQyxFQUFFLE1BQU0sR0FBRyxDQUFDLENBQUM7QUFDak0sU0FBS0EsSUFBRyxHQUFHLENBQUMsTUFBTSxHQUFHLE1BQU0sSUFBSSxHQUFHLENBQUMsRUFBRSxDQUFDLElBQUksS0FBSyxJQUFJLEdBQUcsSUFBSSxHQUFHLEVBQUUsQ0FBQyxJQUFJLEtBQUssSUFBSSxHQUFHLElBQUksR0FBRyxFQUFFLENBQUMsQ0FBQyxHQUFHLE1BQU0sQ0FBQyxPQUFPLEdBQUcsS0FBSyxHQUFHLEdBQUcsS0FBSyxFQUFFLFFBQVEsS0FBSyxFQUFFLFFBQVEsUUFBUSxDQUFDLEVBQUUsSUFBSSxNQUFNLE1BQU0sR0FBRyxPQUFPLEdBQUcsQ0FBQyxDQUFDO0FBQUEsRUFDcE07QUFDQSxRQUFNRSxLQUFJLEVBQUUsUUFBUSxDQUFDLEdBQUcsQ0FBQyxHQUFHLFFBQVEsQ0FBQyxFQUFFLFNBQVUsSUFBSSxPQUFRLElBQUksUUFBUSxPQUFPLEdBQUcsTUFBTSxLQUFLLEVBQUUsUUFBUSxLQUFLO0FBQzdHLE1BQUksQ0FBQyxFQUFFLE9BQVEsWUFBVyxLQUFLLENBQUMsSUFBSSxDQUFDLEVBQUcsQ0FBQUYsR0FBRSxJQUFJLFNBQVMsSUFBSSxHQUFHLElBQUksUUFBUSxJQUFJLE1BQU1FLEdBQUUsQ0FBQyxHQUFHLElBQUksQ0FBQyxJQUFJLE9BQU8sRUFBRSxRQUFRLFFBQVEsTUFBTUEsR0FBRSxDQUFDLEdBQUcsSUFBSSxDQUFDLElBQUksT0FBTyxPQUFPLEdBQUcsTUFBTSxHQUFHLEdBQUcsUUFBUSxLQUFLLFFBQVEsTUFBTSxPQUFPLElBQUksQ0FBQyxDQUFDO0FBQ3ROLFNBQU87QUFDVDtBQUNPLFNBQVMsTUFBTUYsSUFBRyxHQUFHO0FBQUUsUUFBTSxJQUFJLE9BQU9BLElBQUcsQ0FBQztBQUFHLEVBQUFBLEdBQUUsSUFBSSxFQUFFLE9BQU8sU0FBUyxXQUFXLENBQUM7QUFBRyxTQUFPO0FBQUc7QUFHaEcsU0FBUyxNQUFNQSxJQUFHLEdBQUc7QUFDMUIsUUFBTSxJQUFJLEVBQUUsR0FBRyxJQUFJLEVBQUUsS0FBSyxHQUFHLElBQUksRUFBRSxRQUFRLEdBQUcsSUFBSSxFQUFFLFNBQVMsTUFBTSxFQUFFLEdBQUcsSUFBSSxFQUFFLFNBQVMsV0FBVyxNQUFNLEtBQUssSUFBSSxLQUFLLElBQUksQ0FBQyxDQUFDLElBQUksT0FBTyxLQUFLLElBQUksS0FBSyxJQUFJLElBQUksR0FBRyxJQUFJLFFBQVEsSUFBSSxPQUFPLElBQUk7QUFDM0wsUUFBTSxJQUFJLElBQUksSUFBSSxFQUFFLEdBQUcsRUFBRSxHQUFHLEVBQUUsR0FBRyxHQUFHLEVBQUUsT0FBTyxHQUFHLEdBQUcsRUFBRSxLQUFLLENBQUMsR0FBRyxJQUFJLEdBQUcsT0FBTyxPQUFPLEVBQUUsT0FBTyxNQUFNLEtBQUssSUFBSSxFQUFFLElBQUksSUFBSSxJQUFJLEdBQUcsR0FBRyxHQUFHLEtBQUssSUFBSSxDQUFDLElBQUksT0FBTyxLQUFLLEVBQUUsUUFBUSxFQUFFLENBQUM7QUFDekssYUFBVyxLQUFLLENBQUMsR0FBRyxDQUFDLEdBQUc7QUFBRSxVQUFNLElBQUksSUFBSSxJQUFJLElBQUksSUFBSSxLQUFLLElBQUksSUFBSSxJQUFJLEtBQUssRUFBRSxHQUFHLElBQUksQ0FBQyxPQUFPLEdBQUcsT0FBTyxNQUFNLEtBQUssSUFBSSxHQUFHLEtBQUssSUFBSSxJQUFJLElBQUksS0FBSyxFQUFFLENBQUMsSUFBSSxPQUFPLEdBQUcsSUFBSSxNQUFNLENBQUM7QUFBRyxJQUFBQSxHQUFFLElBQUksT0FBTyxJQUFJLEdBQUcsSUFBSSxDQUFDLE9BQU8sR0FBRyxPQUFPLENBQUMsR0FBRyxHQUFHLElBQUksQ0FBQyxHQUFHLENBQUMsS0FBSyxNQUFNLEtBQUssQ0FBQztBQUFHLElBQUFBLEdBQUUsSUFBSSxTQUFTLElBQUksR0FBRyxJQUFJLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxDQUFDLENBQUMsR0FBRyxDQUFDO0FBQUEsRUFBRztBQUM1UyxFQUFBQSxHQUFFLElBQUksU0FBUyxHQUFHLENBQUM7QUFBRyxNQUFJLEtBQUssR0FBRztBQUFFLFVBQU0sSUFBSyxJQUFJLE1BQU8sR0FBRyxJQUFJLElBQUksT0FBTyxJQUFJLE9BQU8sSUFBSSxNQUFNLEtBQUssSUFBSSxRQUFRLE9BQU87QUFBRyxJQUFBQSxHQUFFLElBQUksVUFBVSxJQUFJLEdBQUcsSUFBSSxHQUFHLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxJQUFJLElBQUksSUFBSSxDQUFDLEdBQUcsQ0FBQyxHQUFHLEdBQUcsQ0FBQyxHQUFHLE1BQU0sQ0FBQztBQUFBLEVBQUc7QUFDOU0sTUFBSSxLQUFLLEVBQUcsQ0FBQUEsR0FBRSxJQUFJLFNBQVMsQ0FBQztBQUFHLE1BQUksS0FBSyxFQUFHLENBQUFBLEdBQUUsSUFBSSxVQUFVLEdBQUcsQ0FBQyxNQUFNLE1BQU0sSUFBSSxDQUFDO0FBQUcsTUFBSSxLQUFLLEVBQUcsQ0FBQUEsR0FBRSxJQUFJLFVBQVUsQ0FBQztBQUFHLE1BQUksS0FBSyxFQUFHLENBQUFBLEdBQUUsSUFBSSxVQUFVLENBQUM7QUFDaEosUUFBTUUsS0FBSSxFQUFFLFFBQVEsQ0FBQyxHQUFHLENBQUMsR0FBRyxLQUFLLElBQUksR0FBRyxJQUFJLEdBQUcsTUFBTSxHQUFHLE9BQU8sT0FBTyxDQUFDLE1BQU1BLEdBQUUsQ0FBQyxHQUFHLElBQUksQ0FBQyxJQUFJLE1BQU0sTUFBTUEsR0FBRSxDQUFDLEdBQUcsSUFBSSxDQUFDLElBQUksTUFBTSxPQUFPLE9BQU8sS0FBSyxJQUFJLElBQUksR0FBRyxJQUFJLElBQUksQ0FBQztBQUFHLEVBQUFGLEdBQUUsSUFBSSxTQUFTLElBQUksQ0FBQztBQUMzTCxNQUFJLEtBQUssR0FBRztBQUFFLFVBQU0sS0FBSyxLQUFLLEVBQUUsU0FBVSxJQUFJLE9BQVEsSUFBSSxRQUFRLE1BQU07QUFBSyxJQUFBQSxHQUFFLElBQUksUUFBUSxJQUFJLElBQUksSUFBSSxHQUFHLE9BQU8sSUFBSSxLQUFLLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxJQUFJLENBQUMsQ0FBQyxDQUFDO0FBQUcsSUFBQUEsR0FBRSxJQUFJLFNBQVMsSUFBSSxJQUFJLElBQUksTUFBTUUsR0FBRSxDQUFDLEdBQUcsSUFBSSxDQUFDLElBQUksT0FBTyxNQUFNLE1BQU1BLEdBQUUsQ0FBQyxHQUFHLElBQUksQ0FBQyxJQUFJLE1BQU0sTUFBTSxHQUFHLEdBQUcsR0FBRyxPQUFPLFFBQVEsSUFBSSxJQUFJLENBQUMsQ0FBQztBQUFBLEVBQUcsTUFBTyxDQUFBRixHQUFFLElBQUksVUFBVSxFQUFFO0FBQy9TLE1BQUksS0FBSyxFQUFHLENBQUFBLEdBQUUsSUFBSSxTQUFTLElBQUksQ0FBQyxHQUFHLEdBQUcsQ0FBQyxHQUFHLE1BQU0sTUFBTSxLQUFLLElBQUksSUFBSSxDQUFDLENBQUM7QUFBRyxNQUFJLEtBQUssR0FBSSxDQUFBQSxHQUFFLElBQUksVUFBVSxJQUFJLElBQUksSUFBSSxHQUFHLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxHQUFHLEtBQUssRUFBRSxRQUFRLEtBQUssTUFBTSxLQUFLLElBQUksSUFBSSxFQUFFLEdBQUcsQ0FBQyxDQUFDLEdBQUcsQ0FBQyxHQUFHLEdBQUcsQ0FBQyxHQUFHLEdBQUc7QUFBRyxNQUFJLEtBQUssR0FBSSxDQUFBQSxHQUFFLElBQUksU0FBUyxFQUFFO0FBQ3RPLE1BQUksS0FBSyxLQUFLLEVBQUUsT0FBUSxZQUFXLEtBQUssQ0FBQyxHQUFHLENBQUMsR0FBRztBQUFFLFVBQU0sSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJLEVBQUUsT0FBTyxDQUFDLEtBQUssQ0FBQyxPQUFPLEdBQUcsT0FBTyxPQUFPLEtBQUssSUFBSSxJQUFJLElBQUksS0FBSyxFQUFFLElBQUksTUFBTSxDQUFDLEdBQUcsSUFBSSxDQUFDLE1BQU0sSUFBSSxFQUFFLENBQUMsSUFBSSxRQUFRLElBQUksTUFBTSxFQUFFLENBQUMsSUFBSSxJQUFJLElBQUk7QUFBRyxJQUFBQSxHQUFFLElBQUksT0FBTyxJQUFJLEdBQUcsSUFBSSxDQUFDLE9BQU8sR0FBRyxNQUFNLENBQUMsR0FBRyxHQUFHLElBQUksQ0FBQyxHQUFHLENBQUMsS0FBSyxNQUFNLEtBQUssQ0FBQztBQUFHLElBQUFBLEdBQUUsSUFBSSxPQUFPLElBQUksR0FBRyxJQUFJLEdBQUcsR0FBRyxJQUFJLENBQUMsR0FBRyxDQUFDLEtBQUssTUFBTSxLQUFLLENBQUM7QUFBRyxJQUFBQSxHQUFFLElBQUksU0FBUyxJQUFJLEdBQUcsSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxHQUFHLEdBQUcsSUFBSSxHQUFHLENBQUMsR0FBRyxDQUFDO0FBQUEsRUFBRztBQUM3WixTQUFPO0FBQ1Q7OztBQzlEQSxJQUFNLE1BQU0sT0FBTyxTQUFTO0FBQTVCLElBQStCRyxPQUFNLE9BQU8sU0FBUztBQUFyRCxJQUF3RCxRQUFRLENBQUMsTUFBTSxNQUFNLElBQUk7QUFFMUUsSUFBTSxJQUFJLEVBQUUsT0FBTyxHQUFHLE1BQU0sQ0FBQyxHQUFHLEtBQUssTUFBTSxPQUFPLElBQUksS0FBSyxNQUFNLE9BQU8sSUFBSSxNQUFNLEdBQUcsUUFBUSxJQUFJLE1BQU0sR0FBRyxLQUFLLEVBQUUsTUFBTSxDQUFDLEdBQUcsT0FBTyxHQUFHLEdBQUcsS0FBSyxNQUFNLE9BQU8sSUFBSSxNQUFNLE1BQU0sUUFBUSxJQUFJLEtBQUssS0FBSyxLQUFLLE9BQU8sTUFBTSxDQUFDLEdBQUcsUUFBUSxHQUFHLE1BQU0sQ0FBQyxHQUFHLEtBQUssTUFBTSxPQUFPLEdBQUc7QUFDdlEsSUFBTSxNQUFNLE9BQU8sWUFBWSxTQUFTLElBQUksQ0FBQyxHQUFHLE1BQU0sQ0FBQyxFQUFFLElBQUksQ0FBQyxDQUFDLENBQUM7QUFFekQsSUFBTSxRQUFRLEVBQUUsT0FBTyxXQUFXLE9BQU8sV0FBVyxPQUFPLFdBQVcsUUFBUSxXQUFXLE9BQU8sV0FBVyxRQUFRLFdBQVcsT0FBTyxXQUFXLE1BQU0sV0FBVyxNQUFNLFVBQVU7QUFFakwsU0FBUyxRQUFRQyxJQUFHLEdBQUc7QUFDNUIsTUFBSSxLQUFLO0FBQUcsUUFBTSxJQUFJO0FBQUEsSUFDcEIsSUFBSSxHQUFHO0FBQUUsV0FBSyxHQUFHLENBQUM7QUFBQSxJQUFHO0FBQUEsSUFBRyxJQUFJLENBQUMsTUFBTSxPQUFPLEdBQUcsSUFBSSxFQUFFO0FBQUEsSUFBRyxLQUFLLENBQUMsR0FBRyxHQUFHLE1BQU0sQ0FBQyxHQUFHLElBQUksRUFBRSxHQUFHLENBQUMsR0FBRyxJQUFJLEVBQUU7QUFBQSxJQUMvRixJQUFJLE1BQU0sR0FBRyxHQUFHLEdBQUcsS0FBSyxHQUFHLEtBQUssR0FBRyxLQUFLLEdBQUcsSUFBSSxHQUFHLEdBQUcsTUFBTTtBQUFFLFlBQU0sSUFBSSxFQUFFLEdBQUcsQ0FBQztBQUFHLFVBQUksSUFBSSxLQUFNO0FBQVEsWUFBTSxJQUFJLE1BQU0sUUFBUSxDQUFDLElBQUksSUFBSSxDQUFDLEdBQUcsR0FBRyxDQUFDO0FBQUcsTUFBQUEsR0FBRSxJQUFJLE1BQU0sSUFBSSxHQUFHLElBQUksR0FBRyxJQUFJLElBQUksSUFBSSxJQUFJLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLElBQUksS0FBSyxJQUFJLEdBQUcsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxDQUFDLEdBQUcsR0FBRyxJQUFJO0FBQUEsSUFBRztBQUFBLElBQzlPLEtBQUssR0FBRyxHQUFHLEdBQUcsR0FBRyxNQUFNO0FBQUUsWUFBTSxJQUFJLEVBQUUsSUFBSSxHQUFHLENBQUMsR0FBRyxJQUFJLEVBQUUsSUFBSSxHQUFHLENBQUM7QUFBRyxNQUFBQSxHQUFFLElBQUksT0FBTyxJQUFJLEdBQUcsR0FBRyxDQUFDLEdBQUcsR0FBRyxJQUFJO0FBQUEsSUFBRztBQUFBLElBQ3RHLEtBQUssR0FBRyxHQUFHLEdBQUcsR0FBRyxHQUFHLElBQUksR0FBRyxPQUFPLEdBQUc7QUFBRSxZQUFNLElBQUksRUFBRSxHQUFHLENBQUM7QUFBRyxVQUFJLElBQUksSUFBSyxDQUFBQSxHQUFFLEtBQUssSUFBSSxHQUFHLElBQUksR0FBRyxJQUFJLElBQUksT0FBTyxHQUFHLEdBQUcsR0FBRyxHQUFHLENBQUMsR0FBRyxHQUFHLEdBQUcsR0FBRyxNQUFNLEdBQUcsSUFBSSxDQUFDO0FBQUEsSUFBRztBQUFBO0FBQUEsSUFDckosTUFBTSxHQUFHLEdBQUcsR0FBRyxHQUFHLElBQUksS0FBSztBQUFFLFlBQU0sSUFBSSxFQUFFLEdBQUcsQ0FBQztBQUFHLE1BQUFBLEdBQUUsS0FBSyxJQUFJLElBQUksSUFBSSxLQUFLLElBQUksSUFBSSxNQUFNLElBQUksSUFBSSxDQUFDLEtBQUssS0FBSyxHQUFHLEdBQUcsR0FBRyxHQUFHLElBQUksS0FBSyxDQUFDLEdBQUcsQ0FBQyxNQUFNLE1BQU0sSUFBSSxHQUFHLEdBQUcsR0FBRyxLQUFLLEdBQUcsSUFBSSxDQUFDO0FBQUEsSUFBRztBQUFBLElBQzVLLElBQUksR0FBRyxHQUFHLEdBQUcsR0FBRyxJQUFJLEtBQUssSUFBSSxLQUFLO0FBQUUsUUFBRSxJQUFJLE9BQU8sR0FBRyxJQUFJLE9BQU8sS0FBSyxJQUFJLEtBQUssSUFBSSxJQUFJLEdBQUcsQ0FBQyxJQUFJLE1BQU0sR0FBRyxHQUFHLEtBQUssR0FBRyxHQUFHLENBQUM7QUFBQSxJQUFHO0FBQUEsSUFDeEgsSUFBSSxHQUFHLEdBQUcsR0FBRyxNQUFNLE9BQU8sSUFBSTtBQUFFLFVBQUksRUFBRSxHQUFHLENBQUMsSUFBSSxJQUFLLEdBQUUsS0FBSyxLQUFLLEVBQUUsR0FBRyxFQUFFLElBQUksR0FBRyxHQUFHLENBQUMsR0FBRyxNQUFNLEtBQUssQ0FBQztBQUFBLElBQUc7QUFBQSxFQUNyRztBQUFHLFNBQU87QUFDWjtBQUNBLElBQU0sUUFBUSxDQUFDLEtBQUssTUFBTTtBQUFFLFFBQU0sSUFBSSxNQUFNLENBQUMsS0FBSyxJQUFJLFNBQVMsSUFBSSxJQUFJLEtBQUssSUFBSSxJQUFJLFNBQVMsR0FBRyxLQUFLLE1BQU0sQ0FBQyxDQUFDLEdBQUcsSUFBSSxJQUFJLENBQUMsR0FBRyxJQUFJLElBQUksSUFBSSxDQUFDLEdBQUcsSUFBSSxJQUFJO0FBQUcsU0FBTyxFQUFFLElBQUksQ0FBQyxHQUFHLE1BQU0sSUFBSSxHQUFHLEVBQUUsQ0FBQyxHQUFHLENBQUMsQ0FBQztBQUFHO0FBQ2hNLElBQU0sT0FBTyxDQUFDLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxJQUFJLE1BQU07QUFBRSxXQUFTLElBQUksR0FBRyxJQUFJLEdBQUcsSUFBSyxHQUFFLElBQUksU0FBUyxJQUFJLEtBQUssSUFBSSxJQUFJLElBQUksSUFBSSxDQUFDLElBQUksUUFBUSxJQUFJLEtBQUssS0FBSyxJQUFJLE1BQU0sSUFBSyxJQUFJLElBQUssTUFBTSxHQUFHLElBQUksR0FBRyxLQUFLLElBQUksSUFBSSxJQUFJLENBQUMsSUFBSSxNQUFNLEtBQUssTUFBTSxPQUFPLEtBQUssSUFBSSxJQUFJLEtBQUssSUFBSSxHQUFHLEtBQUssTUFBTSxJQUFJLE9BQU8sS0FBSyxDQUFDLEdBQUcsTUFBTSxHQUFHLEdBQUcsR0FBRztBQUFHLElBQUUsS0FBSyxHQUFHLElBQUksS0FBSyxHQUFHLE1BQU0sR0FBRyxDQUFDLEdBQUcsTUFBTSxJQUFJLEdBQUcsT0FBTyxPQUFPLEtBQUssSUFBSSxJQUFJLEVBQUUsQ0FBQztBQUFHO0FBQ3pYLElBQU0sUUFBUSxDQUFDLEdBQUcsR0FBR0MsS0FBSSxHQUFHLElBQUksSUFBSSxPQUFPLElBQUksTUFBTTtBQUFFLFdBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLO0FBQUUsVUFBTSxJQUFJLElBQUksT0FBTyxJQUFJLE1BQU0sSUFBSUEsTUFBSyxLQUFLLElBQUksQ0FBQyxJQUFJLEtBQUssSUFBSSxLQUFLLEtBQUssSUFBSSxDQUFDLElBQUksS0FBSyxJQUFJLEtBQUssSUFBSSxJQUFJLElBQUksQ0FBQyxJQUFJLEtBQUssSUFBSSxJQUFJLElBQUksT0FBTyxLQUFLLElBQUksSUFBSSxDQUFDLElBQUksS0FBSyxJQUFJLENBQUMsSUFBSTtBQUFLLGVBQVcsS0FBSyxDQUFDLElBQUksQ0FBQyxFQUFHLEdBQUUsSUFBSSxRQUFRLElBQUksS0FBSyxJQUFJLENBQUMsSUFBSSxHQUFHLElBQUksS0FBSyxJQUFJLENBQUMsSUFBSSxNQUFNLEdBQUcsR0FBRyxLQUFLLElBQUksSUFBSSxJQUFJLEtBQUssS0FBSyxPQUFPLEdBQUcsQ0FBQyxNQUFNLE1BQU0sSUFBSSxHQUFHLENBQUM7QUFBQSxFQUFHO0FBQUU7QUFFclosSUFBTSxPQUFPO0FBQUEsRUFDbEIsS0FBSyxHQUFHLEdBQUc7QUFBRSxTQUFLLEdBQUcsS0FBSyxFQUFFLEVBQUUsS0FBSyxJQUFJLEdBQUcsTUFBTSxFQUFFLEdBQUcsSUFBSTtBQUFHLFVBQU0sR0FBRyxFQUFFLEdBQUcsTUFBTSxLQUFLLElBQUk7QUFBQSxFQUFHO0FBQUEsRUFDNUYsTUFBTSxHQUFHLEdBQUdELElBQUc7QUFDYixVQUFNLElBQUksRUFBRSxHQUFHLE1BQU0sRUFBRTtBQUFLLGFBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLO0FBQUUsWUFBTSxPQUFPLEVBQUUsS0FBSyxFQUFFLEtBQUssQ0FBQyxLQUFLLE1BQU0sSUFBSSxNQUFNLE9BQU8sR0FBRyxHQUFHLE9BQU8sT0FBTztBQUFHLFVBQUksS0FBTSxRQUFPLEVBQUUsS0FBSyxDQUFDO0FBQUcsWUFBTSxJQUFJLENBQUMsTUFBTSxLQUFLLElBQUksRUFBRSxDQUFDLElBQUksS0FBSyxJQUFJLElBQUksTUFBTSxJQUFJLEdBQUcsSUFBSSxLQUFLLElBQUksQ0FBQyxNQUFNLE1BQU0sS0FBSyxFQUFFLENBQUMsR0FBRyxJQUFJLEVBQUUsRUFBRSxHQUFHLENBQUMsR0FBRyxNQUFNLEtBQUssTUFBTSxJQUFJLENBQUMsSUFBSSxHQUFHLElBQUksQ0FBQyxJQUFJLENBQUM7QUFBRyxRQUFFLE1BQU0sR0FBRyxHQUFHLEdBQUcsSUFBSTtBQUFHLFlBQU0sSUFBSSxFQUFFLEdBQUcsQ0FBQztBQUFHLFVBQUksSUFBSSxLQUFNO0FBQVUsWUFBTSxJQUFJLEVBQUUsSUFBSSxHQUFHLEdBQUcsQ0FBQztBQUFHLFlBQU1BLElBQUcsRUFBRSxHQUFHLEVBQUUsQ0FBQyxHQUFHLEdBQUcsRUFBRSxDQUFDLEdBQUcsR0FBRyxFQUFFLENBQUMsR0FBRyxLQUFLLE9BQU8sSUFBSSxNQUFNLE1BQU0sS0FBSyxHQUFHLEdBQUcsS0FBSyxHQUFHLE9BQU8sR0FBRyxNQUFNLElBQUksR0FBRyxHQUFHLE9BQU8sSUFBSSxJQUFJLEdBQUcsT0FBTyxDQUFDLENBQUMsS0FBSyxNQUFNLElBQUksR0FBRyxDQUFDLE1BQU0sS0FBSyxJQUFJLEdBQUcsQ0FBQyxLQUFLLE1BQU0sR0FBRyxDQUFDLEVBQUUsQ0FBQyxHQUFHLE1BQU0sT0FBTyxJQUFJLFVBQVUsQ0FBQyxJQUFJLE1BQU0sRUFBRSxDQUFDO0FBQUcsVUFBSSxPQUFPLEVBQUcsR0FBRSxJQUFJLE9BQU8sSUFBSSxLQUFLLElBQUksR0FBRyxJQUFJLE1BQU0sS0FBSyxJQUFJLEdBQUcsSUFBSSxLQUFLLElBQUksTUFBTSxJQUFJLEtBQUssSUFBSSxHQUFHLElBQUksTUFBTSxLQUFLLElBQUksR0FBRyxJQUFJLEtBQUssR0FBRyxLQUFLLEdBQUcsR0FBRztBQUMzeEIsWUFBTUUsUUFBTyxLQUFLLEtBQU0sSUFBSSxJQUFJLFFBQVFBLFFBQVE7QUFBTSxVQUFJLElBQUksS0FBSyxPQUFPLEtBQUssRUFBRSxNQUFNO0FBQUUsY0FBTSxJQUFJLE1BQU0sS0FBSyxJQUFJLElBQUksS0FBSyxFQUFFLElBQUk7QUFBSyxVQUFFLElBQUksUUFBUSxJQUFJLEdBQUcsSUFBSSxDQUFDLEtBQUssSUFBSSxDQUFDLElBQUksS0FBSyxNQUFNLENBQUMsR0FBRyxJQUFJLEdBQUcsSUFBSSxDQUFDLEdBQUcsQ0FBQyxJQUFJLEtBQUssSUFBSSxJQUFJLE1BQU0sSUFBSSxHQUFHLElBQUksQ0FBQyxLQUFLLElBQUksQ0FBQyxJQUFJLEtBQUssTUFBTSxDQUFDLEdBQUcsR0FBRyxHQUFHLEdBQUcsT0FBT0MsTUFBSyxHQUFHO0FBQUEsTUFBRztBQUFBLElBQUU7QUFDNVMsUUFBSSxFQUFFLEtBQU0sVUFBUyxJQUFJLEdBQUcsSUFBSSxHQUFHLEtBQUs7QUFBRSxZQUFNLEtBQUssSUFBSSxLQUFLO0FBQU0sUUFBRSxJQUFJLFNBQVMsSUFBSSxDQUFDLElBQUksR0FBRyxJQUFJLENBQUMsSUFBSSxPQUFPLE9BQU8sS0FBSyxJQUFJLElBQUksQ0FBQyxLQUFLLEVBQUUsTUFBTSxPQUFPLE9BQU8sSUFBSSxJQUFJLENBQUMsR0FBRyxNQUFNLEdBQUcsR0FBRyxNQUFNLENBQUMsTUFBTSxNQUFNLElBQUksR0FBRyxJQUFJO0FBQUEsSUFBRztBQUFBLEVBQUU7QUFBQSxFQUM1TixRQUFRLEdBQUcsR0FBRztBQUFFLFVBQU0sSUFBSSxDQUFDLEtBQUssS0FBSyxLQUFLLE1BQU0sSUFBSSxFQUFFLFFBQVEsRUFBRSxHQUFHLEdBQUcsSUFBSSxFQUFFLElBQUksRUFBRTtBQUFPLFFBQUksS0FBSyxLQUFLLElBQUksR0FBRztBQUFFLFlBQU0sSUFBSSxLQUFPLElBQUksTUFBTSxJQUFJLEVBQUUsRUFBRSxHQUFHLE1BQU0sSUFBSTtBQUFNLFFBQUUsSUFBSSxHQUFHLEdBQUcsUUFBUSxHQUFHLEdBQUc7QUFBRyxRQUFFLEtBQUssR0FBRyxJQUFJLEtBQUssT0FBTyxLQUFLLENBQUMsR0FBRyxLQUFLLEdBQUcsR0FBRyxNQUFNLE9BQU8sR0FBRyxLQUFLLENBQUMsQ0FBQztBQUFBLElBQUc7QUFBRSxNQUFFLEtBQUssT0FBTyxNQUFNLE1BQU0sS0FBSyxDQUFDLEtBQUssS0FBSyxJQUFJLEdBQUcsT0FBTyxPQUFPLEtBQUssSUFBSSxFQUFFLElBQUksR0FBRyxDQUFDO0FBQUcsVUFBTSxHQUFHLEVBQUUsR0FBRyxLQUFLLEtBQUssS0FBSyxDQUFDLEtBQUssTUFBTSxJQUFJLENBQUM7QUFBQSxFQUFHO0FBQUEsRUFDblosTUFBTSxHQUFHLEdBQUc7QUFDVixVQUFNLElBQUksRUFBRTtBQUFLLFFBQUksR0FBRztBQUFFLFlBQU0sSUFBSSxFQUFFLEVBQUUsRUFBRSxHQUFHLEVBQUUsQ0FBQyxHQUFHLEtBQUssRUFBRSxLQUFLLEtBQUssSUFBSSxFQUFFLElBQUksRUFBRSxJQUFJLE9BQU8sS0FBSyxJQUFJLEVBQUUsSUFBSSxFQUFFLElBQUksS0FBSyxLQUFLLEVBQUUsS0FBSyxLQUFLLElBQUksRUFBRSxJQUFJLEVBQUUsSUFBSSxNQUFNLEtBQUssRUFBRSxFQUFFLElBQUksRUFBRTtBQUFHLFFBQUUsSUFBSSxRQUFRLElBQUksS0FBSyxNQUFNLElBQUksR0FBRyxHQUFHLEdBQUcsTUFBTSxDQUFDLE1BQU0sS0FBSyxJQUFJLENBQUM7QUFBRyxRQUFFLElBQUksT0FBTyxFQUFFLEdBQUcsSUFBSSxNQUFNLEVBQUUsR0FBRyxHQUFHLEtBQUssR0FBRyxNQUFNLEdBQUc7QUFBRyxRQUFFLE1BQU0sRUFBRSxHQUFHLEdBQUcsRUFBRSxHQUFHLE1BQU0sSUFBSTtBQUFBLElBQUc7QUFBRSxNQUFFLEtBQUssS0FBSyxLQUFLLE9BQU8sS0FBSyxDQUFDLEdBQUcsS0FBSyxHQUFHLEdBQUcsT0FBTyxPQUFPLEtBQUssSUFBSSxFQUFFLElBQUksQ0FBQyxDQUFDO0FBQUEsRUFBRztBQUFBLEVBQzlaLE1BQU0sR0FBRyxHQUFHO0FBQUUsVUFBTUMsS0FBSSxFQUFFLE9BQU8sU0FBUyxDQUFDO0FBQUcsSUFBQUEsR0FBRSxRQUFRLENBQUMsR0FBRyxNQUFNLEVBQUUsS0FBSyxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxNQUFNLENBQUMsR0FBRyxLQUFLLEdBQUcsR0FBRyxPQUFPLE9BQU8sS0FBSyxJQUFJLEVBQUUsSUFBSSxNQUFNLElBQUksR0FBRyxDQUFDLENBQUM7QUFBRyxVQUFNLE1BQU0sRUFBRSxLQUFLLElBQUksRUFBRSxJQUFJLEVBQUU7QUFBTyxRQUFJLE9BQU9BLEdBQUUsUUFBUTtBQUFFLFlBQU0sTUFBTUEsR0FBRSxJQUFJLEtBQUssQ0FBQyxDQUFDO0FBQUcsVUFBSSxLQUFLLE1BQU0sQ0FBQyxFQUFFLFFBQVEsQ0FBQyxHQUFHLE1BQU07QUFBRSxjQUFNLElBQUksT0FBTyxJQUFJLElBQUksUUFBUSxJQUFJO0FBQUcsWUFBSSxLQUFLLEVBQUc7QUFBUSxjQUFNLElBQUlBLEdBQUUsQ0FBQyxFQUFFLElBQUksQ0FBQyxHQUFHLE1BQU0sSUFBSSxJQUFJLENBQUMsR0FBRyxHQUFHLENBQUMsQ0FBQztBQUFHLFVBQUUsS0FBSyxLQUFLLEdBQUcsT0FBTyxDQUFDLEdBQUcsTUFBTSxHQUFHLEdBQUcsR0FBRztBQUFHLFlBQUksS0FBSyxHQUFHO0FBQUUsWUFBRSxJQUFJLFFBQVEsR0FBR0EsR0FBRSxDQUFDLEdBQUcsR0FBRyxHQUFHLEdBQUcsS0FBSyxDQUFDLEdBQUcsTUFBTSxJQUFJLEdBQUcsR0FBRztBQUFHLFlBQUUsSUFBSUEsR0FBRSxDQUFDLEVBQUUsQ0FBQyxHQUFHQSxHQUFFLENBQUMsRUFBRSxDQUFDLElBQUksTUFBTUEsR0FBRSxDQUFDLEVBQUUsQ0FBQyxHQUFHLElBQUksTUFBTSxJQUFJLENBQUMsQ0FBQztBQUFBLFFBQUc7QUFBQSxNQUFFLENBQUM7QUFBRyxRQUFFLElBQUksUUFBUSxHQUFHLEtBQUssR0FBRyxLQUFLLElBQUksRUFBRSxDQUFDLElBQUksS0FBSyxHQUFHLE9BQU8sUUFBUSxNQUFNLElBQUksR0FBRyxDQUFDLEdBQUcsQ0FBQyxHQUFHLE1BQU0sSUFBSSxHQUFHLEdBQUc7QUFBRyxRQUFFLElBQUksSUFBSSxDQUFDLEdBQUcsSUFBSSxDQUFDLElBQUksS0FBSyxJQUFJLENBQUMsR0FBRyxJQUFJLE1BQU0sQ0FBQyxHQUFHLE1BQU07QUFBQSxJQUFHO0FBQUEsRUFBRTtBQUFBLEVBQ3Z1QixNQUFNLEdBQUcsR0FBRztBQUFFLFVBQU0sSUFBSSxFQUFFLE9BQU87QUFBTSxRQUFJLENBQUMsRUFBRztBQUFRLFVBQU0sSUFBSSxDQUFDLFdBQVcsV0FBVyxXQUFXLFdBQVcsU0FBUyxHQUFHLElBQUksRUFBRSxNQUFNLElBQUksT0FBTyxFQUFFLElBQUksRUFBRSxVQUFVLEdBQUcsR0FBRyxJQUFJLE9BQU8sR0FBRyxJQUFJLEtBQUssQ0FBQyxDQUFDLEVBQUUsSUFBSSxDQUFDLEdBQUcsTUFBTSxJQUFJLEdBQUcsT0FBTyxFQUFFLElBQUksQ0FBQyxDQUFDLEVBQUUsQ0FBQyxHQUFHLENBQUMsQ0FBQztBQUFHLE1BQUUsTUFBTSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsSUFBSSxNQUFNLEVBQUUsQ0FBQyxHQUFHLEtBQUssSUFBSTtBQUFHLE1BQUUsSUFBSSxRQUFRLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxJQUFJLE9BQU8sS0FBSyxJQUFJLEVBQUUsSUFBSSxHQUFHLEdBQUcsRUFBRSxDQUFDLEdBQUcsR0FBRyxRQUFRLE9BQU8sS0FBSyxJQUFJLEVBQUUsSUFBSSxHQUFHLEdBQUcsTUFBTSxNQUFNLENBQUM7QUFBQSxFQUFHO0FBQUEsRUFDcFosTUFBTSxHQUFHLEdBQUc7QUFBRSxVQUFNLElBQUksRUFBRSxPQUFPLFNBQVMsQ0FBQyxHQUFHLElBQUksRUFBRSxFQUFFLElBQUk7QUFBRyxRQUFJLEtBQUssRUFBRSxNQUFNO0FBQUUsUUFBRSxJQUFJLEVBQUUsQ0FBQyxJQUFJLE1BQU0sRUFBRSxDQUFDLElBQUksS0FBSyxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUM7QUFBRyxRQUFFLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLElBQUksTUFBTSxFQUFFLENBQUMsR0FBRyxFQUFFLFdBQVcsRUFBRSxJQUFJLEtBQUssSUFBSSxNQUFNO0FBQUEsSUFBRztBQUFFLFVBQU0sR0FBRyxFQUFFLEdBQUcsS0FBSyxLQUFLLElBQUksQ0FBQyxNQUFNLEtBQUssSUFBSSxDQUFDO0FBQUEsRUFBRztBQUFBLEVBQ2pQLE1BQU0sR0FBRyxHQUFHO0FBQUUsVUFBTSxJQUFJLEVBQUUsT0FBTyxTQUFTLENBQUMsR0FBRyxJQUFJLENBQUMsV0FBVyxXQUFXLFdBQVcsV0FBVyxTQUFTO0FBQUcsUUFBSSxFQUFFLE9BQVEsVUFBUyxJQUFJLEdBQUcsSUFBSSxJQUFJLEtBQUs7QUFBRSxZQUFNLEtBQUssRUFBRSxJQUFJLFFBQVEsSUFBSSxNQUFNLEdBQUcsSUFBSSxNQUFNLEdBQUcsQ0FBQyxHQUFHLElBQUksTUFBTSxHQUFHLEtBQUssSUFBSSxHQUFHLElBQUksSUFBSSxDQUFDLEdBQUcsSUFBSSxPQUFPLEdBQUcsTUFBTSxDQUFDLElBQUksT0FBTyxHQUFHLE1BQU0sQ0FBQztBQUFHLFFBQUUsSUFBSSxRQUFRLEVBQUUsQ0FBQyxJQUFJLEtBQUssSUFBSSxJQUFJLENBQUMsSUFBSSxNQUFNLElBQUksSUFBSSxPQUFPLE9BQU8sS0FBSyxJQUFJLEVBQUUsSUFBSSxJQUFJLENBQUMsR0FBRyxFQUFFLENBQUMsSUFBSSxLQUFLLElBQUksSUFBSSxDQUFDLElBQUksTUFBTSxLQUFLLElBQUksRUFBRSxJQUFJLE1BQU0sQ0FBQyxJQUFJLE1BQU0sQ0FBQyxLQUFLLE1BQU0sRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLENBQUMsR0FBRyxLQUFLLElBQUksRUFBRSxJQUFJLE1BQU0sQ0FBQyxJQUFJLE1BQU0sT0FBTyxHQUFHLE9BQU8sRUFBRSxJQUFJLENBQUMsQ0FBQyxDQUFDO0FBQUEsSUFBRztBQUFFLGVBQVcsQ0FBQyxHQUFHLEdBQUcsR0FBRyxDQUFDLEtBQUssRUFBRSxPQUFPLFVBQVUsQ0FBQyxFQUFHLEdBQUUsSUFBSSxRQUFRLEdBQUcsSUFBSSxNQUFNLEdBQUcsQ0FBQyxFQUFFLElBQUksS0FBSyxHQUFHLEdBQUcsSUFBSTtBQUFHLFVBQU0sR0FBRyxFQUFFLEdBQUcsTUFBTSxLQUFLLEVBQUU7QUFBQSxFQUFHO0FBQUEsRUFDdnFCLE9BQU8sR0FBRyxHQUFHO0FBQ1gsVUFBTSxPQUFPLEtBQUssSUFBSSxFQUFFLE9BQU8sRUFBRSxPQUFPLEdBQUcsSUFBSSxLQUFLLE1BQU0sSUFBSSxJQUFJLEdBQUcsSUFBSyxJQUFJLE9BQVEsTUFBTSxPQUFPLEtBQUssR0FBRyxJQUFJLENBQUMsSUFBSSxLQUFLLElBQUksQ0FBQyxHQUFHLElBQUksSUFBSSxRQUFRLElBQUksTUFBTSxPQUFPLE9BQU8sS0FBSyxLQUFNLENBQUMsSUFBSSxPQUFPLE1BQU8sS0FBSyxFQUFFLElBQUksT0FBTyxPQUFPO0FBQU0sUUFBSSxFQUFFLEtBQU0sR0FBRSxJQUFJLFVBQVUsTUFBTSxJQUFJLEtBQUssSUFBSSxLQUFLLElBQUksSUFBSSxFQUFFLENBQUMsSUFBSSxLQUFLLEdBQUcsR0FBRyxLQUFLLEdBQUcsT0FBTyxPQUFPLEdBQUcsTUFBTSxDQUFDLElBQUksT0FBTyxHQUFHLE1BQU0sQ0FBQyxHQUFHLEtBQUs7QUFDalgsVUFBTUEsS0FBSSxFQUFFLE9BQU8sT0FBTyxDQUFDLEdBQUcsSUFBSSxNQUFNLEtBQUssT0FBTyxJQUFJO0FBQUcsYUFBUyxJQUFJLEdBQUcsSUFBSUEsR0FBRSxRQUFRLElBQUssS0FBSSxJQUFJLE1BQU0sRUFBRyxHQUFFLElBQUksUUFBUUEsR0FBRSxDQUFDLEVBQUUsQ0FBQyxHQUFHQSxHQUFFLENBQUMsRUFBRSxDQUFDLElBQUksTUFBTUEsR0FBRSxDQUFDLEVBQUUsQ0FBQyxHQUFHLEdBQUcsS0FBSyxHQUFHLENBQUMsTUFBTSxNQUFNLElBQUksR0FBRyxDQUFDLE1BQU0sS0FBSyxJQUFJLENBQUM7QUFBRyxRQUFJQSxHQUFFLFVBQVUsRUFBRSxNQUFNO0FBQUUsWUFBTSxJQUFJLE1BQU1BLElBQUcsT0FBTyxJQUFJLElBQUk7QUFBRyxRQUFFLElBQUksVUFBVSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsSUFBSSxPQUFPLEtBQUssSUFBSSxLQUFLLElBQUksRUFBRSxJQUFJLENBQUMsQ0FBQyxJQUFJLE1BQU0sRUFBRSxDQUFDLEdBQUcsR0FBRyxLQUFLLEdBQUcsS0FBSyxDQUFDLEtBQUssTUFBTSxHQUFHLENBQUM7QUFBRyxRQUFFLElBQUksRUFBRSxDQUFDLElBQUksS0FBSyxFQUFFLENBQUMsSUFBSSxNQUFNLEVBQUUsQ0FBQyxHQUFHLGFBQWEsSUFBSSxLQUFLLFFBQVEsQ0FBQyxDQUFDLFNBQVM7QUFBRyxRQUFFLElBQUksS0FBSyxPQUFPLEtBQUssTUFBTSxXQUFXLENBQUMsY0FBYyxNQUFNO0FBQUEsSUFBRztBQUFBLEVBQUU7QUFBQSxFQUN2aEIsTUFBTSxHQUFHLEdBQUc7QUFBRSxVQUFNLElBQUksRUFBRSxPQUFPO0FBQU8sUUFBSSxDQUFDLEVBQUc7QUFBUSxVQUFNLENBQUMsR0FBRyxDQUFDLElBQUksR0FBRyxNQUFNLENBQUMsTUFBTSxDQUFDLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsQ0FBQyxHQUFHLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsQ0FBQyxJQUFJLE9BQU8sS0FBSyxJQUFJLElBQUksS0FBSyxFQUFFLEdBQUcsSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxDQUFDLENBQUMsR0FBR0EsS0FBSSxFQUFFO0FBQUssSUFBQUEsR0FBRSxPQUFPQSxHQUFFLEtBQUssT0FBTyxDQUFDLE1BQU0sRUFBRSxJQUFJLEVBQUUsSUFBSSxHQUFHO0FBQzFPLGVBQVcsS0FBS0EsR0FBRSxNQUFNO0FBQUUsWUFBTSxLQUFLLEVBQUUsSUFBSSxFQUFFLEtBQUs7QUFBSyxVQUFJLElBQUksRUFBRztBQUFVLFVBQUksSUFBSSxHQUFHO0FBQUUsY0FBTSxJQUFJLElBQUksQ0FBQztBQUFHLFVBQUUsSUFBSSxXQUFXLEdBQUcsR0FBRyxHQUFHLE1BQU0sS0FBSyxJQUFJLEVBQUUsSUFBSSxJQUFJLEVBQUUsQ0FBQyxJQUFJLE1BQU0sS0FBSyxLQUFLO0FBQUcsVUFBRSxJQUFJLFVBQVUsRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLElBQUksTUFBTSxFQUFFLENBQUMsR0FBRyxHQUFHLE1BQU0sR0FBRyxLQUFLLEtBQUs7QUFBQSxNQUFHLE9BQU87QUFBRSxjQUFNLElBQUksT0FBTyxJQUFJLEtBQUssR0FBRyxHQUFHLElBQUksSUFBSSxDQUFDO0FBQUcsWUFBSSxFQUFFLElBQUssR0FBRSxJQUFJLFVBQVUsRUFBRSxDQUFDLElBQUksTUFBTSxJQUFJLEdBQUssRUFBRSxDQUFDLElBQUksTUFBTSxNQUFNLElBQUksTUFBTSxJQUFJLEdBQUcsRUFBRSxDQUFDLElBQUksTUFBTSxJQUFJLEtBQUssSUFBSSxHQUFHLElBQUksR0FBRyxHQUFHLEtBQUssQ0FBQyxNQUFNLE1BQU0sSUFBSSxDQUFDO0FBQUEsWUFBUSxHQUFFLElBQUksVUFBVSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsSUFBSSxNQUFNLFFBQVEsQ0FBQyxJQUFJLE1BQU0sRUFBRSxDQUFDLEdBQUcsR0FBRyxFQUFFLElBQUksS0FBSyxHQUFHLEtBQUssQ0FBQyxHQUFHLE1BQU0sSUFBSSxHQUFHLElBQUk7QUFBQSxNQUFHO0FBQUEsSUFBRTtBQUN0akIsUUFBSSxFQUFFLFFBQVFBLEdBQUUsVUFBVyxHQUFFLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLElBQUksTUFBTSxFQUFFLENBQUMsR0FBR0EsR0FBRSxVQUFVLENBQUMsR0FBR0EsR0FBRSxVQUFVLENBQUMsQ0FBQztBQUFHLFVBQU0sT0FBTyxJQUFJLE1BQU0sT0FBTyxLQUFLLElBQUksRUFBRSxJQUFJLEdBQUcsQ0FBQztBQUFHLFFBQUksQ0FBQ0EsR0FBRSxLQUFLLE9BQVEsR0FBRSxJQUFJLFdBQVcsR0FBRyxNQUFNLEdBQUcsTUFBTSxLQUFLLElBQUksRUFBRSxJQUFJLEdBQUcsSUFBSSxNQUFNLEtBQUssS0FBSztBQUM1TyxVQUFNLElBQUksRUFBRSxJQUFJQSxHQUFFO0FBQU8sUUFBSSxLQUFLLEtBQUssSUFBSSxLQUFLO0FBQUUsWUFBTSxJQUFJLElBQUksT0FBTyxJQUFJLElBQUksT0FBTyxPQUFPLElBQUksT0FBTyxNQUFNLEtBQUssSUFBSSxRQUFRO0FBQU0sUUFBRSxJQUFJLFFBQVEsSUFBTSxLQUFLLE1BQU0sR0FBRyxLQUFLLE1BQU0sQ0FBQyxLQUFLLEtBQUssQ0FBQyxHQUFHLENBQUMsR0FBRyxNQUFNLElBQUksR0FBRyxNQUFNLENBQUM7QUFBRyxRQUFFLEtBQUssSUFBTSxLQUFLLE1BQU0sS0FBSyxDQUFDLE1BQU0sS0FBSyxDQUFDLEdBQUcsT0FBTyxDQUFDO0FBQUEsSUFBRztBQUFBLEVBQUU7QUFBQSxFQUN4UixPQUFPLEdBQUcsR0FBRztBQUFFLFVBQU0sSUFBSSxFQUFFLE9BQU8sUUFBUSxDQUFDLEdBQUcsSUFBSSxFQUFFLEtBQUssSUFBSSxFQUFFLElBQUksRUFBRTtBQUFPLFFBQUksQ0FBQyxLQUFLLENBQUMsRUFBRSxPQUFRO0FBQVEsUUFBSSxPQUFPLENBQUMsRUFBRSxJQUFJLENBQUMsR0FBRyxFQUFFLElBQUksQ0FBQyxJQUFJLEtBQUssRUFBRSxJQUFJLENBQUMsQ0FBQztBQUFHLE1BQUUsS0FBSyxRQUFRLENBQUMsR0FBRyxNQUFNO0FBQUUsWUFBTSxLQUFLLEVBQUUsSUFBSSxFQUFFLE1BQU0sR0FBRyxJQUFJLE9BQU8sSUFBSSxJQUFJLFFBQVEsSUFBSTtBQUFHLFVBQUksS0FBSyxFQUFHO0FBQVEsWUFBTUMsS0FBSTtBQUFHLGVBQVMsSUFBSSxHQUFHLElBQUlBLEtBQUksR0FBRyxLQUFLO0FBQUUsY0FBTSxLQUFLLElBQUksT0FBT0EsSUFBRyxJQUFJLElBQUk7QUFBTSxjQUFNLElBQUksQ0FBQyxNQUFNLENBQUMsSUFBSSxLQUFLLENBQUMsR0FBRyxHQUFHLENBQUMsR0FBRyxDQUFDLEdBQUcsS0FBSyxJQUFJLElBQUksS0FBSyxDQUFDLEdBQUcsR0FBRyxDQUFDLElBQUksTUFBTSxDQUFDLEdBQUcsQ0FBQyxJQUFJLEtBQUssSUFBSSxJQUFJLEtBQUssRUFBRSxJQUFJLEtBQUssSUFBSSxLQUFLLENBQUMsR0FBRyxHQUFHLENBQUMsR0FBRyxDQUFDLENBQUM7QUFBRyxVQUFFLEtBQUssRUFBRSxJQUFJLElBQUksR0FBRyxFQUFFLElBQUksSUFBSSxHQUFHLE9BQU8sQ0FBQyxHQUFHLE1BQU0sR0FBRyxHQUFHLEdBQUc7QUFBQSxNQUFHO0FBQUUsVUFBSSxLQUFLLEdBQUc7QUFBRSxVQUFFLElBQUksR0FBRyxDQUFDLEdBQUcsR0FBRyxDQUFDLElBQUksTUFBTSxHQUFHLENBQUMsR0FBRyxJQUFJLEdBQUcsTUFBTSxFQUFFLEtBQUssU0FBUyxJQUFJLE1BQU1GLE1BQUssSUFBSTtBQUFHLFVBQUUsSUFBSSxHQUFHLENBQUMsR0FBRyxHQUFHLENBQUMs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QUssRUFBRSxJQUFJLE9BQU8sSUFBSSxLQUFLLEdBQUcsSUFBSSxJQUFJLElBQU0sTUFBTSxDQUFDLEdBQUcsSUFBSSxPQUFPLEtBQUssSUFBSSxJQUFJLElBQUksRUFBRSxJQUFJLEdBQUcsSUFBSSxNQUFNLElBQUk7QUFBSyxRQUFFLElBQUksUUFBUSxHQUFHLElBQUksTUFBTSxHQUFHLEdBQUcsS0FBSyxLQUFLLElBQUksRUFBRSxJQUFJLElBQUksQ0FBQyxJQUFJLE1BQU0sT0FBTyxPQUFPLEdBQUcsTUFBTSxDQUFDLElBQUksT0FBTyxHQUFHLEtBQUssQ0FBQyxHQUFHLENBQUMsTUFBTSxLQUFLLElBQUksQ0FBQztBQUFHLFFBQUUsS0FBSyxHQUFHLElBQUksS0FBSyxHQUFHLEtBQUssQ0FBQyxHQUFHLE1BQU0sSUFBSSxHQUFHLE1BQU0sT0FBTyxHQUFHLE1BQU0sQ0FBQyxJQUFJLE9BQU8sR0FBRyxLQUFLLENBQUMsQ0FBQztBQUFBLElBQUc7QUFDeHBCLGFBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLO0FBQUUsWUFBTSxLQUFLLEVBQUUsSUFBSSxPQUFPLElBQUksS0FBSyxHQUFHLElBQUksSUFBSSxLQUFLLE1BQU0sQ0FBQyxHQUFHLElBQUksRUFBRSxLQUFLLENBQUM7QUFBRyxRQUFFLEtBQUssRUFBRSxDQUFDLEtBQUssSUFBSSxJQUFJLE9BQU8sUUFBUSxFQUFFLENBQUMsSUFBSSxNQUFNLENBQUMsR0FBRyxNQUFNLElBQUksSUFBSSxDQUFDLEdBQUcsS0FBSyxHQUFHLElBQUksQ0FBQyxHQUFHLEtBQUssR0FBRyxHQUFHLE1BQU0sT0FBTyxHQUFHLE1BQU0sQ0FBQyxJQUFJLE9BQU8sR0FBRyxNQUFNLENBQUMsQ0FBQztBQUFBLElBQUc7QUFBRSxRQUFJLEVBQUUsTUFBTSxLQUFLO0FBQUUsUUFBRSxJQUFJLElBQU0sS0FBSyxPQUFPLEVBQUUsR0FBRyxLQUFLLENBQUM7QUFBRyxRQUFFLElBQUksSUFBTSxHQUFLLE9BQU8sbUJBQW1CLEtBQUs7QUFBQSxJQUFHO0FBQUEsRUFBRTtBQUFBLEVBQzlXLEtBQUssR0FBRyxHQUFHO0FBQ1QsVUFBTUQsS0FBSSxFQUFFO0FBQU0sYUFBUyxJQUFJLEdBQUcsSUFBSUEsR0FBRSxRQUFRLElBQUssS0FBSSxJQUFJLE1BQU0sR0FBRztBQUFFLFlBQU0sSUFBSUEsR0FBRSxJQUFJLENBQUMsR0FBRyxJQUFJQSxHQUFFLENBQUMsR0FBRyxJQUFJLEtBQUssTUFBTSxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsQ0FBQztBQUFHLFVBQUksSUFBSSxFQUFHLEdBQUUsSUFBSSxTQUFTLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxLQUFLLEdBQUcsT0FBTyxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsS0FBSyxHQUFHLEdBQUcsQ0FBQyxLQUFLLE1BQU0sRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLENBQUMsR0FBRyxHQUFHLENBQUMsSUFBSSxNQUFNLE1BQU0sR0FBRyxHQUFHLEdBQUc7QUFBQSxJQUFHO0FBQy9SLGFBQVMsSUFBSSxHQUFHLElBQUlBLEdBQUUsUUFBUSxLQUFLLEdBQUc7QUFBRSxZQUFNLElBQUlBLEdBQUUsQ0FBQyxHQUFHLElBQUlBLEdBQUUsSUFBSSxDQUFDLEdBQUcsS0FBSyxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsR0FBRyxLQUFLLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxHQUFHLElBQUksS0FBSyxNQUFNLElBQUksRUFBRSxLQUFLLEdBQUcsSUFBSyxJQUFJLElBQUssSUFBSSxJQUFJLElBQUksSUFBSSxJQUFLLElBQUksT0FBUSxLQUFLLElBQUksT0FBTyxPQUFPLElBQUksS0FBSyxJQUFJLEVBQUUsQ0FBQyxJQUFLLEtBQUssSUFBSyxPQUFPLEdBQUcsSUFBSSxFQUFFLENBQUMsSUFBSyxLQUFLLElBQUssT0FBTyxHQUFHLElBQUksUUFBUSxPQUFPLEVBQUUsSUFBSSxFQUFFLENBQUMsS0FBSyxHQUFHLENBQUM7QUFBRyxVQUFJLEtBQUssSUFBSSxDQUFDLElBQUksT0FBTyxJQUFJLFFBQVEsSUFBSSxJQUFLO0FBQVUsWUFBTSxPQUFPLEtBQUssTUFBTSxJQUFJLENBQUMsSUFBSSxHQUFHLElBQUksQ0FBQyxDQUFDLE1BQU0sTUFBTSxHQUFHLEdBQUcsQ0FBQyxLQUFLLE1BQU0sR0FBRyxHQUFHLENBQUMsTUFBTSxNQUFNLElBQUksR0FBRyxDQUFDLE1BQU0sS0FBSyxHQUFHLENBQUMsRUFBRSxLQUFLLE1BQU0sSUFBSSxDQUFDLENBQUM7QUFBRyxRQUFFLE1BQU0sR0FBRyxHQUFHLEdBQUcsT0FBTyxHQUFHLEdBQUc7QUFBRyxVQUFJLFNBQVMsS0FBSyxTQUFTLEVBQUcsR0FBRSxJQUFJLFNBQVMsR0FBRyxHQUFHLEdBQUcsR0FBRyxJQUFJLEdBQUcsSUFBSSxPQUFPLElBQUksT0FBTyxDQUFDO0FBQUEsZUFBWSxTQUFTLEVBQUcsR0FBRSxJQUFJLFFBQVEsR0FBRyxHQUFHLEdBQUcsR0FBRyxJQUFJLEdBQUcsSUFBSSxPQUFPLElBQUksUUFBUSxHQUFHLENBQUM7QUFBQSxlQUFZLFNBQVMsRUFBRyxHQUFFLElBQUksUUFBUSxHQUFHLEdBQUcsR0FBRyxHQUFHLElBQUksS0FBSyxHQUFHLE9BQU8sR0FBRyxDQUFDLEtBQUssTUFBTSxJQUFJLENBQUM7QUFBQSxlQUFZLFNBQVMsRUFBRyxHQUFFLElBQUksU0FBUyxHQUFHLEdBQUcsR0FBRyxHQUFHLEtBQUssR0FBRyxPQUFPLEdBQUcsQ0FBQztBQUFBLFdBQVE7QUFBRSxVQUFFLElBQUksUUFBUSxHQUFHLEdBQUcsR0FBRyxHQUFHLElBQUksR0FBRyxHQUFHLE1BQU0sR0FBRyxDQUFDO0FBQUcsVUFBRSxJQUFJLFNBQVMsSUFBSSxNQUFNLEdBQUcsSUFBSSxLQUFLLEdBQUcsSUFBSSxHQUFHLEdBQUcsTUFBTSxDQUFDO0FBQUEsTUFBRztBQUFBLElBQUU7QUFDbCtCLFVBQU0sSUFBSUEsR0FBRUEsR0FBRSxTQUFTLENBQUM7QUFBRyxRQUFJLEVBQUcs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RUFBRSxFQUFHLEtBQUksRUFBRSxFQUFFLFNBQVMsQ0FBQyxFQUFHLE1BQUssRUFBRSxJQUFJLENBQUMsS0FBSztBQUFHLFdBQU8sQ0FBQyxLQUFLLEVBQUUsTUFBTSxFQUFFLE1BQU0sQ0FBQztBQUFBLEVBQUcsQ0FBQyxFQUFFLEtBQUssQ0FBQyxHQUFHLE1BQU0sRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLENBQUMsRUFBRSxNQUFNLEdBQUcsRUFBRTtBQUM1TSxTQUFPLEtBQUssSUFBSSxDQUFDLE1BQU0sRUFBRSxDQUFDLENBQUMsRUFBRSxLQUFLLENBQUMsR0FBRyxNQUFNLEVBQUUsT0FBTyxFQUFFLElBQUksRUFBRSxNQUFNLEdBQUcsQ0FBQztBQUN6RTs7O0FDWE8sU0FBUyxRQUFRO0FBQ3RCLFFBQU0sT0FBTyxDQUFDLEdBQUcsTUFBTSxFQUFFLEdBQUcsTUFBTSxHQUFHLE1BQU0sTUFBTSxHQUFHLE1BQU0sR0FBRyxRQUFRLEdBQUcsT0FBTyxHQUFHLEtBQUssTUFBTSxLQUFLLEdBQUcsSUFBSSxPQUFPLFFBQVEsR0FBRyxTQUFTLENBQUM7QUFDckksbUJBQWlCLGVBQWUsQ0FBQyxNQUFNO0FBQ3JDLFFBQUksSUFBSSxNQUFNLE1BQU07QUFBRSxZQUFNLEtBQUssRUFBRSxVQUFVLElBQUksR0FBRyxLQUFLLEVBQUUsVUFBVSxJQUFJLEdBQUcsSUFBSSxLQUFLLE1BQU0sSUFBSSxFQUFFO0FBQUcsVUFBSSxJQUFJLEdBQUc7QUFBRSxjQUFNLElBQUksS0FBSyxNQUFNLElBQUksRUFBRTtBQUFHLFlBQUksSUFBSSxRQUFRLE1BQU07QUFBRSxjQUFJLElBQUksS0FBSyxJQUFJLElBQUksSUFBSSxHQUFHO0FBQUcsY0FBSSxJQUFJLEtBQUssR0FBSSxLQUFJLElBQUksS0FBSyxLQUFLO0FBQUcsY0FBSSxRQUFRO0FBQUcsY0FBSSxJQUFJLElBQUssS0FBSTtBQUFBLFFBQVM7QUFBRSxZQUFJLE1BQU07QUFBRyxZQUFJLFFBQVE7QUFBQSxNQUFHO0FBQUEsSUFBRTtBQUNyVCxRQUFJLElBQUksRUFBRTtBQUFTLFFBQUksSUFBSSxFQUFFO0FBQUEsRUFDL0IsR0FBRyxFQUFFLFNBQVMsS0FBSyxDQUFDO0FBQ3BCLG1CQUFpQixVQUFVLE1BQU07QUFBRSxVQUFNLElBQUksT0FBTyxVQUFVLElBQUk7QUFBSSxRQUFJLEtBQUssT0FBTztBQUFTLFFBQUksVUFBVSxLQUFLLElBQUksQ0FBQztBQUFHLFVBQU0sSUFBSSxLQUFLLEtBQUssQ0FBQztBQUFHLFFBQUksS0FBSyxJQUFJLE9BQU8sTUFBTSxJQUFJLElBQUssS0FBSTtBQUFTLFFBQUksRUFBRyxLQUFJLE1BQU07QUFBQSxFQUFHLEdBQUcsRUFBRSxTQUFTLEtBQUssQ0FBQztBQUMxTyxRQUFNLE1BQU07QUFBQSxJQUNWO0FBQUEsSUFBTSxLQUFLO0FBQUEsSUFBRyxPQUFPO0FBQUEsSUFDckIsT0FBTztBQUNMLFlBQU0sSUFBSSxJQUFJO0FBQU8sVUFBSSxFQUFHLEtBQUksUUFBUSxLQUFLLElBQUksR0FBRyxJQUFJLENBQUM7QUFDekQsWUFBTSxJQUFJLENBQUMsS0FBSyxPQUFPLElBQUksT0FBTyxJQUFJLE1BQU0sRUFBRSxHQUFHLEtBQUssSUFBSSxHQUFHLElBQUksT0FBTyxJQUFJLEdBQUcsR0FBRyxLQUFLLE9BQU8sSUFBSSxTQUFTLElBQUksTUFBTSxFQUFFLEdBQUcsS0FBSyxJQUFJLEdBQUcsSUFBSSxTQUFTLElBQUksSUFBSSxFQUFFLENBQUM7QUFBRyxVQUFJLE9BQU8sSUFBSSxPQUFPLElBQUksU0FBUyxJQUFJLFFBQVE7QUFDaE4sYUFBTyxLQUFLLENBQUM7QUFBRyxVQUFJLE9BQU8sU0FBUyxFQUFHLFFBQU8sTUFBTTtBQUNwRCxVQUFJLENBQUMsS0FBSyxFQUFFLEtBQUssQ0FBQyxNQUFNLElBQUksQ0FBQyxHQUFHO0FBQUUsYUFBSyxLQUFLLENBQUM7QUFBRyxZQUFJO0FBQU8sWUFBSSxLQUFLLFNBQVMsSUFBSyxNQUFLLE1BQU07QUFBQSxNQUFHO0FBQ2hHLGFBQU8sT0FBTyxPQUFPLENBQUMsR0FBRyxNQUFNLEVBQUUsSUFBSSxDQUFDLEdBQUcsTUFBTSxJQUFJLEVBQUUsQ0FBQyxJQUFJLE9BQU8sTUFBTSxHQUFHLENBQUMsR0FBRyxHQUFHLEdBQUcsQ0FBQyxDQUFDO0FBQUEsSUFDeEY7QUFBQSxFQUNGO0FBQ0EsU0FBTztBQUNUO0FBRU8sU0FBUyxRQUFRLEdBQUcsTUFBTSxLQUFLLFFBQVE7QUFDNUMsUUFBTSxJQUFJLE1BQU0sS0FBSyxLQUFLLEtBQUssS0FBSyxJQUFJLElBQUksSUFBSSxJQUFJLENBQUMsSUFBSSxLQUFLLElBQUksSUFBSSxLQUFLLEtBQUssSUFBSSxDQUFDLEdBQUcsTUFBTSxDQUFDO0FBQy9GLFdBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLO0FBQUUsVUFBTUMsU0FBUSxJQUFJLElBQUksS0FBSyxLQUFLLElBQUksSUFBSTtBQUFNLFFBQUksS0FBSyxDQUFDQSxTQUFRLElBQUksS0FBSyxJQUFJLEdBQUcsTUFBTSxFQUFFLElBQUksR0FBRyxHQUFHQSxTQUFRLElBQUksS0FBSyxJQUFJLEdBQUcsT0FBTyxFQUFFLElBQUksSUFBSSxHQUFHLEtBQUssS0FBSyxJQUFJLEdBQUcsTUFBTSxFQUFFLElBQUksR0FBRyxJQUFJLEdBQUcsSUFBSSxJQUFJLE9BQU8sSUFBSSxDQUFDLENBQUM7QUFBQSxFQUFHO0FBQzNPLFNBQU87QUFDVDs7O0FDekJBLElBQU0sUUFBUTtBQUNQLElBQU0sVUFBVSxDQUFDLE1BQU8sS0FBSyxJQUFJLElBQUksTUFBTSxJQUFJLElBQUksS0FBSyxLQUFLLElBQUksSUFBSSxDQUFDLElBQUksU0FBVSxLQUFLLElBQUksS0FBTTtBQUUxRyxTQUFTLEtBQUssTUFBTSxPQUFPLE9BQU8sS0FBSztBQUNyQyxNQUFJLFNBQVMsU0FBUyxLQUFLLFVBQVUsRUFBRyxRQUFPLEVBQUUsTUFBTSxLQUFLLE9BQU87QUFDbkUsUUFBTSxPQUFPLEtBQUssQ0FBQyxFQUFFLFFBQVFDLFNBQVMsSUFBSSxJQUFJLE9BQVE7QUFDdEQsV0FBUyxJQUFJLEdBQUcsSUFBSSxNQUFNLEtBQUs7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RUFBRSxDQUFDLENBQUMsSUFBSSxLQUFLLElBQUksSUFBSSxLQUFLLENBQUMsRUFBRSxDQUFDLEdBQUcsSUFBSSxLQUFLLENBQUMsRUFBRSxDQUFDLENBQUMsS0FBSztBQUFHLFdBQUssS0FBSyxNQUFNLEtBQUssT0FBUSxPQUFPLFNBQVMsSUFBSSxLQUFLLEtBQU0sR0FBRyxNQUFNLEdBQUc7QUFBQSxJQUFHO0FBQ3RiLFNBQUssTUFBTTtBQUFNLGFBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLO0FBQUUsUUFBRSxJQUFJLE9BQU8sR0FBRyxJQUFJLENBQUM7QUFBRyxXQUFLLEtBQUssTUFBTSxLQUFLLE1BQU8sSUFBSSxDQUFDLElBQUksSUFBSSxHQUFHLElBQUksRUFBRSxDQUFDLEtBQUssS0FBSyxPQUFPLEtBQU0sR0FBRyxNQUFNLEdBQUc7QUFBQSxJQUFHO0FBQUUsU0FBSyxPQUFPLEtBQUssSUFBSSxLQUFLLE1BQU0sS0FBSyxFQUFFLElBQUk7QUFBQSxFQUMvTSxPQUFPO0FBQUUsU0FBSyxNQUFNO0FBQU8sU0FBSyxRQUFRO0FBQU0sU0FBSyxJQUFJO0FBQUcsU0FBSyxLQUFLO0FBQUcsU0FBSyxLQUFLO0FBQUcsU0FBSyxPQUFPO0FBQUksVUFBTSxNQUFNO0FBQUcsYUFBUyxJQUFJLEdBQUcsSUFBSSxHQUFHLEtBQUs7QUFBRSxRQUFFLElBQUksT0FBTyxHQUFHLElBQUksQ0FBQztBQUFHLFlBQU0sSUFBSSxJQUFJLE1BQU0sQ0FBQyxFQUFFLENBQUMsR0FBRyxJQUFJLElBQUksS0FBSyxDQUFDLEVBQUUsQ0FBQztBQUFHLFdBQUssT0FBTyxLQUFLLElBQUksSUFBSSxLQUFLLFNBQVMsSUFBSSxNQUFNLEtBQUssTUFBTSxHQUFHO0FBQUcsUUFBRSxJQUFJLE9BQU8sR0FBRyxJQUFJLENBQUM7QUFBRyxXQUFLLE9BQVEsS0FBSyxLQUFLLElBQUksTUFBTSxDQUFDLEVBQUUsQ0FBQyxJQUFJLElBQUksS0FBSyxDQUFDLEVBQUUsQ0FBQyxLQUFLLEtBQUssS0FBTTtBQUFHLFdBQUssS0FBSyxNQUFNLEtBQUssTUFBTyxLQUFLLE9BQU8sSUFBSSxHQUFHLEdBQUcsRUFBRSxDQUFDLEtBQUssS0FBTSxJQUFJLE1BQU0sR0FBRztBQUFBLElBQUc7QUFBQSxFQUFFO0FBQzdjLFFBQU0sSUFBSTtBQUNWLE1BQUksTUFBTTtBQUNSLFVBQU0sTUFBTSxJQUFJLE1BQU0sSUFBSSxNQUFNLEtBQUssTUFBTSxLQUFLLEdBQUc7QUFBRyxRQUFJLElBQUk7QUFBRyxZQUFRLE9BQU8sSUFBSSxDQUFDLEdBQUcsTUFBTTtBQUFFLFlBQU0sSUFBSSxFQUFFLGNBQWMsT0FBTyxLQUFLLEtBQUssTUFBTSxLQUFLLElBQUksT0FBTyxLQUFLLElBQUksTUFBTSxLQUFLLEtBQUssSUFBSSxFQUFFLElBQUksS0FBSyxNQUFNLEdBQUcsS0FBSyxJQUFJLE1BQU0sS0FBSyxJQUFJLEdBQUcsTUFBTSxFQUFFLElBQUksS0FBSyxJQUFJLEdBQUcsR0FBRyxHQUFHLE9BQU8sTUFBTSxPQUFPLEtBQUssSUFBSSxJQUFJLEtBQUssSUFBSSxJQUFJLEtBQUssT0FBTyxLQUFLLENBQUMsSUFBSSxJQUFJLElBQUksS0FBSyxNQUFNLEtBQUssSUFBSSxPQUFPLElBQUksR0FBRyxNQUFNLEtBQUssQ0FBQztBQUFHLFVBQUksTUFBTSxTQUFTLElBQUk7QUFBTSxRQUFFLE1BQU0sWUFBWSxLQUFLLE1BQU0sRUFBRSxJQUFJO0FBQU0sUUFBRSxNQUFNLGVBQWUsS0FBSyxNQUFNLElBQUksSUFBSTtBQUFNLFFBQUUsTUFBTSxZQUFZLE9BQU8sS0FBSyxNQUFNLENBQUMsSUFBSSxJQUFJO0FBQUcsWUFBTSxJQUFJLEVBQUUsSUFBSSxLQUFLLElBQUksR0FBRyxJQUFJLEtBQUssS0FBSyxJQUFJLEdBQUcsR0FBRyxDQUFDLEdBQUcsS0FBSyxJQUFJLElBQUksT0FBTyxJQUFJLEVBQUU7QUFBRyxXQUFLO0FBQUcsYUFBTztBQUFBLElBQUcsQ0FBQztBQUFBLEVBQzVwQixPQUFPO0FBQ0wsV0FBTyxRQUFRLENBQUMsR0FBRyxNQUFNO0FBQUUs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SztBQUFBLEVBQVE7QUFBRSxNQUFJLE1BQU0sU0FBUyxNQUFNLFFBQVEsTUFBTSxNQUFNLE9BQU8sS0FBUTtBQUNySixNQUFJLE1BQU8sSUFBRyxTQUFTO0FBQUksUUFBTSxLQUFLLEdBQUcsT0FBT0MsS0FBSSxPQUFPLENBQUM7QUFBRyxTQUFPO0FBQUssVUFBUTtBQUFLLFVBQVE7QUFDaEcsUUFBTSxRQUFRLEdBQUcsU0FBVUEsR0FBRSxJQUFJLE1BQU1BLEdBQUUsSUFBSUEsR0FBRSxJQUFJLElBQUtBLEdBQUUsR0FBRyxRQUFRLEdBQUcsU0FBUyxLQUFLLE9BQU8sR0FBRyxJQUFJQSxHQUFFLElBQUksSUFBSSxLQUFLQSxHQUFFLEdBQUcsQ0FBQyxHQUFHLEtBQUtBLEdBQUUsSUFBSSxHQUFHLENBQUMsR0FBR0EsR0FBRSxDQUFDLElBQUksS0FBS0EsR0FBRSxHQUFHQSxHQUFFLENBQUMsR0FBRyxNQUFNLEdBQUc7QUFDOUssTUFBSSxHQUFHLFVBQVUsS0FBSyxJQUFJLFFBQVEsR0FBRyxDQUFDLElBQUksSUFBSSxLQUFLO0FBQUUsT0FBRyxJQUFJO0FBQU8sT0FBRyxJQUFJO0FBQUEsRUFBTyxPQUFPO0FBQUUsT0FBRyxJQUFJLEtBQUssSUFBSSxRQUFRLEdBQUcsQ0FBQyxJQUFJLE9BQVMsUUFBUSxLQUFLLEdBQUcsR0FBRyxPQUFPLEdBQUcsRUFBRTtBQUFHLE9BQUcsSUFBSSxLQUFLLElBQUksUUFBUSxHQUFHLENBQUMsSUFBSSxPQUFRLFFBQVEsS0FBSyxHQUFHLEdBQUcsT0FBTyxHQUFHLEVBQUU7QUFBRyxRQUFJLEdBQUcsTUFBTSxNQUFPLFNBQVE7QUFBQSxFQUFNO0FBQ2pSLEtBQUcsSUFBSUEsR0FBRTtBQUFHLEtBQUcsSUFBSSxHQUFHLFVBQVVBLEdBQUUsS0FBSyxNQUFNLElBQUlBLEdBQUU7QUFBRyxRQUFNLElBQUksR0FBRyxHQUFHLE9BQU8sTUFBTSxLQUFLLE1BQU0sQ0FBQyxHQUFHLEdBQUcsSUFBSSxHQUFHLEtBQUssS0FBSyxJQUFJLEdBQUcsT0FBTyxLQUFLLElBQUksSUFBSSxJQUFJLElBQUk7QUFBTSxNQUFJLENBQUMsS0FBTSxTQUFRO0FBQUksUUFBTSxPQUFPLEdBQUcsU0FBUyxJQUFJLEtBQUs7QUFDeE4sTUFBSSxTQUFTLEtBQU0sUUFBTyxJQUFJO0FBQUcsTUFBSSxRQUFRLENBQUMsR0FBRyxVQUFVLE9BQU8sT0FBTyxPQUFPLEtBQUssQ0FBQyxPQUFPLElBQUksSUFBSSxHQUFHO0FBQUUsV0FBTyxJQUFJLElBQUk7QUFBRyxVQUFNLEtBQUssRUFBRTtBQUFBLEVBQUc7QUFDNUksTUFBSSxPQUFPLEVBQUcsUUFBTyxHQUFHLFNBQVMsSUFBSSxPQUFRLEtBQUssT0FBUSxHQUFHLElBQUksT0FBTyxJQUFJO0FBQUksUUFBTSxLQUFLLE9BQU8sSUFBSSxLQUFLLElBQUksT0FBTyxHQUFHLEdBQUcsSUFBSSxNQUFNLE1BQU07QUFDNUksTUFBSSxDQUFDLEtBQUssV0FBVyxLQUFLLElBQUk7QUFBRSxVQUFNLElBQUksTUFBTSxLQUFLLE1BQU0sQ0FBQyxHQUFHLEdBQUcsSUFBSSxHQUFHLElBQUksT0FBTyxNQUFNLE1BQU0sSUFBSSxDQUFDLEdBQUcsSUFBSSxJQUFJLENBQUMsR0FBRyxJQUFJLElBQUksS0FBSyxJQUFJLE1BQU0sSUFBSSxDQUFDLENBQUM7QUFBRyxPQUFHLE1BQU0sa0JBQWtCLE9BQU8sRUFBRSxJQUFJLENBQUMsR0FBRyxNQUFNLEtBQUssTUFBTSxJQUFJLEdBQUcsRUFBRSxDQUFDLEdBQUcsQ0FBQyxJQUFJLEdBQUcsQ0FBQyxFQUFFLEtBQUssR0FBRyxDQUFDO0FBQUEsRUFBSztBQUV2UDtBQUFFLFVBQU0sSUFBSSxPQUFPLElBQUksRUFBRSxzQkFBc0IsR0FBRyxRQUFRLEtBQUssV0FBVyxFQUFFLE1BQU0sTUFBTSxFQUFFLFNBQVMsS0FBS0EsR0FBRSxJQUFJLFFBQVFBLEdBQUUsSUFBSTtBQUFNLFFBQUksYUFBYSxPQUFPO0FBQUUsaUJBQVc7QUFBTyxXQUFLLFVBQVUsT0FBTyxTQUFTLEtBQUs7QUFBQSxJQUFHO0FBQUEsRUFBRTtBQUd2TixRQUFNLE9BQU8sTUFBTSxNQUFPLElBQUksTUFBTSxJQUFJLEVBQUUsR0FBRyxLQUFLO0FBQUcsT0FBSyxLQUFLLElBQUksSUFBSSxHQUFHLElBQUksRUFBRTtBQUFHLE9BQUssS0FBSyxJQUFJLElBQUksR0FBRyxJQUFJLEVBQUU7QUFBRyxNQUFJLENBQUMsR0FBRyxRQUFRO0FBQUUsTUFBRSxPQUFPLEtBQUssSUFBSSxLQUFLLElBQUksSUFBSTtBQUFPLE1BQUUsU0FBUyxLQUFLLElBQUksS0FBSyxJQUFJLElBQUk7QUFBTyxRQUFJLElBQUksSUFBSTtBQUFFLFFBQUUsUUFBUSxLQUFLLEtBQUssT0FBTztBQUFPLFFBQUUsVUFBVSxLQUFLLEtBQUssT0FBTztBQUFBLElBQU07QUFBQSxFQUFFO0FBQ3RTLFFBQU0sS0FBSyxLQUFLLFFBQVFBLEdBQUUsSUFBSSxJQUFJLE1BQU1BLEdBQUUsSUFBSSxLQUFLLEdBQUcsSUFBSSxPQUFPO0FBQU8sUUFBTSxPQUFPLElBQUksQ0FBQztBQUFHLElBQUUsSUFBSSxHQUFHO0FBQ3RHLFFBQU0sS0FBSyxNQUFNLEdBQUcsR0FBRyxFQUFFLEdBQUcsSUFBSSxNQUFNLEVBQUUsR0FBRyxJQUFJLEdBQUcsTUFBTSxLQUFLLEtBQUssR0FBRyxHQUFHLEVBQUUsR0FBRyxLQUFLLENBQUMsTUFBTSxPQUFPLEdBQUcsQ0FBQztBQUFHLElBQUUsTUFBTTtBQUcvRyxRQUFNLEtBQUssS0FBSyxJQUFJLEdBQUcsRUFBRSxJQUFJLEtBQUssRUFBRSxHQUFHLEtBQUssR0FBRztBQUFHLElBQUUsS0FBSyxJQUFJLE1BQU0sUUFBUSxLQUFLLE1BQU0sR0FBRyxDQUFDLEtBQUssS0FBSyxHQUFHLEdBQUcsR0FBRyxJQUFJLElBQUksR0FBSyxLQUFLLElBQUksTUFBTSxLQUFLLE1BQU0sSUFBSSxHQUFHLEdBQUcsQ0FBQyxHQUFHLENBQUMsR0FBRyxHQUFHLENBQUMsR0FBRyxHQUFHLEdBQUcsTUFBTSxNQUFNLElBQUk7QUFBRyxJQUFFLFFBQVE7QUFDaE4sUUFBTSxLQUFLLEtBQUssSUFBSSxHQUFHLEtBQUssTUFBTSxDQUFDLElBQUksQ0FBQyxHQUFHLEtBQUssS0FBSyxJQUFJLE1BQU0sS0FBSyxNQUFNLENBQUMsSUFBSSxDQUFDO0FBQUcsV0FBUyxJQUFJLElBQUksS0FBSyxJQUFJLElBQUssS0FBSSxHQUFHLENBQUMsSUFBSSxHQUFHLEVBQUcsR0FBRSxLQUFLLEtBQUssQ0FBQyxHQUFHLEdBQUcsQ0FBQyxHQUFHLElBQUksQ0FBQyxHQUFHLENBQUMsQ0FBQztBQUNySyxJQUFFLEtBQUssSUFBSSxNQUFNLE9BQU8sR0FBRyxJQUFJLEdBQUcsSUFBSSxLQUFLLENBQUMsS0FBSyxLQUFLLEdBQUcsR0FBRyxHQUFHLElBQUksR0FBRyxHQUFHLElBQUksS0FBSyxDQUFDLEdBQUcsQ0FBQyxLQUFLLE1BQU0sR0FBRyxHQUFHLEdBQUcsR0FBRyxNQUFNLEtBQUssSUFBSTtBQUM3SCxJQUFFLElBQUksUUFBUSxJQUFJLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxDQUFDLEdBQUcsSUFBSSxHQUFHLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxHQUFHLEdBQUcsQ0FBQyxDQUFDO0FBQUcsSUFBRSxNQUFNLElBQUksSUFBSTtBQUd0RixRQUFNLEtBQUssR0FBRyxJQUFJLEtBQUssUUFBUSxLQUFLLElBQUksRUFBRSxJQUFJO0FBQUksS0FBRyxJQUFJLEtBQUssR0FBRyxHQUFHLE9BQU8sSUFBSSxFQUFFO0FBQUcsTUFBSSxHQUFHO0FBQU0sUUFBTSxPQUFPLFNBQVMsUUFBUSxRQUFRLEVBQUUsS0FBSyxTQUFTO0FBQ3ZKLE1BQUksTUFBTTtBQUFFLFVBQU1DLEtBQUksRUFBRSxLQUFLLFNBQVMsR0FBRyxPQUFPLEtBQUssSUFBSSxHQUFHQSxLQUFJLENBQUM7QUFBRyxRQUFJLEtBQUssS0FBSyxJQUFJLE1BQU0sSUFBSSxLQUFLLEtBQUssR0FBRztBQUFHLFVBQU0sSUFBSSxLQUFLLE1BQU0sSUFBSSxFQUFFLEdBQUcsSUFBSSxJQUFJLEtBQUssR0FBRyxJQUFJLEVBQUUsS0FBSyxDQUFDLEdBQUcsSUFBSSxFQUFFLEtBQUssS0FBSyxJQUFJQSxJQUFHLElBQUksQ0FBQyxDQUFDO0FBQUcsUUFBSSxDQUFDLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsQ0FBQyxHQUFHLEdBQUcsSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxDQUFDLElBQUksR0FBRyxJQUFJLENBQUM7QUFBRyxXQUFPLEtBQUssTUFBTSxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsQ0FBQztBQUFHLE9BQUcsSUFBSSxJQUFJLEtBQUssT0FBTyxPQUFPLElBQUk7QUFBRyxPQUFHLFFBQVEsR0FBRyxJQUFJLEtBQUs7QUFBQSxFQUFLLE9BQU87QUFBRSxRQUFJLEtBQUs7QUFBRyxRQUFJRixNQUFLLEdBQUcsQ0FBQztBQUFHLFVBQU0sSUFBSUEsTUFBSyxHQUFHLElBQUksSUFBSSxHQUFHLElBQUlBLE1BQUssR0FBRyxJQUFJLElBQUk7QUFBRyxXQUFPLEtBQUssTUFBTSxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsQ0FBQyxLQUFLLEtBQUssSUFBSSxLQUFLLEtBQUs7QUFBSSxPQUFHLFFBQVEsS0FBSyxJQUFJLE9BQU8sQ0FBQyxJQUFJLEtBQUs7QUFBQSxFQUFLO0FBQ2hrQixLQUFHLEtBQUssS0FBSyxHQUFHLElBQUksR0FBRyxJQUFJLE9BQU8sSUFBSSxHQUFHLEdBQUcsRUFBRTtBQUFHLFFBQU0sS0FBSyxFQUFFLENBQUMsR0FBRyxLQUFLLEVBQUUsQ0FBQyxHQUFHLE1BQU0sTUFBTSxNQUFNLEdBQUcsRUFBRSxLQUFLLE9BQU8sSUFBSSxRQUFRLE9BQU8sT0FBTyxRQUFRLEdBQUcsQ0FBQyxJQUFJLElBQUksTUFBTSxRQUFRLEVBQUUsSUFBSSxJQUFJLEVBQUUsQ0FBQyxJQUFJLEdBQUcsSUFBSSxJQUFJLEVBQUU7QUFDMU0sUUFBTSxNQUFNLElBQUksTUFBTSxPQUFPLEtBQUssQ0FBQyxPQUFPLEtBQUssS0FBSyxJQUFJLENBQUMsTUFBTSxLQUFLLE1BQU0sSUFBSSxDQUFDLEdBQUcsT0FBTyxJQUFJLENBQUMsSUFBSSxPQUFPLEtBQUssTUFBTSxJQUFJLENBQUMsQ0FBQyxJQUFJLENBQUMsTUFBTSxHQUFHO0FBQUcsU0FBTyxDQUFDLEtBQUssS0FBSyxDQUFDLEdBQUcsSUFBSSxDQUFDLEdBQUcsR0FBRyxFQUFFLEdBQUcsS0FBSyxLQUFLLENBQUMsR0FBRyxJQUFJLENBQUMsR0FBRyxHQUFHLEVBQUUsQ0FBQztBQUM3TSxLQUFHLE1BQU0sS0FBSyxHQUFHLEtBQUssR0FBRyxLQUFLLE1BQU0sT0FBTyxFQUFFLE1BQU0sTUFBTSxLQUFLLENBQUMsSUFBSSxNQUFNLEdBQUcsS0FBSyxNQUFNLEtBQUssR0FBRyxFQUFFO0FBQUcsS0FBRyxJQUFJLEtBQUssSUFBSSxFQUFFLENBQUMsSUFBSSxHQUFHLENBQUMsSUFBSSxJQUFJLEVBQUUsQ0FBQyxJQUFJLEtBQUssR0FBRyxHQUFHLEVBQUUsQ0FBQyxHQUFHLElBQUksRUFBRTtBQUNySyxRQUFNLEtBQUssR0FBRyxTQUFTLEtBQUssR0FBRyxNQUFNLFFBQVEsR0FBRyxRQUFRLE1BQU0sS0FBSyxLQUFLLE9BQU8sR0FBRyxNQUFNLEtBQUssR0FBRyxFQUFFLEtBQUssSUFBSSxPQUFPLE1BQU0sR0FBRyxLQUFLLEdBQUcsS0FBSyxLQUFLO0FBQUcsTUFBSSxPQUFPLE9BQU8sTUFBTSxTQUFTLFNBQVMsQ0FBQyxHQUFHLEdBQUcsTUFBTSxHQUFHLEVBQUUsR0FBRyxNQUFNLEdBQUcsS0FBSyxLQUFLLElBQUksS0FBSyxJQUFJLEdBQUcsSUFBSSxDQUFDLElBQUk7QUFDM1AsTUFBSSxTQUFTLEtBQUssUUFBUSxDQUFDLEdBQUcsUUFBUTtBQUFFLFFBQUksSUFBSTtBQUFHLGFBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLO0FBQUUsWUFBTSxLQUFNLEtBQUssSUFBSSxRQUFRLE1BQU87QUFBTSxVQUFJLE1BQU0sRUFBRSxLQUFLLENBQUMsS0FBSyxPQUFPLEtBQUssSUFBSSxPQUFPLElBQUksRUFBRyxLQUFJLEtBQUssSUFBSSxHQUFHLEtBQUssS0FBSyxJQUFJLE9BQU8sSUFBSSxLQUFLLEVBQUUsQ0FBQztBQUFBLElBQUc7QUFBRSxXQUFPLElBQUk7QUFBTSxXQUFPLE1BQU0sTUFBTSxTQUFTLElBQUksR0FBRztBQUFBLEVBQUc7QUFDN1IsTUFBSSxHQUFJLFFBQU8sTUFBTSxNQUFNLEdBQUcsTUFBTSxFQUFFO0FBQUcsS0FBRyxNQUFNO0FBQ2xELE1BQUksTUFBTSxNQUFNO0FBQUUsVUFBTSxJQUFJLEdBQUcsSUFBSSxHQUFHLEVBQUUsR0FBRyxJQUFJLEtBQUssT0FBTyxJQUFJLEtBQUssSUFBSSxLQUFLLEdBQUcsRUFBRTtBQUFHLFVBQU0sR0FBRyxFQUFFLEdBQUcsSUFBSSxHQUFHLEdBQUcsSUFBSSxHQUFHLEVBQUUsSUFBSSxPQUFPLE1BQU0sS0FBSyxHQUFHLElBQUksS0FBSyxHQUFHLEtBQUssTUFBTSxHQUFHLEdBQUcsVUFBVSxDQUFDLFFBQVEsSUFBSSxJQUFJLE1BQU0sR0FBRyxNQUFNLEtBQUssSUFBSSxNQUFNLEdBQUcsR0FBRyxNQUFNLFFBQVEsS0FBSyxTQUFTLEtBQUssSUFBSSxNQUFNLE9BQU8sR0FBRyxVQUFVLENBQUMsTUFBTSxDQUFDO0FBQUEsRUFBRztBQUdyVCxRQUFNLEtBQUssSUFBSSxJQUFJLElBQUksR0FBRyxTQUFTLElBQUksT0FBTyxNQUFNLE1BQU0sUUFBUSxJQUFJLElBQUksS0FBSztBQUFRLE1BQUksT0FBTyxLQUFLLFFBQVEsQ0FBQyxRQUFRLElBQUksSUFBSSxNQUFNLE9BQU8sT0FBTyxHQUFHLFNBQVM7QUFBRSxZQUFRLElBQUksTUFBTSxFQUFFO0FBQUcsUUFBSSxPQUFPO0FBQUksUUFBSSxDQUFDLEdBQUcsT0FBUSxNQUFLO0FBQUEsRUFBRztBQUNoTyxRQUFNLElBQUksU0FBUyxJQUFJLEtBQUssTUFBTSxJQUFJLElBQUksR0FBRyxPQUFPLE1BQU0sS0FBSyxFQUFFLENBQUMsQ0FBQyxJQUFJLE1BQU0sS0FBSyxJQUFJLElBQUksSUFBSSxJQUFJLE9BQU8sR0FBRyxPQUFPLFFBQVEsS0FBSyxJQUFJLEtBQUssSUFBSSxLQUFLLE1BQU0sSUFBSSxFQUFFO0FBQzlKO0FBQUUsUUFBSSxJQUFJO0FBQUksUUFBSSxNQUFNO0FBQUUsWUFBTSxJQUFJLEtBQUssSUFBSSxHQUFHLElBQUksS0FBSyxHQUFHLEdBQUcsSUFBSSxLQUFLLE1BQU0sQ0FBQyxHQUFHLElBQUksRUFBRSxLQUFLLENBQUMsR0FBRyxJQUFJLEVBQUUsS0FBSyxLQUFLLElBQUksRUFBRSxLQUFLLFNBQVMsR0FBRyxJQUFJLENBQUMsQ0FBQztBQUFHLFdBQUssSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxJQUFJLENBQUM7QUFBRyxXQUFLLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsSUFBSSxDQUFDLElBQUksR0FBRyxJQUFJO0FBQUcsVUFBSSxJQUFJLEtBQUssR0FBRztBQUFFLGFBQUssS0FBSyxJQUFJLENBQUM7QUFBRyxhQUFLLEtBQUssSUFBSSxDQUFDO0FBQUEsTUFBRztBQUFBLElBQUUsV0FBVyxNQUFNO0FBQUUsV0FBS0EsTUFBSyxJQUFJLE1BQU0sS0FBSyxFQUFFLENBQUMsSUFBSSxJQUFJLENBQUM7QUFBRyxXQUFLLEVBQUUsSUFBSSxNQUFNLFNBQVMsSUFBSSxDQUFDO0FBQUEsSUFBRyxPQUFPO0FBQUUsWUFBTSxJQUFJQSxNQUFLLEdBQUcsSUFBSSxJQUFJLEdBQUcsSUFBSSxHQUFHO0FBQUksV0FBSyxJQUFJLEtBQUssSUFBSSxDQUFDLEdBQUcsRUFBRSxDQUFDLElBQUksTUFBTSxDQUFDO0FBQUcsV0FBSyxJQUFJLEtBQUssSUFBSSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsQ0FBQztBQUFBLElBQUc7QUFDamUsVUFBTSxNQUFNLEtBQUssTUFBTSxLQUFLLElBQUksR0FBRyxLQUFLLElBQUksQ0FBQyxJQUFJO0FBQUcsVUFBTSxLQUFLLElBQUksR0FBRyxLQUFLLElBQUk7QUFBRyxRQUFJLElBQUksT0FBTyxHQUFHLFNBQVMsS0FBSyxLQUFLLElBQUksR0FBRyxJQUFJLEdBQUcsRUFBRTtBQUFHLFFBQUksSUFBSSxPQUFPLEdBQUcsU0FBUyxLQUFLLEtBQUssSUFBSSxHQUFHLElBQUksR0FBRyxFQUFFO0FBQUcsVUFBTSxJQUFJLE1BQU0sSUFBSSxLQUFLLE1BQU0sSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJLEVBQUUsSUFBSTtBQUFJLFFBQUksSUFBSSxLQUFLLElBQUksR0FBRyxJQUFJLE1BQU0sSUFBSSxHQUFHLEdBQUcsRUFBRTtBQUFHLFFBQUksUUFBUSxLQUFLLElBQUksR0FBRyxDQUFDLElBQUksS0FBSztBQUM5VSxVQUFNLEtBQUssTUFBTSxLQUFLLE1BQU0sQ0FBQyxJQUFJLElBQUksQ0FBQyxHQUFHLEdBQUcsSUFBSSxHQUFHLEtBQUssS0FBSyxJQUFJLFNBQVMsSUFBSSxJQUFJLEdBQUcsSUFBSSxJQUFJLEdBQUcsRUFBRSxDQUFDLEdBQUcsS0FBSyxJQUFJLElBQUksSUFBSSxFQUFFLElBQUksT0FBUSxPQUFPLFdBQVksRUFBRSxDQUFDLElBQUksQ0FBQztBQUFHLFFBQUksSUFBSSxLQUFLLElBQUksS0FBSyxJQUFJLENBQUMsSUFBSSxJQUFJLEtBQUssS0FBSyxJQUFJLEdBQUcsSUFBSSxJQUFJLEVBQUU7QUFBRyxRQUFJLE1BQU0sS0FBSyxJQUFJLEtBQUssSUFBSSxJQUFJLE1BQU0sS0FBSyxNQUFNLElBQUksSUFBSSxJQUFJLElBQUksSUFBSSxFQUFFLElBQUksRUFBRSxNQUFNLFFBQVEsS0FBSyxJQUFJLEtBQUssQ0FBQyxJQUFJLE9BQU8sSUFBSSxHQUFHLEVBQUU7QUFDbFcsVUFBTSxNQUFNLEtBQUssSUFBSSxNQUFNLE9BQU8sTUFBTSxNQUFNLEtBQUssSUFBSSxNQUFNLE1BQU0sR0FBRyxJQUFJLEtBQUssRUFBRSxJQUFJLE9BQU8sR0FBRyxJQUFJLEdBQUcsSUFBSSxDQUFDLEtBQUssT0FBTyxJQUFJLFFBQVEsT0FBTyxPQUFPLFFBQVEsSUFBSSxDQUFDLElBQUksSUFBSSxNQUFNLFNBQVMsSUFBSSxFQUFFLElBQUksUUFBUSxRQUFRLEtBQUssS0FBSyxJQUFJLE9BQU8sTUFBTSxHQUFHLENBQUMsSUFBSTtBQUFXLFFBQUksU0FBUyxJQUFJLFNBQVMsT0FBTyxJQUFJLENBQUMsR0FBRyxNQUFPLEdBQUcsU0FBUyxNQUFNLENBQUMsSUFBSSxLQUFLLEdBQUcsTUFBTSxDQUFDLEdBQUcsR0FBRyxFQUFFLENBQUU7QUFDN1YsUUFBSSxJQUFJLE1BQU07QUFBRSxZQUFNLElBQUksR0FBRyxJQUFJLElBQUksR0FBRyxJQUFJLENBQUMsR0FBRyxJQUFJLEdBQUcsTUFBTSxHQUFHO0FBQUcsWUFBTSxHQUFHLEVBQUUsR0FBRyxJQUFJLEdBQUcsR0FBRyxJQUFJLElBQUksR0FBRyxJQUFJLENBQUMsSUFBSSxNQUFNLEdBQUcsSUFBSSxHQUFHLEtBQUssSUFBSSxLQUFLLEdBQUcsTUFBTSxLQUFLLE1BQU0sTUFBTSxJQUFJLE9BQU8sS0FBSyxJQUFLLE1BQU0sTUFBTyxLQUFLLEVBQUUsSUFBSSxJQUFJLEdBQUcsSUFBSSxHQUFHLEdBQUcsSUFBSSxHQUFHLE1BQU0sSUFBSSxNQUFNLE1BQU0sS0FBSyxJQUFJLFFBQVEsRUFBRSxJQUFJLENBQUMsS0FBSyxDQUFDLEdBQUcsT0FBTyxJQUFJLE9BQU8sTUFBTSxLQUFLLEVBQUUsUUFBUSxNQUFNLElBQUksR0FBRyxNQUFNLE1BQU0sS0FBSyxJQUFJLENBQUMsQ0FBQyxNQUFNLE1BQU0sR0FBRyxHQUFHLENBQUMsS0FBSyxNQUFNLEdBQUcsQ0FBQyxJQUFJLFNBQVMsS0FBSyxPQUFPLENBQUMsQ0FBQyxPQUFPLE9BQU8sSUFBSSxHQUFHLENBQUMsTUFBTSxPQUFPLEtBQUssSUFBSSxLQUFLLENBQUMsSUFBSSxNQUFNLEdBQUcsQ0FBQyxJQUFJLE9BQVUsQ0FBQztBQUFBLElBQUc7QUFDN2YsUUFBSSxNQUFNLEtBQUssTUFBTSxJQUFLLEdBQUUsS0FBSyxJQUFJLElBQUksR0FBRyxJQUFJLElBQUksR0FBRyxJQUFJLENBQUMsSUFBSSxNQUFNLElBQUksR0FBRyxDQUFDLEtBQUssS0FBSyxHQUFHLEdBQUcsR0FBRyxNQUFNLE1BQU0sS0FBSyxNQUFNLE1BQU0sS0FBSyxDQUFDLEdBQUcsQ0FBQyxHQUFHLE1BQU0sSUFBSSxHQUFHLEdBQUcsR0FBRyxNQUFNLEtBQUssT0FBTyxJQUFJLE1BQU0sSUFBSTtBQUFBLEVBQUc7QUFDbk0sSUFBRSxNQUFNLEVBQUU7QUFHVixJQUFFLEtBQUssU0FBUztBQUFHLFdBQVMsSUFBSSxLQUFLLElBQUksR0FBRyxPQUFPLENBQUMsR0FBRyxLQUFLLEtBQUssSUFBSSxNQUFNLE9BQU8sQ0FBQyxHQUFHLEtBQUs7QUFBRSxVQUFNLElBQUksS0FBSyxDQUFDO0FBQUcsUUFBSSxDQUFDLEVBQUUsTUFBTSxDQUFDLEtBQUssQ0FBQyxLQUFLLENBQUMsS0FBSyxHQUFHLENBQUMsSUFBSSxHQUFHLEtBQUssS0FBSyxJQUFJLElBQUksQ0FBQyxJQUFJLElBQUs7QUFBVSxVQUFNLElBQUksUUFBUSxHQUFHLENBQUM7QUFBRyxNQUFFLElBQUksQ0FBQztBQUFHLFNBQUssQ0FBQyxFQUFFLEdBQUcsRUFBRSxHQUFHLEdBQUcsSUFBSSxNQUFNLE1BQU0sUUFBUSxRQUFRLE9BQU8sR0FBRyxNQUFNLEtBQUssQ0FBQyxJQUFJLEdBQUcsR0FBRyxLQUFLLEdBQUcsQ0FBQyxDQUFDLEdBQUcsS0FBSyxPQUFPLEVBQUUsTUFBTSxDQUFDLEVBQUUsRUFBRSxPQUFPLEdBQUcsQ0FBQyxHQUFHLE1BQU0sU0FBUyxHQUFHLEdBQUcsQ0FBQyxHQUFHLE1BQU0sQ0FBQyxNQUFNO0FBQUUsWUFBTSxJQUFJQSxNQUFLLElBQUksSUFBSSxDQUFDO0FBQUcsYUFBTyxDQUFDLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxHQUFHLENBQUMsQ0FBQztBQUFBLElBQUcsR0FBRyxLQUFLLE1BQU0sV0FBVyxNQUFNLE9BQU8sUUFBUSxHQUFHLEVBQUUsSUFBSSxLQUFLLEdBQUcsQ0FBQztBQUFHLE1BQUUsTUFBTSxDQUFDO0FBQUEsRUFBRztBQUNyaEIsTUFBSSxTQUFTLFFBQVEsS0FBTSxRQUFPLElBQUksSUFBSTtBQUFHLE1BQUksT0FBTyxLQUFLLEtBQUssSUFBSSxPQUFPLE9BQU8sUUFBUSxJQUFJLElBQUksTUFBTSxJQUFJLFFBQVEsS0FBSyxJQUFJLEVBQUcsR0FBRSxLQUFLLEtBQUssRUFBRSxHQUFHLENBQUMsSUFBSSxHQUFHLElBQUksSUFBSSxHQUFHLElBQUksQ0FBQyxJQUFJLE1BQU0sSUFBSSxDQUFDLEdBQUcsTUFBTSxPQUFPLEtBQUssSUFBSSxHQUFHLE1BQU0sT0FBTyxDQUFDO0FBQUcsTUFBSSxJQUFJLE9BQU8sSUFBSSxLQUFNLEdBQUUsS0FBSyxLQUFLLEVBQUUsR0FBRyxDQUFDLElBQUksR0FBRyxJQUFJLEtBQUssRUFBRSxHQUFHLE1BQU0sZUFBZSxDQUFDO0FBQzdULElBQUUsUUFBUTtBQUFHLFFBQU0sR0FBRztBQUFHLFNBQU8sTUFBTSxJQUFJLEVBQUU7QUFFNUMsTUFBSSxNQUFNLFFBQVEsS0FBSyxNQUFNO0FBQUUsV0FBTyxPQUFPLFFBQVEsS0FBSyxLQUFLLElBQUksTUFBTSxJQUFJLEVBQUUsSUFBSSxNQUFNLE9BQU87QUFBSSxXQUFPLE9BQU8sT0FBTyxPQUFPLEtBQUs7QUFBRyxRQUFJLE9BQU8sT0FBTyxVQUFVLElBQUssU0FBUSxVQUFVLEdBQUc7QUFBQSxhQUFZLE9BQU8sS0FBSyxVQUFVLEtBQUssUUFBUSxHQUFHO0FBQUU7QUFBUyxjQUFRLEtBQUssSUFBSSxHQUFHLFVBQVUsSUFBSSxDQUFDO0FBQUEsSUFBRztBQUFBLEVBQUU7QUFDclM7QUFDQSxJQUFNLFFBQVEsQ0FBQyxHQUFHLEdBQUcsR0FBRyxHQUFHLE1BQU0sRUFBRSxLQUFLLElBQUksSUFBSSxJQUFJLE1BQU0sSUFBSSxNQUFNLEdBQUcsQ0FBQyxLQUFLLEtBQUssR0FBRyxHQUFHLEdBQUcsR0FBRyxJQUFJLEtBQUssQ0FBQyxHQUFHLENBQUMsTUFBTSxNQUFNLElBQUksR0FBRyxHQUFHLEdBQUcsS0FBSyxHQUFHLENBQUM7QUFFOUksSUFBTSxRQUFRLENBQUMsR0FBRyxDQUFDO0FBQUcsU0FBUyxRQUFRLElBQUk7QUFBRSxRQUFNLElBQUksUUFBUSxFQUFFLElBQUksSUFBSSxHQUFHLElBQUksSUFBSSxHQUFHLElBQUksR0FBRyxJQUFJLEVBQUUsR0FBRyxJQUFJLElBQUksS0FBSyxDQUFDLE9BQU8sSUFBSSxJQUFJLEtBQUssRUFBRSxDQUFDLE1BQU0sS0FBSyxPQUFPLElBQUksQ0FBQyxHQUFHLE9BQU8sRUFBRSxDQUFDLElBQUksSUFBSSxNQUFNLEtBQUssT0FBTyxJQUFJLENBQUMsQ0FBQyxJQUFJLENBQUMsS0FBSyxJQUFJLEdBQUcsUUFBUSxHQUFHLElBQUksS0FBSyxHQUFHLEdBQUcsSUFBSSxLQUFLLElBQUksT0FBTyxLQUFLO0FBQUssUUFBTSxDQUFDLE1BQU0sRUFBRSxDQUFDLElBQUksTUFBTSxDQUFDLEtBQUs7QUFBRyxRQUFNLENBQUMsTUFBTSxFQUFFLENBQUMsSUFBSSxNQUFNLENBQUMsS0FBSztBQUFHLFNBQU87QUFBTztBQUM3VyxTQUFTLFFBQVEsR0FBRyxJQUFJO0FBQUUsUUFBTSxJQUFJLElBQUksTUFBTSxDQUFDLElBQUksV0FBVyxZQUFZLElBQUksSUFBSSxNQUFPLElBQUksT0FBTyxJQUFJLE9BQU8sS0FBSyxJQUFJLElBQUksSUFBSSxJQUFJLEdBQUcsSUFBSSxJQUFJLElBQUksQ0FBQyxJQUFJLE1BQU0sSUFBSSxHQUFHLFFBQVE7QUFBSyxNQUFJLEtBQUssSUFBSSxNQUFNLEVBQUUsQ0FBQyxHQUFHLElBQUksQ0FBQyxJQUFJLE1BQU0sS0FBSyxJQUFJLENBQUMsSUFBSTtBQUFLLE1BQUksS0FBSyxJQUFJLE1BQU0sRUFBRSxDQUFDLElBQUksR0FBRyxDQUFDLEdBQUcsTUFBTSxJQUFJLElBQUksS0FBSyxLQUFLLElBQUksSUFBSSxHQUFHLElBQUk7QUFBSyxRQUFNLElBQUksS0FBSyxJQUFJLE9BQU8sS0FBSztBQUFLLE1BQUksTUFBTSxJQUFJLEtBQUssSUFBSSxLQUFLO0FBQUcsTUFBSSxNQUFNLElBQUksS0FBSyxJQUFJLEtBQUs7QUFBRyxTQUFPO0FBQUs7QUFHeGEsSUFBTSxRQUFRLENBQUMsS0FBSyxJQUFJO0FBQVUsSUFBTSxNQUFNLE1BQU07QUFBRSxJQUFFLE9BQU8sQ0FBQyxDQUFDLEdBQUcsT0FBTyxHQUFHLEtBQUssQ0FBQztBQUFHLE1BQUksS0FBSztBQUFHLE1BQUksSUFBSTtBQUFHLE1BQUksTUFBTTtBQUFNLE9BQUs7QUFBRztBQUN0SSxTQUFTLE9BQU8sSUFBSSxNQUFNO0FBQ3hCLE1BQUksQ0FBQyxFQUFFLEtBQUssUUFBUTtBQUFFLE1BQUUsT0FBTyxDQUFDLENBQUMsR0FBRyxPQUFPLEdBQUcsS0FBSyxDQUFDO0FBQUcsUUFBSSxJQUFJO0FBQUcsUUFBSSxNQUFNO0FBQUEsRUFBTztBQUFFLFFBQU0sSUFBSSxFQUFFLEtBQUssRUFBRSxLQUFLLFNBQVMsQ0FBQztBQUFHLE1BQUksS0FBSztBQUFNLFFBQU0sT0FBTyxJQUFJLE1BQU0sQ0FBQyxJQUFJLFdBQVcsWUFBWSxJQUFJLElBQUksTUFBTyxJQUFJLE9BQU8sTUFBTSxPQUFPLEtBQUssSUFBSSxJQUFJLElBQUksSUFBSSxHQUFHLElBQUksSUFBSSxDQUFDLElBQUk7QUFDeFEsTUFBSSxRQUFRLEtBQUssSUFBSSxLQUFLLENBQUMsQ0FBQyxJQUFJLEtBQUssS0FBSyxDQUFDLElBQUksR0FBRyxJQUFJLElBQUksUUFBUSxLQUFLLENBQUMsSUFBSSxHQUFHLElBQUksSUFBSSxLQUFLO0FBQUUsU0FBSyxDQUFDLEtBQUssQ0FBQyxHQUFHLEtBQUssQ0FBQyxJQUFJLEdBQUcsSUFBSSxDQUFDO0FBQUcsUUFBSSxNQUFNO0FBQUEsRUFBTSxXQUFXLENBQUMsSUFBSSxPQUFPLE9BQU8sT0FBTyxJQUFJLElBQUksR0FBRztBQUFFLFFBQUksSUFBSSxLQUFLLElBQUksR0FBRyxJQUFJLElBQUksS0FBSyxDQUFDO0FBQUcsU0FBSyxDQUFDLE1BQU0sTUFBTSxLQUFLLElBQUksSUFBSSxJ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QUssT0FBTyxPQUFPLENBQUM7QUFBRyxRQUFNLE9BQU8sT0FBTyxHQUFHLEtBQUssVUFBVSxNQUFNLENBQUMsT0FBTyxDQUFDLFFBQVEsR0FBRyxLQUFLLENBQUMsSUFBSTtBQUFPLE9BQUssVUFBVSxJQUFJLE1BQU07QUFBRyxVQUFRO0FBQUcsTUFBSSxNQUFNLEtBQU0sSUFBRyxNQUFNLENBQUMsS0FBSyxRQUFRLElBQUksR0FBRyxNQUFNLENBQUMsQ0FBQztBQUFHO0FBQUUsVUFBTUYsS0FBSSxPQUFPLE9BQU87QUFBRyxPQUFHLElBQUlBLEdBQUU7QUFBRyxPQUFHLElBQUlBLEdBQUUsSUFBSSxJQUFJLEtBQUtBLEdBQUUsR0FBRyxDQUFDLEdBQUcsS0FBS0EsR0FBRSxJQUFJLEdBQUcsQ0FBQyxHQUFHQSxHQUFFLENBQUMsSUFBSSxLQUFLQSxHQUFFLEdBQUdBLEdBQUUsQ0FBQztBQUFHLGFBQVMsSUFBSSxHQUFHLElBQUlBLEdBQUUsR0FBRyxJQUFLLFNBQVEsSUFBSSxHQUFHLEVBQUU7QUFBQSxFQUFHO0FBQUUsTUFBSSxHQUFHLElBQUksUUFBUSxDQUFDLEdBQUcsT0FBUSxRQUFPO0FBQUcsd0JBQXNCLEtBQUs7QUFBRyxPQUFLO0FBQUcsUUFBTTtBQUVsZCxNQUFJLElBQUksR0FBRyxTQUFTO0FBQU8sUUFBTSxRQUFRLENBQUMsTUFBTSxTQUFTO0FBQUUsZUFBVztBQUFNLGlCQUFhLENBQUM7QUFBRyxRQUFJLFdBQVcsTUFBTTtBQUFFLFVBQUksQ0FBQyxFQUFHO0FBQVEsWUFBTSxLQUFLLFNBQVNBLEtBQUksT0FBTyxFQUFFLEdBQUcsSUFBSSxNQUFNQSxHQUFFLENBQUMsRUFBRTtBQUFJLGNBQVE7QUFBRyxZQUFNLElBQUksTUFBTUEsR0FBRSxDQUFDLEdBQUcsSUFBSSxVQUFVQSxHQUFFLElBQUksTUFBTSxDQUFDQSxHQUFFLEdBQUdBLEdBQUUsR0FBR0EsR0FBRSxDQUFDLENBQUMsSUFBSSxNQUFNLEtBQUssRUFBRSxLQUFLLEdBQUcsRUFBRSxJQUFJQSxHQUFFLElBQUksT0FBTyxFQUFFLE1BQU0sUUFBUTtBQUFHLGVBQVM7QUFBTyxVQUFJLEtBQUssSUFBSSxJQUFJLE9BQU8sS0FBSyxFQUFHLFVBQVMsRUFBRSxLQUFLLEdBQUcsVUFBVSxVQUFVLENBQUM7QUFBRyxXQUFLO0FBQUEsSUFBRyxHQUFHLElBQUk7QUFBQSxFQUFHLEdBQUcsTUFBTSxNQUFNLE9BQU8sT0FBTyxDQUFDLEdBQUcsTUFBTSxJQUFJLEVBQUUsY0FBYyxDQUFDO0FBQzdlLE1BQUksS0FBSyxZQUFZLEtBQUs7QUFBYSxtQkFBaUIsVUFBVSxNQUFNO0FBQUUsUUFBSSxDQUFDLEtBQUssV0FBVyxlQUFlLE1BQU0sS0FBSyxJQUFJLGNBQWMsRUFBRSxJQUFJLElBQUs7QUFBUSxTQUFLO0FBQVksU0FBSztBQUFhLFVBQU0sS0FBSyxJQUFJO0FBQUEsRUFBRyxDQUFDO0FBQUcsTUFBSSxNQUFNLElBQUk7QUFBRyxTQUFPLFFBQVEsQ0FBQyxNQUFNLElBQUksZUFBZSxNQUFNO0FBQUUsVUFBTSxJQUFJLElBQUk7QUFBRyxRQUFJLEtBQUssSUFBSSxJQUFJLEdBQUcsSUFBSSxHQUFHO0FBQUUsWUFBTTtBQUFHLFlBQU0sQ0FBQztBQUFBLElBQUc7QUFBQSxFQUFFLENBQUMsRUFBRSxRQUFRLENBQUMsQ0FBQztBQUN6VyxRQUFNLE9BQU8sQ0FBQyxHQUFHLE9BQU8sWUFBWTtBQUFFLFdBQU8sS0FBSyxVQUFVLEdBQUc7QUFBRSxXQUFLLEtBQUssQ0FBQyxHQUFHLE1BQU0sS0FBSyxJQUFJLElBQUksR0FBRyxJQUFJLEdBQUcsSUFBSSxLQUFLLElBQUksSUFBSSxHQUFHLElBQUksR0FBRyxDQUFDO0FBQUcsWUFBTSxJQUFJLEtBQUssTUFBTTtBQUFHLFVBQUk7QUFBRSxjQUFNRSxNQUFLLENBQUM7QUFBRyxhQUFLO0FBQUEsTUFBRyxRQUFRO0FBQUUsYUFBSyxDQUFDLEtBQUssS0FBSyxDQUFDLEtBQUssS0FBSztBQUFHLFlBQUksS0FBSyxDQUFDLElBQUksR0FBRztBQUFFLGdCQUFNLElBQUksUUFBUSxDQUFDLE1BQU0sV0FBVyxHQUFHLE1BQU8sS0FBSyxDQUFDLENBQUMsQ0FBQztBQUFHLGVBQUssS0FBSyxDQUFDO0FBQUEsUUFBRztBQUFBLE1BQUU7QUFBQSxJQUFFO0FBQUEsRUFBRTtBQUFHLFFBQU0sUUFBUSxJQUFJLENBQUMsS0FBSyxHQUFHLEtBQUssQ0FBQyxDQUFDO0FBQUcsT0FBSyxRQUFRLFFBQVE7QUFDdlk7QUFDQSxNQUFNO0FBQ04sSUFBSSxNQUFNLElBQUksT0FBTyxFQUFHLFFBQU8sTUFBTSxFQUFFLElBQUksR0FBRyxNQUFNLE9BQU8sU0FBUyxJQUFJLElBQUk7QUFBRSxTQUFPO0FBQUcsR0FBRyxJQUFJLFFBQVE7QUFBRSxTQUFPO0FBQU8sR0FBRyxRQUFRLFNBQVMsTUFBTTsiLAogICJuYW1lcyI6IFsiY3giLCAiYXQiLCAidHgiLCAidHkiLCAiY2FtIiwgImF0IiwgInN0IiwgIkUiLCAiY2FtIiwgImQiLCAiYXQiLCAib3BlbiIsICJFIiwgImxlbiIsICJMIiwgIllFTCIsICJFIiwgImN4IiwgImJlYXQiLCAiWUVMIiwgIlAiLCAiTiIsICJhdCIsICJzY29yZSIsICJkZiIsICJpZGYiLCAic3RpbGwiLCAic3RhcnQiLCAiciIsICJhdCIsICJzdCIsICJTIiwgInJ1YiIsICJtb3ZlIiwgInNwb3RzIiwgIlQiLCAiaGVyZSIsICJzYXkiLCAiYXQiLCAidHVybiIsICJQIiwgIlciLCAidGlwIiwgInNpbmNlIiwgIiQiLCAiJCQiLCAid2FsayIsICJQIiwgIm4iLCAibG9hZCIsICJ0Il0KfQo=
