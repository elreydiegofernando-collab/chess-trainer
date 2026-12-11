// Stockfish 18 (lite, single-threaded WASM) running in a Web Worker.
//
// Every search is a set amount of work (`go nodes N` or `go depth D`), so the
// same position gives the same result on the PC and the phone. A time cap
// (capMs) exists only as a safety: at the cap the engine is told to `stop` and
// the best move found so far is used (capped: true). If no answer comes within
// STOP_GRACE after that, the engine is restarted and the search rejects (the
// caller shows "Not graded"). One search runs at a time.
//
// The old API the UI uses is kept: bestMove(fen, {skill, movetime}),
// evaluate(fen, {movetime}), analyze(fen, {movetime, multipv}) and newGame().
//
// The engine is made by createEngine(makeTransport). In the browser the
// transport is a Web Worker; the Node tests hand in one that drives the same
// build in-process, so this file's logic is the code under test.
//
// The worker script finds its .wasm next to itself (same name, .wasm).
import { collector } from './uci.js';

const ENGINE_URL = new URL('../vendor/stockfish/stockfish-18-lite-single.js', import.meta.url);
const LOAD_TIMEOUT = 120000; // first load downloads ~7 MB; allow for a slow connection
const SEARCH_GRACE = 15000; // a movetime search may run this much past its movetime before we give up
const WORK_WATCHDOG = 120000; // a search with no cap that goes silent this long is treated as stuck
const STOP_GRACE = 2000; // after `stop`, the engine has this long to answer before it is restarted

const browserSupported = typeof Worker === 'function' && typeof WebAssembly === 'object';

// The browser transport: one Web Worker. Returns { send, terminate }.
function workerTransport(onLine, onError) {
  const worker = new Worker(ENGINE_URL);
  worker.onmessage = (e) => { if (typeof e.data === 'string') onLine(e.data); };
  worker.onerror = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    onError(new Error((e && e.message) || 'The engine failed to load'));
  };
  return {
    send: (cmd) => worker.postMessage(cmd),
    terminate: () => worker.terminate(),
  };
}

// "option name UCI_Elo type spin default 1320 min 1320 max 3190" -> { name, type, default, min, max, vars }
export function parseOption(line) {
  const m = /^option name (.+?) type (\w+)(.*)$/.exec(String(line).trim());
  if (!m) return null;
  const out = { name: m[1], type: m[2], default: null, min: null, max: null, vars: [] };
  const rest = m[3].trim().split(/\s+/);
  for (let i = 0; i < rest.length; i++) {
    const k = rest[i];
    if (k === 'default') {
      // A string default may hold spaces or be empty; read up to the next keyword.
      const parts = [];
      while (i + 1 < rest.length && !['min', 'max', 'var'].includes(rest[i + 1])) parts.push(rest[++i]);
      out.default = parts.join(' ');
    } else if (k === 'min') out.min = Number(rest[++i]);
    else if (k === 'max') out.max = Number(rest[++i]);
    else if (k === 'var') out.vars.push(rest[++i]);
  }
  return out;
}

export function createEngine(makeTransport, supported = browserSupported) {
  let transport = null;
  let loading = null; // Promise while starting or once started
  let ready = false;
  let currentSkill = null;
  let currentLimit = null; // null (unknown) | false | Elo number
  let currentMultiPV = 1;
  let deaths = 0; // counts worker deaths; searches queued before one reject
  let generation = 0; // bumps on every restart; lines from a dead worker are ignored
  let optionLines = [];
  let options = {};
  const lineHandlers = new Set();
  const failHandlers = new Set();

  function emitLine(line) {
    for (const h of [...lineHandlers]) h(line);
  }

  // Tear down a broken or stuck worker; anything waiting on it is rejected and the
  // next request starts a fresh one.
  function fail(err) {
    generation++;
    deaths++;
    if (transport) {
      try { transport.terminate(); } catch (_) {}
    }
    transport = null;
    loading = null;
    ready = false;
    currentSkill = null;
    currentLimit = null;
    currentMultiPV = 1;
    lineHandlers.clear();
    const waiting = [...failHandlers];
    failHandlers.clear();
    for (const h of waiting) h(err);
  }

  function send(cmd) {
    if (!transport) throw new Error('Engine is not running');
    transport.send(cmd);
  }

  function start() {
    return new Promise((resolve, reject) => {
      let timer = null;
      const onFail = (err) => { clearTimeout(timer); reject(err); };
      failHandlers.add(onFail);
      const gen = ++generation;
      const lines = [];
      try {
        transport = makeTransport(
          (l) => { if (gen === generation) emitLine(l); },
          (e) => { if (gen === generation) fail(e); },
        );
      } catch (e) {
        fail(e);
        return;
      }
      const onLine = (l) => {
        if (l.indexOf('option name ') === 0) lines.push(l);
        if (l !== 'readyok') return;
        lineHandlers.delete(onLine);
        failHandlers.delete(onFail);
        clearTimeout(timer);
        optionLines = lines;
        options = {};
        for (const o of lines.map(parseOption)) if (o) options[o.name] = o;
        ready = true;
        resolve();
      };
      lineHandlers.add(onLine);
      timer = setTimeout(() => fail(new Error('The engine took too long to load')), LOAD_TIMEOUT);
      // The worker queues commands until its WASM is ready.
      send('uci');
      send('isready');
    });
  }

  function load() {
    if (!supported) return Promise.reject(new Error('This browser cannot run the engine'));
    if (!loading) {
      const p = start();
      loading = p;
      // A failed start must not stick: the next request tries again.
      p.catch(() => { if (loading === p) loading = null; });
    }
    return loading;
  }

  // Serialize engine work: only one `go` may be in flight at a time.
  let chain = Promise.resolve();
  function enqueue(task) {
    const run = chain.then(task, task);
    chain = run.then(() => {}, () => {});
    return run;
  }

  function setSkill(skill) {
    const s = typeof skill === 'number' ? skill : 20;
    if (s !== currentSkill) {
      send('setoption name Skill Level value ' + s);
      currentSkill = s;
    }
  }

  // limitElo: a number turns the engine's strength limiter on at that rating;
  // false turns it off. Both options are always sent when they change, so a
  // coach search right after a limited bot move runs at full strength.
  function setLimit(limitElo) {
    const want = typeof limitElo === 'number' && limitElo > 0 ? Math.round(limitElo) : false;
    if (want === currentLimit) return;
    if (want === false) {
      send('setoption name UCI_LimitStrength value false');
    } else {
      send('setoption name UCI_Elo value ' + want);
      send('setoption name UCI_LimitStrength value true');
    }
    currentLimit = want;
  }

  // Number of lines Stockfish reports (1 for play, 2-3 for the coach).
  function setMultiPV(n) {
    if (n !== currentMultiPV) {
      send('setoption name MultiPV value ' + n);
      currentMultiPV = n;
    }
  }

  // One search. `go` is the full go command ("go nodes 5000"). Resolves
  // { best, score, lines, capped } where score is { cp } or { mate } for the best
  // line and lines is [{ depth, score, pv }] best first, all from the
  // perspective of the side to move in `fen`.
  function runSearch(fen, go, capMs, watchdogMs) {
    return new Promise((resolve, reject) => {
      const col = collector();
      let score = null;
      let timer = null;
      let graceTimer = null;
      let capped = false;
      const done = () => {
        lineHandlers.delete(onLine);
        failHandlers.delete(onFail);
        clearTimeout(timer);
        clearTimeout(graceTimer);
      };
      const onLine = (l) => {
        if (l.indexOf('info ') === 0) {
          col.add(l);
          // Positions with no legal move report a score but no line.
          const m = l.match(/ score (cp|mate) (-?\d+)/);
          if (m && !score) score = m[1] === 'cp' ? { cp: parseInt(m[2], 10) } : { mate: parseInt(m[2], 10) };
        } else if (l.indexOf('bestmove') === 0) {
          done();
          const best = l.split(/\s+/)[1] || null;
          const lines = col.lines();
          resolve({ best: best === '(none)' ? null : best, score: lines.length ? lines[0].score : score, lines, capped });
        }
      };
      const onFail = (err) => { done(); reject(err); };
      lineHandlers.add(onLine);
      failHandlers.add(onFail);
      if (capMs > 0) {
        timer = setTimeout(() => {
          capped = true;
          try { send('stop'); } catch (_) { return; }
          graceTimer = setTimeout(() => fail(new Error('The engine did not answer after stop')), STOP_GRACE);
        }, capMs);
      } else {
        timer = setTimeout(() => fail(new Error('The engine stopped responding')), watchdogMs);
      }
      try {
        send('position fen ' + fen);
        send(go);
      } catch (e) {
        done();
        reject(e);
      }
    });
  }

  const num = (v) => (typeof v === 'number' && isFinite(v) ? v : undefined);

  const api = {
    supported,
    isReady: () => ready,
    // Starts the engine if needed; resolves once it answers `readyok`.
    ready: () => load(),
    // The engine's own option lines from the `uci` handshake (after ready()).
    optionLines: () => optionLines.slice(),
    // The same, parsed: { UCI_Elo: { type, default, min, max, vars }, ... }.
    options: () => ({ ...options }),
    // A search by work.
    //   opts.nodes | opts.depth : the amount of work (nodes wins if both)
    //   opts.multipv            : lines to report (1 to 8, default 1)
    //   opts.capMs              : safety cap; at the cap `stop` is sent and the best
    //                             move so far comes back with capped: true. No answer
    //                             within 2 s of the stop: the engine restarts and the
    //                             search rejects.
    //   opts.kind               : 'bot', 'coach' (the default) or 'grade'. The hash is
    //                             cleared before EVERY search; kind decides only
    //                             strength: bot is limited at limitElo (if given),
    //                             coach and grade run at full strength. Any other
    //                             kind is refused.
    //   opts.limitElo           : bot only (refused on other kinds): the rating to
    //                             play at, held to the engine's own UCI_Elo range
    //                             (1320 to 3190 if the option line is missing).
    //                             Must be a positive number.
    // Resolves { best, score, lines, capped }.
    search(fen, opts) {
      const o = opts || {};
      const nodes = Math.floor(num(o.nodes));
      const depth = Math.floor(num(o.depth));
      if (!(nodes >= 1) && !(depth >= 1)) return Promise.reject(new Error('search needs nodes or depth'));
      const kind = o.kind === undefined ? 'coach' : o.kind;
      if (kind !== 'bot' && kind !== 'coach' && kind !== 'grade') return Promise.reject(new Error('unknown search kind'));
      const wantsLimit = o.limitElo !== undefined && o.limitElo !== null;
      if (wantsLimit && kind !== 'bot') return Promise.reject(new Error('limitElo is for bot searches only'));
      if (wantsLimit && !(num(o.limitElo) > 0)) return Promise.reject(new Error('limitElo must be a positive number'));
      const go = nodes >= 1 ? 'go nodes ' + nodes : 'go depth ' + depth;
      const multipv = Math.max(1, Math.min(8, Number(o.multipv) || 1));
      const capMs = num(o.capMs) > 0 ? o.capMs : 0;
      const diedBefore = deaths;
      return enqueue(async () => {
        if (deaths !== diedBefore) throw new Error('The engine was restarted before this search began');
        await load();
        send('setoption name Clear Hash');
        setSkill(20);
        const elo = options.UCI_Elo;
        const lo = elo && elo.min > 0 ? elo.min : 1320;
        const hi = elo && elo.max >= lo ? elo.max : 3190;
        setLimit(wantsLimit ? Math.min(hi, Math.max(lo, Math.round(o.limitElo))) : false);
        setMultiPV(multipv);
        return runSearch(fen, go, capMs, WORK_WATCHDOG);
      });
    },
    // Returns a UCI move string (e.g. "e2e4") or "(none)".
    async bestMove(fen, opts) {
      const skill = opts ? num(opts.skill) : undefined;
      const movetime = Number(opts && opts.movetime) || 500;
      const r = await enqueue(async () => {
        await load();
        setSkill(typeof skill === 'number' ? skill : 20);
        setLimit(false);
        setMultiPV(1);
        return runSearch(fen, 'go movetime ' + movetime, 0, movetime + SEARCH_GRACE);
      });
      return r.best || '(none)';
    },
    // Returns { best: "e2e4"|null, score: { cp } | { mate } | null, lines } at full strength.
    evaluate(fen, opts) {
      return api.analyze(fen, { movetime: Number(opts && opts.movetime) || 300, multipv: 1 });
    },
    // Like evaluate, with `multipv` lines (best first) for the coach.
    analyze(fen, opts) {
      const movetime = Number(opts && opts.movetime) || 300;
      const multipv = Math.max(1, Math.min(5, Number(opts && opts.multipv) || 1));
      return enqueue(async () => {
        await load();
        setSkill(20); // analysis is always full strength
        setLimit(false);
        setMultiPV(multipv);
        return runSearch(fen, 'go movetime ' + movetime, 0, movetime + SEARCH_GRACE);
      });
    },
    newGame() {
      return enqueue(async () => {
        await load();
        send('ucinewgame');
        send('isready');
        currentSkill = null;
        currentLimit = null;
        return true;
      });
    },
    // Kills the worker now. Anything waiting on it rejects; the next request
    // starts a fresh one. (Used by the tests; the app never needs it.)
    kill(reason) {
      fail(new Error(reason || 'The engine was stopped'));
    },
  };
  return api;
}

export const engine = createEngine(workerTransport, browserSupported);
