// A two-pass assembler for SIC, a computer that only exists in a textbook.
// Pass one gives every label an address, pass two turns each line into object code.
export const OPS = { ADD: 0x18, AND: 0x40, COMP: 0x28, DIV: 0x24, J: 0x3c, JEQ: 0x30, JGT: 0x34, JLT: 0x38, JSUB: 0x48, LDA: 0x00, LDCH: 0x50, LDL: 0x08, LDX: 0x04, MUL: 0x20, OR: 0x44, RD: 0xd8, RSUB: 0x4c, STA: 0x0c, STCH: 0x54, STL: 0x14, STSW: 0xe8, STX: 0x10, SUB: 0x1c, TD: 0xe0, TIX: 0x2c, WD: 0xdc };
const DIR = new Set(['START', 'END', 'BYTE', 'WORD', 'RESB', 'RESW']), hex = (n, w) => (n >>> 0).toString(16).toUpperCase().padStart(w, '0').slice(-w);
// the register each instruction writes to
export const REG = { ADD: 'A', AND: 'A', DIV: 'A', LDA: 'A', LDCH: 'A', MUL: 'A', OR: 'A', RD: 'A', SUB: 'A', LDX: 'X', TIX: 'X', LDL: 'L', JSUB: 'L', COMP: 'SW', TD: 'SW', J: 'PC', JEQ: 'PC', JGT: 'PC', JLT: 'PC', RSUB: 'PC' };
const read = (raw) => { const t = raw.replace(/\..*$/, '').trim().split(/\s+/).filter(Boolean); if (!t.length) return null; const up = (s) => s?.toUpperCase(), bare = up(t[0]) in OPS || DIR.has(up(t[0])); const [label, op, ...rest] = bare ? ['', ...t] : t; return { label: up(label), op: up(op), arg: rest.join('') }; };
const bytes = (a) => { const m = a.match(/^([cx])'(.*)'$/i); return !m ? null : m[1].toUpperCase() === 'C' ? [...m[2]].map((c) => hex(c.charCodeAt(0), 2)).join('') : m[2].toUpperCase(); };
export function assemble(text) {
  const lines = text.split('\n').map(read), map = new Map(), out = []; let at = 0x1000;
  for (const l of lines) { // pass one: a map of the labels
    if (!l) { out.push({}); continue; } if (l.op === 'START') { at = parseInt(l.arg, 16) || 0; out.push({ addr: hex(at, 4) }); continue; }
    if (l.label) map.set(l.label, at); out.push({ addr: hex(at, 4) });
    const n = parseInt(l.arg, 10) || 0; at += l.op in OPS || l.op === 'WORD' ? 3 : l.op === 'RESW' ? 3 * n : l.op === 'RESB' ? n : l.op === 'BYTE' ? (bytes(l.arg)?.length ?? 0) / 2 : 0;
  }
  lines.forEach((l, i) => { // pass two: translate, now that every place is known
    if (!l || ['START', 'END', 'RESB', 'RESW'].includes(l.op)) return; const o = out[i];
    if (l.op === 'WORD') o.code = hex(parseInt(l.arg, 10) || 0, 6); else if (l.op === 'BYTE') { o.code = bytes(l.arg); if (!o.code) o.err = 'needs C’…’ or X’…’'; }
    else if (!(l.op in OPS)) o.err = l.op ? `${l.op}? no such instruction` : 'needs an instruction';
    else if (l.op === 'RSUB') { o.code = '4C0000'; o.reg = 'PC'; } else { const x = /,X$/i.test(l.arg), name = l.arg.replace(/,X$/i, '').toUpperCase(); if (!map.has(name)) o.err = name ? `${name} isn’t on the map` : 'where to?'; else { o.code = hex((OPS[l.op] << 16) | (x ? 0x8000 : 0) | map.get(name), 6); o.reg = REG[l.op]; } }
  });
  return { lines: out, map: [...map].map(([k, v]) => [k, hex(v, 4)]), size: at };
}
