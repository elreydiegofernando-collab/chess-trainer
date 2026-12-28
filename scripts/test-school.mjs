// Checks every lesson: the positions are legal, the moves can be played, the answers are right, the words are plain.
// node scripts/test-school.mjs           rules and answers (seconds)
// node scripts/test-school.mjs --engine  also asks Stockfish about every "find the move" answer
import { readFileSync } from 'node:fs';
import { UNITS, ALL, load, play, again, uci, mates, rightMove, punish, kingReply } from '../site/js/lessons.js';
import { Chess } from '../site/vendor/chess.js';
const bad = []; let n = 0; const finds = [];
const full = (f) => (f.includes(' ') ? f : `${f} w - - 0 1`);
const kings = (f) => /K/.test(f.split(' ')[0]) && /k/.test(f.split(' ')[0]);
const must = (ok, where, what) => { n += 1; if (!ok) bad.push(`${where}: ${what}`); };
const legal = (c, sq) => c.moves({ square: sq, verbose: true });
// Can this piece walk to the stars while the other side waits? Shortest number of moves for one star at a time.
function walk(fen, from, to) { let front = [[load(fen), from]]; const seen = new Set([from]); for (let d = 1; d < 9; d += 1) { const next = []; for (const [c, sq] of front) for (const m of legal(c, sq)) { if (m.to === to) { const k = load(c.fen()); k.move(m); return [d, again(k)]; } if (seen.has(m.to) || m.captured) continue; seen.add(m.to); const k = load(c.fen()); k.move(m); next.push([again(k), m.to]); } front = next; } return null; }
for (const l of ALL) for (const [part, list] of [['steps', l.steps], ['prove', l.prove]]) list.forEach((s, i) => {
  const at = `${l.id} ${part} ${i + 1}`; let c;
  if (kings(s.fen)) { try { new Chess(full(s.fen)); must(true, at); } catch (e) { must(false, at, `position: ${e.message}`); return; } const f = full(s.fen).split(' '); f[1] = f[1] === 'w' ? 'b' : 'w'; f[3] = '-'; must(!load(f.join(' ')).isCheck(), at, 'the side that just moved is in check'); }
  c = load(s.fen); must(s.say && s.say.length <= 135, at, `line is ${s.say?.length} letters`); for (const k of ['ok', 'no']) if (k in s && s[k] !== undefined) must(typeof s[k] === 'string' && s[k].length > 2, at, `${k} text`);
  const seq = (moves) => { for (const [j, m] of moves.entries()) { let r = null; try { r = play(c, m); } catch { /* reported next */ } must(!!r, at, `cannot play ${m}`); if (!r) return false; if (moves[j + 1]) { const from = moves[j + 1].slice(0, 2), p = c.get(from); if (p && p.color !== c.turn()) c = again(c); } } return true; };
  if (s.t === 'show') seq(s.moves);
  else if (s.t === 'line') { seq(s.moves); must(s.moves.length % 2 === 1, at, 'a line ends on your move'); if (/heckmate/.test(s.ok)) must(c.isCheckmate(), at, 'says checkmate, is not'); }
  else if (s.t === 'reach') must(legal(c, s.from).length >= s.need, at, 'not enough squares');
  else if (s.t === 'stars') { let k = s.fen, from = s.from, sum = 0; for (const star of s.get) { const w = walk(k, from, star); must(!!w, at, `cannot reach ${star}`); if (!w) return; sum += w[0]; k = w[1].fen(); from = star; if (w[1].get(star)?.type === 'q' && c.get(s.from)?.type === 'p') from = star; } if (s.par) must(sum === s.par, at, `par ${s.par}, shortest in order ${sum}`); }
  else if (s.t === 'tap') { if (s.marks) must(s.right.every((r) => s.marks.includes(r)) || !s.marks.length, at, 'the answer has no star'); must(s.right.length > 0, at, 'no answer');
    if (/one move\? Tap/.test(s.say)) { const sq = Object.keys(Object.fromEntries(c.board().flat().filter((p) => p && p.color === 'w').map((p) => [p.square, 1])))[0], go = legal(c, sq).map((m) => m.to); must(s.marks.filter((m) => go.includes(m)).join() === s.right.join(), at, `reaches ${s.marks.filter((m) => go.includes(m))}`); }
    if (/safe/.test(s.say) && s.marks) { const piece = c.board().flat().find((p) => p && p.color === 'w' && ['n', 'r', 'q'].includes(p.type)) || c.board().flat().find((p) => p && p.color === 'w' && p.type === 'k'); for (const m of s.marks) { const k = load(s.fen); let done = true; try { k.move({ from: piece.square, to: m }); } catch { done = false; } const hit = !done || legal2(k, m); must(s.right.includes(m) ? !hit : hit, at, `${piece.type} to ${m}: ${hit ? 'can be taken or not legal' : 'is safe'}`); } } }
  else if (s.t === 'move') { const all = c.moves({ verbose: true }); if (s.best === 'mate') must(mates(c).length > 0, at, 'no checkmate here'); else if (s.best !== 'safe') for (const b of s.best) must(all.some((m) => uci(m).startsWith(b)), at, `${b} is not legal`); must(all.some((m) => rightMove(s, c, m)), at, 'nothing is accepted'); must(c.isCheck() || all.some((m) => !rightMove(s, c, m)), at, 'everything is accepted');
    if (/heckmate/.test(s.ok) && s.best !== 'mate') must(false, at, 'says checkmate'); if (/^Check\./.test(s.ok)) { for (const m of all) { const k = load(s.fen); k.move(m); if (rightMove(s, c, m)) must(k.isCheck(), at, `${uci(m)} is not check`); else must(!k.isCheck() || !/Give check/.test(s.say) || !s.say.includes('your ' + ({ r: 'rook', b: 'bishop', n: 'knight', q: 'queen' }[m.piece])), at, `${uci(m)} is also check`); } }
    if (s.side) must(c.turn() === s.side, at, 'side'); finds.push([at, s]); }
  else if (s.t === 'pick') { must(s.options[s.right] !== undefined, at, 'no answer'); if (s.after) seq(s.after); if (s.options.includes('Checkmate')) { const mate = c.isCheckmate(), stale = c.isStalemate(); must((s.options[s.right] === 'Checkmate') === mate, at, `is mate: ${mate}`); if (s.options[s.right] === 'Stalemate') must(stale, at, 'not stalemate'); if (s.options[s.right] === 'Just check') must(c.isCheck(), at, 'not check'); } if (/castle/.test(s.say)) must(c.moves({ verbose: true }).some((m) => m.isKingsideCastle?.() || m.flags.includes('k')) === (s.options[s.right] === 'Yes'), at, 'castling answer'); }
  else if (s.t === 'win') must(s.limit > 3, at, 'limit'); else must(false, at, `step type ${s.t}`);
});
function legal2(k, sq) { return k.moves({ verbose: true }).some((m) => m.to === sq && m.captured); }
const text = readFileSync(new URL('../site/js/lessons.js', import.meta.url), 'utf8') + readFileSync(new URL('../site/js/school.js', import.meta.url), 'utf8');
must(!/[\u2013\u2014]/.test(text), 'words', 'a long dash'); must(!/\b(colour|centre|defence|offence|practise|grey)\b/i.test(text), 'words', 'British spelling'); must(!/'x', 'x'/.test(text), 'words', 'a placeholder was left in');
must(new Set(ALL.map((l) => l.id)).size === ALL.length, 'ids', 'two lessons share an id');
if (process.argv.includes('--engine')) {
  const { startEngine } = await import('./node-engine.mjs'); const E = await startEngine();
  for (const [at, s] of finds) { const lines = await E.analyze(full(s.fen), { depth: 11, multipv: 12 }), val = (l) => (l.score.mate != null ? (l.score.mate > 0 ? 10000 - l.score.mate : -10000 - l.score.mate) : l.score.cp), c = load(s.fen), list = lines.map((l) => ({ u: (l.pv?.[0] || l.move), v: val(l) })).filter((x) => x.u); if (!list.length) { bad.push(`${at}: engine said nothing ${JSON.stringify(lines[0])}`); continue; }
    const top = list[0], ours = list.filter((x) => rightMove(s, c, c.moves({ verbose: true }).find((m) => uci(m) === x.u))), other = list.find((x) => !ours.includes(x)), worst = ours[ours.length - 1]; console.log(`${at.padEnd(20)} top ${top.u} ${top.v}  ours ${ours.map((x) => `${x.u} ${x.v}`).join(', ') || 'NONE'}  | next other ${other ? `${other.u} ${other.v}` : '-'}${!ours.length || top.v - ours[0].v > 60 ? '   <-- LOOK' : other && worst && worst.v < other.v - 60 ? '   (an accepted move is worse than one we refuse)' : ''}`); }
  // Play out every "win it" lesson: Stockfish for White, the lesson's own king for Black.
  for (const l of ALL) for (const s of [...l.steps, ...l.prove]) if (s.t === 'win') { const c = load(s.fen); let k = 0; while (!c.isGameOver() && k < s.limit) { const [b] = await E.analyze(c.fen(), { depth: 15 }); play(c, b.pv[0]); k += 1; if (c.isGameOver()) break; play(c, kingReply(c)); } console.log(`${l.id}: ${c.isCheckmate() ? 'mate' : 'NOT WON'} in ${k} of ${s.limit}`); must(c.isCheckmate() && k <= s.limit * 0.75, l.id, `needs ${k} of ${s.limit} moves`); }
  E.quit();
}
// A move we refuse must never be told a lie: the punishment is always a real move.
for (const [at, s] of finds) { const c = load(s.fen); for (const m of c.moves({ verbose: true })) if (!rightMove(s, c, m)) { const p = punish(c, m); if (p?.move) { const k = load(s.fen); k.move(m); must(!!play(k, p.move), at, 'punishment'); } } }
console.log(`${UNITS.length} units, ${ALL.length} lessons, ${n} checks`); if (bad.length) { console.log(bad.join('\n')); process.exit(1); } console.log('all good'); process.exit(0);
