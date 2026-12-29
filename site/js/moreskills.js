// More short courses, used by skills.js: attacks that come from the pawns, endings you have to hold, trades, and the clock.
// The kinds of steps are described in road.js, and scripts/test-road.mjs checks these the same way.
import { mirrorFen, turnFen, mirror, turned, idea, plan, show, line, pick, game, pattern, lesson, go, after, book } from './steps.js';

const at = (text) => after(book(text)), moves = (now, text) => book(`${now} ${text}`).slice(book(now).length);

// ---------- attacks by pawn shape ----------
const HOOK = 'r1bq1rk1/ppp1bpp1/2n1pn1p/3p4/3P1B2/2NQPN2/PPP2PPP/2KR1B1R w - - 0 9';
const hook = plan(HOOK, 'You castled long. His pawn stands on h6. How do you open his king?', [
  ['best', 'h1g1', 'Rook behind the g-pawn first', 'Next comes g4 and g5. That pawn on h6 is a hook: yours hangs on to it, and the line opens for the rook.'],
  ['also', 'g2g4', 'Push right away', 'His knight takes it, but your rook comes to that line with speed. A real try. One move of getting ready is better.'],
  ['risky', 'c3b5', 'Knight to the other side', 'His knight jumps to e4 and your pieces stand on the wrong side of the board. The target was his king.'],
]);
const SHELL = 'd4 g6 e4 Bg7 Nc3 d6 Be3 a6 Qd2 Nd7 f3 b5 h4 Ngf6 g4 O-O', FIAN = at(SHELL);
const fian = plan(FIAN, 'He hides behind g6 and g7. Your pawns stand on g4 and h4. Which one goes?', [
  ['best', 'h4h5', 'The h-pawn', 'It hits g6. When you trade there, your rook in the corner looks straight at his king.'],
  ['also', 'e1c1', 'Castle first', 'Good too. The other rook joins, and the pawn can go next move.'],
  ['risky', 'g4g5', 'The g-pawn', 'It chases the knight to h5, and there it blocks your own line. You shut the door you wanted to open.'],
]);
const ROLL = 'e4 e5 Nc3 Nc6 f4 d6 Nf3 Nf6 Bc4 Be7 d3 O-O O-O a6', PUSH = at(ROLL);
const push = plan(PUSH, 'Your f-pawn stands next to his e-pawn. Trade it, or push past?', [
  ['best', 'f4f5', 'Push past', 'Now his bishop on c8 cannot come out that way, and your bishop and queen get room near his king.'],
  ['also', 'f4e5', 'Trade it', 'It opens the line for your rook. Fine, but his pieces get room as well.'],
  ['risky', 'f3g5', 'Knight in first', 'His pawn asks it to leave at once. You lose two moves and nothing has changed.'],
]);
const SPACE = 'd4 d5 Nf3 Nf6 Bf4 e6 e3 Be7 Bd3 O-O Nbd2 c5 c3 Nc6 Ne5 Nxe5 dxe5 Nd7', WEDGE = at(SPACE);
const wedge = plan(WEDGE, 'Your pawn on e5 chased his knight away from f6. Who guards his king now? What do you play?', [
  ['best', 'd1h5', 'Queen to h5', 'She threatens mate on h7, and no knight can chase her. He has to push a pawn, and that leaves holes.'],
  ['also', 'd2f3', 'Bring the knight over', 'Also strong. It heads for g5, and the queen comes later.'],
  ['risky', 'd3h7', 'Give the bishop now', 'He takes it, and nobody of yours is close enough yet. You are just a piece behind.'],
]);
const LONG = '2kr1b1r/ppqn1ppp/2p1pn2/3p1b2/3P4/2NBPN2/PPPB1PPP/R2Q1RK1 w - - 0 9';
const long = plan(LONG, 'He castled long, and one of his pawns stands on c6. How do you go after his king?', [
  ['best', 'b2b4', 'Run the b-pawn', 'It heads for b5, right at his pawn on c6. When they trade, a line opens in front of his king.'],
  ['also', 'd3f5', 'Trade the bishops first', 'He takes back and his pawns are a little worse. Good. The b-pawn can go after that.'],
  ['risky', 'g2g4', 'Hit his bishop', 'He just takes the pawn. And you opened your own king, not his.'],
]);
const MID = 'r2qkb1r/ppp2p2/2npbn1p/4p1p1/3PP3/2PB1NB1/PP3PPP/RN1Q1RK1 w kq - 0 10';
const mid = plan(MID, 'He runs his pawns at you, and his king is still in the middle. What do you play?', [
  ['best', 'd4d5', 'Hit him in the middle', 'The pawn hits a knight and a bishop at once. And with the middle open, his king is the one in danger.'],
  ['also', 'd4e5', 'Open the middle with a trade', 'The right place too. The push is stronger because it hits two pieces.'],
  ['risky', 'h2h4', 'Fight him on the side', 'That is where he wants to play. You help him open the lines at your own king.'],
]);
const LOOK7 = 'r1bq1rk1/pp1nbppp/2n1p3/2ppP3/3P4/2PB1N2/PP1N1PPP/R1BQK2R w KQ - 0 9';
const look7 = plan(LOOK7, 'Your bishop looks at h7, your knight can go to g5. Do you give the bishop?', [
  ['best', 'e1g1', 'No. Castle', 'His bishop on e7 watches g5, so your knight would just be taken there. Get everybody ready first.'],
  ['also', 'h2h4', 'No. Pawn to h4 first', 'Now the pawn guards g5. The gift becomes a real threat, and he has to answer it.'],
  ['risky', 'd3h7', 'Yes. Take on h7', 'He takes, your knight checks, and his bishop takes that too. Two pieces gone for one pawn.'],
]);
export const ATTACKS = [
  lesson('a-hook', 'He pushed h6: that is your hook', [
    idea('His king is castled and one pawn in front of him has moved up one step. Yours is castled on the other side.', 'A pawn that moved up can be hit by your pawn. They trade, and the line in front of his king is open.', 'If your own king stands on that side too, those pawns are his cover. Then leave them at home.'),
    hook, line(HOOK, ['h1g1', 'b7b6', 'g2g4', 'c8b7', 'g4g5', 'h6g5', 'f3g5'], 'Get ready, push, and open the line.', 'Your rook looks down an open line at his king.', { says: ['The rook goes behind the pawn.', 'Now run.', 'Hit the hook. He has to do something.', 'Take back with a piece, so the line stays open.'] }),
  ], [turned(hook, { say: 'You are Black and castled long. His pawn stands on h3. How do you open his king?' }), mirror(hook, { say: 'The board is turned around. How do you open his king?' })], { key: 'kingsideAttack', lo: 1000, hi: 1400, n: 3 }),
  lesson('a-fian', 'He hides behind g6', [
    idea('His pawn is on g6 and his bishop on g7. Your king is not on that side.', 'The h-pawn is the can opener. It goes to h5, trades on g6, and your rook does not even have to move.', 'Do not push the g-pawn past his knight. Then everything is locked, and the attack is over.'),
    fian, line(FIAN, moves(SHELL, 'h5 c5 hxg6 fxg6 O-O-O'), 'Open the line, then bring the last rook.', 'One rook on the open line, one in the middle, and his king has a hole in his cover.', { says: ['Hit g6.', 'Trade. The line is open.', 'Now the other rook joins, and your king is safe.'] }),
  ], [turned(fian, { say: 'You are Black. He hides behind g3 and g2. Which pawn goes?' }), turned(line(FIAN, moves(SHELL, 'h5 c5 hxg6 fxg6 O-O-O'), '', 'The line is open, and both rooks are in the game.'), { say: 'From memory, as Black. Open the line in the corner, then castle.' })], { key: 'kingsideAttack', lo: 1100, hi: 1500, n: 3 }),
  lesson('a-roll', 'Push past with the f-pawn', [
    idea('Your pawn on f4, his on e5, and both kings castled on the same side.', 'Push past him and his light bishop is locked in. Your pieces have more room on that side than his do.', 'Once you push, he hits back in the middle. So do it when your king is castled and your e-pawn has a guard.'),
    push, line(PUSH, moves(ROLL, 'f5 b5 Bb3 Na5 Qe1'), 'Push, keep the bishop, and send the queen over.', 'Next she goes to h4 or g3. All your pieces look the same way.', { says: ['Past him.', 'One step back, and it still looks at his king.', 'The queen goes around to his king side.'] }),
  ], [turned(push, { say: 'You are Black. Your f-pawn stands next to his e-pawn. Trade, or push past?' }), mirror(push, { say: 'Turned around. Trade the pawn, or push past?' })], { key: 'kingsideAttack', lo: 1100, hi: 1500, n: 3 }),
  lesson('a-wedge', 'A pawn on e5 sends his guard away', [
    idea('Your pawn stands on e5. His knight cannot stand on f6 any more, and that is the best guard a king has.', 'With no knight there, your queen can come to h5 or g4 and nothing chases her away.', 'If his f-pawn can hit your pawn on e5, look at that first. Without the pawn the attack is gone.'),
    wedge, line(WEDGE, moves(SPACE, 'Qh5 g6 Qh6 Re8 Nf3 Bf8 Qh3'), 'Queen in, make a hole, then bring the knight.', 'His dark squares are weak, and your knight goes to g5 next.', { says: ['She threatens mate on h7.', 'Into the hole he just made.', 'Now the helper. A queen alone is not enough.', 'Step back and stay close.'] }),
  ], [turned(wedge, { say: 'You are Black with a pawn on e4. His best guard is gone. What do you play?' }), mirror(wedge, { say: 'Turned around. His best guard is gone. What do you play?' })], { key: 'kingsideAttack', lo: 1200, hi: 1600, n: 3 }),
  lesson('a-long', 'He castled on the other side', [
    idea('His king went long, yours went short. Look at the pawns in front of his king. Has one moved up?', 'The pawn on c6 is the hook this time. Your b-pawn runs at it, and lines open for your rooks.', 'It is a race. Do not spend moves on the side where your own king lives.'),
    long, line(LONG, ['b2b4', 'f8d6', 'b4b5', 'f5d3', 'c2d3', 'c8b8', 'a1c1'], 'Run at the hook, then put the rook on the line.', 'Your rook, your knight and your pawn all look at c6, and his king stands right behind it.', { says: ['Start the race.', 'Hit the hook.', 'Take back with the pawn. The c-line is yours now.', 'And the rook goes on it.'] }),
  ], [turned(long, { say: 'You are Black. He castled long and has a pawn on c3. How do you go after his king?' }), mirror(long, { say: 'Turned around. Which pawn runs at his king?' })], { key: 'exposedKing', lo: 1100, hi: 1500, n: 3 }),
  lesson('a-mid', 'He attacks on the side? Hit the middle', [
    idea('His pawns run at your king, but he has not castled and the middle is still closed.', 'Open the middle and his king has no home. His pawns on the side are far from where it happens.', 'This works because his king is in the middle. If he is castled and safe, defend first.'),
    mid, line(MID, ['d4d5', 'f6d5', 'e4d5', 'e6d5', 'f1e1'], 'Two pieces at once, and then the rook looks at his king.', 'You have a piece for two pawns, and his king is stuck in the middle.', { says: ['Fork them with a pawn.', 'Take the knight.', 'Now the rook. His king is on that line.'] }),
  ], [turned(mid, { say: 'You are Black. His pawns run at you, and his king is in the middle. What now?' }), mirror(mid, { say: 'Turned around. His pawns come at you. What do you play?' })], { key: 'exposedKing', lo: 1000, hi: 1400, n: 3 }),
  lesson('a-count', 'When the gift on h7 does not work', [
    idea('You want to give the bishop on h7. Ask one thing first: can my knight stand on g5, or does somebody take it?', 'The knight on g5 is the whole attack. If his bishop or queen looks at that square, there is no attack.', 'Guard g5 with your h-pawn or your bishop first. Then the same gift can work.'),
    look7, show(LOOK7, 'This is how it goes wrong. Watch his bishop.', ['d3h7', 'g8h7', 'f3g5', 'e7g5']),
  ], [turned(look7, { say: 'You are Black. Your bishop looks at h2. Do you give it?' }), pick('r1bq1rk1/pppn1ppp/2n1p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 8', 'His bishop stands on b4 this time, and nobody of his looks at g5. Does the gift work now?', ['Yes', 'No'], 0, 'Yes. Take on h7, check with the knight, then the queen comes to h5. Nobody can take that knight for free.', { after: ['d3h7', 'g8h7', 'f3g5'] })], { key: 'sacrifice', lo: 1000, hi: 1400, n: 3 }),
];

// ---------- endings you must hold ----------
const BACK = '8/4k3/4P3/3K4/8/8/8/8 b - - 0 1', BACKGO = ['e7e8', 'd5d6', 'e8d8', 'e6e7', 'd8e8'];
const SIDE = '8/3K2k1/4P3/8/8/8/2R5/r7 b - - 0 1', SIDEGO = ['a1a7', 'd7e8', 'a7a8', 'e8e7', 'a8a7'];
const side = plan(SIDE, 'You are Black. His pawn is two steps from the end. Where does your rook go?', [
  ['best', 'a1a7', 'Check from the side, far away', 'His king has nowhere to hide on that row. You check again and again, and the pawn never gets a free move.'],
  ['also', 'g7f6', 'King at the pawn', 'It holds as well. Now his pawn can fall. But you must know the checks in a moment anyway.'],
  ['risky', 'a1e1', 'Behind the pawn', 'Often right, but not here. His king steps over to help, the pawn walks, and you lose.'],
]);
const CORNER = '8/8/8/2B5/8/5k2/r7/5K2 w - - 0 1';
const corner = plan(CORNER, 'You have a bishop, he has a rook, and no pawns are left. What do you play?', [
  ['best', 'f1g1', 'To the corner your bishop cannot reach', 'Your bishop walks on dark squares, and h1 is light. There it can always block for you, and he gets nothing.'],
  ['also', 'f1e1', 'Stay in the middle', 'It still holds. But he can push you, and then you need to know which corner to run to.'],
  ['risky', 'c5d6', 'Move the bishop', 'He checks on a1 and it is mate. The king comes first.'],
]);
const NEAR = '8/8/8/8/4k3/r7/5K2/3N4 w - - 0 1';
const near = plan(NEAR, 'You have a knight, he has a rook, and no pawns are left. What do you play?', [
  ['best', 'f2e2', 'King next to the knight', 'As long as they stand together, he cannot win it. He has to let you go.'],
  ['also', 'f2f1', 'King one step back', 'It holds too, and the knight is still close. But side by side is easier to play.'],
  ['risky', 'd1b2', 'Knight away from the king', 'His rook comes to a2. King and knight stand on one row, and the knight is lost.'],
]);
const LASTP = '8/8/6k1/7p/1n4P1/5K2/8/8 w - - 0 1', GIVE = '8/8/8/6B1/4k3/1n6/3p2K1/8 w - - 0 1';
const lastp = plan(LASTP, 'He is a knight ahead. You each have one pawn. What do you play?', [
  ['best', 'g4h5', 'Trade the last pawns', 'He takes back, and now he has a knight and no pawn. A knight alone can never give mate. Draw.'],
  ['also', 'f3f4', 'King forward', 'It holds, but he can push past you, and then you need a few more exact moves. The trade is simpler.'],
  ['risky', 'g4g5', 'Push past', 'Now he takes your pawn for free, and his own runs to the end with a knight to help.'],
]);
const DEAD = '7k/6p1/1b6/8/8/q6p/7P/6QK w - - 0 1';
const WALL = '6k1/r4ppp/8/8/8/4P1P1/5P1P/1R4K1 b - - 0 1', WALL2 = '6k1/r4pp1/8/7p/8/4P1P1/5P1P/1R4K1 w - - 0 1';
const wall = plan(WALL, 'You are Black, one pawn behind, and all pawns are on one side. How do you set up?', [
  ['best', 'h7h5', 'Pawn to h5', 'It stops his pawns from rolling forward together, and your king gets a door. Then g6, and you just wait.'],
  ['also', 'g7g6', 'Pawn to g6', 'Half of the wall, and your king has a door. The h-pawn goes next if he lets you.'],
  ['risky', 'a7a2', 'Rook forward', 'It looks active, but it was guarding your back row. He plays rook to b8 and it is mate.'],
]);
export const HOLDS = [
  lesson('h-back', 'Only your king against king and pawn', [
    idea('He has one pawn and his king next to it. You have only your king, in front of the pawn.', 'When you have to step back, go straight back, on the pawn\'s own line. Then you can always meet his king face to face.', 'One step to the side and it is lost. This is worth half a point in many games.'),
    pick(BACK, 'You are Black and have to step back. Where to?', ['d8', 'e8', 'f8'], 1, 'e8, straight back. From d8 or f8 his king gets in, and the pawn goes through.'),
    line(BACK, BACKGO, 'Straight back, and then face him.', 'If he guards the pawn now, you have no move left. Stalemate, a draw. If he lets it go, you take it.', { says: ['Straight back.', 'He came to d6, so you stand across from him on d8.', 'And in front of the pawn again. He is stuck.'] }),
  ], [line(turnFen(BACK), ['e2e1', 'd4d3', 'e1d1', 'e3e2', 'd1e1'], 'You are White this time. Hold it.', 'Half a point with only a king.'), game(BACK, 'draw', 16, 'Now against the computer. Hold the draw.', 'Draw. That is all there is to it.')]),
  lesson('h-side', 'Save it with checks from the side', [
    idea('Rook and pawn against your rook. The pawn is close to the end, and your king is on the short side of it.', 'Your rook goes to the far side of the board and checks along the row. The more room it has, the longer it can check.', 'It needs room. Two lines closer and his king walks up to the rook, and the checks stop.'),
    side, line(SIDE, SIDEGO, 'Check from far away, and keep checking.', 'He cannot get away from the checks without leaving the pawn.'),
    pick('8/4K1k1/4P3/8/8/8/3R4/2r5 b - - 0 1', 'Your rook is on the c-line now, close to his king. Do the checks still save you?', ['Yes', 'No'], 1, 'No. After your check his king steps to d8 and hits your rook at the same time. You have no time for the next check.'),
  ], [turned(side, { say: 'You are White. His pawn is two steps from the end. Where does your rook go?' }), game('8/4K1k1/4P3/8/8/8/3R4/r7 b - - 0 1', 'draw', 14, 'You are Black. Hold it. Checks from the side.', 'Draw. The far side saved you.')]),
  lesson('h-corner', 'Bishop against a rook', [
    idea('You have a king and a bishop, he has a king and a rook, and there are no pawns.', 'It is a draw if you know the corner. Go to the one your bishop can never stand on. When he checks, the bishop blocks.', 'In the other corner, the one your bishop can reach, you can lose.'),
    corner, show('8/8/8/8/3B4/6k1/r7/7K b - - 0 1', 'The block. If his rook waits now, you have no move at all, and that is a draw.', ['a2a1', 'd4g1', 'a1b1'], { side: 'w' }),
    pick('8/8/3B4/8/8/4k3/r7/5K2 w - - 0 1', 'Your bishop is on a dark square. Which corner is the good one?', ['h1', 'a1'], 0, 'h1. It is a light square, so your bishop can stand next to the king and block.'),
  ], [turned(corner, { say: 'You are Black with the bishop. What do you play?' }), game(CORNER, 'draw', 18, 'Hold it against the computer.', 'Draw. Rook against bishop, and he got nothing.')]),
  lesson('h-near', 'Knight against a rook', [
    idea('You have a king and a knight, he has a king and a rook, and there are no pawns.', 'Keep the two next to each other. The king guards the knight, and the knight blocks the checks.', 'A knight that goes for a walk gets caught. The rook cuts it off, and it is gone.'),
    near, show(NEAR, 'This is how the knight gets lost.', ['d1b2', 'a3a2', 'f2g3', 'a2b2']),
  ], [turned(near, { say: 'You are Black with the knight. What do you play?' }), game(NEAR, 'draw', 16, 'Hold it against the computer. Stay together.', 'Draw. They never let go of each other.')]),
  lesson('h-last', 'Behind? Get rid of his last pawn', [
    idea('He is a knight or a bishop ahead. Count his pawns.', 'A knight or a bishop alone cannot give mate. If his last pawn goes, it is a draw. Even your own piece is a fair price for it.', 'It works against one small piece. A rook or a queen can win without any pawns.'),
    lastp, line(GIVE, ['g5d2'], 'His pawn is one step from a new queen. You have one way to stop it. Find it.', 'You give the bishop, he takes it, and he has a knight and nothing else. Draw.'),
    pick('8/8/8/8/4k3/8/3n2K1/8 w - - 0 1', 'He has a king and a knight. You have only your king. Who wins?', ['He does', 'Nobody'], 1, 'Nobody. A knight and a king cannot give mate. The game is a draw right away.'),
  ], [turned(lastp, { say: 'You are Black, a knight behind. One pawn each. What do you play?' }), line(turnFen(GIVE), ['g4d7'], 'You are Black. His pawn is about to become a queen. Stop it.', 'Your bishop for his last pawn. That is a draw.')]),
  lesson('h-stale', 'Lost? Look for stalemate', [
    idea('You are losing, your king has no safe square, and your pawns are stuck.', 'If your last free piece goes too, you have no move left. Not in check and no move is stalemate, and stalemate is a draw.', 'Check it twice: the king has no square, and no pawn can move. One free pawn move and it is just a gift.'),
    pick(DEAD, 'You are White and about to get mated. Which of your men can still move?', ['King and queen', 'Only the queen', 'The pawn too'], 1, 'Only the queen. His bishop takes g1 away, his pawn takes g2, and your own pawn is blocked. So give her away.'),
    line(DEAD, ['g1g7'], 'Give the queen with a check, so that he has to take her.', 'He has to take. And then you have no move. Draw.'),
    show(DEAD, 'Look at the end. Nothing can move, and nobody gives check.', ['g1g7', 'h8g7']),
  ], [line(turnFen(DEAD), ['g8g2'], 'You are Black, and he is about to mate you. Save it.', 'He has to take, and you have no move. Draw.'), line(mirrorFen(DEAD), ['b1b7'], 'The board is turned around. Same trick.', 'Draw. Half a point out of a lost game.')]),
  lesson('h-wall', 'One pawn behind, rooks on the board', [
    idea('Rooks are on, all pawns are on one side, and he has one more than you.', 'This is a draw more often than not. Put your pawns on f7, g6 and h5. That is a wall he cannot break without trades, and trades help you.', 'Keep your rook active, but never leave your back row while your king has no door.'),
    wall, game(WALL, 'draw', 18, 'You are Black. Build the wall, then wait and stay calm.', 'He never got through.'),
  ], [pick(turnFen(WALL), 'You are White, one pawn behind. Your rook guards the back row. Can it go hunting right now?', ['Yes', 'No'], 1, 'No. Your king has no door yet, and his rook gives mate on the back row. First a pawn move, then the rook.', { side: 'w' }), pick(WALL2, 'You are Black, and your pawn is on h5 now. He offers to trade one pair of pawns. Good for you?', ['Yes', 'No'], 0, 'Yes. When you are behind, every pawn that leaves the board brings you closer to a draw.', { side: 'b' })], { key: 'rookEndgame', lo: 1100, hi: 1500, n: 2 }),
];

// ---------- more trades and choices ----------
const ROOMY = 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4', ROOM = at(ROOMY);
const room = plan(ROOM, 'You are Black. He has more room, and your pieces step on each other. What do you play?', [
  ['best', 'f6e4', 'Knight in, and offer trades', 'Two pairs of pieces come off, and the rest of yours have room to breathe.'],
  ['also', 'b7b6', 'Make a home for the bishop', 'Just as solid. The bishop gets out on b7 and you trade later.'],
  ['risky', 'g7g5', 'Chase his bishop', 'It steps back and stands fine. The pawns in front of your king do not step back.'],
]);
const TAKEN = go('e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5c6');
const takeback = plan(TAKEN, 'You are Black. He took your knight. Which way do you take back?', [
  ['best', 'd7c6', 'With the d-pawn', 'It opens the way for your bishop and your queen. And if he grabs the center pawn, your queen gets it back.'],
  ['also', 'b7c6', 'With the b-pawn', 'Toward the middle, as the rule says. Fine, but your pieces come out slower.'],
  ['risky', 'g8f6', 'Later. Bring a knight out', 'He does not wait. His bishop walks away, and you are a knight behind.'],
]);
const TENSE = go('d2d4 d7d5 c2c4 e7e6 b1c3 g8f6');
const tense = plan(TENSE, 'Your pawn and his can take each other. Take, push past, or leave it?', [
  ['best', 'g1f3', 'Leave it. Bring a piece out', 'He has to keep thinking about the trade, and you got a move for free. Both of your choices are still there.'],
  ['also', 'c4d5', 'Take', 'A clean game with easy plans. But you let his light bishop out.'],
  ['risky', 'c4c5', 'Push past', 'Now nothing presses on his center any more. He breaks your chain with the b-pawn and is happy.'],
]);
const TWOFOR = 'r1bq1rk1/ppp2ppp/2np1n2/2b1p1N1/2B1P3/3P4/PPP2PPP/RNBQ1RK1 w - - 0 7';
const twofor = plan(TWOFOR, 'Bishop and knight both hit f7. You can take there and win a rook. Do you?', [
  ['best', 'c2c3', 'No. Keep the pieces', 'A rook and a pawn for a knight and a bishop looks even. It is not. Early on, two pieces do much more.'],
  ['also', 'g5f3', 'No. Bring the knight back', 'You lost some time, but all your pieces are still there.'],
  ['risky', 'c4f7', 'Yes. Take on f7', 'You get a rook and a pawn. He gets two pieces, and he is the one who attacks now.'],
]);
export const CHOICES_MORE = [
  lesson('s-room', 'No room? Trade', [
    idea('Your pieces stand behind each other, and his have the whole middle.', 'With less room, every trade helps you. In a small house it is better to have fewer people.', 'When you are the one with more room, do the opposite. Do not trade, and let him sit there.'),
    room, line(ROOM, moves(ROOMY, 'Ne4 Bxe7 Qxe7 cxd5 Nxc3 bxc3 exd5'), 'Offer the trade and follow it through.', 'Two pairs are gone, and your last bishop can come out.', { says: ['Offer it.', 'Your queen comes out for free.', 'First take his knight. Do not hurry with the pawn.', 'Now the pawn. Even, and no more trouble.'] }),
  ], [turned(room, { say: 'You are White, and he has more room. What do you play?' }), pick(ROOM, 'You are White here, with more room. Do you want trades?', ['Yes', 'No'], 1, 'No. Keep the pieces on, and he keeps stepping on his own feet.', { side: 'w' })]),
  lesson('s-back', 'Which way do you take back?', [
    idea('He took something, and two of your pawns can take back.', 'Most of the time take toward the middle. Change the rule when the other way opens a line for a piece that needs one.', 'First of all: take back. Look for a check of his, and then do not wait.'),
    takeback,
    pick(at('d4 d5 Bf4 Nf6 e3 e6 Nf3 Bd6 Bg3 O-O Nbd2 Bxg3'), 'He took your bishop on g3. Which pawn takes back?', ['The h-pawn', 'The f-pawn'], 0, 'The h-pawn. It goes toward the middle, and your rook in the corner gets an open line for free.', { after: ['h2g3'] }),
    pick(at('e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Nxf6+'), 'You are Black, and he took your knight with check. Which pawn takes back?', ['The e-pawn', 'The g-pawn'], 0, 'The e-pawn. Your bishop gets out, you can castle, and your king keeps his cover.', { after: ['e7f6'] }),
  ], [turned(takeback, { say: 'You are White, and he took your knight. Which way do you take back?' }), mirror(takeback, { say: 'The board is turned around. Which way do you take back?' })]),
  lesson('s-wait', 'Take, push, or leave it?', [
    idea('Two pawns stand so that each could take the other. You do not have to do anything about it.', 'As long as they stand there, he has to look at the trade on every move. That is work for him, not for you.', 'Before you leave it, make sure he does not win a pawn by taking first.'),
    tense, show(TENSE, 'Look what happens when you push past. He opens the side, and your chain is gone.', ['c4c5', 'b7b6', 'c5b6', 'a7b6']),
  ], [turned(tense, { say: 'You are Black. His pawn and yours can take each other. What do you do?' }), mirror(tense, { say: 'Turned around. Take, push past, or leave it?' })]),
  lesson('s-two', 'Two pieces for a rook?', [
    idea('Early in the game, your bishop and knight both hit f7. It is next to his king, and it looks great.', 'Count what does the work. A knight and a bishop can attack together. A rook sits in the corner until the lines open.', 'Near the end it changes. With few pieces left, a rook and two pawns can be as good as two pieces.'),
    twofor, show(TWOFOR, 'Watch the trade, and count what is left.', ['c4f7', 'f8f7', 'g5f7', 'g8f7']),
    pick('r1bq4/ppp2kpp/2np1n2/2b1p3/4P3/3P4/PPP2PPP/RNBQ1RK1 w - - 0 9', 'The trade is done. Whose pieces are ready to play?', ['Yours', 'His'], 1, 'His. Three of his pieces are out, and none of yours. That is what two pieces for a rook costs you.'),
  ], [turned(twofor, { say: 'You are Black. You can take on f2 and win a rook. Do you?' }), mirror(twofor, { say: 'Turned around. Take on the weak pawn and win a rook?' })]),
];

// ---------- more on the clock ----------
const EARLY = go('e2e4 e7e5 d1h5 b8c6 f1c4'), EARLY2 = go('e2e4 e7e5 f1c4 b8c6 d1f3');
const early = plan(EARLY, 'You are Black. His queen and bishop both hit f7. That is mate next move. What do you play?', [
  ['best', 'g7g6', 'Chase her with the pawn', 'The mate is gone, and she has to move again. You win time every time you hit her.'],
  ['also', 'd8e7', 'Guard it with the queen', 'Safe. But she stands in front of your bishop, and his queen can stay.'],
  ['risky', 'g8f6', 'Chase her with the knight', 'The knight hits her, but she does not care. She takes on f7, and it is mate.'],
]);
const early2 = plan(EARLY2, 'You are Black. This time she went to f3. She wants f7 again. What do you play?', [
  ['best', 'g8f6', 'Knight to f6', 'It stands on her line, so f7 is safe. And it is a move you wanted to make anyway.'],
  ['also', 'd8f6', 'Offer the queens', 'That works too. If she takes, your knight comes out.'],
  ['risky', 'f8c5', 'Just bring the bishop out', 'A good move on any other day. Here she takes on f7, and it is mate.'],
]);
const LATEHEAT = 'r4rk1/ppp2ppp/8/4n3/6q1/2N1B1P1/PPP1QP1P/R4RK1 w - - 0 1', LATEEASY = '8/5pk1/6p1/7p/8/1P6/P4PPP/2R3K1 w - - 0 1';
export const CLOCK_MORE = [
  lesson('t-early', 'His queen comes out on move two', [
    idea('Early on, his queen comes to h5 or f3 and his bishop to c4. Both look at f7.', 'It is one threat and nothing more. Stop it once, then hit the queen with moves you want to make anyway.', 'You will see this a lot in fast games. Do not play a normal move and hope. Look at f7 first.'),
    early, early2, line(EARLY, moves('e4 e5 Qh5 Nc6 Bc4', 'g6 Qf3 Nf6 Ne2 Bg7 d3 O-O'), 'Stop it, and bring your pieces out while she runs around.', 'You are castled, and she did all that walking for nothing.', { says: ['Chase her.', 'She looks at f7 again. The knight blocks her line.', 'The bishop has a home behind the pawns.', 'King safe. Now you play.'] }),
  ], [turned(early, { say: 'You are White. His queen and bishop both hit f2. What do you play?' }), turned(early2, { say: 'You are White. His queen stands on f6 and wants f2. What do you play?' })], { key: 'attackingF2F7', lo: 850, hi: 1200, n: 2 }),
  lesson('t-see', 'What did his last move do?', [
    idea('Before you look for your own move, look at his. What does that piece hit now? What did it open?', 'Most games under 1000 are lost because one threat was not seen. This one question takes two seconds.', 'Look at the piece that moved, and also at the one behind it. The line may have opened for that one.'),
    pick(go('e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 f3g5'), 'You are Black. His knight went to g5. What does he want?', ['Your knight on f6', 'The pawn on f7', 'Nothing special'], 1, 'The pawn on f7. Knight and bishop both hit it. Close the bishop\'s line with your d-pawn.', { after: ['d7d5'] }),
    pick(go('d2d4 d7d5 c1f4 c7c5 e2e3 d8b6'), 'You are White. His queen went to b6. What does she hit?', ['The pawn on b2', 'The pawn on f2', 'Nothing special'], 0, 'The pawn on b2. Your bishop left it alone when it came out. Guard it, or bring the knight to c3.'),
    pick(go('d2d4 g8f6 c2c4 e7e6 b1c3 f8b4'), 'You are White. His bishop went to b4. What did it do?', ['It pins your knight', 'It hits your queen', 'Nothing special'], 0, 'It pins your knight to your king. That knight does not guard the center any more.'),
  ], [
    pick(go('e2e4 e7e5 b1c3 b8c6 f1c4 f8c5 d1g4'), 'You are Black. His queen went to g4. What does she hit?', ['The pawn on g7', 'Your knight on c6', 'Nothing special'], 0, 'The pawn on g7. Your bishop left it alone, and behind it stands your rook.'),
    pick(go('d2d4 d7d5 g1f3 g8f6 c1f4 c7c5 e2e3 b8c6 b1c3 f6h5'), 'You are White. His knight went to the edge. Why?', ['It hits your bishop', 'It attacks your king', 'Nothing special'], 0, 'It hits your bishop on f4. Move it, or let him trade.'),
    pick(go('e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 d2d3 g8f6 a2a3'), 'You are Black. He pushed a small pawn on the side. What does it hit?', ['Your bishop', 'Your knight', 'Nothing special'], 2, 'Nothing special. Good to know, because now you play your own move fast: castle.', { after: ['e8g8'] }),
  ], { key: 'hangingPiece', lo: 900, hi: 1200, n: 3 }),
  lesson('t-his', 'He is low on time, you are not', [
    idea('Look at his clock too. When he has seconds left and you have minutes, the game changes.', 'He plays fast, so he makes mistakes. You do not have to. Use your own time and keep asking him questions.', 'The most common mistake is to play fast with him. Then you both guess, and you gave your edge away.'),
    pick(LATEEASY, 'You are far ahead. You have three minutes, he has 15 seconds. How do you play?', ['As fast as he does', 'At your own speed'], 1, 'At your own speed. Two safe looks every move. His clock does the rest.'),
    pick(LATEHEAT, 'You are Black, a piece behind, and he has 20 seconds. What do you want?', ['Trade the queens', 'Keep her on and make threats', 'Give up'], 1, 'Keep her on. Every threat costs him seconds. Without queens he could play that ending in his sleep.', { side: 'b' }),
  ], [
    pick(turnFen(LATEHEAT), 'You are White, a piece behind. He has 15 seconds and offers a queen trade. Do you take it?', ['Yes', 'No'], 1, 'No. With queens on he has to look at every check. That is hard with 15 seconds.', { side: 'w' }),
    pick(turnFen(LATEEASY), 'You are Black, far ahead, and he is almost out of time. Do you hurry?', ['Yes', 'No'], 1, 'No. The only way to lose this is to hurry. Safe moves, one look each.', { side: 'b' }),
  ], { key: 'defensiveMove', lo: 950, hi: 1250, n: 2 }),
  pattern('t-fork', 'Forks at speed', 'fork', 900, 1250, ['Two of his pieces stand open, and one move of yours could hit both.', 'In a fast game he sees the first threat and misses the second. Forks win more 10-minute games than plans do.', 'Look where your piece lands. If he can take it, it was not a fork.']),
  pattern('t-two', 'Two quick checks', 'mateIn2', 900, 1200, ['You have a check, and he has only one or two ways out of it.', 'Look at his one answer, then look for the next check. Two short steps are enough to see it.', 'If he has many answers, stop counting and play a safe move. Your clock is running.']),
];
