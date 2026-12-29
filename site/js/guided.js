// Guided games: an opponent near your level, and what a game says about your rating. No screen code here, so tests can run it.
import { Chess } from '../vendor/chess.js';
import { threats } from './patterns.js';

export const LOW = 300, HIGH = 2600, ENGINE_FROM = 1700; // from here up Stockfish limits itself
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }, NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const cp = (s) => (s.mate != null ? (s.mate > 0 ? 10000 - s.mate : -10000 - s.mate) : s.cp);
export const clamp = (r) => Math.max(LOW, Math.min(HIGH, Math.round(r)));

// A player under 1700, made from the engine's best five moves: he likes good moves, but not always the best one,
// and now and then he plays without looking. The lower the level, the more often.
export const careless = (r) => Math.max(0.03, Math.min(0.5, 0.42 * Math.exp(-(r - 300) / 900)));
export const spread = (r) => Math.max(30, 260 * Math.exp(-(r - 300) / 900));
// like(move, chess): what this player enjoys, as a weight (rivals.js).
export function pickMove(fen, lines, rating, rnd = Math.random, like = () => 1) {
  const chess = new Chess(fen), all = chess.moves({ verbose: true }), id = (m) => m.from + m.to + (m.promotion || ''); if (all.length < 2 || !lines.length) return lines[0]?.pv[0] || (all[0] && id(all[0])) || null;
  if (rnd() < careless(rating)) {
    // He sees captures and checks first, like people do, and does not check what happens next.
    const last = chess.history({ verbose: true }).pop(), w = all.map((m) => 1 + (m.captured ? 1 + VALUE[m.captured] * 0.6 : 0) + (/[+#]/.test(m.san) ? 1.5 : 0) + (m.piece === 'k' && !m.captured ? -0.6 : 0) + (last && m.to === last.to ? 2 : 0)).map((v, i) => v * like(all[i], chess));
    let x = rnd() * w.reduce((a, b) => a + b, 0); for (const [i, m] of all.entries()) { x -= w[i]; if (x <= 0) return id(m); }
  }
  const top = cp(lines[0].score), s = spread(rating), w = lines.map((l) => { const m = all.find((x) => id(x) === l.pv[0]); return Math.exp(-Math.min(1500, top - cp(l.score)) / s) * (m ? like(m, chess) : 1); }); let x = rnd() * w.reduce((a, b) => a + b, 0);
  for (const [i, l] of lines.entries()) { x -= w[i]; if (x <= 0) return l.pv[0]; } return lines[0].pv[0];
}

// How well the moves of one game were played, as a rough rating. losses: centipawns given up on each move.
export function playedLike(losses) { if (losses.length < 8) return null; const avg = losses.reduce((a, b) => a + Math.max(0, Math.min(500, b)), 0) / losses.length; return { avg: Math.round(avg), rating: Math.max(200, Math.min(2600, Math.round((3100 * Math.exp(-0.0105 * avg)) / 50) * 50)) }; }
export const expected = (me, him) => 1 / (1 + 10 ** ((him - me) / 400));
// result: 1 win, 0.5 draw, 0 loss. Moves taken back make it count half.
export function newRating(me, him, result, { games = 0, helped = false } = {}) { const k = (games < 10 ? 60 : 32) * (helped ? 0.5 : 1); return clamp(me + k * (result - expected(me, him))); }

// What he would do if it were his turn. line: the engine's best line for him in that position. now: the score for you as it stands.
export function hisTurn(fen) { const f = fen.split(' '); f[1] = f[1] === 'w' ? 'b' : 'w'; f[3] = '-'; try { const c = new Chess(f.join(' ')); const g = fen.split(' '); g[3] = '-'; return new Chess(g.join(' ')).isCheck() ? null : c.fen(); } catch { return null; } }
export function threat(fenHis, line, now) {
  if (!line?.pv?.length || cp(line.score) + cp(now) < 150) return null;
  const c = new Chess(fenHis), m = c.move({ from: line.pv[0].slice(0, 2), to: line.pv[0].slice(2, 4), promotion: line.pv[0][4] }), hits = threats(c, m.to).filter((p) => p.type !== 'k');
  if (c.isCheckmate()) return { from: m.from, to: m.to, text: `He wants ${m.san.replace('#', '')}, and that is checkmate. Stop it now.` };
  if (line.score.mate > 0) return { from: m.from, to: m.to, text: `He wants ${m.san}, and checkmate comes soon after.` };
  if (m.captured) return { from: m.from, to: m.to, text: `He wants to take your ${NAME[m.captured]} on ${m.to}.` };
  if (hits.length) return { from: m.from, to: m.to, text: `He wants ${m.san}. It hits your ${hits.map((p) => `${NAME[p.type]} on ${p.square}`).slice(0, 2).join(' and your ')}.` };
  return { from: m.from, to: m.to, text: `He wants ${m.san}. It makes his position much better.` };
}
// Is there one move here that is far better than the rest? Says what kind, not which.
export function chance(fen, lines) {
  if (!lines || lines.length < 2 || cp(lines[0].score) - cp(lines[1].score) < 160 || cp(lines[0].score) < 80) return null;
  const c = new Chess(fen), m = c.move({ from: lines[0].pv[0].slice(0, 2), to: lines[0].pv[0].slice(2, 4), promotion: lines[0].pv[0][4] });
  return { from: m.from, text: `It is ${m.captured && c.isCheck() ? 'a capture with check' : m.captured ? 'a capture' : c.isCheck() ? 'a check' : 'a quiet move with a threat'}, with your ${NAME[m.piece]}.` };
}

// A mistake in a game, and the pattern to drill for it.
export const TAG_PATTERN = { hang: 'hangingPiece', threat: 'defensiveMove', exchange: 'capturingDefender', trade: 'capturingDefender', fork: 'fork', pin: 'pin', skewer: 'skewer', discovered: 'discoveredAttack', removeDefender: 'capturingDefender', allowMate: 'mateIn2', backRank: 'backRankMate', mateThreat: 'mateIn1', missedMate: 'mateIn1', missedFree: 'hangingPiece', missedFork: 'fork', missedPin: 'pin', missedSkewer: 'skewer', missedDiscovered: 'discoveredAttack', missedRemove: 'capturingDefender', missedExchange: 'capturingDefender', kingCenter: 'exposedKing', castleLost: 'exposedKing', shield: 'kingsideAttack', passer: 'advancedPawn', passerAllowed: 'pawnEndgame', activeKing: 'pawnEndgame', opposition: 'pawnEndgame', earlyQueen: 'trappedPiece' };
