// The big mistakes from his own games, kept so he can play each position again until he gets it right.
// Plain functions on plain lists, so they can be tested without a page.
import { newItem, grade, isDue } from './srs.js';
import { TAG_PATTERN } from './guided.js';

const MAX = 80, DONE = 4; // right four times, further and further apart, and it leaves the list
export const isBlunder = (exp) => !!exp && (exp.grade === 'mistake' || exp.grade === 'blunder') && !!exp.better?.uci;
// One mistake, with what is needed to show it again: where, what he played, what came back, what was better, and why.
export function make({ exp, fen, game, foe, at }) {
  return { id: `${game}.${fen.split(' ').slice(0, 2).join(' ')}`, g: game, fen, foe: foe || '', san: exp.san, u: exp.uci, reply: exp.lines?.played?.[1] || '', best: exp.better.uci, bestSan: exp.better.san, head: exp.headline || '', why: (exp.why || [])[0] || '', more: exp.better.why || '', tag: exp.tag || '', it: newItem(at) };
}
export function add(list, b) { const old = list.findIndex((x) => x.fen === b.fen); if (old >= 0) { list[old] = { ...b, it: { ...list[old].it, box: 0, due: b.it.due } }; return list; } list.push(b); while (list.length > MAX) list.shift(); return list; }
// Positions he saved by hand from a game review, before this list existed.
export function fromSaved(puzzles, now) {
  return (puzzles || []).filter((p) => p.theme === 'From your game' && p.fen && p.solution).map((p) => { const san = /you played (\S+?)[?!]*\. /.exec(p.idea || '')?.[1] || '', text = (p.idea || '').replace(/^From your game: you played \S+ /, ''); return { id: p.id, g: 'saved', fen: p.fen, foe: '', san, u: '', reply: '', best: p.solution, bestSan: '', head: text, why: '', more: '', tag: '', it: newItem(now) }; });
}
// Newest first: the game he just played is the one he remembers.
export const due = (list, now) => (list || []).filter((b) => isDue(b.it, now)).reverse();
export function result(list, id, right, now) { const b = list.find((x) => x.id === id); if (!b) return list; grade(b.it, right, now); return right && b.it.box >= DONE ? list.filter((x) => x !== b) : list; }
// The kinds of puzzle to follow with: what went wrong in the last game first, then what goes wrong most.
export function kinds(mistakes) {
  const all = (mistakes || []).slice(-60).filter((m) => TAG_PATTERN[m.t]), last = all.length ? all[all.length - 1].g : null, n = {}; for (const m of all) n[TAG_PATTERN[m.t]] = (n[TAG_PATTERN[m.t]] || 0) + (m.g === last ? 10 : 1);
  return Object.keys(n).sort((a, b) => n[b] - n[a]).slice(0, 4);
}
