(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const root = $('#root');
const html = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- data ---------- */
const H = 3.6;
const N = [
  { id: 'req', kind: 'TRIGGER', title: 'Loan request', x: 7, y: 25, w: 11, color: '#FFFFFF' },
  { id: 'planner', kind: 'PLANNER', title: 'Orchestrator', x: 22.5, y: 25, w: 14, color: '#B9A8FF' },
  { id: 'fraud', kind: 'AGENT', title: 'Fraud agent', x: 43, y: 7.5, w: 15, color: '#FFB547' },
  { id: 'pay', kind: 'AGENT', title: 'Payments agent', x: 43, y: 18.5, w: 15, color: '#7CFF9B' },
  { id: 'query', kind: 'AGENT', title: 'Query agent', x: 43, y: 29.5, w: 15, color: '#5CC8FF' },
  { id: 'dev', kind: 'AGENT', title: 'DevSecOps agent', x: 43, y: 40.5, w: 15, color: '#FF8FD9' },
  { id: 'attest', kind: 'TOOL · MCP', title: 'Device attestation', x: 63.5, y: 7.5, w: 14, color: '#FFB547' },
  { id: 'camunda', kind: 'TOOL · MCP', title: 'Camunda + outbox', x: 63.5, y: 18.5, w: 14, color: '#7CFF9B' },
  { id: 'vec', kind: 'TOOL · MCP', title: 'pgvector + graph', x: 63.5, y: 29.5, w: 14, color: '#5CC8FF' },
  { id: 'mcp', kind: 'TOOL · MCP', title: 'WinSec + CI/CD', x: 63.5, y: 40.5, w: 14, color: '#FF8FD9' },
  { id: 'critic', kind: 'EVALUATOR', title: 'Critic & guardrails', x: 86, y: 18.5, w: 15, color: '#FF7A7A' },
  { id: 'output', kind: 'OUTPUT', title: 'Response', x: 86, y: 37, w: 15, color: '#5CF2C0' },
  { id: 'memory', kind: 'SHARED MEMORY', title: 'Vector store · lessons learned', x: 46, y: 51.5, w: 40, color: '#E58CFF' }
];
const B = {}; N.forEach((n) => { B[n.id] = n; });
const R = (n) => n.x + n.w / 2, L = (n) => n.x - n.w / 2;
const hp = (a, b) => { const A = B[a], C = B[b]; const x1 = R(A), x2 = L(C), m = (x1 + x2) / 2; return A.y === C.y ? [[x1, A.y], [x2, C.y]] : [[x1, A.y], [m, A.y], [m, C.y], [x2, C.y]]; };
const pts = {};
pts['req-planner'] = hp('req', 'planner');
['fraud', 'pay', 'query', 'dev'].forEach((a) => { pts['planner-' + a] = hp('planner', a); });
[['fraud', 'attest'], ['pay', 'camunda'], ['query', 'vec'], ['dev', 'mcp']].forEach(([a, t]) => { pts[a + '-' + t] = hp(a, t); pts[t + '-critic'] = hp(t, 'critic'); });
pts['critic-output'] = [[86, 18.5 + H], [86, 37 - H]];
pts['critic-planner'] = [[86, 18.5 - H], [86, 1.8], [22.5, 1.8], [22.5, 25 - H]];
pts['planner-memory'] = [[22.5, 25 + H], [22.5, 51.5], [26, 51.5]];
pts['mcp-memory'] = [[63.5, 40.5 + H], [63.5, 51.5 - 2.6]];
const ecol = { 'critic-planner': '#FF7A7A', 'critic-output': '#5CF2C0', 'planner-memory': '#E58CFF', 'mcp-memory': '#E58CFF' };
const P = [
  { t: 'request', hot: ['req-planner'], st: { req: 'POST /loan/apply · $35–$500', planner: 'receiving request…' } },
  { t: 'plan', hot: [], st: { planner: 'plan: 4 parallel tasks' } },
  { t: 'fan-out', hot: ['planner-fraud', 'planner-pay', 'planner-query', 'planner-dev'], st: { fraud: 'thinking…', pay: 'thinking…', query: 'thinking…', dev: 'thinking…' } },
  { t: 'tool calls', hot: ['fraud-attest', 'pay-camunda', 'query-vec', 'dev-mcp'], st: { fraud: 'call attest.verify()', pay: 'call disburse()', query: 'call vec.search(k=8)', dev: 'call winsec.scan()', attest: 'genuine device ✓', camunda: 'outbox → inbox', vec: 'student record found', mcp: 'VAPT clean ✓' } },
  { t: 'evaluate', hot: ['attest-critic', 'camunda-critic', 'vec-critic', 'mcp-critic'], st: { critic: 'scoring 4 results…' } },
  { t: 'reflect', hot: ['critic-planner'], st: { critic: '✗ no idempotency key', planner: 'replanning payments…' } },
  { t: 'retry', hot: ['planner-pay', 'pay-camunda', 'camunda-critic'], st: { pay: 'retry + idem. key', camunda: 'exactly-once ✓', critic: 'rechecking…' } },
  { t: 'respond', hot: ['critic-output'], st: { critic: 'all checks pass ✓', output: 'disbursed in under 5 min' } },
  { t: 'remember', hot: ['planner-memory', 'mcp-memory'], st: { memory: 'saved 1 lesson: always send idempotency keys' } }
];
const S = [
  { name: 'orchestrator.plan', color: '#B9A8FF', l: 0, w: 9, p: 1 },
  { name: 'agents ×4 · parallel tool calls', color: '#FFB547', l: 9, w: 35, p: 3 },
  { name: 'critic.reject → replan', color: '#FF7A7A', l: 44, w: 10, p: 5 },
  { name: 'payments.retry(idempotency_key)', color: '#7CFF9B', l: 54, w: 24, p: 6 },
  { name: 'critic.pass → respond', color: '#5CF2C0', l: 78, w: 10, p: 7 },
  { name: 'memory.write_lesson', color: '#E58CFF', l: 88, w: 12, p: 8 }
];
const C = {
  fraud: { name: 'Fraud agent', color: '#FFB547' },
  payments: { name: 'Payments agent', color: '#7CFF9B' },
  query: { name: 'Query agent', color: '#5CC8FF' },
  critic: { name: 'Critic', color: '#FF7A7A' },
  memory: { name: 'Memory', color: '#E58CFF' },
  ops: { name: 'Ops agent', color: '#FF9A5C' }
};
const T = [
  { id: 'intro', who: 'orchestrator', target: null, text: "Hi, I'm Aryan's orchestrator. He runs 15+ containerised services, built payment APIs that handle 500K+ requests a day with zero data loss, and leads AI adoption at his company. Pick a task above and the agents will go and find the evidence." },
  { id: 'fraud98', label: 'Verify the 98% fraud claim', who: 'critic', target: 'm-fraud', say: 'verifying 98%', text: 'Checked. 98% of automated and spoofed attempts are blocked on a regional bank’s app with 50,000+ users, using device attestation, liveness checks and Isolation Forest scoring. Source: the mobile banking project.' },
  { id: 'fraudsys', label: 'Show me the fraud system', who: 'fraud agent', target: 'card-bank', say: 'presenting this', text: 'Here it is: a Spring Boot BFF over the core-banking ESB, with hardware-backed device attestation and behavioural anomaly scoring on every session.' },
  { id: 'payout', label: 'How fast does a loan pay out?', who: 'payments agent', target: 'm-pay', say: 'timing the payout', text: 'Under 5 minutes, down from 2 days, through a provider-agnostic payment layer for a US student-lending fintech. Every request carries an idempotency key, so nothing pays out twice.' },
  { id: 'agentic', label: 'What here is really agentic?', who: 'critic', target: 'card-query', say: 'being honest', text: 'Two things: the cross-schema query engine (LLM + pgvector over 19 databases) and the Claude/MCP developer suite Aryan leads. The fraud and payment systems are production backends, drawn here as agents.' },
  { id: 'run', label: 'Replay a live request', who: 'orchestrator', target: 'run', say: 'replaying', text: 'Replaying POST /loan/apply: planner, four agents in parallel, tool calls, a critic rejection, a retry, then the payout and a lesson saved to memory.' },
  { id: 'hire', label: 'How do I reach Aryan?', who: 'orchestrator', target: 'contact', say: 'opening the door', text: 'He’s open to AI/ML engineer roles anywhere in India, on-site, hybrid or remote. Email, LinkedIn, GitHub and the résumé are at the bottom of the page.' }
];

/* ---------- state ---------- */
let quiet = html.classList.contains('quiet');
let phase = 0, hold = 0, runVisible = false;
const isMobile = () => root.offsetWidth < 760;
const idle = () => document.hidden || quiet;

/* ---------- quiet toggle ---------- */
const quietBtn = $('#quietBtn');
function setQuiet(q, save) {
  quiet = q;
  html.classList.toggle('quiet', q);
  quietBtn.setAttribute('aria-pressed', q ? 'true' : 'false');
  quietBtn.innerHTML = q ? '▶<span class="lbl"> Wake agents</span>' : '❚❚<span class="lbl"> Pause agents</span>';
  quietBtn.setAttribute('aria-label', q ? 'Wake agents' : 'Pause agents');
  if (save) { try { localStorage.setItem('swarm-quiet', q ? '1' : '0'); } catch (e) {} }
  if (!q) setTimeout(() => retarget(true), 50);
}
quietBtn.addEventListener('click', () => setQuiet(!quiet, true));
setQuiet(quiet, false);

/* ---------- email (assembled at runtime, never in the HTML) ---------- */
const emailBtn = $('#emailBtn');
emailBtn.href = 'mailto:' + ['aryanshrivastav603', 'gmail.com'].join('@');

/* ---------- graph ---------- */
const Y = (y) => (y / 56.25) * 100;
const graph = $('#graph');
const segEls = {};
Object.keys(pts).forEach((k) => {
  const p = pts[k]; const [ka, kb] = k.split('-');
  const color = ecol[k] || (kb === 'critic' ? B[ka].color : B[kb].color);
  segEls[k] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const [x1, y1] = p[i], [x2, y2] = p[i + 1]; const horiz = y1 === y2;
    const rev = horiz ? x2 < x1 : y2 < y1;
    const s = el('div', 'seg ' + (horiz ? 'h' : 'v') + (rev ? ' rev' : ''));
    s.style.left = Math.min(x1, x2) + '%';
    s.style.top = Y(Math.min(y1, y2)) + '%';
    if (horiz) s.style.width = Math.abs(x2 - x1) + '%'; else s.style.height = Y(Math.abs(y2 - y1)) + '%';
    s.style.setProperty('--c', color); s.style.setProperty('--c2', color + '55');
    s.appendChild(el('div', 'dot'));
    graph.appendChild(s); segEls[k].push(s);
  }
});
const nodeEls = {};
function makeNode(n) {
  const d = el('div', 'node');
  d.style.setProperty('--c', n.color); d.style.setProperty('--c15', n.color + '26'); d.style.setProperty('--c33', n.color + '55');
  d.innerHTML = '<div class="k"><span>' + n.kind + '</span><b>●</b></div><div class="t">' + n.title + '</div><div class="s">idle</div>';
  (nodeEls[n.id] = nodeEls[n.id] || []).push(d);
  return d;
}
N.forEach((n) => {
  const d = makeNode(n);
  d.style.left = n.x + '%'; d.style.top = Y(n.y) + '%'; d.style.width = n.w + '%';
  graph.appendChild(d);
});
const vgraph = $('#vgraph');
const vlines = [];
[['req'], ['planner'], ['fraud', 'pay', 'query', 'dev'], ['attest', 'camunda', 'vec', 'mcp'], ['critic'], ['output'], ['memory']].forEach((ids, r) => {
  if (r > 0) { const l = el('div', 'vline'); const c = B[ids[0]].color; l.style.setProperty('--c', c); l.style.setProperty('--c2', c + '55'); l.ids = ids; vgraph.appendChild(l); vlines.push(l); }
  const row = el('div', 'vrow'); row.style.gridTemplateColumns = 'repeat(' + (ids.length > 1 ? 2 : 1) + ', minmax(0,1fr))';
  ids.forEach((id) => row.appendChild(makeNode(B[id])));
  vgraph.appendChild(row);
});
const spansWrap = $('#spans');
const spanEls = S.map((s) => {
  const d = el('div', 'span');
  d.innerHTML = '<span class="n"></span><div class="track"><div class="bar"></div></div>';
  d.querySelector('.n').textContent = s.name; d.querySelector('.n').style.color = s.color;
  const b = d.querySelector('.bar'); b.style.left = s.l + '%'; b.style.background = s.color;
  spansWrap.appendChild(d); return d;
});
const chipsWrap = $('#chips');
const chipEls = P.map((p, i) => {
  const b = el('button', 'chip'); b.type = 'button'; b.textContent = (i + 1) + ' ' + p.t;
  b.addEventListener('click', () => { hold = Date.now() + 8000; setPhase(i); });
  chipsWrap.appendChild(b); return b;
});
$('#prevBtn').addEventListener('click', () => { hold = Date.now() + 8000; setPhase(Math.max(0, Math.min(phase, P.length - 1) - 1)); });
$('#nextBtn').addEventListener('click', () => { hold = Date.now() + 8000; setPhase(Math.min(P.length - 1, phase + 1)); });

function setPhase(p) {
  phase = p;
  const done = phase >= P.length;
  const ph = Math.min(phase, P.length - 1);
  const cp = P[ph];
  const status = {}; for (let i = 0; i <= ph; i++) Object.assign(status, P[i].st);
  const hot = new Set(done ? [] : cp.hot);
  const active = new Set(done ? [] : Object.keys(cp.st));
  Object.keys(segEls).forEach((k) => segEls[k].forEach((s) => s.classList.toggle('hot', hot.has(k))));
  N.forEach((n) => {
    const s = status[n.id];
    nodeEls[n.id].forEach((d) => {
      d.classList.toggle('on', active.has(n.id));
      const se = d.querySelector('.s');
      se.textContent = s || 'idle';
      se.className = 's' + (s ? (s.indexOf('✗') >= 0 ? ' bad' : ' set') : '');
    });
  });
  vlines.forEach((l) => l.classList.toggle('hot', Array.from(hot).some((k) => l.ids.indexOf(k.split('-')[1]) >= 0)));
  spanEls.forEach((d, i) => { const on = S[i].p <= ph || done; d.classList.toggle('on', on); d.querySelector('.bar').style.width = (on ? S[i].w : 0) + '%'; });
  chipEls.forEach((b, i) => { const on = i === ph && !done; b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.classList.toggle('past', i < ph); });
  const title = done ? 'complete · restarting' : (ph + 1) + '/' + P.length + ' ' + cp.t;
  $('#phaseTitle').textContent = title; $('#phaseTitleM').textContent = title;
  const note = ph === 5 && !done ? '↺ reflection loop: the critic sends work back to the planner' : 'illustrative · planner → parallel agents → MCP tools → critic → response · shared memory';
  $('#loopNote').textContent = note; $('#loopNoteM').textContent = note;
}
setPhase(0);
setInterval(() => {
  if (idle() || !runVisible || Date.now() < hold) return;
  setPhase((phase + 1) % (P.length + 1));
}, 1900);
const runSec = $('#run');
new IntersectionObserver((es) => { runVisible = es[0].isIntersecting; }, { rootMargin: '100px' }).observe(runSec);

/* ---------- task console ---------- */
const tasksWrap = $('#tasks');
const answerEl = $('#answer'), answerFull = $('#answerFull'), whoEl = $('#replyWho');
let task = 0, words = 0, typeT = null;
const taskEls = T.slice(1).map((t, j) => {
  const b = el('button', 'task'); b.type = 'button'; b.textContent = t.label; b.setAttribute('aria-pressed', 'false');
  b.addEventListener('click', () => runTask(j + 1));
  tasksWrap.appendChild(b); return b;
});
function startTyping() {
  const t = T[task]; const all = t.text.split(' ');
  whoEl.textContent = t.who + ' › ';
  answerFull.textContent = t.who + ': ' + t.text;
  clearInterval(typeT);
  if (reduced.matches || quiet) { answerEl.textContent = t.text; return; }
  words = 0; answerEl.textContent = '';
  typeT = setInterval(() => {
    if (document.hidden) return;
    words = Math.min(all.length, words + 2);
    answerEl.textContent = all.slice(0, words).join(' ');
    if (words >= all.length) clearInterval(typeT);
  }, 90);
}
let focus = null, fT = null;
function runTask(i) {
  const t = T[i]; task = i;
  taskEls.forEach((b, j) => b.setAttribute('aria-pressed', j + 1 === i ? 'true' : 'false'));
  startTyping();
  if (t.id === 'run') { hold = 0; setPhase(0); }
  if (!t.target) return;
  let target = root.querySelector('[data-id="' + t.target + '"]');
  if (target && target.getBoundingClientRect().width < 4 && t.target === 'run') target = root.querySelector('[data-id="vrun"]');
  if (target) target.scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth', block: 'center' });
  if (t.target.indexOf('m-') === 0) verify(root.querySelector('[data-id="' + t.target + '"]'));
  focus = { id: target ? target.getAttribute('data-id') : t.target, say: t.say, until: Date.now() + 6000 };
  clearTimeout(fT); fT = setTimeout(() => retarget(true), 700);
}
startTyping();

/* ---------- critic verification of stats ---------- */
function verify(tile) {
  if (!tile || tile.dataset.ok) return;
  tile.dataset.ok = '1';
  const v = tile.querySelector('.ver'); v.textContent = '✓ verified · ' + tile.dataset.src; v.classList.add('ok');
}
const tiles = $$('.tile');
const tileIO = new IntersectionObserver((es) => es.forEach((e) => {
  if (!e.isIntersecting) return;
  tileIO.unobserve(e.target);
  const i = tiles.indexOf(e.target);
  setTimeout(() => verify(e.target), (reduced.matches ? 0 : 900) + i * (reduced.matches ? 0 : 450));
}), { threshold: 0.6 });
tiles.forEach((t) => tileIO.observe(t));

/* ---------- context-loaded progress ---------- */
const ctxPct = $('#ctxPct'), ctxBar = $('#ctxBar');
let lastPct = -1;
function progress() {
  const rr = root.getBoundingClientRect(); const vh = innerHeight || 800;
  const pct = Math.max(0, Math.min(100, Math.round(((vh - rr.top) / rr.height) * 100)));
  if (pct === lastPct) return; lastPct = pct;
  ctxPct.textContent = pct; ctxBar.style.width = pct + '%';
}

/* ---------- agent cursors ---------- */
const layer = $('#cursors');
const pool = [];
const ARROW = '<svg width="22" height="27" viewBox="0 0 18 22"><path d="M1 1 L1 18 L6 13.5 L9.5 21 L12.5 19.6 L9 12.3 L16 12.3 Z" fill="currentColor" stroke="#07091A" stroke-width="1.5" stroke-linejoin="round"/></svg>';
function cursorAt(i) {
  if (pool[i]) return pool[i];
  const box = el('div', 'cbox gone'); const cur = el('div', 'cur gone', ARROW + '<div class="pill"><span class="nm"></span><i></i></div>');
  layer.appendChild(box); layer.appendChild(cur);
  return (pool[i] = { box, cur, nm: cur.querySelector('.nm'), say: cur.querySelector('i'), id: null, fresh: true });
}
let ticks = 0, prev = [];
const anchors = $$('[data-anchor]', root);
const agentsOf = (a) => (a.getAttribute('data-agents') || '').split(',').filter((x) => C[x]);
function retarget(all) {
  if (idle()) return;
  ticks += 1;
  const rr = root.getBoundingClientRect(); const W = root.offsetWidth; const mob = W < 760;
  const vt = -rr.top - 200, vb = -rr.top + innerHeight + 200; // visible band in root coords (+ margin)
  const groups = new Map();
  anchors.forEach((a) => {
    const rc = a.getBoundingClientRect(); if (rc.width < 4 || rc.height < 4) return;
    const z = a.closest('section') || root; if (!groups.has(z)) groups.set(z, []);
    groups.get(z).push({ a, l: rc.left - rr.left, t: rc.top - rr.top, w: rc.width, h: rc.height });
  });
  const fc = focus && Date.now() < focus.until ? focus : null;
  const out = []; let idx = 0;
  groups.forEach((list) => {
    const sTop = Math.min(...list.map((o) => o.t)), sBot = Math.max(...list.map((o) => o.t + o.h));
    const visible = sBot > vt && sTop < vb;
    const ids = []; list.forEach((o) => agentsOf(o.a).forEach((x) => { if (ids.indexOf(x) < 0) ids.push(x); }));
    const foc = fc ? list.find((o) => o.a.getAttribute('data-id') === fc.id) : null;
    const used = new Set();
    ids.slice(0, mob ? 1 : 2).forEach((id, j) => {
      const fo = j === 0 ? foc : null; // only the lead agent jumps to the task target
      const p = prev[idx];
      if (!visible) { out.push(p && p.id === id ? Object.assign({}, p, { hidden: true }) : { id, hidden: true }); idx += 1; return; }
      if (!all && !fo && p && p.id === id && !p.hidden && (ticks + idx) % 3) { out.push(p); idx += 1; return; }
      let o;
      if (fo) o = fo;
      else {
        let pl = list.filter((q) => agentsOf(q.a).indexOf(id) >= 0 && !used.has(q.a));
        if (!pl.length) pl = list.filter((q) => !used.has(q.a));
        if (!pl.length) pl = list;
        o = pl[Math.floor(Math.random() * pl.length)];
      }
      const dup = used.has(o.a); used.add(o.a);
      const did = o.a.getAttribute('data-id') || '';
      if (did.indexOf('m-') === 0 && id === 'critic') setTimeout(() => verify(o.a), 1100);
      const x = Math.max(8, Math.min(o.l + o.w * (fo ? 0.3 : 0.15 + Math.random() * 0.7), W - 30));
      out.push({ id, x, y: o.t + o.h - 10, bl: o.l - 6, bt: o.t - 6, bw: o.w + 12, bh: o.h + 12,
        say: fo ? fc.say : (o.a.getAttribute('data-say') || 'reading'), dup, flip: x > W - (mob ? 140 : 340) });
      idx += 1;
    });
  });
  prev = out;
  out.forEach((k, i) => {
    const c = cursorAt(i);
    if (k.hidden || k.x == null) { c.box.classList.add('gone'); c.cur.classList.add('gone'); return; }
    const ag = C[k.id];
    if (c.id !== k.id) { c.id = k.id; c.cur.style.color = ag.color; c.cur.style.setProperty('--c', ag.color); c.box.style.setProperty('--c', ag.color); c.box.style.setProperty('--t', ag.color + '08'); c.nm.textContent = ag.name; }
    c.say.textContent = ' · ' + k.say;
    if (c.fresh) { // place without a long fly-in the first time
      c.cur.style.transition = 'none'; c.box.style.transition = 'none';
      requestAnimationFrame(() => requestAnimationFrame(() => { c.cur.style.transition = ''; c.box.style.transition = ''; }));
      c.fresh = false;
    }
    c.cur.style.transform = 'translate(' + k.x + 'px,' + k.y + 'px)';
    c.box.style.transform = 'translate(' + k.bl + 'px,' + k.bt + 'px)';
    c.box.style.width = k.bw + 'px'; c.box.style.height = k.bh + 'px';
    c.box.classList.toggle('gone', !!k.dup); c.cur.classList.remove('gone');
    c.cur.classList.toggle('flip', k.flip);
  });
  for (let i = out.length; i < pool.length; i++) { pool[i].box.classList.add('gone'); pool[i].cur.classList.add('gone'); }
}

/* ---------- loop wiring ---------- */
let scT = null, raf = 0;
addEventListener('scroll', () => {
  if (!raf) raf = requestAnimationFrame(() => { raf = 0; progress(); });
  clearTimeout(scT); scT = setTimeout(() => retarget(true), 220);
}, { passive: true });
let rzT = null;
addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { progress(); retarget(true); }, 150); });
setInterval(() => retarget(false), 3800);
document.addEventListener('visibilitychange', () => { if (!document.hidden) retarget(true); });
reduced.addEventListener && reduced.addEventListener('change', (e) => { if (e.matches) setQuiet(true, false); });
progress();
setTimeout(() => retarget(true), 300);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => retarget(true));
})();
