// Short courses on one skill: see the board, defend, win the endings you really get, and know the checkmates by name.
// The kinds of steps are described in road.js, and scripts/test-road.mjs checks these the same way.
import { mirrorFen, turnFen, mirror, turned, idea, plan, show, line, pick, game, pattern, lesson, go } from './steps.js';
import { build } from './road.js';
import { SEE } from './eyes.js';
import { ATTACKS, HOLDS, CHOICES_MORE, CLOCK_MORE } from './moreskills.js';
import { SHAPES, FINISH, CHECKUPS, ANYTHING } from './shapes.js';
import { LOSING } from './losing.js';
import { CALC } from './calc.js';
import { WHOLE } from './whole.js';

// ---------- when he attacks ----------
const CHECKED = go('e2e4 e7e5 g1f3 d7d6 f1b5');
const three = plan(CHECKED, 'You are Black, and you are in check. You can block it three ways. What do you play?', [
  ['best', 'c7c6', 'Block with a pawn that hits him', 'You are out of check, and his bishop has to move. You answered him and asked a question back.'],
  ['also', 'c8d7', 'Block with the bishop', 'A normal move. They trade, and you have one piece out.'],
  ['risky', 'd8d7', 'Block with the queen', 'He takes her with the bishop. Never block with your best piece.'],
]);
const HOLE = go('e2e4 c7c5 g1f3 b8c6 d2d4 c5d4 f3d4 g8f6 b1c3 e7e5 d4b5');
const hole = plan(HOLE, 'You are Black. His knight jumped to b5. Which square does it want next, and what do you do?', [
  ['best', 'd7d6', 'Close the square d6', 'That was the one it wanted. Now you ask it to leave with your edge pawn next.'],
  ['also', 'h7h6', 'Stop his bishop from coming to g5', 'It lives, but he checks on d6, trades for your good bishop, and you cannot castle for a while.'],
  ['risky', 'f6e4', 'Take the pawn', 'His other knight takes yours back, and he still has the check on d6.'],
]);
const LINEH7 = 'r1bq1rk1/pp2bppp/2n1pn2/3p2B1/3P4/P1NQ1N2/1PB2PPP/R4RK1 b - - 0 1';
const lineH7 = plan(LINEH7, 'You are Black. His queen and bishop look at h7. Only your knight guards it. What do you play?', [
  ['best', 'g7g6', 'Close the line with a pawn', 'Queen and bishop look at a wall now. Your king is safe, and your knight is free again.'],
  ['also', 'f6e4', 'Block the line with the knight', 'It works for now, but he takes there and you have to be careful for a while.'],
  ['risky', 'h7h6', 'Chase the bishop', 'He takes the knight. If you take back, his queen gives mate on h7. That knight was your guard.'],
]);
const AIR = '2r3k1/5ppp/p7/1p1pP3/8/1P6/P4PPP/3R2K1 w - - 0 1';
const air = plan(AIR, 'His pawn on d5 has no guard. Do you take it?', [
  ['best', 'h2h3', 'No. Make a little door first', 'Now your king has a square to go to, and the back row trick is gone for the whole game.'],
  ['also', 'g1f1', 'No. King toward the middle', 'Also good. The king guards the back row himself and gets closer for the ending.'],
  ['risky', 'd1d5', 'Yes, take it', 'His rook drops to c1 and it is mate. Your rook was the only guard of the back row.'],
]);
const KICK = go('e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 d2d3 g8f6 b1c3 d7d6 c1g5');
const kick = plan(KICK, 'You are Black. His bishop pins your knight to your queen. What do you play?', [
  ['best', 'h7h6', 'Ask the bishop now', 'You have not castled on that side yet, so the pawn costs you nothing. If he goes back, you can chase him again.'],
  ['also', 'c6a5', 'Go after his other bishop', 'You get his best attacker for a knight. The pin stays for a moment, but it hurts less.'],
  ['risky', 'e8g8', 'Castle right into it', 'His knight jumps to d5 and hits yours again. You cannot shake the pin, and your king stands behind it.'],
]);
const SHUT = 'r4rk1/ppp2ppp/3b4/8/7q/2N1BP2/PPP1Q1PP/R4RK1 w - - 0 1';
const shut = plan(SHUT, 'You are a knight ahead. His queen and bishop both look at h2. What do you play?', [
  ['best', 'f3f4', 'Shut the bishop out', 'The pawn stands on his line. The mate is gone, and you are still a whole knight ahead.'],
  ['also', 'h2h3', 'Step off with the pawn', 'It stops the mate too. But his bishop still looks at your king.'],
  ['risky', 'e2f2', 'Offer the queens', 'Trading is right when you are ahead, but not now. He does not trade. He takes on h2, and it is mate.'],
]);
const DEFEND = [
  lesson('d-check', 'Out of check, the good way', [
    idea('Three ways out: take it, block it, or run. Look at all three every time.', 'The best answer does two jobs. It stops the check and it hits something or brings a piece out.', 'Running with the king is usually the last choice early on. After that you cannot castle.'),
    three, show(CHECKED, 'This is the good way. He has to move, and you have won time.', ['c7c6', 'b5a4', 'g8f6'], { side: 'b' }),
  ], [turned(three, { say: 'Now you are White, and he checks you. What do you block with?' })], { key: 'defensiveMove', lo: 850, hi: 1150, n: 4 }),
  lesson('d-kick', 'Shake off the pin', [
    idea('His bishop on your side of the board, with your knight in front of your queen.', 'The longer the pin stays, the more pieces he brings to it. Ask the bishop to choose right away.', 'Pushing pawns in front of a king that already castled is different. There it can open him up.'),
    kick, line(KICK, ['h7h6', 'g5h4', 'g7g5', 'h4g3', 'c8g4'], 'Ask once, ask again, and then pin him.', 'The pin is gone, and now his knight is the one that is stuck.'),
  ], [turned(kick, { say: 'You are White this time. His bishop pins your knight. What now?' }), line(KICK, ['h7h6', 'g5h4', 'g7g5', 'h4g3', 'c8g4'], 'From memory. Shake it off, then pin his knight.', 'That is the whole idea.')]),
  lesson('d-hole', 'What does that knight want?', [
    idea('A knight jumps close to your king. Look at every square it can reach next.', 'It never wants the square it stands on. It wants the next one. Take that one away and the attack is over.', 'Do not grab a pawn while it is there. First stop the jump.'),
    hole, show(HOLE, 'Close the square, ask it to leave, and it ends up on the edge.', ['d7d6', 'c1g5', 'a7a6', 'b5a3', 'b7b5'], { side: 'b' }),
  ], [turned(hole, { say: 'You are White now, and his knight stands on b4. What does it want?' })], { key: 'defensiveMove', lo: 900, hi: 1200, n: 4 }),
  lesson('d-air', 'A door for your king', [
    idea('Your king behind his own three pawns, and only one rook guarding the back row.', 'One small pawn move, and that trick is never there again. Do it in a quiet moment.', 'Do not do it while he attacks that side. Then the pawn move gives him something to hit.'),
    air, show(AIR, 'This is why. He takes the pawn, and it is over.', ['d1d5', 'c8c1', 'd5d1', 'c1d1']),
  ], [turned(air, { say: 'You are Black. His pawn on d4 has no guard. Take it?' }), mirror(air, { say: 'The board is turned around. His center pawn is free. Take it?' })], { key: 'backRankMate', lo: 900, hi: 1250, n: 4 }),
  lesson('d-h7', 'Queen and bishop look at your king', [
    idea('His queen and bishop on one line, aimed at the pawn next to your king.', 'Find the one piece that guards that pawn. He wants to take it or chase it away. Close the line before he does.', 'The pawn that feels right, the one that chases his bishop, can be the one that loses.'),
    lineH7, show(LINEH7, 'Watch the wrong one. The guard goes, and the queen lands.', ['h7h6', 'g5f6', 'e7f6', 'd3h7'], { side: 'b' }),
  ], [turned(lineH7, { say: 'You are White. His queen and bishop look at h2. What do you play?' })], { key: 'defensiveMove', lo: 950, hi: 1300, n: 4 }),
  lesson('d-shut', 'You are ahead, and he has one threat', [
    idea('You have more pieces, and he has one last attack. Find it before you do anything else.', 'Most won games are lost right here. Stop the one threat, and he has nothing left.', 'Trading is a good plan when you are ahead. But the threat comes first, always.'),
    shut, show(SHUT, 'The trade offer, and his answer. That is how it goes wrong.', ['e2f2', 'h4h2']),
  ], [turned(shut, { say: 'You are Black, a knight ahead. His queen and bishop look at h7. What do you play?' }), mirror(shut, { say: 'Turned around. You are ahead. What comes first?' })], { key: 'defensiveMove', lo: 1000, hi: 1350, n: 4 }),
  pattern('d-only', 'Only one move saves you', 'defensiveMove', 850, 1300, ['You are in trouble, and most moves lose. What does he want to do next?', 'Name his threat first. Then there are only a few moves left that stop it, and you can check each one.', 'Do not hope he misses it. At this level he often does not.']),
  pattern('d-only2', 'Only one move saves you, harder', 'defensiveMove', 1300, 1750, ['You are in trouble, and the move that stops it is hard to see.', 'Look for three things: a check of your own, a trade of his attacker, and a block.', 'The first safe move you see may only stop half of it. Look at his answer.']),
];

// ---------- endings you really get ----------
const CHAIN = '8/p7/3k4/3P4/2P5/8/8/6K1 w - - 0 1', GREEDY = '8/8/8/2kP4/2P5/8/8/6K1 b - - 0 1', GAP = '8/8/8/1k6/1P1P4/8/8/6K1 w - - 0 1';
const gap = plan(GAP, 'Your king is far away, and his king hits one pawn. What do you play?', [
  ['best', 'd4d5', 'Push the other one', 'If he takes, this one runs and he cannot catch it. They save each other without your king.'],
  ['also', 'g1f2', 'Bring the king', 'It still wins, but only just. The pawns can do it alone.'],
  ['risky', 'g1h2', 'King the wrong way', 'He gets both pawns in time, and it is a draw.'],
]);
const CUT = '7K/7R/3k4/3p4/8/8/8/8 w - - 0 1', CUT2 = '7K/8/1k6/8/2p5/8/8/5R2 w - - 0 1';
const cut = plan(CUT, 'Your king is far away. His king walks with his pawn. What do you play?', [
  ['best', 'h7h5', 'Rook to the side, on the pawn\'s row', 'If the pawn steps forward, his king cannot cross your line to help it, and your rook picks it up.'],
  ['also', 'h8g7', 'Bring the king back', 'It wins too, but every step counts, and you have to know each one.'],
  ['risky', 'h7h1', 'Rook to the back', 'Now king and pawn walk together, and he gets a draw.'],
]);
const HIDE = 'R7/P4k2/8/8/8/8/r7/6K1 w - - 0 1', hideMoves = ['a8h8', 'a2a7', 'h8h7', 'f7e6', 'h7a7'], TWOB = '8/8/8/3k4/8/8/8/2B1KB2 w - - 0 1', LATE = '6k1/8/5K2/8/3BB3/8/8/8 w - - 0 1';
const ENDINGS = [
  lesson('e-chain', 'Two pawns that guard each other', [
    idea('Two of your pawns side by side, one step apart. The back one guards the front one.', 'His king can hit the back pawn, but he can never take it. If he does, the front one runs.', 'Do not push the back pawn without a reason. Then the front one is alone.'),
    pick(GREEDY, 'His king hits the back pawn. Can he take it?', ['Yes, it is free', 'No, the front one runs'], 1, 'No. The front pawn goes to d6, d7, d8, and he is one step too late.', { after: ['c5c4', 'd5d6', 'c4c5', 'd6d7', 'c5c6', 'd7d8q'], side: 'w' }),
    game(CHAIN, 'win', 30, 'Win it. The pawns wait, your king comes, and then you go forward together.', 'Good. The king was the last helper you needed.'),
  ], [game(mirrorFen(CHAIN), 'win', 30, 'The other side of the board.', 'Good.'), game(turnFen(CHAIN), 'win', 30, 'Now you are Black.', 'Good.')]),
  lesson('e-gap', 'Two pawns that save each other', [
    idea('Two of your pawns with one empty line between them. His king is near, yours is not.', 'He takes one, and the other one is too far ahead. One king cannot be in two places.', 'It depends on the row. Count the steps before you leave them alone.'),
    gap, show(GAP, 'He takes one. Watch the other one.', ['d4d5', 'b5b4', 'd5d6', 'b4c5', 'd6d7', 'c5c6', 'd7d8q']),
  ], [turned(gap, { say: 'You are Black. His king hits one of your two pawns. What now?' }), mirror(gap, { say: 'Turned around. His king hits one pawn, yours is far away. What now?' })]),
  lesson('e-cut', 'Rook against one pawn', [
    idea('You have a rook, he has one pawn, and your king is far away.', 'His pawn needs his king. Draw a line with the rook between them and the top, and the king cannot help.', 'Once his king and pawn walk together near the end, the rook alone is not enough.'),
    cut, show(CUT2, 'Watch the line. The pawn goes alone, and the rook takes it.', ['f1f5', 'c4c3', 'f5f3', 'c3c2', 'f3c3']),
    line(CUT2, ['f1f5', 'c4c3', 'f5f3', 'c3c2', 'f3c3'], 'Now you. First the line, then pick up the pawn.', 'The pawn is gone. King and rook against king is a win you know.'),
  ], [turned(cut, { say: 'You are Black, with the rook. His king and pawn walk up. What do you play?' }), mirror(cut, { say: 'Turned around. Where does the rook go?' }), line(mirrorFen(CUT2), ['c1c5', 'f4f3', 'c5c3', 'f3f2', 'c3f3'], 'From memory, on the other side.', 'Good. That is the trick.')]),
  lesson('e-hide', 'The rook steps aside', [
    idea('Your pawn is one step from the end, your own rook stands in front of it, and his king is out in the open.', 'Move the rook with a check to come. He takes the pawn, you check, and his rook is behind his king.', 'His king must not be next to the corner. On g7 or h7 he is safe, and that is where he should be.'),
    show(HIDE, 'Watch the rook go all the way over.', hideMoves), line(HIDE, hideMoves, 'You do it. Step aside, then check.', 'You won his rook. That trick is worth a whole game.'),
    pick('R7/P5k1/8/8/8/8/r7/6K1 w - - 0 1', 'His king stands on g7 now. Does the same trick work?', ['Yes', 'No'], 1, 'No. Your rook has no safe square with a check to come. That is why he should wait on g7 and h7.'),
  ], [line(turnFen(HIDE), ['a1h1', 'a7a2', 'h1h2', 'f2e3', 'h2a2'], 'You are Black. Same picture. Win the rook.', 'Got it.'), line(mirrorFen(HIDE), ['h8a8', 'h2h7', 'a8a7', 'c7d6', 'a7h7'], 'The other side of the board.', 'Good.')]),
  pattern('e-pawns', 'Kings and pawns, the easy ones', 'pawnEndgame', 850, 1250),
  pattern('e-rooks', 'Rook endings, the easy ones', 'rookEndgame', 850, 1300),
  pattern('e-bish', 'Bishop endings, the easy ones', 'bishopEndgame', 850, 1300),
  pattern('e-knight', 'Knight endings, the easy ones', 'knightEndgame', 850, 1300),
  pattern('e-queen', 'Queen endings, the easy ones', 'queenEndgame', 850, 1350),
  lesson('e-twob', 'Mate with two bishops', [
    idea('Two bishops and a king against a king alone. Nothing else is left.', 'Side by side they make a wall his king cannot cross. Move the wall up, bring your king, and push him into a corner.', 'He only has a few squares left at the end. Look for stalemate before each quiet move.'),
    show(TWOB, 'First the wall. Look at the squares he cannot use any more.', ['f1d3', 'd5e5', 'c1e3', 'e5d5', 'e1d2']),
    game(TWOB, 'win', 50, 'Walk him to a corner and give mate.', 'You did it with two bishops and nothing else.'),
  ], [game(LATE, 'win', 25, 'He is almost in the corner. Finish it.', 'Good. No stalemate, and no way out.'), game(turnFen(TWOB), 'win', 50, 'The whole thing, as Black.', 'Good.')]),
];

// ---------- checkmates by name ----------
const MATES = [
  pattern('n-one', 'Mate in one, quick look', 'mateIn1', 900, 1250),
  pattern('n-back', 'The back row, fast', 'backRankMate', 850, 1150),
  pattern('n-smother', 'Smothered mate, the easy ones', 'smotheredMate', 850, 1250),
  pattern('n-dove', 'Queen next to the king, the easy ones', 'dovetailMate', 850, 1200),
  pattern('n-hook', 'Hook mate, the easy ones', 'hookMate', 850, 1250),
  pattern('n-arab', 'Rook and knight in the corner, the easy ones', 'arabianMate', 850, 1200),
  pattern('n-anast', 'Knight and rook on the side, the easy ones', 'anastasiaMate', 850, 1250),
  pattern('n-boden', 'Crossing bishops, the easy ones', 'bodenMate', 850, 1250),
  pattern('n-twob', 'Two bishops, the easy ones', 'doubleBishopMate', 850, 1250),
];

// ---------- trades and choices ----------
const HEAT = 'r4rk1/ppp2ppp/8/4n3/6q1/2N1B1P1/PPP1QP1P/R4RK1 w - - 0 1';
const heat = plan(HEAT, 'You are a piece ahead. His queen and knight come at your king. What do you play?', [
  ['best', 'e2g4', 'Trade the queens', 'His attack was the queen. Now it is gone, and you are still a piece ahead.'],
  ['also', 'f2f3', 'Block with the pawn', 'It holds, and you are still winning. But the queens stay on, and so does the danger.'],
  ['risky', 'e2b5', 'Go after a pawn', 'His knight checks, his queen comes to h3, and you have to fight for your life.'],
]);
const OUT = '8/pp3pp1/3rk3/8/3RK3/7P/PP3PP1/8 w - - 0 1', FAR = '8/5ppp/3rk3/p7/3RK3/8/5PPP/8 w - - 0 1';
const tradeYes = plan(OUT, 'You are one pawn ahead. He offers the rooks. Do you trade?', [
  ['best', 'd4d6', 'Yes, trade', 'King and pawns with one pawn more is the simplest win. And your king is just as far as his.'],
  ['also', 'b2b3', 'Wait, and keep them on', 'You are better. But in a rook ending one extra pawn is often not enough.'],
  ['risky', 'd4a4', 'Go after his pawn', 'His rook gets to your second row and eats too. Your extra pawn is gone.'],
]);
const tradeNo = plan(FAR, 'He is one pawn ahead, and it is far away from the kings. Do you trade rooks?', [
  ['best', 'd4a4', 'No. Get in front of that pawn', 'It is his only trump. As long as your rook stops it, you can hold on.'],
  ['also', 'd4c4', 'No. Keep the rook free', 'Also right. With rooks on, you can still make trouble.'],
  ['risky', 'd4d6', 'Yes, trade', 'Now his far pawn pulls your king away, and he eats everything on the other side.'],
]);
const CORNERS = '3q1rk1/r4ppp/bp2pn2/p2p4/3P4/PPN1PN2/2Q2PPP/R4RK1 w - - 0 1', BUSY = 'r1b2rk1/pp3ppp/2n1pn2/q7/3P4/P1N2N2/1PQ1BPPP/R4RK1 w - - 0 1';
const hitRook = plan(CORNERS, 'You want a rook on the open line. Which one goes?', [
  ['best', 'f1c1', 'The one next to the king', 'Look at his bishop on a6. It hits that rook, so it leaves with a gain, and it lands on the open line.'],
  ['also', 'f1d1', 'The same rook, one line over', 'It gets away from the bishop too. But the open line is better.'],
  ['risky', 'a1c1', 'The one in the corner', 'His bishop takes the other rook. Always look why a rook has to move first.'],
]);
const twoRooks = plan(BUSY, 'Your center pawn needs a rook behind it. Which one?', [
  ['best', 'f1d1', 'The one next to the king', 'The corner rook has a job of its own: the open line next to the queen. Now both have work.'],
  ['also', 'a1d1', 'The one in the corner', 'It works. But now the other rook has nowhere good to go.'],
  ['risky', 'g2g4', 'No rook, push a pawn', 'You open your own king, and your rooks still do nothing.'],
]);
const HOLES = 'r1bq1rk1/pp3p1p/2n1p1p1/3p4/3P4/2N2N2/PPQ2PPP/R1B2RK1 w - - 0 1';
const holes = plan(HOLES, 'His pawn went to g6, and he has no bishop for the dark squares. What do you play?', [
  ['best', 'c1h6', 'Bishop into the hole', 'It hits the rook and stays next to his king. No piece of his can ever chase it away.'],
  ['also', 'c1f4', 'Bishop to the long dark line', 'Good too. It looks at the dark squares from further away.'],
  ['risky', 'c3d5', 'Take the center pawn', 'He takes back with a pawn. You gave a knight, and the holes are still not used.'],
]);
const CHOICES = [
  lesson('s-queens', 'When to trade the queens', [
    idea('Ask who needs the queens. The one who attacks does. The one who is ahead does not.', 'Trade when you are ahead, when your king is open, or when his queen is his best piece.', 'Do not trade just because you can. If his king is the open one, keep her.'),
    heat, show(HEAT, 'This is what happens if you go for the pawn.', ['e2b5', 'e5f3', 'g1g2', 'g4h3']),
    pick(HEAT, 'Now you are Black, a piece behind, and you attack. Do you want the queens off?', ['Yes', 'No'], 1, 'No. Without her there is no attack, and only the missing piece is left.', { side: 'b' }),
  ], [turned(heat, { say: 'You are Black, a piece ahead, and he attacks. What do you play?' }), mirror(heat, { say: 'Turned around. You are ahead and he attacks. What now?' })]),
  lesson('s-rook', 'Which rook goes there?', [
    idea('One open line, and two rooks that could go.', 'Send the one that has nothing else to do. The other one keeps its own line, or gets away from a hit.', 'The wrong rook can cost you one. Look what hits them before you choose.'),
    hitRook, twoRooks,
  ], [turned(hitRook, { say: 'You are Black. Which rook goes to the open line?' }), turned(twoRooks, { say: 'You are Black. Your center pawn needs a rook. Which one?' })]),
  lesson('s-into', 'Trade into the pawn ending?', [
    idea('Only rooks are left, and one of you offers to trade them.', 'Before you trade, picture the board with only kings and pawns. Who has a free pawn, and whose king is closer?', 'There is no way back. A pawn ending is won or lost, with very little between.'),
    tradeYes, tradeNo,
  ], [turned(tradeYes, { say: 'You are Black, one pawn ahead. He offers the rooks. Trade?' }), turned(tradeNo, { say: 'You are Black. He has a far pawn. Do you trade rooks?' })], { key: 'pawnEndgame', lo: 1100, hi: 1500, n: 4 }),
  lesson('s-holes', 'Holes next to his king', [
    idea('A pawn in front of his king moved up. The two squares beside it have no pawn guard any more.', 'If his bishop of that color is gone too, those squares are yours for good. Put a piece there.', 'If he still has that bishop, trade it first.'),
    holes, show(HOLES, 'Bishop first, then the queen comes to the same squares.', ['c1h6', 'f8e8', 'c2d2', 'c8d7', 'd2f4']),
    pick(HOLES, 'Your bishop stands on h6 and your queen gets to g7. What is that?', ['A strong check', 'Mate'], 1, 'Mate. The bishop guards her there, and his own men block him in.', { side: 'w' }),
  ], [turned(holes, { say: 'You are Black. His pawn went to g3, and he has no bishop for the light squares. What do you play?' }), mirror(holes, { say: 'Turned around. Where does your bishop go?' })], { key: 'kingsideAttack', lo: 1100, hi: 1700, n: 2 }),
];

// ---------- ten minutes on the clock ----------
const EASY = '8/5pk1/6p1/7p/8/1P6/P4PPP/2R3K1 w - - 0 1', QUEENING = '6k1/5ppp/8/8/8/1P6/P4PPP/2R3K1 b - - 0 1';
const CLOCK = [
  lesson('t-low', 'Winning, with 30 seconds left', [
    idea('You are far ahead and the clock is low. Pick the plan that needs no thinking.', 'Trade pieces, run a free pawn, make a queen. Safe and simple beats best.', 'One look for his checks before each move. That is the only way he can still get you.'),
    pick(EASY, 'You have a rook more and 30 seconds. What is the plan?', ['Win all his pawns first', 'Run the free pawns on the far side', 'Look for a quick mate'], 1, 'Run the pawns. Nobody is over there to stop them, and you can play those moves without thinking.'),
    pick(QUEENING, 'It is his move, and your rook looks at c8. Why does he have to be careful?', ['Your rook takes a pawn', 'Mate on his back row'], 1, 'Mate on c8. If he forgets it, the game is over on the spot. Always keep that one in mind when the clock is low.', { side: 'w' }),
    game(EASY, 'win', 30, 'Win it fast. Give yourself two seconds a move.', 'That is all it takes. No clever moves.'),
  ], [game(turnFen(EASY), 'win', 30, 'Now as Black. Two seconds a move.', 'Good.'), pick(turnFen(EASY), 'You are far ahead and the clock is low. He offers a rook trade. Do you take it?', ['Yes', 'No'], 0, 'Yes. Fewer pieces, fewer ways to go wrong, and less to think about.', { side: 'b' })]),
  pattern('t-last', 'One last look', 'hangingPiece', 900, 1300, ['He just moved. Before your own plan: did he leave something?', 'In fast games people leave pieces standing all the time. Two seconds of looking wins more than a clever plan.', 'If it looks free, ask once why. Then take it.']),
  pattern('t-fast', 'Finish it before the clock does', 'mateIn1', 1000, 1450, ['His king has few squares, and your clock is low.', 'Go through your checks, big pieces first. One of them ends it.', 'Do not take a pawn or a piece when there is mate on the board.']),
];

// scripts/pick-road.mjs fills the puzzles of these, the same as for the road.
export const SKILL_BANDS = [
  { name: 'When he attacks', to: 1200, about: 'Stop his threat, then win. What to look for when it is your king that is in trouble.', lessons: DEFEND },
  { name: 'Attacks by pawn shape', to: 1500, about: 'Look at the pawns in front of his king. They tell you where to go in, and when not to.', lessons: ATTACKS },
  { name: 'Read the pawns', to: 1500, about: 'Thirteen pawn shapes and the plan that goes with each. This is how you know what to do when nothing is happening.', lessons: SHAPES },
  { name: 'Endings you will get', to: 1200, about: 'The ones that come up again and again after the queens are gone.', lessons: ENDINGS },
  { name: 'Endings you must hold', to: 1500, about: 'You are behind, and you save half a point anyway. Most players at your level do not know these.', lessons: HOLDS },
  { name: 'When you are losing', to: 1500, about: 'You made a mistake, or he played well. How to stay in the game, and how to take the chance he gives you.', lessons: LOSING },
  { name: 'Finish what you have won', to: 1200, about: 'You are ahead. Now play it out against the computer until it is over.', lessons: FINISH },
  { name: 'Checkmates by name', to: 1200, about: 'Nine pictures. Once you know them, you see them coming, yours and his.', lessons: MATES },
  { name: 'Trades and choices', to: 1200, about: 'Queens on or off, which rook, which pawn takes back, and when to go for the pawn ending.', lessons: [...CHOICES, ...CHOICES_MORE] },
  { name: 'Ten minutes on the clock', to: 1200, about: 'How to win fast games: see his threat, simple plans, one last look, and the quick finish.', lessons: [...CLOCK, ...CLOCK_MORE] },
  { name: 'Checkups', to: 1500, about: 'Everything mixed, and nobody tells you what to look for. Just like a game.', lessons: [...ANYTHING, ...CHECKUPS] },
];
export const SKILLS = [...SEE,
  { name: 'See it in your head', about: 'Nobody touches a piece. You read the moves, hold the new board in your head, and tap what comes next. This is what makes you see tricks before they happen.', lessons: CALC.map((l) => ({ ...l, fen: l.steps[1].fen })) },
  { name: 'Whole games, one choice at a time', about: 'From the first move to the win. At every fork in the road you choose, and you see why.', lessons: WHOLE.map((l) => ({ ...l, fen: l.big })) },
  ...SKILL_BANDS.map((b) => ({ ...b, lessons: b.lessons.map((l) => { const x = build(l); return { ...x, fen: x.steps.find((s) => s.fen)?.fen }; }) }))];
