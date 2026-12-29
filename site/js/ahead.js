// "See it in your head": the moves are told in words, nobody touches a piece, and you tap what comes next.
// Everything here is worked out from the rules, so the lessons, the drill and the tests share it.
import { load, NAME } from './lessons.js';

const WORTH = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 99 }, other = (c) => (c === 'w' ? 'b' : 'w');
const go = (c, u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined });
const from = (fen, list) => { const c = load(fen); for (const u of list) go(c, u); return c; };
const flip = (fen) => { const f = fen.split(' '); f[1] = other(f[1]); f[3] = '-'; return f.join(' '); };
const cap = (t) => t[0].toUpperCase() + t.slice(1);

// One move in words: "queen takes h7, check".
export function words(m, check) {
  if (m.flags.includes('k')) return `castles short${check ? ', check' : ''}`; if (m.flags.includes('q')) return `castles long${check ? ', check' : ''}`;
  return `${NAME[m.piece]} ${m.captured ? 'takes' : 'to'} ${m.to}${m.promotion ? `, a new ${NAME[m.promotion]}` : ''}${check ? ', check' : ''}`;
}
// "You: queen takes h7, check. He: king takes h7."
export function told(fen, list) { const c = load(fen); return list.map((u, i) => { const m = go(c, u); return `${i % 2 ? 'He' : 'You'}: ${words(m, c.isCheck())}.`; }).join(' '); }

// The position in front of him, and the last square of the trick. deep: how many of your moves, the last one included (2 or 3).
// Null when it would not be fair: the last square has to be one square only, and it cannot be a piece of yours on the board he sees.
export function ahead(pz, deep) {
  const all = pz.moves.slice(1), need = deep * 2 - 1; if (all.length < need) return null;
  const fen = from(pz.fen, pz.moves.slice(0, 1)).fen(), now = load(fen), say = all.slice(0, need - 1), last = all[need - 1], end = from(fen, say), at = last.slice(2, 4), was = now.get(at);
  if (last[4] || say.some((u) => u[4]) || (was && was.color === now.turn()) || at === say[say.length - 1].slice(2, 4)) return null;
  const mating = end.moves({ verbose: true }).filter((m) => { const x = load(end.fen()); x.move(m); return x.isCheckmate(); }), done = from(end.fen(), [last]), mate = done.isCheckmate();
  if (mate && new Set(mating.map((m) => m.to)).size !== 1) return null;
  if (!mate && mating.length) return null;
  const piece = end.get(last.slice(0, 2)).type, took = end.get(at);
  return { fen, told: say, right: [at], then: [...say, last], mate, piece, took: took?.type || null, say: `${told(fen, say)} ${mate ? 'Now tap the square where you mate.' : took ? 'Now tap what you win.' : 'Now tap your next square.'}` };
}

// A check with one legal answer, and that answer is a king step to an empty square.
export function onlyStep(fen, u) {
  const c = load(fen), m = go(c, u); if (!c.isCheck() || c.isCheckmate()) return null; const all = c.moves({ verbose: true }); if (all.length !== 1 || all[0].piece !== 'k' || all[0].captured) return null;
  return { fen, right: [all[0].to], then: [u, all[0].from + all[0].to], say: `You: ${words(m, true)}. Nothing has moved yet. Tap the only square his king can go to.` };
}

// He gets one free move. Which of your pieces (not pawns) does it hit that it does not hit now?
export function willHit(fen, u) {
  const me = load(fen).turn(), x = load(flip(fen)); if (load(fen).isCheck() || x.isCheck()) return null; const before = u.slice(0, 2), m = go(x, u); if (m.captured || m.promotion || x.isCheck()) return null;
  const mine = x.board().flat().filter((p) => p && p.color === me && p.type !== 'p'), hit = (c, p, sq) => c.attackers(p.square, other(me)).includes(sq);
  if (mine.some((p) => hit(load(fen), p, before))) return null; const right = mine.filter((p) => hit(x, p, m.to)).map((p) => p.square).sort();
  return right.length ? { right, then: [u], say: `Say he plays ${words(m, false)} next. Tap ${right.length > 1 ? `the ${['', '', 'two', 'three'][right.length]} pieces` : 'the piece'} of yours it would hit. Pawns do not count.` } : null;
}

// Only the takes on one square: the best line for both, and what you come out with. Either side may stop.
export function takes(fen, sq) {
  const best = (c) => { let top = { v: 0, line: [] }; for (const m of c.moves({ verbose: true }).filter((x) => x.to === sq && x.captured && (!x.promotion || x.promotion === 'q'))) { const x = load(c.fen()); x.move(m); const r = best(x), v = WORTH[m.captured] - r.v; if (v > top.v) top = { v, line: [m, ...r.line] }; } return top; };
  // You have to start, even when it costs you.
  const c = load(fen); let top = null; for (const m of c.moves({ verbose: true }).filter((x) => x.to === sq && x.captured && !x.promotion)) { const x = load(fen); x.move(m); const r = best(x), v = WORTH[m.captured] - r.v; if (!top || v > top.v || (v === top.v && WORTH[m.piece] < WORTH[top.line[0].piece])) top = { v, line: [m, ...r.line] }; }
  if (!top) return null; const sum = (k) => top.line.filter((_, i) => i % 2 === k).map((m) => m.captured), list = (a) => a.map((t) => `a ${NAME[t]}`).join(' and ');
  const get = sum(0), give = sum(1); return { v: top.v, line: top.line.map((m) => m.from + m.to + (m.promotion || '')), get, give, ok: `${cap(`you get ${list(get)}`)}${give.length ? `, and he gets ${list(give)}` : ', and he cannot take back'}.` };
}
