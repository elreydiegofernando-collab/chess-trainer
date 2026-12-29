// The big mistakes from his own games, kept so he can play each position again until he gets it right.
// Plain functions on plain lists, so they can be tested without a page.
import { newItem, grade, isDue } from './srs.js';
import { TAG_PATTERN } from './guided.js';
import { Chess } from '../vendor/chess.js';

export const sentences = (t) => t.replace(/([.!?])\s+/g, '$1\n').split('\n').filter(Boolean);
const WORTH = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
// Follow a line and say how much material it wins or loses for the side to move, once the captures are over.
function swing(fen, line) {
  const c = new Chess(fen), me = c.turn(); let n = 0, calm = 0, seen = 0; for (const u of (line || []).slice(0, 12)) { let m; try { m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined }); } catch { break; } if (!m) break; seen += 1; n += (m.color === me ? 1 : -1) * ((m.captured ? WORTH[m.captured] : 0) + (m.promotion ? WORTH[m.promotion] - 1 : 0)); if (!m.captured && !c.isCheck() && seen > 1) calm = n; }
  return calm;
}
const AMOUNT = (n) => (n === 1 ? 'a pawn' : n === 2 ? 'two pawns' : n === 3 ? 'a piece' : n < 5 ? 'more than a piece' : n < 9 ? 'a rook or more' : 'a queen or more');
// What the move did, from the moves that follow it, for when there is no one-word name for the mistake.
export function cause(fen, exp) {
  const played = exp.lines?.played || [], c = new Chess(fen); let his = ''; try { c.move({ from: exp.uci.slice(0, 2), to: exp.uci.slice(2, 4), promotion: exp.uci[4] || undefined }); const r = played[1]; if (r) his = c.move({ from: r.slice(0, 2), to: r.slice(2, 4), promotion: r[4] || undefined }).san; } catch { /* no reply to show */ }
  const down = -swing(fen, played), up = swing(fen, exp.lines?.better); if (down >= 1) return { solid: true, kind: 'lost', text: `${his ? `He answers ${his}, and a few moves later` : 'A few moves later'} you are down ${AMOUNT(down)}.` };
  if (up >= 1 && up + down >= 1) return { solid: true, kind: 'missed', text: `You could win ${AMOUNT(up)} here. This move lets the chance go.` };
  return { solid: false, kind: '', text: `Nothing falls right away, but ${his ? `after ${his} ` : ''}his pieces get the better squares and you are the one defending.` };
}
// The reason in words that do not give away the better move: he is about to look for it.
export function hush(b) { const best = (b.bestSan || '').replace(/[+#]/g, ''), ok = sentences(`${b.head} ${b.why}`).map((x) => x.trim()).filter((x) => x && !(best && x.includes(best)) && !/engine|instead of [+-]?[\d#]/i.test(x)); const said = ok.join(' '); if (/material\.$/.test(said) && ok.length === 1 && /down|win/.test(b.cause || '')) return `${said} ${b.cause}`; return said || b.cause || 'It let him get a much better position.'; }
const MAX = 80, DONE = 4; // right four times, further and further apart, and it leaves the list
export const isBlunder = (exp) => !!exp && (exp.grade === 'mistake' || exp.grade === 'blunder') && !!exp.better?.uci;
// One mistake, with what is needed to show it again: where, what he played, what came back, what was better, and why.
export function make({ exp, fen, game, foe, at }) {
  return { id: `${game}.${fen.split(' ').slice(0, 2).join(' ')}`, g: game, fen, foe: foe || '', san: exp.san, u: exp.uci, reply: exp.lines?.played?.[1] || '', best: exp.better.uci, bestSan: exp.better.san, head: exp.headline || '', why: (exp.why || [])[0] || '', more: exp.better.why || '', tag: exp.tag || '', cause: cause(fen, exp).text, size: Math.min(1000, Math.round(exp.loss || 0)), it: newItem(at) };
}
export function add(list, b) { const old = list.findIndex((x) => x.fen === b.fen); if (old >= 0) { list[old] = { ...b, it: { ...list[old].it, box: 0, due: b.it.due } }; return list; } list.push(b); while (list.length > MAX) list.shift(); return list; }
// Positions he saved by hand from a game review, before this list existed.
export function fromSaved(puzzles, now) {
  return (puzzles || []).filter((p) => p.theme === 'From your game' && p.fen && p.solution).map((p) => { const san = /you played (\S+?)[?!]*\. /.exec(p.idea || '')?.[1] || '', text = (p.idea || '').replace(/^From your game: you played \S+ /, ''); return { id: p.id, g: 'saved', fen: p.fen, foe: '', san, u: '', reply: '', best: p.solution, bestSan: '', head: text, why: '', more: '', tag: '', it: newItem(now) }; });
}
// The biggest mistakes first, and the newest of those that are the same size. Games named in `front` go before the rest.
export const due = (list, now, front = []) => (list || []).filter((b) => isDue(b.it, now)).reverse().sort((a, b) => front.includes(b.g) - front.includes(a.g) || (b.size || 0) - (a.size || 0));
export function result(list, id, right, now) { const b = list.find((x) => x.id === id); if (!b) return list; grade(b.it, right, now); return right && b.it.box >= DONE ? list.filter((x) => x !== b) : list; }
// The kinds of puzzle to follow with: what went wrong in the last game first, then what goes wrong most.
export function kinds(mistakes) {
  const all = (mistakes || []).slice(-60).filter((m) => TAG_PATTERN[m.t]), last = all.length ? all[all.length - 1].g : null, n = {}; for (const m of all) n[TAG_PATTERN[m.t]] = (n[TAG_PATTERN[m.t]] || 0) + (m.g === last ? 10 : 1);
  return Object.keys(n).sort((a, b) => n[b] - n[a]).slice(0, 4);
}
