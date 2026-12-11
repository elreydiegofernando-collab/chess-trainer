// Bot against bot in Node, on the same engine code the page runs (site/js/engine.js)
// and the same build of Stockfish (through scripts/node-engine.mjs). Used by the
// bot tests now and by the calibration script (T04, T05) later.
import { Chess } from '../../site/vendor/chess.js';
import { createEngine } from '../../site/js/engine.js';
import { chooseMove } from '../../site/js/core/bots.js';
import { nodeTransport } from '../node-engine.mjs';

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

// Starts one engine. `hooks.onSend(cmd)` and `hooks.onLine(line)` (both optional) see every
// command sent and every line the engine prints. close() quits it; call it when done.
export function openEngine(hooks = {}) {
  const instances = [];
  const base = nodeTransport((i) => instances.push(i));
  const makeTransport = (onLine, onError) => {
    const t = base((line) => { if (hooks.onLine) hooks.onLine(line); onLine(line); }, onError);
    return {
      send(cmd) { if (hooks.onSend) hooks.onSend(cmd); t.send(cmd); },
      terminate: () => t.terminate(),
    };
  };
  const engine = createEngine(makeTransport, true);
  return {
    engine,
    close() {
      engine.kill('done');
      for (const i of instances) { try { i.sendCommand('quit'); } catch (_) { /* already gone */ } }
    },
  };
}

// Plays one game. `white` and `black` are bots from bots.json. Every move is checked
// by chess.js (an illegal move throws). Ends at mate, stalemate, a draw rule, or at
// `maxPlies` (then the result is a draw with reason 'ply cap').
// `seed` is the game seed; the bot's choice at each ply comes from (seed, ply).
// Returns { result, reason, plies, moves (uci), sans, fens (before each move), finalFen,
// cappedSearches }. cappedSearches counts bot searches that the safety cap cut short: such
// a search does not repeat exactly, so T04 and T05 assert it is 0.
export async function playGame({ white, black, engine, seed, fen = START_FEN, maxPlies = 300, onMove }) {
  const c = new Chess(fen);
  const moves = [];
  const sans = [];
  const fens = [];
  let reason = null;
  let cappedSearches = 0;
  while (!reason) {
    if (c.isGameOver()) {
      reason = c.isCheckmate() ? 'checkmate' : c.isStalemate() ? 'stalemate' : c.isThreefoldRepetition() ? 'repetition' : c.isInsufficientMaterial() ? 'insufficient material' : 'fifty-move rule';
      break;
    }
    if (moves.length >= maxPlies) { reason = 'ply cap'; break; }
    const bot = c.turn() === 'w' ? white : black;
    const before = c.fen();
    const pick = await chooseMove(bot, { fen: before, seed, ply: moves.length, engine });
    if (!pick) throw new Error('bot ' + bot.id + ' found no move in a live position');
    const made = c.move({ from: pick.from, to: pick.to, promotion: pick.promotion || undefined }); // throws if illegal
    if (pick.capped) cappedSearches++;
    fens.push(before);
    moves.push(pick.uci);
    sans.push(made.san);
    if (onMove) onMove({ ply: moves.length - 1, bot, pick, fen: c.fen() });
  }
  let result = '1/2-1/2';
  if (reason === 'checkmate') result = c.turn() === 'w' ? '0-1' : '1-0';
  return { result, reason, plies: moves.length, moves, sans, fens, finalFen: c.fen(), cappedSearches };
}
