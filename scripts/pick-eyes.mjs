// Picks the boards for "See the board" from site/data/puzzles.txt into site/js/eyeset.js. They get busier from the first to the last.
//   node scripts/pick-eyes.mjs         keeps the lessons that already have their boards, and fills the new ones
//   node scripts/pick-eyes.mjs --all   picks them all again
import { readFileSync, writeFileSync } from 'node:fs';
import { look, TOPIC_KEYS, MORE_KEYS } from '../site/js/eyes.js';
import { EYES } from '../site/js/eyeset.js';
import { parse } from '../site/js/patterns.js';
import { SET } from '../site/js/roadset.js';
import { ANY } from '../site/js/anyset.js';
import { load, play } from '../site/js/lessons.js';
const taken = new Set([...Object.values(SET).flat(), ...ANY.flat().map((x) => x.yes).filter(Boolean)].map((x) => parse(x).id)), N = 9, out = {}, kept = process.argv.includes('--all') ? {} : EYES, shown = new Set(Object.values(kept).flat());
const all = readFileSync(new URL('../site/data/puzzles.txt', import.meta.url), 'utf8').trim().split('\n').map(parse).filter((p) => !taken.has(p.id))
  .map((p) => { const c = load(p.fen); play(c, p.moves[0]); return { fen: c.fen(), r: p.r, men: c.board().flat().filter(Boolean).length, rich: c.board().flat().filter((x) => x && !'pk'.includes(x.type)).length }; }).filter((x) => !shown.has(x.fen));
// v: easy boards. w: full boards from harder games. x: what he wants, and the pawns.
for (const [set, fits] of [['v', (x) => x.r < 1700 && x.men >= 9 && x.men <= 26 && x.rich >= 4], ['w', (x, key) => (/fork|mate/.test(key) ? x.men >= 18 && x.rich >= 6 : x.r >= 1200 && x.men >= 23 && x.rich >= 9)], ['x', (x, key) => (/lone|passed/.test(key) ? x.men >= 10 && x.men <= 24 : x.men >= 12 && x.men <= 28 && x.rich >= 5)]]) for (const key of set === 'x' ? MORE_KEYS : TOPIC_KEYS) {
  if (kept[set + key]?.length === N) { out[set + key] = kept[set + key]; continue; }
  const ok = all.filter((x) => !x.used && fits(x, key)).map((x) => ({ x, r: look(key, x.fen) })).filter(({ r }) => r).sort((a, b) => a.x.men - b.x.men), got = [];
  for (let i = 0; i < N; i += 1) { // spread over how full the board is, and over one, two or three answers
    const wide = ok.length < N * 6, from = Math.floor((ok.length * i) / N), pool = ok.slice(from, wide ? undefined : Math.floor((ok.length * (i + 1)) / N)).filter(({ x, r }) => !x.used && !got.some((g) => g.r.right.join() === r.right.join())), want = 1 + (i % 3), hit = pool.find(({ r }) => r.right.length === want) || pool[0];
    if (hit) { hit.x.used = true; got.push(hit); }
  }
  out[set + key] = got.map(({ x }) => x.fen); console.log((set + key).padEnd(9), `${ok.length} fit`, got.map(({ x, r }) => `${x.men}:${r.right.join('+')}`).join(' '));
}
writeFileSync(new URL('../site/js/eyeset.js', import.meta.url), `// Picked by scripts/pick-eyes.mjs. Do not edit by hand.\nexport const EYES = ${JSON.stringify(out, null, 1)};\n`);
