// Tests the offline worker, its update model and the kill switch (T15; PLAN 2.5) in Node, on made-up data.
// site/sw.js, tools/kill-switch/sw.js and site/js/sw-register.js run in a plain sandbox with a fake
// cache store, a fake network and a fake worker registration; nothing here opens a browser.
//  - the worker: the two scoped caches, install all or nothing, no skipWaiting on install, the engine
//    not downloaded again by a later release, activate deleting only its own old caches and today's
//    12-digit ones (planted caches), SKIP_WAITING, and the navigation rules (an uncached page under
//    tools/ reaches the network, the shell answers an app route only when the network fails),
//  - the kill switch: both cache families and nothing else, unregisters, never reloads or navigates a page,
//  - scripts/lib/sw-rules.mjs (what `npm run check` runs): every site file cached, sw.js not, cache names carry
//    the scope, a site/sw.js equal to the kill switch skips only those two checks, a copy that differs does not,
//  - sw-register.js: the waiting worker is noticed only when an older worker controls the page; a tap sends
//    SKIP_WAITING; the page reloads once, and never on a first install,
//  - the "Update available" banner: only on a tab's first screen, never in a game,
//  - the probe's import error: the first one that is not a not-found is shown.
// Run with `npm test`. Exits non-zero on any failure.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';
import { checkServiceWorker, NOT_CACHED } from './lib/sw-rules.mjs';
import { pickImportError } from '../tools/probe/engine-paths.js';
import { installFakeDom, hasClass } from './lib/fake-dom.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const SITE = join(ROOT, 'site');
const SW_SRC = readFileSync(join(SITE, 'sw.js'), 'utf8');
const KILL_SRC = readFileSync(join(ROOT, 'tools', 'kill-switch', 'sw.js'), 'utf8');
const REGISTER_SRC = readFileSync(join(SITE, 'js', 'sw-register.js'), 'utf8');
const MAIN_SRC = readFileSync(join(SITE, 'js', 'main.js'), 'utf8');
const PKG = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const ENGINE_VERSION = PKG.devDependencies.stockfish;

const SCOPE_URL = 'https://example.test/chess-trainer/';
const ORIGIN = 'https://example.test';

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

// ------------------------------------------------------------ a fake world for a worker

// A made-up browser around one worker file: cache storage, a network that can be switched off or
// told to 404 a file, the worker's registration, and a record of what the worker did.
function makeWorld({ scope = SCOPE_URL, preset = [] } = {}) {
  const stores = new Map(); // cache name -> Map(url -> response)
  const world = { stores, fetched: [], offline: false, missing: new Set(), skipped: 0, claimed: 0, unregistered: 0, touchedClients: [] };
  for (const name of preset) stores.set(name, new Map());
  const scopePath = new URL(scope).pathname;
  const swUrl = scope + 'sw.js';
  const norm = (u, ignoreSearch) => {
    const x = new URL(typeof u === 'string' ? u : u.url, swUrl);
    if (ignoreSearch) x.search = '';
    return x.href;
  };
  const netFetch = async (req) => {
    const url = norm(req);
    world.fetched.push(url);
    if (world.offline) throw new TypeError('offline');
    if (world.missing.has(url)) return { ok: false, status: 404, url, from: 'network' };
    return { ok: true, status: 200, url, from: 'network' };
  };
  const cacheFor = (name) => ({
    async addAll(reqs) {
      const got = [];
      for (const r of reqs) {
        const res = await netFetch(r);
        if (!res.ok) throw new TypeError('addAll: bad status ' + res.status);
        got.push([norm(r), { ...res, from: 'cache:' + name }]);
      }
      const m = stores.get(name);
      for (const [u, res] of got) m.set(u, res);
    },
    async match(req, opts) {
      const m = stores.get(name);
      const want = norm(req, opts && opts.ignoreSearch);
      for (const [u, res] of m) if (norm(u, opts && opts.ignoreSearch) === want) return res;
      return undefined;
    },
    async keys() {
      return [...stores.get(name).keys()].map((url) => ({ url }));
    },
  });
  const caches = {
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      return cacheFor(name);
    },
    async keys() {
      return [...stores.keys()];
    },
    async delete(name) {
      return stores.delete(name);
    },
  };
  class FakeRequest {
    constructor(u, init) {
      this.url = norm(u);
      this.cache = init && init.cache;
      this.method = 'GET';
      this.mode = 'cors';
    }
  }
  const handlers = {};
  const self = {
    location: { href: swUrl, origin: ORIGIN },
    registration: {
      scope,
      unregister: async () => {
        world.unregistered++;
        return true;
      },
    },
    addEventListener: (type, fn) => {
      handlers[type] = fn;
    },
    skipWaiting: () => {
      world.skipped++;
      return Promise.resolve();
    },
    // Any use of `clients` other than claim() is recorded: a worker that reloads or navigates pages shows up here.
    clients: new Proxy(
      { claim: async () => void world.claimed++ },
      {
        get(t, k) {
          if (k in t) return t[k];
          world.touchedClients.push(String(k));
          return () => Promise.resolve([]);
        },
      },
    ),
  };
  world.scopePath = scopePath;
  world.load = (src) => {
    runInNewContext(src, { self, caches, fetch: netFetch, Request: FakeRequest, URL, Promise, Set, Map, Array, RegExp, Object });
    return world;
  };
  // Runs an install or activate event and waits for what the worker passed to waitUntil.
  world.lifecycle = async (type) => {
    let p = Promise.resolve();
    handlers[type]({ waitUntil: (x) => void (p = Promise.resolve(x)) });
    await p;
  };
  world.message = (data) => handlers.message({ data });
  // A fetch event. Returns { handled, response }: handled is false when the worker left the request alone.
  world.request = async (url, { mode = 'cors', method = 'GET' } = {}) => {
    let responded = null;
    handlers.fetch({ request: { url: new URL(url, swUrl).href, method, mode }, respondWith: (x) => void (responded = Promise.resolve(x)) });
    if (!responded) return { handled: false };
    return { handled: true, response: await responded };
  };
  world.hasHandler = (type) => typeof handlers[type] === 'function';
  return world;
}

const FILES = [...SW_SRC.match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
const ENGINE_FILES = FILES.filter((f) => f.startsWith('vendor/stockfish/stockfish-18-lite-single.'));
const APP_NAME = 'chess-trainer|/chess-trainer/|app|dev';
const ENGINE_NAME = 'chess-trainer|/chess-trainer/|engine|sf-' + ENGINE_VERSION;
const abs = (f) => new URL(f, SCOPE_URL).href;
const names = (w) => [...w.stores.keys()].sort();

// ------------------------------------------------------------ the worker: install

await test('install: the app files and the engine land in two caches named with the scope path', async () => {
  const w = makeWorld().load(SW_SRC);
  await w.lifecycle('install');
  assert.deepEqual(names(w), [APP_NAME, ENGINE_NAME].sort());
  assert.equal(ENGINE_FILES.length, 2); // the engine script and the wasm
  assert.deepEqual([...w.stores.get(ENGINE_NAME).keys()].sort(), ENGINE_FILES.map(abs).sort());
  const appKeys = [...w.stores.get(APP_NAME).keys()];
  assert.equal(appKeys.length, FILES.length - ENGINE_FILES.length);
  for (const f of FILES) assert.ok(w.stores.get(ENGINE_FILES.includes(f) ? ENGINE_NAME : APP_NAME).has(abs(f)), f + ' is cached');
  assert.ok(!appKeys.some((k) => k.endsWith('/sw.js')), 'the worker does not cache itself');
});

await test('install: the license files are cached, so About opens them offline', () => {
  for (const f of ['vendor/stockfish/Copying.txt', 'vendor/fonts/OFL.txt', 'vendor/chess.js.LICENSE.txt']) assert.ok(FILES.includes(f), f);
});

await test('install: a scope other than the live address gets its own cache names', async () => {
  const w = makeWorld({ scope: ORIGIN + '/preview-A/' }).load(SW_SRC);
  await w.lifecycle('install');
  assert.deepEqual(names(w), ['chess-trainer|/preview-A/|app|dev', 'chess-trainer|/preview-A/|engine|sf-' + ENGINE_VERSION].sort());
});

await test('install: no skipWaiting, and no handler takes over by itself', async () => {
  const w = makeWorld().load(SW_SRC);
  await w.lifecycle('install');
  assert.equal(w.skipped, 0);
  assert.equal(w.claimed, 0);
});

await test('install: all or nothing (one file missing on the server leaves no half-filled app cache)', async () => {
  const w = makeWorld().load(SW_SRC);
  w.missing.add(abs('js/engine.js'));
  await assert.rejects(() => w.lifecycle('install'));
  assert.ok(!w.stores.has(APP_NAME), 'the app cache is gone');
  assert.equal(w.skipped, 0);
});

await test('install: the engine failing to download fails the install and leaves no app cache', async () => {
  const w = makeWorld().load(SW_SRC);
  w.missing.add(abs('vendor/stockfish/stockfish-18-lite-single.wasm'));
  await assert.rejects(() => w.lifecycle('install'));
  assert.ok(!w.stores.has(APP_NAME));
});

await test('install: a release does not download the engine again when its cache holds it', async () => {
  const w = makeWorld().load(SW_SRC);
  await w.lifecycle('install');
  w.fetched.length = 0;
  const w2 = makeWorld().load(SW_SRC.replace("const VERSION = 'dev';", "const VERSION = 'abc123def456';"));
  w2.stores.set(ENGINE_NAME, w.stores.get(ENGINE_NAME)); // the phone already has the engine cache
  await w2.lifecycle('install');
  assert.ok(w2.stores.has('chess-trainer|/chess-trainer/|app|abc123def456'));
  assert.equal(w2.fetched.filter((u) => /stockfish-18-lite-single/.test(u)).length, 0, 'the engine was not fetched');
  assert.ok(w2.fetched.length >= FILES.length - ENGINE_FILES.length, 'the app files were fetched');
});

await test('install: the same install twice leaves the same two caches', async () => {
  const w = makeWorld().load(SW_SRC);
  await w.lifecycle('install');
  const before = w.stores.get(APP_NAME).size;
  await w.lifecycle('install');
  assert.deepEqual(names(w), [APP_NAME, ENGINE_NAME].sort());
  assert.equal(w.stores.get(APP_NAME).size, before);
});

await test('install: files are fetched with no-cache so a deploy never caches stale files', () => {
  assert.match(SW_SRC, /cache: 'no-cache'/);
});

// ------------------------------------------------------------ the worker: activate (planted caches, P-L3)

const PLANTED = [
  'chess-trainer-dev',
  'chess-trainer-preview-A',
  'chess-trainer-0123456789ab',
  'chess-trainer|/chess-trainer/|app|old',
  'other-app-cache',
];

await test('activate: deletes only today\'s 12-digit cache and the old |app| cache of this scope', async () => {
  const w = makeWorld({ preset: PLANTED }).load(SW_SRC);
  await w.lifecycle('install');
  await w.lifecycle('activate');
  assert.deepEqual(
    names(w),
    ['chess-trainer-dev', 'chess-trainer-preview-A', 'other-app-cache', APP_NAME, ENGINE_NAME].sort(),
  );
  assert.equal(w.claimed, 1);
});

await test('activate: near misses of today\'s name stay (capital hex, 11 and 13 digits, a suffix)', async () => {
  const near = ['chess-trainer-0123456789AB', 'chess-trainer-0123456789a', 'chess-trainer-0123456789abc', 'chess-trainer-0123456789ab-x', 'xchess-trainer-0123456789ab'];
  const w = makeWorld({ preset: near }).load(SW_SRC);
  await w.lifecycle('activate');
  for (const n of near) assert.ok(w.stores.has(n), n + ' stays');
});

await test('activate: engine caches of other engine versions go, this one and other scopes stay', async () => {
  const w = makeWorld({
    preset: ['chess-trainer|/chess-trainer/|engine|sf-17.0.0', ENGINE_NAME, 'chess-trainer|/preview-A/|engine|sf-17.0.0', 'chess-trainer|/preview-A/|app|old'],
  }).load(SW_SRC);
  await w.lifecycle('activate');
  assert.deepEqual(names(w), [ENGINE_NAME, 'chess-trainer|/preview-A/|app|old', 'chess-trainer|/preview-A/|engine|sf-17.0.0'].sort());
});

await test('activate: today\'s 12-digit caches are deleted only when the scope is /chess-trainer/', async () => {
  const w = makeWorld({ scope: ORIGIN + '/preview-A/', preset: ['chess-trainer-0123456789ab', 'chess-trainer|/preview-A/|app|old'] }).load(SW_SRC);
  await w.lifecycle('activate');
  assert.deepEqual(names(w), ['chess-trainer-0123456789ab']);
});

await test('activate: a scope whose path starts like another scope does not delete the other one\'s caches', async () => {
  const w = makeWorld({ scope: ORIGIN + '/a/', preset: ['chess-trainer|/a/b/|app|x', 'chess-trainer|/a/|app|x'] }).load(SW_SRC);
  await w.lifecycle('activate');
  assert.deepEqual(names(w), ['chess-trainer|/a/b/|app|x']);
});

await test('activate: its own two caches are never deleted', async () => {
  const w = makeWorld().load(SW_SRC);
  await w.lifecycle('install');
  await w.lifecycle('activate');
  assert.deepEqual(names(w), [APP_NAME, ENGINE_NAME].sort());
});

// ------------------------------------------------------------ the worker: update message

await test('SKIP_WAITING: only that message makes the worker take over', async () => {
  const w = makeWorld().load(SW_SRC);
  w.message({ type: 'SKIP_WAITING' });
  assert.equal(w.skipped, 1);
  for (const bad of [undefined, null, 'SKIP_WAITING', { type: 'skip_waiting' }, { type: 'OTHER' }, {}, 7]) w.message(bad);
  assert.equal(w.skipped, 1);
});

// ------------------------------------------------------------ the worker: navigations and files

async function installed(extra = {}) {
  const w = makeWorld(extra).load(SW_SRC);
  await w.lifecycle('install');
  await w.lifecycle('activate');
  w.fetched.length = 0;
  return w;
}

await test('fetch: the scope root and index.html are answered from the cache, with the network off', async () => {
  const w = await installed();
  w.offline = true;
  for (const u of ['/chess-trainer/', '/chess-trainer/index.html', '/chess-trainer/?a=1', '/chess-trainer/index.html?v=2']) {
    const r = await w.request(u, { mode: 'navigate' });
    assert.ok(r.handled, u);
    assert.match(r.response.from, /^cache:/, u);
  }
  assert.equal(w.fetched.length, 0);
});

await test('fetch: every cached file (three tabs worth of code, engine, fonts) loads offline', async () => {
  const w = await installed();
  w.offline = true;
  for (const f of FILES) {
    if (f === './') continue;
    const r = await w.request('/chess-trainer/' + f);
    assert.ok(r.handled && r.response.from.startsWith('cache:'), f);
  }
});

await test('fetch: an app route answers with the shell only when the network fails', async () => {
  const w = await installed();
  const online = await w.request('/chess-trainer/lessons', { mode: 'navigate' });
  assert.equal(online.response.from, 'network');
  assert.equal(w.fetched.length, 1);
  w.offline = true;
  const off = await w.request('/chess-trainer/lessons', { mode: 'navigate' });
  assert.match(off.response.from, /^cache:/);
  assert.equal(off.response.url, abs('./'));
});

await test('fetch: an uncached page under tools/ reaches the network, never the shell', async () => {
  const w = await installed();
  const r = await w.request('/chess-trainer/tools/probe/', { mode: 'navigate' });
  assert.equal(r.response.from, 'network');
  assert.deepEqual(w.fetched, [abs('tools/probe/')]);
  // And with the network down it fails, it does not show the app in place of the tool.
  w.offline = true;
  await assert.rejects(() => w.request('/chess-trainer/tools/probe/', { mode: 'navigate' }), /offline/);
  await assert.rejects(() => w.request('/chess-trainer/tools/', { mode: 'navigate' }), /offline/);
});

await test('fetch: a path that only starts like tools/ still gets the shell offline', async () => {
  const w = await installed();
  w.offline = true;
  const r = await w.request('/chess-trainer/toolshed', { mode: 'navigate' });
  assert.match(r.response.from, /^cache:/);
});

await test('fetch: a file that is not cached never gets the shell in place of it', async () => {
  const w = await installed();
  const online = await w.request('/chess-trainer/js/missing.js');
  assert.equal(online.response.from, 'network');
  w.offline = true;
  await assert.rejects(() => w.request('/chess-trainer/js/missing.js'), /offline/);
  await assert.rejects(() => w.request('/chess-trainer/tools/probe/probe.js'), /offline/);
});

await test('fetch: other methods, other origins and paths outside the scope are left alone', async () => {
  const w = await installed();
  assert.equal((await w.request('/chess-trainer/js/main.js', { method: 'POST' })).handled, false);
  assert.equal((await w.request('https://elsewhere.test/chess-trainer/js/main.js')).handled, false);
  assert.equal((await w.request('/other-app/index.html', { mode: 'navigate' })).handled, false);
});

await test('fetch: a 404 from the server for a page is passed on, not replaced by the shell', async () => {
  const w = await installed();
  w.missing.add(abs('nope'));
  const r = await w.request('/chess-trainer/nope', { mode: 'navigate' });
  assert.equal(r.response.status, 404);
});

// ------------------------------------------------------------ the kill switch

const CHESS_CACHES = ['chess-trainer|/chess-trainer/|app|abc', 'chess-trainer|/chess-trainer/|engine|sf-18.0.8', 'chess-trainer-0123456789ab'];
const KEEP = ['chess-trainer-dev', 'chess-trainer-preview-A', 'chess-trainer|/preview-A/|app|x', 'chess-trainer|/chess-trainerX/|app|x', 'other-app-cache', 'chess-trainer-0123456789AB'];

await test('kill switch: carries the VERSION line that check.mjs and the stamp step need', () => {
  assert.match(KILL_SRC, /^const VERSION = 'dev';$/m);
});

await test('kill switch: install takes over at once; activate deletes the two families and nothing else, then unregisters', async () => {
  const w = makeWorld({ preset: [...CHESS_CACHES, ...KEEP] }).load(KILL_SRC);
  await w.lifecycle('install');
  assert.equal(w.skipped, 1);
  await w.lifecycle('activate');
  assert.deepEqual(names(w), [...KEEP].sort());
  assert.equal(w.unregistered, 1);
});

await test('kill switch: it does not reload or navigate any open page (no reload loop)', async () => {
  const w = makeWorld({ preset: CHESS_CACHES }).load(KILL_SRC);
  await w.lifecycle('install');
  await w.lifecycle('activate');
  await w.request('/chess-trainer/', { mode: 'navigate' });
  assert.deepEqual(w.touchedClients, []);
  assert.doesNotMatch(KILL_SRC.replace(/\/\/.*$/gm, ''), /reload|navigate\(|openWindow|matchAll|postMessage|claim/);
});

await test('kill switch: every request goes to the network, cached or not, and a failed one is not covered up', async () => {
  const w = makeWorld({ preset: CHESS_CACHES }).load(KILL_SRC);
  const a = await w.request('/chess-trainer/', { mode: 'navigate' });
  const b = await w.request('/chess-trainer/js/main.js');
  assert.equal(a.response.from, 'network');
  assert.equal(b.response.from, 'network');
  w.offline = true;
  await assert.rejects(() => w.request('/chess-trainer/', { mode: 'navigate' }), /offline/);
});

await test('kill switch: an install run twice or an activate with no caches at all is harmless', async () => {
  const w = makeWorld().load(KILL_SRC);
  await w.lifecycle('install');
  await w.lifecycle('install');
  await w.lifecycle('activate');
  await w.lifecycle('activate');
  assert.deepEqual(names(w), []);
  assert.equal(w.unregistered, 2);
});

// ------------------------------------------------------------ npm run check (scripts/lib/sw-rules.mjs)

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else out.push(relative(SITE, full).split(sep).join('/'));
  }
  return out;
}
const SITE_FILES = walk(SITE);
const base = (over = {}) => ({
  sw: SW_SRC,
  killSwitch: Buffer.from(KILL_SRC),
  siteFiles: SITE_FILES,
  exists: (f) => existsSync(join(SITE, f)),
  engineVersion: ENGINE_VERSION,
  ...over,
});
const problemsOf = (over) => checkServiceWorker(base(over)).problems;
const swWithout = (line) => SW_SRC.replace(line, '');

await test('check: the real site/sw.js passes, and every site file is cached except sw.js, robots.txt and the source notes', () => {
  assert.deepEqual(problemsOf({}), []);
  const uncached = SITE_FILES.filter((f) => !FILES.includes(f));
  assert.deepEqual(uncached.filter((f) => !NOT_CACHED.test(f)), []);
  assert.ok(uncached.includes('sw.js'));
});

await test('check: a plain source note is not cached, but the opening list note (data/openings.SOURCE.md) is listed in sw.js, so leaving it out is a problem', () => {
  for (const f of ['SOURCE.md', 'vendor/CHESSJS-SOURCE.md']) assert.ok(NOT_CACHED.test(f), f);
  for (const f of ['data/openings.SOURCE.md', 'data/openings.json', 'data/notSOURCE.md', 'data/SOURCE.md.js', 'js/core/openings.js']) assert.equal(NOT_CACHED.test(f), false, f);
  assert.ok(FILES.includes('data/openings.SOURCE.md'));
  const p = problemsOf({ sw: swWithout("  'data/openings.SOURCE.md',\n") });
  assert.ok(p.some((m) => /data\/openings\.SOURCE\.md is not in the sw\.js FILES list/.test(m)), p.join('\n'));
});

await test('check: a site file missing from the list is a problem (planted: js/ui/toast.js)', () => {
  const p = problemsOf({ sw: swWithout("  'js/ui/toast.js',\n") });
  assert.ok(p.some((m) => /js\/ui\/toast\.js is not in the sw\.js FILES list/.test(m)), p.join('\n'));
});

await test('check: a license file missing from the list is a problem (planted: vendor/fonts/OFL.txt)', () => {
  const p = problemsOf({ sw: swWithout("  'vendor/fonts/OFL.txt',\n") });
  assert.ok(p.some((m) => /OFL\.txt is not in the sw\.js FILES list/.test(m)));
});

await test('check: a listed file that does not exist is a problem', () => {
  const p = problemsOf({ sw: SW_SRC.replace("'js/coach/why.js',", "'js/coach/why.js',\n  'js/ghost.js',") });
  assert.ok(p.some((m) => /lists js\/ghost\.js, which does not exist/.test(m)));
});

await test('check: sw.js listing itself is a problem', () => {
  const p = problemsOf({ sw: SW_SRC.replace("'js/coach/why.js',", "'js/coach/why.js',\n  'sw.js',") });
  assert.ok(p.some((m) => /lists itself/.test(m)));
});

await test('check: a missing FILES list is a problem', () => {
  const p = problemsOf({ sw: SW_SRC.replace('const FILES = [', 'const FOO = [') });
  assert.ok(p.some((m) => /FILES list not found/.test(m)));
});

await test('check: cache names must carry the scope path (planted: the old chess-trainer- name, a missing scope)', () => {
  const old = SW_SRC.replace("const CACHE = APP_PREFIX + VERSION;", "const CACHE = 'chess-trainer-' + VERSION;");
  assert.ok(problemsOf({ sw: old }).some((m) => /app cache name/.test(m)));
  const noScope = SW_SRC.replace("const APP_PREFIX = 'chess-trainer|' + SCOPE + '|app|';", "const APP_PREFIX = 'chess-trainer|app|';");
  assert.ok(problemsOf({ sw: noScope }).some((m) => /app cache prefix/.test(m)));
  const noEng = SW_SRC.replace("const ENGINE_PREFIX = 'chess-trainer|' + SCOPE + '|engine|';", "const ENGINE_PREFIX = 'chess-trainer|engine|';");
  assert.ok(problemsOf({ sw: noEng }).some((m) => /engine cache prefix/.test(m)));
  const noScopeLine = SW_SRC.replace('const SCOPE = new URL(self.registration.scope).pathname;', "const SCOPE = '/';");
  assert.ok(problemsOf({ sw: noScopeLine }).some((m) => /the scope path/.test(m)));
});

await test('check: the engine cache version must follow package.json (planted: sf-17.0.0)', () => {
  const p = problemsOf({ sw: SW_SRC.replace(`'sf-${ENGINE_VERSION}'`, "'sf-17.0.0'") });
  assert.ok(p.some((m) => /ENGINE_VERSION is sf-17\.0\.0/.test(m)), p.join('\n'));
  assert.ok(problemsOf({ engineVersion: '19.0.0' }).some((m) => /ENGINE_VERSION/.test(m)));
});

await test('check: skipWaiting inside the install handler is a problem; in the message handler it is not', () => {
  const bad = SW_SRC.replace("event.waitUntil(\n    (async () => {\n      // The engine", "event.waitUntil(\n    (async () => {\n      self.skipWaiting();\n      // The engine");
  assert.notEqual(bad, SW_SRC);
  assert.ok(problemsOf({ sw: bad }).some((m) => /install calls skipWaiting/.test(m)));
  assert.deepEqual(problemsOf({}), []); // the real file calls it from the message handler
});

await test('check: the VERSION line is still required', () => {
  const p = problemsOf({ sw: SW_SRC.replace("const VERSION = 'dev';", "const VERSION = 'dev2';") });
  assert.ok(p.some((m) => /VERSION = 'dev'/.test(m)));
});

await test('check: a site/sw.js equal to the kill switch passes with no cache list, and skips only those two checks', () => {
  const r = checkServiceWorker(base({ sw: KILL_SRC, swBytes: Buffer.from(KILL_SRC) }));
  assert.equal(r.isKillSwitch, true);
  assert.deepEqual(r.problems, []);
  // It would fail both checks if it were not the kill switch.
  const asNormal = checkServiceWorker(base({ sw: KILL_SRC, swBytes: Buffer.from(KILL_SRC), killSwitch: null }));
  assert.ok(asNormal.problems.some((m) => /FILES list not found/.test(m)));
  assert.ok(asNormal.problems.some((m) => /cache name|cache prefix|scope path/.test(m)));
});

await test('check: the kill switch still has to carry the VERSION line (the other checks keep running)', () => {
  const noVersion = KILL_SRC.replace("const VERSION = 'dev';", "const VERSION = 'x';");
  const r = checkServiceWorker(base({ sw: noVersion, swBytes: Buffer.from(noVersion), killSwitch: Buffer.from(noVersion) }));
  assert.equal(r.isKillSwitch, true);
  assert.ok(r.problems.some((m) => /VERSION = 'dev'/.test(m)));
});

await test('check: a copy that differs from the kill switch by one byte is checked in full', () => {
  const almost = KILL_SRC + '\n';
  const r = checkServiceWorker(base({ sw: almost, swBytes: Buffer.from(almost) }));
  assert.equal(r.isKillSwitch, false);
  assert.ok(r.problems.some((m) => /FILES list not found/.test(m)));
  // Same text with a different line ending is not byte for byte either.
  const crlf = KILL_SRC.replace(/\n/g, '\r\n');
  assert.equal(checkServiceWorker(base({ sw: crlf, swBytes: Buffer.from(crlf) })).isKillSwitch, false);
});

await test('check: with no kill switch file on disk nothing is skipped', () => {
  const r = checkServiceWorker(base({ killSwitch: null }));
  assert.equal(r.isKillSwitch, false);
  assert.deepEqual(r.problems, []);
});

// ------------------------------------------------------------ sw-register.js

// Runs sw-register.js on a made-up page. `serviceWorker` is a small event source with a controller and a register().
function makePage({ secure = true, controller = true, waiting = false, installing = false, registerFails = false, hasWorker = true } = {}) {
  const log = { registered: [], reloads: 0, posted: [], registerCalls: 0 };
  const swListeners = {};
  const winListeners = {};
  const reg = {
    waiting: waiting ? { state: 'installed', postMessage: (m) => log.posted.push(m), addEventListener() {} } : null,
    installing: null,
    listeners: {},
    addEventListener(t, fn) {
      this.listeners[t] = fn;
    },
  };
  const navigator = hasWorker
    ? {
        serviceWorker: {
          controller: controller ? { state: 'activated' } : null,
          addEventListener: (t, fn) => void (swListeners[t] = fn),
          register: (url) => {
            log.registered.push(url);
            return registerFails ? Promise.reject(new Error('blocked')) : Promise.resolve(reg);
          },
        },
      }
    : {};
  if (installing) {
    // The browser's update check already started the new worker, so updatefound fired before this page listened.
    reg.installing = { state: 'installing', postMessage: (m) => log.posted.push(m), listeners: {}, addEventListener(t, fn) { this.listeners[t] = fn; } };
  }
  const win = { isSecureContext: secure, addEventListener: (t, fn) => void (winListeners[t] = fn) };
  const location = { reload: () => void log.reloads++ };
  runInNewContext(REGISTER_SRC, { window: win, navigator, location, Promise });
  return {
    win,
    log,
    reg,
    nav: navigator,
    async load() {
      if (winListeners.load) winListeners.load();
      await Promise.resolve();
      await Promise.resolve();
    },
    controllerChange: () => swListeners.controllerchange && swListeners.controllerchange(),
    // A new worker installs: updatefound, then statechange events on it.
    newWorker(states) {
      const w = { state: 'installing', postMessage: (m) => log.posted.push(m), listeners: {}, addEventListener(t, fn) { this.listeners[t] = fn; } };
      reg.installing = w;
      reg.listeners.updatefound();
      for (const s of states) {
        w.state = s;
        w.listeners.statechange();
      }
      return w;
    },
  };
}

await test('register: a browser without workers, or an insecure page, does nothing and does not throw', () => {
  assert.equal(makePage({ hasWorker: false }).win.chessTrainerUpdate, undefined);
  const p = makePage({ secure: false });
  assert.equal(p.win.chessTrainerUpdate, undefined);
  assert.deepEqual(p.log.registered, []);
});

await test('register: registers sw.js on load, and a refused registration is swallowed', async () => {
  const p = makePage();
  await p.load();
  assert.deepEqual(p.log.registered, ['sw.js']);
  const bad = makePage({ registerFails: true });
  await bad.load();
  assert.equal(bad.win.chessTrainerUpdate.isReady(), false);
});

await test('register: a worker already waiting under an older controller is an update', async () => {
  const p = makePage({ waiting: true });
  await p.load();
  assert.equal(p.win.chessTrainerUpdate.isReady(), true);
});

await test('register: a waiting worker with no controller is a first install, not an update (the 2.x to 3.0 jump shows no banner)', async () => {
  const p = makePage({ waiting: true, controller: false });
  await p.load();
  assert.equal(p.win.chessTrainerUpdate.isReady(), false);
});

await test('register: a new worker that finishes installing under a controller is announced once to every listener', async () => {
  const p = makePage();
  await p.load();
  let n = 0;
  p.win.chessTrainerUpdate.onChange(() => void n++);
  p.win.chessTrainerUpdate.onChange(() => {
    throw new Error('a broken listener');
  });
  p.win.chessTrainerUpdate.onChange(() => void n++);
  p.newWorker(['installing', 'installed']);
  assert.equal(p.win.chessTrainerUpdate.isReady(), true);
  assert.equal(n, 2);
});

await test('register: a worker that becomes redundant clears the update; a first install never announces', async () => {
  const p = makePage();
  await p.load();
  p.newWorker(['installed', 'redundant']);
  assert.equal(p.win.chessTrainerUpdate.isReady(), false);
  const first = makePage({ controller: false });
  await first.load();
  first.newWorker(['installed']);
  assert.equal(first.win.chessTrainerUpdate.isReady(), false);
});

await test('register: the tap posts SKIP_WAITING once; the page reloads once, only after the new worker takes over', async () => {
  const p = makePage({ waiting: true });
  await p.load();
  assert.equal(p.log.reloads, 0);
  p.win.chessTrainerUpdate.apply();
  p.win.chessTrainerUpdate.apply(); // a second tap does nothing more
  assert.equal(JSON.stringify(p.log.posted), '[{"type":"SKIP_WAITING"}]'); // a message made inside the sandbox
  assert.equal(p.log.reloads, 0);
  p.controllerChange();
  p.controllerChange();
  assert.equal(p.log.reloads, 1);
});

await test('register: a worker already installing when the page loads is followed to installed and announced', async () => {
  const p = makePage({ installing: true });
  await p.load();
  assert.equal(p.win.chessTrainerUpdate.isReady(), false);
  p.reg.installing.state = 'installed';
  p.reg.installing.listeners.statechange();
  assert.equal(p.win.chessTrainerUpdate.isReady(), true);
  // and one that is already installed by the time the page looks, under a controller
  const q = makePage({ installing: true });
  q.reg.installing.state = 'installed';
  await q.load();
  assert.equal(q.win.chessTrainerUpdate.isReady(), true);
  // a first install (no controller) never announces
  const first = makePage({ installing: true, controller: false });
  first.reg.installing.state = 'installed';
  await first.load();
  assert.equal(first.win.chessTrainerUpdate.isReady(), false);
});

await test('register: another tab taps first: this tab drops the banner without reloading, and a worker that reaches activated clears it', async () => {
  const p = makePage({ waiting: true });
  await p.load();
  assert.equal(p.win.chessTrainerUpdate.isReady(), true);
  p.controllerChange(); // the other tab's tap made the new worker take control
  assert.equal(p.win.chessTrainerUpdate.isReady(), false);
  assert.equal(p.log.reloads, 0);
  p.win.chessTrainerUpdate.apply(); // nothing waits: no dead tap
  assert.deepEqual(p.log.posted, []);
  // the same through the worker's own state change
  const q = makePage();
  await q.load();
  const w = q.newWorker(['installed']);
  assert.equal(q.win.chessTrainerUpdate.isReady(), true);
  w.state = 'activated';
  w.listeners.statechange();
  assert.equal(q.win.chessTrainerUpdate.isReady(), false);
});

await test('register: a first install taking control (clients.claim) does not reload the page', async () => {
  const p = makePage({ controller: false });
  await p.load();
  p.controllerChange();
  assert.equal(p.log.reloads, 0);
});

await test('register: a tap with nothing waiting does nothing', async () => {
  const p = makePage();
  await p.load();
  p.win.chessTrainerUpdate.apply();
  assert.deepEqual(p.log.posted, []);
  p.controllerChange();
  assert.equal(p.log.reloads, 0);
});

await test('banner css: the banner sits under the band and the title bar, so the title and Settings stay reachable', () => {
  const css = readFileSync(join(SITE, 'css', 'components.css'), 'utf8');
  const rule = css.match(/\.update-root \{[^}]*\}/)[0];
  assert.match(rule, /top: calc\(max\(var\(--band-h\), env\(safe-area-inset-top, 0px\)\) \+ var\(--tab-h\)/);
});

await test('register: the page and the worker agree on the message and the cache scope rules', () => {
  assert.match(REGISTER_SRC, /type: 'SKIP_WAITING'/);
  assert.match(SW_SRC, /type === 'SKIP_WAITING'/);
});

// ------------------------------------------------------------ the banner

const body = installFakeDom();
const { createUpdateBanner, UPDATE_TEXT } = await import('../site/js/ui/update-banner.js');

function makeBanner({ ready = false, noApi = false } = {}) {
  const root = document.createElement('div');
  body.append(root);
  const api = { ready, applied: 0, listeners: [], isReady: () => api.ready, onChange: (fn) => api.listeners.push(fn), apply: () => void api.applied++ };
  const banner = createUpdateBanner({ root, getApi: () => (noApi ? undefined : api) });
  return { root, api, banner, fire: () => api.listeners.forEach((f) => f()) };
}

await test('banner: shows on a first screen when an update waits, with the words as text and a button that applies it', () => {
  const b = makeBanner({ ready: true });
  b.banner.setFirstScreen(true);
  assert.equal(b.banner.isShown(), true);
  const btn = b.root.children[0];
  assert.equal(btn.tag, 'button');
  assert.equal(btn.textContent, UPDATE_TEXT);
  assert.equal(UPDATE_TEXT, 'Update available, tap to update');
  assert.ok(hasClass(btn, 'update-banner'));
  btn.click();
  assert.equal(b.api.applied, 1);
});

await test('banner: never inside a game, practice game, lesson, test or review item (not a first screen)', () => {
  const b = makeBanner({ ready: true });
  b.banner.setFirstScreen(false);
  assert.equal(b.banner.isShown(), false);
  assert.equal(b.root.children.length, 0);
  b.banner.setFirstScreen(true);
  b.banner.setFirstScreen(false); // the person starts a game
  assert.equal(b.root.children.length, 0);
});

await test('banner: an update that arrives while a game is open waits until the person is back on a first screen', () => {
  const b = makeBanner({ ready: false });
  b.banner.setFirstScreen(false);
  b.api.ready = true;
  b.fire();
  assert.equal(b.banner.isShown(), false);
  b.banner.setFirstScreen(true);
  assert.equal(b.banner.isShown(), true);
});

await test('banner: an update that arrives on a first screen shows at once, and only one button ever exists', () => {
  const b = makeBanner({ ready: false });
  b.banner.setFirstScreen(true);
  assert.equal(b.banner.isShown(), false);
  b.api.ready = true;
  b.fire();
  b.fire();
  b.banner.setFirstScreen(true);
  assert.equal(b.root.children.length, 1);
});

await test('banner: no worker support (no api) shows nothing and does not throw', () => {
  const b = makeBanner({ noApi: true });
  b.banner.setFirstScreen(true);
  assert.equal(b.banner.isShown(), false);
});

await test('banner: main.js tells it where the person is, and a sheet or a second-level screen is not a first screen', () => {
  assert.match(MAIN_SRC, /updateBanner\.setFirstScreen\(entry\.screen === rootOf\(entry\.tab\) && !entry\.sheet\)/);
  assert.match(MAIN_SRC, /getApi: \(\) => window\.chessTrainerUpdate/);
});

// ------------------------------------------------------------ the probe's import error

await test('probe: the first error that is not a not-found is shown, whichever path it came from', () => {
  const nf = new Error('Failed to fetch module (404)');
  const real = new Error('Importing a module script failed.');
  const other = new Error('SyntaxError somewhere');
  assert.equal(pickImportError([{ error: nf, notFound: true }, { error: real, notFound: false }]), real);
  assert.equal(pickImportError([{ error: real, notFound: false }, { error: nf, notFound: true }]), real);
  assert.equal(pickImportError([{ error: nf, notFound: true }, { error: real, notFound: false }, { error: other, notFound: false }]), real);
});

await test('probe: when every path was a not-found the first is shown; nothing at all gives a plain message; a non-Error is wrapped', () => {
  const a = new Error('first 404');
  const b = new Error('second 404');
  assert.equal(pickImportError([{ error: a, notFound: true }, { error: b, notFound: true }]), a);
  assert.match(pickImportError([]).message, /not found/);
  assert.match(pickImportError(undefined).message, /not found/);
  assert.ok(pickImportError([{ error: 'text only', notFound: false }]) instanceof Error);
  assert.ok(pickImportError([{ error: null, notFound: false }]) instanceof Error);
});

await test('probe: probe.js keeps every error and asks the server whether a path was a 404', () => {
  const src = readFileSync(join(ROOT, 'tools', 'probe', 'probe.js'), 'utf8');
  assert.match(src, /pickImportError\(items\)/);
  assert.match(src, /r\.status === 404/);
  assert.doesNotMatch(src, /lastError/);
});

console.log('\n' + passed + ' passed, ' + failed.length + ' failed');
if (failed.length) {
  console.log('Failed: ' + failed.join('; '));
  process.exit(1);
}
process.exit(0);
