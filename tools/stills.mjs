// Fallback pictures and the share image, photographed from the running site.
// node tools/stills.mjs [payments og ...]   (dev server must be running, needs ffmpeg)
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
fs.mkdirSync('assets/stills', { recursive: true }); fs.mkdirSync('.cache/stills', { recursive: true });
const IDS = ['roof', 'desk', 'forest', 'payments', 'counting', 'archive', 'night', 'engine', 'evidence', 'vault'], b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
const shoot = async (list) => { const p = await (await b.newContext({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 1.5 })).newPage(); await p.goto('http://localhost:4173/?debug&gl'); await p.waitForFunction(() => document.documentElement.dataset.ready); await p.addStyleTag({ content: '.panel,.bar,.lift,#tip{visibility:hidden!important}' });
  for (const i of list) { await p.evaluate((i) => { const s = window.bank.stops[i]; scrollTo({ top: s.in + (s.out - s.in) * (i === 9 ? 0.95 : 0.45), behavior: 'instant' }); }, i); await p.waitForTimeout({ 2: 6200, 3: 3900, 5: 4300, 7: 4700, 9: 5400 }[i] ?? 3300); // the moment each verdict is up
    const f = `.cache/stills/${IDS[i]}.png`; await p.screenshot({ path: f, clip: { x: 440, y: 20, width: 1050, height: 860 } }); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', f, '-vf', 'scale=1100:-2', '-quality', '80', `assets/stills/${IDS[i]}.webp`]); } };
const og = async () => { const p = await (await b.newContext({ viewport: { width: 1200, height: 674 }, deviceScaleFactor: 1 })).newPage(); await p.goto('http://localhost:4173/?debug&gl'); await p.waitForFunction(() => document.documentElement.dataset.ready); await p.addStyleTag({ content: '.bar,.lift,#tip,.hero>:not(h1):not(.who){display:none!important} .hero h1{font-size:92px!important} .who{font-size:21px}' }); await p.waitForTimeout(2800); await p.screenshot({ path: 'assets/og.png', clip: { x: 0, y: 40, width: 1200, height: 630 } }); };
const only = process.argv.slice(2), want = (list) => shoot(list.filter((i) => !only.length || only.includes(IDS[i])));
await Promise.all([want([0, 1, 2]), want([3, 4, 5]), want([6, 7]), want([8, 9]), (!only.length || only.includes('og')) && og()]); await b.close(); for (const f of fs.readdirSync('assets/stills')) console.log(f, fs.statSync('assets/stills/' + f).size);
