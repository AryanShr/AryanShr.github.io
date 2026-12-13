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
  orchestrator: { name: 'Orchestrator', color: '#B9A8FF' },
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
}, 1300);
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
  focus = { id: target ? target.getAttribute('data-id') : t.target, say: t.say, until: Date.now() + 7000 };
  clearTimeout(fT); fT = setTimeout(showFocus, reduced.matches ? 0 : 650);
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

/* ---------- guide agent ----------
   One agent follows your scroll. Whatever block sits on the reading line, it
   glides there (half a second), outlines it and says one line about it.
   No timers, no clicks needed. */
const layer = $('#cursors');
const ARROW = '<svg width="22" height="27" viewBox="0 0 18 22"><path d="M1 1 L1 18 L6 13.5 L9.5 21 L12.5 19.6 L9 12.3 L16 12.3 Z" fill="currentColor" stroke="#07091A" stroke-width="1.5" stroke-linejoin="round"/></svg>';
const gBox = el('div', 'cbox');
const gCur = el('div', 'cur', ARROW + '<div class="pill"><span class="nm"></span><i></i></div>');
layer.appendChild(gBox); layer.appendChild(gCur);
const gPill = gCur.querySelector('.pill'), gName = gCur.querySelector('.nm'), gSay = gCur.querySelector('i');
const stops = $$('[data-g]', root);
let cur = null, placed = false, lastLine = '';
function setAgent(id, say) {
  const ag = C[id] || C.orchestrator;
  gCur.style.color = ag.color;
  gCur.style.setProperty('--c', ag.color); gBox.style.setProperty('--c', ag.color);
  const line = ag.name + '|' + say;
  if (line !== lastLine) {
    lastLine = line; gName.textContent = ag.name; gSay.textContent = say ? ' · ' + say : '';
    gPill.classList.remove('pop'); void gPill.offsetWidth; gPill.classList.add('pop');
  }
}
function pointAt(t, id, say) {
  const rr = root.getBoundingClientRect(); const rc = t.getBoundingClientRect(); const W = root.offsetWidth;
  setAgent(id, say);
  const x = Math.max(6, rc.left - rr.left + 14), y = rc.top - rr.top - 24;
  if (!placed) { gCur.style.transition = 'none'; gBox.style.transition = 'none'; }
  gCur.style.transform = 'translate(' + x + 'px,' + y + 'px)';
  gCur.classList.toggle('flip', x > W - (isMobile() ? 200 : 320));
  gCur.classList.add('show');
  gBox.style.transform = 'translate(' + (rc.left - rr.left - 7) + 'px,' + (rc.top - rr.top - 7) + 'px)';
  gBox.style.width = (rc.width + 14) + 'px'; gBox.style.height = (rc.height + 14) + 'px';
  gBox.classList.add('show');
  if (!placed) { placed = true; requestAnimationFrame(() => requestAnimationFrame(() => { gCur.style.transition = ''; gBox.style.transition = ''; })); }
}
function pickStop() {
  const line = innerHeight * 0.42; let best = null, bd = Infinity;
  stops.forEach((s) => {
    const r = s.getBoundingClientRect(); if (r.width < 4 || r.height < 4) return;
    const d = r.top <= line && r.bottom >= line ? 0 : Math.min(Math.abs(r.top - line), Math.abs(r.bottom - line));
    if (d < bd) { bd = d; best = s; }
  });
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 8) best = stops[stops.length - 1];
  return best;
}
function retarget(force) {
  if (idle()) return;
  if (focus && Date.now() < focus.until) return;
  const s = pickStop(); if (!s) return;
  if (!force && s === cur) return;
  cur = s; const [id, say] = s.dataset.g.split('|');
  pointAt(s, id, say);
}
// a task sends the guide straight to the evidence; the next scroll takes it back
const TASK_AGENT = { 'm-fraud': 'critic', 'card-bank': 'fraud', 'm-pay': 'payments', 'card-query': 'critic', run: 'ops', vrun: 'ops', contact: 'orchestrator' };
function showFocus() {
  if (idle() || !focus) return;
  let t = root.querySelector('[data-id="' + focus.id + '"]');
  if (focus.id === 'contact') t = root.querySelector('[data-id="cta"]');
  if (!t) return;
  cur = null; pointAt(t, TASK_AGENT[focus.id] || 'orchestrator', focus.say);
  clearTimeout(fT); fT = setTimeout(() => { focus = null; retarget(true); }, 4000);
}

/* ---------- scroll reveals + count-ups ---------- */
function countUp(el) {
  const m = el.textContent.match(/^([+−-]?)([\d,]+)(.*)$/); if (!m) return;
  const end = parseInt(m[2].replace(/,/g, ''), 10), fmt = (n) => m[1] + n.toLocaleString('en-US') + m[3];
  if (reduced.matches) return;
  const t0 = performance.now(), dur = 900;
  const step = (t) => { const k = Math.min(1, (t - t0) / dur); el.textContent = fmt(Math.round(end * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(step); };
  el.textContent = fmt(0); requestAnimationFrame(step);
}
$$('.rv-group', root).forEach((g) => Array.from(g.children).forEach((c, i) => c.style.setProperty('--d', (i * 0.07) + 's')));
const revealIO = new IntersectionObserver((es) => es.forEach((e) => {
  if (!e.isIntersecting) return;
  revealIO.unobserve(e.target); e.target.classList.add('in');
  if (e.target.matches('.graph, .vgraph')) $$('.graph, .vgraph', root).forEach((g) => g.classList.add('in'));
  if (e.target.classList.contains('stats')) $$('.big', e.target).forEach(countUp);
}), { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
$$('.rv, .rv-group', root).forEach((x) => revealIO.observe(x));

/* ---------- loop wiring ---------- */
let raf = 0;
addEventListener('scroll', () => {
  if (raf) return;
  raf = requestAnimationFrame(() => { raf = 0; progress(); retarget(false); });
}, { passive: true });
let rzT = null;
addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { progress(); retarget(true); }, 120); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) retarget(true); });
if (reduced.addEventListener) reduced.addEventListener('change', (e) => { if (e.matches) setQuiet(true, false); });
progress();
setTimeout(() => retarget(true), 250);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => retarget(true));
})();
