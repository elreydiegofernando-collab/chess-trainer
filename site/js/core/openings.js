import { Chess } from '../../vendor/chess.js';

// The opening list and the 16 practice lines (PRD 6.5, 6.4; PLAN T11).
// Pure code: no page access, no clock. The list is a file of position to name
// (site/data/openings.json) built once by scripts/build-openings.mjs from the
// public opening files. The build script and the app use the one function
// below to make a position key, so a key never comes from the file's own
// position column.

export const OPENINGS_VERSION = 1;
export const LINES_VERSION = 1;
export const LINE_COUNT = 16;
export const MAX_NAME = 120;

// The key of a position: the first four parts of the FEN as chess.js writes
// it (pieces, side to move, castling, en passant square). The move counters
// are left out so a transposition gives the same key. chess.js writes the en
// passant square only when a pawn can really take, so the key follows suit.
export function positionKey(fen) {
  if (typeof fen !== 'string') throw new TypeError('positionKey needs a FEN text');
  const parts = fen.trim().split(/\s+/);
  if (parts.length < 4) throw new TypeError('positionKey needs at least the first four FEN parts');
  return parts.slice(0, 4).join(' ');
}

// The key after playing SAN moves from the start, or from `fromFen`. Throws on an illegal move.
export function keyAfter(sanMoves, fromFen) {
  const chess = fromFen ? new Chess(fromFen) : new Chess();
  for (const san of sanMoves) chess.move(san);
  return positionKey(chess.fen());
}

// The keys along a line: index 0 is the start, index i is the position after ply i.
export function lineKeys(sanMoves) {
  const chess = new Chess();
  const out = [positionKey(chess.fen())];
  for (const san of sanMoves) {
    chess.move(san);
    out.push(positionKey(chess.fen()));
  }
  return out;
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const KEY_SHAPE = /^[1-8pnbrqkPNBRQK/]+ [wb] (?:-|[KQkq]{1,4}) (?:-|[a-h][36])$/;
const NAME_SHAPE = /^[\x20-\x7eÀ-ɏ]+$/; // printable ASCII and Latin letters with accents
// Text a shown name must never hold (PLAN 2.6): markup, a character reference, a script or a link.
// The test script walks every string in both data files with the full rule set (scripts/lib/content-rules.mjs).
const NAME_BAD = /[<>`\\{}]|&#|javascript\s*:|:\/\/|www\./i;
const nameOk = (s) => typeof s === 'string' && s.length > 0 && s.length <= MAX_NAME && NAME_SHAPE.test(s) && !NAME_BAD.test(s);

// Checks the parsed openings.json and returns { source, positions } with a
// null-prototype positions map, or throws on any bad shape. positions maps a
// key to [eco, name].
export function parseOpenings(data) {
  if (!isObj(data) || data.version !== OPENINGS_VERSION || !isObj(data.positions)) throw new Error('openings: bad shape');
  const positions = Object.create(null);
  for (const key of Object.keys(data.positions)) {
    const row = data.positions[key];
    if (key === '__proto__' || !KEY_SHAPE.test(key)) throw new Error('openings: bad key');
    if (!Array.isArray(row) || row.length !== 2) throw new Error('openings: bad row');
    const [eco, name] = row;
    if (typeof eco !== 'string' || !/^[A-E]\d\d$/.test(eco)) throw new Error('openings: bad code');
    if (!nameOk(name)) throw new Error('openings: bad name');
    positions[key] = Object.freeze([eco, name]);
  }
  return { positions: Object.freeze(positions), count: Object.keys(positions).length };
}

// The listed opening for a FEN, or null. Returns { eco, name }.
export function lookupOpening(list, fen) {
  const row = list.positions[positionKey(fen)];
  return row ? { eco: row[0], name: row[1] } : null;
}

// The name the app shows for a game so far: the listed name of the latest
// position of the moves that has one (so a move that leaves the list keeps
// the last name). Returns null when no position has a name.
export function nameForMoves(list, sanMoves) {
  const chess = new Chess();
  let found = null;
  for (const san of sanMoves) {
    chess.move(san);
    const hit = lookupOpening(list, chess.fen());
    if (hit) found = hit;
  }
  return found;
}

// Checks the parsed lines.json and returns the lines. Every move is replayed with chess.js,
// so an illegal move throws. Each line: { id, name, side, style, gambit, moves, check }.
// The app checks every field but `check`: that engine record is passed through unchecked here
// and is verified by verifyRecorded() in scripts/lib/line-check.mjs (run by npm test).
const SIDES = ['white', 'black'];
const STYLES = ['aggressive', 'balanced', 'quiet'];
const ID_SHAPE = /^[a-z0-9-]{3,32}$/;
export function parseLines(data) {
  if (!isObj(data) || data.version !== LINES_VERSION || !Array.isArray(data.lines)) throw new Error('lines: bad shape');
  if (data.lines.length !== LINE_COUNT) throw new Error('lines: need exactly ' + LINE_COUNT);
  const ids = new Set();
  const out = [];
  for (const l of data.lines) {
    if (!isObj(l)) throw new Error('lines: bad line');
    if (typeof l.id !== 'string' || !ID_SHAPE.test(l.id) || ids.has(l.id)) throw new Error('lines: bad id');
    ids.add(l.id);
    if (!nameOk(l.name)) throw new Error('lines: bad name');
    if (!SIDES.includes(l.side)) throw new Error('lines: bad side');
    if (!STYLES.includes(l.style)) throw new Error('lines: bad style');
    if (typeof l.gambit !== 'boolean') throw new Error('lines: bad gambit flag');
    if (!Array.isArray(l.moves) || l.moves.length < 8 || l.moves.length > 40 || !l.moves.every((m) => typeof m === 'string')) throw new Error('lines: bad moves');
    const chess = new Chess();
    for (const san of l.moves) chess.move(san); // throws when a move is illegal
    out.push(Object.freeze({ ...l, moves: Object.freeze([...l.moves]) }));
  }
  return Object.freeze(out);
}
