// The 28 bots and how each one picks a move. Works in the page and in Node.
//
//   random (100 to 300)  no engine: seeded random legal moves, weighted toward captures
//   tuned  (400 to 1300) one bot search (MultiPV, the bot's node budget), then chess.js
//                        labels on every legal move, then a pick by the bot's profile.
//                        No strength limit is sent for these.
//   engine (1400 to 2800) the engine's own limiter: limitElo = the rating, MultiPV 1,
//                        the bot's node budget.
//
// A bot's choice comes from rngFor(gameSeed, ply), so a resumed game repeats the
// same random and tuned choices. The engine's limiter above 1320 may not repeat
// exactly (PRD 6.2).
//
// The profile numbers in data/bots.json are STARTING values. T04 and T05 tune them.
import { Chess } from '../../vendor/chess.js';
import { rngFor, pickWeighted } from './rng.js';

const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const KINDS = ['random', 'tuned', 'engine'];
export const MISTAKE_KINDS = ['hangs', 'mate1', 'fork', 'pin'];
const SCORE_CLAMP = 1500; // centipawns; a mate and a huge lead count the same in a pick

// ---- The roster ----

// "Takes its time and plays safe, simple moves." from two style words.
export function howItPlays(styles, words) {
  const a = words[styles[0]];
  const b = words[styles[1]];
  return a[0].toUpperCase() + a.slice(1) + ' and ' + b + '.';
}

// Checks the shape of bots.json and returns { bots, byId, tiers, styleWords }.
// Throws a plain message on the first problem, so a bad data file never loads half-way.
export function parseBots(data) {
  const fail = (m) => { throw new Error('bots.json: ' + m); };
  if (!data || !Array.isArray(data.bots) || data.bots.length !== 28) fail('needs 28 bots');
  const words = data.styleWords || {};
  const byId = {};
  data.bots.forEach((b, i) => {
    const rating = 100 * (i + 1);
    if (b.rating !== rating) fail('bot ' + (i + 1) + ' should be rated ' + rating);
    if (b.id !== 'b' + String(rating).padStart(4, '0')) fail('bad id ' + b.id);
    if (typeof b.name !== 'string' || !b.name) fail(b.id + ' has no name');
    if (!Array.isArray(b.styles) || b.styles.length !== 2 || !words[b.styles[0]] || !words[b.styles[1]]) fail(b.id + ' needs two known style words');
    if (b.how !== howItPlays(b.styles, words)) fail(b.id + ' how-it-plays line does not match its style words');
    const want = rating <= 300 ? 'random' : rating <= 1300 ? 'tuned' : 'engine';
    if (b.kind !== want || !KINDS.includes(b.kind)) fail(b.id + ' should be kind ' + want);
    if (!(b.pauseMs >= 0)) fail(b.id + ' needs pauseMs');
    if (b.kind !== 'random' && !(b.nodes >= 1 && b.capMs > 0)) fail(b.id + ' needs nodes and capMs');
    if (b.kind !== 'engine' && (!b.profile || !(b.profile.capturePull >= 0))) fail(b.id + ' needs a profile');
    if (b.kind === 'tuned') {
      const p = b.profile;
      if (!(p.candidates >= 1 && p.candidates <= 8) || !(p.temperature > 0) || !(p.mistakeChance >= 0 && p.mistakeChance <= 1)) fail(b.id + ' profile out of range');
      for (const k of Object.keys(p.mistakeKinds || {})) if (!MISTAKE_KINDS.includes(k)) fail(b.id + ' unknown mistake kind ' + k);
    }
    byId[b.id] = b;
  });
  return { bots: data.bots, byId, tiers: data.tiers || [], styleWords: words };
}

// In the page. `readJson` lets Node pass its own reader (fetch cannot open a file path there).
export async function loadBots(readJson) {
  const url = new URL('../../data/bots.json', import.meta.url);
  const data = readJson ? await readJson(url) : await (await fetch(url)).json();
  return parseBots(data);
}

// ---- Labels on a move (chess.js) ----

const uciOf = (m) => m.from + m.to + (m.promotion || '');
const other = (c) => (c === 'w' ? 'b' : 'w');
const KNIGHT_STEPS = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const ROOK_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const BISHOP_DIRS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const sq = (f, r) => 'abcdefgh'[f] + (r + 1);
const onBoard = (f, r) => f >= 0 && f < 8 && r >= 0 && r < 8;

// Pins against `us` by `opp` sliders: a set of "pinnedSquare>sliderSquare" keys.
// Absolute (the piece shields the king) or relative (it shields something worth more).
// A slider that `us` can capture does not count.
function pinsAgainst(c, us, opp) {
  const out = new Set();
  for (const row of c.board()) {
    for (const s of row) {
      if (!s || s.color !== opp || (s.type !== 'b' && s.type !== 'r' && s.type !== 'q')) continue;
      const f0 = s.square.charCodeAt(0) - 97;
      const r0 = parseInt(s.square[1], 10) - 1;
      const dirs = s.type === 'b' ? BISHOP_DIRS : s.type === 'r' ? ROOK_DIRS : ROOK_DIRS.concat(BISHOP_DIRS);
      let attacked = null;
      for (const [df, dr] of dirs) {
        let f = f0 + df;
        let r = r0 + dr;
        let first = null;
        while (onBoard(f, r)) {
          const p = c.get(sq(f, r));
          if (p) {
            if (p.color !== us) break;
            if (!first) first = { p, at: sq(f, r) };
            else {
              const shield = first.p.type !== 'p' && first.p.type !== 'k';
              if (shield && (p.type === 'k' || VALUE[p.type] > VALUE[first.p.type])) {
                if (attacked === null) attacked = c.attackers(s.square, us).length > 0;
                if (!attacked) out.add(first.at + '>' + s.square);
              }
              break;
            }
          }
          f += df;
          r += dr;
        }
      }
    }
  }
  return out;
}

// After `us` moved, can `opp` hang us a piece? A capture of a knight, bishop, rook or
// queen that wins at least 2 points (the piece, less the capturer if we can recapture).
function hangsPiece(c, us, replies) {
  for (const m of replies) {
    if (!m.captured || m.captured === 'p') continue;
    const defended = c.attackers(m.to, us).length > 0;
    const net = VALUE[m.captured] - (defended ? VALUE[m.piece] : 0);
    if (net >= 2) return true;
  }
  return false;
}

// After `us` moved, can `opp` fork with a knight or pawn move: a safe piece that attacks
// two targets (the king, or a piece that is worth more than the forker or is undefended)?
function allowsFork(c, us, opp, replies) {
  for (const m of replies) {
    if (m.piece !== 'n' && m.piece !== 'p') continue;
    c.move(m);
    try {
      const f = m.to.charCodeAt(0) - 97;
      const r = parseInt(m.to[1], 10) - 1;
      const steps = m.piece === 'n' ? KNIGHT_STEPS : opp === 'w' ? [[-1, 1], [1, 1]] : [[-1, -1], [1, -1]];
      let hits = 0;
      for (const [df, dr] of steps) {
        if (!onBoard(f + df, r + dr)) continue;
        const sqr = sq(f + df, r + dr);
        const p = c.get(sqr);
        if (!p || p.color !== us || p.type === 'p') continue;
        if (p.type === 'k' || VALUE[p.type] > VALUE[m.piece] || c.attackers(sqr, us).length === 0) hits++;
      }
      if (hits >= 2) {
        const guards = c.attackers(m.to, us);
        const safe = guards.length === 0 ||
          (guards.every((g) => VALUE[c.get(g).type] > VALUE[m.piece]) && c.attackers(m.to, opp).length > 0);
        if (safe) return true;
      }
    } finally {
      c.undo();
    }
  }
  return false;
}

// Labels every legal move of the side to move in `fen`:
// { [uci]: { san, capture, hangs, mate1, fork, pin } }. The labels describe the
// position AFTER the move: it leaves a piece to be won, allows mate in 1, allows a
// knight or pawn fork, or walks into a new pin.
export function labelMoves(fen) {
  const c = new Chess(fen);
  const us = c.turn();
  const opp = other(us);
  const pinsBefore = pinsAgainst(c, us, opp);
  const out = {};
  for (const m of c.moves({ verbose: true })) {
    c.move(m);
    const label = { san: m.san, capture: !!m.captured, hangs: false, mate1: false, fork: false, pin: false };
    if (!c.isCheckmate() && !c.isDraw()) {
      const replies = c.moves({ verbose: true });
      label.mate1 = replies.some((r) => r.san.endsWith('#'));
      label.hangs = hangsPiece(c, us, replies);
      label.fork = allowsFork(c, us, opp, replies);
      for (const key of pinsAgainst(c, us, opp)) {
        if (!pinsBefore.has(key)) { label.pin = true; break; }
      }
    }
    c.undo();
    out[uciOf(m)] = label;
  }
  return out;
}

// ---- Picking ----

const clampScore = (s) => {
  if (!s) return 0;
  const v = s.mate !== undefined ? (s.mate > 0 ? 10000 : -10000) : s.cp;
  return Math.max(-SCORE_CLAMP, Math.min(SCORE_CLAMP, v));
};

// The options for engine.search for this bot. Tuned bots carry NO limitElo; engine bots
// carry the rating. Used by chooseMove and by the tests.
export function searchOptions(bot) {
  if (bot.kind === 'engine') return { nodes: bot.nodes, multipv: 1, capMs: bot.capMs, limitElo: bot.rating, kind: 'bot' };
  if (bot.kind === 'tuned') return { nodes: bot.nodes, multipv: bot.profile.candidates, capMs: bot.capMs, kind: 'bot' };
  return null;
}

function result(m, how) {
  return { uci: uciOf(m), san: m.san, from: m.from, to: m.to, promotion: m.promotion || null, how };
}

function pickRandom(moves, bot, rng) {
  const pull = bot.profile.capturePull;
  const i = pickWeighted(moves.map((m) => (m.captured ? 1 + pull : 1)), rng);
  return result(moves[i], 'random');
}

function pickTuned(bot, fen, moves, lines, rng) {
  const p = bot.profile;
  const byUci = new Map(moves.map((m) => [uciOf(m), m]));
  const labels = labelMoves(fen);
  const best = lines.length ? clampScore(lines[0].score) : 0;
  const legalLines = lines.slice(0, p.candidates).filter((l) => l.pv.length && byUci.has(l.pv[0]));
  const cands = (legalLines.length ? legalLines : moves.map((m) => ({ pv: [uciOf(m)], score: null })))
    .map((l) => ({ uci: l.pv[0], loss: legalLines.length ? Math.max(0, best - clampScore(l.score)) : 0 }));
  const engineBest = cands[0].uci;

  // A deliberate mistake: a move with one of the bot's allowed mistake labels (never the engine's best move).
  const draw = rng();
  if (draw < p.mistakeChance) {
    const kinds = Object.keys(p.mistakeKinds).filter((k) => Object.keys(labels).some((u) => u !== engineBest && labels[u][k]));
    if (kinds.length) {
      const kind = kinds[pickWeighted(kinds.map((k) => p.mistakeKinds[k]), rng)];
      const pool = Object.keys(labels).filter((u) => u !== engineBest && labels[u][kind]);
      const i = pickWeighted(pool.map((u) => (labels[u].capture ? 1 + p.capturePull : 1)), rng);
      return result(byUci.get(pool[i]), 'mistake');
    }
  }

  // A normal pick among the engine's candidates, by how much each loses, with the labels the bot can see.
  let pool = cands;
  const without = (bad) => { const f = pool.filter((x) => !bad(labels[x.uci])); if (f.length) pool = f; };
  if (p.seesThreats) without((l) => l.hangs || l.mate1);
  if (p.seesTwoMove) without((l) => l.fork);
  const i = pickWeighted(pool.map((x) => Math.exp(-x.loss / p.temperature) * (labels[x.uci].capture ? 1 + p.capturePull : 1)), rng);
  return result(byUci.get(pool[i].uci), 'normal');
}

// One bot move. `engine` is a createEngine() object (only `search` is used).
// Returns { uci, san, from, to, promotion, how } or null when the game is over.
// `ply` is the number of half-moves played so far; (seed, ply) fixes the random choices.
export async function chooseMove(bot, { fen, seed, ply, engine }) {
  const c = new Chess(fen);
  const moves = c.moves({ verbose: true });
  if (!moves.length) return null;
  if (moves.length === 1) return result(moves[0], 'only move');
  const rng = rngFor(seed, ply);
  if (bot.kind === 'random') return pickRandom(moves, bot, rng);
  const r = await engine.search(fen, searchOptions(bot));
  if (bot.kind === 'engine') {
    const m = moves.find((x) => uciOf(x) === r.best);
    if (!m) throw new Error('The engine gave no legal move');
    return result(m, 'engine');
  }
  return pickTuned(bot, fen, moves, r.lines, rng);
}
