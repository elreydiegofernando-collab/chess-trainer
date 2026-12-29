// Checks the road to 2400: every position, move, verdict and puzzle.
//   node scripts/test-road.mjs                      rules and answers (seconds)
//   node scripts/test-road.mjs --engine [part of n] also asks Stockfish about every verdict and plays out the endings
import { readFileSync } from 'node:fs';
import { ROAD, ROAD_ALL, LEVELS, levelOf } from '../site/js/road.js';
import { OPENINGS } from '../site/js/openlessons.js';
import { GAMES } from '../site/js/games.js';
import { SKILLS } from '../site/js/skills.js';
import { look } from '../site/js/eyes.js';
import { load, play, uci, ALL } from '../site/js/lessons.js';
import { PATTERNS, GROUPS, parse, because, mainPattern } from '../site/js/patterns.js';
import { RIVALS, liking, bookMove, lineup } from '../site/js/rivals.js';
import { Chess } from '../site/vendor/chess.js';
const bad = []; let n = 0; const must = (ok, at, what) => { n += 1; if (!ok) bad.push(`${at}: ${what}`); };
const solid = (fen, at) => { try { new Chess(fen); } catch (e) { must(false, at, `position: ${e.message}`); return false; } const f = fen.split(' '); f[1] = f[1] === 'w' ? 'b' : 'w'; f[3] = '-'; must(!load(f.join(' ')).isCheck(), at, 'the side that just moved is in check'); return true; };
const runs = (fen, moves, at) => { const c = load(fen); for (const m of moves) { try { play(c, m); } catch { must(false, at, `cannot play ${m}`); return null; } } n += 1; return c; };
const puzzle = (p, at) => { if (!solid(p.fen, at)) return; const c = runs(p.fen, p.moves, at); if (!c) return; must(p.moves.length % 2 === 0, at, 'ends on the wrong side'); must(p.tags.length && p.tags.every((t) => PATTERNS[t]), at, `tags ${p.tags}`); if (p.tags.some((t) => /^mateIn/.test(t))) must(c.isCheckmate(), at, 'should end in checkmate'); const w = because(p); must(w.first.length > 6 && w.first.length < 190 && !/undefined|NaN/.test(w.first + w.end), at, `why: ${w.first} ${w.end}`); };
const plans = [], games = []; const seen = new Set();
for (const b of [...ROAD, ...SKILLS, ...OPENINGS, ...GAMES]) for (const l of b.lessons) {
  must(l.steps.length >= 2, l.id, 'too few steps'); must(l.prove.length >= 2, l.id, 'too few to prove'); must(solid(l.fen, l.id), l.id, 'picture');
  for (const [part, list] of [['steps', l.steps], ['prove', l.prove]]) list.forEach((s, i) => {
    const at = `${l.id} ${part} ${i + 1}`;
    if (s.t === 'idea') { for (const k of ['look', 'why', 'care']) must(s[k] && s[k].length < 210, at, `${k}: ${s[k]?.length}`); return; }
    if (s.t === 'pz') { must(!seen.has(s.pz.id), at, 'puzzle used twice'); seen.add(s.pz.id); puzzle(s.pz, at); must(s.how === 'prove' || part === 'steps', at, 'how'); return; }
    must(s.say && s.say.length <= 135, at, `line is ${s.say?.length} letters`); if (!solid(s.fen, at)) return; must(load(s.fen).turn() === (s.side || 'w') || s.t === 'show' || s.t === 'pick', at, 'side');
    if (s.t === 'show' || s.t === 'line') { runs(s.fen, s.moves, at); if (s.t === 'line') { must(s.moves.length % 2 === 1, at, 'ends on your move'); const c = load(s.fen); for (const m of s.moves) { try { play(c, m); } catch { break; } } must(/heckmate/.test(s.ok) === c.isCheckmate(), at, 'checkmate or not'); if (s.says) { must(s.says.length === (s.moves.length + 1) / 2, at, `${s.says.length} reasons for ${(s.moves.length + 1) / 2} moves`); for (const t of s.says) must(t && t.length <= 135, at, `reason is ${t?.length} letters`); } } }
    else if (s.t === 'tap') { const c = load(s.fen), men = s.right.filter((q) => c.get(q)).length; must(s.right.length && (men === 0 || men === s.right.length), at, 'all pieces or all empty squares'); must(s.ok && s.no, at, 'words'); if (s.see) must(look(s.see, s.fen)?.right.join() === s.right.join(), at, 'the squares to tap'); }
    else if (s.t === 'plan') { must(s.options.length === 3 && ['best', 'also', 'risky'].every((k) => s.options.some((o) => o.k === k)), at, 'needs best, also and risky'); must(new Set(s.options.map((o) => o.m)).size === 3, at, 'same move twice'); for (const o of s.options) { runs(s.fen, [o.m], at); must(o.text.length < 60 && o.why.length < 190, at, `words ${o.text.length} ${o.why.length}`); } plans.push([at, s]); }
    else if (s.t === 'pick') { must(s.options[s.right] !== undefined, at, 'no answer'); if (s.after) runs(s.fen, s.after, at); }
    else if (s.t === 'play') { must(['win', 'draw'].includes(s.goal) && s.limit > 5, at, 'goal'); games.push([at, s]); } else must(false, at, `step type ${s.t}`);
  });
}
for (const l of [...SKILLS[0].lessons, ...SKILLS[1].lessons, ...SKILLS[2].lessons]) must(l.steps.length === 5 && l.prove.length === 5, l.id, 'a board is missing');
for (const r of RIVALS) { for (const k of ['how', 'spot', 'beat']) must(r[k].length < 210, r.id, `${k} ${r[k].length}`); must(liking(r.like, { san: 'e4', piece: 'p', to: 'e4', color: 'w' }) > 0, r.id, 'like'); const c = new Chess(); if (r.plays === 'b') c.move('e4'); must(!!bookMove(r, c) || r.plays === 'b', r.id, 'book'); must(lineup(r).length === 3 && lineup(r).includes(r), r.id, 'lineup'); must(/^[A-Z]/.test(r.name) && RIVALS.filter((x) => x.tier === r.tier).length === 3, r.id, 'three a level'); }
must(LEVELS.length === ROAD.length - 1 && !LEVELS.some((b) => b.name === 'Past 900' || b.lessons.some((l) => ROAD[0].lessons.includes(l))), 'levels', 'the Past 900 lessons are back on the list'); must(ROAD.flatMap((b) => b.rivals).every((r) => levelOf(r)), 'levels', 'a player has no level');
const every = [...ALL, ...ROAD_ALL, ...[...SKILLS, ...OPENINGS, ...GAMES].flatMap((u) => u.lessons)]; must(new Set(every.map((l) => l.id)).size === every.length, 'ids', 'two lessons share an id'); for (const b of LEVELS) { const names = b.lessons.map((l) => l.name); must(new Set(names).size === names.length, b.name, 'two lessons with one name'); }
for (const [k, p] of Object.entries(PATTERNS)) { must(GROUPS.includes(p.group), k, 'group'); for (const x of ['look', 'why', 'care']) must(p[x].length < 190, k, `${x} is ${p[x].length}`); }
const text = ['road', 'rivals', 'patterns', 'solve', 'drills', 'guided', 'school', 'lessonboard', 'roadmore', 'openlessons', 'games', 'steps', 'eyes', 'skills', 'moreskills', 'plans', 'shapes', 'losing', 'checkup', 'ahead', 'calc', 'whole'].map((f) => { try { return readFileSync(new URL(`../site/js/${f}.js`, import.meta.url), 'utf8'); } catch { return ''; } }).join('');
must(!/[\u2013\u2014]/.test(text), 'words', 'a long dash'); must(!/\b(colour|centre|defence|offence|practise|grey|programme|favourite)\b/i.test(text), 'words', 'British spelling');
let drills = []; try { drills = readFileSync(new URL('../site/data/puzzles.txt', import.meta.url), 'utf8').trim().split('\n').map(parse); } catch { must(false, 'puzzles', 'no data/puzzles.txt'); }
// Today's checkup: 60 days in a row, three ratings.
if (!process.argv.includes('--engine')) {
  const CU = await import('../site/js/checkup.js'), sets = new Set(); let there = 0;
  for (const rating of [600, 950, 2100]) for (let k = 0; k < 60; k += 1) {
    const day = `2027-1-${k + 1}`, o = { list: drills, rating, weak: ['fork', 'pin'], seen: drills.slice(0, 300).map((p) => p.id) }, a = CU.make(day, o), at = `checkup ${rating} ${day}`, pz = a.filter((x) => x.pz).map((x) => x.pz), any = a.filter((x) => x.kind === 'any');
    must(JSON.stringify(a) === JSON.stringify(CU.make(day, o)), at, 'not the same set twice'); must(a.length === CU.SIZE && a.map((x) => x.kind).join() === 'look,look,any,any,any,puzzle,puzzle,puzzle,puzzle,puzzle', at, 'ten questions in order');
    must(a[0].step.see !== a[1].step.see && a.slice(0, 2).every((x) => look(x.step.see, x.step.fen)?.right.join() === x.step.right.join()), at, 'the boards to look at'); must(any.some((x) => x.fen) && any.some((x) => x.pz), at, 'some with a trick, some without'); there += any.filter((x) => x.pz).length;
    must(new Set(pz.map(mainPattern)).size === pz.length && new Set(pz.map((p) => p.id)).size === pz.length, at, 'two of one kind'); must(!pz.some((p) => o.seen.slice(-200).includes(p.id)), at, 'seen before'); must(['fork', 'pin'].every((t) => pz.some((p) => mainPattern(p) === t)), at, 'his weak spots'); must(pz.every((p) => Math.abs(p.r - rating) < 420), at, `ratings ${pz.map((p) => p.r)}`); sets.add(JSON.stringify(a));
  }
  must(sets.size === 180, 'checkup', `only ${sets.size} different sets`); must(there > 220 && there < 320, 'checkup', `a trick in ${there} of 540`);
  const R = CU.result, one = R(null, { day: 'b', yesterday: 'a', right: 7, of: 10 }), two = R(one, { day: 'c', yesterday: 'b', right: 5, of: 10 }), same = R(two, { day: 'c', yesterday: 'b', right: 9, of: 10 }), gap = R(two, { day: 'z', yesterday: 'y', right: 1, of: 10 });
  must(one.streak === 1 && two.streak === 2 && two.best === 7 && same.streak === 2 && same.right === 9 && gap.streak === 1 && gap.best === 7, 'checkup', 'days in a row');
}
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',');
const part = process.argv.find((a) => /^\d+of\d+$/.test(a)), [k, of] = part ? part.split('of').map(Number) : [1, 1], wanted = ([at]) => !only || only.some((o) => at.startsWith(o)), mine = (x, i) => i % of === k - 1;
if (!process.argv.includes('--engine')) { for (const p of drills) puzzle(p, `puzzle ${p.id}`); must(new Set(drills.map((p) => p.id)).size === drills.length, 'puzzles', 'the same one twice'); for (const t of Object.keys(PATTERNS)) must(drills.filter((p) => mainPattern(p) === t || p.tags.includes(t)).length >= 15, 'puzzles', `${t} has too few`); }
if (process.argv.includes('--engine')) {
  const { startEngine } = await import('./node-engine.mjs'); const E = await startEngine(); const val = (s) => (s.mate != null ? (s.mate > 0 ? 10000 - s.mate : -10000 - s.mate) : s.cp);
  for (const [at, s] of plans.filter(wanted).filter(mine)) {
    const top = val((await E.analyze(s.fen, { depth: 16 }))[0].score), v = {};
    for (const o of s.options) { const c = load(s.fen); play(c, o.m); v[o.k] = c.isGameOver() ? (c.isCheckmate() ? 10000 : 0) : -val((await E.analyze(c.fen(), { depth: 15 }))[0].score); }
    const cap = (x) => Math.max(-500, Math.min(400, x)), [B, A, R] = [v.best, v.also, v.risky].map(cap), gap = s.soft ? 15 : 40, ok = B >= Math.min(300, cap(top) - 45) && (A >= B - 130 || A >= 0) && A > R + gap / 2 && B >= A - 35 && R < B - gap; must(ok, at, `top ${top} best ${v.best} also ${v.also} risky ${v.risky}`); console.log(`${ok ? '  ' : '> '}${at.padEnd(22)} top ${top}  best ${v.best}  also ${v.also}  risky ${v.risky}`);
  }
  // Best play against best play has to reach the goal inside the limit.
  for (const [at, s] of games.filter(wanted).filter(mine)) {
    const c = load(s.fen), me = c.turn(); let k2 = 0, end = '';
    while (!end) { const a = (await E.analyze(c.fen(), { depth: 14 }))[0]; play(c, a.pv[0]); k2 += 1; if (c.isCheckmate()) end = 'mate'; else if (c.isDraw()) end = 'draw'; if (end) break;
      const r = (await E.analyze(c.fen(), { depth: 14 }))[0], v = -val(r.score); if (s.goal === 'win' && v >= 900 && c.board().flat().some((p) => p && p.color === me && p.type === 'q')) { end = 'queen'; break; } if (s.goal === 'win' && v < 120) { end = `slipped to ${v}`; break; } if (s.goal === 'draw' && v < -350) { end = `lost at ${v}`; break; } if (k2 >= s.limit) { end = 'limit'; break; } play(c, r.pv[0]); if (c.isDraw()) end = 'draw'; else if (c.isCheckmate()) end = 'mated'; }
    const ok = s.goal === 'win' ? ['mate', 'queen'].includes(end) && k2 <= s.limit * 0.85 : ['draw', 'limit'].includes(end); must(ok, at, `${end} after ${k2} of ${s.limit}`); console.log(`${ok ? '  ' : '> '}${at.padEnd(22)} ${s.goal}: ${end} after ${k2} of ${s.limit}`);
  }
  E.quit();
}
console.log(`${LEVELS.length} levels, ${LEVELS.flatMap((b) => b.lessons).length} lessons on the road, ${OPENINGS.flatMap((b) => b.lessons).length} on openings, ${SKILLS.flatMap((b) => b.lessons).length} on skills, ${GAMES[0].lessons.length} games, ${drills.length} drill puzzles, ${n} checks`); if (bad.length) { console.log(bad.slice(0, 40).join('\n')); process.exit(1); } console.log('all good'); process.exit(0);
