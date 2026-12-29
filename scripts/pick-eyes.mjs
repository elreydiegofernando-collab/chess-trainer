// Picks the boards for "See the board" from site/data/puzzles.txt into site/js/eyeset.js. They get busier from the first to the last.
import { readFileSync, writeFileSync } from 'node:fs';
import { look, TOPIC_KEYS } from '../site/js/eyes.js';
import { parse } from '../site/js/patterns.js';
import { SET } from '../site/js/roadset.js';
import { load, play } from '../site/js/lessons.js';
const taken = new Set(Object.values(SET).flat().map((x) => parse(x).id)), N = 9, out = {};
const list = readFileSync(new URL('../site/data/puzzles.txt', import.meta.url), 'utf8').trim().split('\n').map(parse).filter((p) => !taken.has(p.id) && p.r < 1700)
  .map((p) => { const c = load(p.fen); play(c, p.moves[0]); return { fen: c.fen(), men: c.board().flat().filter(Boolean).length, rich: c.board().flat().filter((x) => x && !'pk'.includes(x.type)).length }; });
for (const key of TOPIC_KEYS) {
  const ok = list.filter((x) => !x.used && x.men >= 9 && x.men <= 26 && x.rich >= 4).map((x) => ({ x, r: look(key, x.fen) })).filter(({ r }) => r).sort((a, b) => a.x.men - b.x.men), got = [];
  for (let i = 0; i < N; i += 1) { // spread over how full the board is, and over one, two or three answers
    const from = Math.floor((ok.length * i) / N), pool = ok.slice(from, Math.floor((ok.length * (i + 1)) / N)).filter(({ x, r }) => !x.used && !got.some((g) => g.r.right.join() === r.right.join())), want = 1 + (i % 3), hit = pool.find(({ r }) => r.right.length === want) || pool[0];
    if (hit) { hit.x.used = true; got.push(hit); }
  }
  out[key] = got.map(({ x }) => x.fen); console.log(key.padEnd(8), `${ok.length} fit`, got.map(({ x, r }) => `${x.men}:${r.right.join('+')}`).join(' '));
}
writeFileSync(new URL('../site/js/eyeset.js', import.meta.url), `// Picked by scripts/pick-eyes.mjs. Do not edit by hand.\nexport const EYES = ${JSON.stringify(out, null, 1)};\n`);
