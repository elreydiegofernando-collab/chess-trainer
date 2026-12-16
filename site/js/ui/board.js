// The board (PLAN 3.3 T09; spec P4, palette 2.2). Sixty-four buttons in a grid, each with a name a
// screen reader can say ("e4, white knight"). It draws what it is given and holds no game rules:
// the screen decides what a tap means (screens/game.js) and tells the board what to mark.
//
// Marks (drawn by css from the class names): last move, the picked square, move dots (a ring for a
// capture), the king in check. Coordinates sit in the squares (a to h along the bottom row, 1 to 8
// down the left column, turned when the board is flipped). A moved piece slides in 180 ms
// unless motion is off. Keyboard: Tab reaches the board once (one square is the tab stop), the arrow
// keys move between squares, Enter or Space is a tap.
import { el } from './text.js';
import { squareLabel } from '../core/game.js';

// The six filled glyphs from the bundled symbol font, used for both colors. U+FE0E asks for the text look.
export const GLYPH = Object.freeze({ p: '♟︎', n: '♞︎', b: '♝︎', r: '♜︎', q: '♛︎', k: '♚︎' });
const FILES = 'abcdefgh';

const sqName = (file, rank) => FILES[file] + (rank + 1);

// One glyph element. `color` is 'w' or 'b'; anything else is drawn as black.
export function pieceGlyph(type, color, extraClass) {
  const glyph = Object.prototype.hasOwnProperty.call(GLYPH, type) ? GLYPH[type] : GLYPH.p;
  return el('span', { class: 'pc ' + (color === 'w' ? 'w' : 'k') + (extraClass ? ' ' + extraClass : ''), 'aria-hidden': 'true' }, glyph);
}

// onSquare(sq) is called for every tap. Returns { root, update(state), focus(sq) }.
//
// state = {
//   chess,      a chess.js position to draw
//   flipped,    true: Black at the bottom
//   last,       [from, to] of the last move, or null
//   picked,     the picked square, or null
//   targets,    Map of square -> { capture } for the picked piece (empty when nothing is picked)
//   checkSquare the king in check, or null
//   slide,      { from, to } of a move to animate, or null
//   motion      false turns the slide off
//   label       the board's own name for screen readers
// }
export function createBoard({ onSquare }) {
  const root = el('div', { class: 'board', role: 'group', 'aria-label': 'Chess board' });
  const cells = new Map(); // square -> { btn, key, pieceEl, coordEls }
  let flipped = null;
  let cursor = 'e2';

  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const name = sqName(f, r);
      const btn = el('button', { type: 'button', class: 'sq ' + ((f + r) % 2 === 0 ? 'd' : 'l'), tabindex: '-1', 'data-sq': name });
      btn.addEventListener('click', () => {
        cursor = name;
        onSquare(name);
      });
      cells.set(name, { btn, key: '', label: '', cls: '', pieceEl: null, coordEls: [], file: f, rank: r });
    }
  }

  // The squares in the order they are drawn: top row first.
  function layout(isFlipped) {
    const order = [];
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const f = isFlipped ? 7 - x : x;
        const r = isFlipped ? y : 7 - y;
        order.push([sqName(f, r), x, y]);
      }
    }
    const hadFocus = root.contains(document.activeElement) ? document.activeElement : null;
    root.replaceChildren(...order.map(([name]) => cells.get(name).btn));
    for (const [name, x, y] of order) {
      const c = cells.get(name);
      for (const e of c.coordEls) e.remove();
      c.coordEls = [];
      if (x === 0) c.coordEls.push(el('span', { class: 'coord rk', 'aria-hidden': 'true' }, String(c.rank + 1)));
      if (y === 7) c.coordEls.push(el('span', { class: 'coord fl', 'aria-hidden': 'true' }, FILES[c.file]));
      for (const e of c.coordEls) c.btn.append(e);
      c.x = x;
      c.y = y;
    }
    if (hadFocus) hadFocus.focus();
    flipped = isFlipped;
  }

  function update(state) {
    if (state.flipped !== flipped) layout(Boolean(state.flipped));
    root.setAttribute('aria-label', state.label || 'Chess board');
    const placed = new Map();
    for (const row of state.chess.board()) for (const p of row) if (p) placed.set(p.square, p);
    const last = state.last || [];
    for (const [name, c] of cells) {
      const p = placed.get(name) || null;
      const target = state.targets && state.targets.get(name);
      let cls = 'sq ' + ((c.file + c.rank) % 2 === 0 ? 'd' : 'l');
      if (last.includes(name)) cls += ' last';
      if (state.checkSquare === name) cls += ' check';
      if (state.picked === name) cls += ' pick';
      if (target) cls += target.capture ? ' hit' : ' dot';
      if (cls !== c.cls) {
        c.btn.className = cls;
        c.cls = cls;
      }
      let label = squareLabel(name, p);
      if (state.picked === name) label += ', picked';
      else if (target) label += target.capture ? ', capture here' : ', move here';
      if (label !== c.label) {
        c.btn.setAttribute('aria-label', label);
        c.label = label;
      }
      if (state.picked === name) c.btn.setAttribute('aria-pressed', 'true');
      else c.btn.setAttribute('aria-pressed', 'false');
      c.btn.setAttribute('tabindex', name === cursor ? '0' : '-1');
      const key = p ? p.color + p.type : '';
      if (key !== c.key) {
        if (c.pieceEl) c.pieceEl.remove();
        c.pieceEl = null;
        if (p) {
          const moved = state.slide && state.slide.to === name && state.motion !== false;
          c.pieceEl = pieceGlyph(p.type, p.color, moved ? 'slide' : '');
          if (moved) {
            const from = cells.get(state.slide.from);
            c.pieceEl.style.setProperty('--dx', String(from.x - c.x));
            c.pieceEl.style.setProperty('--dy', String(from.y - c.y));
          }
          c.btn.prepend(c.pieceEl);
        }
        c.key = key;
      }
    }
  }

  function focus(name) {
    if (!cells.has(name)) return;
    const prev = cells.get(cursor);
    if (prev) prev.btn.setAttribute('tabindex', '-1');
    cursor = name;
    const c = cells.get(name);
    c.btn.setAttribute('tabindex', '0');
    c.btn.focus();
  }

  // Arrow keys move on the screen's own left, right, up and down (so a flipped board still feels right).
  root.addEventListener('keydown', (ev) => {
    const at = ev.target && ev.target.getAttribute ? ev.target.getAttribute('data-sq') : null;
    if (!at || !cells.has(at)) return;
    const STEP = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (!Object.prototype.hasOwnProperty.call(STEP, ev.key)) return;
    ev.preventDefault();
    const c = cells.get(at);
    const x = c.x + STEP[ev.key][0];
    const y = c.y + STEP[ev.key][1];
    if (x < 0 || x > 7 || y < 0 || y > 7) return;
    for (const [name, other] of cells) {
      if (other.x === x && other.y === y) {
        focus(name);
        return;
      }
    }
  });

  layout(false);
  return { root, update, focus };
}
