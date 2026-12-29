// When you are losing: how to stay in the game after a mistake.
// The kinds of steps are described in road.js, and scripts/test-road.mjs checks these the same way.
import { turnFen, mirrorFen, turned, idea, plan, line, pick, tap, game, lesson } from './steps.js';

const QUEENS = 'r1b2rk1/pp3ppp/2n1q3/8/6Q1/2PB4/P4PPP/R4RK1 w - - 0 1';
const DOWN = '8/5pk1/4p1p1/p6p/7P/P5P1/1r3PK1/3R4 w - - 0 1', FREE = '5k2/5ppp/4p3/8/p7/P3R1P1/1r3P1P/6K1 w - - 0 1';
const FORT = '3k4/3p4/4r3/8/3K4/8/8/Q7 b - - 0 1', FORT2 = '6k1/5p2/4r3/8/8/5K2/3Q4/8 b - - 0 1';
const awake = plan(DOWN, 'You are a pawn behind, and your edge pawn is weak. Where does your rook go?', [
  ['best', 'd1d4', 'Up, next to the pawns', 'From here it sees the whole row. It goes to a4, stops his pawn and guards yours at the same time.'],
  ['also', 'd1d3', 'Guard the pawn from the side', 'It holds for now. But the rook can hardly move, and he takes his time.'],
  ['risky', 'd1a1', 'Behind your own pawn', 'The worst place for a rook. It sees one square, and he pushes his pawn and brings the king.'],
]);

export const LOSING = [
  { ...lesson('u-next', 'You just made a blunder. Now what?', [
    idea('Stop. Take one slow breath before you touch anything. The next move is the one that decides it.', 'Most games are not lost by the first mistake. They are lost by the second one, right after it, when you are angry.', 'Do not try to win it back right away. First see what he wants to do next, and stop that.'),
    pick(QUEENS, 'You lost a knight three moves ago. What do you look at first?', ['A way to get it back at once', 'What he threatens now', 'Whether to give up'], 1, 'His threat. Then your king, then your loose pieces. A knight down can still be saved. A knight and a rook cannot.'),
    pick(QUEENS, 'At 900, how often does the player who is ahead make a mistake too?', ['Almost never', 'All the time'], 1, 'All the time. You blunder, and so does he. The one who stays calm gets the last chance.'),
  ], [], { key: 'defensiveMove', lo: 850, hi: 1250, n: 6 }) },
  lesson('u-queens', 'Behind? Keep the queens on', [
    idea('You are behind, and he offers to trade queens. That is just what he wants.', 'His extra piece counts more with every trade. Your chances are his king and his nerves, and for that you need the queen.', 'Trade pawns, not pieces. Fewer pawns make it harder for him to win at the end.'),
    pick(QUEENS, 'He is a knight ahead, and his queen looks at yours. Do you take?', ['Yes', 'No'], 1, 'No. Step to h4 and look at h7. He has to answer, and your queen and bishop look at his king.', { after: ['g4h4'] }),
    pick(QUEENS, 'Same board. He offers a pawn trade on the far side instead. Good for you?', ['Yes', 'No'], 0, 'Yes. Behind, every pawn that goes helps you. If his last pawn is gone, a knight alone cannot win.'),
  ], [
    pick(turnFen(QUEENS), 'You are Black, a knight behind. Queens look at each other. Trade?', ['Yes', 'No'], 1, 'No. Queen to h5, at his edge pawn. Make him find a good answer.', { side: 'b' }),
    pick(QUEENS, 'Turn it around: you are the one a knight ahead. What do you want?', ['Trade queens', 'Trade pawns'], 0, 'Queens. The same rule, seen from the other side.'),
  ]),
  { id: 'u-care', name: 'He is ahead, and he stops looking', key: 'mix', mix: ['backRankMate', 'mateIn1', 'fork', 'mateIn2', 'deflection', 'pin', 'discoveredAttack', 'attraction', 'mateIn2', 'skewer'], behind: true, lo: 900, hi: 1400, to: 1500, n: 10, prove: [], steps: [idea('You are at least a piece behind in all of these. He feels safe, and he just stopped looking.', 'People relax when they are winning. That is when they leave the back row open or a queen on the wrong line.', 'It has to be a real chance. Do not throw away more pieces and hope he misses it.')] },
  lesson('u-rook', 'A pawn down: wake up the rook', [
    idea('Rooks are on, and he has one pawn more. Where does your rook stand, and how many squares does it see?', 'A free rook is worth about a pawn. If yours can hit things and go where it likes, you hold most of these.', 'Do not park it behind your own pawn. A rook that only guards is half a rook.'),
    awake,
    pick(FREE, 'His rook goes for your edge pawn. What does yours do?', ['Guard it', 'Hit his edge pawn'], 1, 'Hit his. Your rook goes to e4 and looks at a4. If you only guard, he wins it anyway, and you got nothing.', { after: ['e3e4'] }),
    game(DOWN, 'draw', 18, 'You are a pawn behind. Hold it, and keep the rook free.', 'You held it. He never got through.'),
  ], [turned(awake, { say: 'You are Black, a pawn behind. Where does your rook go?' }), game(FREE, 'draw', 16, 'His rook goes for your pawn. Hold it.', 'Held. A free rook does that.')]),
  lesson('u-fort', 'Rook and pawn against a queen', [
    idea('He has a queen. You have a rook and one pawn that has not moved. Your king stands right behind it.', 'Your pawn guards two squares for the rook. It jumps from one to the other, and his king can never cross that row.', 'Never push the pawn, and never let the rook leave those squares without a check. Then the wall is gone.'),
    tap(FORT, 'Your pawn guards two squares for the rook. It stands on one of them. Tap the other one.', ['c6'], 'Right. Between c6 and e6, back and forth. He cannot do a thing about it.', 'A pawn guards the two squares diagonally in front of it.'),
    pick(FORT, 'Which move would throw it all away?', ['The rook goes to c6', 'The pawn takes a step', 'The king steps to c8'], 1, 'The pawn. It is the wall. If it moves, the rook has no safe home, and the queen wins it with checks.'),
    game(FORT, 'draw', 18, 'You are Black. Hold it against the queen.', 'A queen against a rook, and he could not get in.'),
  ], [game(turnFen(FORT), 'draw', 18, 'You are White this time. Hold the wall.', 'It never moved.'), game(FORT2, 'draw', 16, 'The same wall on the other side. Hold it.', 'Draw. Half a point out of a game that looked lost.')]),
];
