// RoboSlayer itself: Aryan's C code from 2022, compiled for the browser. Nothing is
// loaded until somebody presses Play. It is the real game, so it keeps its own rules.
const KEY = { a: 4, d: 7, w: 26, esc: 41 };
export function initGame({ url, busy, over }) {
  const open = document.querySelector('#play'); if (!open) return; if (typeof WebAssembly === 'undefined' || typeof HTMLDialogElement === 'undefined') { open.remove(); return; }
  let box, stage, note, script, game = null, run = 0;
  const build = () => {
    box = document.createElement('dialog'); box.className = 'game'; box.setAttribute('aria-labelledby', 'game-title');
    box.innerHTML = `<div class="gamebar"><h2 id="game-title">RoboSlayer</h2><p><span class="mouse"><kbd>A</kbd> and <kbd>D</kbd> run, <kbd>W</kbd> jumps, click to aim and shoot.</span><span class="touch">Run and jump with the buttons, tap to shoot. It’s easier with the phone on its side.</span> Three headshots stop a robot.</p><button type="button" class="tag" data-k="close">Close</button></div><div class="gamestage"></div><p class="gamenote" role="status"></p><div class="gamepad touch"><span><button type="button" data-s="a" aria-label="Run left">◀</button><button type="button" data-s="d" aria-label="Run right">▶</button></span><button type="button" data-s="w">Jump</button></div>`;
    document.body.append(box); stage = box.querySelector('.gamestage'); note = box.querySelector('.gamenote');
    box.querySelector('[data-k=close]').addEventListener('click', () => box.close()); box.addEventListener('click', (e) => { if (e.target.closest?.('[data-k=again]')) start(); });
    // the page behind stays where it is: its scrolling keys and the wheel stop here
    box.addEventListener('keydown', (e) => { const press = e.target.closest?.('button') && (e.key === ' ' || e.key === 'Enter'); if (!press && [' ', 'PageUp', 'PageDown', 'Home', 'End', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault(); }, true); box.addEventListener('wheel', (e) => { if (box.scrollHeight <= box.clientHeight) e.preventDefault(); }, { passive: false });
    box.addEventListener('close', () => { run++; quit(); stage.replaceChildren(); busy(false); over(); open.focus(); });
    for (const b of box.querySelectorAll('[data-s]')) { const press = (on) => (e) => { e.preventDefault(); game?._port_key?.(KEY[b.dataset.s], on); }; b.addEventListener('pointerdown', (e) => { b.setPointerCapture?.(e.pointerId); press(1)(e); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, press(0)); b.addEventListener('contextmenu', (e) => e.preventDefault()); }
  };
  const quit = () => { const g = game; game = null; if (g) try { g._port_key(KEY.esc, 1); g._port_key(KEY.esc, 0); g.setPaused?.(false); } catch { /* it has already ended */ } };
  const start = async () => {
    const mine = ++run; quit(); if (note.contains(document.activeElement)) box.querySelector('[data-k=close]').focus(); note.textContent = 'Loading the game, about 3 MB…'; const canvas = document.createElement('canvas'); canvas.tabIndex = 0; canvas.setAttribute('aria-label', 'RoboSlayer, a side-scrolling shooter'); stage.replaceChildren(canvas);
    try {
      script ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = url('assets/game/roboslayer.js'); s.onload = ok; s.onerror = () => { script = null; no(new Error('script')); }; document.head.append(s); }); await script; if (mine !== run) return;
      let begun = false, ended = false; const g = await globalThis.createRoboSlayer({ canvas, locateFile: (f) => url('assets/game/' + f), print() {}, onExit: () => { ended = true; if (mine !== run || !begun) return; game = null; stage.replaceChildren(); note.innerHTML = 'The robots win this round. <button type="button" class="btn" data-k="again">Play again</button>'; note.querySelector('button').focus(); } });
      if (mine !== run) { if (!ended) { game = g; quit(); } return; } if (ended) { stage.replaceChildren(); note.textContent = 'This browser can’t run the game. The film shows how it plays.'; return; } begun = true; game = g; note.textContent = matchMedia('(hover: none)').matches ? 'Tap the picture to start.' : 'Click the picture to start.'; canvas.addEventListener('pointerdown', () => { note.textContent = ''; }, { once: true }); canvas.focus();
    } catch { if (mine === run) note.innerHTML = 'The game did not load. <button type="button" class="btn" data-k="again">Try again</button>'; }
  };
  open.addEventListener('click', () => { if (!box) build(); busy(true); box.showModal(); start(); }); open.hidden = false;
  return { get game() { return game; } };
}
