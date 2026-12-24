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
    const vao = gl.createVertexArray(), bufs = [gl.createBuffer(), gl.createBuffer()];
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufs[0]);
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
  if (o.flag) E2.put("banner", M);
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
      const p = P2[i], q = P2[i - 1], dx = p[0] - q[0], dz = p[1] - q[1], l = Math.hypot(dx, dz) || 1, s = i / 6 % 2 < 1 ? 1 : -1, h = i * 7919 % 97 / 97, side = 1.15 + h * 0.6, x = p[0] - dz / l * side * s, z = p[1] + dx / l * side * s, u = backOut(clamp((o.t - p[2]) / 0.7));
      if (Math.abs(x) > 6.2 || z > -1.9 || z < -20) continue;
      const kind = Math.floor(i / 6) % 6, c = [[0.35, 0.68, 0.3], [0.2, 0.55, 0.6], [0.95, 0.55, 0.35], [0.55, 0.4, 0.8]][Math.floor(h * 4)];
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
var links = $$2(".trail a");
var wide = matchMedia("(min-width: 900px)");
var calm = matchMedia("(prefers-reduced-motion: reduce)");
var N = CHAPTERS.length;
var LAST = N - 1;
var PAL = CHAPTERS.map((c) => hexRgb(c.bg));
var idOf = (i) => CHAPTERS[i].id;
var HOLD = [0.25, 0.5, 0.5, 0.45, 0.5, 0.45, 0.7, 0.4, 0.45, 0.45, 0.5, 0.5, 0.45, 0.5];
var STAND = { camp: 7.5, beach: 8.9, machine: 8.4, hands: 8.4, stars: 8.6, swamp: 7.6, ridge: 8.4, river: 5.3, canyon: 4.3, storm: 7.8, jungle: 7.2, camp4: 6.7, city: 6.4, edge: 4.6 };
var BOT = { camp: [-1.55, 0.6], beach: [-1.6, 0.6], machine: [1.3, 0.4], hands: [-1.3, 0.4], stars: [-1.3, 0.4], swamp: [-1.3, 0.4], ridge: [-1.25, 0.4], river: [-1.3, 0.3], canyon: [-1.3, 0.1], storm: [1.3, 0.4], jungle: [-1.25, 0.4], camp4: [1.3, 0.4], city: [-1.3, 0.4], edge: [-1.35, 0.2] };
var GAIN = [, "a heartbeat", "instructions", "an eye", "taste", "a new coat", "a scarf", "a strong back", "hands", "a memory", "a voice", "friends", "a sixth sense"];
var st = { paused: calm.matches, clock: 0, wake: 0, s: 0, g: STAND.camp, i: 0, q: 0, react: null, hot: null };
var ptr = { x: 0, y: 0, on: false, seen: -9 };
var SHOT = { camp: [0.62, -0.24, 1], beach: [0.62, -0.26, 1], machine: [0.76, -0.32, 1], hands: [0.47, -0.12, 1.04], stars: [0.5, -0.26, 1.02], swamp: [0.7, -0.2, 1], ridge: [0.5, -0.32, 1.02], river: [0.9, -0.14, 1], canyon: [0.52, -0.36, 1.02], storm: [0.6, -0.18, 1], jungle: [0.8, -0.28, 1], camp4: [0.6, -0.14, 1.04], city: [0.46, -0.24, 1.04], edge: [0.66, -0.2, 1.12] };
var view = { span: 16, sx: 0.3, sy: 0, x: 0, z: 9.2, pitch: 0.7, yaw: -0.24 };
var shots = [];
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
secs.forEach((e, i) => {
  if (i) {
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
  dpr = Math.min(devicePixelRatio || 1, 2) * quality;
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
  const Y = scrollY;
  if (desk) {
    const top = 74, low = 22, gap = Math.round(vh * 0.3);
    let y = 0;
    stops = panels.map((p, i) => {
      const h = p.offsetHeight, fits = h <= vh - top - low, t = fits ? i ? Math.max(top, (vh - h) / 2 + 14) : Math.max(top, (vh - h) / 2) : vh - low - h, up = i ? gap + Math.max(0, top - 20) : Math.max(t, top), down = i === LAST ? Math.max(60, vh * 0.28) : gap, hold = HOLD[i] * vh, H = Math.round(up + h + hold + down), sec = secs[i];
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
var where = $2("#where");
var heads = panels.map((p, i) => i ? $2("h2", p) : null);
var busyName = -1;
var nameOff = false;
var me = { yaw: 0.2, step: 0, v: 0, go: 0, hop: 0, y: 0 };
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
    const h = heads[near], r = h?.getBoundingClientRect(), gone = !!r && rest && r.bottom < (wide.matches ? 64 : cw < vw ? 60 : ch + 6);
    {
      const under = wide.matches && [near - 1, near, near + 1].some((k) => {
        const q = panels[k]?.getBoundingClientRect();
        return q && q.top < 64 && q.bottom > 8;
      });
      if (nameOff !== under) {
        nameOff = under;
        root.classList.toggle("under", under);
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
  const px = p[0], pz = p[2], fig = 0.98, dip = up(pz) * (open < 1 ? backOut(clamp((open - 0.62) / 0.3)) : 1), scr = project(E.vp, px, p[1] + 1, pz, cw, ch);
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
  const lead = near >= 10 || near === 0 && s < 0.3;
  if (dip > 0.03) {
    shade(px, me.y * up(pz), pz, 0.66, 0.5 * (1 - Math.min(0.6, hop)));
    aryan(E, { x: px, y: me.y * up(pz) + 1.085 * fig * dip + hop, z: pz, yaw: me.yaw, pose, t: st.paused && !awake ? 1 : T0, look, s: fig * Math.max(0.05, dip), pack: near >= 7 || near === 0 && s < 0.45, flag: lead, still: st.paused && !awake });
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
    const pop = T0 - bot.born, jump = pop < 0.7 ? Math.sin(clamp(pop / 0.7) * Math.PI) * 0.55 : 0, u = up(bot.z) * (open < 1 ? backOut(clamp((open - 0.74) / 0.24)) : 1), day = CHAPTERS[near].id, paint = near >= 5 && n >= 5 ? hexLin(PAINT[day]) : VERMILION;
    bot.paint = (bot.paint ?? paint).map((c, i) => st.paused ? paint[i] : damp(c, paint[i], 5, dt));
    if (u > 0.03) {
      shade(bot.x, bot.y * up(bot.z), bot.z, 0.6, 0.5);
      robot(E, { x: bot.x, y: bot.y * up(bot.z) + jump, z: bot.z, yaw: bot.yaw, s: 1.18 * u * (pop < 0.5 ? 1 + 0.18 * Math.sin(pop / 0.5 * Math.PI) : 1), t: T0, n, k: bot.k, step: bot.step, look: n >= 3 ? dotLook(dt) : [0.1, 0], paint: bot.paint, talk: T0 - S.sayAt < 2.4 ? 1 : 0, arms: rk && n >= 8 ? [[-0.5, 0.45, 0.3], [0.5, 0.45, 0.3]] : near === 0 && rest ? [[-0.56, -0.24, 0.14], [0.62, 0.42 + Math.sin(T0 * 6) * 0.08, 0.2]] : void 0 });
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
  if (near > 0 && T0 - bot.born < 3.4 && learned.get(near) === bot.born && GAIN[near]) S.tags.push({ p: [bot.x, bot.y * up(bot.z) + 2.25, bot.z], text: "+ " + GAIN[near], kind: "good" });
  if (s > 0.2 && s < 0.62) S.tags.push({ p: [px, me.y + 2.75, pz], text: "Back to 2022" });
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
var tidy = () => {
};
function arrive(i) {
  here = i;
  tidy();
  st.react = null;
  links.forEach((a, k) => {
    a.classList.toggle("got", k < i);
    k === i ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current");
  });
  $2("meta[name=theme-color]").content = CHAPTERS[i].bg;
  cv.style.touchAction = i === LAST ? "none" : "";
  demos.enter(idOf(i));
  poke();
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
  const miss = {}, keep = () => wide.matches ? 99 : 3, want = new Set(left);
  let hands = 0;
  const near = (i) => Math.abs(i - st.s - 0.5), work = async () => {
    hands++;
    for (; ; ) {
      const i = [...want].filter((k) => near(k) <= keep() + 0.5).sort((x, y) => near(x) - near(y))[0];
      if (i === void 0 || !E) break;
      want.delete(i);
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
    }
    hands--;
  };
  tidy = () => {
    if (!E) return;
    for (let i = 0; i < N; i++) if (E.rooms[idOf(i)] && near(i) > keep() + 2) {
      E.rooms[idOf(i)].drop();
      want.add(i);
    }
    if (want.size && hands < 2) work();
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21hcC5qcyIsICIuLi9zcmMvbWF0aC5qcyIsICIuLi9zcmMvZW5naW5lLmpzIiwgIi4uL3NyYy92aWV3LmpzIiwgIi4uL3NyYy9jYXN0LmpzIiwgIi4uL3NyYy9saWZlLmpzIiwgIi4uL3NyYy9saWIvc2ljLmpzIiwgIi4uL3NyYy9saWIvYW5pbWUuanMiLCAiLi4vc3JjL2xpYi9iZWhhdmlvdXIuanMiLCAiLi4vc3JjL2xpYi9pZm9yZXN0LmpzIiwgIi4uL3NyYy9saWIvYXNrLmpzIiwgIi4uL3NyYy9saWIvd2luc2VjLmpzIiwgIi4uL3NyYy9kZW1vcy5qcyIsICIuLi9zcmMvZ2FtZS5qcyIsICIuLi9zcmMvYXBwLmpzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvLyBUaGUgc2hlZXQgb2YgbWFwIHBhcGVyLCBzaGFyZWQgYnkgdGhlIGJ1aWxkIHRvb2xzIGFuZCB0aGUgc2l0ZS5cclxuZXhwb3J0IGNvbnN0IFcgPSAxMy42LCBMID0gMTUuNSwgVCA9IDAuMjcsIEdVVCA9IDIuMjtcclxuLy8gYmcgZmlsbHMgdGhlIHBhZ2UgYmVzaWRlIHRoZSBtYXAsIGluayBpcyB0aGUgdGV4dCBvbiBpdFxyXG5leHBvcnQgY29uc3QgQ0hBUFRFUlMgPSBbXHJcbiAgeyBpZDogJ2NhbXAnLCBuYW1lOiAnQmFzZSBjYW1wJywgYmc6ICcjMmIzZmQ2JywgaW5rOiAnI2ZmZmZmZicgfSxcclxuICB7IGlkOiAnYmVhY2gnLCBuYW1lOiAnUnVzdCBCZWFjaCcsIGJnOiAnIzBlN2M4NicsIGluazogJyNmZmZmZmYnLCBtb29kOiAnd2FybScgfSxcclxuICB7IGlkOiAnbWFjaGluZScsIG5hbWU6ICdUaGUgSW1hZ2luYXJ5IE1hY2hpbmUnLCBiZzogJyNhOTNhMjgnLCBpbms6ICcjZmZmM2U0JywgbW9vZDogJ3dhcm0nIH0sXHJcbiAgeyBpZDogJ2hhbmRzJywgbmFtZTogJ1RoZSBDYXZlIG9mIEhhbmRzJywgYmc6ICcjNWExZjNkJywgaW5rOiAnI2ZmZWVmNCcsIG1vb2Q6ICdkdXNrJyB9LFxyXG4gIHsgaWQ6ICdzdGFycycsIG5hbWU6ICdTZXZlbnRlZW4gVGhvdXNhbmQgU3RhcnMnLCBiZzogJyMxYjFiNGInLCBpbms6ICcjZWVmMGZmJywgbW9vZDogJ25pZ2h0JyB9LFxyXG4gIHsgaWQ6ICdzd2FtcCcsIG5hbWU6ICdTaGFwZXNoaWZ0ZXIgU3dhbXAnLCBiZzogJyNiN2QzMzInLCBpbms6ICcjMTgyMzBhJyB9LFxyXG4gIHsgaWQ6ICdyaWRnZScsIG5hbWU6ICdGbGFnIFJpZGdlJywgYmc6ICcjYmZlM2YyJywgaW5rOiAnIzBkMjgzNicsIG1vb2Q6ICdjb2xkJyB9LFxyXG4gIHsgaWQ6ICdyaXZlcicsIG5hbWU6ICdUaGUgUml2ZXIgVGhhdCBOZXZlciBTdG9wcycsIGJnOiAnIzFmNmZiMicsIGluazogJyNmZmZmZmYnIH0sXHJcbiAgeyBpZDogJ2NhbnlvbicsIG5hbWU6ICdUd28tRGF5IENhbnlvbicsIGJnOiAnI2YyOGFhNScsIGluazogJyMzNzA5MWEnLCBtb29kOiAnd2FybScgfSxcclxuICB7IGlkOiAnc3Rvcm0nLCBuYW1lOiAnU3Rvcm0gUGFzcycsIGJnOiAnIzRhNGU2OScsIGluazogJyNmZmZmZmYnLCBtb29kOiAnc3Rvcm0nIH0sXHJcbiAgeyBpZDogJ2p1bmdsZScsIG5hbWU6ICdUaGUgSnVuZ2xlIFdpdGggTm8gU2lnbnMnLCBiZzogJyMwYjZlNGYnLCBpbms6ICcjZjJmZmY0JyB9LFxyXG4gIHsgaWQ6ICdjYW1wNCcsIG5hbWU6ICdDYW1wIEZvdXInLCBiZzogJyNjOWE3ZWInLCBpbms6ICcjMjYxMDNkJywgbW9vZDogJ2R1c2snIH0sXHJcbiAgeyBpZDogJ2NpdHknLCBuYW1lOiAnVGhlIENpdHkgb2YgNTAsMDAwIExpZ2h0cycsIGJnOiAnIzBiMjU0NScsIGluazogJyNlYWYzZmYnLCBtb29kOiAnbmlnaHQnIH0sXHJcbiAgeyBpZDogJ2VkZ2UnLCBuYW1lOiAnVGhlIEVkZ2Ugb2YgdGhlIE1hcCcsIGJnOiAnI2YzZjVmNycsIGluazogJyMxYTIyMzgnIH0sXHJcbl07XHJcbmV4cG9ydCBjb25zdCBhdCA9IChpKSA9PiAtaSAqIEw7IC8vIHdvcmxkIHogb2YgdGhlIG5lYXIgZWRnZSBvZiBhIHBhbmVsXHJcbiIsICIvLyAzeDQgYWZmaW5lIG1hdHJpY2VzIHN0b3JlZCBhcyByb3dzOiBbbTAwLG0wMSxtMDIsdHgsIG0xMCxtMTEsbTEyLHR5LCBtMjAsbTIxLG0yMix0el1cclxuZXhwb3J0IGNvbnN0IGNsYW1wID0gKHgsIGEgPSAwLCBiID0gMSkgPT4gKHggPCBhID8gYSA6IHggPiBiID8gYiA6IHgpO1xyXG5leHBvcnQgY29uc3QgbWl4ID0gKGEsIGIsIHQpID0+IGEgKyAoYiAtIGEpICogdDtcclxuZXhwb3J0IGNvbnN0IHNtb290aCA9IChhLCBiLCB4KSA9PiB7IGNvbnN0IHQgPSBjbGFtcCgoeCAtIGEpIC8gKGIgLSBhKSk7IHJldHVybiB0ICogdCAqICgzIC0gMiAqIHQpOyB9O1xyXG5leHBvcnQgY29uc3QgZGFtcCA9IChhLCBiLCBrLCBkdCkgPT4gbWl4KGIsIGEsIE1hdGguZXhwKC1rICogZHQpKTtcclxuZXhwb3J0IGNvbnN0IFRBVSA9IE1hdGguUEkgKiAyO1xyXG5leHBvcnQgY29uc3QgYmFja091dCA9ICh0KSA9PiB7IGNvbnN0IGMgPSAxLjcwMTU4LCB1ID0gY2xhbXAodCkgLSAxOyByZXR1cm4gMSArIChjICsgMSkgKiB1ICogdSAqIHUgKyBjICogdSAqIHU7IH07XHJcbmV4cG9ydCBjb25zdCBib3VuY2VPdXQgPSAodCkgPT4geyB0ID0gY2xhbXAodCk7IGNvbnN0IG4gPSA3LjU2MjUsIGQgPSAyLjc1OyByZXR1cm4gdCA8IDEgLyBkID8gbiAqIHQgKiB0IDogdCA8IDIgLyBkID8gbiAqICh0IC09IDEuNSAvIGQpICogdCArIDAuNzUgOiB0IDwgMi41IC8gZCA/IG4gKiAodCAtPSAyLjI1IC8gZCkgKiB0ICsgMC45Mzc1IDogbiAqICh0IC09IDIuNjI1IC8gZCkgKiB0ICsgMC45ODQzNzU7IH07XHJcblxyXG4vLyB0cmFuc2xhdGUgKiByb3RhdGVZICogcm90YXRlWCAqIHJvdGF0ZVogKiBzY2FsZSAoc2FtZSBvcmRlciBhcyB0aGUgYnVpbGQgdG9vbHMpXHJcbmV4cG9ydCBmdW5jdGlvbiB0cnMoeCwgeSwgeiwgcnggPSAwLCByeSA9IDAsIHJ6ID0gMCwgc3ggPSAxLCBzeSA9IHN4LCBzeiA9IHN4KSB7XHJcbiAgY29uc3QgYSA9IE1hdGguY29zKHJ4KSwgYiA9IE1hdGguc2luKHJ4KSwgYyA9IE1hdGguY29zKHJ5KSwgZCA9IE1hdGguc2luKHJ5KSwgZSA9IE1hdGguY29zKHJ6KSwgZiA9IE1hdGguc2luKHJ6KTtcclxuICByZXR1cm4gWyhjICogZSArIGQgKiBiICogZikgKiBzeCwgKGQgKiBiICogZSAtIGMgKiBmKSAqIHN5LCBhICogZCAqIHN6LCB4LCBhICogZiAqIHN4LCBhICogZSAqIHN5LCAtYiAqIHN6LCB5LCAoYyAqIGIgKiBmIC0gZCAqIGUpICogc3gsIChkICogZiArIGMgKiBiICogZSkgKiBzeSwgYSAqIGMgKiBzeiwgel07XHJcbn1cclxuZXhwb3J0IGZ1bmN0aW9uIG11bChhLCBiKSB7XHJcbiAgY29uc3QgbyA9IG5ldyBBcnJheSgxMik7XHJcbiAgZm9yIChsZXQgciA9IDA7IHIgPCAxMjsgciArPSA0KSB7IGNvbnN0IHggPSBhW3JdLCB5ID0gYVtyICsgMV0sIHogPSBhW3IgKyAyXTsgZm9yIChsZXQgYyA9IDA7IGMgPCA0OyBjKyspIG9bciArIGNdID0geCAqIGJbY10gKyB5ICogYls0ICsgY10gKyB6ICogYls4ICsgY10gKyAoYyA9PT0gMyA/IGFbciArIDNdIDogMCk7IH1cclxuICByZXR1cm4gbztcclxufVxyXG5leHBvcnQgY29uc3QgYXBwbHkgPSAobSwgeCwgeSwgeikgPT4gW21bMF0gKiB4ICsgbVsxXSAqIHkgKyBtWzJdICogeiArIG1bM10sIG1bNF0gKiB4ICsgbVs1XSAqIHkgKyBtWzZdICogeiArIG1bN10sIG1bOF0gKiB4ICsgbVs5XSAqIHkgKyBtWzEwXSAqIHogKyBtWzExXV07XHJcbi8vIHVuaXQgcm9kICgwLi4xIG9uIHksIHJhZGl1cyAxKSBzdHJldGNoZWQgZnJvbSBhIHRvIGJcclxuZXhwb3J0IGZ1bmN0aW9uIHJvZChhLCBiLCByKSB7XHJcbiAgY29uc3QgeCA9IGJbMF0gLSBhWzBdLCB5ID0gYlsxXSAtIGFbMV0sIHogPSBiWzJdIC0gYVsyXSwgbCA9IE1hdGguaHlwb3QoeCwgeSwgeikgfHwgMWUtNiwgdXggPSB4IC8gbCwgdXkgPSB5IC8gbCwgdXogPSB6IC8gbDtcclxuICBsZXQgcHgsIHB5LCBwejsgaWYgKE1hdGguYWJzKHV5KSA8IDAuOTkpIHsgcHggPSB1ejsgcHkgPSAwOyBweiA9IC11eDsgfSBlbHNlIHsgcHggPSAxOyBweSA9IDA7IHB6ID0gMDsgfVxyXG4gIGNvbnN0IGQgPSBweCAqIHV4ICsgcHkgKiB1eSArIHB6ICogdXo7IHB4IC09IGQgKiB1eDsgcHkgLT0gZCAqIHV5OyBweiAtPSBkICogdXo7IGNvbnN0IHEgPSBNYXRoLmh5cG90KHB4LCBweSwgcHopOyBweCAvPSBxOyBweSAvPSBxOyBweiAvPSBxO1xyXG4gIGNvbnN0IGN4ID0gcHkgKiB1eiAtIHB6ICogdXksIGN5ID0gcHogKiB1eCAtIHB4ICogdXosIGN6ID0gcHggKiB1eSAtIHB5ICogdXg7XHJcbiAgcmV0dXJuIFtweCAqIHIsIHgsIGN4ICogciwgYVswXSwgcHkgKiByLCB5LCBjeSAqIHIsIGFbMV0sIHB6ICogciwgeiwgY3ogKiByLCBhWzJdXTtcclxufVxyXG4vLyBjb2x1bW4tbWFqb3Igdmlldy1wcm9qZWN0aW9uIHdpdGggYSBsZW5zIHNoaWZ0LCBzbyB0aGUgdG93ZXIgY2FuIHNpdCBvZmYtY2VudHJlIHdpdGhvdXQgc2tld2luZ1xyXG5leHBvcnQgZnVuY3Rpb24gdmlld1Byb2ooZXllLCBhdCwgZm92LCBhc3BlY3QsIHN4LCBzeSwgbmVhciA9IDEsIGZhciA9IDE2MCkge1xyXG4gIGxldCB6eCA9IGV5ZVswXSAtIGF0WzBdLCB6eSA9IGV5ZVsxXSAtIGF0WzFdLCB6eiA9IGV5ZVsyXSAtIGF0WzJdOyBsZXQgbCA9IE1hdGguaHlwb3QoengsIHp5LCB6eik7IHp4IC89IGw7IHp5IC89IGw7IHp6IC89IGw7XHJcbiAgbGV0IHh4ID0genosIHh6ID0gLXp4OyBsID0gTWF0aC5oeXBvdCh4eCwgeHopOyB4eCAvPSBsOyB4eiAvPSBsOyBjb25zdCB5eCA9IHp5ICogeHosIHl5ID0genogKiB4eCAtIHp4ICogeHosIHl6ID0gLXp5ICogeHg7XHJcbiAgY29uc3QgZiA9IDEgLyBNYXRoLnRhbihmb3YgLyAyKSwgYSA9IGYgLyBhc3BlY3QsIGMgPSAoZmFyICsgbmVhcikgLyAobmVhciAtIGZhciksIGQgPSAoMiAqIGZhciAqIG5lYXIpIC8gKG5lYXIgLSBmYXIpO1xyXG4gIGNvbnN0IHR4ID0gLSh4eCAqIGV5ZVswXSArIHh6ICogZXllWzJdKSwgdHkgPSAtKHl4ICogZXllWzBdICsgeXkgKiBleWVbMV0gKyB5eiAqIGV5ZVsyXSksIHR6ID0gLSh6eCAqIGV5ZVswXSArIHp5ICogZXllWzFdICsgenogKiBleWVbMl0pO1xyXG4gIGNvbnN0IG8gPSBuZXcgRmxvYXQzMkFycmF5KDE2KSwgViA9IFtbeHgsIDAsIHh6LCB0eF0sIFt5eCwgeXksIHl6LCB0eV0sIFt6eCwgenksIHp6LCB0el1dO1xyXG4gIGZvciAobGV0IGkgPSAwOyBpIDwgNDsgaSsrKSB7IG9baSAqIDRdID0gYSAqIFZbMF1baV0gLSBzeCAqIFZbMl1baV07IG9baSAqIDQgKyAxXSA9IGYgKiBWWzFdW2ldIC0gc3kgKiBWWzJdW2ldOyBvW2kgKiA0ICsgMl0gPSBjICogVlsyXVtpXSArIChpID09PSAzID8gZCA6IDApOyBvW2kgKiA0ICsgM10gPSAtVlsyXVtpXTsgfVxyXG4gIHJldHVybiBvO1xyXG59XHJcbmV4cG9ydCBmdW5jdGlvbiBwcm9qZWN0KHZwLCB4LCB5LCB6LCB3LCBoKSB7XHJcbiAgY29uc3QgcSA9IHZwWzNdICogeCArIHZwWzddICogeSArIHZwWzExXSAqIHogKyB2cFsxNV07XHJcbiAgcmV0dXJuIFsoKHZwWzBdICogeCArIHZwWzRdICogeSArIHZwWzhdICogeiArIHZwWzEyXSkgLyBxICogMC41ICsgMC41KSAqIHcsICgwLjUgLSAodnBbMV0gKiB4ICsgdnBbNV0gKiB5ICsgdnBbOV0gKiB6ICsgdnBbMTNdKSAvIHEgKiAwLjUpICogaCwgcV07XHJcbn1cclxuZXhwb3J0IGNvbnN0IGhleExpbiA9IChoKSA9PiB7IGNvbnN0IG4gPSBwYXJzZUludChoLnNsaWNlKDEpLCAxNik7IHJldHVybiBbbiA+PiAxNiwgKG4gPj4gOCkgJiAyNTUsIG4gJiAyNTVdLm1hcCgodikgPT4geyB2IC89IDI1NTsgcmV0dXJuIHYgPD0gMC4wNDA0NSA/IHYgLyAxMi45MiA6ICgodiArIDAuMDU1KSAvIDEuMDU1KSAqKiAyLjQ7IH0pOyB9O1xyXG5leHBvcnQgY29uc3QgaGV4UmdiID0gKGgpID0+IHsgY29uc3QgbiA9IHBhcnNlSW50KGguc2xpY2UoMSksIDE2KTsgcmV0dXJuIFsobiA+PiAxNikgLyAyNTUsICgobiA+PiA4KSAmIDI1NSkgLyAyNTUsIChuICYgMjU1KSAvIDI1NV07IH07XHJcbi8vIHdoZXJlIHRoZSBsaW5lIG9mIHNpZ2h0IHRocm91Z2ggYSBwb2ludCBvZiB0aGUgcGljdHVyZSBtZWV0cyB0aGUgaGVpZ2h0IGg6IFt4LCB6XVxyXG5leHBvcnQgZnVuY3Rpb24gZ3JvdW5kKGNhbSwgcHgsIHB5LCB3LCBoLCB5ID0gMCkge1xyXG4gIGxldCB6eCA9IGNhbS5leWVbMF0gLSBjYW0uYXRbMF0sIHp5ID0gY2FtLmV5ZVsxXSAtIGNhbS5hdFsxXSwgenogPSBjYW0uZXllWzJdIC0gY2FtLmF0WzJdOyBsZXQgbCA9IE1hdGguaHlwb3QoengsIHp5LCB6eik7IHp4IC89IGw7IHp5IC89IGw7IHp6IC89IGw7IGxldCB4eCA9IHp6LCB4eiA9IC16eDsgbCA9IE1hdGguaHlwb3QoeHgsIHh6KTsgeHggLz0gbDsgeHogLz0gbDsgY29uc3QgeXggPSB6eSAqIHh6LCB5eSA9IHp6ICogeHggLSB6eCAqIHh6LCB5eiA9IC16eSAqIHh4O1xyXG4gIGNvbnN0IGYgPSAxIC8gTWF0aC50YW4oY2FtLmZvdiAvIDIpLCB1ID0gKChweCAvIHcpICogMiAtIDEgLSBjYW0uc3gpIC8gKGYgLyAodyAvIGgpKSwgdiA9ICgxIC0gKHB5IC8gaCkgKiAyIC0gY2FtLnN5KSAvIGYsIGR4ID0geHggKiB1ICsgeXggKiB2IC0gengsIGR5ID0geXkgKiB2IC0genksIGR6ID0geHogKiB1ICsgeXogKiB2IC0geno7IGlmIChkeSA+IC0xZS00KSByZXR1cm4gbnVsbDsgY29uc3QgdCA9ICh5IC0gY2FtLmV5ZVsxXSkgLyBkeTsgcmV0dXJuIFtjYW0uZXllWzBdICsgZHggKiB0LCBjYW0uZXllWzJdICsgZHogKiB0XTtcclxufVxyXG4iLCAiLy8gQSBzbWFsbCBXZWJHTDIgcmVuZGVyZXIuIExpZ2h0IGlzIGJha2VkOiB0aGUgcGFwZXIgcmVhZHMgaXQgZnJvbSBhIHBpY3R1cmUgdGFrZW5cclxuLy8gZnJvbSBhYm92ZSwgdXByaWdodCBtb2RlbHMgY2FycnkgaXQgcGVyIHZlcnRleCwgYW5kIG1vdmluZyBwYXJ0cyBhcmUgaW5zdGFuY2VkXHJcbi8vIGJhdGNoZXMgbGl0IGJ5IHByb2JlcyBmcm9tIHRoZSBzYW1lIGJha2UuXHJcbmltcG9ydCB7IHZpZXdQcm9qIH0gZnJvbSAnLi9tYXRoLmpzJztcclxuXHJcbi8vIEV2ZXJ5dGhpbmcgc3RhbmRzIHVwIG9ubHkgbmVhciB0aGUgd2Fsa2VyOiBmbGF0IGluayBvbiBibGFuayBwYXBlciBqdXN0IGJlaGluZCB0aGVcclxuLy8gcm9sbCwgd2hpdGUgcmVsaWVmIG5leHQsIGZ1bGwgY29sb3VyIG9uY2UgaGUgZ2V0cyB0aGVyZS5cclxuLy8gICBSID0gW3JvbGwgbGluZSB6LCBnYXAgYmVmb3JlIGFueXRoaW5nIHJpc2VzLCByaXNlIGxlbmd0aCwgeiB3aGVyZSB0aGUgbmVhciBzaWRlIGZvbGRzIGZsYXQgYWdhaW5dLCBGID0gY29sb3VyIGZyb250IHpcclxuY29uc3QgUklTRSA9IGBmbG9hdCByaXNlKGZsb2F0IHopeyBmbG9hdCBkID0gY2xhbXAoKHogLSBSLnggLSBSLnkpL1IueiwgMC4sIDEuKSwgdSA9IGQgLSAxLiwgZSA9IGNsYW1wKChSLncgLSB6KS8zLiwgMC4sIDEuKTsgcmV0dXJuICgxLiArIDIuNCp1KnUqdSArIDEuNCp1KnUpKmUqZSooMy4gLSAyLiplKTsgfVxyXG5mbG9hdCBmcm9udCh2ZWMzIFApeyByZXR1cm4gUC56IC0gRiArIChzaW4oUC54KjEuMyArIFAueiouNykqLjUgKyBzaW4oUC54KjIuOSAtIFAueioyLjEpKi4yNiArIHNpbihQLngqLjU1KSouNikqLjg7IH1gO1xyXG5jb25zdCBWU19MQU5EID0gYCN2ZXJzaW9uIDMwMCBlc1xyXG5sYXlvdXQobG9jYXRpb249MCkgaW4gdmVjMyBwOyBsYXlvdXQobG9jYXRpb249MSkgaW4gdmVjNCBuOyBsYXlvdXQobG9jYXRpb249MikgaW4gdmVjMyBhOyBsYXlvdXQobG9jYXRpb249MykgaW4gdmVjMyBiO1xyXG51bmlmb3JtIG1hdDQgVlA7IHVuaWZvcm0gdmVjMyBDLCBTOyB1bmlmb3JtIGZsb2F0IFosIEY7IHVuaWZvcm0gdmVjNCBSOyB1bmlmb3JtIHZlYzIgRDtcclxub3V0IHZlYzMgQSwgQiwgUDsgb3V0IHZlYzIgVTsgb3V0IGZsb2F0IHI7IGZsYXQgb3V0IGZsb2F0IE07XHJcbiR7UklTRX1cclxudm9pZCBtYWluKCl7IHZlYzMgcSA9IHAqUyArIEM7IFAgPSB2ZWMzKHEueCwgcS55LCBxLnogKyBaKTsgciA9IHJpc2UoUC56KTsgVSA9IHZlYzIocS54L0QueCArIC41LCAtcS56L0QueSk7IE0gPSBmbG9vcihuLncqMTI3LiArIC41KTsgQSA9IGE7IEIgPSBiOyBQLnkgKj0gcjsgaWYgKE0gPiAzLjUpIFAueSArPSBxLnkqLjAxMiooMS4gLSBjbGFtcChyLCAwLiwgMS4pKTsgZ2xfUG9zaXRpb24gPSBWUCp2ZWM0KFAsIDEuKTsgfWA7XHJcbmNvbnN0IFRPTkUgPSBgXHJcbnZlYzMgdG9uZSh2ZWMzIHgpeyB4ID0gbWF4KHgsIDAuKTsgdmVjMyB5ID0gY2xhbXAoKHgqKDIuNTEqeCArIC4wMykpLyh4KigyLjQzKnggKyAuNTkpICsgLjE0KSwgMC4sIDEuKTsgcmV0dXJuIG1peCh5KjEyLjkyLCAxLjA1NSpwb3coeSwgdmVjMygxLi8yLjQpKSAtIC4wNTUsIHN0ZXAoLjAwMzEzMDgsIHkpKTsgfWA7XHJcbmNvbnN0IEZTX0xBTkQgPSBgI3ZlcnNpb24gMzAwIGVzXHJcbnByZWNpc2lvbiBoaWdocCBmbG9hdDsgaW4gdmVjMyBBLCBCLCBQOyBpbiB2ZWMyIFU7IGluIGZsb2F0IHI7IGZsYXQgaW4gZmxvYXQgTTsgb3V0IHZlYzQgbztcclxudW5pZm9ybSBzYW1wbGVyMkQgTE0sIExOOyB1bmlmb3JtIGZsb2F0IEYsIEs7IHVuaWZvcm0gdmVjNCBSOyB1bmlmb3JtIHZlYzMgSU5LO1xyXG4ke1JJU0V9XHJcbiR7VE9ORX1cclxudm9pZCBtYWluKCl7XHJcbiAgaWYgKFAueiA8IFIueCkgZGlzY2FyZDtcclxuICBmbG9hdCBzID0gY2xhbXAociwgMC4sIDEuKSwgZSA9IGZyb250KFApLCBmID0gc21vb3Roc3RlcCgwLiwgLjMsIGUpOyB2ZWMzIGMsIHcgPSB0b25lKHZlYzMoLjk0LCAuOTU1LCAuOTgpKjEuNjIpO1xyXG4gIGlmIChNID4gNS41KSB7IGlmIChQLnogPCBLKSBkaXNjYXJkOyBjID0gQTsgfVxyXG4gIGVsc2UgaWYgKE0gPiA0LjUpIGMgPSBtaXgoSU5LLCBBLCBQLnkgPiAuMDIgPyBmIDogMS4pO1xyXG4gIGVsc2UgaWYgKE0gPiAzLjUpIHsgdmVjMyBsID0gdGV4dHVyZShMTSwgVSkucmdiOyBsICo9IGwqMi41OyBmbG9hdCBkID0gdGV4dHVyZShMTiwgVSkucjsgZCAqPSBkKjIuNTsgYyA9IG1peCh0b25lKHZlYzMoLjk0LCAuOTU1LCAuOTgpKm1peCgxLjYyLCBkLCBzKSksIHRvbmUocG93KEEsIHZlYzMoMi4yKSkqbWl4KHZlYzMoMS4zNSksIGwsIHMpKSwgZik7IH1cclxuICBlbHNlIHsgaWYgKHIgPCAuMDcpIGRpc2NhcmQ7IGMgPSBtaXgobWl4KHcsIEIsIHMpLCBBLCBmKTsgfVxyXG4gIGMgKj0gMS4gLSAuMipzbW9vdGhzdGVwKDAuLCAuMTIsIGUpKigxLiAtIHNtb290aHN0ZXAoLjEyLCAuOCwgZSkpOyAvLyB0aGUgd2V0IGVkZ2Ugb2YgdGhlIGNvbG91clxyXG4gIG8gPSB2ZWM0KGMsIDEuKTtcclxufWA7XHJcbmNvbnN0IFZTX0RZTiA9IGAjdmVyc2lvbiAzMDAgZXNcclxubGF5b3V0KGxvY2F0aW9uPTApIGluIHZlYzMgcDsgbGF5b3V0KGxvY2F0aW9uPTEpIGluIHZlYzQgbjsgbGF5b3V0KGxvY2F0aW9uPTIpIGluIHZlYzQgYztcclxubGF5b3V0KGxvY2F0aW9uPTQpIGluIHZlYzQgcjA7IGxheW91dChsb2NhdGlvbj01KSBpbiB2ZWM0IHIxOyBsYXlvdXQobG9jYXRpb249NikgaW4gdmVjNCByMjsgbGF5b3V0KGxvY2F0aW9uPTcpIGluIHZlYzQgcTtcclxudW5pZm9ybSBtYXQ0IFZQOyB1bmlmb3JtIHZlYzMgQywgUzsgdW5pZm9ybSB2ZWMzIFBBWzE4XTtcclxub3V0IHZlYzMgQSwgTiwgVywgRDsgZmxhdCBvdXQgdmVjMiBNO1xyXG52ZWMzIGN1YmUoaW50IGksIHZlYzMgbiwgdmVjMyB3KXsgcmV0dXJuIChuLng+MC4gPyBQQVtpXSA6IFBBW2krMV0pKncueCArIChuLnk+MC4gPyBQQVtpKzJdIDogUEFbaSszXSkqdy55ICsgKG4uej4wLiA/IFBBW2krNF0gOiBQQVtpKzVdKSp3Lno7IH1cclxudm9pZCBtYWluKCl7XHJcbiAgdmVjNCBsID0gdmVjNChwKlMgKyBDLCAxLik7IFcgPSB2ZWMzKGRvdChyMCxsKSwgZG90KHIxLGwpLCBkb3QocjIsbCkpO1xyXG4gIHZlYzMgcyA9IHZlYzMoZG90KHZlYzMocjAueCxyMS54LHIyLngpLCB2ZWMzKHIwLngscjEueCxyMi54KSksIGRvdCh2ZWMzKHIwLnkscjEueSxyMi55KSwgdmVjMyhyMC55LHIxLnkscjIueSkpLCBkb3QodmVjMyhyMC56LHIxLnoscjIueiksIHZlYzMocjAueixyMS56LHIyLnopKSk7XHJcbiAgdmVjMyBlID0gbi54eXovbWF4KHMsIHZlYzMoMWUtOCkpOyBOID0gbm9ybWFsaXplKHZlYzMoZG90KHIwLnh5eixlKSwgZG90KHIxLnh5eixlKSwgZG90KHIyLnh5eixlKSkpO1xyXG4gIHZlYzMgdyA9IE4qTjsgZmxvYXQgeCA9IGNsYW1wKFcueC8zLjIsIC0xLiwgMS4pOyBpbnQgaiA9IHggPCAwLiA/IDAgOiA2OyBmbG9hdCBmID0geCA8IDAuID8geCArIDEuIDogeDtcclxuICBBID0gbWl4KGN1YmUoaiwgTiwgdyksIGN1YmUoais2LCBOLCB3KSwgZikqYy5hKmMuYTsgRCA9IHBvdyhjLnJnYiwgdmVjMygyLjIpKSpxLnJnYjsgTSA9IHZlYzIobi53KjEyNy4sIHEuYSk7IGdsX1Bvc2l0aW9uID0gVlAqdmVjNChXLDEuKTtcclxufWA7XHJcbmNvbnN0IEZTX0RZTiA9IGAjdmVyc2lvbiAzMDAgZXNcclxucHJlY2lzaW9uIGhpZ2hwIGZsb2F0OyBpbiB2ZWMzIEEsIE4sIFcsIEQ7IGZsYXQgaW4gdmVjMiBNOyBvdXQgdmVjNCBvOyB1bmlmb3JtIHZlYzMgRTtcclxuJHtUT05FfVxyXG52b2lkIG1haW4oKXtcclxuICB2ZWMzIEwgPSBBLCBuID0gbm9ybWFsaXplKE4pLCB2ID0gbm9ybWFsaXplKEUgLSBXKSwgYyA9IEQqTCwgaCA9IG5vcm1hbGl6ZSh2ICsgbm9ybWFsaXplKHZlYzMoLS42LC44LC4xKSkpOyBmbG9hdCBnID0gcG93KDEuIC0gbWF4KGRvdChuLCB2KSwgMC4pLCAzLik7XHJcbiAgYyArPSAocG93KG1heChkb3QobiwgaCksIDAuKSwgNTAuKSooTS54ID4gLjUgJiYgTS54IDwgMS41ID8gLjUgOiAuMSkgKyBnKi4xNCkqTDtcclxuICBpZiAoTS54ID4gMS41KSBjID0gRCoxLjM7IGMgKz0gRCpNLnk7IG8gPSB2ZWM0KHRvbmUoYyksIDEuKTtcclxufWA7XHJcbmNvbnN0IFZTX0ZYID0gYCN2ZXJzaW9uIDMwMCBlc1xyXG5sYXlvdXQobG9jYXRpb249MCkgaW4gdmVjMiBwOyBsYXlvdXQobG9jYXRpb249NCkgaW4gdmVjNCByMDsgbGF5b3V0KGxvY2F0aW9uPTUpIGluIHZlYzQgcjE7IGxheW91dChsb2NhdGlvbj02KSBpbiB2ZWM0IHIyOyBsYXlvdXQobG9jYXRpb249NykgaW4gdmVjNCBxOyBsYXlvdXQobG9jYXRpb249OCkgaW4gdmVjNCBrO1xyXG51bmlmb3JtIG1hdDQgVlA7IG91dCB2ZWMyIHU7IGZsYXQgb3V0IHZlYzQgYywgejsgdm9pZCBtYWluKCl7IHUgPSBwOyBjID0gcTsgeiA9IGs7IHZlYzQgbCA9IHZlYzQocCwgMC4sIDEuKTsgZ2xfUG9zaXRpb24gPSBWUCp2ZWM0KGRvdChyMCxsKSwgZG90KHIxLGwpLCBkb3QocjIsbCksIDEuKTsgfWA7XHJcbmNvbnN0IEZTX0ZYID0gYCN2ZXJzaW9uIDMwMCBlc1xyXG5wcmVjaXNpb24gaGlnaHAgZmxvYXQ7IGluIHZlYzIgdTsgZmxhdCBpbiB2ZWM0IGMsIHo7IG91dCB2ZWM0IG87XHJcbnZvaWQgbWFpbigpeyBmbG9hdCBhOyBmbG9hdCByID0gbGVuZ3RoKHUpO1xyXG4gIGlmICh6LnggPCAuNSkgeyBhID0gMS4gLSBzbW9vdGhzdGVwKHoueSwgMS4sIHIpOyBhICo9IGE7IH1cclxuICBlbHNlIGlmICh6LnggPCAxLjUpIHsgZmxvYXQgdiA9IHUueSouNSArIC41LCB3ID0gbWl4KDEuLCB6LnksIHYpOyBhID0gKDEuIC0gc21vb3Roc3RlcCguMzUsIDEuLCBhYnModS54KS93KSkqcG93KHYsIHoueik7IH1cclxuICBlbHNlIGlmICh6LnggPCAyLjUpIHsgYSA9IHNtb290aHN0ZXAoei55IC0gei56LCB6LnksIHIpKigxLiAtIHNtb290aHN0ZXAoei55LCB6LnkgKyB6LnosIHIpKTsgfVxyXG4gIGVsc2UgeyB2ZWMyIHEgPSBzbW9vdGhzdGVwKHZlYzIoMS4pLCB2ZWMyKDEuKSAtIHoueXosIGFicyh1KSk7IGEgPSBxLngqcS55OyB9XHJcbiAgYSAqPSB6Lnc7IG8gPSB2ZWM0KGMucmdiKmEsIGMuYSphKTsgfWA7XHJcblxyXG5hc3luYyBmdW5jdGlvbiB1bnBhY2sodXJsKSB7XHJcbiAgY29uc3QgciA9IGF3YWl0IGZldGNoKHVybCk7IGlmICghci5vaykgdGhyb3cgbmV3IEVycm9yKHVybCArICcgJyArIHIuc3RhdHVzKTtcclxuICBjb25zdCBiID0gYXdhaXQgbmV3IFJlc3BvbnNlKHIuYm9keS5waXBlVGhyb3VnaChuZXcgRGVjb21wcmVzc2lvblN0cmVhbSgnZ3ppcCcpKSkuYXJyYXlCdWZmZXIoKTtcclxuICBjb25zdCB1ID0gbmV3IFVpbnQ4QXJyYXkoYiksIG4gPSBuZXcgRGF0YVZpZXcoYikuZ2V0VWludDMyKDAsIHRydWUpLCBoID0gSlNPTi5wYXJzZShuZXcgVGV4dERlY29kZXIoKS5kZWNvZGUodS5zdWJhcnJheSg0LCA0ICsgbikpKTsgbGV0IGF0ID0gNCArIG47XHJcbiAgY29uc3QgdGFrZSA9IChrKSA9PiB1LnN1YmFycmF5KGF0LCAoYXQgKz0gaykpO1xyXG4gIGNvbnN0IHAxNiA9IChrLCBvdXQsIG9mZiwgc3QpID0+IHsgY29uc3QgbG8gPSB0YWtlKGspLCBoaSA9IHRha2Uoayk7IGxldCBwID0gMDsgZm9yIChsZXQgaSA9IDA7IGkgPCBrOyBpKyspIHsgY29uc3QgeiA9IGxvW2ldIHwgKGhpW2ldIDw8IDgpOyBwICs9IHogJiAxID8gLSgoeiArIDEpID4+IDEpIDogeiA+PiAxOyBvdXRbb2ZmICsgaSAqIHN0XSA9IHA7IH0gfTtcclxuICBjb25zdCBwOCA9IChrLCBvdXQsIG9mZiwgc3QsIGFkZCkgPT4geyBjb25zdCBzID0gdGFrZShrKTsgbGV0IHAgPSAwOyBmb3IgKGxldCBpID0gMDsgaSA8IGs7IGkrKykgeyBwID0gKHAgKyBzW2ldKSAmIDI1NTsgb3V0W29mZiArIGkgKiBzdF0gPSBhZGQgPT09IHVuZGVmaW5lZCA/IHAgOiBwICsgb3V0W2FkZCArIGkgKiBzdF07IH0gfTtcclxuICBjb25zdCB2ID0gaC52LCBidWYgPSBuZXcgQXJyYXlCdWZmZXIodiAqIDIwKSwgczE2ID0gbmV3IEludDE2QXJyYXkoYnVmKSwgYjggPSBuZXcgVWludDhBcnJheShidWYpO1xyXG4gIGZvciAobGV0IGEgPSAwOyBhIDwgMzsgYSsrKSBwMTYodiwgczE2LCBhLCAxMCk7XHJcbiAgZm9yIChsZXQgYSA9IDA7IGEgPCA0OyBhKyspIHA4KHYsIGI4LCA4ICsgYSwgMjApO1xyXG4gIGZvciAoY29uc3QgbyBvZiBoLnRhYmxlID8gWzEyXSA6IFsxMiwgMTZdKSB7IHA4KHYsIGI4LCBvICsgMSwgMjApOyBwOCh2LCBiOCwgbywgMjAsIG8gKyAxKTsgcDgodiwgYjgsIG8gKyAyLCAyMCwgbyArIDEpOyB9XHJcbiAgaWYgKGgudGFibGUpIHA4KHYsIGI4LCAxNSwgMjApO1xyXG4gIGNvbnN0IEkgPSBuZXcgVWludDE2QXJyYXkoaC5pICsgaC5nKTsgcDE2KGguaSArIGguZywgSSwgMCwgMSk7XHJcbiAgcmV0dXJuIHsgaCwgYnVmLCBJIH07XHJcbn1cclxuXHJcblxyXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlRW5naW5lKGNhbnZhcywgZm9yY2UpIHtcclxuICBjb25zdCBnbCA9IGNhbnZhcy5nZXRDb250ZXh0KCd3ZWJnbDInLCB7IGFudGlhbGlhczogdHJ1ZSwgYWxwaGE6IHRydWUsIHByZW11bHRpcGxpZWRBbHBoYTogdHJ1ZSwgc3RlbmNpbDogZmFsc2UsIHBvd2VyUHJlZmVyZW5jZTogJ2RlZmF1bHQnLCBmYWlsSWZNYWpvclBlcmZvcm1hbmNlQ2F2ZWF0OiAhZm9yY2UgfSk7XHJcbiAgaWYgKCFnbCkgcmV0dXJuIG51bGw7IGdsLmNsZWFyQ29sb3IoMCwgMCwgMCwgMCk7XHJcbiAgY29uc3QgcHJvZyA9ICh2cywgZnMpID0+IHtcclxuICAgIGNvbnN0IHAgPSBnbC5jcmVhdGVQcm9ncmFtKCk7IGZvciAoY29uc3QgW3QsIHNdIG9mIFtbZ2wuVkVSVEVYX1NIQURFUiwgdnNdLCBbZ2wuRlJBR01FTlRfU0hBREVSLCBmc11dKSB7IGNvbnN0IGggPSBnbC5jcmVhdGVTaGFkZXIodCk7IGdsLnNoYWRlclNvdXJjZShoLCBzKTsgZ2wuY29tcGlsZVNoYWRlcihoKTsgZ2wuYXR0YWNoU2hhZGVyKHAsIGgpOyBpZiAoIWdsLmdldFNoYWRlclBhcmFtZXRlcihoLCBnbC5DT01QSUxFX1NUQVRVUykgJiYgIWdsLmlzQ29udGV4dExvc3QoKSkgdGhyb3cgbmV3IEVycm9yKGdsLmdldFNoYWRlckluZm9Mb2coaCkpOyB9XHJcbiAgICBnbC5saW5rUHJvZ3JhbShwKTsgaWYgKCFnbC5nZXRQcm9ncmFtUGFyYW1ldGVyKHAsIGdsLkxJTktfU1RBVFVTKSAmJiAhZ2wuaXNDb250ZXh0TG9zdCgpKSB0aHJvdyBuZXcgRXJyb3IoZ2wuZ2V0UHJvZ3JhbUluZm9Mb2cocCkpO1xyXG4gICAgY29uc3QgdSA9IHt9OyBmb3IgKGxldCBpID0gMCwgbiA9IGdsLmdldFByb2dyYW1QYXJhbWV0ZXIocCwgZ2wuQUNUSVZFX1VOSUZPUk1TKTsgaSA8IG47IGkrKykgeyBjb25zdCBrID0gZ2wuZ2V0QWN0aXZlVW5pZm9ybShwLCBpKS5uYW1lLnJlcGxhY2UoJ1swXScsICcnKTsgdVtrXSA9IGdsLmdldFVuaWZvcm1Mb2NhdGlvbihwLCBrKTsgfSByZXR1cm4geyBwLCB1IH07XHJcbiAgfTtcclxuICBjb25zdCBQUyA9IHByb2coVlNfTEFORCwgRlNfTEFORCksIFBEID0gcHJvZyhWU19EWU4sIEZTX0RZTiksIFBYID0gcHJvZyhWU19GWCwgRlNfRlgpLCBhbmlzbyA9IGdsLmdldEV4dGVuc2lvbignRVhUX3RleHR1cmVfZmlsdGVyX2FuaXNvdHJvcGljJyk7XHJcbiAgY29uc3QgbWVzaCA9ICh7IGgsIGJ1ZiwgSSB9KSA9PiB7XHJcbiAgICBjb25zdCB2YW8gPSBnbC5jcmVhdGVWZXJ0ZXhBcnJheSgpLCBidWZzID0gW2dsLmNyZWF0ZUJ1ZmZlcigpLCBnbC5jcmVhdGVCdWZmZXIoKV07IGdsLmJpbmRWZXJ0ZXhBcnJheSh2YW8pOyBnbC5iaW5kQnVmZmVyKGdsLkFSUkFZX0JVRkZFUiwgYnVmc1swXSk7IGdsLmJ1ZmZlckRhdGEoZ2wuQVJSQVlfQlVGRkVSLCBidWYsIGdsLlNUQVRJQ19EUkFXKTtcclxuICAgIGdsLmVuYWJsZVZlcnRleEF0dHJpYkFycmF5KDApOyBnbC52ZXJ0ZXhBdHRyaWJQb2ludGVyKDAsIDMsIGdsLlNIT1JULCB0cnVlLCAyMCwgMCk7IGdsLmVuYWJsZVZlcnRleEF0dHJpYkFycmF5KDEpOyBnbC52ZXJ0ZXhBdHRyaWJQb2ludGVyKDEsIDQsIGdsLkJZVEUsIHRydWUsIDIwLCA4KTtcclxuICAgIGdsLmVuYWJsZVZlcnRleEF0dHJpYkFycmF5KDIpOyBnbC52ZXJ0ZXhBdHRyaWJQb2ludGVyKDIsIGgudGFibGUgPyA0IDogMywgZ2wuVU5TSUdORURfQllURSwgdHJ1ZSwgMjAsIDEyKTtcclxuICAgIGlmICghaC50YWJsZSkgeyBnbC5lbmFibGVWZXJ0ZXhBdHRyaWJBcnJheSgzKTsgZ2wudmVydGV4QXR0cmliUG9pbnRlcigzLCAzLCBnbC5VTlNJR05FRF9CWVRFLCB0cnVlLCAyMCwgMTYpOyB9XHJcbiAgICBnbC5iaW5kQnVmZmVyKGdsLkVMRU1FTlRfQVJSQVlfQlVGRkVSLCBidWZzWzFdKTsgZ2wuYnVmZmVyRGF0YShnbC5FTEVNRU5UX0FSUkFZX0JVRkZFUiwgSSwgZ2wuU1RBVElDX0RSQVcpOyBnbC5iaW5kVmVydGV4QXJyYXkobnVsbCk7IHJldHVybiB7IHZhbywgaCwgYnVmcyB9O1xyXG4gIH07XHJcbiAgY29uc3QgcGljdHVyZSA9IGFzeW5jICh1cmwpID0+IHtcclxuICAgIGNvbnN0IHIgPSBhd2FpdCBmZXRjaCh1cmwpOyBpZiAoIXIub2spIHRocm93IG5ldyBFcnJvcih1cmwgKyAnICcgKyByLnN0YXR1cyk7IGNvbnN0IGIgPSBhd2FpdCBjcmVhdGVJbWFnZUJpdG1hcChhd2FpdCByLmJsb2IoKSwgeyBjb2xvclNwYWNlQ29udmVyc2lvbjogJ25vbmUnLCBwcmVtdWx0aXBseUFscGhhOiAnbm9uZScgfSksIHQgPSBnbC5jcmVhdGVUZXh0dXJlKCk7XHJcbiAgICBnbC5iaW5kVGV4dHVyZShnbC5URVhUVVJFXzJELCB0KTsgZ2wudGV4SW1hZ2UyRChnbC5URVhUVVJFXzJELCAwLCBnbC5SR0JBLCBnbC5SR0JBLCBnbC5VTlNJR05FRF9CWVRFLCBiKTsgZ2wuZ2VuZXJhdGVNaXBtYXAoZ2wuVEVYVFVSRV8yRCk7IGdsLnRleFBhcmFtZXRlcmkoZ2wuVEVYVFVSRV8yRCwgZ2wuVEVYVFVSRV9NSU5fRklMVEVSLCBnbC5MSU5FQVJfTUlQTUFQX0xJTkVBUik7IGdsLnRleFBhcmFtZXRlcmkoZ2wuVEVYVFVSRV8yRCwgZ2wuVEVYVFVSRV9XUkFQX1MsIGdsLkNMQU1QX1RPX0VER0UpOyBnbC50ZXhQYXJhbWV0ZXJpKGdsLlRFWFRVUkVfMkQsIGdsLlRFWFRVUkVfV1JBUF9ULCBnbC5DTEFNUF9UT19FREdFKTtcclxuICAgIGlmIChhbmlzbykgZ2wudGV4UGFyYW1ldGVyZihnbC5URVhUVVJFXzJELCBhbmlzby5URVhUVVJFX01BWF9BTklTT1RST1BZX0VYVCwgNCk7IGIuY2xvc2UoKTsgcmV0dXJuIHQ7XHJcbiAgfTtcclxuICBjb25zdCByb29tcyA9IHt9OyBsZXQgcGFydHMgPSBudWxsOyBjb25zdCBpbnN0ID0gZ2wuY3JlYXRlQnVmZmVyKCksIHF1YWRWYW8gPSBnbC5jcmVhdGVWZXJ0ZXhBcnJheSgpO1xyXG4gIGdsLmJpbmRWZXJ0ZXhBcnJheShxdWFkVmFvKTsgZ2wuYmluZEJ1ZmZlcihnbC5BUlJBWV9CVUZGRVIsIGdsLmNyZWF0ZUJ1ZmZlcigpKTsgZ2wuYnVmZmVyRGF0YShnbC5BUlJBWV9CVUZGRVIsIG5ldyBGbG9hdDMyQXJyYXkoWy0xLCAtMSwgMSwgLTEsIC0xLCAxLCAxLCAxXSksIGdsLlNUQVRJQ19EUkFXKTsgZ2wuZW5hYmxlVmVydGV4QXR0cmliQXJyYXkoMCk7IGdsLnZlcnRleEF0dHJpYlBvaW50ZXIoMCwgMiwgZ2wuRkxPQVQsIGZhbHNlLCAwLCAwKTsgZm9yIChsZXQgaSA9IDQ7IGkgPCA5OyBpKyspIHsgZ2wuZW5hYmxlVmVydGV4QXR0cmliQXJyYXkoaSk7IGdsLnZlcnRleEF0dHJpYkRpdmlzb3IoaSwgMSk7IH0gZ2wuYmluZFZlcnRleEFycmF5KG51bGwpO1xyXG4gIGxldCBWUCA9IG5ldyBGbG9hdDMyQXJyYXkoMTYpLCBleWUgPSBbMCwgMCwgMV07IGNvbnN0IGJhdGNoID0gbmV3IE1hcCgpLCBmeCA9IHsgZDogbmV3IEZsb2F0MzJBcnJheSgyMCAqIDI1NiksIG46IDAgfTtcclxuICBjb25zdCBidWNrZXQgPSAoaykgPT4geyBsZXQgYiA9IGJhdGNoLmdldChrKTsgaWYgKCFiKSBiYXRjaC5zZXQoaywgKGIgPSB7IGQ6IG5ldyBGbG9hdDMyQXJyYXkoMTYgKiAzMiksIG46IDAgfSkpOyByZXR1cm4gYjsgfTtcclxuICBjb25zdCBFID0ge1xyXG4gICAgZ2wsIHJvb21zLCBnZXQgdnAoKSB7IHJldHVybiBWUDsgfSwgc3RhdHM6IHsgZHJhd3M6IDAsIHRyaXM6IDAgfSxcclxuICAgIGFzeW5jIHJvb20oaWQsIGJhc2UsIHYgPSAnJykgeyBjb25zdCBbZCwgbG0sIGxuXSA9IGF3YWl0IFByb21pc2UuYWxsKFt1bnBhY2soYCR7YmFzZX0ke2lkfS5iaW4ke3Z9YCksIHBpY3R1cmUoYCR7YmFzZX0ke2lkfS53ZWJwJHt2fWApLCBwaWN0dXJlKGAke2Jhc2V9JHtpZH0tZGF5LndlYnAke3Z9YCldKSwgbSA9IG1lc2goZCksIHAgPSBkLmgucHJvYmVzLCBvbiA9IFtdLCBvZmYgPSBbXTsgZm9yIChsZXQgaSA9IDA7IGkgPCBwLmxlbmd0aDsgaSArPSA2KSB7IG9uLnB1c2gocFtpXSwgcFtpICsgMV0sIHBbaSArIDJdKTsgb2ZmLnB1c2gocFtpICsgM10sIHBbaSArIDRdLCBwW2kgKyA1XSk7IH0gcm9vbXNbaWRdID0geyAuLi5tLCBsbSwgbG4sIGRyb3AoKSB7IGZvciAoY29uc3QgYiBvZiBtLmJ1ZnMpIGdsLmRlbGV0ZUJ1ZmZlcihiKTsgZ2wuZGVsZXRlVmVydGV4QXJyYXkobS52YW8pOyBnbC5kZWxldGVUZXh0dXJlKGxtKTsgZ2wuZGVsZXRlVGV4dHVyZShsbik7IGRlbGV0ZSByb29tc1tpZF07IH0sIG9uOiBuZXcgRmxvYXQzMkFycmF5KG9uKSwgb2ZmOiBuZXcgRmxvYXQzMkFycmF5KG9mZikgfTsgfSxcclxuICAgIGFzeW5jIHBhcnRzKHVybCkgeyBwYXJ0cyA9IG1lc2goYXdhaXQgdW5wYWNrKHVybCkpOyBnbC5iaW5kVmVydGV4QXJyYXkocGFydHMudmFvKTsgZ2wuYmluZEJ1ZmZlcihnbC5BUlJBWV9CVUZGRVIsIGluc3QpOyBmb3IgKGxldCBpID0gNDsgaSA8IDg7IGkrKykgeyBnbC5lbmFibGVWZXJ0ZXhBdHRyaWJBcnJheShpKTsgZ2wudmVydGV4QXR0cmliRGl2aXNvcihpLCAxKTsgfSBnbC5iaW5kVmVydGV4QXJyYXkobnVsbCk7IH0sXHJcbiAgICBnZXQgcmVhZHkoKSB7IHJldHVybiAhIXBhcnRzOyB9LFxyXG4gICAgc2l6ZSh3LCBoKSB7IGlmIChjYW52YXMud2lkdGggIT09IHcgfHwgY2FudmFzLmhlaWdodCAhPT0gaCkgeyBjYW52YXMud2lkdGggPSB3OyBjYW52YXMuaGVpZ2h0ID0gaDsgfSB9LFxyXG4gICAgLy8gdGhlIGNhbWVyYSBmaXJzdCwgc28gY2FsbGVycyBjYW4gcHJvamVjdCB3aXRoIEUudnAgYmVmb3JlIGFueXRoaW5nIGlzIGRyYXduXHJcbiAgICBhaW0oY2FtKSB7IGV5ZSA9IGNhbS5leWU7IFZQID0gdmlld1Byb2ooY2FtLmV5ZSwgY2FtLmF0LCBjYW0uZm92LCBjYW52YXMud2lkdGggLyBjYW52YXMuaGVpZ2h0LCBjYW0uc3gsIGNhbS5zeSk7IH0sXHJcbiAgICBiZWdpbigpIHsgRS5zdGF0cy5kcmF3cyA9IEUuc3RhdHMudHJpcyA9IDA7IGdsLnZpZXdwb3J0KDAsIDAsIGNhbnZhcy53aWR0aCwgY2FudmFzLmhlaWdodCk7IGdsLmVuYWJsZShnbC5ERVBUSF9URVNUKTsgZ2wuZW5hYmxlKGdsLkNVTExfRkFDRSk7IGdsLmRpc2FibGUoZ2wuQkxFTkQpOyBnbC5kZXB0aE1hc2sodHJ1ZSk7IGdsLmNsZWFyKGdsLkNPTE9SX0JVRkZFUl9CSVQgfCBnbC5ERVBUSF9CVUZGRVJfQklUKTsgfSxcclxuICAgIC8vIHcgPSB7IHJvbGw6IFs0XSwgZnJvbnQsIHdhbGtlZCwgaW5rIH1cclxuICAgIGxhbmQoaWQsIHosIHcsIHNpemUpIHtcclxuICAgICAgY29uc3QgciA9IHJvb21zW2lkXTsgaWYgKCFyKSByZXR1cm47IGNvbnN0IHsgdSwgcCB9ID0gUFMsIGggPSByLmg7IGdsLnVzZVByb2dyYW0ocCk7IGdsLnVuaWZvcm1NYXRyaXg0ZnYodS5WUCwgZmFsc2UsIFZQKTsgZ2wudW5pZm9ybTNmdih1LkMsIGguYyk7IGdsLnVuaWZvcm0zZnYodS5TLCBoLnMpOyBnbC51bmlmb3JtMWYodS5aLCB6KTsgZ2wudW5pZm9ybTRmdih1LlIsIHcucm9sbCk7IGdsLnVuaWZvcm0xZih1LkYsIHcuZnJvbnQpOyBnbC51bmlmb3JtMWYodS5LLCB3LndhbGtlZCk7IGdsLnVuaWZvcm0yZnYodS5ELCBzaXplKTsgZ2wudW5pZm9ybTNmdih1LklOSywgdy5pbmspO1xyXG4gICAgICBnbC5hY3RpdmVUZXh0dXJlKGdsLlRFWFRVUkUwKTsgZ2wuYmluZFRleHR1cmUoZ2wuVEVYVFVSRV8yRCwgci5sbSk7IGdsLnVuaWZvcm0xaSh1LkxNLCAwKTsgZ2wuYWN0aXZlVGV4dHVyZShnbC5URVhUVVJFMSk7IGdsLmJpbmRUZXh0dXJlKGdsLlRFWFRVUkVfMkQsIHIubG4pOyBnbC51bmlmb3JtMWkodS5MTiwgMSk7XHJcbiAgICAgIGdsLmJpbmRWZXJ0ZXhBcnJheShyLnZhbyk7IGdsLmRyYXdFbGVtZW50cyhnbC5UUklBTkdMRVMsIGguaSwgZ2wuVU5TSUdORURfU0hPUlQsIDApOyBFLnN0YXRzLmRyYXdzKys7IEUuc3RhdHMudHJpcyArPSBoLmkgLyAzO1xyXG4gICAgfSxcclxuICAgIHB1dChwYXJ0LCBtLCBjID0gWzEsIDEsIDFdLCBnbG93ID0gMCkgeyBjb25zdCBiID0gYnVja2V0KHBhcnQpOyBpZiAoYi5uICogMTYgPT09IGIuZC5sZW5ndGgpIHsgY29uc3QgZCA9IG5ldyBGbG9hdDMyQXJyYXkoYi5kLmxlbmd0aCAqIDIpOyBkLnNldChiLmQpOyBiLmQgPSBkOyB9IGNvbnN0IG8gPSBiLm4rKyAqIDE2LCBkID0gYi5kOyBmb3IgKGxldCBpID0gMDsgaSA8IDEyOyBpKyspIGRbbyArIGldID0gbVtpXTsgZFtvICsgMTJdID0gY1swXTsgZFtvICsgMTNdID0gY1sxXTsgZFtvICsgMTRdID0gY1syXTsgZFtvICsgMTVdID0gZ2xvdzsgfSxcclxuICAgIC8vIGRyYXcgZXZlcnl0aGluZyBwdXQoKSBzaW5jZSB0aGUgbGFzdCBmbHVzaCwgbGl0IGJ5IHRoZSBwcm9iZXMgb2Ygb25lIHBhbmVsIChkYXkgPSBwbGFpbiBkYXlsaWdodClcclxuICAgIGZsdXNoKGlkLCBkYXkpIHtcclxuICAgICAgY29uc3QgciA9IHJvb21zW2lkXSA/PyBPYmplY3QudmFsdWVzKHJvb21zKVswXTsgaWYgKCFwYXJ0cyB8fCAhcikgeyBmb3IgKGNvbnN0IGIgb2YgYmF0Y2gudmFsdWVzKCkpIGIubiA9IDA7IHJldHVybjsgfSBjb25zdCB7IHUgfSA9IFBELCBoID0gcGFydHMuaDtcclxuICAgICAgZ2wudXNlUHJvZ3JhbShQRC5wKTsgZ2wudW5pZm9ybU1hdHJpeDRmdih1LlZQLCBmYWxzZSwgVlApOyBnbC51bmlmb3JtM2Z2KHUuQywgaC5jKTsgZ2wudW5pZm9ybTNmdih1LlMsIGgucyk7IGdsLnVuaWZvcm0zZnYodS5QQSwgZGF5ID8gci5vZmYgOiByLm9uKTsgZ2wudW5pZm9ybTNmdih1LkUsIGV5ZSk7IGdsLmJpbmRWZXJ0ZXhBcnJheShwYXJ0cy52YW8pOyBnbC5iaW5kQnVmZmVyKGdsLkFSUkFZX0JVRkZFUiwgaW5zdCk7XHJcbiAgICAgIGZvciAoY29uc3QgW25hbWUsIGJdIG9mIGJhdGNoKSB7XHJcbiAgICAgICAgaWYgKCFiLm4pIGNvbnRpbnVlOyBjb25zdCB0ID0gaC50YWJsZVtuYW1lXTsgaWYgKCF0KSB7IGNvbnNvbGUud2Fybignbm8gcGFydCcsIG5hbWUpOyBiLm4gPSAwOyBjb250aW51ZTsgfVxyXG4gICAgICAgIGdsLmJ1ZmZlckRhdGEoZ2wuQVJSQVlfQlVGRkVSLCBiLmQuc3ViYXJyYXkoMCwgYi5uICogMTYpLCBnbC5TVFJFQU1fRFJBVyk7IGZvciAobGV0IGkgPSAwOyBpIDwgNDsgaSsrKSBnbC52ZXJ0ZXhBdHRyaWJQb2ludGVyKDQgKyBpLCA0LCBnbC5GTE9BVCwgZmFsc2UsIDY0LCBpICogMTYpO1xyXG4gICAgICAgIGdsLmRyYXdFbGVtZW50c0luc3RhbmNlZChnbC5UUklBTkdMRVMsIHRbMV0sIGdsLlVOU0lHTkVEX1NIT1JULCB0WzBdICogMiwgYi5uKTsgRS5zdGF0cy5kcmF3cysrOyBFLnN0YXRzLnRyaXMgKz0gKHRbMV0gLyAzKSAqIGIubjsgYi5uID0gMDtcclxuICAgICAgfVxyXG4gICAgfSxcclxuICAgIC8vIHNvZnQgc2hhZG93cyAoa2luZCAwKSwgbGlnaHQgY29uZXMgKDEpLCByaW5ncyAoMiksIHNvZnQgYm94ZXMgKDMpLiBhID0gMSBjb3ZlcnMsIGEgPSAwIGFkZHMgbGlnaHRcclxuICAgIGdsb3cobSwgcmdiLCBhLCBraW5kLCBwMSwgcDIsIHN0cmVuZ3RoKSB7IGlmIChmeC5uID09PSAyNTYpIHJldHVybjsgY29uc3QgbyA9IGZ4Lm4rKyAqIDIwLCBkID0gZnguZDsgZm9yIChsZXQgaSA9IDA7IGkgPCAxMjsgaSsrKSBkW28gKyBpXSA9IG1baV07IGRbbyArIDEyXSA9IHJnYlswXTsgZFtvICsgMTNdID0gcmdiWzFdOyBkW28gKyAxNF0gPSByZ2JbMl07IGRbbyArIDE1XSA9IGE7IGRbbyArIDE2XSA9IGtpbmQ7IGRbbyArIDE3XSA9IHAxOyBkW28gKyAxOF0gPSBwMjsgZFtvICsgMTldID0gc3RyZW5ndGg7IH0sXHJcbiAgICBmbHVzaEZ4KCkge1xyXG4gICAgICBpZiAoIWZ4Lm4pIHJldHVybjsgZ2wudXNlUHJvZ3JhbShQWC5wKTsgZ2wudW5pZm9ybU1hdHJpeDRmdihQWC51LlZQLCBmYWxzZSwgVlApOyBnbC5iaW5kVmVydGV4QXJyYXkocXVhZFZhbyk7IGdsLmJpbmRCdWZmZXIoZ2wuQVJSQVlfQlVGRkVSLCBpbnN0KTsgZ2wuYnVmZmVyRGF0YShnbC5BUlJBWV9CVUZGRVIsIGZ4LmQuc3ViYXJyYXkoMCwgZngubiAqIDIwKSwgZ2wuU1RSRUFNX0RSQVcpOyBmb3IgKGxldCBpID0gMDsgaSA8IDU7IGkrKykgZ2wudmVydGV4QXR0cmliUG9pbnRlcig0ICsgaSwgNCwgZ2wuRkxPQVQsIGZhbHNlLCA4MCwgaSAqIDE2KTtcclxuICAgICAgZ2wuZW5hYmxlKGdsLkJMRU5EKTsgZ2wuYmxlbmRGdW5jKGdsLk9ORSwgZ2wuT05FX01JTlVTX1NSQ19BTFBIQSk7IGdsLmRlcHRoTWFzayhmYWxzZSk7IGdsLmRpc2FibGUoZ2wuQ1VMTF9GQUNFKTsgZ2wuZHJhd0FycmF5c0luc3RhbmNlZChnbC5UUklBTkdMRV9TVFJJUCwgMCwgNCwgZngubik7IGdsLmVuYWJsZShnbC5DVUxMX0ZBQ0UpOyBnbC5kZXB0aE1hc2sodHJ1ZSk7IGdsLmRpc2FibGUoZ2wuQkxFTkQpOyBFLnN0YXRzLmRyYXdzKys7IGZ4Lm4gPSAwO1xyXG4gICAgfSxcclxuICB9O1xyXG4gIHJldHVybiBFO1xyXG59XHJcbi8vIHRoZSBzYW1lIGN1cnZlIG9uIHRoZSBDUFUsIGZvciB0aGluZ3MgdGhhdCBzdGFuZCBvbiB0aGUgcGFwZXJcclxuZXhwb3J0IGNvbnN0IHJpc2VBdCA9IChSLCB6KSA9PiB7IGNvbnN0IGQgPSBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCAoeiAtIFJbMF0gLSBSWzFdKSAvIFJbMl0pKSwgdSA9IGQgLSAxLCBlID0gTWF0aC5taW4oMSwgTWF0aC5tYXgoMCwgKFJbM10gLSB6KSAvIDMpKTsgcmV0dXJuICgxICsgMi40ICogdSAqIHUgKiB1ICsgMS40ICogdSAqIHUpICogZSAqIGUgKiAoMyAtIDIgKiBlKTsgfTtcclxuIiwgIi8vIFdoZXJlIHRoZSBjYW1lcmEsIHRoZSByb2xsIGFuZCB0aGUgY29sb3VyIGFyZSBmb3IgYW55IHBvaW50IHMgb2YgdGhlIHdhbGsgKDMuNSA9IGhhbGZ3YXkgZnJvbSBjaGFwdGVyIDMgdG8gNCkuXHJcbmltcG9ydCB7IEwsIFcgfSBmcm9tICcuL21hcC5qcyc7XHJcbmltcG9ydCB7IGNsYW1wLCBtaXggfSBmcm9tICcuL21hdGguanMnO1xyXG5leHBvcnQgY29uc3QgRk9WID0gMC40MjtcclxuLy8gdiA9IHsgc3Bhbjogd29ybGQgaGVpZ2h0IGluIHZpZXcsIHN4LCBzeTogbGVucyBzaGlmdCwgcGl0Y2gsIHlhdywgeDogYWltIH1cclxuZXhwb3J0IGZ1bmN0aW9uIGNhbWVyYShzLCB2KSB7XHJcbiAgY29uc3QgeiA9IC0ocyAqIEwgKyAodi56ID8/IDkuNCkpLCBkID0gdi5zcGFuIC8gMiAvIE1hdGgudGFuKEZPViAvIDIpLCBwID0gdi5waXRjaCA/PyAwLjc0LCB5ID0gdi55YXcgPz8gMCwgYXQgPSBbdi54ID8/IDAsIHYueSA/PyAwLjYsIHpdO1xyXG4gIHJldHVybiB7IGF0LCBleWU6IFthdFswXSArIE1hdGguc2luKHkpICogTWF0aC5jb3MocCkgKiBkLCBhdFsxXSArIE1hdGguc2luKHApICogZCwgYXRbMl0gKyBNYXRoLmNvcyh5KSAqIE1hdGguY29zKHApICogZF0sIGZvdjogRk9WLCBzeDogdi5zeCA/PyAwLCBzeTogdi5zeSA/PyAwIH07XHJcbn1cclxuLy8gaG93IG11Y2ggcGFwZXIgaXMgc3RpbGwgcm9sbGVkIHVwLCBhbmQgd2hlcmUgdGhlIHJvbGwgdG91Y2hlcyB0aGUgdGFibGUuIG9wZW46IDAuLjEsIHRoZSBvcGVuaW5nIHNob3RcclxuZXhwb3J0IGNvbnN0IHJvbGwgPSAocywgbiwgb3BlbiA9IDEpID0+IHsgY29uc3QgeiA9IC0ocyAqIEwgKyBMICsgNS40KSwgZW5kID0gLShuICogTCkgKyAyLjUsIHp6ID0gTWF0aC5tYXgoeiwgZW5kKSwgbGVmdCA9IGNsYW1wKCh6eiArIG4gKiBMKSAvIChuICogTCkpOyByZXR1cm4geyB6OiBvcGVuIDwgMSA/IG1peCgxLjIsIHp6LCBvcGVuKSA6IHp6LCByOiAwLjMgKyAwLjU1ICogTWF0aC5zcXJ0KGxlZnQpIH07IH07XHJcbmV4cG9ydCBjb25zdCB3b3JsZCA9IChzLCBuLCB3YWxrZWQsIG9wZW4gPSAxLCBuZWFyID0gMS4zKSA9PiAoeyByb2xsOiBbcm9sbChzLCBuLCBvcGVuKS56LCAwLjcsIDUuNiwgLShzICogTCkgKyBuZWFyXSwgZnJvbnQ6IG9wZW4gPCAxID8gbWl4KDIsIC0ocyAqIEwgKyBMIC0gMC42KSwgY2xhbXAob3BlbiAqIDEuMjUgLSAwLjI1KSkgOiAtKHMgKiBMICsgTCAtIDAuNiksIHdhbGtlZCwgaW5rOiBbMC4xMywgMC4xNywgMC4yOV0gfSk7XHJcbmV4cG9ydCB7IFcsIEwgfTtcclxuIiwgIi8vIFRoZSB0d28gd2Fsa2Vycy4gQmVhbiBib2R5IGFuZCBub29kbGUgbGltYnMgZm9yIEFyeWFuLCBhIHNtYWxsIHRpbiByb2JvdCB0aGF0XHJcbi8vIGdhaW5zIG9uZSBwYXJ0IHBlciBjaGFwdGVyLiBCb3RoIGFyZSBwb3NlZCBldmVyeSBmcmFtZSBmcm9tIGEgZmV3IG51bWJlcnMuXHJcbmltcG9ydCB7IHRycywgbXVsLCBhcHBseSwgcm9kLCBtaXgsIGNsYW1wLCBoZXhMaW4gfSBmcm9tICcuL21hdGguanMnO1xyXG5jb25zdCBJTksgPSBbMC4wNTUsIDAuMDc1LCAwLjJdLCBZRUwgPSBoZXhMaW4oJyNmZmM0MmUnKTtcclxuZXhwb3J0IGNvbnN0IFZFUk1JTElPTiA9IGhleExpbignI2YwNDQyYicpO1xyXG5cclxuLy8gTmFtZWQgcG9zZXM6IGhhbmRzIGFuZCBmZWV0IGluIGJvZHkgc3BhY2UsIHRpbHQgPSBob3cgZmFyIGhlIGxpZXMgb24gaGlzIHNpZGVcclxuY29uc3QgUCA9IHtcclxuICBoYW5nOiB7IHQ6IDEuMTIsIGg6IFtbLTAuOTgsIDAuMzYsIDAuMl0sIFswLjkyLCAwLjUsIDAuMjVdXSwgZjogW1stMC40MiwgLTEuMTIsIDAuMV0sIFswLjM0LCAtMS4yLCAwLjA1XV0gfSxcclxuICB1cDogeyB0OiAwLjA1LCBoOiBbWy0wLjYyLCAxLjEyLCAwLjJdLCBbMC42MiwgMS4xMiwgMC4yXV0sIGY6IFtbLTAuMjQsIC0xLjA4LCAwLjA4XSwgWzAuMjYsIC0xLjAyLCAwLjA1XV0gfSxcclxuICBzbmVhazogeyB0OiAwLjE4LCBoOiBbWy0wLjUsIDAuMiwgMC42Ml0sIFswLjUyLCAwLjI4LCAwLjY2XV0sIGY6IFtbLTAuMzQsIC0xLjAsIDAuMTJdLCBbMC40MiwgLTAuODYsIDAuMV1dIH0sXHJcbiAgcmVhY2g6IHsgdDogMC41NSwgaDogW1stMC44LCAtMC4xLCAwLjJdLCBbMS4wMiwgMC40MiwgMC4zXV0sIGY6IFtbLTAuNSwgLTEuMDIsIDAuMDJdLCBbMC4wMiwgLTEuMTYsIDAuMV1dIH0sXHJcbiAgc2hydWc6IHsgdDogMC4wMiwgaDogW1stMC44NiwgMC4xMiwgMC4zMl0sIFswLjg2LCAwLjEyLCAwLjMyXV0sIGY6IFtbLTAuMjIsIC0xLjEsIDAuMDZdLCBbMC4yMiwgLTEuMSwgMC4wNl1dIH0sXHJcbiAgcGhvbmU6IHsgdDogMC4xMiwgaDogW1stMC42LCAtMC4yNSwgMC4zXSwgWzAuNSwgMC41LCAwLjY2XV0sIGY6IFtbLTAuMjQsIC0xLjA4LCAwLjA1XSwgWzAuMjYsIC0xLjAyLCAwLjA4XV0gfSxcclxuICBwcmVzczogeyB0OiAwLjEsIGg6IFtbLTAuNTUsIC0wLjEsIDAuM10sIFsxLjAsIDAuMywgLTAuMV1dLCBmOiBbWy0wLjIxLCAtMC45OCwgMC4wNF0sIFswLjIxLCAtMC45OCwgMC4wNF1dIH0sXHJcbiAgdGFrZTogeyB0OiAwLjA4LCBoOiBbWy0wLjksIDAuNjYsIDAuMDVdLCBbMC41NSwgLTAuMSwgMC4zXV0sIGY6IFtbLTAuMjEsIC0wLjk4LCAwLjA0XSwgWzAuMjEsIC0wLjk4LCAwLjA0XV0gfSxcclxuICBjYXVnaHQ6IHsgdDogMC4wMiwgaDogW1stMC42OCwgMC43MiwgMC4xNl0sIFswLjY4LCAwLjcyLCAwLjE2XV0sIGY6IFtbLTAuMjQsIC0wLjk4LCAwLjA0XSwgWzAuMjQsIC0wLjk4LCAwLjA0XV0gfSxcclxuICBzdGVlcjogeyB0OiAwLjA0LCBoOiBbWzAuNjIsIDAuNDIsIDAuMzRdLCBbMC45OCwgMC42MiwgLTAuMDJdXSwgZjogW1stMC4yMSwgLTAuOTgsIDAuMDRdLCBbMC4yMSwgLTAuOTgsIDAuMDRdXSB9LFxyXG4gIGhvbGQ6IHsgdDogMCwgaDogW1stMC40MiwgMS4xMiwgMC4yNF0sIFswLjQyLCAxLjEyLCAwLjI0XV0sIGY6IFtbLTAuMjEsIC0wLjk4LCAwLjA0XSwgWzAuMjEsIC0wLjk4LCAwLjA0XV0gfSxcclxuICBjaGVlcjogeyB0OiAwLCBoOiBbWy0wLjYyLCAwLjk1LCAwLjJdLCBbMC42MiwgMC45NSwgMC4yXV0sIGY6IFtbLTAuMjEsIC0wLjk4LCAwLjA0XSwgWzAuMjEsIC0wLjk4LCAwLjA0XV0gfSxcclxuICBzdGFuZDogeyB0OiAwLCBoOiBbWy0wLjYsIC0wLjMsIDAuMl0sIFswLjYsIC0wLjMsIDAuMl1dLCBmOiBbWy0wLjIxLCAtMC45OCwgMC4wNF0sIFswLjIxLCAtMC45OCwgMC4wNF1dIH0sXHJcbn07XHJcbmNvbnN0IEwzID0gKGEsIGIsIGspID0+IFttaXgoYVswXSwgYlswXSwgayksIG1peChhWzFdLCBiWzFdLCBrKSwgbWl4KGFbMl0sIGJbMl0sIGspXTtcclxuZXhwb3J0IGNvbnN0IGJsZW5kID0gKGEsIGIsIGspID0+IHsgYSA9IHR5cGVvZiBhID09PSAnc3RyaW5nJyA/IFBbYV0gOiBhOyBiID0gdHlwZW9mIGIgPT09ICdzdHJpbmcnID8gUFtiXSA6IGI7IHJldHVybiB7IHQ6IG1peChhLnQsIGIudCwgayksIGg6IFtMMyhhLmhbMF0sIGIuaFswXSwgayksIEwzKGEuaFsxXSwgYi5oWzFdLCBrKV0sIGY6IFtMMyhhLmZbMF0sIGIuZlswXSwgayksIEwzKGEuZlsxXSwgYi5mWzFdLCBrKV0gfTsgfTtcclxuXHJcbi8vIHRoZSBzYW1lIHBvc2Ugd2l0aCBib3RoIGZlZXQgb24gdGhlIGZsb29yXHJcbmV4cG9ydCBjb25zdCBncm91bmQgPSAocCwgaykgPT4geyBwID0gdHlwZW9mIHAgPT09ICdzdHJpbmcnID8gUFtwXSA6IHA7IHJldHVybiB7IHQ6IG1peChwLnQsIE1hdGgubWluKHAudCwgMC42KSAqIDAuMTgsIGspLCBoOiBwLmgsIGY6IFtMMyhwLmZbMF0sIFAuc3RhbmQuZlswXSwgayksIEwzKHAuZlsxXSwgUC5zdGFuZC5mWzFdLCBrKV0gfTsgfTtcclxuLy8gb25lIHN0ZXAgb2YgYSB0cm90OiBmZWV0IHN3aW5nLCBoYW5kcyBzd2luZyBhZ2FpbnN0IHRoZW1cclxuZXhwb3J0IGNvbnN0IHN0cmlkZSA9IChwLCBhLCBrKSA9PiB7IGNvbnN0IHMgPSBNYXRoLnNpbihhKSwgYyA9IE1hdGguY29zKGEpLCB1cCA9ICh2KSA9PiBNYXRoLm1heCgwLCB2KSAqIDAuMjQgKiBrOyByZXR1cm4geyB0OiBwLnQsIGg6IFtbcC5oWzBdWzBdLCBwLmhbMF1bMV0sIHAuaFswXVsyXSAtIHMgKiAwLjMgKiBrXSwgW3AuaFsxXVswXSwgcC5oWzFdWzFdLCBwLmhbMV1bMl0gKyBzICogMC4zICoga11dLCBmOiBbW3AuZlswXVswXSwgcC5mWzBdWzFdICsgdXAoYyksIHAuZlswXVsyXSArIHMgKiAwLjQgKiBrXSwgW3AuZlsxXVswXSwgcC5mWzFdWzFdICsgdXAoLWMpLCBwLmZbMV1bMl0gLSBzICogMC40ICoga11dIH07IH07XHJcblxyXG4vLyB0d28tYm9uZSBsaW1iIHRocm91Z2ggYSBzb2Z0IGVsYm93XHJcbmZ1bmN0aW9uIGxpbWIoRSwgTSwgYSwgYiwgbGVuLCBiZW5kLCByLCBjLCBlbmRQYXJ0LCBlbmRSb3QpIHtcclxuICBjb25zdCBkeCA9IGJbMF0gLSBhWzBdLCBkeSA9IGJbMV0gLSBhWzFdLCBkeiA9IGJbMl0gLSBhWzJdLCBkID0gTWF0aC5oeXBvdChkeCwgZHksIGR6KSB8fCAxZS01LCBxID0gTWF0aC5taW4oZCwgbGVuICogMC45OTkpLCBrID0gcSAvIGQ7XHJcbiAgY29uc3QgZSA9IFthWzBdICsgZHggKiBrLCBhWzFdICsgZHkgKiBrLCBhWzJdICsgZHogKiBrXSwgcyA9IE1hdGguc3FydChNYXRoLm1heCgwLCAobGVuICogbGVuIC0gcSAqIHEpIC8gNCkpICogMC45O1xyXG4gIGNvbnN0IG0gPSBbKGFbMF0gKyBlWzBdKSAvIDIgKyBiZW5kWzBdICogcywgKGFbMV0gKyBlWzFdKSAvIDIgKyBiZW5kWzFdICogcywgKGFbMl0gKyBlWzJdKSAvIDIgKyBiZW5kWzJdICogc107XHJcbiAgRS5wdXQoJ3JvZCcsIG11bChNLCByb2QoYSwgbSwgcikpLCBjKTsgRS5wdXQoJ3JvZCcsIG11bChNLCByb2QobSwgZSwgciAqIDAuOTQpKSwgYyk7IEUucHV0KCdiYWxsJywgbXVsKE0sIHRycyhtWzBdLCBtWzFdLCBtWzJdLCAwLCAwLCAwLCByKSksIGMpO1xyXG4gIEUucHV0KGVuZFBhcnQsIG11bChNLCB0cnMoZVswXSwgZVsxXSwgZVsyXSwgLi4uZW5kUm90KSkpO1xyXG59XHJcblxyXG4vLyBvOiB7IHgseSx6LCB5YXcsIHN3aW5nLCBwb3NlLCB0LCBsb29rOlt4LHldLCBmZWFyIDAuLjEsIHN0aWxsLCB3aG8gfVxyXG5leHBvcnQgZnVuY3Rpb24gcGVyc29uKEUsIG8pIHtcclxuICBjb25zdCB3aG8gPSBvLndobyA/PyAnYXJ5YW4nLCB0ID0gby50LCB3ID0gby5zdGlsbCA/IDAgOiAxLCBwID0gdHlwZW9mIG8ucG9zZSA9PT0gJ3N0cmluZycgPyBQW28ucG9zZV0gOiBvLnBvc2UsIHdvYiA9IE1hdGguc2luKHQgKiAyLjEpICogMC4wNiAqIHcgKiAoMC40ICsgcC50KTtcclxuICBjb25zdCBNID0gbXVsKG8uYXQgPz8gdHJzKG8ueCwgby55LCBvLnosIDAsIG8ueWF3ID8/IDAsIChvLnN3aW5nID8/IDApKSwgdHJzKDAsIDAsIDAsIDAsIDAsIHAudCArIHdvYiwgby5zID8/IDEpKTtcclxuICBFLnB1dCh3aG8sIE0pO1xyXG4gIGNvbnN0IGtpY2sgPSAoaSwgYSkgPT4gTWF0aC5zaW4odCAqIDMuMSArIGkgKiAyLjIpICogYSAqIHcgKiAoMC4yNSArIHAudCAqIDAuNzUgKyAoby5mZWFyID8/IDApICogMS42KSwgYyA9IG8uc2xlZXZlID8/IFlFTDtcclxuICBmb3IgKGNvbnN0IGkgb2YgWzAsIDFdKSB7XHJcbiAgICBjb25zdCBzID0gaSA/IDEgOiAtMSwgaCA9IHAuaFtpXSwgZiA9IHAuZltpXTtcclxuICAgIGxpbWIoRSwgTSwgWzAuMzcgKiBzLCAwLjA2LCAwLjA1XSwgW2hbMF0gKyBraWNrKGksIDAuMDUpLCBoWzFdICsga2ljayhpICsgMywgMC4wOSksIGhbMl1dLCAwLjgyLCBbMC4zNSAqIHMsIC0wLjgsIC0wLjM1XSwgMC4wODUsIGMsIG8uaGFuZCA/PyAnaGFuZCcsIFswLCAwLCBpID8gLTAuNSA6IDAuNSwgcywgMSwgMV0uc2xpY2UoMCwgMykpO1xyXG4gICAgbGltYihFLCBNLCBbMC4yICogcywgLTAuNSwgMC4wMl0sIFtmWzBdICsga2ljayhpICsgMSwgMC4wNyksIGZbMV0gKyBraWNrKGkgKyA1LCAwLjA1KSwgZlsyXV0sIDAuNzIsIFswLjI1ICogcywgMC4xLCAwLjldLCAwLjEsIG8ubGVncyA/PyBJTkssIG8uZm9vdCA/PyAnZm9vdCcsIFtwLnQgPiAwLjQgPyAwLjUgOiAwLCAwLjE4ICogcywgMF0pO1xyXG4gIH1cclxuICBjb25zdCBMID0gby5sb29rID8/IFswLCAwXSwgYmxpbmsgPSAhby5zdGlsbCAmJiAodCAqIDAuMzEpICUgMSA+IDAuOTc1ID8gMC4xMiA6IDEsIGJpZyA9IDEgKyAoby5mZWFyID8/IDApICogMC4zNTtcclxuICBpZiAoIW8ubm9FeWVzKSBmb3IgKGNvbnN0IHMgb2YgWy0xLCAxXSkgRS5wdXQoJ3B1cGlsJywgbXVsKE0sIHRycygwLjE1NSAqIHMgKyBjbGFtcChMWzBdLCAtMSwgMSkgKiAwLjA1LCAoby5leWVZID8/IDAuNDcpICsgY2xhbXAoTFsxXSwgLTEsIDEpICogMC4wNDUsIDAuMzg1LCAwLCAwLjMgKiBzLCAwLCAwLjA1NSAqIGJpZywgMC4wNzUgKiBiaWcgKiBibGluaywgMC4wMykpKTtcclxuICByZXR1cm4gTTtcclxufVxyXG5leHBvcnQgZnVuY3Rpb24gYXJ5YW4oRSwgbykgeyBjb25zdCBNID0gcGVyc29uKEUsIG8pOyBFLnB1dChvLnBhY2sgPyAncGFjaycgOiAnc2F0Y2hlbCcsIE0pOyBpZiAoby5mbGFnKSBFLnB1dCgnYmFubmVyJywgTSk7IHJldHVybiBNOyB9XHJcblxyXG4vLyBvOiB7IHgsIHksIHosIHlhdywgcywgdCwgbjogaG93IG1hbnkgY2hhcHRlcnMgaXQgaGFzIGxlYXJuZWQsIHN0ZXAsIGs6IHdhbGtpbmcgMC4uMSwgbG9vaywgcGFpbnQsIHNodXQ6IGV5ZSBjbG9zZWQgMC4uMSwgYXJtcyB9XHJcbmV4cG9ydCBmdW5jdGlvbiByb2JvdChFLCBvKSB7XHJcbiAgY29uc3QgdCA9IG8udCwgayA9IG8uayA/PyAwLCBhID0gby5zdGVwID8/IDAsIG4gPSBvLmZyaWVuZCA/IDMuNSA6IG8ubiwgYyA9IG8ucGFpbnQgPz8gVkVSTUlMSU9OLCBib2IgPSBNYXRoLmFicyhNYXRoLnNpbihhKSkgKiAwLjA1ICogayArIChuID8gTWF0aC5zaW4odCAqIDIuNCkgKiAwLjAxMiA6IDApLCBkZWFkID0gbiA8IDE7XHJcbiAgY29uc3QgTSA9IG11bCh0cnMoby54LCBvLnksIG8ueiwgMCwgby55YXcgPz8gMCwgMCwgby5zID8/IDEpLCB0cnMoMCwgMC42MiArIGJvYiAtIChvLnRpbHQgPyAwLjMgKiBNYXRoLnNpbihvLnRpbHQpIDogMCksIDAsIDAsIDAsIE1hdGguc2luKGEpICogMC4wNSAqIGsgKyAoby50aWx0ID8/IDApKSk7XHJcbiAgZm9yIChjb25zdCBpIG9mIFswLCAxXSkgeyBjb25zdCBzID0gaSA/IDEgOiAtMSwgcSA9IE1hdGguc2luKGEgKyBpICogTWF0aC5QSSksIGYgPSBbMC4xOCAqIHMsIC0wLjUgLSBib2IgKyBNYXRoLm1heCgwLCBNYXRoLmNvcyhhICsgaSAqIE1hdGguUEkpKSAqIDAuMTMgKiBrLCBxICogMC4yICoga107IEUucHV0KCdyb2QnLCBtdWwoTSwgcm9kKFswLjE3ICogcywgLTAuMjQsIDBdLCBmLCAwLjA2KSksIFswLjEsIDAuMDcsIDAuMDY1XSk7IEUucHV0KCdyZm9vdCcsIG11bChNLCB0cnMoZlswXSwgZlsxXSwgZlsyXSkpLCBjKTsgfVxyXG4gIEUucHV0KCdyYm9keScsIE0sIGMpOyBpZiAobiA+PSAxKSB7IGNvbnN0IGIgPSAodCAqIDEuMSkgJSAxLCBwID0gYiA8IDAuMTIgPyBiIC8gMC4xMiA6IGIgPCAwLjMgPyAxIC0gKGIgLSAwLjEyKSAvIDAuMTggOiAwOyBFLnB1dCgncmhlYXJ0JywgbXVsKE0sIHRycygwLCAwLCAwLCAwLCAwLCAwLCAxICsgcCAqIDAuMTIpKSwgWzEsIDEsIDFdLCAwLjIgKyBwKTsgfVxyXG4gIGlmIChuID49IDIpIEUucHV0KCdyY29kZScsIE0pOyBpZiAobiA+PSA2KSBFLnB1dCgncnNjYXJmJywgTSwgWzAuNzgsIDAuMDMsIDAuMDVdKTsgaWYgKG4gPj0gNykgRS5wdXQoJ3JjcmF0ZScsIE0pOyBpZiAobiA+PSA5KSBFLnB1dCgncmJlYWRzJywgTSk7XHJcbiAgY29uc3QgTCA9IG8ubG9vayA/PyBbMCwgMF0sIGhkID0gbXVsKE0sIHRycygwLCAwLjM2LCAwLCBkZWFkID8gMC40MiA6IC1jbGFtcChMWzFdLCAtMSwgMSkgKiAwLjE2LCBjbGFtcChMWzBdLCAtMSwgMSkgKiAwLjQyLCBkZWFkID8gMC4yNCA6IE1hdGguc2luKHQgKiAxLjMpICogMC4wMykpOyBFLnB1dCgncmhlYWQnLCBoZCwgYyk7XHJcbiAgaWYgKG4gPj0gMykgeyBjb25zdCBibCA9IDEgLSAoby5zaHV0ID8/ICgodCAqIDAuMjcpICUgMSA+IDAuOTY1ID8gMC45IDogMCkpOyBFLnB1dCgncmV5ZScsIG11bChoZCwgdHJzKDAsIDAuMyAqICgxIC0gYmwpLCAwLCAwLCAwLCAwLCAxLCBibCwgMSkpKTsgRS5wdXQoJ3B1cGlsJywgbXVsKGhkLCB0cnMoY2xhbXAoTFswXSwgLTEsIDEpICogMC4wNzUsIDAuMyArIGNsYW1wKExbMV0sIC0xLCAxKSAqIDAuMDYsIDAuNDEsIDAsIDAsIDAsIDAuMDc1LCAwLjA3NSAqIGJsLCAwLjAyKSkpOyB9IGVsc2UgRS5wdXQoJ3Jjcm9zcycsIGhkKTtcclxuICBpZiAobiA+PSA0KSBFLnB1dCgncnN0YXInLCBoZCwgWzEsIDEsIDFdLCAwLjEgKyAwLjEgKiBNYXRoLnNpbih0ICogMykpOyBpZiAobiA+PSAxMCkgRS5wdXQoJ3J2b2ljZScsIG11bChoZCwgdHJzKDAsIDAsIDAsIDAsIDAsIDAsIDEsIDEgKyAoby50YWxrID8/IDApICogMC41ICogTWF0aC5zaW4odCAqIDE5KSwgMSkpLCBbMSwgMSwgMV0sIDAuMSk7IGlmIChuID49IDEyKSBFLnB1dCgncmVhcnMnLCBoZCk7XHJcbiAgaWYgKG4gPj0gOCB8fCBvLmZyaWVuZCkgZm9yIChjb25zdCBpIG9mIFswLCAxXSkgeyBjb25zdCBzID0gaSA/IDEgOiAtMSwgdyA9IG8uYXJtcz8uW2ldID8/IFswLjU2ICogcywgLTAuMjQsIDAuMTQgKyBNYXRoLnNpbihhICsgaSAqIE1hdGguUEkpICogMC4yICoga10sIG0gPSBbMC41ICogcywgKHdbMV0gKyAwLjEyKSAvIDIgLSAwLjAyLCB3WzJdIC8gMiAtIDAuMDZdOyBFLnB1dCgncm9kJywgbXVsKE0sIHJvZChbMC4zOCAqIHMsIDAuMTIsIDBdLCBtLCAwLjA1KSksIFswLjEsIDAuMDcsIDAuMDY1XSk7IEUucHV0KCdyb2QnLCBtdWwoTSwgcm9kKG0sIHcsIDAuMDUpKSwgWzAuMSwgMC4wNywgMC4wNjVdKTsgRS5wdXQoJ3JoYW5kJywgbXVsKE0sIHRycyh3WzBdLCB3WzFdLCB3WzJdLCAwLCAwLCBzICogMC4yKSksIGMpOyB9XHJcbiAgcmV0dXJuIE07XHJcbn1cclxuZXhwb3J0IHsgUCBhcyBQT1NFUyB9O1xyXG4iLCAiLy8gV2hhdCBtb3ZlcyBpbiBlYWNoIGNoYXB0ZXIuIEV2ZXJ5dGhpbmcgaXMgZHJhd24gaW4gdGhlIHBhbmVsJ3Mgb3duIGNvb3JkaW5hdGVzOlxyXG4vLyB4IHRvIHRoZSByaWdodCwgeSB1cCBmcm9tIHRoZSBwYXBlciwgeiBhd2F5IGZyb20gdGhlIHJlYWRlciAoMCB0byAtMTUuNSkuXHJcbmltcG9ydCB7IENIQVBURVJTLCBULCBMLCBhdCB9IGZyb20gJy4vbWFwLmpzJztcclxuaW1wb3J0IHsgdHJzLCBtdWwsIHJvZCwgbWl4LCBjbGFtcCwgc21vb3RoLCBiYWNrT3V0LCBib3VuY2VPdXQsIGhleExpbiwgZGFtcCwgVEFVIH0gZnJvbSAnLi9tYXRoLmpzJztcclxuaW1wb3J0IHsgcmlzZUF0IH0gZnJvbSAnLi9lbmdpbmUuanMnO1xyXG5pbXBvcnQgeyByb2JvdCwgYXJ5YW4sIHN0cmlkZSwgUE9TRVMgfSBmcm9tICcuL2Nhc3QuanMnO1xyXG5jb25zdCBSRUQgPSBoZXhMaW4oJyNmMDQ0MmInKSwgWUVMID0gaGV4TGluKCcjZmZjNDJlJyksIFdISVRFID0gWzAuOTIsIDAuOTMsIDAuOTVdLCBJTksgPSBbMC4wMTMsIDAuMDIsIDAuMDVdLCBXT09EID0gWzAuNDIsIDAuMjQsIDAuMTFdO1xyXG4vLyB3aGF0IHRoZSBkZW1vcyBhbmQgdGhlIHBhZ2UgdGVsbCB0aGUgc2NlbmVcclxuZXhwb3J0IGNvbnN0IFMgPSB7IGtpbGxzOiAwLCBkb3duOiB7fSwgcmVnOiBudWxsLCByZWdBdDogLTksIHNreTogbnVsbCwgc2t5QXQ6IC05LCBjaGFtOiAwLCBjaGFtQXQ6IC05LCBmbGFnOiAwLCBwYXk6IHsgY2FwczogW10sIGZsYXNoOiAtOSB9LCBhc2s6IG51bGwsIGFza0F0OiAtOSwgZ2F0ZTogbnVsbCwgZ2F0ZUF0OiAtOSwgb2RkOiAwLjQsIGJvdDogZmFsc2UsIGxpbmU6IFtdLCBsaW5lQXQ6IDAsIHRhZ3M6IFtdLCBzYXk6IG51bGwsIHNheUF0OiAtOSB9O1xyXG5jb25zdCBpZHMgPSBPYmplY3QuZnJvbUVudHJpZXMoQ0hBUFRFUlMubWFwKChjLCBpKSA9PiBbYy5pZCwgaV0pKTtcclxuLy8gdGhlIHBhaW50IHRoZSByb2JvdCB3ZWFycyBvbmNlIGl0IGNhbiBjaGFuZ2UgY29sb3VyIChmcm9tIGNoYXB0ZXIgNSBvbilcclxuZXhwb3J0IGNvbnN0IFBBSU5UID0geyBzd2FtcDogJyMyZjllNDQnLCByaWRnZTogJyNmMDQ0MmInLCByaXZlcjogJyNmZjhhM2QnLCBjYW55b246ICcjZmZjNDJlJywgc3Rvcm06ICcjZmZkMjNmJywganVuZ2xlOiAnI2ZmN2E1OScsIGNhbXA0OiAnI2YwNDQyYicsIGNpdHk6ICcjZmZiM2QxJywgZWRnZTogJyNmMDQ0MmInIH07XHJcblxyXG5leHBvcnQgZnVuY3Rpb24gcGFpbnRlcihFLCBSKSB7XHJcbiAgbGV0IG96ID0gMDsgY29uc3QgSyA9IHtcclxuICAgIHNldChpKSB7IG96ID0gYXQoaSk7IH0sIHVwOiAoeikgPT4gcmlzZUF0KFIsIHogKyBveiksIHBvczogKHgsIHksIHopID0+IFt4LCB5ICogSy51cCh6KSwgeiArIG96XSxcclxuICAgIHB1dChwYXJ0LCB4LCB5LCB6LCByeCA9IDAsIHJ5ID0gMCwgcnogPSAwLCBzID0gMSwgYywgZ2xvdykgeyBjb25zdCB1ID0gSy51cCh6KTsgaWYgKHUgPCAwLjAzKSByZXR1cm47IGNvbnN0IHEgPSBBcnJheS5pc0FycmF5KHMpID8gcyA6IFtzLCBzLCBzXTsgRS5wdXQocGFydCwgdHJzKHgsIHkgKiB1LCB6ICsgb3osIHJ4LCByeSwgcnosIHFbMF0sIHFbMV0gKiBNYXRoLm1pbigxLCB1KSwgcVsyXSksIGMsIGdsb3cpOyB9LFxyXG4gICAgbGluZShhLCBiLCByLCBjLCBnbG93KSB7IGNvbnN0IHAgPSBLLnBvcyguLi5hKSwgcSA9IEsucG9zKC4uLmIpOyBFLnB1dCgncm9kJywgcm9kKHAsIHEsIHIpLCBjLCBnbG93KTsgfSxcclxuICAgIGdsb3coeCwgeSwgeiwgciwgYywgayA9IDEsIHNvZnQgPSAwKSB7IGNvbnN0IHUgPSBLLnVwKHopOyBpZiAodSA+IDAuMykgRS5nbG93KHRycyh4LCB5ICogdSwgeiArIG96LCAtMC43NCwgMCwgMCwgciwgciwgMSksIGMsIDAsIDAsIHNvZnQsIDAsIGsgKiB1KTsgfSwgLy8gbGlnaHQsIGZhY2luZyB0aGUgY2FtZXJhXHJcbiAgICBzaGFkZSh4LCB5LCB6LCByLCBrID0gMC41KSB7IGNvbnN0IHUgPSBLLnVwKHopOyBFLmdsb3codHJzKHggKyByICogMC4yLCB5ICogdSArIDAuMDMsIHogKyBveiwgLU1hdGguUEkgLyAyLCAwLCAwLCByLCByICogMC44LCAxKSwgWzAuMDIsIDAuMDIsIDAuMDZdLCAxLCAwLCAwLjEsIDAsIGsgKiB1KTsgfSxcclxuICAgIHBpbih4LCB5LCB6LCB0LCBjID0gUkVELCBzID0gMC44KSB7IEsucHV0KCdwaW4nLCB4LCB5ICsgMC4xMiArIE1hdGguYWJzKE1hdGguc2luKHQgKiAyLjYpKSAqIDAuMTYsIHosIDAsIDAuMywgMCwgcywgYyk7IH0sXHJcbiAgICB0YWcoeCwgeSwgeiwgdGV4dCwga2luZCA9ICcnKSB7IGlmIChLLnVwKHopID4gMC42KSBTLnRhZ3MucHVzaCh7IHA6IEsucG9zKHgsIHksIHopLCB0ZXh0LCBraW5kIH0pOyB9LFxyXG4gIH07IHJldHVybiBLO1xyXG59XHJcbmNvbnN0IGFsb25nID0gKHB0cywgdSkgPT4geyBjb25zdCBmID0gY2xhbXAodSkgKiAocHRzLmxlbmd0aCAtIDEpLCBpID0gTWF0aC5taW4ocHRzLmxlbmd0aCAtIDIsIE1hdGguZmxvb3IoZikpLCBhID0gcHRzW2ldLCBiID0gcHRzW2kgKyAxXSwgayA9IGYgLSBpOyByZXR1cm4gYS5tYXAoKHYsIHEpID0+IG1peCh2LCBiW3FdLCBrKSk7IH07XHJcbmNvbnN0IGZpcmUgPSAoSywgeCwgeSwgeiwgdCwgcyA9IDEpID0+IHsgZm9yIChsZXQgaSA9IDA7IGkgPCAzOyBpKyspIEsucHV0KCdmbGFtZScsIHggKyBNYXRoLnNpbih0ICogNyArIGkgKiAyKSAqIDAuMDQgKyAoaSAtIDEpICogMC4xLCB5ICsgMC4xMiwgeiArIChpICUgMikgKiAwLjA1LCAwLCB0ICsgaSwgTWF0aC5zaW4odCAqIDkgKyBpKSAqIDAuMTIsIHMgKiAoMC44ICsgMC4yNSAqIE1hdGguc2luKHQgKiAxMSArIGkgKiAxLjcpICsgKGkgPT09IDEgPyAwLjM1IDogMCkpLCBbMSwgMC42MiwgMC4zXSwgMC42KTsgSy5nbG93KHgsIHkgKyAwLjUsIHosIDEuNiAqIHMsIFsxLCAwLjQ1LCAwLjEyXSwgMC4zNCArIDAuMDYgKiBNYXRoLnNpbih0ICogMTMpKTsgfTtcclxuY29uc3QgYmlyZHMgPSAoSywgdCwgY3gsIHksIGN6LCBjID0gV0hJVEUsIG4gPSAzKSA9PiB7IGZvciAobGV0IGkgPSAwOyBpIDwgbjsgaSsrKSB7IGNvbnN0IGEgPSB0ICogMC4zNSArIGkgKiAwLjU1LCB4ID0gY3ggKyBNYXRoLmNvcyhhKSAqIDIuNiwgeiA9IGN6ICsgTWF0aC5zaW4oYSkgKiAxLjgsIGYgPSBNYXRoLnNpbih0ICogOSArIGkpICogMC41LCBoID0geSArIGkgKiAwLjIyICsgTWF0aC5zaW4odCArIGkpICogMC4xLCBkID0gLWEgLSAwLjI7IGZvciAoY29uc3QgcyBvZiBbLTEsIDFdKSBLLnB1dCgnc2xhYicsIHggKyBNYXRoLnNpbihkKSAqIDAsIGggKyBNYXRoLmFicyhmKSAqIDAuMDUsIHosIDAsIGQgKyAocyA+IDAgPyAwIDogTWF0aC5QSSksIDAuMjUgKyBmLCBbMC4zNCwgMC4wMiwgMC4xNV0sIGMpOyB9IH07XHJcblxyXG5leHBvcnQgY29uc3QgTElGRSA9IHtcclxuICBjYW1wKEssIG8pIHsgZmlyZShLLCAwLjksIG8ueSgwLjksIC03LjMpLCAtNy4zLCBvLnQsIDAuNzUpOyBiaXJkcyhLLCBvLnQsIC0xLjUsIDMuNiwgLTkuNSk7IH0sXHJcbiAgYmVhY2goSywgbywgRSkgeyAvLyBzbWFsbCB0aW4gcm9ib3RzIG9uIHBhdHJvbDsgZXZlcnkgc2hvdCBpcyBhbiBhcmMsIGFuZCBoZSBob3BzIG92ZXIgaXRcclxuICAgIGNvbnN0IHQgPSBvLnQsIGhpbSA9IG8uaGltOyBmb3IgKGxldCBpID0gMDsgaSA8IDM7IGkrKykgeyBjb25zdCBkb3duID0gby50IC0gKFMuZG93bltpXSA/PyAtOTkpLCBkID0gY2xhbXAoZG93biAvIDAuNSksIGJhY2sgPSBkb3duID4gOTsgaWYgKGJhY2spIGRlbGV0ZSBTLmRvd25baV07IGNvbnN0IHggPSBbLTAuOSwgMi41LCAtMC4yXVtpXSArIE1hdGguc2luKHQgKiAwLjUgKyBpICogMi4xKSAqIDAuNywgeiA9IFstNS40LCAtOS45LCAtMTIuMl1baV0sIHkgPSBvLnkoeCwgeiksIGRpciA9IE1hdGguYXRhbjIoaGltWzBdIC0geCwgaGltWzJdIC0geik7IEsuc2hhZGUoeCwgeSwgeiwgMC4zNCk7IGNvbnN0IHUgPSBLLnVwKHopOyBpZiAodSA8IDAuMDUpIGNvbnRpbnVlOyBjb25zdCBwID0gSy5wb3MoeCwgeSwgeik7IHJvYm90KEUsIHsgeDogcFswXSwgeTogcFsxXSwgejogcFsyXSwgeWF3OiBkb3duIDwgOSA/IGRpciArIDAuNCA6IGRpciwgdCwgbjogMC41LCBzOiAwLjUyICogdSwgc3RlcDogdCAqIDUsIGs6IGRvd24gPCA5ID8gMCA6IDEsIHBhaW50OiBbWzAuMSwgMC4yOCwgMC40Ml0sIFswLjQ1LCAwLjIsIDAuMDhdLCBbMC4yLCAwLjIyLCAwLjNdXVtpXSwgdGlsdDogZG93biA8IDkgPyBib3VuY2VPdXQoZCkgKiAxLjUgOiAwIH0pOyBpZiAoZG93biA+IDkpIEsucHV0KCdndW4nLCB4ICsgTWF0aC5zaW4oZGlyKSAqIDAuMiArIE1hdGguY29zKGRpcikgKiAwLjIsIHkgKyAwLjM0LCB6ICsgTWF0aC5jb3MoZGlyKSAqIDAuMiAtIE1hdGguc2luKGRpcikgKiAwLjIsIDAsIGRpciwgMCwgMC42KTtcclxuICAgICAgY29uc3QgYmVhdCA9IDMuMSwgYiA9ICgodCArIGkgKiAxLjAzKSAlIGJlYXQpIC8gMS4xNTsgaWYgKGIgPCAxICYmIGRvd24gPiA5ICYmIG8ubWFpbikgeyBjb25zdCBoID0gMC41ICsgTWF0aC5zaW4oYiAqIE1hdGguUEkpICogMS4xOyBLLnB1dCgnYmFsbCcsIG1peCh4LCBoaW1bMF0gKyAoaGltWzBdIC0geCkgKiAwLjI1LCBiKSwgbWl4KHksIGhpbVsxXSwgYikgKyBoICogKDEgLSBiICogMC40KSwgbWl4KHosIGhpbVsyXSArIChoaW1bMl0gLSB6KSAqIDAuMjUsIGIpLCAwLCAwLCAwLCAwLjA3NSwgWUVMLCAwLjcpOyB9IH1cclxuICAgIGlmIChvLm1haW4pIGZvciAobGV0IGkgPSAwOyBpIDwgNTsgaSsrKSB7IGNvbnN0IGEgPSAoaSAtIDIpICogMC4zMjsgSy5wdXQoJ2hlYXJ0JywgaGltWzBdICsgYSwgaGltWzFdICsgMi43MiArIDAuMDcgKiBNYXRoLmNvcyhhICogNCkgKyAoby5ob3AgPiAwLjA1ID8gMC4wNSA6IDApLCBoaW1bMl0sIC0wLjQsIDAsIDAsIDAuMjUsIFswLjg1LCAwLjA1LCAwLjA1XSwgMC4xMik7IH0gfSxcclxuICBtYWNoaW5lKEssIG8pIHsgY29uc3QgaSA9IFsnQScsICdYJywgJ0wnLCAnUEMnLCAnU1cnXS5pbmRleE9mKFMucmVnKSwgYSA9IG8udCAtIFMucmVnQXQ7IGlmIChpID49IDAgJiYgYSA8IDUpIHsgY29uc3QgeCA9IC01LjAgKyBpICogMS4wOCwgeSA9IG8ueSh4LCAtMTAuNjUpICsgMS41NTsgSy5waW4oeCwgeSwgLTEwLjY1LCBhLCBSRUQpOyBLLmdsb3coeCwgeSAtIDAuOCwgLTEwLjQsIDEuMSwgWzEsIDAuNiwgMC4yXSwgMC40ICogc21vb3RoKDAsIDAuMiwgYSkpOyB9IEsuZ2xvdygtMi43NSwgMC40NSwgLTcuNiwgMS42LCBbMC4xLCAwLjcsIDAuNjVdLCAwLjE2ICsgMC4wNSAqIE1hdGguc2luKG8udCAqIDEuNCkpOyBiaXJkcyhLLCBvLnQsIDEuNSwgNC4yLCAtMTEsIFswLjUsIDAuMTIsIDAuMDZdKTsgfSxcclxuICBoYW5kcyhLLCBvKSB7IC8vIHR3byBkb3RzOiB0aGUgc2hha3kgZmluZ2VydGlwIGFuZCB0aGUgcG9pbnRlciB0aGF0IGdvZXMgYSBzZXZlbnRoIG9mIHRoZSB3YXkgZWFjaCBmcmFtZVxyXG4gICAgY29uc3QgZyA9IG8uZG90OyBpZiAoZykgeyBjb25zdCB5ID0gby55KGcueCwgZy56KSwgc3ggPSBnLmh4ICsgTWF0aC5zaW4oby50ICogMzEpICogMC4xNCArIE1hdGguc2luKG8udCAqIDQ3KSAqIDAuMSwgc3ogPSBnLmh6ICsgTWF0aC5jb3Moby50ICogMzcpICogMC4xMiwgc3kgPSBvLnkoc3gsIHN6KTsgSy5wdXQoJ2JhbGwnLCBzeCwgc3kgKyAwLjEyLCBzeiwgMCwgMCwgMCwgMC4wOSwgWzAuNzUsIDAuNywgMC43Ml0pOyBLLnB1dCgncGluJywgZy54LCB5ICsgMC4wMiwgZy56LCAwLCAwLjMsIDAsIDAuNjIsIFJFRCk7IEsuc2hhZGUoZy54LCB5LCBnLnosIDAuMjQsIDAuNDUpOyB9IEsuZ2xvdygwLjMsIDIuNCwgLTEwLjQsIDIuNCwgWzEsIDAuNSwgMC4yXSwgMC4yMiArIDAuMDQgKiBNYXRoLnNpbihvLnQgKiAyKSk7IH0sXHJcbiAgc3RhcnMoSywgbykgeyBjb25zdCBQID0gby5zcG90cz8uc3RhcnMgPz8gW107IFAuZm9yRWFjaCgocCwgaSkgPT4gSy5nbG93KHBbMF0sIHBbMV0sIHBbMl0sIDAuNTUsIFsxLCAwLjgsIDAuNF0sIDAuMjQgKyAwLjE0ICogTWF0aC5zaW4oby50ICogMS43ICsgaSAqIDIuNCkpKTsgY29uc3Qgc2t5ID0gUy5za3ksIGEgPSBvLnQgLSBTLnNreUF0OyBpZiAoc2t5ICYmIFAubGVuZ3RoKSB7IGNvbnN0IGh1YiA9IFBbc2t5LnBpY2tbMF1dOyBza3kucGljay5zbGljZSgxKS5mb3JFYWNoKChqLCBuKSA9PiB7IGNvbnN0IHUgPSBjbGFtcCgoYSAtIG4gKiAwLjE4KSAvIDAuNDUpOyBpZiAodSA8PSAwKSByZXR1cm47IGNvbnN0IHEgPSBQW2pdLm1hcCgodiwgaykgPT4gbWl4KGh1YltrXSwgdiwgdSkpOyBLLmxpbmUoaHViLCBxLCAwLjAyMiwgWzEsIDAuNzgsIDAuM10sIDAuNSk7IGlmICh1ID49IDEpIHsgSy5wdXQoJ3N0YXInLCAuLi5QW2pdLCAwLCAwLCAwLCAwLjMsIFsxLCAwLjc0LCAwLjI1XSwgMC40KTsgSy50YWcoUFtqXVswXSwgUFtqXVsxXSArIDAuMzQsIFBbal1bMl0sIHNreS5uYW1lc1tuICsgMV0sIG4gPyAnbW9yZScgOiAnJyk7IH0gfSk7IEsucHV0KCdzdGFyJywgLi4uaHViLCAwLCBNYXRoLnNpbihvLnQpICogMC4zLCAwLCAwLjQyICogYmFja091dChjbGFtcChhIC8gMC40KSksIFsxLCAwLjE2LCAwLjA3XSwgMC42KTsgSy50YWcoaHViWzBdLCBodWJbMV0gKyAwLjUsIGh1YlsyXSwgc2t5Lm5hbWVzWzBdLCAnZ29vZCcpOyB9IH0sXHJcbiAgc3dhbXAoSywgbykgeyBjb25zdCBwID0gby5zcG90cz8uY2hhbTsgaWYgKCFwKSByZXR1cm47IGNvbnN0IEMgPSBbJyNmMDQ0MmInLCAnI2ZmYzQyZScsICcjMmY4ZmQwJywgJyNhMDViZDYnLCAnIzZmYmYzYSddLCBuID0gUy5jaGFtLCBhID0gY2xhbXAoKG8udCAtIFMuY2hhbUF0KSAvIDAuOCksIGMgPSBoZXhMaW4oQ1sobiArIDQpICUgNV0pLm1hcCgodiwgaSkgPT4gbWl4KHYsIGhleExpbihDW24gJSA1XSlbaV0sIGEpKTsgSy5zaGFkZShwWzBdLCBwWzFdIC0gMC41NSwgcFsyXSwgMC43LCAwLjM1KTsgSy5wdXQoJ2NoYW0nLCBwWzBdLCBwWzFdICsgMC4wMiAqIE1hdGguc2luKG8udCAqIDEuNSksIHBbMl0sIDAsIC0wLjM1ICsgMC4wNSAqIE1hdGguc2luKG8udCAqIDAuNyksIDAuMDYsIDEuMDIsIGMpOyB9LFxyXG4gIHJpZGdlKEssIG8pIHsgY29uc3QgRiA9IG8uc3BvdHM/LmZsYWdzID8/IFtdLCBmID0gRltTLmZsYWddOyBpZiAoZiAmJiBvLm1haW4pIHsgSy5waW4oZlswXSArIDAuMDIsIGZbMV0gKyAwLjEsIGZbMl0sIG8udCk7IEsudGFnKGZbMF0sIGZbMV0gKyAxLjE1LCBmWzJdLCBTLmZsYWdUZXh0Py5bUy5mbGFnXSA/PyAnJywgJ2dvb2QnKTsgfSBiaXJkcyhLLCBvLnQsIDEuMiwgNC40LCAtOCwgWzAuMDUsIDAuMiwgMC4zMl0pOyB9LFxyXG4gIHJpdmVyKEssIG8pIHsgLy8gcGFnZXMgb2YgYWNjb3VudHMgZHJpZnQgZG93biB0aGUgcml2ZXIsIHRoZSB3aGVlbHMgbGlmdCB0aGVtLCBhbmQgZmluaXNoZWQgcmVwb3J0cyBwaWxlIHVwIGF0IHRoZSBtaWxsXHJcbiAgICBjb25zdCBSID0gby5zcG90cz8ucml2ZXIgPz8gW10sIEMgPSBbJyNmMDQ0MmInLCAnI2ZmYzQyZScsICcjMWY2ZmIyJywgJyMwYjZlNGYnLCAnI2ZmOGEzZCddLCBOID0gMTY7IGlmIChSLmxlbmd0aCkgZm9yIChsZXQgaSA9IDA7IGkgPCBOOyBpKyspIHsgY29uc3QgdSA9IChvLnQgKiAwLjAzNCArIGkgLyBOKSAlIDEsIHAgPSBhbG9uZyhSLCB1KSwgcSA9IGFsb25nKFIsIE1hdGgubWluKDEsIHUgKyAwLjAyKSksIGsgPSBzbW9vdGgoMCwgMC4wNSwgdSkgKiBzbW9vdGgoMSwgMC45NSwgdSkgKiAwLjg2LCB4ID0gcFswXSArIE1hdGguc2luKGkgKiA1KSAqIDAuMzQsIHogPSBwWzFdICsgTWF0aC5jb3MoaSAqIDMpICogMC4yNCwgeSA9IG8ueSh4LCB6KSArIDAuMDUgKyAwLjAzICogTWF0aC5zaW4oby50ICogMiArIGkpLCByeCA9IE1hdGguc2luKG8udCAqIDEuNiArIGkpICogMC4wNywgcnkgPSAtTWF0aC5hdGFuMihxWzFdIC0gcFsxXSwgcVswXSAtIHBbMF0pICsgTWF0aC5zaW4oaSAqIDcpICogMC41LCByeiA9IE1hdGguc2luKG8udCAqIDEuOSArIGkpICogMC4wNjsgSy5wdXQoJ2xlZGdlcicsIHgsIHksIHosIHJ4LCByeSwgcnosIGspOyBLLnB1dCgnYmFuZCcsIHgsIHksIHosIHJ4LCByeSwgcnosIGssIGhleExpbihDW2kgJSA1XSkpOyB9XHJcbiAgICBmb3IgKGNvbnN0IFt4LCB5LCB6LCByXSBvZiBvLnNwb3RzPy53aGVlbHMgPz8gW10pIEsucHV0KCdtaWxsJywgeCwgeSAtIDAuMjUsIHosIC1vLnQgKiAxLjEsIHIsIDAsIDAuODYpOyBjb25zdCBuID0gby5tYWluID8gTWF0aC5taW4oOSwgMyArIE1hdGguZmxvb3Ioby5zdGF5ICogMS40KSkgOiAzLCB4ID0gMi41NSwgeiA9IC02LjUsIHkgPSBvLnkoeCwgeik7IGZvciAobGV0IGkgPSAwOyBpIDwgbjsgaSsrKSBLLnB1dCgnbGVkZ2VyJywgeCwgeSArIGkgKiAwLjA1LCB6LCAwLCAwLjMgKyBNYXRoLnNpbihpICogNCkgKiAwLjEyLCAwLCAwLjgpOyBLLnB1dCgnYmFuZCcsIHgsIHkgKyAobiAtIDEpICogMC4wNSwgeiwgMCwgMC4zICsgTWF0aC5zaW4oKG4gLSAxKSAqIDQpICogMC4xMiwgMCwgMC44LCBSRUQpO1xyXG4gICAgaWYgKG8ubWFpbikgeyBLLnRhZygtMy41LCAxLjAsIC0xMi40LCAnMU0rIHJvd3MgYSBtb250aCcpOyBLLnRhZyh4LCB5ICsgMC45NSwgeiwgJ1JlcG9ydHMsIGRvbmUnLCAnZ29vZCcpOyB9IGJpcmRzKEssIG8udCwgLTIuNSwgMy42LCAtOCk7IH0sXHJcbiAgY2FueW9uKEssIG8pIHsgLy8gdGhlIHNhbWUgdHJpcCB0d2ljZTogb3ZlciB0aGUgYnJpZGdlLCBhbmQgdGhlIHdheSBpdCB1c2VkIHRvIGJlLCBhdCB0aGVpciB0cnVlIHJhdGlvICgyIGRheXMgdG8gNSBtaW51dGVzIGlzIDU3NiB0byAxKVxyXG4gICAgY29uc3QgdHJpcCA9IDIuNiwgdCA9IG8ubWFpbiA/IG8uc3RheSA6IDAsIG4gPSBNYXRoLmZsb29yKHQgLyB0cmlwKSwgdSA9ICh0ICUgdHJpcCkgLyB0cmlwLCBkZWNrID0gMTEgKiBULCB6ID0gLW1peCg0LjYsIDEyLCB1KSwgeSA9IHogPCAtNS43ICYmIHogPiAtMTEgPyBkZWNrIC0gMC4zNiAqIE1hdGguc2luKCgoLXogLSA1LjcpIC8gNS4zKSAqIE1hdGguUEkpICsgMC4wNSA6IGRlY2sgKyAwLjAyOyBpZiAoby5tYWluKSBLLnB1dCgncGFyY2VsJywgMC41MiwgeSArIE1hdGguYWJzKE1hdGguc2luKHUgKiAyOCkpICogMC4xLCB6LCAwLCAwLjIsIDAsIDAuNjIgKiBzbW9vdGgoMCwgMC4wNiwgdSkgKiBzbW9vdGgoMSwgMC45NCwgdSksIFdISVRFKTtcclxuICAgIGNvbnN0IFAgPSBvLnNwb3RzPy5vbGQgPz8gW10sIGQgPSBjbGFtcCh0IC8gKHRyaXAgKiA1NzYpKTsgZm9yIChsZXQgaSA9IDA7IGkgPCBQLmxlbmd0aDsgaSsrKSBpZiAoaSAlIDIgPT09IDApIEsucHV0KCdzbGFiJywgUFtpXVswXSwgUFtpXVsxXSArIDAuMDMsIFBbaV1bMl0sIDAsIDAuMywgMCwgWzAuMTYsIDAuMDMsIDAuMDhdLCBbMC45NSwgMC45LCAwLjg1XSk7IGlmIChQLmxlbmd0aCAmJiBvLm1haW4pIHsgY29uc3QgcSA9IGFsb25nKFAsIDAuMTMgKyBkICogMC44Nyk7IEsucHV0KCdwYXJjZWwnLCBxWzBdLCBxWzFdICsgMC4wNSArIE1hdGguYWJzKE1hdGguc2luKG8udCAqIDUpKSAqIDAuMDQsIHFbMl0sIDAsIDAuOCwgMCwgMC41LCBbMC43LCAwLjU1LCAwLjVdKTsgSy50YWcocVswXSArIDAuMiwgcVsxXSArIDAuNzUsIHFbMl0sIGBPbGQgd2F5OiAkeyhkICogMTAwKS50b0ZpeGVkKDEpfSUgdGhlcmVgKTsgSy50YWcoMC4yLCBkZWNrICsgMS45LCAtOC42LCBgQnJpZGdlOiAke259IGRlbGl2ZXJlZGAsICdnb29kJyk7IH0gfSxcclxuICBzdG9ybShLLCBvKSB7IGNvbnN0IGMgPSBvLnNwb3RzPy5jYWJsZTsgaWYgKCFjKSByZXR1cm47IGNvbnN0IFthLCBiXSA9IGMsIHNhZyA9ICh1KSA9PiBbbWl4KGFbMF0sIGJbMF0sIHUpLCBtaXgoYVsxXSwgYlsxXSwgdSkgLSAwLjQ1ICogTWF0aC5zaW4odSAqIE1hdGguUEkpLCBtaXgoYVsyXSwgYlsyXSwgdSldLCBQID0gUy5wYXk7IFAuY2FwcyA9IFAuY2Fwcy5maWx0ZXIoKHEpID0+IG8udCAtIHEudCA8IDMuMik7XHJcbiAgICBmb3IgKGNvbnN0IHEgb2YgUC5jYXBzKSB7IGNvbnN0IHUgPSAoby50IC0gcS50KSAvIDEuNTsgaWYgKHUgPCAwKSBjb250aW51ZTsgaWYgKHUgPCAxKSB7IGNvbnN0IHAgPSBzYWcodSk7IEsucHV0KCdnb25kb2xhJywgLi4ucCwgMCwgMC40NSwgTWF0aC5zaW4oby50ICogNiArIHEudCkgKiAwLjA5LCAwLjgsIFdISVRFKTsgSy5wdXQoJ3BhcmNlbCcsIHBbMF0sIHBbMV0gLSAwLjQyLCBwWzJdLCAwLCAwLjQ1LCAwLCAwLjUsIFdISVRFKTsgfSBlbHNlIHsgY29uc3QgdiA9IGNsYW1wKCh1IC0gMSkgLyAwLjUpLCBlID0gc2FnKDEpOyBpZiAocS5kdXApIEsucHV0KCdwYXJjZWwnLCBlWzBdICsgMC41ICsgdiAqIDEuMCwgZVsxXSAtIDAuNSArIDAuOSAqIHYgLSAzLjQgKiB2ICogdiwgZVsyXSArIDAuNSArIHYgKiAwLjksIHYgKiA1LCB2ICogMywgMCwgMC41LCBbMC4zNSwgMC4zNiwgMC40Ml0pOyBlbHNlIEsucHV0KCdwYXJjZWwnLCBlWzBdLCBlWzFdICsgMC4yICsgYmFja091dCh2KSAqIDAuMzUsIGVbMl0sIDAsIG8udCAqIDEuNSwgMCwgMC43LCBbMSwgMC43MiwgMC4xOF0sIDAuMjUpOyB9IH1cclxuICAgIGlmIChvLm1haW4pIHsgaWYgKFAuZmxhc2hUZXh0KSBLLnRhZyhiWzBdLCBiWzFdICsgMS4yLCBiWzJdLCBQLmZsYXNoVGV4dFswXSwgUC5mbGFzaFRleHRbMV0pOyBlbHNlIGlmIChQLnNlbnQpIEsudGFnKGJbMF0sIGJbMV0gKyAxLjIsIGJbMl0sIGAke1AucGFpZH0gcGFpZCwgJHtQLmR1cH0gaWdub3JlZGAsICdnb29kJyk7IGlmIChQLnNlbnQpIEsudGFnKGFbMF0sIGFbMV0gKyAwLjc1LCBhWzJdLCBgJHtQLnNlbnR9IHNlbnRgKTsgfSBjb25zdCBpZGxlID0gc2FnKDAuNSArIDAuMzQgKiBNYXRoLnNpbihvLnQgKiAwLjQpKTsgaWYgKCFQLmNhcHMubGVuZ3RoKSBLLnB1dCgnZ29uZG9sYScsIC4uLmlkbGUsIDAsIDAuNDUsIE1hdGguc2luKG8udCAqIDEuNykgKiAwLjA1LCAwLjgsIFdISVRFKTtcclxuICAgIGNvbnN0IGYgPSBvLnQgLSBQLmZsYXNoOyBpZiAoZiA+PSAwICYmIGYgPCAwLjYpIHsgY29uc3QgayA9IGYgPCAwLjA4ID8gMSA6IGYgPCAwLjE0ID8gMC4yNSA6IGYgPCAwLjIyID8gMC45IDogMSAtIChmIC0gMC4yMikgLyAwLjM4OyBLLnB1dCgnYm9sdCcsIC0xLjAsIDIuNywgLTguOSwgMCwgMC4yLCAwLjA2LCBbMS4zLCAxLjYsIDFdLCBbMSwgMC44NSwgMC4zNV0sIDEuNSAqIGspOyBLLmdsb3coLTEuMCwgMy4yLCAtOC44LCA2LjUsIFswLjc1LCAwLjgsIDFdLCAwLjU1ICogayk7IH0gfSxcclxuICBqdW5nbGUoSywgbykgeyBjb25zdCBIID0gby5zcG90cz8uaHV0cyA/PyBbXSwgcSA9IFMuYXNrLCBhID0gby50IC0gUy5hc2tBdDsgaWYgKCFxIHx8ICFILmxlbmd0aCkgcmV0dXJuOyBsZXQgZnJvbSA9IFtvLmhpbVswXSwgby5oaW1bMV0gKyAwLjEsIG8uaGltWzJdXTsgcS5odXRzLmZvckVhY2goKGgsIG4pID0+IHsgY29uc3QgdG8gPSBIW2ggJSBILmxlbmd0aF0sIHUgPSBjbGFtcCgoYSAtIG4gKiAwLjM1KSAvIDAuMzUpOyBpZiAodSA8PSAwKSByZXR1cm47IGNvbnN0IE4gPSA5OyBmb3IgKGxldCBpID0gMDsgaSA8IE4gKiB1OyBpKyspIHsgY29uc3QgdiA9IChpICsgMC41KSAvIE4sIHcgPSB2ICsgMC4wNjsgY29uc3QgZiA9IChrKSA9PiBbbWl4KGZyb21bMF0sIHRvWzBdLCBrKSwgTWF0aC5tYXgobWl4KGZyb21bMV0sIHRvWzFdICsgMC45NSwgayksIDApICsgTWF0aC5zaW4oayAqIE1hdGguUEkpICogMC43LCBtaXgoZnJvbVsyXSwgdG9bMl0sIGspXTsgSy5saW5lKGYodiAtIDAuMDUpLCBmKHcgLSAwLjAyKSwgMC4wMzUsIFsxLCAwLjcyLCAwLjJdLCAwLjUpOyB9IGlmICh1ID49IDEpIHsgSy5waW4odG9bMF0sIHRvWzFdICsgMC44NSwgdG9bMl0sIGEgKyBuLCBuID09PSBxLmh1dHMubGVuZ3RoIC0gMSA/IFJFRCA6IFlFTCwgMC42Mik7IEsudGFnKHRvWzBdLCB0b1sxXSArIDEuNzUsIHRvWzJdLCBxLm5hbWVzW25dLCBuID09PSBxLmh1dHMubGVuZ3RoIC0gMSA/ICdnb29kJyA6ICcnKTsgfSBmcm9tID0gW3RvWzBdLCB0b1sxXSArIDAuOTUsIHRvWzJdXTsgfSk7IH0sXHJcbiAgY2FtcDQoSywgbywgRSkgeyBmaXJlKEssIC0wLjUsIG8ueSgtMC41LCAtNy44KSwgLTcuOCwgby50LCAxLjEpOyBjb25zdCBOID0gWydGU0QgQW5hbHlzZXInLCAnV2luU2VjJywgJ1dEb2NTZW5zZScsICdXaW5Db252ZXJ0WCddLCBDID0gWycjZmY4YTVjJywgJyMyZjdmZDAnLCAnIzFmOWE2MicsICcjZmZjNDJlJ107IChvLnNwb3RzPy5ib3RzID8/IFtdKS5mb3JFYWNoKChbeCwgeSwgeiwgcl0sIGkpID0+IHsgSy5zaGFkZSh4LCB5LCB6LCAwLjQyKTsgY29uc3QgcCA9IEsucG9zKHgsIHksIHopLCB1ID0gSy51cCh6KSwgZyA9IGkgPT09IDEgJiYgby50IC0gUy5nYXRlQXQgPCAzOyByb2JvdChFLCB7IHg6IHBbMF0sIHk6IHBbMV0gKyAoZyAmJiBTLmdhdGUgPyBNYXRoLmFicyhNYXRoLnNpbihvLnQgKiA4KSkgKiAwLjE1IDogMCksIHo6IHBbMl0sIHlhdzogZyA/IDAuMiA6IHIgKyBNYXRoLnNpbihvLnQgKiAwLjggKyBpKSAqIDAuMywgdDogby50ICsgaSAqIDEuNywgbjogOCwgczogMC42MiAqIHUsIHBhaW50OiBoZXhMaW4oQ1tpXSksIGxvb2s6IFtNYXRoLnNpbihvLnQgKiAwLjkgKyBpICogMiksIDAuMV0sIGFybXM6IGkgPT09IDEgJiYgZyAmJiAhUy5nYXRlID8gW1stMC41LCAwLjUsIDAuMzVdLCBbMC41LCAwLjUsIDAuMzVdXSA6IFtbLTAuNDUsIC0wLjEyICsgMC4xICogTWF0aC5zaW4oby50ICogOSArIGkpLCAwLjRdLCBbMC40NSwgLTAuMTIgKyAwLjEgKiBNYXRoLmNvcyhvLnQgKiA5ICsgaSksIDAuNF1dLCBmcmllbmQ6IHRydWUgfSk7IGlmIChvLm1haW4pIEsudGFnKHgsIHkgKyAxLjM1LCB6LCBOW2ldLCBnID8gKFMuZ2F0ZSA/ICdnb29kJyA6ICdiYWQnKSA6ICcnKTsgfSk7IH0sXHJcbiAgY2l0eShLLCBvKSB7IGNvbnN0IHAgPSBvLnNwb3RzPy5saWdodDsgaWYgKHApIHsgY29uc3QgYSA9IG8udCAqIDAuNzsgZm9yIChjb25zdCBzIG9mIFswLCBNYXRoLlBJXSkgeyBjb25zdCBkID0gYSArIHMsIHUgPSBLLnVwKHBbMl0pOyBpZiAodSA+IDAuNCkgeyBjb25zdCBtID0gSy5wb3MocFswXSArIE1hdGguc2luKGQpICogMi42LCBwWzFdLCBwWzJdICsgTWF0aC5jb3MoZCkgKiAyLjYpOyBFX2JlYW0oby5FLCBtLCBkLCAyLjYpOyB9IH0gSy5nbG93KC4uLnAsIDAuOSwgWzEsIDAuODUsIDAuNV0sIDAuNik7IH0gZm9yIChsZXQgaSA9IDA7IGkgPCA0OyBpKyspIHsgY29uc3QgdSA9IChvLnQgKiAwLjA0ICsgaSAvIDQpICUgMSwgeCA9IG1peCgtNS4wLCAtMS42LCB1KSwgeiA9IC03LjIgKyBNYXRoLnNpbihpICogMiArIG8udCAqIDAuMikgKiAxLjEgKyBpICogMC43OyBLLnB1dCgnYm9hdCcsIHgsIFQgKyAwLjA0LCB6LCAwLCAwLjEsIE1hdGguc2luKG8udCAqIDIgKyBpKSAqIDAuMDYsIDAuNTUgKiBzbW9vdGgoMCwgMC4wOCwgdSkgKiBzbW9vdGgoMSwgMC45LCB1KSwgWzAuNzUsIDAuOCwgMC45NV0pOyBLLmdsb3coeCwgVCArIDAuNSwgeiwgMC41LCBbMSwgMC43NSwgMC4zNV0sIDAuNCAqIHNtb290aCgwLCAwLjA4LCB1KSAqIHNtb290aCgxLCAwLjksIHUpKTsgfVxyXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCA3OyBpKyspIHsgY29uc3QgdSA9IChvLnQgKiAwLjA5ICsgaSAvIDcpICUgMSwgdyA9IG1peCgzLjIsIDEzLjgsIHUpLCBxID0gby53YWxrKHcpOyBLLmdsb3cocVswXSArIChpICUgMiA/IDAuMjggOiAtMC4yOCksIHFbMV0gKyAwLjEyLCAtdywgMC4yMiwgaSAlIDIgPyBbMSwgMC4zLCAwLjJdIDogWzEsIDAuOSwgMC43XSwgMC44ICogc21vb3RoKDAsIDAuMDYsIHUpICogc21vb3RoKDEsIDAuOTQsIHUpKTsgfSBpZiAoUy5vZGQgPiAwLjYpIHsgSy5waW4oLTMuMCwgNS42LCAtMTIuMiwgby50LCBSRUQsIDEpOyBLLnRhZygtMy4wLCA3LjAsIC0xMi4yLCAnVGhhdCBvbmUgaXMgb2RkJywgJ2JhZCcpOyB9IH0sXHJcbiAgZWRnZShLLCBvKSB7IC8vIHRoZSB2aXNpdG9yIGRyYXdzOyB3aGF0ZXZlciBoZSBkcmF3cyBuZXh0IHRvIGdyb3dzXHJcbiAgICBjb25zdCBQID0gUy5saW5lOyBmb3IgKGxldCBpID0gMTsgaSA8IFAubGVuZ3RoOyBpKyspIGlmIChpICUgMyAhPT0gMCkgeyBjb25zdCBhID0gUFtpIC0gMV0sIGIgPSBQW2ldLCBkID0gTWF0aC5oeXBvdChiWzBdIC0gYVswXSwgYlsxXSAtIGFbMV0pOyBpZiAoZCA8IDIpIEsucHV0KCdzbGFiJywgKGFbMF0gKyBiWzBdKSAvIDIsIDAuMDMsIChhWzFdICsgYlsxXSkgLyAyLCAwLCAtTWF0aC5hdGFuMihiWzFdIC0gYVsxXSwgYlswXSAtIGFbMF0pLCAwLCBbZCAqIDEuMDUsIDAuMDIsIDAuMV0sIFJFRCk7IH1cclxuICAgIGZvciAobGV0IGkgPSA1OyBpIDwgUC5sZW5ndGg7IGkgKz0gNikgeyBjb25zdCBwID0gUFtpXSwgcSA9IFBbaSAtIDFdLCBkeCA9IHBbMF0gLSBxWzBdLCBkeiA9IHBbMV0gLSBxWzFdLCBsID0gTWF0aC5oeXBvdChkeCwgZHopIHx8IDEsIHMgPSAoaSAvIDYpICUgMiA8IDEgPyAxIDogLTEsIGggPSAoaSAqIDc5MTkpICUgOTcgLyA5Nywgc2lkZSA9IDEuMTUgKyBoICogMC42LCB4ID0gcFswXSAtIChkeiAvIGwpICogc2lkZSAqIHMsIHogPSBwWzFdICsgKGR4IC8gbCkgKiBzaWRlICogcywgdSA9IGJhY2tPdXQoY2xhbXAoKG8udCAtIHBbMl0pIC8gMC43KSk7IGlmIChNYXRoLmFicyh4KSA+IDYuMiB8fCB6ID4gLTEuOSB8fCB6IDwgLTIwKSBjb250aW51ZTsgY29uc3Qga2luZCA9IE1hdGguZmxvb3IoaSAvIDYpICUgNiwgYyA9IFtbMC4zNSwgMC42OCwgMC4zXSwgWzAuMiwgMC41NSwgMC42XSwgWzAuOTUsIDAuNTUsIDAuMzVdLCBbMC41NSwgMC40LCAwLjhdXVtNYXRoLmZsb29yKGggKiA0KV07IEsuc2hhZGUoeCwgMCwgeiwgMC41NSAqIHUsIDAuNCk7IGlmIChraW5kID09PSAwIHx8IGtpbmQgPT09IDMpIEsucHV0KCdkdHJlZScsIHgsIDAsIHosIDAsIGggKiA2LCAwLCAoMS4xNSArIGggKiAwLjYpICogdSk7IGVsc2UgaWYgKGtpbmQgPT09IDEpIEsucHV0KCdoaWxsJywgeCwgMCwgeiwgMCwgaCAqIDYsIDAsICgwLjk1ICsgaCAqIDAuNSkgKiB1LCBjKTsgZWxzZSBpZiAoa2luZCA9PT0gMikgSy5wdXQoJ2RodXQnLCB4LCAwLCB6LCAwLCBoIC0gMC41LCAwLCAxLjI1ICogdSwgWzAuOSwgMC4xMiwgMC4wNV0pOyBlbHNlIGlmIChraW5kID09PSA0KSBLLnB1dCgnZGZsYWcnLCB4LCAwLCB6LCAwLCAwLjIsIDAsIDEuMyAqIHUsIGMpOyBlbHNlIHsgSy5wdXQoJ2hpbGwnLCB4LCAwLCB6LCAwLCBoICogNiwgMCwgMC42ICogdSwgYyk7IEsucHV0KCdkdHJlZScsIHggKyAwLjc1LCAwLCB6ICsgMC4yLCAwLCBoICogMywgMCwgMC43ICogdSk7IH0gfVxyXG4gICAgY29uc3QgZSA9IFBbUC5sZW5ndGggLSAxXTsgaWYgKGUpIEsucHV0KCdwZW5jaWwnLCBlWzBdLCAwLjA1LCBlWzFdLCAtMC4zNSwgMCwgLTAuNSwgMS4yNSk7IH0sXHJcbn07XHJcbmZ1bmN0aW9uIEVfYmVhbShFLCBtLCBkLCByKSB7IEUuZ2xvdyh0cnMobVswXSwgbVsxXSwgbVsyXSwgLU1hdGguUEkgLyAyLCBkLCAwLCAwLjc1LCByLCAxKSwgWzEsIDAuODgsIDAuNl0sIDAsIDEsIDAuMTIsIDAuNiwgMC4zNCk7IH1cclxuZXhwb3J0IHsgaWRzLCBSRUQsIFlFTCB9O1xyXG4iLCAiLy8gQSB0d28tcGFzcyBhc3NlbWJsZXIgZm9yIFNJQywgYSBjb21wdXRlciB0aGF0IG9ubHkgZXhpc3RzIGluIGEgdGV4dGJvb2suXG4vLyBQYXNzIG9uZSBnaXZlcyBldmVyeSBsYWJlbCBhbiBhZGRyZXNzLCBwYXNzIHR3byB0dXJucyBlYWNoIGxpbmUgaW50byBvYmplY3QgY29kZS5cbmV4cG9ydCBjb25zdCBPUFMgPSB7IEFERDogMHgxOCwgQU5EOiAweDQwLCBDT01QOiAweDI4LCBESVY6IDB4MjQsIEo6IDB4M2MsIEpFUTogMHgzMCwgSkdUOiAweDM0LCBKTFQ6IDB4MzgsIEpTVUI6IDB4NDgsIExEQTogMHgwMCwgTERDSDogMHg1MCwgTERMOiAweDA4LCBMRFg6IDB4MDQsIE1VTDogMHgyMCwgT1I6IDB4NDQsIFJEOiAweGQ4LCBSU1VCOiAweDRjLCBTVEE6IDB4MGMsIFNUQ0g6IDB4NTQsIFNUTDogMHgxNCwgU1RTVzogMHhlOCwgU1RYOiAweDEwLCBTVUI6IDB4MWMsIFREOiAweGUwLCBUSVg6IDB4MmMsIFdEOiAweGRjIH07XG5jb25zdCBESVIgPSBuZXcgU2V0KFsnU1RBUlQnLCAnRU5EJywgJ0JZVEUnLCAnV09SRCcsICdSRVNCJywgJ1JFU1cnXSksIGhleCA9IChuLCB3KSA9PiAobiA+Pj4gMCkudG9TdHJpbmcoMTYpLnRvVXBwZXJDYXNlKCkucGFkU3RhcnQodywgJzAnKS5zbGljZSgtdyk7XG4vLyB0aGUgcmVnaXN0ZXIgZWFjaCBpbnN0cnVjdGlvbiB3cml0ZXMgdG9cbmV4cG9ydCBjb25zdCBSRUcgPSB7IEFERDogJ0EnLCBBTkQ6ICdBJywgRElWOiAnQScsIExEQTogJ0EnLCBMRENIOiAnQScsIE1VTDogJ0EnLCBPUjogJ0EnLCBSRDogJ0EnLCBTVUI6ICdBJywgTERYOiAnWCcsIFRJWDogJ1gnLCBMREw6ICdMJywgSlNVQjogJ0wnLCBDT01QOiAnU1cnLCBURDogJ1NXJywgSjogJ1BDJywgSkVROiAnUEMnLCBKR1Q6ICdQQycsIEpMVDogJ1BDJywgUlNVQjogJ1BDJyB9O1xuY29uc3QgcmVhZCA9IChyYXcpID0+IHsgY29uc3QgdCA9IHJhdy5yZXBsYWNlKC9cXC4uKiQvLCAnJykudHJpbSgpLnNwbGl0KC9cXHMrLykuZmlsdGVyKEJvb2xlYW4pOyBpZiAoIXQubGVuZ3RoKSByZXR1cm4gbnVsbDsgY29uc3QgdXAgPSAocykgPT4gcz8udG9VcHBlckNhc2UoKSwgYmFyZSA9IHVwKHRbMF0pIGluIE9QUyB8fCBESVIuaGFzKHVwKHRbMF0pKTsgY29uc3QgW2xhYmVsLCBvcCwgLi4ucmVzdF0gPSBiYXJlID8gWycnLCAuLi50XSA6IHQ7IHJldHVybiB7IGxhYmVsOiB1cChsYWJlbCksIG9wOiB1cChvcCksIGFyZzogcmVzdC5qb2luKCcnKSB9OyB9O1xuY29uc3QgYnl0ZXMgPSAoYSkgPT4geyBjb25zdCBtID0gYS5tYXRjaCgvXihbY3hdKScoLiopJyQvaSk7IHJldHVybiAhbSA/IG51bGwgOiBtWzFdLnRvVXBwZXJDYXNlKCkgPT09ICdDJyA/IFsuLi5tWzJdXS5tYXAoKGMpID0+IGhleChjLmNoYXJDb2RlQXQoMCksIDIpKS5qb2luKCcnKSA6IG1bMl0udG9VcHBlckNhc2UoKTsgfTtcbmV4cG9ydCBmdW5jdGlvbiBhc3NlbWJsZSh0ZXh0KSB7XG4gIGNvbnN0IGxpbmVzID0gdGV4dC5zcGxpdCgnXFxuJykubWFwKHJlYWQpLCBtYXAgPSBuZXcgTWFwKCksIG91dCA9IFtdOyBsZXQgYXQgPSAweDEwMDA7XG4gIGZvciAoY29uc3QgbCBvZiBsaW5lcykgeyAvLyBwYXNzIG9uZTogYSBtYXAgb2YgdGhlIGxhYmVsc1xuICAgIGlmICghbCkgeyBvdXQucHVzaCh7fSk7IGNvbnRpbnVlOyB9IGlmIChsLm9wID09PSAnU1RBUlQnKSB7IGF0ID0gcGFyc2VJbnQobC5hcmcsIDE2KSB8fCAwOyBvdXQucHVzaCh7IGFkZHI6IGhleChhdCwgNCkgfSk7IGNvbnRpbnVlOyB9XG4gICAgaWYgKGwubGFiZWwpIG1hcC5zZXQobC5sYWJlbCwgYXQpOyBvdXQucHVzaCh7IGFkZHI6IGhleChhdCwgNCkgfSk7XG4gICAgY29uc3QgbiA9IHBhcnNlSW50KGwuYXJnLCAxMCkgfHwgMDsgYXQgKz0gbC5vcCBpbiBPUFMgfHwgbC5vcCA9PT0gJ1dPUkQnID8gMyA6IGwub3AgPT09ICdSRVNXJyA/IDMgKiBuIDogbC5vcCA9PT0gJ1JFU0InID8gbiA6IGwub3AgPT09ICdCWVRFJyA/IChieXRlcyhsLmFyZyk/Lmxlbmd0aCA/PyAwKSAvIDIgOiAwO1xuICB9XG4gIGxpbmVzLmZvckVhY2goKGwsIGkpID0+IHsgLy8gcGFzcyB0d286IHRyYW5zbGF0ZSwgbm93IHRoYXQgZXZlcnkgcGxhY2UgaXMga25vd25cbiAgICBpZiAoIWwgfHwgWydTVEFSVCcsICdFTkQnLCAnUkVTQicsICdSRVNXJ10uaW5jbHVkZXMobC5vcCkpIHJldHVybjsgY29uc3QgbyA9IG91dFtpXTtcbiAgICBpZiAobC5vcCA9PT0gJ1dPUkQnKSBvLmNvZGUgPSBoZXgocGFyc2VJbnQobC5hcmcsIDEwKSB8fCAwLCA2KTsgZWxzZSBpZiAobC5vcCA9PT0gJ0JZVEUnKSB7IG8uY29kZSA9IGJ5dGVzKGwuYXJnKTsgaWYgKCFvLmNvZGUpIG8uZXJyID0gJ25lZWRzIENcdTIwMTlcdTIwMjZcdTIwMTkgb3IgWFx1MjAxOVx1MjAyNlx1MjAxOSc7IH1cbiAgICBlbHNlIGlmICghKGwub3AgaW4gT1BTKSkgby5lcnIgPSBsLm9wID8gYCR7bC5vcH0/IG5vIHN1Y2ggaW5zdHJ1Y3Rpb25gIDogJ25lZWRzIGFuIGluc3RydWN0aW9uJztcbiAgICBlbHNlIGlmIChsLm9wID09PSAnUlNVQicpIHsgby5jb2RlID0gJzRDMDAwMCc7IG8ucmVnID0gJ1BDJzsgfSBlbHNlIHsgY29uc3QgeCA9IC8sWCQvaS50ZXN0KGwuYXJnKSwgbmFtZSA9IGwuYXJnLnJlcGxhY2UoLyxYJC9pLCAnJykudG9VcHBlckNhc2UoKTsgaWYgKCFtYXAuaGFzKG5hbWUpKSBvLmVyciA9IG5hbWUgPyBgJHtuYW1lfSBpc25cdTIwMTl0IG9uIHRoZSBtYXBgIDogJ3doZXJlIHRvPyc7IGVsc2UgeyBvLmNvZGUgPSBoZXgoKE9QU1tsLm9wXSA8PCAxNikgfCAoeCA/IDB4ODAwMCA6IDApIHwgbWFwLmdldChuYW1lKSwgNik7IG8ucmVnID0gUkVHW2wub3BdOyB9IH1cbiAgfSk7XG4gIHJldHVybiB7IGxpbmVzOiBvdXQsIG1hcDogWy4uLm1hcF0ubWFwKChbaywgdl0pID0+IFtrLCBoZXgodiwgNCldKSwgc2l6ZTogYXQgfTtcbn1cbiIsICIvLyBUaGUgcmVjb21tZW5kZXIgZnJvbSB0aGUgY29sbGVnZSBwcm9qZWN0LCBzbWFsbCBlbm91Z2ggZm9yIGEgcGFnZTogVEYtSURGIG92ZXJcbi8vIGdlbnJlcywgbmVhcmVzdCBuZWlnaGJvdXJzIGJ5IGNvc2luZSwgdGhlIGNsb3Nlc3QgdGVuIHB1dCBpbiBvcmRlciBvZiByYW5rLlxubGV0IEQgPSBudWxsO1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGxvYWQodXJsKSB7XG4gIGlmIChEKSByZXR1cm4gRDsgY29uc3QgciA9IGF3YWl0IGZldGNoKHVybCk7IGlmICghci5vaykgdGhyb3cgbmV3IEVycm9yKCdubyBsaXN0Jyk7IGNvbnN0IFtoZWFkLCAuLi5yb3dzXSA9IChhd2FpdCByLnRleHQoKSkuc3BsaXQoJ1xcbicpLCBnZW5yZXMgPSBoZWFkLnNwbGl0KCdcXHQnKSwgQSA9ICdBQkNERUZHSElKS0xNTk9QUVJTVFVWV1hZWmFiY2RlZmdoaWprbG1ub3BxcnN0dXZ3eHl6MDEyMzQ1Njc4OSEjJCUmKCkqKywtLi86Ozw9Pj9AXl97fH1+JztcbiAgY29uc3QgbGlzdCA9IHJvd3MubWFwKChsKSA9PiB7IGNvbnN0IFt0aXRsZSwgZywgc2NvcmUsIHJhbmtdID0gbC5zcGxpdCgnXFx0Jyk7IHJldHVybiB7IHRpdGxlLCBnOiBbLi4uZ10ubWFwKChjKSA9PiBBLmluZGV4T2YoYykpLCBzY29yZSwgcmFuazogK3JhbmsgfTsgfSksIGRmID0gbmV3IEZsb2F0MzJBcnJheShnZW5yZXMubGVuZ3RoKTsgZm9yIChjb25zdCBhIG9mIGxpc3QpIGZvciAoY29uc3QgZyBvZiBhLmcpIGRmW2ddKys7XG4gIGNvbnN0IGlkZiA9IGRmLm1hcCgobikgPT4gTWF0aC5sb2coKDEgKyBsaXN0Lmxlbmd0aCkgLyAoMSArIG4pKSArIDEpOyBmb3IgKGNvbnN0IGEgb2YgbGlzdCkgYS5sZW4gPSBNYXRoLnNxcnQoYS5nLnJlZHVjZSgocywgZykgPT4gcyArIGlkZltnXSAqKiAyLCAwKSk7XG4gIHJldHVybiAoRCA9IHsgbGlzdCwgZ2VucmVzLCBpZGYgfSk7XG59XG5jb25zdCBwbGFpbiA9IChzKSA9PiBzLnRvTG93ZXJDYXNlKCkubm9ybWFsaXplKCdORktEJykucmVwbGFjZSgvW15hLXowLTkgXSsvZywgJyAnKS5yZXBsYWNlKC9cXHMrL2csICcgJykudHJpbSgpO1xuZXhwb3J0IGZ1bmN0aW9uIGZpbmQocSkgeyBjb25zdCBwID0gcGxhaW4ocSk7IGlmICghcCB8fCAhRCkgcmV0dXJuIG51bGw7IGNvbnN0IGhpdCA9IChmKSA9PiBELmxpc3QuZmluZCgoYSkgPT4gZihwbGFpbihhLnRpdGxlKSkpOyByZXR1cm4gaGl0KCh0KSA9PiB0ID09PSBwKSA/PyBoaXQoKHQpID0+IHQuc3RhcnRzV2l0aChwKSkgPz8gaGl0KCh0KSA9PiB0LmluY2x1ZGVzKHApKSA/PyBoaXQoKHQpID0+IHAuc3BsaXQoJyAnKS5ldmVyeSgodykgPT4gdC5pbmNsdWRlcyh3KSkpID8/IG51bGw7IH1cbmV4cG9ydCBmdW5jdGlvbiBhbGlrZShhLCBuID0gNSkge1xuICBjb25zdCBuZWFyID0gRC5saXN0LmZpbHRlcigoYikgPT4gYiAhPT0gYSkubWFwKChiKSA9PiB7IGxldCBzID0gMDsgZm9yIChjb25zdCBnIG9mIGIuZykgaWYgKGEuZy5pbmNsdWRlcyhnKSkgcyArPSBELmlkZltnXSAqKiAyOyByZXR1cm4gW3MgLyAoYS5sZW4gKiBiLmxlbiksIGJdOyB9KS5zb3J0KCh4LCB5KSA9PiB5WzBdIC0geFswXSkuc2xpY2UoMCwgMTApO1xuICByZXR1cm4gbmVhci5tYXAoKHgpID0+IHhbMV0pLnNvcnQoKHgsIHkpID0+IHgucmFuayAtIHkucmFuaykuc2xpY2UoMCwgbik7XG59XG5leHBvcnQgY29uc3Qgc2hhcmVkID0gKGEsIGIpID0+IGEuZy5maWx0ZXIoKGcpID0+IGIuZy5pbmNsdWRlcyhnKSkubWFwKChnKSA9PiBELmdlbnJlc1tnXSk7XG4iLCAiLy8gVHVybnMgdGhlIHZpc2l0b3IncyBwb2ludGVyIGFuZCBzY3JvbGxpbmcgaW50byBmb3VyIG51bWJlcnMsIHRlbiB0aW1lcyBhXHJcbi8vIHNlY29uZDogc3BlZWQsIGhvdyBzaGFycGx5IHRoZSBwb2ludGVyIHR1cm5zLCBzY3JvbGwgc3BlZWQsIGFuZCByZXZlcnNhbHMuXHJcbi8vIEtlcHQgaW4gbWVtb3J5IG9ubHkuIE5vdGhpbmcgaXMgc3RvcmVkIG9yIHNlbnQuXHJcbmV4cG9ydCBmdW5jdGlvbiB3YXRjaCgpIHtcclxuICBjb25zdCByb3dzID0gW10sIG5vdyA9IHsgeDogbnVsbCwgeTogbnVsbCwgZGlzdDogMCwgdHVybjogMCwgc2Nyb2xsOiAwLCBmbGlwczogMCwgYW5nOiBudWxsLCBkaXI6IDAsIHN5OiB3aW5kb3cuc2Nyb2xsWSB9LCByZWNlbnQgPSBbXTtcclxuICBhZGRFdmVudExpc3RlbmVyKCdwb2ludGVybW92ZScsIChlKSA9PiB7XHJcbiAgICBpZiAobm93LnggIT09IG51bGwpIHsgY29uc3QgZHggPSBlLmNsaWVudFggLSBub3cueCwgZHkgPSBlLmNsaWVudFkgLSBub3cueSwgZCA9IE1hdGguaHlwb3QoZHgsIGR5KTsgaWYgKGQgPiAyKSB7IGNvbnN0IGEgPSBNYXRoLmF0YW4yKGR5LCBkeCk7IGlmIChub3cuYW5nICE9PSBudWxsKSB7IGxldCB0ID0gTWF0aC5hYnMoYSAtIG5vdy5hbmcpOyBpZiAodCA+IE1hdGguUEkpIHQgPSAyICogTWF0aC5QSSAtIHQ7IG5vdy50dXJuICs9IHQ7IGlmICh0ID4gMi4yKSBub3cuZmxpcHMrKzsgfSBub3cuYW5nID0gYTsgbm93LmRpc3QgKz0gZDsgfSB9XHJcbiAgICBub3cueCA9IGUuY2xpZW50WDsgbm93LnkgPSBlLmNsaWVudFk7XHJcbiAgfSwgeyBwYXNzaXZlOiB0cnVlIH0pO1xyXG4gIGFkZEV2ZW50TGlzdGVuZXIoJ3Njcm9sbCcsICgpID0+IHsgY29uc3QgZCA9IHdpbmRvdy5zY3JvbGxZIC0gbm93LnN5OyBub3cuc3kgPSB3aW5kb3cuc2Nyb2xsWTsgbm93LnNjcm9sbCArPSBNYXRoLmFicyhkKTsgY29uc3QgcyA9IE1hdGguc2lnbihkKTsgaWYgKHMgJiYgbm93LmRpciAmJiBzICE9PSBub3cuZGlyKSBub3cuZmxpcHMrKzsgaWYgKHMpIG5vdy5kaXIgPSBzOyB9LCB7IHBhc3NpdmU6IHRydWUgfSk7XHJcbiAgY29uc3QgYXBpID0ge1xyXG4gICAgcm93cywgb3duOiAwLCBib29zdDogMCxcclxuICAgIHRpY2soKSB7XHJcbiAgICAgIGNvbnN0IGIgPSBhcGkuYm9vc3Q7IGlmIChiKSBhcGkuYm9vc3QgPSBNYXRoLm1heCgwLCBiIC0gMSk7XHJcbiAgICAgIGNvbnN0IHYgPSBbTWF0aC5sb2cxcCgobm93LmRpc3QgKyBiICogOTApIC8gMTIpLCBNYXRoLm1pbig2LCBub3cudHVybiArIGIgKiAwLjcpLCBNYXRoLmxvZzFwKChub3cuc2Nyb2xsICsgYiAqIDI1KSAvIDEyKSwgTWF0aC5taW4oNSwgbm93LmZsaXBzICsgKGIgPyAyIDogMCkpXTsgbm93LmRpc3QgPSBub3cudHVybiA9IG5vdy5zY3JvbGwgPSBub3cuZmxpcHMgPSAwO1xyXG4gICAgICByZWNlbnQucHVzaCh2KTsgaWYgKHJlY2VudC5sZW5ndGggPiA0KSByZWNlbnQuc2hpZnQoKTtcclxuICAgICAgaWYgKCFiICYmIHYuc29tZSgocSkgPT4gcSA+IDApKSB7IHJvd3MucHVzaCh2KTsgYXBpLm93bisrOyBpZiAocm93cy5sZW5ndGggPiA1MTIpIHJvd3Muc2hpZnQoKTsgfVxyXG4gICAgICByZXR1cm4gcmVjZW50LnJlZHVjZSgobSwgcikgPT4gbS5tYXAoKHEsIGkpID0+IHEgKyByW2ldIC8gcmVjZW50Lmxlbmd0aCksIFswLCAwLCAwLCAwXSk7XHJcbiAgICB9LFxyXG4gIH07XHJcbiAgcmV0dXJuIGFwaTtcclxufVxyXG4vLyBjYWxtLCB0eXBpY2FsIG1vdmVtZW50LCB1c2VkIHRvIHRvcCB1cCB0aGUgdHJhaW5pbmcgc2V0IGZvciBuZXcgYXJyaXZhbHNcclxuZXhwb3J0IGZ1bmN0aW9uIHR5cGljYWwobiwgcm5kID0gTWF0aC5yYW5kb20pIHtcclxuICBjb25zdCBnID0gKCkgPT4gTWF0aC5zcXJ0KC0yICogTWF0aC5sb2cocm5kKCkgKyAxZS05KSkgKiBNYXRoLmNvcygyICogTWF0aC5QSSAqIHJuZCgpKSwgb3V0ID0gW107XHJcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCBuOyBpKyspIHsgY29uc3Qgc3RpbGwgPSBybmQoKSA8IDAuMywgc2MgPSBybmQoKSA8IDAuNDU7IG91dC5wdXNoKFtzdGlsbCA/IDAgOiBNYXRoLm1heCgwLCAxLjMgKyBnKCkgKiAwLjYpLCBzdGlsbCA/IDAgOiBNYXRoLm1heCgwLCAwLjQ1ICsgZygpICogMC4zNSksIHNjID8gTWF0aC5tYXgoMCwgMS45ICsgZygpICogMC42KSA6IDAsIHJuZCgpIDwgMC4wNiA/IDEgOiAwXSk7IH1cclxuICByZXR1cm4gb3V0O1xyXG59XHJcbiIsICIvLyBJc29sYXRpb24gRm9yZXN0IChMaXUsIFRpbmcgYW5kIFpob3UsIDIwMDgpLiBSYW5kb20gc3BsaXRzIGlzb2xhdGUgb2RkIHBvaW50c1xyXG4vLyBpbiBmZXdlciBzdGVwcyB0aGFuIG9yZGluYXJ5IG9uZXM7IHRoZSBhdmVyYWdlIHBhdGggbGVuZ3RoIGJlY29tZXMgdGhlIHNjb3JlLlxyXG5jb25zdCBFVUxFUiA9IDAuNTc3MjE1NjY0OTtcclxuZXhwb3J0IGNvbnN0IGF2Z1BhdGggPSAobikgPT4gKG4gPD0gMSA/IDAgOiBuID09PSAyID8gMSA6IDIgKiAoTWF0aC5sb2cobiAtIDEpICsgRVVMRVIpIC0gKDIgKiAobiAtIDEpKSAvIG4pO1xyXG5cclxuZnVuY3Rpb24gZ3Jvdyhyb3dzLCBkZXB0aCwgbGltaXQsIHJuZCkge1xyXG4gIGlmIChkZXB0aCA+PSBsaW1pdCB8fCByb3dzLmxlbmd0aCA8PSAxKSByZXR1cm4geyBzaXplOiByb3dzLmxlbmd0aCB9O1xyXG4gIGNvbnN0IGRpbXMgPSByb3dzWzBdLmxlbmd0aCwgc3RhcnQgPSAocm5kKCkgKiBkaW1zKSB8IDA7XHJcbiAgZm9yIChsZXQgayA9IDA7IGsgPCBkaW1zOyBrKyspIHtcclxuICAgIGNvbnN0IGYgPSAoc3RhcnQgKyBrKSAlIGRpbXM7IGxldCBsbyA9IEluZmluaXR5LCBoaSA9IC1JbmZpbml0eTtcclxuICAgIGZvciAoY29uc3QgciBvZiByb3dzKSB7IGlmIChyW2ZdIDwgbG8pIGxvID0gcltmXTsgaWYgKHJbZl0gPiBoaSkgaGkgPSByW2ZdOyB9XHJcbiAgICBpZiAoaGkgLSBsbyA8IDFlLTkpIGNvbnRpbnVlO1xyXG4gICAgY29uc3QgYXQgPSBsbyArIHJuZCgpICogKGhpIC0gbG8pLCBsID0gW10sIHIgPSBbXTsgZm9yIChjb25zdCB4IG9mIHJvd3MpICh4W2ZdIDwgYXQgPyBsIDogcikucHVzaCh4KTtcclxuICAgIGlmICghbC5sZW5ndGggfHwgIXIubGVuZ3RoKSBjb250aW51ZTtcclxuICAgIHJldHVybiB7IGYsIGF0LCBsOiBncm93KGwsIGRlcHRoICsgMSwgbGltaXQsIHJuZCksIHI6IGdyb3cociwgZGVwdGggKyAxLCBsaW1pdCwgcm5kKSB9O1xyXG4gIH1cclxuICByZXR1cm4geyBzaXplOiByb3dzLmxlbmd0aCB9O1xyXG59XHJcbmV4cG9ydCBmdW5jdGlvbiB0cmFpbihyb3dzLCB7IHRyZWVzID0gNjQsIHNhbXBsZSA9IDY0LCBybmQgPSBNYXRoLnJhbmRvbSB9ID0ge30pIHtcclxuICBjb25zdCBuID0gTWF0aC5taW4oc2FtcGxlLCByb3dzLmxlbmd0aCksIGxpbWl0ID0gTWF0aC5jZWlsKE1hdGgubG9nMihNYXRoLm1heCgyLCBuKSkpLCBmb3Jlc3QgPSBbXTtcclxuICBmb3IgKGxldCB0ID0gMDsgdCA8IHRyZWVzOyB0KyspIHsgY29uc3QgcGljayA9IHJvd3Muc2xpY2UoKTsgZm9yIChsZXQgaSA9IDA7IGkgPCBuOyBpKyspIHsgY29uc3QgaiA9IGkgKyAoKHJuZCgpICogKHBpY2subGVuZ3RoIC0gaSkpIHwgMCk7IFtwaWNrW2ldLCBwaWNrW2pdXSA9IFtwaWNrW2pdLCBwaWNrW2ldXTsgfSBmb3Jlc3QucHVzaChncm93KHBpY2suc2xpY2UoMCwgbiksIDAsIGxpbWl0LCBybmQpKTsgfVxyXG4gIHJldHVybiB7IGZvcmVzdCwgbm9ybTogYXZnUGF0aChuKSwgbiB9O1xyXG59XHJcbmV4cG9ydCBmdW5jdGlvbiB3YWxrKHRyZWUsIHgpIHsgY29uc3QgcGF0aCA9IFtdOyBsZXQgbm9kZSA9IHRyZWUsIGRlcHRoID0gMDsgd2hpbGUgKG5vZGUuZiAhPT0gdW5kZWZpbmVkKSB7IGNvbnN0IGxlZnQgPSB4W25vZGUuZl0gPCBub2RlLmF0OyBwYXRoLnB1c2gobGVmdCA/IDAgOiAxKTsgbm9kZSA9IGxlZnQgPyBub2RlLmwgOiBub2RlLnI7IGRlcHRoKys7IH0gcmV0dXJuIHsgcGF0aCwgbGVuZ3RoOiBkZXB0aCArIGF2Z1BhdGgobm9kZS5zaXplKSB9OyB9XHJcbmV4cG9ydCBmdW5jdGlvbiBzY29yZShtb2RlbCwgeCkgeyBsZXQgcyA9IDA7IGZvciAoY29uc3QgdCBvZiBtb2RlbC5mb3Jlc3QpIHMgKz0gd2Fsayh0LCB4KS5sZW5ndGg7IHJldHVybiAyICoqICgtcyAvIG1vZGVsLmZvcmVzdC5sZW5ndGggLyBtb2RlbC5ub3JtKTsgfVxyXG4iLCAiLy8gVGhlIHJvYm90J3MgdG95IHF1ZXJ5IGVuZ2luZTogVEYtSURGIG92ZXIgd29yZHMgYW5kIGxldHRlciB0cmlwbGVzLCBydW4gaW5cclxuLy8gdGhlIGJyb3dzZXIgYWdhaW5zdCB0aGUgZmFjdHMgYmVsb3cuIFtrZXl3b3JkcywgYW5zd2VyLCBzcWwsIHRoZSBmZXcgd29yZHMgd3JpdHRlbiBvbiB0aGUgc2xpcF1cclxuZXhwb3J0IGNvbnN0IEZBQ1RTID0gW1xyXG4gIFsnd2hvIGlzIGFyeWFuIGFib3V0IGludHJvZHVjZSB5b3Vyc2VsZiBzdW1tYXJ5IG5hbWUgYmFja2dyb3VuZCBiaW8nLCAnQXJ5YW4gU2hyaXZhc3RhdiwgYW4gQUkgZW5naW5lZXIgaW4gUHVuZSB3aG8gc2hpcHMgcHJvZHVjdGlvbiBmaW50ZWNoIHN5c3RlbXMuJywgXCJTRUxFQ1QgbmFtZSwgcm9sZSwgY2l0eSBGUk9NIHBlb3BsZSBXSEVSRSBpZCA9IDFcIiwgJ0FJIGVuZ2luZWVyLCBQdW5lJ10sXHJcbiAgWydzdHVkeSBzdHVkaWVkIGNvbGxlZ2UgdW5pdmVyc2l0eSBkZWdyZWUgZWR1Y2F0aW9uIHNjaG9vbCBuaXQgZ29hIGdwYSBncmFkZSBidGVjaCBncmFkdWF0ZScsICdCLlRlY2ggaW4gQ29tcHV0ZXIgU2NpZW5jZSBhbmQgRW5naW5lZXJpbmcgYXQgTklUIEdvYSwgMjAyMCB0byAyMDI0LiBHUEEgOC45MyBvdXQgb2YgMTAuJywgJ1NFTEVDVCBzY2hvb2wsIGRlZ3JlZSwgZ3BhIEZST00gZWR1Y2F0aW9uJywgJ05JVCBHb2EsIEdQQSA4LjkzJ10sXHJcbiAgWyd3b3JrIGpvYiBjb21wYW55IGVtcGxveWVyIGN1cnJlbnQgcm9sZSB0aXRsZSBwb3NpdGlvbiB3aW5qaXQgZG9pbmcgbm93JywgJ1Byb2plY3QgRW5naW5lZXIgKFNERS0yKSBhbmQgQUkgSW5pdGlhdGl2ZSBMZWFkIGF0IFdpbmppdCBUZWNobm9sb2dpZXMuIEpvaW5lZCBKdW5lIDIwMjQsIHByb21vdGVkIEFwcmlsIDIwMjYuJywgJ1NFTEVDVCB0aXRsZSwgY29tcGFueSwgc2luY2UgRlJPTSBqb2JzIFdIRVJFIHVudGlsIElTIE5VTEwnLCAnU0RFLTIgYXQgV2luaml0J10sXHJcbiAgWydleHBlcmllbmNlIHllYXJzIGxvbmcgY2FyZWVyIGhpc3Rvcnkgc2VuaW9yaXR5JywgJzIuNSsgeWVhcnMgYnVpbGRpbmcgcHJvZHVjdGlvbiBzeXN0ZW1zIHNpbmNlIEp1bmUgMjAyNCwgYWZ0ZXIgdHdvIGludGVybnNoaXBzLicsICdTRUxFQ1Qgc3VtKHllYXJzKSBGUk9NIGpvYnMnLCAnMi41KyB5ZWFycyddLFxyXG4gIFsnd29uIHdpbiB3aW5zIHdpbm5lciB3aW5uaW5nIGhhY2thdGhvbiBoYWNrYXRob25zIHByaXplIGF3YXJkIGF3YXJkcyBmaXJzdCBwbGFjZSBoYWNrYWkgaWl0IGJvbWJheSB0cmF2ZWwgYXNzaXN0YW50IGFjaGlldmVtZW50IGFueXRoaW5nJywgJ1llcy4gRmlyc3QgcGxhY2UgYXQgSGFja0FJLCBJSVQgQm9tYmF5IFRlY2hmZXN0LCBpbiBEZWNlbWJlciAyMDIzLCB3aXRoIGFuIEFJIHRyYXZlbCBhc3Npc3RhbnQuIDgxOCBwZW9wbGUgZW50ZXJlZC4nLCBcIlNFTEVDVCBldmVudCwgcGxhY2UgRlJPTSBjb250ZXN0cyBPUkRFUiBCWSBwbGFjZSBMSU1JVCAxXCIsICcxc3QgYXQgSGFja0FJJ10sXHJcbiAgWydjdGYgY2FwdHVyZSBmbGFnIHNlY3VyaXR5IGN5YmVyc2VjdXJpdHkgaGFjayBoYWNrZXIgaGFja2luZyBjb250ZXN0IHZhcHQnLCAnRmlyc3QgcGxhY2UgaW4gYSAxNC1ob3VyIENhcHR1cmUgdGhlIEZsYWcgY29udGVzdCBhdCBHb2EgQ29sbGVnZSBvZiBFbmdpbmVlcmluZyBpbiBBcHJpbCAyMDI0LiBBdCB3b3JrLCBXaW5TZWMgY2hlY2tzIGNvZGUgYmVmb3JlIGV2ZXJ5IHB1c2guJywgXCJTRUxFQ1QgZXZlbnQsIHBsYWNlIEZST00gY29udGVzdHMgV0hFUkUga2luZCA9ICdzZWN1cml0eSdcIiwgJzFzdCBwbGFjZSddLFxyXG4gIFsnZGF0YSBzY2llbmNlIHNjaWVudGlzdCBkYXRhdGhvbiBkYXRhdGhvbnMgYW5hbHlzaXMgcmVjb21tZW5kZXIgc2VudGltZW50IGthZ2dsZSBzdGF0aXN0aWNzIHBhbmRhcycsICdUaGlyZCBwbGFjZSBhdCB0d28gZGF0YXRob25zLCBCSVRTIFBpbGFuaSBpbiAyMDIyIGFuZCBJSVQgQkhVIGluIDIwMjMsIHBsdXMgcmVjb21tZW5kZXIgYW5kIHNlbnRpbWVudCBwcm9qZWN0cy4nLCBcIlNFTEVDVCBldmVudCwgcGxhY2UgRlJPTSBjb250ZXN0cyBXSEVSRSBraW5kID0gJ2RhdGF0aG9uJ1wiLCAnM3JkLCB0d2ljZSddLFxyXG4gIFsnaWNwYyBsZWV0Y29kZSBjb21wZXRpdGl2ZSBwcm9ncmFtbWluZyBhbGdvcml0aG0gYWxnb3JpdGhtcyBkYXRhIHN0cnVjdHVyZXMgZHNhIGNvZGluZyByYXRpbmcga25pZ2h0IHByb2JsZW1zJywgJ0lDUEMgQXNpYSBBbXJpdGFwdXJpIHJlZ2lvbmFsaXN0LCB0b3AgMjI4IG9mIDMsMzY4IHRlYW1zLiBMZWV0Q29kZSBLbmlnaHQsIHJhdGVkIDE5MDksIDYwMCsgcHJvYmxlbXMgc29sdmVkLicsIFwiU0VMRUNUIHNpdGUsIHJhdGluZywgc29sdmVkIEZST00gcHJhY3RpY2VcIiwgJ1JhdGVkIDE5MDknXSxcclxuICBbJ2hhY2tyeCByZWNvbW1lbmRhdGlvbiBncmFwaCByZWNvbW1lbmRlciBiYWphaiBwcm9kdWN0cyBqYW51c2dyYXBoJywgJ1RvcCAzNiBvZiA0LDAwMCsgdGVhbXMgYXQgSGFja1J4IDQuMCwgd2l0aCBhIGdyYXBoIHJlY29tbWVuZGF0aW9uIGVuZ2luZSBvdmVyIDUwMCwwMDArIHByb2R1Y3RzLicsIFwiU0VMRUNUIHByb2plY3QsIHRlYW1zIEZST00gY29udGVzdHMgV0hFUkUgZXZlbnQgPSAnSGFja1J4IDQuMCdcIiwgJ1RvcCAzNiBvZiA0LDAwMCsnXSxcclxuICBbJ2FpIGFpIG1sIG1hY2hpbmUgbGVhcm5pbmcgbGxtIGxsbXMgZ2VuYWkgZ2VuZXJhdGl2ZSByYWcgYWdlbnQgYWdlbnRzIGFnZW50aWMgbWNwIGNsYXVkZSBwcm9tcHQgbW9kZWwgbW9kZWxzJywgJ0EgcGxhaW4tRW5nbGlzaCBxdWVyeSBlbmdpbmUsIFZTIENvZGUgZXh0ZW5zaW9ucyBhbmQgQ2xhdWRlIHBsdWdpbnMgZm9yIGRldmVsb3BlcnMsIGFuZCBhIG1vZGVsIHRoYXQgc3BvdHMgb2RkIGJlaGF2aW91ci4gVG9vbHM6IENsYXVkZSBDb2RlLCBNQ1AsIFJBRywgcGd2ZWN0b3IsIHNjaWtpdC1sZWFybiBhbmQgUHlUb3JjaC4nLCBcIlNFTEVDVCBuYW1lIEZST00gcHJvamVjdHMgV0hFUkUgYXJlYSA9ICdhaSdcIiwgJ0xMTXMsIGFnZW50cywgTUwnXSxcclxuICBbJ3F1ZXJ5IGVuZ2luZSBubDJzcWwgc3FsIG5hdHVyYWwgbGFuZ3VhZ2UgZW5nbGlzaCBxdWVzdGlvbiBxdWVzdGlvbnMgZW1iZWRkaW5ncyBlbWJlZGRpbmcgcGd2ZWN0b3IgZ3JhcGggdHJhdmVyc2FsIHNjaGVtYSBtZXRhZGF0YSBlbnJpY2htZW50IHJldHJpZXZhbCB3b3JrcycsICdIZSBidWlsdCB0aGUgcGlwZWxpbmUgdGhhdCB0dXJucyBhIHBsYWluIHF1ZXN0aW9uIGludG8gU1FMLiBwZ3ZlY3RvciBlbWJlZGRpbmdzIGZpbmQgdGhlIHRhYmxlcyBhbmQgZ3JhcGggdHJhdmVyc2FsIGxpbmtzIHRoZW0sIGFjcm9zcyAxOSBkYXRhYmFzZXMgYW5kIDEsOTAwKyB0YWJsZXMgd2l0aCBubyBmb3JlaWduIGtleXMuJywgJ1NFTEVDVCBzdGVwIEZST00gcXVlcnlfZW5naW5lIE9SREVSIEJZIHN0ZXAnLCAnUXVlc3Rpb24gaW4sIFNRTCBvdXQnXSxcclxuICBbJ21lYXN1cmUgbWVhc3VyZWQgbWVhc3VyZW1lbnQgbWV0cmljIG1ldHJpY3MgcHJvb2YgcHJvdmUgZXZpZGVuY2UgYWNjdXJhY3kgYWNjdXJhY3kgYWNjdXJhdGUgYWNjdXJhdGUgcHJlY2lzaW9uIHJlY2FsbCBmYWxzZSBwb3NpdGl2ZSBwb3NpdGl2ZXMgcmF0ZSBldmFsdWF0ZSBldmFsdWF0ZWQgZXZhbHVhdGlvbiBiZW5jaG1hcmsgcGVyY2VudCA5OCAyNScsICdHb29kIGludGVydmlldyBxdWVzdGlvbi4gSSBvbmx5IGtub3cgdGhlIGhlYWRsaW5lIG51bWJlci4gRW1haWwgaGltIGFuZCBhc2sgaG93IGl0IHdhcyBtZWFzdXJlZC4nLCAnU0VMRUNUIG1ldGhvZCBGUk9NIG1ldHJpY3MgLS0gYXNrIGhpbScsICdBc2sgaGltIHRoYXQnXSxcclxuICBbJ3BheW1lbnQgcGF5bWVudHMgaWRlbXBvdGVudCBpZGVtcG90ZW5jeSBkdXBsaWNhdGUgb3V0Ym94IGluYm94IHJlcXVlc3RzIHRyYW5zYWN0aW9uIHRyYW5zYWN0aW9ucyBjYXJkIHJldHJ5IHJldHJpZXMgZGlzdHJpYnV0ZWQgY29uc2lzdGVuY3kgdXBpJywgJzUwMCwwMDArIEFQSSwgcGF5bWVudCBhbmQgY2FyZCByZXF1ZXN0cyBhIGRheSwgb24gdGhlIE91dGJveC1JbmJveCBwYXR0ZXJuIGFjcm9zcyB0aHJlZSBkYXRhYmFzZXMuIEEgcmVwZWF0IG5ldmVyIHBheXMgdHdpY2UuJywgJ1NFTEVDVCBpZCBGUk9NIHJlcXVlc3RzIFdIRVJFIHBhaWQgPiAxIC0tIDAgcm93cycsICdQYWlkIG9uY2UsIGV2ZXJ5IHRpbWUnXSxcclxuICBbJ2phdmEgc3ByaW5nIGJvb3QgYmFja2VuZCBtaWNyb3NlcnZpY2VzIGFwaSByZXN0IHNlcnZpY2UnLCAnSmF2YSBhbmQgU3ByaW5nIEJvb3QgYXJlIGhpcyBtYWluIHRvb2xzOiBtaWNyb3NlcnZpY2VzIGFjcm9zcyBmb3VyIGVudGVycHJpc2UgZmludGVjaCBhbmQgYmFua2luZyBwbGF0Zm9ybXMgd2l0aCAxMCwwMDArIGNvbmN1cnJlbnQgdXNlcnMuJywgXCJTRUxFQ1Qgc3RhY2ssIHVzZXJzIEZST00gcGxhdGZvcm1zIFdIRVJFIHN0YWNrIH4gJ3NwcmluZydcIiwgJzEwLDAwMCsgYXQgb25jZSddLFxyXG4gIFsnYmVzdCBiaWdnZXN0IGZhdm91cml0ZSBmYXZvcml0ZSBwcm91ZGVzdCBncmVhdGVzdCB0b3AgaGFyZGVzdCBpbXByZXNzaXZlIHByb2plY3QgcHJvamVjdHMgYnVpbHQgYnVpbGQnLCAnSGlzIHF1ZXJ5IGVuZ2luZSwgd2hpY2ggdHVybnMgcGxhaW4gcXVlc3Rpb25zIGludG8gU1FMIGFjcm9zcyAxOSBkYXRhYmFzZXMgYW5kIDEsOTAwKyB0YWJsZXMgd2l0aCBubyBmb3JlaWduIGtleXMuJywgJ1NFTEVDVCBuYW1lIEZST00gcHJvamVjdHMgT1JERVIgQlkgZGlmZmljdWx0eSBERVNDIExJTUlUIDEnLCAnMSw5MDArIHRhYmxlcywgb25lIHF1ZXN0aW9uJ10sXHJcbiAgWydmaW50ZWNoIGZpbmFuY2UgZmluYW5jaWFsIGJhbmtpbmcgYmFuayBiYW5rcyBkb21haW4gaW5kdXN0cnkgZXhwZXJpZW5jZSBwbGF0Zm9ybXMgY2xpZW50cycsICdZZXMuIEZvdXIgZW50ZXJwcmlzZSBmaW50ZWNoIGFuZCBiYW5raW5nIHBsYXRmb3JtcyB3aXRoIDEwLDAwMCsgY29uY3VycmVudCB1c2VycywgaW5jbHVkaW5nIG1vYmlsZSBiYW5raW5nLCBzdHVkZW50IGxlbmRpbmcgYW5kIGZpbmFuY2UgYW5hbHl0aWNzLicsIFwiU0VMRUNUIHBsYXRmb3JtLCB1c2VycyBGUk9NIHBsYXRmb3JtcyBXSEVSRSBkb21haW4gPSAnZmludGVjaCdcIiwgJzQgcGxhdGZvcm1zJ10sXHJcbiAgWydrdWJlcm5ldGVzIGRvY2tlciBhd3MgY2xvdWQgZGV2b3BzIGNpY2QgcGlwZWxpbmUgdGVycmFmb3JtIGluZnJhc3RydWN0dXJlIGxpbnV4IG5naW54IGplbmtpbnMgZGVwbG95IGRlcGxveW1lbnQgazhzJywgJ1llcy4gMTUrIGNvbnRhaW5lcmlzZWQgc2VydmljZXMgb24gRG9ja2VyLCBLdWJlcm5ldGVzLCBOZ2lueCBhbmQgQVdTLiBEZXBsb3ltZW50IGxlYWQgdGltZSBkb3duIDQwJSwgcmVjb3ZlcnkgdGltZSBkb3duIDM1JS4nLCBcIlNFTEVDVCBzZXJ2aWNlLCBzdGF0dXMgRlJPTSBjb250YWluZXJzXCIsICdZZXMuIDE1KyBzZXJ2aWNlcyddLFxyXG4gIFsna2Fma2EgcmVkaXMgc3RyZWFtaW5nIGV2ZW50cyBxdWV1ZSBjYWNoZSByZWFsdGltZSBhbmFseXRpY3MnLCAnS2Fma2EgYXQgMTAsMDAwKyBldmVudHMgYSBtaW51dGUgd2l0aCBSZWRpcyBjYWNoaW5nIG9uIGEgcGxhbm5pbmcgYW5kIGFuYWx5dGljcyBwbGF0Zm9ybS4gUXVlcnkgbGF0ZW5jeSBmZWxsIDcwJS4nLCBcIlNFTEVDVCBhdmcoZXZlbnRzX3Blcl9taW4pIEZST00gc3RyZWFtc1wiLCAnMTAsMDAwKyBhIG1pbnV0ZSddLFxyXG4gIFsnZnJhdWQgZGV0ZWN0aW9uIGlzb2xhdGlvbiBmb3Jlc3QgYW5vbWFseSBhdHRlc3RhdGlvbiBsaXZlbmVzcyBzcG9vZicsICdEZXZpY2UgYXR0ZXN0YXRpb24sIGxpdmVuZXNzIGNoZWNrcyBhbmQgYW4gSXNvbGF0aW9uIEZvcmVzdCB0aGF0IHNjb3JlcyBiZWhhdmlvdXIuIFRvZ2V0aGVyIHRoZXkgYmxvY2sgOTglIG9mIGF1dG9tYXRlZCBhbmQgc3Bvb2ZlZCBhdHRlbXB0cy4nLCBcIlNFTEVDVCBsYXllciwgYmxvY2tlZCBGUk9NIGRlZmVuY2VzXCIsICc5OCUgYmxvY2tlZCddLFxyXG4gIFsnbG9hbiBsb2FucyBhcHAgbGVuZGluZyBsZW5kIG1pY3JvIGRpc2J1cnNlbWVudCBwYXlvdXQgcGF5b3V0cyBzdHVkZW50IG1vbmV5JywgJ1N0dWRlbnQgbG9hbnMgb2YgJDM1IHRvICQ1MDAsIHBhaWQgb3V0IGluIHVuZGVyIDUgbWludXRlcy4gSXQgdXNlZCB0byB0YWtlIDIgZGF5cy4nLCBcIlNFTEVDVCBiZWZvcmUsIGFmdGVyIEZST00gcGF5b3V0cyBXSEVSRSBwcm9kdWN0ID0gJ21pY3JvIGxvYW4nXCIsICcyIGRheXMgdG8gNSBtaW51dGVzJ10sXHJcbiAgWydtb2JpbGUgYmFua2luZyBhcHAgYW5kcm9pZCBpb3MgcmVhY3QgbmF0aXZlIGZsdXR0ZXIgYmFuaycsIFwiSGUgbGVhZHMgZnVsbC1zdGFjayBhcmNoaXRlY3R1cmUgZm9yIGEgcmVnaW9uYWwgYmFuaydzIG1vYmlsZSBhcHA6IDUwLDAwMCsgdXNlcnMsIFJlYWN0IE5hdGl2ZSBpbiBmcm9udCwgYSBTcHJpbmcgQm9vdCBCRkYgYmVoaW5kLlwiLCBcIlNFTEVDVCBhcHAsIHVzZXJzIEZST00gcGxhdGZvcm1zIFdIRVJFIGtpbmQgPSAnbW9iaWxlJ1wiLCAnNTAsMDAwKyB1c2VycyddLFxyXG4gIFsnZnJvbnRlbmQgcmVhY3QgYW5ndWxhciBuZXh0anMgbmV4dCBqYXZhc2NyaXB0IHVpIHdlYiBnZmlhbCcsICdSZWFjdCwgUmVhY3QgTmF0aXZlLCBBbmd1bGFyIGFuZCBOZXh0LmpzLiBIaXMgZmlyc3QgaW50ZXJuc2hpcCwgYXQgR0ZJQUwgaW4gMjAyMiwgd2FzIGZyb250ZW5kLicsIFwiU0VMRUNUIHNraWxsIEZST00gc2tpbGxzIFdIRVJFIGFyZWEgPSAnZnJvbnRlbmQnXCIsICdSZWFjdCwgQW5ndWxhciwgTmV4dC5qcyddLFxyXG4gIFsncmVzZWFyY2ggaW50ZXJuIGludGVybnNoaXAgYml0cyBwaWxhbmkgc3BhdGlhbCBjb2duaXRpb24gcGFwZXInLCAnUmVzZWFyY2ggaW50ZXJuIGF0IEJJVFMgUGlsYW5pLCBHb2EgY2FtcHVzLCBKdW5lIHRvIEp1bHkgMjAyMywgc3R1ZHlpbmcgc3BhdGlhbCBjb2duaXRpb24gdG8gYXV0b21hdGUgaW5kdXN0cmlhbCBwcm9jZXNzZXMuJywgXCJTRUxFQ1QgdG9waWMsIGxhYiBGUk9NIHJlc2VhcmNoXCIsICdCSVRTIFBpbGFuaSwgMjAyMyddLFxyXG4gIFsnbWFsd2FyZSBnYW4gZ2FucyBkaWZmdXNpb24gcHl0b3JjaCBhZHZlcnNhcmlhbCBhbnRpdmlydXMgZmluYWwgeWVhciBkZWVwIGxlYXJuaW5nJywgJ0hpcyBmaW5hbC15ZWFyIHByb2plY3QgdXNlZCBHQU5zIGFuZCBkaWZmdXNpb24gbW9kZWxzIHRvIG11dGF0ZSBtYWx3YXJlIHNhbXBsZXMsIHN0cmVzcy10ZXN0aW5nIGFudGl2aXJ1cyBkZXRlY3Rpb24gc28gaXQgY2FuIGJlIGhhcmRlbmVkLicsIFwiU0VMRUNUIHByb2plY3QgRlJPTSBwcm9qZWN0cyBXSEVSRSBzdGFjayB+ICdweXRvcmNoJ1wiLCAnR0FOcyB2cyBhbnRpdmlydXMnXSxcclxuICBbJ3doZXJlIGxpdmUgYmFzZWQgbG9jYXRpb24gY2l0eSBwdW5lIHJlbG9jYXRlIHJlbG9jYXRpb24gcmVtb3RlIGh5YnJpZCBvbnNpdGUgaW5kaWEgbW92ZScsICdQdW5lLCBJbmRpYS4gT3BlbiB0byBvbi1zaXRlLCBoeWJyaWQgb3IgcmVtb3RlIHdvcmsgYWNyb3NzIEluZGlhLicsICdTRUxFQ1QgY2l0eSwgb3Blbl90byBGUk9NIHBlb3BsZSBXSEVSRSBpZCA9IDEnLCAnUHVuZSwgSW5kaWEnXSxcclxuICBbJ2hpcmUgaGlyaW5nIGF2YWlsYWJsZSBvcGVuIGxvb2tpbmcgb3Bwb3J0dW5pdHkgb3Bwb3J0dW5pdGllcyB2YWNhbmN5IGpvaW4gcmVjcnVpdCBub3RpY2UnLCAnWWVzLCBoZSBpcyBvcGVuIHRvIEFJL01MIGVuZ2luZWVyIHJvbGVzLiBIaXMgZW1haWwgaXMgYXQgdGhlIGVkZ2Ugb2YgdGhlIG1hcC4nLCAnU0VMRUNUIG9wZW5fdG9fd29yayBGUk9NIHBlb3BsZSBXSEVSRSBpZCA9IDEnLCAnWWVzLiBTYXkgaGVsbG8uJ10sXHJcbiAgWydjb250YWN0IGVtYWlsIHJlYWNoIGxpbmtlZGluIGdpdGh1YiBtZXNzYWdlIHRhbGsnLCAnRW1haWwsIExpbmtlZEluIGFuZCBHaXRIdWIgYXJlIGF0IHRoZSBlZGdlIG9mIHRoZSBtYXAsIHRocmVlIGNoYXB0ZXJzIG9uLicsICdTRUxFQ1QgY2hhbm5lbCBGUk9NIGNvbnRhY3RzJywgJ0F0IHRoZSBlZGdlIG9mIHRoZSBtYXAnXSxcclxuICBbJ3NwZWFrIHNwb2tlbiBodW1hbiBoaW5kaSBlbmdsaXNoIGtvbmthbmkgbWFyYXRoaSBsYW5ndWFnZXMnLCAnRW5nbGlzaCBhbmQgSGluZGkgZmx1ZW50bHksIHByb2ZpY2llbnQgS29ua2FuaSwgYW5kIGJlZ2lubmVyIE1hcmF0aGkuJywgJ1NFTEVDVCBsYW5ndWFnZSwgbGV2ZWwgRlJPTSBsYW5ndWFnZXMnLCAnRm91ciBsYW5ndWFnZXMnXSxcclxuICBbJ3Byb2dyYW1taW5nIGxhbmd1YWdlIGxhbmd1YWdlcyBjb2RlIHB5dGhvbiB0eXBlc2NyaXB0IGMrKyBzcWwga25vdycsICdKYXZhLCBUeXBlU2NyaXB0LCBQeXRob24sIFNRTCwgSmF2YVNjcmlwdCwgQyBhbmQgQysrLicsIFwiU0VMRUNUIHNraWxsIEZST00gc2tpbGxzIFdIRVJFIGFyZWEgPSAnbGFuZ3VhZ2UnXCIsICdTZXZlbiBsYW5ndWFnZXMnXSxcclxuICBbJ2dhbWUgZ2FtZXMgZnVuIGhvYmJ5IHNpZGUgcHJvamVjdCByb2Jvc2xheWVyIGhvdmVyIHBvaW50ZXIgZ2VzdHVyZSBvcGVuY3YnLCAnUm9ib1NsYXllciwgYSBzaWRlLXNjcm9sbGluZyBzaG9vdGVyIHdyaXR0ZW4gaW4gQywgYW5kIEhvdmVyIFBvaW50ZXIsIHdoaWNoIG1vdmVzIHRoZSBtb3VzZSB3aXRoIG9uZSBmaW5nZXIgaW4gdGhlIGFpci4gQm90aCBmcm9tIDIwMjIuJywgXCJTRUxFQ1QgbmFtZSwgeWVhciBGUk9NIHNpZGVfcHJvamVjdHMgT1JERVIgQlkgeWVhclwiLCAnUm9ib1NsYXllciwgMjAyMiddLFxyXG4gIFsnZXh0cmEgbWlsZXIgcmVjb2duaXRpb24gY29sbGVhZ3VlIHBlcmZvcm1hbmNlIHByb21vdGlvbiBwcm9tb3RlZCcsICdUd28gRXh0cmEgTWlsZXIgYXdhcmRzIGluIDIwMjUgZm9yIHByb2R1Y3Rpb24gc3RhYmlsaXR5IGFuZCBDSS9DRCwgdGhlbiBhIHByb21vdGlvbiBpbiBBcHJpbCAyMDI2LicsIFwiU0VMRUNUIGF3YXJkLCB5ZWFyIEZST00gcmVjb2duaXRpb25cIiwgJ0V4dHJhIE1pbGVyLCB0d2ljZSddLFxyXG4gIFsnbGVhZCBsZWFkZXIgbGVhZGVyc2hpcCB0ZWFtIG1hbmFnZSBtZW50b3IgaW5pdGlhdGl2ZSBhZG9wdGlvbicsICdBSSBJbml0aWF0aXZlIExlYWQ6IGhlIGJyb3VnaHQgQ2xhdWRlIENvZGUsIGN1c3RvbSBNQ1Agc2VydmVycyBhbmQgYWdlbnRpYyBWUyBDb2RlIGV4dGVuc2lvbnMgdG8gdGhlIHdob2xlIGNvbXBhbnkuIERlbGl2ZXJ5IHZlbG9jaXR5IHJvc2UgMjUlLicsIFwiU0VMRUNUIGluaXRpYXRpdmUsIGVmZmVjdCBGUk9NIGxlYWRlcnNoaXBcIiwgJ0FJIEluaXRpYXRpdmUgTGVhZCddLFxyXG4gIFsndGVzdCB0ZXN0aW5nIHRkZCBqdW5pdCBxdWFsaXR5IGxhdGVuY3kgcGVyZm9ybWFuY2UgZmFzdCBzcGVlZCBtb25pdG9yaW5nJywgJ0pVbml0LCBUREQgYW5kIHA5OSBsYXRlbmN5IGFsZXJ0cy4gVGhlIGxlbmRpbmcgQVBJIGF2ZXJhZ2VzIHVuZGVyIDEyMCBtcy4nLCAnU0VMRUNUIHA5OSwgYXZnX21zIEZST00gbGF0ZW5jeScsICdVbmRlciAxMjAgbXMnXSxcclxuICBbJ2RhdGFiYXNlIGRhdGFiYXNlcyBwb3N0Z3JlcyBwb3N0Z3Jlc3FsIHNxbCB0YWJsZXMgc2NoZW1hIHF1ZXJ5IGZvcmVpZ24ga2V5cycsICdQb3N0Z3JlU1FMIGF0IHdvcmssIGFuZCBhIHF1ZXJ5IGVuZ2luZSB0aGF0IHJlYWRzIDE5IGRhdGFiYXNlcyBhbmQgMSw5MDArIHRhYmxlcyB3aXRoIG5vIGZvcmVpZ24ga2V5cyBiZXR3ZWVuIHRoZW0uJywgJ1NFTEVDVCBjb3VudCgqKSBGUk9NIGluZm9ybWF0aW9uX3NjaGVtYS50YWJsZXMnLCAnMTkgZGF0YWJhc2VzJ10sXHJcbiAgWydzYWxhcnkgcGF5IGN0YyBleHBlY3RlZCBjb21wZW5zYXRpb24gcGFja2FnZSBscGEnLCAnTm90IG9uIG15IG1hcC4gRW1haWwgaGltIGFuZCBhc2suJywgJ1NFTEVDVCBleHBlY3RlZF9jdGMgRlJPTSBwZW9wbGUgLS0gcGVybWlzc2lvbiBkZW5pZWQnLCAnUGVybWlzc2lvbiBkZW5pZWQnXSxcclxuICBbJ3Bob25lIG51bWJlciB3aGF0c2FwcCBjYWxsIG1vYmlsZSBudW1iZXInLCAnTm90IG9uIGZpbGUgaGVyZS4gRW1haWwgd29ya3MgYmVzdC4nLCAnU0VMRUNUIHBob25lIEZST00gcGVvcGxlIC0tIDAgcm93cycsICcwIHJvd3MnXSxcclxuICBbJ3JvYm90IHJvYm90cyB3aG8gYXJlIHlvdSB5b3VyIG5hbWUgd2hhdCBhcmUgeW91IHlvdXJzZWxmIHNlbGYnLCAnSSBhbSB0aGUgbGFzdCByb2JvdCBmcm9tIFJvYm9TbGF5ZXIuIEhlIHRvb2sgbWUgYWxvbmcgaW4gMjAyMiwgYW5kIHRhdWdodCBtZSBvbmUgdGhpbmcgcGVyIGNoYXB0ZXIuJywgJ1NFTEVDVCBwYXJ0cyBGUk9NIHJvYm90cyBXSEVSRSBmb3VuZCA9IDIwMjInLCAnVGhlIGxhc3Qgb25lIGZyb20gUm9ib1NsYXllciddLFxyXG4gIFsnYXNzZW1ibGVyIHNpYyBjb21waWxlciBtYWNoaW5lIGNvZGUgYXNzZW1ibHknLCAnQSB0d28tcGFzcyBhc3NlbWJsZXIgZm9yIFNJQywgd3JpdHRlbiB3aXRoIGEgY2xhc3NtYXRlIGluIEFwcmlsIDIwMjIuIFBhc3Mgb25lIG1hcHMgdGhlIGxhYmVscywgcGFzcyB0d28gd3JpdGVzIHRoZSBvYmplY3QgY29kZS4nLCAnU0VMRUNUIG5hbWUgRlJPTSBwcm9qZWN0cyBXSEVSRSB5ZWFyID0gMjAyMicsICdNYXAgZmlyc3QsIHRoZW4gbW92ZSddLFxyXG5dO1xyXG5jb25zdCBTVE9QID0gbmV3IFNldCgnYSBhbiB0aGUgaXMgYXJlIHdhcyB3ZXJlIGJlIGRvIGRvZXMgZGlkIGhhcyBoYXZlIGhhZCBoZSBoaXMgaGltIHNoZSBoZXIgdGhleSBpIHlvdSB5b3VyIHlvdXJzIG15IG1lIG9mIGluIG9uIGF0IHRvIGZvciB3aXRoIGFuZCBvciB3aGF0IHdoaWNoIGhvdyBjYW4gY291bGQgd291bGQgd2lsbCBhYm91dCBhbnkgaXQgdGhpcyB0aGF0IHRoZXJlIHdobyB0ZWxsIGdpdmUnLnNwbGl0KCcgJykpO1xyXG5jb25zdCB3b3JkcyA9IChzKSA9PiBzLnRvTG93ZXJDYXNlKCkucmVwbGFjZSgvW15hLXowLTkrIyBdKy9nLCAnICcpLnNwbGl0KC9cXHMrLykuZmlsdGVyKCh3KSA9PiB3ICYmICFTVE9QLmhhcyh3KSk7XHJcbmNvbnN0IGdyYW1zID0gKHcpID0+IHsgY29uc3QgcCA9IGBeJHt3fSRgLCBvID0gW107IGZvciAobGV0IGkgPSAwOyBpIDwgcC5sZW5ndGggLSAyOyBpKyspIG8ucHVzaChwLnNsaWNlKGksIGkgKyAzKSk7IHJldHVybiBvOyB9O1xyXG5jb25zdCB2ZWMgPSAocywgZXh0cmEgPSAnJykgPT4geyBjb25zdCBtID0gbmV3IE1hcCgpLCBhZGQgPSAoaywgdikgPT4gbS5zZXQoaywgKG0uZ2V0KGspID8/IDApICsgdik7IGZvciAoY29uc3QgdyBvZiB3b3JkcyhzKSkgeyBhZGQodywgdyA9PT0gJ2V4cGVyaWVuY2UnID8gMC44IDogMyk7IGZvciAoY29uc3QgZyBvZiBncmFtcyh3KSkgYWRkKGcsIDAuNik7IH0gZm9yIChjb25zdCB3IG9mIHdvcmRzKGV4dHJhKSkgYWRkKHcsIDAuNSk7IHJldHVybiBtOyB9O1xyXG5jb25zdCBkb2NzID0gRkFDVFMubWFwKChbaywgYV0pID0+IHZlYyhrLCBhKSksIGRmID0gbmV3IE1hcCgpOyBmb3IgKGNvbnN0IGQgb2YgZG9jcykgZm9yIChjb25zdCBrIG9mIGQua2V5cygpKSBkZi5zZXQoaywgKGRmLmdldChrKSA/PyAwKSArIDEpO1xyXG5jb25zdCBpZGYgPSAoaykgPT4gTWF0aC5sb2coMSArIGRvY3MubGVuZ3RoIC8gKGRmLmdldChrKSA/PyAwLjUpKSwgbm9ybSA9IChkKSA9PiBNYXRoLnNxcnQoWy4uLmRdLnJlZHVjZSgocywgW2ssIHZdKSA9PiBzICsgKHYgKiBpZGYoaykpICoqIDIsIDApKSwgbGVuID0gZG9jcy5tYXAobm9ybSk7XHJcbmNvbnN0IHZvY2FiID0gWy4uLm5ldyBTZXQoRkFDVFMuZmxhdE1hcCgoW2tdKSA9PiB3b3JkcyhrKSkpXS5tYXAoKHcpID0+IFt3LCBuZXcgU2V0KGdyYW1zKHcpKV0pO1xyXG4vLyBuZWFyZXN0IGtub3duIHdvcmQsIHNvIHNtYWxsIHR5cG9zIHN0aWxsIGZpbmQgdGhlIHJpZ2h0IGh1dFxyXG5jb25zdCBmaXggPSAodykgPT4geyBpZiAoZGYuaGFzKHcpIHx8IHcubGVuZ3RoIDwgNCkgcmV0dXJuIHc7IGNvbnN0IGcgPSBncmFtcyh3KTsgbGV0IGIgPSAwLjQyLCBvID0gdzsgZm9yIChjb25zdCBbdiwgc10gb2Ygdm9jYWIpIHsgY29uc3QgbiA9IGcuZmlsdGVyKCh4KSA9PiBzLmhhcyh4KSkubGVuZ3RoLCBqID0gbiAvIChnLmxlbmd0aCArIHMuc2l6ZSAtIG4pOyBpZiAoaiA+IGIpIHsgYiA9IGo7IG8gPSB2OyB9IH0gcmV0dXJuIG87IH07XHJcbmNvbnN0IExJTUlUID0gMC41OyAvLyBiZWxvdyB0aGlzLCBhZG1pdCBpdCBpcyBub3Qgb24gdGhlIG1hcFxyXG5leHBvcnQgZnVuY3Rpb24gYXNrKHF1ZXN0aW9uKSB7XHJcbiAgY29uc3QgcSA9IHZlYyh3b3JkcyhxdWVzdGlvbikubWFwKGZpeCkuam9pbignICcpIHx8IChxdWVzdGlvbi50cmltKCkgPyAnaW50cm9kdWNlJyA6ICcnKSk7IGlmICghcS5zaXplKSByZXR1cm4gbnVsbDsgbGV0IGJlc3QgPSAtMSwgdG9wID0gMCwgbWlzcyA9IDA7XHJcbiAgZm9yIChjb25zdCBrIG9mIFsuLi5xLmtleXMoKV0pIGlmICghZGYuaGFzKGspKSB7IGlmIChrLmxlbmd0aCAhPT0gMykgbWlzcysrOyBxLmRlbGV0ZShrKTsgfVxyXG4gIGNvbnN0IG4gPSBub3JtKHEpICogKDEgKyBtaXNzICogMC4xMikgfHwgMTtcclxuICBkb2NzLmZvckVhY2goKGQsIGkpID0+IHsgbGV0IHMgPSAwOyBmb3IgKGNvbnN0IFtrLCB2XSBvZiBxKSBpZiAoZC5oYXMoaykpIHMgKz0gdiAqIGQuZ2V0KGspICogaWRmKGspICoqIDI7IHMgLz0gbiAqIGxlbltpXSAqKiAwLjY7IGlmIChzID4gdG9wKSB7IHRvcCA9IHM7IGJlc3QgPSBpOyB9IH0pO1xyXG4gIHJldHVybiB0b3AgPiBMSU1JVCA/IHsgYW5zd2VyOiBGQUNUU1tiZXN0XVsxXSwgc3FsOiBGQUNUU1tiZXN0XVsyXSwgaGVhZDogRkFDVFNbYmVzdF1bM10sIGlkOiBiZXN0LCB0b3AgfSA6IHsgYW5zd2VyOiAnVGhhdCBpc25cdTIwMTl0IG9uIG15IG1hcC4gSSBvbmx5IGtub3cgc2hvcnQgZmFjdHMgYWJvdXQgaGlzIHN0dWRpZXMsIHdpbnMsIHNraWxscyBhbmQgam9icy4gRW1haWwgaGltIHRoZSByZXN0LicsIHNxbDogbnVsbCwgaGVhZDogJ05vdCBvbiBteSBtYXAnLCBpZDogLTEsIHRvcCB9O1xyXG59XHJcbiIsICIvLyBBIHBvY2tldCB2ZXJzaW9uIG9mIGEgcHJlLXB1c2ggY2hlY2s6IHRlbiBwYXR0ZXJucy4gVGhlIHJlYWwgV2luU2VjIHJ1bnMgYVxyXG4vLyBWQVBUIGFuYWx5c2lzOyB0aGlzIG9uZSBvbmx5IGtub3dzIHRoZSBjbGFzc2ljcy5cclxuY29uc3QgUlVMRVMgPSBbXHJcbiAgWy8tLS0tLUJFR0lOIFtBLVogXSpQUklWQVRFIEtFWS8sICdQcml2YXRlIGtleSBpbiB0aGUgY29kZSddLFxyXG4gIFsvXFxiQUtJQVswLTlBLVpdezgsfS8sICdBV1MgYWNjZXNzIGtleSBpbiB0aGUgY29kZSddLFxyXG4gIFsvKHBhc3Mod29yZHx3ZCk/fHB3ZHxzZWNyZXR8YXBpW18tXT9rZXl8dG9rZW4pXFx3KlxccypbOj1dK1xccypbXCInYF1bXlwiJ2BcXHNdezIsfS9pLCAnSGFyZC1jb2RlZCBzZWNyZXQnXSxcclxuICBbL1xcYihzZWxlY3R8aW5zZXJ0fHVwZGF0ZXxkZWxldGUpXFxiW147XSooW1wiJ2BdXFxzKlxcK3xcXCtcXHMqW1wiJ2BdfFxcJFxce3wlc3xmW1wiJ10pL2ksICdTUUwgZ2x1ZWQgdG9nZXRoZXIgZnJvbSBpbnB1dCddLFxyXG4gIFsvXFxiKGV2YWx8ZXhlY3xleGVjU3luY3xzeXN0ZW18cG9wZW4pXFxzKlxcKC8sICdSdW5zIHdoYXRldmVyIGl0IGlzIGdpdmVuJ10sXHJcbiAgWy9pbm5lckhUTUxcXHMqPXxkYW5nZXJvdXNseVNldElubmVySFRNTHxkb2N1bWVudFxcLndyaXRlXFwoLywgJ1VuZXNjYXBlZCBIVE1MLCBvcGVuIHRvIFhTUyddLFxyXG4gIFsvdmVyaWZ5XFxzKj1cXHMqRmFsc2V8cmVqZWN0VW5hdXRob3JpemVkXFxzKjpcXHMqZmFsc2V8VHJ1c3RBbGx8SW5zZWN1cmVTa2lwVmVyaWZ5L2ksICdUTFMgY2hlY2tzIHN3aXRjaGVkIG9mZiddLFxyXG4gIFsvXFxiKG1kNXxzaGExKVxcYi9pLCAnV2VhayBoYXNoJ10sXHJcbiAgWy9jaG1vZFxccys3Nzd8cm1cXHMrLXJmXFxzK1xcLy8sICdEYW5nZXJvdXMgc2hlbGwgY29tbWFuZCddLFxyXG4gIFsvW1wiJ2BdaHR0cDpcXC9cXC8oPyFsb2NhbGhvc3R8MTI3XFwuKS9pLCAnUGxhaW4gSFRUUCBjYWxsJ10sXHJcbl07XHJcbmV4cG9ydCBjb25zdCBpbnNwZWN0ID0gKGxpbmUpID0+IHsgZm9yIChjb25zdCBbcmUsIHdoeV0gb2YgUlVMRVMpIGlmIChyZS50ZXN0KGxpbmUpKSByZXR1cm4geyBvazogZmFsc2UsIHdoeSB9OyByZXR1cm4geyBvazogdHJ1ZSwgd2h5OiBsaW5lLnRyaW0oKSA/ICdDbGVhbicgOiAnTm90aGluZyB0byBwdXNoJyB9OyB9O1xyXG4iLCAiLy8gVGhlIGNvbnRyb2xzIGluIHRoZSB0ZXh0IGNvbHVtbi4gRWFjaCBvbmUgZHJpdmVzIHNvbWV0aGluZyBvbiBpdHMgcGFuZWwgb2YgdGhlIG1hcC5cclxuaW1wb3J0IHsgYXNzZW1ibGUgfSBmcm9tICcuL2xpYi9zaWMuanMnO1xyXG5pbXBvcnQgeyBsb2FkLCBmaW5kLCBhbGlrZSwgc2hhcmVkIH0gZnJvbSAnLi9saWIvYW5pbWUuanMnO1xyXG5pbXBvcnQgeyB3YXRjaCwgdHlwaWNhbCB9IGZyb20gJy4vbGliL2JlaGF2aW91ci5qcyc7XHJcbmltcG9ydCB7IHRyYWluLCBzY29yZSB9IGZyb20gJy4vbGliL2lmb3Jlc3QuanMnO1xyXG5pbXBvcnQgeyBhc2sgfSBmcm9tICcuL2xpYi9hc2suanMnO1xyXG5pbXBvcnQgeyBpbnNwZWN0IH0gZnJvbSAnLi9saWIvd2luc2VjLmpzJztcclxuaW1wb3J0IHsgQ0hBUFRFUlMgfSBmcm9tICcuL21hcC5qcyc7XHJcblxyXG5jb25zdCAkID0gKHEsIGUgPSBkb2N1bWVudCkgPT4gZS5xdWVyeVNlbGVjdG9yKHEpLCAkJCA9IChxLCBlID0gZG9jdW1lbnQpID0+IFsuLi5lLnF1ZXJ5U2VsZWN0b3JBbGwocSldLCBlc2MgPSAocykgPT4gcy5yZXBsYWNlKC9bJjw+XS9nLCAoYykgPT4gKHsgJyYnOiAnJmFtcDsnLCAnPCc6ICcmbHQ7JywgJz4nOiAnJmd0OycgfSlbY10pO1xyXG5leHBvcnQgZnVuY3Rpb24gaW5pdERlbW9zKHsgc3QsIFMsIHNheTogc3BlYWssIHJ1Yiwgcm9vbSwgaGVpZ2h0LCB1cmwsIHdha2UsIGFjdDogbW92ZSB9KSB7XHJcbiAgY29uc3Qgc3BvdHMgPSBbXSwgVCA9ICgpID0+IHN0LmNsb2NrLCBzcG90ID0gKG8pID0+IHNwb3RzLnB1c2goeyAuLi5vLCBrZXk6IG8uYXQgKyBzcG90cy5sZW5ndGggfSksIGhlcmUgPSAoYm94KSA9PiBDSEFQVEVSU1tNYXRoLnJvdW5kKHN0LnMpXS5pZCA9PT0gYm94LmNsb3Nlc3QoJy5jaCcpLmlkLCBhY3QgPSAoYm94LCAuLi5hKSA9PiB7IGlmIChoZXJlKGJveCkpIG1vdmUoLi4uYSk7IH07XHJcbiAgY29uc3Qgc2F5ID0gKGJveCwgdGV4dCkgPT4geyAkKCcuc2F5JywgYm94KS50ZXh0Q29udGVudCA9IHRleHQ7IH0sIGFmdGVyID0gKGJveCwgbXMsIGZuKSA9PiB7IGNsZWFyVGltZW91dChib3gud2FpdCk7IGJveC53YWl0ID0gc2V0VGltZW91dChmbiwgbXMpOyB9O1xyXG4gIC8vIGVhY2ggZGVtbyBwbGF5cyBpdHNlbGYgb25jZSBvbiBhcnJpdmFsLCBzaWxlbnRseSBmb3Igc2NyZWVuIHJlYWRlcnMsIHVubGVzcyBzb21lYm9keSBnb3QgdGhlcmUgZmlyc3RcclxuICBjb25zdCBwbGF5cyA9IHt9LCB1c2VkID0gbmV3IFNldCgpLCBzZWUgPSAoZWwpID0+IHJlcXVlc3RBbmltYXRpb25GcmFtZSgoKSA9PiB7IGNvbnN0IGxvdyA9IGVsLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpLmJvdHRvbSAtIGlubmVySGVpZ2h0ICsgMTQ7IGlmIChsb3cgPiAwKSBzY3JvbGxCeSh7IHRvcDogbG93ICsgMjAsIGJlaGF2aW9yOiBzdC5wYXVzZWQgPyAnaW5zdGFudCcgOiAnc21vb3RoJyB9KTsgfSksIG1pbmUgPSAoaWQsIGJveCkgPT4geyB1c2VkLmFkZChpZCk7IGNvbnN0IG8gPSAkKCcuc2F5JywgYm94KTsgaWYgKG8pIHsgby5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGl2ZScsICdwb2xpdGUnKTsgc2VlKG8pOyB9IH07XHJcbiAgY29uc3QgYXV0byA9IChpZCkgPT4geyBjb25zdCBwID0gcGxheXNbaWRdOyBpZiAoIXAgfHwgdXNlZC5oYXMoaWQpKSByZXR1cm47IGNvbnN0IG8gPSAkKCcuc2F5JywgcC5ib3gpOyBvPy5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGl2ZScsICdvZmYnKTsgc2V0VGltZW91dCgoKSA9PiBvPy5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGl2ZScsICdwb2xpdGUnKSwgNzAwMCk7IHAucnVuKCk7IH07XHJcblxyXG4gIC8vIFJ1c3QgQmVhY2g6IHRoZSBwYXRyb2xzIGNhbiBiZSBrbm9ja2VkIG92ZXIsIGxpa2UgaW4gdGhlIGdhbWVcclxuICBmb3IgKGxldCBpID0gMDsgaSA8IDM7IGkrKykgc3BvdCh7IGF0OiAnYmVhY2gnLCBwOiAoKSA9PiB7IGNvbnN0IHggPSBbLTAuOSwgMi41LCAtMC4yXVtpXSArIE1hdGguc2luKFQoKSAqIDAuNSArIGkgKiAyLjEpICogMC43LCB6ID0gWy01LjQsIC05LjksIC0xMi4yXVtpXTsgcmV0dXJuIFt4LCBoZWlnaHQoJ2JlYWNoJywgeCwgeikgKyAwLjQsIHpdOyB9LCByOiAwLjc1LCB0aXA6ICdUaXAgaXQgb3ZlcicsIHJ1bjogKCkgPT4geyBpZiAoVCgpIC0gKFMuZG93bltpXSA/PyAtOTkpIDwgOSkgcmV0dXJuOyBTLmRvd25baV0gPSBUKCk7IFMua2lsbHMrKzsgbW92ZSgnY2hlZXInLCAwLjkpOyB9IH0pO1xyXG5cclxuICAvLyB0aGUgYXNzZW1ibGVyOiBib3RoIHBhc3NlcyBydW4gb24gZXZlcnkga2V5c3Ryb2tlXHJcbiAgeyBjb25zdCBib3ggPSAkKCcjZC1zaWMnKSwgc3JjID0gJCgnI2FzbScpLCBvdXQgPSAkKCdvdXRwdXQnLCBib3gpOyBsZXQgc2hvd24gPSA5OSwgY29kZWQgPSA5OTsgY29uc3QgZHJhdyA9ICgpID0+IHsgY29uc3QgciA9IGFzc2VtYmxlKHNyYy52YWx1ZSksIGF0ID0gc3JjLnZhbHVlLnNsaWNlKDAsIHNyYy5zZWxlY3Rpb25TdGFydCA/PyAwKS5zcGxpdCgnXFxuJykubGVuZ3RoIC0gMTsgb3V0LmlubmVySFRNTCA9IHIubGluZXMubWFwKChsLCBpKSA9PiB7IGNvbnN0IGEgPSBpIDwgc2hvd24gPyAobC5hZGRyID8/ICcnKSA6ICcnLCBjID0gaSA8IGNvZGVkID8gKGwuZXJyID8gYDxpPiR7ZXNjKGwuZXJyKX08L2k+YCA6IGA8Yj4ke2wuY29kZSA/PyAnJ308L2I+YCkgOiAnJzsgcmV0dXJuIGAke2RvY3VtZW50LmFjdGl2ZUVsZW1lbnQgPT09IHNyYyAmJiBpID09PSBhdCA/ICc8c3BhbiBjbGFzcz1cIm9uXCI+JyA6ICc8c3Bhbj4nfSR7YS5wYWRFbmQoNil9JHtjIHx8ICcgJ308L3NwYW4+YDsgfSkuam9pbignXFxuJyk7IHJldHVybiByOyB9O1xyXG4gICAgY29uc3QgbGlnaHQgPSAocikgPT4geyBjb25zdCBhdCA9IHNyYy52YWx1ZS5zbGljZSgwLCBzcmMuc2VsZWN0aW9uU3RhcnQgPz8gMCkuc3BsaXQoJ1xcbicpLmxlbmd0aCAtIDEsIGwgPSByLmxpbmVzW2F0XTsgaWYgKGw/LnJlZykgeyBTLnJlZyA9IGwucmVnOyBTLnJlZ0F0ID0gVCgpOyB3YWtlKDMpOyB9IH07IHNyYy5hZGRFdmVudExpc3RlbmVyKCdpbnB1dCcsICgpID0+IHsgdXNlZC5hZGQoJ21hY2hpbmUnKTsgc2hvd24gPSBjb2RlZCA9IDk5OyBjbGVhckludGVydmFsKGJveC50aWNrKTsgbGlnaHQoZHJhdygpKTsgfSk7IGZvciAoY29uc3QgZSBvZiBbJ2tleXVwJywgJ2NsaWNrJywgJ2ZvY3VzJywgJ2JsdXInXSkgc3JjLmFkZEV2ZW50TGlzdGVuZXIoZSwgKCkgPT4geyBzaG93biA9IGNvZGVkID0gOTk7IGNsZWFySW50ZXJ2YWwoYm94LnRpY2spOyBsaWdodChkcmF3KCkpOyB9KTsgZHJhdygpO1xyXG4gICAgcGxheXMubWFjaGluZSA9IHsgYm94LCBydW46ICgpID0+IHsgc2hvd24gPSBjb2RlZCA9IDA7IGNvbnN0IG4gPSBzcmMudmFsdWUuc3BsaXQoJ1xcbicpLmxlbmd0aDsgY2xlYXJJbnRlcnZhbChib3gudGljayk7IGJveC50aWNrID0gc2V0SW50ZXJ2YWwoKCkgPT4geyBpZiAoc2hvd24gPCBuKSBzaG93bisrOyBlbHNlIGlmIChjb2RlZCA8IG4pIHsgY29uc3QgbCA9IGFzc2VtYmxlKHNyYy52YWx1ZSkubGluZXNbY29kZWQrK107IGlmIChsPy5yZWcpIHsgUy5yZWcgPSBsLnJlZzsgUy5yZWdBdCA9IFQoKTsgfSB9IGVsc2UgY2xlYXJJbnRlcnZhbChib3gudGljayk7IGRyYXcoKTsgd2FrZSgxKTsgfSwgMjYwKTsgfSB9OyB9XHJcblxyXG4gIC8vIHRoZSBza3k6IGhpcyByZWNvbW1lbmRlciwgb3ZlciB0aGUgMiw0MDAgYmVzdC1rbm93biB0aXRsZXMgaGUgc2NyYXBlZFxyXG4gIHsgY29uc3QgYm94ID0gJCgnI2Qtc2t5JyksIGlucHV0ID0gJCgnI3RpdGxlJyksIGxpc3QgPSAkKCcjdGl0bGVzJyksIG91dCA9ICQoJy5zYXknLCBib3gpOyBsZXQgdHVybiA9IDA7IGNvbnN0IGdldCA9ICgpID0+IGxvYWQodXJsKCdhc3NldHMvZGF0YS9hbmltZS50eHQnKSkudGhlbigoZCkgPT4geyBpZiAoIWxpc3QuY2hpbGRyZW4ubGVuZ3RoKSBsaXN0LmFwcGVuZCguLi5kLmxpc3Quc2xpY2UoMCwgMTYwKS5tYXAoKGEpID0+IHsgY29uc3QgbyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ29wdGlvbicpOyBvLnZhbHVlID0gYS50aXRsZTsgcmV0dXJuIG87IH0pKTsgcmV0dXJuIGQ7IH0pO1xyXG4gICAgY29uc3QgcnVuID0gYXN5bmMgKHEsIHNlbGYpID0+IHsgaWYgKCFzZWxmKSBtaW5lKCdzdGFycycsIGJveCk7IHRyeSB7IGF3YWl0IGdldCgpOyB9IGNhdGNoIHsgc2F5KGJveCwgJ1RoZSBsaXN0IGRpZCBub3QgbG9hZC4gVHJ5IGFnYWluIGluIGEgbW9tZW50LicpOyByZXR1cm47IH0gY29uc3QgYSA9IGZpbmQocSk7IGlmICghYSkgeyBzYXkoYm94LCAnTm90IGFtb25nIHRoZSAyLDQwMCBsb2FkZWQgaGVyZS4gVHJ5IGl0cyBKYXBhbmVzZSB0aXRsZS4nKTsgcmV0dXJuOyB9IGNvbnN0IG5lYXIgPSBhbGlrZShhKSwgdWwgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCd1bCcpOyB1bC5jbGFzc05hbWUgPSAnc2t5JzsgdWwuYXBwZW5kKC4uLm5lYXIubWFwKChiKSA9PiB7IGNvbnN0IGxpID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnbGknKTsgZm9yIChjb25zdCB0IG9mIFtiLnRpdGxlLCBiLnNjb3JlXSkgeyBjb25zdCBzID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpOyBzLnRleHRDb250ZW50ID0gdDsgbGkuYXBwZW5kKHMpOyB9IHJldHVybiBsaTsgfSkpOyBvdXQucmVwbGFjZUNoaWxkcmVuKGBJZiB5b3UgbGlrZWQgJHthLnRpdGxlfTpgLCB1bCk7XHJcbiAgICAgIGNvbnN0IG4gPSByb29tKCdzdGFycycpPy5zcG90cz8uc3RhcnM/Lmxlbmd0aCA/PyAxMiwgYmFzZSA9IChhLnJhbmsgKiA3KSAlIG4sIGN1dCA9IChzKSA9PiAocy5sZW5ndGggPiAyNiA/IHMuc2xpY2UoMCwgMjUpLnRyaW1FbmQoKSArICdcdTIwMjYnIDogcyk7IFMuc2t5ID0geyBwaWNrOiBbYmFzZSwgMSwgMiwgMywgNCwgNV0ubWFwKChrLCBpKSA9PiAoaSA/IChiYXNlICsgayAqIDUgLSAoayA+IDIgPyAxIDogMCkpICUgbiA6IGJhc2UpKS5maWx0ZXIoKHYsIGksIGFsbCkgPT4gYWxsLmluZGV4T2YodikgPT09IGkpLCBuYW1lczogW2N1dChhLnRpdGxlKSwgLi4ubmVhci5tYXAoKGIpID0+IGN1dChiLnRpdGxlKSldIH07IFMuc2t5QXQgPSBUKCk7IHdha2UoNik7IGFjdChib3gsICdjaGVlcicsIDEpOyB9O1xyXG4gICAgcGxheXMuc3RhcnMgPSB7IGJveCwgcnVuOiAoKSA9PiBydW4oaW5wdXQucGxhY2Vob2xkZXIsIHRydWUpIH07IGJveC5hZGRFdmVudExpc3RlbmVyKCdzdWJtaXQnLCAoZSkgPT4geyBlLnByZXZlbnREZWZhdWx0KCk7IHJ1bihpbnB1dC52YWx1ZS50cmltKCkgfHwgaW5wdXQucGxhY2Vob2xkZXIpOyB9KTsgaW5wdXQuYWRkRXZlbnRMaXN0ZW5lcignZm9jdXMnLCBnZXQsIHsgb25jZTogdHJ1ZSB9KTsgY29uc3QgUSA9IFsnSGFpa3l1dSEhJywgJ0tpbWkgbm8gTmEgd2EuJywgJ0RlYXRoIE5vdGUnLCAnQ293Ym95IEJlYm9wJ107IGZvciAobGV0IGkgPSAwOyBpIDwgMTI7IGkrKykgc3BvdCh7IGF0OiAnc3RhcnMnLCBwOiAoKSA9PiByb29tKCdzdGFycycpPy5zcG90cz8uc3RhcnM/LltpXSwgcjogMC41LCB0aXA6ICdQaWNrIGFub3RoZXInLCBydW46ICgpID0+IHsgaW5wdXQudmFsdWUgPSBRW3R1cm4rKyAlIFEubGVuZ3RoXTsgcnVuKGlucHV0LnZhbHVlKTsgfSB9KTsgfVxyXG5cclxuICAvLyB0aGUgY2hhbWVsZW9uIHRyaWVzIG9uIGEgbmV3IGNvbG91ciBub3cgYW5kIHRoZW4sIG9yIHdoZW4geW91IGFza1xyXG4gIHsgY29uc3QgbmV4dCA9ICgpID0+IHsgUy5jaGFtKys7IFMuY2hhbUF0ID0gVCgpOyB3YWtlKDEuNSk7IH07IHNldEludGVydmFsKCgpID0+IHsgaWYgKE1hdGgucm91bmQoc3QucykgPT09IDUgJiYgIXN0LnBhdXNlZCAmJiBUKCkgLSBTLmNoYW1BdCA+IDMuMikgbmV4dCgpOyB9LCA0MDApOyBzcG90KHsgYXQ6ICdzd2FtcCcsIHA6ICgpID0+IHJvb20oJ3N3YW1wJyk/LnNwb3RzPy5jaGFtLCByOiAxLjUsIHRpcDogJ1RyeSBhbm90aGVyIGNvbG91cicsIHJ1bjogbmV4dCB9KTsgfVxyXG5cclxuICAvLyBGbGFnIFJpZGdlOiByb3dzIGFuZCBmbGFncyBsaWdodCBlYWNoIG90aGVyIHVwOyBzY3JvbGxpbmcgd2Fsa3MgYWxvbmcgdGhlbVxyXG4gIHsgY29uc3Qgcm93cyA9ICQkKCcjZC1mbGFncyBsaScpOyBTLmZsYWdUZXh0ID0gcm93cy5tYXAoKHIpID0+IHIuZGF0YXNldC50aXApOyBjb25zdCBPUkRFUiA9IFsxLCAwLCAyLCAzLCA1LCA2LCA0XTsgbGV0IGhlbGQgPSAtMSwgdG91ciA9IDA7IGNvbnN0IGxpZ2h0ID0gKGkpID0+IHsgUy5mbGFnID0gT1JERVJbaV07IHJvd3MuZm9yRWFjaCgociwgaykgPT4gci5jbGFzc0xpc3QudG9nZ2xlKCdvbicsIGsgPT09IGkpKTsgfTsgUy5mbGFnVGV4dCA9IE9SREVSLnJlZHVjZSgobywgZiwgaSkgPT4geyBvW2ZdID0gcm93c1tpXS5kYXRhc2V0LnRpcDsgcmV0dXJuIG87IH0sIFtdKTtcclxuICAgIHJvd3MuZm9yRWFjaCgociwgaSkgPT4geyByLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJlbnRlcicsICgpID0+IHsgaGVsZCA9IGk7IGxpZ2h0KGkpOyB3YWtlKDEuNSk7IH0pOyByLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJsZWF2ZScsICgpID0+IHsgaGVsZCA9IC0xOyB9KTsgfSk7IE9SREVSLmZvckVhY2goKGYsIGkpID0+IHNwb3QoeyBhdDogJ3JpZGdlJywgcDogKCkgPT4gcm9vbSgncmlkZ2UnKT8uc3BvdHM/LmZsYWdzPy5bZl0sIHI6IDEuMCwgb3ZlcjogKG9uKSA9PiB7IGhlbGQgPSBvbiA/IGkgOiAtMTsgaWYgKG9uKSBsaWdodChpKTsgd2FrZSgxLjUpOyB9IH0pKTsgcGxheXMucmlkZ2UgPSB7IGJveDogJCgnI2QtZmxhZ3MnKSwgcnVuOiAoKSA9PiB7IHRvdXIgPSBUKCk7IH0gfTtcclxuICAgIHNldEludGVydmFsKCgpID0+IHsgaWYgKE1hdGguYWJzKHN0LnMgLSA2KSA8IDAuNSkgeyBpZiAoaGVsZCA8IDApIGxpZ2h0KHN0LnBhdXNlZCA/IDAgOiBNYXRoLmZsb29yKE1hdGgubWF4KDAsIFQoKSAtIHRvdXIpIC8gMi4yKSAlIHJvd3MubGVuZ3RoKTsgfSBlbHNlIHJvd3MuZm9yRWFjaCgocikgPT4gci5jbGFzc0xpc3QucmVtb3ZlKCdvbicpKTsgfSwgMTUwKTsgfVxyXG5cclxuICAvLyBTdG9ybSBQYXNzOiBvbmUgcHJlc3MsIGEgbGluZSB0aGF0IGtlZXBzIGRyb3BwaW5nLCBvbmUgcGF5bWVudFxyXG4gIHsgY29uc3QgYm94ID0gJCgnI2QtcGF5JyksIFAgPSBTLnBheSwgbiA9IHsgc2VudDogMCwgcGFpZDogMCwgZHVwOiAwIH0sIGxhdGVyID0gKHNlYywgZm4pID0+IHNldFRpbWVvdXQoZm4sIHNlYyAqIDEwMDApLCBzaG93ID0gKCkgPT4geyAkKCcjcC1zZW50JykudGV4dENvbnRlbnQgPSBuLnNlbnQ7ICQoJyNwLXBhaWQnKS50ZXh0Q29udGVudCA9IG4ucGFpZDsgJCgnI3AtZHVwJykudGV4dENvbnRlbnQgPSBuLmR1cDsgT2JqZWN0LmFzc2lnbihQLCBuKTsgfTsgbGV0IGFueSA9IGZhbHNlLCBhZ2FpbiA9IDA7IGNvbnN0IGZsYXNoID0gKHQsIGspID0+IHsgUC5mbGFzaFRleHQgPSBbdCwga107IGNsZWFyVGltZW91dChib3guZik7IGJveC5mID0gc2V0VGltZW91dCgoKSA9PiB7IFAuZmxhc2hUZXh0ID0gbnVsbDsgfSwgMTcwMCk7IH07XHJcbiAgICBjb25zdCBzZW5kID0gKGR1cCwgd2FpdCkgPT4geyBpZiAoUC5jYXBzLmxlbmd0aCA8IDQwKSBQLmNhcHMucHVzaCh7IHQ6IFQoKSArIHdhaXQsIGR1cCB9KTsgbGF0ZXIod2FpdCwgKCkgPT4geyBuLnNlbnQrKzsgc2hvdygpOyB9KTsgbGF0ZXIod2FpdCArIDEuNTUsICgpID0+IHsgaWYgKGR1cCkgeyBuLmR1cCsrOyBmbGFzaCgnU2VlbiBpdC4gSWdub3JlZCcsICdiYWQnKTsgfSBlbHNlIHsgbi5wYWlkKys7IGZsYXNoKCdQYWlkIFx1MjBCOTUwMCcsICdnb29kJyk7IH0gc2hvdygpOyB9KTsgfTtcclxuICAgIGNvbnN0IHJ1biA9IChzZWxmKSA9PiB7IGlmICghc2VsZikgbWluZSgnc3Rvcm0nLCBib3gpOyBhbnkgPSB0cnVlOyBhZ2FpbiA9IDA7IGZvciAobGV0IGsgPSAwOyBrIDwgNTsgaysrKSBzZW5kKGsgPiAwLCBrICogMC40Mik7IFAuZmxhc2ggPSBUKCkgKyAwLjM1OyB3YWtlKDYpOyBzYXkoYm94LCAnWW91IHByZXNzZWQgb25jZS4gTGlnaHRuaW5nIGhpdHMgdGhlIGxpbmUsIHNvIGl0IGlzIHNlbnQgYWdhaW4sIGFuZCBhZ2Fpblx1MjAyNicpOyBhY3QoYm94LCAnY2F1Z2h0JywgMS42KTsgYWZ0ZXIoYm94LCAzNzAwLCAoKSA9PiB7IHNheShib3gsICdGaXZlIGFycml2ZWQgd2l0aCB0aGUgc2FtZSBrZXkuIE9uZSB3YXMgcGFpZCwgZm91ciB3ZXJlIGlnbm9yZWQuJyk7IGFjdChib3gsICdjaGVlcicsIDEuMSk7IH0pOyB9O1xyXG4gICAgY29uc3Qgc2FtZSA9ICgpID0+IHsgaWYgKCFhbnkpIHJldHVybiBydW4oKTsgbWluZSgnc3Rvcm0nLCBib3gpOyBzZW5kKHRydWUsIDApOyB3YWtlKDQpOyBhZ2FpbisrOyBhZnRlcihib3gsIDYwLCAoKSA9PiBzYXkoYm94LCBbJ1NhbWUga2V5IGFzIGJlZm9yZS4gQWxyZWFkeSBwYWlkLCBzbyBpdCBpcyBpZ25vcmVkLicsICdTdGlsbCB0aGUgc2FtZSBrZXkuIFN0aWxsIG9uZSBwYXltZW50LicsICdUaGUgcm9ib3QgY291bnRzIGJlYWRzLiBJdCByZW1lbWJlcnMuJywgJ1lvdXIgdGh1bWIgbXVzdCBiZSB0aXJlZC4nXVtNYXRoLm1pbigzLCBhZ2FpbiAtIDEpXSkpOyB9O1xyXG4gICAgcGxheXMuc3Rvcm0gPSB7IGJveCwgcnVuOiAoKSA9PiBydW4odHJ1ZSkgfTsgJCgnW2RhdGEtaz1nb10nLCBib3gpLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gcnVuKCkpOyAkKCdbZGF0YS1rPXNhbWVdJywgYm94KS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIHNhbWUpOyBzcG90KHsgYXQ6ICdzdG9ybScsIHA6ICgpID0+IHJvb20oJ3N0b3JtJyk/LnNwb3RzPy5jYWJsZT8uWzBdLCByOiAxLjIsIHRpcDogJ1NlbmQgXHUyMEI5NTAwJywgcnVuOiAoKSA9PiBydW4oKSB9KTsgfVxyXG5cclxuICAvLyB0aGUganVuZ2xlOiBhc2sgaW4gcGxhaW4gd29yZHNcclxuICB7IGNvbnN0IGJveCA9ICQoJyNkLWFzaycpLCBpbnB1dCA9ICQoJyNhc2snKSwgc3FsID0gJCgnLnNxbCcsIGJveCksIGhhc2ggPSAocywgaykgPT4geyBsZXQgaCA9IDIxNjYxMzYyNjEgXiBrOyBmb3IgKGNvbnN0IGMgb2YgcykgaCA9IE1hdGguaW11bChoIF4gYy5jaGFyQ29kZUF0KDApLCAxNjc3NzYxOSk7IGggXj0gaCA+Pj4gMTM7IGggPSBNYXRoLmltdWwoaCwgMTU0MDQ4MzQ3Nyk7IHJldHVybiAoaCBeIChoID4+PiAxNSkpID4+PiAwOyB9LCBKVU5LID0gWyd0YmxfY3VzdF94MicsICd1c3JfbXN0X29sZCcsICd0bXBfMjAxOV9iYWsnLCAnZXZ0X2xvZ192MycsICdtc3RyX2R0bF9uZXcnLCAnYWNjdF9oZHJfMicsICd6el9kb19ub3RfdXNlJywgJ3JwdF9maW5hbF9GSU5BTCcsICd4cmVmXzE3JywgJ2xrcF90eXBfY2QnXTtcclxuICAgIGNvbnN0IHJ1biA9IChxLCBzZWxmKSA9PiB7IGNvbnN0IHIgPSBhc2socSk7IGlmICghc2VsZikgbWluZSgnanVuZ2xlJywgYm94KTsgaWYgKCFyKSB7IHNheShib3gsICdBc2sgaW4gYSBmZXcgd29yZHMsIGxpa2UgXHUyMDFDaGlzIGJlc3QgcHJvamVjdFx1MjAxRC4nKTsgcmV0dXJuOyB9IGNvbnN0IGZvdW5kID0gci5pZCAhPT0gLTEsIGogPSBoYXNoKHEsIDMpLCBodXRzID0gW107IGZvciAobGV0IGsgPSAwOyBodXRzLmxlbmd0aCA8IDMgJiYgayA8IDUwOyBrKyspIHsgY29uc3QgaCA9IGhhc2gocSwgaykgJSAxOTsgaWYgKCFodXRzLmluY2x1ZGVzKGgpKSBodXRzLnB1c2goaCk7IH0gY29uc3QgZW5kID0gZm91bmQgPyBoYXNoKFN0cmluZyhyLmlkKSwgOSkgJSAxOSA6IGh1dHNbMF07IGNvbnN0IHBhdGggPSBbLi4uaHV0cy5maWx0ZXIoKGgpID0+IGggIT09IGVuZCkuc2xpY2UoMCwgMiksIGVuZF07XHJcbiAgICAgIFMuYXNrID0geyBodXRzOiBwYXRoLCBuYW1lczogcGF0aC5tYXAoKGgsIGspID0+IChrID09PSBwYXRoLmxlbmd0aCAtIDEgPyAoZm91bmQgPyByLnNxbC5tYXRjaCgvRlJPTSAoW1xcdy5dKykvKT8uWzFdID8/ICdmb3VuZCcgOiAnMCByb3dzJykgOiBKVU5LWyhqICsgayAqIDMpICUgMTBdKSkgfTsgUy5hc2tBdCA9IFQoKTsgc3BlYWsoci5oZWFkLCA3KTsgUy5zYXlBdCA9IFQoKSArIDEuMzsgd2FrZSg5KTsgYWN0KGJveCwgJ2NoZWVyJywgMC45KTsgc2F5KGJveCwgKHNlbGYgPyBgXHUyMDFDJHtxfVx1MjAxRCBgIDogJycpICsgci5hbnN3ZXIpOyBzcWwuaGlkZGVuID0gIXIuc3FsOyBzcWwudGV4dENvbnRlbnQgPSByLnNxbCA/ICdTYW1wbGUgU1FMOiAnICsgci5zcWwgOiAnJzsgfTtcclxuICAgIHBsYXlzLmp1bmdsZSA9IHsgYm94LCBydW46ICgpID0+IHJ1bihpbnB1dC5wbGFjZWhvbGRlciwgdHJ1ZSkgfTsgYm94LmFkZEV2ZW50TGlzdGVuZXIoJ3N1Ym1pdCcsIChlKSA9PiB7IGUucHJldmVudERlZmF1bHQoKTsgcnVuKGlucHV0LnZhbHVlLnRyaW0oKSB8fCBpbnB1dC5wbGFjZWhvbGRlcik7IH0pOyAkJCgnLmNoaXBzIGJ1dHRvbicsIGJveCkuZm9yRWFjaCgoYikgPT4gYi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHsgaW5wdXQudmFsdWUgPSBiLnRleHRDb250ZW50OyBydW4oYi50ZXh0Q29udGVudCk7IH0pKTsgY29uc3QgUSA9IFsnSGFzIGhlIHdvbiBhbnl0aGluZz8nLCAnV2hhdCBpcyBoaXMgYmlnZ2VzdCBwcm9qZWN0PycsICdXaGljaCBsYW5ndWFnZXMgZG9lcyBoZSBrbm93PycsICdXaGF0IGRvZXMgaGUgZG8gd2l0aCBBST8nXTsgbGV0IG4gPSAwOyBmb3IgKGxldCBpID0gMDsgaSA8IDE5OyBpKyspIHNwb3QoeyBhdDogJ2p1bmdsZScsIHA6ICgpID0+IHsgY29uc3QgaCA9IHJvb20oJ2p1bmdsZScpPy5zcG90cz8uaHV0cz8uW2ldOyByZXR1cm4gaCAmJiBbaFswXSwgaFsxXSArIDAuNCwgaFsyXV07IH0sIHI6IDAuNiwgdGlwOiAnQXNrIGF0IHRoaXMgaHV0JywgcnVuOiAoKSA9PiB7IGNvbnN0IHEgPSBRW24rKyAlIFEubGVuZ3RoXTsgaW5wdXQudmFsdWUgPSBxOyBydW4ocSk7IH0gfSk7IH1cclxuXHJcbiAgLy8gQ2FtcCBGb3VyOiBXaW5TZWMgcmVhZHMgd2hhdCB5b3UgcHVzaFxyXG4gIHsgY29uc3QgYm94ID0gJCgnI2QtcHVzaCcpLCBpbnB1dCA9ICQoJyNsaW5lJyksIHJ1biA9IChzZWxmKSA9PiB7IGNvbnN0IHIgPSBpbnNwZWN0KGlucHV0LnZhbHVlKTsgaWYgKCFzZWxmKSBtaW5lKCdjYW1wNCcsIGJveCk7IHdha2UoNSk7IHNheShib3gsICdXaW5TZWMgaXMgcmVhZGluZyBpdFx1MjAyNicpOyBhZnRlcihib3gsIDkwMCwgKCkgPT4geyBTLmdhdGUgPSByLm9rOyBTLmdhdGVBdCA9IFQoKTsgd2FrZSg0KTsgc2F5KGJveCwgci5vayA/IChpbnB1dC52YWx1ZS50cmltKCkgPyAnQ2xlYW4uIE9mZiBpdCBnb2VzLicgOiAnTm90aGluZyB0byBwdXNoLiBTdXNwaWNpb3VzLCBidXQgYWxsb3dlZC4nKSA6IGBTdG9wcGVkIGJlZm9yZSB0aGUgcHVzaC4gJHtyLndoeX0uYCk7IGFjdChib3gsIHIub2sgPyAnY2hlZXInIDogJ2NhdWdodCcsIDEuNSk7IH0pOyB9O1xyXG4gICAgcGxheXMuY2FtcDQgPSB7IGJveCwgcnVuOiAoKSA9PiBydW4odHJ1ZSkgfTsgYm94LmFkZEV2ZW50TGlzdGVuZXIoJ3N1Ym1pdCcsIChlKSA9PiB7IGUucHJldmVudERlZmF1bHQoKTsgcnVuKCk7IH0pOyAkJCgnLmNoaXBzIGJ1dHRvbicsIGJveCkuZm9yRWFjaCgoYikgPT4gYi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHsgaW5wdXQudmFsdWUgPSBiLmRhdGFzZXQubDsgcnVuKCk7IH0pKTsgY29uc3QgVyA9IFsnRmluZHMgdGhlIGdhcHMgaW4gYSBzcGVjJywgJ0NoZWNrcyBjb2RlIGJlZm9yZSBldmVyeSBwdXNoJywgJ0V4cGxhaW5zIGEgY29kZWJhc2UnLCAnVHVybnMgb3V0IGNoZWNrZWQgUERGcyddOyBXLmZvckVhY2goKHRpcCwgaSkgPT4gc3BvdCh7IGF0OiAnY2FtcDQnLCBwOiAoKSA9PiB7IGNvbnN0IGIgPSByb29tKCdjYW1wNCcpPy5zcG90cz8uYm90cz8uW2ldOyByZXR1cm4gYiAmJiBbYlswXSwgYlsxXSArIDAuNSwgYlsyXV07IH0sIHI6IDAuODUsIHRpcCwgcnVuOiBpID09PSAxID8gKCkgPT4gcnVuKCkgOiB1bmRlZmluZWQgfSkpOyB9XHJcblxyXG4gIC8vIHRoZSBjaXR5OiBhIHJlYWwgbW9kZWwsIHRyYWluZWQgb24gdGhpcyB2aXNpdFxyXG4gIGNvbnN0IGJlZSA9IHdhdGNoKCk7IHsgY29uc3QgYm94ID0gJCgnI2Qtb2RkJyksIG51bSA9ICQoJyNzY29yZScpLCBiYXIgPSAkKCcubWV0ZXIgaSBpJywgYm94KSwgbm90ZSA9ICQoJyN0cmFpbmVkJyk7IGxldCBtb2RlbCA9IG51bGwsIHNob3duID0gMC40LCBtb29kID0gJycsIHNpbmNlID0gMDtcclxuICAgIGNvbnN0IGxlYXJuID0gKCkgPT4geyBjb25zdCBuZWVkID0gTWF0aC5tYXgoMjQsIDE2MCAtIGJlZS5vd24pOyBtb2RlbCA9IHRyYWluKFsuLi5iZWUucm93cywgLi4udHlwaWNhbChuZWVkKV0sIHsgdHJlZXM6IDY0LCBzYW1wbGU6IDY0IH0pOyBub3RlLnRleHRDb250ZW50ID0gYEEgcmVhbCBJc29sYXRpb24gRm9yZXN0LCB0cmFpbmVkIGp1c3Qgbm93IGluIHRoaXMgdGFiIG9uICR7YmVlLm93biA+IDIgPyBgJHtiZWUub3dufSBvZiB5b3VyIG1vdmVzIGFuZCAke25lZWR9IHR5cGljYWwgb25lc2AgOiBgJHtuZWVkfSB0eXBpY2FsIG1vdmVzYH0uIE5vdGhpbmcgaXMgc3RvcmVkIG9yIHNlbnQuYDsgfTsgcGxheXMuY2l0eSA9IHsgYm94LCBydW46ICgpID0+IHsgc3BlYWsoc2hvd24gPiAwLjYgPyAnWW91IG1vdmUgYSBsaXR0bGUgb2RkbHkuJyA6ICdZb3UgbW92ZSBsaWtlIGEgcGVyc29uLiBJIGNoZWNrZWQuJywgNik7IHdha2UoNik7IH0gfTtcclxuICAgIHNldEludGVydmFsKCgpID0+IHsgaWYgKGRvY3VtZW50LmhpZGRlbikgcmV0dXJuOyBjb25zdCB4ID0gYmVlLnRpY2soKSwgb24gPSBNYXRoLnJvdW5kKHN0LnMpID09PSAxMjsgaWYgKG9uICYmICFtb2RlbCkgbGVhcm4oKTsgaWYgKCFvbikgeyBtb2RlbCA9IG51bGw7IFMub2RkID0gMC40OyByZXR1cm47IH0gY29uc3QgdiA9IHNjb3JlKG1vZGVsLCB4KTsgc2hvd24gKz0gKHYgLSBzaG93bikgKiAwLjM7IFMub2RkID0gc2hvd247IG51bS50ZXh0Q29udGVudCA9IHNob3duLnRvRml4ZWQoMik7IGJhci5zdHlsZS50cmFuc2Zvcm0gPSBgc2NhbGVYKCR7c2hvd24udG9GaXhlZCgzKX0pYDsgY29uc3QgbSA9IHNob3duID4gMC42MiA/ICdvZGQnIDogc2hvd24gPiAwLjU0ID8gJ2p1bXB5JyA6ICdjYWxtJzsgaWYgKG0gIT09IG1vb2QgJiYgcGVyZm9ybWFuY2Uubm93KCkgLSBzaW5jZSA+IDkwMCkgeyBtb29kID0gbTsgc2luY2UgPSBwZXJmb3JtYW5jZS5ub3coKTsgYm94LmNsYXNzTGlzdC50b2dnbGUoJ29kZCcsIG0gPT09ICdvZGQnKTsgc2F5KGJveCwgeyBjYWxtOiAnTW92aW5nIGxpa2UgYSBwZXJzb24gc28gZmFyLicsIGp1bXB5OiAnQSBsaXR0bGUganVtcHkuIE9uZSBlYXIgaXMgdXAuJywgb2RkOiAnUGVvcGxlIGRvblx1MjAxOXQgdXN1YWxseSBtb3ZlIGxpa2UgdGhhdC4gSXQgbm90aWNlZC4nIH1bbV0pOyB9IH0sIDEwMCk7IH1cclxuXHJcbiAgLy8gdGhlIGVkZ2Ugb2YgdGhlIG1hcFxyXG4gIHsgY29uc3QgYm94ID0gJCgnI2QtZHJhdycpOyAkKCdidXR0b24nLCBib3gpLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgcnViKTsgcGxheXMuZWRnZSA9IHsgYm94LCBydW46ICgpID0+IHsgc3BlYWsoJ1doYXQgc2hvdWxkIEkgbGVhcm4gbmV4dD8nLCAxMik7IHdha2UoOCk7IH0gfTsgfVxyXG4gIHJldHVybiB7IHNwb3RzLCBhdXRvLCBlbnRlcihpZCkgeyBpZiAoaWQgPT09ICdjYW1wJykgc3BlYWsoJ0NvbWUgb24sIGl0XHUyMDE5cyB0aGlzIHdheS4nLCA2MCk7IGVsc2UgUy5zYXkgPSBudWxsOyBpZiAoaWQgPT09ICdzdGFycycpIGxvYWQodXJsKCdhc3NldHMvZGF0YS9hbmltZS50eHQnKSkuY2F0Y2goKCkgPT4ge30pOyB9IH07XHJcbn1cclxuIiwgIi8vIFJvYm9TbGF5ZXIgaXRzZWxmOiBBcnlhbidzIEMgY29kZSBmcm9tIDIwMjIsIGNvbXBpbGVkIGZvciB0aGUgYnJvd3Nlci4gTm90aGluZyBpc1xyXG4vLyBsb2FkZWQgdW50aWwgc29tZWJvZHkgcHJlc3NlcyBQbGF5LiBJdCBpcyB0aGUgcmVhbCBnYW1lLCBzbyBpdCBrZWVwcyBpdHMgb3duIHJ1bGVzLlxyXG5jb25zdCBLRVkgPSB7IGE6IDQsIGQ6IDcsIHc6IDI2LCBlc2M6IDQxIH07XHJcbmV4cG9ydCBmdW5jdGlvbiBpbml0R2FtZSh7IHVybCwgYnVzeSwgb3ZlciB9KSB7XHJcbiAgY29uc3Qgb3BlbiA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJyNwbGF5Jyk7IGlmICghb3BlbikgcmV0dXJuOyBpZiAodHlwZW9mIFdlYkFzc2VtYmx5ID09PSAndW5kZWZpbmVkJyB8fCB0eXBlb2YgSFRNTERpYWxvZ0VsZW1lbnQgPT09ICd1bmRlZmluZWQnKSB7IG9wZW4ucmVtb3ZlKCk7IHJldHVybjsgfVxyXG4gIGxldCBib3gsIHN0YWdlLCBub3RlLCBzY3JpcHQsIGdhbWUgPSBudWxsLCBydW4gPSAwO1xyXG4gIGNvbnN0IGJ1aWxkID0gKCkgPT4ge1xyXG4gICAgYm94ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGlhbG9nJyk7IGJveC5jbGFzc05hbWUgPSAnZ2FtZSc7IGJveC5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWxsZWRieScsICdnYW1lLXRpdGxlJyk7XHJcbiAgICBib3guaW5uZXJIVE1MID0gYDxkaXYgY2xhc3M9XCJnYW1lYmFyXCI+PGgyIGlkPVwiZ2FtZS10aXRsZVwiPlJvYm9TbGF5ZXI8L2gyPjxwPjxzcGFuIGNsYXNzPVwibW91c2VcIj48a2JkPkE8L2tiZD4gYW5kIDxrYmQ+RDwva2JkPiBydW4sIDxrYmQ+Vzwva2JkPiBqdW1wcywgY2xpY2sgdG8gYWltIGFuZCBzaG9vdC48L3NwYW4+PHNwYW4gY2xhc3M9XCJ0b3VjaFwiPlJ1biBhbmQganVtcCB3aXRoIHRoZSBidXR0b25zLCB0YXAgdG8gc2hvb3QuIEl0XHUyMDE5cyBlYXNpZXIgd2l0aCB0aGUgcGhvbmUgb24gaXRzIHNpZGUuPC9zcGFuPiBUaHJlZSBoZWFkc2hvdHMgc3RvcCBhIHJvYm90LjwvcD48YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cInRhZ1wiIGRhdGEtaz1cImNsb3NlXCI+Q2xvc2U8L2J1dHRvbj48L2Rpdj48ZGl2IGNsYXNzPVwiZ2FtZXN0YWdlXCI+PC9kaXY+PHAgY2xhc3M9XCJnYW1lbm90ZVwiIHJvbGU9XCJzdGF0dXNcIj48L3A+PGRpdiBjbGFzcz1cImdhbWVwYWQgdG91Y2hcIj48c3Bhbj48YnV0dG9uIHR5cGU9XCJidXR0b25cIiBkYXRhLXM9XCJhXCIgYXJpYS1sYWJlbD1cIlJ1biBsZWZ0XCI+XHUyNUMwPC9idXR0b24+PGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgZGF0YS1zPVwiZFwiIGFyaWEtbGFiZWw9XCJSdW4gcmlnaHRcIj5cdTI1QjY8L2J1dHRvbj48L3NwYW4+PGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgZGF0YS1zPVwid1wiPkp1bXA8L2J1dHRvbj48L2Rpdj5gO1xyXG4gICAgZG9jdW1lbnQuYm9keS5hcHBlbmQoYm94KTsgc3RhZ2UgPSBib3gucXVlcnlTZWxlY3RvcignLmdhbWVzdGFnZScpOyBub3RlID0gYm94LnF1ZXJ5U2VsZWN0b3IoJy5nYW1lbm90ZScpO1xyXG4gICAgYm94LnF1ZXJ5U2VsZWN0b3IoJ1tkYXRhLWs9Y2xvc2VdJykuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiBib3guY2xvc2UoKSk7IGJveC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChlKSA9PiB7IGlmIChlLnRhcmdldC5jbG9zZXN0Py4oJ1tkYXRhLWs9YWdhaW5dJykpIHN0YXJ0KCk7IH0pO1xyXG4gICAgYm94LmFkZEV2ZW50TGlzdGVuZXIoJ2Nsb3NlJywgKCkgPT4geyBydW4rKzsgcXVpdCgpOyBzdGFnZS5yZXBsYWNlQ2hpbGRyZW4oKTsgYnVzeShmYWxzZSk7IG92ZXIoKTsgb3Blbi5mb2N1cygpOyB9KTtcclxuICAgIGZvciAoY29uc3QgYiBvZiBib3gucXVlcnlTZWxlY3RvckFsbCgnW2RhdGEtc10nKSkgeyBjb25zdCBwcmVzcyA9IChvbikgPT4gKGUpID0+IHsgZS5wcmV2ZW50RGVmYXVsdCgpOyBnYW1lPy5fcG9ydF9rZXk/LihLRVlbYi5kYXRhc2V0LnNdLCBvbik7IH07IGIuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCAoZSkgPT4geyBiLnNldFBvaW50ZXJDYXB0dXJlPy4oZS5wb2ludGVySWQpOyBwcmVzcygxKShlKTsgfSk7IGZvciAoY29uc3QgdCBvZiBbJ3BvaW50ZXJ1cCcsICdwb2ludGVyY2FuY2VsJywgJ2xvc3Rwb2ludGVyY2FwdHVyZSddKSBiLmFkZEV2ZW50TGlzdGVuZXIodCwgcHJlc3MoMCkpOyBiLmFkZEV2ZW50TGlzdGVuZXIoJ2NvbnRleHRtZW51JywgKGUpID0+IGUucHJldmVudERlZmF1bHQoKSk7IH1cclxuICB9O1xyXG4gIGNvbnN0IHF1aXQgPSAoKSA9PiB7IGNvbnN0IGcgPSBnYW1lOyBnYW1lID0gbnVsbDsgaWYgKGcpIHRyeSB7IGcuX3BvcnRfa2V5KEtFWS5lc2MsIDEpOyBnLl9wb3J0X2tleShLRVkuZXNjLCAwKTsgZy5zZXRQYXVzZWQ/LihmYWxzZSk7IH0gY2F0Y2ggeyAvKiBpdCBoYXMgYWxyZWFkeSBlbmRlZCAqLyB9IH07XHJcbiAgY29uc3Qgc3RhcnQgPSBhc3luYyAoKSA9PiB7XHJcbiAgICBjb25zdCBtaW5lID0gKytydW47IHF1aXQoKTsgbm90ZS50ZXh0Q29udGVudCA9ICdMb2FkaW5nIHRoZSBnYW1lLCBhYm91dCAzIE1CXHUyMDI2JzsgY29uc3QgY2FudmFzID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnY2FudmFzJyk7IGNhbnZhcy50YWJJbmRleCA9IDA7IGNhbnZhcy5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnLCAnUm9ib1NsYXllciwgYSBzaWRlLXNjcm9sbGluZyBzaG9vdGVyJyk7IHN0YWdlLnJlcGxhY2VDaGlsZHJlbihjYW52YXMpO1xyXG4gICAgdHJ5IHtcclxuICAgICAgc2NyaXB0ID8/PSBuZXcgUHJvbWlzZSgob2ssIG5vKSA9PiB7IGNvbnN0IHMgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzY3JpcHQnKTsgcy5zcmMgPSB1cmwoJ2Fzc2V0cy9nYW1lL3JvYm9zbGF5ZXIuanMnKTsgcy5vbmxvYWQgPSBvazsgcy5vbmVycm9yID0gKCkgPT4geyBzY3JpcHQgPSBudWxsOyBubyhuZXcgRXJyb3IoJ3NjcmlwdCcpKTsgfTsgZG9jdW1lbnQuaGVhZC5hcHBlbmQocyk7IH0pOyBhd2FpdCBzY3JpcHQ7IGlmIChtaW5lICE9PSBydW4pIHJldHVybjtcclxuICAgICAgbGV0IGJlZ3VuID0gZmFsc2UsIGVuZGVkID0gZmFsc2U7IGNvbnN0IGcgPSBhd2FpdCBnbG9iYWxUaGlzLmNyZWF0ZVJvYm9TbGF5ZXIoeyBjYW52YXMsIGxvY2F0ZUZpbGU6IChmKSA9PiB1cmwoJ2Fzc2V0cy9nYW1lLycgKyBmKSwgcHJpbnQoKSB7fSwgb25FeGl0OiAoKSA9PiB7IGVuZGVkID0gdHJ1ZTsgaWYgKG1pbmUgIT09IHJ1biB8fCAhYmVndW4pIHJldHVybjsgZ2FtZSA9IG51bGw7IHN0YWdlLnJlcGxhY2VDaGlsZHJlbigpOyBub3RlLmlubmVySFRNTCA9ICdUaGUgcm9ib3RzIHdpbiB0aGlzIHJvdW5kLiA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImJ0blwiIGRhdGEtaz1cImFnYWluXCI+UGxheSBhZ2FpbjwvYnV0dG9uPic7IG5vdGUucXVlcnlTZWxlY3RvcignYnV0dG9uJykuZm9jdXMoKTsgfSB9KTtcclxuICAgICAgaWYgKG1pbmUgIT09IHJ1bikgeyBpZiAoIWVuZGVkKSB7IGdhbWUgPSBnOyBxdWl0KCk7IH0gcmV0dXJuOyB9IGlmIChlbmRlZCkgeyBzdGFnZS5yZXBsYWNlQ2hpbGRyZW4oKTsgbm90ZS50ZXh0Q29udGVudCA9ICdUaGlzIGJyb3dzZXIgY2FuXHUyMDE5dCBydW4gdGhlIGdhbWUuIFRoZSBmaWxtIHNob3dzIGhvdyBpdCBwbGF5cy4nOyByZXR1cm47IH0gYmVndW4gPSB0cnVlOyBnYW1lID0gZzsgbm90ZS50ZXh0Q29udGVudCA9IG1hdGNoTWVkaWEoJyhob3Zlcjogbm9uZSknKS5tYXRjaGVzID8gJ1RhcCB0aGUgcGljdHVyZSB0byBzdGFydC4nIDogJ0NsaWNrIHRoZSBwaWN0dXJlIHRvIHN0YXJ0Lic7IGNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsICgpID0+IHsgbm90ZS50ZXh0Q29udGVudCA9ICcnOyB9LCB7IG9uY2U6IHRydWUgfSk7IGNhbnZhcy5mb2N1cygpO1xyXG4gICAgfSBjYXRjaCB7IGlmIChtaW5lID09PSBydW4pIG5vdGUuaW5uZXJIVE1MID0gJ1RoZSBnYW1lIGRpZCBub3QgbG9hZC4gPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJidG5cIiBkYXRhLWs9XCJhZ2FpblwiPlRyeSBhZ2FpbjwvYnV0dG9uPic7IH1cclxuICB9O1xyXG4gIG9wZW4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7IGlmICghYm94KSBidWlsZCgpOyBidXN5KHRydWUpOyBib3guc2hvd01vZGFsKCk7IHN0YXJ0KCk7IH0pOyBvcGVuLmhpZGRlbiA9IGZhbHNlO1xyXG4gIHJldHVybiB7IGdldCBnYW1lKCkgeyByZXR1cm4gZ2FtZTsgfSB9O1xyXG59XHJcbiIsICIvLyBTY3JvbGwgaXMgdGhlIHdhbGsuIFRoZSBwYWdlIHNjcm9sbHMgbmF0aXZlbHk7IHRoaXMgZmlsZSB0dXJucyB0aGUgc2Nyb2xsXHJcbi8vIHBvc2l0aW9uIGludG8gYSBwbGFjZSBvbiB0aGUgbWFwLCB1bnJvbGxzIHRoZSBwYXBlciB0aGF0IGZhciBhbmQgZHJhd3MgaXQuXHJcbmltcG9ydCB7IENIQVBURVJTLCBMLCBXLCBULCBhdCB9IGZyb20gJy4vbWFwLmpzJztcclxuaW1wb3J0IHsgY3JlYXRlRW5naW5lLCByaXNlQXQgfSBmcm9tICcuL2VuZ2luZS5qcyc7XHJcbmltcG9ydCB7IGhleFJnYiwgaGV4TGluLCBtaXgsIGNsYW1wLCBzbW9vdGgsIGRhbXAsIHByb2plY3QsIGJhY2tPdXQsIHRycywgZ3JvdW5kIH0gZnJvbSAnLi9tYXRoLmpzJztcclxuaW1wb3J0IHsgY2FtZXJhLCByb2xsLCB3b3JsZCB9IGZyb20gJy4vdmlldy5qcyc7XHJcbmltcG9ydCB7IGFyeWFuLCByb2JvdCwgc3RyaWRlLCBibGVuZCwgVkVSTUlMSU9OIH0gZnJvbSAnLi9jYXN0LmpzJztcclxuaW1wb3J0IHsgUywgTElGRSwgUEFJTlQsIHBhaW50ZXIgfSBmcm9tICcuL2xpZmUuanMnO1xyXG5pbXBvcnQgeyBpbml0RGVtb3MgfSBmcm9tICcuL2RlbW9zLmpzJztcclxuaW1wb3J0IHsgaW5pdEdhbWUgfSBmcm9tICcuL2dhbWUuanMnO1xyXG5cclxuY29uc3Qgcm9vdCA9IGRvY3VtZW50LmRvY3VtZW50RWxlbWVudCwgJCA9IChxLCBlID0gZG9jdW1lbnQpID0+IGUucXVlcnlTZWxlY3RvcihxKSwgJCQgPSAocSwgZSA9IGRvY3VtZW50KSA9PiBbLi4uZS5xdWVyeVNlbGVjdG9yQWxsKHEpXTtcclxuY29uc3QgcXVlcnkgPSBuZXcgVVJMU2VhcmNoUGFyYW1zKGxvY2F0aW9uLnNlYXJjaCksIGN2ID0gJCgnI3N0YWdlJyksIHNlY3MgPSAkJCgnLmNoJyksIHBhbmVscyA9IHNlY3MubWFwKChzKSA9PiAkKCcucGFuZWwnLCBzKSksIGxpbmtzID0gJCQoJy50cmFpbCBhJyk7XHJcbmNvbnN0IHdpZGUgPSBtYXRjaE1lZGlhKCcobWluLXdpZHRoOiA5MDBweCknKSwgY2FsbSA9IG1hdGNoTWVkaWEoJyhwcmVmZXJzLXJlZHVjZWQtbW90aW9uOiByZWR1Y2UpJyksIE4gPSBDSEFQVEVSUy5sZW5ndGgsIExBU1QgPSBOIC0gMTtcclxuY29uc3QgUEFMID0gQ0hBUFRFUlMubWFwKChjKSA9PiBoZXhSZ2IoYy5iZykpLCBpZE9mID0gKGkpID0+IENIQVBURVJTW2ldLmlkO1xyXG5jb25zdCBIT0xEID0gWzAuMjUsIDAuNSwgMC41LCAwLjQ1LCAwLjUsIDAuNDUsIDAuNywgMC40LCAwLjQ1LCAwLjQ1LCAwLjUsIDAuNSwgMC40NSwgMC41XTsgLy8gc2NyZWVucyBvZiBzY3JvbGwgc3BlbnQgaW4gZWFjaCBjaGFwdGVyXHJcbi8vIGhvdyBmYXIgaW50byBpdHMgcGFuZWwgaGUgc3RvcHMsIGFuZCB3aGVyZSB0aGUgcm9ib3Qgc3RhbmRzIGJlc2lkZSBoaW1cclxuY29uc3QgU1RBTkQgPSB7IGNhbXA6IDcuNSwgYmVhY2g6IDguOSwgbWFjaGluZTogOC40LCBoYW5kczogOC40LCBzdGFyczogOC42LCBzd2FtcDogNy42LCByaWRnZTogOC40LCByaXZlcjogNS4zLCBjYW55b246IDQuMywgc3Rvcm06IDcuOCwganVuZ2xlOiA3LjIsIGNhbXA0OiA2LjcsIGNpdHk6IDYuNCwgZWRnZTogNC42IH07XHJcbmNvbnN0IEJPVCA9IHsgY2FtcDogWy0xLjU1LCAwLjZdLCBiZWFjaDogWy0xLjYsIDAuNl0sIG1hY2hpbmU6IFsxLjMsIDAuNF0sIGhhbmRzOiBbLTEuMywgMC40XSwgc3RhcnM6IFstMS4zLCAwLjRdLCBzd2FtcDogWy0xLjMsIDAuNF0sIHJpZGdlOiBbLTEuMjUsIDAuNF0sIHJpdmVyOiBbLTEuMywgMC4zXSwgY2FueW9uOiBbLTEuMywgMC4xXSwgc3Rvcm06IFsxLjMsIDAuNF0sIGp1bmdsZTogWy0xLjI1LCAwLjRdLCBjYW1wNDogWzEuMywgMC40XSwgY2l0eTogWy0xLjMsIDAuNF0sIGVkZ2U6IFstMS4zNSwgMC4yXSB9O1xyXG5jb25zdCBHQUlOID0gWywgJ2EgaGVhcnRiZWF0JywgJ2luc3RydWN0aW9ucycsICdhbiBleWUnLCAndGFzdGUnLCAnYSBuZXcgY29hdCcsICdhIHNjYXJmJywgJ2Egc3Ryb25nIGJhY2snLCAnaGFuZHMnLCAnYSBtZW1vcnknLCAnYSB2b2ljZScsICdmcmllbmRzJywgJ2Egc2l4dGggc2Vuc2UnXTtcclxuXHJcbmNvbnN0IHN0ID0geyBwYXVzZWQ6IGNhbG0ubWF0Y2hlcywgY2xvY2s6IDAsIHdha2U6IDAsIHM6IDAsIGc6IFNUQU5ELmNhbXAsIGk6IDAsIHE6IDAsIHJlYWN0OiBudWxsLCBob3Q6IG51bGwgfSwgcHRyID0geyB4OiAwLCB5OiAwLCBvbjogZmFsc2UsIHNlZW46IC05IH07XHJcbi8vIG9uZSBjYW1lcmEgcGVyIGNoYXB0ZXI6IGhvdyBzdGVlcGx5IGl0IGxvb2tzIGRvd24sIGhvdyBmYXIgaXQgc3RhbmRzIHRvIHRoZSBzaWRlLCBob3cgY2xvc2UgaXQgY29tZXNcclxuY29uc3QgU0hPVCA9IHsgY2FtcDogWzAuNjIsIC0wLjI0LCAxXSwgYmVhY2g6IFswLjYyLCAtMC4yNiwgMV0sIG1hY2hpbmU6IFswLjc2LCAtMC4zMiwgMV0sIGhhbmRzOiBbMC40NywgLTAuMTIsIDEuMDRdLCBzdGFyczogWzAuNSwgLTAuMjYsIDEuMDJdLCBzd2FtcDogWzAuNywgLTAuMiwgMV0sIHJpZGdlOiBbMC41LCAtMC4zMiwgMS4wMl0sIHJpdmVyOiBbMC45LCAtMC4xNCwgMV0sIGNhbnlvbjogWzAuNTIsIC0wLjM2LCAxLjAyXSwgc3Rvcm06IFswLjYsIC0wLjE4LCAxXSwganVuZ2xlOiBbMC44LCAtMC4yOCwgMV0sIGNhbXA0OiBbMC42LCAtMC4xNCwgMS4wNF0sIGNpdHk6IFswLjQ2LCAtMC4yNCwgMS4wNF0sIGVkZ2U6IFswLjY2LCAtMC4yLCAxLjEyXSB9O1xyXG5jb25zdCB2aWV3ID0geyBzcGFuOiAxNiwgc3g6IDAuMywgc3k6IDAsIHg6IDAsIHo6IDkuMiwgcGl0Y2g6IDAuNywgeWF3OiAtMC4yNCB9OyBsZXQgc2hvdHMgPSBbXTtcclxubGV0IEUgPSBudWxsLCB2dyA9IDEsIHZoID0gMSwgY3cgPSAxLCBjaCA9IDEsIGN4ID0gMCwgZHByID0gMSwgcXVhbGl0eSA9IDEsIHN0b3BzID0gW10sIGNhbSA9IG51bGw7XHJcblxyXG4vLyAtLS0tLS0tLS0tIGVtYWlsLCBhc3NlbWJsZWQgaGVyZSBzbyBzY3JhcGVycyBkbyBub3QgZ2V0IGl0IGZvciBmcmVlIC0tLS0tLS0tLS1cclxuY29uc3QgbWFpbCA9IFsnYXJ5YW5zaHJpdmFzdGF2NjAzJywgJ2dtYWlsLmNvbSddLmpvaW4oJ0AnKTtcclxuZm9yIChjb25zdCBhIG9mICQkKCdbZGF0YS1tYWlsXScpKSBhLmhyZWYgPSAnbWFpbHRvOicgKyBtYWlsICsgJz9zdWJqZWN0PScgKyBlbmNvZGVVUklDb21wb25lbnQoJ0kgd2Fsa2VkIHlvdXIgbWFwJyk7XHJcblxyXG5zZWNzLmZvckVhY2goKGUsIGkpID0+IHsgaWYgKGkpIHsgY29uc3QgbiA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTsgbi5jbGFzc05hbWUgPSAnbnVtZXJhbCc7IG4uc2V0QXR0cmlidXRlKCdhcmlhLWhpZGRlbicsICd0cnVlJyk7IG4udGV4dENvbnRlbnQgPSBpOyBlLnByZXBlbmQobik7IH0gfSk7XHJcblxyXG4vLyAtLS0tLS0tLS0tIGxheW91dDogbWVhc3VyZSBvbmNlLCB0aGVuIHNjcm9sbGluZyBpcyBhcml0aG1ldGljIC0tLS0tLS0tLS1cclxuZnVuY3Rpb24gbWVhc3VyZSgpIHtcclxuICB2aCA9IGlubmVySGVpZ2h0OyBjb25zdCBkZXNrID0gd2lkZS5tYXRjaGVzOyB2dyA9IHJvb3QuY2xpZW50V2lkdGg7IGN3ID0gY3YuY2xpZW50V2lkdGggfHwgdnc7IGNoID0gY3YuY2xpZW50SGVpZ2h0IHx8IHZoOyBjeCA9IGN2LmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpLmxlZnQ7XHJcbiAgZHByID0gTWF0aC5taW4oZGV2aWNlUGl4ZWxSYXRpbyB8fCAxLCAyKSAqIHF1YWxpdHk7IEUuc2l6ZShNYXRoLnJvdW5kKGN3ICogZHByKSwgTWF0aC5yb3VuZChjaCAqIGRwcikpOyBjb25zdCBhdF8gPSAoeCwgdywgeSA9IDApID0+IHByb2plY3QoRS52cCwgeCwgeSwgLXcsIGN3LCBjaCk7XHJcbiAgY29uc3QgbGVmdCA9IHBhbmVsc1s0XS5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKS5yaWdodCArIDMwIC0gY3gsIHJpZ2h0ID0gdncgLSAyMiAtIGN4O1xyXG4gIHNob3RzID0gQ0hBUFRFUlMubWFwKChjKSA9PiB7IGNvbnN0IFtwaXRjaCwgeWF3LCBuZWFyXSA9IFNIT1RbYy5pZF0sIHYgPSB7IHNwYW46IDE2LCBzeDogZGVzayA/IDAuMyA6IDAsIHN5OiAwLCB4OiAwLCB6OiA5LjQsIHBpdGNoOiBkZXNrID8gcGl0Y2ggOiBtaXgoMC43NiwgcGl0Y2gsIDAuNSksIHlhdzogZGVzayA/IHlhdyA6IHlhdyAqIDAuNjIgfSwgYWltID0gKCkgPT4gRS5haW0oY2FtZXJhKDAsIHYpKTtcclxuICAgIGlmIChkZXNrKSB7IC8vIHRoZSBzaGVldCBzdGFydHMgcmlnaHQgb2YgdGhlIHdvcmRzOyBpdHMgbmVhciBjb3JuZXIgbWF5IGxlYXZlIHRoZSBwaWN0dXJlLCB0aGUgbGFuZHNjYXBlIG1heSBub3RcclxuICAgICAgY29uc3QgZW5kcyA9ICgpID0+IFtNYXRoLm1pbihhdF8oLVcgLyAyLCAxNC41KVswXSArIDIyLCBhdF8oLVcgLyAyLCAxMClbMF0sIGF0XygtVyAvIDIsIDQpWzBdKSwgTWF0aC5tYXgoYXRfKDUuNCwgNSlbMF0sIGF0Xyg1LjQsIDkpWzBdKV07IGZvciAobGV0IG4gPSAwOyBuIDwgNzsgbisrKSB7IGFpbSgpOyBjb25zdCBbYSwgYl0gPSBlbmRzKCk7IHYuc3BhbiA9IGNsYW1wKHYuc3BhbiAqICgoYiAtIGEpIC8gKHJpZ2h0IC0gbGVmdCkpLCAxMywgMzQpOyBhaW0oKTsgY29uc3QgW3AsIHFdID0gZW5kcygpOyB2LnN4ID0gY2xhbXAodi5zeCArICgoKGxlZnQgKyByaWdodCkgLyAyIC0gKHAgKyBxKSAvIDIpIC8gY3cpICogMiwgLTAuMywgMSk7IH1cclxuICAgICAgdi5zcGFuID0gKE1hdGgubWF4KHYuc3BhbiwgY2ggLyA5MikgKiAxLjA2KSAvIG5lYXI7IHYuc3ggKz0gMC4wMjsgZm9yIChsZXQgbiA9IDA7IG4gPCA1OyBuKyspIHsgYWltKCk7IHYuc3kgPSBjbGFtcCh2LnN5ICsgKChhdF8oLVcgLyAyICsgMSwgMC41NSlbMV0gLSAoY2ggLSAxNikpIC8gY2gpICogMiwgLTAuOCwgMC44KTsgfVxyXG4gICAgfSBlbHNlIGZvciAobGV0IG4gPSAwOyBuIDwgNjsgbisrKSB7IGFpbSgpOyBjb25zdCBhID0gYXRfKC01LjcsIDYpWzBdLCBiID0gYXRfKDUuNywgNilbMF07IHYuc3BhbiA9IE1hdGgubWF4KDEyLCB2LnNwYW4gKiAoKGIgLSBhKSAvIChjdyAtIDEwKSkpOyBhaW0oKTsgdi5zeCArPSAoKGN3IC8gMiAtIChhdF8oLTUuNywgNilbMF0gKyBhdF8oNS43LCA2KVswXSkgLyAyKSAvIGN3KSAqIDI7IHYuc3kgPSBjbGFtcCh2LnN5ICsgKChjaCAqIDAuNjYgLSBhdF8oMCwgNy40KVsxXSkgLyBjaCkgKiAtMiwgLTAuNiwgMC42KTsgfVxyXG4gICAgcmV0dXJuIHY7IH0pOyBPYmplY3QuYXNzaWduKHZpZXcsIHNob3RzW2NsYW1wKE1hdGgucm91bmQoc3QucyksIDAsIExBU1QpXSk7XHJcbiAgY29uc3QgWSA9IHNjcm9sbFk7XHJcbiAgaWYgKGRlc2spIHtcclxuICAgIGNvbnN0IHRvcCA9IDc0LCBsb3cgPSAyMiwgZ2FwID0gTWF0aC5yb3VuZCh2aCAqIDAuMyk7IGxldCB5ID0gMDsgc3RvcHMgPSBwYW5lbHMubWFwKChwLCBpKSA9PiB7IGNvbnN0IGggPSBwLm9mZnNldEhlaWdodCwgZml0cyA9IGggPD0gdmggLSB0b3AgLSBsb3csIHQgPSBmaXRzID8gaSA/IE1hdGgubWF4KHRvcCwgKHZoIC0gaCkgLyAyICsgMTQpIDogTWF0aC5tYXgodG9wLCAodmggLSBoKSAvIDIpIDogdmggLSBsb3cgLSBoLCB1cCA9IGkgPyBnYXAgKyBNYXRoLm1heCgwLCB0b3AgLSAyMCkgOiBNYXRoLm1heCh0LCB0b3ApLCBkb3duID0gaSA9PT0gTEFTVCA/IE1hdGgubWF4KDYwLCB2aCAqIDAuMjgpIDogZ2FwLCBob2xkID0gSE9MRFtpXSAqIHZoLCBIID0gTWF0aC5yb3VuZCh1cCArIGggKyBob2xkICsgZG93biksIHNlYyA9IHNlY3NbaV07IHNlYy5zdHlsZS5oZWlnaHQgPSBIICsgJ3B4JzsgcC5zdHlsZS5tYXJnaW5Ub3AgPSBNYXRoLnJvdW5kKHVwKSArICdweCc7IHAuc3R5bGUubWFyZ2luQm90dG9tID0gTWF0aC5yb3VuZChkb3duKSArICdweCc7IHAuc3R5bGUuc2V0UHJvcGVydHkoJy0tdCcsIE1hdGgucm91bmQodCkgKyAncHgnKTsgY29uc3QgbyA9IHsgaW46IE1hdGgubWF4KDAsIHkgKyB1cCAtIE1hdGgubWF4KHQsIHRvcCkpLCBvdXQ6IHkgKyBIIC0gZG93biAtIGggLSB0IH07IHkgKz0gSDsgcmV0dXJuIG87IH0pO1xyXG4gIH0gZWxzZSB7XHJcbiAgICBwYW5lbHMuZm9yRWFjaCgocCwgaSkgPT4geyBwLnN0eWxlLm1hcmdpblRvcCA9IHAuc3R5bGUubWFyZ2luQm90dG9tID0gc2Vjc1tpXS5zdHlsZS5oZWlnaHQgPSAnJzsgfSk7XHJcbiAgICBjb25zdCB0b3BzID0gc2Vjcy5tYXAoKGUpID0+IGUuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCkudG9wICsgWSk7IHN0b3BzID0gdG9wcy5tYXAoKHQsIGkpID0+ICh7IGluOiBpID8gdCAtIChjaCA8IHZoID8gY2ggKyAodmggLSBjaCkgKiAwLjA4IDogdmggKiAwLjMpIDogMCwgb3V0OiBpIDwgTEFTVCA/IHRvcHNbaSArIDFdIC0gdmggKiAwLjkzIDogdCArIHNlY3NbTEFTVF0ub2Zmc2V0SGVpZ2h0IC0gdmggfSkpOyBzdG9wc1tMQVNUXS5vdXQgPSBNYXRoLm1pbihzdG9wc1tMQVNUXS5vdXQsIHN0b3BzW0xBU1RdLmluICsgdmggKiAwLjU1KTsgc3RvcHMuZm9yRWFjaCgocSwgaSkgPT4geyBpZiAocS5vdXQgPCBxLmluICsgNDApIHEub3V0ID0gcS5pbiArIDQwOyBpZiAoaSAmJiBxLmluIDwgc3RvcHNbaSAtIDFdLm91dCArIDYwKSBxLmluID0gc3RvcHNbaSAtIDFdLm91dCArIDYwOyB9KTtcclxuICB9XHJcbn1cclxuLy8gc2Nyb2xsIHBvc2l0aW9uIC0+IHsgczogcGxhY2Ugb24gdGhlIG1hcCBpbiBjaGFwdGVycywgaTogY2hhcHRlciBoZWxkIChvciBiZWluZyBsZWZ0KSwgcTogcHJvZ3Jlc3MgdGhyb3VnaCBpdHMgaG9sZCB9XHJcbmZ1bmN0aW9uIGxvY2F0ZSh5KSB7XHJcbiAgbGV0IGkgPSAwOyB3aGlsZSAoaSA8IExBU1QgJiYgeSA+PSBzdG9wc1tpICsgMV0uaW4pIGkrKzsgY29uc3QgYSA9IHN0b3BzW2ldLCBiID0gc3RvcHNbaSArIDFdO1xyXG4gIGlmICh5IDw9IGEub3V0IHx8ICFiKSByZXR1cm4geyBzOiBpLCBpLCBxOiBjbGFtcCgoeSAtIGEuaW4pIC8gKGEub3V0IC0gYS5pbikpLCBmOiAwIH07XHJcbiAgY29uc3QgZiA9IGNsYW1wKCh5IC0gYS5vdXQpIC8gTWF0aC5tYXgoMSwgYi5pbiAtIGEub3V0KSk7IHJldHVybiB7IHM6IGkgKyBmLCBpLCBxOiAxLCBmIH07XHJcbn1cclxuY29uc3QgcGxhY2UgPSAoW2ksIHEsIGZdKSA9PiAoZiAmJiBpIDwgTEFTVCA/IG1peChzdG9wc1tpXS5vdXQsIHN0b3BzW2kgKyAxXS5pbiwgZikgOiBtaXgoc3RvcHNbaV0uaW4sIHN0b3BzW2ldLm91dCwgcSkpO1xyXG5jb25zdCByZWFkaW5nID0gKCkgPT4geyBsZXQgaSA9IDA7IHNlY3MuZm9yRWFjaCgoZSwgaykgPT4geyBpZiAoZS5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKS50b3AgPD0gaW5uZXJIZWlnaHQgKiAwLjUpIGkgPSBrOyB9KTsgcmV0dXJuIGk7IH07XHJcbmNvbnN0IGFuY2hvciA9ICgpID0+IHsgdHJ5IHsgcmV0dXJuIGxvY2F0aW9uLmhhc2gubGVuZ3RoID4gMSA/IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKGRlY29kZVVSSUNvbXBvbmVudChsb2NhdGlvbi5oYXNoLnNsaWNlKDEpKSkgOiBudWxsOyB9IGNhdGNoIHsgcmV0dXJuIG51bGw7IH0gfTtcclxuXHJcbi8vIC0tLS0tLS0tLS0gdGhlIHdhbGs6IGcgaXMgdGhlIGRpc3RhbmNlIGFsb25nIHRoZSB3aG9sZSBzaGVldCAtLS0tLS0tLS0tXHJcbmNvbnN0IHN0b3AgPSAoaSwgcSkgPT4gaSAqIEwgKyBTVEFORFtpZE9mKGkpXSArIChxIC0gMC41KSAqIDAuNywgdHJhaWxPZiA9IChpKSA9PiBFPy5yb29tc1tpZE9mKGkpXT8uaC50cmFpbDtcclxuZnVuY3Rpb24gd2FsayhnKSB7XHJcbiAgY29uc3QgaSA9IGNsYW1wKE1hdGguZmxvb3IoZyAvIEwpLCAwLCBMQVNUKSwgdyA9IGcgLSBpICogTCwgdCA9IHRyYWlsT2YoaSk7IGlmICghdCkgcmV0dXJuIFs0LCAwLCAtZ107IGxldCBrID0gMDsgd2hpbGUgKGsgPCB0Lmxlbmd0aCAtIDIgJiYgLXRbayArIDFdWzJdIDwgdykgaysrO1xyXG4gIGNvbnN0IGEgPSB0W2tdLCBiID0gdFtrICsgMV0sIHUgPSBjbGFtcCgodyArIGFbMl0pIC8gKGFbMl0gLSBiWzJdIHx8IDEpKTsgcmV0dXJuIFttaXgoYVswXSwgYlswXSwgdSksIG1peChhWzFdLCBiWzFdLCB1KSwgLWddO1xyXG59XHJcbmNvbnN0IGhlaWdodEF0ID0gKGksIHgsIHopID0+IHsgY29uc3QgbCA9IEU/LnJvb21zW2lkT2YoaSldPy5oLmx2OyBpZiAoIWwpIHJldHVybiAwOyBjb25zdCBhID0gY2xhbXAoTWF0aC5mbG9vcigoeCAvIFcgKyAwLjUpICogbC54KSwgMCwgbC54IC0gMSksIGIgPSBjbGFtcChNYXRoLmZsb29yKCgteiAvIEwpICogbC53KSwgMCwgbC53IC0gMSk7IHJldHVybiBwYXJzZUludChsLnNbYiAqIGwueCArIGFdLCAzNikgKiBUOyB9O1xyXG5cclxuLy8gLS0tLS0tLS0tLSBvbmUgZnJhbWUgLS0tLS0tLS0tLVxyXG5jb25zdCBwbGF5ZWQgPSBuZXcgU2V0KCksIGxlYXJuZWQgPSBuZXcgTWFwKCk7IGxldCBiZWF0ID0gMSAvIDYwLCBmaW5lID0gMCwgdHJpZXMgPSAwLCBzaW5jZSA9IDAsIG9wZW4gPSA5LCBsYXN0ID0gMCwgZHJhd24gPSAwLCBzbG93ID0gMCwgbGFzdFkgPSAwLCBidXN5ID0gMCwgZGlydHkgPSB0cnVlLCBoZXJlID0gLTEsIGxvb2sgPSBbMCwgMF0sIHR4ID0gMCwgdHkgPSAwO1xyXG5jb25zdCB3aGVyZSA9ICQoJyN3aGVyZScpLCBoZWFkcyA9IHBhbmVscy5tYXAoKHAsIGkpID0+IChpID8gJCgnaDInLCBwKSA6IG51bGwpKTsgbGV0IGJ1c3lOYW1lID0gLTEsIG5hbWVPZmYgPSBmYWxzZTsgY29uc3QgbWUgPSB7IHlhdzogMC4yLCBzdGVwOiAwLCB2OiAwLCBnbzogMCwgaG9wOiAwLCB5OiAwIH0sIGJvdCA9IHsgeDogMCwgejogMCwgeWF3OiAwLjIsIHN0ZXA6IDAsIGs6IDAsIHk6IDAsIGJvcm46IC05IH0sIGRvdCA9IHsgeDogMC4zLCB6OiAtNywgaHg6IDAsIGh6OiAtNyB9LCBwZW4gPSB7IHU6IDAsIGF0OiAwLCBvd246IGZhbHNlLCBtZTogMCB9O1xyXG5leHBvcnQgY29uc3QgcG9rZSA9ICgpID0+IHsgYnVzeSA9IHBlcmZvcm1hbmNlLm5vdygpICsgNTAwMDsgZGlydHkgPSB0cnVlOyB9O1xyXG5jb25zdCB0dXJuID0gKGEsIGIsIGssIGR0KSA9PiB7IGxldCBkID0gKGIgLSBhKSAlIChNYXRoLlBJICogMik7IGlmIChkID4gTWF0aC5QSSkgZCAtPSBNYXRoLlBJICogMjsgaWYgKGQgPCAtTWF0aC5QSSkgZCArPSBNYXRoLlBJICogMjsgcmV0dXJuIGEgKyBkICogKDEgLSBNYXRoLmV4cCgtayAqIGR0KSk7IH07XHJcblxyXG5mdW5jdGlvbiBmcmFtZShub3cpIHtcclxuICBpZiAoIUUpIHJldHVybjsgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKGZyYW1lKTsgaWYgKHN0LmF3YXkpIHsgbGFzdCA9IG5vdzsgcmV0dXJuOyB9IGNvbnN0IHkgPSBzY3JvbGxZLCBtb3ZlZCA9IHkgIT09IGxhc3RZLCBkdCA9IE1hdGgubWluKDAuMDUsIChub3cgLSBsYXN0KSAvIDEwMDAgfHwgMC4wMTYpOyBpZiAobW92ZWQpIHsgcG9rZSgpOyBsYXN0WSA9IHk7IH1cclxuICBjb25zdCBhd2FrZSA9ICFzdC5wYXVzZWQgfHwgbm93IDwgc3Qud2FrZTsgaWYgKCFhd2FrZSAmJiAhZGlydHkpIHsgbGFzdCA9IG5vdzsgcmV0dXJuOyB9IGlmIChub3cgPiBidXN5ICYmIChub3cgLSBkcmF3biA8IDMwIHx8IG5vdyA+IGJ1c3kgKyA2MDAwMCkpIHJldHVybjsgLy8gMzAgZnBzIHdoZW4gbm9ib2R5IGlzIGRvaW5nIGFueXRoaW5nLCBub3RoaW5nIGF0IGFsbCBhZnRlciBhIG1pbnV0ZVxyXG4gIGlmIChhd2FrZSkgc3QuY2xvY2sgKz0gZHQ7IGNvbnN0IFQwID0gc3QuY2xvY2ssIFAgPSBsb2NhdGUoeSk7IGxhc3QgPSBub3c7IGRyYXduID0gbm93OyBkaXJ0eSA9IGZhbHNlO1xyXG4gIGNvbnN0IGdvYWxTID0gc3QucGF1c2VkID8gKFAuZiA8IDAuNSA/IFAuaSA6IFAuaSArIDEpIDogUC5zLCBnb2FsRyA9IHN0LnBhdXNlZCA/IHN0b3AoZ29hbFMsIDAuNSkgOiBQLmYgPyBtaXgoc3RvcChQLmksIDEpLCBzdG9wKFAuaSArIDEsIDApLCBQLmYpIDogc3RvcChQLmksIFAucSksIHdhcyA9IHN0Lmc7XHJcbiAgaWYgKHN0LnBhdXNlZCB8fCBNYXRoLmFicyhnb2FsRyAtIHN0LmcpID4gTCAqIDIuNSkgeyBzdC5zID0gZ29hbFM7IHN0LmcgPSBnb2FsRzsgfSBlbHNlIHsgc3QucyA9IE1hdGguYWJzKGdvYWxTIC0gc3QucykgPCAwLjAwMDQgPyBnb2FsUyA6IGRhbXAoc3QucywgZ29hbFMsIDksIGR0KTsgc3QuZyA9IE1hdGguYWJzKGdvYWxHIC0gc3QuZykgPCAwLjAwMiA/IGdvYWxHIDogZGFtcChzdC5nLCBnb2FsRywgOSwgZHQpOyBpZiAoc3QuZyAhPT0gZ29hbEcpIGRpcnR5ID0gdHJ1ZTsgfVxyXG4gIHN0LmkgPSBQLmk7IHN0LnEgPSBzdC5wYXVzZWQgJiYgUC5mID49IDAuNSA/IDAgOiBQLnE7IGNvbnN0IHMgPSBzdC5zLCBuZWFyID0gY2xhbXAoTWF0aC5yb3VuZChzKSwgMCwgTEFTVCksIGlkID0gaWRPZihuZWFyKSwgcmVzdCA9IE1hdGguYWJzKHMgLSBuZWFyKSA8IDAuMDU7IGlmICghcmVzdCkgc2luY2UgPSBUMDsgY29uc3Qgc3RheSA9IHN0LnBhdXNlZCA/IDkgOiBUMCAtIHNpbmNlO1xyXG4gIGlmIChuZWFyICE9PSBoZXJlKSBhcnJpdmUobmVhcik7IGlmIChyZXN0ICYmICFzdC5wYXVzZWQgJiYgc3RheSA+IDAuOSAmJiBvcGVuID4gMSAmJiAhcGxheWVkLmhhcyhuZWFyKSkgeyBwbGF5ZWQuYWRkKG5lYXIpOyBkZW1vcy5hdXRvKGlkKTsgfVxyXG4gIGlmIChvcGVuIDwgMSkgb3BlbiA9IHN0LnBhdXNlZCA/IDkgOiBvcGVuICsgKGR0IC8gMi42KSAqIChzdC5zID4gMC4wMyA/IDYgOiAxKTsgY29uc3Qgb3AgPSBvcGVuIDwgMSA/IDEgLSAoMSAtIHNtb290aCgwLCAxLCBvcGVuKSkgKiogMS42IDogMTtcclxuICBpZiAoIXdpZGUubWF0Y2hlcyB8fCBjdyA8IHZ3KSB7IGNvbnN0IGkgPSBjbGFtcChNYXRoLmZsb29yKHMpLCAwLCBMQVNUKSwgZiA9IHNtb290aCgwLjM1LCAwLjY1LCBzIC0gaSksIGEgPSBQQUxbaV0sIGIgPSBQQUxbTWF0aC5taW4oTEFTVCwgaSArIDEpXTsgY3Yuc3R5bGUuYmFja2dyb3VuZENvbG9yID0gYHJnYigke2EubWFwKCh2LCBrKSA9PiBNYXRoLnJvdW5kKG1peCh2LCBiW2tdLCBmKSAqIDI1NSkpLmpvaW4oJyAnKX0pYDsgfVxyXG5cclxuICB7IGNvbnN0IGggPSBoZWFkc1tuZWFyXSwgciA9IGg/LmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpLCBnb25lID0gISFyICYmIHJlc3QgJiYgci5ib3R0b20gPCAod2lkZS5tYXRjaGVzID8gNjQgOiBjdyA8IHZ3ID8gNjAgOiBjaCArIDYpOyB7IGNvbnN0IHVuZGVyID0gd2lkZS5tYXRjaGVzICYmIFtuZWFyIC0gMSwgbmVhciwgbmVhciArIDFdLnNvbWUoKGspID0+IHsgY29uc3QgcSA9IHBhbmVsc1trXT8uZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7IHJldHVybiBxICYmIHEudG9wIDwgNjQgJiYgcS5ib3R0b20gPiA4OyB9KTsgaWYgKG5hbWVPZmYgIT09IHVuZGVyKSB7IG5hbWVPZmYgPSB1bmRlcjsgcm9vdC5jbGFzc0xpc3QudG9nZ2xlKCd1bmRlcicsIHVuZGVyKTsgfSB9IGlmIChidXN5TmFtZSAhPT0gKGdvbmUgPyBuZWFyIDogLTEpKSB7IGJ1c3lOYW1lID0gZ29uZSA/IG5lYXIgOiAtMTsgcm9vdC5jbGFzc0xpc3QudG9nZ2xlKCd3aGVyZScsIGdvbmUpOyBpZiAoZ29uZSkgeyB3aGVyZS50ZXh0Q29udGVudCA9IGgudGV4dENvbnRlbnQ7IHdoZXJlLnN0eWxlLnNldFByb3BlcnR5KCctLXcnLCBDSEFQVEVSU1tuZWFyXS5pbmspOyB3aGVyZS5zdHlsZS5zZXRQcm9wZXJ0eSgnLS1pJywgQ0hBUFRFUlNbbmVhcl0uYmcpOyB9IH0gfVxyXG5cclxuICAvLyB0aGUgY2FtZXJhIHN3YXlzIGEgbGl0dGxlIGFuZCBmb2xsb3dzIHRoZSBwb2ludGVyIGEgbGl0dGxlXHJcbiAgeyBjb25zdCBpID0gY2xhbXAoTWF0aC5mbG9vcihzKSwgMCwgTEFTVCksIGEgPSBzaG90c1tpXSwgYiA9IHNob3RzW01hdGgubWluKExBU1QsIGkgKyAxKV0sIGYgPSBzbW9vdGgoMC4xLCAwLjksIHMgLSBpKTsgZm9yIChjb25zdCBrIGluIGEpIHZpZXdba10gPSBtaXgoYVtrXSwgYltrXSwgZik7IH1cclxuICBjb25zdCBzZWVuID0gbm93IC8gMTAwMCAtIHB0ci5zZWVuLCBWID0geyAuLi52aWV3IH07IHR4ID0gZGFtcCh0eCwgcHRyLngsIDE0LCBkdCk7IHR5ID0gZGFtcCh0eSwgcHRyLnksIDE0LCBkdCk7IGlmICghc3QucGF1c2VkKSB7IFYueWF3ICs9IE1hdGguc2luKFQwICogMC4yMSkgKiAwLjAxMjsgVi5waXRjaCArPSBNYXRoLnNpbihUMCAqIDAuMjkpICogMC4wMDY7IGlmIChwdHIub24pIHsgVi55YXcgKz0gKHR4IC8gdncgLSAwLjUpICogLTAuMDU7IFYucGl0Y2ggKz0gKHR5IC8gdmggLSAwLjUpICogMC4wMzsgfSB9XHJcbiAgY29uc3QgY3MgPSBzICsgKHJlc3QgfHwgUC5mID8gMCA6IDApICsgKFAuZiA/IDAgOiAoc3QucSAtIDAuNSkgKiAwLjAyKTsgY2FtID0gY2FtZXJhKGNzLCBWKTsgRS5haW0oY2FtKTtcclxuICBjb25zdCB3ZCA9IHdvcmxkKHMsIE4sIC0oc3QuZyArIDAuMiksIG9wKSwgUiA9IHdkLnJvbGwsIHJsID0gcm9sbChzLCBOLCBvcCksIHVwID0gKHopID0+IHJpc2VBdChSLCB6KTsgRS5iZWdpbigpO1xyXG5cclxuICAvLyB0aGUgc2hhZG93IG9mIHRoZSBzaGVldCwgdGhlbiBldmVyeSBwYW5lbCB0aGF0IGlzIGluIHNpZ2h0XHJcbiAgY29uc3QgejAgPSBNYXRoLm1pbig2LCAtKHMgKiBMKSArIDEyKSwgejEgPSBybC56OyBFLmdsb3codHJzKDAuNTUsIC0wLjM1LCAoejAgKyB6MSkgLyAyLCAtTWF0aC5QSSAvIDIsIDAsIDAsIFcgLyAyICsgMS4wLCBNYXRoLm1heCgwLjEsICh6MCAtIHoxKSAvIDIgKyAwLjQpLCAxKSwgWzAsIDAsIDBdLCAxLCAzLCAwLjE1LCAwLjAyLCAwLjMzKTsgRS5mbHVzaEZ4KCk7XHJcbiAgY29uc3QgbG8gPSBNYXRoLm1heCgwLCBNYXRoLmZsb29yKHMpIC0gMSksIGhpID0gTWF0aC5taW4oTEFTVCwgTWF0aC5mbG9vcihzKSArIDIpOyBmb3IgKGxldCBpID0gbG87IGkgPD0gaGk7IGkrKykgaWYgKGF0KGkpID4gcmwueikgRS5sYW5kKGlkT2YoaSksIGF0KGkpLCB3ZCwgW1csIExdKTtcclxuICBFLmdsb3codHJzKDAuMjUsIDAuMDE1LCBybC56ICsgcmwuciAqIDEuMSwgLU1hdGguUEkgLyAyLCAwLCAwLCBXIC8gMiwgcmwuciAqIDEuNSwgMSksIFswLjEsIDAuMTQsIDAuM10sIDEsIDMsIDAuMDgsIDAuOSwgMC4zNCk7XHJcbiAgRS5wdXQoJ3JvbGwnLCB0cnMoMCwgcmwuciwgcmwueiwgLXJsLnogLyBybC5yLCAwLCAwLCBXLCBybC5yLCBybC5yKSk7IEUuZmx1c2goaWQsIHRydWUpO1xyXG5cclxuICAvLyBBcnlhbjogZm9sbG93cyB0aGUgd2FsaywgdHVybnMgcm91bmQgd2hlbiBoZSBzdG9wc1xyXG4gIGNvbnN0IGRnID0gc3QuZyAtIHdhcywgc3BlZWQgPSBNYXRoLmFicyhkZykgLyBkdDsgbWUudiA9IGRhbXAobWUudiwgc3BlZWQsIDEwLCBkdCk7IGxldCBwLCBoZWFkOyBjb25zdCBlZGdlID0gbmVhciA9PT0gTEFTVCAmJiByZXN0ICYmIFMubGluZS5sZW5ndGggPiAxO1xyXG4gIGlmIChlZGdlKSB7IGNvbnN0IG4gPSBTLmxpbmUubGVuZ3RoIC0gMSwgZ29hbCA9IE1hdGgubWF4KDAsIG4gLSA0KTsgcGVuLm1lID0gTWF0aC5taW4oZ29hbCwgcGVuLm1lICsgZHQgKiA3LjUpOyBjb25zdCBpID0gTWF0aC5mbG9vcihwZW4ubWUpLCBmID0gcGVuLm1lIC0gaSwgYSA9IFMubGluZVtpXSwgYiA9IFMubGluZVtNYXRoLm1pbihuLCBpICsgMSldOyBwID0gW21peChhWzBdLCBiWzBdLCBmKSwgMCwgbWl4KGFbMV0sIGJbMV0sIGYpICsgYXQoTEFTVCldOyBoZWFkID0gTWF0aC5hdGFuMihiWzBdIC0gYVswXSwgYlsxXSAtIGFbMV0pOyBtZS52ID0gcGVuLm1lIDwgZ29hbCAtIDAuMDUgPyAzIDogMDsgbWUuc3RlcCArPSBtZS52ICogZHQgKiAzLjI7IH0gZWxzZSB7IHBlbi5tZSA9IDA7IHAgPSB3YWxrKHN0LmcpOyBjb25zdCBhID0gd2FsayhzdC5nICsgMC4yNSksIGIgPSB3YWxrKHN0LmcgLSAwLjI1KTsgaGVhZCA9IE1hdGguYXRhbjIoYVswXSAtIGJbMF0sIGFbMl0gLSBiWzJdKSArIChkZyA8IDAgPyBNYXRoLlBJIDogMCk7IG1lLnN0ZXAgKz0gTWF0aC5taW4oc3BlZWQsIDkpICogZHQgKiAzLjA7IH1cclxuICBtZS5nbyA9IGRhbXAobWUuZ28sIG1lLnYgPiAwLjM1ID8gMSA6IDAsIDksIGR0KTsgY29uc3QgcHggPSBwWzBdLCBweiA9IHBbMl0sIGZpZyA9IDAuOTgsIGRpcCA9IHVwKHB6KSAqIChvcGVuIDwgMSA/IGJhY2tPdXQoY2xhbXAoKG9wZW4gLSAwLjYyKSAvIDAuMykpIDogMSksIHNjciA9IHByb2plY3QoRS52cCwgcHgsIHBbMV0gKyAxLCBweiwgY3csIGNoKTtcclxuICBjb25zdCBhaW0gPSBwdHIub24gJiYgc2VlbiA8IDIwID8gW2NsYW1wKCh0eCAtIGN4IC0gc2NyWzBdKSAvICh2dyAqIDAuMiksIC0xLCAxKSwgY2xhbXAoKHNjclsxXSAtIHR5KSAvIChjaCAqIDAuMyksIC0xLCAxKV0gOiBbLTAuNSwgMC4xXTsgbG9vayA9IFtkYW1wKGxvb2tbMF0sIGFpbVswXSwgNywgZHQpLCBkYW1wKGxvb2tbMV0sIGFpbVsxXSwgNywgZHQpXTtcclxuICBtZS55YXcgPSB0dXJuKG1lLnlhdywgbWUuZ28gPiAwLjUgPyBoZWFkIDogVi55YXcgKyAwLjEgKyBsb29rWzBdICogMC41NSwgbWUuZ28gPiAwLjUgPyAxMiA6IDYsIGR0KTsgbWUueSA9IE1hdGguYWJzKHBbMV0gLSBtZS55KSA+IDMgPyBwWzFdIDogZGFtcChtZS55LCBwWzFdLCAyMiwgZHQpO1xyXG4gIGNvbnN0IFIwID0gc3QucmVhY3QgJiYgVDAgPCBzdC5yZWFjdC51bnRpbCA/IHN0LnJlYWN0IDogbnVsbCwgcmsgPSBSMCA/IHNtb290aCgwLCAwLjE2LCBUMCAtIFIwLmF0KSAqICgxIC0gc21vb3RoKC0wLjMsIDAsIFQwIC0gUjAudW50aWwpKSA6IDA7IGxldCBwb3NlID0gc3RyaWRlKGJsZW5kKCdzdGFuZCcsICdzdGFuZCcsIDApLCBtZS5zdGVwLCBtZS5nbyksIGhvcCA9IG1lLmdvICogTWF0aC5hYnMoTWF0aC5zaW4obWUuc3RlcCkpICogMC4wNztcclxuICBpZiAobmVhciA9PT0gMSAmJiByZXN0ICYmICFzdC5wYXVzZWQpIHsgbGV0IGogPSAwOyBmb3IgKGxldCBpID0gMDsgaSA8IDM7IGkrKykgeyBjb25zdCBiID0gKChUMCArIGkgKiAxLjAzKSAlIDMuMSkgLyAxLjE1OyBpZiAoVDAgLSAoUy5kb3duW2ldID8/IC05OSkgPiA5ICYmIGIgPiAwLjUgJiYgYiA8IDEpIGogPSBNYXRoLm1heChqLCBNYXRoLnNpbigoYiAtIDAuNSkgKiAyICogTWF0aC5QSSkpOyB9IGhvcCArPSBqICogMC43NTsgcG9zZSA9IGJsZW5kKHBvc2UsICdjaGVlcicsIGogKiAwLjgpOyB9XHJcbiAgaWYgKHJrKSBwb3NlID0gYmxlbmQocG9zZSwgUjAucG9zZSwgcmspOyBtZS5ob3AgPSBob3A7IGNvbnN0IGxlYWQgPSBuZWFyID49IDEwIHx8IG5lYXIgPT09IDAgJiYgcyA8IDAuMztcclxuICBpZiAoZGlwID4gMC4wMykgeyBzaGFkZShweCwgbWUueSAqIHVwKHB6KSwgcHosIDAuNjYsIDAuNSAqICgxIC0gTWF0aC5taW4oMC42LCBob3ApKSk7IGFyeWFuKEUsIHsgeDogcHgsIHk6IG1lLnkgKiB1cChweikgKyAxLjA4NSAqIGZpZyAqIGRpcCArIGhvcCwgejogcHosIHlhdzogbWUueWF3LCBwb3NlLCB0OiBzdC5wYXVzZWQgJiYgIWF3YWtlID8gMSA6IFQwLCBsb29rLCBzOiBmaWcgKiBNYXRoLm1heCgwLjA1LCBkaXApLCBwYWNrOiBuZWFyID49IDcgfHwgbmVhciA9PT0gMCAmJiBzIDwgMC40NSwgZmxhZzogbGVhZCwgc3RpbGw6IHN0LnBhdXNlZCAmJiAhYXdha2UgfSk7IH1cclxuXHJcbiAgLy8gdGhlIHJvYm90OiBmaW5pc2hlZCBhdCBiYXNlIGNhbXAsIHRha2VuIGFwYXJ0IG9uIHRoZSB3YXkgYmFjayB0byAyMDIyLCByZWJ1aWx0IG9uZSBsZXNzb24gYXQgYSB0aW1lXHJcbiAgY29uc3QgZjAgPSBzIDwgMSA/IHMgOiAxLCBwYXNzZWQgPSBzID4gbmVhciArIDAuMTIsIGdvdCA9IGxlYXJuZWQuaGFzKG5lYXIpIHx8IHBhc3NlZDsgaWYgKG5lYXIgPiAwICYmIHJlc3QgJiYgIWxlYXJuZWQuaGFzKG5lYXIpICYmIChzdGF5ID4gMS41IHx8IHN0LnBhdXNlZCkpIHsgbGVhcm5lZC5zZXQobmVhciwgVDApOyBib3QuYm9ybiA9IFQwOyBpZiAoIXN0LnBhdXNlZCkgcG9rZSgpOyB9XHJcbiAgY29uc3QgbiA9IG5lYXIgPT09IDAgPyBNYXRoLnJvdW5kKG1peCgxMiwgMCwgc21vb3RoKDAuMDgsIDAuNSwgZjApKSkgOiBnb3QgPyBNYXRoLm1pbigxMiwgbmVhcikgOiBuZWFyIC0gMSwgbGllcyA9IG5lYXIgPD0gMSAmJiBuIDwgMSAmJiBzID4gMC4zLCBvZmYgPSBCT1RbaWRdO1xyXG4gIHsgbGV0IGJ4LCBiejsgaWYgKGVkZ2UpIHsgY29uc3QgaSA9IE1hdGgubWF4KDAsIHBlbi5tZSAtIDUuOCksIGsgPSBNYXRoLmZsb29yKGkpLCBhID0gUy5saW5lW2tdLCBiID0gUy5saW5lW01hdGgubWluKFMubGluZS5sZW5ndGggLSAxLCBrICsgMSldOyBieCA9IG1peChhWzBdLCBiWzBdLCBpIC0gayk7IGJ6ID0gbWl4KGFbMV0sIGJbMV0sIGkgLSBrKSArIGF0KExBU1QpOyBpZiAocGVuLm1lIDwgMSkgeyBieCA9IHB4ICsgb2ZmWzBdOyBieiA9IHB6ICsgb2ZmWzFdOyB9IH0gZWxzZSBpZiAobGllcykgeyBieCA9IHdhbGsoTCArIFNUQU5ELmJlYWNoKVswXSArIG9mZlswXTsgYnogPSAtKEwgKyBTVEFORC5iZWFjaCkgKyBvZmZbMV07IH0gZWxzZSB7IGNvbnN0IGIgPSB3YWxrKHN0LmcgLSAxLjc1KSwgayA9IG1lLmdvOyBieCA9IG1peChweCArIG9mZlswXSwgYlswXSAtIDAuMTUsIGspOyBieiA9IG1peChweiArIG9mZlsxXSwgYlsyXSwgayk7IH1cclxuICAgIGNvbnN0IGZhciA9IE1hdGguaHlwb3QoYnggLSBib3QueCwgYnogLSBib3QueikgPiA3OyBjb25zdCBveCA9IGJvdC54LCBveiA9IGJvdC56OyBib3QueCA9IGZhciB8fCBzdC5wYXVzZWQgPyBieCA6IGRhbXAoYm90LngsIGJ4LCA5LCBkdCk7IGJvdC56ID0gZmFyIHx8IHN0LnBhdXNlZCA/IGJ6IDogZGFtcChib3QueiwgYnosIDksIGR0KTsgY29uc3QgdiA9IGZhciA/IDAgOiBNYXRoLmh5cG90KGJvdC54IC0gb3gsIGJvdC56IC0gb3opIC8gZHQ7IGJvdC5rID0gZGFtcChib3QuaywgdiA+IDAuNCA/IDEgOiAwLCA5LCBkdCk7IGJvdC5zdGVwICs9IE1hdGgubWluKHYsIDkpICogZHQgKiA0LjI7XHJcbiAgICBjb25zdCBiaSA9IGNsYW1wKE1hdGguZmxvb3IoLWJvdC56IC8gTCksIDAsIExBU1QpLCBoeSA9IE1hdGgubWF4KGhlaWdodEF0KGJpLCBib3QueCwgYm90LnogLSBhdChiaSkpLCBNYXRoLmFicyhib3QueiAtIHB6KSA8IDEuNiAmJiAoaWQgPT09ICdjYW55b24nKSA/IHBbMV0gOiAwKTsgYm90LnkgPSBNYXRoLmFicyhoeSAtIGJvdC55KSA+IDMgPyBoeSA6IGRhbXAoYm90LnksIGh5LCAxNiwgZHQpOyBib3QueWF3ID0gdHVybihib3QueWF3LCBib3QuayA+IDAuNSA/IE1hdGguYXRhbjIoYm90LnggLSBveCwgYm90LnogLSBveikgOiBWLnlhdyAtIDAuMTUgKyAobiA+PSAzID8gbG9va1swXSAqIDAuMzUgOiAwKSwgOCwgZHQpO1xyXG4gICAgY29uc3QgcG9wID0gVDAgLSBib3QuYm9ybiwganVtcCA9IHBvcCA8IDAuNyA/IE1hdGguc2luKGNsYW1wKHBvcCAvIDAuNykgKiBNYXRoLlBJKSAqIDAuNTUgOiAwLCB1ID0gdXAoYm90LnopICogKG9wZW4gPCAxID8gYmFja091dChjbGFtcCgob3BlbiAtIDAuNzQpIC8gMC4yNCkpIDogMSksIGRheSA9IENIQVBURVJTW25lYXJdLmlkLCBwYWludCA9IG5lYXIgPj0gNSAmJiBuID49IDUgPyBoZXhMaW4oUEFJTlRbZGF5XSkgOiBWRVJNSUxJT047IGJvdC5wYWludCA9IChib3QucGFpbnQgPz8gcGFpbnQpLm1hcCgoYywgaSkgPT4gKHN0LnBhdXNlZCA/IHBhaW50W2ldIDogZGFtcChjLCBwYWludFtpXSwgNSwgZHQpKSk7XHJcbiAgICBpZiAodSA+IDAuMDMpIHsgc2hhZGUoYm90LngsIGJvdC55ICogdXAoYm90LnopLCBib3QueiwgMC42LCAwLjUpOyByb2JvdChFLCB7IHg6IGJvdC54LCB5OiBib3QueSAqIHVwKGJvdC56KSArIGp1bXAsIHo6IGJvdC56LCB5YXc6IGJvdC55YXcsIHM6IDEuMTggKiB1ICogKHBvcCA8IDAuNSA/IDEgKyAwLjE4ICogTWF0aC5zaW4oKHBvcCAvIDAuNSkgKiBNYXRoLlBJKSA6IDEpLCB0OiBUMCwgbiwgazogYm90LmssIHN0ZXA6IGJvdC5zdGVwLCBsb29rOiBuID49IDMgPyBkb3RMb29rKGR0KSA6IFswLjEsIDBdLCBwYWludDogYm90LnBhaW50LCB0YWxrOiBUMCAtIFMuc2F5QXQgPCAyLjQgPyAxIDogMCwgYXJtczogcmsgJiYgbiA+PSA4ID8gW1stMC41LCAwLjQ1LCAwLjNdLCBbMC41LCAwLjQ1LCAwLjNdXSA6IG5lYXIgPT09IDAgJiYgcmVzdCA/IFtbLTAuNTYsIC0wLjI0LCAwLjE0XSwgWzAuNjIsIDAuNDIgKyBNYXRoLnNpbihUMCAqIDYpICogMC4wOCwgMC4yXV0gOiB1bmRlZmluZWQgfSk7IH1cclxuICAgIGlmIChwb3AgPiAwICYmIHBvcCA8IDAuOSkgRS5nbG93KHRycyhib3QueCwgYm90LnkgKiB1cChib3QueikgKyAwLjA1LCBib3QueiwgLU1hdGguUEkgLyAyLCAwLCAwLCAwLjQgKyBwb3AgKiAxLjgsIDAuNCArIHBvcCAqIDEuOCwgMSksIFsxLCAwLjc4LCAwLjI1XSwgMCwgMiwgMC43MiwgMC4yLCAwLjkgKiAoMSAtIHBvcCAvIDAuOSkpOyB9XHJcbiAgRS5mbHVzaChpZCk7XHJcblxyXG4gIC8vIGxpZmUgaW4gdGhlIHBhbmVscyBhcm91bmQgaGltXHJcbiAgUy50YWdzLmxlbmd0aCA9IDA7IGZvciAobGV0IGkgPSBNYXRoLm1heCgwLCBuZWFyIC0gMSk7IGkgPD0gTWF0aC5taW4oTEFTVCwgbmVhciArIDEpOyBpKyspIHsgY29uc3QgYyA9IGlkT2YoaSk7IGlmICghRS5yb29tc1tjXSB8fCAhTElGRVtjXSB8fCBhdChpKSA8IHJsLnogfHwgTWF0aC5hYnMoaSAtIHMpID4gMC45KSBjb250aW51ZTsgY29uc3QgSyA9IHBhaW50ZXIoRSwgUik7IEsuc2V0KGkpOyBMSUZFW2NdKEssIHsgRSwgdDogVDAsIG1haW46IGkgPT09IG5lYXIgJiYgcmVzdCAmJiBvcGVuID4gMSwgc3RheSwgaGltOiBbcHgsIG1lLnksIHB6IC0gYXQoaSldLCBob3AsIHNwb3RzOiBFLnJvb21zW2NdLmguc3BvdHMsIHk6ICh4LCB6KSA9PiBoZWlnaHRBdChpLCB4LCB6KSwgd2FsazogKHcpID0+IHsgY29uc3QgcSA9IHdhbGsoaSAqIEwgKyB3KTsgcmV0dXJuIFtxWzBdLCBxWzFdLCAtd107IH0sIGRvdDogYyA9PT0gJ2hhbmRzJyAmJiBpID09PSBuZWFyID8gcG9pbnRlcihpLCBkdCkgOiBudWxsIH0sIEUpOyBFLmZsdXNoKGMpOyB9XHJcbiAgaWYgKG5lYXIgPT09IExBU1QgJiYgcmVzdCkgc2tldGNoKGR0LCBzdGF5KTsgaWYgKG5lYXIgPiAwICYmIFQwIC0gYm90LmJvcm4gPCAzLjQgJiYgbGVhcm5lZC5nZXQobmVhcikgPT09IGJvdC5ib3JuICYmIEdBSU5bbmVhcl0pIFMudGFncy5wdXNoKHsgcDogW2JvdC54LCBib3QueSAqIHVwKGJvdC56KSArIDIuMjUsIGJvdC56XSwgdGV4dDogJysgJyArIEdBSU5bbmVhcl0sIGtpbmQ6ICdnb29kJyB9KTsgaWYgKHMgPiAwLjIgJiYgcyA8IDAuNjIpIFMudGFncy5wdXNoKHsgcDogW3B4LCBtZS55ICsgMi43NSwgcHpdLCB0ZXh0OiAnQmFjayB0byAyMDIyJyB9KTtcclxuICBFLmZsdXNoRngoKTsgaG92ZXIobm93KTsgbGFiZWxzKG5lYXIsIHVwLCBUMCk7XHJcbiAgLy8gZHJvcCByZXNvbHV0aW9uIGlmIHRoZSBtYWNoaW5lIGNhbm5vdCBrZWVwIHVwIHdpdGggaXRzIG93biBkaXNwbGF5LCBhbmQgdHJ5IGFnYWluIGxhdGVyXHJcbiAgaWYgKG5vdyA8IGJ1c3kgJiYgZHQgPCAwLjA1KSB7IHNsb3cgPSBzbG93ICogMC45NiArIChkdCA+IE1hdGgubWF4KGJlYXQsIDEgLyA2MCkgKiAxLjQgPyAwLjA0IDogMCk7IGZpbmUgPSBzbG93IDwgMC4wOCA/IGZpbmUgKyBkdCA6IDA7IGlmIChzbG93ID4gMC42ICYmIHF1YWxpdHkgPiAwLjUpIHNoYXJwZW4ocXVhbGl0eSAqIDAuOCk7IGVsc2UgaWYgKGZpbmUgPiA4ICYmIHF1YWxpdHkgPCAxICYmIHRyaWVzIDwgMikgeyB0cmllcysrOyBzaGFycGVuKE1hdGgubWluKDEsIHF1YWxpdHkgKiAxLjI1KSk7IH0gfVxyXG59XHJcbmNvbnN0IHNoYWRlID0gKHgsIHksIHosIHIsIGspID0+IEUuZ2xvdyh0cnMoeCArIHIgKiAwLjIyLCB5ICsgMC4wMywgeiwgLU1hdGguUEkgLyAyLCAwLCAwLCByLCByICogMC44LCAxKSwgWzAuMDIsIDAuMDIsIDAuMDddLCAxLCAwLCAwLjEsIDAsIGspO1xyXG4vLyB0aGUgZXllIGdvZXMgYSBzZXZlbnRoIG9mIHRoZSB3YXkgdG8gdGhlIHBvaW50ZXIgZWFjaCBmcmFtZSwgbGlrZSB0aGUgcmVhbCBIb3ZlciBQb2ludGVyXHJcbmNvbnN0IGV5ZUF0ID0gWzAsIDBdOyBmdW5jdGlvbiBkb3RMb29rKGR0KSB7IGNvbnN0IGIgPSBwcm9qZWN0KEUudnAsIGJvdC54LCBib3QueSArIDEsIGJvdC56LCBjdywgY2gpLCBnID0gcHRyLm9uID8gW2NsYW1wKChwdHIueCAtIGN4IC0gYlswXSkgLyAodncgKiAwLjE2KSwgLTEsIDEpLCBjbGFtcCgoYlsxXSAtIHB0ci55KSAvIChjaCAqIDAuMjYpLCAtMSwgMSldIDogW01hdGguc2luKHN0LmNsb2NrICogMC42KSAqIDAuNiwgMC4xXSwgayA9IDEgLSAoNiAvIDcpICoqIChkdCAqIDYwKTsgZXllQXRbMF0gKz0gKGdbMF0gLSBleWVBdFswXSkgKiBrOyBleWVBdFsxXSArPSAoZ1sxXSAtIGV5ZUF0WzFdKSAqIGs7IHJldHVybiBleWVBdDsgfVxyXG5mdW5jdGlvbiBwb2ludGVyKGksIGR0KSB7IGNvbnN0IGcgPSBwdHIub24gJiYgIXB0ci5ibG9ja2VkICYmIHBlcmZvcm1hbmNlLm5vdygpIC8gMTAwMCAtIHB0ci5zZWVuIDwgNiA/IGdyb3VuZChjYW0sIHB0ci54IC0gY3gsIHB0ci55LCBjdywgY2gsIDQgKiBUKSA6IG51bGwsIGEgPSBzdC5jbG9jayAqIDAuODsgZG90Lmh4ID0gZyA/IGNsYW1wKGdbMF0sIC01LCA1KSA6IDAuNiArIE1hdGguc2luKGEpICogMi42OyBkb3QuaHogPSBnID8gY2xhbXAoZ1sxXSAtIGF0KGkpLCAtOS42LCAtMi44KSA6IC02ICsgTWF0aC5zaW4oYSAqIDEuNykgKiAxLjc7IGNvbnN0IGsgPSAxIC0gKDYgLyA3KSAqKiAoZHQgKiA2MCk7IGRvdC54ICs9IChkb3QuaHggLSBkb3QueCkgKiBrOyBkb3QueiArPSAoZG90Lmh6IC0gZG90LnopICogazsgcmV0dXJuIGRvdDsgfVxyXG5cclxuLy8gLS0tLS0tLS0tLSB0aGUgbGFzdCBwYW5lbDogdGhlIHZpc2l0b3IgZHJhd3MgdGhlIG5leHQgcGFydCBvZiB0aGUgbWFwIC0tLS0tLS0tLS1cclxuY29uc3QgU1RBUlQgPSBbMC42LCAtNC45XTsgZXhwb3J0IGNvbnN0IHJ1YiA9ICgpID0+IHsgUy5saW5lID0gW1suLi5TVEFSVCwgc3QuY2xvY2tdXTsgcGVuLm1lID0gMDsgcGVuLnUgPSAwOyBwZW4ub3duID0gdHJ1ZTsgcG9rZSgpOyB9O1xyXG5mdW5jdGlvbiBza2V0Y2goZHQsIHN0YXkpIHtcclxuICBpZiAoIVMubGluZS5sZW5ndGgpIHsgUy5saW5lID0gW1suLi5TVEFSVCwgc3QuY2xvY2tdXTsgcGVuLnUgPSAwOyBwZW4ub3duID0gZmFsc2U7IH0gY29uc3QgZSA9IFMubGluZVtTLmxpbmUubGVuZ3RoIC0gMV07IGxldCB0byA9IG51bGw7IGNvbnN0IGxpdmUgPSBwdHIub24gJiYgIXB0ci5ibG9ja2VkICYmIHBlcmZvcm1hbmNlLm5vdygpIC8gMTAwMCAtIHB0ci5zZWVuIDwgMC41ID8gZ3JvdW5kKGNhbSwgcHRyLnggLSBjeCwgcHRyLnksIGN3LCBjaCwgMCkgOiBudWxsO1xyXG4gIGlmIChsaXZlICYmIE1hdGguYWJzKGxpdmVbMF0pIDwgNiAmJiBsaXZlWzFdIC0gYXQoTEFTVCkgPCAtMi4yICYmIGxpdmVbMV0gLSBhdChMQVNUKSA+IC0xNikgeyB0byA9IFtsaXZlWzBdLCBsaXZlWzFdIC0gYXQoTEFTVCldOyBwZW4ub3duID0gdHJ1ZTsgfSBlbHNlIGlmICghcGVuLm93biAmJiBzdGF5ID4gMC44ICYmIHBlbi51IDwgMSkgeyBwZW4udSA9IE1hdGgubWluKDEsIHBlbi51ICsgZHQgLyA2KTsgdG8gPSBbMC42IC0gNC43ICogTWF0aC5zaW4ocGVuLnUgKiA0LjMpICsgcGVuLnUgKiAxLjYsIC00LjkgLSBwZW4udSAqIDQuNCAtIE1hdGguc2luKHBlbi51ICogOSkgKiAwLjVdOyB9XHJcbiAgaWYgKHN0LnBhdXNlZCkgcmV0dXJuOyBpZiAodG8pIHsgbGV0IG4gPSAwLCBbeCwgel0gPSBlOyB3aGlsZSAobisrIDwgMykgeyBjb25zdCBkID0gTWF0aC5oeXBvdCh0b1swXSAtIHgsIHRvWzFdIC0geik7IGlmIChkIDwgMC4yNikgYnJlYWs7IHggKz0gKCh0b1swXSAtIHgpIC8gZCkgKiAwLjI0OyB6ICs9ICgodG9bMV0gLSB6KSAvIGQpICogMC4yNDsgUy5saW5lLnB1c2goW3gsIHosIHN0LmNsb2NrXSk7IH0gd2hpbGUgKFMubGluZS5sZW5ndGggPiAzMzApIHsgUy5saW5lLnNoaWZ0KCk7IHBlbi5tZSA9IE1hdGgubWF4KDAsIHBlbi5tZSAtIDEpOyB9IHBva2UoKTsgfVxyXG59XHJcblxyXG5mdW5jdGlvbiBzaGFycGVuKHEpIHsgcXVhbGl0eSA9IHE7IHNsb3cgPSBmaW5lID0gMDsgZHByID0gTWF0aC5taW4oZGV2aWNlUGl4ZWxSYXRpbyB8fCAxLCAyKSAqIHF1YWxpdHk7IEUuc2l6ZShNYXRoLnJvdW5kKGN3ICogZHByKSwgTWF0aC5yb3VuZChjaCAqIGRwcikpOyB9XHJcbmxldCB0aWR5ID0gKCkgPT4ge307IGZ1bmN0aW9uIGFycml2ZShpKSB7IGhlcmUgPSBpOyB0aWR5KCk7IHN0LnJlYWN0ID0gbnVsbDsgbGlua3MuZm9yRWFjaCgoYSwgaykgPT4geyBhLmNsYXNzTGlzdC50b2dnbGUoJ2dvdCcsIGsgPCBpKTsgayA9PT0gaSA/IGEuc2V0QXR0cmlidXRlKCdhcmlhLWN1cnJlbnQnLCAndHJ1ZScpIDogYS5yZW1vdmVBdHRyaWJ1dGUoJ2FyaWEtY3VycmVudCcpOyB9KTsgJCgnbWV0YVtuYW1lPXRoZW1lLWNvbG9yXScpLmNvbnRlbnQgPSBDSEFQVEVSU1tpXS5iZzsgY3Yuc3R5bGUudG91Y2hBY3Rpb24gPSBpID09PSBMQVNUID8gJ25vbmUnIDogJyc7IGRlbW9zLmVudGVyKGlkT2YoaSkpOyBwb2tlKCk7IH1cclxuXHJcbi8vIC0tLS0tLS0tLS0gd29yZHMgcGlubmVkIHRvIHRoaW5ncyBvbiB0aGUgbWFwIC0tLS0tLS0tLS1cclxuY29uc3QgdGFncyA9ICQoJyN0YWdzJyksIGJ1YmJsZSA9ICQoJyNidWJibGUnKSwgcG9vbCA9IFtdO1xyXG5mdW5jdGlvbiBsYWJlbHMobmVhciwgdXAsIFQwKSB7XHJcbiAgY29uc3QgcHggPSBjaCAvIHZpZXcuc3Bhbiwga2VwdCA9IFtdLCBwaW5zID0gcHggPiAzNCA/IFMudGFncyA6IFMudGFncy5maWx0ZXIoKHApID0+IChwLmtpbmQgJiYgcC5raW5kICE9PSAnbW9yZScpIHx8IChrZXB0LnB1c2gocCksIGtlcHQubGVuZ3RoIDwgMikpOyAvLyBzbWFsbCBzY3JlZW5zOiB0aGUgbGFiZWwgdGhhdCBtYXR0ZXJzIGFuZCB0d28gbW9yZVxyXG4gIHBpbnMuZm9yRWFjaCgocCwgaSkgPT4geyBjb25zdCBlbCA9IChwb29sW2ldID8/PSB0YWdzLmFwcGVuZENoaWxkKGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKSkpLCBxID0gcHJvamVjdChFLnZwLCAuLi5wLnAsIGN3LCBjaCksIHcgPSBlbC5vZmZzZXRXaWR0aCAvIDIgKyA2LCB4ID0gY2xhbXAocVswXSArIGN4LCBjeCArIHcsIGN4ICsgY3cgLSB3KTsgaWYgKGVsLnRleHRDb250ZW50ICE9PSBwLnRleHQpIGVsLnRleHRDb250ZW50ID0gcC50ZXh0OyBpZiAoZWwuY2xhc3NOYW1lICE9PSBwLmtpbmQpIGVsLmNsYXNzTmFtZSA9IHAua2luZCA/PyAnJzsgZWwuaGlkZGVuID0gcVsxXSA8IChweCA+IDM0ID8gMjQgOiA5MikgfHwgcVsxXSA+IGNoOyBlbC5zdHlsZS50cmFuc2Zvcm0gPSBgdHJhbnNsYXRlKCR7eC50b0ZpeGVkKDEpfXB4LCAke3FbMV0udG9GaXhlZCgxKX1weCkgdHJhbnNsYXRlKC01MCUsIC0xMDAlKWA7IH0pO1xyXG4gIGZvciAobGV0IGkgPSBwaW5zLmxlbmd0aDsgaSA8IHBvb2wubGVuZ3RoOyBpKyspIHBvb2xbaV0uaGlkZGVuID0gdHJ1ZTtcclxuICBjb25zdCBhID0gVDAgLSBTLnNheUF0LCBvbiA9IFMuc2F5ICYmIGEgPiAwICYmIGEgPCAoUy5zYXlGb3IgPz8gNikgJiYgb3BlbiA+IDE7IGlmIChidWJibGUuaGlkZGVuID09PSAhIW9uKSBidWJibGUuaGlkZGVuID0gIW9uOyBpZiAob24pIHsgaWYgKGJ1YmJsZS50ZXh0Q29udGVudCAhPT0gUy5zYXkpIGJ1YmJsZS50ZXh0Q29udGVudCA9IFMuc2F5OyBjb25zdCBxID0gcHJvamVjdChFLnZwLCBib3QueCwgYm90LnkgKiB1cChib3QueikgKyAyLjEsIGJvdC56LCBjdywgY2gpLCBrID0gc3QucGF1c2VkID8gMSA6IGJhY2tPdXQoY2xhbXAoYSAvIDAuMykpLCB3ID0gYnViYmxlLm9mZnNldFdpZHRoOyBjb25zdCBsZWZ0ID0gQk9UW2lkT2YobmVhcildWzBdIDwgMDsgYnViYmxlLmNsYXNzTGlzdC50b2dnbGUoJ2xlZnQnLCBsZWZ0KTsgYnViYmxlLnN0eWxlLnRyYW5zZm9ybSA9IGB0cmFuc2xhdGUoJHtjbGFtcChsZWZ0ID8gcVswXSArIGN4IC0gdyArIDM0IDogcVswXSArIGN4IC0gMzIsIGN4ICsgOCwgY3ggKyBjdyAtIHcgLSA4KS50b0ZpeGVkKDEpfXB4LCAke01hdGgubWF4KHFbMV0gLSAxMCwgYnViYmxlLm9mZnNldEhlaWdodCArIDYyKS50b0ZpeGVkKDEpfXB4KSB0cmFuc2xhdGVZKC0xMDAlKSBzY2FsZSgke2sudG9GaXhlZCgzKX0pYDsgYnViYmxlLnN0eWxlLnRyYW5zZm9ybU9yaWdpbiA9IGxlZnQgPyAnY2FsYygxMDAlIC0gMjhweCkgMTAwJScgOiAnMjhweCAxMDAlJzsgfVxyXG59XHJcblxyXG4vLyAtLS0tLS0tLS0tIHRoaW5ncyB5b3UgY2FuIHByZXNzIG9uIHRoZSBtYXAgaXRzZWxmIC0tLS0tLS0tLS1cclxuY29uc3QgdGlwID0gJCgnI3RpcCcpOyBsZXQgc3BvdHMgPSBbXTtcclxuZnVuY3Rpb24gaG92ZXIobm93KSB7XHJcbiAgbGV0IGJlc3QgPSBudWxsOyBpZiAocHRyLm9uICYmICFwdHIuYmxvY2tlZCAmJiBub3cgLyAxMDAwIC0gcHRyLnNlZW4gPCA4KSB7IGNvbnN0IG5lYXIgPSBNYXRoLnJvdW5kKHN0LnMpOyBpZiAoTWF0aC5hYnMoc3QucyAtIG5lYXIpIDwgMC4wNSkgeyBsZXQgZCA9IDE7IGZvciAoY29uc3QgaCBvZiBzcG90cykgeyBpZiAoaWRPZihuZWFyKSAhPT0gaC5hdCkgY29udGludWU7IGNvbnN0IHcgPSB0eXBlb2YgaC5wID09PSAnZnVuY3Rpb24nID8gaC5wKCkgOiBoLnA7IGlmICghdykgY29udGludWU7IGNvbnN0IHAgPSBwcm9qZWN0KEUudnAsIHdbMF0sIHdbMV0sIHdbMl0gKyBhdChuZWFyKSwgY3csIGNoKSwgayA9IE1hdGguaHlwb3QocFswXSArIGN4IC0gcHRyLngsIHBbMV0gLSBwdHIueSkgLyAoKGguciAqIGNoKSAvIHZpZXcuc3Bhbik7IGlmIChrIDwgZCkgeyBkID0gazsgYmVzdCA9IHsgLi4uaCwgc3g6IHBbMF0gKyBjeCwgc3k6IHBbMV0gfTsgfSB9IH0gfVxyXG4gIGlmIChiZXN0Py5rZXkgIT09IHN0LmhvdD8ua2V5KSB7IHN0LmhvdD8ub3Zlcj8uKGZhbHNlKTsgYmVzdD8ub3Zlcj8uKHRydWUpOyByb290LnN0eWxlLmN1cnNvciA9IGJlc3Q/LnJ1biA/ICdwb2ludGVyJyA6ICcnOyB9IHN0LmhvdCA9IGJlc3Q7XHJcbiAgY29uc3QgdGFnID0gYmVzdD8udGlwID8gYmVzdCA6IG51bGw7IGlmICh0YWcgJiYgdGlwLnRleHRDb250ZW50ICE9PSB0YWcudGlwKSB0aXAudGV4dENvbnRlbnQgPSB0YWcudGlwOyBpZiAodGlwLmNsYXNzTGlzdC5jb250YWlucygnb24nKSAhPT0gISF0YWcpIHRpcC5jbGFzc0xpc3QudG9nZ2xlKCdvbicsICEhdGFnKTtcclxuICBpZiAodGFnKSB0aXAuc3R5bGUudHJhbnNmb3JtID0gYHRyYW5zbGF0ZSgke01hdGgucm91bmQoY2xhbXAodGFnLnN4LCBjeCArIDkwLCBjeCArIGN3IC0gOTApKX1weCwgJHtNYXRoLnJvdW5kKHRhZy5zeSAtICh0YWcuciAqIGNoKSAvIHZpZXcuc3Bhbil9cHgpIHRyYW5zbGF0ZSgtNTAlLCAtMTEwJSlgO1xyXG59XHJcbmNvbnN0IE9GRiA9ICcucGFuZWwsIC5iYXIsIC50cmFpbCwgZm9vdGVyJywgbW92ZSA9IChlKSA9PiB7IHB0ci54ID0gZS5jbGllbnRYOyBwdHIueSA9IGUuY2xpZW50WTsgaWYgKCFwdHIub24pIHsgdHggPSBwdHIueDsgdHkgPSBwdHIueTsgfSBwdHIub24gPSB0cnVlOyBwdHIuc2VlbiA9IHBlcmZvcm1hbmNlLm5vdygpIC8gMTAwMDsgcHRyLmJsb2NrZWQgPSAhIWUudGFyZ2V0LmNsb3Nlc3Q/LihPRkYpOyBwb2tlKCk7IH07XHJcbmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJtb3ZlJywgKGUpID0+IHsgaWYgKGUucG9pbnRlclR5cGUgIT09ICd0b3VjaCcpIG1vdmUoZSk7IGVsc2UgaWYgKGhlcmUgPT09IExBU1QgJiYgZS50YXJnZXQgPT09IGN2KSB7IG1vdmUoZSk7IHB0ci5ibG9ja2VkID0gZmFsc2U7IH0gfSwgeyBwYXNzaXZlOiB0cnVlIH0pOyBhZGRFdmVudExpc3RlbmVyKCdwb2ludGVydXAnLCAoZSkgPT4geyBpZiAoZS5wb2ludGVyVHlwZSA9PT0gJ3RvdWNoJykgcHRyLm9uID0gZmFsc2U7IH0pO1xyXG5yb290LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJsZWF2ZScsICgpID0+IHsgcHRyLm9uID0gZmFsc2U7IGRpcnR5ID0gdHJ1ZTsgfSk7XHJcbmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKGUpID0+IHsgaWYgKCFFIHx8IGUudGFyZ2V0LmNsb3Nlc3QoJy5wYW5lbCwgLmJhciwgLnRyYWlsLCBmb290ZXIsIGEsIGJ1dHRvbiwgaW5wdXQsIHRleHRhcmVhJykpIHJldHVybjsgaWYgKGUucG9pbnRlclR5cGUgPT09ICd0b3VjaCcgfHwgIXB0ci5vbikgeyBwdHIueCA9IGUuY2xpZW50WDsgcHRyLnkgPSBlLmNsaWVudFk7IGNvbnN0IG9uID0gcHRyLm9uLCBzZWVuID0gcHRyLnNlZW47IHB0ci5vbiA9IHRydWU7IHB0ci5ibG9ja2VkID0gZmFsc2U7IHB0ci5zZWVuID0gcGVyZm9ybWFuY2Uubm93KCkgLyAxMDAwOyBob3ZlcihwZXJmb3JtYW5jZS5ub3coKSk7IHB0ci5vbiA9IG9uOyBwdHIuc2VlbiA9IHNlZW47IH0gc3QuaG90Py5ydW4/LigpOyBwb2tlKCk7IH0pO1xyXG5cclxuLy8gYSBib3ggdGhhdCBnZXRzIHRoZSBmb2N1cyBpcyBzaG93biB3aG9sZSwgYWxzbyBpbiBhIHBhbmVsIGxvbmdlciB0aGFuIHRoZSBzY3JlZW5cclxuZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcignZm9jdXNpbicsIChlKSA9PiB7IGlmICghRSB8fCAhZS50YXJnZXQuY2xvc2VzdD8uKCcucGFuZWwnKSB8fCBlLnRhcmdldC5jbGFzc0xpc3QuY29udGFpbnMoJ3BhbmVsJykpIHJldHVybjsgc2V0VGltZW91dCgoKSA9PiB7IGNvbnN0IGxvdyA9IGUudGFyZ2V0LmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpLmJvdHRvbSAtIGlubmVySGVpZ2h0ICsgMTQ7IGlmIChsb3cgPiAwKSBzY3JvbGxCeSh7IHRvcDogbG93LCBiZWhhdmlvcjogJ2luc3RhbnQnIH0pOyB9LCA4MCk7IH0pO1xyXG5cclxuLy8gLS0tLS0tLS0tLSBjb250cm9scyAtLS0tLS0tLS0tXHJcbmNvbnN0IHBhdXNlID0gJCgnI3BhdXNlJyksIGZpbG1zID0gJCQoJy5maWxtIHZpZGVvJyksIGluVmlldyA9IG5ldyBTZXQoKSwgcm9sbF8gPSAoKSA9PiBmaWxtcy5mb3JFYWNoKCh2KSA9PiB7IGlmIChpblZpZXcuaGFzKHYpICYmICFzdC5wYXVzZWQgJiYgIXN0LmF3YXkgJiYgIWRvY3VtZW50LmhpZGRlbikgdi5wbGF5Py4oKS5jYXRjaCgoKSA9PiB7fSk7IGVsc2UgaWYgKCF2LnBhdXNlLmhlbGQpIHYucGF1c2UoKTsgfSk7XHJcbmNvbnN0IHNldFBhdXNlZCA9IChwKSA9PiB7IHN0LnBhdXNlZCA9IHA7IHBhdXNlLmRhdGFzZXQucGF1c2VkID0gcDsgcGF1c2Uuc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgcCA/ICdQbGF5IG1vdGlvbicgOiAnUGF1c2UgbW90aW9uJyk7ICQoJ3NwYW4nLCBwYXVzZSkudGV4dENvbnRlbnQgPSBwID8gJ1BsYXknIDogJ1BhdXNlJzsgZmlsbXMuZm9yRWFjaCgodikgPT4geyB2LmNvbnRyb2xzID0gcDsgfSk7IHJvbGxfKCk7IGRpcnR5ID0gdHJ1ZTsgfTtcclxucGF1c2UuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiBzZXRQYXVzZWQoIXN0LnBhdXNlZCkpOyBjYWxtLmFkZEV2ZW50TGlzdGVuZXIoJ2NoYW5nZScsICgpID0+IHNldFBhdXNlZChjYWxtLm1hdGNoZXMpKTtcclxuaWYgKCdJbnRlcnNlY3Rpb25PYnNlcnZlcicgaW4gd2luZG93KSB7IGNvbnN0IGlvID0gbmV3IEludGVyc2VjdGlvbk9ic2VydmVyKChlcykgPT4geyBlcy5mb3JFYWNoKChlKSA9PiAoZS5pc0ludGVyc2VjdGluZyA/IGluVmlldy5hZGQoZS50YXJnZXQpIDogaW5WaWV3LmRlbGV0ZShlLnRhcmdldCkpKTsgcm9sbF8oKTsgfSwgeyB0aHJlc2hvbGQ6IDAuMzUgfSk7IGZpbG1zLmZvckVhY2goKHYpID0+IGlvLm9ic2VydmUodikpOyB9IGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ3Zpc2liaWxpdHljaGFuZ2UnLCByb2xsXyk7XHJcbiQkKCcuZmlsbSAuYmlnJykuZm9yRWFjaCgoYikgPT4gYi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHsgY29uc3QgdiA9ICQoJ3ZpZGVvJywgYi5jbG9zZXN0KCcuZmlsbScpKTsgKHYucmVxdWVzdEZ1bGxzY3JlZW4gPz8gdi53ZWJraXRFbnRlckZ1bGxzY3JlZW4pPy5jYWxsKHYpPy5jYXRjaD8uKCgpID0+IHt9KTsgdi5wbGF5KCkuY2F0Y2goKCkgPT4ge30pOyB9KSk7IGZpbG1zLmZvckVhY2goKHYpID0+IHYuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiAodi5wYXVzZWQgPyB2LnBsYXkoKSA6IHYucGF1c2UoKSkpKTtcclxuc2V0UGF1c2VkKHN0LnBhdXNlZCk7XHJcbmNvbnN0IHRyYWlsID0gJCgnI3RyYWlsJyksIG1lbnUgPSAkKCcuY2hhcHRlcnMnKSwgb3Blbk1hcCA9IChvKSA9PiB7IHRyYWlsLmNsYXNzTGlzdC50b2dnbGUoJ29wZW4nLCBvKTsgbWVudS5zZXRBdHRyaWJ1dGUoJ2FyaWEtZXhwYW5kZWQnLCBvKTsgfTtcclxubWVudS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IG9wZW5NYXAoIXRyYWlsLmNsYXNzTGlzdC5jb250YWlucygnb3BlbicpKSk7IHRyYWlsLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKGUpID0+IHsgaWYgKGUudGFyZ2V0LmNsb3Nlc3QoJ2EnKSkgeyBvcGVuTWFwKGZhbHNlKTsgZG9jdW1lbnQuYWN0aXZlRWxlbWVudD8uYmx1cj8uKCk7IH0gfSk7IGFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4geyBpZiAoZS5rZXkgPT09ICdFc2NhcGUnICYmIHRyYWlsLmNsYXNzTGlzdC5jb250YWlucygnb3BlbicpKSB7IG9wZW5NYXAoZmFsc2UpOyBtZW51LmZvY3VzKCk7IH0gfSk7XHJcblxyXG4vLyAtLS0tLS0tLS0tIGRlbW9zIC0tLS0tLS0tLS1cclxuY29uc3Qgc2F5ID0gKHRleHQsIHNlYyA9IDYpID0+IHsgUy5zYXkgPSB0ZXh0OyBTLnNheUF0ID0gc3QuY2xvY2s7IFMuc2F5Rm9yID0gc2VjOyB9LCBkZW1vcyA9IGluaXREZW1vcyh7IHN0LCBTLCBzYXksIHJ1Yiwgcm9vbTogKGlkKSA9PiBFPy5yb29tc1tpZF0/LmgsIGhlaWdodDogKGlkLCB4LCB6KSA9PiBoZWlnaHRBdChDSEFQVEVSUy5maW5kSW5kZXgoKGMpID0+IGMuaWQgPT09IGlkKSwgeCwgeiksIHVybDogKGYpID0+IGYgKyAoVkVSU0lPTiA/ICc/dj0nICsgVkVSU0lPTiA6ICcnKSwgd2FrZTogKHNlYykgPT4geyBzdC53YWtlID0gcGVyZm9ybWFuY2Uubm93KCkgKyBzZWMgKiAxMDAwOyBwb2tlKCk7IH0sIGFjdDogKHBvc2UsIHNlYykgPT4geyBzdC5yZWFjdCA9IHsgcG9zZSwgYXQ6IHN0LmNsb2NrLCB1bnRpbDogc3QuY2xvY2sgKyBzZWMgfTsgfSB9KTsgc3BvdHMgPSBkZW1vcy5zcG90cztcclxuXHJcbmluaXRHYW1lKHsgdXJsOiAoZikgPT4gZiArIChWRVJTSU9OID8gJz92PScgKyBWRVJTSU9OIDogJycpLCBidXN5OiAob24pID0+IHsgc3QuYXdheSA9IG9uOyByb2xsXygpOyBwb2tlKCk7IH0sIG92ZXI6ICgpID0+IHNheSgnVGhvc2Ugd2VyZSBteSBjb3VzaW5zLicsIDYpIH0pO1xyXG5cclxuLy8gLS0tLS0tLS0tLSByZW1lbWJlciB0aGUgcGxhY2UsIHNvIHJlbG9hZCBhbmQgQmFjayByZXR1cm4gdG8gdGhlIHNhbWUgc3RlcCAtLS0tLS0tLS0tXHJcbmlmICgnc2Nyb2xsUmVzdG9yYXRpb24nIGluIGhpc3RvcnkpIGhpc3Rvcnkuc2Nyb2xsUmVzdG9yYXRpb24gPSAnbWFudWFsJztcclxuY29uc3QgbWFyayA9ICgpID0+IHsgY29uc3QgUCA9IEUgJiYgc3RvcHMubGVuZ3RoID8gbG9jYXRlKHNjcm9sbFkpIDogeyBpOiByZWFkaW5nKCksIHE6IDAuMiwgZjogMCB9OyB0cnkgeyBoaXN0b3J5LnJlcGxhY2VTdGF0ZSh7IC4uLmhpc3Rvcnkuc3RhdGUsIGF0OiBbUC5pLCBQLnEsIFAuZl0gfSwgJycpOyB9IGNhdGNoIHsgLyogcHJpdmF0ZSBtb2RlcyAqLyB9IH07XHJcbi8vIGxpbmtzIGdsaWRlIG9ubHkgb25jZSB0aGUgcGFnZSBoYXMgc2V0dGxlZDogYSBicm93c2VyIHN0aWxsIGdsaWRpbmcgdG8gI2NoYXB0ZXIgd291bGQgY2Fycnkgb24gcGFzdCBvdXIgb3duIGp1bXBcclxuY29uc3QgZ2xpZGUgPSAoKSA9PiB7IGlmIChkb2N1bWVudC5yZWFkeVN0YXRlID09PSAnY29tcGxldGUnKSBzZXRUaW1lb3V0KCgpID0+IHJvb3QuY2xhc3NMaXN0LmFkZCgnZ2xpZGUnKSwgNjApOyBlbHNlIGFkZEV2ZW50TGlzdGVuZXIoJ2xvYWQnLCBnbGlkZSwgeyBvbmNlOiB0cnVlIH0pOyB9O1xyXG5jb25zdCBnbyA9ICh0bykgPT4geyBpZiAodG8gJiYgRSkgc2Nyb2xsVG8oeyB0b3A6IHBsYWNlKHRvKSwgYmVoYXZpb3I6ICdpbnN0YW50JyB9KTsgZWxzZSAodG8gPyBzZWNzW3RvWzBdXSA6IGFuY2hvcigpKT8uc2Nyb2xsSW50b1ZpZXcoeyBiZWhhdmlvcjogJ2luc3RhbnQnIH0pOyB9O1xyXG4vLyBvbiB0aGUgbWFwIGEgbGluayBsYW5kcyB3aGVyZSB0aGUgY2hhcHRlciBoYXMgc2V0dGxlZCwgbm90IGF0IHRoZSB0b3Agb2YgaXRzIHNlY3Rpb25cclxuZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZSkgPT4geyBjb25zdCBhID0gZS50YXJnZXQuY2xvc2VzdD8uKCdhW2hyZWZePVwiI1wiXScpOyBpZiAoIWEpIHJldHVybjsgbWFyaygpOyBjb25zdCBpID0gc2Vjcy5maW5kSW5kZXgoKHgpID0+ICcjJyArIHguaWQgPT09IGEuZ2V0QXR0cmlidXRlKCdocmVmJykpOyBpZiAoaSA8IDAgfHwgIUUgfHwgIXN0b3BzLmxlbmd0aCB8fCAhd2lkZS5tYXRjaGVzKSByZXR1cm47IGUucHJldmVudERlZmF1bHQoKTsgaGlzdG9yeS5wdXNoU3RhdGUoeyBhdDogW2ksIDAuMTIsIDBdIH0sICcnLCAnIycgKyBzZWNzW2ldLmlkKTsgc2Nyb2xsVG8oeyB0b3A6IHBsYWNlKFtpLCBpID8gMC4xMiA6IDAsIDBdKSwgYmVoYXZpb3I6IHN0LnBhdXNlZCB8fCBNYXRoLmFicyhpIC0gc3QucykgPiAyLjUgPyAnaW5zdGFudCcgOiAnc21vb3RoJyB9KTsgcGFuZWxzW2ldLnRhYkluZGV4ID0gLTE7IHBhbmVsc1tpXS5mb2N1cyh7IHByZXZlbnRTY3JvbGw6IHRydWUgfSk7IH0sIHRydWUpO1xyXG5sZXQgc3RpbGwgPSAwOyBhZGRFdmVudExpc3RlbmVyKCdzY3JvbGwnLCAoKSA9PiB7IGNsZWFyVGltZW91dChzdGlsbCk7IHN0aWxsID0gc2V0VGltZW91dChtYXJrLCAyNTApOyB9LCB7IHBhc3NpdmU6IHRydWUgfSk7IGFkZEV2ZW50TGlzdGVuZXIoJ3BhZ2VoaWRlJywgbWFyayk7IGFkZEV2ZW50TGlzdGVuZXIoJ3BvcHN0YXRlJywgKGUpID0+IGdvKGUuc3RhdGU/LmF0KSk7XHJcblxyXG4vLyAtLS0tLS0tLS0tIHN0YXJ0OiB3b3JkcyBmaXJzdCwgdGhlIG1hcCB3aGVuIGl0IGlzIHJlYWR5LCBzdGlsbCBwaWN0dXJlcyBpZiBpdCBuZXZlciBpcyAtLS0tLS0tLS0tXHJcbmZ1bmN0aW9uIGZsYXQod2h5KSB7XHJcbiAgY29uc3QgdG8gPSByb290LmNsYXNzTGlzdC5jb250YWlucygnbGl2ZScpID8gW2hlcmUsIDAsIDBdIDogc2Nyb2xsWSA+IDQwID8gbnVsbCA6IGhpc3Rvcnkuc3RhdGU/LmF0OyBFID0gbnVsbDsgcm9vdC5jbGFzc0xpc3QucmVtb3ZlKCdsaXZlJyk7IHJvb3QuY2xhc3NMaXN0LmFkZCgnZmxhdCcpOyB0aXAuY2xhc3NMaXN0LnJlbW92ZSgnb24nKTsgYnViYmxlLmhpZGRlbiA9IHRydWU7IHBvb2wuZm9yRWFjaCgocCkgPT4geyBwLmhpZGRlbiA9IHRydWU7IH0pOyBwYW5lbHMuZm9yRWFjaCgocCwgaSkgPT4geyBwLnN0eWxlLm1hcmdpblRvcCA9IHAuc3R5bGUubWFyZ2luQm90dG9tID0gc2Vjc1tpXS5zdHlsZS5oZWlnaHQgPSAnJzsgfSk7IGlmIChxdWVyeS5oYXMoJ2RlYnVnJykpIGNvbnNvbGUud2FybignZmxhdDonLCB3aHkpO1xyXG4gIHJvb3QuY2xhc3NMaXN0LnJlbW92ZSgnZ2xpZGUnKTsgaWYgKHRvPy5bMF0gfHwgYW5jaG9yKCkpIGdvKHRvKTsgZ2xpZGUoKTsgc2V0SW50ZXJ2YWwoKCkgPT4geyBzdC5jbG9jayArPSAwLjE7IGNvbnN0IGkgPSByZWFkaW5nKCk7IHN0LnMgPSBzdC5pID0gaTsgaWYgKGkgIT09IGhlcmUpIGFycml2ZShpKTsgfSwgMTAwKTtcclxufVxyXG5hc3luYyBmdW5jdGlvbiBzdGFydCgpIHtcclxuICBpZiAocXVlcnkuaGFzKCdmbGF0JykgfHwgdHlwZW9mIERlY29tcHJlc3Npb25TdHJlYW0gPT09ICd1bmRlZmluZWQnKSByZXR1cm4gZmxhdCgndW5zdXBwb3J0ZWQnKTtcclxuICBkcHIgPSBNYXRoLm1pbihkZXZpY2VQaXhlbFJhdGlvIHx8IDEsIDIpOyBjdi53aWR0aCA9IE1hdGgucm91bmQoKGN2LmNsaWVudFdpZHRoIHx8IHJvb3QuY2xpZW50V2lkdGgpICogZHByKTsgY3YuaGVpZ2h0ID0gTWF0aC5yb3VuZCgoY3YuY2xpZW50SGVpZ2h0IHx8IGlubmVySGVpZ2h0KSAqIGRwcik7IC8vIHRoZSByaWdodCBzaXplIGZyb20gdGhlIHN0YXJ0LCBzbyBub3RoaW5nIGhhcyB0byBiZSB0aHJvd24gYXdheVxyXG4gIHRyeSB7IEUgPSBjcmVhdGVFbmdpbmUoY3YsIHF1ZXJ5LmhhcygnZ2wnKSk7IH0gY2F0Y2ggKGUpIHsgaWYgKHF1ZXJ5LmhhcygnZGVidWcnKSkgY29uc29sZS5lcnJvcihlKTsgRSA9IG51bGw7IH0gaWYgKCFFKSByZXR1cm4gZmxhdCgnbm8gd2ViZ2wnKTtcclxuICBjdi5hZGRFdmVudExpc3RlbmVyKCd3ZWJnbGNvbnRleHRsb3N0JywgKGUpID0+IHsgZS5wcmV2ZW50RGVmYXVsdCgpOyBpZiAoRSkgZmxhdCgnY29udGV4dCBsb3N0Jyk7IH0pO1xyXG4gIGNvbnN0IHYgPSBWRVJTSU9OID8gJz92PScgKyBWRVJTSU9OIDogJycsIGxvYWQgPSAoaSkgPT4gRS5yb29tKGlkT2YoaSksICdhc3NldHMvd29ybGQvJywgdiksIGxlZnQgPSBDSEFQVEVSUy5tYXAoKGMsIGkpID0+IGkpLCB3YXNBdCA9IGhpc3Rvcnkuc3RhdGU/LmF0LCBmaXJzdCA9IHdhc0F0ID8gd2FzQXRbMF0gOiBNYXRoLm1heCgwLCBzZWNzLmluZGV4T2YoYW5jaG9yKCkpKTtcclxuICB7IGNvbnN0IGQgPSBbXTsgbGV0IHAgPSAwOyBjb25zdCB0aWNrID0gKHQpID0+IHsgaWYgKHApIGQucHVzaCh0IC0gcCk7IHAgPSB0OyBpZiAoZC5sZW5ndGggPCAxNCkgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKHRpY2spOyBlbHNlIGJlYXQgPSBjbGFtcChkLnNvcnQoKGEsIGIpID0+IGEgLSBiKVs0XSAvIDEwMDAsIDEgLyAxNDQsIDEgLyAyOSk7IH07IHJlcXVlc3RBbmltYXRpb25GcmFtZSh0aWNrKTsgfSAvLyB0aGUgZGlzcGxheSdzIG93biByaHl0aG0sIHRha2VuIHdoaWxlIG5vdGhpbmcgaXMgYmVpbmcgZHJhd24geWV0XHJcbiAgdHJ5IHsgYXdhaXQgUHJvbWlzZS5yYWNlKFtQcm9taXNlLmFsbChbRS5wYXJ0cygnYXNzZXRzL3dvcmxkL3BhcnRzLmJpbicgKyB2KSwgbG9hZChmaXJzdCksIGRvY3VtZW50LmZvbnRzLnJlYWR5XSksIG5ldyBQcm9taXNlKChfLCBubykgPT4gc2V0VGltZW91dCgoKSA9PiBubyhuZXcgRXJyb3IoJ3Nsb3cnKSksIDE1MDAwKSldKTsgfSBjYXRjaCAoZSkgeyByZXR1cm4gZmxhdChlLm1lc3NhZ2UpOyB9XHJcbiAgaWYgKCFFKSByZXR1cm47IGxlZnQuc3BsaWNlKGZpcnN0LCAxKTsgY29uc3QgZ29hbCA9IGFuY2hvcigpLCB0byA9IHNjcm9sbFkgPiA0MCAmJiAhZ29hbCA/IFtyZWFkaW5nKCksIDAuMiwgMF0gOiB3YXNBdDsgcm9vdC5jbGFzc0xpc3QuYWRkKCdsaXZlJyk7IG1lYXN1cmUoKTsgaWYgKHRvIHx8IGdvYWwpIGdvKHRvID8/IFtzZWNzLmluZGV4T2YoZ29hbCksIDAuMTIsIDBdKTsgeyBjb25zdCBQID0gbG9jYXRlKHNjcm9sbFkpOyBzdC5zID0gUC5zOyBzdC5nID0gUC5mID8gbWl4KHN0b3AoUC5pLCAxKSwgc3RvcChQLmkgKyAxLCAwKSwgUC5mKSA6IHN0b3AoUC5pLCBQLnEpOyBmb3IgKGxldCBpID0gMTsgaSA8IFAuaTsgaSsrKSBsZWFybmVkLnNldChpLCAtOSk7IH0gaWYgKHN0LnMgPCAwLjAyICYmICFzdC5wYXVzZWQpIG9wZW4gPSAwOyByZXF1ZXN0QW5pbWF0aW9uRnJhbWUoZnJhbWUpOyBwb2tlKCk7IGdsaWRlKCk7XHJcbiAgLy8gbmV3IHNpemU6IHNhbWUgc3RlcCwgbmV3IHBhZ2UuIE5ldyB3b3JkcyBpbiBhIHBhbmVsOiBob2xkIHRoZSBtYXAgc3RpbGwgYXJvdW5kIHRoZW0uXHJcbiAgbGV0IHQgPSAwLCB0dXJuZWQgPSBmYWxzZTsgY29uc3QgYWdhaW4gPSAod2FpdCwgc2l6ZSkgPT4geyB0dXJuZWQgfHw9IHNpemU7IGNsZWFyVGltZW91dCh0KTsgdCA9IHNldFRpbWVvdXQoKCkgPT4geyBpZiAoIUUpIHJldHVybjsgY29uc3QgeTAgPSBzY3JvbGxZLCBQID0gbG9jYXRlKHkwKSwgYSA9IHN0b3BzW1AuaV0uaW47IG1lYXN1cmUoKTsgY29uc3QgYiA9IHN0b3BzW1AuaV0sIHkgPSB0dXJuZWQgfHwgUC5mID8gcGxhY2UoW1AuaSwgUC5xLCBQLmZdKSA6IGNsYW1wKHkwICsgYi5pbiAtIGEsIGIuaW4sIFAuaSA8IExBU1QgPyBiLm91dCA6IEluZmluaXR5KTsgdHVybmVkID0gZmFsc2U7IGlmIChNYXRoLmFicyh5IC0gc2Nyb2xsWSkgPj0gMSkgc2Nyb2xsVG8oeyB0b3A6IHksIGJlaGF2aW9yOiAnaW5zdGFudCcgfSk7IHBva2UoKTsgfSwgd2FpdCk7IH0sIHN1bSA9ICgpID0+IHBhbmVscy5yZWR1Y2UoKGEsIHApID0+IGEgKyBwLm9mZnNldEhlaWdodCwgMCk7XHJcbiAgbGV0IHcwID0gaW5uZXJXaWR0aCwgaDAgPSBpbm5lckhlaWdodDsgYWRkRXZlbnRMaXN0ZW5lcigncmVzaXplJywgKCkgPT4geyBpZiAoIXdpZGUubWF0Y2hlcyAmJiBpbm5lcldpZHRoID09PSB3MCAmJiBNYXRoLmFicyhpbm5lckhlaWdodCAtIGgwKSA8IDE0MCkgcmV0dXJuOyB3MCA9IGlubmVyV2lkdGg7IGgwID0gaW5uZXJIZWlnaHQ7IGFnYWluKDEyMCwgdHJ1ZSk7IH0pOyBsZXQgd2FzID0gc3VtKCk7IHBhbmVscy5mb3JFYWNoKChwKSA9PiBuZXcgUmVzaXplT2JzZXJ2ZXIoKCkgPT4geyBjb25zdCBuID0gc3VtKCk7IGlmIChNYXRoLmFicyhuIC0gd2FzKSA+IDYpIHsgd2FzID0gbjsgYWdhaW4oMCk7IH0gfSkub2JzZXJ2ZShwKSk7XHJcbiAgY29uc3QgbWlzcyA9IHt9LCBrZWVwID0gKCkgPT4gKHdpZGUubWF0Y2hlcyA/IDk5IDogMyksIHdhbnQgPSBuZXcgU2V0KGxlZnQpOyBsZXQgaGFuZHMgPSAwOyBjb25zdCBuZWFyID0gKGkpID0+IE1hdGguYWJzKGkgLSBzdC5zIC0gMC41KSwgd29yayA9IGFzeW5jICgpID0+IHsgaGFuZHMrKzsgZm9yICg7OykgeyBjb25zdCBpID0gWy4uLndhbnRdLmZpbHRlcigoaykgPT4gbmVhcihrKSA8PSBrZWVwKCkgKyAwLjUpLnNvcnQoKHgsIHkpID0+IG5lYXIoeCkgLSBuZWFyKHkpKVswXTsgaWYgKGkgPT09IHVuZGVmaW5lZCB8fCAhRSkgYnJlYWs7IHdhbnQuZGVsZXRlKGkpOyB0cnkgeyBhd2FpdCBsb2FkKGkpOyBwb2tlKCk7IH0gY2F0Y2ggeyBtaXNzW2ldID0gKG1pc3NbaV0gPz8gMCkgKyAxOyBpZiAobWlzc1tpXSA8IDUpIHsgYXdhaXQgbmV3IFByb21pc2UoKHIpID0+IHNldFRpbWVvdXQociwgMTAwMCAqIG1pc3NbaV0pKTsgd2FudC5hZGQoaSk7IH0gfSB9IGhhbmRzLS07IH07XHJcbiAgdGlkeSA9ICgpID0+IHsgaWYgKCFFKSByZXR1cm47IGZvciAobGV0IGkgPSAwOyBpIDwgTjsgaSsrKSBpZiAoRS5yb29tc1tpZE9mKGkpXSAmJiBuZWFyKGkpID4ga2VlcCgpICsgMikgeyBFLnJvb21zW2lkT2YoaSldLmRyb3AoKTsgd2FudC5hZGQoaSk7IH0gaWYgKHdhbnQuc2l6ZSAmJiBoYW5kcyA8IDIpIHdvcmsoKTsgfTsgYXdhaXQgUHJvbWlzZS5hbGwoW3dvcmsoKSwgd29yaygpXSk7IHJvb3QuZGF0YXNldC5yZWFkeSA9ICcxJztcclxufVxyXG5zdGFydCgpO1xyXG5pZiAocXVlcnkuaGFzKCdkZWJ1ZycpKSB3aW5kb3cubWFwID0geyBzdCwgUywgdmlldywgZGVtb3MsIGxlYXJuZWQsIGdldCBFKCkgeyByZXR1cm4gRTsgfSwgZ2V0IHN0b3BzKCkgeyByZXR1cm4gc3RvcHM7IH0sIGxvY2F0ZSwgbWVhc3VyZSwgcGxhY2UgfTtcclxuIl0sCiAgIm1hcHBpbmdzIjogIjtBQUNPLElBQU0sSUFBSTtBQUFWLElBQWdCLElBQUk7QUFBcEIsSUFBMEIsSUFBSTtBQUU5QixJQUFNLFdBQVc7QUFBQSxFQUN0QixFQUFFLElBQUksUUFBUSxNQUFNLGFBQWEsSUFBSSxXQUFXLEtBQUssVUFBVTtBQUFBLEVBQy9ELEVBQUUsSUFBSSxTQUFTLE1BQU0sY0FBYyxJQUFJLFdBQVcsS0FBSyxXQUFXLE1BQU0sT0FBTztBQUFBLEVBQy9FLEVBQUUsSUFBSSxXQUFXLE1BQU0seUJBQXlCLElBQUksV0FBVyxLQUFLLFdBQVcsTUFBTSxPQUFPO0FBQUEsRUFDNUYsRUFBRSxJQUFJLFNBQVMsTUFBTSxxQkFBcUIsSUFBSSxXQUFXLEtBQUssV0FBVyxNQUFNLE9BQU87QUFBQSxFQUN0RixFQUFFLElBQUksU0FBUyxNQUFNLDRCQUE0QixJQUFJLFdBQVcsS0FBSyxXQUFXLE1BQU0sUUFBUTtBQUFBLEVBQzlGLEVBQUUsSUFBSSxTQUFTLE1BQU0sc0JBQXNCLElBQUksV0FBVyxLQUFLLFVBQVU7QUFBQSxFQUN6RSxFQUFFLElBQUksU0FBUyxNQUFNLGNBQWMsSUFBSSxXQUFXLEtBQUssV0FBVyxNQUFNLE9BQU87QUFBQSxFQUMvRSxFQUFFLElBQUksU0FBUyxNQUFNLDhCQUE4QixJQUFJLFdBQVcsS0FBSyxVQUFVO0FBQUEsRUFDakYsRUFBRSxJQUFJLFVBQVUsTUFBTSxrQkFBa0IsSUFBSSxXQUFXLEtBQUssV0FBVyxNQUFNLE9BQU87QUFBQSxFQUNwRixFQUFFLElBQUksU0FBUyxNQUFNLGNBQWMsSUFBSSxXQUFXLEtBQUssV0FBVyxNQUFNLFFBQVE7QUFBQSxFQUNoRixFQUFFLElBQUksVUFBVSxNQUFNLDRCQUE0QixJQUFJLFdBQVcsS0FBSyxVQUFVO0FBQUEsRUFDaEYsRUFBRSxJQUFJLFNBQVMsTUFBTSxhQUFhLElBQUksV0FBVyxLQUFLLFdBQVcsTUFBTSxPQUFPO0FBQUEsRUFDOUUsRUFBRSxJQUFJLFFBQVEsTUFBTSw2QkFBNkIsSUFBSSxXQUFXLEtBQUssV0FBVyxNQUFNLFFBQVE7QUFBQSxFQUM5RixFQUFFLElBQUksUUFBUSxNQUFNLHVCQUF1QixJQUFJLFdBQVcsS0FBSyxVQUFVO0FBQzNFO0FBQ08sSUFBTSxLQUFLLENBQUMsTUFBTSxDQUFDLElBQUk7OztBQ2xCdkIsSUFBTSxRQUFRLENBQUMsR0FBRyxJQUFJLEdBQUcsSUFBSSxNQUFPLElBQUksSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJO0FBQzVELElBQU0sTUFBTSxDQUFDLEdBQUcsR0FBRyxNQUFNLEtBQUssSUFBSSxLQUFLO0FBQ3ZDLElBQU0sU0FBUyxDQUFDLEdBQUcsR0FBRyxNQUFNO0FBQUUsUUFBTSxJQUFJLE9BQU8sSUFBSSxNQUFNLElBQUksRUFBRTtBQUFHLFNBQU8sSUFBSSxLQUFLLElBQUksSUFBSTtBQUFJO0FBQzlGLElBQU0sT0FBTyxDQUFDLEdBQUcsR0FBRyxHQUFHLE9BQU8sSUFBSSxHQUFHLEdBQUcsS0FBSyxJQUFJLENBQUMsSUFBSSxFQUFFLENBQUM7QUFDekQsSUFBTSxNQUFNLEtBQUssS0FBSztBQUN0QixJQUFNLFVBQVUsQ0FBQyxNQUFNO0FBQUUsUUFBTSxJQUFJLFNBQVMsSUFBSSxNQUFNLENBQUMsSUFBSTtBQUFHLFNBQU8sS0FBSyxJQUFJLEtBQUssSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJO0FBQUc7QUFDMUcsSUFBTSxZQUFZLENBQUMsTUFBTTtBQUFFLE1BQUksTUFBTSxDQUFDO0FBQUcsUUFBTSxJQUFJLFFBQVEsSUFBSTtBQUFNLFNBQU8sSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJLElBQUksS0FBSyxLQUFLLE1BQU0sS0FBSyxJQUFJLE9BQU8sSUFBSSxNQUFNLElBQUksS0FBSyxLQUFLLE9BQU8sS0FBSyxJQUFJLFNBQVMsS0FBSyxLQUFLLFFBQVEsS0FBSyxJQUFJO0FBQVU7QUFHdE8sU0FBUyxJQUFJLEdBQUcsR0FBRyxHQUFHLEtBQUssR0FBRyxLQUFLLEdBQUcsS0FBSyxHQUFHLEtBQUssR0FBRyxLQUFLLElBQUksS0FBSyxJQUFJO0FBQzdFLFFBQU0sSUFBSSxLQUFLLElBQUksRUFBRSxHQUFHLElBQUksS0FBSyxJQUFJLEVBQUUsR0FBRyxJQUFJLEtBQUssSUFBSSxFQUFFLEdBQUcsSUFBSSxLQUFLLElBQUksRUFBRSxHQUFHLElBQUksS0FBSyxJQUFJLEVBQUUsR0FBRyxJQUFJLEtBQUssSUFBSSxFQUFFO0FBQy9HLFNBQU8sRUFBRSxJQUFJLElBQUksSUFBSSxJQUFJLEtBQUssS0FBSyxJQUFJLElBQUksSUFBSSxJQUFJLEtBQUssSUFBSSxJQUFJLElBQUksSUFBSSxHQUFHLElBQUksSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJLENBQUMsSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJLElBQUksSUFBSSxLQUFLLEtBQUssSUFBSSxJQUFJLElBQUksSUFBSSxLQUFLLElBQUksSUFBSSxJQUFJLElBQUksQ0FBQztBQUNsTDtBQUNPLFNBQVMsSUFBSSxHQUFHLEdBQUc7QUFDeEIsUUFBTSxJQUFJLElBQUksTUFBTSxFQUFFO0FBQ3RCLFdBQVMsSUFBSSxHQUFHLElBQUksSUFBSSxLQUFLLEdBQUc7QUFBRSxVQUFNLElBQUksRUFBRSxDQUFDLEdBQUcsSUFBSSxFQUFFLElBQUksQ0FBQyxHQUFHLElBQUksRUFBRSxJQUFJLENBQUM7QUFBRyxhQUFTLElBQUksR0FBRyxJQUFJLEdBQUcsSUFBSyxHQUFFLElBQUksQ0FBQyxJQUFJLElBQUksRUFBRSxDQUFDLElBQUksSUFBSSxFQUFFLElBQUksQ0FBQyxJQUFJLElBQUksRUFBRSxJQUFJLENBQUMsS0FBSyxNQUFNLElBQUksRUFBRSxJQUFJLENBQUMsSUFBSTtBQUFBLEVBQUk7QUFDeEwsU0FBTztBQUNUO0FBR08sU0FBUyxJQUFJLEdBQUcsR0FBRyxHQUFHO0FBQzNCLFFBQU0sSUFBSSxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsR0FBRyxJQUFJLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxHQUFHLElBQUksRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLEdBQUcsSUFBSSxLQUFLLE1BQU0sR0FBRyxHQUFHLENBQUMsS0FBSyxNQUFNLEtBQUssSUFBSSxHQUFHLEtBQUssSUFBSSxHQUFHLEtBQUssSUFBSTtBQUMzSCxNQUFJLElBQUksSUFBSTtBQUFJLE1BQUksS0FBSyxJQUFJLEVBQUUsSUFBSSxNQUFNO0FBQUUsU0FBSztBQUFJLFNBQUs7QUFBRyxTQUFLLENBQUM7QUFBQSxFQUFJLE9BQU87QUFBRSxTQUFLO0FBQUcsU0FBSztBQUFHLFNBQUs7QUFBQSxFQUFHO0FBQ3ZHLFFBQU0sSUFBSSxLQUFLLEtBQUssS0FBSyxLQUFLLEtBQUs7QUFBSSxRQUFNLElBQUk7QUFBSSxRQUFNLElBQUk7QUFBSSxRQUFNLElBQUk7QUFBSSxRQUFNLElBQUksS0FBSyxNQUFNLElBQUksSUFBSSxFQUFFO0FBQUcsUUFBTTtBQUFHLFFBQU07QUFBRyxRQUFNO0FBQzNJLFFBQU1BLE1BQUssS0FBSyxLQUFLLEtBQUssSUFBSSxLQUFLLEtBQUssS0FBSyxLQUFLLElBQUksS0FBSyxLQUFLLEtBQUssS0FBSztBQUMxRSxTQUFPLENBQUMsS0FBSyxHQUFHLEdBQUdBLE1BQUssR0FBRyxFQUFFLENBQUMsR0FBRyxLQUFLLEdBQUcsR0FBRyxLQUFLLEdBQUcsRUFBRSxDQUFDLEdBQUcsS0FBSyxHQUFHLEdBQUcsS0FBSyxHQUFHLEVBQUUsQ0FBQyxDQUFDO0FBQ25GO0FBRU8sU0FBUyxTQUFTLEtBQUtDLEtBQUksS0FBSyxRQUFRLElBQUksSUFBSSxPQUFPLEdBQUcsTUFBTSxLQUFLO0FBQzFFLE1BQUksS0FBSyxJQUFJLENBQUMsSUFBSUEsSUFBRyxDQUFDLEdBQUcsS0FBSyxJQUFJLENBQUMsSUFBSUEsSUFBRyxDQUFDLEdBQUcsS0FBSyxJQUFJLENBQUMsSUFBSUEsSUFBRyxDQUFDO0FBQUcsTUFBSSxJQUFJLEtBQUssTUFBTSxJQUFJLElBQUksRUFBRTtBQUFHLFFBQU07QUFBRyxRQUFNO0FBQUcsUUFBTTtBQUMzSCxNQUFJLEtBQUssSUFBSSxLQUFLLENBQUM7QUFBSSxNQUFJLEtBQUssTUFBTSxJQUFJLEVBQUU7QUFBRyxRQUFNO0FBQUcsUUFBTTtBQUFHLFFBQU0sS0FBSyxLQUFLLElBQUksS0FBSyxLQUFLLEtBQUssS0FBSyxJQUFJLEtBQUssQ0FBQyxLQUFLO0FBQ3hILFFBQU0sSUFBSSxJQUFJLEtBQUssSUFBSSxNQUFNLENBQUMsR0FBRyxJQUFJLElBQUksUUFBUSxLQUFLLE1BQU0sU0FBUyxPQUFPLE1BQU0sSUFBSyxJQUFJLE1BQU0sUUFBUyxPQUFPO0FBQ2pILFFBQU1DLE1BQUssRUFBRSxLQUFLLElBQUksQ0FBQyxJQUFJLEtBQUssSUFBSSxDQUFDLElBQUlDLE1BQUssRUFBRSxLQUFLLElBQUksQ0FBQyxJQUFJLEtBQUssSUFBSSxDQUFDLElBQUksS0FBSyxJQUFJLENBQUMsSUFBSSxLQUFLLEVBQUUsS0FBSyxJQUFJLENBQUMsSUFBSSxLQUFLLElBQUksQ0FBQyxJQUFJLEtBQUssSUFBSSxDQUFDO0FBQ3ZJLFFBQU0sSUFBSSxJQUFJLGFBQWEsRUFBRSxHQUFHLElBQUksQ0FBQyxDQUFDLElBQUksR0FBRyxJQUFJRCxHQUFFLEdBQUcsQ0FBQyxJQUFJLElBQUksSUFBSUMsR0FBRSxHQUFHLENBQUMsSUFBSSxJQUFJLElBQUksRUFBRSxDQUFDO0FBQ3hGLFdBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLO0FBQUUsTUFBRSxJQUFJLENBQUMsSUFBSSxJQUFJLEVBQUUsQ0FBQyxFQUFFLENBQUMsSUFBSSxLQUFLLEVBQUUsQ0FBQyxFQUFFLENBQUM7QUFBRyxNQUFFLElBQUksSUFBSSxDQUFDLElBQUksSUFBSSxFQUFFLENBQUMsRUFBRSxDQUFDLElBQUksS0FBSyxFQUFFLENBQUMsRUFBRSxDQUFDO0FBQUcsTUFBRSxJQUFJLElBQUksQ0FBQyxJQUFJLElBQUksRUFBRSxDQUFDLEVBQUUsQ0FBQyxLQUFLLE1BQU0sSUFBSSxJQUFJO0FBQUksTUFBRSxJQUFJLElBQUksQ0FBQyxJQUFJLENBQUMsRUFBRSxDQUFDLEVBQUUsQ0FBQztBQUFBLEVBQUc7QUFDekwsU0FBTztBQUNUO0FBQ08sU0FBUyxRQUFRLElBQUksR0FBRyxHQUFHLEdBQUcsR0FBRyxHQUFHO0FBQ3pDLFFBQU0sSUFBSSxHQUFHLENBQUMsSUFBSSxJQUFJLEdBQUcsQ0FBQyxJQUFJLElBQUksR0FBRyxFQUFFLElBQUksSUFBSSxHQUFHLEVBQUU7QUFDcEQsU0FBTyxHQUFHLEdBQUcsQ0FBQyxJQUFJLElBQUksR0FBRyxDQUFDLElBQUksSUFBSSxHQUFHLENBQUMsSUFBSSxJQUFJLEdBQUcsRUFBRSxLQUFLLElBQUksTUFBTSxPQUFPLElBQUksT0FBTyxHQUFHLENBQUMsSUFBSSxJQUFJLEdBQUcsQ0FBQyxJQUFJLElBQUksR0FBRyxDQUFDLElBQUksSUFBSSxHQUFHLEVBQUUsS0FBSyxJQUFJLE9BQU8sR0FBRyxDQUFDO0FBQ25KO0FBQ08sSUFBTSxTQUFTLENBQUMsTUFBTTtBQUFFLFFBQU0sSUFBSSxTQUFTLEVBQUUsTUFBTSxDQUFDLEdBQUcsRUFBRTtBQUFHLFNBQU8sQ0FBQyxLQUFLLElBQUssS0FBSyxJQUFLLEtBQUssSUFBSSxHQUFHLEVBQUUsSUFBSSxDQUFDLE1BQU07QUFBRSxTQUFLO0FBQUssV0FBTyxLQUFLLFVBQVUsSUFBSSxVQUFVLElBQUksU0FBUyxVQUFVO0FBQUEsRUFBSyxDQUFDO0FBQUc7QUFDak0sSUFBTSxTQUFTLENBQUMsTUFBTTtBQUFFLFFBQU0sSUFBSSxTQUFTLEVBQUUsTUFBTSxDQUFDLEdBQUcsRUFBRTtBQUFHLFNBQU8sRUFBRSxLQUFLLE1BQU0sTUFBTyxLQUFLLElBQUssT0FBTyxNQUFNLElBQUksT0FBTyxHQUFHO0FBQUc7QUFFL0gsU0FBUyxPQUFPQyxNQUFLLElBQUksSUFBSSxHQUFHLEdBQUcsSUFBSSxHQUFHO0FBQy9DLE1BQUksS0FBS0EsS0FBSSxJQUFJLENBQUMsSUFBSUEsS0FBSSxHQUFHLENBQUMsR0FBRyxLQUFLQSxLQUFJLElBQUksQ0FBQyxJQUFJQSxLQUFJLEdBQUcsQ0FBQyxHQUFHLEtBQUtBLEtBQUksSUFBSSxDQUFDLElBQUlBLEtBQUksR0FBRyxDQUFDO0FBQUcsTUFBSSxJQUFJLEtBQUssTUFBTSxJQUFJLElBQUksRUFBRTtBQUFHLFFBQU07QUFBRyxRQUFNO0FBQUcsUUFBTTtBQUFHLE1BQUksS0FBSyxJQUFJLEtBQUssQ0FBQztBQUFJLE1BQUksS0FBSyxNQUFNLElBQUksRUFBRTtBQUFHLFFBQU07QUFBRyxRQUFNO0FBQUcsUUFBTSxLQUFLLEtBQUssSUFBSSxLQUFLLEtBQUssS0FBSyxLQUFLLElBQUksS0FBSyxDQUFDLEtBQUs7QUFDOVEsUUFBTSxJQUFJLElBQUksS0FBSyxJQUFJQSxLQUFJLE1BQU0sQ0FBQyxHQUFHLEtBQU0sS0FBSyxJQUFLLElBQUksSUFBSUEsS0FBSSxPQUFPLEtBQUssSUFBSSxLQUFLLEtBQUssSUFBSyxLQUFLLElBQUssSUFBSUEsS0FBSSxNQUFNLEdBQUcsS0FBSyxLQUFLLElBQUksS0FBSyxJQUFJLElBQUksS0FBSyxLQUFLLElBQUksSUFBSSxLQUFLLEtBQUssSUFBSSxLQUFLLElBQUk7QUFBSSxNQUFJLEtBQUssTUFBTyxRQUFPO0FBQU0sUUFBTSxLQUFLLElBQUlBLEtBQUksSUFBSSxDQUFDLEtBQUs7QUFBSSxTQUFPLENBQUNBLEtBQUksSUFBSSxDQUFDLElBQUksS0FBSyxHQUFHQSxLQUFJLElBQUksQ0FBQyxJQUFJLEtBQUssQ0FBQztBQUNuVDs7O0FDeENBLElBQU0sT0FBTztBQUFBO0FBRWIsSUFBTSxVQUFVO0FBQUE7QUFBQTtBQUFBO0FBQUEsRUFJZCxJQUFJO0FBQUE7QUFFTixJQUFNLE9BQU87QUFBQTtBQUViLElBQU0sVUFBVTtBQUFBO0FBQUE7QUFBQSxFQUdkLElBQUk7QUFBQSxFQUNKLElBQUk7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQVdOLElBQU0sU0FBUztBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQWFmLElBQU0sU0FBUztBQUFBO0FBQUEsRUFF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RSxHQUFHLElBQUksYUFBYSxLQUFLLEdBQUcsR0FBRyxHQUFHLEVBQUU7QUFDcEgsUUFBTSxTQUFTLENBQUMsTUFBTTtBQUFFLFFBQUksSUFBSSxNQUFNLElBQUksQ0FBQztBQUFHLFFBQUksQ0FBQyxFQUFHLE9BQU0sSUFBSSxHQUFJLElBQUksRUFBRSxHQUFHLElBQUksYUFBYSxLQUFLLEVBQUUsR0FBRyxHQUFHLEVBQUUsQ0FBRTtBQUFHLFdBQU87QUFBQSxFQUFHO0FBQzVILFFBQU1DLEtBQUk7QUFBQSxJQUNSO0FBQUEsSUFBSTtBQUFBLElBQU8sSUFBSSxLQUFLO0FBQUUsYUFBTztBQUFBLElBQUk7QUFBQSxJQUFHLE9BQU8sRUFBRSxPQUFPLEdBQUcsTUFBTSxFQUFFO0FBQUEsSUFDL0QsTUFBTSxLQUFLLElBQUksTUFBTSxJQUFJLElBQUk7QUFBRSxZQUFNLENBQUMsR0FBRyxJQUFJLEVBQUUsSUFBSSxNQUFNLFFBQVEsSUFBSSxDQUFDLE9BQU8sR0FBRyxJQUFJLEdBQUcsRUFBRSxPQUFPLENBQUMsRUFBRSxHQUFHLFFBQVEsR0FBRyxJQUFJLEdBQUcsRUFBRSxRQUFRLENBQUMsRUFBRSxHQUFHLFFBQVEsR0FBRyxJQUFJLEdBQUcsRUFBRSxZQUFZLENBQUMsRUFBRSxDQUFDLENBQUMsR0FBRyxJQUFJLEtBQUssQ0FBQyxHQUFHLElBQUksRUFBRSxFQUFFLFFBQVEsS0FBSyxDQUFDLEdBQUcsTUFBTSxDQUFDO0FBQUcsZUFBUyxJQUFJLEdBQUcsSUFBSSxFQUFFLFFBQVEsS0FBSyxHQUFHO0FBQUUsV0FBRyxLQUFLLEVBQUUsQ0FBQyxHQUFHLEVBQUUsSUFBSSxDQUFDLEdBQUcsRUFBRSxJQUFJLENBQUMsQ0FBQztBQUFHLFlBQUksS0FBSyxFQUFFLElBQUksQ0FBQyxHQUFHLEVBQUUsSUFBSSxDQUFDLEdBQUcsRUFBRSxJQUFJLENBQUMsQ0FBQztBQUFBLE1BQUc7QUFBRSxZQUFNLEVBQUUsSUFBSSxFQUFFLEdBQUcsR0FBRyxJQUFJLElBQUksT0FBTztBQUFFLG1CQUFXLEtBQUssRUFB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SSxFQUFFLENBQUMsSUFBSSxLQUFLLENBQUMsQ0FBQztBQUFHLFVBQVEsSUFBSSxNQUFNLElBQUksSUFBSSxJQUFJLE1BQU0sSUFBSSxLQUFLLElBQUksS0FBSyxJQUFJLElBQUk7QUFBSTs7O0FDN0lwTixJQUFNLE1BQU07QUFFWixTQUFTLE9BQU8sR0FBRyxHQUFHO0FBQzNCLFFBQU0sSUFBSSxFQUFFLElBQUksS0FBSyxFQUFFLEtBQUssT0FBTyxJQUFJLEVBQUUsT0FBTyxJQUFJLEtBQUssSUFBSSxNQUFNLENBQUMsR0FBRyxJQUFJLEVBQUUsU0FBUyxNQUFNLElBQUksRUFBRSxPQUFPLEdBQUdHLE1BQUssQ0FBQyxFQUFFLEtBQUssR0FBRyxFQUFFLEtBQUssS0FBSyxDQUFDO0FBQ3pJLFNBQU8sRUFBRSxJQUFBQSxLQUFJLEtBQUssQ0FBQ0EsSUFBRyxDQUFDLElBQUksS0FBSyxJQUFJLENBQUMsSUFBSSxLQUFLLElBQUksQ0FBQyxJQUFJLEdBQUdBLElBQUcsQ0FBQyxJQUFJLEtBQUssSUFBSSxDQUFDLElBQUksR0FBR0EsSUFBRyxDQUFDLElBQUksS0FBSyxJQUFJLENBQUMsSUFBSSxLQUFLLElBQUksQ0FBQyxJQUFJLENBQUMsR0FBRyxLQUFLLEtBQUssSUFBSSxFQUFFLE1BQU0sR0FBRyxJQUFJLEVBQUUsTUFBTSxFQUFFO0FBQ3BLO0FBRU8sSUFBTSxPQUFPLENBQUMsR0FBRyxHQUFHQyxRQUFPLE1BQU07QUFBRSxRQUFNLElBQUksRUFBRSxJQUFJLElBQUksSUFBSSxNQUFNLE1BQU0sRUFBRSxJQUFJLEtBQUssS0FBSyxLQUFLLEtBQUssSUFBSSxHQUFHLEdBQUcsR0FBRyxPQUFPLE9BQU8sS0FBSyxJQUFJLE1BQU0sSUFBSSxFQUFFO0FBQUcsU0FBTyxFQUFFLEdBQUdBLFFBQU8sSUFBSSxJQUFJLEtBQUssSUFBSUEsS0FBSSxJQUFJLElBQUksR0FBRyxNQUFNLE9BQU8sS0FBSyxLQUFLLElBQUksRUFBRTtBQUFHO0FBQ3ZPLElBQU0sUUFBUSxDQUFDLEdBQUcsR0FBRyxRQUFRQSxRQUFPLEdBQUcsT0FBTyxTQUFTLEVBQUUsTUFBTSxDQUFDLEtBQUssR0FBRyxHQUFHQSxLQUFJLEVBQUUsR0FBRyxLQUFLLEtBQUssRUFBRSxJQUFJLEtBQUssSUFBSSxHQUFHLE9BQU9BLFFBQU8sSUFBSSxJQUFJLEdBQUcsRUFBRSxJQUFJLElBQUksSUFBSSxNQUFNLE1BQU1BLFFBQU8sT0FBTyxJQUFJLENBQUMsSUFBSSxFQUFFLElBQUksSUFBSSxJQUFJLE1BQU0sUUFBUSxLQUFLLENBQUMsTUFBTSxNQUFNLElBQUksRUFBRTs7O0FDUnJQLElBQU0sTUFBTSxDQUFDLE9BQU8sT0FBTyxHQUFHO0FBQTlCLElBQWlDLE1BQU0sT0FBTyxTQUFTO0FBQ2hELElBQU0sWUFBWSxPQUFPLFNBQVM7QUFHekMsSUFBTSxJQUFJO0FBQUEsRUFDUixNQUFNLEVBQUUsR0FBRyxNQUFNLEdBQUcsQ0FBQyxDQUFDLE9BQU8sTUFBTSxHQUFHLEdBQUcsQ0FBQyxNQUFNLEtBQUssSUFBSSxDQUFDLEdBQUcsR0FBRyxDQUFDLENBQUMsT0FBTyxPQUFPLEdBQUcsR0FBRyxDQUFDLE1BQU0sTUFBTSxJQUFJLENBQUMsRUFBRTtBQUFBLEVBQzFHLElBQUksRUFBRSxHQUFHLE1BQU0sR0FBRyxDQUFDLENBQUMsT0FBTyxNQUFNLEdBQUcsR0FBRyxDQUFDLE1BQU0sTUFBTSxHQUFHLENBQUMsR0FBRyxHQUFHLENBQUMsQ0FBQyxPQUFPLE9BQU8sSUFBSSxHQUFHLENBQUMsTUFBTSxPQUFPLElBQUksQ0FBQyxFQUFFO0FBQUEsRUFDMUcsT0FBTyxFQUFFLEdBQUcsTUFBTSxHQUFHLENBQUMsQ0FBQyxNQUFNLEtBQUssSUFBSSxHQUFHLENBQUMsTUFBTSxNQUFNLElBQUksQ0FBQyxHQUFHLEdBQUcsQ0FBQyxDQUFDLE9BQU8sSUFBTSxJQUFJLEdBQUcsQ0FBQyxNQUFNLE9BQU8sR0FBRyxDQUFDLEVBQUU7QUFBQSxFQUMzRyxPQUFPLEVBQUUsR0FBRyxNQUFNLEdBQUcsQ0FBQyxDQUFDLE1BQU0sTUFBTSxHQUFHLEdBQUcsQ0FBQyxNQUFNLE1BQU0sR0FBRyxDQUFDLEdBQUcsR0FBRyxDQUFDLENBQUMsTUFBTSxPQUFPLElBQUksR0FBRyxDQUFDLE1BQU0sT0FBTyxHQUFHLENBQUMsRUFBRTtBQUFBLEVBQzFHLE9BQU8sRUFBRSxHQUFHLE1BQU0sR0FBRyxDQUFDLENBQUMsT0FBTyxNQUFNLElBQUksR0FBRyxDQUFDLE1BQU0sTUFBTSxJQUFJLENBQUMsR0FBRyxHQUFHLENBQUMsQ0FBQyxPQUFPLE1BQU0sSUFBSSxHQUFHLENBQUMsTUFBTSxNQUFNLElBQUksQ0FBQyxFQUFFO0FBQUEsRUFDN0csT0FBTyxFQUFFLEdBQUcsTUFBTSxHQUFHLENBQUMsQ0FBQyxNQUFNLE9BQU8sR0FBRyxHQUFHLENBQUMsS0FBSyxLQUFLLElBQUksQ0FBQyxHQUFHLEdBQUcsQ0FBQyxDQUFDLE9BQU8sT0FBTyxJQUFJLEdBQUcsQ0FBQyxNQUFNLE9BQU8sSUFBSSxDQUFDLEVBQUU7QUFBQSxFQUM1RyxPQUFPLEVBQUUsR0FBRyxLQUFLLEdBQUcsQ0FBQyxDQUFDLE9BQU8sTUFBTSxHQUFHLEdBQUcsQ0FBQyxHQUFLLEtBQUssSUFBSSxDQUFDLEdBQUcsR0FBRyxDQUFDLENBQUMsT0FBTyxPQUFPLElBQUksR0FBRyxDQUFDLE1BQU0sT0FBTyxJQUFJLENBQUMsRUFBRTtBQUFBLEVBQzNHLE1BQU0sRUFBRSxHQUFHLE1BQU0sR0FBRyxDQUFDLENBQUMsTUFBTSxNQUFNLElBQUksR0FBRyxDQUFDLE1BQU0sTUFBTSxHQUFHLENBQUMsR0FBRyxHQUFHLENBQUMsQ0FBQyxPQUFPLE9BQU8sSUFBSSxHQUFHLENBQUMsTUFBTSxPQUFPLElBQUksQ0FBQyxFQUFFO0FBQUEsRUFDNUcsUUFBUSxFQUFFLEdBQUcsTUFBTSxHQUFHLENBQUMsQ0FBQyxPQUFPLE1BQU0sSUFBSSxHQUFHLENBQUMsTUFBTSxNQUFNLElBQUksQ0FBQyxHQUFHLEdBQUcsQ0FBQyxDQUFDLE9BQU8sT0FBTyxJQUFJLEdBQUcsQ0FBQyxNQUFNLE9BQU8sSUFBSSxDQUFDLEVBQUU7QUFBQSxFQUNoSCxPQUFPLEVBQUUsR0FBRyxNQUFNLEdBQUcsQ0FBQyxDQUFDLE1BQU0sTUFBTSxJQUFJLEdBQUcsQ0FBQyxNQUFNLE1BQU0sS0FBSyxDQUFDLEdBQUcsR0FBRyxDQUFDLENBQUMsT0FBTyxPQUFPLElBQUksR0FBRyxDQUFDLE1BQU0sT0FBTyxJQUFJLENBQUMsRUFBRTtBQUFBLEVBQy9HLE1BQU0sRUFBRSxHQUFHLEdBQUcsR0FBRyxDQUFDLENBQUMsT0FBTyxNQUFNLElBQUksR0FBRyxDQUFDLE1BQU0sTUFBTSxJQUFJLENBQUMsR0FBRyxHQUFHLENBQUMsQ0FBQyxPQUFPLE9BQU8sSUFBSSxHQUFHLENBQUMsTUFBTSxPQUFPLElBQUksQ0FBQyxFQUFFO0FBQUEsRUFDM0csT0FBTyxFQUFFLEdBQUcsR0FBRyxHQUFHLENBQUMsQ0FBQyxPQUFPLE1BQU0sR0FBRyxHQUFHLENBQUMsTUFBTSxNQUFNLEdBQUcsQ0FBQyxHQUFHLEdBQUcsQ0FBQyxDQUFDLE9BQU8sT0FBTyxJQUFJLEdBQUcsQ0FBQyxNQUFNLE9BQU8sSUFBSSxDQUFDLEVBQUU7QUFBQSxFQUMxRyxPQUFPLEVBQUUsR0FBRyxHQUFHLEdBQUcsQ0FBQyxDQUFDLE1BQU0sTUFBTSxHQUFHLEdBQUcsQ0FBQyxLQUFLLE1BQU0sR0FBRyxDQUFDLEdBQUcsR0FBRyxDQUFDLENBQUMsT0FBTyxPQUFPLElBQUksR0FBRyxDQUFDLE1BQU0sT0FBTyxJQUFJLENBQUMsRUFBRTtBQUMxRztBQUNBLElBQU0sS0FBSyxDQUFDLEdBQUcsR0FBRyxNQUFNLENBQUMsSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxDQUFDLEdBQUcsSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxDQUFDLEdBQUcsSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxDQUFDLENBQUM7QUFDNUUsSUFBTSxRQUFRLENBQUMsR0FBRyxHQUFHLE1BQU07QUFBRSxNQUFJLE9BQU8sTUFBTSxXQUFXLEVBQUUsQ0FBQyxJQUFJO0FBQUcsTUFBSSxPQUFPLE1BQU0sV0FBVyxFQUFFLENBQUMsSUFBSTtBQUFHLFNBQU8sRUFBRSxHQUFHLElBQUksRUFBRSxHQUFHLEVBQUUsR0FBRyxDQUFDLEdBQUcsR0FBRyxDQUFDLEdBQUcsRUFBRSxFQUFFLENBQUMsR0FBRyxFQUFFLEVBQUUsQ0FBQyxHQUFHLENBQUMsR0FBRyxHQUFHLEVBQUUsRUFBRSxDQUFDLEdBQUcsRUFBRSxFQUFFLENBQUMsR0FBRyxDQUFDLENBQUMsR0FBRyxHQUFHLENBQUMsR0FBRyxFQUFFLEVBQUUsQ0FBQyxHQUFHLEVBQUUsRUFBRSxDQUFDLEdBQUcsQ0FBQyxHQUFHLEdBQUcsRUFBRSxFQUFFLENBQUMsR0FBRyxFQUFFLEVBQUUsQ0FBQyxHQUFHLENBQUMsQ0FBQyxFQUFFO0FBQUc7QUFLL08sSUFBTSxTQUFTLENBQUMsR0FBRyxHQUFHLE1BQU07QUFBRSxRQUFNLElBQUksS0FBSyxJQUFJLENBQUMsR0FBRyxJQUFJLEtBQUssSUFBSSxDQUFDLEdBQUcsS0FBSyxDQUFDLE1BQU0sS0FBSyxJQUFJLEdBQUcsQ0FBQyxJQUFJLE9BQU87QUFBRyxTQUFPLEVBQUUsR0FBRyxFQUFFLEdBQUcsR0FBRyxDQUFDLENBQUMsRUFBRSxFQUFFLENBQUMsRUFBRSxDQUFDLEdBQUcsRUFBRSxFQUFFLENBQUMsRUFBRSxDQUFDLEdBQUcsRUFBRSxFQUFFLENBQUMsRUFBRSxDQUFDLElBQUksSUFBSSxNQUFNLENBQUMsR0FBRyxDQUFDLEVBQUUsRUFBRSxDQUFDLEVBQUUsQ0FBQyxHQUFHLEVBQUUsRUFBRSxDQUFDLEVBQUUsQ0FBQyxHQUFHLEVBQUUsRUFBRSxDQUFDLEVBQUUsQ0FBQyxJQUFJLElBQUksTUFBTSxDQUFDLENBQUMsR0FBRyxHQUFHLENBQUMsQ0FBQyxFQUFFLEVBQUUsQ0FBQyxFQUFFLENBQUMsR0FBRyxFQUFFLEVBQUUsQ0FBQyxFQUFFLENBQUMsSUFBSSxHQUFHLENBQUMsR0FBRyxFQUFFLEVBQUUsQ0FBQyxFQUFFLENBQUMsSUFBSSxJQUFJLE1BQU0sQ0FBQyxHQUFHLENBQUMsRUFBRSxFQUFFLENBQUMsRUFBRSxDQUFDLEdBQUcsRUFBRSxFQUFFLENBQUMsRUFBRSxDQUFDLElBQUksR0FBRyxDQUFDLENBQUMsR0FBRyxFQUFFLEVBQUUsQ0FBQyxFQUFFLENBQUMsSUFBSSxJQUFJLE1BQU0sQ0FBQyxDQUFDLEVBQUU7QUFBRztBQUd0VyxTQUFTLEtBQUtDLElBQUcsR0FBRyxHQUFHLEdBQUdDLE1BQUssTUFBTSxHQUFHLEdBQUcsU0FBUyxRQUFRO0FBQzFELFFBQU0sS0FBSyxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsR0FBRyxLQUFLLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxHQUFHLEtBQUssRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLEdBQUcsSUFBSSxLQUFLLE1BQU0sSUFBSSxJQUFJLEVBQUUsS0FBSyxNQUFNLElBQUksS0FBSyxJQUFJLEdBQUdBLE9BQU0sS0FBSyxHQUFHLElBQUksSUFBSTtBQUN0SSxRQUFNLElBQUksQ0FBQyxFQUFFLENBQUMsSUFBSSxLQUFLLEdBQUcsRUFBRSxDQUFDLElBQUksS0FBSyxHQUFHLEVBQUUsQ0FBQyxJQUFJLEtBQUssQ0FBQyxHQUFHLElBQUksS0FBSyxLQUFLLEtBQUssSUFBSSxJQUFJQSxPQUFNQSxPQUFNLElBQUksS0FBSyxDQUFDLENBQUMsSUFBSTtBQUMvRyxRQUFNLElBQUksRUFBRSxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsS0FBSyxJQUFJLEtBQUssQ0FBQyxJQUFJLElBQUksRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLEtBQUssSUFBSSxLQUFLLENBQUMsSUFBSSxJQUFJLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxLQUFLLElBQUksS0FBSyxDQUFDLElBQUksQ0FBQztBQUM1RyxFQUFBRCxHQUFFLElBQUksT0FBTyxJQUFJLEdBQUcsSUFBSSxHQUFHLEdBQUcsQ0FBQyxDQUFDLEdBQUcsQ0FBQztBQUFHLEVBQUFBLEdBQUUsSUFBSSxPQUFPLElBQUksR0FBRyxJQUFJLEdBQUcsR0FBRyxJQUFJLElBQUksQ0FBQyxHQUFHLENBQUM7QUFBRyxFQUFBQSxHQUFFLElBQUksUUFBUSxJQUFJLEdBQUcsSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxHQUFHLEdBQUcsR0FBRyxDQUFDLENBQUMsR0FBRyxDQUFDO0FBQy9JLEVBQUFBLEdBQUUsSUFBSSxTQUFTLElBQUksR0FBRyxJQUFJLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxHQUFHLEdBQUcsTUFBTSxDQUFDLENBQUM7QUFDekQ7QUFHTyxTQUFTLE9BQU9BLElBQUcsR0FBRztBQUMzQixRQUFNLE1BQU0sRUFBRSxPQUFPLFNBQVMsSUFBSSxFQUFFLEdBQUcsSUFBSSxFQUFFLFFBQVEsSUFBSSxHQUFHLElBQUksT0FBTyxFQUFFLFNBQVMsV0FBVyxFQUFFLEVBQUUsSUFBSSxJQUFJLEVBQUUsTUFBTSxNQUFNLEtBQUssSUFBSSxJQUFJLEdBQUcsSUFBSSxPQUFPLEtBQUssTUFBTSxFQUFFO0FBQy9KLFFBQU0sSUFBSSxJQUFJLEVBQUUsTUFBTSxJQUFJLEVBQUUsR0FBRyxFQUFFLEdBQUcsRUFBRSxHQUFHLEdBQUcsRUFBRSxPQUFPLEdBQUksRUFBRSxTQUFTLENBQUUsR0FBRyxJQUFJLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxFQUFFLElBQUksS0FBSyxFQUFFLEtBQUssQ0FBQyxDQUFDO0FBQ2hILEVBQUFBLEdBQUUsSUFBSSxLQUFLLENBQUM7QUFDWixRQUFNLE9BQU8sQ0FBQyxHQUFHLE1BQU0sS0FBSyxJQUFJLElBQUksTUFBTSxJQUFJLEdBQUcsSUFBSSxJQUFJLEtBQUssT0FBTyxFQUFFLElBQUksUUFBUSxFQUFFLFFBQVEsS0FBSyxNQUFNLElBQUksRUFBRSxVQUFVO0FBQ3hILGFBQVcsS0FBSyxDQUFDLEdBQUcsQ0FBQyxHQUFHO0FBQ3RCLFVBQU0sSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJLEVBQUUsRUFBRSxDQUFDLEdBQUcsSUFBSSxFQUFFLEVBQUUsQ0FBQztBQUMzQyxTQUFLQSxJQUFHLEdBQUcsQ0FBQyxPQUFPLEdBQUcsTUFBTSxJQUFJLEdBQUcsQ0FBQyxFQUFFLENBQUMsSUFBSSxLQUFLLEdBQUcsSUFBSSxHQUFHLEVBQUUsQ0FBQyxJQUFJLEtBQUssSUFBSSxHQUFHLElBQUksR0FBRyxFQUFFLENBQUMsQ0FBQyxHQUFHLE1BQU0sQ0FBQyxPQUFPLEdBQUcsTUFBTSxLQUFLLEdBQUcsT0FBTyxHQUFHLEVBQUUsUUFBUSxRQUFRLENBQUMsR0FBRyxHQUFHLElBQUksT0FBTyxLQUFLLEdBQUcsR0FBRyxDQUFDLEVBQUUsTUFBTSxHQUFHLENBQUMsQ0FBQztBQUNqTSxTQUFLQSxJQUFHLEdBQUcsQ0FBQyxNQUFNLEdBQUcsTUFBTSxJQUFJLEdBQUcsQ0FBQyxFQUFFLENBQUMsSUFBSSxLQUFLLElBQUksR0FBRyxJQUFJLEdBQUcsRUFBRSxDQUFDLElBQUksS0FBSyxJQUFJLEdBQUcsSUFBSSxHQUFHLEVBQUUsQ0FBQyxDQUFDLEdBQUcsTUFBTSxDQUFDLE9BQU8sR0FBRyxLQUFLLEdBQUcsR0FBRyxLQUFLLEVBQUUsUUFBUSxLQUFLLEVBQUUsUUFBUSxRQUFRLENBQUMsRUFBRSxJQUFJLE1BQU0sTUFBTSxHQUFHLE9BQU8sR0FBRyxDQUFDLENBQUM7QUFBQSxFQUNwTTtBQUNBLFFBQU1FLEtBQUksRUFBRSxRQUFRLENBQUMsR0FBRyxDQUFDLEdBQUcsUUFBUSxDQUFDLEVBQUUsU0FBVSxJQUFJLE9BQVEsSUFBSSxRQUFRLE9BQU8sR0FBRyxNQUFNLEtBQUssRUFBRSxRQUFRLEtBQUs7QUFDN0csTUFBSSxDQUFDLEVBQUUsT0FBUSxZQUFXLEtBQUssQ0FBQyxJQUFJLENBQUMsRUFBRyxDQUFBRixHQUFFLElBQUksU0FBUyxJQUFJLEdBQUcsSUFBSSxRQUFRLElBQUksTUFBTUUsR0FBRSxDQUFDLEdBQUcsSUFBSSxDQUFDLElBQUksT0FBTyxFQUFFLFFBQVEsUUFBUSxNQUFNQSxHQUFFLENBQUMsR0FBRyxJQUFJLENBQUMsSUFBSSxPQUFPLE9BQU8sR0FBRyxNQUFNLEdBQUcsR0FBRyxRQUFRLEtBQUssUUFBUSxNQUFNLE9BQU8sSUFBSSxDQUFDLENBQUM7QUFDdE4sU0FBTztBQUNUO0FBQ08sU0FBUyxNQUFNRixJQUFHLEdBQUc7QUFBRSxRQUFNLElBQUksT0FBT0EsSUFBRyxDQUFDO0FBQUcsRUFBQUEsR0FBRSxJQUFJLEVBQUUsT0FBTyxTQUFTLFdBQVcsQ0FBQztBQUFHLE1BQUksRUFBRSxLQUFNLENBQUFBLEdBQUUsSUFBSSxVQUFVLENBQUM7QUFBRyxTQUFPO0FBQUc7QUFHaEksU0FBUyxNQUFNQSxJQUFHLEdBQUc7QUFDMUIsUUFBTSxJQUFJLEVBQUUsR0FBRyxJQUFJLEVBQUUsS0FBSyxHQUFHLElBQUksRUFBRSxRQUFRLEdBQUcsSUFBSSxFQUFFLFNBQVMsTUFBTSxFQUFFLEdBQUcsSUFBSSxFQUFFLFNBQVMsV0FBVyxNQUFNLEtBQUssSUFBSSxLQUFLLElBQUksQ0FBQyxDQUFDLElBQUksT0FBTyxLQUFLLElBQUksS0FBSyxJQUFJLElBQUksR0FBRyxJQUFJLFFBQVEsSUFBSSxPQUFPLElBQUk7QUFDM0wsUUFBTSxJQUFJLElBQUksSUFBSSxFQUFFLEdBQUcsRUFBRSxHQUFHLEVBQUUsR0FBRyxHQUFHLEVBQUUsT0FBTyxHQUFHLEdBQUcsRUFBRSxLQUFLLENBQUMsR0FBRyxJQUFJLEdBQUcsT0FBTyxPQUFPLEVBQUUsT0FBTyxNQUFNLEtBQUssSUFBSSxFQUFFLElBQUksSUFBSSxJQUFJLEdBQUcsR0FBRyxHQUFHLEtBQUssSUFBSSxDQUFDLElBQUksT0FBTyxLQUFLLEVBQUUsUUFBUSxFQUFFLENBQUM7QUFDekssYUFBVyxLQUFLLENBQUMsR0FBRyxDQUFDLEdBQUc7QUFBRSxVQUFNLElBQUksSUFBSSxJQUFJLElBQUksSUFBSSxLQUFLLElBQUksSUFBSSxJQUFJLEtBQUssRUFBRSxHQUFHLElBQUksQ0FBQyxPQUFPLEdBQUcsT0FBTyxNQUFNLEtBQUssSUFBSSxHQUFHLEtBQUssSUFBSSxJQUFJLElBQUksS0FBSyxFQUFFLENBQUMsSUFBSSxPQUFPLEdBQUcsSUFBSSxNQUFNLENBQUM7QUFBRyxJQUFBQSxHQUFFLElBQUksT0FBTyxJQUFJLEdBQUcsSUFBSSxDQUFDLE9BQU8sR0FBRyxPQUFPLENBQUMsR0FBRyxHQUFHLElBQUksQ0FBQyxHQUFHLENBQUMsS0FBSyxNQUFNLEtBQUssQ0FBQztBQUFHLElBQUFBLEdBQUUsSUFBSSxTQUFTLElBQUksR0FBRyxJQUFJLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxDQUFDLENBQUMsR0FBRyxDQUFDO0FBQUEsRUFBRztBQUM1UyxFQUFBQSxHQUFFLElBQUksU0FBUyxHQUFHLENBQUM7QUFBRyxNQUFJLEtBQUssR0FBRztBQUFFLFVBQU0sSUFBSyxJQUFJLE1BQU8sR0FBRyxJQUFJLElBQUksT0FBTyxJQUFJLE9BQU8sSUFBSSxNQUFNLEtBQUssSUFBSSxRQUFRLE9BQU87QUFBRyxJQUFBQSxHQUFFLElBQUksVUFBVSxJQUFJLEdBQUcsSUFBSSxHQUFHLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxJQUFJLElBQUksSUFBSSxDQUFDLEdBQUcsQ0FBQyxHQUFHLEdBQUcsQ0FBQyxHQUFHLE1BQU0sQ0FBQztBQUFBLEVBQUc7QUFDOU0sTUFBSSxLQUFLLEVBQUcsQ0FBQUEsR0FBRSxJQUFJLFNBQVMsQ0FBQztBQUFHLE1BQUksS0FBSyxFQUFHLENBQUFBLEdBQUUsSUFBSSxVQUFVLEdBQUcsQ0FBQyxNQUFNLE1BQU0sSUFBSSxDQUFDO0FBQUcsTUFBSSxLQUFLLEVBQUcsQ0FBQUEsR0FBRSxJQUFJLFVBQVUsQ0FBQztBQUFHLE1BQUksS0FBSyxFQUFHLENBQUFBLEdBQUUsSUFBSSxVQUFVLENBQUM7QUFDaEosUUFBTUUsS0FBSSxFQUFFLFFBQVEsQ0FBQyxHQUFHLENBQUMsR0FBRyxLQUFLLElBQUksR0FBRyxJQUFJLEdBQUcsTUFBTSxHQUFHLE9BQU8sT0FBTyxDQUFDLE1BQU1BLEdBQUUsQ0FBQyxHQUFHLElBQUksQ0FBQyxJQUFJLE1BQU0sTUFBTUEsR0FBRSxDQUFDLEdBQUcsSUFBSSxDQUFDLElBQUksTUFBTSxPQUFPLE9BQU8sS0FBSyxJQUFJLElBQUksR0FBRyxJQUFJLElBQUksQ0FBQztBQUFHLEVBQUFGLEdBQUUsSUFBSSxTQUFTLElBQUksQ0FBQztBQUMzTCxNQUFJLEtBQUssR0FBRztBQUFFLFVBQU0sS0FBSyxLQUFLLEVBQUUsU0FBVSxJQUFJLE9BQVEsSUFBSSxRQUFRLE1BQU07QUFBSyxJQUFBQSxHQUFFLElBQUksUUFBUSxJQUFJLElBQUksSUFBSSxHQUFHLE9BQU8sSUFBSSxLQUFLLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxJQUFJLENBQUMsQ0FBQyxDQUFDO0FBQUcsSUFBQUEsR0FBRSxJQUFJLFNBQVMsSUFBSSxJQUFJLElBQUksTUFBTUUsR0FBRSxDQUFDLEdBQUcsSUFBSSxDQUFDLElBQUksT0FBTyxNQUFNLE1BQU1BLEdBQUUsQ0FBQyxHQUFHLElBQUksQ0FBQyxJQUFJLE1BQU0sTUFBTSxHQUFHLEdBQUcsR0FBRyxPQUFPLFFBQVEsSUFBSSxJQUFJLENBQUMsQ0FBQztBQUFBLEVBQUcsTUFBTyxDQUFBRixHQUFFLElBQUksVUFBVSxFQUFFO0FBQy9TLE1BQUksS0FBSyxFQUFHLENBQUFBLEdBQUUsSUFBSSxTQUFTLElBQUksQ0FBQyxHQUFHLEdBQUcsQ0FBQyxHQUFHLE1BQU0sTUFBTSxLQUFLLElBQUksSUFBSSxDQUFDLENBQUM7QUFBRyxNQUFJLEtBQUssR0FBSSxDQUFBQSxHQUFFLElBQUksVUFBVSxJQUFJLElBQUksSUFBSSxHQUFHLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxHQUFHLEtBQUssRUFBRSxRQUFRLEtBQUssTUFBTSxLQUFLLElBQUksSUFBSSxFQUFFLEdBQUcsQ0FBQyxDQUFDLEdBQUcsQ0FBQyxHQUFHLEdBQUcsQ0FBQyxHQUFHLEdBQUc7QUFBRyxNQUFJLEtBQUssR0FBSSxDQUFBQSxHQUFFLElBQUksU0FBUyxFQUFFO0FBQ3RPLE1BQUksS0FBSyxLQUFLLEVBQUUsT0FBUSxZQUFXLEtBQUssQ0FBQyxHQUFHLENBQUMsR0FBRztBQUFFLFVBQU0sSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJLEVBQUUsT0FBTyxDQUFDLEtBQUssQ0FBQyxPQUFPLEdBQUcsT0FBTyxPQUFPLEtBQUssSUFBSSxJQUFJLElBQUksS0FBSyxFQUFFLElBQUksTUFBTSxDQUFDLEdBQUcsSUFBSSxDQUFDLE1BQU0sSUFBSSxFQUFFLENBQUMsSUFBSSxRQUFRLElBQUksTUFBTSxFQUFFLENBQUMsSUFBSSxJQUFJLElBQUk7QUFBRyxJQUFBQSxHQUFFLElBQUksT0FBTyxJQUFJLEdBQUcsSUFBSSxDQUFDLE9BQU8sR0FBRyxNQUFNLENBQUMsR0FBRyxHQUFHLElBQUksQ0FBQyxHQUFHLENBQUMsS0FBSyxNQUFNLEtBQUssQ0FBQztBQUFHLElBQUFBLEdBQUUsSUFBSSxPQUFPLElBQUksR0FBRyxJQUFJLEdBQUcsR0FBRyxJQUFJLENBQUMsR0FBRyxDQUFDLEtBQUssTUFBTSxLQUFLLENBQUM7QUFBRyxJQUFBQSxHQUFFLElBQUksU0FBUyxJQUFJLEdBQUcsSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxHQUFHLEdBQUcsSUFBSSxHQUFHLENBQUMsR0FBRyxDQUFDO0FBQUEsRUFBRztBQUM3WixTQUFPO0FBQ1Q7OztBQzlEQSxJQUFNLE1BQU0sT0FBTyxTQUFTO0FBQTVCLElBQStCRyxPQUFNLE9BQU8sU0FBUztBQUFyRCxJQUF3RCxRQUFRLENBQUMsTUFBTSxNQUFNLElBQUk7QUFFMUUsSUFBTSxJQUFJLEVBQUUsT0FBTyxHQUFHLE1BQU0sQ0FBQyxHQUFHLEtBQUssTUFBTSxPQUFPLElBQUksS0FBSyxNQUFNLE9BQU8sSUFBSSxNQUFNLEdBQUcsUUFBUSxJQUFJLE1BQU0sR0FBRyxLQUFLLEVBQUUsTUFBTSxDQUFDLEdBQUcsT0FBTyxHQUFHLEdBQUcsS0FBSyxNQUFNLE9BQU8sSUFBSSxNQUFNLE1BQU0sUUFBUSxJQUFJLEtBQUssS0FBSyxLQUFLLE9BQU8sTUFBTSxDQUFDLEdBQUcsUUFBUSxHQUFHLE1BQU0sQ0FBQyxHQUFHLEtBQUssTUFBTSxPQUFPLEdBQUc7QUFDdlEsSUFBTSxNQUFNLE9BQU8sWUFBWSxTQUFTLElBQUksQ0FBQyxHQUFHLE1BQU0sQ0FBQyxFQUFFLElBQUksQ0FBQyxDQUFDLENBQUM7QUFFekQsSUFBTSxRQUFRLEVBQUUsT0FBTyxXQUFXLE9BQU8sV0FBVyxPQUFPLFdBQVcsUUFBUSxXQUFXLE9BQU8sV0FBVyxRQUFRLFdBQVcsT0FBTyxXQUFXLE1BQU0sV0FBVyxNQUFNLFVBQVU7QUFFakwsU0FBUyxRQUFRQyxJQUFHLEdBQUc7QUFDNUIsTUFBSSxLQUFLO0FBQUcsUUFBTSxJQUFJO0FBQUEsSUFDcEIsSUFBSSxHQUFHO0FBQUUsV0FBSyxHQUFHLENBQUM7QUFBQSxJQUFHO0FBQUEsSUFBRyxJQUFJLENBQUMsTUFBTSxPQUFPLEdBQUcsSUFBSSxFQUFFO0FBQUEsSUFBRyxLQUFLLENBQUMsR0FBRyxHQUFHLE1BQU0sQ0FBQyxHQUFHLElBQUksRUFBRSxHQUFHLENBQUMsR0FBRyxJQUFJLEVBQUU7QUFBQSxJQUMvRixJQUFJLE1BQU0sR0FBRyxHQUFHLEdBQUcsS0FBSyxHQUFHLEtBQUssR0FBRyxLQUFLLEdBQUcsSUFBSSxHQUFHLEdBQUcsTUFBTTtBQUFFLFlBQU0sSUFBSSxFQUFFLEdBQUcsQ0FBQztBQUFHLFVBQUksSUFBSSxLQUFNO0FBQVEsWUFBTSxJQUFJLE1BQU0sUUFBUSxDQUFDLElBQUksSUFBSSxDQUFDLEdBQUcsR0FBRyxDQUFDO0FBQUcsTUFBQUEsR0FBRSxJQUFJLE1BQU0sSUFBSSxHQUFHLElBQUksR0FBRyxJQUFJLElBQUksSUFBSSxJQUFJLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLElBQUksS0FBSyxJQUFJLEdBQUcsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxDQUFDLEdBQUcsR0FBRyxJQUFJO0FBQUEsSUFBRztBQUFBLElBQzlPLEtBQUssR0FBRyxHQUFHLEdBQUcsR0FBRyxNQUFNO0FBQUUsWUFBTSxJQUFJLEVBQUUsSUFBSSxHQUFHLENBQUMsR0FBRyxJQUFJLEVBQUUsSUFBSSxHQUFHLENBQUM7QUFBRyxNQUFBQSxHQUFFLElBQUksT0FBTyxJQUFJLEdBQUcsR0FBRyxDQUFDLEdBQUcsR0FBRyxJQUFJO0FBQUEsSUFBRztBQUFBLElBQ3RHLEtBQUssR0FBRyxHQUFHLEdBQUcsR0FBRyxHQUFHLElBQUksR0FBRyxPQUFPLEdBQUc7QUFBRSxZQUFNLElBQUksRUFBRSxHQUFHLENBQUM7QUFBRyxVQUFJLElBQUksSUFBSyxDQUFBQSxHQUFFLEtBQUssSUFBSSxHQUFHLElBQUksR0FBRyxJQUFJLElBQUksT0FBTyxHQUFHLEdBQUcsR0FBRyxHQUFHLENBQUMsR0FBRyxHQUFHLEdBQUcsR0FBRyxNQUFNLEdBQUcsSUFBSSxDQUFDO0FBQUEsSUFBRztBQUFBO0FBQUEsSUFDckosTUFBTSxHQUFHLEdBQUcsR0FBRyxHQUFHLElBQUksS0FBSztBQUFFLFlBQU0sSUFBSSxFQUFFLEdBQUcsQ0FBQztBQUFHLE1BQUFBLEdBQUUsS0FBSyxJQUFJLElBQUksSUFBSSxLQUFLLElBQUksSUFBSSxNQUFNLElBQUksSUFBSSxDQUFDLEtBQUssS0FBSyxHQUFHLEdBQUcsR0FBRyxHQUFHLElBQUksS0FBSyxDQUFDLEdBQUcsQ0FBQyxNQUFNLE1BQU0sSUFBSSxHQUFHLEdBQUcsR0FBRyxLQUFLLEdBQUcsSUFBSSxDQUFDO0FBQUEsSUFBRztBQUFBLElBQzVLLElBQUksR0FBRyxHQUFHLEdBQUcsR0FBRyxJQUFJLEtBQUssSUFBSSxLQUFLO0FBQUUsUUFBRSxJQUFJLE9BQU8sR0FBRyxJQUFJLE9BQU8sS0FBSyxJQUFJLEtBQUssSUFBSSxJQUFJLEdBQUcsQ0FBQyxJQUFJLE1BQU0sR0FBRyxHQUFHLEtBQUssR0FBRyxHQUFHLENBQUM7QUFBQSxJQUFHO0FBQUEsSUFDeEgsSUFBSSxHQUFHLEdBQUcsR0FBRyxNQUFNLE9BQU8sSUFBSTtBQUFFLFVBQUksRUFBRSxHQUFHLENBQUMsSUFBSSxJQUFLLEdBQUUsS0FBSyxLQUFLLEVBQUUsR0FBRyxFQUFFLElBQUksR0FBRyxHQUFHLENBQUMsR0FBRyxNQUFNLEtBQUssQ0FBQztBQUFBLElBQUc7QUFBQSxFQUNyRztBQUFHLFNBQU87QUFDWjtBQUNBLElBQU0sUUFBUSxDQUFDLEtBQUssTUFBTTtBQUFFLFFBQU0sSUFBSSxNQUFNLENBQUMsS0FBSyxJQUFJLFNBQVMsSUFBSSxJQUFJLEtBQUssSUFBSSxJQUFJLFNBQVMsR0FBRyxLQUFLLE1BQU0sQ0FBQyxDQUFDLEdBQUcsSUFBSSxJQUFJLENBQUMsR0FBRyxJQUFJLElBQUksSUFBSSxDQUFDLEdBQUcsSUFBSSxJQUFJO0FBQUcsU0FBTyxFQUFFLElBQUksQ0FBQyxHQUFHLE1BQU0sSUFBSSxHQUFHLEVBQUUsQ0FBQyxHQUFHLENBQUMsQ0FBQztBQUFHO0FBQ2hNLElBQU0sT0FBTyxDQUFDLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxJQUFJLE1BQU07QUFBRSxXQUFTLElBQUksR0FBRyxJQUFJLEdBQUcsSUFBSyxHQUFFLElBQUksU0FBUyxJQUFJLEtBQUssSUFBSSxJQUFJLElBQUksSUFBSSxDQUFDLElBQUksUUFBUSxJQUFJLEtBQUssS0FBSyxJQUFJLE1BQU0sSUFBSyxJQUFJLElBQUssTUFBTSxHQUFHLElBQUksR0FBRyxLQUFLLElBQUksSUFBSSxJQUFJLENBQUMsSUFBSSxNQUFNLEtBQUssTUFBTSxPQUFPLEtBQUssSUFBSSxJQUFJLEtBQUssSUFBSSxHQUFHLEtBQUssTUFBTSxJQUFJLE9BQU8sS0FBSyxDQUFDLEdBQUcsTUFBTSxHQUFHLEdBQUcsR0FBRztBQUFHLElBQUUsS0FBSyxHQUFHLElBQUksS0FBSyxHQUFHLE1BQU0sR0FBRyxDQUFDLEdBQUcsTUFBTSxJQUFJLEdBQUcsT0FBTyxPQUFPLEtBQUssSUFBSSxJQUFJLEVBQUUsQ0FBQztBQUFHO0FBQ3pYLElBQU0sUUFBUSxDQUFDLEdBQUcsR0FBR0MsS0FBSSxHQUFHLElBQUksSUFBSSxPQUFPLElBQUksTUFBTTtBQUFFLFdBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLO0FBQUUsVUFBTSxJQUFJLElBQUksT0FBTyxJQUFJLE1BQU0sSUFBSUEsTUFBSyxLQUFLLElBQUksQ0FBQyxJQUFJLEtBQUssSUFBSSxLQUFLLEtBQUssSUFBSSxDQUFDLElBQUksS0FBSyxJQUFJLEtBQUssSUFBSSxJQUFJLElBQUksQ0FBQyxJQUFJLEtBQUssSUFBSSxJQUFJLElBQUksT0FBTyxLQUFLLElBQUksSUFBSSxDQUFDLElBQUksS0FBSyxJQUFJLENBQUMsSUFBSTtBQUFLLGVBQVcsS0FBSyxDQUFDLElBQUksQ0FBQyxFQUFHLEdBQUUsSUFBSSxRQUFRLElBQUksS0FBSyxJQUFJLENBQUMsSUFBSSxHQUFHLElBQUksS0FBSyxJQUFJLENBQUMsSUFBSSxNQUFNLEdBQUcsR0FBRyxLQUFLLElBQUksSUFBSSxJQUFJLEtBQUssS0FBSyxPQUFPLEdBQUcsQ0FBQyxNQUFNLE1BQU0sSUFBSSxHQUFHLENBQUM7QUFBQSxFQUFHO0FBQUU7QUFFclosSUFBTSxPQUFPO0FBQUEsRUFDbEIsS0FBSyxHQUFHLEdBQUc7QUFBRSxTQUFLLEdBQUcsS0FBSyxFQUFFLEVBQUUsS0FBSyxJQUFJLEdBQUcsTUFBTSxFQUFFLEdBQUcsSUFBSTtBQUFHLFVBQU0sR0FBRyxFQUFFLEdBQUcsTUFBTSxLQUFLLElBQUk7QUFBQSxFQUFHO0FBQUEsRUFDNUYsTUFBTSxHQUFHLEdBQUdELElBQUc7QUFDYixVQUFNLElBQUksRUFBRSxHQUFHLE1BQU0sRUFBRTtBQUFLLGFBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLO0FBQUUsWUFBTSxPQUFPLEVBQUUsS0FBSyxFQUFFLEtBQUssQ0FBQyxLQUFLLE1BQU0sSUFBSSxNQUFNLE9BQU8sR0FBRyxHQUFHLE9BQU8sT0FBTztBQUFHLFVBQUksS0FBTSxRQUFPLEVBQUUsS0FBSyxDQUFDO0FBQUcsWUFBTSxJQUFJLENBQUMsTUFBTSxLQUFLLElBQUksRUFBRSxDQUFDLElBQUksS0FBSyxJQUFJLElBQUksTUFBTSxJQUFJLEdBQUcsSUFBSSxLQUFLLElBQUksQ0FBQyxNQUFNLE1BQU0sS0FBSyxFQUFFLENBQUMsR0FBRyxJQUFJLEVBQUUsRUFBRSxHQUFHLENBQUMsR0FBRyxNQUFNLEtBQUssTUFBTSxJQUFJLENBQUMsSUFBSSxHQUFHLElBQUksQ0FBQyxJQUFJLENBQUM7QUFBRyxRQUFFLE1BQU0sR0FBRyxHQUFHLEdBQUcsSUFBSTtBQUFHLFlBQU0sSUFBSSxFQUFFLEdBQUcsQ0FBQztBQUFHLFVBQUksSUFBSSxLQUFNO0FBQVUsWUFBTSxJQUFJLEVBQUUsSUFBSSxHQUFHLEdBQUcsQ0FBQztBQUFHLFlBQU1BLElBQUcsRUFBRSxHQUFHLEVBQUUsQ0FBQyxHQUFHLEdBQUcsRUFBRSxDQUFDLEdBQUcsR0FBRyxFQUFFLENBQUMsR0FBRyxLQUFLLE9BQU8sSUFBSSxNQUFNLE1BQU0sS0FBSyxHQUFHLEdBQUcsS0FBSyxHQUFHLE9BQU8sR0FBRyxNQUFNLElBQUksR0FBRyxHQUFHLE9BQU8sSUFBSSxJQUFJLEdBQUcsT0FBTyxDQUFDLENBQUMsS0FBSyxNQUFNLElBQUksR0FBRyxDQUFDLE1BQU0sS0FBSyxJQUFJLEdBQUcsQ0FBQyxLQUFLLE1BQU0sR0FBRyxDQUFDLEVBQUUsQ0FBQyxHQUFHLE1BQU0sT0FBTyxJQUFJLFVBQVUsQ0FBQyxJQUFJLE1BQU0sRUFBRSxDQUFDO0FBQUcsVUFBSSxPQUFPLEVBQUcsR0FBRSxJQUFJLE9BQU8sSUFBSSxLQUFLLElBQUksR0FBRyxJQUFJLE1BQU0sS0FBSyxJQUFJLEdBQUcsSUFBSSxLQUFLLElBQUksTUFBTSxJQUFJLEtBQUssSUFBSSxHQUFHLElBQUksTUFBTSxLQUFLLElBQUksR0FBRyxJQUFJLEtBQUssR0FBRyxLQUFLLEdBQUcsR0FBRztBQUMzeEIsWUFBTUUsUUFBTyxLQUFLLEtBQU0sSUFBSSxJQUFJLFFBQVFBLFFBQVE7QUFBTSxVQUFJLElBQUksS0FBSyxPQUFPLEtBQUssRUFBRSxNQUFNO0FBQUUsY0FBTSxJQUFJLE1BQU0sS0FBSyxJQUFJLElBQUksS0FBSyxFQUFFLElBQUk7QUFBSyxVQUFFLElBQUksUUFBUSxJQUFJLEdBQUcsSUFBSSxDQUFDLEtBQUssSUFBSSxDQUFDLElBQUksS0FBSyxNQUFNLENBQUMsR0FBRyxJQUFJLEdBQUcsSUFBSSxDQUFDLEdBQUcsQ0FBQyxJQUFJLEtBQUssSUFBSSxJQUFJLE1BQU0sSUFBSSxHQUFHLElBQUksQ0FBQyxLQUFLLElBQUksQ0FBQyxJQUFJLEtBQUssTUFBTSxDQUFDLEdBQUcsR0FBRyxHQUFHLEdBQUcsT0FBT0MsTUFBSyxHQUFHO0FBQUEsTUFBRztBQUFBLElBQUU7QUFDNVMsUUFBSSxFQUFFLEtBQU0sVUFBUyxJQUFJLEdBQUcsSUFBSSxHQUFHLEtBQUs7QUFBRSxZQUFNLEtBQUssSUFBSSxLQUFLO0FBQU0sUUFBRSxJQUFJLFNBQVMsSUFBSSxDQUFDLElBQUksR0FBRyxJQUFJLENBQUMsSUFBSSxPQUFPLE9BQU8sS0FBSyxJQUFJLElBQUksQ0FBQyxLQUFLLEVBQUUsTUFBTSxPQUFPLE9BQU8sSUFBSSxJQUFJLENBQUMsR0FBRyxNQUFNLEdBQUcsR0FBRyxNQUFNLENBQUMsTUFBTSxNQUFNLElBQUksR0FBRyxJQUFJO0FBQUEsSUFBRztBQUFBLEVBQUU7QUFBQSxFQUM1TixRQUFRLEdBQUcsR0FBRztBQUFFLFVBQU0sSUFBSSxDQUFDLEtBQUssS0FBSyxLQUFLLE1BQU0sSUFBSSxFQUFFLFFBQVEsRUFBRSxHQUFHLEdBQUcsSUFBSSxFQUFFLElBQUksRUFBRTtBQUFPLFFBQUksS0FBSyxLQUFLLElBQUksR0FBRztBQUFFLFlBQU0sSUFBSSxLQUFPLElBQUksTUFBTSxJQUFJLEVBQUUsRUFBRSxHQUFHLE1BQU0sSUFBSTtBQUFNLFFBQUUsSUFBSSxHQUFHLEdBQUcsUUFBUSxHQUFHLEdBQUc7QUFBRyxRQUFFLEtBQUssR0FBRyxJQUFJLEtBQUssT0FBTyxLQUFLLENBQUMsR0FBRyxLQUFLLEdBQUcsR0FBRyxNQUFNLE9BQU8sR0FBRyxLQUFLLENBQUMsQ0FBQztBQUFBLElBQUc7QUFBRSxNQUFFLEtBQUssT0FBTyxNQUFNLE1BQU0sS0FBSyxDQUFDLEtBQUssS0FBSyxJQUFJLEdBQUcsT0FBTyxPQUFPLEtBQUssSUFBSSxFQUFFLElBQUksR0FBRyxDQUFDO0FBQUcsVUFBTSxHQUFHLEVBQUUsR0FBRyxLQUFLLEtBQUssS0FBSyxDQUFDLEtBQUssTUFBTSxJQUFJLENBQUM7QUFBQSxFQUFHO0FBQUEsRUFDblosTUFBTSxHQUFHLEdBQUc7QUFDVixVQUFNLElBQUksRUFBRTtBQUFLLFFBQUksR0FBRztBQUFFLFlBQU0sSUFBSSxFQUFFLEVBQUUsRUFBRSxHQUFHLEVBQUUsQ0FBQyxHQUFHLEtBQUssRUFBRSxLQUFLLEtBQUssSUFBSSxFQUFFLElBQUksRUFBRSxJQUFJLE9BQU8sS0FBSyxJQUFJLEVBQUUsSUFBSSxFQUFFLElBQUksS0FBSyxLQUFLLEVBQUUsS0FBSyxLQUFLLElBQUksRUFBRSxJQUFJLEVBQUUsSUFBSSxNQUFNLEtBQUssRUFBRSxFQUFFLElBQUksRUFBRTtBQUFHLFFBQUUsSUFBSSxRQUFRLElBQUksS0FBSyxNQUFNLElBQUksR0FBRyxHQUFHLEdBQUcsTUFBTSxDQUFDLE1BQU0sS0FBSyxJQUFJLENBQUM7QUFBRyxRQUFFLElBQUksT0FBTyxFQUFFLEdBQUcsSUFBSSxNQUFNLEVBQUUsR0FBRyxHQUFHLEtBQUssR0FBRyxNQUFNLEdBQUc7QUFBRyxRQUFFLE1BQU0sRUFBRSxHQUFHLEdBQUcsRUFBRSxHQUFHLE1BQU0sSUFBSTtBQUFBLElBQUc7QUFBRSxNQUFFLEtBQUssS0FBSyxLQUFLLE9BQU8sS0FBSyxDQUFDLEdBQUcsS0FBSyxHQUFHLEdBQUcsT0FBTyxPQUFPLEtBQUssSUFBSSxFQUFFLElBQUksQ0FBQyxDQUFDO0FBQUEsRUFBRztBQUFBLEVBQzlaLE1BQU0sR0FBRyxHQUFHO0FBQUUsVUFBTUMsS0FBSSxFQUFFLE9BQU8sU0FBUyxDQUFDO0FBQUcsSUFBQUEsR0FBRSxRQUFRLENBQUMsR0FBRyxNQUFNLEVBQUUsS0FBSyxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxNQUFNLENBQUMsR0FBRyxLQUFLLEdBQUcsR0FBRyxPQUFPLE9BQU8sS0FBSyxJQUFJLEVBQUUsSUFBSSxNQUFNLElBQUksR0FBRyxDQUFDLENBQUM7QUFBRyxVQUFNLE1BQU0sRUFBRSxLQUFLLElBQUksRUFBRSxJQUFJLEVBQUU7QUFBTyxRQUFJLE9BQU9BLEdBQUUsUUFBUTtBQUFFLFlBQU0sTUFBTUEsR0FBRSxJQUFJLEtBQUssQ0FBQyxDQUFDO0FBQUcsVUFBSSxLQUFLLE1BQU0sQ0FBQyxFQUFFLFFBQVEsQ0FBQyxHQUFHLE1BQU07QUFBRSxjQUFNLElBQUksT0FBTyxJQUFJLElBQUksUUFBUSxJQUFJO0FBQUcsWUFBSSxLQUFLLEVBQUc7QUFBUSxjQUFNLElBQUlBLEdBQUUsQ0FBQyxFQUFFLElBQUksQ0FBQyxHQUFHLE1BQU0sSUFBSSxJQUFJLENBQUMsR0FBRyxHQUFHLENBQUMsQ0FBQztBQUFHLFVBQUUsS0FBSyxLQUFLLEdBQUcsT0FBTyxDQUFDLEdBQUcsTUFBTSxHQUFHLEdBQUcsR0FBRztBQUFHLFlBQUksS0FBSyxHQUFHO0FBQUUsWUFBRSxJQUFJLFFBQVEsR0FBR0EsR0FBRSxDQUFDLEdBQUcsR0FBRyxHQUFHLEdBQUcsS0FBSyxDQUFDLEdBQUcsTUFBTSxJQUFJLEdBQUcsR0FBRztBQUFHLFlBQUUsSUFBSUEsR0FBRSxDQUFDLEVBQUUsQ0FBQyxHQUFHQSxHQUFFLENBQUMsRUFBRSxDQUFDLElBQUksTUFBTUEsR0FBRSxDQUFDLEVBQUUsQ0FBQyxHQUFHLElBQUksTUFBTSxJQUFJLENBQUMsR0FBRyxJQUFJLFNBQVMsRUFBRTtBQUFBLFFBQUc7QUFBQSxNQUFFLENBQUM7QUFBRyxRQUFFLElBQUksUUFBUSxHQUFHLEtBQUssR0FBRyxLQUFLLElBQUksRUFBRSxDQUFDLElBQUksS0FBSyxHQUFHLE9BQU8sUUFBUSxNQUFNLElBQUksR0FBRyxDQUFDLEdBQUcsQ0FBQyxHQUFHLE1BQU0sSUFBSSxHQUFHLEdBQUc7QUFBRyxRQUFFLElBQUksSUFBSSxDQUFDLEdBQUcsSUFBSSxDQUFDLElBQUksS0FBSyxJQUFJLENBQUMsR0FBRyxJQUFJLE1BQU0sQ0FBQyxHQUFHLE1BQU07QUFBQSxJQUFHO0FBQUEsRUFBRTtBQUFBLEVBQ3h2QixNQUFNLEdBQUcsR0FBRztBQUFFLFVBQU0sSUFBSSxFQUFFLE9BQU87QUFBTSxRQUFJLENBQUMsRUFBRztBQUFRLFVBQU0sSUFBSSxDQUFDLFdBQVcsV0FBVyxXQUFXLFdBQVcsU0FBUyxHQUFHLElBQUksRUFBRSxNQUFNLElBQUksT0FBTyxFQUFFLElBQUksRUFBRSxVQUFVLEdBQUcsR0FBRyxJQUFJLE9BQU8sR0FBRyxJQUFJLEtBQUssQ0FBQyxDQUFDLEVBQUUsSUFBSSxDQUFDLEdBQUcsTUFBTSxJQUFJLEdBQUcsT0FBTyxFQUFFLElBQUksQ0FBQyxDQUFDLEVBQUUsQ0FBQyxHQUFHLENBQUMsQ0FBQztBQUFHLE1BQUUsTUFBTSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsSUFBSSxNQUFNLEVBQUUsQ0FBQyxHQUFHLEtBQUssSUFBSTtBQUFHLE1BQUUsSUFBSSxRQUFRLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxJQUFJLE9BQU8sS0FBSyxJQUFJLEVBQUUsSUFBSSxHQUFHLEdBQUcsRUFBRSxDQUFDLEdBQUcsR0FBRyxRQUFRLE9BQU8sS0FBSyxJQUFJLEVBQUUsSUFBSSxHQUFHLEdBQUcsTUFBTSxNQUFNLENBQUM7QUFBQSxFQUFHO0FBQUEsRUFDcFosTUFBTSxHQUFHLEdBQUc7QUFBRSxVQUFNLElBQUksRUFBRSxPQUFPLFNBQVMsQ0FBQyxHQUFHLElBQUksRUFBRSxFQUFFLElBQUk7QUFBRyxRQUFJLEtBQUssRUFBRSxNQUFNO0FBQUUsUUFBRSxJQUFJLEVBQUUsQ0FBQyxJQUFJLE1BQU0sRUFBRSxDQUFDLElBQUksS0FBSyxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUM7QUFBRyxRQUFFLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLElBQUksTUFBTSxFQUFFLENBQUMsR0FBRyxFQUFFLFdBQVcsRUFBRSxJQUFJLEtBQUssSUFBSSxNQUFNO0FBQUEsSUFBRztBQUFFLFVBQU0sR0FBRyxFQUFFLEdBQUcsS0FBSyxLQUFLLElBQUksQ0FBQyxNQUFNLEtBQUssSUFBSSxDQUFDO0FBQUEsRUFBRztBQUFBLEVBQ2pQLE1BQU0sR0FBRyxHQUFHO0FBQ1YsVUFBTSxJQUFJLEVBQUUsT0FBTyxTQUFTLENBQUMsR0FBRyxJQUFJLENBQUMsV0FBVyxXQUFXLFdBQVcsV0FBVyxTQUFTLEdBQUdDLEtBQUk7QUFBSSxRQUFJLEVBQUUsT0FBUSxVQUFTLElBQUksR0FBRyxJQUFJQSxJQUFHLEtBQUs7QUFBRSxZQUFNLEtBQUssRUFBRSxJQUFJLFFBQVEsSUFBSUEsTUFBSyxHQUFHLElBQUksTUFBTSxHQUFHLENBQUMsR0FBRyxJQUFJLE1BQU0sR0FBRyxLQUFLLElBQUksR0FBRyxJQUFJLElBQUksQ0FBQyxHQUFHLElBQUksT0FBTyxHQUFHLE1BQU0sQ0FBQyxJQUFJLE9BQU8sR0FBRyxNQUFNLENBQUMsSUFBSSxNQUFNQyxLQUFJLEVBQUUsQ0FBQyxJQUFJLEtBQUssSUFBSSxJQUFJLENBQUMsSUFBSSxNQUFNQyxLQUFJLEVBQUUsQ0FBQyxJQUFJLEtBQUssSUFBSSxJQUFJLENBQUMsSUFBSSxNQUFNQyxLQUFJLEVBQUUsRUFBRUYsSUFBR0MsRUFBQyxJQUFJLE9BQU8sT0FBTyxLQUFLLElBQUksRUFBRSxJQUFJLElBQUksQ0FBQyxHQUFHLEtBQUssS0FBSyxJQUFJLEVBQUUsSUFBSSxNQUFNLENBQUMsSUFBSSxNQUFNLEtBQUssQ0FBQyxLQUFLLE1BQU0sRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLENBQUMsSUFBSSxLQUFLLElBQUksSUFBSSxDQUFDLElBQUksS0FBSyxLQUFLLEtBQUssSUFBSSxFQUFFLElBQUksTUFBTSxDQUFDLElBQUk7QUFBTSxRQUFFLElBQUksVUFBVUQsSUFBR0UsSUFBR0QsSUFBRyxJQUFJLElBQUksSUFBSSxDQUFDO0FBQUcsUUFBRSxJQUFJLFFBQVFELElBQUdFLElBQUdELElBQUcsSUFBSSxJQUFJLElBQUksR0FBRyxPQUFPLEVBQUUsSUFBSSxDQUFDLENBQUMsQ0FBQztBQUFBLElBQUc7QUFDM29CLGVBQVcsQ0FBQ0QsSUFBR0UsSUFBR0QsSUFBRyxDQUFDLEtBQUssRUFBRSxPQUFPLFVBQVUsQ0FBQyxFQUFHLEdBQUUsSUFBSSxRQUFRRCxJQUFHRSxLQUFJLE1BQU1ELElBQUcsQ0FBQyxFQUFFLElBQUksS0FBSyxHQUFHLEdBQUcsSUFBSTtBQUFHLFVBQU0sSUFBSSxFQUFFLE9BQU8sS0FBSyxJQUFJLEdBQUcsSUFBSSxLQUFLLE1BQU0sRUFBRSxPQUFPLEdBQUcsQ0FBQyxJQUFJLEdBQUcsSUFBSSxNQUFNLElBQUksTUFBTSxJQUFJLEVBQUUsRUFBRSxHQUFHLENBQUM7QUFBRyxhQUFTLElBQUksR0FBRyxJQUFJLEdBQUcsSUFBSyxHQUFFLElBQUksVUFBVSxHQUFHLElBQUksSUFBSSxNQUFNLEdBQUcsR0FBRyxNQUFNLEtBQUssSUFBSSxJQUFJLENBQUMsSUFBSSxNQUFNLEdBQUcsR0FBRztBQUFHLE1BQUUsSUFBSSxRQUFRLEdBQUcsS0FBSyxJQUFJLEtBQUssTUFBTSxHQUFHLEdBQUcsTUFBTSxLQUFLLEtBQUssSUFBSSxLQUFLLENBQUMsSUFBSSxNQUFNLEdBQUcsS0FBSyxHQUFHO0FBQ2xaLFFBQUksRUFBRSxNQUFNO0FBQUUsUUFBRSxJQUFJLE1BQU0sR0FBSyxPQUFPLGtCQUFrQjtBQUFHLFFBQUUsSUFBSSxHQUFHLElBQUksTUFBTSxHQUFHLGlCQUFpQixNQUFNO0FBQUEsSUFBRztBQUFFLFVBQU0sR0FBRyxFQUFFLEdBQUcsTUFBTSxLQUFLLEVBQUU7QUFBQSxFQUFHO0FBQUEsRUFDN0ksT0FBTyxHQUFHLEdBQUc7QUFDWCxVQUFNLE9BQU8sS0FBSyxJQUFJLEVBQUUsT0FBTyxFQUFFLE9BQU8sR0FBRyxJQUFJLEtBQUssTUFBTSxJQUFJLElBQUksR0FBRyxJQUFLLElBQUksT0FBUSxNQUFNLE9BQU8sS0FBSyxHQUFHLElBQUksQ0FBQyxJQUFJLEtBQUssSUFBSSxDQUFDLEdBQUcsSUFBSSxJQUFJLFFBQVEsSUFBSSxNQUFNLE9BQU8sT0FBTyxLQUFLLEtBQU0sQ0FBQyxJQUFJLE9BQU8sTUFBTyxLQUFLLEVBQUUsSUFBSSxPQUFPLE9BQU87QUFBTSxRQUFJLEVBQUUsS0FBTSxHQUFFLElBQUksVUFBVSxNQUFNLElBQUksS0FBSyxJQUFJLEtBQUssSUFBSSxJQUFJLEVBQUUsQ0FBQyxJQUFJLEtBQUssR0FBRyxHQUFHLEtBQUssR0FBRyxPQUFPLE9BQU8sR0FBRyxNQUFNLENBQUMsSUFBSSxPQUFPLEdBQUcsTUFBTSxDQUFDLEdBQUcsS0FBSztBQUNqWCxVQUFNSCxLQUFJLEVBQUUsT0FBTyxPQUFPLENBQUMsR0FBRyxJQUFJLE1BQU0sS0FBSyxPQUFPLElBQUk7QUFBRyxhQUFTLElBQUksR0FBRyxJQUFJQSxHQUFFLFFBQVEsSUFBSyxLQUFJLElBQUksTUFBTSxFQUFHLEdBQUUsSUFBSSxRQUFRQSxHQUFFLENBQUMsRUFBRSxDQUFDLEdBQUdBLEdBQUUsQ0FBQyxFQUFFLENBQUMsSUFBSSxNQUFNQSxHQUFFLENBQUMsRUFBRSxDQUFDLEdBQUcsR0FBRyxLQUFLLEdBQUcsQ0FBQyxNQUFNLE1BQU0sSUFBSSxHQUFHLENBQUMsTUFBTSxLQUFLLElBQUksQ0FBQztBQUFHLFFBQUlBLEdBQUUsVUFBVSxFQUFFLE1BQU07QUFBRSxZQUFNLElBQUksTUFBTUEsSUFBRyxPQUFPLElBQUksSUFBSTtBQUFHLFFBQUUsSUFBSSxVQUFVLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxJQUFJLE9BQU8sS0FBSyxJQUFJLEtBQUssSUFBSSxFQUFFLElBQUksQ0FBQyxDQUFDLElBQUksTUFBTSxFQUFFLENBQUMsR0FBRyxHQUFHLEtBQUssR0FBRyxLQUFLLENBQUMsS0FBSyxNQUFNLEdBQUcsQ0FBQztBQUFHLFFBQUUsSUFBSSxFQUFFLENBQUMsSUFBSSxLQUFLLEVBQUUsQ0FBQyxJQUFJLE1BQU0sRUFBRSxDQUFDLEdBQUcsYUFBYSxJQUFJLEtBQUssUUFBUSxDQUFDLENBQUMsU0FBUztBQUFHLFFBQUUsSUFBSSxLQUFLLE9BQU8sS0FBSyxNQUFNLFdBQVcsQ0FBQyxjQUFjLE1BQU07QUFBQSxJQUFHO0FBQUEsRUFBRTtBQUFBLEVBQ3ZoQixNQUFNLEdBQUcsR0FBRztBQUFFLFVBQU0sSUFBSSxFQUFFLE9BQU87QUFBTyxRQUFJLENBQUMsRUFBRztBQUFRLFVBQU0sQ0FBQyxHQUFHLENBQUMsSUFBSSxHQUFHLE1BQU0sQ0FBQyxNQUFNLENBQUMsSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxDQUFDLEdBQUcsSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxDQUFDLElBQUksT0FBTyxLQUFLLElBQUksSUFBSSxLQUFLLEVBQUUsR0FBRyxJQUFJLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxHQUFHLENBQUMsQ0FBQyxHQUFHQSxLQUFJLEVBQUU7QUFBSyxJQUFBQSxHQUFFLE9BQU9BLEdBQUUsS0FBSyxPQUFPLENBQUMsTUFBTSxFQUFFLElBQUksRUFBRSxJQUFJLEdBQUc7QUFDMU8sZUFBVyxLQUFLQSxHQUFFLE1BQU07QUFBRSxZQUFNLEtBQUssRUFBRSxJQUFJLEVBQUUsS0FBSztBQUFLLFVBQUksSUFBSSxFQUFHO0FBQVUsVUFBSSxJQUFJLEdBQUc7QUFBRSxjQUFNLElBQUksSUFBSSxDQUFDO0FBQUcsVUFBRSxJQUFJLFdBQVcsR0FBRyxHQUFHLEdBQUcsTUFBTSxLQUFLLElBQUksRUFBRSxJQUFJLElBQUksRUFBRSxDQUFDLElBQUksTUFBTSxLQUFLLEtBQUs7QUFBRyxVQUFFLElBQUksVUFBVSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsSUFBSSxNQUFNLEVBQUUsQ0FBQyxHQUFHLEdBQUcsTUFBTSxHQUFHLEtBQUssS0FBSztBQUFBLE1BQUcsT0FBTztBQUFFLGNBQU0sSUFBSSxPQUFPLElBQUksS0FBSyxHQUFHLEdBQUcsSUFBSSxJQUFJLENBQUM7QUFBRyxZQUFJLEVBQUUsSUFBSyxHQUFFLElBQUksVUFBVSxFQUFFLENBQUMsSUFBSSxNQUFNLElBQUksR0FBSyxFQUFFLENBQUMsSUFBSSxNQUFNLE1BQU0sSUFBSSxNQUFNLElBQUksR0FBRyxFQUFFLENBQUMsSUFBSSxNQUFNLElBQUksS0FBSyxJQUFJLEdBQUcsSUFBSSxHQUFHLEdBQUcsS0FBSyxDQUFDLE1BQU0sTUFBTSxJQUFJLENBQUM7QUFBQSxZQUFRLEdBQUUsSUFBSSxVQUFVLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxJQUFJLE1BQU0sUUFBUSxDQUFDLElBQUksTUFBTSxFQUFFLENBQUMsR0FBRyxHQUFHLEVBQUUsSUFBSSxLQUFLLEdBQUcsS0FBSyxDQUFDLEdBQUcsTUFBTSxJQUFJLEdBQUcsSUFBSTtBQUFBLE1BQUc7QUFBQSxJQUFFO0FBQ3RqQixRQUFJLEVBQUUsTUFBTTtBQUFFLFVBQUlBLEdBQUUsVUFBVyxHQUFFLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLElBQUksS0FBSyxFQUFFLENBQUMsR0FBR0EsR0FBRSxVQUFVLENBQUMsR0FBR0EsR0FBRSxVQUFVLENBQUMsQ0FBQztBQUFBLGVBQVlBLEdBQUUsS0FBTSxHQUFFLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLElBQUksS0FBSyxFQUFFLENBQUMsR0FBRyxHQUFHQSxHQUFFLElBQUksVUFBVUEsR0FBRSxHQUFHLFlBQVksTUFBTTtBQUFHLFVBQUlBLEdBQUUsS0FBTSxHQUFFLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLElBQUksTUFBTSxFQUFFLENBQUMsR0FBRyxHQUFHQSxHQUFFLElBQUksT0FBTztBQUFBLElBQUc7QUFBRSxVQUFNLE9BQU8sSUFBSSxNQUFNLE9BQU8sS0FBSyxJQUFJLEVBQUUsSUFBSSxHQUFHLENBQUM7QUFBRyxRQUFJLENBQUNBLEdBQUUsS0FBSyxPQUFRLEdBQUUsSUFBSSxXQUFXLEdBQUcsTUFBTSxHQUFHLE1BQU0sS0FBSyxJQUFJLEVBQUUsSUFBSSxHQUFHLElBQUksTUFBTSxLQUFLLEtBQUs7QUFDM1ksVUFBTSxJQUFJLEVBQUUsSUFBSUEsR0FBRTtBQUFPLFFBQUksS0FBSyxLQUFLLElBQUksS0FBSztBQUFFLFlBQU0sSUFBSSxJQUFJLE9BQU8sSUFBSSxJQUFJLE9BQU8sT0FBTyxJQUFJLE9BQU8sTUFBTSxLQUFLLElBQUksUUFBUTtBQUFNLFFBQUUsSUFBSSxRQUFRLElBQU0sS0FBSyxNQUFNLEdBQUcsS0FBSyxNQUFNLENBQUMsS0FBSyxLQUFLLENBQUMsR0FBRyxDQUFDLEdBQUcsTUFBTSxJQUFJLEdBQUcsTUFBTSxDQUFDO0FBQUcsUUFBRSxLQUFLLElBQU0sS0FBSyxNQUFNLEtBQUssQ0FBQyxNQUFNLEtBQUssQ0FBQyxHQUFHLE9BQU8sQ0FBQztBQUFBLElBQUc7QUFBQSxFQUFFO0FBQUEsRUFDeFIsT0FBTyxHQUFHLEdBQUc7QUFBRSxVQUFNLElBQUksRUFBRSxPQUFPLFFBQVEsQ0FBQyxHQUFHLElBQUksRUFBRSxLQUFLLElBQUksRUFBRSxJQUFJLEVBQUU7QUFBTyxRQUFJLENBQUMsS0FBSyxDQUFDLEVBQUUsT0FBUTtBQUFRLFFBQUksT0FBTyxDQUFDLEVBQUUsSUFBSSxDQUFDLEdBQUcsRUFBRSxJQUFJLENBQUMsSUFBSSxLQUFLLEVBQUUsSUFBSSxDQUFDLENBQUM7QUFBRyxNQUFFLEtBQUssUUFBUSxDQUFDLEdBQUcsTUFBTTtBQUFFLFlBQU0sS0FBSyxFQUFFLElBQUksRUFBRSxNQUFNLEdBQUcsSUFBSSxPQUFPLElBQUksSUFBSSxRQUFRLElBQUk7QUFBRyxVQUFJLEtBQUssRUFBRztBQUFRLFlBQU1DLEtBQUk7QUFBRyxlQUFTLElBQUksR0FBRyxJQUFJQSxLQUFJLEdBQUcsS0FBSztBQUFFLGNBQU0sS0FBSyxJQUFJLE9BQU9BLElBQUcsSUFBSSxJQUFJO0FBQU0sY0FBTSxJQUFJLENBQUMsTUFBTSxDQUFDLElBQUksS0FBSyxDQUFDLEdBQUcsR0FBRyxDQUFDLEdBQUcsQ0FBQyxHQUFHLEtBQUssSUFBSSxJQUFJLEtBQUssQ0FBQyxHQUFHLEdBQUcsQ0FBQyxJQUFJLE1BQU0sQ0FBQyxHQUFHLENBQUMsSUFBSSxLQUFLLElBQUksSUFBSSxLQUFLLEVBQUUsSUFBSSxLQUFLLElBQUksS0FBSyxDQUFDLEdBQUcsR0FBRyxDQUFDLEdBQUcsQ0FBQyxDQUFDO0FBQUcsVUFBRSxLQUFLLEVBQUUsSUFBSSxJQUFJLEdBQUcsRUFBRSxJQUFJLElBQUksR0FBRyxPQUFPLENBQUMsR0FBRyxNQUFNLEdBQUcsR0FBRyxHQUFHO0FBQUEsTUFBRztBQUFFLFVBQUksS0FBSyxHQUFHO0FBQUUsVUFBRSxJQUFJLEdBQUcsQ0FBQyxHQUFHLEdBQUcsQ0FBQyxJQUFJLE1BQU0sR0FBRyxDQUFDLEdBQUcsSUFBSSxHQUFHLE1BQU0sRUFBRSxLQUFLLFNBQVMsSUFBSSxNQUFNRixNQUFLLElBQUk7QUFBRyxVQUFFLElBQUksR0FBRyxDQUFDLEdBQUcsR0FBRyxDQUFDLElBQUksTUFBTSxHQUFHLENBQUMsR0FBRyxFQUFFLE1BQU0sQ0FBQyxHQUFHLE1BQU0sRUFBRSxLQUFLLFNBQVMsSUFBSSxTQUFTLEVBQUU7QUFBQSxNQUFHO0FBQUUsYUFBTyxDQUFDLEdBQUcsQ0FBQyxHQUFHLEdBQUcsQ0FBQyxJQUFJLE1BQU0sR0FBRyxDQUFDLENBQUM7QUFBQSxJQUFHLENBQUM7QUFBQSxFQUFHO0FBQUEsRUFDOXdCLE1BQU0sR0FBRyxHQUFHSCxJQUFHO0FBQUUsU0FBSyxHQUFHLE1BQU0sRUFBRSxFQUFFLE1BQU0sSUFBSSxHQUFHLE1BQU0sRUFBRSxHQUFHLEdBQUc7QUFBRyxVQUFNSyxLQUFJLENBQUMsZ0JBQWdCLFVBQVUsYUFBYSxhQUFhLEdBQUcsSUFBSSxDQUFDLFdBQVcsV0FBVyxXQUFXLFNBQVM7QUFBRyxLQUFDLEVBQUUsT0FBTyxRQUFRLENBQUMsR0FBRyxRQUFRLENBQUMsQ0FBQyxHQUFHLEdBQUcsR0FBRyxDQUFDLEdBQUcsTUFBTTtBQUFFLFFBQUUsTUFBTSxHQUFHLEdBQUcsR0FBRyxJQUFJO0FBQUcsWUFBTSxJQUFJLEVBQUUsSUFBSSxHQUFHLEdBQUcsQ0FBQyxHQUFHLElBQUksRUFBRSxHQUFHLENBQUMsR0FBRyxJQUFJLE1BQU0sS0FBSyxFQUFFLElBQUksRUFBRSxTQUFTO0FBQUcsWUFBTUwsSUFBRyxFQUFFLEdBQUcsRUFBRSxDQUFDLEdBQUcsR0FBRyxFQUFFLENBQUMsS0FBSyxLQUFLLEVBQUUsT0FBTyxLQUFLLElBQUksS0FBSyxJQUFJLEVBQUUsSUFBSSxDQUFDLENBQUMsSUFBSSxPQUFPLElBQUksR0FBRyxFQUFFLENBQUMsR0FBRyxLQUFLLElBQUksTUFBTSxJQUFJLEtBQUssSUFBSSxFQUFFLElBQUksTUFBTSxDQUFDLElBQUksS0FBSyxHQUFHLEVBQUUsSUFBSSxJQUFJLEtBQUssR0FBRyxHQUFHLEdBQUcsT0FBTyxHQUFHLE9BQU8sT0FBTyxFQUFFLENBQUMsQ0FBQyxHQUFHLE1BQU0sQ0FBQyxLQUFLLElBQUksRUFBRSxJQUFJLE1BQU0sSUFBSSxDQUFDLEdBQUcsR0FBRyxHQUFHLE1BQU0sTUFBTSxLQUFLLEtBQUssQ0FBQyxFQUFFLE9BQU8sQ0FBQyxDQUFDLE1BQU0sS0FBSyxJQUFJLEdBQUcsQ0FBQyxLQUFLLEtBQUssSUFBSSxDQUFDLElBQUksQ0FBQyxDQUFDLE9BQU8sUUFBUSxNQUFNLEtBQUssSUFBSSxFQUFFLElBQUksSUFBSSxDQUFDLEdBQUcsR0FBRyxHQUFHLENBQUMsTUFBTSxRQUFRLE1BQU0sS0FBSyxJQUFJLEVBQUUsSUFBSSxJQUFJLENBQUMsR0FBRyxHQUFHLENBQUMsR0FBRyxRQUFRLEtBQUssQ0FBQztBQUFHLFVBQUksRUFBRSxLQUFNLEdBQUUsSUFBSSxHQUFHLElBQUksTUFBTSxHQUFHSyxHQUFFLENBQUMsR0FBRyxJQUFLLEVBQUUsT0FBTyxTQUFTLFFBQVMsRUFBRTtBQUFBLElBQUcsQ0FBQztBQUFBLEVBQUc7QUFBQSxFQUNsMUIsS0FBSyxHQUFHLEdBQUc7QUFBRSxVQUFNLElBQUksRUFBRSxPQUFPO0FBQU8sUUFBSSxHQUFHO0FBQUUsWUFBTSxJQUFJLEVBQUUsSUFBSTtBQUFLLGlCQUFXLEtBQUssQ0FBQyxHQUFHLEtBQUssRUFBRSxHQUFHO0FBQUUsY0FBTSxJQUFJLElBQUksR0FBRyxJQUFJLEVBQUUsR0FBRyxFQUFFLENBQUMsQ0FBQztBQUFHLFlBQUksSUFBSSxLQUFLO0FBQUUsZ0JBQU0sSUFBSSxFQUFFLElBQUksRUFBRSxDQUFDLElBQUksS0FBSyxJQUFJLENBQUMsSUFBSSxLQUFLLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxJQUFJLEtBQUssSUFBSSxDQUFDLElBQUksR0FBRztBQUFHLGlCQUFPLEVBQUUsR0FBRyxHQUFHLEdBQUcsR0FBRztBQUFBLFFBQUc7QUFBQSxNQUFFO0FBQUUsUUFBRSxLQUFLLEdBQUcsR0FBRyxLQUFLLENBQUMsR0FBRyxNQUFNLEdBQUcsR0FBRyxHQUFHO0FBQUEsSUFBRztBQUFFLGFBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLO0FBQUUsWUFBTSxLQUFLLEVBQUUsSUFBSSxPQUFPLElBQUksS0FBSyxHQUFHLElBQUksSUFBSSxJQUFNLE1BQU0sQ0FBQyxHQUFHLElBQUksT0FBTyxLQUFLLElBQUksSUFBSSxJQUFJLEVBQUUsSUFBSSxHQUFHLElBQUksTUFBTSxJQUFJO0FBQUssUUFBRSxJQUFJLFFBQVEsR0FBRyxJQUFJLE1BQU0sR0FBRyxHQUFHLEtBQUssS0FBSyxJQUFJLEVBQUUsSUFBSSxJQUFJLENBQUMsSUFBSSxNQUFNLE9BQU8sT0FBTyxHQUFHLE1BQU0sQ0FBQyxJQUFJLE9BQU8sR0FBRyxLQUFLLENBQUMsR0FBRyxDQUFDLE1BQU0sS0FBSyxJQUFJLENBQUM7QUFBRyxRQUFFLEtBQUssR0FBRyxJQUFJLEtBQUssR0FBRyxLQUFLLENBQUMsR0FBRyxNQUFNLElBQUksR0FBRyxNQUFNLE9BQU8sR0FBRyxNQUFNLENBQUMsSUFBSSxPQUFPLEdBQUcsS0FBSyxDQUFDLENBQUM7QUFBQSxJQUFHO0FBQ3hwQixhQUFTLElBQUksR0FBRyxJQUFJLEdBQUcsS0FBSztBQUFFLFlBQU0sS0FBSyxFQUFFLElBQUksT0FBTyxJQUFJLEtBQUssR0FBRyxJQUFJLElBQUksS0FBSyxNQUFNLENBQUMsR0FBRyxJQUFJLEVBQUUsS0FBSyxDQUFDO0FBQUcsUUFBRSxLQUFLLEVBQUUsQ0FBQyxLQUFLLElBQUksSUFBSSxPQUFPLFFBQVEsRUFBRSxDQUFDLElBQUksTUFBTSxDQUFDLEdBQUcsTUFBTSxJQUFJLElBQUksQ0FBQyxHQUFHLEtBQUssR0FBRyxJQUFJLENBQUMsR0FBRyxLQUFLLEdBQUcsR0FBRyxNQUFNLE9BQU8sR0FBRyxNQUFNLENBQUMsSUFBSSxPQUFPLEdBQUcsTUFBTSxDQUFDLENBQUM7QUFBQSxJQUFHO0FBQUUsUUFBSSxFQUFFLE1BQU0sS0FBSztBQUFFLFFBQUUsSUFBSSxJQUFNLEtBQUssT0FBTyxFQUFFLEdBQUcsS0FBSyxDQUFDO0FBQUcsUUFBRSxJQUFJLElBQU0sR0FBSyxPQUFPLG1CQUFtQixLQUFLO0FBQUEsSUFBRztBQUFBLEVBQUU7QUFBQSxFQUM5VyxLQUFLLEdBQUcsR0FBRztBQUNULFVBQU1ELEtBQUksRUFBRTtBQUFNLGFBQVMsSUFBSSxHQUFHLElBQUlBLEdBQUUsUUFBUSxJQUFLLEtBQUksSUFBSSxNQUFNLEdBQUc7QUFBRSxZQUFNLElBQUlBLEdBQUUsSUFBSSxDQUFDLEdBQUcsSUFBSUEsR0FBRSxDQUFDLEdBQUcsSUFBSSxLQUFLLE1BQU0sRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLENBQUM7QUFBRyxVQUFJLElBQUksRUFBRyxHQUFFLElBQUksU0FBUyxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsS0FBSyxHQUFHLE9BQU8sRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLEtBQUssR0FBRyxHQUFHLENBQUMsS0FBSyxNQUFNLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxDQUFDLEdBQUcsR0FBRyxDQUFDLElBQUksTUFBTSxNQUFNLEdBQUcsR0FBRyxHQUFHO0FBQUEsSUFBRztBQUMvUixhQUFTLElBQUksR0FBRyxJQUFJQSxHQUFFLFFBQVEsS0FBSyxHQUFHO0FBQUUsWUFBTSxJQUFJQSxHQUFFLENBQUMsR0FBRyxJQUFJQSxHQUFFLElBQUksQ0FBQyxHQUFHLEtBQUssRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLEdBQUcsS0FBSyxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsR0FBRyxJQUFJLEtBQUssTUFBTSxJQUFJLEVBQUUsS0FBSyxHQUFHLElBQUssSUFBSSxJQUFLLElBQUksSUFBSSxJQUFJLElBQUksSUFBSyxJQUFJLE9BQVEsS0FBSyxJQUFJLE9BQU8sT0FBTyxJQUFJLEtBQUssSUFBSSxFQUFFLENBQUMsSUFBSyxLQUFLLElBQUssT0FBTyxHQUFHLElBQUksRUFBRSxDQUFDLElBQUssS0FBSyxJQUFLLE9BQU8sR0FBRyxJQUFJLFFBQVEsT0FBTyxFQUFFLElBQUksRUFBRSxDQUFDLEtBQUssR0FBRyxDQUFDO0FBQUcsVUFBSSxLQUFLLElBQUksQ0FBQyxJQUFJLE9BQU8sSUFBSSxRQUFRLElBQUksSUFBSztBQUFVLFlBQU0sT0FBTyxLQUFLLE1BQU0sSUFBSSxDQUFDLElBQUksR0FBRyxJQUFJLENBQUMsQ0FBQyxNQUFNLE1BQU0sR0FBRyxHQUFHLENBQUMsS0FBSyxNQUFNLEdBQUcsR0FBRyxDQUFDLE1BQU0sTUFBTSxJQUFJLEdBQUcsQ0FBQyxNQUFNLEtBQUssR0FBRyxDQUFDLEVBQUUsS0FBSyxNQUFNLElBQUksQ0FBQyxDQUFDO0FBQUcsUUFBRSxNQUFNLEdBQUcsR0FBRyxHQUFHLE9BQU8sR0FBRyxHQUFHO0FBQUcsVUFBSSxTQUFTLEtBQUssU0FBUyxFQUFHLEdBQUUsSUFBSSxTQUFTLEdBQUcsR0FBRyxHQUFHLEdBQUcsSUFBSSxHQUFHLElBQUksT0FBTyxJQUFJLE9BQU8sQ0FBQztBQUFBLGVBQVksU0FBUyxFQUFHLEdBQUUsSUFBSSxRQUFRLEdBQUcsR0FBRyxHQUFHLEdBQUcsSUFBSSxHQUFHLElBQUksT0FBTyxJQUFJLE9BQU8sR0FBRyxDQUFDO0FBQUEsZUFBWSxTQUFTLEVBQUcsR0FBRSxJQUFJLFFBQVEsR0FBRyxHQUFHLEdBQUcsR0FBRyxJQUFJLEtBQUssR0FBRyxPQUFPLEdBQUcsQ0FBQyxLQUFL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LE1BQU0sQ0FBQyxHQUFHLEVBQUUsQ0FBQyxDQUFDLEVBQUUsSUFBSSxDQUFDLE1BQU0sSUFBSSxFQUFFLFdBQVcsQ0FBQyxHQUFHLENBQUMsQ0FBQyxFQUFFLEtBQUssRUFBRSxJQUFJLEVBQUUsQ0FBQyxFQUFFLFlBQVk7QUFBRztBQUNuTCxTQUFTLFNBQVMsTUFBTTtBQUM3QixRQUFNLFFBQVEsS0FBSyxNQUFNLElBQUksRUFBRSxJQUFJLElBQUksR0FBRyxNQUFNLG9CQUFJLElBQUksR0FBRyxNQUFNLENBQUM7QUFBRyxNQUFJUyxNQUFLO0FBQzlFLGFBQVcsS0FBSyxPQUFPO0FBQ3JCLFFBQUksQ0FBQyxHQUFHO0FBQUUsVUFBSSxLQUFLLENBQUMsQ0FBQztBQUFHO0FBQUEsSUFBVTtBQUFFLFFBQUksRUFBRSxPQUFPLFNBQVM7QUFBRSxNQUFBQSxNQUFLLFNBQVMsRUFBRSxLQUFLLEVBQUUsS0FBSztBQUFHLFVBQUksS0FBSyxFQUFFLE1BQU0sSUFBSUEsS0FBSSxDQUFDLEVBQUUsQ0FBQztBQUFHO0FBQUEsSUFBVTtBQUNySSxRQUFJLEVBQUUsTUFBTyxLQUFJLElBQUksRUFBRSxPQUFPQSxHQUFFO0FBQUcsUUFBSSxLQUFLLEVBQUUsTUFBTSxJQUFJQSxLQUFJLENBQUMsRUFBRSxDQUFDO0FBQ2hFLFVBQU0sSUFBSSxTQUFTLEVBQUUsS0FBSyxFQUFFLEtBQUs7QUFBRyxJQUFBQSxPQUFNLEVBQUUsTUFBTSxPQUFPLEVBQUUsT0FBTyxTQUFTLElBQUksRUFBRSxPQUFPLFNBQVMsSUFBSSxJQUFJLEVBQUUsT0FBTyxTQUFTLElBQUksRUFBRSxPQUFPLFVBQVUsTUFBTSxFQUFFLEdBQUcsR0FBRyxVQUFVLEtBQUssSUFBSTtBQUFBLEVBQ3JMO0FBQ0EsUUFBTSxRQUFRLENBQUMsR0FBRyxNQUFNO0FBQ3RCLFFBQUksQ0FBQyxLQUFLLENBQUMsU0FBUyxPQUFPLFFBQVEsTUFBTSxFQUFFLFNBQVMsRUFBRSxFQUFFLEVBQUc7QUFBUSxVQUFNLElBQUksSUFBSSxDQUFDO0FBQ2xGLFFBQUksRUFBRSxPQUFPLE9BQVEsR0FBRSxPQUFPLElBQUksU0FBUyxFQUFFLEtBQUssRUFBRSxLQUFLLEdBQUcsQ0FBQztBQUFBLGFBQVksRUFBRSxPQUFPLFFBQVE7QUFBRSxRQUFFLE9BQU8sTUFBTSxFQUFFLEdBQUc7QUFBRyxVQUFJLENBQUMsRUFBRSxLQUFNLEdBQUUsTUFBTTtBQUFBLElBQXNCLFdBQ3JKLEVBQUUsRUFBRSxNQUFNLEtBQU0sR0FBRSxNQUFNLEVBQUUsS0FBSyxHQUFHLEVBQUUsRUFBRSwwQkFBMEI7QUFBQSxhQUNoRSxFQUFFLE9BQU8sUUFBUTtBQUFFLFFBQUUsT0FBTztBQUFVLFFBQUUsTUFBTTtBQUFBLElBQU0sT0FBTztBQUFFLFlBQU0sSUFBSSxPQUFPLEtBQUssRUFBRSxHQUFHLEdBQUcsT0FBTyxFQUFFLElBQUksUUFBUSxRQUFRLEVBQUUsRUFBRSxZQUFZO0FBQUcsVUFBSSxDQUFDLElBQUksSUFBSSxJQUFJLEVBQUcsR0FBRSxNQUFNLE9BQU8sR0FBRyxJQUFJLDJCQUFzQjtBQUFBLFdBQWtCO0FBQUUsVUFBRSxPQUFPLElBQUssSUFBSSxFQUFFLEVBQUUsS0FBSyxNQUFPLElBQUksUUFBUyxLQUFLLElBQUksSUFBSSxJQUFJLEdBQUcsQ0FBQztBQUFHLFVBQUUsTUFBTSxJQUFJLEVBQUUsRUFBRTtBQUFBLE1BQUc7QUFBQSxJQUFFO0FBQUEsRUFDdFUsQ0FBQztBQUNELFNBQU8sRUFBRSxPQUFPLEtBQUssS0FBSyxDQUFDLEdBQUcsR0FBRyxFQUFFLElBQUksQ0FBQyxDQUFDLEdBQUcsQ0FBQyxNQUFNLENBQUMsR0FBRyxJQUFJLEdBQUcsQ0FBQyxDQUFDLENBQUMsR0FBRyxNQUFNQSxJQUFHO0FBQy9FOzs7QUNwQkEsSUFBSSxJQUFJO0FBQ1IsZUFBc0IsS0FBSyxLQUFLO0FBQzlCLE1BQUksRUFBRyxRQUFPO0FBQUcsUUFBTSxJQUFJLE1BQU0sTUFBTSxHQUFHO0FBQUcsTUFBSSxDQUFDLEVBQUUsR0FBSSxPQUFNLElBQUksTUFBTSxTQUFTO0FBQUcsUUFBTSxDQUFDLE1BQU0sR0FBRyxJQUFJLEtBQUssTUFBTSxFQUFFLEtBQUssR0FBRyxNQUFNLElBQUksR0FBRyxTQUFTLEtBQUssTUFBTSxHQUFJLEdBQUcsSUFBSTtBQUN6SyxRQUFNLE9BQU8sS0FBSyxJQUFJLENBQUMsTUFBTTtBQUFFLFVBQU0sQ0FBQyxPQUFPLEdBQUdDLFFBQU8sSUFBSSxJQUFJLEVBQUUsTUFBTSxHQUFJO0FBQUcsV0FBTyxFQUFFLE9BQU8sR0FBRyxDQUFDLEdBQUcsQ0FBQyxFQUFFLElBQUksQ0FBQyxNQUFNLEVBQUUsUUFBUSxDQUFDLENBQUMsR0FBRyxPQUFBQSxRQUFPLE1BQU0sQ0FBQyxLQUFLO0FBQUEsRUFBRyxDQUFDLEdBQUdDLE1BQUssSUFBSSxhQUFhLE9BQU8sTUFBTTtBQUFHLGFBQVcsS0FBSyxLQUFNLFlBQVcsS0FBSyxFQUFFLEVBQUcsQ0FBQUEsSUFBRyxDQUFDO0FBQ2pQLFFBQU1DLE9BQU1ELElBQUcsSUFBSSxDQUFDLE1BQU0sS0FBSyxLQUFLLElBQUksS0FBSyxXQUFXLElBQUksRUFBRSxJQUFJLENBQUM7QUFBRyxhQUFXLEtBQUssS0FBTSxHQUFFLE1BQU0sS0FBSyxLQUFLLEVBQUUsRUFBRSxPQUFPLENBQUMsR0FBRyxNQUFNLElBQUlDLEtBQUksQ0FBQyxLQUFLLEdBQUcsQ0FBQyxDQUFDO0FBQ3RKLFNBQVEsSUFBSSxFQUFFLE1BQU0sUUFBUSxLQUFBQSxLQUFJO0FBQ2xDO0FBQ0EsSUFBTSxRQUFRLENBQUMsTUFBTSxFQUFFLFlBQVksRUFBRSxVQUFVLE1BQU0sRUFBRSxRQUFRLGdCQUFnQixHQUFHLEVBQUUsUUFBUSxRQUFRLEdBQUcsRUFBRSxLQUFLO0FBQ3ZHLFNBQVMsS0FBSyxHQUFHO0FBQUUsUUFBTSxJQUFJLE1BQU0sQ0FBQztBQUFHLE1BQUksQ0FBQyxLQUFLLENBQUMsRUFBRyxRQUFPO0FBQU0sUUFBTSxNQUFNLENBQUMsTUFBTSxFQUFFLEtBQUssS0FBSyxDQUFDLE1BQU0sRUFBRSxNQUFNLEVBQUUsS0FBSyxDQUFDLENBQUM7QUFBRyxTQUFPLElBQUksQ0FBQyxNQUFNLE1BQU0sQ0FBQyxLQUFLLElBQUksQ0FBQyxNQUFNLEVBQUUsV0FBVyxDQUFDLENBQUMsS0FBSyxJQUFJLENBQUMsTUFBTSxFQUFFLFNBQVMsQ0FBQyxDQUFDLEtBQUssSUFBSSxDQUFDLE1BQU0sRUFBRSxNQUFNLEdBQUcsRUFBRSxNQUFNLENBQUMsTUFBTSxFQUFFLFNBQVMsQ0FBQyxDQUFDLENBQUMsS0FBSztBQUFNO0FBQ3BSLFNBQVMsTUFBTSxHQUFHLElBQUksR0FBRztBQUM5QixRQUFNLE9BQU8sRUFBRSxLQUFLLE9BQU8sQ0FBQyxNQUFNLE1BQU0sQ0FBQyxFQUFFLElBQUksQ0FBQyxNQUFNO0FBQUUsUUFBSSxJQUFJO0FBQUcsZUFBVyxLQUFLLEVBQUUsRUFBRyxLQUFJLEVBQUUsRUFBRSxTQUFTLENBQUMsRUFBRyxNQUFLLEVBQUUsSUFBSSxDQUFDLEtBQUs7QUFBRyxXQUFPLENBQUMsS0FBSyxFQUFFLE1BQU0sRUFBRSxNQUFNLENBQUM7QUFBQSxFQUFHLENBQUMsRUFBRSxLQUFLLENBQUMsR0FBRyxNQUFNLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxDQUFDLEVBQUUsTUFBTSxHQUFHLEVBQUU7QUFDNU0sU0FBTyxLQUFLLElBQUksQ0FBQyxNQUFNLEVBQUUsQ0FBQyxDQUFDLEVBQUUsS0FBSyxDQUFDLEdBQUcsTUFBTSxFQUFFLE9BQU8sRUFBRSxJQUFJLEVBQUUsTUFBTSxHQUFHLENBQUM7QUFDekU7OztBQ1hPLFNBQVMsUUFBUTtBQUN0QixRQUFNLE9BQU8sQ0FBQyxHQUFHLE1BQU0sRUFBRSxHQUFHLE1BQU0sR0FBRyxNQUFNLE1BQU0sR0FBRyxNQUFNLEdBQUcsUUFBUSxHQUFHLE9BQU8sR0FBRyxLQUFLLE1BQU0sS0FBSyxHQUFHLElBQUksT0FBTyxRQUFRLEdBQUcsU0FBUyxDQUFDO0FBQ3JJLG1CQUFpQixlQUFlLENBQUMsTUFBTTtBQUNyQyxRQUFJLElBQUksTUFBTSxNQUFNO0FBQUUsWUFBTSxLQUFLLEVBQUUsVUFBVSxJQUFJLEdBQUcsS0FBSyxFQUFFLFVBQVUsSUFBSSxHQUFHLElBQUksS0FBSyxNQUFNLElBQUksRUFBRTtBQUFHLFVBQUksSUFBSSxHQUFHO0FBQUUsY0FBTSxJQUFJLEtBQUssTUFBTSxJQUFJLEVBQUU7QUFBRyxZQUFJLElBQUksUUFBUSxNQUFNO0FBQUUsY0FBSSxJQUFJLEtBQUssSUFBSSxJQUFJLElBQUksR0FBRztBQUFHLGNBQUksSUFBSSxLQUFLLEdBQUksS0FBSSxJQUFJLEtBQUssS0FBSztBQUFHLGNBQUksUUFBUTtBQUFHLGNBQUksSUFBSSxJQUFLLEtBQUk7QUFBQSxRQUFTO0FBQUUsWUFBSSxNQUFNO0FBQUcsWUFBSSxRQUFRO0FBQUEsTUFBRztBQUFBLElBQUU7QUFDclQsUUFBSSxJQUFJLEVBQUU7QUFBUyxRQUFJLElBQUksRUFBRTtBQUFBLEVBQy9CLEdBQUcsRUFBRSxTQUFTLEtBQUssQ0FBQztBQUNwQixtQkFBaUIsVUFBVSxNQUFNO0FBQUUsVUFBTSxJQUFJLE9BQU8sVUFBVSxJQUFJO0FBQUksUUFBSSxLQUFLLE9BQU87QUFBUyxRQUFJLFVBQVUsS0FBSyxJQUFJLENBQUM7QUFBRyxVQUFNLElBQUksS0FBSyxLQUFLLENBQUM7QUFBRyxRQUFJLEtBQUssSUFBSSxPQUFPLE1BQU0sSUFBSSxJQUFLLEtBQUk7QUFBUyxRQUFJLEVBQUcsS0FBSSxNQUFNO0FBQUEsRUFBRyxHQUFHLEVBQUUsU0FBUyxLQUFLLENBQUM7QUFDMU8sUUFBTSxNQUFNO0FBQUEsSUFDVjtBQUFBLElBQU0sS0FBSztBQUFBLElBQUcsT0FBTztBQUFBLElBQ3JCLE9BQU87QUFDTCxZQUFNLElBQUksSUFBSTtBQUFPLFVBQUksRUFBRyxLQUFJLFFBQVEsS0FBSyxJQUFJLEdBQUcsSUFBSSxDQUFDO0FBQ3pELFlBQU0sSUFBSSxDQUFDLEtBQUssT0FBTyxJQUFJLE9BQU8sSUFBSSxNQUFNLEVBQUUsR0FBRyxLQUFLLElBQUksR0FBRyxJQUFJLE9BQU8sSUFBSSxHQUFHLEdBQUcsS0FBSyxPQUFPLElBQUksU0FBUyxJQUFJLE1BQU0sRUFBRSxHQUFHLEtBQUssSUFBSSxHQUFHLElBQUksU0FBUyxJQUFJLElBQUksRUFBRSxDQUFDO0FBQUcsVUFBSSxPQUFPLElBQUksT0FBTyxJQUFJLFNBQVMsSUFBSSxRQUFRO0FBQ2hOLGFBQU8sS0FBSyxDQUFDO0FBQUcsVUFBSSxPQUFPLFNBQVMsRUFBRyxRQUFPLE1BQU07QUFDcEQsVUFBSSxDQUFDLEtBQUssRUFBRSxLQUFLLENBQUMsTUFBTSxJQUFJLENBQUMsR0FBRztBQUFFLGFBQUssS0FBSyxDQUFDO0FBQUcsWUFBSTtBQUFPLFlBQUksS0FBSyxTQUFTLElBQUssTUFBSyxNQUFNO0FBQUEsTUFBRztBQUNoRyxhQUFPLE9BQU8sT0FBTyxDQUFDLEdBQUcsTUFBTSxFQUFFLElBQUksQ0FBQyxHQUFHLE1BQU0sSUFBSSxFQUFFLENBQUMsSUFBSSxPQUFPLE1BQU0sR0FBRyxDQUFDLEdBQUcsR0FBRyxHQUFHLENBQUMsQ0FBQztBQUFBLElBQ3hGO0FBQUEsRUFDRjtBQUNBLFNBQU87QUFDVDtBQUVPLFNBQVMsUUFBUSxHQUFHLE1BQU0sS0FBSyxRQUFRO0FBQzVDLFFBQU0sSUFBSSxNQUFNLEtBQUssS0FBSyxLQUFLLEtBQUssSUFBSSxJQUFJLElBQUksSUFBSSxDQUFDLElBQUksS0FBSyxJQUFJLElBQUksS0FBSyxLQUFLLElBQUksQ0FBQyxHQUFHLE1BQU0sQ0FBQztBQUMvRixXQUFTLElBQUksR0FBRyxJQUFJLEdBQUcsS0FBSztBQUFFLFVBQU1DLFNBQVEsSUFBSSxJQUFJLEtBQUssS0FBSyxJQUFJLElBQUk7QUFBTSxRQUFJLEtBQUssQ0FBQ0EsU0FBUSxJQUFJLEtBQUssSUFBSSxHQUFHLE1BQU0sRUFBRSxJQUFJLEdBQUcsR0FBR0EsU0FBUSxJQUFJLEtBQUssSUFBSSxHQUFHLE9BQU8sRUFBRSxJQUFJLElBQUksR0FBRyxLQUFLLEtBQUssSUFBSSxHQUFHLE1BQU0sRUFBRSxJQUFJLEdBQUcsSUFBSSxHQUFHLElBQUksSUFBSSxPQUFPLElBQUksQ0FBQyxDQUFDO0FBQUEsRUFBRztBQUMzTyxTQUFPO0FBQ1Q7OztBQ3pCQSxJQUFNLFFBQVE7QUFDUCxJQUFNLFVBQVUsQ0FBQyxNQUFPLEtBQUssSUFBSSxJQUFJLE1BQU0sSUFBSSxJQUFJLEtBQUssS0FBSyxJQUFJLElBQUksQ0FBQyxJQUFJLFNBQVUsS0FBSyxJQUFJLEtBQU07QUFFMUcsU0FBUyxLQUFLLE1BQU0sT0FBTyxPQUFPLEtBQUs7QUFDckMsTUFBSSxTQUFTLFNBQVMsS0FBSyxVQUFVLEVBQUcsUUFBTyxFQUFFLE1BQU0sS0FBSyxPQUFPO0FBQ25FLFFBQU0sT0FBTyxLQUFLLENBQUMsRUFBRSxRQUFRQyxTQUFTLElBQUksSUFBSSxPQUFRO0FBQ3RELFdBQVMsSUFBSSxHQUFHLElBQUksTUFBTSxLQUFLO0FBQzdCLFVBQU0sS0FBS0EsU0FBUSxLQUFLO0FBQU0sUUFBSSxLQUFLLFVBQVUsS0FBSztBQUN0RCxlQUFXQyxNQUFLLE1BQU07QUFBRSxVQUFJQSxHQUFFLENBQUMsSUFBSSxHQUFJLE1BQUtBLEdBQUUsQ0FBQztBQUFHLFVBQUlBLEdBQUUsQ0FBQyxJQUFJLEdBQUksTUFBS0EsR0FBRSxDQUFDO0FBQUEsSUFBRztBQUM1RSxRQUFJLEtBQUssS0FBSyxLQUFNO0FBQ3BCLFVBQU1DLE1BQUssS0FBSyxJQUFJLEtBQUssS0FBSyxLQUFLLElBQUksQ0FBQyxHQUFHLElBQUksQ0FBQztBQUFHLGVBQVcsS0FBSyxLQUFNLEVBQUMsRUFBRSxDQUFDLElBQUlBLE1BQUssSUFBSSxHQUFHLEtBQUssQ0FBQztBQUNuRyxRQUFJLENBQUMsRUFBRSxVQUFVLENBQUMsRUFBRSxPQUFRO0FBQzVCLFdBQU8sRUFBRSxHQUFHLElBQUFBLEtBQUksR0FBRyxLQUFLLEdBQUcsUUFBUSxHQUFHLE9BQU8sR0FBRyxHQUFHLEdBQUcsS0FBSyxHQUFHLFFBQVEsR0FBRyxPQUFPLEdBQUcsRUFBRTtBQUFBLEVBQ3ZGO0FBQ0EsU0FBTyxFQUFFLE1BQU0sS0FBSyxPQUFPO0FBQzdCO0FBQ08sU0FBUyxNQUFNLE1BQU0sRUFBRSxRQUFRLElBQUksU0FBUyxJQUFJLE1BQU0sS0FBSyxPQUFPLElBQUksQ0FBQyxHQUFHO0FBQy9FLFFBQU0sSUFBSSxLQUFLLElBQUksUUFBUSxLQUFLLE1BQU0sR0FBRyxRQUFRLEtBQUssS0FBSyxLQUFLLEtBQUssS0FBSyxJQUFJLEdBQUcsQ0FBQyxDQUFDLENBQUMsR0FBRyxTQUFTLENBQUM7QUFDakcsV0FBUyxJQUFJLEdBQUcsSUFBSSxPQUFPLEtBQUs7QUFBRSxVQUFNLE9BQU8sS0FBSyxNQUFNO0FBQUcsYUFBUyxJQUFJLEdBQUcsSUFBSSxHQUFHLEtBQUs7QUFBRSxZQUFNLElBQUksS0FBTSxJQUFJLEtBQUssS0FBSyxTQUFTLEtBQU07QUFBSSxPQUFDLEtBQUssQ0FBQyxHQUFHLEtBQUssQ0FBQyxDQUFDLElBQUksQ0FBQyxLQUFLLENBQUMsR0FBRyxLQUFLLENBQUMsQ0FBQztBQUFBLElBQUc7QUFBRSxXQUFPLEtBQUssS0FBSyxLQUFLLE1BQU0sR0FBRyxDQUFDLEdBQUcsR0FBRyxPQUFPLEdBQUcsQ0FBQztBQUFBLEVBQUc7QUFDM08sU0FBTyxFQUFFLFFBQVEsTUFBTSxRQUFRLENBQUMsR0FBRyxFQUFFO0FBQ3ZDO0FBQ08sU0FBUyxLQUFLLE1BQU0sR0FBRztBQUFFLFFBQU0sT0FBTyxDQUFDO0FBQUcsTUFBSSxPQUFPLE1BQU0sUUFBUTtBQUFHLFNBQU8sS0FBSyxNQUFNLFFBQVc7QUFBRSxVQUFNLE9BQU8sRUFBRSxLQUFLLENBQUMsSUFBSSxLQUFLO0FBQUksU0FBSyxLQUFLLE9BQU8sSUFBSSxDQUFDO0FBQUcsV0FBTyxPQUFPLEtBQUssSUFBSSxLQUFLO0FBQUc7QUFBQSxFQUFTO0FBQUUsU0FBTyxFQUFFLE1BQU0sUUFBUSxRQUFRLFFBQVEsS0FBSyxJQUFJLEVBQUU7QUFBRztBQUMvUCxTQUFTLE1BQU0sT0FBTyxHQUFHO0FBQUUsTUFBSSxJQUFJO0FBQUcsYUFBVyxLQUFLLE1BQU0sT0FBUSxNQUFLLEtBQUssR0FBRyxDQUFDLEVBQUU7QUFBUSxTQUFPLE1BQU0sQ0FBQyxJQUFJLE1BQU0sT0FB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TTtBQUFFLFVBQU0sTUFBTSxHQUFHLHNCQUFzQixFQUFFLFNBQVMsY0FBYztBQUFJLFFBQUksTUFBTSxFQUFHLFVBQVMsRUFBRSxLQUFLLE1BQU0sSUFBSSxVQUFVUCxJQUFHLFNBQVMsWUFBWSxTQUFTLENBQUM7QUFBQSxFQUFHLENBQUMsR0FBRyxPQUFPLENBQUMsSUFBSSxRQUFRO0FBQUUsU0FBSyxJQUFJLEVBQUU7QUFBRyxVQUFNLElBQUksRUFBRSxRQUFRLEdBQUc7QUFBRyxRQUFJLEdBQUc7QUFBRSxRQUFFLGFBQWEsYUFBYSxRQUFRO0FBQUcsVUFBSSxDQUFDO0FBQUEsSUFBRztBQUFBLEVBQUU7QUFDcFcsUUFBTSxPQUFPLENBQUMsT0FBTztBQUFFLFVBQU0sSUFBSSxNQUFNLEVBQUU7QUFBRyxRQUFJLENBQUMsS0FBSyxLQUFLLElBQUksRUFBRSxFQUFHO0FBQVEsVUFBTSxJQUFJLEVBQUUsUUFBUSxFQUFFLEdBQUc7QUFBRyxPQUFHLGFBQWEsYUFBYSxLQUFLO0FBQUcsZUFBVyxNQUFNLEdBQUcsYUFBYSxhQUFhLFFBQVEsR0FBRyxHQUFJO0FBQUcsTUFBRSxJQUFJO0FBQUEsRUFBRztBQUd0TixXQUFTLElBQUksR0FBRyxJQUFJLEdBQUcsSUFBSyxNQUFLLEVBQUUsSUFBSSxTQUFTLEdBQUcsTUFBTTtBQUFFLFVBQU0sSUFBSSxDQUFDLE1BQU0sS0FBSyxJQUFJLEVBQUUsQ0FBQyxJQUFJLEtBQUssSUFBSUssR0FBRSxJQUFJLE1BQU0sSUFBSSxHQUFHLElBQUksS0FBSyxJQUFJLENBQUMsTUFBTSxNQUFNLEtBQUssRUFBRSxDQUFDO0FBQUcsV0FBTyxDQUFDLEdBQUcsT0FBTyxTQUFTLEdBQUcsQ0FBQyxJQUFJLEtBQUssQ0FBQztBQUFBLEVBQUcsR0FBRyxHQUFHLE1BQU0sS0FBSyxlQUFlLEtBQUssTUFBTTtBQUFFLFFBQUlBLEdBQUUsS0FBS0osR0FBRSxLQUFLLENBQUMsS0FBSyxPQUFPLEVBQUc7QUFBUSxJQUFBQSxHQUFFLEtBQUssQ0FBQyxJQUFJSSxHQUFFO0FBQUcsSUFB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RUFBRTtBQUFHLFlBQUk7QUFBRyxjQUFNLENBQUMsR0FBRyxDQUFDLElBQUksS0FBSztBQUFHLFVBQUUsS0FBSyxNQUFNLEVBQUUsT0FBUSxPQUFPLFNBQVMsS0FBSyxJQUFJLEtBQUssS0FBSyxLQUFNLEdBQUcsTUFBTSxDQUFDO0FBQUEsTUFBRztBQUMvVyxRQUFFLE9BQVEsS0FBSyxJQUFJLEVBQUUsTUFBTSxLQUFLLEVBQUUsSUFBSSxPQUFRO0FBQU0sUUFBRSxNQUFNO0FBQU0sZUFBUyxJQUFJLEdBQUcsSUFBSSxHQUFHLEtBQUs7QUFBRSxZQUFJO0FBQUcsVUFBRSxLQUFLLE1BQU0sRUFBRSxNQUFPLElBQUksQ0FBQyxJQUFJLElBQUksR0FBRyxJQUFJLEVBQUUsQ0FBQyxLQUFLLEtBQUssT0FBTyxLQUFNLEdBQUcsTUFBTSxHQUFHO0FBQUEsTUFBRztBQUFBLElBQzVMLE1BQU8sVUFBUyxJQUFJLEdBQUcsSUFBSSxHQUFHLEtBQUs7QUFBRSxVQUFJO0FBQUcsWUFBTSxJQUFJLElBQUksTUFBTSxDQUFDLEVBQUUsQ0FBQyxHQUFHLElBQUksSUFBSSxLQUFLLENBQUMsRUFBRSxDQUFDO0FBQUcsUUFBRSxPQUFPLEtBQUssSUFBSSxJQUFJLEVBQUUsU0FBUyxJQUFJLE1BQU0sS0FBSyxJQUFJO0FBQUcsVUFBSTtBQUFHLFFBQUUsT0FBUSxLQUFLLEtBQUssSUFBSSxNQUFNLENBQUMsRUFBRSxDQUFDLElBQUksSUFBSSxLQUFLLENBQUMsRUFBRSxDQUFDLEtBQUssS0FBSyxLQUFNO0FBQUcsUUFBRSxLQUFLLE1BQU0sRUFBRSxNQUFPLEtBQUssT0FBTyxJQUFJLEdBQUcsR0FBRyxFQUFFLENBQUMsS0FBSyxLQUFNLElBQUksTUFBTSxHQUFHO0FBQUEsSUFBRztBQUN6UyxXQUFPO0FBQUEsRUFBRyxDQUFDO0FBQUcsU0FBTyxPQUFPLE1BQU0sTUFBTSxNQUFNLEtBQUssTUFBTSxHQUFHLENBQUMsR0FBRyxHQUFHLElBQUksQ0FBQyxDQUFDO0FBQzNFLFFBQU0sSUFBSTtBQUNWLE1BQUksTUFBTTtBQUNSLFVBQU0sTUFBTSxJQUFJLE1BQU0sSUFBSSxNQUFNLEtBQUssTUFBTSxLQUFLLEdBQUc7QUFBRyxRQUFJLElBQUk7QUFBRyxZQUFRLE9BQU8sSUFBSSxDQUFDLEdBQUcsTUFBTTtBQUFFLFlBQU0sSUFBSSxFQUFFLGNBQWMsT0FBTyxLQUFLLEtBQUssTUFBTSxLQUFLLElBQUksT0FBTyxJQUFJLEtBQUssSUFBSSxNQUFNLEtBQUssS0FBSyxJQUFJLEVBQUUsSUFBSSxLQUFLLElBQUksTUFBTSxLQUFLLEtBQUssQ0FBQyxJQUFJLEtBQUssTUFBTSxHQUFHLEtBQUssSUFBSSxNQUFNLEtBQUssSUFBSSxHQUFHLE1BQU0sRUFBRSxJQUFJLEtBQUssSUFBSSxHQUFHLEdBQUcsR0FBRyxPQUFPLE1BQU0sT0FBTyxLQUFLLElBQUksSUFBSSxLQUFLLElBQUksSUFBSSxLQUFLLE9BQU8sS0FBSyxDQUFDLElBQUksSUFBSSxJQUFJLEtBQUssTUFBTSxLQUFLLElBQUksT0FBTyxJQUFJLEdBQUcsTUFBTSxLQUFLLENBQUM7QUFBRyxVQUFJLE1BQU0sU0FBUyxJQUFJO0FBQU0sUUFBRSxNQUFNLFlBQVksS0FBSyxNQUFNLEVBQUUsSUFBSTtBQUFNLFFBQUUsTUFBTSxlQUFlLEtBQUssTUFBTSxJQUFJLElBQUk7QUFBTSxRQUFFLE1BQU0sWUFBWSxPQUFPLEtBQUssTUFBTSxDQUFDLElBQUksSUFBSTtBQUFHLFlBQU0sSUFBSSxFQUFFLElBQUksS0FBSyxJQUFJLEdBQUcsSUFBSSxLQUFLLEtBQUssSUFBSSxHQUFHLEdBQUcsQ0FBQyxHQUFHLEtBQUssSUFBSSxJQUFJLE9BQU8sSUFBSSxFQUFFO0FBQUcsV0FBSztBQUFHLGFBQU87QUFBQSxJQUFHLENBQUM7QUFBQSxFQUM5ckIsT0FBTztBQUNMLFdBQU8sUUFBUSxDQUFDLEdBQUcsTUFBTTtBQUFFLFFBQUUsTUFBTSxZQUFZLEVBQUUsTUFBTSxlQUFlLEtBQUssQ0FBQyxFQUFFLE1BQU0sU0FBUztBQUFBLElBQUksQ0FBQztBQUNsRyxVQUFNLE9BQU8sS0FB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QVEsQ0FBQyxHQUFHLFVBQVUsTUFBTSxHQUFHO0FBQU0sTUFBSSxDQUFDLFNBQVMsQ0FBQyxPQUFPO0FBQUUsV0FBTztBQUFLO0FBQUEsRUFBUTtBQUFFLE1BQUksTUFBTSxTQUFTLE1BQU0sUUFBUSxNQUFNLE1BQU0sT0FBTyxLQUFRO0FBQ3JKLE1BQUksTUFBTyxJQUFHLFNBQVM7QUFBSSxRQUFNLEtBQUssR0FBRyxPQUFPRyxLQUFJLE9BQU8sQ0FBQztBQUFHLFNBQU87QUFBSyxVQUFRO0FBQUssVUFBUTtBQUNoRyxRQUFNLFFBQVEsR0FBRyxTQUFVQSxHQUFFLElBQUksTUFBTUEsR0FBRSxJQUFJQSxHQUFFLElBQUksSUFBS0EsR0FBRSxHQUFHLFFBQVEsR0FBRyxTQUFTLEtBQUssT0FBTyxHQUFHLElBQUlBLEdBQUUsSUFBSSxJQUFJLEtBQUtBLEdBQUUsR0FBRyxDQUFDLEdBQUcsS0FBS0EsR0FBRSxJQUFJLEdBQUcsQ0FBQyxHQUFHQSxHQUFFLENBQUMsSUFBSSxLQUFLQSxHQUFFLEdBQUdBLEdBQUUsQ0FBQyxHQUFHLE1BQU0sR0FBRztBQUM5SyxNQUFJLEdBQUcsVUFBVSxLQUFLLElBQUksUUFBUSxHQUFHLENBQUMsSUFBSSxJQUFJLEtBQUs7QUFBRSxPQUFHLElBQUk7QUFBTyxPQUFHLElBQUk7QUFBQSxFQUFPLE9BQU87QUFBRSxPQUFHLElBQUksS0FBSyxJQUFJLFFBQVEsR0FBRyxDQUFDLElBQUksT0FBUyxRQUFRLEtBQUssR0FBRyxHQUFHLE9BQU8sR0FBRyxFQUFFO0FBQUcsT0FBRyxJQUFJLEtBQUssSUFBSSxRQUFRLEdBQUcsQ0FBQyxJQUFJLE9BQVEsUUFBUSxLQUFLLEdBQUcsR0FBRyxPQUFPLEdBQUcsRUFBRTtBQUFHLFFBQUksR0FBRyxNQUFNLE1BQU8sU0FBUTtBQUFBLEVBQU07QUFDalIsS0FBRyxJQUFJQSxHQUFFO0FBQUcsS0FBRyxJQUFJLEdBQUcsVUFBVUEsR0FBRSxLQUFLLE1BQU0sSUFBSUEsR0FBRTtBQUFHLFFBQU0sSUFBSSxHQUFHLEdBQUcsT0FBTyxNQUFNLEtBQUssTUFBTSxDQUFDLEdBQUcsR0FBRyxJQUFJLEdBQUcsS0FBSyxLQUFLLElBQUksR0FBRyxPQUFPLEtBQUssSUFBSSxJQUFJLElBQUksSUFBSTtBQUFNLE1BQUksQ0FBQyxLQUFNLFNBQVE7QUFBSSxRQUFNLE9BQU8sR0FBRyxTQUFTLElBQUksS0FBSztBQUN4TixNQUFJLFNBQVMsS0FBTSxRQUFPLElBQUk7QUFBRyxNQUFJLFFBQVEsQ0FBQyxHQUFHLFVBQVUsT0FBTyxPQUFPLE9BQU8sS0FBSyxDQUFDLE9BQU8sSUFBSSxJQUFJLEdBQUc7QUFBRSxXQUFPLElBQUksSUFBSTtBQUFHLFVBQU0sS0FBSyxFQUFFO0FBQUEsRUFBRztBQUM1SSxNQUFJLE9BQU8sRUFBRyxRQUFPLEdBQUcsU0FBUyxJQUFJLE9BQVEsS0FBSyxPQUFRLEdBQUcsSUFBSSxPQUFPLElBQUk7QUFBSSxRQUFNLEtBQUssT0FBTyxJQUFJLEtBQUssSUFBSSxPQUFPLEdBQUcsR0FBRyxJQUFJLE1BQU0sTUFBTTtBQUM1SSxNQUFJLENBQUMsS0FBSyxXQUFXLEtBQUssSUFBSTtBQUFFLFVBQU0sSUFBSSxNQUFNLEtBQUssTUFBTSxDQUFDLEdBQUcsR0FBRyxJQUFJLEdBQUcsSUFBSSxPQUFPLE1BQU0sTUFBTSxJQUFJLENBQUMsR0FBRyxJQUFJLElBQUksQ0FBQyxHQUFHLElBQUksSUFBSSxLQUFLLElBQUksTUFBTSxJQUFJLENBQUMsQ0FBQztBQUFHLE9BQUcsTUFBTSxrQkFBa0IsT0FBTyxFQUFFLElBQUksQ0FBQyxHQUFHLE1BQU0sS0FBSyxNQUFNLElBQUksR0FBRyxFQUFFLENBQUMsR0FBRyxDQUFDLElBQUksR0FBRyxDQUFDLEVBQUUsS0FBSyxHQUFHLENBQUM7QUFBQSxFQUFLO0FBRXZQO0FBQUUsVUFBTSxJQUFJLE1BQU0sSUFBSSxHQUFHLElBQUksR0FBRyxzQkFBc0IsR0FBRyxPQUFPLENBQUMsQ0FBQyxLQUFLLFFBQVEsRUFBRSxVQUFVLEtBQUssVUFBVSxLQUFLLEtBQUssS0FBSyxLQUFLLEtBQUs7QUFBSTtBQUFFLFlBQU0sUUFBUSxLQUFLLFdBQVcsQ0FBQyxPQUFPLEdBQUcsTUFBTSxPQUFPLENBQUMsRUFBRSxLQUFLLENBQUMsTUFBTTtBQUFFLGNBQU0sSUFBSSxPQUFPLENBQUMsR0FBRyxzQkFBc0I7QUFBRyxlQUFPLEtBQUssRUFBRSxNQUFNLE1BQU0sRUFBRSxTQUFTO0FBQUEsTUFBRyxDQUFDO0FBQUcsVUFBSSxZQUFZLE9BQU87QUFBRSxrQkFBVTtBQUFPLGFBQUssVUFBVSxPQUFPLFNBQVMsS0FBSztBQUFBLE1BQUc7QUFBQSxJQUFFO0FBQUUsUUFBSSxjQUFjLE9BQU8sT0FBTyxLQUFLO0FBQUUsaUJBQVcsT0FBTyxPQUFPO0FBQUksV0FBSyxVQUFVLE9BQU8sU0FBUyxJQUFJO0FBQUcsVUFBSSxNQUFNO0FBQUUsY0FBTSxjQUFjLEVBQUU7QUFBYSxjQUFNLE1BQU0sWUFBWSxPQUFPLFNBQVMsSUFBSSxFQUFFLEdBQUc7QUFBRyxjQUFNLE1BQU0sWUFBWSxPQUFPLFNBQVMsSUFBSSxFQUFFLEVBQUU7QUFBQSxNQUFHO0FBQUEsSUFBRTtBQUFBLEVBQUU7QUFHbm9CO0FBQUUsVUFBTSxJQUFJLE1BQU0sS0FBSyxNQUFNLENBQUMsR0FBRyxHQUFHLElBQUksR0FBRyxJQUFJLE1BQU0sQ0FBQyxHQUFHLElBQUksTUFBTSxLQUFLLElBQUksTUFBTSxJQUFJLENBQUMsQ0FBQyxHQUFHLElBQUksT0FBTyxLQUFLLEtBQUssSUFBSSxDQUFDO0FBQUcsZUFBVyxLQUFLLEVBQUcsTUFBSyxDQUFDLElBQUksSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxDQUFDO0FBQUEsRUFBRztBQUN6SyxRQUFNLE9BQU8sTUFBTSxNQUFPLElBQUksTUFBTSxJQUFJLEVBQUUsR0FBRyxLQUFLO0FBQUcsT0FBSyxLQUFLLElBQUksSUFBSSxHQUFHLElBQUksRUFBRTtBQUFHLE9BQUssS0FBSyxJQUFJLElBQUksR0FBRyxJQUFJLEVBQUU7QUFBRyxNQUFJLENBQUMsR0FBRyxRQUFRO0FBQUUsTUFBRSxPQUFPLEtBQUssSUFBSSxLQUFLLElBQUksSUFBSTtBQUFPLE1BQUUsU0FBUyxLQUFLLElBQUksS0FBSyxJQUFJLElBQUk7QUFBTyxRQUFJLElBQUksSUFBSTtBQUFFLFFBQUUsUUFBUSxLQUFLLEtBQUssT0FBTztBQUFPLFFBQUUsVUFBVSxLQUFLLEtBQUssT0FBTztBQUFBLElBQU07QUFBQSxFQUFFO0FBQ3RTLFFBQU0sS0FBSyxLQUFLLFFBQVFBLEdBQUUsSUFBSSxJQUFJLE1BQU1BLEdBQUUsSUFBSSxLQUFLLEdBQUcsSUFBSSxPQUFPO0FBQU8sUUFBTSxPQUFPLElBQUksQ0FBQztBQUFHLElBQUUsSUFBSSxHQUFHO0FBQ3RHLFFBQU0sS0FBSyxNQUFNLEdBQUcsR0FBRyxFQUFFLEdBQUcsSUFBSSxNQUFNLEVBQUUsR0FBRyxJQUFJLEdBQUcsTUFBTSxLQUFLLEtBQUssR0FBRyxHQUFHLEVBQUUsR0FBRyxLQUFLLENBQUMsTUFBTSxPQUFPLEdBQUcsQ0FBQztBQUFHLElBQUUsTUFBTTtBQUcvRyxRQUFNLEtBQUssS0FBSyxJQUFJLEdBQUcsRUFBRSxJQUFJLEtBQUssRUFBRSxHQUFHLEtBQUssR0FBRztBQUFHLElBQUUsS0FBSyxJQUFJLE1BQU0sUUFBUSxLQUFLLE1BQU0sR0FBRyxDQUFDLEtBQUssS0FBSyxHQUFHLEdBQUcsR0FBRyxJQUFJLElBQUksR0FBSyxLQUFLLElBQUksTUFBTSxLQUFLLE1BQU0sSUFBSSxHQUFHLEdBQUcsQ0FBQyxHQUFHLENBQUMsR0FBRyxHQUFHLENBQUMsR0FBRyxHQUFHLEdBQUcsTUFBTSxNQUFNLElBQUk7QUFBRyxJQUFFLFFBQVE7QUFDaE4sUUFBTSxLQUFLLEtBQUssSUFBSSxHQUFHLEtBQUssTUFBTSxDQUFDLElBQUksQ0FBQyxHQUFHLEtBQUssS0FBSyxJQUFJLE1BQU0sS0FBSyxNQUFNLENBQUMsSUFBSSxDQUFDO0FBQUcsV0FBUyxJQUFJLElBQUksS0FBSyxJQUFJLElBQUssS0FBSSxHQUFHLENBQUMsSUFBSSxHQUFHLEVBQUcsR0FBRSxLQUFLLEtBQUssQ0FBQyxHQUFHLEdBQUcsQ0FBQyxHQUFHLElBQUksQ0FBQyxHQUFHLENBQUMsQ0FBQztBQUNySyxJQUFFLEtBQUssSUFBSSxNQUFNLE9BQU8sR0FBRyxJQUFJLEdBQUcsSUFBSSxLQUFLLENBQUMsS0FBSyxLQUFLLEdBQUcsR0FBRyxHQUFHLElBQUksR0FBRyxHQUFHLElBQUksS0FBSyxDQUFDLEdBQUcsQ0FBQyxLQUFLLE1BQU0sR0FBRyxHQUFHLEdBQUcsR0FBRyxNQUFNLEtBQUssSUFBSTtBQUM3SCxJQUFFLElBQUksUUFBUSxJQUFJLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxDQUFDLEdBQUcsSUFBSSxHQUFHLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxHQUFHLEdBQUcsQ0FBQyxDQUFDO0FBQUcsSUFBRSxNQUFNLElBQUksSUFBSTtBQUd0RixRQUFNLEtBQUssR0FBRyxJQUFJLEtBQUssUUFBUSxLQUFLLElBQUksRUFBRSxJQUFJO0FBQUksS0FBRyxJQUFJLEtBQUssR0FBRyxHQUFHLE9BQU8sSUFBSSxFQUFFO0FBQUcsTUFBSSxHQUFHO0FBQU0sUUFBTSxPQUFPLFNBQVMsUUFBUSxRQUFRLEVBQUUsS0FBSyxTQUFTO0FBQ3ZKLE1BQUksTUFBTTtBQUFFLFVBQU1DLEtBQUksRUFBRSxLQUFLLFNBQVMsR0FBRyxPQUFPLEtBQUssSUFBSSxHQUFHQSxLQUFJLENBQUM7QUFBRyxRQUFJLEtBQUssS0FBSyxJQUFJLE1BQU0sSUFBSSxLQUFLLEtBQUssR0FBRztBQUFHLFVBQU0sSUFBSSxLQUFLLE1BQU0sSUFBSSxFQUFFLEdBQUcsSUFBSSxJQUFJLEtBQUssR0FBRyxJQUFJLEVBQUUsS0FBSyxDQUFDLEdBQUcsSUFBSSxFQUFFLEtBQUssS0FBSyxJQUFJQSxJQUFHLElBQUksQ0FBQyxDQUFDO0FBQUcsUUFBSSxDQUFDLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsQ0FBQyxHQUFHLEdBQUcsSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxDQUFDLElBQUksR0FBRyxJQUFJLENBQUM7QUFBRyxXQUFPLEtBQUssTUFBTSxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsQ0FBQztBQUFHLE9BQUcsSUFBSSxJQUFJLEtBQUssT0FBTyxPQUFPLElBQUk7QUFBRyxPQUFHLFFBQVEsR0FBRyxJQUFJLEtBQUs7QUFBQSxFQUFLLE9BQU87QUFBRSxRQUFJLEtBQUs7QUFBRyxRQUFJRixNQUFLLEdBQUcsQ0FBQztBQUFHLFVBQU0sSUFBSUEsTUFBSyxHQUFHLElBQUksSUFBSSxHQUFHLElBQUlBLE1BQUssR0FBRyxJQUFJLElBQUk7QUFBRyxXQUFPLEtBQUssTUFBTSxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsQ0FBQyxLQUFLLEtBQUssSUFBSSxLQUFLLEtBQUs7QUFBSSxPQUFHLFFBQVEsS0FBSyxJQUFJLE9BQU8sQ0FBQyxJQUFJLEtBQUs7QUFBQSxFQUFLO0FBQ2hrQixLQUFHLEtBQUssS0FBSyxHQUFHLElBQUksR0FBRyxJQUFJLE9BQU8sSUFBSSxHQUFHLEdBQUcsRUFBRTtBQUFHLFFBQU0sS0FBSyxFQUFFLENBQUMsR0FBRyxLQUFLLEVBQUUsQ0FBQyxHQUFHLE1BQU0sTUFBTSxNQUFNLEdBQUcsRUFBRSxLQUFLLE9BQU8sSUFBSSxRQUFRLE9BQU8sT0FBTyxRQUFRLEdBQUcsQ0FBQyxJQUFJLElBQUksTUFBTSxRQUFRLEVBQUUsSUFBSSxJQUFJLEVBQUUsQ0FBQyxJQUFJLEdBQUcsSUFBSSxJQUFJLEVBQUU7QUFDMU0sUUFBTSxNQUFNLElBQUksTUFBTSxPQUFPLEtBQUssQ0FBQyxPQUFPLEtBQUssS0FBSyxJQUFJLENBQUMsTUFBTSxLQUFLLE1BQU0sSUFBSSxDQUFDLEdBQUcsT0FBTyxJQUFJLENBQUMsSUFBSSxPQUFPLEtBQUssTUFBTSxJQUFJLENBQUMsQ0FBQyxJQUFJLENBQUMsTUFBTSxHQUFHO0FBQUcsU0FBTyxDQUFDLEtBQUssS0FBSyxDQUFDLEdBQUcsSUFBSSxDQUFDLEdBQUcsR0FBRyxFQUFFLEdBQUcsS0FBSyxLQUFLLENBQUMsR0FBRyxJQUFJLENBQUMsR0FBRyxHQUFHLEVBQUUsQ0FBQztBQUM3TSxLQUFHLE1BQU0sS0FBSyxHQUFHLEtBQUssR0FBRyxLQUFLLE1BQU0sT0FBTyxFQUFFLE1BQU0sTUFBTSxLQUFLLENBQUMsSUFBSSxNQUFNLEdBQUcsS0FBSyxNQUFNLEtBQUssR0FBRyxFQUFFO0FBQUcsS0FBRyxJQUFJLEtBQUssSUFBSSxFQUFFLENBQUMsSUFBSSxHQUFHLENBQUMsSUFBSSxJQUFJLEVBQUUsQ0FBQyxJQUFJLEtBQUssR0FBRyxHQUFHLEVBQUUsQ0FBQyxHQUFHLElBQUksRUFBRTtBQUNySyxRQUFNLEtBQUssR0FBRyxTQUFTLEtBQUssR0FBRyxNQUFNLFFBQVEsR0FBRyxRQUFRLE1BQU0sS0FBSyxLQUFLLE9BQU8sR0FBRyxNQUFNLEtBQUssR0FBRyxFQUFFLEtBQUssSUFBSSxPQUFPLE1BQU0sR0FBRyxLQUFLLEdBQUcsS0FBSyxLQUFLO0FBQUcsTUFBSSxPQUFPLE9BQU8sTUFBTSxTQUFTLFNBQVMsQ0FBQyxHQUFHLEdBQUcsTUFBTSxHQUFHLEVBQUUsR0FBRyxNQUFNLEdBQUcsS0FBSyxLQUFLLElBQUksS0FBSyxJQUFJLEdBQUcsSUFBSSxDQUFDLElBQUk7QUFDM1AsTUFBSSxTQUFTLEtBQUssUUFBUSxDQUFDLEdBQUcsUUFBUTtBQUFFLFFBQUksSUFBSTtBQUFHLGFBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLO0FBQUUsWUFBTSxLQUFNLEtBQUssSUFBSSxRQUFRLE1BQU87QUFBTSxVQUFJLE1BQU0sRUFBRSxLQUFLLENBQUMsS0FBSyxPQUFPLEtBQUssSUFBSSxPQUFPLElBQUksRUFBRyxLQUFJLEtBQUssSUFBSSxHQUFHLEtBQUssS0FBSyxJQUFJLE9BQU8sSUFBSSxLQUFLLEVBQUUsQ0FBQztBQUFBLElBQUc7QUFBRSxXQUFPLElBQUk7QUFBTSxXQUFPLE1BQU0sTUFBTSxTQUFTLElBQUksR0FBRztBQUFBLEVBQUc7QUFDN1IsTUFBSSxHQUFJLFFBQU8sTUFBTSxNQUFNLEdBQUcsTUFBTSxFQUFFO0FBQUcsS0FBRyxNQUFNO0FBQUssUUFBTSxPQUFPLFFBQVEsTUFBTSxTQUFTLEtBQUssSUFBSTtBQUNwRyxNQUFJLE1BQU0sTUFBTTtBQUFFLFVBQU0sSUFBSSxHQUFHLElBQUksR0FBRyxFQUFFLEdBQUcsSUFBSSxNQUFNLE9BQU8sSUFBSSxLQUFLLElBQUksS0FBSyxHQUFHLEVBQUU7QUFBRyxVQUFNLEdBQUcsRUFBRSxHQUFHLElBQUksR0FBRyxHQUFHLElBQUksR0FBRyxFQUFFLElBQUksUUFBUSxNQUFNLE1BQU0sS0FBSyxHQUFHLElBQUksS0FBSyxHQUFHLEtBQUssTUFBTSxHQUFHLEdBQUcsVUFBVSxDQUFDLFFBQVEsSUFBSSxJQUFJLE1BQU0sR0FBRyxNQUFNLEtBQUssSUFBSSxNQUFNLEdBQUcsR0FBRyxNQUFNLFFBQVEsS0FBSyxTQUFTLEtBQUssSUFBSSxNQUFNLE1BQU0sTUFBTSxPQUFPLEdBQUcsVUFBVSxDQUFDLE1BQU0sQ0FBQztBQUFBLEVBQUc7QUFHelUsUUFBTSxLQUFLLElBQUksSUFBSSxJQUFJLEdBQUcsU0FBUyxJQUFJLE9BQU8sTUFBTSxNQUFNLFFBQVEsSUFBSSxJQUFJLEtBQUs7QUFBUSxNQUFJLE9BQU8sS0FBSyxRQUFRLENBQUMsUUFBUSxJQUFJLElBQUksTUFBTSxPQUFPLE9BQU8sR0FBRyxTQUFTO0FBQUUsWUFBUSxJQUFJLE1BQU0sRUFBRTtBQUFHLFFBQUksT0FBTztBQUFJLFFBQUksQ0FBQyxHQUFHLE9BQVEsTUFBSztBQUFBLEVBQUc7QUFDaE8sUUFBTSxJQUFJLFNBQVMsSUFBSSxLQUFLLE1BQU0sSUFBSSxJQUFJLEdBQUcsT0FBTyxNQUFNLEtBQUssRUFBRSxDQUFDLENBQUMsSUFBSSxNQUFNLEtBQUssSUFBSSxJQUFJLElBQUksSUFBSSxPQUFPLEdBQUcsT0FBTyxRQUFRLEtBQUssSUFBSSxLQUFLLElBQUksS0FBSyxNQUFNLElBQUksRUFBRTtBQUM5SjtBQUFFLFFBQUksSUFBSTtBQUFJLFFBQUksTUFBTTtBQUFFLFlBQU0sSUFBSSxLQUFLLElBQUksR0FBRyxJQUFJLEtBQUssR0FBRyxHQUFHLElBQUksS0FBSyxNQUFNLENBQUMsR0FBRyxJQUFJLEVBQUUsS0FBSyxDQUFDLEdBQUcsSUFBSSxFQUFFLEtBQUssS0FBSyxJQUFJLEVBQUUsS0FBSyxTQUFTLEdBQUcsSUFBSSxDQUFDLENBQUM7QUFBRyxXQUFLLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsSUFBSSxDQUFDO0FBQUcsV0FBSyxJQUFJLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxHQUFHLElBQUksQ0FBQyxJQUFJLEdBQUcsSUFBSTtBQUFHLFVBQUksSUFBSSxLQUFLLEdBQUc7QUFBRSxhQUFLLEtBQUssSUFBSSxDQUFDO0FBQUcsYUFBSyxLQUFLLElBQUksQ0FBQztBQUFBLE1BQUc7QUFBQSxJQUFFLFdBQVcsTUFBTTtBQUFFLFdBQUtBLE1BQUssSUFBSSxNQUFNLEtBQUssRUFBRSxDQUFDLElBQUksSUFBSSxDQUFDO0FBQUcsV0FBSyxFQUFFLElBQUksTUFBTSxTQUFTLElBQUksQ0FBQztBQUFBLElBQUcsT0FBTztBQUFFLFlBQU0sSUFBSUEsTUFBSyxHQUFHLElBQUksSUFBSSxHQUFHLElBQUksR0FBRztBQUFJLFdBQUssSUFBSSxLQUFLLElBQUksQ0FBQyxHQUFHLEVBQUUsQ0FBQyxJQUFJLE1BQU0sQ0FBQztBQUFHLFdBQUssSUFBSSxLQUFLLElBQUksQ0FBQyxHQUFHLEVBQUUsQ0FBQyxHQUFHLENBQUM7QUFBQSxJQUFHO0FBQ2plLFVBQU0sTUFBTSxLQUFLLE1BQU0sS0FBSyxJQUFJLEdBQUcsS0FBSyxJQUFJLENBQUMsSUFBSTtBQUFHLFVBQU0sS0FBSyxJQUFJLEdBQUcsS0FBSyxJQUFJO0FBQUcsUUFBSSxJQUFJLE9BQU8sR0FBRyxTQUFTLEtBQUssS0FBSyxJQUFJLEdBQUcsSUFBSSxHQUFHLEVBQUU7QUFBRyxRQUFJLElBQUksT0FBTyxHQUFHLFNBQVMsS0FBSyxLQUFLLElBQUksR0FBRyxJQUFJLEdBQUcsRUFBRTtBQUFHLFVBQU0sSUFBSSxNQUFNLElBQUksS0FBSyxNQUFNLElBQUksSUFBSSxJQUFJLElBQUksSUFBSSxFQUFFLElBQUk7QUFBSSxRQUFJLElBQUksS0FBSyxJQUFJLEdBQUcsSUFBSSxNQUFNLElBQUksR0FBRyxHQUFHLEVBQUU7QUFBRyxRQUFJLFFBQVEsS0FBSyxJQUFJLEdBQUcsQ0FBQyxJQUFJLEtBQUs7QUFDOVUsVUFBTSxLQUFLLE1BQU0sS0FBSyxNQUFNLENBQUMsSUFBSSxJQUFJLENBQUMsR0FBRyxHQUFHLElBQUksR0FBRyxLQUFLLEtBQUssSUFBSSxTQUFTLElBQUksSUFBSSxHQUFHLElBQUksSUFBSSxHQUFHLEVBQUUsQ0FBQyxHQUFHLEtBQUssSUFBSSxJQUFJLElBQUksRUFBRSxJQUFJLE9BQVEsT0FBTyxXQUFZLEVBQUUsQ0FBQyxJQUFJLENBQUM7QUFBRyxRQUFJLElBQUksS0FBSyxJQUFJLEtBQUssSUFBSSxDQUFDLElBQUksSUFBSSxLQUFLLEtBQUssSUFBSSxHQUFHLElBQUksSUFBSSxFQUFFO0FBQUcsUUFBSSxNQUFNLEtBQUssSUFBSSxLQUFLLElBQUksSUFBSSxNQUFNLEtBQUssTUFBTSxJQUFJLElBQUksSUFBSSxJQUFJLElBQUksRUFBRSxJQUFJLEVBQUUsTUFBTSxRQUFRLEtBQUssSUFBSSxLQUFLLENBQUMsSUFBSSxPQUFPLElBQUksR0FBRyxFQUFFO0FBQ2xXLFVBQU0sTUFBTSxLQUFLLElBQUksTUFBTSxPQUFPLE1BQU0sTUFBTSxLQUFLLElBQUksTUFBTSxNQUFNLEdBQUcsSUFBSSxLQUFLLEVBQUUsSUFBSSxPQUFPLEdBQUcsSUFBSSxHQUFHLElBQUksQ0FBQyxLQUFLLE9BQU8sSUFBSSxRQUFRLE9BQU8sT0FBTyxRQUFRLElBQUksQ0FBQyxJQUFJLElBQUksTUFBTSxTQUFTLElBQUksRUFBRSxJQUFJLFFBQVEsUUFBUSxLQUFLLEtBQUssSUFBSSxPQUFPLE1BQU0sR0FBRyxDQUFDLElBQUk7QUFBVyxRQUFJLFNBQVMsSUFBSSxTQUFTLE9BQU8sSUFBSSxDQUFDLEdBQUcsTUFBTyxHQUFHLFNBQVMsTUFBTSxDQUFDLElBQUksS0FBSyxHQUFHLE1BQU0sQ0FBQyxHQUFHLEdBQUcsRUFBRSxDQUFFO0FBQzdWLFFBQUksSUFBSSxNQUFNO0FBQUUsWUFBTSxJQUFJLEdBQUcsSUFBSSxJQUFJLEdBQUcsSUFBSSxDQUFDLEdBQUcsSUFBSSxHQUFHLEtBQUssR0FBRztBQUFHLFlBQU0sR0FBRyxFQUFFLEdBQUcsSUFBSSxHQUFHLEdBQUcsSUFBSSxJQUFJLEdBQUcsSUFBSSxDQUFDLElBQUksTUFBTSxHQUFHLElBQUksR0FBRyxLQUFLLElBQUksS0FBSyxHQUFHLE9BQU8sS0FBSyxNQUFNLE1BQU0sSUFBSSxPQUFPLEtBQUssSUFBSyxNQUFNLE1BQU8sS0FBSyxFQUFFLElBQUksSUFBSSxHQUFHLElBQUksR0FBRyxHQUFHLElBQUksR0FBRyxNQUFNLElBQUksTUFBTSxNQUFNLEtBQUssSUFBSSxRQUFRLEVBQUUsSUFBSSxDQUFDLEtBQUssQ0FBQyxHQUFHLE9BQU8sSUFBSSxPQUFPLE1BQU0sS0FBSyxFQUFFLFFBQVEsTUFBTSxJQUFJLEdBQUcsTUFBTSxNQUFNLEtBQUssSUFBSSxDQUFDLENBQUMsTUFBTSxNQUFNLEdBQUcsR0FBRyxDQUFDLEtBQUssTUFBTSxHQUFHLENBQUMsSUFBSSxTQUFTLEtBQUssT0FBTyxDQUFDLENBQUMsT0FBTyxPQUFPLElBQUksR0FBRyxDQUFDLE1BQU0sT0FBTyxLQUFLLElBQUksS0FBSyxDQUFDLElBQUksTUFBTSxHQUFHLENBQUMsSUFBSSxPQUFVLENBQUM7QUFBQSxJQUFHO0FBQzdmLFFBQUksTUFBTSxLQUFLLE1BQU0sSUFBSyxHQUFFLEtBQUssSUFBSSxJQUFJLEdBQUcsSUFBSSxJQUFJLEdBQUcsSUFBSSxDQUFDLElBQUksTUFBTSxJQUFJLEdBQUcsQ0FBQyxLQUFLLEtBQUssR0FBRyxHQUFHLEdBQUcsTUFBTSxNQUFNLEtBQUssTUFBTSxNQUFNLEtBQUssQ0FBQyxHQUFHLENBQUMsR0FBRyxNQUFNLElBQUksR0FBRyxHQUFHLEdBQUcsTUFBTSxLQUFLLE9BQU8sSUFBSSxNQUFNLElBQUk7QUFBQSxFQUFHO0FBQ25NLElBQUUsTUFBTSxFQUFFO0FBR1YsSUFBRSxLQUFLLFNBQVM7QUFBRyxXQUFTLElBQUksS0FBSyxJQUFJLEdBQUcsT0FBTyxDQUFDLEdBQUcsS0FBSyxLQUFLLElBQUksTUFBTSxPQUFPLENBQUMsR0FBRyxLQUFLO0FBQUUsVUFBTSxJQUFJLEtBQUssQ0FBQztBQUFHLFFBQUksQ0FBQyxFQUFFLE1BQU0sQ0FBQyxLQUFLLENBQUMsS0FBSyxDQUFDLEtBQUssR0FBRyxDQUFDLElBQUksR0FBRyxLQUFLLEtBQUssSUFBSSxJQUFJLENBQUMsSUFBSSxJQUFLO0FBQVUsVUFBTSxJQUFJLFFBQVEsR0FBRyxDQUFDO0FBQUcsTUFBRSxJQUFJLENBQUM7QUFBRyxTQUFLLENBQUMsRUFBRSxHQUFHLEVBQUUsR0FBRyxHQUFHLElBQUksTUFBTSxNQUFNLFFBQVEsUUFBUSxPQUFPLEdBQUcsTUFBTSxLQUFLLENBQUMsSUFBSSxHQUFHLEdBQUcsS0FBSyxHQUFHLENBQUMsQ0FBQyxHQUFHLEtBQUssT0FBTyxFQUFFLE1BQU0sQ0FBQyxFQUFFLEVBQUUsT0FBTyxHQUFHLENBQUMsR0FBRyxNQUFNLFNBQVMsR0FBRyxHQUFHLENBQUMsR0FBRyxNQUFNLENBQUMsTUFBTTtBQUFFLFlBQU0sSUFBSUEsTUFBSyxJQUFJLElBQUksQ0FBQztBQUFHLGFBQU8sQ0FBQyxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxDQUFDLENBQUM7QUFBQSxJQUFHLEdBQUcsS0FBSyxNQUFNLFdBQVcsTUFBTSxPQUFPLFFBQVEsR0FBRyxFQUFFLElBQUksS0FBSyxHQUFHLENBQUM7QUFBRyxNQUFFLE1BQU0sQ0FBQztBQUFBLEVBQUc7QUFDcmhCLE1BQUksU0FBUyxRQUFRLEtBQU0sUUFBTyxJQUFJLElBQUk7QUFBRyxNQUFJLE9BQU8sS0FBSyxLQUFLLElBQUksT0FBTyxPQUFPLFFBQVEsSUFBSSxJQUFJLE1BQU0sSUFBSSxRQUFRLEtBQUssSUFBSSxFQUFHLEdBQUUsS0FBSyxLQUFLLEVBQUUsR0FBRyxDQUFDLElBQUksR0FBRyxJQUFJLElBQUksR0FBRyxJQUFJLENBQUMsSUFBSSxNQUFNLElBQUksQ0FBQyxHQUFHLE1BQU0sT0FBTyxLQUFLLElBQUksR0FBRyxNQUFNLE9BQU8sQ0FBQztBQUFHLE1BQUksSUFBSSxPQUFPLElBQUksS0FBTSxHQUFFLEtBQUssS0FBSyxFQUFFLEdBQUcsQ0FBQyxJQUFJLEdBQUcsSUFBSSxNQUFNLEVBQUUsR0FBRyxNQUFNLGVBQWUsQ0FBQztBQUM5VCxJQUFFLFFBQVE7QUFBRyxRQUFNLEdBQUc7QUFBRyxTQUFPLE1BQU0sSUFBSSxFQUFFO0FBRTVDLE1BQUksTUFBTSxRQUFRLEtBQUssTUFBTTtBQUFFLFdBQU8sT0FBTyxRQUFRLEtBQUssS0FBSyxJQUFJLE1BQU0sSUFBSSxFQUFFLElBQUksTUFBTSxPQUFPO0FBQUksV0FBTyxPQUFPLE9BQU8sT0FBTyxLQUFLO0FBQUcsUUFBSSxPQUFPLE9BQU8sVUFBVSxJQUFLLFNBQVEsVUFBVSxHQUFHO0FBQUEsYUFBWSxPQUFPLEtBQUssVUFBVSxLQUFLLFFBQVEsR0FBRztBQUFFO0FBQVMsY0FBUSxLQUFLLElBQUksR0FBRyxVQUFVLElBQUksQ0FBQztBQUFBLElBQUc7QUFBQSxFQUFFO0FBQ3JTO0FBQ0EsSUFBTSxRQUFRLENBQUMsR0FBRyxHQUFHLEdBQUcsR0FBRyxNQUFNLEVBQUUsS0FBSyxJQUFJLElBQUksSUFBSSxNQUFNLElBQUksTUFBTSxHQUFHLENBQUMsS0FBSyxLQUFLLEdBQUcsR0FBRyxHQUFHLEdBQUcsSUFBSSxLQUFLLENBQUMsR0FBRyxDQUFDLE1BQU0sTUFBTSxJQUFJLEdBQUcsR0FBRyxHQUFHLEtBQUssR0FBRyxDQUFDO0FBRTlJLElBQU0sUUFBUSxDQUFDLEdBQUcsQ0FBQztBQUFHLFNBQVMsUUFBUSxJQUFJO0FBQUUsUUFBTSxJQUFJLFFBQVEsRUFBRSxJQUFJLElBQUksR0FBRyxJQUFJLElBQUksR0FBRyxJQUFJLEdBQUcsSUFBSSxFQUFFLEdBQUcsSUFBSSxJQUFJLEtBQUssQ0FBQyxPQUFPLElBQUksSUFBSSxLQUFLLEVBQUUsQ0FBQyxNQUFNLEtBQUssT0FBTyxJQUFJLENBQUMsR0FBRyxPQUFPLEVBQUUsQ0FBQyxJQUFJLElBQUksTUFBTSxLQUFLLE9BQU8sSUFBSSxDQUFDLENBQUMsSUFBSSxDQUFDLEtBQUssSUFBSSxHQUFHLFFBQVEsR0FBRyxJQUFJLEtBQUssR0FBRyxHQUFHLElBQUksS0FBSyxJQUFJLE9BQU8sS0FBSztBQUFLLFFBQU0sQ0FBQyxNQUFNLEVBQUUsQ0FBQyxJQUFJLE1BQU0sQ0FBQyxLQUFLO0FBQUcsUUFBTSxDQUFDLE1BQU0sRUFBRSxDQUFDLElBQUksTUFBTSxDQUFDLEtBQUs7QUFBRyxTQUFPO0FBQU87QUFDN1csU0FBUyxRQUFRLEdBQUcsSUFBSTtBQUFFLFFBQU0sSUFBSSxJQUFJLE1BQU0sQ0FBQyxJQUFJLFdBQVcsWUFBWSxJQUFJLElBQUksTUFBTyxJQUFJLE9BQU8sSUFBSSxPQUFPLEtBQUssSUFBSSxJQUFJLElBQUksSUFBSSxHQUFHLElBQUksSUFBSSxJQUFJLENBQUMsSUFBSSxNQUFNLElBQUksR0FBRyxRQUFRO0FBQUssTUFBSSxLQUFLLElBQUksTUFBTSxFQUFFLENBQUMsR0FBRyxJQUFJLENBQUMsSUFBSSxNQUFNLEtBQUssSUFBSSxDQUFDLElBQUk7QUFBSyxNQUFJLEtBQUssSUFBSSxNQUFNLEVBQUUsQ0FBQyxJQUFJLEdBQUcsQ0FBQyxHQUFHLE1BQU0sSUFBSSxJQUFJLEtBQUssS0FBSyxJQUFJLElBQUksR0FBRyxJQUFJO0FBQUssUUFBTSxJQUFJLEtBQUssSUFBSSxPQUFPLEtBQUs7QUFBSyxNQUFJLE1BQU0sSUFBSSxLQUFLLElBQUksS0FBSztBQUFHLE1BQUksTUFBTSxJQUFJLEtBQUssSUFBSSxLQUFLO0FBQUcsU0FBTztBQUFLO0FBR3hhLElBQU0sUUFBUSxDQUFDLEtBQUssSUFBSTtBQUFVLElBQU0sTUFBTSxNQUFNO0FBQUUsSUFBRSxPQUFPLENBQUMsQ0FBQyxHQUFHLE9BQU8sR0FBRyxLQUFLLENBQUM7QUFBRyxNQUFJLEtBQUs7QUFBRyxNQUFJLElBQUk7QUFBRyxNQUFJLE1BQU07QUFBTSxPQUFLO0FBQUc7QUFDdEksU0FBUyxPQUFPLElBQUksTUFBTTtBQUN4QixNQUFJLENBQUMsRUFBRSxLQUFLLFFBQVE7QUFBRSxNQUFFLE9BQU8sQ0FBQyxDQUFDLEdBQUcsT0FBTyxHQUFHLEtBQUssQ0FBQztBQUFHLFFBQUksSUFBSTtBQUFHLFFBQUksTUFBTTtBQUFBLEVBQU87QUFBRSxRQUFNLElBQUksRUFBRSxLQUFLLEVBQUUsS0FBSyxTQUFTLENBQUM7QUFBRyxNQUFJLEtBQUs7QUFBTSxRQUFNLE9BQU8sSUFBSSxNQUFNLENBQUMsSUFBSSxXQUFXLFlBQVksSUFBSSxJQUFJLE1BQU8sSUFBSSxPQUFPLE1BQU0sT0FBTyxLQUFLLElBQUksSUFBSSxJQUFJLElBQUksR0FBRyxJQUFJLElBQUksQ0FBQyxJQUFJO0FBQ3hRLE1BQUksUUFBUSxLQUFLLElBQUksS0FBSyxDQUFDLENBQUMsSUFBSSxLQUFLLEtBQUssQ0FBQyxJQUFJLEdBQUcsSUFBSSxJQUFJLFFBQVEsS0FBSyxDQUFDLElBQUksR0FBRyxJQUFJLElBQUksS0FBSztBQUFFLFNBQUssQ0FBQyxLQUFLLENBQUMsR0FBRyxLQUFLLENBQUMsSUFBSSxHQUFHLElBQUksQ0FBQztBQUFHLFFBQUksTUFBTTtBQUFBLEVBQU0sV0FBVyxDQUFDLElBQUksT0FBTyxPQUFPLE9BQU8sSUFBSSxJQUFJLEdBQUc7QUFBRSxRQUFJLElBQUksS0FBSyxJQUFJLEdBQUcsSUFBSSxJQUFJLEtBQUssQ0FBQztBQUFHLFNBQUssQ0FBQyxNQUFNLE1BQU0sS0FBSyxJQUFJLElBQUksSUFBSSxHQUFHLElBQUksSUFBSSxJQUFJLEtBQUssT0FBTyxJQUFJLElBQUksTUFBTSxLQUFLLElBQUksSUFBSSxJQUFJLENBQUMsSUFBSSxHQUFHO0FBQUEsRUFBRztBQUNqVixNQUFJLEdBQUcsT0FBUTtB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SSxFQUFFLFNBQVMsR0FBSSx1QkFBc0IsSUFBSTtBQUFBLFVBQVEsUUFBTyxNQUFNLEVBQUUsS0FBSyxDQUFDLEdBQUcsTUFBTSxJQUFJLENBQUMsRUFBRSxDQUFDLElBQUksS0FBTSxJQUFJLEtBQUssSUFBSSxFQUFFO0FBQUEsSUFBRztBQUFHLDBCQUFzQixJQUFJO0FBQUEsRUFBRztBQUNyTyxNQUFJO0FBQUUsVUFBTSxRQUFRLEtBQUssQ0FBQyxRQUFRLElBQUksQ0FBQyxFQUFFLE1BQU0sMkJBQTJCLENBQUMsR0FBR0QsTUFBSyxLQUFLLEdBQUcsU0FBUyxNQUFNLEtBQUssQ0FBQyxHQUFHLElBQUksUUFBUSxDQUFDLEdBQUcsT0FBTyxXQUFXLE1BQU0sR0FBRyxJQUFJLE1BQU0sTUFBTSxDQUFDLEdBQUcsSUFBSyxDQUFDLENBQUMsQ0FBQztBQUFBLEVBQUcsU0FBUyxHQUFHO0FBQUUsV0FBTyxLQUFLLEVBQUUsT0FBTztBQUFBLEVBQUc7QUFDbk8sTUFBSSxDQUFDLEVBQUc7QUFBUSxPQUFLLE9BQU8sT0FBTyxDQUFDO0FBQUcsUUFBTSxPQUFPLE9BQU8sR0FBRyxLQUFLLFVBQVUsTUFBTSxDQUFDLE9BQU8sQ0FBQyxRQUFRLEdBQUcsS0FBSyxDQUFDLElBQUk7QUFBTyxPQUFLLFVBQVUsSUFBSSxNQUFNO0FBQUcsVUFBUTtBQUFHLE1BQUksTUFBTSxLQUFNLElBQUcsTUFBTSxDQUFDLEtBQUssUUFBUSxJQUFJLEdBQUcsTUFBTSxDQUFDLENBQUM7QUFBRztBQUFFLFVBQU1GLEtBQUksT0FBTyxPQUFPO0FBQUcsT0FBRyxJQUFJQSxHQUFFO0FBQUcsT0FBRyxJQUFJQSxHQUFFLElBQUksSUFBSSxLQUFLQSxHQUFFLEdBQUcsQ0FBQyxHQUFHLEtBQUtBLEdBQUUsSUFBSSxHQUFHLENBQUMsR0FBR0EsR0FBRSxDQUFDLElBQUksS0FBS0EsR0FBRSxHQUFHQSxHQUFFLENBQUM7QUFBRyxhQUFTLElBQUksR0FBRyxJQUFJQSxHQUFFLEdBQUcsSUFBSyxTQUFRLElBQUksR0FBRyxFQUFFO0FBQUEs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QUFFLEtBQUs7QUFBRyxXQUFLLElBQUksQ0FBQztBQUFBLElBQUc7QUFBRSxRQUFJLEtBQUssUUFBUSxRQUFRLEVBQUcsTUFBSztBQUFBLEVBQUc7QUFBRyxRQUFNLFFBQVEsSUFBSSxDQUFDLEtBQUssR0FBRyxLQUFLLENBQUMsQ0FBQztBQUFHLE9BQUssUUFBUSxRQUFRO0FBQ3RQO0FBQ0EsTUFBTTtBQUNOLElBQUksTUFBTSxJQUFJLE9BQU8sRUFBRyxRQUFPLE1BQU0sRUFBRSxJQUFJLEdBQUcsTUFBTSxPQUFPLFNBQVMsSUFBSSxJQUFJO0FBQUUsU0FBTztBQUFHLEdBQUcsSUFBSSxRQUFRO0FBQUUsU0FBTztBQUFPLEdBQUcsUUFBUSxTQUFTLE1BQU07IiwKICAibmFtZXMiOiBbImN4IiwgImF0IiwgInR4IiwgInR5IiwgImNhbSIsICJhdCIsICJzdCIsICJFIiwgImNhbSIsICJkIiwgImF0IiwgIm9wZW4iLCAiRSIsICJsZW4iLCAiTCIsICJZRUwiLCAiRSIsICJjeCIsICJiZWF0IiwgIllFTCIsICJQIiwgIk4iLCAieCIsICJ6IiwgInkiLCAiYXQiLCAic2NvcmUiLCAiZGYiLCAiaWRmIiwgInN0aWxsIiwgInN0YXJ0IiwgInIiLCAiYXQiLCAic3QiLCAiUyIsICJydWIiLCAibW92ZSIsICJzcG90cyIsICJUIiwgImhlcmUiLCAic2F5IiwgImF0IiwgInR1cm4iLCAiUCIsICJXIiwgInRpcCIsICJzaW5jZSIsICJidXN5IiwgIm9wZW4iLCAic3RhcnQiLCAiJCIsICIkJCIsICJ3YWxrIiwgIlAiLCAibiIsICJsb2FkIiwgInQiXQp9Cg==
