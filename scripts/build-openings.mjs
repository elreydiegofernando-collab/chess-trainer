// Builds site/data/openings.json and site/data/openings.SOURCE.md from the public opening
// files in data-src/openings/ (git-ignored; downloaded by the lead at a named commit).
// Run by hand: `node scripts/build-openings.mjs`. Never part of npm test, and it reads no network.
//
// Each row's moves are replayed with chess.js and the key comes from positionKey() in
// site/js/core/openings.js, the same function the app uses. The file's own position column
// is never read. Output is written by JSON serializing, never pasted into code.
//
// With `--lines` it also runs the engine on the 16 practice lines (data/lines.json, depth 16,
// about 2 minutes) and records each line's loss per move beside the line. Without it the
// recorded results are left alone. scripts/test-openings.mjs reads them; `--engine` there
// runs the engine again and compares.
//
// When two rows reach the same position (a transposition), the row with more moves wins, and a
// tie goes to the earlier row (file letter, then file order), so a rebuild gives the same file.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Chess } from '../site/vendor/chess.js';
import { positionKey, OPENINGS_VERSION } from '../site/js/core/openings.js';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const SRC = resolve(ROOT, 'data-src', 'openings');
const FILES = ['a.tsv', 'b.tsv', 'c.tsv', 'd.tsv', 'e.tsv'];

// Rows of one file: { eco, name, moves } with moves as SAN text list.
export function parseTsv(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.length > 0);
  if (lines[0] !== 'eco\tname\tpgn') throw new Error('unexpected header');
  return lines.slice(1).map((line) => {
    const cells = line.split('\t');
    if (cells.length !== 3) throw new Error('a row does not have three columns');
    const moves = cells[2].split(/\s+/).filter((t) => t && !/^\d+\.(?:\.\.)?$/.test(t));
    return { eco: cells[0], name: cells[1], moves };
  });
}

// Replays the rows and returns { positions, rows, collisions }.
export function buildPositions(rows) {
  const best = new Map(); // key -> { eco, name, plies }
  let collisions = 0;
  for (const r of rows) {
    const chess = new Chess();
    for (const san of r.moves) chess.move(san); // throws on an illegal move
    const key = positionKey(chess.fen());
    const prev = best.get(key);
    if (prev) {
      collisions++;
      if (r.moves.length <= prev.plies) continue;
    }
    best.set(key, { eco: r.eco, name: r.name, plies: r.moves.length });
  }
  const positions = {};
  for (const key of [...best.keys()].sort()) positions[key] = [best.get(key).eco, best.get(key).name];
  return { positions, collisions };
}

async function recordLines() {
  const { startEngine } = await import('./node-engine.mjs');
  const { checkLine, movesHash, engineName, LINE_DEPTH } = await import('./lib/line-check.mjs');
  const file = resolve(ROOT, 'site', 'data', 'lines.json');
  const data = JSON.parse(readFileSync(file, 'utf8'));
  const engine = await startEngine();
  const started = Date.now();
  try {
    for (const line of data.lines) {
      const r = await checkLine(engine, line.moves, LINE_DEPTH);
      line.check = { depth: r.depth, engine: engineName(), movesHash: movesHash(line.moves), loss: r.loss, worst: r.worst, worstPly: r.worstPly };
      console.log(`${line.id}: worst loss ${r.worst} at ply ${r.worstPly}`);
    }
  } finally {
    engine.quit();
  }
  writeFileSync(file, JSON.stringify(data, null, 1) + '\n');
  console.log(`lines.json: ${data.lines.length} lines checked in ${((Date.now() - started) / 1000).toFixed(0)} s`);
}

async function main() {
  if (!existsSync(SRC)) throw new Error('data-src/openings/ is missing: the lead downloads the files first');
  const sums = new Map();
  for (const l of readFileSync(resolve(SRC, 'SHA256SUMS.txt'), 'utf8').split(/\r?\n/)) {
    const m = /^([0-9a-f]{64}) [ *]?(\S+)$/.exec(l.trim());
    if (m) sums.set(m[2], m[1]);
  }
  const rows = [];
  const shown = [];
  for (const f of FILES) {
    const bytes = readFileSync(resolve(SRC, f));
    const sha = createHash('sha256').update(bytes).digest('hex');
    if (sums.get(f) !== sha) throw new Error(f + ' does not match SHA256SUMS.txt');
    shown.push({ file: f, sha, rows: 0 });
    const part = parseTsv(bytes.toString('utf8'));
    shown[shown.length - 1].rows = part.length;
    rows.push(...part);
  }
  const source = readFileSync(resolve(SRC, 'SOURCE.txt'), 'utf8');
  const commit = /^Commit:\s*([0-9a-f]{40})/m.exec(source);
  if (!commit) throw new Error('SOURCE.txt has no commit');

  const { positions, collisions } = buildPositions(rows);
  const json = JSON.stringify({ version: OPENINGS_VERSION, positions });
  writeFileSync(resolve(ROOT, 'site', 'data', 'openings.json'), json + '\n');

  const note = [
    '# Opening list: source note',
    '',
    'Built by `scripts/build-openings.mjs` from public opening files. Nothing else is copied.',
    '',
    '- Source repository: https://github.com/lichess-org/chess-openings',
    '- License: CC0-1.0 (public domain dedication). No permission is needed to copy, change or use it; the source is named here anyway.',
    '- Source commit: ' + commit[1],
    '- Files copied, with the SHA-256 of each:',
    ...shown.map((s) => `  - ${s.file}: ${s.sha} (${s.rows} rows)`),
    '',
    `Result: ${rows.length} rows gave ${Object.keys(positions).length} positions (${collisions} rows reached a position another row also reaches; the row with more moves keeps the name).`,
    '',
    'Each key is made with chess.js from the row\'s moves by `positionKey()` in `site/js/core/openings.js`, the function the app uses. The files\' own position column is not read.',
    '',
  ].join('\n');
  writeFileSync(resolve(ROOT, 'site', 'data', 'openings.SOURCE.md'), note);
  console.log(`openings.json: ${Object.keys(positions).length} positions from ${rows.length} rows, ${json.length} bytes`);
  if (process.argv.includes('--lines')) await recordLines();
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main().then(() => process.exit(0), (e) => { console.error(e.message); process.exit(1); });
