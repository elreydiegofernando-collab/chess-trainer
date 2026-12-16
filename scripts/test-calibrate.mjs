// Tests the calibration script (scripts/calibrate.mjs) and its start positions.
//   1. the 25 start positions are 6 to 8 moves deep, replay legally with chess.js, and are unique
//   2. the helpers: mate in 1, the settled gain, the old line-based hang mark (needs 300 gained and a 200 drop)
//   2b. the ruled hang measure: the coach's own `hang` tag at depth 12, pinned on real and made-up cases
//       (a capture that starts a fork, a best line that starts with a check, a recaptured own capture, a missed mate),
//       and the unclamped loss of a missed mate recorded where labelGame writes it
//   3. the T04 marks: each one passes and fails on made-up summaries, and "not judged" when too few games;
//      the exit codes (0, 1, 2, 3, 4; not met wins over not judged)
//   3b. the T05 marks: each one passes and fails on made-up summaries (scores, the join, hang counts, fork or skewer,
//      mate in 1); the loss ladder, pin or discovered, held-out games and spot checks are reported and never counted
//   4. the options: --round is required, a 4th round, a resume without a name, an unknown option, a bad pair or
//      mark set are refused; the sitting record, the run fingerprint (rng.js, engine.js, uci.js, node-engine.mjs,
//      chess.js and the Stockfish build too), the source commit and the half-written last line
//   5. a 2-game smoke run (a short ply cap): results written after every game, a brake stops it,
//      --resume continues (and is refused when any fingerprint key changed), the STOP file and --max-minutes stop before
//      the first game, a run is never overwritten, --new-sitting (checked before it writes a copy, and any file name),
//      a bad --pairs value, the exit 4 run, a held-out pair run with the T05 marks
//      T05 fix round: held-out games never reach a bot's totals; a --held-out run marks its games held; the pooled fork or
//      skewer mark (per chance, 800 to 1100); per-bot marks wait for the bot's own pairs; resume checks --marks; a run with an
//      unknown source commit is refused; duplicate pairs are refused; the Stockfish hash covers index.js
//   6. re-judging a saved run, and judging several runs together (--combine: one sitting, one mark set, no overwrite);
//      the tactic positions by-product (the run's own positions file, the size limit); positions-by-tag.mjs (found, missed and allowed tactics, deduped by FEN, capped per tag)
// The marks themselves are checked by the full run (npm run calibrate), saved under calibration/results/.
import { readFileSync, existsSync, mkdtempSync, mkdirSync, unlinkSync, rmdirSync, writeFileSync, appendFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { Chess } from '../site/vendor/chess.js';
import { explainMove } from '../site/js/coach/why.js';
import { openEngine } from './lib/match.mjs';
import { mateInOneAvailable, settledGain, hangsPieceMark, evaluateMarks, summarize, parseArgs, parsePair, runCalibration, startEngine, sittingAfter, sittingMinutes, fingerprint, fingerprintProblems, sourceCommit, combineRuns, readGames, labelGame, exitCodeFor, combineProblems, stockfishBuildHash, positionsLine, SAME_CODE_KEYS, LOSS_CLAMP, MARKS } from './calibrate.mjs';
import { tacticPositions, toJsonl, positionsMismatches, checkSize, MAX_BYTES } from './tag-positions.mjs';
import { positionsByTag, toJsonl as pbtJsonl } from './positions-by-tag.mjs';

const started = Date.now();
let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' (' + detail + ')' : ''));
  if (!ok) failures++;
}
const watchdog = setTimeout(() => { console.log('FAIL calibrate smoke run exceeded 170 s (hang)'); process.exit(1); }, 170000);

// ---- 1. Start positions ----
{
  const doc = JSON.parse(readFileSync(new URL('../calibration/start-positions.json', import.meta.url), 'utf8'));
  const all = [...doc.positions, ...doc.heldOut];
  check('20 start positions and 5 held out', doc.positions.length === 20 && doc.heldOut.length === 5);
  const replay = (p) => { const c = new Chess(); for (const m of p.moves) c.move(m); return c; };
  check('every line replays legally and its fen matches', all.every((p) => { try { return replay(p).fen() === p.fen; } catch (_) { return false; } }));
  check('every position is 6 to 8 moves deep (12 to 16 plies) and not over', all.every((p) => p.plies === p.moves.length && p.plies >= 12 && p.plies <= 16 && !replay(p).isGameOver()));
  check('ids, seeds and positions are unique', new Set(all.map((p) => p.id)).size === 25 && new Set(all.map((p) => p.seed)).size === 25 && new Set(all.map((p) => p.fen)).size === 25);
  check('every position is level at depth 12 (within 120 cp)', all.every((p) => Math.abs(p.evalWhiteCp) <= 120));
}

// ---- 2. Helpers ----
check('mate in 1 is found (Rh8#) and not invented (start position)', mateInOneAvailable('k7/8/1K6/8/8/8/8/7R w - - 0 1') && !mateInOneAvailable('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'));
check('settledGain: a free queen is 9; a queen taken back is 0', settledGain('4k3/8/8/3q4/8/8/8/3QK3 w - - 0 1', ['d1d5']) === 9 && settledGain('4k3/8/4p3/3q4/8/8/8/3QK3 w - - 0 1', ['d1d5', 'e6d5']) === 0);
{
  const after = '4k3/8/8/8/8/8/6b1/4K2R b - - 0 1'; // black can win the rook h1 for free
  check('hang mark: a free rook and a drop of 250 is a hang', hangsPieceMark(after, { pv: ['g2h1'] }, 250) === true);
  check('hang mark: the same capture with a drop of 150 is a holding sacrifice, not a hang', hangsPieceMark(after, { pv: ['g2h1'] }, 150) === false);
  check('hang mark: a best line that does not start with a capture is not a hang', hangsPieceMark(after, { pv: ['e8d8'] }, 400) === false);
  check('hang mark: a pawn capture (1 point) is not a hang', hangsPieceMark('4k3/8/8/8/8/7P/6b1/4K3 b - - 0 1', { pv: ['g2h3'] }, 400) === false);
  check('hang mark: no line is not a hang', hangsPieceMark(after, null, 400) === false);
}

// ---- 2b. The hang measure is the coach's tag ----
{
  const rig = openEngine();
  const judge = async (fen, uci) => {
    const pre = await rig.engine.search(fen, { depth: 12, multipv: 1 });
    const c = new Chess(fen);
    c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    const post = await rig.engine.search(c.fen(), { depth: 12, multipv: 1 });
    const ex = explainMove({ fen, move: uci, pre: pre.lines, post: post.lines[0] || null });
    return { tag: ex.tag, line: hangsPieceMark(c.fen(), post.lines[0], ex.loss) };
  };
  try {
    const a = await judge('7k/8/2p5/8/8/8/3Q4/4K3 w - - 0 1', 'd2d5');
    check('hang tag: a queen put on a pawn-guarded square is tagged hang (and the line reading agrees)', a.tag === 'hang' && a.line === true, JSON.stringify(a));
    const b = await judge('r1bq1rk1/1pp2ppp/p1np1n2/2b1p3/P1B1P3/2PP1N2/1P3PPP/RNBQR1K1 b - - 0 8', 'c6d4');
    check('hang tag: a knight hung to a recapture sequence is tagged hang although the line reading misses it', b.tag === 'hang' && b.line === false, JSON.stringify(b));
    const c = await judge('5rk1/5ppp/8/1n6/3P4/5Q2/2R4P/6K1 w - - 0 1', 'h2h3');
    check('hang tag: a capture that starts a fork (Nxd4 hits queen and rook) is tagged threat, not hang, though the line reading counts it', c.tag === 'threat' && c.line === true, JSON.stringify(c));
    const d = await judge('3q2k1/6pp/8/8/8/8/6PP/R5K1 w - - 0 1', 'h2h3');
    check('hang tag: a best line that starts with a check (Qd4+ then Qxa1) is tagged fork, not hang, and the line reading misses it', d.tag === 'fork' && d.line === false, JSON.stringify(d));
    const e = await judge('r1bq1rk1/2p1bpp1/p1np1n1p/1p2p3/3PP3/1BP2N2/PP2QPPP/RNB1R1K1 b - - 0 10', 'c6d4');
    check('hang tag: a bad trade where the bot\'s own capture is recaptured is tagged trade, not hang', e.tag === 'trade' && e.line === true, JSON.stringify(e));
    const f = await judge('7k/4Np2/8/p1p1n1p1/8/1P1Q4/1P3PP1/RNB3K1 w - - 0 40', 'b1c3');
    check('hang tag: a missed mate while a piece is loose is tagged missedMate, not hang', f.tag === 'missedMate' && f.line === true, JSON.stringify(f));
    const g = await judge('r3k2r/1p1n1ppp/B2pb3/4P1q1/8/PNK5/1PP3PP/R2Q3R b kq - 0 17', 'g5f6');
    check('hang tag: a capture that removes a defender is tagged removeDefender, not hang', g.tag === 'removeDefender' && g.line === true, JSON.stringify(g));
    // S5: a missed mate in 1 is recorded with its unclamped loss above the clamp, where labelGame writes it.
    const mateFen = 'k7/7Q/1K6/8/8/8/8/8 w - - 0 1'; // Qa7# or Qb7# mates; Qc7 is stalemate
    const recs = await labelGame({ moves: ['h7c7'], fens: [mateFen] }, { id: 'wbot' }, { id: 'bbot' }, [], rig.engine);
    check('labelGame: a missed mate in 1 is recorded with lu above LOSS_CLAMP and l held at the clamp', recs.length === 1 && recs[0].m === 1 && recs[0].lu > LOSS_CLAMP && recs[0].l === LOSS_CLAMP, JSON.stringify(recs[0]));
  } finally {
    rig.close();
  }
  // The mark counts the tag. Games where the only tags are threat, trade and exchange do not meet it.
  const game = (i, tag, h) => ({ id: 'g' + i, hi: 'b0400', lo: 'b0200', hiPoints: 1, plies: 2, capDraw: false, cappedSearches: 0, mv: [{ b: 'b0400', l: 100, lu: 100, h, t: tag, m: 0 }, { b: 'b0200', l: 0, lu: 0, h: 0, t: '', m: 0 }] });
  const mk = (tags) => summarize(Array.from({ length: 40 }, (_, i) => game(i, tags[i % tags.length], i % 2)));
  const onlyOthers = mk(['threat', 'trade', 'exchange']);
  const ev1 = evaluateMarks(onlyOthers).marks.hangs;
  check('hang mark: 40 games tagged threat, trade or exchange give 0 hang games, and they are reported', ev1.ok === false && onlyOthers.pairs[0].hiHangGames === 0 && /threat 14, trade 13, exchange 13/.test(ev1.text) && onlyOthers.pairs[0].side.hi.lineHangGames === 20, ev1.text);
  const withHang = mk(['hang']);
  check('hang mark: 40 games tagged hang meet the 34', evaluateMarks(withHang).marks.hangs.ok === true && withHang.pairs[0].hiHangGames === 40);
  const ev34 = evaluateMarks(summarize(Array.from({ length: 40 }, (_, i) => game(i, i < 34 ? 'hang' : '', 0)))).marks.hangs;
  const ev33 = evaluateMarks(summarize(Array.from({ length: 40 }, (_, i) => game(i, i < 33 ? 'hang' : '', 1)))).marks.hangs;
  check('hang mark: 34 coach-tag games meet it and 33 do not, whatever the line reading says', ev34.ok === true && ev33.ok === false);
  const lossGame = { ...game(0, '', 0), mv: [{ b: 'b0400', l: 1000, lu: 99000, h: 0, t: '', m: 0 }] };
  const sl = summarize([lossGame]);
  const b4 = sl.bots.find((x) => x.id === 'b0400');
  check('loss: the clamped and the unclamped averages are both reported', b4.avgLoss === 1000 && b4.avgLossUnclamped === 99000);
}

// ---- 3. The marks ----
{
  const summary = (o = {}) => ({
    games: 40, cappedSearches: 0,
    pairs: [{ hi: 'b0400', lo: 'b0200', games: o.games ?? 40, score: o.score ?? 0.65, hiHangGames: o.hang ?? 36 }],
    bots: [100, 200, 300].map((r) => ({ id: 'b0' + r, mate1Chances: o.chances ?? 20, mate1MissRate: r === (o.badBot || 0) ? 0.4 : 0.9, mate1Missed: 1 })),
  });
  check('marks: all met', evaluateMarks(summary()).status === 'met');
  check('marks: a score of 55% is not met', evaluateMarks(summary({ score: 0.55 })).status === 'not met' && evaluateMarks(summary({ score: 0.6 })).status === 'met');
  check('marks: 33 hang games is not met, 34 is met', evaluateMarks(summary({ hang: 33 })).status === 'not met' && evaluateMarks(summary({ hang: MARKS.hangGames })).status === 'met');
  check('marks: a mate-in-1 miss rate of 40% for the 300 bot is not met', evaluateMarks(summary({ badBot: 300 })).status === 'not met');
  check('marks: 39 games is not judged, and too few mate chances are not judged', evaluateMarks(summary({ games: 39 })).marks.score.ok === null && evaluateMarks(summary({ chances: 3 })).marks.mate100.ok === null && evaluateMarks(summary({ chances: 3 })).status === 'unknown');
  // Exit codes: not met wins over not judged; not judged alone is 4; stopped and capped come first.
  const failing = evaluateMarks({ ...summary({ score: 0.5, chances: 3 }) });
  const unjudged = evaluateMarks(summary({ chances: 3 }));
  check('exit codes: 0 all met, 1 a mark not met (even beside one not judged), 4 only not judged, 2 stopped, 3 capped', failing.status === 'not met' && unjudged.status === 'unknown' && exitCodeFor(true, 0, 'met') === 0 && exitCodeFor(true, 0, failing.status) === 1 && exitCodeFor(true, 0, unjudged.status) === 4 && exitCodeFor(false, 0, 'not met') === 2 && exitCodeFor(false, 0, 'unknown') === 2 && exitCodeFor(true, 2, 'met') === 3 && exitCodeFor(false, 1, 'met') === 3);
  const none = summarize([]);
  check('summarize of no games is empty, not an error', none.games === 0 && none.pairs.length === 0 && evaluateMarks(none).status === 'unknown');
}

// ---- 3b. The T05 marks ----
{
  const id = (r) => 'b' + String(r).padStart(4, '0');
  const mkPair = (hi, lo, o = {}) => ({ hi: id(hi), lo: id(lo), held: false, games: 40, score: 0.7, hiPoints: 28, hiWins: 20, draws: 16, capDraws: 0, hiLosses: 4, hiHangGames: hi <= 700 ? 36 : 20, ...o });
  const build = ({ pair = {}, bot = {}, drop = [], extra = [] } = {}) => {
    const pairs = [];
    if (!drop.includes(200)) pairs.push(mkPair(200, 100, pair[200] || {}));
    for (let r = 300; r <= 1300; r += 100) if (!drop.includes(r)) pairs.push(mkPair(r, r - 200, pair[r] || {}));
    pairs.push(mkPair(1400, 1300, { score: 0.7, hiPoints: 28, ...(pair.join || {}) }));
    for (const [hi, lo] of [[1600, 1400], [2000, 1800], [2400, 2200], [2800, 2600]]) pairs.push(mkPair(hi, lo, { games: 10, score: 0.8, hiPoints: 8 }));
    const bots = [];
    for (let r = 100; r <= 1300; r += 100) {
      bots.push({ id: id(r), games: 80, moves: 3000, avgLoss: 500 - r * 0.3, avgLossUnclamped: 900 - r * 0.3, fsGames: 30, pdGames: 30, mate1Chances: 20, mate1Missed: 18, mate1MissRate: 0.9, fsMissed: 8, fsFound: 12, ...(bot[r] || {}) });
    }
    return { games: 600, cappedSearches: 0, pairs: [...pairs, ...extra], bots };
  };
  const ev = (o) => evaluateMarks(build(o), 't05');
  const base = ev();
  // The owner's ruling of 12/13/2026: the loss drop is REPORT ONLY. These fail if it becomes a counted mark again.
  const lossReport = (e) => e.reports.find((x) => x.startsWith('average loss per move'));
  check('T05 marks: the loss drop is not a mark (no lossDrops key, 24 marks in all), and the ladder is reported as report only', !('lossDrops' in base.marks) && !Object.keys(base.marks).some((k) => /loss/i.test(k)) && Object.keys(base.marks).length === 24 && /report only, not a mark/.test(lossReport(base)) && /100 .* 1300 /.test(lossReport(base)), Object.keys(base.marks).length);
  check('T05 marks: a full made-up sitting that does everything right is met, and the marks are named', base.status === 'met' && base.set === 't05' && ['score300', 'score1300', 'join', 'hang400', 'hang700', 'fewerHang800', 'forkSkewer', 'mate100'].every((k) => base.marks[k] && base.marks[k].ok === true), base.status);
  check('T05 marks: 59.9% is not met and 60% is met for a pair (800 v 600)', ev({ pair: { 800: { score: 0.599 } } }).marks.score800.ok === false && ev({ pair: { 800: { score: 0.6 } } }).marks.score800.ok === true);
  check('T05 marks: a flat or rising average loss step is named in the report and leaves the status met', (() => { const e = ev({ bot: { 800: { avgLoss: 500 - 700 * 0.3 } } }); return e.status === 'met' && /Does not drop at: 700 to 800/.test(lossReport(e)) && /report only, not a mark/.test(lossReport(e)); })());
  check('T05 marks: a bot that played no moves leaves the verdict alone, and the report says there are no moves', (() => { const e = ev({ bot: { 600: { moves: 0 } } }); return e.status === 'met' && /no moves for 600/.test(lossReport(e)) && !Object.keys(e.marks).some((k) => /loss/i.test(k)); })());
  check('T05 marks: a loss ladder that rises at every step does not make the overall verdict not met', (() => { const e = ev({ bot: { 100: { avgLoss: 1 }, 200: { avgLoss: 2 }, 300: { avgLoss: 3 }, 400: { avgLoss: 4 } } }); return e.status === 'met' && /Does not drop at: 100 to 200, 200 to 300, 300 to 400/.test(lossReport(e)); })());
  check('T05 marks: the join needs the 1300 bot at 20% to 50% (both ends in), and 55% or 15% fail', ev({ pair: { join: { score: 0.5, hiPoints: 20 } } }).marks.join.ok === true && ev({ pair: { join: { score: 0.8, hiPoints: 32 } } }).marks.join.ok === true && ev({ pair: { join: { score: 0.45, hiPoints: 18 } } }).marks.join.ok === false && ev({ pair: { join: { score: 0.85, hiPoints: 34 } } }).marks.join.ok === false);
  check('T05 marks: 400 to 700 need 34 hang games, 33 is not met', ev({ pair: { 500: { hiHangGames: 34 } } }).marks.hang500.ok === true && ev({ pair: { 500: { hiHangGames: 33 } } }).marks.hang500.ok === false);
  check('T05 marks: 800 to 1100 must hang in fewer games than the lowest of 400 to 700 (36): 35 is met, 36 is not', ev({ pair: { 900: { hiHangGames: 35 } } }).marks.fewerHang900.ok === true && ev({ pair: { 900: { hiHangGames: 36 } } }).marks.fewerHang900.ok === false);
  check('T05 marks: the fewer-hang comparison is not judged when a 400 to 700 pair is missing', ev({ drop: [600] }).marks.fewerHang800.ok === null && ev({ drop: [600] }).status === 'unknown');
  // The fork or skewer mark, ruled 12/12/2026: the 800 to 1100 bots pooled, per chance (missed moves over missed plus found moves), at least 10 chances.
  const zero = { fsMissed: 0, fsFound: 0 };
  const pooled = (a) => ev({ bot: { 800: a, 900: zero, 1000: zero, 1100: zero } }).marks.forkSkewer;
  check('T05 marks: fork or skewer per chance, pooled: 3 missed of 10 chances (30%) is met, 2 of 10 is not', pooled({ fsMissed: 3, fsFound: 7 }).ok === true && pooled({ fsMissed: 2, fsFound: 8 }).ok === false);
  check('T05 marks: fork or skewer is judged with 10 chances and not with 9', pooled({ fsMissed: 5, fsFound: 5 }).ok === true && pooled({ fsMissed: 5, fsFound: 4 }).ok === null && /9 chances/.test(pooled({ fsMissed: 5, fsFound: 4 }).text));
  const poolOnly = ev({ bot: { 800: { fsMissed: 0, fsFound: 20 }, 900: { fsMissed: 12, fsFound: 8 }, 1000: { fsMissed: 12, fsFound: 8 }, 1100: { fsMissed: 12, fsFound: 8 } } }).marks.forkSkewer;
  check('T05 marks: fork or skewer is pooled, not per bot (one bot at 0% does not fail the group at 45%), and the text names the counts', poolOnly.ok === true && /on 36 of 80 chances \(45\.0%/.test(poolOnly.text), poolOnly.text);
  check('T05 marks: only the 800 to 1100 bots count toward the fork or skewer pool (a 100 bot with misses changes nothing)', ev({ bot: { 100: { fsMissed: 50, fsFound: 0 }, 800: { fsMissed: 1, fsFound: 9 }, 900: zero, 1000: zero, 1100: zero } }).marks.forkSkewer.ok === false);
  // Should 5: a per-bot mark is judged only when every pair the bot plays in has its 40 games.
  check('T05 marks: fork or skewer is not judged while any pair of the four bots is short (1000 v 800 at 39 games)', ev({ pair: { 1000: { games: 39 } } }).marks.forkSkewer.ok === null && ev({ pair: { 1300: { games: 39 } } }).marks.forkSkewer.ok === null && ev({ pair: { 1200: { games: 39 } } }).marks.forkSkewer.ok === null);
  check('T05 marks: the loss ladder is shown only when every bot\'s pairs are complete, even the join, and a short pair never holds the verdict through it', /not shown yet/.test(lossReport(ev({ pair: { 1000: { games: 39 } } }))) && /not shown yet/.test(lossReport(ev({ pair: { join: { games: 39 } } }))) && /1300 v 1400|1400 v 1300/.test(lossReport(ev({ pair: { join: { games: 39 } } }))) && !Object.keys(ev({ pair: { join: { games: 39 } } }).marks).some((k) => /loss/i.test(k)));
  // Review 2, Should 1: 200 v 100 feeds the 100 and 200 bots' totals, so loss drop waits for its 40 games (and no other mark does).
  {
    const withSmall = (games) => ev({ pair: { 200: { games } } });
    check('T05 marks: the loss ladder is not shown when 200 v 100 is short (39 games) or not played, is shown at 40, and the report names the pair', /not shown yet/.test(lossReport(withSmall(39))) && /200 v 100: 39 of 40/.test(lossReport(withSmall(39))) && /Drops at every step/.test(lossReport(withSmall(40))) && /not shown yet/.test(lossReport(ev({ drop: [200] }))) && /200 v 100: 0 of 40/.test(lossReport(ev({ drop: [200] }))));
    check('T05 marks: a short 200 v 100 holds back nothing else (scores, join, hang marks, fork or skewer)', ['score300', 'score1300', 'join', 'hang400', 'fewerHang800', 'forkSkewer'].every((k) => withSmall(39).marks[k].ok === true));
  }
  // Owner's ruling 12/12/2026: pin or discovered for 1200 and 1300 is REPORT ONLY. These fail if it becomes a counted mark again.
  const pdReport = (e, r) => e.reports.find((x) => x.startsWith('pin or discovered, the ' + r + ' bot'));
  check('T05 marks: pin or discovered is not a mark (no pinDiscovered key in the marks), and both bots are reported', !Object.keys(base.marks).some((k) => /pin|disc/i.test(k)) && !!pdReport(base, 1200) && !!pdReport(base, 1300) && /report only, not a mark/.test(pdReport(base, 1200)));
  check('T05 marks: a 0% pin or discovered figure for 1200 and 1300 leaves the status met, and the 0 is reported', (() => { const e = ev({ bot: { 1200: { pdGames: 0 }, 1300: { pdGames: 0 } } }); return e.status === 'met' && /in 0 of \d+ games \(0\.0%/.test(pdReport(e, 1200)) && /in 0 of \d+ games \(0\.0%/.test(pdReport(e, 1300)); })());
  check('T05 marks: a short 1200 v 1000 or 1400 v 1300 does not hold back or change the overall verdict through pin or discovered, and the report says it is not shown yet', (() => { const a = ev({ pair: { 1200: { games: 39 } } }); const b = ev({ pair: { join: { games: 39 } } }); return /not shown yet/.test(pdReport(a, 1200)) && /\(1200 v 1000: 39 of 40 games played; report only, not a mark\)$/.test(pdReport(a, 1200)) && /\d+ of \d+ games/.test(pdReport(a, 1300)) && /not shown yet/.test(pdReport(b, 1300)) && a.marks.score1200.ok === null && !Object.keys(a.marks).some((k) => /pin|disc/i.test(k)); })());
  check('T05 marks: the per-bot fork or skewer chances and per-game counts are reported', base.reports.some((r) => /fork or skewer, the 800 bot: missed 8 of 20 chances, and missed one in \d+ of 80 games/.test(r)));
  check('T05 marks: the pin or discovered counts are reported as they are (20 of 80 and 19 of 80 for 1300)', /in 20 of 80 games \(25\.0%/.test(pdReport(ev({ bot: { 1300: { pdGames: 20 } } }), 1300)) && /in 19 of 80 games \(23\.8%/.test(pdReport(ev({ bot: { 1300: { pdGames: 19 } } }), 1300)) && ev({ bot: { 1200: { pdGames: 19 } } }).status === 'met');
  check('T05 marks: the 100 to 300 mate-in-1 marks still apply (40% not met, 3 chances not judged)', ev({ bot: { 200: { mate1MissRate: 0.4 } } }).marks.mate200.ok === false && ev({ bot: { 100: { mate1Chances: 3 } } }).marks.mate100.ok === null);
  check('T05 marks: 39 games is not judged', ev({ pair: { 1000: { games: 39 } } }).marks.score1000.ok === null);
  const withHeld = ev({ extra: [mkPair(300, 100, { held: true, games: 10, score: 0, hiPoints: 0, hiHangGames: 0 }), mkPair(1300, 1100, { held: true, games: 10, score: 0, hiPoints: 0, hiHangGames: 0 })] });
  check('T05 marks: held-out pairs are reported and never counted (a 0% held-out pair leaves the status met)', withHeld.status === 'met' && withHeld.reports.some((r) => /held out 300 v 100: the 300 bot scores 0\.0% over 10 games/.test(r)) && withHeld.marks.score300.ok === true);
  check('T05 marks: the four spot checks are reported with their scores, not counted', ['1600 v 1400', '2000 v 1800', '2400 v 2200', '2800 v 2600'].every((s) => base.reports.some((r) => r.includes('spot check ' + s + ': the ' + s.slice(0, 4) + ' bot scores 80.0% over 10 games'))) && ev({ drop: [] }).status === 'met');
  const noSpots = evaluateMarks({ ...build(), pairs: build().pairs.filter((p) => Number(p.hi.slice(1)) <= 1400) }, 't05');
  check('T05 marks: spot checks that were not played say so, and do not stop the marks being met', noSpots.status === 'met' && noSpots.reports.some((r) => /spot check 1600 v 1400: not played/.test(r)));
  check('T05 marks: an unknown mark set is refused', (() => { try { evaluateMarks(build(), 't06'); return false; } catch (_) { return true; } })());
  // The T04 marks ignore a held-out 400 v 200 pair.
  const t4 = { games: 40, cappedSearches: 0, pairs: [{ hi: 'b0400', lo: 'b0200', held: true, games: 40, score: 0.1, hiHangGames: 0 }, { hi: 'b0400', lo: 'b0200', held: false, games: 40, score: 0.7, hiHangGames: 36 }], bots: [100, 200, 300].map((r) => ({ id: 'b0' + r, mate1Chances: 20, mate1MissRate: 0.9, mate1Missed: 18 })) };
  check('T04 marks: a held-out 400 v 200 pair is not the one judged', evaluateMarks(t4).status === 'met');
  // summarize keeps the held-out games apart, and counts the T05 game sets.
  const g = (i, held, tags) => ({ id: 'g' + i, hi: 'b0800', lo: 'b0600', hiPoints: 1, plies: 2, capDraw: false, cappedSearches: 0, ...(held ? { held: true } : {}), mv: tags.map((t) => ({ b: 'b0800', l: 0, lu: 0, h: 0, t, m: 0 })) });
  const sm = summarize([g(1, false, ['missedFork']), g(2, false, ['missedSkewer', 'missedFork']), g(3, false, ['pin']), g(4, false, ['discovered', 'pin']), g(5, false, ['hang']), g(6, true, ['missedFork'])]);
  const b8 = sm.bots.find((x) => x.id === 'b0800');
  check('summarize: held-out games form their own pair; missed fork or skewer games and pin or discovered games are counted once per game, and a held-out game is not one of them', sm.pairs.length === 2 && sm.pairs.filter((p) => p.held).length === 1 && sm.pairs.find((p) => !p.held).games === 5 && b8.fsGames === 2 && b8.pdGames === 2 && b8.games === 5, JSON.stringify({ fs: b8.fsGames, pd: b8.pdGames, games: b8.games }));
  check('summarize: a held-out pair keeps its own figures (the held pair counts its game) while the bots\' totals leave it out', sm.pairs.find((p) => p.held).games === 1 && sm.pairs.find((p) => p.held).side.hi.fsGames === 1 && b8.fsMissed === 3 && b8.fsFound === 0 && b8.moves === 7);
  // Must 1: held-out games go through summarize and then evaluateT05, and no per-bot mark moves.
  {
    const ids = (r) => 'b' + String(r).padStart(4, '0');
    const mvs = (bot, n, t) => Array.from({ length: n }, () => ({ b: bot, l: 100, lu: 100, h: 0, t, m: 0 }));
    const counted = [];
    for (let r = 200; r <= 1400; r += 100) {
      const lo = r === 1400 ? 1300 : r === 200 ? 100 : r - 200;
      for (let i = 0; i < 40; i++) counted.push({ id: ids(r) + '-' + ids(lo) + i, hi: ids(r), lo: ids(lo), pos: 'sp' + (i % 20), hiPoints: i % 2 ? 1 : 0.5, plies: 2, capDraw: false, cappedSearches: 0, mv: [...mvs(ids(r), 3, 'missedFork'), ...mvs(ids(lo), 2, 'win-fork')] });
    }
    const heldGames = [];
    for (let r = 100; r <= 1300; r += 100) for (let i = 0; i < 5; i++) heldGames.push({ id: 'h:' + r + '/' + i, hi: ids(Math.max(r, 300)), lo: ids(Math.max(r, 300) - 200), held: true, pos: 'h' + i, hiPoints: 0, plies: 2, capDraw: false, cappedSearches: 0, mv: [...mvs(ids(r), 30, 'pin'), ...mvs(ids(r), 30, 'hang'), ...mvs(ids(r), 4, 'missedSkewer')].map((x) => ({ ...x, l: 900, lu: 90000, m: 1 })) });
    const without = summarize(counted, { main: 20, held: 5 });
    const withHeld = summarize([...counted, ...heldGames], { main: 20, held: 5 });
    const evA = evaluateMarks(without, 't05');
    const evB = evaluateMarks(withHeld, 't05');
    check('summarize + T05: adding held-out games leaves every per-bot total, and so every mark, as it was', JSON.stringify(withHeld.bots) === JSON.stringify(without.bots) && JSON.stringify(evA.marks) === JSON.stringify(evB.marks) && JSON.stringify(evA.reports.filter((x) => x.startsWith('average loss per move'))) === JSON.stringify(evB.reports.filter((x) => x.startsWith('average loss per move'))) && !('lossDrops' in evB.marks), (evB.reports.find((x) => x.startsWith('average loss per move')) || '').slice(0, 80));
    check('summarize + T05: the held-out games are still reported as pairs, and the played-position counts say so', withHeld.pairs.filter((p) => p.held).length > 0 && withHeld.positionsPlayed.main === 20 && withHeld.positionsPlayed.held === 5 && without.positionsPlayed.held === 0 && /Positions played: 20 of the 20 start positions and 5 of the 5 held-out/.test(positionsLine(withHeld)) && /Positions played: 20 of the 20 start positions$/.test(positionsLine(without)));
    // Nit: the totals are the real counts of the positions file, not a fixed 20 and 5 (a file with 12 and 3 says so).
    const odd = summarize(counted.slice(0, 40).map((x, i) => ({ ...x, pos: 'sp' + (i % 12) })).concat(heldGames.slice(0, 3).map((x, i) => ({ ...x, pos: 'h' + i }))), { main: 12, held: 3 });
    const oddLine = positionsLine(odd);
    check('positions line: it uses the totals of the positions file (12 start and 3 held-out), never a fixed 20 and 5', odd.positionsPlayed.main === 12 && odd.positionsPlayed.held === 3 && /^Positions played: 12 of the 12 start positions and 3 of the 3 held-out positions/.test(oddLine) && !/ 20 | 5 /.test(oddLine), oddLine);
    check('positions line: with no totals recorded (an old record) it says so and does not guess 20', /of an unrecorded number of start positions/.test(positionsLine(summarize(counted))) && !/of the 20/.test(positionsLine(summarize(counted))));
  }
}

// ---- 4. Options ----
{
  const bad = (a) => { try { parseArgs(a); return false; } catch (_) { return true; } };
  check('--round is required, and a 4th tuning round is refused; rounds 1 to 3 are fine', bad([]) && bad(['--round', '4']) && bad(['--round', '0']) && !bad(['--round', '3']));
  check('--resume without --name, an unknown option and a bad pair are refused', bad(['--round', '1', '--resume']) && bad(['--round', '1', '--nonsense']) && bad(['--round', '1', '--pairs', '400-200']));
  const d = parseArgs(['--round', '1']);
  check('defaults: 240 minutes, ply cap 300, the T04 pairs, the T04 marks, no held-out pairs', d.maxMinutes === 240 && d.plyCap === 300 && d.pairs[0] === '400:200' && d.marks === 't04' && d.heldPairs.length === 0);
  const t = parseArgs(['--round', '1', '--pairs', '300:100,1600:1400@5', '--held-pairs', '400:200@2', '--marks', 't05']);
  check('T05 options: a pair may end in @N, held-out pairs and the mark set are read', t.pairs.length === 2 && t.heldPairs[0] === '400:200@2' && t.marks === 't05' && parsePair('1600:1400@5').positions === 5 && parsePair('400:200').positions === null && parsePair('1600:1400@5').hi === 1600);
  check('T05 options: a pair given twice (800:600 and 800:600@5) is refused, in --pairs and in --held-pairs, but the same pair in both lists is fine', bad(['--round', '1', '--pairs', '800:600,800:600@5']) && bad(['--round', '1', '--pairs', '800:600,800:600']) && bad(['--round', '1', '--held-pairs', '800:600@5,800:600']) && !bad(['--round', '1', '--pairs', '800:600,1000:800', '--held-pairs', '800:600']));
  check('T05 options: --held-pairs together with --held-out is refused (either order), and each alone is fine', bad(['--round', '1', '--held-out', '--held-pairs', '400:200']) && bad(['--round', '1', '--held-pairs', '400:200', '--held-out']) && !bad(['--round', '1', '--held-out']) && !bad(['--round', '1', '--held-pairs', '400:200']));
  check('T05 options: @0, @x, a second @, an unknown mark set and a bad held-out pair are refused',bad(['--round', '1', '--pairs', '400:200@0']) && bad(['--round', '1', '--pairs', '400:200@x']) && bad(['--round', '1', '--pairs', '400:200@1@2']) && bad(['--round', '1', '--marks', 't06']) && bad(['--round', '1', '--held-pairs', '400-200']));
}

// The source commit: the repo's own commit, or the FROZEN-FROM.txt of a frozen copy.
{
  const sha1 = 'a'.repeat(40);
  const tmp = mkdtempSync(join(tmpdir(), 'calib-src-'));
  const repoRoot = fileURLToPath(new URL('../', import.meta.url));
  try {
    if (existsSync(repoRoot + '.git')) {
      const repoHead = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', cwd: repoRoot }).trim();
      check('source commit: in the repo it is git rev-parse HEAD', sourceCommit() === repoHead && /^[0-9a-f]{40}$/.test(repoHead), sourceCommit());
    } else {
      // A copy made with git archive has no .git: the commit is FROZEN-FROM.txt's, else "unknown".
      const note = existsSync(repoRoot + 'FROZEN-FROM.txt') ? readFileSync(repoRoot + 'FROZEN-FROM.txt', 'utf8').trim().split(/\s+/)[0] : '';
      check('source commit: with no .git it is the copy\'s FROZEN-FROM.txt, or "unknown" when there is none', sourceCommit() === (/^[0-9a-f]{40}$/.test(note) ? note : 'unknown'), sourceCommit());
    }
    check('source commit: with no .git and no FROZEN-FROM.txt it is "unknown"', sourceCommit(tmp + '/') === 'unknown');
    writeFileSync(join(tmp, 'FROZEN-FROM.txt'), sha1 + '\n');
    check('source commit: a frozen copy reads FROZEN-FROM.txt', sourceCommit(tmp + '/') === sha1);
    writeFileSync(join(tmp, 'FROZEN-FROM.txt'), 'not a sha\n');
    check('source commit: a FROZEN-FROM.txt that is not a 40-character sha is "unknown"', sourceCommit(tmp + '/') === 'unknown');
  } finally {
    for (const f of readdirSync(tmp)) { try { unlinkSync(join(tmp, f)); } catch (_) { /* leave it */ } }
    try { rmdirSync(tmp); } catch (_) { /* leave it */ }
  }
  const fp = fingerprint('p', 'b', ['400:200']);
  check('fingerprint: it also covers rng.js, engine.js, uci.js, node-engine.mjs, chess.js, the Stockfish build and the held-out pairs', ['rngJs', 'engineJs', 'uciJs', 'nodeEngineMjs', 'chessJs', 'stockfishBuild'].every((k) => /^[0-9a-f]{64}$/.test(fp[k])) && Array.isArray(fp.heldPairs) && fingerprintProblems(fp, fingerprint('p', 'b', ['400:200'], ['400:200@1'])).join() === 'heldPairs');
}

// The Stockfish build hash covers the npm package's index.js (what node-engine.mjs loads first). Built on a made-up folder tree.
{
  const root = mkdtempSync(join(tmpdir(), 'calib-sf-'));
  const files = ['site/vendor/stockfish/sf.js', 'site/vendor/stockfish/sf.wasm', 'node_modules/stockfish/package.json', 'node_modules/stockfish/index.js', 'node_modules/stockfish/bin/stockfish-9-lite-single.js', 'node_modules/stockfish/bin/stockfish-9-lite-single.wasm'];
  const dirs = ['site', 'site/vendor', 'site/vendor/stockfish', 'node_modules', 'node_modules/stockfish', 'node_modules/stockfish/bin'];
  try {
    for (const d of dirs) mkdirSync(join(root, d));
    for (const f of files) writeFileSync(join(root, f), f.endsWith('package.json') ? '{"buildVersion":"9"}' : 'one ' + f);
    const h1 = stockfishBuildHash(root + '/');
    check('Stockfish hash: a made-up build gives a 64-character hash, the same twice', /^[0-9a-f]{64}$/.test(h1) && stockfishBuildHash(root + '/') === h1);
    writeFileSync(join(root, 'node_modules/stockfish/index.js'), 'two');
    const h2 = stockfishBuildHash(root + '/');
    check('Stockfish hash: a changed node_modules/stockfish/index.js changes it', h2 !== h1);
    writeFileSync(join(root, 'node_modules/stockfish/bin/stockfish-9-lite-single.wasm'), 'changed');
    check('Stockfish hash: a changed engine binary changes it too', stockfishBuildHash(root + '/') !== h2);
  } finally {
    for (const f of files) { try { unlinkSync(join(root, f)); } catch (_) { /* leave it */ } }
    for (const d of [...dirs].reverse()) { try { rmdirSync(join(root, d)); } catch (_) { /* leave it */ } }
    try { rmdirSync(root); } catch (_) { /* leave it */ }
  }
}

{
  const s0 = sittingAfter(null, 1, 'r1', 't');
  const s1 = sittingAfter(s0, 2, 'r2', 't');
  const s2 = sittingAfter(s1, 3, 'r3', 't');
  const refuses = (f) => { try { f(); return false; } catch (_) { return true; } };
  check('sitting: rounds go 1, 2, 3 in order; a 4th, a skipped number and a repeated name are refused', s2.rounds.length === 3 && refuses(() => sittingAfter(s2, 3, 'r4', 't')) && refuses(() => sittingAfter(s0, 3, 'x', 't')) && refuses(() => sittingAfter(s0, 2, 'r1', 't')));
  check('sitting: minutes count across the other rounds', sittingMinutes({ rounds: [{ name: 'a', minutes: 100 }, { name: 'b', minutes: 50 }] }, 'b') === 100);
  const fp = fingerprint('p', 'b', ['400:200']);
  check('fingerprint: a changed positions file, roster or pair list is named; the same one is clean', fingerprintProblems(fp, fingerprint('p', 'b', ['400:200'])).length === 0 && fingerprintProblems(fp, fingerprint('p2', 'b', ['400:200'])).join() === 'positionsHash' && fingerprintProblems(fp, fingerprint('p', 'b2', ['400:200'])).join() === 'botsHash' && fingerprintProblems(fp, fingerprint('p', 'b', ['300:200'])).join() === 'pairs');
  const rig1 = startEngine();
  const rig2 = startEngine();
  let third = false;
  try { startEngine(); } catch (_) { third = true; }
  rig1.close();
  rig2.close();
  const again = startEngine();
  again.close();
  check('engines: a 3rd engine is refused before it opens, and closing frees the slot', third && !!again);
}

// ---- 5. Smoke run: 2 games with a short ply cap ----
{
  const tmp = mkdtempSync(join(tmpdir(), 'calib-smoke-'));
  const lastRun = join(tmp, 'last-run.txt');
  const stopFile = join(tmp, 'STOP');
  const sitting = join(tmp, 'sitting.json');
  // In a copy with no .git and no FROZEN-FROM.txt the source commit is "unknown", which a real run refuses; the test runs say they allow it.
  const hasCommit = sourceCommit() !== 'unknown';
  const base = (extra) => ({ ...parseArgs(['--pairs', '400:200', '--ply-cap', '40', '--results-dir', tmp, '--last-run', lastRun, '--stop-file', stopFile, '--sitting-file', sitting, ...extra]), allowUnknownCommit: !hasCommit });
  const quiet = () => {};
  const fails = async (opts, pattern) => { try { await runCalibration(opts, quiet); return false; } catch (e) { return pattern.test(e.message); } };
  try {
    const a = await runCalibration(base(['--name', 'smoke', '--round', '1', '--max-games', '1']), quiet);
    check('smoke: --max-games 1 plays 1 game and stops with exit 2', a.games.length === 1 && a.exit === 2 && /stopped \(max-games 1\)/.test(a.state), a.state);
    check('smoke: the results were written after that game', existsSync(join(tmp, 'smoke', 'games.jsonl')) && existsSync(join(tmp, 'smoke', 'RESULTS.md')) && existsSync(join(tmp, 'smoke', 'results.csv')) && existsSync(join(tmp, 'smoke', 'summary.json')));
    check('smoke: last-run.txt carries the status line', /stopped \(max-games 1\)/.test(readFileSync(lastRun, 'utf8')));
    const meta = JSON.parse(readFileSync(join(tmp, 'smoke', 'meta.json'), 'utf8'));
    check('smoke: meta.json records hashes of the roster, positions, bots.js, why.js, match.mjs, calibrate.mjs, rng.js, engine.js, uci.js, node-engine.mjs, chess.js and the Stockfish build, plus the pairs, the mark set and the source commit', ['botsHash', 'positionsHash', 'botsJs', 'whyJs', 'matchMjs', 'calibrateMjs', 'rngJs', 'engineJs', 'uciJs', 'nodeEngineMjs', 'chessJs', 'stockfishBuild'].every((k) => /^[0-9a-f]{64}$/.test(meta[k])) && JSON.stringify(meta.pairs) === '["400:200"]' && meta.markSet === 't04' && meta.sitting === 1 && meta.sourceCommit === sourceCommit() && (hasCommit ? /^[0-9a-f]{40}$/.test(meta.sourceCommit) : meta.sourceCommit === 'unknown'));
    // A resume is refused when any one of the code or data hashes changed (each key tried on its own, then put back).
    const metaPath = join(tmp, 'smoke', 'meta.json');
    const metaText = readFileSync(metaPath, 'utf8');
    for (const k of ['rngJs', 'engineJs', 'uciJs', 'nodeEngineMjs', 'chessJs', 'stockfishBuild', 'botsJs']) {
      writeFileSync(metaPath, JSON.stringify({ ...meta, [k]: 'f'.repeat(64) }, null, 2) + '\n');
      check('smoke: --resume is refused when ' + k + ' changed since the run began', await fails(base(['--name', 'smoke', '--round', '1', '--resume']), new RegExp('cannot resume: ' + k + ' changed')));
    }
    writeFileSync(metaPath, metaText);
    check('smoke: the roster used is written into the run folder', readFileSync(join(tmp, 'smoke', 'bots.json'), 'utf8') === readFileSync(new URL('../site/data/bots.json', import.meta.url), 'utf8'));
    const rec1 = JSON.parse(readFileSync(sitting, 'utf8'));
    check('smoke: the sitting record lists round 1 with its minutes', rec1.rounds.length === 1 && rec1.rounds[0].name === 'smoke' && rec1.rounds[0].round === 1 && rec1.rounds[0].minutes > 0);

    // A resume that would mix runs is refused; a half-written last line is dropped.
    const posCopy = join(tmp, 'positions-copy.json');
    writeFileSync(posCopy, readFileSync(new URL('../calibration/start-positions.json', import.meta.url), 'utf8') + ' ');
    check('smoke: --resume with a different positions file is refused (positionsHash)', await fails(base(['--name', 'smoke', '--round', '1', '--resume', '--positions', posCopy]), /positionsHash/));
    check('smoke: --resume with different pairs is refused (pairs)', await fails(base(['--name', 'smoke', '--round', '1', '--resume', '--pairs', '300:200']), /pairs/));
    check('smoke: --resume with a different --marks is refused (the run was judged with t04)', await fails(base(['--name', 'smoke', '--round', '1', '--resume', '--marks', 't05', '--max-games', '1']), /--marks must match the run being resumed \(t04\)/));
    check('smoke: --resume with another seed is refused',await fails(base(['--name', 'smoke', '--round', '1', '--resume', '--seed', 'other']), /seed/));
    appendFileSync(join(tmp, 'smoke', 'games.jsonl'), '{"id":"half-writ');
    check('smoke: readGames skips a half-written last line, and refuses damage in the middle', readGames(join(tmp, 'smoke', 'games.jsonl')).games.length === 1 && readGames(join(tmp, 'smoke', 'games.jsonl')).dropped === 1);
    const minutesBefore = meta.minutesUsed;
    const b = await runCalibration(base(['--name', 'smoke', '--round', '1', '--resume', '--max-games', '1']), quiet);
    const lines = readFileSync(join(tmp, 'smoke', 'games.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
    check('smoke: --resume drops the half line, plays the next game, 2 games in all, none twice', b.games.length === 2 && lines.length === 2 && new Set(lines.map((x) => x.id)).size === 2 && lines[0].hiColor !== lines[1].hiColor);
    check('smoke: minutes count across the resume (meta.minutesUsed grows, the sitting still has 1 round)', JSON.parse(readFileSync(join(tmp, 'smoke', 'meta.json'), 'utf8')).minutesUsed > minutesBefore && JSON.parse(readFileSync(sitting, 'utf8')).rounds.length === 1);
    const md = readFileSync(join(tmp, 'smoke', 'RESULTS.md'), 'utf8');
    check('smoke: the table shows the marks, the pair, cap draws apart, the coach tag, line-based, threat, trade and exchange counts, and label rates', /## Marks/.test(md) && /b0400 v b0200/.test(md) && /Cap draws/.test(md) && /Hang games \(coach tag\)/.test(md) && /Line-based/.test(md) && /Threat games/.test(md) && /Trade games/.test(md) && /Exchange games/.test(md) && /Avg loss unclamped/.test(md) && /Label rates/.test(md));
    check('smoke: the bot table is headed "over the games from the start positions" (held-out games are not in it), not "every game in this run"', /## Bots \(over the games from the start positions; held-out games are not counted\)/.test(md) && !/every game in this run/.test(md));
    const s = b.summary;
    check('smoke: every game is a win, draw, cap draw or loss, and capped searches are 0', s.pairs.length === 1 && s.pairs[0].hiWins + s.pairs[0].draws + s.pairs[0].capDraws + s.pairs[0].hiLosses === 2 && s.cappedSearches === 0, JSON.stringify({ w: s.pairs[0].hiWins, d: s.pairs[0].draws, c: s.pairs[0].capDraws, l: s.pairs[0].hiLosses }));
    check('smoke: a 40-ply cap makes cap draws, counted apart from real draws', lines.every((x) => x.capDraw === (x.reason === 'ply cap')) && s.pairs[0].capDraws >= 1);
    const g = lines[0];
    check('smoke: every bot move is labeled (loss, unclamped loss, line mark, grade, mate-in-1 field)', g.mv.length === g.plies && g.mv.every((r) => typeof r.l === 'number' && typeof r.lu === 'number' && r.lu >= r.l && (r.h === 0 || r.h === 1) && typeof r.g === 'string' && [0, 1, 2].includes(r.m)));
    check('smoke: the engine count never went above 2', /Engines open at most at once: [12] /.test(md));
    check('smoke: a finished or stopped run is never overwritten without --resume', await fails(base(['--name', 'smoke', '--round', '2']), /already exists/));
    check('smoke: the game seeds use the start positions\' own seed field', lines.every((x) => /\|sp\d\d\|[wb]$/.test(x.seed)));

    writeFileSync(stopFile, 'stop\n');
    const c = await runCalibration(base(['--name', 'stopped', '--round', '2']), quiet);
    check('smoke: a STOP file stops it before the first game (exit 2)', c.games.length === 0 && c.exit === 2 && /STOP file/.test(c.state), c.state);
    unlinkSync(stopFile);
    const d = await runCalibration(base(['--name', 'late', '--round', '3', '--max-minutes', '0.0000001']), quiet);
    check('smoke: --max-minutes stops before the first game when the time is used', d.games.length === 0 && d.exit === 2 && /max-minutes/.test(d.state), d.state);
    check('smoke: a 4th round of the sitting is refused and creates nothing', await fails(base(['--name', 'fourth', '--round', '3']), /already used its 3 tuning rounds/) && !existsSync(join(tmp, 'fourth')));

    // --max-minutes counts the sitting's earlier rounds.
    const sitting2 = join(tmp, 'sitting2.json');
    writeFileSync(sitting2, JSON.stringify({ sitting: 1, rounds: [{ round: 1, name: 'old', started: 'x', minutes: 300 }] }));
    const e = await runCalibration(base(['--name', 'carry', '--round', '2', '--sitting-file', sitting2, '--max-games', '1']), quiet);
    check('smoke: --max-minutes counts earlier rounds of the sitting (300 used, so no game is played)', e.games.length === 0 && /max-minutes 240/.test(e.state), e.state);
    // A new sitting keeps the old record beside the new one. The STOP file is written first, so the stop
    // does not depend on how many milliseconds pass; the sitting record is written before the STOP check.
    writeFileSync(stopFile, 'stop\n');
    const f = await runCalibration(base(['--name', 'fresh', '--round', '1', '--new-sitting']), quiet);
    unlinkSync(stopFile);
    const fresh = JSON.parse(readFileSync(sitting, 'utf8'));
    check('smoke: --new-sitting keeps the old record as sitting-1.json and starts round 1 again', f.games.length === 0 && f.exit === 2 && /STOP file/.test(f.state) && existsSync(join(tmp, 'sitting-1.json')) && fresh.sitting === 2 && fresh.rounds.length === 1 && fresh.rounds[0].round === 1, f.state);

    // A bad --pairs value uses up no round: the sitting record is unchanged and nothing is created.
    const sitting3 = join(tmp, 'p-sitting.json');
    writeFileSync(sitting3, JSON.stringify({ sitting: 1, rounds: [{ round: 1, name: 'old', started: 'x', minutes: 1 }] }, null, 2) + '\n');
    const before3 = readFileSync(sitting3, 'utf8');
    const badPairs = await fails(base(['--name', 'badpairs', '--round', '2', '--sitting-file', sitting3, '--pairs', '999:200']), /no bot for pair/);
    const badPairsNew = await fails(base(['--name', 'badpairs2', '--round', '1', '--new-sitting', '--sitting-file', sitting3, '--pairs', '999:200']), /no bot for pair/);
    check('smoke: a bad --pairs value is an error and leaves the sitting record unchanged (no folder, no sitting-1 copy)', badPairs && badPairsNew && readFileSync(sitting3, 'utf8') === before3 && !existsSync(join(tmp, 'badpairs')) && !existsSync(join(tmp, 'badpairs2')) && !existsSync(join(tmp, 'p-sitting-1.json')));

    // S-a: --new-sitting checks the round before it writes the sitting-<n>.json copy, so a bad round leaves no copy and the
    // retry with the right round works. The copy name follows any file name, not only one ending in sitting.json.
    const sitting5 = join(tmp, 'record.json');
    writeFileSync(sitting5, JSON.stringify({ sitting: 1, rounds: [{ round: 1, name: 'old', started: 'x', minutes: 1 }] }, null, 2) + '\n');
    const before5 = readFileSync(sitting5, 'utf8');
    const badRound = await fails(base(['--name', 'badround', '--round', '2', '--new-sitting', '--sitting-file', sitting5]), /would be round 1/);
    check('smoke: a bad round with --new-sitting leaves no sitting copy, no folder and the record unchanged', badRound && !existsSync(join(tmp, 'record-1.json')) && !existsSync(join(tmp, 'badround')) && readFileSync(sitting5, 'utf8') === before5);
    writeFileSync(stopFile, 'stop\n');
    const retry = await runCalibration(base(['--name', 'badround-retry', '--round', '1', '--new-sitting', '--sitting-file', sitting5]), quiet);
    unlinkSync(stopFile);
    check('smoke: the retry with round 1 works, and a record file not called sitting.json gets record-1.json', retry.exit === 2 && existsSync(join(tmp, 'record-1.json')) && JSON.parse(readFileSync(join(tmp, 'record-1.json'), 'utf8')).sitting === 1 && JSON.parse(readFileSync(sitting5, 'utf8')).sitting === 2);

    // T05: held-out pairs and a position limit (400:200@1 = 2 games, the same pair from the held-out positions = 2 more), T05 marks.
    const sitting6 = join(tmp, 's6-sitting.json');
    const t5 = await runCalibration(base(['--name', 'held', '--round', '1', '--sitting-file', sitting6, '--pairs', '400:200@1', '--held-pairs', '400:200@1', '--marks', 't05']), quiet);
    const t5games = readFileSync(join(tmp, 'held', 'games.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
    const t5md = readFileSync(join(tmp, 'held', 'RESULTS.md'), 'utf8');
    const t5meta = JSON.parse(readFileSync(join(tmp, 'held', 'meta.json'), 'utf8'));
    const heldDoc = JSON.parse(readFileSync(new URL('../calibration/start-positions.json', import.meta.url), 'utf8'));
    check('smoke: a pair with @1 plays one position with both colors, the held-out pair plays after it from the held-out positions', t5games.length === 4 && t5games.slice(0, 2).every((x) => !x.held && !x.id.startsWith('h:') && x.pos === heldDoc.positions[0].id) && t5games.slice(2).every((x) => x.held === true && x.id.startsWith('h:') && x.pos === heldDoc.heldOut[0].id), t5games.map((x) => x.id).join(' '));
    check('smoke: the T05 marks judge it (heading, mark set in meta, held-out pair kept apart and reported)', /## Marks \(T05\)/.test(t5md) && t5meta.markSet === 't05' && t5.summary.pairs.length === 2 && t5.summary.pairs.filter((p) => p.held).length === 1 && /held out 400 v 200/.test(t5md) && t5.exit === 4, 'exit ' + t5.exit);
    check('smoke: the held pairs are part of the fingerprint, so a resume with other held pairs is refused', await fails(base(['--name', 'held', '--round', '1', '--sitting-file', sitting6, '--pairs', '400:200@1', '--held-pairs', '400:200@2', '--marks', 't05', '--resume']), /heldPairs/));

    // A --held-out run: every game is marked held, so the T05 marks (which never count held-out games) judge nothing (Must 2).
    const sittingH = join(tmp, 'ho-sitting.json');
    const ho = await runCalibration(base(['--name', 'heldrun', '--round', '1', '--sitting-file', sittingH, '--pairs', '400:200@1', '--held-out', '--marks', 't05']), quiet);
    const hoGames = readFileSync(join(tmp, 'heldrun', 'games.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
    const hoSum = JSON.parse(readFileSync(join(tmp, 'heldrun', 'summary.json'), 'utf8'));
    const hoMd = readFileSync(join(tmp, 'heldrun', 'RESULTS.md'), 'utf8');
    check('smoke: --held-out marks every game held (and the id h:), and the run is recorded as held out', hoGames.length === 2 && hoGames.every((x) => x.held === true && x.id.startsWith('h:') && x.pos === heldDoc.heldOut[0].id) && hoSum.meta.heldOut === true && ho.summary.pairs.every((p) => p.held), hoGames.map((x) => x.id).join(' '));
    check('smoke: --held-out --marks t05 judges nothing: every mark is "not judged", and the held-out pair is reported', Object.values(hoSum.marks.marks).every((m) => m.ok === null) && hoSum.marks.reports.some((r) => /held out 400 v 200/.test(r)) && ho.exit === 4, JSON.stringify(Object.entries(hoSum.marks.marks).filter(([, m]) => m.ok !== null).map(([k]) => k)));
    check('smoke: RESULTS.md says how many start positions were really played (0 of 20, 1 of the 5 held-out) and not "the 20 start positions"', /Positions played: 0 of the 20 start positions and 1 of the 5 held-out/.test(hoMd) && /Positions played: 1 of the 20 start positions and 1 of the 5 held-out/.test(t5md), hoMd.match(/Positions played[^\n]*/)?.[0]);
    const metaHeld = JSON.parse(readFileSync(join(tmp, 'heldrun', 'meta.json'), 'utf8'));
    check('smoke: a held-out run and a 20-position run would not be pooled (heldOut differs)', combineProblems([]).length === 0 && SAME_CODE_KEYS.filter((k) => JSON.stringify(metaHeld[k]) !== JSON.stringify(t5meta[k])).join() === 'heldOut');

    // Duplicate pairs and an unknown source commit are refused before anything is written (no round used, no folder).
    const sittingD = join(tmp, 'dup-sitting.json');
    check('smoke: a pair given twice is refused by the run, and uses up no round', await fails({ ...base(['--name', 'dup', '--round', '1', '--sitting-file', sittingD, '--max-games', '1']), pairs: ['400:200', '400:200@5'] }, /given twice/) && !existsSync(sittingD) && !existsSync(join(tmp, 'dup')));
    const sittingU = join(tmp, 'u-sitting.json');
    const refusedUnknown = await fails({ ...base(['--name', 'nocommit', '--round', '1', '--sitting-file', sittingU, '--max-games', '1']), sourceCommit: 'unknown', allowUnknownCommit: false }, /source commit is unknown/);
    check('smoke: a real run whose source commit is "unknown" is refused, and uses up no round', refusedUnknown && !existsSync(sittingU) && !existsSync(join(tmp, 'nocommit')));
    writeFileSync(stopFile, 'stop\n');
    const allowedUnknown = await runCalibration({ ...base(['--name', 'nocommit2', '--round', '1', '--sitting-file', sittingU]), sourceCommit: 'unknown', allowUnknownCommit: true }, quiet);
    unlinkSync(stopFile);
    check('smoke: the test-only allowUnknownCommit lets such a run start, and meta.json says "unknown"', allowedUnknown.exit === 2 && JSON.parse(readFileSync(join(tmp, 'nocommit2', 'meta.json'), 'utf8')).sourceCommit === 'unknown');

    // Exit 4 end to end: a finished run (1 position, both colors = 2 games) with marks that cannot be judged.
    const onePos = join(tmp, 'one-position.json');
    const posDoc = JSON.parse(readFileSync(new URL('../calibration/start-positions.json', import.meta.url), 'utf8'));
    writeFileSync(onePos, JSON.stringify({ ...posDoc, positions: [posDoc.positions[0]] }));
    const sitting4 = join(tmp, 'q-sitting.json');
    const h = await runCalibration(base(['--name', 'unjudged', '--round', '1', '--sitting-file', sitting4, '--positions', onePos, '--ply-cap', '4']), quiet);
    check('smoke: a finished run whose marks cannot be judged exits 4, and the status line says so', h.games.length === 2 && h.state === 'finished' && h.marks.status === 'unknown' && h.exit === 4 && /exit=4 \(a mark could not be judged\)/.test(readFileSync(lastRun, 'utf8')), h.state + ' exit ' + h.exit);
    const unjudgedMd = readFileSync(join(tmp, 'unjudged', 'RESULTS.md'), 'utf8');
    check('smoke: the positions line uses the real count of the positions file (a file of 1 start position says "1 of the 1", with 5 held-out)', /Positions played: 1 of the 1 start positions\b/.test(unjudgedMd) && JSON.parse(readFileSync(join(tmp, 'unjudged', 'meta.json'), 'utf8')).positionCounts.main === 1 && JSON.parse(readFileSync(join(tmp, 'unjudged', 'meta.json'), 'utf8')).positionCounts.held === posDoc.heldOut.length, unjudgedMd.match(/Positions played[^\n]*/)?.[0]);
  } finally {
    // Tidy the temporary files one by one (no recursive delete).
    for (const entry of readdirSync(tmp)) {
      const p = join(tmp, entry);
      try {
        if (statSync(p).isDirectory()) { for (const f of readdirSync(p)) unlinkSync(join(p, f)); rmdirSync(p); } else unlinkSync(p);
      } catch (_) { /* leave it */ }
    }
    try { rmdirSync(tmp); } catch (_) { /* leave it */ }
  }
}

// ---- 6. Re-judging a saved run ----
{
  const tmp = mkdtempSync(join(tmpdir(), 'calib-rejudge-'));
  const src = new URL('../calibration/results/t04-round2/', import.meta.url);
  try {
    writeFileSync(join(tmp, 'games.jsonl'), readFileSync(new URL('games.jsonl', src)));
    writeFileSync(join(tmp, 'meta.json'), readFileSync(new URL('meta.json', src)));
    const r = spawnSync(process.execPath, [fileURLToPath(new URL('./rejudge.mjs', import.meta.url)), tmp], { encoding: 'utf8', timeout: 60000 });
    const md = existsSync(join(tmp, 'REJUDGED.md')) ? readFileSync(join(tmp, 'REJUDGED.md'), 'utf8') : '';
    check('rejudge: round 2 judged again from its saved labels gives the coach-tag count (28 of 40), beside the line count (35)', md.includes('hangs a piece (coach tag hang) in 28 of 40 games') && md.includes('old line-based count 35') && r.status === 1, 'exit ' + r.status);
    check('rejudge: it writes REJUDGED.md and rejudged-summary.json and leaves RESULTS.md alone', existsSync(join(tmp, 'rejudged-summary.json')) && !existsSync(join(tmp, 'RESULTS.md')));
  } finally {
    for (const f of readdirSync(tmp)) { try { unlinkSync(join(tmp, f)); } catch (_) { /* leave it */ } }
    try { rmdirSync(tmp); } catch (_) { /* leave it */ }
  }
}

// ---- 6b. Judging several runs together ----
{
  const origText = readFileSync(new URL('../site/data/bots.json', import.meta.url), 'utf8');
  const changed = JSON.parse(origText);
  changed.bots[4].profile.capturePull = 0.77; // b0500 retuned
  const changedText = JSON.stringify(changed, null, 2) + '\n';
  const code = { positionsHash: 'p', botsJs: 'b', whyJs: 'w', matchMjs: 'm', calibrateMjs: 'c0', heldOut: false, rngJs: 'r', engineJs: 'e', uciJs: 'u', nodeEngineMjs: 'n', chessJs: 'c', stockfishBuild: 's', seed: 't05', plyCap: 300 };
  const games = (hi, lo, n, held = false) => Array.from({ length: n }, (_, i) => ({ id: hi + lo + i + (held ? 'h' : ''), hi: 'b0' + hi, lo: 'b0' + lo, ...(held ? { held: true } : {}), hiPoints: 1, plies: 2, mv: [] }));
  const runA = { name: 'A', meta: code, botsText: origText, games: [...games(500, 300, 40), ...games(700, 500, 40)] };
  const runB = { name: 'B', meta: code, botsText: changedText, games: games(500, 300, 40) };
  const toNew = combineRuns([runA, runB], changedText);
  check('combine: after b0500 was retuned, its old pairs are left out (with a note each) and the new run\'s pair is kept', toNew.games.length === 40 && toNew.sources.length === 1 && toNew.sources[0].run === 'B' && toNew.notes.length === 2 && toNew.notes.some((n) => /b0700 v b0500 from A is left out: b0500 changed afterwards/.test(n)), JSON.stringify(toNew.notes));
  const toOld = combineRuns([runA, runB], origText);
  check('combine: with the old roster as final, run B\'s pair is the one left out', toOld.games.length === 80 && toOld.sources.every((s) => s.run === 'A') && toOld.notes.length === 1);
  const sameA = { ...runA, games: games(500, 300, 40) };
  const sameB = { ...runA, name: 'B2', games: games(500, 300, 20) };
  check('combine: of two runs of an unchanged pair the one with more games wins, and the later one on a tie', combineRuns([sameA, sameB], origText).sources[0].run === 'A' && combineRuns([sameB, sameA], origText).sources[0].run === 'A' && combineRuns([{ ...sameA, name: 'first' }, { ...sameA, name: 'second' }], origText).sources[0].run === 'second');
  const otherCode = { ...runA, name: 'C', meta: { ...code, rngJs: 'different' }, games: games(900, 700, 40) };
  const mixed = combineRuns([runA, otherCode], origText);
  check('combine: a run made with different code is left out and the difference is named', mixed.games.length === 80 && mixed.notes.length === 1 && /C is left out: rngJs differ/.test(mixed.notes[0]));
  const otherCalib = combineRuns([runA, { ...runA, name: 'D', meta: { ...code, calibrateMjs: 'c1' }, games: games(900, 700, 40) }], origText);
  check('combine: a run made with a different calibrate.mjs (the labels) is left out', otherCalib.games.length === 80 && otherCalib.notes.length === 1 && /D is left out: calibrateMjs differ/.test(otherCalib.notes[0]) && SAME_CODE_KEYS.includes('calibrateMjs') && Object.keys(fingerprint('p', 'b', ['400:200'])).includes('calibrateMjs'));
  const heldRun = combineRuns([runA, { ...runA, name: 'E', meta: { ...code, heldOut: true }, games: games(900, 700, 40, true) }], origText);
  check('combine: a --held-out run is left out of a 20-position run (heldOut differs)', heldRun.games.length === 80 && heldRun.notes.length === 1 && /E is left out: heldOut differ/.test(heldRun.notes[0]));
  const mk = (name, sitting, markSet) => ({ name, meta: { sitting, markSet } });
  check('combine: runs of different sittings, runs with no sitting, and different mark sets are named as problems; one sitting and one set is fine', combineProblems([mk('a', 1, 't05'), mk('b', 2, 't05')]).length === 1 && /different sittings/.test(combineProblems([mk('a', 1, 't05'), mk('b', 2, 't05')])[0]) && /do not record their sitting/.test(combineProblems([mk('a', 1, 't05'), mk('b', undefined, 't05')])[0]) && /different mark sets/.test(combineProblems([mk('a', 1, 't05'), mk('b', 1, undefined)])[0]) && combineProblems([mk('a', 1, 't05'), mk('b', 1, 't05')]).length === 0 && combineProblems([mk('a', undefined, undefined)]).length === 0);
  const heldMix = combineRuns([{ ...runA, games: [...games(500, 300, 40), ...games(500, 300, 10, true)] }], origText);
  check('combine: a held-out pair is its own pair', heldMix.sources.length === 2 && heldMix.games.length === 50);

  const tmp = mkdtempSync(join(tmpdir(), 'calib-combine-'));
  const src = new URL('../calibration/results/t04-round2/', import.meta.url);
  try {
    writeFileSync(join(tmp, 'games.jsonl'), readFileSync(new URL('games.jsonl', src)));
    writeFileSync(join(tmp, 'meta.json'), readFileSync(new URL('meta.json', src)));
    writeFileSync(join(tmp, 'bots.json'), readFileSync(new URL('bots.json', src)));
    const out = join(tmp, 'out');
    const r = spawnSync(process.execPath, [fileURLToPath(new URL('./rejudge.mjs', import.meta.url)), '--combine', join(tmp, 'bots.json'), out, tmp], { encoding: 'utf8', timeout: 60000 });
    const md = existsSync(join(out, 'COMBINED.md')) ? readFileSync(join(out, 'COMBINED.md'), 'utf8') : '';
    check('combine: the command judges the runs together, writes COMBINED.md, and exits through exitCodeFor (round 2 is "not met": 1)', r.status === 1 && /# Calibration results: combined/.test(md) && /b0400 v b0200: 40 games from/.test(md) && existsSync(join(out, 'combined-summary.json')), 'exit ' + r.status);
    const none = spawnSync(process.execPath, [fileURLToPath(new URL('./rejudge.mjs', import.meta.url)), '--combine', join(tmp, 'bots.json'), out], { encoding: 'utf8', timeout: 60000 });
    check('combine: a missing run folder is a usage error (exit 3)', none.status === 3);
    // An existing COMBINED.md is not overwritten unless --overwrite is given.
    const rejudge = (...a) => spawnSync(process.execPath, [fileURLToPath(new URL('./rejudge.mjs', import.meta.url)), '--combine', ...a], { encoding: 'utf8', timeout: 60000 });
    const stamp1 = readFileSync(join(out, 'COMBINED.md'), 'utf8');
    writeFileSync(join(out, 'COMBINED.md'), 'old combined text\n');
    const again = rejudge(join(tmp, 'bots.json'), out, tmp);
    check('combine: an existing COMBINED.md is refused (exit 3) and left as it was', again.status === 3 && /already exists/.test(again.stderr) && readFileSync(join(out, 'COMBINED.md'), 'utf8') === 'old combined text\n');
    const forced = rejudge('--overwrite', join(tmp, 'bots.json'), out, tmp);
    check('combine: --overwrite replaces it', forced.status === 1 && /^# Calibration results: combined/.test(readFileSync(join(out, 'COMBINED.md'), 'utf8')) && stamp1.length > 100, 'exit ' + forced.status);
    // Runs of different sittings, and runs judged with different mark sets, are refused (exit 3) and nothing is written.
    const runDirs = [join(tmp, 'ra'), join(tmp, 'rb')];
    const srcMeta = JSON.parse(readFileSync(new URL('meta.json', src), 'utf8'));
    const mkRun = (dir, over) => {
      mkdirSync(dir);
      writeFileSync(join(dir, 'games.jsonl'), readFileSync(new URL('games.jsonl', src)));
      writeFileSync(join(dir, 'bots.json'), readFileSync(new URL('bots.json', src)));
      writeFileSync(join(dir, 'meta.json'), JSON.stringify({ ...srcMeta, ...over }));
    };
    const out2 = join(tmp, 'out2');
    try {
      mkRun(runDirs[0], { sitting: 1, markSet: 't05' });
      mkRun(runDirs[1], { sitting: 2, markSet: 't05' });
      const diffSitting = rejudge(join(tmp, 'bots.json'), out2, ...runDirs);
      check('combine: runs from different sittings are refused (exit 3), and nothing is written', diffSitting.status === 3 && /different sittings/.test(diffSitting.stderr) && !existsSync(join(out2, 'COMBINED.md')), diffSitting.stderr.slice(0, 120));
      writeFileSync(join(runDirs[1], 'meta.json'), JSON.stringify({ ...srcMeta, sitting: 1, markSet: 't04' }));
      const diffSet = rejudge(join(tmp, 'bots.json'), out2, ...runDirs);
      check('combine: runs judged with different mark sets are refused (exit 3), and nothing is written', diffSet.status === 3 && /different mark sets/.test(diffSet.stderr) && !existsSync(join(out2, 'COMBINED.md')), diffSet.stderr.slice(0, 120));
      writeFileSync(join(runDirs[1], 'meta.json'), JSON.stringify({ ...srcMeta, markSet: 't05' }));
      const noSitting = rejudge(join(tmp, 'bots.json'), out2, ...runDirs);
      check('combine: a run with no recorded sitting cannot be pooled with another (exit 3)', noSitting.status === 3 && /do not record their sitting/.test(noSitting.stderr));
      writeFileSync(join(runDirs[1], 'meta.json'), JSON.stringify({ ...srcMeta, sitting: 1, markSet: 't05' }));
      const sameSitting = rejudge(join(tmp, 'bots.json'), out2, ...runDirs);
      check('combine: runs of one sitting and one mark set are pooled (the marks come from the set the runs share)', sameSitting.status !== 3 && existsSync(join(out2, 'COMBINED.md')) && /Marks \(T05\)/.test(readFileSync(join(out2, 'COMBINED.md'), 'utf8')), 'exit ' + sameSitting.status + ' ' + sameSitting.stderr.slice(0, 120));
    } finally {
      for (const d of [...runDirs, out2]) { if (existsSync(d)) { for (const f of readdirSync(d)) { try { unlinkSync(join(d, f)); } catch (_) { /* leave it */ } } try { rmdirSync(d); } catch (_) { /* leave it */ } } }
    }
    for (const d of [out]) for (const f of readdirSync(d)) unlinkSync(join(d, f));
    rmdirSync(out);
  } finally {
    for (const f of readdirSync(tmp)) { try { unlinkSync(join(tmp, f)); } catch (_) { /* leave it */ } }
    try { rmdirSync(tmp); } catch (_) { /* leave it */ }
  }
}

// ---- 6c. The tactic positions by-product ----
{
  const doc = JSON.parse(readFileSync(new URL('../calibration/start-positions.json', import.meta.url), 'utf8'));
  const pos = doc.positions[0];
  const c = new Chess(pos.fen);
  const moves = [];
  const mv = [];
  const tags = ['missedFork', 'hang', '', 'positionalNote', 'missedFork'];
  for (let i = 0; i < tags.length; i++) {
    const m = c.moves({ verbose: true })[0];
    moves.push(m.from + m.to + (m.promotion || ''));
    mv.push({ p: i, b: 'b0800', s: m.san, l: 120 + i, t: tags[i] });
    c.move(m);
  }
  const run = { name: 'r', games: [{ id: 'g1', pos: pos.id, moves, mv }, { id: 'g2', pos: pos.id, moves, mv }, { id: 'g3', pos: 'no-such-position', moves, mv }] };
  const list = tacticPositions([run], doc);
  const fenBefore = (n) => { const x = new Chess(pos.fen); for (let i = 0; i < n; i++) { const k = x.moves({ verbose: true })[0]; x.move(k); } return x.fen(); };
  check('tactic positions: only tactic tags are kept, each position once per tag, the fen is the one BEFORE the move, an unknown start is skipped', list.length === 3 && list.filter((x) => x.tag === 'missedFork').length === 2 && list.some((x) => x.tag === 'hang' && x.fen === fenBefore(1) && x.game === 'g1') && !list.some((x) => x.tag === '' || x.tag === 'positionalNote'), JSON.stringify(list.map((x) => x.tag)));
  check('tactic positions: each tag keeps at most the limit, and the lines are JSON', tacticPositions([run], doc, 1).filter((x) => x.tag === 'missedFork').length === 1 && toJsonl(list).split('\n').filter(Boolean).every((l) => JSON.parse(l).fen) && toJsonl([]) === '');
}

// ---- 6d. tag-positions.mjs: the run's own positions file, and the size limit ----
{
  const posPath = fileURLToPath(new URL('../calibration/start-positions.json', import.meta.url));
  const posText = readFileSync(posPath, 'utf8');
  const sha256 = (t) => createHash('sha256').update(t).digest('hex');
  const doc = JSON.parse(posText);
  const pos = doc.positions[0];
  const c = new Chess(pos.fen);
  const moves = [];
  const mv = [];
  for (const t of ['missedFork', 'hang']) {
    const m = c.moves({ verbose: true })[0];
    moves.push(m.from + m.to + (m.promotion || ''));
    mv.push({ p: mv.length, b: 'b0800', s: m.san, l: 150, t });
    c.move(m);
  }
  const tmp = mkdtempSync(join(tmpdir(), 'calib-tagpos-'));
  const runDir = join(tmp, 'run');
  const customPath = join(tmp, 'custom-positions.json');
  const outFile = join(tmp, 'out.jsonl');
  const tool = fileURLToPath(new URL('./tag-positions.mjs', import.meta.url));
  const run = (...a) => spawnSync(process.execPath, [tool, ...a], { encoding: 'utf8', timeout: 60000 });
  const setMeta = (hash) => writeFileSync(join(runDir, 'meta.json'), JSON.stringify({ positionsHash: hash }));
  try {
    mkdirSync(runDir);
    writeFileSync(join(runDir, 'games.jsonl'), JSON.stringify({ id: 'g1', pos: pos.id, moves, mv }) + '\n');
    setMeta(sha256(posText));
    const ok = run(outFile, runDir);
    check('tag-positions: a run that played from the repo\'s positions file is read and written (exit 0, 2 tagged positions)', ok.status === 0 && existsSync(outFile) && readFileSync(outFile, 'utf8').split('\n').filter(Boolean).length === 2, ok.stderr.slice(0, 120));
    unlinkSync(outFile);
    setMeta('0'.repeat(64));
    const wrong = run(outFile, runDir);
    check('tag-positions: a run whose positionsHash is not the positions file\'s is refused (exit 3), and nothing is written', wrong.status === 3 && /positionsHash differs/.test(wrong.stderr) && !existsSync(outFile) && positionsMismatches([runDir], posText).join() === 'run', wrong.stderr.slice(0, 160));
    writeFileSync(customPath, posText + ' ');
    setMeta(sha256(posText + ' '));
    const custom = run('--positions', customPath, outFile, runDir);
    const fallback = run(outFile, runDir);
    check('tag-positions: --positions names the run\'s own file (the hash then matches); without it the repo file is refused', custom.status === 0 && existsSync(outFile) && fallback.status === 3 && positionsMismatches([runDir], posText + ' ').length === 0, custom.stderr.slice(0, 120));
    unlinkSync(outFile);
    const small = run('--positions', customPath, '--max-bytes', '10', outFile, runDir);
    check('tag-positions: a file over the size limit is refused (exit 3, "too big"), and nothing is written', small.status === 3 && /too big/.test(small.stderr) && !existsSync(outFile), small.stderr.slice(0, 120));
    let threw = false;
    try { checkSize('x'.repeat(MAX_BYTES + 1)); } catch (e) { threw = /too big: 1000001 bytes \(limit 1000000\)/.test(e.message); }
    check('tag-positions: checkSize refuses 1 MB plus 1 byte and accepts exactly 1 MB', threw && checkSize('x'.repeat(MAX_BYTES)) === MAX_BYTES);
  } finally {
    for (const f of [outFile, customPath, join(runDir, 'games.jsonl'), join(runDir, 'meta.json')]) { try { unlinkSync(f); } catch (_) { /* leave it */ } }
    try { rmdirSync(runDir); } catch (_) { /* leave it */ }
    try { rmdirSync(tmp); } catch (_) { /* leave it */ }
  }
}

// ---- 6e. positions-by-tag.mjs: found, missed and allowed tactics, deduped by FEN, capped per tag ----
{
  const posPath = fileURLToPath(new URL('../calibration/start-positions.json', import.meta.url));
  const posText = readFileSync(posPath, 'utf8');
  const doc = JSON.parse(posText);
  const pos = doc.positions[0];
  // Five plies of a made-up game (the first legal move each time), tagged: found, missed, allowed then found by the reply, an ignored tag, an untagged move.
  const c = new Chess(pos.fen);
  const fens = [c.fen()];
  const moves = [];
  const sans = [];
  for (let i = 0; i < 5; i++) { const m = c.moves({ verbose: true })[0]; moves.push(m.from + m.to + (m.promotion || '')); sans.push(m.san); c.move(m); fens.push(c.fen()); }
  const tags = ['win-fork', 'missedPin', 'fork', 'win-fork', 'hang'];
  const mv = tags.map((t, i) => ({ p: i, b: 'b0800', s: sans[i], l: 100, t }));
  const game = (id, p) => ({ id, pos: p, moves, mv });
  const run = { name: 'r1', games: [game('g1', pos.id), game('g2', pos.id), game('g3', 'no-such-position')] };
  const list = positionsByTag([run], doc);
  const at = (fen) => list.find((x) => x.fen === fen);
  check('positions by tag: a found tactic is the position BEFORE the move, with the side to move, the tag and the winning move', at(fens[0]) && at(fens[0]).tags.join() === 'win-fork' && at(fens[0]).move === moves[0] && at(fens[0]).san === sans[0] && at(fens[0]).side === fens[0].split(' ')[1] && at(fens[0]).run === 'r1' && at(fens[0]).game === 'g1');
  check('positions by tag: a missed tactic is the position BEFORE the move and has no winning move', at(fens[1]) && at(fens[1]).tags.join() === 'missedPin' && at(fens[1]).move === null && at(fens[1]).san === null);
  check('positions by tag: an allowed tactic is the position AFTER the move (opponent to move), tagged allowed-, with the opponent\'s tagged reply as the winning move (the reply\'s own find is the same FEN, so one line with both tags)',at(fens[3]) && at(fens[3]).tags.join() === 'allowed-fork,win-fork' && at(fens[3]).move === moves[3] && at(fens[3]).san === sans[3] && at(fens[3]).side === fens[3].split(' ')[1]);
  check('positions by tag: a tag that is not one of the lesson tactics (hang) is left out, the unknown start is skipped, and every FEN appears once (two identical games, 3 positions)', list.length === 3 && !list.some((x) => x.tags.includes('hang')) && new Set(list.map((x) => x.fen)).size === list.length);
  // The same FEN reached with a second tag keeps one line with both tags, and a later found move fills in a missing one.
  const mv2 = tags.map((t, i) => ({ p: i, b: 'b0800', s: sans[i], l: 100, t: i === 0 ? 'missedFork' : t }));
  const merged = positionsByTag([{ name: 'r1', games: [game('g1', pos.id)] }, { name: 'r2', games: [{ id: 'g9', pos: pos.id, moves, mv: mv2 }] }], doc);
  check('positions by tag: the same FEN found again adds its tag to the one line, and a missing winning move is filled in by the later find', merged.filter((x) => x.fen === fens[0]).length === 1 && merged.find((x) => x.fen === fens[0]).tags.join() === 'win-fork,missedFork' && merged.find((x) => x.fen === fens[0]).move === moves[0] && merged.find((x) => x.fen === fens[0]).run === 'r1');
  // The per-tag cap: three games from different start positions, all tagged win-fork at ply 0; a cap of 2 keeps 2.
  const caps = doc.positions.slice(0, 3).map((p, i) => { const k = new Chess(p.fen); const m = k.moves({ verbose: true })[0]; return { id: 'c' + i, pos: p.id, moves: [m.from + m.to + (m.promotion || '')], mv: [{ p: 0, b: 'b0800', s: m.san, l: 0, t: 'win-fork' }] }; });
  check('positions by tag: each tag keeps at most the per-tag limit (cap 2 of 3 gives 2), and the lines are JSON', positionsByTag([{ name: 'r', games: caps }], doc, 2).length === 2 && positionsByTag([{ name: 'r', games: caps }], doc).length === 3 && pbtJsonl(list).split('\n').filter(Boolean).every((l) => JSON.parse(l).fen) && pbtJsonl([]) === '');
  check('positions by tag: the output is deterministic (the same input twice gives the same text, sorted by first tag then FEN)', pbtJsonl(positionsByTag([run], doc)) === pbtJsonl(positionsByTag([run], doc)) && list.every((x, i) => i === 0 || list[i - 1].tags[0] <= x.tags[0]));
  // The command line: a written file, a refusal of a run from another positions file, a refusal over the size limit.
  const sha256 = (t) => createHash('sha256').update(t).digest('hex');
  const tmp = mkdtempSync(join(tmpdir(), 'calib-pbt-'));
  const runDir = join(tmp, 'run');
  const outFile = join(tmp, 'out.jsonl');
  const tool = fileURLToPath(new URL('./positions-by-tag.mjs', import.meta.url));
  const runTool = (...a) => spawnSync(process.execPath, [tool, ...a], { encoding: 'utf8', timeout: 60000 });
  try {
    mkdirSync(runDir);
    writeFileSync(join(runDir, 'games.jsonl'), JSON.stringify(game('g1', pos.id)) + '\n');
    writeFileSync(join(runDir, 'meta.json'), JSON.stringify({ positionsHash: sha256(posText) }));
    const ok = runTool(outFile, runDir);
    check('positions by tag: the command writes the file (exit 0, 3 lines, the same text as the function)', ok.status === 0 && existsSync(outFile) && readFileSync(outFile, 'utf8') === pbtJsonl(positionsByTag([{ name: 'run', games: [game('g1', pos.id)] }], doc)) && readFileSync(outFile, 'utf8').split('\n').filter(Boolean).length === 3, ok.stderr.slice(0, 120));
    unlinkSync(outFile);
    const small = runTool('--max-bytes', '10', outFile, runDir);
    check('positions by tag: a file over the size limit is refused (exit 3, "too big"), and nothing is written', small.status === 3 && /too big/.test(small.stderr) && !existsSync(outFile), small.stderr.slice(0, 120));
    writeFileSync(join(runDir, 'meta.json'), JSON.stringify({ positionsHash: '0'.repeat(64) }));
    const wrong = runTool(outFile, runDir);
    check('positions by tag: a run from another positions file is refused (exit 3), and nothing is written', wrong.status === 3 && /positionsHash differs/.test(wrong.stderr) && !existsSync(outFile), wrong.stderr.slice(0, 120));
    const usage = runTool(outFile);
    check('positions by tag: no run folder is a usage error (exit 3)', usage.status === 3 && /usage/.test(usage.stderr));
  } finally {
    for (const f of [outFile, join(runDir, 'games.jsonl'), join(runDir, 'meta.json')]) { try { unlinkSync(f); } catch (_) { /* leave it */ } }
    try { rmdirSync(runDir); } catch (_) { /* leave it */ }
    try { rmdirSync(tmp); } catch (_) { /* leave it */ }
  }
}

clearTimeout(watchdog);
console.log('calibrate tests '+ ((Date.now() - started) / 1000).toFixed(1) + ' s');
console.log(failures ? failures + ' FAILED' : 'calibrate tests passed');
process.exit(failures ? 1 : 0);
