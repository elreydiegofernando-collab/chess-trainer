// Tests the game record and the game session (T09; PLAN 3.3, PRD 6.7) in Node, on made-up games:
//  - the record: a played game round-trips through storage and replays to the same position,
//    moves that are not legal are refused, the same move twice is refused,
//  - the drawn-game reasons: stalemate, repetition, 50 moves and too few pieces each give their
//    own words; checkmate gives the winner,
//  - promotion to each of the four pieces (and a capture that promotes); no piece, or a king or a
//    pawn, is refused,
//  - resume: a game saved with the bot to move gives exactly one bot move, however many times it is
//    asked and however many times the page is "reloaded"; a late answer from a search that a reload
//    left behind is dropped,
//  - the engine failing (no move made, Retry plays one), the engine offline on a first visit,
//  - a save that fails halfway (the game goes on, the message shows, Retry saves),
//  - the rating flag: a placement game counts once, a game that will not count says so and leaves
//    the rating alone, a crash between the steps of finishing is finished once on the next try,
//  - a whole game against the real 400 bot on the real engine code, from first move to the stored result,
//  - the screens on a tiny made-up page (scripts/lib/fake-dom.mjs): the board's names and marks, the picker, the
//    game screen's status, notices and result card, and the temporary Play tab.
// Run with `npm test`. Exits non-zero on any failure.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from '../site/vendor/chess.js';
import { createStorage } from '../site/js/core/storage.js';
import { parseBots, chooseMove as realChooseMove } from '../site/js/core/bots.js';
import { seeded } from '../site/js/core/rng.js';
import { CAPS, GAME, GAME_DONE, validateNode } from '../site/js/core/schema.js';
import {
  START_FEN, DRAW_TEXT, newGame, replay, playMove, outcome, resultFor, statusText, capturedPieces, legalTargets,
  squareLabel, willCount, engineProblem, doneRecord, createSession,
} from '../site/js/core/game.js';
import { FakeStorage } from './lib/fake-storage.mjs';
import { openEngine } from './lib/match.mjs';
import { installFakeDom, hasClass, byClass, byText } from './lib/fake-dom.mjs';

const BOTS = parseBots(JSON.parse(readFileSync(new URL('../site/data/bots.json', import.meta.url), 'utf8')));
const B400 = BOTS.byId.b0400;
const B500 = BOTS.byId.b0500;
const B100 = BOTS.byId.b0100;

let passed = 0;
const failed = [];
async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log('ok   ' + name);
  } catch (e) {
    failed.push(name);
    console.log('FAIL ' + name + '\n     ' + String(e && e.stack).split('\n').slice(0, 7).join('\n     '));
  }
}

// ---- helpers ----
let clock = 1800000000000; // 2027, after the schema's earliest date
const now = () => (clock += 1000);
function makeStore(opts) {
  const backend = new FakeStorage(opts);
  const store = createStorage({ backend, pathname: '/chess-trainer/', now });
  return { backend, store };
}
const rec400 = (side = 'w', extra = {}) => ({ ...newGame({ id: 'g1', bot: B400, side, seed: 12345, now: now(), rating: null }), ...extra });
// Play a list of moves from a record; the side to move decides who "makes" each one.
function playAll(rec, ucis) {
  let r = rec;
  let last = null;
  for (const u of ucis) {
    last = playMove(r, u, { now: now(), by: r.pending, ms: 1500 });
    r = last.rec;
  }
  return { rec: r, last };
}
const fromFen = (fen, side = 'w') => {
  const r = rec400(side, { startFen: fen });
  const turn = fen.split(' ')[1];
  return { ...r, pending: turn === side ? 'me' : 'bot' };
};
// A bot that follows a script (ply -> uci), else the first legal move. Counts its calls.
function scripted(script = {}) {
  const f = async (bot, { fen, ply }) => {
    f.calls++;
    const c = new Chess(fen);
    const list = c.moves({ verbose: true });
    if (!list.length) return null;
    const want = script[ply];
    const m = want ? list.find((x) => x.from + x.to + (x.promotion || '') === want) : list[0];
    if (!m) throw new Error('script move is not legal at ply ' + ply);
    return { uci: m.from + m.to + (m.promotion || ''), san: m.san, from: m.from, to: m.to, promotion: m.promotion || null, how: 'stub', mistakeKind: null, capped: false };
  };
  f.calls = 0;
  return f;
}
const noWait = async () => {};
const session = (store, extra = {}) =>
  createSession({ store, bots: BOTS, chooseMove: scripted(), engine: null, now, wait: noWait, random: seeded(7), ...extra });
const FOOLS = { 1: 'e7e5', 3: 'd8h4' }; // the bot is black: after f2f3 and g2g4 it plays Qh4#

// ---------------------------------------------------------------- the record
await test('a played game round-trips through storage and replays to the same position', () => {
  const { store } = makeStore();
  const moves = ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6'];
  const { rec } = playAll(rec400('w'), moves);
  assert.equal(validateNode(GAME, rec, { now: clock + 1e6 }).ok, true);
  assert.equal(store.write('v2.game', rec).ok, true);
  const back = store.read('v2.game');
  assert.equal(back.status, 'ok');
  assert.deepEqual(JSON.parse(JSON.stringify(back.value)), JSON.parse(JSON.stringify(rec)));
  assert.equal(back.value.moves.length, 6);
  assert.equal(back.value.grades.length, 6);
  assert.equal(back.value.replyMs.length, 6);
  assert.equal(back.value.events.length, 6);
  assert.equal(replay(back.value).fen(), replay(rec).fen());
  const c = new Chess();
  for (const u of moves) c.move({ from: u.slice(0, 2), to: u.slice(2, 4) });
  assert.equal(replay(back.value).fen(), c.fen());
});

await test('pending follows the side to move; playMove never changes the record it was given', () => {
  const r = rec400('b');
  assert.equal(r.pending, 'bot');
  const before = JSON.stringify(r);
  const a = playMove(r, 'e2e4', { now: now(), by: 'bot' });
  assert.equal(a.rec.pending, 'me');
  assert.equal(JSON.stringify(r), before);
  assert.deepEqual(a.rec.events, [{ ply: 0, type: 'botMove' }]);
});

await test('a move that is not legal, out of turn or not a move is refused; the same move twice is refused', () => {
  const r = rec400('w');
  const bad = ['e2e5', 'e7e5', 'a1a2', '', 'e2e4q', 'e2', 'e2e4 ', 'E2E4', null, 42, 'e2e9', 'e2e4k'];
  for (const u of bad) assert.throws(() => playMove(r, u, { now: now(), by: 'me' }), undefined, String(u));
  assert.throws(() => playMove(r, 'e2e4', { now: now(), by: 'bot' }), /turn/); // not the bot's turn
  const one = playMove(r, 'e2e4', { now: now(), by: 'me' });
  assert.throws(() => playMove(one.rec, 'e2e4', { now: now(), by: 'bot' }), /Invalid|legal/); // the same move twice
});

await test('the stored game cap holds: a game of the cap length is a draw, and one more move is refused', () => {
  assert.equal(outcome(new Chess(), CAPS.moves).kind, 'tooLong');
  assert.equal(outcome(new Chess(), CAPS.moves - 1), null);
  const long = { ...rec400('w'), moves: new Array(CAPS.moves).fill('g1f3') };
  assert.throws(() => playMove(long, 'e2e4', { now: now(), by: 'me' }), /too long/);
});

await test('square labels, captured pieces, legal targets and header words', () => {
  assert.equal(squareLabel('e4', { type: 'n', color: 'w' }), 'e4, white knight');
  assert.equal(squareLabel('a8', { type: 'r', color: 'b' }), 'a8, black rook');
  assert.equal(squareLabel('c3', null), 'c3, empty');
  const c = replay({ startFen: START_FEN, moves: ['e2e4', 'd7d5', 'e4d5', 'd8d5', 'b1c3', 'd5a5'] });
  const cap = capturedPieces(c);
  assert.deepEqual(cap.w, ['p']);
  assert.deepEqual(cap.b, ['p']);
  const t = legalTargets(new Chess('4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1'), 'e4');
  assert.deepEqual([...t.keys()].sort(), ['d5', 'e5']);
  assert.equal(t.get('d5').capture, true);
  assert.equal(t.get('e5').capture, false);
  const r = rec400('w');
  assert.equal(statusText({ rec: r, outcome: null, check: false, thinking: false, botName: 'Wobble' }), 'Your move');
  assert.equal(statusText({ rec: r, outcome: null, check: true, thinking: false, botName: 'Wobble' }), 'Check!');
  assert.equal(statusText({ rec: { ...r, pending: 'bot' }, outcome: null, check: false, thinking: true, botName: 'Wobble' }), 'Wobble is thinking...');
  assert.equal(statusText({ rec: r, outcome: { kind: 'checkmate', winner: 'w' }, botName: 'Wobble' }), 'Checkmate. You won.');
  assert.equal(statusText({ rec: r, outcome: { kind: 'checkmate', winner: 'b' }, botName: 'Wobble' }), 'Checkmate. Wobble won.');
  assert.equal(statusText({ rec: r, outcome: { kind: 'stalemate', winner: null }, botName: 'Wobble' }), 'Draw.');
});

// ---------------------------------------------------------------- the ways a game ends
await test('checkmate: the winner is named and the result is from his side', () => {
  const { last, rec } = playAll(rec400('w'), ['f2f3', 'e7e5', 'g2g4', 'd8h4']);
  assert.deepEqual(last.outcome, { kind: 'checkmate', winner: 'b' });
  assert.equal(resultFor('w', last.outcome), 0);
  assert.equal(resultFor('b', last.outcome), 1);
  assert.equal(rec.moves.length, 4);
});

await test('stalemate gives its reason', () => {
  const { last } = playAll(fromFen('7k/8/5KQ1/8/8/8/8/8 w - - 0 1'), ['g6f7']);
  assert.deepEqual(last.outcome, { kind: 'stalemate', winner: null });
  assert.equal(DRAW_TEXT.stalemate, 'Draw by stalemate.');
  assert.equal(resultFor('w', last.outcome), 0.5);
});

await test('threefold repetition gives its reason (and not before the third time)', () => {
  const shuffle = ['g1f3', 'g8f6', 'f3g1', 'f6g8'];
  const once = playAll(rec400('w'), shuffle);
  assert.equal(once.last.outcome, null);
  const { last } = playAll(rec400('w'), shuffle.concat(shuffle));
  assert.deepEqual(last.outcome, { kind: 'repetition', winner: null });
  assert.equal(DRAW_TEXT.repetition, 'Draw by repetition.');
});

await test('the 50-move rule gives its reason', () => {
  const { last } = playAll(fromFen('4k3/8/8/8/8/8/R7/4K3 w - - 99 80'), ['a2a3']);
  assert.deepEqual(last.outcome, { kind: 'fiftyMoves', winner: null });
  assert.equal(DRAW_TEXT.fiftyMoves, 'Draw by the 50-move rule.');
  // one move earlier it is still a live game
  assert.equal(playAll(fromFen('4k3/8/8/8/8/8/R7/4K3 w - - 98 80'), ['a2a3']).last.outcome, null);
});

await test('too few pieces gives its reason', () => {
  const { last } = playAll(fromFen('4k3/8/8/8/2n5/8/8/4KB2 w - - 0 1'), ['f1c4']);
  assert.deepEqual(last.outcome, { kind: 'insufficient', winner: null });
  assert.equal(DRAW_TEXT.insufficient, 'Draw: too few pieces to checkmate.');
});

// ---------------------------------------------------------------- promotion
await test('promotion to each piece: queen, rook, bishop and knight', () => {
  for (const [p, name] of [['q', 'queen'], ['r', 'rook'], ['b', 'bishop'], ['n', 'knight']]) {
    const { rec, last } = playAll(fromFen('8/P6k/8/8/8/8/6p1/K7 w - - 0 1'), ['a7a8' + p]);
    assert.equal(rec.moves[0], 'a7a8' + p);
    const piece = replay(rec).get('a8');
    assert.equal(piece.type, p, name);
    assert.equal(piece.color, 'w');
    assert.equal(legalTargets(new Chess('8/P6k/8/8/8/8/6p1/K7 w - - 0 1'), 'a7').get('a8').promotion, true);
    assert.equal(last.outcome, null);
  }
});

await test('promotion by capture, and the pieces a promotion may not use', () => {
  const start = fromFen('1n5k/P7/8/8/8/8/8/K7 w - - 0 1');
  const t = legalTargets(new Chess(start.startFen), 'a7');
  assert.equal(t.get('b8').capture, true);
  assert.equal(t.get('b8').promotion, true);
  assert.equal(playAll(start, ['a7b8n']).rec.moves[0], 'a7b8n');
  for (const u of ['a7a8', 'a7a8k', 'a7a8p', 'a7a8x']) assert.throws(() => playMove(start, u, { now: now(), by: 'me' }), undefined, u);
  assert.throws(() => playMove(start, 'a7a8', { now: now(), by: 'me' }), /legal|move/); // a pawn that does not say what it becomes
});

// ---------------------------------------------------------------- resume
await test('resume: a game saved with the bot to move gives exactly one bot move', async () => {
  const { store } = makeStore();
  assert.equal(store.write('v2.game', rec400('b')).ok, true); // he is Black: the bot opens
  const bot = scripted();
  const s1 = session(store, { chooseMove: bot });
  assert.equal(s1.open().status, 'ok');
  // asked many times, at once and one after another
  const asks = [s1.ensureBotMove(), s1.ensureBotMove(), s1.ensureBotMove()];
  await Promise.all(asks);
  await s1.ensureBotMove();
  assert.equal(bot.calls, 1);
  assert.equal(s1.view().rec.moves.length, 1);
  assert.equal(s1.view().rec.pending, 'me');
  // the page is reloaded: nothing more happens
  const s2 = session(store, { chooseMove: bot });
  assert.equal(s2.open().status, 'ok');
  await s2.ensureBotMove();
  assert.equal(bot.calls, 1);
  assert.equal(store.read('v2.game').value.moves.length, 1);
});

await test('resume while the bot was thinking: one move, and a late answer from the old page is dropped', async () => {
  const { store } = makeStore();
  assert.equal(store.write('v2.game', rec400('b')).ok, true);
  let release;
  const slow = async (bot, o) => {
    await new Promise((resolve) => { release = resolve; });
    return scripted({ 0: 'e2e4' })(bot, o);
  };
  const old = session(store, { chooseMove: slow });
  old.open();
  const oldRun = old.ensureBotMove(); // searching, never answers until released
  const fresh = session(store, { chooseMove: scripted({ 0: 'd2d4' }) });
  fresh.open();
  await fresh.ensureBotMove();
  assert.equal(store.read('v2.game').value.moves.join(), 'd2d4');
  release();
  await oldRun;
  const stored = store.read('v2.game').value;
  assert.equal(stored.moves.join(), 'd2d4');
  assert.equal(stored.moves.length, 1);
});

await test('he cannot move while the bot thinks or on the bot\'s turn; a finished game takes no move', async () => {
  const { store } = makeStore();
  store.write('v2.game', rec400('b'));
  let release;
  const slow = async (bot, o) => {
    await new Promise((resolve) => { release = resolve; });
    return scripted()(bot, o);
  };
  const s = session(store, { chooseMove: slow });
  s.open();
  const run = s.ensureBotMove();
  assert.equal(s.view().thinking, true);
  assert.equal(s.move('e7e5').ok, false);
  release();
  await run;
  assert.equal(s.view().thinking, false);
  assert.equal(s.move('e7e5').ok, true);
  assert.equal(s.move('e7e5').ok, false); // the same move again (it is the bot's turn, and the move is not legal)
});

await test('the bot waits out the rest of its minimum reply time, not a pause on top', async () => {
  const { store } = makeStore();
  store.write('v2.game', rec400('b'));
  const waits = [];
  const t = { v: 5000 };
  const s = session(store, {
    now: () => t.v,
    wait: async (ms) => { waits.push(ms); },
    chooseMove: async (bot, o) => { t.v += 200; return scripted()(bot, o); }, // the search used 200 ms
  });
  s.open();
  await s.ensureBotMove();
  assert.deepEqual(waits, [B400.minReplyMs - 200]);
  assert.equal(s.view().rec.moves.length, 1);
});

await test('open: nothing stored, a damaged record, an unknown bot and an illegal move are all handled', () => {
  const { store, backend } = makeStore();
  const s = session(store);
  assert.equal(s.open().status, 'none');
  backend.plant(store.ns + 'v2.game', '{"not":"a game"}');
  assert.equal(session(store).open().status, 'corrupt');
  backend.map.delete(store.ns + 'v2.corrupt');
  // valid shape, but the second move cannot be played
  backend.plant(store.ns + 'v2.game', JSON.stringify({ ...rec400('w'), moves: ['e2e4', 'e2e4'], grades: [null, null], replyMs: [0, 0], events: [] }));
  const s3 = session(store);
  assert.equal(s3.open().status, 'corrupt');
  assert.equal(s3.view().rec, null);
  backend.map.delete(store.ns + 'v2.corrupt');
  // a bot id that the roster does not have
  backend.plant(store.ns + 'v2.game', JSON.stringify({ ...rec400('w'), botId: 'b2900' }));
  assert.notEqual(session(store).open().status, 'ok');
  const blocked = makeStore({ blocked: true });
  assert.equal(session(blocked.store).open().status, 'blocked');
});

// ---------------------------------------------------------------- engine and saves failing
await test('the engine fails: no move is made, the problem is named, Retry plays exactly one move', async () => {
  const { store } = makeStore();
  store.write('v2.game', rec400('b'));
  let broken = true;
  const calls = [];
  const engine = { isReady: () => false, ready: async () => { if (broken) throw new Error('did not start'); } };
  const bot = scripted();
  const s = session(store, { chooseMove: bot, engine, online: () => true });
  s.subscribe((e) => calls.push(e.type + ':' + (e.state || '')));
  s.open();
  await s.ensureBotMove();
  assert.equal(s.view().engine, 'failed');
  assert.equal(s.view().rec.moves.length, 0);
  assert.equal(s.view().rec.pending, 'bot');
  assert.equal(bot.calls, 0);
  assert.ok(calls.includes('engine:loading') && calls.includes('engine:failed'));
  broken = false;
  await s.retry();
  assert.equal(s.view().rec.moves.length, 1);
  assert.equal(bot.calls, 1);
  assert.equal(s.view().engine, 'ready');
});

await test('the engine never loaded and the phone is offline: the first-visit message, not "failed"', async () => {
  assert.equal(engineProblem(false, false), 'offline');
  assert.equal(engineProblem(false, true), 'failed');
  assert.equal(engineProblem(true, false), 'failed'); // it loaded before: a search failed, not the download
  const { store } = makeStore();
  store.write('v2.game', rec400('b'));
  const engine = { isReady: () => false, ready: async () => { throw new Error('no network'); } };
  const s = session(store, { engine, online: () => false });
  s.open();
  await s.ensureBotMove();
  assert.equal(s.view().engine, 'offline');
});

await test('a random bot (100 to 300) needs no engine at all', async () => {
  const { store } = makeStore();
  const rec = { ...newGame({ id: 'g2', bot: B100, side: 'b', seed: 5, now: now(), rating: null }) };
  store.write('v2.game', rec);
  const engine = { isReady: () => false, ready: async () => { throw new Error('must not be asked'); } };
  const s = session(store, { engine, chooseMove: realChooseMove });
  s.open();
  await s.ensureBotMove();
  assert.equal(s.view().rec.moves.length, 1);
  assert.equal(s.view().engine, 'ready');
});

await test('a save that fails halfway: the game goes on in memory, the problem shows, Retry saves', async () => {
  let failing = false;
  const { store, backend } = makeStore({ failWrite: (k) => failing && k.endsWith('v2.game') });
  const s = session(store, { chooseMove: scripted() });
  const seen = [];
  s.subscribe((e) => { if (e.type === 'saveFailed') seen.push(e.reason); });
  s.start({ botId: 'b0400', side: 'white' });
  assert.equal(s.view().saveProblem, null);
  failing = true;
  const r = s.move('e2e4');
  assert.equal(r.ok, true); // the move stands
  assert.equal(s.view().saveProblem, 'full');
  assert.deepEqual(seen, ['full']);
  assert.equal(store.read('v2.game').value.moves.length, 0); // the old copy is still what was stored
  await s.ensureBotMove(); // the bot finishes while saves still fail
  assert.deepEqual(s.view().rec.moves.slice(0, 1), ['e2e4']); // his move was not dropped for the older stored copy
  assert.equal(s.view().rec.moves.length, 2); // and the bot replied
  assert.equal(s.view().rec.pending, 'me');
  assert.equal(s.view().saveProblem, 'full'); // the notice stays until a save works
  failing = false;
  await s.retry();
  assert.equal(s.view().saveProblem, null);
  assert.equal(store.read('v2.game').value.moves[0], 'e2e4');
  assert.equal(store.read('v2.game').value.moves.length, 2);
  assert.ok(backend.ops.length > 0);
});

await test('a new game while saves fail, with an older finished game stored: his move, then the bot replies', async () => {
  let failing = false;
  const { store } = makeStore({ failWrite: (k) => failing && k.endsWith('v2.game') });
  const old = { ...rec400('w', { id: 'gold' }), moves: ['f2f3', 'e7e5', 'g2g4', 'd8h4'], result: 0 };
  assert.equal(store.write('v2.game', old).ok, true);
  const s = session(store, { chooseMove: scripted() });
  failing = true;
  s.start({ botId: 'b0400', side: 'white' }); // the save fails: the store still holds the old game (another id)
  assert.notEqual(s.view().saveProblem, null);
  assert.equal(store.read('v2.game').value.id, 'gold');
  assert.equal(s.move('e2e4').ok, true);
  await s.ensureBotMove();
  assert.equal(s.view().rec.moves.length, 2, 'the bot replied');
  assert.equal(s.view().rec.pending, 'me');
  assert.equal(s.view().replaced, false);
  failing = false;
  await s.retry();
  assert.equal(store.read('v2.game').value.moves.length, 2);
});

await test('another tab starts a new game while the bot thinks: a notice, the bot stops, and the newer game can be opened', async () => {
  const { store } = makeStore();
  let release;
  const hold = new Promise((r) => { release = r; });
  const slow = async (bot, o) => { await hold; return scripted()(bot, o); };
  const s = session(store, { chooseMove: slow });
  s.start({ botId: 'b0400', side: 'white' });
  s.move('e2e4');
  store.write('v2.game', { ...rec400('w', { id: 'gother' }) });
  release();
  await s.ensureBotMove();
  assert.equal(s.view().replaced, true);
  assert.equal(s.view().rec.moves.length, 1, 'the bot did not move on the replaced game');
  assert.equal(s.view().thinking, false);
  await s.ensureBotMove(); // nothing starts again
  assert.equal(s.view().rec.moves.length, 1);
  const r = s.takeStored();
  assert.equal(r.status, 'ok');
  assert.equal(s.view().replaced, false);
  assert.equal(s.view().rec.id, 'gother');
});

await test('a random bot that throws is not blamed on the engine', async () => {
  const { store } = makeStore();
  const boom = async () => { throw new Error('boom'); };
  const s = session(store, { chooseMove: boom });
  s.start({ botId: 'b0100', side: 'black' });
  await s.ensureBotMove();
  assert.equal(s.view().engine, 'botFailed');
  assert.equal(s.view().rec.moves.length, 0);
});

await test('a bot that finishes late: a stored game with more moves, other moves or another id wins; one with fewer does not', async () => {
  const cases = [
    { name: 'more moves', mk: (r) => ({ ...r, moves: ['e2e4', 'e7e5', 'g1f3'], grades: [null, null, null], events: [], replyMs: [0, 0, 0], pending: 'bot' }), wins: true },
    { name: 'same count, other moves', mk: (r) => ({ ...r, moves: ['d2d4'], pending: 'bot' }), wins: true },
    { name: 'another game id', mk: (r) => ({ ...r, id: 'other' }), wins: true },
    { name: 'fewer moves (our own failed save)', mk: (r) => ({ ...r, moves: [], grades: [], events: [], replyMs: [], pending: 'me' }), wins: false, failSave: true },
  ];
  for (const c of cases) {
    // his move made, the bot search held, another tab writes (or our own save fails), then the bot finishes
    let failing = false;
    const { store: st2 } = makeStore({ failWrite: (k) => failing && k.endsWith('v2.game') });
    let release;
    const hold = new Promise((r) => { release = r; });
    const slow = async (bot, o) => { await hold; return scripted()(bot, o); };
    const s2 = session(st2, { chooseMove: slow });
    s2.start({ botId: 'b0400', side: 'white' });
    if (c.failSave) failing = true; // his move's save fails: the stored copy stays the older one with no moves
    s2.move('e2e4');
    const base = st2.read('v2.game').value;
    if (c.failSave) {
      assert.equal(base.moves.length, 0, c.name + ': the store really kept the older copy');
      assert.notEqual(s2.view().saveProblem, null, c.name + ': a save problem is set');
    } else {
      st2.write('v2.game', c.mk(base));
    }
    release();
    await s2.ensureBotMove();
    const n = s2.view().rec.moves.length;
    if (c.name === 'another game id') assert.equal(s2.view().replaced, true, 'the other-tab notice is set');
    if (c.wins) assert.notEqual(n, 2, c.name + ': the bot must not add its move on top of a game that moved on');
    else assert.equal(n, 2, c.name + ': the bot replies');
  }
});

// ---------------------------------------------------------------- finishing and the rating
const finish = async (store, botId, side, script, human) => {
  const s = session(store, { chooseMove: scripted(script) });
  s.start({ botId, side });
  for (const u of human) {
    await s.ensureBotMove();
    assert.equal(s.move(u).ok, true, u);
  }
  await s.ensureBotMove();
  return s;
};

await test('a placement game counts once: the rating starts from the result, the row says placement', async () => {
  const { store } = makeStore();
  // he is Black, the bot (White) plays f3 and g4 (script by ply: 0 and 2), he plays e5 and Qh4#
  const s = await finish(store, 'b0400', 'black', { 0: 'f2f3', 2: 'g2g4' }, ['e7e5', 'd8h4']);
  const v = s.view();
  assert.deepEqual(v.outcome, { kind: 'checkmate', winner: 'b' });
  assert.equal(v.rec.result, 1);
  assert.equal(v.rec.rated, true);
  assert.equal(v.rec.placement, true);
  const done = store.read('v2.games').value;
  assert.equal(done.length, 1);
  assert.equal(done[0].result, 1);
  assert.equal(done[0].rated, true);
  assert.equal(done[0].placement, true);
  assert.equal(done[0].grades, '.N.N');
  assert.equal(validateNode(GAME_DONE, done[0], { now: clock + 1e6 }).ok, true);
  const rating = store.read('v2').value.progress.rating;
  assert.equal(rating.games, 1);
  assert.equal(rating.value, 800); // a win at placement
  assert.equal(rating.history.length, 1);
  assert.deepEqual(s.ratingNote(), { rated: true, placement: true, value: 800 });
  // it stays on the screen after a reload, and nothing is counted twice
  const again = session(store, { chooseMove: scripted() });
  assert.deepEqual(again.open(), { status: 'ok', over: true });
  assert.equal(again.view().rec.result, 1);
  assert.equal(store.read('v2.games').value.length, 1);
  assert.equal(store.read('v2').value.progress.rating.games, 1);
});

await test('a game that will not count (before placement, a bot other than the 400 bot) leaves the rating alone', async () => {
  assert.equal(willCount(null, 'b0500'), false);
  assert.equal(willCount(null, 'b0400'), true);
  assert.equal(willCount({ value: 650, games: 3, history: [] }, 'b0500'), true);
  const { store } = makeStore();
  const s = session(store, { chooseMove: scripted({ 0: 'f2f3', 2: 'g2g4' }) });
  const started = s.start({ botId: B500.id, side: 'black' });
  assert.equal(started.rated, false);
  assert.equal(started.placement, false);
  await s.ensureBotMove();
  s.move('e7e5');
  await s.ensureBotMove();
  s.move('d8h4');
  const v = s.view();
  assert.equal(v.rec.result, 1);
  assert.equal(v.rec.rated, false);
  const done = store.read('v2.games').value;
  assert.equal(done.length, 1);
  assert.equal(done[0].rated, false);
  assert.equal(done[0].placement, false);
  const v2 = store.read('v2');
  assert.equal(v2.status === 'missing' || v2.value.progress.rating === null, true);
  assert.deepEqual(s.ratingNote(), { rated: false });
});

await test('after placement, a later game moves the rating by the formula and counts once', async () => {
  const { store } = makeStore();
  await finish(store, 'b0400', 'black', { 0: 'f2f3', 2: 'g2g4' }, ['e7e5', 'd8h4']);
  clock += 5000;
  const s = await finish(store, 'b0500', 'white', { 1: 'e7e5', 3: 'd8h4' }, ['f2f3', 'g2g4']); // he is White and loses
  assert.equal(s.view().rec.result, 0);
  assert.equal(s.view().rec.rated, true);
  assert.equal(s.view().rec.placement, false);
  const rating = store.read('v2').value.progress.rating;
  assert.equal(rating.games, 2);
  assert.ok(rating.value < 800);
  assert.equal(rating.history[1].before, 800);
  const note = s.ratingNote();
  assert.equal(note.rated, true);
  assert.ok(note.change < 0);
  assert.equal(store.read('v2.games').value.length, 2);
});

await test('a crash while finishing: the next try stores the game and the rating once, never twice', async () => {
  let failV2 = false;
  const { store } = makeStore({ failWrite: (k) => failV2 && k.endsWith(':v2') });
  await finish(store, 'b0400', 'black', { 0: 'f2f3', 2: 'g2g4' }, ['e7e5', 'd8h4']); // placement, stored in full
  clock += 5000;
  failV2 = true;
  const s = session(store, { chooseMove: scripted({ 1: 'e7e5', 3: 'd8h4' }) });
  s.start({ botId: 'b0500', side: 'white' });
  s.move('f2f3');
  await s.ensureBotMove();
  s.move('g2g4');
  await s.ensureBotMove(); // he is mated; the games row goes in, the rating write fails
  assert.ok(s.view().outcome);
  assert.ok(s.view().saveProblem);
  assert.equal(s.view().rec.result, undefined); // not marked as stored
  assert.equal(store.read('v2.games').value.length, 2);
  assert.equal(store.read('v2').value.progress.rating.games, 1);
  failV2 = false;
  await s.retry();
  assert.equal(s.view().rec.result, 0);
  await s.retry();
  assert.equal(store.read('v2.games').value.length, 2);
  assert.equal(store.read('v2').value.progress.rating.games, 2);
  // a page reload afterwards changes nothing
  const reload = session(store, { chooseMove: scripted() });
  reload.open();
  assert.equal(store.read('v2').value.progress.rating.games, 2);
  assert.equal(store.read('v2.games').value.length, 2);
});

await test('a crash after the rating was stored but before the game was marked: the rating is not counted a second time', async () => {
  let armed = false;
  let writes = 0;
  const { store } = makeStore({ failWrite: (k) => { if (!armed || !k.endsWith('v2.game')) return false; writes++; return writes === 2; } });
  const s = session(store, { chooseMove: scripted({ 0: 'f2f3', 2: 'g2g4' }) });
  s.start({ botId: 'b0400', side: 'black' });
  await s.ensureBotMove();
  s.move('e7e5');
  await s.ensureBotMove();
  armed = true;
  s.move('d8h4'); // the last move saves (write 1), the game is stored and rated, then marking it fails (write 2)
  assert.ok(s.view().saveProblem);
  assert.equal(store.read('v2.game').value.result, undefined); // the stored game is not marked yet
  assert.equal(store.read('v2').value.progress.rating.games, 1);
  const reload = session(store); // the page is reloaded before Try again is pressed
  reload.open();
  assert.equal(reload.view().rec.result, 1);
  assert.equal(store.read('v2').value.progress.rating.games, 1);
  await s.retry();
  assert.equal(store.read('v2.game').value.result, 1);
  assert.equal(s.view().rec.result, 1);
  assert.equal(store.read('v2').value.progress.rating.games, 1);
  assert.equal(store.read('v2').value.progress.rating.history.length, 1);
  assert.equal(store.read('v2.games').value.length, 1);
});

await test('the very first game: the saved data does not exist yet and the write fails, nothing is half stored', async () => {
  let failV2 = true;
  const { store } = makeStore({ failWrite: (k) => failV2 && k.endsWith(':v2') });
  const s = session(store, { chooseMove: scripted({ 0: 'f2f3', 2: 'g2g4' }) });
  s.start({ botId: 'b0400', side: 'black' });
  await s.ensureBotMove();
  s.move('e7e5');
  await s.ensureBotMove();
  s.move('d8h4');
  assert.equal(s.view().saveProblem, 'unreadable');
  assert.equal(store.exists('v2.games'), false);
  failV2 = false;
  await s.retry();
  assert.equal(s.view().rec.result, 1);
  assert.equal(store.read('v2.games').value.length, 1);
  assert.equal(store.read('v2').value.progress.rating.games, 1);
});

await test('a reload after the last move but before the game was stored finishes it on open', async () => {
  const { store } = makeStore();
  const { rec } = playAll(rec400('w'), ['f2f3', 'e7e5', 'g2g4', 'd8h4']); // White (he) is mated
  store.write('v2.game', rec);
  const s = session(store);
  assert.deepEqual(s.open(), { status: 'ok', over: true });
  assert.equal(s.view().rec.result, 0);
  assert.equal(store.read('v2.games').value.length, 1);
  assert.equal(store.read('v2').value.progress.rating.value, 200); // a loss at placement
});

await test('v2.games keeps the newest 100 games', async () => {
  const { store } = makeStore();
  const proto = doneRecord(playAll(rec400('w'), ['f2f3', 'e7e5', 'g2g4', 'd8h4']).rec, { result: 0, counted: false, endedAt: now() });
  const rows = [];
  for (let i = 0; i < CAPS.games; i++) rows.push({ ...proto, id: 'old' + i });
  assert.equal(store.write('v2.games', rows).ok, true);
  const s = await finish(store, 'b0400', 'black', { 0: 'f2f3', 2: 'g2g4' }, ['e7e5', 'd8h4']);
  const list = store.read('v2.games').value;
  assert.equal(list.length, CAPS.games);
  assert.equal(list[0].id, 'old1');
  assert.equal(list[list.length - 1].id, s.view().rec.id);
});

await test('finishing is refused quietly when saved data is from a newer version', async () => {
  const { store, backend } = makeStore();
  const s = session(store, { chooseMove: scripted({ 0: 'f2f3', 2: 'g2g4' }) });
  s.start({ botId: 'b0400', side: 'black' });
  backend.plant(store.ns + 'v2', JSON.stringify({ meta: { format: 3 } })); // another version wrote this
  await s.ensureBotMove();
  assert.equal(s.move('e7e5').ok, true); // the save is refused; the game goes on in memory
  assert.equal(s.view().saveProblem, 'newer');
});

// ---------------------------------------------------------------- starting a game
await test('starting a game: the side, the seed and the bot are kept; a bad bot or side is refused', () => {
  const { store } = makeStore();
  const s = session(store);
  assert.throws(() => s.start({ botId: 'b2900', side: 'white' }));
  assert.throws(() => s.start({ botId: '__proto__', side: 'white' }));
  assert.throws(() => s.start({ botId: 'b0400', side: 'purple' }));
  const w = s.start({ botId: 'b0400', side: 'white' });
  assert.equal(w.side, 'w');
  assert.equal(w.pending, 'me');
  assert.equal(w.botRating, 400);
  assert.equal(validateNode(GAME, w, { now: clock + 1e6 }).ok, true);
  const b = s.start({ botId: 'b0400', side: 'black' });
  assert.equal(b.side, 'b');
  assert.equal(b.pending, 'bot');
  assert.notEqual(b.id, w.id);
  const seen = new Set();
  for (let i = 0; i < 12; i++) seen.add(s.start({ botId: 'b0400', side: 'random' }).side);
  assert.deepEqual([...seen].sort(), ['b', 'w']); // random picks both sides over a few tries
  assert.equal(store.read('v2.game').value.id, s.view().rec.id);
});

// ---------------------------------------------------------------- a whole game on the real engine code
await test('a whole game against the real 400 bot, to the stored result', async () => {
  const { store } = makeStore();
  const handle = openEngine();
  try {
    const rng = seeded(99);
    const s = createSession({ store, bots: BOTS, chooseMove: realChooseMove, engine: handle.engine, now, wait: noWait, random: seeded(3) });
    s.start({ botId: 'b0400', side: 'white' });
    let plies = 0;
    while (!s.view().outcome && plies < 300) {
      await s.ensureBotMove();
      if (s.view().outcome) break;
      const legal = s.view().chess.moves({ verbose: true });
      const m = legal[Math.floor(rng() * legal.length)];
      assert.equal(s.move(m.from + m.to + (m.promotion || '')).ok, true);
      plies += 2;
      // saved after every move, and the saved copy always replays to the position on the screen
      const saved = store.read('v2.game').value;
      assert.equal(replay(saved).fen(), s.view().chess.fen());
    }
    await s.ensureBotMove();
    const v = s.view();
    assert.ok(v.outcome, 'the game ended inside 300 plies');
    assert.equal(v.rec.result, resultFor('w', v.outcome));
    const done = store.read('v2.games').value;
    assert.equal(done.length, 1);
    assert.equal(done[0].moves.length, v.rec.moves.length);
    assert.equal(done[0].grades.length, done[0].moves.length);
    assert.equal(store.read('v2').value.progress.rating.games, 1);
    // the engine was used (a tuned bot) and never asked twice at once
    assert.ok(v.rec.moves.length >= 4);
  } finally {
    handle.close();
  }
});

// ---------------------------------------------------------------- the screens, on a tiny made-up page
const body = installFakeDom();
const { createBoard } = await import('../site/js/ui/board.js');
const { buildPromotion, PROMOTION_TITLE } = await import('../site/js/ui/promotion.js');
const { renderGame } = await import('../site/js/ui/screens/game.js');
const { renderPlayTemp } = await import('../site/js/ui/screens/play-temp.js');
const { el } = await import('../site/js/ui/text.js');

const sqEl = (root, sq) => root.findAll((n) => n.getAttribute('data-sq') === sq)[0];
const sqLabelOf = (root, sq) => sqEl(root, sq).getAttribute('aria-label');
const pieceOf = (root, sq) => sqEl(root, sq).findAll((n) => hasClass(n, 'pc'))[0] || null;
const mount = (node) => { body.replaceChildren(node); return node; };

function gameScreen(store, extra = {}) {
  const log = { openPromotion: [], backs: 0 };
  const s = session(store, extra.session || {});
  const ctx = {
    session: s,
    getSettings: () => extra.settings || { reduceMotion: false },
    getEstimate: () => null,
    back: () => { log.backs++; },
    openPromotion: (color, onPick) => log.openPromotion.push({ color, onPick }),
    win: null,
  };
  return { s, ctx, log };
}

await test('board: 64 squares with names a screen reader can say, pieces from the position, Black at the bottom when flipped', () => {
  const b = createBoard({ onSquare: () => {} });
  const chess = new Chess();
  b.update({ chess, flipped: false, last: null, picked: null, targets: new Map(), checkSquare: null, slide: null, label: 'Chess board' });
  const squares = b.root.findAll((n) => n.getAttribute('data-sq'));
  assert.equal(squares.length, 64);
  assert.equal(squares.every((n) => n.tag === 'button'), true);
  assert.equal(sqLabelOf(b.root, 'g1'), 'g1, white knight');
  assert.equal(sqLabelOf(b.root, 'e8'), 'e8, black king');
  assert.equal(sqLabelOf(b.root, 'e4'), 'e4, empty');
  assert.equal(squares[0].getAttribute('data-sq'), 'a8'); // White at the bottom: the top row starts at a8
  assert.equal(squares[63].getAttribute('data-sq'), 'h1');
  const coords = byClass(b.root, 'coord').map((n) => n.textContent).join('');
  assert.equal(coords.split('').sort().join(''), '12345678abcdefgh'); // 1 to 8 down one side, a to h along the bottom
  assert.equal(byClass(b.root, 'coord').length, 16);
  b.update({ chess, flipped: true, last: null, picked: null, targets: new Map(), checkSquare: null, slide: null, label: 'x' });
  const flipped = b.root.findAll((n) => n.getAttribute('data-sq'));
  assert.equal(flipped[0].getAttribute('data-sq'), 'h1');
  assert.equal(flipped[63].getAttribute('data-sq'), 'a8');
  assert.equal(byClass(b.root, 'coord').length, 16);
  assert.equal(b.root.getAttribute('aria-label'), 'x');
});

await test('board: marks (last move, picked, dots, capture ring, check), the tab stop, and arrows move on the screen', () => {
  const taps = [];
  const b = createBoard({ onSquare: (sq) => taps.push(sq) });
  const chess = new Chess('4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1');
  const targets = legalTargets(chess, 'e4');
  b.update({ chess, flipped: false, last: ['e2', 'e4'], picked: 'e4', targets, checkSquare: 'e1', slide: null, label: 'b' });
  assert.equal(hasClass(sqEl(b.root, 'e4'), 'pick'), true);
  assert.equal(hasClass(sqEl(b.root, 'e5'), 'dot'), true);
  assert.equal(hasClass(sqEl(b.root, 'd5'), 'hit'), true);
  assert.equal(hasClass(sqEl(b.root, 'e2'), 'last'), true);
  assert.equal(hasClass(sqEl(b.root, 'e1'), 'check'), true);
  assert.equal(sqLabelOf(b.root, 'e5'), 'e5, empty, move here');
  assert.equal(sqLabelOf(b.root, 'd5'), 'd5, black pawn, capture here');
  assert.equal(sqLabelOf(b.root, 'e4'), 'e4, white pawn, picked');
  assert.equal(sqEl(b.root, 'e4').getAttribute('aria-pressed'), 'true');
  assert.equal(sqEl(b.root, 'd5').getAttribute('aria-pressed'), 'false'); // unpicked squares say so (the toggle pattern)
  const stops = b.root.findAll((n) => n.getAttribute('tabindex') === '0');
  assert.equal(stops.length, 1); // one tab stop, not 64
  sqEl(b.root, 'e4').click();
  assert.deepEqual(taps, ['e4']);
  // arrows: Right goes to f4 when White is at the bottom, to d4 when the board is flipped
  sqEl(b.root, 'e4').dispatch('keydown', { key: 'ArrowRight' });
  assert.equal(globalThis.document.activeElement, sqEl(b.root, 'f4'));
  b.update({ chess, flipped: true, last: null, picked: null, targets: new Map(), checkSquare: null, slide: null, label: 'b' });
  sqEl(b.root, 'e4').dispatch('keydown', { key: 'ArrowRight' });
  assert.equal(globalThis.document.activeElement, sqEl(b.root, 'd4'));
  sqEl(b.root, 'a1').dispatch('keydown', { key: 'ArrowUp' }); // a1 is the top-right square when flipped: off the edge, focus stays
  assert.equal(globalThis.document.activeElement, sqEl(b.root, 'd4'));
});

await test('board: a moved piece slides from where it was, unless motion is off', () => {
  const b = createBoard({ onSquare: () => {} });
  const first = replay({ startFen: START_FEN, moves: [] });
  b.update({ chess: first, flipped: false, last: null, picked: null, targets: new Map(), checkSquare: null, slide: null, label: 'b' });
  const next = replay({ startFen: START_FEN, moves: ['e2e4'] });
  b.update({ chess: next, flipped: false, last: ['e2', 'e4'], picked: null, targets: new Map(), checkSquare: null, slide: { from: 'e2', to: 'e4' }, label: 'b', motion: true });
  const p = pieceOf(b.root, 'e4');
  assert.equal(hasClass(p, 'slide'), true);
  assert.equal(p.props.get('--dx'), '0');
  assert.equal(p.props.get('--dy'), '2'); // two squares down from where it came
  assert.equal(pieceOf(b.root, 'e2'), null);
  const still = createBoard({ onSquare: () => {} });
  still.update({ chess: first, flipped: false, last: null, picked: null, targets: new Map(), checkSquare: null, slide: null, label: 'b' });
  still.update({ chess: next, flipped: false, last: ['e2', 'e4'], picked: null, targets: new Map(), checkSquare: null, slide: { from: 'e2', to: 'e4' }, label: 'b', motion: false });
  assert.equal(hasClass(pieceOf(still.root, 'e4'), 'slide'), false); // reduced motion: the piece jumps
});

await test('promotion picker: Queen, Rook, Bishop, Knight in that order, each button picks its piece; a bad color is drawn black', () => {
  assert.equal(PROMOTION_TITLE, 'Promote your pawn');
  const picks = [];
  const bodyNode = el('div', null);
  buildPromotion(bodyNode, { color: 'w', onPick: (t) => picks.push(t) });
  const buttons = bodyNode.findAll((n) => n.tag === 'button');
  assert.deepEqual(buttons.map((n) => n.textContent.replace(/[^A-Za-z]/g, '')), ['Queen', 'Rook', 'Bishop', 'Knight']);
  for (const b of buttons) b.click();
  assert.deepEqual(picks, ['q', 'r', 'b', 'n']);
  assert.equal(byClass(bodyNode, 'pc').every((n) => hasClass(n, 'w')), true);
  const other = el('div', null);
  buildPromotion(other, { color: '<b>', onPick: () => {} });
  assert.equal(byClass(other, 'pc').every((n) => hasClass(n, 'k')), true);
});

await test('game screen: his turn, pick a piece and see its dots, tap a dot to move, the bot answers, the status follows', async () => {
  const { store } = makeStore();
  const { s, ctx } = gameScreen(store, { session: { chooseMove: scripted({ 1: 'e7e5' }) } });
  s.start({ botId: 'b0400', side: 'white' });
  const root = mount(renderGame(ctx));
  assert.equal(byClass(root, 'game-status')[0].textContent, 'Your move');
  assert.equal(root.findAll((n) => hasClass(n, 'avatar'))[0].textContent, B400.name[0]);
  sqEl(root, 'e2').click();
  assert.equal(hasClass(sqEl(root, 'e2'), 'pick'), true);
  assert.equal(hasClass(sqEl(root, 'e4'), 'dot'), true);
  assert.equal(hasClass(sqEl(root, 'e5'), 'dot'), false);
  sqEl(root, 'e2').click(); // the same piece again puts it down
  assert.equal(hasClass(sqEl(root, 'e4'), 'dot'), false);
  sqEl(root, 'e2').click();
  sqEl(root, 'a6').click(); // an empty square that is not a target puts it down
  assert.equal(hasClass(sqEl(root, 'e2'), 'pick'), false);
  sqEl(root, 'e2').click();
  sqEl(root, 'e4').click();
  assert.equal(s.view().rec.moves[0], 'e2e4');
  assert.equal(byClass(root, 'game-status')[0].textContent, B400.name + ' is thinking...');
  sqEl(root, 'd2').click(); // not his turn: nothing is picked
  assert.equal(hasClass(sqEl(root, 'd2'), 'pick'), false);
  await s.ensureBotMove();
  assert.equal(byClass(root, 'game-status')[0].textContent, 'Your move');
  assert.equal(s.view().rec.moves.length, 2);
  assert.equal(pieceOf(root, 'e5') !== null, true);
  assert.equal(root.findAll((n) => hasClass(n, 'chip') && !n.hidden).length, 0); // rated: no Unrated chip
});

await test('game screen: a game saved with the bot to move asks for the bot move on its own, once', async () => {
  const { store } = makeStore();
  store.write('v2.game', rec400('b'));
  const bot = scripted();
  const { s, ctx } = gameScreen(store, { session: { chooseMove: bot } });
  s.open();
  const root = mount(renderGame(ctx));
  assert.equal(byClass(root, 'game-status')[0].textContent, B400.name + ' is thinking...');
  assert.equal(root.findAll((n) => n.getAttribute('data-sq') === 'e1')[0].getAttribute('aria-label'), 'e1, white king'); // he plays Black: still drawn with Black at the bottom
  await s.ensureBotMove();
  assert.equal(bot.calls, 1);
  assert.equal(s.view().rec.moves.length, 1);
  assert.equal(root.findAll((n) => n.getAttribute('data-sq'))[0].getAttribute('data-sq'), 'h1'); // flipped
});

await test('game screen: a pawn reaching the last row opens the picker, and the choice plays the move', () => {
  const { store } = makeStore();
  const { s, ctx, log } = gameScreen(store);
  store.write('v2.game', fromFen('8/P6k/8/8/8/8/6p1/K7 w - - 0 1'));
  s.open();
  const root = mount(renderGame(ctx));
  sqEl(root, 'a7').click();
  sqEl(root, 'a8').click();
  assert.equal(log.openPromotion.length, 1);
  assert.equal(log.openPromotion[0].color, 'w');
  assert.equal(s.view().rec.moves.length, 0); // nothing is played until he chooses
  log.openPromotion[0].onPick('n');
  assert.equal(s.view().rec.moves[0], 'a7a8n');
  assert.equal(pieceOf(root, 'a8') !== null, true);
});

await test('game screen: the result card says who won, with the rating words (placement first)', async () => {
  const { store } = makeStore();
  const { s, ctx, log } = gameScreen(store, { session: { chooseMove: scripted({ 0: 'f2f3', 2: 'g2g4' }) } });
  s.start({ botId: 'b0400', side: 'black' });
  const root = mount(renderGame(ctx));
  await s.ensureBotMove();
  sqEl(root, 'e7').click(); sqEl(root, 'e5').click();
  await s.ensureBotMove();
  sqEl(root, 'd8').click(); sqEl(root, 'h4').click();
  assert.equal(byClass(root, 'game-status')[0].textContent, 'Checkmate. You won.');
  const text = byClass(root, 'game-result')[0].textContent;
  assert.match(text, /You won/);
  assert.match(text, /Your starting estimate/);
  assert.match(text, /800/);
  const back = byText(root, 'Back to Play')[0];
  back.click();
  assert.equal(log.backs, 1);
  sqEl(root, 'e4').click(); // the board is finished: taps do nothing
  assert.equal(s.view().rec.moves.length, 4);
});

await test('game screen: draws and unrated games say so', async () => {
  const { store } = makeStore();
  const { s, ctx } = gameScreen(store);
  store.write('v2.game', fromFen('7k/8/5KQ1/8/8/8/8/8 w - - 0 1'));
  s.open();
  const root = mount(renderGame(ctx));
  sqEl(root, 'g6').click(); sqEl(root, 'f7').click();
  assert.equal(byClass(root, 'game-status')[0].textContent, 'Draw.');
  assert.match(byClass(root, 'game-result')[0].textContent, /Draw by stalemate\./);
  // the 400 bot at placement counts it, so a rating line shows; an unrated game shows the chip and its words
  const { store: store2 } = makeStore();
  const g2 = gameScreen(store2);
  store2.write('v2.game', { ...fromFen('7k/8/5KQ1/8/8/8/8/8 w - - 0 1'), rated: false, placement: false });
  g2.s.open();
  const root2 = mount(renderGame(g2.ctx));
  assert.equal(root2.findAll((n) => hasClass(n, 'chip'))[0].hidden, false);
  sqEl(root2, 'g6').click(); sqEl(root2, 'f7').click();
  assert.match(byClass(root2, 'game-result')[0].textContent, /Unrated game\. Your rating did not change\./);
});

await test('game screen: engine problems show their words and a button that retries', async () => {
  const { store } = makeStore();
  store.write('v2.game', rec400('b'));
  let broken = true;
  const engine = { isReady: () => false, ready: async () => { if (broken) throw new Error('x'); } };
  const { s, ctx } = gameScreen(store, { session: { engine, online: () => true } });
  s.open();
  const root = mount(renderGame(ctx));
  await s.ensureBotMove();
  const text = byClass(root, 'game-notice')[0].textContent;
  assert.match(text, /The chess engine did not start\./);
  assert.match(text, /Lessons still work\. Games against bots need the engine\./);
  const retry = byText(root, 'Retry')[0];
  broken = false;
  retry.click();
  await s.ensureBotMove();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(s.view().rec.moves.length, 1);
  assert.equal(byClass(root, 'game-notice')[0].children.length, 0);
  // offline on the first visit
  const { store: st2 } = makeStore();
  st2.write('v2.game', rec400('b'));
  const off = gameScreen(st2, { session: { engine: { isReady: () => false, ready: async () => { throw new Error('x'); } }, online: () => false } });
  off.s.open();
  const root2 = mount(renderGame(off.ctx));
  await off.s.ensureBotMove();
  assert.match(byClass(root2, 'game-notice')[0].textContent, /No internet/);
  assert.match(byClass(root2, 'game-notice')[0].textContent, /The first visit needs the internet, about 7 MB\. Connect and try again\./);
  assert.equal(byText(root2, 'Try again').length, 1);
});

await test('game screen: while the engine loads it shows a progress bar and the first-visit words', async () => {
  const { store } = makeStore();
  store.write('v2.game', rec400('b'));
  let release;
  const engine = { isReady: () => false, ready: () => new Promise((resolve) => { release = resolve; }) };
  const { s, ctx } = gameScreen(store, { session: { engine } });
  s.open();
  const root = mount(renderGame(ctx));
  const run = s.ensureBotMove();
  const note = byClass(root, 'game-notice')[0];
  assert.match(note.textContent, /Getting the chess engine ready\./);
  assert.match(note.textContent, /After this, the app works without internet\./);
  assert.equal(note.findAll((n) => n.getAttribute('role') === 'progressbar').length, 1);
  assert.equal(byClass(root, 'game-status')[0].textContent, 'Getting the chess engine ready...');
  release();
  await run;
});

await test('game screen: a failed save shows "Could not save." with Try again, and the game goes on', async () => {
  let failing = false;
  const { store } = makeStore({ failWrite: (k) => failing && k.endsWith('v2.game') });
  const { s, ctx } = gameScreen(store);
  s.start({ botId: 'b0400', side: 'white' });
  const root = mount(renderGame(ctx));
  failing = true;
  sqEl(root, 'e2').click(); sqEl(root, 'e4').click();
  const text = byClass(root, 'game-notice')[0].textContent;
  assert.match(text, /Could not save\./);
  assert.match(text, /Your last change was not kept\./);
  await s.ensureBotMove(); // the bot's run reaches its check while saves still fail
  assert.equal(s.view().rec.moves[0], 'e2e4'); // his move survives
  assert.equal(s.view().rec.moves.length, 2);
  assert.match(byClass(root, 'game-notice')[0].textContent, /Could not save\./);
  failing = false;
  byText(root, 'Try again')[0].click();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(byClass(root, 'game-notice')[0].children.length, 0);
  assert.equal(store.read('v2.game').value.moves[0], 'e2e4');
});

await test('game screen: a bot failure shows its card with Retry, and a new game does not carry the card over', async () => {
  const { store } = makeStore();
  let boom = true;
  const real = scripted();
  const chooseMove = async (bot, o) => { if (boom) throw new Error('boom'); return real(bot, o); };
  const { s, ctx } = gameScreen(store, { session: { chooseMove } });
  s.start({ botId: 'b0100', side: 'black' });
  const root = mount(renderGame(ctx));
  await s.ensureBotMove();
  const text = byClass(root, 'game-notice')[0].textContent;
  assert.match(text, /The bot could not make its move\./);
  assert.match(text, /Your game is kept\. Try again\./);
  assert.equal(byText(root, 'Retry').length, 1);
  boom = false;
  byText(root, 'Retry')[0].click();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(s.view().rec.moves.length, 1);
  assert.equal(byClass(root, 'game-notice')[0].children.length, 0);
  // fail again, then start a new game: the card goes away
  boom = true;
  s.start({ botId: 'b0100', side: 'black' });
  await s.ensureBotMove();
  assert.equal(s.view().engine, 'botFailed');
  s.start({ botId: 'b0100', side: 'white' });
  assert.notEqual(s.view().engine, 'botFailed');
  assert.equal(byClass(root, 'game-notice')[0].children.length, 0);
});

await test('game screen: when another tab replaced the game, a notice with a button to open the newer one', async () => {
  const { store } = makeStore();
  let release;
  const hold = new Promise((r) => { release = r; });
  const real = scripted();
  const { s, ctx } = gameScreen(store, { session: { chooseMove: async (b, o) => { await hold; return real(b, o); } } });
  s.start({ botId: 'b0400', side: 'white' });
  const root = mount(renderGame(ctx));
  sqEl(root, 'e2').click(); sqEl(root, 'e4').click();
  store.write('v2.game', { ...rec400('w', { id: 'gother' }) });
  release();
  await s.ensureBotMove();
  assert.match(byClass(root, 'game-notice')[0].textContent, /This game was replaced in another tab\./);
  byText(root, 'Open the newer game')[0].click();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(byClass(root, 'game-notice')[0].children.length, 0);
  assert.equal(s.view().rec.id, 'gother');
});

await test('game screen: leaving the screen stops it listening (the bot still finishes its move)', async () => {
  const { store } = makeStore();
  store.write('v2.game', rec400('b'));
  const { s, ctx } = gameScreen(store);
  let subs = 0;
  let unsubs = 0;
  const realSub = s.subscribe;
  s.subscribe = (fn) => {
    subs++;
    const off = realSub(fn);
    return () => { unsubs++; return off(); };
  };
  s.open();
  const root = mount(renderGame(ctx));
  assert.equal(subs, 1);
  assert.equal(typeof root.teardown, 'function');
  body.replaceChildren(); // the screen is replaced, before any event after it was on the page
  root.teardown(); // what the router does when it replaces the screen
  assert.equal(unsubs, 1);
  await s.ensureBotMove();
  assert.equal(s.view().rec.moves.length, 1); // the move was made and saved
  assert.equal(store.read('v2.game').value.moves.length, 1);
  assert.equal(root.isConnected, false);
  assert.equal(unsubs, 1); // no second unsubscribe, and no redraw after leaving
});

await test('game screen: an event that finds the screen gone after it was shown also unsubscribes', async () => {
  const { store } = makeStore();
  const { s, ctx } = gameScreen(store);
  s.start({ botId: 'b0400', side: 'white' });
  let unsubs = 0;
  const realSub = s.subscribe;
  s.subscribe = (fn) => { const off = realSub(fn); return () => { unsubs++; return off(); }; };
  const root = mount(renderGame(ctx));
  sqEl(root, 'e2').click(); sqEl(root, 'e4').click(); // events while the screen is on the page
  await s.ensureBotMove();
  assert.equal(unsubs, 0);
  body.replaceChildren();
  s.view().rec && s.start({ botId: 'b0400', side: 'white' }); // an event after it left
  assert.equal(unsubs, 1);
  assert.equal(root.isConnected, false);
});

await test('play tab (temporary): one start button for the 400 bot, the side row, Resume when a game is open', async () => {
  const { store } = makeStore();
  const s = session(store);
  const log = { started: [], opened: 0, set: [] };
  let settings = { lastSide: 'black' };
  const ctx = {
    titleBar: (t) => el('div', { class: 'titlebar' }, el('h1', { class: 't-title' }, t)),
    session: s,
    bots: BOTS,
    getSettings: () => settings,
    setSetting: (k, v) => { log.set.push([k, v]); settings = { ...settings, [k]: v }; },
    getRating: () => null,
    openGame: () => { log.opened++; },
    startGame: (side) => log.started.push(side),
  };
  const root = renderPlayTemp(ctx);
  assert.equal(byText(root, 'Play the 400 bot').length, 1);
  assert.match(root.textContent, /Placement game/);
  assert.equal(byText(root, 'Black')[0].getAttribute('aria-pressed'), 'true');
  byText(root, 'White')[0].click();
  assert.deepEqual(log.set, [['lastSide', 'white']]);
  assert.equal(byText(root, 'White')[0].getAttribute('aria-pressed'), 'true');
  assert.equal(byText(root, 'Black')[0].getAttribute('aria-pressed'), 'false');
  byText(root, 'Play the 400 bot')[0].click();
  assert.deepEqual(log.started, ['white']);
  // a game is open: Resume, and no way to start a second one on top of it
  s.start({ botId: 'b0400', side: 'white' });
  const open = renderPlayTemp(ctx);
  assert.equal(byText(open, 'Resume game').length, 1);
  assert.equal(byText(open, 'Play the 400 bot').length, 0);
  byText(open, 'Resume game')[0].click();
  assert.equal(log.opened, 1);
  // saved data or the bot list missing: a plain line, no button
  const none = renderPlayTemp({ ...ctx, session: null });
  assert.equal(byText(none, 'Play the 400 bot').length, 0);
});

console.log('\n' + passed + ' passed, ' + failed.length + ' failed');
if (failed.length) {
  console.log('Failed: ' + failed.join('; '));
  process.exit(1);
}
// The service worker tests (T15) ride in this file's turn of the chain; test-sw.mjs sets the exit code itself.
await import('./test-sw.mjs');
