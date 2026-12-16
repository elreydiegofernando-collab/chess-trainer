// Tests the "why" coach (site/js/coach/why.js) against the real engine: Stockfish 18
// lite, the same build the site runs, through the same line reader (uci.js).
// Each case is a known position, the move played, and the reason the coach
// must give. The engine searches to a fixed depth with a fresh hash, so runs
// repeat exactly. Run with `npm test` (needs `npm install` once).
import { Chess } from '../site/vendor/chess.js';
import { collector, parseInfo } from '../site/js/uci.js';
import { explainMove, flip, gradeMove, TAG_INFO, GOOD_LESSON, GRADE_LABEL } from '../site/js/coach/why.js';
import {
  bandOf, milder, SEVERITY, isBook, practiceLineFor, listedAfter, needsPostSearch, preLineFor,
  readGameGrades, regradePlies, gradeCode, NOT_GRADED_LABEL, BOOK_LOSS_LIMIT,
} from '../site/js/core/grades.js';
import { parseOpenings, parseLines } from '../site/js/core/openings.js';
import { newGame, playMove, doneRecord } from '../site/js/core/game.js';
import { readFileSync } from 'node:fs';
import { CURRICULUM } from '../site/js/curriculum.js';
import { startEngine, nodeTransport } from './node-engine.mjs';
import { createEngine } from '../site/js/engine.js';

// tag: the reason the coach must name. null = no confirmed reason, so the
// honest "The engine prefers X. It keeps ... (+a instead of +b)." line.
// depths: the search depths it must hold at (phones search less deeply).
const CASES = [
  // The nine asked for.
  { name: 'Fork', fen: 'r1bq1rk1/ppp2ppp/3p4/8/6n1/1BNP4/PPP2PPP/R2Q1RK1 w - - 0 15', move: 'f3', tag: 'fork' },
  { name: 'Pin', fen: '6k1/1b3p2/7p/6p1/8/5N2/5P1P/5K2 w - - 0 1', move: 'Kg2', tag: 'pin' },
  { name: 'Skewer', fen: '8/6k1/8/8/8/r7/2K5/7R w - - 0 1', move: 'Kd1', tag: 'skewer' },
  { name: 'Hanging piece', moves: 'd4 d5 c4 e6 Nc3 h6', move: 'Bg5', tag: 'hang' },
  { name: 'Back-rank mate', fen: '4r1k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', move: 'Rd7', tag: 'backRank' },
  { name: 'Mate in 1 missed', fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', move: 'Qf3', tag: 'missedMate' },
  { name: 'Early queen', moves: 'e4 e5', move: 'Qg4', tag: 'earlyQueen' },
  { name: 'Free capture missed', fen: 'r4rk1/ppp2ppp/8/3q4/8/2N5/PPP2PPP/R4RK1 w - - 0 1', move: 'Rfe1', tag: 'missedFree' },
  { name: 'Quiet move: honest generic line (QA N2)', fen: 'r1bq1rk1/2p1bppp/p2p1n2/np2p3/4P3/1BP2N1P/PP1P1PP1/RNBQR1K1 w - - 1 10', move: 'Kh1', tag: null },
  // More reasons the coach can give.
  { name: 'Losing trade', moves: 'e4 e5 Nf3 Nc6', move: 'Nxe5', tag: 'trade' },
  { name: 'Removing the defender', fen: '4r1k1/5pp1/7p/8/1b2B3/2N5/1P3PPP/4R1K1 w - - 0 1', move: 'Rd1', tag: 'removeDefender' },
  { name: 'Discovered attack', fen: '4r1k1/5ppp/8/4n3/8/8/3Q1PPP/6K1 w - - 0 1', move: 'Qe2', tag: 'discovered' },
  { name: 'Fork already threatened', fen: '3r1rk1/pp3ppp/2pq1n2/5b2/2BP4/2R2N1P/PP1Q1PP1/4R1K1 w - - 3 18', move: 'a3', tag: 'fork', says: /already threatening/ },
  { name: 'Missed fork', fen: 'r3k3/5ppp/8/1N6/8/8/5PPP/4K3 w - - 0 1', move: 'Kd2', tag: 'missedFork' },
  { name: 'Castling given up', moves: 'e4 e5', move: 'Ke2', tag: 'castleLost' },
  { name: 'Stalemate when winning', fen: 'k7/8/1K6/2Q5/8/8/8/8 w - - 0 1', move: 'Qc7', tag: 'stalemate' },
  { name: 'Opposition', fen: '8/8/4k3/8/5K2/2P5/8/8 w - - 0 40', move: 'Kg3', tag: 'opposition' },
  { name: 'Passed pawn held back', fen: '8/8/8/p4P2/1k6/8/8/K7 w - - 0 40', move: 'Kb2', tag: 'passer' },
  { name: 'Pawn race lost', fen: '8/8/2k5/3p3K/8/8/5P2/8 w - - 0 40', move: 'f3', tag: 'passerAllowed', depths: [14] },
  // The Hint button explains the engine's own move.
  { name: 'Hint: why this move (fork)', fen: 'r3k3/5ppp/8/1N6/8/8/5PPP/4K3 w - - 0 1', hint: true, tag: 'win-fork' },
  // Good moves: a real win is named; a line that only looks like a win is not.
  { name: 'Good move: takes a free queen', fen: 'r4rk1/ppp2ppp/8/3q4/8/2N5/PPP2PPP/R4RK1 w - - 0 1', move: 'Nxd5', tag: 'win-free', good: true },
  { name: 'Good move: 1.e4 wins nothing', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', move: 'e4', tag: 'centerPawn', good: true },
];

const DEPTHS = [12, 14];
const BRITISH = /\b(colour|centre|favour|honour|behaviour|defence|offence|organis|recognis|analys(e|ed|ing)\b|programme|catalogue|travelled|cancelled|labelled|cheque|manoeuvr|practise|whilst|amongst|towards)/i;
const failures = [];
const fail = (msg) => { failures.push(msg); return false; };

function textOf(e) {
  return [e.headline, ...e.why, e.better && e.better.why].filter(Boolean);
}
function checkWords(name, e) {
  let ok = true;
  for (const s of textOf(e)) {
    if (/—/.test(s)) ok = fail(`${name}: em dash in "${s}"`);
    if (BRITISH.test(s)) ok = fail(`${name}: British spelling in "${s}"`);
    const words = s.split(/\s+/).length;
    if (words > 26) ok = fail(`${name}: sentence too long (${words} words): "${s}"`);
  }
  return ok;
}

// ---- 1. The line reader (no engine needed) ----
{
  const c = collector();
  c.add('info depth 10 seldepth 14 multipv 1 score cp 35 nodes 1000 pv e2e4 e7e5 g1f3');
  c.add('info depth 10 seldepth 12 multipv 2 score cp 20 lowerbound nodes 1000 pv d2d4');
  c.add('info depth 10 seldepth 12 multipv 2 score cp 18 nodes 1100 pv d2d4 d7d5');
  c.add('info depth 11 seldepth 15 multipv 1 score mate 3 nodes 2000 pv e2e4 e7e5');
  c.add('info depth 11 currmove e2e4 currmovenumber 1');
  const l = c.lines();
  const ok = l.length === 2 && l[0].score.mate === 3 && l[0].depth === 11 && l[1].score.cp === 18 && l[1].pv.join(' ') === 'd2d4 d7d5' && parseInfo('bestmove e2e4') === null;
  console.log(`${ok ? 'PASS' : 'FAIL'}  UCI line reader (MultiPV, bounds, mate scores)`);
  if (!ok) fail('UCI line reader');
}

// ---- 2. Grading rules (scores from the mover's side, no engine needed) ----
{
  const rules = [
    [{ cp: 30 }, { cp: -280 }, false, 'blunder', 'loses 3 points'],
    [{ cp: 0 }, { cp: -160 }, false, 'mistake', 'loses 1.6 points'],
    [{ cp: 0 }, { cp: -95 }, false, 'inaccuracy', 'loses about a pawn'],
    [{ cp: 40 }, { cp: -20 }, false, 'good', 'loses a little'],
    [{ cp: 40 }, { cp: -500 }, true, 'best', "the engine's own move"],
    [{ cp: 1300 }, { cp: 950 }, false, 'good', 'still far ahead in a won game'],
    [{ mate: 1 }, { cp: 300 }, false, 'blunder', 'misses mate in 1'],
    [{ mate: 2 }, { cp: 1500 }, false, 'inaccuracy', 'misses mate in 2 but still winning'],
    [{ mate: 7 }, { cp: 1500 }, false, 'good', 'a long mate the quick search did not see again'],
    [{ cp: 20 }, { mate: -2 }, false, 'blunder', 'allows mate'],
  ];
  let ok = true;
  for (const [b, a, top, want, why] of rules) {
    const got = gradeMove(b, a, top).grade;
    if (got !== want) ok = fail(`grading: ${why}: expected ${want}, got ${got}`);
  }
  console.log(`${ok ? 'PASS' : 'FAIL'}  Grading rules (${rules.length} cases: 300/150/90 points, won games, mates)`);
}

// ---- 2b. The seven grades: every band edge (rule level, no engine) ----
// A loss of L centipawns from an even position (before 0, after -L): the winning-chances cap does not bite here.
{
  const EDGES = [
    [0, 'best'], [10, 'best'], [11, 'excellent'], [30, 'excellent'], [31, 'good'], [89, 'good'],
    [90, 'inaccuracy'], [149, 'inaccuracy'], [150, 'mistake'], [299, 'mistake'], [300, 'blunder'], [900, 'blunder'],
  ];
  let ok = true;
  for (const [loss, want] of EDGES) {
    const got = gradeMove({ cp: 0 }, { cp: -loss }, false).grade;
    if (got !== want) ok = fail(`band edge: loss ${loss} expected ${want}, got ${got}`);
    if (bandOf(loss) !== want) ok = fail(`bandOf(${loss}) expected ${want}, got ${bandOf(loss)}`);
  }
  // The engine's own top move is Best whatever the numbers say.
  if (gradeMove({ cp: 0 }, { cp: -400 }, true).grade !== 'best') ok = fail('the top move must be Best');
  // Odd input counts as no loss.
  if (bandOf(-5) !== 'best' || bandOf(NaN) !== 'best' || bandOf(10.4) !== 'best' || bandOf(10.6) !== 'excellent') ok = fail('bandOf: negative, NaN and rounding');
  console.log(`${ok ? 'PASS' : 'FAIL'}  Seven grades: every band edge (10/11, 30/31, 89/90, 149/150, 299/300; ${EDGES.length} cases)`);
}

// ---- 2c. Won-game and lost-game cases, with Excellent in the cap order ----
{
  const rules = [
    // [before, after, grade wanted, why]
    [{ cp: 1300 }, { cp: 950 }, 'good', 'won game: a 350 point drop is capped to Good'],
    [{ cp: 1300 }, { cp: 1275 }, 'excellent', 'won game: a 25 point drop is still Excellent'],
    [{ cp: 1300 }, { cp: 1250 }, 'good', 'won game: a 50 point drop is Good'],
    [{ cp: 1300 }, { cp: 1000 }, 'good', 'won game: exactly 300 lost is capped to Good (the cap, not the band)'],
    [{ cp: -1300 }, { cp: -1700 }, 'good', 'lost game: a 400 point drop is capped to Good'],
    [{ cp: -1300 }, { cp: -1320 }, 'excellent', 'lost game: a 20 point drop is Excellent'],
    [{ cp: -1300 }, { cp: -1305 }, 'best', 'lost game: a 5 point drop is Best'],
    [{ cp: 0 }, { cp: -140 }, 'inaccuracy', 'even game: 140 lost is an Inaccuracy, not yet a Mistake'],
    [{ cp: 300 }, { cp: -100 }, 'blunder', 'a won game thrown away is a Blunder'],
  ];
  let ok = true;
  for (const [b, a, want, why] of rules) {
    const got = gradeMove(b, a, false).grade;
    if (got !== want) ok = fail(`won/lost: ${why}: expected ${want}, got ${got}`);
  }
  // The cap order: the milder grade wins, and Excellent sits between Best and Good.
  const order = SEVERITY.join(' ');
  if (order !== 'best excellent good inaccuracy mistake blunder') ok = fail('cap order wrong: ' + order);
  if (milder('excellent', 'good') !== 'excellent' || milder('good', 'excellent') !== 'excellent') ok = fail('milder(excellent, good)');
  if (milder('mistake', 'excellent') !== 'excellent' || milder('best', 'excellent') !== 'best') ok = fail('milder with excellent');
  console.log(`${ok ? 'PASS' : 'FAIL'}  Won and lost games: caps with Excellent in the order (${rules.length} cases)`);
}

// ---- 2d. Book, a single legal move, Not graded and search reuse (no engine: made-up lines) ----
{
  const START = new Chess().fen();
  const L = (uci, cp) => ({ pv: [uci, 'e7e5'], score: { cp } });
  const pre = [L('e2e4', 30), L('d2d4', 28), L('g1f3', 5)];
  let ok = true;
  const is = (name, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) ok = fail(`${name}: expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`); };
  const open = { eco: 'B00', name: 'Test Opening' };
  // Book first: a practice-line move is Book with no engine at all, and even with a loss over 90.
  let e = explainMove({ fen: START, move: 'e2e4', pre: [], practice: true, opening: open });
  is('practice move, no engine', [e.grade, e.label], ['book', 'Book']);
  e = explainMove({ fen: START, move: 'a2a3', pre: [L('e2e4', 30)], post: { pv: ['e7e5'], score: { cp: 200 } }, practice: true });
  is('practice move that loses 230', [e.grade, e.loss], ['book', 230]);
  // Listed and loses under 90: Book. Loses exactly 90: normal grade, name still returned.
  e = explainMove({ fen: START, move: 'a2a3', pre: [L('e2e4', 30)], post: { pv: ['e7e5'], score: { cp: 0 } }, opening: open });
  is('listed, loss 30', [e.grade, e.loss], ['book', 30]);
  e = explainMove({ fen: START, move: 'a2a3', pre: [L('e2e4', 30)], post: { pv: ['e7e5'], score: { cp: 59 } }, opening: open });
  is('listed, loss 89 is Book', [e.grade, e.loss], ['book', 89]);
  e = explainMove({ fen: START, move: 'a2a3', pre: [L('e2e4', 30)], post: { pv: ['e7e5'], score: { cp: 60 } }, opening: open });
  is('listed, loss 90 is not Book', [e.grade, e.loss, e.opening && e.opening.name], ['inaccuracy', 90, 'Test Opening']);
  // Not listed and not practice: never Book.
  e = explainMove({ fen: START, move: 'a2a3', pre: [L('e2e4', 30)], post: { pv: ['e7e5'], score: { cp: 0 } } });
  is('not listed, loss 30', e.grade, 'excellent');
  if (!isBook({ onPracticeLine: false, listed: true, loss: BOOK_LOSS_LIMIT - 1 }) || isBook({ onPracticeLine: false, listed: true, loss: BOOK_LOSS_LIMIT }) || isBook({ onPracticeLine: false, listed: false, loss: 0 }) || isBook({ onPracticeLine: false, listed: true, loss: null })) ok = fail('isBook rule');
  // A single legal move is Best with no search.
  const ONLY = 'k7/8/8/8/8/8/1q6/K7 w - - 0 1';
  is('the position really has one legal move', new Chess(ONLY).moves().length, 1);
  e = explainMove({ fen: ONLY, move: 'Kxb2', pre: [], post: null });
  is('single legal move, no search', [e.grade, e.label, e.loss], ['best', 'Best', 0]);
  is('single legal move needs no post-search', needsPostSearch(ONLY, 'a1b2', []), false);
  e = explainMove({ fen: ONLY, move: 'Kxb2', pre: [{ pv: ['a1b2'], score: { cp: -900 } }], post: { pv: [], score: { cp: 900 } }, capped: true });
  is('single legal move stays Best even when a search was capped', e.grade, 'best');
  // Not graded: engine failed (no lines), a capped search, or a missing post-search.
  e = explainMove({ fen: START, move: 'a2a3', pre: [], post: null });
  is('engine failed', [e.grade, e.label, e.notGraded], [null, NOT_GRADED_LABEL, true]);
  e = explainMove({ fen: START, move: 'a2a3', pre, post: { pv: ['e7e5'], score: { cp: 0 } }, capped: true });
  is('capped search never gives a grade', [e.grade, e.label], [null, 'Not graded']);
  e = explainMove({ fen: START, move: 'a2a3', pre });
  is('post-search missing for a move that is not in the pre-search', e.grade, null);
  e = explainMove({ fen: START, move: 'e2e4', pre: [{ pv: ['e2e4'], score: { cp: 30 } }], capped: true });
  is('capped pre-search, even for its own top move', e.grade, null);
  // Search reuse: his move is the second pre-search line: the loss comes from it, no post-search runs.
  is('move in the pre-search needs no post-search', needsPostSearch(START, 'd2d4', pre), false);
  is('move outside the pre-search needs one', needsPostSearch(START, 'a2a3', pre), true);
  is('preLineFor finds the line', preLineFor(pre, 'g1f3').score, { cp: 5 });
  e = explainMove({ fen: START, move: 'g1f3', pre });
  is('loss taken from the pre-search line', [e.grade, e.loss], ['excellent', 25]);
  e = explainMove({ fen: START, move: 'd2d4', pre, post: { pv: ['e7e5'], score: { cp: -500 } } });
  is('pre-search wins over a post-search for the same move', [e.grade, e.loss], ['best', 2]);
  // A move that gives mate needs no engine.
  e = explainMove({ fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', move: 'Ra8', pre: [{ pv: ['a1a8'], score: { mate: 1 } }] });
  is('mate in one is graded', e.grade, 'best');
  // Every grade has a label; Book and Excellent are new.
  const labels = Object.values(GRADE_LABEL).join(',');
  is('grade labels', labels, 'Book,Best,Excellent,Good,Inaccuracy,Mistake,Blunder');
  console.log(`${ok ? 'PASS' : 'FAIL'}  Book first, single legal move, Not graded, search reuse (no engine)`);
}

// ---- 2e. Reading a stored game whose grades are 'N' (no grade yet) ----
{
  let ok = true;
  const B400 = { id: 'b0400', rating: 400 };
  let rec = newGame({ id: 'g1', bot: B400, side: 'w', seed: 7, now: 1800000000000, rating: null });
  for (const u of ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4']) {
    rec = playMove(rec, u, { now: 1800000001000, by: rec.pending, ms: 900 }).rec;
  }
  const done = doneRecord(rec, { result: 1, counted: false, endedAt: 1800000009000 });
  try {
    const g = readGameGrades(done);
    if (done.grades !== 'N.N.N') ok = fail('T09 stores N for his moves: ' + done.grades);
    if (g.length !== 5 || g.some((x, i) => x.graded || x.ply !== i)) ok = fail('no stored grade counts as graded');
    if (JSON.stringify(g.map((x) => x.grade)) !== JSON.stringify(['notGraded', null, 'notGraded', null, 'notGraded'])) ok = fail('grade names ' + JSON.stringify(g));
    if (JSON.stringify(regradePlies(done)) !== '[0,2,4]') ok = fail('plies to re-grade ' + JSON.stringify(regradePlies(done)));
    // Mixed: real grades next to N and bot plies.
    const mixed = readGameGrades({ moves: Array(7).fill('e2e4'), grades: 'KB.EN.X' });
    if (JSON.stringify(mixed.map((x) => x.grade)) !== JSON.stringify(['book', 'best', null, 'excellent', 'notGraded', null, 'blunder'])) ok = fail('mixed ' + JSON.stringify(mixed));
    if (mixed.filter((x) => x.graded).length !== 4) ok = fail('graded count');
    // An empty game reads as empty.
    if (readGameGrades({ moves: [], grades: '' }).length !== 0) ok = fail('empty game');
  } catch (e) {
    ok = fail('reading a game with N grades threw: ' + e.message);
  }
  // Bad input is refused plainly, never guessed at.
  for (const [name, bad] of [['unknown code', { moves: ['e2e4'], grades: 'Z' }], ['length mismatch', { moves: ['e2e4', 'e7e5'], grades: 'N' }]]) {
    let threw = false;
    try { readGameGrades(bad); } catch (e) { threw = e instanceof RangeError; }
    if (!threw) ok = fail('should refuse: ' + name);
  }
  for (const bad of [null, {}, { moves: [], grades: 5 }]) {
    let threw = false;
    try { readGameGrades(bad); } catch (e) { threw = e instanceof TypeError; }
    if (!threw) ok = fail('should refuse a non-record');
  }
  // The one-letter codes round trip with the schema.
  for (const g of ['book', 'best', 'excellent', 'good', 'inaccuracy', 'mistake', 'blunder']) {
    const back = readGameGrades({ moves: ['e2e4'], grades: gradeCode(g) })[0].grade;
    if (back !== g) ok = fail('code round trip ' + g);
  }
  if (gradeCode(null) !== 'N') ok = fail('Not graded stores as N');
  console.log(`${ok ? 'PASS' : 'FAIL'}  Stored games with N grades are read without error and can be re-graded`);
}

// ---- 3. Every reason links to a real lesson and blunder category ----
{
  const cats = new Set(CURRICULUM.blunders.categories.map((c) => c.name));
  const lessons = new Set();
  for (const lv of CURRICULUM.levels) for (const ls of lv.lessons) lessons.add(lv.id + '/' + ls.id);
  let ok = true;
  for (const [tag, info] of Object.entries(TAG_INFO)) {
    if (!cats.has(info.category)) ok = fail(`TAG_INFO.${tag}: category "${info.category}" is not in the curriculum`);
    if (!lessons.has(info.lesson)) ok = fail(`TAG_INFO.${tag}: lesson "${info.lesson}" is not in the curriculum`);
  }
  for (const [tag, lesson] of Object.entries(GOOD_LESSON)) {
    if (!lessons.has(lesson)) ok = fail(`GOOD_LESSON.${tag}: lesson "${lesson}" is not in the curriculum`);
  }
  console.log(`${ok ? 'PASS' : 'FAIL'}  Every reason links to a lesson and a category (${Object.keys(TAG_INFO).length} reasons, ${Object.keys(GOOD_LESSON).length} good-move lessons)`);
}

// ---- 4. Known positions against the engine ----
const eng = await startEngine();
let slowest = 0;
for (const c of CASES) {
  let fen = c.fen;
  if (c.moves) {
    const ch = new Chess();
    for (const m of c.moves.split(' ')) ch.move(m);
    fen = ch.fen();
  }
  const results = [];
  let ok = true;
  let last = null;
  for (const depth of c.depths || DEPTHS) {
    const pre = await eng.analyze(fen, { depth, multipv: 3 });
    let move = c.move;
    let post;
    if (c.hint) {
      // As the app does: the hint is the top line; its own continuation is the reply.
      move = pre[0].pv[0];
      post = { pv: pre[0].pv.slice(1), score: flip(pre[0].score) };
    } else {
      const after = new Chess(fen);
      const mv = after.move(move);
      const ac = new Chess(mv.after);
      post = ac.isGameOver() ? null : (await eng.analyze(mv.after, { depth, multipv: 1 }))[0];
    }
    const t0 = performance.now();
    const e = explainMove({ fen, move, pre, post, hint: !!c.hint });
    slowest = Math.max(slowest, performance.now() - t0);
    last = e;
    results.push(`d${depth} ${e.label}/${e.tag || 'none'}`);
    const name = `${c.name} (depth ${depth})`;
    if (e.tag !== c.tag) ok = fail(`${name}: expected reason "${c.tag}", got "${e.tag}" (${e.headline} ${e.why.join(' ')})`);
    if (!c.hint && !c.good && c.tag !== null && !['inaccuracy', 'mistake', 'blunder'].includes(e.grade)) ok = fail(`${name}: expected a flagged grade, got ${e.grade}`);
    if (c.good && !['best', 'excellent', 'good'].includes(e.grade)) ok = fail(`${name}: expected Best, Excellent or Good, got ${e.grade}`);
    if (c.tag === null) {
      if (!/^The engine prefers \S+\.$/.test(e.headline)) ok = fail(`${name}: generic headline wrong: "${e.headline}"`);
      if (!/\([+-]?\d+\.\d instead of [+-]?\d+\.\d\)\.$/.test(e.why[0] || '')) ok = fail(`${name}: generic line has no score comparison: "${e.why[0]}"`);
    }
    if (c.says && !c.says.test(textOf(e).join(' '))) ok = fail(`${name}: text does not match ${c.says}`);
    if (!c.hint && !c.good && c.tag !== null && !(e.better && e.better.san)) ok = fail(`${name}: no better move given`);
    if (!checkWords(name, e)) ok = false;
  }
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${c.name.padEnd(34)} ${results.join('  ')}`);
  console.log(`        ${[last.headline, ...last.why].join(' ')}${last.better && last.better.why ? `  Better: ${last.better.san}. ${last.better.why}` : last.better ? `  Better: ${last.better.san}.` : ''}`);
}

// ---- 4b. The golden set at engine level (depths 12 and 14): exact grade on every case ----
// The pipeline is the app's: a MultiPV 3 pre-search; a MultiPV 1 post-search only when his move is not one of
// the 3 lines and the move is not forced; the opening list and the practice lines decide Book.
const openingList = parseOpenings(JSON.parse(readFileSync(new URL('../site/data/openings.json', import.meta.url), 'utf8')));
const practiceLines = parseLines(JSON.parse(readFileSync(new URL('../site/data/lines.json', import.meta.url), 'utf8')));
const goldenStart = performance.now();
async function gradeLikeApp(fen, move, depth, { practice = true, forcePost = false, onlyTop = false, listed = true } = {}) {
  let pre = await eng.analyze(fen, { depth, multipv: 3 });
  if (onlyTop) pre = pre.slice(0, 1);
  const mv = new Chess(fen).move(move);
  const uci = mv.from + mv.to + (mv.promotion || '');
  let post = null;
  const searched = forcePost || needsPostSearch(fen, uci, pre);
  if (searched && !new Chess(mv.after).isGameOver()) post = (await eng.analyze(mv.after, { depth, multipv: 1 }))[0];
  const e = explainMove({
    fen, move, pre, post,
    practice: practice && !!practiceLineFor(practiceLines, fen, move),
    opening: listed ? listedAfter(openingList, fen, move) : null,
  });
  return { e, searched, inPre: !!preLineFor(pre, uci) };
}
const seq = (moves) => { const c = new Chess(); for (const m of moves.split(' ').filter(Boolean)) c.move(m); return c.fen(); };
// [name, fen, move, wanted grade, options]
// MARGIN is how far inside its band a case's loss must sit, at both depths (checked in the loop below, never by hand).
// The ticket asks for 20 points from any edge; Best (0 to 10) and Excellent (11 to 30) are too narrow for that, so they
// use the most the band allows: 2 from the 10/11 edge for Best (loss 0 to 8), 5 from each edge for Excellent (16 to 25).
// This is a PROPOSED ruling: the lead records it in the ticket. Cases that sit on a won or lost cap, a mate or Book carry
// { noMargin: true }, because their grade is not set by the loss band.
const BAND = { best: [0, 10], excellent: [11, 30], good: [31, 89], inaccuracy: [90, 149], mistake: [150, 299], blunder: [300, Infinity] };
const MARGIN = { best: 2, excellent: 5, good: 20, inaccuracy: 20, mistake: 20, blunder: 20 };
function marginProblem(grade, loss) {
  const [lo, hi] = BAND[grade];
  const m = MARGIN[grade];
  if (grade !== 'best' && loss < lo + m) return `loss ${loss} is under ${lo + m}`;
  if (loss > hi - m) return `loss ${loss} is over ${hi - m}`;
  return null;
}
const P1 = 'r1bq1rk1/2p1bppp/p1np1n2/1p2p3/4P3/1BP2N2/PP1P1PPP/RNBQR1K1 w - - 1 9';
const P2 = 'r1bq1rk1/1pp2ppp/p1np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQR1K1 w - - 0 8';
const P3 = 'rn1qk2r/1p2bppp/p2pbn2/4p3/4P3/1NN1BP2/PPP3PP/R2QKB1R w KQkq - 1 9';
const P4 = 'r1bq1rk1/pp2ppbp/2np1np1/8/3NP3/2N1BP2/PPPQ2PP/R3KB1R w KQ - 3 9';
const P5 = 'rnbq1rk1/p1p1bpp1/1p2pn1p/3p4/2PP3B/2N1PN2/PP3PPP/R2QKB1R w KQ - 0 8';
const P6 = 'r1bq1rk1/ppp1npbp/3p1np1/3Pp3/2P1P3/2N2N2/PP2BPPP/R1BQ1RK1 w - - 1 9';
const P7 = 'r1bq1rk1/pp3ppp/2n1pn2/2pp4/1bPP4/2NBPN2/PP3PPP/R1BQ1RK1 w - - 2 8';
const P8 = 'r2qkbnr/pp1npppb/2p4p/7P/3P4/5NN1/PPP2PP1/R1BQKB1R w KQkq - 1 9';
const GOLD = [
  ['Best: the engine top move (a)', P3, 'd1d2', 'best'],
  ['Best: the engine top move (b)', P7, 'd4c5', 'best'],
  ['Best: the engine top move (c)', P8, 'f1d3', 'best'],
  ['Best: within 10 of the top, not the top (d)', P8, 'c1f4', 'best'],
  ['Excellent (loss about 20) (a)', P5, 'h2h3', 'excellent'],
  ['Excellent (loss about 20) (b)', P6, 'h2h4', 'excellent'],
  ['Excellent (loss about 20) (c)', P7, 'f1e1', 'excellent'],
  ['Good (loss 50 to 69) (a)', P1, 'b1a3', 'good'],
  ['Good (loss 50 to 69) (b)', P2, 'e1e2', 'good'],
  ['Good (loss 50 to 69) (c)', P8, 'c1d2', 'good'],
  ['Inaccuracy (loss 110 to 130) (a)', P2, 'c4d5', 'inaccuracy'],
  ['Inaccuracy (loss 110 to 130) (b)', P1, 'c3c4', 'inaccuracy'],
  ['Inaccuracy (loss 110 to 130) (c)', P3, 'g2g4', 'inaccuracy'],
  ['Mistake (loss 170 to 280) (a)', P1, 'f3h4', 'mistake'],
  ['Mistake (loss 170 to 280) (b)', P2, 'f3d2', 'mistake'],
  ['Mistake (loss 170 to 280) (c)', P4, 'e1d1', 'mistake'],
  ['Blunder (loss over 320) (a)', P1, 'f3e5', 'blunder'],
  ['Blunder (loss over 320) (b)', P2, 'f3e5', 'blunder'],
  ['Blunder (loss over 320) (c)', P3, 'd1d6', 'blunder'],
  // Book, and the openings.
  ['Practice-line move: 3.Bc4 in the Italian', seq('e4 e5 Nf3 Nc6'), 'Bc4', 'book'],
  ["King's Gambit 2.f4 on its practice line is Book", seq('e4 e5'), 'f4', 'book'],
  ['1.f3 is in the list (Barnes Opening) but loses too much: not Book', seq(''), 'f3', 'inaccuracy', { notBook: true, noMargin: true }],
  // Won and lost games.
  ['Won position: a lost knight is flagged but a won game stays gentle', 'rnb1kbn1/ppp2ppp/3p4/4p3/8/5N2/PPPPPPPP/RNBQKB1R w KQq - 0 1', 'Nxe5', { 12: 'good', 14: 'inaccuracy' }],
  ['Lost position: a lost bishop does not read as a collapse', 'rnb1kbn1/ppp2ppp/8/3pp3/3P4/2N2N2/PPP1PPPP/R1BQKB1R b KQq - 0 1', 'Bc5', 'good', { noMargin: true }],
  // Mate.
  ['A move into mate in one', '4r1k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', 'Ra2', 'blunder'],
];
let goldenOk = true;
const goldenSummary = [];
for (const [name, fen, move, want, opt = {}] of GOLD) {
  const got = [];
  let ok = true;
  for (const depth of DEPTHS) {
    const { e } = await gradeLikeApp(fen, move, depth);
    got.push(`d${depth} ${e.grade}/${e.loss}`);
    const wanted = typeof want === 'object' ? want[depth] : want;
    if (e.grade !== wanted) ok = fail(`${name} (depth ${depth}): expected ${wanted}, got ${e.grade} (loss ${e.loss})`);
    // PRD 6.4: a listed move that loses 90 or more keeps its normal grade, and the shown message still names the opening.
    if (opt.notBook && (e.grade === 'book' || !e.opening || e.opening.name !== 'Barnes Opening')) ok = fail(`${name} (depth ${depth}): must name the opening but not be Book`);
    if (opt.notBook && !textOf(e).some((t) => t.includes('Barnes Opening'))) ok = fail(`${name} (depth ${depth}): the shown text does not name the opening: ${textOf(e).join(' ')}`);
    if (typeof want === 'string' && BAND[want] && !opt.noMargin) {
      const bad = marginProblem(want, e.loss);
      if (bad) ok = fail(`${name} (depth ${depth}): not far enough inside the ${want} band: ${bad}`);
    }
    if (e.grade && !checkWords(`${name} d${depth}`, e)) ok = false;
    if (!e.headline) ok = fail(`${name} (depth ${depth}): empty headline`);
  }
  goldenSummary.push(`${name}: ${got.join('  ')}`);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(64)} ${got.join('  ')}`);
  if (!ok) goldenOk = false;
}

// A move that is one of the pre-search lines runs no post-search, yet its reason still comes from the engine's full line.
{
  const PRE_ONLY = [
    ['takes a free queen', 'r4rk1/ppp2ppp/8/3q4/8/2N5/PPP2PPP/R4RK1 w - - 0 1', 'Nxd5', 'win-free'],
    ['a fork', 'r3k3/5ppp/8/1N6/8/8/5PPP/4K3 w - - 0 1', 'Nc7', 'win-fork'],
  ];
  for (const [name, fen, move, tag] of PRE_ONLY) {
    let ok = true;
    for (const depth of DEPTHS) {
      const r = await gradeLikeApp(fen, move, depth, { practice: false, listed: false });
      if (r.searched || !r.inPre) ok = fail(`pre-search-only reason (${name}, depth ${depth}): the move must be a pre-search line with no post-search`);
      if (r.e.tag !== tag) ok = fail(`pre-search-only reason (${name}, depth ${depth}): expected "${tag}", got "${r.e.tag}" (${r.e.headline})`);
      if (r.e.lines.played.length < 2) ok = fail(`pre-search-only reason (${name}, depth ${depth}): the played line holds only his move`);
    }
    console.log(`${ok ? 'PASS' : 'FAIL'}  Reason "${tag}" comes through the pre-search-only path (${name})`);
  }
}

// Every grade has at least 3 cases, and the cases the ticket names are all there.
{
  const counts = {};
  for (const [, , , want] of GOLD) if (typeof want === 'string') counts[want] = (counts[want] || 0) + 1;
  let ok = true;
  for (const g of ['best', 'excellent', 'good', 'inaccuracy', 'mistake', 'blunder']) if ((counts[g] || 0) < 3) ok = fail(`golden set: fewer than 3 cases for ${g}`);
  console.log(`${ok ? 'PASS' : 'FAIL'}  Golden set has 3 or more positions for every grade (${Object.entries(counts).map(([k, v]) => k + ' ' + v).join(', ')})`);
}

// ---- 4c. The same move graded once from the pre-search and once from a post-search: same grade (QA M5) ----
// "In the 3 pre-search lines": the loss comes from the pre-search line, no post-search runs.
// "Not in the 3 lines": the pre-search is cut down to its top line, so the loss comes from a post-search of the position
// after his move. The move is never outside a real 3-line search (that would need a move worse than the third line);
// this meets the ticket by making the app's other path run on the same move.
const M5 = [
  ['Excellent move, second pre-search line', P1, 'd2d4'],
  ['Excellent move, third pre-search line', P8, 'c2c4'],
  ['Best move, pre-search line', P5, 'f1d3'],
];
for (const [name, fen, move] of M5) {
  let ok = true;
  const out = [];
  for (const depth of DEPTHS) {
    const a = await gradeLikeApp(fen, move, depth, { practice: false, listed: false });
    const b = await gradeLikeApp(fen, move, depth, { practice: false, listed: false, onlyTop: true });
    out.push(`d${depth} in-lines ${a.e.grade}/${a.e.loss} (post-search ${a.searched ? 'ran' : 'skipped'})  out-of-lines ${b.e.grade}/${b.e.loss} (post-search ${b.searched ? 'ran' : 'skipped'})`);
    if (!a.inPre || a.searched) ok = fail(`${name} (depth ${depth}): the pre-search case must use the pre-search line and run no post-search`);
    if (b.inPre || !b.searched) ok = fail(`${name} (depth ${depth}): the other case must run a post-search`);
    if (a.e.grade !== b.e.grade) ok = fail(`${name} (depth ${depth}): ${a.e.grade} from the pre-search but ${b.e.grade} from the post-search`);
  }
  console.log(`${ok ? 'PASS' : 'FAIL'}  QA M5: ${name}\n        ${out.join('\n        ')}`);
}

// ---- 4d. A single legal move, a capped search and a failed engine (no engine call needed or allowed to matter) ----
{
  let ok = true;
  const ONLY = 'k7/8/8/8/8/8/1q6/K7 w - - 0 1';
  const a = await gradeLikeApp(ONLY, 'Kxb2', 12);
  if (a.searched || a.e.grade !== 'best') ok = fail(`single legal move: expected Best with no post-search, got ${a.e.grade}, post-search ${a.searched}`);
  const pre = await eng.analyze(P1, { depth: 12, multipv: 3 });
  const capped = explainMove({ fen: P1, move: 'b1a3', pre, post: pre[0], capped: true });
  if (capped.grade !== null || capped.label !== 'Not graded') ok = fail('a capped search must give Not graded');
  // A real capped engine result (site/js/engine.js: { best, score, lines, capped }) handed over whole, as the app does.
  {
    const insts = [];
    const w = createEngine(nodeTransport((i) => insts.push(i)), true);
    const cappedPre = await w.search(P1, { nodes: 2e9, multipv: 3, capMs: 300, kind: 'grade' });
    const okPre = await w.search(P1, { depth: 8, multipv: 3, kind: 'grade' });
    const after = new Chess(P1); after.move('Na3');
    const okPost = await w.search(after.fen(), { depth: 8, multipv: 1, kind: 'grade' });
    if (!cappedPre.capped || okPre.capped || okPost.capped) ok = fail('the cap trial: only the 300 ms search should come back capped');
    const viaPre = explainMove({ fen: P1, move: 'b1a3', pre: cappedPre, post: null });
    if (viaPre.grade !== null || viaPre.label !== 'Not graded') ok = fail('a capped pre-search result must give Not graded');
    const viaPost = explainMove({ fen: P1, move: 'b1a3', pre: okPre, post: { ...okPost, capped: true } });
    if (viaPost.grade !== null || viaPost.label !== 'Not graded') ok = fail('a capped post-search result must give Not graded');
    const fine = explainMove({ fen: P1, move: 'b1a3', pre: okPre, post: okPost });
    if (!fine.grade || fine.grade === 'notGraded') ok = fail('finished results handed over whole must still be graded');
    for (const i of insts) { try { i.sendCommand('quit'); } catch (_) {} }
  }
  const failedEngine = explainMove({ fen: P1, move: 'b1a3', pre: [], post: null });
  if (failedEngine.grade !== null || failedEngine.label !== 'Not graded') ok = fail('a failed engine must give Not graded');
  console.log(`${ok ? 'PASS' : 'FAIL'}  Single legal move is Best with no search; a capped search or a failed engine is Not graded`);
}
console.log(`Golden set (grades, Book, M5): ${((performance.now() - goldenStart) / 1000).toFixed(1)} s`);

eng.quit();

// ---- 5. Fast enough for a phone's main thread ----
{
  const ok = slowest < 60;
  console.log(`${ok ? 'PASS' : 'FAIL'}  Slowest explanation took ${slowest.toFixed(1)} ms (limit 60 ms)`);
  if (!ok) fail('explanations too slow');
}

if (failures.length) {
  console.error(`\n${failures.length} problem(s):\n- ` + failures.join('\n- '));
  process.exit(1);
}
console.log('\nAll checks passed.');
process.exit(0);
