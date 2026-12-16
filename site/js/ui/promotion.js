// The promotion picker (spec P6): a sheet body with four 64 x 64 buttons, Queen first. There is no
// cancel button: the pawn waits for a choice, and Back (or the scrim, or Escape) closes the sheet and
// leaves the pawn where it was.
import { el } from './text.js';
import { pieceGlyph } from './board.js';
import { PROMOTION_PIECES, PIECE_WORD } from '../core/game.js';

export const PROMOTION_TITLE = 'Promote your pawn';

// body: the sheet body. color: 'w' or 'b' (anything else draws black pieces). onPick(type): 'q' | 'r' | 'b' | 'n'.
export function buildPromotion(body, { color, onPick }) {
  const row = el('div', { class: 'promo-row' });
  for (const type of PROMOTION_PIECES) {
    const word = PIECE_WORD[type][0].toUpperCase() + PIECE_WORD[type].slice(1);
    const b = el('button', { type: 'button', class: 'promo-btn', 'data-piece': type }, pieceGlyph(type, color), el('span', { class: 'promo-word' }, word));
    b.addEventListener('click', () => onPick(type));
    row.append(b);
  }
  body.replaceChildren(el('p', { class: 'quiet promo-help' }, 'Choose what your pawn becomes.'), row);
}
