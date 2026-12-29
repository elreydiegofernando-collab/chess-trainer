// Picks the drill puzzles from the Lichess puzzle file (public domain, CC0).
//   node scripts/pick-puzzles.mjs <lichess_db_puzzle.csv.zst>
// Reads the whole file once and keeps a balanced set: every pattern, every rating step.
// Writes site/data/puzzles.txt, one puzzle a line: id|rating|patterns|position|moves
// The first move of a puzzle is the other side's mistake; the rest is the answer.
// The file is many small zstd frames, each with its size in front, so several workers read it at the same time.
import { openSync, readSync, fstatSync, createReadStream, writeFileSync, mkdirSync } from 'node:fs';
import { createZstdDecompress } from 'node:zlib';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { PATTERNS } from '../site/js/patterns.js';

const PER_CELL = 20, STEP = 200, LOW = 400, HIGH = 2600, WORKERS = 6;
const ids = Object.keys(PATTERNS), known = new Set(ids);
const hash = (s) => { let h = 7; for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h % 1000; };
const cells = new Map(); // pattern + rating step -> the best ones so far
function keep(p) { for (const t of p.tags) { const key = `${t}:${Math.floor(p.r / STEP)}`; let list = cells.get(key); if (!list) cells.set(key, (list = [])); if (list.length < PER_CELL || p.score > list[list.length - 1].score) { list.push(p); list.sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1)); if (list.length > PER_CELL) list.pop(); } } }
function look(line) {
  const [id, fen, moves, rating, dev, popularity, plays, themes] = line.split(','), r = Number(rating);
  if (!(r >= LOW && r < HIGH) || Number(dev) > 90 || Number(popularity) < 90 || Number(plays) < 400) return;
  const tags = themes.split(' ').filter((t) => known.has(t)); if (!tags.length || moves.split(' ').length > 12) return;
  keep({ score: Number(popularity) * 10 + Math.min(200, Math.log2(Number(plays)) * 12) + hash(id) / 10, id, fen, moves, r, tags });
}

if (isMainThread) {
  const file = process.argv[2], fd = openSync(file), size = fstatSync(fd).size, b = Buffer.alloc(12), frames = [];
  for (let at = 0; at < size;) { readSync(fd, b, 0, 12, at); if (b.readUInt32LE(0) !== 0x184D2A50 || b.readUInt32LE(4) !== 4) throw new Error(`no frame at ${at}`); const n = b.readUInt32LE(8); frames.push([at + 12, at + 12 + n - 1]); at += 12 + n; }
  let next = 0, read = 0; const edges = []; // a line can be cut in two between frames
  await Promise.all(Array.from({ length: WORKERS }, () => new Promise((done, fail) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { file } }); const give = () => (next < frames.length ? w.postMessage({ i: next, range: frames[next++] }) : w.postMessage(null));
    w.on('message', (m) => { if (m.edge) { edges[m.i] = m.edge; read += m.read; give(); } else for (const p of m.kept) keep(p); }); w.on('error', fail); w.on('exit', done); give();
  })));
  let text = ''; for (const [head, tail] of edges) { look(text + head); text = tail ?? text + head; } look(text);
  const out = new Map(); for (const list of cells.values()) for (const p of list) out.set(p.id, p);
  const all = [...out.values()].sort((a, c) => a.r - c.r || (a.id < c.id ? -1 : 1));
  mkdirSync(new URL('../site/data/', import.meta.url), { recursive: true });
  writeFileSync(new URL('../site/data/puzzles.txt', import.meta.url), all.map((p) => [p.id, p.r, p.tags.join(','), p.fen, p.moves].join('|')).join('\n') + '\n');
  console.log(`read ${read}, kept ${all.length}`);
  for (const t of ids) console.log(t.padEnd(20), Array.from({ length: (HIGH - LOW) / STEP }, (_, i) => String((cells.get(`${t}:${LOW / STEP + i}`) || []).length).padStart(3)).join(' '));
} else {
  parentPort.on('message', async (job) => {
    if (!job) { const kept = new Map(); for (const list of cells.values()) for (const p of list) kept.set(p.id, p); parentPort.postMessage({ kept: [...kept.values()] }); parentPort.close(); return; }
    let head = null, rest = '', read = 0; const dec = createZstdDecompress(); dec.setEncoding('latin1');
    createReadStream(workerData.file, { start: job.range[0], end: job.range[1] }).pipe(dec);
    for await (const chunk of dec) { const lines = (rest + chunk).split('\n'); rest = lines.pop(); for (const l of lines) { read += 1; if (head === null) head = l; else look(l); } }
    parentPort.postMessage({ i: job.i, edge: head === null ? [rest] : [head, rest], read });
  });
}
