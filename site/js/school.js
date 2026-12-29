// Chess School: the first screen. A lesson for each thing, done with your hands on the board.
// Watch it, do it, then prove it. The lessons themselves are in lessons.js.
import { UNITS as BASICS, load, again, play, uci, mates, rightMove, punish, kingReply, NAME } from './lessons.js';
import { getStore, update, ensure } from './store.js';
import * as B3 from './board3d.js';
import { art } from './pieces.js';
import { LEVELS as ROAD, levelOf, after } from './road.js';
import { OPENINGS } from './openlessons.js';
import { GAMES } from './games.js';
import { SKILLS } from './skills.js';
import { PATTERNS } from './patterns.js';
import { makeBoard, viewButton, xy, wait, legal, kingAt } from './lessonboard.js';
import { solve, watch, whyCard, whyNot } from './solve.js';
import { engine } from './engine.js';

const UNITS = [...BASICS, ...ROAD, ...SKILLS, ...OPENINGS, ...GAMES], ALL = UNITS.flatMap((u) => u.lessons), FIRST = BASICS.flatMap((u) => u.lessons);

const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.6 4.6L19 7.5"/></svg>';
const CROSS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

ensure({ school: { done: [] } });
const root = document.getElementById('school-view'), app = document.getElementById('app');
const isDone = (id) => getStore().school.done.includes(id);
let run = 0; // goes up every time the screen changes, so nothing left over keeps moving pieces

// ---------- the list of lessons ----------
// A small board, zoomed in on where the pieces are.
function picture(fen) {
  let dark = '', men = ''; const at = load(fen).board().flat().filter(Boolean).map((p) => xy(p.square)), lo = (i) => Math.min(...at.map((q) => q[i])), hi = (i) => Math.max(...at.map((q) => q[i]));
  const size = Math.min(8, Math.max(3, hi(0) - lo(0) + 1, hi(1) - lo(1) + 1)), start = (i) => Math.max(0, Math.min(8 - size, Math.round((lo(i) + hi(i) + 1 - size) / 2)));
  // The photo of the real board comes in closer than the drawing.
  const tight = Math.max(2.5, Math.min(7.4, Math.max(hi(0) - lo(0), hi(1) - lo(1)) + 1.5)), mid = [(lo(0) + hi(0) + 1) / 2, (lo(1) + hi(1) + 1) / 2 - 0.12], near = [mid[0] - tight / 2, mid[1] - tight / 2, mid[0] + tight / 2, mid[1] + tight / 2];
  for (let r = 0; r < 8; r += 1) for (let c = 0; c < 8; c += 1) if ((r + c) % 2) dark += `M${c} ${r}h1v1h-1z`;
  for (const p of load(fen).board().flat()) if (p) { const [x, y] = xy(p.square); men += `<g class="pic ${p.color}" transform="translate(${x + 0.03} ${y + 0.03}) scale(0.0094)">${art(p.type)}</g>`; }
  return `<svg class="sc-pic" data-fen="${fen}" data-crop="${near.join()}" viewBox="${start(0)} ${start(1)} ${size} ${size}" aria-hidden="true"><rect width="8" height="8" class="l"/><path d="${dark}" class="d"/>${men}</svg>`;
}
// The drawings turn into photos of the real board, one each frame, so the list is never slow to open.
const photos = new Map();
async function photograph() {
  const my = run; for (const svg of [...root.querySelectorAll('svg.sc-pic')]) {
    const fen = svg.dataset.fen; let c = photos.get(fen);
    if (!c) { await new Promise((r) => { requestAnimationFrame(r); }); if (my !== run || !B3.is3d()) return; c = document.createElement('canvas'); c.width = c.height = 330; if (!(await B3.still(c, fen, svg.dataset.crop.split(',').map(Number)))) return; photos.set(fen, c); }
    if (my !== run) return; const out = document.createElement('canvas'); out.width = out.height = 330; out.className = 'sc-pic'; out.getContext('2d').drawImage(c, 0, 0); svg.replaceWith(out);
  }
}
// The next lesson: the first one not done, on the road if he said he knows the basics or already did a lesson there.
const beaten = (r) => !!getStore().guided?.beat?.[r.id];
const PATH = [...FIRST, ...ROAD.flatMap((b) => [...b.lessons, ...b.rivals]), ...[...SKILLS, ...OPENINGS, ...GAMES].flatMap((u) => u.lessons)]; // the lessons of a level, then its players
const nextUp = () => { const open = PATH.filter((x) => (x.plays ? !beaten(x) : !isDone(x.id))); return ((getStore().school.road || ALL.some((l) => !FIRST.includes(l) && isDone(l.id))) && open.find((x) => !FIRST.includes(x))) || open[0]; };
const players = (u, next) => `<div class="sc-rivals"><b>Now beat this level</b>${u.rivals.map((r) => `<button data-rival="${r.id}" class="${beaten(r) ? 'done' : ''}${r === next ? ' now' : ''}"><i>${beaten(r) ? CHECK : r.rating.toLocaleString('en-US')}</i><span><b>${r.name}</b>${r.how}</span></button>`).join('')}</div>`;
const tiles = (u, next) => u.lessons.map((l) => `<button class="sc-tile${isDone(l.id) ? ' done' : ''}${l === next ? ' now' : ''}" data-lesson="${l.id}">${picture(l.fen)}<span>${l.name}</span>${isDone(l.id) ? `<i class="sc-tick" aria-label="Done">${CHECK}</i>` : ''}</button>`).join('');
export function renderHome() {
  run += 1; app.classList.remove('in-lesson'); B3.leave();
  const next = nextUp(), foe = next?.plays ? next : null, count = ALL.filter((l) => isDone(l.id)).length, card = foe ? { fen: foe.fen || (foe.fen = after(foe.open)) } : next || ALL[0], started = ALL.some((l) => !FIRST.includes(l) && isDone(l.id));
  const unit = (u, i) => { const mine = u.lessons.includes(next) || !!u.rivals?.includes(next), full = u.rivals && u.lessons.every((l) => isDone(l.id)) && u.rivals.every(beaten); return `<details class="sc-unit" data-u="${i}"${mine ? ' open' : ''}><summary><h2>${u.name}<span>${full ? 'Cleared' : `${u.lessons.filter((l) => isDone(l.id)).length} of ${u.lessons.length}`}</span></h2>${u.about ? `<p>${u.about}</p>` : ''}</summary><div class="sc-tiles">${mine ? tiles(u, next) : ''}</div>${u.rivals ? players(u, next) : ''}</details>`; };
  const parts = [['The basics', BASICS, 0], ['The road to 2400', ROAD, BASICS.length], ['One skill at a time', SKILLS, BASICS.length + ROAD.length], ['Openings', OPENINGS, BASICS.length + ROAD.length + SKILLS.length], ['Famous games', GAMES, BASICS.length + ROAD.length + SKILLS.length + OPENINGS.length]]; // his level first, the basics last once he is past them
  root.innerHTML = `<button class="sc-next" ${foe ? `data-rival="${foe.id}"` : `data-lesson="${next ? next.id : ''}"`}>${picture(card.fen)}<span class="sc-next-text">
      <span class="sc-small">${foe ? `${levelOf(foe).name}: beat this level` : next ? `Lesson ${ALL.indexOf(next) + 1} of ${ALL.length}` : `All ${ALL.length} lessons done`}</span>
      <b>${next ? next.name : 'Now play a game'}</b><span class="sc-go">${!next || foe ? 'Play' : count ? 'Keep going' : 'Start here'}</span></span></button>
    ${FIRST.includes(next) && !started ? '<button class="sc-jump" data-jump>I know the basics. Start at 900 to 1200.</button>' : ''}
${(FIRST.includes(next) ? parts : [...parts.slice(1), parts[0]]).map(([name, list, at]) => `<h3 class="sc-part">${name}<span>${list.reduce((n, u) => n + u.lessons.length, 0)} lessons</span></h3>${list.map((u, i) => unit(u, i + at)).join('')}`).join('')}`;
  for (const d of root.querySelectorAll('.sc-unit')) d.addEventListener('toggle', () => { const box = d.querySelector('.sc-tiles'); if (d.open && !box.innerHTML) { box.innerHTML = tiles(UNITS[Number(d.dataset.u)], next); if (B3.is3d()) photograph(); } });
  if (B3.is3d()) photograph();
}
root.addEventListener('click', (e) => {
  if (e.target.closest('[data-jump]')) { update((s) => { s.school.road = true; }); renderHome(); return; }
  const foe = e.target.closest('[data-rival]'); if (foe) { window.playRival?.(foe.dataset.rival); return; }
  const b = e.target.closest('[data-lesson]'); if (!b) return;
  if (b.dataset.lesson) openLesson(b.dataset.lesson); else if (window.showPlay) window.showPlay();
});
// True when a new version may reload the page without taking anything away from him.
// Coming back to this tab in the middle of a lesson: the 3D board stands on the lesson board again.
window.schoolBoard = () => { if (!app.classList.contains('in-lesson')) renderHome(); const w = root.querySelector('.sc-wrap'); if (w && app.classList.contains('in-lesson')) B3.attach(w); else B3.leave(); };
window.schoolIdle = () => !root.classList.contains('hidden') && !app.classList.contains('in-lesson');

// ---------- one lesson ----------
let L = null;
window.openSchool = (id) => { window.showLessons?.(); openLesson(id); };
// The first lesson not done yet for each of these patterns, road first.
window.schoolFor = (patterns) => patterns.map((t) => [...ROAD, ...SKILLS].flatMap((u) => u.lessons).find((l) => l.key === t && !isDone(l.id))).filter(Boolean).map(({ id, name, key }) => ({ id, name, key }));
export function openLesson(id, from = 0) {
  const lesson = ALL.find((l) => l.id === id); if (!lesson) return;
  const list = [...lesson.steps.map((s) => ({ s, prove: false })), ...lesson.prove.map((s) => ({ s, prove: true }))];
  L = { lesson, list, i: from, missed: new Set() }; app.classList.add('in-lesson');
  root.innerHTML = `<div class="sc-lesson"><header class="sc-head"><button class="sc-x" id="sc-close" aria-label="Back to all lessons">${CROSS}</button><b>${lesson.name}</b><button class="sc-view" id="sc-view"></button></header>
    <div class="sc-bar">${list.map((x) => `<i class="${x.prove ? 'p' : ''}"></i>`).join('')}</div>
    <div class="sc-say"><span class="sc-tag" id="sc-tag"></span><p id="sc-line" aria-live="polite"></p></div><div id="sc-stage"></div>
    <div class="sc-foot"><p id="sc-note" class="sc-note" aria-live="polite"></p><div id="sc-btns" class="sc-btns"></div><div id="sc-more"></div></div></div>`;
  viewButton($('sc-view'));
  document.getElementById('sc-close').onclick = () => { renderHome(); window.scrollTo(0, 0); };
  window.scrollTo(0, 0); step();
}
const $ = (id) => document.getElementById(id);
const say = (t) => { $('sc-line').textContent = t; };
const note = (t, kind = '') => { const n = $('sc-note'); n.textContent = t || ''; n.className = `sc-note ${kind}`; };
const more = (html) => { $('sc-more').innerHTML = html || ''; };
function buttons(...list) { const box = $('sc-btns'); box.innerHTML = ''; for (const [text, fn, cls] of list) { const b = document.createElement('button'); b.className = `sc-btn ${cls || ''}`; b.textContent = text; b.onclick = fn; box.append(b); } }

function step() {
  const my = run += 1, { s, prove } = L.list[L.i], steps = L.lesson.steps.length, live = () => my === run;
  [...root.querySelectorAll('.sc-bar i')].forEach((el, k) => { el.classList.toggle('on', k < L.i); el.classList.toggle('now', k === L.i); el.classList.toggle('miss', L.missed.has(k)); });
  $('sc-tag').textContent = prove ? `Prove it, ${L.i - steps + 1} of ${L.lesson.prove.length}` : s.t === 'idea' ? 'The idea' : s.t === 'show' || s.how === 'watch' ? 'Watch' : 'Your turn'; $('sc-tag').className = `sc-tag ${prove ? 'p' : ['show', 'idea'].includes(s.t) || s.how === 'watch' ? 'w' : 'y'}`;
  say(s.say || ''); note(''); buttons(); more('');
  root.querySelector('.sc-say').classList.toggle('short', s.t === 'idea');
  if (s.t === 'idea') {
    B3.leave(); $('sc-stage').innerHTML = `<div class="sc-idea">${[s.look, s.why, s.care].map((t, i) => `<div class="${i === 2 && !s.names ? 'c' : ''}"><b>${(s.names || ['Look for', 'Why it works', 'Watch out'])[i]}</b><p>${t}</p></div>`).join('')}</div>`;
    buttons(['Show me', () => { if (!live()) return; L.i += 1; step(); }, 'primary']); if (L.i === 0) known(); return;
  }
  let chess = load(s.fen), bad = 0; const flip = s.side === 'b', B = makeBoard($('sc-stage'), flip); B.set(chess);
  const next = () => { if (!live()) return; L.i += 1; if (L.i >= L.list.length) finish(); else step(); };
  const label = L.i + 1 === steps ? 'Now prove it' : L.i + 1 === L.list.length ? 'Finish' : 'Next';
  const miss = () => { bad += 1; if (prove) L.missed.add(L.i); };
  const checkRed = () => { B.clear('check'); if (chess.isCheck()) { const k = kingAt(chess, chess.turn()); if (k) B.mark('check', [k]); } };
  const right = (text, more = []) => { B.input = null; B.select(null); note(text, 'good'); if (s.arrow) B.arrow(...s.arrow); if (s.bad) B.mark('no', s.bad); buttons(...more, [label, next, 'primary']); };
  const skip = () => (bad >= 2 ? [['Skip this one', next]] : []);
  const make = (m) => { const r = play(chess, m); B.slide(r); checkRed(); return r; };
  checkRed();

  if (s.t === 'pz') {
    const p = PATTERNS[L.lesson.key], who = flip ? 'Black' : 'White', end = [label, next, 'primary'];
    if (s.how === 'watch') { say('Watch one first. He just made a mistake, and this is the answer.'); const go = () => watch({ B, pz: s.pz, live, note, buttons, done: () => { buttons(['Again', go], end); more(whyCard(s.pz)); } }); go(); return; }
    say(s.how === 'help' && p ? `You are ${who}. ${p.look}` : `You are ${who}. He just moved. Find the best answer.`);
    solve({ B, pz: s.pz, live, note, buttons, help: s.how === 'help', onMiss: miss, onDone: ({ clean }) => { note(clean ? 'Right.' : 'That is the one.', 'good'); buttons(end); more(whyCard(s.pz)); } });
  } else if (s.t === 'plan') {
    const order = [...s.options].sort((a, b) => mix(s.fen + a.m) - mix(s.fen + b.m)), KIND = { best: 'Best', also: 'Also works', risky: 'Risky' };
    const choose = async (o) => {
      B.input = null; B.select(null); buttons(); make(o.m); if (o.k === 'risky') miss();
      note({ best: 'That is the best one.', also: 'That works too. There is a better one.', risky: 'Careful. That one costs you.' }[o.k], o.k === 'risky' ? 'bad' : 'good');
      more(`<div class="sc-plans">${['best', 'also', 'risky'].map((k) => s.options.find((x) => x.k === k)).map((x) => `<div class="${x.k}${x === o ? ' mine' : ''}"><i>${KIND[x.k]}</i><b>${x.text}</b><p>${x.why}</p></div>`).join('')}</div>`);
      buttons([label, next, 'primary']); if (o.k === 'best') return;
      await wait(1100); if (!live()) return; chess = load(s.fen); B.set(chess); B.clear('last'); checkRed(); hint(s.options.find((x) => x.k === 'best').m);
    };
    B.input = hand((m) => { const o = s.options.find((x) => x.m === uci(m)); if (o) choose(o); else { B.select(null); note('That is not one of the three. Which of them would you play?'); } });
    buttons(...order.map((o) => [o.text, () => choose(o), 'pick wide']));
  } else if (s.t === 'play') {
    playOut();
  } else if (s.t === 'show') {
    if (s.labels) B.labels(s.labels);
    const go = async () => {
      buttons(['Next', () => {}, 'primary wait']); chess = load(s.fen); B.set(chess); B.clear('last', 'no', 'check'); B.arrow(); checkRed(); await wait(s.moves.length ? 900 : 700);
      for (const [j, m] of s.moves.entries()) { if (!live()) return; make(m); await wait(j + 1 < s.moves.length ? 1050 : 450); const then = s.moves[j + 1]; if (then && chess.get(then.slice(0, 2))?.color !== chess.turn()) chess = again(chess); }
      if (!live()) return; if (s.arrow) B.arrow(...s.arrow); if (s.bad) B.mark('no', s.bad); if (chess.isCheckmate()) B.wrap.classList.add('won');
      buttons(...(s.moves.length ? [['Again', go]] : []), [label, next, 'primary']); if (L.i === 0) known();
    };
    go(); if (L.i === 0) known();
  } else if (s.t === 'reach') {
    const all = legal(chess, s.from).map((m) => m.to), got = new Set(); B.mark('sel', [s.from]);
    B.input = { floor: true, tap(sq) {
      if (sq === s.from || got.has(sq)) return;
      if (!all.includes(sq)) { miss(); B.shake(s.from); note('It cannot go there.', 'bad'); if (bad > 2) B.mark('target', all); return; }
      got.add(sq); B.mark('yes', [sq]); note(`${got.size} of ${s.need}`); if (got.size >= s.need) { B.mark('yes', all); right(`Right. It has ${all.length} squares in all.`); }
    } };
  } else if (s.t === 'stars') {
    let left = new Set(s.get), from = s.from, n = 0; B.stars(s.get);
    const reset = () => { chess = load(s.fen); left = new Set(s.get); from = s.from; n = 0; B.set(chess); B.clear('last'); B.stars(s.get); note(''); buttons(); arm(); };
    const arm = () => { B.input = { keep: true, dots: !prove, mine: (sq) => sq === from, moves: (sq) => legal(chess, sq), go: tryIt, empty: () => B.shake(from) }; B.select(from, !prove); };
    const tryIt = (a, b) => {
      if (!legal(chess, a).some((m) => m.to === b)) { B.shake(a); note('It cannot go there.', 'bad'); B.select(from, !prove || bad > 0); bad += 1; return; }
      const m = make(a + b); chess = again(chess); from = b; n += 1; note(''); if (left.delete(b)) B.take(b);
      if (!left.size) { if (s.par && n > s.par) { right(`Got them in ${n}. It can be done in ${s.par}.`, [['Try again', reset]]); return; } right(n === 1 ? 'One move.' : `Got ${s.get.length === 1 ? 'it' : 'them all'} in ${n} moves.`); return; }
      if (m.piece === 'p' && !m.promotion && ![...left].some((x) => pawnCan(chess, from, x))) { miss(); B.input = null; note('A pawn cannot go back, so that star is gone.', 'bad'); buttons(['Try again', reset, 'primary']); return; }
      arm();
    };
    arm();
  } else if (s.t === 'tap') {
    const got = new Set(), men = s.right.every((q) => chess.get(q)); if (s.marks) B.stars(s.marks);
    if (s.right.length > 1) note(`0 of ${s.right.length}`);
    B.input = { floor: !men, tap(sq) {
      if (got.has(sq)) return; if (s.marks && !s.marks.includes(sq)) { note('Tap one of the stars.'); return; } if (!s.marks && men && !chess.get(sq)) { note('Tap a piece.'); return; }
      if (s.near && Math.max(Math.abs(xy(sq)[0] - xy(s.near)[0]), Math.abs(xy(sq)[1] - xy(s.near)[1])) !== 1) { note('He only goes one square.', 'bad'); return; }
      if (!s.right.includes(sq)) { miss(); B.mark('no', [sq]); B.shake(sq); note(s.no, 'bad'); if (bad > 2) B.mark('yes', s.right); return; }
      got.add(sq); B.mark('yes', [sq]); if (got.size === s.right.length) { if (s.then) unfold(); else right(s.ok); } else note(`${got.size} of ${s.right.length}`, 'good');
    } };
    // The moves he only read about are played now, so he sees that he saw it right.
    const unfold = async () => { B.input = null; note(s.ok, 'good'); buttons(); await wait(450); for (const m of s.then) { if (!live()) return; B.clear('yes', 'no'); if (chess.get(m.slice(0, 2))?.color !== chess.turn()) chess = again(chess); make(m); await wait(700); } if (live()) right(s.ok); };
  } else if (s.t === 'move') {
    const reset = () => { chess = load(s.fen); B.set(chess); B.clear('last'); B.arrow(); checkRed(); note(''); buttons(...skip()); arm(); if (bad >= 2) hint(answer()); };
    const answer = () => uci(chess.moves({ verbose: true }).find((m) => rightMove(s, chess, m)));
    const arm = () => { B.input = hand((m) => {
      const ok = rightMove(s, chess, m), p = ok ? null : punish(chess, m); B.input = null; B.select(null); make(uci(m)); if (ok) { if (chess.isCheckmate()) B.wrap.classList.add('won'); right(s.ok); return; }
      miss(); refuse(p, s.no, reset);
    }, s.no); };
    arm();
  } else if (s.t === 'line') {
    let k = 0; const moves = s.moves, mateEnd = /heckmate/.test(s.ok), words = () => say(s.says?.[k / 2] || s.say);
    const back = () => { chess = load(s.fen); for (const m of moves.slice(0, k)) play(chess, m); B.set(chess); B.clear('last'); B.arrow(); checkRed(); note(''); buttons(...skip()); if (!prove || bad >= 2) hint(moves[k]); arm(); };
    const arm = () => { words(); B.input = hand(async (m) => {
      const u = uci(m).slice(0, 4), ok = u === moves[k].slice(0, 4) || (mateEnd && k === moves.length - 1 && mates(chess).includes(uci(m))), p = ok ? null : punish(chess, m); B.input = null; B.select(null); B.arrow(); make(uci(m)); note(''); buttons();
      if (!ok) { miss(); refuse(p, prove ? 'Not that one.' : 'Not that one. Follow the arrow.', back); return; }
      k += 1; if (k >= moves.length) { if (chess.isCheckmate()) B.wrap.classList.add('won'); right(s.ok); return; }
      await wait(650); if (!live()) return; make(moves[k]); k += 1; await wait(350); if (live()) arm();
    }); };
    arm();
  } else if (s.t === 'pick') {
    const choose = async (i) => {
      const ok = i === s.right; if (!ok) miss(); buttons();
      for (const m of s.after || []) { make(m); await wait(800); if (!live()) return; }
      right(ok ? s.ok : `Not quite. ${s.ok.replace(/^(No|Yes)\. /, '')}`); if (!ok) $('sc-note').className = 'sc-note bad';
    };
    buttons(...s.options.map((o, i) => [o, () => choose(i), 'pick']));
  } else if (s.t === 'win') {
    let n = 0; const count = () => note(n ? `Move ${n} of ${s.limit}` : `You have ${s.limit} moves.`);
    const reset = () => { chess = load(s.fen); n = 0; B.set(chess); B.clear('last'); checkRed(); count(); buttons(...skip()); arm(); };
    const lost = (t) => { miss(); B.input = null; note(t, 'bad'); buttons(...skip(), ['Try again', reset, 'primary']); };
    const men = () => chess.board().flat().filter((p) => p && p.color === 'w').length;
    const arm = () => { B.input = hand(async (m) => {
      B.input = null; B.select(null); make(uci(m)); n += 1; count(); if (chess.isCheckmate()) { B.wrap.classList.add('won'); right(`${s.ok} It took you ${n}.`); return; }
      if (chess.isStalemate()) { lost('Stalemate. He is not in check and has no move, so it is a draw.'); return; }
      await wait(520); if (!live()) return; const had = men(), r = make(kingReply(chess)); if (men() < had) { lost(`He took your ${NAME[r.captured]}. Keep it away from him.`); return; }
      if (n >= s.limit) { lost('Out of moves. Try a shorter way.'); return; } arm();
    }); };
    count(); arm();
  }

  // Play a position out against Stockfish: win it, or hold the draw.
  function playOut() {
    const me = chess.turn(), win = s.goal === 'win'; let n = 0, before = s.fen;
    const val = (x) => (x.mate != null ? (x.mate > 0 ? 10000 : -10000) : x.cp), count = () => note(win ? `Move ${n + 1}. Win it in ${s.limit}.` : `Hold on. ${s.limit - n} moves to go.`);
    const reset = () => { chess = load(s.fen); n = 0; B.set(chess); B.clear('last'); B.arrow(); checkRed(); count(); buttons(...skip()); arm(); };
    const back = async () => { chess = load(before); B.set(chess); B.clear('last'); B.arrow(); checkRed(); count(); buttons(...skip()); arm(); if (bad >= 2) { const r = await engine.analyze(before, { movetime: 500 }).catch(() => null); if (live() && r?.best && chess.fen() === load(before).fen()) hint(r.best); } };
    const slipped = async (m, text) => { miss(); B.input = null; note('Let me check that one.'); buttons(); const w = await whyNot(before, uci(m)); if (!live()) return; if (w.reply) make(w.reply); note(`${text} ${w.text}`, 'bad'); buttons(['Start over', reset], ['Take it back', back, 'primary']); };
    const queen = () => chess.board().flat().some((p) => p && p.color === me && p.type === 'q');
    const arm = () => { B.input = hand(async (m) => {
      before = chess.fen(); B.input = null; B.select(null); B.arrow(); make(uci(m)); n += 1; note(''); buttons();
      if (chess.isCheckmate()) { B.wrap.classList.add('won'); right(`Checkmate. ${s.ok}`); return; } if (chess.isDraw()) { if (win) slipped(m, 'That is a draw.'); else right(s.ok); return; }
      let r; try { r = await engine.analyze(chess.fen(), { movetime: 320 }); } catch { right('The engine did not load, so this one is skipped.'); return; } if (!live()) return;
      const v = -val(r.score); if (win && v < 120) { slipped(m, 'That lets the win go.'); return; } if (!win && v < -350) { slipped(m, 'That loses.'); return; }
      if (win && v >= 900 && queen()) { right(`${s.ok} It took you ${n}.`); return; }
      await wait(260); if (!live()) return; make(r.best); if (chess.isDraw()) { if (win) { miss(); note('That is a draw. Start again and go for the pawn.', 'bad'); buttons(['Start over', reset, 'primary']); } else right(s.ok); return; }
      if (n >= s.limit) { if (win) { miss(); note('Too slow. Try a shorter way.', 'bad'); buttons(['Start over', reset, 'primary']); } else right(s.ok); return; }
      count(); buttons(...skip()); arm();
    }); };
    if (!engine.supported) { right('This one needs the engine, and it cannot run here.'); return; } engine.ready().catch(() => {}); count(); arm();
  }

  // Moving any of your own pieces by the rules.
  function hand(done, no) {
    const me = chess.turn();
    return { dots: true, mine: (sq) => chess.get(sq)?.color === me, moves: (sq) => legal(chess, sq), go(a, b) {
      const m = legal(chess, a).find((x) => x.to === b && (!x.promotion || x.promotion === 'q')); if (m) { done(m); return; }
      B.shake(a); B.select(a, true); note(chess.isCheck() ? (no || 'You are still in check.') : legal(chess, a).length ? 'It cannot go there.' : 'That one cannot move right now.', 'bad');
    }, empty() { note('Tap one of your pieces first.'); } };
  }
  function hint(m) { B.arrow(m.slice(0, 2), m.slice(2, 4), 'good'); }
  // A wrong move: show what the other side does about it, then let him try again.
  async function refuse(p, no, reset) {
    if (p?.kind === 'stalemate') { note('Stalemate. He is not in check and has no move, so it is a draw.', 'bad'); buttons(['Try again', reset, 'primary']); return; }
    let text = no; const away = chess.isCheck() && !p;
    if (p || away) { await wait(520); if (!live()) return; const r = make(p ? p.move : uci(chess.moves({ verbose: true }).find((m) => m.piece === 'k') || chess.moves({ verbose: true })[0])); if (p?.kind === 'mate') text = `That lets ${flip ? 'White' : 'Black'} checkmate you. ${no}`; else if (p && !/takes|too much/.test(no)) text = `The ${NAME[r.piece]} takes your ${p.what}. ${no}`; }
    note(text, 'bad'); buttons(['Try again', reset, 'primary']);
  }
  function known() { const b = document.createElement('button'); b.className = 'sc-know'; b.textContent = 'I know this one. Test me.'; b.onclick = () => { if (!live()) return; L.i = steps; step(); }; $('sc-btns').append(b); }
}
// Can this pawn still get to that star while the other side waits?
function pawnCan(chess, from, star) {
  let front = [[chess, from]]; for (let d = 0; d < 7 && front.length; d += 1) { const more = []; for (const [c, sq] of front) for (const m of legal(c, sq)) { if (m.to === star || m.promotion) return true; const k = load(c.fen()); k.move(m); more.push([again(k), m.to]); } front = more; } return false;
}

// The three choices in a fixed order that has nothing to do with which one is best.
function mix(t) { let h = 11; for (const c of t) h = (h * 33 + c.charCodeAt(0)) >>> 0; return h % 997; }

function finish() {
  run += 1; const { lesson, missed } = L, pass = missed.size <= 1, was = isDone(lesson.id);
  if (pass && !was) update((s) => { s.school.done.push(lesson.id); });
  const ahead = PATH.slice(PATH.indexOf(lesson) + 1).find((x) => (x.plays ? !beaten(x) : !isDone(x.id))), next = ahead || nextUp(), count = ALL.filter((l) => isDone(l.id)).length;
  root.querySelector('.sc-lesson').innerHTML = `<div class="sc-end"><div class="sc-badge ${pass ? '' : 'no'}">${pass ? CHECK : `${lesson.prove.length - missed.size}/${lesson.prove.length}`}</div>
    <h2>${pass ? lesson.name : 'Almost'}</h2><p>${pass ? `Done. That is ${count} of ${ALL.length}.` : 'You need one more right on the first try.'}</p><div id="sc-btns" class="sc-btns"></div></div>`;
  const drill = lesson.key && PATTERNS[lesson.key] && window.openDrill ? [[`More: ${PATTERNS[lesson.key].name}`, () => { renderHome(); window.openDrill(lesson.key); }]] : [];
  const all = ['All lessons', () => { renderHome(); window.scrollTo(0, 0); }];
  if (!pass) buttons(['Test again', () => openLesson(lesson.id, lesson.steps.length), 'primary'], ['Do the lesson again', () => openLesson(lesson.id)], all);
  else if (next?.plays) buttons([`Beat ${next.name}`, () => { renderHome(); window.playRival?.(next.id); }, 'primary'], all);
  else if (next) buttons([`Next: ${next.name}`, () => openLesson(next.id), 'primary'], ...drill, all);
  else buttons(['Play a game', () => { renderHome(); window.showPlay?.(); }, 'primary'], all);
}
document.addEventListener('keydown', (e) => {
  if (root.classList.contains('hidden') || !app.classList.contains('in-lesson')) return;
  if (e.key === 'Enter' && !e.target.closest?.('button')) root.querySelector('#sc-btns .primary')?.click(); else if (e.key === 'Escape') { renderHome(); window.scrollTo(0, 0); }
});
renderHome();
