// "See it in your head": reading ahead without touching a piece. The boards come from aheadset.js, the answers from ahead.js.
import { parse } from './patterns.js';
import { load, NAME } from './lessons.js';
import { idea, tap, pick, lesson } from './steps.js';
import { ahead, onlyStep, willHit, takes } from './ahead.js';
import { AHEAD } from './aheadset.js';

const cap = (t) => t[0].toUpperCase() + t.slice(1);
export const okFor = (a) => (a.mate ? `Right. The ${NAME[a.piece]} on ${a.right[0]}, and it is checkmate.` : `Right. The ${NAME[a.piece]} takes the ${NAME[a.took]} on ${a.right[0]}.`);
export const NOT = 'Not there. Play the moves again in your head, one at a time, and look at the board after each one.';
const MAKE = {
  deep: (text, deep) => { const a = ahead(parse(text), deep); return tap(a.fen, a.say, a.right, okFor(a), NOT, { then: a.then }); },
  king: ([fen, u]) => { const a = onlyStep(fen, u); return tap(fen, a.say, a.right, `Right. ${cap(a.right[0])} is his only square.`, 'He cannot go there, or he is still in check there. Go around his king, one square at a time.', { then: a.then }); },
  hits: ([fen, u]) => { const a = willHit(fen, u); return tap(fen, a.say, a.right, 'Right. You see it before he plays it, so you have time to stop it.', 'It would not hit that one. Put the piece on its new square in your head, then follow its lines.', { then: a.then }); },
  count: ([fen, sq]) => { const a = takes(fen, sq), man = load(fen).get(sq); return pick(fen, `Look only at his ${NAME[man.type]} on ${sq}. You take it, and everyone who can takes back. How do you come out?`, ['Ahead', 'Even', 'Behind'], a.v > 0 ? 0 : a.v ? 2 : 1, `${['Ahead', 'Even', 'Behind'][a.v > 0 ? 0 : a.v ? 2 : 1]}. ${a.ok}`, { after: a.line }); },
};
const set = (id, name, key, made, idea1, x = {}) => { const all = AHEAD[key].map(made); return lesson(id, name, [idea(...idea1), ...all.slice(0, 4)], all.slice(4), x); };

export const CALC = [
  set('c-count', 'Count the takes', 'count', MAKE.count, ['How many of yours hit that square, how many of his guard it, and what is the first piece worth?', 'Fights on one square are just counting. Take with the cheapest piece first, and count what each side has lost when it stops.', 'You do not have to finish it. Stop as soon as the next take would cost you more than it gets.']),
  set('c-king', 'You check. Where does he go?', 'king', MAKE.king, ['Say your check in your head. Then go around his king, one square at a time. Which one is still free?', 'A check makes his answer easy to guess. If he has only one square, you already know the next board.', 'Look at what your own pieces cover after the move. The piece that moved covers new squares and leaves old ones.']),
  set('c-hits', 'What will it hit from there?', 'hits', MAKE.hits, ['Take one piece of his and put it on another square in your head. What does it look at now?', 'Most blunders at 900 are one move deep. His piece moves once, and two of yours are hit. See that jump first and it never happens.', 'Knights are the hard ones. From its new square, count the jump both ways: two and one, one and two.']),
  set('c-win', 'You move, he answers. Then what?', 'win', (t) => MAKE.deep(t, 2), ['Read the two moves slowly. After each one, look at the board again as if they were really played.', 'Almost every trick is two of your moves with one of his in between. If you can see three moves, you can see most tricks.', 'Do not forget what left a square. A piece that moved does not guard its old line any more.']),
  set('c-mate', 'See the mate before you check', 'mate', (t) => MAKE.deep(t, 2), ['You check, he has an answer, and then it is mate. Find the last square before you play the first move.', 'If you see the end, you play the start without fear, even when it costs you a queen.', 'A check that leads nowhere only helps his king to a better square. See the end first.']),
  set('c-win2', 'You move, he answers, harder', 'win2', (t) => MAKE.deep(t, 2), ['The same thing, with more pieces around. Ask what his answer leaves behind.', 'His answer is often forced, and a forced piece has to leave its post. What it was guarding is now yours.', 'Do not stop at the first thing you see. Look for the biggest thing he leaves.']),
  set('c-three', 'Three moves deep', 'three', (t) => MAKE.deep(t, 3), ['Four moves are told now, and you find the fifth. Stop after every pair and look at the new board.', 'Long tricks are short tricks in a row. Each check or take leaves him one good answer, so the line stays narrow.', 'If the picture gets foggy, start again from the real board. It is faster than guessing.']),
  set('c-three2', 'Three moves deep, harder', 'three2', (t) => MAKE.deep(t, 3), ['Same as before, against better defense. Hold the new board in your head after each pair of moves.', 'Players at 1500 are not faster than you. They see one more move, and they check the end of the line before they start it.', 'Count the pieces at the end. A nice line that leaves you a rook behind is not nice.']),
];
