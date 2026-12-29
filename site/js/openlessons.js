// Opening lessons: what to play in the first moves, and the reason for every one of them.
// Each lesson plays the moves with you, asks what comes next, and then asks for the moves from memory.
import { idea, plan, line, lesson, go } from './steps.js';
import { PLANS } from './plans.js';

// start: what is already on the board. mine: the moves, yours first. says: the reason for each of yours.
function opening(id, name, start, moves, says, think, ok, ask) {
  const fen = go(start), list = moves.split(' '), next = go(`${start} ${moves} ${ask.reply || ''}`);
  const q = plan(ask.fen || next, ask.say, ask.options, ask.soft ? { soft: true } : {}), again = line(fen, list, 'Now from memory. Play the same moves.', ok);
  return lesson(id, name, [idea(...think), line(fen, list, says[0], ok, { says }), q], [again, { ...q, say: ask.again || 'Same spot. Which one was it, and why?' }]);
}

const WHITE = [
  opening('o-italian', 'The Italian', '', 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6 e1g1', [
    'You are White. King pawn two steps. It takes the middle and opens lines for your queen and bishop.',
    'Knight out, and it hits his pawn right away.',
    'Bishop to c4. It looks at f7, the spot only his king guards.',
    'A small step. It helps you push in the middle later, and gives the bishop a way back.',
    'Guard your center pawn. Now nothing of yours is loose.',
    'Castle. Your king is safe and your rook is in the game.',
  ], ['You play the king pawn, and he answers with his.', 'Every move brings out a piece or helps the middle. You are castled by move six, and nothing is hanging.', 'Do not rush at f7 with two pieces. First get everybody out.'], 'You are out, safe and ready. That is a good opening.', {
    reply: 'e8g8', say: 'You both castled. What now?', options: [
      ['best', 'h2h3', 'Keep his bishop off g4', 'His bishop wanted to pin your knight. One small move, and the king gets some air too.'],
      ['also', 'b1d2', 'Bring out the last knight', 'It has not moved yet. It can go to f1 and then to the king side.'],
      ['risky', 'f3g5', 'Jump at f7', 'He castled, so his rook guards it. He kicks the knight, and you lost two moves.'],
    ] }),
  opening('o-scotch', 'The Scotch: open it up', '', 'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 g8f6 b1c3 f8b4 d4c6 b7c6 f1d3', [
    'You are White. King pawn two steps.',
    'Knight out at his pawn.',
    'Open the middle right away. Both your bishops get free lines.',
    'Take back with the knight. It stands strong in the middle.',
    'He hits your pawn, so guard it with a new piece.',
    'His bishop pinned that guard, so take on c6 first. Now nothing of yours is hit.',
    'Bishop out, behind the pawn. You castle next.',
  ], ['You want open lines and quick piece play instead of a slow fight.', 'The middle opens on move three, so the side that brings pieces out faster is better. That is you.', 'Open positions punish slow moves. No edge pawn pushes here.'], 'Open lines for both bishops, and you castle next.', {
    reply: 'd7d5', say: 'He hits your center pawn. What do you play?', options: [
      ['best', 'e4d5', 'Take it', 'You decide how the middle opens, and his pawns stay split.'],
      ['also', 'c1d2', 'Bishop down, and the pin is gone', 'Now your knight really guards that pawn. Calm and fine.'],
      ['risky', 'f2f3', 'Guard it with a pawn', 'It opens a line at your own king before you castled.'],
    ] }),
  opening('o-london', 'The London: one setup for every game', '', 'd2d4 d7d5 c1f4 g8f6 e2e3 c7c5 c2c3 b8c6 b1d2 e7e6 g1f3 f8d6 f4g3', [
    'You are White. Queen pawn two steps.',
    'Bishop out first, before your own pawns close it in.',
    'A small step that holds the center pawn and opens the other bishop.',
    'Now your center pawn has two pawn guards. He cannot break it.',
    'Knight out. From here it can go to the middle later.',
    'The other knight. It watches the e5 square.',
    'He offers a bishop trade. Step back, and if he takes, your edge pawn opens a line for the rook.',
  ], ['You want the same first moves in every game, so you save your clock.', 'Your pawns make a triangle that is hard to break, and your bishop is outside of it. Great for 10-minute games.', 'Same moves does not mean no looking. If he hits something, stop and answer it.'], 'The London wall. You know where everybody goes.', {
    reply: 'e8g8', say: 'He castled. What comes next?', options: [
      ['best', 'f1d3', 'Bishop at his king', 'It looks right at h7. Later the queen and a knight join it.'],
      ['also', 'f1b5', 'Bishop at his knight', 'That knight fights for the e5 square, so leaning on it is a good idea too.'],
      ['risky', 'h2h4', 'Run at his king now', 'He takes the bishop, and your pawns and your king are both open. You are not ready.'],
    ] }),
  opening('o-sicilian', 'When he plays the c-pawn', 'e2e4 c7c5', 'g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6 c1e3', [
    'He did not copy you. He hits the middle from the side. Bring the knight out first.',
    'Now open the middle. You are ahead in pieces, so open is good for you.',
    'Take back with the knight. It owns the middle.',
    'He hits your pawn. Guard it with the other knight.',
    'Bishop out. Next come the queen and castling long, or a calm castle on the king side.',
  ], ['You play the king pawn, and he answers with the c-pawn. That is the Sicilian.', 'He gives you more room and faster pieces, and hopes for play on the c-line. So use the speed.', 'Do not sit still. If nothing happens, his side pawns take over later.'], 'More room, more pieces out. Now it is your job to use it.', {
    fen: go('e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6'), say: 'One move back. Three ideas. Which one would you play?', options: [
      ['best', 'c1e3', 'Bishop next to the knight', 'It backs up your best piece and clears the way to castle on either side.'],
      ['also', 'f1e2', 'Bishop out, castle next', 'Calm and very good. You can play this one without knowing any theory.'],
      ['risky', 'e4e5', 'Push at his knight', 'He takes it, and now your knight in the middle is hit too. The pawn is just gone.'],
    ] }),
  opening('o-french', 'When he plays a small step (e6)', 'e2e4 e7e6', 'd2d4 d7d5 e4e5 c7c5 c2c3 b8c6 g1f3 d8b6 a2a3', [
    'He took a small step, so take the whole middle.',
    'He hits your pawn. Push past. His bishop on c8 is now locked in.',
    'He hits the bottom of your chain, so hold it with a pawn.',
    'Knight out. It guards the same pawn again.',
    'He leans on b2 and d4. This small move gets ready to push your b-pawn and make him decide.',
  ], ['You play the king pawn, and he takes a small step with his. That is the French.', 'You get room on the king side and he gets a bad bishop. Your one job is to hold the d4 pawn.', 'Count the hits on d4 every move. When it falls, your whole chain falls.'], 'You have the space, and his bishop is still locked in.', {
    fen: go('e2e4 e7e6 d2d4 d7d5 e4e5 c7c5'), say: 'He hits your chain at the bottom. What do you play?', options: [
      ['best', 'c2c3', 'Hold it with a pawn', 'If he takes, you take back with this pawn, and the chain still stands.'],
      ['also', 'g1f3', 'Hold it with a knight', 'Playable. But when he takes, your chain is gone, and it is a different game.'],
      ['risky', 'b2b3', 'Guard the wrong thing', 'It does not help d4 at all, and he takes with a better game.'],
    ] }),
  opening('o-caro', 'When he plays c6', 'e2e4 c7c6', 'd2d4 d7d5 e4e5 c8f5 g1f3 e7e6 f1e2 c6c5 e1g1', [
    'He gets ready to hit your pawn. Take the whole middle.',
    'Push past. You have more room, and he has to find squares for his pieces.',
    'Do not chase his bishop. Knight out.',
    'Bishop out to a quiet square. Your king is about to be safe.',
    'He hits your middle. Castle first. Your pieces are ready for whatever he does.',
  ], ['You play the king pawn, and he answers with the c-pawn one step. That is the Caro-Kann.', 'His setup is solid, so you will not win fast. You take room, castle, and slowly push him back.', 'Do not throw pawns at his bishop before you castled. That is what he hopes for.'], 'Room, a safe king, and no weaknesses.', {
    fen: go('e2e4 c7c6 d2d4 d7d5 e4e5 c8f5 g1f3 e7e6 f1e2 c6c5'), say: 'He hits your middle. What do you play?', options: [
      ['best', 'e1g1', 'Castle', 'Nothing is lost. If he takes, your knight takes back and hits his bishop.'],
      ['also', 'c1e3', 'Bishop behind the pawn', 'It holds the middle with a piece. Strong too.'],
      ['risky', 'g2g4', 'Chase the bishop', 'He takes the pawn, and your king side is full of holes.'],
    ] }),
  opening('o-scandi', 'When his queen comes out early', 'e2e4 d7d5', 'e4d5 d8d5 b1c3 d5a5 d2d4 g8f6 g1f3 c8g4 h2h3', [
    'He hits your pawn on move one. Take it.',
    'His queen is out alone. Hit her with a new piece.',
    'She had to move again. Now take the middle.',
    'Knight out. You have two pieces and the middle, he has a queen on the edge.',
    'He pins your knight. Ask the bishop right away.',
  ], ['He answers your king pawn with the queen pawn, and takes back with the queen.', 'Each time you hit her with a new piece, you get a free move. After five moves you are far ahead.', 'She still hits things from the edge. Check what she looks at before you move a knight.'], 'You are a full move or two ahead, and it cost you nothing.', {
    fen: go('e2e4 d7d5 e4d5 d8d5 b1c3 d5a5 d2d4 g8f6 g1f3 c8g4'), say: 'He pins your knight to your queen. What do you play?', options: [
      ['best', 'h2h3', 'Ask the bishop', 'He has to take or run, and you gain time either way.'],
      ['also', 'f1e2', 'Break the pin with your bishop', 'Simple. Now the knight can move, and you castle next.'],
      ['risky', 'f3e5', 'Move the pinned knight', 'He takes your queen. The knight was the only thing in the way.'],
    ] }),
  opening('o-vienna', 'The Vienna', '', 'e2e4 e7e5 b1c3 g8f6 f2f4 d7d5 f4e5 f6e4 g1f3 f8e7 d2d4', [
    'You are White. King pawn two steps.',
    'The other knight first. Your f-pawn stays free, and that is the point.',
    'Now push it. You want his center pawn, and an open line for your rook.',
    'He hit back in the middle. Take his pawn.',
    'Knight out. It also stops his queen from checking you on h4.',
    'Take the middle. Your bishops are free, and you castle next.',
  ], ['You want to attack early, but with your king still covered.', 'The knight guards your pawn first, so the f-pawn can go without falling for the early checks.', 'Do not push the f-pawn before you looked at the check on h4.'], 'A strong middle and an open line for your rook.', {
    fen: go('e2e4 e7e5 b1c3 g8f6 f2f4 e5f4'), say: 'This time he took your pawn. What do you play?', options: [
      ['best', 'e4e5', 'Push at his knight', 'It has no good square but home. You are far ahead, and you win the pawn back later.'],
      ['also', 'f1c4', 'Bishop out', 'Playable. But the push was stronger, because he has to undo a move.'],
      ['risky', 'd2d3', 'Guard the pawn', 'Too slow. He keeps the pawn and gets out, and your king side is open for nothing.'],
    ] }),
  opening('o-kgambit', 'The King\'s Gambit', '', 'e2e4 e7e5 f2f4 e5f4 g1f3 d7d6 d2d4 g7g5 h2h4 g5g4 f3g1', [
    'You are White. King pawn two steps.',
    'Give a pawn to pull his away from the middle.',
    'Knight out. It stops the queen check on h4, so this move always comes first.',
    'Now the middle is all yours. That is what you paid for.',
    'He guards his extra pawn with another one. Break that chain at once.',
    'Back home. It looks odd, but his pawns are loose now, and you pick them up.',
  ], ['You want a wild game, and you do not mind being a pawn down.', 'You get the whole middle and an open line to f7. Players who want quiet hate it.', 'Your own king is open too. If you play slowly here, you are just worse.'], 'You have the middle, and his pawns are full of holes.', {
    fen: go('e2e4 e7e5 f2f4 e5f4'), say: 'He took the pawn. What comes first?', options: [
      ['best', 'g1f3', 'Knight out', 'No check on h4 any more, and a piece in the game.'],
      ['also', 'f1c4', 'Bishop at f7', 'Also played for 200 years. He can check you, and your king walks one step. It is fine if you know it.'],
      ['risky', 'g2g3', 'Get the pawn back at once', 'You open your own king even more, and he brings pieces out with threats.'],
    ] }),
  opening('o-qgambit', 'The Queen\'s Gambit', '', 'd2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7 e2e3 e8g8 g1f3', [
    'You are White. Queen pawn two steps.',
    'Offer the side pawn. You want to pull his center pawn away.',
    'Knight out. One more hit on his center.',
    'Pin his knight. It was guarding the center.',
    'Hold your own middle, and let the other bishop out.',
    'The last knight. Everything is ready, and nothing of yours is weak.',
  ], ['You want a strong middle and a long, steady press.', 'It is not a real gift. If he takes your pawn and tries to keep it, you win it back with a better game.', 'Do not rush to win the pawn back. Get your pieces out, and it falls by itself.'], 'Everybody has a job, and he has to defend.', {
    fen: go('d2d4 d7d5 c2c4 d5c4'), say: 'He took your side pawn. What do you play?', options: [
      ['best', 'g1f3', 'Knight out first', 'No hurry. The pawn cannot run away, and you stop him from hitting back in the middle.'],
      ['also', 'e2e3', 'Open your bishop at the pawn', 'Simple and good. The bishop takes the pawn next.'],
      ['risky', 'b2b3', 'Hit the pawn with a pawn', 'He takes that too, or hits your middle. You gave away more than you win back.'],
    ] }),
  opening('o-pirc', 'When he puts his bishop on g7', 'e2e4 d7d6', 'd2d4 g8f6 b1c3 g7g6 g1f3 f8g7 f1e2 e8g8 e1g1', [
    'He plays a small step and gives you the middle. Take it.',
    'He hits your pawn. Guard it with a knight.',
    'The other knight. No tricks needed.',
    'Bishop out, castle next.',
    'Castle. You have the middle and a safe king.',
  ], ['He lets you have the whole middle and waits behind it with a bishop on g7.', 'You have more room, so simple moves are enough. He has to find a way to break your middle.', 'Do not push further before your pieces are out. That is the mistake he waits for.'], 'All the space, no weak points.', {
    fen: go('e2e4 d7d6 d2d4 g8f6'), say: 'He hits your pawn with the knight. What do you play?', options: [
      ['best', 'b1c3', 'Guard it with a knight', 'A new piece, and your two pawns stay side by side.'],
      ['also', 'f1d3', 'Guard it with a bishop', 'Fine too. You castle quickly from here.'],
      ['risky', 'e4e5', 'Push at the knight', 'He takes, the queens come off, and your king cannot castle any more.'],
    ] }),
  opening('o-alekhine', 'When his knight attacks first', 'e2e4 g8f6', 'e4e5 f6d5 d2d4 d7d6 g1f3 g7g6 f1c4 d5b6 c4b3', [
    'He hits your pawn on move one. Push it, and the knight has to run.',
    'It stands in the middle, but it is alone. Take the space.',
    'He pokes at your pawn. Bring a knight to hold it.',
    'Bishop out, and the knight has to move again.',
    'Step back, and keep looking at f7.',
  ], ['He answers your king pawn with a knight. He wants you to push too many pawns.', 'His knight moves three times in the first moves. You use those moves to bring pieces out.', 'Two or three pawns forward are enough. After that, pieces.'], 'His knight ran around, and you got the middle.', {
    fen: go('e2e4 g8f6'), say: 'His knight hits your pawn. What do you play?', options: [
      ['best', 'e4e5', 'Push', 'The knight has to run, and you gain space with every step it takes.'],
      ['also', 'b1c3', 'Guard it', 'Calm and good. You go into a normal game.'],
      ['risky', 'f1c4', 'Bishop out, let him take', 'He takes, and the trick on f7 does not work. You get one pawn back and a bad middle.'],
    ] }),
  opening('o-petrov', 'When he copies your knight', 'e2e4 e7e5 g1f3 g8f6', 'f3e5 d7d6 e5f3 f6e4 d2d4 d6d5 f1d3', [
    'He did not guard his pawn. He hits yours instead. So take it.',
    'Now he hits your knight. Step back. This is the best square.',
    'He got his pawn back. Take the middle.',
    'Bishop out, at his knight. You castle next, and you are a move ahead.',
  ], ['He answers your knight with the same knight. It is called the Petrov.', 'The pawns come off evenly, but you get your pieces out a little faster.', 'If he takes your pawn too early, there is a trick with your queen. You will see it here.'], 'Even pawns, and you are the faster one.', {
    fen: go('e2e4 e7e5 g1f3 g8f6 f3e5 f6e4'), say: 'He skipped the small step and took at once. What do you play?', options: [
      ['best', 'd1e2', 'Queen at the knight', 'If it runs, your knight moves with a check from the queen, and you win a lot.'],
      ['also', 'd2d4', 'Take the middle', 'You are a little better. But he got away with it.'],
      ['risky', 'd1f3', 'Queen on the other side', 'It hits the knight too, but there is no king behind it, so there is no trick.'],
    ] }),
  opening('o-odd', 'When he plays something strange', 'e2e4 a7a5', 'd2d4 a8a6 f1a6', [
    'An edge pawn on move one. He gave you the middle, so take all of it.',
    'His rook came out early. Look at your bishop: the line is open, so take the rook.',
  ], ['A first move that does not touch the middle: an edge pawn, a b-pawn, or a pawn next to his king.', 'You do not need to know the name. Take the middle with two pawns, bring your pieces out, castle.', 'Do not try to punish him on move two. Good simple moves are the punishment.'], 'You won a rook with normal moves. That is how you beat strange openings.', {
    fen: go('e2e4 b7b6'), say: 'Another one. He pushed his b-pawn one step. What do you play?', again: 'Again. He gives you the middle. What do you play?', options: [
      ['best', 'd2d4', 'Take the middle', 'Two pawns side by side, and both your bishops are free. He gave you that for nothing.'],
      ['also', 'g1f3', 'Knight out', 'Good. The second center pawn comes next.'],
      ['risky', 'd1h5', 'Attack at once', 'She has nothing to hit. He brings out pieces and chases her around.'],
    ] }),
];

const BLACK = [
  opening('o-twoknights', 'Against the Italian', 'e2e4', 'e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 f8c5 e1g1 d7d6', [
    'You are Black. Meet his pawn in the middle.',
    'He hits your pawn, so guard it with a knight.',
    'His bishop looks at f7. Knight out, and now you hit his pawn.',
    'Your bishop goes to the same kind of square as his.',
    'Hold the middle. Your other bishop has a line now, and you castle next.',
  ], ['He plays the king pawn, a knight, and then the bishop to c4.', 'You match him piece for piece, so he never gets ahead. It is the easiest good answer.', 'If his knight jumps to g5, he hits f7 twice. You need one exact answer, and it is in this lesson.'], 'Everything is out and nothing is loose.', {
    fen: go('e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 f3g5 d7d5 e4d5'), say: 'He jumped at f7, you closed the line with a pawn, and he took it. What now?', options: [
      ['best', 'c6a5', 'Knight at his bishop', 'The bishop has to move, so f7 is safe. You are a pawn down, but far ahead in pieces.'],
      ['also', 'c6d4', 'Knight to the middle', 'It works too, and it is tricky for him. The game gets wild.'],
      ['risky', 'f6d5', 'Take the pawn back', 'He gives a knight on f7, and your king has to walk into the middle. Many games end there.'],
    ] }),
  opening('o-spanish', 'Against the Spanish', 'e2e4', 'e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7 f1e1 b7b5 a4b3 d7d6', [
    'You are Black. Meet his pawn in the middle.',
    'Guard your pawn with a knight.',
    'His bishop looks at that guard. Ask it: take, or go back.',
    'Knight out, and you hit his pawn.',
    'Bishop out. You are ready to castle.',
    'Now his rook guards his pawn, so he really wants to take yours. Push the bishop away first.',
    'Hold the middle with a pawn. Everything is guarded, and you castle next.',
  ], ['He plays the king pawn, a knight, and then the bishop to b5.', 'He leans on the knight that guards your pawn. You push the bishop back while you bring your men out.', 'The threat to your pawn is not real at first, because you win it back. It gets real when his rook guards his own pawn.'], 'Solid, and he has nothing to hit.', {
    fen: go('e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7 f1e1'), say: 'His rook just backed up his pawn. What does he want? What do you play?', options: [
      ['best', 'b7b5', 'Push the bishop away', 'He wanted to take your knight and then your pawn. Now he cannot.'],
      ['also', 'd7d6', 'Guard the pawn', 'Fine too. If he takes the knight, your pawns split, but nothing is lost.'],
      ['risky', 'e8g8', 'Castle', 'Too soon. He takes the knight and then the pawn, and he is ahead.'],
    ] }),
  opening('o-carob', 'A solid answer to the king pawn', 'e2e4', 'c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5 e4g3 f5g6 h2h4 h7h6', [
    'You are Black. One small step. Next you hit his pawn, and this one takes back.',
    'Now hit the middle.',
    'Take. You give him a little room, but your bishop gets out.',
    'Bishop out with a hit on his knight, before your pawns close the door.',
    'Step back. It is a good square, and your king side is covered.',
    'He wants to trap your bishop. Make a hole for it.',
  ], ['He plays the king pawn, and you want a calm game without early traps.', 'The c-pawn step gets ready to hit the middle, and your bishop comes out before your pawns close it in.', 'You have a little less room. Do not rush. Get out, castle, and hit his center pawn later.'], 'Your bishop is out and safe, and you have no weak pawns.', {
    fen: go('e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5 e4g3 f5g6 h2h4'), say: 'His edge pawn is running. What does he want? What do you play?', options: [
      ['best', 'h7h6', 'Make a hole for the bishop', 'He wanted to push once more and trap it. Now it steps back and lives.'],
      ['also', 'h7h5', 'Stop the pawn', 'It works, but that pawn can become a target later.'],
      ['risky', 'e7e6', 'Open the other bishop', 'He pushes again, and your bishop has to run into trouble.'],
    ] }),
  opening('o-queenpawn', 'Against the queen pawn', 'd2d4', 'd7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7 e2e3 e8g8 g1f3 b8d7', [
    'You are Black. Meet his pawn in the middle.',
    'He offers a side pawn to pull yours away. Do not worry about it. Just hold the middle.',
    'Knight out. It guards the middle again.',
    'He pins your knight. Bishop in between, and the pin is gone.',
    'Castle. Your king is safe before anything opens.',
    'Last knight out. Next you hit his middle with the c-pawn.',
  ], ['He plays the queen pawn, and then the c-pawn next to it.', 'You hold the middle with a pawn and bring everybody out. It has been good for a hundred years.', 'Your bishop on c8 is a little shy. Let it out later, with the b-pawn or by opening the middle.'], 'Safe king, strong middle. Now you can hit back.', {
    fen: go('d2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7 e2e3 e8g8 g1f3'), say: 'Everything is guarded. What do you play?', options: [
      ['best', 'h7h6', 'Ask the bishop', 'He has to decide, and your king gets a way out for later.'],
      ['also', 'b8d7', 'Knight out', 'The last small piece on that side. The c-pawn comes next.'],
      ['risky', 'f6g4', 'Jump with the knight', 'He takes your bishop, and your knight just stands there and gets chased back.'],
    ] }),
  opening('o-vslondon', 'Against the London', 'd2d4', 'd7d5 c1f4 g8f6 e2e3 c7c5 c2c3 b8c6 b1d2 e7e6 g1f3 f8d6', [
    'You are Black. Take your share of the middle.',
    'Knight out.',
    'He builds his wall, so hit it with the c-pawn.',
    'More on his center pawn. Now two of yours look at it.',
    'Open your other bishop.',
    'Offer a trade. That bishop of his is the best piece he has.',
  ], ['The queen pawn, then his bishop to f4, then small pawn moves. You will see it a lot.', 'He plays the same moves whatever you do. So you can always hit the wall and trade his best bishop.', 'If you let that bishop live, it helps him attack your king later.'], 'His best piece has to trade or step back, and you are fully out.', {
    fen: go('d2d4 d7d5 c1f4 g8f6 e2e3 c7c5 c2c3'), say: 'His wall is up. What do you play?', options: [
      ['best', 'b8c6', 'Knight out at the wall', 'One more hit on his center pawn, with a new piece.'],
      ['also', 'd8b6', 'Queen at his b-pawn', 'His bishop left home, so that pawn has no guard. He has to do something about it.'],
      ['risky', 'g7g5', 'Chase the bishop', 'He takes the pawn, and there was nobody guarding it.'],
    ] }),
  opening('o-sicb', 'The Sicilian with Black', 'e2e4', 'c7c5 g1f3 b8c6 d2d4 c5d4 f3d4 g7g6 b1c3 f8g7 c1e3 g8f6', [
    'You are Black. Hit the middle from the side. No copying.',
    'Knight out. It fights for the middle.',
    'Take. A side pawn for a center pawn is a good deal for you.',
    'Make a home for your bishop.',
    'Bishop to the long line. It looks all the way to his corner.',
    'Knight out, and you castle next.',
  ], ['He plays the king pawn, and you want a real fight, not a copy of his game.', 'You trade a side pawn for his center pawn. Then your rook gets the half open c-line, and your bishop the long line.', 'He is faster in the first ten moves. Castle early, and do not grab pawns.'], 'The dragon bishop is home, and you are ready to castle.', {
    fen: go('e2e4 c7c5 g1f3 b8c6 d2d4 c5d4 f3d4'), say: 'His knight stands in the middle. What do you play?', soft: true, options: [
      ['best', 'g7g6', 'Get the long line ready', 'Your bishop will look at that knight from g7.'],
      ['also', 'g8f6', 'Knight out at his pawn', 'Just as good. He has to guard, and you go on.'],
      ['risky', 'c6d4', 'Trade the knights', 'His queen lands in the middle, and you have no knight left to chase her.'],
    ] }),
  opening('o-frb', 'The French with Black', 'e2e4', 'e7e6 d2d4 d7d5 e4e5 c7c5 c2c3 b8c6 g1f3 d8b6 f1e2 c5d4 c3d4 g8e7', [
    'You are Black. A small step. The next pawn is the one that hits.',
    'Now hit his center.',
    'He pushed past. Hit the bottom of his chain, never the top.',
    'Knight at the same pawn.',
    'Queen at it too, and at his b-pawn. He is busy now.',
    'Trade first, so his pawn has no pawn guard left.',
    'The other knight comes around to f5. That makes four pieces on one pawn.',
  ], ['He plays the king pawn, and you want a strong wall and a clear plan.', 'You know what to do in every game: hit d4 with everything you have.', 'Your bishop on c8 is locked in. Trade it when you can, or let it out later.'], 'Everything you own looks at d4.', {
    fen: go('e2e4 e7e6 d2d4 d7d5 e4e5 c7c5 c2c3 b8c6 g1f3 d8b6 f1e2'), say: 'He guards his pawn and wants to castle. What do you play?', options: [
      ['best', 'c5d4', 'Trade the pawns', 'Now only pieces guard d4, and you have more of them on it.'],
      ['also', 'g8e7', 'Knight around to f5', 'Same plan, with a little less push behind it.'],
      ['risky', 'c5c4', 'Push past', 'Nothing hits his chain any more. He is free to attack your king.'],
    ] }),
  opening('o-scotchb', 'Against the Scotch', 'e2e4', 'e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 f8c5 c1e3 d8f6 c2c3 g8e7', [
    'You are Black. Meet his pawn in the middle.',
    'Guard your pawn.',
    'He opens the middle. Take.',
    'Bishop out at his knight. Every move hits something.',
    'Queen out too. Here it is good, because she hits the same knight.',
    'Now everything stands behind that hit, and you castle next.',
  ], ['He opens the middle on move three.', 'His knight stands in the middle with little help, so you gain moves by hitting it.', 'Count the hits and guards on d4 after every move. That square is the whole opening.'], 'All your pieces are out, and all of them look at d4.', {
    fen: go('e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 f8c5 d4c6'), say: 'He took your knight. Do you have to take back at once?', options: [
      ['best', 'd8f6', 'No. Queen out, with mate on f2', 'He has to stop the mate, and then you take the knight.'],
      ['also', 'b7c6', 'Yes, with the b-pawn', 'Simple and fine. You get an open line for the rook.'],
      ['risky', 'c5f2', 'Take the pawn with check', 'His king just takes the bishop. A queen check does not win it back.'],
    ] }),
  opening('o-kgb', 'Against the King\'s Gambit', 'e2e4', 'e7e5 f2f4 e5f4 g1f3 d7d6 d2d4 g7g5 h2h4 g5g4 f3g1 f8h6', [
    'You are Black. Meet his pawn in the middle.',
    'He offers a pawn. Take it. It is good for you.',
    'A small step. It stops his knight from jumping to e5 later.',
    'Hold the extra pawn with another one.',
    'He breaks the chain. Push past, at his knight.',
    'Bishop up. It guards your pawn, and you are still ahead.',
  ], ['He throws the f-pawn at you on move two.', 'If you take it and hold it for a while, he has to prove he has something for it.', 'When it gets hot, give the pawn back and get your king safe. You do not have to win on move ten.'], 'A pawn up, and his king is the open one.', {
    fen: go('e2e4 e7e5 f2f4 e5f4 g1f3'), say: 'His knight stops your queen check. What do you play?', options: [
      ['best', 'd7d6', 'Small step, stop the knight', 'Next you guard your extra pawn, and his knight has no way in.'],
      ['also', 'd7d5', 'Give it back in the middle', 'You open lines and get out fast. The safe way to play it.'],
      ['risky', 'd8h4', 'Check anyway', 'His knight takes your queen. That is why it went there.'],
    ] }),
  opening('o-viennab', 'Against the Vienna', 'e2e4', 'e7e5 b1c3 g8f6 f1c4 f6e4 c3e4 d7d5 c4d3 d5e4', [
    'You are Black. Meet his pawn in the middle.',
    'Knight out at his pawn.',
    'He brought the bishop, so here is a trick: take the pawn anyway.',
    'He took your knight. Now fork his bishop and his knight with a pawn.',
    'He saved one, you take the other. All even, and you have the middle.',
  ], ['He brings out his queen side knight first, and then the bishop to c4.', 'One pawn hits two pieces, so the knight you gave comes right back.', 'It only works while his bishop and knight both stand in reach of your d-pawn. Look before you take.'], 'The fork trick. He is not attacking anything any more.', {
    fen: go('e2e4 e7e5 b1c3 g8f6 f1c4'), say: 'His bishop looks at f7. What do you play?', options: [
      ['best', 'f6e4', 'Take the pawn', 'If he takes back, your d-pawn forks his bishop and his knight.'],
      ['also', 'b8c6', 'Knight out', 'Solid. The trick is still there next move.'],
      ['risky', 'd7d5', 'Push the d-pawn first', 'Wrong order. He just takes it, and you are a pawn down.'],
    ] }),
  opening('o-kid', 'The King\'s Indian', 'd2d4', 'g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6 g1f3 e8g8 f1e2 e7e5', [
    'You are Black. Knight first. You do not show him your plan.',
    'Make a home for the bishop.',
    'Bishop on the long line. He takes the whole middle, and you let him.',
    'Now stop his pawns from going further.',
    'Castle. Your king is safe before the fight starts.',
    'And now hit the middle. This is what you waited for.',
  ], ['He plays the queen pawn, and you want to win, not only hold.', 'He gets the space and you get a target. When the middle locks, your f-pawn runs at his king.', 'You have to act. If you never hit the middle, he slowly pushes you off the board.'], 'The middle is about to lock, and then you attack his king.', {
    reply: 'e1g1', say: 'He castled. What do you play?', options: [
      ['best', 'b8c6', 'Knight at his center', 'He has to decide. If he pushes, the knight goes around to help your attack.'],
      ['also', 'b8d7', 'Knight behind the pawn', 'Slower and solid. It can go to c5 later.'],
      ['risky', 'b7b5', 'Hit him on the other side', 'He takes the pawn and has a second one ready. You get nothing for it.'],
    ] }),
  opening('o-engb', 'Against the c-pawn', 'c2c4', 'e7e5 b1c3 g8f6 g2g3 d7d5 c4d5 f6d5 f1g2 d5b6', [
    'You are Black. He left the middle empty, so step in.',
    'Knight out.',
    'He wants the long line. Open the middle before he gets there.',
    'Take back. Your knight stands in the middle.',
    'His bishop hits it, so step back. The middle is still yours.',
  ], ['He starts with the c-pawn and keeps his center pawns at home.', 'You take the middle he left you. Now you play the way White usually does.', 'His bishop on g2 is his best piece. Watch what stands on that long line.'], 'You have the middle and free pieces.', {
    fen: go('c2c4 e7e5 b1c3 g8f6 g2g3 d7d5 c4d5 f6d5 f1g2'), say: 'Two of his pieces hit your knight. What do you play?', options: [
      ['best', 'd5b6', 'Step back', 'It keeps an eye on the middle, and nothing is loose.'],
      ['also', 'd5c3', 'Trade the knights', 'Fine. It gives him a stronger center, but you have no worries.'],
      ['risky', 'b8c6', 'Bring out the other knight', 'It guards nothing. He takes the first one for free.'],
    ] }),
  lesson('o-traps', 'Four traps to know', [
    idea('He leaves something big for you to take, or he moves the same piece again and again.', 'Traps work on people who grab first and look later. Know the picture once, and you win with it or walk around it.', 'Never play a move only for the trap. It should be a good move even if he sees it.'),
    line(go('e2e4 e7e5 g1f3 d7d6 f1c4 c8g4 b1c3 g7g6'), ['f3e5', 'g4d1', 'c4f7', 'e8e7', 'c3d5'], 'You are White. The knight looks pinned. It is not. Take the pawn, and let him have your queen.', 'Checkmate. A pin to the queen is not a real pin when you have mate.'),
    line(go('d2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 b8d7 c4d5 e6d5 c3d5'), ['f6d5', 'g5d8', 'f8b4', 'd1d2', 'b4d2', 'e1d2', 'e8d8'], 'You are Black. He thinks your knight is pinned and took a pawn. Take back anyway.', 'You got the queen back, and you are a whole piece ahead.'),
    plan(go('e2e4 e7e5 g1f3 b8c6 f1c4 c6d4'), 'You are White. He moved the knight again and left his pawn. Free pawn? Look at it.', [
      ['best', 'f3d4', 'Take the knight', 'No trap left. He takes back, and his pawns are doubled while you castle.'],
      ['also', 'e1g1', 'Castle', 'You ignore it. Your king is gone before anything can happen.'],
      ['risky', 'f3e5', 'Take the pawn', 'His queen comes to g5 and hits your knight and your king side at once. That is his whole trick.'],
    ]),
    line(go('e2e4 e7e5 g1f3 b8c6 f1c4 c6d4 f3e5'), ['d8g5', 'e5f7', 'g5g2', 'h1f1', 'g2e4', 'c4e2', 'd4f3'], 'Now be on the other side. He took the pawn. Queen out, and follow it to the end.', 'Checkmate with the knight. His own pieces close him in.'),
  ], [
    line(go('e2e4 e7e5 g1f3 d7d6 f1c4 c8g4 b1c3 g7g6'), ['f3e5', 'g4d1', 'c4f7', 'e8e7', 'c3d5'], 'You are White. Find the trap with the queen, from memory.', 'Checkmate. You own this one.'),
    line(go('d2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 b8d7 c4d5 e6d5 c3d5'), ['f6d5', 'g5d8', 'f8b4', 'd1d2', 'b4d2', 'e1d2', 'e8d8'], 'You are Black. Win the piece, from memory.', 'A whole piece ahead by move ten.'),
    plan(go('g2g4'), 'You are Black. He opened with the pawn next to his king. No trap needed. What do you play?', [
      ['best', 'd7d5', 'Take the middle, and hit the pawn', 'Your bishop looks at his pawn, and the middle is yours.'],
      ['also', 'e7e5', 'The other center pawn', 'Good too. His king is weak on that side for the whole game.'],
      ['risky', 'g8f6', 'Knight at the pawn', 'He pushes it, and your knight has to go home.'],
    ]),
  ]),
];

export const OPENINGS = [
  { name: 'Openings with White', about: 'What to play first, what to do when he does not copy you, and why every move is there.', lessons: WHITE },
  { name: 'Openings with Black', about: 'A calm answer to everything he can start with, plus the traps to know.', lessons: BLACK },
].map((u) => ({ ...u, open: true, lessons: u.lessons.map((l) => ({ ...l, fen: l.steps.filter((s) => s.t === 'plan')[0].fen })) })).concat(PLANS);
