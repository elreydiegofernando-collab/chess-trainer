// The lessons, in order. Every step is something you do on the board.
//   show   the pieces move by themselves while one line says why
//   reach  tap squares this piece can go to
//   stars  move the piece until every star is taken (the other side waits)
//   tap    tap the right square or squares
//   move   make the right move ('mate' = any checkmate, 'safe' = any move that does not let them mate you)
//   line   play your moves one after another; the other side answers by itself
//   pick   say what you see
//   win    play it out against a lone king until it is checkmate
// scripts/test-school.mjs checks every position, move and answer here.
import { Chess } from '../vendor/chess.js';

export const load = (fen) => new Chess(fen.includes(' ') ? fen : `${fen} w - - 0 1`, { skipValidation: true });
export const uci = (m) => m.from + m.to + (m.promotion || '');
// The same side moves again: used when the other side only waits.
export function again(chess) { const f = chess.fen().split(' '); f[1] = f[1] === 'w' ? 'b' : 'w'; f[3] = '-'; return load(f.join(' ')); }
export function play(chess, m) { return chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] || 'q' }); }
export const mates = (chess) => chess.moves({ verbose: true }).filter((m) => { const c = load(chess.fen()); c.move(m); return c.isCheckmate(); }).map(uci);
export function isSafe(chess, m) { const c = load(chess.fen()); c.move(m); return c.isCheckmate() || !mates(c).length; }
export function rightMove(step, chess, m) { const u = uci(m); return step.best === 'mate' ? mates(chess).includes(u) : step.best === 'safe' ? isSafe(chess, m) : step.best.includes(u) || step.best.includes(u.slice(0, 4)); }

export const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
// What the other side does to a wrong move: mate you, let you off with a draw, or take something for less than it is worth.
export function punish(chess, m) {
  const c = load(chess.fen()); c.move(m); if (c.isStalemate()) return { kind: 'stalemate' }; const k = mates(c); if (k.length) return { kind: 'mate', move: k[0] };
  let best = null; for (const r of c.moves({ verbose: true })) { if (!r.captured) continue; const d = load(c.fen()); d.move(r); const back = d.moves({ verbose: true }).some((x) => x.to === r.to), gain = VALUE[r.captured] - (back ? VALUE[r.piece] : 0); if (gain > 0 && (!best || gain > best.gain)) best = { kind: 'take', move: uci(r), what: NAME[r.captured], gain }; } return best;
}
// How a lone king plays: take what is loose, stay near the middle, do not walk into mate.
export function kingReply(chess) {
  let best = null; for (const m of chess.moves({ verbose: true })) { const c = load(chess.fen()); c.move(m); const x = m.to.charCodeAt(0) - 97, y = Number(m.to[1]) - 1, edge = Math.max(Math.abs(x - 3.5), Math.abs(y - 3.5)); let v = -edge * 10 - Math.abs(x - 3.5) - Math.abs(y - 3.5); if (m.captured) v += 1000; if (mates(c).length) v -= 200; if (c.moves({ verbose: true }).length && c.isStalemate()) v += 500; if (!best || v > best.v) best = { v, m }; } return best && uci(best.m);
}

const show = (fen, say, moves = [], x = {}) => ({ t: 'show', fen, say, moves, ...x });
const reach = (fen, from, need, say) => ({ t: 'reach', fen, from, need, say });
const stars = (fen, from, get, say, x = {}) => ({ t: 'stars', fen, from, get, say, ...x });
const tap = (fen, right, say, ok, no, x = {}) => ({ t: 'tap', fen, right, say, ok, no, ...x });
const move = (fen, best, say, ok, no, x = {}) => ({ t: 'move', fen, best, say, ok, no, ...x });
const line = (fen, moves, say, ok, x = {}) => ({ t: 'line', fen, moves, say, ok, ...x });
const pick = (fen, say, options, right, ok, x = {}) => ({ t: 'pick', fen, say, options, right, ok, ...x });
const win = (fen, limit, say, ok) => ({ t: 'win', fen, limit, say, ok });

const ONE = 'Which star can it reach in one move? Tap it.';
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const UNITS = [
  { name: 'How the pieces move', lessons: [
    { id: 'rook', name: 'The rook', fen: '8/8/8/8/3R4/8/8/8', steps: [
      show('8/8/8/8/3R4/8/8/8', 'The rook goes in a straight line, as far as it wants.', ['d4d8', 'd8h8', 'h8h3']),
      reach('8/8/8/8/3R4/8/8/8', 'd4', 4, 'Tap four squares this rook can go to.'),
      stars('8/8/8/8/8/8/8/R7', 'a1', ['a6', 'f6', 'f2'], 'Move the rook to every star.'),
      show('8/8/3p4/8/1N1R4/8/8/8', 'It cannot jump. Your own knight blocks it, but it can take the black pawn.', ['d4d6']),
      stars('8/8/8/3P4/8/8/3R4/8', 'd2', ['d7'], 'Your own pawn is in the way. Go around it.'),
    ], prove: [
      tap('8/8/8/8/2R5/8/8/8', ['c8'], ONE, 'Straight up the line.', 'The rook only goes straight.', { marks: ['c8', 'e6', 'h1'] }),
      tap('8/2p5/8/8/2R2P2/8/8/8', ['c7'], 'What can this rook take? Tap it.', 'Straight up, and nothing is in the way.', 'That one is yours.', { marks: ['c7', 'f4'] }),
      stars('8/8/8/8/1P6/8/8/1R6', 'b1', ['b7'], 'Get to the star. Your pawn is in the way.'),
    ] },
    { id: 'bishop', name: 'The bishop', fen: '8/8/8/8/3B4/8/8/8', steps: [
      show('8/8/8/8/3B4/8/8/8', 'The bishop goes corner to corner, as far as it wants.', ['d4g7', 'g7f8', 'f8c5']),
      reach('8/8/8/8/3B4/8/8/8', 'd4', 4, 'Tap four squares this bishop can go to.'),
      show('8/8/8/8/8/8/8/2B5', 'It stays on one color the whole game. This one only sees dark squares.', ['c1h6', 'h6f8', 'f8a3']),
      stars('8/8/8/8/8/8/8/2B5', 'c1', ['f4', 'd6', 'a3'], 'Move the bishop to every star.'),
      stars('8/8/8/8/5P2/8/8/2B5', 'c1', ['h6'], 'Your pawn is in the way. Go around it.'),
    ], prove: [
      tap('8/8/8/8/2B5/8/8/8', ['f7'], ONE, 'Corner to corner.', 'The bishop only goes corner to corner.', { marks: ['f7', 'c7', 'g4'] }),
      tap('8/8/8/8/2B5/8/8/8', ['e5'], 'One of these stars it can never reach. Tap it.', 'That is a dark square, and this bishop lives on light ones.', 'It can get there. Look at the colors.', { marks: ['e5', 'a8', 'h1'] }),
      stars('8/8/8/8/3P4/8/8/B7', 'a1', ['g7'], 'Get to the star. Your pawn is in the way.'),
    ] },
    { id: 'queen', name: 'The queen', fen: '8/8/8/8/3Q4/8/8/8', steps: [
      show('8/8/8/8/3Q4/8/8/8', 'The queen is a rook and a bishop in one. She is the strongest piece.', ['d4d8', 'd8h4', 'h4a4']),
      reach('8/8/8/8/3Q4/8/8/8', 'd4', 5, 'Tap five squares the queen can go to.'),
      stars('8/8/8/8/8/8/8/3Q4', 'd1', ['h5', 'h8', 'a1'], 'Three stars. You can do it in three moves.', { par: 3 }),
      stars('8/p7/8/8/3Q4/8/8/6p1', 'd4', ['a7', 'g1'], 'Take both pawns in two moves.', { par: 2 }),
    ], prove: [
      tap('8/8/8/8/2Q5/8/8/8', ['g8'], ONE, 'Corner to corner, like a bishop.', 'She goes straight or corner to corner, not that way.', { marks: ['g8', 'e7', 'd1'] }),
      tap('8/8/8/8/2Q5/8/8/8', ['d6'], 'Tap the one star she cannot reach in one move.', 'Right. That is how a knight moves, and she cannot do that.', 'She can go there.', { marks: ['d6', 'c8', 'f1'] }),
      stars('8/8/8/8/8/8/8/Q7', 'a1', ['a8', 'h8', 'd4'], 'Three stars.'),
    ] },
    { id: 'king', name: 'The king', fen: '8/8/8/8/3K4/8/8/8', steps: [
      show('8/8/8/8/3K4/8/8/8', 'The king goes one square, any way. Lose him and you lose the game.', ['d4e5', 'e5e6', 'e6d6']),
      reach('8/8/8/8/3K4/8/8/8', 'd4', 4, 'Tap four squares the king can go to.'),
      show('3r3k/8/8/8/4K3/8/8/8', 'He can never step where they can hit him. The rook covers the red squares.', [], { bad: ['d3', 'd4', 'd5'] }),
      tap('3r3k/8/8/8/4K3/8/8/8', ['e3', 'e5', 'f3', 'f4', 'f5'], 'Tap every square that is safe for the king.', 'All five. The rook covers the rest.', 'The rook hits that square.', { near: 'e4' }),
    ], prove: [
      tap('7k/8/8/8/8/2K5/8/8', ['b4'], ONE, 'One square, any way.', 'That is too far. The king goes one square.', { marks: ['b4', 'c5', 'e3'] }),
      tap('7k/8/8/2b5/8/4K3/8/8', ['f4'], 'The bishop gives check. Tap the safe star.', 'The bishop does not see that square.', 'The bishop hits that square too.', { marks: ['f4', 'd4', 'f2'] }),
      tap('7k/8/4n3/8/8/4K3/8/8', ['e4'], 'Tap the safe star.', 'The knight cannot reach it.', 'The knight hits that square.', { marks: ['e4', 'd4', 'f4'] }),
    ] },
    { id: 'knight', name: 'The knight', fen: '8/8/8/8/3N4/8/8/8', steps: [
      show('8/8/8/8/3N4/8/8/8', 'Two squares one way, then one to the side. An L.', ['d4e6', 'e6g5', 'g5f3']),
      reach('8/8/8/8/3N4/8/8/8', 'd4', 4, 'Tap four squares this knight can go to.'),
      show('8/8/8/8/8/2PPP3/2PNP3/2PPP3', 'It is the only piece that can jump over others.', ['d2e4']),
      stars('8/8/8/8/8/8/8/1N6', 'b1', ['c3', 'e4', 'f6'], 'Hop to every star.'),
      stars('8/8/8/8/3N4/8/8/8', 'd4', ['d5'], 'Right next door, but it takes three hops. Find the way.', { par: 3 }),
    ], prove: [
      tap('8/8/8/8/2N5/8/8/8', ['d6'], ONE, 'Two up, one over.', 'Count the L: two one way, one to the side.', { marks: ['d6', 'c6', 'e6'] }),
      tap('8/8/8/3p4/2p5/4N3/8/8', ['c4', 'd5'], 'It can take both of these pawns. Tap them.', 'Both are an L away.', 'Look for the pawns.'),
      stars('8/8/8/8/8/8/8/6N1', 'g1', ['f3', 'g5'], 'Hop to both stars.'),
    ] },
    { id: 'pawn', name: 'The pawn', fen: '8/8/8/3p4/4P3/8/8/8', steps: [
      show('8/8/8/8/8/8/4P3/8', 'The pawn goes straight ahead. Two squares on its first move if you like, then one at a time.', ['e2e4', 'e4e5']),
      show('8/8/8/3p4/4P3/8/8/8', 'But it takes corner to corner, one square ahead.', ['e4d5']),
      stars('8/8/8/8/4p3/3p4/2P5/8', 'c2', ['d3', 'e4'], 'Take both pawns.'),
      tap('8/8/8/4p3/4P3/8/8/8', ['e5'], 'Your pawn is stuck. Tap what blocks it.', 'Nose to nose, and neither one can move.', 'Look straight ahead of your pawn.'),
      show('8/4P3/8/8/8/8/8/8', 'Get a pawn to the far side and it becomes a queen.', ['e7e8q']),
      stars('8/8/8/P7/8/8/8/8', 'a5', ['a8'], 'Now you. Walk it home.'),
    ], prove: [
      tap('8/8/8/8/8/3p1p2/3pP3/8', ['d3', 'f3'], 'What can your pawn take? Tap both.', 'Corner to corner, one ahead.', 'It takes ahead and to the side, not straight.'),
      tap('8/8/8/2p1p3/3P4/8/8/8', ['d5'], 'Where can this pawn go without taking anything?', 'Straight ahead, one square.', 'Without taking, it only goes straight.', { marks: ['d5', 'd6', 'c4'] }),
      stars('8/8/8/8/8/2p5/1P6/8', 'b2', ['c3', 'c4'], 'Two stars.'),
    ] },
  ] },
  { name: 'Take pieces, keep yours', lessons: [
    { id: 'worth', name: 'What each piece is worth', fen: '8/8/8/1q1r1b2/8/8/8/8', steps: [
      show('8/8/8/p1n1b3/2r1q3/8/8/8', 'Pawn 1. Knight 3. Bishop 3. Rook 5. Queen 9.', [], { labels: { a5: '1', c5: '3', e5: '3', c4: '5', e4: '9' } }),
      tap('8/8/8/2r2n2/8/8/8/8', ['c5'], 'Tap the one worth more.', 'Rook 5, knight 3.', 'That is a knight, worth 3.'),
      tap('8/8/8/2b2q2/8/8/8/8', ['f5'], 'Tap the one worth more.', 'Queen 9, bishop 3.', 'That is a bishop, worth 3.'),
      move('k7/8/8/8/1q1R1p2/8/8/7K w - - 0 1', ['d4b4'], 'You can take either one. Take the better one.', 'A queen, for nothing.', 'Take the piece worth the most.'),
      pick('k7/8/p7/1q6/8/8/8/1R5K w - - 0 1', 'Your rook takes the queen, then the pawn takes your rook. Good trade?', ['Yes', 'No'], 0, 'You get 9 and give 5.', { after: ['b1b5', 'a6b5'] }),
    ], prove: [
      pick('k7/2p5/3n4/8/8/8/8/3R3K w - - 0 1', 'Your rook takes the knight, then the pawn takes your rook. Good trade?', ['Yes', 'No'], 1, 'You get 3 and give 5.', { after: ['d1d6', 'c7d6'] }),
      move('7k/8/8/1r3p2/3N4/8/8/7K w - - 0 1', ['d4b5'], 'Take the better piece.', 'A rook, worth 5.', 'Take the piece worth the most.'),
      pick('7k/6pp/5n2/8/8/2B5/8/K7 w - - 0 1', 'Your bishop takes the knight, then the pawn takes your bishop. What is it?', ['Even', 'Bad for you'], 0, 'You get 3 and give 3.', { after: ['c3f6', 'g7f6'] }),
    ] },
    { id: 'free', name: 'Take what is free', fen: '6k1/pp3ppp/1b6/3n4/8/8/1R3PPP/3R2K1', steps: [
      show('6k1/5ppp/8/3n4/8/8/5PPP/3R2K1 w - - 0 1', 'Nobody guards this knight, so your rook just takes it.', ['d1d5']),
      show('6k1/5ppp/2p5/3n4/8/8/5PPP/3R2K1 w - - 0 1', 'This time a pawn guards it. Take it, and you lose the rook.', ['d1d5', 'c6d5']),
      tap('6k1/pp3ppp/1b6/3n4/8/8/1R3PPP/3R2K1 w - - 0 1', ['d5'], 'One black piece has no guard. Tap it.', 'The knight. The pawn on a7 guards the bishop.', 'That one has a guard.'),
      move('6k1/pp3ppp/1b6/3n4/8/8/1R3PPP/3R2K1 w - - 0 1', ['d1d5'], 'Now take the free one.', 'A free knight.', 'The pawn on a7 guards that one.'),
    ], prove: [
      move('r5k1/5ppp/8/8/1n6/2P4P/5PP1/6K1 w - - 0 1', ['c3b4'], 'Take what is free.', 'A pawn takes a knight.', 'Look for the free piece.'),
      move('6k1/p4ppp/1r6/8/8/4B3/5PPP/6K1 w - - 0 1', ['e3b6'], 'Take a rook with your bishop.', 'You get 5 and give 3 at most.', 'Look down the long line of your bishop.'),
      tap('6k1/5ppp/3p4/2r1n3/8/8/5PPP/4R1K1 w - - 0 1', ['d6'], 'Something guards the knight. Tap the guard.', 'The pawn guards both the knight and the rook.', 'That one does not guard the knight.'),
    ] },
    { id: 'safe', name: 'Is it safe?', fen: '6k1/5pp1/3p3p/8/8/5N2/5PPP/6K1', steps: [
      show('6k1/5pp1/3p3p/8/8/5N2/5PPP/6K1 w - - 0 1', 'Look before you land. On this square a pawn takes your knight.', ['f3e5', 'd6e5']),
      tap('6k1/5pp1/3p3p/8/8/5N2/5PPP/6K1 w - - 0 1', ['d4'], 'Three stars. Tap the one where your knight is safe.', 'Nothing hits that square.', 'A pawn takes you there.', { marks: ['d4', 'e5', 'g5'] }),
      move('6k1/1b3ppp/8/8/1p6/2N5/5PPP/6K1 w - - 0 1', ['c3a2', 'c3a4', 'c3b1', 'c3b5', 'c3d1', 'c3e2'], 'The pawn attacks your knight. Move it somewhere safe.', 'Safe.', 'Move the knight, and watch the bishop on b7 too.'),
    ], prove: [
      tap('6k1/5ppp/8/2b5/8/8/3R1PPP/6K1 w - - 0 1', ['d7'], 'Tap the safe star for your rook.', 'Nothing hits it there.', 'The bishop hits that square.', { marks: ['d7', 'd4', 'd6'] }),
      move('6k1/5ppp/8/3p4/2B5/8/5PPP/6K1 w - - 0 1', ['c4d5', 'c4a2', 'c4a6', 'c4b3', 'c4b5', 'c4d3', 'c4e2', 'c4f1'], 'The pawn attacks your bishop. Do something about it.', 'Safe. Taking the pawn is best of all.', 'Move the bishop, or take the pawn.'),
      tap('6k1/5ppp/8/8/2n5/8/3Q1PPP/6K1 w - - 0 1', ['d5'], 'The knight attacks your queen. Tap the safe star.', 'Safe, and now you attack the knight.', 'The knight hits that square.', { marks: ['d5', 'e3', 'a3'] }),
    ] },
  ] },
  { name: 'The king', lessons: [
    { id: 'check', name: 'Check', fen: '4k3/8/8/8/8/8/8/4R1K1', steps: [
      show('4k3/8/8/8/8/8/8/R5K1 w - - 0 1', 'Check means a piece is aimed at the king. They must fix it right now.', ['a1e1'], { arrow: ['e1', 'e8'] }),
      tap('4k3/8/8/8/8/2b5/8/4K3 w - - 0 1', ['c3'], 'Your king is in check. Tap the piece doing it.', 'Corner to corner, all the way to your king.', 'Follow the lines out from your king.'),
      move('4k3/8/8/8/8/8/8/R5K1 w - - 0 1', ['a1a8', 'a1e1'], 'Give check with your rook.', 'Check.', 'That does not aim at the king.'),
      move('6k1/5p1p/6p1/8/4N3/8/8/6K1 w - - 0 1', ['e4f6'], 'Give check with your knight.', 'Check. Nothing can block a knight.', 'From there the knight does not hit the king.'),
    ], prove: [
      tap('4k3/8/3n4/8/8/r7/2q5/K7 w - - 0 1', ['a3'], 'Who gives check? Tap it.', 'The rook, straight down the line.', 'That one is not aimed at your king.'),
      move('3k4/8/8/8/8/8/8/2B3K1 w - - 0 1', ['c1g5'], 'Give check with your bishop.', 'Check.', 'That does not aim at the king.'),
      move('7k/8/8/8/8/8/8/3Q2K1 w - - 0 1', ['d1d4', 'd1d8', 'd1h5', 'd1a1'], 'Give check with your queen.', 'Check.', 'That does not aim at the king.'),
    ] },
    { id: 'escape', name: 'Three ways out of check', fen: '4r1k1/8/8/8/8/8/3P1P2/R3K3', steps: [
      move('4r1k1/8/8/8/8/8/3P1P2/R3K3 w - - 0 1', ['e1d1', 'e1f1'], 'One: run. Move your king out of the line.', 'Out of the line.', 'Move the king.'),
      move('4r1k1/8/8/8/8/8/3P1P2/3QKB2 w - - 0 1', ['f1e2'], 'Two: block. Put your bishop in the way.', 'Blocked, and your queen guards the bishop.', 'That works, but your queen is worth too much to stand there. Use the bishop.'),
      move('4r1k1/8/8/8/Q7/8/3P1P2/3RKR2 w - - 0 1', ['a4e8'], 'Three: take it. The best way out.', 'No more check, and a free rook.', 'That blocks, but then the rook takes your queen.'),
    ], prove: [
      move('6k1/8/8/8/7b/8/3P4/3QKB2 w - - 0 1', ['e1e2'], 'Get out of check.', 'You ran.', 'You are still in check.'),
      move('6k1/8/8/8/1b6/8/2P2P2/3QKB2 w - - 0 1', ['c2c3'], 'Block it with a pawn.', 'Blocked, and now you attack the bishop.', 'That works. But a pawn can do it.'),
      move('6k1/8/8/8/8/3n4/2P1PP2/3QKB2 w - - 0 1', ['c2d3', 'e2d3', 'd1d3'], 'Take the knight that gives check.', 'A free knight.', 'Take the knight.'),
    ] },
    { id: 'mate', name: 'Checkmate', fen: '3R2k1/5ppp/8/8/8/8/5PPP/6K1', steps: [
      show('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', 'Checkmate is check with no way out. He cannot run, block or take. You win.', ['d1d8'], { arrow: ['d8', 'g8'] }),
      pick('4R1k1/6pp/8/8/8/8/6PP/6K1 b - - 0 1', 'Is this checkmate, or just check?', ['Checkmate', 'Just check'], 1, 'Just check. The king can step out to f7.', { arrow: ['g8', 'f7'] }),
      move('k7/7R/8/8/8/8/8/6RK w - - 0 1', 'mate', 'Your turn. Finish him.', 'Checkmate. One rook holds the seventh row, the other gives check.', 'He gets away. Try again.'),
      move('7k/8/5K2/8/8/8/6Q1/8 w - - 0 1', 'mate', 'Checkmate in one.', 'Checkmate. Your king guards the queen.', 'He gets away. Try again.'),
    ], prove: [
      pick('3R2k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1', 'Is this checkmate, or just check?', ['Checkmate', 'Just check'], 0, 'His own pawns lock him in.'),
      move('6k1/5ppp/8/8/8/8/5PPP/2Q3K1 w - - 0 1', 'mate', 'Checkmate in one.', 'Checkmate.', 'He gets away.'),
      move('5rk1/5ppp/8/6N1/8/3Q4/8/6K1 w - - 0 1', 'mate', 'Checkmate in one. Your knight helps.', 'Checkmate. The knight guards your queen.', 'He gets away.'),
    ] },
    { id: 'stalemate', name: 'Stalemate, the trap', fen: 'k7/8/1Q6/8/8/8/8/7K', steps: [
      show('k7/8/8/1Q6/8/8/8/7K w - - 0 1', 'Careful. Now he is not in check, but he has no move. That is a draw, not a win.', ['b5b6'], { bad: ['a7', 'b7', 'b8'] }),
      pick('k7/2Q5/8/8/8/8/8/7K b - - 0 1', 'Black to move. What is this?', ['Checkmate', 'Stalemate'], 1, 'No check, and no move. A draw.', { bad: ['a7', 'b7', 'b8'] }),
      move('k7/2Q5/2K5/8/8/8/8/8 w - - 0 1', 'mate', 'You are winning. Finish him, and do not let him off.', 'Checkmate.', 'Not that one. He has to be in check at the end.'),
    ], prove: [
      pick('7k/5Q2/8/8/8/8/8/K7 b - - 0 1', 'Black to move. What is this?', ['Checkmate', 'Stalemate'], 1, 'Nobody attacks the king, and he cannot move.'),
      pick('7k/6Q1/5K2/8/8/8/8/8 b - - 0 1', 'Black to move. What is this?', ['Checkmate', 'Stalemate'], 0, 'He is in check, and your king guards the queen.'),
      move('7k/8/6K1/8/8/8/8/R7 w - - 0 1', 'mate', 'Finish him.', 'Checkmate.', 'Not that one. Give check on the last row.'),
    ] },
    { id: 'castle', name: 'Castling', fen: '4k3/8/8/8/8/8/5PPP/4K2R', steps: [
      show('4k3/8/8/8/8/8/5PPP/4K2R w K - 0 1', 'One move, two pieces. The king goes two squares, and the rook jumps over him.', ['e1g1']),
      move('4k3/8/8/8/8/8/5PPP/4K2R w K - 0 1', ['e1g1'], 'Now you castle. Move the king two squares toward the rook.', 'Your king is tucked away and your rook is out.', 'Move the king two squares to the right.'),
      move('4k3/8/8/8/8/8/PPP5/R3K3 w Q - 0 1', ['e1c1'], 'You can do it on the other side too.', 'Castled on the long side.', 'Move the king two squares to the left.'),
      pick('4kr2/8/8/8/8/8/6PP/4K2R w K - 0 1', 'Can you castle here?', ['Yes', 'No'], 1, 'No. The king cannot pass through a square they hit.', { arrow: ['f8', 'f1'] }),
    ], prove: [
      pick('4k3/8/8/8/1b6/8/5PPP/4K2R w K - 0 1', 'Can you castle here?', ['Yes', 'No'], 1, 'No. You cannot castle out of check.', { arrow: ['b4', 'e1'] }),
      pick('4k3/8/8/8/8/8/5PPP/4KB1R w K - 0 1', 'Can you castle right now?', ['Yes', 'No'], 1, 'Not yet. The bishop is in the way.'),
      move('r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 6 5', ['e1g1'], 'Castle.', 'King safe, rook out.', 'Move the king two squares to the right.'),
    ] },
    { id: 'passing', name: 'Taking in passing', fen: '4k3/8/8/3pP3/8/8/8/4K3', steps: [
      show('4k3/3p4/8/4P3/8/8/8/4K3 b - - 0 1', 'He jumps two squares to get past your pawn. You can take him anyway, as if he went one.', ['d7d5', 'e5d6']),
      move('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2', ['e5d6'], 'He just jumped to d5. Take him in passing.', 'You land behind him, and he is gone.', 'Go corner to corner, to the square he skipped.'),
      pick('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2', 'You make another move first. Can you still do it next turn?', ['Yes', 'No'], 1, 'No. Right away, or never.'),
    ], prove: [
      move('4k3/8/8/5Pp1/8/8/8/4K3 w - g6 0 2', ['f5g6'], 'He just jumped to g5. Take him.', 'Taken in passing.', 'Land on the square he skipped.'),
      move('4k3/8/8/PpP5/8/8/8/4K3 w - b6 0 2', ['a5b6', 'c5b6'], 'He just jumped to b5. Take him.', 'Either pawn can do it.', 'Land on the square he skipped.'),
      pick('4k3/8/3p4/4P3/8/8/8/4K3 w - - 0 2', 'He went one square, to d6. Is this taking in passing?', ['Yes', 'No'], 1, 'No. That is a normal capture. It only counts when he jumps two.'),
    ] },
  ] },
  { name: 'Tricks that win pieces', lessons: [
    { id: 'fork', name: 'The fork', fen: 'r3k3/2N5/8/8/8/8/8/4K3', steps: [
      show('r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1', 'One piece hits two things at once. He can only save one.', ['d5c7', 'e8d7', 'c7a8']),
      line('r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1', ['d5c7', 'e8d7', 'c7a8'], 'You do it. Hit the king and the rook together.', 'A whole rook.'),
      move('6k1/5ppp/8/2n1n3/8/8/3P1PPP/6K1 w - - 0 1', ['d2d4'], 'A pawn can fork too. Hit both knights.', 'He can only save one.', 'That does not hit both.'),
      line('6k1/5pp1/7p/r7/8/8/5PPP/3Q2K1 w - - 0 1', ['d1d8', 'g8h7', 'd8a5'], 'Use the queen. Check the king and hit the rook.', 'Check first, then the rook.'),
    ], prove: [
      move('q3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', ['b5c7'], 'Find the fork.', 'King and queen at once.', 'Look for one square that hits both.'),
      move('6k1/5ppp/8/8/2r1r3/7P/3P1PPK/8 w - - 0 1', ['d2d3'], 'Find the fork.', 'Two rooks, one pawn.', 'Look for one move that hits both.'),
      move('2r3k1/5ppp/8/3N4/8/8/5PPP/6K1 w - - 0 1', ['d5e7'], 'Find the fork.', 'Check, and the rook is next.', 'Look for a check that also hits the rook.'),
    ] },
    { id: 'pin', name: 'The pin', fen: '4k3/8/2n5/1B6/8/8/8/4K3', steps: [
      show('4k3/8/2n5/8/8/8/4B3/4K3 w - - 0 1', 'The knight is stuck now. If it moves, your bishop hits the king.', ['e2b5'], { arrow: ['b5', 'e8'] }),
      tap('4k3/8/2n5/1B6/8/8/8/4K3 b - - 0 1', ['c6'], 'Tap the black piece that cannot move.', 'It is pinned to the king.', 'Follow the bishop to the king. What is in between?'),
      move('4k3/1p6/2n5/1B6/3P4/8/5PPP/6K1 w - - 0 1', ['d4d5'], 'It cannot run. Hit it again with a pawn.', 'It is stuck, so you win it.', 'Use the pawn. The knight cannot move away.'),
      line('4k3/4q3/8/8/8/8/5PPP/3R1K2 w - - 0 1', ['d1e1', 'e7e1', 'f1e1'], 'Pin the queen to the king with your rook.', 'A queen for a rook.'),
    ], prove: [
      tap('4k3/4r3/8/6n1/8/8/4R3/4K3 b - - 0 1', ['e7'], 'Which black piece is pinned? Tap it.', 'It cannot leave the line, or your rook hits the king.', 'That one can move.'),
      move('6k1/6pp/8/3r4/8/8/4BPPP/6K1 w - - 0 1', ['e2c4'], 'Pin the rook to the king.', 'The rook cannot get off that line.', 'Put your bishop on the line with the rook and the king.'),
      move('4k3/8/8/4n3/8/8/3P1PPP/4R1K1 w - - 0 1', ['f2f4', 'd2d4', 'e1e5'], 'The knight is pinned. Win it.', 'It could not run.', 'Attack it or take it.'),
    ] },
    { id: 'skewer', name: 'The skewer', fen: '3k3q/8/8/8/8/8/R7/6K1', steps: [
      show('3k3q/8/8/8/8/8/R7/6K1 w - - 0 1', 'A pin backwards. The king has to move, and you take what was behind him.', ['a2a8', 'd8d7', 'a8h8']),
      line('3k3q/8/8/8/8/8/R7/6K1 w - - 0 1', ['a2a8', 'd8d7', 'a8h8'], 'You do it.', 'He had to move. The queen was behind him.'),
      line('7r/8/8/4k3/8/8/8/2B3K1 w - - 0 1', ['c1b2', 'e5e6', 'b2h8'], 'Now with the bishop. Find the long line.', 'A free rook.'),
    ], prove: [
      move('8/8/8/r2k4/8/8/8/6KR w - - 0 1', ['h1h5'], 'Skewer the king and the rook.', 'He moves, you take the rook.', 'Give check along the line they share.'),
      move('q7/8/8/3k4/8/8/8/4KB2 w - - 0 1', ['f1g2'], 'Skewer the king and the queen.', 'He moves, you take the queen.', 'Find the long line through both.'),
      move('4q3/8/8/4k3/8/8/8/R5K1 w - - 0 1', ['a1e1'], 'Skewer the king and the queen.', 'He moves, you take the queen.', 'Give check along the line they share.'),
    ] },
    { id: 'discover', name: 'The surprise attack', fen: '4k3/8/1q6/4N3/8/8/5PPP/4R1K1', steps: [
      show('4k3/8/1q6/4N3/8/8/5PPP/4R1K1 w - - 0 1', 'The knight steps away and the rook behind it gives check. The knight gets a free hit.', ['e5c4', 'e8f8', 'c4b6'], { arrow: ['e1', 'e8'] }),
      line('4k3/8/1q6/4N3/8/8/5PPP/4R1K1 w - - 0 1', ['e5c4', 'e8f8', 'c4b6'], 'You do it. Uncover the check and hit the queen.', 'A free queen.'),
      line('4k3/8/8/4B3/8/8/3q1PPP/4R1K1 w - - 0 1', ['e5c3', 'e8f8', 'c3d2'], 'Same idea with the bishop. Move it so it hits the queen.', 'A free queen.'),
    ], prove: [
      move('4k3/8/8/r3N3/8/8/5PPP/4R1K1 w - - 0 1', ['e5c4', 'e5c6'], 'Uncover the check and hit the rook.', 'He must fix the check. Then the rook is yours.', 'The knight should land where it hits the rook.'),
      move('3k4/8/8/2q5/3N4/8/5PPP/3R2K1 w - - 0 1', ['d4b3', 'd4e6'], 'Uncover the check and hit the queen.', 'He must fix the check. Then the queen is yours.', 'The knight should land where it hits the queen.'),
      tap('4k3/8/8/4N3/8/8/8/4R1K1 w - - 0 1', ['e1'], 'If the knight moves, who gives check? Tap it.', 'The rook was waiting behind it.', 'Look behind the knight.'),
    ] },
  ] },
  { name: 'Finish the game', lessons: [
    { id: 'backrank', name: 'Mate on the back row', fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1', steps: [
      show('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', 'His own pawns lock him in. A rook on the last row ends it.', ['d1d8']),
      move('2r3k1/5ppp/8/8/8/8/2Q2PPP/2R3K1 w - - 0 1', 'mate', 'Checkmate in one.', 'Checkmate.', 'He still has a way out.'),
      show('3r2k1/5ppp/8/8/8/8/P4PPP/6K1 b - - 0 1', 'It can happen to you too.', ['d8d1']),
      move('3r2k1/5ppp/8/8/8/8/P4PPP/6K1 w - - 0 1', 'safe', 'He is about to do it to you. Give your king some air.', 'Now your king has a way out.', 'Move a pawn in front of your king.'),
    ], prove: [
      move('1k6/ppp5/8/8/8/8/5PPP/4R1K1 w - - 0 1', 'mate', 'Checkmate in one.', 'Checkmate.', 'He gets away.'),
      line('3r2k1/5ppp/8/8/8/8/3Q1PPP/3R2K1 w - - 0 1', ['d2d8'], 'Checkmate in one.', 'Checkmate.'),
      line('2r3k1/5ppp/8/8/8/2R5/2R2PPP/6K1 w - - 0 1', ['c3c8'], 'Two rooks on one line. Finish it.', 'Checkmate.'),
    ] },
    { id: 'ladder', name: 'Two rooks walk him down', fen: '8/8/8/3k4/R7/1R6/8/6K1', steps: [
      show('8/8/3k4/8/R7/1R6/8/6K1 w - - 0 1', 'One rook holds a row. The other takes the next row, with check. Then they trade places.', ['b3b5', 'd6c6', 'b5h5', 'c6d6', 'a4a6']),
      line('3k4/R7/1R6/8/8/8/8/6K1 w - - 0 1', ['b6b8'], 'Last step. Finish him.', 'Checkmate.'),
      line('8/3k4/R7/1R6/8/8/8/6K1 w - - 0 1', ['b5b7', 'd7d8', 'a6a8'], 'Two steps. Check him down, then finish.', 'Checkmate.'),
      win('8/8/8/3k4/8/8/R7/1R4K1 w - - 0 1', 20, 'Now all of it. Take the rows away one at a time. If he comes at a rook, slide it far to the side.', 'Checkmate. You can do that every time.'),
    ], prove: [
      line('4k3/7R/R7/8/8/8/8/6K1 w - - 0 1', ['a6a8'], 'Finish him.', 'Checkmate.'),
      line('8/5k2/R7/1R6/8/8/8/6K1 w - - 0 1', ['b5b7', 'f7g8', 'a6a8'], 'Two steps.', 'Checkmate.'),
    ] },
    { id: 'helper', name: 'Queen and a helper', fen: '5rk1/5ppp/8/6N1/8/3Q4/8/6K1', steps: [
      show('5rk1/5ppp/8/6N1/8/3Q4/8/6K1 w - - 0 1', 'The queen lands right next to him, and the knight guards her. He cannot take.', ['d3h7'], { arrow: ['g5', 'h7'] }),
      move('6k1/5p1p/5BpQ/8/8/8/8/6K1 w - - 0 1', 'mate', 'Your bishop is the helper. Checkmate in one.', 'Checkmate.', 'He gets away.'),
      move('5rk1/5pp1/8/8/8/3Q4/2B5/6K1 w - - 0 1', 'mate', 'The bishop is far away, but it still helps. Checkmate in one.', 'Checkmate. The bishop guards her from way back.', 'Go in next to the king, where the bishop helps.'),
    ], prove: [
      move('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', 'mate', 'Checkmate in one. The bishop helps.', 'Checkmate.', 'He gets away.'),
      move('6k1/8/6KQ/8/8/8/8/8 w - - 0 1', 'mate', 'Checkmate in one. Your king helps.', 'Checkmate.', 'He gets away.'),
      move('5rk1/5p1p/6pB/8/8/2Q5/8/6K1 w - - 0 1', 'mate', 'Checkmate in one. The bishop helps.', 'Checkmate.', 'He gets away.'),
    ] },
    { id: 'kq', name: 'King and queen win', fen: '4k3/7Q/8/3K4/8/8/8/8', steps: [
      show('4k3/7Q/3K4/8/8/8/8/8 w - - 0 1', 'Pin him to the edge with the queen, then bring your king to help.', ['h7e7']),
      move('3k4/7Q/3K4/8/8/8/8/8 w - - 0 1', 'mate', 'Finish him.', 'Checkmate.', 'Not yet. He gets away, or it is a draw.'),
      win('4k3/7Q/8/8/3K4/8/8/8 w - - 0 1', 15, 'He is stuck on the last row. Leave the queen there and walk your king up. Then finish.', 'Checkmate.'),
      win('8/8/8/3k4/8/8/1Q6/1K6 w - - 0 1', 35, 'The whole thing. Keep your queen a knight hop away from him, and he runs out of room.', 'Checkmate. That is the most useful ending there is.'),
    ], prove: [
      move('7k/1Q6/5K2/8/8/8/8/8 w - - 0 1', 'mate', 'Checkmate in one.', 'Checkmate.', 'Not that one.'),
      win('k7/3Q4/8/2K5/8/8/8/8 w - - 0 1', 10, 'Finish this one.', 'Checkmate.'),
    ] },
    { id: 'kr', name: 'King and rook win', fen: '3k4/8/3K4/8/8/8/8/7R', steps: [
      show('3k4/8/3K4/8/8/8/8/7R w - - 0 1', 'Stand your king face to face with his. Then the rook gives check on the last row.', ['h1h8']),
      move('k7/8/1K6/8/8/8/8/3R4 w - - 0 1', 'mate', 'Finish him.', 'Checkmate.', 'He gets away.'),
      line('4k3/7R/3K4/8/8/8/8/8 w - - 0 1', ['h7a7', 'e8d8', 'a7a8'], 'Not face to face yet. Slide the rook along its row and wait for him to step in front of you.', 'Checkmate.'),
      win('4k3/7R/8/3K4/8/8/8/8 w - - 0 1', 30, 'Now you. Keep the rook on that row, walk your king up, and wait for face to face.', 'Checkmate. That one is hard.'),
    ], prove: [
      move('7k/8/6K1/8/8/8/8/2R5 w - - 0 1', 'mate', 'Checkmate in one.', 'Checkmate.', 'He gets away.'),
      move('8/8/8/8/8/2K5/7R/2k5 w - - 0 1', 'mate', 'Checkmate in one.', 'Checkmate.', 'He gets away.'),
    ] },
  ] },
  { name: 'Start a game right', lessons: [
    { id: 'opening', name: 'Your first moves', fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1', steps: [
      line(START, ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'e1g1'], 'Four good first moves. Do each one.', 'Pawn in the middle, two pieces out, king safe. That is a good start.', { says: ['Put a pawn in the middle.', 'Bring a knight out. It hits his pawn.', 'Bring the bishop out.', 'Now castle.'] }),
      tap('r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 0 5', ['b1', 'c1'], 'One knight and one bishop have not come out yet. Tap them.', 'Get those out before you attack.', 'Look at your back row.'),
      move('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', ['g1f3', 'b1c3', 'f1c4', 'f1b5', 'd2d4'], 'Make a good second move.', 'A piece out, or more of the middle.', 'Bring a knight or a bishop out.'),
    ], prove: [
      move('rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2', ['b8c6', 'g8f6', 'd7d6'], 'You are Black. He hits your pawn. Guard it with a piece.', 'Guarded, and a piece is out.', 'Your pawn on e5 still falls.', { side: 'b' }),
      move('r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 1 5', ['e1g1'], 'Make your king safe.', 'Castled.', 'Move the king two squares to the right.'),
      line(START, ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4'], 'Do it from memory: pawn, knight, bishop.', 'That is it.', { quiet: true }),
    ] },
    { id: 'fourmove', name: 'Stop the four-move mate', fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR', steps: [
      show('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'This one beats a lot of new players. Watch the f7 pawn.', ['f1c4', 'b8c6', 'd1h5', 'g8f6', 'h5f7'], { side: 'b' }),
      tap('r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', ['f7'], 'You are Black. Which pawn are the queen and bishop both aimed at?', 'Only your king guards it.', 'Follow the bishop, then follow the queen.', { side: 'b' }),
      move('r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', ['g7g6', 'd8e7', 'd8f6', 'g8h6'], 'Stop it.', 'Stopped. The queen came out too early.', 'Block her with a pawn, or guard f7 with a piece.', { side: 'b' }),
      move('r1bqkbnr/pppp1p1p/2n3p1/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR b KQkq - 1 4', ['g8f6', 'd8f6', 'd8e7', 'f7f5', 'g8h6'], 'He goes back and aims at f7 again. Stop it again.', 'His queen came out too early. You are doing fine.', 'Block the line to f7, or guard it.', { side: 'b' }),
    ], prove: [
      move('rnbqkbnr/pppp1ppp/8/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 1 2', ['b8c6', 'd7d6', 'd8e7', 'd8f6'], 'You are Black. She hits your e5 pawn. Guard it.', 'Guarded.', 'Guard the e5 pawn.', { side: 'b' }),
      move('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', 'mate', 'Now you are White, and he forgot. Finish it.', 'Checkmate. Never let it happen to you.', 'Look at f7.'),
    ] },
    { id: 'look', name: 'Look before every move', fen: '6k1/5ppp/8/3q4/8/2N5/5PPP/6K1', steps: [
      show('6k1/5ppp/8/3q4/8/2N5/5PPP/6K1 w - - 0 1', 'Before every move, look for three things: checks, things to take, and what he wants to do.', ['c3d5']),
      move('6k1/5ppp/8/8/8/1b6/5PPP/2R3K1 w - - 0 1', 'mate', 'Look at your checks first.', 'Checkmate was sitting there.', 'There is something better. Try every check.'),
      move('6k1/5ppp/4b3/8/2r5/3B4/5PPP/6K1 w - - 0 1', ['d3c4'], 'No good check. What can you take?', 'You get a rook.', 'Look at what your bishop hits.'),
      move('3r2k1/5ppp/8/8/8/8/P4PPP/1N4K1 w - - 0 1', 'safe', 'Nothing to take. What does he want to do? Stop it.', 'You saw it. The back row is covered.', 'Look at his rook. Where does it want to go?'),
    ], prove: [
      move('6k1/q4ppp/8/8/8/4B3/5PPP/3R2K1 w - - 0 1', 'mate', 'Your move. Look first.', 'Checkmate beats taking the queen.', 'Good, but there is something even better. Try the checks.'),
      move('r5k1/5ppp/8/3n4/8/8/5PPP/3RR1K1 w - - 0 1', ['d1d5'], 'Your move. Look first.', 'A free knight.', 'Look for a piece nobody guards.'),
      move('6k1/5ppp/8/8/4n3/8/5PPP/R5K1 w - - 0 1', 'mate', 'Your move. Look first.', 'Checkmate.', 'Try every check.'),
    ] },
  ] },
];
export const ALL = UNITS.flatMap((u) => u.lessons);
