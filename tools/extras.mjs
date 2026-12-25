// Pictures made from the same models: contour lines for the plain pages, small pictures for the overview,
// and the portrait of the two walkers. node tools/extras.mjs [contours thumbs pair]  (dev server must be running for pair)
import { execFileSync } from 'node:child_process'; import fs from 'node:fs';
import { rooms } from './world.mjs'; import { CHAPTERS, W, L } from '../src/map.js';
const only = process.argv.slice(2), want = (k) => !only.length || only.includes(k);
if (want('contours')) { // the real contour lines of three landscapes, side by side
  const S = 26, f = (v) => Math.round(v * 10) / 10, d = []; ['ridge', 'stars', 'river'].forEach((id, k) => { const ld = rooms.find((r) => r.id === id).build().land; for (const lv of ld.levels) for (const l of lv.loops) { const p = l.filter((_, i) => i % 3 === 0); if (p.length < 5) continue; d.push('M' + p.map(([x, w]) => `${f((x + W / 2 + k * (W - 1.6)) * S)} ${f((L - w) * S)}`).join('L') + 'z'); } });
  fs.writeFileSync('assets/contours.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f((3 * W - 3.2) * S)} ${f(L * S)}"><path d="${d.join('')}" fill="none" stroke="#000" stroke-width="1.3"/></svg>`); console.log('contours', fs.statSync('assets/contours.svg').size);
}
if (want('thumbs')) { fs.mkdirSync('assets/thumbs', { recursive: true }); for (const c of CHAPTERS.slice(1, 12)) { execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `assets/stills/${c.id}.webp`, '-vf', 'crop=960:720:100:120,scale=480:360', '-quality', '76', `assets/thumbs/${c.id}.webp`]); } console.log('thumbs', fs.readdirSync('assets/thumbs').map((n) => fs.statSync('assets/thumbs/' + n).size).join(' ')); }
if (want('pair')) {
  const { chromium } = await import('playwright-core'), b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] }), p = await b.newPage({ viewport: { width: 900, height: 900 } }); p.on('pageerror', (e) => console.log(e.stack.slice(0, 400)));
  await p.goto('http://localhost:4173/tools/pair.html'); await p.waitForFunction(() => document.title === 'ok', null, { timeout: 15000 }); await p.waitForTimeout(200); await p.screenshot({ path: '.cache/pair.png', omitBackground: true }); await b.close(); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', '.cache/pair.png', '-quality', '86', 'assets/pair.webp']); console.log('pair', fs.statSync('assets/pair.webp').size);
}
