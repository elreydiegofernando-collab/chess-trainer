// Opening lessons: what to play in the first moves, and the reason for every one of them.
// Each lesson plays the moves with you, asks what comes next, and then asks for the moves from memory.
import { idea, plan, line, lesson, go } from './steps.js';

// start: what is already on the board. mine: the moves, yours first. says: the reason for each of yours.
function opening(id, name, start, moves, says, think, ok, ask) {
  const fen = go(start), list = moves.split(' '), next = go(`${start} ${moves} ${ask.reply || ''}`);
  const q = plan(ask.fen || next, ask.say, ask.options), again = line(fen, list, 'Now from memory. Play the same moves.', ok);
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
].map((u) => ({ ...u, open: true, lessons: u.lessons.map((l) => ({ ...l, fen: l.steps.filter((s) => s.t === 'plan')[0].fen })) }));
