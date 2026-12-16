// The engine check of the 16 practice lines (PLAN T11; PRD 6.6).
// For each move of a line: the engine's best score for the side to move, minus the score
// after the move played (both from the mover's view), at a fixed depth. One search per
// position, so a line of N moves takes N + 1 searches. The same Stockfish build the site runs.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Chess } from '../../site/vendor/chess.js';

export const LINE_DEPTH = 16;
export const LOSS_LIMIT = 90; // a line move that loses this much or more must be a listed gambit
const CLAMP = 3000; // centipawns; a mate counts as a score just beyond it
const MATE_BASE = 3100;

// Centipawns for the side to move from an engine score ({ cp } or { mate }).
export function scoreToCp(score) {
  if (!score) throw new Error('no score');
  if (typeof score.mate === 'number') {
    const sign = score.mate > 0 ? 1 : -1;
    return sign * (MATE_BASE - Math.min(Math.abs(score.mate), 100));
  }
  return Math.max(-CLAMP, Math.min(CLAMP, score.cp));
}

// A short fingerprint of a line's moves, kept beside its recorded result so that a changed
// move cannot keep an old result.
export function movesHash(moves) {
  return createHash('sha256').update(moves.join(' ')).digest('hex').slice(0, 16);
}

// Checks one line with an engine from scripts/node-engine.mjs. Returns
// { depth, loss: [centipawns per move], worst, worstPly }. Does not stop on a big loss.
export async function checkLine(engine, moves, depth = LINE_DEPTH) {
  const chess = new Chess();
  const scores = []; // scores[i] = side-to-move centipawns of the position before ply i
  const best = [];
  const played = [];
  for (const san of moves) {
    const lines = await engine.analyze(chess.fen(), { depth, multipv: 1 });
    scores.push(scoreToCp(lines[0].score));
    best.push(lines[0].pv[0]);
    const m = chess.move(san);
    played.push(m.from + m.to + (m.promotion || ''));
  }
  const over = chess.isGameOver();
  const last = over ? (chess.isCheckmate() ? -MATE_BASE : 0) : scoreToCp((await engine.analyze(chess.fen(), { depth, multipv: 1 }))[0].score);
  const loss = moves.map((_, i) => {
    if (played[i] === best[i]) return 0;
    const after = -(i + 1 < moves.length ? scores[i + 1] : last);
    return Math.max(0, scores[i] - after);
  });
  let worst = 0;
  let worstPly = 0;
  loss.forEach((l, i) => {
    if (l > worst) { worst = l; worstPly = i + 1; }
  });
  return { depth, loss, worst, worstPly };
}

// Checks the results recorded beside each line in lines.json (see scripts/build-openings.mjs
// --lines). Pure: gets the parsed lines and the expected engine name. Returns a list of problem texts.
// Rules: a result exists, at the fixed depth, from this engine, for exactly these moves; one
// loss per move; the worst loss is the largest; a move that loses LOSS_LIMIT or more is allowed
// only in a gambit line and only where `allowed` (line id -> plies) lists it.
export function verifyRecorded(lines, expectedEngine, allowed) {
  const problems = [];
  for (const line of lines) {
    const c = line.check;
    if (!c || typeof c !== 'object') { problems.push(`${line.id}: no recorded engine result`); continue; }
    if (c.depth !== LINE_DEPTH) problems.push(`${line.id}: recorded at depth ${c.depth}, not ${LINE_DEPTH}`);
    if (c.engine !== expectedEngine) problems.push(`${line.id}: recorded with another engine`);
    if (c.movesHash !== movesHash(line.moves)) problems.push(`${line.id}: the moves changed after the result was recorded`);
    if (!Array.isArray(c.loss) || c.loss.length !== line.moves.length || !c.loss.every((n) => Number.isInteger(n) && n >= 0)) {
      problems.push(`${line.id}: the losses do not match the moves`);
      continue;
    }
    if (c.worst !== Math.max(...c.loss)) problems.push(`${line.id}: the recorded worst loss is not the largest loss`);
    if (c.worstPly !== (c.worst > 0 ? c.loss.indexOf(c.worst) + 1 : 0)) problems.push(`${line.id}: the recorded worst ply is not where the largest loss is`);
    c.loss.forEach((n, i) => {
      if (n < LOSS_LIMIT) return;
      const ok = line.gambit === true && Array.isArray(allowed[line.id]) && allowed[line.id].includes(i + 1);
      if (!ok) problems.push(`${line.id}: move ${i + 1} (${line.moves[i]}) loses ${n}, over ${LOSS_LIMIT} and not a listed gambit move`);
    });
  }
  return problems;
}

// The engine's name and version as recorded beside each result (from the installed package).
export function engineName() {
  const file = fileURLToPath(new URL('../../node_modules/stockfish/package.json', import.meta.url));
  return `stockfish ${JSON.parse(readFileSync(file, 'utf8')).version} lite-single`;
}
