// Calibration: plays bot pairs over the start positions with both colors, labels every bot
// move with the coach's own finders (site/js/why.js, fixed depth 12), and writes a results
// table after every game. Used by T04 (the 400 bot's marks) and later T05 and T30.
//
//   node scripts/calibrate.mjs [options]
//     --pairs 400:200,200:100,300:200   strong:weak ratings, default the T04 set
//     --name NAME                       results folder calibration/results/NAME (default run-<time>); never overwritten
//     --round N                         REQUIRED. The tuning round, 1 to 3. calibration/sitting.json remembers the rounds and the
//                                       minutes of the sitting; a 4th round is refused (--new-sitting starts a new record)
//     --max-minutes N                   stop between games when the sitting has used N minutes, counting resumes (default 240)
//     --max-games N                     stop after N games in this run (default no limit)
//     --ply-cap N                       a game past N plies is a cap draw (default 300)
//     --seed TEXT                       base seed for the game seeds (default t04)
//     --held-out                        play from the 5 held-out positions instead of the 20
//     --resume                          continue the run called NAME; refused if bots.json, the positions, bots.js, why.js,
//                                       match.mjs, calibrate.mjs or the pairs changed since it began
//     --bots FILE  --positions FILE     other data files (default site/data/bots.json, calibration/start-positions.json)
//     --stop-file FILE  --last-run FILE other places for the STOP file and the status line
//
// Brakes (PLAN 2.8): --max-minutes, --max-games, at most 2 engines (one plays, one labels),
// at most 3 rounds, a calibration/STOP file checked between games, Ctrl+C finishes the
// game in progress and stops, results are written after every game, --resume continues,
// and a status line goes to calibration/last-run.txt (git-ignored). The roster used is saved
// in the run folder as bots.json. The hang mark is the coach's own `hang` tag on the bot's move.
//
// Exit code: 0 every mark is met, 1 at least one mark is not met, 2 stopped before every game
// was played, 3 an error or an engine search that the safety cap cut short, 4 every game was
// played and no mark failed, but at least one mark could not be judged (too few chances).
// Not met wins over not judged.
import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { Chess } from '../site/vendor/chess.js';
import { parseBots } from '../site/js/core/bots.js';
import { explainMove } from '../site/js/why.js';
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

const blankSide = () => ({ hangGames: 0, lineHangGames: 0, threatGames: 0, tradeGames: 0, exchangeGames: 0, moves: 0, lossSum: 0, lossRawSum: 0 });

export function summarize(games) {
  const pairs = new Map();
  const bots = new Map();
  const bot = (id) => {
    if (!bots.has(id)) bots.set(id, { id, games: 0, moves: 0, lossSum: 0, lossRawSum: 0, mate1Chances: 0, mate1Missed: 0, hangMoves: 0, hangGames: 0, lineHangGames: 0, threatGames: 0, tradeGames: 0, exchangeGames: 0, tags: {}, tagGames: {}, mistakes: {}, points: 0 });
    return bots.get(id);
  };
  let capped = 0;
  for (const g of games) {
    capped += g.cappedSearches || 0;
    const key = g.hi + ' v ' + g.lo;
    if (!pairs.has(key)) pairs.set(key, { key, hi: g.hi, lo: g.lo, games: 0, hiPoints: 0, hiWins: 0, draws: 0, capDraws: 0, hiLosses: 0, plies: 0, side: { hi: blankSide(), lo: blankSide() } });
    const p = pairs.get(key);
    p.games++;
    p.plies += g.plies;
    const pt = g.hiPoints;
    p.hiPoints += pt;
    if (pt === 1) p.hiWins++; else if (pt === 0) p.hiLosses++; else if (g.capDraw) p.capDraws++; else p.draws++;
    for (const id of [g.hi, g.lo]) {
      const b = bot(id);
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
        if (r.k === 'mistake' || (r.k && r.k.startsWith('mistake:'))) b.mistakes[r.k] = (b.mistakes[r.k] || 0) + 1;
      }
      for (const t of seenTags) b.tagGames[t] = (b.tagGames[t] || 0) + 1;
      const add = (field, on) => { if (on) { b[field]++; s[field]++; } };
      add('hangGames', seenTags.has('hang'));
      add('lineHangGames', line);
      add('threatGames', seenTags.has('threat'));
      add('tradeGames', seenTags.has('trade'));
      add('exchangeGames', seenTags.has('exchange'));
    }
  }
  const botList = [...bots.values()].sort((a, b) => a.id.localeCompare(b.id)).map((b) => ({ ...b, avgLoss: b.moves ? b.lossSum / b.moves : 0, avgLossUnclamped: b.moves ? b.lossRawSum / b.moves : 0, mate1MissRate: b.mate1Chances ? b.mate1Missed / b.mate1Chances : null }));
  const pairList = [...pairs.values()].map((p) => ({
    ...p,
    score: p.games ? p.hiPoints / p.games : 0,
    avgPlies: p.games ? p.plies / p.games : 0,
    hiHangGames: p.side.hi.hangGames, loHangGames: p.side.lo.hangGames,
    hiAvgLoss: p.side.hi.moves ? p.side.hi.lossSum / p.side.hi.moves : 0, loAvgLoss: p.side.lo.moves ? p.side.lo.lossSum / p.side.lo.moves : 0,
    hiAvgLossUnclamped: p.side.hi.moves ? p.side.hi.lossRawSum / p.side.hi.moves : 0, loAvgLossUnclamped: p.side.lo.moves ? p.side.lo.lossRawSum / p.side.lo.moves : 0,
  }));
  return { games: games.length, cappedSearches: capped, pairs: pairList, bots: botList };
}

// The T04 marks. Each is { ok: true | false | null, text }; null means the run did not play enough to say.
// "Hangs a piece" is the coach's own `hang` tag (why.js at depth 12). The old line-based count and
// the threat, trade and exchange counts are shown in the text but do not count.
export function evaluateMarks(summary) {
  const pair = summary.pairs.find((p) => p.hi === 'b0400' && p.lo === 'b0200');
  const full = !!pair && pair.games === MARKS.games;
  const marks = {};
  marks.score = full
    ? { ok: pair.score >= MARKS.score, text: '400 v 200 scores ' + (100 * pair.score).toFixed(1) + '% over ' + pair.games + ' games (needs ' + 100 * MARKS.score + '% or more)' }
    : { ok: null, text: '400 v 200: ' + (pair ? pair.games : 0) + ' of ' + MARKS.games + ' games played' };
  const hs = (pair && pair.side && pair.side.hi) || {};
  marks.hangs = full
    ? { ok: pair.hiHangGames >= MARKS.hangGames, text: 'the 400 bot hangs a piece (coach tag hang) in ' + pair.hiHangGames + ' of ' + pair.games + ' games (needs ' + MARKS.hangGames + ' or more). Reported, not counted: old line-based count ' + (hs.lineHangGames || 0) + ', threat ' + (hs.threatGames || 0) + ', trade ' + (hs.tradeGames || 0) + ', exchange ' + (hs.exchangeGames || 0) }
    : { ok: null, text: '400 v 200: ' + (pair ? pair.games : 0) + ' of ' + MARKS.games + ' games played' };
  for (const r of [100, 200, 300]) {
    const b = summary.bots.find((x) => x.id === 'b0' + r);
    const id = 'mate' + r;
    if (!b || b.mate1Chances < MARKS.minMateChances) marks[id] = { ok: null, text: 'the ' + r + ' bot had ' + (b ? b.mate1Chances : 0) + ' mate-in-1 chances (needs ' + MARKS.minMateChances + ' to judge)' };
    else marks[id] = { ok: b.mate1MissRate >= MARKS.mateMiss, text: 'the ' + r + ' bot misses a mate in 1 in ' + b.mate1Missed + ' of ' + b.mate1Chances + ' chances (' + (100 * b.mate1MissRate).toFixed(1) + '%, needs ' + 100 * MARKS.mateMiss + '% or more)' };
  }
  const all = Object.values(marks);
  const met = all.every((m) => m.ok === true) ? 'met' : all.some((m) => m.ok === false) ? 'not met' : 'unknown';
  return { marks, status: met };
}

const pct = (x) => (x === null || x === undefined ? 'n/a' : (100 * x).toFixed(1) + '%');
export function tablesMarkdown(meta, summary, evalMarks, status, engines = maxLiveEngines) {
  const L = [];
  L.push('# Calibration results: ' + meta.name);
  L.push('');
  L.push('Status: ' + status + '. Games played: ' + summary.games + '. Round: ' + (meta.round || 'none') + '. Started ' + meta.started + '.');
  L.push('Seed `' + meta.seed + '`, ply cap ' + meta.plyCap + ', label depth ' + LABEL_DEPTH + ', bots.json sha256 `' + meta.botsHash.slice(0, 12) + '` (the roster used is saved here as bots.json). Positions: ' + (meta.heldOut ? 'the 5 held out' : 'the 20 start positions') + ', both colors.');
  L.push('Engines open at most at once: ' + engines + ' (limit 2). Bot searches cut short by the safety cap: ' + summary.cappedSearches + ' (must be 0).');
  L.push('Average loss is per bot move in centipawns at depth 12. "Clamped" counts each move at most ' + LOSS_CLAMP + ' (this is the figure T05 compares); "unclamped" counts a mate-sized blunder at its full size.');
  L.push('Hang mark: the coach\'s own `hang` tag on the bot\'s move. "Line-based" is the earlier reading (the opponent\'s best line starts with a capture netting 3 or more, and the bot\'s evaluation fell 200 or more). Threat, trade and exchange are other coach tags; they do not count toward the mark.');
  L.push('');
  L.push('## Marks (T04)');
  L.push('');
  for (const [k, m] of Object.entries(evalMarks.marks)) L.push('- ' + (m.ok === true ? 'MET' : m.ok === false ? 'NOT MET' : 'not judged') + ': ' + m.text + ' (' + k + ')');
  L.push('- Overall: ' + evalMarks.status);
  L.push('');
  L.push('## Pairs');
  L.push('');
  L.push('| Pair | Games | Score (strong bot) | W | D | Cap draws | L | Avg plies | Strong avg loss (clamped / unclamped) | Weak avg loss (clamped / unclamped) | Strong hang games (coach tag) | Weak hang games (coach tag) | Strong line-based | Strong threat | Strong trade | Strong exchange |');
  L.push('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const p of summary.pairs) L.push('| ' + p.key + ' | ' + p.games + ' | ' + pct(p.score) + ' | ' + p.hiWins + ' | ' + p.draws + ' | ' + p.capDraws + ' | ' + p.hiLosses + ' | ' + p.avgPlies.toFixed(0) + ' | ' + p.hiAvgLoss.toFixed(0) + ' / ' + p.hiAvgLossUnclamped.toFixed(0) + ' | ' + p.loAvgLoss.toFixed(0) + ' / ' + p.loAvgLossUnclamped.toFixed(0) + ' | ' + p.hiHangGames + ' | ' + p.loHangGames + ' | ' + p.side.hi.lineHangGames + ' | ' + p.side.hi.threatGames + ' | ' + p.side.hi.tradeGames + ' | ' + p.side.hi.exchangeGames + ' |');
  L.push('');
  L.push('Cap draws are games that hit the ply cap; they score half a point and are shown apart from real draws.');
  L.push('');
  L.push('## Bots (over every game in this run)');
  L.push('');
  L.push('| Bot | Games | Moves | Avg loss clamped | Avg loss unclamped | Hang games (coach tag) | Line-based | Threat games | Trade games | Exchange games | Mate-in-1 chances | Missed | Miss rate |');
  L.push('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const b of summary.bots) L.push('| ' + b.id + ' | ' + b.games + ' | ' + b.moves + ' | ' + b.avgLoss.toFixed(0) + ' | ' + b.avgLossUnclamped.toFixed(0) + ' | ' + b.hangGames + ' | ' + b.lineHangGames + ' | ' + b.threatGames + ' | ' + b.tradeGames + ' | ' + b.exchangeGames + ' | ' + b.mate1Chances + ' | ' + b.mate1Missed + ' | ' + pct(b.mate1MissRate) + ' |');
  L.push('');
  L.push('## Label rates (the coach\'s tags on bot moves, good and bad: moves per 100 bot moves, then [games with at least one])');
  L.push('');
  const tags = [...new Set(summary.bots.flatMap((b) => Object.keys(b.tags)))].sort();
  if (tags.length) {
    L.push('| Bot | ' + tags.join(' | ') + ' |');
    L.push('|---|' + tags.map(() => '---').join('|') + '|');
    for (const b of summary.bots) L.push('| ' + b.id + ' | ' + tags.map((t) => (b.moves ? (100 * (b.tags[t] || 0) / b.moves).toFixed(1) : '0') + ' [' + (b.tagGames[t] || 0) + ']').join(' | ') + ' |');
  } else {
    L.push('No flagged moves yet.');
  }
  L.push('');
  L.push('Every game with its moves and per-move labels is in `games.jsonl` (kept gzipped outside the repo from now on).');
  return L.join('\n') + '\n';
}

function csvOf(summary) {
  const rows = ['pair,games,score,wins,draws,cap_draws,losses,avg_plies,strong_avg_loss_clamped,strong_avg_loss_unclamped,weak_avg_loss_clamped,weak_avg_loss_unclamped,strong_hang_games_coach_tag,weak_hang_games_coach_tag,strong_line_based,strong_threat,strong_trade,strong_exchange'];
  for (const p of summary.pairs) rows.push([p.key.replace(' v ', '-v-'), p.games, p.score.toFixed(4), p.hiWins, p.draws, p.capDraws, p.hiLosses, p.avgPlies.toFixed(1), p.hiAvgLoss.toFixed(1), p.hiAvgLossUnclamped.toFixed(1), p.loAvgLoss.toFixed(1), p.loAvgLossUnclamped.toFixed(1), p.hiHangGames, p.loHangGames, p.side.hi.lineHangGames, p.side.hi.threatGames, p.side.hi.tradeGames, p.side.hi.exchangeGames].join(','));
  rows.push('');
  rows.push('bot,games,moves,avg_loss_clamped,avg_loss_unclamped,hang_games_coach_tag,line_based_hang_games,threat_games,trade_games,exchange_games,mate1_chances,mate1_missed,mate1_miss_rate');
  for (const b of summary.bots) rows.push([b.id, b.games, b.moves, b.avgLoss.toFixed(1), b.avgLossUnclamped.toFixed(1), b.hangGames, b.lineHangGames, b.threatGames, b.tradeGames, b.exchangeGames, b.mate1Chances, b.mate1Missed, b.mate1MissRate === null ? '' : b.mate1MissRate.toFixed(4)].join(','));
  return rows.join('\n') + '\n';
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
  const o = { pairs: ['400:200', '200:100', '300:200'], name: null, round: null, maxMinutes: 240, maxGames: Infinity, plyCap: 300, seed: 't04', heldOut: false, resume: false, newSitting: false, bots: null, positions: null, stopFile: null, lastRun: null, resultsDir: null, sittingFile: null };
  const need = (i) => { if (i + 1 >= argv.length) throw new Error(argv[i] + ' needs a value'); return argv[i + 1]; };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--pairs') o.pairs = need(i++).split(',').filter(Boolean);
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
  if (!(Number.isInteger(o.round) && o.round >= 1 && o.round <= SITTING_ROUNDS)) throw new Error('--round is required and must be 1, 2 or 3 (at most 3 tuning rounds a sitting)');
  if (!(o.maxMinutes > 0) || !(o.maxGames > 0) || !(o.plyCap >= 4)) throw new Error('--max-minutes, --max-games and --ply-cap must be positive numbers');
  if (o.resume && !o.name) throw new Error('--resume needs --name');
  if (o.resume && o.newSitting) throw new Error('--resume and --new-sitting do not go together');
  for (const p of o.pairs) if (!/^\d+:\d+$/.test(p)) throw new Error('bad pair ' + p + ' (use 400:200)');
  return o;
}

const idOf = (rating) => 'b' + String(rating).padStart(4, '0');
const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, '').replace('T', '-');
const sha = (text) => createHash('sha256').update(text).digest('hex');
const fileHash = (relative) => sha(readFileSync(ROOT + relative));

// The code and data a run depends on. A resume must see the same ones.
export function fingerprint(positionsText, botsText, pairs) {
  return {
    botsHash: sha(botsText),
    positionsHash: sha(positionsText),
    botsJs: fileHash('site/js/core/bots.js'),
    whyJs: fileHash('site/js/why.js'),
    matchMjs: fileHash('scripts/lib/match.mjs'),
    calibrateMjs: fileHash('scripts/calibrate.mjs'),
    pairs,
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
  const print = fingerprint(positionsText, botsText, opts.pairs);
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
  const schedule = [];
  for (const pr of opts.pairs) {
    const [hiR, loR] = pr.split(':').map(Number);
    const hi = roster.byId[idOf(hiR)];
    const lo = roster.byId[idOf(loR)];
    if (!hi || !lo) throw new Error('no bot for pair ' + pr);
    for (const pos of positions) for (const hiColor of ['w', 'b']) schedule.push({ id: hi.id + '-' + lo.id + '/' + pos.id + '/' + hiColor, hi, lo, pos, hiColor });
  }

  // The sitting record: refuse a 4th round, and count minutes across the sitting.
  let record = existsSync(sittingFile) ? JSON.parse(readFileSync(sittingFile, 'utf8')) : null;
  if (!opts.resume) {
    if (opts.newSitting && record) {
      const old = sittingFile.replace(/sitting\.json$/, 'sitting-' + record.sitting + '.json');
      if (existsSync(old)) throw new Error(old + ' already exists');
      writeFileSync(old, JSON.stringify(record, null, 2) + '\n');
      record = { sitting: record.sitting + 1, rounds: [] };
    }
    record = sittingAfter(record, opts.round, name, new Date().toISOString());
  } else {
    if (!record || !record.rounds.some((r) => r.name === name)) throw new Error('the sitting record has no run called ' + name + ' to resume');
  }
  const otherMinutes = sittingMinutes(record, name);

  mkdirSync(dir, { recursive: true });
  mkdirSync(lastRun.replace(/[\\/][^\\/]*$/, ''), { recursive: true });

  let meta = { name, round: opts.round, started: new Date().toISOString(), seed: opts.seed, plyCap: opts.plyCap, heldOut: !!opts.heldOut, ...print, minutesUsed: 0 };
  let done = [];
  if (opts.resume) {
    const old = JSON.parse(readFileSync(metaFile, 'utf8'));
    const bad = fingerprintProblems(old, print);
    if (bad.length) throw new Error('cannot resume: ' + bad.join(', ') + ' changed since this run began; start a new run instead');
    if (old.seed !== opts.seed || old.plyCap !== opts.plyCap || old.heldOut !== !!opts.heldOut) throw new Error('--seed, --ply-cap and --held-out must match the run being resumed');
    if (old.round !== opts.round) throw new Error('--round must match the run being resumed (' + old.round + ')');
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
    const summary = summarize(games);
    const ev = evaluateMarks(summary);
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
      const rec = { id: job.id, hi: job.hi.id, lo: job.lo.id, pos: job.pos.id, hiColor: job.hiColor, seed, result: g.result, reason: g.reason, plies: g.plies, capDraw, cappedSearches: g.cappedSearches, hiPoints, moves: g.moves, mv, ms: Date.now() - t0 };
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
    code = r.exit;
  } catch (e) {
    console.error('calibrate: ' + e.message);
  }
  process.exit(code);
}
