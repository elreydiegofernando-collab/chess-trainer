// Phone probe: how fast does the engine run on this device? Never deployed
// (the deploy uploads site/ only). It loads the same engine file the app uses
// and finds it in either layout (see engine-paths.js):
//  - the gate A preview folder (PLAN 5.3 step 1): site/ contents with
//    tools/probe beside them, opened at /chess-trainer/tools/probe/;
//  - the repository root served (for example `python -m http.server` from the
//    repository root), opened at /tools/probe/.
//
// Reports nodes per second at 10 set positions and the time for depth 10, 12
// and 14, then the engine's own UCI_Elo range. Numbers only: it writes to the
// page with textContent and never sends anything out.
import { ENGINE_CANDIDATES, pickImportError } from './engine-paths.js';

// True when the path answers 404 (the file is simply not in this layout).
async function isNotFound(path) {
  try {
    const r = await fetch(new URL(path, import.meta.url), { method: 'HEAD' });
    return r.status === 404;
  } catch (_) {
    return false;
  }
}

// Tries each path and keeps every import error; shows the first one that is not a not-found.
async function loadEngine() {
  const items = [];
  for (const path of ENGINE_CANDIDATES) {
    try {
      return (await import(path)).engine;
    } catch (e) {
      items.push({ error: e, notFound: await isNotFound(path) });
    }
  }
  throw pickImportError(items);
}

// The same 10 positions as scripts/engine-probe.mjs (keep the two lists equal).
const POSITIONS = [
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
  'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 2 3',
  'r1bq1rk1/2p1bppp/p2p1n2/np2p3/4P3/1BP2N1P/PP1P1PP1/RNBQR1K1 w - - 1 10',
  'r2qkb1r/pp2pppp/2n2n2/3p1b2/3P4/2N1PN2/PP3PPP/R1BQKB1R w KQkq - 2 7',
  'r1bq1rk1/ppp2ppp/3p4/8/6n1/1BNP4/PPP2PPP/R2Q1RK1 w - - 0 15',
  'r4rk1/ppp2ppp/8/3q4/8/2N5/PPP2PPP/R4RK1 w - - 0 1',
  '4r1k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
  '8/6k1/8/8/8/r7/2K5/7R w - - 0 1',
  '2r2rk1/pp3ppp/2n1bn2/q2pp3/8/2PBPN2/PP1N1PPP/R2Q1RK1 w - - 0 12',
];
const NODES = 200000;
const DEPTHS = [10, 12, 14];

const runBtn = document.getElementById('run');
const statusEl = document.getElementById('status');
const outEl = document.getElementById('out');

const lines = [];
function say(text) {
  lines.push(text);
  outEl.textContent = lines.join('\n');
}
const median = (a) => {
  const s = [...a].sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)];
};

async function run() {
  runBtn.disabled = true;
  lines.length = 0;
  outEl.textContent = '';
  try {
    statusEl.textContent = 'Loading the engine...';
    const engine = await loadEngine();
    await engine.ready();
    const elo = engine.options().UCI_Elo;
    say('UCI_Elo min ' + (elo ? elo.min : '?') + ' max ' + (elo ? elo.max : '?'));
    say('');
    say('Nodes per second (' + NODES + ' nodes each):');
    const rates = [];
    for (let i = 0; i < POSITIONS.length; i++) {
      statusEl.textContent = 'Speed, position ' + (i + 1) + ' of ' + POSITIONS.length;
      const t0 = performance.now();
      const r = await engine.search(POSITIONS[i], { nodes: NODES, kind: 'grade', capMs: 60000 });
      const ms = performance.now() - t0;
      const nps = Math.round(NODES / (ms / 1000));
      if (!r.capped) rates.push(nps);
      say('  position ' + (i + 1) + ': ' + (r.capped ? 'CAPPED, not counted' : nps + ' nps') + ' (' + Math.round(ms) + ' ms)');
    }
    say('  median: ' + median(rates) + ' nps');
    for (const d of DEPTHS) {
      say('');
      say('Depth ' + d + ' (MultiPV 1), time per position:');
      const times = [];
      for (let i = 0; i < POSITIONS.length; i++) {
        statusEl.textContent = 'Depth ' + d + ', position ' + (i + 1) + ' of ' + POSITIONS.length;
        const t0 = performance.now();
        const r = await engine.search(POSITIONS[i], { depth: d, kind: 'grade', capMs: 60000 });
        const ms = Math.round(performance.now() - t0);
        if (!r.capped) times.push(ms);
        say('  position ' + (i + 1) + ': ' + ms + ' ms' + (r.capped ? ' (CAPPED, not counted)' : ''));
      }
      say('  median: ' + (times.length ? median(times) + ' ms, slowest: ' + Math.max(...times) + ' ms' : 'none finished'));
    }
    // The safety stop: 2 billion nodes can never finish, so the cap must fire.
    // Expect capped true and an elapsed time a little over 500 ms. A failure
    // here means `stop` did not work on this device.
    say('');
    say('Safety stop (nodes 2000000000, cap 500 ms):');
    statusEl.textContent = 'Safety stop test';
    const c0 = performance.now();
    try {
      const r = await engine.search(POSITIONS[3], { nodes: 2e9, kind: 'grade', capMs: 500 });
      say('  elapsed ' + Math.round(performance.now() - c0) + ' ms, capped: ' + r.capped + ', best move: ' + r.best);
    } catch (e) {
      say('  FAILED after ' + Math.round(performance.now() - c0) + ' ms: ' + (e && e.message ? e.message : 'error'));
    }
    statusEl.textContent = 'Done.';
  } catch (e) {
    statusEl.textContent = 'Stopped: ' + (e && e.message ? e.message : 'unknown error');
  }
  runBtn.disabled = false;
}

runBtn.addEventListener('click', run);
