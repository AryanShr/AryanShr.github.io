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
  { id: "river", name: "The River That Never Stops", bg: "#1f6fb2", ink: "#ffffff" },
  { id: "canyon", name: "Two-Day Canyon", bg: "#f28aa5", ink: "#37091a", mood: "warm" },
  { id: "storm", name: "Storm Pass", bg: "#4a4e69", ink: "#ffffff", mood: "storm" },
  { id: "jungle", name: "The Jungle With No Signs", bg: "#0b6e4f", ink: "#f2fff4" },
  { id: "camp4", name: "Camp Four", bg: "#c9a7eb", ink: "#26103d", mood: "dusk" },
  { id: "city", name: "The City of 50,000 Lights", bg: "#0b2545", ink: "#eaf3ff", mood: "night" },
  { id: "bench", name: "The Workbench", bg: "#f79d1e", ink: "#2a1602", mood: "warm", tag: "Skills" },
  { id: "ridge", name: "Flag Ridge", bg: "#bfe3f2", ink: "#0d2836", mood: "cold", tag: "Achievements" },
  { id: "edge", name: "The Edge of the Map", bg: "#f3f5f7", ink: "#1a2238", tag: "Contact" }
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
var RISE = `float rise(float z){ float d = clamp((z - R.x - R.y)/R.z, 0., 1.), u = d - 1., e = clamp((R.w - z)/2., 0., 1.); return (1. + 2.4*u*u*u + 1.4*u*u)*e; } // the near side is a straight crease, so the layers never cross while it folds
float front(vec3 P){ return P.z - F + (sin(P.x*1.3 + P.z*.7)*.5 + sin(P.x*2.9 - P.z*2.1)*.26 + sin(P.x*.55)*.6)*.8; }`;
var VS_LAND = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec4 n; layout(location=2) in vec4 a; layout(location=3) in vec3 b;
uniform mat4 VP; uniform vec3 C, S; uniform float Z, F; uniform vec4 R; uniform vec2 D;
out vec3 A, B, P; out vec2 U; out float r; flat out float M;
${RISE}
void main(){ vec3 q = p*S + C; P = vec3(q.x, q.y, q.z + Z); r = rise(P.z + (a.w*255. - 128.)/16.); U = vec2(q.x/D.x + .5, -q.z/D.y); M = floor(n.w*127. + .5); A = a.rgb; B = b; P.y *= r; if (M > 3.5) P.y += q.y*.035*(1. - clamp(r, 0., 1.)); gl_Position = VP*vec4(P, 1.); }`;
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
  p8(v, b8, 15, 20);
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
    const vao = gl.createVertexArray(), bufs = [gl.createBuffer(), gl.createBuffer()];
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufs[0]);
    gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.SHORT, true, 20, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.BYTE, true, 20, 8);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 20, 12);
    if (!h.table) {
      gl.enableVertexAttribArray(3);
      gl.vertexAttribPointer(3, 3, gl.UNSIGNED_BYTE, true, 20, 16);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bufs[1]);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, h, bufs };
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
    quality: 1,
    stats: { draws: 0, tris: 0 },
    async room(id, base, v = "") {
      const [d, lm, ln] = await Promise.all([unpack(`${base}${id}.bin${v}`), picture(`${base}${id}.webp${v}`), picture(`${base}${id}-day.webp${v}`)]), m = mesh(d), p = d.h.probes, on = [], off = [];
      for (let i = 0; i < p.length; i += 6) {
        on.push(p[i], p[i + 1], p[i + 2]);
        off.push(p[i + 3], p[i + 4], p[i + 5]);
      }
      rooms[id] = { ...m, lm, ln, drop() {
        for (const b of m.bufs) gl.deleteBuffer(b);
        gl.deleteVertexArray(m.vao);
        gl.deleteTexture(lm);
        gl.deleteTexture(ln);
        delete rooms[id];
      }, on: new Float32Array(on), off: new Float32Array(off) };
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
      gl.viewport(0, 0, Math.round(canvas.width * E2.quality), Math.round(canvas.height * E2.quality));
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
  const d = Math.min(1, Math.max(0, (z - R[0] - R[1]) / R[2])), u = d - 1, e = Math.min(1, Math.max(0, (R[3] - z) / 2));
  return (1 + 2.4 * u * u * u + 1.4 * u * u) * e;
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
var world = (s, n, walked, open2 = 1) => ({ roll: [roll(s, n, open2).z, 0.7, 5.6, Math.max(walked + 3.4, -(s * L) + 0.6 - 6.5 * Math.sin((s - Math.floor(s)) * Math.PI))], front: open2 < 1 ? mix(2, -(s * L + L - 0.6), clamp(open2 * 1.25 - 0.25)) : -(s * L + L - 0.6), walked, ink: [0.13, 0.17, 0.29] });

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
  if (o.flag) E2.put("banner", M);
  return M;
}
var APART = { heart: [-0.92, 0.3, 0.45], chip: [0.95, -0.28, 0.55], box: [1.2, 0.3, -0.1], beads: [0, -0.2, 0], head: [0, 0.34, 0], eye: [-0.1, 0.04, 0.62], star: [0, 0.2, 0], voice: [0.92, -0.05, 0.4], ears: [0, 0.08, 0], hand: [0.5, 0.02, 0.12], feet: [0.2, -0.26, 0.1] };
function robot(E2, o) {
  const t = o.t, k = o.k ?? 0, a = o.step ?? 0, n = o.friend ? 3.5 : o.n, c = o.paint ?? VERMILION, b = o.boom ?? 0, bob = Math.abs(Math.sin(a)) * 0.05 * k + (n ? Math.sin(t * 2.4) * 0.012 : 0), dead = n < 1;
  const M = mul(trs(o.x, o.y, o.z, 0, o.yaw ?? 0, 0, o.s ?? 1), trs(0, 0.62 + bob - (o.tilt ? 0.3 * Math.sin(o.tilt) : 0) + b * 0.42, 0, 0, 0, Math.sin(a) * 0.05 * k + (o.tilt ?? 0)));
  const off = (key, B, side = 1, at2 = [0, 0, 0]) => {
    if (!b) return B;
    const v = APART[key], h = o.hot === key ? 1 : 0, w = Math.sin(t * 1.6 + v[0] * 3 + v[1] * 5) * 0.03, g = b * (1 + h * 0.12), m = mul(B, trs(v[0] * g * side, v[1] * g + w * b, v[2] * g + h * 0.12 * b));
    if (o.at) o.at[key] = apply(m, ...at2);
    return h ? mul(mul(m, trs(at2[0], at2[1], at2[2], 0, 0, 0, 1 + 0.22 * b)), trs(-at2[0], -at2[1], -at2[2])) : m;
  };
  const limb2 = b < 0.3;
  for (const i of [0, 1]) {
    const s = i ? 1 : -1, q = Math.sin(a + i * Math.PI), f = [0.18 * s, -0.5 - bob + Math.max(0, Math.cos(a + i * Math.PI)) * 0.13 * k, q * 0.2 * k];
    if (limb2) E2.put("rod", mul(M, rod([0.17 * s, -0.24, 0], f, 0.06)), [0.1, 0.07, 0.065]);
    E2.put("rfoot", mul(off("feet", M, s, f), trs(f[0], f[1], f[2])), c);
  }
  E2.put("rbody", b && o.hot === "drop" ? mul(M, trs(0, 0, 0, 0, 0, 0, 1 + 0.1 * b)) : M, c);
  if (o.at) o.at.drop = apply(M, 0, 0, 0.3);
  if (n >= 1) {
    const u = t * 1.1 % 1, p = u < 0.12 ? u / 0.12 : u < 0.3 ? 1 - (u - 0.12) / 0.18 : 0;
    E2.put("rheart", mul(off("heart", M, 1, [0, 0, 0.3]), trs(0, 0, 0, 0, 0, 0, (1 + p * 0.12) * (1 + b * 0.9))), [1, 1, 1], 0.2 + p);
  }
  if (n >= 2) E2.put("rcode", off("chip", M, 1, [0, -0.25, 0.28]));
  if (n >= 12) E2.put("rscarf", M, [0.78, 0.03, 0.05]);
  if (n >= 6) E2.put("rcrate", off("box", M, 1, [0, 0, -0.46]));
  if (n >= 8) E2.put("rbeads", mul(off("beads", M, 1, [0, -0.27, 0]), trs(0, 0, 0, 0, b * t * 0.3, 0, 1 + b * 0.35, 1, 1 + b * 0.35)));
  const L2 = o.look ?? [0, 0], hd = off("head", mul(M, trs(0, 0.36, 0, dead ? 0.42 : -clamp(L2[1], -1, 1) * 0.16, clamp(L2[0], -1, 1) * 0.42, dead ? 0.24 : Math.sin(t * 1.3) * 0.03)));
  E2.put("rhead", hd, c);
  if (n >= 3) {
    const bl = 1 - (o.shut ?? (t * 0.27 % 1 > 0.965 ? 0.9 : 0)), ey = off("eye", hd, 1, [0, 0.3, 0.37]);
    E2.put("reye", mul(ey, trs(0, 0.3 * (1 - bl), 0, 0, 0, 0, 1, bl, 1)));
    E2.put("pupil", mul(ey, trs(clamp(L2[0], -1, 1) * 0.075, 0.3 + clamp(L2[1], -1, 1) * 0.06, 0.41, 0, 0, 0, 0.075, 0.075 * bl, 0.02)));
  } else E2.put("rcross", hd);
  if (n >= 4) E2.put("rstar", off("star", hd, 1, [0, 1.05, 0]), [1, 1, 1], 0.1 + 0.1 * Math.sin(t * 3));
  if (n >= 9) E2.put("rvoice", mul(off("voice", hd, 1, [0, 0.16, 0.37]), trs(0, 0, 0, 0, 0, 0, 1 + b * 0.6, (1 + b * 0.6) * (1 + (o.talk ?? 0) * 0.5 * Math.sin(t * 19)), 1)), [1, 1, 1], 0.1);
  if (n >= 11) E2.put("rears", mul(off("ears", hd, 1, [0.62, 0.31, 0]), trs(0, 0, 0, 0, 0, 0, 1 + b * 0.55, 1, 1)));
  if (n >= 7 || o.friend) for (const i of [0, 1]) {
    const s = i ? 1 : -1, w = o.arms?.[i] ?? [0.56 * s, -0.24, 0.14 + Math.sin(a + i * Math.PI) * 0.2 * k], m = [0.5 * s, (w[1] + 0.12) / 2 - 0.02, w[2] / 2 - 0.06];
    if (limb2) {
      E2.put("rod", mul(M, rod([0.38 * s, 0.12, 0], m, 0.05)), [0.1, 0.07, 0.065]);
      E2.put("rod", mul(M, rod(m, w, 0.05)), [0.1, 0.07, 0.065]);
    }
    E2.put("rhand", mul(off("hand", M, s, w), trs(w[0], w[1], w[2], 0, 0, s * 0.2)), c);
  }
  return M;
}

// src/life.js
var RED = hexLin("#f0442b");
var YEL2 = hexLin("#ffc42e");
var WHITE = [0.92, 0.93, 0.95];
var S = { kills: 0, down: {}, reg: null, regAt: -9, sky: null, skyAt: -9, cham: 0, chamAt: -9, flag: 0, pay: { caps: [], flash: -9 }, ask: null, askAt: -9, gate: null, gateAt: -9, odd: 0.4, bot: false, line: [], lineAt: 0, part: null, partText: "", tags: [], say: null, sayAt: -9 };
var ids = Object.fromEntries(CHAPTERS.map((c, i) => [c.id, i]));
var PAINT = { swamp: "#2f9e44", ridge: "#f0442b", river: "#ff8a3d", canyon: "#ffc42e", storm: "#ffd23f", jungle: "#ff7a59", camp4: "#f0442b", city: "#ffb3d1", bench: "#f0442b", edge: "#f0442b" };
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
      if (u > 0.3) E2.glow(trs(x - r * 0.2, y * u + r * 0.56, z + oz + r * 0.8, -0.74, 0, 0, r, r, 1), c, 0, 0, soft, 0, k * u);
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
      const a = (i - 2) * 0.32;
      K.put("heart", him[0] + a, him[1] + 2.72 + 0.07 * Math.cos(a * 4) + (o.hop > 0.05 ? 0.05 : 0), him[2], -0.4, 0, 0, 0.25, [0.85, 0.05, 0.05], 0.12);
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
          K.tag(P2[j][0], P2[j][1] + 0.34, P2[j][2], sky.names[n + 1], n ? "more" : "");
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
    const R = o.spots?.river ?? [], C = ["#f0442b", "#ffc42e", "#1f6fb2", "#0b6e4f", "#ff8a3d"], N2 = 16;
    if (R.length) for (let i = 0; i < N2; i++) {
      const u = (o.t * 0.034 + i / N2) % 1, p = along(R, u), q = along(R, Math.min(1, u + 0.02)), k = smooth(0, 0.05, u) * smooth(1, 0.95, u) * 0.86, x2 = p[0] + Math.sin(i * 5) * 0.34, z2 = p[1] + Math.cos(i * 3) * 0.24, y2 = o.y(x2, z2) + 0.05 + 0.03 * Math.sin(o.t * 2 + i), rx = Math.sin(o.t * 1.6 + i) * 0.07, ry = -Math.atan2(q[1] - p[1], q[0] - p[0]) + Math.sin(i * 7) * 0.5, rz = Math.sin(o.t * 1.9 + i) * 0.06;
      K.put("ledger", x2, y2, z2, rx, ry, rz, k);
      K.put("band", x2, y2, z2, rx, ry, rz, k, hexLin(C[i % 5]));
    }
    for (const [x2, y2, z2, r] of o.spots?.wheels ?? []) K.put("mill", x2, y2 - 0.25, z2, -o.t * 1.1, r, 0, 0.86);
    const n = o.main ? Math.min(9, 3 + Math.floor(o.stay * 1.4)) : 3, x = 2.55, z = -6.5, y = o.y(x, z);
    for (let i = 0; i < n; i++) K.put("ledger", x, y + i * 0.05, z, 0, 0.3 + Math.sin(i * 4) * 0.12, 0, 0.8);
    K.put("band", x, y + (n - 1) * 0.05, z, 0, 0.3 + Math.sin((n - 1) * 4) * 0.12, 0, 0.8, RED);
    if (o.main) {
      K.tag(-3.5, 1, -12.4, "1M+ rows a month");
      K.tag(x, y + 0.95, z, "Reports, done", "good");
    }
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
      K.tag(q[0] + 0.2, q[1] + 0.75, q[2], `Old way: still walking, ${(d * 100).toFixed(1)}% there`);
      K.tag(0.2, deck + 1.9, -8.6, n ? `New way: ${n} paid out` : "New way: paying out", "good");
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
    if (o.main) {
      if (P2.flashText) K.tag(b[0], b[1] + 1.2, b[2], P2.flashText[0], P2.flashText[1]);
      else if (P2.sent) K.tag(b[0], b[1] + 1.2, b[2], `${P2.paid} paid, ${P2.dup} ignored`, "good");
      if (P2.sent) K.tag(a[0], a[1] + 0.75, a[2], `${P2.sent} sent`);
    }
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
      robot(E2, { x: p[0], y: p[1] + (g && S.gate ? Math.abs(Math.sin(o.t * 8)) * 0.15 : 0), z: p[2], yaw: g ? 0.2 : r + Math.sin(o.t * 0.8 + i) * 0.3, t: o.t + i * 1.7, n: 7, s: 0.62 * u, paint: hexLin(C[i]), look: [Math.sin(o.t * 0.9 + i * 2), 0.1], arms: i === 1 && g && !S.gate ? [[-0.5, 0.5, 0.35], [0.5, 0.5, 0.35]] : [[-0.45, -0.12 + 0.1 * Math.sin(o.t * 9 + i), 0.4], [0.45, -0.12 + 0.1 * Math.cos(o.t * 9 + i), 0.4]], friend: true });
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
  bench(K, o, E2) {
    const t = o.spots?.table;
    if (!t) return;
    ["#ff8a5c", "#2f7fd0", "#1f9a62", "#ffc42e"].forEach((c, i) => {
      const x = -3.4 + i * 1.05, z = -11.3 - Math.sin(i * 1.1) * 0.3, y = o.y(x, z), p = K.pos(x, y, z), hot = S.part === "bots" && o.boom > 0.7;
      K.shade(x, y, z, 0.4);
      robot(E2, { x: p[0], y: p[1] + (hot ? Math.abs(Math.sin(o.t * 6 + i)) * 0.3 : 0), z: p[2], yaw: 0.1 - i * 0.12, t: o.t + i, n: 7, s: 0.62 * K.up(z), paint: hexLin(c), look: [Math.sin(o.t + i), 0.1], friend: true });
      if (o.parts && i === 1) o.parts.bots = [p[0] + 0.5, p[1] + 1.1, p[2]];
    });
    K.glow(t[0], t[1] + 1.6, t[2], 3.2, [1, 0.72, 0.35], 0.16);
    if (o.main && o.parts && S.part && o.parts[S.part] && o.boom > 0.7) {
      const p = o.parts[S.part];
      S.tags.push({ p: [p[0], p[1] + 0.62, p[2]], text: S.partText, kind: "good" });
    }
    birds(K, o.t, 1.6, 4.4, -11.5, [0.6, 0.2, 0.02]);
  },
  edge(K, o) {
    const P2 = S.line;
    for (let i = 1; i < P2.length; i++) if (i % 3 !== 0) {
      const a = P2[i - 1], b = P2[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (d < 2) K.put("slab", (a[0] + b[0]) / 2, 0.03, (a[1] + b[1]) / 2, 0, -Math.atan2(b[1] - a[1], b[0] - a[0]), 0, [d * 1.05, 0.02, 0.1], RED);
    }
    const clear = (x, z) => {
      let d = 9;
      for (let j = 0; j < P2.length; j += 2) d = Math.min(d, Math.hypot(P2[j][0] - x, P2[j][1] - z));
      return d;
    }, room = (x, z) => smooth(0.9, 1.7, Math.min(Math.hypot(x - o.him[0], z - o.him[2]), Math.hypot(x - o.bot[0], z - o.bot[2])));
    for (let i = 7; i < P2.length; i += 8) {
      const p = P2[i], q = P2[i - 1], dx = p[0] - q[0], dz = p[1] - q[1], l = Math.hypot(dx, dz) || 1, s = (i / 8 | 0) % 2 ? 1 : -1, h = i * 7919 % 97 / 97, side = 1.15 + h * 0.6, x = p[0] - dz / l * side * s, z = p[1] + dx / l * side * s, u = (o.still ? 1 : backOut(clamp((o.t - p[2]) / 0.7))) * room(x, z) * 0.86;
      if (Math.abs(x) > 6.2 || z > -1.9 || z < -20 || u < 0.03 || clear(x, z) < 0.72) continue;
      const kind = Math.floor(i / 8) % 6, c = [[0.35, 0.68, 0.3], [0.2, 0.55, 0.6], [0.95, 0.55, 0.35], [0.55, 0.4, 0.8]][Math.floor(h * 4)];
      K.shade(x, 0, z, 0.55 * u, 0.4);
      if (kind === 0 || kind === 3) K.put("dtree", x, 0, z, 0, h * 6, 0, (1.15 + h * 0.6) * u);
      else if (kind === 1) K.put("hill", x, 0, z, 0, h * 6, 0, (0.95 + h * 0.5) * u, c);
      else if (kind === 2) K.put("dhut", x, 0, z, 0, h - 0.5, 0, 1.25 * u, [0.9, 0.12, 0.05]);
      else if (kind === 4) K.put("dflag", x, 0, z, 0, 0.2, 0, 1.3 * u, c);
      else {
        K.put("hill", x, 0, z, 0, h * 6, 0, 0.6 * u, c);
        K.put("dtree", x + 0.75, 0, z + 0.2, 0, h * 3, 0, 0.7 * u);
      }
    }
    const e = P2[P2.length - 1];
    if (e) K.put("pencil", e[0], 0.05, e[1], -0.35, 0, -0.5, 1.25);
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
  ["ai ai ml machine learning llm llms genai generative rag agent agents agentic mcp claude prompt model models", "A plain-English query engine, VS Code extensions and Claude plugins for developers, and a model that spots odd behaviour. Tools: Claude Code, MCP, RAG, pgvector, scikit-learn and PyTorch.", "SELECT name FROM projects WHERE area = 'ai'", "LLMs, agents, ML"],
  ["query engine nl2sql sql natural language english question questions embeddings embedding pgvector graph traversal schema metadata enrichment retrieval works", "He built the pipeline that turns a plain question into SQL. pgvector embeddings find the tables and graph traversal links them, across 19 databases and 1,900+ tables with no foreign keys.", "SELECT step FROM query_engine ORDER BY step", "Question in, SQL out"],
  ["measure measured measurement metric metrics proof prove evidence accuracy accuracy accurate accurate precision recall false positive positives rate evaluate evaluated evaluation benchmark percent 98 25", "Good interview question. I only know the headline number. Email him and ask how it was measured.", "SELECT method FROM metrics -- ask him", "Ask him that"],
  ["payment payments idempotent idempotency duplicate outbox inbox requests transaction transactions card retry retries distributed consistency upi", "500,000+ API, payment and card requests a day, on the Outbox-Inbox pattern across three databases. A repeat never pays twice.", "SELECT id FROM requests WHERE paid > 1 -- 0 rows", "Paid once, every time"],
  ["java spring boot backend microservices api rest service", "Java and Spring Boot are his main tools: microservices across four enterprise fintech and banking platforms with 10,000+ concurrent users.", "SELECT stack, users FROM platforms WHERE stack ~ 'spring'", "10,000+ at once"],
  ["best biggest favourite favorite proudest greatest top hardest impressive project projects built build", "His query engine, which turns plain questions into SQL across 19 databases and 1,900+ tables with no foreign keys.", "SELECT name FROM projects ORDER BY difficulty DESC LIMIT 1", "1,900+ tables, one question"],
  ["fintech finance financial banking bank banks domain industry experience platforms clients", "Yes. Four enterprise fintech and banking platforms with 10,000+ concurrent users, including mobile banking, student lending and finance analytics.", "SELECT platform, users FROM platforms WHERE domain = 'fintech'", "4 platforms"],
  ["kubernetes docker aws cloud devops cicd pipeline terraform infrastructure linux nginx jenkins deploy deployment k8s", "Yes. 15+ containerised services on Docker, Kubernetes, Nginx and AWS. Deployment lead time down 40%, recovery time down 35%.", "SELECT service, status FROM containers", "Yes. 15+ services"],
  ["kafka redis streaming events queue cache realtime analytics", "Kafka at 10,000+ events a minute with Redis caching on a planning and analytics platform. Query latency fell 70%.", "SELECT avg(events_per_min) FROM streams", "10,000+ a minute"],
  ["fraud detection isolation forest anomaly attestation liveness spoof", "Device attestation, liveness checks and an Isolation Forest that scores behaviour. Together they block 98% of automated and spoofed attempts.", "SELECT layer, blocked FROM defences", "98% blocked"],
  ["loan loans app lending lend micro disbursement payout payouts student money", "Student loans of $35 to $500, paid out in under 5 minutes. It used to take 2 days.", "SELECT before, after FROM payouts WHERE product = 'micro loan'", "2 days to 5 minutes"],
  ["mobile banking app android ios react native flutter bank", "He leads full-stack architecture for a regional bank's mobile app: 50,000+ users, React Native in front, a Spring Boot BFF behind.", "SELECT app, users FROM platforms WHERE kind = 'mobile'", "50,000+ users"],
  ["frontend react angular nextjs next javascript ui web gfial", "React, React Native, Angular and Next.js. His first internship, at GFIAL in 2022, was frontend.", "SELECT skill FROM skills WHERE area = 'frontend'", "React, Angular, Next.js"],
  ["research intern internship bits pilani spatial cognition paper", "Research intern at BITS Pilani, Goa campus, June to July 2023, studying spatial cognition to automate industrial processes.", "SELECT topic, lab FROM research", "BITS Pilani, 2023"],
  ["malware gan gans diffusion pytorch adversarial antivirus final year deep learning", "His final-year project used GANs and diffusion models to mutate malware samples, stress-testing antivirus detection so it can be hardened.", "SELECT project FROM projects WHERE stack ~ 'pytorch'", "GANs vs antivirus"],
  ["where live based location city pune relocate relocation remote hybrid onsite india move", "Pune, India. Open to on-site, hybrid or remote work across India.", "SELECT city, open_to FROM people WHERE id = 1", "Pune, India"],
  ["hire hiring available open looking opportunity opportunities vacancy join recruit notice", "Yes, he is open to AI/ML engineer roles. His email is at the end of this page.", "SELECT open_to_work FROM people WHERE id = 1", "Yes. Say hello."],
  ["contact email reach linkedin github message talk", "Email, LinkedIn and GitHub are at the end of this page, under Contact.", "SELECT channel FROM contacts", "Under Contact"],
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
function initDemos({ st: st2, S: S2, say: speak, rub: rub2, mail: mail2, partsAt: partsAt2, room, height, url, wake, act: move2 }) {
  const spots2 = [], T2 = () => st2.clock, spot = (o) => spots2.push({ ...o, key: o.at + spots2.length }), on = (id) => CHAPTERS[Math.round(st2.s)]?.id === id, here2 = (box) => on(box.closest(".ch").dataset.place), act = (box, ...a) => {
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
    src.addEventListener("scroll", () => {
      out.scrollTop = src.scrollTop;
    }, { passive: true });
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
      if (on("swamp") && !st2.paused && T2() - S2.chamAt > 3.2) next();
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
    ORDER.forEach((f, i) => spot({ at: "ridge", p: () => room("ridge")?.spots?.flags?.[f], r: 1, over: (on2) => {
      held = on2 ? i : -1;
      if (on2) light(i);
      wake(1.5);
    } }));
    plays.ridge = { box: $("#d-flags"), run: () => {
      tour = T2();
    } };
    setInterval(() => {
      if (on("ridge")) {
        light(held >= 0 ? held : st2.paused ? 0 : Math.floor(Math.max(0, T2() - tour) / 2.2) % rows.length);
      } else rows.forEach((r) => r.classList.remove("on"));
    }, 150);
  }
  {
    const box = $("#d-pay"), P2 = S2.pay, n = { sent: 0, paid: 0, dup: 0 }, later = (sec, fn) => setTimeout(fn, sec * 1e3), show = () => {
      $("#p-sent").textContent = n.sent;
      $("#p-paid").textContent = n.paid;
      $("#p-dup").textContent = n.dup;
      Object.assign(P2, n);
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
      const x = bee.tick(), city = on("city");
      if (city && !model) learn();
      if (!city) {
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
    const box = $("#d-parts"), rows = $$("li", box);
    let held = -1, from = 0, now = -1;
    const light = (i) => {
      if (i === now) return;
      now = i;
      S2.part = i < 0 ? null : rows[i].dataset.part;
      S2.partText = i < 0 ? "" : $("b", rows[i]).textContent;
      rows.forEach((r, k) => r.classList.toggle("on", k === i));
      wake(1);
    };
    rows.forEach((r, i) => {
      r.addEventListener("pointerenter", () => {
        held = i;
        light(i);
      });
      r.addEventListener("pointerleave", () => {
        held = -1;
        from = T2() - i * 1.9;
      });
      r.addEventListener("focusin", () => {
        held = i;
        light(i);
      });
      r.addEventListener("focusout", () => {
        held = -1;
      });
      spot({ at: "bench", p: () => {
        const q = partsAt2[r.dataset.part];
        return q && [q[0], q[1], q[2] + CHAPTERS.findIndex((c) => c.id === "bench") * L];
      }, r: 0.55, over: (o) => {
        held = o ? i : -1;
        if (o) light(i);
      } });
    });
    plays.bench = { box, run: () => {
      from = T2();
    } };
    setInterval(() => {
      if (!on("bench")) {
        if (now >= 0) light(-1);
        return;
      }
      light(held >= 0 ? held : st2.paused ? 0 : Math.floor(Math.max(0, T2() - from) / 1.9) % rows.length);
    }, 150);
  }
  {
    const box = $("#d-write"), links2 = $$("[data-mail]"), subject = (t) => links2.forEach((a) => {
      a.href = `mailto:${mail2}?subject=${encodeURIComponent(t)}`;
    }), btns = $$("[data-s]", box);
    btns.forEach((b) => b.addEventListener("click", () => {
      btns.forEach((o) => o.setAttribute("aria-pressed", o === b));
      subject(b.dataset.s);
    }));
    subject("Hello from your site");
    const copy = $("#copy");
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(mail2);
        copy.textContent = "Copied";
      } catch {
        copy.textContent = mail2;
      }
      setTimeout(() => {
        copy.textContent = "Copy my address";
      }, 2600);
    });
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
    else S2.say = null;
    if (id === "stars") load(url("assets/data/anime.txt")).catch(() => {
    });
  } };
}

// src/game.js
var KEY = { a: 4, d: 7, w: 26, esc: 41 };
function initGame({ url, busy: busy2, over }) {
  const open2 = document.querySelector("#play");
  if (!open2) return;
  if (typeof WebAssembly === "undefined" || typeof HTMLDialogElement === "undefined") {
    open2.remove();
    return;
  }
  let box, stage, note, script, game = null, run = 0;
  const build = () => {
    box = document.createElement("dialog");
    box.className = "game";
    box.setAttribute("aria-labelledby", "game-title");
    box.innerHTML = `<div class="gamebar"><h2 id="game-title">RoboSlayer</h2><p><span class="mouse"><kbd>A</kbd> and <kbd>D</kbd> run, <kbd>W</kbd> jumps, click to aim and shoot.</span><span class="touch">Run and jump with the buttons, tap to shoot. It\u2019s easier with the phone on its side.</span> Three headshots stop a robot.</p><button type="button" class="tag" data-k="close">Close</button></div><div class="gamestage"></div><p class="gamenote" role="status"></p><div class="gamepad touch"><span><button type="button" data-s="a" aria-label="Run left">\u25C0</button><button type="button" data-s="d" aria-label="Run right">\u25B6</button></span><button type="button" data-s="w">Jump</button></div>`;
    document.body.append(box);
    stage = box.querySelector(".gamestage");
    note = box.querySelector(".gamenote");
    box.querySelector("[data-k=close]").addEventListener("click", () => box.close());
    box.addEventListener("click", (e) => {
      if (e.target.closest?.("[data-k=again]")) start2();
    });
    box.addEventListener("keydown", (e) => {
      const press = e.target.closest?.("button") && (e.key === " " || e.key === "Enter");
      if (!press && [" ", "PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) e.preventDefault();
    }, true);
    box.addEventListener("wheel", (e) => {
      if (box.scrollHeight <= box.clientHeight) e.preventDefault();
    }, { passive: false });
    box.addEventListener("close", () => {
      run++;
      quit();
      stage.replaceChildren();
      busy2(false);
      over();
      open2.focus();
    });
    for (const b of box.querySelectorAll("[data-s]")) {
      const press = (on) => (e) => {
        e.preventDefault();
        game?._port_key?.(KEY[b.dataset.s], on);
      };
      b.addEventListener("pointerdown", (e) => {
        b.setPointerCapture?.(e.pointerId);
        press(1)(e);
      });
      for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) b.addEventListener(t, press(0));
      b.addEventListener("contextmenu", (e) => e.preventDefault());
    }
  };
  const quit = () => {
    const g = game;
    game = null;
    if (g) try {
      g._port_key(KEY.esc, 1);
      g._port_key(KEY.esc, 0);
      g.setPaused?.(false);
    } catch {
    }
  };
  const start2 = async () => {
    const mine = ++run;
    quit();
    if (note.contains(document.activeElement)) box.querySelector("[data-k=close]").focus();
    note.textContent = "Loading the game, about 3 MB\u2026";
    const canvas = document.createElement("canvas");
    canvas.tabIndex = 0;
    canvas.setAttribute("aria-label", "RoboSlayer, a side-scrolling shooter");
    stage.replaceChildren(canvas);
    try {
      script ??= new Promise((ok, no) => {
        const s = document.createElement("script");
        s.src = url("assets/game/roboslayer.js");
        s.onload = ok;
        s.onerror = () => {
          script = null;
          no(new Error("script"));
        };
        document.head.append(s);
      });
      await script;
      if (mine !== run) return;
      let begun = false, ended = false;
      const g = await globalThis.createRoboSlayer({ canvas, locateFile: (f) => url("assets/game/" + f), print() {
      }, onExit: () => {
        ended = true;
        if (mine !== run || !begun) return;
        game = null;
        stage.replaceChildren();
        note.innerHTML = 'The robots win this round. <button type="button" class="btn" data-k="again">Play again</button>';
        note.querySelector("button").focus();
      } });
      if (mine !== run) {
        if (!ended) {
          game = g;
          quit();
        }
        return;
      }
      if (ended) {
        stage.replaceChildren();
        note.textContent = "This browser can\u2019t run the game. The film shows how it plays.";
        return;
      }
      begun = true;
      game = g;
      note.textContent = matchMedia("(hover: none)").matches ? "Tap the picture to start." : "Click the picture to start.";
      canvas.addEventListener("pointerdown", () => {
        note.textContent = "";
      }, { once: true });
      canvas.focus();
    } catch {
      if (mine === run) note.innerHTML = 'The game did not load. <button type="button" class="btn" data-k="again">Try again</button>';
    }
  };
  open2.addEventListener("click", () => {
    if (!box) build();
    busy2(true);
    box.showModal();
    start2();
  });
  open2.hidden = false;
  return { get game() {
    return game;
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
var links = $$2(".trail ol a");
var mains = ["home", "about", "journey", "skills", "achievements", "contact"].map((id) => document.getElementById(id));
var plains = $$2(".plain");
var wide = matchMedia("(min-width: 900px)");
var calm = matchMedia("(prefers-reduced-motion: reduce)");
var N = CHAPTERS.length;
var LAST = N - 1;
var PAL = CHAPTERS.map((c) => hexRgb(c.bg));
var idOf = (i) => CHAPTERS[i].id;
var HOLD = [0.2, 0.5, 0.5, 0.45, 0.5, 0.45, 0.4, 0.45, 0.45, 0.5, 0.5, 0.45, 0.8, 0.7, 0.5];
var STAND = { camp: 7.5, beach: 8.9, machine: 8.4, hands: 8.4, stars: 8.6, swamp: 7.6, ridge: 8.4, river: 5.3, canyon: 4.3, storm: 7.8, jungle: 7.2, camp4: 4.9, city: 6.4, bench: 6.2, edge: 4.6 };
var BOT = { camp: [-1.55, 0.6], beach: [-1.6, 0.6], machine: [1.3, 0.4], hands: [-1.3, 0.4], stars: [-1.3, 0.4], swamp: [-1.3, 0.4], ridge: [-1.25, 0.4], river: [-1.3, 0.3], canyon: [-1.3, 0.1], storm: [1.3, 0.4], jungle: [-1.25, 0.4], camp4: [-1.3, 0.2], city: [-1.3, 0.4], bench: [-3.75, -1.7], edge: [-1.35, 0.2] };
var ALSO = { 6: "First job: a real backpack", 9: "Leading the way: he carries the flag" };
var GAIN = { 1: "a heartbeat", 2: "instructions", 3: "an eye", 4: "taste", 5: "a new coat", 6: "a strong back", 7: "hands", 8: "a memory", 9: "a voice", 10: "friends", 11: "a sixth sense", 13: "a red scarf" };
var has = (k) => k < 12 ? Math.max(0, k) : k < 13 ? 11 : 12;
var st = { paused: calm.matches, clock: 0, wake: 0, s: 0, g: STAND.camp, i: 0, q: 0, react: null, hot: null };
var ptr = { x: 0, y: 0, on: false, seen: -9 };
var SHOT = { camp: [0.62, -0.24, 1], beach: [0.62, -0.26, 1], machine: [0.76, -0.32, 1], hands: [0.47, -0.12, 1.04], stars: [0.5, -0.26, 1.02], swamp: [0.7, -0.2, 1], ridge: [0.5, -0.32, 1.02], river: [0.9, -0.14, 1], canyon: [0.52, -0.36, 1.02], storm: [0.6, -0.18, 1], jungle: [0.8, -0.28, 1], camp4: [0.6, -0.14, 1.04], city: [0.46, -0.24, 1.04], bench: [0.5, -0.2, 1.06], edge: [0.66, -0.2, 1.12] };
var view = { span: 16, sx: 0.3, sy: 0, x: 0, z: 9.2, pitch: 0.7, yaw: -0.24 };
var shots = [];
var seat = [0, 0, 0];
var turned = false;
var E = null;
var vw = 1;
var vh = 1;
var cw = 1;
var ch = 1;
var cx = 0;
var dpr = 1;
var quality = 1;
var stops = [];
var covers = [];
var cam = null;
var mail = ["aryanshrivastav603", "gmail.com"].join("@");
for (const a of $$2("[data-mail]")) a.href = "mailto:" + mail;
secs.forEach((e, i) => {
  if (i && i < 12) {
    const n = document.createElement("span");
    n.className = "numeral";
    n.setAttribute("aria-hidden", "true");
    n.textContent = i;
    e.prepend(n);
  }
});
function measure() {
  vh = innerHeight;
  const desk = wide.matches;
  vw = root.clientWidth;
  cw = cv.clientWidth || vw;
  ch = cv.clientHeight || vh;
  cx = cv.getBoundingClientRect().left;
  dpr = Math.min(devicePixelRatio || 1, 2);
  E.size(Math.round(cw * dpr), Math.round(ch * dpr));
  const at_ = (x, w, y = 0) => project(E.vp, x, y, -w, cw, ch);
  const left = panels[4].getBoundingClientRect().right + 30 - cx, right = vw - 22 - cx;
  shots = CHAPTERS.map((c) => {
    const [pitch, yaw, near] = SHOT[c.id], v = { span: 16, sx: desk ? 0.3 : 0, sy: 0, x: 0, z: 9.4, pitch: desk ? pitch : mix(0.76, pitch, 0.5), yaw: desk ? yaw : yaw * 0.62 }, aim = () => E.aim(camera(0, v));
    if (desk) {
      const ends = () => [Math.min(at_(-W / 2, 14.5)[0] + 22, at_(-W / 2, 10)[0], at_(-W / 2, 4)[0]), Math.max(at_(5.4, 5)[0], at_(5.4, 9)[0])];
      for (let n = 0; n < 7; n++) {
        aim();
        const [a, b] = ends();
        v.span = clamp(v.span * ((b - a) / (right - left)), 13, 34);
        aim();
        const [p, q] = ends();
        v.sx = clamp(v.sx + ((left + right) / 2 - (p + q) / 2) / cw * 2, -0.3, 1);
      }
      v.span = Math.max(v.span, ch / 92) * 1.06 / near;
      v.sx += 0.02;
      for (let n = 0; n < 5; n++) {
        aim();
        v.sy = clamp(v.sy + (at_(-W / 2 + 1, 0.55)[1] - (ch - 16)) / ch * 2, -0.8, 0.8);
      }
    } else for (let n = 0; n < 6; n++) {
      aim();
      const a = at_(-5.7, 6)[0], b = at_(5.7, 6)[0];
      v.span = Math.max(12, v.span * ((b - a) / (cw - 10)));
      aim();
      v.sx += (cw / 2 - (at_(-5.7, 6)[0] + at_(5.7, 6)[0]) / 2) / cw * 2;
      v.sy = clamp(v.sy + (ch * 0.66 - at_(0, 7.4)[1]) / ch * -2, -0.6, 0.6);
    }
    return v;
  });
  Object.assign(view, shots[clamp(Math.round(st.s), 0, LAST)]);
  if (desk) {
    const top = 74, low = 22, gap = Math.round(vh * 0.3), geo = panels.map((p, i) => {
      const h = p.offsetHeight, fits = h <= vh - top - low, t = fits ? i ? Math.max(top, (vh - h) / 2 + 14) : Math.max(top, (vh - h) / 2) : vh - low - h, up = i ? gap + Math.max(0, top - 20) + 40 : Math.max(t, top), down = i === LAST ? Math.max(60, vh * 0.28) : gap, H = Math.round(up + h + HOLD[i] * vh + down), sec = secs[i];
      sec.style.height = H + "px";
      p.style.marginTop = Math.round(up) + "px";
      p.style.marginBottom = Math.round(down) + "px";
      p.style.setProperty("--t", Math.round(t) + "px");
      const big = sec.querySelector(".numeral"), room = up - Math.max(t, top) - 22;
      if (big) {
        big.hidden = room < 90;
        big.style.fontSize = Math.min(300, room / 0.86) + "px";
      }
      return { h, t, up, down, H };
    });
    const rel = secs.map((e) => e.getBoundingClientRect().top), Y = scrollY;
    stops = geo.map((g, i) => ({ in: Math.max(0, rel[i] + Y + g.up - Math.max(g.t, top)), out: rel[i] + Y + g.H - g.down - g.h - g.t }));
  } else {
    panels.forEach((p, i) => {
      p.style.marginTop = p.style.marginBottom = secs[i].style.height = "";
    });
    const rel = secs.map((e) => e.getBoundingClientRect().top), Y = scrollY, tops = rel.map((t) => t + Y), next = secs.map((e, i) => e.nextElementSibling ? e.nextElementSibling.getBoundingClientRect().top + Y : tops[i] + e.offsetHeight);
    stops = tops.map((t, i) => {
      const after = secs[i].previousElementSibling?.classList.contains("plain") && ch < vh ? ch : 0;
      return { in: i ? t + after - (ch < vh ? ch + (vh - ch) * 0.08 : vh * 0.3) : 0, out: i < LAST ? next[i] - vh * 0.93 : t + secs[LAST].offsetHeight - vh };
    });
    stops[LAST].out = Math.min(stops[LAST].out, stops[LAST].in + vh * 0.55);
    stops.forEach((q, i) => {
      if (q.out < q.in + 40) q.out = q.in + 40;
      if (i && q.in < stops[i - 1].out + 60) q.in = stops[i - 1].out + 60;
    });
  }
  covers = secs.map((e) => {
    const a = e.nextElementSibling;
    if (!a?.classList.contains("plain")) return null;
    let b = a;
    while (b.nextElementSibling?.classList.contains("plain")) b = b.nextElementSibling;
    const from = a.getBoundingClientRect().top + scrollY;
    return { from, to: Math.max(from + 1, b.getBoundingClientRect().bottom + scrollY - vh) };
  });
}
function locate(y) {
  let i = 0;
  while (i < LAST && y >= stops[i + 1].in) i++;
  const a = stops[i], b = stops[i + 1];
  if (y <= a.out || !b) return { s: i, i, q: clamp((y - a.in) / (a.out - a.in)), f: 0 };
  const c = covers[i], f = c ? y < c.from ? 0.28 * clamp((y - a.out) / Math.max(1, c.from - a.out)) : y <= c.to ? 0.28 + 0.22 * ((y - c.from) / (c.to - c.from)) : 0.5 + 0.5 * clamp((y - c.to) / Math.max(1, b.in - c.to)) : clamp((y - a.out) / Math.max(1, b.in - a.out));
  return { s: i + f, i, q: 1, f, hid: !!c && y >= c.from && y <= c.to };
}
var travel = (i, f) => {
  const c = covers[i], a = stops[i].out, b = stops[i + 1].in;
  return !c ? mix(a, b, f) : f < 0.28 ? mix(a, c.from, f / 0.28) : f <= 0.5 ? mix(c.from, c.to, (f - 0.28) / 0.22) : mix(c.to, b, (f - 0.5) * 2);
};
var place = ([i, q, f]) => f && i < LAST ? travel(i, f) : mix(stops[i].in, stops[i].out, q);
var reading = () => {
  let i = 0;
  secs.forEach((e, k) => {
    if (e.getBoundingClientRect().top <= innerHeight * 0.5) i = k;
  });
  return i;
};
var OLD = { camp: "home", ridge: "achievements", edge: "contact" };
var anchor = () => {
  try {
    const id = decodeURIComponent(location.hash.slice(1));
    return id ? document.getElementById(OLD[id] ?? id) : null;
  } catch {
    return null;
  }
};
var menus = [$$2("#menu ul a"), $$2(".trail .main a")];
var part_ = -1;
var walking = null;
function follow(near, hid) {
  let k = 0;
  mains.forEach((e, i) => {
    if (e.getBoundingClientRect().top <= innerHeight * 0.45) k = i;
  });
  if (k !== part_) {
    part_ = k;
    for (const m of menus) m.forEach((a, i) => i === k ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));
  }
  const w = k === 2 && !hid && st.s > 0.8 && near < 12;
  if (w !== walking) {
    walking = w;
    root.classList.toggle("walking", w);
  }
}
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
var where = $2("#where");
var heads = panels.map((p, i) => i ? $2("h2", p) : null);
var films_ = panels.map((p) => $2(".film", p));
var boom = 0;
var partsAt = {};
var busyName = -1;
var nameOff = false;
var bandOf = -1;
var me = { yaw: 0.2, step: 0, v: 0, go: 0, hop: 0, y: 0, sx: 0, side: true };
var bot = { x: 0, z: 0, yaw: 0.2, step: 0, k: 0, y: 0, born: -9 };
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
  if (st.away) {
    last = now;
    return;
  }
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
  const T0 = st.clock, held = turned || root.clientWidth !== vw, P2 = held ? { s: seat[0] + seat[2], i: seat[0], q: seat[1], f: seat[2] } : locate(y);
  if (!held) seat = [P2.i, P2.q, P2.f];
  if (P2.hid) {
    st.s = P2.s;
    st.g = mix(stop(P2.i, 1), stop(P2.i + 1, 0), P2.f);
    last = now;
    drawn = now;
    dirty = false;
    follow(0, true);
    if (!root.classList.contains("covered")) root.classList.add("covered", "plain-page");
    root.classList.remove("where", "under");
    busyName = -1;
    nameOff = false;
    roll_();
    return;
  }
  root.classList.remove("covered", "plain-page");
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
  follow(near, false);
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
    const h = heads[near], r = h?.getBoundingClientRect(), gone = !!r && rest && r.bottom < (wide.matches ? 64 : cw < vw ? 60 : ch + 6);
    {
      const top = wide.matches ? [near - 1, near, near + 1].find((k) => {
        const q = panels[k]?.getBoundingClientRect();
        return q && q.top < 64 && q.bottom > 8;
      }) : void 0, under = top !== void 0;
      if (nameOff !== under) {
        nameOff = under;
        root.classList.toggle("under", under);
      }
      if (under && bandOf !== top) {
        bandOf = top;
        root.classList.toggle("film-on", !!films_[top]);
        root.style.setProperty("--band", CHAPTERS[top].bg);
      }
    }
    if (busyName !== (gone ? near : -1)) {
      busyName = gone ? near : -1;
      root.classList.toggle("where", gone);
      if (gone) {
        where.textContent = h.textContent;
        where.style.setProperty("--w", CHAPTERS[near].ink);
        where.style.setProperty("--i", CHAPTERS[near].bg);
      }
    }
  }
  {
    const i = clamp(Math.floor(s), 0, LAST), a = shots[i], b = shots[Math.min(LAST, i + 1)], f = smooth(0.1, 0.9, s - i);
    for (const k in a) view[k] = mix(a[k], b[k], f);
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
    pen.me = st.paused ? goal : Math.min(goal, pen.me + dt * 7.5);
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
  const px = p[0], pz = p[2], fig = 0.8 + 0.22 * clamp((s < 0.3 ? 12 : s - 1) / 10), dip = open < 1 ? backOut(clamp((open - 0.62) / 0.3)) : 1, scr = project(E.vp, px, p[1] + 1, pz, cw, ch);
  me.sx = scr[0];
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
  const lead = near >= 9 || near === 0 && s < 0.5;
  if (dip > 0.03) {
    shade(px, me.y * up(pz), pz, 0.66, 0.5 * (1 - Math.min(0.6, hop)));
    aryan(E, { x: px, y: me.y * up(pz) + 1.085 * fig * dip + hop, z: pz, yaw: me.yaw, pose, t: st.paused && !awake ? 1 : T0, look, s: fig * Math.max(0.05, dip), pack: near >= 6 || near === 0 && s < 0.5, flag: lead, still: st.paused && !awake });
  }
  const f0 = s < 1 ? s : 1, passed = s > near + 0.12, got = learned.has(near) || passed;
  if (near > 0 && rest && !learned.has(near) && (stay > 1.5 || st.paused)) {
    learned.set(near, T0);
    if (GAIN[near]) bot.born = T0;
    if (!st.paused) poke();
  }
  const n = near === 0 ? 12 : near === 1 && s < 1 ? Math.round(mix(12, 0, smooth(0.52, 0.8, f0))) : got ? has(near) : has(near - 1), lies = near === 1 && n < 1 && s > 0.8, off = BOT[id];
  const bench = id === "bench", wantB = bench && rest && (stay > 0.9 || st.paused) ? 1 : 0;
  boom = st.paused ? wantB : damp(boom, wantB, wantB ? 3.2 : 7, dt);
  if (Math.abs(boom - wantB) > 3e-3) dirty = true;
  {
    let bx, bz;
    if (edge) {
      const i = Math.max(0, pen.me - 5.8), k = Math.floor(i), a = S.line[k], b = S.line[Math.min(S.line.length - 1, k + 1)];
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
      const b = walk2(st.g - 1.75), k = me.go;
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
    const pop = T0 - bot.born, jump = pop < 0.7 ? Math.sin(clamp(pop / 0.7) * Math.PI) * 0.55 : 0, u = open < 1 ? backOut(clamp((open - 0.74) / 0.24)) : 1, day = CHAPTERS[near].id, paint = near >= 5 && n >= 5 ? hexLin(PAINT[day]) : VERMILION;
    bot.paint = (bot.paint ?? paint).map((c, i) => st.paused ? paint[i] : damp(c, paint[i], 5, dt));
    if (u > 0.03) {
      shade(bot.x, bot.y * up(bot.z), bot.z, 0.6, 0.5);
      robot(E, { boom, hot: S.part, at: boom > 0.02 ? partsAt : null, x: bot.x, y: bot.y * up(bot.z) + jump, z: bot.z, yaw: bot.yaw, s: mix(1.18, 1.5, boom) * u * (pop < 0.5 ? 1 + 0.18 * Math.sin(pop / 0.5 * Math.PI) : 1), t: T0, n, k: bot.k, step: bot.step, look: n >= 3 ? dotLook(dt) : [0.1, 0], paint: bot.paint, talk: T0 - S.sayAt < 2.4 ? 1 : 0, arms: rk && n >= 7 ? [[-0.5, 0.45, 0.3], [0.5, 0.45, 0.3]] : near === 0 && rest ? [[-0.56, -0.24, 0.14], [0.62, 0.42 + Math.sin(T0 * 6) * 0.08, 0.2]] : void 0 });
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
    LIFE[c](K, { E, t: T0, still: st.paused, main: i === near && rest && open > 1, stay, him: [px, me.y, pz - at(i)], bot: [bot.x, bot.y, bot.z - at(i)], boom, parts: partsAt, hop, spots: E.rooms[c].h.spots, y: (x, z) => heightAt(i, x, z), walk: (w) => {
      const q = walk2(i * L + w);
      return [q[0], q[1], -w];
    }, dot: c === "hands" && i === near ? pointer(i, dt) : null }, E);
    E.flush(c);
  }
  if (near === LAST && rest) sketch(dt, stay);
  if (near > 0 && T0 - bot.born < 3.4 && learned.get(near) === bot.born && GAIN[near] && bubble.hidden) S.tags.push({ p: [bot.x, bot.y * up(bot.z) + 2.25, bot.z], text: "+ " + GAIN[near], kind: "good" });
  if (rest && stay > 1.2 && stay < 5 && ALSO[near] && !st.paused) S.tags.push({ p: [px, me.y * up(pz) + 2.5 * fig / 0.98 + 0.25, pz], text: ALSO[near], kind: "good" });
  hint(near, rest, stay);
  if (s > 0.5 && s < 0.86) S.tags.push({ p: [px, me.y + 2.75, pz], text: "Back to 2022" });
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
    to = [0.6 - 4.7 * Math.sin(pen.u * 4.3) + pen.u * 1.6, -4.9 - pen.u * 4.4 - Math.sin(pen.u * 9) * 0.5];
  }
  if (st.paused && !live) return;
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
  E.quality = q;
  cv.style.transform = `scale(${1 / q})`;
}
var tidy = () => {
};
function arrive(i) {
  here = i;
  tidy();
  st.react = null;
  links.forEach((a, k) => {
    a.classList.toggle("got", k < i - 1);
    k === i - 1 ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current");
  });
  $2("meta[name=theme-color]").content = CHAPTERS[i].bg;
  cv.style.touchAction = i === LAST ? "none" : "";
  demos.enter(idOf(i));
  poke();
}
var pressed = /* @__PURE__ */ new Set();
var hinted = null;
function hint(near, rest, stay) {
  if (!rest || st.paused || stay < 7 || stay > 13 || pressed.has(near) || st.hot) {
    hinted = null;
    return;
  }
  if (!hinted) {
    let far = 0;
    for (const h of spots) {
      if (h.at !== idOf(near) || !h.run || !h.tip) continue;
      const w = typeof h.p === "function" ? h.p() : h.p;
      if (!w) continue;
      const q = project(E.vp, w[0], w[1], w[2] + at(near), cw, ch);
      if (q[0] < cw * 0.42 && wide.matches || q[0] < 40 || q[0] > cw - 70 || q[1] < 110 || q[1] > ch - 90) continue;
      const d = Math.min(cw * 0.2, Math.hypot(q[0] - me.sx, q[1] - ch * 0.5));
      if (d > far) {
        far = d;
        hinted = h;
      }
    }
  }
  if (hinted) {
    const w = typeof hinted.p === "function" ? hinted.p() : hinted.p;
    if (w) S.tags.push({ p: [w[0], w[1] + hinted.r * 0.75, w[2] + at(near)], text: (matchMedia("(hover: none)").matches ? "Tap: " : "Click: ") + hinted.tip.toLowerCase(), kind: "hint" });
  }
}
var tags = $2("#tags");
var bubble = $2("#bubble");
var pool = [];
function labels(near, up, T0) {
  const px = ch / view.span, kept = [], pins = px > 34 ? S.tags : S.tags.filter((p) => p.kind && p.kind !== "more" || (kept.push(p), kept.length < 2));
  pins.forEach((p, i) => {
    const el = pool[i] ??= tags.appendChild(document.createElement("span")), q = project(E.vp, ...p.p, cw, ch), w = el.offsetWidth / 2 + 6, x = clamp(q[0] + cx, cx + w, cx + cw - w);
    if (el.textContent !== p.text) el.textContent = p.text;
    if (el.className !== p.kind) el.className = p.kind ?? "";
    el.hidden = q[1] < (px > 34 ? 24 : 92) || q[1] > ch;
    el.style.transform = `translate(${x.toFixed(1)}px, ${q[1].toFixed(1)}px) translate(-50%, -100%)`;
  });
  for (let i = pins.length; i < pool.length; i++) pool[i].hidden = true;
  const a = T0 - S.sayAt, on = S.say && a > 0 && a < (S.sayFor ?? 6) && open > 1;
  if (bubble.hidden === !!on) bubble.hidden = !on;
  if (on) {
    if (bubble.textContent !== S.say) bubble.textContent = S.say;
    const q = project(E.vp, bot.x, bot.y * up(bot.z) + 2.1, bot.z, cw, ch), k = st.paused ? 1 : backOut(clamp(a / 0.3)), w = bubble.offsetWidth;
    if (Math.abs(q[0] - me.sx) > 14) me.side = q[0] < me.sx;
    const left = me.side;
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
var OFF = ".panel, .bar, .trail, .plain, footer, #pause, .game";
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
  if (!E || e.target.closest(".panel, .bar, .trail, .plain, footer, a, button, input, textarea, .game")) return;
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
  if (st.hot?.run) pressed.add(Math.round(st.s));
  st.hot?.run?.();
  poke();
});
document.addEventListener("focusin", (e) => {
  if (!E || !e.target.closest?.(".panel") || e.target.classList.contains("panel")) return;
  setTimeout(() => {
    const low = e.target.getBoundingClientRect().bottom - innerHeight + 14;
    if (low > 0) scrollBy({ top: low, behavior: "instant" });
  }, 80);
});
var pause = $2("#pause");
var films = $$2(".film video");
var inView = /* @__PURE__ */ new Set();
var roll_ = () => films.forEach((v) => {
  if (inView.has(v) && !st.paused && !st.away && !document.hidden) v.play?.().catch(() => {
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
films.forEach((v) => v.addEventListener("click", () => {
  if (!v.controls) v.paused ? v.play() : v.pause();
}));
setPaused(st.paused);
var trail = $2("#sheet");
var menu = $2(".tag.open");
var openMap = (o) => {
  trail.classList.toggle("open", o);
  menu.setAttribute("aria-expanded", o);
};
menu.addEventListener("click", () => openMap(!trail.classList.contains("open")));
trail.addEventListener("click", (e) => {
  if (e.target.closest("a")) {
    openMap(false);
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
var demos = initDemos({ st, S, say, rub, mail, partsAt, room: (id) => E?.rooms[id]?.h, height: (id, x, z) => heightAt(CHAPTERS.findIndex((c) => c.id === id), x, z), url: (f) => f + ("" ? "?v=" : ""), wake: (sec) => {
  st.wake = performance.now() + sec * 1e3;
  poke();
}, act: (pose, sec) => {
  st.react = { pose, at: st.clock, until: st.clock + sec };
} });
spots = demos.spots;
initGame({ url: (f) => f + ("" ? "?v=" : ""), busy: (on) => {
  st.away = on;
  roll_();
  poke();
}, over: () => say("Those were my cousins.", 6) });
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
  if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button) return;
  const to = document.getElementById(a.getAttribute("href").slice(1));
  if (!to || !E || !stops.length) return;
  if (to.classList.contains("plain")) {
    e.preventDefault();
    history.pushState({}, "", "#" + to.id);
    const y = to.getBoundingClientRect().top + scrollY + 1;
    scrollTo({ top: y, behavior: st.paused || Math.abs(y - scrollY) > innerHeight * 3 ? "instant" : "smooth" });
    to.tabIndex = -1;
    to.focus({ preventScroll: true });
    return;
  }
  const i = secs.indexOf(to);
  if (i < 0 || !wide.matches) return;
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
addEventListener("pagehide", () => {
  mark();
  try {
    sessionStorage.setItem("at", JSON.stringify(history.state?.at ?? null));
  } catch {
  }
});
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
var again_ = () => {
  try {
    return performance.getEntriesByType("navigation")[0]?.type === "reload" ? JSON.parse(sessionStorage.getItem("at")) : null;
  } catch {
    return null;
  }
};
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
  const v = "" ? "?v=" : "", load2 = (i) => E.room(idOf(i), "assets/world/", v), left = CHAPTERS.map((c, i) => i), wasAt = again_() ?? history.state?.at, first = wasAt ? wasAt[0] : Math.max(0, secs.indexOf(anchor()));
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
  if (to || goal) {
    const k = secs.indexOf(goal);
    if (to) go(to);
    else if (k >= 0) go([k, k ? 0.12 : 0, 0]);
    else goal.scrollIntoView({ behavior: "instant" });
  }
  {
    const P2 = locate(scrollY);
    st.s = P2.s;
    st.g = P2.f ? mix(stop(P2.i, 1), stop(P2.i + 1, 0), P2.f) : stop(P2.i, P2.q);
    for (let i = 1; i < P2.i; i++) learned.set(i, -9);
  }
  if (st.s < 0.02 && !st.paused) open = 0;
  else if (st.s < 0.5) st.s = Math.min(st.s, 0.5);
  requestAnimationFrame(frame);
  poke();
  glide();
  let t = 0;
  const again = (wait, size) => {
    turned ||= size;
    clearTimeout(t);
    t = setTimeout(() => {
      if (!E) return;
      const y0 = scrollY, size_ = turned || root.clientWidth !== vw, P2 = size_ ? { i: seat[0], q: seat[1], f: seat[2] } : locate(y0), a = stops[P2.i].in;
      measure();
      const b = stops[P2.i], y = size_ || P2.f ? place([P2.i, P2.q, P2.f]) : clamp(y0 + b.in - a, b.in, P2.i < LAST ? b.out : Infinity);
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
  const miss = {}, keep = () => wide.matches ? 99 : 3, want = new Set(left), flying = /* @__PURE__ */ new Set();
  let hands = 0;
  const near = (i) => Math.abs(i - st.s - 0.5), work = async () => {
    hands++;
    for (; ; ) {
      const i = [...want].filter((k) => near(k) <= keep() + 0.5).sort((x, y) => near(x) - near(y))[0];
      if (i === void 0 || !E) break;
      want.delete(i);
      flying.add(i);
      try {
        await load2(i);
        poke();
      } catch {
        miss[i] = (miss[i] ?? 0) + 1;
        if (miss[i] < 5) {
          await new Promise((r) => setTimeout(r, 1e3 * miss[i]));
          want.add(i);
        }
      }
      flying.delete(i);
    }
    hands--;
  };
  tidy = () => {
    if (!E) return;
    for (let i = 0; i < N; i++) if (E.rooms[idOf(i)] && near(i) > keep() + 2) {
      E.rooms[idOf(i)].drop();
      want.add(i);
    } else if (!E.rooms[idOf(i)] && near(i) < 1.6 && !want.has(i) && !flying.has(i)) {
      miss[i] = 0;
      want.add(i);
    }
    if (want.size && hands < 2) work();
  };
  await Promise.all([work(), work()]);
  root.dataset.ready = "1";
}
start();
if (query.has("debug")) window.map = { st, S, view, demos, learned, sharpen, get E() {
  return E;
}, get stops() {
  return stops;
}, locate, measure, place };
export {
  poke,
  rub
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21hcC5qcyIsICIuLi9zcmMvbWF0aC5qcyIsICIuLi9zcmMvZW5naW5lLmpzIiwgIi4uL3NyYy92aWV3LmpzIiwgIi4uL3NyYy9jYXN0LmpzIiwgIi4uL3NyYy9saWZlLmpzIiwgIi4uL3NyYy9saWIvc2ljLmpzIiwgIi4uL3NyYy9saWIvYW5pbWUuanMiLCAiLi4vc3JjL2xpYi9iZWhhdmlvdXIuanMiLCAiLi4vc3JjL2xpYi9pZm9yZXN0LmpzIiwgIi4uL3NyYy9saWIvYXNrLmpzIiwgIi4uL3NyYy9saWIvd2luc2VjLmpzIiwgIi4uL3NyYy9kZW1vcy5qcyIsICIuLi9zcmMvZ2FtZS5qcyIsICIuLi9zcmMvYXBwLmpzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvLyBUaGUgc2hlZXQgb2YgbWFwIHBhcGVyLCBzaGFyZWQgYnkgdGhlIGJ1aWxkIHRvb2xzIGFuZCB0aGUgc2l0ZS5cbmV4cG9ydCBjb25zdCBXID0gMTMuNiwgTCA9IDE1LjUsIFQgPSAwLjI3LCBHVVQgPSAyLjI7XG4vLyBiZyBmaWxscyB0aGUgcGFnZSBiZXNpZGUgdGhlIG1hcCwgaW5rIGlzIHRoZSB0ZXh0IG9uIGl0XG5leHBvcnQgY29uc3QgQ0hBUFRFUlMgPSBbXG4gIHsgaWQ6ICdjYW1wJywgbmFtZTogJ0Jhc2UgY2FtcCcsIGJnOiAnIzJiM2ZkNicsIGluazogJyNmZmZmZmYnIH0sXG4gIHsgaWQ6ICdiZWFjaCcsIG5hbWU6ICdSdXN0IEJlYWNoJywgYmc6ICcjMGU3Yzg2JywgaW5rOiAnI2ZmZmZmZicsIG1vb2Q6ICd3YXJtJyB9LFxuICB7IGlkOiAnbWFjaGluZScsIG5hbWU6ICdUaGUgSW1hZ2luYXJ5IE1hY2hpbmUnLCBiZzogJyNhOTNhMjgnLCBpbms6ICcjZmZmM2U0JywgbW9vZDogJ3dhcm0nIH0sXG4gIHsgaWQ6ICdoYW5kcycsIG5hbWU6ICdUaGUgQ2F2ZSBvZiBIYW5kcycsIGJnOiAnIzVhMWYzZCcsIGluazogJyNmZmVlZjQnLCBtb29kOiAnZHVzaycgfSxcbiAgeyBpZDogJ3N0YXJzJywgbmFtZTogJ1NldmVudGVlbiBUaG91c2FuZCBTdGFycycsIGJnOiAnIzFiMWI0YicsIGluazogJyNlZWYwZmYnLCBtb29kOiAnbmlnaHQnIH0sXG4gIHsgaWQ6ICdzd2FtcCcsIG5hbWU6ICdTaGFwZXNoaWZ0ZXIgU3dhbXAnLCBiZzogJyNiN2QzMzInLCBpbms6ICcjMTgyMzBhJyB9LFxuICB7IGlkOiAncml2ZXInLCBuYW1lOiAnVGhlIFJpdmVyIFRoYXQgTmV2ZXIgU3RvcHMnLCBiZzogJyMxZjZmYjInLCBpbms6ICcjZmZmZmZmJyB9LFxuICB7IGlkOiAnY2FueW9uJywgbmFtZTogJ1R3by1EYXkgQ2FueW9uJywgYmc6ICcjZjI4YWE1JywgaW5rOiAnIzM3MDkxYScsIG1vb2Q6ICd3YXJtJyB9LFxuICB7IGlkOiAnc3Rvcm0nLCBuYW1lOiAnU3Rvcm0gUGFzcycsIGJnOiAnIzRhNGU2OScsIGluazogJyNmZmZmZmYnLCBtb29kOiAnc3Rvcm0nIH0sXG4gIHsgaWQ6ICdqdW5nbGUnLCBuYW1lOiAnVGhlIEp1bmdsZSBXaXRoIE5vIFNpZ25zJywgYmc6ICcjMGI2ZTRmJywgaW5rOiAnI2YyZmZmNCcgfSxcbiAgeyBpZDogJ2NhbXA0JywgbmFtZTogJ0NhbXAgRm91cicsIGJnOiAnI2M5YTdlYicsIGluazogJyMyNjEwM2QnLCBtb29kOiAnZHVzaycgfSxcbiAgeyBpZDogJ2NpdHknLCBuYW1lOiAnVGhlIENpdHkgb2YgNTAsMDAwIExpZ2h0cycsIGJnOiAnIzBiMjU0NScsIGluazogJyNlYWYzZmYnLCBtb29kOiAnbmlnaHQnIH0sXG4gIHsgaWQ6ICdiZW5jaCcsIG5hbWU6ICdUaGUgV29ya2JlbmNoJywgYmc6ICcjZjc5ZDFlJywgaW5rOiAnIzJhMTYwMicsIG1vb2Q6ICd3YXJtJywgdGFnOiAnU2tpbGxzJyB9LFxuICB7IGlkOiAncmlkZ2UnLCBuYW1lOiAnRmxhZyBSaWRnZScsIGJnOiAnI2JmZTNmMicsIGluazogJyMwZDI4MzYnLCBtb29kOiAnY29sZCcsIHRhZzogJ0FjaGlldmVtZW50cycgfSxcbiAgeyBpZDogJ2VkZ2UnLCBuYW1lOiAnVGhlIEVkZ2Ugb2YgdGhlIE1hcCcsIGJnOiAnI2YzZjVmNycsIGluazogJyMxYTIyMzgnLCB0YWc6ICdDb250YWN0JyB9LFxuXTtcbmV4cG9ydCBjb25zdCBhdCA9IChpKSA9PiAtaSAqIEw7IC8vIHdvcmxkIHogb2YgdGhlIG5lYXIgZWRnZSBvZiBhIHBhbmVsXG4iLCAiLy8gM3g0IGFmZmluZSBtYXRyaWNlcyBzdG9yZWQgYXMgcm93czogW20wMCxtMDEsbTAyLHR4LCBtMTAsbTExLG0xMix0eSwgbTIwLG0yMSxtMjIsdHpdXHJcbmV4cG9ydCBjb25zdCBjbGFtcCA9ICh4LCBhID0gMCwgYiA9IDEpID0+ICh4IDwgYSA/IGEgOiB4ID4gYiA/IGIgOiB4KTtcclxuZXhwb3J0IGNvbnN0IG1peCA9IChhLCBiLCB0KSA9PiBhICsgKGIgLSBhKSAqIHQ7XHJcbmV4cG9ydCBjb25zdCBzbW9vdGggPSAoYSwgYiwgeCkgPT4geyBjb25zdCB0ID0gY2xhbXAoKHggLSBhKSAvIChiIC0gYSkpOyByZXR1cm4gdCAqIHQgKiAoMyAtIDIgKiB0KTsgfTtcclxuZXhwb3J0IGNvbnN0IGRhbXAgPSAoYSwgYiwgaywgZHQpID0+IG1peChiLCBhLCBNYXRoLmV4cCgtayAqIGR0KSk7XHJcbmV4cG9ydCBjb25zdCBUQVUgPSBNYXRoLlBJICogMjtcclxuZXhwb3J0IGNvbnN0IGJhY2tPdXQgPSAodCkgPT4geyBjb25zdCBjID0gMS43MDE1OCwgdSA9IGNsYW1wKHQpIC0gMTsgcmV0dXJuIDEgKyAoYyArIDEpICogdSAqIHUgKiB1ICsgYyAqIHUgKiB1OyB9O1xyXG5leHBvcnQgY29uc3QgYm91bmNlT3V0ID0gKHQpID0+IHsgdCA9IGNsYW1wKHQpOyBjb25zdCBuID0gNy41NjI1LCBkID0gMi43NTsgcmV0dXJuIHQgPCAxIC8gZCA/IG4gKiB0ICogdCA6IHQgPCAyIC8gZCA/IG4gKiAodCAtPSAxLjUgLyBkKSAqIHQgKyAwLjc1IDogdCA8IDIuNSAvIGQgPyBuICogKHQgLT0gMi4yNSAvIGQpICogdCArIDAuOTM3NSA6IG4gKiAodCAtPSAyLjYyNSAvIGQpICogdCArIDAuOTg0Mzc1OyB9O1xyXG5cclxuLy8gdHJhbnNsYXRlICogcm90YXRlWSAqIHJvdGF0ZVggKiByb3RhdGVaICogc2NhbGUgKHNhbWUgb3JkZXIgYXMgdGhlIGJ1aWxkIHRvb2xzKVxyXG5leHBvcnQgZnVuY3Rpb24gdHJzKHgsIHksIHosIHJ4ID0gMCwgcnkgPSAwLCByeiA9IDAsIHN4ID0gMSwgc3kgPSBzeCwgc3ogPSBzeCkge1xyXG4gIGNvbnN0IGEgPSBNYXRoLmNvcyhyeCksIGIgPSBNYXRoLnNpbihyeCksIGMgPSBNYXRoLmNvcyhyeSksIGQgPSBNYXRoLnNpbihyeSksIGUgPSBNYXRoLmNvcyhyeiksIGYgPSBNYXRoLnNpbihyeik7XHJcbiAgcmV0dXJuIFsoYyAqIGUgKyBkICogYiAqIGYpICogc3gsIChkICogYiAqIGUgLSBjICogZikgKiBzeSwgYSAqIGQgKiBzeiwgeCwgYSAqIGYgKiBzeCwgYSAqIGUgKiBzeSwgLWIgKiBzeiwgeSwgKGMgKiBiICogZiAtIGQgKiBlKSAqIHN4LCAoZCAqIGYgKyBjICogYiAqIGUpICogc3ksIGEgKiBjICogc3osIHpdO1xyXG59XHJcbmV4cG9ydCBmdW5jdGlvbiBtdWwoYSwgYikge1xyXG4gIGNvbnN0IG8gPSBuZXcgQXJyYXkoMTIpO1xyXG4gIGZvciAobGV0IHIgPSAwOyByIDwgMTI7IHIgKz0gNCkgeyBjb25zdCB4ID0gYVtyXSwgeSA9IGFbciArIDFdLCB6ID0gYVtyICsgMl07IGZvciAobGV0IGMgPSAwOyBjIDwgNDsgYysrKSBvW3IgKyBjXSA9IHggKiBiW2NdICsgeSAqIGJbNCArIGNdICsgeiAqIGJbOCArIGNdICsgKGMgPT09IDMgPyBhW3IgKyAzXSA6IDApOyB9XHJcbiAgcmV0dXJuIG87XHJcbn1cclxuZXhwb3J0IGNvbnN0IGFwcGx5ID0gKG0sIHgsIHksIHopID0+IFttWzBdICogeCArIG1bMV0gKiB5ICsgbVsyXSAqIHogKyBtWzNdLCBtWzRdICogeCArIG1bNV0gKiB5ICsgbVs2XSAqIHogKyBtWzddLCBtWzhdICogeCArIG1bOV0gKiB5ICsgbVsxMF0gKiB6ICsgbVsxMV1dO1xyXG4vLyB1bml0IHJvZCAoMC4uMSBvbiB5LCByYWRpdXMgMSkgc3RyZXRjaGVkIGZyb20gYSB0byBiXHJcbmV4cG9ydCBmdW5jdGlvbiByb2QoYSwgYiwgcikge1xyXG4gIGNvbnN0IHggPSBiWzBdIC0gYVswXSwgeSA9IGJbMV0gLSBhWzFdLCB6ID0gYlsyXSAtIGFbMl0sIGwgPSBNYXRoLmh5cG90KHgsIHksIHopIHx8IDFlLTYsIHV4ID0geCAvIGwsIHV5ID0geSAvIGwsIHV6ID0geiAvIGw7XHJcbiAgbGV0IHB4LCBweSwgcHo7IGlmIChNYXRoLmFicyh1eSkgPCAwLjk5KSB7IHB4ID0gdXo7IHB5ID0gMDsgcHogPSAtdXg7IH0gZWxzZSB7IHB4ID0gMTsgcHkgPSAwOyBweiA9IDA7IH1cclxuICBjb25zdCBkID0gcHggKiB1eCArIHB5ICogdXkgKyBweiAqIHV6OyBweCAtPSBkICogdXg7IHB5IC09IGQgKiB1eTsgcHogLT0gZCAqIHV6OyBjb25zdCBxID0gTWF0aC5oeXBvdChweCwgcHksIHB6KTsgcHggLz0gcTsgcHkgLz0gcTsgcHogLz0gcTtcclxuICBjb25zdCBjeCA9IHB5ICogdXogLSBweiAqIHV5LCBjeSA9IHB6ICogdXggLSBweCAqIHV6LCBjeiA9IHB4ICogdXkgLSBweSAqIHV4O1xyXG4gIHJldHVybiBbcHggKiByLCB4LCBjeCAqIHIsIGFbMF0sIHB5ICogciwgeSwgY3kgKiByLCBhWzFdLCBweiAqIHIsIHosIGN6ICogciwgYVsyXV07XHJcbn1cclxuLy8gY29sdW1uLW1ham9yIHZpZXctcHJvamVjdGlvbiB3aXRoIGEgbGVucyBzaGlmdCwgc28gdGhlIHRvd2VyIGNhbiBzaXQgb2ZmLWNlbnRyZSB3aXRob3V0IHNrZXdpbmdcclxuZXhwb3J0IGZ1bmN0aW9uIHZpZXdQcm9qKGV5ZSwgYXQsIGZvdiwgYXNwZWN0LCBzeCwgc3ksIG5lYXIgPSAxLCBmYXIgPSAxNjApIHtcclxuICBsZXQgenggPSBleWVbMF0gLSBhdFswXSwgenkgPSBleWVbMV0gLSBhdFsxXSwgenogPSBleWVbMl0gLSBhdFsyXTsgbGV0IGwgPSBNYXRoLmh5cG90KHp4LCB6eSwgenopOyB6eCAvPSBsOyB6eSAvPSBsOyB6eiAvPSBsO1xyXG4gIGxldCB4eCA9IHp6LCB4eiA9IC16eDsgbCA9IE1hdGguaHlwb3QoeHgsIHh6KTsgeHggLz0gbDsgeHogLz0gbDsgY29uc3QgeXggPSB6eSAqIHh6LCB5eSA9IHp6ICogeHggLSB6eCAqIHh6LCB5eiA9IC16eSAqIHh4O1xyXG4gIGNvbnN0IGYgPSAxIC8gTWF0aC50YW4oZm92IC8gMiksIGEgPSBmIC8gYXNwZWN0LCBjID0gKGZhciArIG5lYXIpIC8gKG5lYXIgLSBmYXIpLCBkID0gKDIgKiBmYXIgKiBuZWFyKSAvIChuZWFyIC0gZmFyKTtcclxuICBjb25zdCB0eCA9IC0oeHggKiBleWVbMF0gKyB4eiAqIGV5ZVsyXSksIHR5ID0gLSh5eCAqIGV5ZVswXSArIHl5ICogZXllWzFdICsgeXogKiBleWVbMl0pLCB0eiA9IC0oenggKiBleWVbMF0gKyB6eSAqIGV5ZVsxXSArIHp6ICogZXllWzJdKTtcclxuICBjb25zdCBvID0gbmV3IEZsb2F0MzJBcnJheSgxNiksIFYgPSBbW3h4LCAwLCB4eiwgdHhdLCBbeXgsIHl5LCB5eiwgdHldLCBbengsIHp5LCB6eiwgdHpdXTtcclxuICBmb3IgKGxldCBpID0gMDsgaSA8IDQ7IGkrKykgeyBvW2kgKiA0XSA9IGEgKiBWWzBdW2ldIC0gc3ggKiBWWzJdW2ldOyBvW2kgKiA0ICsgMV0gPSBmICogVlsxXVtpXSAtIHN5ICogVlsyXVtpXTsgb1tpICogNCArIDJdID0gYyAqIFZbMl1baV0gKyAoaSA9PT0gMyA/IGQgOiAwKTsgb1tpICogNCArIDNdID0gLVZbMl1baV07IH1cclxuICByZXR1cm4gbztcclxufVxyXG5leHBvcnQgZnVuY3Rpb24gcHJvamVjdCh2cCwgeCwgeSwgeiwgdywgaCkge1xyXG4gIGNvbnN0IHEgPSB2cFszXSAqIHggKyB2cFs3XSAqIHkgKyB2cFsxMV0gKiB6ICsgdnBbMTVdO1xyXG4gIHJldHVybiBbKCh2cFswXSAqIHggKyB2cFs0XSAqIHkgKyB2cFs4XSAqIHogKyB2cFsxMl0pIC8gcSAqIDAuNSArIDAuNSkgKiB3LCAoMC41IC0gKHZwWzFdICogeCArIHZwWzVdICogeSArIHZwWzldICogeiArIHZwWzEzXSkgLyBxICogMC41KSAqIGgsIHFdO1xyXG59XHJcbmV4cG9ydCBjb25zdCBoZXhMaW4gPSAoaCkgPT4geyBjb25zdCBuID0gcGFyc2VJbnQoaC5zbGljZSgxKSwgMTYpOyByZXR1cm4gW24gPj4gMTYsIChuID4+IDgpICYgMjU1LCBuICYgMjU1XS5tYXAoKHYpID0+IHsgdiAvPSAyNTU7IHJldHVybiB2IDw9IDAuMDQwNDUgPyB2IC8gMTIuOTIgOiAoKHYgKyAwLjA1NSkgLyAxLjA1NSkgKiogMi40OyB9KTsgfTtcclxuZXhwb3J0IGNvbnN0IGhleFJnYiA9IChoKSA9PiB7IGNvbnN0IG4gPSBwYXJzZUludChoLnNsaWNlKDEpLCAxNik7IHJldHVybiBbKG4gPj4gMTYpIC8gMjU1LCAoKG4gPj4gOCkgJiAyNTUpIC8gMjU1LCAobiAmIDI1NSkgLyAyNTVdOyB9O1xyXG4vLyB3aGVyZSB0aGUgbGluZSBvZiBzaWdodCB0aHJvdWdoIGEgcG9pbnQgb2YgdGhlIHBpY3R1cmUgbWVldHMgdGhlIGhlaWdodCBoOiBbeCwgel1cclxuZXhwb3J0IGZ1bmN0aW9uIGdyb3VuZChjYW0sIHB4LCBweSwgdywgaCwgeSA9IDApIHtcclxuICBsZXQgenggPSBjYW0uZXllWzBdIC0gY2FtLmF0WzBdLCB6eSA9IGNhbS5leWVbMV0gLSBjYW0uYXRbMV0sIHp6ID0gY2FtLmV5ZVsyXSAtIGNhbS5hdFsyXTsgbGV0IGwgPSBNYXRoLmh5cG90KHp4LCB6eSwgenopOyB6eCAvPSBsOyB6eSAvPSBsOyB6eiAvPSBsOyBsZXQgeHggPSB6eiwgeHogPSAteng7IGwgPSBNYXRoLmh5cG90KHh4LCB4eik7IHh4IC89IGw7IHh6IC89IGw7IGNvbnN0IHl4ID0genkgKiB4eiwgeXkgPSB6eiAqIHh4IC0genggKiB4eiwgeXogPSAtenkgKiB4eDtcclxuICBjb25zdCBmID0gMSAvIE1hdGgudGFuKGNhbS5mb3YgLyAyKSwgdSA9ICgocHggLyB3KSAqIDIgLSAxIC0gY2FtLnN4KSAvIChmIC8gKHcgLyBoKSksIHYgPSAoMSAtIChweSAvIGgpICogMiAtIGNhbS5zeSkgLyBmLCBkeCA9IHh4ICogdSArIHl4ICogdiAtIHp4LCBkeSA9IHl5ICogdiAtIHp5LCBkeiA9IHh6ICogdSArIHl6ICogdiAtIHp6OyBpZiAoZHkgPiAtMWUtNCkgcmV0dXJuIG51bGw7IGNvbnN0IHQgPSAoeSAtIGNhbS5leWVbMV0pIC8gZHk7IHJldHVybiBbY2FtLmV5ZVswXSArIGR4ICogdCwgY2FtLmV5ZVsyXSArIGR6ICogdF07XHJcbn1cclxuIiwgIi8vIEEgc21hbGwgV2ViR0wyIHJlbmRlcmVyLiBMaWdodCBpcyBiYWtlZDogdGhlIHBhcGVyIHJlYWRzIGl0IGZyb20gYSBwaWN0dXJlIHRha2VuXHJcbi8vIGZyb20gYWJvdmUsIHVwcmlnaHQgbW9kZWxzIGNhcnJ5IGl0IHBlciB2ZXJ0ZXgsIGFuZCBtb3ZpbmcgcGFydHMgYXJlIGluc3RhbmNlZFxyXG4vLyBiYXRjaGVzIGxpdCBieSBwcm9iZXMgZnJvbSB0aGUgc2FtZSBiYWtlLlxyXG5pbXBvcnQgeyB2aWV3UHJvaiB9IGZyb20gJy4vbWF0aC5qcyc7XHJcblxyXG4vLyBFdmVyeXRoaW5nIHN0YW5kcyB1cCBvbmx5IG5lYXIgdGhlIHdhbGtlcjogZmxhdCBpbmsgb24gYmxhbmsgcGFwZXIganVzdCBiZWhpbmQgdGhlXHJcbi8vIHJvbGwsIHdoaXRlIHJlbGllZiBuZXh0LCBmdWxsIGNvbG91ciBvbmNlIGhlIGdldHMgdGhlcmUuXHJcbi8vICAgUiA9IFtyb2xsIGxpbmUgeiwgZ2FwIGJlZm9yZSBhbnl0aGluZyByaXNlcywgcmlzZSBsZW5ndGgsIHogd2hlcmUgdGhlIG5lYXIgc2lkZSBmb2xkcyBmbGF0IGFnYWluXSwgRiA9IGNvbG91ciBmcm9udCB6XHJcbmNvbnN0IFJJU0UgPSBgZmxvYXQgcmlzZShmbG9hdCB6KXsgZmxvYXQgZCA9IGNsYW1wKCh6IC0gUi54IC0gUi55KS9SLnosIDAuLCAxLiksIHUgPSBkIC0gMS4sIGUgPSBjbGFtcCgoUi53IC0geikvMi4sIDAuLCAxLik7IHJldHVybiAoMS4gKyAyLjQqdSp1KnUgKyAxLjQqdSp1KSplOyB9IC8vIHRoZSBuZWFyIHNpZGUgaXMgYSBzdHJhaWdodCBjcmVhc2UsIHNvIHRoZSBsYXllcnMgbmV2ZXIgY3Jvc3Mgd2hpbGUgaXQgZm9sZHNcclxuZmxvYXQgZnJvbnQodmVjMyBQKXsgcmV0dXJuIFAueiAtIEYgKyAoc2luKFAueCoxLjMgKyBQLnoqLjcpKi41ICsgc2luKFAueCoyLjkgLSBQLnoqMi4xKSouMjYgKyBzaW4oUC54Ki41NSkqLjYpKi44OyB9YDtcclxuY29uc3QgVlNfTEFORCA9IGAjdmVyc2lvbiAzMDAgZXNcclxubGF5b3V0KGxvY2F0aW9uPTApIGluIHZlYzMgcDsgbGF5b3V0KGxvY2F0aW9uPTEpIGluIHZlYzQgbjsgbGF5b3V0KGxvY2F0aW9uPTIpIGluIHZlYzQgYTsgbGF5b3V0KGxvY2F0aW9uPTMpIGluIHZlYzMgYjtcclxudW5pZm9ybSBtYXQ0IFZQOyB1bmlmb3JtIHZlYzMgQywgUzsgdW5pZm9ybSBmbG9hdCBaLCBGOyB1bmlmb3JtIHZlYzQgUjsgdW5pZm9ybSB2ZWMyIEQ7XHJcbm91dCB2ZWMzIEEsIEIsIFA7IG91dCB2ZWMyIFU7IG91dCBmbG9hdCByOyBmbGF0IG91dCBmbG9hdCBNO1xyXG4ke1JJU0V9XHJcbnZvaWQgbWFpbigpeyB2ZWMzIHEgPSBwKlMgKyBDOyBQID0gdmVjMyhxLngsIHEueSwgcS56ICsgWik7IHIgPSByaXNlKFAueiArIChhLncqMjU1LiAtIDEyOC4pLzE2Lik7IFUgPSB2ZWMyKHEueC9ELnggKyAuNSwgLXEuei9ELnkpOyBNID0gZmxvb3Iobi53KjEyNy4gKyAuNSk7IEEgPSBhLnJnYjsgQiA9IGI7IFAueSAqPSByOyBpZiAoTSA+IDMuNSkgUC55ICs9IHEueSouMDM1KigxLiAtIGNsYW1wKHIsIDAuLCAxLikpOyBnbF9Qb3NpdGlvbiA9IFZQKnZlYzQoUCwgMS4pOyB9YDtcclxuY29uc3QgVE9ORSA9IGBcclxudmVjMyB0b25lKHZlYzMgeCl7IHggPSBtYXgoeCwgMC4pOyB2ZWMzIHkgPSBjbGFtcCgoeCooMi41MSp4ICsgLjAzKSkvKHgqKDIuNDMqeCArIC41OSkgKyAuMTQpLCAwLiwgMS4pOyByZXR1cm4gbWl4KHkqMTIuOTIsIDEuMDU1KnBvdyh5LCB2ZWMzKDEuLzIuNCkpIC0gLjA1NSwgc3RlcCguMDAzMTMwOCwgeSkpOyB9YDtcclxuY29uc3QgRlNfTEFORCA9IGAjdmVyc2lvbiAzMDAgZXNcclxucHJlY2lzaW9uIGhpZ2hwIGZsb2F0OyBpbiB2ZWMzIEEsIEIsIFA7IGluIHZlYzIgVTsgaW4gZmxvYXQgcjsgZmxhdCBpbiBmbG9hdCBNOyBvdXQgdmVjNCBvO1xyXG51bmlmb3JtIHNhbXBsZXIyRCBMTSwgTE47IHVuaWZvcm0gZmxvYXQgRiwgSzsgdW5pZm9ybSB2ZWM0IFI7IHVuaWZvcm0gdmVjMyBJTks7XHJcbiR7UklTRX1cclxuJHtUT05FfVxyXG52b2lkIG1haW4oKXtcclxuICBpZiAoUC56IDwgUi54KSBkaXNjYXJkO1xyXG4gIGZsb2F0IHMgPSBjbGFtcChyLCAwLiwgMS4pLCBlID0gZnJvbnQoUCksIGYgPSBzbW9vdGhzdGVwKDAuLCAuMywgZSk7IHZlYzMgYywgdyA9IHRvbmUodmVjMyguOTQsIC45NTUsIC45OCkqMS42Mik7XHJcbiAgaWYgKE0gPiA1LjUpIHsgaWYgKFAueiA8IEspIGRpc2NhcmQ7IGMgPSBBOyB9XHJcbiAgZWxzZSBpZiAoTSA+IDQuNSkgYyA9IG1peChJTkssIEEsIFAueSA+IC4wMiA/IGYgOiAxLik7XHJcbiAgZWxzZSBpZiAoTSA+IDMuNSkgeyB2ZWMzIGwgPSB0ZXh0dXJlKExNLCBVKS5yZ2I7IGwgKj0gbCoyLjU7IGZsb2F0IGQgPSB0ZXh0dXJlKExOLCBVKS5yOyBkICo9IGQqMi41OyBjID0gbWl4KHRvbmUodmVjMyguOTQsIC45NTUsIC45OCkqbWl4KDEuNjIsIGQsIHMpKSwgdG9uZShwb3coQSwgdmVjMygyLjIpKSptaXgodmVjMygxLjM1KSwgbCwgcykpLCBmKTsgfVxyXG4gIGVsc2UgeyBpZiAociA8IC4wNykgZGlzY2FyZDsgYyA9IG1peChtaXgodywgQiwgcyksIEEsIGYpOyB9XHJcbiAgYyAqPSAxLiAtIC4yKnNtb290aHN0ZXAoMC4sIC4xMiwgZSkqKDEuIC0gc21vb3Roc3RlcCguMTIsIC44LCBlKSk7IC8vIHRoZSB3ZXQgZWRnZSBvZiB0aGUgY29sb3VyXHJcbiAgbyA9IHZlYzQoYywgMS4pO1xyXG59YDtcclxuY29uc3QgVlNfRFlOID0gYCN2ZXJzaW9uIDMwMCBlc1xyXG5sYXlvdXQobG9jYXRpb249MCkgaW4gdmVjMyBwOyBsYXlvdXQobG9jYXRpb249MSkgaW4gdmVjNCBuOyBsYXlvdXQobG9jYXRpb249MikgaW4gdmVjNCBjO1xyXG5sYXlvdXQobG9jYXRpb249NCkgaW4gdmVjNCByMDsgbGF5b3V0KGxvY2F0aW9uPTUpIGluIHZlYzQgcjE7IGxheW91dChsb2NhdGlvbj02KSBpbiB2ZWM0IHIyOyBsYXlvdXQobG9jYXRpb249NykgaW4gdmVjNCBxO1xyXG51bmlmb3JtIG1hdDQgVlA7IHVuaWZvcm0gdmVjMyBDLCBTOyB1bmlmb3JtIHZlYzMgUEFbMThdO1xyXG5vdXQgdmVjMyBBLCBOLCBXLCBEOyBmbGF0IG91dCB2ZWMyIE07XHJcbnZlYzMgY3ViZShpbnQgaSwgdmVjMyBuLCB2ZWMzIHcpeyByZXR1cm4gKG4ueD4wLiA/IFBBW2ldIDogUEFbaSsxXSkqdy54ICsgKG4ueT4wLiA/IFBBW2krMl0gOiBQQVtpKzNdKSp3LnkgKyAobi56PjAuID8gUEFbaSs0XSA6IFBBW2krNV0pKncuejsgfVxyXG52b2lkIG1haW4oKXtcclxuICB2ZWM0IGwgPSB2ZWM0KHAqUyArIEMsIDEuKTsgVyA9IHZlYzMoZG90KHIwLGwpLCBkb3QocjEsbCksIGRvdChyMixsKSk7XHJcbiAgdmVjMyBzID0gdmVjMyhkb3QodmVjMyhyMC54LHIxLngscjIueCksIHZlYzMocjAueCxyMS54LHIyLngpKSwgZG90KHZlYzMocjAueSxyMS55LHIyLnkpLCB2ZWMzKHIwLnkscjEueSxyMi55KSksIGRvdCh2ZWMzKHIwLnoscjEueixyMi56KSwgdmVjMyhyMC56LHIxLnoscjIueikpKTtcclxuICB2ZWMzIGUgPSBuLnh5ei9tYXgocywgdmVjMygxZS04KSk7IE4gPSBub3JtYWxpemUodmVjMyhkb3QocjAueHl6LGUpLCBkb3QocjEueHl6LGUpLCBkb3QocjIueHl6LGUpKSk7XHJcbiAgdmVjMyB3ID0gTipOOyBmbG9hdCB4ID0gY2xhbXAoVy54LzMuMiwgLTEuLCAxLik7IGludCBqID0geCA8IDAuID8gMCA6IDY7IGZsb2F0IGYgPSB4IDwgMC4gPyB4ICsgMS4gOiB4O1xyXG4gIEEgPSBtaXgoY3ViZShqLCBOLCB3KSwgY3ViZShqKzYsIE4sIHcpLCBmKSpjLmEqYy5hOyBEID0gcG93KGMucmdiLCB2ZWMzKDIuMikpKnEucmdiOyBNID0gdmVjMihuLncqMTI3LiwgcS5hKTsgZ2xfUG9zaXRpb24gPSBWUCp2ZWM0KFcsMS4pO1xyXG59YDtcclxuY29uc3QgRlNfRFlOID0gYCN2ZXJzaW9uIDMwMCBlc1xyXG5wcmVjaXNpb24gaGlnaHAgZmxvYXQ7IGluIHZlYzMgQSwgTiwgVywgRDsgZmxhdCBpbiB2ZWMyIE07IG91dCB2ZWM0IG87IHVuaWZvcm0gdmVjMyBFO1xyXG4ke1RPTkV9XHJcbnZvaWQgbWFpbigpe1xyXG4gIHZlYzMgTCA9IEEsIG4gPSBub3JtYWxpemUoTiksIHYgPSBub3JtYWxpemUoRSAtIFcpLCBjID0gRCpMLCBoID0gbm9ybWFsaXplKHYgKyBub3JtYWxpemUodmVjMygtLjYsLjgsLjEpKSk7IGZsb2F0IGcgPSBwb3coMS4gLSBtYXgoZG90KG4sIHYpLCAwLiksIDMuKTtcclxuICBjICs9IChwb3cobWF4KGRvdChuLCBoKSwgMC4pLCA1MC4pKihNLnggPiAuNSAmJiBNLnggPCAxLjUgPyAuNSA6IC4xKSArIGcqLjE0KSpMO1xyXG4gIGlmIChNLnggPiAxLjUpIGMgPSBEKjEuMzsgYyArPSBEKk0ueTsgbyA9IHZlYzQodG9uZShjKSwgMS4pO1xyXG59YDtcclxuY29uc3QgVlNfRlggPSBgI3ZlcnNpb24gMzAwIGVzXHJcbmxheW91dChsb2NhdGlvbj0wKSBpbiB2ZWMyIHA7IGxheW91dChsb2NhdGlvbj00KSBpbiB2ZWM0IHIwOyBsYXlvdXQobG9jYXRpb249NSkgaW4gdmVjNCByMTsgbGF5b3V0KGxvY2F0aW9uPTYpIGluIHZlYzQgcjI7IGxheW91dChsb2NhdGlvbj03KSBpbiB2ZWM0IHE7IGxheW91dChsb2NhdGlvbj04KSBpbiB2ZWM0IGs7XHJcbnVuaWZvcm0gbWF0NCBWUDsgb3V0IHZlYzIgdTsgZmxhdCBvdXQgdmVjNCBjLCB6OyB2b2lkIG1haW4oKXsgdSA9IHA7IGMgPSBxOyB6ID0gazsgdmVjNCBsID0gdmVjNChwLCAwLiwgMS4pOyBnbF9Qb3NpdGlvbiA9IFZQKnZlYzQoZG90KHIwLGwpLCBkb3QocjEsbCksIGRvdChyMixsKSwgMS4pOyB9YDtcclxuY29uc3QgRlNfRlggPSBgI3ZlcnNpb24gMzAwIGVzXHJcbnByZWNpc2lvbiBoaWdocCBmbG9hdDsgaW4gdmVjMiB1OyBmbGF0IGluIHZlYzQgYywgejsgb3V0IHZlYzQgbztcclxudm9pZCBtYWluKCl7IGZsb2F0IGE7IGZsb2F0IHIgPSBsZW5ndGgodSk7XHJcbiAgaWYgKHoueCA8IC41KSB7IGEgPSAxLiAtIHNtb290aHN0ZXAoei55LCAxLiwgcik7IGEgKj0gYTsgfVxyXG4gIGVsc2UgaWYgKHoueCA8IDEuNSkgeyBmbG9hdCB2ID0gdS55Ki41ICsgLjUsIHcgPSBtaXgoMS4sIHoueSwgdik7IGEgPSAoMS4gLSBzbW9vdGhzdGVwKC4zNSwgMS4sIGFicyh1LngpL3cpKSpwb3codiwgei56KTsgfVxyXG4gIGVsc2UgaWYgKHoueCA8IDIuNSkgeyBhID0gc21vb3Roc3RlcCh6LnkgLSB6LnosIHoueSwgcikqKDEuIC0gc21vb3Roc3RlcCh6LnksIHoueSArIHoueiwgcikpOyB9XHJcbiAgZWxzZSB7IHZlYzIgcSA9IHNtb290aHN0ZXAodmVjMigxLiksIHZlYzIoMS4pIC0gei55eiwgYWJzKHUpKTsgYSA9IHEueCpxLnk7IH1cclxuICBhICo9IHoudzsgbyA9IHZlYzQoYy5yZ2IqYSwgYy5hKmEpOyB9YDtcclxuXHJcbmFzeW5jIGZ1bmN0aW9uIHVucGFjayh1cmwpIHtcclxuICBjb25zdCByID0gYXdhaXQgZmV0Y2godXJsKTsgaWYgKCFyLm9rKSB0aHJvdyBuZXcgRXJyb3IodXJsICsgJyAnICsgci5zdGF0dXMpO1xyXG4gIGNvbnN0IGIgPSBhd2FpdCBuZXcgUmVzcG9uc2Uoci5ib2R5LnBpcGVUaHJvdWdoKG5ldyBEZWNvbXByZXNzaW9uU3RyZWFtKCdnemlwJykpKS5hcnJheUJ1ZmZlcigpO1xyXG4gIGNvbnN0IHUgPSBuZXcgVWludDhBcnJheShiKSwgbiA9IG5ldyBEYXRhVmlldyhiKS5nZXRVaW50MzIoMCwgdHJ1ZSksIGggPSBKU09OLnBhcnNlKG5ldyBUZXh0RGVjb2RlcigpLmRlY29kZSh1LnN1YmFycmF5KDQsIDQgKyBuKSkpOyBsZXQgYXQgPSA0ICsgbjtcclxuICBjb25zdCB0YWtlID0gKGspID0+IHUuc3ViYXJyYXkoYXQsIChhdCArPSBrKSk7XHJcbiAgY29uc3QgcDE2ID0gKGssIG91dCwgb2ZmLCBzdCkgPT4geyBjb25zdCBsbyA9IHRha2UoayksIGhpID0gdGFrZShrKTsgbGV0IHAgPSAwOyBmb3IgKGxldCBpID0gMDsgaSA8IGs7IGkrKykgeyBjb25zdCB6ID0gbG9baV0gfCAoaGlbaV0gPDwgOCk7IHAgKz0geiAmIDEgPyAtKCh6ICsgMSkgPj4gMSkgOiB6ID4+IDE7IG91dFtvZmYgKyBpICogc3RdID0gcDsgfSB9O1xyXG4gIGNvbnN0IHA4ID0gKGssIG91dCwgb2ZmLCBzdCwgYWRkKSA9PiB7IGNvbnN0IHMgPSB0YWtlKGspOyBsZXQgcCA9IDA7IGZvciAobGV0IGkgPSAwOyBpIDwgazsgaSsrKSB7IHAgPSAocCArIHNbaV0pICYgMjU1OyBvdXRbb2ZmICsgaSAqIHN0XSA9IGFkZCA9PT0gdW5kZWZpbmVkID8gcCA6IHAgKyBvdXRbYWRkICsgaSAqIHN0XTsgfSB9O1xyXG4gIGNvbnN0IHYgPSBoLnYsIGJ1ZiA9IG5ldyBBcnJheUJ1ZmZlcih2ICogMjApLCBzMTYgPSBuZXcgSW50MTZBcnJheShidWYpLCBiOCA9IG5ldyBVaW50OEFycmF5KGJ1Zik7XHJcbiAgZm9yIChsZXQgYSA9IDA7IGEgPCAzOyBhKyspIHAxNih2LCBzMTYsIGEsIDEwKTtcclxuICBmb3IgKGxldCBhID0gMDsgYSA8IDQ7IGErKykgcDgodiwgYjgsIDggKyBhLCAyMCk7XHJcbiAgZm9yIChjb25zdCBvIG9mIGgudGFibGUgPyBbMTJdIDogWzEyLCAxNl0pIHsgcDgodiwgYjgsIG8gKyAxLCAyMCk7IHA4KHYsIGI4LCBvLCAyMCwgbyArIDEpOyBwOCh2LCBiOCwgbyArIDIsIDIwLCBvICsgMSk7IH1cclxuICBwOCh2LCBiOCwgMTUsIDIwKTtcclxuICBjb25zdCBJID0gbmV3IFVpbnQxNkFycmF5KGguaSArIGguZyk7IHAxNihoLmkgKyBoLmcsIEksIDAsIDEpO1xyXG4gIHJldHVybiB7IGgsIGJ1ZiwgSSB9O1xyXG59XHJcblxyXG5cclxuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZUVuZ2luZShjYW52YXMsIGZvcmNlKSB7XHJcbiAgY29uc3QgZ2wgPSBjYW52YXMuZ2V0Q29udGV4dCgnd2ViZ2wyJywgeyBhbnRpYWxpYXM6IHRydWUsIGFscGhhOiB0cnVlLCBwcmVtdWx0aXBsaWVkQWxwaGE6IHRydWUsIHN0ZW5jaWw6IGZhbHNlLCBwb3dlclByZWZlcmVuY2U6ICdkZWZhdWx0JywgZmFpbElmTWFqb3JQZXJmb3JtYW5jZUNhdmVhdDogIWZvcmNlIH0pO1xyXG4gIGlmICghZ2wpIHJldHVybiBudWxsOyBnbC5jbGVhckNvbG9yKDAsIDAsIDAsIDApO1xyXG4gIGNvbnN0IHByb2cgPSAodnMsIGZzKSA9PiB7XHJcbiAgICBjb25zdCBwID0gZ2wuY3JlYXRlUHJvZ3JhbSgpOyBmb3IgKGNvbnN0IFt0LCBzXSBvZiBbW2dsLlZFUlRFWF9TSEFERVIsIHZzXSwgW2dsLkZSQUdNRU5UX1NIQURFUiwgZnNdXSkgeyBjb25zdCBoID0gZ2wuY3JlYXRlU2hhZGVyKHQpOyBnbC5zaGFkZXJTb3VyY2UoaCwgcyk7IGdsLmNvbXBpbGVTaGFkZXIoaCk7IGdsLmF0dGFjaFNoYWRlcihwLCBoKTsgaWYgKCFnbC5nZXRTaGFkZXJQYXJhbWV0ZXIoaCwgZ2wuQ09NUElMRV9TVEFUVVMpICYmICFnbC5pc0NvbnRleHRMb3N0KCkpIHRocm93IG5ldyBFcnJvcihnbC5nZXRTaGFkZXJJbmZvTG9nKGgpKTsgfVxyXG4gICAgZ2wubGlua1Byb2dyYW0ocCk7IGlmICghZ2wuZ2V0UHJvZ3JhbVBhcmFtZXRlcihwLCBnbC5MSU5LX1NUQVRVUykgJiYgIWdsLmlzQ29udGV4dExvc3QoKSkgdGhyb3cgbmV3IEVycm9yKGdsLmdldFByb2dyYW1JbmZvTG9nKHApKTtcclxuICAgIGNvbnN0IHUgPSB7fTsgZm9yIChsZXQgaSA9IDAsIG4gPSBnbC5nZXRQcm9ncmFtUGFyYW1ldGVyKHAsIGdsLkFDVElWRV9VTklGT1JNUyk7IGkgPCBuOyBpKyspIHsgY29uc3QgayA9IGdsLmdldEFjdGl2ZVVuaWZvcm0ocCwgaSkubmFtZS5yZXBsYWNlKCdbMF0nLCAnJyk7IHVba10gPSBnbC5nZXRVbmlmb3JtTG9jYXRpb24ocCwgayk7IH0gcmV0dXJuIHsgcCwgdSB9O1xyXG4gIH07XHJcbiAgY29uc3QgUFMgPSBwcm9nKFZTX0xBTkQsIEZTX0xBTkQpLCBQRCA9IHByb2coVlNfRFlOLCBGU19EWU4pLCBQWCA9IHByb2coVlNfRlgsIEZTX0ZYKSwgYW5pc28gPSBnbC5nZXRFeHRlbnNpb24oJ0VYVF90ZXh0dXJlX2ZpbHRlcl9hbmlzb3Ryb3BpYycpO1xyXG4gIGNvbnN0IG1lc2ggPSAoeyBoLCBidWYsIEkgfSkgPT4ge1xyXG4gICAgY29uc3QgdmFvID0gZ2wuY3JlYXRlVmVydGV4QXJyYXkoKSwgYnVmcyA9IFtnbC5jcmVhdGVCdWZmZXIoKSwgZ2wuY3JlYXRlQnVmZmVyKCldOyBnbC5iaW5kVmVydGV4QXJyYXkodmFvKTsgZ2wuYmluZEJ1ZmZlcihnbC5BUlJBWV9CVUZGRVIsIGJ1ZnNbMF0pOyBnbC5idWZmZXJEYXRhKGdsLkFSUkFZX0JVRkZFUiwgYnVmLCBnbC5TVEFUSUNfRFJBVyk7XHJcbiAgICBnbC5lbmFibGVWZXJ0ZXhBdHRyaWJBcnJheSgwKTsgZ2wudmVydGV4QXR0cmliUG9pbnRlcigwLCAzLCBnbC5TSE9SVCwgdHJ1ZSwgMjAsIDApOyBnbC5lbmFibGVWZXJ0ZXhBdHRyaWJBcnJheSgxKTsgZ2wudmVydGV4QXR0cmliUG9pbnRlcigxLCA0LCBnbC5CWVRFLCB0cnVlLCAyMCwgOCk7XHJcbiAgICBnbC5lbmFibGVWZXJ0ZXhBdHRyaWJBcnJheSgyKTsgZ2wudmVydGV4QXR0cmliUG9pbnRlcigyLCA0LCBnbC5VTlNJR05FRF9CWVRFLCB0cnVlLCAyMCwgMTIpO1xyXG4gICAgaWYgKCFoLnRhYmxlKSB7IGdsLmVuYWJsZVZlcnRleEF0dHJpYkFycmF5KDMpOyBnbC52ZXJ0ZXhBdHRyaWJQb2ludGVyKDMsIDMsIGdsLlVOU0lHTkVEX0JZVEUsIHRydWUsIDIwLCAxNik7IH1cclxuICAgIGdsLmJpbmRCdWZmZXIoZ2wuRUxFTUVOVF9BUlJBWV9CVUZGRVIsIGJ1ZnNbMV0pOyBnbC5idWZmZXJEYXRhKGdsLkVMRU1FTlRfQVJSQVlfQlVGRkVSLCBJLCBnbC5TVEFUSUNfRFJBVyk7IGdsLmJpbmRWZXJ0ZXhBcnJheShudWxsKTsgcmV0dXJuIHsgdmFvLCBoLCBidWZzIH07XHJcbiAgfTtcclxuICBjb25zdCBwaWN0dXJlID0gYXN5bmMgKHVybCkgPT4ge1xyXG4gICAgY29uc3QgciA9IGF3YWl0IGZldGNoKHVybCk7IGlmICghci5vaykgdGhyb3cgbmV3IEVycm9yKHVybCArICcgJyArIHIuc3RhdHVzKTsgY29uc3QgYiA9IGF3YWl0IGNyZWF0ZUltYWdlQml0bWFwKGF3YWl0IHIuYmxvYigpLCB7IGNvbG9yU3BhY2VDb252ZXJzaW9uOiAnbm9uZScsIHByZW11bHRpcGx5QWxwaGE6ICdub25lJyB9KSwgdCA9IGdsLmNyZWF0ZVRleHR1cmUoKTtcclxuICAgIGdsLmJpbmRUZXh0dXJlKGdsLlRFWFRVUkVfMkQsIHQpOyBnbC50ZXhJbWFnZTJEKGdsLlRFWFRVUkVfMkQsIDAsIGdsLlJHQkEsIGdsLlJHQkEsIGdsLlVOU0lHTkVEX0JZVEUsIGIpOyBnbC5nZW5lcmF0ZU1pcG1hcChnbC5URVhUVVJFXzJEKTsgZ2wudGV4UGFyYW1ldGVyaShnbC5URVhUVVJFXzJELCBnbC5URVhUVVJFX01JTl9GSUxURVIsIGdsLkxJTkVBUl9NSVBNQVBfTElORUFSKTsgZ2wudGV4UGFyYW1ldGVyaShnbC5URVhUVVJFXzJELCBnbC5URVhUVVJFX1dSQVBfUywgZ2wuQ0xBTVBfVE9fRURHRSk7IGdsLnRleFBhcmFtZXRlcmkoZ2wuVEVYVFVSRV8yRCwgZ2wuVEVYVFVSRV9XUkFQX1QsIGdsLkNMQU1QX1RPX0VER0UpO1xyXG4gICAgaWYgKGFuaXNvKSBnbC50ZXhQYXJhbWV0ZXJmKGdsLlRFWFRVUkVfMkQsIGFuaXNvLlRFWFRVUkVfTUFYX0FOSVNPVFJPUFlfRVhULCA0KTsgYi5jbG9zZSgpOyByZXR1cm4gdDtcclxuICB9O1xyXG4gIGNvbnN0IHJvb21zID0ge307IGxldCBwYXJ0cyA9IG51bGw7IGNvbnN0IGluc3QgPSBnbC5jcmVhdGVCdWZmZXIoKSwgcXVhZFZhbyA9IGdsLmNyZWF0ZVZlcnRleEFycmF5KCk7XHJcbiAgZ2wuYmluZFZlcnRleEFycmF5KHF1YWRWYW8pOyBnbC5iaW5kQnVmZmVyKGdsLkFSUkFZX0JVRkZFUiwgZ2wuY3JlYXRlQnVmZmVyKCkpOyBnbC5idWZmZXJEYXRhKGdsLkFSUkFZX0JVRkZFUiwgbmV3IEZsb2F0MzJBcnJheShbLTEsIC0xLCAxLCAtMSwgLTEsIDEsIDEsIDFdKSwgZ2wuU1RBVElDX0RSQVcpOyBnbC5lbmFibGVWZXJ0ZXhBdHRyaWJBcnJheSgwKTsgZ2wudmVydGV4QXR0cmliUG9pbnRlcigwLCAyLCBnbC5GTE9BVCwgZmFsc2UsIDAsIDApOyBmb3IgKGxldCBpID0gNDsgaSA8IDk7IGkrKykgeyBnbC5lbmFibGVWZXJ0ZXhBdHRyaWJBcnJheShpKTsgZ2wudmVydGV4QXR0cmliRGl2aXNvcihpLCAxKTsgfSBnbC5iaW5kVmVydGV4QXJyYXkobnVsbCk7XHJcbiAgbGV0IFZQID0gbmV3IEZsb2F0MzJBcnJheSgxNiksIGV5ZSA9IFswLCAwLCAxXTsgY29uc3QgYmF0Y2ggPSBuZXcgTWFwKCksIGZ4ID0geyBkOiBuZXcgRmxvYXQzMkFycmF5KDIwICogMjU2KSwgbjogMCB9O1xyXG4gIGNvbnN0IGJ1Y2tldCA9IChrKSA9PiB7IGxldCBiID0gYmF0Y2guZ2V0KGspOyBpZiAoIWIpIGJhdGNoLnNldChrLCAoYiA9IHsgZDogbmV3IEZsb2F0MzJBcnJheSgxNiAqIDMyKSwgbjogMCB9KSk7IHJldHVybiBiOyB9O1xyXG4gIGNvbnN0IEUgPSB7XHJcbiAgICBnbCwgcm9vbXMsIGdldCB2cCgpIHsgcmV0dXJuIFZQOyB9LCBxdWFsaXR5OiAxLCBzdGF0czogeyBkcmF3czogMCwgdHJpczogMCB9LFxyXG4gICAgYXN5bmMgcm9vbShpZCwgYmFzZSwgdiA9ICcnKSB7IGNvbnN0IFtkLCBsbSwgbG5dID0gYXdhaXQgUHJvbWlzZS5hbGwoW3VucGFjayhgJHtiYXNlfSR7aWR9LmJpbiR7dn1gKSwgcGljdHVyZShgJHtiYXNlfSR7aWR9LndlYnAke3Z9YCksIHBpY3R1cmUoYCR7YmFzZX0ke2lkfS1kYXkud2VicCR7dn1gKV0pLCBtID0gbWVzaChkKSwgcCA9IGQuaC5wcm9iZXMsIG9uID0gW10sIG9mZiA9IFtdOyBmb3IgKGxldCBpID0gMDsgaSA8IHAubGVuZ3RoOyBpICs9IDYpIHsgb24ucHVzaChwW2ldLCBwW2kgKyAxXSwgcFtpICsgMl0pOyBvZmYucHVzaChwW2kgKyAzXSwgcFtpICsgNF0sIHBbaSArIDVdKTsgfSByb29tc1tpZF0gPSB7IC4uLm0sIGxtLCBsbiwgZHJvcCgpIHsgZm9yIChjb25zdCBiIG9mIG0uYnVmcykgZ2wuZGVsZXRlQnVmZmVyKGIpOyBnbC5kZWxldGVWZXJ0ZXhBcnJheShtLnZhbyk7IGdsLmRlbGV0ZVRleHR1cmUobG0pOyBnbC5kZWxldGVUZXh0dXJlKGxuKTsgZGVsZXRlIHJvb21zW2lkXTsgfSwgb246IG5ldyBGbG9hdDMyQXJyYXkob24pLCBvZmY6IG5ldyBGbG9hdDMyQXJyYXkob2ZmKSB9OyB9LFxyXG4gICAgYXN5bmMgcGFydHModXJsKSB7IHBhcnRzID0gbWVzaChhd2FpdCB1bnBhY2sodXJsKSk7IGdsLmJpbmRWZXJ0ZXhBcnJheShwYXJ0cy52YW8pOyBnbC5iaW5kQnVmZmVyKGdsLkFSUkFZX0JVRkZFUiwgaW5zdCk7IGZvciAobGV0IGkgPSA0OyBpIDwgODsgaSsrKSB7IGdsLmVuYWJsZVZlcnRleEF0dHJpYkFycmF5KGkpOyBnbC52ZXJ0ZXhBdHRyaWJEaXZpc29yKGksIDEpOyB9IGdsLmJpbmRWZXJ0ZXhBcnJheShudWxsKTsgfSxcclxuICAgIGdldCByZWFkeSgpIHsgcmV0dXJuICEhcGFydHM7IH0sXHJcbiAgICBzaXplKHcsIGgpIHsgaWYgKGNhbnZhcy53aWR0aCAhPT0gdyB8fCBjYW52YXMuaGVpZ2h0ICE9PSBoKSB7IGNhbnZhcy53aWR0aCA9IHc7IGNhbnZhcy5oZWlnaHQgPSBoOyB9IH0sXHJcbiAgICAvLyB0aGUgY2FtZXJhIGZpcnN0LCBzbyBjYWxsZXJzIGNhbiBwcm9qZWN0IHdpdGggRS52cCBiZWZvcmUgYW55dGhpbmcgaXMgZHJhd25cclxuICAgIGFpbShjYW0pIHsgZXllID0gY2FtLmV5ZTsgVlAgPSB2aWV3UHJvaihjYW0uZXllLCBjYW0uYXQsIGNhbS5mb3YsIGNhbnZhcy53aWR0aCAvIGNhbnZhcy5oZWlnaHQsIGNhbS5zeCwgY2FtLnN5KTsgfSxcclxuICAgIGJlZ2luKCkgeyBFLnN0YXRzLmRyYXdzID0gRS5zdGF0cy50cmlzID0gMDsgZ2wudmlld3BvcnQoMCwgMCwgTWF0aC5yb3VuZChjYW52YXMud2lkdGggKiBFLnF1YWxpdHkpLCBNYXRoLnJvdW5kKGNhbnZhcy5oZWlnaHQgKiBFLnF1YWxpdHkpKTsgZ2wuZW5hYmxlKGdsLkRFUFRIX1RFU1QpOyBnbC5lbmFibGUoZ2wuQ1VMTF9GQUNFKTsgZ2wuZGlzYWJsZShnbC5CTEVORCk7IGdsLmRlcHRoTWFzayh0cnVlKTsgZ2wuY2xlYXIoZ2wuQ09MT1JfQlVGRkVSX0JJVCB8IGdsLkRFUFRIX0JVRkZFUl9CSVQpOyB9LFxyXG4gICAgLy8gdyA9IHsgcm9sbDogWzRdLCBmcm9udCwgd2Fsa2VkLCBpbmsgfVxyXG4gICAgbGFuZChpZCwgeiwgdywgc2l6ZSkge1xyXG4gICAgICBjb25zdCByID0gcm9vbXNbaWRdOyBpZiAoIXIpIHJldHVybjsgY29uc3QgeyB1LCBwIH0gPSBQUywgaCA9IHIuaDsgZ2wudXNlUHJvZ3JhbShwKTsgZ2wudW5pZm9ybU1hdHJpeDRmdih1LlZQLCBmYWxzZSwgVlApOyBnbC51bmlmb3JtM2Z2KHUuQywgaC5jKTsgZ2wudW5pZm9ybTNmdih1LlMsIGgucyk7IGdsLnVuaWZvcm0xZih1LlosIHopOyBnbC51bmlmb3JtNGZ2KHUuUiwgdy5yb2xsKTsgZ2wudW5pZm9ybTFmKHUuRiwgdy5mcm9udCk7IGdsLnVuaWZvcm0xZih1LkssIHcud2Fsa2VkKTsgZ2wudW5pZm9ybTJmdih1LkQsIHNpemUpOyBnbC51bmlmb3JtM2Z2KHUuSU5LLCB3Lmluayk7XHJcbiAgICAgIGdsLmFjdGl2ZVRleHR1cmUoZ2wuVEVYVFVSRTApOyBnbC5iaW5kVGV4dHVyZShnbC5URVhUVVJFXzJELCByLmxtKTsgZ2wudW5pZm9ybTFpKHUuTE0sIDApOyBnbC5hY3RpdmVUZXh0dXJlKGdsLlRFWFRVUkUxKTsgZ2wuYmluZFRleHR1cmUoZ2wuVEVYVFVSRV8yRCwgci5sbik7IGdsLnVuaWZvcm0xaSh1LkxOLCAxKTtcclxuICAgICAgZ2wuYmluZFZlcnRleEFycmF5KHIudmFvKTsgZ2wuZHJhd0VsZW1lbnRzKGdsLlRSSUFOR0xFUywgaC5pLCBnbC5VTlNJR05FRF9TSE9SVCwgMCk7IEUuc3RhdHMuZHJhd3MrKzsgRS5zdGF0cy50cmlzICs9IGguaSAvIDM7XHJcbiAgICB9LFxyXG4gICAgcHV0KHBhcnQsIG0sIGMgPSBbMSwgMSwgMV0sIGdsb3cgPSAwKSB7IGNvbnN0IGIgPSBidWNrZXQocGFydCk7IGlmIChiLm4gKiAxNiA9PT0gYi5kLmxlbmd0aCkgeyBjb25zdCBkID0gbmV3IEZsb2F0MzJBcnJheShiLmQubGVuZ3RoICogMik7IGQuc2V0KGIuZCk7IGIuZCA9IGQ7IH0gY29uc3QgbyA9IGIubisrICogMTYsIGQgPSBiLmQ7IGZvciAobGV0IGkgPSAwOyBpIDwgMTI7IGkrKykgZFtvICsgaV0gPSBtW2ldOyBkW28gKyAxMl0gPSBjWzBdOyBkW28gKyAxM10gPSBjWzFdOyBkW28gKyAxNF0gPSBjWzJdOyBkW28gKyAxNV0gPSBnbG93OyB9LFxyXG4gICAgLy8gZHJhdyBldmVyeXRoaW5nIHB1dCgpIHNpbmNlIHRoZSBsYXN0IGZsdXNoLCBsaXQgYnkgdGhlIHByb2JlcyBvZiBvbmUgcGFuZWwgKGRheSA9IHBsYWluIGRheWxpZ2h0KVxyXG4gICAgZmx1c2goaWQsIGRheSkge1xyXG4gICAgICBjb25zdCByID0gcm9vbXNbaWRdID8/IE9iamVjdC52YWx1ZXMocm9vbXMpWzBdOyBpZiAoIXBhcnRzIHx8ICFyKSB7IGZvciAoY29uc3QgYiBvZiBiYXRjaC52YWx1ZXMoKSkgYi5uID0gMDsgcmV0dXJuOyB9IGNvbnN0IHsgdSB9ID0gUEQsIGggPSBwYXJ0cy5oO1xyXG4gICAgICBnbC51c2VQcm9ncmFtKFBELnApOyBnbC51bmlmb3JtTWF0cml4NGZ2KHUuVlAsIGZhbHNlLCBWUCk7IGdsLnVuaWZvcm0zZnYodS5DLCBoLmMpOyBnbC51bmlmb3JtM2Z2KHUuUywgaC5zKTsgZ2wudW5pZm9ybTNmdih1LlBBLCBkYXkgPyByLm9mZiA6IHIub24pOyBnbC51bmlmb3JtM2Z2KHUuRSwgZXllKTsgZ2wuYmluZFZlcnRleEFycmF5KHBhcnRzLnZhbyk7IGdsLmJpbmRCdWZmZXIoZ2wuQVJSQVlfQlVGRkVSLCBpbnN0KTtcclxuICAgICAgZm9yIChjb25zdCBbbmFtZSwgYl0gb2YgYmF0Y2gpIHtcclxuICAgICAgICBpZiAoIWIubikgY29udGludWU7IGNvbnN0IHQgPSBoLnRhYmxlW25hbWVdOyBpZiAoIXQpIHsgY29uc29sZS53YXJuKCdubyBwYXJ0JywgbmFtZSk7IGIubiA9IDA7IGNvbnRpbnVlOyB9XHJcbiAgICAgICAgZ2wuYnVmZmVyRGF0YShnbC5BUlJBWV9CVUZGRVIsIGIuZC5zdWJhcnJheSgwLCBiLm4gKiAxNiksIGdsLlNUUkVBTV9EUkFXKTsgZm9yIChsZXQgaSA9IDA7IGkgPCA0OyBpKyspIGdsLnZlcnRleEF0dHJpYlBvaW50ZXIoNCArIGksIDQsIGdsLkZMT0FULCBmYWxzZSwgNjQsIGkgKiAxNik7XHJcbiAgICAgICAgZ2wuZHJhd0VsZW1lbnRzSW5zdGFuY2VkKGdsLlRSSUFOR0xFUywgdFsxXSwgZ2wuVU5TSUdORURfU0hPUlQsIHRbMF0gKiAyLCBiLm4pOyBFLnN0YXRzLmRyYXdzKys7IEUuc3RhdHMudHJpcyArPSAodFsxXSAvIDMpICogYi5uOyBiLm4gPSAwO1xyXG4gICAgICB9XHJcbiAgICB9LFxyXG4gICAgLy8gc29mdCBzaGFkb3dzIChraW5kIDApLCBsaWdodCBjb25lcyAoMSksIHJpbmdzICgyKSwgc29mdCBib3hlcyAoMykuIGEgPSAxIGNvdmVycywgYSA9IDAgYWRkcyBsaWdodFxyXG4gICAgZ2xvdyhtLCByZ2IsIGEsIGtpbmQsIHAxLCBwMiwgc3RyZW5ndGgpIHsgaWYgKGZ4Lm4gPT09IDI1NikgcmV0dXJuOyBjb25zdCBvID0gZngubisrICogMjAsIGQgPSBmeC5kOyBmb3IgKGxldCBpID0gMDsgaSA8IDEyOyBpKyspIGRbbyArIGldID0gbVtpXTsgZFtvICsgMTJdID0gcmdiWzBdOyBkW28gKyAxM10gPSByZ2JbMV07IGRbbyArIDE0XSA9IHJnYlsyXTsgZFtvICsgMTVdID0gYTsgZFtvICsgMTZdID0ga2luZDsgZFtvICsgMTddID0gcDE7IGRbbyArIDE4XSA9IHAyOyBkW28gKyAxOV0gPSBzdHJlbmd0aDsgfSxcclxuICAgIGZsdXNoRngoKSB7XHJcbiAgICAgIGlmICghZngubikgcmV0dXJuOyBnbC51c2VQcm9ncmFtKFBYLnApOyBnbC51bmlmb3JtTWF0cml4NGZ2KFBYLnUuVlAsIGZhbHNlLCBWUCk7IGdsLmJpbmRWZXJ0ZXhBcnJheShxdWFkVmFvKTsgZ2wuYmluZEJ1ZmZlcihnbC5BUlJBWV9CVUZGRVIsIGluc3QpOyBnbC5idWZmZXJEYXRhKGdsLkFSUkFZX0JVRkZFUiwgZnguZC5zdWJhcnJheSgwLCBmeC5uICogMjApLCBnbC5TVFJFQU1fRFJBVyk7IGZvciAobGV0IGkgPSAwOyBpIDwgNTsgaSsrKSBnbC52ZXJ0ZXhBdHRyaWJQb2ludGVyKDQgKyBpLCA0LCBnbC5GTE9BVCwgZmFsc2UsIDgwLCBpICogMTYpO1xyXG4gICAgICBnbC5lbmFibGUoZ2wuQkxFTkQpOyBnbC5ibGVuZEZ1bmMoZ2wuT05FLCBnbC5PTkVfTUlOVVNfU1JDX0FMUEhBKTsgZ2wuZGVwdGhNYXNrKGZhbHNlKTsgZ2wuZGlzYWJsZShnbC5DVUxMX0ZBQ0UpOyBnbC5kcmF3QXJyYXlzSW5zdGFuY2VkKGdsLlRSSUFOR0xFX1NUUklQLCAwLCA0LCBmeC5uKTsgZ2wuZW5hYmxlKGdsLkNVTExfRkFDRSk7IGdsLmRlcHRoTWFzayh0cnVlKTsgZ2wuZGlzYWJsZShnbC5CTEVORCk7IEUuc3RhdHMuZHJhd3MrKzsgZngubiA9IDA7XHJcbiAgICB9LFxyXG4gIH07XHJcbiAgcmV0dXJuIEU7XHJcbn1cclxuLy8gdGhlIHNhbWUgY3VydmUgb24gdGhlIENQVSwgZm9yIHRoaW5ncyB0aGF0IHN0YW5kIG9uIHRoZSBwYXBlclxyXG5leHBvcnQgY29uc3QgcmlzZUF0ID0gKFIsIHopID0+IHsgY29uc3QgZCA9IE1hdGgubWluKDEsIE1hdGgubWF4KDAsICh6IC0gUlswXSAtIFJbMV0pIC8gUlsyXSkpLCB1ID0gZCAtIDEsIGUgPSBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCAoUlszXSAtIHopIC8gMikpOyByZXR1cm4gKDEgKyAyLjQgKiB1ICogdSAqIHUgKyAxLjQgKiB1ICogdSkgKiBlOyB9O1xyXG4iLCAiLy8gV2hlcmUgdGhlIGNhbWVyYSwgdGhlIHJvbGwgYW5kIHRoZSBjb2xvdXIgYXJlIGZvciBhbnkgcG9pbnQgcyBvZiB0aGUgd2FsayAoMy41ID0gaGFsZndheSBmcm9tIGNoYXB0ZXIgMyB0byA0KS5cclxuaW1wb3J0IHsgTCwgVyB9IGZyb20gJy4vbWFwLmpzJztcclxuaW1wb3J0IHsgY2xhbXAsIG1peCB9IGZyb20gJy4vbWF0aC5qcyc7XHJcbmV4cG9ydCBjb25zdCBGT1YgPSAwLjQyO1xyXG4vLyB2ID0geyBzcGFuOiB3b3JsZCBoZWlnaHQgaW4gdmlldywgc3gsIHN5OiBsZW5zIHNoaWZ0LCBwaXRjaCwgeWF3LCB4OiBhaW0gfVxyXG5leHBvcnQgZnVuY3Rpb24gY2FtZXJhKHMsIHYpIHtcclxuICBjb25zdCB6ID0gLShzICogTCArICh2LnogPz8gOS40KSksIGQgPSB2LnNwYW4gLyAyIC8gTWF0aC50YW4oRk9WIC8gMiksIHAgPSB2LnBpdGNoID8/IDAuNzQsIHkgPSB2LnlhdyA/PyAwLCBhdCA9IFt2LnggPz8gMCwgdi55ID8/IDAuNiwgel07XHJcbiAgcmV0dXJuIHsgYXQsIGV5ZTogW2F0WzBdICsgTWF0aC5zaW4oeSkgKiBNYXRoLmNvcyhwKSAqIGQsIGF0WzFdICsgTWF0aC5zaW4ocCkgKiBkLCBhdFsyXSArIE1hdGguY29zKHkpICogTWF0aC5jb3MocCkgKiBkXSwgZm92OiBGT1YsIHN4OiB2LnN4ID8/IDAsIHN5OiB2LnN5ID8/IDAgfTtcclxufVxyXG4vLyBob3cgbXVjaCBwYXBlciBpcyBzdGlsbCByb2xsZWQgdXAsIGFuZCB3aGVyZSB0aGUgcm9sbCB0b3VjaGVzIHRoZSB0YWJsZS4gb3BlbjogMC4uMSwgdGhlIG9wZW5pbmcgc2hvdFxyXG5leHBvcnQgY29uc3Qgcm9sbCA9IChzLCBuLCBvcGVuID0gMSkgPT4geyBjb25zdCB6ID0gLShzICogTCArIEwgKyA1LjQpLCBlbmQgPSAtKG4gKiBMKSArIDIuNSwgenogPSBNYXRoLm1heCh6LCBlbmQpLCBsZWZ0ID0gY2xhbXAoKHp6ICsgbiAqIEwpIC8gKG4gKiBMKSk7IHJldHVybiB7IHo6IG9wZW4gPCAxID8gbWl4KDEuMiwgenosIG9wZW4pIDogenosIHI6IDAuMyArIDAuNTUgKiBNYXRoLnNxcnQobGVmdCkgfTsgfTtcclxuLy8gdGhlIG5lYXIgc2lkZSBmb2xkcyBmbGF0LCBhbmQgc29vbmVyIGJldHdlZW4gdHdvIGNoYXB0ZXJzLCBzbyBub3RoaW5nIHN0YW5kcyBpbiBmcm9udCBvZiB0aGUgd2Fsa2Vyc1xyXG5leHBvcnQgY29uc3Qgd29ybGQgPSAocywgbiwgd2Fsa2VkLCBvcGVuID0gMSkgPT4gKHsgcm9sbDogW3JvbGwocywgbiwgb3BlbikueiwgMC43LCA1LjYsIE1hdGgubWF4KHdhbGtlZCArIDMuNCwgLShzICogTCkgKyAwLjYgLSA2LjUgKiBNYXRoLnNpbigocyAtIE1hdGguZmxvb3IocykpICogTWF0aC5QSSkpXSwgZnJvbnQ6IG9wZW4gPCAxID8gbWl4KDIsIC0ocyAqIEwgKyBMIC0gMC42KSwgY2xhbXAob3BlbiAqIDEuMjUgLSAwLjI1KSkgOiAtKHMgKiBMICsgTCAtIDAuNiksIHdhbGtlZCwgaW5rOiBbMC4xMywgMC4xNywgMC4yOV0gfSk7XHJcbmV4cG9ydCB7IFcsIEwgfTtcclxuIiwgIi8vIFRoZSB0d28gd2Fsa2Vycy4gQmVhbiBib2R5IGFuZCBub29kbGUgbGltYnMgZm9yIEFyeWFuLCBhIHNtYWxsIHRpbiByb2JvdCB0aGF0XHJcbi8vIGdhaW5zIG9uZSBwYXJ0IHBlciBjaGFwdGVyLiBCb3RoIGFyZSBwb3NlZCBldmVyeSBmcmFtZSBmcm9tIGEgZmV3IG51bWJlcnMuXHJcbmltcG9ydCB7IHRycywgbXVsLCBhcHBseSwgcm9kLCBtaXgsIGNsYW1wLCBoZXhMaW4gfSBmcm9tICcuL21hdGguanMnO1xyXG5jb25zdCBJTksgPSBbMC4wNTUsIDAuMDc1LCAwLjJdLCBZRUwgPSBoZXhMaW4oJyNmZmM0MmUnKTtcclxuZXhwb3J0IGNvbnN0IFZFUk1JTElPTiA9IGhleExpbignI2YwNDQyYicpO1xyXG5cclxuLy8gTmFtZWQgcG9zZXM6IGhhbmRzIGFuZCBmZWV0IGluIGJvZHkgc3BhY2UsIHRpbHQgPSBob3cgZmFyIGhlIGxpZXMgb24gaGlzIHNpZGVcclxuY29uc3QgUCA9IHtcclxuICBoYW5nOiB7IHQ6IDEuMTIsIGg6IFtbLTAuOTgsIDAuMzYsIDAuMl0sIFswLjkyLCAwLjUsIDAuMjVdXSwgZjogW1stMC40MiwgLTEuMTIsIDAuMV0sIFswLjM0LCAtMS4yLCAwLjA1XV0gfSxcclxuICB1cDogeyB0OiAwLjA1LCBoOiBbWy0wLjYyLCAxLjEyLCAwLjJdLCBbMC42MiwgMS4xMiwgMC4yXV0sIGY6IFtbLTAuMjQsIC0xLjA4LCAwLjA4XSwgWzAuMjYsIC0xLjAyLCAwLjA1XV0gfSxcclxuICBzbmVhazogeyB0OiAwLjE4LCBoOiBbWy0wLjUsIDAuMiwgMC42Ml0sIFswLjUyLCAwLjI4LCAwLjY2XV0sIGY6IFtbLTAuMzQsIC0xLjAsIDAuMTJdLCBbMC40MiwgLTAuODYsIDAuMV1dIH0sXHJcbiAgcmVhY2g6IHsgdDogMC41NSwgaDogW1stMC44LCAtMC4xLCAwLjJdLCBbMS4wMiwgMC40MiwgMC4zXV0sIGY6IFtbLTAuNSwgLTEuMDIsIDAuMDJdLCBbMC4wMiwgLTEuMTYsIDAuMV1dIH0sXHJcbiAgc2hydWc6IHsgdDogMC4wMiwgaDogW1stMC44NiwgMC4xMiwgMC4zMl0sIFswLjg2LCAwLjEyLCAwLjMyXV0sIGY6IFtbLTAuMjIsIC0xLjEsIDAuMDZdLCBbMC4yMiwgLTEuMSwgMC4wNl1dIH0sXHJcbiAgcGhvbmU6IHsgdDogMC4xMiwgaDogW1stMC42LCAtMC4yNSwgMC4zXSwgWzAuNSwgMC41LCAwLjY2XV0sIGY6IFtbLTAuMjQsIC0xLjA4LCAwLjA1XSwgWzAuMjYsIC0xLjAyLCAwLjA4XV0gfSxcclxuICBwcmVzczogeyB0OiAwLjEsIGg6IFtbLTAuNTUsIC0wLjEsIDAuM10sIFsxLjAsIDAuMywgLTAuMV1dLCBmOiBbWy0wLjIxLCAtMC45OCwgMC4wNF0sIFswLjIxLCAtMC45OCwgMC4wNF1dIH0sXHJcbiAgdGFrZTogeyB0OiAwLjA4LCBoOiBbWy0wLjksIDAuNjYsIDAuMDVdLCBbMC41NSwgLTAuMSwgMC4zXV0sIGY6IFtbLTAuMjEsIC0wLjk4LCAwLjA0XSwgWzAuMjEsIC0wLjk4LCAwLjA0XV0gfSxcclxuICBjYXVnaHQ6IHsgdDogMC4wMiwgaDogW1stMC42OCwgMC43MiwgMC4xNl0sIFswLjY4LCAwLjcyLCAwLjE2XV0sIGY6IFtbLTAuMjQsIC0wLjk4LCAwLjA0XSwgWzAuMjQsIC0wLjk4LCAwLjA0XV0gfSxcclxuICBzdGVlcjogeyB0OiAwLjA0LCBoOiBbWzAuNjIsIDAuNDIsIDAuMzRdLCBbMC45OCwgMC42MiwgLTAuMDJdXSwgZjogW1stMC4yMSwgLTAuOTgsIDAuMDRdLCBbMC4yMSwgLTAuOTgsIDAuMDRdXSB9LFxyXG4gIGhvbGQ6IHsgdDogMCwgaDogW1stMC40MiwgMS4xMiwgMC4yNF0sIFswLjQyLCAxLjEyLCAwLjI0XV0sIGY6IFtbLTAuMjEsIC0wLjk4LCAwLjA0XSwgWzAuMjEsIC0wLjk4LCAwLjA0XV0gfSxcclxuICBjaGVlcjogeyB0OiAwLCBoOiBbWy0wLjYyLCAwLjk1LCAwLjJdLCBbMC42MiwgMC45NSwgMC4yXV0sIGY6IFtbLTAuMjEsIC0wLjk4LCAwLjA0XSwgWzAuMjEsIC0wLjk4LCAwLjA0XV0gfSxcclxuICBzdGFuZDogeyB0OiAwLCBoOiBbWy0wLjYsIC0wLjMsIDAuMl0sIFswLjYsIC0wLjMsIDAuMl1dLCBmOiBbWy0wLjIxLCAtMC45OCwgMC4wNF0sIFswLjIxLCAtMC45OCwgMC4wNF1dIH0sXHJcbn07XHJcbmNvbnN0IEwzID0gKGEsIGIsIGspID0+IFttaXgoYVswXSwgYlswXSwgayksIG1peChhWzFdLCBiWzFdLCBrKSwgbWl4KGFbMl0sIGJbMl0sIGspXTtcclxuZXhwb3J0IGNvbnN0IGJsZW5kID0gKGEsIGIsIGspID0+IHsgYSA9IHR5cGVvZiBhID09PSAnc3RyaW5nJyA/IFBbYV0gOiBhOyBiID0gdHlwZW9mIGIgPT09ICdzdHJpbmcnID8gUFtiXSA6IGI7IHJldHVybiB7IHQ6IG1peChhLnQsIGIudCwgayksIGg6IFtMMyhhLmhbMF0sIGIuaFswXSwgayksIEwzKGEuaFsxXSwgYi5oWzFdLCBrKV0sIGY6IFtMMyhhLmZbMF0sIGIuZlswXSwgayksIEwzKGEuZlsxXSwgYi5mWzFdLCBrKV0gfTsgfTtcclxuXHJcbi8vIHRoZSBzYW1lIHBvc2Ugd2l0aCBib3RoIGZlZXQgb24gdGhlIGZsb29yXHJcbmV4cG9ydCBjb25zdCBncm91bmQgPSAocCwgaykgPT4geyBwID0gdHlwZW9mIHAgPT09ICdzdHJpbmcnID8gUFtwXSA6IHA7IHJldHVybiB7IHQ6IG1peChwLnQsIE1hdGgubWluKHAudCwgMC42KSAqIDAuMTgsIGspLCBoOiBwLmgsIGY6IFtMMyhwLmZbMF0sIFAuc3RhbmQuZlswXSwgayksIEwzKHAuZlsxXSwgUC5zdGFuZC5mWzFdLCBrKV0gfTsgfTtcclxuLy8gb25lIHN0ZXAgb2YgYSB0cm90OiBmZWV0IHN3aW5nLCBoYW5kcyBzd2luZyBhZ2FpbnN0IHRoZW1cclxuZXhwb3J0IGNvbnN0IHN0cmlkZSA9IChwLCBhLCBrKSA9PiB7IGNvbnN0IHMgPSBNYXRoLnNpbihhKSwgYyA9IE1hdGguY29zKGEpLCB1cCA9ICh2KSA9PiBNYXRoLm1heCgwLCB2KSAqIDAuMjQgKiBrOyByZXR1cm4geyB0OiBwLnQsIGg6IFtbcC5oWzBdWzBdLCBwLmhbMF1bMV0sIHAuaFswXVsyXSAtIHMgKiAwLjMgKiBrXSwgW3AuaFsxXVswXSwgcC5oWzFdWzFdLCBwLmhbMV1bMl0gKyBzICogMC4zICoga11dLCBmOiBbW3AuZlswXVswXSwgcC5mWzBdWzFdICsgdXAoYyksIHAuZlswXVsyXSArIHMgKiAwLjQgKiBrXSwgW3AuZlsxXVswXSwgcC5mWzFdWzFdICsgdXAoLWMpLCBwLmZbMV1bMl0gLSBzICogMC40ICoga11dIH07IH07XHJcblxyXG4vLyB0d28tYm9uZSBsaW1iIHRocm91Z2ggYSBzb2Z0IGVsYm93XHJcbmZ1bmN0aW9uIGxpbWIoRSwgTSwgYSwgYiwgbGVuLCBiZW5kLCByLCBjLCBlbmRQYXJ0LCBlbmRSb3QpIHtcclxuICBjb25zdCBkeCA9IGJbMF0gLSBhWzBdLCBkeSA9IGJbMV0gLSBhWzFdLCBkeiA9IGJbMl0gLSBhWzJdLCBkID0gTWF0aC5oeXBvdChkeCwgZHksIGR6KSB8fCAxZS01LCBxID0gTWF0aC5taW4oZCwgbGVuICogMC45OTkpLCBrID0gcSAvIGQ7XHJcbiAgY29uc3QgZSA9IFthWzBdICsgZHggKiBrLCBhWzFdICsgZHkgKiBrLCBhWzJdICsgZHogKiBrXSwgcyA9IE1hdGguc3FydChNYXRoLm1heCgwLCAobGVuICogbGVuIC0gcSAqIHEpIC8gNCkpICogMC45O1xyXG4gIGNvbnN0IG0gPSBbKGFbMF0gKyBlWzBdKSAvIDIgKyBiZW5kWzBdICogcywgKGFbMV0gKyBlWzFdKSAvIDIgKyBiZW5kWzFdICogcywgKGFbMl0gKyBlWzJdKSAvIDIgKyBiZW5kWzJdICogc107XHJcbiAgRS5wdXQoJ3JvZCcsIG11bChNLCByb2QoYSwgbSwgcikpLCBjKTsgRS5wdXQoJ3JvZCcsIG11bChNLCByb2QobSwgZSwgciAqIDAuOTQpKSwgYyk7IEUucHV0KCdiYWxsJywgbXVsKE0sIHRycyhtWzBdLCBtWzFdLCBtWzJdLCAwLCAwLCAwLCByKSksIGMpO1xyXG4gIEUucHV0KGVuZFBhcnQsIG11bChNLCB0cnMoZVswXSwgZVsxXSwgZVsyXSwgLi4uZW5kUm90KSkpO1xyXG59XHJcblxyXG4vLyBvOiB7IHgseSx6LCB5YXcsIHN3aW5nLCBwb3NlLCB0LCBsb29rOlt4LHldLCBmZWFyIDAuLjEsIHN0aWxsLCB3aG8gfVxyXG5leHBvcnQgZnVuY3Rpb24gcGVyc29uKEUsIG8pIHtcclxuICBjb25zdCB3aG8gPSBvLndobyA/PyAnYXJ5YW4nLCB0ID0gby50LCB3ID0gby5zdGlsbCA/IDAgOiAxLCBwID0gdHlwZW9mIG8ucG9zZSA9PT0gJ3N0cmluZycgPyBQW28ucG9zZV0gOiBvLnBvc2UsIHdvYiA9IE1hdGguc2luKHQgKiAyLjEpICogMC4wNiAqIHcgKiAoMC40ICsgcC50KTtcclxuICBjb25zdCBNID0gbXVsKG8uYXQgPz8gdHJzKG8ueCwgby55LCBvLnosIDAsIG8ueWF3ID8/IDAsIChvLnN3aW5nID8/IDApKSwgdHJzKDAsIDAsIDAsIDAsIDAsIHAudCArIHdvYiwgby5zID8/IDEpKTtcclxuICBFLnB1dCh3aG8sIE0pO1xyXG4gIGNvbnN0IGtpY2sgPSAoaSwgYSkgPT4gTWF0aC5zaW4odCAqIDMuMSArIGkgKiAyLjIpICogYSAqIHcgKiAoMC4yNSArIHAudCAqIDAuNzUgKyAoby5mZWFyID8/IDApICogMS42KSwgYyA9IG8uc2xlZXZlID8/IFlFTDtcclxuICBmb3IgKGNvbnN0IGkgb2YgWzAsIDFdKSB7XHJcbiAgICBjb25zdCBzID0gaSA/IDEgOiAtMSwgaCA9IHAuaFtpXSwgZiA9IHAuZltpXTtcclxuICAgIGxpbWIoRSwgTSwgWzAuMzcgKiBzLCAwLjA2LCAwLjA1XSwgW2hbMF0gKyBraWNrKGksIDAuMDUpLCBoWzFdICsga2ljayhpICsgMywgMC4wOSksIGhbMl1dLCAwLjgyLCBbMC4zNSAqIHMsIC0wLjgsIC0wLjM1XSwgMC4wODUsIGMsIG8uaGFuZCA/PyAnaGFuZCcsIFswLCAwLCBpID8gLTAuNSA6IDAuNSwgcywgMSwgMV0uc2xpY2UoMCwgMykpO1xyXG4gICAgbGltYihFLCBNLCBbMC4yICogcywgLTAuNSwgMC4wMl0sIFtmWzBdICsga2ljayhpICsgMSwgMC4wNyksIGZbMV0gKyBraWNrKGkgKyA1LCAwLjA1KSwgZlsyXV0sIDAuNzIsIFswLjI1ICogcywgMC4xLCAwLjldLCAwLjEsIG8ubGVncyA/PyBJTkssIG8uZm9vdCA/PyAnZm9vdCcsIFtwLnQgPiAwLjQgPyAwLjUgOiAwLCAwLjE4ICogcywgMF0pO1xyXG4gIH1cclxuICBjb25zdCBMID0gby5sb29rID8/IFswLCAwXSwgYmxpbmsgPSAhby5zdGlsbCAmJiAodCAqIDAuMzEpICUgMSA+IDAuOTc1ID8gMC4xMiA6IDEsIGJpZyA9IDEgKyAoby5mZWFyID8/IDApICogMC4zNTtcclxuICBpZiAoIW8ubm9FeWVzKSBmb3IgKGNvbnN0IHMgb2YgWy0xLCAxXSkgRS5wdXQoJ3B1cGlsJywgbXVsKE0sIHRycygwLjE1NSAqIHMgKyBjbGFtcChMWzBdLCAtMSwgMSkgKiAwLjA1LCAoby5leWVZID8/IDAuNDcpICsgY2xhbXAoTFsxXSwgLTEsIDEpICogMC4wNDUsIDAuMzg1LCAwLCAwLjMgKiBzLCAwLCAwLjA1NSAqIGJpZywgMC4wNzUgKiBiaWcgKiBibGluaywgMC4wMykpKTtcclxuICByZXR1cm4gTTtcclxufVxyXG5leHBvcnQgZnVuY3Rpb24gYXJ5YW4oRSwgbykgeyBjb25zdCBNID0gcGVyc29uKEUsIG8pOyBFLnB1dChvLnBhY2sgPyAncGFjaycgOiAnc2F0Y2hlbCcsIE0pOyBpZiAoby5mbGFnKSBFLnB1dCgnYmFubmVyJywgTSk7IHJldHVybiBNOyB9XHJcblxyXG4vLyBvOiB7IHgsIHksIHosIHlhdywgcywgdCwgbjogaG93IG1hbnkgcGxhY2VzIGl0IGhhcyBsZWFybmVkIGZyb20sIHN0ZXAsIGs6IHdhbGtpbmcgMC4uMSwgbG9vaywgcGFpbnQsIGFybXMgfVxyXG4vLyBib29tIDAuLjEgdGFrZXMgaXQgYXBhcnQ7IGhvdCBpcyB0aGUgcGFydCBiZWluZyBsb29rZWQgYXQ7IGF0IGNvbGxlY3RzIHdoZXJlIGV2ZXJ5IHBhcnQgZW5kZWQgdXBcclxuY29uc3QgQVBBUlQgPSB7IGhlYXJ0OiBbLTAuOTIsIDAuMywgMC40NV0sIGNoaXA6IFswLjk1LCAtMC4yOCwgMC41NV0sIGJveDogWzEuMiwgMC4zLCAtMC4xXSwgYmVhZHM6IFswLCAtMC4yLCAwXSwgaGVhZDogWzAsIDAuMzQsIDBdLCBleWU6IFstMC4xLCAwLjA0LCAwLjYyXSwgc3RhcjogWzAsIDAuMiwgMF0sIHZvaWNlOiBbMC45MiwgLTAuMDUsIDAuNF0sIGVhcnM6IFswLCAwLjA4LCAwXSwgaGFuZDogWzAuNSwgMC4wMiwgMC4xMl0sIGZlZXQ6IFswLjIsIC0wLjI2LCAwLjFdIH07XHJcbmV4cG9ydCBmdW5jdGlvbiByb2JvdChFLCBvKSB7XHJcbiAgY29uc3QgdCA9IG8udCwgayA9IG8uayA/PyAwLCBhID0gby5zdGVwID8/IDAsIG4gPSBvLmZyaWVuZCA/IDMuNSA6IG8ubiwgYyA9IG8ucGFpbnQgPz8gVkVSTUlMSU9OLCBiID0gby5ib29tID8/IDAsIGJvYiA9IE1hdGguYWJzKE1hdGguc2luKGEpKSAqIDAuMDUgKiBrICsgKG4gPyBNYXRoLnNpbih0ICogMi40KSAqIDAuMDEyIDogMCksIGRlYWQgPSBuIDwgMTtcclxuICBjb25zdCBNID0gbXVsKHRycyhvLngsIG8ueSwgby56LCAwLCBvLnlhdyA/PyAwLCAwLCBvLnMgPz8gMSksIHRycygwLCAwLjYyICsgYm9iIC0gKG8udGlsdCA/IDAuMyAqIE1hdGguc2luKG8udGlsdCkgOiAwKSArIGIgKiAwLjQyLCAwLCAwLCAwLCBNYXRoLnNpbihhKSAqIDAuMDUgKiBrICsgKG8udGlsdCA/PyAwKSkpO1xyXG4gIGNvbnN0IG9mZiA9IChrZXksIEIsIHNpZGUgPSAxLCBhdCA9IFswLCAwLCAwXSkgPT4geyBpZiAoIWIpIHJldHVybiBCOyBjb25zdCB2ID0gQVBBUlRba2V5XSwgaCA9IG8uaG90ID09PSBrZXkgPyAxIDogMCwgdyA9IE1hdGguc2luKHQgKiAxLjYgKyB2WzBdICogMyArIHZbMV0gKiA1KSAqIDAuMDMsIGcgPSBiICogKDEgKyBoICogMC4xMiksIG0gPSBtdWwoQiwgdHJzKHZbMF0gKiBnICogc2lkZSwgdlsxXSAqIGcgKyB3ICogYiwgdlsyXSAqIGcgKyBoICogMC4xMiAqIGIpKTsgaWYgKG8uYXQpIG8uYXRba2V5XSA9IGFwcGx5KG0sIC4uLmF0KTsgcmV0dXJuIGggPyBtdWwobXVsKG0sIHRycyhhdFswXSwgYXRbMV0sIGF0WzJdLCAwLCAwLCAwLCAxICsgMC4yMiAqIGIpKSwgdHJzKC1hdFswXSwgLWF0WzFdLCAtYXRbMl0pKSA6IG07IH07XHJcbiAgY29uc3QgbGltYiA9IGIgPCAwLjM7IGZvciAoY29uc3QgaSBvZiBbMCwgMV0pIHsgY29uc3QgcyA9IGkgPyAxIDogLTEsIHEgPSBNYXRoLnNpbihhICsgaSAqIE1hdGguUEkpLCBmID0gWzAuMTggKiBzLCAtMC41IC0gYm9iICsgTWF0aC5tYXgoMCwgTWF0aC5jb3MoYSArIGkgKiBNYXRoLlBJKSkgKiAwLjEzICogaywgcSAqIDAuMiAqIGtdOyBpZiAobGltYikgRS5wdXQoJ3JvZCcsIG11bChNLCByb2QoWzAuMTcgKiBzLCAtMC4yNCwgMF0sIGYsIDAuMDYpKSwgWzAuMSwgMC4wNywgMC4wNjVdKTsgRS5wdXQoJ3Jmb290JywgbXVsKG9mZignZmVldCcsIE0sIHMsIGYpLCB0cnMoZlswXSwgZlsxXSwgZlsyXSkpLCBjKTsgfVxyXG4gIEUucHV0KCdyYm9keScsIGIgJiYgby5ob3QgPT09ICdkcm9wJyA/IG11bChNLCB0cnMoMCwgMCwgMCwgMCwgMCwgMCwgMSArIDAuMSAqIGIpKSA6IE0sIGMpOyBpZiAoby5hdCkgby5hdC5kcm9wID0gYXBwbHkoTSwgMCwgMCwgMC4zKTsgaWYgKG4gPj0gMSkgeyBjb25zdCB1ID0gKHQgKiAxLjEpICUgMSwgcCA9IHUgPCAwLjEyID8gdSAvIDAuMTIgOiB1IDwgMC4zID8gMSAtICh1IC0gMC4xMikgLyAwLjE4IDogMDsgRS5wdXQoJ3JoZWFydCcsIG11bChvZmYoJ2hlYXJ0JywgTSwgMSwgWzAsIDAsIDAuM10pLCB0cnMoMCwgMCwgMCwgMCwgMCwgMCwgKDEgKyBwICogMC4xMikgKiAoMSArIGIgKiAwLjkpKSksIFsxLCAxLCAxXSwgMC4yICsgcCk7IH1cclxuICBpZiAobiA+PSAyKSBFLnB1dCgncmNvZGUnLCBvZmYoJ2NoaXAnLCBNLCAxLCBbMCwgLTAuMjUsIDAuMjhdKSk7IGlmIChuID49IDEyKSBFLnB1dCgncnNjYXJmJywgTSwgWzAuNzgsIDAuMDMsIDAuMDVdKTsgaWYgKG4gPj0gNikgRS5wdXQoJ3JjcmF0ZScsIG9mZignYm94JywgTSwgMSwgWzAsIDAsIC0wLjQ2XSkpOyBpZiAobiA+PSA4KSBFLnB1dCgncmJlYWRzJywgbXVsKG9mZignYmVhZHMnLCBNLCAxLCBbMCwgLTAuMjcsIDBdKSwgdHJzKDAsIDAsIDAsIDAsIGIgKiB0ICogMC4zLCAwLCAxICsgYiAqIDAuMzUsIDEsIDEgKyBiICogMC4zNSkpKTtcclxuICBjb25zdCBMID0gby5sb29rID8/IFswLCAwXSwgaGQgPSBvZmYoJ2hlYWQnLCBtdWwoTSwgdHJzKDAsIDAuMzYsIDAsIGRlYWQgPyAwLjQyIDogLWNsYW1wKExbMV0sIC0xLCAxKSAqIDAuMTYsIGNsYW1wKExbMF0sIC0xLCAxKSAqIDAuNDIsIGRlYWQgPyAwLjI0IDogTWF0aC5zaW4odCAqIDEuMykgKiAwLjAzKSkpOyBFLnB1dCgncmhlYWQnLCBoZCwgYyk7XHJcbiAgaWYgKG4gPj0gMykgeyBjb25zdCBibCA9IDEgLSAoby5zaHV0ID8/ICgodCAqIDAuMjcpICUgMSA+IDAuOTY1ID8gMC45IDogMCkpLCBleSA9IG9mZignZXllJywgaGQsIDEsIFswLCAwLjMsIDAuMzddKTsgRS5wdXQoJ3JleWUnLCBtdWwoZXksIHRycygwLCAwLjMgKiAoMSAtIGJsKSwgMCwgMCwgMCwgMCwgMSwgYmwsIDEpKSk7IEUucHV0KCdwdXBpbCcsIG11bChleSwgdHJzKGNsYW1wKExbMF0sIC0xLCAxKSAqIDAuMDc1LCAwLjMgKyBjbGFtcChMWzFdLCAtMSwgMSkgKiAwLjA2LCAwLjQxLCAwLCAwLCAwLCAwLjA3NSwgMC4wNzUgKiBibCwgMC4wMikpKTsgfSBlbHNlIEUucHV0KCdyY3Jvc3MnLCBoZCk7XHJcbiAgaWYgKG4gPj0gNCkgRS5wdXQoJ3JzdGFyJywgb2ZmKCdzdGFyJywgaGQsIDEsIFswLCAxLjA1LCAwXSksIFsxLCAxLCAxXSwgMC4xICsgMC4xICogTWF0aC5zaW4odCAqIDMpKTsgaWYgKG4gPj0gOSkgRS5wdXQoJ3J2b2ljZScsIG11bChvZmYoJ3ZvaWNlJywgaGQsIDEsIFswLCAwLjE2LCAwLjM3XSksIHRycygwLCAwLCAwLCAwLCAwLCAwLCAxICsgYiAqIDAuNiwgKDEgKyBiICogMC42KSAqICgxICsgKG8udGFsayA/PyAwKSAqIDAuNSAqIE1hdGguc2luKHQgKiAxOSkpLCAxKSksIFsxLCAxLCAxXSwgMC4xKTsgaWYgKG4gPj0gMTEpIEUucHV0KCdyZWFycycsIG11bChvZmYoJ2VhcnMnLCBoZCwgMSwgWzAuNjIsIDAuMzEsIDBdKSwgdHJzKDAsIDAsIDAsIDAsIDAsIDAsIDEgKyBiICogMC41NSwgMSwgMSkpKTtcclxuICBpZiAobiA+PSA3IHx8IG8uZnJpZW5kKSBmb3IgKGNvbnN0IGkgb2YgWzAsIDFdKSB7IGNvbnN0IHMgPSBpID8gMSA6IC0xLCB3ID0gby5hcm1zPy5baV0gPz8gWzAuNTYgKiBzLCAtMC4yNCwgMC4xNCArIE1hdGguc2luKGEgKyBpICogTWF0aC5QSSkgKiAwLjIgKiBrXSwgbSA9IFswLjUgKiBzLCAod1sxXSArIDAuMTIpIC8gMiAtIDAuMDIsIHdbMl0gLyAyIC0gMC4wNl07IGlmIChsaW1iKSB7IEUucHV0KCdyb2QnLCBtdWwoTSwgcm9kKFswLjM4ICogcywgMC4xMiwgMF0sIG0sIDAuMDUpKSwgWzAuMSwgMC4wNywgMC4wNjVdKTsgRS5wdXQoJ3JvZCcsIG11bChNLCByb2QobSwgdywgMC4wNSkpLCBbMC4xLCAwLjA3LCAwLjA2NV0pOyB9IEUucHV0KCdyaGFuZCcsIG11bChvZmYoJ2hhbmQnLCBNLCBzLCB3KSwgdHJzKHdbMF0sIHdbMV0sIHdbMl0sIDAsIDAsIHMgKiAwLjIpKSwgYyk7IH1cclxuICByZXR1cm4gTTtcclxufVxyXG5leHBvcnQgeyBQIGFzIFBPU0VTIH07XHJcbiIsICIvLyBXaGF0IG1vdmVzIGluIGVhY2ggY2hhcHRlci4gRXZlcnl0aGluZyBpcyBkcmF3biBpbiB0aGUgcGFuZWwncyBvd24gY29vcmRpbmF0ZXM6XHJcbi8vIHggdG8gdGhlIHJpZ2h0LCB5IHVwIGZyb20gdGhlIHBhcGVyLCB6IGF3YXkgZnJvbSB0aGUgcmVhZGVyICgwIHRvIC0xNS41KS5cclxuaW1wb3J0IHsgQ0hBUFRFUlMsIFQsIEwsIGF0IH0gZnJvbSAnLi9tYXAuanMnO1xyXG5pbXBvcnQgeyB0cnMsIG11bCwgcm9kLCBtaXgsIGNsYW1wLCBzbW9vdGgsIGJhY2tPdXQsIGJvdW5jZU91dCwgaGV4TGluLCBkYW1wLCBUQVUgfSBmcm9tICcuL21hdGguanMnO1xyXG5pbXBvcnQgeyByaXNlQXQgfSBmcm9tICcuL2VuZ2luZS5qcyc7XHJcbmltcG9ydCB7IHJvYm90LCBhcnlhbiwgc3RyaWRlLCBQT1NFUyB9IGZyb20gJy4vY2FzdC5qcyc7XHJcbmNvbnN0IFJFRCA9IGhleExpbignI2YwNDQyYicpLCBZRUwgPSBoZXhMaW4oJyNmZmM0MmUnKSwgV0hJVEUgPSBbMC45MiwgMC45MywgMC45NV0sIElOSyA9IFswLjAxMywgMC4wMiwgMC4wNV0sIFdPT0QgPSBbMC40MiwgMC4yNCwgMC4xMV07XHJcbi8vIHdoYXQgdGhlIGRlbW9zIGFuZCB0aGUgcGFnZSB0ZWxsIHRoZSBzY2VuZVxyXG5leHBvcnQgY29uc3QgUyA9IHsga2lsbHM6IDAsIGRvd246IHt9LCByZWc6IG51bGwsIHJlZ0F0OiAtOSwgc2t5OiBudWxsLCBza3lBdDogLTksIGNoYW06IDAsIGNoYW1BdDogLTksIGZsYWc6IDAsIHBheTogeyBjYXBzOiBbXSwgZmxhc2g6IC05IH0sIGFzazogbnVsbCwgYXNrQXQ6IC05LCBnYXRlOiBudWxsLCBnYXRlQXQ6IC05LCBvZGQ6IDAuNCwgYm90OiBmYWxzZSwgbGluZTogW10sIGxpbmVBdDogMCwgcGFydDogbnVsbCwgcGFydFRleHQ6ICcnLCB0YWdzOiBbXSwgc2F5OiBudWxsLCBzYXlBdDogLTkgfTtcclxuY29uc3QgaWRzID0gT2JqZWN0LmZyb21FbnRyaWVzKENIQVBURVJTLm1hcCgoYywgaSkgPT4gW2MuaWQsIGldKSk7XHJcbi8vIHRoZSBwYWludCB0aGUgcm9ib3Qgd2VhcnMgb25jZSBpdCBjYW4gY2hhbmdlIGNvbG91ciAoZnJvbSBjaGFwdGVyIDUgb24pXHJcbmV4cG9ydCBjb25zdCBQQUlOVCA9IHsgc3dhbXA6ICcjMmY5ZTQ0JywgcmlkZ2U6ICcjZjA0NDJiJywgcml2ZXI6ICcjZmY4YTNkJywgY2FueW9uOiAnI2ZmYzQyZScsIHN0b3JtOiAnI2ZmZDIzZicsIGp1bmdsZTogJyNmZjdhNTknLCBjYW1wNDogJyNmMDQ0MmInLCBjaXR5OiAnI2ZmYjNkMScsIGJlbmNoOiAnI2YwNDQyYicsIGVkZ2U6ICcjZjA0NDJiJyB9O1xyXG5cclxuZXhwb3J0IGZ1bmN0aW9uIHBhaW50ZXIoRSwgUikge1xyXG4gIGxldCBveiA9IDA7IGNvbnN0IEsgPSB7XHJcbiAgICBzZXQoaSkgeyBveiA9IGF0KGkpOyB9LCB1cDogKHopID0+IHJpc2VBdChSLCB6ICsgb3opLCBwb3M6ICh4LCB5LCB6KSA9PiBbeCwgeSAqIEsudXAoeiksIHogKyBvel0sXHJcbiAgICBwdXQocGFydCwgeCwgeSwgeiwgcnggPSAwLCByeSA9IDAsIHJ6ID0gMCwgcyA9IDEsIGMsIGdsb3cpIHsgY29uc3QgdSA9IEsudXAoeik7IGlmICh1IDwgMC4wMykgcmV0dXJuOyBjb25zdCBxID0gQXJyYXkuaXNBcnJheShzKSA/IHMgOiBbcywgcywgc107IEUucHV0KHBhcnQsIHRycyh4LCB5ICogdSwgeiArIG96LCByeCwgcnksIHJ6LCBxWzBdLCBxWzFdICogTWF0aC5taW4oMSwgdSksIHFbMl0pLCBjLCBnbG93KTsgfSxcclxuICAgIGxpbmUoYSwgYiwgciwgYywgZ2xvdykgeyBjb25zdCBwID0gSy5wb3MoLi4uYSksIHEgPSBLLnBvcyguLi5iKTsgRS5wdXQoJ3JvZCcsIHJvZChwLCBxLCByKSwgYywgZ2xvdyk7IH0sXHJcbiAgICBnbG93KHgsIHksIHosIHIsIGMsIGsgPSAxLCBzb2Z0ID0gMCkgeyBjb25zdCB1ID0gSy51cCh6KTsgaWYgKHUgPiAwLjMpIEUuZ2xvdyh0cnMoeCAtIHIgKiAwLjIsIHkgKiB1ICsgciAqIDAuNTYsIHogKyBveiArIHIgKiAwLjgsIC0wLjc0LCAwLCAwLCByLCByLCAxKSwgYywgMCwgMCwgc29mdCwgMCwgayAqIHUpOyB9LCAvLyBsaWdodCwgZmFjaW5nIHRoZSBjYW1lcmFcclxuICAgIHNoYWRlKHgsIHksIHosIHIsIGsgPSAwLjUpIHsgY29uc3QgdSA9IEsudXAoeik7IEUuZ2xvdyh0cnMoeCArIHIgKiAwLjIsIHkgKiB1ICsgMC4wMywgeiArIG96LCAtTWF0aC5QSSAvIDIsIDAsIDAsIHIsIHIgKiAwLjgsIDEpLCBbMC4wMiwgMC4wMiwgMC4wNl0sIDEsIDAsIDAuMSwgMCwgayAqIHUpOyB9LFxyXG4gICAgcGluKHgsIHksIHosIHQsIGMgPSBSRUQsIHMgPSAwLjgpIHsgSy5wdXQoJ3BpbicsIHgsIHkgKyAwLjEyICsgTWF0aC5hYnMoTWF0aC5zaW4odCAqIDIuNikpICogMC4xNiwgeiwgMCwgMC4zLCAwLCBzLCBjKTsgfSxcclxuICAgIHRhZyh4LCB5LCB6LCB0ZXh0LCBraW5kID0gJycpIHsgaWYgKEsudXAoeikgPiAwLjYpIFMudGFncy5wdXNoKHsgcDogSy5wb3MoeCwgeSwgeiksIHRleHQsIGtpbmQgfSk7IH0sXHJcbiAgfTsgcmV0dXJuIEs7XHJcbn1cclxuY29uc3QgYWxvbmcgPSAocHRzLCB1KSA9PiB7IGNvbnN0IGYgPSBjbGFtcCh1KSAqIChwdHMubGVuZ3RoIC0gMSksIGkgPSBNYXRoLm1pbihwdHMubGVuZ3RoIC0gMiwgTWF0aC5mbG9vcihmKSksIGEgPSBwdHNbaV0sIGIgPSBwdHNbaSArIDFdLCBrID0gZiAtIGk7IHJldHVybiBhLm1hcCgodiwgcSkgPT4gbWl4KHYsIGJbcV0sIGspKTsgfTtcclxuY29uc3QgZmlyZSA9IChLLCB4LCB5LCB6LCB0LCBzID0gMSkgPT4geyBmb3IgKGxldCBpID0gMDsgaSA8IDM7IGkrKykgSy5wdXQoJ2ZsYW1lJywgeCArIE1hdGguc2luKHQgKiA3ICsgaSAqIDIpICogMC4wNCArIChpIC0gMSkgKiAwLjEsIHkgKyAwLjEyLCB6ICsgKGkgJSAyKSAqIDAuMDUsIDAsIHQgKyBpLCBNYXRoLnNpbih0ICogOSArIGkpICogMC4xMiwgcyAqICgwLjggKyAwLjI1ICogTWF0aC5zaW4odCAqIDExICsgaSAqIDEuNykgKyAoaSA9PT0gMSA/IDAuMzUgOiAwKSksIFsxLCAwLjYyLCAwLjNdLCAwLjYpOyBLLmdsb3coeCwgeSArIDAuNSwgeiwgMS42ICogcywgWzEsIDAuNDUsIDAuMTJdLCAwLjM0ICsgMC4wNiAqIE1hdGguc2luKHQgKiAxMykpOyB9O1xyXG5jb25zdCBiaXJkcyA9IChLLCB0LCBjeCwgeSwgY3osIGMgPSBXSElURSwgbiA9IDMpID0+IHsgZm9yIChsZXQgaSA9IDA7IGkgPCBuOyBpKyspIHsgY29uc3QgYSA9IHQgKiAwLjM1ICsgaSAqIDAuNTUsIHggPSBjeCArIE1hdGguY29zKGEpICogMi42LCB6ID0gY3ogKyBNYXRoLnNpbihhKSAqIDEuOCwgZiA9IE1hdGguc2luKHQgKiA5ICsgaSkgKiAwLjUsIGggPSB5ICsgaSAqIDAuMjIgKyBNYXRoLnNpbih0ICsgaSkgKiAwLjEsIGQgPSAtYSAtIDAuMjsgZm9yIChjb25zdCBzIG9mIFstMSwgMV0pIEsucHV0KCdzbGFiJywgeCArIE1hdGguc2luKGQpICogMCwgaCArIE1hdGguYWJzKGYpICogMC4wNSwgeiwgMCwgZCArIChzID4gMCA/IDAgOiBNYXRoLlBJKSwgMC4yNSArIGYsIFswLjM0LCAwLjAyLCAwLjE1XSwgYyk7IH0gfTtcclxuXHJcbmV4cG9ydCBjb25zdCBMSUZFID0ge1xyXG4gIGNhbXAoSywgbykgeyBmaXJlKEssIDAuOSwgby55KDAuOSwgLTcuMyksIC03LjMsIG8udCwgMC43NSk7IGJpcmRzKEssIG8udCwgLTEuNSwgMy42LCAtOS41KTsgfSxcclxuICBiZWFjaChLLCBvLCBFKSB7IC8vIHNtYWxsIHRpbiByb2JvdHMgb24gcGF0cm9sOyBldmVyeSBzaG90IGlzIGFuIGFyYywgYW5kIGhlIGhvcHMgb3ZlciBpdFxyXG4gICAgY29uc3QgdCA9IG8udCwgaGltID0gby5oaW07IGZvciAobGV0IGkgPSAwOyBpIDwgMzsgaSsrKSB7IGNvbnN0IGRvd24gPSBvLnQgLSAoUy5kb3duW2ldID8/IC05OSksIGQgPSBjbGFtcChkb3duIC8gMC41KSwgYmFjayA9IGRvd24gPiA5OyBpZiAoYmFjaykgZGVsZXRlIFMuZG93bltpXTsgY29uc3QgeCA9IFstMC45LCAyLjUsIC0wLjJdW2ldICsgTWF0aC5zaW4odCAqIDAuNSArIGkgKiAyLjEpICogMC43LCB6ID0gWy01LjQsIC05LjksIC0xMi4yXVtpXSwgeSA9IG8ueSh4LCB6KSwgZGlyID0gTWF0aC5hdGFuMihoaW1bMF0gLSB4LCBoaW1bMl0gLSB6KTsgSy5zaGFkZSh4LCB5LCB6LCAwLjM0KTsgY29uc3QgdSA9IEsudXAoeik7IGlmICh1IDwgMC4wNSkgY29udGludWU7IGNvbnN0IHAgPSBLLnBvcyh4LCB5LCB6KTsgcm9ib3QoRSwgeyB4OiBwWzBdLCB5OiBwWzFdLCB6OiBwWzJdLCB5YXc6IGRvd24gPCA5ID8gZGlyICsgMC40IDogZGlyLCB0LCBuOiAwLjUsIHM6IDAuNTIgKiB1LCBzdGVwOiB0ICogNSwgazogZG93biA8IDkgPyAwIDogMSwgcGFpbnQ6IFtbMC4xLCAwLjI4LCAwLjQyXSwgWzAuNDUsIDAuMiwgMC4wOF0sIFswLjIsIDAuMjIsIDAuM11dW2ldLCB0aWx0OiBkb3duIDwgOSA/IGJvdW5jZU91dChkKSAqIDEuNSA6IDAgfSk7IGlmIChkb3duID4gOSkgSy5wdXQoJ2d1bicsIHggKyBNYXRoLnNpbihkaXIpICogMC4yICsgTWF0aC5jb3MoZGlyKSAqIDAuMiwgeSArIDAuMzQsIHogKyBNYXRoLmNvcyhkaXIpICogMC4yIC0gTWF0aC5zaW4oZGlyKSAqIDAuMiwgMCwgZGlyLCAwLCAwLjYpO1xyXG4gICAgICBjb25zdCBiZWF0ID0gMy4xLCBiID0gKCh0ICsgaSAqIDEuMDMpICUgYmVhdCkgLyAxLjE1OyBpZiAoYiA8IDEgJiYgZG93biA+IDkgJiYgby5tYWluKSB7IGNvbnN0IGggPSAwLjUgKyBNYXRoLnNpbihiICogTWF0aC5QSSkgKiAxLjE7IEsucHV0KCdiYWxsJywgbWl4KHgsIGhpbVswXSArIChoaW1bMF0gLSB4KSAqIDAuMjUsIGIpLCBtaXgoeSwgaGltWzFdLCBiKSArIGggKiAoMSAtIGIgKiAwLjQpLCBtaXgoeiwgaGltWzJdICsgKGhpbVsyXSAtIHopICogMC4yNSwgYiksIDAsIDAsIDAsIDAuMDc1LCBZRUwsIDAuNyk7IH0gfVxyXG4gICAgaWYgKG8ubWFpbikgZm9yIChsZXQgaSA9IDA7IGkgPCA1OyBpKyspIHsgY29uc3QgYSA9IChpIC0gMikgKiAwLjMyOyBLLnB1dCgnaGVhcnQnLCBoaW1bMF0gKyBhLCBoaW1bMV0gKyAyLjcyICsgMC4wNyAqIE1hdGguY29zKGEgKiA0KSArIChvLmhvcCA+IDAuMDUgPyAwLjA1IDogMCksIGhpbVsyXSwgLTAuNCwgMCwgMCwgMC4yNSwgWzAuODUsIDAuMDUsIDAuMDVdLCAwLjEyKTsgfSB9LFxyXG4gIG1hY2hpbmUoSywgbykgeyBjb25zdCBpID0gWydBJywgJ1gnLCAnTCcsICdQQycsICdTVyddLmluZGV4T2YoUy5yZWcpLCBhID0gby50IC0gUy5yZWdBdDsgaWYgKGkgPj0gMCAmJiBhIDwgNSkgeyBjb25zdCB4ID0gLTUuMCArIGkgKiAxLjA4LCB5ID0gby55KHgsIC0xMC42NSkgKyAxLjU1OyBLLnBpbih4LCB5LCAtMTAuNjUsIGEsIFJFRCk7IEsuZ2xvdyh4LCB5IC0gMC44LCAtMTAuNCwgMS4xLCBbMSwgMC42LCAwLjJdLCAwLjQgKiBzbW9vdGgoMCwgMC4yLCBhKSk7IH0gSy5nbG93KC0yLjc1LCAwLjQ1LCAtNy42LCAxLjYsIFswLjEsIDAuNywgMC42NV0sIDAuMTYgKyAwLjA1ICogTWF0aC5zaW4oby50ICogMS40KSk7IGJpcmRzKEssIG8udCwgMS41LCA0LjIsIC0xMSwgWzAuNSwgMC4xMiwgMC4wNl0pOyB9LFxyXG4gIGhhbmRzKEssIG8pIHsgLy8gdHdvIGRvdHM6IHRoZSBzaGFreSBmaW5nZXJ0aXAgYW5kIHRoZSBwb2ludGVyIHRoYXQgZ29lcyBhIHNldmVudGggb2YgdGhlIHdheSBlYWNoIGZyYW1lXHJcbiAgICBjb25zdCBnID0gby5kb3Q7IGlmIChnKSB7IGNvbnN0IHkgPSBvLnkoZy54LCBnLnopLCBzeCA9IGcuaHggKyBNYXRoLnNpbihvLnQgKiAzMSkgKiAwLjE0ICsgTWF0aC5zaW4oby50ICogNDcpICogMC4xLCBzeiA9IGcuaHogKyBNYXRoLmNvcyhvLnQgKiAzNykgKiAwLjEyLCBzeSA9IG8ueShzeCwgc3opOyBLLnB1dCgnYmFsbCcsIHN4LCBzeSArIDAuMTIsIHN6LCAwLCAwLCAwLCAwLjA5LCBbMC43NSwgMC43LCAwLjcyXSk7IEsucHV0KCdwaW4nLCBnLngsIHkgKyAwLjAyLCBnLnosIDAsIDAuMywgMCwgMC42MiwgUkVEKTsgSy5zaGFkZShnLngsIHksIGcueiwgMC4yNCwgMC40NSk7IH0gSy5nbG93KDAuMywgMi40LCAtMTAuNCwgMi40LCBbMSwgMC41LCAwLjJdLCAwLjIyICsgMC4wNCAqIE1hdGguc2luKG8udCAqIDIpKTsgfSxcclxuICBzdGFycyhLLCBvKSB7IGNvbnN0IFAgPSBvLnNwb3RzPy5zdGFycyA/PyBbXTsgUC5mb3JFYWNoKChwLCBpKSA9PiBLLmdsb3cocFswXSwgcFsxXSwgcFsyXSwgMC41NSwgWzEsIDAuOCwgMC40XSwgMC4yNCArIDAuMTQgKiBNYXRoLnNpbihvLnQgKiAxLjcgKyBpICogMi40KSkpOyBjb25zdCBza3kgPSBTLnNreSwgYSA9IG8udCAtIFMuc2t5QXQ7IGlmIChza3kgJiYgUC5sZW5ndGgpIHsgY29uc3QgaHViID0gUFtza3kucGlja1swXV07IHNreS5waWNrLnNsaWNlKDEpLmZvckVhY2goKGosIG4pID0+IHsgY29uc3QgdSA9IGNsYW1wKChhIC0gbiAqIDAuMTgpIC8gMC40NSk7IGlmICh1IDw9IDApIHJldHVybjsgY29uc3QgcSA9IFBbal0ubWFwKCh2LCBrKSA9PiBtaXgoaHViW2tdLCB2LCB1KSk7IEsubGluZShodWIsIHEsIDAuMDIyLCBbMSwgMC43OCwgMC4zXSwgMC41KTsgaWYgKHUgPj0gMSkgeyBLLnB1dCgnc3RhcicsIC4uLlBbal0sIDAsIDAsIDAsIDAuMywgWzEsIDAuNzQsIDAuMjVdLCAwLjQpOyBLLnRhZyhQW2pdWzBdLCBQW2pdWzFdICsgMC4zNCwgUFtqXVsyXSwgc2t5Lm5hbWVzW24gKyAxXSwgbiA/ICdtb3JlJyA6ICcnKTsgfSB9KTsgSy5wdXQoJ3N0YXInLCAuLi5odWIsIDAsIE1hdGguc2luKG8udCkgKiAwLjMsIDAsIDAuNDIgKiBiYWNrT3V0KGNsYW1wKGEgLyAwLjQpKSwgWzEsIDAuMTYsIDAuMDddLCAwLjYpOyBLLnRhZyhodWJbMF0sIGh1YlsxXSArIDAuNSwgaHViWzJdLCBza3kubmFtZXNbMF0sICdnb29kJyk7IH0gfSxcclxuICBzd2FtcChLLCBvKSB7IGNvbnN0IHAgPSBvLnNwb3RzPy5jaGFtOyBpZiAoIXApIHJldHVybjsgY29uc3QgQyA9IFsnI2YwNDQyYicsICcjZmZjNDJlJywgJyMyZjhmZDAnLCAnI2EwNWJkNicsICcjNmZiZjNhJ10sIG4gPSBTLmNoYW0sIGEgPSBjbGFtcCgoby50IC0gUy5jaGFtQXQpIC8gMC44KSwgYyA9IGhleExpbihDWyhuICsgNCkgJSA1XSkubWFwKCh2LCBpKSA9PiBtaXgodiwgaGV4TGluKENbbiAlIDVdKVtpXSwgYSkpOyBLLnNoYWRlKHBbMF0sIHBbMV0gLSAwLjU1LCBwWzJdLCAwLjcsIDAuMzUpOyBLLnB1dCgnY2hhbScsIHBbMF0sIHBbMV0gKyAwLjAyICogTWF0aC5zaW4oby50ICogMS41KSwgcFsyXSwgMCwgLTAuMzUgKyAwLjA1ICogTWF0aC5zaW4oby50ICogMC43KSwgMC4wNiwgMS4wMiwgYyk7IH0sXHJcbiAgcmlkZ2UoSywgbykgeyBjb25zdCBGID0gby5zcG90cz8uZmxhZ3MgPz8gW10sIGYgPSBGW1MuZmxhZ107IGlmIChmICYmIG8ubWFpbikgeyBLLnBpbihmWzBdICsgMC4wMiwgZlsxXSArIDAuMSwgZlsyXSwgby50KTsgSy50YWcoZlswXSwgZlsxXSArIDEuMTUsIGZbMl0sIFMuZmxhZ1RleHQ/LltTLmZsYWddID8/ICcnLCAnZ29vZCcpOyB9IGJpcmRzKEssIG8udCwgMS4yLCA0LjQsIC04LCBbMC4wNSwgMC4yLCAwLjMyXSk7IH0sXHJcbiAgcml2ZXIoSywgbykgeyAvLyBwYWdlcyBvZiBhY2NvdW50cyBkcmlmdCBkb3duIHRoZSByaXZlciwgdGhlIHdoZWVscyBsaWZ0IHRoZW0sIGFuZCBmaW5pc2hlZCByZXBvcnRzIHBpbGUgdXAgYXQgdGhlIG1pbGxcclxuICAgIGNvbnN0IFIgPSBvLnNwb3RzPy5yaXZlciA/PyBbXSwgQyA9IFsnI2YwNDQyYicsICcjZmZjNDJlJywgJyMxZjZmYjInLCAnIzBiNmU0ZicsICcjZmY4YTNkJ10sIE4gPSAxNjsgaWYgKFIubGVuZ3RoKSBmb3IgKGxldCBpID0gMDsgaSA8IE47IGkrKykgeyBjb25zdCB1ID0gKG8udCAqIDAuMDM0ICsgaSAvIE4pICUgMSwgcCA9IGFsb25nKFIsIHUpLCBxID0gYWxvbmcoUiwgTWF0aC5taW4oMSwgdSArIDAuMDIpKSwgayA9IHNtb290aCgwLCAwLjA1LCB1KSAqIHNtb290aCgxLCAwLjk1LCB1KSAqIDAuODYsIHggPSBwWzBdICsgTWF0aC5zaW4oaSAqIDUpICogMC4zNCwgeiA9IHBbMV0gKyBNYXRoLmNvcyhpICogMykgKiAwLjI0LCB5ID0gby55KHgsIHopICsgMC4wNSArIDAuMDMgKiBNYXRoLnNpbihvLnQgKiAyICsgaSksIHJ4ID0gTWF0aC5zaW4oby50ICogMS42ICsgaSkgKiAwLjA3LCByeSA9IC1NYXRoLmF0YW4yKHFbMV0gLSBwWzFdLCBxWzBdIC0gcFswXSkgKyBNYXRoLnNpbihpICogNykgKiAwLjUsIHJ6ID0gTWF0aC5zaW4oby50ICogMS45ICsgaSkgKiAwLjA2OyBLLnB1dCgnbGVkZ2VyJywgeCwgeSwgeiwgcngsIHJ5LCByeiwgayk7IEsucHV0KCdiYW5kJywgeCwgeSwgeiwgcngsIHJ5LCByeiwgaywgaGV4TGluKENbaSAlIDVdKSk7IH1cclxuICAgIGZvciAoY29uc3QgW3gsIHksIHosIHJdIG9mIG8uc3BvdHM/LndoZWVscyA/PyBbXSkgSy5wdXQoJ21pbGwnLCB4LCB5IC0gMC4yNSwgeiwgLW8udCAqIDEuMSwgciwgMCwgMC44Nik7IGNvbnN0IG4gPSBvLm1haW4gPyBNYXRoLm1pbig5LCAzICsgTWF0aC5mbG9vcihvLnN0YXkgKiAxLjQpKSA6IDMsIHggPSAyLjU1LCB6ID0gLTYuNSwgeSA9IG8ueSh4LCB6KTsgZm9yIChsZXQgaSA9IDA7IGkgPCBuOyBpKyspIEsucHV0KCdsZWRnZXInLCB4LCB5ICsgaSAqIDAuMDUsIHosIDAsIDAuMyArIE1hdGguc2luKGkgKiA0KSAqIDAuMTIsIDAsIDAuOCk7IEsucHV0KCdiYW5kJywgeCwgeSArIChuIC0gMSkgKiAwLjA1LCB6LCAwLCAwLjMgKyBNYXRoLnNpbigobiAtIDEpICogNCkgKiAwLjEyLCAwLCAwLjgsIFJFRCk7XHJcbiAgICBpZiAoby5tYWluKSB7IEsudGFnKC0zLjUsIDEuMCwgLTEyLjQsICcxTSsgcm93cyBhIG1vbnRoJyk7IEsudGFnKHgsIHkgKyAwLjk1LCB6LCAnUmVwb3J0cywgZG9uZScsICdnb29kJyk7IH0gYmlyZHMoSywgby50LCAtMi41LCAzLjYsIC04KTsgfSxcclxuICBjYW55b24oSywgbykgeyAvLyB0aGUgc2FtZSB0cmlwIHR3aWNlOiBvdmVyIHRoZSBicmlkZ2UsIGFuZCB0aGUgd2F5IGl0IHVzZWQgdG8gYmUsIGF0IHRoZWlyIHRydWUgcmF0aW8gKDIgZGF5cyB0byA1IG1pbnV0ZXMgaXMgNTc2IHRvIDEpXHJcbiAgICBjb25zdCB0cmlwID0gMi42LCB0ID0gby5tYWluID8gby5zdGF5IDogMCwgbiA9IE1hdGguZmxvb3IodCAvIHRyaXApLCB1ID0gKHQgJSB0cmlwKSAvIHRyaXAsIGRlY2sgPSAxMSAqIFQsIHogPSAtbWl4KDQuNiwgMTIsIHUpLCB5ID0geiA8IC01LjcgJiYgeiA+IC0xMSA/IGRlY2sgLSAwLjM2ICogTWF0aC5zaW4oKCgteiAtIDUuNykgLyA1LjMpICogTWF0aC5QSSkgKyAwLjA1IDogZGVjayArIDAuMDI7IGlmIChvLm1haW4pIEsucHV0KCdwYXJjZWwnLCAwLjUyLCB5ICsgTWF0aC5hYnMoTWF0aC5zaW4odSAqIDI4KSkgKiAwLjEsIHosIDAsIDAuMiwgMCwgMC42MiAqIHNtb290aCgwLCAwLjA2LCB1KSAqIHNtb290aCgxLCAwLjk0LCB1KSwgV0hJVEUpO1xyXG4gICAgY29uc3QgUCA9IG8uc3BvdHM/Lm9sZCA/PyBbXSwgZCA9IGNsYW1wKHQgLyAodHJpcCAqIDU3NikpOyBmb3IgKGxldCBpID0gMDsgaSA8IFAubGVuZ3RoOyBpKyspIGlmIChpICUgMiA9PT0gMCkgSy5wdXQoJ3NsYWInLCBQW2ldWzBdLCBQW2ldWzFdICsgMC4wMywgUFtpXVsyXSwgMCwgMC4zLCAwLCBbMC4xNiwgMC4wMywgMC4wOF0sIFswLjk1LCAwLjksIDAuODVdKTsgaWYgKFAubGVuZ3RoICYmIG8ubWFpbikgeyBjb25zdCBxID0gYWxvbmcoUCwgMC4xMyArIGQgKiAwLjg3KTsgSy5wdXQoJ3BhcmNlbCcsIHFbMF0sIHFbMV0gKyAwLjA1ICsgTWF0aC5hYnMoTWF0aC5zaW4oby50ICogNSkpICogMC4wNCwgcVsyXSwgMCwgMC44LCAwLCAwLjUsIFswLjcsIDAuNTUsIDAuNV0pOyBLLnRhZyhxWzBdICsgMC4yLCBxWzFdICsgMC43NSwgcVsyXSwgYE9sZCB3YXk6IHN0aWxsIHdhbGtpbmcsICR7KGQgKiAxMDApLnRvRml4ZWQoMSl9JSB0aGVyZWApOyBLLnRhZygwLjIsIGRlY2sgKyAxLjksIC04LjYsIG4gPyBgTmV3IHdheTogJHtufSBwYWlkIG91dGAgOiAnTmV3IHdheTogcGF5aW5nIG91dCcsICdnb29kJyk7IH0gfSxcclxuICBzdG9ybShLLCBvKSB7IGNvbnN0IGMgPSBvLnNwb3RzPy5jYWJsZTsgaWYgKCFjKSByZXR1cm47IGNvbnN0IFthLCBiXSA9IGMsIHNhZyA9ICh1KSA9PiBbbWl4KGFbMF0sIGJbMF0sIHUpLCBtaXgoYVsxXSwgYlsxXSwgdSkgLSAwLjQ1ICogTWF0aC5zaW4odSAqIE1hdGguUEkpLCBtaXgoYVsyXSwgYlsyXSwgdSldLCBQID0gUy5wYXk7IFAuY2FwcyA9IFAuY2Fwcy5maWx0ZXIoKHEpID0+IG8udCAtIHEudCA8IDMuMik7XHJcbiAgICBmb3IgKGNvbnN0IHEgb2YgUC5jYXBzKSB7IGNvbnN0IHUgPSAoby50IC0gcS50KSAvIDEuNTsgaWYgKHUgPCAwKSBjb250aW51ZTsgaWYgKHUgPCAxKSB7IGNvbnN0IHAgPSBzYWcodSk7IEsucHV0KCdnb25kb2xhJywgLi4ucCwgMCwgMC40NSwgTWF0aC5zaW4oby50ICogNiArIHEudCkgKiAwLjA5LCAwLjgsIFdISVRFKTsgSy5wdXQoJ3BhcmNlbCcsIHBbMF0sIHBbMV0gLSAwLjQyLCBwWzJdLCAwLCAwLjQ1LCAwLCAwLjUsIFdISVRFKTsgfSBlbHNlIHsgY29uc3QgdiA9IGNsYW1wKCh1IC0gMSkgLyAwLjUpLCBlID0gc2FnKDEpOyBpZiAocS5kdXApIEsucHV0KCdwYXJjZWwnLCBlWzBdICsgMC41ICsgdiAqIDEuMCwgZVsxXSAtIDAuNSArIDAuOSAqIHYgLSAzLjQgKiB2ICogdiwgZVsyXSArIDAuNSArIHYgKiAwLjksIHYgKiA1LCB2ICogMywgMCwgMC41LCBbMC4zNSwgMC4zNiwgMC40Ml0pOyBlbHNlIEsucHV0KCdwYXJjZWwnLCBlWzBdLCBlWzFdICsgMC4yICsgYmFja091dCh2KSAqIDAuMzUsIGVbMl0sIDAsIG8udCAqIDEuNSwgMCwgMC43LCBbMSwgMC43MiwgMC4xOF0sIDAuMjUpOyB9IH1cclxuICAgIGlmIChvLm1haW4pIHsgaWYgKFAuZmxhc2hUZXh0KSBLLnRhZyhiWzBdLCBiWzFdICsgMS4yLCBiWzJdLCBQLmZsYXNoVGV4dFswXSwgUC5mbGFzaFRleHRbMV0pOyBlbHNlIGlmIChQLnNlbnQpIEsudGFnKGJbMF0sIGJbMV0gKyAxLjIsIGJbMl0sIGAke1AucGFpZH0gcGFpZCwgJHtQLmR1cH0gaWdub3JlZGAsICdnb29kJyk7IGlmIChQLnNlbnQpIEsudGFnKGFbMF0sIGFbMV0gKyAwLjc1LCBhWzJdLCBgJHtQLnNlbnR9IHNlbnRgKTsgfSBjb25zdCBpZGxlID0gc2FnKDAuNSArIDAuMzQgKiBNYXRoLnNpbihvLnQgKiAwLjQpKTsgaWYgKCFQLmNhcHMubGVuZ3RoKSBLLnB1dCgnZ29uZG9sYScsIC4uLmlkbGUsIDAsIDAuNDUsIE1hdGguc2luKG8udCAqIDEuNykgKiAwLjA1LCAwLjgsIFdISVRFKTtcclxuICAgIGNvbnN0IGYgPSBvLnQgLSBQLmZsYXNoOyBpZiAoZiA+PSAwICYmIGYgPCAwLjYpIHsgY29uc3QgayA9IGYgPCAwLjA4ID8gMSA6IGYgPCAwLjE0ID8gMC4yNSA6IGYgPCAwLjIyID8gMC45IDogMSAtIChmIC0gMC4yMikgLyAwLjM4OyBLLnB1dCgnYm9sdCcsIC0xLjAsIDIuNywgLTguOSwgMCwgMC4yLCAwLjA2LCBbMS4zLCAxLjYsIDFdLCBbMSwgMC44NSwgMC4zNV0sIDEuNSAqIGspOyBLLmdsb3coLTEuMCwgMy4yLCAtOC44LCA2LjUsIFswLjc1LCAwLjgsIDFdLCAwLjU1ICogayk7IH0gfSxcclxuICBqdW5nbGUoSywgbykgeyBjb25zdCBIID0gby5zcG90cz8uaHV0cyA/PyBbXSwgcSA9IFMuYXNrLCBhID0gby50IC0gUy5hc2tBdDsgaWYgKCFxIHx8ICFILmxlbmd0aCkgcmV0dXJuOyBsZXQgZnJvbSA9IFtvLmhpbVswXSwgby5oaW1bMV0gKyAwLjEsIG8uaGltWzJdXTsgcS5odXRzLmZvckVhY2goKGgsIG4pID0+IHsgY29uc3QgdG8gPSBIW2ggJSBILmxlbmd0aF0sIHUgPSBjbGFtcCgoYSAtIG4gKiAwLjM1KSAvIDAuMzUpOyBpZiAodSA8PSAwKSByZXR1cm47IGNvbnN0IE4gPSA5OyBmb3IgKGxldCBpID0gMDsgaSA8IE4gKiB1OyBpKyspIHsgY29uc3QgdiA9IChpICsgMC41KSAvIE4sIHcgPSB2ICsgMC4wNjsgY29uc3QgZiA9IChrKSA9PiBbbWl4KGZyb21bMF0sIHRvWzBdLCBrKSwgTWF0aC5tYXgobWl4KGZyb21bMV0sIHRvWzFdICsgMC45NSwgayksIDApICsgTWF0aC5zaW4oayAqIE1hdGguUEkpICogMC43LCBtaXgoZnJvbVsyXSwgdG9bMl0sIGspXTsgSy5saW5lKGYodiAtIDAuMDUpLCBmKHcgLSAwLjAyKSwgMC4wMzUsIFsxLCAwLjcyLCAwLjJdLCAwLjUpOyB9IGlmICh1ID49IDEpIHsgSy5waW4odG9bMF0sIHRvWzFdICsgMC44NSwgdG9bMl0sIGEgKyBuLCBuID09PSBxLmh1dHMubGVuZ3RoIC0gMSA/IFJFRCA6IFlFTCwgMC42Mik7IEsudGFnKHRvWzBdLCB0b1sxXSArIDEuNzUsIHRvWzJdLCBxLm5hbWVzW25dLCBuID09PSBxLmh1dHMubGVuZ3RoIC0gMSA/ICdnb29kJyA6ICcnKTsgfSBmcm9tID0gW3RvWzBdLCB0b1sxXSArIDAuOTUsIHRvWzJdXTsgfSk7IH0sXHJcbiAgY2FtcDQoSywgbywgRSkgeyBmaXJlKEssIC0wLjUsIG8ueSgtMC41LCAtNy44KSwgLTcuOCwgby50LCAxLjEpOyBjb25zdCBOID0gWydGU0QgQW5hbHlzZXInLCAnV2luU2VjJywgJ1dEb2NTZW5zZScsICdXaW5Db252ZXJ0WCddLCBDID0gWycjZmY4YTVjJywgJyMyZjdmZDAnLCAnIzFmOWE2MicsICcjZmZjNDJlJ107IChvLnNwb3RzPy5ib3RzID8/IFtdKS5mb3JFYWNoKChbeCwgeSwgeiwgcl0sIGkpID0+IHsgSy5zaGFkZSh4LCB5LCB6LCAwLjQyKTsgY29uc3QgcCA9IEsucG9zKHgsIHksIHopLCB1ID0gSy51cCh6KSwgZyA9IGkgPT09IDEgJiYgby50IC0gUy5nYXRlQXQgPCAzOyByb2JvdChFLCB7IHg6IHBbMF0sIHk6IHBbMV0gKyAoZyAmJiBTLmdhdGUgPyBNYXRoLmFicyhNYXRoLnNpbihvLnQgKiA4KSkgKiAwLjE1IDogMCksIHo6IHBbMl0sIHlhdzogZyA/IDAuMiA6IHIgKyBNYXRoLnNpbihvLnQgKiAwLjggKyBpKSAqIDAuMywgdDogby50ICsgaSAqIDEuNywgbjogNywgczogMC42MiAqIHUsIHBhaW50OiBoZXhMaW4oQ1tpXSksIGxvb2s6IFtNYXRoLnNpbihvLnQgKiAwLjkgKyBpICogMiksIDAuMV0sIGFybXM6IGkgPT09IDEgJiYgZyAmJiAhUy5nYXRlID8gW1stMC41LCAwLjUsIDAuMzVdLCBbMC41LCAwLjUsIDAuMzVdXSA6IFtbLTAuNDUsIC0wLjEyICsgMC4xICogTWF0aC5zaW4oby50ICogOSArIGkpLCAwLjRdLCBbMC40NSwgLTAuMTIgKyAwLjEgKiBNYXRoLmNvcyhvLnQgKiA5ICsgaSksIDAuNF1dLCBmcmllbmQ6IHRydWUgfSk7IGlmIChvLm1haW4pIEsudGFnKHgsIHkgKyAxLjM1LCB6LCBOW2ldLCBnID8gKFMuZ2F0ZSA/ICdnb29kJyA6ICdiYWQnKSA6ICcnKTsgfSk7IH0sXHJcbiAgY2l0eShLLCBvKSB7IGNvbnN0IHAgPSBvLnNwb3RzPy5saWdodDsgaWYgKHApIHsgY29uc3QgYSA9IG8udCAqIDAuNzsgZm9yIChjb25zdCBzIG9mIFswLCBNYXRoLlBJXSkgeyBjb25zdCBkID0gYSArIHMsIHUgPSBLLnVwKHBbMl0pOyBpZiAodSA+IDAuNCkgeyBjb25zdCBtID0gSy5wb3MocFswXSArIE1hdGguc2luKGQpICogMi42LCBwWzFdLCBwWzJdICsgTWF0aC5jb3MoZCkgKiAyLjYpOyBFX2JlYW0oby5FLCBtLCBkLCAyLjYpOyB9IH0gSy5nbG93KC4uLnAsIDAuOSwgWzEsIDAuODUsIDAuNV0sIDAuNik7IH0gZm9yIChsZXQgaSA9IDA7IGkgPCA0OyBpKyspIHsgY29uc3QgdSA9IChvLnQgKiAwLjA0ICsgaSAvIDQpICUgMSwgeCA9IG1peCgtNS4wLCAtMS42LCB1KSwgeiA9IC03LjIgKyBNYXRoLnNpbihpICogMiArIG8udCAqIDAuMikgKiAxLjEgKyBpICogMC43OyBLLnB1dCgnYm9hdCcsIHgsIFQgKyAwLjA0LCB6LCAwLCAwLjEsIE1hdGguc2luKG8udCAqIDIgKyBpKSAqIDAuMDYsIDAuNTUgKiBzbW9vdGgoMCwgMC4wOCwgdSkgKiBzbW9vdGgoMSwgMC45LCB1KSwgWzAuNzUsIDAuOCwgMC45NV0pOyBLLmdsb3coeCwgVCArIDAuNSwgeiwgMC41LCBbMSwgMC43NSwgMC4zNV0sIDAuNCAqIHNtb290aCgwLCAwLjA4LCB1KSAqIHNtb290aCgxLCAwLjksIHUpKTsgfVxyXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCA3OyBpKyspIHsgY29uc3QgdSA9IChvLnQgKiAwLjA5ICsgaSAvIDcpICUgMSwgdyA9IG1peCgzLjIsIDEzLjgsIHUpLCBxID0gby53YWxrKHcpOyBLLmdsb3cocVswXSArIChpICUgMiA/IDAuMjggOiAtMC4yOCksIHFbMV0gKyAwLjEyLCAtdywgMC4yMiwgaSAlIDIgPyBbMSwgMC4zLCAwLjJdIDogWzEsIDAuOSwgMC43XSwgMC44ICogc21vb3RoKDAsIDAuMDYsIHUpICogc21vb3RoKDEsIDAuOTQsIHUpKTsgfSBpZiAoUy5vZGQgPiAwLjYpIHsgSy5waW4oLTMuMCwgNS42LCAtMTIuMiwgby50LCBSRUQsIDEpOyBLLnRhZygtMy4wLCA3LjAsIC0xMi4yLCAnVGhhdCBvbmUgaXMgb2RkJywgJ2JhZCcpOyB9IH0sXHJcbiAgYmVuY2goSywgbywgRSkgeyAvLyB0aGUgcGFydCBiZWluZyBsb29rZWQgYXQgaGFzIGl0cyBuYW1lIGJlc2lkZSBpdFxyXG4gICAgY29uc3QgdCA9IG8uc3BvdHM/LnRhYmxlOyBpZiAoIXQpIHJldHVybjsgWycjZmY4YTVjJywgJyMyZjdmZDAnLCAnIzFmOWE2MicsICcjZmZjNDJlJ10uZm9yRWFjaCgoYywgaSkgPT4geyBjb25zdCB4ID0gLTMuNCArIGkgKiAxLjA1LCB6ID0gLTExLjMgLSBNYXRoLnNpbihpICogMS4xKSAqIDAuMywgeSA9IG8ueSh4LCB6KSwgcCA9IEsucG9zKHgsIHksIHopLCBob3QgPSBTLnBhcnQgPT09ICdib3RzJyAmJiBvLmJvb20gPiAwLjc7IEsuc2hhZGUoeCwgeSwgeiwgMC40KTsgcm9ib3QoRSwgeyB4OiBwWzBdLCB5OiBwWzFdICsgKGhvdCA/IE1hdGguYWJzKE1hdGguc2luKG8udCAqIDYgKyBpKSkgKiAwLjMgOiAwKSwgejogcFsyXSwgeWF3OiAwLjEgLSBpICogMC4xMiwgdDogby50ICsgaSwgbjogNywgczogMC42MiAqIEsudXAoeiksIHBhaW50OiBoZXhMaW4oYyksIGxvb2s6IFtNYXRoLnNpbihvLnQgKyBpKSwgMC4xXSwgZnJpZW5kOiB0cnVlIH0pOyBpZiAoby5wYXJ0cyAmJiBpID09PSAxKSBvLnBhcnRzLmJvdHMgPSBbcFswXSArIDAuNSwgcFsxXSArIDEuMSwgcFsyXV07IH0pOyBLLmdsb3codFswXSwgdFsxXSArIDEuNiwgdFsyXSwgMy4yLCBbMSwgMC43MiwgMC4zNV0sIDAuMTYpOyBpZiAoby5tYWluICYmIG8ucGFydHMgJiYgUy5wYXJ0ICYmIG8ucGFydHNbUy5wYXJ0XSAmJiBvLmJvb20gPiAwLjcpIHsgY29uc3QgcCA9IG8ucGFydHNbUy5wYXJ0XTsgUy50YWdzLnB1c2goeyBwOiBbcFswXSwgcFsxXSArIDAuNjIsIHBbMl1dLCB0ZXh0OiBTLnBhcnRUZXh0LCBraW5kOiAnZ29vZCcgfSk7IH1cclxuICAgIGJpcmRzKEssIG8udCwgMS42LCA0LjQsIC0xMS41LCBbMC42LCAwLjIsIDAuMDJdKTsgfSxcclxuICBlZGdlKEssIG8pIHsgLy8gdGhlIHZpc2l0b3IgZHJhd3M7IHdoYXRldmVyIGhlIGRyYXdzIG5leHQgdG8gZ3Jvd3NcclxuICAgIGNvbnN0IFAgPSBTLmxpbmU7IGZvciAobGV0IGkgPSAxOyBpIDwgUC5sZW5ndGg7IGkrKykgaWYgKGkgJSAzICE9PSAwKSB7IGNvbnN0IGEgPSBQW2kgLSAxXSwgYiA9IFBbaV0sIGQgPSBNYXRoLmh5cG90KGJbMF0gLSBhWzBdLCBiWzFdIC0gYVsxXSk7IGlmIChkIDwgMikgSy5wdXQoJ3NsYWInLCAoYVswXSArIGJbMF0pIC8gMiwgMC4wMywgKGFbMV0gKyBiWzFdKSAvIDIsIDAsIC1NYXRoLmF0YW4yKGJbMV0gLSBhWzFdLCBiWzBdIC0gYVswXSksIDAsIFtkICogMS4wNSwgMC4wMiwgMC4xXSwgUkVEKTsgfVxyXG4gICAgY29uc3QgY2xlYXIgPSAoeCwgeikgPT4geyBsZXQgZCA9IDk7IGZvciAobGV0IGogPSAwOyBqIDwgUC5sZW5ndGg7IGogKz0gMikgZCA9IE1hdGgubWluKGQsIE1hdGguaHlwb3QoUFtqXVswXSAtIHgsIFBbal1bMV0gLSB6KSk7IHJldHVybiBkOyB9LCByb29tID0gKHgsIHopID0+IHNtb290aCgwLjksIDEuNywgTWF0aC5taW4oTWF0aC5oeXBvdCh4IC0gby5oaW1bMF0sIHogLSBvLmhpbVsyXSksIE1hdGguaHlwb3QoeCAtIG8uYm90WzBdLCB6IC0gby5ib3RbMl0pKSk7IC8vIHRoaW5ncyBncm93IGJlc2lkZSB0aGUgbGluZSwgbmV2ZXIgb24gaXQsIGFuZCBtYWtlIHdheSBmb3IgdGhlIHdhbGtlcnNcclxuICAgIGZvciAobGV0IGkgPSA3OyBpIDwgUC5sZW5ndGg7IGkgKz0gOCkgeyBjb25zdCBwID0gUFtpXSwgcSA9IFBbaSAtIDFdLCBkeCA9IHBbMF0gLSBxWzBdLCBkeiA9IHBbMV0gLSBxWzFdLCBsID0gTWF0aC5oeXBvdChkeCwgZHopIHx8IDEsIHMgPSAoKGkgLyA4KSB8IDApICUgMiA/IDEgOiAtMSwgaCA9IChpICogNzkxOSkgJSA5NyAvIDk3LCBzaWRlID0gMS4xNSArIGggKiAwLjYsIHggPSBwWzBdIC0gKGR6IC8gbCkgKiBzaWRlICogcywgeiA9IHBbMV0gKyAoZHggLyBsKSAqIHNpZGUgKiBzLCB1ID0gKG8uc3RpbGwgPyAxIDogYmFja091dChjbGFtcCgoby50IC0gcFsyXSkgLyAwLjcpKSkgKiByb29tKHgsIHopICogMC44NjsgaWYgKE1hdGguYWJzKHgpID4gNi4yIHx8IHogPiAtMS45IHx8IHogPCAtMjAgfHwgdSA8IDAuMDMgfHwgY2xlYXIoeCwgeikgPCAwLjcyKSBjb250aW51ZTsgY29uc3Qga2luZCA9IE1hdGguZmxvb3IoaSAvIDgpICUgNiwgYyA9IFtbMC4zNSwgMC42OCwgMC4zXSwgWzAuMiwgMC41NSwgMC42XSwgWzAuOTUsIDAuNTUsIDAuMzVdLCBbMC41NSwgMC40LCAwLjhdXVtNYXRoLmZsb29yKGggKiA0KV07IEsuc2hhZGUoeCwgMCwgeiwgMC41NSAqIHUsIDAuNCk7IGlmIChraW5kID09PSAwIHx8IGtpbmQgPT09IDMpIEsucHV0KCdkdHJlZScsIHgsIDAsIHosIDAsIGggKiA2LCAwLCAoMS4xNSArIGggKiAwLjYpICogdSk7IGVsc2UgaWYgKGtpbmQgPT09IDEpIEsucHV0KCdoaWxsJywgeCwgMCwgeiwgMCwgaCAqIDYsIDAsICgwLjk1ICsgaCAqIDAuNSkgKiB1LCBjKTsgZWxzZSBpZiAoa2luZCA9PT0gMikgSy5wdXQoJ2RodXQnLCB4LCAwLCB6LCAwLCBoIC0gMC41LCAwLCAxLjI1ICogdSwgWzAuOSwgMC4xMiwgMC4wNV0pOyBlbHNlIGlmIChraW5kID09PSA0KSBLLnB1dCgnZGZsYWcnLCB4LCAwLCB6LCAwLCAwLjIsIDAsIDEuMyAqIHUsIGMpOyBlbHNlIHsgSy5wdXQoJ2hpbGwnLCB4LCAwLCB6LCAwLCBoICogNiwgMCwgMC42ICogdSwgYyk7IEsucHV0KCdkdHJlZScsIHggKyAwLjc1LCAwLCB6ICsgMC4yLCAwLCBoICogMywgMCwgMC43ICogdSk7IH0gfVxyXG4gICAgY29uc3QgZSA9IFBbUC5sZW5ndGggLSAxXTsgaWYgKGUpIEsucHV0KCdwZW5jaWwnLCBlWzBdLCAwLjA1LCBlWzFdLCAtMC4zNSwgMCwgLTAuNSwgMS4yNSk7IH0sXHJcbn07XHJcbmZ1bmN0aW9uIEVfYmVhbShFLCBtLCBkLCByKSB7IEUuZ2xvdyh0cnMobVswXSwgbVsxXSwgbVsyXSwgLU1hdGguUEkgLyAyLCBkLCAwLCAwLjc1LCByLCAxKSwgWzEsIDAuODgsIDAuNl0sIDAsIDEsIDAuMTIsIDAuNiwgMC4zNCk7IH1cclxuZXhwb3J0IHsgaWRzLCBSRUQsIFlFTCB9O1xyXG4iLCAiLy8gQSB0d28tcGFzcyBhc3NlbWJsZXIgZm9yIFNJQywgYSBjb21wdXRlciB0aGF0IG9ubHkgZXhpc3RzIGluIGEgdGV4dGJvb2suXG4vLyBQYXNzIG9uZSBnaXZlcyBldmVyeSBsYWJlbCBhbiBhZGRyZXNzLCBwYXNzIHR3byB0dXJucyBlYWNoIGxpbmUgaW50byBvYmplY3QgY29kZS5cbmV4cG9ydCBjb25zdCBPUFMgPSB7IEFERDogMHgxOCwgQU5EOiAweDQwLCBDT01QOiAweDI4LCBESVY6IDB4MjQsIEo6IDB4M2MsIEpFUTogMHgzMCwgSkdUOiAweDM0LCBKTFQ6IDB4MzgsIEpTVUI6IDB4NDgsIExEQTogMHgwMCwgTERDSDogMHg1MCwgTERMOiAweDA4LCBMRFg6IDB4MDQsIE1VTDogMHgyMCwgT1I6IDB4NDQsIFJEOiAweGQ4LCBSU1VCOiAweDRjLCBTVEE6IDB4MGMsIFNUQ0g6IDB4NTQsIFNUTDogMHgxNCwgU1RTVzogMHhlOCwgU1RYOiAweDEwLCBTVUI6IDB4MWMsIFREOiAweGUwLCBUSVg6IDB4MmMsIFdEOiAweGRjIH07XG5jb25zdCBESVIgPSBuZXcgU2V0KFsnU1RBUlQnLCAnRU5EJywgJ0JZVEUnLCAnV09SRCcsICdSRVNCJywgJ1JFU1cnXSksIGhleCA9IChuLCB3KSA9PiAobiA+Pj4gMCkudG9TdHJpbmcoMTYpLnRvVXBwZXJDYXNlKCkucGFkU3RhcnQodywgJzAnKS5zbGljZSgtdyk7XG4vLyB0aGUgcmVnaXN0ZXIgZWFjaCBpbnN0cnVjdGlvbiB3cml0ZXMgdG9cbmV4cG9ydCBjb25zdCBSRUcgPSB7IEFERDogJ0EnLCBBTkQ6ICdBJywgRElWOiAnQScsIExEQTogJ0EnLCBMRENIOiAnQScsIE1VTDogJ0EnLCBPUjogJ0EnLCBSRDogJ0EnLCBTVUI6ICdBJywgTERYOiAnWCcsIFRJWDogJ1gnLCBMREw6ICdMJywgSlNVQjogJ0wnLCBDT01QOiAnU1cnLCBURDogJ1NXJywgSjogJ1BDJywgSkVROiAnUEMnLCBKR1Q6ICdQQycsIEpMVDogJ1BDJywgUlNVQjogJ1BDJyB9O1xuY29uc3QgcmVhZCA9IChyYXcpID0+IHsgY29uc3QgdCA9IHJhdy5yZXBsYWNlKC9cXC4uKiQvLCAnJykudHJpbSgpLnNwbGl0KC9cXHMrLykuZmlsdGVyKEJvb2xlYW4pOyBpZiAoIXQubGVuZ3RoKSByZXR1cm4gbnVsbDsgY29uc3QgdXAgPSAocykgPT4gcz8udG9VcHBlckNhc2UoKSwgYmFyZSA9IHVwKHRbMF0pIGluIE9QUyB8fCBESVIuaGFzKHVwKHRbMF0pKTsgY29uc3QgW2xhYmVsLCBvcCwgLi4ucmVzdF0gPSBiYXJlID8gWycnLCAuLi50XSA6IHQ7IHJldHVybiB7IGxhYmVsOiB1cChsYWJlbCksIG9wOiB1cChvcCksIGFyZzogcmVzdC5qb2luKCcnKSB9OyB9O1xuY29uc3QgYnl0ZXMgPSAoYSkgPT4geyBjb25zdCBtID0gYS5tYXRjaCgvXihbY3hdKScoLiopJyQvaSk7IHJldHVybiAhbSA/IG51bGwgOiBtWzFdLnRvVXBwZXJDYXNlKCkgPT09ICdDJyA/IFsuLi5tWzJdXS5tYXAoKGMpID0+IGhleChjLmNoYXJDb2RlQXQoMCksIDIpKS5qb2luKCcnKSA6IG1bMl0udG9VcHBlckNhc2UoKTsgfTtcbmV4cG9ydCBmdW5jdGlvbiBhc3NlbWJsZSh0ZXh0KSB7XG4gIGNvbnN0IGxpbmVzID0gdGV4dC5zcGxpdCgnXFxuJykubWFwKHJlYWQpLCBtYXAgPSBuZXcgTWFwKCksIG91dCA9IFtdOyBsZXQgYXQgPSAweDEwMDA7XG4gIGZvciAoY29uc3QgbCBvZiBsaW5lcykgeyAvLyBwYXNzIG9uZTogYSBtYXAgb2YgdGhlIGxhYmVsc1xuICAgIGlmICghbCkgeyBvdXQucHVzaCh7fSk7IGNvbnRpbnVlOyB9IGlmIChsLm9wID09PSAnU1RBUlQnKSB7IGF0ID0gcGFyc2VJbnQobC5hcmcsIDE2KSB8fCAwOyBvdXQucHVzaCh7IGFkZHI6IGhleChhdCwgNCkgfSk7IGNvbnRpbnVlOyB9XG4gICAgaWYgKGwubGFiZWwpIG1hcC5zZXQobC5sYWJlbCwgYXQpOyBvdXQucHVzaCh7IGFkZHI6IGhleChhdCwgNCkgfSk7XG4gICAgY29uc3QgbiA9IHBhcnNlSW50KGwuYXJnLCAxMCkgfHwgMDsgYXQgKz0gbC5vcCBpbiBPUFMgfHwgbC5vcCA9PT0gJ1dPUkQnID8gMyA6IGwub3AgPT09ICdSRVNXJyA/IDMgKiBuIDogbC5vcCA9PT0gJ1JFU0InID8gbiA6IGwub3AgPT09ICdCWVRFJyA/IChieXRlcyhsLmFyZyk/Lmxlbmd0aCA/PyAwKSAvIDIgOiAwO1xuICB9XG4gIGxpbmVzLmZvckVhY2goKGwsIGkpID0+IHsgLy8gcGFzcyB0d286IHRyYW5zbGF0ZSwgbm93IHRoYXQgZXZlcnkgcGxhY2UgaXMga25vd25cbiAgICBpZiAoIWwgfHwgWydTVEFSVCcsICdFTkQnLCAnUkVTQicsICdSRVNXJ10uaW5jbHVkZXMobC5vcCkpIHJldHVybjsgY29uc3QgbyA9IG91dFtpXTtcbiAgICBpZiAobC5vcCA9PT0gJ1dPUkQnKSBvLmNvZGUgPSBoZXgocGFyc2VJbnQobC5hcmcsIDEwKSB8fCAwLCA2KTsgZWxzZSBpZiAobC5vcCA9PT0gJ0JZVEUnKSB7IG8uY29kZSA9IGJ5dGVzKGwuYXJnKTsgaWYgKCFvLmNvZGUpIG8uZXJyID0gJ25lZWRzIENcdTIwMTlcdTIwMjZcdTIwMTkgb3IgWFx1MjAxOVx1MjAyNlx1MjAxOSc7IH1cbiAgICBlbHNlIGlmICghKGwub3AgaW4gT1BTKSkgby5lcnIgPSBsLm9wID8gYCR7bC5vcH0/IG5vIHN1Y2ggaW5zdHJ1Y3Rpb25gIDogJ25lZWRzIGFuIGluc3RydWN0aW9uJztcbiAgICBlbHNlIGlmIChsLm9wID09PSAnUlNVQicpIHsgby5jb2RlID0gJzRDMDAwMCc7IG8ucmVnID0gJ1BDJzsgfSBlbHNlIHsgY29uc3QgeCA9IC8sWCQvaS50ZXN0KGwuYXJnKSwgbmFtZSA9IGwuYXJnLnJlcGxhY2UoLyxYJC9pLCAnJykudG9VcHBlckNhc2UoKTsgaWYgKCFtYXAuaGFzKG5hbWUpKSBvLmVyciA9IG5hbWUgPyBgJHtuYW1lfSBpc25cdTIwMTl0IG9uIHRoZSBtYXBgIDogJ3doZXJlIHRvPyc7IGVsc2UgeyBvLmNvZGUgPSBoZXgoKE9QU1tsLm9wXSA8PCAxNikgfCAoeCA/IDB4ODAwMCA6IDApIHwgbWFwLmdldChuYW1lKSwgNik7IG8ucmVnID0gUkVHW2wub3BdOyB9IH1cbiAgfSk7XG4gIHJldHVybiB7IGxpbmVzOiBvdXQsIG1hcDogWy4uLm1hcF0ubWFwKChbaywgdl0pID0+IFtrLCBoZXgodiwgNCldKSwgc2l6ZTogYXQgfTtcbn1cbiIsICIvLyBUaGUgcmVjb21tZW5kZXIgZnJvbSB0aGUgY29sbGVnZSBwcm9qZWN0LCBzbWFsbCBlbm91Z2ggZm9yIGEgcGFnZTogVEYtSURGIG92ZXJcbi8vIGdlbnJlcywgbmVhcmVzdCBuZWlnaGJvdXJzIGJ5IGNvc2luZSwgdGhlIGNsb3Nlc3QgdGVuIHB1dCBpbiBvcmRlciBvZiByYW5rLlxubGV0IEQgPSBudWxsO1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGxvYWQodXJsKSB7XG4gIGlmIChEKSByZXR1cm4gRDsgY29uc3QgciA9IGF3YWl0IGZldGNoKHVybCk7IGlmICghci5vaykgdGhyb3cgbmV3IEVycm9yKCdubyBsaXN0Jyk7IGNvbnN0IFtoZWFkLCAuLi5yb3dzXSA9IChhd2FpdCByLnRleHQoKSkuc3BsaXQoJ1xcbicpLCBnZW5yZXMgPSBoZWFkLnNwbGl0KCdcXHQnKSwgQSA9ICdBQkNERUZHSElKS0xNTk9QUVJTVFVWV1hZWmFiY2RlZmdoaWprbG1ub3BxcnN0dXZ3eHl6MDEyMzQ1Njc4OSEjJCUmKCkqKywtLi86Ozw9Pj9AXl97fH1+JztcbiAgY29uc3QgbGlzdCA9IHJvd3MubWFwKChsKSA9PiB7IGNvbnN0IFt0aXRsZSwgZywgc2NvcmUsIHJhbmtdID0gbC5zcGxpdCgnXFx0Jyk7IHJldHVybiB7IHRpdGxlLCBnOiBbLi4uZ10ubWFwKChjKSA9PiBBLmluZGV4T2YoYykpLCBzY29yZSwgcmFuazogK3JhbmsgfTsgfSksIGRmID0gbmV3IEZsb2F0MzJBcnJheShnZW5yZXMubGVuZ3RoKTsgZm9yIChjb25zdCBhIG9mIGxpc3QpIGZvciAoY29uc3QgZyBvZiBhLmcpIGRmW2ddKys7XG4gIGNvbnN0IGlkZiA9IGRmLm1hcCgobikgPT4gTWF0aC5sb2coKDEgKyBsaXN0Lmxlbmd0aCkgLyAoMSArIG4pKSArIDEpOyBmb3IgKGNvbnN0IGEgb2YgbGlzdCkgYS5sZW4gPSBNYXRoLnNxcnQoYS5nLnJlZHVjZSgocywgZykgPT4gcyArIGlkZltnXSAqKiAyLCAwKSk7XG4gIHJldHVybiAoRCA9IHsgbGlzdCwgZ2VucmVzLCBpZGYgfSk7XG59XG5jb25zdCBwbGFpbiA9IChzKSA9PiBzLnRvTG93ZXJDYXNlKCkubm9ybWFsaXplKCdORktEJykucmVwbGFjZSgvW15hLXowLTkgXSsvZywgJyAnKS5yZXBsYWNlKC9cXHMrL2csICcgJykudHJpbSgpO1xuZXhwb3J0IGZ1bmN0aW9uIGZpbmQocSkgeyBjb25zdCBwID0gcGxhaW4ocSk7IGlmICghcCB8fCAhRCkgcmV0dXJuIG51bGw7IGNvbnN0IGhpdCA9IChmKSA9PiBELmxpc3QuZmluZCgoYSkgPT4gZihwbGFpbihhLnRpdGxlKSkpOyByZXR1cm4gaGl0KCh0KSA9PiB0ID09PSBwKSA/PyBoaXQoKHQpID0+IHQuc3RhcnRzV2l0aChwKSkgPz8gaGl0KCh0KSA9PiB0LmluY2x1ZGVzKHApKSA/PyBoaXQoKHQpID0+IHAuc3BsaXQoJyAnKS5ldmVyeSgodykgPT4gdC5pbmNsdWRlcyh3KSkpID8/IG51bGw7IH1cbmV4cG9ydCBmdW5jdGlvbiBhbGlrZShhLCBuID0gNSkge1xuICBjb25zdCBuZWFyID0gRC5saXN0LmZpbHRlcigoYikgPT4gYiAhPT0gYSkubWFwKChiKSA9PiB7IGxldCBzID0gMDsgZm9yIChjb25zdCBnIG9mIGIuZykgaWYgKGEuZy5pbmNsdWRlcyhnKSkgcyArPSBELmlkZltnXSAqKiAyOyByZXR1cm4gW3MgLyAoYS5sZW4gKiBiLmxlbiksIGJdOyB9KS5zb3J0KCh4LCB5KSA9PiB5WzBdIC0geFswXSkuc2xpY2UoMCwgMTApO1xuICByZXR1cm4gbmVhci5tYXAoKHgpID0+IHhbMV0pLnNvcnQoKHgsIHkpID0+IHgucmFuayAtIHkucmFuaykuc2xpY2UoMCwgbik7XG59XG5leHBvcnQgY29uc3Qgc2hhcmVkID0gKGEsIGIpID0+IGEuZy5maWx0ZXIoKGcpID0+IGIuZy5pbmNsdWRlcyhnKSkubWFwKChnKSA9PiBELmdlbnJlc1tnXSk7XG4iLCAiLy8gVHVybnMgdGhlIHZpc2l0b3IncyBwb2ludGVyIGFuZCBzY3JvbGxpbmcgaW50byBmb3VyIG51bWJlcnMsIHRlbiB0aW1lcyBhXHJcbi8vIHNlY29uZDogc3BlZWQsIGhvdyBzaGFycGx5IHRoZSBwb2ludGVyIHR1cm5zLCBzY3JvbGwgc3BlZWQsIGFuZCByZXZlcnNhbHMuXHJcbi8vIEtlcHQgaW4gbWVtb3J5IG9ubHkuIE5vdGhpbmcgaXMgc3RvcmVkIG9yIHNlbnQuXHJcbmV4cG9ydCBmdW5jdGlvbiB3YXRjaCgpIHtcclxuICBjb25zdCByb3dzID0gW10sIG5vdyA9IHsgeDogbnVsbCwgeTogbnVsbCwgZGlzdDogMCwgdHVybjogMCwgc2Nyb2xsOiAwLCBmbGlwczogMCwgYW5nOiBudWxsLCBkaXI6IDAsIHN5OiB3aW5kb3cuc2Nyb2xsWSB9LCByZWNlbnQgPSBbXTtcclxuICBhZGRFdmVudExpc3RlbmVyKCdwb2ludGVybW92ZScsIChlKSA9PiB7XHJcbiAgICBpZiAobm93LnggIT09IG51bGwpIHsgY29uc3QgZHggPSBlLmNsaWVudFggLSBub3cueCwgZHkgPSBlLmNsaWVudFkgLSBub3cueSwgZCA9IE1hdGguaHlwb3QoZHgsIGR5KTsgaWYgKGQgPiAyKSB7IGNvbnN0IGEgPSBNYXRoLmF0YW4yKGR5LCBkeCk7IGlmIChub3cuYW5nICE9PSBudWxsKSB7IGxldCB0ID0gTWF0aC5hYnMoYSAtIG5vdy5hbmcpOyBpZiAodCA+IE1hdGguUEkpIHQgPSAyICogTWF0aC5QSSAtIHQ7IG5vdy50dXJuICs9IHQ7IGlmICh0ID4gMi4yKSBub3cuZmxpcHMrKzsgfSBub3cuYW5nID0gYTsgbm93LmRpc3QgKz0gZDsgfSB9XHJcbiAgICBub3cueCA9IGUuY2xpZW50WDsgbm93LnkgPSBlLmNsaWVudFk7XHJcbiAgfSwgeyBwYXNzaXZlOiB0cnVlIH0pO1xyXG4gIGFkZEV2ZW50TGlzdGVuZXIoJ3Njcm9sbCcsICgpID0+IHsgY29uc3QgZCA9IHdpbmRvdy5zY3JvbGxZIC0gbm93LnN5OyBub3cuc3kgPSB3aW5kb3cuc2Nyb2xsWTsgbm93LnNjcm9sbCArPSBNYXRoLmFicyhkKTsgY29uc3QgcyA9IE1hdGguc2lnbihkKTsgaWYgKHMgJiYgbm93LmRpciAmJiBzICE9PSBub3cuZGlyKSBub3cuZmxpcHMrKzsgaWYgKHMpIG5vdy5kaXIgPSBzOyB9LCB7IHBhc3NpdmU6IHRydWUgfSk7XHJcbiAgY29uc3QgYXBpID0ge1xyXG4gICAgcm93cywgb3duOiAwLCBib29zdDogMCxcclxuICAgIHRpY2soKSB7XHJcbiAgICAgIGNvbnN0IGIgPSBhcGkuYm9vc3Q7IGlmIChiKSBhcGkuYm9vc3QgPSBNYXRoLm1heCgwLCBiIC0gMSk7XHJcbiAgICAgIGNvbnN0IHYgPSBbTWF0aC5sb2cxcCgobm93LmRpc3QgKyBiICogOTApIC8gMTIpLCBNYXRoLm1pbig2LCBub3cudHVybiArIGIgKiAwLjcpLCBNYXRoLmxvZzFwKChub3cuc2Nyb2xsICsgYiAqIDI1KSAvIDEyKSwgTWF0aC5taW4oNSwgbm93LmZsaXBzICsgKGIgPyAyIDogMCkpXTsgbm93LmRpc3QgPSBub3cudHVybiA9IG5vdy5zY3JvbGwgPSBub3cuZmxpcHMgPSAwO1xyXG4gICAgICByZWNlbnQucHVzaCh2KTsgaWYgKHJlY2VudC5sZW5ndGggPiA0KSByZWNlbnQuc2hpZnQoKTtcclxuICAgICAgaWYgKCFiICYmIHYuc29tZSgocSkgPT4gcSA+IDApKSB7IHJvd3MucHVzaCh2KTsgYXBpLm93bisrOyBpZiAocm93cy5sZW5ndGggPiA1MTIpIHJvd3Muc2hpZnQoKTsgfVxyXG4gICAgICByZXR1cm4gcmVjZW50LnJlZHVjZSgobSwgcikgPT4gbS5tYXAoKHEsIGkpID0+IHEgKyByW2ldIC8gcmVjZW50Lmxlbmd0aCksIFswLCAwLCAwLCAwXSk7XHJcbiAgICB9LFxyXG4gIH07XHJcbiAgcmV0dXJuIGFwaTtcclxufVxyXG4vLyBjYWxtLCB0eXBpY2FsIG1vdmVtZW50LCB1c2VkIHRvIHRvcCB1cCB0aGUgdHJhaW5pbmcgc2V0IGZvciBuZXcgYXJyaXZhbHNcclxuZXhwb3J0IGZ1bmN0aW9uIHR5cGljYWwobiwgcm5kID0gTWF0aC5yYW5kb20pIHtcclxuICBjb25zdCBnID0gKCkgPT4gTWF0aC5zcXJ0KC0yICogTWF0aC5sb2cocm5kKCkgKyAxZS05KSkgKiBNYXRoLmNvcygyICogTWF0aC5QSSAqIHJuZCgpKSwgb3V0ID0gW107XHJcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCBuOyBpKyspIHsgY29uc3Qgc3RpbGwgPSBybmQoKSA8IDAuMywgc2MgPSBybmQoKSA8IDAuNDU7IG91dC5wdXNoKFtzdGlsbCA/IDAgOiBNYXRoLm1heCgwLCAxLjMgKyBnKCkgKiAwLjYpLCBzdGlsbCA/IDAgOiBNYXRoLm1heCgwLCAwLjQ1ICsgZygpICogMC4zNSksIHNjID8gTWF0aC5tYXgoMCwgMS45ICsgZygpICogMC42KSA6IDAsIHJuZCgpIDwgMC4wNiA/IDEgOiAwXSk7IH1cclxuICByZXR1cm4gb3V0O1xyXG59XHJcbiIsICIvLyBJc29sYXRpb24gRm9yZXN0IChMaXUsIFRpbmcgYW5kIFpob3UsIDIwMDgpLiBSYW5kb20gc3BsaXRzIGlzb2xhdGUgb2RkIHBvaW50c1xyXG4vLyBpbiBmZXdlciBzdGVwcyB0aGFuIG9yZGluYXJ5IG9uZXM7IHRoZSBhdmVyYWdlIHBhdGggbGVuZ3RoIGJlY29tZXMgdGhlIHNjb3JlLlxyXG5jb25zdCBFVUxFUiA9IDAuNTc3MjE1NjY0OTtcclxuZXhwb3J0IGNvbnN0IGF2Z1BhdGggPSAobikgPT4gKG4gPD0gMSA/IDAgOiBuID09PSAyID8gMSA6IDIgKiAoTWF0aC5sb2cobiAtIDEpICsgRVVMRVIpIC0gKDIgKiAobiAtIDEpKSAvIG4pO1xyXG5cclxuZnVuY3Rpb24gZ3Jvdyhyb3dzLCBkZXB0aCwgbGltaXQsIHJuZCkge1xyXG4gIGlmIChkZXB0aCA+PSBsaW1pdCB8fCByb3dzLmxlbmd0aCA8PSAxKSByZXR1cm4geyBzaXplOiByb3dzLmxlbmd0aCB9O1xyXG4gIGNvbnN0IGRpbXMgPSByb3dzWzBdLmxlbmd0aCwgc3RhcnQgPSAocm5kKCkgKiBkaW1zKSB8IDA7XHJcbiAgZm9yIChsZXQgayA9IDA7IGsgPCBkaW1zOyBrKyspIHtcclxuICAgIGNvbnN0IGYgPSAoc3RhcnQgKyBrKSAlIGRpbXM7IGxldCBsbyA9IEluZmluaXR5LCBoaSA9IC1JbmZpbml0eTtcclxuICAgIGZvciAoY29uc3QgciBvZiByb3dzKSB7IGlmIChyW2ZdIDwgbG8pIGxvID0gcltmXTsgaWYgKHJbZl0gPiBoaSkgaGkgPSByW2ZdOyB9XHJcbiAgICBpZiAoaGkgLSBsbyA8IDFlLTkpIGNvbnRpbnVlO1xyXG4gICAgY29uc3QgYXQgPSBsbyArIHJuZCgpICogKGhpIC0gbG8pLCBsID0gW10sIHIgPSBbXTsgZm9yIChjb25zdCB4IG9mIHJvd3MpICh4W2ZdIDwgYXQgPyBsIDogcikucHVzaCh4KTtcclxuICAgIGlmICghbC5sZW5ndGggfHwgIXIubGVuZ3RoKSBjb250aW51ZTtcclxuICAgIHJldHVybiB7IGYsIGF0LCBsOiBncm93KGwsIGRlcHRoICsgMSwgbGltaXQsIHJuZCksIHI6IGdyb3cociwgZGVwdGggKyAxLCBsaW1pdCwgcm5kKSB9O1xyXG4gIH1cclxuICByZXR1cm4geyBzaXplOiByb3dzLmxlbmd0aCB9O1xyXG59XHJcbmV4cG9ydCBmdW5jdGlvbiB0cmFpbihyb3dzLCB7IHRyZWVzID0gNjQsIHNhbXBsZSA9IDY0LCBybmQgPSBNYXRoLnJhbmRvbSB9ID0ge30pIHtcclxuICBjb25zdCBuID0gTWF0aC5taW4oc2FtcGxlLCByb3dzLmxlbmd0aCksIGxpbWl0ID0gTWF0aC5jZWlsKE1hdGgubG9nMihNYXRoLm1heCgyLCBuKSkpLCBmb3Jlc3QgPSBbXTtcclxuICBmb3IgKGxldCB0ID0gMDsgdCA8IHRyZWVzOyB0KyspIHsgY29uc3QgcGljayA9IHJvd3Muc2xpY2UoKTsgZm9yIChsZXQgaSA9IDA7IGkgPCBuOyBpKyspIHsgY29uc3QgaiA9IGkgKyAoKHJuZCgpICogKHBpY2subGVuZ3RoIC0gaSkpIHwgMCk7IFtwaWNrW2ldLCBwaWNrW2pdXSA9IFtwaWNrW2pdLCBwaWNrW2ldXTsgfSBmb3Jlc3QucHVzaChncm93KHBpY2suc2xpY2UoMCwgbiksIDAsIGxpbWl0LCBybmQpKTsgfVxyXG4gIHJldHVybiB7IGZvcmVzdCwgbm9ybTogYXZnUGF0aChuKSwgbiB9O1xyXG59XHJcbmV4cG9ydCBmdW5jdGlvbiB3YWxrKHRyZWUsIHgpIHsgY29uc3QgcGF0aCA9IFtdOyBsZXQgbm9kZSA9IHRyZWUsIGRlcHRoID0gMDsgd2hpbGUgKG5vZGUuZiAhPT0gdW5kZWZpbmVkKSB7IGNvbnN0IGxlZnQgPSB4W25vZGUuZl0gPCBub2RlLmF0OyBwYXRoLnB1c2gobGVmdCA/IDAgOiAxKTsgbm9kZSA9IGxlZnQgPyBub2RlLmwgOiBub2RlLnI7IGRlcHRoKys7IH0gcmV0dXJuIHsgcGF0aCwgbGVuZ3RoOiBkZXB0aCArIGF2Z1BhdGgobm9kZS5zaXplKSB9OyB9XHJcbmV4cG9ydCBmdW5jdGlvbiBzY29yZShtb2RlbCwgeCkgeyBsZXQgcyA9IDA7IGZvciAoY29uc3QgdCBvZiBtb2RlbC5mb3Jlc3QpIHMgKz0gd2Fsayh0LCB4KS5sZW5ndGg7IHJldHVybiAyICoqICgtcyAvIG1vZGVsLmZvcmVzdC5sZW5ndGggLyBtb2RlbC5ub3JtKTsgfVxyXG4iLCAiLy8gVGhlIHJvYm90J3MgdG95IHF1ZXJ5IGVuZ2luZTogVEYtSURGIG92ZXIgd29yZHMgYW5kIGxldHRlciB0cmlwbGVzLCBydW4gaW5cclxuLy8gdGhlIGJyb3dzZXIgYWdhaW5zdCB0aGUgZmFjdHMgYmVsb3cuIFtrZXl3b3JkcywgYW5zd2VyLCBzcWwsIHRoZSBmZXcgd29yZHMgd3JpdHRlbiBvbiB0aGUgc2xpcF1cclxuZXhwb3J0IGNvbnN0IEZBQ1RTID0gW1xyXG4gIFsnd2hvIGlzIGFyeWFuIGFib3V0IGludHJvZHVjZSB5b3Vyc2VsZiBzdW1tYXJ5IG5hbWUgYmFja2dyb3VuZCBiaW8nLCAnQXJ5YW4gU2hyaXZhc3RhdiwgYW4gQUkgZW5naW5lZXIgaW4gUHVuZSB3aG8gc2hpcHMgcHJvZHVjdGlvbiBmaW50ZWNoIHN5c3RlbXMuJywgXCJTRUxFQ1QgbmFtZSwgcm9sZSwgY2l0eSBGUk9NIHBlb3BsZSBXSEVSRSBpZCA9IDFcIiwgJ0FJIGVuZ2luZWVyLCBQdW5lJ10sXHJcbiAgWydzdHVkeSBzdHVkaWVkIGNvbGxlZ2UgdW5pdmVyc2l0eSBkZWdyZWUgZWR1Y2F0aW9uIHNjaG9vbCBuaXQgZ29hIGdwYSBncmFkZSBidGVjaCBncmFkdWF0ZScsICdCLlRlY2ggaW4gQ29tcHV0ZXIgU2NpZW5jZSBhbmQgRW5naW5lZXJpbmcgYXQgTklUIEdvYSwgMjAyMCB0byAyMDI0LiBHUEEgOC45MyBvdXQgb2YgMTAuJywgJ1NFTEVDVCBzY2hvb2wsIGRlZ3JlZSwgZ3BhIEZST00gZWR1Y2F0aW9uJywgJ05JVCBHb2EsIEdQQSA4LjkzJ10sXHJcbiAgWyd3b3JrIGpvYiBjb21wYW55IGVtcGxveWVyIGN1cnJlbnQgcm9sZSB0aXRsZSBwb3NpdGlvbiB3aW5qaXQgZG9pbmcgbm93JywgJ1Byb2plY3QgRW5naW5lZXIgKFNERS0yKSBhbmQgQUkgSW5pdGlhdGl2ZSBMZWFkIGF0IFdpbmppdCBUZWNobm9sb2dpZXMuIEpvaW5lZCBKdW5lIDIwMjQsIHByb21vdGVkIEFwcmlsIDIwMjYuJywgJ1NFTEVDVCB0aXRsZSwgY29tcGFueSwgc2luY2UgRlJPTSBqb2JzIFdIRVJFIHVudGlsIElTIE5VTEwnLCAnU0RFLTIgYXQgV2luaml0J10sXHJcbiAgWydleHBlcmllbmNlIHllYXJzIGxvbmcgY2FyZWVyIGhpc3Rvcnkgc2VuaW9yaXR5JywgJzIuNSsgeWVhcnMgYnVpbGRpbmcgcHJvZHVjdGlvbiBzeXN0ZW1zIHNpbmNlIEp1bmUgMjAyNCwgYWZ0ZXIgdHdvIGludGVybnNoaXBzLicsICdTRUxFQ1Qgc3VtKHllYXJzKSBGUk9NIGpvYnMnLCAnMi41KyB5ZWFycyddLFxyXG4gIFsnd29uIHdpbiB3aW5zIHdpbm5lciB3aW5uaW5nIGhhY2thdGhvbiBoYWNrYXRob25zIHByaXplIGF3YXJkIGF3YXJkcyBmaXJzdCBwbGFjZSBoYWNrYWkgaWl0IGJvbWJheSB0cmF2ZWwgYXNzaXN0YW50IGFjaGlldmVtZW50IGFueXRoaW5nJywgJ1llcy4gRmlyc3QgcGxhY2UgYXQgSGFja0FJLCBJSVQgQm9tYmF5IFRlY2hmZXN0LCBpbiBEZWNlbWJlciAyMDIzLCB3aXRoIGFuIEFJIHRyYXZlbCBhc3Npc3RhbnQuIDgxOCBwZW9wbGUgZW50ZXJlZC4nLCBcIlNFTEVDVCBldmVudCwgcGxhY2UgRlJPTSBjb250ZXN0cyBPUkRFUiBCWSBwbGFjZSBMSU1JVCAxXCIsICcxc3QgYXQgSGFja0FJJ10sXHJcbiAgWydjdGYgY2FwdHVyZSBmbGFnIHNlY3VyaXR5IGN5YmVyc2VjdXJpdHkgaGFjayBoYWNrZXIgaGFja2luZyBjb250ZXN0IHZhcHQnLCAnRmlyc3QgcGxhY2UgaW4gYSAxNC1ob3VyIENhcHR1cmUgdGhlIEZsYWcgY29udGVzdCBhdCBHb2EgQ29sbGVnZSBvZiBFbmdpbmVlcmluZyBpbiBBcHJpbCAyMDI0LiBBdCB3b3JrLCBXaW5TZWMgY2hlY2tzIGNvZGUgYmVmb3JlIGV2ZXJ5IHB1c2guJywgXCJTRUxFQ1QgZXZlbnQsIHBsYWNlIEZST00gY29udGVzdHMgV0hFUkUga2luZCA9ICdzZWN1cml0eSdcIiwgJzFzdCBwbGFjZSddLFxyXG4gIFsnZGF0YSBzY2llbmNlIHNjaWVudGlzdCBkYXRhdGhvbiBkYXRhdGhvbnMgYW5hbHlzaXMgcmVjb21tZW5kZXIgc2VudGltZW50IGthZ2dsZSBzdGF0aXN0aWNzIHBhbmRhcycsICdUaGlyZCBwbGFjZSBhdCB0d28gZGF0YXRob25zLCBCSVRTIFBpbGFuaSBpbiAyMDIyIGFuZCBJSVQgQkhVIGluIDIwMjMsIHBsdXMgcmVjb21tZW5kZXIgYW5kIHNlbnRpbWVudCBwcm9qZWN0cy4nLCBcIlNFTEVDVCBldmVudCwgcGxhY2UgRlJPTSBjb250ZXN0cyBXSEVSRSBraW5kID0gJ2RhdGF0aG9uJ1wiLCAnM3JkLCB0d2ljZSddLFxyXG4gIFsnaWNwYyBsZWV0Y29kZSBjb21wZXRpdGl2ZSBwcm9ncmFtbWluZyBhbGdvcml0aG0gYWxnb3JpdGhtcyBkYXRhIHN0cnVjdHVyZXMgZHNhIGNvZGluZyByYXRpbmcga25pZ2h0IHByb2JsZW1zJywgJ0lDUEMgQXNpYSBBbXJpdGFwdXJpIHJlZ2lvbmFsaXN0LCB0b3AgMjI4IG9mIDMsMzY4IHRlYW1zLiBMZWV0Q29kZSBLbmlnaHQsIHJhdGVkIDE5MDksIDYwMCsgcHJvYmxlbXMgc29sdmVkLicsIFwiU0VMRUNUIHNpdGUsIHJhdGluZywgc29sdmVkIEZST00gcHJhY3RpY2VcIiwgJ1JhdGVkIDE5MDknXSxcclxuICBbJ2hhY2tyeCByZWNvbW1lbmRhdGlvbiBncmFwaCByZWNvbW1lbmRlciBiYWphaiBwcm9kdWN0cyBqYW51c2dyYXBoJywgJ1RvcCAzNiBvZiA0LDAwMCsgdGVhbXMgYXQgSGFja1J4IDQuMCwgd2l0aCBhIGdyYXBoIHJlY29tbWVuZGF0aW9uIGVuZ2luZSBvdmVyIDUwMCwwMDArIHByb2R1Y3RzLicsIFwiU0VMRUNUIHByb2plY3QsIHRlYW1zIEZST00gY29udGVzdHMgV0hFUkUgZXZlbnQgPSAnSGFja1J4IDQuMCdcIiwgJ1RvcCAzNiBvZiA0LDAwMCsnXSxcclxuICBbJ2FpIGFpIG1sIG1hY2hpbmUgbGVhcm5pbmcgbGxtIGxsbXMgZ2VuYWkgZ2VuZXJhdGl2ZSByYWcgYWdlbnQgYWdlbnRzIGFnZW50aWMgbWNwIGNsYXVkZSBwcm9tcHQgbW9kZWwgbW9kZWxzJywgJ0EgcGxhaW4tRW5nbGlzaCBxdWVyeSBlbmdpbmUsIFZTIENvZGUgZXh0ZW5zaW9ucyBhbmQgQ2xhdWRlIHBsdWdpbnMgZm9yIGRldmVsb3BlcnMsIGFuZCBhIG1vZGVsIHRoYXQgc3BvdHMgb2RkIGJlaGF2aW91ci4gVG9vbHM6IENsYXVkZSBDb2RlLCBNQ1AsIFJBRywgcGd2ZWN0b3IsIHNjaWtpdC1sZWFybiBhbmQgUHlUb3JjaC4nLCBcIlNFTEVDVCBuYW1lIEZST00gcHJvamVjdHMgV0hFUkUgYXJlYSA9ICdhaSdcIiwgJ0xMTXMsIGFnZW50cywgTUwnXSxcclxuICBbJ3F1ZXJ5IGVuZ2luZSBubDJzcWwgc3FsIG5hdHVyYWwgbGFuZ3VhZ2UgZW5nbGlzaCBxdWVzdGlvbiBxdWVzdGlvbnMgZW1iZWRkaW5ncyBlbWJlZGRpbmcgcGd2ZWN0b3IgZ3JhcGggdHJhdmVyc2FsIHNjaGVtYSBtZXRhZGF0YSBlbnJpY2htZW50IHJldHJpZXZhbCB3b3JrcycsICdIZSBidWlsdCB0aGUgcGlwZWxpbmUgdGhhdCB0dXJucyBhIHBsYWluIHF1ZXN0aW9uIGludG8gU1FMLiBwZ3ZlY3RvciBlbWJlZGRpbmdzIGZpbmQgdGhlIHRhYmxlcyBhbmQgZ3JhcGggdHJhdmVyc2FsIGxpbmtzIHRoZW0sIGFjcm9zcyAxOSBkYXRhYmFzZXMgYW5kIDEsOTAwKyB0YWJsZXMgd2l0aCBubyBmb3JlaWduIGtleXMuJywgJ1NFTEVDVCBzdGVwIEZST00gcXVlcnlfZW5naW5lIE9SREVSIEJZIHN0ZXAnLCAnUXVlc3Rpb24gaW4sIFNRTCBvdXQnXSxcclxuICBbJ21lYXN1cmUgbWVhc3VyZWQgbWVhc3VyZW1lbnQgbWV0cmljIG1ldHJpY3MgcHJvb2YgcHJvdmUgZXZpZGVuY2UgYWNjdXJhY3kgYWNjdXJhY3kgYWNjdXJhdGUgYWNjdXJhdGUgcHJlY2lzaW9uIHJlY2FsbCBmYWxzZSBwb3NpdGl2ZSBwb3NpdGl2ZXMgcmF0ZSBldmFsdWF0ZSBldmFsdWF0ZWQgZXZhbHVhdGlvbiBiZW5jaG1hcmsgcGVyY2VudCA5OCAyNScsICdHb29kIGludGVydmlldyBxdWVzdGlvbi4gSSBvbmx5IGtub3cgdGhlIGhlYWRsaW5lIG51bWJlci4gRW1haWwgaGltIGFuZCBhc2sgaG93IGl0IHdhcyBtZWFzdXJlZC4nLCAnU0VMRUNUIG1ldGhvZCBGUk9NIG1ldHJpY3MgLS0gYXNrIGhpbScsICdBc2sgaGltIHRoYXQnXSxcclxuICBbJ3BheW1lbnQgcGF5bWVudHMgaWRlbXBvdGVudCBpZGVtcG90ZW5jeSBkdXBsaWNhdGUgb3V0Ym94IGluYm94IHJlcXVlc3RzIHRyYW5zYWN0aW9uIHRyYW5zYWN0aW9ucyBjYXJkIHJldHJ5IHJldHJpZXMgZGlzdHJpYnV0ZWQgY29uc2lzdGVuY3kgdXBpJywgJzUwMCwwMDArIEFQSSwgcGF5bWVudCBhbmQgY2FyZCByZXF1ZXN0cyBhIGRheSwgb24gdGhlIE91dGJveC1JbmJveCBwYXR0ZXJuIGFjcm9zcyB0aHJlZSBkYXRhYmFzZXMuIEEgcmVwZWF0IG5ldmVyIHBheXMgdHdpY2UuJywgJ1NFTEVDVCBpZCBGUk9NIHJlcXVlc3RzIFdIRVJFIHBhaWQgPiAxIC0tIDAgcm93cycsICdQYWlkIG9uY2UsIGV2ZXJ5IHRpbWUnXSxcclxuICBbJ2phdmEgc3ByaW5nIGJvb3QgYmFja2VuZCBtaWNyb3NlcnZpY2VzIGFwaSByZXN0IHNlcnZpY2UnLCAnSmF2YSBhbmQgU3ByaW5nIEJvb3QgYXJlIGhpcyBtYWluIHRvb2xzOiBtaWNyb3NlcnZpY2VzIGFjcm9zcyBmb3VyIGVudGVycHJpc2UgZmludGVjaCBhbmQgYmFua2luZyBwbGF0Zm9ybXMgd2l0aCAxMCwwMDArIGNvbmN1cnJlbnQgdXNlcnMuJywgXCJTRUxFQ1Qgc3RhY2ssIHVzZXJzIEZST00gcGxhdGZvcm1zIFdIRVJFIHN0YWNrIH4gJ3NwcmluZydcIiwgJzEwLDAwMCsgYXQgb25jZSddLFxyXG4gIFsnYmVzdCBiaWdnZXN0IGZhdm91cml0ZSBmYXZvcml0ZSBwcm91ZGVzdCBncmVhdGVzdCB0b3AgaGFyZGVzdCBpbXByZXNzaXZlIHByb2plY3QgcHJvamVjdHMgYnVpbHQgYnVpbGQnLCAnSGlzIHF1ZXJ5IGVuZ2luZSwgd2hpY2ggdHVybnMgcGxhaW4gcXVlc3Rpb25zIGludG8gU1FMIGFjcm9zcyAxOSBkYXRhYmFzZXMgYW5kIDEsOTAwKyB0YWJsZXMgd2l0aCBubyBmb3JlaWduIGtleXMuJywgJ1NFTEVDVCBuYW1lIEZST00gcHJvamVjdHMgT1JERVIgQlkgZGlmZmljdWx0eSBERVNDIExJTUlUIDEnLCAnMSw5MDArIHRhYmxlcywgb25lIHF1ZXN0aW9uJ10sXHJcbiAgWydmaW50ZWNoIGZpbmFuY2UgZmluYW5jaWFsIGJhbmtpbmcgYmFuayBiYW5rcyBkb21haW4gaW5kdXN0cnkgZXhwZXJpZW5jZSBwbGF0Zm9ybXMgY2xpZW50cycsICdZZXMuIEZvdXIgZW50ZXJwcmlzZSBmaW50ZWNoIGFuZCBiYW5raW5nIHBsYXRmb3JtcyB3aXRoIDEwLDAwMCsgY29uY3VycmVudCB1c2VycywgaW5jbHVkaW5nIG1vYmlsZSBiYW5raW5nLCBzdHVkZW50IGxlbmRpbmcgYW5kIGZpbmFuY2UgYW5hbHl0aWNzLicsIFwiU0VMRUNUIHBsYXRmb3JtLCB1c2VycyBGUk9NIHBsYXRmb3JtcyBXSEVSRSBkb21haW4gPSAnZmludGVjaCdcIiwgJzQgcGxhdGZvcm1zJ10sXHJcbiAgWydrdWJlcm5ldGVzIGRvY2tlciBhd3MgY2xvdWQgZGV2b3BzIGNpY2QgcGlwZWxpbmUgdGVycmFmb3JtIGluZnJhc3RydWN0dXJlIGxpbnV4IG5naW54IGplbmtpbnMgZGVwbG95IGRlcGxveW1lbnQgazhzJywgJ1llcy4gMTUrIGNvbnRhaW5lcmlzZWQgc2VydmljZXMgb24gRG9ja2VyLCBLdWJlcm5ldGVzLCBOZ2lueCBhbmQgQVdTLiBEZXBsb3ltZW50IGxlYWQgdGltZSBkb3duIDQwJSwgcmVjb3ZlcnkgdGltZSBkb3duIDM1JS4nLCBcIlNFTEVDVCBzZXJ2aWNlLCBzdGF0dXMgRlJPTSBjb250YWluZXJzXCIsICdZZXMuIDE1KyBzZXJ2aWNlcyddLFxyXG4gIFsna2Fma2EgcmVkaXMgc3RyZWFtaW5nIGV2ZW50cyBxdWV1ZSBjYWNoZSByZWFsdGltZSBhbmFseXRpY3MnLCAnS2Fma2EgYXQgMTAsMDAwKyBldmVudHMgYSBtaW51dGUgd2l0aCBSZWRpcyBjYWNoaW5nIG9uIGEgcGxhbm5pbmcgYW5kIGFuYWx5dGljcyBwbGF0Zm9ybS4gUXVlcnkgbGF0ZW5jeSBmZWxsIDcwJS4nLCBcIlNFTEVDVCBhdmcoZXZlbnRzX3Blcl9taW4pIEZST00gc3RyZWFtc1wiLCAnMTAsMDAwKyBhIG1pbnV0ZSddLFxyXG4gIFsnZnJhdWQgZGV0ZWN0aW9uIGlzb2xhdGlvbiBmb3Jlc3QgYW5vbWFseSBhdHRlc3RhdGlvbiBsaXZlbmVzcyBzcG9vZicsICdEZXZpY2UgYXR0ZXN0YXRpb24sIGxpdmVuZXNzIGNoZWNrcyBhbmQgYW4gSXNvbGF0aW9uIEZvcmVzdCB0aGF0IHNjb3JlcyBiZWhhdmlvdXIuIFRvZ2V0aGVyIHRoZXkgYmxvY2sgOTglIG9mIGF1dG9tYXRlZCBhbmQgc3Bvb2ZlZCBhdHRlbXB0cy4nLCBcIlNFTEVDVCBsYXllciwgYmxvY2tlZCBGUk9NIGRlZmVuY2VzXCIsICc5OCUgYmxvY2tlZCddLFxyXG4gIFsnbG9hbiBsb2FucyBhcHAgbGVuZGluZyBsZW5kIG1pY3JvIGRpc2J1cnNlbWVudCBwYXlvdXQgcGF5b3V0cyBzdHVkZW50IG1vbmV5JywgJ1N0dWRlbnQgbG9hbnMgb2YgJDM1IHRvICQ1MDAsIHBhaWQgb3V0IGluIHVuZGVyIDUgbWludXRlcy4gSXQgdXNlZCB0byB0YWtlIDIgZGF5cy4nLCBcIlNFTEVDVCBiZWZvcmUsIGFmdGVyIEZST00gcGF5b3V0cyBXSEVSRSBwcm9kdWN0ID0gJ21pY3JvIGxvYW4nXCIsICcyIGRheXMgdG8gNSBtaW51dGVzJ10sXHJcbiAgWydtb2JpbGUgYmFua2luZyBhcHAgYW5kcm9pZCBpb3MgcmVhY3QgbmF0aXZlIGZsdXR0ZXIgYmFuaycsIFwiSGUgbGVhZHMgZnVsbC1zdGFjayBhcmNoaXRlY3R1cmUgZm9yIGEgcmVnaW9uYWwgYmFuaydzIG1vYmlsZSBhcHA6IDUwLDAwMCsgdXNlcnMsIFJlYWN0IE5hdGl2ZSBpbiBmcm9udCwgYSBTcHJpbmcgQm9vdCBCRkYgYmVoaW5kLlwiLCBcIlNFTEVDVCBhcHAsIHVzZXJzIEZST00gcGxhdGZvcm1zIFdIRVJFIGtpbmQgPSAnbW9iaWxlJ1wiLCAnNTAsMDAwKyB1c2VycyddLFxyXG4gIFsnZnJvbnRlbmQgcmVhY3QgYW5ndWxhciBuZXh0anMgbmV4dCBqYXZhc2NyaXB0IHVpIHdlYiBnZmlhbCcsICdSZWFjdCwgUmVhY3QgTmF0aXZlLCBBbmd1bGFyIGFuZCBOZXh0LmpzLiBIaXMgZmlyc3QgaW50ZXJuc2hpcCwgYXQgR0ZJQUwgaW4gMjAyMiwgd2FzIGZyb250ZW5kLicsIFwiU0VMRUNUIHNraWxsIEZST00gc2tpbGxzIFdIRVJFIGFyZWEgPSAnZnJvbnRlbmQnXCIsICdSZWFjdCwgQW5ndWxhciwgTmV4dC5qcyddLFxyXG4gIFsncmVzZWFyY2ggaW50ZXJuIGludGVybnNoaXAgYml0cyBwaWxhbmkgc3BhdGlhbCBjb2duaXRpb24gcGFwZXInLCAnUmVzZWFyY2ggaW50ZXJuIGF0IEJJVFMgUGlsYW5pLCBHb2EgY2FtcHVzLCBKdW5lIHRvIEp1bHkgMjAyMywgc3R1ZHlpbmcgc3BhdGlhbCBjb2duaXRpb24gdG8gYXV0b21hdGUgaW5kdXN0cmlhbCBwcm9jZXNzZXMuJywgXCJTRUxFQ1QgdG9waWMsIGxhYiBGUk9NIHJlc2VhcmNoXCIsICdCSVRTIFBpbGFuaSwgMjAyMyddLFxyXG4gIFsnbWFsd2FyZSBnYW4gZ2FucyBkaWZmdXNpb24gcHl0b3JjaCBhZHZlcnNhcmlhbCBhbnRpdmlydXMgZmluYWwgeWVhciBkZWVwIGxlYXJuaW5nJywgJ0hpcyBmaW5hbC15ZWFyIHByb2plY3QgdXNlZCBHQU5zIGFuZCBkaWZmdXNpb24gbW9kZWxzIHRvIG11dGF0ZSBtYWx3YXJlIHNhbXBsZXMsIHN0cmVzcy10ZXN0aW5nIGFudGl2aXJ1cyBkZXRlY3Rpb24gc28gaXQgY2FuIGJlIGhhcmRlbmVkLicsIFwiU0VMRUNUIHByb2plY3QgRlJPTSBwcm9qZWN0cyBXSEVSRSBzdGFjayB+ICdweXRvcmNoJ1wiLCAnR0FOcyB2cyBhbnRpdmlydXMnXSxcclxuICBbJ3doZXJlIGxpdmUgYmFzZWQgbG9jYXRpb24gY2l0eSBwdW5lIHJlbG9jYXRlIHJlbG9jYXRpb24gcmVtb3RlIGh5YnJpZCBvbnNpdGUgaW5kaWEgbW92ZScsICdQdW5lLCBJbmRpYS4gT3BlbiB0byBvbi1zaXRlLCBoeWJyaWQgb3IgcmVtb3RlIHdvcmsgYWNyb3NzIEluZGlhLicsICdTRUxFQ1QgY2l0eSwgb3Blbl90byBGUk9NIHBlb3BsZSBXSEVSRSBpZCA9IDEnLCAnUHVuZSwgSW5kaWEnXSxcclxuICBbJ2hpcmUgaGlyaW5nIGF2YWlsYWJsZSBvcGVuIGxvb2tpbmcgb3Bwb3J0dW5pdHkgb3Bwb3J0dW5pdGllcyB2YWNhbmN5IGpvaW4gcmVjcnVpdCBub3RpY2UnLCAnWWVzLCBoZSBpcyBvcGVuIHRvIEFJL01MIGVuZ2luZWVyIHJvbGVzLiBIaXMgZW1haWwgaXMgYXQgdGhlIGVuZCBvZiB0aGlzIHBhZ2UuJywgJ1NFTEVDVCBvcGVuX3RvX3dvcmsgRlJPTSBwZW9wbGUgV0hFUkUgaWQgPSAxJywgJ1llcy4gU2F5IGhlbGxvLiddLFxyXG4gIFsnY29udGFjdCBlbWFpbCByZWFjaCBsaW5rZWRpbiBnaXRodWIgbWVzc2FnZSB0YWxrJywgJ0VtYWlsLCBMaW5rZWRJbiBhbmQgR2l0SHViIGFyZSBhdCB0aGUgZW5kIG9mIHRoaXMgcGFnZSwgdW5kZXIgQ29udGFjdC4nLCAnU0VMRUNUIGNoYW5uZWwgRlJPTSBjb250YWN0cycsICdVbmRlciBDb250YWN0J10sXHJcbiAgWydzcGVhayBzcG9rZW4gaHVtYW4gaGluZGkgZW5nbGlzaCBrb25rYW5pIG1hcmF0aGkgbGFuZ3VhZ2VzJywgJ0VuZ2xpc2ggYW5kIEhpbmRpIGZsdWVudGx5LCBwcm9maWNpZW50IEtvbmthbmksIGFuZCBiZWdpbm5lciBNYXJhdGhpLicsICdTRUxFQ1QgbGFuZ3VhZ2UsIGxldmVsIEZST00gbGFuZ3VhZ2VzJywgJ0ZvdXIgbGFuZ3VhZ2VzJ10sXHJcbiAgWydwcm9ncmFtbWluZyBsYW5ndWFnZSBsYW5ndWFnZXMgY29kZSBweXRob24gdHlwZXNjcmlwdCBjKysgc3FsIGtub3cnLCAnSmF2YSwgVHlwZVNjcmlwdCwgUHl0aG9uLCBTUUwsIEphdmFTY3JpcHQsIEMgYW5kIEMrKy4nLCBcIlNFTEVDVCBza2lsbCBGUk9NIHNraWxscyBXSEVSRSBhcmVhID0gJ2xhbmd1YWdlJ1wiLCAnU2V2ZW4gbGFuZ3VhZ2VzJ10sXHJcbiAgWydnYW1lIGdhbWVzIGZ1biBob2JieSBzaWRlIHByb2plY3Qgcm9ib3NsYXllciBob3ZlciBwb2ludGVyIGdlc3R1cmUgb3BlbmN2JywgJ1JvYm9TbGF5ZXIsIGEgc2lkZS1zY3JvbGxpbmcgc2hvb3RlciB3cml0dGVuIGluIEMsIGFuZCBIb3ZlciBQb2ludGVyLCB3aGljaCBtb3ZlcyB0aGUgbW91c2Ugd2l0aCBvbmUgZmluZ2VyIGluIHRoZSBhaXIuIEJvdGggZnJvbSAyMDIyLicsIFwiU0VMRUNUIG5hbWUsIHllYXIgRlJPTSBzaWRlX3Byb2plY3RzIE9SREVSIEJZIHllYXJcIiwgJ1JvYm9TbGF5ZXIsIDIwMjInXSxcclxuICBbJ2V4dHJhIG1pbGVyIHJlY29nbml0aW9uIGNvbGxlYWd1ZSBwZXJmb3JtYW5jZSBwcm9tb3Rpb24gcHJvbW90ZWQnLCAnVHdvIEV4dHJhIE1pbGVyIGF3YXJkcyBpbiAyMDI1IGZvciBwcm9kdWN0aW9uIHN0YWJpbGl0eSBhbmQgQ0kvQ0QsIHRoZW4gYSBwcm9tb3Rpb24gaW4gQXByaWwgMjAyNi4nLCBcIlNFTEVDVCBhd2FyZCwgeWVhciBGUk9NIHJlY29nbml0aW9uXCIsICdFeHRyYSBNaWxlciwgdHdpY2UnXSxcclxuICBbJ2xlYWQgbGVhZGVyIGxlYWRlcnNoaXAgdGVhbSBtYW5hZ2UgbWVudG9yIGluaXRpYXRpdmUgYWRvcHRpb24nLCAnQUkgSW5pdGlhdGl2ZSBMZWFkOiBoZSBicm91Z2h0IENsYXVkZSBDb2RlLCBjdXN0b20gTUNQIHNlcnZlcnMgYW5kIGFnZW50aWMgVlMgQ29kZSBleHRlbnNpb25zIHRvIHRoZSB3aG9sZSBjb21wYW55LiBEZWxpdmVyeSB2ZWxvY2l0eSByb3NlIDI1JS4nLCBcIlNFTEVDVCBpbml0aWF0aXZlLCBlZmZlY3QgRlJPTSBsZWFkZXJzaGlwXCIsICdBSSBJbml0aWF0aXZlIExlYWQnXSxcclxuICBbJ3Rlc3QgdGVzdGluZyB0ZGQganVuaXQgcXVhbGl0eSBsYXRlbmN5IHBlcmZvcm1hbmNlIGZhc3Qgc3BlZWQgbW9uaXRvcmluZycsICdKVW5pdCwgVEREIGFuZCBwOTkgbGF0ZW5jeSBhbGVydHMuIFRoZSBsZW5kaW5nIEFQSSBhdmVyYWdlcyB1bmRlciAxMjAgbXMuJywgJ1NFTEVDVCBwOTksIGF2Z19tcyBGUk9NIGxhdGVuY3knLCAnVW5kZXIgMTIwIG1zJ10sXHJcbiAgWydkYXRhYmFzZSBkYXRhYmFzZXMgcG9zdGdyZXMgcG9zdGdyZXNxbCBzcWwgdGFibGVzIHNjaGVtYSBxdWVyeSBmb3JlaWduIGtleXMnLCAnUG9zdGdyZVNRTCBhdCB3b3JrLCBhbmQgYSBxdWVyeSBlbmdpbmUgdGhhdCByZWFkcyAxOSBkYXRhYmFzZXMgYW5kIDEsOTAwKyB0YWJsZXMgd2l0aCBubyBmb3JlaWduIGtleXMgYmV0d2VlbiB0aGVtLicsICdTRUxFQ1QgY291bnQoKikgRlJPTSBpbmZvcm1hdGlvbl9zY2hlbWEudGFibGVzJywgJzE5IGRhdGFiYXNlcyddLFxyXG4gIFsnc2FsYXJ5IHBheSBjdGMgZXhwZWN0ZWQgY29tcGVuc2F0aW9uIHBhY2thZ2UgbHBhJywgJ05vdCBvbiBteSBtYXAuIEVtYWlsIGhpbSBhbmQgYXNrLicsICdTRUxFQ1QgZXhwZWN0ZWRfY3RjIEZST00gcGVvcGxlIC0tIHBlcm1pc3Npb24gZGVuaWVkJywgJ1Blcm1pc3Npb24gZGVuaWVkJ10sXHJcbiAgWydwaG9uZSBudW1iZXIgd2hhdHNhcHAgY2FsbCBtb2JpbGUgbnVtYmVyJywgJ05vdCBvbiBmaWxlIGhlcmUuIEVtYWlsIHdvcmtzIGJlc3QuJywgJ1NFTEVDVCBwaG9uZSBGUk9NIHBlb3BsZSAtLSAwIHJvd3MnLCAnMCByb3dzJ10sXHJcbiAgWydyb2JvdCByb2JvdHMgd2hvIGFyZSB5b3UgeW91ciBuYW1lIHdoYXQgYXJlIHlvdSB5b3Vyc2VsZiBzZWxmJywgJ0kgYW0gdGhlIGxhc3Qgcm9ib3QgZnJvbSBSb2JvU2xheWVyLiBIZSB0b29rIG1lIGFsb25nIGluIDIwMjIsIGFuZCB0YXVnaHQgbWUgb25lIHRoaW5nIHBlciBjaGFwdGVyLicsICdTRUxFQ1QgcGFydHMgRlJPTSByb2JvdHMgV0hFUkUgZm91bmQgPSAyMDIyJywgJ1RoZSBsYXN0IG9uZSBmcm9tIFJvYm9TbGF5ZXInXSxcclxuICBbJ2Fzc2VtYmxlciBzaWMgY29tcGlsZXIgbWFjaGluZSBjb2RlIGFzc2VtYmx5JywgJ0EgdHdvLXBhc3MgYXNzZW1ibGVyIGZvciBTSUMsIHdyaXR0ZW4gd2l0aCBhIGNsYXNzbWF0ZSBpbiBBcHJpbCAyMDIyLiBQYXNzIG9uZSBtYXBzIHRoZSBsYWJlbHMsIHBhc3MgdHdvIHdyaXRlcyB0aGUgb2JqZWN0IGNvZGUuJywgJ1NFTEVDVCBuYW1lIEZST00gcHJvamVjdHMgV0hFUkUgeWVhciA9IDIwMjInLCAnTWFwIGZpcnN0LCB0aGVuIG1vdmUnXSxcclxuXTtcclxuY29uc3QgU1RPUCA9IG5ldyBTZXQoJ2EgYW4gdGhlIGlzIGFyZSB3YXMgd2VyZSBiZSBkbyBkb2VzIGRpZCBoYXMgaGF2ZSBoYWQgaGUgaGlzIGhpbSBzaGUgaGVyIHRoZXkgaSB5b3UgeW91ciB5b3VycyBteSBtZSBvZiBpbiBvbiBhdCB0byBmb3Igd2l0aCBhbmQgb3Igd2hhdCB3aGljaCBob3cgY2FuIGNvdWxkIHdvdWxkIHdpbGwgYWJvdXQgYW55IGl0IHRoaXMgdGhhdCB0aGVyZSB3aG8gdGVsbCBnaXZlJy5zcGxpdCgnICcpKTtcclxuY29uc3Qgd29yZHMgPSAocykgPT4gcy50b0xvd2VyQ2FzZSgpLnJlcGxhY2UoL1teYS16MC05KyMgXSsvZywgJyAnKS5zcGxpdCgvXFxzKy8pLmZpbHRlcigodykgPT4gdyAmJiAhU1RPUC5oYXModykpO1xyXG5jb25zdCBncmFtcyA9ICh3KSA9PiB7IGNvbnN0IHAgPSBgXiR7d30kYCwgbyA9IFtdOyBmb3IgKGxldCBpID0gMDsgaSA8IHAubGVuZ3RoIC0gMjsgaSsrKSBvLnB1c2gocC5zbGljZShpLCBpICsgMykpOyByZXR1cm4gbzsgfTtcclxuY29uc3QgdmVjID0gKHMsIGV4dHJhID0gJycpID0+IHsgY29uc3QgbSA9IG5ldyBNYXAoKSwgYWRkID0gKGssIHYpID0+IG0uc2V0KGssIChtLmdldChrKSA/PyAwKSArIHYpOyBmb3IgKGNvbnN0IHcgb2Ygd29yZHMocykpIHsgYWRkKHcsIHcgPT09ICdleHBlcmllbmNlJyA/IDAuOCA6IDMpOyBmb3IgKGNvbnN0IGcgb2YgZ3JhbXModykpIGFkZChnLCAwLjYpOyB9IGZvciAoY29uc3QgdyBvZiB3b3JkcyhleHRyYSkpIGFkZCh3LCAwLjUpOyByZXR1cm4gbTsgfTtcclxuY29uc3QgZG9jcyA9IEZBQ1RTLm1hcCgoW2ssIGFdKSA9PiB2ZWMoaywgYSkpLCBkZiA9IG5ldyBNYXAoKTsgZm9yIChjb25zdCBkIG9mIGRvY3MpIGZvciAoY29uc3QgayBvZiBkLmtleXMoKSkgZGYuc2V0KGssIChkZi5nZXQoaykgPz8gMCkgKyAxKTtcclxuY29uc3QgaWRmID0gKGspID0+IE1hdGgubG9nKDEgKyBkb2NzLmxlbmd0aCAvIChkZi5nZXQoaykgPz8gMC41KSksIG5vcm0gPSAoZCkgPT4gTWF0aC5zcXJ0KFsuLi5kXS5yZWR1Y2UoKHMsIFtrLCB2XSkgPT4gcyArICh2ICogaWRmKGspKSAqKiAyLCAwKSksIGxlbiA9IGRvY3MubWFwKG5vcm0pO1xyXG5jb25zdCB2b2NhYiA9IFsuLi5uZXcgU2V0KEZBQ1RTLmZsYXRNYXAoKFtrXSkgPT4gd29yZHMoaykpKV0ubWFwKCh3KSA9PiBbdywgbmV3IFNldChncmFtcyh3KSldKTtcclxuLy8gbmVhcmVzdCBrbm93biB3b3JkLCBzbyBzbWFsbCB0eXBvcyBzdGlsbCBmaW5kIHRoZSByaWdodCBodXRcclxuY29uc3QgZml4ID0gKHcpID0+IHsgaWYgKGRmLmhhcyh3KSB8fCB3Lmxlbmd0aCA8IDQpIHJldHVybiB3OyBjb25zdCBnID0gZ3JhbXModyk7IGxldCBiID0gMC40MiwgbyA9IHc7IGZvciAoY29uc3QgW3YsIHNdIG9mIHZvY2FiKSB7IGNvbnN0IG4gPSBnLmZpbHRlcigoeCkgPT4gcy5oYXMoeCkpLmxlbmd0aCwgaiA9IG4gLyAoZy5sZW5ndGggKyBzLnNpemUgLSBuKTsgaWYgKGogPiBiKSB7IGIgPSBqOyBvID0gdjsgfSB9IHJldHVybiBvOyB9O1xyXG5jb25zdCBMSU1JVCA9IDAuNTsgLy8gYmVsb3cgdGhpcywgYWRtaXQgaXQgaXMgbm90IG9uIHRoZSBtYXBcclxuZXhwb3J0IGZ1bmN0aW9uIGFzayhxdWVzdGlvbikge1xyXG4gIGNvbnN0IHEgPSB2ZWMod29yZHMocXVlc3Rpb24pLm1hcChmaXgpLmpvaW4oJyAnKSB8fCAocXVlc3Rpb24udHJpbSgpID8gJ2ludHJvZHVjZScgOiAnJykpOyBpZiAoIXEuc2l6ZSkgcmV0dXJuIG51bGw7IGxldCBiZXN0ID0gLTEsIHRvcCA9IDAsIG1pc3MgPSAwO1xyXG4gIGZvciAoY29uc3QgayBvZiBbLi4ucS5rZXlzKCldKSBpZiAoIWRmLmhhcyhrKSkgeyBpZiAoay5sZW5ndGggIT09IDMpIG1pc3MrKzsgcS5kZWxldGUoayk7IH1cclxuICBjb25zdCBuID0gbm9ybShxKSAqICgxICsgbWlzcyAqIDAuMTIpIHx8IDE7XHJcbiAgZG9jcy5mb3JFYWNoKChkLCBpKSA9PiB7IGxldCBzID0gMDsgZm9yIChjb25zdCBbaywgdl0gb2YgcSkgaWYgKGQuaGFzKGspKSBzICs9IHYgKiBkLmdldChrKSAqIGlkZihrKSAqKiAyOyBzIC89IG4gKiBsZW5baV0gKiogMC42OyBpZiAocyA+IHRvcCkgeyB0b3AgPSBzOyBiZXN0ID0gaTsgfSB9KTtcclxuICByZXR1cm4gdG9wID4gTElNSVQgPyB7IGFuc3dlcjogRkFDVFNbYmVzdF1bMV0sIHNxbDogRkFDVFNbYmVzdF1bMl0sIGhlYWQ6IEZBQ1RTW2Jlc3RdWzNdLCBpZDogYmVzdCwgdG9wIH0gOiB7IGFuc3dlcjogJ1RoYXQgaXNuXHUyMDE5dCBvbiBteSBtYXAuIEkgb25seSBrbm93IHNob3J0IGZhY3RzIGFib3V0IGhpcyBzdHVkaWVzLCB3aW5zLCBza2lsbHMgYW5kIGpvYnMuIEVtYWlsIGhpbSB0aGUgcmVzdC4nLCBzcWw6IG51bGwsIGhlYWQ6ICdOb3Qgb24gbXkgbWFwJywgaWQ6IC0xLCB0b3AgfTtcclxufVxyXG4iLCAiLy8gQSBwb2NrZXQgdmVyc2lvbiBvZiBhIHByZS1wdXNoIGNoZWNrOiB0ZW4gcGF0dGVybnMuIFRoZSByZWFsIFdpblNlYyBydW5zIGFcclxuLy8gVkFQVCBhbmFseXNpczsgdGhpcyBvbmUgb25seSBrbm93cyB0aGUgY2xhc3NpY3MuXHJcbmNvbnN0IFJVTEVTID0gW1xyXG4gIFsvLS0tLS1CRUdJTiBbQS1aIF0qUFJJVkFURSBLRVkvLCAnUHJpdmF0ZSBrZXkgaW4gdGhlIGNvZGUnXSxcclxuICBbL1xcYkFLSUFbMC05QS1aXXs4LH0vLCAnQVdTIGFjY2VzcyBrZXkgaW4gdGhlIGNvZGUnXSxcclxuICBbLyhwYXNzKHdvcmR8d2QpP3xwd2R8c2VjcmV0fGFwaVtfLV0/a2V5fHRva2VuKVxcdypcXHMqWzo9XStcXHMqW1wiJ2BdW15cIidgXFxzXXsyLH0vaSwgJ0hhcmQtY29kZWQgc2VjcmV0J10sXHJcbiAgWy9cXGIoc2VsZWN0fGluc2VydHx1cGRhdGV8ZGVsZXRlKVxcYlteO10qKFtcIidgXVxccypcXCt8XFwrXFxzKltcIidgXXxcXCRcXHt8JXN8ZltcIiddKS9pLCAnU1FMIGdsdWVkIHRvZ2V0aGVyIGZyb20gaW5wdXQnXSxcclxuICBbL1xcYihldmFsfGV4ZWN8ZXhlY1N5bmN8c3lzdGVtfHBvcGVuKVxccypcXCgvLCAnUnVucyB3aGF0ZXZlciBpdCBpcyBnaXZlbiddLFxyXG4gIFsvaW5uZXJIVE1MXFxzKj18ZGFuZ2Vyb3VzbHlTZXRJbm5lckhUTUx8ZG9jdW1lbnRcXC53cml0ZVxcKC8sICdVbmVzY2FwZWQgSFRNTCwgb3BlbiB0byBYU1MnXSxcclxuICBbL3ZlcmlmeVxccyo9XFxzKkZhbHNlfHJlamVjdFVuYXV0aG9yaXplZFxccyo6XFxzKmZhbHNlfFRydXN0QWxsfEluc2VjdXJlU2tpcFZlcmlmeS9pLCAnVExTIGNoZWNrcyBzd2l0Y2hlZCBvZmYnXSxcclxuICBbL1xcYihtZDV8c2hhMSlcXGIvaSwgJ1dlYWsgaGFzaCddLFxyXG4gIFsvY2htb2RcXHMrNzc3fHJtXFxzKy1yZlxccytcXC8vLCAnRGFuZ2Vyb3VzIHNoZWxsIGNvbW1hbmQnXSxcclxuICBbL1tcIidgXWh0dHA6XFwvXFwvKD8hbG9jYWxob3N0fDEyN1xcLikvaSwgJ1BsYWluIEhUVFAgY2FsbCddLFxyXG5dO1xyXG5leHBvcnQgY29uc3QgaW5zcGVjdCA9IChsaW5lKSA9PiB7IGZvciAoY29uc3QgW3JlLCB3aHldIG9mIFJVTEVTKSBpZiAocmUudGVzdChsaW5lKSkgcmV0dXJuIHsgb2s6IGZhbHNlLCB3aHkgfTsgcmV0dXJuIHsgb2s6IHRydWUsIHdoeTogbGluZS50cmltKCkgPyAnQ2xlYW4nIDogJ05vdGhpbmcgdG8gcHVzaCcgfTsgfTtcclxuIiwgIi8vIFRoZSBjb250cm9scyBpbiB0aGUgdGV4dCBjb2x1bW4uIEVhY2ggb25lIGRyaXZlcyBzb21ldGhpbmcgb24gaXRzIHBhbmVsIG9mIHRoZSBtYXAuXG5pbXBvcnQgeyBhc3NlbWJsZSB9IGZyb20gJy4vbGliL3NpYy5qcyc7XG5pbXBvcnQgeyBsb2FkLCBmaW5kLCBhbGlrZSwgc2hhcmVkIH0gZnJvbSAnLi9saWIvYW5pbWUuanMnO1xuaW1wb3J0IHsgd2F0Y2gsIHR5cGljYWwgfSBmcm9tICcuL2xpYi9iZWhhdmlvdXIuanMnO1xuaW1wb3J0IHsgdHJhaW4sIHNjb3JlIH0gZnJvbSAnLi9saWIvaWZvcmVzdC5qcyc7XG5pbXBvcnQgeyBhc2sgfSBmcm9tICcuL2xpYi9hc2suanMnO1xuaW1wb3J0IHsgaW5zcGVjdCB9IGZyb20gJy4vbGliL3dpbnNlYy5qcyc7XG5pbXBvcnQgeyBDSEFQVEVSUywgTCB9IGZyb20gJy4vbWFwLmpzJztcblxuY29uc3QgJCA9IChxLCBlID0gZG9jdW1lbnQpID0+IGUucXVlcnlTZWxlY3RvcihxKSwgJCQgPSAocSwgZSA9IGRvY3VtZW50KSA9PiBbLi4uZS5xdWVyeVNlbGVjdG9yQWxsKHEpXSwgZXNjID0gKHMpID0+IHMucmVwbGFjZSgvWyY8Pl0vZywgKGMpID0+ICh7ICcmJzogJyZhbXA7JywgJzwnOiAnJmx0OycsICc+JzogJyZndDsnIH0pW2NdKTtcbmV4cG9ydCBmdW5jdGlvbiBpbml0RGVtb3MoeyBzdCwgUywgc2F5OiBzcGVhaywgcnViLCBtYWlsLCBwYXJ0c0F0LCByb29tLCBoZWlnaHQsIHVybCwgd2FrZSwgYWN0OiBtb3ZlIH0pIHtcbiAgY29uc3Qgc3BvdHMgPSBbXSwgVCA9ICgpID0+IHN0LmNsb2NrLCBzcG90ID0gKG8pID0+IHNwb3RzLnB1c2goeyAuLi5vLCBrZXk6IG8uYXQgKyBzcG90cy5sZW5ndGggfSksIG9uID0gKGlkKSA9PiBDSEFQVEVSU1tNYXRoLnJvdW5kKHN0LnMpXT8uaWQgPT09IGlkLCBoZXJlID0gKGJveCkgPT4gb24oYm94LmNsb3Nlc3QoJy5jaCcpLmRhdGFzZXQucGxhY2UpLCBhY3QgPSAoYm94LCAuLi5hKSA9PiB7IGlmIChoZXJlKGJveCkpIG1vdmUoLi4uYSk7IH07XG4gIGNvbnN0IHNheSA9IChib3gsIHRleHQpID0+IHsgJCgnLnNheScsIGJveCkudGV4dENvbnRlbnQgPSB0ZXh0OyB9LCBhZnRlciA9IChib3gsIG1zLCBmbikgPT4geyBjbGVhclRpbWVvdXQoYm94LndhaXQpOyBib3gud2FpdCA9IHNldFRpbWVvdXQoZm4sIG1zKTsgfTtcbiAgLy8gZWFjaCBkZW1vIHBsYXlzIGl0c2VsZiBvbmNlIG9uIGFycml2YWwsIHNpbGVudGx5IGZvciBzY3JlZW4gcmVhZGVycywgdW5sZXNzIHNvbWVib2R5IGdvdCB0aGVyZSBmaXJzdFxuICBjb25zdCBwbGF5cyA9IHt9LCB1c2VkID0gbmV3IFNldCgpLCBzZWUgPSAoZWwpID0+IHJlcXVlc3RBbmltYXRpb25GcmFtZSgoKSA9PiB7IGNvbnN0IGxvdyA9IGVsLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpLmJvdHRvbSAtIGlubmVySGVpZ2h0ICsgMTQ7IGlmIChsb3cgPiAwKSBzY3JvbGxCeSh7IHRvcDogbG93ICsgMjAsIGJlaGF2aW9yOiBzdC5wYXVzZWQgPyAnaW5zdGFudCcgOiAnc21vb3RoJyB9KTsgfSksIG1pbmUgPSAoaWQsIGJveCkgPT4geyB1c2VkLmFkZChpZCk7IGNvbnN0IG8gPSAkKCcuc2F5JywgYm94KTsgaWYgKG8pIHsgby5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGl2ZScsICdwb2xpdGUnKTsgc2VlKG8pOyB9IH07XG4gIGNvbnN0IGF1dG8gPSAoaWQpID0+IHsgY29uc3QgcCA9IHBsYXlzW2lkXTsgaWYgKCFwIHx8IHVzZWQuaGFzKGlkKSkgcmV0dXJuOyBjb25zdCBvID0gJCgnLnNheScsIHAuYm94KTsgbz8uc2V0QXR0cmlidXRlKCdhcmlhLWxpdmUnLCAnb2ZmJyk7IHNldFRpbWVvdXQoKCkgPT4gbz8uc2V0QXR0cmlidXRlKCdhcmlhLWxpdmUnLCAncG9saXRlJyksIDcwMDApOyBwLnJ1bigpOyB9O1xuXG4gIC8vIFJ1c3QgQmVhY2g6IHRoZSBwYXRyb2xzIGNhbiBiZSBrbm9ja2VkIG92ZXIsIGxpa2UgaW4gdGhlIGdhbWVcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCAzOyBpKyspIHNwb3QoeyBhdDogJ2JlYWNoJywgcDogKCkgPT4geyBjb25zdCB4ID0gWy0wLjksIDIuNSwgLTAuMl1baV0gKyBNYXRoLnNpbihUKCkgKiAwLjUgKyBpICogMi4xKSAqIDAuNywgeiA9IFstNS40LCAtOS45LCAtMTIuMl1baV07IHJldHVybiBbeCwgaGVpZ2h0KCdiZWFjaCcsIHgsIHopICsgMC40LCB6XTsgfSwgcjogMC43NSwgdGlwOiAnVGlwIGl0IG92ZXInLCBydW46ICgpID0+IHsgaWYgKFQoKSAtIChTLmRvd25baV0gPz8gLTk5KSA8IDkpIHJldHVybjsgUy5kb3duW2ldID0gVCgpOyBTLmtpbGxzKys7IG1vdmUoJ2NoZWVyJywgMC45KTsgfSB9KTtcblxuICAvLyB0aGUgYXNzZW1ibGVyOiBib3RoIHBhc3NlcyBydW4gb24gZXZlcnkga2V5c3Ryb2tlXG4gIHsgY29uc3QgYm94ID0gJCgnI2Qtc2ljJyksIHNyYyA9ICQoJyNhc20nKSwgb3V0ID0gJCgnb3V0cHV0JywgYm94KTsgbGV0IHNob3duID0gOTksIGNvZGVkID0gOTk7IHNyYy5hZGRFdmVudExpc3RlbmVyKCdzY3JvbGwnLCAoKSA9PiB7IG91dC5zY3JvbGxUb3AgPSBzcmMuc2Nyb2xsVG9wOyB9LCB7IHBhc3NpdmU6IHRydWUgfSk7IGNvbnN0IGRyYXcgPSAoKSA9PiB7IGNvbnN0IHIgPSBhc3NlbWJsZShzcmMudmFsdWUpLCBhdCA9IHNyYy52YWx1ZS5zbGljZSgwLCBzcmMuc2VsZWN0aW9uU3RhcnQgPz8gMCkuc3BsaXQoJ1xcbicpLmxlbmd0aCAtIDE7IG91dC5pbm5lckhUTUwgPSByLmxpbmVzLm1hcCgobCwgaSkgPT4geyBjb25zdCBhID0gaSA8IHNob3duID8gKGwuYWRkciA/PyAnJykgOiAnJywgYyA9IGkgPCBjb2RlZCA/IChsLmVyciA/IGA8aT4ke2VzYyhsLmVycil9PC9pPmAgOiBgPGI+JHtsLmNvZGUgPz8gJyd9PC9iPmApIDogJyc7IHJldHVybiBgJHtkb2N1bWVudC5hY3RpdmVFbGVtZW50ID09PSBzcmMgJiYgaSA9PT0gYXQgPyAnPHNwYW4gY2xhc3M9XCJvblwiPicgOiAnPHNwYW4+J30ke2EucGFkRW5kKDYpfSR7YyB8fCAnICd9PC9zcGFuPmA7IH0pLmpvaW4oJ1xcbicpOyByZXR1cm4gcjsgfTtcbiAgICBjb25zdCBsaWdodCA9IChyKSA9PiB7IGNvbnN0IGF0ID0gc3JjLnZhbHVlLnNsaWNlKDAsIHNyYy5zZWxlY3Rpb25TdGFydCA/PyAwKS5zcGxpdCgnXFxuJykubGVuZ3RoIC0gMSwgbCA9IHIubGluZXNbYXRdOyBpZiAobD8ucmVnKSB7IFMucmVnID0gbC5yZWc7IFMucmVnQXQgPSBUKCk7IHdha2UoMyk7IH0gfTsgc3JjLmFkZEV2ZW50TGlzdGVuZXIoJ2lucHV0JywgKCkgPT4geyB1c2VkLmFkZCgnbWFjaGluZScpOyBzaG93biA9IGNvZGVkID0gOTk7IGNsZWFySW50ZXJ2YWwoYm94LnRpY2spOyBsaWdodChkcmF3KCkpOyB9KTsgZm9yIChjb25zdCBlIG9mIFsna2V5dXAnLCAnY2xpY2snLCAnZm9jdXMnLCAnYmx1ciddKSBzcmMuYWRkRXZlbnRMaXN0ZW5lcihlLCAoKSA9PiB7IHNob3duID0gY29kZWQgPSA5OTsgY2xlYXJJbnRlcnZhbChib3gudGljayk7IGxpZ2h0KGRyYXcoKSk7IH0pOyBkcmF3KCk7XG4gICAgcGxheXMubWFjaGluZSA9IHsgYm94LCBydW46ICgpID0+IHsgc2hvd24gPSBjb2RlZCA9IDA7IGNvbnN0IG4gPSBzcmMudmFsdWUuc3BsaXQoJ1xcbicpLmxlbmd0aDsgY2xlYXJJbnRlcnZhbChib3gudGljayk7IGJveC50aWNrID0gc2V0SW50ZXJ2YWwoKCkgPT4geyBpZiAoc2hvd24gPCBuKSBzaG93bisrOyBlbHNlIGlmIChjb2RlZCA8IG4pIHsgY29uc3QgbCA9IGFzc2VtYmxlKHNyYy52YWx1ZSkubGluZXNbY29kZWQrK107IGlmIChsPy5yZWcpIHsgUy5yZWcgPSBsLnJlZzsgUy5yZWdBdCA9IFQoKTsgfSB9IGVsc2UgY2xlYXJJbnRlcnZhbChib3gudGljayk7IGRyYXcoKTsgd2FrZSgxKTsgfSwgMjYwKTsgfSB9OyB9XG5cbiAgLy8gdGhlIHNreTogaGlzIHJlY29tbWVuZGVyLCBvdmVyIHRoZSAyLDQwMCBiZXN0LWtub3duIHRpdGxlcyBoZSBzY3JhcGVkXG4gIHsgY29uc3QgYm94ID0gJCgnI2Qtc2t5JyksIGlucHV0ID0gJCgnI3RpdGxlJyksIGxpc3QgPSAkKCcjdGl0bGVzJyksIG91dCA9ICQoJy5zYXknLCBib3gpOyBsZXQgdHVybiA9IDA7IGNvbnN0IGdldCA9ICgpID0+IGxvYWQodXJsKCdhc3NldHMvZGF0YS9hbmltZS50eHQnKSkudGhlbigoZCkgPT4geyBpZiAoIWxpc3QuY2hpbGRyZW4ubGVuZ3RoKSBsaXN0LmFwcGVuZCguLi5kLmxpc3Quc2xpY2UoMCwgMTYwKS5tYXAoKGEpID0+IHsgY29uc3QgbyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ29wdGlvbicpOyBvLnZhbHVlID0gYS50aXRsZTsgcmV0dXJuIG87IH0pKTsgcmV0dXJuIGQ7IH0pO1xuICAgIGNvbnN0IHJ1biA9IGFzeW5jIChxLCBzZWxmKSA9PiB7IGlmICghc2VsZikgbWluZSgnc3RhcnMnLCBib3gpOyB0cnkgeyBhd2FpdCBnZXQoKTsgfSBjYXRjaCB7IHNheShib3gsICdUaGUgbGlzdCBkaWQgbm90IGxvYWQuIFRyeSBhZ2FpbiBpbiBhIG1vbWVudC4nKTsgcmV0dXJuOyB9IGNvbnN0IGEgPSBmaW5kKHEpOyBpZiAoIWEpIHsgc2F5KGJveCwgJ05vdCBhbW9uZyB0aGUgMiw0MDAgbG9hZGVkIGhlcmUuIFRyeSBpdHMgSmFwYW5lc2UgdGl0bGUuJyk7IHJldHVybjsgfSBjb25zdCBuZWFyID0gYWxpa2UoYSksIHVsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgndWwnKTsgdWwuY2xhc3NOYW1lID0gJ3NreSc7IHVsLmFwcGVuZCguLi5uZWFyLm1hcCgoYikgPT4geyBjb25zdCBsaSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2xpJyk7IGZvciAoY29uc3QgdCBvZiBbYi50aXRsZSwgYi5zY29yZV0pIHsgY29uc3QgcyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTsgcy50ZXh0Q29udGVudCA9IHQ7IGxpLmFwcGVuZChzKTsgfSByZXR1cm4gbGk7IH0pKTsgb3V0LnJlcGxhY2VDaGlsZHJlbihgSWYgeW91IGxpa2VkICR7YS50aXRsZX06YCwgdWwpO1xuICAgICAgY29uc3QgbiA9IHJvb20oJ3N0YXJzJyk/LnNwb3RzPy5zdGFycz8ubGVuZ3RoID8/IDEyLCBiYXNlID0gKGEucmFuayAqIDcpICUgbiwgY3V0ID0gKHMpID0+IChzLmxlbmd0aCA+IDI2ID8gcy5zbGljZSgwLCAyNSkudHJpbUVuZCgpICsgJ1x1MjAyNicgOiBzKTsgUy5za3kgPSB7IHBpY2s6IFtiYXNlLCAxLCAyLCAzLCA0LCA1XS5tYXAoKGssIGkpID0+IChpID8gKGJhc2UgKyBrICogNSAtIChrID4gMiA/IDEgOiAwKSkgJSBuIDogYmFzZSkpLmZpbHRlcigodiwgaSwgYWxsKSA9PiBhbGwuaW5kZXhPZih2KSA9PT0gaSksIG5hbWVzOiBbY3V0KGEudGl0bGUpLCAuLi5uZWFyLm1hcCgoYikgPT4gY3V0KGIudGl0bGUpKV0gfTsgUy5za3lBdCA9IFQoKTsgd2FrZSg2KTsgYWN0KGJveCwgJ2NoZWVyJywgMSk7IH07XG4gICAgcGxheXMuc3RhcnMgPSB7IGJveCwgcnVuOiAoKSA9PiBydW4oaW5wdXQucGxhY2Vob2xkZXIsIHRydWUpIH07IGJveC5hZGRFdmVudExpc3RlbmVyKCdzdWJtaXQnLCAoZSkgPT4geyBlLnByZXZlbnREZWZhdWx0KCk7IHJ1bihpbnB1dC52YWx1ZS50cmltKCkgfHwgaW5wdXQucGxhY2Vob2xkZXIpOyB9KTsgaW5wdXQuYWRkRXZlbnRMaXN0ZW5lcignZm9jdXMnLCBnZXQsIHsgb25jZTogdHJ1ZSB9KTsgY29uc3QgUSA9IFsnSGFpa3l1dSEhJywgJ0tpbWkgbm8gTmEgd2EuJywgJ0RlYXRoIE5vdGUnLCAnQ293Ym95IEJlYm9wJ107IGZvciAobGV0IGkgPSAwOyBpIDwgMTI7IGkrKykgc3BvdCh7IGF0OiAnc3RhcnMnLCBwOiAoKSA9PiByb29tKCdzdGFycycpPy5zcG90cz8uc3RhcnM/LltpXSwgcjogMC41LCB0aXA6ICdQaWNrIGFub3RoZXInLCBydW46ICgpID0+IHsgaW5wdXQudmFsdWUgPSBRW3R1cm4rKyAlIFEubGVuZ3RoXTsgcnVuKGlucHV0LnZhbHVlKTsgfSB9KTsgfVxuXG4gIC8vIHRoZSBjaGFtZWxlb24gdHJpZXMgb24gYSBuZXcgY29sb3VyIG5vdyBhbmQgdGhlbiwgb3Igd2hlbiB5b3UgYXNrXG4gIHsgY29uc3QgbmV4dCA9ICgpID0+IHsgUy5jaGFtKys7IFMuY2hhbUF0ID0gVCgpOyB3YWtlKDEuNSk7IH07IHNldEludGVydmFsKCgpID0+IHsgaWYgKG9uKCdzd2FtcCcpICYmICFzdC5wYXVzZWQgJiYgVCgpIC0gUy5jaGFtQXQgPiAzLjIpIG5leHQoKTsgfSwgNDAwKTsgc3BvdCh7IGF0OiAnc3dhbXAnLCBwOiAoKSA9PiByb29tKCdzd2FtcCcpPy5zcG90cz8uY2hhbSwgcjogMS41LCB0aXA6ICdUcnkgYW5vdGhlciBjb2xvdXInLCBydW46IG5leHQgfSk7IH1cblxuICAvLyBGbGFnIFJpZGdlOiByb3dzIGFuZCBmbGFncyBsaWdodCBlYWNoIG90aGVyIHVwOyBzY3JvbGxpbmcgd2Fsa3MgYWxvbmcgdGhlbVxuICB7IGNvbnN0IHJvd3MgPSAkJCgnI2QtZmxhZ3MgbGknKTsgUy5mbGFnVGV4dCA9IHJvd3MubWFwKChyKSA9PiByLmRhdGFzZXQudGlwKTsgY29uc3QgT1JERVIgPSBbMSwgMCwgMiwgMywgNSwgNiwgNF07IGxldCBoZWxkID0gLTEsIHRvdXIgPSAwOyBjb25zdCBsaWdodCA9IChpKSA9PiB7IFMuZmxhZyA9IE9SREVSW2ldOyByb3dzLmZvckVhY2goKHIsIGspID0+IHIuY2xhc3NMaXN0LnRvZ2dsZSgnb24nLCBrID09PSBpKSk7IH07IFMuZmxhZ1RleHQgPSBPUkRFUi5yZWR1Y2UoKG8sIGYsIGkpID0+IHsgb1tmXSA9IHJvd3NbaV0uZGF0YXNldC50aXA7IHJldHVybiBvOyB9LCBbXSk7XG4gICAgcm93cy5mb3JFYWNoKChyLCBpKSA9PiB7IHIuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmVudGVyJywgKCkgPT4geyBoZWxkID0gaTsgbGlnaHQoaSk7IHdha2UoMS41KTsgfSk7IHIuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmxlYXZlJywgKCkgPT4geyBoZWxkID0gLTE7IH0pOyB9KTsgT1JERVIuZm9yRWFjaCgoZiwgaSkgPT4gc3BvdCh7IGF0OiAncmlkZ2UnLCBwOiAoKSA9PiByb29tKCdyaWRnZScpPy5zcG90cz8uZmxhZ3M/LltmXSwgcjogMS4wLCBvdmVyOiAob24pID0+IHsgaGVsZCA9IG9uID8gaSA6IC0xOyBpZiAob24pIGxpZ2h0KGkpOyB3YWtlKDEuNSk7IH0gfSkpOyBwbGF5cy5yaWRnZSA9IHsgYm94OiAkKCcjZC1mbGFncycpLCBydW46ICgpID0+IHsgdG91ciA9IFQoKTsgfSB9O1xuICAgIHNldEludGVydmFsKCgpID0+IHsgaWYgKG9uKCdyaWRnZScpKSB7IGxpZ2h0KGhlbGQgPj0gMCA/IGhlbGQgOiBzdC5wYXVzZWQgPyAwIDogTWF0aC5mbG9vcihNYXRoLm1heCgwLCBUKCkgLSB0b3VyKSAvIDIuMikgJSByb3dzLmxlbmd0aCk7IH0gZWxzZSByb3dzLmZvckVhY2goKHIpID0+IHIuY2xhc3NMaXN0LnJlbW92ZSgnb24nKSk7IH0sIDE1MCk7IH1cblxuICAvLyBTdG9ybSBQYXNzOiBvbmUgcHJlc3MsIGEgbGluZSB0aGF0IGtlZXBzIGRyb3BwaW5nLCBvbmUgcGF5bWVudFxuICB7IGNvbnN0IGJveCA9ICQoJyNkLXBheScpLCBQID0gUy5wYXksIG4gPSB7IHNlbnQ6IDAsIHBhaWQ6IDAsIGR1cDogMCB9LCBsYXRlciA9IChzZWMsIGZuKSA9PiBzZXRUaW1lb3V0KGZuLCBzZWMgKiAxMDAwKSwgc2hvdyA9ICgpID0+IHsgJCgnI3Atc2VudCcpLnRleHRDb250ZW50ID0gbi5zZW50OyAkKCcjcC1wYWlkJykudGV4dENvbnRlbnQgPSBuLnBhaWQ7ICQoJyNwLWR1cCcpLnRleHRDb250ZW50ID0gbi5kdXA7IE9iamVjdC5hc3NpZ24oUCwgbik7IH07IGxldCBhbnkgPSBmYWxzZSwgYWdhaW4gPSAwOyBjb25zdCBmbGFzaCA9ICh0LCBrKSA9PiB7IFAuZmxhc2hUZXh0ID0gW3QsIGtdOyBjbGVhclRpbWVvdXQoYm94LmYpOyBib3guZiA9IHNldFRpbWVvdXQoKCkgPT4geyBQLmZsYXNoVGV4dCA9IG51bGw7IH0sIDE3MDApOyB9O1xuICAgIGNvbnN0IHNlbmQgPSAoZHVwLCB3YWl0KSA9PiB7IGlmIChQLmNhcHMubGVuZ3RoIDwgNDApIFAuY2Fwcy5wdXNoKHsgdDogVCgpICsgd2FpdCwgZHVwIH0pOyBsYXRlcih3YWl0LCAoKSA9PiB7IG4uc2VudCsrOyBzaG93KCk7IH0pOyBsYXRlcih3YWl0ICsgMS41NSwgKCkgPT4geyBpZiAoZHVwKSB7IG4uZHVwKys7IGZsYXNoKCdTZWVuIGl0LiBJZ25vcmVkJywgJ2JhZCcpOyB9IGVsc2UgeyBuLnBhaWQrKzsgZmxhc2goJ1BhaWQgXHUyMEI5NTAwJywgJ2dvb2QnKTsgfSBzaG93KCk7IH0pOyB9O1xuICAgIGNvbnN0IHJ1biA9IChzZWxmKSA9PiB7IGlmICghc2VsZikgbWluZSgnc3Rvcm0nLCBib3gpOyBhbnkgPSB0cnVlOyBhZ2FpbiA9IDA7IGZvciAobGV0IGsgPSAwOyBrIDwgNTsgaysrKSBzZW5kKGsgPiAwLCBrICogMC40Mik7IFAuZmxhc2ggPSBUKCkgKyAwLjM1OyB3YWtlKDYpOyBzYXkoYm94LCAnWW91IHByZXNzZWQgb25jZS4gTGlnaHRuaW5nIGhpdHMgdGhlIGxpbmUsIHNvIGl0IGlzIHNlbnQgYWdhaW4sIGFuZCBhZ2Fpblx1MjAyNicpOyBhY3QoYm94LCAnY2F1Z2h0JywgMS42KTsgYWZ0ZXIoYm94LCAzNzAwLCAoKSA9PiB7IHNheShib3gsICdGaXZlIGFycml2ZWQgd2l0aCB0aGUgc2FtZSBrZXkuIE9uZSB3YXMgcGFpZCwgZm91ciB3ZXJlIGlnbm9yZWQuJyk7IGFjdChib3gsICdjaGVlcicsIDEuMSk7IH0pOyB9O1xuICAgIGNvbnN0IHNhbWUgPSAoKSA9PiB7IGlmICghYW55KSByZXR1cm4gcnVuKCk7IG1pbmUoJ3N0b3JtJywgYm94KTsgc2VuZCh0cnVlLCAwKTsgd2FrZSg0KTsgYWdhaW4rKzsgYWZ0ZXIoYm94LCA2MCwgKCkgPT4gc2F5KGJveCwgWydTYW1lIGtleSBhcyBiZWZvcmUuIEFscmVhZHkgcGFpZCwgc28gaXQgaXMgaWdub3JlZC4nLCAnU3RpbGwgdGhlIHNhbWUga2V5LiBTdGlsbCBvbmUgcGF5bWVudC4nLCAnVGhlIHJvYm90IGNvdW50cyBiZWFkcy4gSXQgcmVtZW1iZXJzLicsICdZb3VyIHRodW1iIG11c3QgYmUgdGlyZWQuJ11bTWF0aC5taW4oMywgYWdhaW4gLSAxKV0pKTsgfTtcbiAgICBwbGF5cy5zdG9ybSA9IHsgYm94LCBydW46ICgpID0+IHJ1bih0cnVlKSB9OyAkKCdbZGF0YS1rPWdvXScsIGJveCkuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiBydW4oKSk7ICQoJ1tkYXRhLWs9c2FtZV0nLCBib3gpLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgc2FtZSk7IHNwb3QoeyBhdDogJ3N0b3JtJywgcDogKCkgPT4gcm9vbSgnc3Rvcm0nKT8uc3BvdHM/LmNhYmxlPy5bMF0sIHI6IDEuMiwgdGlwOiAnU2VuZCBcdTIwQjk1MDAnLCBydW46ICgpID0+IHJ1bigpIH0pOyB9XG5cbiAgLy8gdGhlIGp1bmdsZTogYXNrIGluIHBsYWluIHdvcmRzXG4gIHsgY29uc3QgYm94ID0gJCgnI2QtYXNrJyksIGlucHV0ID0gJCgnI2FzaycpLCBzcWwgPSAkKCcuc3FsJywgYm94KSwgaGFzaCA9IChzLCBrKSA9PiB7IGxldCBoID0gMjE2NjEzNjI2MSBeIGs7IGZvciAoY29uc3QgYyBvZiBzKSBoID0gTWF0aC5pbXVsKGggXiBjLmNoYXJDb2RlQXQoMCksIDE2Nzc3NjE5KTsgaCBePSBoID4+PiAxMzsgaCA9IE1hdGguaW11bChoLCAxNTQwNDgzNDc3KTsgcmV0dXJuIChoIF4gKGggPj4+IDE1KSkgPj4+IDA7IH0sIEpVTksgPSBbJ3RibF9jdXN0X3gyJywgJ3Vzcl9tc3Rfb2xkJywgJ3RtcF8yMDE5X2JhaycsICdldnRfbG9nX3YzJywgJ21zdHJfZHRsX25ldycsICdhY2N0X2hkcl8yJywgJ3p6X2RvX25vdF91c2UnLCAncnB0X2ZpbmFsX0ZJTkFMJywgJ3hyZWZfMTcnLCAnbGtwX3R5cF9jZCddO1xuICAgIGNvbnN0IHJ1biA9IChxLCBzZWxmKSA9PiB7IGNvbnN0IHIgPSBhc2socSk7IGlmICghc2VsZikgbWluZSgnanVuZ2xlJywgYm94KTsgaWYgKCFyKSB7IHNheShib3gsICdBc2sgaW4gYSBmZXcgd29yZHMsIGxpa2UgXHUyMDFDaGlzIGJlc3QgcHJvamVjdFx1MjAxRC4nKTsgcmV0dXJuOyB9IGNvbnN0IGZvdW5kID0gci5pZCAhPT0gLTEsIGogPSBoYXNoKHEsIDMpLCBodXRzID0gW107IGZvciAobGV0IGsgPSAwOyBodXRzLmxlbmd0aCA8IDMgJiYgayA8IDUwOyBrKyspIHsgY29uc3QgaCA9IGhhc2gocSwgaykgJSAxOTsgaWYgKCFodXRzLmluY2x1ZGVzKGgpKSBodXRzLnB1c2goaCk7IH0gY29uc3QgZW5kID0gZm91bmQgPyBoYXNoKFN0cmluZyhyLmlkKSwgOSkgJSAxOSA6IGh1dHNbMF07IGNvbnN0IHBhdGggPSBbLi4uaHV0cy5maWx0ZXIoKGgpID0+IGggIT09IGVuZCkuc2xpY2UoMCwgMiksIGVuZF07XG4gICAgICBTLmFzayA9IHsgaHV0czogcGF0aCwgbmFtZXM6IHBhdGgubWFwKChoLCBrKSA9PiAoayA9PT0gcGF0aC5sZW5ndGggLSAxID8gKGZvdW5kID8gci5zcWwubWF0Y2goL0ZST00gKFtcXHcuXSspLyk/LlsxXSA/PyAnZm91bmQnIDogJzAgcm93cycpIDogSlVOS1soaiArIGsgKiAzKSAlIDEwXSkpIH07IFMuYXNrQXQgPSBUKCk7IHNwZWFrKHIuaGVhZCwgNyk7IFMuc2F5QXQgPSBUKCkgKyAxLjM7IHdha2UoOSk7IGFjdChib3gsICdjaGVlcicsIDAuOSk7IHNheShib3gsIChzZWxmID8gYFx1MjAxQyR7cX1cdTIwMUQgYCA6ICcnKSArIHIuYW5zd2VyKTsgc3FsLmhpZGRlbiA9ICFyLnNxbDsgc3FsLnRleHRDb250ZW50ID0gci5zcWwgPyAnU2FtcGxlIFNRTDogJyArIHIuc3FsIDogJyc7IH07XG4gICAgcGxheXMuanVuZ2xlID0geyBib3gsIHJ1bjogKCkgPT4gcnVuKGlucHV0LnBsYWNlaG9sZGVyLCB0cnVlKSB9OyBib3guYWRkRXZlbnRMaXN0ZW5lcignc3VibWl0JywgKGUpID0+IHsgZS5wcmV2ZW50RGVmYXVsdCgpOyBydW4oaW5wdXQudmFsdWUudHJpbSgpIHx8IGlucHV0LnBsYWNlaG9sZGVyKTsgfSk7ICQkKCcuY2hpcHMgYnV0dG9uJywgYm94KS5mb3JFYWNoKChiKSA9PiBiLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4geyBpbnB1dC52YWx1ZSA9IGIudGV4dENvbnRlbnQ7IHJ1bihiLnRleHRDb250ZW50KTsgfSkpOyBjb25zdCBRID0gWydIYXMgaGUgd29uIGFueXRoaW5nPycsICdXaGF0IGlzIGhpcyBiaWdnZXN0IHByb2plY3Q/JywgJ1doaWNoIGxhbmd1YWdlcyBkb2VzIGhlIGtub3c/JywgJ1doYXQgZG9lcyBoZSBkbyB3aXRoIEFJPyddOyBsZXQgbiA9IDA7IGZvciAobGV0IGkgPSAwOyBpIDwgMTk7IGkrKykgc3BvdCh7IGF0OiAnanVuZ2xlJywgcDogKCkgPT4geyBjb25zdCBoID0gcm9vbSgnanVuZ2xlJyk/LnNwb3RzPy5odXRzPy5baV07IHJldHVybiBoICYmIFtoWzBdLCBoWzFdICsgMC40LCBoWzJdXTsgfSwgcjogMC42LCB0aXA6ICdBc2sgYXQgdGhpcyBodXQnLCBydW46ICgpID0+IHsgY29uc3QgcSA9IFFbbisrICUgUS5sZW5ndGhdOyBpbnB1dC52YWx1ZSA9IHE7IHJ1bihxKTsgfSB9KTsgfVxuXG4gIC8vIENhbXAgRm91cjogV2luU2VjIHJlYWRzIHdoYXQgeW91IHB1c2hcbiAgeyBjb25zdCBib3ggPSAkKCcjZC1wdXNoJyksIGlucHV0ID0gJCgnI2xpbmUnKSwgcnVuID0gKHNlbGYpID0+IHsgY29uc3QgciA9IGluc3BlY3QoaW5wdXQudmFsdWUpOyBpZiAoIXNlbGYpIG1pbmUoJ2NhbXA0JywgYm94KTsgd2FrZSg1KTsgc2F5KGJveCwgJ1dpblNlYyBpcyByZWFkaW5nIGl0XHUyMDI2Jyk7IGFmdGVyKGJveCwgOTAwLCAoKSA9PiB7IFMuZ2F0ZSA9IHIub2s7IFMuZ2F0ZUF0ID0gVCgpOyB3YWtlKDQpOyBzYXkoYm94LCByLm9rID8gKGlucHV0LnZhbHVlLnRyaW0oKSA/ICdDbGVhbi4gT2ZmIGl0IGdvZXMuJyA6ICdOb3RoaW5nIHRvIHB1c2guIFN1c3BpY2lvdXMsIGJ1dCBhbGxvd2VkLicpIDogYFN0b3BwZWQgYmVmb3JlIHRoZSBwdXNoLiAke3Iud2h5fS5gKTsgYWN0KGJveCwgci5vayA/ICdjaGVlcicgOiAnY2F1Z2h0JywgMS41KTsgfSk7IH07XG4gICAgcGxheXMuY2FtcDQgPSB7IGJveCwgcnVuOiAoKSA9PiBydW4odHJ1ZSkgfTsgYm94LmFkZEV2ZW50TGlzdGVuZXIoJ3N1Ym1pdCcsIChlKSA9PiB7IGUucHJldmVudERlZmF1bHQoKTsgcnVuKCk7IH0pOyAkJCgnLmNoaXBzIGJ1dHRvbicsIGJveCkuZm9yRWFjaCgoYikgPT4gYi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHsgaW5wdXQudmFsdWUgPSBiLmRhdGFzZXQubDsgcnVuKCk7IH0pKTsgY29uc3QgVyA9IFsnRmluZHMgdGhlIGdhcHMgaW4gYSBzcGVjJywgJ0NoZWNrcyBjb2RlIGJlZm9yZSBldmVyeSBwdXNoJywgJ0V4cGxhaW5zIGEgY29kZWJhc2UnLCAnVHVybnMgb3V0IGNoZWNrZWQgUERGcyddOyBXLmZvckVhY2goKHRpcCwgaSkgPT4gc3BvdCh7IGF0OiAnY2FtcDQnLCBwOiAoKSA9PiB7IGNvbnN0IGIgPSByb29tKCdjYW1wNCcpPy5zcG90cz8uYm90cz8uW2ldOyByZXR1cm4gYiAmJiBbYlswXSwgYlsxXSArIDAuNSwgYlsyXV07IH0sIHI6IDAuODUsIHRpcCwgcnVuOiBpID09PSAxID8gKCkgPT4gcnVuKCkgOiB1bmRlZmluZWQgfSkpOyB9XG5cbiAgLy8gdGhlIGNpdHk6IGEgcmVhbCBtb2RlbCwgdHJhaW5lZCBvbiB0aGlzIHZpc2l0XG4gIGNvbnN0IGJlZSA9IHdhdGNoKCk7IHsgY29uc3QgYm94ID0gJCgnI2Qtb2RkJyksIG51bSA9ICQoJyNzY29yZScpLCBiYXIgPSAkKCcubWV0ZXIgaSBpJywgYm94KSwgbm90ZSA9ICQoJyN0cmFpbmVkJyk7IGxldCBtb2RlbCA9IG51bGwsIHNob3duID0gMC40LCBtb29kID0gJycsIHNpbmNlID0gMDtcbiAgICBjb25zdCBsZWFybiA9ICgpID0+IHsgY29uc3QgbmVlZCA9IE1hdGgubWF4KDI0LCAxNjAgLSBiZWUub3duKTsgbW9kZWwgPSB0cmFpbihbLi4uYmVlLnJvd3MsIC4uLnR5cGljYWwobmVlZCldLCB7IHRyZWVzOiA2NCwgc2FtcGxlOiA2NCB9KTsgbm90ZS50ZXh0Q29udGVudCA9IGBBIHJlYWwgSXNvbGF0aW9uIEZvcmVzdCwgdHJhaW5lZCBqdXN0IG5vdyBpbiB0aGlzIHRhYiBvbiAke2JlZS5vd24gPiAyID8gYCR7YmVlLm93bn0gb2YgeW91ciBtb3ZlcyBhbmQgJHtuZWVkfSB0eXBpY2FsIG9uZXNgIDogYCR7bmVlZH0gdHlwaWNhbCBtb3Zlc2B9LiBOb3RoaW5nIGlzIHN0b3JlZCBvciBzZW50LmA7IH07IHBsYXlzLmNpdHkgPSB7IGJveCwgcnVuOiAoKSA9PiB7IHNwZWFrKHNob3duID4gMC42ID8gJ1lvdSBtb3ZlIGEgbGl0dGxlIG9kZGx5LicgOiAnWW91IG1vdmUgbGlrZSBhIHBlcnNvbi4gSSBjaGVja2VkLicsIDYpOyB3YWtlKDYpOyB9IH07XG4gICAgc2V0SW50ZXJ2YWwoKCkgPT4geyBpZiAoZG9jdW1lbnQuaGlkZGVuKSByZXR1cm47IGNvbnN0IHggPSBiZWUudGljaygpLCBjaXR5ID0gb24oJ2NpdHknKTsgaWYgKGNpdHkgJiYgIW1vZGVsKSBsZWFybigpOyBpZiAoIWNpdHkpIHsgbW9kZWwgPSBudWxsOyBTLm9kZCA9IDAuNDsgcmV0dXJuOyB9IGNvbnN0IHYgPSBzY29yZShtb2RlbCwgeCk7IHNob3duICs9ICh2IC0gc2hvd24pICogMC4zOyBTLm9kZCA9IHNob3duOyBudW0udGV4dENvbnRlbnQgPSBzaG93bi50b0ZpeGVkKDIpOyBiYXIuc3R5bGUudHJhbnNmb3JtID0gYHNjYWxlWCgke3Nob3duLnRvRml4ZWQoMyl9KWA7IGNvbnN0IG0gPSBzaG93biA+IDAuNjIgPyAnb2RkJyA6IHNob3duID4gMC41NCA/ICdqdW1weScgOiAnY2FsbSc7IGlmIChtICE9PSBtb29kICYmIHBlcmZvcm1hbmNlLm5vdygpIC0gc2luY2UgPiA5MDApIHsgbW9vZCA9IG07IHNpbmNlID0gcGVyZm9ybWFuY2Uubm93KCk7IGJveC5jbGFzc0xpc3QudG9nZ2xlKCdvZGQnLCBtID09PSAnb2RkJyk7IHNheShib3gsIHsgY2FsbTogJ01vdmluZyBsaWtlIGEgcGVyc29uIHNvIGZhci4nLCBqdW1weTogJ0EgbGl0dGxlIGp1bXB5LiBPbmUgZWFyIGlzIHVwLicsIG9kZDogJ1Blb3BsZSBkb25cdTIwMTl0IHVzdWFsbHkgbW92ZSBsaWtlIHRoYXQuIEl0IG5vdGljZWQuJyB9W21dKTsgfSB9LCAxMDApOyB9XG5cbiAgLy8gdGhlIHdvcmtiZW5jaDogcm93cyBhbmQgcGFydHMgbGlnaHQgZWFjaCBvdGhlciB1cCwgb25lIGFmdGVyIHRoZSBvdGhlclxuICB7IGNvbnN0IGJveCA9ICQoJyNkLXBhcnRzJyksIHJvd3MgPSAkJCgnbGknLCBib3gpOyBsZXQgaGVsZCA9IC0xLCBmcm9tID0gMCwgbm93ID0gLTE7IGNvbnN0IGxpZ2h0ID0gKGkpID0+IHsgaWYgKGkgPT09IG5vdykgcmV0dXJuOyBub3cgPSBpOyBTLnBhcnQgPSBpIDwgMCA/IG51bGwgOiByb3dzW2ldLmRhdGFzZXQucGFydDsgUy5wYXJ0VGV4dCA9IGkgPCAwID8gJycgOiAkKCdiJywgcm93c1tpXSkudGV4dENvbnRlbnQ7IHJvd3MuZm9yRWFjaCgociwgaykgPT4gci5jbGFzc0xpc3QudG9nZ2xlKCdvbicsIGsgPT09IGkpKTsgd2FrZSgxKTsgfTtcbiAgICByb3dzLmZvckVhY2goKHIsIGkpID0+IHsgci5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZW50ZXInLCAoKSA9PiB7IGhlbGQgPSBpOyBsaWdodChpKTsgfSk7IHIuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmxlYXZlJywgKCkgPT4geyBoZWxkID0gLTE7IGZyb20gPSBUKCkgLSBpICogMS45OyB9KTsgci5hZGRFdmVudExpc3RlbmVyKCdmb2N1c2luJywgKCkgPT4geyBoZWxkID0gaTsgbGlnaHQoaSk7IH0pOyByLmFkZEV2ZW50TGlzdGVuZXIoJ2ZvY3Vzb3V0JywgKCkgPT4geyBoZWxkID0gLTE7IH0pOyBzcG90KHsgYXQ6ICdiZW5jaCcsIHA6ICgpID0+IHsgY29uc3QgcSA9IHBhcnRzQXRbci5kYXRhc2V0LnBhcnRdOyByZXR1cm4gcSAmJiBbcVswXSwgcVsxXSwgcVsyXSArIENIQVBURVJTLmZpbmRJbmRleCgoYykgPT4gYy5pZCA9PT0gJ2JlbmNoJykgKiBMXTsgfSwgcjogMC41NSwgb3ZlcjogKG8pID0+IHsgaGVsZCA9IG8gPyBpIDogLTE7IGlmIChvKSBsaWdodChpKTsgfSB9KTsgfSk7IHBsYXlzLmJlbmNoID0geyBib3gsIHJ1bjogKCkgPT4geyBmcm9tID0gVCgpOyB9IH07XG4gICAgc2V0SW50ZXJ2YWwoKCkgPT4geyBpZiAoIW9uKCdiZW5jaCcpKSB7IGlmIChub3cgPj0gMCkgbGlnaHQoLTEpOyByZXR1cm47IH0gbGlnaHQoaGVsZCA+PSAwID8gaGVsZCA6IHN0LnBhdXNlZCA/IDAgOiBNYXRoLmZsb29yKE1hdGgubWF4KDAsIFQoKSAtIGZyb20pIC8gMS45KSAlIHJvd3MubGVuZ3RoKTsgfSwgMTUwKTsgfVxuXG4gIC8vIHdyaXRpbmcgdG8gaGltOiB0aGUgc3ViamVjdCBmb2xsb3dzIHdoYXQgaXQgaXMgYWJvdXRcbiAgeyBjb25zdCBib3ggPSAkKCcjZC13cml0ZScpLCBsaW5rcyA9ICQkKCdbZGF0YS1tYWlsXScpLCBzdWJqZWN0ID0gKHQpID0+IGxpbmtzLmZvckVhY2goKGEpID0+IHsgYS5ocmVmID0gYG1haWx0bzoke21haWx9P3N1YmplY3Q9JHtlbmNvZGVVUklDb21wb25lbnQodCl9YDsgfSksIGJ0bnMgPSAkJCgnW2RhdGEtc10nLCBib3gpOyBidG5zLmZvckVhY2goKGIpID0+IGIuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7IGJ0bnMuZm9yRWFjaCgobykgPT4gby5zZXRBdHRyaWJ1dGUoJ2FyaWEtcHJlc3NlZCcsIG8gPT09IGIpKTsgc3ViamVjdChiLmRhdGFzZXQucyk7IH0pKTsgc3ViamVjdCgnSGVsbG8gZnJvbSB5b3VyIHNpdGUnKTtcbiAgICBjb25zdCBjb3B5ID0gJCgnI2NvcHknKTsgY29weS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIGFzeW5jICgpID0+IHsgdHJ5IHsgYXdhaXQgbmF2aWdhdG9yLmNsaXBib2FyZC53cml0ZVRleHQobWFpbCk7IGNvcHkudGV4dENvbnRlbnQgPSAnQ29waWVkJzsgfSBjYXRjaCB7IGNvcHkudGV4dENvbnRlbnQgPSBtYWlsOyB9IHNldFRpbWVvdXQoKCkgPT4geyBjb3B5LnRleHRDb250ZW50ID0gJ0NvcHkgbXkgYWRkcmVzcyc7IH0sIDI2MDApOyB9KTsgfVxuXG4gIC8vIHRoZSBlZGdlIG9mIHRoZSBtYXBcbiAgeyBjb25zdCBib3ggPSAkKCcjZC1kcmF3Jyk7ICQoJ2J1dHRvbicsIGJveCkuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCBydWIpOyBwbGF5cy5lZGdlID0geyBib3gsIHJ1bjogKCkgPT4geyBzcGVhaygnV2hhdCBzaG91bGQgSSBsZWFybiBuZXh0PycsIDEyKTsgd2FrZSg4KTsgfSB9OyB9XG4gIHJldHVybiB7IHNwb3RzLCBhdXRvLCBlbnRlcihpZCkgeyBpZiAoaWQgPT09ICdjYW1wJykgc3BlYWsoJ0NvbWUgb24sIGl0XHUyMDE5cyB0aGlzIHdheS4nLCA2MCk7IGVsc2UgUy5zYXkgPSBudWxsOyBpZiAoaWQgPT09ICdzdGFycycpIGxvYWQodXJsKCdhc3NldHMvZGF0YS9hbmltZS50eHQnKSkuY2F0Y2goKCkgPT4ge30pOyB9IH07XG59XG4iLCAiLy8gUm9ib1NsYXllciBpdHNlbGY6IEFyeWFuJ3MgQyBjb2RlIGZyb20gMjAyMiwgY29tcGlsZWQgZm9yIHRoZSBicm93c2VyLiBOb3RoaW5nIGlzXHJcbi8vIGxvYWRlZCB1bnRpbCBzb21lYm9keSBwcmVzc2VzIFBsYXkuIEl0IGlzIHRoZSByZWFsIGdhbWUsIHNvIGl0IGtlZXBzIGl0cyBvd24gcnVsZXMuXHJcbmNvbnN0IEtFWSA9IHsgYTogNCwgZDogNywgdzogMjYsIGVzYzogNDEgfTtcclxuZXhwb3J0IGZ1bmN0aW9uIGluaXRHYW1lKHsgdXJsLCBidXN5LCBvdmVyIH0pIHtcclxuICBjb25zdCBvcGVuID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvcignI3BsYXknKTsgaWYgKCFvcGVuKSByZXR1cm47IGlmICh0eXBlb2YgV2ViQXNzZW1ibHkgPT09ICd1bmRlZmluZWQnIHx8IHR5cGVvZiBIVE1MRGlhbG9nRWxlbWVudCA9PT0gJ3VuZGVmaW5lZCcpIHsgb3Blbi5yZW1vdmUoKTsgcmV0dXJuOyB9XHJcbiAgbGV0IGJveCwgc3RhZ2UsIG5vdGUsIHNjcmlwdCwgZ2FtZSA9IG51bGwsIHJ1biA9IDA7XHJcbiAgY29uc3QgYnVpbGQgPSAoKSA9PiB7XHJcbiAgICBib3ggPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaWFsb2cnKTsgYm94LmNsYXNzTmFtZSA9ICdnYW1lJzsgYm94LnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbGxlZGJ5JywgJ2dhbWUtdGl0bGUnKTtcclxuICAgIGJveC5pbm5lckhUTUwgPSBgPGRpdiBjbGFzcz1cImdhbWViYXJcIj48aDIgaWQ9XCJnYW1lLXRpdGxlXCI+Um9ib1NsYXllcjwvaDI+PHA+PHNwYW4gY2xhc3M9XCJtb3VzZVwiPjxrYmQ+QTwva2JkPiBhbmQgPGtiZD5EPC9rYmQ+IHJ1biwgPGtiZD5XPC9rYmQ+IGp1bXBzLCBjbGljayB0byBhaW0gYW5kIHNob290Ljwvc3Bhbj48c3BhbiBjbGFzcz1cInRvdWNoXCI+UnVuIGFuZCBqdW1wIHdpdGggdGhlIGJ1dHRvbnMsIHRhcCB0byBzaG9vdC4gSXRcdTIwMTlzIGVhc2llciB3aXRoIHRoZSBwaG9uZSBvbiBpdHMgc2lkZS48L3NwYW4+IFRocmVlIGhlYWRzaG90cyBzdG9wIGEgcm9ib3QuPC9wPjxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwidGFnXCIgZGF0YS1rPVwiY2xvc2VcIj5DbG9zZTwvYnV0dG9uPjwvZGl2PjxkaXYgY2xhc3M9XCJnYW1lc3RhZ2VcIj48L2Rpdj48cCBjbGFzcz1cImdhbWVub3RlXCIgcm9sZT1cInN0YXR1c1wiPjwvcD48ZGl2IGNsYXNzPVwiZ2FtZXBhZCB0b3VjaFwiPjxzcGFuPjxidXR0b24gdHlwZT1cImJ1dHRvblwiIGRhdGEtcz1cImFcIiBhcmlhLWxhYmVsPVwiUnVuIGxlZnRcIj5cdTI1QzA8L2J1dHRvbj48YnV0dG9uIHR5cGU9XCJidXR0b25cIiBkYXRhLXM9XCJkXCIgYXJpYS1sYWJlbD1cIlJ1biByaWdodFwiPlx1MjVCNjwvYnV0dG9uPjwvc3Bhbj48YnV0dG9uIHR5cGU9XCJidXR0b25cIiBkYXRhLXM9XCJ3XCI+SnVtcDwvYnV0dG9uPjwvZGl2PmA7XHJcbiAgICBkb2N1bWVudC5ib2R5LmFwcGVuZChib3gpOyBzdGFnZSA9IGJveC5xdWVyeVNlbGVjdG9yKCcuZ2FtZXN0YWdlJyk7IG5vdGUgPSBib3gucXVlcnlTZWxlY3RvcignLmdhbWVub3RlJyk7XHJcbiAgICBib3gucXVlcnlTZWxlY3RvcignW2RhdGEtaz1jbG9zZV0nKS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IGJveC5jbG9zZSgpKTsgYm94LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKGUpID0+IHsgaWYgKGUudGFyZ2V0LmNsb3Nlc3Q/LignW2RhdGEtaz1hZ2Fpbl0nKSkgc3RhcnQoKTsgfSk7XHJcbiAgICAvLyB0aGUgcGFnZSBiZWhpbmQgc3RheXMgd2hlcmUgaXQgaXM6IGl0cyBzY3JvbGxpbmcga2V5cyBhbmQgdGhlIHdoZWVsIHN0b3AgaGVyZVxyXG4gICAgYm94LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4geyBjb25zdCBwcmVzcyA9IGUudGFyZ2V0LmNsb3Nlc3Q/LignYnV0dG9uJykgJiYgKGUua2V5ID09PSAnICcgfHwgZS5rZXkgPT09ICdFbnRlcicpOyBpZiAoIXByZXNzICYmIFsnICcsICdQYWdlVXAnLCAnUGFnZURvd24nLCAnSG9tZScsICdFbmQnLCAnQXJyb3dVcCcsICdBcnJvd0Rvd24nLCAnQXJyb3dMZWZ0JywgJ0Fycm93UmlnaHQnXS5pbmNsdWRlcyhlLmtleSkpIGUucHJldmVudERlZmF1bHQoKTsgfSwgdHJ1ZSk7IGJveC5hZGRFdmVudExpc3RlbmVyKCd3aGVlbCcsIChlKSA9PiB7IGlmIChib3guc2Nyb2xsSGVpZ2h0IDw9IGJveC5jbGllbnRIZWlnaHQpIGUucHJldmVudERlZmF1bHQoKTsgfSwgeyBwYXNzaXZlOiBmYWxzZSB9KTtcclxuICAgIGJveC5hZGRFdmVudExpc3RlbmVyKCdjbG9zZScsICgpID0+IHsgcnVuKys7IHF1aXQoKTsgc3RhZ2UucmVwbGFjZUNoaWxkcmVuKCk7IGJ1c3koZmFsc2UpOyBvdmVyKCk7IG9wZW4uZm9jdXMoKTsgfSk7XHJcbiAgICBmb3IgKGNvbnN0IGIgb2YgYm94LnF1ZXJ5U2VsZWN0b3JBbGwoJ1tkYXRhLXNdJykpIHsgY29uc3QgcHJlc3MgPSAob24pID0+IChlKSA9PiB7IGUucHJldmVudERlZmF1bHQoKTsgZ2FtZT8uX3BvcnRfa2V5Py4oS0VZW2IuZGF0YXNldC5zXSwgb24pOyB9OyBiLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGUpID0+IHsgYi5zZXRQb2ludGVyQ2FwdHVyZT8uKGUucG9pbnRlcklkKTsgcHJlc3MoMSkoZSk7IH0pOyBmb3IgKGNvbnN0IHQgb2YgWydwb2ludGVydXAnLCAncG9pbnRlcmNhbmNlbCcsICdsb3N0cG9pbnRlcmNhcHR1cmUnXSkgYi5hZGRFdmVudExpc3RlbmVyKHQsIHByZXNzKDApKTsgYi5hZGRFdmVudExpc3RlbmVyKCdjb250ZXh0bWVudScsIChlKSA9PiBlLnByZXZlbnREZWZhdWx0KCkpOyB9XHJcbiAgfTtcclxuICBjb25zdCBxdWl0ID0gKCkgPT4geyBjb25zdCBnID0gZ2FtZTsgZ2FtZSA9IG51bGw7IGlmIChnKSB0cnkgeyBnLl9wb3J0X2tleShLRVkuZXNjLCAxKTsgZy5fcG9ydF9rZXkoS0VZLmVzYywgMCk7IGcuc2V0UGF1c2VkPy4oZmFsc2UpOyB9IGNhdGNoIHsgLyogaXQgaGFzIGFscmVhZHkgZW5kZWQgKi8gfSB9O1xyXG4gIGNvbnN0IHN0YXJ0ID0gYXN5bmMgKCkgPT4ge1xyXG4gICAgY29uc3QgbWluZSA9ICsrcnVuOyBxdWl0KCk7IGlmIChub3RlLmNvbnRhaW5zKGRvY3VtZW50LmFjdGl2ZUVsZW1lbnQpKSBib3gucXVlcnlTZWxlY3RvcignW2RhdGEtaz1jbG9zZV0nKS5mb2N1cygpOyBub3RlLnRleHRDb250ZW50ID0gJ0xvYWRpbmcgdGhlIGdhbWUsIGFib3V0IDMgTUJcdTIwMjYnOyBjb25zdCBjYW52YXMgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdjYW52YXMnKTsgY2FudmFzLnRhYkluZGV4ID0gMDsgY2FudmFzLnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsICdSb2JvU2xheWVyLCBhIHNpZGUtc2Nyb2xsaW5nIHNob290ZXInKTsgc3RhZ2UucmVwbGFjZUNoaWxkcmVuKGNhbnZhcyk7XHJcbiAgICB0cnkge1xyXG4gICAgICBzY3JpcHQgPz89IG5ldyBQcm9taXNlKChvaywgbm8pID0+IHsgY29uc3QgcyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NjcmlwdCcpOyBzLnNyYyA9IHVybCgnYXNzZXRzL2dhbWUvcm9ib3NsYXllci5qcycpOyBzLm9ubG9hZCA9IG9rOyBzLm9uZXJyb3IgPSAoKSA9PiB7IHNjcmlwdCA9IG51bGw7IG5vKG5ldyBFcnJvcignc2NyaXB0JykpOyB9OyBkb2N1bWVudC5oZWFkLmFwcGVuZChzKTsgfSk7IGF3YWl0IHNjcmlwdDsgaWYgKG1pbmUgIT09IHJ1bikgcmV0dXJuO1xyXG4gICAgICBsZXQgYmVndW4gPSBmYWxzZSwgZW5kZWQgPSBmYWxzZTsgY29uc3QgZyA9IGF3YWl0IGdsb2JhbFRoaXMuY3JlYXRlUm9ib1NsYXllcih7IGNhbnZhcywgbG9jYXRlRmlsZTogKGYpID0+IHVybCgnYXNzZXRzL2dhbWUvJyArIGYpLCBwcmludCgpIHt9LCBvbkV4aXQ6ICgpID0+IHsgZW5kZWQgPSB0cnVlOyBpZiAobWluZSAhPT0gcnVuIHx8ICFiZWd1bikgcmV0dXJuOyBnYW1lID0gbnVsbDsgc3RhZ2UucmVwbGFjZUNoaWxkcmVuKCk7IG5vdGUuaW5uZXJIVE1MID0gJ1RoZSByb2JvdHMgd2luIHRoaXMgcm91bmQuIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnRuXCIgZGF0YS1rPVwiYWdhaW5cIj5QbGF5IGFnYWluPC9idXR0b24+Jzsgbm90ZS5xdWVyeVNlbGVjdG9yKCdidXR0b24nKS5mb2N1cygpOyB9IH0pO1xyXG4gICAgICBpZiAobWluZSAhPT0gcnVuKSB7IGlmICghZW5kZWQpIHsgZ2FtZSA9IGc7IHF1aXQoKTsgfSByZXR1cm47IH0gaWYgKGVuZGVkKSB7IHN0YWdlLnJlcGxhY2VDaGlsZHJlbigpOyBub3RlLnRleHRDb250ZW50ID0gJ1RoaXMgYnJvd3NlciBjYW5cdTIwMTl0IHJ1biB0aGUgZ2FtZS4gVGhlIGZpbG0gc2hvd3MgaG93IGl0IHBsYXlzLic7IHJldHVybjsgfSBiZWd1biA9IHRydWU7IGdhbWUgPSBnOyBub3RlLnRleHRDb250ZW50ID0gbWF0Y2hNZWRpYSgnKGhvdmVyOiBub25lKScpLm1hdGNoZXMgPyAnVGFwIHRoZSBwaWN0dXJlIHRvIHN0YXJ0LicgOiAnQ2xpY2sgdGhlIHBpY3R1cmUgdG8gc3RhcnQuJzsgY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKCkgPT4geyBub3RlLnRleHRDb250ZW50ID0gJyc7IH0sIHsgb25jZTogdHJ1ZSB9KTsgY2FudmFzLmZvY3VzKCk7XHJcbiAgICB9IGNhdGNoIHsgaWYgKG1pbmUgPT09IHJ1bikgbm90ZS5pbm5lckhUTUwgPSAnVGhlIGdhbWUgZGlkIG5vdCBsb2FkLiA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ0blwiIGRhdGEtaz1cImFnYWluXCI+VHJ5IGFnYWluPC9idXR0b24+JzsgfVxyXG4gIH07XHJcbiAgb3Blbi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHsgaWYgKCFib3gpIGJ1aWxkKCk7IGJ1c3kodHJ1ZSk7IGJveC5zaG93TW9kYWwoKTsgc3RhcnQoKTsgfSk7IG9wZW4uaGlkZGVuID0gZmFsc2U7XHJcbiAgcmV0dXJuIHsgZ2V0IGdhbWUoKSB7IHJldHVybiBnYW1lOyB9IH07XHJcbn1cclxuIiwgIi8vIFNjcm9sbCBpcyB0aGUgd2Fsay4gVGhlIHBhZ2Ugc2Nyb2xscyBuYXRpdmVseTsgdGhpcyBmaWxlIHR1cm5zIHRoZSBzY3JvbGxcclxuLy8gcG9zaXRpb24gaW50byBhIHBsYWNlIG9uIHRoZSBtYXAsIHVucm9sbHMgdGhlIHBhcGVyIHRoYXQgZmFyIGFuZCBkcmF3cyBpdC5cclxuaW1wb3J0IHsgQ0hBUFRFUlMsIEwsIFcsIFQsIGF0IH0gZnJvbSAnLi9tYXAuanMnO1xyXG5pbXBvcnQgeyBjcmVhdGVFbmdpbmUsIHJpc2VBdCB9IGZyb20gJy4vZW5naW5lLmpzJztcclxuaW1wb3J0IHsgaGV4UmdiLCBoZXhMaW4sIG1peCwgY2xhbXAsIHNtb290aCwgZGFtcCwgcHJvamVjdCwgYmFja091dCwgdHJzLCBncm91bmQgfSBmcm9tICcuL21hdGguanMnO1xyXG5pbXBvcnQgeyBjYW1lcmEsIHJvbGwsIHdvcmxkIH0gZnJvbSAnLi92aWV3LmpzJztcclxuaW1wb3J0IHsgYXJ5YW4sIHJvYm90LCBzdHJpZGUsIGJsZW5kLCBWRVJNSUxJT04gfSBmcm9tICcuL2Nhc3QuanMnO1xyXG5pbXBvcnQgeyBTLCBMSUZFLCBQQUlOVCwgcGFpbnRlciB9IGZyb20gJy4vbGlmZS5qcyc7XHJcbmltcG9ydCB7IGluaXREZW1vcyB9IGZyb20gJy4vZGVtb3MuanMnO1xyXG5pbXBvcnQgeyBpbml0R2FtZSB9IGZyb20gJy4vZ2FtZS5qcyc7XHJcblxyXG5jb25zdCByb290ID0gZG9jdW1lbnQuZG9jdW1lbnRFbGVtZW50LCAkID0gKHEsIGUgPSBkb2N1bWVudCkgPT4gZS5xdWVyeVNlbGVjdG9yKHEpLCAkJCA9IChxLCBlID0gZG9jdW1lbnQpID0+IFsuLi5lLnF1ZXJ5U2VsZWN0b3JBbGwocSldO1xyXG5jb25zdCBxdWVyeSA9IG5ldyBVUkxTZWFyY2hQYXJhbXMobG9jYXRpb24uc2VhcmNoKSwgY3YgPSAkKCcjc3RhZ2UnKSwgc2VjcyA9ICQkKCcuY2gnKSwgcGFuZWxzID0gc2Vjcy5tYXAoKHMpID0+ICQoJy5wYW5lbCcsIHMpKSwgbGlua3MgPSAkJCgnLnRyYWlsIG9sIGEnKSwgbWFpbnMgPSBbJ2hvbWUnLCAnYWJvdXQnLCAnam91cm5leScsICdza2lsbHMnLCAnYWNoaWV2ZW1lbnRzJywgJ2NvbnRhY3QnXS5tYXAoKGlkKSA9PiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZChpZCkpLCBwbGFpbnMgPSAkJCgnLnBsYWluJyk7XHJcbmNvbnN0IHdpZGUgPSBtYXRjaE1lZGlhKCcobWluLXdpZHRoOiA5MDBweCknKSwgY2FsbSA9IG1hdGNoTWVkaWEoJyhwcmVmZXJzLXJlZHVjZWQtbW90aW9uOiByZWR1Y2UpJyksIE4gPSBDSEFQVEVSUy5sZW5ndGgsIExBU1QgPSBOIC0gMTtcclxuY29uc3QgUEFMID0gQ0hBUFRFUlMubWFwKChjKSA9PiBoZXhSZ2IoYy5iZykpLCBpZE9mID0gKGkpID0+IENIQVBURVJTW2ldLmlkO1xyXG5jb25zdCBIT0xEID0gWzAuMiwgMC41LCAwLjUsIDAuNDUsIDAuNSwgMC40NSwgMC40LCAwLjQ1LCAwLjQ1LCAwLjUsIDAuNSwgMC40NSwgMC44LCAwLjcsIDAuNV07IC8vIHNjcmVlbnMgb2Ygc2Nyb2xsIHNwZW50IGluIGVhY2ggY2hhcHRlclxyXG4vLyBob3cgZmFyIGludG8gaXRzIHBhbmVsIGhlIHN0b3BzLCBhbmQgd2hlcmUgdGhlIHJvYm90IHN0YW5kcyBiZXNpZGUgaGltXHJcbmNvbnN0IFNUQU5EID0geyBjYW1wOiA3LjUsIGJlYWNoOiA4LjksIG1hY2hpbmU6IDguNCwgaGFuZHM6IDguNCwgc3RhcnM6IDguNiwgc3dhbXA6IDcuNiwgcmlkZ2U6IDguNCwgcml2ZXI6IDUuMywgY2FueW9uOiA0LjMsIHN0b3JtOiA3LjgsIGp1bmdsZTogNy4yLCBjYW1wNDogNC45LCBjaXR5OiA2LjQsIGJlbmNoOiA2LjIsIGVkZ2U6IDQuNiB9O1xyXG5jb25zdCBCT1QgPSB7IGNhbXA6IFstMS41NSwgMC42XSwgYmVhY2g6IFstMS42LCAwLjZdLCBtYWNoaW5lOiBbMS4zLCAwLjRdLCBoYW5kczogWy0xLjMsIDAuNF0sIHN0YXJzOiBbLTEuMywgMC40XSwgc3dhbXA6IFstMS4zLCAwLjRdLCByaWRnZTogWy0xLjI1LCAwLjRdLCByaXZlcjogWy0xLjMsIDAuM10sIGNhbnlvbjogWy0xLjMsIDAuMV0sIHN0b3JtOiBbMS4zLCAwLjRdLCBqdW5nbGU6IFstMS4yNSwgMC40XSwgY2FtcDQ6IFstMS4zLCAwLjJdLCBjaXR5OiBbLTEuMywgMC40XSwgYmVuY2g6IFstMy43NSwgLTEuN10sIGVkZ2U6IFstMS4zNSwgMC4yXSB9O1xyXG5jb25zdCBBTFNPID0geyA2OiAnRmlyc3Qgam9iOiBhIHJlYWwgYmFja3BhY2snLCA5OiAnTGVhZGluZyB0aGUgd2F5OiBoZSBjYXJyaWVzIHRoZSBmbGFnJyB9O1xyXG4vLyB3aGF0IHRoZSByb2JvdCBnYWlucywgYnkgcGxhY2U7IHRoZSB3b3JrYmVuY2ggb25seSB0YWtlcyBpdCBhcGFydCBhbmQgdGhlIHNjYXJmIHdhaXRzIG9uIHRoZSByaWRnZVxyXG5jb25zdCBHQUlOID0geyAxOiAnYSBoZWFydGJlYXQnLCAyOiAnaW5zdHJ1Y3Rpb25zJywgMzogJ2FuIGV5ZScsIDQ6ICd0YXN0ZScsIDU6ICdhIG5ldyBjb2F0JywgNjogJ2Egc3Ryb25nIGJhY2snLCA3OiAnaGFuZHMnLCA4OiAnYSBtZW1vcnknLCA5OiAnYSB2b2ljZScsIDEwOiAnZnJpZW5kcycsIDExOiAnYSBzaXh0aCBzZW5zZScsIDEzOiAnYSByZWQgc2NhcmYnIH0sIGhhcyA9IChrKSA9PiAoayA8IDEyID8gTWF0aC5tYXgoMCwgaykgOiBrIDwgMTMgPyAxMSA6IDEyKTtcclxuXHJcbmNvbnN0IHN0ID0geyBwYXVzZWQ6IGNhbG0ubWF0Y2hlcywgY2xvY2s6IDAsIHdha2U6IDAsIHM6IDAsIGc6IFNUQU5ELmNhbXAsIGk6IDAsIHE6IDAsIHJlYWN0OiBudWxsLCBob3Q6IG51bGwgfSwgcHRyID0geyB4OiAwLCB5OiAwLCBvbjogZmFsc2UsIHNlZW46IC05IH07XHJcbi8vIG9uZSBjYW1lcmEgcGVyIGNoYXB0ZXI6IGhvdyBzdGVlcGx5IGl0IGxvb2tzIGRvd24sIGhvdyBmYXIgaXQgc3RhbmRzIHRvIHRoZSBzaWRlLCBob3cgY2xvc2UgaXQgY29tZXNcclxuY29uc3QgU0hPVCA9IHsgY2FtcDogWzAuNjIsIC0wLjI0LCAxXSwgYmVhY2g6IFswLjYyLCAtMC4yNiwgMV0sIG1hY2hpbmU6IFswLjc2LCAtMC4zMiwgMV0sIGhhbmRzOiBbMC40NywgLTAuMTIsIDEuMDRdLCBzdGFyczogWzAuNSwgLTAuMjYsIDEuMDJdLCBzd2FtcDogWzAuNywgLTAuMiwgMV0sIHJpZGdlOiBbMC41LCAtMC4zMiwgMS4wMl0sIHJpdmVyOiBbMC45LCAtMC4xNCwgMV0sIGNhbnlvbjogWzAuNTIsIC0wLjM2LCAxLjAyXSwgc3Rvcm06IFswLjYsIC0wLjE4LCAxXSwganVuZ2xlOiBbMC44LCAtMC4yOCwgMV0sIGNhbXA0OiBbMC42LCAtMC4xNCwgMS4wNF0sIGNpdHk6IFswLjQ2LCAtMC4yNCwgMS4wNF0sIGJlbmNoOiBbMC41LCAtMC4yLCAxLjA2XSwgZWRnZTogWzAuNjYsIC0wLjIsIDEuMTJdIH07XHJcbmNvbnN0IHZpZXcgPSB7IHNwYW46IDE2LCBzeDogMC4zLCBzeTogMCwgeDogMCwgejogOS4yLCBwaXRjaDogMC43LCB5YXc6IC0wLjI0IH07IGxldCBzaG90cyA9IFtdO1xyXG5sZXQgc2VhdCA9IFswLCAwLCAwXSwgdHVybmVkID0gZmFsc2U7IC8vIHdoZXJlIHRoZSByZWFkZXIgaXMsIGtlcHQgd2hpbGUgdGhlIGxheW91dCBjaGFuZ2VzIHVuZGVyIGhpbVxyXG5sZXQgRSA9IG51bGwsIHZ3ID0gMSwgdmggPSAxLCBjdyA9IDEsIGNoID0gMSwgY3ggPSAwLCBkcHIgPSAxLCBxdWFsaXR5ID0gMSwgc3RvcHMgPSBbXSwgY292ZXJzID0gW10sIGNhbSA9IG51bGw7XHJcblxyXG4vLyAtLS0tLS0tLS0tIGVtYWlsLCBhc3NlbWJsZWQgaGVyZSBzbyBzY3JhcGVycyBkbyBub3QgZ2V0IGl0IGZvciBmcmVlIC0tLS0tLS0tLS1cclxuY29uc3QgbWFpbCA9IFsnYXJ5YW5zaHJpdmFzdGF2NjAzJywgJ2dtYWlsLmNvbSddLmpvaW4oJ0AnKTtcclxuZm9yIChjb25zdCBhIG9mICQkKCdbZGF0YS1tYWlsXScpKSBhLmhyZWYgPSAnbWFpbHRvOicgKyBtYWlsO1xyXG5cclxuc2Vjcy5mb3JFYWNoKChlLCBpKSA9PiB7IGlmIChpICYmIGkgPCAxMikgeyBjb25zdCBuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpOyBuLmNsYXNzTmFtZSA9ICdudW1lcmFsJzsgbi5zZXRBdHRyaWJ1dGUoJ2FyaWEtaGlkZGVuJywgJ3RydWUnKTsgbi50ZXh0Q29udGVudCA9IGk7IGUucHJlcGVuZChuKTsgfSB9KTtcclxuXHJcbi8vIC0tLS0tLS0tLS0gbGF5b3V0OiBtZWFzdXJlIG9uY2UsIHRoZW4gc2Nyb2xsaW5nIGlzIGFyaXRobWV0aWMgLS0tLS0tLS0tLVxyXG5mdW5jdGlvbiBtZWFzdXJlKCkge1xyXG4gIHZoID0gaW5uZXJIZWlnaHQ7IGNvbnN0IGRlc2sgPSB3aWRlLm1hdGNoZXM7IHZ3ID0gcm9vdC5jbGllbnRXaWR0aDsgY3cgPSBjdi5jbGllbnRXaWR0aCB8fCB2dzsgY2ggPSBjdi5jbGllbnRIZWlnaHQgfHwgdmg7IGN4ID0gY3YuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCkubGVmdDtcclxuICBkcHIgPSBNYXRoLm1pbihkZXZpY2VQaXhlbFJhdGlvIHx8IDEsIDIpOyBFLnNpemUoTWF0aC5yb3VuZChjdyAqIGRwciksIE1hdGgucm91bmQoY2ggKiBkcHIpKTsgY29uc3QgYXRfID0gKHgsIHcsIHkgPSAwKSA9PiBwcm9qZWN0KEUudnAsIHgsIHksIC13LCBjdywgY2gpO1xyXG4gIGNvbnN0IGxlZnQgPSBwYW5lbHNbNF0uZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCkucmlnaHQgKyAzMCAtIGN4LCByaWdodCA9IHZ3IC0gMjIgLSBjeDtcclxuICBzaG90cyA9IENIQVBURVJTLm1hcCgoYykgPT4geyBjb25zdCBbcGl0Y2gsIHlhdywgbmVhcl0gPSBTSE9UW2MuaWRdLCB2ID0geyBzcGFuOiAxNiwgc3g6IGRlc2sgPyAwLjMgOiAwLCBzeTogMCwgeDogMCwgejogOS40LCBwaXRjaDogZGVzayA/IHBpdGNoIDogbWl4KDAuNzYsIHBpdGNoLCAwLjUpLCB5YXc6IGRlc2sgPyB5YXcgOiB5YXcgKiAwLjYyIH0sIGFpbSA9ICgpID0+IEUuYWltKGNhbWVyYSgwLCB2KSk7XHJcbiAgICBpZiAoZGVzaykgeyAvLyB0aGUgc2hlZXQgc3RhcnRzIHJpZ2h0IG9mIHRoZSB3b3JkczsgaXRzIG5lYXIgY29ybmVyIG1heSBsZWF2ZSB0aGUgcGljdHVyZSwgdGhlIGxhbmRzY2FwZSBtYXkgbm90XHJcbiAgICAgIGNvbnN0IGVuZHMgPSAoKSA9PiBbTWF0aC5taW4oYXRfKC1XIC8gMiwgMTQuNSlbMF0gKyAyMiwgYXRfKC1XIC8gMiwgMTApWzBdLCBhdF8oLVcgLyAyLCA0KVswXSksIE1hdGgubWF4KGF0Xyg1LjQsIDUpWzBdLCBhdF8oNS40LCA5KVswXSldOyBmb3IgKGxldCBuID0gMDsgbiA8IDc7IG4rKykgeyBhaW0oKTsgY29uc3QgW2EsIGJdID0gZW5kcygpOyB2LnNwYW4gPSBjbGFtcCh2LnNwYW4gKiAoKGIgLSBhKSAvIChyaWdodCAtIGxlZnQpKSwgMTMsIDM0KTsgYWltKCk7IGNvbnN0IFtwLCBxXSA9IGVuZHMoKTsgdi5zeCA9IGNsYW1wKHYuc3ggKyAoKChsZWZ0ICsgcmlnaHQpIC8gMiAtIChwICsgcSkgLyAyKSAvIGN3KSAqIDIsIC0wLjMsIDEpOyB9XHJcbiAgICAgIHYuc3BhbiA9IChNYXRoLm1heCh2LnNwYW4sIGNoIC8gOTIpICogMS4wNikgLyBuZWFyOyB2LnN4ICs9IDAuMDI7IGZvciAobGV0IG4gPSAwOyBuIDwgNTsgbisrKSB7IGFpbSgpOyB2LnN5ID0gY2xhbXAodi5zeSArICgoYXRfKC1XIC8gMiArIDEsIDAuNTUpWzFdIC0gKGNoIC0gMTYpKSAvIGNoKSAqIDIsIC0wLjgsIDAuOCk7IH1cclxuICAgIH0gZWxzZSBmb3IgKGxldCBuID0gMDsgbiA8IDY7IG4rKykgeyBhaW0oKTsgY29uc3QgYSA9IGF0XygtNS43LCA2KVswXSwgYiA9IGF0Xyg1LjcsIDYpWzBdOyB2LnNwYW4gPSBNYXRoLm1heCgxMiwgdi5zcGFuICogKChiIC0gYSkgLyAoY3cgLSAxMCkpKTsgYWltKCk7IHYuc3ggKz0gKChjdyAvIDIgLSAoYXRfKC01LjcsIDYpWzBdICsgYXRfKDUuNywgNilbMF0pIC8gMikgLyBjdykgKiAyOyB2LnN5ID0gY2xhbXAodi5zeSArICgoY2ggKiAwLjY2IC0gYXRfKDAsIDcuNClbMV0pIC8gY2gpICogLTIsIC0wLjYsIDAuNik7IH1cclxuICAgIHJldHVybiB2OyB9KTsgT2JqZWN0LmFzc2lnbih2aWV3LCBzaG90c1tjbGFtcChNYXRoLnJvdW5kKHN0LnMpLCAwLCBMQVNUKV0pO1xyXG4gIGlmIChkZXNrKSB7XHJcbiAgICBjb25zdCB0b3AgPSA3NCwgbG93ID0gMjIsIGdhcCA9IE1hdGgucm91bmQodmggKiAwLjMpLCBnZW8gPSBwYW5lbHMubWFwKChwLCBpKSA9PiB7IGNvbnN0IGggPSBwLm9mZnNldEhlaWdodCwgZml0cyA9IGggPD0gdmggLSB0b3AgLSBsb3csIHQgPSBmaXRzID8gKGkgPyBNYXRoLm1heCh0b3AsICh2aCAtIGgpIC8gMiArIDE0KSA6IE1hdGgubWF4KHRvcCwgKHZoIC0gaCkgLyAyKSkgOiB2aCAtIGxvdyAtIGgsIHVwID0gaSA/IGdhcCArIE1hdGgubWF4KDAsIHRvcCAtIDIwKSArIDQwIDogTWF0aC5tYXgodCwgdG9wKSwgZG93biA9IGkgPT09IExBU1QgPyBNYXRoLm1heCg2MCwgdmggKiAwLjI4KSA6IGdhcCwgSCA9IE1hdGgucm91bmQodXAgKyBoICsgSE9MRFtpXSAqIHZoICsgZG93biksIHNlYyA9IHNlY3NbaV07IHNlYy5zdHlsZS5oZWlnaHQgPSBIICsgJ3B4JzsgcC5zdHlsZS5tYXJnaW5Ub3AgPSBNYXRoLnJvdW5kKHVwKSArICdweCc7IHAuc3R5bGUubWFyZ2luQm90dG9tID0gTWF0aC5yb3VuZChkb3duKSArICdweCc7IHAuc3R5bGUuc2V0UHJvcGVydHkoJy0tdCcsIE1hdGgucm91bmQodCkgKyAncHgnKTsgY29uc3QgYmlnID0gc2VjLnF1ZXJ5U2VsZWN0b3IoJy5udW1lcmFsJyksIHJvb20gPSB1cCAtIE1hdGgubWF4KHQsIHRvcCkgLSAyMjsgaWYgKGJpZykgeyBiaWcuaGlkZGVuID0gcm9vbSA8IDkwOyBiaWcuc3R5bGUuZm9udFNpemUgPSBNYXRoLm1pbigzMDAsIHJvb20gLyAwLjg2KSArICdweCc7IH0gcmV0dXJuIHsgaCwgdCwgdXAsIGRvd24sIEggfTsgfSk7XHJcbiAgICBjb25zdCByZWwgPSBzZWNzLm1hcCgoZSkgPT4gZS5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKS50b3ApLCBZID0gc2Nyb2xsWTsgc3RvcHMgPSBnZW8ubWFwKChnLCBpKSA9PiAoeyBpbjogTWF0aC5tYXgoMCwgcmVsW2ldICsgWSArIGcudXAgLSBNYXRoLm1heChnLnQsIHRvcCkpLCBvdXQ6IHJlbFtpXSArIFkgKyBnLkggLSBnLmRvd24gLSBnLmggLSBnLnQgfSkpO1xyXG4gIH0gZWxzZSB7XHJcbiAgICBwYW5lbHMuZm9yRWFjaCgocCwgaSkgPT4geyBwLnN0eWxlLm1hcmdpblRvcCA9IHAuc3R5bGUubWFyZ2luQm90dG9tID0gc2Vjc1tpXS5zdHlsZS5oZWlnaHQgPSAnJzsgfSk7XHJcbiAgICBjb25zdCByZWwgPSBzZWNzLm1hcCgoZSkgPT4gZS5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKS50b3ApLCBZID0gc2Nyb2xsWSwgdG9wcyA9IHJlbC5tYXAoKHQpID0+IHQgKyBZKSwgbmV4dCA9IHNlY3MubWFwKChlLCBpKSA9PiAoZS5uZXh0RWxlbWVudFNpYmxpbmcgPyBlLm5leHRFbGVtZW50U2libGluZy5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKS50b3AgKyBZIDogdG9wc1tpXSArIGUub2Zmc2V0SGVpZ2h0KSk7IC8vIGluIHRoaXMgb3JkZXI6IGEgc2hvcnRlciBwYWdlIG1heSBoYXZlIG1vdmVkIHRoZSBzY3JvbGwgcG9zaXRpb25cclxuICAgIHN0b3BzID0gdG9wcy5tYXAoKHQsIGkpID0+IHsgY29uc3QgYWZ0ZXIgPSBzZWNzW2ldLnByZXZpb3VzRWxlbWVudFNpYmxpbmc/LmNsYXNzTGlzdC5jb250YWlucygncGxhaW4nKSAmJiBjaCA8IHZoID8gY2ggOiAwOyByZXR1cm4geyBpbjogaSA/IHQgKyBhZnRlciAtIChjaCA8IHZoID8gY2ggKyAodmggLSBjaCkgKiAwLjA4IDogdmggKiAwLjMpIDogMCwgb3V0OiBpIDwgTEFTVCA/IG5leHRbaV0gLSB2aCAqIDAuOTMgOiB0ICsgc2Vjc1tMQVNUXS5vZmZzZXRIZWlnaHQgLSB2aCB9OyB9KTsgc3RvcHNbTEFTVF0ub3V0ID0gTWF0aC5taW4oc3RvcHNbTEFTVF0ub3V0LCBzdG9wc1tMQVNUXS5pbiArIHZoICogMC41NSk7IHN0b3BzLmZvckVhY2goKHEsIGkpID0+IHsgaWYgKHEub3V0IDwgcS5pbiArIDQwKSBxLm91dCA9IHEuaW4gKyA0MDsgaWYgKGkgJiYgcS5pbiA8IHN0b3BzW2kgLSAxXS5vdXQgKyA2MCkgcS5pbiA9IHN0b3BzW2kgLSAxXS5vdXQgKyA2MDsgfSk7XHJcbiAgfVxyXG4gIC8vIHBsYWluIHBhZ2VzIHNsaWRlIG92ZXIgdGhlIG1hcDogd2hpbGUgdGhleSBoaWRlIGl0LCB0aGUgd2Fsa2VycyBza2lwIGFoZWFkXHJcbiAgY292ZXJzID0gc2Vjcy5tYXAoKGUpID0+IHsgY29uc3QgYSA9IGUubmV4dEVsZW1lbnRTaWJsaW5nOyBpZiAoIWE/LmNsYXNzTGlzdC5jb250YWlucygncGxhaW4nKSkgcmV0dXJuIG51bGw7IGxldCBiID0gYTsgd2hpbGUgKGIubmV4dEVsZW1lbnRTaWJsaW5nPy5jbGFzc0xpc3QuY29udGFpbnMoJ3BsYWluJykpIGIgPSBiLm5leHRFbGVtZW50U2libGluZzsgY29uc3QgZnJvbSA9IGEuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCkudG9wICsgc2Nyb2xsWTsgcmV0dXJuIHsgZnJvbSwgdG86IE1hdGgubWF4KGZyb20gKyAxLCBiLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpLmJvdHRvbSArIHNjcm9sbFkgLSB2aCkgfTsgfSk7XHJcbn1cclxuLy8gc2Nyb2xsIHBvc2l0aW9uIC0+IHsgczogcGxhY2Ugb24gdGhlIG1hcCBpbiBjaGFwdGVycywgaTogY2hhcHRlciBoZWxkIChvciBiZWluZyBsZWZ0KSwgcTogcHJvZ3Jlc3MgdGhyb3VnaCBpdHMgaG9sZCB9XHJcbmZ1bmN0aW9uIGxvY2F0ZSh5KSB7XHJcbiAgbGV0IGkgPSAwOyB3aGlsZSAoaSA8IExBU1QgJiYgeSA+PSBzdG9wc1tpICsgMV0uaW4pIGkrKzsgY29uc3QgYSA9IHN0b3BzW2ldLCBiID0gc3RvcHNbaSArIDFdO1xyXG4gIGlmICh5IDw9IGEub3V0IHx8ICFiKSByZXR1cm4geyBzOiBpLCBpLCBxOiBjbGFtcCgoeSAtIGEuaW4pIC8gKGEub3V0IC0gYS5pbikpLCBmOiAwIH07XHJcbiAgY29uc3QgYyA9IGNvdmVyc1tpXSwgZiA9IGMgPyAoeSA8IGMuZnJvbSA/IDAuMjggKiBjbGFtcCgoeSAtIGEub3V0KSAvIE1hdGgubWF4KDEsIGMuZnJvbSAtIGEub3V0KSkgOiB5IDw9IGMudG8gPyAwLjI4ICsgMC4yMiAqICgoeSAtIGMuZnJvbSkgLyAoYy50byAtIGMuZnJvbSkpIDogMC41ICsgMC41ICogY2xhbXAoKHkgLSBjLnRvKSAvIE1hdGgubWF4KDEsIGIuaW4gLSBjLnRvKSkpIDogY2xhbXAoKHkgLSBhLm91dCkgLyBNYXRoLm1heCgxLCBiLmluIC0gYS5vdXQpKTsgcmV0dXJuIHsgczogaSArIGYsIGksIHE6IDEsIGYsIGhpZDogISFjICYmIHkgPj0gYy5mcm9tICYmIHkgPD0gYy50byB9O1xyXG59XHJcbmNvbnN0IHRyYXZlbCA9IChpLCBmKSA9PiB7IGNvbnN0IGMgPSBjb3ZlcnNbaV0sIGEgPSBzdG9wc1tpXS5vdXQsIGIgPSBzdG9wc1tpICsgMV0uaW47IHJldHVybiAhYyA/IG1peChhLCBiLCBmKSA6IGYgPCAwLjI4ID8gbWl4KGEsIGMuZnJvbSwgZiAvIDAuMjgpIDogZiA8PSAwLjUgPyBtaXgoYy5mcm9tLCBjLnRvLCAoZiAtIDAuMjgpIC8gMC4yMikgOiBtaXgoYy50bywgYiwgKGYgLSAwLjUpICogMik7IH07XHJcbmNvbnN0IHBsYWNlID0gKFtpLCBxLCBmXSkgPT4gKGYgJiYgaSA8IExBU1QgPyB0cmF2ZWwoaSwgZikgOiBtaXgoc3RvcHNbaV0uaW4sIHN0b3BzW2ldLm91dCwgcSkpO1xyXG5jb25zdCByZWFkaW5nID0gKCkgPT4geyBsZXQgaSA9IDA7IHNlY3MuZm9yRWFjaCgoZSwgaykgPT4geyBpZiAoZS5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKS50b3AgPD0gaW5uZXJIZWlnaHQgKiAwLjUpIGkgPSBrOyB9KTsgcmV0dXJuIGk7IH07XHJcbmNvbnN0IE9MRCA9IHsgY2FtcDogJ2hvbWUnLCByaWRnZTogJ2FjaGlldmVtZW50cycsIGVkZ2U6ICdjb250YWN0JyB9OyAvLyBuYW1lcyB0aGVzZSBwbGFjZXMgaGFkIGJlZm9yZVxyXG5jb25zdCBhbmNob3IgPSAoKSA9PiB7IHRyeSB7IGNvbnN0IGlkID0gZGVjb2RlVVJJQ29tcG9uZW50KGxvY2F0aW9uLmhhc2guc2xpY2UoMSkpOyByZXR1cm4gaWQgPyBkb2N1bWVudC5nZXRFbGVtZW50QnlJZChPTERbaWRdID8/IGlkKSA6IG51bGw7IH0gY2F0Y2ggeyByZXR1cm4gbnVsbDsgfSB9O1xyXG5cclxuLy8gdGhlIG1haW4gbWVudSBmb2xsb3dzIHRoZSBwYWdlOyB0aGUgcm93IG9mIHBsYWNlcyBvbiB0aGUgbGVmdCBvbmx5IHNob3dzIHdoaWxlIGhlIHdhbGtzXHJcbmNvbnN0IG1lbnVzID0gWyQkKCcjbWVudSB1bCBhJyksICQkKCcudHJhaWwgLm1haW4gYScpXTsgbGV0IHBhcnRfID0gLTEsIHdhbGtpbmcgPSBudWxsO1xyXG5mdW5jdGlvbiBmb2xsb3cobmVhciwgaGlkKSB7IGxldCBrID0gMDsgbWFpbnMuZm9yRWFjaCgoZSwgaSkgPT4geyBpZiAoZS5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKS50b3AgPD0gaW5uZXJIZWlnaHQgKiAwLjQ1KSBrID0gaTsgfSk7IGlmIChrICE9PSBwYXJ0XykgeyBwYXJ0XyA9IGs7IGZvciAoY29uc3QgbSBvZiBtZW51cykgbS5mb3JFYWNoKChhLCBpKSA9PiAoaSA9PT0gayA/IGEuc2V0QXR0cmlidXRlKCdhcmlhLWN1cnJlbnQnLCAndHJ1ZScpIDogYS5yZW1vdmVBdHRyaWJ1dGUoJ2FyaWEtY3VycmVudCcpKSk7IH0gY29uc3QgdyA9IGsgPT09IDIgJiYgIWhpZCAmJiBzdC5zID4gMC44ICYmIG5lYXIgPCAxMjsgaWYgKHcgIT09IHdhbGtpbmcpIHsgd2Fsa2luZyA9IHc7IHJvb3QuY2xhc3NMaXN0LnRvZ2dsZSgnd2Fsa2luZycsIHcpOyB9IH1cclxuXHJcbi8vIC0tLS0tLS0tLS0gdGhlIHdhbGs6IGcgaXMgdGhlIGRpc3RhbmNlIGFsb25nIHRoZSB3aG9sZSBzaGVldCAtLS0tLS0tLS0tXHJcbmNvbnN0IHN0b3AgPSAoaSwgcSkgPT4gaSAqIEwgKyBTVEFORFtpZE9mKGkpXSArIChxIC0gMC41KSAqIDAuNywgdHJhaWxPZiA9IChpKSA9PiBFPy5yb29tc1tpZE9mKGkpXT8uaC50cmFpbDtcclxuZnVuY3Rpb24gd2FsayhnKSB7XHJcbiAgY29uc3QgaSA9IGNsYW1wKE1hdGguZmxvb3IoZyAvIEwpLCAwLCBMQVNUKSwgdyA9IGcgLSBpICogTCwgdCA9IHRyYWlsT2YoaSk7IGlmICghdCkgcmV0dXJuIFs0LCAwLCAtZ107IGxldCBrID0gMDsgd2hpbGUgKGsgPCB0Lmxlbmd0aCAtIDIgJiYgLXRbayArIDFdWzJdIDwgdykgaysrO1xyXG4gIGNvbnN0IGEgPSB0W2tdLCBiID0gdFtrICsgMV0sIHUgPSBjbGFtcCgodyArIGFbMl0pIC8gKGFbMl0gLSBiWzJdIHx8IDEpKTsgcmV0dXJuIFttaXgoYVswXSwgYlswXSwgdSksIG1peChhWzFdLCBiWzFdLCB1KSwgLWddO1xyXG59XHJcbmNvbnN0IGhlaWdodEF0ID0gKGksIHgsIHopID0+IHsgY29uc3QgbCA9IEU/LnJvb21zW2lkT2YoaSldPy5oLmx2OyBpZiAoIWwpIHJldHVybiAwOyBjb25zdCBhID0gY2xhbXAoTWF0aC5mbG9vcigoeCAvIFcgKyAwLjUpICogbC54KSwgMCwgbC54IC0gMSksIGIgPSBjbGFtcChNYXRoLmZsb29yKCgteiAvIEwpICogbC53KSwgMCwgbC53IC0gMSk7IHJldHVybiBwYXJzZUludChsLnNbYiAqIGwueCArIGFdLCAzNikgKiBUOyB9O1xyXG5cclxuLy8gLS0tLS0tLS0tLSBvbmUgZnJhbWUgLS0tLS0tLS0tLVxyXG5jb25zdCBwbGF5ZWQgPSBuZXcgU2V0KCksIGxlYXJuZWQgPSBuZXcgTWFwKCk7IGxldCBiZWF0ID0gMSAvIDYwLCBmaW5lID0gMCwgdHJpZXMgPSAwLCBzaW5jZSA9IDAsIG9wZW4gPSA5LCBsYXN0ID0gMCwgZHJhd24gPSAwLCBzbG93ID0gMCwgbGFzdFkgPSAwLCBidXN5ID0gMCwgZGlydHkgPSB0cnVlLCBoZXJlID0gLTEsIGxvb2sgPSBbMCwgMF0sIHR4ID0gMCwgdHkgPSAwO1xyXG5jb25zdCB3aGVyZSA9ICQoJyN3aGVyZScpLCBoZWFkcyA9IHBhbmVscy5tYXAoKHAsIGkpID0+IChpID8gJCgnaDInLCBwKSA6IG51bGwpKTsgY29uc3QgZmlsbXNfID0gcGFuZWxzLm1hcCgocCkgPT4gJCgnLmZpbG0nLCBwKSk7IGxldCBib29tID0gMDsgY29uc3QgcGFydHNBdCA9IHt9OyBsZXQgYnVzeU5hbWUgPSAtMSwgbmFtZU9mZiA9IGZhbHNlLCBiYW5kT2YgPSAtMTsgY29uc3QgbWUgPSB7IHlhdzogMC4yLCBzdGVwOiAwLCB2OiAwLCBnbzogMCwgaG9wOiAwLCB5OiAwLCBzeDogMCwgc2lkZTogdHJ1ZSB9LCBib3QgPSB7IHg6IDAsIHo6IDAsIHlhdzogMC4yLCBzdGVwOiAwLCBrOiAwLCB5OiAwLCBib3JuOiAtOSB9LCBkb3QgPSB7IHg6IDAuMywgejogLTcsIGh4OiAwLCBoejogLTcgfSwgcGVuID0geyB1OiAwLCBhdDogMCwgb3duOiBmYWxzZSwgbWU6IDAgfTtcclxuZXhwb3J0IGNvbnN0IHBva2UgPSAoKSA9PiB7IGJ1c3kgPSBwZXJmb3JtYW5jZS5ub3coKSArIDUwMDA7IGRpcnR5ID0gdHJ1ZTsgfTtcclxuY29uc3QgdHVybiA9IChhLCBiLCBrLCBkdCkgPT4geyBsZXQgZCA9IChiIC0gYSkgJSAoTWF0aC5QSSAqIDIpOyBpZiAoZCA+IE1hdGguUEkpIGQgLT0gTWF0aC5QSSAqIDI7IGlmIChkIDwgLU1hdGguUEkpIGQgKz0gTWF0aC5QSSAqIDI7IHJldHVybiBhICsgZCAqICgxIC0gTWF0aC5leHAoLWsgKiBkdCkpOyB9O1xyXG5cclxuZnVuY3Rpb24gZnJhbWUobm93KSB7XHJcbiAgaWYgKCFFKSByZXR1cm47IHJlcXVlc3RBbmltYXRpb25GcmFtZShmcmFtZSk7IGlmIChzdC5hd2F5KSB7IGxhc3QgPSBub3c7IHJldHVybjsgfSBjb25zdCB5ID0gc2Nyb2xsWSwgbW92ZWQgPSB5ICE9PSBsYXN0WSwgZHQgPSBNYXRoLm1pbigwLjA1LCAobm93IC0gbGFzdCkgLyAxMDAwIHx8IDAuMDE2KTsgaWYgKG1vdmVkKSB7IHBva2UoKTsgbGFzdFkgPSB5OyB9XHJcbiAgY29uc3QgYXdha2UgPSAhc3QucGF1c2VkIHx8IG5vdyA8IHN0Lndha2U7IGlmICghYXdha2UgJiYgIWRpcnR5KSB7IGxhc3QgPSBub3c7IHJldHVybjsgfSBpZiAobm93ID4gYnVzeSAmJiAobm93IC0gZHJhd24gPCAzMCB8fCBub3cgPiBidXN5ICsgNjAwMDApKSByZXR1cm47IC8vIDMwIGZwcyB3aGVuIG5vYm9keSBpcyBkb2luZyBhbnl0aGluZywgbm90aGluZyBhdCBhbGwgYWZ0ZXIgYSBtaW51dGVcclxuICBpZiAoYXdha2UpIHN0LmNsb2NrICs9IGR0OyBjb25zdCBUMCA9IHN0LmNsb2NrLCBoZWxkID0gdHVybmVkIHx8IHJvb3QuY2xpZW50V2lkdGggIT09IHZ3LCBQID0gaGVsZCA/IHsgczogc2VhdFswXSArIHNlYXRbMl0sIGk6IHNlYXRbMF0sIHE6IHNlYXRbMV0sIGY6IHNlYXRbMl0gfSA6IGxvY2F0ZSh5KTsgaWYgKCFoZWxkKSBzZWF0ID0gW1AuaSwgUC5xLCBQLmZdOyBpZiAoUC5oaWQpIHsgc3QucyA9IFAuczsgc3QuZyA9IG1peChzdG9wKFAuaSwgMSksIHN0b3AoUC5pICsgMSwgMCksIFAuZik7IGxhc3QgPSBub3c7IGRyYXduID0gbm93OyBkaXJ0eSA9IGZhbHNlOyBmb2xsb3coMCwgdHJ1ZSk7IGlmICghcm9vdC5jbGFzc0xpc3QuY29udGFpbnMoJ2NvdmVyZWQnKSkgcm9vdC5jbGFzc0xpc3QuYWRkKCdjb3ZlcmVkJywgJ3BsYWluLXBhZ2UnKTsgcm9vdC5jbGFzc0xpc3QucmVtb3ZlKCd3aGVyZScsICd1bmRlcicpOyBidXN5TmFtZSA9IC0xOyBuYW1lT2ZmID0gZmFsc2U7IHJvbGxfKCk7IHJldHVybjsgfSByb290LmNsYXNzTGlzdC5yZW1vdmUoJ2NvdmVyZWQnLCAncGxhaW4tcGFnZScpOyBsYXN0ID0gbm93OyBkcmF3biA9IG5vdzsgZGlydHkgPSBmYWxzZTtcclxuICBjb25zdCBnb2FsUyA9IHN0LnBhdXNlZCA/IChQLmYgPCAwLjUgPyBQLmkgOiBQLmkgKyAxKSA6IFAucywgZ29hbEcgPSBzdC5wYXVzZWQgPyBzdG9wKGdvYWxTLCAwLjUpIDogUC5mID8gbWl4KHN0b3AoUC5pLCAxKSwgc3RvcChQLmkgKyAxLCAwKSwgUC5mKSA6IHN0b3AoUC5pLCBQLnEpLCB3YXMgPSBzdC5nO1xyXG4gIGlmIChzdC5wYXVzZWQgfHwgTWF0aC5hYnMoZ29hbEcgLSBzdC5nKSA+IEwgKiAyLjUpIHsgc3QucyA9IGdvYWxTOyBzdC5nID0gZ29hbEc7IH0gZWxzZSB7IHN0LnMgPSBNYXRoLmFicyhnb2FsUyAtIHN0LnMpIDwgMC4wMDA0ID8gZ29hbFMgOiBkYW1wKHN0LnMsIGdvYWxTLCA5LCBkdCk7IHN0LmcgPSBNYXRoLmFicyhnb2FsRyAtIHN0LmcpIDwgMC4wMDIgPyBnb2FsRyA6IGRhbXAoc3QuZywgZ29hbEcsIDksIGR0KTsgaWYgKHN0LmcgIT09IGdvYWxHKSBkaXJ0eSA9IHRydWU7IH1cclxuICBzdC5pID0gUC5pOyBzdC5xID0gc3QucGF1c2VkICYmIFAuZiA+PSAwLjUgPyAwIDogUC5xOyBjb25zdCBzID0gc3QucywgbmVhciA9IGNsYW1wKE1hdGgucm91bmQocyksIDAsIExBU1QpLCBpZCA9IGlkT2YobmVhciksIHJlc3QgPSBNYXRoLmFicyhzIC0gbmVhcikgPCAwLjA1OyBpZiAoIXJlc3QpIHNpbmNlID0gVDA7IGNvbnN0IHN0YXkgPSBzdC5wYXVzZWQgPyA5IDogVDAgLSBzaW5jZTtcclxuICBmb2xsb3cobmVhciwgZmFsc2UpOyBpZiAobmVhciAhPT0gaGVyZSkgYXJyaXZlKG5lYXIpOyBpZiAocmVzdCAmJiAhc3QucGF1c2VkICYmIHN0YXkgPiAwLjkgJiYgb3BlbiA+IDEgJiYgIXBsYXllZC5oYXMobmVhcikpIHsgcGxheWVkLmFkZChuZWFyKTsgZGVtb3MuYXV0byhpZCk7IH1cclxuICBpZiAob3BlbiA8IDEpIG9wZW4gPSBzdC5wYXVzZWQgPyA5IDogb3BlbiArIChkdCAvIDIuNikgKiAoc3QucyA+IDAuMDMgPyA2IDogMSk7IGNvbnN0IG9wID0gb3BlbiA8IDEgPyAxIC0gKDEgLSBzbW9vdGgoMCwgMSwgb3BlbikpICoqIDEuNiA6IDE7XHJcbiAgaWYgKCF3aWRlLm1hdGNoZXMgfHwgY3cgPCB2dykgeyBjb25zdCBpID0gY2xhbXAoTWF0aC5mbG9vcihzKSwgMCwgTEFTVCksIGYgPSBzbW9vdGgoMC4zNSwgMC42NSwgcyAtIGkpLCBhID0gUEFMW2ldLCBiID0gUEFMW01hdGgubWluKExBU1QsIGkgKyAxKV07IGN2LnN0eWxlLmJhY2tncm91bmRDb2xvciA9IGByZ2IoJHthLm1hcCgodiwgaykgPT4gTWF0aC5yb3VuZChtaXgodiwgYltrXSwgZikgKiAyNTUpKS5qb2luKCcgJyl9KWA7IH1cclxuXHJcbiAgeyBjb25zdCBoID0gaGVhZHNbbmVhcl0sIHIgPSBoPy5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKSwgZ29uZSA9ICEhciAmJiByZXN0ICYmIHIuYm90dG9tIDwgKHdpZGUubWF0Y2hlcyA/IDY0IDogY3cgPCB2dyA/IDYwIDogY2ggKyA2KTsgeyBjb25zdCB0b3AgPSB3aWRlLm1hdGNoZXMgPyBbbmVhciAtIDEsIG5lYXIsIG5lYXIgKyAxXS5maW5kKChrKSA9PiB7IGNvbnN0IHEgPSBwYW5lbHNba10/LmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpOyByZXR1cm4gcSAmJiBxLnRvcCA8IDY0ICYmIHEuYm90dG9tID4gODsgfSkgOiB1bmRlZmluZWQsIHVuZGVyID0gdG9wICE9PSB1bmRlZmluZWQ7IGlmIChuYW1lT2ZmICE9PSB1bmRlcikgeyBuYW1lT2ZmID0gdW5kZXI7IHJvb3QuY2xhc3NMaXN0LnRvZ2dsZSgndW5kZXInLCB1bmRlcik7IH0gaWYgKHVuZGVyICYmIGJhbmRPZiAhPT0gdG9wKSB7IGJhbmRPZiA9IHRvcDsgcm9vdC5jbGFzc0xpc3QudG9nZ2xlKCdmaWxtLW9uJywgISFmaWxtc19bdG9wXSk7IHJvb3Quc3R5bGUuc2V0UHJvcGVydHkoJy0tYmFuZCcsIENIQVBURVJTW3RvcF0uYmcpOyB9IH0gaWYgKGJ1c3lOYW1lICE9PSAoZ29uZSA/IG5lYXIgOiAtMSkpIHsgYnVzeU5hbWUgPSBnb25lID8gbmVhciA6IC0xOyByb290LmNsYXNzTGlzdC50b2dnbGUoJ3doZXJlJywgZ29uZSk7IGlmIChnb25lKSB7IHdoZXJlLnRleHRDb250ZW50ID0gaC50ZXh0Q29udGVudDsgd2hlcmUuc3R5bGUuc2V0UHJvcGVydHkoJy0tdycsIENIQVBURVJTW25lYXJdLmluayk7IHdoZXJlLnN0eWxlLnNldFByb3BlcnR5KCctLWknLCBDSEFQVEVSU1tuZWFyXS5iZyk7IH0gfSB9XHJcblxyXG4gIC8vIHRoZSBjYW1lcmEgc3dheXMgYSBsaXR0bGUgYW5kIGZvbGxvd3MgdGhlIHBvaW50ZXIgYSBsaXR0bGVcclxuICB7IGNvbnN0IGkgPSBjbGFtcChNYXRoLmZsb29yKHMpLCAwLCBMQVNUKSwgYSA9IHNob3RzW2ldLCBiID0gc2hvdHNbTWF0aC5taW4oTEFTVCwgaSArIDEpXSwgZiA9IHNtb290aCgwLjEsIDAuOSwgcyAtIGkpOyBmb3IgKGNvbnN0IGsgaW4gYSkgdmlld1trXSA9IG1peChhW2tdLCBiW2tdLCBmKTsgfVxyXG4gIGNvbnN0IHNlZW4gPSBub3cgLyAxMDAwIC0gcHRyLnNlZW4sIFYgPSB7IC4uLnZpZXcgfTsgdHggPSBkYW1wKHR4LCBwdHIueCwgMTQsIGR0KTsgdHkgPSBkYW1wKHR5LCBwdHIueSwgMTQsIGR0KTsgaWYgKCFzdC5wYXVzZWQpIHsgVi55YXcgKz0gTWF0aC5zaW4oVDAgKiAwLjIxKSAqIDAuMDEyOyBWLnBpdGNoICs9IE1hdGguc2luKFQwICogMC4yOSkgKiAwLjAwNjsgaWYgKHB0ci5vbikgeyBWLnlhdyArPSAodHggLyB2dyAtIDAuNSkgKiAtMC4wNTsgVi5waXRjaCArPSAodHkgLyB2aCAtIDAuNSkgKiAwLjAzOyB9IH1cclxuICBjb25zdCBjcyA9IHMgKyAocmVzdCB8fCBQLmYgPyAwIDogMCkgKyAoUC5mID8gMCA6IChzdC5xIC0gMC41KSAqIDAuMDIpOyBjYW0gPSBjYW1lcmEoY3MsIFYpOyBFLmFpbShjYW0pO1xyXG4gIGNvbnN0IHdkID0gd29ybGQocywgTiwgLShzdC5nICsgMC4yKSwgb3ApLCBSID0gd2Qucm9sbCwgcmwgPSByb2xsKHMsIE4sIG9wKSwgdXAgPSAoeikgPT4gcmlzZUF0KFIsIHopOyBFLmJlZ2luKCk7XHJcblxyXG4gIC8vIHRoZSBzaGFkb3cgb2YgdGhlIHNoZWV0LCB0aGVuIGV2ZXJ5IHBhbmVsIHRoYXQgaXMgaW4gc2lnaHRcclxuICBjb25zdCB6MCA9IE1hdGgubWluKDYsIC0ocyAqIEwpICsgMTIpLCB6MSA9IHJsLno7IEUuZ2xvdyh0cnMoMC41NSwgLTAuMzUsICh6MCArIHoxKSAvIDIsIC1NYXRoLlBJIC8gMiwgMCwgMCwgVyAvIDIgKyAxLjAsIE1hdGgubWF4KDAuMSwgKHowIC0gejEpIC8gMiArIDAuNCksIDEpLCBbMCwgMCwgMF0sIDEsIDMsIDAuMTUsIDAuMDIsIDAuMzMpOyBFLmZsdXNoRngoKTtcclxuICBjb25zdCBsbyA9IE1hdGgubWF4KDAsIE1hdGguZmxvb3IocykgLSAxKSwgaGkgPSBNYXRoLm1pbihMQVNULCBNYXRoLmZsb29yKHMpICsgMik7IGZvciAobGV0IGkgPSBsbzsgaSA8PSBoaTsgaSsrKSBpZiAoYXQoaSkgPiBybC56KSBFLmxhbmQoaWRPZihpKSwgYXQoaSksIHdkLCBbVywgTF0pO1xyXG4gIEUuZ2xvdyh0cnMoMC4yNSwgMC4wMTUsIHJsLnogKyBybC5yICogMS4xLCAtTWF0aC5QSSAvIDIsIDAsIDAsIFcgLyAyLCBybC5yICogMS41LCAxKSwgWzAuMSwgMC4xNCwgMC4zXSwgMSwgMywgMC4wOCwgMC45LCAwLjM0KTtcclxuICBFLnB1dCgncm9sbCcsIHRycygwLCBybC5yLCBybC56LCAtcmwueiAvIHJsLnIsIDAsIDAsIFcsIHJsLnIsIHJsLnIpKTsgRS5mbHVzaChpZCwgdHJ1ZSk7XHJcblxyXG4gIC8vIEFyeWFuOiBmb2xsb3dzIHRoZSB3YWxrLCB0dXJucyByb3VuZCB3aGVuIGhlIHN0b3BzXHJcbiAgY29uc3QgZGcgPSBzdC5nIC0gd2FzLCBzcGVlZCA9IE1hdGguYWJzKGRnKSAvIGR0OyBtZS52ID0gZGFtcChtZS52LCBzcGVlZCwgMTAsIGR0KTsgbGV0IHAsIGhlYWQ7IGNvbnN0IGVkZ2UgPSBuZWFyID09PSBMQVNUICYmIHJlc3QgJiYgUy5saW5lLmxlbmd0aCA+IDE7XHJcbiAgaWYgKGVkZ2UpIHsgY29uc3QgbiA9IFMubGluZS5sZW5ndGggLSAxLCBnb2FsID0gTWF0aC5tYXgoMCwgbiAtIDQpOyBwZW4ubWUgPSBzdC5wYXVzZWQgPyBnb2FsIDogTWF0aC5taW4oZ29hbCwgcGVuLm1lICsgZHQgKiA3LjUpOyBjb25zdCBpID0gTWF0aC5mbG9vcihwZW4ubWUpLCBmID0gcGVuLm1lIC0gaSwgYSA9IFMubGluZVtpXSwgYiA9IFMubGluZVtNYXRoLm1pbihuLCBpICsgMSldOyBwID0gW21peChhWzBdLCBiWzBdLCBmKSwgMCwgbWl4KGFbMV0sIGJbMV0sIGYpICsgYXQoTEFTVCldOyBoZWFkID0gTWF0aC5hdGFuMihiWzBdIC0gYVswXSwgYlsxXSAtIGFbMV0pOyBtZS52ID0gcGVuLm1lIDwgZ29hbCAtIDAuMDUgPyAzIDogMDsgbWUuc3RlcCArPSBtZS52ICogZHQgKiAzLjI7IH0gZWxzZSB7IHBlbi5tZSA9IDA7IHAgPSB3YWxrKHN0LmcpOyBjb25zdCBhID0gd2FsayhzdC5nICsgMC4yNSksIGIgPSB3YWxrKHN0LmcgLSAwLjI1KTsgaGVhZCA9IE1hdGguYXRhbjIoYVswXSAtIGJbMF0sIGFbMl0gLSBiWzJdKSArIChkZyA8IDAgPyBNYXRoLlBJIDogMCk7IG1lLnN0ZXAgKz0gTWF0aC5taW4oc3BlZWQsIDkpICogZHQgKiAzLjA7IH1cclxuICBtZS5nbyA9IGRhbXAobWUuZ28sIG1lLnYgPiAwLjM1ID8gMSA6IDAsIDksIGR0KTsgY29uc3QgcHggPSBwWzBdLCBweiA9IHBbMl0sIGZpZyA9IDAuOCArIDAuMjIgKiBjbGFtcCgocyA8IDAuMyA/IDEyIDogcyAtIDEpIC8gMTApLCBkaXAgPSBvcGVuIDwgMSA/IGJhY2tPdXQoY2xhbXAoKG9wZW4gLSAwLjYyKSAvIDAuMykpIDogMSwgc2NyID0gcHJvamVjdChFLnZwLCBweCwgcFsxXSArIDEsIHB6LCBjdywgY2gpOyBtZS5zeCA9IHNjclswXTtcclxuICBjb25zdCBhaW0gPSBwdHIub24gJiYgc2VlbiA8IDIwID8gW2NsYW1wKCh0eCAtIGN4IC0gc2NyWzBdKSAvICh2dyAqIDAuMiksIC0xLCAxKSwgY2xhbXAoKHNjclsxXSAtIHR5KSAvIChjaCAqIDAuMyksIC0xLCAxKV0gOiBbLTAuNSwgMC4xXTsgbG9vayA9IFtkYW1wKGxvb2tbMF0sIGFpbVswXSwgNywgZHQpLCBkYW1wKGxvb2tbMV0sIGFpbVsxXSwgNywgZHQpXTtcclxuICBtZS55YXcgPSB0dXJuKG1lLnlhdywgbWUuZ28gPiAwLjUgPyBoZWFkIDogVi55YXcgKyAwLjEgKyBsb29rWzBdICogMC41NSwgbWUuZ28gPiAwLjUgPyAxMiA6IDYsIGR0KTsgbWUueSA9IE1hdGguYWJzKHBbMV0gLSBtZS55KSA+IDMgPyBwWzFdIDogZGFtcChtZS55LCBwWzFdLCAyMiwgZHQpO1xyXG4gIGNvbnN0IFIwID0gc3QucmVhY3QgJiYgVDAgPCBzdC5yZWFjdC51bnRpbCA/IHN0LnJlYWN0IDogbnVsbCwgcmsgPSBSMCA/IHNtb290aCgwLCAwLjE2LCBUMCAtIFIwLmF0KSAqICgxIC0gc21vb3RoKC0wLjMsIDAsIFQwIC0gUjAudW50aWwpKSA6IDA7IGxldCBwb3NlID0gc3RyaWRlKGJsZW5kKCdzdGFuZCcsICdzdGFuZCcsIDApLCBtZS5zdGVwLCBtZS5nbyksIGhvcCA9IG1lLmdvICogTWF0aC5hYnMoTWF0aC5zaW4obWUuc3RlcCkpICogMC4wNztcclxuICBpZiAobmVhciA9PT0gMSAmJiByZXN0ICYmICFzdC5wYXVzZWQpIHsgbGV0IGogPSAwOyBmb3IgKGxldCBpID0gMDsgaSA8IDM7IGkrKykgeyBjb25zdCBiID0gKChUMCArIGkgKiAxLjAzKSAlIDMuMSkgLyAxLjE1OyBpZiAoVDAgLSAoUy5kb3duW2ldID8/IC05OSkgPiA5ICYmIGIgPiAwLjUgJiYgYiA8IDEpIGogPSBNYXRoLm1heChqLCBNYXRoLnNpbigoYiAtIDAuNSkgKiAyICogTWF0aC5QSSkpOyB9IGhvcCArPSBqICogMC43NTsgcG9zZSA9IGJsZW5kKHBvc2UsICdjaGVlcicsIGogKiAwLjgpOyB9XHJcbiAgaWYgKHJrKSBwb3NlID0gYmxlbmQocG9zZSwgUjAucG9zZSwgcmspOyBtZS5ob3AgPSBob3A7IGNvbnN0IGxlYWQgPSBuZWFyID49IDkgfHwgbmVhciA9PT0gMCAmJiBzIDwgMC41O1xyXG4gIGlmIChkaXAgPiAwLjAzKSB7IHNoYWRlKHB4LCBtZS55ICogdXAocHopLCBweiwgMC42NiwgMC41ICogKDEgLSBNYXRoLm1pbigwLjYsIGhvcCkpKTsgYXJ5YW4oRSwgeyB4OiBweCwgeTogbWUueSAqIHVwKHB6KSArIDEuMDg1ICogZmlnICogZGlwICsgaG9wLCB6OiBweiwgeWF3OiBtZS55YXcsIHBvc2UsIHQ6IHN0LnBhdXNlZCAmJiAhYXdha2UgPyAxIDogVDAsIGxvb2ssIHM6IGZpZyAqIE1hdGgubWF4KDAuMDUsIGRpcCksIHBhY2s6IG5lYXIgPj0gNiB8fCBuZWFyID09PSAwICYmIHMgPCAwLjUsIGZsYWc6IGxlYWQsIHN0aWxsOiBzdC5wYXVzZWQgJiYgIWF3YWtlIH0pOyB9XHJcblxyXG4gIC8vIHRoZSByb2JvdDogZmluaXNoZWQgYXQgYmFzZSBjYW1wLCB0YWtlbiBhcGFydCBvbiB0aGUgd2F5IGJhY2sgdG8gMjAyMiwgcmVidWlsdCBvbmUgbGVzc29uIGF0IGEgdGltZVxyXG4gIGNvbnN0IGYwID0gcyA8IDEgPyBzIDogMSwgcGFzc2VkID0gcyA+IG5lYXIgKyAwLjEyLCBnb3QgPSBsZWFybmVkLmhhcyhuZWFyKSB8fCBwYXNzZWQ7IGlmIChuZWFyID4gMCAmJiByZXN0ICYmICFsZWFybmVkLmhhcyhuZWFyKSAmJiAoc3RheSA+IDEuNSB8fCBzdC5wYXVzZWQpKSB7IGxlYXJuZWQuc2V0KG5lYXIsIFQwKTsgaWYgKEdBSU5bbmVhcl0pIGJvdC5ib3JuID0gVDA7IGlmICghc3QucGF1c2VkKSBwb2tlKCk7IH1cclxuICBjb25zdCBuID0gbmVhciA9PT0gMCA/IDEyIDogbmVhciA9PT0gMSAmJiBzIDwgMSA/IE1hdGgucm91bmQobWl4KDEyLCAwLCBzbW9vdGgoMC41MiwgMC44LCBmMCkpKSA6IGdvdCA/IGhhcyhuZWFyKSA6IGhhcyhuZWFyIC0gMSksIGxpZXMgPSBuZWFyID09PSAxICYmIG4gPCAxICYmIHMgPiAwLjgsIG9mZiA9IEJPVFtpZF07XHJcbiAgY29uc3QgYmVuY2ggPSBpZCA9PT0gJ2JlbmNoJywgd2FudEIgPSBiZW5jaCAmJiByZXN0ICYmIChzdGF5ID4gMC45IHx8IHN0LnBhdXNlZCkgPyAxIDogMDsgYm9vbSA9IHN0LnBhdXNlZCA/IHdhbnRCIDogZGFtcChib29tLCB3YW50Qiwgd2FudEIgPyAzLjIgOiA3LCBkdCk7IGlmIChNYXRoLmFicyhib29tIC0gd2FudEIpID4gMC4wMDMpIGRpcnR5ID0gdHJ1ZTsgeyBsZXQgYngsIGJ6OyBpZiAoZWRnZSkgeyBjb25zdCBpID0gTWF0aC5tYXgoMCwgcGVuLm1lIC0gNS44KSwgayA9IE1hdGguZmxvb3IoaSksIGEgPSBTLmxpbmVba10sIGIgPSBTLmxpbmVbTWF0aC5taW4oUy5saW5lLmxlbmd0aCAtIDEsIGsgKyAxKV07IGJ4ID0gbWl4KGFbMF0sIGJbMF0sIGkgLSBrKTsgYnogPSBtaXgoYVsxXSwgYlsxXSwgaSAtIGspICsgYXQoTEFTVCk7IGlmIChwZW4ubWUgPCAxKSB7IGJ4ID0gcHggKyBvZmZbMF07IGJ6ID0gcHogKyBvZmZbMV07IH0gfSBlbHNlIGlmIChsaWVzKSB7IGJ4ID0gd2FsayhMICsgU1RBTkQuYmVhY2gpWzBdICsgb2ZmWzBdOyBieiA9IC0oTCArIFNUQU5ELmJlYWNoKSArIG9mZlsxXTsgfSBlbHNlIHsgY29uc3QgYiA9IHdhbGsoc3QuZyAtIDEuNzUpLCBrID0gbWUuZ287IGJ4ID0gbWl4KHB4ICsgb2ZmWzBdLCBiWzBdIC0gMC4xNSwgayk7IGJ6ID0gbWl4KHB6ICsgb2ZmWzFdLCBiWzJdLCBrKTsgfVxyXG4gICAgY29uc3QgZmFyID0gTWF0aC5oeXBvdChieCAtIGJvdC54LCBieiAtIGJvdC56KSA+IDc7IGNvbnN0IG94ID0gYm90LngsIG96ID0gYm90Lno7IGJvdC54ID0gZmFyIHx8IHN0LnBhdXNlZCA/IGJ4IDogZGFtcChib3QueCwgYngsIDksIGR0KTsgYm90LnogPSBmYXIgfHwgc3QucGF1c2VkID8gYnogOiBkYW1wKGJvdC56LCBieiwgOSwgZHQpOyBjb25zdCB2ID0gZmFyID8gMCA6IE1hdGguaHlwb3QoYm90LnggLSBveCwgYm90LnogLSBveikgLyBkdDsgYm90LmsgPSBkYW1wKGJvdC5rLCB2ID4gMC40ID8gMSA6IDAsIDksIGR0KTsgYm90LnN0ZXAgKz0gTWF0aC5taW4odiwgOSkgKiBkdCAqIDQuMjtcclxuICAgIGNvbnN0IGJpID0gY2xhbXAoTWF0aC5mbG9vcigtYm90LnogLyBMKSwgMCwgTEFTVCksIGh5ID0gTWF0aC5tYXgoaGVpZ2h0QXQoYmksIGJvdC54LCBib3QueiAtIGF0KGJpKSksIE1hdGguYWJzKGJvdC56IC0gcHopIDwgMS42ICYmIChpZCA9PT0gJ2NhbnlvbicpID8gcFsxXSA6IDApOyBib3QueSA9IE1hdGguYWJzKGh5IC0gYm90LnkpID4gMyA/IGh5IDogZGFtcChib3QueSwgaHksIDE2LCBkdCk7IGJvdC55YXcgPSB0dXJuKGJvdC55YXcsIGJvdC5rID4gMC41ID8gTWF0aC5hdGFuMihib3QueCAtIG94LCBib3QueiAtIG96KSA6IFYueWF3IC0gMC4xNSArIChuID49IDMgPyBsb29rWzBdICogMC4zNSA6IDApLCA4LCBkdCk7XHJcbiAgICBjb25zdCBwb3AgPSBUMCAtIGJvdC5ib3JuLCBqdW1wID0gcG9wIDwgMC43ID8gTWF0aC5zaW4oY2xhbXAocG9wIC8gMC43KSAqIE1hdGguUEkpICogMC41NSA6IDAsIHUgPSBvcGVuIDwgMSA/IGJhY2tPdXQoY2xhbXAoKG9wZW4gLSAwLjc0KSAvIDAuMjQpKSA6IDEsIGRheSA9IENIQVBURVJTW25lYXJdLmlkLCBwYWludCA9IG5lYXIgPj0gNSAmJiBuID49IDUgPyBoZXhMaW4oUEFJTlRbZGF5XSkgOiBWRVJNSUxJT047IGJvdC5wYWludCA9IChib3QucGFpbnQgPz8gcGFpbnQpLm1hcCgoYywgaSkgPT4gKHN0LnBhdXNlZCA/IHBhaW50W2ldIDogZGFtcChjLCBwYWludFtpXSwgNSwgZHQpKSk7XHJcbiAgICBpZiAodSA+IDAuMDMpIHsgc2hhZGUoYm90LngsIGJvdC55ICogdXAoYm90LnopLCBib3QueiwgMC42LCAwLjUpOyByb2JvdChFLCB7IGJvb20sIGhvdDogUy5wYXJ0LCBhdDogYm9vbSA+IDAuMDIgPyBwYXJ0c0F0IDogbnVsbCwgeDogYm90LngsIHk6IGJvdC55ICogdXAoYm90LnopICsganVtcCwgejogYm90LnosIHlhdzogYm90LnlhdywgczogbWl4KDEuMTgsIDEuNSwgYm9vbSkgKiB1ICogKHBvcCA8IDAuNSA/IDEgKyAwLjE4ICogTWF0aC5zaW4oKHBvcCAvIDAuNSkgKiBNYXRoLlBJKSA6IDEpLCB0OiBUMCwgbiwgazogYm90LmssIHN0ZXA6IGJvdC5zdGVwLCBsb29rOiBuID49IDMgPyBkb3RMb29rKGR0KSA6IFswLjEsIDBdLCBwYWludDogYm90LnBhaW50LCB0YWxrOiBUMCAtIFMuc2F5QXQgPCAyLjQgPyAxIDogMCwgYXJtczogcmsgJiYgbiA+PSA3ID8gW1stMC41LCAwLjQ1LCAwLjNdLCBbMC41LCAwLjQ1LCAwLjNdXSA6IG5lYXIgPT09IDAgJiYgcmVzdCA/IFtbLTAuNTYsIC0wLjI0LCAwLjE0XSwgWzAuNjIsIDAuNDIgKyBNYXRoLnNpbihUMCAqIDYpICogMC4wOCwgMC4yXV0gOiB1bmRlZmluZWQgfSk7IH1cclxuICAgIGlmIChwb3AgPiAwICYmIHBvcCA8IDAuOSkgRS5nbG93KHRycyhib3QueCwgYm90LnkgKiB1cChib3QueikgKyAwLjA1LCBib3QueiwgLU1hdGguUEkgLyAyLCAwLCAwLCAwLjQgKyBwb3AgKiAxLjgsIDAuNCArIHBvcCAqIDEuOCwgMSksIFsxLCAwLjc4LCAwLjI1XSwgMCwgMiwgMC43MiwgMC4yLCAwLjkgKiAoMSAtIHBvcCAvIDAuOSkpOyB9XHJcbiAgRS5mbHVzaChpZCk7XHJcblxyXG4gIC8vIGxpZmUgaW4gdGhlIHBhbmVscyBhcm91bmQgaGltXHJcbiAgUy50YWdzLmxlbmd0aCA9IDA7IGZvciAobGV0IGkgPSBNYXRoLm1heCgwLCBuZWFyIC0gMSk7IGkgPD0gTWF0aC5taW4oTEFTVCwgbmVhciArIDEpOyBpKyspIHsgY29uc3QgYyA9IGlkT2YoaSk7IGlmICghRS5yb29tc1tjXSB8fCAhTElGRVtjXSB8fCBhdChpKSA8IHJsLnogfHwgTWF0aC5hYnMoaSAtIHMpID4gMC45KSBjb250aW51ZTsgY29uc3QgSyA9IHBhaW50ZXIoRSwgUik7IEsuc2V0KGkpOyBMSUZFW2NdKEssIHsgRSwgdDogVDAsIHN0aWxsOiBzdC5wYXVzZWQsIG1haW46IGkgPT09IG5lYXIgJiYgcmVzdCAmJiBvcGVuID4gMSwgc3RheSwgaGltOiBbcHgsIG1lLnksIHB6IC0gYXQoaSldLCBib3Q6IFtib3QueCwgYm90LnksIGJvdC56IC0gYXQoaSldLCBib29tLCBwYXJ0czogcGFydHNBdCwgaG9wLCBzcG90czogRS5yb29tc1tjXS5oLnNwb3RzLCB5OiAoeCwgeikgPT4gaGVpZ2h0QXQoaSwgeCwgeiksIHdhbGs6ICh3KSA9PiB7IGNvbnN0IHEgPSB3YWxrKGkgKiBMICsgdyk7IHJldHVybiBbcVswXSwgcVsxXSwgLXddOyB9LCBkb3Q6IGMgPT09ICdoYW5kcycgJiYgaSA9PT0gbmVhciA/IHBvaW50ZXIoaSwgZHQpIDogbnVsbCB9LCBFKTsgRS5mbHVzaChjKTsgfVxyXG4gIGlmIChuZWFyID09PSBMQVNUICYmIHJlc3QpIHNrZXRjaChkdCwgc3RheSk7IGlmIChuZWFyID4gMCAmJiBUMCAtIGJvdC5ib3JuIDwgMy40ICYmIGxlYXJuZWQuZ2V0KG5lYXIpID09PSBib3QuYm9ybiAmJiBHQUlOW25lYXJdICYmIGJ1YmJsZS5oaWRkZW4pIFMudGFncy5wdXNoKHsgcDogW2JvdC54LCBib3QueSAqIHVwKGJvdC56KSArIDIuMjUsIGJvdC56XSwgdGV4dDogJysgJyArIEdBSU5bbmVhcl0sIGtpbmQ6ICdnb29kJyB9KTsgaWYgKHJlc3QgJiYgc3RheSA+IDEuMiAmJiBzdGF5IDwgNSAmJiBBTFNPW25lYXJdICYmICFzdC5wYXVzZWQpIFMudGFncy5wdXNoKHsgcDogW3B4LCBtZS55ICogdXAocHopICsgMi41ICogZmlnIC8gMC45OCArIDAuMjUsIHB6XSwgdGV4dDogQUxTT1tuZWFyXSwga2luZDogJ2dvb2QnIH0pOyBoaW50KG5lYXIsIHJlc3QsIHN0YXkpOyBpZiAocyA+IDAuNSAmJiBzIDwgMC44NikgUy50YWdzLnB1c2goeyBwOiBbcHgsIG1lLnkgKyAyLjc1LCBwel0sIHRleHQ6ICdCYWNrIHRvIDIwMjInIH0pO1xyXG4gIEUuZmx1c2hGeCgpOyBob3Zlcihub3cpOyBsYWJlbHMobmVhciwgdXAsIFQwKTtcclxuICAvLyBkcm9wIHJlc29sdXRpb24gaWYgdGhlIG1hY2hpbmUgY2Fubm90IGtlZXAgdXAgd2l0aCBpdHMgb3duIGRpc3BsYXksIGFuZCB0cnkgYWdhaW4gbGF0ZXJcclxuICBpZiAobm93IDwgYnVzeSAmJiBkdCA8IDAuMDUpIHsgc2xvdyA9IHNsb3cgKiAwLjk2ICsgKGR0ID4gTWF0aC5tYXgoYmVhdCwgMSAvIDYwKSAqIDEuNCA/IDAuMDQgOiAwKTsgZmluZSA9IHNsb3cgPCAwLjA4ID8gZmluZSArIGR0IDogMDsgaWYgKHNsb3cgPiAwLjYgJiYgcXVhbGl0eSA+IDAuNSkgc2hhcnBlbihxdWFsaXR5ICogMC44KTsgZWxzZSBpZiAoZmluZSA+IDggJiYgcXVhbGl0eSA8IDEgJiYgdHJpZXMgPCAyKSB7IHRyaWVzKys7IHNoYXJwZW4oTWF0aC5taW4oMSwgcXVhbGl0eSAqIDEuMjUpKTsgfSB9XHJcbn1cclxuY29uc3Qgc2hhZGUgPSAoeCwgeSwgeiwgciwgaykgPT4gRS5nbG93KHRycyh4ICsgciAqIDAuMjIsIHkgKyAwLjAzLCB6LCAtTWF0aC5QSSAvIDIsIDAsIDAsIHIsIHIgKiAwLjgsIDEpLCBbMC4wMiwgMC4wMiwgMC4wN10sIDEsIDAsIDAuMSwgMCwgayk7XHJcbi8vIHRoZSBleWUgZ29lcyBhIHNldmVudGggb2YgdGhlIHdheSB0byB0aGUgcG9pbnRlciBlYWNoIGZyYW1lLCBsaWtlIHRoZSByZWFsIEhvdmVyIFBvaW50ZXJcclxuY29uc3QgZXllQXQgPSBbMCwgMF07IGZ1bmN0aW9uIGRvdExvb2soZHQpIHsgY29uc3QgYiA9IHByb2plY3QoRS52cCwgYm90LngsIGJvdC55ICsgMSwgYm90LnosIGN3LCBjaCksIGcgPSBwdHIub24gPyBbY2xhbXAoKHB0ci54IC0gY3ggLSBiWzBdKSAvICh2dyAqIDAuMTYpLCAtMSwgMSksIGNsYW1wKChiWzFdIC0gcHRyLnkpIC8gKGNoICogMC4yNiksIC0xLCAxKV0gOiBbTWF0aC5zaW4oc3QuY2xvY2sgKiAwLjYpICogMC42LCAwLjFdLCBrID0gMSAtICg2IC8gNykgKiogKGR0ICogNjApOyBleWVBdFswXSArPSAoZ1swXSAtIGV5ZUF0WzBdKSAqIGs7IGV5ZUF0WzFdICs9IChnWzFdIC0gZXllQXRbMV0pICogazsgcmV0dXJuIGV5ZUF0OyB9XHJcbmZ1bmN0aW9uIHBvaW50ZXIoaSwgZHQpIHsgY29uc3QgZyA9IHB0ci5vbiAmJiAhcHRyLmJsb2NrZWQgJiYgcGVyZm9ybWFuY2Uubm93KCkgLyAxMDAwIC0gcHRyLnNlZW4gPCA2ID8gZ3JvdW5kKGNhbSwgcHRyLnggLSBjeCwgcHRyLnksIGN3LCBjaCwgNCAqIFQpIDogbnVsbCwgYSA9IHN0LmNsb2NrICogMC44OyBkb3QuaHggPSBnID8gY2xhbXAoZ1swXSwgLTUsIDUpIDogMC42ICsgTWF0aC5zaW4oYSkgKiAyLjY7IGRvdC5oeiA9IGcgPyBjbGFtcChnWzFdIC0gYXQoaSksIC05LjYsIC0yLjgpIDogLTYgKyBNYXRoLnNpbihhICogMS43KSAqIDEuNzsgY29uc3QgayA9IDEgLSAoNiAvIDcpICoqIChkdCAqIDYwKTsgZG90LnggKz0gKGRvdC5oeCAtIGRvdC54KSAqIGs7IGRvdC56ICs9IChkb3QuaHogLSBkb3QueikgKiBrOyByZXR1cm4gZG90OyB9XHJcblxyXG4vLyAtLS0tLS0tLS0tIHRoZSBsYXN0IHBhbmVsOiB0aGUgdmlzaXRvciBkcmF3cyB0aGUgbmV4dCBwYXJ0IG9mIHRoZSBtYXAgLS0tLS0tLS0tLVxyXG5jb25zdCBTVEFSVCA9IFswLjYsIC00LjldOyBleHBvcnQgY29uc3QgcnViID0gKCkgPT4geyBTLmxpbmUgPSBbWy4uLlNUQVJULCBzdC5jbG9ja11dOyBwZW4ubWUgPSAwOyBwZW4udSA9IDA7IHBlbi5vd24gPSB0cnVlOyBwb2tlKCk7IH07XHJcbmZ1bmN0aW9uIHNrZXRjaChkdCwgc3RheSkge1xyXG4gIGlmICghUy5saW5lLmxlbmd0aCkgeyBTLmxpbmUgPSBbWy4uLlNUQVJULCBzdC5jbG9ja11dOyBwZW4udSA9IDA7IHBlbi5vd24gPSBmYWxzZTsgfSBjb25zdCBlID0gUy5saW5lW1MubGluZS5sZW5ndGggLSAxXTsgbGV0IHRvID0gbnVsbDsgY29uc3QgbGl2ZSA9IHB0ci5vbiAmJiAhcHRyLmJsb2NrZWQgJiYgcGVyZm9ybWFuY2Uubm93KCkgLyAxMDAwIC0gcHRyLnNlZW4gPCAwLjUgPyBncm91bmQoY2FtLCBwdHIueCAtIGN4LCBwdHIueSwgY3csIGNoLCAwKSA6IG51bGw7XHJcbiAgaWYgKGxpdmUgJiYgTWF0aC5hYnMobGl2ZVswXSkgPCA2ICYmIGxpdmVbMV0gLSBhdChMQVNUKSA8IC0yLjIgJiYgbGl2ZVsxXSAtIGF0KExBU1QpID4gLTE2KSB7IHRvID0gW2xpdmVbMF0sIGxpdmVbMV0gLSBhdChMQVNUKV07IHBlbi5vd24gPSB0cnVlOyB9IGVsc2UgaWYgKCFwZW4ub3duICYmIHN0YXkgPiAwLjggJiYgcGVuLnUgPCAxKSB7IHBlbi51ID0gTWF0aC5taW4oMSwgcGVuLnUgKyBkdCAvIDYpOyB0byA9IFswLjYgLSA0LjcgKiBNYXRoLnNpbihwZW4udSAqIDQuMykgKyBwZW4udSAqIDEuNiwgLTQuOSAtIHBlbi51ICogNC40IC0gTWF0aC5zaW4ocGVuLnUgKiA5KSAqIDAuNV07IH1cclxuICBpZiAoc3QucGF1c2VkICYmICFsaXZlKSByZXR1cm47IGlmICh0bykgeyBsZXQgbiA9IDAsIFt4LCB6XSA9IGU7IHdoaWxlIChuKysgPCAzKSB7IGNvbnN0IGQgPSBNYXRoLmh5cG90KHRvWzBdIC0geCwgdG9bMV0gLSB6KTsgaWYgKGQgPCAwLjI2KSBicmVhazsgeCArPSAoKHRvWzBdIC0geCkgLyBkKSAqIDAuMjQ7IHogKz0gKCh0b1sxXSAtIHopIC8gZCkgKiAwLjI0OyBTLmxpbmUucHVzaChbeCwgeiwgc3QuY2xvY2tdKTsgfSB3aGlsZSAoUy5saW5lLmxlbmd0aCA+IDMzMCkgeyBTLmxpbmUuc2hpZnQoKTsgcGVuLm1lID0gTWF0aC5tYXgoMCwgcGVuLm1lIC0gMSk7IH0gcG9rZSgpOyB9XHJcbn1cclxuXHJcbi8vIGRyYXcgaW50byBhIGNvcm5lciBvZiB0aGUgY2FudmFzIGFuZCBzdHJldGNoIHRoYXQgY29ybmVyOiBpdHMgc2l6ZSBuZXZlciBjaGFuZ2VzLCBzbyBub3RoaW5nIGZsaWNrZXJzIGFuZCBTYWZhcmkga2VlcHMgaXRzIHBpY3R1cmVcclxuZnVuY3Rpb24gc2hhcnBlbihxKSB7IHF1YWxpdHkgPSBxOyBzbG93ID0gZmluZSA9IDA7IEUucXVhbGl0eSA9IHE7IGN2LnN0eWxlLnRyYW5zZm9ybSA9IGBzY2FsZSgkezEgLyBxfSlgOyB9XHJcbmxldCB0aWR5ID0gKCkgPT4ge307IGZ1bmN0aW9uIGFycml2ZShpKSB7IGhlcmUgPSBpOyB0aWR5KCk7IHN0LnJlYWN0ID0gbnVsbDsgbGlua3MuZm9yRWFjaCgoYSwgaykgPT4geyBhLmNsYXNzTGlzdC50b2dnbGUoJ2dvdCcsIGsgPCBpIC0gMSk7IGsgPT09IGkgLSAxID8gYS5zZXRBdHRyaWJ1dGUoJ2FyaWEtY3VycmVudCcsICd0cnVlJykgOiBhLnJlbW92ZUF0dHJpYnV0ZSgnYXJpYS1jdXJyZW50Jyk7IH0pOyAkKCdtZXRhW25hbWU9dGhlbWUtY29sb3JdJykuY29udGVudCA9IENIQVBURVJTW2ldLmJnOyBjdi5zdHlsZS50b3VjaEFjdGlvbiA9IGkgPT09IExBU1QgPyAnbm9uZScgOiAnJzsgZGVtb3MuZW50ZXIoaWRPZihpKSk7IHBva2UoKTsgfVxyXG5cclxuLy8gYWZ0ZXIgYSB3aGlsZSwgb25lIHRoaW5nIHRoYXQgY2FuIGJlIHByZXNzZWQgc2F5cyBzbywgdW50aWwgc29tZWJvZHkgaGFzIHByZXNzZWQgc29tZXRoaW5nIGhlcmVcclxuY29uc3QgcHJlc3NlZCA9IG5ldyBTZXQoKTsgbGV0IGhpbnRlZCA9IG51bGw7XHJcbmZ1bmN0aW9uIGhpbnQobmVhciwgcmVzdCwgc3RheSkge1xyXG4gIGlmICghcmVzdCB8fCBzdC5wYXVzZWQgfHwgc3RheSA8IDcgfHwgc3RheSA+IDEzIHx8IHByZXNzZWQuaGFzKG5lYXIpIHx8IHN0LmhvdCkgeyBoaW50ZWQgPSBudWxsOyByZXR1cm47IH1cclxuICBpZiAoIWhpbnRlZCkgeyBsZXQgZmFyID0gMDsgZm9yIChjb25zdCBoIG9mIHNwb3RzKSB7IGlmIChoLmF0ICE9PSBpZE9mKG5lYXIpIHx8ICFoLnJ1biB8fCAhaC50aXApIGNvbnRpbnVlOyBjb25zdCB3ID0gdHlwZW9mIGgucCA9PT0gJ2Z1bmN0aW9uJyA/IGgucCgpIDogaC5wOyBpZiAoIXcpIGNvbnRpbnVlOyBjb25zdCBxID0gcHJvamVjdChFLnZwLCB3WzBdLCB3WzFdLCB3WzJdICsgYXQobmVhciksIGN3LCBjaCk7IGlmIChxWzBdIDwgY3cgKiAwLjQyICYmIHdpZGUubWF0Y2hlcyB8fCBxWzBdIDwgNDAgfHwgcVswXSA+IGN3IC0gNzAgfHwgcVsxXSA8IDExMCB8fCBxWzFdID4gY2ggLSA5MCkgY29udGludWU7IGNvbnN0IGQgPSBNYXRoLm1pbihjdyAqIDAuMiwgTWF0aC5oeXBvdChxWzBdIC0gbWUuc3gsIHFbMV0gLSBjaCAqIDAuNSkpOyBpZiAoZCA+IGZhcikgeyBmYXIgPSBkOyBoaW50ZWQgPSBoOyB9IH0gfVxyXG4gIGlmIChoaW50ZWQpIHsgY29uc3QgdyA9IHR5cGVvZiBoaW50ZWQucCA9PT0gJ2Z1bmN0aW9uJyA/IGhpbnRlZC5wKCkgOiBoaW50ZWQucDsgaWYgKHcpIFMudGFncy5wdXNoKHsgcDogW3dbMF0sIHdbMV0gKyBoaW50ZWQuciAqIDAuNzUsIHdbMl0gKyBhdChuZWFyKV0sIHRleHQ6IChtYXRjaE1lZGlhKCcoaG92ZXI6IG5vbmUpJykubWF0Y2hlcyA/ICdUYXA6ICcgOiAnQ2xpY2s6ICcpICsgaGludGVkLnRpcC50b0xvd2VyQ2FzZSgpLCBraW5kOiAnaGludCcgfSk7IH1cclxufVxyXG5cclxuLy8gLS0tLS0tLS0tLSB3b3JkcyBwaW5uZWQgdG8gdGhpbmdzIG9uIHRoZSBtYXAgLS0tLS0tLS0tLVxyXG5jb25zdCB0YWdzID0gJCgnI3RhZ3MnKSwgYnViYmxlID0gJCgnI2J1YmJsZScpLCBwb29sID0gW107XHJcbmZ1bmN0aW9uIGxhYmVscyhuZWFyLCB1cCwgVDApIHtcclxuICBjb25zdCBweCA9IGNoIC8gdmlldy5zcGFuLCBrZXB0ID0gW10sIHBpbnMgPSBweCA+IDM0ID8gUy50YWdzIDogUy50YWdzLmZpbHRlcigocCkgPT4gKHAua2luZCAmJiBwLmtpbmQgIT09ICdtb3JlJykgfHwgKGtlcHQucHVzaChwKSwga2VwdC5sZW5ndGggPCAyKSk7IC8vIHNtYWxsIHNjcmVlbnM6IHRoZSBsYWJlbCB0aGF0IG1hdHRlcnMgYW5kIHR3byBtb3JlXHJcbiAgcGlucy5mb3JFYWNoKChwLCBpKSA9PiB7IGNvbnN0IGVsID0gKHBvb2xbaV0gPz89IHRhZ3MuYXBwZW5kQ2hpbGQoZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpKSksIHEgPSBwcm9qZWN0KEUudnAsIC4uLnAucCwgY3csIGNoKSwgdyA9IGVsLm9mZnNldFdpZHRoIC8gMiArIDYsIHggPSBjbGFtcChxWzBdICsgY3gsIGN4ICsgdywgY3ggKyBjdyAtIHcpOyBpZiAoZWwudGV4dENvbnRlbnQgIT09IHAudGV4dCkgZWwudGV4dENvbnRlbnQgPSBwLnRleHQ7IGlmIChlbC5jbGFzc05hbWUgIT09IHAua2luZCkgZWwuY2xhc3NOYW1lID0gcC5raW5kID8/ICcnOyBlbC5oaWRkZW4gPSBxWzFdIDwgKHB4ID4gMzQgPyAyNCA6IDkyKSB8fCBxWzFdID4gY2g7IGVsLnN0eWxlLnRyYW5zZm9ybSA9IGB0cmFuc2xhdGUoJHt4LnRvRml4ZWQoMSl9cHgsICR7cVsxXS50b0ZpeGVkKDEpfXB4KSB0cmFuc2xhdGUoLTUwJSwgLTEwMCUpYDsgfSk7XHJcbiAgZm9yIChsZXQgaSA9IHBpbnMubGVuZ3RoOyBpIDwgcG9vbC5sZW5ndGg7IGkrKykgcG9vbFtpXS5oaWRkZW4gPSB0cnVlO1xyXG4gIGNvbnN0IGEgPSBUMCAtIFMuc2F5QXQsIG9uID0gUy5zYXkgJiYgYSA+IDAgJiYgYSA8IChTLnNheUZvciA/PyA2KSAmJiBvcGVuID4gMTsgaWYgKGJ1YmJsZS5oaWRkZW4gPT09ICEhb24pIGJ1YmJsZS5oaWRkZW4gPSAhb247IGlmIChvbikgeyBpZiAoYnViYmxlLnRleHRDb250ZW50ICE9PSBTLnNheSkgYnViYmxlLnRleHRDb250ZW50ID0gUy5zYXk7IGNvbnN0IHEgPSBwcm9qZWN0KEUudnAsIGJvdC54LCBib3QueSAqIHVwKGJvdC56KSArIDIuMSwgYm90LnosIGN3LCBjaCksIGsgPSBzdC5wYXVzZWQgPyAxIDogYmFja091dChjbGFtcChhIC8gMC4zKSksIHcgPSBidWJibGUub2Zmc2V0V2lkdGg7IGlmIChNYXRoLmFicyhxWzBdIC0gbWUuc3gpID4gMTQpIG1lLnNpZGUgPSBxWzBdIDwgbWUuc3g7IGNvbnN0IGxlZnQgPSBtZS5zaWRlOyBidWJibGUuY2xhc3NMaXN0LnRvZ2dsZSgnbGVmdCcsIGxlZnQpOyBidWJibGUuc3R5bGUudHJhbnNmb3JtID0gYHRyYW5zbGF0ZSgke2NsYW1wKGxlZnQgPyBxWzBdICsgY3ggLSB3ICsgMzQgOiBxWzBdICsgY3ggLSAzMiwgY3ggKyA4LCBjeCArIGN3IC0gdyAtIDgpLnRvRml4ZWQoMSl9cHgsICR7TWF0aC5tYXgocVsxXSAtIDEwLCBidWJibGUub2Zmc2V0SGVpZ2h0ICsgNjIpLnRvRml4ZWQoMSl9cHgpIHRyYW5zbGF0ZVkoLTEwMCUpIHNjYWxlKCR7ay50b0ZpeGVkKDMpfSlgOyBidWJibGUuc3R5bGUudHJhbnNmb3JtT3JpZ2luID0gbGVmdCA/ICdjYWxjKDEwMCUgLSAyOHB4KSAxMDAlJyA6ICcyOHB4IDEwMCUnOyB9XHJcbn1cclxuXHJcbi8vIC0tLS0tLS0tLS0gdGhpbmdzIHlvdSBjYW4gcHJlc3Mgb24gdGhlIG1hcCBpdHNlbGYgLS0tLS0tLS0tLVxyXG5jb25zdCB0aXAgPSAkKCcjdGlwJyk7IGxldCBzcG90cyA9IFtdO1xyXG5mdW5jdGlvbiBob3Zlcihub3cpIHtcclxuICBsZXQgYmVzdCA9IG51bGw7IGlmIChwdHIub24gJiYgIXB0ci5ibG9ja2VkICYmIG5vdyAvIDEwMDAgLSBwdHIuc2VlbiA8IDgpIHsgY29uc3QgbmVhciA9IE1hdGgucm91bmQoc3Qucyk7IGlmIChNYXRoLmFicyhzdC5zIC0gbmVhcikgPCAwLjA1KSB7IGxldCBkID0gMTsgZm9yIChjb25zdCBoIG9mIHNwb3RzKSB7IGlmIChpZE9mKG5lYXIpICE9PSBoLmF0KSBjb250aW51ZTsgY29uc3QgdyA9IHR5cGVvZiBoLnAgPT09ICdmdW5jdGlvbicgPyBoLnAoKSA6IGgucDsgaWYgKCF3KSBjb250aW51ZTsgY29uc3QgcCA9IHByb2plY3QoRS52cCwgd1swXSwgd1sxXSwgd1syXSArIGF0KG5lYXIpLCBjdywgY2gpLCBrID0gTWF0aC5oeXBvdChwWzBdICsgY3ggLSBwdHIueCwgcFsxXSAtIHB0ci55KSAvICgoaC5yICogY2gpIC8gdmlldy5zcGFuKTsgaWYgKGsgPCBkKSB7IGQgPSBrOyBiZXN0ID0geyAuLi5oLCBzeDogcFswXSArIGN4LCBzeTogcFsxXSB9OyB9IH0gfSB9XHJcbiAgaWYgKGJlc3Q/LmtleSAhPT0gc3QuaG90Py5rZXkpIHsgc3QuaG90Py5vdmVyPy4oZmFsc2UpOyBiZXN0Py5vdmVyPy4odHJ1ZSk7IHJvb3Quc3R5bGUuY3Vyc29yID0gYmVzdD8ucnVuID8gJ3BvaW50ZXInIDogJyc7IH0gc3QuaG90ID0gYmVzdDtcclxuICBjb25zdCB0YWcgPSBiZXN0Py50aXAgPyBiZXN0IDogbnVsbDsgaWYgKHRhZyAmJiB0aXAudGV4dENvbnRlbnQgIT09IHRhZy50aXApIHRpcC50ZXh0Q29udGVudCA9IHRhZy50aXA7IGlmICh0aXAuY2xhc3NMaXN0LmNvbnRhaW5zKCdvbicpICE9PSAhIXRhZykgdGlwLmNsYXNzTGlzdC50b2dnbGUoJ29uJywgISF0YWcpO1xyXG4gIGlmICh0YWcpIHRpcC5zdHlsZS50cmFuc2Zvcm0gPSBgdHJhbnNsYXRlKCR7TWF0aC5yb3VuZChjbGFtcCh0YWcuc3gsIGN4ICsgOTAsIGN4ICsgY3cgLSA5MCkpfXB4LCAke01hdGgucm91bmQodGFnLnN5IC0gKHRhZy5yICogY2gpIC8gdmlldy5zcGFuKX1weCkgdHJhbnNsYXRlKC01MCUsIC0xMTAlKWA7XHJcbn1cclxuY29uc3QgT0ZGID0gJy5wYW5lbCwgLmJhciwgLnRyYWlsLCAucGxhaW4sIGZvb3RlciwgI3BhdXNlLCAuZ2FtZScsIG1vdmUgPSAoZSkgPT4geyBwdHIueCA9IGUuY2xpZW50WDsgcHRyLnkgPSBlLmNsaWVudFk7IGlmICghcHRyLm9uKSB7IHR4ID0gcHRyLng7IHR5ID0gcHRyLnk7IH0gcHRyLm9uID0gdHJ1ZTsgcHRyLnNlZW4gPSBwZXJmb3JtYW5jZS5ub3coKSAvIDEwMDA7IHB0ci5ibG9ja2VkID0gISFlLnRhcmdldC5jbG9zZXN0Py4oT0ZGKTsgcG9rZSgpOyB9O1xyXG5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybW92ZScsIChlKSA9PiB7IGlmIChlLnBvaW50ZXJUeXBlICE9PSAndG91Y2gnKSBtb3ZlKGUpOyBlbHNlIGlmIChoZXJlID09PSBMQVNUICYmIGUudGFyZ2V0ID09PSBjdikgeyBtb3ZlKGUpOyBwdHIuYmxvY2tlZCA9IGZhbHNlOyB9IH0sIHsgcGFzc2l2ZTogdHJ1ZSB9KTsgYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcnVwJywgKGUpID0+IHsgaWYgKGUucG9pbnRlclR5cGUgPT09ICd0b3VjaCcpIHB0ci5vbiA9IGZhbHNlOyB9KTtcclxucm9vdC5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybGVhdmUnLCAoKSA9PiB7IHB0ci5vbiA9IGZhbHNlOyBkaXJ0eSA9IHRydWU7IH0pO1xyXG5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChlKSA9PiB7IGlmICghRSB8fCBlLnRhcmdldC5jbG9zZXN0KCcucGFuZWwsIC5iYXIsIC50cmFpbCwgLnBsYWluLCBmb290ZXIsIGEsIGJ1dHRvbiwgaW5wdXQsIHRleHRhcmVhLCAuZ2FtZScpKSByZXR1cm47IGlmIChlLnBvaW50ZXJUeXBlID09PSAndG91Y2gnIHx8ICFwdHIub24pIHsgcHRyLnggPSBlLmNsaWVudFg7IHB0ci55ID0gZS5jbGllbnRZOyBjb25zdCBvbiA9IHB0ci5vbiwgc2VlbiA9IHB0ci5zZWVuOyBwdHIub24gPSB0cnVlOyBwdHIuYmxvY2tlZCA9IGZhbHNlOyBwdHIuc2VlbiA9IHBlcmZvcm1hbmNlLm5vdygpIC8gMTAwMDsgaG92ZXIocGVyZm9ybWFuY2Uubm93KCkpOyBwdHIub24gPSBvbjsgcHRyLnNlZW4gPSBzZWVuOyB9IGlmIChzdC5ob3Q/LnJ1bikgcHJlc3NlZC5hZGQoTWF0aC5yb3VuZChzdC5zKSk7IHN0LmhvdD8ucnVuPy4oKTsgcG9rZSgpOyB9KTtcclxuXHJcbi8vIGEgYm94IHRoYXQgZ2V0cyB0aGUgZm9jdXMgaXMgc2hvd24gd2hvbGUsIGFsc28gaW4gYSBwYW5lbCBsb25nZXIgdGhhbiB0aGUgc2NyZWVuXHJcbmRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ2ZvY3VzaW4nLCAoZSkgPT4geyBpZiAoIUUgfHwgIWUudGFyZ2V0LmNsb3Nlc3Q/LignLnBhbmVsJykgfHwgZS50YXJnZXQuY2xhc3NMaXN0LmNvbnRhaW5zKCdwYW5lbCcpKSByZXR1cm47IHNldFRpbWVvdXQoKCkgPT4geyBjb25zdCBsb3cgPSBlLnRhcmdldC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKS5ib3R0b20gLSBpbm5lckhlaWdodCArIDE0OyBpZiAobG93ID4gMCkgc2Nyb2xsQnkoeyB0b3A6IGxvdywgYmVoYXZpb3I6ICdpbnN0YW50JyB9KTsgfSwgODApOyB9KTtcclxuXHJcbi8vIC0tLS0tLS0tLS0gY29udHJvbHMgLS0tLS0tLS0tLVxyXG5jb25zdCBwYXVzZSA9ICQoJyNwYXVzZScpLCBmaWxtcyA9ICQkKCcuZmlsbSB2aWRlbycpLCBpblZpZXcgPSBuZXcgU2V0KCksIHJvbGxfID0gKCkgPT4gZmlsbXMuZm9yRWFjaCgodikgPT4geyBpZiAoaW5WaWV3Lmhhcyh2KSAmJiAhc3QucGF1c2VkICYmICFzdC5hd2F5ICYmICFkb2N1bWVudC5oaWRkZW4pIHYucGxheT8uKCkuY2F0Y2goKCkgPT4ge30pOyBlbHNlIGlmICghdi5wYXVzZS5oZWxkKSB2LnBhdXNlKCk7IH0pO1xyXG5jb25zdCBzZXRQYXVzZWQgPSAocCkgPT4geyBzdC5wYXVzZWQgPSBwOyBwYXVzZS5kYXRhc2V0LnBhdXNlZCA9IHA7IHBhdXNlLnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsIHAgPyAnUGxheSBtb3Rpb24nIDogJ1BhdXNlIG1vdGlvbicpOyAkKCdzcGFuJywgcGF1c2UpLnRleHRDb250ZW50ID0gcCA/ICdQbGF5JyA6ICdQYXVzZSc7IGZpbG1zLmZvckVhY2goKHYpID0+IHsgdi5jb250cm9scyA9IHA7IH0pOyByb2xsXygpOyBkaXJ0eSA9IHRydWU7IH07XHJcbnBhdXNlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gc2V0UGF1c2VkKCFzdC5wYXVzZWQpKTsgY2FsbS5hZGRFdmVudExpc3RlbmVyKCdjaGFuZ2UnLCAoKSA9PiBzZXRQYXVzZWQoY2FsbS5tYXRjaGVzKSk7XHJcbmlmICgnSW50ZXJzZWN0aW9uT2JzZXJ2ZXInIGluIHdpbmRvdykgeyBjb25zdCBpbyA9IG5ldyBJbnRlcnNlY3Rpb25PYnNlcnZlcigoZXMpID0+IHsgZXMuZm9yRWFjaCgoZSkgPT4gKGUuaXNJbnRlcnNlY3RpbmcgPyBpblZpZXcuYWRkKGUudGFyZ2V0KSA6IGluVmlldy5kZWxldGUoZS50YXJnZXQpKSk7IHJvbGxfKCk7IH0sIHsgdGhyZXNob2xkOiAwLjM1IH0pOyBmaWxtcy5mb3JFYWNoKCh2KSA9PiBpby5vYnNlcnZlKHYpKTsgfSBkb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCd2aXNpYmlsaXR5Y2hhbmdlJywgcm9sbF8pO1xyXG4kJCgnLmZpbG0gLmJpZycpLmZvckVhY2goKGIpID0+IGIuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7IGNvbnN0IHYgPSAkKCd2aWRlbycsIGIuY2xvc2VzdCgnLmZpbG0nKSk7ICh2LnJlcXVlc3RGdWxsc2NyZWVuID8/IHYud2Via2l0RW50ZXJGdWxsc2NyZWVuKT8uY2FsbCh2KT8uY2F0Y2g/LigoKSA9PiB7fSk7IHYucGxheSgpLmNhdGNoKCgpID0+IHt9KTsgfSkpOyBmaWxtcy5mb3JFYWNoKCh2KSA9PiB2LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4geyBpZiAoIXYuY29udHJvbHMpIHYucGF1c2VkID8gdi5wbGF5KCkgOiB2LnBhdXNlKCk7IH0pKTtcclxuc2V0UGF1c2VkKHN0LnBhdXNlZCk7XHJcbmNvbnN0IHRyYWlsID0gJCgnI3NoZWV0JyksIG1lbnUgPSAkKCcudGFnLm9wZW4nKSwgb3Blbk1hcCA9IChvKSA9PiB7IHRyYWlsLmNsYXNzTGlzdC50b2dnbGUoJ29wZW4nLCBvKTsgbWVudS5zZXRBdHRyaWJ1dGUoJ2FyaWEtZXhwYW5kZWQnLCBvKTsgfTtcclxubWVudS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IG9wZW5NYXAoIXRyYWlsLmNsYXNzTGlzdC5jb250YWlucygnb3BlbicpKSk7IHRyYWlsLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKGUpID0+IHsgaWYgKGUudGFyZ2V0LmNsb3Nlc3QoJ2EnKSkgeyBvcGVuTWFwKGZhbHNlKTsgfSB9KTsgYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiB7IGlmIChlLmtleSA9PT0gJ0VzY2FwZScgJiYgdHJhaWwuY2xhc3NMaXN0LmNvbnRhaW5zKCdvcGVuJykpIHsgb3Blbk1hcChmYWxzZSk7IG1lbnUuZm9jdXMoKTsgfSB9KTtcclxuXHJcbi8vIC0tLS0tLS0tLS0gZGVtb3MgLS0tLS0tLS0tLVxyXG5jb25zdCBzYXkgPSAodGV4dCwgc2VjID0gNikgPT4geyBTLnNheSA9IHRleHQ7IFMuc2F5QXQgPSBzdC5jbG9jazsgUy5zYXlGb3IgPSBzZWM7IH0sIGRlbW9zID0gaW5pdERlbW9zKHsgc3QsIFMsIHNheSwgcnViLCBtYWlsLCBwYXJ0c0F0LCByb29tOiAoaWQpID0+IEU/LnJvb21zW2lkXT8uaCwgaGVpZ2h0OiAoaWQsIHgsIHopID0+IGhlaWdodEF0KENIQVBURVJTLmZpbmRJbmRleCgoYykgPT4gYy5pZCA9PT0gaWQpLCB4LCB6KSwgdXJsOiAoZikgPT4gZiArIChWRVJTSU9OID8gJz92PScgKyBWRVJTSU9OIDogJycpLCB3YWtlOiAoc2VjKSA9PiB7IHN0Lndha2UgPSBwZXJmb3JtYW5jZS5ub3coKSArIHNlYyAqIDEwMDA7IHBva2UoKTsgfSwgYWN0OiAocG9zZSwgc2VjKSA9PiB7IHN0LnJlYWN0ID0geyBwb3NlLCBhdDogc3QuY2xvY2ssIHVudGlsOiBzdC5jbG9jayArIHNlYyB9OyB9IH0pOyBzcG90cyA9IGRlbW9zLnNwb3RzO1xyXG5cclxuaW5pdEdhbWUoeyB1cmw6IChmKSA9PiBmICsgKFZFUlNJT04gPyAnP3Y9JyArIFZFUlNJT04gOiAnJyksIGJ1c3k6IChvbikgPT4geyBzdC5hd2F5ID0gb247IHJvbGxfKCk7IHBva2UoKTsgfSwgb3ZlcjogKCkgPT4gc2F5KCdUaG9zZSB3ZXJlIG15IGNvdXNpbnMuJywgNikgfSk7XHJcblxyXG4vLyAtLS0tLS0tLS0tIHJlbWVtYmVyIHRoZSBwbGFjZSwgc28gcmVsb2FkIGFuZCBCYWNrIHJldHVybiB0byB0aGUgc2FtZSBzdGVwIC0tLS0tLS0tLS1cclxuaWYgKCdzY3JvbGxSZXN0b3JhdGlvbicgaW4gaGlzdG9yeSkgaGlzdG9yeS5zY3JvbGxSZXN0b3JhdGlvbiA9ICdtYW51YWwnO1xyXG5jb25zdCBtYXJrID0gKCkgPT4geyBjb25zdCBQID0gRSAmJiBzdG9wcy5sZW5ndGggPyBsb2NhdGUoc2Nyb2xsWSkgOiB7IGk6IHJlYWRpbmcoKSwgcTogMC4yLCBmOiAwIH07IHRyeSB7IGhpc3RvcnkucmVwbGFjZVN0YXRlKHsgLi4uaGlzdG9yeS5zdGF0ZSwgYXQ6IFtQLmksIFAucSwgUC5mXSB9LCAnJyk7IH0gY2F0Y2ggeyAvKiBwcml2YXRlIG1vZGVzICovIH0gfTtcclxuLy8gbGlua3MgZ2xpZGUgb25seSBvbmNlIHRoZSBwYWdlIGhhcyBzZXR0bGVkOiBhIGJyb3dzZXIgc3RpbGwgZ2xpZGluZyB0byAjY2hhcHRlciB3b3VsZCBjYXJyeSBvbiBwYXN0IG91ciBvd24ganVtcFxyXG5jb25zdCBnbGlkZSA9ICgpID0+IHsgaWYgKGRvY3VtZW50LnJlYWR5U3RhdGUgPT09ICdjb21wbGV0ZScpIHNldFRpbWVvdXQoKCkgPT4gcm9vdC5jbGFzc0xpc3QuYWRkKCdnbGlkZScpLCA2MCk7IGVsc2UgYWRkRXZlbnRMaXN0ZW5lcignbG9hZCcsIGdsaWRlLCB7IG9uY2U6IHRydWUgfSk7IH07XHJcbmNvbnN0IGdvID0gKHRvKSA9PiB7IGlmICh0byAmJiBFKSBzY3JvbGxUbyh7IHRvcDogcGxhY2UodG8pLCBiZWhhdmlvcjogJ2luc3RhbnQnIH0pOyBlbHNlICh0byA/IHNlY3NbdG9bMF1dIDogYW5jaG9yKCkpPy5zY3JvbGxJbnRvVmlldyh7IGJlaGF2aW9yOiAnaW5zdGFudCcgfSk7IH07XHJcbi8vIG9uIHRoZSBtYXAgYSBsaW5rIGxhbmRzIHdoZXJlIHRoZSBjaGFwdGVyIGhhcyBzZXR0bGVkLCBub3QgYXQgdGhlIHRvcCBvZiBpdHMgc2VjdGlvblxyXG5kb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChlKSA9PiB7IGNvbnN0IGEgPSBlLnRhcmdldC5jbG9zZXN0Py4oJ2FbaHJlZl49XCIjXCJdJyk7IGlmICghYSkgcmV0dXJuOyBtYXJrKCk7IGlmIChlLmN0cmxLZXkgfHwgZS5tZXRhS2V5IHx8IGUuc2hpZnRLZXkgfHwgZS5hbHRLZXkgfHwgZS5idXR0b24pIHJldHVybjsgY29uc3QgdG8gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZChhLmdldEF0dHJpYnV0ZSgnaHJlZicpLnNsaWNlKDEpKTsgaWYgKCF0byB8fCAhRSB8fCAhc3RvcHMubGVuZ3RoKSByZXR1cm47IGlmICh0by5jbGFzc0xpc3QuY29udGFpbnMoJ3BsYWluJykpIHsgZS5wcmV2ZW50RGVmYXVsdCgpOyBoaXN0b3J5LnB1c2hTdGF0ZSh7fSwgJycsICcjJyArIHRvLmlkKTsgY29uc3QgeSA9IHRvLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpLnRvcCArIHNjcm9sbFkgKyAxOyBzY3JvbGxUbyh7IHRvcDogeSwgYmVoYXZpb3I6IHN0LnBhdXNlZCB8fCBNYXRoLmFicyh5IC0gc2Nyb2xsWSkgPiBpbm5lckhlaWdodCAqIDMgPyAnaW5zdGFudCcgOiAnc21vb3RoJyB9KTsgdG8udGFiSW5kZXggPSAtMTsgdG8uZm9jdXMoeyBwcmV2ZW50U2Nyb2xsOiB0cnVlIH0pOyByZXR1cm47IH0gY29uc3QgaSA9IHNlY3MuaW5kZXhPZih0byk7IGlmIChpIDwgMCB8fCAhd2lkZS5tYXRjaGVzKSByZXR1cm47IGUucHJldmVudERlZmF1bHQoKTsgaGlzdG9yeS5wdXNoU3RhdGUoeyBhdDogW2ksIDAuMTIsIDBdIH0sICcnLCAnIycgKyBzZWNzW2ldLmlkKTsgc2Nyb2xsVG8oeyB0b3A6IHBsYWNlKFtpLCBpID8gMC4xMiA6IDAsIDBdKSwgYmVoYXZpb3I6IHN0LnBhdXNlZCB8fCBNYXRoLmFicyhpIC0gc3QucykgPiAyLjUgPyAnaW5zdGFudCcgOiAnc21vb3RoJyB9KTsgcGFuZWxzW2ldLnRhYkluZGV4ID0gLTE7IHBhbmVsc1tpXS5mb2N1cyh7IHByZXZlbnRTY3JvbGw6IHRydWUgfSk7IH0sIHRydWUpO1xyXG5sZXQgc3RpbGwgPSAwOyBhZGRFdmVudExpc3RlbmVyKCdzY3JvbGwnLCAoKSA9PiB7IGNsZWFyVGltZW91dChzdGlsbCk7IHN0aWxsID0gc2V0VGltZW91dChtYXJrLCAyNTApOyB9LCB7IHBhc3NpdmU6IHRydWUgfSk7IGFkZEV2ZW50TGlzdGVuZXIoJ3BhZ2VoaWRlJywgKCkgPT4geyBtYXJrKCk7IHRyeSB7IHNlc3Npb25TdG9yYWdlLnNldEl0ZW0oJ2F0JywgSlNPTi5zdHJpbmdpZnkoaGlzdG9yeS5zdGF0ZT8uYXQgPz8gbnVsbCkpOyB9IGNhdGNoIHsgLyogcHJpdmF0ZSBtb2RlcyAqLyB9IH0pOyBhZGRFdmVudExpc3RlbmVyKCdwb3BzdGF0ZScsIChlKSA9PiBnbyhlLnN0YXRlPy5hdCkpO1xyXG5cclxuLy8gLS0tLS0tLS0tLSBzdGFydDogd29yZHMgZmlyc3QsIHRoZSBtYXAgd2hlbiBpdCBpcyByZWFkeSwgc3RpbGwgcGljdHVyZXMgaWYgaXQgbmV2ZXIgaXMgLS0tLS0tLS0tLVxyXG5mdW5jdGlvbiBmbGF0KHdoeSkge1xyXG4gIGNvbnN0IHRvID0gcm9vdC5jbGFzc0xpc3QuY29udGFpbnMoJ2xpdmUnKSA/IFtoZXJlLCAwLCAwXSA6IHNjcm9sbFkgPiA0MCA/IG51bGwgOiBoaXN0b3J5LnN0YXRlPy5hdDsgRSA9IG51bGw7IHJvb3QuY2xhc3NMaXN0LnJlbW92ZSgnbGl2ZScpOyByb290LmNsYXNzTGlzdC5hZGQoJ2ZsYXQnKTsgdGlwLmNsYXNzTGlzdC5yZW1vdmUoJ29uJyk7IGJ1YmJsZS5oaWRkZW4gPSB0cnVlOyBwb29sLmZvckVhY2goKHApID0+IHsgcC5oaWRkZW4gPSB0cnVlOyB9KTsgcGFuZWxzLmZvckVhY2goKHAsIGkpID0+IHsgcC5zdHlsZS5tYXJnaW5Ub3AgPSBwLnN0eWxlLm1hcmdpbkJvdHRvbSA9IHNlY3NbaV0uc3R5bGUuaGVpZ2h0ID0gJyc7IH0pOyBpZiAocXVlcnkuaGFzKCdkZWJ1ZycpKSBjb25zb2xlLndhcm4oJ2ZsYXQ6Jywgd2h5KTtcclxuICByb290LmNsYXNzTGlzdC5yZW1vdmUoJ2dsaWRlJyk7IGlmICh0bz8uWzBdIHx8IGFuY2hvcigpKSBnbyh0byk7IGdsaWRlKCk7IHNldEludGVydmFsKCgpID0+IHsgc3QuY2xvY2sgKz0gMC4xOyBjb25zdCBpID0gcmVhZGluZygpOyBzdC5zID0gc3QuaSA9IGk7IGlmIChpICE9PSBoZXJlKSBhcnJpdmUoaSk7IH0sIDEwMCk7XHJcbn1cclxuLy8gYSByZWxvYWQgY2FuIGNvbWUgZmFzdGVyIHRoYW4gdGhlIGJyb3dzZXIga2VlcHMgdGhlIGxhc3Qgc3RlcCwgc28gdGhhdCBvbmUgaXMgcmVtZW1iZXJlZCBzZXBhcmF0ZWx5XHJcbmNvbnN0IGFnYWluXyA9ICgpID0+IHsgdHJ5IHsgcmV0dXJuIHBlcmZvcm1hbmNlLmdldEVudHJpZXNCeVR5cGUoJ25hdmlnYXRpb24nKVswXT8udHlwZSA9PT0gJ3JlbG9hZCcgPyBKU09OLnBhcnNlKHNlc3Npb25TdG9yYWdlLmdldEl0ZW0oJ2F0JykpIDogbnVsbDsgfSBjYXRjaCB7IHJldHVybiBudWxsOyB9IH07XHJcbmFzeW5jIGZ1bmN0aW9uIHN0YXJ0KCkge1xyXG4gIGlmIChxdWVyeS5oYXMoJ2ZsYXQnKSB8fCB0eXBlb2YgRGVjb21wcmVzc2lvblN0cmVhbSA9PT0gJ3VuZGVmaW5lZCcpIHJldHVybiBmbGF0KCd1bnN1cHBvcnRlZCcpO1xyXG4gIGRwciA9IE1hdGgubWluKGRldmljZVBpeGVsUmF0aW8gfHwgMSwgMik7IGN2LndpZHRoID0gTWF0aC5yb3VuZCgoY3YuY2xpZW50V2lkdGggfHwgcm9vdC5jbGllbnRXaWR0aCkgKiBkcHIpOyBjdi5oZWlnaHQgPSBNYXRoLnJvdW5kKChjdi5jbGllbnRIZWlnaHQgfHwgaW5uZXJIZWlnaHQpICogZHByKTsgLy8gdGhlIHJpZ2h0IHNpemUgZnJvbSB0aGUgc3RhcnQsIHNvIG5vdGhpbmcgaGFzIHRvIGJlIHRocm93biBhd2F5XHJcbiAgdHJ5IHsgRSA9IGNyZWF0ZUVuZ2luZShjdiwgcXVlcnkuaGFzKCdnbCcpKTsgfSBjYXRjaCAoZSkgeyBpZiAocXVlcnkuaGFzKCdkZWJ1ZycpKSBjb25zb2xlLmVycm9yKGUpOyBFID0gbnVsbDsgfSBpZiAoIUUpIHJldHVybiBmbGF0KCdubyB3ZWJnbCcpO1xyXG4gIGN2LmFkZEV2ZW50TGlzdGVuZXIoJ3dlYmdsY29udGV4dGxvc3QnLCAoZSkgPT4geyBlLnByZXZlbnREZWZhdWx0KCk7IGlmIChFKSBmbGF0KCdjb250ZXh0IGxvc3QnKTsgfSk7XHJcbiAgY29uc3QgdiA9IFZFUlNJT04gPyAnP3Y9JyArIFZFUlNJT04gOiAnJywgbG9hZCA9IChpKSA9PiBFLnJvb20oaWRPZihpKSwgJ2Fzc2V0cy93b3JsZC8nLCB2KSwgbGVmdCA9IENIQVBURVJTLm1hcCgoYywgaSkgPT4gaSksIHdhc0F0ID0gYWdhaW5fKCkgPz8gaGlzdG9yeS5zdGF0ZT8uYXQsIGZpcnN0ID0gd2FzQXQgPyB3YXNBdFswXSA6IE1hdGgubWF4KDAsIHNlY3MuaW5kZXhPZihhbmNob3IoKSkpO1xyXG4gIHsgY29uc3QgZCA9IFtdOyBsZXQgcCA9IDA7IGNvbnN0IHRpY2sgPSAodCkgPT4geyBpZiAocCkgZC5wdXNoKHQgLSBwKTsgcCA9IHQ7IGlmIChkLmxlbmd0aCA8IDE0KSByZXF1ZXN0QW5pbWF0aW9uRnJhbWUodGljayk7IGVsc2UgYmVhdCA9IGNsYW1wKGQuc29ydCgoYSwgYikgPT4gYSAtIGIpWzRdIC8gMTAwMCwgMSAvIDE0NCwgMSAvIDI5KTsgfTsgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKHRpY2spOyB9IC8vIHRoZSBkaXNwbGF5J3Mgb3duIHJoeXRobSwgdGFrZW4gd2hpbGUgbm90aGluZyBpcyBiZWluZyBkcmF3biB5ZXRcclxuICB0cnkgeyBhd2FpdCBQcm9taXNlLnJhY2UoW1Byb21pc2UuYWxsKFtFLnBhcnRzKCdhc3NldHMvd29ybGQvcGFydHMuYmluJyArIHYpLCBsb2FkKGZpcnN0KSwgZG9jdW1lbnQuZm9udHMucmVhZHldKSwgbmV3IFByb21pc2UoKF8sIG5vKSA9PiBzZXRUaW1lb3V0KCgpID0+IG5vKG5ldyBFcnJvcignc2xvdycpKSwgMTUwMDApKV0pOyB9IGNhdGNoIChlKSB7IHJldHVybiBmbGF0KGUubWVzc2FnZSk7IH1cclxuICBpZiAoIUUpIHJldHVybjsgbGVmdC5zcGxpY2UoZmlyc3QsIDEpOyBjb25zdCBnb2FsID0gYW5jaG9yKCksIHRvID0gc2Nyb2xsWSA+IDQwICYmICFnb2FsID8gW3JlYWRpbmcoKSwgMC4yLCAwXSA6IHdhc0F0OyByb290LmNsYXNzTGlzdC5hZGQoJ2xpdmUnKTsgbWVhc3VyZSgpOyBpZiAodG8gfHwgZ29hbCkgeyBjb25zdCBrID0gc2Vjcy5pbmRleE9mKGdvYWwpOyBpZiAodG8pIGdvKHRvKTsgZWxzZSBpZiAoayA+PSAwKSBnbyhbaywgayA/IDAuMTIgOiAwLCAwXSk7IGVsc2UgZ29hbC5zY3JvbGxJbnRvVmlldyh7IGJlaGF2aW9yOiAnaW5zdGFudCcgfSk7IH0geyBjb25zdCBQID0gbG9jYXRlKHNjcm9sbFkpOyBzdC5zID0gUC5zOyBzdC5nID0gUC5mID8gbWl4KHN0b3AoUC5pLCAxKSwgc3RvcChQLmkgKyAxLCAwKSwgUC5mKSA6IHN0b3AoUC5pLCBQLnEpOyBmb3IgKGxldCBpID0gMTsgaSA8IFAuaTsgaSsrKSBsZWFybmVkLnNldChpLCAtOSk7IH0gaWYgKHN0LnMgPCAwLjAyICYmICFzdC5wYXVzZWQpIG9wZW4gPSAwOyBlbHNlIGlmIChzdC5zIDwgMC41KSBzdC5zID0gTWF0aC5taW4oc3QucywgMC41KTsgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKGZyYW1lKTsgcG9rZSgpOyBnbGlkZSgpO1xyXG4gIC8vIG5ldyBzaXplOiBzYW1lIHN0ZXAsIG5ldyBwYWdlLiBOZXcgd29yZHMgaW4gYSBwYW5lbDogaG9sZCB0aGUgbWFwIHN0aWxsIGFyb3VuZCB0aGVtLlxyXG4gIGxldCB0ID0gMDsgY29uc3QgYWdhaW4gPSAod2FpdCwgc2l6ZSkgPT4geyB0dXJuZWQgfHw9IHNpemU7IGNsZWFyVGltZW91dCh0KTsgdCA9IHNldFRpbWVvdXQoKCkgPT4geyBpZiAoIUUpIHJldHVybjsgY29uc3QgeTAgPSBzY3JvbGxZLCBzaXplXyA9IHR1cm5lZCB8fCByb290LmNsaWVudFdpZHRoICE9PSB2dywgUCA9IHNpemVfID8geyBpOiBzZWF0WzBdLCBxOiBzZWF0WzFdLCBmOiBzZWF0WzJdIH0gOiBsb2NhdGUoeTApLCBhID0gc3RvcHNbUC5pXS5pbjsgbWVhc3VyZSgpOyBjb25zdCBiID0gc3RvcHNbUC5pXSwgeSA9IHNpemVfIHx8IFAuZiA/IHBsYWNlKFtQLmksIFAucSwgUC5mXSkgOiBjbGFtcCh5MCArIGIuaW4gLSBhLCBiLmluLCBQLmkgPCBMQVNUID8gYi5vdXQgOiBJbmZpbml0eSk7IHR1cm5lZCA9IGZhbHNlOyBpZiAoTWF0aC5hYnMoeSAtIHNjcm9sbFkpID49IDEpIHNjcm9sbFRvKHsgdG9wOiB5LCBiZWhhdmlvcjogJ2luc3RhbnQnIH0pOyBwb2tlKCk7IH0sIHdhaXQpOyB9LCBzdW0gPSAoKSA9PiBwYW5lbHMucmVkdWNlKChhLCBwKSA9PiBhICsgcC5vZmZzZXRIZWlnaHQsIDApO1xyXG4gIGxldCB3MCA9IGlubmVyV2lkdGgsIGgwID0gaW5uZXJIZWlnaHQ7IGFkZEV2ZW50TGlzdGVuZXIoJ3Jlc2l6ZScsICgpID0+IHsgaWYgKCF3aWRlLm1hdGNoZXMgJiYgaW5uZXJXaWR0aCA9PT0gdzAgJiYgTWF0aC5hYnMoaW5uZXJIZWlnaHQgLSBoMCkgPCAxNDApIHJldHVybjsgdzAgPSBpbm5lcldpZHRoOyBoMCA9IGlubmVySGVpZ2h0OyBhZ2FpbigxMjAsIHRydWUpOyB9KTsgbGV0IHdhcyA9IHN1bSgpOyBwYW5lbHMuZm9yRWFjaCgocCkgPT4gbmV3IFJlc2l6ZU9ic2VydmVyKCgpID0+IHsgY29uc3QgbiA9IHN1bSgpOyBpZiAoTWF0aC5hYnMobiAtIHdhcykgPiA2KSB7IHdhcyA9IG47IGFnYWluKDApOyB9IH0pLm9ic2VydmUocCkpO1xyXG4gIGNvbnN0IG1pc3MgPSB7fSwga2VlcCA9ICgpID0+ICh3aWRlLm1hdGNoZXMgPyA5OSA6IDMpLCB3YW50ID0gbmV3IFNldChsZWZ0KSwgZmx5aW5nID0gbmV3IFNldCgpOyBsZXQgaGFuZHMgPSAwOyBjb25zdCBuZWFyID0gKGkpID0+IE1hdGguYWJzKGkgLSBzdC5zIC0gMC41KSwgd29yayA9IGFzeW5jICgpID0+IHsgaGFuZHMrKzsgZm9yICg7OykgeyBjb25zdCBpID0gWy4uLndhbnRdLmZpbHRlcigoaykgPT4gbmVhcihrKSA8PSBrZWVwKCkgKyAwLjUpLnNvcnQoKHgsIHkpID0+IG5lYXIoeCkgLSBuZWFyKHkpKVswXTsgaWYgKGkgPT09IHVuZGVmaW5lZCB8fCAhRSkgYnJlYWs7IHdhbnQuZGVsZXRlKGkpOyBmbHlpbmcuYWRkKGkpOyB0cnkgeyBhd2FpdCBsb2FkKGkpOyBwb2tlKCk7IH0gY2F0Y2ggeyBtaXNzW2ldID0gKG1pc3NbaV0gPz8gMCkgKyAxOyBpZiAobWlzc1tpXSA8IDUpIHsgYXdhaXQgbmV3IFByb21pc2UoKHIpID0+IHNldFRpbWVvdXQociwgMTAwMCAqIG1pc3NbaV0pKTsgd2FudC5hZGQoaSk7IH0gfSBmbHlpbmcuZGVsZXRlKGkpOyB9IGhhbmRzLS07IH07XHJcbiAgdGlkeSA9ICgpID0+IHsgaWYgKCFFKSByZXR1cm47IGZvciAobGV0IGkgPSAwOyBpIDwgTjsgaSsrKSBpZiAoRS5yb29tc1tpZE9mKGkpXSAmJiBuZWFyKGkpID4ga2VlcCgpICsgMikgeyBFLnJvb21zW2lkT2YoaSldLmRyb3AoKTsgd2FudC5hZGQoaSk7IH0gZWxzZSBpZiAoIUUucm9vbXNbaWRPZihpKV0gJiYgbmVhcihpKSA8IDEuNiAmJiAhd2FudC5oYXMoaSkgJiYgIWZseWluZy5oYXMoaSkpIHsgbWlzc1tpXSA9IDA7IHdhbnQuYWRkKGkpOyB9IGlmICh3YW50LnNpemUgJiYgaGFuZHMgPCAyKSB3b3JrKCk7IH07IGF3YWl0IFByb21pc2UuYWxsKFt3b3JrKCksIHdvcmsoKV0pOyByb290LmRhdGFzZXQucmVhZHkgPSAnMSc7XHJcbn1cclxuc3RhcnQoKTtcclxuaWYgKHF1ZXJ5LmhhcygnZGVidWcnKSkgd2luZG93Lm1hcCA9IHsgc3QsIFMsIHZpZXcsIGRlbW9zLCBsZWFybmVkLCBzaGFycGVuLCBnZXQgRSgpIHsgcmV0dXJuIEU7IH0sIGdldCBzdG9wcygpIHsgcmV0dXJuIHN0b3BzOyB9LCBsb2NhdGUsIG1lYXN1cmUsIHBsYWNlIH07XHJcbiJdLAogICJtYXBwaW5ncyI6ICI7QUFDTyxJQUFNLElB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QUFJLEdBQUcsR0FBRyxHQUFHLEtBQUssR0FBRyxLQUFLLEdBQUcsS0FBSyxHQUFHLEtBQUssR0FBRyxLQUFLLElBQUksS0FBSyxJQUFJO0FBQzdFLFFBQU0sSUFBSSxLQUFLLElBQUksRUFBRSxHQUFHLElBQUksS0FBSyxJQUFJLEVBQUUsR0FBRyxJQUFJLEtBQUssSUFBSSxFQUFFLEdBQUcsSUFBSSxLQUFLLElBQUksRUFBRSxHQUFHLElBQUksS0FBSyxJQUFJLEVBQUUsR0FBRyxJQUFJLEtBQUssSUFBSSxFQUFFO0FBQy9HLFNBQU8sRUFBRSxJQUFJLElBQUksSUFBSSxJQUFJLEtBQUssS0FBSyxJQUFJLElBQUksSUFBSSxJQUFJLEtBQUssSUFBSSxJQUFJLElBQUksSUFBSSxHQUFHLElBQUksSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJLENBQUMsSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJLElBQUksSUFBSSxLQUFLLEtBQUssSUFBSSxJQUFJLElBQUksSUFBSSxLQUFLLElBQUksSUFBSSxJQUFJLElBQUksQ0FBQztBQUNsTDtBQUNPLFNBQVMsSUFBSSxHQUFHLEdBQUc7QUFDeEIsUUFBTSxJQUFJLElBQUksTUFBTSxFQUFFO0FBQ3RCLFdBQVMsSUFBSSxHQUFHLElBQUksSUFBSSxLQUFLLEdBQUc7QUFBRSxVQUFNLElBQUksRUFBRSxDQUFDLEdBQUcsSUFBSSxFQUFFLElBQUksQ0FBQyxHQUFHLElBQUksRUFBRSxJQUFJLENBQUM7QUFBRyxhQUFTLElBQUksR0FBRyxJQUFJLEdBQUcsSUFBSyxHQUFFLElBQUksQ0FBQyxJQUFJLElBQUksRUFBRSxDQUFDLElBQUksSUFBSSxFQUFFLElBQUksQ0FBQyxJQUFJLElBQUksRUFBRSxJQUFJLENBQUMsS0FBSyxNQUFNLElBQUksRUFBRSxJQUFJLENBQUMsSUFBSTtBQUFBLEVBQUk7QUFDeEwsU0FBTztBQUNUO0FBQ08sSUFBTSxRQUFRLENBQUMsR0FBRyxHQUFHLEdBQUcsTUFBTSxDQUFDLEVBQUUsQ0FBQyxJQUFJLElBQUksRUFBRSxDQUFDLElBQUksSUFBSSxFQUFFLENBQUMsSUFBSSxJQUFJLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxJQUFJLElBQUksRUFBRSxDQUFDLElBQUksSUFBSSxFQUFFLENBQUMsSUFBSSxJQUFJLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxJQUFJLElBQUksRUFBRSxDQUFDLElBQUksSUFBSSxFQUFFLEVBQUUsSUFBSSxJQUFJLEVBQUUsRUFBRSxDQUFDO0FBRXBKLFNBQVMsSUFBSSxHQUFHLEdBQUcsR0FBRztBQUMzQixRQUFNLElBQUksRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLEdBQUcsSUFBSSxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsR0FBRyxJQUFJLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxHQUFHLElBQUksS0FBSyxNQUFNLEdBQUcsR0FBRyxDQUFDLEtBQUssTUFBTSxLQUFLLElBQUksR0FBRyxLQUFLLElBQUksR0FBRyxLQUFLLElBQUk7QUFDM0gsTUFBSSxJQUFJLElBQUk7QUFBSSxNQUFJLEtBQUssSUFBSSxFQUFFLElBQUksTUFBTTtBQUFFLFNBQUs7QUFBSSxTQUFLO0FBQUcsU0FBSyxDQUFDO0FBQUEsRUFBSSxPQUFPO0FBQUUsU0FBSztBQUFHLFNBQUs7QUFBRyxTQUFLO0FBQUEsRUFBRztBQUN2RyxRQUFNLElBQUksS0FBSyxLQUFLLEtBQUssS0FBSyxLQUFLO0FBQUksUUFBTSxJQUFJO0FBQUksUUFBTSxJQUFJO0FBQUksUUFBTSxJQUFJO0FBQUksUUFBTSxJQUFJLEtBQUssTUFBTSxJQUFJLElBQUksRUFBRTtBQUFHLFFBQU07QUFBRyxRQUFNO0FBQUcsUUFBTTtBQUMzSSxRQUFNQSxNQUFLLEtBQUssS0FBSyxLQUFLLElBQUksS0FBSyxLQUFLLEtBQUssS0FBSyxJQUFJLEtBQUssS0FBSyxLQUFLLEtBQUs7QUFDMUUsU0FBTyxDQUFDLEtBQUssR0FBRyxHQUFHQSxNQUFLLEdBQUcsRUFBRSxDQUFDLEdBQUcsS0FBSyxHQUFHLEdBQUcsS0FBSyxHQUFHLEVBQUUsQ0FBQyxHQUFHLEtBQUssR0FBRyxHQUFHLEtBQUssR0FBRyxFQUFFLENBQUMsQ0FBQztBQUNuRjtBQUVPLFNBQVMsU0FBUyxLQUFLQyxLQUFJLEtBQUssUUFBUSxJQUFJLElBQUksT0FBTyxHQUFHLE1BQU0sS0FBSztBQUMxRSxNQUFJLEtBQUssSUFBSSxDQUFDLElBQUlBLElBQUcsQ0FBQyxHQUFHLEtBQUssSUFBSSxDQUFDLElBQUlBLElBQUcsQ0FBQyxHQUFHLEtBQUssSUFBSSxDQUFDLElBQUlBLElBQUcsQ0FBQztBQUFHLE1BQUksSUFBSSxLQUFLLE1BQU0sSUFBSSxJQUFJLEVBQUU7QUFBRyxRQUFNO0FBQUcsUUFBTTtBQUFHLFFBQU07QUFDM0gsTUFBSSxLQUFLLElBQUksS0FBSyxDQUFDO0FBQUksTUFBSSxLQUFLLE1BQU0sSUFBSSxFQUFFO0FBQUcsUUFBTTtBQUFHLFFBQU07QUFBRyxRQUFNLEtBQUssS0FBSyxJQUFJLEtBQUssS0FBSyxLQUFLLEtBQUssSUFBSSxLQUFLLENBQUMsS0FBSztBQUN4SCxRQUFNLElBQUksSUFBSSxLQUFLLElBQUksTUFBTSxDQUFDLEdBQUcsSUFBSSxJQUFJLFFBQVEsS0FBSyxNQUFNLFNBQVMsT0FBTyxNQUFNLElBQUssSUFBSSxNQUFNLFFBQVMsT0FBTztBQUNqSCxRQUFNQyxNQUFLLEVBQUUsS0FBSyxJQUFJLENBQUMsSUFBSSxLQUFLLElBQUksQ0FBQyxJQUFJQyxNQUFLLEVBQUUsS0FBSyxJQUFJLENBQUMsSUFBSSxLQUFLLElBQUksQ0FBQyxJQUFJLEtBQUssSUFBSSxDQUFDLElBQUksS0FBSyxFQUFFLEtBQUssSUFBSSxDQUFDLElBQUksS0FBSyxJQUFJLENBQUMsSUFBSSxLQUFLLElBQUksQ0FBQztBQUN2SSxRQUFNLElBQUksSUFBSSxhQUFhLEVBQUUsR0FBRyxJQUFJLENBQUMsQ0FBQyxJQUFJLEdBQUcsSUFBSUQsR0FBRSxHQUFHLENBQUMsSUFBSSxJQUFJLElBQUlDLEdBQUUsR0FBRyxDQUFDLElBQUksSUFBSSxJQUFJLEVBQUUsQ0FBQztBQUN4RixXQUFTLElBQUksR0FBRyxJQUFJLEdBQUcsS0FBSztBQUFFLE1BQUUsSUFBSSxDQUFDLElBQUksSUFBSSxFQUFFLENBQUMsRUFBRSxDQUFDLElBQUksS0FBSyxFQUFFLENBQUMsRUFBRSxDQUFDO0FBQUcsTUFBRSxJQUFJLElBQUksQ0FBQyxJQUFJLElBQUksRUFBRSxDQUFDLEVBQUUsQ0FBQyxJQUFJLEtBQUssRUFBRSxDQUFDLEVBQUUsQ0FBQztBQUFHLE1BQUUsSUFBSSxJQUFJLENBQUMsSUFBSSxJQUFJLEVBQUUsQ0FBQyxFQUFFLENBQUMsS0FBSyxNQUFNLElBQUksSUFBSTtBQUFJLE1BQUUsSUFBSSxJQUFJLENBQUMsSUFBSSxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUM7QUFBQSxFQUFHO0FBQ3pMLFNBQU87QUFDVDtBQUNPLFNBQVMsUUFBUSxJQUFJLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRztBQUN6QyxRQUFNLElBQUksR0FBRyxDQUFDLElBQUksSUFBSSxHQUFHLENBQUMsSUFBSSxJQUFJLEdBQUcsRUFBRSxJQUFJLElBQUksR0FBRyxFQUFFO0FBQ3BELFNBQU8sR0FBRyxHQUFHLENBQUMsSUFBSSxJQUFJLEdBQUcsQ0FBQyxJQUFJLElBQUksR0FBRyxDQUFDLElBQUksSUFBSSxHQUFHLEVBQUUsS0FBSyxJQUFJLE1BQU0sT0FBTyxJQUFJLE9BQU8sR0FBRyxDQUFDLElBQUksSUFBSSxHQUFHLENBQUMsSUFBSSxJQUFJLEdBQUcsQ0FBQyxJQUFJLElBQUksR0FBRyxFQUFFLEtBQUssSUFBSSxPQUFPLEdBQUcsQ0FBQztBQUNuSjtBQUNPLElBQU0sU0FBUyxDQUFDLE1BQU07QUFBRSxRQUFNLElBQUksU0FBUyxFQUFFLE1BQU0sQ0FBQyxHQUFHLEVBQUU7QUFBRyxTQUFPLENBQUMsS0FBSyxJQUFLLEtBQUssSUFBSyxLQUFLLElBQUksR0FBRyxFQUFFLElBQUksQ0FBQyxNQUFNO0FBQUUsU0FBSztBQUFLLFdBQU8sS0FBSyxVQUFVLElBQUksVUFBVSxJQUFJLFNBQVMsVUFBVTtBQUFBLEVBQUssQ0FBQztBQUFHO0FBQ2pNLElBQU0sU0FBUyxDQUFDLE1BQU07QUFBRSxRQUFNLElBQUksU0FBUyxFQUFFLE1BQU0sQ0FBQyxHQUFHLEVBQUU7QUFBRyxTQUFPLEVBQUUsS0FBSyxNQUFNLE1BQU8sS0FBSyxJQUFLLE9BQU8sTUFBTSxJQUFJLE9BQU8sR0FBRztBQUFHO0FBRS9ILFNBQVMsT0FBT0MsTUFBSyxJQUFJLElBQUksR0FBRyxHQUFHLElBQUksR0FBRztBQUMvQyxNQUFJLEtBQUtBLEtBQUksSUFBSSxDQUFDLElBQUlBLEtBQUksR0FBRyxDQUFDLEdBQUcsS0FBS0EsS0FBSSxJQUFJLENBQUMsSUFBSUEsS0FBSSxHQUFHLENBQUMsR0FBRyxLQUFLQSxLQUFJLElBQUksQ0FBQyxJQUFJQSxLQUFJLEdBQUcsQ0FBQztBQUFHLE1BQUksSUFBSSxLQUFLLE1BQU0sSUFBSSxJQUFJLEVBQUU7QUFBRyxRQUFNO0FBQUcsUUFBTTtBQUFHLFFBQU07QUFBRyxNQUFJLEtBQUssSUFBSSxLQUFLLENBQUM7QUFBSSxNQUFJLEtBQUssTUFBTSxJQUFJLEVBQUU7QUFBRyxRQUFNO0FBQUcsUUFBTTtBQUFHLFFBQU0sS0FBSyxLQUFLLElBQUksS0FBSyxLQUFLLEtBQUssS0FBSyxJQUFJLEtBQUssQ0FBQyxLQUFLO0FBQzlRLFFBQU0sSUFBSSxJQUFJLEtBQUssSUFBSUEsS0FBSSxNQUFNLENBQUMsR0FBRyxLQUFNLEtBQUssSUFBSyxJQUFJLElBQUlBLEtBQUksT0FBTyxLQUFLLElBQUksS0FBSyxLQUFLLElBQUssS0FBSyxJQUFLLElBQUlBLEtBQUksTUFBTSxHQUFHLEtBQUssS0FBSyxJQUFJLEtBQUssSUFBSSxJQUFJLEtBQUssS0FBSyxJQUFJLElBQUksS0FBSyxLQUFLLElBQUksS0FBSyxJQUFJO0FBQUksTUFBSSxLQUFLLE1BQU8sUUFBTztBQUFNLFFBQU0sS0FBSyxJQUFJQSxLQUFJLElBQUksQ0FBQyxLQUFLO0FBQUksU0FBTyxDQUFDQSxLQUFJLElBQUksQ0FBQyxJQUFJLEtBQUssR0FBR0EsS0FBSSxJQUFJLENBQUMsSUFBSSxLQUFLLENBQUM7QUFDblQ7OztBQ3hDQSxJQUFNLE9BQU87QUFBQTtBQUViLElBQU0sVUFBVTtBQUFBO0FBQUE7QUFBQTtBQUFBLEVBSWQsSUFBSTtBQUFBO0FBRU4sSUFBTSxPQUFPO0FBQUE7QUFFYixJQUFNLFVBQVU7QUFBQTtBQUFBO0FBQUEsRUFHZCxJQUFJO0FBQUEsRUFDSixJQUFJO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFXTixJQUFNLFNBQVM7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFhZixJQUFNLFNBQVM7QUFBQTtBQUFBLEVBRWIsSUFBSTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFNTixJQUFNLFFBQVE7QUFBQTtBQUFBO0FBR2QsSUFBTSxRQUFRO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFTZCxlQUFlLE9BQU8sS0FBSztBQUN6QixRQUFNLElBQUksTUFBTSxNQUFNLEdBQUc7QUFBRyxNQUFJLENBQUMsRUFBRSxHQUFJLE9BQU0sSUFBSSxNQUFNLE1BQU0sTUFBTSxFQUFFLE1BQU07QUFDM0UsUUFBTSxJQUFJLE1BQU0sSUFBSSxTQUFTLEVBQUUsS0FBSyxZQUFZLElBQUksb0JBQW9CLE1BQU0sQ0FBQyxDQUFDLEVBQUUsWUFBWTtBQUM5RixRQUFNLElBQUksSUFBSSxXQUFXLENBQUMsR0FBRyxJQUFJLElBQUksU0FBUyxDQUFDLEVBQUUsVUFBVSxHQUFHLElBQUksR0FBRyxJQUFJLEtBQUssTUFBTSxJQUFJLFlBQVksRUFBRSxPQUFPLEVBQUUsU0FBUyxHQUFHLElBQUksQ0FBQyxDQUFDLENBQUM7QUFBRyxNQUFJQyxNQUFLLElBQUk7QUFDbEosUUFBTSxPQUFPLENBQUMsTUFBTSxFQUFFLFNBQVNBLEtBQUtBLE9BQU0sQ0FBRTtBQUM1QyxRQUFNLE1BQU0sQ0FBQyxHQUFHLEtBQUssS0FBS0MsUUFBTztBQUFFLFVBQU0sS0FBSyxLQUFLLENBQUMsR0FBRyxLQUFLLEtBQUssQ0FBQztBQUFHLFFBQUksSUFBSTtBQUFHLGFBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLO0FBQUUsWUFBTSxJQUFJLEdBQUcsQ0FBQyxJQUFLLEdBQUcsQ0FBQyxLQUFLO0FBQUksV0FBSyxJQUFJLElBQUksRUFBRyxJQUFJLEtBQU0sS0FBSyxLQUFLO0FBQUcsVUFBSSxNQUFNLElBQUlBLEdBQUUsSUFBSTtBQUFBLElBQUc7QUFBQSxFQUFFO0FBQzlNLFFBQU0sS0FBSyxDQUFDLEdBQUcsS0FBSyxLQUFLQSxLQUFJLFFBQVE7QUFBRSxVQUFNLElBQUksS0FBSyxDQUFDO0FBQUcsUUFBSSxJQUFJO0FBQUcsYUFBUyxJQUFJLEdBQUcsSUFBSSxHQUFHLEtBQUs7QUFBRSxVQUFLLElBQUksRUFBRSxDQUFDLElBQUs7QUFBSyxVQUFJLE1BQU0sSUFBSUEsR0FBRSxJQUFJLFFBQVEsU0FBWSxJQUFJLElBQUksSUFBSSxNQUFNLElBQUlBLEdBQUU7QUFBQSxJQUFHO0FBQUEsRUFBRTtBQUM5TCxRQUFNLElBQUksRUFBRSxHQUFHLE1BQU0sSUFBSSxZQUFZLElBQUksRUFBRSxHQUFHLE1BQU0sSUFBSSxXQUFXLEdBQUcsR0FBRyxLQUFLLElBQUksV0FBVyxHQUFHO0FBQ2hHLFdBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxJQUFLLEtBQUksR0FBRyxLQUFLLEdBQUcsRUFBRTtBQUM3QyxXQUFTLElBQUksR0FBRyxJQUFJLEdBQUcsSUFBSyxJQUFHLEdBQUcsSUFBSSxJQUFJLEdBQUcsRUFBRTtBQUMvQyxhQUFXLEtBQUssRUFBRSxRQUFRLENBQUMsRUFBRSxJQUFJLENBQUMsSUFBSSxFQUFFLEdBQUc7QUFBRSxPQUFHLEdBQUcsSUFBSSxJQUFJLEdBQUcsRUFBRTtBQUFHLE9BQUcsR0FBRyxJQUFJLEdBQUcsSUFBSSxJQUFJLENBQUM7QUFBRyxPQUFHLEdBQUcsSUFBSSxJQUFJLEdBQUcsSUFBSSxJQUFJLENBQUM7QUFBQSxFQUFHO0FBQ3pILEtBQUcsR0FBRyxJQUFJLElBQUksRUFBRTtBQUNoQixRQUFNLElBQUksSUFBSSxZQUFZLEVBQUUsSUFBSSxFQUFFLENBQUM7QUFBRyxNQUFJLEVBQUUsSUFBSSxFQUFFLEdBQUcsR0FBRyxHQUFHLENBQUM7QUFDNUQsU0FBTyxFQUFFLEdBQUcsS0FBSyxFQUFFO0FBQ3JCO0FBR08sU0FBUyxhQUFhLFFBQVEsT0FBTztBQUMxQyxRQUFNLEtBQUssT0FBTyxXQUFXLFVBQVUsRUFBRSxXQUFXLE1BQU0sT0FBTyxNQUFNLG9CQUFvQixNQUFNLFNBQVMsT0FBTyxpQkFBaUIsV0FBVyw4QkFBOEIsQ0FBQyxNQUFNLENBQUM7QUFDbkwsTUFBSSxDQUFDLEdBQUksUUFBTztBQUFNLEtBQUcsV0FBVyxHQUFHLEdBQUcsR0FBRyxDQUFDO0FBQzlDLFFBQU0sT0FBTyxDQUFDLElBQUksT0FBTztBQUN2QixVQUFNLElBQUksR0FBRyxjQUFjO0FBQUcsZUFBVyxDQUFDLEdBQUcsQ0FBQyxLQUFLLENBQUMsQ0FBQyxHQUFHLGVBQWUsRUFBRSxHQUFHLENBQUMsR0FBRyxpQkFBaUIsRUFBRSxDQUFDLEdBQUc7QUFBRSxZQUFNLElBQUksR0FBRyxhQUFhLENBQUM7QUFBRyxTQUFHLGFBQWEsR0FBRyxDQUFDO0FBQUcsU0FBRyxjQUFjLENBQUM7QUFBRyxTQUFHLGFBQWEsR0FBRyxDQUFDO0FBQUcsVUFBSSxDQUFDLEdBQUcsbUJBQW1CLEdBQUcsR0FBRyxjQUFjLEtBQUssQ0FBQyxHQUFHLGNBQWMsRUFBRyxPQUFNLElBQUksTUFBTSxHQUFHLGlCQUFpQixDQUFDLENBQUM7QUFBQSxJQUFHO0FBQzVULE9BQUcsWUFBWSxDQUFDO0FBQUcsUUFBSSxDQUFDLEdBQUcsb0JBQW9CLEdBQUcsR0FBRyxXQUFXLEtBQUssQ0FBQyxHQUFHLGNBQWMsRUFBRyxPQUFNLElBQUksTUFBTSxHQUFHLGtCQUFrQixDQUFDLENBQUM7QUFDakksVUFBTSxJQUFJLENBQUM7QUFBRyxhQUFTLElBQUksR0FBRyxJQUFJLEdBQUcsb0JBQW9CLEdBQUcsR0FBRyxlQUFlLEdBQUcsSUFBSSxHQUFHLEtBQUs7QUFBRSxZQUFNLElBQUksR0FBRyxpQkFBaUIsR0FBRyxDQUFDLEVBQUUsS0FBSyxRQUFRLE9BQU8sRUFBRTtBQUFHLFFBQUUsQ0FBQyxJQUFJLEdBQUcsbUJBQW1CLEdBQUcsQ0FBQztBQUFBLElBQUc7QUFBRSxXQUFPLEVBQUUsR0FBRyxFQUFFO0FBQUEsRUFDbE47QUFDQSxRQUFNLEtBQUssS0FBSyxTQUFTLE9BQU8sR0FBRyxLQUFLLEtBQUssUUFBUSxNQUFNLEdBQUcsS0FBSyxLQUFLLE9BQU8sS0FBSyxHQUFHLFFBQVEsR0FBRyxhQUFhLGdDQUFnQztBQUMvSSxRQUFNLE9BQU8sQ0FBQyxFQUFFLEdBQUcsS0FBSyxFQUFFLE1BQU07QUFDOUIsVUFBTSxNQUFNLEdBQUcsa0JBQWtCLEdBQUcsT0FBTyxDQUFDLEdBQUcsYUFBYSxHQUFHLEdBQUcsYUFBYSxDQUFDO0FBQUcsT0FBRyxnQkFBZ0IsR0FBRztBQUFHLE9BQUcsV0FBVyxHQUFHLGNBQWMsS0FBSyxDQUFDLENBQUM7QUFBRyxPQUFHLFdBQVcsR0FBRyxjQUFjLEtBQUssR0FBRyxXQUFXO0FBQ3ZNLE9BQUcsd0JBQXdCLENBQUM7QUFBRyxPQUFHLG9CQUFvQixHQUFHLEdBQUcsR0FBRyxPQUFPLE1BQU0sSUFBSSxDQUFDO0FBQUcsT0FBRyx3QkFBd0IsQ0FBQztBQUFHLE9BQUcsb0JBQW9CLEdBQUcsR0FBRyxHQUFHLE1BQU0sTUFBTSxJQUFJLENBQUM7QUFDcEssT0FBRyx3QkFBd0IsQ0FBQztBQUFHLE9BQUcsb0JBQW9CLEdBQUcsR0FBRyxHQUFHLGVBQWUsTUFBTSxJQUFJLEVBQUU7QUFDMUYsUUFBSSxDQUFDLEVBQUUsT0FBTztBQUFFLFNBQUcsd0JBQXdCLENBQUM7QUFBRyxTQUFHLG9CQUFvQixHQUFHLEdBQUcsR0FBRyxlQUFlLE1BQU0sSUFBSSxFQUFFO0FBQUEsSUFBRztBQUM3RyxPQUFHLFdBQVcsR0FBRyxzQkFBc0IsS0FBSyxDQUFDLENBQUM7QUFBRyxPQUFHLFdBQVcsR0FBRyxzQkFBc0IsR0FBRyxHQUFHLFdBQVc7QUFBRyxPQUFHLGdCQUFnQixJQUFJO0FBQUcsV0FBTyxFQUFFLEtBQUssR0FBRyxLQUFLO0FBQUEsRUFDOUo7QUFDQSxRQUFNLFVBQVUsT0FBTyxRQUFRO0FBQzdCLFVBQU0sSUFBSSxNQUFNLE1BQU0sR0FBRztBQUFHLFFBQUksQ0FBQyxFQUFFLEdBQUksT0FBTSxJQUFJLE1BQU0sTUFBTSxNQUFNLEVBQUUsTUFBTTtBQUFHLFVBQU0sSUFBSSxNQUFNLGtCQUFrQixNQUFNLEVBQUUsS0FBSyxHQUFHLEVBQUUsc0JBQXNCLFFBQVEsa0JBQWtCLE9BQU8sQ0FBQyxHQUFHLElBQUksR0FBRyxjQUFjO0FBQ2xOLE9BQUcsWUFBWSxHQUFHLFlBQVksQ0FBQztBQUFHLE9BQUcsV0FBVyxHQUFHLFlBQVksR0FBRyxHQUFHLE1BQU0sR0FBRyxNQUFNLEdBQUcsZUFBZSxDQUFDO0FBQUcsT0FBRyxlQUFlLEdBQUcsVUFBVTtBQUFHLE9BQUcsY0FBYyxHQUFHLFlBQVksR0FBRyxvQkFBb0IsR0FBRyxvQkFBb0I7QUFBRyxPQUFHLGNBQWMsR0FBRyxZQUFZLEdBQUcsZ0JBQWdCLEdBQUcsYUFBYTtBQUFHLE9BQUcsY0FBYyxHQUFHLFlBQVksR0FBRyxnQkFBZ0IsR0FBRyxhQUFhO0FBQ3RXLFFBQUksTUFBTyxJQUFHLGNBQWMsR0FBRyxZQUFZLE1BQU0sNEJBQTRCLENBQUM7QUFBRyxNQUFFLE1BQU07QUFBRyxXQUFPO0FBQUEsRUFDckc7QUFDQSxRQUFNLFFBQVEsQ0FBQztBQUFHLE1BQUksUUFBUTtBQUFNLFFBQU0sT0FBTyxHQUFHLGFBQWEsR0FBRyxVQUFVLEdBQUcsa0JBQWtCO0FBQ25HLEtBQUcsZ0JBQWdCLE9BQU87QUFBRyxLQUFHLFdBQVcsR0FBRyxjQUFjLEdBQUcsYUFBYSxDQUFDO0FBQUcsS0FBRyxXQUFXLEdBQUcsY0FBYyxJQUFJLGFBQWEsQ0FBQyxJQUFJLElBQUksR0FBRyxJQUFJLElBQUksR0FBRyxHQUFHLENBQUMsQ0FBQyxHQUFHLEdBQUcsV0FBVztBQUFHLEtBQUcsd0JBQXdCLENBQUM7QUFBRyxLQUFHLG9CQUFvQixHQUFHLEdBQUcsR0FBRyxPQUFPLE9BQU8sR0FBRyxDQUFDO0FBQUcsV0FBUyxJQUFJLEdBQUcsSUFBSSxHQUFHLEtBQUs7QUFBRSxPQUFHLHdCQUF3QixDQUFDO0FBQUcsT0FBRyxvQkFBb0IsR0FBRyxDQUFDO0FBQUEsRUFBRztBQUFFLEtBQUcsZ0JBQWdCLElBQUk7QUFDeFgsTUFBSSxLQUFLLElBQUksYUFBYSxFQUFFLEdBQUcsTUFBTSxDQUFDLEdBQUcsR0FBRyxDQUFDO0FBQUcsUUFBTSxRQUFRLG9CQUFJLElBQUksR0FBRyxLQUFLLEVBQUUsR0FBRyxJQUFJLGFBQWEsS0FBSyxHQUFHLEdBQUcsR0FBRyxFQUFFO0FBQ3BILFFBQU0sU0FBUyxDQUFDLE1BQU07QUFBRSxRQUFJLElBQUksTUFBTSxJQUFJLENBQUM7QUFBRyxRQUFJLENBQUMsRUFBRyxPQUFNLElBQUksR0FBSSxJQUFJLEVBQUUsR0FBRyxJQUFJLGFBQWEsS0FBSyxFQUFFLEdBQUcsR0FBRyxFQUFFLENBQUU7QUFBRyxXQUFPO0FBQUEsRUFBRztBQUM1SCxRQUFNQyxLQUFJO0FBQUEsSUFDUjtBQUFBLElBQUk7QUFBQSxJQUFPLElBQUksS0FBSztBQUFFLGFBQU87QUFBQSxJQUFJO0FBQUEsSUFBRyxTQUFTO0FBQUEsSUFBRyxPQUFPLEVBQUUsT0FBTyxHQUFHLE1BQU0sRUFBRTtBQUFBLElBQzNFLE1BQU0sS0FBSyxJQUFJLE1BQU0sSUFBSSxJQUFJO0FBQUUsWUFBTSxDQUFDLEdBQUcsSUFBSSxFQUFFLElBQUksTUFBTSxRQUFRLElBQUksQ0FBQyxPQUFPLEdBQUcsSUFBSSxHQUFHLEVBQUUsT0FBTyxDQUFDLEVBQUUsR0FBRyxRQUFRLEdBQUcsSUFBSSxHQUFHLEVBQUUsUUFBUSxDQUFDLEVBQUUsR0FBRyxRQUFRLEdBQUcsSUFBSSxHQUFHLEVBQUUsWUFBWSxDQUFDLEVBQUUsQ0FBQyxDQUFDLEdBQUcsSUFBSSxLQUFLLENBQUMsR0FBRyxJQUFJLEVBQUUsRUFBRSxRQUFRLEtBQUssQ0FBQyxHQUFHLE1BQU0sQ0FBQztBQUFHLGVBQVMsSUFBSSxHQUFHLElBQUksRUFBRSxRQUFRLEtBQUssR0FBRztBQUFFLFdBQUcsS0FBSyxFQUFFLENBQUMsR0FBRyxFQUFFLElBQUksQ0FBQyxHQUFHLEVBQUUsSUFBSSxDQUFDLENBQUM7QUFBRyxZQUFJLEtBQUssRUFBRSxJQUFJLENBQUMsR0FBRyxFQUFFLElBQUksQ0FBQyxHQUFHLEVBQUUsSUFBSSxDQUFDLENBQUM7QUFBQSxNQUFHO0FBQUUsWUFBTSxFQUFFLElBQUksRUFBRSxHQUFHLEdBQUcsSUFBSSxJQUFJLE9BQU87QUFBRSxtQkFBVyxLQUFLLEVBQUUsS0FBTSxJQUFHLGFBQWEsQ0FBQztBQUFHLFdBQUcsa0JBQWtCLEVBQUUsR0FBRztBQUFHLFdBQUcsY0FBYyxFQUFFO0FBQUcsV0FBRyxjQUFjLEVBQUU7QUFBRyxlQUFPLE1BQU0sRUFBRTtBQUFBLE1BQUcsR0FBRyxJQUFJLElBQUksYUFBYSxFQUFFLEdBQUcsS0FBSyxJQUFJLGFBQWEsR0FBRyxFQUFFO0FBQUEsSUFBRztBQUFBLElBQzVqQixNQUFNLE1BQU0sS0FBSztBQUFFLGNBQVEsS0FBSyxNQUFNLE9BQU8sR0FBRyxDQUFDO0FBQUcsU0FBRyxnQkFBZ0IsTUFBTSxHQUFHO0FBQUcsU0FBRyxXQUFXLEdBQUcsY0FBYyxJQUFJO0FBQUcsZUFBUyxJQUFJLEdBQUcsSUFBSSxHQUFHLEtBQUs7QUFBRSxXQUFHLHdCQUF3QixDQUFDO0FBQUcsV0FBRyxvQkFBb0IsR0FBRyxDQUFDO0FBQUEsTUFBRztBQUFFLFNBQUcsZ0JBQWdCLElBQUk7QUFBQSxJQUFHO0FBQUEsSUFDaFAsSUFBSSxRQUFRO0FBQUUsYUFBTyxDQUFDLENBQUM7QUFBQSxJQUFPO0FBQUEsSUFDOUIsS0FBSyxHQUFHLEdBQUc7QUFBRSxVQUFJLE9BQU8sVUFBVSxLQUFLLE9BQU8sV0FBVyxHQUFHO0FBQUUsZUFBTyxRQUFRO0FBQUcsZUFBTyxTQUFTO0FBQUEsTUFBRztBQUFBLElBQUU7QUFBQTtBQUFBLElBRXJHLElBQUlDLE1BQUs7QUFBRSxZQUFNQSxLQUFJO0FBQUssV0FBSyxTQUFTQSxLQUFJLEtBQUtBLEtBQUksSUFBSUEsS0FBSSxLQUFLLE9BQU8sUUFBUSxPQUFPLFFBQVFBLEtBQUksSUFBSUEsS0FBSSxFQUFFO0FBQUEsSUFBRztBQUFBLElBQ2pILFFBQVE7QUFBRSxNQUFBRCxHQUFFLE1BQU0sUUFBUUEsR0FBRSxNQUFNLE9BQU87QUFBRyxTQUFHLFNBQVMsR0FBRyxHQUFHLEtBQUssTUFBTSxPQUFPLFFBQVFBLEdBQUUsT0FBTyxHQUFHLEtBQUssTUFBTSxPQUFPLFNBQVNBLEdBQUUsT0FBTyxDQUFDO0FBQUcsU0FBRyxPQUFPLEdBQUcsVUFBVTtBQUFHLFNBQUcsT0FBTyxHQUFHLFNBQVM7QUFBRyxTQUFHLFFBQVEsR0FBRyxLQUFLO0FBQUcsU0FBRyxVQUFVLElBQUk7QUFBRyxTQUFHLE1BQU0sR0FBRyxtQkFBbUIsR0FBRyxnQkFBZ0I7QUFBQSxJQUFHO0FBQUE7QUFBQSxJQUU5UixLQUFLLElBQUksR0FBRyxHQUFHLE1BQU07QUFDbkIsWUFBTSxJQUFJLE1BQU0sRUFBRTtBQUFHLFVBQUksQ0FBQyxFQUFHO0FBQVEsWUFBTSxFQUFFLEdBQUcsRUFBRSxJQUFJLElBQUksSUFBSSxFQUFFO0FBQUcsU0FBRyxXQUFXLENBQUM7QUFBRyxTQUFHLGlCQUFpQixFQUFFLElBQUksT0FBTyxFQUFFO0FBQUcsU0FBRyxXQUFXLEVBQUUsR0FBRyxFQUFFLENBQUM7QUFBRyxTQUFHLFdBQVcsRUFBRSxHQUFHLEVBQUUsQ0FBQztBQUFHLFNBQUcsVUFBVSxFQUFFLEdBQUcsQ0FBQztBQUFHLFNBQUcsV0FBVyxFQUFFLEdBQUcsRUFBRSxJQUFJO0FBQUcsU0FBRyxVQUFVLEVBQUUsR0FBRyxFQUFFLEtBQUs7QUFBRyxTQUFHLFVBQVUsRUFBRSxHQUFHLEVBQUUsTUFBTTtBQUFHLFNBQUcsV0FBVyxFQUFFLEdBQUcsSUFBSTtBQUFHLFNBQUcsV0FBVyxFQUFFLEtBQUssRUFBRSxHQUFHO0FBQzVVLFNBQUcsY0FBYyxHQUFHLFFBQVE7QUFBRyxTQUFHLFlBQVksR0FBRyxZQUFZLEVBQUUsRUFBRTtBQUFHLFNBQUcsVUFBVSxFQUFFLElBQUksQ0FBQztBQUFHLFNBQUcsY0FBYyxHQUFHLFFBQVE7QUFBRyxTQUFHLFlBQVksR0FBRyxZQUFZLEVBQUUsRUFBRTtBQUFHLFNBQUcsVUFBVSxFQUFFLElBQUksQ0FBQztBQUNuTCxTQUFHLGdCQUFnQixFQUFFLEdBQUc7QUFBRyxTQUFHLGFBQWEsR0FBRyxXQUFXLEVBQUUsR0FBRyxHQUFHLGdCQUFnQixDQUFDO0FBQUcsTUFBQUEsR0FBRSxNQUFNO0FBQVMsTUFBQUEsR0FBRSxNQUFNLFFBQVEsRUFBRSxJQUFJO0FBQUEsSUFDOUg7QUFBQSxJQUNBLElBQUksTUFBTSxHQUFHLElBQUksQ0FBQyxHQUFHLEdBQUcsQ0FBQyxHQUFHLE9BQU8sR0FBRztBQUFFLFlBQU0sSUFBSSxPQUFPLElBQUk7QUFBRyxVQUFJLEVBQUUsSUFBSSxPQUFPLEVBQUUsRUFBRSxRQUFRO0FBQUUsY0FBTUUsS0FBSSxJQUFJLGFBQWEsRUFBRSxFQUFFLFNBQVMsQ0FBQztBQUFHLFFBQUFBLEdBQUUsSUFBSSxFQUFFLENBQUM7QUFBRyxVQUFFLElBQUlBO0FBQUEsTUFBRztBQUFFLFlBQU0sSUFBSSxFQUFFLE1BQU0sSUFBSSxJQUFJLEVBQUU7QUFBRyxlQUFTLElBQUksR0FBRyxJQUFJLElBQUksSUFBSyxHQUFFLElBQUksQ0FBQyxJQUFJLEVBQUUsQ0FBQztBQUFHLFFBQUUsSUFBSSxFQUFFLElBQUksRUFBRSxDQUFDO0FBQUcsUUFBRSxJQUFJLEVBQUUsSUFBSSxFQUFFLENBQUM7QUFBRyxRQUFFLElBQUksRUFBRSxJQUFJLEVBQUUsQ0FBQztBQUFHLFFBQUUsSUFBSSxFQUFFLElBQUk7QUFBQSxJQUFNO0FBQUE7QUFBQSxJQUV2VCxNQUFNLElBQUksS0FBSztBQUNiLFlBQU0sSUFBSSxNQUFNLEVBQUUsS0FBSyxPQUFPLE9BQU8sS0FBSyxFQUFFLENBQUM7QUFBRyxVQUFJLENBQUMsU0FBUyxDQUFDLEdBQUc7QUFBRSxtQkFBVyxLQUFLLE1BQU0sT0FBTyxFQUFHLEdBQUUsSUFBSTtBQUFHO0FBQUEsTUFBUTtBQUFFLFlBQU0sRUFBRSxFQUFFLElBQUksSUFBSSxJQUFJLE1BQU07QUFDbkosU0FBRyxXQUFXLEdBQUcsQ0FBQztBQUFHLFNBQUcsaUJBQWlCLEVBQUUsSUFBSSxPQUFPLEVBQUU7QUFBRyxTQUFHLFdBQVcsRUFBRSxHQUFHLEVBQUUsQ0FBQztBQUFHLFNBQUcsV0FBVyxFQUFFLEdBQUcsRUFBRSxDQUFDO0FBQUcsU0FBRyxXQUFXLEVBQUUsSUFBSSxNQUFNLEVBQUUsTUFBTSxFQUFFLEVBQUU7QUFBRyxTQUFHLFdBQVcsRUFBRSxHQUFHLEdBQUc7QUFBRyxTQUFHLGdCQUFnQixNQUFNLEdBQUc7QUFBRyxTQUFHLFdBQVcsR0FBRyxjQUFjLElBQUk7QUFDalAsaUJBQVcsQ0FBQyxNQUFNLENBQUMsS0FBSyxPQUFPO0FBQzdCLFlBQUksQ0FBQyxFQUFFLEVBQUc7QUFBVSxjQUFNLElBQUksRUFBRSxNQUFNLElBQUk7QUFBRyxZQUFJLENBQUMsR0FBRztBQUFFLGtCQUFRLEtBQUssV0FBVyxJQUFJO0FBQUcsWUFBRSxJQUFJO0FBQUc7QUFBQSxRQUFVO0FBQ3pHLFdBQUcsV0FBVyxHQUFHLGNBQWMsRUFBRSxFQUFFLFNBQVMsR0FBRyxFQUFFLElBQUksRUFBRSxHQUFHLEdBQUcsV0FBVztBQUFHLGlCQUFTLElBQUksR0FBRyxJQUFJLEdBQUcsSUFBSyxJQUFHLG9CQUFvQixJQUFJLEdBQUcsR0FBRyxHQUFHLE9BQU8sT0FBTyxJQUFJLElBQUksRUFBRTtBQUNuSyxXQUFHLHNCQUFzQixHQUFHLFdBQVcsRUFBRSxDQUFDLEdBQUcsR0FBRyxnQkFBZ0IsRUFBRSxDQUFDLElBQUksR0FBRyxFQUFFLENBQUM7QUFBRyxRQUFBRixHQUFFLE1BQU07QUFBUyxRQUFBQSxHQUFFLE1BQU0sUUFBUyxFQUFFLENBQUMsSUFBSSxJQUFLLEVBQUU7QUFBRyxVQUFFLElBQUk7QUFBQSxNQUMzSTtBQUFBLElBQ0Y7QUFBQTtBQUFBLElBRUEsS0FBSyxHQUFHLEtBQUssR0FBRyxNQUFNLElBQUksSUFBSSxVQUFVO0FBQUUsVUFBSSxHQUFHLE1BQU0sSUFBSztBQUFRLFlBQU0sSUFBSSxHQUFHLE1BQU0sSUFBSSxJQUFJLEdBQUc7QUFBRyxlQUFTLElBQUksR0FBRyxJQUFJLElBQUksSUFBSyxHQUFFLElBQUksQ0FBQyxJQUFJLEVBQUUsQ0FBQztBQUFHLFFBQUUsSUFBSSxFQUFFLElBQUksSUFBSSxDQUFDO0FBQUcsUUFBRSxJQUFJLEVBQUUsSUFBSSxJQUFJLENBQUM7QUFBRyxRQUFFLElBQUksRUFBRSxJQUFJLElBQUksQ0FBQztBQUFHLFFBQUUsSUFBSSxFQUFFLElBQUk7QUFBRyxRQUFFLElBQUksRUFBRSxJQUFJO0FBQU0sUUFBRSxJQUFJLEVBQUUsSUFBSTtBQUFJLFFBQUUsSUFBSSxFQUFFLElBQUk7QUFBSSxRQUFFLElBQUksRUFBRSxJQUFJO0FBQUEsSUFBVTtBQUFBLElBQ3RTLFVBQVU7QUFDUixVQUFJLENBQUMsR0FBRyxFQUFHO0FBQVEsU0FBRyxXQUFXLEdBQUcsQ0FBQztBQUFHLFNBQUcsaUJBQWlCLEdBQUcsRUFBRSxJQUFJLE9BQU8sRUFBRTtBQUFHLFNBQUcsZ0JBQWdCLE9BQU87QUFBRyxTQUFHLFdBQVcsR0FBRyxjQUFjLElBQUk7QUFBRyxTQUFHLFdBQVcsR0FBRyxjQUFjLEdBQUcsRUFBRSxTQUFTLEdBQUcsR0FBRyxJQUFJLEVBQUUsR0FBRyxHQUFHLFdBQVc7QUFBRyxlQUFTLElBQUksR0FBRyxJQUFJLEdBQUcsSUFBSyxJQUFHLG9CQUFvQixJQUFJLEdBQUcsR0FBRyxHQUFHLE9BQU8sT0FBTyxJQUFJLElBQUksRUFBRTtBQUN6VCxTQUFHLE9BQU8sR0FBRyxLQUFLO0FBQUcsU0FBRyxVQUFVLEdBQUcsS0FBSyxHQUFHLG1CQUFtQjtBQUFHLFNBQUcsVUFBVSxLQUFLO0FBQUcsU0FBRyxRQUFRLEdBQUcsU0FBUztBQUFHLFNBQUcsb0JBQW9CLEdBQUcsZ0JBQWdCLEdBQUcsR0FBRyxHQUFHLENBQUM7QUFBRyxTQUFHLE9BQU8sR0FBRyxTQUFTO0FBQUcsU0FBRyxVQUFVLElBQUk7QUFBRyxTQUFHLFFBQVEsR0FBRyxLQUFLO0FBQUcsTUFBQUEsR0FBRSxNQUFNO0FBQVMsU0FBRyxJQUFJO0FBQUEsSUFDdFE7QUFBQSxFQUNGO0FBQ0EsU0FBT0E7QUFDVDtBQUVPLElBQU0sU0FBUyxDQUFDLEdBQUcsTUFBTTtBQUFFLFFBQU0sSUFBSSxLQUFLLElBQUksR0FBRyxLQUFLLElBQUksSUFBSSxJQUFJLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxLQUFLLEVBQUUsQ0FBQyxDQUFDLENBQUMsR0FBRyxJQUFJLElBQUksR0FBRyxJQUFJLEtBQUssSUFBSSxHQUFHLEtBQUssSUFBSSxJQUFJLEVBQUUsQ0FBQyxJQUFJLEtBQUssQ0FBQyxDQUFDO0FBQUcsVUFBUSxJQUFJLE1BQU0sSUFBSSxJQUFJLElBQUksTUFBTSxJQUFJLEtBQUs7QUFBRzs7O0FDN0lsTSxJQUFNLE1BQU07QUFFWixTQUFTLE9BQU8sR0FBRyxHQUFHO0FBQzNCLFFBQU0sSUFBSSxFQUFFLElBQUksS0FBSyxFQUFFLEtBQUssT0FBTyxJQUFJLEVBQUUsT0FBTyxJQUFJLEtBQUssSUFBSSxNQUFNLENBQUMsR0FBRyxJQUFJLEVBQUUsU0FBUyxNQUFNLElBQUksRUFBRSxPQUFPLEdBQUdHLE1BQUssQ0FBQyxFQUFFLEtBQUssR0FBRyxFQUFFLEtBQUssS0FBSyxDQUFDO0FBQ3pJLFNBQU8sRUFBRSxJQUFBQSxLQUFJLEtBQUssQ0FBQ0EsSUFBRyxDQUFDLElBQUksS0FBSyxJQUFJLENBQUMsSUFBSSxLQUFLLElBQUksQ0FBQyxJQUFJLEdBQUdBLElBQUcsQ0FBQyxJQUFJLEtBQUssSUFBSSxDQUFDLElBQUksR0FBR0EsSUFBRyxDQUFDLElBQUksS0FBSyxJQUFJLENBQUMsSUFBSSxLQUFLLElBQUksQ0FBQyxJQUFJLENBQUMsR0FBRyxLQUFLLEtBQUssSUFBSSxFQUFFLE1BQU0sR0FBRyxJQUFJLEVBQUUsTUFBTSxFQUFFO0FBQ3BLO0FBRU8sSUFBTSxPQUFPLENBQUMsR0FBRyxHQUFHQyxRQUFPLE1BQU07QUFBRSxRQUFNLElBQUksRUFBRSxJQUFJLElBQUksSUFBSSxNQUFNLE1BQU0sRUFBRSxJQUFJLEtBQUssS0FBSyxLQUFLLEtBQUssSUFBSSxHQUFHLEdBQUcsR0FBRyxPQUFPLE9BQU8sS0FBSyxJQUFJLE1BQU0sSUFBSSxFQUFFO0FBQUcsU0FBTyxFQUFFLEdBQUdBLFFBQU8sSUFBSSxJQUFJLEtBQUssSUFBSUEsS0FBSSxJQUFJLElBQUksR0FBRyxNQUFNLE9BQU8sS0FBSyxLQUFLLElBQUksRUFBRTtBQUFHO0FBRXZPLElBQU0sUUFBUSxDQUFDLEdBQUcsR0FBRyxRQUFRQSxRQUFPLE9BQU8sRUFBRSxNQUFNLENBQUMsS0FBSyxHQUFHLEdBQUdBLEtBQUksRUFBRSxHQUFHLEtBQUssS0FBSyxLQUFLLElBQUksU0FBUyxLQUFLLEVBQUUsSUFBSSxLQUFLLE1BQU0sTUFBTSxLQUFLLEtBQUssSUFBSSxLQUFLLE1BQU0sQ0FBQyxLQUFLLEtBQUssRUFBRSxDQUFDLENBQUMsR0FBRyxPQUFPQSxRQUFPLElBQUksSUFBSSxHQUFHLEVBQUUsSUFBSSxJQUFJLElBQUksTUFBTSxNQUFNQSxRQUFPLE9BQU8sSUFBSSxDQUFDLElBQUksRUFBRSxJQUFJLElBQUksSUFBSSxNQUFNLFFBQVEsS0FBSyxDQUFDLE1BQU0sTUFBTSxJQUFJLEVBQUU7OztBQ1RoVCxJQUFNLE1BQU0sQ0FBQyxPQUFPLE9BQU8sR0FBRztBQUE5QixJQUFpQyxNQUFNLE9BQU8sU0FBUztBQUNoRCxJQUFNLFlBQVksT0FBTyxTQUFTO0FBR3pDLElBQU0sSUFBSTtBQUFBLEVBQ1IsTUFBTSxFQUFFLEdBQUcsTUFBTSxHQUFHLENBQUMsQ0FBQyxPQUFPLE1BQU0sR0FBRyxHQUFHLENBQUMsTUFBTSxLQUFLLElBQUksQ0FBQyxHQUFHLEdBQUcsQ0FBQyxDQUFDLE9BQU8sT0FBTyxHQUFHLEdBQUcsQ0FBQyxNQUFNLE1BQU0sSUFBSSxDQUFDLEVBQUU7QUFBQSxFQUMxRyxJQUFJLEVBQUUsR0FBRyxNQUFNLEdBQUcsQ0FBQyxDQUFDLE9BQU8sTUFBTSxHQUFHLEdBQUcsQ0FBQyxNQUFNLE1BQU0sR0FBRyxDQUFDLEdBQUcsR0FBRyxDQUFDLENBQUMsT0FBTyxPQUFPLElBQUksR0FBRyxDQUFDLE1BQU0sT0FBTyxJQUFJLENBQUMsRUFBRTtBQUFBLEVBQzFHLE9BQU8sRUFBRSxHQUFHLE1BQU0sR0FBRyxDQUFDLENBQUMsTUFBTSxLQUFLLElBQUksR0FBRyxDQUFDLE1BQU0sTUFBTSxJQUFJLENBQUMsR0FBRyxHQUFHLENBQUMsQ0FBQyxPQUFPLElBQU0sSUFBSSxHQUFHLENBQUMsTUFBTSxPQUFPLEdBQUcsQ0FBQyxFQUFFO0FBQUEsRUFDM0csT0FBTyxFQUFFLEdBQUcsTUFBTSxHQUFHLENBQUMsQ0FBQyxNQUFNLE1BQU0sR0FBRyxHQUFHLENBQUMsTUFBTSxNQUFNLEdBQUcsQ0FBQyxHQUFHLEdBQUcsQ0FBQyxDQUFDLE1BQU0sT0FBTyxJQUFJLEdBQUcsQ0FBQyxNQUFNLE9BQU8sR0FBRyxDQUFDLEVBQUU7QUFBQSxFQUMxRyxPQUFPLEVBQUUsR0FBRyxNQUFNLEdBQUcsQ0FBQyxDQUFDLE9BQU8sTUFBTSxJQUFJLEdBQUcsQ0FBQyxNQUFNLE1BQU0sSUFBSSxDQUFDLEdBQUcsR0FBRyxDQUFDLENBQUMsT0FBTyxNQUFNLElBQUksR0FBRyxDQUFDLE1BQU0sTUFBTSxJQUFJLENBQUMsRUFBRTtBQUFBLEVBQzdHLE9BQU8sRUFBRSxHQUFHLE1BQU0sR0FBRyxDQUFDLENBQUMsTUFBTSxPQUFPLEdBQUcsR0FBRyxDQUFDLEtBQUssS0FBSyxJQUFJLENBQUMsR0FBRyxHQUFHLENBQUMsQ0FBQyxPQUFPLE9BQU8sSUFBSSxHQUFHLENBQUMsTUFBTSxPQUFPLElBQUksQ0FBQyxFQUFFO0FBQUEsRUFDNUcsT0FBTyxFQUFFLEdBQUcsS0FBSyxHQUFHLENBQUMsQ0FBQyxPQUFPLE1BQU0sR0FBRyxHQUFHLENBQUMsR0FBSyxLQUFLLElBQUksQ0FBQyxHQUFHLEdBQUcsQ0FBQyxDQUFDLE9BQU8sT0FBTyxJQUFJLEdBQUcsQ0FBQyxNQUFNLE9BQU8sSUFBSSxDQUFDLEVBQUU7QUFBQSxFQUMzRyxNQUFNLEVBQUUsR0FBRyxNQUFNLEdBQUcsQ0FBQyxDQUFDLE1BQU0sTUFBTSxJQUFJLEdBQUcsQ0FBQyxNQUFNLE1BQU0sR0FBRyxDQUFDLEdBQUcsR0FBRyxDQUFDLENBQUMsT0FBTyxPQUFPLElBQUksR0FBRyxDQUFDLE1BQU0sT0FBTyxJQUFJLENBQUMsRUFBRTtBQUFBLEVBQzVHLFFBQVEsRUFBRSxHQUFHLE1BQU0sR0FBRyxDQUFDLENBQUMsT0FBTyxNQUFNLElBQUksR0FBRyxDQUFDLE1BQU0sTUFBTSxJQUFJLENBQUMsR0FBRyxHQUFHLENBQUMsQ0FBQyxPQUFPLE9BQU8sSUFBSSxHQUFHLENBQUMsTUFBTSxPQUFPLElBQUksQ0FBQyxFQUFFO0FBQUEsRUFDaEgsT0FBTyxFQUFFLEdBQUcsTUFBTSxHQUFHLENBQUMsQ0FBQyxNQUFNLE1BQU0sSUFBSSxHQUFHLENBQUMsTUFBTSxNQUFNLEtBQUssQ0FBQyxHQUFHLEdBQUcsQ0FBQyxDQUFDLE9BQU8sT0FBTyxJQUFJLEdBQUcsQ0FBQyxNQUFNLE9BQU8sSUFBSSxDQUFDLEVBQUU7QUFBQSxFQUMvRyxNQUFNLEVBQUUsR0FBRyxHQUFHLEdBQUcsQ0FBQyxDQUFDLE9BQU8sTUFBTSxJQUFJLEdBQUcsQ0FBQyxNQUFNLE1BQU0sSUFBSSxDQUFDLEdBQUcsR0FBRyxDQUFDLENBQUMsT0FBTyxPQUFPLElBQUksR0FBRyxDQUFDLE1BQU0sT0FBTyxJQUFJLENBQUMsRUFBRTtBQUFBLEVBQzNHLE9BQU8sRUFBRSxHQUFHLEdBQUcsR0FBRyxDQUFDLENBQUMsT0FBTyxNQUFNLEdBQUcsR0FBRyxDQUFDLE1BQU0sTUFBTSxHQUFHLENBQUMsR0FBRyxHQUFHLENBQUMsQ0FBQyxPQUFPLE9BQU8sSUFBSSxHQUFHLENBQUMsTUFBTSxPQUFPLElBQUksQ0FBQyxFQUFFO0FBQUEsRUFDMUcsT0FBTyxFQUFFLEdBQUcsR0FBRyxHQUFHLENBQUMsQ0FBQyxNQUFNLE1BQU0sR0FBRyxHQUFHLENBQUMsS0FBSyxNQUFNLEdBQUcsQ0FBQyxHQUFHLEdBQUcsQ0FBQyxDQUFDLE9BQU8sT0FBTyxJQUFJLEdBQUcsQ0FBQyxNQUFNLE9BQU8sSUFBSSxDQUFDLEVBQUU7QUFDMUc7QUFDQSxJQUFNLEtBQUssQ0FBQyxHQUFHLEdBQUcsTUFBTSxDQUFDLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsQ0FBQyxHQUFHLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsQ0FBQyxHQUFHLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsQ0FBQyxDQUFDO0FBQzVFLElBQU0sUUFBUSxDQUFDLEdBQUcsR0FBRyxNQUFNO0FBQUUsTUFBSSxPQUFPLE1BQU0sV0FBVyxFQUFFLENBQUMsSUFBSTtBQUFHLE1BQUksT0FBTyxNQUFNLFdBQVcsRUFBRSxDQUFDLElBQUk7QUFBRyxTQUFPLEVBQUUsR0FBRyxJQUFJLEVBQUUsR0FBRyxFQUFFLEdBQUcsQ0FBQyxHQUFHLEdBQUcsQ0FBQyxHQUFHLEVBQUUsRUFBRSxDQUFDLEdBQUcsRUFBRSxFQUFFLENBQUMsR0FBRyxDQUFDLEdBQUcsR0FBRyxFQUFFLEVBQUUsQ0FBQyxHQUFHLEVBQUUsRUFBRSxDQUFDLEdBQUcsQ0FBQyxDQUFDLEdBQUcsR0FBRyxDQUFDLEdBQUcsRUFBRSxFQUFFLENBQUMsR0FBRyxFQUFFLEVBQUUsQ0FBQyxHQUFHLENBQUMsR0FBRyxHQUFHLEVBQUUsRUFBRSxDQUFDLEdBQUcsRUFBRSxFQUFFLENBQUMsR0FBRyxDQUFDLENBQUMsRUFBRTtBQUFHO0FBSy9PLElBQU0sU0FBUyxDQUFDLEdBQUcsR0FBRyxNQUFNO0FBQUUsUUFBTSxJQUFJLEtBQUssSUFBSSxDQUFDLEdBQUcsSUFBSSxLQUFLLElBQUksQ0FBQyxHQUFHLEtBQUssQ0FBQyxNQUFNLEtBQUssSUFBSSxHQUFHLENBQUMsSUFBSSxPQUFPO0FBQUcsU0FBTyxFQUFFLEdBQUcsRUFBRSxHQUFHLEdBQUcsQ0FBQyxDQUFDLEVBQUUsRUFBRSxDQUFDLEVBQUUsQ0FBQyxHQUFHLEVBQUUsRUFBRSxDQUFDLEVBQUUsQ0FBQyxHQUFHLEVBQUUsRUFBRSxDQUFDLEVBQUUsQ0FBQyxJQUFJLElBQUksTUFBTSxDQUFDLEdBQUcsQ0FBQyxFQUFFLEVBQUUsQ0FBQyxFQUFFLENBQUMsR0FBRyxFQUFFLEVBQUUsQ0FBQyxFQUFFLENBQUMsR0FBRyxFQUFFLEVBQUUsQ0FBQyxFQUFFLENBQUMsSUFBSSxJQUFJLE1BQU0sQ0FBQyxDQUFDLEdBQUcsR0FBRyxDQUFDLENBQUMsRUFBRSxFQUFFLENBQUMsRUFBRSxDQUFDLEdBQUcsRUFBRSxFQUFFLENBQUMsRUFBRSxDQUFDLElBQUksR0FBRyxDQUFDLEdBQUcsRUFBRSxFQUFFLENBQUMsRUFBRSxDQUFDLElBQUksSUFBSSxNQUFNLENBQUMsR0FBRyxDQUFDLEVBQUUsRUFBRSxDQUFDLEVBQUUsQ0FBQyxHQUFHLEVBQUUsRUFBRSxDQUFDLEVBQUUsQ0FBQyxJQUFJLEdBQUcsQ0FBQyxDQUFDLEdBQUcsRUFBRSxFQUFFLENBQUMsRUFBRSxDQUFDLElBQUksSUFBSSxNQUFNLENBQUMsQ0FBQyxFQUFFO0FBQUc7QUFHdFcsU0FBUyxLQUFLQyxJQUFHLEdBQUcsR0FBRyxHQUFHQyxNQUFLLE1BQU0sR0FBRyxHQUFHLFNBQVMsUUFBUTtBQUMxRCxRQUFNLEtBQUssRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLEdBQUcsS0FBSyxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsR0FBRyxLQUFLLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxHQUFHLElBQUksS0FBSyxNQUFNLElBQUksSUFBSSxFQUFFLEtBQUssTUFBTSxJQUFJLEtBQUssSUFBSSxHQUFHQSxPQUFNLEtBQUssR0FBRyxJQUFJLElBQUk7QUFDdEksUUFBTSxJQUFJLENBQUMsRUFBRSxDQUFDLElBQUksS0FBSyxHQUFHLEVBQUUsQ0FBQyxJQUFJLEtBQUssR0FBRyxFQUFFLENBQUMsSUFBSSxLQUFLLENBQUMsR0FBRyxJQUFJLEtBQUssS0FBSyxLQUFLLElBQUksSUFBSUEsT0FBTUEsT0FBTSxJQUFJLEtBQUssQ0FBQyxDQUFDLElBQUk7QUFDL0csUUFBTSxJQUFJLEVBQUUsRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLEtBQUssSUFBSSxLQUFLLENBQUMsSUFBSSxJQUFJLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxLQUFLLElBQUksS0FBSyxDQUFDLElBQUksSUFBSSxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsS0FBSyxJQUFJLEtBQUssQ0FBQyxJQUFJLENBQUM7QUFDNUcsRUFBQUQsR0FBRSxJQUFJLE9BQU8sSUFBSSxHQUFHLElBQUksR0FBRyxHQUFHLENBQUMsQ0FBQyxHQUFHLENBQUM7QUFBRyxFQUFBQSxHQUFFLElBQUksT0FBTyxJQUFJLEdBQUcsSUFBSSxHQUFHLEdBQUcsSUFBSSxJQUFJLENBQUMsR0FBRyxDQUFDO0FBQUcsRUFBQUEsR0FBRSxJQUFJLFFBQVEsSUFBSSxHQUFHLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsR0FBRyxHQUFHLEdBQUcsQ0FBQyxDQUFDLEdBQUcsQ0FBQztBQUMvSSxFQUFBQSxHQUFFLElBQUksU0FBUyxJQUFJLEdBQUcsSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxHQUFHLE1BQU0sQ0FBQyxDQUFDO0FBQ3pEO0FBR08sU0FBUyxPQUFPQSxJQUFHLEdBQUc7QUFDM0IsUUFBTSxNQUFNLEVBQUUsT0FBTyxTQUFTLElBQUksRUFBRSxHQUFHLElBQUksRUFBRSxRQUFRLElBQUksR0FBRyxJQUFJLE9BQU8sRUFBRSxTQUFTLFdBQVcsRUFBRSxFQUFFLElBQUksSUFBSSxFQUFFLE1BQU0sTUFBTSxLQUFLLElBQUksSUFBSSxHQUFHLElBQUksT0FBTyxLQUFLLE1BQU0sRUFBRTtBQUMvSixRQUFNLElBQUksSUFBSSxFQUFFLE1BQU0sSUFBSSxFQUFFLEdBQUcsRUFBRSxHQUFHLEVBQUUsR0FBRyxHQUFHLEVBQUUsT0FBTyxHQUFJLEVBQUUsU0FBUyxDQUFFLEdBQUcsSUFBSSxHQUFHLEdBQUcsR0FBRyxHQUFHLEdBQUcsRUFBRSxJQUFJLEtBQUssRUFBRSxLQUFLLENBQUMsQ0FBQztBQUNoSCxFQUFBQSxHQUFFLElBQUksS0FBSyxDQUFDO0FBQ1osUUFBTSxPQUFPLENBQUMsR0FBRyxNQUFNLEtBQUssSUFBSSxJQUFJLE1BQU0sSUFBSSxHQUFHLElBQUksSUFBSSxLQUFLLE9BQU8sRUFBRSxJQUFJLFFBQVEsRUFBRSxRQUFRLEtBQUssTUFBTSxJQUFJLEVBQUUsVUFBVTtBQUN4SCxhQUFXLEtBQUssQ0FBQyxHQUFHLENBQUMsR0FBRztBQUN0QixVQUFNLElBQUksSUFBSSxJQUFJLElBQUksSUFBSSxFQUFFLEVBQUUsQ0FBQyxHQUFHLElBQUksRUFBRSxFQUFFLENBQUM7QUFDM0MsU0FBS0EsSUFBRyxHQUFHLENBQUMsT0FBTyxHQUFHLE1BQU0sSUFBSSxHQUFHLENBQUMsRUFBRSxDQUFDLElBQUksS0FBSyxHQUFHLElBQUksR0FBRyxFQUFFLENBQUMsSUFBSSxLQUFLLElBQUksR0FBRyxJQUFJLEdBQUcsRUFBRSxDQUFDLENBQUMsR0FBRyxNQUFNLENBQUMsT0FBTyxHQUFHLE1BQU0sS0FBSyxHQUFHLE9BQU8sR0FBRyxFQUFFLFFBQVEsUUFBUSxDQUFDLEdBQUcsR0FBRyxJQUFJLE9BQU8sS0FBSyxHQUFHLEdBQUcsQ0FBQyxFQUFFLE1BQU0sR0FBRyxDQUFDLENBQUM7QUFDak0sU0FBS0EsSUFBRyxHQUFHLENBQUMsTUFBTSxHQUFHLE1BQU0sSUFBSSxHQUFHLENBQUMsRUFBRSxDQUFDLElBQUksS0FBSyxJQUFJLEdBQUcsSUFBSSxHQUFHLEVBQUUsQ0FBQyxJQUFJLEtBQUssSUFBSSxHQUFHLElBQUksR0FBRyxFQUFFLENBQUMsQ0FBQyxHQUFHLE1BQU0sQ0FBQyxPQUFPLEdBQUcsS0FBSyxHQUFHLEdBQUcsS0FBSyxFQUFFLFFBQVEsS0FBSyxFQUFFLFFBQVEsUUFBUSxDQUFDLEVBQUUsSUFBSSxNQUFNLE1BQU0sR0FBRyxPQUFPLEdBQUcsQ0FBQyxDQUFDO0FBQUEsRUFDcE07QUFDQSxRQUFNRSxLQUFJLEVBQUUsUUFBUSxDQUFDLEdBQUcsQ0FBQyxHQUFHLFFBQVEsQ0FBQyxFQUFFLFNBQVUsSUFBSSxPQUFRLElBQUksUUFBUSxPQUFPLEdBQUcsTUFBTSxLQUFLLEVBQUUsUUFBUSxLQUFLO0FBQzdHLE1BQUksQ0FBQyxFQUFFLE9BQVEsWUFBVyxLQUFLLENBQUMsSUFBSSxDQUFDLEVBQUcsQ0FBQUYsR0FBRSxJQUFJLFNBQVMsSUFBSSxHQUFHLElBQUksUUFBUSxJQUFJLE1BQU1FLEdBQUUsQ0FBQyxHQUFHLElBQUksQ0FBQyxJQUFJLE9BQU8sRUFBRSxRQUFRLFFBQVEsTUFBTUEsR0FBRSxDQUFDLEdBQUcsSUFBSSxDQUFDLElBQUksT0FBTyxPQUFPLEdBQUcsTUFBTSxHQUFHLEdBQUcsUUFBUSxLQUFLLFFBQVEsTUFBTSxPQUFPLElBQUksQ0FBQyxDQUFDO0FBQ3ROLFNBQU87QUFDVDtBQUNPLFNBQVMsTUFBTUYsSUFBRyxHQUFHO0FBQUUsUUFBTSxJQUFJLE9BQU9BLElBQUcsQ0FBQztBQUFHLEVBQUFBLEdBQUUsSUFBSSxFQUFFLE9BQU8sU0FBUyxXQUFXLENBQUM7QUFBRyxNQUFJLEVBQUUsS0FBTSxDQUFBQSxHQUFFLElBQUksVUFBVSxDQUFDO0FBQUcsU0FBTztBQUFHO0FBSXZJLElBQU0sUUFBUSxFQUFFLE9BQU8sQ0FBQyxPQUFPLEtBQUssSUFBSSxHQUFHLE1BQU0sQ0FBQyxNQUFNLE9BQU8sSUFBSSxHQUFHLEtBQUssQ0FBQyxLQUFLLEtBQUssSUFBSSxHQUFHLE9BQU8sQ0FBQyxHQUFHLE1BQU0sQ0FBQyxHQUFHLE1BQU0sQ0FBQyxHQUFHLE1BQU0sQ0FBQyxHQUFHLEtBQUssQ0FBQyxNQUFNLE1BQU0sSUFBSSxHQUFHLE1BQU0sQ0FBQyxHQUFHLEtBQUssQ0FBQyxHQUFHLE9BQU8sQ0FBQyxNQUFNLE9BQU8sR0FBRyxHQUFHLE1BQU0sQ0FBQyxHQUFHLE1BQU0sQ0FBQyxHQUFHLE1BQU0sQ0FBQyxLQUFLLE1BQU0sSUFBSSxHQUFHLE1BQU0sQ0FBQyxLQUFLLE9BQU8sR0FBRyxFQUFFO0FBQzNRLFNBQVMsTUFBTUEsSUFBRyxHQUFHO0FBQzFCLFFBQU0sSUFBSSxFQUFFLEdBQUcsSUFBSSxFQUFFLEtBQUssR0FBRyxJQUFJLEVBQUUsUUFBUSxHQUFHLElBQUksRUFBRSxTQUFTLE1BQU0sRUFBRSxHQUFHLElBQUksRUFBRSxTQUFTLFdBQVcsSUFBSSxFQUFFLFFBQVEsR0FBRyxNQUFNLEtBQUssSUFBSSxLQUFLLElBQUksQ0FBQyxDQUFDLElBQUksT0FBTyxLQUFLLElBQUksS0FBSyxJQUFJLElBQUksR0FBRyxJQUFJLFFBQVEsSUFBSSxPQUFPLElBQUk7QUFDNU0sUUFBTSxJQUFJLElBQUksSUFBSSxFQUFFLEdBQUcsRUFBRSxHQUFHLEVBQUUsR0FBRyxHQUFHLEVBQUUsT0FBTyxHQUFHLEdBQUcsRUFBRSxLQUFLLENBQUMsR0FBRyxJQUFJLEdBQUcsT0FBTyxPQUFPLEVBQUUsT0FBTyxNQUFNLEtBQUssSUFBSSxFQUFFLElBQUksSUFBSSxLQUFLLElBQUksTUFBTSxHQUFHLEdBQUcsR0FBRyxLQUFLLElBQUksQ0FBQyxJQUFJLE9BQU8sS0FBSyxFQUFFLFFBQVEsRUFBRSxDQUFDO0FBQ3BMLFFBQU0sTUFBTSxDQUFDLEtBQUssR0FBRyxPQUFPLEdBQUdHLE1BQUssQ0FBQyxHQUFHLEdBQUcsQ0FBQyxNQUFNO0FBQUUsUUFBSSxDQUFDLEVBQUcsUUFBTztBQUFHLFVBQU0sSUFBSSxNQUFNLEdBQUcsR0FBRyxJQUFJLEVBQUUsUUFBUSxNQUFNLElBQUksR0FBRyxJQUFJLEtBQUssSUFBSSxJQUFJLE1BQU0sRUFBRSxDQUFDLElBQUksSUFBSSxFQUFFLENBQUMsSUFBSSxDQUFDLElBQUksTUFBTSxJQUFJLEtBQUssSUFBSSxJQUFJLE9BQU8sSUFBSSxJQUFJLEdBQUcsSUFBSSxFQUFFLENBQUMsSUFBSSxJQUFJLE1BQU0sRUFBRSxDQUFDLElBQUksSUFBSSxJQUFJLEdBQUcsRUFBRSxDQUFDLElBQUksSUFBSSxJQUFJLE9BQU8sQ0FBQyxDQUFDO0FBQUcsUUFBSSxFQUFFLEdBQUksR0FBRSxHQUFHLEdBQUcsSUFBSSxNQUFNLEdBQUcsR0FBR0EsR0FBRTtBQUFHLFdBQU8sSUFBSSxJQUFJLElBQUksR0FBRyxJQUFJQSxJQUFHLENBQUMsR0FBR0EsSUFBRyxDQUFDLEdBQUdBLElBQUcsQ0FBQyxHQUFHLEdBQUcsR0FBRyxHQUFHLElBQUksT0FBTyxDQUFDLENBQUMsR0FBRyxJQUFJLENBQUNBLElBQUcsQ0FBQyxHQUFHLENBQUNBLElBQUcsQ0FBQyxHQUFHLENBQUNBLElBQUcsQ0FBQyxDQUFDLENBQUMsSUFBSTtBQUFBLEVBQUc7QUFDamEsUUFBTUMsUUFBTyxJQUFJO0FBQUssYUFBVyxLQUFLLENBQUMsR0FBRyxDQUFDLEdBQUc7QUFBRSxVQUFNLElBQUksSUFBSSxJQUFJLElBQUksSUFBSSxLQUFLLElBQUksSUFBSSxJQUFJLEtBQUssRUFBRSxHQUFHLElBQUksQ0FBQyxPQUFPLEdBQUcsT0FBTyxNQUFNLEtBQUssSUFBSSxHQUFHLEtBQUssSUFBSSxJQUFJLElBQUksS0FBSyxFQUFFLENBQUMsSUFBSSxPQUFPLEdBQUcsSUFBSSxNQUFNLENBQUM7QUFBRyxRQUFJQSxNQUFNLENBQUFKLEdBQUUsSUFBSSxPQUFPLElBQUksR0FBRyxJQUFJLENBQUMsT0FBTyxHQUFHLE9BQU8sQ0FBQyxHQUFHLEdBQUcsSUFBSSxDQUFDLEdBQUcsQ0FBQyxLQUFLLE1BQU0sS0FBSyxDQUFDO0FBQUcsSUFBQUEsR0FBRSxJQUFJLFNBQVMsSUFBSSxJQUFJLFFBQVEsR0FBRyxHQUFHLENBQUMsR0FBRyxJQUFJLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxDQUFDLENBQUMsR0FBRyxDQUFDO0FBQUEsRUFBRztBQUMvVixFQUFBQSxHQUFFLElBQUksU0FBUyxLQUFLLEVBQUUsUUFBUSxTQUFTLElBQUksR0FBRyxJQUFJLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxHQUFHLElBQUksTUFBTSxDQUFDLENBQUMsSUFBSSxHQUFHLENBQUM7QUFBRyxNQUFJLEVBQUUsR0FBSSxHQUFFLEdBQUcsT0FBTyxNQUFNLEdBQUcsR0FBRyxHQUFHLEdBQUc7QUFBRyxNQUFJLEtBQUssR0FBRztBQUFFLFVBQU0sSUFBSyxJQUFJLE1BQU8sR0FBRyxJQUFJLElBQUksT0FBTyxJQUFJLE9BQU8sSUFBSSxNQUFNLEtBQUssSUFBSSxRQUFRLE9BQU87QUFBRyxJQUFBQSxHQUFFLElBQUksVUFBVSxJQUFJLElBQUksU0FBUyxHQUFHLEdBQUcsQ0FBQyxHQUFHLEdBQUcsR0FBRyxDQUFDLEdBQUcsSUFBSSxHQUFHLEdBQUcsR0FBRyxHQUFHLEdBQUcsSUFBSSxJQUFJLElBQUksU0FBUyxJQUFJLElBQUksSUFBSSxDQUFDLEdBQUcsQ0FBQyxHQUFHLEdBQUcsQ0FBQyxHQUFHLE1BQU0sQ0FBQztBQUFBLEVBQUc7QUFDOVcsTUFBSSxLQUFLLEVBQUcsQ0FBQUEsR0FBRSxJQUFJLFNBQVMsSUFBSSxRQUFRLEdBQUcsR0FBRyxDQUFDLEdBQUcsT0FBTyxJQUFJLENBQUMsQ0FBQztBQUFHLE1BQUksS0FBSyxHQUFJLENBQUFBLEdBQUUsSUFBSSxVQUFVLEdBQUcsQ0FBQyxNQUFNLE1BQU0sSUFBSSxDQUFDO0FBQUcsTUFBSSxLQUFLLEVBQUcsQ0FBQUEsR0FBRSxJQUFJLFVBQVUsSUFBSSxPQUFPLEdBQUcsR0FBRyxDQUFDLEdBQUcsR0FBRyxLQUFLLENBQUMsQ0FBQztBQUFHLE1BQUksS0FBSyxFQUFHLENBQUFBLEdBQUUsSUFBSSxVQUFVLElBQUksSUFBSSxTQUFTLEdBQUcsR0FBRyxDQUFDLEdBQUcsT0FBTyxDQUFDLENBQUMsR0FBRyxJQUFJLEdBQUcsR0FBRyxHQUFHLEdBQUcsSUFBSSxJQUFJLEtBQUssR0FBRyxJQUFJLElBQUksTUFBTSxHQUFHLElBQUksSUFBSSxJQUFJLENBQUMsQ0FBQztBQUN0VCxRQUFNRSxLQUFJLEVBQUUsUUFBUSxDQUFDLEdBQUcsQ0FBQyxHQUFHLEtBQUssSUFBSSxRQUFRLElBQUksR0FBRyxJQUFJLEdBQUcsTUFBTSxHQUFHLE9BQU8sT0FBTyxDQUFDLE1BQU1BLEdBQUUsQ0FBQyxHQUFHLElBQUksQ0FBQyxJQUFJLE1BQU0sTUFBTUEsR0FBRSxDQUFDLEdBQUcsSUFBSSxDQUFDLElBQUksTUFBTSxPQUFPLE9BQU8sS0FBSyxJQUFJLElBQUksR0FBRyxJQUFJLElBQUksQ0FBQyxDQUFDO0FBQUcsRUFBQUYsR0FBRSxJQUFJLFNBQVMsSUFBSSxDQUFDO0FBQ3hNLE1BQUksS0FBSyxHQUFHO0FBQUUsVUFBTSxLQUFLLEtBQUssRUFBRSxTQUFVLElBQUksT0FBUSxJQUFJLFFBQVEsTUFBTSxLQUFLLEtBQUssSUFBSSxPQUFPLElBQUksR0FBRyxDQUFDLEdBQUcsS0FBSyxJQUFJLENBQUM7QUFBRyxJQUFBQSxHQUFFLElBQUksUUFBUSxJQUFJLElBQUksSUFBSSxHQUFHLE9BQU8sSUFBSSxLQUFLLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxJQUFJLENBQUMsQ0FBQyxDQUFDO0FBQUcsSUFBQUEsR0FBRSxJQUFJLFNBQVMsSUFBSSxJQUFJLElBQUksTUFBTUUsR0FBRSxDQUFDLEdBQUcsSUFBSSxDQUFDLElBQUksT0FBTyxNQUFNLE1BQU1BLEdBQUUsQ0FBQyxHQUFHLElBQUksQ0FBQyxJQUFJLE1BQU0sTUFBTSxHQUFHLEdBQUcsR0FBRyxPQUFPLFFBQVEsSUFBSSxJQUFJLENBQUMsQ0FBQztBQUFBLEVBQUcsTUFBTyxDQUFBRixHQUFFLElBQUksVUFBVSxFQUFFO0FBQ3ZWLE1BQUksS0FBSyxFQUFHLENBQUFBLEdBQUUsSUFBSSxTQUFTLElBQUksUUFBUSxJQUFJLEdBQUcsQ0FBQyxHQUFHLE1BQU0sQ0FBQyxDQUFDLEdBQUcsQ0FBQyxHQUFHLEdBQUcsQ0FBQyxHQUFHLE1BQU0sTUFBTSxLQUFLLElBQUksSUFBSSxDQUFDLENBQUM7QUFBRyxNQUFJLEtBQUssRUFBRyxDQUFBQSxHQUFFLElBQUksVUFBVSxJQUFJLElBQUksU0FBUyxJQUFJLEdBQUcsQ0FBQyxHQUFHLE1BQU0sSUFBSSxDQUFDLEdBQUcsSUFBSSxHQUFHLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxJQUFJLElBQUksTUFBTSxJQUFJLElBQUksUUFBUSxLQUFLLEVBQUUsUUFBUSxLQUFLLE1BQU0sS0FBSyxJQUFJLElBQUksRUFBRSxJQUFJLENBQUMsQ0FBQyxHQUFHLENBQUMsR0FBRyxHQUFHLENBQUMsR0FBRyxHQUFHO0FBQUcsTUFBSSxLQUFLLEdBQUksQ0FBQUEsR0FBRSxJQUFJLFNBQVMsSUFBSSxJQUFJLFFBQVEsSUFBSSxHQUFHLENBQUMsTUFBTSxNQUFNLENBQUMsQ0FBQyxHQUFHLElBQUksR0FBRyxHQUFHLEdBQUcsR0FBRyxHQUFHLEdBQUcsSUFBSSxJQUFJLE1BQU0sR0FBRyxDQUFDLENBQUMsQ0FBQztBQUNsWixNQUFJLEtBQUssS0FBSyxFQUFFLE9BQVEsWUFBVyxLQUFLLENBQUMsR0FBRyxDQUFDLEdBQUc7QUFBRSxVQUFNLElBQUksSUFBSSxJQUFJLElBQUksSUFBSSxFQUFFLE9BQU8sQ0FBQyxLQUFLLENBQUMsT0FBTyxHQUFHLE9BQU8sT0FBTyxLQUFLLElBQUksSUFBSSxJQUFJLEtBQUssRUFBRSxJQUFJLE1BQU0sQ0FBQyxHQUFHLElBQUksQ0FBQyxNQUFNLElBQUksRUFBRSxDQUFDLElBQUksUUFBUSxJQUFJLE1BQU0sRUFBRSxDQUFDLElBQUksSUFBSSxJQUFJO0FBQUcsUUFBSUksT0FBTTtBQUFFLE1BQUFKLEdBQUUsSUFBSSxPQUFPLElBQUksR0FBRyxJQUFJLENBQUMsT0FBTyxHQUFHLE1BQU0sQ0FBQyxHQUFHLEdBQUcsSUFBSSxDQUFDLEdBQUcsQ0FBQyxLQUFLLE1BQU0sS0FBSyxDQUFDO0FBQUcsTUFBQUEsR0FBRSxJQUFJLE9BQU8sSUFBSSxHQUFHLElBQUksR0FBRyxHQUFHLElBQUksQ0FBQyxHQUFHLENBQUMsS0FBSyxNQUFNLEtBQUssQ0FBQztBQUFBLElBQUc7QUFBRSxJQUFBQSxHQUFFLElBQUksU0FBUyxJQUFJLElBQUksUUFBUSxHQUFHLEdBQUcsQ0FBQyxHQUFHLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsR0FBRyxHQUFHLElBQUksR0FBRyxDQUFDLEdBQUcsQ0FBQztBQUFBLEVBQUc7QUFDOWIsU0FBTztBQUNUOzs7QUNqRUEsSUFBTSxNQUFNLE9BQU8sU0FBUztBQUE1QixJQUErQkssT0FBTSxPQUFPLFNBQVM7QUFBckQsSUFBd0QsUUFBUSxDQUFDLE1BQU0sTUFBTSxJQUFJO0FBRTFFLElBQU0sSUFBSSxFQUFFLE9BQU8sR0FBRyxNQUFNLENBQUMsR0FBRyxLQUFLLE1BQU0sT0FBTyxJQUFJLEtBQUssTUFBTSxPQUFPLElBQUksTUFBTSxHQUFHLFFBQVEsSUFBSSxNQUFNLEdBQUcsS0FBSyxFQUFFLE1BQU0sQ0FBQyxHQUFHLE9BQU8sR0FBRyxHQUFHLEtBQUssTUFBTSxPQUFPLElBQUksTUFBTSxNQUFNLFFBQVEsSUFBSSxLQUFLLEtBQUssS0FBSyxPQUFPLE1BQU0sQ0FBQyxHQUFHLFFBQVEsR0FBRyxNQUFNLE1BQU0sVUFBVSxJQUFJLE1BQU0sQ0FBQyxHQUFHLEtBQUssTUFBTSxPQUFPLEdBQUc7QUFDalMsSUFBTSxNQUFNLE9BQU8sWUFBWSxTQUFTLElBQUksQ0FBQyxHQUFHLE1BQU0sQ0FBQyxFQUFFLElBQUksQ0FBQyxDQUFDLENBQUM7QUFFekQsSUFBTSxRQUFRLEVBQUUsT0FBTyxXQUFXLE9BQU8sV0FBVyxPQUFPLFdBQVcsUUFBUSxXQUFXLE9BQU8sV0FBVyxRQUFRLFdBQVcsT0FBTyxXQUFXLE1BQU0sV0FBVyxPQUFPLFdBQVcsTUFBTSxVQUFVO0FBRW5NLFNBQVMsUUFBUUMsSUFBRyxHQUFHO0FBQzVCLE1BQUksS0FBSztBQUFHLFFBQU0sSUFBSTtBQUFBLElBQ3BCLElBQUksR0FBRztBQUFFLFdBQUssR0FBRyxDQUFDO0FBQUEsSUFBRztBQUFBLElBQUcsSUFBSSxDQUFDLE1BQU0sT0FBTyxHQUFHLElBQUksRUFBRTtBQUFBLElBQUcsS0FBSyxDQUFDLEdBQUcsR0FBRyxNQUFNLENBQUMsR0FBRyxJQUFJLEVBQUUsR0FBRyxDQUFDLEdBQUcsSUFBSSxFQUFFO0FBQUEsSUFDL0YsSUFBSSxNQUFNLEdBQUcsR0FBRyxHQUFHLEtBQUssR0FBRyxLQUFLLEdBQUcsS0FBSyxHQUFHLElBQUksR0FBRyxHQUFHLE1BQU07QUFBRSxZQUFNLElBQUksRUFBRSxHQUFHLENBQUM7QUFBRyxVQUFJLElBQUksS0FBTTtBQUFRLFlBQU0sSUFBSSxNQUFNLFFBQVEsQ0FBQyxJQUFJLElBQUksQ0FBQyxHQUFHLEdBQUcsQ0FBQztBQUFHLE1BQUFBLEdBQUUsSUFBSSxNQUFNLElBQUksR0FBRyxJQUFJLEdBQUcsSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxJQUFJLEtBQUssSUFBSSxHQUFHLENBQUMsR0FBRyxFQUFFLENBQUMsQ0FBQyxHQUFHLEdBQUcsSUFBSTtBQUFBLElBQUc7QUFBQSxJQUM5TyxLQUFLLEdBQUcsR0FBRyxHQUFHLEdBQUcsTUFBTTtBQUFFLFlBQU0sSUFBSSxFQUFFLElBQUksR0FBRyxDQUFDLEdBQUcsSUFBSSxFQUFFLElBQUksR0FBRyxDQUFDO0FBQUcsTUFBQUEsR0FBRSxJQUFJLE9BQU8sSUFBSSxHQUFHLEdBQUcsQ0FBQyxHQUFHLEdBQUcsSUFBSTtBQUFBLElBQUc7QUFBQSxJQUN0RyxLQUFLLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxJQUFJLEdBQUcsT0FBTyxHQUFHO0FBQUUsWUFBTSxJQUFJLEVBQUUsR0FBRyxDQUFDO0FBQUcsVUFBSSxJQUFJLElBQUssQ0FBQUEsR0FBRSxLQUFLLElBQUksSUFBSSxJQUFJLEtBQUssSUFBSSxJQUFJLElBQUksTUFBTSxJQUFJLEtBQUssSUFBSSxLQUFLLE9BQU8sR0FBRyxHQUFHLEdBQUcsR0FBRyxDQUFDLEdBQUcsR0FBRyxHQUFHLEdBQUcsTUFBTSxHQUFHLElBQUksQ0FBQztBQUFBLElBQUc7QUFBQTtBQUFBLElBQ3BMLE1BQU0sR0FBRyxHQUFHLEdBQUcsR0FBRyxJQUFJLEtBQUs7QUFBRSxZQUFNLElBQUksRUFBRSxHQUFHLENBQUM7QUFBRyxNQUFBQSxHQUFFLEtBQUssSUFBSSxJQUFJLElBQUksS0FBSyxJQUFJLElBQUksTUFBTSxJQUFJLElBQUksQ0FBQyxLQUFLLEtBQUssR0FBRyxHQUFHLEdBQUcsR0FBRyxJQUFJLEtBQUssQ0FBQyxHQUFHLENBQUMsTUFBTSxNQUFNLElBQUksR0FBRyxHQUFHLEdBQUcsS0FBSyxHQUFHLElBQUksQ0FBQztBQUFBLElBQUc7QUFBQSxJQUM1SyxJQUFJLEdBQUcsR0FBRyxHQUFHLEdBQUcsSUFBSSxLQUFLLElBQUksS0FBSztBQUFFLFFBQUUsSUFBSSxPQUFPLEdBQUcsSUFBSSxPQUFPLEtBQUssSUFBSSxLQUFLLElBQUksSUFBSSxHQUFHLENBQUMsSUFBSSxNQUFNLEdBQUcsR0FBRyxLQUFLLEdBQUcsR0FBRyxDQUFDO0FBQUEsSUFBRztBQUFBLElBQ3hILElBQUksR0FBRyxHQUFHLEdBQUcsTUFBTSxPQUFPLElBQUk7QUFBRSxVQUFJLEVBQUUsR0FBRyxDQUFDLElBQUksSUFBSyxHQUFFLEtBQUssS0FBSyxFQUFFLEdBQUcsRUFBRSxJQUFJLEdBQUcsR0FBRyxDQUFDLEdBQUcsTUFBTSxLQUFLLENBQUM7QUFBQSxJQUFHO0FBQUEsRUFDckc7QUFBRyxTQUFPO0FBQ1o7QUFDQSxJQUFNLFFBQVEsQ0FBQyxLQUFLLE1BQU07QUFBRSxRQUFNLElBQUksTUFBTSxDQUFDLEtBQUssSUFBSSxTQUFTLElBQUksSUFBSSxLQUFLLElBQUksSUFBSSxTQUFTLEdBQUcsS0FBSyxNQUFNLENBQUMsQ0FBQyxHQUFHLElBQUksSUFBSSxDQUFDLEdBQUcsSUFBSSxJQUFJLElBQUksQ0FBQyxHQUFHLElBQUksSUFBSTtBQUFHLFNBQU8sRUFBRSxJQUFJLENBQUMsR0FBRyxNQUFNLElBQUksR0FBRyxFQUFFLENBQUMsR0FBRyxDQUFDLENBQUM7QUFBRztBQUNoTSxJQUFNLE9BQU8sQ0FBQyxHQUFHLEdBQUcsR0FBRyxHQUFHLEdBQUcsSUFBSSxNQUFNO0FBQUUsV0FBUyxJQUFJLEdBQUcsSUFBSSxHQUFHLElBQUssR0FBRSxJQUFJLFNBQVMsSUFBSSxLQUFLLElBQUksSUFBSSxJQUFJLElBQUksQ0FBQyxJQUFJLFFBQVEsSUFBSSxLQUFLLEtBQUssSUFBSSxNQUFNLElBQUssSUFBSSxJQUFLLE1BQU0sR0FBRyxJQUFJLEdBQUcsS0FBSyxJQUFJLElBQUksSUFBSSxDQUFDLElBQUksTUFBTSxLQUFLLE1BQU0sT0FBTyxLQUFLLElBQUksSUFBSSxLQUFLLElBQUksR0FBRyxLQUFLLE1BQU0sSUFBSSxPQUFPLEtBQUssQ0FBQyxHQUFHLE1BQU0sR0FBRyxHQUFHLEdBQUc7QUFBRyxJQUFFLEtBQUssR0FBRyxJQUFJLEtBQUssR0FBRyxNQUFNLEdBQUcsQ0FBQyxHQUFHLE1BQU0sSUFBSSxHQUFHLE9BQU8sT0FBTyxLQUFLLElBQUksSUFBSSxFQUFFLENBQUM7QUFBRztBQUN6WCxJQUFNLFFBQVEsQ0FBQyxHQUFHLEdBQUdDLEtBQUksR0FBRyxJQUFJLElBQUksT0FBTyxJQUFJLE1BQU07QUFBRSxXQUFTLElBQUksR0FBRyxJQUFJLEdBQUcsS0FBSztBQUFFLFVBQU0sSUFBSSxJQUFJLE9BQU8sSUFBSSxNQUFNLElBQUlBLE1BQUssS0FBSyxJQUFJLENBQUMsSUFBSSxLQUFLLElBQUksS0FBSyxLQUFLLElBQUksQ0FBQyxJQUFJLEtBQUssSUFBSSxLQUFLLElBQUksSUFBSSxJQUFJLENBQUMsSUFBSSxLQUFLLElBQUksSUFBSSxJQUFJLE9BQU8sS0FBSyxJQUFJLElBQUksQ0FBQyxJQUFJLEtBQUssSUFBSSxDQUFDLElBQUk7QUFBSyxlQUFXLEtBQUssQ0FBQyxJQUFJLENBQUMsRUFBRyxHQUFFLElBQUksUUFBUSxJQUFJLEtBQUssSUFBSSxDQUFDLElBQUksR0FBRyxJQUFJLEtBQUssSUFBSSxDQUFDLElBQUksTUFBTSxHQUFHLEdBQUcsS0FBSyxJQUFJLElBQUksSUFBSSxLQUFLLEtBQUssT0FBTyxHQUFHLENBQUMsTUFBTSxNQUFNLElBQUksR0FBRyxDQUFDO0FBQUEsRUFBRztBQUFFO0FBRXJaLElBQU0sT0FBTztBQUFBLEVBQ2xCLEtBQUssR0FBRyxHQUFHO0FBQUUsU0FBSyxHQUFHLEtBQUssRUFBRSxFQUFFLEtBQUssSUFBSSxHQUFHLE1BQU0sRUFBRSxHQUFHLElBQUk7QUFBRyxVQUFNLEdBQUcsRUFBRSxHQUFHLE1BQU0sS0FBSyxJQUFJO0FBQUEsRUFBRztBQUFBLEVBQzVGLE1BQU0sR0FBRyxHQUFHRCxJQUFHO0FBQ2IsVUFBTSxJQUFJLEVBQUUsR0FBRyxNQUFNLEVBQUU7QUFBSyxhQUFTLElBQUksR0FBRyxJQUFJLEdBQUcsS0FBSztBQUFFLFlBQU0sT0FBTyxFQUFFLEtBQUssRUFBRSxLQUFLLENBQUMsS0FBSyxNQUFNLElBQUksTUFBTSxPQUFPLEdBQUcsR0FBRyxPQUFPLE9BQU87QUFBRyxVQUFJLEtBQU0sUUFBTyxFQUFFLEtBQUssQ0FBQztBQUFHLFlBQU0sSUFBSSxDQUFDLE1BQU0sS0FBSyxJQUFJLEVBQUUsQ0FBQyxJQUFJLEtBQUssSUFBSSxJQUFJLE1BQU0sSUFBSSxHQUFHLElBQUksS0FBSyxJQUFJLENBQUMsTUFBTSxNQUFNLEtBQUssRUFBRSxDQUFDLEdBQUcsSUFBSSxFQUFFLEVBQUUsR0FBRyxDQUFDLEdBQUcsTUFBTSxLQUFLLE1BQU0sSUFBSSxDQUFDLElBQUksR0FBRyxJQUFJLENBQUMsSUFBSSxDQUFDO0FBQUcsUUFBRSxNQUFNLEdBQUcsR0FBRyxHQUFHLElBQUk7QUFBRyxZQUFNLElBQUksRUFBRSxHQUFHLENBQUM7QUFBRyxVQUFJLElBQUksS0FBTTtBQUFVLFlBQU0sSUFBSSxFQUFFLElBQUksR0FBRyxHQUFHLENBQUM7QUFBRyxZQUFNQSxJQUFHLEVBQUUsR0FBRyxFQUFFLENBQUMsR0FBRyxHQUFHLEVBQUUsQ0FBQyxHQUFHLEdBQUcsRUFBRSxDQUFDLEdBQUcsS0FBSyxPQUFPLElBQUksTUFBTSxNQUFNLEtBQUssR0FBRyxHQUFHLEtBQUssR0FBRyxPQUFPLEdBQUcsTUFBTSxJQUFJLEdBQUcsR0FBRyxPQUFPLElBQUksSUFBSSxHQUFHLE9BQU8sQ0FBQyxDQUFDLEtBQUssTUFBTSxJQUFJLEdBQUcsQ0FBQyxNQUFNLEtBQUssSUFBSSxHQUFHLENBQUMsS0FBSyxNQUFNLEdBQUcsQ0FBQyxFQUFFLENBQUMsR0FBRyxNQUFNLE9BQU8sSUFBSSxVQUFVLENBQUMsSUFBSSxNQUFNLEVBQUUsQ0FBQztBQUFHLFVBQUksT0FBTyxFQUFHLEdBQUUsSUFBSSxPQUFPLElBQUksS0FBSyxJQUFJLEdBQUcsSUFBSSxNQUFNLEtBQUssSUFBSSxHQUFHLElBQUksS0FBSyxJQUFJLE1BQU0sSUFBSSxLQUFLLElBQUksR0FBRyxJQUFJLE1BQU0sS0FBSyxJQUFJLEdBQUcsSUFBSSxLQUFLLEdBQUcsS0FBSyxHQUFHLEdBQUc7QUFDM3hCLFlBQU1FLFFBQU8sS0FBSyxLQUFNLElBQUksSUFBSSxRQUFRQSxRQUFRO0FBQU0sVUFBSSxJQUFJLEtBQUssT0FBTyxLQUFLLEVBQUUsTUFBTTtBQUFFLGNBQU0sSUFBSSxNQUFNLEtBQUssSUFBSSxJQUFJLEtBQUssRUFBRSxJQUFJO0FBQUssVUFBRSxJQUFJLFFBQVEsSUFBSSxHQUFHLElBQUksQ0FBQyxLQUFLLElBQUksQ0FBQyxJQUFJLEtBQUssTUFBTSxDQUFDLEdBQUcsSUFBSSxHQUFHLElBQUksQ0FBQyxHQUFHLENBQUMsSUFBSSxLQUFLLElBQUksSUFBSSxNQUFNLElBQUksR0FBRyxJQUFJLENBQUMsS0FBSyxJQUFJLENBQUMsSUFBSSxLQUFLLE1BQU0sQ0FBQyxHQUFHLEdBQUcsR0FBRyxHQUFHLE9BQU9DLE1BQUssR0FBRztBQUFBLE1BQUc7QUFBQSxJQUFFO0FBQzVTLFFBQUksRUFBRSxLQUFNLFVBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLO0FBQUUsWUFBTSxLQUFLLElBQUksS0FBSztBQUFNLFFBQUUsSUFBSSxTQUFTLElBQUksQ0FBQyxJQUFJLEdBQUcsSUFBSSxDQUFDLElBQUksT0FBTyxPQUFPLEtBQUssSUFBSSxJQUFJLENBQUMsS0FBSyxFQUFFLE1BQU0sT0FBTyxPQUFPLElBQUksSUFBSSxDQUFDLEdBQUcsTUFBTSxHQUFHLEdBQUcsTUFBTSxDQUFDLE1BQU0sTUFBTSxJQUFJLEdBQUcsSUFBSTtBQUFBLElBQUc7QUFBQSxFQUFFO0FBQUEsRUFDNU4sUUFBUSxHQUFHLEdBQUc7QUFBRSxVQUFNLElBQUksQ0FBQyxLQUFLLEtBQUssS0FBSyxNQUFNLElBQUksRUFBRSxRQUFRLEVBQUUsR0FBRyxHQUFHLElBQUksRUFBRSxJQUFJLEVBQUU7QUFBTyxRQUFJLEtBQUssS0FBSyxJQUFJLEdBQUc7QUFBRSxZQUFNLElBQUksS0FBTyxJQUFJLE1BQU0sSUFBSSxFQUFFLEVBQUUsR0FBRyxNQUFNLElBQUk7QUFBTSxRQUFFLElBQUksR0FBRyxHQUFHLFFBQVEsR0FBRyxHQUFHO0FBQUcsUUFBRSxLQUFLLEdBQUcsSUFBSSxLQUFLLE9BQU8sS0FBSyxDQUFDLEdBQUcsS0FBSyxHQUFHLEdBQUcsTUFBTSxPQUFPLEdBQUcsS0FBSyxDQUFDLENBQUM7QUFBQSxJQUFHO0FBQUUsTUFBRSxLQUFLLE9BQU8sTUFBTSxNQUFNLEtBQUssQ0FBQyxLQUFLLEtBQUssSUFBSSxHQUFHLE9BQU8sT0FBTyxLQUFLLElBQUksRUFBRSxJQUFJLEdBQUcsQ0FBQztBQUFHLFVBQU0sR0FBRyxFQUFFLEdBQUcsS0FBSyxLQUFLLEtBQUssQ0FBQyxLQUFLLE1BQU0sSUFBSSxDQUFDO0FBQUEsRUFBRztBQUFBLEVBQ25aLE1BQU0sR0FBRyxHQUFHO0FBQ1YsVUFBTSxJQUFJLEVBQUU7QUFBSyxRQUFJLEdBQUc7QUFBRSxZQUFNLElBQUksRUFBRSxFQUFFLEVBQUUsR0FBRyxFQUFFLENBQUMsR0FBRyxLQUFLLEVBQUUsS0FBSyxLQUFLLElBQUksRUFBRSxJQUFJLEVBQUUsSUFBSSxPQUFPLEtBQUssSUFBSSxFQUFFLElBQUksRUFBRSxJQUFJLEtBQUssS0FBSyxFQUFFLEtBQUssS0FBSyxJQUFJLEVBQUUsSUFBSSxFQUFFLElBQUksTUFBTSxLQUFLLEVBQUUsRUFBRSxJQUFJLEVBQUU7QUFBRyxRQUFFLElBQUksUUFBUSxJQUFJLEtBQUssTUFBTSxJQUFJLEdBQUcsR0FBRyxHQUFHLE1BQU0sQ0FBQyxNQUFNLEtBQUssSUFBSSxDQUFDO0FBQUcsUUFBRSxJQUFJLE9BQU8sRUFBRSxHQUFHLElBQUksTUFBTSxFQUFFLEdBQUcsR0FBRyxLQUFLLEdBQUcsTUFBTSxHQUFHO0FBQUcsUUFBRSxNQUFNLEVBQUUsR0FBRyxHQUFHLEVBQUUsR0FBRyxNQUFNLElBQUk7QUFBQSxJQUFHO0FBQUUsTUFBRSxLQUFLLEtBQUssS0FBSyxPQUFPLEtBQUssQ0FBQyxHQUFHLEtBQUssR0FBRyxHQUFHLE9BQU8sT0FBTyxLQUFLLElBQUksRUFBRSxJQUFJLENBQUMsQ0FBQztBQUFBLEVBQUc7QUFBQSxFQUM5WixNQUFNLEdBQUcsR0FBRztBQUFFLFVBQU1DLEtBQUksRUFBRSxPQUFPLFNBQVMsQ0FBQztBQUFHLElBQUFBLEdBQUUsUUFBUSxDQUFDLEdBQUcsTUFBTSxFQUFFLEtBQUssRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsTUFBTSxDQUFDLEdBQUcsS0FBSyxHQUFHLEdBQUcsT0FBTyxPQUFPLEtBQUssSUFBSSxFQUFFLElBQUksTUFBTSxJQUFJLEdBQUcsQ0FBQyxDQUFDO0FBQUcsVUFBTSxNQUFNLEVBQUUsS0FBSyxJQUFJLEVBQUUsSUFBSSxFQUFFO0FBQU8sUUFBSSxPQUFPQSxHQUFFLFFBQVE7QUFBRSxZQUFNLE1BQU1BLEdBQUUsSUFBSSxLQUFLLENBQUMsQ0FBQztBQUFHLFVBQUksS0FBSyxNQUFNLENBQUMsRUFBRSxRQUFRLENBQUMsR0FBRyxNQUFNO0FBQUUsY0FBTSxJQUFJLE9BQU8sSUFBSSxJQUFJLFFBQVEsSUFBSTtBQUFHLFlBQUksS0FBSyxFQUFHO0FBQVEsY0FBTSxJQUFJQSxHQUFFLENBQUMsRUFBRSxJQUFJLENBQUMsR0FBRyxNQUFNLElBQUksSUFBSSxDQUFDLEdBQUcsR0FBRyxDQUFDLENBQUM7QUFBRyxVQUFFLEtBQUssS0FBSyxHQUFHLE9BQU8sQ0FBQyxHQUFHLE1BQU0sR0FBRyxHQUFHLEdBQUc7QUFBRyxZQUFJLEtBQUssR0FBRztBQUFFLFlBQUUsSUFBSSxRQUFRLEdBQUdBLEdBQUUsQ0FBQyxHQUFHLEdBQUcsR0FBRyxHQUFHLEtBQUssQ0FBQyxHQUFHLE1BQU0sSUFBSSxHQUFHLEdBQUc7QUFBRyxZQUFFLElBQUlBLEdBQUUsQ0FBQyxFQUFFLENBQUMsR0FBR0EsR0FBRSxDQUFDLEVBQUUsQ0FBQyxJQUFJLE1BQU1BLEdBQUUsQ0FBQyxFQUFFLENBQUMsR0FBRyxJQUFJLE1BQU0sSUFBSSxDQUFDLEdBQUcsSUFBSSxTQUFTLEVBQUU7QUFBQSxRQUFHO0FBQUEsTUFBRSxDQUFDO0FBQUcsUUFBRSxJQUFJLFFBQVEsR0FBRyxLQUFLLEdBQUcsS0FBSyxJQUFJLEVBQUUsQ0FBQyxJQUFJLEtBQUssR0FBRyxPQUFPLFFBQVEsTUFBTSxJQUFJLEdBQUcsQ0FBQyxHQUFHLENBQUMsR0FBRyxNQUFNLElBQUksR0FBRyxHQUFHO0FBQUcsUUFBRSxJQUFJLElBQUksQ0FBQyxHQUFHLElBQUksQ0FBQyxJQUFJLEtBQUssSUFBSSxDQUFDLEdBQUcsSUFBSSxNQUFNLENBQUMsR0FBRyxNQUFNO0FBQUEsSUFBRztBQUFBLEVBQUU7QUFBQSxFQUN4dkIsTUFBTSxHQUFHLEdBQUc7QUFBRSxVQUFNLElBQUksRUFBRSxPQUFPO0FBQU0sUUFBSSxDQUFDLEVBQUc7QUFBUSxVQUFNLElBQUksQ0FBQyxXQUFXLFdBQVcsV0FBVyxXQUFXLFNBQVMsR0FBRyxJQUFJLEVBQUUsTUFBTSxJQUFJLE9BQU8sRUFBRSxJQUFJLEVBQUUsVUFBVSxHQUFHLEdBQUcsSUFBSSxPQUFPLEdBQUcsSUFBSSxLQUFLLENBQUMsQ0FBQyxFQUFFLElBQUksQ0FBQyxHQUFHLE1BQU0sSUFBSSxHQUFHLE9BQU8sRUFBRSxJQUFJLENBQUMsQ0FBQyxFQUFFLENBQUMsR0FBRyxDQUFDLENBQUM7QUFBRyxNQUFFLE1BQU0sRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLElBQUksTUFBTSxFQUFFLENBQUMsR0FBRyxLQUFLLElBQUk7QUFBRyxNQUFFLElBQUksUUFBUSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsSUFBSSxPQUFPLEtBQUssSUFBSSxFQUFFLElBQUksR0FBRyxHQUFHLEVBQUUsQ0FBQyxHQUFHLEdBQUcsUUFBUSxPQUFPLEtBQUssSUFBSSxFQUFFLElBQUksR0FBRyxHQUFHLE1BQU0sTUFBTSxDQUFDO0FBQUEsRUFBRztBQUFBLEVBQ3BaLE1BQU0sR0FBRyxHQUFHO0FBQUUsVUFBTSxJQUFJLEVBQUUsT0FBTyxTQUFTLENBQUMsR0FBRyxJQUFJLEVBQUUsRUFBRSxJQUFJO0FBQUcsUUFBSSxLQUFLLEVBQUUsTUFBTTtBQUFFLFFBQUUsSUFBSSxFQUFFLENBQUMsSUFBSSxNQUFNLEVBQUUsQ0FBQyxJQUFJLEtBQUssRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDO0FBQUcsUUFBRSxJQUFJLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxJQUFJLE1BQU0sRUFBRSxDQUFDLEdBQUcsRUFBRSxXQUFXLEVBQUUsSUFBSSxLQUFLLElBQUksTUFBTTtBQUFBLElBQUc7QUFBRSxVQUFNLEdBQUcsRUFBRSxHQUFHLEtBQUssS0FBSyxJQUFJLENBQUMsTUFBTSxLQUFLLElBQUksQ0FBQztBQUFBLEVBQUc7QUFBQSxFQUNqUCxNQUFNLEdBQUcsR0FBRztBQUNWLFVBQU0sSUFBSSxFQUFFLE9BQU8sU0FBUyxDQUFDLEdBQUcsSUFBSSxDQUFDLFdBQVcsV0FBVyxXQUFXLFdBQVcsU0FBUyxHQUFHQyxLQUFJO0FBQUksUUFBSSxFQUFFLE9BQVEsVUFBUyxJQUFJLEdBQUcsSUFBSUEsSUFBRyxLQUFLO0FBQUUsWUFBTSxLQUFLLEVBQUUsSUFBSSxRQUFRLElBQUlBLE1BQUssR0FBRyxJQUFJLE1BQU0sR0FBRyxDQUFDLEdBQUcsSUFBSSxNQUFNLEdBQUcsS0FBSyxJQUFJLEdBQUcsSUFBSSxJQUFJLENBQUMsR0FBRyxJQUFJLE9BQU8sR0FBRyxNQUFNLENBQUMsSUFBSSxPQUFPLEdBQUcsTUFBTSxDQUFDLElBQUksTUFBTUMsS0FBSSxFQUFFLENBQUMsSUFBSSxLQUFLLElBQUksSUFBSSxDQUFDLElBQUksTUFBTUMsS0FBSSxFQUFFLENBQUMsSUFBSSxLQUFLLElBQUksSUFBSSxDQUFDLElBQUksTUFBTUMsS0FBSSxFQUFFLEVBQUVGLElBQUdDLEVBQUMsSUFBSSxPQUFPLE9BQU8sS0FBSyxJQUFJLEVBQUUsSUFBSSxJQUFJLENBQUMsR0FBRyxLQUFLLEtBQUssSUFBSSxFQUFFLElBQUksTUFBTSxDQUFDLElBQUksTUFBTSxLQUFLLENBQUMsS0FBSyxNQUFNLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxDQUFDLElBQUksS0FBSyxJQUFJLElBQUksQ0FBQyxJQUFJLEtBQUssS0FBSyxLQUFLLElBQUksRUFBRSxJQUFJLE1BQU0sQ0FBQyxJQUFJO0FBQU0sUUFBRSxJQUFJLFVBQVVELElBQUdFLElBQUdELElBQUcsSUFBSSxJQUFJLElBQUksQ0FBQztBQUFHLFFBQUUsSUFBSSxRQUFRRCxJQUFHRSxJQUFHRCxJQUFHLElBQUksSUFBSSxJQUFJLEdBQUcsT0FBTyxFQUFFLElBQUksQ0FBQyxDQUFDLENBQUM7QUFBQSxJQUFHO0FBQzNvQixlQUFXLENBQUNELElBQUdFLElBQUdELElBQUcsQ0FBQyxLQUFLLEVBQUUsT0FBTyxVQUFVLENBQUMsRUFBRyxHQUFFLElBQUksUUFBUUQsSUFBR0UsS0FBSSxNQUFNRCxJQUFHLENBQUMsRUFBRSxJQUFJLEtBQUssR0FBRyxHQUFHLElBQUk7QUFBRyxVQUFNLElBQUksRUFBRSxPQUFPLEtBQUssSUFBSSxHQUFHLElBQUksS0FBSyxNQUFNLEVBQUUsT0FBTyxHQUFHLENBQUMsSUFBSSxHQUFHLElBQUksTUFBTSxJQUFJLE1BQU0sSUFBSSxFQUFFLEVBQUUsR0FBRyxDQUFDO0FBQUcsYUFBUyxJQUFJLEdBQUcsSUFBSSxHQUFHLElBQUssR0FBRSxJQUFJLFVBQVUsR0FBRyxJQUFJLElBQUksTUFBTSxHQUFHLEdBQUcsTUFBTSxLQUFLLElBQUksSUFBSSxDQUFDLElBQUksTUFBTSxHQUFHLEdBQUc7QUFBRyxNQUFFLElBQUksUUFBUSxHQUFHLEtBQUssSUFBSSxLQUFLLE1BQU0sR0FBRyxHQUFHLE1BQU0sS0FBSyxLQUFLLElBQUksS0FBSyxDQUFDLElBQUksTUFBTSxHQUFHLEtBQUssR0FBRztBQUNsWixRQUFJLEVBQUUsTUFBTTtBQUFFLFFBQUUsSUFBSSxNQUFNLEdBQUssT0FBTyxrQkFBa0I7QUFBRyxRQUFFLElBQUksR0FBRyxJQUFJLE1BQU0sR0FBRyxpQkFBaUIsTUFBTTtBQUFBLElBQUc7QUFBRSxVQUFNLEdBQUcsRUFBRSxHQUFHLE1BQU0sS0FBSyxFQUFFO0FBQUEsRUFBRztBQUFBLEVBQzdJLE9BQU8sR0FBRyxHQUFHO0FBQ1gsVUFBTSxPQUFPLEtBQUssSUFBSSxFQUFFLE9BQU8sRUFBRSxPQUFPLEdBQUcsSUFBSSxLQUFLLE1BQU0sSUFBSSxJQUFJLEdBQUcsSUFBSyxJQUFJLE9BQVEsTUFBTSxPQUFPLEtBQUssR0FBRyxJQUFJLENBQUMsSUFBSSxLQUFLLElBQUksQ0FBQyxHQUFHLElBQUksSUFBSSxRQUFRLElBQUksTUFBTSxPQUFPLE9BQU8sS0FBSyxLQUFNLENBQUMsSUFBSSxPQUFPLE1BQU8sS0FBSyxFQUFFLElBQUksT0FBTyxPQUFPO0FBQU0sUUFBSSxFQUFFLEtBQU0sR0FBRSxJQUFJLFVBQVUsTUFBTSxJQUFJLEtBQUssSUFBSSxLQUFLLElBQUksSUFBSSxFQUFFLENBQUMsSUFBSSxLQUFLLEdBQUcsR0FBRyxLQUFLLEdBQUcsT0FBTyxPQUFPLEdBQUcsTUFBTSxDQUFDLElBQUksT0FBTyxHQUFHLE1BQU0sQ0FBQyxHQUFHLEtBQUs7QUFDalgsVUFBTUgsS0FBSSxFQUFFLE9BQU8sT0FBTyxDQUFDLEdBQUcsSUFBSSxNQUFNLEtBQUssT0FBTyxJQUFJO0FBQUcsYUFBUyxJQUFJLEdBQUcsSUFBSUEsR0FBRSxRQUFRLElBQUssS0FBSSxJQUFJLE1BQU0sRUFBRyxHQUFFLElBQUksUUFBUUEsR0FBRSxDQUFDLEVBQUUsQ0FBQyxHQUFHQSxHQUFFLENBQUMsRUFBRSxDQUFDLElBQUksTUFBTUEsR0FBRSxDQUFDLEVBQUUsQ0FBQyxHQUFHLEdBQUcsS0FBSyxHQUFHLENBQUMsTUFBTSxNQUFNLElBQUksR0FBRyxDQUFDLE1BQU0sS0FBSyxJQUFJLENBQUM7QUFBRyxRQUFJQSxHQUFFLFVBQVUsRUFBRSxNQUFNO0FBQUUsWUFBTSxJQUFJLE1BQU1BLElBQUcsT0FBTyxJQUFJLElBQUk7QUFBRyxRQUFFLElBQUksVUFBVSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsSUFBSSxPQUFPLEtBQUssSUFBSSxLQUFLLElBQUksRUFBRSxJQUFJLENBQUMsQ0FBQyxJQUFJLE1BQU0sRUFBRSxDQUFDLEdBQUcsR0FBRyxLQUFLLEdBQUcsS0FBSyxDQUFDLEtBQUssTUFBTSxHQUFHLENBQUM7QUFBRyxRQUFFLElBQUksRUFBRSxDQUFDLElBQUksS0FBSyxFQUFFLENBQUMsSUFBSSxNQUFNLEVBQUUsQ0FBQyxHQUFHLDRCQUE0QixJQUFJLEtBQUssUUFBUSxDQUFDLENBQUMsU0FBUztBQUFHLFFBQUUsSUFBSSxLQUFLLE9BQU8sS0FBSyxNQUFNLElBQUksWUFBWSxDQUFDLGNBQWMsdUJBQXVCLE1BQU07QUFBQSxJQUFHO0FBQUEsRUFBRTtBQUFBLEVBQ2xrQixNQUFNLEdBQUcsR0FBRztBQUFFLFVBQU0sSUFBSSxFQUFFLE9BQU87QUFBTyxRQUFJLENBQUMsRUFBRztBQUFRLFVBQU0sQ0FBQyxHQUFHLENBQUMsSUFBSSxHQUFHLE1BQU0sQ0FBQyxNQUFNLENBQUMsSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxDQUFDLEdBQUcsSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxDQUFDLElBQUksT0FBTyxLQUFLLElBQUksSUFBSSxLQUFLLEVBQUUsR0FBRyxJQUFJLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxHQUFHLENBQUMsQ0FBQyxHQUFHQSxLQUFJLEVBQUU7QUFBSyxJQUFBQSxHQUFFLE9BQU9BLEdBQUUsS0FBSyxPQUFPLENBQUMsTUFBTSxFQUFFLElBQUksRUFBRSxJQUFJLEdBQUc7QUFDMU8sZUFBVyxLQUFLQSxHQUFFLE1BQU07QUFBRSxZQUFNLEtBQUssRUFBRSxJQUFJLEVBQUUsS0FBSztBQUFLLFVBQUksSUFBSSxFQUFHO0FBQVUsVUFBSSxJQUFJLEdBQUc7QUFBRSxjQUFNLElBQUksSUFBSSxDQUFDO0FBQUcsVUFBRSxJQUFJLFdBQVcsR0FBRyxHQUFHLEdBQUcsTUFBTSxLQUFLLElBQUksRUFBRSxJQUFJLElBQUksRUFBRSxDQUFDLElBQUksTUFBTSxLQUFLLEtBQUs7QUFBRyxVQUFFLElBQUksVUFBVSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsSUFBSSxNQUFNLEVBQUUsQ0FBQyxHQUFHLEdBQUcsTUFBTSxHQUFHLEtBQUssS0FBSztBQUFBLE1BQUcsT0FBTztBQUFFLGNBQU0sSUFBSSxPQUFPLElBQUksS0FBSyxHQUFHLEdBQUcsSUFBSSxJQUFJLENBQUM7QUFBRyxZQUFJLEVBQUUsSUFBSyxHQUFFLElBQUksVUFBVSxFQUFFLENBQUMsSUFBSSxNQUFNLElBQUksR0FBSyxFQUFFLENBQUMsSUFBSSxNQUFNLE1BQU0sSUFBSSxNQUFNLElBQUksR0FBRyxFQUFFLENBQUMsSUFBSSxNQUFNLElBQUksS0FBSyxJQUFJLEdBQUcsSUFBSSxHQUFHLEdBQUcsS0FBSyxDQUFDLE1BQU0sTUFBTSxJQUFJLENBQUM7QUFBQSxZQUFRLEdBQUUsSUFBSSxVQUFVLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxJQUFJLE1BQU0sUUFBUSxDQUFDLElBQUksTUFBTSxFQUFFLENBQUMsR0FBRyxHQUFHLEVBQUUsSUFBSSxLQUFLLEdBQUcsS0FBSyxDQUFDLEdBQUcsTUFBTSxJQUFJLEdBQUcsSUFBSTtBQUFBLE1BQUc7QUFBQSxJQUFFO0FBQ3RqQixRQUFJLEVBQUUsTUFBTTtBQUFFLFVBQUlBLEdBQUUsVUFBVyxHQUFFLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLElBQUksS0FBSyxFQUFFLENBQUMsR0FBR0EsR0FBRSxVQUFVLENBQUMsR0FBR0EsR0FBRSxVQUFVLENBQUMsQ0FBQztBQUFBLGVBQVlBLEdBQUUsS0FBTSxHQUFFLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLElBQUksS0FBSyxFQUFFLENBQUMsR0FBRyxHQUFHQSxHQUFFLElBQUksVUFBVUEsR0FBRSxHQUFHLFlBQVksTUFBTTtBQUFHLFVBQUlBLEdBQUUsS0FBTSxHQUFFLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLElBQUksTUFBTSxFQUFFLENBQUMsR0FBRyxHQUFHQSxHQUFFLElBQUksT0FBTztBQUFBLElBQUc7QUFBRSxVQUFNLE9BQU8sSUFBSSxNQUFNLE9BQU8sS0FBSyxJQUFJLEVBQUUsSUFBSSxHQUFHLENBQUM7QUFBRyxRQUFJLENBQUNBLEdBQUUsS0FBSyxPQUFRLEdBQUUsSUFBSSxXQUFXLEdBQUcsTUFBTSxHQUFHLE1BQU0sS0FBSyxJQUFJLEVBQUUsSUFBSSxHQUFHLElBQUksTUFBTSxLQUFLLEtBQUs7QUFDM1ksVUFBTSxJQUFJLEVBQUUsSUFBSUEsR0FBRTtBQUFPLFFBQUksS0FBSyxLQUFLLElBQUksS0FBSztBQUFFLFlBQU0sSUFBSSxJQUFJLE9BQU8sSUFBSSxJQUFJLE9BQU8sT0FBTyxJQUFJLE9BQU8sTUFBTSxLQUFLLElBQUksUUFBUTtBQUFNLFFBQUUsSUFBSSxRQUFRLElBQU0sS0FBSyxNQUFNLEdBQUcsS0FBSyxNQUFNLENBQUMsS0FBSyxLQUFLLENBQUMsR0FBRyxDQUFDLEdBQUcsTUFBTSxJQUFJLEdBQUcsTUFBTSxDQUFDO0FBQUcsUUFBRSxLQUFLLElBQU0sS0FBSyxNQUFNLEtBQUssQ0FBQyxNQUFNLEtBQUssQ0FBQyxHQUFHLE9BQU8sQ0FBQztBQUFBLElBQUc7QUFBQSxFQUFFO0FBQUEsRUFDeFIsT0FBTyxHQUFHLEdBQUc7QUFBRSxVQUFNLElBQUksRUFBRSxPQUFPLFFBQVEsQ0FBQyxHQUFHLElBQUksRUFBRSxLQUFLLElBQUksRUFBRSxJQUFJLEVBQUU7QUFBTyxRQUFJLENBQUMsS0FBSyxDQUFDLEVBQUUsT0FBUTtBQUFRLFFBQUksT0FBTyxDQUFDLEVBQUUsSUFBSSxDQUFDLEdBQUcsRUFBRSxJQUFJLENBQUMsSUFBSSxLQUFLLEVBQUUsSUFBSSxDQUFDLENBQUM7QUFBRyxNQUFFLEtBQUssUUFBUSxDQUFDLEdBQUcsTUFBTTtBQUFFLFlBQU0sS0FBSyxFQUFFLElBQUksRUFBRSxNQUFNLEdBQUcsSUFBSSxPQUFPLElBQUksSUFBSSxRQUFRLElBQUk7QUFBRyxVQUFJLEtBQUssRUFBRztBQUFRLFlBQU1DLEtBQUk7QUFBRyxlQUFTLElBQUksR0FBRyxJQUFJQSxLQUFJLEdBQUcsS0FBSztBQUFFLGNBQU0sS0FBSyxJQUFJLE9BQU9BLElBQUcsSUFBSSxJQUFJO0FBQU0sY0FBTSxJQUFJLENBQUMsTUFBTSxDQUFDLElBQUksS0FBSyxDQUFDLEdBQUcsR0FBRyxDQUFDLEdBQUcsQ0FBQyxHQUFHLEtBQUssSUFBSSxJQUFJLEtBQUssQ0FBQyxHQUFHLEdBQUcsQ0FBQyxJQUFJLE1BQU0sQ0FBQyxHQUFHLENBQUMsSUFBSSxLQUFLLElBQUksSUFBSSxLQUFLLEVBQUUsSUFBSSxLQUFLLElBQUksS0FBSyxDQUFDLEdBQUcsR0FBRyxDQUFDLEdBQUcsQ0FBQyxDQUFDO0FBQUcsVUFBRSxLQUFLLEVBQUUsSUFBSSxJQUFJLEdBQUcsRUFBRSxJQUFJLElBQUksR0FBRyxPQUFPLENBQUMsR0FBRyxNQUFNLEdBQUcsR0FBRyxHQUFHO0FBQUEsTUFBRztBQUFFLFVBQUksS0FBSyxHQUFHO0FBQUUsVUFBRSxJQUFJLEdBQUcsQ0FBQyxHQUFHLEdBQUcsQ0FBQyxJQUFJLE1BQU0sR0FBRyxDQUFDLEdBQUcsSUFBSSxHQUFHLE1BQU0sRUFBRSxLQUFLLFNBQVMsSUFBSSxNQUFNRixNQUFLLElBQUk7QUFBRyxVQUFFLElBQUksR0FBRyxDQUFDLEdBQUcsR0FBRyxDQUFDLElBQUksTUFBTSxHQUFHLENBQUMsR0FBRyxFQUFFLE1BQU0sQ0FBQyxHQUFHLE1BQU0sRUFBRSxLQUFLLFNBQVMsSUFBSSxTQUFTLEVBQUU7QUFBQSxNQUFHO0FBQUUsYUFBTyxDQUFDLEdBQUcsQ0FBQyxHQUFHLEdBQUcsQ0FBQyxJQUFJLE1BQU0sR0FBRyxDQUFDLENBQUM7QUFBQSxJQUFHLENBQUM7QUFBQSxFQUFHO0FBQUEsRUFDOXdCLE1BQU0sR0FBRyxHQUFHSCxJQUFHO0FBQUUsU0FBSyxHQUFHLE1BQU0sRUFBRSxFQUFFLE1BQU0sSUFBSSxHQUFHLE1BQU0sRUFBRSxHQUFHLEdBQUc7QUFBRyxVQUFNSyxLQUFJLENBQUMsZ0JBQWdCLFVBQVUsYUFBYSxhQUFhLEdBQUcsSUFBSSxDQUFDLFdBQVcsV0FBVyxXQUFXLFNBQVM7QUFBRyxLQUFDLEVBQUUsT0FBTyxRQUFRLENBQUMsR0FBRyxRQUFRLENBQUMsQ0FBQyxHQUFHLEdBQUcsR0FBRyxDQUFDLEdBQUcsTUFBTTtBQUFFLFFBQUUsTUFBTSxHQUFHLEdBQUcsR0FBRyxJQUFJO0FBQUcsWUFBTSxJQUFJLEVBQUUsSUFBSSxHQUFHLEdBQUcsQ0FBQyxHQUFHLElBQUksRUFBRSxHQUFHLENBQUMsR0FBRyxJQUFJLE1BQU0sS0FBSyxFQUFFLElBQUksRUFBRSxTQUFTO0FBQUcsWUFBTUwsSUFBRyxFQUFFLEdBQUcsRUFBRSxDQUFDLEdBQUcsR0FBRyxFQUFFLENBQUMsS0FBSyxLQUFLLEVBQUUsT0FBTyxLQUFLLElBQUksS0FBSyxJQUFJLEVBQUUsSUFBSSxDQUFDLENBQUMsSUFBSSxPQUFPLElBQUksR0FBRyxFQUFFLENBQUMsR0FBRyxLQUFLLElBQUksTUFBTSxJQUFJLEtBQUssSUFBSSxFQUFFLElBQUksTUFBTSxDQUFDLElBQUksS0FBSyxHQUFHLEVBQUUsSUFBSSxJQUFJLEtBQUssR0FBRyxHQUFHLEdBQUcsT0FBTyxHQUFHLE9BQU8sT0FBTyxFQUFFLENBQUMsQ0FBQyxHQUFHLE1BQU0sQ0FBQyxLQUFLLElBQUksRUFBRSxJQUFJLE1BQU0sSUFBSSxDQUFDLEdBQUcsR0FBRyxHQUFHLE1BQU0sTUFBTSxLQUFLLEtBQUssQ0FBQyxFQUFFLE9BQU8sQ0FBQyxDQUFDLE1BQU0sS0FBSyxJQUFJLEdBQUcsQ0FBQyxLQUFLLEtBQUssSUFBSSxDQUFDLElBQUksQ0FBQyxDQUFDLE9BQU8sUUFBUSxNQUFNLEtBQUssSUFBSSxFQUFFLElBQUksSUFBSSxDQUFDLEdBQUcsR0FBRyxHQUFHLENBQUMsTUFBTSxRQUFRLE1BQU0sS0FBSyxJQUFJLEVBQUUsSUFBSSxJQUFJLENBQUMsR0FBRyxHQUFHLENBQUMsR0FBRyxRQUFRLEtBQUssQ0FBQztBQUFHLFVBQUksRUFBRSxLQUFNLEdBQUUsSUFBSSxHQUFHLElBQUksTUFBTSxHQUFHSyxHQUFFLENBQUMsR0FBRyxJQUFLLEVBQUUsT0FBTyxTQUFTLFFBQVMsRUFBRTtBQUFBLElBQUcsQ0FBQztBQUFBLEVBQUc7QUFBQSxFQUNsMUIsS0FBSyxHQUFHLEdBQUc7QUFBRSxVQUFNLElBQUksRUFBRSxPQUFPO0FBQU8sUUFBSSxHQUFHO0FBQUUsWUFBTSxJQUFJLEVBQUUsSUFBSTtBQUFLLGlCQUFXLEtBQUssQ0FBQyxHQUFHLEtBQUssRUFBRSxHQUFHO0FBQUUsY0FBTSxJQUFJLElBQUksR0FBRyxJQUFJLEVBQUUsR0FBRyxFQUFFLENBQUMsQ0FBQztBQUFHLFlBQUksSUFBSSxLQUFLO0FBQUUsZ0JBQU0sSUFBSSxFQUFFLElBQUksRUFBRSxDQUFDLElBQUksS0FBSyxJQUFJLENBQUMsSUFBSSxLQUFLLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxJQUFJLEtBQUssSUFBSSxDQUFDLElBQUksR0FBRztBQUFHLGlCQUFPLEVBQUUsR0FBRyxHQUFHLEdBQUcsR0FBRztBQUFBLFFBQUc7QUFBQSxNQUFFO0FBQUUsUUFBRSxLQUFLLEdBQUcsR0FBRyxLQUFLLENBQUMsR0FBRyxNQUFNLEdBQUcsR0FBRyxHQUFHO0FBQUEsSUFBRztBQUFFLGFBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLO0FBQUUsWUFBTSxLQUFLLEVBQUUsSUFBSSxPQUFPLElBQUksS0FBSyxHQUFHLElBQUksSUFBSSxJQUFNLE1BQU0sQ0FBQyxHQUFHLElBQUksT0FBTyxLQUFLLElBQUksSUFBSSxJQUFJLEVBQUUsSUFBSSxHQUFHLElBQUksTUFBTSxJQUFJO0FBQUssUUFBRSxJQUFJLFFBQVEsR0FBRyxJQUFJLE1BQU0sR0FBRyxHQUFHLEtBQUssS0FBSyxJQUFJLEVBQUUsSUFBSSxJQUFJLENBQUMsSUFBSSxNQUFNLE9BQU8sT0FBTyxHQUFHLE1BQU0sQ0FBQyxJQUFJLE9BQU8sR0FBRyxLQUFLLENBQUMsR0FBRyxDQUFDLE1BQU0sS0FBSyxJQUFJLENBQUM7QUFBRyxRQUFFLEtBQUssR0FBRyxJQUFJLEtBQUssR0FBRyxLQUFLLENBQUMsR0FBRyxNQUFNLElBQUksR0FBRyxNQUFNLE9BQU8sR0FBRyxNQUFNLENBQUMsSUFBSSxPQUFPLEdBQUcsS0FBSyxDQUFDLENBQUM7QUFBQSxJQUFHO0FBQ3hwQixhQUFTLElBQUksR0FBRyxJQUFJLEdBQUcsS0FBSztBQUFFLFlBQU0sS0FBSyxFQUFFLElBQUksT0FBTyxJQUFJLEtBQUssR0FBRyxJQUFJLElBQUksS0FBSyxNQUFNLENBQUMsR0FBRyxJQUFJLEVBQUUsS0FBSyxDQUFDO0FBQUcsUUFBRSxLQUFLLEVBQUUsQ0FBQyxLQUFLLElBQUksSUFBSSxPQUFPLFFBQVEsRUFBRSxDQUFDLElBQUksTUFBTSxDQUFDLEdBQUcsTUFBTSxJQUFJLElBQUksQ0FBQyxHQUFHLEtBQUssR0FBRyxJQUFJLENBQUMsR0FBRyxLQUFLLEdBQUcsR0FBRyxNQUFNLE9BQU8sR0FBRyxNQUFNLENBQUMsSUFBSSxPQUFPLEdBQUcsTUFBTSxDQUFDLENBQUM7QUFBQSxJQUFHO0FBQUUsUUFBSSxFQUFFLE1BQU0sS0FBSztBQUFFLFFBQUUsSUFBSSxJQUFNLEtBQUssT0FBTyxFQUFFLEdBQUcsS0FBSyxDQUFDO0FBQUcsUUFBRSxJQUFJLElBQU0sR0FBSyxPQUFPLG1CQUFtQixLQUFLO0FBQUEsSUFBRztBQUFBLEVBQUU7QUFBQSxFQUM5VyxNQUFNLEdBQUcsR0FBR0wsSUFBRztBQUNiLFVBQU0sSUFBSSxFQUFFLE9BQU87QUFBTyxRQUFJLENBQUMsRUFBRztBQUFRLEtBQUMsV0FBVyxXQUFXLFdBQVcsU0FBUyxFQUFFLFFBQVEsQ0FBQyxHQUFHLE1BQU07QUFBRSxZQUFNLElBQUksT0FBTyxJQUFJLE1BQU0sSUFBSSxRQUFRLEtBQUssSUFBSSxJQUFJLEdBQUcsSUFBSSxLQUFLLElBQUksRUFBRSxFQUFFLEdBQUcsQ0FBQyxHQUFHLElBQUksRUFBRSxJQUFJLEdBQUcsR0FBRyxDQUFDLEdBQUcsTUFBTSxFQUFFLFNBQVMsVUFBVSxFQUFFLE9BQU87QUFBSyxRQUFFLE1BQU0sR0FBRyxHQUFHLEdBQUcsR0FBRztBQUFHLFlBQU1BLElBQUcsRUFBRSxHQUFHLEVBQUUsQ0FBQyxHQUFHLEdBQUcsRUFBRSxDQUFDLEtBQUssTUFBTSxLQUFLLElBQUksS0FBSyxJQUFJLEVBQUUsSUFBSSxJQUFJLENBQUMsQ0FBQyxJQUFJLE1BQU0sSUFBSSxHQUFHLEVBQUUsQ0FBQyxHQUFHLEtBQUssTUFBTSxJQUFJLE1BQU0sR0FBRyxFQUFFLElBQUksR0FBRyxHQUFHLEdBQUcsR0FBRyxPQUFPLEVBQUUsR0FBRyxDQUFDLEdBQUcsT0FBTyxPQUFPLENBQUMsR0FBRyxNQUFNLENBQUMsS0FBSyxJQUFJLEVBQUUsSUFBSSxDQUFDLEdBQUcsR0FBRyxHQUFHLFFBQVEsS0FBSyxDQUFDO0FBQUcsVUFBSSxFQUFFLFNBQVMsTUFBTSxFQUFHLEdBQUUsTUFBTSxPQUFPLENBQUMsRUFBRSxDQUFDLElBQUksS0FBSyxFQUFFLENBQUMsSUFBSSxLQUFLLEVBQUUsQ0FBQyxDQUFDO0FBQUEsSUFBRyxDQUFDO0FBQUcsTUFBRSxLQUFLLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxJQUFJLEtBQUssRUFBRSxDQUFDLEdBQUcsS0FBSyxDQUFDLEdBQUcsTUFBTSxJQUFJLEdBQUcsSUFBSTtBQUFHLFFBQUksRUFBRSxRQUFRLEVBQUUsU0FBUyxFQUFFLFFBQVEsRUFBRSxNQUFNLEVBQUUsSUFBSSxLQUFLLEVBQUUsT0FBTyxLQUFLO0FBQUUsWUFBTSxJQUFJLEVBQUUsTUFBTSxFQUFFLElBQUk7QUFBRyxRQUFFLEtBQUssS0FBSyxFQUFFLEdBQUcsQ0FBQyxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsSUFBSSxNQUFNLEVBQUUsQ0FBQyxDQUFDLEdBQUcsTUFBTSxFQUFFLFVBQVUsTUFBTSxPQUFPLENBQUM7QUFBQSxJQUFHO0FBQzV4QixVQUFNLEdBQUcsRUFBRSxHQUFHLEtBQUssS0FBSyxPQUFPLENBQUMsS0FBSyxLQUFLLElBQUksQ0FBQztBQUFBLEVBQUc7QUFBQSxFQUNwRCxLQUFLLEdBQUcsR0FBRztBQUNULFVBQU1JLEtBQUksRUFBRTtBQUFNLGFBQVMsSUFBSSxHQUFHLElBQUlBLEdBQUUsUUFBUSxJQUFLLEtBQUksSUFBSSxNQUFNLEdBQUc7QUFBRSxZQUFNLElBQUlBLEdBQUUsSUFBSSxDQUFDLEdBQUcsSUFBSUEsR0FBRSxDQUFDLEdBQUcsSUFBSSxLQUFLLE1BQU0sRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLENBQUM7QUFBRyxVQUFJLElBQUksRUFBRyxHQUFFLElBQUksU0FBUyxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsS0FBSyxHQUFHLE9BQU8sRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLEtBQUssR0FBRyxHQUFHLENBQUMsS0FBSyxNQUFNLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxDQUFDLEdBQUcsR0FBRyxDQUFDLElBQUksTUFBTSxNQUFNLEdBQUcsR0FBRyxHQUFHO0FBQUEsSUFBRztBQUMvUixVQUFNLFFBQVEsQ0FBQyxHQUFHLE1BQU07QUFBRSxVQUFJLElBQUk7QUFBRyxlQUFTLElBQUksR0FBRyxJQUFJQSxHQUFFLFFBQVEsS0FBSyxFQUFHLEtBQUksS0FBSyxJQUFJLEdBQUcsS0FBSyxNQUFNQSxHQUFFLENBQUMsRUFBRSxDQUFDLElBQUksR0FBR0EsR0FBRSxDQUFDLEVBQUUsQ0FBQyxJQUFJLENBQUMsQ0FBQztBQUFHLGFBQU87QUFBQSxJQUFHLEdBQUcsT0FBTyxDQUFDLEdBQUcsTUFBTSxPQUFPLEtBQUssS0FBSyxLQUFLLElBQUksS0FBSyxNQUFNLElBQUksRUFBRSxJQUFJLENBQUMsR0FBRyxJQUFJLEVBQUUsSUFBSSxDQUFDLENBQUMsR0FBRyxLQUFLLE1BQU0sSUFBSSxFQUFFLElBQUksQ0FBQyxHQUFHLElBQUksRUFBRSxJQUFJLENBQUMsQ0FBQyxDQUFDLENBQUM7QUFDelEsYUFBUyxJQUFJLEdBQUcsSUFBSUEsR0FBRSxRQUFRLEtBQUssR0FBRztBQUFFLFlBQU0sSUFBSUEsR0FBRSxDQUFDLEdBQUcsSUFBSUEsR0FBRSxJQUFJLENBQUMsR0FBRyxLQUFLLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxHQUFHLEtBQUssRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLEdBQUcsSUFBSSxLQUFLLE1BQU0sSUFBSSxFQUFFLEtBQUssR0FBRyxLQUFNLElBQUksSUFBSyxLQUFLLElBQUksSUFBSSxJQUFJLElBQUssSUFBSSxPQUFRLEtBQUssSUFBSSxPQUFPLE9BQU8sSUFBSSxLQUFLLElBQUksRUFBRSxDQUFDLElBQUssS0FBSyxJQUFLLE9BQU8sR0FBRyxJQUFJLEVBQUUsQ0FBQyxJQUFLLEtBQUssSUFBSyxPQUFPLEdBQUcsS0FBSyxFQUFFLFFBQVEsSUFBSSxRQUFRLE9BQU8sRUFBRSxJQUFJLEVBQUUsQ0FBQyxLQUFLLEdBQUcsQ0FBQyxLQUFLLEtBQUssR0FBRyxDQUFDLElBQUk7QUFBTSxVQUFJLEtBQUssSUFBSSxDQUFDLElBQUksT0FBTyxJQUFJLFFBQVEsSUFBSSxPQUFPLElBQUksUUFBUSxNQUFNLEdBQUcsQ0FBQyxJQUFJLEtBQU07QUFBVSxZQUFNLE9BQU8sS0FBSyxNQUFNLElBQUksQ0FBQyxJQUFJLEdBQUcsSUFBSSxDQUFDLENBQUMsTUFBTSxNQUFNLEdBQUcsR0FBRyxDQUFDLEtBQUssTUFBTSxHQUFHLEdBQUcsQ0FBQyxNQUFNLE1BQU0sSUFBSSxHQUFHLENBQUMsTUFBTSxLQUFLLEdBQUcsQ0FBQyxFQUFFLEtBQUssTUFBTSxJQUFJLENBQUMsQ0FBQztBQUFHLFFBQUUsTUFBTSxHQUFHLEdBQUcsR0FBRyxPQUFPLEdBQUcsR0FBRztBQUFHLFVBQUksU0FBUyxLQUFLLFNBQVMsRUFBRyxHQUFFLElBQUksU0FBUyxHQUFHLEdBQUcsR0FBRyxHQUFHLElBQUksR0FBRyxJQUFJLE9BQU8sSUFBSSxPQUFPLENBQUM7QUFBQSxlQUFZLFNBQVMsRUFBRyxHQUFFLElBQUksUUFBUSxHQUFHLEdBQUcsR0FBRyxHQUFHLElBQUksR0FBRyxJQUFJLE9BQU8sSUFBSSxPQUFPLEdBQUcsQ0FBQztBQUFBLGVBQVksU0FBUyxFQUFHLEdBQUUsSUFBSSxRQUFRLEdBQUcsR0FBRyxHQUFHLEdBQUcsSUFBSSxLQUFLLEdBQUcsT0FBTyxHQUFHLENBQUMsS0FBSyxNQUFNLElBQUksQ0FBQztBQUFBLGVBQVksU0FBUyxFQUFHLEdBQUUsSUFBSSxTQUFTLEdBQUcsR0FBRyxHQUFHLEdBQUcsS0FBSyxHQUFHLE1BQU0sR0FBRyxDQUFDO0FBQUEsV0FBUTtBQUFFLFVBQUUsSUFBSSxRQUFRLEdBQUcsR0FBRyxHQUFHLEdBQUcsSUFBSSxHQUFHLEdBQUcsTUFBTSxHQUFHLENBQUM7QUFBRyxVQUFFLElBQUksU0FBUyxJQUFJLE1BQU0sR0FBRyxJQUFJLEtBQUssR0FBRyxJQUFJLEdBQUcsR0FBRyxNQUFNLENBQUM7QUFBQSxNQUFHO0FBQUEsSUFBRTtBQUN4aUMsVUFBTSxJQUFJQSxHQUFFQSxHQUFFLFNBQVMsQ0FBQztBQUFHLFFBQUksRUFBRyxHQUFFLElBQUksVUFBVSxFQUFFLENBQUMsR0FBRyxNQUFNLEVBQUUsQ0FBQyxHQUFHLE9BQU8sR0FBRyxNQUFNLElBQUk7QUFBQSxFQUFHO0FBQy9GO0FBQ0EsU0FBUyxPQUFPSixJQUFHLEdBQUcsR0FBRyxHQUFHO0FBQUUsRUFBQUEsR0FBRSxLQUFLLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsQ0FBQyxLQUFLLEtBQUssR0FBRyxHQUFHLEdBQUcsTUFBTSxHQUFHLENBQUMsR0FBRyxDQUFDLEdBQUcsTUFBTSxHQUFHLEdBQUcsR0FBRyxHQUFHLE1BQU0sS0FBSyxJQUFJO0FBQUc7OztBQzlEN0gsSUFBTSxNQUFNLEVBQUUsS0FBSyxJQUFNLEtBQUssSUFBTSxNQUFNLElBQU0sS0FBSyxJQUFNLEdBQUcsSUFBTSxLQUFLLElBQU0sS0FBSyxJQUFNLEtBQUssSUFBTSxNQUFNLElBQU0sS0FBSyxHQUFNLE1BQU0sSUFBTSxLQUFLLEdBQU0sS0FBSyxHQUFNLEtBQUssSUFBTSxJQUFJLElBQU0sSUFBSSxLQUFNLE1BQU0sSUFBTSxLQUFLLElBQU0sTUFBTSxJQUFNLEtBQUssSUFBTSxNQUFNLEtBQU0sS0FBSyxJQUFNLEtBQUssSUFBTSxJQUFJLEtBQU0sS0FBSyxJQUFNLElBQUksSUFBSztBQUNsVCxJQUFNLE1BQU0sb0JBQUksSUFBSSxDQUFDLFNBQVMsT0FBTyxRQUFRLFFBQVEsUUFBUSxNQUFNLENBQUM7QUFBcEUsSUFBdUUsTUFBTSxDQUFDLEdBQUcsT0FBTyxNQUFNLEdBQUcsU0FBUyxFQUFFLEVBQUUsWUFBWSxFQUFFLFNBQVMsR0FBRyxHQUFHLEVBQUUsTUFBTSxDQUFDLENBQUM7QUFFOUksSUFBTSxNQUFNLEVBQUUsS0FBSyxLQUFLLEtBQUssS0FBSyxLQUFLLEtBQUssS0FBSyxLQUFLLE1BQU0sS0FBSyxLQUFLLEtBQUssSUFBSSxLQUFLLElBQUksS0FBSyxLQUFLLEtBQUssS0FBSyxLQUFLLEtBQUssS0FBSyxLQUFLLEtBQUssTUFBTSxLQUFLLE1BQU0sTUFBTSxJQUFJLE1BQU0sR0FBRyxNQUFNLEtBQUssTUFBTSxLQUFLLE1BQU0sS0FBSyxNQUFNLE1BQU0sS0FBSztBQUNsTyxJQUFNLE9BQU8sQ0FBQyxRQUFRO0FBQUUsUUFBTSxJQUFJLElBQUksUUFBUSxTQUFTLEVBQUUsRUFBRSxLQUFLLEVBQUUsTUFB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YUFBVyxLQUFLLEtBQU0sR0FBRSxNQUFNLEtBQUssS0FBSyxFQUFFLEVBQUUsT0FBTyxDQUFDLEdBQUcsTUFBTSxJQUFJQyxLQUFJLENBQUMsS0FBSyxHQUFHLENBQUMsQ0FBQztBQUN0SixTQUFRLElBQUksRUFBRSxNQUFNLFFBQVEsS0FBQUEsS0FBSTtBQUNsQztBQUNBLElBQU0sUUFBUSxDQUFDLE1BQU0sRUFBRSxZQUFZLEVBQUUsVUFBVSxNQUFNLEVBQUUsUUFBUSxnQkFBZ0IsR0FBRyxFQUFFLFFBQVEsUUFBUSxHQUFHLEVBQUUsS0FBSztBQUN2RyxTQUFTLEtBQUssR0FBRztBQUFFLFFBQU0sSUFBSSxNQUFNLENBQUM7QUFBRyxNQUFJLENBQUMsS0FBSyxDQUFDLEVBQUcsUUFBTztBQUFNLFFBQU0sTUFBTSxDQUFDLE1BQU0sRUFBRSxLQUFLLEtBQUssQ0FBQyxNQUFNLEVBQUUsTUFBTSxFQUFFLEtBQUssQ0FBQyxDQUFDO0FBQUcsU0FBTyxJQUFJLENBQUMsTUFBTSxNQUFNLENBQUMsS0FBSyxJQUFJLENBQUMsTUFBTSxFQUFFLFdBQVcsQ0FBQyxDQUFDLEtBQUssSUFBSSxDQUFDLE1BQU0sRUFBRSxTQUFTLENBQUMsQ0FBQyxLQUFLLElBQUksQ0FBQyxNQUFNLEVBQUUsTUFBTSxHQUFHLEVBQUUsTUFBTSxDQUFDLE1BQU0sRUFBRSxTQUFTLENBQUMsQ0FBQyxDQUFDLEtBQUs7QUFBTTtBQUNwUixTQUFTLE1BQU0sR0FBRyxJQUFJLEdBQUc7QUFDOUIsUUFBTSxPQUFPLEVBQUUsS0FBSyxPQUFPLENBQUMsTUFBTSxNQUFNLENBQUMsRUFBRSxJQUFJLENBQUMsTUFBTTtBQUFFLFFBQUksSUFBSTtBQUFHLGVBQVcsS0FBSyxFQUFFLEVBQUcsS0FBSSxFQUFFLEVBQUUsU0FBUyxDQUFDLEVBQUcsTUFBSyxFQUFFLElBQUksQ0FBQyxLQUFLO0FBQUcsV0FBTyxDQUFDLEtBQUssRUFBRSxNQUFNLEVBQUUsTUFBTSxDQUFDO0FBQUEsRUFBRyxDQUFDLEVBQUUsS0FBSyxDQUFDLEdBQUcsTUFBTSxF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LEtBQUssT0FBTyxNQUFNLE1BQU0sS0FBSyxHQUFHLE1BQU0sTUFBTSxFQUFFLElBQUksT0FBTyxHQUFHLENBQUMsQ0FBQztBQUN2TyxRQUFJLE1BQU07QUFDUixZQUFNLE9BQU8sTUFBTSxDQUFDLEtBQUssSUFBSSxJQUFJLENBQUMsSUFBSSxHQUFHLElBQUksRUFBRSxDQUFDLElBQUksSUFBSSxJQUFJLENBQUMsSUFBSSxHQUFHLEVBQUUsRUFBRSxDQUFDLEdBQUcsSUFBSSxDQUFDLElBQUksR0FBRyxDQUFDLEVBQUUsQ0FBQyxDQUFDLEdBQUcsS0FBSyxJQUFJLElBQUksS0FBSyxDQUFDLEVBQUUsQ0FBQyxHQUFHLElBQUksS0FBSyxDQUFDLEVBQUUsQ0FBQyxDQUFDLENBQUM7QUFBRyxlQUFTLElBQUksR0FBRyxJQUFJLEdBQUcsS0FBSztBQUFFLFlBQUk7QUFBRyxjQUFNLENBQUMsR0FBRyxDQUFDLElBQUksS0FBSztBQUFHLFVBQUUsT0FBTyxNQUFNLEVBQUUsU0FBUyxJQUFJLE1BQU0sUUFBUSxRQUFRLElBQUksRUFBRTtBQUFHLFlBQUk7QUFBRyxjQUFNLENBQUMsR0FBRyxDQUFDLElBQUksS0FBSztBQUFHLFVBQUUsS0FBSyxNQUFNLEVBQUUsT0FBUSxPQUFPLFNBQVMsS0FBSyxJQUFJLEtBQUssS0FBSyxLQUFNLEdBQUcsTUFBTSxDQUFDO0FBQUEsTUFBRztBQUMvVyxRQUFFLE9BQVEsS0FBSyxJQUFJLEVBQUUsTUFBTSxLQUFLLEVBQUUsSUFBSSxPQUFRO0FBQU0sUUFBRSxNQUFNO0FBQU0sZUFBUyxJQUFJLEdBQUcsSUFBSSxHQUFHLEtBQUs7QUFBRSxZQUFJO0FBQUcsVUFBRSxLQUFLLE1BQU0sRUFBRSxNQUFPLElBQUksQ0FBQyxJQUFJLElBQUksR0FBRyxJQUFJLEVBQUUsQ0FBQyxLQUFLLEtBQUssT0FBTyxLQUFNLEdBQUcsTUFBTSxHQUFHO0FBQUEsTUFBRztBQUFBLElBQzVMLE1BQU8sVUFBUyxJQUFJLEdBQUcsSUFBSSxHQUFHLEtBQUs7QUFBRSxVQUFJO0FBQUcsWUFBTSxJQUFJLElBQUksTUFBTSxDQUFDLEVBQUUsQ0FBQyxHQUFHLElBQUksSUFBSSxLQUFLLENBQUMsRUFBRSxDQUFDO0FBQUcsUUFBRSxPQUFPLEtBQUssSUFBSSxJQUFJLEVBQUUsU0FBUyxJQUFJLE1BQU0sS0FBSyxJQUFJO0FBQUcsVUFBSTtBQUFHLFFBQUUsT0FBUSxLQUFLLEtBQUssSUFBSSxNQUFNLENBQUMsRUFBRSxDQUFDLElBQUksSUFBSSxLQUFLLENBQUMsRUFBRSxDQUFDLEtBQUssS0FBSyxLQUFNO0FBQUcsUUFBRSxLQUFLLE1BQU0sRUFBRSxNQUFPLEtBQUssT0FBTyxJQUFJLEdBQUcsR0FBRyxFQUFFLENBQUMsS0FBSyxLQUFNLElBQUksTUFBTSxHQUFHO0FBQUEsSUFBRztBQUN6UyxXQUFPO0FBQUEsRUFBRyxDQUFDO0FBQUcsU0FBTyxPQUFPLE1BQU0sTUFBTSxNQUFNLEtBQUssTUFBTSxHQUFHLENBQUMsR0FBRyxHQUFHLElBQUksQ0FBQyxDQUFDO0FBQzNFLE1BQUksTUFBTTtBQUNSLFVBQU0sTUFBTSxJQUFJLE1BQU0sSUFBSSxNQUFNLEtBQUssTUFBTSxLQUFLLEdBQUcsR0FBRyxNQUFNLE9BQU8sSUFBSSxDQUFDLEdBQUcsTUFBTTtBQUFFLFlBQU0sSUFBSSxFQUFFLGNBQWMsT0FBTyxLQUFLLEtBQUssTUFBTSxLQUFLLElBQUksT0FBUSxJQUFJLEtBQUssSUFBSSxNQUFNLEtBQUssS0FBSyxJQUFJLEVBQUUsSUFBSSxLQUFLLElBQUksTUFBTSxLQUFLLEtBQUssQ0FBQyxJQUFLLEtBQUssTUFBTSxHQUFHLEtBQUssSUFBSSxNQUFNLEtBQUssSUFBSSxHQUFHLE1BQU0sRUFBRSxJQUFJLEtBQUssS0FBSyxJQUFJLEdBQUcsR0FBRyxHQUFHLE9BQU8sTUFBTSxPQUFPLEtBQUssSUFBSSxJQUFJLEtBQUssSUFBSSxJQUFJLEtBQUssSUFBSSxLQUFLLE1BQU0sS0FBSyxJQUFJLEtBQUssQ0FBQyxJQUFJLEtBQUssSUFBSSxHQUFHLE1BQU0sS0FBSyxDQUFDO0FBQUcsVUFBSSxNQUFNLFNBQVMsSUFBSTtBQUFNLFFBQUUsTUFBTSxZQUFZLEtBQUssTUFBTSxFQUFFLElBQUk7QUFBTSxRQUFFLE1BQU0sZUFBZSxLQUFLLE1BQU0sSUFBSSxJQUFJO0FBQU0sUUFBRSxNQUFNLFlBQVksT0FBTyxLQUFLLE1BQU0sQ0FBQyxJQUFJLElBQUk7QUFBRyxZQUFNLE1BQU0sSUFBSSxjQUFjLFVBQVUsR0FBRyxPQUFPLEtBQUssS0FBSyxJQUFJLEdBQUcsR0FBRyxJQUFJO0FBQUksVUFBSSxLQUFLO0FBQUUsWUFBSSxTQUFTLE9BQU87QUFBSSxZQUFJLE1BQU0sV0FBVyxLQUFLLElBQUksS0FBSyxPQUFPLElBQUksSUFBSTtBQUFBLE1BQU07QUFBRSxhQUFPLEVBQUUsR0FBRyxHQUFHLElBQUksTUFBTSxFQUFFO0FBQUEsSUFBRyxDQUFDO0FBQzN3QixVQUFNLE1BQU0sS0FBSyxJQUFJLENBQUMsTUFBTSxFQUFFLHNCQUFzQixFQUFFLEdBQUcsR0FBRyxJQUFJO0FBQVMsWUFBUSxJQUFJLElBQUksQ0FBQyxHQUFHLE9BQU8sRUFBRSxJQUFJLEtBQUssSUFBSSxHQUFHLElBQUksQ0FBQyxJQUFJLElBQUksRUFBRSxLQUFLLEtBQUssSUFBSSxFQUFFLEdBQUcsR0FBRyxDQUFDLEdBQUcsS0FBSyxJQUFJLENBQUMsSUFBSSxJQUFJLEVBQUUsSUFBSSxFQUFFLE9BQU8sRUFBRSxJQUFJLEVBQUUsRUFBRSxFQUFFO0FBQUEsRUFDOU0sT0FBTztBQUNMLFdBQU8sUUFBUSxDQUFDLEdBQUcsTUFBTTtBQUFFLFFBQUUsTUFBTSxZQUFZLEVBQUUsTUFBTSxlQUFlLEtBQUssQ0FBQyxFQUFFLE1BQU0sU0FBUztBQUFBLElBQUksQ0FBQztBQUNsRyxVQUFNLE1BQU0sS0FBSyxJQUFJLENBQUMsTUFBTSxFQUFFLHNCQUFzQixFQUFFLEdBQUcsR0FBRyxJQUFJLFNBQVMsT0FBTyxJQUFJLElBQUksQ0FBQyxNQUFNLElBQUksQ0FBQyxHQUFHLE9BQU8sS0FBSyxJQUFJLENBQUMsR0FBRyxNQUFPLEVBQUUscUJBQXFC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LElBQUksUUFBUSxHQUFHLENBQUMsSUFBSSxJQUFJLEtBQUs7QUFBRSxPQUFHLElBQUk7QUFBTyxPQUFHLElBQUk7QUFBQSxFQUFPLE9BQU87QUFBRSxPQUFHLElBQUksS0FBSyxJQUFJLFFBQVEsR0FBRyxDQUFDLElBQUksT0FBUyxRQUFRLEtBQUssR0FBRyxHQUFHLE9BQU8sR0FBRyxFQUFFO0FBQUcsT0FBRyxJQUFJLEtBQUssSUFBSSxRQUFRLEdBQUcsQ0FBQyxJQUFJLE9BQVEsUUFBUSxLQUFLLEdBQUcsR0FBRyxPQUFPLEdBQUcsRUFBRTtBQUFHLFFBQUksR0FBRyxNQUFNLE1BQU8sU0FBUTtBQUFBLEVBQU07QUFDalIsS0FBRyxJQUFJQSxHQUFFO0FBQUcsS0FBRyxJQUFJLEdBQUcsVUFBVUEsR0FBRSxLQUFLLE1BQU0sSUFBSUEsR0FBRTtBQUFHLFFBQU0sSUFBSSxHQUFHLEdBQUcsT0FBTyxNQUFNLEtBQUssTUFBTSxDQUFDLEdBQUcsR0FBRyxJQUFJLEdBQUcsS0FBSyxLQUFLLElBQUksR0FBRyxPQUFPLEtBQUssSUFBSSxJQUFJLElBQUksSUFBSTtBQUFNLE1BQUksQ0FBQyxLQUFNLFNBQVE7QUFBSSxRQUFNLE9BQU8sR0FBRyxTQUFTLElBQUksS0FBSztBQUN4TixTQUFPLE1BQU0sS0FBSztBQUFHLE1BQUksU0FBUyxLQUFNLFFBQU8sSUFBSTtBQUFHLE1BQUksUUFBUSxDQUFDLEdBQUcsVUFBVSxPQUFPLE9BQU8sT0FBTyxLQUFLLENBQUMsT0FBTyxJQUFJLElBQUksR0FBRztBQUFFLFdBQU8sSUFBSSxJQUFJO0FBQUcsVUFBTSxLQUFLLEVBQUU7QUFBQSxFQUFHO0FBQ2pLLE1BQUksT0FBTyxFQUFHLFFBQU8sR0FBRyxTQUFTLElBQUksT0FBUSxLQUFLLE9BQVEsR0FBRyxJQUFJLE9BQU8sSUFBSTtBQUFJLFFBQU0sS0FBSyxPQUFPLElBQUksS0FBSyxJQUFJLE9BQU8sR0FBRyxHQUFHLElBQUksTUFBTSxNQUFNO0FBQzVJLE1BQUksQ0FBQyxLQUFLLFdBQVcsS0FBSyxJQUFJO0FBQUUsVUFBTSxJQUFJLE1BQU0sS0FBSyxNQUFNLENBQUMsR0FBRyxHQUFHLElBQUksR0FBRyxJQUFJLE9BQU8sTUFBTSxNQUFNLElBQUksQ0FBQyxHQUFHLElBQUksSUFBSSxDQUFDLEdBQUcsSUFBSSxJQUFJLEtBQUssSUFBSSxNQUFNLElBQUksQ0FBQyxDQUFDO0FBQUcsT0FBRyxNQUFNLGtCQUFrQixPQUFPLEVBQUUsSUFBSSxDQUFDLEdBQUcsTUFBTSxLQUFLLE1BQU0sSUFBSSxHQUFHLEVBQUUsQ0FBQyxHQUFHLENBQUMsSUFBSSxHQUFHLENBQUMsRUFBRSxLQUFLLEdBQUcsQ0FBQztBQUFBLEVBQUs7QUFFdlA7QUFBRSxVQUFNLElBQUksTUFBTSxJQUFJLEdBQUcsSUFBSSxHQUFHLHNCQUFzQixHQUFHLE9BQU8sQ0FBQyxDQUFDLEtBQUssUUFBUSxFQUFFLFVBQVUsS0FBSyxVQUFVLEtBQUssS0FBSyxLQUFLLEtBQUssS0FBSztBQUFJO0FBQUUsWUFBTSxNQUFNLEtBQUssVUFBVSxDQUFDLE9BQU8sR0FBRyxNQUFNLE9BQU8sQ0FBQyxFQUFFLEtBQUssQ0FBQyxNQUFNO0FBQUUsY0FBTSxJQUFJLE9BQU8sQ0FBQyxHQUFHLHNCQUFzQjtBQUFHLGVBQU8sS0FBSyxFQUFFLE1BQU0sTUFBTSxFQUFFLFNBQVM7QUFBQSxNQUFHLENBQUMsSUFBSSxRQUFXLFFBQVEsUUFBUTtBQUFXLFVBQUksWUFBWSxPQUFPO0FBQUUsa0JBQVU7QUFBTyxhQUFLLFVBQVUsT0FBTyxTQUFTLEtBQUs7QUFBQSxNQUFHO0FBQUUsVUFBSSxTQUFTLFdBQVcsS0FBSztBQUFFLGlCQUFTO0FBQUssYUFBSyxVQUFVLE9BQU8sV0FBVyxDQUFDLENBQUMsT0FBTyxHQUFHLENBQUM7QUFBRyxhQUFLLE1BQU0sWUFBWSxVQUFVLFNBQVMsR0FBRyxFQUFFLEVBQUU7QUFBQSxNQUFHO0FBQUEsSUFBRTtBQUFFLFFBQUksY0FBYyxPQUFPLE9BQU8sS0FBSztBQUFFLGlCQUFXLE9BQU8sT0FBTztBQUFJLFdBQUssVUFBVSxPQUFPLFNBQVMsSUFBSTtBQUFHLFVBQUksTUFBTTtBQUFFLGNBQU0sY0FBYyxFQUFFO0FBQWEsY0FBTSxNQUFNLFlBQVksT0FBTyxTQUFTLElBQUksRUFBRSxHQUFHO0FBQUcsY0FBTSxNQUFNLFlBQVksT0FBTyxTQUFTLElBQUksRUFBRSxFQUFFO0FBQUEsTUFBRztBQUFBLElBQUU7QUFBQSxFQUFFO0FBRzN6QjtBQUFFLFVBQU0sSUFBSSxNQUFNLEtBQUssTUFBTSxDQUFDLEdBQUcsR0FBRyxJQUFJLEdBQUcsSUFBSSxNQUFNLENBQUMsR0FBRyxJQUFJLE1BQU0sS0FBSyxJQUFJLE1BQU0sSUFBSSxDQUFDLENBQUMsR0FBRyxJQUFJLE9BQU8sS0FBSyxLQUFLLElBQUksQ0FBQztBQUFHLGVBQVcsS0FBSyxFQUFHLE1BQUssQ0FBQyxJQUFJLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsQ0FBQztBQUFBLEVBQUc7QUFDekssUUFBTSxPQUFPLE1BQU0sTUFBTyxJQUFJLE1BQU0sSUFBSSxFQUFFLEdBQUcsS0FBSztBQUFHLE9BQUssS0FBSyxJQUFJLElBQUksR0FBRyxJQUFJLEVBQUU7QUFBRyxPQUFLLEtBQUssSUFBSSxJQUFJLEdBQUcsSUFBSSxFQUFFO0FBQUcsTUFBSSxDQUFDLEdBQUcsUUFBUTtBQUFFLE1BQUUsT0FBTyxLQUFLLElBQUksS0FBSyxJQUFJLElBQUk7QUFBTyxNQUFFLFNBQVMsS0FBSyxJQUFJLEtBQUssSUFBSSxJQUFJO0FBQU8sUUFBSSxJQUFJLElBQUk7QUFBRSxRQUFFLFFBQVEsS0FBSyxLQUFLLE9BQU87QUFBTyxRQUFFLFVBQVUsS0FBSyxLQUFLLE9BQU87QUFBQSxJQUFNO0FBQUEsRUFBRTtBQUN0UyxRQUFNLEtBQUssS0FBSyxRQUFRQSxHQUFFLElBQUksSUFBSSxNQUFNQSxHQUFFLElBQUksS0FBSyxHQUFHLElBQUksT0FBTztBQUFPLFFBQU0sT0FBTyxJQUFJLENBQUM7QUFBRyxJQUFFLElBQUksR0FBRztBQUN0RyxRQUFNLEtBQUssTUFBTSxHQUFHLEdBQUcsRUFBRSxHQUFHLElBQUksTUFBTSxFQUFFLEdBQUcsSUFBSSxHQUFHLE1BQU0sS0FBSyxLQUFLLEdBQUcsR0FBRyxFQUFFLEdBQUcsS0FBSyxDQUFDLE1BQU0sT0FBTyxHQUFHLENBQUM7QUFBRyxJQUFFLE1BQU07QUFHL0csUUFBTSxLQUFLLEtBQUssSUFBSSxHQUFHLEVBQUUsSUFBSSxLQUFLLEVBQUUsR0FBRyxLQUFLLEdBQUc7QUFBRyxJQUFFLEtBQUssSUFBSSxNQUFNLFFBQVEsS0FBSyxNQUFNLEdBQUcsQ0FBQyxLQUFLLEtBQUssR0FBRyxHQUFHLEdBQUcsSUFBSSxJQUFJLEdBQUssS0FBSyxJQUFJLE1BQU0sS0FBSyxNQUFNLElBQUksR0FBRyxHQUFHLENBQUMsR0FBRyxDQUFDLEdBQUcsR0FBRyxDQUFDLEdBQUcsR0FBRyxHQUFHLE1BQU0sTUFBTSxJQUFJO0FBQUcsSUFBRSxRQUFRO0FBQ2hOLFFBQU0sS0FBSyxLQUFLLElBQUksR0FBRyxLQUFLLE1BQU0sQ0FBQyxJQUFJLENBQUMsR0FBRyxLQUFLLEtBQUssSUFBSSxNQUFNLEtBQUssTUFBTSxDQUFDLElBQUksQ0FBQztBQUFHLFdBQVMsSUFBSSxJQUFJLEtBQUssSUFBSSxJQUFLLEtBQUksR0FBRyxDQUFDLElBQUksR0FBRyxFQUFHLEdBQUUsS0FBSyxLQUFLLENBQUMsR0FBRyxHQUFHLENBQUMsR0FBRyxJQUFJLENBQUMsR0FBRyxDQUFDLENBQUM7QUFDckssSUFBRSxLQUFLLElBQUksTUFBTSxPQUFPLEdBQUcsSUFBSSxHQUFHLElBQUksS0FBSyxDQUFDLEtBQUssS0FBSyxHQUFHLEdBQUcsR0FBRyxJQUFJLEdBQUcsR0FBRyxJQUFJLEtBQUssQ0FBQyxHQUFHLENBQUMsS0FBSyxNQUFNLEdBQUcsR0FBRyxHQUFHLEdBQUcsTUFBTSxLQUFLLElBQUk7QUFDN0gsSUFBRSxJQUFJLFFBQVEsSUFBSSxHQUFHLEdBQUcsR0FBRyxHQUFHLEdBQUcsQ0FBQyxHQUFHLElBQUksR0FBRyxHQUFHLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxHQUFHLENBQUMsQ0FBQztBQUFHLElBQUUsTUFBTSxJQUFJLElBQUk7QUFHdEYsUUFBTSxLQUFLLEdBQUcsSUFBSSxLQUFLLFFBQVEsS0FBSyxJQUFJLEVBQUUsSUFBSTtBQUFJLEtBQUcsSUFBSSxLQUFLLEdBQUcsR0FBRyxPQUFPLElBQUksRUFBRTtBQUFHLE1BQUksR0FBRztBQUFNLFFBQU0sT0FBTyxTQUFTLFFBQVEsUUFBUSxFQUFFLEtBQUssU0FBUztBQUN2SixNQUFJLE1BQU07QUFBRSxVQUFNQyxLQUFJLEVBQUUsS0FBSyxTQUFTLEdBQUcsT0FBTyxLQUFLLElBQUksR0FBR0EsS0FBSSxDQUFDO0FBQUcsUUFBSSxLQUFLLEdBQUcsU0FBUyxPQUFPLEtBQUssSUFBSSxNQUFNLElBQUksS0FBSyxLQUFLLEdBQUc7QUFBRyxVQUFNLElBQUksS0FBSyxNQUFNLElBQUksRUFBRSxHQUFHLElBQUksSUFBSSxLQUFLLEdBQUcsSUFBSSxFQUFFLEtBQUssQ0FBQyxHQUFHLElBQUksRUFBRSxLQUFLLEtBQUssSUFBSUEsSUFBRyxJQUFJLENBQUMsQ0FBQztBQUFHLFFBQUksQ0FBQyxJQUFJLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxHQUFHLENBQUMsR0FBRyxHQUFHLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsQ0FBQyxJQUFJLEdBQUcsSUFBSSxDQUFDO0FBQUcsV0FBTyxLQUFLLE1BQU0sRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLENBQUM7QUFBRyxPQUFHLElBQUksSUFBSSxLQUFLLE9BQU8sT0FBTyxJQUFJO0FBQUcsT0FBRyxRQUFRLEdBQUcsSUFBSSxLQUFLO0FBQUEsRUFBSyxPQUFPO0FBQUUsUUFBSSxLQUFLO0FBQUcsUUFBSUYsTUFBSyxHQUFHLENBQUM7QUFBRyxVQUFNLElBQUlBLE1BQUssR0FBRyxJQUFJLElBQUksR0FBRyxJQUFJQSxNQUFLLEdBQUcsSUFBSSxJQUFJO0FBQUcsV0FBTyxLQUFLLE1BQU0sRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLENBQUMsS0FBSyxLQUFLLElBQUksS0FBSyxLQUFLO0FBQUksT0FBRyxRQUFRLEtBQUssSUFBSSxPQUFPLENBQUMsSUFBSSxLQUFLO0FBQUEsRUFBSztBQUNubEIsS0FBRyxLQUFLLEtBQUssR0FBRyxJQUFJLEdBQUcsSUFBSSxPQUFPLElBQUksR0FBRyxHQUFHLEVBQUU7QUFBRyxRQUFNLEtBQUssRUFBRSxDQUFDLEdBQUcsS0FBSyxFQUFFLENBQUMsR0FBRyxNQUFNLE1BQU0sT0FBTyxPQUFPLElBQUksTUFBTSxLQUFLLElBQUksS0FBSyxFQUFFLEdBQUcsTUFBTSxPQUFPLElBQUksUUFBUSxPQUFPLE9BQU8sUUFBUSxHQUFHLENBQUMsSUFBSSxHQUFHLE1BQU0sUUFBUSxFQUFFLElBQUksSUFBSSxFQUFFLENBQUMsSUFBSSxHQUFHLElBQUksSUFBSSxFQUFFO0FBQUcsS0FBRyxLQUFLLElBQUksQ0FBQztBQUMxUCxRQUFNLE1BQU0sSUFBSSxNQUFNLE9BQU8sS0FBSyxDQUFDLE9BQU8sS0FBSyxLQUFLLElBQUksQ0FBQyxNQUFNLEtBQUssTUFBTSxJQUFJLENBQUMsR0FBRyxPQUFPLElBQUksQ0FBQyxJQUFJLE9BQU8sS0FBSyxNQUFNLElBQUksQ0FBQyxDQUFDLElBQUksQ0FBQyxNQUFNLEdBQUc7QUFBRyxTQUFPLENBQUMsS0FBSyxLQUFLLENBQUMsR0FBRyxJQUFJLENBQUMsR0FBRyxHQUFHLEVBQUUsR0FBRyxLQUFLLEtBQUssQ0FBQyxHQUFHLElBQUksQ0FBQyxHQUFHLEdBQUcsRUFBRSxDQUFDO0FBQzdNLEtBQUcsTUFBTSxLQUFLLEdBQUcsS0FBSyxHQUFHLEtBQUssTUFBTSxPQUFPLEVBQUUsTUFBTSxNQUFNLEtBQUssQ0FBQyxJQUFJLE1BQU0sR0FBRyxLQUFLLE1BQU0sS0FBSyxHQUFHLEVBQUU7QUFBRyxLQUFHLElBQUksS0FBSyxJQUFJLEVBQUUsQ0FBQyxJQUFJLEdBQUcsQ0FBQyxJQUFJLElBQUksRUFBRSxDQUFDLElBQUksS0FBSyxHQUFHLEdBQUcsRUFBRSxDQUFDLEdBQUcsSUFBSSxFQUFFO0FBQ3JLLFFBQU0sS0FBSyxHQUFHLFNBQVMsS0FBSyxHQUFHLE1BQU0sUUFBUSxHQUFHLFFBQVEsTUFBTSxLQUFLLEtBQUssT0FBTyxHQUFHLE1BQU0sS0FBSyxHQUFHLEVBQUUsS0FBSyxJQUFJLE9BQU8sTUFBTSxHQUFHLEtBQUssR0FBRyxLQUFLLEtBQUs7QUFBRyxNQUFJLE9BQU8sT0FBTyxNQUFNLFNBQVMsU0FBUyxDQUFDLEdBQUcsR0FBRyxNQUFNLEdBQUcsRUFBRSxHQUFHLE1BQU0sR0FBRyxLQUFLLEtBQUssSUFBSSxLQUFLLElBQUksR0FBRyxJQUFJLENBQUMsSUFBSTtBQUMzUCxNQUFJLFNBQVMsS0FBSyxRQUFRLENBQUMsR0FBRyxRQUFRO0FBQUUsUUFBSSxJQUFJO0FBQUcsYUFBUyxJQUFJLEdBQUcsSUFBSSxHQUFHLEtBQUs7QUFBRSxZQUFNLEtBQU0sS0FBSyxJQUFJLFFBQVEsTUFBTztBQUFNLFVBQUksTUFBTSxFQUFFLEtBQUssQ0FBQyxLQUFLLE9BQU8sS0FBSyxJQUFJLE9BQU8sSUFBSSxFQUFHLEtBQUksS0FBSyxJQUFJLEdBQUcsS0FBSyxLQUFLLElBQUksT0FBTyxJQUFJLEtBQUssRUFBRSxDQUFDO0FBQUEsSUFBRztBQUFFLFdBQU8sSUFBSTtBQUFNLFdBQU8sTUFBTSxNQUFNLFNBQVMsSUFBSSxHQUFHO0FBQUEsRUFBRztBQUM3UixNQUFJLEdBQUksUUFBTyxNQUFNLE1BQU0sR0FBRyxNQUFNLEVBQUU7QUFBRyxLQUFHLE1BQU07QUFBSyxRQUFNLE9BQU8sUUFBUSxLQUFLLFNBQVMsS0FBSyxJQUFJO0FBQ25HLE1BQUksTUFBTSxNQUFNO0FBQUUsVUFBTSxJQUFJLEdBQUcsSUFBSSxHQUFHLEVBQUUsR0FBRyxJQUFJLE1BQU0sT0FBTyxJQUFJLEtBQUssSUFBSSxLQUFLLEdBQUcsRUFBRTtBQUFHLFVBQU0sR0FBRyxFQUFFLEdBQUcsSUFBSSxHQUFHLEdBQUcsSUFBSSxHQUFHLEVBQUUsSUFBSSxRQUFRLE1BQU0sTUFBTSxLQUFLLEdBQUcsSUFBSSxLQUFLLEdBQUcsS0FBSyxNQUFNLEdBQUcsR0FBRyxVQUFVLENBQUMsUUFBUSxJQUFJLElBQUksTUFBTSxHQUFHLE1BQU0sS0FBSyxJQUFJLE1BQU0sR0FBRyxHQUFHLE1BQU0sUUFBUSxLQUFLLFNBQVMsS0FBSyxJQUFJLEtBQUssTUFBTSxNQUFNLE9BQU8sR0FBRyxVQUFVLENBQUMsTUFBTSxDQUFDO0FBQUEsRUFBRztBQUd4VSxRQUFNLEtBQUssSUFBSSxJQUFJLElBQUksR0FBRyxTQUFTLElBQUksT0FBTyxNQUFNLE1BQU0sUUFBUSxJQUFJLElBQUksS0FBSztBQUFRLE1BQUksT0FBTyxLQUFLLFFBQVEsQ0FBQyxRQUFRLElBQUksSUFBSSxNQUFNLE9BQU8sT0FBTyxHQUFHLFNBQVM7QUFBRSxZQUFRLElBQUksTUFBTSxFQUFFO0FBQUcsUUFBSSxLQUFLLElBQUksRUFBRyxLQUFJLE9BQU87QUFBSSxRQUFJLENBQUMsR0FBRyxPQUFRLE1BQUs7QUFBQSxFQUFHO0FBQ2hQLFFBQU0sSUFBSSxTQUFTLElBQUksS0FBSyxTQUFTLEtBQUssSUFBSSxJQUFJLEtBQUssTUFBTSxJQUFJLElBQUksR0FBRyxPQUFPLE1BQU0sS0FBSyxFQUFFLENBQUMsQ0FBQyxJQUFJLE1BQU0sSUFBSSxJQUFJLElBQUksSUFBSSxPQUFPLENBQUMsR0FBRyxPQUFPLFNBQVMsS0FBSyxJQUFJLEtBQUssSUFBSSxLQUFLLE1BQU0sSUFBSSxFQUFFO0FBQ3RMLFFBQU0sUUFBUSxPQUFPLFNBQVMsUUFBUSxTQUFTLFNBQVMsT0FBTyxPQUFPLEdBQUcsVUFBVSxJQUFJO0FBQUcsU0FBTyxHQUFHLFNBQVMsUUFBUSxLQUFLLE1BQU0sT0FBTyxRQUFRLE1BQU0sR0FBRyxFQUFFO0FBQUcsTUFBSSxLQUFLLElBQUksT0FBTyxLQUFLLElBQUksS0FBTyxTQUFRO0FBQU07QUFBRSxRQUFJLElBQUk7QUFBSSxRQUFJLE1BQU07QUFBRSxZQUFNLElBQUksS0FBSyxJQUFJLEdBQUcsSUFBSSxLQUFLLEdBQUcsR0FBRyxJQUFJLEtBQUssTUFBTSxDQUFDLEdBQUcsSUFBSSxFQUFFLEtBQUssQ0FBQyxHQUFHLElBQUksRUFBRSxLQUFLLEtBQUssSUFBSSxFQUFFLEtBQUssU0FBUyxHQUFHLElBQUksQ0FBQyxDQUFDO0FBQUcsV0FBSyxJQUFJLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxHQUFHLElBQUksQ0FBQztBQUFHLFdBQUssSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxJQUFJLENBQUMsSUFBSSxHQUFHLElBQUk7QUFBRyxVQUFJLElBQUksS0FBSyxHQUFHO0FBQUUsYUFBSyxLQUFLLElBQUksQ0FBQztBQUFHLGFBQUssS0FBSyxJQUFJLENBQUM7QUFBQSxNQUFHO0FBQUEsSUFBRSxXQUFXLE1BQU07QUFBRSxXQUFLQSxNQUFLLElBQUksTUFBTSxLQUFLLEVBQUUsQ0FBQyxJQUFJLElBQUksQ0FBQztBQUFHLFdBQUssRUFBRSxJQUFJLE1BQU0sU0FBUyxJQUFJLENBQUM7QUFBQSxJQUFHLE9BQU87QUFBRSxZQUFNLElBQUlBLE1BQUssR0FBRyxJQUFJLElBQUksR0FBRyxJQUFJLEdBQUc7QUFBSSxXQUFLLElBQUksS0FBSyxJQUFJLENBQUMsR0FBRyxFQUFFLENBQUMsSUFBSSxNQUFNLENBQUM7QUFBRyxXQUFLLElBQUksS0FBSyxJQUFJLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxDQUFDO0FBQUEsSUFBRztBQUNockIsVUFBTSxNQUFNLEtBQUssTUFBTSxLQUFLLElBQUksR0FBRyxLQUFLLElBQUksQ0FBQyxJQUFJO0FBQUcsVUFBTSxLQUFLLElBQUksR0FBRyxLQUFLLElBQUk7QUFBRyxRQUFJLElBQUksT0FBTyxHQUFHLFNBQVMsS0FBSyxLQUFLLElBQUksR0FBRyxJQUFJLEdBQUcsRUFBRTtBQUFHLFFBQUksSUFBSSxPQUFPLEdBQUcsU0FBUyxLQUFLLEtBQUssSUFBSSxHQUFHLElBQUksR0FBRyxFQUFFO0FBQUcsVUFBTSxJQUFJLE1BQU0sSUFBSSxLQUFLLE1BQU0sSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJLEVBQUUsSUFBSTtBQUFJLFFBQUksSUFBSSxLQUFLLElBQUksR0FBRyxJQUFJLE1BQU0sSUFBSSxHQUFHLEdBQUcsRUFBRTtBQUFHLFFBQUksUUFBUSxLQUFLLElBQUksR0FBRyxDQUFDLElBQUksS0FBSztBQUM5VSxVQUFNLEtBQUssTUFBTSxLQUFLLE1BQU0sQ0FBQyxJQUFJLElBQUksQ0FBQyxHQUFHLEdBQUcsSUFBSSxHQUFHLEtBQUssS0FBSyxJQUFJLFNBQVMsSUFBSSxJQUFJLEdBQUcsSUFBSSxJQUFJLEdBQUcsRUFBRSxDQUFDLEdBQUcsS0FBSyxJQUFJLElBQUksSUFBSSxFQUFFLElBQUksT0FBUSxPQUFPLFdBQVksRUFBRSxDQUFDLElBQUksQ0FBQztBQUFHLFFBQUksSUFBSSxLQUFLLElBQUksS0FBSyxJQUFJLENBQUMsSUFBSSxJQUFJLEtBQUssS0FBSyxJQUFJLEdBQUcsSUFBSSxJQUFJLEVBQUU7QUFBRyxRQUFJLE1BQU0sS0FBSyxJQUFJLEtBQUssSUFBSSxJQUFJLE1BQU0sS0FBSyxNQUFNLElBQUksSUFBSSxJQUFJLElBQUksSUFBSSxFQUFFLElBQUksRUFBRSxNQUFNLFFBQVEsS0FBSyxJQUFJLEtBQUssQ0FBQyxJQUFJLE9BQU8sSUFBSSxHQUFHLEVBQUU7QUFDbFcsVUFBTSxNQUFNLEtBQUssSUFBSSxNQUFNLE9BQU8sTUFBTSxNQUFNLEtBQUssSUFBSSxNQUFNLE1BQU0sR0FBRyxJQUFJLEtBQUssRUFBRSxJQUFJLE9BQU8sR0FBRyxJQUFJLE9BQU8sSUFBSSxRQUFRLE9BQU8sT0FBTyxRQUFRLElBQUksQ0FBQyxJQUFJLEdBQUcsTUFBTSxTQUFTLElBQUksRUFBRSxJQUFJLFFBQVEsUUFBUSxLQUFLLEtBQUssSUFBSSxPQUFPLE1BQU0sR0FBRyxDQUFDLElBQUk7QUFBVyxRQUFJLFNBQVMsSUFBSSxTQUFTLE9BQU8sSUFBSSxDQUFDLEdBQUcsTUFBTyxHQUFHLFNBQVMsTUFBTSxDQUFDLElBQUksS0FBSyxHQUFHLE1BQU0sQ0FBQyxHQUFHLEdBQUcsRUFBRSxDQUFFO0FBQy9VLFFBQUksSUFBSSxNQUFNO0FBQUUsWUFBTSxJQUFJLEdBQUcsSUFBSSxJQUFJLEdBQUcsSUFBSSxDQUFDLEdBQUcsSUFBSSxHQUFHLEtBQUssR0FBRztBQUFHLFlBQU0sR0FBRyxFQUFFLE1BQU0sS0FBSyxFQUFFLE1BQU0sSUFBSSxPQUFPLE9BQU8sVUFBVSxNQUFNLEdBQUcsSUFBSSxHQUFHLEdBQUcsSUFBSSxJQUFJLEdBQUcsSUFBSSxDQUFDLElBQUksTUFBTSxHQUFHLElBQUksR0FBRyxLQUFLLElBQUksS0FBSyxHQUFHLElBQUksTUFBTSxLQUFLLElBQUksSUFBSSxLQUFLLE1BQU0sTUFBTSxJQUFJLE9BQU8sS0FBSyxJQUFLLE1BQU0sTUFBTyxLQUFLLEVBQUUsSUFBSSxJQUFJLEdBQUcsSUFBSSxHQUFHLEdBQUcsSUFBSSxHQUFHLE1BQU0sSUFBSSxNQUFNLE1BQU0sS0FBSyxJQUFJLFFBQVEsRUFBRSxJQUFJLENBQUMsS0FBSyxDQUFDLEdBQUcsT0FBTyxJQUFJLE9BQU8sTUFBTSxLQUFLLEVBQUUsUUFBUSxNQUFNLElBQUksR0FBRyxNQUFNLE1BQU0sS0FBSyxJQUFJLENBQUMsQ0FBQyxNQUFNLE1BQU0sR0FBRyxHQUFHLENBQUMsS0FBSyxNQUFNLEdBQUcsQ0FBQyxJQUFJLFNBQVMsS0FBSyxPQUFPLENBQUMsQ0FBQyxPQUFPLE9BQU8sSUFBSSxHQUFHLENBQUMsTUFBTSxPQUFPLEtBQUssSUFBSSxLQUFLLENBQUMsSUFBSSxNQUFNLEdBQUcsQ0FBQyxJQUFJLE9BQVUsQ0FBQztBQUFBLElBQUc7QUFDbGtCLFFBQUksTUFBTSxLQUFLLE1BQU0sSUFBSyxHQUFFLEtBQUssSUFBSSxJQUFJLEdBQUcsSUFBSSxJQUFJLEdBQUcsSUFBSSxDQUFDLElBQUksTUFBTSxJQUFJLEdBQUcsQ0FBQyxLQUFLLEtBQUssR0FBRyxHQUFHLEdBQUcsTUFBTSxNQUFNLEtBQUssTUFBTSxNQUFNLEtBQUssQ0FBQyxHQUFHLENBQUMsR0FBRyxNQUFNLElBQUksR0FBRyxHQUFHLEdBQUcsTUFBTSxLQUFLLE9BQU8sSUFBSSxNQUFNLElBQUk7QUFBQSxFQUFHO0FBQ25NLElBQUUsTUFBTSxFQUFFO0FBR1YsSUFBRSxLQUFLLFNBQVM7QUFBRyxXQUFTLElBQUksS0FBSyxJQUFJLEdBQUcsT0FBTyxDQUFDLEdBQUcsS0FBSyxLQUFLLElBQUksTUFBTSxPQUFPLENBQUMsR0FBRyxLQUFLO0FBQUUsVUFBTSxJQUFJLEtBQUssQ0FBQztBQUFHLFFBQUksQ0FBQyxFQUFFLE1BQU0sQ0FBQyxLQUFLLENBQUMsS0FBSyxDQUFDLEtBQUssR0FBRyxDQUFDLElBQUksR0FBRyxLQUFLLEtBQUssSUFBSSxJQUFJLENBQUMsSUFBSSxJQUFLO0FBQVUsVUFBTSxJQUFJLFFBQVEsR0FBRyxDQUFDO0FBQUcsTUFBRSxJQUFJLENBQUM7QUFBRyxTQUFLLENBQUMsRUFBRSxHQUFHLEVBQUUsR0FBRyxHQUFHLElBQUksT0FBTyxHQUFHLFFBQVEsTUFBTSxNQUFNLFFBQVEsUUFBUSxPQUFPLEdBQUcsTUFBTSxLQUFLLENBQUMsSUFBSSxHQUFHLEdBQUcsS0FBSyxHQUFHLENBQUMsQ0FBQyxHQUFHLEtBQUssQ0FBQyxJQUFJLEdBQUcsSUFBSSxHQUFHLElBQUksSUFBSSxHQUFHLENBQUMsQ0FBQyxHQUFHLE1BQU0sT0FBTyxTQUFTLEtBQUssT0FBTyxFQUFFLE1BQU0sQ0FBQyxFQUFFLEVBQUUsT0FBTyxHQUFHLENBQUMsR0FBRyxNQUFNLFNBQVMsR0FBRyxHQUFHLENBQUMsR0FBRyxNQUFNLENBQUMsTUFBTTtBQUFFLFlBQU0sSUFBSUEsTUFBSyxJQUFJLElBQUksQ0FBQztBQUFHLGFBQU8sQ0FBQyxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxDQUFDLENBQUM7QUFBQSxJQUFHLEdBQUcsS0FBSyxNQUFNLFdBQVcsTUFBTSxPQUFPLFFBQVEsR0FBRyxFQUFFLElBQUksS0FBSyxHQUFHLENBQUM7QUFBRyxNQUFFLE1BQU0sQ0FBQztBQUFBLEVBQUc7QUFDam1CLE1BQUksU0FBUyxRQUFRLEtBQU0sUUFBTyxJQUFJLElBQUk7QUFBRyxNQUFJLE9BQU8sS0FBSyxLQUFLLElBQUksT0FBTyxPQUFPLFFBQVEsSUFBSSxJQUFJLE1BQU0sSUFBSSxRQUFRLEtBQUssSUFBSSxLQUFLLE9BQU8sT0FBUSxHQUFFLEtBQUssS0FBSyxFQUFFLEdBQUcsQ0FBQyxJQUFJLEdBQUcsSUFBSSxJQUFJLEdBQUcsSUFBSSxDQUFDLElBQUksTUFBTSxJQUFJLENBQUMsR0FBRyxNQUFNLE9BQU8sS0FBSyxJQUFJLEdBQUcsTUFBTSxPQUFPLENBQUM7QUFBRyxNQUFJLFFBQVEsT0FBTyxPQUFPLE9BQU8sS0FBSyxLQUFLLElBQUksS0FBSyxDQUFDLEdBQUcsT0FBUSxHQUFFLEtBQUssS0FBSyxFQUFFLEdBQUcsQ0FBQyxJQUFJLEdBQUcsSUFBSSxHQUFHLEVBQUUsSUFBSSxNQUFNLE1BQU0sT0FBTyxNQUFNLEVBQUUsR0FBRyxNQUFNLEtBQUssSUFBSSxHQUFHLE1BQU0sT0FBTyxDQUFDO0FBQUcsT0FBSyxNQUFNLE1BQU0sSUFBSTtBQUFHLE1BQUksSUFBSSxPQUFPLElBQUksS0FBTSxHQUFFLEtBQUssS0FBSyxFQUFFLEdBQUcsQ0FBQyxJQUFJLEdBQUcsSUFBSSxNQUFNLEVBQUUsR0FBRyxNQUFNLGVBQWUsQ0FBQztBQUM5Z0IsSUFBRSxRQUFRO0FBQUcsUUFBTSxHQUFHO0FBQUcsU0FBTyxNQUFNLElBQUksRUFBRTtBQUU1QyxNQUFJLE1BQU0sUUFBUSxLQUFLLE1BQU07QUFBRSxXQUFPLE9BQU8sUUFBUSxLQUFLLEtBQUssSUFBSSxNQUFNLElBQUksRUFBRSxJQUFJLE1BQU0sT0FBTztBQUFJLFdBQU8sT0FBTyxPQUFPLE9BQU8sS0FBSztBQUFHLFFBQUksT0FBTyxPQUFPLFVBQVUsSUFBSyxTQUFRLFVBQVUsR0FBRztBQUFBLGFBQVksT0FBTyxLQUFLLFVBQVUsS0FBSyxRQUFRLEdBQUc7QUFBRTtBQUFTLGNBQVEsS0FBSyxJQUFJLEdBQUcsVUFBVSxJQUFJLENBQUM7QUFBQSxJQUFHO0FBQUEsRUFBRTtBQUNyUztBQUNBLElBQU0sUUFBUSxDQUFDLEdBQUcsR0FBRyxHQUFHLEdBQUcsTUFBTSxFQUFFLEtBQUssSUFBSSxJQUFJLElBQUksTUFBTSxJQUFJLE1BQU0sR0FBRyxDQUFDLEtBQUssS0FBSyxHQUFHLEdBQUcsR0FBRyxHQUFHLElBQUksS0FBSyxDQUFDLEdBQUcsQ0FBQyxNQUFNLE1BQU0sSUFBSSxHQUFHLEdBQUcsR0FBRyxLQUFLLEdBQUcsQ0FBQztBQUU5SSxJQUFNLFFBQVEsQ0FBQyxHQUFHLENBQUM7QUFBRyxTQUFTLFFBQVEsSUFBSTtBQUFFLFFBQU0sSUFBSSxRQUFRLEVBQUUsSUFBSSxJQUFJLEdBQUcsSUFBSSxJQUFJLEdBQUcsSUFBSSxHQUFHLElBQUksRUFBRSxHQUFHLElBQUksSUFBSSxLQUFLLENBQUMsT0FBTyxJQUFJLElBQUksS0FBSyxFQUFFLENBQUMsTUFBTSxLQUFLLE9BQU8sSUFBSSxDQUFDLEdBQUcsT0FBTyxFQUFFLENBQUMsSUFBSSxJQUFJLE1BQU0sS0FBSyxPQUFPLElBQUksQ0FBQyxDQUFDLElBQUksQ0FBQyxLQUFLLElBQUksR0FBRyxRQUFRLEdBQUcsSUFBSSxLQUFLLEdBQUcsR0FBRyxJQUFJLEtBQUssSUFBSSxPQUFPLEtBQUs7QUFBSyxRQUFNLENBQUMsTUFBTSxFQUFFLENBQUMsSUFBSSxNQUFNLENBQUMsS0FBSztBQUFHLFFBQU0sQ0FBQyxNQUFNLEVBQUUsQ0FBQyxJQUFJLE1BQU0sQ0FBQyxLQUFLO0FBQUcsU0FBTztBQUFPO0FBQzdXLFNBQVMsUUFBUSxHQUFHLElBQUk7QUFBRSxRQUFNLElBQUksSUFBSSxNQUFNLENBQUMsSUFBSSxXQUFXLFlBQVksSUFBSSxJQUFJLE1BQU8sSUFBSSxPQUFPLElBQUksT0FBTyxLQUFLLElBQUksSUFBSSxJQUFJLElBQUksR0FBRyxJQUFJLElBQUksSUFBSSxDQUFDLElBQUksTUFBTSxJQUFJLEdBQUcsUUFBUTtBQUFLLE1BQUksS0FBSyxJQUFJLE1BQU0sRUFBRSxDQUFDLEdBQUcsSUFBSSxDQUFDLElBQUksTUFBTSxLQUFLLElBQUksQ0FBQyxJQUFJO0FBQUssTUFBSSxLQUFLLElBQUksTUFBTSxFQUFFLENBQUMsSUFBSSxHQUFHLENBQUMsR0FBRyxNQUFNLElBQUksSUFBSSxLQUFLLEtBQUssSUFBSSxJQUFJLEdBQUcsSUFBSTtBQUFLLFFBQU0sSUFBSSxLQUFLLElBQUksT0FBTyxLQUFLO0FBQUssTUFBSSxNQUFNLElBQUksS0FBSyxJQUFJLEtBQUs7QUFBRyxNQUFJLE1BQU0sSUFBSSxLQUFLLElBQUksS0FBSztBQUFHLFNBQU87QUFBSztBQUd4YSxJQUFNLFFBQVEsQ0FBQyxLQUFLLElBQUk7QUFBVSxJQUFNLE1BQU0sTUFBTTtBQUFFLElBQUUsT0FBTyxDQUFDLENBQUMsR0FBRyxPQUFPLEdBQUcsS0FBSyxDQUFDO0FBQUcsTUFBSSxLQUFLO0FBQUcsTUFBSSxJQUFJO0FBQUcsTUFBSSxNQUFNO0FBQU0sT0FBSztBQUFHO0FBQ3RJLFNBQVMsT0FBTyxJQUFJLE1BQU07QUFDeEIsTUFBSSxDQUFDLEVBQUUsS0FBSyxRQUFRO0FBQUUsTUFBRSxPQUFPLENBQUMsQ0FBQyxHQUFHLE9BQU8sR0FBRyxLQUFLLENBQUM7QUFBRyxRQUFJLElBQUk7QUFBRyxRQUFJLE1BQU07QUFBQSxFQUFPO0FBQUUsUUFBTSxJQUFJLEVBQUUsS0FBSyxFQUFFLEtBQUssU0FBUyxDQUFDO0FBQUcsTUFBSSxLQUFLO0FBQU0sUUFBTSxPQUFPLElBQUksTUFBTSxDQUFDLElBQUksV0FBVyxZQUFZLElBQUksSUFBSSxNQUFPLElBQUksT0FBTyxNQUFNLE9BQU8sS0FBSyxJQUFJLElBQUksSUFBSSxJQUFJLEdBQUcsSUFBSSxJQUFJLENBQUMsSUFBSTtBQUN4USxNQUFJLFFBQVEsS0FBSyxJQUFJLEtBQUssQ0FBQyxDQUFDLElBQUksS0FBSyxLQUFLLENBQUMsSUFBSSxHQUFHLElBQUksSUFBSSxRQUFRLEtBQUssQ0FBQyxJQUFJLEdBQUcsSUFBSSxJQUFJLEtBQUs7QUFBRSxTQUFLLENBQUMsS0FBSyxDQUFDLEdBQUcsS0FBSyxDQUFDLElBQUksR0FBRyxJQUFJLENBQUM7QUFBRyxRQUFJLE1BQU07QUFBQSxFQUFNLFdBQVcsQ0FBQyxJQUFJLE9BQU8sT0FBTyxPQUFPLElBQUksSUFBSSxHQUFHO0FBQUUsUUFBSSxJQUFJLEtBQUssSUFBSSxHQUFHLElBQUksSUFBSSxLQUFLLENBQUM7QUFBRyxTQUFLLENBQUMsTUFBTSxNQUFNLEtBQUssSUFBSSxJQUFJLElBQUksR0FBRyxJQUFJLElBQUksSUFBSSxLQUFLLE9BQU8sSUFBSSxJQUFJLE1BQU0sS0FBSyxJQUFJLElBQUksSUFBSSxDQUFDLElBQUksR0FBRztBQUFBLEVBQUc7QUFDalYsTUFBSSxHQUFHLFVBQVUsQ0FBQyxLQUFNO0FBQVEsTUFBSSxJQUFJO0FBQUUsUUFBSSxJQUFJLEdBQUcsQ0FBQyxHQUFHLENBQUMsSUFBSTtBQUFHLFdBQU8sTUFBTSxHQUFHO0FBQUUsWUFBTSxJQUFJLEtBQUssTUFBTSxHQUFHLENBQUMsSUFBSSxHQUFHLEdBQUcsQ0FBQyxJQUFJLENBQUM7QUFBRyxVQUFJLElBQUksS0FBTTtBQUFPLFlBQU8sR0FBRyxDQUFDLElBQUksS0FBSyxJQUFLO0FBQU0sWUFBTyxHQUFHLENBQUMsSUFBSSxLQUFLLElBQUs7QUFBTSxRQUFFLEtBQUssS0FBSyxDQUFDLEdBQUcsR0FBRyxHQUFHLEtBQUssQ0FBQztBQUFBLElBQUc7QUFBRSxXQUFPLEVBQUUsS0FBSyxTQUFTLEtBQUs7QUFBRSxRQUFFLEtBQUssTUFBTTtBQUFHLFVBQUksS0FBSyxLQUFLLElBQUksR0FBRyxJQUFJLEtBQUssQ0FBQztBQUFBLElBQUc7QUFBRSxTQUFLO0FBQUEsRUFBRztBQUMvVTtBQUdBLFNBQVMsUUFBUSxHQUFHO0FBQUUsWUFBVTtBQUFHLFNBQU8sT0FBTztBQUFHLElBQUUsVUFBVTtBQUFHLEtBQUcsTUFBTSxZQUFZLFNBQVMsSUFBSSxDQUFDO0FBQUs7QUFDM0csSUFBSSxPQUFPLE1BQU07QUFBQztBQUFHLFNBQVMsT0FBTyxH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S0FBSyxRQUFRLFFBQVEsRUFBRyxNQUFLO0FBQUEsRUFBRztBQUFHLFFBQU0sUUFBUSxJQUFJLENBQUMsS0FBSyxHQUFHLEtBQUssQ0FBQyxDQUFDO0FBQUcsT0FBSyxRQUFRLFFBQVE7QUFDblc7QUFDQSxNQUFNO0FBQ04sSUFBSSxNQUFNLElBQUksT0FBTyxFQUFHLFFBQU8sTUFBTSxFQUFFLElBQUksR0FBRyxNQUFNLE9BQU8sU0FBUyxTQUFTLElBQUksSUFBSTtBQUFFLFNBQU87QUFBRyxHQUFHLElBQUksUUFBUTtBQUFFLFNBQU87QUFBTyxHQUFHLFFBQVEsU0FBUyxNQUFNOyIsCiAgIm5hbWVzIjogWyJjeCIsICJhdCIsICJ0eCIsICJ0eSIsICJjYW0iLCAiYXQiLCAic3QiLCAiRSIsICJjYW0iLCAiZCIsICJhdCIsICJvcGVuIiwgIkUiLCAibGVuIiwgIkwiLCAiYXQiLCAibGltYiIsICJZRUwiLCAiRSIsICJjeCIsICJiZWF0IiwgIllFTCIsICJQIiwgIk4iLCAieCIsICJ6IiwgInkiLCAiYXQiLCAic2NvcmUiLCAiZGYiLCAiaWRmIiwgInN0aWxsIiwgInN0YXJ0IiwgInIiLCAiYXQiLCAic3QiLCAiUyIsICJydWIiLCAibWFpbCIsICJwYXJ0c0F0IiwgIm1vdmUiLCAic3BvdHMiLCAiVCIsICJoZXJlIiwgInNheSIsICJhdCIsICJ0dXJuIiwgIm9uIiwgIlAiLCAiVyIsICJ0aXAiLCAic2luY2UiLCAibGlua3MiLCAiYnVzeSIsICJvcGVuIiwgInN0YXJ0IiwgIiQiLCAiJCQiLCAid2FsayIsICJQIiwgIm4iLCAibG9hZCIsICJ0Il0KfQo=
