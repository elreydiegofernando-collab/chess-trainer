// The players you have to beat: three for each level, each with a way of playing that people at that level really use.
//   plays  the color he plays        book   his favorite first moves, in order
//   like   what he likes to do after that (see liking below)
//   how    how he plays   spot  how you know it is him   beat  what to do about it
//   ask    the lesson question: three answers to his opening, best / also / risky, each checked with Stockfish
//   again  the same style in another game, for "who is this?"
// The names are made up. scripts/test-road.mjs checks all of it.
const R = (tier, id, name, rating, plays, like, book, how, spot, beat, open, ask, again) => ({ tier, id, name, rating, plays, like, book, how, spot, beat, open, ask, again });
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

export const RIVALS = [
  R(0, 'queen', 'Quick Quinn', 800, 'w', 'queen', ['e2e4', 'd1h5', 'f1c4', 'h5f3', 'g1e2', 'd2d3'],
    'Brings the queen out on move two and aims at f7. It wins in four moves against people who do not look.', 'The queen is out before the knights are.', 'Guard f7, then bring pieces out while hitting the queen. Every time she runs, you gain a move.',
    ['e2e4', 'e7e5', 'd1h5', 'b8c6', 'f1c4', 'g7g6', 'h5f3'], ['The queen went back, and she looks at f7 again. What do you play?', ['best', 'g8f6', 'Knight out, in her way', 'It blocks her and brings out a piece. She is out alone, and you are ahead.'], ['also', 'd8f6', 'Your queen in front of hers', 'It stops everything. If she trades, his attack is over.'], ['risky', 'c6d4', 'Hit the queen with your knight', 'She takes f7 and it is checkmate. Look at his threat before you make your own.']],
    ['e2e4', 'c7c5', 'f1c4', 'e7e6', 'd1f3']),
  R(0, 'grab', 'Grabby Gabe', 875, 'b', 'grab', ['d7d5', 'd8d5', 'd5e5', 'd5a5', 'c8g4', 'g4f3'],
    'Takes every pawn and every piece he can reach, and does not look at what it costs.', 'He keeps taking, his queen is out, and his other pieces are at home.', 'Let him take small things. Every time he does, bring out a piece with a threat. Then look for a fork or a trap.',
    ['e2e4', 'd7d5', 'e4d5', 'd8d5'], ['He took back with the queen. She stands in the middle all alone. What do you play?', ['best', 'b1c3', 'Knight out, at the queen', 'She has to move again. You brought out a piece for free.'], ['also', 'd2d4', 'Take the middle', 'Good too. The knight hits her next move.'], ['risky', 'f1c4', 'Bishop at the queen', 'She just takes it. Nothing guards that bishop.']],
    ['e2e4', 'e7e5', 'g1f3', 'd8f6', 'b1c3', 'f6g6', 'd2d3', 'g6g2']),
  R(0, 'rush', 'Rush Rudy', 950, 'w', 'f7', ['e2e4', 'g1f3', 'f1c4', 'f3g5', 'e4d5', 'd1f3', 'b1c3'],
    'Bishop to c4, then the knight jumps to g5, and both hit f7. This beats a lot of people around 900.', 'Bishop on c4, and the knight moves a second time to get to g5.', 'Close the bishop line with the pawn to d5. Then castle, and the attack is gone.',
    ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6', 'f3g5'], ['Knight and bishop both hit f7, and only your king guards it. What do you play?', ['best', 'd7d5', 'Pawn in the bishop\'s way', 'It closes the line to f7 and opens your own bishop. Now you are the one coming out fast.'], ['also', 'f8c5', 'Bishop out, let him take', 'A wild one. You give a pawn and your king walks, but you get an attack. Only if you know it.'], ['risky', 'h7h6', 'Kick the knight', 'Too slow. He takes f7 and hits your queen and your rook at the same time.']],
    ['e2e4', 'e7e5', 'f1c4', 'g8f6', 'g1f3', 'b8c6', 'd2d3', 'f8e7', 'f3g5']),

  R(1, 'trade', 'Trader Tom', 1050, 'w', 'trade', ['e2e4', 'g1f3', 'f1b5', 'b5c6', 'b1c3'],
    'Trades everything he can, as fast as he can, and hopes you make a mistake in the ending.', 'He takes your knight or offers his queen the first time he can, for no reason.', 'Do not be afraid of trades, but make each one help you. When he trades, take back so your pieces get open lines.',
    ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6', 'b5c6', 'd7c6', 'f3e5'], ['He traded, and then he took your center pawn. How do you get it back?', ['best', 'd8d4', 'Queen to the middle', 'She hits the knight and the pawn behind it. He can save only one.'], ['also', 'd8e7', 'Queen in front of your king', 'Same idea. The knight has to move, and you take the pawn with check behind it.'], ['risky', 'f7f6', 'Kick the knight with a pawn', 'His queen checks from h5, and your king side falls apart.']],
    ['e2e4', 'e7e5', 'd2d4', 'e5d4', 'd1d4', 'b8c6', 'd4d1', 'g8f6', 'c1g5', 'f8e7', 'g5f6']),
  R(1, 'gambit', 'Gambit Gus', 1100, 'w', 'attack', ['e2e4', 'f2f4', 'g1f3', 'f1c4', 'e1g1', 'd2d4'],
    'Gives you a pawn on move two to open lines at your king. He wants you to be greedy or scared.', 'He offers a pawn by the second or third move.', 'Take one pawn, not two. Then bring pieces out and castle. Give the pawn back if it slows you down.',
    ['e2e4', 'e7e5', 'f2f4'], ['He offers you a pawn. What do you do?', ['best', 'e5f4', 'Take it', 'It is a real pawn, and he opened his own king to give it to you. Next, bring your pieces out.'], ['also', 'd7d5', 'Hit back in the middle', 'You ignore the gift and open lines for your own pieces. Strong and simple.'], ['risky', 'f7f6', 'Guard your pawn with a pawn', 'He takes, you take, and his queen checks from h5. Never open that line early.']],
    ['e2e4', 'e7e5', 'd2d4', 'e5d4', 'c2c3', 'd4c3', 'f1c4']),
  R(1, 'london', 'London Lou', 1200, 'w', 'steady', ['d2d4', 'c1f4', 'e2e3', 'c2c3', 'g1f3', 'f1d3', 'b1d2', 'f3e5', 'h2h4'],
    'Plays the same setup every game, whatever you do. Then he puts a knight on e5 and goes for h7.', 'Pawn to d4, bishop to f4, then small pawn moves in a triangle.', 'Hit his center with the c-pawn right away. Trade the bishop that looks at h7.',
    ['d2d4', 'd7d5', 'c1f4', 'g8f6', 'e2e3'], ['He builds his wall. What do you do about it?', ['best', 'c7c5', 'Hit the wall', 'The wall is only strong if nobody touches it. Now he has to decide something every move.'], ['also', 'e7e6', 'Bring out the bishop next', 'Solid. You will trade his good bishop and then hit the center.'], ['risky', 'g7g5', 'Chase the bishop', 'He just takes the pawn. Nothing guards it there.']],
    ['d2d4', 'g8f6', 'g1f3', 'e7e6', 'c1f4', 'b7b6', 'e2e3', 'c8b7', 'c2c3']),

  R(2, 'pin', 'Pinning Pete', 1300, 'b', 'pin', ['e7e5', 'b8c6', 'f8c5', 'd7d6', 'c8g4', 'g8f6', 'c6d4'],
    'Pins your knight to your queen and then piles up on it, until your king side opens.', 'His bishop goes to g4 as soon as your knight is on f3.', 'Ask the bishop right away with the h-pawn. Or bring a knight to d2 to back up the pinned one.',
    ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'e1g1', 'd7d6', 'c2c3', 'g8f6', 'd2d3', 'c8g4'], ['He pins your knight to your queen. What do you play?', ['best', 'h2h3', 'Ask the bishop', 'He has to take or go back. Either way, you decide when the pin ends.'], ['also', 'b1d2', 'Back up the knight', 'Now if he takes, a piece takes back, and your pawns stay whole.'], ['risky', 'd3d4', 'Open the middle', 'Your knight is pinned, so it does not really guard that pawn. He wins it.']],
    ['e2e4', 'e7e5', 'g1f3', 'd7d6', 'd2d3', 'c8g4']),
  R(2, 'sicilian', 'Sicilian Sal', 1400, 'b', 'counter', ['c7c5', 'd7d6', 'c5d4', 'g8f6', 'a7a6', 'e7e5', 'c8e6', 'f8e7'],
    'Answers your king pawn from the side. He gives you space, and comes back at you on the c-line.', 'You play e4, he answers with the c-pawn.', 'Bring your pieces out fast and open the middle while he is behind. You attack his king, he attacks the queen side, so be first.',
    ['e2e4', 'c7c5'], ['He hits the middle from the side. What do you play?', ['best', 'g1f3', 'Knight out', 'You get ready to open the middle, and you will be ahead in pieces.'], ['also', 'b1c3', 'The other knight out', 'Good too, and a little quieter.'], ['risky', 'd1h5', 'Queen out', 'There is nothing to hit. His knight comes out and chases her.']],
    ['e2e4', 'c7c5', 'g1f3', 'b8c6', 'd2d4', 'c5d4', 'f3d4', 'g7g6']),
  R(2, 'storm', 'Stormy Stan', 1500, 'w', 'storm', ['d2d4', 'b1c3', 'c1f4', 'e2e3', 'g1f3', 'd1d3', 'e1c1', 'h2h4', 'h4h5', 'g2g4'],
    'Castles on the other side from you and throws his pawns at your king.', 'He castles long, and then the h-pawn starts to run.', 'Do not sit and guard. Run your own pawns at his king. In a race, the faster one wins.',
    ['d2d4', 'd7d5', 'b1c3', 'g8f6', 'c1f4', 'e7e6', 'e2e3', 'f8e7', 'g1f3', 'e8g8', 'd1d3', 'b8c6', 'e1c1', 'a7a6', 'h2h4'], ['He castled on the other side, and his pawn is coming. What do you play?', ['best', 'b7b5', 'Run at his king too', 'It is a race now, and your pawns are on the way. He has to spend moves on you.'], ['also', 'c6b4', 'Knight at his queen', 'It gains a move near his king.'], ['risky', 'h7h6', 'Push the pawn in front of your king', 'That gives his pawns something to grab, and the line opens faster.']],
    ['e2e4', 'd7d6', 'd2d4', 'g8f6', 'b1c3', 'g7g6', 'c1e3', 'f8g7', 'd1d2', 'e8g8', 'e1c1', 'b8c6', 'h2h4']),

  R(3, 'grind', 'Grinder Greg', 1600, 'b', 'trade', ['e7e5', 'g8f6', 'd7d6', 'f6e4', 'd6d5', 'f8d6', 'e8g8'],
    'Copies you, trades the center, and waits for an even ending. Then he plays it better than you.', 'He answers your knight with the same knight instead of guarding his pawn.', 'Get your pieces out faster while he copies. Keep a pawn up in space, and know your rook endings.',
    ['e2e4', 'e7e5', 'g1f3', 'g8f6', 'f3e5', 'd7d6'], ['He did not take back at once. He hit your knight first. What do you play?', ['best', 'e5f3', 'Back to where it came from', 'It looks slow, but it is the best square. He spends moves to get his pawn back.'], ['also', 'e5d3', 'Back to the middle', 'It works. The knight is a little in the way of your own pawn.'], ['risky', 'e5f7', 'Give the knight for two pawns', 'It is fun and people play it. But his king is fine, and he is a piece up.']],
    ['e2e4', 'e7e5', 'g1f3', 'g8f6', 'd2d4', 'f6e4']),
  R(3, 'wall', 'Wally Wall', 1700, 'b', 'counter', ['e7e6', 'd7d5', 'c7c5', 'b8c6', 'd8b6', 'g8e7'],
    'Builds a locked wall, lets you push, and then breaks your center from the side.', 'You play e4, he answers with a small step, and then d5.', 'Take the space and keep the back pawn of your chain guarded. Attack on the king side, where you have room.',
    ['e2e4', 'e7e6', 'd2d4', 'd7d5'], ['He hits your center pawn. What do you play?', ['best', 'b1c3', 'Guard it with the knight', 'A new piece, and he still has to decide what to do in the middle.'], ['also', 'e4e5', 'Push past', 'You get space and lock his bishop in. Now guard the pawn behind it, because that is his target.'], ['risky', 'f2f3', 'Guard it with a pawn', 'It takes the best square from your knight and opens your king.']],
    ['e2e4', 'e7e6', 'd2d4', 'd7d5', 'e4e5', 'c7c5', 'c2c3', 'd8b6']),
  R(3, 'hunter', 'Hunter Hank', 1800, 'w', 'attack', ['e2e4', 'b1c3', 'f2f4', 'g1f3', 'f1c4', 'd2d3', 'e1g1'],
    'A slow looking knight move first, and then the f-pawn goes. He opens the f-line at your king.', 'Knight to c3 before the other knight, then the pawn to f4.', 'Hit back in the middle at once. An attack on the side fails when the middle opens.',
    ['e2e4', 'e7e5', 'b1c3', 'g8f6', 'f2f4'], ['He opens fire on the side. What is the rule? What do you play?', ['best', 'd7d5', 'Hit back in the middle', 'When he attacks on the side, open the middle. His king is still there.'], ['also', 'd7d6', 'Hold the pawn', 'Solid. He is a little more comfortable, but nothing is broken.'], ['risky', 'b8c6', 'Guard it with a knight', 'He takes, and then his center pawns chase your knights around the board.']],
    ['e2e4', 'c7c5', 'b1c3', 'b8c6', 'f2f4', 'g7g6', 'g1f3']),

  R(4, 'indian', 'Indian Ivan', 1900, 'b', 'counter', ['g8f6', 'g7g6', 'f8g7', 'd7d6', 'e8g8', 'e7e5', 'b8c6', 'c6e7', 'f6d7', 'f7f5'],
    'Lets you have the whole middle, then attacks it, and ends up storming your king.', 'His bishop goes to g7 and he puts no pawn in the middle.', 'Take the space and bring pieces, do not just push. When the middle locks, go fast on the queen side.',
    ['d2d4', 'g8f6', 'c2c4', 'g7g6', 'b1c3', 'f8g7', 'e2e4', 'd7d6'], ['You own the middle. What now?', ['best', 'g1f3', 'Knight out', 'You have the space. Now put pieces behind it so it cannot be broken.'], ['also', 'f1e2', 'Bishop out, castle next', 'Calm and strong.'], ['risky', 'e4e5', 'Push again', 'Too far. He takes, the queens come off, and your pawns are only targets.']],
    ['e2e4', 'd7d6', 'd2d4', 'g8f6', 'b1c3', 'g7g6', 'g1f3', 'f8g7']),
  R(4, 'squeeze', 'Squeeze Suzy', 2000, 'w', 'steady', ['c2c4', 'b1c3', 'g2g3', 'f1g2', 'g1f3', 'e1g1', 'd2d3', 'a1b1', 'b2b4'],
    'Never attacks at first. She takes the light squares and slowly runs you out of moves.', 'The c-pawn first, then a bishop on the long line from g2.', 'Take the middle that she leaves you. Trade a pair of pieces if you feel short of room.',
    ['c2c4', 'e7e5', 'b1c3', 'g8f6', 'g2g3'], ['She is taking her time. What do you do with yours?', ['best', 'd7d5', 'Open the middle', 'She has no pawn there, so take it. Your pieces get free squares.'], ['also', 'f8b4', 'Bishop at the knight', 'You are ready to trade the piece that guards the light squares.'], ['risky', 'e5e4', 'Push past', 'The pawn is too far from its friends, and she wins it.']],
    ['c2c4', 'g8f6', 'g2g3', 'e7e6', 'f1g2', 'd7d5', 'g1f3', 'f8e7']),
  R(4, 'qgambit', 'Queenside Quincy', 2100, 'w', 'steady', ['d2d4', 'c2c4', 'b1c3', 'c1g5', 'e2e3', 'g1f3', 'c4d5', 'f1d3', 'd1c2', 'e1g1', 'a1b1', 'b2b4'],
    'Offers the c-pawn, trades in the center, and then plays the two against three plan on the queen side.', 'Pawns to d4 and c4 in the first two moves.', 'Hold the center with a pawn. Know the plan he is going for, and trade the pieces that make it work.',
    ['d2d4', 'd7d5', 'c2c4'], ['He offers the c-pawn. What do you play?', ['best', 'e7e6', 'Hold the center', 'If he takes, a pawn takes back and you still have the middle.'], ['also', 'c7c6', 'Hold it the other way', 'Your bishop stays free to come out. Just as good.'], ['risky', 'b7b5', 'Guard a pawn you do not have yet', 'He takes it for free. You gave a pawn and got nothing.']],
    ['d2d4', 'g8f6', 'c2c4', 'e7e6', 'b1c3', 'd7d5', 'c4d5', 'e6d5', 'c1g5']),

  R(5, 'spanish', 'Spanish Sofia', 2200, 'w', 'steady', ['e2e4', 'g1f3', 'f1b5', 'b5a4', 'e1g1', 'f1e1', 'a4b3', 'c2c3', 'h2h3', 'd2d4'],
    'Puts slow pressure on the piece that guards your center, for twenty moves, and never lets go.', 'Bishop to b5, and when you ask it, it goes back to a4 and stays.', 'Bring your pieces out, castle, and only then take space on the queen side. Do not grab in the middle unless you counted it.',
    ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6', 'b5a4', 'g8f6', 'e1g1'], ['She castled and left a pawn hanging. What do you play?', ['best', 'f8e7', 'Bishop out, castle next', 'King first. Everything else can wait.'], ['also', 'f6e4', 'Take the pawn', 'You can. But she opens the middle at once, so you have to know the next moves.'], ['risky', 'f6g4', 'Knight toward her king', 'One piece alone. She kicks it, and then takes the whole middle.']],
    ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'g8f6', 'e1g1', 'f8c5']),
  R(5, 'rock', 'Rocky Rhodes', 2300, 'b', 'trade', ['c7c6', 'd7d5', 'd5e4', 'c8f5', 'f5g6', 'h7h6', 'b8d7', 'g8f6', 'e7e6', 'd8c7'],
    'Solid as a rock. No weak pawns, good bishop outside, and he waits for you to push too far.', 'You play e4, he answers with a small step of the c-pawn, and then d5.', 'Take space and do not hurry. Make him choose where his king goes, then attack that side.',
    ['e2e4', 'c7c6', 'd2d4', 'd7d5'], ['He hits your center with the c-pawn behind it. What do you play?', ['best', 'b1c3', 'Guard with the knight', 'Simple and strong. If he takes, your knight stands in the middle.'], ['also', 'e4e5', 'Push past', 'Space for you. His bishop does get out this time, so be ready for it.'], ['risky', 'c2c4', 'Hit back from the side', 'You leave your center pawn hanging. He takes it, and you have to play for it.']],
    ['e2e4', 'c7c6', 'd2d4', 'd7d5', 'b1c3', 'd5e4', 'c3e4', 'c8f5']),
  R(5, 'counter', 'Counter Cass', 2400, 'b', 'counter', ['g8f6', 'g7g6', 'd7d5', 'f6d5', 'd5c3', 'f8g7', 'c7c5', 'e8g8', 'b8c6', 'c8g4'],
    'Lets you build a big center on purpose, and then hits it from every side.', 'A bishop headed for g7, and then the pawn to d5 right at your center.', 'Take the center and guard it with pieces, not hope. If it holds, you win. If it falls, she does.',
    ['d2d4', 'g8f6', 'c2c4', 'g7g6', 'b1c3', 'd7d5'], ['She invites you to take the middle. What do you play?', ['best', 'c4d5', 'Take, then build the center', 'You get two pawns in the middle. It is now a fight about whether they stand.'], ['also', 'g1f3', 'Knight out first', 'It guards the center before you grow it.'], ['risky', 'c4c5', 'Push past', 'You let go of the center, and she breaks it from both sides.']],
    ['d2d4', 'g8f6', 'c2c4', 'g7g6', 'g1f3', 'f8g7', 'b1c3', 'd7d5']),
];
export const byId = (id) => RIVALS.find((r) => r.id === id);
// Out of three names, which ones to offer when the question is "who is this?": two others that play the same color, close in level.
export function lineup(r) { const near = RIVALS.filter((x) => x !== r && x.like !== r.like).sort((a, b) => (a.plays === r.plays ? 0 : 5) - (b.plays === r.plays ? 0 : 5) || Math.abs(a.tier - r.tier) - Math.abs(b.tier - r.tier)).filter((x, i, all) => all.findIndex((y) => y.like === x.like) === i).slice(0, 2); return [r, ...near].sort((a, b) => (a.id < b.id ? -1 : 1)); }
// His next opening move: the first one on his list that he can still play, for the first ten moves.
export function bookMove(r, chess) { const n = Math.floor(chess.history().length / 2); if (n >= r.book.length + 2 || n > 11) return null; const all = chess.moves({ verbose: true }), done = chess.history({ verbose: true }).filter((m) => m.color === r.plays).map((m) => m.from + m.to); for (const u of r.book) { if (done.includes(u)) continue; if (all.some((m) => m.from + m.to === u)) return u; } return null; }
// How much he likes a move, on top of how good it is. 1 = no opinion.
export function liking(style, m, chess) {
  const even = m.captured && VALUE[m.captured] === VALUE[m.piece], check = /[+#]/.test(m.san), f = m.to[0], up = m.color === 'w' ? Number(m.to[1]) : 9 - Number(m.to[1]);
  if (style === 'queen') return m.piece === 'q' ? 2.2 : check ? 1.8 : 1; if (style === 'grab') return m.captured ? 3 : 1; if (style === 'trade') return even ? 3 : 1;
  if (style === 'f7') return m.to[0] === 'f' && up >= 7 ? 2.5 : check ? 1.7 : 1; if (style === 'pin') return m.piece === 'b' && up >= 4 ? 2 : 1; if (style === 'storm') return m.piece === 'p' && 'fgh'.includes(f) ? 2.6 : 1;
  if (style === 'attack') return check ? 2 : up >= 5 && m.piece !== 'p' ? 1.5 : 1; if (style === 'counter') return m.piece === 'p' && 'cdef'.includes(f) && up >= 4 ? 1.8 : 1; return m.piece === 'p' && up >= 5 ? 0.8 : 1;
}
