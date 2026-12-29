// Checks the guided games: ratings, threats, and that a higher level really plays better.
//   node scripts/test-guided.mjs                          numbers and words (seconds)
//   node scripts/test-guided.mjs --match 600,1000 8       plays 8 games between two levels
import { Chess } from '../site/vendor/chess.js';
import { careless, spread, pickMove, playedLike, newRating, expected, hisTurn, threat, chance, TAG_PATTERN, ENGINE_FROM } from '../site/js/guided.js';
import { TAG_INFO } from '../site/js/why.js';
import { PATTERNS } from '../site/js/patterns.js';
import { RIVALS, byId, bookMove, liking, lineup } from '../site/js/rivals.js';
const bad = []; let n = 0; const must = (ok, what) => { n += 1; if (!ok) bad.push(what); };
const at = process.argv.indexOf('--match');
if (at < 0) {
  for (let r = 300; r < 1400; r += 100) { must(careless(r) > careless(r + 100), `careless ${r}`); must(spread(r) > spread(r + 100), `spread ${r}`); }
  must(playedLike([10, 20]) === null, 'too short'); const a = playedLike(Array(20).fill(20)), b = playedLike(Array(20).fill(110)), c = playedLike(Array(20).fill(250)); must(a.rating > 2200 && b.rating > 800 && b.rating < 1200 && c.rating < 400 && a.rating % 50 === 0, `played like ${a.rating} ${b.rating} ${c.rating}`);
  must(newRating(900, 900, 1) > 900 && newRating(900, 900, 0) < 900 && newRating(900, 900, 0.5) === 900, 'rating moves the right way'); must(newRating(900, 900, 1, { helped: true }) - 900 < newRating(900, 900, 1) - 900, 'taking moves back counts half'); must(newRating(300, 300, 0) === 300, 'floor'); must(Math.abs(expected(900, 900) - 0.5) < 1e-9, 'even');
  const f = 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', h = hisTurn(f), t = threat(h, { score: { mate: 1 }, pv: ['h5f7'] }, { cp: -20 }); must(/checkmate/.test(t.text) && t.to === 'f7', `threat ${t?.text}`);
  const t2 = threat(hisTurn('6k1/5ppp/8/3r4/8/8/3N1PPP/6K1 w - - 0 1'), { score: { cp: 700 }, pv: ['d5d2'] }, { cp: -200 }); must(/take your knight on d2/.test(t2.text), t2.text); must(threat(h, { score: { cp: 30 }, pv: ['h5e5'] }, { cp: 0 }) === null, 'small things are not threats'); must(hisTurn('4k3/8/8/8/8/8/4r3/4K3 w - - 0 1') === null, 'in check there is no free move');
  const g = chance('6k1/5ppp/8/8/8/1b6/5PPP/2R3K1 w - - 0 1', [{ score: { mate: 1 }, pv: ['c1c8'] }, { score: { cp: 100 }, pv: ['g1f1'] }]); must(/a check, with your rook/.test(g.text), g.text); must(chance('6k1/5ppp/8/8/8/1b6/5PPP/2R3K1 w - - 0 1', [{ score: { cp: 120 }, pv: ['c1c8'] }, { score: { cp: 100 }, pv: ['g1f1'] }]) === null, 'no strong move');
  for (const [k, v] of Object.entries(TAG_PATTERN)) must(TAG_INFO[k] && PATTERNS[v], `tag ${k}`);
  // The players to beat: three a level, in order, and a whole opening each against anything.
  must(RIVALS.length === 18 && new Set(RIVALS.map((x) => x.id)).size === 18, 'eighteen players');
  for (const r of RIVALS) {
    must(byId(r.id) === r && /^[wb]$/.test(r.plays) && r.book.length >= 3, r.id); const l = lineup(r); must(l.length === 3 && l.includes(r) && new Set(l.map((x) => x.like)).size === 3, `${r.id}: three kinds`);
    for (let g = 0; g < 25; g += 1) { const c = new Chess(); let ok = true, book = 0; for (let i = 0; i < 26 && ok && !c.isGameOver(); i += 1) { const all = c.moves({ verbose: true }); let m = all[Math.floor(Math.random() * all.length)]; if (c.turn() === r.plays) { const u = bookMove(r, c); if (u) { book += 1; m = all.find((x) => x.from + x.to === u.slice(0, 4)); ok = !!m; } } if (m) { const v = liking(r.like, m, c); must(Number.isFinite(v) && v > 0, `${r.id} liking`); c.move(m); } } must(ok, `${r.id}: book move not legal`); must(book > 0, `${r.id}: never in his opening`); }
  }
  const start = new Chess().fen(), lines = [{ score: { cp: 30 }, pv: ['e2e4'] }, { score: { cp: 25 }, pv: ['d2d4'] }]; for (let i = 0; i < 300; i += 1) { const c = new Chess(); let ok = true; try { const u = pickMove(start, lines, 500); c.move({ from: u.slice(0, 2), to: u.slice(2, 4) }); } catch { ok = false; } must(ok, 'every move is legal'); }
  console.log(`${n} guided checks`); if (bad.length) { console.log(bad.join('\n')); process.exit(1); } console.log('all good'); process.exit(0);
}
// Two levels against each other, colors swapped every game. Levels from ENGINE_FROM up use Stockfish's own limit, as in the app.
const [lo, hi] = process.argv[at + 1].split(',').map(Number), games = Number(process.argv[at + 2]) || 6, { startEngine } = await import('./node-engine.mjs'), E = await startEngine(), val = (s) => (s.mate != null ? Math.sign(s.mate) * 10000 : s.cp); let score = 0; const lost = { [lo]: [0, 0], [hi]: [0, 0] };
for (let g = 0; g < games; g += 1) {
  const c = new Chess(), who = (t) => ((t === 'w') === (g % 2 === 0) ? hi : lo); let res = null, before = null;
  for (let ply = 0; ply < 160 && res === null; ply += 1) {
    const r = who(c.turn()), lines = await E.analyze(c.fen(), { depth: 8, multipv: 5 }), v = val(lines[0].score); if (before) { const [x, y] = before; lost[y][0] += Math.max(0, Math.min(500, x + v)); lost[y][1] += 1; } if (Math.abs(v) > 1200) { res = v > 0 ? r : who(c.turn() === 'w' ? 'b' : 'w'); break; }
    const u = r >= ENGINE_FROM ? await E.play(c.fen(), r) : pickMove(c.fen(), lines, r); c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); before = [v, r]; if (c.isCheckmate()) res = r; else if (c.isDraw()) res = 0;
  } score += res === hi ? 1 : res === lo ? 0 : 0.5;
}
console.log(`${hi} against ${lo}: ${score} of ${games}. Points given up a move: ${lo} ${Math.round(lost[lo][0] / lost[lo][1])}, ${hi} ${Math.round(lost[hi][0] / lost[hi][1])}`); process.exit(0);
