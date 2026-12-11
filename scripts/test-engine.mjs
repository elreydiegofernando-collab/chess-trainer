// Tests the engine layer (site/js/engine.js) in Node. The engine code under
// test is the real browser file; only the transport differs (the same Stockfish
// 18 lite single build, run in-process instead of in a Web Worker).
//
//   1. the same FEN and node count give the same move 5 times
//   2. a capped search returns a legal move
//   3. a killed worker rejects waiting searches, and the next search restarts it
//   4. an engine that ignores `stop` is restarted and the search rejects
//   5. strength options are reset before a coach search; the hash is cleared
//      before bot and grading searches
//   6. the same 1400 bot position 5 times: RECORDED, not a pass mark
import { Chess } from '../site/vendor/chess.js';
import { createEngine } from '../site/js/engine.js';
import { nodeTransport } from './node-engine.mjs';

const instances = [];
const sent = []; // every command sent, in order, for case 5
function loggingTransport(opts = {}) {
  const base = nodeTransport((i) => instances.push(i));
  return (onLine, onError) => {
    const t = base(onLine, onError);
    return {
      send(cmd) {
        sent.push(cmd);
        if (opts.dropStop && cmd === 'stop') return; // pretend the engine hangs
        t.send(cmd);
      },
      terminate: () => t.terminate(),
    };
  };
}

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const MIDDLE = 'r1bq1rk1/2p1bppp/p2p1n2/np2p3/4P3/1BP2N1P/PP1P1PP1/RNBQR1K1 w - - 1 10';
const BOT1400 = 'r2qkb1r/pp2pppp/2n2n2/3p1b2/3P4/2N1PN2/PP3PPP/R1BQKB1R w KQkq - 2 7';

function isLegal(fen, uci) {
  if (!uci || uci === '(none)') return false;
  const c = new Chess(fen);
  return c.moves({ verbose: true }).some((m) => m.from + m.to + (m.promotion || '') === uci);
}

let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' (' + detail + ')' : ''));
  if (!ok) failures++;
}
async function rejects(p) {
  try { await p; return null; } catch (e) { return e; }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const eng = createEngine(loggingTransport(), true);

// 0. The option lines are read and saved.
await eng.ready();
const elo = eng.options().UCI_Elo;
check('option lines read', eng.optionLines().length > 10 && !!elo && elo.min > 0 && elo.max > elo.min,
  elo ? 'UCI_Elo min ' + elo.min + ' max ' + elo.max : 'no UCI_Elo');

// 1. Same FEN and node count, 5 times.
for (const [label, fen] of [['start', START], ['middlegame', MIDDLE]]) {
  const runs = [];
  for (let i = 0; i < 5; i++) {
    const r = await eng.search(fen, { nodes: 20000, multipv: 1, kind: 'grade' });
    runs.push(r.best + ' ' + JSON.stringify(r.score) + ' ' + r.lines.length);
  }
  const same = runs.every((x) => x === runs[0]);
  check('same FEN and nodes give the same result 5 times (' + label + ')', same, same ? runs[0] : runs.join(' | '));
}

// 2. A capped search returns a legal move.
{
  const t0 = Date.now();
  const r = await eng.search(MIDDLE, { nodes: 2e9, multipv: 1, capMs: 300, kind: 'bot' });
  const ms = Date.now() - t0;
  check('capped search returns a legal move with capped: true', r.capped === true && isLegal(MIDDLE, r.best), r.best + ', ' + ms + ' ms');
  check('capped search stopped near the cap', ms < 1500, ms + ' ms');
  const quick = await eng.search(MIDDLE, { nodes: 2000, capMs: 5000, kind: 'bot' });
  check('a search that finishes before the cap is not capped', quick.capped === false && isLegal(MIDDLE, quick.best));
}

// 3. A killed worker rejects waiting searches; the next search restarts it.
{
  const running = eng.search(MIDDLE, { nodes: 2e9, kind: 'grade' });
  const waiting = eng.search(MIDDLE, { nodes: 1000, kind: 'grade' });
  await sleep(300);
  eng.kill('test kill');
  const [e1, e2] = await Promise.all([rejects(running), rejects(waiting)]);
  check('killed worker rejects the running search', !!e1, e1 && e1.message);
  check('killed worker rejects the waiting search', !!e2, e2 && e2.message);
  check('engine reports not ready after the kill', eng.isReady() === false);
  const next = await eng.search(MIDDLE, { nodes: 5000, kind: 'grade' });
  check('the next search restarts the engine and answers', isLegal(MIDDLE, next.best) && eng.isReady(), next.best);
}

// 4. An engine that ignores `stop` is restarted and the search rejects.
{
  const hung = createEngine(loggingTransport({ dropStop: true }), true);
  const t0 = Date.now();
  const err = await rejects(hung.search(MIDDLE, { nodes: 2e9, capMs: 200, kind: 'grade' }));
  const ms = Date.now() - t0;
  check('no answer 2 s after stop: the search rejects', !!err && ms >= 2000 && ms < 4000, (err && err.message) + ', ' + ms + ' ms');
  check('the hung engine was torn down', hung.isReady() === false);
  hung.kill('done');
}

// 5. Hash cleared before bot and grading searches; strength reset before coach searches.
{
  const e2 = createEngine(loggingTransport(), true);
  sent.length = 0;
  await e2.search(BOT1400, { nodes: 3000, limitElo: 1400, kind: 'bot' });
  const botCmds = sent.splice(0);
  const iClear = botCmds.indexOf('setoption name Clear Hash');
  const iGo = botCmds.findIndex((c) => c.startsWith('go '));
  check('bot search clears the hash first', iClear >= 0 && iClear < iGo);
  check('bot search sets the limiter', botCmds.includes('setoption name UCI_Elo value 1400') && botCmds.includes('setoption name UCI_LimitStrength value true'));
  await e2.search(MIDDLE, { depth: 6, multipv: 3 });
  const coachCmds = sent.splice(0);
  const iLim = coachCmds.indexOf('setoption name UCI_LimitStrength value false');
  const iGo2 = coachCmds.findIndex((c) => c.startsWith('go '));
  check('coach search right after a bot search resets UCI_LimitStrength', iLim >= 0 && iLim < iGo2);
  check('coach search does not clear the hash', !coachCmds.includes('setoption name Clear Hash'));
  check('coach search keeps Skill Level 20', !coachCmds.some((c) => c.startsWith('setoption name Skill Level value') && !c.endsWith(' 20')));
  await e2.search(MIDDLE, { depth: 6, kind: 'grade' });
  check('grading search clears the hash first', sent.includes('setoption name Clear Hash'));
  sent.length = 0;
  const bad = await rejects(e2.search(MIDDLE, {}));
  check('a search with no work amount is refused', !!bad);
  e2.kill('done');
}

// 6. The 1400 bot position, 5 times. Recorded only: it shows whether the limiter repeats.
{
  const moves = [];
  for (let i = 0; i < 5; i++) {
    const r = await eng.search(BOT1400, { nodes: 20000, multipv: 1, limitElo: 1400, kind: 'bot' });
    moves.push(r.best);
    if (!isLegal(BOT1400, r.best)) check('1400 bot move is legal', false, r.best);
  }
  const distinct = new Set(moves).size;
  console.log('RECORD 1400 bot, same position, 20000 nodes, 5 runs: ' + moves.join(' ') +
    ' (' + (distinct === 1 ? 'identical every time' : distinct + ' different moves') + ')');
}

eng.kill('done');
for (const i of instances) { try { i.sendCommand('quit'); } catch (_) {} }
console.log(failures ? failures + ' FAILED' : 'engine tests passed');
process.exit(failures ? 1 : 0);
