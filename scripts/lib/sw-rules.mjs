// The service worker rules `npm run check` enforces (T15; PLAN 2.5).
// A pure function on text and a file list, so scripts/test-sw.mjs can plant each failure.
//
//   checkServiceWorker({ sw, killSwitch, siteFiles, exists, engineVersion })
//     sw           the text of site/sw.js
//     killSwitch   the bytes of tools/kill-switch/sw.js (a Buffer or a string), or null
//     siteFiles    every file under site/, as paths with forward slashes
//     exists       (path) => whether site/<path> exists
//     engineVersion  the stockfish version in package.json, for the engine cache name
//   returns { problems, listed, isKillSwitch }
//
// Always checked: the `const VERSION = 'dev';` line the deploy workflow stamps.
// Checked unless site/sw.js is byte for byte the kill switch: the cache list (every
// listed file exists, every site file is listed, sw.js does not list itself) and the
// cache names (scope path in both, the engine cache named for the engine version, no
// skipWaiting on install). The kill switch skips only those two groups.

// Files the browser never needs at run time. The license files are cached on purpose
// (About opens them offline); the source notes are not.
export const NOT_CACHED = /^(sw\.js|robots\.txt)$|(^|\/)(SOURCE\.md|CHESSJS-SOURCE\.md)$/;

const NAME_LINES = [
  [/^const SCOPE = new URL\(self\.registration\.scope\)\.pathname;$/m, 'the scope path (const SCOPE = new URL(self.registration.scope).pathname;)'],
  [/^const APP_PREFIX = 'chess-trainer\|' \+ SCOPE \+ '\|app\|';$/m, "the app cache prefix 'chess-trainer|' + SCOPE + '|app|'"],
  [/^const ENGINE_PREFIX = 'chess-trainer\|' \+ SCOPE \+ '\|engine\|';$/m, "the engine cache prefix 'chess-trainer|' + SCOPE + '|engine|'"],
  [/^const CACHE = APP_PREFIX \+ VERSION;$/m, 'the app cache name (APP_PREFIX + VERSION)'],
  [/^const ENGINE_CACHE = ENGINE_PREFIX \+ ENGINE_VERSION;$/m, 'the engine cache name (ENGINE_PREFIX + ENGINE_VERSION)'],
];

const asBuffer = (x) => (Buffer.isBuffer(x) ? x : Buffer.from(String(x), 'utf8'));

export function checkServiceWorker({ sw, swBytes, killSwitch, siteFiles, exists, engineVersion }) {
  const problems = [];
  // swBytes (the raw file) makes the comparison exact; without it the text is compared as UTF-8.
  const isKillSwitch = killSwitch !== null && killSwitch !== undefined && asBuffer(swBytes ?? sw).equals(asBuffer(killSwitch));
  if (!/^const VERSION = 'dev';$/m.test(sw)) problems.push("sw.js: missing the line `const VERSION = 'dev';` that the deploy workflow stamps");
  if (isKillSwitch) return { problems, listed: [], isKillSwitch };

  // The cache list.
  const listMatch = sw.match(/const FILES = \[([\s\S]*?)\];/);
  if (!listMatch) problems.push('sw.js: FILES list not found');
  const listed = listMatch ? [...listMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]) : [];
  for (const f of listed) {
    if (f === './') continue;
    if (!exists(f)) problems.push(`sw.js lists ${f}, which does not exist`);
  }
  if (listed.some((f) => f === 'sw.js' || f.endsWith('/sw.js'))) problems.push('sw.js lists itself in FILES (the service worker must not cache itself)');
  const listedSet = new Set(listed);
  for (const f of siteFiles) {
    if (NOT_CACHED.test(f)) continue;
    if (!listedSet.has(f)) problems.push(`${f} is not in the sw.js FILES list (it would not work offline)`);
  }

  // The cache names.
  for (const [re, what] of NAME_LINES) if (!re.test(sw)) problems.push(`sw.js: missing ${what}`);
  const ev = sw.match(/^const ENGINE_VERSION = '([^']*)';$/m);
  if (!ev) problems.push('sw.js: missing the line `const ENGINE_VERSION = ...;`');
  else if (ev[1] !== `sf-${engineVersion}`) problems.push(`sw.js: ENGINE_VERSION is ${ev[1]} but package.json has stockfish ${engineVersion} (expected sf-${engineVersion})`);

  // No takeover on install (PLAN 2.5): skipWaiting belongs to the SKIP_WAITING message only.
  const inst = sw.indexOf("addEventListener('install'");
  const act = sw.indexOf("addEventListener('activate'");
  if (inst < 0 || act < inst) problems.push('sw.js: the install and activate handlers were not found in that order');
  else if (/skipWaiting/.test(sw.slice(inst, act))) problems.push('sw.js: install calls skipWaiting (a new version must wait for the tap)');

  return { problems, listed, isKillSwitch };
}
