// Scroll is the rope. The page scrolls natively; this file turns the scroll
// position into a depth inside the tower and draws it.
import { FLOORS, GROUND, H, ROPE_Z, SPOTS, STAND, W } from './layout.js';
import { createEngine } from './engine.js';
import { hexRgb, mix, clamp, smooth, damp, project, backOut } from './math.js';
import { camera, baseY, edgeY, rope, skyline } from './view.js';
import { burglar, blend, ground, stride } from './burglar.js';
import { S, drawFloor, blob } from './floors.js';
import { initDemos } from './demos.js';

const root = document.documentElement, $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)];
const query = new URLSearchParams(location.search), cv = $('#stage'), secs = $$('.floor'), panels = secs.map((s) => $('.panel', s)), links = $$('#lift a');
const wide = matchMedia('(min-width: 900px)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
const PAL = FLOORS.map((f) => ({ bg: hexRgb(f.bg), ink: hexRgb(f.ink) }));
const HOLD = [0.3, 0.5, 0.6, 0.5, 0.5, 0.55, 0.55, 0.5, 0.9, 0.5]; // screens of scroll spent on each floor

const st = { paused: calm.matches, clock: 0, wake: 0, s: 0, i: 0, q: 0, speed: 0, react: null, hot: null }, ptr = { x: 0, y: 0, on: false, seen: -9 };
const view = { span: 8.8, open: 1, sx: 0.3, roof: 3.1, mid: 2.55, lean: { x: 0, y: 0, z: 0, k: 0 } };
let E = null, vw = 1, vh = 1, cw = 1, ch = 1, cx = 0, dpr = 1, quality = 1, stops = [];

// ---------- email, assembled here so scrapers do not get it for free ----------
const mail = ['aryanshrivastav603', 'gmail.com'].join('@');
for (const a of $$('[data-mail]')) a.href = 'mailto:' + mail + '?subject=' + encodeURIComponent('You left the vault open');

// ---------- layout: measure once, then scrolling is arithmetic ----------
function edge(i, s, dy = 0) { E.aim({ ...camera(s, { ...view, lean: null }, [0, 0]), torch: [0, 0, 1, 0] }); return project(E.vp, -W / 2 - 0.5, edgeY(i) + dy, 0, cw, ch)[1]; }
function measure() {
  vh = innerHeight; const desk = wide.matches; vw = root.clientWidth; cw = cv.clientWidth || vw; ch = cv.clientHeight || vh; cx = cv.getBoundingClientRect().left;
  dpr = Math.min(devicePixelRatio || 1, desk ? 2 : 2) * quality; E.size(Math.round(cw * dpr), Math.round(ch * dpr));
  if (desk) {
    // the tower fits between the words and the floor menu: its left edge clears the words, and no room ends up behind the menu
    const left = panels[1].getBoundingClientRect().right + 38 - cx, right = (lift.offsetWidth ? lift.getBoundingClientRect().left : vw) - 5 - cx, xs = (X) => secs.slice(1).flatMap((_, k) => { E.aim({ ...camera(k + 1, { ...view, lean: null }, [0, 0]), torch: [0, 0, 1, 0] }); return [0, H].map((y) => project(E.vp, X, baseY(k + 1) + y, 0, cw, ch)[0]); });
    view.mid = 2.55; view.roof = 3.15; for (let n = 0; n < 4; n++) { const a = Math.min(...xs(-W / 2 - 0.5)), b = Math.max(...xs(W / 2)); view.span = Math.max(8.6, view.span * (b - a) / (right - left)); view.sx = clamp(view.sx + ((left + right) - (Math.min(...xs(-W / 2 - 0.5)) + Math.max(...xs(W / 2)))) / cw, 0, 0.6); }
  } else { view.span = Math.max(8, (10.7 * ch) / cw); view.sx = 0; view.mid = view.roof = view.span / 2 - 0.4; for (let n = 0; n < 4; n++) { view.mid += ((edge(4, 4, -0.42) - ch) / ch) * -view.span; } view.roof = view.mid + 0.1; view.open = 1;
    // short phones: step back on the roof until the whole sign fits between the buttons and the first floor's name
    const top = $('.bar a[href="resume.html"]').getBoundingClientRect().bottom + 10, low = ch - 8; for (let n = 0; n < 6; n++) { E.aim({ ...camera(0, { ...view, lean: null }, [0, 0]), torch: [0, 0, 1, 0] }); const a = project(E.vp, 0, 7.3, -4.6, cw, ch)[1], b = project(E.vp, 0, -0.8, 0, cw, ch)[1]; view.open = clamp(view.open * (b - a) / (low - top), 1, 1.5); view.roof -= ((a + b - top - low) / 2 / ch) * view.span * view.open; } }
  const T = scrollY;
  if (desk) {
    const pitch = edge(4, 4) - edge(3, 4), mid = (edge(4, 4) + edge(3, 4)) / 2; const geo = panels.map((p, i) => { const h = p.offsetHeight, fits = h < vh - 90, c = i ? mid : vh * 0.5, t = fits ? Math.max(70, c - h / 2) : vh - h - 26; return { h, t, up: Math.max(30, pitch / 2 - (c - t)), down: Math.max(30, pitch / 2 + (c - t) - h) }; });
    st.tops = geo.map((g) => g.t); st.fade = []; geo.forEach((g, i) => { const fall = i < 9 ? (edge(i, i) - edge(i, i + 1)) - pitch : 0, down = i === 9 ? vh - g.t - g.h : g.down + Math.max(0, fall); g.d = down; secs[i].style.height = `${Math.round(g.up + g.h + down + HOLD[i] * vh)}px`; panels[i].style.marginTop = `${Math.round(g.up)}px`; panels[i].style.marginBottom = `${Math.round(down)}px`; panels[i].style.setProperty('--t', `${Math.round(g.t)}px`); });
    stops = secs.map((e, i) => { const g = geo[i], top = e.getBoundingClientRect().top + T, bottom = top + e.offsetHeight, late = Math.min(g.t, 70) - g.t; return { in: Math.max(0, top + g.up - g.t + (g.h >= vh - 90 ? g.t - 70 : 0)), out: bottom - g.d - g.h - g.t }; });
  } else {
    st.tops = null; panels.forEach((p, i) => { p.style.marginTop = p.style.marginBottom = p.style.opacity = secs[i].style.height = ''; });
    const tops = secs.map((e) => e.getBoundingClientRect().top + T); stops = tops.map((t, i) => ({ in: i ? t - (ch < vh ? ch + (vh - ch) * 0.08 : vh * 0.3) : 0, out: i < 9 ? tops[i + 1] - vh * 0.93 : t + secs[9].offsetHeight - vh })); stops[9].out = Math.min(stops[9].out, stops[9].in + vh * 0.55); stops.forEach((q, i) => { if (q.out < q.in + 40) q.out = q.in + 40; if (i && q.in < stops[i - 1].out + 60) q.in = stops[i - 1].out + 60; });
  }
}
// scroll position -> { s: depth in floors, i: floor held (or being left), q: progress through its hold }
function locate(y) {
  let i = 0; while (i < 9 && y >= stops[i + 1].in) i++; const a = stops[i], b = stops[i + 1];
  if (y <= a.out || !b) return { s: i, i, q: clamp((y - a.in) / (a.out - a.in)), f: 0 };
  const f = clamp((y - a.out) / Math.max(1, b.in - a.out)); return { s: i + f, i, q: 1, f };
}

// and back again: [floor, progress through it, progress to the next] -> scroll position
const place = ([i, q, f]) => (f && i < 9 ? mix(stops[i].out, stops[i + 1].in, f) : mix(stops[i].in, stops[i].out, q));
// the floor being read right now, whatever the layout is
const reading = () => { let i = 0; secs.forEach((e, k) => { if (e.getBoundingClientRect().top <= innerHeight * 0.5) i = k; }); return i; };
const anchor = () => { try { return location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null; } catch { return null; } };

// ---------- one frame ----------
const lamps = FLOORS.map(() => ({ k: 0.4, on: false, at: -9, tint: [1, 1, 1], fog: 0, fogColor: [0, 0, 0] })); 
const DIM = 0.4, swing = { a: 0, v: 0 }, foot = { k: 0, x: 0, v: 0, step: 0 }, played = new Set(); let beat = 1 / 60, fine = 0, tries = 0, since = 0, going = false, intro = 9, vault = 0;
let last = 0, drawn = 0, slow = 0, look = [0, 0], torch = 0, tx = 0, ty = 0, lastY = 0, busy = 0, dirty = true, here = -1;
export const poke = () => { busy = performance.now() + 5000; dirty = true; };
function lamp(l, want, dt) { // tubes flicker on, then settle
  if (want !== l.on) { l.on = want; l.at = st.clock; } const a = st.clock - l.at;
  l.k = want ? (st.paused ? 1 : a < 0.05 ? 0.8 : a < 0.13 ? 0.15 : a < 0.2 ? 0.7 : a < 0.29 ? 0.25 : damp(l.k, 1, 14, dt)) : st.paused ? DIM : damp(l.k, DIM, 7, dt);
}
// the camera leans in a little towards whatever just happened, and into the vault once it is open
function leanIn(near, rest, open, dt) {
  const l = view.lean, u = st.clock - S.punch.at, big = wide.matches, to = near === 9 ? [-6.4, baseY(9) + 2.45, 0.08] : big ? [-6.4, baseY(near) + S.punch.y, 0.07] : [S.punch.x, baseY(near) + S.punch.y, 0.05];
  const want = near === 9 ? (big ? smooth(0.35, 1, open) : 0) : rest && !st.paused && u >= 0 && u < S.punch.sec ? 1 : 0;
  if (st.paused || l.k < 0.02) [l.x, l.y, l.z] = to; else if (want) { l.x = damp(l.x, to[0], 5, dt); l.y = damp(l.y, to[1], 5, dt); l.z = damp(l.z, to[2], 5, dt); }
  l.k = st.paused ? want : damp(l.k, want, want ? 4.5 : 2.6, dt); if (Math.abs(l.k - want) > 0.002) dirty = true;
}
function frame(now) {
  if (!E) return; requestAnimationFrame(frame); const y = scrollY, moved = y !== lastY, dt = Math.min(0.05, (now - last) / 1000 || 0.016); if (moved) { poke(); lastY = y; }
  const awake = !st.paused || now < st.wake; if (!awake && !dirty) { last = now; return; } if (now > busy && (now - drawn < 30 || now > busy + 60000)) return; // 30 fps when nobody is doing anything, nothing at all after a minute
  if (awake) st.clock += dt; const T = st.clock, L = locate(y); last = now; drawn = now; dirty = false;
  const before = st.s; st.s = st.paused ? (L.f ? (L.f < 0.5 ? L.i : L.i + 1) : L.s) : Math.abs(L.s - st.s) < 0.0004 ? L.s : damp(st.s, L.s, 17, dt); st.i = L.i; st.q = st.paused && L.f >= 0.5 ? 0 : L.q; if (st.s !== L.s && !st.paused) dirty = true;
  const s = st.s, near = Math.round(s), v = (st.s - before) / dt; st.speed = damp(st.speed, Math.min(1, Math.abs(v) / 2), 5, dt);
  // how long he has been on this floor; the vault opens on its own clock
  const rest = Math.abs(s - near) < 0.1; if (!rest) since = T; const stay = st.paused ? 9 : T - since, open = (vault = st.paused ? +(near === 9) : clamp(vault + (s > 8.7 ? dt / 4 : -dt / 0.9)));
  leanIn(near, rest, open, dt);
  const pass = (L.f > 0.02 && L.f < 0.98) || (st.tops?.[near] ?? 99) < 60; if (going !== pass) { going = pass; root.classList.toggle('going', going); }
  if (near !== here) arrive(near);
  if (rest && !st.paused && stay > 1 && !played.has(near)) { played.add(near); demos.auto(FLOORS[near].id); }

  const seen = now / 1000 - ptr.seen, sway = st.paused ? [0, 0] : [Math.sin(T * 0.23) * 0.008, Math.sin(T * 0.31) * 0.004]; if (ptr.on && !st.paused) { sway[0] += (ptr.x / vw - 0.5) * -0.05; sway[1] += (ptr.y / vh - 0.5) * 0.03; }
  torch = damp(torch, ptr.on && seen < 5 ? 1 : 0, 6, dt); tx = damp(tx, ptr.x, 22, dt); ty = damp(ty, ptr.y, 22, dt);
  const thud = T - S.thud; view.jolt = 0; if (!st.paused && thud >= 0 && thud < 0.4) { sway[0] += Math.sin(thud * 62) * Math.exp(-thud * 11) * 0.004; view.jolt = -Math.sin(thud * 55) * Math.exp(-thud * 10) * 0.06; }
  // the opening: the tower comes up, the lamps flicker on, he drops in
  if (intro < 2) { const was = intro; intro = st.paused ? 9 : intro + dt * (s > 0.05 ? 3 : 1); view.jolt += 9 * (1 - backOut(intro / 1.05)); if (was < 1.42 && intro >= 1.42) S.thud = T; } const drop = intro < 0.9 ? 60 : 13 * (1 - clamp((intro - 0.9) / 0.52) ** 2);
  const cam = camera(s, view, sway); cam.torch = [(tx - cx) * dpr, (ch - ty) * dpr, ch * 0.24 * dpr, torch]; E.aim(cam);
  // colour bands: one per visible floor, hinged on the slabs of the tower
  const lo = Math.max(0, Math.floor(s - 0.4) - 1), hi = Math.min(9, Math.ceil(s + 0.4) + 1), bands = [], box = {}, words = (r) => (box[r] ??= panels[r].getBoundingClientRect()); for (let r = lo; r <= hi; r++) {
    const [x, y] = project(E.vp, -W / 2 - 0.5, edgeY(r), 0, cw, ch), b = { ...PAL[r], low: (ch - y) * dpr, x: x * dpr }; // an edge gives way to the words on either side of it
    if (st.tops && r < 9) b.text = (ch - Math.max(Math.min(y, words(r + 1).top - 2), words(r).bottom + 2)) * dpr; bands.push(b);
  }
  if (st.tops) for (let r = 0; r < 10; r++) { const o = Math.abs(r - L.s) > 1.5 ? 0 : 1 - smooth(0.6, 0.92, Math.abs(r - L.s)), k = o.toFixed(2); if (st.fade[r] !== k) panels[r].style.opacity = st.fade[r] = k; } // only the floor you are on speaks
  const tall = view.span * (s < 1 ? mix(view.open, 1, s) : 1); E.begin(bands, st.tops ? (words(near).right + 4) * dpr : 0); skyline(E, cam.at[1], tall / 2, s < 1.2, st.tops ? Math.max(words(near).right + 12, project(E.vp, -W / 2 - 0.5, cam.at[1], 0, cw, ch)[0]) / cw : 0, st.tops ? smooth(0.1, 0.6, s) : 0);

  // the burglar: down the rope at a steady pace, thin enough to fit through the hatch
  const tight = L.f || Math.abs(s - near) > 0.02 ? smooth(0, 0.16, s - Math.floor(s)) * (1 - smooth(0.84, 1, s - Math.floor(s))) : 0, i = Math.min(9, Math.floor(s + 1e-6)), f = s - i, top = (r) => baseY(r) + (r ? 3.75 : 1.12), low = (r) => baseY(r) + (r === 9 ? 1.02 : r ? 2.05 : 0.72), q = i === L.i || s === near ? (near < L.i ? 1 : near > L.i ? 0 : st.q) : 1;
  const by = f > 0.001 ? mix(low(i), top(Math.min(9, i + 1)), f) : mix(top(i), low(i), i === 9 ? 0 : q); swing.v += (-swing.a * 26 - swing.v * 2.2 + (st.paused ? 0 : v * -0.9 + Math.sin(T * 1.1) * 0.35)) * dt; swing.a = clamp(swing.a + swing.v * dt, -0.35, 0.35);
  const R = st.react && T < st.react.until ? st.react : null, rk = R ? smooth(0, 0.18, T - R.at) * (1 - smooth(-0.35, 0, T - R.until)) : 0; let pose = blend(near === 0 && s < 0.5 ? 'sneak' : 'hang', 'up', near === 0 && s < 0.5 ? smooth(0.02, 0.2, s) : tight);
  // off the rope, over to the machine, and back on when the page moves again
  const spot = STAND[FLOORS[near].id], want = spot && rest && stay > 0.25 ? 1 : 0, gy = baseY(near) + 1.02, dash = near === 2 && T < S.forest.dash, goal = dash ? (Math.floor(T * 3.2) % 2 ? -0.5 : 2.4) : near === 8 && S.evidence.on >= 0 ? clamp(SPOTS.exhibits[S.evidence.on][1], -3.6, 2.9) : (spot?.[0] ?? 0), pace = dash ? 9 : near === 8 ? 5 : 3.8;
  foot.k = st.paused ? want : clamp(foot.k + clamp(want - foot.k, -dt / 0.3, dt / 0.62)); if (foot.k < 0.05 || st.paused) { foot.x = st.paused ? goal : clamp(goal, -1.6, 1.6); foot.v = 0; } else { foot.v = damp(foot.v, clamp((goal - foot.x) * (dash ? 30 : 4), -pace, pace), dash ? 40 : 9, dt); foot.x += foot.v * dt; foot.step += Math.abs(foot.v) * dt * 4.4; }
  const fk = spot ? foot.k : 0, e = smooth(0, 1, fk), hop = Math.sin(fk * Math.PI); if (fk) { pose = blend(pose, stride(ground(spot[3], 1), foot.step, clamp(Math.abs(foot.v) / 2)), e); pose = blend(pose, 'cheer', hop * 0.55); }
  const upp = near === 9 ? smooth(0.58, 0.66, open) : 0; if (upp) pose = blend(pose, blend('caught', 'shrug', smooth(0.94, 1, open)), upp * e);
  if (near === 8 && S.evidence.k) pose = blend(pose, 'hold', S.evidence.k * e);
  if (drop > 0) pose = blend(pose, 'cheer', smooth(0, 1, drop));
  if (rk) pose = blend(pose, fk > 0.5 ? ground(R.pose, 1) : R.pose, rk * (1 - tight));
  const px = mix(Math.sin(swing.a) * 0.9, foot.x, e), py = mix(by, gy, fk ** 1.7) + hop * (want ? 0.5 : 0.25) + drop, pz = mix(ROPE_Z, spot?.[1] ?? ROPE_Z, e);
  const bp = project(E.vp, px, py, pz, cw, ch), aim = ptr.on ? [clamp((tx - cx - bp[0]) / (vw * 0.22), -1, 1), clamp((bp[1] - ty) / (ch * 0.3), -1, 1)] : near === 9 ? [0.9, 0.3] : (fk && spot[4]) || [-0.8, 0.1]; look = [damp(look[0], aim[0], 9, dt), damp(look[1], aim[1], 9, dt)];
  const B = burglar(E, { x: px, y: py, z: pz, yaw: mix(0.12 + look[0] * 0.12, (spot?.[2] ?? 0) + look[0] * 0.2 + clamp(foot.v * 0.4, -1.2, 1.2), e), swing: swing.a * 0.6 * (1 - e), pose, t: st.paused && !awake ? 1 : T, look, fear: Math.max(rk * (R?.fear ?? 0), upp * (1 - smooth(0.94, 1, open))), still: st.paused && !awake });
  if (drop <= 0) rope(E, [0, s < 0.9 ? 2.02 : Math.min(2.02, by + tall * 1.3), ROPE_Z], B.ring.map((v, n) => mix(v, [Math.sin(swing.a) * 0.6, baseY(near) + 0.95, ROPE_Z][n], smooth(0, 0.4, fk))), swing.a * 0.4);
  if (fk > 0.3) blob(E, baseY(near), px, pz, 0.62, 0.5 * fk);
  E.flush(FLOORS[near].id, lamps[near]);

  S.pins.length = 0; S.slip = null; const half = tall / 2 + 0.9; for (let r = 0; r < 10; r++) {
    const b = baseY(r); if (b > cam.at[1] + half || b + (r ? 5.8 : 9) < cam.at[1] - half) { if (Math.abs(r - s) > 1.4) lamps[r].on = false; continue; }
    if (!E.rooms[FLOORS[r].id]) continue; lamp(lamps[r], Math.abs(r - s) < 0.3 && intro > 0.75, dt); E.static(FLOORS[r].id, b, lamps[r]); E.y = b;
    drawFloor(E, FLOORS[r].id, { t: T, y: 0, q: r === 9 ? open : r === near ? q : r < near ? 1 : 0, dt, him: [px, pz], on: lamps[r].k, look, speed: st.speed, still: st.paused, main: r === near && rest }); E.flush(FLOORS[r].id, lamps[r]); E.static(FLOORS[r].id, b, lamps[r], true); E.y = 0;
  }
  if (near === 0 && s < 0.3 && drop <= 0) S.pins.push({ at: [px + 0.72, py + 0.5 - baseY(0), pz + 0.2], text: 'You', me: true });
  E.flushFx(); hover(now); labels(near);
  // drop resolution if the machine cannot keep up with its own display, and try again later
  if (now < busy && dt < 0.05) { slow = slow * 0.96 + (dt > Math.max(beat, 1 / 60) * 1.4 ? 0.04 : 0); fine = slow < 0.08 ? fine + dt : 0; if (slow > 0.6 && quality > 0.5) sharpen(quality * 0.8); else if (fine > 8 && quality < 1 && tries < 2) { tries++; sharpen(Math.min(1, quality * 1.25)); } }
}

function sharpen(q) { quality = q; slow = fine = 0; dpr = Math.min(devicePixelRatio || 1, 2) * quality; E.size(Math.round(cw * dpr), Math.round(ch * dpr)); }
function arrive(i) { here = i; S.punch.at = -9; st.react = null; links.forEach((a, k) => (k === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'))); if (!wide.matches) $('meta[name=theme-color]').content = FLOORS[i].bg; demos.enter(FLOORS[i].id); }

// ---------- words pinned to things in the scene: table names, "You", the answer slip ----------
const tags = $('#tags'), slip = $('#slip'), pool = [];
function labels(near) {
  const at = (p) => { const q = project(E.vp, p[0], p[1] + baseY(near), p[2], cw, ch); return [q[0] + cx, q[1]]; }, px = ch / view.span, main = (p) => !!(p.good || p.bad || p.me), kept = []; // small rooms: the label that matters, then the others that have space
  const pins = px > 50 && wide.matches ? S.pins : [...S.pins].sort((a, b) => main(b) - main(a)).filter((p) => { const [x, y] = p.at, w = (p.text.length * 3.7 + 9) / px, free = main(p) || (Math.abs(x) + w < W / 2 && kept.every(([u, v, q]) => Math.abs(x - u) > w + q || Math.abs(y - v) > 23 / px)); if (free) kept.push([x, y, w]); return free; });
  pins.forEach((p, i) => { const el = (pool[i] ??= tags.appendChild(document.createElement('span'))), [x, y] = at(p.at), c = p.bad ? 'bad' : p.good ? 'good' : ''; if (el.textContent !== p.text) el.textContent = p.text; if (el.className !== c) el.className = c; el.hidden = false; el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`; });
  for (let i = pins.length; i < pool.length; i++) pool[i].hidden = true;
  const s = S.slip; slip.hidden = !s; if (s) { const [x, y] = at(s.at); if (slip.textContent !== s.text) { slip.textContent = s.text; slip.classList.toggle('side', !!s.side); } const w = slip.offsetWidth / 2 + 8; slip.style.transform = `translate(${clamp(x, cx + w, cx + cw - w).toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%) rotate(-2.5deg) scale(${s.k.toFixed(3)})`; }
}

// ---------- things you can press in the scene itself ----------
const tip = $('#tip'); let spots = [];
function hover(now) {
  let best = null; if (ptr.on && !ptr.blocked && now / 1000 - ptr.seen < 8) { const near = Math.round(st.s); if (Math.abs(st.s - near) < 0.05) { let d = 1; for (const h of spots) { if (FLOORS[near].id !== h.floor) continue; const p = project(E.vp, h.p[0], h.p[1] + baseY(near), h.p[2], cw, ch), k = Math.hypot(p[0] + cx - ptr.x, p[1] - ptr.y) / ((h.r * ch) / view.span); if (k < d) { d = k; best = { ...h, sx: p[0] + cx, sy: p[1] }; } } } }
  if (best?.key !== st.hot?.key) { best?.over?.(true); if (!best) st.hot?.over?.(false); root.style.cursor = best?.run ? 'pointer' : ''; } st.hot = best;
  const tag = best?.tip ? best : null; // the label: whatever is under the pointer
  if (tag && tip.textContent !== tag.tip) tip.textContent = tag.tip; if (tip.classList.contains('on') !== !!tag) tip.classList.toggle('on', !!tag);
  if (tag) tip.style.transform = `translate(${Math.round(clamp(tag.sx, cx + 90, cx + cw - 90))}px, ${Math.round(tag.sy - (tag.r * ch) / view.span)}px) translate(-50%, -110%)`;
}
addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; ptr.x = e.clientX; ptr.y = e.clientY; if (!ptr.on) { tx = ptr.x; ty = ptr.y; } ptr.on = true; ptr.seen = performance.now() / 1000; ptr.blocked = !!e.target.closest?.('.panel, .bar, .lift, footer'); poke(); }, { passive: true });
root.addEventListener('pointerleave', () => { ptr.on = false; dirty = true; });
addEventListener('click', (e) => { if (e.target.closest('.panel, .bar, .lift, footer, a, button, input') || !E) return; if (e.pointerType === 'touch' || !ptr.on) { ptr.x = e.clientX; ptr.y = e.clientY; const on = ptr.on, seen = ptr.seen; ptr.on = true; ptr.blocked = false; ptr.seen = performance.now() / 1000; hover(performance.now()); ptr.on = on; ptr.seen = seen; } st.hot?.run?.(); poke(); });

// ---------- controls ----------
const pause = $('#pause'), setPaused = (p) => { st.paused = p; pause.dataset.paused = p; pause.setAttribute('aria-label', p ? 'Play motion' : 'Pause motion'); $('span', pause).textContent = p ? 'Play' : 'Pause'; dirty = true; };
pause.addEventListener('click', () => setPaused(!st.paused)); calm.addEventListener('change', () => setPaused(calm.matches)); setPaused(st.paused);
const lift = $('#lift'), menu = $('.floors'), openLift = (o) => { lift.classList.toggle('open', o); menu.setAttribute('aria-expanded', o); };
menu.addEventListener('click', () => openLift(!lift.classList.contains('open'))); lift.addEventListener('click', (e) => e.target.closest('a') && openLift(false)); addEventListener('keydown', (e) => { if (e.key === 'Escape' && lift.classList.contains('open')) { openLift(false); menu.focus(); } });

// ---------- demos ----------
const demos = initDemos({ st, S, mail, say: () => poke(), wake: (sec) => { st.wake = performance.now() + sec * 1000; poke(); }, act: (pose, fear, sec) => { st.react = { pose, fear, at: st.clock, until: st.clock + sec }; } }); spots = demos.spots;

// ---------- remember the depth, so reload and Back return to the same step ----------
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
const mark = () => { const L = E && stops.length ? locate(scrollY) : { i: reading(), q: 0.2, f: 0 }; try { history.replaceState({ ...history.state, at: [L.i, L.q, L.f] }, ''); } catch { /* private modes */ } };
// links glide only once the page has settled: a browser still gliding to #floor would carry on past our own jump
const glide = () => { if (document.readyState === 'complete') setTimeout(() => root.classList.add('glide'), 60); else addEventListener('load', glide, { once: true }); };
const go = (at) => { if (at && E) scrollTo({ top: place(at), behavior: 'instant' }); else (at ? secs[at[0]] : anchor())?.scrollIntoView({ behavior: 'instant' }); };
let still = 0; addEventListener('scroll', () => { clearTimeout(still); still = setTimeout(mark, 250); }, { passive: true }); addEventListener('pagehide', mark); document.addEventListener('click', (e) => { if (e.target.closest?.('a[href^="#"]')) mark(); }, true); addEventListener('popstate', (e) => go(e.state?.at));

// ---------- start: text first, tower when it is ready, still pictures if it never is ----------
function flat(why) { // no WebGL, a lost context, or a very slow line: the same page with pictures
  const at = root.classList.contains('live') ? [here, 0, 0] : scrollY > 40 ? null : history.state?.at; E = null; root.classList.remove('live', 'going'); root.classList.add('flat'); tip.classList.remove('on'); slip.hidden = true; pool.forEach((p) => { p.hidden = true; }); panels.forEach((p, i) => { p.style.marginTop = p.style.marginBottom = p.style.opacity = secs[i].style.height = ''; }); if (query.has('debug')) console.warn('flat:', why);
  root.classList.remove('glide'); if (at?.[0] || anchor()) go(at); glide(); setInterval(() => { st.clock += 0.1; const i = reading(); st.s = st.i = i; if (i !== here) arrive(i); }, 100);
}
async function start() {
  if (query.has('flat') || typeof DecompressionStream === 'undefined') return flat('unsupported');
  dpr = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round((cv.clientWidth || root.clientWidth) * dpr); cv.height = Math.round((cv.clientHeight || innerHeight) * dpr); // the right size from the start, so nothing has to be thrown away
  try { E = createEngine(cv, query.has('gl')); } catch (e) { E = null; } if (!E) return flat('no webgl');
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (E) flat('context lost'); });
  const url = (id) => `assets/world/${id}.bin${VERSION ? '?v=' + VERSION : ''}`, left = FLOORS.map((f, i) => i), was = history.state?.at, first = was ? was[0] : Math.max(0, secs.indexOf(anchor()));
  // the display's own rhythm, taken while nothing is being drawn yet
  { const d = []; let p = 0; const tick = (t) => { if (p) d.push(t - p); p = t; if (d.length < 14) requestAnimationFrame(tick); else beat = clamp(d.sort((a, b) => a - b)[4] / 1000, 1 / 144, 1 / 29); }; requestAnimationFrame(tick); }
  try { await Promise.race([Promise.all([E.parts(url('parts')), E.room(FLOORS[first].id, url(FLOORS[first].id)), document.fonts.ready]), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 15000))]); } catch (e) { return flat(e.message); }
  if (!E) return; left.splice(first, 1); const goal = anchor(), at = scrollY > 40 && !goal ? [reading(), 0.2, 0] : was; root.classList.add('live'); measure(); if (at || goal) go(at); st.s = locate(scrollY).s; if (st.s < 0.02 && !st.paused) intro = 0; requestAnimationFrame(frame); poke(); glide();
  // new size: same step, new page. New words in a panel: hold the floor still around them. Below the vault there is only the footer, so nobody is pulled back up from there.
  let t = 0, turned = false; const again = (wait, size) => { turned ||= size; clearTimeout(t); t = setTimeout(() => { if (!E) return; const y0 = scrollY, L = locate(y0), a = stops[L.i].in; measure(); const b = stops[L.i], y = turned || L.f ? place([L.i, L.q, L.f]) : clamp(y0 + b.in - a, b.in, L.i < 9 ? b.out : Infinity); turned = false; if (Math.abs(y - scrollY) >= 1) scrollTo({ top: y, behavior: 'instant' }); poke(); }, wait); }, sum = () => panels.reduce((a, p) => a + p.offsetHeight, 0);
  let w0 = innerWidth, h0 = innerHeight; addEventListener('resize', () => { if (!wide.matches && innerWidth === w0 && Math.abs(innerHeight - h0) < 140) return; w0 = innerWidth; h0 = innerHeight; again(120, true); }); st.sum = sum(); panels.forEach((p) => new ResizeObserver(() => { const n = sum(); if (Math.abs(n - st.sum) > 6) { st.sum = n; again(0); } }).observe(p));
  const miss = {}, work = async () => { while (left.length && E) { left.sort((a, b) => Math.abs(a - st.s - 0.4) - Math.abs(b - st.s - 0.4)); const i = left.shift(); try { await E.room(FLOORS[i].id, url(FLOORS[i].id)); poke(); } catch { miss[i] = (miss[i] ?? 0) + 1; if (miss[i] < 5) { await new Promise((r) => setTimeout(r, 1000 * miss[i])); left.push(i); } } } }; await Promise.all([work(), work()]); root.dataset.ready = '1';
}
start();
if (query.has('debug')) window.bank = { st, S, view, demos, get E() { return E; }, get stops() { return stops; }, locate, measure };
