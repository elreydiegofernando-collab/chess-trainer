// The board used in the lessons and the drills: pieces slide, and you drag or tap to move.
import * as B3 from './board3d.js';
import { face } from './pieces.js';

const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8l3.1 6.6 7.1.9-5.2 5 1.3 7.1L12 17.9l-6.3 3.5L7 14.3 1.8 9.3l7.1-.9z"/></svg>';
export const xy = (sq) => [sq.charCodeAt(0) - 97, 8 - Number(sq[1])];
export const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
export const legal = (chess, sq) => chess.moves({ square: sq, verbose: true });
export const kingAt = (chess, color) => chess.board().flat().find((p) => p && p.type === 'k' && p.color === color)?.square;
// Real board or flat board. Hidden on a device that cannot draw the real one.
export function viewButton(b) { const show = () => { b.textContent = B3.is3d() ? '2D' : '3D'; b.setAttribute('aria-label', B3.is3d() ? 'Show the flat board' : 'Show the 3D board'); }; b.hidden = !B3.can3d; show(); b.onclick = () => { B3.set3d(!B3.is3d()); show(); }; }

export function makeBoard(host, flip) {
  host.innerHTML = '<div class="board-wrap sc-wrap"><div class="board sc-board"></div><div class="sc-men"></div><svg class="arrows" viewBox="0 0 8 8" preserveAspectRatio="none" aria-hidden="true"></svg><div class="sc-marks"></div></div>';
  const wrap = host.firstChild, grid = wrap.querySelector('.sc-board'), menEl = wrap.querySelector('.sc-men'), arrows = wrap.querySelector('.arrows'), marksEl = wrap.querySelector('.sc-marks');
  const cells = {}, men = new Map(), spot = (sq) => { const [x, y] = xy(sq); return flip ? [7 - x, 7 - y] : [x, y]; };
  for (let r = 0; r < 8; r += 1) for (let c = 0; c < 8; c += 1) {
    const f = flip ? 7 - c : c, k = flip ? r + 1 : 8 - r, sq = 'abcdefgh'[f] + k, el = document.createElement('div');
    el.className = `sq ${(f + k) % 2 ? 'dark' : 'light'}`; el.dataset.sq = sq;
    if (c === 0) el.innerHTML += `<span class="coord rank">${k}</span>`; if (r === 7) el.innerHTML += `<span class="coord file">${'abcdefgh'[f]}</span>`;
    cells[sq] = el; grid.append(el);
  }
  const place = (el, sq) => { el.dataset.sq = sq; const [x, y] = spot(sq); el.style.transform = `translate(${x * 100}%, ${y * 100}%)`; };
  const B = {
    wrap, cells, men, input: null,
    set(chess) { menEl.innerHTML = ''; men.clear(); for (const p of chess.board().flat()) if (p) { const el = document.createElement('div'); el.className = 'sc-man'; el.innerHTML = face(p.type, p.color); place(el, p.square); menEl.append(el); men.set(p.square, el); } },
    home(sq) { const el = men.get(sq); if (el) { el.classList.remove('held'); place(el, sq); } },
    // Play a move that chess.js already made: slide the piece, take what it takes, jump the rook, turn the pawn into a queen.
    slide(m) {
      const el = men.get(m.from), gone = m.captured && (m.flags.includes('e') ? m.to[0] + m.from[1] : m.to), dead = gone && men.get(gone);
      if (dead) { men.delete(gone); dead.classList.add('gone'); setTimeout(() => dead.remove(), 260); }
      if (!el) return; men.delete(m.from); men.set(m.to, el); const byHand = el.classList.contains('held'); el.classList.remove('held'); menEl.append(el);
      // A piece he dropped is already there, so it does not slide a second time.
      if (byHand) { el.style.transition = 'none'; place(el, m.to); void el.offsetWidth; el.style.transition = ''; } else { void el.offsetWidth; place(el, m.to); }
      const rook = m.flags.includes('k') ? ['h', 'f'] : m.flags.includes('q') ? ['a', 'd'] : null; if (rook) { const y = m.from[1], r = men.get(rook[0] + y); if (r) { men.delete(rook[0] + y); men.set(rook[1] + y, r); place(r, rook[1] + y); } }
      if (m.promotion) setTimeout(() => { el.innerHTML = face(m.promotion, m.color); el.classList.add('pop'); }, 230);
      B.clear('last'); B.mark('last', [m.from, m.to]);
    },
    mark(cls, list) { for (const sq of list) cells[sq]?.classList.add(cls); },
    clear(...cls) { for (const c of cls) for (const el of Object.values(cells)) el.classList.remove(c); },
    shake(sq) { B3.shake(wrap, sq); const el = men.get(sq) || cells[sq]; el.classList.remove('sc-shake'); void el.offsetWidth; el.classList.add('sc-shake'); },
    arrow(from, to, cls = '') { arrows.innerHTML = ''; if (!from) return; const [a, b] = spot(from), [c, d] = spot(to), len = Math.hypot(c - a, d - b), ux = (c - a) / len, uy = (d - b) / len, x2 = c + 0.5 - ux * 0.1, y2 = d + 0.5 - uy * 0.1, x1 = a + 0.5 + ux * 0.34, y1 = b + 0.5 + uy * 0.34, bx = x2 - ux * 0.42, by = y2 - uy * 0.42; arrows.innerHTML = `<g class="${cls}"><line x1="${x1}" y1="${y1}" x2="${bx}" y2="${by}"/><polygon points="${x2},${y2} ${bx - uy * 0.26},${by + ux * 0.26} ${bx + uy * 0.26},${by - ux * 0.26}"/></g>`; },
    stars(list) { marksEl.innerHTML = ''; for (const sq of list) { const el = document.createElement('div'); el.className = `sc-star${men.has(sq) ? ' small' : ''}`; el.dataset.sq = sq; el.innerHTML = STAR; place(el, sq); marksEl.append(el); } },
    take(sq) { const el = marksEl.querySelector(`[data-sq="${sq}"]`); if (el) { el.classList.add('got'); setTimeout(() => el.remove(), 380); } },
    labels(map) { marksEl.innerHTML = ''; for (const [sq, t] of Object.entries(map)) { const el = document.createElement('div'); el.className = 'sc-label'; el.innerHTML = `<b>${t}</b>`; place(el, sq); marksEl.append(el); } },
    select(sq, dots) { B.clear('sel', 'target', 'capture'); picked = sq; if (!sq) return; cells[sq].classList.add('sel'); if (dots) for (const m of B.input?.moves?.(sq) || []) cells[m.to].classList.add(m.captured ? 'capture' : 'target'); },
    get picked() { return picked; },
  };
  let picked = null, held = null;
  const at = (e) => { const deep = B3.at(wrap, e, B.input?.floor); if (deep !== undefined) return deep; const r = grid.getBoundingClientRect(), c = Math.floor((e.clientX - r.left) / (r.width / 8)), k = Math.floor((e.clientY - r.top) / (r.height / 8)); return c < 0 || k < 0 || c > 7 || k > 7 ? null : 'abcdefgh'[flip ? 7 - c : c] + (flip ? k + 1 : 8 - k); };
  // Drag a piece, or tap it and then tap where it goes.
  wrap.addEventListener('pointerdown', (e) => {
    const sq = at(e), I = B.input; if (!sq || !I || held) return; e.preventDefault(); try { wrap.setPointerCapture(e.pointerId); } catch { /* fine without it */ }
    const mine = !!I.mine?.(sq); held = { id: e.pointerId, sq, x: e.clientX, y: e.clientY, el: mine ? men.get(sq) : null, again: picked === sq, moved: false }; if (mine) B.select(sq, I.dots);
  });
  wrap.addEventListener('pointermove', (e) => {
    if (!held || held.id !== e.pointerId || !held.el) return; if (!held.moved && Math.hypot(e.clientX - held.x, e.clientY - held.y) < 7) return;
    held.moved = true; held.el.classList.add('held'); B3.drag(wrap, held.sq, e); const r = grid.getBoundingClientRect(), w = r.width / 8; held.el.style.transform = `translate(${e.clientX - r.left - w / 2}px, ${e.clientY - r.top - w / 2 - (e.pointerType === 'touch' ? w * 0.55 : 0)}px) scale(1.25)`;
    const over = at(e); B.clear('over'); if (over && over !== held.sq) cells[over].classList.add('over');
  });
  const drop = (e, off) => {
    if (!held || held.id !== e.pointerId) return; const h = held, I = B.input, sq = off ? null : at(e); held = null; B.clear('over'); if (h.moved) B3.drop();
    if (h.moved && I && !I.tap && sq && sq !== h.sq) { I.go(h.sq, sq); if (men.get(h.sq) === h.el) B.home(h.sq); return; }
    if (h.moved) B.home(h.sq); if (!I || off) return;
    if (I.tap) { if (sq === h.sq) I.tap(sq); return; }
    if (h.moved) return;
    if (sq !== h.sq) return; if (h.el) { if (h.again && !I.keep) B.select(null); return; } if (picked) I.go(picked, sq); else I.empty?.(sq);
  };
  wrap.addEventListener('pointerup', (e) => drop(e, false)); wrap.addEventListener('pointercancel', (e) => drop(e, true));
  B3.attach(wrap); return B;
}
