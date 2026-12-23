// Isolation Forest (Liu, Ting and Zhou, 2008). Random splits isolate odd points
// in fewer steps than ordinary ones; the average path length becomes the score.
const EULER = 0.5772156649;
export const avgPath = (n) => (n <= 1 ? 0 : n === 2 ? 1 : 2 * (Math.log(n - 1) + EULER) - (2 * (n - 1)) / n);

function grow(rows, depth, limit, rnd) {
  if (depth >= limit || rows.length <= 1) return { size: rows.length };
  const dims = rows[0].length, start = (rnd() * dims) | 0;
  for (let k = 0; k < dims; k++) {
    const f = (start + k) % dims; let lo = Infinity, hi = -Infinity;
    for (const r of rows) { if (r[f] < lo) lo = r[f]; if (r[f] > hi) hi = r[f]; }
    if (hi - lo < 1e-9) continue;
    const at = lo + rnd() * (hi - lo), l = [], r = []; for (const x of rows) (x[f] < at ? l : r).push(x);
    if (!l.length || !r.length) continue;
    return { f, at, l: grow(l, depth + 1, limit, rnd), r: grow(r, depth + 1, limit, rnd) };
  }
  return { size: rows.length };
}
export function train(rows, { trees = 64, sample = 64, rnd = Math.random } = {}) {
  const n = Math.min(sample, rows.length), limit = Math.ceil(Math.log2(Math.max(2, n))), forest = [];
  for (let t = 0; t < trees; t++) { const pick = rows.slice(); for (let i = 0; i < n; i++) { const j = i + ((rnd() * (pick.length - i)) | 0); [pick[i], pick[j]] = [pick[j], pick[i]]; } forest.push(grow(pick.slice(0, n), 0, limit, rnd)); }
  return { forest, norm: avgPath(n), n };
}
export function walk(tree, x) { const path = []; let node = tree, depth = 0; while (node.f !== undefined) { const left = x[node.f] < node.at; path.push(left ? 0 : 1); node = left ? node.l : node.r; depth++; } return { path, length: depth + avgPath(node.size) }; }
export function score(model, x) { let s = 0; for (const t of model.forest) s += walk(t, x).length; return 2 ** (-s / model.forest.length / model.norm); }
