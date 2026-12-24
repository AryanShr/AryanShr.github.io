// The recommender from the college project, small enough for a page: TF-IDF over
// genres, nearest neighbours by cosine, the closest ten put in order of rank.
let D = null;
export async function load(url) {
  if (D) return D; const r = await fetch(url); if (!r.ok) throw new Error('no list'); const [head, ...rows] = (await r.text()).split('\n'), genres = head.split('\t'), A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!#$%&()*+,-./:;<=>?@^_{|}~';
  const list = rows.map((l) => { const [title, g, score, rank] = l.split('\t'); return { title, g: [...g].map((c) => A.indexOf(c)), score, rank: +rank }; }), df = new Float32Array(genres.length); for (const a of list) for (const g of a.g) df[g]++;
  const idf = df.map((n) => Math.log((1 + list.length) / (1 + n)) + 1); for (const a of list) a.len = Math.sqrt(a.g.reduce((s, g) => s + idf[g] ** 2, 0));
  return (D = { list, genres, idf });
}
const plain = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
export function find(q) { const p = plain(q); if (!p || !D) return null; const hit = (f) => D.list.find((a) => f(plain(a.title))); return hit((t) => t === p) ?? hit((t) => t.startsWith(p)) ?? hit((t) => t.includes(p)) ?? hit((t) => p.split(' ').every((w) => t.includes(w))) ?? null; }
export function alike(a, n = 5) {
  const near = D.list.filter((b) => b !== a).map((b) => { let s = 0; for (const g of b.g) if (a.g.includes(g)) s += D.idf[g] ** 2; return [s / (a.len * b.len), b]; }).sort((x, y) => y[0] - x[0]).slice(0, 10);
  return near.map((x) => x[1]).sort((x, y) => x.rank - y.rank).slice(0, n);
}
export const shared = (a, b) => a.g.filter((g) => b.g.includes(g)).map((g) => D.genres[g]);
