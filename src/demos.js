// The controls in the text column. Each one drives the machine on its floor.
import { SPOTS } from './layout.js';
import { drawerAt } from './floors.js';
import { watch, typical } from './lib/behaviour.js';
import { train, score } from './lib/iforest.js';
import { ask } from './lib/ask.js';
import { inspect } from './lib/winsec.js';

const $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)];
export function initDemos({ st, S, mail, wake, act }) {
  // what the visitor did; anything a machine did by itself is left out of the report
  const log = { t0: performance.now(), no: 0, yes: 0, peak: 0, sent: 0, paid: 0, coins: 0, boxes: 0, caught: 0, pushed: 0 }, spots = [], T = () => st.clock, spot = (o) => spots.push({ ...o, key: o.floor + spots.length });
  // the camera leans towards this spot for a while, after a wait
  const lean = (x, y, sec, wait = 0) => { S.punch = { at: T() + wait, x, y, sec }; };
  const say = (box, text) => { $('.say', box).textContent = text; }, after = (box, ms, fn) => { clearTimeout(box.wait); box.wait = setTimeout(fn, ms); };
  // each demo plays itself once when the burglar lands, silently for screen readers, unless somebody got there first
  const plays = {}, used = new Set(), mine = (id, box) => { used.add(id); $('.say', box).setAttribute('aria-live', 'polite'); see($('.say', box)); };
  const see = (el) => requestAnimationFrame(() => { const low = el.getBoundingClientRect().bottom - innerHeight + 14; if (low > 0) scrollBy({ top: low + 20, behavior: st.paused ? 'instant' : 'smooth' }); });
  const auto = (id) => { const p = plays[id]; if (!p || used.has(id)) return; const o = $('.say', p.box); o.setAttribute('aria-live', 'off'); setTimeout(() => o.setAttribute('aria-live', 'polite'), 7000); p.run(); };

  // front desk
  { const box = $('#d-desk'), LINES = { emulator: 'NOPE. That is a laptop doing an impression of a phone.', clone: 'NOPE. That app was not signed by me. Nice icon, though.', photo: 'NOPE. Photos do not blink. I checked.', real: 'Real phone, real face. Welcome in. Please don’t rob me.' }, btns = $$('button', box); let turn = 0;
    const run = (k, self) => { const ok = k === 'real'; if (!self) { mine('desk', box); ok ? log.yes++ : log.no++; } S.desk.at = T(); S.desk.ok = ok; btns.forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === k)); say(box, 'Checking the device, then the face…'); wake(7); act('phone', 0, 1.2); lean(2.5, 2.45, 2.6, 0.95); after(box, 1100, () => { say(box, LINES[k]); act(ok ? 'cheer' : 'caught', ok ? 0 : 1, 2.2); }); };
    plays.desk = { box, run: () => run('photo', true) }; btns.forEach((b) => b.addEventListener('click', () => run(b.dataset.k))); spot({ floor: 'desk', p: [2.85, 2.4, -2.8], r: 1.5, tip: 'Try a disguise', run: () => run(['photo', 'emulator', 'clone'][turn++ % 3]) }); }

  // the forest: a real model, trained on this visit
  const bee = watch(); { const box = $('#d-forest'), num = $('#score'), bar = $('.meter i i', box), note = $('#trained'); let model = null, shown = 0.4, mood = '', since = 0, show = 0;
    const learn = () => { const need = Math.max(24, 160 - bee.own), rows = [...bee.rows, ...typical(need)]; model = train(rows, { trees: 64, sample: 64 }); S.forest.model = model; S.forest.born = T(); note.textContent = `Trained just now, in this tab, on ${bee.own} of your moves and ${need} typical ones. Nothing is stored or sent.`; wake(3); };
    const suspicious = (self) => { if (self === true) { show = performance.now() + 7000; say(box, 'Watch. This is how a bot moves.'); } else { mine('forest', box); show = 0; say(box, 'Oh, very subtle.'); } mood = ''; since = performance.now(); bee.boost = 24; wake(5); act('cheer', 0.6, 0.9); };
    plays.forest = { box, run: () => suspicious(true) }; $('button', box).addEventListener('click', suspicious); spot({ floor: 'forest', p: [-3.0, 2.3, -2.5], r: 1.5, tip: 'Your path is the lit one', run: suspicious });
    setInterval(() => { if (document.hidden) return; const x = bee.tick(), on = Math.round(st.s) === 2; if (on && !model) learn(); if (!model) return; const v = score(model, x); shown += (v - shown) * 0.35; S.forest.x = x; S.forest.score = shown; if (performance.now() > show) log.peak = Math.max(log.peak, shown); if (!on) return;
      num.textContent = shown.toFixed(2); bar.style.transform = `scaleX(${shown.toFixed(3)})`; const m = shown > 0.62 ? 'odd' : shown > 0.54 ? 'jumpy' : 'calm'; if (m !== mood && performance.now() - since > 900) { mood = m; since = performance.now(); box.classList.toggle('odd', m === 'odd'); say(box, { calm: 'Moving like a person so far.', jumpy: 'A little jumpy. The trees are leaning in.', odd: show > performance.now() ? 'People do not move like that. Flagged.' : 'People do not move like that. You have been flagged.' }[m]); if (m === 'odd') { S.forest.flagAt = T(); lean(-0.6, 3.1, 2.4); act('caught', 1, 2.3); } } }, 100);
    spots.learn = learn; }

  // payments: one press, a stuttering network, one payout
  { const box = $('#d-pay'), P = S.pay, n = { sent: 0, paid: 0, dup: 0 }, later = (sec, fn) => setTimeout(fn, sec * 1000), show = () => { $('#p-sent').textContent = n.sent; $('#p-paid').textContent = n.paid; $('#p-dup').textContent = n.dup; }; let any = false, again = 0;
    const send = (dup, wait, self) => { if (P.caps.length < 60) P.caps.push({ t: T() + wait, dup, r: Math.random() * 2 - 1 }); later(wait, () => { n.sent++; if (!self) log.sent++; show(); }); if (dup) later(wait + 1.65, () => { n.dup++; P.dupAt = T(); show(); }); else later(wait + 1.1, () => { n.paid++; if (!self) log.paid++; P.paidAt = T(); show(); }); };
    const run = (self) => { if (!self) mine('payments', box); any = true; again = 0; P.press = T(); act('press', 0, 0.55); for (let k = 0; k < 5; k++) send(k > 0, k * 0.24, self); wake(5); lean(-2.0, 2.5, 2.7, 0.8); say(box, 'You pressed once. The network keeps resending it…'); after(box, 2750, () => { say(box, 'Five arrived with the same key. One was paid, four were binned.'); if (!self) act('cheer', 0, 1); }); };
    const same = () => { if (!any) return run(); mine('payments', box); P.press = T(); act('press', 0, 0.55); send(true, 0); lean(-1.6, 1.9, 1.7, 1.2); wake(4); again++; after(box, 60, () => say(box, ['Same key as before. Already paid. Into the bin.', 'Still the same key. Still ₹100.', 'The machine remembers you.', 'Your thumb must be tired.'][Math.min(3, again - 1)])); };
    plays.payments = { box, run: () => run(true) }; $('[data-k=go]', box).addEventListener('click', () => run()); $('[data-k=same]', box).addEventListener('click', same); spot({ floor: 'payments', p: [2.5, 1.0, -1.9], r: 0.95, tip: 'Withdraw ₹100', run: () => run() }); }

  // counting room
  { const box = $('#d-count'), names = SPOTS.columns.map((c) => c[1]), run = (i, self) => { if (T() - S.count.at < 3) return; if (!self) { mine('counting', box); log.coins++; } S.count.col = i ?? Math.floor(Math.random() * 4); S.count.at = T(); const n = names[S.count.col], seen = 6 + Math.floor(Math.random() * 30); wake(5); act('take', 0, 1.1); lean(SPOTS.columns[S.count.col][0] * 0.75, 2.9, 2.2, 0.7); say(box, 'Got one. Easy.'); after(box, 1000, () => { say(box, `${n} is ₹1 short. Caught ${seen} events later. Put it back.`); act('caught', 1, 1.9); }); };
    plays.counting = { box, run: () => run(1, true) }; $('button', box).addEventListener('click', () => run()); SPOTS.columns.forEach(([x], i) => spot({ floor: 'counting', p: [x, 2.3, SPOTS.colZ], r: 0.85, tip: `Take one from ${names[i]}`, run: () => run(i) })); }

  // the archive
  { const box = $('#d-ask'), input = $('#ask'), sql = $('.sql', box), hash = (s, k) => { let h = 2166136261 ^ k; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); return (h ^ (h >>> 15)) >>> 0; };
    // drawers on the back wall, far enough apart to read their names; the same answer always comes from the same drawer
    const pick = (seed, n, taken = []) => { const o = [...taken]; for (let k = 0; o.length < n + taken.length && k < 600; k++) { const i = hash(seed, k) % 1100, [x, y] = drawerAt(i); if (y > 2.3 && y < 4.55 && Math.abs(x) < 3.7 && o.every((j) => { const [u, v] = drawerAt(j); return Math.abs(x - u) > 1.7 || Math.abs(y - v) > 0.6; })) o.push(i); } return o.slice(taken.length); };
    const JUNK = ['tbl_cust_x2', 'usr_mst_old', 'tmp_2019_bak', 'evt_log_v3', 'mstr_dtl_new', 'acct_hdr_2', 'zz_do_not_use', 'rpt_final_FINAL', 'xref_17', 'lkp_typ_cd'];
    const run = (q, self) => { const r = ask(q); if (!self) mine('archive', box); if (!r) { say(box, 'Ask in a few words, like “his best project”.'); return; } const found = r.id !== undefined && r.id !== null && r.id !== -1, seed = found ? String(r.id) : q, last = pick(seed, 1), j = hash(q, 3); S.archive.picks = [...pick(q, 4, last), ...last]; S.archive.names = [0, 1, 2, 3].map((k) => JUNK[(j + k * 3) % 10]).concat(found ? r.sql.match(/FROM ([\w.]+)/)[1] : '0 rows'); S.archive.head = r.head; S.archive.none = !found; S.archive.at = T(); wake(10); lean(0.9, 2.7, 3.4, 1.5); act('phone', 0, 1.6); say(box, (self ? `“${q}” ` : '') + r.answer); sql.hidden = !r.sql; sql.textContent = r.sql ? 'Sample SQL: ' + r.sql : ''; };
    plays.archive = { box, run: () => run(input.placeholder, true) }; box.addEventListener('submit', (e) => { e.preventDefault(); run(input.value.trim() || input.placeholder); }); $$('.chips button', box).forEach((b) => b.addEventListener('click', () => { input.value = b.textContent; run(b.textContent); })); const qs = ['Has he won anything?', 'What is his biggest project?', 'Which languages does he know?', 'What does he do with AI?']; let n = 0; for (const [x, y] of [[-2.6, 3.4], [2.6, 3.4], [-1, 4], [1.2, 4]]) spot({ floor: 'archive', p: [x, y, -5], r: 1.4, tip: 'Open a drawer', run: () => { const q = qs[n++ % qs.length]; input.value = q; run(q); } }); }

  // night shift
  { const box = $('#d-push'), input = $('#line'), run = (self) => { const r = inspect(input.value); if (!self) { mine('night', box); r.ok ? log.pushed++ : log.caught++; } S.night.at = T(); S.night.ok = r.ok; wake(6); lean(2.3, 2.9, 2.7, 1.0); say(box, 'WinSec is reading it…'); after(box, 1300, () => { say(box, r.ok ? (input.value.trim() ? 'Clean. Off it goes.' : 'Nothing to push. Suspicious, but allowed.') : `Stopped at the gate. ${r.why}.`); act(r.ok ? 'cheer' : 'caught', r.ok ? 0 : 1, 1.9); }); };
    plays.night = { box, run: () => run(true) }; box.addEventListener('submit', (e) => { e.preventDefault(); run(); }); $$('.chips button', box).forEach((b) => b.addEventListener('click', () => { input.value = b.dataset.l; run(); })); spot({ floor: 'night', p: [2.3, 1.4, -0.7], r: 1.4, tip: 'Push it', run: () => run() }); }

  // engine room
  { const box = $('#d-engine'), G = S.engine, run = (i, self) => { if (T() - G.gone < 2.2 && G.back > 1e8) return; if (!self) { mine('engine', box); log.boxes++; } G.i = i ?? Math.floor(Math.random() * 15); G.gone = T(); G.back = 1e9; const t0 = performance.now(); { const [x, y] = SPOTS.containers[G.i]; lean(x * 0.8, y + 0.7, 2.5, 0.05); } say(box, '14 of 15 running. Crane on its way.'); wake(4); act('steer', 0.9, 1.7);
      G.done = () => { G.done = null; say(box, `15 of 15 running. Replaced in ${((performance.now() - t0) / 1000).toFixed(1)} seconds.`); act('cheer', 0, 0.9); }; after(box, 2600, () => { if (G.back > 1e8) { G.back = T(); G.done?.(); } }); };
    G.back = -9; plays.engine = { box, run: () => run(6, true) }; $('button', box).addEventListener('click', () => run()); SPOTS.containers.forEach(([x, y, z], i) => spot({ floor: 'engine', p: [x, y + 0.5, z + 0.6], r: 0.85, tip: 'Knock this one out', run: () => run(i) })); }

  // evidence: rows and exhibits light each other up; scrolling walks through them
  const rows = $$('#d-shelf li'), V = S.evidence, at = (r) => +r.dataset.x; let held = -1; V.tips = []; rows.forEach((r) => { V.tips[at(r)] = r.dataset.tip; });
  const light = (x) => { if (x === V.on) return; V.on = x; rows.forEach((r) => r.classList.toggle('on', at(r) === x)); };
  rows.forEach((r) => { r.addEventListener('pointerenter', () => { held = at(r); light(held); wake(1.5); }); r.addEventListener('pointerleave', () => { held = -1; }); }); SPOTS.exhibits.forEach(([, x, y], i) => spot({ floor: 'evidence', p: [x, y + 0.5, -4.6], r: 0.8, tip: null, over: (on) => { held = on ? i : -1; if (on) light(i); wake(1.5); } }));
  setInterval(() => { if (Math.abs(st.s - 8) < 0.5) { if (held < 0) light(at(rows[Math.min(rows.length - 1, Math.floor(st.q * (rows.length + 0.4)))])); } else light(-1); report(); }, 120);

  // the vault: what the building saw
  const rep = $('#d-report'), dl = $('dl', rep), lines = () => { const sec = Math.round((performance.now() - log.t0) / 1000), out = [['Time inside', `${Math.floor(sec / 60)} min ${sec % 60} s`]]; if (log.no + log.yes) out.push(['Disguises rejected', `${log.no} of ${log.no + log.yes}`]); if (log.peak) out.push(['Highest anomaly score', log.peak.toFixed(2)]); if (log.sent) out.push(['Withdrawals', `${log.sent} sent, ${log.paid} paid`]); if (log.coins) out.push(['Coins returned', log.coins]); if (log.caught + log.pushed) out.push(['Pushes stopped', `${log.caught} of ${log.caught + log.pushed}`]); if (log.boxes) out.push(['Containers replaced', log.boxes]); out.push(['Cash still in your bag', '₹0']); return out; };
  let sig = ''; const report = () => { const l = lines(), k = JSON.stringify(l.slice(1)); if (k === sig) { dl.children[1].textContent = l[0][1]; return; } sig = k; rep.hidden = false; dl.replaceChildren(...l.flatMap(([a, b]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = a; d.textContent = b; return [t, d]; })); };
  $('button', rep).addEventListener('click', async (e) => { const text = 'I tried to rob Aryan Shrivastav’s bank.\n' + lines().map(([a, b]) => `${a}: ${b}`).join('\n') + '\nhttps://aryanshr.github.io/'; try { await navigator.clipboard.writeText(text); e.target.textContent = 'Copied'; } catch { e.target.textContent = 'Could not copy'; } setTimeout(() => { e.target.textContent = 'Copy my report'; }, 1800); });
  return { spots, log, auto, enter(id) { if (id === 'forest') spots.learn(); if (id === 'vault') report(); } };
}
