// Picks quiet moments for "Is anything here?" and for the daily checkup into site/js/quietset.js.
//   node scripts/pick-quiet.mjs [how many]     about 10 minutes, with Stockfish
// Every puzzle starts one move before somebody went wrong. Often nothing was going on yet, and those are the boards we want.
import { readFileSync, writeFileSync } from 'node:fs';
import { parse } from '../site/js/patterns.js';
import { load, play } from '../site/js/lessons.js';
import { startEngine } from './node-engine.mjs';
const N = Number(process.argv[2] || 80), E = await startEngine(), got = [], val = (s) => (s.mate != null ? (s.mate > 0 ? 10000 : -10000) : s.cp);
const all = readFileSync(new URL('../site/data/puzzles.txt', import.meta.url), 'utf8').trim().split('\n').map(parse).filter((p) => { const c = load(p.fen), men = c.board().flat().filter(Boolean), no = Number(p.fen.split(' ')[5]); return !c.isCheck() && men.length >= 20 && men.filter((x) => !'pk'.includes(x.type)).length >= 8 && no >= 8 && no <= 26; });
// The same order every time, but not the order of the file.
const mix = (t) => { let h = 7; for (const c of t) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }; all.sort((a, b) => mix(a.id) - mix(b.id));
for (const p of all) {
  if (got.length >= N) break;
  // A quick look first throws out most boards.
  const q = await E.analyze(p.fen, { depth: 8, multipv: 4 }); if (q.length < 4 || Math.abs(val(q[0].score)) > 150 || val(q[0].score) - val(q[3].score) > 80) continue;
  const r = await E.analyze(p.fen, { depth: 14, multipv: 4 }); if (r.length < 4) continue;
  const v = r.map((x) => val(x.score)), m = load(p.fen); const first = play(m, r[0].pv[0]);
  // Level enough, several moves about as good, and the best one takes nothing and checks nobody.
  if (Math.abs(v[0]) > 110 || v[0] - v[2] > 30 || v[0] - v[3] > 45 || first.captured || first.promotion || m.isCheck()) continue;
  if (r.slice(0, 3).some((x) => { const c = load(p.fen), y = play(c, x.pv[0]); return y.captured && y.captured !== 'p'; })) continue;
  got.push({ fen: p.fen, r: p.r }); if (got.length % 10 === 0) console.log(got.length);
}
got.sort((a, b) => a.r - b.r);
writeFileSync(new URL('../site/js/quietset.js', import.meta.url), `// Picked by scripts/pick-quiet.mjs. Do not edit by hand. Quiet moments from real games: nothing wins by force (Stockfish).\nexport const QUIET = ${JSON.stringify(got.map((x) => x.fen), null, 1)};\n`);
console.log(`${got.length} quiet boards from ${all.length}`); E.quit(); process.exit(0);
