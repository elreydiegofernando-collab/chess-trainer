// Read the pawns, finish what you have won, and checkups that mix everything.
// The kinds of steps are described in road.js, and scripts/test-road.mjs checks these the same way.
import { turnFen, turned, idea, plan, line, pick, tap, game, lesson, after, book } from './steps.js';
import { load, play } from './lessons.js';
import { ANY } from './anyset.js';
import { parse } from './patterns.js';

// ---------- the pawns tell you the plan ----------
// now: the moves up to the position. see: one look at the pawns. go: the plan, your moves and his.
function shape(id, name, now, about, see, say, options, go, says, ok, again) {
  const moves = book(now), fen = after(moves), list = book(`${now} ${go}`).slice(moves.length), q = plan(fen, say, options);
  return lesson(id, name, [idea(...about), see(fen), q, line(fen, list, says[0], ok, { says })], [turned(q, { say: again }), line(fen, list, 'From memory. Play the plan.', ok)], { fen, big: fen });
}
const find = (say, right, ok, no) => (fen) => tap(fen, say, right, ok, no);
const where = (say, options, right, ok) => (fen) => pick(fen, say, options, right, ok);

export const SHAPES = [
  shape('z-small', 'He has a small center', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 e6 Be2 Be7 O-O O-O f4 a6 Be3 Nc6 Qe1 Qc7', [
    'His pawns on d6 and e6, one step out. Yours stand on e4 and f4. You have more room.', 'More room means your pieces get to his king faster. Bring the queen over and keep the pawn push for later.', 'He waits for you to push too soon. When the pawns are gone, his pieces come alive.',
  ], find('Two of his pawns hold his whole position together. Tap both.', ['d6', 'e6'], 'Right. They guard c5, d5, e5 and f5. They are solid, but they leave him little room.', 'Look in the middle, one step out from his side.'), 'You have more room. What do you do with it?', [
    ['best', 'e1g3', 'Queen to his king\'s side', 'She looks at g7 and stands behind your pawns. Everything you push from now on comes with a threat.'],
    ['also', 'g1h1', 'King off the open line', 'Careful and good. No surprise checks later, and the queen goes over next.'],
    ['risky', 'e4e5', 'Push right now', 'He takes, and the middle opens before you are ready. All that extra room is gone.'],
  ], 'Qg3 Nxd4 Bxd4 b5 a3 Bb7 Kh1', ['Queen over. She looks at g7.', 'Take back. Your bishop looks at his king too.', 'Slow him down on that side.', 'One safe step. Now you can push when you like.'], 'Queen and bishop look at g7, and nothing of yours hangs. That is how you use room.', 'You are Black, with more room this time. What do you do with it?'),
  shape('z-same', 'The same pawns on both sides', 'e4 e6 d4 d5 exd5 exd5 Nf3 Nf6 Bd3 Bd6 O-O O-O', [
    'Both sides have the same pawns, and only one line is open.', 'With the same pawns, the better pieces win. Pin his knight, finish getting out, and get a rook to the open line.', 'It looks like a draw, so people stop thinking. That is when they lose.',
  ], where('Same pawns, same pieces. Which line will the rooks fight for?', ['The d-line', 'The e-line', 'The f-line'], 1, 'The e-line. It is the only one with no pawns on it.'), 'It is your move, and that is all you have. How do you use it?', [
    ['best', 'c1g5', 'Pin his knight', 'It guards his center pawn and his king. Now it is stuck, and you asked the first question.'],
    ['also', 'f1e1', 'Rook to the open line', 'It has to go there anyway. Good and simple.'],
    ['risky', 'd3h7', 'Give the bishop on h7', 'His knight just takes it. That trick needs the knight on f6 to be gone.'],
  ], 'Bg5 h6 Bh4 Bg4 Nbd2 Nbd7 c3', ['Pin it.', 'Keep the pin. Do not trade for nothing.', 'He pins you too, so bring a friend for your knight.', 'Now your center pawn is safe for good.'], 'Your pieces are out, his knight is still pinned, and your center holds by itself.', 'You are Black with the same pawns, and it is your move. How do you use it?'),
  shape('z-dbl', 'Two of his pawns on one line', 'd4 Nf6 c4 e6 Nc3 Bb4 a3 Bxc3+ bxc3 c5 e3 Nc6 Bd3 O-O Ne2 b6 e4 Ne8 O-O', [
    'You gave a bishop for a knight, and now he has two pawns on one line.', 'The front one can never be guarded by a pawn. Hit it with a bishop, then a knight, then a rook.', 'He has two bishops. Keep the middle closed, or they wake up.',
  ], find('One of his two pawns on that line can never get help from a pawn. Tap it.', ['c4'], 'Right. That is your target for the next ten moves.', 'A pawn can still guard that one. Look for the front one of the two.'), 'You are Black. How do you go after that pawn?', [
    ['best', 'c8a6', 'Bishop to the edge, at the pawn', 'It looks odd, but it hits the pawn, and his own bishop has to stay and guard it.'],
    ['also', 'c6a5', 'Knight at the pawn first', 'The same target. The bishop joins next, so the order does not matter much.'],
    ['risky', 'f7f5', 'Open the king side', 'He takes, and the lines open for his two bishops. That is just what he wanted.'],
  ], 'Ba6 Ng3 Na5 Qe2 cxd4 cxd4 Rc8', ['First attacker.', 'Second attacker.', 'Trade, so the line opens.', 'Third attacker. All three look at one pawn.'], 'Bishop, knight and rook against one pawn. He is tied to it for the rest of the game.', 'You are White, and this time his pawns are the doubled ones. How do you go after them?'),
  shape('z-stone', 'The stone wall', 'd4 f5 g3 Nf6 Bg2 e6 Nf3 d5 O-O Bd6 c4 c6', [
    'His pawns stand on c6, d5, e6 and f5, all on light squares.', 'No pawn of his can ever hit e5 again. Put a knight there, and trade the bishop that guards that square.', 'Do not run your own king side pawns at the wall. You open yourself, not him.',
  ], find('One square in the middle can never be hit by a pawn of his. Tap it.', ['e5'], 'Right. A knight there cannot be chased. That is the hole in the wall.', 'A pawn of his looks at that one, or it is not in the middle of his half.'), 'He built a wall. How do you play against it?', [
    ['best', 'b2b3', 'Get ready to trade his good bishop', 'Yours comes to b2 or a3. When the bishop on d6 is gone, nothing guards e5.'],
    ['also', 'd1c2', 'Queen behind your center', 'She looks at f5 and makes room for a rook. The rest comes later.'],
    ['risky', 'g3g4', 'Hit the wall from the side', 'His knight takes the pawn, and the hole is next to your own king now.'],
  ], 'b3 Qe7 Ne5 O-O Bb2 Nbd7 Nd2', ['A small move with a big plan.', 'And there is the knight, in the hole.', 'The bishop backs it up.', 'A second knight comes. If one gets traded, the next one jumps in.'], 'A knight on e5, a bishop behind it and another knight on the way. The wall never moved.', 'You are Black, and he built the wall this time. How do you play against it?'),
  shape('z-wide', 'Your pawn takes his room away', 'd4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6 e4 g6 Nf3 Bg7 Be2 O-O O-O a6', [
    'Your pawn on d5 sits in his half. His pawn on d6 is stuck behind it.', 'He wants to push the b-pawn to get room. Stop it first. Then bring a knight to c4, where it hits d6.', 'When you have more room, stop his plan before you start your own.',
  ], find('One of his pawns is stuck, and no pawn can guard it. Tap it.', ['d6'], 'Right. Your knight wants to go to c4 and look at it.', 'Another pawn guards that one, or it can still move.'), 'His edge pawn just moved up one. What does he want, and what do you do?', [
    ['best', 'a2a4', 'Stop his next push', 'He wanted the b-pawn to go two steps and chase your knight. Now it cannot, and he has no room anywhere.'],
    ['also', 'c1f4', 'Bishop at the weak pawn', 'It hits his weak pawn right away. But he gets his push in and has some room.'],
    ['risky', 'f3d2', 'Knight on its way to c4', 'The right idea, one move early. He pushes the b-pawn, and it can never get to c4.'],
  ], 'a4 Re8 Nd2 b6 Qc2 Nbd7 Nc4', ['Stop his push first.', 'Now the knight can go.', 'The queen guards your center pawn, so the knight is free to leave.', 'It arrives, and it looks at d6.'], 'He has no room, and his weak pawn is under fire. First his plan, then yours.', 'You are Black, and your pawn takes his room away. What is he up to, and what do you do?'),
  shape('z-cline', 'A line that is half yours', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2 e5 Nb3 Be7 O-O O-O Be3 Be6 Qd2 Nbd7 a4', [
    'You have no pawn on the c-line, and he still has one there.', 'That line is half yours. A rook there pushes on his pawn, and a knight can land on c4 with the rook behind it.', 'The push in the middle has to be ready first. If you go too soon, you just lose a pawn.',
  ], find('On your half open line stands one of his pawns. Tap it.', ['c2'], 'Right. Your rook will look at it all game long, and he always has to guard it.', 'You still have a pawn on that line. Find the line where you have none.'), 'You are Black. Where does the rook go?', [
    ['best', 'a8c8', 'To the half open line', 'It looks at c2 through his knight. And the square c4 has a guard now.'],
    ['also', 'd8c7', 'Queen to that line first', 'She does the same job, and the rook comes behind her. A bit slower.'],
    ['risky', 'b7b5', 'Push on the side', 'He takes, you take, he takes again. You are a pawn down for nothing.'],
  ], 'Rc8 a5 Nc5 Nxc5 dxc5', ['The rook takes the line.', 'Knight in front of the rook, at his knight and his center pawn.', 'Take back. The hole on d4 is yours now.'], 'Your weak pawn on d6 is gone, and your pieces look at d4. That is a good trade.', 'You are White, and the half open line is yours. Where does the rook go?'),
  shape('z-spanx', 'Four against three', 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O f6 d4 exd4 Nxd4 c5 Nb3 Qxd1 Rxd1 Bg4 f3 Be6', [
    'You gave a bishop for a knight and broke his pawns. He has two on one line.', 'On one side you have four pawns against three, and yours can make a free pawn. His extra one is stuck.', 'He has two bishops. Trade pieces when you can. With fewer pieces, the pawns decide.',
  ], where('Where do you have one more pawn than he does?', ['On the king side', 'On the queen side'], 0, 'King side: four against three. On the other side he has four, but two of them stand on one line.'), 'The queens are off, and your pawns are better. What now?', [
    ['best', 'b1c3', 'Bring the pieces out first', 'The good pawns stay good. They do not run away while you get ready.'],
    ['also', 'c1e3', 'Bishop at his front pawn', 'It hits the pawn on c5 and he has to guard it. Good as well.'],
    ['risky', 'e4e5', 'Push the extra pawn now', 'Too soon. He takes it, and you have to work to get it back while his pieces come out.'],
  ], 'Nc3 Bd6 Be3 b6 a4 O-O-O a5', ['Pieces first.', 'Hit the front pawn.', 'He guarded it. Now hit the guard.', 'And again. His pawns over there fall apart.'], 'You made him weak on his side, and your four against three waits for the ending.', 'You are Black, with the better pawns this time. The queens are off. What now?'),
  shape('z-clamp', 'The clamp', 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 c4 Nf6 Nc3 d6 Be2 Nxd4 Qxd4 Bg7 Be3 O-O Qd2 Be6', [
    'Your pawns on c4 and e4. Together they guard d5 and keep his pawn on d6.', 'He can hardly breathe. You need no attack. Castle, guard your pawns, and take more room step by step.', 'He lives from tricks on the long line. Look at your loose pieces before every jump.',
  ], find('Two of your pawns keep him from pushing in the middle. Tap both.', ['c4', 'e4'], 'Right. As long as both stand there, he cannot free himself.', 'Which of your pawns guard the square d5?'), 'He has no room. How do you keep it that way?', [
    ['best', 'e1g1', 'Castle', 'You are in no hurry. King safe, rooks together, and he still has no good push.'],
    ['also', 'a1c1', 'Rook behind the clamp', 'It guards your knight and steps off the long line. Castle next.'],
    ['risky', 'c3d5', 'Jump into the middle', 'It let go of your center pawn. His knight takes that, and it hits your queen too.'],
  ], 'O-O Qa5 Rac1 Rfc8 b3 a6 f4', ['No hurry.', 'Guard the knight, and leave the long line.', 'Now both your center pawns are safe.', 'And take a little more room.'], 'He has nothing to push and nothing to hit. Most people lose their nerve here and give you something.', 'You are Black, and you hold the clamp. How do you keep it?'),
];
const SHAPE = Object.fromEntries(SHAPES.map((l) => [l.id, l.big]));
const which = (id, say, options, right, ok) => pick(SHAPE[id], say, options, right, ok);
SHAPES.push(lesson('z-mix', 'Which plan is it?', [
  idea('Only the pawns. Ignore the pieces for a moment.', 'Pawns move slowly, so they tell you the plan for the next ten moves. Pieces only tell you about the next one.', 'If you do not know what to do, look at the pawns before you look for a move.'),
  which('z-dbl', 'You are Black. What do the pawns tell you?', ['Attack his king', 'Go after the pawn on c4', 'Trade everything'], 1, 'The front one of the two on one line. No pawn can ever guard it.'),
  which('z-stone', 'You are White. Which square is yours for good?', ['e5', 'd5', 'g4'], 0, 'e5. All his pawns are past it, so nothing small can chase a knight away.'),
  which('z-spanx', 'You are White. What do you want here?', ['Keep all the pieces', 'Trade pieces'], 1, 'Trade. Your four against three wins endings, and his two bishops need pieces on the board.'),
  which('z-wide', 'You are White. What comes first?', ['Stop his push on the side', 'Knight to c4', 'Attack his king'], 0, 'Stop his push. After that the knight gets to c4 and stays there.'),
], [
  which('z-clamp', 'You are White, and he has no room. What do you want?', ['Trade pieces', 'Keep pieces and take more room'], 1, 'Keep them. A trade is what the side with no room is hoping for.'),
  which('z-cline', 'You are Black. Which line is half yours?', ['The c-line', 'The e-line', 'The f-line'], 0, 'The c-line. You have no pawn there, he does, and a rook pushes on it.'),
  which('z-small', 'You are White, with more room. Where do your pieces go?', ['To his king', 'To the far side'], 0, 'To his king. Your pawns on e4 and f4 point that way, and the queen goes over first.'),
  which('z-same', 'You are White. The pawns are the same. Who gets the better game?', ['The one with more pawn moves', 'The one with better pieces'], 1, 'Better pieces. Get them out, and be first on the open line.'),
]));

// ---------- finish what you have won ----------
const EXCH = '6k1/pp3p1p/2pb2p1/8/8/2P5/PP3PPP/4R1K1 w - - 0 1', TWO = '3r2k1/5ppp/8/PP6/8/8/5PPP/1R3K2 w - - 0 1', QUEEN = '5rk1/5ppp/8/8/8/2N5/1Q3PPP/6K1 w - - 0 1';
export const FINISH = [
  lesson('f-exch', 'A rook for a bishop: win it', [
    idea('You have a rook, he has a bishop, and the pawns are equal.', 'His bishop only sees one color. Your rook goes behind his pawns and takes the ones on the other color.', 'Do not let his bishop and pawns build a wall. Get the rook in early, and bring your king.'),
    pick(EXCH, 'His bishop stands on a dark square. Which of his pawns can it never guard?', ['The ones on dark squares', 'The ones on light squares'], 1, 'The ones on light squares. That is where your rook goes hunting.'),
    pick(EXCH, 'Where does your rook do the most damage?', ['At home, guarding your pawns', 'On his side, next to his pawns', 'In front of your king'], 1, 'On his side. From there it hits one pawn after the other, and he has nothing to stop it.'),
    game(EXCH, 'win', 36, 'You are a rook against a bishop up. Win it.', 'You turned it into a win. Rook in, pawns off, new queen.'),
  ], [game(turnFen(EXCH), 'win', 36, 'Now as Black. Rook in, pawns off, new queen.', 'Good.'), pick(EXCH, 'He offers to trade his bishop and a pawn for your rook. Do you take that?', ['Yes', 'No'], 1, 'No. The rook is the reason you are winning.')]),
  lesson('f-two', 'Two free pawns: win it', [
    idea('Two free pawns next to each other, and a rook for each side.', 'Push them together. One guards the other, and his rook cannot stop both.', 'Look at your back row before every move. That is his only hope.'),
    plan(TWO, 'Your two pawns are free. What do you play?', [
      ['best', 'b5b6', 'Push', 'Every step brings a new queen closer, and his rook has to come back and watch.'],
      ['also', 'f1e2', 'King closer first', 'Safe, and the king helps later. But it gives him a move.'],
      ['risky', 'b1d1', 'Offer the rooks', 'Trading is right when you are ahead. But nobody guards that square, so he just takes it.'],
    ]),
    game(TWO, 'win', 30, 'Walk them home. Watch your back row.', 'Two pawns side by side are worth more than a rook. Now you have seen it.'),
  ], [game(turnFen(TWO), 'win', 30, 'Now as Black. Walk them home.', 'Good.'), pick(TWO, 'What is the one way you can still lose this?', ['He makes a queen first', 'Mate on your back row'], 1, 'Mate on the back row. Step the king out or give him a door, and it is over for him.')]),
  lesson('f-queen', 'A queen up: finish it', [
    idea('You have a queen and a knight, he has a rook. You are far ahead.', 'Do not chase pawns. Queen and knight together near his king win fast, with threats on every move.', 'Being far ahead is when people leave the queen standing. Look what his rook sees, each move.'),
    pick(QUEEN, 'What wins fastest?', ['Taking his pawns one by one', 'Queen and knight together at his king', 'Waiting for his mistake'], 1, 'Together at his king. He has one rook, and it cannot guard everything.'),
    pick(QUEEN, 'You are far ahead. He has almost no moves left. What do you look out for?', ['Stalemate', 'Losing a pawn'], 0, 'Stalemate. Leave him one free move until the mate is there.'),
    game(QUEEN, 'win', 30, 'Finish it. Queen and knight together.', 'Clean. That is how a won game should end.'),
  ], [game(turnFen(QUEEN), 'win', 30, 'Now as Black. Queen and knight together.', 'Good.'), pick(turnFen(QUEEN), 'He offers a pawn on the far side. Your knight is on its way to his king. Take the pawn?', ['Yes', 'No'], 1, 'No. You do not need pawns any more, you need the king.', { side: 'b' })]),
];

// ---------- checkups ----------
const checkup = (id, name, to, lo, hi, own, mix) => ({ id, name, key: 'mix', mix, lo, hi, to, n: 10, steps: [idea(...own)], prove: [] });
export const CHECKUPS = [
  checkup('k-1', 'Checkup, 900', 1200, 850, 1050, ['Nothing here tells you what it is. It can be a free piece, a fork or mate.', 'In a game nobody says "find the fork". This is the real test: checks first, then takes, then threats.', 'If you miss one, read why. Then look at which kind it was.'],
    ['hangingPiece', 'fork', 'mateIn1', 'backRankMate', 'pin', 'hangingPiece', 'mateIn2', 'fork', 'skewer', 'mateIn1']),
  checkup('k-2', 'Checkup, 1100', 1200, 1050, 1250, ['Same order each time: his king, his loose pieces, his big pieces on one line.', 'Two seconds for each of the three. If you find nothing, do it again slower.', 'The first good move is not always the best one. Look one more time.'],
    ['fork', 'mateIn2', 'discoveredAttack', 'hangingPiece', 'trappedPiece', 'pin', 'backRankMate', 'capturingDefender', 'skewer', 'mateIn2']),
  checkup('k-3', 'Checkup, 1300', 1500, 1250, 1450, ['What did his last move leave behind? A square, a line, or a piece.', 'Every mistake lets go of something. If you find what he let go, you are halfway there.', 'Now some of them need two good moves. See the second one before you play the first.'],
    ['deflection', 'mateIn2', 'fork', 'intermezzo', 'discoveredAttack', 'attraction', 'pin', 'trappedPiece', 'defensiveMove', 'capturingDefender']),
  checkup('k-4', 'Checkup, 1500', 1800, 1450, 1650, ['One piece of his that has two jobs. It is there more often than you think.', 'If a move looks impossible because something guards it, ask what happens when that guard is gone.', 'Not all of these win a piece by force. One of them only saves you.'],
    ['deflection', 'mateIn3', 'attraction', 'defensiveMove', 'intermezzo', 'trappedPiece', 'fork', 'quietMove', 'discoveredAttack', 'skewer']),
  checkup('k-5', 'Checkup, 1750', 1800, 1650, 1900, ['Checks first, but look at the quiet moves too. Some of these start with one.', 'He has one good answer to most moves. Find his best answer, then find yours to it.', 'Do not play the first move until you have seen the end.'],
    ['quietMove', 'interference', 'mateIn3', 'clearance', 'attraction', 'defensiveMove', 'trappedPiece', 'deflection', 'xRayAttack', 'intermezzo']),
  checkup('k-6', 'Checkup, 2000', 2100, 1900, 2200, ['No rush. Take two minutes for each one, the way you would in a daily game.', 'At this level the idea is easy and the order of moves is hard. Try the second move first.', 'If your line does not work, keep the idea and change the order.'],
    ['quietMove', 'fork', 'interference', 'defensiveMove', 'clearance', 'mateIn4', 'deflection', 'attraction', 'exposedKing', 'intermezzo']),
];
// The position after his mistake.
const moved = (p) => { const c = load(p.fen); play(c, p.moves[0]); return c.fen(); };
// Is there anything here? Half of these boards have a trick, the other half have none.
const YES = ['Yes, something is there', 'No, play a normal move'];
const ask = (x) => {
  if (x.no) return [pick(x.no, 'Is there a trick here for you? Look at checks, takes and threats first.', YES, 1, 'No. Nothing wins by force, so you improve your worst piece. Most moves in a game are like this one.')];
  const p = parse(x.yes), fen = moved(p); return [pick(fen, 'Is there a trick here for you? Look at checks, takes and threats first.', YES, 0, 'Yes. Now find it.'), { t: 'pz', pz: p, how: 'prove', fen: p.fen, side: fen.split(' ')[1] }];
};
const about = [
  ['Is something there, or not? Decide that first.', 'Puzzles always have an answer. Games do not. Good players know when to look long and when to just play.', 'If you see a trick that is not there, you lose a piece. That costs as many games as missing one.'],
  ['The signs: a loose piece, an open king, two big pieces on one line.', 'No sign, no trick. Then you play a normal move and keep your time.', 'One sign is not proof. It only tells you to look longer.'],
];
export const ANYTHING = ANY.map((six, i) => { const all = six.map(ask); return { ...lesson(`k-any${i + 1}`, ['Is there anything here?', 'Is there anything here? Harder'][i], [idea(...about[i]), ...all.slice(0, 3).flat()], all.slice(3).flat()), any: true }; });
