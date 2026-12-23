// The controls in the text column. Each one drives the machine on its floor.
import { SPOTS } from './layout.js';
import { drawerCount } from './floors.js';
import { watch, typical } from './lib/behaviour.js';
import { train, score } from './lib/iforest.js';
import { ask } from './lib/ask.js';
import { inspect } from './lib/winsec.js';

const $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)];
export function initDemos({ st, S, mail, wake, act }) {
  const log = { t0: performance.now(), no: 0, yes: 0, peak: 0, sent: 0, paid: 0, dup: 0, coins: 0, boxes: 0, caught: 0, pushed: 0 }, spots = [], say = (box, text) => { $('.say', box).textContent = text; }, T = () => st.clock, spot = (o) => spots.push({ ...o, key: o.floor + spots.length });

  // front desk
  { const box = $('#d-desk'), LINES = { emulator: 'NOPE. That is a laptop doing an impression of a phone.', clone: 'NOPE. That app was not signed by us. Nice icon, though.', photo: 'NOPE. Photos do not blink. We checked.', real: 'Real phone, real face. Welcome in. Please don’t rob us.' }, btns = $$('button', box); let turn = 0;
    const run = (k) => { const ok = k === 'real'; S.desk.at = T(); S.desk.ok = ok; ok ? log.yes++ : log.no++; btns.forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === k)); say(box, 'Checking the device, then the face…'); wake(7); act('phone', 0, 1.2); clearTimeout(run.t); run.t = setTimeout(() => { say(box, LINES[k]); act(ok ? 'stand' : 'shrug', ok ? 0 : 1, 2.2); }, 1100); };
    btns.forEach((b) => b.addEventListener('click', () => run(b.dataset.k))); spot({ floor: 'desk', p: [2.85, 2.4, -2.8], r: 1.5, tip: 'Try a disguise', run: () => run(['photo', 'emulator', 'clone'][turn++ % 3]) }); }

  // the forest: a real model, trained on this visit
  const bee = watch(); { const box = $('#d-forest'), num = $('#score'), bar = $('.meter i i', box), note = $('#trained'); let model = null, shown = 0.4, mood = '', since = 0;
    const learn = () => { const need = Math.max(24, 160 - bee.own), rows = [...bee.rows, ...typical(need)]; model = train(rows, { trees: 64, sample: 64 }); S.forest.model = model; S.forest.born = T(); note.textContent = `Trained just now, in this tab, on ${bee.own} of your movements and ${need} typical ones. Nothing is stored or sent.`; wake(3); };
    const suspicious = () => { bee.boost = 26; wake(5); act('shrug', 1, 2.4); }; $('button', box).addEventListener('click', suspicious); spot({ floor: 'forest', p: [-3.0, 2.3, -2.5], r: 1.5, tip: 'Your path is the lit one', run: suspicious });
    setInterval(() => { if (document.hidden) return; const x = bee.tick(), on = Math.round(st.s) === 2; if (on && !model) learn(); if (!model) return; const v = score(model, x); shown += (v - shown) * 0.35; S.forest.x = x; S.forest.score = shown; log.peak = Math.max(log.peak, shown); if (!on) return;
      num.textContent = shown.toFixed(2); bar.style.transform = `scaleX(${shown.toFixed(3)})`; const m = shown > 0.62 ? 'odd' : shown > 0.54 ? 'jumpy' : 'calm'; if (m !== mood && performance.now() - since > 900) { mood = m; since = performance.now(); box.classList.toggle('odd', m === 'odd'); say(box, { calm: 'Moving like a person so far.', jumpy: 'A little jumpy. The trees are leaning in.', odd: 'People do not move like that. You have been flagged.' }[m]); } }, 100);
    spots.learn = learn; }

  // payments: one key, one payout
  { const box = $('#d-pay'), P = S.pay; let key = 1, paidKey = 0; const show = () => { $('#p-sent').textContent = log.sent; $('#p-paid').textContent = log.paid; $('#p-dup').textContent = log.dup; };
    const run = () => { const dup = paidKey === key; log.sent++; if (dup) log.dup++; else { log.paid++; paidKey = key; setTimeout(() => { P.paidAt = T(); }, 1500); } P.press = T(); if (P.caps.length < 40) P.caps.push({ t: T(), dup, r: Math.random() * 2 - 1 }); show(); wake(4); say(box, dup ? ['Same key. Already paid. Into the bin.', 'Still the same key. Still ₹100.', 'The machine remembers you.', 'You can stop now.', 'Your thumb must be tired.'][Math.min(4, Math.floor(log.dup / 2))] : `Request ${log.sent} carries a new key. ₹100, coming up.`); if (dup) act('reach', 0.4, 0.8); };
    $('[data-k=go]', box).addEventListener('click', run); $('[data-k=new]', box).addEventListener('click', () => { if (paidKey === key) key++; say(box, 'Fresh key. The next press will pay, once.'); }); spot({ floor: 'payments', p: [2.5, 1.0, -1.9], r: 0.95, tip: 'Withdraw ₹100', run }); }

  // counting room
  { const box = $('#d-count'), names = SPOTS.columns.map((c) => c[1]), run = (i) => { if (T() - S.count.at < 3) return; S.count.col = i ?? Math.floor(Math.random() * 5); S.count.at = T(); log.coins++; const n = names[S.count.col], seen = 6 + Math.floor(Math.random() * 30); wake(5); act('reach', 0, 1.4); say(box, 'Got one. Easy.'); setTimeout(() => { say(box, `${n} is ₹1 short. Noticed after ${seen} events. Put it back.`); act('shrug', 1, 1.8); }, 1300); };
    $('button', box).addEventListener('click', () => run()); SPOTS.columns.forEach(([x], i) => spot({ floor: 'counting', p: [x, 2.3, SPOTS.colZ], r: 0.85, tip: `Take one from ${names[i]}`, run: () => run(i) })); }

  // the archive
  { const box = $('#d-ask'), input = $('#ask'), sql = $('.sql', box), hash = (s, k) => { let h = 2166136261 ^ k; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) % drawerCount; };
    const run = (q) => { const r = ask(q); if (!r) { say(box, 'Ask in a few words, like “his best project”.'); return; } const found = r.id !== undefined && r.id !== null && r.id !== -1, seed = found ? String(r.id) : q; S.archive.picks = [0, 1, 2, 3, 4].map((k) => (k < 4 ? hash(q, k + 7) : hash(seed, 99))); S.archive.none = !found; S.archive.at = T(); wake(10); act('reach', 0, 1.6); say(box, r.answer); sql.hidden = !r.sql; sql.textContent = r.sql ? 'Sample SQL: ' + r.sql : ''; };
    box.addEventListener('submit', (e) => { e.preventDefault(); run(input.value.trim() || input.placeholder); }); $$('.chips button', box).forEach((b) => b.addEventListener('click', () => { input.value = b.textContent; run(b.textContent); })); const qs = ['Has he won anything?', 'What is his biggest project?', 'Which languages does he know?', 'What does he do with AI?']; let n = 0; for (const [x, y] of [[-2.6, 3.4], [2.6, 3.4], [-1, 4], [1.2, 4]]) spot({ floor: 'archive', p: [x, y, -5], r: 1.4, tip: 'Open a drawer', run: () => { const q = qs[n++ % qs.length]; input.value = q; run(q); } }); }

  // night shift
  { const box = $('#d-push'), input = $('#line'), run = () => { const r = inspect(input.value); S.night.at = T(); S.night.ok = r.ok; r.ok ? log.pushed++ : log.caught++; wake(6); say(box, 'WinSec is reading it…'); clearTimeout(run.t); run.t = setTimeout(() => { say(box, r.ok ? (input.value.trim() ? 'Clean. Off it goes.' : 'Nothing to push. Suspicious, but allowed.') : `Stopped at the gate. ${r.why}.`); if (!r.ok) act('shrug', 1, 1.8); }, 1300); };
    box.addEventListener('submit', (e) => { e.preventDefault(); run(); }); $$('.chips button', box).forEach((b) => b.addEventListener('click', () => { input.value = b.dataset.l; run(); })); spot({ floor: 'night', p: [3.0, 1.4, -1.6], r: 1.4, tip: 'Push it', run }); }

  // engine room
  { const box = $('#d-engine'), G = S.engine, run = (i) => { if (T() - G.gone < 2.2 && T() - G.back < 0) return; G.i = i ?? Math.floor(Math.random() * 15); G.gone = T(); G.back = 1e9; log.boxes++; const t0 = performance.now(); say(box, '14 of 15 running. Crane on its way.'); wake(4); act('reach', 0.7, 1.2); G.done = () => say(box, `15 of 15 running. Replaced in ${((performance.now() - t0) / 1000).toFixed(1)} seconds.`); };
    G.back = 1e9 * 0 - 9; $('button', box).addEventListener('click', () => run()); SPOTS.containers.forEach(([x, y, z], i) => spot({ floor: 'engine', p: [x, y + 0.5, z + 0.6], r: 0.85, tip: 'Knock this one out', run: () => run(i) })); }

  // evidence: rows and exhibits light each other up; scrolling walks through them
  const rows = $$('#d-shelf li'); let held = -1, lit = -1; const light = (i) => { if (i === lit) return; lit = i; S.evidence.on = i; rows.forEach((r, k) => r.classList.toggle('on', k === i)); };
  rows.forEach((r, i) => { r.addEventListener('pointerenter', () => { held = i; light(i); wake(1.5); }); r.addEventListener('pointerleave', () => { held = -1; }); }); SPOTS.exhibits.forEach(([, x, y], i) => spot({ floor: 'evidence', p: [x, y + 0.5, -4.6], r: 0.8, tip: null, over: (on) => { held = on ? i : -1; if (on) light(i); wake(1.5); } }));
  setInterval(() => { if (Math.round(st.s) === 8 && held < 0) light(st.q > 0.02 ? Math.min(9, Math.floor(st.q * 10.4)) : -1); if (Math.round(st.s) === 9) report(); }, 120);

  // the vault: what the building saw
  const rep = $('#d-report'), dl = $('dl', rep), lines = () => { const sec = Math.round((performance.now() - log.t0) / 1000), out = [['Time inside', `${Math.floor(sec / 60)} min ${sec % 60} s`]]; if (log.no + log.yes) out.push(['Disguises rejected', `${log.no} of ${log.no + log.yes}`]); if (log.peak) out.push(['Highest anomaly score', log.peak.toFixed(2)]); if (log.sent) out.push(['Withdrawals', `${log.sent} sent, ${log.paid} paid`]); if (log.coins) out.push(['Coins returned', log.coins]); if (log.caught + log.pushed) out.push(['Pushes stopped', `${log.caught} of ${log.caught + log.pushed}`]); if (log.boxes) out.push(['Containers replaced', log.boxes]); out.push(['Cash still in your bag', '₹0']); return out; };
  let sig = ''; const report = () => { const l = lines(), k = JSON.stringify(l.slice(1)); if (k === sig) { dl.children[1].textContent = l[0][1]; return; } sig = k; rep.hidden = false; dl.replaceChildren(...l.flatMap(([a, b]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = a; d.textContent = b; return [t, d]; })); };
  $('button', rep).addEventListener('click', async (e) => { const text = 'I tried to rob Aryan Shrivastav’s bank.\n' + lines().map(([a, b]) => `${a}: ${b}`).join('\n') + '\nhttps://aryanshr.github.io/'; try { await navigator.clipboard.writeText(text); e.target.textContent = 'Copied'; } catch { e.target.textContent = 'Could not copy'; } setTimeout(() => { e.target.textContent = 'Copy my report'; }, 1800); });
  return { spots, log, enter(id) { if (id === 'forest') spots.learn(); if (id === 'vault') report(); } };
}
