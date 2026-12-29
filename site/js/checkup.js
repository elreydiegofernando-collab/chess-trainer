// Today's checkup: ten questions, the same ten all day, a new set tomorrow.
// Two boards to look at, three times "is there anything here?", and five puzzles of different kinds.
import { SEE } from './eyes.js';
import { QUIET } from './quietset.js';
import { PATTERNS, mainPattern } from './patterns.js';

export const SIZE = 10;
const BOARDS = SEE.flatMap((u) => u.lessons).flatMap((l) => [...l.steps, ...l.prove]).filter((s) => s.t === 'tap');
// The lesson a board to look at comes from.
export const lessonOf = (step) => { const l = SEE.flatMap((u) => u.lessons).find((x) => [...x.steps, ...x.prove].includes(step)); return l && { id: l.id, name: l.name }; };
// The same day gives the same numbers.
export function dice(text) { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return () => { h = (h + 0x6d2b79f5) >>> 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// The ten closest puzzles to this rating that fit, and one of them.
function close(list, want, roll, fits) { const pool = list.filter(fits).sort((a, b) => Math.abs(a.r - want) - Math.abs(b.r - want) || (a.id < b.id ? -1 : 1)).slice(0, 10); return pool[Math.floor(roll() * pool.length)]; }

// list: all puzzles. weak: the kinds he misses most. seen: puzzle ids from the last days.
export function make(day, { list, rating = 900, weak = [], seen = [] }) {
  const roll = dice(day), one = (a) => a[Math.floor(roll() * a.length)], used = new Set(seen.slice(-200)), kinds = new Set(), out = [];
  const puzzle = (want, fits = () => true) => { const p = close(list, want, roll, (x) => !used.has(x.id) && !kinds.has(mainPattern(x)) && fits(x)); if (p) { used.add(p.id); kinds.add(mainPattern(p)); } return p; };
  const first = one(BOARDS), second = one(BOARDS.filter((b) => b.see !== first.see)); out.push({ kind: 'look', step: first }, { kind: 'look', step: second });
  const some = roll() < 0.5 ? 1 : 2, any = []; let quiet = QUIET;
  for (let i = 0; i < 3; i += 1) { if (i < some) any.push({ kind: 'any', pz: puzzle(rating - 100 + i * 60) }); else { const fen = one(quiet); quiet = quiet.filter((f) => f !== fen); any.push({ kind: 'any', fen }); } }
  for (let i = any.length - 1; i > 0; i -= 1) { const j = Math.floor(roll() * (i + 1)); [any[i], any[j]] = [any[j], any[i]]; } out.push(...any);
  const mine = weak.filter((t) => PATTERNS[t]).slice(0, 2);
  for (let i = 0; i < 5; i += 1) { const want = rating - 150 + i * 75, t = mine[i]; out.push({ kind: 'puzzle', pz: (t && puzzle(want, (x) => mainPattern(x) === t)) || puzzle(want) }); }
  return out.filter((x) => x.kind === 'look' || x.fen || x.pz);
}

// What to keep after the last question. was: what was kept before. Days in a row count from yesterday.
export function result(was, { day, yesterday, right, of }) { const streak = was?.day === day ? was.streak : was?.day === yesterday ? was.streak + 1 : 1; return { day, right: was?.day === day ? Math.max(was.right, right) : right, of, streak, best: Math.max(was?.best || 0, right) }; }
