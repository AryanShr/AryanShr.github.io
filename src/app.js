// Scroll is the walk. The page scrolls natively; this file turns the scroll
// position into a place on the map, unrolls the paper that far and draws it.
import { CHAPTERS, L, W, T, at } from './map.js';
import { createEngine, riseAt } from './engine.js';
import { hexRgb, hexLin, mix, clamp, smooth, damp, project, backOut, trs, ground } from './math.js';
import { camera, roll, world } from './view.js';
import { aryan, robot, stride, blend, VERMILION } from './cast.js';
import { S, LIFE, PAINT, painter } from './life.js';
import { initDemos } from './demos.js';
import { initGame } from './game.js';

const root = document.documentElement, $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)];
const query = new URLSearchParams(location.search), cv = $('#stage'), secs = $$('.ch'), panels = secs.map((s) => $('.panel', s)), links = $$('.trail ol a'), mains = ['home', 'about', 'journey', 'skills', 'achievements', 'contact'].map((id) => document.getElementById(id)), plains = $$('.plain');
const wide = matchMedia('(min-width: 900px)'), calm = matchMedia('(prefers-reduced-motion: reduce)'), N = CHAPTERS.length, LAST = N - 1;
const PAL = CHAPTERS.map((c) => hexRgb(c.bg)), idOf = (i) => CHAPTERS[i].id;
const HOLD = [0.2, 0.5, 0.5, 0.45, 0.5, 0.45, 0.4, 0.45, 0.45, 0.5, 0.5, 0.45, 0.8, 0.7, 0.5]; // screens of scroll spent in each chapter
// how far into its panel he stops, and where the robot stands beside him
const STAND = { camp: 7.5, beach: 8.9, machine: 8.4, hands: 8.4, stars: 8.6, swamp: 7.6, ridge: 8.4, river: 5.3, canyon: 4.3, storm: 7.8, jungle: 7.2, camp4: 4.9, city: 6.4, bench: 6.2, edge: 4.6 };
const BOT = { camp: [-1.55, 0.6], beach: [-1.6, 0.6], machine: [1.3, 0.4], hands: [-1.3, 0.4], stars: [-1.3, 0.4], swamp: [-1.3, 0.4], ridge: [-1.25, 0.4], river: [-1.3, 0.3], canyon: [-1.3, 0.1], storm: [1.3, 0.4], jungle: [-1.25, 0.4], camp4: [-1.3, 0.2], city: [-1.3, 0.4], bench: [-3.75, -1.7], edge: [-1.35, 0.2] };
const ALSO = { 6: 'First job: a real backpack', 9: 'Leading the way: he carries the flag' };
// what the robot gains, by place; the workbench only takes it apart and the scarf waits on the ridge
const GAIN = { 1: 'a heartbeat', 2: 'instructions', 3: 'an eye', 4: 'taste', 5: 'a new coat', 6: 'a strong back', 7: 'hands', 8: 'a memory', 9: 'a voice', 10: 'friends', 11: 'a sixth sense', 13: 'a red scarf' }, has = (k) => (k < 12 ? Math.max(0, k) : k < 13 ? 11 : 12);

const st = { paused: calm.matches, clock: 0, wake: 0, s: 0, g: STAND.camp, i: 0, q: 0, react: null, hot: null }, ptr = { x: 0, y: 0, on: false, seen: -9 };
// one camera per chapter: how steeply it looks down, how far it stands to the side, how close it comes
const SHOT = { camp: [0.62, -0.24, 1], beach: [0.62, -0.26, 1], machine: [0.76, -0.32, 1], hands: [0.47, -0.12, 1.04], stars: [0.5, -0.26, 1.02], swamp: [0.7, -0.2, 1], ridge: [0.5, -0.32, 1.02], river: [0.9, -0.14, 1], canyon: [0.52, -0.36, 1.02], storm: [0.6, -0.18, 1], jungle: [0.8, -0.28, 1], camp4: [0.6, -0.14, 1.04], city: [0.46, -0.24, 1.04], bench: [0.5, -0.2, 1.06], edge: [0.66, -0.2, 1.12] };
const view = { span: 16, sx: 0.3, sy: 0, x: 0, z: 9.2, pitch: 0.7, yaw: -0.24 }; let shots = [];
let seat = [0, 0, 0], turned = false; // where the reader is, kept while the layout changes under him
let E = null, vw = 1, vh = 1, cw = 1, ch = 1, cx = 0, dpr = 1, quality = 1, stops = [], covers = [], cam = null;

// ---------- email, assembled here so scrapers do not get it for free ----------
const mail = ['aryanshrivastav603', 'gmail.com'].join('@');
for (const a of $$('[data-mail]')) a.href = 'mailto:' + mail;

secs.forEach((e, i) => { if (i && i < 12) { const n = document.createElement('span'); n.className = 'numeral'; n.setAttribute('aria-hidden', 'true'); n.textContent = i; e.prepend(n); } });

// ---------- layout: measure once, then scrolling is arithmetic ----------
function measure() {
  vh = innerHeight; const desk = wide.matches; vw = root.clientWidth; cw = cv.clientWidth || vw; ch = cv.clientHeight || vh; cx = cv.getBoundingClientRect().left;
  dpr = Math.min(devicePixelRatio || 1, 2); E.size(Math.round(cw * dpr), Math.round(ch * dpr)); const at_ = (x, w, y = 0) => project(E.vp, x, y, -w, cw, ch);
  const left = panels[4].getBoundingClientRect().right + 30 - cx, right = vw - 22 - cx;
  shots = CHAPTERS.map((c) => { const [pitch, yaw, near] = SHOT[c.id], v = { span: 16, sx: desk ? 0.3 : 0, sy: 0, x: 0, z: 9.4, pitch: desk ? pitch : mix(0.76, pitch, 0.5), yaw: desk ? yaw : yaw * 0.62 }, aim = () => E.aim(camera(0, v));
    if (desk) { // the sheet starts right of the words; its near corner may leave the picture, the landscape may not
      const ends = () => [Math.min(at_(-W / 2, 14.5)[0] + 22, at_(-W / 2, 10)[0], at_(-W / 2, 4)[0]), Math.max(at_(5.4, 5)[0], at_(5.4, 9)[0])]; for (let n = 0; n < 7; n++) { aim(); const [a, b] = ends(); v.span = clamp(v.span * ((b - a) / (right - left)), 13, 34); aim(); const [p, q] = ends(); v.sx = clamp(v.sx + (((left + right) / 2 - (p + q) / 2) / cw) * 2, -0.3, 1); }
      v.span = (Math.max(v.span, ch / 92) * 1.06) / near; v.sx += 0.02; for (let n = 0; n < 5; n++) { aim(); v.sy = clamp(v.sy + ((at_(-W / 2 + 1, 0.55)[1] - (ch - 16)) / ch) * 2, -0.8, 0.8); }
    } else for (let n = 0; n < 6; n++) { aim(); const a = at_(-5.7, 6)[0], b = at_(5.7, 6)[0]; v.span = Math.max(12, v.span * ((b - a) / (cw - 10))); aim(); v.sx += ((cw / 2 - (at_(-5.7, 6)[0] + at_(5.7, 6)[0]) / 2) / cw) * 2; v.sy = clamp(v.sy + ((ch * 0.66 - at_(0, 7.4)[1]) / ch) * -2, -0.6, 0.6); }
    return v; }); Object.assign(view, shots[clamp(Math.round(st.s), 0, LAST)]);
  if (desk) {
    const top = 74, low = 22, gap = Math.round(vh * 0.3), geo = panels.map((p, i) => { const h = p.offsetHeight, fits = h <= vh - top - low, t = fits ? (i ? Math.max(top, (vh - h) / 2 + 14) : Math.max(top, (vh - h) / 2)) : vh - low - h, up = i ? gap + Math.max(0, top - 20) + 40 : Math.max(t, top), down = i === LAST ? Math.max(60, vh * 0.28) : gap, H = Math.round(up + h + HOLD[i] * vh + down), sec = secs[i]; sec.style.height = H + 'px'; p.style.marginTop = Math.round(up) + 'px'; p.style.marginBottom = Math.round(down) + 'px'; p.style.setProperty('--t', Math.round(t) + 'px'); const big = sec.querySelector('.numeral'), room = up - Math.max(t, top) - 22; if (big) { big.hidden = room < 90; big.style.fontSize = Math.min(300, room / 0.86) + 'px'; } return { h, t, up, down, H }; });
    const rel = secs.map((e) => e.getBoundingClientRect().top), Y = scrollY; stops = geo.map((g, i) => ({ in: Math.max(0, rel[i] + Y + g.up - Math.max(g.t, top)), out: rel[i] + Y + g.H - g.down - g.h - g.t }));
  } else {
    panels.forEach((p, i) => { p.style.marginTop = p.style.marginBottom = secs[i].style.height = ''; });
    const rel = secs.map((e) => e.getBoundingClientRect().top), Y = scrollY, tops = rel.map((t) => t + Y), next = secs.map((e, i) => (e.nextElementSibling ? e.nextElementSibling.getBoundingClientRect().top + Y : tops[i] + e.offsetHeight)); // in this order: a shorter page may have moved the scroll position
    stops = tops.map((t, i) => { const after = secs[i].previousElementSibling?.classList.contains('plain') && ch < vh ? ch : 0; return { in: i ? t + after - (ch < vh ? ch + (vh - ch) * 0.08 : vh * 0.3) : 0, out: i < LAST ? next[i] - vh * 0.93 : t + secs[LAST].offsetHeight - vh }; }); stops[LAST].out = Math.min(stops[LAST].out, stops[LAST].in + vh * 0.55); stops.forEach((q, i) => { if (q.out < q.in + 40) q.out = q.in + 40; if (i && q.in < stops[i - 1].out + 60) q.in = stops[i - 1].out + 60; });
  }
  // plain pages slide over the map: while they hide it, the walkers skip ahead
  covers = secs.map((e) => { const a = e.nextElementSibling; if (!a?.classList.contains('plain')) return null; let b = a; while (b.nextElementSibling?.classList.contains('plain')) b = b.nextElementSibling; const from = a.getBoundingClientRect().top + scrollY; return { from, to: Math.max(from + 1, b.getBoundingClientRect().bottom + scrollY - vh) }; });
}
// scroll position -> { s: place on the map in chapters, i: chapter held (or being left), q: progress through its hold }
function locate(y) {
  let i = 0; while (i < LAST && y >= stops[i + 1].in) i++; const a = stops[i], b = stops[i + 1];
  if (y <= a.out || !b) return { s: i, i, q: clamp((y - a.in) / (a.out - a.in)), f: 0 };
  const c = covers[i], f = c ? (y < c.from ? 0.28 * clamp((y - a.out) / Math.max(1, c.from - a.out)) : y <= c.to ? 0.28 + 0.22 * ((y - c.from) / (c.to - c.from)) : 0.5 + 0.5 * clamp((y - c.to) / Math.max(1, b.in - c.to))) : clamp((y - a.out) / Math.max(1, b.in - a.out)); return { s: i + f, i, q: 1, f, hid: !!c && y >= c.from && y <= c.to };
}
const travel = (i, f) => { const c = covers[i], a = stops[i].out, b = stops[i + 1].in; return !c ? mix(a, b, f) : f < 0.28 ? mix(a, c.from, f / 0.28) : f <= 0.5 ? mix(c.from, c.to, (f - 0.28) / 0.22) : mix(c.to, b, (f - 0.5) * 2); };
// where a link lands: the first words of the place in view, the map settled behind them
const land = (i) => (!i ? stops[0].in : wide.matches ? mix(stops[i].in, stops[i].out, panels[i].offsetHeight <= vh - 96 ? 0.12 : 0) : stops[i].in + (ch < vh ? (vh - ch) * 0.08 : vh * 0.3));
const place = ([i, q, f]) => (f && i < LAST ? travel(i, f) : mix(stops[i].in, stops[i].out, q));
const reading = () => { let i = 0; secs.forEach((e, k) => { if (e.getBoundingClientRect().top <= innerHeight * 0.5) i = k; }); return i; };
const OLD = { camp: 'home', ridge: 'achievements', edge: 'contact' }; // names these places had before
const anchor = () => { try { const id = decodeURIComponent(location.hash.slice(1)); return id ? document.getElementById(OLD[id] ?? id) : null; } catch { return null; } };

// the main menu follows the page; the row of places on the left only shows while he walks
const menus = [$$('#menu ul a'), $$('.trail .main a')]; let part_ = -1, walking = null;
function follow(near, hid) { const line = ch < vh ? ch + (vh - ch) * 0.3 : vh * 0.45; let k = 0; mains.forEach((e, i) => { if (e.getBoundingClientRect().top <= line) k = i; }); if (k !== part_) { part_ = k; for (const m of menus) m.forEach((a, i) => (i === k ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'))); } const w = k === 2 && !hid && st.s > 0.8 && near < 12; if (w !== walking) { walking = w; root.classList.toggle('walking', w); } }

// ---------- the walk: g is the distance along the whole sheet ----------
const stop = (i, q) => i * L + STAND[idOf(i)] + (q - 0.5) * 0.7, trailOf = (i) => E?.rooms[idOf(i)]?.h.trail;
function walk(g) {
  const i = clamp(Math.floor(g / L), 0, LAST), w = g - i * L, t = trailOf(i); if (!t) return [4, 0, -g]; let k = 0; while (k < t.length - 2 && -t[k + 1][2] < w) k++;
  const a = t[k], b = t[k + 1], u = clamp((w + a[2]) / (a[2] - b[2] || 1)); return [mix(a[0], b[0], u), mix(a[1], b[1], u), -g];
}
const heightAt = (i, x, z) => { const l = E?.rooms[idOf(i)]?.h.lv; if (!l) return 0; const a = clamp(Math.floor((x / W + 0.5) * l.x), 0, l.x - 1), b = clamp(Math.floor((-z / L) * l.w), 0, l.w - 1); return parseInt(l.s[b * l.x + a], 36) * T; };

// ---------- one frame ----------
const played = new Set(), learned = new Map(); let beat = 1 / 60, fine = 0, tries = 0, since = 0, open = 9, last = 0, drawn = 0, slow = 0, lastY = 0, busy = 0, dirty = true, here = -1, look = [0, 0], tx = 0, ty = 0;
const where = $('#where'), heads = panels.map((p, i) => (i ? $('h2', p) : null)); const films_ = panels.map((p) => $('.film', p)); let boom = 0, nearWas = -1; const partsAt = {}; let busyName = -1, nameOff = false, bandOf = -1; const me = { yaw: 0.2, step: 0, v: 0, go: 0, hop: 0, y: 0, sx: 0, side: true }, bot = { x: 0, z: 0, yaw: 0.2, step: 0, k: 0, y: 0, born: -9 }, dot = { x: 0.3, z: -7, hx: 0, hz: -7 }, pen = { u: 0, at: 0, own: false, me: 0 };
export const poke = () => { busy = performance.now() + 5000; dirty = true; };
const turn = (a, b, k, dt) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * (1 - Math.exp(-k * dt)); };

function frame(now) {
  if (!E) return; requestAnimationFrame(frame); if (st.away) { last = now; return; } const y = scrollY, moved = y !== lastY, dt = Math.min(0.05, (now - last) / 1000 || 0.016); if (moved) { poke(); lastY = y; }
  const awake = !st.paused || now < st.wake; if (!awake && !dirty) { last = now; return; } if (now > busy && (now - drawn < 30 || now > busy + 60000)) return; // 30 fps when nobody is doing anything, nothing at all after a minute
  if (awake) st.clock += dt; const T0 = st.clock, held = turned || root.clientWidth !== vw, P = held ? { s: seat[0] + seat[2], i: seat[0], q: seat[1], f: seat[2] } : locate(y); if (!held) seat = [P.i, P.q, P.f]; if (P.hid) { st.s = P.s; st.g = mix(stop(P.i, 1), stop(P.i + 1, 0), P.f); last = now; drawn = now; dirty = false; follow(0, true); if (!root.classList.contains('covered')) root.classList.add('covered', 'plain-page'); root.classList.remove('where', 'under'); busyName = -1; nameOff = false; roll_(); return; } root.classList.remove('covered', 'plain-page'); last = now; drawn = now; dirty = false;
  const goalS = st.paused ? (P.f < 0.5 ? P.i : P.i + 1) : P.s, goalG = st.paused ? stop(goalS, 0.5) : P.f ? mix(stop(P.i, 1), stop(P.i + 1, 0), P.f) : stop(P.i, P.q), was = st.g;
  if (st.paused || Math.abs(goalG - st.g) > L * 2.5) { st.s = goalS; st.g = goalG; } else { st.s = Math.abs(goalS - st.s) < 0.0004 ? goalS : damp(st.s, goalS, 9, dt); st.g = Math.abs(goalG - st.g) < 0.002 ? goalG : damp(st.g, goalG, 9, dt); if (st.g !== goalG) dirty = true; }
  st.i = P.i; st.q = st.paused && P.f >= 0.5 ? 0 : P.q; const s = st.s, near = clamp(Math.round(s), 0, LAST), id = idOf(near), rest = Math.abs(s - near) < 0.05; if (!rest || near !== nearWas) { since = T0; nearWas = near; } const stay = st.paused ? 9 : T0 - since;
  follow(near, false); if (near !== here) arrive(near); if (rest && !st.paused && stay > 0.9 && open > 1 && !played.has(near)) { played.add(near); demos.auto(id); }
  if (open < 1) open = st.paused ? 9 : open + (dt / 2.6) * (st.s > 0.03 ? 6 : 1); const op = open < 1 ? 1 - (1 - smooth(0, 1, open)) ** 1.6 : 1;
  if (!wide.matches || cw < vw) { const i = clamp(Math.floor(s), 0, LAST), f = smooth(0.35, 0.65, s - i), a = PAL[i], b = PAL[Math.min(LAST, i + 1)]; cv.style.backgroundColor = `rgb(${a.map((v, k) => Math.round(mix(v, b[k], f) * 255)).join(' ')})`; }

  { const h = heads[near], r = h?.getBoundingClientRect(), gone = !!r && rest && r.bottom < (wide.matches ? 64 : cw < vw ? 60 : ch + 6); { const top = wide.matches ? [near - 1, near, near + 1].find((k) => { const q = panels[k]?.getBoundingClientRect(); return q && q.top < 64 && q.bottom > 8; }) : undefined, under = top !== undefined; if (nameOff !== under) { nameOff = under; root.classList.toggle('under', under); } if (under && bandOf !== top) { bandOf = top; root.classList.toggle('film-on', !!films_[top]); root.style.setProperty('--band', CHAPTERS[top].bg); } } if (busyName !== (gone ? near : -1)) { busyName = gone ? near : -1; root.classList.toggle('where', gone); if (gone) { where.textContent = CHAPTERS[near].tag ?? $(`.places a[href="#${secs[near].id}"] span:last-child`)?.textContent.split(',')[0] ?? h.textContent; where.style.setProperty('--w', CHAPTERS[near].ink); where.style.setProperty('--i', CHAPTERS[near].bg); } } }

  // the camera sways a little and follows the pointer a little
  { const i = clamp(Math.floor(s), 0, LAST), a = shots[i], b = shots[Math.min(LAST, i + 1)], f = smooth(0.1, 0.9, s - i); for (const k in a) view[k] = mix(a[k], b[k], f); }
  const seen = now / 1000 - ptr.seen, V = { ...view }; tx = damp(tx, ptr.x, 14, dt); ty = damp(ty, ptr.y, 14, dt); if (!st.paused) { V.yaw += Math.sin(T0 * 0.21) * 0.012; V.pitch += Math.sin(T0 * 0.29) * 0.006; if (ptr.on) { V.yaw += (tx / vw - 0.5) * -0.05; V.pitch += (ty / vh - 0.5) * 0.03; } }
  const cs = s + (rest || P.f ? 0 : 0) + (P.f ? 0 : (st.q - 0.5) * 0.02); cam = camera(cs, V); E.aim(cam);
  const wd = world(s, N, -(st.g + 0.2), op), R = wd.roll, rl = roll(s, N, op), up = (z) => riseAt(R, z); E.begin();

  // the shadow of the sheet, then every panel that is in sight
  const z0 = Math.min(6, -(s * L) + 12), z1 = rl.z; E.glow(trs(0.55, -0.35, (z0 + z1) / 2, -Math.PI / 2, 0, 0, W / 2 + 1.0, Math.max(0.1, (z0 - z1) / 2 + 0.4), 1), [0, 0, 0], 1, 3, 0.15, 0.02, 0.33); E.flushFx();
  const lo = Math.max(0, Math.floor(s) - 1), hi = Math.min(LAST, Math.floor(s) + 2); for (let i = lo; i <= hi; i++) if (at(i) > rl.z) E.land(idOf(i), at(i), wd, [W, L]);
  E.glow(trs(0.25, 0.015, rl.z + rl.r * 1.1, -Math.PI / 2, 0, 0, W / 2, rl.r * 1.5, 1), [0.1, 0.14, 0.3], 1, 3, 0.08, 0.9, 0.34);
  E.put('roll', trs(0, rl.r, rl.z, -rl.z / rl.r, 0, 0, W, rl.r, rl.r)); E.flush(id, true);

  // Aryan: follows the walk, turns round when he stops
  const dg = st.g - was, speed = Math.abs(dg) / dt; me.v = damp(me.v, speed, 10, dt); let p, head; const edge = near === LAST && rest && S.line.length > 1;
  if (edge) { const n = S.line.length - 1, goal = Math.max(0, n - 4); pen.me = st.paused ? goal : Math.min(goal, pen.me + dt * 7.5); const i = Math.floor(pen.me), f = pen.me - i, a = S.line[i], b = S.line[Math.min(n, i + 1)]; p = [mix(a[0], b[0], f), 0, mix(a[1], b[1], f) + at(LAST)]; head = Math.atan2(b[0] - a[0], b[1] - a[1]); me.v = pen.me < goal - 0.05 ? 3 : 0; me.step += me.v * dt * 3.2; } else { pen.me = 0; p = walk(st.g); const a = walk(st.g + 0.25), b = walk(st.g - 0.25); head = Math.atan2(a[0] - b[0], a[2] - b[2]) + (dg < 0 ? Math.PI : 0); me.step += Math.min(speed, 9) * dt * 3.0; }
  me.go = damp(me.go, me.v > 0.35 ? 1 : 0, 9, dt); const px = p[0], pz = p[2], fig = 0.8 + 0.22 * clamp((s < 0.3 ? 12 : s - 1) / 10), dip = open < 1 ? backOut(clamp((open - 0.62) / 0.3)) : 1, scr = project(E.vp, px, p[1] + 1, pz, cw, ch); me.sx = scr[0];
  const aim = ptr.on && seen < 20 ? [clamp((tx - cx - scr[0]) / (vw * 0.2), -1, 1), clamp((scr[1] - ty) / (ch * 0.3), -1, 1)] : [-0.5, 0.1]; look = [damp(look[0], aim[0], 7, dt), damp(look[1], aim[1], 7, dt)];
  me.yaw = turn(me.yaw, me.go > 0.5 ? head : V.yaw + 0.1 + look[0] * 0.55, me.go > 0.5 ? 12 : 6, dt); me.y = Math.abs(p[1] - me.y) > 3 ? p[1] : damp(me.y, p[1], 22, dt);
  const R0 = st.react && T0 < st.react.until ? st.react : null, rk = R0 ? smooth(0, 0.16, T0 - R0.at) * (1 - smooth(-0.3, 0, T0 - R0.until)) : 0; let pose = stride(blend('stand', 'stand', 0), me.step, me.go), hop = me.go * Math.abs(Math.sin(me.step)) * 0.07;
  if (near === 1 && rest && !st.paused) { let j = 0; for (let i = 0; i < 3; i++) { const b = ((T0 + i * 1.03) % 3.1) / 1.15; if (T0 - (S.down[i] ?? -99) > 9 && b > 0.5 && b < 1) j = Math.max(j, Math.sin((b - 0.5) * 2 * Math.PI)); } hop += j * 0.75; pose = blend(pose, 'cheer', j * 0.8); }
  if (rk) pose = blend(pose, R0.pose, rk); me.hop = hop; const lead = near >= 9 || near === 0 && s < 0.5;
  if (dip > 0.03) { shade(px, me.y * up(pz), pz, 0.66, 0.5 * (1 - Math.min(0.6, hop))); aryan(E, { x: px, y: me.y * up(pz) + 1.085 * fig * dip + hop, z: pz, yaw: me.yaw, pose, t: st.paused && !awake ? 1 : T0, look, s: fig * Math.max(0.05, dip), pack: near >= 6 || near === 0 && s < 0.5, flag: lead, still: st.paused && !awake }); }

  // the robot: finished at base camp, taken apart on the way back to 2022, rebuilt one lesson at a time
  const f0 = s < 1 ? s : 1, passed = s > near + 0.12, got = learned.has(near) || passed; if (near > 0 && rest && !learned.has(near) && (stay > 1.5 || st.paused)) { learned.set(near, T0); if (GAIN[near]) bot.born = T0; if (!st.paused) poke(); }
  const n = near === 0 ? 12 : near === 1 && s < 1 ? Math.round(mix(12, 0, smooth(0.52, 0.8, f0))) : got ? has(near) : has(near - 1), lies = near === 1 && n < 1 && s > 0.8, off = BOT[id];
  const bench = id === 'bench', wantB = bench && rest && (stay > 0.9 || st.paused) ? 1 : 0; boom = st.paused ? wantB : damp(boom, wantB, wantB ? 3.2 : 7, dt); if (Math.abs(boom - wantB) > 0.003) dirty = true; { let bx, bz; if (edge) { const i = Math.max(0, pen.me - 5.8), k = Math.floor(i), a = S.line[k], b = S.line[Math.min(S.line.length - 1, k + 1)]; bx = mix(a[0], b[0], i - k); bz = mix(a[1], b[1], i - k) + at(LAST); if (pen.me < 1) { bx = px + off[0]; bz = pz + off[1]; } } else if (lies) { bx = walk(L + STAND.beach)[0] + off[0]; bz = -(L + STAND.beach) + off[1]; } else { const b = walk(st.g - 1.75), k = me.go; bx = mix(px + off[0], b[0] - 0.15, k); bz = mix(pz + off[1], b[2], k); }
    const far = Math.hypot(bx - bot.x, bz - bot.z) > 7; const ox = bot.x, oz = bot.z; bot.x = far || st.paused ? bx : damp(bot.x, bx, 9, dt); bot.z = far || st.paused ? bz : damp(bot.z, bz, 9, dt); const v = far ? 0 : Math.hypot(bot.x - ox, bot.z - oz) / dt; bot.k = damp(bot.k, v > 0.4 ? 1 : 0, 9, dt); bot.step += Math.min(v, 9) * dt * 4.2;
    const bi = clamp(Math.floor(-bot.z / L), 0, LAST), hy = Math.max(heightAt(bi, bot.x, bot.z - at(bi)), Math.abs(bot.z - pz) < 1.6 && (id === 'canyon') ? p[1] : 0); bot.y = Math.abs(hy - bot.y) > 3 ? hy : damp(bot.y, hy, 16, dt); bot.yaw = turn(bot.yaw, bot.k > 0.5 ? Math.atan2(bot.x - ox, bot.z - oz) : V.yaw - 0.15 + (n >= 3 ? look[0] * 0.35 : 0), 8, dt);
    const pop = T0 - bot.born, jump = pop < 0.7 ? Math.sin(clamp(pop / 0.7) * Math.PI) * 0.55 : 0, u = open < 1 ? backOut(clamp((open - 0.74) / 0.24)) : 1, day = CHAPTERS[near].id, paint = near >= 5 && n >= 5 ? hexLin(PAINT[day]) : VERMILION; bot.paint = (bot.paint ?? paint).map((c, i) => (st.paused ? paint[i] : damp(c, paint[i], 5, dt)));
    if (u > 0.03) { shade(bot.x, bot.y * up(bot.z), bot.z, 0.6, 0.5); robot(E, { boom, hot: S.part, at: boom > 0.02 ? partsAt : null, x: bot.x, y: bot.y * up(bot.z) + jump, z: bot.z, yaw: bot.yaw, s: mix(1.18, 1.5, boom) * u * (pop < 0.5 ? 1 + 0.18 * Math.sin((pop / 0.5) * Math.PI) : 1), t: T0, n, k: bot.k, step: bot.step, look: n >= 3 ? dotLook(dt) : [0.1, 0], paint: bot.paint, talk: T0 - S.sayAt < 2.4 ? 1 : 0, arms: rk && n >= 7 ? [[-0.5, 0.45, 0.3], [0.5, 0.45, 0.3]] : near === 0 && rest ? [[-0.56, -0.24, 0.14], [0.62, 0.42 + Math.sin(T0 * 6) * 0.08, 0.2]] : undefined }); }
    if (pop > 0 && pop < 0.9) E.glow(trs(bot.x, bot.y * up(bot.z) + 0.05, bot.z, -Math.PI / 2, 0, 0, 0.4 + pop * 1.8, 0.4 + pop * 1.8, 1), [1, 0.78, 0.25], 0, 2, 0.72, 0.2, 0.9 * (1 - pop / 0.9)); }
  E.flush(id);

  // life in the panels around him
  S.tags.length = 0; for (let i = Math.max(0, near - 1); i <= Math.min(LAST, near + 1); i++) { const c = idOf(i); if (!E.rooms[c] || !LIFE[c] || at(i) < rl.z || Math.abs(i - s) > 0.9) continue; const K = painter(E, R); K.set(i); LIFE[c](K, { E, t: T0, still: st.paused, main: i === near && rest && open > 1, stay, him: [px, me.y, pz - at(i)], bot: [bot.x, bot.y, bot.z - at(i)], boom, parts: partsAt, hop, spots: E.rooms[c].h.spots, y: (x, z) => heightAt(i, x, z), walk: (w) => { const q = walk(i * L + w); return [q[0], q[1], -w]; }, dot: c === 'hands' && i === near ? pointer(i, dt) : null }, E); E.flush(c); }
  if (near === LAST && rest) sketch(dt, stay); if (near > 0 && T0 - bot.born < 3.4 && learned.get(near) === bot.born && GAIN[near] && bubble.hidden) S.tags.push({ p: [bot.x, bot.y * up(bot.z) + 2.25, bot.z], text: '+ ' + GAIN[near], kind: 'good' }); if (rest && stay > 3.6 && stay < 7 && ALSO[near] && !st.paused) S.tags.push({ p: [px, me.y * up(pz) + 2.5 * fig / 0.98 + 0.25, pz], text: ALSO[near], kind: 'good' }); hint(near, rest, stay); if (s > 0.5 && s < 0.86) S.tags.push({ p: [px, me.y + 2.75, pz], text: 'Back to 2022' });
  E.flushFx(); hover(now); labels(near, up, T0);
  // drop resolution if the machine cannot keep up with its own display, and try again later
  if (now < busy && dt < 0.05) { slow = slow * 0.96 + (dt > Math.max(beat, 1 / 60) * 1.4 ? 0.04 : 0); fine = slow < 0.08 ? fine + dt : 0; if (slow > 0.6 && quality > 0.5) sharpen(quality * 0.8); else if (fine > 8 && quality < 1 && tries < 2) { tries++; sharpen(Math.min(1, quality * 1.25)); } }
}
const shade = (x, y, z, r, k) => E.glow(trs(x + r * 0.22, y + 0.03, z, -Math.PI / 2, 0, 0, r, r * 0.8, 1), [0.02, 0.02, 0.07], 1, 0, 0.1, 0, k);
// the eye goes a seventh of the way to the pointer each frame, like the real Hover Pointer
const eyeAt = [0, 0]; function dotLook(dt) { const b = project(E.vp, bot.x, bot.y + 1, bot.z, cw, ch), g = ptr.on ? [clamp((ptr.x - cx - b[0]) / (vw * 0.16), -1, 1), clamp((b[1] - ptr.y) / (ch * 0.26), -1, 1)] : [Math.sin(st.clock * 0.6) * 0.6, 0.1], k = 1 - (6 / 7) ** (dt * 60); eyeAt[0] += (g[0] - eyeAt[0]) * k; eyeAt[1] += (g[1] - eyeAt[1]) * k; return eyeAt; }
function pointer(i, dt) { const g = ptr.on && !ptr.blocked && performance.now() / 1000 - ptr.seen < 6 ? ground(cam, ptr.x - cx, ptr.y, cw, ch, 4 * T) : null, a = st.clock * 0.8; dot.hx = g ? clamp(g[0], -5, 5) : 0.6 + Math.sin(a) * 2.6; dot.hz = g ? clamp(g[1] - at(i), -9.6, -2.8) : -6 + Math.sin(a * 1.7) * 1.7; const k = 1 - (6 / 7) ** (dt * 60); dot.x += (dot.hx - dot.x) * k; dot.z += (dot.hz - dot.z) * k; return dot; }

// ---------- the last panel: the visitor draws the next part of the map ----------
const START = [0.6, -4.9]; export const rub = () => { S.line = [[...START, st.clock]]; pen.me = 0; pen.u = 0; pen.own = true; poke(); };
function sketch(dt, stay) {
  if (!S.line.length) { S.line = [[...START, st.clock]]; pen.u = 0; pen.own = false; } const e = S.line[S.line.length - 1]; let to = null; const live = ptr.on && !ptr.blocked && performance.now() / 1000 - ptr.seen < 0.5 ? ground(cam, ptr.x - cx, ptr.y, cw, ch, 0) : null;
  if (live && Math.abs(live[0]) < 6 && live[1] - at(LAST) < -2.2 && live[1] - at(LAST) > -16) { to = [live[0], live[1] - at(LAST)]; pen.own = true; } else if (!pen.own && stay > 0.8 && pen.u < 1) { pen.u = Math.min(1, pen.u + dt / 6); to = [0.6 - 4.7 * Math.sin(pen.u * 4.3) + pen.u * 1.6, -4.9 - pen.u * 4.4 - Math.sin(pen.u * 9) * 0.5]; }
  if (st.paused && !live) return; if (to) { let n = 0, [x, z] = e; while (n++ < 3) { const d = Math.hypot(to[0] - x, to[1] - z); if (d < 0.26) break; x += ((to[0] - x) / d) * 0.24; z += ((to[1] - z) / d) * 0.24; S.line.push([x, z, st.clock]); } while (S.line.length > 330) { S.line.shift(); pen.me = Math.max(0, pen.me - 1); } poke(); }
}

// draw into a corner of the canvas and stretch that corner: its size never changes, so nothing flickers and Safari keeps its picture
function sharpen(q) { quality = q; slow = fine = 0; E.quality = q; cv.style.transform = `scale(${1 / q})`; }
let tidy = () => {}; function arrive(i) { here = i; tidy(); st.react = null; links.forEach((a, k) => { a.classList.toggle('got', k < i - 1); k === i - 1 ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); }); $('meta[name=theme-color]').content = CHAPTERS[i].bg; cv.style.touchAction = i === LAST ? 'none' : ''; demos.enter(idOf(i)); poke(); }

// after a while, one thing that can be pressed says so, until somebody has pressed something here
const pressed = new Set(); let hinted = null;
function hint(near, rest, stay) {
  if (!rest || st.paused || stay < 7 || stay > 13 || pressed.has(near) || st.hot) { hinted = null; return; }
  if (!hinted) { let far = 0; for (const h of spots) { if (h.at !== idOf(near) || !h.run || !h.tip) continue; const w = typeof h.p === 'function' ? h.p() : h.p; if (!w) continue; const q = project(E.vp, w[0], w[1], w[2] + at(near), cw, ch); if (q[0] < cw * 0.42 && wide.matches || q[0] < 40 || q[0] > cw - 70 || q[1] < 110 || q[1] > ch - 90) continue; const d = Math.min(cw * 0.2, Math.hypot(q[0] - me.sx, q[1] - ch * 0.5)); if (d > far) { far = d; hinted = h; } } }
  if (hinted) { const w = typeof hinted.p === 'function' ? hinted.p() : hinted.p; if (w) S.tags.push({ p: [w[0], w[1] + hinted.r * 0.75, w[2] + at(near)], text: (matchMedia('(hover: none)').matches ? 'Tap: ' : 'Click: ') + hinted.tip.toLowerCase(), kind: 'hint' }); }
}

// ---------- words pinned to things on the map ----------
const tags = $('#tags'), bubble = $('#bubble'), pool = [];
function labels(near, up, T0) {
  const px = ch / view.span, kept = [], pins = px > 34 ? S.tags : S.tags.filter((p) => (p.kind && p.kind !== 'more') || (kept.push(p), kept.length < 2)); // small screens: the label that matters and two more
  pins.forEach((p, i) => { const el = (pool[i] ??= tags.appendChild(document.createElement('span'))), q = project(E.vp, ...p.p, cw, ch), w = el.offsetWidth / 2 + 6, x = clamp(q[0] + cx, cx + w, cx + cw - w); if (el.textContent !== p.text) el.textContent = p.text; if (el.className !== p.kind) el.className = p.kind ?? ''; el.hidden = q[1] < (px > 34 ? 24 : 92) || q[1] > ch; el.style.transform = `translate(${x.toFixed(1)}px, ${q[1].toFixed(1)}px) translate(-50%, -100%)`; });
  for (let i = pins.length; i < pool.length; i++) pool[i].hidden = true;
  const a = T0 - S.sayAt, on = S.say && a > 0 && a < (S.sayFor ?? 6) && open > 1; if (bubble.hidden === !!on) bubble.hidden = !on; if (on) { if (bubble.textContent !== S.say) bubble.textContent = S.say; const q = project(E.vp, bot.x, bot.y * up(bot.z) + 2.1, bot.z, cw, ch), k = st.paused ? 1 : backOut(clamp(a / 0.3)), w = bubble.offsetWidth; if (Math.abs(q[0] - me.sx) > 14) me.side = q[0] < me.sx; const left = me.side; bubble.classList.toggle('left', left); bubble.style.transform = `translate(${clamp(left ? q[0] + cx - w + 34 : q[0] + cx - 32, cx + 8, cx + cw - w - 8).toFixed(1)}px, ${Math.max(q[1] - 10, bubble.offsetHeight + 62).toFixed(1)}px) translateY(-100%) scale(${k.toFixed(3)})`; bubble.style.transformOrigin = left ? 'calc(100% - 28px) 100%' : '28px 100%'; }
}

// ---------- things you can press on the map itself ----------
const tip = $('#tip'); let spots = [];
function hover(now) {
  let best = null; if (ptr.on && !ptr.blocked && now / 1000 - ptr.seen < 8) { const near = Math.round(st.s); if (Math.abs(st.s - near) < 0.05) { let d = 1; for (const h of spots) { if (idOf(near) !== h.at) continue; const w = typeof h.p === 'function' ? h.p() : h.p; if (!w) continue; const p = project(E.vp, w[0], w[1], w[2] + at(near), cw, ch), k = Math.hypot(p[0] + cx - ptr.x, p[1] - ptr.y) / ((h.r * ch) / view.span); if (k < d) { d = k; best = { ...h, sx: p[0] + cx, sy: p[1] }; } } } }
  if (best?.key !== st.hot?.key) { st.hot?.over?.(false); best?.over?.(true); root.style.cursor = best?.run ? 'pointer' : ''; } st.hot = best;
  const tag = best?.tip ? best : null; if (tag && tip.textContent !== tag.tip) tip.textContent = tag.tip; if (tip.classList.contains('on') !== !!tag) tip.classList.toggle('on', !!tag);
  if (tag) tip.style.transform = `translate(${Math.round(clamp(tag.sx, cx + 90, cx + cw - 90))}px, ${Math.round(tag.sy - (tag.r * ch) / view.span)}px) translate(-50%, -110%)`;
}
const OFF = '.panel, .bar, .trail, .plain, footer, #pause, .game', move = (e) => { ptr.x = e.clientX; ptr.y = e.clientY; if (!ptr.on) { tx = ptr.x; ty = ptr.y; } ptr.on = true; ptr.seen = performance.now() / 1000; ptr.blocked = !!e.target.closest?.(OFF); poke(); };
addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') move(e); else if (here === LAST && e.target === cv) { move(e); ptr.blocked = false; } }, { passive: true }); addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') ptr.on = false; });
root.addEventListener('pointerleave', () => { ptr.on = false; dirty = true; });
addEventListener('click', (e) => { if (!E || e.target.closest('.panel, .bar, .trail, .plain, footer, a, button, input, textarea, .game')) return; if (e.pointerType === 'touch' || !ptr.on) { ptr.x = e.clientX; ptr.y = e.clientY; const on = ptr.on, seen = ptr.seen; ptr.on = true; ptr.blocked = false; ptr.seen = performance.now() / 1000; hover(performance.now()); ptr.on = on; ptr.seen = seen; } if (st.hot?.run) pressed.add(Math.round(st.s)); st.hot?.run?.(); poke(); });

// a box that gets the focus is shown whole, also in a panel longer than the screen
document.addEventListener('focusin', (e) => { if (!E || !e.target.closest?.('.panel') || e.target.classList.contains('panel') || !e.target.matches(':focus-visible')) return; setTimeout(() => { if (performance.now() - jumped < 1500) return; const low = e.target.getBoundingClientRect().bottom - innerHeight + 14; if (low > 0) scrollBy({ top: low, behavior: 'instant' }); }, 80); });

// ---------- controls ----------
const pause = $('#pause'), films = $$('.film video'), inView = new Set(), roll_ = () => films.forEach((v) => { if (inView.has(v) && !st.paused && !st.away && !document.hidden) v.play?.().catch(() => {}); else if (!v.paused) v.pause(); });
const setPaused = (p) => { st.paused = p; pause.dataset.paused = p; pause.setAttribute('aria-label', p ? 'Play motion' : 'Pause motion'); $('span', pause).textContent = p ? 'Play' : 'Pause'; films.forEach((v) => { v.controls = p; }); roll_(); dirty = true; };
pause.addEventListener('click', () => setPaused(!st.paused)); calm.addEventListener('change', () => setPaused(calm.matches));
if ('IntersectionObserver' in window) { const io = new IntersectionObserver((es) => { es.forEach((e) => (e.isIntersecting ? inView.add(e.target) : inView.delete(e.target))); roll_(); }, { threshold: 0.35 }); films.forEach((v) => io.observe(v)); } document.addEventListener('visibilitychange', roll_);
// a film's still picture is fetched when the film is near, or when there is nothing else to do
const still_ = (v) => { if (v.dataset.poster) { v.poster = v.dataset.poster; delete v.dataset.poster; } }; if ('IntersectionObserver' in window) { const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { still_(e.target); io.unobserve(e.target); } }), { rootMargin: '120% 0px' }); films.forEach((v) => io.observe(v)); } else films.forEach(still_);
$$('.film .big').forEach((b) => b.addEventListener('click', () => { const v = $('video', b.closest('.film')); (v.requestFullscreen ?? v.webkitEnterFullscreen)?.call(v)?.catch?.(() => {}); v.play().catch(() => {}); })); films.forEach((v) => v.addEventListener('click', () => { if (!v.controls) v.paused ? v.play() : v.pause(); }));
setPaused(st.paused);
const trail = $('#sheet'), menu = $('.tag.open'), openMap = (o) => { trail.classList.toggle('open', o); menu.setAttribute('aria-expanded', o); };
menu.addEventListener('click', () => openMap(!trail.classList.contains('open'))); trail.addEventListener('click', (e) => { if (e.target.closest('a')) { openMap(false); } }); addEventListener('keydown', (e) => { if (e.key === 'Escape' && trail.classList.contains('open')) { openMap(false); menu.focus(); } });
for (const k of ['focusin', 'pointerdown']) document.addEventListener(k, (e) => { if (trail.classList.contains('open') && !e.target.closest?.('#sheet, .tag.open')) openMap(false); });

// ---------- demos ----------
const say = (text, sec = 6) => { S.say = text; S.sayAt = st.clock; S.sayFor = sec; }, demos = initDemos({ st, S, say, rub, mail, partsAt, room: (id) => E?.rooms[id]?.h, height: (id, x, z) => heightAt(CHAPTERS.findIndex((c) => c.id === id), x, z), url: (f) => f + (VERSION ? '?v=' + VERSION : ''), wake: (sec) => { st.wake = performance.now() + sec * 1000; poke(); }, act: (pose, sec) => { st.react = { pose, at: st.clock, until: st.clock + sec }; } }); spots = demos.spots;

initGame({ url: (f) => f + (VERSION ? '?v=' + VERSION : ''), busy: (on) => { st.away = on; roll_(); poke(); }, over: () => say('Those were my cousins.', 6) });

// ---------- remember the place, so reload and Back return to the same step ----------
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
const mark = () => { const P = E && stops.length ? locate(scrollY) : { i: reading(), q: 0.2, f: 0 }; try { history.replaceState({ ...history.state, at: [P.i, P.q, P.f] }, ''); } catch { /* private modes */ } };
// links glide only once the page has settled: a browser still gliding to #chapter would carry on past our own jump
const glide = () => { if (document.readyState === 'complete') setTimeout(() => root.classList.add('glide'), 60); else addEventListener('load', glide, { once: true }); };
let jumped = -9999; const go = (to) => { if (to && E) scrollTo({ top: place(to), behavior: 'instant' }); else (to ? secs[to[0]] : anchor())?.scrollIntoView({ behavior: 'instant' }); };
// on the map a link lands where the chapter has settled, not at the top of its section
document.addEventListener('click', (e) => { const a = e.target.closest?.('a[href^="#"]'); if (!a) return; mark(); if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button) return; const to = document.getElementById(a.getAttribute('href').slice(1)); if (!to || !E || !stops.length) return; if (to.classList.contains('plain')) { e.preventDefault(); jumped = performance.now(); history.pushState({}, '', '#' + to.id); const y = to.getBoundingClientRect().top + scrollY + 1; scrollTo({ top: y, behavior: st.paused || Math.abs(y - scrollY) > innerHeight * 3 ? 'instant' : 'smooth' }); to.tabIndex = -1; to.focus({ preventScroll: true }); return; } const i = secs.indexOf(to); if (i < 0) return; e.preventDefault(); jumped = performance.now(); const y = land(i), P = locate(y); history.pushState({ at: [P.i, P.q, P.f] }, '', '#' + secs[i].id); scrollTo({ top: y, behavior: st.paused || (wide.matches ? Math.abs(i - st.s) > 2.5 : Math.abs(y - scrollY) > vh * 3) ? 'instant' : 'smooth' }); panels[i].tabIndex = -1; panels[i].focus({ preventScroll: true }); }, true);
let still = 0; addEventListener('scroll', () => { clearTimeout(still); still = setTimeout(mark, 250); }, { passive: true }); addEventListener('pagehide', () => { mark(); try { sessionStorage.setItem('at', JSON.stringify(history.state?.at ?? null)); } catch { /* private modes */ } }); addEventListener('popstate', (e) => go(e.state?.at));

// ---------- start: words first, the map when it is ready, still pictures if it never is ----------
function flat(why) {
  const to = root.classList.contains('live') ? [here, 0, 0] : scrollY > 40 ? null : history.state?.at; E = null; root.classList.remove('live'); root.classList.add('flat'); tip.classList.remove('on'); bubble.hidden = true; pool.forEach((p) => { p.hidden = true; }); panels.forEach((p, i) => { p.style.marginTop = p.style.marginBottom = secs[i].style.height = ''; }); if (query.has('debug')) console.warn('flat:', why);
  root.classList.remove('glide'); if (to?.[0] || anchor()) go(to); glide(); setInterval(() => { st.clock += 0.1; const i = reading(); st.s = st.i = i; if (i !== here) arrive(i); }, 100);
}
// a reload can come faster than the browser keeps the last step, so that one is remembered separately
const again_ = () => { try { return performance.getEntriesByType('navigation')[0]?.type === 'reload' ? JSON.parse(sessionStorage.getItem('at')) : null; } catch { return null; } };
async function start() {
  if (query.has('flat') || typeof DecompressionStream === 'undefined') return flat('unsupported');
  dpr = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round((cv.clientWidth || root.clientWidth) * dpr); cv.height = Math.round((cv.clientHeight || innerHeight) * dpr); // the right size from the start, so nothing has to be thrown away
  try { E = createEngine(cv, query.has('gl')); } catch (e) { if (query.has('debug')) console.error(e); E = null; } if (!E) return flat('no webgl');
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (E) flat('context lost'); });
  const v = VERSION ? '?v=' + VERSION : '', load = (i) => E.room(idOf(i), 'assets/world/', v), left = CHAPTERS.map((c, i) => i), wasAt = again_() ?? history.state?.at, first = wasAt ? wasAt[0] : Math.max(0, secs.indexOf(anchor()));
  { const d = []; let p = 0; const tick = (t) => { if (p) d.push(t - p); p = t; if (d.length < 14) requestAnimationFrame(tick); else beat = clamp(d.sort((a, b) => a - b)[4] / 1000, 1 / 144, 1 / 29); }; requestAnimationFrame(tick); } // the display's own rhythm, taken while nothing is being drawn yet
  try { await Promise.race([Promise.all([E.parts('assets/world/parts.bin' + v), load(first), document.fonts.ready]), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 15000))]); } catch (e) { return flat(e.message); }
  if (!E) return; left.splice(first, 1); const goal = anchor(), to = scrollY > 40 && !goal ? [reading(), 0.2, 0] : wasAt; root.classList.add('live'); measure(); if (to || goal) { const k = secs.indexOf(goal); if (to) go(to); else if (k >= 0) scrollTo({ top: land(k), behavior: 'instant' }); else goal.scrollIntoView({ behavior: 'instant' }); } { const P = locate(scrollY); st.s = P.s; st.g = P.f ? mix(stop(P.i, 1), stop(P.i + 1, 0), P.f) : stop(P.i, P.q); for (let i = 1; i < P.i; i++) learned.set(i, -9); } if (st.s < 0.02 && !st.paused) open = 0; else if (st.s < 0.5) st.s = Math.min(st.s, 0.5); requestAnimationFrame(frame); poke(); glide();
  // new size: same step, new page. New words in a panel: hold the map still around them.
  let t = 0; const again = (wait, size) => { turned ||= size; clearTimeout(t); t = setTimeout(() => { if (!E) return; const y0 = scrollY, size_ = turned || root.clientWidth !== vw, P = size_ ? { i: seat[0], q: seat[1], f: seat[2] } : locate(y0), a = stops[P.i].in; measure(); const b = stops[P.i], y = size_ || P.f ? place([P.i, P.q, P.f]) : clamp(y0 + b.in - a, b.in, P.i < LAST ? b.out : Infinity); turned = false; if (Math.abs(y - scrollY) >= 1) scrollTo({ top: y, behavior: 'instant' }); poke(); }, wait); }, sum = () => panels.reduce((a, p) => a + p.offsetHeight, 0);
  let w0 = innerWidth, h0 = innerHeight; addEventListener('resize', () => { if (!wide.matches && innerWidth === w0 && Math.abs(innerHeight - h0) < 140) return; w0 = innerWidth; h0 = innerHeight; again(120, true); }); let was = sum(); panels.forEach((p) => new ResizeObserver(() => { const n = sum(); if (Math.abs(n - was) > 6) { was = n; again(0); } }).observe(p));
  const miss = {}, keep = () => (wide.matches ? 99 : 3), want = new Set(left), flying = new Set(); let hands = 0; const near = (i) => Math.abs(i - st.s - 0.5), work = async () => { hands++; for (;;) { const i = [...want].filter((k) => near(k) <= keep() + 0.5).sort((x, y) => near(x) - near(y))[0]; if (i === undefined || !E) break; want.delete(i); flying.add(i); try { await load(i); poke(); } catch { miss[i] = (miss[i] ?? 0) + 1; if (miss[i] < 5) { await new Promise((r) => setTimeout(r, 1000 * miss[i])); want.add(i); } } flying.delete(i); } hands--; };
  tidy = () => { if (!E) return; for (let i = 0; i < N; i++) if (E.rooms[idOf(i)] && near(i) > keep() + 2) { E.rooms[idOf(i)].drop(); want.add(i); } else if (!E.rooms[idOf(i)] && near(i) < 1.6 && !want.has(i) && !flying.has(i)) { miss[i] = 0; want.add(i); } if (want.size && hands < 2) work(); }; await Promise.all([work(), work()]); root.dataset.ready = '1'; if (!navigator.connection?.saveData) films.forEach(still_);
}
start();
if (query.has('debug')) window.map = { st, S, view, demos, learned, sharpen, get E() { return E; }, get stops() { return stops; }, locate, measure, place };
