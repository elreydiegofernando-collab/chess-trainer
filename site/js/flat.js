// The flat board: pieces slide to where they go, a taken piece stays until it is hit, and a piece can be dragged.
import { icon } from './pieces.js';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Which piece stands on which square right now.
export const look = (board) => new Map([...board.querySelectorAll('.sq')].flatMap((el) => { const p = el.querySelector('.piece'); return p ? [[el.dataset.square, p.dataset.p]] : []; }));

// The board was just drawn again. was: how it stood before. put: a square he dropped a piece on himself, so nothing slides there.
export function glide(board, was, put = null) {
  if (calm || !was || !board.clientWidth) return 0;
  const now = look(board), cells = [...board.querySelectorAll('.sq')], n = new Map(cells.map((el, i) => [el.dataset.square, i])), spot = (sq) => [n.get(sq) % 8, Math.floor(n.get(sq) / 8)];
  const out = [...was].filter(([sq, k]) => now.get(sq) !== k), into = [...now].filter(([sq, k]) => was.get(sq) !== k); if (!into.length || into.length > 6 || out.length > 7) return 0; // a new game: just show it
  const far = (a, b) => { const [x, y] = spot(a), [u, v] = spot(b); return Math.hypot(x - u, y - v); }, left = [...out], moves = [];
  const take = (sq, fits) => { const c = left.filter(([, k]) => fits(k)).sort((a, b) => far(a[0], sq) - far(b[0], sq))[0]; if (c) left.splice(left.indexOf(c), 1); return c?.[0]; };
  for (const [sq, k] of into) { const from = take(sq, (q) => q === k); if (from) moves.push([from, sq]); }
  for (const [sq, k] of into) if (!moves.some((m) => m[1] === sq)) { const from = take(sq, (q) => q[0] === k[0] && (q[1] === 'p' || k[1] === 'p')); if (from) moves.push([from, sq]); } // a pawn that became a queen
  for (const [from, to] of moves) {
    if (to === put) continue; const cell = cells[n.get(to)], p = cell.querySelector('.piece'), [a, b] = spot(from), [c, d] = spot(to), ms = Math.min(280, 170 + far(from, to) * 16), hit = left.find(([sq]) => sq === to || (sq[0] === to[0] && sq[1] === from[1]));
    if (hit) { const host = cells[n.get(hit[0])], g = document.createElement('span'); g.className = 'ghost'; g.dataset.was = hit[1]; g.innerHTML = icon(hit[1][1], hit[1][0]); host.append(g); g.animate([{ opacity: 1 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], { duration: ms, fill: 'forwards' }).onfinish = () => g.remove(); }
    cell.style.zIndex = '5'; p.animate([{ transform: `translate(${(a - c) * 100}%, ${(b - d) * 100}%)` }, { transform: 'none' }], { duration: ms, easing: 'cubic-bezier(0.25, 0.1, 0.25, 1)' }).onfinish = () => { cell.style.zIndex = ''; };
  }
  return moves.length;
}

// Pick a piece up and carry it. mine(sq): may he lift it. pick(sq): show where it can go. go(sq): he let go there.
export function dragging(board, { mine, pick, go }) {
  let h = null; board.style.touchAction = 'none';
  const cell = (sq) => board.querySelector(`[data-square="${sq}"]`), at = (e) => { const r = board.getBoundingClientRect(), c = Math.floor(((e.clientX - r.left) / r.width) * 8), k = Math.floor(((e.clientY - r.top) / r.height) * 8); return c < 0 || k < 0 || c > 7 || k > 7 ? null : board.querySelectorAll('.sq')[k * 8 + c]?.dataset.square; };
  const clear = () => { board.querySelectorAll('.over').forEach((el) => el.classList.remove('over')); board.querySelectorAll('.held').forEach((el) => { el.classList.remove('held'); el.style.transform = ''; el.closest('.sq').style.zIndex = ''; }); };
  const swallow = () => { const stop = (e) => { e.stopPropagation(); e.preventDefault(); }; board.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => board.removeEventListener('click', stop, { capture: true }), 60); };
  board.addEventListener('pointerdown', (e) => { if (h || e.button > 0) return; const sq = e.target.closest?.('.sq')?.dataset.square; if (sq && mine(sq)) h = { id: e.pointerId, sq, x: e.clientX, y: e.clientY, on: false }; });
  board.addEventListener('pointermove', (e) => {
    if (!h || h.id !== e.pointerId) return; if (!h.on) { if (Math.hypot(e.clientX - h.x, e.clientY - h.y) < 6) return; if (!mine(h.sq)) { h = null; return; } h.on = true; try { board.setPointerCapture(e.pointerId); } catch { /* fine without it */ } pick(h.sq); }
    const el = cell(h.sq), p = el?.querySelector('.piece'); if (!p) return; const r = el.getBoundingClientRect(), touch = e.pointerType === 'touch'; p.classList.add('held'); el.style.zIndex = '7'; p.style.transform = `translate(${e.clientX - r.left - r.width / 2}px, ${e.clientY - r.top - r.height / 2 - (touch ? r.height * 0.6 : 0)}px) scale(${touch ? 1.5 : 1.12})`;
    const over = at(e); board.querySelectorAll('.over').forEach((q) => q.classList.remove('over')); if (over) cell(over).classList.add('over');
  });
  const end = (e, off) => {
    if (!h || h.id !== e.pointerId) return; const { sq, on } = h; h = null; if (!on) return; swallow(); const to = off ? null : at(e), t = to && cell(to), ok = t && (t.classList.contains('target') || t.classList.contains('capture')), p = cell(sq)?.querySelector('.piece'), was = p?.style.transform; clear();
    if (ok) go(to); else if (p && was && !calm) p.animate([{ transform: was }, { transform: 'none' }], { duration: 170, easing: 'ease-out' });
  };
  board.addEventListener('pointerup', (e) => end(e, false)); board.addEventListener('pointercancel', (e) => end(e, true));
}
