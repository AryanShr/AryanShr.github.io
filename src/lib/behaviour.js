// Turns the visitor's pointer and scrolling into four numbers, ten times a
// second: speed, how sharply the pointer turns, scroll speed, and reversals.
// Kept in memory only. Nothing is stored or sent.
export function watch() {
  const rows = [], now = { x: null, y: null, dist: 0, turn: 0, scroll: 0, flips: 0, ang: null, dir: 0, sy: window.scrollY }, recent = [];
  addEventListener('pointermove', (e) => {
    if (now.x !== null) { const dx = e.clientX - now.x, dy = e.clientY - now.y, d = Math.hypot(dx, dy); if (d > 2) { const a = Math.atan2(dy, dx); if (now.ang !== null) { let t = Math.abs(a - now.ang); if (t > Math.PI) t = 2 * Math.PI - t; now.turn += t; if (t > 2.2) now.flips++; } now.ang = a; now.dist += d; } }
    now.x = e.clientX; now.y = e.clientY;
  }, { passive: true });
  addEventListener('scroll', () => { const d = window.scrollY - now.sy; now.sy = window.scrollY; now.scroll += Math.abs(d); const s = Math.sign(d); if (s && now.dir && s !== now.dir) now.flips++; if (s) now.dir = s; }, { passive: true });
  const api = {
    rows, own: 0, boost: 0,
    tick() {
      const b = api.boost; if (b) api.boost = Math.max(0, b - 1);
      const v = [Math.log1p((now.dist + b * 90) / 12), Math.min(6, now.turn + b * 0.7), Math.log1p((now.scroll + b * 25) / 12), Math.min(5, now.flips + (b ? 2 : 0))]; now.dist = now.turn = now.scroll = now.flips = 0;
      recent.push(v); if (recent.length > 4) recent.shift();
      if (!b && v.some((q) => q > 0)) { rows.push(v); api.own++; if (rows.length > 512) rows.shift(); }
      return recent.reduce((m, r) => m.map((q, i) => q + r[i] / recent.length), [0, 0, 0, 0]);
    },
  };
  return api;
}
// calm, typical movement, used to top up the training set for new arrivals
export function typical(n, rnd = Math.random) {
  const g = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd()), out = [];
  for (let i = 0; i < n; i++) { const still = rnd() < 0.3, sc = rnd() < 0.45; out.push([still ? 0 : Math.max(0, 1.3 + g() * 0.6), still ? 0 : Math.max(0, 0.45 + g() * 0.35), sc ? Math.max(0, 1.9 + g() * 0.6) : 0, rnd() < 0.06 ? 1 : 0]); }
  return out;
}
