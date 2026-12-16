// Checks that site/ is complete and the offline cache list matches it:
//  - every file listed in site/sw.js exists,
//  - every file the app loads is listed (so it also works offline),
//  - every file index.html and the manifest point to exists,
//  - sw.js still has the VERSION line the deploy workflow stamps, scoped cache names,
//    the engine cache named for the stockfish version, and no skipWaiting on install
//    (scripts/lib/sw-rules.mjs; a site/sw.js equal to tools/kill-switch/sw.js skips only
//    the cache list and the cache names),
//  - the vendored engine and chess.js files match the checksums in their notes,
//  - the license files are present,
//  - index.html says noindex and sw.js does not cache itself,
//  - the deploy workflow keeps its release rules (scripts/check-workflow.mjs),
//  - the test script chain, the lockfile and the npm config files hold (same file),
//  - the page rules (T08; scripts/lib/page-rules.mjs): the CSP meta first in <head> and
//    exactly as PRD 10, no 'unsafe-, no inline script, style or on...= attribute, and no
//    banned markup-writing call in site/js/ outside the allow list.
// Run with `npm run check`. Exits non-zero on any problem.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkSupplyChain, checkWorkflowDir, chessJsFilesStatus } from './check-workflow.mjs';
import { checkSiteHtml, checkJs } from './lib/page-rules.mjs';
import { checkServiceWorker } from './lib/sw-rules.mjs';

const SITE = resolve(fileURLToPath(new URL('../site/', import.meta.url)));
const ROOT = resolve(SITE, '..');
const problems = [];

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else out.push(relative(SITE, full).split(sep).join('/'));
  }
  return out;
}

// The service worker: the VERSION line, the cache list and the cache names (scripts/lib/sw-rules.mjs).
// A site/sw.js that is byte for byte the kill switch (tools/kill-switch/sw.js) skips only the cache list
// and the cache names (PLAN 2.5); every other check below still runs.
const swBytes = readFileSync(join(SITE, 'sw.js'));
const killSwitchFile = join(ROOT, 'tools', 'kill-switch', 'sw.js');
const stockfishVersion = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).devDependencies.stockfish;
const swResult = checkServiceWorker({
  sw: swBytes.toString('utf8'),
  swBytes,
  killSwitch: existsSync(killSwitchFile) ? readFileSync(killSwitchFile) : null,
  siteFiles: walk(SITE),
  exists: (f) => existsSync(join(SITE, f)),
  engineVersion: stockfishVersion,
});
for (const msg of swResult.problems) problems.push(msg);
const listed = swResult.listed;
if (swResult.isKillSwitch) console.log('note: site/sw.js is the kill switch; the cache list and cache name checks were skipped.');

// Local references in index.html and the manifest.
const html = readFileSync(join(SITE, 'index.html'), 'utf8');
for (const m of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
  const ref = m[1];
  if (/^(https?:|mailto:|#|data:)/.test(ref)) continue;
  if (!existsSync(join(SITE, ref))) problems.push(`index.html points to ${ref}, which does not exist`);
}
const manifest = JSON.parse(readFileSync(join(SITE, 'manifest.webmanifest'), 'utf8'));
for (const icon of manifest.icons || []) {
  if (!existsSync(join(SITE, icon.src))) problems.push(`manifest icon ${icon.src} does not exist`);
}

// The page rules (T08): CSP, referrer, no inline code, no banned calls (PLAN 2.6).
for (const msg of checkSiteHtml(SITE)) problems.push(msg); // every .html file under site/, index.html included
const jsFiles = walk(SITE).filter((f) => f.startsWith('js/') && f.endsWith('.js')).map((f) => ({ path: f, text: readFileSync(join(SITE, f), 'utf8') }));
for (const msg of checkJs(jsFiles)) problems.push(msg);

// The page must stay out of search results.
// (An HTML comment does not count: it is cut out before the tag is looked for.)
const htmlLive = html.replace(/<!--[\s\S]*?-->/g, '');
if (!/<meta\s[^>]*name="robots"[^>]*content="[^"]*noindex/i.test(htmlLive) && !/<meta\s[^>]*content="[^"]*noindex[^"]*"[^>]*name="robots"/i.test(htmlLive)) {
  problems.push('index.html: the <meta name="robots" content="noindex, ..."> tag is missing');
}

// Vendored files: unmodified copies, checked against the checksum in each note,
// with the license text next to them.
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
function sha256(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex');
}
function checkNote(noteRel, packageName, files) {
  const note = join(SITE, ...noteRel.split('/'));
  if (!existsSync(note)) {
    problems.push(`${noteRel} is missing`);
    return;
  }
  const text = readFileSync(note, 'utf8');
  const sums = new Map();
  for (const m of text.matchAll(/^([0-9a-f]{64})  (\S+)[ \t]*$/gm)) sums.set(m[2], m[1]);
  const want = pkg.devDependencies && pkg.devDependencies[packageName];
  if (!want || !text.includes(`${packageName}@${want}`)) problems.push(`${noteRel} does not name ${packageName}@${want || '(version in package.json)'}`);
  for (const [name, rel] of files) {
    const full = join(SITE, ...rel.split('/'));
    if (!existsSync(full)) problems.push(`${rel} is missing`);
    else if (!sums.has(name)) problems.push(`${noteRel} has no checksum for ${name}`);
    else if (sha256(full) !== sums.get(name)) problems.push(`${rel} does not match the checksum in ${noteRel}`);
  }
}
checkNote('vendor/stockfish/SOURCE.md', 'stockfish', [
  ['stockfish-18-lite-single.js', 'vendor/stockfish/stockfish-18-lite-single.js'],
  ['stockfish-18-lite-single.wasm', 'vendor/stockfish/stockfish-18-lite-single.wasm'],
]);
checkNote('vendor/CHESSJS-SOURCE.md', 'chess.js', [['chess.js', 'vendor/chess.js']]);
for (const [rel, needle] of [
  ['vendor/stockfish/Copying.txt', 'GNU GENERAL PUBLIC LICENSE'],
  ['vendor/fonts/OFL.txt', 'SIL OPEN FONT LICENSE'],
  ['vendor/chess.js.LICENSE.txt', 'Redistribution and use in source and binary forms'],
]) {
  const full = join(SITE, ...rel.split('/'));
  if (!existsSync(full)) problems.push(`license file ${rel} is missing`);
  else if (!readFileSync(full, 'utf8').toUpperCase().includes(needle.toUpperCase())) problems.push(`license file ${rel} does not look like its license text`);
}
// Where the package is installed, the shipped license must be its LICENSE file
// and the shipped chess.js must be its ESM build. On a PC without node_modules
// this comparison is skipped, and the note says so (the checksums above still
// ran). In CI (npm ci has run) a missing package file is a problem, not a note.
const pkgLicense = join(ROOT, 'node_modules', 'chess.js', 'LICENSE');
const pkgBuild = join(ROOT, 'node_modules', 'chess.js', 'dist', 'esm', 'chess.js');
const shippedLicense = join(SITE, 'vendor', 'chess.js.LICENSE.txt');
const shippedBuild = join(SITE, 'vendor', 'chess.js');
const chessJs = chessJsFilesStatus(Boolean(process.env.CI), existsSync(pkgLicense) && existsSync(pkgBuild));
if (chessJs === 'compare') {
  if (existsSync(shippedLicense) && sha256(pkgLicense) !== sha256(shippedLicense)) problems.push('vendor/chess.js.LICENSE.txt differs from node_modules/chess.js/LICENSE');
  if (existsSync(shippedBuild) && sha256(pkgBuild) !== sha256(shippedBuild)) problems.push('vendor/chess.js differs from node_modules/chess.js/dist/esm/chess.js');
} else if (chessJs === 'fail') {
  problems.push('node_modules/chess.js (LICENSE and dist/esm/chess.js) is missing in CI, so the vendored chess.js and its license were not compared with the package');
} else {
  console.log('note: node_modules/chess.js is not installed, so the vendored chess.js and its license were not compared with the package (checksums only).');
}

// The deploy workflow keeps its release rules.
for (const f of checkWorkflowDir(join(ROOT, '.github', 'workflows'), pkg)) problems.push(`workflow ${f.rule}: ${f.msg}`);

// The test script chain, the lockfile and the npm config files.
for (const f of checkSupplyChain(ROOT, pkg)) problems.push(`package ${f.rule}: ${f.msg}`);

// The storage namespace of the live address must stay `chess-trainer` (PLAN 2.4).
const { namespaceFor } = await import('../site/js/core/storage.js');
if (namespaceFor('/chess-trainer/') !== 'chessTrainer:chess-trainer:') problems.push('storage: the live namespace is not chessTrainer:chess-trainer:');
if (namespaceFor('/') !== 'chessTrainer:local:') problems.push('storage: the localhost namespace is not chessTrainer:local:');

if (problems.length) {
  console.error('Problems found:\n- ' + problems.join('\n- '));
  process.exit(1);
}
console.log(`OK: ${listed.length} cached paths, all site files accounted for.`);
