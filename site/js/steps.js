// The building blocks of the lessons on the road and in the openings.
import { load, play } from './lessons.js';

// The same position seen from the other side of the board, so an answer cannot be copied.
const swap = (s) => s.replace(/[a-h]/g, (f) => 'hgfedcba'['abcdefgh'.indexOf(f)]);
const down = (s) => s.replace(/[1-8]/g, (r) => String(9 - Number(r)));
const caseOf = (s) => s.replace(/[a-z]/gi, (x) => (x === x.toLowerCase() ? x.toUpperCase() : x.toLowerCase()));
export const mirrorFen = (fen) => { const p = fen.split(' '); p[0] = p[0].split('/').map((r) => [...r].reverse().join('')).join('/'); return p.join(' '); };
export const turnFen = (fen) => { const p = fen.split(' '); p[0] = caseOf(p[0].split('/').reverse().join('/')); p[1] = p[1] === 'w' ? 'b' : 'w'; p[2] = p[2] === '-' ? '-' : [...caseOf(p[2])].sort().join(''); return p.join(' '); };
const over = (s, fen, uci, x) => ({ ...s, fen: fen(s.fen), ...(s.t !== 'pick' && s.options && { options: s.options.map((o) => ({ ...o, m: uci(o.m) })) }), ...(s.moves && { moves: s.moves.map(uci) }), ...(s.after && { after: s.after.map(uci) }), ...(s.t === 'tap' && { right: s.right.map(uci) }), ...x });
export const mirror = (s, x = {}) => over(s, mirrorFen, swap, x);
export const turned = (s, x = {}) => over(s, turnFen, down, { side: (s.side || 'w') === 'w' ? 'b' : 'w', ...x });

export const idea = (look, why, care) => ({ t: 'idea', say: 'Read this first. It is what your eyes should do in a game.', look, why, care });
export const plan = (fen, say, options, x = {}) => ({ t: 'plan', fen, say, options: options.map(([k, m, text, why]) => ({ k, m, text, why })), side: fen.split(' ')[1], ...x });
export const show = (fen, say, moves = [], x = {}) => ({ t: 'show', fen, say, moves, side: fen.split(' ')[1], ...x });
export const line = (fen, moves, say, ok, x = {}) => ({ t: 'line', fen, moves, say, ok, side: fen.split(' ')[1], ...x });
export const pick = (fen, say, options, right, ok, x = {}) => ({ t: 'pick', fen, say, options, right, ok, side: fen.split(' ')[1], ...x });
export const tap = (fen, say, right, ok, no, x = {}) => ({ t: 'tap', fen, say, right, ok, no, side: fen.split(' ')[1], ...x });
export const game = (fen, goal, limit, say, ok) => ({ t: 'play', fen, goal, limit, say, ok, side: fen.split(' ')[1] });

// A pattern lesson. The puzzles come from the set: watch 1, solve 3 with help, prove 4.
export const pattern = (id, name, key, lo, hi, own, more = {}) => ({ id, name, key, lo, hi, n: 8, idea: own, ...more });
// A plan lesson, with puzzles from the set added when a pattern belongs to it.
export const lesson = (id, name, steps, prove, more = {}) => ({ id, name, steps, prove, ...more });
// The position after some moves from the start.
export const after = (moves) => { const c = load('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'); for (const u of moves) play(c, u); return c.fen(); };
export const go = (text) => after(text.trim().split(/ +/).filter(Boolean));
// Moves written the way books write them ("Nf3 Nc6"), turned into from-to moves. Starts at the first position.
export const book = (text) => { const c = load(after([])); return text.trim().split(/\s+/).map((m) => { const r = c.move(m); return r.from + r.to + (r.promotion || ''); }); };
