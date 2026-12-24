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
    else if (!["jungle", "city", "edge"].includes(id)) S2.say = null;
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
      const g = await globalThis.createRoboSlayer({ canvas, locateFile: (f) => url("assets/game/" + f), onExit: () => {
        if (mine !== run) return;
        game = null;
        stage.replaceChildren();
        note.innerHTML = 'The robots win this round. <button type="button" class="btn" data-k="again">Play again</button>';
        note.querySelector("button").focus();
      } });
      if (mine !== run) {
        game = g;
        quit();
        return;
      }
      game = g;
      note.textContent = "";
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
var busyName = false;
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
var tidy = () => {
};
function arrive(i) {
  here = i;
  tidy();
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21hcC5qcyIsICIuLi9zcmMvbWF0aC5qcyIsICIuLi9zcmMvZW5naW5lLmpzIiwgIi4uL3NyYy92aWV3LmpzIiwgIi4uL3NyYy9jYXN0LmpzIiwgIi4uL3NyYy9saWZlLmpzIiwgIi4uL3NyYy9saWIvc2ljLmpzIiwgIi4uL3NyYy9saWIvYW5pbWUuanMiLCAiLi4vc3JjL2xpYi9iZWhhdmlvdXIuanMiLCAiLi4vc3JjL2xpYi9pZm9yZXN0LmpzIiwgIi4uL3NyYy9saWIvYXNrLmpzIiwgIi4uL3NyYy9saWIvd2luc2VjLmpzIiwgIi4uL3NyYy9kZW1vcy5qcyIsICIuLi9zcmMvZ2FtZS5qcyIsICIuLi9zcmMvYXBwLmpzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvLyBUaGUgc2hlZXQgb2YgbWFwIHBhcGVyLCBzaGFyZWQgYnkgdGhlIGJ1aWxkIHRvb2xzIGFuZCB0aGUgc2l0ZS5cclxuZXhwb3J0IGNvbnN0IFcgPSAxMy42LCBMID0gMTUuNSwgVCA9IDAuMjcsIEdVVCA9IDIuMjtcclxuLy8gYmcgZmlsbHMgdGhlIHBhZ2UgYmVzaWRlIHRoZSBtYXAsIGluayBpcyB0aGUgdGV4dCBvbiBpdFxyXG5leHBvcnQgY29uc3QgQ0hBUFRFUlMgPSBbXHJcbiAgeyBpZDogJ2NhbXAnLCBuYW1lOiAnQmFzZSBjYW1wJywgYmc6ICcjMmIzZmQ2JywgaW5rOiAnI2ZmZmZmZicgfSxcclxuICB7IGlkOiAnYmVhY2gnLCBuYW1lOiAnUnVzdCBCZWFjaCcsIGJnOiAnIzBlN2M4NicsIGluazogJyNmZmZmZmYnLCBtb29kOiAnd2FybScgfSxcclxuICB7IGlkOiAnbWFjaGluZScsIG5hbWU6ICdUaGUgSW1hZ2luYXJ5IE1hY2hpbmUnLCBiZzogJyNhOTNhMjgnLCBpbms6ICcjZmZmM2U0JywgbW9vZDogJ3dhcm0nIH0sXHJcbiAgeyBpZDogJ2hhbmRzJywgbmFtZTogJ1RoZSBDYXZlIG9mIEhhbmRzJywgYmc6ICcjNWExZjNkJywgaW5rOiAnI2ZmZWVmNCcsIG1vb2Q6ICdkdXNrJyB9LFxyXG4gIHsgaWQ6ICdzdGFycycsIG5hbWU6ICdTZXZlbnRlZW4gVGhvdXNhbmQgU3RhcnMnLCBiZzogJyMxYjFiNGInLCBpbms6ICcjZWVmMGZmJywgbW9vZDogJ25pZ2h0JyB9LFxyXG4gIHsgaWQ6ICdzd2FtcCcsIG5hbWU6ICdTaGFwZXNoaWZ0ZXIgU3dhbXAnLCBiZzogJyNiN2QzMzInLCBpbms6ICcjMTgyMzBhJyB9LFxyXG4gIHsgaWQ6ICdyaWRnZScsIG5hbWU6ICdGbGFnIFJpZGdlJywgYmc6ICcjYmZlM2YyJywgaW5rOiAnIzBkMjgzNicsIG1vb2Q6ICdjb2xkJyB9LFxyXG4gIHsgaWQ6ICdyaXZlcicsIG5hbWU6ICdUaGUgUml2ZXIgVGhhdCBOZXZlciBTdG9wcycsIGJnOiAnIzFmNmZiMicsIGluazogJyNmZmZmZmYnIH0sXHJcbiAgeyBpZDogJ2NhbnlvbicsIG5hbWU6ICdUd28tRGF5IENhbnlvbicsIGJnOiAnI2YyOGFhNScsIGluazogJyMzNzA5MWEnLCBtb29kOiAnd2FybScgfSxcclxuICB7IGlkOiAnc3Rvcm0nLCBuYW1lOiAnU3Rvcm0gUGFzcycsIGJnOiAnIzRhNGU2OScsIGluazogJyNmZmZmZmYnLCBtb29kOiAnc3Rvcm0nIH0sXHJcbiAgeyBpZDogJ2p1bmdsZScsIG5hbWU6ICdUaGUgSnVuZ2xlIFdpdGggTm8gU2lnbnMnLCBiZzogJyMwYjZlNGYnLCBpbms6ICcjZjJmZmY0JyB9LFxyXG4gIHsgaWQ6ICdjYW1wNCcsIG5hbWU6ICdDYW1wIEZvdXInLCBiZzogJyNjOWE3ZWInLCBpbms6ICcjMjYxMDNkJywgbW9vZDogJ2R1c2snIH0sXHJcbiAgeyBpZDogJ2NpdHknLCBuYW1lOiAnVGhlIENpdHkgb2YgNTAsMDAwIExpZ2h0cycsIGJnOiAnIzBiMjU0NScsIGluazogJyNlYWYzZmYnLCBtb29kOiAnbmlnaHQnIH0sXHJcbiAgeyBpZDogJ2VkZ2UnLCBuYW1lOiAnVGhlIEVkZ2Ugb2YgdGhlIE1hcCcsIGJnOiAnI2YzZjVmNycsIGluazogJyMxYTIyMzgnIH0sXHJcbl07XHJcbmV4cG9ydCBjb25zdCBhdCA9IChpKSA9PiAtaSAqIEw7IC8vIHdvcmxkIHogb2YgdGhlIG5lYXIgZWRnZSBvZiBhIHBhbmVsXHJcbiIsICIvLyAzeDQgYWZmaW5lIG1hdHJpY2VzIHN0b3JlZCBhcyByb3dzOiBbbTAwLG0wMSxtMDIsdHgsIG0xMCxtMTEsbTEyLHR5LCBtMjAsbTIxLG0yMix0el1cclxuZXhwb3J0IGNvbnN0IGNsYW1wID0gKHgsIGEgPSAwLCBiID0gMSkgPT4gKHggPCBhID8gYSA6IHggPiBiID8gYiA6IHgpO1xyXG5leHBvcnQgY29uc3QgbWl4ID0gKGEsIGIsIHQpID0+IGEgKyAoYiAtIGEpICogdDtcclxuZXhwb3J0IGNvbnN0IHNtb290aCA9IChhLCBiLCB4KSA9PiB7IGNvbnN0IHQgPSBjbGFtcCgoeCAtIGEpIC8gKGIgLSBhKSk7IHJldHVybiB0ICogdCAqICgzIC0gMiAqIHQpOyB9O1xyXG5leHBvcnQgY29uc3QgZGFtcCA9IChhLCBiLCBrLCBkdCkgPT4gbWl4KGIsIGEsIE1hdGguZXhwKC1rICogZHQpKTtcclxuZXhwb3J0IGNvbnN0IFRBVSA9IE1hdGguUEkgKiAyO1xyXG5leHBvcnQgY29uc3QgYmFja091dCA9ICh0KSA9PiB7IGNvbnN0IGMgPSAxLjcwMTU4LCB1ID0gY2xhbXAodCkgLSAxOyByZXR1cm4gMSArIChjICsgMSkgKiB1ICogdSAqIHUgKyBjICogdSAqIHU7IH07XHJcbmV4cG9ydCBjb25zdCBib3VuY2VPdXQgPSAodCkgPT4geyB0ID0gY2xhbXAodCk7IGNvbnN0IG4gPSA3LjU2MjUsIGQgPSAyLjc1OyByZXR1cm4gdCA8IDEgLyBkID8gbiAqIHQgKiB0IDogdCA8IDIgLyBkID8gbiAqICh0IC09IDEuNSAvIGQpICogdCArIDAuNzUgOiB0IDwgMi41IC8gZCA/IG4gKiAodCAtPSAyLjI1IC8gZCkgKiB0ICsgMC45Mzc1IDogbiAqICh0IC09IDIuNjI1IC8gZCkgKiB0ICsgMC45ODQzNzU7IH07XHJcblxyXG4vLyB0cmFuc2xhdGUgKiByb3RhdGVZICogcm90YXRlWCAqIHJvdGF0ZVogKiBzY2FsZSAoc2FtZSBvcmRlciBhcyB0aGUgYnVpbGQgdG9vbHMpXHJcbmV4cG9ydCBmdW5jdGlvbiB0cnMoeCwgeSwgeiwgcnggPSAwLCByeSA9IDAsIHJ6ID0gMCwgc3ggPSAxLCBzeSA9IHN4LCBzeiA9IHN4KSB7XHJcbiAgY29uc3QgYSA9IE1hdGguY29zKHJ4KSwgYiA9IE1hdGguc2luKHJ4KSwgYyA9IE1hdGguY29zKHJ5KSwgZCA9IE1hdGguc2luKHJ5KSwgZSA9IE1hdGguY29zKHJ6KSwgZiA9IE1hdGguc2luKHJ6KTtcclxuICByZXR1cm4gWyhjICogZSArIGQgKiBiICogZikgKiBzeCwgKGQgKiBiICogZSAtIGMgKiBmKSAqIHN5LCBhICogZCAqIHN6LCB4LCBhICogZiAqIHN4LCBhICogZSAqIHN5LCAtYiAqIHN6LCB5LCAoYyAqIGIgKiBmIC0gZCAqIGUpICogc3gsIChkICogZiArIGMgKiBiICogZSkgKiBzeSwgYSAqIGMgKiBzeiwgel07XHJcbn1cclxuZXhwb3J0IGZ1bmN0aW9uIG11bChhLCBiKSB7XHJcbiAgY29uc3QgbyA9IG5ldyBBcnJheSgxMik7XHJcbiAgZm9yIChsZXQgciA9IDA7IHIgPCAxMjsgciArPSA0KSB7IGNvbnN0IHggPSBhW3JdLCB5ID0gYVtyICsgMV0sIHogPSBhW3IgKyAyXTsgZm9yIChsZXQgYyA9IDA7IGMgPCA0OyBjKyspIG9bciArIGNdID0geCAqIGJbY10gKyB5ICogYls0ICsgY10gKyB6ICogYls4ICsgY10gKyAoYyA9PT0gMyA/IGFbciArIDNdIDogMCk7IH1cclxuICByZXR1cm4gbztcclxufVxyXG5leHBvcnQgY29uc3QgYXBwbHkgPSAobSwgeCwgeSwgeikgPT4gW21bMF0gKiB4ICsgbVsxXSAqIHkgKyBtWzJdICogeiArIG1bM10sIG1bNF0gKiB4ICsgbVs1XSAqIHkgKyBtWzZdICogeiArIG1bN10sIG1bOF0gKiB4ICsgbVs5XSAqIHkgKyBtWzEwXSAqIHogKyBtWzExXV07XHJcbi8vIHVuaXQgcm9kICgwLi4xIG9uIHksIHJhZGl1cyAxKSBzdHJldGNoZWQgZnJvbSBhIHRvIGJcclxuZXhwb3J0IGZ1bmN0aW9uIHJvZChhLCBiLCByKSB7XHJcbiAgY29uc3QgeCA9IGJbMF0gLSBhWzBdLCB5ID0gYlsxXSAtIGFbMV0sIHogPSBiWzJdIC0gYVsyXSwgbCA9IE1hdGguaHlwb3QoeCwgeSwgeikgfHwgMWUtNiwgdXggPSB4IC8gbCwgdXkgPSB5IC8gbCwgdXogPSB6IC8gbDtcclxuICBsZXQgcHgsIHB5LCBwejsgaWYgKE1hdGguYWJzKHV5KSA8IDAuOTkpIHsgcHggPSB1ejsgcHkgPSAwOyBweiA9IC11eDsgfSBlbHNlIHsgcHggPSAxOyBweSA9IDA7IHB6ID0gMDsgfVxyXG4gIGNvbnN0IGQgPSBweCAqIHV4ICsgcHkgKiB1eSArIHB6ICogdXo7IHB4IC09IGQgKiB1eDsgcHkgLT0gZCAqIHV5OyBweiAtPSBkICogdXo7IGNvbnN0IHEgPSBNYXRoLmh5cG90KHB4LCBweSwgcHopOyBweCAvPSBxOyBweSAvPSBxOyBweiAvPSBxO1xyXG4gIGNvbnN0IGN4ID0gcHkgKiB1eiAtIHB6ICogdXksIGN5ID0gcHogKiB1eCAtIHB4ICogdXosIGN6ID0gcHggKiB1eSAtIHB5ICogdXg7XHJcbiAgcmV0dXJuIFtweCAqIHIsIHgsIGN4ICogciwgYVswXSwgcHkgKiByLCB5LCBjeSAqIHIsIGFbMV0sIHB6ICogciwgeiwgY3ogKiByLCBhWzJdXTtcclxufVxyXG4vLyBjb2x1bW4tbWFqb3Igdmlldy1wcm9qZWN0aW9uIHdpdGggYSBsZW5zIHNoaWZ0LCBzbyB0aGUgdG93ZXIgY2FuIHNpdCBvZmYtY2VudHJlIHdpdGhvdXQgc2tld2luZ1xyXG5leHBvcnQgZnVuY3Rpb24gdmlld1Byb2ooZXllLCBhdCwgZm92LCBhc3BlY3QsIHN4LCBzeSwgbmVhciA9IDEsIGZhciA9IDE2MCkge1xyXG4gIGxldCB6eCA9IGV5ZVswXSAtIGF0WzBdLCB6eSA9IGV5ZVsxXSAtIGF0WzFdLCB6eiA9IGV5ZVsyXSAtIGF0WzJdOyBsZXQgbCA9IE1hdGguaHlwb3QoengsIHp5LCB6eik7IHp4IC89IGw7IHp5IC89IGw7IHp6IC89IGw7XHJcbiAgbGV0IHh4ID0genosIHh6ID0gLXp4OyBsID0gTWF0aC5oeXBvdCh4eCwgeHopOyB4eCAvPSBsOyB4eiAvPSBsOyBjb25zdCB5eCA9IHp5ICogeHosIHl5ID0genogKiB4eCAtIHp4ICogeHosIHl6ID0gLXp5ICogeHg7XHJcbiAgY29uc3QgZiA9IDEgLyBNYXRoLnRhbihmb3YgLyAyKSwgYSA9IGYgLyBhc3BlY3QsIGMgPSAoZmFyICsgbmVhcikgLyAobmVhciAtIGZhciksIGQgPSAoMiAqIGZhciAqIG5lYXIpIC8gKG5lYXIgLSBmYXIpO1xyXG4gIGNvbnN0IHR4ID0gLSh4eCAqIGV5ZVswXSArIHh6ICogZXllWzJdKSwgdHkgPSAtKHl4ICogZXllWzBdICsgeXkgKiBleWVbMV0gKyB5eiAqIGV5ZVsyXSksIHR6ID0gLSh6eCAqIGV5ZVswXSArIHp5ICogZXllWzFdICsgenogKiBleWVbMl0pO1xyXG4gIGNvbnN0IG8gPSBuZXcgRmxvYXQzMkFycmF5KDE2KSwgViA9IFtbeHgsIDAsIHh6LCB0eF0sIFt5eCwgeXksIHl6LCB0eV0sIFt6eCwgenksIHp6LCB0el1dO1xyXG4gIGZvciAobGV0IGkgPSAwOyBpIDwgNDsgaSsrKSB7IG9baSAqIDRdID0gYSAqIFZbMF1baV0gLSBzeCAqIFZbMl1baV07IG9baSAqIDQgKyAxXSA9IGYgKiBWWzFdW2ldIC0gc3kgKiBWWzJdW2ldOyBvW2kgKiA0ICsgMl0gPSBjICogVlsyXVtpXSArIChpID09PSAzID8gZCA6IDApOyBvW2kgKiA0ICsgM10gPSAtVlsyXVtpXTsgfVxyXG4gIHJldHVybiBvO1xyXG59XHJcbmV4cG9ydCBmdW5jdGlvbiBwcm9qZWN0KHZwLCB4LCB5LCB6LCB3LCBoKSB7XHJcbiAgY29uc3QgcSA9IHZwWzNdICogeCArIHZwWzddICogeSArIHZwWzExXSAqIHogKyB2cFsxNV07XHJcbiAgcmV0dXJuIFsoKHZwWzBdICogeCArIHZwWzRdICogeSArIHZwWzhdICogeiArIHZwWzEyXSkgLyBxICogMC41ICsgMC41KSAqIHcsICgwLjUgLSAodnBbMV0gKiB4ICsgdnBbNV0gKiB5ICsgdnBbOV0gKiB6ICsgdnBbMTNdKSAvIHEgKiAwLjUpICogaCwgcV07XHJcbn1cclxuZXhwb3J0IGNvbnN0IGhleExpbiA9IChoKSA9PiB7IGNvbnN0IG4gPSBwYXJzZUludChoLnNsaWNlKDEpLCAxNik7IHJldHVybiBbbiA+PiAxNiwgKG4gPj4gOCkgJiAyNTUsIG4gJiAyNTVdLm1hcCgodikgPT4geyB2IC89IDI1NTsgcmV0dXJuIHYgPD0gMC4wNDA0NSA/IHYgLyAxMi45MiA6ICgodiArIDAuMDU1KSAvIDEuMDU1KSAqKiAyLjQ7IH0pOyB9O1xyXG5leHBvcnQgY29uc3QgaGV4UmdiID0gKGgpID0+IHsgY29uc3QgbiA9IHBhcnNlSW50KGguc2xpY2UoMSksIDE2KTsgcmV0dXJuIFsobiA+PiAxNikgLyAyNTUsICgobiA+PiA4KSAmIDI1NSkgLyAyNTUsIChuICYgMjU1KSAvIDI1NV07IH07XHJcbi8vIHdoZXJlIHRoZSBsaW5lIG9mIHNpZ2h0IHRocm91Z2ggYSBwb2ludCBvZiB0aGUgcGljdHVyZSBtZWV0cyB0aGUgaGVpZ2h0IGg6IFt4LCB6XVxyXG5leHBvcnQgZnVuY3Rpb24gZ3JvdW5kKGNhbSwgcHgsIHB5LCB3LCBoLCB5ID0gMCkge1xyXG4gIGxldCB6eCA9IGNhbS5leWVbMF0gLSBjYW0uYXRbMF0sIHp5ID0gY2FtLmV5ZVsxXSAtIGNhbS5hdFsxXSwgenogPSBjYW0uZXllWzJdIC0gY2FtLmF0WzJdOyBsZXQgbCA9IE1hdGguaHlwb3QoengsIHp5LCB6eik7IHp4IC89IGw7IHp5IC89IGw7IHp6IC89IGw7IGxldCB4eCA9IHp6LCB4eiA9IC16eDsgbCA9IE1hdGguaHlwb3QoeHgsIHh6KTsgeHggLz0gbDsgeHogLz0gbDsgY29uc3QgeXggPSB6eSAqIHh6LCB5eSA9IHp6ICogeHggLSB6eCAqIHh6LCB5eiA9IC16eSAqIHh4O1xyXG4gIGNvbnN0IGYgPSAxIC8gTWF0aC50YW4oY2FtLmZvdiAvIDIpLCB1ID0gKChweCAvIHcpICogMiAtIDEgLSBjYW0uc3gpIC8gKGYgLyAodyAvIGgpKSwgdiA9ICgxIC0gKHB5IC8gaCkgKiAyIC0gY2FtLnN5KSAvIGYsIGR4ID0geHggKiB1ICsgeXggKiB2IC0gengsIGR5ID0geXkgKiB2IC0genksIGR6ID0geHogKiB1ICsgeXogKiB2IC0geno7IGlmIChkeSA+IC0xZS00KSByZXR1cm4gbnVsbDsgY29uc3QgdCA9ICh5IC0gY2FtLmV5ZVsxXSkgLyBkeTsgcmV0dXJuIFtjYW0uZXllWzBdICsgZHggKiB0LCBjYW0uZXllWzJdICsgZHogKiB0XTtcclxufVxyXG4iLCAiLy8gQSBzbWFsbCBXZWJHTDIgcmVuZGVyZXIuIExpZ2h0IGlzIGJha2VkOiB0aGUgcGFwZXIgcmVhZHMgaXQgZnJvbSBhIHBpY3R1cmUgdGFrZW5cclxuLy8gZnJvbSBhYm92ZSwgdXByaWdodCBtb2RlbHMgY2FycnkgaXQgcGVyIHZlcnRleCwgYW5kIG1vdmluZyBwYXJ0cyBhcmUgaW5zdGFuY2VkXHJcbi8vIGJhdGNoZXMgbGl0IGJ5IHByb2JlcyBmcm9tIHRoZSBzYW1lIGJha2UuXHJcbmltcG9ydCB7IHZpZXdQcm9qIH0gZnJvbSAnLi9tYXRoLmpzJztcclxuXHJcbi8vIEV2ZXJ5dGhpbmcgc3RhbmRzIHVwIG9ubHkgbmVhciB0aGUgd2Fsa2VyOiBmbGF0IGluayBvbiBibGFuayBwYXBlciBqdXN0IGJlaGluZCB0aGVcclxuLy8gcm9sbCwgd2hpdGUgcmVsaWVmIG5leHQsIGZ1bGwgY29sb3VyIG9uY2UgaGUgZ2V0cyB0aGVyZS5cclxuLy8gICBSID0gW3JvbGwgbGluZSB6LCBnYXAgYmVmb3JlIGFueXRoaW5nIHJpc2VzLCByaXNlIGxlbmd0aCwgeiB3aGVyZSB0aGUgbmVhciBzaWRlIGZvbGRzIGZsYXQgYWdhaW5dLCBGID0gY29sb3VyIGZyb250IHpcclxuY29uc3QgUklTRSA9IGBmbG9hdCByaXNlKGZsb2F0IHopeyBmbG9hdCBkID0gY2xhbXAoKHogLSBSLnggLSBSLnkpL1IueiwgMC4sIDEuKSwgdSA9IGQgLSAxLiwgZSA9IGNsYW1wKChSLncgLSB6KS8zLiwgMC4sIDEuKTsgcmV0dXJuICgxLiArIDIuNCp1KnUqdSArIDEuNCp1KnUpKmUqZSooMy4gLSAyLiplKTsgfVxyXG5mbG9hdCBmcm9udCh2ZWMzIFApeyByZXR1cm4gUC56IC0gRiArIChzaW4oUC54KjEuMyArIFAueiouNykqLjUgKyBzaW4oUC54KjIuOSAtIFAueioyLjEpKi4yNiArIHNpbihQLngqLjU1KSouNikqLjg7IH1gO1xyXG5jb25zdCBWU19MQU5EID0gYCN2ZXJzaW9uIDMwMCBlc1xyXG5sYXlvdXQobG9jYXRpb249MCkgaW4gdmVjMyBwOyBsYXlvdXQobG9jYXRpb249MSkgaW4gdmVjNCBuOyBsYXlvdXQobG9jYXRpb249MikgaW4gdmVjMyBhOyBsYXlvdXQobG9jYXRpb249MykgaW4gdmVjMyBiO1xyXG51bmlmb3JtIG1hdDQgVlA7IHVuaWZvcm0gdmVjMyBDLCBTOyB1bmlmb3JtIGZsb2F0IFosIEY7IHVuaWZvcm0gdmVjNCBSOyB1bmlmb3JtIHZlYzIgRDtcclxub3V0IHZlYzMgQSwgQiwgUDsgb3V0IHZlYzIgVTsgb3V0IGZsb2F0IHI7IGZsYXQgb3V0IGZsb2F0IE07XHJcbiR7UklTRX1cclxudm9pZCBtYWluKCl7IHZlYzMgcSA9IHAqUyArIEM7IFAgPSB2ZWMzKHEueCwgcS55LCBxLnogKyBaKTsgciA9IHJpc2UoUC56KTsgVSA9IHZlYzIocS54L0QueCArIC41LCAtcS56L0QueSk7IE0gPSBmbG9vcihuLncqMTI3LiArIC41KTsgQSA9IGE7IEIgPSBiOyBQLnkgKj0gcjsgaWYgKE0gPiAzLjUpIFAueSArPSBxLnkqLjAxMiooMS4gLSBjbGFtcChyLCAwLiwgMS4pKTsgZ2xfUG9zaXRpb24gPSBWUCp2ZWM0KFAsIDEuKTsgfWA7XHJcbmNvbnN0IFRPTkUgPSBgXHJcbnZlYzMgdG9uZSh2ZWMzIHgpeyB4ID0gbWF4KHgsIDAuKTsgdmVjMyB5ID0gY2xhbXAoKHgqKDIuNTEqeCArIC4wMykpLyh4KigyLjQzKnggKyAuNTkpICsgLjE0KSwgMC4sIDEuKTsgcmV0dXJuIG1peCh5KjEyLjkyLCAxLjA1NSpwb3coeSwgdmVjMygxLi8yLjQpKSAtIC4wNTUsIHN0ZXAoLjAwMzEzMDgsIHkpKTsgfWA7XHJcbmNvbnN0IEZTX0xBTkQgPSBgI3ZlcnNpb24gMzAwIGVzXHJcbnByZWNpc2lvbiBoaWdocCBmbG9hdDsgaW4gdmVjMyBBLCBCLCBQOyBpbiB2ZWMyIFU7IGluIGZsb2F0IHI7IGZsYXQgaW4gZmxvYXQgTTsgb3V0IHZlYzQgbztcclxudW5pZm9ybSBzYW1wbGVyMkQgTE0sIExOOyB1bmlmb3JtIGZsb2F0IEYsIEs7IHVuaWZvcm0gdmVjNCBSOyB1bmlmb3JtIHZlYzMgSU5LO1xyXG4ke1JJU0V9XHJcbiR7VE9ORX1cclxudm9pZCBtYWluKCl7XHJcbiAgaWYgKFAueiA8IFIueCkgZGlzY2FyZDtcclxuICBmbG9hdCBzID0gY2xhbXAociwgMC4sIDEuKSwgZSA9IGZyb250KFApLCBmID0gc21vb3Roc3RlcCgwLiwgLjMsIGUpOyB2ZWMzIGMsIHcgPSB0b25lKHZlYzMoLjk0LCAuOTU1LCAuOTgpKjEuNjIpO1xyXG4gIGlmIChNID4gNS41KSB7IGlmIChQLnogPCBLKSBkaXNjYXJkOyBjID0gQTsgfVxyXG4gIGVsc2UgaWYgKE0gPiA0LjUpIGMgPSBtaXgoSU5LLCBBLCBQLnkgPiAuMDIgPyBmIDogMS4pO1xyXG4gIGVsc2UgaWYgKE0gPiAzLjUpIHsgdmVjMyBsID0gdGV4dHVyZShMTSwgVSkucmdiOyBsICo9IGwqMi41OyBmbG9hdCBkID0gdGV4dHVyZShMTiwgVSkucjsgZCAqPSBkKjIuNTsgYyA9IG1peCh0b25lKHZlYzMoLjk0LCAuOTU1LCAuOTgpKm1peCgxLjYyLCBkLCBzKSksIHRvbmUocG93KEEsIHZlYzMoMi4yKSkqbWl4KHZlYzMoMS4zNSksIGwsIHMpKSwgZik7IH1cclxuICBlbHNlIHsgaWYgKHIgPCAuMDcpIGRpc2NhcmQ7IGMgPSBtaXgobWl4KHcsIEIsIHMpLCBBLCBmKTsgfVxyXG4gIGMgKj0gMS4gLSAuMipzbW9vdGhzdGVwKDAuLCAuMTIsIGUpKigxLiAtIHNtb290aHN0ZXAoLjEyLCAuOCwgZSkpOyAvLyB0aGUgd2V0IGVkZ2Ugb2YgdGhlIGNvbG91clxyXG4gIG8gPSB2ZWM0KGMsIDEuKTtcclxufWA7XHJcbmNvbnN0IFZTX0RZTiA9IGAjdmVyc2lvbiAzMDAgZXNcclxubGF5b3V0KGxvY2F0aW9uPTApIGluIHZlYzMgcDsgbGF5b3V0KGxvY2F0aW9uPTEpIGluIHZlYzQgbjsgbGF5b3V0KGxvY2F0aW9uPTIpIGluIHZlYzQgYztcclxubGF5b3V0KGxvY2F0aW9uPTQpIGluIHZlYzQgcjA7IGxheW91dChsb2NhdGlvbj01KSBpbiB2ZWM0IHIxOyBsYXlvdXQobG9jYXRpb249NikgaW4gdmVjNCByMjsgbGF5b3V0KGxvY2F0aW9uPTcpIGluIHZlYzQgcTtcclxudW5pZm9ybSBtYXQ0IFZQOyB1bmlmb3JtIHZlYzMgQywgUzsgdW5pZm9ybSB2ZWMzIFBBWzE4XTtcclxub3V0IHZlYzMgQSwgTiwgVywgRDsgZmxhdCBvdXQgdmVjMiBNO1xyXG52ZWMzIGN1YmUoaW50IGksIHZlYzMgbiwgdmVjMyB3KXsgcmV0dXJuIChuLng+MC4gPyBQQVtpXSA6IFBBW2krMV0pKncueCArIChuLnk+MC4gPyBQQVtpKzJdIDogUEFbaSszXSkqdy55ICsgKG4uej4wLiA/IFBBW2krNF0gOiBQQVtpKzVdKSp3Lno7IH1cclxudm9pZCBtYWluKCl7XHJcbiAgdmVjNCBsID0gdmVjNChwKlMgKyBDLCAxLik7IFcgPSB2ZWMzKGRvdChyMCxsKSwgZG90KHIxLGwpLCBkb3QocjIsbCkpO1xyXG4gIHZlYzMgcyA9IHZlYzMoZG90KHZlYzMocjAueCxyMS54LHIyLngpLCB2ZWMzKHIwLngscjEueCxyMi54KSksIGRvdCh2ZWMzKHIwLnkscjEueSxyMi55KSwgdmVjMyhyMC55LHIxLnkscjIueSkpLCBkb3QodmVjMyhyMC56LHIxLnoscjIueiksIHZlYzMocjAueixyMS56LHIyLnopKSk7XHJcbiAgdmVjMyBlID0gbi54eXovbWF4KHMsIHZlYzMoMWUtOCkpOyBOID0gbm9ybWFsaXplKHZlYzMoZG90KHIwLnh5eixlKSwgZG90KHIxLnh5eixlKSwgZG90KHIyLnh5eixlKSkpO1xyXG4gIHZlYzMgdyA9IE4qTjsgZmxvYXQgeCA9IGNsYW1wKFcueC8zLjIsIC0xLiwgMS4pOyBpbnQgaiA9IHggPCAwLiA/IDAgOiA2OyBmbG9hdCBmID0geCA8IDAuID8geCArIDEuIDogeDtcclxuICBBID0gbWl4KGN1YmUoaiwgTiwgdyksIGN1YmUoais2LCBOLCB3KSwgZikqYy5hKmMuYTsgRCA9IHBvdyhjLnJnYiwgdmVjMygyLjIpKSpxLnJnYjsgTSA9IHZlYzIobi53KjEyNy4sIHEuYSk7IGdsX1Bvc2l0aW9uID0gVlAqdmVjNChXLDEuKTtcclxufWA7XHJcbmNvbnN0IEZTX0RZTiA9IGAjdmVyc2lvbiAzMDAgZXNcclxucHJlY2lzaW9uIGhpZ2hwIGZsb2F0OyBpbiB2ZWMzIEEsIE4sIFcsIEQ7IGZsYXQgaW4gdmVjMiBNOyBvdXQgdmVjNCBvOyB1bmlmb3JtIHZlYzMgRTtcclxuJHtUT05FfVxyXG52b2lkIG1haW4oKXtcclxuICB2ZWMzIEwgPSBBLCBuID0gbm9ybWFsaXplKE4pLCB2ID0gbm9ybWFsaXplKEUgLSBXKSwgYyA9IEQqTCwgaCA9IG5vcm1hbGl6ZSh2ICsgbm9ybWFsaXplKHZlYzMoLS42LC44LC4xKSkpOyBmbG9hdCBnID0gcG93KDEuIC0gbWF4KGRvdChuLCB2KSwgMC4pLCAzLik7XHJcbiAgYyArPSAocG93KG1heChkb3QobiwgaCksIDAuKSwgNTAuKSooTS54ID4gLjUgJiYgTS54IDwgMS41ID8gLjUgOiAuMSkgKyBnKi4xNCkqTDtcclxuICBpZiAoTS54ID4gMS41KSBjID0gRCoxLjM7IGMgKz0gRCpNLnk7IG8gPSB2ZWM0KHRvbmUoYyksIDEuKTtcclxufWA7XHJcbmNvbnN0IFZTX0ZYID0gYCN2ZXJzaW9uIDMwMCBlc1xyXG5sYXlvdXQobG9jYXRpb249MCkgaW4gdmVjMiBwOyBsYXlvdXQobG9jYXRpb249NCkgaW4gdmVjNCByMDsgbGF5b3V0KGxvY2F0aW9uPTUpIGluIHZlYzQgcjE7IGxheW91dChsb2NhdGlvbj02KSBpbiB2ZWM0IHIyOyBsYXlvdXQobG9jYXRpb249NykgaW4gdmVjNCBxOyBsYXlvdXQobG9jYXRpb249OCkgaW4gdmVjNCBrO1xyXG51bmlmb3JtIG1hdDQgVlA7IG91dCB2ZWMyIHU7IGZsYXQgb3V0IHZlYzQgYywgejsgdm9pZCBtYWluKCl7IHUgPSBwOyBjID0gcTsgeiA9IGs7IHZlYzQgbCA9IHZlYzQocCwgMC4sIDEuKTsgZ2xfUG9zaXRpb24gPSBWUCp2ZWM0KGRvdChyMCxsKSwgZG90KHIxLGwpLCBkb3QocjIsbCksIDEuKTsgfWA7XHJcbmNvbnN0IEZTX0ZYID0gYCN2ZXJzaW9uIDMwMCBlc1xyXG5wcmVjaXNpb24gaGlnaHAgZmxvYXQ7IGluIHZlYzIgdTsgZmxhdCBpbiB2ZWM0IGMsIHo7IG91dCB2ZWM0IG87XHJcbnZvaWQgbWFpbigpeyBmbG9hdCBhOyBmbG9hdCByID0gbGVuZ3RoKHUpO1xyXG4gIGlmICh6LnggPCAuNSkgeyBhID0gMS4gLSBzbW9vdGhzdGVwKHoueSwgMS4sIHIpOyBhICo9IGE7IH1cclxuICBlbHNlIGlmICh6LnggPCAxLjUpIHsgZmxvYXQgdiA9IHUueSouNSArIC41LCB3ID0gbWl4KDEuLCB6LnksIHYpOyBhID0gKDEuIC0gc21vb3Roc3RlcCguMzUsIDEuLCBhYnModS54KS93KSkqcG93KHYsIHoueik7IH1cclxuICBlbHNlIGlmICh6LnggPCAyLjUpIHsgYSA9IHNtb290aHN0ZXAoei55IC0gei56LCB6LnksIHIpKigxLiAtIHNtb290aHN0ZXAoei55LCB6LnkgKyB6LnosIHIpKTsgfVxyXG4gIGVsc2UgeyB2ZWMyIHEgPSBzbW9vdGhzdGVwKHZlYzIoMS4pLCB2ZWMyKDEuKSAtIHoueXosIGFicyh1KSk7IGEgPSBxLngqcS55OyB9XHJcbiAgYSAqPSB6Lnc7IG8gPSB2ZWM0KGMucmdiKmEsIGMuYSphKTsgfWA7XHJcblxyXG5hc3luYyBmdW5jdGlvbiB1bnBhY2sodXJsKSB7XHJcbiAgY29uc3QgciA9IGF3YWl0IGZldGNoKHVybCk7IGlmICghci5vaykgdGhyb3cgbmV3IEVycm9yKHVybCArICcgJyArIHIuc3RhdHVzKTtcclxuICBjb25zdCBiID0gYXdhaXQgbmV3IFJlc3BvbnNlKHIuYm9keS5waXBlVGhyb3VnaChuZXcgRGVjb21wcmVzc2lvblN0cmVhbSgnZ3ppcCcpKSkuYXJyYXlCdWZmZXIoKTtcclxuICBjb25zdCB1ID0gbmV3IFVpbnQ4QXJyYXkoYiksIG4gPSBuZXcgRGF0YVZpZXcoYikuZ2V0VWludDMyKDAsIHRydWUpLCBoID0gSlNPTi5wYXJzZShuZXcgVGV4dERlY29kZXIoKS5kZWNvZGUodS5zdWJhcnJheSg0LCA0ICsgbikpKTsgbGV0IGF0ID0gNCArIG47XHJcbiAgY29uc3QgdGFrZSA9IChrKSA9PiB1LnN1YmFycmF5KGF0LCAoYXQgKz0gaykpO1xyXG4gIGNvbnN0IHAxNiA9IChrLCBvdXQsIG9mZiwgc3QpID0+IHsgY29uc3QgbG8gPSB0YWtlKGspLCBoaSA9IHRha2Uoayk7IGxldCBwID0gMDsgZm9yIChsZXQgaSA9IDA7IGkgPCBrOyBpKyspIHsgY29uc3QgeiA9IGxvW2ldIHwgKGhpW2ldIDw8IDgpOyBwICs9IHogJiAxID8gLSgoeiArIDEpID4+IDEpIDogeiA+PiAxOyBvdXRbb2ZmICsgaSAqIHN0XSA9IHA7IH0gfTtcclxuICBjb25zdCBwOCA9IChrLCBvdXQsIG9mZiwgc3QsIGFkZCkgPT4geyBjb25zdCBzID0gdGFrZShrKTsgbGV0IHAgPSAwOyBmb3IgKGxldCBpID0gMDsgaSA8IGs7IGkrKykgeyBwID0gKHAgKyBzW2ldKSAmIDI1NTsgb3V0W29mZiArIGkgKiBzdF0gPSBhZGQgPT09IHVuZGVmaW5lZCA/IHAgOiBwICsgb3V0W2FkZCArIGkgKiBzdF07IH0gfTtcclxuICBjb25zdCB2ID0gaC52LCBidWYgPSBuZXcgQXJyYXlCdWZmZXIodiAqIDIwKSwgczE2ID0gbmV3IEludDE2QXJyYXkoYnVmKSwgYjggPSBuZXcgVWludDhBcnJheShidWYpO1xyXG4gIGZvciAobGV0IGEgPSAwOyBhIDwgMzsgYSsrKSBwMTYodiwgczE2LCBhLCAxMCk7XHJcbiAgZm9yIChsZXQgYSA9IDA7IGEgPCA0OyBhKyspIHA4KHYsIGI4LCA4ICsgYSwgMjApO1xyXG4gIGZvciAoY29uc3QgbyBvZiBoLnRhYmxlID8gWzEyXSA6IFsxMiwgMTZdKSB7IHA4KHYsIGI4LCBvICsgMSwgMjApOyBwOCh2LCBiOCwgbywgMjAsIG8gKyAxKTsgcDgodiwgYjgsIG8gKyAyLCAyMCwgbyArIDEpOyB9XHJcbiAgaWYgKGgudGFibGUpIHA4KHYsIGI4LCAxNSwgMjApO1xyXG4gIGNvbnN0IEkgPSBuZXcgVWludDE2QXJyYXkoaC5pICsgaC5nKTsgcDE2KGguaSArIGguZywgSSwgMCwgMSk7XHJcbiAgcmV0dXJuIHsgaCwgYnVmLCBJIH07XHJcbn1cclxuXHJcblxyXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlRW5naW5lKGNhbnZhcywgZm9yY2UpIHtcclxuICBjb25zdCBnbCA9IGNhbnZhcy5nZXRDb250ZXh0KCd3ZWJnbDInLCB7IGFudGlhbGlhczogdHJ1ZSwgYWxwaGE6IHRydWUsIHByZW11bHRpcGxpZWRBbHBoYTogdHJ1ZSwgc3RlbmNpbDogZmFsc2UsIHBvd2VyUHJlZmVyZW5jZTogJ2RlZmF1bHQnLCBmYWlsSWZNYWpvclBlcmZvcm1hbmNlQ2F2ZWF0OiAhZm9yY2UgfSk7XHJcbiAgaWYgKCFnbCkgcmV0dXJuIG51bGw7IGdsLmNsZWFyQ29sb3IoMCwgMCwgMCwgMCk7XHJcbiAgY29uc3QgcHJvZyA9ICh2cywgZnMpID0+IHtcclxuICAgIGNvbnN0IHAgPSBnbC5jcmVhdGVQcm9ncmFtKCk7IGZvciAoY29uc3QgW3QsIHNdIG9mIFtbZ2wuVkVSVEVYX1NIQURFUiwgdnNdLCBbZ2wuRlJBR01FTlRfU0hBREVSLCBmc11dKSB7IGNvbnN0IGggPSBnbC5jcmVhdGVTaGFkZXIodCk7IGdsLnNoYWRlclNvdXJjZShoLCBzKTsgZ2wuY29tcGlsZVNoYWRlcihoKTsgZ2wuYXR0YWNoU2hhZGVyKHAsIGgpOyBpZiAoIWdsLmdldFNoYWRlclBhcmFtZXRlcihoLCBnbC5DT01QSUxFX1NUQVRVUykgJiYgIWdsLmlzQ29udGV4dExvc3QoKSkgdGhyb3cgbmV3IEVycm9yKGdsLmdldFNoYWRlckluZm9Mb2coaCkpOyB9XHJcbiAgICBnbC5saW5rUHJvZ3JhbShwKTsgaWYgKCFnbC5nZXRQcm9ncmFtUGFyYW1ldGVyKHAsIGdsLkxJTktfU1RBVFVTKSAmJiAhZ2wuaXNDb250ZXh0TG9zdCgpKSB0aHJvdyBuZXcgRXJyb3IoZ2wuZ2V0UHJvZ3JhbUluZm9Mb2cocCkpO1xyXG4gICAgY29uc3QgdSA9IHt9OyBmb3IgKGxldCBpID0gMCwgbiA9IGdsLmdldFByb2dyYW1QYXJhbWV0ZXIocCwgZ2wuQUNUSVZFX1VOSUZPUk1TKTsgaSA8IG47IGkrKykgeyBjb25zdCBrID0gZ2wuZ2V0QWN0aXZlVW5pZm9ybShwLCBpKS5uYW1lLnJlcGxhY2UoJ1swXScsICcnKTsgdVtrXSA9IGdsLmdldFVuaWZvcm1Mb2NhdGlvbihwLCBrKTsgfSByZXR1cm4geyBwLCB1IH07XHJcbiAgfTtcclxuICBjb25zdCBQUyA9IHByb2coVlNfTEFORCwgRlNfTEFORCksIFBEID0gcHJvZyhWU19EWU4sIEZTX0RZTiksIFBYID0gcHJvZyhWU19GWCwgRlNfRlgpLCBhbmlzbyA9IGdsLmdldEV4dGVuc2lvbignRVhUX3RleHR1cmVfZmlsdGVyX2FuaXNvdHJvcGljJyk7XHJcbiAgY29uc3QgbWVzaCA9ICh7IGgsIGJ1ZiwgSSB9KSA9PiB7XHJcbiAgICBjb25zdCB2YW8gPSBnbC5jcmVhdGVWZXJ0ZXhBcnJheSgpLCBidWZzID0gW2dsLmNyZWF0ZUJ1ZmZlcigpLCBnbC5jcmVhdGVCdWZmZXIoKV07IGdsLmJpbmRWZXJ0ZXhBcnJheSh2YW8pOyBnbC5iaW5kQnVmZmVyKGdsLkFSUkFZX0JVRkZFUiwgYnVmc1swXSk7IGdsLmJ1ZmZlckRhdGEoZ2wuQVJSQVlfQlVGRkVSLCBidWYsIGdsLlNUQVRJQ19EUkFXKTtcclxuICAgIGdsLmVuYWJsZVZlcnRleEF0dHJpYkFycmF5KDApOyBnbC52ZXJ0ZXhBdHRyaWJQb2ludGVyKDAsIDMsIGdsLlNIT1JULCB0cnVlLCAyMCwgMCk7IGdsLmVuYWJsZVZlcnRleEF0dHJpYkFycmF5KDEpOyBnbC52ZXJ0ZXhBdHRyaWJQb2ludGVyKDEsIDQsIGdsLkJZVEUsIHRydWUsIDIwLCA4KTtcclxuICAgIGdsLmVuYWJsZVZlcnRleEF0dHJpYkFycmF5KDIpOyBnbC52ZXJ0ZXhBdHRyaWJQb2ludGVyKDIsIGgudGFibGUgPyA0IDogMywgZ2wuVU5TSUdORURfQllURSwgdHJ1ZSwgMjAsIDEyKTtcclxuICAgIGlmICghaC50YWJsZSkgeyBnbC5lbmFibGVWZXJ0ZXhBdHRyaWJBcnJheSgzKTsgZ2wudmVydGV4QXR0cmliUG9pbnRlcigzLCAzLCBnbC5VTlNJR05FRF9CWVRFLCB0cnVlLCAyMCwgMTYpOyB9XHJcbiAgICBnbC5iaW5kQnVmZmVyKGdsLkVMRU1FTlRfQVJSQVlfQlVGRkVSLCBidWZzWzFdKTsgZ2wuYnVmZmVyRGF0YShnbC5FTEVNRU5UX0FSUkFZX0JVRkZFUiwgSSwgZ2wuU1RBVElDX0RSQVcpOyBnbC5iaW5kVmVydGV4QXJyYXkobnVsbCk7IHJldHVybiB7IHZhbywgaCwgYnVmcyB9O1xyXG4gIH07XHJcbiAgY29uc3QgcGljdHVyZSA9IGFzeW5jICh1cmwpID0+IHtcclxuICAgIGNvbnN0IHIgPSBhd2FpdCBmZXRjaCh1cmwpOyBpZiAoIXIub2spIHRocm93IG5ldyBFcnJvcih1cmwgKyAnICcgKyByLnN0YXR1cyk7IGNvbnN0IGIgPSBhd2FpdCBjcmVhdGVJbWFnZUJpdG1hcChhd2FpdCByLmJsb2IoKSwgeyBjb2xvclNwYWNlQ29udmVyc2lvbjogJ25vbmUnLCBwcmVtdWx0aXBseUFscGhhOiAnbm9uZScgfSksIHQgPSBnbC5jcmVhdGVUZXh0dXJlKCk7XHJcbiAgICBnbC5iaW5kVGV4dHVyZShnbC5URVhUVVJFXzJELCB0KTsgZ2wudGV4SW1hZ2UyRChnbC5URVhUVVJFXzJELCAwLCBnbC5SR0JBLCBnbC5SR0JBLCBnbC5VTlNJR05FRF9CWVRFLCBiKTsgZ2wuZ2VuZXJhdGVNaXBtYXAoZ2wuVEVYVFVSRV8yRCk7IGdsLnRleFBhcmFtZXRlcmkoZ2wuVEVYVFVSRV8yRCwgZ2wuVEVYVFVSRV9NSU5fRklMVEVSLCBnbC5MSU5FQVJfTUlQTUFQX0xJTkVBUik7IGdsLnRleFBhcmFtZXRlcmkoZ2wuVEVYVFVSRV8yRCwgZ2wuVEVYVFVSRV9XUkFQX1MsIGdsLkNMQU1QX1RPX0VER0UpOyBnbC50ZXhQYXJhbWV0ZXJpKGdsLlRFWFRVUkVfMkQsIGdsLlRFWFRVUkVfV1JBUF9ULCBnbC5DTEFNUF9UT19FREdFKTtcclxuICAgIGlmIChhbmlzbykgZ2wudGV4UGFyYW1ldGVyZihnbC5URVhUVVJFXzJELCBhbmlzby5URVhUVVJFX01BWF9BTklTT1RST1BZX0VYVCwgNCk7IGIuY2xvc2UoKTsgcmV0dXJuIHQ7XHJcbiAgfTtcclxuICBjb25zdCByb29tcyA9IHt9OyBsZXQgcGFydHMgPSBudWxsOyBjb25zdCBpbnN0ID0gZ2wuY3JlYXRlQnVmZmVyKCksIHF1YWRWYW8gPSBnbC5jcmVhdGVWZXJ0ZXhBcnJheSgpO1xyXG4gIGdsLmJpbmRWZXJ0ZXhBcnJheShxdWFkVmFvKTsgZ2wuYmluZEJ1ZmZlcihnbC5BUlJBWV9CVUZGRVIsIGdsLmNyZWF0ZUJ1ZmZlcigpKTsgZ2wuYnVmZmVyRGF0YShnbC5BUlJBWV9CVUZGRVIsIG5ldyBGbG9hdDMyQXJyYXkoWy0xLCAtMSwgMSwgLTEsIC0xLCAxLCAxLCAxXSksIGdsLlNUQVRJQ19EUkFXKTsgZ2wuZW5hYmxlVmVydGV4QXR0cmliQXJyYXkoMCk7IGdsLnZlcnRleEF0dHJpYlBvaW50ZXIoMCwgMiwgZ2wuRkxPQVQsIGZhbHNlLCAwLCAwKTsgZm9yIChsZXQgaSA9IDQ7IGkgPCA5OyBpKyspIHsgZ2wuZW5hYmxlVmVydGV4QXR0cmliQXJyYXkoaSk7IGdsLnZlcnRleEF0dHJpYkRpdmlzb3IoaSwgMSk7IH0gZ2wuYmluZFZlcnRleEFycmF5KG51bGwpO1xyXG4gIGxldCBWUCA9IG5ldyBGbG9hdDMyQXJyYXkoMTYpLCBleWUgPSBbMCwgMCwgMV07IGNvbnN0IGJhdGNoID0gbmV3IE1hcCgpLCBmeCA9IHsgZDogbmV3IEZsb2F0MzJBcnJheSgyMCAqIDI1NiksIG46IDAgfTtcclxuICBjb25zdCBidWNrZXQgPSAoaykgPT4geyBsZXQgYiA9IGJhdGNoLmdldChrKTsgaWYgKCFiKSBiYXRjaC5zZXQoaywgKGIgPSB7IGQ6IG5ldyBGbG9hdDMyQXJyYXkoMTYgKiAzMiksIG46IDAgfSkpOyByZXR1cm4gYjsgfTtcclxuICBjb25zdCBFID0ge1xyXG4gICAgZ2wsIHJvb21zLCBnZXQgdnAoKSB7IHJldHVybiBWUDsgfSwgc3RhdHM6IHsgZHJhd3M6IDAsIHRyaXM6IDAgfSxcclxuICAgIGFzeW5jIHJvb20oaWQsIGJhc2UsIHYgPSAnJykgeyBjb25zdCBbZCwgbG0sIGxuXSA9IGF3YWl0IFByb21pc2UuYWxsKFt1bnBhY2soYCR7YmFzZX0ke2lkfS5iaW4ke3Z9YCksIHBpY3R1cmUoYCR7YmFzZX0ke2lkfS53ZWJwJHt2fWApLCBwaWN0dXJlKGAke2Jhc2V9JHtpZH0tZGF5LndlYnAke3Z9YCldKSwgbSA9IG1lc2goZCksIHAgPSBkLmgucHJvYmVzLCBvbiA9IFtdLCBvZmYgPSBbXTsgZm9yIChsZXQgaSA9IDA7IGkgPCBwLmxlbmd0aDsgaSArPSA2KSB7IG9uLnB1c2gocFtpXSwgcFtpICsgMV0sIHBbaSArIDJdKTsgb2ZmLnB1c2gocFtpICsgM10sIHBbaSArIDRdLCBwW2kgKyA1XSk7IH0gcm9vbXNbaWRdID0geyAuLi5tLCBsbSwgbG4sIGRyb3AoKSB7IGZvciAoY29uc3QgYiBvZiBtLmJ1ZnMpIGdsLmRlbGV0ZUJ1ZmZlcihiKTsgZ2wuZGVsZXRlVmVydGV4QXJyYXkobS52YW8pOyBnbC5kZWxldGVUZXh0dXJlKGxtKTsgZ2wuZGVsZXRlVGV4dHVyZShsbik7IGRlbGV0ZSByb29tc1tpZF07IH0sIG9uOiBuZXcgRmxvYXQzMkFycmF5KG9uKSwgb2ZmOiBuZXcgRmxvYXQzMkFycmF5KG9mZikgfTsgfSxcclxuICAgIGFzeW5jIHBhcnRzKHVybCkgeyBwYXJ0cyA9IG1lc2goYXdhaXQgdW5wYWNrKHVybCkpOyBnbC5iaW5kVmVydGV4QXJyYXkocGFydHMudmFvKTsgZ2wuYmluZEJ1ZmZlcihnbC5BUlJBWV9CVUZGRVIsIGluc3QpOyBmb3IgKGxldCBpID0gNDsgaSA8IDg7IGkrKykgeyBnbC5lbmFibGVWZXJ0ZXhBdHRyaWJBcnJheShpKTsgZ2wudmVydGV4QXR0cmliRGl2aXNvcihpLCAxKTsgfSBnbC5iaW5kVmVydGV4QXJyYXkobnVsbCk7IH0sXHJcbiAgICBnZXQgcmVhZHkoKSB7IHJldHVybiAhIXBhcnRzOyB9LFxyXG4gICAgc2l6ZSh3LCBoKSB7IGlmIChjYW52YXMud2lkdGggIT09IHcgfHwgY2FudmFzLmhlaWdodCAhPT0gaCkgeyBjYW52YXMud2lkdGggPSB3OyBjYW52YXMuaGVpZ2h0ID0gaDsgfSB9LFxyXG4gICAgLy8gdGhlIGNhbWVyYSBmaXJzdCwgc28gY2FsbGVycyBjYW4gcHJvamVjdCB3aXRoIEUudnAgYmVmb3JlIGFueXRoaW5nIGlzIGRyYXduXHJcbiAgICBhaW0oY2FtKSB7IGV5ZSA9IGNhbS5leWU7IFZQID0gdmlld1Byb2ooY2FtLmV5ZSwgY2FtLmF0LCBjYW0uZm92LCBjYW52YXMud2lkdGggLyBjYW52YXMuaGVpZ2h0LCBjYW0uc3gsIGNhbS5zeSk7IH0sXHJcbiAgICBiZWdpbigpIHsgRS5zdGF0cy5kcmF3cyA9IEUuc3RhdHMudHJpcyA9IDA7IGdsLnZpZXdwb3J0KDAsIDAsIGNhbnZhcy53aWR0aCwgY2FudmFzLmhlaWdodCk7IGdsLmVuYWJsZShnbC5ERVBUSF9URVNUKTsgZ2wuZW5hYmxlKGdsLkNVTExfRkFDRSk7IGdsLmRpc2FibGUoZ2wuQkxFTkQpOyBnbC5kZXB0aE1hc2sodHJ1ZSk7IGdsLmNsZWFyKGdsLkNPTE9SX0JVRkZFUl9CSVQgfCBnbC5ERVBUSF9CVUZGRVJfQklUKTsgfSxcclxuICAgIC8vIHcgPSB7IHJvbGw6IFs0XSwgZnJvbnQsIHdhbGtlZCwgaW5rIH1cclxuICAgIGxhbmQoaWQsIHosIHcsIHNpemUpIHtcclxuICAgICAgY29uc3QgciA9IHJvb21zW2lkXTsgaWYgKCFyKSByZXR1cm47IGNvbnN0IHsgdSwgcCB9ID0gUFMsIGggPSByLmg7IGdsLnVzZVByb2dyYW0ocCk7IGdsLnVuaWZvcm1NYXRyaXg0ZnYodS5WUCwgZmFsc2UsIFZQKTsgZ2wudW5pZm9ybTNmdih1LkMsIGguYyk7IGdsLnVuaWZvcm0zZnYodS5TLCBoLnMpOyBnbC51bmlmb3JtMWYodS5aLCB6KTsgZ2wudW5pZm9ybTRmdih1LlIsIHcucm9sbCk7IGdsLnVuaWZvcm0xZih1LkYsIHcuZnJvbnQpOyBnbC51bmlmb3JtMWYodS5LLCB3LndhbGtlZCk7IGdsLnVuaWZvcm0yZnYodS5ELCBzaXplKTsgZ2wudW5pZm9ybTNmdih1LklOSywgdy5pbmspO1xyXG4gICAgICBnbC5hY3RpdmVUZXh0dXJlKGdsLlRFWFRVUkUwKTsgZ2wuYmluZFRleHR1cmUoZ2wuVEVYVFVSRV8yRCwgci5sbSk7IGdsLnVuaWZvcm0xaSh1LkxNLCAwKTsgZ2wuYWN0aXZlVGV4dHVyZShnbC5URVhUVVJFMSk7IGdsLmJpbmRUZXh0dXJlKGdsLlRFWFRVUkVfMkQsIHIubG4pOyBnbC51bmlmb3JtMWkodS5MTiwgMSk7XHJcbiAgICAgIGdsLmJpbmRWZXJ0ZXhBcnJheShyLnZhbyk7IGdsLmRyYXdFbGVtZW50cyhnbC5UUklBTkdMRVMsIGguaSwgZ2wuVU5TSUdORURfU0hPUlQsIDApOyBFLnN0YXRzLmRyYXdzKys7IEUuc3RhdHMudHJpcyArPSBoLmkgLyAzO1xyXG4gICAgfSxcclxuICAgIHB1dChwYXJ0LCBtLCBjID0gWzEsIDEsIDFdLCBnbG93ID0gMCkgeyBjb25zdCBiID0gYnVja2V0KHBhcnQpOyBpZiAoYi5uICogMTYgPT09IGIuZC5sZW5ndGgpIHsgY29uc3QgZCA9IG5ldyBGbG9hdDMyQXJyYXkoYi5kLmxlbmd0aCAqIDIpOyBkLnNldChiLmQpOyBiLmQgPSBkOyB9IGNvbnN0IG8gPSBiLm4rKyAqIDE2LCBkID0gYi5kOyBmb3IgKGxldCBpID0gMDsgaSA8IDEyOyBpKyspIGRbbyArIGldID0gbVtpXTsgZFtvICsgMTJdID0gY1swXTsgZFtvICsgMTNdID0gY1sxXTsgZFtvICsgMTRdID0gY1syXTsgZFtvICsgMTVdID0gZ2xvdzsgfSxcclxuICAgIC8vIGRyYXcgZXZlcnl0aGluZyBwdXQoKSBzaW5jZSB0aGUgbGFzdCBmbHVzaCwgbGl0IGJ5IHRoZSBwcm9iZXMgb2Ygb25lIHBhbmVsIChkYXkgPSBwbGFpbiBkYXlsaWdodClcclxuICAgIGZsdXNoKGlkLCBkYXkpIHtcclxuICAgICAgY29uc3QgciA9IHJvb21zW2lkXSA/PyBPYmplY3QudmFsdWVzKHJvb21zKVswXTsgaWYgKCFwYXJ0cyB8fCAhcikgeyBmb3IgKGNvbnN0IGIgb2YgYmF0Y2gudmFsdWVzKCkpIGIubiA9IDA7IHJldHVybjsgfSBjb25zdCB7IHUgfSA9IFBELCBoID0gcGFydHMuaDtcclxuICAgICAgZ2wudXNlUHJvZ3JhbShQRC5wKTsgZ2wudW5pZm9ybU1hdHJpeDRmdih1LlZQLCBmYWxzZSwgVlApOyBnbC51bmlmb3JtM2Z2KHUuQywgaC5jKTsgZ2wudW5pZm9ybTNmdih1LlMsIGgucyk7IGdsLnVuaWZvcm0zZnYodS5QQSwgZGF5ID8gci5vZmYgOiByLm9uKTsgZ2wudW5pZm9ybTNmdih1LkUsIGV5ZSk7IGdsLmJpbmRWZXJ0ZXhBcnJheShwYXJ0cy52YW8pOyBnbC5iaW5kQnVmZmVyKGdsLkFSUkFZX0JVRkZFUiwgaW5zdCk7XHJcbiAgICAgIGZvciAoY29uc3QgW25hbWUsIGJdIG9mIGJhdGNoKSB7XHJcbiAgICAgICAgaWYgKCFiLm4pIGNvbnRpbnVlOyBjb25zdCB0ID0gaC50YWJsZVtuYW1lXTsgaWYgKCF0KSB7IGNvbnNvbGUud2Fybignbm8gcGFydCcsIG5hbWUpOyBiLm4gPSAwOyBjb250aW51ZTsgfVxyXG4gICAgICAgIGdsLmJ1ZmZlckRhdGEoZ2wuQVJSQVlfQlVGRkVSLCBiLmQuc3ViYXJyYXkoMCwgYi5uICogMTYpLCBnbC5TVFJFQU1fRFJBVyk7IGZvciAobGV0IGkgPSAwOyBpIDwgNDsgaSsrKSBnbC52ZXJ0ZXhBdHRyaWJQb2ludGVyKDQgKyBpLCA0LCBnbC5GTE9BVCwgZmFsc2UsIDY0LCBpICogMTYpO1xyXG4gICAgICAgIGdsLmRyYXdFbGVtZW50c0luc3RhbmNlZChnbC5UUklBTkdMRVMsIHRbMV0sIGdsLlVOU0lHTkVEX1NIT1JULCB0WzBdICogMiwgYi5uKTsgRS5zdGF0cy5kcmF3cysrOyBFLnN0YXRzLnRyaXMgKz0gKHRbMV0gLyAzKSAqIGIubjsgYi5uID0gMDtcclxuICAgICAgfVxyXG4gICAgfSxcclxuICAgIC8vIHNvZnQgc2hhZG93cyAoa2luZCAwKSwgbGlnaHQgY29uZXMgKDEpLCByaW5ncyAoMiksIHNvZnQgYm94ZXMgKDMpLiBhID0gMSBjb3ZlcnMsIGEgPSAwIGFkZHMgbGlnaHRcclxuICAgIGdsb3cobSwgcmdiLCBhLCBraW5kLCBwMSwgcDIsIHN0cmVuZ3RoKSB7IGlmIChmeC5uID09PSAyNTYpIHJldHVybjsgY29uc3QgbyA9IGZ4Lm4rKyAqIDIwLCBkID0gZnguZDsgZm9yIChsZXQgaSA9IDA7IGkgPCAxMjsgaSsrKSBkW28gKyBpXSA9IG1baV07IGRbbyArIDEyXSA9IHJnYlswXTsgZFtvICsgMTNdID0gcmdiWzFdOyBkW28gKyAxNF0gPSByZ2JbMl07IGRbbyArIDE1XSA9IGE7IGRbbyArIDE2XSA9IGtpbmQ7IGRbbyArIDE3XSA9IHAxOyBkW28gKyAxOF0gPSBwMjsgZFtvICsgMTldID0gc3RyZW5ndGg7IH0sXHJcbiAgICBmbHVzaEZ4KCkge1xyXG4gICAgICBpZiAoIWZ4Lm4pIHJldHVybjsgZ2wudXNlUHJvZ3JhbShQWC5wKTsgZ2wudW5pZm9ybU1hdHJpeDRmdihQWC51LlZQLCBmYWxzZSwgVlApOyBnbC5iaW5kVmVydGV4QXJyYXkocXVhZFZhbyk7IGdsLmJpbmRCdWZmZXIoZ2wuQVJSQVlfQlVGRkVSLCBpbnN0KTsgZ2wuYnVmZmVyRGF0YShnbC5BUlJBWV9CVUZGRVIsIGZ4LmQuc3ViYXJyYXkoMCwgZngubiAqIDIwKSwgZ2wuU1RSRUFNX0RSQVcpOyBmb3IgKGxldCBpID0gMDsgaSA8IDU7IGkrKykgZ2wudmVydGV4QXR0cmliUG9pbnRlcig0ICsgaSwgNCwgZ2wuRkxPQVQsIGZhbHNlLCA4MCwgaSAqIDE2KTtcclxuICAgICAgZ2wuZW5hYmxlKGdsLkJMRU5EKTsgZ2wuYmxlbmRGdW5jKGdsLk9ORSwgZ2wuT05FX01JTlVTX1NSQ19BTFBIQSk7IGdsLmRlcHRoTWFzayhmYWxzZSk7IGdsLmRpc2FibGUoZ2wuQ1VMTF9GQUNFKTsgZ2wuZHJhd0FycmF5c0luc3RhbmNlZChnbC5UUklBTkdMRV9TVFJJUCwgMCwgNCwgZngubik7IGdsLmVuYWJsZShnbC5DVUxMX0ZBQ0UpOyBnbC5kZXB0aE1hc2sodHJ1ZSk7IGdsLmRpc2FibGUoZ2wuQkxFTkQpOyBFLnN0YXRzLmRyYXdzKys7IGZ4Lm4gPSAwO1xyXG4gICAgfSxcclxuICB9O1xyXG4gIHJldHVybiBFO1xyXG59XHJcbi8vIHRoZSBzYW1lIGN1cnZlIG9uIHRoZSBDUFUsIGZvciB0aGluZ3MgdGhhdCBzdGFuZCBvbiB0aGUgcGFwZXJcclxuZXhwb3J0IGNvbnN0IHJpc2VBdCA9IChSLCB6KSA9PiB7IGNvbnN0IGQgPSBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCAoeiAtIFJbMF0gLSBSWzFdKSAvIFJbMl0pKSwgdSA9IGQgLSAxLCBlID0gTWF0aC5taW4oMSwgTWF0aC5tYXgoMCwgKFJbM10gLSB6KSAvIDMpKTsgcmV0dXJuICgxICsgMi40ICogdSAqIHUgKiB1ICsgMS40ICogdSAqIHUpICogZSAqIGUgKiAoMyAtIDIgKiBlKTsgfTtcclxuIiwgIi8vIFdoZXJlIHRoZSBjYW1lcmEsIHRoZSByb2xsIGFuZCB0aGUgY29sb3VyIGFyZSBmb3IgYW55IHBvaW50IHMgb2YgdGhlIHdhbGsgKDMuNSA9IGhhbGZ3YXkgZnJvbSBjaGFwdGVyIDMgdG8gNCkuXHJcbmltcG9ydCB7IEwsIFcgfSBmcm9tICcuL21hcC5qcyc7XHJcbmltcG9ydCB7IGNsYW1wLCBtaXggfSBmcm9tICcuL21hdGguanMnO1xyXG5leHBvcnQgY29uc3QgRk9WID0gMC40MjtcclxuLy8gdiA9IHsgc3Bhbjogd29ybGQgaGVpZ2h0IGluIHZpZXcsIHN4LCBzeTogbGVucyBzaGlmdCwgcGl0Y2gsIHlhdywgeDogYWltIH1cclxuZXhwb3J0IGZ1bmN0aW9uIGNhbWVyYShzLCB2KSB7XHJcbiAgY29uc3QgeiA9IC0ocyAqIEwgKyAodi56ID8/IDkuNCkpLCBkID0gdi5zcGFuIC8gMiAvIE1hdGgudGFuKEZPViAvIDIpLCBwID0gdi5waXRjaCA/PyAwLjc0LCB5ID0gdi55YXcgPz8gMCwgYXQgPSBbdi54ID8/IDAsIHYueSA/PyAwLjYsIHpdO1xyXG4gIHJldHVybiB7IGF0LCBleWU6IFthdFswXSArIE1hdGguc2luKHkpICogTWF0aC5jb3MocCkgKiBkLCBhdFsxXSArIE1hdGguc2luKHApICogZCwgYXRbMl0gKyBNYXRoLmNvcyh5KSAqIE1hdGguY29zKHApICogZF0sIGZvdjogRk9WLCBzeDogdi5zeCA/PyAwLCBzeTogdi5zeSA/PyAwIH07XHJcbn1cclxuLy8gaG93IG11Y2ggcGFwZXIgaXMgc3RpbGwgcm9sbGVkIHVwLCBhbmQgd2hlcmUgdGhlIHJvbGwgdG91Y2hlcyB0aGUgdGFibGUuIG9wZW46IDAuLjEsIHRoZSBvcGVuaW5nIHNob3RcclxuZXhwb3J0IGNvbnN0IHJvbGwgPSAocywgbiwgb3BlbiA9IDEpID0+IHsgY29uc3QgeiA9IC0ocyAqIEwgKyBMICsgNS40KSwgZW5kID0gLShuICogTCkgKyAyLjUsIHp6ID0gTWF0aC5tYXgoeiwgZW5kKSwgbGVmdCA9IGNsYW1wKCh6eiArIG4gKiBMKSAvIChuICogTCkpOyByZXR1cm4geyB6OiBvcGVuIDwgMSA/IG1peCgxLjIsIHp6LCBvcGVuKSA6IHp6LCByOiAwLjMgKyAwLjU1ICogTWF0aC5zcXJ0KGxlZnQpIH07IH07XHJcbmV4cG9ydCBjb25zdCB3b3JsZCA9IChzLCBuLCB3YWxrZWQsIG9wZW4gPSAxLCBuZWFyID0gMS4zKSA9PiAoeyByb2xsOiBbcm9sbChzLCBuLCBvcGVuKS56LCAwLjcsIDUuNiwgLShzICogTCkgKyBuZWFyXSwgZnJvbnQ6IG9wZW4gPCAxID8gbWl4KDIsIC0ocyAqIEwgKyBMIC0gMC42KSwgY2xhbXAob3BlbiAqIDEuMjUgLSAwLjI1KSkgOiAtKHMgKiBMICsgTCAtIDAuNiksIHdhbGtlZCwgaW5rOiBbMC4xMywgMC4xNywgMC4yOV0gfSk7XHJcbmV4cG9ydCB7IFcsIEwgfTtcclxuIiwgIi8vIFRoZSB0d28gd2Fsa2Vycy4gQmVhbiBib2R5IGFuZCBub29kbGUgbGltYnMgZm9yIEFyeWFuLCBhIHNtYWxsIHRpbiByb2JvdCB0aGF0XG4vLyBnYWlucyBvbmUgcGFydCBwZXIgY2hhcHRlci4gQm90aCBhcmUgcG9zZWQgZXZlcnkgZnJhbWUgZnJvbSBhIGZldyBudW1iZXJzLlxuaW1wb3J0IHsgdHJzLCBtdWwsIGFwcGx5LCByb2QsIG1peCwgY2xhbXAsIGhleExpbiB9IGZyb20gJy4vbWF0aC5qcyc7XG5jb25zdCBJTksgPSBbMC4wNTUsIDAuMDc1LCAwLjJdLCBZRUwgPSBoZXhMaW4oJyNmZmM0MmUnKTtcbmV4cG9ydCBjb25zdCBWRVJNSUxJT04gPSBoZXhMaW4oJyNmMDQ0MmInKTtcblxuLy8gTmFtZWQgcG9zZXM6IGhhbmRzIGFuZCBmZWV0IGluIGJvZHkgc3BhY2UsIHRpbHQgPSBob3cgZmFyIGhlIGxpZXMgb24gaGlzIHNpZGVcbmNvbnN0IFAgPSB7XG4gIGhhbmc6IHsgdDogMS4xMiwgaDogW1stMC45OCwgMC4zNiwgMC4yXSwgWzAuOTIsIDAuNSwgMC4yNV1dLCBmOiBbWy0wLjQyLCAtMS4xMiwgMC4xXSwgWzAuMzQsIC0xLjIsIDAuMDVdXSB9LFxuICB1cDogeyB0OiAwLjA1LCBoOiBbWy0wLjYyLCAxLjEyLCAwLjJdLCBbMC42MiwgMS4xMiwgMC4yXV0sIGY6IFtbLTAuMjQsIC0xLjA4LCAwLjA4XSwgWzAuMjYsIC0xLjAyLCAwLjA1XV0gfSxcbiAgc25lYWs6IHsgdDogMC4xOCwgaDogW1stMC41LCAwLjIsIDAuNjJdLCBbMC41MiwgMC4yOCwgMC42Nl1dLCBmOiBbWy0wLjM0LCAtMS4wLCAwLjEyXSwgWzAuNDIsIC0wLjg2LCAwLjFdXSB9LFxuICByZWFjaDogeyB0OiAwLjU1LCBoOiBbWy0wLjgsIC0wLjEsIDAuMl0sIFsxLjAyLCAwLjQyLCAwLjNdXSwgZjogW1stMC41LCAtMS4wMiwgMC4wMl0sIFswLjAyLCAtMS4xNiwgMC4xXV0gfSxcbiAgc2hydWc6IHsgdDogMC4wMiwgaDogW1stMC44NiwgMC4xMiwgMC4zMl0sIFswLjg2LCAwLjEyLCAwLjMyXV0sIGY6IFtbLTAuMjIsIC0xLjEsIDAuMDZdLCBbMC4yMiwgLTEuMSwgMC4wNl1dIH0sXG4gIHBob25lOiB7IHQ6IDAuMTIsIGg6IFtbLTAuNiwgLTAuMjUsIDAuM10sIFswLjUsIDAuNSwgMC42Nl1dLCBmOiBbWy0wLjI0LCAtMS4wOCwgMC4wNV0sIFswLjI2LCAtMS4wMiwgMC4wOF1dIH0sXG4gIHByZXNzOiB7IHQ6IDAuMSwgaDogW1stMC41NSwgLTAuMSwgMC4zXSwgWzEuMCwgMC4zLCAtMC4xXV0sIGY6IFtbLTAuMjEsIC0wLjk4LCAwLjA0XSwgWzAuMjEsIC0wLjk4LCAwLjA0XV0gfSxcbiAgdGFrZTogeyB0OiAwLjA4LCBoOiBbWy0wLjksIDAuNjYsIDAuMDVdLCBbMC41NSwgLTAuMSwgMC4zXV0sIGY6IFtbLTAuMjEsIC0wLjk4LCAwLjA0XSwgWzAuMjEsIC0wLjk4LCAwLjA0XV0gfSxcbiAgY2F1Z2h0OiB7IHQ6IDAuMDIsIGg6IFtbLTAuNjgsIDAuNzIsIDAuMTZdLCBbMC42OCwgMC43MiwgMC4xNl1dLCBmOiBbWy0wLjI0LCAtMC45OCwgMC4wNF0sIFswLjI0LCAtMC45OCwgMC4wNF1dIH0sXG4gIHN0ZWVyOiB7IHQ6IDAuMDQsIGg6IFtbMC42MiwgMC40MiwgMC4zNF0sIFswLjk4LCAwLjYyLCAtMC4wMl1dLCBmOiBbWy0wLjIxLCAtMC45OCwgMC4wNF0sIFswLjIxLCAtMC45OCwgMC4wNF1dIH0sXG4gIGhvbGQ6IHsgdDogMCwgaDogW1stMC40MiwgMS4xMiwgMC4yNF0sIFswLjQyLCAxLjEyLCAwLjI0XV0sIGY6IFtbLTAuMjEsIC0wLjk4LCAwLjA0XSwgWzAuMjEsIC0wLjk4LCAwLjA0XV0gfSxcbiAgY2hlZXI6IHsgdDogMCwgaDogW1stMC42MiwgMC45NSwgMC4yXSwgWzAuNjIsIDAuOTUsIDAuMl1dLCBmOiBbWy0wLjIxLCAtMC45OCwgMC4wNF0sIFswLjIxLCAtMC45OCwgMC4wNF1dIH0sXG4gIHN0YW5kOiB7IHQ6IDAsIGg6IFtbLTAuNiwgLTAuMywgMC4yXSwgWzAuNiwgLTAuMywgMC4yXV0sIGY6IFtbLTAuMjEsIC0wLjk4LCAwLjA0XSwgWzAuMjEsIC0wLjk4LCAwLjA0XV0gfSxcbn07XG5jb25zdCBMMyA9IChhLCBiLCBrKSA9PiBbbWl4KGFbMF0sIGJbMF0sIGspLCBtaXgoYVsxXSwgYlsxXSwgayksIG1peChhWzJdLCBiWzJdLCBrKV07XG5leHBvcnQgY29uc3QgYmxlbmQgPSAoYSwgYiwgaykgPT4geyBhID0gdHlwZW9mIGEgPT09ICdzdHJpbmcnID8gUFthXSA6IGE7IGIgPSB0eXBlb2YgYiA9PT0gJ3N0cmluZycgPyBQW2JdIDogYjsgcmV0dXJuIHsgdDogbWl4KGEudCwgYi50LCBrKSwgaDogW0wzKGEuaFswXSwgYi5oWzBdLCBrKSwgTDMoYS5oWzFdLCBiLmhbMV0sIGspXSwgZjogW0wzKGEuZlswXSwgYi5mWzBdLCBrKSwgTDMoYS5mWzFdLCBiLmZbMV0sIGspXSB9OyB9O1xuXG4vLyB0aGUgc2FtZSBwb3NlIHdpdGggYm90aCBmZWV0IG9uIHRoZSBmbG9vclxuZXhwb3J0IGNvbnN0IGdyb3VuZCA9IChwLCBrKSA9PiB7IHAgPSB0eXBlb2YgcCA9PT0gJ3N0cmluZycgPyBQW3BdIDogcDsgcmV0dXJuIHsgdDogbWl4KHAudCwgTWF0aC5taW4ocC50LCAwLjYpICogMC4xOCwgayksIGg6IHAuaCwgZjogW0wzKHAuZlswXSwgUC5zdGFuZC5mWzBdLCBrKSwgTDMocC5mWzFdLCBQLnN0YW5kLmZbMV0sIGspXSB9OyB9O1xuLy8gb25lIHN0ZXAgb2YgYSB0cm90OiBmZWV0IHN3aW5nLCBoYW5kcyBzd2luZyBhZ2FpbnN0IHRoZW1cbmV4cG9ydCBjb25zdCBzdHJpZGUgPSAocCwgYSwgaykgPT4geyBjb25zdCBzID0gTWF0aC5zaW4oYSksIGMgPSBNYXRoLmNvcyhhKSwgdXAgPSAodikgPT4gTWF0aC5tYXgoMCwgdikgKiAwLjI0ICogazsgcmV0dXJuIHsgdDogcC50LCBoOiBbW3AuaFswXVswXSwgcC5oWzBdWzFdLCBwLmhbMF1bMl0gLSBzICogMC4zICoga10sIFtwLmhbMV1bMF0sIHAuaFsxXVsxXSwgcC5oWzFdWzJdICsgcyAqIDAuMyAqIGtdXSwgZjogW1twLmZbMF1bMF0sIHAuZlswXVsxXSArIHVwKGMpLCBwLmZbMF1bMl0gKyBzICogMC40ICoga10sIFtwLmZbMV1bMF0sIHAuZlsxXVsxXSArIHVwKC1jKSwgcC5mWzFdWzJdIC0gcyAqIDAuNCAqIGtdXSB9OyB9O1xuXG4vLyB0d28tYm9uZSBsaW1iIHRocm91Z2ggYSBzb2Z0IGVsYm93XG5mdW5jdGlvbiBsaW1iKEUsIE0sIGEsIGIsIGxlbiwgYmVuZCwgciwgYywgZW5kUGFydCwgZW5kUm90KSB7XG4gIGNvbnN0IGR4ID0gYlswXSAtIGFbMF0sIGR5ID0gYlsxXSAtIGFbMV0sIGR6ID0gYlsyXSAtIGFbMl0sIGQgPSBNYXRoLmh5cG90KGR4LCBkeSwgZHopIHx8IDFlLTUsIHEgPSBNYXRoLm1pbihkLCBsZW4gKiAwLjk5OSksIGsgPSBxIC8gZDtcbiAgY29uc3QgZSA9IFthWzBdICsgZHggKiBrLCBhWzFdICsgZHkgKiBrLCBhWzJdICsgZHogKiBrXSwgcyA9IE1hdGguc3FydChNYXRoLm1heCgwLCAobGVuICogbGVuIC0gcSAqIHEpIC8gNCkpICogMC45O1xuICBjb25zdCBtID0gWyhhWzBdICsgZVswXSkgLyAyICsgYmVuZFswXSAqIHMsIChhWzFdICsgZVsxXSkgLyAyICsgYmVuZFsxXSAqIHMsIChhWzJdICsgZVsyXSkgLyAyICsgYmVuZFsyXSAqIHNdO1xuICBFLnB1dCgncm9kJywgbXVsKE0sIHJvZChhLCBtLCByKSksIGMpOyBFLnB1dCgncm9kJywgbXVsKE0sIHJvZChtLCBlLCByICogMC45NCkpLCBjKTsgRS5wdXQoJ2JhbGwnLCBtdWwoTSwgdHJzKG1bMF0sIG1bMV0sIG1bMl0sIDAsIDAsIDAsIHIpKSwgYyk7XG4gIEUucHV0KGVuZFBhcnQsIG11bChNLCB0cnMoZVswXSwgZVsxXSwgZVsyXSwgLi4uZW5kUm90KSkpO1xufVxuXG4vLyBvOiB7IHgseSx6LCB5YXcsIHN3aW5nLCBwb3NlLCB0LCBsb29rOlt4LHldLCBmZWFyIDAuLjEsIHN0aWxsLCB3aG8gfVxuZXhwb3J0IGZ1bmN0aW9uIHBlcnNvbihFLCBvKSB7XG4gIGNvbnN0IHdobyA9IG8ud2hvID8/ICdhcnlhbicsIHQgPSBvLnQsIHcgPSBvLnN0aWxsID8gMCA6IDEsIHAgPSB0eXBlb2Ygby5wb3NlID09PSAnc3RyaW5nJyA/IFBbby5wb3NlXSA6IG8ucG9zZSwgd29iID0gTWF0aC5zaW4odCAqIDIuMSkgKiAwLjA2ICogdyAqICgwLjQgKyBwLnQpO1xuICBjb25zdCBNID0gbXVsKG8uYXQgPz8gdHJzKG8ueCwgby55LCBvLnosIDAsIG8ueWF3ID8/IDAsIChvLnN3aW5nID8/IDApKSwgdHJzKDAsIDAsIDAsIDAsIDAsIHAudCArIHdvYiwgby5zID8/IDEpKTtcbiAgRS5wdXQod2hvLCBNKTtcbiAgY29uc3Qga2ljayA9IChpLCBhKSA9PiBNYXRoLnNpbih0ICogMy4xICsgaSAqIDIuMikgKiBhICogdyAqICgwLjI1ICsgcC50ICogMC43NSArIChvLmZlYXIgPz8gMCkgKiAxLjYpLCBjID0gby5zbGVldmUgPz8gWUVMO1xuICBmb3IgKGNvbnN0IGkgb2YgWzAsIDFdKSB7XG4gICAgY29uc3QgcyA9IGkgPyAxIDogLTEsIGggPSBwLmhbaV0sIGYgPSBwLmZbaV07XG4gICAgbGltYihFLCBNLCBbMC4zNyAqIHMsIDAuMDYsIDAuMDVdLCBbaFswXSArIGtpY2soaSwgMC4wNSksIGhbMV0gKyBraWNrKGkgKyAzLCAwLjA5KSwgaFsyXV0sIDAuODIsIFswLjM1ICogcywgLTAuOCwgLTAuMzVdLCAwLjA4NSwgYywgby5oYW5kID8/ICdoYW5kJywgWzAsIDAsIGkgPyAtMC41IDogMC41LCBzLCAxLCAxXS5zbGljZSgwLCAzKSk7XG4gICAgbGltYihFLCBNLCBbMC4yICogcywgLTAuNSwgMC4wMl0sIFtmWzBdICsga2ljayhpICsgMSwgMC4wNyksIGZbMV0gKyBraWNrKGkgKyA1LCAwLjA1KSwgZlsyXV0sIDAuNzIsIFswLjI1ICogcywgMC4xLCAwLjldLCAwLjEsIG8ubGVncyA/PyBJTkssIG8uZm9vdCA/PyAnZm9vdCcsIFtwLnQgPiAwLjQgPyAwLjUgOiAwLCAwLjE4ICogcywgMF0pO1xuICB9XG4gIGNvbnN0IEwgPSBvLmxvb2sgPz8gWzAsIDBdLCBibGluayA9ICFvLnN0aWxsICYmICh0ICogMC4zMSkgJSAxID4gMC45NzUgPyAwLjEyIDogMSwgYmlnID0gMSArIChvLmZlYXIgPz8gMCkgKiAwLjM1O1xuICBpZiAoIW8ubm9FeWVzKSBmb3IgKGNvbnN0IHMgb2YgWy0xLCAxXSkgRS5wdXQoJ3B1cGlsJywgbXVsKE0sIHRycygwLjE1NSAqIHMgKyBjbGFtcChMWzBdLCAtMSwgMSkgKiAwLjA1LCAoby5leWVZID8/IDAuNDcpICsgY2xhbXAoTFsxXSwgLTEsIDEpICogMC4wNDUsIDAuMzg1LCAwLCAwLjMgKiBzLCAwLCAwLjA1NSAqIGJpZywgMC4wNzUgKiBiaWcgKiBibGluaywgMC4wMykpKTtcbiAgcmV0dXJuIE07XG59XG5leHBvcnQgZnVuY3Rpb24gYXJ5YW4oRSwgbykgeyBjb25zdCBNID0gcGVyc29uKEUsIG8pOyBFLnB1dChvLnBhY2sgPyAncGFjaycgOiAnc2F0Y2hlbCcsIE0pOyByZXR1cm4gTTsgfVxuXG4vLyBvOiB7IHgsIHksIHosIHlhdywgcywgdCwgbjogaG93IG1hbnkgY2hhcHRlcnMgaXQgaGFzIGxlYXJuZWQsIHN0ZXAsIGs6IHdhbGtpbmcgMC4uMSwgbG9vaywgcGFpbnQsIHNodXQ6IGV5ZSBjbG9zZWQgMC4uMSwgYXJtcyB9XG5leHBvcnQgZnVuY3Rpb24gcm9ib3QoRSwgbykge1xuICBjb25zdCB0ID0gby50LCBrID0gby5rID8/IDAsIGEgPSBvLnN0ZXAgPz8gMCwgbiA9IG8uZnJpZW5kID8gMy41IDogby5uLCBjID0gby5wYWludCA/PyBWRVJNSUxJT04sIGJvYiA9IE1hdGguYWJzKE1hdGguc2luKGEpKSAqIDAuMDUgKiBrICsgKG4gPyBNYXRoLnNpbih0ICogMi40KSAqIDAuMDEyIDogMCksIGRlYWQgPSBuIDwgMTtcbiAgY29uc3QgTSA9IG11bCh0cnMoby54LCBvLnksIG8ueiwgMCwgby55YXcgPz8gMCwgMCwgby5zID8/IDEpLCB0cnMoMCwgMC42MiArIGJvYiAtIChvLnRpbHQgPyAwLjMgKiBNYXRoLnNpbihvLnRpbHQpIDogMCksIDAsIDAsIDAsIE1hdGguc2luKGEpICogMC4wNSAqIGsgKyAoby50aWx0ID8/IDApKSk7XG4gIGZvciAoY29uc3QgaSBvZiBbMCwgMV0pIHsgY29uc3QgcyA9IGkgPyAxIDogLTEsIHEgPSBNYXRoLnNpbihhICsgaSAqIE1hdGguUEkpLCBmID0gWzAuMTggKiBzLCAtMC41IC0gYm9iICsgTWF0aC5tYXgoMCwgTWF0aC5jb3MoYSArIGkgKiBNYXRoLlBJKSkgKiAwLjEzICogaywgcSAqIDAuMiAqIGtdOyBFLnB1dCgncm9kJywgbXVsKE0sIHJvZChbMC4xNyAqIHMsIC0wLjI0LCAwXSwgZiwgMC4wNikpLCBbMC4xLCAwLjA3LCAwLjA2NV0pOyBFLnB1dCgncmZvb3QnLCBtdWwoTSwgdHJzKGZbMF0sIGZbMV0sIGZbMl0pKSwgYyk7IH1cbiAgRS5wdXQoJ3Jib2R5JywgTSwgYyk7IGlmIChuID49IDEpIHsgY29uc3QgYiA9ICh0ICogMS4xKSAlIDEsIHAgPSBiIDwgMC4xMiA/IGIgLyAwLjEyIDogYiA8IDAuMyA/IDEgLSAoYiAtIDAuMTIpIC8gMC4xOCA6IDA7IEUucHV0KCdyaGVhcnQnLCBtdWwoTSwgdHJzKDAsIDAsIDAsIDAsIDAsIDAsIDEgKyBwICogMC4xMikpLCBbMSwgMSwgMV0sIDAuMiArIHApOyB9XG4gIGlmIChuID49IDIpIEUucHV0KCdyY29kZScsIE0pOyBpZiAobiA+PSA2KSBFLnB1dCgncnNjYXJmJywgTSwgWzAuNzgsIDAuMDMsIDAuMDVdKTsgaWYgKG4gPj0gNykgRS5wdXQoJ3JjcmF0ZScsIE0pOyBpZiAobiA+PSA5KSBFLnB1dCgncmJlYWRzJywgTSk7XG4gIGNvbnN0IEwgPSBvLmxvb2sgPz8gWzAsIDBdLCBoZCA9IG11bChNLCB0cnMoMCwgMC4zNiwgMCwgZGVhZCA/IDAuNDIgOiAtY2xhbXAoTFsxXSwgLTEsIDEpICogMC4xNiwgY2xhbXAoTFswXSwgLTEsIDEpICogMC40MiwgZGVhZCA/IDAuMjQgOiBNYXRoLnNpbih0ICogMS4zKSAqIDAuMDMpKTsgRS5wdXQoJ3JoZWFkJywgaGQsIGMpO1xuICBpZiAobiA+PSAzKSB7IGNvbnN0IGJsID0gMSAtIChvLnNodXQgPz8gKCh0ICogMC4yNykgJSAxID4gMC45NjUgPyAwLjkgOiAwKSk7IEUucHV0KCdyZXllJywgbXVsKGhkLCB0cnMoMCwgMC4zICogKDEgLSBibCksIDAsIDAsIDAsIDAsIDEsIGJsLCAxKSkpOyBFLnB1dCgncHVwaWwnLCBtdWwoaGQsIHRycyhjbGFtcChMWzBdLCAtMSwgMSkgKiAwLjA3NSwgMC4zICsgY2xhbXAoTFsxXSwgLTEsIDEpICogMC4wNiwgMC40MSwgMCwgMCwgMCwgMC4wNzUsIDAuMDc1ICogYmwsIDAuMDIpKSk7IH0gZWxzZSBFLnB1dCgncmNyb3NzJywgaGQpO1xuICBpZiAobiA+PSA0KSBFLnB1dCgncnN0YXInLCBoZCwgWzEsIDEsIDFdLCAwLjEgKyAwLjEgKiBNYXRoLnNpbih0ICogMykpOyBpZiAobiA+PSAxMCkgRS5wdXQoJ3J2b2ljZScsIG11bChoZCwgdHJzKDAsIDAsIDAsIDAsIDAsIDAsIDEsIDEgKyAoby50YWxrID8/IDApICogMC41ICogTWF0aC5zaW4odCAqIDE5KSwgMSkpLCBbMSwgMSwgMV0sIDAuMSk7IGlmIChuID49IDEyKSBFLnB1dCgncmVhcnMnLCBoZCk7XG4gIGlmIChuID49IDggfHwgby5mcmllbmQpIGZvciAoY29uc3QgaSBvZiBbMCwgMV0pIHsgY29uc3QgcyA9IGkgPyAxIDogLTEsIHcgPSBvLmFybXM/LltpXSA/PyBbMC41NiAqIHMsIC0wLjI0LCAwLjE0ICsgTWF0aC5zaW4oYSArIGkgKiBNYXRoLlBJKSAqIDAuMiAqIGtdLCBtID0gWzAuNSAqIHMsICh3WzFdICsgMC4xMikgLyAyIC0gMC4wMiwgd1syXSAvIDIgLSAwLjA2XTsgRS5wdXQoJ3JvZCcsIG11bChNLCByb2QoWzAuMzggKiBzLCAwLjEyLCAwXSwgbSwgMC4wNSkpLCBbMC4xLCAwLjA3LCAwLjA2NV0pOyBFLnB1dCgncm9kJywgbXVsKE0sIHJvZChtLCB3LCAwLjA1KSksIFswLjEsIDAuMDcsIDAuMDY1XSk7IEUucHV0KCdyaGFuZCcsIG11bChNLCB0cnMod1swXSwgd1sxXSwgd1syXSwgMCwgMCwgcyAqIDAuMikpLCBjKTsgfVxuICByZXR1cm4gTTtcbn1cbmV4cG9ydCB7IFAgYXMgUE9TRVMgfTtcbiIsICIvLyBXaGF0IG1vdmVzIGluIGVhY2ggY2hhcHRlci4gRXZlcnl0aGluZyBpcyBkcmF3biBpbiB0aGUgcGFuZWwncyBvd24gY29vcmRpbmF0ZXM6XHJcbi8vIHggdG8gdGhlIHJpZ2h0LCB5IHVwIGZyb20gdGhlIHBhcGVyLCB6IGF3YXkgZnJvbSB0aGUgcmVhZGVyICgwIHRvIC0xNS41KS5cclxuaW1wb3J0IHsgQ0hBUFRFUlMsIFQsIEwsIGF0IH0gZnJvbSAnLi9tYXAuanMnO1xyXG5pbXBvcnQgeyB0cnMsIG11bCwgcm9kLCBtaXgsIGNsYW1wLCBzbW9vdGgsIGJhY2tPdXQsIGJvdW5jZU91dCwgaGV4TGluLCBkYW1wLCBUQVUgfSBmcm9tICcuL21hdGguanMnO1xyXG5pbXBvcnQgeyByaXNlQXQgfSBmcm9tICcuL2VuZ2luZS5qcyc7XHJcbmltcG9ydCB7IHJvYm90LCBhcnlhbiwgc3RyaWRlLCBQT1NFUyB9IGZyb20gJy4vY2FzdC5qcyc7XHJcbmNvbnN0IFJFRCA9IGhleExpbignI2YwNDQyYicpLCBZRUwgPSBoZXhMaW4oJyNmZmM0MmUnKSwgV0hJVEUgPSBbMC45MiwgMC45MywgMC45NV0sIElOSyA9IFswLjAxMywgMC4wMiwgMC4wNV0sIFdPT0QgPSBbMC40MiwgMC4yNCwgMC4xMV07XHJcbi8vIHdoYXQgdGhlIGRlbW9zIGFuZCB0aGUgcGFnZSB0ZWxsIHRoZSBzY2VuZVxyXG5leHBvcnQgY29uc3QgUyA9IHsga2lsbHM6IDAsIGRvd246IHt9LCByZWc6IG51bGwsIHJlZ0F0OiAtOSwgc2t5OiBudWxsLCBza3lBdDogLTksIGNoYW06IDAsIGNoYW1BdDogLTksIGZsYWc6IDAsIHBheTogeyBjYXBzOiBbXSwgZmxhc2g6IC05IH0sIGFzazogbnVsbCwgYXNrQXQ6IC05LCBnYXRlOiBudWxsLCBnYXRlQXQ6IC05LCBvZGQ6IDAuNCwgYm90OiBmYWxzZSwgbGluZTogW10sIGxpbmVBdDogMCwgdGFnczogW10sIHNheTogbnVsbCwgc2F5QXQ6IC05IH07XHJcbmNvbnN0IGlkcyA9IE9iamVjdC5mcm9tRW50cmllcyhDSEFQVEVSUy5tYXAoKGMsIGkpID0+IFtjLmlkLCBpXSkpO1xyXG4vLyB0aGUgcGFpbnQgdGhlIHJvYm90IHdlYXJzIG9uY2UgaXQgY2FuIGNoYW5nZSBjb2xvdXIgKGZyb20gY2hhcHRlciA1IG9uKVxyXG5leHBvcnQgY29uc3QgUEFJTlQgPSB7IHN3YW1wOiAnIzJmOWU0NCcsIHJpZGdlOiAnI2YwNDQyYicsIHJpdmVyOiAnI2ZmOGEzZCcsIGNhbnlvbjogJyNmZmM0MmUnLCBzdG9ybTogJyNmZmQyM2YnLCBqdW5nbGU6ICcjZmY3YTU5JywgY2FtcDQ6ICcjZjA0NDJiJywgY2l0eTogJyNmZmIzZDEnLCBlZGdlOiAnI2YwNDQyYicgfTtcclxuXHJcbmV4cG9ydCBmdW5jdGlvbiBwYWludGVyKEUsIFIpIHtcclxuICBsZXQgb3ogPSAwOyBjb25zdCBLID0ge1xyXG4gICAgc2V0KGkpIHsgb3ogPSBhdChpKTsgfSwgdXA6ICh6KSA9PiByaXNlQXQoUiwgeiArIG96KSwgcG9zOiAoeCwgeSwgeikgPT4gW3gsIHkgKiBLLnVwKHopLCB6ICsgb3pdLFxyXG4gICAgcHV0KHBhcnQsIHgsIHksIHosIHJ4ID0gMCwgcnkgPSAwLCByeiA9IDAsIHMgPSAxLCBjLCBnbG93KSB7IGNvbnN0IHUgPSBLLnVwKHopOyBpZiAodSA8IDAuMDMpIHJldHVybjsgY29uc3QgcSA9IEFycmF5LmlzQXJyYXkocykgPyBzIDogW3MsIHMsIHNdOyBFLnB1dChwYXJ0LCB0cnMoeCwgeSAqIHUsIHogKyBveiwgcngsIHJ5LCByeiwgcVswXSwgcVsxXSAqIE1hdGgubWluKDEsIHUpLCBxWzJdKSwgYywgZ2xvdyk7IH0sXHJcbiAgICBsaW5lKGEsIGIsIHIsIGMsIGdsb3cpIHsgY29uc3QgcCA9IEsucG9zKC4uLmEpLCBxID0gSy5wb3MoLi4uYik7IEUucHV0KCdyb2QnLCByb2QocCwgcSwgciksIGMsIGdsb3cpOyB9LFxyXG4gICAgZ2xvdyh4LCB5LCB6LCByLCBjLCBrID0gMSwgc29mdCA9IDApIHsgY29uc3QgdSA9IEsudXAoeik7IGlmICh1ID4gMC4zKSBFLmdsb3codHJzKHgsIHkgKiB1LCB6ICsgb3osIC0wLjc0LCAwLCAwLCByLCByLCAxKSwgYywgMCwgMCwgc29mdCwgMCwgayAqIHUpOyB9LCAvLyBsaWdodCwgZmFjaW5nIHRoZSBjYW1lcmFcclxuICAgIHNoYWRlKHgsIHksIHosIHIsIGsgPSAwLjUpIHsgY29uc3QgdSA9IEsudXAoeik7IEUuZ2xvdyh0cnMoeCArIHIgKiAwLjIsIHkgKiB1ICsgMC4wMywgeiArIG96LCAtTWF0aC5QSSAvIDIsIDAsIDAsIHIsIHIgKiAwLjgsIDEpLCBbMC4wMiwgMC4wMiwgMC4wNl0sIDEsIDAsIDAuMSwgMCwgayAqIHUpOyB9LFxyXG4gICAgcGluKHgsIHksIHosIHQsIGMgPSBSRUQsIHMgPSAwLjgpIHsgSy5wdXQoJ3BpbicsIHgsIHkgKyAwLjEyICsgTWF0aC5hYnMoTWF0aC5zaW4odCAqIDIuNikpICogMC4xNiwgeiwgMCwgMC4zLCAwLCBzLCBjKTsgfSxcclxuICAgIHRhZyh4LCB5LCB6LCB0ZXh0LCBraW5kID0gJycpIHsgaWYgKEsudXAoeikgPiAwLjYpIFMudGFncy5wdXNoKHsgcDogSy5wb3MoeCwgeSwgeiksIHRleHQsIGtpbmQgfSk7IH0sXHJcbiAgfTsgcmV0dXJuIEs7XHJcbn1cclxuY29uc3QgYWxvbmcgPSAocHRzLCB1KSA9PiB7IGNvbnN0IGYgPSBjbGFtcCh1KSAqIChwdHMubGVuZ3RoIC0gMSksIGkgPSBNYXRoLm1pbihwdHMubGVuZ3RoIC0gMiwgTWF0aC5mbG9vcihmKSksIGEgPSBwdHNbaV0sIGIgPSBwdHNbaSArIDFdLCBrID0gZiAtIGk7IHJldHVybiBhLm1hcCgodiwgcSkgPT4gbWl4KHYsIGJbcV0sIGspKTsgfTtcclxuY29uc3QgZmlyZSA9IChLLCB4LCB5LCB6LCB0LCBzID0gMSkgPT4geyBmb3IgKGxldCBpID0gMDsgaSA8IDM7IGkrKykgSy5wdXQoJ2ZsYW1lJywgeCArIE1hdGguc2luKHQgKiA3ICsgaSAqIDIpICogMC4wNCArIChpIC0gMSkgKiAwLjEsIHkgKyAwLjEyLCB6ICsgKGkgJSAyKSAqIDAuMDUsIDAsIHQgKyBpLCBNYXRoLnNpbih0ICogOSArIGkpICogMC4xMiwgcyAqICgwLjggKyAwLjI1ICogTWF0aC5zaW4odCAqIDExICsgaSAqIDEuNykgKyAoaSA9PT0gMSA/IDAuMzUgOiAwKSksIFsxLCAwLjYyLCAwLjNdLCAwLjYpOyBLLmdsb3coeCwgeSArIDAuNSwgeiwgMS42ICogcywgWzEsIDAuNDUsIDAuMTJdLCAwLjM0ICsgMC4wNiAqIE1hdGguc2luKHQgKiAxMykpOyB9O1xyXG5jb25zdCBiaXJkcyA9IChLLCB0LCBjeCwgeSwgY3osIGMgPSBXSElURSwgbiA9IDMpID0+IHsgZm9yIChsZXQgaSA9IDA7IGkgPCBuOyBpKyspIHsgY29uc3QgYSA9IHQgKiAwLjM1ICsgaSAqIDAuNTUsIHggPSBjeCArIE1hdGguY29zKGEpICogMi42LCB6ID0gY3ogKyBNYXRoLnNpbihhKSAqIDEuOCwgZiA9IE1hdGguc2luKHQgKiA5ICsgaSkgKiAwLjUsIGggPSB5ICsgaSAqIDAuMjIgKyBNYXRoLnNpbih0ICsgaSkgKiAwLjEsIGQgPSAtYSAtIDAuMjsgZm9yIChjb25zdCBzIG9mIFstMSwgMV0pIEsucHV0KCdzbGFiJywgeCArIE1hdGguc2luKGQpICogMCwgaCArIE1hdGguYWJzKGYpICogMC4wNSwgeiwgMCwgZCArIChzID4gMCA/IDAgOiBNYXRoLlBJKSwgMC4yNSArIGYsIFswLjM0LCAwLjAyLCAwLjE1XSwgYyk7IH0gfTtcclxuXHJcbmV4cG9ydCBjb25zdCBMSUZFID0ge1xyXG4gIGNhbXAoSywgbykgeyBmaXJlKEssIDAuOSwgby55KDAuOSwgLTcuMyksIC03LjMsIG8udCwgMC43NSk7IGJpcmRzKEssIG8udCwgLTEuNSwgMy42LCAtOS41KTsgfSxcclxuICBiZWFjaChLLCBvLCBFKSB7IC8vIHNtYWxsIHRpbiByb2JvdHMgb24gcGF0cm9sOyBldmVyeSBzaG90IGlzIGFuIGFyYywgYW5kIGhlIGhvcHMgb3ZlciBpdFxyXG4gICAgY29uc3QgdCA9IG8udCwgaGltID0gby5oaW07IGZvciAobGV0IGkgPSAwOyBpIDwgMzsgaSsrKSB7IGNvbnN0IGRvd24gPSBvLnQgLSAoUy5kb3duW2ldID8/IC05OSksIGQgPSBjbGFtcChkb3duIC8gMC41KSwgYmFjayA9IGRvd24gPiA5OyBpZiAoYmFjaykgZGVsZXRlIFMuZG93bltpXTsgY29uc3QgeCA9IFstMC45LCAyLjUsIC0wLjJdW2ldICsgTWF0aC5zaW4odCAqIDAuNSArIGkgKiAyLjEpICogMC43LCB6ID0gWy01LjQsIC05LjksIC0xMi4yXVtpXSwgeSA9IG8ueSh4LCB6KSwgZGlyID0gTWF0aC5hdGFuMihoaW1bMF0gLSB4LCBoaW1bMl0gLSB6KTsgSy5zaGFkZSh4LCB5LCB6LCAwLjM0KTsgY29uc3QgdSA9IEsudXAoeik7IGlmICh1IDwgMC4wNSkgY29udGludWU7IGNvbnN0IHAgPSBLLnBvcyh4LCB5LCB6KTsgcm9ib3QoRSwgeyB4OiBwWzBdLCB5OiBwWzFdLCB6OiBwWzJdLCB5YXc6IGRvd24gPCA5ID8gZGlyICsgMC40IDogZGlyLCB0LCBuOiAwLjUsIHM6IDAuNTIgKiB1LCBzdGVwOiB0ICogNSwgazogZG93biA8IDkgPyAwIDogMSwgcGFpbnQ6IFtbMC4xLCAwLjI4LCAwLjQyXSwgWzAuNDUsIDAuMiwgMC4wOF0sIFswLjIsIDAuMjIsIDAuM11dW2ldLCB0aWx0OiBkb3duIDwgOSA/IGJvdW5jZU91dChkKSAqIDEuNSA6IDAgfSk7IGlmIChkb3duID4gOSkgSy5wdXQoJ2d1bicsIHggKyBNYXRoLnNpbihkaXIpICogMC4yICsgTWF0aC5jb3MoZGlyKSAqIDAuMiwgeSArIDAuMzQsIHogKyBNYXRoLmNvcyhkaXIpICogMC4yIC0gTWF0aC5zaW4oZGlyKSAqIDAuMiwgMCwgZGlyLCAwLCAwLjYpO1xyXG4gICAgICBjb25zdCBiZWF0ID0gMy4xLCBiID0gKCh0ICsgaSAqIDEuMDMpICUgYmVhdCkgLyAxLjE1OyBpZiAoYiA8IDEgJiYgZG93biA+IDkgJiYgby5tYWluKSB7IGNvbnN0IGggPSAwLjUgKyBNYXRoLnNpbihiICogTWF0aC5QSSkgKiAxLjE7IEsucHV0KCdiYWxsJywgbWl4KHgsIGhpbVswXSArIChoaW1bMF0gLSB4KSAqIDAuMjUsIGIpLCBtaXgoeSwgaGltWzFdLCBiKSArIGggKiAoMSAtIGIgKiAwLjQpLCBtaXgoeiwgaGltWzJdICsgKGhpbVsyXSAtIHopICogMC4yNSwgYiksIDAsIDAsIDAsIDAuMDc1LCBZRUwsIDAuNyk7IH0gfVxyXG4gICAgaWYgKG8ubWFpbikgZm9yIChsZXQgaSA9IDA7IGkgPCA1OyBpKyspIHsgY29uc3QgYSA9IChpIC0gMikgKiAwLjI3OyBLLnB1dCgnaGVhcnQnLCBoaW1bMF0gKyBhLCBoaW1bMV0gKyAyLjA1ICsgMC4wNyAqIE1hdGguY29zKGEgKiA0KSArIChvLmhvcCA+IDAuMDUgPyAwLjA1IDogMCksIGhpbVsyXSwgLTAuNCwgMCwgMCwgMC4yMSwgWzAuODUsIDAuMDUsIDAuMDVdLCAwLjEyKTsgfSB9LFxyXG4gIG1hY2hpbmUoSywgbykgeyBjb25zdCBpID0gWydBJywgJ1gnLCAnTCcsICdQQycsICdTVyddLmluZGV4T2YoUy5yZWcpLCBhID0gby50IC0gUy5yZWdBdDsgaWYgKGkgPj0gMCAmJiBhIDwgNSkgeyBjb25zdCB4ID0gLTUuMCArIGkgKiAxLjA4LCB5ID0gby55KHgsIC0xMC42NSkgKyAxLjU1OyBLLnBpbih4LCB5LCAtMTAuNjUsIGEsIFJFRCk7IEsuZ2xvdyh4LCB5IC0gMC44LCAtMTAuNCwgMS4xLCBbMSwgMC42LCAwLjJdLCAwLjQgKiBzbW9vdGgoMCwgMC4yLCBhKSk7IH0gSy5nbG93KC0yLjc1LCAwLjQ1LCAtNy42LCAxLjYsIFswLjEsIDAuNywgMC42NV0sIDAuMTYgKyAwLjA1ICogTWF0aC5zaW4oby50ICogMS40KSk7IGJpcmRzKEssIG8udCwgMS41LCA0LjIsIC0xMSwgWzAuNSwgMC4xMiwgMC4wNl0pOyB9LFxyXG4gIGhhbmRzKEssIG8pIHsgLy8gdHdvIGRvdHM6IHRoZSBzaGFreSBmaW5nZXJ0aXAgYW5kIHRoZSBwb2ludGVyIHRoYXQgZ29lcyBhIHNldmVudGggb2YgdGhlIHdheSBlYWNoIGZyYW1lXHJcbiAgICBjb25zdCBnID0gby5kb3Q7IGlmIChnKSB7IGNvbnN0IHkgPSBvLnkoZy54LCBnLnopLCBzeCA9IGcuaHggKyBNYXRoLnNpbihvLnQgKiAzMSkgKiAwLjE0ICsgTWF0aC5zaW4oby50ICogNDcpICogMC4xLCBzeiA9IGcuaHogKyBNYXRoLmNvcyhvLnQgKiAzNykgKiAwLjEyLCBzeSA9IG8ueShzeCwgc3opOyBLLnB1dCgnYmFsbCcsIHN4LCBzeSArIDAuMTIsIHN6LCAwLCAwLCAwLCAwLjA5LCBbMC43NSwgMC43LCAwLjcyXSk7IEsucHV0KCdwaW4nLCBnLngsIHkgKyAwLjAyLCBnLnosIDAsIDAuMywgMCwgMC42MiwgUkVEKTsgSy5zaGFkZShnLngsIHksIGcueiwgMC4yNCwgMC40NSk7IH0gSy5nbG93KDAuMywgMi40LCAtMTAuNCwgMi40LCBbMSwgMC41LCAwLjJdLCAwLjIyICsgMC4wNCAqIE1hdGguc2luKG8udCAqIDIpKTsgfSxcclxuICBzdGFycyhLLCBvKSB7IGNvbnN0IFAgPSBvLnNwb3RzPy5zdGFycyA/PyBbXTsgUC5mb3JFYWNoKChwLCBpKSA9PiBLLmdsb3cocFswXSwgcFsxXSwgcFsyXSwgMC41NSwgWzEsIDAuOCwgMC40XSwgMC4yNCArIDAuMTQgKiBNYXRoLnNpbihvLnQgKiAxLjcgKyBpICogMi40KSkpOyBjb25zdCBza3kgPSBTLnNreSwgYSA9IG8udCAtIFMuc2t5QXQ7IGlmIChza3kgJiYgUC5sZW5ndGgpIHsgY29uc3QgaHViID0gUFtza3kucGlja1swXV07IHNreS5waWNrLnNsaWNlKDEpLmZvckVhY2goKGosIG4pID0+IHsgY29uc3QgdSA9IGNsYW1wKChhIC0gbiAqIDAuMTgpIC8gMC40NSk7IGlmICh1IDw9IDApIHJldHVybjsgY29uc3QgcSA9IFBbal0ubWFwKCh2LCBrKSA9PiBtaXgoaHViW2tdLCB2LCB1KSk7IEsubGluZShodWIsIHEsIDAuMDIyLCBbMSwgMC43OCwgMC4zXSwgMC41KTsgaWYgKHUgPj0gMSkgeyBLLnB1dCgnc3RhcicsIC4uLlBbal0sIDAsIDAsIDAsIDAuMywgWzEsIDAuNzQsIDAuMjVdLCAwLjQpOyBLLnRhZyhQW2pdWzBdLCBQW2pdWzFdICsgMC4zNCwgUFtqXVsyXSwgc2t5Lm5hbWVzW24gKyAxXSk7IH0gfSk7IEsucHV0KCdzdGFyJywgLi4uaHViLCAwLCBNYXRoLnNpbihvLnQpICogMC4zLCAwLCAwLjQyICogYmFja091dChjbGFtcChhIC8gMC40KSksIFsxLCAwLjE2LCAwLjA3XSwgMC42KTsgSy50YWcoaHViWzBdLCBodWJbMV0gKyAwLjUsIGh1YlsyXSwgc2t5Lm5hbWVzWzBdLCAnZ29vZCcpOyB9IH0sXHJcbiAgc3dhbXAoSywgbykgeyBjb25zdCBwID0gby5zcG90cz8uY2hhbTsgaWYgKCFwKSByZXR1cm47IGNvbnN0IEMgPSBbJyNmMDQ0MmInLCAnI2ZmYzQyZScsICcjMmY4ZmQwJywgJyNhMDViZDYnLCAnIzZmYmYzYSddLCBuID0gUy5jaGFtLCBhID0gY2xhbXAoKG8udCAtIFMuY2hhbUF0KSAvIDAuOCksIGMgPSBoZXhMaW4oQ1sobiArIDQpICUgNV0pLm1hcCgodiwgaSkgPT4gbWl4KHYsIGhleExpbihDW24gJSA1XSlbaV0sIGEpKTsgSy5zaGFkZShwWzBdLCBwWzFdIC0gMC41NSwgcFsyXSwgMC43LCAwLjM1KTsgSy5wdXQoJ2NoYW0nLCBwWzBdLCBwWzFdICsgMC4wMiAqIE1hdGguc2luKG8udCAqIDEuNSksIHBbMl0sIDAsIC0wLjM1ICsgMC4wNSAqIE1hdGguc2luKG8udCAqIDAuNyksIDAuMDYsIDEuMDIsIGMpOyB9LFxyXG4gIHJpZGdlKEssIG8pIHsgY29uc3QgRiA9IG8uc3BvdHM/LmZsYWdzID8/IFtdLCBmID0gRltTLmZsYWddOyBpZiAoZiAmJiBvLm1haW4pIHsgSy5waW4oZlswXSArIDAuMDIsIGZbMV0gKyAwLjEsIGZbMl0sIG8udCk7IEsudGFnKGZbMF0sIGZbMV0gKyAxLjE1LCBmWzJdLCBTLmZsYWdUZXh0Py5bUy5mbGFnXSA/PyAnJywgJ2dvb2QnKTsgfSBiaXJkcyhLLCBvLnQsIDEuMiwgNC40LCAtOCwgWzAuMDUsIDAuMiwgMC4zMl0pOyB9LFxyXG4gIHJpdmVyKEssIG8pIHsgY29uc3QgUiA9IG8uc3BvdHM/LnJpdmVyID8/IFtdLCBDID0gWycjZjA0NDJiJywgJyNmZmM0MmUnLCAnI2ZmZmZmZicsICcjMGI2ZTRmJywgJyNmZjhhM2QnXTsgaWYgKFIubGVuZ3RoKSBmb3IgKGxldCBpID0gMDsgaSA8IDEyOyBpKyspIHsgY29uc3QgdSA9IChvLnQgKiAwLjAyOCArIGkgLyAxMikgJSAxLCBwID0gYWxvbmcoUiwgdSksIHEgPSBhbG9uZyhSLCBNYXRoLm1pbigxLCB1ICsgMC4wMikpLCBrID0gc21vb3RoKDAsIDAuMDUsIHUpICogc21vb3RoKDEsIDAuOTUsIHUpOyBLLnB1dCgnYm9hdCcsIHBbMF0gKyBNYXRoLnNpbihpICogNSkgKiAwLjIyLCBUICogMSArIDAuMDMgKyAwLjAzICogTWF0aC5zaW4oby50ICogMiArIGkpLCBwWzFdICsgTWF0aC5jb3MoaSAqIDMpICogMC4xNiwgTWF0aC5zaW4oby50ICogMS42ICsgaSkgKiAwLjA2LCAtTWF0aC5hdGFuMihxWzFdIC0gcFsxXSwgcVswXSAtIHBbMF0pLCBNYXRoLnNpbihvLnQgKiAxLjkgKyBpKSAqIDAuMDcsIDAuNjIgKiBrLCBoZXhMaW4oQ1tpICUgNV0pKTsgfSBmb3IgKGNvbnN0IFt4LCB5LCB6LCByXSBvZiBvLnNwb3RzPy53aGVlbHMgPz8gW10pIEsucHV0KCdtaWxsJywgeCwgeSAtIDAuMjUsIHosIC1vLnQgKiAxLjEsIHIsIDAsIDAuODYpOyBiaXJkcyhLLCBvLnQsIC0yLjUsIDMuNiwgLTgpOyB9LFxyXG4gIGNhbnlvbihLLCBvKSB7IC8vIHRoZSBzYW1lIHRyaXAgdHdpY2U6IG92ZXIgdGhlIGJyaWRnZSwgYW5kIHRoZSB3YXkgaXQgdXNlZCB0byBiZSwgYXQgdGhlaXIgdHJ1ZSByYXRpbyAoMiBkYXlzIHRvIDUgbWludXRlcyBpcyA1NzYgdG8gMSlcclxuICAgIGNvbnN0IHRyaXAgPSAyLjYsIHQgPSBvLm1haW4gPyBvLnN0YXkgOiAwLCBuID0gTWF0aC5mbG9vcih0IC8gdHJpcCksIHUgPSAodCAlIHRyaXApIC8gdHJpcCwgZGVjayA9IDExICogVCwgeiA9IC1taXgoNC42LCAxMiwgdSksIHkgPSB6IDwgLTUuNyAmJiB6ID4gLTExID8gZGVjayAtIDAuMzYgKiBNYXRoLnNpbigoKC16IC0gNS43KSAvIDUuMykgKiBNYXRoLlBJKSArIDAuMDUgOiBkZWNrICsgMC4wMjsgaWYgKG8ubWFpbikgSy5wdXQoJ3BhcmNlbCcsIDAuNTIsIHkgKyBNYXRoLmFicyhNYXRoLnNpbih1ICogMjgpKSAqIDAuMSwgeiwgMCwgMC4yLCAwLCAwLjYyICogc21vb3RoKDAsIDAuMDYsIHUpICogc21vb3RoKDEsIDAuOTQsIHUpLCBXSElURSk7XHJcbiAgICBjb25zdCBQID0gby5zcG90cz8ub2xkID8/IFtdLCBkID0gY2xhbXAodCAvICh0cmlwICogNTc2KSk7IGZvciAobGV0IGkgPSAwOyBpIDwgUC5sZW5ndGg7IGkrKykgaWYgKGkgJSAyID09PSAwKSBLLnB1dCgnc2xhYicsIFBbaV1bMF0sIFBbaV1bMV0gKyAwLjAzLCBQW2ldWzJdLCAwLCAwLjMsIDAsIFswLjE2LCAwLjAzLCAwLjA4XSwgWzAuOTUsIDAuOSwgMC44NV0pOyBpZiAoUC5sZW5ndGggJiYgby5tYWluKSB7IGNvbnN0IHEgPSBhbG9uZyhQLCAwLjEzICsgZCAqIDAuODcpOyBLLnB1dCgncGFyY2VsJywgcVswXSwgcVsxXSArIDAuMDUgKyBNYXRoLmFicyhNYXRoLnNpbihvLnQgKiA1KSkgKiAwLjA0LCBxWzJdLCAwLCAwLjgsIDAsIDAuNSwgWzAuNywgMC41NSwgMC41XSk7IEsudGFnKHFbMF0gKyAwLjIsIHFbMV0gKyAwLjc1LCBxWzJdLCBgT2xkIHdheTogJHsoZCAqIDEwMCkudG9GaXhlZCgxKX0lIHRoZXJlYCk7IEsudGFnKDAuMiwgZGVjayArIDEuOSwgLTguNiwgYEJyaWRnZTogJHtufSBkZWxpdmVyZWRgLCAnZ29vZCcpOyB9IH0sXHJcbiAgc3Rvcm0oSywgbykgeyBjb25zdCBjID0gby5zcG90cz8uY2FibGU7IGlmICghYykgcmV0dXJuOyBjb25zdCBbYSwgYl0gPSBjLCBzYWcgPSAodSkgPT4gW21peChhWzBdLCBiWzBdLCB1KSwgbWl4KGFbMV0sIGJbMV0sIHUpIC0gMC40NSAqIE1hdGguc2luKHUgKiBNYXRoLlBJKSwgbWl4KGFbMl0sIGJbMl0sIHUpXSwgUCA9IFMucGF5OyBQLmNhcHMgPSBQLmNhcHMuZmlsdGVyKChxKSA9PiBvLnQgLSBxLnQgPCAzLjIpO1xyXG4gICAgZm9yIChjb25zdCBxIG9mIFAuY2FwcykgeyBjb25zdCB1ID0gKG8udCAtIHEudCkgLyAxLjU7IGlmICh1IDwgMCkgY29udGludWU7IGlmICh1IDwgMSkgeyBjb25zdCBwID0gc2FnKHUpOyBLLnB1dCgnZ29uZG9sYScsIC4uLnAsIDAsIDAuNDUsIE1hdGguc2luKG8udCAqIDYgKyBxLnQpICogMC4wOSwgMC44LCBXSElURSk7IEsucHV0KCdwYXJjZWwnLCBwWzBdLCBwWzFdIC0gMC40MiwgcFsyXSwgMCwgMC40NSwgMCwgMC41LCBXSElURSk7IH0gZWxzZSB7IGNvbnN0IHYgPSBjbGFtcCgodSAtIDEpIC8gMC41KSwgZSA9IHNhZygxKTsgaWYgKHEuZHVwKSBLLnB1dCgncGFyY2VsJywgZVswXSArIDAuNSArIHYgKiAxLjAsIGVbMV0gLSAwLjUgKyAwLjkgKiB2IC0gMy40ICogdiAqIHYsIGVbMl0gKyAwLjUgKyB2ICogMC45LCB2ICogNSwgdiAqIDMsIDAsIDAuNSwgWzAuMzUsIDAuMzYsIDAuNDJdKTsgZWxzZSBLLnB1dCgncGFyY2VsJywgZVswXSwgZVsxXSArIDAuMiArIGJhY2tPdXQodikgKiAwLjM1LCBlWzJdLCAwLCBvLnQgKiAxLjUsIDAsIDAuNywgWzEsIDAuNzIsIDAuMThdLCAwLjI1KTsgfSB9XHJcbiAgICBpZiAoby5tYWluICYmIFAuZmxhc2hUZXh0KSBLLnRhZyhiWzBdLCBiWzFdICsgMS4yNSwgYlsyXSwgUC5mbGFzaFRleHRbMF0sIFAuZmxhc2hUZXh0WzFdKTsgY29uc3QgaWRsZSA9IHNhZygwLjUgKyAwLjM0ICogTWF0aC5zaW4oby50ICogMC40KSk7IGlmICghUC5jYXBzLmxlbmd0aCkgSy5wdXQoJ2dvbmRvbGEnLCAuLi5pZGxlLCAwLCAwLjQ1LCBNYXRoLnNpbihvLnQgKiAxLjcpICogMC4wNSwgMC44LCBXSElURSk7XHJcbiAgICBjb25zdCBmID0gby50IC0gUC5mbGFzaDsgaWYgKGYgPj0gMCAmJiBmIDwgMC42KSB7IGNvbnN0IGsgPSBmIDwgMC4wOCA/IDEgOiBmIDwgMC4xNCA/IDAuMjUgOiBmIDwgMC4yMiA/IDAuOSA6IDEgLSAoZiAtIDAuMjIpIC8gMC4zODsgSy5wdXQoJ2JvbHQnLCAtMS4wLCAyLjcsIC04LjksIDAsIDAuMiwgMC4wNiwgWzEuMywgMS42LCAxXSwgWzEsIDAuODUsIDAuMzVdLCAxLjUgKiBrKTsgSy5nbG93KC0xLjAsIDMuMiwgLTguOCwgNi41LCBbMC43NSwgMC44LCAxXSwgMC41NSAqIGspOyB9IH0sXHJcbiAganVuZ2xlKEssIG8pIHsgY29uc3QgSCA9IG8uc3BvdHM/Lmh1dHMgPz8gW10sIHEgPSBTLmFzaywgYSA9IG8udCAtIFMuYXNrQXQ7IGlmICghcSB8fCAhSC5sZW5ndGgpIHJldHVybjsgbGV0IGZyb20gPSBbby5oaW1bMF0sIG8uaGltWzFdICsgMC4xLCBvLmhpbVsyXV07IHEuaHV0cy5mb3JFYWNoKChoLCBuKSA9PiB7IGNvbnN0IHRvID0gSFtoICUgSC5sZW5ndGhdLCB1ID0gY2xhbXAoKGEgLSBuICogMC4zNSkgLyAwLjM1KTsgaWYgKHUgPD0gMCkgcmV0dXJuOyBjb25zdCBOID0gOTsgZm9yIChsZXQgaSA9IDA7IGkgPCBOICogdTsgaSsrKSB7IGNvbnN0IHYgPSAoaSArIDAuNSkgLyBOLCB3ID0gdiArIDAuMDY7IGNvbnN0IGYgPSAoaykgPT4gW21peChmcm9tWzBdLCB0b1swXSwgayksIE1hdGgubWF4KG1peChmcm9tWzFdLCB0b1sxXSArIDAuOTUsIGspLCAwKSArIE1hdGguc2luKGsgKiBNYXRoLlBJKSAqIDAuNywgbWl4KGZyb21bMl0sIHRvWzJdLCBrKV07IEsubGluZShmKHYgLSAwLjA1KSwgZih3IC0gMC4wMiksIDAuMDM1LCBbMSwgMC43MiwgMC4yXSwgMC41KTsgfSBpZiAodSA+PSAxKSB7IEsucGluKHRvWzBdLCB0b1sxXSArIDAuODUsIHRvWzJdLCBhICsgbiwgbiA9PT0gcS5odXRzLmxlbmd0aCAtIDEgPyBSRUQgOiBZRUwsIDAuNjIpOyBLLnRhZyh0b1swXSwgdG9bMV0gKyAxLjc1LCB0b1syXSwgcS5uYW1lc1tuXSwgbiA9PT0gcS5odXRzLmxlbmd0aCAtIDEgPyAnZ29vZCcgOiAnJyk7IH0gZnJvbSA9IFt0b1swXSwgdG9bMV0gKyAwLjk1LCB0b1syXV07IH0pOyB9LFxyXG4gIGNhbXA0KEssIG8sIEUpIHsgZmlyZShLLCAtMC41LCBvLnkoLTAuNSwgLTcuOCksIC03LjgsIG8udCwgMS4xKTsgY29uc3QgTiA9IFsnRlNEIEFuYWx5c2VyJywgJ1dpblNlYycsICdXRG9jU2Vuc2UnLCAnV2luQ29udmVydFgnXSwgQyA9IFsnI2ZmOGE1YycsICcjMmY3ZmQwJywgJyMxZjlhNjInLCAnI2ZmYzQyZSddOyAoby5zcG90cz8uYm90cyA/PyBbXSkuZm9yRWFjaCgoW3gsIHksIHosIHJdLCBpKSA9PiB7IEsuc2hhZGUoeCwgeSwgeiwgMC40Mik7IGNvbnN0IHAgPSBLLnBvcyh4LCB5LCB6KSwgdSA9IEsudXAoeiksIGcgPSBpID09PSAxICYmIG8udCAtIFMuZ2F0ZUF0IDwgMzsgcm9ib3QoRSwgeyB4OiBwWzBdLCB5OiBwWzFdICsgKGcgJiYgUy5nYXRlID8gTWF0aC5hYnMoTWF0aC5zaW4oby50ICogOCkpICogMC4xNSA6IDApLCB6OiBwWzJdLCB5YXc6IGcgPyAwLjIgOiByICsgTWF0aC5zaW4oby50ICogMC44ICsgaSkgKiAwLjMsIHQ6IG8udCArIGkgKiAxLjcsIG46IDgsIHM6IDAuNjIgKiB1LCBwYWludDogaGV4TGluKENbaV0pLCBsb29rOiBbTWF0aC5zaW4oby50ICogMC45ICsgaSAqIDIpLCAwLjFdLCBhcm1zOiBpID09PSAxICYmIGcgJiYgIVMuZ2F0ZSA/IFtbLTAuNSwgMC41LCAwLjM1XSwgWzAuNSwgMC41LCAwLjM1XV0gOiBbWy0wLjQ1LCAtMC4xMiArIDAuMSAqIE1hdGguc2luKG8udCAqIDkgKyBpKSwgMC40XSwgWzAuNDUsIC0wLjEyICsgMC4xICogTWF0aC5jb3Moby50ICogOSArIGkpLCAwLjRdXSwgZnJpZW5kOiB0cnVlIH0pOyBpZiAoby5tYWluKSBLLnRhZyh4LCB5ICsgMS4zNSwgeiwgTltpXSwgZyA/IChTLmdhdGUgPyAnZ29vZCcgOiAnYmFkJykgOiAnJyk7IH0pOyB9LFxyXG4gIGNpdHkoSywgbykgeyBjb25zdCBwID0gby5zcG90cz8ubGlnaHQ7IGlmIChwKSB7IGNvbnN0IGEgPSBvLnQgKiAwLjc7IGZvciAoY29uc3QgcyBvZiBbMCwgTWF0aC5QSV0pIHsgY29uc3QgZCA9IGEgKyBzLCB1ID0gSy51cChwWzJdKTsgaWYgKHUgPiAwLjQpIHsgY29uc3QgbSA9IEsucG9zKHBbMF0gKyBNYXRoLnNpbihkKSAqIDIuNiwgcFsxXSwgcFsyXSArIE1hdGguY29zKGQpICogMi42KTsgRV9iZWFtKG8uRSwgbSwgZCwgMi42KTsgfSB9IEsuZ2xvdyguLi5wLCAwLjksIFsxLCAwLjg1LCAwLjVdLCAwLjYpOyB9IGZvciAobGV0IGkgPSAwOyBpIDwgNDsgaSsrKSB7IGNvbnN0IHUgPSAoby50ICogMC4wNCArIGkgLyA0KSAlIDEsIHggPSBtaXgoLTUuMCwgLTEuNiwgdSksIHogPSAtNy4yICsgTWF0aC5zaW4oaSAqIDIgKyBvLnQgKiAwLjIpICogMS4xICsgaSAqIDAuNzsgSy5wdXQoJ2JvYXQnLCB4LCBUICsgMC4wNCwgeiwgMCwgMC4xLCBNYXRoLnNpbihvLnQgKiAyICsgaSkgKiAwLjA2LCAwLjU1ICogc21vb3RoKDAsIDAuMDgsIHUpICogc21vb3RoKDEsIDAuOSwgdSksIFswLjc1LCAwLjgsIDAuOTVdKTsgSy5nbG93KHgsIFQgKyAwLjUsIHosIDAuNSwgWzEsIDAuNzUsIDAuMzVdLCAwLjQgKiBzbW9vdGgoMCwgMC4wOCwgdSkgKiBzbW9vdGgoMSwgMC45LCB1KSk7IH1cclxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgNzsgaSsrKSB7IGNvbnN0IHUgPSAoby50ICogMC4wOSArIGkgLyA3KSAlIDEsIHcgPSBtaXgoMy4yLCAxMy44LCB1KSwgcSA9IG8ud2Fsayh3KTsgSy5nbG93KHFbMF0gKyAoaSAlIDIgPyAwLjI4IDogLTAuMjgpLCBxWzFdICsgMC4xMiwgLXcsIDAuMjIsIGkgJSAyID8gWzEsIDAuMywgMC4yXSA6IFsxLCAwLjksIDAuN10sIDAuOCAqIHNtb290aCgwLCAwLjA2LCB1KSAqIHNtb290aCgxLCAwLjk0LCB1KSk7IH0gaWYgKFMub2RkID4gMC42KSB7IEsucGluKC0zLjAsIDUuNiwgLTEyLjIsIG8udCwgUkVELCAxKTsgSy50YWcoLTMuMCwgNy4wLCAtMTIuMiwgJ1RoYXQgb25lIGlzIG9kZCcsICdiYWQnKTsgfSB9LFxyXG4gIGVkZ2UoSywgbykgeyAvLyB0aGUgdmlzaXRvciBkcmF3czsgd2hhdGV2ZXIgaGUgZHJhd3MgbmV4dCB0byBncm93c1xyXG4gICAgY29uc3QgUCA9IFMubGluZTsgZm9yIChsZXQgaSA9IDE7IGkgPCBQLmxlbmd0aDsgaSsrKSBpZiAoaSAlIDMgIT09IDApIHsgY29uc3QgYSA9IFBbaSAtIDFdLCBiID0gUFtpXSwgZCA9IE1hdGguaHlwb3QoYlswXSAtIGFbMF0sIGJbMV0gLSBhWzFdKTsgaWYgKGQgPCAyKSBLLnB1dCgnc2xhYicsIChhWzBdICsgYlswXSkgLyAyLCAwLjAzLCAoYVsxXSArIGJbMV0pIC8gMiwgMCwgLU1hdGguYXRhbjIoYlsxXSAtIGFbMV0sIGJbMF0gLSBhWzBdKSwgMCwgW2QgKiAxLjA1LCAwLjAyLCAwLjFdLCBSRUQpOyB9XHJcbiAgICBmb3IgKGxldCBpID0gNTsgaSA8IFAubGVuZ3RoOyBpICs9IDYpIHsgY29uc3QgcCA9IFBbaV0sIHEgPSBQW2kgLSAxXSwgZHggPSBwWzBdIC0gcVswXSwgZHogPSBwWzFdIC0gcVsxXSwgbCA9IE1hdGguaHlwb3QoZHgsIGR6KSB8fCAxLCBzID0gKGkgLyA2KSAlIDIgPCAxID8gMSA6IC0xLCBoID0gKGkgKiA3OTE5KSAlIDk3IC8gOTcsIHNpZGUgPSAwLjg1ICsgaCAqIDAuNSwgeCA9IHBbMF0gLSAoZHogLyBsKSAqIHNpZGUgKiBzLCB6ID0gcFsxXSArIChkeCAvIGwpICogc2lkZSAqIHMsIHUgPSBiYWNrT3V0KGNsYW1wKChvLnQgLSBwWzJdKSAvIDAuNykpOyBpZiAoTWF0aC5hYnMoeCkgPiA2LjIgfHwgeiA+IC0xLjkgfHwgeiA8IC0yMCkgY29udGludWU7IGNvbnN0IGtpbmQgPSBNYXRoLmZsb29yKGkgLyA2KSAlIDYsIGMgPSBbWzAuMzUsIDAuNjgsIDAuM10sIFswLjIsIDAuNTUsIDAuNl0sIFswLjk1LCAwLjU1LCAwLjM1XSwgWzAuNTUsIDAuNCwgMC44XV1bTWF0aC5mbG9vcihoICogNCldOyBLLnNoYWRlKHgsIDAsIHosIDAuNTUgKiB1LCAwLjQpOyBpZiAoa2luZCA9PT0gMCB8fCBraW5kID09PSAzKSBLLnB1dCgnZHRyZWUnLCB4LCAwLCB6LCAwLCBoICogNiwgMCwgKDAuODUgKyBoICogMC41KSAqIHUpOyBlbHNlIGlmIChraW5kID09PSAxKSBLLnB1dCgnaGlsbCcsIHgsIDAsIHosIDAsIGggKiA2LCAwLCAoMC43NSArIGggKiAwLjQ1KSAqIHUsIGMpOyBlbHNlIGlmIChraW5kID09PSAyKSBLLnB1dCgnZGh1dCcsIHgsIDAsIHosIDAsIGggLSAwLjUsIDAsIDAuOTUgKiB1LCBbMC45LCAwLjEyLCAwLjA1XSk7IGVsc2UgaWYgKGtpbmQgPT09IDQpIEsucHV0KCdkZmxhZycsIHgsIDAsIHosIDAsIDAuMiwgMCwgMC45NSAqIHUsIGMpOyBlbHNlIHsgSy5wdXQoJ2hpbGwnLCB4LCAwLCB6LCAwLCBoICogNiwgMCwgMC42ICogdSwgYyk7IEsucHV0KCdkdHJlZScsIHggKyAwLjc1LCAwLCB6ICsgMC4yLCAwLCBoICogMywgMCwgMC43ICogdSk7IH0gfVxyXG4gICAgY29uc3QgZSA9IFBbUC5sZW5ndGggLSAxXTsgaWYgKGUpIEsucHV0KCdwZW5jaWwnLCBlWzBdLCAwLjA1LCBlWzFdLCAtMC4zNSwgMCwgLTAuNSwgMC45KTsgfSxcclxufTtcclxuZnVuY3Rpb24gRV9iZWFtKEUsIG0sIGQsIHIpIHsgRS5nbG93KHRycyhtWzBdLCBtWzFdLCBtWzJdLCAtTWF0aC5QSSAvIDIsIGQsIDAsIDAuNzUsIHIsIDEpLCBbMSwgMC44OCwgMC42XSwgMCwgMSwgMC4xMiwgMC42LCAwLjM0KTsgfVxyXG5leHBvcnQgeyBpZHMsIFJFRCwgWUVMIH07XHJcbiIsICIvLyBBIHR3by1wYXNzIGFzc2VtYmxlciBmb3IgU0lDLCBhIGNvbXB1dGVyIHRoYXQgb25seSBleGlzdHMgaW4gYSB0ZXh0Ym9vay5cbi8vIFBhc3Mgb25lIGdpdmVzIGV2ZXJ5IGxhYmVsIGFuIGFkZHJlc3MsIHBhc3MgdHdvIHR1cm5zIGVhY2ggbGluZSBpbnRvIG9iamVjdCBjb2RlLlxuZXhwb3J0IGNvbnN0IE9QUyA9IHsgQUREOiAweDE4LCBBTkQ6IDB4NDAsIENPTVA6IDB4MjgsIERJVjogMHgyNCwgSjogMHgzYywgSkVROiAweDMwLCBKR1Q6IDB4MzQsIEpMVDogMHgzOCwgSlNVQjogMHg0OCwgTERBOiAweDAwLCBMRENIOiAweDUwLCBMREw6IDB4MDgsIExEWDogMHgwNCwgTVVMOiAweDIwLCBPUjogMHg0NCwgUkQ6IDB4ZDgsIFJTVUI6IDB4NGMsIFNUQTogMHgwYywgU1RDSDogMHg1NCwgU1RMOiAweDE0LCBTVFNXOiAweGU4LCBTVFg6IDB4MTAsIFNVQjogMHgxYywgVEQ6IDB4ZTAsIFRJWDogMHgyYywgV0Q6IDB4ZGMgfTtcbmNvbnN0IERJUiA9IG5ldyBTZXQoWydTVEFSVCcsICdFTkQnLCAnQllURScsICdXT1JEJywgJ1JFU0InLCAnUkVTVyddKSwgaGV4ID0gKG4sIHcpID0+IChuID4+PiAwKS50b1N0cmluZygxNikudG9VcHBlckNhc2UoKS5wYWRTdGFydCh3LCAnMCcpLnNsaWNlKC13KTtcbi8vIHRoZSByZWdpc3RlciBlYWNoIGluc3RydWN0aW9uIHdyaXRlcyB0b1xuZXhwb3J0IGNvbnN0IFJFRyA9IHsgQUREOiAnQScsIEFORDogJ0EnLCBESVY6ICdBJywgTERBOiAnQScsIExEQ0g6ICdBJywgTVVMOiAnQScsIE9SOiAnQScsIFJEOiAnQScsIFNVQjogJ0EnLCBMRFg6ICdYJywgVElYOiAnWCcsIExETDogJ0wnLCBKU1VCOiAnTCcsIENPTVA6ICdTVycsIFREOiAnU1cnLCBKOiAnUEMnLCBKRVE6ICdQQycsIEpHVDogJ1BDJywgSkxUOiAnUEMnLCBSU1VCOiAnUEMnIH07XG5jb25zdCByZWFkID0gKHJhdykgPT4geyBjb25zdCB0ID0gcmF3LnJlcGxhY2UoL1xcLi4qJC8sICcnKS50cmltKCkuc3BsaXQoL1xccysvKS5maWx0ZXIoQm9vbGVhbik7IGlmICghdC5sZW5ndGgpIHJldHVybiBudWxsOyBjb25zdCB1cCA9IChzKSA9PiBzPy50b1VwcGVyQ2FzZSgpLCBiYXJlID0gdXAodFswXSkgaW4gT1BTIHx8IERJUi5oYXModXAodFswXSkpOyBjb25zdCBbbGFiZWwsIG9wLCAuLi5yZXN0XSA9IGJhcmUgPyBbJycsIC4uLnRdIDogdDsgcmV0dXJuIHsgbGFiZWw6IHVwKGxhYmVsKSwgb3A6IHVwKG9wKSwgYXJnOiByZXN0LmpvaW4oJycpIH07IH07XG5jb25zdCBieXRlcyA9IChhKSA9PiB7IGNvbnN0IG0gPSBhLm1hdGNoKC9eKFtjeF0pJyguKiknJC9pKTsgcmV0dXJuICFtID8gbnVsbCA6IG1bMV0udG9VcHBlckNhc2UoKSA9PT0gJ0MnID8gWy4uLm1bMl1dLm1hcCgoYykgPT4gaGV4KGMuY2hhckNvZGVBdCgwKSwgMikpLmpvaW4oJycpIDogbVsyXS50b1VwcGVyQ2FzZSgpOyB9O1xuZXhwb3J0IGZ1bmN0aW9uIGFzc2VtYmxlKHRleHQpIHtcbiAgY29uc3QgbGluZXMgPSB0ZXh0LnNwbGl0KCdcXG4nKS5tYXAocmVhZCksIG1hcCA9IG5ldyBNYXAoKSwgb3V0ID0gW107IGxldCBhdCA9IDB4MTAwMDtcbiAgZm9yIChjb25zdCBsIG9mIGxpbmVzKSB7IC8vIHBhc3Mgb25lOiBhIG1hcCBvZiB0aGUgbGFiZWxzXG4gICAgaWYgKCFsKSB7IG91dC5wdXNoKHt9KTsgY29udGludWU7IH0gaWYgKGwub3AgPT09ICdTVEFSVCcpIHsgYXQgPSBwYXJzZUludChsLmFyZywgMTYpIHx8IDA7IG91dC5wdXNoKHsgYWRkcjogaGV4KGF0LCA0KSB9KTsgY29udGludWU7IH1cbiAgICBpZiAobC5sYWJlbCkgbWFwLnNldChsLmxhYmVsLCBhdCk7IG91dC5wdXNoKHsgYWRkcjogaGV4KGF0LCA0KSB9KTtcbiAgICBjb25zdCBuID0gcGFyc2VJbnQobC5hcmcsIDEwKSB8fCAwOyBhdCArPSBsLm9wIGluIE9QUyB8fCBsLm9wID09PSAnV09SRCcgPyAzIDogbC5vcCA9PT0gJ1JFU1cnID8gMyAqIG4gOiBsLm9wID09PSAnUkVTQicgPyBuIDogbC5vcCA9PT0gJ0JZVEUnID8gKGJ5dGVzKGwuYXJnKT8ubGVuZ3RoID8/IDApIC8gMiA6IDA7XG4gIH1cbiAgbGluZXMuZm9yRWFjaCgobCwgaSkgPT4geyAvLyBwYXNzIHR3bzogdHJhbnNsYXRlLCBub3cgdGhhdCBldmVyeSBwbGFjZSBpcyBrbm93blxuICAgIGlmICghbCB8fCBbJ1NUQVJUJywgJ0VORCcsICdSRVNCJywgJ1JFU1cnXS5pbmNsdWRlcyhsLm9wKSkgcmV0dXJuOyBjb25zdCBvID0gb3V0W2ldO1xuICAgIGlmIChsLm9wID09PSAnV09SRCcpIG8uY29kZSA9IGhleChwYXJzZUludChsLmFyZywgMTApIHx8IDAsIDYpOyBlbHNlIGlmIChsLm9wID09PSAnQllURScpIHsgby5jb2RlID0gYnl0ZXMobC5hcmcpOyBpZiAoIW8uY29kZSkgby5lcnIgPSAnbmVlZHMgQ1x1MjAxOVx1MjAyNlx1MjAxOSBvciBYXHUyMDE5XHUyMDI2XHUyMDE5JzsgfVxuICAgIGVsc2UgaWYgKCEobC5vcCBpbiBPUFMpKSBvLmVyciA9IGwub3AgPyBgJHtsLm9wfT8gbm8gc3VjaCBpbnN0cnVjdGlvbmAgOiAnbmVlZHMgYW4gaW5zdHJ1Y3Rpb24nO1xuICAgIGVsc2UgaWYgKGwub3AgPT09ICdSU1VCJykgeyBvLmNvZGUgPSAnNEMwMDAwJzsgby5yZWcgPSAnUEMnOyB9IGVsc2UgeyBjb25zdCB4ID0gLyxYJC9pLnRlc3QobC5hcmcpLCBuYW1lID0gbC5hcmcucmVwbGFjZSgvLFgkL2ksICcnKS50b1VwcGVyQ2FzZSgpOyBpZiAoIW1hcC5oYXMobmFtZSkpIG8uZXJyID0gbmFtZSA/IGAke25hbWV9IGlzblx1MjAxOXQgb24gdGhlIG1hcGAgOiAnd2hlcmUgdG8/JzsgZWxzZSB7IG8uY29kZSA9IGhleCgoT1BTW2wub3BdIDw8IDE2KSB8ICh4ID8gMHg4MDAwIDogMCkgfCBtYXAuZ2V0KG5hbWUpLCA2KTsgby5yZWcgPSBSRUdbbC5vcF07IH0gfVxuICB9KTtcbiAgcmV0dXJuIHsgbGluZXM6IG91dCwgbWFwOiBbLi4ubWFwXS5tYXAoKFtrLCB2XSkgPT4gW2ssIGhleCh2LCA0KV0pLCBzaXplOiBhdCB9O1xufVxuIiwgIi8vIFRoZSByZWNvbW1lbmRlciBmcm9tIHRoZSBjb2xsZWdlIHByb2plY3QsIHNtYWxsIGVub3VnaCBmb3IgYSBwYWdlOiBURi1JREYgb3ZlclxuLy8gZ2VucmVzLCBuZWFyZXN0IG5laWdoYm91cnMgYnkgY29zaW5lLCB0aGUgY2xvc2VzdCB0ZW4gcHV0IGluIG9yZGVyIG9mIHJhbmsuXG5sZXQgRCA9IG51bGw7XG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbG9hZCh1cmwpIHtcbiAgaWYgKEQpIHJldHVybiBEOyBjb25zdCByID0gYXdhaXQgZmV0Y2godXJsKTsgaWYgKCFyLm9rKSB0aHJvdyBuZXcgRXJyb3IoJ25vIGxpc3QnKTsgY29uc3QgW2hlYWQsIC4uLnJvd3NdID0gKGF3YWl0IHIudGV4dCgpKS5zcGxpdCgnXFxuJyksIGdlbnJlcyA9IGhlYWQuc3BsaXQoJ1xcdCcpLCBBID0gJ0FCQ0RFRkdISUpLTE1OT1BRUlNUVVZXWFlaYWJjZGVmZ2hpamtsbW5vcHFyc3R1dnd4eXowMTIzNDU2Nzg5ISMkJSYoKSorLC0uLzo7PD0+P0BeX3t8fX4nO1xuICBjb25zdCBsaXN0ID0gcm93cy5tYXAoKGwpID0+IHsgY29uc3QgW3RpdGxlLCBnLCBzY29yZSwgcmFua10gPSBsLnNwbGl0KCdcXHQnKTsgcmV0dXJuIHsgdGl0bGUsIGc6IFsuLi5nXS5tYXAoKGMpID0+IEEuaW5kZXhPZihjKSksIHNjb3JlLCByYW5rOiArcmFuayB9OyB9KSwgZGYgPSBuZXcgRmxvYXQzMkFycmF5KGdlbnJlcy5sZW5ndGgpOyBmb3IgKGNvbnN0IGEgb2YgbGlzdCkgZm9yIChjb25zdCBnIG9mIGEuZykgZGZbZ10rKztcbiAgY29uc3QgaWRmID0gZGYubWFwKChuKSA9PiBNYXRoLmxvZygoMSArIGxpc3QubGVuZ3RoKSAvICgxICsgbikpICsgMSk7IGZvciAoY29uc3QgYSBvZiBsaXN0KSBhLmxlbiA9IE1hdGguc3FydChhLmcucmVkdWNlKChzLCBnKSA9PiBzICsgaWRmW2ddICoqIDIsIDApKTtcbiAgcmV0dXJuIChEID0geyBsaXN0LCBnZW5yZXMsIGlkZiB9KTtcbn1cbmNvbnN0IHBsYWluID0gKHMpID0+IHMudG9Mb3dlckNhc2UoKS5ub3JtYWxpemUoJ05GS0QnKS5yZXBsYWNlKC9bXmEtejAtOSBdKy9nLCAnICcpLnJlcGxhY2UoL1xccysvZywgJyAnKS50cmltKCk7XG5leHBvcnQgZnVuY3Rpb24gZmluZChxKSB7IGNvbnN0IHAgPSBwbGFpbihxKTsgaWYgKCFwIHx8ICFEKSByZXR1cm4gbnVsbDsgY29uc3QgaGl0ID0gKGYpID0+IEQubGlzdC5maW5kKChhKSA9PiBmKHBsYWluKGEudGl0bGUpKSk7IHJldHVybiBoaXQoKHQpID0+IHQgPT09IHApID8/IGhpdCgodCkgPT4gdC5zdGFydHNXaXRoKHApKSA/PyBoaXQoKHQpID0+IHQuaW5jbHVkZXMocCkpID8/IGhpdCgodCkgPT4gcC5zcGxpdCgnICcpLmV2ZXJ5KCh3KSA9PiB0LmluY2x1ZGVzKHcpKSkgPz8gbnVsbDsgfVxuZXhwb3J0IGZ1bmN0aW9uIGFsaWtlKGEsIG4gPSA1KSB7XG4gIGNvbnN0IG5lYXIgPSBELmxpc3QuZmlsdGVyKChiKSA9PiBiICE9PSBhKS5tYXAoKGIpID0+IHsgbGV0IHMgPSAwOyBmb3IgKGNvbnN0IGcgb2YgYi5nKSBpZiAoYS5nLmluY2x1ZGVzKGcpKSBzICs9IEQuaWRmW2ddICoqIDI7IHJldHVybiBbcyAvIChhLmxlbiAqIGIubGVuKSwgYl07IH0pLnNvcnQoKHgsIHkpID0+IHlbMF0gLSB4WzBdKS5zbGljZSgwLCAxMCk7XG4gIHJldHVybiBuZWFyLm1hcCgoeCkgPT4geFsxXSkuc29ydCgoeCwgeSkgPT4geC5yYW5rIC0geS5yYW5rKS5zbGljZSgwLCBuKTtcbn1cbmV4cG9ydCBjb25zdCBzaGFyZWQgPSAoYSwgYikgPT4gYS5nLmZpbHRlcigoZykgPT4gYi5nLmluY2x1ZGVzKGcpKS5tYXAoKGcpID0+IEQuZ2VucmVzW2ddKTtcbiIsICIvLyBUdXJucyB0aGUgdmlzaXRvcidzIHBvaW50ZXIgYW5kIHNjcm9sbGluZyBpbnRvIGZvdXIgbnVtYmVycywgdGVuIHRpbWVzIGFcclxuLy8gc2Vjb25kOiBzcGVlZCwgaG93IHNoYXJwbHkgdGhlIHBvaW50ZXIgdHVybnMsIHNjcm9sbCBzcGVlZCwgYW5kIHJldmVyc2Fscy5cclxuLy8gS2VwdCBpbiBtZW1vcnkgb25seS4gTm90aGluZyBpcyBzdG9yZWQgb3Igc2VudC5cclxuZXhwb3J0IGZ1bmN0aW9uIHdhdGNoKCkge1xyXG4gIGNvbnN0IHJvd3MgPSBbXSwgbm93ID0geyB4OiBudWxsLCB5OiBudWxsLCBkaXN0OiAwLCB0dXJuOiAwLCBzY3JvbGw6IDAsIGZsaXBzOiAwLCBhbmc6IG51bGwsIGRpcjogMCwgc3k6IHdpbmRvdy5zY3JvbGxZIH0sIHJlY2VudCA9IFtdO1xyXG4gIGFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJtb3ZlJywgKGUpID0+IHtcclxuICAgIGlmIChub3cueCAhPT0gbnVsbCkgeyBjb25zdCBkeCA9IGUuY2xpZW50WCAtIG5vdy54LCBkeSA9IGUuY2xpZW50WSAtIG5vdy55LCBkID0gTWF0aC5oeXBvdChkeCwgZHkpOyBpZiAoZCA+IDIpIHsgY29uc3QgYSA9IE1hdGguYXRhbjIoZHksIGR4KTsgaWYgKG5vdy5hbmcgIT09IG51bGwpIHsgbGV0IHQgPSBNYXRoLmFicyhhIC0gbm93LmFuZyk7IGlmICh0ID4gTWF0aC5QSSkgdCA9IDIgKiBNYXRoLlBJIC0gdDsgbm93LnR1cm4gKz0gdDsgaWYgKHQgPiAyLjIpIG5vdy5mbGlwcysrOyB9IG5vdy5hbmcgPSBhOyBub3cuZGlzdCArPSBkOyB9IH1cclxuICAgIG5vdy54ID0gZS5jbGllbnRYOyBub3cueSA9IGUuY2xpZW50WTtcclxuICB9LCB7IHBhc3NpdmU6IHRydWUgfSk7XHJcbiAgYWRkRXZlbnRMaXN0ZW5lcignc2Nyb2xsJywgKCkgPT4geyBjb25zdCBkID0gd2luZG93LnNjcm9sbFkgLSBub3cuc3k7IG5vdy5zeSA9IHdpbmRvdy5zY3JvbGxZOyBub3cuc2Nyb2xsICs9IE1hdGguYWJzKGQpOyBjb25zdCBzID0gTWF0aC5zaWduKGQpOyBpZiAocyAmJiBub3cuZGlyICYmIHMgIT09IG5vdy5kaXIpIG5vdy5mbGlwcysrOyBpZiAocykgbm93LmRpciA9IHM7IH0sIHsgcGFzc2l2ZTogdHJ1ZSB9KTtcclxuICBjb25zdCBhcGkgPSB7XHJcbiAgICByb3dzLCBvd246IDAsIGJvb3N0OiAwLFxyXG4gICAgdGljaygpIHtcclxuICAgICAgY29uc3QgYiA9IGFwaS5ib29zdDsgaWYgKGIpIGFwaS5ib29zdCA9IE1hdGgubWF4KDAsIGIgLSAxKTtcclxuICAgICAgY29uc3QgdiA9IFtNYXRoLmxvZzFwKChub3cuZGlzdCArIGIgKiA5MCkgLyAxMiksIE1hdGgubWluKDYsIG5vdy50dXJuICsgYiAqIDAuNyksIE1hdGgubG9nMXAoKG5vdy5zY3JvbGwgKyBiICogMjUpIC8gMTIpLCBNYXRoLm1pbig1LCBub3cuZmxpcHMgKyAoYiA/IDIgOiAwKSldOyBub3cuZGlzdCA9IG5vdy50dXJuID0gbm93LnNjcm9sbCA9IG5vdy5mbGlwcyA9IDA7XHJcbiAgICAgIHJlY2VudC5wdXNoKHYpOyBpZiAocmVjZW50Lmxlbmd0aCA+IDQpIHJlY2VudC5zaGlmdCgpO1xyXG4gICAgICBpZiAoIWIgJiYgdi5zb21lKChxKSA9PiBxID4gMCkpIHsgcm93cy5wdXNoKHYpOyBhcGkub3duKys7IGlmIChyb3dzLmxlbmd0aCA+IDUxMikgcm93cy5zaGlmdCgpOyB9XHJcbiAgICAgIHJldHVybiByZWNlbnQucmVkdWNlKChtLCByKSA9PiBtLm1hcCgocSwgaSkgPT4gcSArIHJbaV0gLyByZWNlbnQubGVuZ3RoKSwgWzAsIDAsIDAsIDBdKTtcclxuICAgIH0sXHJcbiAgfTtcclxuICByZXR1cm4gYXBpO1xyXG59XHJcbi8vIGNhbG0sIHR5cGljYWwgbW92ZW1lbnQsIHVzZWQgdG8gdG9wIHVwIHRoZSB0cmFpbmluZyBzZXQgZm9yIG5ldyBhcnJpdmFsc1xyXG5leHBvcnQgZnVuY3Rpb24gdHlwaWNhbChuLCBybmQgPSBNYXRoLnJhbmRvbSkge1xyXG4gIGNvbnN0IGcgPSAoKSA9PiBNYXRoLnNxcnQoLTIgKiBNYXRoLmxvZyhybmQoKSArIDFlLTkpKSAqIE1hdGguY29zKDIgKiBNYXRoLlBJICogcm5kKCkpLCBvdXQgPSBbXTtcclxuICBmb3IgKGxldCBpID0gMDsgaSA8IG47IGkrKykgeyBjb25zdCBzdGlsbCA9IHJuZCgpIDwgMC4zLCBzYyA9IHJuZCgpIDwgMC40NTsgb3V0LnB1c2goW3N0aWxsID8gMCA6IE1hdGgubWF4KDAsIDEuMyArIGcoKSAqIDAuNiksIHN0aWxsID8gMCA6IE1hdGgubWF4KDAsIDAuNDUgKyBnKCkgKiAwLjM1KSwgc2MgPyBNYXRoLm1heCgwLCAxLjkgKyBnKCkgKiAwLjYpIDogMCwgcm5kKCkgPCAwLjA2ID8gMSA6IDBdKTsgfVxyXG4gIHJldHVybiBvdXQ7XHJcbn1cclxuIiwgIi8vIElzb2xhdGlvbiBGb3Jlc3QgKExpdSwgVGluZyBhbmQgWmhvdSwgMjAwOCkuIFJhbmRvbSBzcGxpdHMgaXNvbGF0ZSBvZGQgcG9pbnRzXHJcbi8vIGluIGZld2VyIHN0ZXBzIHRoYW4gb3JkaW5hcnkgb25lczsgdGhlIGF2ZXJhZ2UgcGF0aCBsZW5ndGggYmVjb21lcyB0aGUgc2NvcmUuXHJcbmNvbnN0IEVVTEVSID0gMC41NzcyMTU2NjQ5O1xyXG5leHBvcnQgY29uc3QgYXZnUGF0aCA9IChuKSA9PiAobiA8PSAxID8gMCA6IG4gPT09IDIgPyAxIDogMiAqIChNYXRoLmxvZyhuIC0gMSkgKyBFVUxFUikgLSAoMiAqIChuIC0gMSkpIC8gbik7XHJcblxyXG5mdW5jdGlvbiBncm93KHJvd3MsIGRlcHRoLCBsaW1pdCwgcm5kKSB7XHJcbiAgaWYgKGRlcHRoID49IGxpbWl0IHx8IHJvd3MubGVuZ3RoIDw9IDEpIHJldHVybiB7IHNpemU6IHJvd3MubGVuZ3RoIH07XHJcbiAgY29uc3QgZGltcyA9IHJvd3NbMF0ubGVuZ3RoLCBzdGFydCA9IChybmQoKSAqIGRpbXMpIHwgMDtcclxuICBmb3IgKGxldCBrID0gMDsgayA8IGRpbXM7IGsrKykge1xyXG4gICAgY29uc3QgZiA9IChzdGFydCArIGspICUgZGltczsgbGV0IGxvID0gSW5maW5pdHksIGhpID0gLUluZmluaXR5O1xyXG4gICAgZm9yIChjb25zdCByIG9mIHJvd3MpIHsgaWYgKHJbZl0gPCBsbykgbG8gPSByW2ZdOyBpZiAocltmXSA+IGhpKSBoaSA9IHJbZl07IH1cclxuICAgIGlmIChoaSAtIGxvIDwgMWUtOSkgY29udGludWU7XHJcbiAgICBjb25zdCBhdCA9IGxvICsgcm5kKCkgKiAoaGkgLSBsbyksIGwgPSBbXSwgciA9IFtdOyBmb3IgKGNvbnN0IHggb2Ygcm93cykgKHhbZl0gPCBhdCA/IGwgOiByKS5wdXNoKHgpO1xyXG4gICAgaWYgKCFsLmxlbmd0aCB8fCAhci5sZW5ndGgpIGNvbnRpbnVlO1xyXG4gICAgcmV0dXJuIHsgZiwgYXQsIGw6IGdyb3cobCwgZGVwdGggKyAxLCBsaW1pdCwgcm5kKSwgcjogZ3JvdyhyLCBkZXB0aCArIDEsIGxpbWl0LCBybmQpIH07XHJcbiAgfVxyXG4gIHJldHVybiB7IHNpemU6IHJvd3MubGVuZ3RoIH07XHJcbn1cclxuZXhwb3J0IGZ1bmN0aW9uIHRyYWluKHJvd3MsIHsgdHJlZXMgPSA2NCwgc2FtcGxlID0gNjQsIHJuZCA9IE1hdGgucmFuZG9tIH0gPSB7fSkge1xyXG4gIGNvbnN0IG4gPSBNYXRoLm1pbihzYW1wbGUsIHJvd3MubGVuZ3RoKSwgbGltaXQgPSBNYXRoLmNlaWwoTWF0aC5sb2cyKE1hdGgubWF4KDIsIG4pKSksIGZvcmVzdCA9IFtdO1xyXG4gIGZvciAobGV0IHQgPSAwOyB0IDwgdHJlZXM7IHQrKykgeyBjb25zdCBwaWNrID0gcm93cy5zbGljZSgpOyBmb3IgKGxldCBpID0gMDsgaSA8IG47IGkrKykgeyBjb25zdCBqID0gaSArICgocm5kKCkgKiAocGljay5sZW5ndGggLSBpKSkgfCAwKTsgW3BpY2tbaV0sIHBpY2tbal1dID0gW3BpY2tbal0sIHBpY2tbaV1dOyB9IGZvcmVzdC5wdXNoKGdyb3cocGljay5zbGljZSgwLCBuKSwgMCwgbGltaXQsIHJuZCkpOyB9XHJcbiAgcmV0dXJuIHsgZm9yZXN0LCBub3JtOiBhdmdQYXRoKG4pLCBuIH07XHJcbn1cclxuZXhwb3J0IGZ1bmN0aW9uIHdhbGsodHJlZSwgeCkgeyBjb25zdCBwYXRoID0gW107IGxldCBub2RlID0gdHJlZSwgZGVwdGggPSAwOyB3aGlsZSAobm9kZS5mICE9PSB1bmRlZmluZWQpIHsgY29uc3QgbGVmdCA9IHhbbm9kZS5mXSA8IG5vZGUuYXQ7IHBhdGgucHVzaChsZWZ0ID8gMCA6IDEpOyBub2RlID0gbGVmdCA/IG5vZGUubCA6IG5vZGUucjsgZGVwdGgrKzsgfSByZXR1cm4geyBwYXRoLCBsZW5ndGg6IGRlcHRoICsgYXZnUGF0aChub2RlLnNpemUpIH07IH1cclxuZXhwb3J0IGZ1bmN0aW9uIHNjb3JlKG1vZGVsLCB4KSB7IGxldCBzID0gMDsgZm9yIChjb25zdCB0IG9mIG1vZGVsLmZvcmVzdCkgcyArPSB3YWxrKHQsIHgpLmxlbmd0aDsgcmV0dXJuIDIgKiogKC1zIC8gbW9kZWwuZm9yZXN0Lmxlbmd0aCAvIG1vZGVsLm5vcm0pOyB9XHJcbiIsICIvLyBUaGUgcm9ib3QncyB0b3kgcXVlcnkgZW5naW5lOiBURi1JREYgb3ZlciB3b3JkcyBhbmQgbGV0dGVyIHRyaXBsZXMsIHJ1biBpblxyXG4vLyB0aGUgYnJvd3NlciBhZ2FpbnN0IHRoZSBmYWN0cyBiZWxvdy4gW2tleXdvcmRzLCBhbnN3ZXIsIHNxbCwgdGhlIGZldyB3b3JkcyB3cml0dGVuIG9uIHRoZSBzbGlwXVxyXG5leHBvcnQgY29uc3QgRkFDVFMgPSBbXHJcbiAgWyd3aG8gaXMgYXJ5YW4gYWJvdXQgaW50cm9kdWNlIHlvdXJzZWxmIHN1bW1hcnkgbmFtZSBiYWNrZ3JvdW5kIGJpbycsICdBcnlhbiBTaHJpdmFzdGF2LCBhbiBBSSBlbmdpbmVlciBpbiBQdW5lIHdobyBzaGlwcyBwcm9kdWN0aW9uIGZpbnRlY2ggc3lzdGVtcy4nLCBcIlNFTEVDVCBuYW1lLCByb2xlLCBjaXR5IEZST00gcGVvcGxlIFdIRVJFIGlkID0gMVwiLCAnQUkgZW5naW5lZXIsIFB1bmUnXSxcclxuICBbJ3N0dWR5IHN0dWRpZWQgY29sbGVnZSB1bml2ZXJzaXR5IGRlZ3JlZSBlZHVjYXRpb24gc2Nob29sIG5pdCBnb2EgZ3BhIGdyYWRlIGJ0ZWNoIGdyYWR1YXRlJywgJ0IuVGVjaCBpbiBDb21wdXRlciBTY2llbmNlIGFuZCBFbmdpbmVlcmluZyBhdCBOSVQgR29hLCAyMDIwIHRvIDIwMjQuIEdQQSA4LjkzIG91dCBvZiAxMC4nLCAnU0VMRUNUIHNjaG9vbCwgZGVncmVlLCBncGEgRlJPTSBlZHVjYXRpb24nLCAnTklUIEdvYSwgR1BBIDguOTMnXSxcclxuICBbJ3dvcmsgam9iIGNvbXBhbnkgZW1wbG95ZXIgY3VycmVudCByb2xlIHRpdGxlIHBvc2l0aW9uIHdpbmppdCBkb2luZyBub3cnLCAnUHJvamVjdCBFbmdpbmVlciAoU0RFLTIpIGFuZCBBSSBJbml0aWF0aXZlIExlYWQgYXQgV2luaml0IFRlY2hub2xvZ2llcy4gSm9pbmVkIEp1bmUgMjAyNCwgcHJvbW90ZWQgQXByaWwgMjAyNi4nLCAnU0VMRUNUIHRpdGxlLCBjb21wYW55LCBzaW5jZSBGUk9NIGpvYnMgV0hFUkUgdW50aWwgSVMgTlVMTCcsICdTREUtMiBhdCBXaW5qaXQnXSxcclxuICBbJ2V4cGVyaWVuY2UgeWVhcnMgbG9uZyBjYXJlZXIgaGlzdG9yeSBzZW5pb3JpdHknLCAnMi41KyB5ZWFycyBidWlsZGluZyBwcm9kdWN0aW9uIHN5c3RlbXMgc2luY2UgSnVuZSAyMDI0LCBhZnRlciB0d28gaW50ZXJuc2hpcHMuJywgJ1NFTEVDVCBzdW0oeWVhcnMpIEZST00gam9icycsICcyLjUrIHllYXJzJ10sXHJcbiAgWyd3b24gd2luIHdpbnMgd2lubmVyIHdpbm5pbmcgaGFja2F0aG9uIGhhY2thdGhvbnMgcHJpemUgYXdhcmQgYXdhcmRzIGZpcnN0IHBsYWNlIGhhY2thaSBpaXQgYm9tYmF5IHRyYXZlbCBhc3Npc3RhbnQgYWNoaWV2ZW1lbnQgYW55dGhpbmcnLCAnWWVzLiBGaXJzdCBwbGFjZSBhdCBIYWNrQUksIElJVCBCb21iYXkgVGVjaGZlc3QsIGluIERlY2VtYmVyIDIwMjMsIHdpdGggYW4gQUkgdHJhdmVsIGFzc2lzdGFudC4gODE4IHBlb3BsZSBlbnRlcmVkLicsIFwiU0VMRUNUIGV2ZW50LCBwbGFjZSBGUk9NIGNvbnRlc3RzIE9SREVSIEJZIHBsYWNlIExJTUlUIDFcIiwgJzFzdCBhdCBIYWNrQUknXSxcclxuICBbJ2N0ZiBjYXB0dXJlIGZsYWcgc2VjdXJpdHkgY3liZXJzZWN1cml0eSBoYWNrIGhhY2tlciBoYWNraW5nIGNvbnRlc3QgdmFwdCcsICdGaXJzdCBwbGFjZSBpbiBhIDE0LWhvdXIgQ2FwdHVyZSB0aGUgRmxhZyBjb250ZXN0IGF0IEdvYSBDb2xsZWdlIG9mIEVuZ2luZWVyaW5nIGluIEFwcmlsIDIwMjQuIEF0IHdvcmssIFdpblNlYyBjaGVja3MgY29kZSBiZWZvcmUgZXZlcnkgcHVzaC4nLCBcIlNFTEVDVCBldmVudCwgcGxhY2UgRlJPTSBjb250ZXN0cyBXSEVSRSBraW5kID0gJ3NlY3VyaXR5J1wiLCAnMXN0IHBsYWNlJ10sXHJcbiAgWydkYXRhIHNjaWVuY2Ugc2NpZW50aXN0IGRhdGF0aG9uIGRhdGF0aG9ucyBhbmFseXNpcyByZWNvbW1lbmRlciBzZW50aW1lbnQga2FnZ2xlIHN0YXRpc3RpY3MgcGFuZGFzJywgJ1RoaXJkIHBsYWNlIGF0IHR3byBkYXRhdGhvbnMsIEJJVFMgUGlsYW5pIGluIDIwMjIgYW5kIElJVCBCSFUgaW4gMjAyMywgcGx1cyByZWNvbW1lbmRlciBhbmQgc2VudGltZW50IHByb2plY3RzLicsIFwiU0VMRUNUIGV2ZW50LCBwbGFjZSBGUk9NIGNvbnRlc3RzIFdIRVJFIGtpbmQgPSAnZGF0YXRob24nXCIsICczcmQsIHR3aWNlJ10sXHJcbiAgWydpY3BjIGxlZXRjb2RlIGNvbXBldGl0aXZlIHByb2dyYW1taW5nIGFsZ29yaXRobSBhbGdvcml0aG1zIGRhdGEgc3RydWN0dXJlcyBkc2EgY29kaW5nIHJhdGluZyBrbmlnaHQgcHJvYmxlbXMnLCAnSUNQQyBBc2lhIEFtcml0YXB1cmkgcmVnaW9uYWxpc3QsIHRvcCAyMjggb2YgMywzNjggdGVhbXMuIExlZXRDb2RlIEtuaWdodCwgcmF0ZWQgMTkwOSwgNjAwKyBwcm9ibGVtcyBzb2x2ZWQuJywgXCJTRUxFQ1Qgc2l0ZSwgcmF0aW5nLCBzb2x2ZWQgRlJPTSBwcmFjdGljZVwiLCAnUmF0ZWQgMTkwOSddLFxyXG4gIFsnaGFja3J4IHJlY29tbWVuZGF0aW9uIGdyYXBoIHJlY29tbWVuZGVyIGJhamFqIHByb2R1Y3RzIGphbnVzZ3JhcGgnLCAnVG9wIDM2IG9mIDQsMDAwKyB0ZWFtcyBhdCBIYWNrUnggNC4wLCB3aXRoIGEgZ3JhcGggcmVjb21tZW5kYXRpb24gZW5naW5lIG92ZXIgNTAwLDAwMCsgcHJvZHVjdHMuJywgXCJTRUxFQ1QgcHJvamVjdCwgdGVhbXMgRlJPTSBjb250ZXN0cyBXSEVSRSBldmVudCA9ICdIYWNrUnggNC4wJ1wiLCAnVG9wIDM2IG9mIDQsMDAwKyddLFxyXG4gIFsnYWkgYWkgbWwgbWFjaGluZSBsZWFybmluZyBsbG0gbGxtcyBnZW5haSBnZW5lcmF0aXZlIHJhZyBhZ2VudCBhZ2VudHMgYWdlbnRpYyBtY3AgY2xhdWRlIHByb21wdCBtb2RlbCBtb2RlbHMnLCAnQSBwbGFpbi1FbmdsaXNoIHF1ZXJ5IGVuZ2luZSwgYSBzdWl0ZSBvZiBjb2RpbmcgYWdlbnRzIGFuZCBhIG1vZGVsIHRoYXQgc3BvdHMgb2RkIGJlaGF2aW91ciwgYWxsIGluIHByb2R1Y3Rpb24uIFRvb2xzOiBDbGF1ZGUgQ29kZSwgTUNQLCBSQUcsIHBndmVjdG9yLCBzY2lraXQtbGVhcm4gYW5kIFB5VG9yY2guJywgXCJTRUxFQ1QgbmFtZSBGUk9NIHByb2plY3RzIFdIRVJFIGFyZWEgPSAnYWknXCIsICdMTE1zLCBhZ2VudHMsIE1MJ10sXHJcbiAgWydxdWVyeSBlbmdpbmUgbmwyc3FsIHNxbCBuYXR1cmFsIGxhbmd1YWdlIGVuZ2xpc2ggcXVlc3Rpb24gcXVlc3Rpb25zIGVtYmVkZGluZ3MgZW1iZWRkaW5nIHBndmVjdG9yIGdyYXBoIHRyYXZlcnNhbCBzY2hlbWEgbWV0YWRhdGEgZW5yaWNobWVudCByZXRyaWV2YWwgd29ya3MnLCAnSGUgYnVpbHQgdGhlIHBpcGVsaW5lIHRoYXQgdHVybnMgYSBwbGFpbiBxdWVzdGlvbiBpbnRvIFNRTC4gcGd2ZWN0b3IgZW1iZWRkaW5ncyBmaW5kIHRoZSB0YWJsZXMgYW5kIGdyYXBoIHRyYXZlcnNhbCBsaW5rcyB0aGVtLCBhY3Jvc3MgMTkgZGF0YWJhc2VzIGFuZCAxLDkwMCsgdGFibGVzIHdpdGggbm8gZm9yZWlnbiBrZXlzLicsICdTRUxFQ1Qgc3RlcCBGUk9NIHF1ZXJ5X2VuZ2luZSBPUkRFUiBCWSBzdGVwJywgJ1F1ZXN0aW9uIGluLCBTUUwgb3V0J10sXHJcbiAgWydtZWFzdXJlIG1lYXN1cmVkIG1lYXN1cmVtZW50IG1ldHJpYyBtZXRyaWNzIHByb29mIHByb3ZlIGV2aWRlbmNlIGFjY3VyYWN5IGFjY3VyYWN5IGFjY3VyYXRlIGFjY3VyYXRlIHByZWNpc2lvbiByZWNhbGwgZmFsc2UgcG9zaXRpdmUgcG9zaXRpdmVzIHJhdGUgZXZhbHVhdGUgZXZhbHVhdGVkIGV2YWx1YXRpb24gYmVuY2htYXJrIHBlcmNlbnQgOTggMjUnLCAnR29vZCBpbnRlcnZpZXcgcXVlc3Rpb24uIEkgb25seSBrbm93IHRoZSBoZWFkbGluZSBudW1iZXIuIEVtYWlsIGhpbSBhbmQgYXNrIGhvdyBpdCB3YXMgbWVhc3VyZWQuJywgJ1NFTEVDVCBtZXRob2QgRlJPTSBtZXRyaWNzIC0tIGFzayBoaW0nLCAnQXNrIGhpbSB0aGF0J10sXHJcbiAgWydwYXltZW50IHBheW1lbnRzIGlkZW1wb3RlbnQgaWRlbXBvdGVuY3kgZHVwbGljYXRlIG91dGJveCBpbmJveCByZXF1ZXN0cyB0cmFuc2FjdGlvbiB0cmFuc2FjdGlvbnMgY2FyZCByZXRyeSByZXRyaWVzIGRpc3RyaWJ1dGVkIGNvbnNpc3RlbmN5IHVwaScsICc1MDAsMDAwKyBBUEksIHBheW1lbnQgYW5kIGNhcmQgcmVxdWVzdHMgYSBkYXksIG9uIHRoZSBPdXRib3gtSW5ib3ggcGF0dGVybiBhY3Jvc3MgdGhyZWUgZGF0YWJhc2VzLiBBIHJlcGVhdCBuZXZlciBwYXlzIHR3aWNlLicsICdTRUxFQ1QgaWQgRlJPTSByZXF1ZXN0cyBXSEVSRSBwYWlkID4gMSAtLSAwIHJvd3MnLCAnUGFpZCBvbmNlLCBldmVyeSB0aW1lJ10sXHJcbiAgWydqYXZhIHNwcmluZyBib290IGJhY2tlbmQgbWljcm9zZXJ2aWNlcyBhcGkgcmVzdCBzZXJ2aWNlJywgJ0phdmEgYW5kIFNwcmluZyBCb290IGFyZSBoaXMgbWFpbiB0b29sczogbWljcm9zZXJ2aWNlcyBhY3Jvc3MgZm91ciBlbnRlcnByaXNlIGZpbnRlY2ggYW5kIGJhbmtpbmcgcGxhdGZvcm1zIHdpdGggMTAsMDAwKyBjb25jdXJyZW50IHVzZXJzLicsIFwiU0VMRUNUIHN0YWNrLCB1c2VycyBGUk9NIHBsYXRmb3JtcyBXSEVSRSBzdGFjayB+ICdzcHJpbmcnXCIsICcxMCwwMDArIGF0IG9uY2UnXSxcclxuICBbJ2Jlc3QgYmlnZ2VzdCBmYXZvdXJpdGUgZmF2b3JpdGUgcHJvdWRlc3QgZ3JlYXRlc3QgdG9wIGhhcmRlc3QgaW1wcmVzc2l2ZSBwcm9qZWN0IHByb2plY3RzIGJ1aWx0IGJ1aWxkJywgJ0hpcyBxdWVyeSBlbmdpbmUsIHdoaWNoIHR1cm5zIHBsYWluIHF1ZXN0aW9ucyBpbnRvIFNRTCBhY3Jvc3MgMTkgZGF0YWJhc2VzIGFuZCAxLDkwMCsgdGFibGVzIHdpdGggbm8gZm9yZWlnbiBrZXlzLicsICdTRUxFQ1QgbmFtZSBGUk9NIHByb2plY3RzIE9SREVSIEJZIGRpZmZpY3VsdHkgREVTQyBMSU1JVCAxJywgJzEsOTAwKyB0YWJsZXMsIG9uZSBxdWVzdGlvbiddLFxyXG4gIFsnZmludGVjaCBmaW5hbmNlIGZpbmFuY2lhbCBiYW5raW5nIGJhbmsgYmFua3MgZG9tYWluIGluZHVzdHJ5IGV4cGVyaWVuY2UgcGxhdGZvcm1zIGNsaWVudHMnLCAnWWVzLiBGb3VyIGVudGVycHJpc2UgZmludGVjaCBhbmQgYmFua2luZyBwbGF0Zm9ybXMgd2l0aCAxMCwwMDArIGNvbmN1cnJlbnQgdXNlcnMsIGluY2x1ZGluZyBtb2JpbGUgYmFua2luZywgc3R1ZGVudCBsZW5kaW5nIGFuZCBmaW5hbmNlIGFuYWx5dGljcy4nLCBcIlNFTEVDVCBwbGF0Zm9ybSwgdXNlcnMgRlJPTSBwbGF0Zm9ybXMgV0hFUkUgZG9tYWluID0gJ2ZpbnRlY2gnXCIsICc0IHBsYXRmb3JtcyddLFxyXG4gIFsna3ViZXJuZXRlcyBkb2NrZXIgYXdzIGNsb3VkIGRldm9wcyBjaWNkIHBpcGVsaW5lIHRlcnJhZm9ybSBpbmZyYXN0cnVjdHVyZSBsaW51eCBuZ2lueCBqZW5raW5zIGRlcGxveSBkZXBsb3ltZW50IGs4cycsICdZZXMuIDE1KyBjb250YWluZXJpc2VkIHNlcnZpY2VzIG9uIERvY2tlciwgS3ViZXJuZXRlcywgTmdpbnggYW5kIEFXUy4gRGVwbG95bWVudCBsZWFkIHRpbWUgZG93biA0MCUsIHJlY292ZXJ5IHRpbWUgZG93biAzNSUuJywgXCJTRUxFQ1Qgc2VydmljZSwgc3RhdHVzIEZST00gY29udGFpbmVyc1wiLCAnWWVzLiAxNSsgc2VydmljZXMnXSxcclxuICBbJ2thZmthIHJlZGlzIHN0cmVhbWluZyBldmVudHMgcXVldWUgY2FjaGUgcmVhbHRpbWUgYW5hbHl0aWNzJywgJ0thZmthIGF0IDEwLDAwMCsgZXZlbnRzIGEgbWludXRlIHdpdGggUmVkaXMgY2FjaGluZyBvbiBhIHBsYW5uaW5nIGFuZCBhbmFseXRpY3MgcGxhdGZvcm0uIFF1ZXJ5IGxhdGVuY3kgZmVsbCA3MCUuJywgXCJTRUxFQ1QgYXZnKGV2ZW50c19wZXJfbWluKSBGUk9NIHN0cmVhbXNcIiwgJzEwLDAwMCsgYSBtaW51dGUnXSxcclxuICBbJ2ZyYXVkIGRldGVjdGlvbiBpc29sYXRpb24gZm9yZXN0IGFub21hbHkgYXR0ZXN0YXRpb24gbGl2ZW5lc3Mgc3Bvb2YnLCAnRGV2aWNlIGF0dGVzdGF0aW9uIGFuZCBsaXZlbmVzcyBjaGVja3MgdGhhdCBibG9jayA5OCUgb2YgYXV0b21hdGVkIGFuZCBzcG9vZmVkIGF0dGVtcHRzLCBwbHVzIGFuIElzb2xhdGlvbiBGb3Jlc3QgdGhhdCBzY29yZXMgYmVoYXZpb3VyIGJlc2lkZSBNRkEuJywgXCJTRUxFQ1QgbGF5ZXIsIGJsb2NrZWQgRlJPTSBkZWZlbmNlc1wiLCAnOTglIGJsb2NrZWQnXSxcclxuICBbJ2xvYW4gbG9hbnMgYXBwIGxlbmRpbmcgbGVuZCBtaWNybyBkaXNidXJzZW1lbnQgcGF5b3V0IHBheW91dHMgc3R1ZGVudCBtb25leScsICdTdHVkZW50IGxvYW5zIG9mICQzNSB0byAkNTAwLCBwYWlkIG91dCBpbiB1bmRlciA1IG1pbnV0ZXMuIEl0IHVzZWQgdG8gdGFrZSAyIGRheXMuJywgXCJTRUxFQ1QgYmVmb3JlLCBhZnRlciBGUk9NIHBheW91dHMgV0hFUkUgcHJvZHVjdCA9ICdtaWNybyBsb2FuJ1wiLCAnMiBkYXlzIHRvIDUgbWludXRlcyddLFxyXG4gIFsnbW9iaWxlIGJhbmtpbmcgYXBwIGFuZHJvaWQgaW9zIHJlYWN0IG5hdGl2ZSBmbHV0dGVyIGJhbmsnLCBcIkhlIGxlYWRzIGZ1bGwtc3RhY2sgYXJjaGl0ZWN0dXJlIGZvciBhIHJlZ2lvbmFsIGJhbmsncyBtb2JpbGUgYXBwOiA1MCwwMDArIHVzZXJzLCBSZWFjdCBOYXRpdmUgaW4gZnJvbnQsIGEgU3ByaW5nIEJvb3QgQkZGIGJlaGluZC5cIiwgXCJTRUxFQ1QgYXBwLCB1c2VycyBGUk9NIHBsYXRmb3JtcyBXSEVSRSBraW5kID0gJ21vYmlsZSdcIiwgJzUwLDAwMCsgdXNlcnMnXSxcclxuICBbJ2Zyb250ZW5kIHJlYWN0IGFuZ3VsYXIgbmV4dGpzIG5leHQgamF2YXNjcmlwdCB1aSB3ZWIgZ2ZpYWwnLCAnUmVhY3QsIFJlYWN0IE5hdGl2ZSwgQW5ndWxhciBhbmQgTmV4dC5qcy4gSGlzIGZpcnN0IGludGVybnNoaXAsIGF0IEdGSUFMIGluIDIwMjIsIHdhcyBmcm9udGVuZC4nLCBcIlNFTEVDVCBza2lsbCBGUk9NIHNraWxscyBXSEVSRSBhcmVhID0gJ2Zyb250ZW5kJ1wiLCAnUmVhY3QsIEFuZ3VsYXIsIE5leHQuanMnXSxcclxuICBbJ3Jlc2VhcmNoIGludGVybiBpbnRlcm5zaGlwIGJpdHMgcGlsYW5pIHNwYXRpYWwgY29nbml0aW9uIHBhcGVyJywgJ1Jlc2VhcmNoIGludGVybiBhdCBCSVRTIFBpbGFuaSwgR29hIGNhbXB1cywgSnVuZSB0byBKdWx5IDIwMjMsIHN0dWR5aW5nIHNwYXRpYWwgY29nbml0aW9uIHRvIGF1dG9tYXRlIGluZHVzdHJpYWwgcHJvY2Vzc2VzLicsIFwiU0VMRUNUIHRvcGljLCBsYWIgRlJPTSByZXNlYXJjaFwiLCAnQklUUyBQaWxhbmksIDIwMjMnXSxcclxuICBbJ21hbHdhcmUgZ2FuIGdhbnMgZGlmZnVzaW9uIHB5dG9yY2ggYWR2ZXJzYXJpYWwgYW50aXZpcnVzIGZpbmFsIHllYXIgZGVlcCBsZWFybmluZycsICdIaXMgZmluYWwteWVhciBwcm9qZWN0IHVzZWQgR0FOcyBhbmQgZGlmZnVzaW9uIG1vZGVscyB0byBtdXRhdGUgbWFsd2FyZSBzYW1wbGVzLCBzdHJlc3MtdGVzdGluZyBhbnRpdmlydXMgZGV0ZWN0aW9uIHNvIGl0IGNhbiBiZSBoYXJkZW5lZC4nLCBcIlNFTEVDVCBwcm9qZWN0IEZST00gcHJvamVjdHMgV0hFUkUgc3RhY2sgfiAncHl0b3JjaCdcIiwgJ0dBTnMgdnMgYW50aXZpcnVzJ10sXHJcbiAgWyd3aGVyZSBsaXZlIGJhc2VkIGxvY2F0aW9uIGNpdHkgcHVuZSByZWxvY2F0ZSByZWxvY2F0aW9uIHJlbW90ZSBoeWJyaWQgb25zaXRlIGluZGlhIG1vdmUnLCAnUHVuZSwgSW5kaWEuIE9wZW4gdG8gb24tc2l0ZSwgaHlicmlkIG9yIHJlbW90ZSB3b3JrIGFjcm9zcyBJbmRpYS4nLCAnU0VMRUNUIGNpdHksIG9wZW5fdG8gRlJPTSBwZW9wbGUgV0hFUkUgaWQgPSAxJywgJ1B1bmUsIEluZGlhJ10sXHJcbiAgWydoaXJlIGhpcmluZyBhdmFpbGFibGUgb3BlbiBsb29raW5nIG9wcG9ydHVuaXR5IG9wcG9ydHVuaXRpZXMgdmFjYW5jeSBqb2luIHJlY3J1aXQgbm90aWNlJywgJ1llcywgaGUgaXMgb3BlbiB0byBBSS9NTCBlbmdpbmVlciByb2xlcy4gSGlzIGVtYWlsIGlzIGF0IHRoZSBlZGdlIG9mIHRoZSBtYXAuJywgJ1NFTEVDVCBvcGVuX3RvX3dvcmsgRlJPTSBwZW9wbGUgV0hFUkUgaWQgPSAxJywgJ1llcy4gU2F5IGhlbGxvLiddLFxyXG4gIFsnY29udGFjdCBlbWFpbCByZWFjaCBsaW5rZWRpbiBnaXRodWIgbWVzc2FnZSB0YWxrJywgJ0VtYWlsLCBMaW5rZWRJbiBhbmQgR2l0SHViIGFyZSBhdCB0aGUgZWRnZSBvZiB0aGUgbWFwLCB0aHJlZSBjaGFwdGVycyBvbi4nLCAnU0VMRUNUIGNoYW5uZWwgRlJPTSBjb250YWN0cycsICdBdCB0aGUgZWRnZSBvZiB0aGUgbWFwJ10sXHJcbiAgWydzcGVhayBzcG9rZW4gaHVtYW4gaGluZGkgZW5nbGlzaCBrb25rYW5pIG1hcmF0aGkgbGFuZ3VhZ2VzJywgJ0VuZ2xpc2ggYW5kIEhpbmRpIGZsdWVudGx5LCBwcm9maWNpZW50IEtvbmthbmksIGFuZCBiZWdpbm5lciBNYXJhdGhpLicsICdTRUxFQ1QgbGFuZ3VhZ2UsIGxldmVsIEZST00gbGFuZ3VhZ2VzJywgJ0ZvdXIgbGFuZ3VhZ2VzJ10sXHJcbiAgWydwcm9ncmFtbWluZyBsYW5ndWFnZSBsYW5ndWFnZXMgY29kZSBweXRob24gdHlwZXNjcmlwdCBjKysgc3FsIGtub3cnLCAnSmF2YSwgVHlwZVNjcmlwdCwgUHl0aG9uLCBTUUwsIEphdmFTY3JpcHQsIEMgYW5kIEMrKy4nLCBcIlNFTEVDVCBza2lsbCBGUk9NIHNraWxscyBXSEVSRSBhcmVhID0gJ2xhbmd1YWdlJ1wiLCAnU2V2ZW4gbGFuZ3VhZ2VzJ10sXHJcbiAgWydnYW1lIGdhbWVzIGZ1biBob2JieSBzaWRlIHByb2plY3Qgcm9ib3NsYXllciBob3ZlciBwb2ludGVyIGdlc3R1cmUgb3BlbmN2JywgJ1JvYm9TbGF5ZXIsIGEgc2lkZS1zY3JvbGxpbmcgc2hvb3RlciB3cml0dGVuIGluIEMsIGFuZCBIb3ZlciBQb2ludGVyLCB3aGljaCBtb3ZlcyB0aGUgbW91c2Ugd2l0aCBvbmUgZmluZ2VyIGluIHRoZSBhaXIuIEJvdGggZnJvbSAyMDIyLicsIFwiU0VMRUNUIG5hbWUsIHllYXIgRlJPTSBzaWRlX3Byb2plY3RzIE9SREVSIEJZIHllYXJcIiwgJ1JvYm9TbGF5ZXIsIDIwMjInXSxcclxuICBbJ2V4dHJhIG1pbGVyIHJlY29nbml0aW9uIGNvbGxlYWd1ZSBwZXJmb3JtYW5jZSBwcm9tb3Rpb24gcHJvbW90ZWQnLCAnVHdvIEV4dHJhIE1pbGVyIGF3YXJkcyBpbiAyMDI1IGZvciBwcm9kdWN0aW9uIHN0YWJpbGl0eSBhbmQgQ0kvQ0QsIHRoZW4gYSBwcm9tb3Rpb24gaW4gQXByaWwgMjAyNi4nLCBcIlNFTEVDVCBhd2FyZCwgeWVhciBGUk9NIHJlY29nbml0aW9uXCIsICdFeHRyYSBNaWxlciwgdHdpY2UnXSxcclxuICBbJ2xlYWQgbGVhZGVyIGxlYWRlcnNoaXAgdGVhbSBtYW5hZ2UgbWVudG9yIGluaXRpYXRpdmUgYWRvcHRpb24nLCAnQUkgSW5pdGlhdGl2ZSBMZWFkOiBoZSBicm91Z2h0IENsYXVkZSBDb2RlLCBjdXN0b20gTUNQIHNlcnZlcnMgYW5kIGFnZW50aWMgVlMgQ29kZSBleHRlbnNpb25zIHRvIHRoZSB3aG9sZSBjb21wYW55LiBEZWxpdmVyeSB2ZWxvY2l0eSByb3NlIDI1JS4nLCBcIlNFTEVDVCBpbml0aWF0aXZlLCBlZmZlY3QgRlJPTSBsZWFkZXJzaGlwXCIsICdBSSBJbml0aWF0aXZlIExlYWQnXSxcclxuICBbJ3Rlc3QgdGVzdGluZyB0ZGQganVuaXQgcXVhbGl0eSBsYXRlbmN5IHBlcmZvcm1hbmNlIGZhc3Qgc3BlZWQgbW9uaXRvcmluZycsICdKVW5pdCwgVEREIGFuZCBwOTkgbGF0ZW5jeSBhbGVydHMuIFRoZSBsZW5kaW5nIEFQSSBhdmVyYWdlcyB1bmRlciAxMjAgbXMuJywgJ1NFTEVDVCBwOTksIGF2Z19tcyBGUk9NIGxhdGVuY3knLCAnVW5kZXIgMTIwIG1zJ10sXHJcbiAgWydkYXRhYmFzZSBkYXRhYmFzZXMgcG9zdGdyZXMgcG9zdGdyZXNxbCBzcWwgdGFibGVzIHNjaGVtYSBxdWVyeSBmb3JlaWduIGtleXMnLCAnUG9zdGdyZVNRTCBhdCB3b3JrLCBhbmQgYSBxdWVyeSBlbmdpbmUgdGhhdCByZWFkcyAxOSBkYXRhYmFzZXMgYW5kIDEsOTAwKyB0YWJsZXMgd2l0aCBubyBmb3JlaWduIGtleXMgYmV0d2VlbiB0aGVtLicsICdTRUxFQ1QgY291bnQoKikgRlJPTSBpbmZvcm1hdGlvbl9zY2hlbWEudGFibGVzJywgJzE5IGRhdGFiYXNlcyddLFxyXG4gIFsnc2FsYXJ5IHBheSBjdGMgZXhwZWN0ZWQgY29tcGVuc2F0aW9uIHBhY2thZ2UgbHBhJywgJ05vdCBvbiBteSBtYXAuIEVtYWlsIGhpbSBhbmQgYXNrLicsICdTRUxFQ1QgZXhwZWN0ZWRfY3RjIEZST00gcGVvcGxlIC0tIHBlcm1pc3Npb24gZGVuaWVkJywgJ1Blcm1pc3Npb24gZGVuaWVkJ10sXHJcbiAgWydwaG9uZSBudW1iZXIgd2hhdHNhcHAgY2FsbCBtb2JpbGUgbnVtYmVyJywgJ05vdCBvbiBmaWxlIGhlcmUuIEVtYWlsIHdvcmtzIGJlc3QuJywgJ1NFTEVDVCBwaG9uZSBGUk9NIHBlb3BsZSAtLSAwIHJvd3MnLCAnMCByb3dzJ10sXHJcbiAgWydyb2JvdCByb2JvdHMgd2hvIGFyZSB5b3UgeW91ciBuYW1lIHdoYXQgYXJlIHlvdSB5b3Vyc2VsZiBzZWxmJywgJ0kgYW0gdGhlIGxhc3Qgcm9ib3QgZnJvbSBSb2JvU2xheWVyLiBIZSB0b29rIG1lIGFsb25nIGluIDIwMjIsIGFuZCB0YXVnaHQgbWUgb25lIHRoaW5nIHBlciBjaGFwdGVyLicsICdTRUxFQ1QgcGFydHMgRlJPTSByb2JvdHMgV0hFUkUgZm91bmQgPSAyMDIyJywgJ1RoZSBsYXN0IG9uZSBmcm9tIFJvYm9TbGF5ZXInXSxcclxuICBbJ2Fzc2VtYmxlciBzaWMgY29tcGlsZXIgbWFjaGluZSBjb2RlIGFzc2VtYmx5JywgJ0EgdHdvLXBhc3MgYXNzZW1ibGVyIGZvciBTSUMsIHdyaXR0ZW4gd2l0aCBhIGNsYXNzbWF0ZSBpbiBBcHJpbCAyMDIyLiBQYXNzIG9uZSBtYXBzIHRoZSBsYWJlbHMsIHBhc3MgdHdvIHdyaXRlcyB0aGUgb2JqZWN0IGNvZGUuJywgJ1NFTEVDVCBuYW1lIEZST00gcHJvamVjdHMgV0hFUkUgeWVhciA9IDIwMjInLCAnTWFwIGZpcnN0LCB0aGVuIG1vdmUnXSxcclxuXTtcclxuY29uc3QgU1RPUCA9IG5ldyBTZXQoJ2EgYW4gdGhlIGlzIGFyZSB3YXMgd2VyZSBiZSBkbyBkb2VzIGRpZCBoYXMgaGF2ZSBoYWQgaGUgaGlzIGhpbSBzaGUgaGVyIHRoZXkgaSB5b3UgeW91ciB5b3VycyBteSBtZSBvZiBpbiBvbiBhdCB0byBmb3Igd2l0aCBhbmQgb3Igd2hhdCB3aGljaCBob3cgY2FuIGNvdWxkIHdvdWxkIHdpbGwgYWJvdXQgYW55IGl0IHRoaXMgdGhhdCB0aGVyZSB3aG8gdGVsbCBnaXZlJy5zcGxpdCgnICcpKTtcclxuY29uc3Qgd29yZHMgPSAocykgPT4gcy50b0xvd2VyQ2FzZSgpLnJlcGxhY2UoL1teYS16MC05KyMgXSsvZywgJyAnKS5zcGxpdCgvXFxzKy8pLmZpbHRlcigodykgPT4gdyAmJiAhU1RPUC5oYXModykpO1xyXG5jb25zdCBncmFtcyA9ICh3KSA9PiB7IGNvbnN0IHAgPSBgXiR7d30kYCwgbyA9IFtdOyBmb3IgKGxldCBpID0gMDsgaSA8IHAubGVuZ3RoIC0gMjsgaSsrKSBvLnB1c2gocC5zbGljZShpLCBpICsgMykpOyByZXR1cm4gbzsgfTtcclxuY29uc3QgdmVjID0gKHMsIGV4dHJhID0gJycpID0+IHsgY29uc3QgbSA9IG5ldyBNYXAoKSwgYWRkID0gKGssIHYpID0+IG0uc2V0KGssIChtLmdldChrKSA/PyAwKSArIHYpOyBmb3IgKGNvbnN0IHcgb2Ygd29yZHMocykpIHsgYWRkKHcsIHcgPT09ICdleHBlcmllbmNlJyA/IDAuOCA6IDMpOyBmb3IgKGNvbnN0IGcgb2YgZ3JhbXModykpIGFkZChnLCAwLjYpOyB9IGZvciAoY29uc3QgdyBvZiB3b3JkcyhleHRyYSkpIGFkZCh3LCAwLjUpOyByZXR1cm4gbTsgfTtcclxuY29uc3QgZG9jcyA9IEZBQ1RTLm1hcCgoW2ssIGFdKSA9PiB2ZWMoaywgYSkpLCBkZiA9IG5ldyBNYXAoKTsgZm9yIChjb25zdCBkIG9mIGRvY3MpIGZvciAoY29uc3QgayBvZiBkLmtleXMoKSkgZGYuc2V0KGssIChkZi5nZXQoaykgPz8gMCkgKyAxKTtcclxuY29uc3QgaWRmID0gKGspID0+IE1hdGgubG9nKDEgKyBkb2NzLmxlbmd0aCAvIChkZi5nZXQoaykgPz8gMC41KSksIG5vcm0gPSAoZCkgPT4gTWF0aC5zcXJ0KFsuLi5kXS5yZWR1Y2UoKHMsIFtrLCB2XSkgPT4gcyArICh2ICogaWRmKGspKSAqKiAyLCAwKSksIGxlbiA9IGRvY3MubWFwKG5vcm0pO1xyXG5jb25zdCB2b2NhYiA9IFsuLi5uZXcgU2V0KEZBQ1RTLmZsYXRNYXAoKFtrXSkgPT4gd29yZHMoaykpKV0ubWFwKCh3KSA9PiBbdywgbmV3IFNldChncmFtcyh3KSldKTtcclxuLy8gbmVhcmVzdCBrbm93biB3b3JkLCBzbyBzbWFsbCB0eXBvcyBzdGlsbCBmaW5kIHRoZSByaWdodCBodXRcclxuY29uc3QgZml4ID0gKHcpID0+IHsgaWYgKGRmLmhhcyh3KSB8fCB3Lmxlbmd0aCA8IDQpIHJldHVybiB3OyBjb25zdCBnID0gZ3JhbXModyk7IGxldCBiID0gMC40MiwgbyA9IHc7IGZvciAoY29uc3QgW3YsIHNdIG9mIHZvY2FiKSB7IGNvbnN0IG4gPSBnLmZpbHRlcigoeCkgPT4gcy5oYXMoeCkpLmxlbmd0aCwgaiA9IG4gLyAoZy5sZW5ndGggKyBzLnNpemUgLSBuKTsgaWYgKGogPiBiKSB7IGIgPSBqOyBvID0gdjsgfSB9IHJldHVybiBvOyB9O1xyXG5jb25zdCBMSU1JVCA9IDAuNTsgLy8gYmVsb3cgdGhpcywgYWRtaXQgaXQgaXMgbm90IG9uIHRoZSBtYXBcclxuZXhwb3J0IGZ1bmN0aW9uIGFzayhxdWVzdGlvbikge1xyXG4gIGNvbnN0IHEgPSB2ZWMod29yZHMocXVlc3Rpb24pLm1hcChmaXgpLmpvaW4oJyAnKSB8fCAocXVlc3Rpb24udHJpbSgpID8gJ2ludHJvZHVjZScgOiAnJykpOyBpZiAoIXEuc2l6ZSkgcmV0dXJuIG51bGw7IGxldCBiZXN0ID0gLTEsIHRvcCA9IDAsIG1pc3MgPSAwO1xyXG4gIGZvciAoY29uc3QgayBvZiBbLi4ucS5rZXlzKCldKSBpZiAoIWRmLmhhcyhrKSkgeyBpZiAoay5sZW5ndGggIT09IDMpIG1pc3MrKzsgcS5kZWxldGUoayk7IH1cclxuICBjb25zdCBuID0gbm9ybShxKSAqICgxICsgbWlzcyAqIDAuMTIpIHx8IDE7XHJcbiAgZG9jcy5mb3JFYWNoKChkLCBpKSA9PiB7IGxldCBzID0gMDsgZm9yIChjb25zdCBbaywgdl0gb2YgcSkgaWYgKGQuaGFzKGspKSBzICs9IHYgKiBkLmdldChrKSAqIGlkZihrKSAqKiAyOyBzIC89IG4gKiBsZW5baV0gKiogMC42OyBpZiAocyA+IHRvcCkgeyB0b3AgPSBzOyBiZXN0ID0gaTsgfSB9KTtcclxuICByZXR1cm4gdG9wID4gTElNSVQgPyB7IGFuc3dlcjogRkFDVFNbYmVzdF1bMV0sIHNxbDogRkFDVFNbYmVzdF1bMl0sIGhlYWQ6IEZBQ1RTW2Jlc3RdWzNdLCBpZDogYmVzdCwgdG9wIH0gOiB7IGFuc3dlcjogJ1RoYXQgaXNuXHUyMDE5dCBvbiBteSBtYXAuIEkgb25seSBrbm93IHNob3J0IGZhY3RzIGFib3V0IGhpcyBzdHVkaWVzLCB3aW5zLCBza2lsbHMgYW5kIGpvYnMuIEVtYWlsIGhpbSB0aGUgcmVzdC4nLCBzcWw6IG51bGwsIGhlYWQ6ICdOb3Qgb24gbXkgbWFwJywgaWQ6IC0xLCB0b3AgfTtcclxufVxyXG4iLCAiLy8gQSBwb2NrZXQgdmVyc2lvbiBvZiBhIHByZS1wdXNoIGNoZWNrOiB0ZW4gcGF0dGVybnMuIFRoZSByZWFsIFdpblNlYyBydW5zIGFcclxuLy8gVkFQVCBhbmFseXNpczsgdGhpcyBvbmUgb25seSBrbm93cyB0aGUgY2xhc3NpY3MuXHJcbmNvbnN0IFJVTEVTID0gW1xyXG4gIFsvLS0tLS1CRUdJTiBbQS1aIF0qUFJJVkFURSBLRVkvLCAnUHJpdmF0ZSBrZXkgaW4gdGhlIGNvZGUnXSxcclxuICBbL1xcYkFLSUFbMC05QS1aXXs4LH0vLCAnQVdTIGFjY2VzcyBrZXkgaW4gdGhlIGNvZGUnXSxcclxuICBbLyhwYXNzKHdvcmR8d2QpP3xwd2R8c2VjcmV0fGFwaVtfLV0/a2V5fHRva2VuKVxcdypcXHMqWzo9XStcXHMqW1wiJ2BdW15cIidgXFxzXXsyLH0vaSwgJ0hhcmQtY29kZWQgc2VjcmV0J10sXHJcbiAgWy9cXGIoc2VsZWN0fGluc2VydHx1cGRhdGV8ZGVsZXRlKVxcYlteO10qKFtcIidgXVxccypcXCt8XFwrXFxzKltcIidgXXxcXCRcXHt8JXN8ZltcIiddKS9pLCAnU1FMIGdsdWVkIHRvZ2V0aGVyIGZyb20gaW5wdXQnXSxcclxuICBbL1xcYihldmFsfGV4ZWN8ZXhlY1N5bmN8c3lzdGVtfHBvcGVuKVxccypcXCgvLCAnUnVucyB3aGF0ZXZlciBpdCBpcyBnaXZlbiddLFxyXG4gIFsvaW5uZXJIVE1MXFxzKj18ZGFuZ2Vyb3VzbHlTZXRJbm5lckhUTUx8ZG9jdW1lbnRcXC53cml0ZVxcKC8sICdVbmVzY2FwZWQgSFRNTCwgb3BlbiB0byBYU1MnXSxcclxuICBbL3ZlcmlmeVxccyo9XFxzKkZhbHNlfHJlamVjdFVuYXV0aG9yaXplZFxccyo6XFxzKmZhbHNlfFRydXN0QWxsfEluc2VjdXJlU2tpcFZlcmlmeS9pLCAnVExTIGNoZWNrcyBzd2l0Y2hlZCBvZmYnXSxcclxuICBbL1xcYihtZDV8c2hhMSlcXGIvaSwgJ1dlYWsgaGFzaCddLFxyXG4gIFsvY2htb2RcXHMrNzc3fHJtXFxzKy1yZlxccytcXC8vLCAnRGFuZ2Vyb3VzIHNoZWxsIGNvbW1hbmQnXSxcclxuICBbL1tcIidgXWh0dHA6XFwvXFwvKD8hbG9jYWxob3N0fDEyN1xcLikvaSwgJ1BsYWluIEhUVFAgY2FsbCddLFxyXG5dO1xyXG5leHBvcnQgY29uc3QgaW5zcGVjdCA9IChsaW5lKSA9PiB7IGZvciAoY29uc3QgW3JlLCB3aHldIG9mIFJVTEVTKSBpZiAocmUudGVzdChsaW5lKSkgcmV0dXJuIHsgb2s6IGZhbHNlLCB3aHkgfTsgcmV0dXJuIHsgb2s6IHRydWUsIHdoeTogbGluZS50cmltKCkgPyAnQ2xlYW4nIDogJ05vdGhpbmcgdG8gcHVzaCcgfTsgfTtcclxuIiwgIi8vIFRoZSBjb250cm9scyBpbiB0aGUgdGV4dCBjb2x1bW4uIEVhY2ggb25lIGRyaXZlcyBzb21ldGhpbmcgb24gaXRzIHBhbmVsIG9mIHRoZSBtYXAuXHJcbmltcG9ydCB7IGFzc2VtYmxlIH0gZnJvbSAnLi9saWIvc2ljLmpzJztcclxuaW1wb3J0IHsgbG9hZCwgZmluZCwgYWxpa2UsIHNoYXJlZCB9IGZyb20gJy4vbGliL2FuaW1lLmpzJztcclxuaW1wb3J0IHsgd2F0Y2gsIHR5cGljYWwgfSBmcm9tICcuL2xpYi9iZWhhdmlvdXIuanMnO1xyXG5pbXBvcnQgeyB0cmFpbiwgc2NvcmUgfSBmcm9tICcuL2xpYi9pZm9yZXN0LmpzJztcclxuaW1wb3J0IHsgYXNrIH0gZnJvbSAnLi9saWIvYXNrLmpzJztcclxuaW1wb3J0IHsgaW5zcGVjdCB9IGZyb20gJy4vbGliL3dpbnNlYy5qcyc7XHJcbmltcG9ydCB7IENIQVBURVJTIH0gZnJvbSAnLi9tYXAuanMnO1xyXG5cclxuY29uc3QgJCA9IChxLCBlID0gZG9jdW1lbnQpID0+IGUucXVlcnlTZWxlY3RvcihxKSwgJCQgPSAocSwgZSA9IGRvY3VtZW50KSA9PiBbLi4uZS5xdWVyeVNlbGVjdG9yQWxsKHEpXSwgZXNjID0gKHMpID0+IHMucmVwbGFjZSgvWyY8Pl0vZywgKGMpID0+ICh7ICcmJzogJyZhbXA7JywgJzwnOiAnJmx0OycsICc+JzogJyZndDsnIH0pW2NdKTtcclxuZXhwb3J0IGZ1bmN0aW9uIGluaXREZW1vcyh7IHN0LCBTLCBzYXk6IHNwZWFrLCBydWIsIHJvb20sIGhlaWdodCwgdXJsLCB3YWtlLCBhY3Q6IG1vdmUgfSkge1xyXG4gIGNvbnN0IHNwb3RzID0gW10sIFQgPSAoKSA9PiBzdC5jbG9jaywgc3BvdCA9IChvKSA9PiBzcG90cy5wdXNoKHsgLi4ubywga2V5OiBvLmF0ICsgc3BvdHMubGVuZ3RoIH0pLCBoZXJlID0gKGJveCkgPT4gQ0hBUFRFUlNbTWF0aC5yb3VuZChzdC5zKV0uaWQgPT09IGJveC5jbG9zZXN0KCcuY2gnKS5pZCwgYWN0ID0gKGJveCwgLi4uYSkgPT4geyBpZiAoaGVyZShib3gpKSBtb3ZlKC4uLmEpOyB9O1xyXG4gIGNvbnN0IHNheSA9IChib3gsIHRleHQpID0+IHsgJCgnLnNheScsIGJveCkudGV4dENvbnRlbnQgPSB0ZXh0OyB9LCBhZnRlciA9IChib3gsIG1zLCBmbikgPT4geyBjbGVhclRpbWVvdXQoYm94LndhaXQpOyBib3gud2FpdCA9IHNldFRpbWVvdXQoZm4sIG1zKTsgfTtcclxuICAvLyBlYWNoIGRlbW8gcGxheXMgaXRzZWxmIG9uY2Ugb24gYXJyaXZhbCwgc2lsZW50bHkgZm9yIHNjcmVlbiByZWFkZXJzLCB1bmxlc3Mgc29tZWJvZHkgZ290IHRoZXJlIGZpcnN0XHJcbiAgY29uc3QgcGxheXMgPSB7fSwgdXNlZCA9IG5ldyBTZXQoKSwgc2VlID0gKGVsKSA9PiByZXF1ZXN0QW5pbWF0aW9uRnJhbWUoKCkgPT4geyBjb25zdCBsb3cgPSBlbC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKS5ib3R0b20gLSBpbm5lckhlaWdodCArIDE0OyBpZiAobG93ID4gMCkgc2Nyb2xsQnkoeyB0b3A6IGxvdyArIDIwLCBiZWhhdmlvcjogc3QucGF1c2VkID8gJ2luc3RhbnQnIDogJ3Ntb290aCcgfSk7IH0pLCBtaW5lID0gKGlkLCBib3gpID0+IHsgdXNlZC5hZGQoaWQpOyBjb25zdCBvID0gJCgnLnNheScsIGJveCk7IGlmIChvKSB7IG8uc2V0QXR0cmlidXRlKCdhcmlhLWxpdmUnLCAncG9saXRlJyk7IHNlZShvKTsgfSB9O1xyXG4gIGNvbnN0IGF1dG8gPSAoaWQpID0+IHsgY29uc3QgcCA9IHBsYXlzW2lkXTsgaWYgKCFwIHx8IHVzZWQuaGFzKGlkKSkgcmV0dXJuOyBjb25zdCBvID0gJCgnLnNheScsIHAuYm94KTsgbz8uc2V0QXR0cmlidXRlKCdhcmlhLWxpdmUnLCAnb2ZmJyk7IHNldFRpbWVvdXQoKCkgPT4gbz8uc2V0QXR0cmlidXRlKCdhcmlhLWxpdmUnLCAncG9saXRlJyksIDcwMDApOyBwLnJ1bigpOyB9O1xyXG5cclxuICAvLyBSdXN0IEJlYWNoOiB0aGUgcGF0cm9scyBjYW4gYmUga25vY2tlZCBvdmVyLCBsaWtlIGluIHRoZSBnYW1lXHJcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCAzOyBpKyspIHNwb3QoeyBhdDogJ2JlYWNoJywgcDogKCkgPT4geyBjb25zdCB4ID0gWy0wLjksIDIuNSwgLTAuMl1baV0gKyBNYXRoLnNpbihUKCkgKiAwLjUgKyBpICogMi4xKSAqIDAuNywgeiA9IFstNS40LCAtOS45LCAtMTIuMl1baV07IHJldHVybiBbeCwgaGVpZ2h0KCdiZWFjaCcsIHgsIHopICsgMC40LCB6XTsgfSwgcjogMC43NSwgdGlwOiAnVGlwIGl0IG92ZXInLCBydW46ICgpID0+IHsgaWYgKFQoKSAtIChTLmRvd25baV0gPz8gLTk5KSA8IDkpIHJldHVybjsgUy5kb3duW2ldID0gVCgpOyBTLmtpbGxzKys7IG1vdmUoJ2NoZWVyJywgMC45KTsgfSB9KTtcclxuXHJcbiAgLy8gdGhlIGFzc2VtYmxlcjogYm90aCBwYXNzZXMgcnVuIG9uIGV2ZXJ5IGtleXN0cm9rZVxyXG4gIHsgY29uc3QgYm94ID0gJCgnI2Qtc2ljJyksIHNyYyA9ICQoJyNhc20nKSwgb3V0ID0gJCgnb3V0cHV0JywgYm94KTsgbGV0IHNob3duID0gOTksIGNvZGVkID0gOTk7IGNvbnN0IGRyYXcgPSAoKSA9PiB7IGNvbnN0IHIgPSBhc3NlbWJsZShzcmMudmFsdWUpLCBhdCA9IHNyYy52YWx1ZS5zbGljZSgwLCBzcmMuc2VsZWN0aW9uU3RhcnQgPz8gMCkuc3BsaXQoJ1xcbicpLmxlbmd0aCAtIDE7IG91dC5pbm5lckhUTUwgPSByLmxpbmVzLm1hcCgobCwgaSkgPT4geyBjb25zdCBhID0gaSA8IHNob3duID8gKGwuYWRkciA/PyAnJykgOiAnJywgYyA9IGkgPCBjb2RlZCA/IChsLmVyciA/IGA8aT4ke2VzYyhsLmVycil9PC9pPmAgOiBgPGI+JHtsLmNvZGUgPz8gJyd9PC9iPmApIDogJyc7IHJldHVybiBgJHtkb2N1bWVudC5hY3RpdmVFbGVtZW50ID09PSBzcmMgJiYgaSA9PT0gYXQgPyAnPHNwYW4gY2xhc3M9XCJvblwiPicgOiAnPHNwYW4+J30ke2EucGFkRW5kKDYpfSR7YyB8fCAnICd9PC9zcGFuPmA7IH0pLmpvaW4oJ1xcbicpOyByZXR1cm4gcjsgfTtcclxuICAgIGNvbnN0IGxpZ2h0ID0gKHIpID0+IHsgY29uc3QgYXQgPSBzcmMudmFsdWUuc2xpY2UoMCwgc3JjLnNlbGVjdGlvblN0YXJ0ID8/IDApLnNwbGl0KCdcXG4nKS5sZW5ndGggLSAxLCBsID0gci5saW5lc1thdF07IGlmIChsPy5yZWcpIHsgUy5yZWcgPSBsLnJlZzsgUy5yZWdBdCA9IFQoKTsgd2FrZSgzKTsgfSB9OyBzcmMuYWRkRXZlbnRMaXN0ZW5lcignaW5wdXQnLCAoKSA9PiB7IHVzZWQuYWRkKCdtYWNoaW5lJyk7IHNob3duID0gY29kZWQgPSA5OTsgY2xlYXJJbnRlcnZhbChib3gudGljayk7IGxpZ2h0KGRyYXcoKSk7IH0pOyBmb3IgKGNvbnN0IGUgb2YgWydrZXl1cCcsICdjbGljaycsICdmb2N1cycsICdibHVyJ10pIHNyYy5hZGRFdmVudExpc3RlbmVyKGUsICgpID0+IHsgc2hvd24gPSBjb2RlZCA9IDk5OyBjbGVhckludGVydmFsKGJveC50aWNrKTsgbGlnaHQoZHJhdygpKTsgfSk7IGRyYXcoKTtcclxuICAgIHBsYXlzLm1hY2hpbmUgPSB7IGJveCwgcnVuOiAoKSA9PiB7IHNob3duID0gY29kZWQgPSAwOyBjb25zdCBuID0gc3JjLnZhbHVlLnNwbGl0KCdcXG4nKS5sZW5ndGg7IGNsZWFySW50ZXJ2YWwoYm94LnRpY2spOyBib3gudGljayA9IHNldEludGVydmFsKCgpID0+IHsgaWYgKHNob3duIDwgbikgc2hvd24rKzsgZWxzZSBpZiAoY29kZWQgPCBuKSB7IGNvbnN0IGwgPSBhc3NlbWJsZShzcmMudmFsdWUpLmxpbmVzW2NvZGVkKytdOyBpZiAobD8ucmVnKSB7IFMucmVnID0gbC5yZWc7IFMucmVnQXQgPSBUKCk7IH0gfSBlbHNlIGNsZWFySW50ZXJ2YWwoYm94LnRpY2spOyBkcmF3KCk7IHdha2UoMSk7IH0sIDI2MCk7IH0gfTsgfVxyXG5cclxuICAvLyB0aGUgc2t5OiBoaXMgcmVjb21tZW5kZXIsIG92ZXIgdGhlIDIsNDAwIGJlc3Qta25vd24gdGl0bGVzIGhlIHNjcmFwZWRcclxuICB7IGNvbnN0IGJveCA9ICQoJyNkLXNreScpLCBpbnB1dCA9ICQoJyN0aXRsZScpLCBsaXN0ID0gJCgnI3RpdGxlcycpLCBvdXQgPSAkKCcuc2F5JywgYm94KTsgbGV0IHR1cm4gPSAwOyBjb25zdCBnZXQgPSAoKSA9PiBsb2FkKHVybCgnYXNzZXRzL2RhdGEvYW5pbWUudHh0JykpLnRoZW4oKGQpID0+IHsgaWYgKCFsaXN0LmNoaWxkcmVuLmxlbmd0aCkgbGlzdC5hcHBlbmQoLi4uZC5saXN0LnNsaWNlKDAsIDE2MCkubWFwKChhKSA9PiB7IGNvbnN0IG8gPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdvcHRpb24nKTsgby52YWx1ZSA9IGEudGl0bGU7IHJldHVybiBvOyB9KSk7IHJldHVybiBkOyB9KTtcclxuICAgIGNvbnN0IHJ1biA9IGFzeW5jIChxLCBzZWxmKSA9PiB7IGlmICghc2VsZikgbWluZSgnc3RhcnMnLCBib3gpOyB0cnkgeyBhd2FpdCBnZXQoKTsgfSBjYXRjaCB7IHNheShib3gsICdUaGUgbGlzdCBkaWQgbm90IGxvYWQuIFRyeSBhZ2FpbiBpbiBhIG1vbWVudC4nKTsgcmV0dXJuOyB9IGNvbnN0IGEgPSBmaW5kKHEpOyBpZiAoIWEpIHsgc2F5KGJveCwgJ05vdCBhbW9uZyB0aGUgMiw0MDAgbG9hZGVkIGhlcmUuIFRyeSBpdHMgSmFwYW5lc2UgdGl0bGUuJyk7IHJldHVybjsgfSBjb25zdCBuZWFyID0gYWxpa2UoYSksIHVsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgndWwnKTsgdWwuY2xhc3NOYW1lID0gJ3NreSc7IHVsLmFwcGVuZCguLi5uZWFyLm1hcCgoYikgPT4geyBjb25zdCBsaSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2xpJyk7IGZvciAoY29uc3QgdCBvZiBbYi50aXRsZSwgYi5zY29yZV0pIHsgY29uc3QgcyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTsgcy50ZXh0Q29udGVudCA9IHQ7IGxpLmFwcGVuZChzKTsgfSByZXR1cm4gbGk7IH0pKTsgb3V0LnJlcGxhY2VDaGlsZHJlbihgSWYgeW91IGxpa2VkICR7YS50aXRsZX06YCwgdWwpO1xyXG4gICAgICBjb25zdCBuID0gcm9vbSgnc3RhcnMnKT8uc3BvdHM/LnN0YXJzPy5sZW5ndGggPz8gMTIsIGJhc2UgPSAoYS5yYW5rICogNykgJSBuLCBjdXQgPSAocykgPT4gKHMubGVuZ3RoID4gMjYgPyBzLnNsaWNlKDAsIDI1KS50cmltRW5kKCkgKyAnXHUyMDI2JyA6IHMpOyBTLnNreSA9IHsgcGljazogW2Jhc2UsIDEsIDIsIDMsIDQsIDVdLm1hcCgoaywgaSkgPT4gKGkgPyAoYmFzZSArIGsgKiA1IC0gKGsgPiAyID8gMSA6IDApKSAlIG4gOiBiYXNlKSkuZmlsdGVyKCh2LCBpLCBhbGwpID0+IGFsbC5pbmRleE9mKHYpID09PSBpKSwgbmFtZXM6IFtjdXQoYS50aXRsZSksIC4uLm5lYXIubWFwKChiKSA9PiBjdXQoYi50aXRsZSkpXSB9OyBTLnNreUF0ID0gVCgpOyB3YWtlKDYpOyBhY3QoYm94LCAnY2hlZXInLCAxKTsgfTtcclxuICAgIHBsYXlzLnN0YXJzID0geyBib3gsIHJ1bjogKCkgPT4gcnVuKGlucHV0LnBsYWNlaG9sZGVyLCB0cnVlKSB9OyBib3guYWRkRXZlbnRMaXN0ZW5lcignc3VibWl0JywgKGUpID0+IHsgZS5wcmV2ZW50RGVmYXVsdCgpOyBydW4oaW5wdXQudmFsdWUudHJpbSgpIHx8IGlucHV0LnBsYWNlaG9sZGVyKTsgfSk7IGlucHV0LmFkZEV2ZW50TGlzdGVuZXIoJ2ZvY3VzJywgZ2V0LCB7IG9uY2U6IHRydWUgfSk7IGNvbnN0IFEgPSBbJ0hhaWt5dXUhIScsICdLaW1pIG5vIE5hIHdhLicsICdEZWF0aCBOb3RlJywgJ0Nvd2JveSBCZWJvcCddOyBmb3IgKGxldCBpID0gMDsgaSA8IDEyOyBpKyspIHNwb3QoeyBhdDogJ3N0YXJzJywgcDogKCkgPT4gcm9vbSgnc3RhcnMnKT8uc3BvdHM/LnN0YXJzPy5baV0sIHI6IDAuNSwgdGlwOiAnUGljayBhbm90aGVyJywgcnVuOiAoKSA9PiB7IGlucHV0LnZhbHVlID0gUVt0dXJuKysgJSBRLmxlbmd0aF07IHJ1bihpbnB1dC52YWx1ZSk7IH0gfSk7IH1cclxuXHJcbiAgLy8gdGhlIGNoYW1lbGVvbiB0cmllcyBvbiBhIG5ldyBjb2xvdXIgbm93IGFuZCB0aGVuLCBvciB3aGVuIHlvdSBhc2tcclxuICB7IGNvbnN0IG5leHQgPSAoKSA9PiB7IFMuY2hhbSsrOyBTLmNoYW1BdCA9IFQoKTsgd2FrZSgxLjUpOyB9OyBzZXRJbnRlcnZhbCgoKSA9PiB7IGlmIChNYXRoLnJvdW5kKHN0LnMpID09PSA1ICYmICFzdC5wYXVzZWQgJiYgVCgpIC0gUy5jaGFtQXQgPiAzLjIpIG5leHQoKTsgfSwgNDAwKTsgc3BvdCh7IGF0OiAnc3dhbXAnLCBwOiAoKSA9PiByb29tKCdzd2FtcCcpPy5zcG90cz8uY2hhbSwgcjogMS41LCB0aXA6ICdUcnkgYW5vdGhlciBjb2xvdXInLCBydW46IG5leHQgfSk7IH1cclxuXHJcbiAgLy8gRmxhZyBSaWRnZTogcm93cyBhbmQgZmxhZ3MgbGlnaHQgZWFjaCBvdGhlciB1cDsgc2Nyb2xsaW5nIHdhbGtzIGFsb25nIHRoZW1cclxuICB7IGNvbnN0IHJvd3MgPSAkJCgnI2QtZmxhZ3MgbGknKTsgUy5mbGFnVGV4dCA9IHJvd3MubWFwKChyKSA9PiByLmRhdGFzZXQudGlwKTsgY29uc3QgT1JERVIgPSBbMSwgMCwgMiwgMywgNSwgNiwgNF07IGxldCBoZWxkID0gLTEsIHRvdXIgPSAwOyBjb25zdCBsaWdodCA9IChpKSA9PiB7IFMuZmxhZyA9IE9SREVSW2ldOyByb3dzLmZvckVhY2goKHIsIGspID0+IHIuY2xhc3NMaXN0LnRvZ2dsZSgnb24nLCBrID09PSBpKSk7IH07IFMuZmxhZ1RleHQgPSBPUkRFUi5yZWR1Y2UoKG8sIGYsIGkpID0+IHsgb1tmXSA9IHJvd3NbaV0uZGF0YXNldC50aXA7IHJldHVybiBvOyB9LCBbXSk7XHJcbiAgICByb3dzLmZvckVhY2goKHIsIGkpID0+IHsgci5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZW50ZXInLCAoKSA9PiB7IGhlbGQgPSBpOyBsaWdodChpKTsgd2FrZSgxLjUpOyB9KTsgci5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybGVhdmUnLCAoKSA9PiB7IGhlbGQgPSAtMTsgfSk7IH0pOyBPUkRFUi5mb3JFYWNoKChmLCBpKSA9PiBzcG90KHsgYXQ6ICdyaWRnZScsIHA6ICgpID0+IHJvb20oJ3JpZGdlJyk/LnNwb3RzPy5mbGFncz8uW2ZdLCByOiAxLjAsIG92ZXI6IChvbikgPT4geyBoZWxkID0gb24gPyBpIDogLTE7IGlmIChvbikgbGlnaHQoaSk7IHdha2UoMS41KTsgfSB9KSk7IHBsYXlzLnJpZGdlID0geyBib3g6ICQoJyNkLWZsYWdzJyksIHJ1bjogKCkgPT4geyB0b3VyID0gVCgpOyB9IH07XHJcbiAgICBzZXRJbnRlcnZhbCgoKSA9PiB7IGlmIChNYXRoLmFicyhzdC5zIC0gNikgPCAwLjUpIHsgaWYgKGhlbGQgPCAwKSBsaWdodChzdC5wYXVzZWQgPyAwIDogTWF0aC5mbG9vcihNYXRoLm1heCgwLCBUKCkgLSB0b3VyKSAvIDIuMikgJSByb3dzLmxlbmd0aCk7IH0gZWxzZSByb3dzLmZvckVhY2goKHIpID0+IHIuY2xhc3NMaXN0LnJlbW92ZSgnb24nKSk7IH0sIDE1MCk7IH1cclxuXHJcbiAgLy8gU3Rvcm0gUGFzczogb25lIHByZXNzLCBhIGxpbmUgdGhhdCBrZWVwcyBkcm9wcGluZywgb25lIHBheW1lbnRcclxuICB7IGNvbnN0IGJveCA9ICQoJyNkLXBheScpLCBQID0gUy5wYXksIG4gPSB7IHNlbnQ6IDAsIHBhaWQ6IDAsIGR1cDogMCB9LCBsYXRlciA9IChzZWMsIGZuKSA9PiBzZXRUaW1lb3V0KGZuLCBzZWMgKiAxMDAwKSwgc2hvdyA9ICgpID0+IHsgJCgnI3Atc2VudCcpLnRleHRDb250ZW50ID0gbi5zZW50OyAkKCcjcC1wYWlkJykudGV4dENvbnRlbnQgPSBuLnBhaWQ7ICQoJyNwLWR1cCcpLnRleHRDb250ZW50ID0gbi5kdXA7IH07IGxldCBhbnkgPSBmYWxzZSwgYWdhaW4gPSAwOyBjb25zdCBmbGFzaCA9ICh0LCBrKSA9PiB7IFAuZmxhc2hUZXh0ID0gW3QsIGtdOyBjbGVhclRpbWVvdXQoYm94LmYpOyBib3guZiA9IHNldFRpbWVvdXQoKCkgPT4geyBQLmZsYXNoVGV4dCA9IG51bGw7IH0sIDE3MDApOyB9O1xyXG4gICAgY29uc3Qgc2VuZCA9IChkdXAsIHdhaXQpID0+IHsgaWYgKFAuY2Fwcy5sZW5ndGggPCA0MCkgUC5jYXBzLnB1c2goeyB0OiBUKCkgKyB3YWl0LCBkdXAgfSk7IGxhdGVyKHdhaXQsICgpID0+IHsgbi5zZW50Kys7IHNob3coKTsgfSk7IGxhdGVyKHdhaXQgKyAxLjU1LCAoKSA9PiB7IGlmIChkdXApIHsgbi5kdXArKzsgZmxhc2goJ1NlZW4gaXQuIElnbm9yZWQnLCAnYmFkJyk7IH0gZWxzZSB7IG4ucGFpZCsrOyBmbGFzaCgnUGFpZCBcdTIwQjk1MDAnLCAnZ29vZCcpOyB9IHNob3coKTsgfSk7IH07XHJcbiAgICBjb25zdCBydW4gPSAoc2VsZikgPT4geyBpZiAoIXNlbGYpIG1pbmUoJ3N0b3JtJywgYm94KTsgYW55ID0gdHJ1ZTsgYWdhaW4gPSAwOyBmb3IgKGxldCBrID0gMDsgayA8IDU7IGsrKykgc2VuZChrID4gMCwgayAqIDAuNDIpOyBQLmZsYXNoID0gVCgpICsgMC4zNTsgd2FrZSg2KTsgc2F5KGJveCwgJ1lvdSBwcmVzc2VkIG9uY2UuIExpZ2h0bmluZyBoaXRzIHRoZSBsaW5lLCBzbyBpdCBpcyBzZW50IGFnYWluLCBhbmQgYWdhaW5cdTIwMjYnKTsgYWN0KGJveCwgJ2NhdWdodCcsIDEuNik7IGFmdGVyKGJveCwgMzcwMCwgKCkgPT4geyBzYXkoYm94LCAnRml2ZSBhcnJpdmVkIHdpdGggdGhlIHNhbWUga2V5LiBPbmUgd2FzIHBhaWQsIGZvdXIgd2VyZSBpZ25vcmVkLicpOyBhY3QoYm94LCAnY2hlZXInLCAxLjEpOyB9KTsgfTtcclxuICAgIGNvbnN0IHNhbWUgPSAoKSA9PiB7IGlmICghYW55KSByZXR1cm4gcnVuKCk7IG1pbmUoJ3N0b3JtJywgYm94KTsgc2VuZCh0cnVlLCAwKTsgd2FrZSg0KTsgYWdhaW4rKzsgYWZ0ZXIoYm94LCA2MCwgKCkgPT4gc2F5KGJveCwgWydTYW1lIGtleSBhcyBiZWZvcmUuIEFscmVhZHkgcGFpZCwgc28gaXQgaXMgaWdub3JlZC4nLCAnU3RpbGwgdGhlIHNhbWUga2V5LiBTdGlsbCBvbmUgcGF5bWVudC4nLCAnVGhlIHJvYm90IGNvdW50cyBiZWFkcy4gSXQgcmVtZW1iZXJzLicsICdZb3VyIHRodW1iIG11c3QgYmUgdGlyZWQuJ11bTWF0aC5taW4oMywgYWdhaW4gLSAxKV0pKTsgfTtcclxuICAgIHBsYXlzLnN0b3JtID0geyBib3gsIHJ1bjogKCkgPT4gcnVuKHRydWUpIH07ICQoJ1tkYXRhLWs9Z29dJywgYm94KS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHJ1bigpKTsgJCgnW2RhdGEtaz1zYW1lXScsIGJveCkuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCBzYW1lKTsgc3BvdCh7IGF0OiAnc3Rvcm0nLCBwOiAoKSA9PiByb29tKCdzdG9ybScpPy5zcG90cz8uY2FibGU/LlswXSwgcjogMS4yLCB0aXA6ICdTZW5kIFx1MjBCOTUwMCcsIHJ1bjogKCkgPT4gcnVuKCkgfSk7IH1cclxuXHJcbiAgLy8gdGhlIGp1bmdsZTogYXNrIGluIHBsYWluIHdvcmRzXHJcbiAgeyBjb25zdCBib3ggPSAkKCcjZC1hc2snKSwgaW5wdXQgPSAkKCcjYXNrJyksIHNxbCA9ICQoJy5zcWwnLCBib3gpLCBoYXNoID0gKHMsIGspID0+IHsgbGV0IGggPSAyMTY2MTM2MjYxIF4gazsgZm9yIChjb25zdCBjIG9mIHMpIGggPSBNYXRoLmltdWwoaCBeIGMuY2hhckNvZGVBdCgwKSwgMTY3Nzc2MTkpOyBoIF49IGggPj4+IDEzOyBoID0gTWF0aC5pbXVsKGgsIDE1NDA0ODM0NzcpOyByZXR1cm4gKGggXiAoaCA+Pj4gMTUpKSA+Pj4gMDsgfSwgSlVOSyA9IFsndGJsX2N1c3RfeDInLCAndXNyX21zdF9vbGQnLCAndG1wXzIwMTlfYmFrJywgJ2V2dF9sb2dfdjMnLCAnbXN0cl9kdGxfbmV3JywgJ2FjY3RfaGRyXzInLCAnenpfZG9fbm90X3VzZScsICdycHRfZmluYWxfRklOQUwnLCAneHJlZl8xNycsICdsa3BfdHlwX2NkJ107XHJcbiAgICBjb25zdCBydW4gPSAocSwgc2VsZikgPT4geyBjb25zdCByID0gYXNrKHEpOyBpZiAoIXNlbGYpIG1pbmUoJ2p1bmdsZScsIGJveCk7IGlmICghcikgeyBzYXkoYm94LCAnQXNrIGluIGEgZmV3IHdvcmRzLCBsaWtlIFx1MjAxQ2hpcyBiZXN0IHByb2plY3RcdTIwMUQuJyk7IHJldHVybjsgfSBjb25zdCBmb3VuZCA9IHIuaWQgIT09IC0xLCBqID0gaGFzaChxLCAzKSwgaHV0cyA9IFtdOyBmb3IgKGxldCBrID0gMDsgaHV0cy5sZW5ndGggPCAzICYmIGsgPCA1MDsgaysrKSB7IGNvbnN0IGggPSBoYXNoKHEsIGspICUgMTk7IGlmICghaHV0cy5pbmNsdWRlcyhoKSkgaHV0cy5wdXNoKGgpOyB9IGNvbnN0IGVuZCA9IGZvdW5kID8gaGFzaChTdHJpbmcoci5pZCksIDkpICUgMTkgOiBodXRzWzBdOyBjb25zdCBwYXRoID0gWy4uLmh1dHMuZmlsdGVyKChoKSA9PiBoICE9PSBlbmQpLnNsaWNlKDAsIDIpLCBlbmRdO1xyXG4gICAgICBTLmFzayA9IHsgaHV0czogcGF0aCwgbmFtZXM6IHBhdGgubWFwKChoLCBrKSA9PiAoayA9PT0gcGF0aC5sZW5ndGggLSAxID8gKGZvdW5kID8gci5zcWwubWF0Y2goL0ZST00gKFtcXHcuXSspLyk/LlsxXSA/PyAnZm91bmQnIDogJzAgcm93cycpIDogSlVOS1soaiArIGsgKiAzKSAlIDEwXSkpIH07IFMuYXNrQXQgPSBUKCk7IHNwZWFrKHIuaGVhZCwgNyk7IFMuc2F5QXQgPSBUKCkgKyAxLjM7IHdha2UoOSk7IGFjdChib3gsICdjaGVlcicsIDAuOSk7IHNheShib3gsIChzZWxmID8gYFx1MjAxQyR7cX1cdTIwMUQgYCA6ICcnKSArIHIuYW5zd2VyKTsgc3FsLmhpZGRlbiA9ICFyLnNxbDsgc3FsLnRleHRDb250ZW50ID0gci5zcWwgPyAnU2FtcGxlIFNRTDogJyArIHIuc3FsIDogJyc7IH07XHJcbiAgICBwbGF5cy5qdW5nbGUgPSB7IGJveCwgcnVuOiAoKSA9PiBydW4oaW5wdXQucGxhY2Vob2xkZXIsIHRydWUpIH07IGJveC5hZGRFdmVudExpc3RlbmVyKCdzdWJtaXQnLCAoZSkgPT4geyBlLnByZXZlbnREZWZhdWx0KCk7IHJ1bihpbnB1dC52YWx1ZS50cmltKCkgfHwgaW5wdXQucGxhY2Vob2xkZXIpOyB9KTsgJCQoJy5jaGlwcyBidXR0b24nLCBib3gpLmZvckVhY2goKGIpID0+IGIuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7IGlucHV0LnZhbHVlID0gYi50ZXh0Q29udGVudDsgcnVuKGIudGV4dENvbnRlbnQpOyB9KSk7IGNvbnN0IFEgPSBbJ0hhcyBoZSB3b24gYW55dGhpbmc/JywgJ1doYXQgaXMgaGlzIGJpZ2dlc3QgcHJvamVjdD8nLCAnV2hpY2ggbGFuZ3VhZ2VzIGRvZXMgaGUga25vdz8nLCAnV2hhdCBkb2VzIGhlIGRvIHdpdGggQUk/J107IGxldCBuID0gMDsgZm9yIChsZXQgaSA9IDA7IGkgPCAxOTsgaSsrKSBzcG90KHsgYXQ6ICdqdW5nbGUnLCBwOiAoKSA9PiB7IGNvbnN0IGggPSByb29tKCdqdW5nbGUnKT8uc3BvdHM/Lmh1dHM/LltpXTsgcmV0dXJuIGggJiYgW2hbMF0sIGhbMV0gKyAwLjQsIGhbMl1dOyB9LCByOiAwLjYsIHRpcDogJ0FzayBhdCB0aGlzIGh1dCcsIHJ1bjogKCkgPT4geyBjb25zdCBxID0gUVtuKysgJSBRLmxlbmd0aF07IGlucHV0LnZhbHVlID0gcTsgcnVuKHEpOyB9IH0pOyB9XHJcblxyXG4gIC8vIENhbXAgRm91cjogV2luU2VjIHJlYWRzIHdoYXQgeW91IHB1c2hcclxuICB7IGNvbnN0IGJveCA9ICQoJyNkLXB1c2gnKSwgaW5wdXQgPSAkKCcjbGluZScpLCBydW4gPSAoc2VsZikgPT4geyBjb25zdCByID0gaW5zcGVjdChpbnB1dC52YWx1ZSk7IGlmICghc2VsZikgbWluZSgnY2FtcDQnLCBib3gpOyB3YWtlKDUpOyBzYXkoYm94LCAnV2luU2VjIGlzIHJlYWRpbmcgaXRcdTIwMjYnKTsgYWZ0ZXIoYm94LCA5MDAsICgpID0+IHsgUy5nYXRlID0gci5vazsgUy5nYXRlQXQgPSBUKCk7IHdha2UoNCk7IHNheShib3gsIHIub2sgPyAoaW5wdXQudmFsdWUudHJpbSgpID8gJ0NsZWFuLiBPZmYgaXQgZ29lcy4nIDogJ05vdGhpbmcgdG8gcHVzaC4gU3VzcGljaW91cywgYnV0IGFsbG93ZWQuJykgOiBgU3RvcHBlZCBiZWZvcmUgdGhlIHB1c2guICR7ci53aHl9LmApOyBhY3QoYm94LCByLm9rID8gJ2NoZWVyJyA6ICdjYXVnaHQnLCAxLjUpOyB9KTsgfTtcclxuICAgIHBsYXlzLmNhbXA0ID0geyBib3gsIHJ1bjogKCkgPT4gcnVuKHRydWUpIH07IGJveC5hZGRFdmVudExpc3RlbmVyKCdzdWJtaXQnLCAoZSkgPT4geyBlLnByZXZlbnREZWZhdWx0KCk7IHJ1bigpOyB9KTsgJCQoJy5jaGlwcyBidXR0b24nLCBib3gpLmZvckVhY2goKGIpID0+IGIuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7IGlucHV0LnZhbHVlID0gYi5kYXRhc2V0Lmw7IHJ1bigpOyB9KSk7IGNvbnN0IFcgPSBbJ0ZpbmRzIHRoZSBnYXBzIGluIGEgc3BlYycsICdDaGVja3MgY29kZSBiZWZvcmUgZXZlcnkgcHVzaCcsICdFeHBsYWlucyBhIGNvZGViYXNlJywgJ1R1cm5zIG91dCBjaGVja2VkIFBERnMnXTsgVy5mb3JFYWNoKCh0aXAsIGkpID0+IHNwb3QoeyBhdDogJ2NhbXA0JywgcDogKCkgPT4geyBjb25zdCBiID0gcm9vbSgnY2FtcDQnKT8uc3BvdHM/LmJvdHM/LltpXTsgcmV0dXJuIGIgJiYgW2JbMF0sIGJbMV0gKyAwLjUsIGJbMl1dOyB9LCByOiAwLjg1LCB0aXAsIHJ1bjogaSA9PT0gMSA/ICgpID0+IHJ1bigpIDogdW5kZWZpbmVkIH0pKTsgfVxyXG5cclxuICAvLyB0aGUgY2l0eTogYSByZWFsIG1vZGVsLCB0cmFpbmVkIG9uIHRoaXMgdmlzaXRcclxuICBjb25zdCBiZWUgPSB3YXRjaCgpOyB7IGNvbnN0IGJveCA9ICQoJyNkLW9kZCcpLCBudW0gPSAkKCcjc2NvcmUnKSwgYmFyID0gJCgnLm1ldGVyIGkgaScsIGJveCksIG5vdGUgPSAkKCcjdHJhaW5lZCcpOyBsZXQgbW9kZWwgPSBudWxsLCBzaG93biA9IDAuNCwgbW9vZCA9ICcnLCBzaW5jZSA9IDA7XHJcbiAgICBjb25zdCBsZWFybiA9ICgpID0+IHsgY29uc3QgbmVlZCA9IE1hdGgubWF4KDI0LCAxNjAgLSBiZWUub3duKTsgbW9kZWwgPSB0cmFpbihbLi4uYmVlLnJvd3MsIC4uLnR5cGljYWwobmVlZCldLCB7IHRyZWVzOiA2NCwgc2FtcGxlOiA2NCB9KTsgbm90ZS50ZXh0Q29udGVudCA9IGBBIHJlYWwgSXNvbGF0aW9uIEZvcmVzdCwgdHJhaW5lZCBqdXN0IG5vdyBpbiB0aGlzIHRhYiBvbiAke2JlZS5vd24gPiAyID8gYCR7YmVlLm93bn0gb2YgeW91ciBtb3ZlcyBhbmQgJHtuZWVkfSB0eXBpY2FsIG9uZXNgIDogYCR7bmVlZH0gdHlwaWNhbCBtb3Zlc2B9LiBOb3RoaW5nIGlzIHN0b3JlZCBvciBzZW50LmA7IH07IHBsYXlzLmNpdHkgPSB7IGJveCwgcnVuOiAoKSA9PiB7IHNwZWFrKHNob3duID4gMC42ID8gJ1lvdSBtb3ZlIGEgbGl0dGxlIG9kZGx5LicgOiAnWW91IG1vdmUgbGlrZSBhIHBlcnNvbi4gSSBjaGVja2VkLicsIDYpOyB3YWtlKDYpOyB9IH07XHJcbiAgICBzZXRJbnRlcnZhbCgoKSA9PiB7IGlmIChkb2N1bWVudC5oaWRkZW4pIHJldHVybjsgY29uc3QgeCA9IGJlZS50aWNrKCksIG9uID0gTWF0aC5yb3VuZChzdC5zKSA9PT0gMTI7IGlmIChvbiAmJiAhbW9kZWwpIGxlYXJuKCk7IGlmICghb24pIHsgbW9kZWwgPSBudWxsOyBTLm9kZCA9IDAuNDsgcmV0dXJuOyB9IGNvbnN0IHYgPSBzY29yZShtb2RlbCwgeCk7IHNob3duICs9ICh2IC0gc2hvd24pICogMC4zOyBTLm9kZCA9IHNob3duOyBudW0udGV4dENvbnRlbnQgPSBzaG93bi50b0ZpeGVkKDIpOyBiYXIuc3R5bGUudHJhbnNmb3JtID0gYHNjYWxlWCgke3Nob3duLnRvRml4ZWQoMyl9KWA7IGNvbnN0IG0gPSBzaG93biA+IDAuNjIgPyAnb2RkJyA6IHNob3duID4gMC41NCA/ICdqdW1weScgOiAnY2FsbSc7IGlmIChtICE9PSBtb29kICYmIHBlcmZvcm1hbmNlLm5vdygpIC0gc2luY2UgPiA5MDApIHsgbW9vZCA9IG07IHNpbmNlID0gcGVyZm9ybWFuY2Uubm93KCk7IGJveC5jbGFzc0xpc3QudG9nZ2xlKCdvZGQnLCBtID09PSAnb2RkJyk7IHNheShib3gsIHsgY2FsbTogJ01vdmluZyBsaWtlIGEgcGVyc29uIHNvIGZhci4nLCBqdW1weTogJ0EgbGl0dGxlIGp1bXB5LiBPbmUgZWFyIGlzIHVwLicsIG9kZDogJ1Blb3BsZSBkb25cdTIwMTl0IHVzdWFsbHkgbW92ZSBsaWtlIHRoYXQuIEl0IG5vdGljZWQuJyB9W21dKTsgfSB9LCAxMDApOyB9XHJcblxyXG4gIC8vIHRoZSBlZGdlIG9mIHRoZSBtYXBcclxuICB7IGNvbnN0IGJveCA9ICQoJyNkLWRyYXcnKTsgJCgnYnV0dG9uJywgYm94KS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIHJ1Yik7IHBsYXlzLmVkZ2UgPSB7IGJveCwgcnVuOiAoKSA9PiB7IHNwZWFrKCdXaGF0IHNob3VsZCBJIGxlYXJuIG5leHQ/JywgMTIpOyB3YWtlKDgpOyB9IH07IH1cclxuICByZXR1cm4geyBzcG90cywgYXV0bywgZW50ZXIoaWQpIHsgaWYgKGlkID09PSAnY2FtcCcpIHNwZWFrKCdDb21lIG9uLCBpdFx1MjAxOXMgdGhpcyB3YXkuJywgNjApOyBlbHNlIGlmICghWydqdW5nbGUnLCAnY2l0eScsICdlZGdlJ10uaW5jbHVkZXMoaWQpKSBTLnNheSA9IG51bGw7IGlmIChpZCA9PT0gJ3N0YXJzJykgbG9hZCh1cmwoJ2Fzc2V0cy9kYXRhL2FuaW1lLnR4dCcpKS5jYXRjaCgoKSA9PiB7fSk7IH0gfTtcclxufVxyXG4iLCAiLy8gUm9ib1NsYXllciBpdHNlbGY6IEFyeWFuJ3MgQyBjb2RlIGZyb20gMjAyMiwgY29tcGlsZWQgZm9yIHRoZSBicm93c2VyLiBOb3RoaW5nIGlzXG4vLyBsb2FkZWQgdW50aWwgc29tZWJvZHkgcHJlc3NlcyBQbGF5LiBJdCBpcyB0aGUgcmVhbCBnYW1lLCBzbyBpdCBrZWVwcyBpdHMgb3duIHJ1bGVzLlxuY29uc3QgS0VZID0geyBhOiA0LCBkOiA3LCB3OiAyNiwgZXNjOiA0MSB9O1xuZXhwb3J0IGZ1bmN0aW9uIGluaXRHYW1lKHsgdXJsLCBidXN5LCBvdmVyIH0pIHtcbiAgY29uc3Qgb3BlbiA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJyNwbGF5Jyk7IGlmICghb3BlbikgcmV0dXJuOyBpZiAodHlwZW9mIFdlYkFzc2VtYmx5ID09PSAndW5kZWZpbmVkJyB8fCB0eXBlb2YgSFRNTERpYWxvZ0VsZW1lbnQgPT09ICd1bmRlZmluZWQnKSB7IG9wZW4ucmVtb3ZlKCk7IHJldHVybjsgfVxuICBsZXQgYm94LCBzdGFnZSwgbm90ZSwgc2NyaXB0LCBnYW1lID0gbnVsbCwgcnVuID0gMDtcbiAgY29uc3QgYnVpbGQgPSAoKSA9PiB7XG4gICAgYm94ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGlhbG9nJyk7IGJveC5jbGFzc05hbWUgPSAnZ2FtZSc7IGJveC5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWxsZWRieScsICdnYW1lLXRpdGxlJyk7XG4gICAgYm94LmlubmVySFRNTCA9IGA8ZGl2IGNsYXNzPVwiZ2FtZWJhclwiPjxoMiBpZD1cImdhbWUtdGl0bGVcIj5Sb2JvU2xheWVyPC9oMj48cD48c3BhbiBjbGFzcz1cIm1vdXNlXCI+PGtiZD5BPC9rYmQ+IGFuZCA8a2JkPkQ8L2tiZD4gcnVuLCA8a2JkPlc8L2tiZD4ganVtcHMsIGNsaWNrIHRvIGFpbSBhbmQgc2hvb3QuPC9zcGFuPjxzcGFuIGNsYXNzPVwidG91Y2hcIj5SdW4gYW5kIGp1bXAgd2l0aCB0aGUgYnV0dG9ucywgdGFwIHRvIHNob290LiBJdFx1MjAxOXMgZWFzaWVyIHdpdGggdGhlIHBob25lIG9uIGl0cyBzaWRlLjwvc3Bhbj4gVGhyZWUgaGVhZHNob3RzIHN0b3AgYSByb2JvdC48L3A+PGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJ0YWdcIiBkYXRhLWs9XCJjbG9zZVwiPkNsb3NlPC9idXR0b24+PC9kaXY+PGRpdiBjbGFzcz1cImdhbWVzdGFnZVwiPjwvZGl2PjxwIGNsYXNzPVwiZ2FtZW5vdGVcIiByb2xlPVwic3RhdHVzXCI+PC9wPjxkaXYgY2xhc3M9XCJnYW1lcGFkIHRvdWNoXCI+PHNwYW4+PGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgZGF0YS1zPVwiYVwiIGFyaWEtbGFiZWw9XCJSdW4gbGVmdFwiPlx1MjVDMDwvYnV0dG9uPjxidXR0b24gdHlwZT1cImJ1dHRvblwiIGRhdGEtcz1cImRcIiBhcmlhLWxhYmVsPVwiUnVuIHJpZ2h0XCI+XHUyNUI2PC9idXR0b24+PC9zcGFuPjxidXR0b24gdHlwZT1cImJ1dHRvblwiIGRhdGEtcz1cIndcIj5KdW1wPC9idXR0b24+PC9kaXY+YDtcbiAgICBkb2N1bWVudC5ib2R5LmFwcGVuZChib3gpOyBzdGFnZSA9IGJveC5xdWVyeVNlbGVjdG9yKCcuZ2FtZXN0YWdlJyk7IG5vdGUgPSBib3gucXVlcnlTZWxlY3RvcignLmdhbWVub3RlJyk7XG4gICAgYm94LnF1ZXJ5U2VsZWN0b3IoJ1tkYXRhLWs9Y2xvc2VdJykuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiBib3guY2xvc2UoKSk7IGJveC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChlKSA9PiB7IGlmIChlLnRhcmdldC5jbG9zZXN0Py4oJ1tkYXRhLWs9YWdhaW5dJykpIHN0YXJ0KCk7IH0pO1xuICAgIGJveC5hZGRFdmVudExpc3RlbmVyKCdjbG9zZScsICgpID0+IHsgcnVuKys7IHF1aXQoKTsgc3RhZ2UucmVwbGFjZUNoaWxkcmVuKCk7IGJ1c3koZmFsc2UpOyBvdmVyKCk7IG9wZW4uZm9jdXMoKTsgfSk7XG4gICAgZm9yIChjb25zdCBiIG9mIGJveC5xdWVyeVNlbGVjdG9yQWxsKCdbZGF0YS1zXScpKSB7IGNvbnN0IHByZXNzID0gKG9uKSA9PiAoZSkgPT4geyBlLnByZXZlbnREZWZhdWx0KCk7IGdhbWU/Ll9wb3J0X2tleT8uKEtFWVtiLmRhdGFzZXQuc10sIG9uKTsgfTsgYi5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIChlKSA9PiB7IGIuc2V0UG9pbnRlckNhcHR1cmU/LihlLnBvaW50ZXJJZCk7IHByZXNzKDEpKGUpOyB9KTsgZm9yIChjb25zdCB0IG9mIFsncG9pbnRlcnVwJywgJ3BvaW50ZXJjYW5jZWwnLCAnbG9zdHBvaW50ZXJjYXB0dXJlJ10pIGIuYWRkRXZlbnRMaXN0ZW5lcih0LCBwcmVzcygwKSk7IGIuYWRkRXZlbnRMaXN0ZW5lcignY29udGV4dG1lbnUnLCAoZSkgPT4gZS5wcmV2ZW50RGVmYXVsdCgpKTsgfVxuICB9O1xuICBjb25zdCBxdWl0ID0gKCkgPT4geyBjb25zdCBnID0gZ2FtZTsgZ2FtZSA9IG51bGw7IGlmIChnKSB0cnkgeyBnLl9wb3J0X2tleShLRVkuZXNjLCAxKTsgZy5fcG9ydF9rZXkoS0VZLmVzYywgMCk7IGcuc2V0UGF1c2VkPy4oZmFsc2UpOyB9IGNhdGNoIHsgLyogaXQgaGFzIGFscmVhZHkgZW5kZWQgKi8gfSB9O1xuICBjb25zdCBzdGFydCA9IGFzeW5jICgpID0+IHtcbiAgICBjb25zdCBtaW5lID0gKytydW47IHF1aXQoKTsgbm90ZS50ZXh0Q29udGVudCA9ICdMb2FkaW5nIHRoZSBnYW1lLCBhYm91dCAzIE1CXHUyMDI2JzsgY29uc3QgY2FudmFzID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnY2FudmFzJyk7IGNhbnZhcy50YWJJbmRleCA9IDA7IGNhbnZhcy5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnLCAnUm9ib1NsYXllciwgYSBzaWRlLXNjcm9sbGluZyBzaG9vdGVyJyk7IHN0YWdlLnJlcGxhY2VDaGlsZHJlbihjYW52YXMpO1xuICAgIHRyeSB7XG4gICAgICBzY3JpcHQgPz89IG5ldyBQcm9taXNlKChvaywgbm8pID0+IHsgY29uc3QgcyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NjcmlwdCcpOyBzLnNyYyA9IHVybCgnYXNzZXRzL2dhbWUvcm9ib3NsYXllci5qcycpOyBzLm9ubG9hZCA9IG9rOyBzLm9uZXJyb3IgPSAoKSA9PiB7IHNjcmlwdCA9IG51bGw7IG5vKG5ldyBFcnJvcignc2NyaXB0JykpOyB9OyBkb2N1bWVudC5oZWFkLmFwcGVuZChzKTsgfSk7IGF3YWl0IHNjcmlwdDsgaWYgKG1pbmUgIT09IHJ1bikgcmV0dXJuO1xuICAgICAgY29uc3QgZyA9IGF3YWl0IGdsb2JhbFRoaXMuY3JlYXRlUm9ib1NsYXllcih7IGNhbnZhcywgbG9jYXRlRmlsZTogKGYpID0+IHVybCgnYXNzZXRzL2dhbWUvJyArIGYpLCBvbkV4aXQ6ICgpID0+IHsgaWYgKG1pbmUgIT09IHJ1bikgcmV0dXJuOyBnYW1lID0gbnVsbDsgc3RhZ2UucmVwbGFjZUNoaWxkcmVuKCk7IG5vdGUuaW5uZXJIVE1MID0gJ1RoZSByb2JvdHMgd2luIHRoaXMgcm91bmQuIDxidXR0b24gdHlwZT1cImJ1dHRvblwiIGNsYXNzPVwiYnRuXCIgZGF0YS1rPVwiYWdhaW5cIj5QbGF5IGFnYWluPC9idXR0b24+Jzsgbm90ZS5xdWVyeVNlbGVjdG9yKCdidXR0b24nKS5mb2N1cygpOyB9IH0pO1xuICAgICAgaWYgKG1pbmUgIT09IHJ1bikgeyBnYW1lID0gZzsgcXVpdCgpOyByZXR1cm47IH0gZ2FtZSA9IGc7IG5vdGUudGV4dENvbnRlbnQgPSAnJzsgY2FudmFzLmZvY3VzKCk7XG4gICAgfSBjYXRjaCB7IGlmIChtaW5lID09PSBydW4pIG5vdGUuaW5uZXJIVE1MID0gJ1RoZSBnYW1lIGRpZCBub3QgbG9hZC4gPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJidG5cIiBkYXRhLWs9XCJhZ2FpblwiPlRyeSBhZ2FpbjwvYnV0dG9uPic7IH1cbiAgfTtcbiAgb3Blbi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHsgaWYgKCFib3gpIGJ1aWxkKCk7IGJ1c3kodHJ1ZSk7IGJveC5zaG93TW9kYWwoKTsgc3RhcnQoKTsgfSk7IG9wZW4uaGlkZGVuID0gZmFsc2U7XG4gIHJldHVybiB7IGdldCBnYW1lKCkgeyByZXR1cm4gZ2FtZTsgfSB9O1xufVxuIiwgIi8vIFNjcm9sbCBpcyB0aGUgd2Fsay4gVGhlIHBhZ2Ugc2Nyb2xscyBuYXRpdmVseTsgdGhpcyBmaWxlIHR1cm5zIHRoZSBzY3JvbGxcclxuLy8gcG9zaXRpb24gaW50byBhIHBsYWNlIG9uIHRoZSBtYXAsIHVucm9sbHMgdGhlIHBhcGVyIHRoYXQgZmFyIGFuZCBkcmF3cyBpdC5cclxuaW1wb3J0IHsgQ0hBUFRFUlMsIEwsIFcsIFQsIGF0IH0gZnJvbSAnLi9tYXAuanMnO1xyXG5pbXBvcnQgeyBjcmVhdGVFbmdpbmUsIHJpc2VBdCB9IGZyb20gJy4vZW5naW5lLmpzJztcclxuaW1wb3J0IHsgaGV4UmdiLCBoZXhMaW4sIG1peCwgY2xhbXAsIHNtb290aCwgZGFtcCwgcHJvamVjdCwgYmFja091dCwgdHJzLCBncm91bmQgfSBmcm9tICcuL21hdGguanMnO1xyXG5pbXBvcnQgeyBjYW1lcmEsIHJvbGwsIHdvcmxkIH0gZnJvbSAnLi92aWV3LmpzJztcclxuaW1wb3J0IHsgYXJ5YW4sIHJvYm90LCBzdHJpZGUsIGJsZW5kLCBWRVJNSUxJT04gfSBmcm9tICcuL2Nhc3QuanMnO1xyXG5pbXBvcnQgeyBTLCBMSUZFLCBQQUlOVCwgcGFpbnRlciB9IGZyb20gJy4vbGlmZS5qcyc7XHJcbmltcG9ydCB7IGluaXREZW1vcyB9IGZyb20gJy4vZGVtb3MuanMnO1xyXG5pbXBvcnQgeyBpbml0R2FtZSB9IGZyb20gJy4vZ2FtZS5qcyc7XHJcblxyXG5jb25zdCByb290ID0gZG9jdW1lbnQuZG9jdW1lbnRFbGVtZW50LCAkID0gKHEsIGUgPSBkb2N1bWVudCkgPT4gZS5xdWVyeVNlbGVjdG9yKHEpLCAkJCA9IChxLCBlID0gZG9jdW1lbnQpID0+IFsuLi5lLnF1ZXJ5U2VsZWN0b3JBbGwocSldO1xyXG5jb25zdCBxdWVyeSA9IG5ldyBVUkxTZWFyY2hQYXJhbXMobG9jYXRpb24uc2VhcmNoKSwgY3YgPSAkKCcjc3RhZ2UnKSwgc2VjcyA9ICQkKCcuY2gnKSwgcGFuZWxzID0gc2Vjcy5tYXAoKHMpID0+ICQoJy5wYW5lbCcsIHMpKSwgbGlua3MgPSAkJCgnLnRyYWlsIGEnKTtcclxuY29uc3Qgd2lkZSA9IG1hdGNoTWVkaWEoJyhtaW4td2lkdGg6IDkwMHB4KScpLCBjYWxtID0gbWF0Y2hNZWRpYSgnKHByZWZlcnMtcmVkdWNlZC1tb3Rpb246IHJlZHVjZSknKSwgTiA9IENIQVBURVJTLmxlbmd0aCwgTEFTVCA9IE4gLSAxO1xyXG5jb25zdCBQQUwgPSBDSEFQVEVSUy5tYXAoKGMpID0+IGhleFJnYihjLmJnKSksIGlkT2YgPSAoaSkgPT4gQ0hBUFRFUlNbaV0uaWQ7XHJcbmNvbnN0IEhPTEQgPSBbMC4yNSwgMC41LCAwLjUsIDAuNDUsIDAuNSwgMC40NSwgMC43LCAwLjQsIDAuNDUsIDAuNDUsIDAuNSwgMC41LCAwLjQ1LCAwLjVdOyAvLyBzY3JlZW5zIG9mIHNjcm9sbCBzcGVudCBpbiBlYWNoIGNoYXB0ZXJcclxuLy8gaG93IGZhciBpbnRvIGl0cyBwYW5lbCBoZSBzdG9wcywgYW5kIHdoZXJlIHRoZSByb2JvdCBzdGFuZHMgYmVzaWRlIGhpbVxyXG5jb25zdCBTVEFORCA9IHsgY2FtcDogNy41LCBiZWFjaDogOC45LCBtYWNoaW5lOiA4LjQsIGhhbmRzOiA4LjQsIHN0YXJzOiA4LjYsIHN3YW1wOiA3LjYsIHJpZGdlOiA4LjQsIHJpdmVyOiA1LjMsIGNhbnlvbjogNC4zLCBzdG9ybTogNy44LCBqdW5nbGU6IDcuMiwgY2FtcDQ6IDYuNywgY2l0eTogNi40LCBlZGdlOiA0LjYgfTtcclxuY29uc3QgQk9UID0geyBjYW1wOiBbLTEuMywgMC41NV0sIGJlYWNoOiBbLTEuMzUsIDAuNV0sIG1hY2hpbmU6IFswLjk1LCAwLjM1XSwgaGFuZHM6IFstMC45NSwgMC4zNV0sIHN0YXJzOiBbLTEuMCwgMC4zXSwgc3dhbXA6IFstMS4wLCAwLjM1XSwgcmlkZ2U6IFstMC45NSwgMC4zXSwgcml2ZXI6IFstMS4wLCAwLjM1XSwgY2FueW9uOiBbLTAuOTUsIDAuMV0sIHN0b3JtOiBbMC45NSwgMC40XSwganVuZ2xlOiBbLTAuOTUsIDAuM10sIGNhbXA0OiBbMC45NSwgMC40XSwgY2l0eTogWy0wLjk1LCAwLjNdLCBlZGdlOiBbLTEuMCwgMC4yXSB9O1xyXG5jb25zdCBHQUlOID0gWywgJ2EgaGVhcnRiZWF0JywgJ2luc3RydWN0aW9ucycsICdhbiBleWUnLCAndGFzdGUnLCAnYSBuZXcgY29hdCcsICdhIHNjYXJmJywgJ2Egc3Ryb25nIGJhY2snLCAnaGFuZHMnLCAnYSBtZW1vcnknLCAnYSB2b2ljZScsICdmcmllbmRzJywgJ2Egc2l4dGggc2Vuc2UnXTtcclxuXHJcbmNvbnN0IHN0ID0geyBwYXVzZWQ6IGNhbG0ubWF0Y2hlcywgY2xvY2s6IDAsIHdha2U6IDAsIHM6IDAsIGc6IFNUQU5ELmNhbXAsIGk6IDAsIHE6IDAsIHJlYWN0OiBudWxsLCBob3Q6IG51bGwgfSwgcHRyID0geyB4OiAwLCB5OiAwLCBvbjogZmFsc2UsIHNlZW46IC05IH07XHJcbmNvbnN0IHZpZXcgPSB7IHNwYW46IDE2LCBzeDogMC4zLCBzeTogMCwgeDogMCwgejogOS4yLCBwaXRjaDogMC43LCB5YXc6IC0wLjI0IH07XHJcbmxldCBFID0gbnVsbCwgdncgPSAxLCB2aCA9IDEsIGN3ID0gMSwgY2ggPSAxLCBjeCA9IDAsIGRwciA9IDEsIHF1YWxpdHkgPSAxLCBzdG9wcyA9IFtdLCBjYW0gPSBudWxsO1xyXG5cclxuLy8gLS0tLS0tLS0tLSBlbWFpbCwgYXNzZW1ibGVkIGhlcmUgc28gc2NyYXBlcnMgZG8gbm90IGdldCBpdCBmb3IgZnJlZSAtLS0tLS0tLS0tXHJcbmNvbnN0IG1haWwgPSBbJ2FyeWFuc2hyaXZhc3RhdjYwMycsICdnbWFpbC5jb20nXS5qb2luKCdAJyk7XHJcbmZvciAoY29uc3QgYSBvZiAkJCgnW2RhdGEtbWFpbF0nKSkgYS5ocmVmID0gJ21haWx0bzonICsgbWFpbCArICc/c3ViamVjdD0nICsgZW5jb2RlVVJJQ29tcG9uZW50KCdJIHdhbGtlZCB5b3VyIG1hcCcpO1xyXG5cclxuLy8gLS0tLS0tLS0tLSBsYXlvdXQ6IG1lYXN1cmUgb25jZSwgdGhlbiBzY3JvbGxpbmcgaXMgYXJpdGhtZXRpYyAtLS0tLS0tLS0tXHJcbmZ1bmN0aW9uIG1lYXN1cmUoKSB7XHJcbiAgdmggPSBpbm5lckhlaWdodDsgY29uc3QgZGVzayA9IHdpZGUubWF0Y2hlczsgdncgPSByb290LmNsaWVudFdpZHRoOyBjdyA9IGN2LmNsaWVudFdpZHRoIHx8IHZ3OyBjaCA9IGN2LmNsaWVudEhlaWdodCB8fCB2aDsgY3ggPSBjdi5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKS5sZWZ0O1xyXG4gIGRwciA9IE1hdGgubWluKGRldmljZVBpeGVsUmF0aW8gfHwgMSwgMikgKiBxdWFsaXR5OyBFLnNpemUoTWF0aC5yb3VuZChjdyAqIGRwciksIE1hdGgucm91bmQoY2ggKiBkcHIpKTsgY29uc3QgYXRfID0gKHgsIHcsIHkgPSAwKSA9PiBwcm9qZWN0KEUudnAsIHgsIHksIC13LCBjdywgY2gpO1xyXG4gIGlmIChkZXNrKSB7IHZpZXcuc3BhbiA9IDE2OyB2aWV3LnN4ID0gMC4zOyAvLyB0aGUgc2hlZXQgc3RhcnRzIHJpZ2h0IG9mIHRoZSB3b3JkczsgaXRzIG5lYXIgY29ybmVyIG1heSBsZWF2ZSB0aGUgcGljdHVyZSwgdGhlIGxhbmRzY2FwZSBtYXkgbm90XHJcbiAgICBjb25zdCBsZWZ0ID0gcGFuZWxzWzFdLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpLnJpZ2h0ICsgMzAgLSBjeCwgcmlnaHQgPSB2dyAtIDIyIC0gY3g7IHZpZXcueWF3ID0gLTAuMjQ7IHZpZXcucGl0Y2ggPSAwLjY0OyB2aWV3LnggPSAwOyB2aWV3LnogPSA5LjQ7IHZpZXcuc3kgPSAwO1xyXG4gICAgZm9yIChsZXQgbiA9IDA7IG4gPCA2OyBuKyspIHsgRS5haW0oY2FtZXJhKDAsIHZpZXcpKTsgY29uc3QgYSA9IE1hdGgubWluKGF0XygtVyAvIDIsIDkpWzBdLCBhdF8oLVcgLyAyLCA0KVswXSksIGIgPSBNYXRoLm1heChhdF8oNS40LCA1KVswXSwgYXRfKDUuNCwgOSlbMF0pLCBrID0gKGIgLSBhKSAvIChyaWdodCAtIGxlZnQpOyB2aWV3LnNwYW4gPSBjbGFtcCh2aWV3LnNwYW4gKiBrLCAxMy41LCAzMCk7IEUuYWltKGNhbWVyYSgwLCB2aWV3KSk7IGNvbnN0IGMgPSAoTWF0aC5taW4oYXRfKC1XIC8gMiwgOSlbMF0sIGF0XygtVyAvIDIsIDQpWzBdKSArIE1hdGgubWF4KGF0Xyg1LjQsIDUpWzBdLCBhdF8oNS40LCA5KVswXSkpIC8gMjsgdmlldy5zeCA9IGNsYW1wKHZpZXcuc3ggKyAoKChsZWZ0ICsgcmlnaHQpIC8gMiAtIGMpIC8gY3cpICogMiwgLTAuMiwgMC45KTsgfVxyXG4gICAgdmlldy5zeCArPSAwLjAyOyBmb3IgKGxldCBuID0gMDsgbiA8IDQ7IG4rKykgeyBFLmFpbShjYW1lcmEoMCwgdmlldykpOyB2aWV3LnN5ID0gY2xhbXAodmlldy5zeSArICgoYXRfKC1XIC8gMiArIDEsIDAuNTUpWzFdIC0gKGNoIC0gMTYpKSAvIGNoKSAqIDIsIC0wLjYsIDAuNik7IH0gdmlldy5zcGFuID0gTWF0aC5tYXgodmlldy5zcGFuLCBjaCAvIDkyKSAqIDEuMDc7XHJcbiAgfSBlbHNlIHsgdmlldy55YXcgPSAtMC4xNjsgdmlldy5waXRjaCA9IDAuNzY7IHZpZXcueCA9IDA7IHZpZXcuc3ggPSAwOyB2aWV3LnN5ID0gMDsgdmlldy5zcGFuID0gMTY7IGNvbnN0IHBhZCA9IDY7IGZvciAobGV0IG4gPSAwOyBuIDwgNTsgbisrKSB7IEUuYWltKGNhbWVyYSgwLCB2aWV3KSk7IGNvbnN0IGEgPSBhdF8oLTUuNywgNilbMF0sIGIgPSBhdF8oNS43LCA2KVswXTsgdmlldy5zcGFuID0gTWF0aC5tYXgoMTMsIHZpZXcuc3BhbiAqICgoYiAtIGEpIC8gKGN3IC0gcGFkICogMikpKTsgRS5haW0oY2FtZXJhKDAsIHZpZXcpKTsgdmlldy5zeCArPSAoKGN3IC8gMiAtIChhdF8oLTUuNywgNilbMF0gKyBhdF8oNS43LCA2KVswXSkgLyAyKSAvIGN3KSAqIDI7IHZpZXcuc3kgPSBjbGFtcCh2aWV3LnN5ICsgKChjaCAqIDAuNjUgLSBhdF8oMCwgNy40KVsxXSkgLyBjaCkgKiAtMiwgLTAuNSwgMC41KTsgfSB9XHJcbiAgY29uc3QgWSA9IHNjcm9sbFk7XHJcbiAgaWYgKGRlc2spIHtcclxuICAgIGNvbnN0IHRvcCA9IDc0LCBsb3cgPSAyMiwgZ2FwID0gTWF0aC5yb3VuZCh2aCAqIDAuMyk7IGxldCB5ID0gMDsgc3RvcHMgPSBwYW5lbHMubWFwKChwLCBpKSA9PiB7IGNvbnN0IGggPSBwLm9mZnNldEhlaWdodCwgZml0cyA9IGggPD0gdmggLSB0b3AgLSBsb3csIHQgPSBmaXRzID8gaSA/IE1hdGgubWF4KHRvcCwgKHZoIC0gaCkgLyAyICsgMTQpIDogTWF0aC5tYXgodG9wLCAodmggLSBoKSAvIDIpIDogdmggLSBsb3cgLSBoLCB1cCA9IGkgPyBnYXAgKyBNYXRoLm1heCgwLCB0b3AgLSAyMCkgOiBNYXRoLm1heCh0LCB0b3ApLCBkb3duID0gaSA9PT0gTEFTVCA/IE1hdGgubWF4KDYwLCB2aCAqIDAuMjgpIDogZ2FwLCBob2xkID0gSE9MRFtpXSAqIHZoLCBIID0gTWF0aC5yb3VuZCh1cCArIGggKyBob2xkICsgZG93biksIHNlYyA9IHNlY3NbaV07IHNlYy5zdHlsZS5oZWlnaHQgPSBIICsgJ3B4JzsgcC5zdHlsZS5tYXJnaW5Ub3AgPSBNYXRoLnJvdW5kKHVwKSArICdweCc7IHAuc3R5bGUubWFyZ2luQm90dG9tID0gTWF0aC5yb3VuZChkb3duKSArICdweCc7IHAuc3R5bGUuc2V0UHJvcGVydHkoJy0tdCcsIE1hdGgucm91bmQodCkgKyAncHgnKTsgY29uc3QgbyA9IHsgaW46IE1hdGgubWF4KDAsIHkgKyB1cCAtIE1hdGgubWF4KHQsIHRvcCkpLCBvdXQ6IHkgKyBIIC0gZG93biAtIGggLSB0IH07IHkgKz0gSDsgcmV0dXJuIG87IH0pO1xyXG4gIH0gZWxzZSB7XHJcbiAgICBwYW5lbHMuZm9yRWFjaCgocCwgaSkgPT4geyBwLnN0eWxlLm1hcmdpblRvcCA9IHAuc3R5bGUubWFyZ2luQm90dG9tID0gc2Vjc1tpXS5zdHlsZS5oZWlnaHQgPSAnJzsgfSk7XHJcbiAgICBjb25zdCB0b3BzID0gc2Vjcy5tYXAoKGUpID0+IGUuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCkudG9wICsgWSk7IHN0b3BzID0gdG9wcy5tYXAoKHQsIGkpID0+ICh7IGluOiBpID8gdCAtIChjaCA8IHZoID8gY2ggKyAodmggLSBjaCkgKiAwLjA4IDogdmggKiAwLjMpIDogMCwgb3V0OiBpIDwgTEFTVCA/IHRvcHNbaSArIDFdIC0gdmggKiAwLjkzIDogdCArIHNlY3NbTEFTVF0ub2Zmc2V0SGVpZ2h0IC0gdmggfSkpOyBzdG9wc1tMQVNUXS5vdXQgPSBNYXRoLm1pbihzdG9wc1tMQVNUXS5vdXQsIHN0b3BzW0xBU1RdLmluICsgdmggKiAwLjU1KTsgc3RvcHMuZm9yRWFjaCgocSwgaSkgPT4geyBpZiAocS5vdXQgPCBxLmluICsgNDApIHEub3V0ID0gcS5pbiArIDQwOyBpZiAoaSAmJiBxLmluIDwgc3RvcHNbaSAtIDFdLm91dCArIDYwKSBxLmluID0gc3RvcHNbaSAtIDFdLm91dCArIDYwOyB9KTtcclxuICB9XHJcbn1cclxuLy8gc2Nyb2xsIHBvc2l0aW9uIC0+IHsgczogcGxhY2Ugb24gdGhlIG1hcCBpbiBjaGFwdGVycywgaTogY2hhcHRlciBoZWxkIChvciBiZWluZyBsZWZ0KSwgcTogcHJvZ3Jlc3MgdGhyb3VnaCBpdHMgaG9sZCB9XHJcbmZ1bmN0aW9uIGxvY2F0ZSh5KSB7XHJcbiAgbGV0IGkgPSAwOyB3aGlsZSAoaSA8IExBU1QgJiYgeSA+PSBzdG9wc1tpICsgMV0uaW4pIGkrKzsgY29uc3QgYSA9IHN0b3BzW2ldLCBiID0gc3RvcHNbaSArIDFdO1xyXG4gIGlmICh5IDw9IGEub3V0IHx8ICFiKSByZXR1cm4geyBzOiBpLCBpLCBxOiBjbGFtcCgoeSAtIGEuaW4pIC8gKGEub3V0IC0gYS5pbikpLCBmOiAwIH07XHJcbiAgY29uc3QgZiA9IGNsYW1wKCh5IC0gYS5vdXQpIC8gTWF0aC5tYXgoMSwgYi5pbiAtIGEub3V0KSk7IHJldHVybiB7IHM6IGkgKyBmLCBpLCBxOiAxLCBmIH07XHJcbn1cclxuY29uc3QgcGxhY2UgPSAoW2ksIHEsIGZdKSA9PiAoZiAmJiBpIDwgTEFTVCA/IG1peChzdG9wc1tpXS5vdXQsIHN0b3BzW2kgKyAxXS5pbiwgZikgOiBtaXgoc3RvcHNbaV0uaW4sIHN0b3BzW2ldLm91dCwgcSkpO1xyXG5jb25zdCByZWFkaW5nID0gKCkgPT4geyBsZXQgaSA9IDA7IHNlY3MuZm9yRWFjaCgoZSwgaykgPT4geyBpZiAoZS5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKS50b3AgPD0gaW5uZXJIZWlnaHQgKiAwLjUpIGkgPSBrOyB9KTsgcmV0dXJuIGk7IH07XHJcbmNvbnN0IGFuY2hvciA9ICgpID0+IHsgdHJ5IHsgcmV0dXJuIGxvY2F0aW9uLmhhc2gubGVuZ3RoID4gMSA/IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKGRlY29kZVVSSUNvbXBvbmVudChsb2NhdGlvbi5oYXNoLnNsaWNlKDEpKSkgOiBudWxsOyB9IGNhdGNoIHsgcmV0dXJuIG51bGw7IH0gfTtcclxuXHJcbi8vIC0tLS0tLS0tLS0gdGhlIHdhbGs6IGcgaXMgdGhlIGRpc3RhbmNlIGFsb25nIHRoZSB3aG9sZSBzaGVldCAtLS0tLS0tLS0tXHJcbmNvbnN0IHN0b3AgPSAoaSwgcSkgPT4gaSAqIEwgKyBTVEFORFtpZE9mKGkpXSArIChxIC0gMC41KSAqIDAuNywgdHJhaWxPZiA9IChpKSA9PiBFPy5yb29tc1tpZE9mKGkpXT8uaC50cmFpbDtcclxuZnVuY3Rpb24gd2FsayhnKSB7XHJcbiAgY29uc3QgaSA9IGNsYW1wKE1hdGguZmxvb3IoZyAvIEwpLCAwLCBMQVNUKSwgdyA9IGcgLSBpICogTCwgdCA9IHRyYWlsT2YoaSk7IGlmICghdCkgcmV0dXJuIFs0LCAwLCAtZ107IGxldCBrID0gMDsgd2hpbGUgKGsgPCB0Lmxlbmd0aCAtIDIgJiYgLXRbayArIDFdWzJdIDwgdykgaysrO1xyXG4gIGNvbnN0IGEgPSB0W2tdLCBiID0gdFtrICsgMV0sIHUgPSBjbGFtcCgodyArIGFbMl0pIC8gKGFbMl0gLSBiWzJdIHx8IDEpKTsgcmV0dXJuIFttaXgoYVswXSwgYlswXSwgdSksIG1peChhWzFdLCBiWzFdLCB1KSwgLWddO1xyXG59XHJcbmNvbnN0IGhlaWdodEF0ID0gKGksIHgsIHopID0+IHsgY29uc3QgbCA9IEU/LnJvb21zW2lkT2YoaSldPy5oLmx2OyBpZiAoIWwpIHJldHVybiAwOyBjb25zdCBhID0gY2xhbXAoTWF0aC5mbG9vcigoeCAvIFcgKyAwLjUpICogbC54KSwgMCwgbC54IC0gMSksIGIgPSBjbGFtcChNYXRoLmZsb29yKCgteiAvIEwpICogbC53KSwgMCwgbC53IC0gMSk7IHJldHVybiBwYXJzZUludChsLnNbYiAqIGwueCArIGFdLCAzNikgKiBUOyB9O1xyXG5cclxuLy8gLS0tLS0tLS0tLSBvbmUgZnJhbWUgLS0tLS0tLS0tLVxyXG5jb25zdCBwbGF5ZWQgPSBuZXcgU2V0KCksIGxlYXJuZWQgPSBuZXcgTWFwKCk7IGxldCBiZWF0ID0gMSAvIDYwLCBmaW5lID0gMCwgdHJpZXMgPSAwLCBzaW5jZSA9IDAsIG9wZW4gPSA5LCBsYXN0ID0gMCwgZHJhd24gPSAwLCBzbG93ID0gMCwgbGFzdFkgPSAwLCBidXN5ID0gMCwgZGlydHkgPSB0cnVlLCBoZXJlID0gLTEsIGxvb2sgPSBbMCwgMF0sIHR4ID0gMCwgdHkgPSAwO1xyXG5sZXQgYnVzeU5hbWUgPSBmYWxzZTsgY29uc3QgbWUgPSB7IHlhdzogMC4yLCBzdGVwOiAwLCB2OiAwLCBnbzogMCwgaG9wOiAwLCB5OiAwIH0sIGJvdCA9IHsgeDogMCwgejogMCwgeWF3OiAwLjIsIHN0ZXA6IDAsIGs6IDAsIHk6IDAsIGJvcm46IC05IH0sIGRvdCA9IHsgeDogMC4zLCB6OiAtNywgaHg6IDAsIGh6OiAtNyB9LCBwZW4gPSB7IHU6IDAsIGF0OiAwLCBvd246IGZhbHNlLCBtZTogMCB9O1xyXG5leHBvcnQgY29uc3QgcG9rZSA9ICgpID0+IHsgYnVzeSA9IHBlcmZvcm1hbmNlLm5vdygpICsgNTAwMDsgZGlydHkgPSB0cnVlOyB9O1xyXG5jb25zdCB0dXJuID0gKGEsIGIsIGssIGR0KSA9PiB7IGxldCBkID0gKGIgLSBhKSAlIChNYXRoLlBJICogMik7IGlmIChkID4gTWF0aC5QSSkgZCAtPSBNYXRoLlBJICogMjsgaWYgKGQgPCAtTWF0aC5QSSkgZCArPSBNYXRoLlBJICogMjsgcmV0dXJuIGEgKyBkICogKDEgLSBNYXRoLmV4cCgtayAqIGR0KSk7IH07XHJcblxyXG5mdW5jdGlvbiBmcmFtZShub3cpIHtcclxuICBpZiAoIUUpIHJldHVybjsgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKGZyYW1lKTsgaWYgKHN0LmF3YXkpIHsgbGFzdCA9IG5vdzsgcmV0dXJuOyB9IGNvbnN0IHkgPSBzY3JvbGxZLCBtb3ZlZCA9IHkgIT09IGxhc3RZLCBkdCA9IE1hdGgubWluKDAuMDUsIChub3cgLSBsYXN0KSAvIDEwMDAgfHwgMC4wMTYpOyBpZiAobW92ZWQpIHsgcG9rZSgpOyBsYXN0WSA9IHk7IH1cclxuICBjb25zdCBhd2FrZSA9ICFzdC5wYXVzZWQgfHwgbm93IDwgc3Qud2FrZTsgaWYgKCFhd2FrZSAmJiAhZGlydHkpIHsgbGFzdCA9IG5vdzsgcmV0dXJuOyB9IGlmIChub3cgPiBidXN5ICYmIChub3cgLSBkcmF3biA8IDMwIHx8IG5vdyA+IGJ1c3kgKyA2MDAwMCkpIHJldHVybjsgLy8gMzAgZnBzIHdoZW4gbm9ib2R5IGlzIGRvaW5nIGFueXRoaW5nLCBub3RoaW5nIGF0IGFsbCBhZnRlciBhIG1pbnV0ZVxyXG4gIGlmIChhd2FrZSkgc3QuY2xvY2sgKz0gZHQ7IGNvbnN0IFQwID0gc3QuY2xvY2ssIFAgPSBsb2NhdGUoeSk7IGxhc3QgPSBub3c7IGRyYXduID0gbm93OyBkaXJ0eSA9IGZhbHNlO1xyXG4gIGNvbnN0IGdvYWxTID0gc3QucGF1c2VkID8gKFAuZiA8IDAuNSA/IFAuaSA6IFAuaSArIDEpIDogUC5zLCBnb2FsRyA9IHN0LnBhdXNlZCA/IHN0b3AoZ29hbFMsIDAuNSkgOiBQLmYgPyBtaXgoc3RvcChQLmksIDEpLCBzdG9wKFAuaSArIDEsIDApLCBQLmYpIDogc3RvcChQLmksIFAucSksIHdhcyA9IHN0Lmc7XHJcbiAgaWYgKHN0LnBhdXNlZCB8fCBNYXRoLmFicyhnb2FsRyAtIHN0LmcpID4gTCAqIDIuNSkgeyBzdC5zID0gZ29hbFM7IHN0LmcgPSBnb2FsRzsgfSBlbHNlIHsgc3QucyA9IE1hdGguYWJzKGdvYWxTIC0gc3QucykgPCAwLjAwMDQgPyBnb2FsUyA6IGRhbXAoc3QucywgZ29hbFMsIDksIGR0KTsgc3QuZyA9IE1hdGguYWJzKGdvYWxHIC0gc3QuZykgPCAwLjAwMiA/IGdvYWxHIDogZGFtcChzdC5nLCBnb2FsRywgOSwgZHQpOyBpZiAoc3QuZyAhPT0gZ29hbEcpIGRpcnR5ID0gdHJ1ZTsgfVxyXG4gIHN0LmkgPSBQLmk7IHN0LnEgPSBzdC5wYXVzZWQgJiYgUC5mID49IDAuNSA/IDAgOiBQLnE7IGNvbnN0IHMgPSBzdC5zLCBuZWFyID0gY2xhbXAoTWF0aC5yb3VuZChzKSwgMCwgTEFTVCksIGlkID0gaWRPZihuZWFyKSwgcmVzdCA9IE1hdGguYWJzKHMgLSBuZWFyKSA8IDAuMDU7IGlmICghcmVzdCkgc2luY2UgPSBUMDsgY29uc3Qgc3RheSA9IHN0LnBhdXNlZCA/IDkgOiBUMCAtIHNpbmNlO1xyXG4gIGlmIChuZWFyICE9PSBoZXJlKSBhcnJpdmUobmVhcik7IGlmIChyZXN0ICYmICFzdC5wYXVzZWQgJiYgc3RheSA+IDAuOSAmJiBvcGVuID4gMSAmJiAhcGxheWVkLmhhcyhuZWFyKSkgeyBwbGF5ZWQuYWRkKG5lYXIpOyBkZW1vcy5hdXRvKGlkKTsgfVxyXG4gIGlmIChvcGVuIDwgMSkgb3BlbiA9IHN0LnBhdXNlZCA/IDkgOiBvcGVuICsgKGR0IC8gMi42KSAqIChzdC5zID4gMC4wMyA/IDYgOiAxKTsgY29uc3Qgb3AgPSBvcGVuIDwgMSA/IDEgLSAoMSAtIHNtb290aCgwLCAxLCBvcGVuKSkgKiogMS42IDogMTtcclxuICBpZiAoIXdpZGUubWF0Y2hlcyB8fCBjdyA8IHZ3KSB7IGNvbnN0IGkgPSBjbGFtcChNYXRoLmZsb29yKHMpLCAwLCBMQVNUKSwgZiA9IHNtb290aCgwLjM1LCAwLjY1LCBzIC0gaSksIGEgPSBQQUxbaV0sIGIgPSBQQUxbTWF0aC5taW4oTEFTVCwgaSArIDEpXTsgY3Yuc3R5bGUuYmFja2dyb3VuZENvbG9yID0gYHJnYigke2EubWFwKCh2LCBrKSA9PiBNYXRoLnJvdW5kKG1peCh2LCBiW2tdLCBmKSAqIDI1NSkpLmpvaW4oJyAnKX0pYDsgfVxyXG5cclxuICB7IGNvbnN0IHIgPSBwYW5lbHNbbmVhcl0uZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCksIHVuZGVyID0gd2lkZS5tYXRjaGVzICYmIHIudG9wIDwgNjYgJiYgci5ib3R0b20gPiAwIHx8IFAuZiA+IDAuMDIgJiYgUC5mIDwgMC45ODsgaWYgKGJ1c3lOYW1lICE9PSB1bmRlcikgeyBidXN5TmFtZSA9IHVuZGVyOyByb290LmNsYXNzTGlzdC50b2dnbGUoJ2dvaW5nJywgdW5kZXIpOyB9IH1cclxuXHJcbiAgLy8gdGhlIGNhbWVyYSBzd2F5cyBhIGxpdHRsZSBhbmQgZm9sbG93cyB0aGUgcG9pbnRlciBhIGxpdHRsZVxyXG4gIGNvbnN0IHNlZW4gPSBub3cgLyAxMDAwIC0gcHRyLnNlZW4sIFYgPSB7IC4uLnZpZXcgfTsgdHggPSBkYW1wKHR4LCBwdHIueCwgMTQsIGR0KTsgdHkgPSBkYW1wKHR5LCBwdHIueSwgMTQsIGR0KTsgaWYgKCFzdC5wYXVzZWQpIHsgVi55YXcgKz0gTWF0aC5zaW4oVDAgKiAwLjIxKSAqIDAuMDEyOyBWLnBpdGNoICs9IE1hdGguc2luKFQwICogMC4yOSkgKiAwLjAwNjsgaWYgKHB0ci5vbikgeyBWLnlhdyArPSAodHggLyB2dyAtIDAuNSkgKiAtMC4wNTsgVi5waXRjaCArPSAodHkgLyB2aCAtIDAuNSkgKiAwLjAzOyB9IH1cclxuICBjb25zdCBjcyA9IHMgKyAocmVzdCB8fCBQLmYgPyAwIDogMCkgKyAoUC5mID8gMCA6IChzdC5xIC0gMC41KSAqIDAuMDIpOyBjYW0gPSBjYW1lcmEoY3MsIFYpOyBFLmFpbShjYW0pO1xyXG4gIGNvbnN0IHdkID0gd29ybGQocywgTiwgLShzdC5nICsgMC4yKSwgb3ApLCBSID0gd2Qucm9sbCwgcmwgPSByb2xsKHMsIE4sIG9wKSwgdXAgPSAoeikgPT4gcmlzZUF0KFIsIHopOyBFLmJlZ2luKCk7XHJcblxyXG4gIC8vIHRoZSBzaGFkb3cgb2YgdGhlIHNoZWV0LCB0aGVuIGV2ZXJ5IHBhbmVsIHRoYXQgaXMgaW4gc2lnaHRcclxuICBjb25zdCB6MCA9IE1hdGgubWluKDYsIC0ocyAqIEwpICsgMTIpLCB6MSA9IHJsLno7IEUuZ2xvdyh0cnMoMC41NSwgLTAuMzUsICh6MCArIHoxKSAvIDIsIC1NYXRoLlBJIC8gMiwgMCwgMCwgVyAvIDIgKyAxLjAsIE1hdGgubWF4KDAuMSwgKHowIC0gejEpIC8gMiArIDAuNCksIDEpLCBbMCwgMCwgMF0sIDEsIDMsIDAuMTUsIDAuMDIsIDAuMzMpOyBFLmZsdXNoRngoKTtcclxuICBjb25zdCBsbyA9IE1hdGgubWF4KDAsIE1hdGguZmxvb3IocykgLSAxKSwgaGkgPSBNYXRoLm1pbihMQVNULCBNYXRoLmZsb29yKHMpICsgMik7IGZvciAobGV0IGkgPSBsbzsgaSA8PSBoaTsgaSsrKSBpZiAoYXQoaSkgPiBybC56KSBFLmxhbmQoaWRPZihpKSwgYXQoaSksIHdkLCBbVywgTF0pO1xyXG4gIEUuZ2xvdyh0cnMoMC4yNSwgMC4wMTUsIHJsLnogKyBybC5yICogMS4xLCAtTWF0aC5QSSAvIDIsIDAsIDAsIFcgLyAyLCBybC5yICogMS41LCAxKSwgWzAuMSwgMC4xNCwgMC4zXSwgMSwgMywgMC4wOCwgMC45LCAwLjM0KTtcclxuICBFLnB1dCgncm9sbCcsIHRycygwLCBybC5yLCBybC56LCAtcmwueiAvIHJsLnIsIDAsIDAsIFcsIHJsLnIsIHJsLnIpKTsgRS5mbHVzaChpZCwgdHJ1ZSk7XHJcblxyXG4gIC8vIEFyeWFuOiBmb2xsb3dzIHRoZSB3YWxrLCB0dXJucyByb3VuZCB3aGVuIGhlIHN0b3BzXHJcbiAgY29uc3QgZGcgPSBzdC5nIC0gd2FzLCBzcGVlZCA9IE1hdGguYWJzKGRnKSAvIGR0OyBtZS52ID0gZGFtcChtZS52LCBzcGVlZCwgMTAsIGR0KTsgbGV0IHAsIGhlYWQ7IGNvbnN0IGVkZ2UgPSBuZWFyID09PSBMQVNUICYmIHJlc3QgJiYgUy5saW5lLmxlbmd0aCA+IDE7XHJcbiAgaWYgKGVkZ2UpIHsgY29uc3QgbiA9IFMubGluZS5sZW5ndGggLSAxLCBnb2FsID0gTWF0aC5tYXgoMCwgbiAtIDQpOyBwZW4ubWUgPSBNYXRoLm1pbihnb2FsLCBwZW4ubWUgKyBkdCAqIDcuNSk7IGNvbnN0IGkgPSBNYXRoLmZsb29yKHBlbi5tZSksIGYgPSBwZW4ubWUgLSBpLCBhID0gUy5saW5lW2ldLCBiID0gUy5saW5lW01hdGgubWluKG4sIGkgKyAxKV07IHAgPSBbbWl4KGFbMF0sIGJbMF0sIGYpLCAwLCBtaXgoYVsxXSwgYlsxXSwgZikgKyBhdChMQVNUKV07IGhlYWQgPSBNYXRoLmF0YW4yKGJbMF0gLSBhWzBdLCBiWzFdIC0gYVsxXSk7IG1lLnYgPSBwZW4ubWUgPCBnb2FsIC0gMC4wNSA/IDMgOiAwOyBtZS5zdGVwICs9IG1lLnYgKiBkdCAqIDMuMjsgfSBlbHNlIHsgcGVuLm1lID0gMDsgcCA9IHdhbGsoc3QuZyk7IGNvbnN0IGEgPSB3YWxrKHN0LmcgKyAwLjI1KSwgYiA9IHdhbGsoc3QuZyAtIDAuMjUpOyBoZWFkID0gTWF0aC5hdGFuMihhWzBdIC0gYlswXSwgYVsyXSAtIGJbMl0pICsgKGRnIDwgMCA/IE1hdGguUEkgOiAwKTsgbWUuc3RlcCArPSBNYXRoLm1pbihzcGVlZCwgOSkgKiBkdCAqIDMuMDsgfVxyXG4gIG1lLmdvID0gZGFtcChtZS5nbywgbWUudiA+IDAuMzUgPyAxIDogMCwgOSwgZHQpOyBjb25zdCBweCA9IHBbMF0sIHB6ID0gcFsyXSwgZmlnID0gMC43NCwgZGlwID0gdXAocHopICogKG9wZW4gPCAxID8gYmFja091dChjbGFtcCgob3BlbiAtIDAuNjIpIC8gMC4zKSkgOiAxKSwgc2NyID0gcHJvamVjdChFLnZwLCBweCwgcFsxXSArIDEsIHB6LCBjdywgY2gpO1xyXG4gIGNvbnN0IGFpbSA9IHB0ci5vbiAmJiBzZWVuIDwgMjAgPyBbY2xhbXAoKHR4IC0gY3ggLSBzY3JbMF0pIC8gKHZ3ICogMC4yKSwgLTEsIDEpLCBjbGFtcCgoc2NyWzFdIC0gdHkpIC8gKGNoICogMC4zKSwgLTEsIDEpXSA6IFstMC41LCAwLjFdOyBsb29rID0gW2RhbXAobG9va1swXSwgYWltWzBdLCA3LCBkdCksIGRhbXAobG9va1sxXSwgYWltWzFdLCA3LCBkdCldO1xyXG4gIG1lLnlhdyA9IHR1cm4obWUueWF3LCBtZS5nbyA+IDAuNSA/IGhlYWQgOiBWLnlhdyArIDAuMSArIGxvb2tbMF0gKiAwLjU1LCBtZS5nbyA+IDAuNSA/IDEyIDogNiwgZHQpOyBtZS55ID0gTWF0aC5hYnMocFsxXSAtIG1lLnkpID4gMyA/IHBbMV0gOiBkYW1wKG1lLnksIHBbMV0sIDIyLCBkdCk7XHJcbiAgY29uc3QgUjAgPSBzdC5yZWFjdCAmJiBUMCA8IHN0LnJlYWN0LnVudGlsID8gc3QucmVhY3QgOiBudWxsLCByayA9IFIwID8gc21vb3RoKDAsIDAuMTYsIFQwIC0gUjAuYXQpICogKDEgLSBzbW9vdGgoLTAuMywgMCwgVDAgLSBSMC51bnRpbCkpIDogMDsgbGV0IHBvc2UgPSBzdHJpZGUoYmxlbmQoJ3N0YW5kJywgJ3N0YW5kJywgMCksIG1lLnN0ZXAsIG1lLmdvKSwgaG9wID0gbWUuZ28gKiBNYXRoLmFicyhNYXRoLnNpbihtZS5zdGVwKSkgKiAwLjA3O1xyXG4gIGlmIChuZWFyID09PSAxICYmIHJlc3QgJiYgIXN0LnBhdXNlZCkgeyBsZXQgaiA9IDA7IGZvciAobGV0IGkgPSAwOyBpIDwgMzsgaSsrKSB7IGNvbnN0IGIgPSAoKFQwICsgaSAqIDEuMDMpICUgMy4xKSAvIDEuMTU7IGlmIChUMCAtIChTLmRvd25baV0gPz8gLTk5KSA+IDkgJiYgYiA+IDAuNSAmJiBiIDwgMSkgaiA9IE1hdGgubWF4KGosIE1hdGguc2luKChiIC0gMC41KSAqIDIgKiBNYXRoLlBJKSk7IH0gaG9wICs9IGogKiAwLjc1OyBwb3NlID0gYmxlbmQocG9zZSwgJ2NoZWVyJywgaiAqIDAuOCk7IH1cclxuICBpZiAocmspIHBvc2UgPSBibGVuZChwb3NlLCBSMC5wb3NlLCByayk7IG1lLmhvcCA9IGhvcDtcclxuICBpZiAoZGlwID4gMC4wMykgeyBzaGFkZShweCwgbWUueSAqIHVwKHB6KSwgcHosIDAuNSwgMC41ICogKDEgLSBNYXRoLm1pbigwLjYsIGhvcCkpKTsgYXJ5YW4oRSwgeyB4OiBweCwgeTogbWUueSAqIHVwKHB6KSArIDAuODEgKiBkaXAgKyBob3AsIHo6IHB6LCB5YXc6IG1lLnlhdywgcG9zZSwgdDogc3QucGF1c2VkICYmICFhd2FrZSA/IDEgOiBUMCwgbG9vaywgczogZmlnICogTWF0aC5tYXgoMC4wNSwgZGlwKSwgcGFjazogbmVhciA+PSA3IHx8IG5lYXIgPT09IDAgJiYgcyA8IDAuNDUsIHN0aWxsOiBzdC5wYXVzZWQgJiYgIWF3YWtlIH0pOyB9XHJcblxyXG4gIC8vIHRoZSByb2JvdDogZmluaXNoZWQgYXQgYmFzZSBjYW1wLCB0YWtlbiBhcGFydCBvbiB0aGUgd2F5IGJhY2sgdG8gMjAyMiwgcmVidWlsdCBvbmUgbGVzc29uIGF0IGEgdGltZVxyXG4gIGNvbnN0IGYwID0gcyA8IDEgPyBzIDogMSwgcGFzc2VkID0gcyA+IG5lYXIgKyAwLjEyLCBnb3QgPSBsZWFybmVkLmhhcyhuZWFyKSB8fCBwYXNzZWQ7IGlmIChuZWFyID4gMCAmJiByZXN0ICYmICFsZWFybmVkLmhhcyhuZWFyKSAmJiAoc3RheSA+IDEuNSB8fCBzdC5wYXVzZWQpKSB7IGxlYXJuZWQuc2V0KG5lYXIsIFQwKTsgYm90LmJvcm4gPSBUMDsgaWYgKCFzdC5wYXVzZWQpIHBva2UoKTsgfVxyXG4gIGNvbnN0IG4gPSBuZWFyID09PSAwID8gTWF0aC5yb3VuZChtaXgoMTIsIDAsIHNtb290aCgwLjA4LCAwLjUsIGYwKSkpIDogZ290ID8gTWF0aC5taW4oMTIsIG5lYXIpIDogbmVhciAtIDEsIGxpZXMgPSBuZWFyIDw9IDEgJiYgbiA8IDEgJiYgcyA+IDAuMywgb2ZmID0gQk9UW2lkXTtcclxuICB7IGxldCBieCwgYno7IGlmIChlZGdlKSB7IGNvbnN0IGkgPSBNYXRoLm1heCgwLCBwZW4ubWUgLSA0LjIpLCBrID0gTWF0aC5mbG9vcihpKSwgYSA9IFMubGluZVtrXSwgYiA9IFMubGluZVtNYXRoLm1pbihTLmxpbmUubGVuZ3RoIC0gMSwgayArIDEpXTsgYnggPSBtaXgoYVswXSwgYlswXSwgaSAtIGspOyBieiA9IG1peChhWzFdLCBiWzFdLCBpIC0gaykgKyBhdChMQVNUKTsgaWYgKHBlbi5tZSA8IDEpIHsgYnggPSBweCArIG9mZlswXTsgYnogPSBweiArIG9mZlsxXTsgfSB9IGVsc2UgaWYgKGxpZXMpIHsgYnggPSB3YWxrKEwgKyBTVEFORC5iZWFjaClbMF0gKyBvZmZbMF07IGJ6ID0gLShMICsgU1RBTkQuYmVhY2gpICsgb2ZmWzFdOyB9IGVsc2UgeyBjb25zdCBiID0gd2FsayhzdC5nIC0gMS4yNSksIGsgPSBtZS5nbzsgYnggPSBtaXgocHggKyBvZmZbMF0sIGJbMF0gLSAwLjE1LCBrKTsgYnogPSBtaXgocHogKyBvZmZbMV0sIGJbMl0sIGspOyB9XHJcbiAgICBjb25zdCBmYXIgPSBNYXRoLmh5cG90KGJ4IC0gYm90LngsIGJ6IC0gYm90LnopID4gNzsgY29uc3Qgb3ggPSBib3QueCwgb3ogPSBib3QuejsgYm90LnggPSBmYXIgfHwgc3QucGF1c2VkID8gYnggOiBkYW1wKGJvdC54LCBieCwgOSwgZHQpOyBib3QueiA9IGZhciB8fCBzdC5wYXVzZWQgPyBieiA6IGRhbXAoYm90LnosIGJ6LCA5LCBkdCk7IGNvbnN0IHYgPSBmYXIgPyAwIDogTWF0aC5oeXBvdChib3QueCAtIG94LCBib3QueiAtIG96KSAvIGR0OyBib3QuayA9IGRhbXAoYm90LmssIHYgPiAwLjQgPyAxIDogMCwgOSwgZHQpOyBib3Quc3RlcCArPSBNYXRoLm1pbih2LCA5KSAqIGR0ICogNC4yO1xyXG4gICAgY29uc3QgYmkgPSBjbGFtcChNYXRoLmZsb29yKC1ib3QueiAvIEwpLCAwLCBMQVNUKSwgaHkgPSBNYXRoLm1heChoZWlnaHRBdChiaSwgYm90LngsIGJvdC56IC0gYXQoYmkpKSwgTWF0aC5hYnMoYm90LnogLSBweikgPCAxLjYgJiYgKGlkID09PSAnY2FueW9uJykgPyBwWzFdIDogMCk7IGJvdC55ID0gTWF0aC5hYnMoaHkgLSBib3QueSkgPiAzID8gaHkgOiBkYW1wKGJvdC55LCBoeSwgMTYsIGR0KTsgYm90LnlhdyA9IHR1cm4oYm90LnlhdywgYm90LmsgPiAwLjUgPyBNYXRoLmF0YW4yKGJvdC54IC0gb3gsIGJvdC56IC0gb3opIDogVi55YXcgLSAwLjE1ICsgKG4gPj0gMyA/IGxvb2tbMF0gKiAwLjM1IDogMCksIDgsIGR0KTtcclxuICAgIGNvbnN0IHBvcCA9IFQwIC0gYm90LmJvcm4sIGp1bXAgPSBwb3AgPCAwLjcgPyBNYXRoLnNpbihjbGFtcChwb3AgLyAwLjcpICogTWF0aC5QSSkgKiAwLjU1IDogMCwgdSA9IHVwKGJvdC56KSAqIChvcGVuIDwgMSA/IGJhY2tPdXQoY2xhbXAoKG9wZW4gLSAwLjc0KSAvIDAuMjQpKSA6IDEpLCBkYXkgPSBDSEFQVEVSU1tuZWFyXS5pZCwgcGFpbnQgPSBuZWFyID49IDUgJiYgbiA+PSA1ID8gaGV4TGluKFBBSU5UW2RheV0pIDogVkVSTUlMSU9OOyBib3QucGFpbnQgPSAoYm90LnBhaW50ID8/IHBhaW50KS5tYXAoKGMsIGkpID0+IChzdC5wYXVzZWQgPyBwYWludFtpXSA6IGRhbXAoYywgcGFpbnRbaV0sIDUsIGR0KSkpO1xyXG4gICAgaWYgKHUgPiAwLjAzKSB7IHNoYWRlKGJvdC54LCBib3QueSAqIHVwKGJvdC56KSwgYm90LnosIDAuNDYsIDAuNSk7IHJvYm90KEUsIHsgeDogYm90LngsIHk6IGJvdC55ICogdXAoYm90LnopICsganVtcCwgejogYm90LnosIHlhdzogYm90LnlhdywgczogMC45ICogdSAqIChwb3AgPCAwLjUgPyAxICsgMC4xOCAqIE1hdGguc2luKChwb3AgLyAwLjUpICogTWF0aC5QSSkgOiAxKSwgdDogVDAsIG4sIGs6IGJvdC5rLCBzdGVwOiBib3Quc3RlcCwgbG9vazogbiA+PSAzID8gZG90TG9vayhkdCkgOiBbMC4xLCAwXSwgcGFpbnQ6IGJvdC5wYWludCwgdGFsazogVDAgLSBTLnNheUF0IDwgMi40ID8gMSA6IDAsIGFybXM6IHJrICYmIG4gPj0gOCA/IFtbLTAuNSwgMC40NSwgMC4zXSwgWzAuNSwgMC40NSwgMC4zXV0gOiBuZWFyID09PSAwICYmIHJlc3QgPyBbWy0wLjU2LCAtMC4yNCwgMC4xNF0sIFswLjYyLCAwLjQyICsgTWF0aC5zaW4oVDAgKiA2KSAqIDAuMDgsIDAuMl1dIDogdW5kZWZpbmVkIH0pOyB9XHJcbiAgICBpZiAocG9wID4gMCAmJiBwb3AgPCAwLjkpIEUuZ2xvdyh0cnMoYm90LngsIGJvdC55ICogdXAoYm90LnopICsgMC4wNSwgYm90LnosIC1NYXRoLlBJIC8gMiwgMCwgMCwgMC40ICsgcG9wICogMS44LCAwLjQgKyBwb3AgKiAxLjgsIDEpLCBbMSwgMC43OCwgMC4yNV0sIDAsIDIsIDAuNzIsIDAuMiwgMC45ICogKDEgLSBwb3AgLyAwLjkpKTsgfVxyXG4gIEUuZmx1c2goaWQpO1xyXG5cclxuICAvLyBsaWZlIGluIHRoZSBwYW5lbHMgYXJvdW5kIGhpbVxyXG4gIFMudGFncy5sZW5ndGggPSAwOyBmb3IgKGxldCBpID0gTWF0aC5tYXgoMCwgbmVhciAtIDEpOyBpIDw9IE1hdGgubWluKExBU1QsIG5lYXIgKyAxKTsgaSsrKSB7IGNvbnN0IGMgPSBpZE9mKGkpOyBpZiAoIUUucm9vbXNbY10gfHwgIUxJRkVbY10gfHwgYXQoaSkgPCBybC56IHx8IE1hdGguYWJzKGkgLSBzKSA+IDAuOSkgY29udGludWU7IGNvbnN0IEsgPSBwYWludGVyKEUsIFIpOyBLLnNldChpKTsgTElGRVtjXShLLCB7IEUsIHQ6IFQwLCBtYWluOiBpID09PSBuZWFyICYmIHJlc3QgJiYgb3BlbiA+IDEsIHN0YXksIGhpbTogW3B4LCBtZS55LCBweiAtIGF0KGkpXSwgaG9wLCBzcG90czogRS5yb29tc1tjXS5oLnNwb3RzLCB5OiAoeCwgeikgPT4gaGVpZ2h0QXQoaSwgeCwgeiksIHdhbGs6ICh3KSA9PiB7IGNvbnN0IHEgPSB3YWxrKGkgKiBMICsgdyk7IHJldHVybiBbcVswXSwgcVsxXSwgLXddOyB9LCBkb3Q6IGMgPT09ICdoYW5kcycgJiYgaSA9PT0gbmVhciA/IHBvaW50ZXIoaSwgZHQpIDogbnVsbCB9LCBFKTsgRS5mbHVzaChjKTsgfVxyXG4gIGlmIChuZWFyID09PSBMQVNUICYmIHJlc3QpIHNrZXRjaChkdCwgc3RheSk7IGlmIChuZWFyID4gMCAmJiBUMCAtIGJvdC5ib3JuIDwgMy40ICYmIGxlYXJuZWQuZ2V0KG5lYXIpID09PSBib3QuYm9ybiAmJiBHQUlOW25lYXJdKSBTLnRhZ3MucHVzaCh7IHA6IFtib3QueCwgYm90LnkgKiB1cChib3QueikgKyAxLjc1LCBib3Quel0sIHRleHQ6ICcrICcgKyBHQUlOW25lYXJdLCBraW5kOiAnZ29vZCcgfSk7IGlmIChzID4gMC4yICYmIHMgPCAwLjYyKSBTLnRhZ3MucHVzaCh7IHA6IFtweCwgbWUueSArIDIuMSwgcHpdLCB0ZXh0OiAnQmFjayB0byAyMDIyJyB9KTtcclxuICBFLmZsdXNoRngoKTsgaG92ZXIobm93KTsgbGFiZWxzKG5lYXIsIHVwLCBUMCk7XHJcbiAgLy8gZHJvcCByZXNvbHV0aW9uIGlmIHRoZSBtYWNoaW5lIGNhbm5vdCBrZWVwIHVwIHdpdGggaXRzIG93biBkaXNwbGF5LCBhbmQgdHJ5IGFnYWluIGxhdGVyXHJcbiAgaWYgKG5vdyA8IGJ1c3kgJiYgZHQgPCAwLjA1KSB7IHNsb3cgPSBzbG93ICogMC45NiArIChkdCA+IE1hdGgubWF4KGJlYXQsIDEgLyA2MCkgKiAxLjQgPyAwLjA0IDogMCk7IGZpbmUgPSBzbG93IDwgMC4wOCA/IGZpbmUgKyBkdCA6IDA7IGlmIChzbG93ID4gMC42ICYmIHF1YWxpdHkgPiAwLjUpIHNoYXJwZW4ocXVhbGl0eSAqIDAuOCk7IGVsc2UgaWYgKGZpbmUgPiA4ICYmIHF1YWxpdHkgPCAxICYmIHRyaWVzIDwgMikgeyB0cmllcysrOyBzaGFycGVuKE1hdGgubWluKDEsIHF1YWxpdHkgKiAxLjI1KSk7IH0gfVxyXG59XHJcbmNvbnN0IHNoYWRlID0gKHgsIHksIHosIHIsIGspID0+IEUuZ2xvdyh0cnMoeCArIHIgKiAwLjIyLCB5ICsgMC4wMywgeiwgLU1hdGguUEkgLyAyLCAwLCAwLCByLCByICogMC44LCAxKSwgWzAuMDIsIDAuMDIsIDAuMDddLCAxLCAwLCAwLjEsIDAsIGspO1xyXG4vLyB0aGUgZXllIGdvZXMgYSBzZXZlbnRoIG9mIHRoZSB3YXkgdG8gdGhlIHBvaW50ZXIgZWFjaCBmcmFtZSwgbGlrZSB0aGUgcmVhbCBIb3ZlciBQb2ludGVyXHJcbmNvbnN0IGV5ZUF0ID0gWzAsIDBdOyBmdW5jdGlvbiBkb3RMb29rKGR0KSB7IGNvbnN0IGIgPSBwcm9qZWN0KEUudnAsIGJvdC54LCBib3QueSArIDEsIGJvdC56LCBjdywgY2gpLCBnID0gcHRyLm9uID8gW2NsYW1wKChwdHIueCAtIGN4IC0gYlswXSkgLyAodncgKiAwLjE2KSwgLTEsIDEpLCBjbGFtcCgoYlsxXSAtIHB0ci55KSAvIChjaCAqIDAuMjYpLCAtMSwgMSldIDogW01hdGguc2luKHN0LmNsb2NrICogMC42KSAqIDAuNiwgMC4xXSwgayA9IDEgLSAoNiAvIDcpICoqIChkdCAqIDYwKTsgZXllQXRbMF0gKz0gKGdbMF0gLSBleWVBdFswXSkgKiBrOyBleWVBdFsxXSArPSAoZ1sxXSAtIGV5ZUF0WzFdKSAqIGs7IHJldHVybiBleWVBdDsgfVxyXG5mdW5jdGlvbiBwb2ludGVyKGksIGR0KSB7IGNvbnN0IGcgPSBwdHIub24gJiYgIXB0ci5ibG9ja2VkICYmIHBlcmZvcm1hbmNlLm5vdygpIC8gMTAwMCAtIHB0ci5zZWVuIDwgNiA/IGdyb3VuZChjYW0sIHB0ci54IC0gY3gsIHB0ci55LCBjdywgY2gsIDQgKiBUKSA6IG51bGwsIGEgPSBzdC5jbG9jayAqIDAuODsgZG90Lmh4ID0gZyA/IGNsYW1wKGdbMF0sIC01LCA1KSA6IDAuNiArIE1hdGguc2luKGEpICogMi42OyBkb3QuaHogPSBnID8gY2xhbXAoZ1sxXSAtIGF0KGkpLCAtOS42LCAtMi44KSA6IC02ICsgTWF0aC5zaW4oYSAqIDEuNykgKiAxLjc7IGNvbnN0IGsgPSAxIC0gKDYgLyA3KSAqKiAoZHQgKiA2MCk7IGRvdC54ICs9IChkb3QuaHggLSBkb3QueCkgKiBrOyBkb3QueiArPSAoZG90Lmh6IC0gZG90LnopICogazsgcmV0dXJuIGRvdDsgfVxyXG5cclxuLy8gLS0tLS0tLS0tLSB0aGUgbGFzdCBwYW5lbDogdGhlIHZpc2l0b3IgZHJhd3MgdGhlIG5leHQgcGFydCBvZiB0aGUgbWFwIC0tLS0tLS0tLS1cclxuY29uc3QgU1RBUlQgPSBbMC42LCAtNC45XTsgZXhwb3J0IGNvbnN0IHJ1YiA9ICgpID0+IHsgUy5saW5lID0gW1suLi5TVEFSVCwgc3QuY2xvY2tdXTsgcGVuLm1lID0gMDsgcGVuLnUgPSAwOyBwZW4ub3duID0gdHJ1ZTsgcG9rZSgpOyB9O1xyXG5mdW5jdGlvbiBza2V0Y2goZHQsIHN0YXkpIHtcclxuICBpZiAoIVMubGluZS5sZW5ndGgpIHsgUy5saW5lID0gW1suLi5TVEFSVCwgc3QuY2xvY2tdXTsgcGVuLnUgPSAwOyBwZW4ub3duID0gZmFsc2U7IH0gY29uc3QgZSA9IFMubGluZVtTLmxpbmUubGVuZ3RoIC0gMV07IGxldCB0byA9IG51bGw7IGNvbnN0IGxpdmUgPSBwdHIub24gJiYgIXB0ci5ibG9ja2VkICYmIHBlcmZvcm1hbmNlLm5vdygpIC8gMTAwMCAtIHB0ci5zZWVuIDwgMC41ID8gZ3JvdW5kKGNhbSwgcHRyLnggLSBjeCwgcHRyLnksIGN3LCBjaCwgMCkgOiBudWxsO1xyXG4gIGlmIChsaXZlICYmIE1hdGguYWJzKGxpdmVbMF0pIDwgNiAmJiBsaXZlWzFdIC0gYXQoTEFTVCkgPCAtMi4yICYmIGxpdmVbMV0gLSBhdChMQVNUKSA+IC0xNikgeyB0byA9IFtsaXZlWzBdLCBsaXZlWzFdIC0gYXQoTEFTVCldOyBwZW4ub3duID0gdHJ1ZTsgfSBlbHNlIGlmICghcGVuLm93biAmJiBzdGF5ID4gMC44ICYmIHBlbi51IDwgMSkgeyBwZW4udSA9IE1hdGgubWluKDEsIHBlbi51ICsgZHQgLyA2KTsgdG8gPSBbMC42ICsgNC4yICogTWF0aC5zaW4ocGVuLnUgKiA1LjYpICogKDEgLSBwZW4udSAqIDAuMyksIC00LjkgLSBwZW4udSAqIDYuNl07IH1cclxuICBpZiAoc3QucGF1c2VkKSByZXR1cm47IGlmICh0bykgeyBsZXQgbiA9IDAsIFt4LCB6XSA9IGU7IHdoaWxlIChuKysgPCAzKSB7IGNvbnN0IGQgPSBNYXRoLmh5cG90KHRvWzBdIC0geCwgdG9bMV0gLSB6KTsgaWYgKGQgPCAwLjI2KSBicmVhazsgeCArPSAoKHRvWzBdIC0geCkgLyBkKSAqIDAuMjQ7IHogKz0gKCh0b1sxXSAtIHopIC8gZCkgKiAwLjI0OyBTLmxpbmUucHVzaChbeCwgeiwgc3QuY2xvY2tdKTsgfSB3aGlsZSAoUy5saW5lLmxlbmd0aCA+IDMzMCkgeyBTLmxpbmUuc2hpZnQoKTsgcGVuLm1lID0gTWF0aC5tYXgoMCwgcGVuLm1lIC0gMSk7IH0gcG9rZSgpOyB9XHJcbn1cclxuXHJcbmZ1bmN0aW9uIHNoYXJwZW4ocSkgeyBxdWFsaXR5ID0gcTsgc2xvdyA9IGZpbmUgPSAwOyBkcHIgPSBNYXRoLm1pbihkZXZpY2VQaXhlbFJhdGlvIHx8IDEsIDIpICogcXVhbGl0eTsgRS5zaXplKE1hdGgucm91bmQoY3cgKiBkcHIpLCBNYXRoLnJvdW5kKGNoICogZHByKSk7IH1cclxubGV0IHRpZHkgPSAoKSA9PiB7fTsgZnVuY3Rpb24gYXJyaXZlKGkpIHsgaGVyZSA9IGk7IHRpZHkoKTsgc3QucmVhY3QgPSBudWxsOyBsaW5rcy5mb3JFYWNoKChhLCBrKSA9PiAoayA9PT0gaSA/IGEuc2V0QXR0cmlidXRlKCdhcmlhLWN1cnJlbnQnLCAndHJ1ZScpIDogYS5yZW1vdmVBdHRyaWJ1dGUoJ2FyaWEtY3VycmVudCcpKSk7ICQoJ21ldGFbbmFtZT10aGVtZS1jb2xvcl0nKS5jb250ZW50ID0gQ0hBUFRFUlNbaV0uYmc7IGN2LnN0eWxlLnRvdWNoQWN0aW9uID0gaSA9PT0gTEFTVCA/ICdub25lJyA6ICcnOyBkZW1vcy5lbnRlcihpZE9mKGkpKTsgcG9rZSgpOyB9XHJcblxyXG4vLyAtLS0tLS0tLS0tIHdvcmRzIHBpbm5lZCB0byB0aGluZ3Mgb24gdGhlIG1hcCAtLS0tLS0tLS0tXHJcbmNvbnN0IHRhZ3MgPSAkKCcjdGFncycpLCBidWJibGUgPSAkKCcjYnViYmxlJyksIHBvb2wgPSBbXTtcclxuZnVuY3Rpb24gbGFiZWxzKG5lYXIsIHVwLCBUMCkge1xyXG4gIGNvbnN0IHB4ID0gY2ggLyB2aWV3LnNwYW4sIGtlcHQgPSBbXSwgcGlucyA9IHB4ID4gMzQgPyBTLnRhZ3MgOiBTLnRhZ3MuZmlsdGVyKChwKSA9PiBwLmtpbmQgfHwgIWtlcHQucHVzaChwKSB8fCBrZXB0Lmxlbmd0aCA8IDMpOyAvLyBzbWFsbCBzY3JlZW5zOiB0aGUgbGFiZWwgdGhhdCBtYXR0ZXJzIGFuZCB0d28gbW9yZVxyXG4gIHBpbnMuZm9yRWFjaCgocCwgaSkgPT4geyBjb25zdCBlbCA9IChwb29sW2ldID8/PSB0YWdzLmFwcGVuZENoaWxkKGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKSkpLCBxID0gcHJvamVjdChFLnZwLCAuLi5wLnAsIGN3LCBjaCksIHcgPSBlbC5vZmZzZXRXaWR0aCAvIDIgKyA2LCB4ID0gY2xhbXAocVswXSArIGN4LCBjeCArIHcsIGN4ICsgY3cgLSB3KTsgaWYgKGVsLnRleHRDb250ZW50ICE9PSBwLnRleHQpIGVsLnRleHRDb250ZW50ID0gcC50ZXh0OyBpZiAoZWwuY2xhc3NOYW1lICE9PSBwLmtpbmQpIGVsLmNsYXNzTmFtZSA9IHAua2luZCA/PyAnJzsgZWwuaGlkZGVuID0gcVsxXSA8IDAgfHwgcVsxXSA+IGNoOyBlbC5zdHlsZS50cmFuc2Zvcm0gPSBgdHJhbnNsYXRlKCR7eC50b0ZpeGVkKDEpfXB4LCAke3FbMV0udG9GaXhlZCgxKX1weCkgdHJhbnNsYXRlKC01MCUsIC0xMDAlKWA7IH0pO1xyXG4gIGZvciAobGV0IGkgPSBwaW5zLmxlbmd0aDsgaSA8IHBvb2wubGVuZ3RoOyBpKyspIHBvb2xbaV0uaGlkZGVuID0gdHJ1ZTtcclxuICBjb25zdCBhID0gVDAgLSBTLnNheUF0LCBvbiA9IFMuc2F5ICYmIGEgPiAwICYmIGEgPCAoUy5zYXlGb3IgPz8gNikgJiYgb3BlbiA+IDE7IGlmIChidWJibGUuaGlkZGVuID09PSAhIW9uKSBidWJibGUuaGlkZGVuID0gIW9uOyBpZiAob24pIHsgaWYgKGJ1YmJsZS50ZXh0Q29udGVudCAhPT0gUy5zYXkpIGJ1YmJsZS50ZXh0Q29udGVudCA9IFMuc2F5OyBjb25zdCBxID0gcHJvamVjdChFLnZwLCBib3QueCwgYm90LnkgKiB1cChib3QueikgKyAxLjU1LCBib3QueiwgY3csIGNoKSwgayA9IHN0LnBhdXNlZCA/IDEgOiBiYWNrT3V0KGNsYW1wKGEgLyAwLjMpKSwgdyA9IGJ1YmJsZS5vZmZzZXRXaWR0aDsgY29uc3QgbGVmdCA9IEJPVFtpZE9mKG5lYXIpXVswXSA8IDA7IGJ1YmJsZS5jbGFzc0xpc3QudG9nZ2xlKCdsZWZ0JywgbGVmdCk7IGJ1YmJsZS5zdHlsZS50cmFuc2Zvcm0gPSBgdHJhbnNsYXRlKCR7Y2xhbXAobGVmdCA/IHFbMF0gKyBjeCAtIHcgKyAzNCA6IHFbMF0gKyBjeCAtIDMyLCBjeCArIDgsIGN4ICsgY3cgLSB3IC0gOCkudG9GaXhlZCgxKX1weCwgJHtNYXRoLm1heChxWzFdIC0gMTAsIGJ1YmJsZS5vZmZzZXRIZWlnaHQgKyA2MikudG9GaXhlZCgxKX1weCkgdHJhbnNsYXRlWSgtMTAwJSkgc2NhbGUoJHtrLnRvRml4ZWQoMyl9KWA7IGJ1YmJsZS5zdHlsZS50cmFuc2Zvcm1PcmlnaW4gPSBsZWZ0ID8gJ2NhbGMoMTAwJSAtIDI4cHgpIDEwMCUnIDogJzI4cHggMTAwJSc7IH1cclxufVxyXG5cclxuLy8gLS0tLS0tLS0tLSB0aGluZ3MgeW91IGNhbiBwcmVzcyBvbiB0aGUgbWFwIGl0c2VsZiAtLS0tLS0tLS0tXHJcbmNvbnN0IHRpcCA9ICQoJyN0aXAnKTsgbGV0IHNwb3RzID0gW107XHJcbmZ1bmN0aW9uIGhvdmVyKG5vdykge1xyXG4gIGxldCBiZXN0ID0gbnVsbDsgaWYgKHB0ci5vbiAmJiAhcHRyLmJsb2NrZWQgJiYgbm93IC8gMTAwMCAtIHB0ci5zZWVuIDwgOCkgeyBjb25zdCBuZWFyID0gTWF0aC5yb3VuZChzdC5zKTsgaWYgKE1hdGguYWJzKHN0LnMgLSBuZWFyKSA8IDAuMDUpIHsgbGV0IGQgPSAxOyBmb3IgKGNvbnN0IGggb2Ygc3BvdHMpIHsgaWYgKGlkT2YobmVhcikgIT09IGguYXQpIGNvbnRpbnVlOyBjb25zdCB3ID0gdHlwZW9mIGgucCA9PT0gJ2Z1bmN0aW9uJyA/IGgucCgpIDogaC5wOyBpZiAoIXcpIGNvbnRpbnVlOyBjb25zdCBwID0gcHJvamVjdChFLnZwLCB3WzBdLCB3WzFdLCB3WzJdICsgYXQobmVhciksIGN3LCBjaCksIGsgPSBNYXRoLmh5cG90KHBbMF0gKyBjeCAtIHB0ci54LCBwWzFdIC0gcHRyLnkpIC8gKChoLnIgKiBjaCkgLyB2aWV3LnNwYW4pOyBpZiAoayA8IGQpIHsgZCA9IGs7IGJlc3QgPSB7IC4uLmgsIHN4OiBwWzBdICsgY3gsIHN5OiBwWzFdIH07IH0gfSB9IH1cclxuICBpZiAoYmVzdD8ua2V5ICE9PSBzdC5ob3Q/LmtleSkgeyBzdC5ob3Q/Lm92ZXI/LihmYWxzZSk7IGJlc3Q/Lm92ZXI/Lih0cnVlKTsgcm9vdC5zdHlsZS5jdXJzb3IgPSBiZXN0Py5ydW4gPyAncG9pbnRlcicgOiAnJzsgfSBzdC5ob3QgPSBiZXN0O1xyXG4gIGNvbnN0IHRhZyA9IGJlc3Q/LnRpcCA/IGJlc3QgOiBudWxsOyBpZiAodGFnICYmIHRpcC50ZXh0Q29udGVudCAhPT0gdGFnLnRpcCkgdGlwLnRleHRDb250ZW50ID0gdGFnLnRpcDsgaWYgKHRpcC5jbGFzc0xpc3QuY29udGFpbnMoJ29uJykgIT09ICEhdGFnKSB0aXAuY2xhc3NMaXN0LnRvZ2dsZSgnb24nLCAhIXRhZyk7XHJcbiAgaWYgKHRhZykgdGlwLnN0eWxlLnRyYW5zZm9ybSA9IGB0cmFuc2xhdGUoJHtNYXRoLnJvdW5kKGNsYW1wKHRhZy5zeCwgY3ggKyA5MCwgY3ggKyBjdyAtIDkwKSl9cHgsICR7TWF0aC5yb3VuZCh0YWcuc3kgLSAodGFnLnIgKiBjaCkgLyB2aWV3LnNwYW4pfXB4KSB0cmFuc2xhdGUoLTUwJSwgLTExMCUpYDtcclxufVxyXG5jb25zdCBPRkYgPSAnLnBhbmVsLCAuYmFyLCAudHJhaWwsIGZvb3RlcicsIG1vdmUgPSAoZSkgPT4geyBwdHIueCA9IGUuY2xpZW50WDsgcHRyLnkgPSBlLmNsaWVudFk7IGlmICghcHRyLm9uKSB7IHR4ID0gcHRyLng7IHR5ID0gcHRyLnk7IH0gcHRyLm9uID0gdHJ1ZTsgcHRyLnNlZW4gPSBwZXJmb3JtYW5jZS5ub3coKSAvIDEwMDA7IHB0ci5ibG9ja2VkID0gISFlLnRhcmdldC5jbG9zZXN0Py4oT0ZGKTsgcG9rZSgpOyB9O1xyXG5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybW92ZScsIChlKSA9PiB7IGlmIChlLnBvaW50ZXJUeXBlICE9PSAndG91Y2gnKSBtb3ZlKGUpOyBlbHNlIGlmIChoZXJlID09PSBMQVNUICYmIGUudGFyZ2V0ID09PSBjdikgeyBtb3ZlKGUpOyBwdHIuYmxvY2tlZCA9IGZhbHNlOyB9IH0sIHsgcGFzc2l2ZTogdHJ1ZSB9KTsgYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcnVwJywgKGUpID0+IHsgaWYgKGUucG9pbnRlclR5cGUgPT09ICd0b3VjaCcpIHB0ci5vbiA9IGZhbHNlOyB9KTtcclxucm9vdC5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybGVhdmUnLCAoKSA9PiB7IHB0ci5vbiA9IGZhbHNlOyBkaXJ0eSA9IHRydWU7IH0pO1xyXG5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChlKSA9PiB7IGlmICghRSB8fCBlLnRhcmdldC5jbG9zZXN0KCcucGFuZWwsIC5iYXIsIC50cmFpbCwgZm9vdGVyLCBhLCBidXR0b24sIGlucHV0LCB0ZXh0YXJlYScpKSByZXR1cm47IGlmIChlLnBvaW50ZXJUeXBlID09PSAndG91Y2gnIHx8ICFwdHIub24pIHsgcHRyLnggPSBlLmNsaWVudFg7IHB0ci55ID0gZS5jbGllbnRZOyBjb25zdCBvbiA9IHB0ci5vbiwgc2VlbiA9IHB0ci5zZWVuOyBwdHIub24gPSB0cnVlOyBwdHIuYmxvY2tlZCA9IGZhbHNlOyBwdHIuc2VlbiA9IHBlcmZvcm1hbmNlLm5vdygpIC8gMTAwMDsgaG92ZXIocGVyZm9ybWFuY2Uubm93KCkpOyBwdHIub24gPSBvbjsgcHRyLnNlZW4gPSBzZWVuOyB9IHN0LmhvdD8ucnVuPy4oKTsgcG9rZSgpOyB9KTtcclxuXHJcbi8vIGEgYm94IHRoYXQgZ2V0cyB0aGUgZm9jdXMgaXMgc2hvd24gd2hvbGUsIGFsc28gaW4gYSBwYW5lbCBsb25nZXIgdGhhbiB0aGUgc2NyZWVuXHJcbmRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ2ZvY3VzaW4nLCAoZSkgPT4geyBpZiAoIUUgfHwgIWUudGFyZ2V0LmNsb3Nlc3Q/LignLnBhbmVsJykgfHwgZS50YXJnZXQuY2xhc3NMaXN0LmNvbnRhaW5zKCdwYW5lbCcpKSByZXR1cm47IHNldFRpbWVvdXQoKCkgPT4geyBjb25zdCBsb3cgPSBlLnRhcmdldC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKS5ib3R0b20gLSBpbm5lckhlaWdodCArIDE0OyBpZiAobG93ID4gMCkgc2Nyb2xsQnkoeyB0b3A6IGxvdywgYmVoYXZpb3I6ICdpbnN0YW50JyB9KTsgfSwgODApOyB9KTtcclxuXHJcbi8vIC0tLS0tLS0tLS0gY29udHJvbHMgLS0tLS0tLS0tLVxyXG5jb25zdCBwYXVzZSA9ICQoJyNwYXVzZScpLCBmaWxtcyA9ICQkKCcuZmlsbSB2aWRlbycpLCBpblZpZXcgPSBuZXcgU2V0KCksIHJvbGxfID0gKCkgPT4gZmlsbXMuZm9yRWFjaCgodikgPT4geyBpZiAoaW5WaWV3Lmhhcyh2KSAmJiAhc3QucGF1c2VkICYmICFzdC5hd2F5ICYmICFkb2N1bWVudC5oaWRkZW4pIHYucGxheT8uKCkuY2F0Y2goKCkgPT4ge30pOyBlbHNlIGlmICghdi5wYXVzZS5oZWxkKSB2LnBhdXNlKCk7IH0pO1xyXG5jb25zdCBzZXRQYXVzZWQgPSAocCkgPT4geyBzdC5wYXVzZWQgPSBwOyBwYXVzZS5kYXRhc2V0LnBhdXNlZCA9IHA7IHBhdXNlLnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsIHAgPyAnUGxheSBtb3Rpb24nIDogJ1BhdXNlIG1vdGlvbicpOyAkKCdzcGFuJywgcGF1c2UpLnRleHRDb250ZW50ID0gcCA/ICdQbGF5JyA6ICdQYXVzZSc7IGZpbG1zLmZvckVhY2goKHYpID0+IHsgdi5jb250cm9scyA9IHA7IH0pOyByb2xsXygpOyBkaXJ0eSA9IHRydWU7IH07XHJcbnBhdXNlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gc2V0UGF1c2VkKCFzdC5wYXVzZWQpKTsgY2FsbS5hZGRFdmVudExpc3RlbmVyKCdjaGFuZ2UnLCAoKSA9PiBzZXRQYXVzZWQoY2FsbS5tYXRjaGVzKSk7XHJcbmlmICgnSW50ZXJzZWN0aW9uT2JzZXJ2ZXInIGluIHdpbmRvdykgeyBjb25zdCBpbyA9IG5ldyBJbnRlcnNlY3Rpb25PYnNlcnZlcigoZXMpID0+IHsgZXMuZm9yRWFjaCgoZSkgPT4gKGUuaXNJbnRlcnNlY3RpbmcgPyBpblZpZXcuYWRkKGUudGFyZ2V0KSA6IGluVmlldy5kZWxldGUoZS50YXJnZXQpKSk7IHJvbGxfKCk7IH0sIHsgdGhyZXNob2xkOiAwLjM1IH0pOyBmaWxtcy5mb3JFYWNoKCh2KSA9PiBpby5vYnNlcnZlKHYpKTsgfSBkb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCd2aXNpYmlsaXR5Y2hhbmdlJywgcm9sbF8pO1xyXG4kJCgnLmZpbG0gLmJpZycpLmZvckVhY2goKGIpID0+IGIuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7IGNvbnN0IHYgPSAkKCd2aWRlbycsIGIuY2xvc2VzdCgnLmZpbG0nKSk7ICh2LnJlcXVlc3RGdWxsc2NyZWVuID8/IHYud2Via2l0RW50ZXJGdWxsc2NyZWVuKT8uY2FsbCh2KT8uY2F0Y2g/LigoKSA9PiB7fSk7IHYucGxheSgpLmNhdGNoKCgpID0+IHt9KTsgfSkpOyBmaWxtcy5mb3JFYWNoKCh2KSA9PiB2LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gKHYucGF1c2VkID8gdi5wbGF5KCkgOiB2LnBhdXNlKCkpKSk7XHJcbnNldFBhdXNlZChzdC5wYXVzZWQpO1xyXG5jb25zdCB0cmFpbCA9ICQoJyN0cmFpbCcpLCBtZW51ID0gJCgnLmNoYXB0ZXJzJyksIG9wZW5NYXAgPSAobykgPT4geyB0cmFpbC5jbGFzc0xpc3QudG9nZ2xlKCdvcGVuJywgbyk7IG1lbnUuc2V0QXR0cmlidXRlKCdhcmlhLWV4cGFuZGVkJywgbyk7IH07XHJcbm1lbnUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiBvcGVuTWFwKCF0cmFpbC5jbGFzc0xpc3QuY29udGFpbnMoJ29wZW4nKSkpOyB0cmFpbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChlKSA9PiB7IGlmIChlLnRhcmdldC5jbG9zZXN0KCdhJykpIHsgb3Blbk1hcChmYWxzZSk7IGRvY3VtZW50LmFjdGl2ZUVsZW1lbnQ/LmJsdXI/LigpOyB9IH0pOyBhZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgKGUpID0+IHsgaWYgKGUua2V5ID09PSAnRXNjYXBlJyAmJiB0cmFpbC5jbGFzc0xpc3QuY29udGFpbnMoJ29wZW4nKSkgeyBvcGVuTWFwKGZhbHNlKTsgbWVudS5mb2N1cygpOyB9IH0pO1xyXG5cclxuLy8gLS0tLS0tLS0tLSBkZW1vcyAtLS0tLS0tLS0tXHJcbmNvbnN0IHNheSA9ICh0ZXh0LCBzZWMgPSA2KSA9PiB7IFMuc2F5ID0gdGV4dDsgUy5zYXlBdCA9IHN0LmNsb2NrOyBTLnNheUZvciA9IHNlYzsgfSwgZGVtb3MgPSBpbml0RGVtb3MoeyBzdCwgUywgc2F5LCBydWIsIHJvb206IChpZCkgPT4gRT8ucm9vbXNbaWRdPy5oLCBoZWlnaHQ6IChpZCwgeCwgeikgPT4gaGVpZ2h0QXQoQ0hBUFRFUlMuZmluZEluZGV4KChjKSA9PiBjLmlkID09PSBpZCksIHgsIHopLCB1cmw6IChmKSA9PiBmICsgKFZFUlNJT04gPyAnP3Y9JyArIFZFUlNJT04gOiAnJyksIHdha2U6IChzZWMpID0+IHsgc3Qud2FrZSA9IHBlcmZvcm1hbmNlLm5vdygpICsgc2VjICogMTAwMDsgcG9rZSgpOyB9LCBhY3Q6IChwb3NlLCBzZWMpID0+IHsgc3QucmVhY3QgPSB7IHBvc2UsIGF0OiBzdC5jbG9jaywgdW50aWw6IHN0LmNsb2NrICsgc2VjIH07IH0gfSk7IHNwb3RzID0gZGVtb3Muc3BvdHM7XHJcblxyXG5pbml0R2FtZSh7IHVybDogKGYpID0+IGYgKyAoVkVSU0lPTiA/ICc/dj0nICsgVkVSU0lPTiA6ICcnKSwgYnVzeTogKG9uKSA9PiB7IHN0LmF3YXkgPSBvbjsgcm9sbF8oKTsgcG9rZSgpOyB9LCBvdmVyOiAoKSA9PiBzYXkoJ1Rob3NlIHdlcmUgbXkgY291c2lucy4nLCA2KSB9KTtcclxuXHJcbi8vIC0tLS0tLS0tLS0gcmVtZW1iZXIgdGhlIHBsYWNlLCBzbyByZWxvYWQgYW5kIEJhY2sgcmV0dXJuIHRvIHRoZSBzYW1lIHN0ZXAgLS0tLS0tLS0tLVxyXG5pZiAoJ3Njcm9sbFJlc3RvcmF0aW9uJyBpbiBoaXN0b3J5KSBoaXN0b3J5LnNjcm9sbFJlc3RvcmF0aW9uID0gJ21hbnVhbCc7XHJcbmNvbnN0IG1hcmsgPSAoKSA9PiB7IGNvbnN0IFAgPSBFICYmIHN0b3BzLmxlbmd0aCA/IGxvY2F0ZShzY3JvbGxZKSA6IHsgaTogcmVhZGluZygpLCBxOiAwLjIsIGY6IDAgfTsgdHJ5IHsgaGlzdG9yeS5yZXBsYWNlU3RhdGUoeyAuLi5oaXN0b3J5LnN0YXRlLCBhdDogW1AuaSwgUC5xLCBQLmZdIH0sICcnKTsgfSBjYXRjaCB7IC8qIHByaXZhdGUgbW9kZXMgKi8gfSB9O1xyXG4vLyBsaW5rcyBnbGlkZSBvbmx5IG9uY2UgdGhlIHBhZ2UgaGFzIHNldHRsZWQ6IGEgYnJvd3NlciBzdGlsbCBnbGlkaW5nIHRvICNjaGFwdGVyIHdvdWxkIGNhcnJ5IG9uIHBhc3Qgb3VyIG93biBqdW1wXHJcbmNvbnN0IGdsaWRlID0gKCkgPT4geyBpZiAoZG9jdW1lbnQucmVhZHlTdGF0ZSA9PT0gJ2NvbXBsZXRlJykgc2V0VGltZW91dCgoKSA9PiByb290LmNsYXNzTGlzdC5hZGQoJ2dsaWRlJyksIDYwKTsgZWxzZSBhZGRFdmVudExpc3RlbmVyKCdsb2FkJywgZ2xpZGUsIHsgb25jZTogdHJ1ZSB9KTsgfTtcclxuY29uc3QgZ28gPSAodG8pID0+IHsgaWYgKHRvICYmIEUpIHNjcm9sbFRvKHsgdG9wOiBwbGFjZSh0byksIGJlaGF2aW9yOiAnaW5zdGFudCcgfSk7IGVsc2UgKHRvID8gc2Vjc1t0b1swXV0gOiBhbmNob3IoKSk/LnNjcm9sbEludG9WaWV3KHsgYmVoYXZpb3I6ICdpbnN0YW50JyB9KTsgfTtcclxuLy8gb24gdGhlIG1hcCBhIGxpbmsgbGFuZHMgd2hlcmUgdGhlIGNoYXB0ZXIgaGFzIHNldHRsZWQsIG5vdCBhdCB0aGUgdG9wIG9mIGl0cyBzZWN0aW9uXHJcbmRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKGUpID0+IHsgY29uc3QgYSA9IGUudGFyZ2V0LmNsb3Nlc3Q/LignYVtocmVmXj1cIiNcIl0nKTsgaWYgKCFhKSByZXR1cm47IG1hcmsoKTsgY29uc3QgaSA9IHNlY3MuZmluZEluZGV4KCh4KSA9PiAnIycgKyB4LmlkID09PSBhLmdldEF0dHJpYnV0ZSgnaHJlZicpKTsgaWYgKGkgPCAwIHx8ICFFIHx8ICFzdG9wcy5sZW5ndGggfHwgIXdpZGUubWF0Y2hlcykgcmV0dXJuOyBlLnByZXZlbnREZWZhdWx0KCk7IGhpc3RvcnkucHVzaFN0YXRlKHsgYXQ6IFtpLCAwLjEyLCAwXSB9LCAnJywgJyMnICsgc2Vjc1tpXS5pZCk7IHNjcm9sbFRvKHsgdG9wOiBwbGFjZShbaSwgaSA/IDAuMTIgOiAwLCAwXSksIGJlaGF2aW9yOiBzdC5wYXVzZWQgfHwgTWF0aC5hYnMoaSAtIHN0LnMpID4gMi41ID8gJ2luc3RhbnQnIDogJ3Ntb290aCcgfSk7IHBhbmVsc1tpXS50YWJJbmRleCA9IC0xOyBwYW5lbHNbaV0uZm9jdXMoeyBwcmV2ZW50U2Nyb2xsOiB0cnVlIH0pOyB9LCB0cnVlKTtcclxubGV0IHN0aWxsID0gMDsgYWRkRXZlbnRMaXN0ZW5lcignc2Nyb2xsJywgKCkgPT4geyBjbGVhclRpbWVvdXQoc3RpbGwpOyBzdGlsbCA9IHNldFRpbWVvdXQobWFyaywgMjUwKTsgfSwgeyBwYXNzaXZlOiB0cnVlIH0pOyBhZGRFdmVudExpc3RlbmVyKCdwYWdlaGlkZScsIG1hcmspOyBhZGRFdmVudExpc3RlbmVyKCdwb3BzdGF0ZScsIChlKSA9PiBnbyhlLnN0YXRlPy5hdCkpO1xyXG5cclxuLy8gLS0tLS0tLS0tLSBzdGFydDogd29yZHMgZmlyc3QsIHRoZSBtYXAgd2hlbiBpdCBpcyByZWFkeSwgc3RpbGwgcGljdHVyZXMgaWYgaXQgbmV2ZXIgaXMgLS0tLS0tLS0tLVxyXG5mdW5jdGlvbiBmbGF0KHdoeSkge1xyXG4gIGNvbnN0IHRvID0gcm9vdC5jbGFzc0xpc3QuY29udGFpbnMoJ2xpdmUnKSA/IFtoZXJlLCAwLCAwXSA6IHNjcm9sbFkgPiA0MCA/IG51bGwgOiBoaXN0b3J5LnN0YXRlPy5hdDsgRSA9IG51bGw7IHJvb3QuY2xhc3NMaXN0LnJlbW92ZSgnbGl2ZScpOyByb290LmNsYXNzTGlzdC5hZGQoJ2ZsYXQnKTsgdGlwLmNsYXNzTGlzdC5yZW1vdmUoJ29uJyk7IGJ1YmJsZS5oaWRkZW4gPSB0cnVlOyBwb29sLmZvckVhY2goKHApID0+IHsgcC5oaWRkZW4gPSB0cnVlOyB9KTsgcGFuZWxzLmZvckVhY2goKHAsIGkpID0+IHsgcC5zdHlsZS5tYXJnaW5Ub3AgPSBwLnN0eWxlLm1hcmdpbkJvdHRvbSA9IHNlY3NbaV0uc3R5bGUuaGVpZ2h0ID0gJyc7IH0pOyBpZiAocXVlcnkuaGFzKCdkZWJ1ZycpKSBjb25zb2xlLndhcm4oJ2ZsYXQ6Jywgd2h5KTtcclxuICByb290LmNsYXNzTGlzdC5yZW1vdmUoJ2dsaWRlJyk7IGlmICh0bz8uWzBdIHx8IGFuY2hvcigpKSBnbyh0byk7IGdsaWRlKCk7IHNldEludGVydmFsKCgpID0+IHsgc3QuY2xvY2sgKz0gMC4xOyBjb25zdCBpID0gcmVhZGluZygpOyBzdC5zID0gc3QuaSA9IGk7IGlmIChpICE9PSBoZXJlKSBhcnJpdmUoaSk7IH0sIDEwMCk7XHJcbn1cclxuYXN5bmMgZnVuY3Rpb24gc3RhcnQoKSB7XHJcbiAgaWYgKHF1ZXJ5LmhhcygnZmxhdCcpIHx8IHR5cGVvZiBEZWNvbXByZXNzaW9uU3RyZWFtID09PSAndW5kZWZpbmVkJykgcmV0dXJuIGZsYXQoJ3Vuc3VwcG9ydGVkJyk7XHJcbiAgZHByID0gTWF0aC5taW4oZGV2aWNlUGl4ZWxSYXRpbyB8fCAxLCAyKTsgY3Yud2lkdGggPSBNYXRoLnJvdW5kKChjdi5jbGllbnRXaWR0aCB8fCByb290LmNsaWVudFdpZHRoKSAqIGRwcik7IGN2LmhlaWdodCA9IE1hdGgucm91bmQoKGN2LmNsaWVudEhlaWdodCB8fCBpbm5lckhlaWdodCkgKiBkcHIpOyAvLyB0aGUgcmlnaHQgc2l6ZSBmcm9tIHRoZSBzdGFydCwgc28gbm90aGluZyBoYXMgdG8gYmUgdGhyb3duIGF3YXlcclxuICB0cnkgeyBFID0gY3JlYXRlRW5naW5lKGN2LCBxdWVyeS5oYXMoJ2dsJykpOyB9IGNhdGNoIChlKSB7IGlmIChxdWVyeS5oYXMoJ2RlYnVnJykpIGNvbnNvbGUuZXJyb3IoZSk7IEUgPSBudWxsOyB9IGlmICghRSkgcmV0dXJuIGZsYXQoJ25vIHdlYmdsJyk7XHJcbiAgY3YuYWRkRXZlbnRMaXN0ZW5lcignd2ViZ2xjb250ZXh0bG9zdCcsIChlKSA9PiB7IGUucHJldmVudERlZmF1bHQoKTsgaWYgKEUpIGZsYXQoJ2NvbnRleHQgbG9zdCcpOyB9KTtcclxuICBjb25zdCB2ID0gVkVSU0lPTiA/ICc/dj0nICsgVkVSU0lPTiA6ICcnLCBsb2FkID0gKGkpID0+IEUucm9vbShpZE9mKGkpLCAnYXNzZXRzL3dvcmxkLycsIHYpLCBsZWZ0ID0gQ0hBUFRFUlMubWFwKChjLCBpKSA9PiBpKSwgd2FzQXQgPSBoaXN0b3J5LnN0YXRlPy5hdCwgZmlyc3QgPSB3YXNBdCA/IHdhc0F0WzBdIDogTWF0aC5tYXgoMCwgc2Vjcy5pbmRleE9mKGFuY2hvcigpKSk7XHJcbiAgeyBjb25zdCBkID0gW107IGxldCBwID0gMDsgY29uc3QgdGljayA9ICh0KSA9PiB7IGlmIChwKSBkLnB1c2godCAtIHApOyBwID0gdDsgaWYgKGQubGVuZ3RoIDwgMTQpIHJlcXVlc3RBbmltYXRpb25GcmFtZSh0aWNrKTsgZWxzZSBiZWF0ID0gY2xhbXAoZC5zb3J0KChhLCBiKSA9PiBhIC0gYilbNF0gLyAxMDAwLCAxIC8gMTQ0LCAxIC8gMjkpOyB9OyByZXF1ZXN0QW5pbWF0aW9uRnJhbWUodGljayk7IH0gLy8gdGhlIGRpc3BsYXkncyBvd24gcmh5dGhtLCB0YWtlbiB3aGlsZSBub3RoaW5nIGlzIGJlaW5nIGRyYXduIHlldFxyXG4gIHRyeSB7IGF3YWl0IFByb21pc2UucmFjZShbUHJvbWlzZS5hbGwoW0UucGFydHMoJ2Fzc2V0cy93b3JsZC9wYXJ0cy5iaW4nICsgdiksIGxvYWQoZmlyc3QpLCBkb2N1bWVudC5mb250cy5yZWFkeV0pLCBuZXcgUHJvbWlzZSgoXywgbm8pID0+IHNldFRpbWVvdXQoKCkgPT4gbm8obmV3IEVycm9yKCdzbG93JykpLCAxNTAwMCkpXSk7IH0gY2F0Y2ggKGUpIHsgcmV0dXJuIGZsYXQoZS5tZXNzYWdlKTsgfVxyXG4gIGlmICghRSkgcmV0dXJuOyBsZWZ0LnNwbGljZShmaXJzdCwgMSk7IGNvbnN0IGdvYWwgPSBhbmNob3IoKSwgdG8gPSBzY3JvbGxZID4gNDAgJiYgIWdvYWwgPyBbcmVhZGluZygpLCAwLjIsIDBdIDogd2FzQXQ7IHJvb3QuY2xhc3NMaXN0LmFkZCgnbGl2ZScpOyBtZWFzdXJlKCk7IGlmICh0byB8fCBnb2FsKSBnbyh0byA/PyBbc2Vjcy5pbmRleE9mKGdvYWwpLCAwLjEyLCAwXSk7IHsgY29uc3QgUCA9IGxvY2F0ZShzY3JvbGxZKTsgc3QucyA9IFAuczsgc3QuZyA9IFAuZiA/IG1peChzdG9wKFAuaSwgMSksIHN0b3AoUC5pICsgMSwgMCksIFAuZikgOiBzdG9wKFAuaSwgUC5xKTsgZm9yIChsZXQgaSA9IDE7IGkgPCBQLmk7IGkrKykgbGVhcm5lZC5zZXQoaSwgLTkpOyB9IGlmIChzdC5zIDwgMC4wMiAmJiAhc3QucGF1c2VkKSBvcGVuID0gMDsgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKGZyYW1lKTsgcG9rZSgpOyBnbGlkZSgpO1xyXG4gIC8vIG5ldyBzaXplOiBzYW1lIHN0ZXAsIG5ldyBwYWdlLiBOZXcgd29yZHMgaW4gYSBwYW5lbDogaG9sZCB0aGUgbWFwIHN0aWxsIGFyb3VuZCB0aGVtLlxyXG4gIGxldCB0ID0gMCwgdHVybmVkID0gZmFsc2U7IGNvbnN0IGFnYWluID0gKHdhaXQsIHNpemUpID0+IHsgdHVybmVkIHx8PSBzaXplOyBjbGVhclRpbWVvdXQodCk7IHQgPSBzZXRUaW1lb3V0KCgpID0+IHsgaWYgKCFFKSByZXR1cm47IGNvbnN0IHkwID0gc2Nyb2xsWSwgUCA9IGxvY2F0ZSh5MCksIGEgPSBzdG9wc1tQLmldLmluOyBtZWFzdXJlKCk7IGNvbnN0IGIgPSBzdG9wc1tQLmldLCB5ID0gdHVybmVkIHx8IFAuZiA/IHBsYWNlKFtQLmksIFAucSwgUC5mXSkgOiBjbGFtcCh5MCArIGIuaW4gLSBhLCBiLmluLCBQLmkgPCBMQVNUID8gYi5vdXQgOiBJbmZpbml0eSk7IHR1cm5lZCA9IGZhbHNlOyBpZiAoTWF0aC5hYnMoeSAtIHNjcm9sbFkpID49IDEpIHNjcm9sbFRvKHsgdG9wOiB5LCBiZWhhdmlvcjogJ2luc3RhbnQnIH0pOyBwb2tlKCk7IH0sIHdhaXQpOyB9LCBzdW0gPSAoKSA9PiBwYW5lbHMucmVkdWNlKChhLCBwKSA9PiBhICsgcC5vZmZzZXRIZWlnaHQsIDApO1xyXG4gIGxldCB3MCA9IGlubmVyV2lkdGgsIGgwID0gaW5uZXJIZWlnaHQ7IGFkZEV2ZW50TGlzdGVuZXIoJ3Jlc2l6ZScsICgpID0+IHsgaWYgKCF3aWRlLm1hdGNoZXMgJiYgaW5uZXJXaWR0aCA9PT0gdzAgJiYgTWF0aC5hYnMoaW5uZXJIZWlnaHQgLSBoMCkgPCAxNDApIHJldHVybjsgdzAgPSBpbm5lcldpZHRoOyBoMCA9IGlubmVySGVpZ2h0OyBhZ2FpbigxMjAsIHRydWUpOyB9KTsgbGV0IHdhcyA9IHN1bSgpOyBwYW5lbHMuZm9yRWFjaCgocCkgPT4gbmV3IFJlc2l6ZU9ic2VydmVyKCgpID0+IHsgY29uc3QgbiA9IHN1bSgpOyBpZiAoTWF0aC5hYnMobiAtIHdhcykgPiA2KSB7IHdhcyA9IG47IGFnYWluKDApOyB9IH0pLm9ic2VydmUocCkpO1xyXG4gIGNvbnN0IG1pc3MgPSB7fSwga2VlcCA9ICgpID0+ICh3aWRlLm1hdGNoZXMgPyA5OSA6IDMpLCB3YW50ID0gbmV3IFNldChsZWZ0KTsgbGV0IGhhbmRzID0gMDsgY29uc3QgbmVhciA9IChpKSA9PiBNYXRoLmFicyhpIC0gc3QucyAtIDAuNSksIHdvcmsgPSBhc3luYyAoKSA9PiB7IGhhbmRzKys7IGZvciAoOzspIHsgY29uc3QgaSA9IFsuLi53YW50XS5maWx0ZXIoKGspID0+IG5lYXIoaykgPD0ga2VlcCgpICsgMC41KS5zb3J0KCh4LCB5KSA9PiBuZWFyKHgpIC0gbmVhcih5KSlbMF07IGlmIChpID09PSB1bmRlZmluZWQgfHwgIUUpIGJyZWFrOyB3YW50LmRlbGV0ZShpKTsgdHJ5IHsgYXdhaXQgbG9hZChpKTsgcG9rZSgpOyB9IGNhdGNoIHsgbWlzc1tpXSA9IChtaXNzW2ldID8/IDApICsgMTsgaWYgKG1pc3NbaV0gPCA1KSB7IGF3YWl0IG5ldyBQcm9taXNlKChyKSA9PiBzZXRUaW1lb3V0KHIsIDEwMDAgKiBtaXNzW2ldKSk7IHdhbnQuYWRkKGkpOyB9IH0gfSBoYW5kcy0tOyB9O1xyXG4gIHRpZHkgPSAoKSA9PiB7IGlmICghRSkgcmV0dXJuOyBmb3IgKGxldCBpID0gMDsgaSA8IE47IGkrKykgaWYgKEUucm9vbXNbaWRPZihpKV0gJiYgbmVhcihpKSA+IGtlZXAoKSArIDIpIHsgRS5yb29tc1tpZE9mKGkpXS5kcm9wKCk7IHdhbnQuYWRkKGkpOyB9IGlmICh3YW50LnNpemUgJiYgaGFuZHMgPCAyKSB3b3JrKCk7IH07IGF3YWl0IFByb21pc2UuYWxsKFt3b3JrKCksIHdvcmsoKV0pOyByb290LmRhdGFzZXQucmVhZHkgPSAnMSc7XHJcbn1cclxuc3RhcnQoKTtcclxuaWYgKHF1ZXJ5LmhhcygnZGVidWcnKSkgd2luZG93Lm1hcCA9IHsgc3QsIFMsIHZpZXcsIGRlbW9zLCBsZWFybmVkLCBnZXQgRSgpIHsgcmV0dXJuIEU7IH0sIGdldCBzdG9wcygpIHsgcmV0dXJuIHN0b3BzOyB9LCBsb2NhdGUsIG1lYXN1cmUsIHBsYWNlIH07XHJcbiJdLAogICJtYXBwaW5ncyI6ICI7QUFDTyxJQUFNLElBQUk7QUFBVixJQUFnQixJQUFJO0FBQXBCLElBQTBCLElBQUk7QUFFOUIsSUFBTSxXQUFXO0FBQUEsRUFDdEIsRUFBRSxJQUFJLFFBQVEsTUFBTSxhQUFhLElBQUksV0FBVyxLQUFLLFVBQVU7QUFBQSxFQUMvRCxFQUFFLElBQUksU0FBUyxNQUFNLGNBQWMsSUFBSSxXQUFXLEtBQUssV0FBVyxNQUFNLE9BQU87QUFBQSxFQUMvRSxFQUFFLElBQUksV0FBVyxNQUFNLHlCQUF5QixJQUFJLFdBQVcsS0FBSyxXQUFXLE1BQU0sT0FBTztBQUFBLEVBQzVGLEVBQUUsSUFBSSxTQUFTLE1BQU0scUJBQXFCLElBQUksV0FBVyxLQUFLLFdBQVcsTUFBTSxPQUFPO0FBQUEsRUFDdEYsRUFBRSxJQUFJLFNBQVMsTUFBTSw0QkFBNEIsSUFBSSxXQUFXLEtBQUssV0FBVyxNQUFNLFFBQVE7QUFBQSxFQUM5RixFQUFFLElBQUksU0FBUyxNQUFNLHNCQUFzQixJQUFJLFdBQVcsS0FBSyxVQUFVO0FBQUEsRUFDekUsRUFBRSxJQUFJLFNBQVMsTUFBTSxjQUFjLElBQUksV0FBVyxLQUFLLFdBQVcsTUFBTSxPQUFPO0FBQUEsRUFDL0UsRUFBRSxJQUFJLFNBQVMsTUFBTSw4QkFBOEIsSUFBSSxXQUFXLEtBQUssVUFBVTtBQUFBLEVBQ2pGLEVBQUUsSUFBSSxVQUFVLE1BQU0sa0JBQWtCLElBQUksV0FBVyxLQUFLLFdBQVcsTUFBTSxPQUFPO0FBQUEsRUFDcEYsRUFBRSxJQUFJLFNBQVMsTUFBTSxjQUFjLElBQUksV0FBVyxLQUFLLFdBQVcsTUFBTSxRQUFRO0FBQUEsRUFDaEYsRUFBRSxJQUFJLFVBQVUsTUFBTSw0QkFBNEIsSUFBSSxXQUFXLEtBQUssVUFBVTtBQUFBLEVBQ2hGLEVBQUUsSUFBSSxTQUFTLE1BQU0sYUFBYSxJQUFJLFdBQVcsS0FBSyxXQUFXLE1BQU0sT0FBTztBQUFBLEVBQzlFLEVBQUUsSUFBSSxRQUFRLE1BQU0sNkJBQTZCLElBQUksV0FBVyxLQUFLLFdBQVcsTUFBTSxRQUFRO0FBQUEsRUFDOUYsRUFBRSxJQUFJLFFBQVEsTUFBTSx1QkFBdUIsSUFBSSxXQUFXLEtBQUssVUFBVTtBQUMzRTtBQUNPLElBQU0sS0FBSyxDQUFDLE1BQU0sQ0FBQyxJQUFJOzs7QUNsQnZCLElBQU0sUUFBUSxDQUFDLEdBQUcsSUFBSSxHQUFHLElBQUksTUFBTyxJQUFJLElBQUksSUFBSSxJQUFJLElBQUksSUFBSTtBQUM1RCxJQUFNLE1BQU0sQ0FBQyxHQUFHLEdBQUcsTUFBTSxLQUFLLElBQUksS0FBSztBQUN2QyxJQUFNLFNBQVMsQ0FBQyxHQUFHLEdBQUcsTUFBTTtBQUFFLFFBQU0sSUFBSSxPQUFPLElBQUksTUFBTSxJQUFJLEVBQUU7QUFBRyxTQUFPLElBQUksS0FBSyxJQUFJLElBQUk7QUFBSTtBQUM5RixJQUFNLE9BQU8sQ0FBQyxHQUFHLEdBQUcsR0FBRyxPQUFPLElBQUksR0FBRyxHQUFHLEtBQUssSUFBSSxDQUFDLElBQUksRUFBRSxDQUFDO0FBQ3pELElBQU0sTUFBTSxLQUFLLEtBQUs7QUFDdEIsSUFBTSxVQUFVLENBQUMsTUFBTTtBQUFFLFFBQU0sSUFBSSxTQUFTLElBQUksTUFBTSxDQUFDLElBQUk7QUFBRyxTQUFPLEtBQUssSUFBSSxLQUFLLElBQUksSUFBSSxJQUFJLElBQUksSUFBSTtBQUFHO0FBQzFHLElBQU0sWUFBWSxDQUFDLE1BQU07QUFBRSxNQUFJLE1BQU0sQ0FBQztBQUFHLFFBQU0sSUFBSSxRQUFRLElBQUk7QUFBTSxTQUFPLElBQUksSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJLEtBQUssS0FBSyxNQUFNLEtBQUssSUFBSSxPQUFPLElBQUksTUFBTSxJQUFJLEtBQUssS0FBSyxPQUFPLEtBQUssSUFBSSxTQUFTLEtBQUssS0FBSyxRQUFRLEtBQUssSUFBSTtBQUFVO0FBR3RPLFNBQVMsSUFBSSxHQUFHLEdBQUcsR0FBRyxLQUFLLEdBQUcsS0FBSyxHQUFHLEtBQUssR0FBRyxLQUFLLEdBQUcsS0FBSyxJQUFJLEtBQUssSUFBSTtBQUM3RSxRQUFNLElBQUksS0FBSyxJQUFJLEVBQUUsR0FBRyxJQUFJLEtBQUssSUFBSSxFQUFFLEdBQUcsSUFBSSxLQUFLLElBQUksRUFBRSxHQUFHLElBQUksS0FBSyxJQUFJLEVBQUUsR0FBRyxJQUFJLEtBQUssSUFBSSxFQUFFLEdBQUcsSUFBSSxLQUFLLElBQUksRUFBRTtBQUMvRyxTQUFPLEVBQUUsSUFBSSxJQUFJLElBQUksSUFBSSxLQUFLLEtBQUssSUFBSSxJQUFJLElBQUksSUFBSSxLQUFLLElBQUksSUFBSSxJQUFJLElBQUksR0FBRyxJQUFJLElBQUksSUFBSSxJQUFJLElBQUksSUFBSSxDQUFDLElBQUksSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJLElBQUksS0FBSyxLQUFLLElBQUksSUFBSSxJQUFJLElBQUksS0FBSyxJQUFJLElBQUksSUFBSSxJQUFJLENBQUM7QUFDbEw7QUFDTyxTQUFTLElBQUksR0FBRyxHQUFHO0FBQ3hCLFFBQU0sSUFBSSxJQUFJLE1BQU0sRUFBRTtBQUN0QixXQUFTLElBQUksR0FBRyxJQUFJLElBQUksS0FBSyxHQUFHO0FBQUUsVUFBTSxJQUFJLEVBQUUsQ0FBQyxHQUFHLElBQUksRUFBRSxJQUFJLENBQUMsR0FBRyxJQUFJLEVBQUUsSUFBSSxDQUFDO0FBQUcsYUFBUyxJQUFJLEdBQUcsSUFBSSxHQUFHLElBQUssR0FBRSxJQUFJLENBQUMsSUFBSSxJQUFJLEVBQUUsQ0FBQyxJQUFJLElBQUksRUFBRSxJQUFJLENBQUMsSUFBSSxJQUFJLEVBQUUsSUFBSSxDQUFDLEtBQUssTUFBTSxJQUFJLEVBQUUsSUFBSSxDQUFDLElBQUk7QUFBQSxFQUFJO0FBQ3hMLFNBQU87QUFDVDtBQUdPLFNBQVMsSUFBSSxHQUFHLEdBQUcsR0FBRztBQUMzQixRQUFNLElBQUksRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLEdBQUcsSUFBSSxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsR0FBRyxJQUFJLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxHQUFHLElBQUksS0FBSyxNQUFNLEdBQUcsR0FBRyxDQUFDLEtBQUssTUFBTSxLQUFLLElBQUksR0FBRyxLQUFLLElBQUksR0FBRyxLQUFLLElBQUk7QUFDM0gsTUFBSSxJQUFJLElBQUk7QUFBSSxNQUFJLEtBQUssSUFBSSxFQUFFLElBQUksTUFBTTtBQUFFLFNBQUs7QUFBSSxTQUFLO0FBQUcsU0FBSyxDQUFDO0FBQUEsRUFBSSxPQUFPO0FBQUUsU0FBSztBQUFHLFNBQUs7QUFBRyxTQUFLO0FBQUEsRUFBRztBQUN2RyxRQUFNLElBQUksS0FBSyxLQUFLLEtBQUssS0FBSyxLQUFLO0FBQUksUUFBTSxJQUFJO0FBQUksUUFBTSxJQUFJO0FBQUksUUFBTSxJQUFJO0FBQUksUUFBTSxJQUFJLEtBQUssTUFBTSxJQUFJLElBQUksRUFBRTtBQUFHLFFBQU07QUFBRyxRQUFNO0FBQUcsUUFBTTtBQUMzSSxRQUFNQSxNQUFLLEtBQUssS0FBSyxLQUFLLElBQUksS0FBSyxLQUFLLEtBQUssS0FBSyxJQUFJLEtBQUssS0FBSyxLQUFLLEtBQUs7QUFDMUUsU0FBTyxDQUFDLEtBQUssR0FBRyxHQUFHQSxNQUFLLEdBQUcsRUFBRSxDQUFDLEdBQUcsS0FBSyxHQUFHLEdBQUcsS0FBSyxHQUFHLEVBQUUsQ0FBQyxHQUFHLEtBQUssR0FBRyxHQUFHLEtBQUssR0FBRyxFQUFFLENBQUMsQ0FBQztBQUNuRjtBQUVPLFNBQVMsU0FBUyxLQUFLQyxLQUFJLEtBQUssUUFBUSxJQUFJLElBQUksT0FBTyxHQUFHLE1BQU0sS0FBSztBQUMxRSxNQUFJLEtBQUssSUFBSSxDQUFDLElBQUlBLElBQUcsQ0FBQyxHQUFHLEtBQUssSUFBSSxDQUFDLElBQUlBLElBQUcsQ0FBQyxHQUFHLEtBQUssSUFBSSxDQUFDLElBQUlBLElBQUcsQ0FBQztBQUFHLE1BQUksSUFBSSxLQUFLLE1BQU0sSUFBSSxJQUFJLEVBQUU7QUFBRyxRQUFNO0FBQUcsUUFBTTtBQUFHLFFBQU07QUFDM0gsTUFBSSxLQUFLLElBQUksS0FBSyxDQUFDO0FBQUksTUFBSSxLQUFLLE1BQU0sSUFBSSxFQUFFO0FBQUcsUUFBTTtBQUFHLFFBQU07QUFBRyxRQUFNLEtBQUssS0FBSyxJQUFJLEtBQUssS0FBSyxLQUFLLEtBQUssSUFBSSxLQUFLLENBQUMsS0FBSztBQUN4SCxRQUFNLElBQUksSUFBSSxLQUFLLElBQUksTUFBTSxDQUFDLEdBQUcsSUFBSSxJQUFJLFFBQVEsS0FBSyxNQUFNLFNBQVMsT0FBTyxNQUFNLElBQUssSUFBSSxNQUFNLFFBQVMsT0FBTztBQUNqSCxRQUFNQyxNQUFLLEVBQUUsS0FBSyxJQUFJLENBQUMsSUFBSSxLQUFLLElBQUksQ0FBQyxJQUFJQyxNQUFLLEVBQUUsS0FBSyxJQUFJLENBQUMsSUFBSSxLQUFLLElBQUksQ0FBQyxJQUFJLEtBQUssSUFBSSxDQUFDLElBQUksS0FBSyxFQUFFLEtBQUssSUFBSSxDQUFDLElBQUksS0FBSyxJQUFJLENBQUMsSUFBSSxLQUFLLElBQUksQ0FBQztBQUN2SSxRQUFNLElBQUksSUFBSSxhQUFhLEVBQUUsR0FBRyxJQUFJLENBQUMsQ0FBQyxJQUFJLEdBQUcsSUFBSUQsR0FBRSxHQUFHLENBQUMsSUFBSSxJQUFJLElBQUlDLEdBQUUsR0FBRyxDQUFDLElBQUksSUFBSSxJQUFJLEVBQUUsQ0FBQztBQUN4RixXQUFTLElBQUksR0FBRyxJQUFJLEdBQUcsS0FBSztBQUFFLE1BQUUsSUFBSSxDQUFDLElBQUksSUFBSSxFQUFFLENBQUMsRUFBRSxDQUFDLElBQUksS0FBSyxFQUFFLENBQUMsRUFBRSxDQUFDO0FBQUcsTUFBRSxJQUFJLElBQUksQ0FBQyxJQUFJLElBQUksRUFBRSxDQUFDLEVBQUUsQ0FBQyxJQUFJLEtBQUssRUFBRSxDQUFDLEVBQUUsQ0FBQztBQUFHLE1BQUUsSUFBSSxJQUFJLENBQUMsSUFBSSxJQUFJLEVBQUUsQ0FBQyxFQUFFLENBQUMsS0FBSyxNQUFNLElBQUksSUFBSTtBQUFJLE1BQUUsSUFBSSxJQUFJLENBQUMsSUFBSSxDQUFDLEVBQUUsQ0FBQyxFQUFFLENBQUM7QUFBQSxFQUFHO0FBQ3pMLFNBQU87QUFDVDtBQUNPLFNBQVMsUUFBUSxJQUFJLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRztBQUN6QyxRQUFNLElBQUksR0FBRyxDQUFDLElBQUksSUFBSSxHQUFHLENBQUMsSUFBSSxJQUFJLEdBQUcsRUFBRSxJQUFJLElBQUksR0FBRyxFQUFFO0FBQ3BELFNBQU8sR0FBRyxHQUFHLENBQUMsSUFBSSxJQUFJLEdBQUcsQ0FBQyxJQUFJLElBQUksR0FBRyxDQUFDLElBQUksSUFBSSxHQUFHLEVBQUUsS0FBSyxJQUFJLE1BQU0sT0FBTyxJQUFJLE9BQU8sR0FBRyxDQUFDLElBQUksSUFBSSxHQUFHLENBQUMsSUFBSSxJQUFJLEdBQUcsQ0FBQyxJQUFJLElBQUksR0FBRyxFQUFFLEtBQUssSUFBSSxPQUFPLEdBQUcsQ0FBQztBQUNuSjtBQUNPLElBQU0sU0FBUyxDQUFDLE1BQU07QUFBRSxRQUFNLElBQUksU0FBUyxFQUFFLE1BQU0sQ0FBQyxHQUFHLEVBQUU7QUFBRyxTQUFPLENBQUMsS0FBSyxJQUFLLEtBQUssSUFBSyxLQUFLLElBQUksR0FBRyxFQUFFLElBQUksQ0FBQyxNQUFNO0FBQUUsU0FBSztBQUFLLFdBQU8sS0FBSyxVQUFVLElBQUksVUFBVSxJQUFJLFNBQVMsVUFBVTtBQUFBLEVBQUssQ0FBQztBQUFHO0FBQ2pNLElBQU0sU0FBUyxDQUFDLE1BQU07QUFBRSxRQUFNLElBQUksU0FBUyxFQUFFLE1BQU0sQ0FBQyxHQUFHLEVBQUU7QUFBRyxTQUFPLEVBQUUsS0FBSyxNQUFNLE1BQU8sS0FBSyxJQUFLLE9BQU8sTUFBTSxJQUFJLE9BQU8sR0FBRztBQUFHO0FBRS9ILFNBQVMsT0FBT0MsTUFBSyxJQUFJLElBQUksR0FBRyxHQUFHLElBQUksR0FBRztBQUMvQyxNQUFJLEtBQUtBLEtBQUksSUFBSSxDQUFDLElBQUlBLEtBQUksR0FBRyxDQUFDLEdBQUcsS0FBS0EsS0FBSSxJQUFJLENBQUMsSUFBSUEsS0FBSSxHQUFHLENBQUMsR0FBRyxLQUFLQSxLQUFJLElBQUksQ0FBQyxJQUFJQSxLQUFJLEdBQUcsQ0FBQztBQUFHLE1BQUksSUFBSSxLQUFLLE1BQU0sSUFBSSxJQUFJLEVBQUU7QUFBRyxRQUFNO0FBQUcsUUFBTTtBQUFHLFFBQU07QUFBRyxNQUFJLEtBQUssSUFBSSxLQUFLLENBQUM7QUFBSSxNQUFJLEtBQUssTUFBTSxJQUFJLEVBQUU7QUFBRyxRQUFNO0FBQUcsUUFBTTtBQUFHLFFBQU0sS0FBSyxLQUFLLElBQUksS0FBSyxLQUFLLEtBQUssS0FBSyxJQUFJLEtBQUssQ0FBQyxLQUFLO0FBQzlRLFFBQU0sSUFBSSxJQUFJLEtBQUssSUFBSUEsS0FBSSxNQUFNLENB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QUFBRyxTQUFHLFdBQVcsRUFBRSxHQUFHLEVBQUUsQ0FBQztBQUFHLFNBQUcsV0FBVyxFQUFFLEdBQUcsRUFBRSxDQUFDO0FBQUcsU0FBRyxVQUFVLEVBQUUsR0FBRyxDQUFDO0FBQUcsU0FBRyxXQUFXLEVBQUUsR0FBRyxFQUFFLElBQUk7QUFBRyxTQUFHLFVBQVUsRUFBRSxHQUFHLEVBQUUsS0FBSztBQUFHLFNBQUcsVUFBVSxFQUFFLEdBQUcsRUFBRSxNQUFNO0FBQUcsU0FBRyxXQUFXLEVBQUUsR0FBRyxJQUFJO0FBQUcsU0FBRyxXQUFXLEVBQUUsS0FBSyxFQUFFLEdBQUc7QUFDNVUsU0FBRyxjQUFjLEdBQUcsUUFBUTtBQUFHLFNBQUcsWUFBWSxHQUFHLFlBQVksRUFBRSxFQUFFO0FBQUcsU0FBRyxVQUFVLEVBQUUsSUFBSSxDQUFDO0FBQUcsU0FBRyxjQUFjLEdBQUcsUUFBUTtBQUFHLFNBQUcsWUFBWSxHQUFHLFlBQVksRUFBRSxFQUFFO0FBQUcsU0FBRyxVQUFVLEVBQUUsSUFBSSxDQUFDO0FBQ25MLFNBQUcsZ0JBQWdCLEVBQUUsR0FBRztBQUFHLFNBQUcsYUFBYSxHQUFHLFdBQVcsRUFBRSxHQUFHLEdBQUcsZ0JBQWdCLENBQUM7QUFBRyxNQUFBQSxHQUFFLE1BQU07QUFBUyxNQUFBQSxHQUFFLE1BQU0sUUFBUSxFQUFFLElBQUk7QUFBQSxJQUM5SDtBQUFBLElBQ0EsSUFBSSxNQUFNLEdBQUcsSUFBSSxDQUFDLEdBQUcsR0FBRyxDQUFDLEdBQUcsT0FBTyxHQUFHO0FBQUUsWUFBTSxJQUFJLE9BQU8sSUFBSTtBQUFHLFVBQUksRUFBRSxJQUFJLE9BQU8sRUFBRSxFQUFFLFFBQVE7QUFBRSxjQUFNRSxLQUFJLElBQUksYUFBYSxFQUFFLEVBQUUsU0FBUyxDQUFDO0FBQUcsUUFBQUEsR0FBRSxJQUFJLEVBQUUsQ0FBQztBQUFHLFVBQUUsSUFBSUE7QUFBQSxNQUFHO0FBQUUsWUFBTSxJQUFJLEVBQUUsTUFBTSxJQUFJLElBQUksRUFBRTtBQUFHLGVBQVMsSUFBSSxHQUFHLElBQUksSUFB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TyxHQUFHRyxNQUFLLENBQUMsRUFBRSxLQUFLLEdBQUcsRUFBRSxLQUFLLEtBQUssQ0FBQztBQUN6SSxTQUFPLEVBQUUsSUFBQUEsS0FBSSxLQUFLLENBQUNBLElBQUcsQ0FBQyxJQUFJLEtBQUssSUFBSSxDQUFDLElBQUksS0FBSyxJQUFJLENBQUMsSUFBSSxHQUFHQSxJQUFHLENBQUMsSUFBSSxLQUFLLElBQUksQ0FBQyxJQUFJLEdBQUdBLElBQUcsQ0FBQyxJQUFJLEtBQUssSUFBSSxDQUFDLElBQUksS0FBSyxJQUFJLENBQUMsSUFBSSxDQUFDLEdBQUcsS0FBSyxLQUFLLElBQUksRUFBRSxNQUFNLEdBQUcsSUFBSSxFQUFFLE1BQU0sRUFBRTtBQUNwSztBQUVPLElBQU0sT0FBTyxDQUFDLEdBQUcsR0FBR0MsUUFBTyxNQUFNO0FBQUUsUUFBTSxJQUFJLEVBQUUsSUFBSSxJQUFJLElBQUksTUFBTSxNQUFNLEVBQUUsSUFBSSxLQUFLLEtBQUssS0FBSyxLQUFLLElBQUksR0FBRyxHQUFHLEdBQUcsT0FBTyxPQUFPLEtBQUssSUFBSSxNQUFNLElBQUksRUFBRTtBQUFHLFNBQU8sRUFBRSxHQUFHQSxRQUFPLElBQUksSUFBSSxLQUFLLElBQUlBLEtBQUksSUFBSSxJQUFJLEdBQUcsTUFBTSxPQUFPLEtBQUssS0FBSyxJQUFJLEVBQUU7QUFBRztBQUN2TyxJQUFNLFFBQVEsQ0FBQyxHQUFHLEdBQUcsUUFBUUEsUUFBTyxHQUFHLE9BQU8sU0FBUyxFQUFFLE1BQU0sQ0FBQyxLQUFLLEdBQUcsR0FBR0EsS0FBSSxFQUFFLEdBQUcsS0FBSyxLQUFLLEVBQUUsSUFBSSxLQUFLLElBQUksR0FBRyxPQUFPQSxRQUFPLElBQUksSUFBSSxHQUFHLEVBQUUsSUFBSSxJQUFJLElBQUksTUFBTSxNQUFNQSxRQUFPLE9BQU8sSUFBSSxDQUFDLElBQUksRUFBRSxJQUFJLElBQUksSUFBSSxNQUFNLFFBQVEsS0FBSyxDQUFDLE1BQU0sTUFBTSxJQUFJLEVBQUU7OztBQ1JyUCxJQUFNLE1BQU0sQ0FBQyxPQUFPLE9BQU8sR0FBRztBQUE5QixJQUFpQyxNQUFNLE9BQU8sU0FBUztBQUNoRCxJQUFNLFlBQVksT0FBTyxTQUFTO0FBR3pDLElBQU0sSUFBSTtBQUFBLEVBQ1IsTUFBTSxFQUFFLEdBQUcsTUFBTSxHQUFHLENBQUMsQ0FBQyxPQUFPLE1BQU0sR0FBRyxHQUFHLENBQUMsTUFBTSxLQUFLLElBQUksQ0FBQyxHQUFHLEdBQUcsQ0FBQyxDQUFDLE9BQU8sT0FBTyxHQUFHLEdBQUcsQ0FBQyxNQUFNLE1BQU0sSUFBSSxDQUFDLEVBQUU7QUFBQSxFQUMxRyxJQUFJLEVBQUUsR0FBRyxNQUFNLEdBQUcsQ0FBQyxDQUFDLE9BQU8sTUFBTSxHQUFHLEdBQUcsQ0FBQyxNQUFNLE1BQU0sR0FBRyxDQUFDLEdBQUcsR0FBRyxDQUFDLENBQUMsT0FBTyxPQUFPLElBQUksR0FBRyxDQUFDLE1BQU0sT0FBTyxJQUFJLENBQUMsRUFBRTtBQUFBLEVBQzFHLE9BQU8sRUFBRSxHQUFHLE1BQU0sR0FBRyxDQUFDLENBQUMsTUFBTSxLQUFLLElBQUksR0FBRyxDQUFDLE1BQU0sTUFBTSxJQUFJLENBQUMsR0FBRyxHQUFHLENBQUMsQ0FBQyxPQUFPLElBQU0sSUFBSSxHQUFHLENBQUMsTUFBTSxPQUFPLEdBQUcsQ0FBQyxFQUFFO0FBQUEsRUFDM0csT0FBTyxFQUFFLEdBQUcsTUFBTSxHQUFHLENBQUMsQ0FBQyxNQUFNLE1BQU0sR0FBRyxHQUFHLENBQUMsTUFBTSxNQUFNLEdBQUcsQ0FBQyxHQUFHLEdBQUcsQ0FBQyxDQUFDLE1BQU0sT0FBTyxJQUFJLEdBQUcsQ0FBQyxNQUFNLE9BQU8sR0FBRyxDQUFDLEVBQUU7QUFBQSxFQUMxRyxPQUFPLEVBQUUsR0FBRyxNQUFNLEdBQUcsQ0FBQyxDQUFDLE9BQU8sTUFBTSxJQUFJLEdBQUcsQ0FBQyxNQUFNLE1BQU0sSUFBSSxDQUFDLEdBQUcsR0FBRyxDQUFDLENBQUMsT0FBTyxNQUFNLElBQUksR0FBRyxDQUFDLE1BQU0sTUFBTSxJQUFJLENBQUMsRUFBRTtBQUFBLEVBQzdHLE9BQU8sRUFBRSxHQUFHLE1BQU0sR0FBRyxDQUFDLENBQUMsTUFBTSxPQUFPLEdBQUcsR0FBRyxDQUFDLEtBQUssS0FBSyxJQUFJLENBQUMsR0FBRyxHQUFHLENBQUMsQ0FBQyxPQUFPLE9BQU8sSUFBSSxHQUFHLENBQUMsTUFBTSxPQUFPLElBQUksQ0FBQyxFQUFFO0FBQUEsRUFDNUcsT0FBTyxFQUFFLEdBQUcsS0FBSyxHQUFHLENBQUMsQ0FBQyxPQUFPLE1BQU0sR0FBRyxHQUFHLENBQUMsR0FBSyxLQUFLLElBQUksQ0FBQyxHQUFHLEdBQUcsQ0FBQyxDQUFDLE9BQU8sT0FBTyxJQUFJLEdBQUcsQ0FBQyxNQUFNLE9BQU8sSUFBSSxDQUFDLEVBQUU7QUFBQSxFQUMzRyxNQUFNLEVBQUUsR0FBRyxNQUFNLEdBQUcsQ0FBQyxDQUFDLE1BQU0sTUFBTSxJQUFJLEdBQUcsQ0FBQyxNQUFNLE1BQU0sR0FBRyxDQUFDLEdBQUcsR0FBRyxDQUFDLENBQUMsT0FBTyxPQUFPLElBQUksR0FBRyxDQUFDLE1BQU0sT0FBTyxJQUFJLENBQUMsRUFBRTtBQUFBLEVBQzVHLFFBQVEsRUFBRSxHQUFHLE1BQU0sR0FBRyxDQUFDLENBQUMsT0FBTyxNQUFNLElBQUksR0FBRyxDQUFDLE1BQU0sTUFBTSxJQUFJLENBQUMsR0FBRyxHQUFHLENBQUMsQ0FBQyxPQUFPLE9BQU8sSUFBSSxHQUFHLENBQUMsTUFBTSxPQUFPLElBQUksQ0FBQyxFQUFFO0FBQUEsRUFDaEgsT0FBTyxFQUFFLEdBQUcsTUFBTSxHQUFHLENBQUMsQ0FBQyxNQUFNLE1BQU0sSUFBSSxHQUFHLENBQUMsTUFBTSxNQUFNLEtBQUssQ0FBQyxHQUFHLEdBQUcsQ0FBQyxDQUFDLE9BQU8sT0FBTyxJQUFJLEdBQUcsQ0FBQyxNQUFNLE9BQU8sSUFBSSxDQUFDLEVBQUU7QUFBQSxFQUMvRyxNQUFNLEVBQUUsR0FBRyxHQUFHLEdBQUcsQ0FBQyxDQUFDLE9BQU8sTUFBTSxJQUFJLEdBQUcsQ0FBQyxNQUFNLE1BQU0sSUFBSSxDQUFDLEdBQUcsR0FBRyxDQUFDLENBQUMsT0FBTyxPQUFPLElBQUksR0FBRyxDQUFDLE1BQU0sT0FBTyxJQUFJLENBQUMsRUFBRTtBQUFBLEVBQzNHLE9BQU8sRUFBRSxHQUFHLEdBQUcsR0FBRyxDQUFDLENBQUMsT0FBTyxNQUFNLEdBQUcsR0FBRyxDQUFDLE1BQU0sTUFBTSxHQUFHLENBQUMsR0FBRyxHQUFHLENBQUMsQ0FBQyxPQUFPLE9BQU8sSUFBSSxHQUFHLENBQUMsTUFBTSxPQUFPLElBQUksQ0FBQyxFQUFFO0FBQUEsRUFDMUcsT0FBTyxFQUFFLEdBQUcsR0FBRyxHQUFHLENBQUMsQ0FBQyxNQUFNLE1BQU0sR0FBRyxHQUFHLENBQUMsS0FBSyxNQUFNLEdBQUcsQ0FBQyxHQUFHLEdBQUcsQ0FBQyxDQUFDLE9BQU8sT0FBTyxJQUFJLEdBQUcsQ0FBQyxNQUFNLE9BQU8sSUFBSSxDQUFDLEVBQUU7QUFDMUc7QUFDQSxJQUFNLEtBQUssQ0FBQyxHQUFHLEdBQUcsTUFBTSxDQUFDLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsQ0FBQyxHQUFHLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsQ0FBQyxHQUFHLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsQ0FBQyxDQUFDO0FBQzVFLElBQU0sUUFBUSxDQUFDLEdBQUcsR0FBRyxNQUFNO0FBQUUsTUFBSSxPQUFPLE1BQU0sV0FBVyxFQUFFLENBQUMsSUFBSTtBQUFHLE1BQUksT0FBTyxNQUFNLFdBQVcsRUFBRSxDQUFDLElBQUk7QUFBRyxTQUFPLEVBQUUsR0FBRyxJQUFJLEVBQUUsR0FBRyxFQUFFLEdBQUcsQ0FBQyxHQUFHLEdBQUcsQ0FBQyxHQUFHLEVBQUUsRUFBRSxDQUFDLEdBQUcsRUFBRSxFQUFFLENBQUMsR0FBRyxDQUFDLEdBQUcsR0FBRyxFQUFFLEVBQUUsQ0FBQyxHQUFHLEVBQUUsRUFBRSxDQUFDLEdBQUcsQ0FBQyxDQUFDLEdBQUcsR0FBRyxDQUFDLEdBQUcsRUFBRSxFQUFFLENBQUMsR0FBRyxFQUFFLEVBQUUsQ0FBQyxHQUFHLENBQUMsR0FBRyxHQUFHLEVBQUUsRUFBRSxDQUFDLEdBQUcsRUFBRSxFQUFFLENBQUMsR0FBRyxDQUFDLENBQUMsRUFBRTtBQUFHO0FBSy9PLElBQU0sU0FBUyxDQUFDLEdBQUcsR0FBRyxNQUFNO0FBQUUsUUFBTSxJQUFJLEtBQUssSUFBSSxDQUFDLEdBQUcsSUFBSSxLQUFLLElBQUksQ0FBQyxHQUFHLEtBQUssQ0FBQyxNQUFNLEtBQUssSUFBSSxHQUFHLENBQUMsSUFBSSxPQUFPO0FBQUcsU0FBTyxFQUFFLEdBQUcsRUFBRSxHQUFHLEdBQUcsQ0FBQyxDQUFDLEVBQUUsRUFBRSxDQUFDLEVBQUUsQ0FBQyxHQUFHLEVBQUUsRUFBRSxDQUFDLEVBQUUsQ0FBQyxHQUFHLEVBQUUsRUFBRSxDQUFDLEVBQUUsQ0FBQyxJQUFJLElBQUksTUFBTSxDQUFDLEdBQUcsQ0FBQyxFQUFFLEVBQUUsQ0FBQyxFQUFFLENBQUMsR0FBRyxFQUFFLEVBQUUsQ0FBQyxFQUFFLENBQUMsR0FBRyxFQUFFLEVBQUUsQ0FBQyxFQUFFLENBQUMsSUFBSSxJQUFJLE1BQU0sQ0FBQyxDQUFDLEdBQUcsR0FBRyxDQUFDLENBQUMsRUFBRSxFQUFFLENBQUMsRUFBRSxDQUFDLEdBQUcsRUFBRSxFQUFFLENBQUMsRUFBRSxDQUFDLElBQUksR0FBRyxDQUFDLEdBQUcsRUFBRSxFQUFFLENBQUMsRUFBRSxDQUFDLElBQUksSUFBSSxNQUFNLENBQUMsR0FBRyxDQUFDLEVBQUUsRUFBRSxDQUFDLEVBQUUsQ0FBQyxHQUFHLEVBQUUsRUFBRSxDQUFDLEVBQUUsQ0FBQyxJQUFJLEdBQUcsQ0FBQyxDQUFDLEdBQUcsRUFBRSxFQUFFLENBQUMsRUFBRSxDQUFDLElBQUksSUFBSSxNQUFNLENBQUMsQ0FBQyxFQUFFO0FBQUc7QUFHdFcsU0FBUyxLQUFLQyxJQUFHLEdBQUcsR0FBRyxHQUFHQyxNQUFLLE1BQU0sR0FBRyxHQUFHLFNBQVMsUUFBUTtBQUMxRCxRQUFNLEtBQUssRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLEdBQUcsS0FBSyxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsR0FBRyxLQUFLLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxHQUFHLElBQUksS0FBSyxNQUFNLElBQUksSUFBSSxFQUFFLEtBQUssTUFBTSxJQUFJLEtBQUssSUFBSSxHQUFHQSxPQUFNLEtBQUssR0FBRyxJQUFJLElBQUk7QUFDdEksUUFBTSxJQUFJLENBQUMsRUFBRSxDQUFDLElBQUksS0FBSyxHQUFHLEVBQUUsQ0FBQyxJQUFJLEtBQUssR0FBRyxFQUFFLENBQUMsSUFBSSxLQUFLLENBQUMsR0FBRyxJQUFJLEtBQUssS0FBSyxLQUFLLElBQUksSUFBSUEsT0FBTUEsT0FBTSxJQUFJLEtBQUssQ0FBQyxDQUFDLElBQUk7QUFDL0csUUFBTSxJQUFJLEVBQUUsRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLEtBQUssSUFBSSxLQUFLLENBQUMsSUFBSSxJQUFJLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxLQUFLLElBQUksS0FBSyxDQUFDLElBQUksSUFBSSxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsS0FBSyxJQUFJLEtBQUssQ0FBQyxJQUFJLENBQUM7QUFDNUcsRUFBQUQsR0FBRSxJQUFJLE9BQU8sSUFBSSxHQUFHLElBQUksR0FBRyxHQUFHLENBQUMsQ0FBQyxHQUFHLENBQUM7QUFBRyxFQUFBQSxHQUFFLElBQUksT0FBTyxJQUFJLEdBQUcsSUFBSSxHQUFHLEdBQUcsSUFBSSxJQUFJLENBQUMsR0FBRyxDQUFDO0FBQUcsRUFBQUEsR0FBRSxJQUFJLFFBQVEsSUFBSSxHQUFHLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsR0FBRyxHQUFHLEdBQUcsQ0FBQyxDQUFDLEdBQUcsQ0FBQztBQUMvSSxFQUFBQSxHQUFFLElBQUksU0FBUyxJQUFJLEdBQUcsSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxHQUFHLE1BQU0sQ0FBQyxDQUFDO0FBQ3pEO0FBR08sU0FBUyxPQUFPQSxJQUFHLEdBQUc7QUFDM0IsUUFBTSxNQUFNLEVBQUUsT0FBTyxTQUFTLElBQUksRUFBRSxHQUFHLElBQUksRUFBRSxRQUFRLElBQUksR0FBRyxJQUFJLE9BQU8sRUFBRSxTQUFTLFdBQVcsRUFBRSxFQUFFLElBQUksSUFBSSxFQUFFLE1BQU0sTUFBTSxLQUFLLElBQUksSUFBSSxHQUFHLElBQUksT0FBTyxLQUFLLE1BQU0sRUFBRTtBQUMvSixRQUFNLElBQUksSUFBSSxFQUFFLE1BQU0sSUFBSSxFQUFFLEdBQUcsRUFBRSxHQUFHLEVBQUUsR0FBRyxHQUFHLEVBQUUsT0FBTyxHQUFJLEVBQUUsU0FBUyxDQUFFLEdBQUcsSUFBSSxHQUFHLEdBQUcsR0FBRyxHQUFHLEdBQUcsRUFBRSxJQUFJLEtBQUssRUFBRSxLQUFLLENBQUMsQ0FBQztBQUNoSCxFQUFBQSxHQUFFLElBQUksS0FBSyxDQUFDO0FBQ1osUUFBTSxPQUFPLENBQUMsR0FBRyxNQUFNLEtBQUssSUFBSSxJQUFJLE1BQU0sSUFBSSxHQUFHLElBQUksSUFBSSxLQUFLLE9BQU8sRUFBRSxJQUFJLFFBQVEsRUFBRSxRQUFRLEtBQUssTUFBTSxJQUFJLEVBQUUsVUFBVTtBQUN4SCxhQUFXLEtBQUssQ0FBQyxHQUFHLENBQUMsR0FBRztBQUN0QixVQUFNLElBQUksSUFBSSxJQUFJLElBQUksSUFBSSxFQUFFLEVBQUUsQ0FBQyxHQUFHLElBQUksRUFBRSxFQUFFLENBQUM7QUFDM0MsU0FBS0EsSUFBRyxHQUFHLENBQUMsT0FBTyxHQUFHLE1BQU0sSUFBSSxHQUFHLENBQUMsRUFBRSxDQUFDLElBQUksS0FBSyxHQUFHLElBQUksR0FBRyxFQUFFLENBQUMsSUFBSSxLQUFLLElBQUksR0FBRyxJQUFJLEdBQUcsRUFBRSxDQUFDLENBQUMsR0FBRyxNQUFNLENBQUMsT0FBTyxHQUFHLE1BQU0sS0FBSyxHQUFHLE9BQU8sR0FBRyxFQUFFLFFBQVEsUUFBUSxDQUFDLEdBQUcsR0FBRyxJQUFJLE9BQU8sS0FBSyxHQUFHLEdBQUcsQ0FBQyxFQUFFLE1BQU0sR0FBRyxDQUFDLENBQUM7QUFDak0sU0FBS0EsSUFBRyxHQUFHLENBQUMsTUFBTSxHQUFHLE1BQU0sSUFBSSxHQUFHLENBQUMsRUFBRSxDQUFDLElBQUksS0FBSyxJQUFJLEdBQUcsSUFBSSxHQUFHLEVBQUUsQ0FBQyxJQUFJLEtBQUssSUFBSSxHQUFHLElBQUksR0FBRyxFQUFFLENBQUMsQ0FBQyxHQUFHLE1BQU0sQ0FBQyxPQUFPLEdBQUcsS0FBSyxHQUFHLEdBQUcsS0FBSyxFQUFFLFFBQVEsS0FBSyxFQUFFLFFBQVEsUUFBUSxDQUFDLEVBQUUsSUFBSSxNQUFNLE1BQU0sR0FBRyxPQUFPLEdBQUcsQ0FBQyxDQUFDO0FBQUEsRUFDcE07QUFDQSxRQUFNRSxLQUFJLEVBQUUsUUFBUSxDQUFDLEdBQUcsQ0FBQyxHQUFHLFFBQVEsQ0FBQyxFQUFFLFNBQVUsSUFBSSxPQUFRLElBQUksUUFBUSxPQUFPLEdBQUcsTUFBTSxLQUFLLEVBQUUsUUFBUSxLQUFLO0FBQzdHLE1BQUksQ0FBQyxFQUFFLE9BQVEsWUFBVyxLQUFLLENBQUMsSUFBSSxDQUFDLEVBQUcsQ0FBQUYsR0FBRSxJQUFJLFNBQVMsSUFBSSxHQUFHLElBQUksUUFBUSxJQUFJLE1BQU1FLEdBQUUsQ0FBQyxHQUFHLElBQUksQ0FBQyxJQUFJLE9BQU8sRUFBRSxRQUFRLFFBQVEsTUFBTUEsR0FBRSxDQUFDLEdBQUcsSUFBSSxDQUFDLElBQUksT0FBTyxPQUFPLEdBQUcsTUFBTSxHQUFHLEdBQUcsUUFBUSxLQUFLLFFBQVEsTUFBTSxPQUFPLElBQUksQ0FBQyxDQUFDO0FBQ3ROLFNBQU87QUFDVDtBQUNPLFNBQVMsTUFBTUYsSUFBRyxHQUFHO0FBQUUsUUFBTSxJQUFJLE9BQU9BLElBQUcsQ0FBQztBQUFHLEVBQUFBLEdBQUUsSUFBSSxFQUFFLE9BQU8sU0FBUyxXQUFXLENBQUM7QUFBRyxTQUFPO0FBQUc7QUFHaEcsU0FBUyxNQUFNQSxJQUFHLEdBQUc7QUFDMUIsUUFBTSxJQUFJLEVBQUUsR0FBRyxJQUFJLEVBQUUsS0FBSyxHQUFHLElBQUksRUFBRSxRQUFRLEdBQUcsSUFBSSxFQUFFLFNBQVMsTUFBTSxFQUFFLEdBQUcsSUFBSSxFQUFFLFNBQVMsV0FBVyxNQUFNLEtBQUssSUFBSSxLQUFLLElBQUksQ0FBQyxDQUFDLElBQUksT0FBTyxLQUFLLElBQUksS0FBSyxJQUFJLElBQUksR0FBRyxJQUFJLFFBQVEsSUFBSSxPQUFPLElBQUk7QUFDM0wsUUFBTSxJQUFJLElBQUksSUFBSSxFQUFFLEdBQUcsRUFBRSxHQUFHLEVBQUUsR0FBRyxHQUFHLEVBQUUsT0FBTyxHQUFHLEdBQUcsRUFBRSxLQUFLLENBQUMsR0FBRyxJQUFJLEdBQUcsT0FBTyxPQUFPLEVBQUUsT0FBTyxNQUFNLEtBQUssSUFBSSxFQUFFLElBQUksSUFBSSxJQUFJLEdBQUcsR0FBRyxHQUFHLEtBQUssSUFBSSxDQUFDLElBQUksT0FBTyxLQUFLLEVBQUUsUUFBUSxFQUFFLENBQUM7QUFDekssYUFBVyxLQUFLLENBQUMsR0FBRyxDQUFDLEdBQUc7QUFBRSxVQUFNLElBQUksSUFBSSxJQUFJLElBQUksSUFBSSxLQUFLLElBQUksSUFBSSxJQUFJLEtBQUssRUFBRSxHQUFHLElBQUksQ0FBQyxPQUFPLEdBQUcsT0FBTyxNQUFNLEtBQUssSUFBSSxHQUFHLEtBQUssSUFBSSxJQUFJLElBQUksS0FBSyxFQUFFLENBQUMsSUFBSSxPQUFPLEdBQUcsSUFBSSxNQUFNLENBQUM7QUFBRyxJQUFBQSxHQUFFLElBQUksT0FBTyxJQUFJLEdBQUcsSUFBSSxDQUFDLE9BQU8sR0FBRyxPQUFPLENBQUMsR0FBRyxHQUFHLElBQUksQ0FBQyxHQUFHLENBQUMsS0FBSyxNQUFNLEtBQUssQ0FBQztBQUFHLElBQUFBLEdBQUUsSUFBSSxTQUFTLElBQUksR0FBRyxJQUFJLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxDQUFDLENBQUMsR0FBRyxDQUFDO0FBQUEsRUFBRztBQUM1UyxFQUFBQSxHQUFFLElBQUksU0FBUyxHQUFHLENBQUM7QUFBRyxNQUFJLEtBQUssR0FBRztBQUFFLFVBQU0sSUFBSyxJQUFJLE1BQU8sR0FBRyxJQUFJLElBQUksT0FBTyxJQUFJLE9BQU8sSUFBSSxNQUFNLEtBQUssSUFBSSxRQUFRLE9BQU87QUFBRyxJQUFBQSxHQUFFLElBQUksVUFBVSxJQUFJLEdBQUcsSUFBSSxHQUFHLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxJQUFJLElBQUksSUFBSSxDQUFDLEdBQUcsQ0FBQyxHQUFHLEdBQUcsQ0FBQyxHQUFHLE1BQU0sQ0FBQztBQUFBLEVBQUc7QUFDOU0sTUFBSSxLQUFLLEVBQUcsQ0FBQUEsR0FBRSxJQUFJLFNBQVMsQ0FBQztBQUFHLE1BQUksS0FBSyxFQUFHLENBQUFBLEdBQUUsSUFBSSxVQUFVLEdBQUcsQ0FBQyxNQUFNLE1BQU0sSUFBSSxDQUFDO0FBQUcsTUFBSSxLQUFLLEVBQUcsQ0FBQUEsR0FBRSxJQUFJLFVBQVUsQ0FBQztBQUFHLE1BQUksS0FBSyxFQUFHLENBQUFBLEdBQUUsSUFBSSxVQUFVLENBQUM7QUFDaEosUUFBTUUsS0FBSSxFQUFFLFFBQVEsQ0FBQyxHQUFHLENBQUMsR0FBRyxLQUFLLElBQUksR0FBRyxJQUFJLEdBQUcsTUFBTSxHQUFHLE9BQU8sT0FBTyxDQUFDLE1BQU1BLEdBQUUsQ0FBQyxHQUFHLElBQUksQ0FBQyxJQUFJLE1BQU0sTUFBTUEsR0FBRSxDQUFDLEdBQUcsSUFBSSxDQUFDLElBQUksTUFBTSxPQUFPLE9BQU8sS0FBSyxJQUFJLElBQUksR0FBRyxJQUFJLElBQUksQ0FBQztBQUFHLEVBQUFGLEdBQUUsSUFBSSxTQUFTLElBQUksQ0FBQztBQUMzTCxNQUFJLEtBQUssR0FBRztBQUFFLFVBQU0sS0FBSyxLQUFLLEVBQUUsU0FBVSxJQUFJLE9BQVEsSUFBSSxRQUFRLE1BQU07QUFBSyxJQUFBQSxHQUFFLElBQUksUUFBUSxJQUFJLElBQUksSUFBSSxHQUFHLE9BQU8sSUFBSSxLQUFLLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxJQUFJLENBQUMsQ0FBQyxDQUFDO0FBQUcsSUFBQUEsR0FBRSxJQUFJLFNBQVMsSUFBSSxJQUFJLElBQUksTUFBTUUsR0FBRSxDQUFDLEdBQUcsSUFBSSxDQUFDLElBQUksT0FBTyxNQUFNLE1BQU1BLEdBQUUsQ0FBQyxHQUFHLElBQUksQ0FBQyxJQUFJLE1BQU0sTUFBTSxHQUFHLEdBQUcsR0FBRyxPQUFPLFFBQVEsSUFBSSxJQUFJLENBQUMsQ0FBQztBQUFBLEVBQUcsTUFBTyxDQUFBRixHQUFFLElBQUksVUFBVSxFQUFFO0FBQy9TLE1BQUksS0FBSyxFQUFHLENBQUFBLEdBQUUsSUFBSSxTQUFTLElBQUksQ0FBQyxHQUFHLEdBQUcsQ0FBQyxHQUFHLE1BQU0sTUFBTSxLQUFLLElBQUksSUFBSSxDQUFDLENBQUM7QUFBRyxNQUFJLEtBQUssR0FBSSxDQUFBQSxHQUFFLElBQUksVUFBVSxJQUFJLElBQUksSUFBSSxHQUFHLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxHQUFHLEtBQUssRUFBRSxRQUFRLEtBQUssTUFBTSxLQUFLLElBQUksSUFBSSxFQUFFLEdBQUcsQ0FBQyxDQUFDLEdBQUcsQ0FBQyxHQUFHLEdBQUcsQ0FBQyxHQUFHLEdBQUc7QUFBRyxNQUFJLEtBQUssR0FBSSxDQUFBQSxHQUFFLElBQUksU0FBUyxFQUFFO0FBQ3RPLE1BQUksS0FBSyxLQUFLLEVBQUUsT0FBUSxZQUFXLEtBQUssQ0FBQyxHQUFHLENBQUMsR0FBRztBQUFFLFVBQU0sSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJLEVBQUUsT0FBTyxDQUFDLEtBQUssQ0FBQyxPQUFPLEdBQUcsT0FBTyxPQUFPLEtBQUssSUFBSSxJQUFJLElBQUksS0FBSyxFQUFFLElBQUksTUFBTSxDQUFDLEdBQUcsSUFBSSxDQUFDLE1BQU0sSUFBSSxFQUFFLENBQUMsSUFBSSxRQUFRLElBQUksTUFBTSxFQUFFLENBQUMsSUFBSSxJQUFJLElBQUk7QUFBRyxJQUFBQSxHQUFFLElBQUksT0FBTyxJQUFJLEdBQUcsSUFBSSxDQUFDLE9BQU8sR0FBRyxNQUFNLENBQUMsR0FBRyxHQUFHLElBQUksQ0FBQyxHQUFHLENBQUMsS0FBSyxNQUFNLEtBQUssQ0FBQztBQUFHLElBQUFBLEdBQUUsSUFBSSxPQUFPLElBQUksR0FBRyxJQUFJLEdBQUcsR0FBRyxJQUFJLENBQUMsR0FBRyxDQUFDLEtBQUssTUFBTSxLQUFLLENBQUM7QUFBRyxJQUFBQSxHQUFFLElBQUksU0FBUyxJQUFJLEdBQUcsSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxHQUFHLEdBQUcsSUFBSSxHQUFHLENBQUMsR0FBRyxDQUFDO0FBQUEsRUFBRztBQUM3WixTQUFPO0FBQ1Q7OztBQzlEQSxJQUFNLE1BQU0sT0FBTyxTQUFTO0FBQTVCLElBQStCRyxPQUFNLE9BQU8sU0FBUztBQUFyRCxJQUF3RCxRQUFRLENBQUMsTUFBTSxNQUFNLElBQUk7QUFFMUUsSUFBTSxJQUFJLEVBQUUsT0FBTyxHQUFHLE1BQU0sQ0FBQyxHQUFHLEtBQUssTUFBTSxPQUFPLElBQUksS0FBSyxNQUFNLE9BQU8sSUFBSSxNQUFNLEdBQUcsUUFBUSxJQUFJLE1BQU0sR0FBRyxLQUFLLEVBQUUsTUFBTSxDQUFDLEdBQUcsT0FBTyxHQUFHLEdBQUcsS0FBSyxNQUFNLE9BQU8sSUFBSSxNQUFNLE1BQU0sUUFBUSxJQUFJLEtBQUssS0FBSyxLQUFLLE9BQU8sTUFBTSxDQUFDLEdBQUcsUUFBUSxHQUFHLE1BQU0sQ0FBQyxHQUFHLEtBQUssTUFBTSxPQUFPLEdBQUc7QUFDdlEsSUFBTSxNQUFNLE9BQU8sWUFBWSxTQUFTLElBQUksQ0FBQyxHQUFHLE1BQU0sQ0FBQyxFQUFFLElBQUksQ0FBQyxDQUFDLENBQUM7QUFFekQsSUFBTSxRQUFRLEVBQUUsT0FBTyxXQUFXLE9BQU8sV0FBVyxPQUFPLFdBQVcsUUFBUSxXQUFXLE9BQU8sV0FBVyxRQUFRLFdBQVcsT0FBTyxXQUFXLE1BQU0sV0FBVyxNQUFNLFVBQVU7QUFFakwsU0FBUyxRQUFRQyxJQUFHLEdBQUc7QUFDNUIsTUFBSSxLQUFLO0FBQUcsUUFBTSxJQUFJO0FBQUEsSUFDcEIsSUFBSSxHQUFHO0FBQUUsV0FBSyxHQUFHLENBQUM7QUFBQSxJQUFHO0FBQUEsSUFBRyxJQUFJLENBQUMsTUFBTSxPQUFPLEdBQUcsSUFBSSxFQUFFO0FBQUEsSUFBRyxLQUFLLENBQUMsR0FBRyxHQUFHLE1BQU0sQ0FBQyxHQUFHLElBQUksRUFBRSxHQUFHLENBQUMsR0FBRyxJQUFJLEVBQUU7QUFBQSxJQUMvRixJQUFJLE1BQU0sR0FBRyxHQUFHLEdBQUcsS0FBSyxHQUFHLEtBQUssR0FBRyxLQUFLLEdBQUcsSUFBSSxHQUFHLEdBQUcsTUFBTTtBQUFFLFlBQU0sSUFBSSxFQUFFLEdBQUcsQ0FBQztBQUFHLFVBQUksSUFBSSxLQUFNO0FBQVEsWUFBTSxJQUFJLE1BQU0sUUFBUSxDQUFDLElBQUksSUFBSSxDQUFDLEdBQUcsR0FBRyxDQUFDO0FBQUcsTUFBQUEsR0FBRSxJQUFJLE1BQU0sSUFBSSxHQUFHLElBQUksR0FBRyxJQUFJLElBQUksSUFBSSxJQUFJLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLElBQUksS0FBSyxJQUFJLEdBQUcsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxDQUFDLEdBQUcsR0FBRyxJQUFJO0FBQUEsSUFBRztBQUFBLElBQzlPLEtBQUssR0FBRyxHQUFHLEdBQUcsR0FBRyxNQUFNO0FBQUUsWUFBTSxJQUFJLEVBQUUsSUFBSSxHQUFHLENBQUMsR0FBRyxJQUFJLEVBQUUsSUFBSSxHQUFHLENBQUM7QUFBRyxNQUFBQSxHQUFFLElBQUksT0FBTyxJQUFJLEdBQUcsR0FBRyxDQUFDLEdBQUcsR0FBRyxJQUFJO0FBQUEsSUFBRztBQUFBLElBQ3RHLEtBQUssR0FBRyxHQUFHLEdBQUcsR0FBRyxHQUFHLElBQUksR0FBRyxPQUFPLEdBQUc7QUFBRSxZQUFNLElBQUksRUFBRSxHQUFHLENBQUM7QUFBRyxVQUFJLElBQUksSUFBSyxDQUFBQSxHQUFFLEtBQUssSUFBSSxHQUFHLElBQUksR0FBRyxJQUFJLElBQUksT0FBTyxHQUFHLEdBQUcsR0FBRyxHQUFHLENBQUMsR0FBRyxHQUFHLEdBQUcsR0FBRyxNQUFNLEdBQUcsSUFBSSxDQUFDO0FBQUEsSUFBRztBQUFBO0FBQUEsSUFDckosTUFBTSxHQUFHLEdBQUcsR0FBRyxHQUFHLElBQUksS0FBSztBQUFFLFlBQU0sSUFBSSxFQUFFLEdBQUcsQ0FBQztBQUFHLE1BQUFBLEdBQUUsS0FBSyxJQUFJLElBQUksSUFBSSxLQUFLLElBQUksSUFBSSxNQUFNLElBQUksSUFBSSxDQUFDLEtBQUssS0FBSyxHQUFHLEdBQUcsR0FBRyxHQUFHLElBQUksS0FBSyxDQUFDLEdBQUcsQ0FBQyxNQUFNLE1BQU0sSUFBSSxHQUFHLEdBQUcsR0FBRyxLQUFLLEdBQUcsSUFBSSxDQUFDO0FBQUEsSUFBRztBQUFBLElBQzVLLElBQUksR0FBRyxHQUFHLEdBQUcsR0FBRyxJQUFJLEtBQUssSUFBSSxLQUFLO0FBQUUsUUFBRSxJQUFJLE9BQU8sR0FBRyxJQUFJLE9BQU8sS0FBSyxJQUFJLEtBQUssSUFBSSxJQUFJLEdBQUcsQ0FBQyxJQUFJLE1BQU0sR0FBRyxHQUFHLEtBQUssR0FBRyxHQUFHLENBQUM7QUFBQSxJQUFHO0FBQUEsSUFDeEgsSUFBSSxHQUFHLEdBQUcsR0FBRyxNQUFNLE9BQU8sSUFBSTtBQUFFLFVBQUksRUFBRSxHQUFHLENBQUMsSUFBSSxJQUFLLEdBQUUsS0FBSyxLQUFLLEVBQUUsR0FBRyxFQUFFLElBQUksR0FBRyxHQUFHLENBQUMsR0FBRyxNQUFNLEtBQUssQ0FBQztBQUFBLElBQUc7QUFBQSxFQUNyRztBQUFHLFNBQU87QUFDWjtBQUNBLElBQU0sUUFBUSxDQUFDLEtBQUssTUFBTTtBQUFFLFFBQU0sSUFBSSxNQUFNLENBQUMsS0FBSyxJQUFJLFNBQVMsSUFBSSxJQUFJLEtBQUssSUFBSSxJQUFJLFNBQVMsR0FBRyxLQUFLLE1BQU0sQ0FBQyxDQUFDLEdBQUcsSUFBSSxJQUFJLENBQUMsR0FBRyxJQUFJLElBQUksSUFBSSxDQUFDLEdBQUcsSUFBSSxJQUFJO0FBQUcsU0FBTyxFQUFFLElBQUksQ0FBQyxHQUFHLE1BQU0sSUFBSSxHQUFHLEVBQUUsQ0FBQyxHQUFHLENBQUMsQ0FBQztBQUFHO0FBQ2hNLElBQU0sT0FBTyxDQUFDLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxJQUFJLE1BQU07QUFBRSxXQUFTLElBQUksR0FBRyxJQUFJLEdBQUcsSUFBSyxHQUFFLElBQUksU0FBUyxJQUFJLEtBQUssSUFBSSxJQUFJLElBQUksSUFBSSxDQUFDLElBQUksUUFBUSxJQUFJLEtBQUssS0FBSyxJQUFJLE1BQU0sSUFBSyxJQUFJLElBQUssTUFBTSxHQUFHLElBQUksR0FBRyxLQUFLLElBQUksSUFBSSxJQUFJLENBQUMsSUFBSSxNQUFNLEtBQUssTUFBTSxPQUFPLEtBQUssSUFBSSxJQUFJLEtBQUssSUFBSSxHQUFHLEtBQUssTUFBTSxJQUFJLE9BQU8sS0FBSyxDQUFDLEdBQUcsTUFBTSxHQUFHLEdBQUcsR0FBRztBQUFHLElBQUUsS0FBSyxHQUFHLElBQUksS0FBSyxHQUFHLE1BQU0sR0FBRyxDQUFDLEdBQUcsTUFBTSxJQUFJLEdBQUcsT0FBTyxPQUFPLEtBQUssSUFBSSxJQUFJLEVBQUUsQ0FBQztBQUFHO0FBQ3pYLElBQU0sUUFBUSxDQUFDLEdBQUcsR0FBR0MsS0FBSSxHQUFHLElBQUksSUFBSSxPQUFPLElBQUksTUFBTTtBQUFFLFdBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLO0FBQUUsVUFBTSxJQUFJLElBQUksT0FBTyxJQUFJLE1BQU0sSUFBSUEsTUFBSyxLQUFLLElBQUksQ0FBQyxJQUFJLEtBQUssSUFBSSxLQUFLLEtBQUssSUFBSSxDQUFDLElBQUksS0FBSyxJQUFJLEtBQUssSUFBSSxJQUFJLElBQUksQ0FBQyxJQUFJLEtBQUssSUFBSSxJQUFJLElBQUksT0FBTyxLQUFLLElBQUksSUFBSSxDQUFDLElBQUksS0FBSyxJQUFJLENBQUMsSUFBSTtBQUFLLGVBQVcsS0FBSyxDQUFDLElBQUksQ0FBQyxFQUFHLEdBQUUsSUFBSSxRQUFRLElBQUksS0FBSyxJQUFJLENBQUMsSUFBSSxHQUFHLElBQUksS0FBSyxJQUFJLENBQUMsSUFBSSxNQUFNLEdBQUcsR0FBRyxLQUFLLElBQUksSUFBSSxJQUFJLEtBQUssS0FBSyxPQUFPLEdBQUcsQ0FBQyxNQUFNLE1BQU0sSUFBSSxHQUFHLENBQUM7QUFBQSxFQUFHO0FBQUU7QUFFclosSUFBTSxPQUFPO0FBQUEsRUFDbEIsS0FBSyxHQUFHLEdBQUc7QUFBRSxTQUFLLEdBQUcsS0FBSyxFQUFFLEVBQUUsS0FBSyxJQUFJLEdBQUcsTUFBTSxFQUFFLEdBQUcsSUFBSTtBQUFHLFVBQU0sR0FBRyxFQUFFLEdBQUcsTUFBTSxLQUFLLElBQUk7QUFBQSxFQUFHO0FBQUEsRUFDNUYsTUFBTSxHQUFHLEdBQUdELElBQUc7QUFDYixVQUFNLElBQUksRUFBRSxHQUFHLE1BQU0sRUFBRTtBQUFLLGFBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLO0FBQUUsWUFBTSxPQUFPLEVBQUUsS0FBSyxFQUFFLEtBQUssQ0FBQyxLQUFLLE1BQU0sSUFBSSxNQUFNLE9BQU8sR0FBRyxHQUFHLE9BQU8sT0FBTztBQUFHLFVBQUksS0FBTSxRQUFPLEVBQUUsS0FBSyxDQUFDO0FBQUcsWUFBTSxJQUFJLENBQUMsTUFBTSxLQUFLLElBQUksRUFBRSxDQUFDLElBQUksS0FBSyxJQUFJLElBQUksTUFBTSxJQUFJLEdBQUcsSUFBSSxLQUFLLElBQUksQ0FBQyxNQUFNLE1BQU0sS0FBSyxFQUFFLENBQUMsR0FBRyxJQUFJLEVBQUUsRUFBRSxHQUFHLENBQUMsR0FBRyxNQUFNLEtBQUssTUFBTSxJQUFJLENBQUMsSUFBSSxHQUFHLElBQUksQ0FBQyxJQUFJLENBQUM7QUFBRyxRQUFFLE1BQU0sR0FBRyxHQUFHLEdBQUcsSUFBSTtBQUFHLFlBQU0sSUFBSSxFQUFFLEdBQUcsQ0FBQztBQUFHLFVBQUksSUFBSSxLQUFNO0FBQVUsWUFBTSxJQUFJLEVBQUUsSUFBSSxHQUFHLEdBQUcsQ0FBQztBQUFHLFlBQU1BLElBQUcsRUFBRSxHQUFHLEVBQUUsQ0FBQyxHQUFHLEdBQUcsRUFBRSxDQUFDLEdBQUcsR0FBRyxFQUFFLENBQUMsR0FBRyxLQUFLLE9BQU8sSUFBSSxNQUFNLE1BQU0sS0FBSyxHQUFHLEdBQUcsS0FBSyxHQUFHLE9BQU8sR0FBRyxNQUFNLElBQUksR0FBRyxHQUFHLE9BQU8sSUFBSSxJQUFJLEdBQUcsT0FBTyxDQUFDLENBQUMsS0FBSyxNQUFNLElBQUksR0FBRyxDQUFDLE1BQU0sS0FBSyxJQUFJLEdBQUcsQ0FBQyxLQUFLLE1BQU0sR0FBRyxDQUFDLEVBQUUsQ0FBQyxHQUFHLE1BQU0sT0FBTyxJQUFJLFVBQVUsQ0FBQyxJQUFJLE1BQU0sRUFBRSxDQUFDO0FBQUcsVUFBSSxPQUFPLEVBQUcsR0FBRSxJQUFJLE9BQU8sSUFBSSxLQUFLLElBQUksR0FBRyxJQUFJLE1BQU0sS0FBSyxJQUFJLEdBQUcsSUFBSSxLQUFLLElBQUksTUFBTSxJQUFJLEtBQUssSUFBSSxHQUFHLElBQUksTUFBTSxLQUFLLElBQUksR0FBRyxJQUFJLEtBQUssR0FBRyxLQUFLLEdBQUcsR0FBRztBQUMzeEIsWUFBTUUsUUFBTyxLQUFLLEtBQU0sSUFBSSxJQUFJLFFBQVFBLFFBQVE7QUFBTSxVQUFJLElBQUksS0FBSyxPQUFPLEtBQUssRUFBRSxNQUFNO0FBQUUsY0FBTSxJQUFJLE1BQU0sS0FBSyxJQUFJLElBQUksS0FBSyxFQUFFLElBQUk7QUFBSyxVQUFFLElBQUksUUFBUSxJQUFJLEdBQUcsSUFBSSxDQUFDLEtBQUssSUFBSSxDQUFDLElBQUksS0FBSyxNQUFNLENBQUMsR0FBRyxJQUFJLEdBQUcsSUFBSSxDQUFDLEdBQUcsQ0FBQyxJQUFJLEtBQUssSUFBSSxJQUFJLE1BQU0sSUFBSSxHQUFHLElBQUksQ0FBQyxLQUFLLElBQUksQ0FBQyxJQUFJLEtBQUssTUFBTSxDQUFDLEdBQUcsR0FBRyxHQUFHLEdBQUcsT0FBT0MsTUFBSyxHQUFHO0FBQUEsTUFBRztBQUFBLElBQUU7QUFDNVMsUUFBSSxFQUFFLEtBQU0sVUFBUyxJQUFJLEdBQUcsSUFBSSxHQUFHLEtBQUs7QUFBRSxZQUFNLEtBQUssSUFBSSxLQUFLO0FBQU0sUUFBRSxJQUFJLFNBQVMsSUFBSSxDQUFDLElBQUksR0FBRyxJQUFJLENBQUMsSUFBSSxPQUFPLE9BQU8sS0FBSyxJQUFJLElBQUksQ0FBQyxLQUFLLEVBQUUsTUFBTSxPQUFPLE9BQU8sSUFBSSxJQUFJLENBQUMsR0FBRyxNQUFNLEdBQUcsR0FBRyxNQUFNLENBQUMsTUFBTSxNQUFNLElBQUksR0FBRyxJQUFJO0FBQUEsSUFBRztBQUFBLEVBQUU7QUFBQSxFQUM1TixRQUFRLEdBQUcsR0FBRztBQUFFLFVBQU0sSUFBSSxDQUFDLEtBQUssS0FBSyxLQUFLLE1BQU0sSUFBSSxFQUFFLFFBQVEsRUFBRSxHQUFHLEdBQUcsSUFBSSxFQUFFLElBQUksRUFBRTtBQUFPLFFBQUksS0FBSyxLQUFLLElBQUksR0FBRztBQUFFLFlBQU0sSUFBSSxLQUFPLElBQUksTUFBTSxJQUFJLEVBQUUsRUFBRSxHQUFHLE1BQU0sSUFBSTtBQUFNLFFBQUUsSUFBSSxHQUFHLEdBQUcsUUFBUSxHQUFHLEdBQUc7QUFBRyxRQUFFLEtBQUssR0FBRyxJQUFJLEtBQUssT0FBTyxLQUFLLENBQUMsR0FBRyxLQUFLLEdBQUcsR0FBRyxNQUFNLE9BQU8sR0FBRyxLQUFLLENBQUMsQ0FBQztBQUFBLElBQUc7QUFBRSxNQUFFLEtBQUssT0FBTyxNQUFNLE1BQU0sS0FBSyxDQUFDLEtBQUssS0FBSyxJQUFJLEdBQUcsT0FBTyxPQUFPLEtBQUssSUFBSSxFQUFFLElBQUksR0FBRyxDQUFDO0FBQUcsVUFBTSxHQUFHLEVBQUUsR0FBRyxLQUFLLEtBQUssS0FBSyxDQUFDLEtBQUssTUFBTSxJQUFJLENBQUM7QUFBQSxFQUFHO0FBQUEsRUFDblosTUFBTSxHQUFHLEdBQUc7QUFDVixVQUFNLElBQUksRUFBRTtBQUFLLFFBQUksR0FBRztBQUFFLFlBQU0sSUFBSSxFQUFFLEVBQUUsRUFBRSxHQUFHLEVBQUUsQ0FBQyxHQUFHLEtBQUssRUFBRSxLQUFLLEtBQUssSUFBSSxFQUFFLElBQUksRUFBRSxJQUFJLE9BQU8sS0FBSyxJQUFJLEVBQUUsSUFBSSxFQUFFLElBQUksS0FBSyxLQUFLLEVBQUUsS0FBSyxLQUFLLElBQUksRUFBRSxJQUFJLEVBQUUsSUFBSSxNQUFNLEtBQUssRUFBRSxFQUFFLElBQUksRUFBRTtBQUFHLFFBQUUsSUFBSSxRQUFRLElBQUksS0FBSyxNQUFNLElBQUksR0FBRyxHQUFHLEdBQUcsTUFBTSxDQUFDLE1BQU0sS0FBSyxJQUFJLENBQUM7QUFBRyxRQUFFLElBQUksT0FBTyxFQUFFLEdBQUcsSUFBSSxNQUFNLEVBQUUsR0FBRyxHQUFHLEtBQUssR0FBRyxNQUFNLEdBQUc7QUFBRyxRQUFFLE1BQU0sRUFBRSxHQUFHLEdBQUcsRUFBRSxHQUFHLE1BQU0sSUFBSTtBQUFBLElBQUc7QUFBRSxNQUFFLEtBQUssS0FBSyxLQUFLLE9BQU8sS0FBSyxDQUFDLEdBQUcsS0FBSyxHQUFHLEdBQUcsT0FBTyxPQUFPLEtBQUssSUFBSSxFQUFFLElBQUksQ0FBQyxDQUFDO0FBQUEsRUFBRztBQUFBLEVBQzlaLE1BQU0sR0FBRyxHQUFHO0FBQUUsVUFBTUMsS0FBSSxFQUFFLE9BQU8sU0FBUyxDQUFDO0FBQUcsSUFBQUEsR0FBRSxRQUFRLENBQUMsR0FBRyxNQUFNLEVBQUUsS0FBSyxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxNQUFNLENBQUMsR0FBRyxLQUFLLEdBQUcsR0FBRyxPQUFPLE9BQU8sS0FBSyxJQUFJLEVBQUUsSUFBSSxNQUFNLElBQUksR0FBRyxDQUFDLENBQUM7QUFBRyxVQUFNLE1BQU0sRUFBRSxLQUFLLElBQUksRUFBRSxJQUFJLEVBQUU7QUFBTyxRQUFJLE9BQU9BLEdBQUUsUUFBUTtBQUFFLFlBQU0sTUFBTUEsR0FBRSxJQUFJLEtBQUssQ0FBQyxDQUFDO0FBQUcsVUFBSSxLQUFLLE1BQU0sQ0FBQyxFQUFFLFFBQVEsQ0FBQyxHQUFHLE1BQU07QUFBRSxjQUFNLElBQUksT0FBTyxJQUFJLElBQUksUUFBUSxJQUFJO0FBQUcsWUFBSSxLQUFLLEVBQUc7QUFBUSxjQUFNLElBQUlBLEdBQUUsQ0FBQyxFQUFFLElBQUksQ0FBQyxHQUFHLE1BQU0sSUFBSSxJQUFJLENBQUMsR0FBRyxHQUFHLENBQUMsQ0FBQztBQUFHLFVBQUUsS0FBSyxLQUFLLEdBQUcsT0FBTyxDQUFDLEdBQUcsTUFBTSxHQUFHLEdBQUcsR0FBRztBQUFHLFlBQUksS0FBSyxHQUFHO0FBQUUsWUFBRSxJQUFJLFFBQVEsR0FBR0EsR0FBRSxDQUFDLEdBQUcsR0FBRyxHQUFHLEdBQUcsS0FBSyxDQUFDLEdBQUcsTUFBTSxJQUFJLEdBQUcsR0FBRztBQUFHLFlBQUUsSUFBSUEsR0FBRSxDQUFDLEVBQUUsQ0FBQyxHQUFHQSxHQUFFLENBQUMsRUFBRSxDQUFDLElBQUksTUFBTUEsR0FBRSxDQUFDLEVBQUUsQ0FBQyxHQUFHLElBQUksTUFBTSxJQUFJLENBQUMsQ0FBQztBQUFBLFFBQUc7QUFBQSxNQUFFLENBQUM7QUFBRyxRQUFFLElBQUksUUFBUSxHQUFHLEtBQUssR0FBRyxLQUFLLElBQUksRUFBRSxDQUFDLElBQUksS0FBSyxHQUFHLE9BQU8sUUFBUSxNQUFNLElBQUksR0FBRyxDQUFDLEdBQUcsQ0FBQyxHQUFHLE1BQU0sSUFBSSxHQUFHLEdBQUc7QUFBRyxRQUFFLElBQUksSUFBSSxDQUFDLEdBQUcsSUFBSSxDQUFDLElBQUksS0FBSyxJQUFJLENBQUMsR0FBRyxJQUFJLE1BQU0sQ0FBQyxHQUFHLE1BQU07QUFBQSxJQUFHO0FBQUEsRUFBRTtBQUFBLEVBQ3Z1QixNQUFNLEdBQUcsR0FBRztBQUFFLFVBQU0sSUFBSSxFQUFFLE9BQU87QUFBTSxRQUFJLENBQUMsRUFBRztBQUFRLFVBQU0sSUFBSSxDQUFDLFdBQVcsV0FBVyxXQUFXLFdBQVcsU0FBUyxHQUFHLElBQUksRUFBRSxNQUFNLElBQUksT0FBTyxFQUFFLElBQUksRUFBRSxVQUFVLEdBQUcsR0FBRyxJQUFJLE9BQU8sR0FBRyxJQUFJLEtBQUssQ0FBQyxDQUFDLEVBQUUsSUFBSSxDQUFDLEdBQUcsTUFBTSxJQUFJLEdBQUcsT0FBTyxFQUFFLElBQUksQ0FBQyxDQUFDLEVBQUUsQ0FBQyxHQUFHLENBQUMsQ0FBQztBQUFHLE1BQUUsTUFBTSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsSUFBSSxNQUFNLEVBQUUsQ0FBQyxHQUFHLEtBQUssSUFBSTtBQUFHLE1BQUUsSUFBSSxRQUFRLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxJQUFJLE9BQU8sS0FBSyxJQUFJLEVBQUUsSUFBSSxHQUFHLEdBQUcsRUFBRSxDQUFDLEdBQUcsR0FBRyxRQUFRLE9BQU8sS0FBSyxJQUFJLEVBQUUsSUFBSSxHQUFHLEdBQUcsTUFBTSxNQUFNLENBQUM7QUFBQSxFQUFHO0FBQUEsRUFDcFosTUFBTSxHQUFHLEdBQUc7QUFBRSxVQUFNLElBQUksRUFBRSxPQUFPLFNBQVMsQ0FBQyxHQUFHLElBQUksRUFBRSxFQUFFLElBQUk7QUFBRyxRQUFJLEtBQUssRUFBRSxNQUFNO0FBQUUsUUFBRSxJQUFJLEVBQUUsQ0FBQyxJQUFJLE1BQU0sRUFBRSxDQUFDLElBQUksS0FBSyxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUM7QUFBRyxRQUFFLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLElBQUksTUFBTSxFQUFFLENBQUMsR0FBRyxFQUFFLFdBQVcsRUFBRSxJQUFJLEtBQUssSUFBSSxNQUFNO0FBQUEsSUFBRztBQUFFLFVBQU0sR0FBRyxFQUFFLEdBQUcsS0FBSyxLQUFLLElBQUksQ0FBQyxNQUFNLEtBQUssSUFBSSxDQUFDO0FBQUEsRUFBRztBQUFBLEVBQ2pQLE1BQU0sR0FBRyxHQUFHO0FBQUUsVUFBTSxJQUFJLEVBQUUsT0FBTyxTQUFTLENBQUMsR0FBRyxJQUFJLENBQUMsV0FBVyxXQUFXLFdBQVcsV0FBVyxTQUFTO0FBQUcsUUFBSSxFQUFFLE9BQVEsVUFBUyxJQUFJLEdBQUcsSUFBSSxJQUFJLEtBQUs7QUFBRSxZQUFNLEtBQUssRUFBRSxJQUFJLFFBQVEsSUFBSSxNQUFNLEdBQUcsSUFBSSxNQUFNLEdBQUcsQ0FBQyxHQUFHLElBQUksTUFBTSxHQUFHLEtBQUssSUFBSSxHQUFHLElBQUksSUFBSSxDQUFDLEdBQUcsSUFBSSxPQUFPLEdBQUcsTUFBTSxDQUFDLElBQUksT0FBTyxHQUFHLE1BQU0sQ0FBQztBQUFHLFFBQUUsSUFBSSxRQUFRLEVBQUUsQ0FBQyxJQUFJLEtBQUssSUFBSSxJQUFJLENBQUMsSUFBSSxNQUFNLElBQUksSUFBSSxPQUFPLE9BQU8sS0FBSyxJQUFJLEVBQUUsSUFBSSxJQUFJLENBQUMsR0FBRyxFQUFFLENBQUMsSUFBSSxLQUFLLElBQUksSUFBSSxDQUFDLElBQUksTUFBTSxLQUFLLElBQUksRUFBRSxJQUFJLE1BQU0sQ0FBQyxJQUFJLE1BQU0sQ0FBQyxLQUFLLE1BQU0sRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLENBQUMsR0FBRyxLQUFLLElBQUksRUFBRSxJQUFJLE1BQU0sQ0FBQyxJQUFJLE1BQU0sT0FBTyxHQUFHLE9BQU8sRUFBRSxJQUFJLENBQUMsQ0FBQyxDQUFDO0FBQUEsSUFBRztBQUFFLGVBQVcsQ0FBQyxHQUFHLEdBQUcsR0FBRyxDQUFDLEtBQUssRUFBRSxPQUFPLFVBQVUsQ0FBQyxFQUFHLEdBQUUsSUFBSSxRQUFRLEdBQUcsSUFBSSxNQUFNLEdBQUcsQ0FBQyxFQUFFLElBQUksS0FBSyxHQUFHLEdBQUcsSUFBSTtBQUFHLFVBQU0sR0FBRyxFQUFFLEdBQUcsTUFBTSxLQUFLLEVBQUU7QUFBQSxFQUFHO0FBQUEsRUFDdnFCLE9BQU8sR0FBRyxHQUFHO0FBQ1gsVUFBTSxPQUFPLEtBQUssSUFBSSxFQUFFLE9BQU8sRUFBRSxPQUFPLEdBQUcsSUFBSSxLQUFLLE1BQU0sSUFBSSxJQUFJLEdBQUcsSUFBSyxJQUFJLE9BQVEsTUFBTSxPQUFPLEtBQUssR0FBRyxJQUFJLENBQUMsSUFBSSxLQUFLLElBQUksQ0FBQyxHQUFHLElBQUksSUFBSSxRQUFRLElBQUksTUFBTSxPQUFPLE9BQU8sS0FBSyxLQUFNLENBQUMsSUFBSSxPQUFPLE1BQU8sS0FBSyxFQUFFLElBQUksT0FBTyxPQUFPO0FBQU0sUUFBSSxFQUFFLEtBQU0sR0FBRSxJQUFJLFVBQVUsTUFBTSxJQUFJLEtBQUssSUFBSSxLQUFLLElBQUksSUFBSSxFQUFFLENBQUMsSUFBSSxLQUFLLEdBQUcsR0FBRyxLQUFLLEdBQUcsT0FBTyxPQUFPLEdBQUcsTUFBTSxDQUFDLElBQUksT0FBTyxHQUFHLE1BQU0sQ0FBQyxHQUFHLEtBQUs7QUFDalgsVUFBTUEsS0FBSSxFQUFFLE9BQU8sT0FBTyxDQUFDLEdBQUcsSUFBSSxNQUFNLEtBQUssT0FBTyxJQUFJO0FBQUcsYUFBUyxJQUFJLEdBQUcsSUFBSUEsR0FBRSxRQUFRLElBQUssS0FBSSxJQUFJLE1BQU0sRUFBRyxHQUFFLElBQUksUUFBUUEsR0FBRSxDQUFDLEVBQUUsQ0FBQyxHQUFHQSxHQUFFLENBQUMsRUFBRSxDQUFDLElBQUksTUFBTUEsR0FBRSxDQUFDLEVBQUUsQ0FBQyxHQUFHLEdBQUcsS0FBSyxHQUFHLENBQUMsTUFBTSxNQUFNLElBQUksR0FBRyxDQUFDLE1BQU0sS0FBSyxJQUFJLENBQUM7QUFBRyxRQUFJQSxHQUFFLFVBQVUsRUFBRSxNQUFNO0FBQUUsWUFBTSxJQUFJLE1BQU1BLElBQUcsT0FBTyxJQUFJLElBQUk7QUFBRyxRQUFFLElBQUksVUFBVSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsSUFBSSxPQUFPLEtBQUssSUFBSSxLQUFLLElBQUksRUFBRSxJQUFJLENBQUMsQ0FBQyxJQUFJLE1BQU0sRUFBRSxDQUFDLEdBQUcsR0FBRyxLQUFLLEdBQUcsS0FBSyxDQUFDLEtBQUssTUFBTSxHQUFHLENBQUM7QUFBRyxRQUFFLElBQUksRUFBRSxDQUFDLElBQUksS0FBSyxFQUFFLENBQUMsSUFBSSxNQUFNLEVBQUUsQ0FBQyxHQUFHLGFBQWEsSUFBSSxLQUFLLFFBQVEsQ0FBQyxDQUFDLFNBQVM7QUFBRyxRQUFFLElBQUksS0FBSyxPQUFPLEtBQUssTUFBTSxXQUFXLENBQUMsY0FBYyxNQUFNO0FBQUEsSUFBRztBQUFBLEVBQUU7QUFBQSxFQUN2aEIsTUFBTSxHQUFHLEdBQUc7QUFBRSxVQUFNLElBQUksRUFBRSxPQUFPO0FBQU8sUUFBSSxDQUFDLEVBQUc7QUFBUSxVQUFNLENBQUMsR0FBRyxDQUFDLElBQUksR0FBRyxNQUFNLENBQUMsTUFBTSxDQUFDLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsQ0FBQyxHQUFHLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsQ0FBQyxJQUFJLE9BQU8sS0FBSyxJQUFJLElBQUksS0FBSyxFQUFFLEdBQUcsSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxDQUFDLENBQUMsR0FBR0EsS0FBSSxFQUFFO0FBQUssSUFBQUEsR0FBRSxPQUFPQSxHQUFFLEtBQUssT0FBTyxDQUFDLE1BQU0sRUFBRSxJQUFJLEVBQUUsSUFBSSxHQUFHO0FBQzFPLGVBQVcsS0FBS0EsR0FBRSxNQUFNO0FBQUUsWUFBTSxLQUFLLEVBQUUsSUFBSSxFQUFFLEtBQUs7QUFBSyxVQUFJLElBQUksRUFBRztBQUFVLFVBQUksSUFBSSxHQUFHO0FBQUUsY0FBTSxJQUFJLElBQUksQ0FBQztBQUFHLFVBQUUsSUFBSSxXQUFXLEdBQUcsR0FBRyxHQUFHLE1BQU0sS0FBSyxJQUFJLEVBQUUsSUFBSSxJQUFJLEVBQUUsQ0FBQyxJQUFJLE1BQU0sS0FBSyxLQUFLO0FBQUcsVUFBRSxJQUFJLFVBQVUsRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLElBQUksTUFBTSxFQUFFLENBQUMsR0FBRyxHQUFHLE1BQU0sR0FBRyxLQUFLLEtBQUs7QUFBQSxNQUFHLE9BQU87QUFBRSxjQUFNLElBQUksT0FBTyxJQUFJLEtBQUssR0FBRyxHQUFHLElBQUksSUFBSSxDQUFDO0FBQUcsWUFBSSxFQUFFLElBQUssR0FBRSxJQUFJLFVBQVUsRUFBRSxDQUFDLElBQUksTUFBTSxJQUFJLEdBQUssRUFBRSxDQUFDLElBQUksTUFBTSxNQUFNLElBQUksTUFBTSxJQUFJLEdBQUcsRUFBRSxDQUFDLElBQUksTUFBTSxJQUFJLEtBQUssSUFBSSxHQUFHLElBQUksR0FBRyxHQUFHLEtBQUssQ0FBQyxNQUFNLE1BQU0sSUFBSSxDQUFDO0FBQUEsWUFBUSxHQUFFLElBQUksVUFBVSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsSUFBSSxNQUFNLFFBQVEsQ0FBQyxJQUFJLE1BQU0sRUFBRSxDQUFDLEdBQUcsR0FBRyxFQUFFLElBQUksS0FBSyxHQUFHLEtBQUssQ0FBQyxHQUFHLE1BQU0sSUFBSSxHQUFHLElBQUk7QUFBQSxNQUFHO0FBQUEsSUFBRTtBQUN0akIsUUFBSSxFQUFFLFFBQVFBLEdBQUUsVUFBVyxHQUFFLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLElBQUksTUFBTSxFQUFFLENBQUMsR0FBR0EsR0FBRSxVQUFVLENBQUMsR0FBR0EsR0FBRSxVQUFVLENBQUMsQ0FBQztBQUFHLFVBQU0sT0FBTyxJQUFJLE1BQU0sT0FBTyxLQUFLLElBQUksRUFBRSxJQUFJLEdBQUcsQ0FBQztBQUFHLFFBQUksQ0FBQ0EsR0FBRSxLQUFLLE9BQVEsR0FBRSxJQUFJLFdBQVcsR0FBRyxNQUFNLEdBQUcsTUFBTSxLQUFLLElBQUksRUFBRSxJQUFJLEdBQUcsSUFBSSxNQUFNLEtBQUssS0FBSztBQUM1TyxVQUFNLElBQUksRUFBRSxJQUFJQSxHQUFFO0FBQU8sUUFBSSxLQUFLLEtBQUssSUFBSSxLQUFLO0FBQUUsWUFBTSxJQUFJLElBQUksT0FBTyxJQUFJLElBQUksT0FBTyxPQUFPLElBQUksT0FBTyxNQUFNLEtBQUssSUFBSSxRQUFRO0FBQU0sUUFBRSxJQUFJLFFBQVEsSUFBTSxLQUFLLE1BQU0sR0FBRyxLQUFLLE1BQU0sQ0FBQyxLQUFLLEtBQUssQ0FBQyxHQUFHLENBQUMsR0FBRyxNQUFNLElBQUksR0FBRyxNQUFNLENBQUM7QUFBRyxRQUFFLEtBQUssSUFBTSxLQUFLLE1BQU0sS0FBSyxDQUFDLE1BQU0sS0FBSyxDQUFDLEdBQUcsT0FBTyxDQUFDO0FBQUEsSUFBRztBQUFBLEVBQUU7QUFBQSxFQUN4UixPQUFPLEdBQUcsR0FBRztBQUFFLFVBQU0sSUFBSSxFQUFFLE9BQU8sUUFBUSxDQUFDLEdBQUcsSUFBSSxFQUFFLEtBQUssSUFBSSxFQUFFLElBQUksRUFBRTtBQUFPLFFBQUksQ0FBQyxLQUFLLENBQUMsRUFBRSxPQUFRO0FBQVEsUUFBSSxPQUFPLENBQUMsRUFBRSxJQUFJLENBQUMsR0FBRyxFQUFFLElBQUksQ0FBQyxJQUFJLEtBQUssRUFBRSxJQUFJLENBQUMsQ0FBQztBQUFHLE1BQUUsS0FBSyxRQUFRLENBQUMsR0FBRyxNQUFNO0FBQUUsWUFBTSxLQUFLLEVBQUUsSUFBSSxFQUFFLE1BQU0sR0FBRyxJQUFJLE9BQU8sSUFBSSxJQUFJLFFBQVEsSUFBSTtBQUFHLFVBQUksS0FBSyxFQUFHO0FBQVEsWUFBTUMsS0FBSTtBQUFHLGVBQVMsSUFBSSxHQUFHLElBQUlBLEtBQUksR0FBRyxLQUFLO0FBQUUsY0FBTSxLQUFLLElBQUksT0FBT0EsSUFBRyxJQUFJLElBQUk7QUFBTSxjQUFNLElBQUksQ0FBQyxNQUFNLENBQUMsSUFBSSxLQUFLLENBQUMsR0FBRyxHQUFHLENBQUMsR0FBRyxDQUFDLEdBQUcsS0FBSyxJQUFJLElBQUksS0FBSyxDQUFDLEdBQUcsR0FBRyxDQUFDLElBQUksTUFBTSxDQUFDLEdBQUcsQ0FBQyxJQUFJLEtBQUssSUFBSSxJQUFJLEtBQUssRUFBRSxJQUFJLEtBQUssSUFBSSxLQUFLLENBQUMsR0FBRyxHQUFHLENBQUMsR0FBRyxDQUFDLENBQUM7QUFBRyxVQUFFLEtBQUssRUFBRSxJQUFJLElBQUksR0FBRyxFQUFFLElBQUksSUFBSSxHQUFHLE9BQU8sQ0FBQyxHQUFHLE1BQU0sR0FBRyxHQUFHLEdBQUc7QUFBQSxNQUFHO0FBQUUsVUFBSSxLQUFLLEdBQUc7QUFBRSxVQUFFLElBQUksR0FBRyxDQUFDLEdBQUcsR0FBRyxDQUFDLElBQUksTUFBTSxHQUFHLENBQUMsR0FBRyxJQUFJLEdBQUcsTUFBTSxFQUFFLEtBQUssU0FBUyxJQUFJLE1BQU1GLE1BQUssSUFBSTtBQUFHLFVBQUUsSUFBSSxHQUFHLENBQUMsR0FBRyxHQUFHLENBQUMsSUFBSSxNQUFNLEdBQUcsQ0FBQyxHQUFHLEVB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LEdBQUcsSUFBSSxJQUFJLElBQU0sTUFBTSxDQUFDLEdBQUcsSUFBSSxPQUFPLEtBQUssSUFBSSxJQUFJLElBQUksRUFBRSxJQUFJLEdBQUcsSUFBSSxNQUFNLElBQUk7QUFBSyxRQUFFLElBQUksUUFBUSxHQUFHLElBQUksTUFBTSxHQUFHLEdBQUcsS0FBSyxLQUFLLElBQUksRUFBRSxJQUFJLElBQUksQ0FBQyxJQUFJLE1BQU0sT0FBTyxPQUFPLEdBQUcsTUFBTSxDQUFDLElBQUksT0FBTyxHQUFHLEtBQUssQ0FBQyxHQUFHLENBQUMsTUFBTSxLQUFLLElBQUksQ0FBQztBQUFHLFFBQUUsS0FBSyxHQUFHLElBQUksS0FBSyxHQUFHLEtBQUssQ0FBQyxHQUFHLE1BQU0sSUFBSSxHQUFHLE1BQU0sT0FBTyxHQUFHLE1BQU0sQ0FBQyxJQUFJLE9BQU8sR0FBRyxLQUFLLENBQUMsQ0FBQztBQUFBLElBQUc7QUFDeHBCLGFBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLO0FBQUUsWUFBTSxLQUFLLEVBQUUsSUFBSSxPQUFPLElBQUksS0FBSyxHQUFHLElBQUksSUFBSSxLQUFLLE1BQU0sQ0FBQyxHQUFHLElBQUksRUFBRSxLQUFLLENBQUM7QUFBRyxRQUFFLEtBQUssRUFBRSxDQUFDLEtBQUssSUFBSSxJQUFJLE9BQU8sUUFBUSxFQUFFLENBQUMsSUFBSSxNQUFNLENBQUMsR0FBRyxNQUFNLElBQUksSUFBSSxDQUFDLEdBQUcsS0FBSyxHQUFHLElBQUksQ0FBQyxHQUFHLEtBQUssR0FBRyxHQUFHLE1BQU0sT0FBTyxHQUFHLE1BQU0sQ0FBQyxJQUFJLE9BQU8sR0FBRyxNQUFNLENBQUMsQ0FBQztBQUFBLElBQUc7QUFBRSxRQUFJLEVBQUUsTUFBTSxLQUFLO0FBQUUsUUFBRSxJQUFJLElBQU0sS0FBSyxPQUFPLEVBQUUsR0FBRyxLQUFLLENBQUM7QUFBRyxRQUFFLElBQUksSUFBTSxHQUFLLE9BQU8sbUJBQW1CLEtBQUs7QUFBQSxJQUFHO0FBQUEsRUFBRTtBQUFBLEVBQzlXLEtBQUssR0FBRyxHQUFHO0FBQ1QsVUFBTUQsS0FBSSxFQUFFO0FBQU0sYUFBUyxJQUFJLEdBQUcsSUFBSUEsR0FBRSxRQUFRLElBQUssS0FBSSxJQUFJLE1BQU0sR0FBRztBQUFFLFlBQU0sSUFBSUEsR0FBRSxJQUFJLENBQUMsR0FBRyxJQUFJQSxHQUFFLENBQUMsR0FBRyxJQUFJLEtBQUssTUFBTSxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsQ0FBQztBQUFHLFVBQUksSUFBSSxFQUFHLEdBQUUsSUFBSSxTQUFTLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxLQUFLLEdBQUcsT0FBTyxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsS0FBSyxHQUFHLEdBQUcsQ0FBQyxLQUFLLE1BQU0sRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLENBQUMsR0FBRyxHQUFHLENBQUMsSUFBSSxNQUFNLE1BQU0sR0FBRyxHQUFHLEdBQUc7QUFBQSxJQUFHO0FBQy9SLGFBQVMsSUFBSSxHQUFHLElBQUlBLEdBQUUsUUFBUSxLQUFLLEdBQUc7QUFBRSxZQUFNLElBQUlBLEdBQUUsQ0FBQyxHQUFHLElBQUlBLEdBQUUsSUFBSSxDQUFDLEdBQUcsS0FBSyxFQUFFLENBQUMsSUFBSSxFQUFFLENBQUMsR0FBRyxLQUFLLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxHQUFHLElBQUksS0FBSyxNQUFNLElBQUksRUFBRSxLQUFLLEdBQUcsSUFBSyxJQUFJLElBQUssSUFBSSxJQUFJLElBQUksSUFBSSxJQUFLLElBQUksT0FBUSxLQUFLLElBQUksT0FBTyxPQUFPLElBQUksS0FBSyxJQUFJLEVBQUUsQ0FBQyxJQUFLLEtBQUssSUFBSyxPQUFPLEdBQUcsSUFBSSxFQUFFLENBQUMsSUFBSyxLQUFLLElBQUssT0FBTyxHQUFHLElBQUksUUFBUSxPQUFPLEVBQUUsSUFBSSxFQUFFLENBQUMsS0FBSyxHQUFHLENBQUM7QUFBRyxVQUFJLEtBQUssSUFBSSxDQUFDLElBQUksT0FBTyxJQUFJLFFBQVEsSUFBSSxJQUFLO0FBQVUsWUFBTSxPQUFPLEtBQUssTUFBTSxJQUFJLENBQUMsSUFBSSxHQUFHLElBQUksQ0FBQyxDQUFDLE1BQU0sTUFBTSxHQUFHLEdBQUcsQ0FBQyxLQUFLLE1BQU0sR0FBRyxHQUFHLENBQUMsTUFBTSxNQUFNLElBQUksR0FBRyxDQUFDLE1BQU0sS0FBSyxHQUFHLENBQUMsRUFBRSxLQUFLLE1BQU0sSUFBSSxDQUFDLENBQUM7QUFBRyxRQUFFLE1BQU0sR0FBRyxHQUFHLEdBQUcsT0FBTyxHQUFHLEdBQUc7QUFBRyxVQUFJLFNBQVMsS0FBSyxTQUFTLEVBQUcsR0FBRSxJQUFJLFNBQVMsR0FBRyxHQUFHLEdBQUcsR0FBRyxJQUFJLEdBQUcsSUFBSSxPQUFPLElBQUksT0FBTyxDQUFDO0FBQUEsZUFBWSxTQUFTLEVBQUcsR0FBRSxJQUFJLFFBQVEsR0FBRyxHQUFHLEdBQUcsR0FBRyxJQUFJLEdBQUcsSUFBSSxPQUFPLElBQUksUUFBUSxHQUFHLENBQUM7QUFBQSxlQUFZLFNBQVMsRUFBRyxHQUFFLElBQUksUUFBUSxHQUFHLEdBQUcsR0FBRyxHQUFHLElBQUksS0FBSyxHQUFHLE9BQU8sR0FBRyxDQUFDLEtBQUssTUFBTSxJQUFJLENBQUM7QUFBQSxlQUFZLFNBQVMsRUFBRyxHQUFFLElBQUksU0FBUyxHQUFHLEdBQUcsR0FBRyxHQUFHLEtBQUssR0FBRyxPQUFPLEdBQUcsQ0FBQztBQUFBLFdBQVE7QUFBRSxVQUFFLElBQUksUUFBUSxHQUFHLEdBQUcsR0FBRyxHQUFHLElBQUksR0FBRyxHQUFHLE1BQU0sR0FBRyxDQUFDO0FBQUcsVUFBRSxJQUFJLFNBQVMsSUFBSSxNQUFNLEdBQUcsSUFBSSxLQUFLLEdBQUcsSUFBSSxHQUFHLEdBQUcsTUFBTSxDQUFDO0FBQUEsTUFBRztBQUFBLElBQUU7QUFDbCtCLFVBQU0sSUFBSUEsR0FBRUEsR0FBRSxTQUFTLENBQUM7QUFBRyxRQUFJLEVBQUcsR0FBRSxJQUFJLFVBQVUsRUFBRSxDQUFDLEdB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QVMsQ0FBQyxFQUFHLE1BQUssRUFBRSxJQUFJLENBQUMsS0FBSztBQUFHLFdBQU8sQ0FBQyxLQUFLLEVBQUUsTUFBTSxFQUFFLE1BQU0sQ0FBQztBQUFBLEVBQUcsQ0FBQyxFQUFFLEtBQUssQ0FBQyxHQUFHLE1BQU0sRUFBRSxDQUFDLElBQUksRUFBRSxDQUFDLENBQUMsRUFBRSxNQUFNLEdBQUcsRUFBRTtBQUM1TSxTQUFPLEtBQUssSUFBSSxDQUFDLE1BQU0sRUFBRSxDQUFDLENBQUMsRUFBRSxLQUFLLENBQUMsR0FBRyxNQUFNLEVBQUUsT0FBTyxFQUFFLElBQUksRUFBRSxNQUFNLEdBQUcsQ0FBQztBQUN6RTs7O0FDWE8sU0FBUyxRQUFRO0FBQ3RCLFFBQU0sT0FBTyxDQUFDLEdBQUcsTUFBTSxFQUFFLEdBQUcsTUFBTSxHQUFHLE1BQU0sTUFBTSxHQUFHLE1BQU0sR0FBRyxRQUFRLEdBQUcsT0FBTyxHQUFHLEtBQUssTUFBTSxLQUFLLEdBQUcsSUFBSSxPQUFPLFFBQVEsR0FBRyxTQUFTLENBQUM7QUFDckksbUJBQWlCLGVBQWUsQ0FBQyxNQUFNO0FBQ3JDLFFBQUksSUFBSSxNQUFNLE1BQU07QUFBRSxZQUFNLEtBQUssRUFBRSxVQUFVLElBQUksR0FBRyxLQUFLLEVBQUUsVUFBVSxJQUFJLEdBQUcsSUFBSSxLQUFLLE1BQU0sSUFBSSxFQUFFO0FBQUcsVUFBSSxJQUFJLEdBQUc7QUFBRSxjQUFNLElBQUksS0FBSyxNQUFNLElBQUksRUFBRTtBQUFHLFlBQUksSUFBSSxRQUFRLE1BQU07QUFBRSxjQUFJLElBQUksS0FBSyxJQUFJLElBQUksSUFBSSxHQUFHO0FBQUcsY0FBSSxJQUFJLEtBQUssR0FBSSxLQUFJLElBQUksS0FBSyxLQUFLO0FBQUcsY0FBSSxRQUFRO0FBQUcsY0FBSSxJQUFJLElBQUssS0FBSTtBQUFBLFFBQVM7QUFBRSxZQUFJLE1BQU07QUFBRyxZQUFJLFFBQVE7QUFBQSxNQUFHO0FBQUEsSUFBRTtBQUNyVCxRQUFJLElBQUksRUFBRTtBQUFTLFFBQUksSUFBSSxFQUFFO0FBQUEsRUFDL0IsR0FBRyxFQUFFLFNBQVMsS0FBSyxDQUFDO0FBQ3BCLG1CQUFpQixVQUFVLE1BQU07QUFBRSxVQUFNLElBQUksT0FBTyxVQUFVLElBQUk7QUFBSSxRQUFJLEtBQUssT0FBTztBQUFTLFFBQUksVUFBVSxLQUFLLElBQUksQ0FBQztBQUFHLFVBQU0sSUFBSSxLQUFLLEtBQUssQ0FBQztBQUFHLFFBQUksS0FBSyxJQUFJLE9BQU8sTUFBTSxJQUFJLElBQUssS0FBSTtBQUFTLFFBQUksRUFBRyxLQUFJLE1BQU07QUFBQSxFQUFHLEdBQUcsRUFBRSxTQUFTLEtBQUssQ0FBQztBQUMxTyxRQUFNLE1BQU07QUFBQSxJQUNWO0FBQUEsSUFBTSxLQUFLO0FBQUEsSUFBRyxPQUFPO0FBQUEsSUFDckIsT0FBTztBQUNMLFlBQU0sSUFBSSxJQUFJO0FBQU8sVUFBSSxFQUFHLEtBQUksUUFBUSxLQUFLLElBQUksR0FBRyxJQUFJLENBQUM7QUFDekQsWUFBTSxJQUFJLENBQUMsS0FBSyxPQUFPLElBQUksT0FBTyxJQUFJLE1BQU0sRUFBRSxHQUFHLEtBQUssSUFBSSxHQUFHLElBQUksT0FBTyxJQUFJLEdBQUcsR0FBRyxLQUFLLE9BQU8sSUFBSSxTQUFTLElBQUksTUFBTSxFQUFFLEdBQUcsS0FBSyxJQUFJLEdBQUcsSUFBSSxTQUFTLElBQUksSUFBSSxFQUFFLENBQUM7QUFBRyxVQUFJLE9BQU8sSUFBSSxPQUFPLElBQUksU0FBUyxJQUFJLFFBQVE7QUFDaE4sYUFBTyxLQUFLLENBQUM7QUFBRyxVQUFJLE9BQU8sU0FBUyxFQUFHLFFBQU8sTUFBTTtBQUNwRCxVQUFJLENBQUMsS0FBSyxFQUFFLEtBQUssQ0FBQyxNQUFNLElBQUksQ0FBQyxHQUFHO0FBQUUsYUFBSyxLQUFLLENBQUM7QUFBRyxZQUFJO0FBQU8sWUFBSSxLQUFLLFNBQVMsSUFBSyxNQUFLLE1BQU07QUFBQSxNQUFHO0FBQ2hHLGFBQU8sT0FBTyxPQUFPLENBQUMsR0FBRyxNQUFNLEVBQUUsSUFBSSxDQUFDLEdBQUcsTUFBTSxJQUFJLEVBQUUsQ0FBQyxJQUFJLE9BQU8sTUFBTSxHQUFHLENBQUMsR0FBRyxHQUFHLEdBQUcsQ0FBQyxDQUFDO0FBQUEsSUFDeEY7QUFBQSxFQUNGO0FBQ0EsU0FBTztBQUNUO0FBRU8sU0FBUyxRQUFRLEdBQUcsTUFBTSxLQUFLLFFBQVE7QUFDNUMsUUFBTSxJQUFJLE1BQU0sS0FBSyxLQUFLLEtBQUssS0FBSyxJQUFJLElBQUksSUFBSSxJQUFJLENBQUMsSUFBSSxLQUFLLElBQUksSUFBSSxLQUFLLEtBQUssSUFBSSxDQUFDLEdBQUcsTUFBTSxDQUFDO0FBQy9GLFdBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLO0FBQUUsVUFBTUMsU0FBUSxJQUFJLElBQUksS0FBSyxLQUFLLElBQUksSUFBSTtBQUFNLFFBQUksS0FBSyxDQUFDQSxTQUFRLElBQUksS0FBSyxJQUFJLEdBQUcsTUFBTSxFQUFFLElBQUksR0FBRyxHQUFHQSxTQUFRLElBQUksS0FBSyxJQUFJLEdBQUcsT0FBTyxFQUFFLElBQUksSUFBSSxHQUFHLEtBQUssS0FBSyxJQUFJLEdBQUcsTUFBTSxFQUFFLElBQUksR0FBRyxJQUFJLEdBQUcsSUFBSSxJQUFJLE9BQU8sSUFBSSxDQUFDLENBQUM7QUFBQSxFQUFHO0FBQzNPLFNBQU87QUFDVDs7O0FDekJBLElBQU0sUUFBUTtBQUNQLElBQU0sVUFBVSxDQUFDLE1BQU8sS0FBSyxJQUFJLElBQUksTUFBTSxJQUFJLElBQUksS0FBSyxLQUFLLElBQUksSUFBSSxDQUFDLElBQUksU0FBVSxLQUFLLElBQUksS0FBTTtBQUUxRyxTQUFTLEtBQUssTUFBTSxPQUFPLE9BQU8sS0FBSztBQUNyQyxNQUFJLFNBQVMsU0FBUyxLQUFLLFVBQVUsRUFBRyxRQUFPLEVBQUUsTUFBTSxLQUFLLE9BQU87QUFDbkUsUUFBTSxPQUFPLEtBQUssQ0FBQyxFQUFFLFFBQVFDLFNBQVMsSUFBSSxJQUFJLE9BQVE7QUFDdEQsV0FBUyxJQUFJLEdBQUcsSUFBSSxNQUFNLEtBQUs7QUFDN0IsVUFBTSxLQUFLQSxTQUFRLEtBQUs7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QUFLLElBQUk7QUFBSyxTQUFLLEtBQUs7QUFDL0osYUFBUyxJQUFJLEdBQUcsSUFBSSxHQUFHLEtBQUs7QUFBRSxRQUFFLElBQUksT0FBTyxHQUFHLElBQUksQ0FBQztBQUFHLFlBQU0sSUFBSSxLQUFLLElBQUksSUFBSSxDQUFDLElBQUksR0FBRyxDQUFDLEVBQUUsQ0FBQyxHQUFHLElBQUksQ0FBQyxJQUFJLEdBQUcsQ0FBQyxFQUFFLENBQUMsQ0FBQyxHQUFHLElBQUksS0FBSyxJQUFJLElBQUksS0FBSyxDQUFDLEVBQUUsQ0FBQyxHQUFHLElBQUksS0FBSyxDQUFDLEVBQUUsQ0FBQyxDQUFDLEdBQUcsS0FBSyxJQUFJLE1BQU0sUUFBUTtBQUFPLFdBQUssT0FBTyxNQUFNLEtBQUssT0FBTyxHQUFHLE1BQU0sRUFBRTtBQUFHLFFBQUUsSUFBSSxPQUFPLEdBQUcsSUFBSSxDQUFDO0FBQUcsWUFBTSxLQUFLLEtBQUssSUFBSSxJQUFJLENBQUMsSUFBSSxHQUFHLENBQUMsRUFBRSxDQUFDLEdBQUcsSUFBSSxDQUFDLElBQUksR0FBRyxDQUFDLEVBQUUsQ0FBQyxDQUFDLElBQUksS0FBSyxJQUFJLElBQUksS0FBSyxDQUFDLEVBQUUsQ0FBQyxHQUFHLElBQUksS0FBSyxDQUFDLEVBQUUsQ0FBQyxDQUFDLEtBQUs7QUFBRyxXQUFLLEtBQUssTUFBTSxLQUFLLE9BQVEsT0FBTyxTQUFTLElBQUksS0FBSyxLQUFNLEdBQUcsTUFBTSxHQUFHO0FBQUEsSUFBRztBQUN0YixTQUFLLE1BQU07QUFBTSxhQUFTLElBQUksR0FBRyxJQUFJLEdBQUcsS0FBSztBQUFFLFFBQUUsSUFBSSxPQUFPLEdBQUcsSUFBSSxDQUFDO0FBQUcsV0FBSyxLQUFLLE1BQU0sS0FBSyxNQUFPLElBQUksQ0FBQyxJQUFJLElBQUksR0FBRyxJQUFJLEVBQUUsQ0FBQyxLQUFLLEtBQUssT0FBTyxLQUFNLEdBQUcsTUFBTSxHQUFHO0FBQUEsSUFBRztBQUFFLFNBQUssT0FBTyxLQUFLLElBQUksS0FBSyxNQUFNLEtBQUssRUFBRSxJQUFJO0FBQUEsRUFDL00sT0FBTztBQUFFLFNBQUssTUFBTTtBQUFPLFNBQUssUUFBUTtBQUFNLFNBQUssSUFBSTtBQUFHLFNBQUssS0FBSztBQUFHLFNBQUssS0FBSztBQUFHLFNBQUssT0FBTztBQUFJLFVBQU0sTUFBTTtBQUFHLGFBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLO0FBQUUsUUFBRSxJQUFJLE9BQU8sR0FBRyxJQUFJLENBQUM7QUFBRyxZQUFNLElBQUksSUFBSSxNQUFNLENBQUMsRUFBRSxDQUFDLEdBQUcsSUFBSSxJQUFJLEtBQUssQ0FBQyxFQUFFLENBQUM7QUFBRyxXQUFLLE9BQU8sS0FBSyxJQUFJLElBQUksS0FBSyxTQUFTLElBQUksTUFBTSxLQUFLLE1BQU0sR0FBRztBQUFHLFFBQUUsSUFBSSxPQUFPLEdBQUcsSUFBSSxDQUFDO0FBQUcsV0FBSyxPQUFRLEtBQUssS0FBSyxJQUFJLE1BQU0sQ0FBQyxFQUFFLENBQUMsSUFBSSxJQUFJLEtBQUssQ0FBQyxFQUFFLENBQUMsS0FBSyxLQUFLLEtBQU07QUFBRyxXQUFLLEtBQUssTUFBTSxLQUFLLE1BQU8sS0FBSyxPQUFPLElBQUksR0FBRyxHQUFHLEVBQUUsQ0FBQyxLQUFLLEtBQU0sSUFBSSxNQUFNLEdBQUc7QUFBQSxJQUFHO0FBQUEsRUFBRTtBQUM3YyxRQUFNLElBQUk7QUFDVixNQUFJLE1BQU07QUFDUixVQUFNLE1BQU0sSUFBSSxNQUFNLElBQUksTUFBTSxLQUFLLE1BQU0sS0FBSyxHQUFHO0FBQUcsUUFBSSxJQUFJO0FBQUcsWUFBUSxPQUFPLElBQUksQ0FBQyxHQUFHLE1BQU07QUFBRSxZQUFNLElBQUksRUFBRSxjQUFjLE9BQU8sS0FBSyxLQUFLLE1BQU0sS0FBSyxJQUFJLE9BQU8sSUFBSSxLQUFLLElBQUksTUFBTSxLQUFLLEtBQUssSUFBSSxFQUFFLElBQUksS0FBSyxJQUFJLE1BQU0sS0FBSyxLQUFLLENBQUMsSUFBSSxLQUFLLE1BQU0sR0FBRyxLQUFLLElBQUksTUFBTSxLQUFLLElBQUksR0FBRyxNQUFNLEVBQUUsSUFBSSxLQUFLLElBQUksR0FBRyxHQUFHLEdBQUcsT0FBTyxNQUFNLE9BQU8sS0FBSyxJQUFJLElBQUksS0FBSyxJQUFJLElBQUksS0FBSyxPQUFPLEtBQUssQ0FBQyxJQUFJLElBQUksSUFBSSxLQUFLLE1BQU0sS0FBSyxJQUFJLE9BQU8sSUFBSSxHQUFHLE1BQU0sS0FBSyxDQUFDO0FBQUcsVUFBSSxNQUFNLFNBQVMsSUFBSTtBQUFNLFFBQUUsTUFBTSxZQUFZLEtBQUssTUFBTSxFQUFFLElBQUk7QUFBTSxRQUFFLE1BQU0sZUFBZSxLQUFLLE1BQU0sSUFBSSxJQUFJO0FBQU0sUUFBRSxNQUFNLFlBQVksT0FBTyxLQUFLLE1BQU0sQ0FBQyxJQUFJLElBQUk7QUFBRyxZQUFNLElBQUksRUFBRSxJQUFJLEtBQUssSUFBSSxHQUFHLElBQUksS0FBSyxLQUFLLElBQUksR0FBRyxHQUFHLENBQUMsR0FBRyxLQUFLLElBQUksSUFBSSxPQUFPLElBQUksRUFBRTtBQUFHLFdBQUs7QUFBRyxhQUFPO0FBQUEsSUFBRyxDQUFDO0FBQUEsRUFDOXJCLE9BQU87QUFDTCxXQUFPLFFBQVEsQ0FBQyxHQUFHLE1BQU07QUFBRSxRQUFFLE1BQU0sWUFBWSxFQUFFLE1BQU0sZUFBZSxLQUFLLENBQUMsRUFBRSxNQUFNLFNBQVM7QUFBQSxJQUFJLENBQUM7QUFDbEcsVUFBTSxPQUFPLEtBQUssSUFBSSxDQUFDLE1BQU0sRUFBRSxzQkFBc0IsRUFBRSxNQUFNLENBQUM7QUFBRyxZQUFRLEtBQUssSUFBSSxDQUFDLEdBQUcsT0FBTyxFQUFFLElBQUksSUFBSSxLQUFLLEtBQUssS0FBSyxNQUFNLEtBQUssTUFBTSxPQUFPLEtBQUssT0FBTyxHQUFHLEtBQUssSUFBSSxPQUFPLEtBQUssSUFBSSxDQUFDLElBQUksS0FBSyxPQUFPLElBQUksS0FBSyxJQUFJLEVBQUUsZUFBZSxHQUFHLEVBQUU7QUFBRyxVQUFNLElBQUksRUFBRSxNQUFNLEtBQUssSUFBSSxNQUFNLElBQUksRUFBRSxLQUFLLE1BQU0sSUFBSSxFQUFFLEtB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QyxHQUFHQSxHQUFFLENBQUMsSUFBSSxLQUFLQSxHQUFFLEdBQUdBLEdBQUUsQ0FBQyxHQUFHLE1BQU0sR0FBRztBQUM5SyxNQUFJLEdBQUcsVUFBVSxLQUFLLElBQUksUUFBUSxHQUFHLENBQUMsSUFBSSxJQUFJLEtBQUs7QUFBRSxPQUFHLElBQUk7QUFBTyxPQUFHLElBQUk7QUFBQSxFQUFPLE9BQU87QUFBRSxPQUFHLElBQUksS0FBSyxJQUFJLFFBQVEsR0FBRyxDQUFDLElBQUksT0FBUyxRQUFRLEtBQUssR0FBRyxHQUFHLE9BQU8sR0FBRyxFQUFFO0FBQUcsT0FBRyxJQUFJLEtBQUssSUFBSSxRQUFRLEdBQUcsQ0FBQyxJQUFJLE9BQVEsUUFBUSxLQUFLLEdBQUcsR0FBRyxPQUFPLEdBQUcsRUFBRTtBQUFHLFFBQUksR0FBRyxNQUFNLE1BQU8sU0FBUTtBQUFBLEVBQU07QUFDalIsS0FBRyxJQUFJQSxHQUFFO0FBQUcsS0FBRyxJQUFJLEdBQUcsVUFBVUEsR0FBRSxLQUFLLE1BQU0sSUFBSUEsR0FBRTtBQUFHLFFBQU0sSUFBSSxHQUFHLEdBQUcsT0FBTyxNQUFNLEtBQUssTUFBTSxDQUFDLEdBQUcsR0FBRyxJQUFJLEdBQUcsS0FBSyxLQUFLLElBQUksR0FBRyxPQUFPLEtBQUssSUFBSSxJQUFJLElBQUksSUFBSTtBQUFNLE1BQUksQ0FBQyxLQUFNLFNBQVE7QUFBSSxRQUFNLE9BQU8sR0FBRyxTQUFTLElBQUksS0FBSztBQUN4TixNQUFJLFNBQVMsS0FBTSxRQUFPLElBQUk7QUFBRyxNQUFJLFFBQVEsQ0FBQyxHQUFHLFVBQVUsT0FBTyxPQUFPLE9BQU8sS0FBSyxDQUFDLE9BQU8sSUFBSSxJQUFJLEdBQUc7QUFBRSxXQUFPLElBQUksSUFBSTtBQUFHLFVBQU0sS0FBSyxFQUFFO0FBQUEsRUFBRztBQUM1SSxNQUFJLE9BQU8sRUFBRyxRQUFPLEdBQUcsU0FBUyxJQUFJLE9BQVEsS0FBSyxPQUFRLEdBQUcsSUFBSSxPQUFPLElBQUk7QUFBSSxRQUFNLEtBQUssT0FBTyxJQUFJLEtBQUssSUFBSSxPQUFPLEdBQUcsR0FBRyxJQUFJLE1BQU0sTUFBTTtBQUM1SSxNQUFJLENBQUMsS0FBSyxXQUFXLEtBQUssSUFBSTtBQUFFLFVBQU0sSUFBSSxNQUFNLEtBQUssTUFBTSxDQUFDLEdBQUcsR0FBRyxJQUFJLEdBQUcsSUFBSSxPQUFPLE1BQU0sTUFBTSxJQUFJLENBQUMsR0FBRyxJQUFJLElBQUksQ0FBQyxHQUFHLElBQUksSUFBSSxLQUFLLElBQUksTUFBTSxJQUFJLENBQUMsQ0FBQztBQUFHLE9BQUcsTUFBTSxrQkFBa0IsT0FBTyxFQUFFLElBQUksQ0FBQyxHQUFHLE1BQU0sS0FBSyxNQUFNLElBQUksR0FBRyxFQUFFLENBQUMsR0FBRyxDQUFDLElBQUksR0FBRyxDQUFDLEVBQUUsS0FBSyxHQUFHLENBQUM7QUFBQSxFQUFLO0FBRXZQO0FBQUUsVUFBTSxJQUFJLE9BQU8sSUFBSSxFQUFFLHNCQUFzQixHQUFHLFFBQVEsS0FBSyxXQUFXLEVBQUUsTUFBTSxNQUFNLEVBQUUsU0FBUyxLQUFLQSxHQUFFLElBQUksUUFBUUEsR0FBRSxJQUFJO0FBQU0sUUFBSSxhQUFhLE9BQU87QUFBRSxpQkFBVztBQUFPLFdBQUssVUFBVSxPQUFPLFNBQVMsS0FBSztBQUFBLElBQUc7QUFBQSxFQUFFO0FBR3ZOLFFBQU0sT0FBTyxNQUFNLE1BQU8sSUFBSSxNQUFNLElBQUksRUFBRSxHQUFHLEtBQUs7QUFBRyxPQUFLLEtBQUssSUFBSSxJQUFJLEdBQUcsSUFBSSxFQUFFO0FBQUcsT0FBSyxLQUFLLElBQUksSUFBSSxHQUFHLElBQUksRUFBRTtBQUFHLE1BQUksQ0FBQyxHQUFHLFFBQVE7QUFBRSxNQUFFLE9BQU8sS0FBSyxJQUFJLEtBQUssSUFBSSxJQUFJO0FBQU8sTUFBRSxTQUFTLEtBQUssSUFBSSxLQUFLLElBQUksSUFBSTtBQUFPLFFBQUksSUFBSSxJQUFJO0FBQUUsUUFBRSxRQUFRLEtBQUssS0FBSyxPQUFPO0FBQU8sUUFBRSxVQUFVLEtBQUssS0FBSyxPQUFPO0FBQUEsSUFBTTtBQUFBLEVBQUU7QUFDdFMsUUFBTSxLQUFLLEtBQUssUUFBUUEsR0FBRSxJQUFJLElBQUksTUFBTUEsR0FBRSxJQUFJLEtBQUssR0FBRyxJQUFJLE9BQU87QUFBTyxRQUFNLE9BQU8sSUFBSSxDQUFDO0FBQUcsSUFBRSxJQUFJLEdBQUc7QUFDdEcsUUFBTSxLQUFLLE1BQU0sR0FBRyxHQUFHLEVBQUUsR0FBRyxJQUFJLE1BQU0sRUFBRSxHQUFHLElBQUksR0FBRyxNQUFNLEtBQUssS0FBSyxHQUFHLEdBQUcsRUFBRSxHQUFHLEtBQUssQ0FBQyxNQUFNLE9BQU8sR0FBRyxDQUFDO0FBQUcsSUFBRSxNQUFNO0FBRy9HLFFBQU0sS0FBSyxLQUFLLElBQUksR0FBRyxFQUFFLElBQUksS0FBSyxFQUFFLEdBQUcsS0FBSyxHQUFHO0FBQUcsSUFBRSxLQUFLLElBQUksTUFBTSxRQUFRLEtBQUssTUFBTSxHQUFHLENBQUMsS0FBSyxLQUFLLEdBQUcsR0FBRyxHQUFHLElBQUksSUFBSSxHQUFLLEtBQUssSUFBSSxNQUFNLEtBQUssTUFBTSxJQUFJLEdBQUcsR0FBRyxDQUFDLEdBQUcsQ0FBQyxHQUFHLEdBQUcsQ0FBQyxHQUFHLEdBQUcsR0FBRyxNQUFNLE1BQU0sSUFBSTtBQUFHLElBQUUsUUFBUTtBQUNoTixRQUFNLEtBQUssS0FBSyxJQUFJLEdBQUcsS0FBSyxNQUFNLENBQUMsSUFBSSxDQUFDLEdBQUcsS0FBSyxLQUFLLElBQUksTUFBTSxLQUFLLE1BQU0sQ0FBQyxJQUFJLENBQUM7QUFBRyxXQUFTLElBQUksSUFBSSxLQUFLLElBQUksSUFBSyxLQUFJLEdBQUcsQ0FBQyxJQUFJLEdBQUcsRUFBRyxHQUFFLEtBQUssS0FBSyxDQUFDLEdBQUcsR0FBRyxDQUFDLEdBQUcsSUFBSSxDQUFDLEdBQUcsQ0FBQyxDQUFDO0FBQ3JLLElBQUUsS0FBSyxJQUFJLE1BQU0sT0FBTyxHQUFHLElBQUksR0FBRyxJQUFJLEtBQUssQ0FBQyxLQUFLLEtBQUssR0FBRyxHQUFHLEdBQUcsSUFBSSxHQUFHLEdBQUcsSUFBSSxLQUFLLENBQUMsR0FBRyxDQUFDLEtBQUssTUFBTSxHQUFHLEdBQUcsR0FBRyxHQUFHLE1BQU0sS0FBSyxJQUFJO0FBQzdILElBQUUsSUFBSSxRQUFRLElBQUksR0FBRyxHQUFHLEdBQUcsR0FBRyxHQUFHLENBQUMsR0FBRyxJQUFJLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxHQUFHLEdBQUcsR0FBRyxDQUFDLENBQUM7QUFBRyxJQUFFLE1BQU0sSUFBSSxJQUFJO0FBR3RGLFFBQU0sS0FBSyxHQUFHLElBQUksS0FBSyxRQUFRLEtBQUssSUFBSSxFQUFFLElBQUk7QUFBSSxLQUFHLElBQUksS0FBSyxHQUFHLEdBQUcsT0FBTyxJQUFJLEVBQUU7QUFBRyxNQUFJLEdBQUc7QUFBTSxRQUFNLE9BQU8sU0FBUyxRQUFRLFFBQVEsRUFBRSxLQUFLLFNBQVM7QUFDdkosTUFBSSxNQUFNO0FBQUUsVUFBTUMsS0FBSSxFQUFFLEtBQUssU0FBUyxHQUFHLE9BQU8sS0FBSyxJQUFJLEdBQUdBLEtBQUksQ0FBQztBQUFHLFFBQUksS0FBSyxLQUFLLElBQUksTUFBTSxJQUFJLEtBQUssS0FBSyxHQUFHO0FBQUcsVUFBTSxJQUFJLEtBQUssTUFBTSxJQUFJLEVBQUUsR0FBRyxJQUFJLElBQUksS0FBSyxHQUFHLElBQUksRUFBRSxLQUFLLENBQUMsR0FBRyxJQUFJLEVBQUUsS0FBSyxLQUFLLElBQUlBLElBQUcsSUFBSSxDQUFDLENBQUM7QUFBRyxRQUFJLENBQUMsSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxDQUFDLEdBQUcsR0FBRyxJQUFJLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxHQUFHLENBQUMsSUFBSSxHQUFHLElBQUksQ0FBQztBQUFHLFdBQU8sS0FBSyxNQUFNLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxDQUFDO0FBQUcsT0FBRyxJQUFJLElBQUksS0FBSyxPQUFPLE9BQU8sSUFBSTtBQUFHLE9BQUcsUUFBUSxHQUFHLElBQUksS0FBSztBQUFBLEVBQUssT0FBTztBQUFFLFFBQUksS0FBSztBQUFHLFFBQUlGLE1BQUssR0FBRyxDQUFDO0FBQUcsVUFBTSxJQUFJQSxNQUFLLEdBQUcsSUFBSSxJQUFJLEdBQUcsSUFBSUEsTUFBSyxHQUFHLElBQUksSUFBSTtBQUFHLFdBQU8sS0FBSyxNQUFNLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxJQUFJLEVBQUUsQ0FBQyxDQUFDLEtBQUssS0FBSyxJQUFJLEtBQUssS0FBSztBQUFJLE9BQUcsUUFBUSxLQUFLLElBQUksT0FBTyxDQUFDLElBQUksS0FBSztBQUFBLEVBQUs7QUFDaGtCLEtBQUcsS0FBSyxLQUFLLEdBQUcsSUFBSSxHQUFHLElBQUksT0FBTyxJQUFJLEdBQUcsR0FBRyxFQUFFO0FBQUcsUUFBTSxLQUFLLEVBQUUsQ0FBQyxHQUFHLEtBQUssRUFBRSxDQUFDLEdBQUcsTUFBTSxNQUFNLE1BQU0sR0FBRyxFQUFFLEtBQUssT0FBTyxJQUFJLFFBQVEsT0FBTyxPQUFPLFFBQVEsR0FBRyxDQUFDLElBQUksSUFBSSxNQUFNLFFBQVEsRUFBRSxJQUFJLElBQUksRUFBRSxDQUFDLElBQUksR0FBRyxJQUFJLElBQUksRUFBRTtBQUMxTSxRQUFNLE1BQU0sSUFBSSxNQUFNLE9BQU8sS0FBSyxDQUFDLE9BQU8sS0FBSyxLQUFLLElBQUksQ0FBQyxNQUFNLEtBQUssTUFBTSxJQUFJLENBQUMsR0FBRyxPQUFPLElBQUksQ0FBQyxJQUFJLE9BQU8sS0FBSyxNQUFNLElBQUksQ0FBQyxDQUFDLElBQUksQ0FBQyxNQUFNLEdBQUc7QUFBRyxTQUFPLENBQUMsS0FBSyxLQUFLLENBQUMsR0FBRyxJQUFJLENBQUMsR0FBRyxHQUFHLEVBQUUsR0FBRyxLQUFLLEtBQUssQ0FBQyxHQUFHLElBQUksQ0FBQyxHQUFHLEdBQUcsRUFBRSxDQUFDO0FBQzdNLEtBQUcsTUFBTSxLQUFLLEdBQUcsS0FBSyxHQUFHLEtBQUssTUFBTSxPQUFPLEVBQUUsTUFBTSxNQUFNLEtBQUssQ0FBQyxJQUFJLE1BQU0sR0FBRyxLQUFLLE1BQU0sS0FBSyxHQUFHLEVBQUU7QUFBRyxLQUFHLElBQUksS0FBSyxJQUFJLEVBQUUsQ0FBQyxJQUFJLEdBQUcsQ0FBQyxJQUFJLElBQUksRUFBRSxDQUFDLElBQUksS0FBSyxHQUFHLEdBQUcsRUFBRSxDQUFDLEdBQUcsSUFBSSxFQUFFO0FBQ3JLLFFBQU0sS0FBSyxHQUFHLFNBQVMsS0FBSyxHQUFHLE1BQU0sUUFBUSxHQUFHLFFBQVEsTUFBTSxLQUFLLEtBQUssT0FBTyxHQUFHLE1BQU0sS0FBSyxHQUFHLEVBQUUsS0FBSyxJQUFJLE9BQU8sTUFBTSxHQUFHLEtBQUssR0FBRyxLQUFLLEtBQUs7QUFBRyxNQUFJLE9BQU8sT0FBTyxNQUFNLFNBQVMsU0FBUyxDQUFDLEdBQUcsR0FBRyxNQUFNLEdBQUcsRUFBRSxHQUFHLE1BQU0sR0FBRyxLQUFLLEtBQUssSUFBSSxLQUFLLElBQUksR0FBRyxJQUFJLENBQUMsSUFBSTtBQUMzUCxNQUFJLFNBQVMsS0FBSyxRQUFRLENBQUMsR0FBRyxRQUFRO0FBQUUsUUFBSSxJQUFJO0FBQUcsYUFBUyxJQUFJLEdBQUcsSUFBSSxHQUFHLEtBQUs7QUFBRSxZQUFNLEtBQU0sS0FBSyxJQUFJLFFBQVEsTUFBTztBQUFNLFVBQUksTUFBTSxFQUFFLEtBQUssQ0FBQyxLQUFLLE9BQU8sS0FBSyxJQUFJLE9BQU8sSUFBSSxFQUFHLEtBQUksS0FBSyxJQUFJLEdBQUcsS0FBSyxLQUFLLElBQUksT0FBTyxJQUFJLEtBQUssRUFBRSxDQUFDO0FBQUEsSUFBRztBQUFFLFdBQU8sSUFBSTtBQUFNLFdBQU8sTUFBTSxNQUFNLFNBQVMsSUFBSSxHQUFHO0FBQUEsRUFBRztBQUM3UixNQUFJLEdBQUksUUFBTyxNQUFNLE1BQU0sR0FBRyxNQUFNLEVBQUU7QUFBRyxLQUFHLE1BQU07QUFDbEQsTUFBSSxNQUFNLE1BQU07QUFBRSxVQUFNLElBQUksR0FBRyxJQUFJLEdBQUcsRUFBRSxHQUFHLElBQUksS0FBSyxPQUFPLElBQUksS0FBSyxJQUFJLEtBQUssR0FBRyxFQUFFO0FBQUcsVUFBTSxHQUFHLEVBQUUsR0FBRyxJQUFJLEdBQUcsR0FBRyxJQUFJLEdBQUcsRUFBRSxJQUFJLE9BQU8sTUFBTSxLQUFLLEdBQUcsSUFBSSxLQUFLLEdBQUcsS0FBSyxNQUFNLEdBQUcsR0FBRyxVQUFVLENBQUMsUUFBUSxJQUFJLElBQUksTUFBTSxHQUFHLE1BQU0sS0FBSyxJQUFJLE1BQU0sR0FBRyxHQUFHLE1BQU0sUUFBUSxLQUFLLFNBQVMsS0FBSyxJQUFJLE1BQU0sT0FBTyxHQUFHLFVBQVUsQ0FBQyxNQUFNLENBQUM7QUFBQSxFQUFHO0FBR3JULFFBQU0sS0FBSyxJQUFJLElBQUksSUFBSSxHQUFHLFNBQVMsSUFBSSxPQUFPLE1BQU0sTUFBTSxRQUFRLElBQUksSUFBSSxLQUFLO0FBQVEsTUFBSSxPQUFPLEtBQUssUUFBUSxDQUFDLFFBQVEsSUFBSSxJQUFJLE1BQU0sT0FBTyxPQUFPLEdBQUcsU0FBUztBQUFFLFlBQVEsSUFBSSxNQUFNLEVBQUU7QUFBRyxRQUFJLE9BQU87QUFBSSxRQUFJLENBQUMsR0FBRyxPQUFRLE1BQUs7QUFBQSxFQUFHO0FBQ2hPLFFBQU0sSUFBSSxTQUFTLElBQUksS0FBSyxNQUFNLElBQUksSUFBSSxHQUFHLE9BQU8sTUFBTSxLQUFLLEVBQUUsQ0FBQyxDQUFDLElBQUksTUFBTSxLQUFLLElBQUksSUFBSSxJQUFJLElBQUksT0FBTyxHQUFHLE9BQU8sUUFBUSxLQUFLLElBQUksS0FBSyxJQUFJLEtBQUssTUFBTSxJQUFJLEVBQUU7QUFDOUo7QUFBRSxRQUFJLElBQUk7QUFBSSxRQUFJLE1BQU07QUFBRSxZQUFNLElBQUksS0FBSyxJQUFJLEdBQUcsSUFBSSxLQUFLLEdBQUcsR0FBRyxJQUFJLEtBQUssTUFBTSxDQUFDLEdBQUcsSUFBSSxFQUFFLEtBQUssQ0FBQyxHQUFHLElBQUksRUFBRSxLQUFLLEtBQUssSUFBSSxFQUFFLEtBQUssU0FBUyxHQUFHLElBQUksQ0FBQyxDQUFDO0FBQUcsV0FBSyxJQUFJLEVBQUUsQ0FBQyxHQUFHLEVBQUUsQ0FBQyxHQUFHLElBQUksQ0FBQztBQUFHLFdBQUssSUFBSSxFQUFFLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxJQUFJLENBQUMsSUFBSSxHQUFHLElBQUk7QUFBRyxVQUFJLElBQUksS0FBSyxHQUFHO0FBQUUsYUFBSyxLQUFLLElBQUksQ0FBQztBQUFHLGFBQUssS0FBSyxJQUFJLENBQUM7QUFBQSxNQUFHO0FBQUEsSUFBRSxXQUFXLE1BQU07QUFBRSxXQUFLQSxNQUFLLElBQUksTUFBTSxLQUFLLEVBQUUsQ0FBQyxJQUFJLElBQUksQ0FBQztBQUFHLFdBQUssRUFBRSxJQUFJLE1BQU0sU0FBUyxJQUFJLENBQUM7QUFBQSxJQUFHLE9BQU87QUFBRSxZQUFNLElBQUlBLE1BQUssR0FBRyxJQUFJLElBQUksR0FBRyxJQUFJLEdBQUc7QUFBSSxXQUFLLElBQUksS0FBSyxJQUFJLENBQUMsR0FBRyxFQUFFLENBQUMsSUFBSSxNQUFNLENBQUM7QUFBRyxXQUFLLElBQUksS0FBSyxJQUFJLENBQUMsR0FBRyxFQUFFLENBQUMsR0FBRyxDQUFDO0FBQUEsSUFBRztBQUNqZSxVQUFNLE1BQU0sS0FBSyxNQUFNLEtBQUssSUFBSSxHQUFHLEtBQUssSUFBSSxDQUFDLElBQUk7QUFBRyxVQUFNLEtBQUssSUFBSSxHQUFHLEtBQUssSUFBSTtBQUFHLFFBQUksSUFBSSxPQUFPLEdBQUcsU0FBUyxLQUFLLEtBQUssSUFBSSxHQUFHLElBQUksR0FBRyxFQUFFO0FBQUcsUUFBSSxJQUFJLE9BQU8sR0FBRyxTQUFTLEtBQUssS0FBSyxJQUFJLEdBQUcsSUFBSSxHQUFHLEVBQUU7QUFBRyxVQUFNLElBQUksTUFBTSxJQUFJLEtBQUssTUFBTSxJQUFJLElBQUksSUFBSSxJQUFJLElBQUksRUFBRSxJQUFJO0FBQUksUUFBSSxJQUFJLEtBQUssSUFBSSxHQUFHLElBQUksTUFBTSxJQUFJLEdBQUcsR0FBRyxFQUFFO0FBQUcsUUFBSSxRQUFRLEtBQUssSUFBSSxHQUFHLENBQUMsSUFBSSxLQUFLO0FBQzlVLFVBQU0sS0FBSyxNQUFNLEtBQUssTUFBTSxDQUFDLElBQUksSUFBSSxDQUFDLEdBQUcsR0FBRyxJQUFJLEdBQUcsS0FBSyxLQUFLLElBQUksU0FBUyxJQUFJLElBQUksR0FBRyxJQUFJLElBQUksR0FBRyxFQUFFLENBQUMsR0FBRyxLQUFLLElBQUksSUFBSSxJQUFJLEVBQUUsSUFBSSxPQUFRLE9BQU8sV0FBWSxFQUFFLENBQUMsSUFBSSxDQUFDO0FBQUcsUUFBSSxJQUFJLEtBQUssSUFBSSxLQUFLLElBQUksQ0FBQyxJQUFJLElBQUksS0FBSyxLQUFLLElBQUksR0FBRyxJQUFJLElBQUksRUFBRTtBQUFHLFFBQUksTUFBTSxLQUFLLElBQUksS0FBSyxJQUFJLElBQUksTUFBTSxLQUFLLE1BQU0sSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJLEVBQUUsSUFBSSxFQUFFLE1BQU0sUUFBUSxLQUFLLElBQUksS0FBSyxDQUFDLElBQUksT0FBTyxJQUFJLEdBQUcsRUFBRTtBQUNsVyxVQUFNLE1BQU0sS0FBSyxJQUFJLE1BQU0sT0FBTyxNQUFNLE1BQU0sS0FBSyxJQUFJLE1BQU0sTUFBTSxHQUFHLElBQUksS0FBSyxFQUFFLElBQUksT0FBTyxHQUFHLElBQUksR0FBRyxJQUFJLENBQUMsS0FBSyxPQUFPLElBQUksUUFBUSxPQUFPLE9BQU8sUUFBUSxJQUFJLENBQUMsSUFBSSxJQUFJLE1BQU0sU0FBUyxJQUFJLEVBQUUsSUFBSSxRQUFRLFFBQVEsS0FBSyxLQUFLLElBQUksT0FBTyxNQUFNLEdBQUcsQ0FBQyxJQUFJO0FBQVcsUUFBSSxTQUFTLElBQUksU0FBUyxPQUFPLElBQUksQ0FBQyxHQUFHLE1BQU8sR0FBRyxTQUFTLE1BQU0sQ0FBQyxJQUFJLEtBQUssR0FBRyxNQUFNLENBQUMsR0FBRyxHQUFHLEVBQUUsQ0FBRTtBQUM3VixRQUFJLElBQUksTUFBTTtBQUFFLFlBQU0sSUFBSSxHQUFHLElBQUksSUFBSSxHQUFHLElBQUksQ0FBQyxHQUFHLElBQUksR0FBRyxNQUFNLEdBQUc7QUFBRyxZQUFNLEdBQUcsRUFBRSxHQUFHLElBQUksR0FBRyxHQUFHLElBQUksSUFBSSxHQUFHLElBQUksQ0FBQyxJQUFJLE1BQU0sR0FBRyxJQUFJLEdBQUcsS0FBSyxJQUFJLEtBQUssR0FBRyxNQUFNLEtBQUssTUFBTSxNQUFNLElBQUksT0FBTyxLQUFLLElBQUssTUFBTSxNQUFPLEtBQUssRUFBRSxJQUFJLElBQUksR0FBRyxJQUFJLEdBQUcsR0FBRyxJQUFJLEdBQUcsTUFBTSxJQUFJLE1BQU0sTUFBTSxLQUFLLElBQUksUUFBUSxFQUFFLElBQUksQ0FBQyxLQUFLLENBQUMsR0FBRyxPQUFPLElBQUksT0FBTyxNQUFNLEtBQUssRUFBRSxRQUFRLE1BQU0sSUFBSSxHQUFHLE1BQU0sTUFBTSxLQUFLLElBQUksQ0FBQyxDQUFDLE1BQU0sTUFBTSxHQUFHLEdBQUcsQ0FBQyxLQUFLLE1BQU0sR0FBRyxDQUFDLElBQUksU0FBUyxLQUFLLE9BQU8sQ0FBQyxDQUFDLE9BQU8sT0FBTyxJQUFJLEdBQUcsQ0FBQyxNQUFNLE9BQU8sS0FBSyxJQUFJLEtBQUssQ0FBQyxJQUFJLE1BQU0sR0FBRyxDQUFDLElBQUksT0FBVSxDQUFDO0FBQUEsSUFBRztBQUM3ZixRQUFJLE1BQU0sS0FBSyxNQUFNLElBQUssR0FBRSxLQUFLLElBQUksSUFBSSxHQUFHLElBQUksSUFBSSxHQUFHLElBQUksQ0FBQyxJQUFJLE1BQU0sSUFBSSxHQUFHLENBQUMsS0FBSyxLQUFLLEdBQUcsR0FBRyxHQUFHLE1BQU0sTUFBTSxLQUFLLE1BQU0sTUFBTSxLQUFLLENBQUMsR0FBRyxDQUFDLEdBQUcsTUFBTSxJQUFJLEdBQUcsR0FBRyxHQUFHLE1BQU0sS0FBSyxPQUFPLElBQUksTUFBTSxJQUFJO0FBQUEsRUFBRztBQUNuTSxJQUFFLE1BQU0sRUFBRTtBQUdWLElBQUUsS0FBSyxTQUFTO0FBQUcsV0FBUyxJQUFJLEtBQUssSUFBSSxHQUFHLE9BQU8sQ0FBQyxHQUFHLEtBQUssS0FBSyxJQUFJLE1BQU0sT0FBTyxDQUFDLEdBQUcsS0FBSztBQUFFLFVBQU0sSUFBSSxLQUFLLENBQUM7QUFBRyxRQUFJLENBQUMsRUFBRSxNQUFNLENBQUMsS0FBSyxDQUFDLEtBQUssQ0FBQyxLQUFLLEdBQUcsQ0FBQyxJQUFJLEdBQUcsS0FBSyxLQUFLLElBQUksSUFBSSxDQUFDLElBQUksSUFBSztBQUFVLFVBQU0sSUFBSSxRQUFRLEdBQUcsQ0FBQztBQUFHLE1BQUUsSUFBSSxDQUFDO0FBQUcsU0FBSyxDQUFDLEVBQUUsR0FBRyxFQUFFLEdBQUcsR0FBRyxJQUFJLE1BQU0sTUFBTSxRQUFRLFFBQVEsT0FBTyxHQUFHLE1BQU0sS0FBSyxDQUFDLElBQUksR0FBRyxHQUFHLEtBQUssR0FBRyxDQUFDLENBQUMsR0FBRyxLQUFLLE9BQU8sRUFBRSxNQUFNLENBQUMsRUFBRSxFQUFFLE9BQU8sR0FBRyxDQUFDLEdBQUcsTUFBTSxTQUFTLEdBQUcsR0FBRyxDQUFDLEdBQUcsTUFBTSxDQUFDLE1BQU07QUFBRSxZQUFNLElBQUlBLE1BQUssSUFBSSxJQUFJLENBQUM7QUFBRyxhQUFPLENBQUMsRUFBRSxDQUFDLEdBQUcsRUFBRSxDQUFDLEdBQUcsQ0FBQyxDQUFDO0FBQUEsSUFBRyxHQUFHLEtBQUssTUFBTSxXQUFXLE1BQU0sT0FBTyxRQUFRLEdBQUcsRUFBRSxJQUFJLEtBQUssR0FBRyxDQUFDO0FBQUcsTUFBRSxNQUFNLENBQUM7QUFBQSxFQUFHO0FBQ3JoQixNQUFJLFNBQVMsUUFBUSxLQUFNLFFBQU8sSUFBSSxJQUFJO0FBQUcsTUFBSSxPQUFPLEtBQUssS0FBSyxJQUFJLE9BQU8sT0FBTyxRQUFRLElBQUksSUFBSSxNQUFNLElBQUksUUFBUSxLQUFLLElBQUksRUFBRyxHQUFFLEtBQUssS0FBSyxFQUFFLEdBQUcsQ0FBQyxJQUFJLEdBQUcsSUFBSSxJQUFJLEdBQUcsSUFBSSxDQUFDLElBQUksTUFBTSxJQUFJLENBQUMsR0FBRyxNQUFNLE9BQU8sS0FBSyxJQUFJLEdBQUcsTUFBTSxPQUFPLENBQUM7QUFBRyxNQUFJLElBQUksT0FBTyxJQUFJLEtBQU0sR0FBRSxLQUFLLEtBQUssRUFBRSxHQUFHLENBQUMsSUFBSSxHQUFHLElBQUksS0FBSyxFQUFFLEdBQUcsTUFBTSxlQUFlLENBQUM7QUFDN1QsSUFBRSxRQUFRO0FBQUcsUUFBTSxHQUFHO0FBQUcsU0FBTyxNQUFNLElBQUksRUFBRTtBQUU1QyxNQUFJLE1BQU0sUUFBUSxLQUFLLE1BQU07QUFBRSxXQUFPLE9BQU8sUUFBUSxLQUFLLEtBQUssSUFBSSxNQUFNLElBQUksRUFBRSxJQUFJLE1BQU0sT0FBTztBQUFJLFdBQU8sT0FBTyxPQUFPLE9BQU8sS0FBSztBQUFHLFFBQUksT0FBTyxPQUFPLFVBQVUsSUFBSyxTQUFRLFVBQVUsR0FBRztBQUFBLGFBQVksT0FBTyxLQUFLLFVBQVUsS0FBSyxRQUFRLEdBQUc7QUFBRTtBQUFTLGNBQVEsS0FBSyxJQUFJLEdBQUcsVUFBVSxJQUFJLENBQUM7QUFBQSxJQUFHO0FBQUEsRUFBRTtBQUNyUztBQUNBLElBQU0sUUFBUSxDQUFDLEdBQUcsR0FBRyxHQUFHLEdBQUcsTUFBTSxFQUFFLEtBQUssSUFBSSxJQUFJLElBQUksTUFBTSxJQUFJLE1BQU0sR0FBRyxDQUFDLEtBQUssS0FBSyxHQUFHLEdBQUcsR0FBRyxHQUFHLElBQUksS0FBSyxDQUFDLEdBQUcsQ0FBQyxNQUFNLE1BQU0sSUFBSSxHQUFHLEdBQUcsR0FBRyxLQUFLLEdBQUcsQ0FBQztBQUU5SSxJQUFNLFFBQVEsQ0FBQyxHQUFHLENBQUM7QUFBRyxTQUFTLFFBQVEsSUFBSTtBQUFFLFFBQU0sSUFBSSxRQUFRLEVBQUUsSUFBSSxJQUFJLEdBQUcsSUFBSSxJQUFJLEdBQUcsSUFBSSxHQUFHLElBQUksRUFBRSxHQUFHLElBQUksSUFBSSxLQUFLLENBQUMsT0FBTyxJQUFJLElBQUksS0FBSyxFQUFFLENBQUMsTUFBTSxLQUFLLE9BQU8sSUFBSSxDQUFDLEdBQUcsT0FBTyxFQUFFLENBQUMsSUFBSSxJQUFJLE1BQU0sS0FBSyxPQUFPLElBQUksQ0FBQyxDQUFDLElBQUksQ0FBQyxLQUFLLElBQUksR0FBRyxRQUFRLEdBQUcsSUFBSSxLQUFLLEdBQUcsR0FBRyxJQUFJLEtBQUssSUFBSSxPQUFPLEtBQUs7QUFBSyxRQUFNLENBQUMsTUFBTSxFQUFFLENBQUMsSUFBSSxNQUFNLENBQUMsS0FBSztBQUFHLFFBQU0sQ0FBQyxNQUFNLEVBQUUsQ0FBQyxJQUFJLE1BQU0sQ0FBQyxLQUFLO0FBQUcsU0FBTztBQUFPO0FBQzdXLFNBQVMsUUFBUSxHQUFHLElBQUk7QUFBRSxRQUFNLElBQUksSUFBSSxNQUFNLENBQUMsSUFBSSxXQUFXLFlBQVksSUFBSSxJQUFJLE1BQU8sSUFBSSxPQUFPLElBQUksT0FBTyxLQUFLLElBQUksSUFBSSxJQUFJLElBQUksR0FBRyxJQUFJLElBQUksSUFBSSxDQUFDLElBQUksTUFBTSxJQUFJLEdBQUcsUUFBUTtBQUFLLE1BQUksS0FBSyxJQUFJLE1BQU0sRUFBRSxDQUFDLEdBQUcsSUFBSSxDQUFDLElBQUksTUFBTSxLQUFLLElBQUksQ0FBQyxJQUFJO0FBQUssTUFBSSxLQUFLLElBQUksTUFBTSxFQUFFLENBQUMsSUFBSSxHQUFHLENBQUMsR0FBRyxNQUFNLElBQUksSUFBSSxLQUFLLEtBQUssSUFBSSxJQUFJLEdBQUcsSUFBSTtBQUFLLFFBQU0sSUFBSSxLQUFLLElBQUksT0FBTyxLQUFLO0FBQUssTUFBSSxNQUFNLElBQUksS0FBSyxJQUFJLEtBQUs7QUFBRyxNQUFJLE1BQU0sSUFBSSxLQUFLLElBQUksS0FBSztBQUFHLFNBQU87QUFBSztBQUd4YSxJQUFNLFFBQVEsQ0FBQyxLQUFLLElBQUk7QUFBVSxJQUFNLE1BQU0sTUFBTTtBQUFFLElBQUUsT0FBTyxDQUFDLENBQUMsR0FBRyxPQUFPLEdBQUcsS0FBSyxDQUFDO0FBQUcsTUFBSSxLQUFLO0FBQUcsTUFBSSxJQUFJO0FBQUcsTUFBSSxNQUFNO0FBQU0sT0FBSztBQUFHO0FBQ3RJLFNBQVMsT0FBTyxJQUFJLE1BQU07QUFDeEIsTUFBSSxDQUFDLEVBQUUsS0FBSyxRQUFRO0FBQUUsTUFBRSxPQUFPLENBQUMsQ0FBQyxHQUFHLE9BQU8sR0FBRyxLQUFLLENBQUM7QUFBRyxRQUFJLElBQUk7QUFBRyxRQUFJLE1BQU07QUFBQSxFQUFPO0FBQUUsUUFBTSxJQUFJLEVBQUUsS0FBSyxFQUFFLEtBQUssU0FBUyxDQUFDO0FBQUcsTUFBSSxLQUFLO0FBQU0sUUFBTSxPQUFPLElBQUksTUFBTSxDQUFDLElBQUksV0FBVyxZQUFZLElBQUksSUFBSSxNQUFPLElBQUksT0FBTyxNQUFNLE9BQU8sS0FBSyxJQUFJLElBQUksSUFBSSxJQUFJLEdBQUcsSUFBSSxJQUFJLENBQUMsSUFBSTtBQUN4USxNQUFJLFFBQVEsS0FBSyxJQUFJLEtBQUssQ0FBQyxDQUFDLElBQUksS0FBSyxLQUFLLENBQUMsSUFBSSxHQUFHLElBQUksSUFBSSxRQUFRLEtBQUssQ0FBQyxJQUFJLEdBQUcsSUFBSSxJQUFJLEtBQUs7QUFBRSxTQUFLLENBQUMsS0FBSyxDQUFDLEdBQUcsS0FBSyxDQUFDLElBQUksR0FBRyxJQUFJLENBQUM7QUFBRyxRQUFJLE1BQU07QUFBQSxFQUFNLFdBQVcsQ0FBQyxJQUFJLE9BQU8sT0FBTyxPQUFPLElBQUksSUFBSSxHQUFHO0FBQUUsUUFBSSxJQUFJLEtBQUssSUFBSSxHQUFHLElBQUksSUFBSSxLQUFLLENBQUM7QUFBRyxTQUFLLENBQUMsTUFBTSxNQUFNLEtBQUssSUFBSSxJQUFJLElBQUksR0FBRyxLQUFLLElBQUksSUFBSSxJQUFJLE1BQU0sT0FBTyxJQUFJLElBQUksR0FBRztBQUFBLEVBQUc7QUFDM1QsTUFBSSxHQUFHLE9BQVE7QUFBUSxNQUFJLElBQUk7QUFBRSxRQUFJLElBQUksR0FBRyxDQUFDLEdBQUcsQ0FBQyxJQUFJO0FBQUcsV0FBTyxNQUFNLEdBQUc7QUFBRSxZQUFNLElBQUksS0FBSyxNQUFNLEdBQUcsQ0FBQyxJQUFJLEdBQUcsR0FBRyxDQUFDLElBQUksQ0FBQztBQUFHLFVBQUksSUFBSSxLQUFNO0FBQU8sWUFBTyxHQUFHLENBQUMsSUFBSSxLQUFLLElBQUs7QUFBTSxZQUFPLEdBQUcsQ0FBQyxJQUFJLEtBQUssSUFBSztBQUFNLFFBQUUsS0FBSyxLQUFLLENBQUMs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TSxLQUFLLENBQUMsS0FBSyxLQUFLLElBQUksR0FBRyxFQUFFLEtBQUssQ0FBQyxHQUFHLE1BQU0sS0FBSyxDQUFDLElBQUksS0FBSyxDQUFDLENBQUMsRUFBRSxDQUFDO0FBQUcsVUFBSSxNQUFNLFVBQWEsQ0FBQyxFQUFHO0FBQU8sV0FBSyxPQUFPLENBQUM7QUFBRyxVQUFJO0FBQUUsY0FBTUUsTUFBSyxDQUFDO0FBQUcsYUFBSztBQUFBLE1BQUcsUUFBUTtBQUFFLGFBQUssQ0FBQyxLQUFLLEtBQUssQ0FBQyxLQUFLLEtBQUs7QUFBRyxZQUFJLEtBQUssQ0FBQyxJQUFJLEdBQUc7QUFBRSxnQkFBTSxJQUFJLFFBQVEsQ0FBQyxNQUFNLFdBQVcsR0FBRyxNQUFPLEtBQUssQ0FBQyxDQUFDLENBQUM7QUFBRyxlQUFLLElBQUksQ0FBQztBQUFBLFFBQUc7QUFBQSxNQUFFO0FBQUEsSUFBRTtBQUFFO0FBQUEsRUFBUztBQUNuZixTQUFPLE1BQU07QUFBRSxRQUFJLENBQUMsRUFBRztBQUFRLGFBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxJQUFLLEtBQUksRUFBRSxNQUFNLEtBQUssQ0FBQyxDQUFDLEtBQUssS0FBSyxDQUFDLElBQUksS0FBSyxJQUFJLEdBQUc7QUFBRSxRQUFFLE1BQU0sS0FBSyxDQUFDLENBQUMsRUFBRSxLQUFLO0FBQUcsV0FBSyxJQUFJLENBQUM7QUFBQSxJQUFHO0FBQUUsUUFBSSxLQUFLLFFBQVEsUUFBUSxFQUFHLE1BQUs7QUFBQSxFQUFHO0FBQUcsUUFBTSxRQUFRLElBQUksQ0FBQyxLQUFLLEdBQUcsS0FBSyxDQUFDLENBQUM7QUFBRyxPQUFLLFFBQVEsUUFBUTtBQUN0UDtBQUNBLE1BQU07QUFDTixJQUFJLE1BQU0sSUFBSSxPQUFPLEVBQUcsUUFBTyxNQUFNLEVBQUUsSUFBSSxHQUFHLE1BQU0sT0FBTyxTQUFTLElBQUksSUFBSTtBQUFFLFNBQU87QUFBRyxHQUFHLElBQUksUUFBUTtBQUFFLFNBQU87QUFBTyxHQUFHLFFBQVEsU0FBUyxNQUFNOyIsCiAgIm5hbWVzIjogWyJjeCIsICJhdCIsICJ0eCIsICJ0eSIsICJjYW0iLCAiYXQiLCAic3QiLCAiRSIsICJjYW0iLCAiZCIsICJhdCIsICJvcGVuIiwgIkUiLCAibGVuIiwgIkwiLCAiWUVMIiwgIkUiLCAiY3giLCAiYmVhdCIsICJZRUwiLCAiUCIsICJOIiwgImF0IiwgInNjb3JlIiwgImRmIiwgImlkZiIsICJzdGlsbCIsICJzdGFydCIsICJyIiwgImF0IiwgInN0IiwgIlMiLCAicnViIiwgIm1vdmUiLCAic3BvdHMiLCAiVCIsICJoZXJlIiwgInNheSIsICJhdCIsICJ0dXJuIiwgIlAiLCAiVyIsICJ0aXAiLCAic2luY2UiLCAiYnVzeSIsICJvcGVuIiwgInN0YXJ0IiwgIiQiLCAiJCQiLCAid2FsayIsICJQIiwgIm4iLCAibG9hZCIsICJ0Il0KfQo=
