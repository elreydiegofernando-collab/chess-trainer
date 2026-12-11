// Stockfish 18 lite (single-threaded), the same build the site runs, driven
// from Node for the tests. Lines are read with site/js/uci.js, exactly as the
// browser does. Needs `npm install` (the stockfish package is a dev dependency).
import { createRequire } from 'node:module';
import { collector } from '../site/js/uci.js';

const require = createRequire(import.meta.url);

export async function startEngine() {
  const initEngine = require('stockfish');
  const sf = await initEngine('lite-single');
  const handlers = new Set();
  sf.listener = (line) => {
    for (const h of [...handlers]) h(String(line));
  };
  const send = (cmd) => sf.sendCommand(cmd);
  const waitFor = (test) =>
    new Promise((resolve) => {
      const h = (l) => {
        if (test(l)) {
          handlers.delete(h);
          resolve(l);
        }
      };
      handlers.add(h);
    });
  send('uci');
  await waitFor((l) => l === 'uciok');
  send('isready');
  await waitFor((l) => l === 'readyok');

  let queue = Promise.resolve();
  // One search at a time. A fresh hash for each, so results repeat run to run.
  function analyze(fen, { depth = 14, multipv = 1 } = {}) {
    const run = queue.then(async () => {
      send('ucinewgame');
      send('setoption name MultiPV value ' + multipv);
      send('isready');
      await waitFor((l) => l === 'readyok');
      const col = collector();
      const h = (l) => col.add(l);
      handlers.add(h);
      send('position fen ' + fen);
      send('go depth ' + depth);
      await waitFor((l) => l.startsWith('bestmove'));
      handlers.delete(h);
      return col.lines();
    });
    queue = run.catch(() => {});
    return run;
  }
  return {
    analyze,
    quit() {
      try { send('quit'); } catch (_) {}
    },
  };
}

// A transport for createEngine (site/js/engine.js) that drives the same lite
// single build in-process, so the Node tests exercise the browser engine code.
// Each call starts a fresh engine instance; terminate() mutes the old one.
// `track` (optional) is called with each instance so a test can quit them.
// The engine file name comes from the package's own version, not a fixed number.
const ENGINE_BUILD = 'lite-single';
const ENGINE_FILE = require.resolve('stockfish/bin/stockfish-' + require('stockfish/package.json').buildVersion + '-lite-single.js');

export function nodeTransport(track) {
  return function makeTransport(onLine, onError) {
    let dead = false;
    let sf = null;
    const pending = [];
    // The engine file keeps state in its module, so a restart needs a fresh copy.
    delete require.cache[ENGINE_FILE];
    const initEngine = require('stockfish');
    initEngine(ENGINE_BUILD).then(
      (inst) => {
        sf = inst;
        if (track) track(inst);
        sf.listener = (line) => { if (!dead) onLine(String(line)); };
        if (dead) { try { sf.sendCommand('quit'); } catch (_) {} return; }
        for (const c of pending.splice(0)) sf.sendCommand(c);
      },
      (e) => { if (!dead) onError(e); },
    );
    return {
      send(cmd) {
        if (dead) return;
        if (sf) sf.sendCommand(cmd); else pending.push(cmd);
      },
      terminate() {
        dead = true;
        if (sf) { try { sf.sendCommand('quit'); } catch (_) {} }
      },
    };
  };
}
