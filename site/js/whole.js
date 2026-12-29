// "Whole games, one choice at a time": you are in the game from the first move to the win.
// You choose at every fork in the road, and you see the moves in between. scripts/test-road.mjs --engine asks Stockfish about every verdict.
import { idea, plan, show, line, lesson, after, book, turned, game } from './steps.js';

// moves: the whole game in book notation. forks: [ply, what you see on the way there, the step made from the position].
function whole(id, name, side, moves, about, forks, prove) {
  const all = book(moves), at = (n) => after(all.slice(0, n)); let last = 0; const steps = [{ ...idea(...about), names: ['The game', 'Your plan', 'Watch out'], say: 'A whole game, from the first move. You make the choices.' }];
  for (const [n, say, make] of forks) { if (n > last) steps.push(show(at(last), say, all.slice(last, n), { side })); steps.push(make(at(n), all)); last = n; }
  return lesson(id, name, steps, prove(at, all), { big: at(forks[forks.length - 2][0]) });
}
const fork = (say, best, also, risky, x) => (fen) => plan(fen, say, [['best', ...best], ['also', ...also], ['risky', ...risky]], x);
const finish = (from, to, says, ok) => (fen, all) => line(fen, all.slice(from, to), says[0], ok, { says });

const LONDON = 'd4 d5 Bf4 Nf6 e3 e6 Nf3 Bd6 Bg3 O-O Bd3 Bxg3 hxg3 Nc6 Nbd2 b6 Ne5 Nxe5 dxe5 Nd7 Bxh7+ Kh8 Be4+ Kg8 Rh8+ Kxh8 Qh5+ Kg8 Qh7#';
const londonBreak = fork('He played a slow pawn move. All your pieces look at his king. What now?',
  ['f3e5', 'Knight into the middle', 'It hits his knight, opens the road for your queen to h5, and he has no good way to push it out.'],
  ['c2c3', 'Hold the center first', 'Safe and solid. But he gets one more move to close the door with a pawn on h6.'],
  ['f3g5', 'Knight to g5 at once', 'One small pawn move from him, and it has to go home. You helped him close the door.']);
const londonHit = fork('His knight stepped away and hits your pawn. What do you do?',
  ['d3h7', 'Bishop takes h7, check', 'The knight was guarding h7. Now only the king does, and your rook stands behind the bishop, so he cannot take.'],
  ['f2f4', 'Guard the pawn', 'Fine, and you are still better. But the door is open right now, and it will not stay open.'],
  ['d2f3', 'Guard it with the knight', 'It holds the pawn, and it stands in the way of your own queen. The attack is over.']);

const GREEDY = 'e4 e5 Nf3 Nc6 Bc4 h6 O-O d6 c3 Nf6 d4 exd4 cxd4 Nxe4 Re1 d5 Bxd5 Qxd5 Nc3 Qd8 Rxe4+ Be7 d5 Na5 Qa4+ c6 d6 Qxd6 Qxa5 O-O';
const greedyPin = fork('He took a pawn, and his king is still in the middle. How do you punish it?',
  ['f1e1', 'Rook to the open line', 'The knight stands between your rook and his king. It cannot move, so you can hit it again.'],
  ['d4d5', 'Push at his other knight', 'It gains time and it is good for you. But his knight on e4 gets away.'],
  ['b1d2', 'Offer to trade knights', 'He trades, and his only active piece is gone from the danger line. His problem is solved.']);
const greedyTake = fork('He guards the knight with a pawn that also hits your bishop. Now what?',
  ['c4d5', 'Take the pawn with the bishop', 'If the queen takes back, your knight comes to c3. It hits the queen and the pinned knight in one move.'],
  ['b1c3', 'Knight out first', 'Also strong, but it gives a whole bishop for the attack. You have to be exact after that.'],
  ['c4d3', 'Step back with the bishop', 'He gets a free move, blocks the line, and castles. He is a pawn ahead and safe.']);

const TRICK = 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 d3 h6 Nf3 e4 Qe2 Nxc4 dxc4 Bc5 O-O O-O Nfd2 Bg4 Qe1 Qd7 h3 Bxh3 gxh3 Qxh3 Nc3 Ng4 Nf3 exf3 d6 Qh2#';
const trickPin = fork('His pieces are all at home or stepping back. Which piece comes out?',
  ['c8g4', 'Bishop out, at his queen', 'You bring a piece and he has to move his queen again. That is a free move for you.'],
  ['f8e8', 'Rook behind the pawn', 'Good too. It holds your strong pawn. But his queen gets to pick her own square.'],
  ['c5f2', 'Take on f2 with the bishop', 'One pawn for a bishop. His rook takes back, and he stands better than before.']);
const trickBlow = fork('He kicks your bishop with a pawn. Your queen stands behind the bishop. What do you play?',
  ['g4h3', 'Bishop takes the pawn', 'If he takes back, your queen comes in on h3. His king is bare, and his own pieces stand in the way of each other.'],
  ['f8e8', 'Bring the rook first', 'Strong too. The bishop is still ready to take on h3 next move.'],
  ['g4h5', 'Step back', 'He gets out of trouble with one pawn move. You had three pieces ready and did not use them.']);

const PIECE = 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 cxd5 exd5 Nxd5 Nxd5 Bxd8 Bb4+ Qd2 Kxd8 e3 Bxd2+ Kxd2 Ke7 Bc4 N7f6 Bxd5 Nxd5 Rc1 c6 Nf3 Rd8 Ne5 f6 Nd3 Bf5 Nc5 b6 Nb3 a5';
const pieceBack = fork('You have your bishop on b4, and his queen has to block. How do you cash in?',
  ['e8d8', 'King takes the bishop', 'His queen is pinned and cannot run. You take the bishop first and the queen next move.'],
  ['b4d2', 'Take the queen first', 'It comes to the same thing. After his king takes back, you take the bishop on d8.'],
  ['e8g8', 'Castle first', 'His bishop walks away from d8, and now you are the one who lost material.']);

const HUNT = 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 Bg4 h3 Bh5 g4 Bg6 Ne5 c6 h4 h5 Nxg6 fxg6 g5 Nd5 Bd3 Kf7 Qf3+ Ke8 Bxg6+ Kd8 O-O Nxc3 bxc3 Qxc3 Qxc3 Nd7 Rb1 b6';
const huntWeak = fork('His pawns by the king are broken. How do you use that?',
  ['g4g5', 'Push at his knight first', 'The knight has to jump, and your own pawn is out of danger. Next the bishop comes to d3 and hits the weak pawn.'],
  ['f1d3', 'Bishop to d3, at the weak pawn', 'Strong as well. You win the pawn, but he gets to open a line for his rook.'],
  ['g4h5', 'Take his pawn right away', 'He takes back, and his rook comes to life on the open line. You helped him.']);
const huntTake = fork('He grabbed a pawn with his queen. Look at his last move. What did he forget?',
  ['f3c3', 'Take his queen', 'Your queen looked at that square all along, and nothing of his guards it. A greedy queen is an easy target.'],
  ['f3f7', 'Go for his king', 'It still wins. But a free queen on the board is worth more than any attack.'],
  ['c1f4', 'Bring one more piece', 'Now it is his turn, and he takes yours. The two queens looked at each other the whole time.']);

export const WHOLE = [
  whole('y-london', 'The London, from move one to mate', 'w', LONDON, [
    'You are White, in the setup you can play against anything. He plays normal moves and one slow one.', 'Get every piece out, then put a knight on e5. Your bishop, queen and rook all point at h7.', 'Do not start the attack too early. If you go to g5 before he is tied up, he just kicks you out.',
  ], [
    [8, 'You set up, he sets up. Then he offers to trade bishops.', fork('His bishop looks at yours. Trade, or something else?',
      ['f4g3', 'Step back and keep looking', 'If he takes, your rook gets the open line to his king for free.'],
      ['f4d6', 'Take it', 'A normal trade. It is level, and you lose the open line you could have had.'],
      ['g2g3', 'Hold it with a pawn', 'He takes, and your pawns are broken. The long line to your rook is weak from now on.'], { soft: true })],
    [12, 'He castles, you bring your other bishop, and he takes on g3.', fork('How do you take back?',
      ['h2g3', 'With the h-pawn', 'The rook on h1 wakes up without moving. It looks straight down at his king.'],
      ['f2g3', 'With the f-pawn', 'It is playable, but your rook stays asleep and your center gets weak.'],
      ['d3h7', 'First take on h7', 'Too soon. His knight and his king both guard it, and you have nothing behind it yet.'])],
    [16, 'You bring your last knight. He gets ready to bring a bishop out the slow way.', londonBreak],
    [20, 'He trades knights. Your pawn on e5 now hits his other knight, so it moves.', londonHit],
    [22, 'You take, with check. His king has to step into the corner, right on the line of your rook.', finish(22, 29, ['Move the bishop away, and the rook gives check by itself. Pick the square e4.', 'He went back. Now give the rook, with check. He has to take it.', 'The queen comes with check, and he has one square.', 'And the end.'], 'Checkmate. The bishop, the rook and the queen each did one job.')],
  ], (at, all) => [turned(londonBreak(at(16)), { say: 'You are Black. He played a slow pawn move, and your pieces look at his king. What now?' }), turned(londonHit(at(20)), { say: 'You are Black. His knight just left your bishop alone with h2. What do you do?' }), line(at(20), all.slice(20, 29), 'From memory. Take on h7 and finish the game.', 'Checkmate. The whole attack, by yourself.')]),

  whole('y-greedy', 'He takes a pawn and never castles', 'w', GREEDY, [
    'You are White, in the Italian. He plays two slow pawn moves, and then he takes a pawn he should have left alone.', 'Castle, open the middle, and put your rook on the line where his king stands.', 'You are a pawn behind for a while. That is fine as long as every move of yours makes a threat.',
  ], [
    [8, 'Normal moves. He plays a small pawn move on the side, you castle, he plays another one.', fork('He gave you time. What do you do with it?',
      ['c2c3', 'Get ready for the center', 'Next you push to d4, and if he takes, you take back with a pawn. Then you have two pawns in the middle.'],
      ['f1e1', 'Rook to the middle', 'It is a good square. You will want the center push very soon anyway.'],
      ['f3g5', 'Knight to g5 at f7', 'He already has a pawn on h6. It just takes your knight.'])],
    [14, 'You push, pawns come off, and he grabs one with his knight.', greedyPin],
    [16, 'Your rook pins the knight. He guards it with a pawn.', greedyTake],
    [22, 'He took back, your knight hit two things, and you won the knight with check. He blocks.', fork('You have your piece back and the open line. How do you keep going?',
      ['d4d5', 'Push the pawn at his knight', 'He has to move it, and he still cannot castle in peace. Every move of yours comes with a threat.'],
      ['c1f4', 'Bring the last bishop', 'A good, calm move. But he castles, and his king is out of trouble.'],
      ['e4e7', 'Give the rook for the bishop', 'He takes back with the knight, and your attack has run out of pieces.'])],
    [24, 'His knight runs to the side.', fork('That knight stands alone on the edge. What do you see?',
      ['d1a4', 'Queen check', 'Check and the knight, at the same time. He has to answer the check first.'],
      ['c1d2', 'Bishop behind your own knight', 'Your knight can now jump away and open a line to his. Strong, but he gets one move to save himself.'],
      ['e4a4', 'Rook over to hit it', 'You leave the open line, he castles, and all your pressure is gone.'])],
    [26, 'Queen check. He blocks with a pawn, and that opens the line from his queen to the knight.', finish(26, 29, ['His queen guards the knight. Push your pawn at her and at the bishop, all at once.', 'She took it. And now nobody guards the knight.'], 'A whole knight ahead, with his king only now getting safe.')],
    [30, 'He finally castles.', fork('You are a knight ahead, and he is safe for now. How do you play on?',
      ['c1f4', 'Last bishop out, at his queen', 'Every piece plays, and he has to move the queen again. From here you trade pieces, and the extra knight wins.'],
      ['c1e3', 'Last bishop out, in the middle', 'Good and safe. It just does not ask him anything.'],
      ['c1g5', 'Bishop to g5, at his bishop', 'He has a pawn on h6. It takes your bishop, and you gave the piece right back.'])],
  ], (at) => [turned(greedyPin(at(14)), { say: 'You are Black. He took a pawn, and his king is still in the middle. How do you punish it?' }), turned(greedyTake(at(16)), { say: 'You are Black. His pawn guards the pinned knight and hits your bishop. Now what?' })]),

  whole('y-trick', 'Black against the early knight jump', 'b', TRICK, [
    'You are Black. He brings a knight to g5 on move four and hits f7. A lot of players at 900 do this.', 'Hit back in the middle, let him have the pawn, and use the time. He moves the same knight again and again.', 'Do not try to win the pawn back right away. That is what he hopes for.',
  ], [
    [7, 'Normal moves, and then his knight jumps to g5.', fork('Bishop and knight both look at f7. What do you do?',
      ['d7d5', 'Push in the middle', 'It blocks the bishop, opens your own bishop, and he has to take.'],
      ['f8c5', 'Bishop out, and let him take', 'A wild gamble that some players love. You need to know it well.'],
      ['h7h6', 'Kick the knight', 'It takes on f7 and hits your queen and your rook. That is what he wanted.'])],
    [9, 'He takes the pawn.', fork('His pawn looks at your knight. What now?',
      ['c6a5', 'Knight to the side, at the bishop', 'You do not take back. His bishop has to move or he has to guard it, and you win time.'],
      ['c6d4', 'Knight into the middle', 'Also playable. It is sharper, and you have to know the next few moves.'],
      ['f6d5', 'Take back with the knight', 'He gives a knight on f7, and your king has to come out to the middle to hold things together.'])],
    [11, 'He guards the bishop with a pawn.', fork('His knight on g5 has only one way back. Which move uses that?',
      ['h7h6', 'Kick it now', 'It has to go back to f3, and there your next pawn move hits it again.'],
      ['f8d6', 'Bring a bishop', 'A fine move. The kick can wait a move, and he uses that move too.'],
      ['f6d5', 'Take the pawn', 'His queen comes to f3 or h5, and f7 falls after all.'])],
    [13, 'It goes back.', fork('And now?',
      ['e5e4', 'Push at the knight again', 'You hit it once more. If his pawn takes, nobody guards his bishop any more, and your knight wins it.'],
      ['a5c4', 'Take the bishop', 'You get the two bishops, but the push was stronger with his pieces still in each other\'s way.'],
      ['f6d5', 'Take the pawn', 'His knight takes your center pawn. He is a pawn ahead, and his pieces stand well.'])],
    [21, 'You trade, castle, and he steps back with the knight once more.', trickPin],
    [25, 'His queen steps to the side, yours comes out behind the bishop, and he pushes a pawn at it.', trickBlow],
    [29, 'You took the pawn, he took the bishop, and your queen came in. He brings a knight out, far away from his king.', finish(29, 34, ['Your queen looks at h2. Which piece can look at it too?', 'He tries to guard h2 with a knight. Take it.', 'Only his king guards h2 now, and your knight looks at it too.'], 'Checkmate. His queen, his rooks and his bishop never got to help.')],
  ], (at) => [turned(trickBlow(at(25)), { say: 'You are White this time. He kicks your bishop, and your queen stands behind it. What now?' }), line(after(book(`${TRICK.split(' ').slice(0, 26).join(' ')} Nb3`)), ['d7g4', 'b3c5', 'g4g2'], 'This time he did not take your bishop. He went for the other one. Finish him.', 'Checkmate. The bishop on h3 held the queen up.'), turned(trickPin(at(21)), { say: 'You are White. His knight stepped back again. Which piece comes out?' })]),

  whole('y-piece', 'Win a piece, then win the game', 'b', PIECE, [
    'You are Black against the queen pawn. He falls for an old trap, and you are a knight ahead with no queens on the board.', 'A piece ahead means: king safe, rooks out, trade pieces, not pawns. Then your extra piece eats his pawns.', 'Do not go for a quick mate. Nothing is wrong with winning slowly.',
  ], [
    [7, 'Queen pawn, center pawns, and he pins your knight.', fork('How do you answer the pin?',
      ['b8d7', 'Guard it with the other knight', 'Solid. And there is a trap in it: the pin is not as strong as it looks.'],
      ['f8e7', 'Bishop in between', 'The most normal move there is. The pin is gone.'],
      ['h7h6', 'Chase the bishop with a pawn', 'It takes your knight, your queen takes back, and nobody guards d5 well enough. A pawn is gone.'])],
    [11, 'He takes, you take back, and he takes your pawn. He thinks your knight cannot move.', (fen, all) => line(fen, all.slice(11, 14), 'Look at the check you will have on b4. Take the knight anyway, and let him have the queen.', 'He has to put his own queen in the way.')],
    [15, 'He takes your queen, you check, and his queen has to block.', pieceBack],
    [19, 'You get the queen back. No more queens, and you are a knight ahead.', fork('No queens on the board, and your king is in the middle. What do you do with it?',
      ['d8e7', 'One step, and make room', 'Without queens the king is safe in the middle, and it helps. Your rooks can now come out.'],
      ['h8e8', 'Rook to the open line', 'Good. The rook had to come there anyway.'],
      ['d5e3', 'Take the pawn with the knight', 'His pawn takes back. You gave your whole extra piece for two pawns at best.'])],
    [29, 'Pieces come off, which helps you. His knight takes a strong square.', fork('His knight on e5 is his only good piece. What do you do?',
      ['f7f6', 'Send it away with a pawn', 'It has to go, and your pawns stay healthy. You take his good square back.'],
      ['c8e6', 'Bring your bishop first', 'Good as well. The knight can be chased next move.'],
      ['b7b6', 'Push the b-pawn', 'Now nothing guards c6. His knight takes there with check, and it hits your rook as well.'])],
    [35, 'You chase it around, and he has nothing to do.', () => game('8/6pp/2p2p2/pp1nk3/8/3K1P2/P5PP/8 b - - 0 1', 'win', 26, 'Twenty moves later. You traded the rooks, and your knight ate some pawns. Now make a queen.', 'Won. A piece ahead and no hurry.')],
  ], (at) => [turned(pieceBack(at(15)), { say: 'You are White this time. Your bishop checks, and his queen has to block. How do you cash in?' }), line(at(11), book(PIECE).slice(11, 16), 'From memory. He took the pawn. Win the piece.', 'A whole piece ahead by move eight.')]),

  whole('y-hunt', 'Chase the bishop, open the king', 'w', HUNT, [
    'You are White. He brings his queen out on move two. You see this opening all the time at 900.', 'Hit the queen with a knight, then chase his bishop with your pawns. It ends up with nowhere good to go.', 'You are pushing the pawns in front of your own king. It only works because he is busy the whole time.',
  ], [
    [4, 'He offers a trade in the middle, and his queen takes back.', fork('His queen is out early. What is the best answer?',
      ['b1c3', 'Knight out, at the queen', 'You bring a piece, and he has to move the queen again. That is a free move.'],
      ['d2d4', 'Center pawn first', 'Good too. The queen gets one quiet move, and then you hit her.'],
      ['d1f3', 'Offer to trade queens', 'He takes, and all your extra time is gone. When you are faster, keep the queens.'])],
    [10, 'You build a center, and he pins your knight.', fork('What do you do about the pin?',
      ['h2h3', 'Ask the bishop what it wants', 'It takes, and you have two bishops. Or it steps back, and you keep chasing.'],
      ['f1e2', 'Break the pin quietly', 'Always fine. But he gets to keep his good bishop where it is.'],
      ['f1c4', 'Bring the other bishop', 'He plays a small pawn move and keeps the pin. You did not solve anything.'])],
    [14, 'It steps back, and you chase it once more with the g-pawn.', fork('His bishop has one line left. What now?',
      ['f3e5', 'Knight into the middle', 'It looks at the bishop and at f7. And with your next pawn push you try to trap the bishop.'],
      ['f1g2', 'Bishop on the long line', 'A good square. But he gets a moment to sort out his bishop.'],
      ['g4g5', 'Push at the knight', 'The knight finds a better square, and your pawns are too far from home.'])],
    [18, 'He makes room for his queen. You push at the bishop, and he stops you with a pawn.', fork('His bishop is stuck behind his pawns. How do you use that?',
      ['e5g6', 'Take it now', 'He has to take back with the f-pawn, and there is a big hole next to his king.'],
      ['g4g5', 'Push past first', 'Good too. The knight has to move, and you can still take the bishop later.'],
      ['g4h5', 'Take the pawn', 'His pieces come alive. The knight and the rook both look at your open king side.'])],
    [20, 'He takes back with the pawn toward the side.', huntWeak],
    [26, 'His king tries to guard the pawn. You came with the bishop, and then with the queen, check.', fork('His king had to go back. What is ready to be taken?',
      ['d3g6', 'The pawn, with check', 'You win the pawn, and his king has to keep running.'],
      ['c1d2', 'Bring the last piece', 'Also winning. Your pieces are all out, and his are all asleep.'],
      ['f3f7', 'Queen check, right next to him', 'Nothing of yours guards that square. His king just takes her.'])],
    [32, 'He steps aside, you castle, and he grabs pawns with his queen.', huntTake],
    [36, 'His queen is gone. He brings his last pieces.', (fen) => game(fen, 'win', 30, 'You are a queen ahead, and his king has no home. Finish it, and keep your queen safe.', 'Won. It all started with a queen on move two.')],
  ], (at) => [turned(huntWeak(at(20)), { say: 'You are Black this time. His pawns by the king are broken. How do you use that?' }), turned(huntTake(at(32)), { say: 'You are Black. He grabbed a pawn with his queen. What did he forget?' })]),
];
