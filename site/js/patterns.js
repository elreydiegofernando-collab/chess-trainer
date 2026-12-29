// The patterns to know, and the reason behind a puzzle's answer.
//   look  what gives it away on the board
//   why   why it works
//   care  when it goes wrong
// The keys are the Lichess theme names, because the drill puzzles are tagged with them.
import { Chess } from '../vendor/chess.js';

const P = (name, group, look, why, care) => ({ name, group, look, why, care });
export const GROUPS = ['Win a piece', 'Checkmate', 'Clever moves', 'Attack the king', 'Endings'];
export const PATTERNS = {
  hangingPiece: P('Free piece', GROUPS[0], 'After every move he makes, ask what it stopped guarding.', 'Nobody guards it, so you take it and lose nothing.', 'Count the guards first. A piece can be guarded from far away by a bishop, rook or queen.'),
  fork: P('Fork', GROUPS[0], 'Two of his pieces that one of yours could hit from the same square. Knights and queens do it most.', 'He gets one move, and you made two threats.', 'Make sure he cannot take the forking piece, or answer with a check.'),
  pin: P('Pin', GROUPS[0], 'Two of his pieces on one line, with the more valuable one behind.', 'The front piece cannot move without losing the one behind it, so it cannot run or do its job.', 'A piece pinned to a queen can still legally move. Only a pin to the king freezes it completely.'),
  skewer: P('Skewer', GROUPS[0], 'His king or queen on an open line, with something behind.', 'The big piece has to step away, and you take what was hiding behind it.', 'Check that he cannot step away with a check or guard the back piece as he goes.'),
  discoveredAttack: P('Discovered attack', GROUPS[0], 'Your own piece standing between your rook, bishop or queen and his king or queen.', 'One move, two attacks: the piece that moves, and the one it uncovers.', 'Move the front piece somewhere that hurts. A random square wastes the shot.'),
  doubleCheck: P('Double check', GROUPS[0], 'A discovered check where the piece that moves can give check too.', 'He cannot block two checks or take two pieces, so the king has to move.', 'It only wins if you know where the king goes next. Look one move further.'),
  capturingDefender: P('Remove the guard', GROUPS[0], 'A piece you want, held by just one guard.', 'Take the guard, and the thing it was guarding falls.', 'Count it all: what you give for the guard, and what you win after.'),
  trappedPiece: P('Trapped piece', GROUPS[0], 'A piece deep on your side with few squares left. Often a bishop, a queen or a rook.', 'It has nowhere safe to go, so a pawn or a small piece can win it.', 'Close every exit before you attack it. If you attack first, it leaves.'),

  mateIn1: P('Mate in one', GROUPS[1], 'Every check you have, every move. His king with few squares is the sign.', 'Check, no square to run to, no block, no capture. The game is over.', 'Before you play it, check all three ways out: run, block, take.'),
  mateIn2: P('Mate in two', GROUPS[1], 'A check that leaves him one legal reply.', 'If he has only one move, you know where he will be, so you can plan the next one.', 'Look at every reply he has, not just the one you hope for.'),
  mateIn3: P('Mate in three', GROUPS[1], 'His king in the open, or locked in, with your queen and a helper close by.', 'Each check takes squares away from him until none are left.', 'Do not chase him with checks that let him out. Take the escape squares.'),
  mateIn4: P('Mate in four or more', GROUPS[1], 'A king that can never get back behind his pawns.', 'Every move is forced, so a long line is easier to see than it looks.', 'See it to the end before you give up material.'),
  backRankMate: P('Back row mate', GROUPS[1], 'His king behind three unmoved pawns, and his rooks away from the back row.', 'His own pawns are the walls.', 'It works on you too. Give your king one escape square when things are quiet.'),
  smotheredMate: P('Smothered mate', GROUPS[1], 'His king in the corner with his own pieces all around, and your knight near f7.', 'The knight jumps in, and his own pieces block every way out.', 'If one square is open, it is only a check.'),
  anastasiaMate: P('Knight and rook on the side', GROUPS[1], 'Your knight on e7 and his king near the h-file.', 'The knight takes g8 and g6 away, and the rook or queen checks down the open side.', 'His h-pawn has to be gone. Often you give your queen for it.'),
  arabianMate: P('Knight and rook in the corner', GROUPS[1], 'His king in the corner, your knight on f6, and a rook on the seventh row.', 'The knight guards the rook and covers the last escape square.', 'Without the knight, he just takes the rook.'),
  bodenMate: P('Crossing bishops', GROUPS[1], 'He castled long, and your two bishops aim at his king from both sides.', 'The bishops make an X, and his own pieces fill the last squares.', 'You usually give something to open the c-pawn. Be sure both lines are clear.'),
  hookMate: P('Hook mate', GROUPS[1], 'A rook, a knight and a pawn working together next to his king.', 'The pawn guards the knight, the knight guards the rook. He can take none of them.', 'Every piece in the chain has to be guarded.'),
  doubleBishopMate: P('Two bishops mate', GROUPS[1], 'Two long open lines side by side, both aimed at his king.', 'Two bishops together cover two lines, so he cannot step off.', 'Watch for a pawn or a piece that can block.'),
  dovetailMate: P('Queen next to the king', GROUPS[1], 'Your guarded queen can land on a corner next to his king, and his own men stand behind him.', 'The queen covers every square but two, and his own pieces fill those.', 'The queen has to be guarded, or he takes her.'),

  deflection: P('Pull a guard away', GROUPS[2], 'One piece of his doing an important job, like guarding a back row or a queen.', 'Give him something he has to take, and the job is left undone.', 'Make sure he really has to take it. If he can ignore it, you just lost a piece.'),
  attraction: P('Pull a piece in', GROUPS[2], 'His king or queen one step away from a square where you could fork, pin or mate it.', 'You give a piece to drag him onto the bad square.', 'See the next move first. The gift only works if the follow-up is there.'),
  intermezzo: P('In-between move', GROUPS[2], 'You are about to take back. Stop. Is there a check or a bigger threat first?', 'He has to answer the bigger threat, and your capture is still there after.', 'If he can answer and save the first piece in one move, just take back.'),
  sacrifice: P('Give to get more', GROUPS[2], 'His king has few guards, and you have more pieces near him than he does.', 'A piece is worth less than an open king when your other pieces are ready.', 'Count your attackers. Under three, it usually fails.'),
  quietMove: P('Quiet move', GROUPS[2], 'No check works yet, but one calm move would leave him with no answer.', 'It takes away the last escape square, or makes a threat he cannot stop.', 'He gets a free move. Make sure he has no check or capture that changes it.'),
  clearance: P('Clear the way', GROUPS[2], 'A great square or line, with your own piece in the way.', 'You move your own piece out with a threat, so you lose no time.', 'The piece that leaves should make a threat, or he uses the time.'),
  interference: P('Cut the line', GROUPS[2], 'His far away rook, bishop or queen is guarding something along a line.', 'Drop a piece in the middle of the line, and the guard cannot see any more.', 'He may just take your blocker with something else. Check that first.'),
  xRayAttack: P('Attack through a piece', GROUPS[2], 'Your rook, queen or bishop behind another piece on the same line.', 'When the front piece goes, yours is already there.', 'Count the order of captures on the square, one by one.'),
  defensiveMove: P('The saving move', GROUPS[2], 'You are in trouble. Ask what he wants to do next, and stop exactly that.', 'One good defense often leaves him with nothing.', 'Do not just run. Look for a block, a trade, or a counter threat.'),
  zugzwang: P('He has to move', GROUPS[2], 'Few pieces left, and every move he has makes things worse.', 'You cannot pass in chess. If he could stay put he would be fine, but he has to move.', 'Keep a spare pawn move so you are not the one who runs out.'),

  attackingF2F7: P('Hit f7', GROUPS[3], 'Early in the game, f7 has only the king to guard it. Bishop on c4 and knight on g5 both aim there.', 'The king has to take, or lose a rook, and then he is out in the open.', 'Two attackers is the least you need. With one, you lose the piece.'),
  kingsideAttack: P('Attack a castled king', GROUPS[3], 'Your pieces point at his king, and his own pieces are on the other side.', 'He has castled, so he cannot run far. More attackers than defenders wins.', 'Bring one more piece before you give anything up.'),
  exposedKing: P('King in the open', GROUPS[3], 'No pawns in front of his king.', 'Every check costs him a move, and one of the checks will also hit something.', 'Check with a purpose. Pushing him to safety helps him.'),

  advancedPawn: P('Pawn near the end', GROUPS[4], 'A pawn on the sixth or seventh row.', 'Stopping it ties up a big piece, so other threats land.', 'Guard the queening square before you push.'),
  promotion: P('Make a queen', GROUPS[4], 'A pawn one step away, with something blocking or guarding the square.', 'A new queen is worth more than almost anything you give for it.', 'Sometimes a knight is better, when it gives check.'),
  pawnEndgame: P('Kings and pawns', GROUPS[4], 'Only kings and pawns are left. Who gets there first?', 'One move decides it, so count squares, not pieces.', 'Count both sides to the end. Off by one loses.'),
  rookEndgame: P('Rook endings', GROUPS[4], 'Rooks and pawns. Look for the passed pawn and for cut off kings.', 'An active rook is worth about a pawn. A stuck one loses.', 'Do not trade rooks until you have checked the pawn ending.'),
  bishopEndgame: P('Bishop endings', GROUPS[4], 'What color are the bishops, and what color are the pawns on?', 'A bishop only fights for half the board.', 'With bishops on different colors, one extra pawn is often still a draw.'),
  knightEndgame: P('Knight endings', GROUPS[4], 'Passed pawns near the edge, and kings that can walk in.', 'Knights are slow. A pawn far from one is hard to stop.', 'Watch for knight checks that win the pawn.'),
  queenEndgame: P('Queen endings', GROUPS[4], 'Whose king is safer? Whose pawn is further?', 'The furthest pawn matters more than the number of pawns.', 'Watch for endless checks, and for stalemate.'),
};

const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const COUNT = { 1: 'a pawn', 2: 'two pawns', 3: 'a piece', 4: 'a piece and a pawn', 5: 'a rook', 6: 'two pieces', 7: 'seven points', 8: 'a rook and a piece', 9: 'a queen' };
const other = (c) => (c === 'w' ? 'b' : 'w');
const load = (fen) => new Chess(fen, { skipValidation: true });
const step = (c, u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
const men = (c, color) => c.board().flat().filter((p) => p && p.color === color);
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const material = (c, color) => men(c, color).reduce((n, p) => n + (p.type === 'k' ? 0 : VALUE[p.type]), 0);

// What the piece on this square really threatens: bigger than itself, or with no guard.
export function threats(chess, sq) {
  const me = chess.get(sq); if (!me) return [];
  return men(chess, other(me.color)).filter((p) => chess.attackers(p.square, me.color).includes(sq) && (VALUE[p.type] > VALUE[me.type] || (p.type !== 'p' && !chess.attackers(p.square, p.color).length)));
}

// A puzzle, read from one line of data/puzzles.txt.
export function parse(line) { const [id, r, tags, fen, moves] = line.split('|'); return { id, r: Number(r), tags: tags.split(','), fen, moves: moves.split(' ') }; }

// Why the answer works, from the board itself. Every sentence is checked against the position.
// Returns { first, end }: what the first move does, and how it ends.
export function because(pz) {
  const c = load(pz.fen); step(c, pz.moves[0]); const me = c.turn(), him = other(me), before = material(c, me) - material(c, him);
  const m = step(c, pz.moves[1]), hits = threats(c, m.to), names = hits.map((p) => `the ${NAME[p.type]} on ${p.square}`), bits = [];
  if (c.isCheckmate()) return { first: `${m.san} is checkmate. He cannot run, block or take.`, end: '' };
  if (m.captured) { const free = !load(m.before).attackers(m.to, him).length; bits.push(`takes ${free ? 'a free' : 'the'} ${NAME[m.captured]}`); }
  if (m.promotion) bits.push(`makes a new ${NAME[m.promotion]}`);
  const checkers = c.isCheck() ? c.attackers(men(c, him).find((p) => p.type === 'k').square, me) : [];
  if (hits.length >= 2) bits.push(`hits ${list(names)} at once`);
  else if (checkers.length > 1) bits.push('gives check with two pieces at once');
  else if (checkers.length && !checkers.includes(m.to)) { bits.push(`uncovers a check from the ${NAME[c.get(checkers[0]).type]}`); if (hits.length) bits.push(`hits ${names[0]}`); }
  else if (checkers.length) bits.push('gives check'); else if (hits.length) bits.push(`hits ${names[0]}`);
  const loose = c.attackers(m.to, him).length > 0 && VALUE[m.piece] > (m.captured ? VALUE[m.captured] : 0);
  for (const u of pz.moves.slice(2)) step(c, u);
  let end; if (c.isCheckmate()) end = 'It ends in checkmate.'; else {
    const got = material(c, me) - material(c, him) - before;
    end = got > 0 ? `You come out ${COUNT[got] || `${got} points`} ahead.` : got < 0 ? 'You are down material for now, but he cannot stop what comes next.' : c.isDraw() ? 'It saves the draw.' : pz.tags.includes('defensiveMove') ? 'You are out of trouble.' : 'The material is even, but he cannot stop what comes next.';
  }
  if (loose && pz.moves.length > 2 && pz.moves[2].slice(2, 4) === m.to) bits.push('gives it up on purpose');
  return { first: `${m.san} ${bits.length > 2 ? `${list(bits.slice(0, 2))}. It also ${list(bits.slice(2))}` : bits.length ? list(bits) : 'is the move that leaves him no good answer'}.`, end };
}
// The pattern a puzzle teaches: the rarest and most telling one of its tags.
const TELLING = ['smotheredMate', 'anastasiaMate', 'arabianMate', 'bodenMate', 'hookMate', 'doubleBishopMate', 'dovetailMate', 'backRankMate', 'doubleCheck', 'interference', 'clearance', 'zugzwang', 'intermezzo', 'xRayAttack', 'capturingDefender', 'trappedPiece', 'skewer', 'discoveredAttack', 'attraction', 'deflection', 'pin', 'fork', 'hangingPiece', 'attackingF2F7', 'promotion', 'quietMove', 'defensiveMove', 'mateIn1', 'mateIn2', 'mateIn3', 'mateIn4', 'pawnEndgame', 'rookEndgame', 'bishopEndgame', 'knightEndgame', 'queenEndgame', 'exposedKing', 'kingsideAttack', 'sacrifice', 'advancedPawn'];
export const mainPattern = (pz) => TELLING.find((t) => pz.tags.includes(t)) || pz.tags[0];
