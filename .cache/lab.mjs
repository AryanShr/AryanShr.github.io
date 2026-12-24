// node .cache/lab.mjs out.png "s=1&span=15" [WxH] ... many pairs "name|query|WxH"
import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
await Promise.all(process.argv.slice(2).map(async (a) => { const [name, q, wh = '1440x900'] = a.split('|'), [w, h] = wh.split('x').map(Number), p = await b.newPage({ viewport: { width: w, height: h } }); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(name, m.text().slice(0, 400))); p.on('pageerror', (e) => console.log(name, e.stack.slice(0, 600))); await p.goto('http://localhost:4173/.cache/lab.html?' + q); await p.waitForFunction(() => document.title.startsWith('ok'), null, { timeout: 15000 }).catch(() => console.log(name, 'timeout')); await p.waitForTimeout(150); await p.screenshot({ path: `shots/${name}.png` }); console.log(name, await p.title()); }));
await b.close();
