// Tests the calibration script (scripts/calibrate.mjs) and its start positions.
//   1. the 25 start positions are 6 to 8 moves deep, replay legally with chess.js, and are unique
//   2. the helpers: mate in 1, the settled gain, the hang mark (needs 300 gained and a 200 drop)
//   3. the marks: each one passes and fails on made-up summaries, and "not judged" when too few games
//   4. the options: a 4th round, a resume without a name, an unknown option are refused
//   5. a 2-game smoke run (a short ply cap): results written after every game, a brake stops it,
//      --resume continues, the STOP file and --max-minutes stop before the first game, a run is never overwritten
// The marks themselves are checked by the full run (npm run calibrate), saved under calibration/results/.
import { readFileSync, existsSync, mkdtempSync, unlinkSync, rmdirSync, writeFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Chess } from '../site/vendor/chess.js';
import { mateInOneAvailable, settledGain, hangsPieceMark, evaluateMarks, summarize, parseArgs, runCalibration, MARKS } from './calibrate.mjs';

const started = Date.now();
let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' (' + detail + ')' : ''));
  if (!ok) failures++;
}
const watchdog = setTimeout(() => { console.log('FAIL calibrate smoke run exceeded 120 s (hang)'); process.exit(1); }, 120000);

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
  const none = summarize([]);
  check('summarize of no games is empty, not an error', none.games === 0 && none.pairs.length === 0 && evaluateMarks(none).status === 'unknown');
}

// ---- 4. Options ----
{
  const bad = (a) => { try { parseArgs(a); return false; } catch (_) { return true; } };
  check('a 4th tuning round is refused; rounds 1 to 3 are fine', bad(['--round', '4']) && bad(['--round', '0']) && !bad(['--round', '3']));
  check('--resume without --name, an unknown option and a bad pair are refused', bad(['--resume']) && bad(['--nonsense']) && bad(['--pairs', '400-200']));
  const d = parseArgs([]);
  check('defaults: 240 minutes, ply cap 300, the T04 pairs', d.maxMinutes === 240 && d.plyCap === 300 && d.pairs[0] === '400:200');
}

// ---- 5. Smoke run: 2 games with a short ply cap ----
{
  const tmp = mkdtempSync(join(tmpdir(), 'calib-smoke-'));
  const lastRun = join(tmp, 'last-run.txt');
  const stopFile = join(tmp, 'STOP');
  const base = (extra) => parseArgs(['--pairs', '400:200', '--ply-cap', '40', '--results-dir', tmp, '--last-run', lastRun, '--stop-file', stopFile, ...extra]);
  const quiet = () => {};
  const made = new Set();
  try {
    const a = await runCalibration(base(['--name', 'smoke', '--max-games', '1']), quiet);
    check('smoke: --max-games 1 plays 1 game and stops with exit 2', a.games.length === 1 && a.exit === 2 && /stopped \(max-games 1\)/.test(a.state), a.state);
    check('smoke: the results were written after that game', existsSync(join(tmp, 'smoke', 'games.jsonl')) && existsSync(join(tmp, 'smoke', 'RESULTS.md')) && existsSync(join(tmp, 'smoke', 'results.csv')) && existsSync(join(tmp, 'smoke', 'summary.json')));
    check('smoke: last-run.txt carries the status line', /stopped \(max-games 1\)/.test(readFileSync(lastRun, 'utf8')));
    const b = await runCalibration(base(['--name', 'smoke', '--resume', '--max-games', '1']), quiet);
    const lines = readFileSync(join(tmp, 'smoke', 'games.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
    check('smoke: --resume plays the next game, 2 games in all, none twice', b.games.length === 2 && lines.length === 2 && new Set(lines.map((x) => x.id)).size === 2 && lines[0].hiColor !== lines[1].hiColor);
    const md = readFileSync(join(tmp, 'smoke', 'RESULTS.md'), 'utf8');
    check('smoke: the table shows the marks, the pair, cap draws apart, label rates and the engine count', /## Marks/.test(md) && /400 v 200|b0400 v b0200/.test(md) && /Cap draws/.test(md) && /Label rates/.test(md) && /at most once: 2|Engines open at most at once: 2/.test(md));
    const s = b.summary;
    check('smoke: every game is a win, draw, cap draw or loss, and capped searches are 0', s.pairs.length === 1 && s.pairs[0].hiWins + s.pairs[0].draws + s.pairs[0].capDraws + s.pairs[0].hiLosses === 2 && s.cappedSearches === 0, JSON.stringify({ w: s.pairs[0].hiWins, d: s.pairs[0].draws, c: s.pairs[0].capDraws, l: s.pairs[0].hiLosses }));
    check('smoke: a 40-ply cap makes cap draws, counted apart from real draws', lines.every((x) => x.capDraw === (x.reason === 'ply cap')) && s.pairs[0].capDraws >= 1);
    const g = lines[0];
    check('smoke: every bot move is labeled (loss, hang mark, grade, mate-in-1 field)', g.mv.length === g.plies && g.mv.every((r) => typeof r.l === 'number' && (r.h === 0 || r.h === 1) && typeof r.g === 'string' && [0, 1, 2].includes(r.m)));
    check('smoke: the engine count never went above 2', /Engines open at most at once: [12] /.test(md));
    let refused = false;
    try { await runCalibration(base(['--name', 'smoke']), quiet); } catch (_) { refused = true; }
    check('smoke: a finished or stopped run is never overwritten without --resume', refused);
    writeFileSync(stopFile, 'stop\n');
    const c = await runCalibration(base(['--name', 'stopped']), quiet);
    check('smoke: a STOP file stops it before the first game (exit 2)', c.games.length === 0 && c.exit === 2 && /STOP file/.test(c.state), c.state);
    unlinkSync(stopFile);
    const d = await runCalibration(base(['--name', 'late', '--max-minutes', '0.0000001']), quiet);
    check('smoke: --max-minutes stops before the first game when the time is used', d.games.length === 0 && d.exit === 2 && /max-minutes/.test(d.state), d.state);
    for (const n of ['smoke', 'stopped', 'late']) made.add(n);
  } finally {
    // Tidy the temporary files one by one (no recursive delete).
    for (const n of made) {
      const dir = join(tmp, n);
      try { for (const f of readdirSync(dir)) unlinkSync(join(dir, f)); rmdirSync(dir); } catch (_) { /* leave it */ }
    }
    for (const f of [lastRun, stopFile]) { try { unlinkSync(f); } catch (_) { /* not there */ } }
    try { rmdirSync(tmp); } catch (_) { /* leave it */ }
  }
}

clearTimeout(watchdog);
console.log('calibrate tests ' + ((Date.now() - started) / 1000).toFixed(1) + ' s');
console.log(failures ? failures + ' FAILED' : 'calibrate tests passed');
process.exit(failures ? 1 : 0);
