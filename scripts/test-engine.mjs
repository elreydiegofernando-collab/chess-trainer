// Tests the engine layer (site/js/engine.js) in Node. The engine code under
// test is the real browser file; only the transport differs (the same Stockfish
// 18 lite single build, run in-process instead of in a Web Worker).
//
//   1. the same FEN and node count give the same move 5 times
//   2. a capped search returns a legal move
//   3. a killed worker rejects waiting searches, and the next search restarts it
//   4. an engine that ignores `stop` is restarted and the search rejects
//   5. strength options are reset before a coach search; the hash is cleared
//      before every search (bot, coach and grade)
//   6. the same 1400 bot position 5 times: RECORDED, not a pass mark
import { mkdtempSync, mkdirSync, copyFileSync, existsSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ENGINE_CANDIDATES } from '../tools/probe/engine-paths.js';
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

// A hang must fail, not freeze: every section has a time limit, and the whole
// run has a watchdog. Both limits are far above the normal times.
const SECTION_LIMIT = 20000;
const RUN_LIMIT = 90000;
const watchdog = setTimeout(() => {
  console.log('FAIL whole run exceeded ' + RUN_LIMIT + ' ms (hang)');
  process.exit(1);
}, RUN_LIMIT);
async function section(name, fn) {
  let timer;
  const limit = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('time limit ' + SECTION_LIMIT + ' ms')), SECTION_LIMIT); });
  try {
    await Promise.race([fn(), limit]);
  } catch (e) {
    check(name + ' finished', false, e && e.message);
  } finally {
    clearTimeout(timer);
  }
}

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
await section('capped search', async () => {
  const t0 = Date.now();
  const r = await eng.search(MIDDLE, { nodes: 2e9, multipv: 1, capMs: 300, kind: 'bot' });
  const ms = Date.now() - t0;
  check('capped search returns a legal move with capped: true', r.capped === true && isLegal(MIDDLE, r.best), r.best + ', ' + ms + ' ms');
  check('capped search stopped near the cap', ms < 1500, ms + ' ms');
  const quick = await eng.search(MIDDLE, { nodes: 2000, capMs: 5000, kind: 'bot' });
  check('a search that finishes before the cap is not capped', quick.capped === false && isLegal(MIDDLE, quick.best));
});

// 3. A killed worker rejects waiting searches; the next search restarts it.
await section('killed worker', async () => {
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
});

// 4. An engine that ignores `stop` is restarted and the search rejects.
await section('stop grace', async () => {
  const hung = createEngine(loggingTransport({ dropStop: true }), true);
  await hung.ready(); // the WASM load must not count against the 2 s window

  const t0 = Date.now();
  const err = await rejects(hung.search(MIDDLE, { nodes: 2e9, capMs: 200, kind: 'grade' }));
  const ms = Date.now() - t0;
  // The cap (200 ms) plus the 2 s stop grace is 2200 ms at the earliest.
  check('no answer 2 s after stop: the search rejects', !!err && ms >= 2200 && ms < 4000, (err && err.message) + ', ' + ms + ' ms');
  check('the hung engine was torn down', hung.isReady() === false);
  hung.kill('done');
});

// 5. Hash cleared before every search; strength reset before coach searches.
await section('options', async () => {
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
  check('coach search clears the hash first too', coachCmds.indexOf('setoption name Clear Hash') >= 0 && coachCmds.indexOf('setoption name Clear Hash') < iGo2);
  check('coach search keeps Skill Level 20', !coachCmds.some((c) => c.startsWith('setoption name Skill Level value') && !c.endsWith(' 20')));
  await e2.search(MIDDLE, { depth: 6, kind: 'grade' });
  check('grading search clears the hash first', sent.includes('setoption name Clear Hash'));
  sent.length = 0;
  const bad = await Promise.race([rejects(e2.search(MIDDLE, {})), sleep(3000).then(() => new Error('no rejection within 3 s'))]);
  check('a search with no work amount is refused by the guard', !!bad && bad.message === 'search needs nodes or depth', bad && bad.message);
  check('no go command reached the engine for the refused search', !sent.some((c) => c.startsWith('go ')) && !sent.some((c) => c.startsWith('position ')), sent.join(' | '));
  e2.kill('done');
});

// 5a. kind and limitElo are guarded; limitElo is held to the engine's range.
await section('kind and limitElo guards', async () => {
  const e3 = createEngine(loggingTransport(), true);
  sent.length = 0;
  const quick = (p) => Promise.race([rejects(p), sleep(3000).then(() => new Error('no rejection within 3 s'))]);
  const badKind = await quick(e3.search(MIDDLE, { depth: 4, kind: 'grdae' }));
  check('an unknown kind is refused with its own message', !!badKind && badKind.message === 'unknown search kind', badKind && badKind.message);
  const eloOnGrade = await quick(e3.search(MIDDLE, { depth: 4, kind: 'grade', limitElo: 1500 }));
  check('limitElo with kind grade is refused', !!eloOnGrade && eloOnGrade.message === 'limitElo is for bot searches only', eloOnGrade && eloOnGrade.message);
  const eloOnCoach = await quick(e3.search(MIDDLE, { depth: 4, limitElo: 1500 }));
  check('limitElo with the default kind (coach) is refused', !!eloOnCoach && eloOnCoach.message === 'limitElo is for bot searches only', eloOnCoach && eloOnCoach.message);
  const zero = await quick(e3.search(MIDDLE, { depth: 4, kind: 'bot', limitElo: 0 }));
  const neg = await quick(e3.search(MIDDLE, { depth: 4, kind: 'bot', limitElo: -300 }));
  check('limitElo 0 is refused', !!zero && zero.message === 'limitElo must be a positive number', zero && zero.message);
  check('a negative limitElo is refused', !!neg && neg.message === 'limitElo must be a positive number', neg && neg.message);
  const frac = await quick(e3.search(MIDDLE, { nodes: 0.5 }));
  check('nodes 0.5 is refused (floors to 0)', !!frac && frac.message === 'search needs nodes or depth', frac && frac.message);
  check('no command at all reached the engine for the refused searches', sent.length === 0, sent.join(' | '));
  await e3.search(MIDDLE, { depth: 4, kind: 'bot', limitElo: 1000 });
  check('limitElo 1000 is sent as the engine minimum 1320', sent.includes('setoption name UCI_Elo value 1320'), sent.filter((c) => c.includes('UCI_Elo')).join(' | '));
  sent.length = 0;
  await e3.search(MIDDLE, { depth: 4, kind: 'bot', limitElo: 3300 });
  check('limitElo 3300 is sent as the engine maximum 3190', sent.includes('setoption name UCI_Elo value 3190'), sent.filter((c) => c.includes('UCI_Elo')).join(' | '));
  sent.length = 0;
  await e3.search(MIDDLE, { depth: 4, kind: 'bot', limitElo: 1800 });
  check('limitElo inside the range is sent as given', sent.includes('setoption name UCI_Elo value 1800'));
  e3.kill('done');
});

// 5c. A warm engine gives the same answer as a fresh one (bot, MultiPV 6, fixed nodes).
await section('warm engine repeat', async () => {
  const BOT_OPTS = { nodes: 30000, multipv: 6, kind: 'bot' };
  const fresh = createEngine(loggingTransport(), true);
  const a = await fresh.search(MIDDLE, BOT_OPTS);
  const warm = createEngine(loggingTransport(), true);
  await warm.search(START, { depth: 10, multipv: 3 }); // a coach search, another position
  await warm.search(BOT1400, { nodes: 20000, kind: 'grade' });
  const b = await warm.search(MIDDLE, BOT_OPTS);
  const same = JSON.stringify([a.best, a.score, a.lines]) === JSON.stringify([b.best, b.score, b.lines]);
  check('a warm engine repeats a fresh engine (best move and all 6 lines)', same && a.lines.length === 6, a.best + ' / ' + b.best + ', ' + a.lines.length + ' lines');
  fresh.kill('done');
  warm.kill('done');
});

// 5d. No legal moves: best is null, the score comes from the info line; bestMove says (none).
await section('no legal moves', async () => {
  const MATED = 'R6k/6pp/8/8/8/8/8/6K1 b - - 0 1';
  const STALE = '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1';
  const e4 = createEngine(loggingTransport(), true);
  const m = await e4.search(MATED, { depth: 6, kind: 'grade' });
  check('mated position: best null, score mate 0', m.best === null && JSON.stringify(m.score) === '{"mate":0}' && m.lines.length === 0, m.best + ' ' + JSON.stringify(m.score));
  const st = await e4.search(STALE, { depth: 6, kind: 'grade' });
  check('stalemated position: best null, score cp 0', st.best === null && JSON.stringify(st.score) === '{"cp":0}' && st.lines.length === 0, st.best + ' ' + JSON.stringify(st.score));
  const bm = await e4.bestMove(MATED, { movetime: 100 });
  const bm2 = await e4.bestMove(STALE, { movetime: 100 });
  check('bestMove returns (none) for mated and stalemated positions', bm === '(none)' && bm2 === '(none)', bm + ' ' + bm2);
  e4.kill('done');
});

// 5e. The probe page finds the engine in both folder layouts (PLAN 5.3 step 1 and the repo root).
await section('probe layouts', async () => {
  const here = resolve(fileURLToPath(new URL('..', import.meta.url)));
  const realEngine = join(here, 'site', 'js', 'engine.js');
  const base = mkdtempSync(join(tmpdir(), 'chess-probe-'));
  try {
    const layouts = {
      // repo root served: /tools/probe/ and /site/js/engine.js
      repo: { probeDir: join(base, 'repo', 'tools', 'probe'), engineDir: join(base, 'repo', 'site', 'js') },
      // gate A preview: site/ contents directly in chess-trainer/, tools/probe beside them
      preview: { probeDir: join(base, 'preview', 'chess-trainer', 'tools', 'probe'), engineDir: join(base, 'preview', 'chess-trainer', 'js') },
    };
    for (const [name, l] of Object.entries(layouts)) {
      mkdirSync(l.probeDir, { recursive: true });
      mkdirSync(l.engineDir, { recursive: true });
      copyFileSync(join(here, 'tools', 'probe', 'engine-paths.js'), join(l.probeDir, 'engine-paths.js'));
      copyFileSync(join(here, 'tools', 'probe', 'probe.js'), join(l.probeDir, 'probe.js'));
      copyFileSync(realEngine, join(l.engineDir, 'engine.js'));
      const found = ENGINE_CANDIDATES.filter((c) => {
        const target = resolve(l.probeDir, c);
        return target.startsWith(base + sep) && existsSync(target) && readFileSync(target, 'utf8').includes('export function createEngine');
      });
      check('probe finds a real engine.js in the ' + name + ' layout', found.length >= 1, 'candidates that exist: ' + found.join(', '));
    }
    const src = readFileSync(join(here, 'tools', 'probe', 'probe.js'), 'utf8');
    check('probe.js loads the engine through the candidate list', src.includes("from './engine-paths.js'") && src.includes('import(path)'));
  } finally {
    // Remove only the folder this test made, and only if it is where we put it.
    const guard = resolve(base);
    if (guard.startsWith(resolve(tmpdir()) + sep) && guard.split(sep).pop().startsWith('chess-probe-') && !guard.includes('..')) {
      rmSync(guard, { recursive: true, force: true });
    }
  }
});

// 5b. MultiPV 6 (bots 400 to 1300) returns 6 lines.
await section('multipv 6', async () => {
  const r = await eng.search(MIDDLE, { depth: 8, multipv: 6, kind: 'bot' });
  check('multipv 6 returns 6 lines', r.lines.length === 6, r.lines.length + ' lines');
  const r8 = await eng.search(MIDDLE, { depth: 6, multipv: 20, kind: 'bot' });
  check('multipv above 8 is held to 8', r8.lines.length === 8, r8.lines.length + ' lines');
});

// 6. The 1400 bot position, 5 times. Recorded only: it shows whether the limiter repeats.
await section('1400 repeat', async () => {
  const moves = [];
  for (let i = 0; i < 5; i++) {
    const r = await eng.search(BOT1400, { nodes: 20000, multipv: 1, limitElo: 1400, kind: 'bot' });
    moves.push(r.best);
    if (!isLegal(BOT1400, r.best)) check('1400 bot move is legal', false, r.best);
  }
  const distinct = new Set(moves).size;
  console.log('RECORD 1400 bot, same position, 20000 nodes, 5 runs: ' + moves.join(' ') +
    ' (' + (distinct === 1 ? 'identical every time' : distinct + ' different moves') + ')');
});

clearTimeout(watchdog);
eng.kill('done');
for (const i of instances) { try { i.sendCommand('quit'); } catch (_) {} }
console.log(failures ? failures + ' FAILED' : 'engine tests passed');
process.exit(failures ? 1 : 0);
