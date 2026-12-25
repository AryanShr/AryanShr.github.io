// QA screenshots: node tools/shots.mjs name=depth[:q][+selector][@WxH] ...   (dev server must be running)
// depth 3 = floor 3, 3.5 = halfway to the next. q = progress through the floor's hold. +selector clicks something first.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
fs.mkdirSync('shots', { recursive: true });
const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] }), base = process.env.BASE ?? 'http://localhost:4173/';
const jobs = process.argv.slice(2), run = async (a) => {
  const sec = a.match(/^([^=]+)=(#\w+)(?::(-?[\d.]+))?(?:@(\d+)x(\d+))?$/), m = sec ? [a, sec[1], 0, sec[3], undefined, sec[4], sec[5]] : a.match(/^([^=]+)=([\d.]+)(?::([\d.]+))?(?:\+([^@]+))?(?:@(\d+)x(\d+))?$/); if (!m) return console.log('bad arg', a); const [, name, d, q = 0.5, sel, w = 1440, h = 900] = m, phone = +w < 700;
  const c = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone, reducedMotion: process.env.CALM ? 'reduce' : 'no-preference' }), p = await c.newPage();
  p.on('console', (l) => ['error', 'warning'].includes(l.type()) && console.log(name, l.type(), l.text().slice(0, 300))); p.on('pageerror', (e) => console.log(name, 'pageerror', e.stack.slice(0, 500)));
  await p.goto(base + '?debug&gl'); await p.waitForFunction(() => document.documentElement.dataset.ready || document.documentElement.classList.contains('flat'), null, { timeout: 25000 }).catch(() => console.log(name, 'never became ready'));
  await p.evaluate(([d, q]) => { const s = window.map?.stops, i = Math.floor(d), f = d - i; if (s) scrollTo({ top: f ? s[i].out + (s[i + 1].in - s[i].out) * f : s[i].in + (s[i].out - s[i].in) * q, behavior: 'instant' }); }, [+d, +q]);
  if (sec) await p.evaluate(([q, d]) => scrollTo({ top: document.querySelector(q).getBoundingClientRect().top + scrollY + innerHeight * d, behavior: 'instant' }), [sec[2], +(sec[3] ?? 0)]);
  await p.waitForTimeout(+(process.env.DWELL ?? 1500)); if (sel) { await p.click(sel); await p.waitForTimeout(+(process.env.WAIT ?? 1700)); }
  await p.screenshot({ path: `shots/${name}.png` }); console.log(name, JSON.stringify(await p.evaluate(() => ({ s: +window.map?.st.s.toFixed(3), q: +window.map?.st.q.toFixed(2), ...window.map?.E?.stats, wide: document.documentElement.scrollWidth - innerWidth, tall: document.documentElement.scrollHeight / innerHeight | 0 })))); await c.close();
};
const lanes = [0, 1, 2].map(async () => { while (jobs.length) await run(jobs.shift()); }); await Promise.all(lanes); await b.close();
