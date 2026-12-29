// The road to 2400: every lesson after the basics, in six steps by rating.
// Most lessons teach one pattern with real puzzles (roadset.js, picked by scripts/pick-road.mjs).
// The rest teach a plan or an ending on a position written here.
//   idea   what to look for, why it works, when it goes wrong
//   pz     a real puzzle: watch one, then solve them
//   plan   three moves to choose from: the best, one that also works, and a risky one, each with the reason
//   play   play it out against Stockfish: win it, or hold the draw
// scripts/test-road.mjs checks every position, move and answer; with --engine Stockfish checks every verdict.
import { PATTERNS, parse } from './patterns.js';
import { SET } from './roadset.js';
import { RIVALS, lineup } from './rivals.js';
import { load } from './lessons.js';

// The same position seen from the other side of the board, so an answer cannot be copied.
const swap = (s) => s.replace(/[a-h]/g, (f) => 'hgfedcba'['abcdefgh'.indexOf(f)]);
const down = (s) => s.replace(/[1-8]/g, (r) => String(9 - Number(r)));
const caseOf = (s) => s.replace(/[a-z]/gi, (x) => (x === x.toLowerCase() ? x.toUpperCase() : x.toLowerCase()));
export const mirrorFen = (fen) => { const p = fen.split(' '); p[0] = p[0].split('/').map((r) => [...r].reverse().join('')).join('/'); return p.join(' '); };
export const turnFen = (fen) => { const p = fen.split(' '); p[0] = caseOf(p[0].split('/').reverse().join('/')); p[1] = p[1] === 'w' ? 'b' : 'w'; p[2] = p[2] === '-' ? '-' : [...caseOf(p[2])].sort().join(''); return p.join(' '); };
const over = (s, fen, uci, x) => ({ ...s, fen: fen(s.fen), ...(s.options && { options: s.options.map((o) => ({ ...o, m: uci(o.m) })) }), ...(s.moves && { moves: s.moves.map(uci) }), ...x });
const mirror = (s, x = {}) => over(s, mirrorFen, swap, x);
const turned = (s, x = {}) => over(s, turnFen, down, { side: (s.side || 'w') === 'w' ? 'b' : 'w', ...x });

const idea = (look, why, care) => ({ t: 'idea', say: 'Read this first. It is what your eyes should do in a game.', look, why, care });
const plan = (fen, say, options, x = {}) => ({ t: 'plan', fen, say, options: options.map(([k, m, text, why]) => ({ k, m, text, why })), side: fen.split(' ')[1], ...x });
const show = (fen, say, moves = [], x = {}) => ({ t: 'show', fen, say, moves, side: fen.split(' ')[1], ...x });
const line = (fen, moves, say, ok, x = {}) => ({ t: 'line', fen, moves, say, ok, side: fen.split(' ')[1], ...x });
const pick = (fen, say, options, right, ok, x = {}) => ({ t: 'pick', fen, say, options, right, ok, side: fen.split(' ')[1], ...x });
const game = (fen, goal, limit, say, ok) => ({ t: 'play', fen, goal, limit, say, ok, side: fen.split(' ')[1] });

// A pattern lesson. The puzzles come from the set: watch 1, solve 3 with help, prove 4.
const pattern = (id, name, key, lo, hi, own) => ({ id, name, key, lo, hi, n: 8, idea: own });
// A plan lesson, with puzzles from the set added when a pattern belongs to it.
const lesson = (id, name, steps, prove, more = {}) => ({ id, name, steps, prove, ...more });

// ---------- positions used more than once ----------
const OPEN = '1rb2rk1/pp3ppp/2p1p3/8/8/1P2PN2/P1P2PPP/R4RK1 w - - 0 1';
const CLINE = 'r2q1rk1/pp1bbppp/2n1pn2/3p4/3P4/2NBPN2/PP1B1PPP/R2Q1RK1 w - - 0 11';
const openFile = plan(CLINE, 'One line has no pawns on it. Nobody owns it yet. What do you play?', [
  ['best', 'a1c1', 'Corner rook to the open line', 'In the corner it does nothing. Here it looks all the way down his side, and it goes in as soon as your knight steps off the line.'],
  ['also', 'd1e2', 'Queen up, so the rooks see each other', 'Useful, and a rook comes to the open line next. Just do not let him get there first and stay.'],
  ['risky', 'g2g4', 'Push the pawn in front of your king', 'He gets time to take the open line first, and now your king has a hole in front of him.'],
]);
const SEVENTH = 'r5k1/ppp2ppp/8/4p3/4P3/2P5/PP3PPP/3R2K1 w - - 0 1';
const seventh = plan(SEVENTH, 'You own the open line. Where does the rook do the most damage?', [
  ['best', 'd1d7', 'Go deep, next to his pawns', 'It hits his pawns from the side and keeps his king on the last row. His rook has to stay home and guard.'],
  ['also', 'd1d5', 'Hit the center pawn', 'He has to guard it, and then you can still go deep next move.'],
  ['risky', 'a2a3', 'A small pawn move', 'It does nothing, and it gives him time to put his own rook on the line or bring his king.'],
]);
const OUTPOST = 'r4rk1/pp2bppp/3p4/4p3/4P3/2N5/PPP2PPP/R4RK1 w - - 0 1';
const outpost = plan(OUTPOST, 'Look for a square in his half that no pawn of his can ever hit. What do you play?', [
  ['best', 'c3d5', 'Knight into the hole', 'No pawn can chase it away. It hits the bishop, and it stays there all game.'],
  ['also', 'a1d1', 'Rook behind the weak pawn', 'It leans on his weak pawn. The knight can still jump in next move.'],
  ['risky', 'c3b5', 'Knight to the side, after the pawn', 'He pushes a pawn and the knight has to run. You lost time and the good square.'],
]);
const LONE = '3r2k1/pp3ppp/2n2n2/3p4/8/2N1PN2/PP3PPP/3R2K1 w - - 0 1';
const lone = plan(LONE, 'His center pawn is alone. No other pawn can guard it. What do you do about it?', [
  ['best', 'f3d4', 'Knight right in front of it', 'Stop it first, then win it. The pawn is stuck, and the knight can never be chased by a pawn.'],
  ['also', 'g1f1', 'King toward the middle', 'Fine in an ending, and the pawn is still weak. But stop it first.'],
  ['risky', 'c3d5', 'Take it right now', 'Count. Two hits, three guards. You give a knight for a pawn.'],
]);
const STORM = 'r1bq1rk1/ppp1bppp/2n1pn2/3p4/3P1B2/2NQPN2/PPP2PPP/2KR1B1R w - - 0 8';
const storm = plan(STORM, 'You castled on one side, he castled on the other. What is the plan?', [
  ['best', 'h2h4', 'Run the pawn at his king', 'Your own king is far away, so those pawns are free to go. They open lines for your rooks.'],
  ['also', 'c1b1', 'Tuck your king in', 'Safe and normal. Just remember it is a race, and this uses a move.'],
  ['risky', 'f3e5', 'Trade a pair of knights off', 'Trades help the one being attacked. With fewer pieces the attack runs dry.'],
]);
const RACE = '8/5ppp/4k3/8/P3K3/8/5PPP/8 w - - 0 1';
const MINOR = 'r2q1rk1/pp3ppp/2p2n2/3p4/3P4/2N1P3/PP3PPP/1R1Q1RK1 w - - 0 14';
const minority = plan(MINOR, 'He has more pawns on the queen side: three against your two. What is your plan there?', [
  ['best', 'b2b4', 'Push your two at his three', 'It looks backwards, but when they trade he is left with one weak pawn that nothing guards. That is your target.'],
  ['also', 'd1c2', 'Queen to a good line first', 'A useful move. The pawn push comes next.'],
  ['risky', 'g2g4', 'Attack his king', 'You have no pieces near him, and you open your own king.'],
]);
const GIFT = 'r1bq1rk1/pppn1ppp/2n1p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 8';
const gift = plan(GIFT, 'He castled. His knight has left f6. Your bishop, knight and queen all look at his king. What do you play?', [
  ['best', 'd3h7', 'Give the bishop on h7', 'He takes, the knight checks, and the queen comes to h5. Three attackers, and he has nobody home.'],
  ['also', 'e1g1', 'Castle', 'You are better and safe. But he gets a move to guard his king, and the big chance is gone.'],
  ['risky', 'a2a3', 'Ask the bishop to leave', 'He trades it for your knight, and the attack slows down.'],
]);
const FRENCH = 'rnbqkbnr/ppp2ppp/4p3/3pP3/3P4/8/PPP2PPP/RNBQKBNR b KQkq - 0 3';
const chain = plan(FRENCH, 'You are Black. His two pawns stand in a chain and take your space. Where do you hit it?', [
  ['best', 'c7c5', 'Hit the bottom of the chain', 'The back pawn holds up the front one. Knock out the bottom and the top falls too.'],
  ['also', 'g8e7', 'Bring a knight out', 'A fine piece move. The hit on the chain has to come soon, or you get squeezed.'],
  ['risky', 'f7f6', 'Hit the top of the chain', 'You open your own king before you castled. He checks from h5 and you are in trouble.'],
]);
const IQP = 'r1bq1rk1/pp2bppp/2n1pn2/8/2BP4/2N2N2/PP3PPP/R1BQR1K1 w - - 0 11';
const alone = plan(IQP, 'This time the lone center pawn is yours. It gives you space, and your pieces are free. What now?', [
  ['best', 'a2a3', 'Keep his pieces off b4', 'He wanted b4 to block your pawn from the side. Now your bishop and queen can line up on his king.'],
  ['also', 'd4d5', 'Push the lone pawn', 'It trades the weak pawn off and opens the game for your pieces. Good, but only a small plus.'],
  ['risky', 'c4e6', 'Give the bishop for two pawns', 'He takes back and the attack never comes. Two pawns is not enough here.'],
]);
const FACE = '8/8/4k3/8/4K3/8/4P3/8 w - - 0 1';
const faceOff = plan(FACE, 'The kings stand face to face, and it is your move. What do you play?', [
  ['best', 'e2e3', 'Use the spare pawn move', 'Now it is his turn, so his king has to step aside, and yours walks forward.'],
  ['also', 'e4f4', 'Walk around him', 'Still winning, but you have to know what you are doing. The spare move is easier.'],
  ['risky', 'e4d3', 'Step back', 'He takes the square in front of you, and now he can hold the draw.'],
]);

const TRADE = '3r4/4kpp1/7p/8/8/2N5/PP3PPP/3R2K1 w - - 0 1';
const ahead = plan(TRADE, 'You are ahead: a knight and a pawn more. What do you play?', [
  ['best', 'd1d8', 'Trade the rooks', 'With less on the board your extra knight counts for more, and he has no rook left to make trouble.'],
  ['also', 'd1e1', 'Check, and keep the rooks', 'Still winning, but he keeps his rook, and a rook can always make trouble.'],
  ['risky', 'd1d4', 'Offer the rook with nobody guarding it', 'He just takes it. Now he is the one ahead.'],
]);
const COUNT1 = '3r2k1/3r1ppp/8/3n4/8/8/3R1PPP/1N1R2K1 w - - 0 1';
const count2v2 = plan(COUNT1, 'Your two rooks hit the knight. His two rooks guard it. What do you do?', [
  ['best', 'b1c3', 'Bring your knight to hit it too', 'Two hits against two guards is not enough. Three against two is. Now he has to do something about it.'],
  ['also', 'f2f3', 'Wait, and give your king air', 'Nothing is lost by waiting. But bringing one more piece asks him a question.'],
  ['risky', 'd2d5', 'Take the knight', 'Count it: rook takes, rook takes, rook takes, rook takes. You gave two rooks for a knight and a rook.'],
]);
const count4v2 = plan('r1b3k1/pp3ppp/2p2n2/3p4/4P3/2N2B2/PP3PPP/3R2K1 w - - 0 1', 'You hit the center pawn with a pawn, a knight, a bishop and a rook. He guards it twice. What do you play?', [
  ['best', 'e4d5', 'Take with the pawn', 'The cheapest first. If he takes back, you take back, and you come out ahead.'],
  ['also', 'h2h3', 'Wait', 'He can take your pawn first, but you take back. You just let him choose.'],
  ['risky', 'c3d5', 'Take with the knight', 'His pawn takes a whole knight. Always start with the cheapest piece.'],
]);
const RUSH = 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4';
const rush = plan(RUSH, 'Three pieces are ready. You want to attack f7 right now. What do you play?', [
  ['best', 'c2c3', 'Get ready to push in the middle', 'It supports the center push. Everything you own will come out with a purpose.'],
  ['also', 'e1g1', 'Castle', 'King safe, rook closer. You cannot go wrong with it.'],
  ['risky', 'f3g5', 'Jump at f7 now', 'His queen just takes the knight. You attacked with two pieces while he had all of his.'],
]);
const QUIET = 'r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQ1RK1 w - - 0 7';
const quiet = plan(QUIET, 'Both kings are safe. No checks, nothing to take. He would love to put his bishop on g4. What do you play?', [
  ['best', 'h2h3', 'Stop it', 'One small move. His bishop loses its best square, and your king gets a way out.'],
  ['also', 'b1d2', 'Bring a new piece out', 'When you do not know what to do, move the piece that has done nothing yet.'],
  ['risky', 'f3g5', 'Attack with the knight again', 'One piece alone does nothing. He kicks it back with a pawn, and you lost two moves.'],
]);
const LATE = '6k1/5pp1/7p/r7/P7/8/5PPP/3R2K1 w - - 0 1';
const behind = plan(LATE, 'You have a passed pawn, and his rook stands in front of it. Where does your rook go?', [
  ['best', 'd1a1', 'Behind the pawn', 'Every step the pawn takes gives your rook more room. His rook gets less and less.'],
  ['also', 'd1d4', 'Guard it from the side', 'The pawn is safe, but your rook is stuck babysitting. From behind it can push.'],
  ['risky', 'd1d5', 'Attack his rook', 'He just takes yours. Nothing guards it there.'],
]);
const GUARDQ = 'r1bqkb1r/pppp1p1p/2n2np1/4p3/2B1P3/3P1Q2/PPP2PPP/RNB1K1NR b KQkq - 0 5';
const guardF7 = plan(GUARDQ, 'You are Black. His queen and bishop both look at f7. Your knight stands in her way. What now?', [
  ['best', 'c6d4', 'Knight at the queen', 'It hits her and the pawn on c2. She has to move again, and you gain time.'],
  ['also', 'f8g7', 'Bishop out', 'Safe. It backs up the knight, and you can castle next.'],
  ['risky', 'f6e4', 'Knight takes a pawn', 'That knight was the only thing in her way. She takes f7, and it is checkmate.'],
]);
const H2 = 'r4rk1/ppq2ppp/2pb4/8/3P4/4B3/PPP2PPP/R2Q1RK1 w - - 0 1';
const guardH2 = plan(H2, 'He just put his queen behind his bishop. What does he want? What do you play?', [
  ['best', 'h2h3', 'Step the pawn off the line', 'He wanted to take it with check. Now the line hits nothing.'],
  ['also', 'g2g3', 'Close the line', 'It stops him too. It does leave some holes near your king.'],
  ['risky', 'a2a3', 'Play on the other side', 'He takes the pawn with check. You lose it for nothing, and your king is open.'],
]);
const LUCENA = '1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1', PHILIDOR = '4k3/R7/8/3KP3/8/8/1r6/8 b - - 0 1', BREAK = '7k/ppp5/8/PPP5/8/8/8/7K w - - 0 1', TRI = '2k5/8/p1P5/P2K4/8/8/8/8 w - - 0 1', WRONG = '8/8/5k2/8/7P/6K1/8/3B4 b - - 0 1', OPPB = '8/8/4k3/3bP3/3K4/8/8/2B5 b - - 0 1';
const through = line(BREAK, ['b5b6', 'a7b6', 'c5c6', 'b7c6', 'a5a6'], 'Three against three, and his king is far away. Break through. Start in the middle.', 'Two pawns gone, and nobody can stop the third. It makes a queen.');
const throughC = line(BREAK, ['b5b6', 'c7b6', 'a5a6', 'b7a6', 'c5c6'], 'This time he takes with the other pawn. So you push on the other side.', 'Same idea. The pawn he pulled away left the door open.');

export const BANDS = [
  { name: 'Past 900', from: 900, to: 1000, about: 'Games here are lost, not won. Stop giving things away, and take what he gives you.', lessons: [
    pattern('r-free', 'Free pieces', 'hangingPiece', 500, 850),
    lesson('r-threat', 'What does he want?', [
      idea('The piece he just moved. What does it hit now that it did not hit before?', 'Most games at this level end on one move somebody did not see coming. If you see it, you are fine.', 'Do not stop at one threat. There can be two.'),
      guardF7, guardH2,
    ], [turned(guardH2, { say: 'Now you are Black. Same question: what does he want, and what do you play?' })], { key: 'defensiveMove', lo: 500, hi: 1100, n: 3 }),
    lesson('r-count', 'Count before you take', [
      idea('How many of your men hit the square, and how many of his guard it.', 'If you hit it more times than he guards it, you win what is there. If it is even, you do not.', 'Count what you lose too. The cheapest piece takes first.'),
      count2v2, count4v2,
    ], [mirror(count2v2, { say: 'Two hits, two guards. What do you do?' }), turned(count4v2, { say: 'You are Black. You hit the center pawn four times, he guards it twice. What do you play?' })], { key: 'hangingPiece', lo: 750, hi: 1000, n: 2 }),
    pattern('r-mate1', 'Mate in one, every time', 'mateIn1', 450, 850),
    pattern('r-fork', 'Forks', 'fork', 500, 900),
    pattern('r-back', 'The back row', 'backRankMate', 500, 950),
    lesson('r-ahead', 'Ahead? Trade pieces', [
      idea('You are up a piece or more. Look for even trades.', 'Ten against seven is a small edge. Three against nothing is a win.', 'Trade pieces, not pawns. You need a pawn to make a queen.'),
      ahead, game('8/4kpp1/7p/8/8/2N5/PP3PPP/6K1 w - - 0 1', 'win', 45, 'Now win it. King to the middle, pawns forward together, and keep the knight guarded.', 'That is how an extra piece wins a game.'),
    ], [mirror(ahead, { say: 'You are ahead again. What do you play?' }), turned(ahead, { say: 'You are Black this time, and ahead. What do you play?' })]),
    pattern('r-pin', 'Pins', 'pin', 600, 1000),
    pattern('r-skewer', 'Skewers', 'skewer', 600, 1000),
    pattern('r-fast', 'Fast games: the last look', 'mateIn1', 400, 620, ['Before you let go of the piece, look one second: can he take it? Can he check me?', 'In a 10-minute game nobody has time to think about everything. One safe look every move beats one deep think.', 'Play the first moves quickly, spend your time in the middle, and keep two minutes for the end.']),
  ] },
  { name: '900 to 1200', from: 1000, to: 1200, about: 'You stop losing pieces, so now you need ways to win them.', lessons: [
    pattern('r-disc', 'The surprise attack', 'discoveredAttack', 850, 1250),
    lesson('r-out', 'Pieces out before you attack', [
      idea('Which of my pieces has done nothing yet?', 'An attack needs more men than he has guards. Two pieces against his whole team fails.', 'Getting ready is not the same as waiting. Every move should aim somewhere.'),
      rush, quiet,
    ], [turned(quiet, { say: 'You are Black. All quiet. He would love to pin your knight with his bishop. What do you play?' })], { key: 'attackingF2F7', lo: 800, hi: 1250, n: 2 }),
    pattern('r-guard', 'Remove the guard', 'capturingDefender', 900, 1300),
    pattern('r-mate2', 'Mate in two', 'mateIn2', 800, 1250),
    lesson('r-open', 'Own the open line', [
      idea('A line with no pawns on it, top to bottom.', 'Rooks are the strongest pieces after the queen, and they do nothing behind their own pawns.', 'Take the line first. If he has it, put your rook against his and offer a trade.'),
      openFile, line(OPEN, ['f1d1', 'b7b6', 'd1d6', 'c8b7', 'a1d1'], 'Play it: take the line, go in deep, and put the second rook behind the first.', 'Two rooks on one line. He cannot push you off it.'),
    ], [mirror(openFile, { say: 'Different board, same question. What do you play?', }), turned(openFile, { say: 'You are Black. One line is open. What do you play?' })]),
    pattern('r-trap', 'Trap a piece', 'trappedPiece', 900, 1300),
    pattern('r-f7', 'Hit f7', 'attackingF2F7', 800, 1300),
    lesson('r-square', 'Can you catch the pawn?', [
      idea('Draw a square from the pawn to the last row. If your king can step into it, you catch the pawn.', 'You do not have to count every move. One look at the square tells you.', 'Whose move is it? One step decides it.'),
      pick('8/8/8/P3k3/8/8/8/7K b - - 0 1', 'You are Black, and it is your move. Can your king catch the pawn?', ['Yes', 'No'], 0, 'Yes. The square goes from a5 to d8, and your king steps right into it.', { after: ['e5d6'] }),
      pick('8/8/8/P4k2/8/8/8/7K b - - 0 1', 'One step further away. Your move. Can you catch it now?', ['Yes', 'No'], 1, 'No. Your king cannot step into the square, so the pawn gets there first.'),
      game('8/8/8/P3k3/8/8/8/7K b - - 0 1', 'draw', 12, 'Catch it.', 'Caught. Now nobody can win.'),
    ], [
      pick('8/8/8/3k4/7P/8/8/K7 b - - 0 1', 'Your move. Can you catch it?', ['Yes', 'No'], 0, 'Yes. The square goes from h4 to d8, and you are already in it.', { after: ['d5e6'] }),
      pick('8/8/8/1k5P/8/8/8/K7 b - - 0 1', 'Your move. Can you catch it?', ['Yes', 'No'], 1, 'No. The square starts at e5, and you are too far.'),
    ]),
    lesson('r-face', 'Face to face kings', [
      idea('Kings on the same line with one square between them. Whoever has to move loses ground.', 'A king cannot step next to the other king, so the one who does not have to move holds the wall.', 'Your king goes in front of the pawn. A pawn in front of the king is often only a draw.'),
      faceOff, game(FACE, 'win', 30, 'Now win it. King first, pawn behind. Get to the last row.', 'King in front, pawn behind. That is the whole trick.'),
      game('4k3/8/8/4K3/4P3/8/8/8 b - - 0 1', 'draw', 18, 'Now you are the one with no pawn. Hold the draw. Stay in front, and drop straight back.', 'Draw. You saved half a point with only a king.'),
    ], [turned(faceOff, { say: 'You are Black this time. Your move. What do you play?' }), game(mirrorFen(FACE), 'win', 30, 'Win it one more time.', 'You own this ending.')]),
    pattern('r-promo', 'Make a queen', 'promotion', 850, 1300),
  ] },
  { name: '1200 to 1500', from: 1200, to: 1500, about: 'Free pieces get rare. Now you make them happen, and you start to play with a plan.', lessons: [
    pattern('r-deflect', 'Pull a guard away', 'deflection', 1150, 1550),
    pattern('r-attract', 'Pull a piece in', 'attraction', 1150, 1550),
    lesson('r-seventh', 'The rook goes deep', [
      idea('An open line, and his pawns still on their first squares.', 'A rook on that row hits the pawns from the side, where no pawn can guard another, and it locks the king in.', 'Make sure he cannot trap it or chase it out at once.'),
      seventh,
    ], [mirror(seventh, { say: 'Where does the rook go?' }), turned(seventh, { say: 'You are Black, and you own the line. Where does the rook go?' })], { key: 'rookEndgame', lo: 1000, hi: 1500, n: 2 }),
    pattern('r-double', 'Double check', 'doubleCheck', 1100, 1550),
    lesson('r-outpost', 'A home for your knight', [
      idea('A square in his half that no pawn of his can ever hit.', 'Pawns are what chase knights. No pawn, and the knight stays there all game hitting everything.', 'Guard the square with a pawn or a piece, or he will just trade it off.'),
      outpost,
    ], [mirror(outpost, { say: 'Find the hole. What do you play?' }), turned(outpost, { say: 'You are Black. Find the hole. What do you play?' })], { key: 'fork', lo: 1250, hi: 1500, n: 2 }),
    pattern('r-open-king', 'King in the open', 'exposedKing', 1150, 1550),
    lesson('r-lone', 'The pawn that is alone', [
      idea('A pawn with no other pawn on the lines next to it.', 'Only pieces can guard it, so his pieces get stuck babysitting.', 'Stop it first, then hit it, then take it. In that order.'),
      lone,
    ], [mirror(lone, { say: 'His pawn is alone again. What do you do?' }), turned(lone, { say: 'You are Black, and his pawn is alone. What do you do?' })]),
    pattern('r-save', 'The saving move', 'defensiveMove', 1150, 1550),
    lesson('r-behind', 'Rooks belong behind the pawn', [
      idea('A passed pawn, yours or his. Where are the rooks?', 'Behind your pawn, your rook gets stronger with every step. In front of it, it gets weaker.', 'It works for his pawns too. Get behind them.'),
      behind,
    ], [mirror(behind, { say: 'Where does your rook go?' }), turned(behind, { say: 'You are Black. Where does your rook go?' })], { key: 'rookEndgame', lo: 1100, hi: 1500, n: 2, skip: 2 }),
    pattern('r-fork2', 'Forks, harder', 'fork', 1250, 1550),
  ] },
  { name: '1500 to 1800', from: 1500, to: 1800, about: 'You see the tactics. Now you build the position that makes them.', lessons: [
    pattern('r-kside', 'Attack a castled king', 'kingsideAttack', 1450, 1850),
    lesson('r-storm', 'Opposite sides: race', [
      idea('Your king on one side, his on the other.', 'You can throw your pawns at him without opening your own king. So can he. The faster one wins.', 'Count moves. Every slow move is one he uses on you.'),
      storm,
    ], [mirror(storm, { say: 'Opposite sides again. What is the plan?' }), turned(storm, { say: 'You are Black. Opposite sides. What is the plan?' })], { key: 'kingsideAttack', lo: 1500, hi: 1800, n: 2, skip: 8 }),
    pattern('r-give', 'Give to get more', 'sacrifice', 1450, 1850),
    pattern('r-between', 'The in-between move', 'intermezzo', 1450, 1850),
    lesson('r-lucena', 'Rook ending you must win', [
      idea('Your king is in front of the pawn on the last row, and his king is cut off.', 'You build a bridge: the rook comes to the fourth row and blocks the checks when your king walks out.', 'Rush out without the bridge and he checks you forever.'),
      show(LUCENA, 'First push his king one line away. Then the rook goes to the fourth row. Then walk out.', ['c1d1', 'd7e7', 'd1d4', 'a2a1', 'b8c7', 'a1c1', 'c7b6', 'c1b1', 'b6c6', 'b1c1', 'c6b5', 'c1b1', 'd4b4']),
      line(LUCENA, ['c1d1', 'd7e7', 'd1d4', 'a2a1', 'b8c7', 'a1c1', 'c7b6', 'c1b1', 'b6c6', 'b1c1', 'c6b5'], 'Now you. Check him away, rook to the fourth row, walk out.', 'The rook blocks the last check, and the pawn makes a queen.'),
    ], [game(LUCENA, 'win', 45, 'Win it against the computer.', 'The bridge. It wins thousands of games.'), game(mirrorFen(LUCENA), 'win', 45, 'Once more, on the other side.', 'You have it.')]),
    lesson('r-philidor', 'Rook ending you must hold', [
      idea('You have the rook, he has the rook and a pawn, and your king is in front of it.', 'Your rook stands on the row in front of his pawn, so his king cannot come forward. When the pawn moves up, you check from behind.', 'The moment the pawn takes that row, run to the far end and check.'),
      line(PHILIDOR, ['b2b6', 'e5e6', 'b6b1'], 'You are Black. Rook to the wall row. When the pawn comes, go far back.', 'Now you check from behind, and his king has nowhere to hide.'),
    ], [game(PHILIDOR, 'draw', 16, 'Hold it against the computer.', 'Draw. Many strong players lose this one.'), game(turnFen(PHILIDOR), 'draw', 16, 'Hold it again, as White.', 'You have it.')]),
    pattern('r-smother', 'Smothered mate', 'smotheredMate', 1300, 1850),
    pattern('r-pawns', 'Kings and pawns', 'pawnEndgame', 1450, 1850),
    lesson('r-outside', 'The far away pawn', [
      idea('A passed pawn far from all the others.', 'His king has to go get it. While he is gone, yours eats the rest.', 'Do not fall in love with it. It is bait.'),
      show(RACE, 'The pawn runs, his king chases, and your king goes the other way.', ['a4a5', 'e6d6', 'a5a6', 'd6c6', 'e4e5', 'c6b6', 'e5d6', 'b6a6', 'd6e7', 'f7f5', 'e7f7']),
      game(RACE, 'win', 40, 'Win it. Use the far pawn as bait.', 'He chased the wrong pawn.'),
    ], [game(mirrorFen(RACE), 'win', 40, 'Same idea on the other side.', 'You own it.'), game(turnFen(RACE), 'win', 40, 'Now as Black.', 'Good.')]),
    pattern('r-mate3', 'Mate in three', 'mateIn3', 1450, 1850),
    pattern('r-pin2', 'Pins, harder', 'pin', 1500, 1850),
  ] },
  { name: '1800 to 2100', from: 1800, to: 2100, about: 'He sees what you see. You win with small edges and quiet moves.', lessons: [
    pattern('r-quiet', 'The quiet move', 'quietMove', 1750, 2150),
    lesson('r-gift', 'The gift on h7', [
      idea('Your bishop aims at h7, your knight can reach g5, your queen can reach h5, and his knight is gone from f6.', 'He takes the bishop, and his king is dragged out where three of your pieces hit him.', 'Check the three ways he can step: to g8, to g6 and to h6. If one holds, do not give it.'),
      gift, show(GIFT, 'This is how it goes if he steps back.', ['d3h7', 'g8h7', 'f3g5', 'h7g8', 'd1h5']),
      line(GIFT, ['d3h7', 'g8h7', 'f3g5', 'h7g8', 'd1h5'], 'You do it.', 'Mate on h7 is coming, and he has to give up a lot to stop it.'),
    ], [turned(gift, { say: 'You are Black. He castled, and his knight left f3. What do you play?' })], { key: 'sacrifice', lo: 1750, hi: 2050, n: 2 }),
    pattern('r-cut', 'Cut the line', 'interference', 1700, 2150),
    pattern('r-clear', 'Clear the way', 'clearance', 1700, 2150),
    lesson('r-minority', 'Two pawns against three', [
      idea('He has more pawns on one side, and you have a half open line there.', 'When your fewer pawns trade with his, he is left with a weak one, and your rook is already aimed at it.', 'Watch his plan on the other side. He will go for your king.'),
      minority,
    ], [turned(minority, { say: 'You are Black. Two pawns against three. What is the plan?' }), mirror(minority, { say: 'The board is turned around. What is the plan?', })]),
    pattern('r-xray', 'Attack through a piece', 'xRayAttack', 1600, 2150),
    pattern('r-rooks', 'Rook endings', 'rookEndgame', 1750, 2150),
    lesson('r-oppb', 'Bishops on different colors', [
      idea('One bishop on light squares, one on dark.', 'His bishop can never touch the squares yours guards. So a pawn that stands on your color is stopped for good.', 'With queens or rooks still on, it is the other way around: it helps the one who attacks.'),
      game(OPPB, 'draw', 14, 'You are Black, a pawn down. Hold it. Keep the pawn stuck, and just move your bishop.', 'Draw. He is a pawn up and can do nothing.'),
    ], [game(mirrorFen(OPPB), 'draw', 14, 'Hold it again.', 'Draw.'), game(turnFen(OPPB), 'draw', 14, 'Hold it as White.', 'Draw.')], { key: 'bishopEndgame', lo: 1600, hi: 2150, n: 2 }),
    pattern('r-anast', 'Knight and rook mates', 'anastasiaMate', 1500, 2200),
    lesson('r-through', 'Pawn breakthrough', [
      idea('Pawns facing each other, yours further up, and his king too far to help.', 'You give two pawns to clear the road for the third.', 'Count first. If his king can get back in time, you just gave two pawns.'),
      show(BREAK, 'Middle pawn first. Whatever he takes with, push on the other side.', through.moves), through, throughC,
    ], [turned(through, { say: 'You are Black. Break through.' }), turned(throughC, { say: 'Again. Watch which pawn he takes with.' })]),
    pattern('r-trap2', 'Trap a piece, harder', 'trappedPiece', 1750, 2150),
  ] },
  { name: '2100 to 2400', from: 2100, to: 2400, about: 'Long lines, small details, and endings played to the last square.', lessons: [
    pattern('r-zug', 'He has to move', 'zugzwang', 1950, 2500),
    lesson('r-tri', 'Lose a move on purpose', [
      idea('A spot where whoever has to move loses. You are in it, and it is your move.', 'Your king takes three steps where his only has two. You come back to the same spot, and now it is his move.', 'It only works when his king has fewer squares than yours.'),
      show(TRI, 'Three steps for you, two for him. Watch who has to move at the end.', ['d5d4', 'c8d8', 'd4c4', 'd8c8', 'c4d5', 'c8d8', 'd5d6']),
      game(TRI, 'win', 30, 'Win it. Go around with the king, then walk in.', 'You passed the move to him.'),
    ], [game(mirrorFen(TRI), 'win', 30, 'Once more, on the other side.', 'Good.'), game(turnFen(TRI), 'win', 30, 'Now as Black.', 'Good.')]),
    pattern('r-save2', 'The saving move, harder', 'defensiveMove', 2050, 2500),
    lesson('r-chain', 'Hit the bottom of the chain', [
      idea('Pawns locked in a slanted line, yours and his.', 'The front pawn is only as strong as the one behind it. Take out the back one and the front one is alone.', 'Keep your king in mind. Hitting the front of the chain often opens you up.'),
      chain, show(FRENCH, 'The whole plan: hit it, bring the pieces at the same spot, and lean on it.', ['c7c5', 'c2c3', 'b8c6', 'g1f3', 'd8b6']),
      line(FRENCH, ['c7c5', 'c2c3', 'b8c6', 'g1f3', 'd8b6'], 'You do it. Three moves, all at the same pawn.', 'Pawn, knight and queen all lean on d4. He is busy guarding it.'),
    ], [turned(chain, { say: 'You are White this time, facing the chain. Where do you hit it?' })], { key: 'advancedPawn', lo: 2000, hi: 2450, n: 2 }),
    pattern('r-give2', 'Give to get more, harder', 'sacrifice', 2050, 2500),
    lesson('r-iqp', 'When the lone pawn is yours', [
      idea('Your center pawn is alone, but your pieces have more room than his.', 'The pawn is weak in an ending and strong in an attack. So keep the pieces on and go for his king.', 'Every trade helps him. If the attack is not coming, push the pawn and trade it off.'),
      alone,
    ], [turned(alone, { say: 'You are Black, with the lone pawn. What now?' })], { key: 'kingsideAttack', lo: 2000, hi: 2400, n: 2 }),
    pattern('r-quiet2', 'The quiet move, harder', 'quietMove', 2100, 2550),
    pattern('r-queens', 'Queen endings', 'queenEndgame', 1900, 2500),
    lesson('r-wrong', 'The wrong color bishop', [
      idea('A pawn on the edge line, and a bishop that does not match the corner it is going to.', 'His bishop can never push your king out of the corner. So you just sit there.', 'You have to reach the corner first. Go there before you do anything else.'),
      game(WRONG, 'draw', 16, 'You are Black, down a bishop and a pawn. Get to the corner and hold.', 'Draw, a whole bishop down.'),
    ], [game(mirrorFen(WRONG), 'draw', 16, 'The other corner.', 'Draw.'), game(turnFen(WRONG), 'draw', 16, 'Now as White.', 'Draw.')]),
    pattern('r-mate4', 'Mate in four or more', 'mateIn4', 2000, 2550),
    pattern('r-knights', 'Knight endings', 'knightEndgame', 1800, 2500),
  ] },
];

// "Who are you playing?": the three players of this level, how they play, and what to do about it.
export const after = (moves) => { const c = load('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'); for (const u of moves) c.move({ from: u.slice(0, 2), to: u.slice(2, 4) }); return c.fen(); };
const START = after([]);
function readThem(tier) {
  const three = RIVALS.filter((r) => r.tier === tier), side = (r) => (r.plays === 'w' ? 'b' : 'w');
  return lesson(`r-read${tier}`, 'Who are you playing?', three.flatMap((r) => [
    { ...idea(r.how, r.spot, r.beat), say: `Meet ${r.name}, about ${r.rating.toLocaleString('en-US')}.`, names: ['How he plays', 'How to spot it', 'How to beat it'] },
    show(START, `${r.name}. Watch the first moves.`, r.open, { side: side(r) }), plan(after(r.open), r.ask[0], r.ask.slice(1)),
  ]), three.map((r) => { const l = lineup(r); return pick(after(r.again), `You are ${r.plays === 'w' ? 'Black' : 'White'}. Who plays like this?`, l.map((x) => x.name), l.indexOf(r), `${r.name}. ${r.spot}`, { side: side(r) }); }));
}
for (const [i, b] of BANDS.entries()) b.lessons.push(readThem(i));

// Puzzles for a lesson: the first is watched, the next ones are solved with help, the rest prove it.
const pz = (line, how) => { const p = parse(line); return { t: 'pz', pz: p, how, fen: p.fen, side: p.fen.split(' ')[1] === 'w' ? 'b' : 'w' }; };
const build = (l) => {
  const list = SET[l.id] || [];
  if (l.steps) return { ...l, steps: [...l.steps, ...list.slice(0, Math.floor(list.length / 2)).map((x) => pz(x, 'help'))], prove: [...l.prove, ...list.slice(Math.floor(list.length / 2)).map((x) => pz(x, 'prove'))] };
  const p = PATTERNS[l.key], own = l.idea || [p.look, p.why, p.care];
  return { ...l, steps: [idea(...own), ...list.slice(0, 1).map((x) => pz(x, 'watch')), ...list.slice(1, 4).map((x) => pz(x, 'help'))], prove: list.slice(4).map((x) => pz(x, 'prove')) };
};
export const ROAD = BANDS.map((b, i) => ({ ...b, road: true, rivals: RIVALS.filter((r) => r.tier === i), lessons: b.lessons.map((l) => { const x = build(l); return { ...x, fen: (x.steps.find((s) => s.fen) || {}).fen || OPEN }; }) }));
export const ROAD_ALL = ROAD.flatMap((b) => b.lessons);
// What the lesson list shows. The Past 900 lessons are off the list (they were too easy); their three players joined the next level.
export const LEVELS = ROAD.slice(1).map((b, i) => (i ? b : { ...b, rivals: [...ROAD[0].rivals, ...b.rivals] }));
export const levelOf = (r) => LEVELS.find((b) => b.rivals.includes(r));
