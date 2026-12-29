// "See the board": quick lessons where you tap what is there. No moves, only looking.
// The answers are worked out from the rules. scripts/pick-eyes.mjs picks the positions, and scripts/test-road.mjs works every answer out again.
import { load } from './lessons.js';
import { idea, tap, lesson } from './steps.js';
import { EYES } from './eyeset.js';

const WORTH = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 99 }, other = (c) => (c === 'w' ? 'b' : 'w');
const men = (c) => c.board().flat().filter(Boolean);
const flip = (fen) => { const f = fen.split(' '); f[1] = other(f[1]); f[3] = '-'; return f.join(' '); };
const tried = (c, m) => { const x = load(c.fen()); x.move({ from: m.from, to: m.to, promotion: m.promotion }); return x; };
const once = (list) => [...new Set(list)].sort();
const kingOf = (c, color) => men(c).find((p) => p.type === 'k' && p.color === color).square;

const file = (p) => p.square.charCodeAt(0);
// What the side to move wins right away: something cheaper takes it, or nothing takes back.
const wins = (x) => x.moves({ verbose: true }).filter((m) => m.captured && m.captured !== 'p').filter((m) => WORTH[m.piece] < WORTH[m.captured] || !tried(x, m).moves({ verbose: true }).some((r) => r.to === m.to)).map((m) => m.to);
// The same position if it were his move, or null when that makes no sense.
const his = (c) => { if (c.isCheck()) return null; const x = load(flip(c.fen())); return x.isCheck() ? null : x; };

// Each one takes the position and gives back the squares to tap, or null when the position does not fit.
const FIND = {
  // His pieces, not pawns, that nothing of his guards.
  loose(c) { const him = other(c.turn()); return men(c).filter((p) => p.color === him && !'pk'.includes(p.type) && !c.attackers(p.square, him).length).map((p) => p.square); },
  // Everything of his that guards one piece of his.
  guards(c) {
    const him = other(c.turn()), of = men(c).filter((p) => p.color === him && !'pk'.includes(p.type) && c.attackers(p.square, c.turn()).length).map((p) => p.square);
    for (const at of of) { const right = c.attackers(at, him), x = load(c.fen()); x.remove(at); x.put({ type: 'n', color: c.turn() }, at); // every guard has to be able to take back for real
      const real = once(load(flip(x.fen())).moves({ verbose: true }).filter((m) => m.to === at).map((m) => m.from)); if (right.length >= 1 && right.length <= 3 && real.join() === once(right).join()) return { at, right }; } return null;
  },
  // Everything of yours that can take one piece of his right now.
  hit(c) {
    const by = {}; for (const m of c.moves({ verbose: true })) if (m.captured && m.captured !== 'p') (by[m.to] ??= []).push(m.from);
    const at = Object.keys(by).sort().find((s) => new Set(by[s]).size > 1); return at ? { at, right: by[at] } : null;
  },
  // Your pieces, not pawns, that he can win next if you do nothing.
  threat(c) { const x = his(c); return x && wins(x); },
  // Your pieces that can give check this move.
  checks(c) { return c.moves({ verbose: true }).filter((m) => tried(c, m).isCheck()).map((m) => m.from); },
  // The empty squares his king could go to if it were his move.
  run(c) { if (c.isCheck()) return null; const x = load(flip(c.fen())); if (x.isCheck()) return null; const all = x.moves({ verbose: true }).filter((m) => m.piece === 'k' && !/[kq]/.test(m.flags)); return all.some((m) => m.captured) ? null : all.map((m) => m.to); },
  // His pieces that are pinned to his king.
  pinned(c) {
    const him = other(c.turn()), k = kingOf(c, him); if (c.isAttacked(k, c.turn())) return null;
    return men(c).filter((p) => p.color === him && p.type !== 'k').filter((p) => { const x = load(c.fen()); x.remove(p.square); return x.isAttacked(k, c.turn()); }).map((p) => p.square);
  },
  // The one empty, safe square where your knight hits two big pieces.
  fork(c) {
    const him = other(c.turn()), good = c.moves({ verbose: true }).filter((m) => m.piece === 'n').filter((m) => { const x = tried(c, m); const two = men(x).filter((p) => p.color === him && 'kqr'.includes(p.type) && x.attackers(p.square, c.turn()).includes(m.to)); return two.length > 1 && !x.attackers(m.to, him).length; });
    return good.length === 1 && !good[0].captured ? [good[0].to] : null;
  },
  // The one empty square where your queen gives mate.
  mate(c) { const all = c.moves({ verbose: true }).filter((m) => tried(c, m).isCheckmate()); return all.length === 1 && all[0].piece === 'q' && !all[0].captured ? [all[0].to] : null; },
  // His pieces, not pawns, that you can win right now.
  free(c) { return c.isCheck() ? null : wins(c); },
  // The one square where he gives mate next, if you do nothing.
  hismate(c) { const x = his(c); if (!x) return null; const all = once(x.moves({ verbose: true }).filter((m) => tried(x, m).isCheckmate()).map((m) => m.to)); return all.length === 1 ? all : null; },
  // The one square where his knight hits two of your big pieces next.
  hisfork(c) { const x = his(c); return x && FIND.fork(x); },
  // One piece of yours is hit. The empty squares where he cannot win it.
  safe(c) {
    const at = once(FIND.threat(c) || []); if (at.length !== 1 || c.get(at[0]).type === 'k') return null;
    const go = c.moves({ square: at[0], verbose: true }); if (go.some((m) => m.captured)) return null;
    return { at: at[0], right: go.filter((m) => !wins(tried(c, m)).includes(m.to)).map((m) => m.to) };
  },
  // His pawns with no pawn of his on the line to the left or to the right.
  lone(c) { const him = other(c.turn()), all = men(c).filter((p) => p.type === 'p' && p.color === him); return all.filter((p) => !all.some((o) => Math.abs(file(o) - file(p)) === 1)).map((p) => p.square); },
  // Your pawns that no pawn of his can stop or take any more.
  passed(c) { const me = c.turn(), all = men(c).filter((p) => p.type === 'p'), up = me === 'w' ? 1 : -1; return all.filter((p) => p.color === me && !all.some((o) => o.color !== me && Math.abs(file(o) - file(p)) < 2 && (o.square[1] - p.square[1]) * up > 0)).map((p) => p.square); },
};
export function look(key, fen) { const r = FIND[key](load(fen)); if (!r) return null; const { at = null, right } = Array.isArray(r) ? { right: r } : r, list = once(right); return list.length >= 1 && list.length <= 3 ? { at, right: list } : null; }

const TAP = (n) => ['', 'Tap it.', 'Tap both.', 'Tap all three.'][n], ONE = ['', 'One', 'Two', 'Three'];
const WORDS = {
  loose: (n) => [`${ONE[n]} of his pieces ${n > 1 ? 'have' : 'has'} nobody guarding ${n > 1 ? 'them' : 'it'}. ${TAP(n)}`, `Right. Nobody guards ${n > 1 ? 'them' : 'it'}. That is a target.`, 'Something guards that one, or it is a pawn. Follow every line that ends there.'],
  guards: (n, at) => [`What guards his piece on ${at}? ${TAP(n)}`, `Right. ${n > 1 ? `${ONE[n]} guards. Bring more hitters than that and you win something.` : 'One guard. Take it away and the piece is loose.'}`, 'That one does not guard it. Which of his pieces could take back there?'],
  hit: (n, at) => [`Which of your men can take on ${at} right now? ${TAP(n)}`, `Right. ${ONE[n]} of yours can take there. Always start with the cheapest one.`, `That one cannot take on ${at}.`],
  threat: (n) => [`It is your move. What does he win next if you do nothing? ${TAP(n)} (Pawns do not count.)`, `Right. You have to do something about ${n > 1 ? 'them' : 'it'} now.`, 'He cannot win that one. It is guarded, or nothing of his hits it.'],
  checks: (n) => [`${ONE[n]} of your pieces can give check on this move. ${TAP(n)}`, 'Right. Every turn, find all your checks before you think about anything else.', 'That one has no check. Try every square it can go to.'],
  run: (n) => [`If it were his move, where could his king go? ${n > 1 ? `${ONE[n]} squares.` : 'One square.'} ${TAP(n)}`, `Right. Only ${['', 'one square', 'two squares', 'three squares'][n]}. Cover ${n > 1 ? 'those' : 'that'} first, and the next check can be mate.`, 'He cannot go there. Something of yours looks at it, or it is too far.'],
  pinned: (n) => [`${ONE[n]} of his ${n > 1 ? 'men are' : 'men is'} stuck in front of his king and cannot step off the line. ${TAP(n)}`, `Right. ${n > 1 ? 'They are pinned. They cannot guard anything off that line, so do not count them.' : 'It is pinned. It cannot guard anything off that line, so do not count it.'}`, 'That one can move freely. Follow your own lines to his king.'],
  fork: () => ['Your knight can hit two big pieces at once, and nobody can take it. Tap the square.', 'Right. One jump, two targets.', 'Not there. Look where his king, queen and rooks stand, then count back one jump.'],
  mate: () => ['Your queen can give mate in one. Tap the square.', 'Right. She is guarded or out of reach, and his king has nowhere left.', 'Not there. He gets out, or he takes her.'],
  free: (n) => [`${ONE[n]} of his pieces can be won right now. ${TAP(n)} (Pawns do not count.)`, 'Right. Nothing takes back, or you pay less than you get.', 'Taking that one costs you more than you get, or you cannot reach it.'],
  hismate: () => ['It is your move, but he wants to give mate in one. Tap the square he wants.', 'Right. Whatever you play now, it has to deal with that square.', 'Not that one. Look at your king, then at every check he has.'],
  hisfork: () => ['His knight wants to hit two of your big pieces at once. Tap the square it is going to.', 'Right. Guard that square, or move one of the two before it lands.', 'Not there. Find your king, queen and rooks, and count one jump back from each.'],
  safe: (n, at) => [`He wins your piece on ${at} if it stays. Where is it safe? ${n > 1 ? `${ONE[n]} squares.` : 'One square.'} ${TAP(n)}`, `Right. ${n > 1 ? 'Those are' : 'That is'} the only safe ${n > 1 ? 'squares' : 'square'}. Now ask which move does something useful too.`, 'He wins it there as well, or it cannot go there.'],
  lone: (n) => [`${ONE[n]} of his pawns ${n > 1 ? 'have' : 'has'} no pawn next door to help. ${TAP(n)}`, `Right. Only pieces can guard ${n > 1 ? 'them' : 'it'}, so his pieces get stuck doing that.`, 'That one has a pawn on the next line that can help it.'],
  passed: (n) => [`${ONE[n]} of your pawns can never be stopped by a pawn of his. ${TAP(n)}`, `Right. ${n > 1 ? 'Those are' : 'That is'} what you push when the pieces are gone.`, 'One of his pawns still stands in the way, or can take it on the way up.'],
};
const TOPICS = [
  ['loose', 'Tap his loose pieces', 'His pieces that no other piece of his guards.', 'Almost every trick wins a loose piece. If you see them first, you know where to aim.', 'They change every move. A piece that was safe a moment ago can be loose now.'],
  ['threat', 'What does he want?', 'His last move. Which of your pieces does he hit now?', 'Most games around 900 are lost because a piece stood there to be taken. This look takes two seconds.', 'Guarded is not always safe. If something cheaper hits it, you still lose.'],
  ['checks', 'Find every check', 'Each piece of yours, one by one: can it get to a square that hits his king?', 'A check is the one move he has to answer. If you know all of them, you will not miss a win.', 'A check is not a good move just because it is a check. First find them, then choose.'],
  ['hit', 'Who can take there?', 'One piece of his, and everything of yours that reaches it.', 'You win a fight on a square when you have more hitters than he has guards.', 'A pinned piece does not count, because it cannot take.'],
  ['guards', 'Who guards it?', 'One piece of his, and everything of his that could take back there.', 'Taking is easy to see. What takes back is what people miss.', 'The king guards too, but only when nothing else of yours hits that square.'],
  ['run', 'Where can his king go?', 'The squares around his king: his own men, and the squares you hit.', 'Mate is a check plus no way out. Count the ways out first.', 'His own pieces help you. They stand on squares he would like to use.'],
  ['pinned', 'Stuck in front of his king', 'Your bishops, rooks and queen, and what stands between them and his king.', 'A pinned piece cannot move off the line. It looks like a guard, but it is not one.', 'It can still move along the line, and take the piece that pins it.'],
  ['fork', 'Tap the fork square', 'Your knight, and two big pieces of his on squares of the same color.', 'A knight hits both, and he can only save one.', 'The square has to be safe. If he can take the knight, there is no fork.'],
  ['mate', 'Tap the mate square', 'Your queen, and the squares next to his king.', 'Finding the last move fast wins games when the clock is low.', 'She has to be guarded there, or too far away for him to take.'],
];
const ask = (key, fen) => { const { at, right } = look(key, fen), [say, ok, no] = WORDS[key](right.length, at); return { ...tap(fen, say, right, ok, no), see: key }; };
// v is the easy set, w the full boards.
function course(set, [key, name, ...own]) {
  const list = EYES[set + key] || [], boards = list.filter((fen) => look(key, fen)).map((fen) => ask(key, fen));
  return { ...lesson(`${set}-${key}`, name, [idea(...own), ...boards.slice(0, 4)], boards.slice(4)), fen: list[0] };
}
// The same nine questions on boards with almost everything still on. The tip is a new one.
const HARD = [
  ['loose', 'Loose pieces, full board', 'Go piece by piece, and ask the same thing each time: who guards you?', 'On a full board your eyes jump to the action. Loose pieces stand where nothing is going on.', 'A piece guarded only by the king or the queen is almost loose. Remember those too.'],
  ['threat', 'What does he want? Full board', 'Every line of his that ends on your side, long bishops first.', 'The one you miss is the long one, from the far corner. Follow each line all the way.', 'More than one piece can be in trouble. Do not stop at the first one.'],
  ['checks', 'Every check, full board', 'All your pieces, and the ones standing in front of your own lines.', 'Moving a piece out of the way can be a check too. Those are the ones people miss.', 'Find them all first. Judge them after.'],
  ['hit', 'Who can take there? Full board', 'Pawns first, then knights and bishops, then rooks, queen and king.', 'If you count in the same order every time, you do not forget one.', 'The king can only take when nothing of his guards the square.'],
  ['guards', 'Who guards it? Full board', 'Look out from the piece in every direction, and add the knights at the end.', 'Knights are the guards you forget, because there is no line to follow.', 'Two guards and three hitters means you win something. Count both sides.'],
  ['run', 'His way out, full board', 'The eight squares around his king, one after the other.', 'Go around like a clock. It takes three seconds and you do not skip one.', 'A square next to his king is only free if no line of yours goes through it.'],
  ['pinned', 'Pinned pieces, full board', 'Your long pieces, and the first man on each line to his king.', 'If only one man stands between, he is stuck. That is a free target.', 'Two men between means nobody is pinned yet. One of them can still go.'],
  ['fork', 'The fork square, full board', 'Every square your knight reaches, and what it would hit from there.', 'Start from his king and queen and go one jump back. That is faster than trying every move.', 'Check that no pawn of his guards the square.'],
  ['mate', 'The mate square, full board', 'Her checks next to his king, and her checks from far away.', 'Most of the time one of your other pieces already took his way out. Find that piece first.', 'If he can block or take, it is only a check.'],
];
// Third set: what he wants to do to you, and what the pawns say.
const MORE_LOOKS = [
  ['free', 'What can you win right now?', 'Every piece of his that you can take, and what takes back.', 'Loose is not enough, you also have to reach it. This is the look that wins games at 900.', 'Work out what takes back before you touch the piece.'],
  ['hismate', 'Does he threaten mate?', 'Your own king: how many squares does he have, and which checks does the other side have?', 'You lose more games to a mate you did not see than to anything clever. One look at your king each move stops that.', 'His queen next to your king with a helper behind her is the one you see most.'],
  ['hisfork', 'His fork is coming', 'His knights, and one jump further. Then your king, queen and rooks.', 'A fork is easy to stop before it lands and impossible after.', 'It only works if you cannot take the knight there. Check that too.'],
  ['safe', 'Where can it run?', 'Your piece is hit. Go through its squares one at a time.', 'People move the piece fast and lose it one move later. A safe square is one he cannot win it on.', 'Sometimes there is only one. If there is none, guard it or hit something bigger.'],
  ['lone', 'Pawns with no friends', 'His pawns, line by line. Is there one on the next line?', 'A pawn with no neighbor can only be guarded by pieces. That gives you a target for the whole game.', 'In front of it is the best square for your knight.'],
  ['passed', 'Your free pawns', 'Your pawns, and the three lines in front of each one.', 'If no pawn of his is on those lines ahead of it, only pieces can stop it. That wins endings.', 'Count the lines next to it too, not just its own.'],
];
export const MORE_KEYS = MORE_LOOKS.map((t) => t[0]);
export const SEE = [{ name: 'See the board', about: 'No moves, only looking. Nine boards at a time, about two minutes. The fastest way to stop losing pieces.', lessons: TOPICS.map((t) => course('v', t)) }, { name: 'See the board, full', about: 'The same questions with almost everything still on the board, like move 15 of your own game.', lessons: HARD.map((t) => course('w', t)) }, { name: 'See what he wants', about: 'His mate, his fork, where your piece can run, and which pawns are weak or free.', lessons: MORE_LOOKS.map((t) => course('x', t)) }];
export const TOPIC_KEYS = TOPICS.map((t) => t[0]);
