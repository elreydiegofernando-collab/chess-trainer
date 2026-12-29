// Picks the puzzles for each lesson on the road from site/data/puzzles.txt into site/js/roadset.js.
//   node scripts/pick-road.mjs         keeps every lesson that already has its puzzles, and fills the new ones
//   node scripts/pick-road.mjs --all   picks them all again
import { readFileSync, writeFileSync } from 'node:fs';
import { BANDS } from '../site/js/road.js';
import { SKILL_BANDS } from '../site/js/skills.js';
import { load, play } from '../site/js/lessons.js';
import { parse, mainPattern } from '../site/js/patterns.js';
import { SET } from '../site/js/roadset.js';
import { ANY } from '../site/js/anyset.js';
const all = readFileSync(new URL('../site/data/puzzles.txt', import.meta.url), 'utf8').trim().split('\n');
const list = all.map((line) => ({ line, p: parse(line) })), used = new Set(), out = {}; let short = 0;
const kept = process.argv.includes('--all') ? {} : SET; for (const x of Object.values(kept).flat()) used.add(parse(x).id);
for (const x of ANY.flat()) if (x.yes) used.add(parse(x.yes).id);
// He is at least a piece behind when the chance comes.
const WORTH = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }, down = (p) => { const c = load(p.fen); play(c, p.moves[0]); const me = c.turn(); return c.board().flat().filter(Boolean).reduce((n, x) => n + (x.color === me ? 1 : -1) * WORTH[x.type], 0) <= -3; };
// The answer turns a pawn into something that is not a queen.
const small = (p) => /[nrb]$/.test(p.moves.find((m, i) => i % 2 && m.length === 5) || '');
for (const b of [...BANDS, ...SKILL_BANDS]) for (const l of b.lessons) {
  if (!l.key || !l.n) continue; if (kept[l.id]) { out[l.id] = kept[l.id]; continue; } const long = b.to <= 1200 ? 6 : b.to <= 1800 ? 8 : 12;
  if (l.mix) { // a checkup: one puzzle for each pattern on its list, a little harder each time
    out[l.id] = l.mix.map((key, i) => { const want = l.lo + ((l.hi - l.lo) * i) / (l.n - 1), pool = list.filter(({ p }) => !used.has(p.id) && p.r >= l.lo && p.r <= l.hi && mainPattern(p) === key && p.moves.length <= long && (!l.behind || down(p))); const x = pool.reduce((a, c) => (!a || Math.abs(c.p.r - want) < Math.abs(a.p.r - want) ? c : a), null); if (!x) { short += 1; console.log(`${l.id}: no ${key}`); return null; } used.add(x.p.id); return x.line; }).filter(Boolean); continue;
  }
  const mate = (p) => p.tags.some((t) => /mate/i.test(t)); // a free piece should win a piece, not end the game
  const ok = list.filter(({ p }) => (!l.under || small(p)) && !(l.key === 'hangingPiece' && mate(p)) && p.r >= l.lo && p.r <= l.hi && p.tags.includes(l.key) && !used.has(p.id) && p.moves.length <= (l.key === 'hangingPiece' ? 4 : long));
  // The lesson's own pattern should be the point of the puzzle, so those come first.
  const own = ok.filter(({ p }) => mainPattern(p) === l.key), from = own.length >= l.n ? own : [...own, ...ok.filter((x) => !own.includes(x))];
  const got = []; for (let i = 0; i < l.n && from.length; i += 1) { const want = l.lo + ((l.hi - l.lo) * i) / Math.max(1, l.n - 1), pool = from.filter((x) => !got.includes(x)).slice(0, own.length >= l.n ? undefined : Math.max(l.n, own.length)); if (!pool.length) break; got.push(pool.reduce((a, c) => (Math.abs(c.p.r - want) < Math.abs(a.p.r - want) ? c : a))); }
  got.sort((a, c) => a.p.r - c.p.r); got.forEach((x) => used.add(x.p.id)); out[l.id] = got.map((x) => x.line);
  if (got.length < l.n) { short += 1; console.log(`${l.id}: only ${got.length} of ${l.n}`); }
}
writeFileSync(new URL('../site/js/roadset.js', import.meta.url), `// Picked by scripts/pick-road.mjs. Do not edit by hand.\nexport const SET = ${JSON.stringify(out, null, 1)};\n`);
console.log(`${Object.keys(out).length} lessons with puzzles, ${used.size} puzzles, ${short} short`);
