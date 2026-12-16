// Calibration: plays bot pairs over the start positions with both colors, labels every bot
// move with the coach's own finders (site/js/coach/why.js, fixed depth 12), and writes a results
// table after every game. Used by T04 (the 400 bot's marks), T05 (the 100 to 1300 marks) and later T30.
//
//   node scripts/calibrate.mjs [options]
//     --pairs 400:200,200:100,300:200   strong:weak ratings, default the T04 set. A pair may end in @N (1600:1400@5) to play only
//                                       the first N start positions (2 x N games), for spot checks. A pair given twice is refused
//     --held-pairs 400:200,800:600      the same pairs played again from the 5 held-out positions (kept apart from the 20-position
//                                       games; reported, never part of a mark), scheduled after every --pairs game
//     --marks t04|t05                   which marks judge the run (default t04: the 400 bot; t05: 300 to 1300, the join, the spot checks)
//     --name NAME                       results folder calibration/results/NAME (default run-<time>); never overwritten
//     --round N                         REQUIRED. The tuning round, 1 to 3. calibration/sitting.json remembers the rounds and the
//                                       minutes of the sitting; a 4th round is refused (--new-sitting starts a new record)
//     --max-minutes N                   stop between games when the sitting has used N minutes, counting resumes (default 240)
//     --max-games N                     stop after N games in this run (default no limit)
//     --ply-cap N                       a game past N plies is a cap draw (default 300)
//     --seed TEXT                       base seed for the game seeds (default t04)
//     --held-out                        play from the 5 held-out positions instead of the 20; every game of the run is a held-out game
//                                       (marked `held`, reported, never counted in a mark)
//     --resume                          continue the run called NAME; refused if bots.json, the positions, bots.js, why.js,
//                                       match.mjs, calibrate.mjs, rng.js, engine.js, uci.js, node-engine.mjs, vendor/chess.js,
//                                       the Stockfish build files or the pairs changed since it began, or if --marks, --seed,
//                                       --ply-cap, --held-out or --round differ (meta.json also records the sitting and the
//                                       source commit: git rev-parse HEAD in the repo, else FROZEN-FROM.txt in the copy's root;
//                                       a run whose source commit is unknown is refused)
//     --new-sitting                     start a new sitting record (round 1 only); the old record is kept beside it as sitting-<n>.json,
//                                       written only after the new round has been checked
//     --bots FILE  --positions FILE     other data files (default site/data/bots.json, calibration/start-positions.json)
//     --stop-file FILE  --last-run FILE other places for the STOP file and the status line
//
// Brakes (PLAN 2.8): --max-minutes, --max-games, at most 2 engines (one plays, one labels),
// at most 3 rounds, a calibration/STOP file checked between games, Ctrl+C finishes the
// game in progress and stops (a second Ctrl+C exits at once with code 130), results are written
// after every game, --resume continues, and a status line goes to calibration/last-run.txt
// (git-ignored). The roster used is saved in the run folder as bots.json. The hang mark is the
// coach's own `hang` tag on the bot's move.
//
// Exit code: 0 every mark is met, 1 at least one mark is not
// met, 2 stopped before every game was played, 3 an error or an engine search that the safety cap
// cut short, 4 every game was played and no mark failed, but at least one mark could not be
// judged (too few chances), 130 a second Ctrl+C. Not met wins over not judged.
import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { Chess } from '../site/vendor/chess.js';
import { parseBots } from '../site/js/core/bots.js';
import { explainMove } from '../site/js/coach/why.js';
import { openEngine, playGame } from './lib/match.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
export const LABEL_DEPTH = 12;
export const LOSS_CLAMP = 1000; // a loss is counted at most this many centipawns in the averages (a missed mate is not 100000)
// The OLD line-based hang reading, kept only to report beside the coach's tag (the mark no longer uses it):
export const HANG_GAIN = 3; // the opponent's best line starts with a capture that wins 300 or more
export const HANG_DROP = 200; // and the bot's evaluation drops by 200 or more (else it is a holding sacrifice)
export const MARKS = { score: 0.6, hangGames: 34, games: 40, mateMiss: 0.5, minMateChances: 10 };

// ---- helpers (exported so the tests can check them) ----

// Does the side to move have a checkmate in one?
export function mateInOneAvailable(fen) {
  const c = new Chess(fen);
  return c.moves().some((m) => m.endsWith('#'));
}

const MAT = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
// What the side to move in `fen` nets over the engine line `pv` (up to 7 plies, read at the
// last quiet moment, as the coach counts it): captures and promotions, in points.
export function settledGain(fen, pv, horizon = 7) {
  const c = new Chess(fen);
  const side = c.turn();
  const moves = [];
  for (const u of (pv || []).slice(0, 14)) {
    try { moves.push(c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })); } catch (_) { break; }
  }
  const end = Math.min(moves.length, horizon);
  if (!end) return 0;
  const gain = (m) => (m.captured ? MAT[m.captured] : 0) + (m.promotion ? MAT[m.promotion] - 1 : 0);
  const diff = [0];
  for (let k = 0; k < end; k++) diff.push(diff[k] + (moves[k].color === side ? 1 : -1) * gain(moves[k]));
  for (let k = end; k > 0; k--) {
    const next = moves[k];
    if (!next || (!next.captured && !next.promotion)) return diff[k];
  }
  return diff[end];
}

// The old line-based reading of "hangs a piece" (reported only): after the bot's move the opponent's best line (depth 12) starts
// with a capture that nets 3 or more, and the bot's evaluation fell by 200 or more (a
// sacrifice that holds does not count). `fenAfter` is the position after the bot's move,
// `postLine` the engine's best line there ({ pv }), `loss` the bot's evaluation drop.
export function hangsPieceMark(fenAfter, postLine, loss) {
  if (!postLine || !postLine.pv || !postLine.pv.length || !(loss >= HANG_DROP)) return false;
  const c = new Chess(fenAfter);
  let first;
  try { first = c.move({ from: postLine.pv[0].slice(0, 2), to: postLine.pv[0].slice(2, 4), promotion: postLine.pv[0][4] }); } catch (_) { return false; }
  if (!first.captured) return false;
  return settledGain(fenAfter, postLine.pv) >= HANG_GAIN;
}

let liveEngines = 0;
let maxLiveEngines = 0;
export function startEngine() {
  if (liveEngines >= 2) throw new Error('more than 2 engines open'); // checked before one is opened
  const rig = openEngine();
  liveEngines++;
  maxLiveEngines = Math.max(maxLiveEngines, liveEngines);
  let closed = false;
  return { engine: rig.engine, close() { if (!closed) { closed = true; liveEngines--; rig.close(); } } };
}

// Labels every bot move of a finished game. Returns one record per ply.
// { p ply, c color, b bot id, u uci, s san, l loss (cp, clamped at LOSS_CLAMP), lu loss unclamped,
//   h the OLD line-based hang mark (reported only), t the coach's tag (the mark counts t === 'hang'),
//   g grade, m mate-in-1 (0 none, 1 missed, 2 played), k how (the picker's word) }
export async function labelGame(g, white, black, picks, labelEngine) {
  const out = [];
  for (let i = 0; i < g.moves.length; i++) {
    const fen = g.fens[i];
    const c = new Chess(fen);
    const color = c.turn();
    const bot = color === 'w' ? white : black;
    const uci = g.moves[i];
    const legal = c.moves({ verbose: true });
    const mv = legal.find((x) => x.from + x.to + (x.promotion || '') === uci);
    const after = new Chess(fen);
    after.move({ from: mv.from, to: mv.to, promotion: mv.promotion });
    const fenAfter = after.fen();
    const hadMate = legal.some((x) => x.san.endsWith('#'));
    const rec = { p: i, c: color, b: bot.id, u: uci, s: mv.san, l: 0, lu: 0, h: 0, t: '', g: 'best', m: hadMate ? (mv.san.endsWith('#') ? 2 : 1) : 0, k: picks[i] || '' };
    if (legal.length > 1) {
      const pre = await labelEngine.search(fen, { depth: LABEL_DEPTH, multipv: 1 });
      if (pre.capped) throw new Error('a label search was cut short');
      let post = null;
      if (!after.isGameOver()) {
        post = await labelEngine.search(fenAfter, { depth: LABEL_DEPTH, multipv: 1 });
        if (post.capped) throw new Error('a label search was cut short');
      }
      const ex = explainMove({ fen, move: uci, pre: pre.lines, post: post && post.lines[0] ? post.lines[0] : null });
      rec.l = Math.min(LOSS_CLAMP, ex.loss);
      rec.lu = ex.loss; // unclamped, reported beside the clamped average
      rec.g = ex.grade;
      rec.t = ex.tag || '';
      rec.h = post && post.lines[0] && hangsPieceMark(fenAfter, post.lines[0], ex.loss) ? 1 : 0;
    }
    out.push(rec);
  }
  return out;
}

// ---- summary and marks ----

// Coach tags reported beside the hang mark. Only `hang` counts toward the mark (ruled 12/11).
export const REPORT_TAGS = ['threat', 'trade', 'exchange'];

const blankSide = () => ({ hangGames: 0, lineHangGames: 0, threatGames: 0, tradeGames: 0, exchangeGames: 0, fsGames: 0, pdGames: 0, moves: 0, lossSum: 0, lossRawSum: 0 });
const blankBot = (id) => ({ id, games: 0, moves: 0, lossSum: 0, lossRawSum: 0, mate1Chances: 0, mate1Missed: 0, hangMoves: 0, hangGames: 0, lineHangGames: 0, threatGames: 0, tradeGames: 0, exchangeGames: 0, fsGames: 0, fsMissed: 0, fsFound: 0, pdGames: 0, tags: {}, tagGames: {}, mistakes: {}, points: 0 });

// A fork or skewer "chance" is one bot move the coach tagged for it: missed (missedFork, missedSkewer) or found
// (win-fork, win-skewer). The owner's ruling of 12/12/2026: the fork or skewer mark counts these, pooled over 800 to 1100.
export const FORK_SKEWER_MISSED = ['missedFork', 'missedSkewer'];
export const FORK_SKEWER_FOUND = ['win-fork', 'win-skewer'];

// Held-out games (g.held) are kept in their own pair and are never added to a bot's totals: every per-bot figure
// (games, moves, loss, mate chances, tag games) reads the 20 start positions only (T05 code review, round 1, Must 1).
// `positionCounts` ({ main, held }) is the number of positions in the positions file; it is carried to the results line only.
export function summarize(games, positionCounts) {
  const pairs = new Map();
  const bots = new Map();
  const bot = (id) => {
    if (!bots.has(id)) bots.set(id, blankBot(id));
    return bots.get(id);
  };
  const played = { main: new Set(), held: new Set() };
  let capped = 0;
  for (const g of games) {
    if (g.pos) played[g.held ? 'held' : 'main'].add(g.pos);
    capped += g.cappedSearches || 0;
    const key = g.hi + ' v ' + g.lo + (g.held ? ' (held out)' : '');
    if (!pairs.has(key)) pairs.set(key, { key, hi: g.hi, lo: g.lo, held: !!g.held, games: 0, hiPoints: 0, hiWins: 0, draws: 0, capDraws: 0, hiLosses: 0, plies: 0, side: { hi: blankSide(), lo: blankSide() } });
    const p = pairs.get(key);
    p.games++;
    p.plies += g.plies;
    const pt = g.hiPoints;
    p.hiPoints += pt;
    if (pt === 1) p.hiWins++; else if (pt === 0) p.hiLosses++; else if (g.capDraw) p.capDraws++; else p.draws++;
    for (const id of [g.hi, g.lo]) {
      const b = g.held ? blankBot(id) : bot(id); // a held-out game feeds a throwaway total, so the bot's own figures stay clean
      const s = p.side[id === g.hi ? 'hi' : 'lo'];
      b.games++;
      b.points += id === g.hi ? pt : 1 - pt;
      const mine = g.mv.filter((r) => r.b === id);
      const seenTags = new Set();
      let line = false;
      for (const r of mine) {
        b.moves++;
        b.lossSum += r.l;
        b.lossRawSum += r.lu === undefined ? r.l : r.lu;
        s.moves++;
        s.lossSum += r.l;
        s.lossRawSum += r.lu === undefined ? r.l : r.lu;
        if (r.m) { b.mate1Chances++; if (r.m === 1) b.mate1Missed++; }
        if (r.h) { b.hangMoves++; line = true; }
        if (r.t) { b.tags[r.t] = (b.tags[r.t] || 0) + 1; seenTags.add(r.t); }
        if (FORK_SKEWER_MISSED.includes(r.t)) b.fsMissed++; else if (FORK_SKEWER_FOUND.includes(r.t)) b.fsFound++;
        if (r.k === 'mistake' || (r.k && r.k.startsWith('mistake:'))) b.mistakes[r.k] = (b.mistakes[r.k] || 0) + 1;
      }
      for (const t of seenTags) b.tagGames[t] = (b.tagGames[t] || 0) + 1;
      const add = (field, on) => { if (on) { b[field]++; s[field]++; } };
      add('hangGames', seenTags.has('hang'));
      add('lineHangGames', line);
      add('threatGames', seenTags.has('threat'));
      add('tradeGames', seenTags.has('trade'));
      add('exchangeGames', seenTags.has('exchange'));
      // T05: games with a missed fork or skewer, and games that walked into a pin or a discovered attack (the coach's tags).
      add('fsGames', seenTags.has('missedFork') || seenTags.has('missedSkewer'));
      add('pdGames', seenTags.has('pin') || seenTags.has('discovered'));
    }
  }
  const botList = [...bots.values()].sort((a, b) => a.id.localeCompare(b.id)).map((b) => ({ ...b, avgLoss: b.moves ? b.lossSum / b.moves : 0, avgLossUnclamped: b.moves ? b.lossRawSum / b.moves : 0, mate1MissRate: b.mate1Chances ? b.mate1Missed / b.mate1Chances : null, fsChances: b.fsMissed + b.fsFound }));
  const pairList = [...pairs.values()].map((p) => ({
    ...p,
    score: p.games ? p.hiPoints / p.games : 0,
    avgPlies: p.games ? p.plies / p.games : 0,
    hiHangGames: p.side.hi.hangGames, loHangGames: p.side.lo.hangGames,
    hiAvgLoss: p.side.hi.moves ? p.side.hi.lossSum / p.side.hi.moves : 0, loAvgLoss: p.side.lo.moves ? p.side.lo.lossSum / p.side.lo.moves : 0,
    hiAvgLossUnclamped: p.side.hi.moves ? p.side.hi.lossRawSum / p.side.hi.moves : 0, loAvgLossUnclamped: p.side.lo.moves ? p.side.lo.lossRawSum / p.side.lo.moves : 0,
  }));
  return { games: games.length, cappedSearches: capped, pairs: pairList, bots: botList, positionsPlayed: { main: played.main.size, held: played.held.size }, ...(positionCounts ? { positionsTotal: { main: positionCounts.main, held: positionCounts.held } } : {}) };
}

// The T04 marks. Each is { ok: true | false | null, text }; null means the run did not play enough to say.
// "Hangs a piece" is the coach's own `hang` tag (why.js at depth 12). The old line-based count and
// the threat, trade and exchange counts are shown in the text but do not count.
export function evaluateMarks(summary, set = 't04') {
  if (set === 't05') return evaluateT05(summary);
  if (set !== 't04') throw new Error('unknown mark set ' + set + ' (use t04 or t05)');
  const pair = summary.pairs.find((p) => p.hi === 'b0400' && p.lo === 'b0200' && !p.held);
  const full = !!pair && pair.games === MARKS.games;
  const marks = {};
  marks.score = full
    ? { ok: pair.score >= MARKS.score, text: '400 v 200 scores ' + (100 * pair.score).toFixed(1) + '% over ' + pair.games + ' games (needs ' + 100 * MARKS.score + '% or more)' }
    : { ok: null, text: '400 v 200: ' + (pair ? pair.games : 0) + ' of ' + MARKS.games + ' games played' };
  const hs = (pair && pair.side && pair.side.hi) || {};
  marks.hangs = full
    ? { ok: pair.hiHangGames >= MARKS.hangGames, text: 'the 400 bot hangs a piece (coach tag hang) in ' + pair.hiHangGames + ' of ' + pair.games + ' games (needs ' + MARKS.hangGames + ' or more). Reported, not counted: old line-based count ' + (hs.lineHangGames || 0) + ', threat ' + (hs.threatGames || 0) + ', trade ' + (hs.tradeGames || 0) + ', exchange ' + (hs.exchangeGames || 0) }
    : { ok: null, text: '400 v 200: ' + (pair ? pair.games : 0) + ' of ' + MARKS.games + ' games played' };
  addMateMarks(summary, marks);
  return { set: 't04', marks, status: statusOf(marks), reports: [] };
}

function addMateMarks(summary, marks) {
  for (const r of [100, 200, 300]) {
    const b = summary.bots.find((x) => x.id === 'b0' + r);
    const id = 'mate' + r;
    if (!b || b.mate1Chances < MARKS.minMateChances) marks[id] = { ok: null, text: 'the ' + r + ' bot had ' + (b ? b.mate1Chances : 0) + ' mate-in-1 chances (needs ' + MARKS.minMateChances + ' to judge)' };
    else marks[id] = { ok: b.mate1MissRate >= MARKS.mateMiss, text: 'the ' + r + ' bot misses a mate in 1 in ' + b.mate1Missed + ' of ' + b.mate1Chances + ' chances (' + (100 * b.mate1MissRate).toFixed(1) + '%, needs ' + 100 * MARKS.mateMiss + '% or more)' };
  }
}
const statusOf = (marks) => {
  const all = Object.values(marks);
  return all.every((m) => m.ok === true) ? 'met' : all.some((m) => m.ok === false) ? 'not met' : 'unknown';
};

// The T05 marks (PRD 6.2, PLAN T05), from the coach's tags. Pairs are "bot r v bot r-200" over the 20 start positions
// (40 games); the 5 held-out games and the spot checks are reported and never counted.
// forkSkewer (ruled 12/12/2026): the 800 to 1100 bots, pooled, miss a fork or skewer on at least 30% of their chances
// (a chance is a bot move the coach tagged missedFork, missedSkewer, win-fork or win-skewer); judged with at least 10 chances.
export const T05 = { score: 0.6, games: 40, hangGames: 34, forkSkewer: 0.3, forkSkewerMinChances: 10, pinDiscovered: 0.25, joinLow: 0.2, joinHigh: 0.5 };
export const SPOTS = [[1600, 1400], [2000, 1800], [2400, 2200], [2800, 2600]];
const bid = (r) => 'b' + String(r).padStart(4, '0');
const steps = (from, to) => Array.from({ length: (to - from) / 100 + 1 }, (_, i) => from + 100 * i);
// The pairs of the ladder: 200 v 100 (it feeds the 100 and 200 bots' totals), 300 v 100 up to 1300 v 1100, and the join,
// 1400 v 1300. A bot's own pairs are the ones it plays in.
const LADDER = [[200, 100], ...steps(300, 1300).map((r) => [r, r - 200]), [1400, 1300]];
export function evaluateT05(summary) {
  const find = (hi, lo, held = false) => summary.pairs.find((p) => p.hi === bid(hi) && p.lo === bid(lo) && !!p.held === held);
  const bot = (r) => summary.bots.find((b) => b.id === bid(r));
  const full = (p) => !!p && p.games === T05.games;
  const lack = (hi, lo) => hi + ' v ' + lo + ': ' + (find(hi, lo) ? find(hi, lo).games : 0) + ' of ' + T05.games + ' games played';
  // A per-bot figure is judged only when every pair the bot plays in has its full 40 games (T05 code review, Should 5).
  const ownPairs = (r) => LADDER.filter(([h, l]) => h === r || l === r);
  const ownFull = (r) => ownPairs(r).every(([h, l]) => full(find(h, l)));
  const ownLack = (rs) => rs.flatMap((r) => ownPairs(r).filter(([h, l]) => !full(find(h, l))).map(([h, l]) => lack(h, l))).filter((x, i, a) => a.indexOf(x) === i).join('; ');
  const marks = {};
  for (const r of steps(300, 1300)) {
    const p = find(r, r - 200);
    marks['score' + r] = full(p)
      ? { ok: p.score >= T05.score, text: r + ' v ' + (r - 200) + ' scores ' + (100 * p.score).toFixed(1) + '% over ' + p.games + ' games (needs ' + 100 * T05.score + '% or more)' }
      : { ok: null, text: lack(r, r - 200) };
  }
  // Average loss per move (clamped at LOSS_CLAMP; the unclamped figure is shown beside it) is REPORT ONLY (the owner's ruling of
  // 12/13/2026): it is not a mark, so it can never make the overall verdict "not met" or "not judged". It is built below, with the reports.
  const ladder = steps(100, 1300).map((r) => ({ r, b: bot(r) }));
  // The join: the 1300 bot's own score against the 1400 bot.
  const join = find(1400, 1300);
  if (full(join)) {
    const s = (join.games - join.hiPoints) / join.games; // the 1300 bot's points over the games (exact in halves, unlike 1 minus a float)
    marks.join = { ok: s >= T05.joinLow && s <= T05.joinHigh, text: 'the 1300 bot scores ' + (100 * s).toFixed(1) + '% against the 1400 bot over ' + join.games + ' games (needs ' + 100 * T05.joinLow + '% to ' + 100 * T05.joinHigh + '%)' };
  } else marks.join = { ok: null, text: lack(1400, 1300) };
  // 400 to 700 hang a piece (coach tag) in at least 34 of 40 games; 800 to 1100 in fewer games than every one of them.
  const low = steps(400, 700).map((r) => find(r, r - 200));
  for (const r of steps(400, 700)) {
    const p = find(r, r - 200);
    marks['hang' + r] = full(p)
      ? { ok: p.hiHangGames >= T05.hangGames, text: 'the ' + r + ' bot hangs a piece (coach tag hang) in ' + p.hiHangGames + ' of ' + p.games + ' games (needs ' + T05.hangGames + ' or more)' }
      : { ok: null, text: lack(r, r - 200) };
  }
  const lowMin = low.every(full) ? Math.min(...low.map((p) => p.hiHangGames)) : null;
  for (const r of steps(800, 1100)) {
    const p = find(r, r - 200);
    marks['fewerHang' + r] = full(p) && lowMin !== null
      ? { ok: p.hiHangGames < lowMin, text: 'the ' + r + ' bot hangs a piece (coach tag hang) in ' + p.hiHangGames + ' of ' + p.games + ' games, fewer than the lowest of 400 to 700 (' + lowMin + ')' }
      : { ok: null, text: lowMin === null ? '400 to 700 pairs are not all played, so there is nothing to compare with' : lack(r, r - 200) };
  }
  // The fork or skewer mark: the 800 to 1100 bots pooled, per chance (owner's ruling, 12/12/2026).
  {
    const pool = steps(800, 1100);
    const waiting = pool.filter((r) => !ownFull(r));
    const bs = pool.map(bot).filter(Boolean);
    const missed = bs.reduce((s, b) => s + b.fsMissed, 0);
    const chances = bs.reduce((s, b) => s + b.fsMissed + b.fsFound, 0);
    if (waiting.length) marks.forkSkewer = { ok: null, text: 'fork or skewer, 800 to 1100 pooled: every pair of those bots needs its ' + T05.games + ' games first (' + ownLack(waiting) + ')' };
    else if (chances < T05.forkSkewerMinChances) marks.forkSkewer = { ok: null, text: 'fork or skewer, 800 to 1100 pooled: ' + chances + ' chances (needs ' + T05.forkSkewerMinChances + ' to judge)' };
    else marks.forkSkewer = { ok: missed / chances >= T05.forkSkewer, text: 'the 800 to 1100 bots together miss a fork or skewer (coach tags missedFork, missedSkewer) on ' + missed + ' of ' + chances + ' chances (' + (100 * missed / chances).toFixed(1) + '%; a chance is a move tagged missedFork, missedSkewer, win-fork or win-skewer; needs ' + 100 * T05.forkSkewer + '% or more)' };
  }
  addMateMarks(summary, marks);
  // Reported only: the spot checks of the engine bots, the held-out games, and the group figures.
  const reports = [];
  {
    const oldRule = 'the old rule was that it must drop at every step from 100 to 1300; report only, not a mark';
    const unfinished = ladder.filter((x) => !ownFull(x.r)).map((x) => x.r);
    if (unfinished.length) reports.push('average loss per move: not shown yet, every bot\'s own pairs need their ' + T05.games + ' games first; not yet for ' + unfinished.join(', ') + ' (' + ownLack(unfinished) + ') (' + oldRule + ')');
    else if (ladder.some((x) => !x.b || !x.b.moves)) reports.push('average loss per move: no moves for ' + ladder.filter((x) => !x.b || !x.b.moves).map((x) => x.r).join(', ') + ' (' + oldRule + ')');
    else {
      const flat = [];
      for (let i = 0; i + 1 < ladder.length; i++) if (!(ladder[i].b.avgLoss > ladder[i + 1].b.avgLoss)) flat.push(ladder[i].r + ' to ' + ladder[i + 1].r);
      reports.push('average loss per move, clamped (unclamped): ' + ladder.map((x) => x.r + ' ' + x.b.avgLoss.toFixed(0) + ' (' + x.b.avgLossUnclamped.toFixed(0) + ')').join(', ') + (flat.length ? '. Does not drop at: ' + flat.join(', ') : '. Drops at every step') + ' (' + oldRule + ')');
    }
  }
  // Pin or discovered for 1200 and 1300 is REPORT ONLY (owner's ruling, 12/12/2026): the figure is shown, but it is not a
  // mark, so it can never make the overall verdict "not met" or "not judged". The picker cannot reach it by weights.
  for (const r of [1200, 1300]) {
    const b = bot(r);
    reports.push(b && ownFull(r)
      ? 'pin or discovered, the ' + r + ' bot walks into one (coach tags pin, discovered) in ' + b.pdGames + ' of ' + b.games + ' games (' + (100 * b.pdGames / b.games).toFixed(1) + '%; the old goal was ' + 100 * T05.pinDiscovered + '% or more; report only, not a mark)'
      : 'pin or discovered, the ' + r + ' bot: not shown yet, its own pairs need their ' + T05.games + ' games first (' + ownLack([r]) + '; report only, not a mark)');
  }
  for (const [hi, lo] of SPOTS) {
    const p = find(hi, lo);
    reports.push(p ? 'spot check ' + hi + ' v ' + lo + ': the ' + hi + ' bot scores ' + (100 * p.score).toFixed(1) + '% over ' + p.games + ' games (' + p.hiWins + ' wins, ' + p.draws + ' draws, ' + p.capDraws + ' cap draws, ' + p.hiLosses + ' losses)' : 'spot check ' + hi + ' v ' + lo + ': not played');
  }
  const held = summary.pairs.filter((p) => p.held);
  if (!held.length) reports.push('held-out positions: not played');
  for (const p of held) reports.push('held out ' + Number(p.hi.slice(1)) + ' v ' + Number(p.lo.slice(1)) + ': the ' + Number(p.hi.slice(1)) + ' bot scores ' + (100 * p.score).toFixed(1) + '% over ' + p.games + ' games, hangs a piece (coach tag) in ' + p.hiHangGames + ' of them');
  const groupMean = (rs) => { const ps = rs.map((r) => find(r, r - 200)); return ps.every(full) ? (ps.reduce((s, p) => s + p.hiHangGames, 0) / ps.length).toFixed(1) : 'n/a'; };
  reports.push('hang games, mean per bot: 400 to 700 ' + groupMean(steps(400, 700)) + ', 800 to 1100 ' + groupMean(steps(800, 1100)) + ' (of 40)');
  // Per bot, 800 to 1100: the per-chance counts and the per-game counts behind the pooled fork or skewer mark (reported only).
  for (const r of steps(800, 1100)) {
    const b = bot(r);
    if (b) reports.push('fork or skewer, the ' + r + ' bot: missed ' + b.fsMissed + ' of ' + (b.fsMissed + b.fsFound) + ' chances, and missed one in ' + b.fsGames + ' of ' + b.games + ' games');
  }
  return { set: 't05', marks, status: statusOf(marks), reports };
}

const pct = (x) => (x === null || x === undefined ? 'n/a' : (100 * x).toFixed(1) + '%');
// How many start positions were really played (a pair ending in @N plays fewer than all of them), and how many held-out ones.
// The totals are the real counts in the positions file the run used (summarize's second argument; meta.positionCounts).
export function positionsLine(summary) {
  const pp = summary.positionsPlayed || { main: 0, held: 0 };
  const tot = summary.positionsTotal;
  const of = (k) => (tot && Number.isInteger(tot[k]) ? ' of the ' + tot[k] : ' of an unrecorded number of');
  return 'Positions played: ' + pp.main + of('main') + ' start positions' + (pp.held ? ' and ' + pp.held + of('held') + ' held-out positions (held-out games are reported and never counted)' : '');
}
export function tablesMarkdown(meta, summary, evalMarks, status, engines = maxLiveEngines) {
  const L = [];
  L.push('# Calibration results: ' + meta.name);
  L.push('');
  L.push('Status: ' + status + '. Games played: ' + summary.games + '. Round: ' + (meta.round || 'none') + '. Started ' + meta.started + '.');
  L.push('Seed `' + meta.seed + '`, ply cap ' + meta.plyCap + ', label depth ' + LABEL_DEPTH + ', bots.json sha256 `' + meta.botsHash.slice(0, 12) + '` (the roster used is saved here as bots.json). ' + positionsLine(summary) + ', both colors.');
  L.push('Engines open at most at once: ' + engines + ' (limit 2). Bot searches cut short by the safety cap: ' + summary.cappedSearches + ' (must be 0).');
  L.push('Average loss is per bot move in centipawns at depth 12. "Clamped" counts each move at most ' + LOSS_CLAMP + ' (this is the figure in the T05 loss ladder, report only); "unclamped" counts a mate-sized blunder at its full size.');
  L.push('Hang mark: the coach\'s own `hang` tag on the bot\'s move. "Line-based" is the earlier reading (the opponent\'s best line starts with a capture netting 3 or more, and the bot\'s evaluation fell 200 or more). Threat, trade and exchange are other coach tags; they do not count toward the mark.');
  L.push('');
  L.push('## Marks (' + String(evalMarks.set || 't04').toUpperCase() + ')');
  L.push('');
  for (const [k, m] of Object.entries(evalMarks.marks)) L.push('- ' + (m.ok === true ? 'MET' : m.ok === false ? 'NOT MET' : 'not judged') + ': ' + m.text + ' (' + k + ')');
  L.push('- Overall: ' + evalMarks.status);
  for (const r of evalMarks.reports || []) L.push('- Reported, not counted: ' + r);
  L.push('');
  L.push('## Pairs');
  L.push('');
  L.push('| Pair | Games | Score (strong bot) | W | D | Cap draws | L | Avg plies | Strong avg loss (clamped / unclamped) | Weak avg loss (clamped / unclamped) | Strong hang games (coach tag) | Weak hang games (coach tag) | Strong line-based | Strong threat | Strong trade | Strong exchange |');
  L.push('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const p of summary.pairs) L.push('| ' + p.key + ' | ' + p.games + ' | ' + pct(p.score) + ' | ' + p.hiWins + ' | ' + p.draws + ' | ' + p.capDraws + ' | ' + p.hiLosses + ' | ' + p.avgPlies.toFixed(0) + ' | ' + p.hiAvgLoss.toFixed(0) + ' / ' + p.hiAvgLossUnclamped.toFixed(0) + ' | ' + p.loAvgLoss.toFixed(0) + ' / ' + p.loAvgLossUnclamped.toFixed(0) + ' | ' + p.hiHangGames + ' | ' + p.loHangGames + ' | ' + p.side.hi.lineHangGames + ' | ' + p.side.hi.threatGames + ' | ' + p.side.hi.tradeGames + ' | ' + p.side.hi.exchangeGames + ' |');
  L.push('');
  L.push('Cap draws are games that hit the ply cap; they score half a point and are shown apart from real draws.');
  L.push('');
  L.push('## Bots (over the games from the start positions; held-out games are not counted)');
  L.push('');
  L.push('| Bot | Games | Moves | Avg loss clamped | Avg loss unclamped | Hang games (coach tag) | Line-based | Threat games | Trade games | Exchange games | Missed fork or skewer games | Fork or skewer chances (reported only) | Fork or skewer missed (reported only) | Pin or discovered games | Mate-in-1 chances | Missed | Miss rate |');
  L.push('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const b of summary.bots) L.push('| ' + b.id + ' | ' + b.games + ' | ' + b.moves + ' | ' + b.avgLoss.toFixed(0) + ' | ' + b.avgLossUnclamped.toFixed(0) + ' | ' + b.hangGames + ' | ' + b.lineHangGames + ' | ' + b.threatGames + ' | ' + b.tradeGames + ' | ' + b.exchangeGames + ' | ' + b.fsGames + ' | ' + b.fsChances + ' | ' + b.fsMissed + ' | ' + b.pdGames + ' | ' + b.mate1Chances + ' | ' + b.mate1Missed + ' | ' + pct(b.mate1MissRate) + ' |');
  L.push('');
  L.push('## Label rates (the coach\'s tags on bot moves, good and bad: moves per 100 bot moves, then [games with at least one])');
  L.push('');
  const tags = [...new Set(summary.bots.flatMap((b) => Object.keys(b.tags)))].sort();
  if (tags.length) {
    L.push('| Bot | ' + tags.join(' | ') + ' |');
    L.push('|---|' + tags.map(() => '---').join('|') + '|');
    for (const b of summary.bots) L.push('| ' + b.id + ' | ' + tags.map((t) => (b.moves ? (100 * (b.tags[t] || 0) / b.moves).toFixed(1) : '0') + ' [' + (b.tagGames[t] || 0) + ']').join(' | ') + ' |');
  } else {
    L.push('No tagged moves yet.');
  }
  L.push('');
  L.push('Every game with its moves and per-move labels is in `games.jsonl` (kept gzipped outside the repo from now on).');
  return L.join('\n') + '\n';
}

function csvOf(summary) {
  const rows = ['pair,games,score,wins,draws,cap_draws,losses,avg_plies,strong_avg_loss_clamped,strong_avg_loss_unclamped,weak_avg_loss_clamped,weak_avg_loss_unclamped,strong_hang_games_coach_tag,weak_hang_games_coach_tag,strong_line_based,strong_threat,strong_trade,strong_exchange'];
  for (const p of summary.pairs) rows.push([p.key.replace(' v ', '-v-'), p.games, p.score.toFixed(4), p.hiWins, p.draws, p.capDraws, p.hiLosses, p.avgPlies.toFixed(1), p.hiAvgLoss.toFixed(1), p.hiAvgLossUnclamped.toFixed(1), p.loAvgLoss.toFixed(1), p.loAvgLossUnclamped.toFixed(1), p.hiHangGames, p.loHangGames, p.side.hi.lineHangGames, p.side.hi.threatGames, p.side.hi.tradeGames, p.side.hi.exchangeGames].join(','));
  rows.push('');
  rows.push('bot,games,moves,avg_loss_clamped,avg_loss_unclamped,hang_games_coach_tag,line_based_hang_games,threat_games,trade_games,exchange_games,missed_fork_or_skewer_games,fork_or_skewer_chances,fork_or_skewer_missed,pin_or_discovered_games,mate1_chances,mate1_missed,mate1_miss_rate');
  for (const b of summary.bots) rows.push([b.id, b.games, b.moves, b.avgLoss.toFixed(1), b.avgLossUnclamped.toFixed(1), b.hangGames, b.lineHangGames, b.threatGames, b.tradeGames, b.exchangeGames, b.fsGames, b.fsChances, b.fsMissed, b.pdGames, b.mate1Chances, b.mate1Missed, b.mate1MissRate === null ? '' : b.mate1MissRate.toFixed(4)].join(','));
  return rows.join('\n') + '\n';
}

// ---- judging several runs of one sitting together ----
// The code and data every run of a sitting must share before their games may be pooled.
// calibrate.mjs is in the list because it holds the labels (labelGame, LOSS_CLAMP, LABEL_DEPTH); heldOut because a --held-out
// run's games are all held-out games and must not be pooled with a run from the 20 positions.
export const SAME_CODE_KEYS = ['positionsHash', 'botsJs', 'whyJs', 'matchMjs', 'calibrateMjs', 'rngJs', 'engineJs', 'uciJs', 'nodeEngineMjs', 'chessJs', 'stockfishBuild', 'seed', 'plyCap', 'heldOut'];

// Runs may be pooled only when they come from one sitting and are judged by one mark set. Returns the reasons not to
// (an empty list when it is fine). A run from before `sitting` was recorded cannot be told apart, so with 2 or more runs it is refused.
export function combineProblems(runs) {
  const bad = [];
  if (runs.length > 1) {
    const unknown = runs.filter((r) => r.meta.sitting === undefined || r.meta.sitting === null).map((r) => r.name);
    if (unknown.length) bad.push('these runs do not record their sitting, so they cannot be pooled: ' + unknown.join(', '));
    else {
      const sittings = [...new Set(runs.map((r) => r.meta.sitting))];
      if (sittings.length > 1) bad.push('the runs are from different sittings (' + runs.map((r) => r.name + ': sitting ' + r.meta.sitting).join(', ') + ')');
    }
  }
  const sets = [...new Set(runs.map((r) => r.meta.markSet || 't04'))];
  if (sets.length > 1) bad.push('the runs were judged with different mark sets (' + runs.map((r) => r.name + ': ' + (r.meta.markSet || 't04')).join(', ') + ')');
  return bad;
}

// `runs` is [{ name, meta, botsText, games }] in the order they were played. For each pair (and the held-out
// version of it) the games of the run with the most games for it are kept (the later run on a tie), but only
// when both bots' roster entries in that run equal the entries in `finalBotsText`: a game played against a bot
// that was changed afterwards says nothing about the bot as shipped. A run whose code or positions differ
// from the first run's is left out. Returns { games, sources, notes }.
export function combineRuns(runs, finalBotsText) {
  const final = parseBots(JSON.parse(finalBotsText)).byId;
  const chosen = new Map();
  const notes = [];
  const first = runs[0] && runs[0].meta;
  for (const run of runs) {
    const differs = first ? SAME_CODE_KEYS.filter((k) => JSON.stringify(run.meta[k]) !== JSON.stringify(first[k])) : [];
    if (differs.length) { notes.push(run.name + ' is left out: ' + differs.join(', ') + ' differ from the first run'); continue; }
    const roster = parseBots(JSON.parse(run.botsText)).byId;
    const groups = new Map();
    for (const g of run.games) {
      const key = g.hi + ' v ' + g.lo + (g.held ? ' (held out)' : '');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(g);
    }
    for (const [key, gs] of groups) {
      const changed = [gs[0].hi, gs[0].lo].filter((id) => JSON.stringify(roster[id]) !== JSON.stringify(final[id]));
      if (changed.length) { notes.push(key + ' from ' + run.name + ' is left out: ' + changed.join(' and ') + ' changed afterwards'); continue; }
      const cur = chosen.get(key);
      if (!cur || gs.length >= cur.games.length) chosen.set(key, { run: run.name, games: gs });
    }
  }
  return { games: [...chosen.values()].flatMap((c) => c.games), sources: [...chosen].map(([pair, c]) => ({ pair, run: c.run, games: c.games.length })), notes };
}

// ---- the sitting record (a sitting is at most 3 tuning rounds and 240 minutes) ----
// calibration/sitting.json: { sitting, rounds: [{ round, name, started, minutes }] }. A new round
// must be the next number; a 4th is refused unless --new-sitting starts a fresh record (the old
// one is kept beside it as sitting-<n>.json).
export const SITTING_ROUNDS = 3;
export function sittingAfter(record, round, name, started) {
  const rounds = record && Array.isArray(record.rounds) ? record.rounds : [];
  if (rounds.some((r) => r.name === name)) throw new Error('the sitting record already has a run called ' + name);
  if (rounds.length >= SITTING_ROUNDS) throw new Error('this sitting already used its ' + SITTING_ROUNDS + ' tuning rounds (' + rounds.map((r) => r.name).join(', ') + '); a 4th is refused. Start a new sitting with --new-sitting only with the lead\'s say-so');
  if (round !== rounds.length + 1) throw new Error('this would be round ' + (rounds.length + 1) + ' of the sitting, not round ' + round);
  return { sitting: record && record.sitting ? record.sitting : 1, rounds: [...rounds, { round, name, started, minutes: 0 }] };
}
export function sittingMinutes(record, exceptName) {
  return (record && record.rounds ? record.rounds : []).filter((r) => r.name !== exceptName).reduce((s, r) => s + (r.minutes || 0), 0);
}

// ---- the run ----

export function parseArgs(argv) {
  const o = { pairs: ['400:200', '200:100', '300:200'], heldPairs: [], marks: 't04', name: null, round: null, maxMinutes: 240, maxGames: Infinity, plyCap: 300, seed: 't04', heldOut: false, resume: false, newSitting: false, bots: null, positions: null, stopFile: null, lastRun: null, resultsDir: null, sittingFile: null };
  const need = (i) => { if (i + 1 >= argv.length) throw new Error(argv[i] + ' needs a value'); return argv[i + 1]; };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--pairs') o.pairs = need(i++).split(',').filter(Boolean);
    else if (a === '--held-pairs') o.heldPairs = need(i++).split(',').filter(Boolean);
    else if (a === '--marks') o.marks = need(i++);
    else if (a === '--name') o.name = need(i++);
    else if (a === '--round') o.round = Number(need(i++));
    else if (a === '--max-minutes') o.maxMinutes = Number(need(i++));
    else if (a === '--max-games') o.maxGames = Number(need(i++));
    else if (a === '--ply-cap') o.plyCap = Number(need(i++));
    else if (a === '--seed') o.seed = need(i++);
    else if (a === '--held-out') o.heldOut = true;
    else if (a === '--resume') o.resume = true;
    else if (a === '--new-sitting') o.newSitting = true;
    else if (a === '--bots') o.bots = need(i++);
    else if (a === '--positions') o.positions = need(i++);
    else if (a === '--stop-file') o.stopFile = need(i++);
    else if (a === '--last-run') o.lastRun = need(i++);
    else if (a === '--results-dir') o.resultsDir = need(i++);
    else if (a === '--sitting-file') o.sittingFile = need(i++);
    else throw new Error('unknown option ' + a);
  }
  if (o.heldOut && o.heldPairs.length) throw new Error('--held-pairs and --held-out do not go together (a --held-out run already plays every pair from the held-out positions)');
  if (!(Number.isInteger(o.round) && o.round >= 1 && o.round <= SITTING_ROUNDS)) throw new Error('--round is required and must be 1, 2 or 3 (at most 3 tuning rounds a sitting)');
  if (!(o.maxMinutes > 0) || !(o.maxGames > 0) || !(o.plyCap >= 4)) throw new Error('--max-minutes, --max-games and --ply-cap must be positive numbers');
  if (o.resume && !o.name) throw new Error('--resume needs --name');
  if (o.resume && o.newSitting) throw new Error('--resume and --new-sitting do not go together');
  for (const p of [...o.pairs, ...o.heldPairs]) if (!PAIR_SPEC.test(p)) throw new Error('bad pair ' + p + ' (use 400:200, or 1600:1400@5 for the first 5 positions)');
  refuseDuplicatePairs(o.pairs);
  refuseDuplicatePairs(o.heldPairs);
  if (o.marks !== 't04' && o.marks !== 't05') throw new Error('--marks must be t04 or t05');
  return o;
}

const PAIR_SPEC = /^\d+:\d+(@[1-9]\d*)?$/;
// "1600:1400@5" -> { hi: 1600, lo: 1400, positions: 5 } (positions null = all of them)
export function parsePair(spec) {
  const m = /^(\d+):(\d+)(?:@(\d+))?$/.exec(spec);
  if (!m) throw new Error('bad pair ' + spec);
  return { hi: Number(m[1]), lo: Number(m[2]), positions: m[3] ? Number(m[3]) : null };
}

// A pair given twice (400:200 and 400:200@5) would build the same game ids twice, so it is refused.
export function refuseDuplicatePairs(specs) {
  const seen = new Map();
  for (const s of specs) {
    const { hi, lo } = parsePair(s);
    const key = hi + ':' + lo;
    if (seen.has(key)) throw new Error('the pair ' + key + ' is given twice (' + seen.get(key) + ' and ' + s + '); give each pair once');
    seen.set(key, s);
  }
}

const idOf = (rating) => 'b' + String(rating).padStart(4, '0');
const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, '').replace('T', '-');
const sha = (text) => createHash('sha256').update(text).digest('hex');
const fileHash = (relative) => sha(readFileSync(ROOT + relative));

// The Stockfish build the run plays and labels with: the browser build in site/vendor/stockfish and the
// npm package's lite single build that scripts/node-engine.mjs loads, one hash over their files.
export function stockfishBuildHash(root = ROOT) {
  const files = [];
  const vendor = root + 'site/vendor/stockfish/';
  for (const f of readdirSync(vendor).sort()) if (/\.(js|wasm)$/.test(f)) files.push(vendor + f);
  const pkgDir = root + 'node_modules/stockfish/';
  const pkg = JSON.parse(readFileSync(pkgDir + 'package.json', 'utf8'));
  files.push(pkgDir + 'package.json', pkgDir + 'index.js'); // index.js is what scripts/node-engine.mjs loads first
  for (const ext of ['.js', '.wasm']) files.push(pkgDir + 'bin/stockfish-' + pkg.buildVersion + '-lite-single' + ext);
  const h = createHash('sha256');
  for (const f of files) h.update(f.slice(root.length) + '\n').update(readFileSync(f));
  return h.digest('hex');
}

// The commit the code came from: `git rev-parse HEAD` in the repo, else FROZEN-FROM.txt in the root of a frozen
// copy (a copy made with git archive has no .git). 'unknown' when neither says (a calibration run must not use that).
export function sourceCommit(root = ROOT) {
  const hex = /^[0-9a-f]{40}$/;
  if (existsSync(root + '.git')) {
    try {
      const out = execFileSync('git', ['-C', root, 'rev-parse', 'HEAD'], { encoding: 'utf8', timeout: 15000, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
      if (hex.test(out)) return out;
    } catch (_) { /* fall through */ }
  }
  const note = root + 'FROZEN-FROM.txt';
  if (existsSync(note)) {
    const text = readFileSync(note, 'utf8').trim().split(/\s+/)[0] || '';
    if (hex.test(text)) return text;
  }
  return 'unknown';
}

// The code and data a run depends on. A resume must see the same ones. Besides the roster, the positions and the
// calibration code, this covers the code that plays the games: the random source, the engine layer, the UCI reader,
// the Node engine, chess.js and the Stockfish build (T04 round 2 S2).
export function fingerprint(positionsText, botsText, pairs, heldPairs = []) {
  return {
    botsHash: sha(botsText),
    positionsHash: sha(positionsText),
    botsJs: fileHash('site/js/core/bots.js'),
    whyJs: fileHash('site/js/coach/why.js'),
    matchMjs: fileHash('scripts/lib/match.mjs'),
    calibrateMjs: fileHash('scripts/calibrate.mjs'),
    rngJs: fileHash('site/js/core/rng.js'),
    engineJs: fileHash('site/js/engine.js'),
    uciJs: fileHash('site/js/uci.js'),
    nodeEngineMjs: fileHash('scripts/node-engine.mjs'),
    chessJs: fileHash('site/vendor/chess.js'),
    stockfishBuild: stockfishBuildHash(),
    pairs,
    heldPairs,
  };
}
export function fingerprintProblems(old, now) {
  const bad = [];
  for (const k of Object.keys(now)) if (JSON.stringify(old[k]) !== JSON.stringify(now[k])) bad.push(k);
  return bad;
}

// Reads games.jsonl, leaving out a last line that was only half written (the run was killed mid-write).
export function readGames(file) {
  if (!existsSync(file)) return { games: [], dropped: 0 };
  const lines = readFileSync(file, 'utf8').split('\n').filter(Boolean);
  const games = [];
  let dropped = 0;
  lines.forEach((l, i) => {
    try { games.push(JSON.parse(l)); } catch (e) {
      if (i !== lines.length - 1) throw new Error('games.jsonl line ' + (i + 1) + ' is damaged and is not the last line');
      dropped++;
    }
  });
  return { games, dropped };
}

// The exit code of a run: a capped search first, then an unfinished run, then the marks (not met wins over not judged).
export function exitCodeFor(complete, cappedSearches, markStatus) {
  if (cappedSearches > 0) return 3;
  if (!complete) return 2;
  return markStatus === 'met' ? 0 : markStatus === 'not met' ? 1 : 4;
}
export const EXIT_WORDS = { 0: 'all marks met', 1: 'a mark not met', 2: 'stopped early', 3: 'error or capped search', 4: 'a mark could not be judged' };

export async function runCalibration(opts, log = console.log) {
  const segmentStart = Date.now();
  const botsPath = opts.bots || ROOT + 'site/data/bots.json';
  const botsText = readFileSync(botsPath, 'utf8');
  const roster = parseBots(JSON.parse(botsText));
  const positionsText = readFileSync(opts.positions || ROOT + 'calibration/start-positions.json', 'utf8');
  const posDoc = JSON.parse(positionsText);
  const positions = opts.heldOut ? posDoc.heldOut : posDoc.positions;
  const print = fingerprint(positionsText, botsText, opts.pairs, opts.heldPairs || []);
  const name = opts.name || 'run-' + stamp();
  const resultsRoot = opts.resultsDir || ROOT + 'calibration/results';
  const dir = resultsRoot.replace(/[\\/]+$/, '') + '/' + name;
  const stopFile = opts.stopFile || ROOT + 'calibration/STOP';
  const lastRun = opts.lastRun || ROOT + 'calibration/last-run.txt';
  const sittingFile = opts.sittingFile || ROOT + 'calibration/sitting.json';
  const gamesFile = dir + '/games.jsonl';
  const metaFile = dir + '/meta.json';

  if (existsSync(dir) && !opts.resume) throw new Error('the results folder ' + name + ' already exists (every run is kept; pick another --name or use --resume)');
  if (!existsSync(dir) && opts.resume) throw new Error('nothing to resume: ' + name);

  // The schedule: pair by pair, position by position, the strong bot as white then as black.
  // Built (and every pair checked) before the sitting record or any file is written, so a bad
  // --pairs value uses up no round.
  // Held-out pairs come after every other game, so a brake cuts them first; their games are marked `held`.
  const commit = opts.sourceCommit || sourceCommit();
  if (commit === 'unknown' && !opts.allowUnknownCommit) throw new Error('the source commit is unknown (no git repository here and no FROZEN-FROM.txt in the root): a calibration run must record the commit its code came from');
  const schedule = [];
  const addPairs = (specs, list, held) => {
    refuseDuplicatePairs(specs);
    for (const pr of specs) {
      const { hi: hiR, lo: loR, positions: n } = parsePair(pr);
      const hi = roster.byId[idOf(hiR)];
      const lo = roster.byId[idOf(loR)];
      if (!hi || !lo) throw new Error('no bot for pair ' + pr);
      for (const pos of n ? list.slice(0, n) : list) for (const hiColor of ['w', 'b']) schedule.push({ id: (held ? 'h:' : '') + hi.id + '-' + lo.id + '/' + pos.id + '/' + hiColor, hi, lo, pos, hiColor, held });
    }
  };
  // A --held-out run plays only from the held-out positions, so every one of its games is a held-out game.
  addPairs(opts.pairs, positions, !!opts.heldOut);
  addPairs(opts.heldPairs || [], posDoc.heldOut, true);

  // The sitting record: refuse a 4th round, and count minutes across the sitting. With --new-sitting the new
  // round is checked first and the old record is copied beside it only after that check passes (a bad round leaves no copy).
  let record = existsSync(sittingFile) ? JSON.parse(readFileSync(sittingFile, 'utf8')) : null;
  if (!opts.resume) {
    if (opts.newSitting && record) {
      const next = sittingAfter({ sitting: record.sitting + 1, rounds: [] }, opts.round, name, new Date().toISOString());
      const old = sittingFile.replace(/(\.json)?$/, '-' + record.sitting + '.json');
      if (existsSync(old)) throw new Error(old + ' already exists');
      writeFileSync(old, JSON.stringify(record, null, 2) + '\n');
      record = next;
    } else {
      record = sittingAfter(record, opts.round, name, new Date().toISOString());
    }
  } else {
    if (!record || !record.rounds.some((r) => r.name === name)) throw new Error('the sitting record has no run called ' + name + ' to resume');
  }
  const otherMinutes = sittingMinutes(record, name);

  mkdirSync(dir, { recursive: true });
  mkdirSync(lastRun.replace(/[\\/][^\\/]*$/, ''), { recursive: true });

  let meta = { name, round: opts.round, sitting: record.sitting || 1, started: new Date().toISOString(), seed: opts.seed, plyCap: opts.plyCap, heldOut: !!opts.heldOut, markSet: opts.marks || 't04', sourceCommit: commit, ...print, positionCounts: { main: posDoc.positions.length, held: posDoc.heldOut.length }, minutesUsed: 0 };
  let done = [];
  if (opts.resume) {
    const old = JSON.parse(readFileSync(metaFile, 'utf8'));
    const bad = fingerprintProblems(old, print);
    if (bad.length) throw new Error('cannot resume: ' + bad.join(', ') + ' changed since this run began; start a new run instead');
    if (old.seed !== opts.seed || old.plyCap !== opts.plyCap || old.heldOut !== !!opts.heldOut) throw new Error('--seed, --ply-cap and --held-out must match the run being resumed');
    if (old.round !== opts.round) throw new Error('--round must match the run being resumed (' + old.round + ')');
    if ((old.markSet || 't04') !== (opts.marks || 't04')) throw new Error('--marks must match the run being resumed (' + (old.markSet || 't04') + ')');
    meta = old;
    const r = readGames(gamesFile);
    done = r.games;
    if (r.dropped) {
      writeFileSync(gamesFile, done.map((g) => JSON.stringify(g)).join('\n') + (done.length ? '\n' : ''));
      log('dropped a half-written last line of games.jsonl');
    }
  } else {
    writeFileSync(metaFile, JSON.stringify(meta, null, 2) + '\n');
    writeFileSync(dir + '/bots.json', botsText); // the roster this run used
  }
  const minutesBefore = meta.minutesUsed || 0;
  const minutesNow = () => minutesBefore + (Date.now() - segmentStart) / 60000;
  const saveSitting = () => {
    const r = record.rounds.find((x) => x.name === name);
    r.minutes = minutesNow();
    writeFileSync(sittingFile, JSON.stringify(record, null, 2) + '\n');
  };
  saveSitting();

  const doneIds = new Set(done.map((g) => g.id));
  const games = done.slice();
  const total = schedule.length;

  let stopWhy = null;
  let sigint = false;
  const onSigint = () => { if (sigint) process.exit(130); sigint = true; log('Ctrl+C: finishing the game in progress, then stopping'); };
  process.on('SIGINT', onSigint);

  const status = (state, extra) => {
    const line = new Date().toISOString() + ' ' + state + ' run=' + name + ' games=' + games.length + '/' + total + ' minutes=' + minutesNow().toFixed(1) + ' sitting-minutes=' + (otherMinutes + minutesNow()).toFixed(1) + (extra ? ' ' + extra : '');
    writeFileSync(lastRun, line + '\n');
    return line;
  };
  const writeTables = (state) => {
    const summary = summarize(games, meta.positionCounts);
    const ev = evaluateMarks(summary, opts.marks || 't04');
    meta.minutesUsed = minutesNow();
    writeFileSync(metaFile, JSON.stringify(meta, null, 2) + '\n');
    writeFileSync(dir + '/RESULTS.md', tablesMarkdown(meta, summary, ev, state));
    writeFileSync(dir + '/results.csv', csvOf(summary));
    writeFileSync(dir + '/summary.json', JSON.stringify({ state, meta, summary, marks: ev, maxEngines: maxLiveEngines }, null, 2) + '\n');
    saveSitting();
    return { summary, ev };
  };

  status('running');
  const playEng = startEngine();
  let labelEng = null;
  let ran = 0;
  let exit = 0;
  try {
    labelEng = startEngine();
    for (const job of schedule) {
      if (doneIds.has(job.id)) continue;
      if (existsSync(stopFile)) { stopWhy = 'STOP file'; break; }
      if (sigint) { stopWhy = 'Ctrl+C'; break; }
      if (otherMinutes + minutesNow() >= opts.maxMinutes) { stopWhy = 'max-minutes ' + opts.maxMinutes; break; }
      if (ran >= opts.maxGames) { stopWhy = 'max-games ' + opts.maxGames; break; }
      const t0 = Date.now();
      const white = job.hiColor === 'w' ? job.hi : job.lo;
      const black = job.hiColor === 'w' ? job.lo : job.hi;
      const seed = opts.seed + '|' + job.hi.id + '-' + job.lo.id + '|' + job.pos.seed + '|' + job.hiColor;
      const picks = [];
      const g = await playGame({ white, black, engine: playEng.engine, seed, fen: job.pos.fen, maxPlies: opts.plyCap,
        onMove: ({ ply, pick }) => { picks[ply] = pick.how === 'mistake' ? 'mistake:' + pick.mistakeKind : pick.how; } });
      const mv = await labelGame(g, white, black, picks, labelEng.engine);
      const capDraw = g.reason === 'ply cap';
      const hiWon = g.result === (job.hiColor === 'w' ? '1-0' : '0-1');
      const hiPoints = capDraw ? 0.5 : g.result === '1/2-1/2' ? 0.5 : hiWon ? 1 : 0;
      const rec = { id: job.id, hi: job.hi.id, lo: job.lo.id, pos: job.pos.id, hiColor: job.hiColor, seed, result: g.result, reason: g.reason, plies: g.plies, capDraw, cappedSearches: g.cappedSearches, hiPoints, ...(job.held ? { held: true } : {}), moves: g.moves, mv, ms: Date.now() - t0 };
      appendFileSync(gamesFile, JSON.stringify(rec) + '\n');
      games.push(rec);
      ran++;
      writeTables('running');
      log(status('running', 'last=' + job.id + ' ' + g.result + ' ' + g.reason + ' ' + g.plies + 'p ' + ((Date.now() - t0) / 1000).toFixed(1) + 's'));
    }
    const { summary, ev } = writeTables('running');
    const complete = games.length >= total;
    const state = complete ? 'finished' : 'stopped (' + stopWhy + ')';
    exit = exitCodeFor(complete, summary.cappedSearches, ev.status);
    writeTables(state);
    log(status(state, 'marks=' + ev.status + ' capped=' + summary.cappedSearches + ' exit=' + exit + ' (' + EXIT_WORDS[exit] + ')'));
    return { exit, summary, marks: ev, dir, state, games };
  } catch (e) {
    status('failed', 'error=' + String(e.message).slice(0, 120));
    throw e;
  } finally {
    process.off('SIGINT', onSigint);
    playEng.close();
    if (labelEng) labelEng.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let code = 3;
  try {
    const r = await runCalibration(parseArgs(process.argv.slice(2)));
    for (const [k, m] of Object.entries(r.marks.marks)) console.log((m.ok === true ? 'MET      ' : m.ok === false ? 'NOT MET  ' : 'not judged ') + m.text + ' [' + k + ']');
    for (const rep of r.marks.reports || []) console.log('reported  ' + rep);
    code = r.exit;
  } catch (e) {
    console.error('calibrate: ' + e.message);
  }
  process.exit(code);
}
