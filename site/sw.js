// Offline cache and update model for Chess Trainer (PLAN 2.5).
//
// Two caches, both named with the scope path so another copy of the app on this
// origin (a preview folder, a test copy) never touches this one:
//   chess-trainer|<scope>|app|<VERSION>      every file but the engine; one per release
//   chess-trainer|<scope>|engine|sf-18.0.8   the ~7 MB engine; a release reuses it
// The deploy workflow replaces 'dev' below with the commit, so every deploy has
// its own app cache.
//
// No skipWaiting on install: a new worker waits until the page asks (the message
// SKIP_WAITING, sent when the person taps "Update available") or until the old
// app is closed. Install is all or nothing.
const VERSION = 'dev';
const ENGINE_VERSION = 'sf-18.0.8';
const SCOPE = new URL(self.registration.scope).pathname;
const APP_PREFIX = 'chess-trainer|' + SCOPE + '|app|';
const ENGINE_PREFIX = 'chess-trainer|' + SCOPE + '|engine|';
const CACHE = APP_PREFIX + VERSION;
const ENGINE_CACHE = ENGINE_PREFIX + ENGINE_VERSION;
// Today's caches (before this version): "chess-trainer-" and 12 hex digits. Deleted once,
// by exact name, and only on the live address (PLAN 2.5, P-L3).
const OLD_NAME = /^chess-trainer-[0-9a-f]{12}$/;
const OLD_SCOPE = '/chess-trainer/';

// Paths are relative to this file. `npm run check` keeps the list in step with site/.
const FILES = [
  './',
  'index.html',
  'styles.css',
  'manifest.webmanifest',
  'css/base.css',
  'css/board.css',
  'css/components.css',
  'css/screens.css',
  'css/tokens.css',
  'js/app.js',
  'js/boot.js',
  'js/coach/why.js',
  'js/core/bots.js',
  'js/core/game.js',
  'js/core/grades.js',
  'js/core/openings.js',
  'js/core/rating.js',
  'js/core/rng.js',
  'js/core/schema.js',
  'js/core/srs.js',
  'js/core/storage.js',
  'js/core/upgrade.js',
  'js/curriculum.js',
  'js/engine.js',
  'js/learn.js',
  'js/main.js',
  'js/openings.js',
  'js/puzzles.js',
  'js/srs.js',
  'js/store.js',
  'js/sw-register.js',
  'js/tips.js',
  'js/ui/appearance.js',
  'js/ui/board.js',
  'js/ui/promotion.js',
  'js/ui/router.js',
  'js/ui/screens/game.js',
  'js/ui/screens/play-temp.js',
  'js/ui/settings-sheet.js',
  'js/ui/sheet.js',
  'js/ui/tabbar.js',
  'js/ui/text.js',
  'js/ui/toast.js',
  'js/ui/update-banner.js',
  'js/uci.js',
  'data/bots.json',
  'data/lines.json',
  'data/openings.SOURCE.md',
  'data/openings.json',
  'vendor/chess.js',
  'vendor/chess.js.LICENSE.txt',
  'vendor/stockfish/stockfish-18-lite-single.js',
  'vendor/stockfish/stockfish-18-lite-single.wasm',
  'vendor/stockfish/Copying.txt',
  'vendor/fonts/noto-sans-symbols-2-chess.woff2',
  'vendor/fonts/OFL.txt',
  'icons/apple-touch-icon-180.png',
  'icons/favicon-32.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
];

const ENGINE_FILES = FILES.filter((f) => f.startsWith('vendor/stockfish/stockfish-18-lite-single.'));
const APP_FILES = FILES.filter((f) => !ENGINE_FILES.includes(f));

// no-cache: revalidate with the server so a new deploy never caches stale files.
const fresh = (f) => new Request(f, { cache: 'no-cache' });

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      // The engine is downloaded only when this engine version is not cached yet.
      const engine = await caches.open(ENGINE_CACHE);
      const have = new Set((await engine.keys()).map((r) => r.url));
      const missing = ENGINE_FILES.filter((f) => !have.has(new URL(f, self.location.href).href));
      if (missing.length) await engine.addAll(missing.map(fresh));
      try {
        const app = await caches.open(CACHE);
        await app.addAll(APP_FILES.map(fresh));
      } catch (e) {
        await caches.delete(CACHE); // all or nothing: no half-filled cache is left behind
        throw e;
      }
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      const doomed = keys.filter(
        (k) =>
          (k.startsWith(APP_PREFIX) && k !== CACHE) ||
          (k.startsWith(ENGINE_PREFIX) && k !== ENGINE_CACHE) ||
          (SCOPE === OLD_SCOPE && OLD_NAME.test(k))
      );
      await Promise.all(doomed.map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

async function fromCache(req) {
  const opts = { ignoreSearch: true };
  const app = await caches.open(CACHE);
  const hit = await app.match(req, opts);
  if (hit) return hit;
  const engine = await caches.open(ENGINE_CACHE);
  return engine.match(req, opts);
}

async function shell() {
  const app = await caches.open(CACHE);
  return app.match('./');
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(SCOPE)) return;
  const rel = url.pathname.slice(SCOPE.length);
  event.respondWith(
    (async () => {
      if (req.mode !== 'navigate') {
        // A file is never answered with the shell: cache, else network.
        return (await fromCache(req)) || fetch(req);
      }
      // The scope root and index.html come from the cache.
      if (rel === '' || rel === 'index.html') return (await fromCache(req)) || (await shell()) || fetch(req);
      // Any other page goes to the network. The shell answers only when the network fails,
      // and never for a path under tools/ (a tool page must not show the app).
      try {
        return await fetch(req);
      } catch (e) {
        const page = rel.startsWith('tools/') ? null : await shell();
        if (page) return page;
        throw e;
      }
    })()
  );
});
