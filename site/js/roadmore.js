// The second half of each level on the road: more patterns, plans and endings.
// The kinds of steps are described in road.js, and scripts/test-road.mjs checks these the same way.
import { mirrorFen, turnFen, mirror, turned, idea, plan, show, line, pick, tap, game, pattern, lesson, go } from './steps.js';
import { load } from './lessons.js';

export const ahead = plan('3r4/4kpp1/7p/8/8/2N5/PP3PPP/3R2K1 w - - 0 1', 'You are ahead: a knight and a pawn more. What do you play?', [
  ['best', 'd1d8', 'Trade the rooks', 'With less on the board your extra knight counts for more, and he has no rook left to make trouble.'],
  ['also', 'd1e1', 'Check, and keep the rooks', 'Still winning, but he keeps his rook, and a rook can always make trouble.'],
  ['risky', 'd1d4', 'Offer the rook with nobody guarding it', 'He just takes it. Now he is the one ahead.'],
]);

// ---------- 900 to 1200 ----------
const LOOSE = 'r1q2rk1/pp3ppp/2p5/8/1n5n/2N5/PPP1BPPP/1R1Q1RK1 w - - 0 1';
const looseTap = tap(LOOSE, 'Two of his pieces have nobody guarding them. Tap both.', ['b4', 'h4'], 'Right. Both knights stand alone, and they are on the same row.', 'Something guards that one. Look again.');
const loose = plan(LOOSE, 'Both knights are loose. What do you play?', [
  ['best', 'd1d4', 'Queen to the middle', 'She hits both knights at once. He can save one, and you take the other.'],
  ['also', 'g2g3', 'Kick one knight', 'It runs, and you are fine. But you only asked him one question.'],
  ['risky', 'd1d7', 'Queen at his queen', 'He just takes her. Now you are the one who left a piece loose.'],
]);
const LOCKED = '2rq1rk1/pp1b1ppp/4p3/3p4/2nP4/P3PN2/1P2BPPP/2RQ1RK1 w - - 0 1';
const goodTrade = plan(LOCKED, 'His knight sits deep on your side. Your bishop does very little. What do you play?', [
  ['best', 'e2c4', 'Give the lazy bishop for the busy knight', 'It says three for three. But his best piece is gone, and so is your worst one.'],
  ['also', 'b2b3', 'Kick the knight', 'It works too. He takes the edge pawn or goes back, and it takes you a little longer.'],
  ['risky', 'd1c2', 'Queen up behind the bishop', 'The knight takes on e3 with a hit on your queen, and his rook opens up behind it.'],
]);
const ATTACK = 'r1b2rk1/pp1q1p1p/2p2p2/8/3P3Q/3B4/PPP2PPP/R3R1K1 b - - 0 1';
const LEGAL = go('e2e4 e7e5 g1f3 d7d6 f1c4 c8g4 b1c3 g7g6 f3e5');
const legalTrap = plan(LEGAL, 'You are Black. He left his queen where you can take her. Free queen? Stop and look.', [
  ['best', 'd6e5', 'Take the knight', 'You asked why he left her there. Now he takes your bishop, and you are only a pawn down.'],
  ['also', 'g4e6', 'Bishop back to block', 'It covers the weak pawn next to your king. You lose a pawn, not the game.'],
  ['risky', 'g4d1', 'Take the queen', 'Bishop takes f7, your king steps up, and the other knight gives checkmate.'],
]);
const THINK = ['Play it fast', 'Stop and think'];
const PETROV = go('e2e4 e7e5 g1f3 g8f6 f3e5 f6e4 d1e2 e4f6');
const kingLine = plan(PETROV, 'Your queen and his king are on the same line, with only your knight between. What do you play?', [
  ['best', 'e5c6', 'Knight away, at his queen', 'Your queen gives check, so he has to deal with that first. Then the knight takes his queen.'],
  ['also', 'e5g6', 'Knight away, at his rook', 'The same check, and you win the corner rook. Very good, but his queen was there for the same price.'],
  ['risky', 'e5f7', 'Knight takes the pawn next to the king', 'His king takes the knight and steps off the line. You had a queen, and you got a pawn.'],
]);
const openLine = line(go('e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f1c4 g8f6 e1g1 f6e4'), ['f1e1', 'd7d5', 'c4d5', 'd8d5', 'b1c3'], 'He grabbed a pawn, and his king is still in the middle. Rook to the open line first.', 'His queen is hit, and the knight in front of his king cannot move. You get everything back, and he is still not castled.');
const LINEUP = 'r1bq1rk1/pp1n1ppp/2n1p3/3p4/1b6/2NBPN2/PPQ2PPP/R1B2RK1 w - - 0 1';
const lineUp = plan(LINEUP, 'Your queen stands behind your bishop, and both look at h7. His knight has left f6. What do you play?', [
  ['best', 'd3h7', 'Bishop takes the pawn, with check', 'Only his king guards it, and he cannot take because your queen stands behind. A free pawn, and his king is open.'],
  ['also', 'a2a3', 'Ask his bishop first', 'Calm and fine. But he gets a move to close the line with a pawn.'],
  ['risky', 'c3d5', 'Knight takes in the middle', 'His pawn takes the knight. You gave a piece for a pawn, and the check on h7 was free.'],
]);
const EDGE = '7k/8/8/6KP/8/8/8/8 b - - 0 1', KEY = '8/4k3/8/8/3KP3/8/8/8 w - - 0 1';
const NOT = ['No, it cannot win', 'Yes, it wins'];

// ---------- 1200 to 1500 ----------
const TALL = 'r1bq1rk1/p3bppp/1p2p3/3pP3/P2P4/2PQ1N2/5PPP/R1B2RK1 w - - 0 1';
const badBishop = plan(TALL, 'Your pawns stand on dark squares, and so does your bishop. What do you do with it?', [
  ['best', 'c1a3', 'Offer it for his good bishop', 'Yours is stuck behind your own pawns, his is not. Trade them, and his dark squares get weak.'],
  ['also', 'f1e1', 'Rook up first', 'Useful, and you can still offer the trade next.'],
  ['risky', 'c1g5', 'Offer it where he wins it', 'He takes, your knight takes, and his queen takes. Count before you offer.'],
]);
const PINNED = 'r1bq1rk1/ppp2ppp/2np1n2/2b1p1B1/2B1P3/2NP1N2/PPP2PPP/R2Q1RK1 w - - 0 1';
const wreck = plan(PINNED, 'His knight is pinned to his queen. How do you break the pawns in front of his king?', [
  ['best', 'c3d5', 'Hit the pinned knight again', 'Now you take on f6 next, and he must take back with the pawn. Doubled pawns, and his king is open.'],
  ['also', 'd3d4', 'Hit his bishop with a pawn', 'You gain a move and room in the middle. But his pawns stay whole for now.'],
  ['risky', 'g5f6', 'Take right away', 'Too early. His queen takes back, his pawns stay whole, and your good bishop is gone.'],
]);
const doubledTap = tap('r4rk1/pp3p1p/3p1p2/4p3/4P3/3P4/PPP2PPP/R4RK1 w - - 0 1', 'Two of his pawns stand on the same line. Tap both.', ['f7', 'f6'], 'Right. They cannot guard each other, and the line next to them is open at his king.', 'Not that one. Look for two pawns, one right behind the other.');
const BACK = 'r2q1rk1/pp2bppp/2np4/4p3/4P3/2N1B3/PPP2PPP/R2Q1RK1 w - - 0 1';
const backTap = tap(BACK, 'One of his pawns got left behind. No pawn can guard it, and it cannot step up safely. Tap it.', ['d6'], 'Right. The square in front of it is yours.', 'That one can still get help from another pawn.');
const backward = plan(BACK, 'His pawn on d6 is stuck behind. What do you play?', [
  ['best', 'c3d5', 'Knight right in front of it', 'The pawn can never move now, and no pawn can chase your knight. Then your heavy pieces line up on it.'],
  ['also', 'd1d2', 'Queen and rooks to that line', 'Just as strong. She makes room for a rook, and everybody looks at the same pawn.'],
  ['risky', 'f2f4', 'Open the other side', 'He takes, and gets a great square in the middle for his pieces. The weak pawn is no longer the story.'],
]);
const LIFT = 'r2q1rk1/pb3ppp/1p2p3/3p4/3P1Q2/2PB4/PP3PPP/R3R1K1 w - - 0 1';
const lift = plan(LIFT, 'Your queen and bishop look at his king. Two is not enough. Who is the third?', [
  ['best', 'e1e3', 'Rook up, then across', 'From the third row it slides over in front of his king. Now you have three attackers.'],
  ['also', 'f4g3', 'Queen closer', 'She makes a threat, and the rook can still come up next.'],
  ['risky', 'd3h7', 'Give the bishop now', 'He takes, your queen checks, and he steps back. Nobody else is there to help her.'],
]);
const KP = '6k1/5ppp/p7/1p6/1P6/P7/5PPP/6K1 w - - 0 1';
const kingUp = plan(KP, 'Only kings and pawns are left, and it is even. What do you do first?', [
  ['best', 'g1f1', 'King toward the middle', 'Nobody can checkmate him now, so the king is a strong piece. The first one to the middle wins pawns.'],
  ['also', 'f2f4', 'A pawn step first', 'It takes some space. But his king is already on the way.'],
  ['risky', 'h2h4', 'Push the edge pawn', 'It helps nobody. He walks to the middle first, and you spend the game defending.'],
]);
const KB = ['Knight', 'Bishop'], SIDES = ['King side', 'Queen side'];
const LOCK = '6k1/1p3p2/p1p1p1p1/P1PpPpPp/1P1P1P1P/8/8/6K1 w - - 0 1', WIDE = '6k1/pp3ppp/8/8/8/8/PP3PPP/6K1 w - - 0 1';
const FAR = '6k1/8/p5p1/1p5p/1P5P/P5P1/8/6K1 w - - 0 1', ONE = '6k1/5p2/4p1p1/3pPpPp/3P1P1P/8/8/6K1 w - - 0 1';
const ADV = go('e2e4 e7e6 d2d4 d7d5 e4e5 c7c5 c2c3 b8c6 g1f3'), KID = go('d2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6 g1f3 e8g8 f1e2 e7e5 d4d5');

// ---------- 1500 to 1800 ----------
const COLLE = 'r1bq1rk1/pp3ppp/2nbpn2/2pp4/3P4/2PBPN2/PP1N1PPP/R1BQ1RK1 w - - 0 1';
const lazy = plan(COLLE, 'Your bishop is locked in behind its own pawns. What gets it out?', [
  ['best', 'd4c5', 'Take, and then push the king pawn', 'He takes back, and the push to e4 opens the road for the bishop.'],
  ['also', 'e3e4', 'Push the king pawn now', 'Same idea. It opens the bishop at once, and he gets a little more play in the middle.'],
  ['risky', 'f3e5', 'Knight to the middle', 'He takes twice and wins your pawn, and the bishop is still asleep.'],
]);
const lazyTap = tap(COLLE, 'Which of your small pieces does the least? Tap it.', ['c1'], 'Right. It has not one good square. Fix that one first.', 'That one already has squares. Which one has none?');
const MAJ = '8/pp3pkp/6p1/8/8/6P1/PPP2PKP/8 w - - 0 1', MAJ2 = '8/5pkp/p5p1/1p6/8/P5P1/1PP2PKP/8 w - - 0 1';
const majTap = tap(MAJ, 'You have three pawns against two on one side. One of the three has nobody in front of it. Tap it.', ['c2'], 'Right. That one goes first, and the others help it.', 'He has a pawn in front of that one, so it gets stopped.');
const STAIR = '8/1K6/8/4Q3/8/8/3kp3/8 w - - 0 1', WD = ['Win', 'Draw'];
const stair = line(STAIR, ['e5d4', 'd2c2', 'd4e3', 'c2d1', 'e3d3', 'd1e1', 'b7c6'], 'His pawn is one step away. Check him, come closer, and make him step in front of his own pawn.', 'His king blocks his own pawn, so you had time for a king step. Do it again and again until your king is there.');
const PIRC = go('e2e4 d7d6 d2d4 g8f6 b1c3 g7g6 c1e3 f8g7 d1d2 e8g8');
const guardTap = tap(PIRC, 'One of his pieces holds all the dark squares around his king. Tap it.', ['g7'], 'Right. Take that bishop away and those squares are holes.', 'That one helps. But who sits right in front of the king?');
const holeTap = tap('r1bq1rk1/ppp1pp1p/2np2p1/8/3PP3/2N2N2/PPPQ1PPP/2KR1B1R w - - 0 1', 'The bishop is gone. Two squares next to his king can never be guarded by a pawn. Tap both.', ['f6', 'h6'], 'Right. Your queen and a knight want to stand exactly there.', 'A pawn can still guard that one.');
const tradeGuard = plan(PIRC, 'Your queen stands behind your bishop. How do you get at his king?', [
  ['best', 'e3h6', 'Offer the bishops', 'If he takes, your queen lands next to his king. If he does not, you take, and the dark squares are yours.'],
  ['also', 'e1c1', 'Castle long first', 'Your king is safe, and your edge pawn is ready to run. The bishop trade comes later.'],
  ['risky', 'e4e5', 'Push in the middle', 'He takes, and the middle opens while your own king is still standing there.'],
]);
const QGD = 'r1bq1rk1/pp1nbppp/2p1pn2/3p4/2PP4/2NBPN2/PP3PPP/R1BQ1RK1 w - - 0 1';
const lever = plan(QGD, 'All your pieces are out, and the middle is stuck. Which pawn opens it?', [
  ['best', 'e3e4', 'Push the king pawn', 'Your bishops and rooks get open lines, and your pieces are the better placed ones.'],
  ['also', 'd1c2', 'Queen behind the push first', 'One more piece behind it, and then the pawn goes. Good too.'],
  ['risky', 'g2g4', 'Attack on the side instead', 'The middle can still open at any moment. When it does, your own king is the open one.'],
]);
const QGA = 'r1bq1rk1/pp1nbppp/4pn2/2p5/2BP4/2N1PN2/PP3PPP/R1BQ1RK1 w - - 0 1';
const lever2 = plan(QGA, 'He hits your center pawn. What do you play?', [
  ['best', 'e3e4', 'A second pawn next to it', 'Two pawns side by side take every good square from his pieces.'],
  ['also', 'd1e2', 'Queen up, rook to the middle next', 'Solid. The push comes when the rook is behind it.'],
  ['risky', 'd4d5', 'Push the pawn on', 'It goes too far with too little behind it. He hits it again and wins it.'],
]);
// How many checks are there? Counted from the board, so the answer is always right.
const checks = (fen) => load(fen).moves().filter((m) => /[+#]/.test(m)).length;
const count = (fen, at, x) => { const n = checks(fen); return pick(fen, 'How many checks do you have here? Find them all before you answer.', [0, 1, 2].map((i) => String(n + i - at)), at, `${n}. Good and bad ones both count. You look at them all, then you throw the bad ones out.`, x); };

// ---------- 1800 to 2100 ----------
const SICI = '2rq1rk1/1b2bppp/p2ppn2/1p6/3NPP2/1PN1B3/P1P1Q1PP/2KR1B1R b - - 0 1';
const exchange = plan(SICI, 'You are Black. One knight guards his center pawn and stands in front of his king. What do you play?', [
  ['best', 'c8c3', 'Rook takes the knight', 'You give a rook for a knight. The pawn in the middle falls, and his king has no cover left.'],
  ['also', 'd8a5', 'Queen at the knight and the pawn', 'She joins in, and the rook can still take next. Strong too.'],
  ['risky', 'b5b4', 'Kick the knight', 'He does not move it. He pushes in the middle first, and your king is the one in trouble.'],
]);
const PERP = '1r3rk1/pq3p2/1p2p3/7Q/8/8/1P3PPP/6K1 w - - 0 1';
const forever = plan(PERP, 'You are far behind. But the pawns in front of his king are gone. What do you play?', [
  ['best', 'h5g5', 'Check, and keep checking', 'He goes to the edge, you check there, he comes back. He can never get out, and that is a draw.'],
  ['also', 'h5g4', 'The same checks from one square back', 'Same idea. The checks never end either.'],
  ['risky', 'h2h4', 'Quiet move first', 'He gets one free move, closes the line, and wins with his extra rooks.'],
]);
const SIMP = '8/5ppp/4k3/3r4/P2R4/4K3/5PPP/8 w - - 0 1';
const simplify = plan(SIMP, 'You have a far pawn that nobody blocks. The rooks face each other. What do you play?', [
  ['best', 'd4d5', 'Trade the rooks', 'Now only kings are left, and his has to run after your far pawn. Yours eats all the others.'],
  ['also', 'e3e4', 'Offer, and let him choose', 'Still better for you. But he will not trade, and rook endings are hard to win.'],
  ['risky', 'a4a5', 'Run with the pawn', 'His rook takes it. Nobody was guarding it there.'],
]);
const HANG = 'r2q1rk1/pb1n1ppp/5n2/2pp4/8/1PN1PN2/P3BPPP/2RQ1RK1 w - - 0 1';
const hangTap = tap(HANG, 'Two of his pawns stand side by side with no pawn friends left. Tap both.', ['c5', 'd5'], 'Right. Together they are strong. The moment one steps up, the other one is alone.', 'That one still has a friend next to it.');
const hanging = plan(HANG, 'Two pawns side by side, held only by pieces. What do you play?', [
  ['best', 'c3a4', 'Knight at the side pawn', 'Your rook hits it too. He has to guard it with pieces that would rather attack.'],
  ['also', 'f1e1', 'Rook to the middle', 'You wait and make sure nothing opens for him. The pawns are not going anywhere.'],
  ['risky', 'e3e4', 'Hit them with a pawn', 'He pushes past, and now he has a free pawn in the middle. You gave him just what he wanted.'],
]);

// ---------- 2100 to 2400 ----------
const DIST = '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1', VANC = 'R7/6k1/P4r2/8/3K4/8/8/8 b - - 0 1', WHO = ['White', 'Black'];

export const MORE = [
  [],
  [
    pattern('r-forkb', 'Forks', 'fork', 900, 1250),
    lesson('r-loose', 'Loose pieces', [
      idea('Every piece of his that nobody guards. Say it to yourself: that one, and that one.', 'A guarded piece can wait. A loose one has to run when you hit it, so one move that hits two loose pieces wins one.', 'Yours count too. Before you let go, see which of your own pieces you just left alone.'),
      looseTap, loose,
    ], [mirror(looseTap, { say: 'Again. Which two of his pieces stand alone? Tap both.', ok: 'Right. Two loose pieces, and both are targets.' }), turned(loose, { say: 'You are Black. Two of his knights are loose. What do you play?' })], { key: 'hangingPiece', lo: 950, hi: 1250, n: 4 }),
    pattern('r-pinb', 'Pins', 'pin', 900, 1250),
    lesson('r-clock', '10-minute games: when to think', [
      idea('Before each move ask: is anything being hit, checked or taken right now?', 'You have about 15 seconds a move. Easy moves should take 3, so you can spend a whole minute when it matters.', 'Fast never means blind. Even a quick move gets one look: can he take it? Can he check me?'),
      pick(go('e2e4 e7e5 g1f3 b8c6 f1c4 f8c5'), 'Both sides are bringing pieces out. Nothing is hit. What do you do with your clock?', THINK, 0, 'Fast. Bring a piece out or castle. Save your time for the fight.'),
      pick(LEGAL, 'You are Black. He just left his queen where you can take her for free. What do you do?', THINK, 1, 'Think. When something looks free, spend a whole minute on it. This one is a trap.'),
      legalTrap,
      pick(go('e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5c6'), 'He took your knight, and only pawns can take back. What do you do?', THINK, 0, 'Fast. You have to take back, so one look at which pawn, and go.'),
    ], [
      pick(go('e2e4 e7e5 d1h5'), 'You are Black. His queen came out and hits something. What do you do?', THINK, 1, 'Think. When a big piece comes at you, find everything it hits before you touch anything. Here it is the pawn on e5.'),
      pick(go('d2d4 d7d5 c1f4 g8f6 e2e3 e7e6 g1f3'), 'You are Black. Quiet moves, nothing hits anything. What do you do?', THINK, 0, 'Fast. Bring out a bishop, castle, and keep your minutes.'),
      pick('r1bq1rk1/ppp2ppp/2np1n2/2b1p1B1/2B1P3/2NP1N2/PPP2PPP/R2Q1RK1 b - - 0 1', 'You are Black. He just pinned your knight, and his other knight can jump in. What do you do?', THINK, 1, 'Think. Your pinned piece can be hit again next move. This is where a minute saves the game.'),
    ]),
    pattern('r-skewb', 'Skewers', 'skewer', 900, 1300),
    lesson('r-trades', 'Good trade, bad trade', [
      idea('Before you trade ask two things. Who is ahead? Whose piece is doing more?', 'Trade when you are ahead. Trade your lazy piece for his busy one. Trade when he is attacking you.', 'Do not trade just because you can. When you are the one attacking, keep the pieces on.'),
      ahead, goodTrade,
      pick(turnFen(ATTACK), 'You are White. He has all his pieces at your king, and he left you a way to trade queens. Should you?', ['Trade queens', 'Keep them on'], 0, 'Trade. An attack without a queen is hardly an attack.'),
    ], [
      turned(goodTrade, { say: 'You are Black. His knight is his best piece, your bishop is your worst. What do you play?' }),
      pick(mirrorFen(turnFen(ATTACK)).replace(' w ', ' b '), 'You are Black, with everybody at his king. You could trade queens. Should you?', ['Trade queens', 'Keep them on'], 1, 'Keep them. Your queen is worth more than his right now, because she is doing something.', { side: 'b' }),
      turned(ahead, { say: 'You are Black this time, and ahead. What do you play?' }),
    ]),
    pattern('r-backb', 'The back row', 'backRankMate', 900, 1300),
    lesson('r-center', 'His king is still in the middle', [
      idea('He has not castled, and the line in front of his king is open or can be opened.', 'Your rook or queen on that line pins things to his king. Every pawn he grabbed was a move he did not use to castle.', 'Castle your own king first. An open middle hurts whoever is still standing there.'),
      kingLine, openLine,
    ], [turned(kingLine, { say: 'You are Black. Your queen and his king are on the same line. What do you play?' }), { ...openLine, say: 'Again, with no arrows. Rook first, then take, then a new piece with a threat.' }], { key: 'exposedKing', lo: 1000, hi: 1300, n: 2 }),
    pattern('r-freeb', 'What did he leave behind?', 'hangingPiece', 1000, 1300),
    lesson('r-line', 'Queen and bishop on one line', [
      idea('Your queen behind your bishop, both looking at the pawn next to his castled king.', 'His king guards that pawn all alone. With two of you on it, he cannot take back.', 'A knight on f6 guards it too. Chase that knight or trade it first.'),
      lineUp,
    ], [turned(lineUp, { say: 'You are Black. Queen and bishop look at h2, and his knight left f3. What do you play?' }), mirror(lineUp, { say: 'The board is turned around. Same line, same question. What do you play?' })], { key: 'kingsideAttack', lo: 950, hi: 1300, n: 4 }),
    lesson('r-key', 'Three squares that win', [
      idea('Your king in front of your pawn. Look two rows ahead of the pawn: that square, and the ones left and right of it.', 'If your king stands on any of the three, the pawn becomes a queen, no matter whose move it is.', 'So the king goes first. A pawn that runs ahead of its king is often only a draw.'),
      tap('4k3/8/8/8/4P3/4K3/8/8 w - - 0 1', 'Which three squares does your king want? Two rows in front of the pawn. Tap them.', ['d6', 'e6', 'f6'], 'Right. Get to any of them and you win.', 'Count two rows up from the pawn, and take the three squares side by side.'),
      line(KEY, ['d4e5', 'e7d7', 'e5f6'], 'Do not push. Walk your king in front, face to face with his.', 'You are on one of the three squares. The rest is easy.'),
      game(KEY, 'win', 30, 'Now win it against the computer. King first.', 'King first, then the pawn.'),
    ], [tap('8/2k5/8/8/8/2P5/2K5/8 w - - 0 1', 'Another pawn. Tap the three squares.', ['b5', 'c5', 'd5'], 'Right.', 'Two rows in front of the pawn, three squares side by side.'), game(mirrorFen(KEY), 'win', 30, 'Win it on the other side.', 'You have it.')]),
    lesson('r-edge', 'The edge pawn', [
      idea('Your opponent has one pawn left, and it is on the a or h line. Can your king reach the corner in front of it?', 'In the corner your king runs out of moves without being in check. That is stalemate, a draw. No other pawn is so bad.', 'You have to get there first. If his king closes the corner, the pawn becomes a queen.'),
      game(EDGE, 'draw', 14, 'You are Black, with only a king. Stay in the corner and hold.', 'Draw. He is a pawn up and cannot win.'),
      pick('8/8/8/8/5k2/8/P7/1K6 w - - 0 1', 'You are White this time. His king is far from the corner. Can your edge pawn win?', NOT, 1, 'It wins. He is outside the square, so nobody stops it. The corner only saves a king that gets there.', { after: ['a2a4', 'f4e5', 'a4a5', 'e5d6', 'a5a6'] }),
    ], [game(mirrorFen(EDGE), 'draw', 14, 'Hold the other corner.', 'Draw.'), game(turnFen(EDGE), 'draw', 14, 'Now as White. Hold it.', 'Draw.')]),
  ],
  [
    pattern('r-discb', 'The surprise attack, harder', 'discoveredAttack', 1250, 1600),
    lesson('r-badb', 'Good bishop, bad bishop', [
      idea('What color are your pawns on? What color is your bishop on?', 'A bishop behind pawns of its own color looks at its own men. Put the pawns on the other color and it wakes up.', 'A bad bishop that already got out in front of the pawns is fine. Do not trade it just for the name.'),
      tap('r1b2rk1/pp3ppp/1qn1p3/3pP3/3P4/2PB1N2/P4PPP/R2Q1RK1 w - - 0 1', 'All his center pawns are on light squares. Which of his pieces hates that? Tap it.', ['c8'], 'Right. That bishop has nowhere to go. Do not trade it off for him.', 'That one can move freely. Which one is stuck behind its own pawns?'),
      badBishop,
    ], [turned(badBishop, { say: 'You are Black. Your pawns and your bishop are on the same color. What do you do with it?' }), mirror(badBishop, { say: 'The board is turned around. What do you do with that bishop?' })], { key: 'bishopEndgame', lo: 1200, hi: 1550, n: 2 }),
    pattern('r-mate2b', 'Mate in two, harder', 'mateIn2', 1250, 1600),
    lesson('r-dbl', 'Break the pawns at his king', [
      idea('His knight on f6 is pinned to his queen, and you have a second piece that can hit it.', 'When you take, he has to take back with the pawn. Two pawns on one line, and an open road to his king.', 'Hit it a second time first. If you take too early, the queen takes back and nothing is broken.'),
      doubledTap, wreck,
    ], [turned(wreck, { say: 'You are Black. His knight is pinned. How do you break his pawns?' }), mirror(doubledTap, { say: 'Which two of his pawns are on the same line? Tap both.', ok: 'Right. Those two are weak for the rest of the game.' })], { key: 'pin', lo: 1200, hi: 1500, n: 4 }),
    pattern('r-guardb', 'Remove the guard, harder', 'capturingDefender', 1300, 1650),
    lesson('r-back2', 'The pawn left behind', [
      idea('A pawn whose neighbors have moved past it, on a line where you have a rook or a queen.', 'No pawn can guard it and it cannot step forward, so it needs pieces to babysit it. And the square in front of it is a home for your knight.', 'Do not let it push. Once it gets one step up and trades itself, the weakness is gone.'),
      backTap, backward,
    ], [turned(backward, { say: 'You are Black. His pawn on d3 is stuck behind. What do you play?' }), mirror(backTap, { say: 'Which pawn got left behind? Tap it.', })]),
    pattern('r-dove', 'Queen next to the king', 'dovetailMate', 1000, 1650),
    lesson('r-lift', 'Bring the rook over', [
      idea('Two of your pieces look at his king, and a rook is still on your first row.', 'A rook does not need an open line to attack. Up to the third row, then sideways, and it is right in front of him.', 'The third row has to be empty, and no small piece of his should be able to hit the rook there.'),
      lift, show(LIFT, 'This is the road it takes: up two, then across.', ['e1e3', 'b7c6', 'e3h3']),
    ], [turned(lift, { say: 'You are Black. Two attackers. Who is the third?' }), mirror(lift, { say: 'The board is turned around. Who is the third attacker?' })], { key: 'kingsideAttack', lo: 1200, hi: 1550, n: 2 }),
    pattern('r-advb', 'A pawn near the end', 'advancedPawn', 1200, 1600),
    lesson('r-bvn', 'Knight or bishop?', [
      idea('Look at the pawns. Are they locked together, or is the board open?', 'A bishop needs open lines and is fast across the whole board. A knight jumps over a locked position and needs a safe home.', 'Pawns on both sides of the board help the bishop. Everything on one side helps the knight.'),
      pick(LOCK, 'Every pawn is locked. Which piece would you rather have here?', KB, 0, 'The knight. A bishop has no lines here, and the knight jumps over it all.'),
      pick(WIDE, 'Open board, pawns on both sides. Which one now?', KB, 1, 'The bishop. It looks at both sides at the same time. The knight needs four moves to get across.'),
    ], [pick(FAR, 'Pawns on both sides, nothing in the middle. Which one?', KB, 1, 'The bishop. It attacks on one side and defends on the other.'), pick(ONE, 'All the pawns are on one side, and they are locked. Which one?', KB, 0, 'The knight. It does not have to go far, and it can reach squares of both colors.')], { key: 'knightEndgame', lo: 1200, hi: 1550, n: 2 }),
    lesson('r-kingup', 'The king comes out', [
      idea('The queens are gone, and there are few pieces left.', 'Nobody can checkmate your king any more, so he can work. In the middle he is about as strong as a knight.', 'Count his checks first. With queens or two rooks still on, stay home a little longer.'),
      kingUp,
    ], [turned(kingUp, { say: 'You are Black. Kings and pawns, all even. What do you do first?' }), mirror(kingUp, { say: 'The board is turned around. What do you do first?' })], { key: 'pawnEndgame', lo: 1100, hi: 1500, n: 4 }),
    lesson('r-point', 'Your pawns point the way', [
      idea('Your center pawns in a slanted line. Which side do they point at?', 'On that side you have more room, so your pieces get there faster than his do.', 'He has a side too, the other one. So do not stop halfway. The faster attack wins.'),
      pick(ADV, 'Your pawns stand on d4 and e5. Where should you play?', SIDES, 0, 'King side. The chain points there, and that is where your pieces have room.', { side: 'w' }),
      pick(KID, 'You are Black. Your pawns stand on d6 and e5. Where should you play?', SIDES, 0, 'King side. The knight steps back, and then the f-pawn runs at his king.', { side: 'b', after: ['f6e8', 'e1g1', 'f7f5'] }),
    ], [
      pick(KID.replace(' b ', ' w '), 'You are White now. Your pawns stand on e4 and d5. Where should you play?', SIDES, 1, 'Queen side. Your chain points that way, and the c-pawn goes next.', { side: 'w', after: ['c4c5'] }),
      pick(ADV, 'You are Black. Your pawns stand on e6 and d5. Where should you play?', SIDES, 1, 'Queen side. That is where your pawns point, and where you hit his chain.', { side: 'b', after: ['d8b6'] }),
    ]),
  ],
  [
    pattern('r-deflb', 'Pull a guard away, harder', 'deflection', 1550, 1900),
    lesson('r-worst', 'Your laziest piece', [
      idea('Nothing to win and nothing to stop? Find your own piece that does the least.', 'Your best pieces are already working. The biggest gain is the one that has done nothing all game.', 'First check that he has no threat. Then fix the piece.'),
      lazyTap, lazy,
    ], [turned(lazyTap, { say: 'You are Black. Which of your small pieces does the least? Tap it.' }), turned(lazy, { say: 'You are Black. Your bishop is locked in. What gets it out?' })]),
    pattern('r-attrb', 'Pull a piece in, harder', 'attraction', 1550, 1900),
    lesson('r-break', 'The pawn that opens the game', [
      idea('The middle is stuck. Which pawn of yours can bump into one of his?', 'A stuck position has only one or two pawn moves that change it. Find yours, put pieces behind it, and push when you are ready.', 'Do not push past him. A pawn that slides by closes the position and leaves him free on the other side.'),
      lever, lever2,
    ], [turned(lever, { say: 'You are Black. The middle is stuck. Which pawn opens it?' }), turned(lever2, { say: 'You are Black. He hits your center pawn. What do you play?' })]),
    pattern('r-arab', 'Knight and rook in the corner', 'arabianMate', 1200, 1950),
    lesson('r-list', 'Checks first, then takes', [
      idea('Every check on the board. Then everything you can take. Then every threat. In that order, every time.', 'Those are the moves he has to answer, so they are the only ones you can count on. Big tactics always start with one of them.', 'Do not skip the ones that look silly. The winning move often looks like it loses a queen.'),
      count('r1bq1rk1/pp1n1ppp/2n1p3/3p2N1/1b6/2NBP3/PPQ2PPP/R1B2RK1 w - - 0 1', 0), count('2kr3r/ppp2ppp/2n5/4q3/6b1/2N1B3/PPP1BPPP/R2Q1RK1 b - - 0 1', 2),
    ], [count('r2qk2r/ppp2ppp/2n5/3Np3/2B3b1/5N2/PPP2PPP/R1BQ1RK1 w kq - 0 1', 1), count('6k1/5ppp/8/1q6/8/2N5/3Q1PPP/3R2K1 w - - 0 1', 0)], { key: 'mateIn3', lo: 1450, hi: 1850, n: 4 }),
    pattern('r-hook', 'Hook mate', 'hookMate', 1300, 1950),
    lesson('r-h6', 'Trade the piece that guards him', [
      idea('A bishop on g7 in front of his castled king, and your queen and bishop on one line to h6.', 'That bishop holds every dark square around him. When it is gone, his pawns only cover the light ones.', 'Bring the queen along. The trade means nothing if nobody is ready to use the holes.'),
      guardTap, tradeGuard, holeTap,
    ], [turned(tradeGuard, { say: 'You are Black. How do you get at his king?' }), turned(holeTap, { say: 'You are Black, and his bishop is gone. Tap the two holes next to his king.' })], { key: 'kingsideAttack', lo: 1500, hi: 1850, n: 2 }),
    pattern('r-openb', 'King in the open, harder', 'exposedKing', 1550, 1900),
    lesson('r-qvp', 'Queen against one pawn', [
      idea('He has one pawn, one step from the end, and you have a queen. What line is the pawn on?', 'Check him until his king has to stand in front of his own pawn. That gives you one free move, so your king comes closer.', 'On the a, c, f and h lines he can use stalemate to hold, unless your king is already close.'),
      stair,
      pick('7K/8/8/8/3Q4/8/p7/1k6 w - - 0 1', 'Edge pawn, and your king is far away. What is it?', WD, 1, 'Draw. When you make him step in front, he has no moves left, and that is stalemate.'),
    ], [{ ...mirror(stair), say: 'Again on the other side. Check, come closer, and make him step in front.' }, pick('7K/8/8/8/3Q4/8/2p5/1k6 w - - 0 1', 'The pawn is on the c line, and your king is far away. What is it?', WD, 1, 'Draw. He runs to the corner and leaves you the pawn. If you take it, it is stalemate.')], { key: 'queenEndgame', lo: 1500, hi: 1900, n: 2 }),
    lesson('r-maj', 'Make a free pawn', [
      idea('Which side of the board has more of your pawns than his?', 'Three against two always leaves one with nobody in front of it. That one makes his king run.', 'Push the pawn that has nobody in front first. If you start with a neighbor, one of his can hold two of yours.'),
      majTap, game(MAJ, 'win', 45, 'Win it. Free pawn first, neighbors behind it, king close by.', 'One free pawn, and the rest was easy.'),
    ], [tap(MAJ2, 'Three against two again. Which pawn goes first? Tap it.', ['c2'], 'Right. Nobody stands in front of it.', 'Look at the line in front of it. He has a pawn there.'), game(turnFen(MAJ), 'win', 45, 'Now as Black. Make a free pawn and win.', 'Good.')]),
  ],
  [
    pattern('r-twob', 'Two bishops mate', 'doubleBishopMate', 1300, 2250),
    lesson('r-exch', 'A rook for a knight', [
      idea('One knight of his that holds everything together: his center, or the cover of his king.', 'A rook is worth more on paper. But if that knight was the wall, the rest of his house falls with it.', 'You need something for it at once: a pawn, a broken king, or a square he can never get back.'),
      exchange, show(SICI, 'Rook takes, queen takes, and the pawn in the middle falls.', ['c8c3', 'e2e1', 'f6e4']),
    ], [turned(exchange, { say: 'You are White. One knight holds his center and his king. What do you play?' }), mirror(exchange, { say: 'The board is turned around. Which piece holds it all, and what do you do about it?' })], { key: 'sacrifice', lo: 1850, hi: 2150, n: 2 }),
    pattern('r-betb', 'The in-between move, harder', 'intermezzo', 1850, 2200),
    lesson('r-perp', 'Save it with checks', [
      idea('You are losing. Are there any pawns left in front of his king? Can your queen get near him?', 'If he can only step back and forth, you check forever, and that is a draw. Half a point out of nothing.', 'Never stop for a quiet move. One free move and he covers himself.'),
      forever, game(PERP, 'draw', 14, 'You are two rooks behind. Hold the draw. Just keep checking.', 'Draw. He has two extra rooks and could not use them.'),
    ], [turned(forever, { say: 'You are Black, far behind. What do you play?' }), game(mirrorFen(PERP), 'draw', 14, 'Hold it again.', 'Draw.')], { key: 'defensiveMove', lo: 1800, hi: 2150, n: 2 }),
    pattern('r-deflc', 'Pull a guard away, very hard', 'deflection', 1900, 2300),
    lesson('r-simp', 'Trade into a won ending', [
      idea('You are a little better, and you can trade the last pieces. Stop and picture the board after it.', 'A pawn ending is the easiest one to count. If you see it wins, the trade ends the game.', 'It cannot be taken back. Count to the end first, because a pawn ending is won or it is not.'),
      simplify, game('8/5ppp/8/3k4/P7/4K3/5PPP/8 w - - 0 1', 'win', 45, 'The rooks are gone. Win it. Your far pawn is the bait.', 'You saw it before you traded. That is the skill.'),
    ], [turned(simplify, { say: 'You are Black, with a far pawn. The rooks face each other. What do you play?' }), mirror(simplify, { say: 'The board is turned around. What do you play?' })], { key: 'rookEndgame', lo: 1750, hi: 2150, n: 2 }),
    pattern('r-boden', 'Crossing bishops', 'bodenMate', 1300, 2250),
    lesson('r-hang', 'Two pawns with no friends', [
      idea('Two center pawns side by side, with no pawn on the lines next to them.', 'Only pieces can hold them. Hit one, and he has to push or defend. When one steps up, the other is weak.', 'If they get to push with pieces behind them, they run you over. Keep an eye on the square in front.'),
      hangTap, hanging,
    ], [turned(hanging, { say: 'You are Black. His two center pawns have no friends. What do you play?' }), mirror(hangTap, { say: 'Which two pawns have no friends? Tap both.' })]),
    pattern('r-kingb', 'Attack a castled king, harder', 'kingsideAttack', 1850, 2250),
    pattern('r-bish', 'Bishop endings', 'bishopEndgame', 1750, 2250),
  ],
  [
    pattern('r-cutb', 'Cut the line, harder', 'interference', 2100, 2550),
    lesson('r-dist', 'Face to face from far away', [
      idea('The two kings on the same line, with 1, 3 or 5 squares between them.', 'Whoever does not have to move holds the wall, even from the other end of the board. When they come together, it is still his turn to give way.', 'Count the squares between, not the steps. An even number means the one who moves can take it.'),
      pick('4k3/8/8/8/8/8/4K3/8 b - - 0 1', 'Five squares between the kings, and Black has to move. Who holds the wall?', WHO, 0, 'White. Five is odd, and Black has to move first.', { side: 'w' }),
      pick('4k3/8/8/8/8/4K3/8/8 w - - 0 1', 'Four squares between them, and White has to move. Who can take the wall?', WHO, 0, 'White. He steps up once, and now it is three with Black to move.', { after: ['e3e4'] }),
      game(DIST, 'win', 34, 'King and pawn from the very start. Win it. King first, and count the squares.', 'You held the wall from the other side of the board.'),
    ], [pick('8/2k5/8/8/8/2K5/8/8 w - - 0 1', 'Three squares between them, and White has to move. Who holds the wall?', WHO, 1, 'Black. Three is odd, and White has to give way.'), game(turnFen(DIST), 'win', 34, 'Now as Black. Win it.', 'Good.')], { key: 'pawnEndgame', lo: 2050, hi: 2500, n: 2 }),
    pattern('r-clearb', 'Clear the way, harder', 'clearance', 2100, 2550),
    lesson('r-vanc', 'Hold the edge pawn with a rook', [
      idea('He has a rook and an edge pawn, and his rook stands in front of the pawn.', 'Your rook hits the pawn from the side, so his rook can never leave it. When his king comes to help, you check him away from the side.', 'Keep your own king on g7 or h7. On f7 he gives a check and the pawn queens.'),
      game(VANC, 'draw', 18, 'You are Black, a pawn down. Stay on the pawn from the side, and check his king when he comes.', 'Draw. His rook was stuck in front of its own pawn all game.'),
    ], [game(mirrorFen(VANC), 'draw', 18, 'The other side of the board. Hold it.', 'Draw.'), game(turnFen(VANC), 'draw', 18, 'Now as White. Hold it.', 'Draw.')], { key: 'rookEndgame', lo: 2050, hi: 2500, n: 2 }),
    pattern('r-attrc', 'Pull a piece in, very hard', 'attraction', 2100, 2550),
    pattern('r-under', 'Not a queen this time', 'promotion', 1800, 2500, ['Your pawn is about to finish. Before you take a queen, look at what a knight or a rook would do there.', 'A new knight can give check or fork at once. A new rook does not stalemate him where a queen would.', 'It is rare. Look for it only when a queen gives stalemate or lets him check you.'], { n: 6, under: true }),
    pattern('r-xrayb', 'Attack through a piece, harder', 'xRayAttack', 2100, 2550),
    pattern('r-pawnsb', 'Kings and pawns, harder', 'pawnEndgame', 2050, 2500),
    pattern('r-saveb', 'The in-between move, very hard', 'intermezzo', 2200, 2600),
    pattern('r-discc', 'The surprise attack, very hard', 'discoveredAttack', 2100, 2550),
  ],
];
