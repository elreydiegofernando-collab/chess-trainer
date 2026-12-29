// What to do when the opening is over: one plan for each opening, for both colors.
import { idea, plan, line, lesson, after, book, turned } from './steps.js';

// now: the moves up to the moment the opening ends. go: the plan, your moves and his. says: one sentence for each of your moves.
function next(id, name, now, about, say, options, go, says, ok, again) {
  const moves = book(now), fen = after(moves), list = book(`${now} ${go}`).slice(moves.length), q = plan(fen, say, options);
  return lesson(id, name, [idea(...about), q, line(fen, list, says[0], ok, { says })], [turned(q, { say: again }), line(fen, list, 'From memory. Play the plan.', ok)], { big: fen });
}
const LIST = [
  next('m-italian', 'After the Italian', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6 Bb3 Ba7 h3 h6 Nbd2 Re8', [
    'Everything is out and nothing is open. Your knight on d2 does not do much there.', 'Walk that knight over to his king: f1, then g3, then f5. He has no easy way to stop it.', 'Push the center pawn only when your pieces are ready. Too early, and your e-pawn hangs.',
  ], 'You castled, he castled. What is the plan now?', [
    ['best', 'd2f1', 'Start the knight walk', 'From f1 it goes to g3 and looks at f5, right next to his king. And your bishop on c1 can see again.'],
    ['also', 'a2a4', 'Take room on the side', 'It stops his pawns there. Good, but the knight still needs a job.'],
    ['risky', 'f3g5', 'Jump at his king now', 'His pawn just takes it. One piece alone is not an attack.'],
  ], 'Nf1 Be6 Ng3 Qd7 Bc2', ['The knight steps back to go forward.', 'Now it looks at f5.', 'He wants to trade your bishop. Keep it, it guards the center from here.'], 'Your knight is next to his king, and the center push is ready.', 'You are Black, with the same setup. What do you do with the knight on d7?'),
  next('m-london', 'After the London', 'd4 d5 Bf4 Nf6 e3 e6 Nf3 Bd6 Bg3 O-O Bd3 c5 c3 b6 Nbd2 Bb7', [
    'Your bishop on d3 looks at h7, and the square e5 is waiting for a knight.', 'Knight to e5, pawn to f4 behind it, queen to f3. Every London attack looks like this.', 'Do not push the edge pawn while his bishop can take on g3. Your pawns get broken.',
  ], 'Your pieces are out. How do you start the attack?', [
    ['best', 'f3e5', 'Knight into the middle', 'It sits in his half, and a pawn on f4 will hold it there. If he takes, the pawn takes back and his knight has to run.'],
    ['also', 'g3d6', 'Trade the bishops first', 'Simple and good. His queen comes out a little, and you still get e5 later.'],
    ['risky', 'h2h4', 'Run the edge pawn', 'He takes on g3. You have to take back with the pawn in front of your king, and e3 is weak for good.'],
  ], 'Ne5 Qc7 f4 Nc6 Qf3', ['Knight to the best square on the board.', 'Hold it there with the pawn.', 'Now the queen joins. She looks at his king side.'], 'Knight, bishop and queen are all pointing at his king. This is the London you want.', 'You are Black, with the London pieces. How do you start?'),
  next('m-scotch', 'After the Scotch', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nc3 Bb4 Nxc6 bxc6 Bd3 d5 exd5 cxd5 O-O O-O', [
    'The middle is open, both kings are safe, and his knight guards his king alone.', 'Pin that knight, bring the queen to f3, then the rook to the open line. Every move leans on f6.', 'His center pawn looks free. Count first: his knight and his queen both guard it.',
  ], 'The board is open. Where do your pieces go?', [
    ['best', 'c1g5', 'Pin the knight', 'It guards his king and his center pawn. Now it cannot move without losing the queen.'],
    ['also', 'h2h3', 'Keep his bishop away from g4', 'Useful and safe. The pin comes next.'],
    ['risky', 'c3d5', 'Take the pawn', 'He takes back. You gave a knight for a pawn.'],
  ], 'Bg5 c6 Qf3 Be7 Rae1', ['Pin it.', 'Queen to the same knight.', 'The last piece takes the open line.'], 'All your pieces are out, and all of them look at his king side.', 'You are Black in the open middle. What do you do about his knight?'),
  next('m-qg', 'After the Queen\'s Gambit', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7 cxd5 exd5 Bd3 c6 Qc2 Re8 O-O Nf8', [
    'You traded in the middle. His pawns are on c6 and d5, yours on d4 and e3.', 'You have two plans: push in the middle with e4, or push the b-pawn at c6. Pick one and put the rooks there first.', 'The push comes last, not first. Rooks before pawns.',
  ], 'You want to push the e-pawn one day. What comes first?', [
    ['best', 'a1e1', 'Rook behind the pawn', 'When it goes to e4, the rook is already behind it, and the line opens for you.'],
    ['also', 'a1b1', 'Rook to the other side', 'That is the second plan: push the b-pawn at his pawns. Just as good.'],
    ['risky', 'e3e4', 'Push it now', 'The right idea at the wrong time. He takes, and the pawn you leave behind falls.'],
  ], 'Rae1 Be6 Ne5 N6d7 Bxe7 Rxe7 f4', ['The rook goes behind the pawn.', 'Knight to the best square.', 'Trade. His good bishop is gone.', 'Hold the knight there. Now you attack.'], 'You have the middle and a strong knight, and your king side pawns are ready to roll.', 'You are Black, with the same pawns. The e-pawn wants to go. What comes first?'),
  next('m-french', 'After the French', 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Bd7 Be2 Nge7 O-O Ng6', [
    'Your pawns point at his king side, and his knight sits on g6.', 'You have more room, so do not trade. Take squares away from his pieces, then push them back.', 'You want to push the h-pawn at the knight. First make sure he cannot just take it.',
  ], 'His knight on g6 looks at f4 and h4. What do you do about it?', [
    ['best', 'g2g3', 'Take both squares away', 'Now that knight has nowhere to go, and your h-pawn can come and hit it.'],
    ['also', 'f1e1', 'Rook behind the strong pawn', 'It guards your front pawn before he can pile up on it. Solid.'],
    ['risky', 'h2h4', 'Hit the knight now', 'The knight just takes the pawn. You had to guard that square first.'],
  ], 'g3 Be7 h4 O-O h5 Nh8 Bd3', ['Close the door.', 'Now the pawn is guarded. Go.', 'Hit it. Look where it has to go.', 'And the bishop looks at his king.'], 'His knight stands in the corner behind his own king. You play with one piece more.', 'You are Black. His knight on g3 wants to jump in. What do you do?'),
  next('m-caro', 'After the Caro-Kann', 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 Be3 Nd7 O-O Ne7', [
    'His king is still in the middle, and his pieces trip over each other.', 'You are ahead in getting ready, so open the board now. Every open line helps the side that has castled.', 'Chasing his bishop with your king side pawns looks strong. But those pawns guard your king.',
  ], 'You castled and he did not. What do you play?', [
    ['best', 'c2c4', 'Open the middle', 'His king is still there. If he takes, your pieces come out and hit the pawn, and the lines are open.'],
    ['also', 'b1d2', 'Bring the last knight', 'Good too. But the more time he gets, the closer he is to castling.'],
    ['risky', 'g2g4', 'Chase the bishop', 'It steps back and stands well. The holes next to your king stay.'],
  ], 'c4 dxc4 Na3 Nd5 Nxc4', ['Open it.', 'Do not hurry. The knight comes out and hits the pawn.', 'You have it back, and the knight stands great.'], 'Every piece of yours is in the game, and his king is still in the middle.', 'You are Black and you castled first. What do you play?'),
  next('m-scandi', 'After the Scandinavian', 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6 Bc4 Bf5 Bd2 e6 Nd5 Qd8 Nxf6+ Qxf6 Qe2 Nd7', [
    'You have more room, and his queen stands where your pieces can hit her.', 'Castle long and use your king side pawns. They win time every time they hit his bishop or his queen.', 'Look what guards the square before you push a pawn there.',
  ], 'You still have to castle. Which side, and why?', [
    ['best', 'e1c1', 'Long', 'The rook lands behind your center pawn, and the pawns on the other side are free to run.'],
    ['also', 'd2g5', 'Hit the queen first', 'She has to move, and you win time. Then castle.'],
    ['risky', 'g2g4', 'Hit the bishop right now', 'His bishop takes the pawn. Nothing of yours guards that square.'],
  ], 'O-O-O Be7 h3 h6 g4 Bh7 h4', ['Long. The rook is in the game at once.', 'Guard the square first.', 'Now it works.', 'And the next one. His bishop has to worry again.'], 'Your pawns take his side of the board, and your king is far away from it.', 'You are Black. Which side do you castle, and why?'),
  next('m-dragon', 'When he hides behind g7', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6 Bc4 Bd7 O-O-O Rc8 Bb3 Ne5', [
    'He castled behind a bishop on g7. You castled on the other side.', 'Make your king safe with one step, then open the h-line: push the pawn, trade it, and your rook looks right at his king.', 'It is a race. He comes at your king too, so every move has to count.',
  ], 'Both of you attack. What is your next move?', [
    ['best', 'c1b1', 'King one step over', 'One quiet move, and his rook on the open line hits nothing. Now you can attack with a free head.'],
    ['also', 'h2h4', 'Go with the pawn', 'It opens the line for your rook. Just as good, but then you have to know the sharp lines.'],
    ['risky', 'c3d5', 'Jump into the middle', 'It looks big, but he trades it and your attack stops. The race needs open lines, not trades.'],
  ], 'Kb1 Nc4 Bxc4 Rxc4 h4', ['One safe step first.', 'His knight came close. Take it, it is his best attacker.', 'Now go. The pawn opens the line for your rook.'], 'Your king is safe, his best attacker is gone, and your pawn is running.', 'You are Black, and his king hides behind g2. What is your next move?'),
  next('m-twok', 'After the Italian, as Black', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6 Bb3', [
    'It is all even. He wants to push in the middle or jump to g5.', 'Take his good squares away first. Then finish with the bishop to e6 and trade his best attacker.', 'Do not open the middle while his rook stands on the e-line and yours does not.',
  ], 'You are Black. All even. What is a good quiet move?', [
    ['best', 'h7h6', 'Nobody comes to g5', 'No pin and no knight next to your king. Now your bishop can go to e6 in peace.'],
    ['also', 'c5a7', 'Bishop to its house', 'Nothing can hit it there, and it stays on the good line. You play h6 next.'],
    ['risky', 'd6d5', 'Open the middle', 'He takes, and his rook looks at your e-pawn. You cannot guard it well.'],
  ], 'h6 Nbd2 Ba7 Nf1 Be6', ['Keep g5 closed.', 'Bishop to a safe house, on the same good line.', 'Offer the trade. If he takes, you get an open line for your rook.'], 'No holes, and his best attacker is about to go.', 'You are White this time, with the same quiet setup. What do you play?'),
  next('m-span', 'After the Spanish, as Black', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3', [
    'His bishop on b3 looks at your king. Your c-pawn stands behind your own knight.', 'Knight to a5 does two jobs: it hits the bishop, and it lets the c-pawn go to c5.', 'His center pawn looks free. It is not. His rook is on that line.',
  ], 'You are Black. How do you get room?', [
    ['best', 'c6a5', 'Knight to the edge, at his bishop', 'It is not staying there. The bishop has to leave, and your c-pawn gets to play.'],
    ['also', 'c8b7', 'Bishop to the long line', 'It looks at his center pawn. A good, normal move.'],
    ['risky', 'f6e4', 'Take the center pawn', 'His rook takes the knight. The pawn had a guard all along.'],
  ], 'Na5 Bc2 c5 d4 Qc7', ['Hit the bishop.', 'And here comes the pawn.', 'Queen behind it, and she guards the middle.'], 'You have as much of the middle as he does. This is played by the best in the world.', 'You are White now, and his bishop looks at your king. How do you get room?'),
  next('m-qgd', 'After the Queen\'s Gambit, as Black', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7 Rc1 c6 Bd3', [
    'You are solid but cramped, and the bishop on c8 has no way out.', 'Trade pieces when you have little room. Wait until his bishop has moved, then take on c4, so it has to move twice.', 'After the trades, push the e-pawn. That is what lets your bishop out.',
  ], 'You are Black. His bishop just moved to d3. What do you play?', [
    ['best', 'd5c4', 'Take now', 'His bishop needs a second move to take back. You waited for exactly this.'],
    ['also', 'h7h6', 'Ask the other bishop first', 'Also good. You can still take on c4 next.'],
    ['risky', 'f6e4', 'Jump into the middle', 'He takes twice there and you are a pawn down.'],
  ], 'dxc4 Bxc4 Nd5 Bxe7 Qxe7 O-O Nxc3 Rxc3 e5', ['Take, now that his bishop has moved.', 'Offer a trade.', 'One pair gone. More room for you.', 'And another one.', 'Now the push. Your last bishop can come out.'], 'You had no room, and three trades later everything is easy.', 'You are White now, and he played his bishop to d6. What do you play?'),
  next('m-kid', 'After the King\'s Indian', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7 Ne1 Nd7 Nd3', [
    'The middle is locked. Your pawns point at his king, his point at your other side.', 'Push where your pawns point: f5, then f4, then g5. He is faster over there, but his king is the one in danger.', 'Keep your pieces out of the way of your own pawns.',
  ], 'You are Black, and the middle is locked. Where do you play?', [
    ['best', 'f7f5', 'Push at his king', 'Your knight stepped back for exactly this. The pawns come first, and the pieces follow.'],
    ['also', 'a7a5', 'Slow him down first', 'It makes his push over there harder. Then you go with the f-pawn.'],
    ['risky', 'd7f6', 'Knight back', 'Now it stands in front of the pawn that wants to run.'],
  ], 'f5 Bd2 Nf6 f3 f4', ['Go. The f-pawn runs at his king.', 'Now the knight may come back. The pawn is already past it.', 'And one more. Next comes the g-pawn.'], 'Your pawns roll at his king, and he has to be very exact on the other side.', 'You are White here, and the middle is locked. Where do you play?'),
];
export const PLANS = [{ name: 'After the opening', about: 'Everything is out. Now what? One plan for each opening, so you never have to guess.', open: true, lessons: LIST.map((l) => ({ ...l, fen: l.big })) }];
