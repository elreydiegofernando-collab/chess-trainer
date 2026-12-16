// The game record and the game session (PLAN 3.3 T09). No page access: it runs in Node.
//
// A game is one record (the GAME shape in schema.js, stored as `v2.game`) that is saved after
// every move. The position is never stored: it is replayed from `startFen` and `moves`, so a
// saved game cannot hold a position that was never reachable.
//
// The session wraps one record and runs the bot. Two rules matter most:
//   - a bot move happens exactly once: `pending` says whose turn it is, a busy flag stops a second
//     search while one runs, and a stored game that moved on (a second tab, a reload) wins over a
//     search that finishes late;
//   - a finished game is stored once: `v2.games` gets its row, the rating gets its row, and only
//     then does `v2.game` get its `result` (it stays so a reload shows the finished game). Each
//     step checks whether it already happened, so a crash between steps is finished on the next open.
import { Chess } from '../../vendor/chess.js';
import { CAPS, GAME_DONE, validateNode } from './schema.js';
import { PLACEMENT_BOT_ID, applyGame } from './rating.js';
import { runUpgrade } from './upgrade.js';

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const PIECE_WORD = Object.freeze({ p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' });
export const PROMOTION_PIECES = Object.freeze(['q', 'r', 'b', 'n']);
const PIECE_VALUE = { q: 9, r: 5, b: 3, n: 3, p: 1 };
const MAX_REPLY_MS = 3600000; // the schema's cap for one reply time

const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const uciOf = (m) => m.from + m.to + (m.promotion || '');

// "e4, white knight" or "e4, empty": the text a screen reader says for one square.
export function squareLabel(sq, piece) {
  if (!piece) return sq + ', empty';
  return sq + ', ' + (piece.color === 'w' ? 'white' : 'black') + ' ' + PIECE_WORD[piece.type];
}

// ---- the record ----

// Will a game against this bot change his rating? Before placement only the 400 bot counts.
export const willCount = (ratingState, botId) => Boolean(ratingState) || botId === PLACEMENT_BOT_ID;

// A new record. `side` is 'w' or 'b'. `rating` is progress.rating (or null before placement).
export function newGame({ id, bot, side, seed, now, rating }) {
  if (side !== 'w' && side !== 'b') throw new Error('side must be w or b');
  return {
    id,
    mode: 'play',
    botId: bot.id,
    botRating: bot.rating,
    side,
    seed,
    startFen: START_FEN,
    moves: [],
    grades: [],
    events: [],
    replyMs: [],
    rated: willCount(rating, bot.id),
    placement: !rating && bot.id === PLACEMENT_BOT_ID,
    openingId: null,
    practiceState: null,
    pending: side === 'w' ? 'me' : 'bot',
    capped: [],
    startedAt: now,
    updatedAt: now,
  };
}

// The position after the record's moves. Throws if a move is not legal.
export function replay(rec) {
  const chess = new Chess(rec.startFen);
  for (const u of rec.moves) {
    const m = chess.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
    if (uciOf(m) !== u) throw new Error('not a legal move: ' + u);
  }
  return chess;
}

// null while the game goes on, else { kind, winner } (winner 'w' | 'b' | null for a draw).
export function outcome(chess, plies) {
  if (chess.isCheckmate()) return { kind: 'checkmate', winner: chess.turn() === 'w' ? 'b' : 'w' };
  if (chess.isStalemate()) return { kind: 'stalemate', winner: null };
  if (chess.isInsufficientMaterial()) return { kind: 'insufficient', winner: null };
  if (chess.isThreefoldRepetition()) return { kind: 'repetition', winner: null };
  if (chess.isDrawByFiftyMoves()) return { kind: 'fiftyMoves', winner: null };
  if (plies >= CAPS.moves) return { kind: 'tooLong', winner: null };
  return null;
}

export const DRAW_TEXT = Object.freeze({
  stalemate: 'Draw by stalemate.',
  repetition: 'Draw by repetition.',
  fiftyMoves: 'Draw by the 50-move rule.',
  insufficient: 'Draw: too few pieces to checkmate.',
  tooLong: 'Draw: the game ran too long.',
});

// 1, 0.5 or 0 from his side.
export function resultFor(side, out) {
  if (!out) throw new Error('the game is not over');
  return out.winner === null ? 0.5 : out.winner === side ? 1 : 0;
}

// The words in the header row (UI fix 1).
export function statusText({ rec, outcome: out, check, thinking, botName, engine }) {
  if (out) {
    if (out.kind === 'checkmate') return 'Checkmate. ' + (out.winner === rec.side ? 'You won.' : botName + ' won.');
    return 'Draw.';
  }
  if (engine === 'loading' && thinking) return 'Getting the chess engine ready...';
  if (check) return 'Check!';
  if (thinking || rec.pending === 'bot') return botName + ' is thinking...';
  return 'Your move';
}

// Pieces taken so far: { w: [types white took], b: [types black took] }, biggest first.
export function capturedPieces(chess) {
  const out = { w: [], b: [] };
  for (const m of chess.history({ verbose: true })) if (m.captured) out[m.color].push(m.captured);
  for (const k of ['w', 'b']) out[k].sort((a, b) => PIECE_VALUE[b] - PIECE_VALUE[a]);
  return out;
}

// Legal targets of the piece on `sq`: Map of target square to { capture, promotion }.
export function legalTargets(chess, sq) {
  const out = new Map();
  for (const m of chess.moves({ square: sq, verbose: true })) {
    const prev = out.get(m.to);
    out.set(m.to, { capture: Boolean(m.captured) || (prev ? prev.capture : false), promotion: Boolean(m.promotion) });
  }
  return out;
}

// One move, from a record. Returns a NEW record (the old one is not changed) plus the position,
// the move in words and the outcome. `by` is 'me' or 'bot'. Throws on anything illegal.
export function playMove(rec, uci, { now, by, ms = 0, capped = false }) {
  if (typeof uci !== 'string' || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) throw new Error('not a move');
  if (rec.moves.length >= CAPS.moves) throw new Error('the game is too long');
  if (rec.pending !== by) throw new Error('it is not that side\'s turn');
  const chess = replay(rec);
  const m = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  if (uciOf(m) !== uci) throw new Error('not a legal move: ' + uci);
  const ply = rec.moves.length;
  const out = outcome(chess, ply + 1);
  const next = {
    ...rec,
    moves: rec.moves.concat([uci]),
    grades: rec.grades.concat([null]),
    events: rec.events.concat([{ ply, type: by === 'me' ? 'move' : 'botMove' }]),
    replyMs: rec.replyMs.concat([Math.max(0, Math.min(MAX_REPLY_MS, Math.round(ms)))]),
    capped: capped ? rec.capped.concat([ply]) : rec.capped,
    pending: chess.turn() === rec.side ? 'me' : 'bot',
    updatedAt: now,
  };
  return { rec: next, chess, san: m.san, move: m, outcome: out };
}

// The compact record kept in v2.games. One grade character per ply: 'N' for his moves (grades
// come with T14), '.' for the bot's.
export function doneRecord(rec, { result, counted, endedAt }) {
  const startTurn = rec.startFen.split(' ')[1];
  let grades = '';
  for (let i = 0; i < rec.moves.length; i++) {
    const turn = (i % 2 === 0) === (startTurn === 'w') ? 'w' : 'b';
    grades += turn === rec.side ? 'N' : '.';
  }
  return {
    id: rec.id,
    mode: rec.mode,
    botId: rec.botId,
    botRating: rec.botRating,
    side: rec.side,
    seed: rec.seed,
    startFen: rec.startFen,
    moves: rec.moves.slice(),
    grades,
    replyMs: rec.replyMs.slice(),
    capped: rec.capped.slice(),
    result,
    rated: counted,
    placement: rec.placement && counted,
    openingId: rec.openingId,
    startedAt: rec.startedAt,
    endedAt,
  };
}

// The text a screen needs after a finished game, from the stored rating row (or none).
export function ratingNote(rec, ratingState) {
  if (!rec.rated) return { rated: false };
  const row = ratingState && ratingState.history.find((r) => r.at === rec.updatedAt && r.botId === rec.botId);
  if (!row) return { rated: true };
  if (rec.placement) return { rated: true, placement: true, value: Math.round(row.after) };
  return { rated: true, value: Math.round(row.after), change: Math.round(row.after - row.before), settling: ratingState.games };
}

// What went wrong with the engine, in one of two words (PRD 6.7): 'offline' when it never loaded and the
// phone has no connection, else 'failed'.
export const engineProblem = (everLoaded, online) => (!everLoaded && !online ? 'offline' : 'failed');

// ---- the session ----

const defaultWait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// store: createStorage(). bots: parseBots() result. chooseMove: bots.js chooseMove. engine: createEngine().
export function createSession({ store, bots, chooseMove, engine, now = Date.now, wait = defaultWait, random = Math.random, online = () => true }) {
  let rec = null;
  let chess = null;
  let over = null;
  let busy = false;
  let botRun = null; // the promise of the bot move in flight
  let engineState = engine && engine.isReady && engine.isReady() ? 'ready' : 'idle';
  let everLoaded = engineState === 'ready';
  let saveProblem = null;
  let replaced = false; // another tab started a different game while the bot was thinking
  let turnStart = now();
  const listeners = new Set();

  const emit = (type, extra) => {
    for (const fn of [...listeners]) {
      try { fn({ type, ...extra }); } catch (_) { /* a listener must not break the game */ }
    }
  };
  const botOf = () => bots.byId[rec.botId];

  function adopt(next) {
    rec = next;
    chess = replay(next);
    over = outcome(chess, next.moves.length);
    turnStart = now();
  }

  function save() {
    const w = store.write('v2.game', rec);
    if (w.ok) {
      saveProblem = null;
    } else {
      saveProblem = w.reason;
      emit('saveFailed', { reason: w.reason });
    }
    return w.ok;
  }

  // Progress for the rating: { ok, state } where state is progress.rating (or null).
  function readProgress() {
    let r = store.read('v2');
    if (r.status === 'missing') {
      runUpgrade(store, { now }); // the same path the first run takes (carries today's data, or starts fresh)
      r = store.read('v2');
    }
    return r.status === 'ok' ? { ok: true, v2: r.value } : { ok: false, status: r.status };
  }

  // Store a game that is over. Safe to run again after any crash.
  function finalize() {
    const result = resultFor(rec.side, over);
    const endedAt = rec.updatedAt;
    const prog = rec.rated ? readProgress() : { ok: true, v2: null };
    const gamesRead = store.read('v2.games');
    if (!prog.ok || (gamesRead.status !== 'ok' && gamesRead.status !== 'missing')) {
      saveProblem = 'unreadable';
      emit('saveFailed', { reason: 'unreadable' });
      return false;
    }
    const state = prog.v2 ? prog.v2.progress.rating : null;
    let counted = false;
    let applied = null;
    if (rec.rated) {
      applied = applyGame(state, { at: endedAt, botId: rec.botId, botRating: rec.botRating, result, rated: true });
      counted = applied.counted;
    }
    const games = gamesRead.status === 'ok' ? gamesRead.value : [];
    if (!games.some((g) => g.id === rec.id)) {
      const check = validateNode(GAME_DONE, doneRecord(rec, { result, counted, endedAt }), { now: endedAt });
      if (!check.ok) throw new Error('the finished game breaks the stored shape (' + check.rule + ')');
      const w = store.write('v2.games', games.concat([check.value]).slice(-CAPS.games));
      if (!w.ok) { saveProblem = w.reason; return false; }
    }
    if (counted) {
      const already = state && state.history.some((r) => r.at === endedAt && r.botId === rec.botId);
      if (!already) {
        const v2 = { ...prog.v2, progress: { ...prog.v2.progress, rating: applied.state } };
        const w = store.write('v2', v2);
        if (!w.ok) { saveProblem = w.reason; return false; }
      }
    }
    rec = { ...rec, result, rated: counted, placement: rec.placement && counted };
    if (!save()) return false;
    emit('gameOver', {});
    return true;
  }

  function commit(next, { notifyOver = true } = {}) {
    adopt(next);
    save();
    emit('state', {});
    if (over && notifyOver && rec.result === undefined) finalize();
  }

  async function runBot() {
    const startedPly = rec.moves.length;
    const gameId = rec.id;
    const bot = botOf();
    const t0 = now();
    busy = true;
    emit('state', {});
    let pick;
    try {
      if (bot.kind !== 'random' && engine && !(engine.isReady && engine.isReady())) {
        engineState = 'loading';
        emit('engine', { state: 'loading' });
      }
      if (bot.kind !== 'random' && engine && engine.ready) await engine.ready();
      if (bot.kind !== 'random') { everLoaded = true; engineState = 'ready'; }
      pick = await chooseMove(bot, { fen: chess.fen(), seed: rec.seed, ply: startedPly, engine });
      engineState = 'ready';
    } catch (_) {
      if (bot.kind === 'random') {
        engineState = 'botFailed'; // the engine was never involved: a different message
        emit('engine', { state: engineState });
      } else {
        engineState = engineProblem(everLoaded, online());
        emit('engine', { state: engineState });
      }
      busy = false;
      botRun = null;
      emit('state', {});
      return;
    }
    try {
      if (!pick) return; // no legal move: the game is over already
      const remaining = bot.minReplyMs - (now() - t0);
      if (remaining > 0) await wait(remaining);
      // A game that moved on while the bot thought (a second tab, a new game) wins. "Moved on" means the stored
      // game is a different game, or holds more moves, or the same count with different moves. Fewer moves
      // is never "newer": it is the old copy left behind by a failed save of our own move, so while a save
      // problem is set the stored game is not compared by moves at all.
      const stored = store.read('v2.game');
      const sv = stored.status === 'ok' ? stored.value : null;
      // While a save problem is set, the stored copy is ours and old (a failed save of our own start or move),
      // so neither its id nor its moves are compared. With saves working, a different id means another tab
      // replaced the game: say so and stop the bot, rather than freezing with no message.
      const otherGame = !saveProblem && sv && sv.id !== gameId;
      const movedOn = !rec || rec.id !== gameId || otherGame
        || (!saveProblem && sv && (sv.moves.length > startedPly || (sv.moves.length === startedPly && sv.moves.some((u, i) => u !== rec.moves[i]))));
      if (movedOn) {
        if (otherGame && rec && rec.id === gameId) replaced = true;
        else if (sv && sv.id === gameId && rec && rec.id === gameId) adopt(sv);
        return;
      }
      const made = playMove(rec, pick.uci, { now: now(), by: 'bot', ms: now() - t0, capped: pick.capped });
      commit(made.rec);
    } catch (e) {
      emit('botError', {});
    } finally {
      busy = false;
      botRun = null;
      emit('state', {});
    }
  }

  // The rating state for a new game (null when none or unreadable).
  function readProgressQuiet() {
    const r = store.read('v2');
    return r.status === 'ok' ? r.value.progress.rating : null;
  }

  return {
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    // Reads the stored game. { status: 'none' | 'ok' | 'corrupt' | 'newer' | 'blocked' }.
    open() {
      replaced = false;
      let r;
      try { r = store.read('v2.game'); } catch (_) { return { status: 'blocked' }; }
      if (r.status === 'missing') { rec = null; chess = null; over = null; return { status: 'none' }; }
      if (r.status !== 'ok') { rec = null; chess = null; over = null; return { status: r.status }; }
      try {
        if (!has(bots.byId, r.value.botId)) throw new Error('unknown bot');
        adopt(r.value);
      } catch (_) {
        rec = null; chess = null; over = null;
        return { status: 'corrupt' };
      }
      if (over && rec.result === undefined) finalize();
      return { status: 'ok', over: Boolean(over) };
    },

    // A new game. side: 'white' | 'black' | 'random'. Replaces whatever is stored in v2.game (the caller
    // asks first when a game is still going).
    start({ botId, side }) {
      if (!has(bots.byId, botId)) throw new Error('unknown bot');
      if (side !== 'white' && side !== 'black' && side !== 'random') throw new Error('side must be white, black or random');
      const prog = readProgressQuiet();
      const mine = side === 'random' ? (random() < 0.5 ? 'w' : 'b') : side === 'white' ? 'w' : 'b';
      const seed = Math.floor(random() * 4294967296);
      const id = 'g' + now().toString(36) + seed.toString(36);
      adopt(newGame({ id, bot: bots.byId[botId], side: mine, seed, now: now(), rating: prog }));
      replaced = false;
      if (engineState === 'botFailed' || engineState === 'failed' || engineState === 'offline') engineState = 'idle'; // an old game's problem card must not carry over
      save();
      emit('state', {});
      return rec;
    },

    // His move. Returns { ok, san?, promotion?, reason? }.
    move(uci) {
      if (!rec || over) return { ok: false, reason: 'over' };
      if (busy || rec.pending !== 'me') return { ok: false, reason: 'notYourTurn' };
      let made;
      try {
        made = playMove(rec, uci, { now: now(), by: 'me', ms: now() - turnStart });
      } catch (_) {
        return { ok: false, reason: 'illegal' };
      }
      commit(made.rec);
      if (!over && rec.pending === 'bot') this.ensureBotMove();
      return { ok: true, san: made.san };
    },

    // Makes the bot move if it is the bot's turn and none is running. Safe to call many times.
    ensureBotMove() {
      if (botRun) return botRun;
      if (replaced) return Promise.resolve();
      if (!rec || over || rec.pending !== 'bot') return Promise.resolve();
      botRun = runBot();
      return botRun;
    },

    // After an engine failure or a failed save.
    retry() {
      if (rec && over && rec.result === undefined) return Promise.resolve(finalize());
      if (saveProblem && rec) { if (!save()) return Promise.resolve(false); }
      engineState = 'idle';
      emit('engine', { state: 'idle' });
      return this.ensureBotMove();
    },

    // After the notice that another tab replaced the game: load the stored game and carry on with it.
    takeStored() {
      replaced = false;
      const r = this.open();
      emit('state', {});
      if (r.status === 'ok') this.ensureBotMove();
      return r;
    },

    view() {
      return {
        replaced,
        rec,
        chess,
        outcome: over,
        thinking: busy,
        engine: engineState,
        saveProblem,
        bot: rec ? botOf() : null,
      };
    },

    // Words for the result card, from what is stored.
    ratingNote() {
      if (!rec) return { rated: false };
      const r = store.read('v2');
      return ratingNote(rec, r.status === 'ok' ? r.value.progress.rating : null);
    },
  };
}
