// Checks the list of his own blunders: what goes on it, when it comes back, when it leaves.
import { Chess } from '../site/vendor/chess.js';
import { explainMove, flip } from '../site/js/why.js';
import { PATTERNS } from '../site/js/patterns.js';
import * as BL from '../site/js/blunders.js';
const bad = []; let n = 0; const must = (ok, what) => { n += 1; if (!ok) bad.push(what); }, DAY = 86400000, now = 1.8e12;
// 1.e4 e5 2.Qh5 Nc6 3.Bc4 Nf6: Black lets him mate on f7.
const c = new Chess(); for (const m of ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4']) c.move(m); const fen = c.fen();
const exp = explainMove({ fen, move: 'g8f6', pre: [{ score: { cp: -20 }, pv: ['g7g6', 'h5f3'] }], post: { score: { mate: 1 }, pv: ['h5f7'] } });
must(BL.isBlunder(exp), `not a blunder: ${exp.grade}`); must(!BL.isBlunder({ grade: 'good', better: { uci: 'a2a3' } }) && !BL.isBlunder(null), 'good moves stay off');
const b = BL.make({ exp, fen, game: 'g1', foe: 'Quick Quinn', at: now }); must(b.u === 'g8f6' && b.reply === 'h5f7' && b.best === 'g7g6' && b.head.length > 5, `kept wrong: ${JSON.stringify(b)}`);
must(new Chess(b.fen).move({ from: b.best.slice(0, 2), to: b.best.slice(2, 4) }), 'best is not legal');
let list = BL.add([], b); list = BL.add(list, BL.make({ exp, fen, game: 'g2', foe: '', at: now + 5 })); must(list.length === 1 && list[0].g === 'g2', 'the same position twice');
must(BL.due(list, now + 10).length === 1, 'ready at once'); let t = now + 10; list = BL.result(list, list[0].id, false, t); must(BL.due(list, t + 60000).length === 0 && BL.due(list, t + DAY).length === 1, 'a miss comes back tomorrow');
for (let i = 0; i < 4 && list.length; i += 1) { t += 40 * DAY; must(BL.due(list, t).length === 1, `round ${i}`); list = BL.result(list, list[0].id, true, t); } must(list.length === 0, 'four times right and it leaves');
let many = []; for (let i = 0; i < 100; i += 1) many = BL.add(many, { ...b, id: `x${i}`, fen: `${i}`, it: { due: now } }); must(many.length === 80 && many[79].id === 'x99' && BL.due(many, now)[0].id === 'x99', 'the newest stay, and come first');
const old = BL.fromSaved([{ theme: 'From your game', id: 'g1', fen, solution: 'g7g6', idea: 'From your game: you played Nf6??. It allows checkmate. Stronger was g6.' }, { theme: 'Fork', fen, solution: 'a2a3' }], now); must(old.length === 1 && old[0].san === 'Nf6' && old[0].head === 'It allows checkmate. Stronger was g6.', `saved before: ${JSON.stringify(old[0])}`); must(BL.fromSaved(undefined, now).length === 0, 'nothing saved');
const k = BL.kinds([{ t: 'fork', g: 'a' }, { t: 'fork', g: 'a' }, { t: 'fork', g: 'a' }, { t: 'hang', g: 'b' }, { t: 'nope', g: 'c' }]); must(k[0] === 'hangingPiece' && k[1] === 'fork' && k.every((x) => PATTERNS[x]), `kinds: ${k}`); must(BL.kinds([]).length === 0, 'no mistakes');
const parts = BL.sentences('This is worse (+0.6 instead of -0.3). It hangs a pawn! Why?'); must(parts.length === 3 && parts[0].endsWith('-0.3).'), `sentences: ${parts.join('|')}`);
// The reason never names the better move, and never says only what the engine likes.
const told = BL.hush({ head: 'You missed a fork.', why: 'With Nc7+, your knight checks the king.', bestSan: 'Nc7+' }); must(told === 'You missed a fork.', `told: ${told}`); must(BL.hush({ head: 'The engine prefers a3.', why: '', bestSan: 'a3', cause: 'He answers Nd4.' }) === 'He answers Nd4.' && BL.hush({ head: 'The engine prefers a3.', why: '' }).length > 10, 'only the engine');
must(BL.hush({ head: 'This loses material.', why: '', bestSan: 'a3', cause: 'He answers Nd4, and a few moves later you are down a piece.' }).endsWith('down a piece.'), 'says how');
const at = '4k3/8/8/3p4/8/2N5/8/4K3 w - - 0 1', lost = BL.cause(at, { uci: 'c3e4', lines: { played: ['c3e4', 'd5e4', 'e1e2', 'e8e7'], better: ['c3d5', 'e8d7', 'e1e2'] } }), missed = BL.cause(at, { uci: 'e1e2', lines: { played: ['e1e2', 'd5d4', 'c3e4'], better: ['c3d5', 'e8d7', 'e1e2'] } }), calm = BL.cause(at, { uci: 'e1e2', lines: { played: ['e1e2', 'e8e7'], better: ['e1d2', 'e8e7'] } });
must(lost.solid && lost.text === 'He answers dxe4, and a few moves later you are down a piece.', `lost: ${lost.text}`); must(missed.solid && missed.text === 'You could win a pawn here. This move lets the chance go.', `missed: ${missed.text}`); must(!calm.solid && /after Ke7/.test(calm.text), `calm: ${calm.text}`);
console.log(`${n} blunder checks`); if (bad.length) { console.log(bad.join('\n')); process.exit(1); } console.log('all good');
