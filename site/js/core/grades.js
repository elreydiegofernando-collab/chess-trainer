import { Chess } from '../../vendor/chess.js';
import { GRADE_CODES, GRADES } from './schema.js';
import { positionKey, lookupOpening, lineKeys } from './openings.js';

// The seven grades (PRD 6.4, PLAN T12). Pure code: no page access, no engine, no clock.
// The engine's work is passed in as results, so every rule here runs in Node exactly as on the phone.
//
// Loss is centipawns lost against the engine's best move, from the mover's side:
//   Best 0 to 10, Excellent 11 to 30, Good 31 to 89, Inaccuracy 90 to 149, Mistake 150 to 299, Blunder 300 or more.
// Book is checked first. A search that came back capped (unfinished) never gives a grade.

export const BAND_EDGES = Object.freeze({ best: 10, excellent: 30, good: 89, inaccuracy: 149, mistake: 299 });
export const BOOK_LOSS_LIMIT = 90;
export const NOT_GRADED_LABEL = 'Not graded';

// Mildest first. The won-or-lost cap in why.js uses this order.
export const SEVERITY = Object.freeze(['best', 'excellent', 'good', 'inaccuracy', 'mistake', 'blunder']);
export const milder = (a, b) => (SEVERITY.indexOf(a) <= SEVERITY.indexOf(b) ? a : b);

// The band for a centipawn loss. A negative or odd loss counts as no loss.
export function bandOf(loss) {
  const l = Number.isFinite(loss) ? Math.max(0, Math.round(loss)) : 0;
  if (l <= BAND_EDGES.best) return 'best';
  if (l <= BAND_EDGES.excellent) return 'excellent';
  if (l <= BAND_EDGES.good) return 'good';
  if (l <= BAND_EDGES.inaccuracy) return 'inaccuracy';
  if (l <= BAND_EDGES.mistake) return 'mistake';
  return 'blunder';
}

// ---- Book (checked first) ----
// A move is Book when it stays on a practice line (always, so a gambit still counts), or when the
// position after it is in the opening list and the move loses less than BOOK_LOSS_LIMIT.
// `loss` may be null when no search was needed or possible: then only the practice line counts.
export function isBook({ onPracticeLine, listed, loss }) {
  if (onPracticeLine) return true;
  return !!listed && Number.isFinite(loss) && loss < BOOK_LOSS_LIMIT;
}

// The position keys of a line, built once per parsed line object (about 16 moves each).
const KEY_CACHE = new WeakMap();
function keysOf(line) {
  let k = KEY_CACHE.get(line);
  if (!k) { k = lineKeys(line.moves); KEY_CACHE.set(line, k); }
  return k;
}

// The practice line (from `lines`, a list from parseLines) that the position after `fen` + `move` is on, or null.
// The position may sit at the same point or a later point of the line, so a transposition is not "leaving".
// `move` is SAN or UCI. Returns null for an illegal move.
export function practiceLineFor(lines, fen, move) {
  const after = positionAfter(fen, move);
  if (!after || !Array.isArray(lines)) return null;
  const key = positionKey(after);
  for (const line of lines) {
    const keys = keysOf(line);
    for (let i = 1; i < keys.length; i++) if (keys[i] === key) return line;
  }
  return null;
}

// The opening list entry for the position after the move, or null.
export function listedAfter(list, fen, move) {
  const after = positionAfter(fen, move);
  return after && list ? lookupOpening(list, after) : null;
}

function positionAfter(fen, move) {
  try {
    const ch = new Chess(fen);
    const m = typeof move === 'string' && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move)
      ? ch.move({ from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] })
      : ch.move(move);
    return m.after;
  } catch (_) {
    return null;
  }
}

// ---- One legal move ----
export function isSingleLegalMove(fen) {
  return new Chess(fen).moves().length === 1;
}

// ---- Which search the loss comes from ----
// The pre-search lines (MultiPV, best first, scores from the mover's side). When his move is one of them the loss is
// taken from that same search and no post-search runs. Returns that line or null.
export function preLineFor(pre, uci) {
  if (!Array.isArray(pre)) return null;
  return pre.find((l) => l && Array.isArray(l.pv) && l.pv.length && l.pv[0] === uci) || null;
}

// True when a post-search is needed after his move: not for a single legal move, and not when the move is a pre-search line.
export function needsPostSearch(fen, uci, pre) {
  if (isSingleLegalMove(fen)) return false;
  return !preLineFor(pre, uci);
}

// ---- Stored games ----
// A finished game keeps one character per ply (schema.js GRADE_CODES). T09 stores 'N' for each of his moves (no grade yet)
// and '.' for the bot's. This reads such a string without error and says which plies a later review may re-grade.
// Returns [{ ply, grade, graded }]: grade is a grade name, 'notGraded' or null (a bot move); `graded` is true only for a real grade.
// Throws RangeError for a character that is not a grade code or for a length that does not match the moves.
export function readGameGrades(rec) {
  if (!rec || typeof rec.grades !== 'string' || !Array.isArray(rec.moves)) throw new TypeError('readGameGrades needs a game record');
  if (rec.grades.length !== rec.moves.length) throw new RangeError('grades and moves differ in length');
  const out = [];
  for (let i = 0; i < rec.grades.length; i++) {
    const code = rec.grades[i];
    if (!Object.prototype.hasOwnProperty.call(GRADE_CODES, code)) throw new RangeError('unknown grade code');
    const grade = GRADE_CODES[code];
    out.push({ ply: i, grade, graded: grade !== null && grade !== 'notGraded' });
  }
  return out;
}

// The plies of his moves that carry no grade yet ('N'), for a review that re-grades them from the moves.
export const regradePlies = (rec) => readGameGrades(rec).filter((g) => g.grade === 'notGraded').map((g) => g.ply);

// The one-character code for a grade name (the other way around), or throws for a name that is not a grade.
const CODE_OF = Object.freeze(Object.fromEntries(Object.entries(GRADE_CODES).filter(([, v]) => v).map(([k, v]) => [v, k])));
export function gradeCode(grade) {
  if (grade === null || grade === undefined || grade === 'notGraded') return 'N';
  if (!GRADES.includes(grade)) throw new RangeError('unknown grade');
  return CODE_OF[grade];
}
