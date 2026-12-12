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
// minReplyMs (in bots.json) is the MINIMUM TOTAL REPLY TIME from his move to the bot's
// move: 700 ms for the bots up to 1900, 0 above. The page waits out whatever the
// bot's own search did not already use (PLAN 2.7). It is not a pause added on top.
//
// The profile numbers in data/bots.json are STARTING values. T04 and T05 tune them.
import { Chess } from '../../vendor/chess.js';
import { rngFor, pickWeighted } from './rng.js';

const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const KINDS = ['random', 'tuned', 'engine'];
export const MISTAKE_KINDS = ['hangs', 'mate1', 'fork', 'pin', 'pinNext', 'discovered'];
const SCORE_CLAMP = 3000; // centipawns only (a won game still shows its gaps); a mate always ranks above any of these (see clampScore)
const SOUND_LOSS = 100; // a candidate that loses less than this (centipawns) is sound: never filtered out, never a mistake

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
    if (!(b.minReplyMs >= 0)) fail(b.id + ' needs minReplyMs');
    if (!data.tiers || !data.tiers.some((t) => t.id === b.tier && rating >= t.from && rating <= t.to)) fail(b.id + ' needs a tier that holds its rating');
    if (!Array.isArray(b.openings)) fail(b.id + ' needs an openings list');
    if (b.kind !== 'random' && !(b.nodes >= 1 && b.capMs > 0)) fail(b.id + ' needs nodes and capMs');
    if (b.kind !== 'engine' && (!b.profile || !(b.profile.capturePull >= 0))) fail(b.id + ' needs a profile');
    if (b.kind === 'tuned') {
      const p = b.profile;
      if (!(p.candidates >= 4 && p.candidates <= 8) || !(p.temperature > 0) || !(p.mistakeChance >= 0 && p.mistakeChance <= 1)) fail(b.id + ' profile out of range');
      if (typeof p.seesThreats !== 'boolean' || typeof p.seesTwoMove !== 'boolean') fail(b.id + ' seesThreats and seesTwoMove must be true or false');
      if (!p.mistakeKinds || typeof p.mistakeKinds !== 'object' || Array.isArray(p.mistakeKinds)) fail(b.id + ' needs mistakeKinds');
      for (const [k, w] of Object.entries(p.mistakeKinds)) {
        if (!MISTAKE_KINDS.includes(k)) fail(b.id + ' unknown mistake kind ' + k);
        if (typeof w !== 'number' || !Number.isFinite(w) || w < 0) fail(b.id + ' mistake weight for ' + k + ' must be a number, 0 or more');
      }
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

// Pins against `us` by `opp` sliders: a set of "pinnedSquare>behindSquare" keys (the pinned
// piece and the piece it shields), so a pinner that slides along the same line is the same pin.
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
          const at = sq(f, r);
          const p = c.get(at);
          if (p) {
            if (p.color !== us) break;
            if (!first) first = { p, at };
            else {
              const shield = first.p.type !== 'p' && first.p.type !== 'k';
              if (shield && (p.type === 'k' || VALUE[p.type] > VALUE[first.p.type])) {
                if (attacked === null) attacked = c.attackers(s.square, us).length > 0;
                if (!attacked) out.add(first.at + '>' + at);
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

// After `us` moved (a move that itself won `ownGain` points: what it captured, plus a
// promotion), can `opp` win a piece? A capture of a knight, bishop, rook or queen whose
// net (the piece, less the capturer if we can recapture, less `ownGain`) is at least 3,
// the same threshold the coach uses (why.js). So an equal trade, a queen trade, or NxQ
// with a pawn recapture is not a hang.
function hangsPiece(c, us, replies, ownGain) {
  for (const m of replies) {
    if (!m.captured || m.captured === 'p') continue;
    const defended = canRecapture(c, m);
    const net = VALUE[m.captured] - (defended ? VALUE[m.piece] : 0) - ownGain;
    if (net >= 3) return true;
  }
  return false;
}

// After `opp` plays the capture `m`, can `us` legally take back on that square? A guard that
// is pinned (or would leave its king in check) cannot, so it does not count as defending.
function canRecapture(c, m) {
  c.move(m);
  try {
    return c.moves({ verbose: true }).some((x) => x.to === m.to && x.captured);
  } finally {
    c.undo();
  }
}

// Every open line from an opp slider to one of our targets: the king, or any piece worth 3 or
// more (the coach counts the same, why.js). A Map "slider>target" -> true when the attack is
// worth making now (the target is the king, is worth more than the slider, or has no guard).
// The line counts even when it is not worth making, so a line that was already open is never
// "new" just because a gate move took away a guard (S5).
function sliderLines(c, us, opp) {
  const out = new Map();
  for (const row of c.board()) {
    for (const s of row) {
      if (!s || s.color !== opp || (s.type !== 'b' && s.type !== 'r' && s.type !== 'q')) continue;
      const f0 = s.square.charCodeAt(0) - 97;
      const r0 = parseInt(s.square[1], 10) - 1;
      const dirs = s.type === 'b' ? BISHOP_DIRS : s.type === 'r' ? ROOK_DIRS : ROOK_DIRS.concat(BISHOP_DIRS);
      for (const [df, dr] of dirs) {
        let f = f0 + df;
        let r = r0 + dr;
        while (onBoard(f, r)) {
          const at = sq(f, r);
          const p = c.get(at);
          if (p) {
            if (p.color === us && (p.type === 'k' || VALUE[p.type] >= 3)) {
              out.set(s.square + '>' + at, p.type === 'k' || VALUE[p.type] > VALUE[s.type] || c.attackers(at, us).length === 0);
            }
            break;
          }
          f += df;
          r += dr;
        }
      }
    }
  }
  return out;
}

// Squares of opp pieces that stand alone between an opp slider and one of our targets (the
// king, or any piece worth 3 or more): only a move from one of these can discover an attack.
function blockers(c, us, opp) {
  const out = new Set();
  for (const row of c.board()) {
    for (const s of row) {
      if (!s || s.color !== opp || (s.type !== 'b' && s.type !== 'r' && s.type !== 'q')) continue;
      const f0 = s.square.charCodeAt(0) - 97;
      const r0 = parseInt(s.square[1], 10) - 1;
      const dirs = s.type === 'b' ? BISHOP_DIRS : s.type === 'r' ? ROOK_DIRS : ROOK_DIRS.concat(BISHOP_DIRS);
      for (const [df, dr] of dirs) {
        let f = f0 + df;
        let r = r0 + dr;
        let first = null;
        while (onBoard(f, r)) {
          const at = sq(f, r);
          const p = c.get(at);
          if (p) {
            if (!first) {
              if (p.color !== opp) break;
              first = at;
            } else {
              if (p.color === us && (p.type === 'k' || VALUE[p.type] >= 3)) out.add(first);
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

// After `us` moved, can `opp` move a piece so that ANOTHER opp slider newly attacks our
// king, or any piece worth 3 or more that is worth attacking (a discovered check or attack)?
function allowsDiscovered(c, us, opp, replies) {
  const gates = blockers(c, us, opp);
  if (!gates.size) return false;
  const before = sliderLines(c, us, opp);
  for (const m of replies) {
    if (!gates.has(m.from)) continue;
    c.move(m);
    try {
      for (const [key, worth] of sliderLines(c, us, opp)) {
        if (worth && !before.has(key) && key.slice(0, 2) !== m.to) return true;
      }
    } finally {
      c.undo();
    }
  }
  return false;
}

// Squares where an opp slider would pin one of our pieces: in line with a piece of ours
// that has the king (or something worth more) right behind it. 1 = a rook line, 2 = a
// bishop line. Lets allowsPinNext skip the many slider moves that cannot make a pin.
function pinLanes(c, us) {
  const lanes = new Map();
  for (const row of c.board()) {
    for (const s of row) {
      if (!s || s.color !== us || s.type === 'p' || s.type === 'k') continue;
      const f0 = s.square.charCodeAt(0) - 97;
      const r0 = parseInt(s.square[1], 10) - 1;
      for (const [df, dr] of ROOK_DIRS.concat(BISHOP_DIRS)) {
        let f = f0 - df;
        let r = r0 - dr;
        let behind = null;
        while (onBoard(f, r)) {
          const p = c.get(sq(f, r));
          if (p) { behind = p; break; }
          f -= df;
          r -= dr;
        }
        if (!behind || behind.color !== us || !(behind.type === 'k' || VALUE[behind.type] > VALUE[s.type])) continue;
        const bit = df === 0 || dr === 0 ? 1 : 2;
        f = f0 + df;
        r = r0 + dr;
        while (onBoard(f, r)) {
          const at = sq(f, r);
          lanes.set(at, (lanes.get(at) || 0) | bit);
          if (c.get(at)) break;
          f += df;
          r += dr;
        }
      }
    }
  }
  return lanes;
}

// After `us` moved, can `opp` play a slider move that makes a NEW pin next (one not
// there now)? `pinsNow` is the set of pins right after our move.
function allowsPinNext(c, us, opp, replies, pinsNow) {
  const lanes = pinLanes(c, us);
  if (!lanes.size) return false;
  for (const m of replies) {
    const mask = m.piece === 'r' ? 1 : m.piece === 'b' ? 2 : m.piece === 'q' ? 3 : 0;
    if (!(mask & (lanes.get(m.to) || 0))) continue;
    c.move(m);
    try {
      for (const key of pinsAgainst(c, us, opp)) if (!pinsNow.has(key)) return true;
    } finally {
      c.undo();
    }
  }
  return false;
}

// After `us` moved, can `opp` fork with a knight or pawn move: a safe piece that attacks
// two targets (the king, or a piece that is worth more than the forker or is undefended)?
// Read from the board as it stands (the move is not played), so it is quick.
function allowsFork(c, us, opp, replies) {
  for (const m of replies) {
    if ((m.piece !== 'n' && m.piece !== 'p') || m.promotion) continue;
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
    if (hits < 2) continue;
    const guards = c.attackers(m.to, us);
    const safe = guards.length === 0 ||
      (guards.every((g) => VALUE[c.get(g).type] > VALUE[m.piece]) && c.attackers(m.to, opp).some((a) => a !== m.from));
    if (safe) return true;
  }
  return false;
}

// Labels every legal move of the side to move in `fen`:
// { [uci]: { san, capture, hangs, mate1, fork, pin, pinNext, discovered } }. The labels
// describe the position AFTER the move: it leaves a piece to be won (net of what the
// move itself captured), allows mate in 1, allows a knight or pawn fork, walks into a
// new pin, allows a slider move that pins next, or allows a discovered check or attack.
export function labelMoves(fen) {
  const c = new Chess(fen);
  const us = c.turn();
  const opp = other(us);
  const pinsBefore = pinsAgainst(c, us, opp);
  const out = {};
  for (const m of c.moves({ verbose: true })) {
    c.move(m);
    const label = { san: m.san, capture: !!m.captured, hangs: false, mate1: false, fork: false, pin: false, pinNext: false, discovered: false };
    const ownGain = (m.captured ? VALUE[m.captured] : 0) + (m.promotion ? VALUE[m.promotion] - 1 : 0);
    if (!c.isCheckmate() && !c.isDraw()) {
      const replies = c.moves({ verbose: true });
      label.mate1 = replies.some((r) => r.san.endsWith('#'));
      label.hangs = hangsPiece(c, us, replies, ownGain);
      label.fork = allowsFork(c, us, opp, replies);
      const pinsNow = pinsAgainst(c, us, opp);
      for (const key of pinsNow) {
        if (!pinsBefore.has(key)) { label.pin = true; break; }
      }
      label.pinNext = allowsPinNext(c, us, opp, replies, pinsNow);
      label.discovered = allowsDiscovered(c, us, opp, replies);
    }
    c.undo();
    out[uciOf(m)] = label;
  }
  return out;
}

// ---- Picking ----

// A score as one number for ranking. Centipawns are clamped to +-3000. A mate in N is
// 10000 - 300 N (never below 3100), and the mirror when we are the ones mated, so any
// mate outranks any centipawn score and each move of speed is worth 300 points: the
// pick plays the quickest mate it sees instead of drifting among winning moves.
const clampScore = (s) => {
  if (!s) return 0;
  if (s.mate !== undefined) {
    const v = Math.max(SCORE_CLAMP + 100, 10000 - 300 * Math.abs(s.mate));
    return s.mate > 0 ? v : -v;
  }
  return Math.max(-SCORE_CLAMP, Math.min(SCORE_CLAMP, s.cp));
};

// The options for engine.search for this bot. Tuned bots carry NO limitElo; engine bots
// carry the rating. Used by chooseMove and by the tests.
export function searchOptions(bot) {
  if (bot.kind === 'engine') return { nodes: bot.nodes, multipv: 1, capMs: bot.capMs, limitElo: bot.rating, kind: 'bot' };
  if (bot.kind === 'tuned') return { nodes: bot.nodes, multipv: bot.profile.candidates, capMs: bot.capMs, kind: 'bot' };
  return null;
}

// `how` says why: 'random', 'normal', 'mistake' (then `mistakeKind` names the kind the
// picker chose), 'engine' or 'only move'. `capped` is true when the engine's safety cap
// ended the search early (such a search does not repeat exactly).
function result(m, how, extra) {
  return { uci: uciOf(m), san: m.san, from: m.from, to: m.to, promotion: m.promotion || null, how, mistakeKind: null, capped: false, ...extra };
}

function pickRandom(moves, bot, rng) {
  const pull = bot.profile.capturePull;
  const i = pickWeighted(moves.map((m) => (m.captured ? 1 + pull : 1)), rng);
  return result(moves[i], 'random');
}

function pickTuned(bot, fen, moves, r, rng) {
  const lines = r.lines || [];
  const p = bot.profile;
  const byUci = new Map(moves.map((m) => [uciOf(m), m]));
  const labels = labelMoves(fen);
  const best = lines.length ? clampScore(lines[0].score) : 0;
  const legalLines = lines.slice(0, p.candidates).filter((l) => l.pv.length && byUci.has(l.pv[0]));
  // No usable line (a search cut off before it reported): the engine's own best move, else every legal move.
  const fallback = r.best && byUci.has(r.best) ? [{ pv: [r.best], score: null }] : moves.map((m) => ({ pv: [uciOf(m)], score: null }));
  const cands = (legalLines.length ? legalLines : fallback)
    .map((l) => ({ uci: l.pv[0], loss: legalLines.length ? Math.max(0, best - clampScore(l.score)) : 0 }));
  const capped = !!r.capped;
  const engineBest = cands[0].uci;
  // Candidates the engine says lose under SOUND_LOSS are sound whatever the labels say (a
  // queen sacrifice that mates is labeled "hangs"). Without engine lines the losses are
  // unknown, so nothing counts as sound.
  const sound = new Set(legalLines.length ? cands.filter((x) => x.loss < SOUND_LOSS).map((x) => x.uci) : []);

  // A deliberate mistake: a move with one of the bot's allowed mistake labels (never the engine's best move,
  // and never a sound candidate).
  const draw = rng();
  if (draw < p.mistakeChance) {
    const isMistake = (u, k) => u !== engineBest && labels[u][k] && !sound.has(u);
    const kinds = Object.keys(p.mistakeKinds).filter((k) => p.mistakeKinds[k] > 0 && Object.keys(labels).some((u) => isMistake(u, k)));
    if (kinds.length) {
      const kind = kinds[pickWeighted(kinds.map((k) => p.mistakeKinds[k]), rng)];
      const pool = Object.keys(labels).filter((u) => isMistake(u, kind));
      const i = pickWeighted(pool.map((u) => (labels[u].capture ? 1 + p.capturePull : 1)), rng);
      return result(byUci.get(pool[i]), 'mistake', { mistakeKind: kind, capped });
    }
  }

  // A normal pick among the engine's candidates, by how much each loses, with the labels the bot can see.
  let pool = cands;
  const without = (bad) => { const f = pool.filter((x) => sound.has(x.uci) || !bad(labels[x.uci])); if (f.length) pool = f; };
  if (p.seesThreats) without((l) => l.hangs || l.mate1);
  if (p.seesTwoMove) without((l) => l.fork);
  const i = pickWeighted(pool.map((x) => Math.exp(-x.loss / p.temperature) * (labels[x.uci].capture ? 1 + p.capturePull : 1)), rng);
  return result(byUci.get(pool[i].uci), 'normal', { capped });
}

// One bot move. `engine` is a createEngine() object (only `search` is used).
// Returns { uci, san, from, to, promotion, how, mistakeKind, capped } or null when the game is over.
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
    return result(m, 'engine', { capped: !!r.capped });
  }
  return pickTuned(bot, fen, moves, r, rng);
}
