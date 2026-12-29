// Picks the boards for "See it in your head" into site/js/aheadset.js. Takes a few seconds, no engine.
//   node scripts/pick-ahead.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { parse } from '../site/js/patterns.js';
import { load } from '../site/js/lessons.js';
import { ahead, onlyStep, willHit, takes } from '../site/js/ahead.js';
const lines = readFileSync(new URL('../site/data/puzzles.txt', import.meta.url), 'utf8').trim().split('\n'), all = lines.map((t) => ({ ...parse(t), t }));
const mix = (t) => { let h = 5; for (const c of t) h = (h * 33 + c.charCodeAt(0)) >>> 0; return h; }, men = (c) => c.board().flat().filter(Boolean), used = new Set(), out = {};
const go = (c, u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined });
// n boards spread from easy to hard, both colors, never the same position twice.
const spread = (list, n) => { list.sort((a, b) => a.r - b.r); const got = []; for (let i = 0; i < n; i += 1) { const cut = list.slice(Math.floor((i * list.length) / n), Math.floor(((i + 1) * list.length) / n)).filter((x) => !used.has(x.id)).sort((a, b) => mix(a.id) - mix(b.id)); const x = cut.find((y) => y.side === (i % 2 ? 'b' : 'w')) || cut[0]; if (!x) throw new Error(`too few, ${list.length}`); used.add(x.id); got.push(x); } return got; };
const full = (p, lo, hi) => p.r >= lo && p.r <= hi && men(load(p.fen)).length >= 14;
const trick = (key, deep, lo, hi, fits) => { out[key] = spread(all.filter((p) => full(p, lo, hi)).map((p) => ({ p, a: ahead(p, deep) })).filter(({ a }) => a && a.piece !== 'k' && a.piece !== 'p' && fits(a)).map(({ p, a }) => ({ id: p.id, r: p.r, side: a.fen.split(' ')[1], save: p.t })), 9).map((x) => x.save); };
trick('win', 2, 500, 1000, (a) => !a.mate && a.took && a.took !== 'p'); trick('mate', 2, 550, 1150, (a) => a.mate);
trick('win2', 2, 1050, 1450, (a) => !a.mate && a.took && a.took !== 'p'); trick('three', 3, 700, 1350, (a) => a.mate || (a.took && a.took !== 'p')); trick('three2', 3, 1400, 1900, (a) => a.mate || (a.took && a.took !== 'p'));
const king = [], hits = [], count = [];
for (const p of all) {
  if (!full(p, 500, 1500)) continue; const c = load(p.fen);
  for (const [i, u] of p.moves.entries()) { if (i % 2) { const r = onlyStep(c.fen(), u); if (r && p.r < 1300) king.push({ id: p.id, r: p.r, side: c.turn(), save: [c.fen(), u] }); } go(c, u); }
  const f = load(p.fen); go(f, p.moves[0]); const fen = f.fen(), me = f.turn();
  if (!f.isCheck()) { const t = fen.split(' '); t[1] = me === 'w' ? 'b' : 'w'; t[3] = '-'; const x = load(t.join(' ')); if (!x.isCheck()) for (const m of x.moves({ verbose: true })) { if (!'nbrq'.includes(m.piece) || x.attackers(m.to, me).length) continue; const r = willHit(fen, m.from + m.to); if (r && r.right.length === 2 + (mix(p.id) % 2)) hits.push({ id: p.id, r: p.r + (m.piece === 'n' ? 0 : 200), side: me, save: [fen, m.from + m.to] }); } }
  for (const sq of new Set(f.moves({ verbose: true }).filter((m) => m.captured).map((m) => m.to))) { const r = takes(fen, sq); if (r && r.line.length >= 3 && r.line.length <= 6 && r.give.length + r.get.length <= 5) count.push({ id: p.id, r: r.line.length * 100, side: me, v: Math.sign(r.v), save: [fen, sq] }); }
}
out.king = spread(king, 9).map((x) => x.save); out.hits = spread(hits, 9).map((x) => x.save);
const by = (v, n) => spread(count.filter((x) => x.v === v), n), [A, B, C] = [by(1, 4), by(-1, 4), by(0, 1)]; out.count = [A[0], B[0], C[0], A[1], B[1], B[2], A[2], B[3], A[3]].map((x) => x.save);
console.log(Object.entries(out).map(([k, v]) => `${k} ${v.length}`).join(', '), `from ${king.length} kings, ${hits.length} hits, ${count.length} counts`);
writeFileSync(new URL('../site/js/aheadset.js', import.meta.url), `// Picked by scripts/pick-ahead.mjs. Do not edit by hand. Puzzles from the Lichess database (public domain).\nexport const AHEAD = ${JSON.stringify(out, null, 1)};\n`);
