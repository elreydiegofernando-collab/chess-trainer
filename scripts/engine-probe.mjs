// Measures the engine on this PC and writes ENGINE-PROBE.md in the repo root.
// Numbers and the engine's own option lines only: no machine name, user name,
// file path or serial (a CPU model string is fine). Same engine build and the
// same engine.js as the app, through scripts/node-engine.mjs.
//
//   node scripts/engine-probe.mjs
import { writeFileSync } from 'node:fs';
import os from 'node:os';
import { createEngine } from '../site/js/engine.js';
import { nodeTransport } from './node-engine.mjs';

// The same 10 positions as tools/probe/probe.js (keep the two lists equal).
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
const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];

const instances = [];
const eng = createEngine(nodeTransport((i) => instances.push(i)), true);
await eng.ready();
const elo = eng.options().UCI_Elo;

const rates = [];
const rateRows = [];
for (let i = 0; i < POSITIONS.length; i++) {
  const t0 = performance.now();
  const r = await eng.search(POSITIONS[i], { nodes: NODES, kind: 'grade', capMs: 60000 });
  const ms = performance.now() - t0;
  const nps = Math.round(NODES / (ms / 1000));
  if (!r.capped) rates.push(nps);
  rateRows.push(`| ${i + 1} | ${r.capped ? 'CAPPED (not counted)' : nps} | ${Math.round(ms)} |`);
}

const depthRows = [];
const depthSummary = [];
for (const d of DEPTHS) {
  const times = [];
  const finished = [];
  for (let i = 0; i < POSITIONS.length; i++) {
    const t0 = performance.now();
    const r = await eng.search(POSITIONS[i], { depth: d, kind: 'grade', capMs: 60000 });
    const ms = Math.round(performance.now() - t0);
    if (!r.capped) finished.push(ms);
    times.push(r.capped ? ms + ' CAPPED' : ms);
  }
  depthRows.push(`| ${d} | ${times.join(' | ')} |`);
  depthSummary.push(`| ${d} | ${finished.length ? median(finished) : 'none'} | ${finished.length ? Math.max(...finished) : 'none'} |`);
}

const cpus = os.cpus();
const d = new Date();
const md = [
  '# Engine probe (PC)',
  '',
  `Written by scripts/engine-probe.mjs on ${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}. Numbers and the engine's own option lines only.`,
  '',
  `- Engine: Stockfish 18 lite single build (the npm package build, same as site/vendor/stockfish/)`,
  `- CPU: ${cpus.length ? cpus[0].model.trim() : 'unknown'}, ${cpus.length} logical cores (the engine uses 1 thread)`,
  `- Node: ${process.version}`,
  `- Hash cleared before every search; MultiPV 1; full strength`,
  '',
  '## UCI_Elo range (from the engine\'s own option line)',
  '',
  `- UCI_Elo min ${elo ? elo.min : 'unknown'}, max ${elo ? elo.max : 'unknown'}`,
  '',
  `## Nodes per second (${NODES} nodes per position)`,
  '',
  `Median: ${median(rates)} nodes per second. Slowest: ${Math.min(...rates)}. Fastest: ${Math.max(...rates)}.`,
  '',
  '| Position | Nodes per second | Milliseconds |',
  '|---|---|---|',
  ...rateRows,
  '',
  '## Time to reach a fixed depth (milliseconds)',
  '',
  '| Depth | Median | Slowest |',
  '|---|---|---|',
  ...depthSummary,
  '',
  '| Depth | ' + POSITIONS.map((_, i) => 'P' + (i + 1)).join(' | ') + ' |',
  '|---|' + POSITIONS.map(() => '---').join('|') + '|',
  ...depthRows,
  '',
  '## Option lines the engine printed for the `uci` command',
  '',
  '```',
  ...eng.optionLines(),
  '```',
  '',
].join('\n');

writeFileSync(new URL('../ENGINE-PROBE.md', import.meta.url), md);
console.log('Wrote ENGINE-PROBE.md');
console.log(`median ${median(rates)} nps; depth medians: ` + depthSummary.map((r) => r.split('|')[1].trim() + '=' + r.split('|')[2].trim() + ' ms').join(', '));

eng.kill('done');
for (const i of instances) { try { i.sendCommand('quit'); } catch (_) {} }
process.exit(0);
