// The Drills tab: real puzzles near your level, by pattern, against the clock, and "would you play this?".
// The puzzles are in data/puzzles.txt (Lichess, public domain), picked by scripts/pick-puzzles.mjs.
import { PATTERNS, GROUPS, parse, because, mainPattern } from './patterns.js';
import { getStore, update, ensure } from './store.js';
import { newItem, grade, isDue } from './srs.js';
import { load, uci, NAME } from './lessons.js';
import { makeBoard, viewButton, wait, legal, kingAt } from './lessonboard.js';
import { solve, whyCard, whyNot } from './solve.js';
import * as BL from './blunders.js';
import { TAG_PATTERN } from './guided.js';
import { recordMistake } from './tips.js';
import { TAG_INFO } from './why.js';
import * as MG from './mygames.js';
import * as CU from './checkup.js';
import { ahead } from './ahead.js';
import { okFor } from './calc.js';
import { engine } from './engine.js';
import * as B3 from './board3d.js';

ensure({ drill: {} });
if (!getStore().blunders) update((s) => { s.blunders = BL.fromSaved(s.puzzles, Date.now()); });
const D = () => ({ rating: 900, n: 0, right: 0, pat: {}, again: {}, seen: [], rush: 0, fast: 0, trap: 0, ahead: 0, day: '', today: 0, streak: 0, ...getStore().drill });
const save = (f) => update((s) => { const d = D(); f(d); s.drill = d; });
const root = document.getElementById('drill-view'), app = document.getElementById('app');
const CROSS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.6 4.6L19 7.5"/></svg>';
const GOAL = 2400, FLOOR = 400, DAILY = 10, RUSH = 180, MOVE = 15;
const el = (cls) => root.querySelector(`.${cls}`), top = () => window.scrollTo(0, 0);
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
let run = 0, list = [], byId = new Map(), loading = null, clock = null;

function puzzles() { loading ||= fetch('data/puzzles.txt').then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); }).then((t) => { list = t.trim().split('\n').map(parse); byId = new Map(list.map((p) => [p.id, p])); }).catch((e) => { loading = null; throw e; }); return loading; }

// ---------- choosing ----------
const pct = (p) => (p && p[1] ? Math.round((p[0] / p[1]) * 100) : null);
const due = () => { const now = Date.now(), d = D(); return Object.keys(d.again).filter((id) => byId.has(id) && isDue(d.again[id], now)); };
// The patterns to work on: missed most in drills, or behind the mistakes in his own games.
function weak() {
  const d = D(), games = {}; for (const m of (getStore().mistakes || []).slice(-60)) { const t = TAG_PATTERN[m.t]; if (t) games[t] = (games[t] || 0) + 1; }
  return Object.keys(PATTERNS).map((t) => { const p = d.pat[t], miss = p && p[1] >= 3 ? (1 - p[0] / p[1]) * 10 : 0; return { t, w: miss + Math.min(6, (games[t] || 0) * 1.5) }; }).filter((x) => x.w >= 3).sort((a, b) => b.w - a.w).map((x) => x.t);
}
function near(want, { pattern, short, skip = new Set(), max } = {}) {
  const seen = new Set(D().seen); const fits = (p) => !skip.has(p.id) && (!pattern || p.tags.includes(pattern)) && (!short || p.moves.length <= 4) && (!max || p.r <= max);
  let pool = list.filter((p) => fits(p) && !seen.has(p.id)); if (pool.length < 6) pool = list.filter(fits); if (!pool.length) return null;
  pool = pool.map((p) => ({ p, d: Math.abs(p.r - want) + (pattern && mainPattern(p) !== pattern ? 90 : 0) })).sort((a, b) => a.d - b.d).slice(0, 10); const x = pool[Math.floor(Math.random() * pool.length)].p; skip.add(x.id); return x;
}
function dailySet() {
  const d = D(), skip = new Set(), out = due().slice(0, 3).map((id) => { skip.add(id); return byId.get(id); }), w = weak().slice(0, 4), all = Object.keys(PATTERNS);
  for (let i = 0; i < 3 && w.length; i += 1) out.push(near(d.rating - 60 + i * 40, { pattern: w[i % w.length], skip }));
  while (out.length < DAILY) out.push(near(d.rating - 100 + out.length * 25, { pattern: all[Math.floor(Math.random() * all.length)], skip }));
  return out.filter(Boolean);
}

// ---------- what a result changes ----------
function record(pz, right, weight) {
  let change = 0; save((d) => {
    if (weight) { const k = (d.n < 25 ? 48 : 24) * weight, was = d.rating; d.rating = Math.max(FLOOR, Math.min(2800, Math.round(was + k * ((right ? 1 : 0) - 1 / (1 + 10 ** ((pz.r - was) / 400)))))); change = d.rating - was; d.n += 1; if (right) d.right += 1; }
    const t = mainPattern(pz), p = d.pat[t] || [0, 0]; if (p[1] >= 20) { p[0] *= 0.9; p[1] *= 0.9; } d.pat[t] = [p[0] + (right ? 1 : 0), p[1] + 1]; // old results fade
    if (d.again[pz.id] || !right) { const it = d.again[pz.id] || newItem(Date.now()); grade(it, right, Date.now()); if (right && it.box >= 4) delete d.again[pz.id]; else d.again[pz.id] = it; const ids = Object.keys(d.again); if (ids.length > 200) delete d.again[ids[0]]; }
    d.seen = [...d.seen.filter((x) => x !== pz.id), pz.id].slice(-900);
    if (d.day !== today()) { d.streak = d.day === yesterday() ? d.streak + 1 : 1; d.day = today(); d.today = 0; } d.today += 1;
  }); return change;
}

// ---------- the first screen ----------
const checkLine = () => { const c = D().check, on = c && (c.day === today() || c.day === yesterday()) && c.streak > 1 ? ` ${c.streak} days in a row.` : ''; return c?.day === today() ? `Done: ${c.right} of ${c.of}.${on} A new one tomorrow.` : `10 questions, about 6 minutes. Look, decide, solve. New every day.${on}`; };
export function renderHome() {
  run += 1; clearInterval(clock); app.classList.remove('in-lesson'); B3.leave(); const d = D(), alive = d.day === today() || d.day === yesterday(), w = weak(), mine = BL.due(getStore().blunders, Date.now()).length, bar = Math.max(2, Math.min(100, ((d.rating - FLOOR) / (GOAL - FLOOR)) * 100)), n = due().length;
  root.innerHTML = `<div class="dr-top"><div class="dr-now"><span>Puzzle rating</span><b>${d.rating.toLocaleString('en-US')}</b></div>
      <div class="dr-road"><i style="width:${bar}%"></i></div><div class="dr-ends"><span>${d.rating >= GOAL ? 'You made it.' : `${(GOAL - d.rating).toLocaleString('en-US')} to go`}</span><span>${GOAL.toLocaleString('en-US')}</span></div>
      <p>${d.n ? `${d.day === today() ? d.today : 0} today. ${alive && d.streak > 1 ? `${d.streak} days in a row. ` : ''}${d.right} of ${d.n} solved on the first try.` : 'It starts at 900 and finds your level in about 25 puzzles.'} Puzzle ratings run higher than game ratings, so watch it climb.</p></div>
    <button class="dr-go" data-run="check"><b>Today's checkup</b><span>${checkLine()}</span></button>
    <button class="dr-fix mix" data-run="daily"><b>Daily mix</b><span>10 puzzles at your level. Your weak spots and the ones you missed come back.</span></button>
    <button class="dr-fix" data-run="fix"><b>Fix your blunders</b><span>${mine ? `${mine === 1 ? 'One position' : `${mine} positions`} from your own games. Play ${mine === 1 ? 'it' : 'them'} again and get ${mine === 1 ? 'it' : 'them'} right.` : 'Puzzles on what goes wrong most in your games. New blunders are saved here by themselves.'}</span></button>
    <button class="dr-fix mg" data-run="mine"><b>Check my real games</b><span>${G().name ? 'Get your newest games and turn the biggest mistakes into drills.' : 'From chess.com or Lichess. Your biggest mistakes there become drills here.'}</span></button>
    <div class="dr-kinds"><button data-run="rush"><b>Quick eyes</b><span>3 minutes, easy to hard. For fast games.</span><i>${d.rush ? `Best: ${d.rush}` : 'New'}</i></button>
      <button data-run="fast"><b>15 seconds a move</b><span>The pace of a 10-minute game. 12 positions.</span><i>${d.fast ? `Best: ${d.fast} of 12` : 'New'}</i></button>
      <button data-run="trap"><b>Would you play it?</b><span>A good move or a mistake? Then prove it.</span><i>${d.trap ? `Best: ${d.trap} of 10` : 'New'}</i></button>
      <button data-run="ahead"><b>See ahead</b><span>Read the moves, hold the board in your head, tap what comes next.</span><i>${d.ahead ? `Best: ${d.ahead}` : 'New'}</i></button>
      ${n ? `<button data-run="again"><b>Missed ones</b><span>Back until you get them right.</span><i>${n} ready</i></button>` : ''}</div>
    ${w.length ? `<h3 class="sc-part">Work on these first</h3><div class="dr-pats">${w.slice(0, 4).map(pat).join('')}</div>` : ''}
    ${GROUPS.map((g) => `<h3 class="sc-part">${g}</h3><div class="dr-pats">${Object.keys(PATTERNS).filter((t) => PATTERNS[t].group === g).map(pat).join('')}</div>`).join('')}`;
}
const pat = (t) => { const p = pct(D().pat[t]); return `<button data-pattern="${t}"><b>${PATTERNS[t].name}</b><span class="dr-bar"><i style="width:${p ?? 0}%" class="${p == null ? '' : p >= 75 ? 'g' : p >= 50 ? 'm' : 'r'}"></i></span><em>${p == null ? 'New' : `${p}%`}</em></button>`; };
root.addEventListener('click', (e) => { const b = e.target.closest('[data-run], [data-pattern]'); if (!b) return; if (b.dataset.pattern) openPattern(b.dataset.pattern); else if (b.dataset.run === 'mine') mine(); else start(b.dataset.run); });

async function ready() {
  const my = run += 1; app.classList.add('in-lesson'); root.innerHTML = '<div class="sc-end"><p>Getting the puzzles...</p></div>'; engine.ready().catch(() => {});
  try { await puzzles(); return my === run; } catch { if (my === run) { root.innerHTML = '<div class="sc-end"><h2>No puzzles yet</h2><p>They need a connection the first time.</p><div class="sc-btns"><button class="sc-btn primary">Back</button></div></div>'; root.querySelector('button').onclick = renderHome; } return false; }
}
async function start(kind, front) {
  if (!(await ready())) return; const d = D();
  if (kind === 'rush') { rush(); return; } if (kind === 'fast') { paced(); return; } if (kind === 'trap') { trap(); return; } if (kind === 'ahead') { seeAhead(); return; } if (kind === 'fix') { fix(front); return; } if (kind === 'check') { checkup(); return; }
  if (kind === 'again') { play({ name: 'Missed ones', items: due().slice(0, 12).map((id) => byId.get(id)), weight: 0 }); return; }
  play({ name: 'Daily mix', items: dailySet(), weight: 1, before: d.rating });
}
export async function openPattern(t) {
  if (!(await ready())) return; const p = PATTERNS[t], s = D().pat[t]; run += 1; top();
  root.innerHTML = `<div class="sc-lesson"><header class="sc-head"><button class="sc-x" aria-label="Back to all drills">${CROSS}</button><b>${p.name}</b></header>
    <div class="sc-idea"><div><b>Look for</b><p>${p.look}</p></div><div><b>Why it works</b><p>${p.why}</p></div><div class="c"><b>Watch out</b><p>${p.care}</p></div></div>
    <p class="dr-stat">${s ? `${pct(s)}% right so far.` : 'You have not drilled this one yet.'}</p><div class="sc-btns"></div></div>`;
  el('sc-x').onclick = home; buttons(['Drill 8 of these', () => { const d = D(), skip = new Set(); play({ name: p.name, items: Array.from({ length: 8 }, (_, i) => near(d.rating - 200 + i * 45, { pattern: t, skip })).filter(Boolean), weight: 0.5, before: d.rating, pattern: t }); }, 'primary']);
}
window.openDrill = (t) => { window.showDrills?.(); if (PATTERNS[t]) openPattern(t); };
window.openFix = (game) => { window.showDrills?.(); start('fix', game ? [game] : []); };
window.openMyGames = () => { window.showDrills?.(); mine(); };
window.drillBoard = () => { const w = root.querySelector('.sc-wrap'); if (w && app.classList.contains('in-lesson')) B3.attach(w); else renderHome(); };
const home = () => { renderHome(); top(); };

// ---------- a puzzle screen ----------
const say = (t) => { el('sc-line').textContent = t; }, more = (h) => { el('sc-more').innerHTML = h || ''; };
const note = (t, kind = '') => { const n = el('sc-note'); n.textContent = t || ''; n.className = `sc-note ${kind}`; };
function buttons(...items) { const box = el('sc-btns'); box.innerHTML = ''; for (const [text, fn, cls] of items) { const b = document.createElement('button'); b.className = `sc-btn ${cls || ''}`; b.textContent = text; b.onclick = fn; box.append(b); } }
function screen(name, dots) {
  top(); root.innerHTML = `<div class="sc-lesson"><header class="sc-head"><button class="sc-x" aria-label="Stop and go back">${CROSS}</button><b>${name}</b><span class="dr-side"></span><button class="sc-view"></button></header>
    ${dots ? `<div class="sc-bar">${'<i></i>'.repeat(dots)}</div>` : '<div class="dr-time"><i></i></div>'}<div class="sc-say short"><p class="sc-line" aria-live="polite"></p></div><div class="sc-stage"></div>
    <div class="sc-foot"><p class="sc-note" aria-live="polite"></p><div class="sc-btns"></div><div class="sc-more"></div></div></div>`;
  viewButton(el('sc-view')); el('sc-x').onclick = home;
}
const dot = (i, cls) => { const b = root.querySelectorAll('.sc-bar i'); b[i]?.classList.add(...cls.split(' ')); b.forEach((x, k) => x.classList.toggle('now', k === i && cls === 'now')); };
const side = (pz) => (pz.fen.split(' ')[1] === 'w' ? 'b' : 'w'), WHO = { w: 'White', b: 'Black' };

function play(s) {
  let i = 0, right = 0; const missed = []; if (!s.items.length) { home(); return; } screen(s.name, s.items.length);
  const go = () => {
    const my = run += 1, live = () => my === run, pz = s.items[i], me = side(pz); dot(i, 'now'); more(''); note(''); say(`You are ${WHO[me]}. He just moved. Find the best answer.`); el('dr-side').textContent = s.weight ? D().rating.toLocaleString('en-US') : '';
    const B = makeBoard(el('sc-stage'), me === 'b'), before = D().rating;
    solve({ B, pz, live, note, buttons, onDone: ({ clean }) => {
      const change = record(pz, clean, s.weight); if (clean) right += 1; else missed.push(pz); dot(i, clean ? 'on p' : 'on p miss'); el('dr-side').textContent = s.weight ? D().rating.toLocaleString('en-US') : '';
      note(`${clean ? 'Right on the first try.' : 'You will see this one again.'}${s.weight && D().rating !== before ? ` ${change > 0 ? '+' : ''}${change}` : ''}`, clean ? 'good' : ''); more(whyCard(pz, true)); i += 1;
      buttons([i < s.items.length ? 'Next' : 'Finish', i < s.items.length ? () => { top(); go(); } : end, 'primary']);
    } });
  };
  const end = () => {
    run += 1; top(); const d = D(), diff = s.before != null ? d.rating - s.before : 0, names = [...new Set(missed.map(mainPattern))];
    root.querySelector('.sc-lesson').innerHTML = `<div class="sc-end"><div class="sc-badge ${right === s.items.length ? '' : 'no'}">${right === s.items.length ? CHECK : `${right}/${s.items.length}`}</div><h2>${right === s.items.length ? 'All of them' : `${right} on the first try`}</h2>
      <p>${s.weight ? `Rating ${d.rating.toLocaleString('en-US')}${diff ? ` (${diff > 0 ? '+' : ''}${diff})` : ''}. ` : ''}${names.length ? `Missed: ${names.map((t) => PATTERNS[t].name.toLowerCase()).join(', ')}. They come back tomorrow.` : ''}</p><div class="sc-btns"></div></div>`;
    buttons([s.pattern ? 'Eight more' : 'Go again', () => (s.pattern ? openPattern(s.pattern) : start(s.name === 'Missed ones' && !due().length ? 'daily' : s.name === 'Missed ones' ? 'again' : 'daily')), 'primary'], ...(names[0] && !s.pattern ? [[`Drill: ${PATTERNS[names[0]].name}`, () => openPattern(names[0])]] : []), ['All drills', home]);
  };
  go();
}

// Today's checkup: look, decide, solve. The same ten questions all day.
function checkup() {
  // What the set is made from is kept from the first time he opens it, so it stays the same all day.
  const now = today(), before = yesterday(); if (D().checkFrom?.day !== now) save((x) => { x.checkFrom = { day: now, rating: x.rating, weak: weak().slice(0, 2), seen: x.seen.slice(-200) }; });
  const items = CU.make(now, { list, ...D().checkFrom }), marks = [], missed = []; let i = 0;
  screen("Today's checkup", items.length);
  const on = (ok) => { marks[i] = ok; dot(i, ok ? 'on p' : 'on p miss'); i += 1; buttons([i < items.length ? 'Next' : 'Finish', i < items.length ? () => { top(); go(); } : end, 'primary']); };
  const go = () => {
    const my = run += 1, live = () => my === run, x = items[i]; dot(i, 'now'); more(''); note(''); buttons(); el('dr-side').textContent = `${i + 1} of ${items.length}`;
    if (x.kind === 'look') { looking(x.step, live, on); return; }
    if (x.kind === 'any') { deciding(x, live, on); return; }
    const pz = x.pz, me = side(pz); say(`You are ${WHO[me]}. He just moved. Find the best answer.`);
    solve({ B: makeBoard(el('sc-stage'), me === 'b'), pz, live, note, buttons, onDone: ({ clean }) => { record(pz, clean, 0); if (!clean) missed.push(pz); note(clean ? 'Right on the first try.' : 'You will see this one again.', clean ? 'good' : ''); more(whyCard(pz, true)); on(clean); } });
  };
  const looking = (s, open, done) => {
    const c = load(s.fen), pieces = s.right.every((q) => c.get(q)), got = new Set(), B = makeBoard(el('sc-stage'), c.turn() === 'b'); let bad = 0; B.set(c); say(s.say); if (s.right.length > 1) note(`0 of ${s.right.length}`);
    B.input = { floor: !pieces, tap(q) {
      if (!open() || got.has(q)) return; if (pieces && !c.get(q)) { note('Tap a piece.'); return; }
      if (!s.right.includes(q)) { bad += 1; B.mark('no', [q]); B.shake(q); note(s.no, 'bad'); if (bad > 2) B.mark('yes', s.right); return; }
      got.add(q); B.mark('yes', [q]); if (got.size < s.right.length) { note(`${got.size} of ${s.right.length}`, 'good'); return; } B.input = null; note(s.ok, 'good'); done(!bad);
    } };
  };
  const deciding = ({ pz, fen }, open, done) => {
    const c = load(pz ? pz.fen : fen); if (pz) c.move({ from: pz.moves[0].slice(0, 2), to: pz.moves[0].slice(2, 4), promotion: pz.moves[0][4] }); const me = c.turn(), B = makeBoard(el('sc-stage'), me === 'b'); B.set(c);
    say(`You are ${WHO[me]}. Is there a trick here for you? Look at checks, takes and threats first.`);
    const answer = (yes) => {
      if (!open()) return; const ok = yes === !!pz;
      if (!pz) { note(ok ? 'Right. Nothing wins by force.' : 'No. Nothing wins by force here.', ok ? 'good' : 'bad'); more('<div class="sc-why"><p><b>So what do you play?</b>First look at what he wants. Then find your worst piece and give it a better square. Most moves in a game are like this one.</p></div>'); done(ok); return; }
      say(ok ? 'Yes, there is. Now find it.' : 'There is one. Find it.'); note('');
      solve({ B, pz, live: open, note, buttons, onDone: ({ clean }) => { record(pz, ok && clean, 0); if (!ok || !clean) missed.push(pz); note(ok && clean ? 'You saw it, and you found it.' : ok ? 'You felt it was there. That is half of it.' : 'You will see this one again.', ok && clean ? 'good' : ''); more(whyCard(pz, true)); done(ok && clean); } });
    };
    buttons(['Yes, something is there', () => answer(true), 'pick'], ['No, play a normal move', () => answer(false), 'pick']);
  };
  const end = () => {
    run += 1; top(); const right = marks.filter(Boolean).length, of = items.length; save((x) => { x.check = CU.result(x.check, { day: now, yesterday: before, right, of }); });
    const c = D().check, part = (k) => { const at = items.map((x, n) => [x.kind, marks[n]]).filter(([t]) => t === k); return `${at.filter(([, m]) => m).length} of ${at.length}`; }, low = ['look', 'any', 'puzzle'].map((k) => [k, items.filter((x, n) => x.kind === k && !marks[n]).length / items.filter((x) => x.kind === k).length]).sort((a, b) => b[1] - a[1])[0];
    const tip = !low[1] ? 'All of it. Tomorrow gets a little harder as your rating climbs.' : { look: 'Looking cost you the most today. Do one lesson from See the board before your next game.', any: 'Deciding cost you the most today. Before you hunt for a trick, find the sign: a loose piece, an open king, two big pieces on one line.', puzzle: 'The puzzles cost you the most today. Say his best answer to yourself before you touch the piece.' }[low[0]];
    root.querySelector('.sc-lesson').innerHTML = `<div class="sc-end"><div class="sc-badge ${right === of ? '' : 'no'}">${right === of ? CHECK : `${right}/${of}`}</div><h2>${right === of ? 'All of them' : `${right} of ${of}`}</h2><p>Looking: ${part('look')}. Deciding: ${part('any')}. Solving: ${part('puzzle')}.${c.streak > 1 ? ` ${c.streak} days in a row.` : ''}</p><p>${tip}</p><div class="sc-btns"></div></div>`;
    const blind = items.find((x, n) => x.kind === 'look' && !marks[n]), next = (low[0] === 'look' && blind && CU.lessonOf(blind.step)) || lessonsFor(missed.map(mainPattern), 1)[0] || (blind && CU.lessonOf(blind.step));
    buttons(...(missed.length ? [[`See the ${missed.length === 1 ? 'one' : missed.length} you missed`, () => play({ name: 'Missed ones', items: missed, weight: 0 }), 'primary']] : [['Daily mix', () => start('daily'), 'primary']]), ...(next ? [[`Lesson: ${next.name}`, () => window.openSchool(next.id)]] : []), ['All drills', home]);
  };
  go();
}
// Lessons he has not done yet that teach these patterns, one for each pattern, in that order.
const lessonsFor = (patterns, max = 3) => (window.schoolFor ? window.schoolFor([...new Set(patterns)]) : []).slice(0, max);

// Three minutes, three misses. It starts easy and climbs.
function rush() {
  let score = 0, wrong = 0, left = RUSH, want = 420, over = false; const skip = new Set(), missed = []; screen('Quick eyes'); const bar = el('dr-time').firstChild, stop = () => { over = true; clearInterval(clock); };
  const show = () => { bar.style.width = `${(left / RUSH) * 100}%`; bar.classList.toggle('low', left <= 30); el('dr-side').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; };
  const end = () => {
    if (over) return; stop(); run += 1; top(); const best = D().rush; if (score > best) save((d) => { d.rush = score; });
    root.querySelector('.sc-lesson').innerHTML = `<div class="sc-end"><div class="sc-badge no">${score}</div><h2>${score > best ? 'New best' : `${score} solved`}</h2><p>${wrong >= 3 ? 'Three misses.' : 'Time.'} ${score > best ? '' : `Your best is ${best}. `}The first look is always the same: checks, captures, threats.</p><div class="sc-btns"></div></div>`;
    buttons(['Go again', () => { app.classList.add('in-lesson'); rush(); }, 'primary'], ...(missed.length ? [[`See the ${missed.length === 1 ? 'one' : missed.length} you missed`, () => play({ name: 'Missed ones', items: missed, weight: 0 })]] : []), ['All drills', home]);
  };
  const go = () => {
    const my = run += 1, live = () => my === run && !over, pz = near(want, { short: true, skip }); if (!pz) { end(); return; } const me = side(pz), B = makeBoard(el('sc-stage'), me === 'b'); say(`You are ${WHO[me]}. ${score} solved${wrong ? `, ${wrong} missed` : ''}.`);
    solve({ B, pz, live, note, buttons, fast: true, onDone: ({ clean }) => { record(pz, clean, 0); if (clean) { score += 1; want += want < 1000 ? 45 : 30; } else { wrong += 1; missed.push(pz); } if (wrong >= 3) end(); else go(); } });
  };
  clearInterval(clock); show(); clock = setInterval(() => { left -= 1; show(); if (left <= 0) end(); }, 1000); go();
}

// The pace of a 10-minute game: 15 seconds for each of your moves, in the positions that come up all the time.
const PACE = ['hangingPiece', 'mateIn1', 'fork', 'defensiveMove', 'backRankMate', 'hangingPiece', 'pin', 'mateIn1', 'trappedPiece', 'fork', 'mateIn2', 'hangingPiece'];
function paced() {
  const d = D(), skip = new Set(), items = PACE.map((t, i) => near(Math.max(500, d.rating - 300 + i * 20), { pattern: t, short: true, skip })).filter(Boolean), missed = [], took = [];
  let i = 0, right = 0, slow = 0; if (!items.length) { home(); return; } screen('15 seconds a move', items.length); clearInterval(clock);
  const secs = (n) => { el('dr-side').textContent = `${Math.max(0, Math.ceil(n))} s`; el('dr-side').classList.toggle('low', n <= 5); };
  const go = () => {
    const my = run += 1, live = () => my === run, pz = items[i], me = side(pz), all = MOVE * (pz.moves.length / 2), B = makeBoard(el('sc-stage'), me === 'b'), t0 = Date.now() + 600; dot(i, 'now'); more(''); note(''); buttons(); secs(all);
    say(`You are ${WHO[me]}. He just moved. ${pz.moves.length > 2 ? `Two moves, ${all} seconds.` : `${all} seconds.`}`);
    const next = () => { i += 1; if (i < items.length) { top(); go(); } else end(); };
    const stop = (ok, text) => { clearInterval(clock); record(pz, ok, 0); dot(i, ok ? 'on p' : 'on p miss'); if (!ok) missed.push(pz); note(text, ok ? 'good' : 'bad'); more(whyCard(pz)); buttons([i + 1 < items.length ? 'Next' : 'Finish', next, 'primary']); };
    clearInterval(clock); clock = setInterval(() => {
      if (!live()) { clearInterval(clock); return; } const left = all - (Date.now() - t0) / 1000; secs(Math.min(all, left)); if (left > 0) return;
      run += 1; slow += 1; B.input = null; B.select(null); const c = load(pz.fen); for (const u of pz.moves.slice(0, 1)) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined }); B.set(c); B.clear('last', 'yes'); B.arrow(pz.moves[1].slice(0, 2), pz.moves[1].slice(2, 4), 'good'); stop(false, 'Time. This was the move.');
    }, 200);
    solve({ B, pz, live, note, buttons, fast: true, onDone: ({ clean }) => { const s = Math.max(1, Math.round((Date.now() - t0) / 1000)); if (clean) { right += 1; took.push(s / (pz.moves.length / 2)); } stop(clean, clean ? `Right, in ${s} second${s === 1 ? '' : 's'}.` : 'Not that one. The arrow showed the move.'); } });
  };
  const end = () => {
    clearInterval(clock); run += 1; top(); const best = D().fast, avg = took.length ? Math.round(took.reduce((a, b) => a + b, 0) / took.length) : 0; if (right > best) save((x) => { x.fast = right; });
    const tip = slow > items.length - right - slow && slow ? 'You ran out of time more often than you were wrong. Look at checks first, then at what he left standing, and trust it.' : right < items.length && avg <= 5 ? 'You were fast, and that cost you some. You have 15 seconds. Use five more of them for one look at his answer.' : 'Checks first, then what he left standing. Then one look at his answer, and go.';
    root.querySelector('.sc-lesson').innerHTML = `<div class="sc-end"><div class="sc-badge ${right === items.length ? '' : 'no'}">${right === items.length ? CHECK : `${right}/${items.length}`}</div><h2>${right > best ? 'New best' : `${right} in time`}</h2><p>${avg ? `About ${avg} second${avg === 1 ? '' : 's'} a move when you got it. ` : ''}${slow ? `Out of time ${slow === 1 ? 'once' : `${slow} times`}. ` : ''}${tip}</p><div class="sc-btns"></div></div>`;
    buttons(['Go again', () => { app.classList.add('in-lesson'); paced(); }, 'primary'], ...(missed.length ? [[`See the ${missed.length === 1 ? 'one' : missed.length} you missed`, () => play({ name: 'Missed ones', items: missed, weight: 0 })]] : []), ['All drills', home]);
  };
  go();
}

// The moves are told in words and nothing moves. He taps the last square. No clock, three misses, and it climbs.
function seeAhead() {
  let score = 0, wrong = 0, want = 600; const skip = new Set(), missed = []; screen('See ahead');
  const next = () => {
    const deep = score >= 8 && score % 2 ? 3 : 2, pool = list.filter((p) => !skip.has(p.id) && p.moves.length >= deep * 2).sort((a, b) => Math.abs(a.r - want) - Math.abs(b.r - want)).slice(0, 120);
    for (let i = pool.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    for (const pz of pool) { const a = ahead(pz, deep); if (a && !'kp'.includes(a.piece) && (a.mate || (a.took && a.took !== 'p')) && load(a.fen).board().flat().filter(Boolean).length >= 10) { skip.add(pz.id); return { pz, a }; } } return null;
  };
  const go = () => {
    const my = run += 1, live = () => my === run, q = next(); if (!q) { end(); return; } const { pz, a } = q; let c = load(a.fen); const me = c.turn(), B = makeBoard(el('sc-stage'), me === 'b'), men = !!c.get(a.right[0]);
    B.set(c); if (c.isCheck()) B.mark('check', [kingAt(c, me)]); say(`You are ${WHO[me]}. ${a.say}`); note(''); more(''); buttons(); el('dr-side').textContent = `${score} right`;
    B.input = { floor: !men, async tap(sq) {
      if (men && !c.get(sq)) { note('Tap a piece.'); return; } B.input = null; const ok = sq === a.right[0]; if (ok) { score += 1; want += want < 1100 ? 70 : 40; } else { wrong += 1; want = Math.max(500, want - 60); missed.push(pz); B.mark('no', [sq]); }
      B.mark('yes', a.right); el('dr-side').textContent = `${score} right`; note(ok ? okFor(a) : `${okFor(a).replace('Right. The', 'It was the')} Watch.`, ok ? 'good' : 'bad'); await wait(ok ? 500 : 1100);
      for (const m of a.then) { if (!live()) return; B.clear('yes', 'no', 'check'); B.slide(c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] || undefined })); if (c.isCheck()) B.mark('check', [kingAt(c, c.turn())]); await wait(750); }
      if (live()) buttons([wrong >= 3 ? 'Finish' : 'Next', wrong >= 3 ? end : () => { top(); go(); }, 'primary']);
    } };
  };
  const end = () => {
    run += 1; top(); const best = D().ahead; if (score > best) save((x) => { x.ahead = score; });
    root.querySelector('.sc-lesson').innerHTML = `<div class="sc-end"><div class="sc-badge no">${score}</div><h2>${score > best ? 'New best' : `${score} right`}</h2><p>${score > best ? '' : `Your best is ${best}. `}${score < 8 ? 'Go slower. After each move in your head, ask what left its square, and what it guarded there.' : 'From eight on, every second one is three moves deep. That is what strong players do all game.'}</p><div class="sc-btns"></div></div>`;
    buttons(['Go again', () => { app.classList.add('in-lesson'); seeAhead(); }, 'primary'], ...(missed.length ? [['Play the ones you missed', () => play({ name: 'Missed ones', items: missed, weight: 0 })]] : []), ['All drills', home]);
  };
  go();
}

// His own blunders: see what went wrong, go back, and find something better. Then puzzles of the same kind.
function fix(front = []) {
  const d = D(), skip = new Set(), own = BL.due(getStore().blunders, Date.now(), front).slice(0, 6), k = BL.kinds(getStore().mistakes), t = k.length ? k : ['hangingPiece', 'defensiveMove', 'fork'], items = own.map((b) => ({ b }));
  for (let i = 0; items.length < Math.max(6, own.length + 3); i += 1) { const pz = near(d.rating - 200 + i * 40, { pattern: t[i % t.length], skip }); if (!pz) break; items.push({ pz }); }
  let i = 0, right = 0; screen('Fix your blunders', items.length);
  const on = (ok) => { if (ok) right += 1; dot(i, ok ? 'on p' : 'on p miss'); i += 1; buttons([i < items.length ? 'Next' : 'Finish', i < items.length ? () => { top(); go(); } : end, 'primary']); };
  const go = () => {
    const my = run += 1, live = () => my === run, { b, pz } = items[i]; dot(i, 'now'); more(''); note('');
    if (b) { replay(b, live, (ok) => { update((s) => { s.blunders = BL.result(s.blunders, b.id, ok, Date.now()); }); on(ok); }); return; }
    const me = side(pz); say(`Same kind of mistake, new position. You are ${WHO[me]}. He just moved. Find the best answer.`);
    solve({ B: makeBoard(el('sc-stage'), me === 'b'), pz, live, note, buttons, onDone: ({ clean }) => { record(pz, clean, 0.5); note(clean ? 'Right on the first try.' : 'You will see this one again.', clean ? 'good' : ''); more(whyCard(pz, true)); on(clean); } });
  };
  const end = () => {
    run += 1; top(); const left = BL.due(getStore().blunders, Date.now()).length, learn = lessonsFor(k, 1);
    root.querySelector('.sc-lesson').innerHTML = `<div class="sc-end"><div class="sc-badge ${right === items.length ? '' : 'no'}">${right === items.length ? CHECK : `${right}/${items.length}`}</div><h2>${right === items.length ? 'All fixed' : `${right} on the first try`}</h2><p>${own.length ? 'Your own positions come back tomorrow, then after three days and a week, until they stick. ' : ''}In every game, ask it before you let go of the piece: what can he take, and what can he check?</p><div class="sc-btns"></div></div>`;
    buttons(left ? ['The rest of them', () => { app.classList.add('in-lesson'); fix(front); }, 'primary'] : ['Would you play it?', () => { app.classList.add('in-lesson'); trap(); }, 'primary'], ...(learn[0] ? [[`Lesson: ${learn[0].name}`, () => window.openSchool(learn[0].id)]] : []), ['All drills', home]);
  };
  go();
}
function replay(b, live, done) {
  let chess = load(b.fen), misses = 0, hints = 0, shown = false; const me = chess.turn(), B = makeBoard(el('sc-stage'), me === 'b'), first = !b.it.seen && !!b.u, against = b.foe ? ` against ${b.foe}` : '';
  const red = () => { B.clear('check'); if (chess.isCheck()) B.mark('check', [kingAt(chess, chess.turn())]); }, mv = (u) => { const m = chess.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined }); B.slide(m); red(); return m; };
  const back = () => { chess = load(b.fen); B.set(chess); B.clear('last', 'yes'); B.arrow(); red(); };
  const best = load(b.fen).move({ from: b.best.slice(0, 2), to: b.best.slice(2, 4), promotion: b.best[4] || undefined });
  const card = () => more(`<div class="sc-why"><p><b>What went wrong${b.san ? `: ${b.san}` : ''}</b>${/engine/i.test(b.head) ? BL.hush(b) : `${b.head} ${b.why}`}</p><p><b>Better: ${best.san}</b>${b.more || 'It keeps your pieces safe and gives him nothing.'}</p><p><b>Next time</b>Before you let go of a piece, look at every check and every capture he will have.</p></div>`);
  const finish = (text) => { B.input = null; B.select(null); B.clear('yes'); const ok = !misses && !hints && !shown; card(); done(ok); note(text || (ok ? 'That is it. You fixed it.' : 'That is the one. It comes back tomorrow.'), 'good'); };
  const idle = () => buttons([hints || misses ? 'Another hint' : 'Hint', tip], ...(misses || hints > 1 ? [['Show me', reveal]] : []));
  function tip() { hints += 1; if (hints === 1) note('First find his threat. What can he take next, and what can he check?'); else if (hints === 2) { note(`Look at your ${NAME[best.piece]} on ${best.from}.`); B.mark('yes', [best.from]); } else { note('This one.'); B.arrow(best.from, best.to, 'good'); } idle(); }
  async function reveal() { shown = true; B.input = null; buttons(); note(''); back(); await wait(500); if (!live()) return; mv(b.best); await wait(700); if (live()) finish(); }
  function arm() {
    say(first ? `Now you. You are ${WHO[me]}. Find a better move.` : `From your game${against}. You are ${WHO[me]}, and you went wrong here. Find a better move.`);
    B.input = { dots: true, mine: (sq) => chess.get(sq)?.color === me, moves: (sq) => legal(chess, sq), empty() { note('Tap one of your pieces first.'); }, go(a, z) {
      const all = legal(chess, a).filter((x) => x.to === z); if (!all.length) { B.shake(a); B.select(a, true); note(chess.isCheck() ? 'You are still in check.' : 'It cannot go there.', 'bad'); return; }
      if (all.length > 1) { B.input = null; B.select(null); note('Turn it into what?'); buttons(...['q', 'r', 'b', 'n'].map((x) => [NAME[x][0].toUpperCase() + NAME[x].slice(1), () => attempt(a + z + x), 'pick'])); return; } attempt(uci(all[0]));
    } }; idle();
  }
  async function attempt(u) {
    B.input = null; B.select(null); B.arrow(); B.clear('yes'); note(''); buttons(); mv(u); if (u === b.best || chess.isCheckmate()) { finish(); return; }
    const again = ['Try again', () => { back(); note(''); arm(); }, 'primary'], same = u === b.u && b.reply; if (!same) note('Let me see what he does about that.');
    const w = same ? { reply: b.reply, text: `That is the move from the game. ${BL.hush(b)}` } : await whyNot(b.fen, u, b.best); if (!live()) return;
    if (!same && (w.fine || (w.loss != null && w.loss < 80))) { finish(`Yes, that works. ${best.san} was the strongest.${misses || hints || shown ? '' : ' You fixed it.'}`); return; }
    misses += 1; await wait(200); if (!live()) return; if (w.reply) mv(w.reply); note(w.text, 'bad'); buttons(['Show me', reveal], again);
  }
  async function watchIt() {
    say(`From your game${against}. You are ${WHO[me]}, and you played ${b.san}. Watch what it let him do.`); buttons(); back(); await wait(900); if (!live()) return; mv(b.u); await wait(900); if (!live()) return;
    if (b.reply) { mv(b.reply); B.arrow(b.reply.slice(0, 2), b.reply.slice(2, 4), 'bad'); } note(BL.hush(b), 'bad'); buttons(['See it again', watchIt], ['Go back and fix it', () => { back(); note(''); arm(); }, 'primary']);
  }
  B.set(chess); red(); if (first) watchIt(); else arm();
}

// ---------- his real games ----------
const G = () => ({ site: 'chesscom', name: '', also: [], seen: [], ...getStore().mygames });
const saveG = (f) => update((s) => { const g = G(); f(g); s.mygames = g; });
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const TROUBLE = { net: 'No connection to the site. Check your internet and try again.', name: 'No player with that name. Check the spelling, and which site it is.', busy: 'The site is not answering right now. Try again in a minute, or paste a game below.' };
const AT_ONCE = 5, day = (t) => (t ? new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '');
const frame = (title, body) => { top(); app.classList.add('in-lesson'); root.innerHTML = `<div class="sc-lesson"><header class="sc-head"><button class="sc-x" aria-label="Back to all drills">${CROSS}</button><b>${title}</b></header>${body}</div>`; el('sc-x').onclick = home; };
const versus = (g) => { const f = MG.foeOf(g, g.me); return `${esc(f.name)}${f.elo ? ` (${f.elo})` : ''}`; };

function mine(trouble = '', pasted = '') {
  const my = run += 1, g = G(); let site = g.site;
  frame('Check my real games', `<p class="mg-lead">I look at every move you made and keep the biggest mistakes as drills.</p>
    <div class="mg-sites" role="group" aria-label="Where you play">${Object.entries(MG.SITES).map(([k, n]) => `<button data-site="${k}">${n}</button>`).join('')}</div>
    <form class="mg-form"><label for="mg-name">Your username</label><input id="mg-name" type="text" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="search" value="${esc(g.name)}">
      <button class="sc-btn primary">Find my games</button></form><p class="mg-note" role="status">${esc(trouble)}</p>
    <p class="mg-small">It reads public games only. No password, and nothing is posted.</p>
    <details class="mg-paste"${pasted ? ' open' : ''}><summary>Paste a game instead</summary><p class="mg-small">On the site, open the game, tap Share, and copy the PGN. That is the list of moves.</p><textarea rows="5" aria-label="Paste the PGN here">${esc(pasted)}</textarea><button class="sc-btn">Check this game</button></details>`);
  const marks = () => root.querySelectorAll('[data-site]').forEach((b) => { b.classList.toggle('on', b.dataset.site === site); b.setAttribute('aria-pressed', b.dataset.site === site); }); marks();
  el('mg-sites').onclick = (e) => { const b = e.target.closest('[data-site]'); if (b) { site = b.dataset.site; marks(); } };
  const note = (t) => { el('mg-note').textContent = t; };
  el('mg-form').onsubmit = async (e) => {
    e.preventDefault(); const input = root.querySelector('#mg-name'), name = MG.cleanName(input.value), go = el('mg-form').querySelector('button'); if (!name) { note('Type your username first.'); return; } input.blur(); go.disabled = true; note('Getting your games...');
    try { const games = await MG.recent(site, name); if (my !== run) return; saveG((x) => { x.site = site; x.name = name; }); if (!games.length) { note('That player is there, but has no finished games in the last months.'); go.disabled = false; return; } choose(games); } catch (err) { if (my === run) { note(TROUBLE[err.code] || TROUBLE.busy); go.disabled = false; } }
  };
  el('mg-paste').querySelector('button').onclick = () => { const text = el('mg-paste').querySelector('textarea').value, games = MG.fromText(text); if (!games.length) { note('I cannot read that as a game. Copy the whole PGN, with the moves.'); el('mg-note').scrollIntoView({ block: 'center' }); return; } sides(games.slice(0, 10)); };
}
// A pasted game does not say which side he was. Ask once for each name, and remember it.
function sides(games) {
  run += 1; const g = G(); for (const x of games) x.me ||= MG.sideOf(x, [g.name, ...g.also]); const x = games.find((y) => !y.me); if (!x) { check(games); return; }
  frame('Which one were you?', '<p class="mg-lead">So I check your moves and not his.</p><div class="sc-btns"></div>');
  const pick = (c, name) => () => { x.me = c; if (name && !/^(white|black|me|you|\?+)$/i.test(name)) saveG((s) => { s.also = [...new Set([...s.also, name])].slice(-6); }); sides(games); };
  buttons([`White${x.white ? `: ${x.white}` : ''}`, pick('w', x.white), 'pick'], [`Black${x.black ? `: ${x.black}` : ''}`, pick('b', x.black), 'pick']);
}
function choose(games) {
  run += 1; const seen = new Set(G().seen), fresh = games.filter((g) => !seen.has(g.id)).slice(0, AT_ONCE), n = fresh.length;
  frame('Your newest games', `<div class="sc-btns"></div><p class="mg-small">${n ? 'About 10 to 20 seconds a game. Or tap one game to check only that one.' : 'You checked all of these. Tap one to check it again.'}</p>
    <div class="mg-list">${games.map((g, i) => { const o = MG.outcome(g, g.me); return `<button data-game="${i}"><b class="${o.toLowerCase().split(' ')[0]}">${o}</b><span>${versus(g)}</span><i>${[g.speed, day(g.at), seen.has(g.id) ? 'checked' : ''].filter(Boolean).join(' · ')}</i></button>`; }).join('')}</div>`);
  buttons(...(n ? [[n === 1 ? 'Check newest' : `Check newest ${n}`, () => check(fresh), 'primary']] : []), ['Change name', () => mine()]);
  el('mg-list').onclick = (e) => { const b = e.target.closest('[data-game]'); if (b) check([games[+b.dataset.game]]); };
}
async function check(games) {
  const my = run += 1, live = () => my === run, found = [], done = []; let lock = null; navigator.wakeLock?.request('screen').then((l) => { if (live()) lock = l; else l.release(); }).catch(() => {});
  frame(games.length === 1 ? 'Checking your game' : 'Checking your games', '<div class="mg-run"><p class="mg-lead" aria-live="polite"></p><div class="dr-road"><i style="width:2%"></i></div><p class="mg-small">Keep this open. Every finished game is saved, so you can stop when you like.</p></div><div class="sc-btns"></div>'); let stop = false; buttons(['Stop here', () => { stop = true; el('sc-btns').innerHTML = ''; }]);
  const bar = root.querySelector('.mg-run i'); let failed = false;
  for (const [i, g] of games.entries()) {
    if (stop) break; el('mg-lead').innerHTML = `${games.length > 1 ? `Game ${i + 1} of ${games.length}. ` : ''}Against ${versus(g)}.${found.length ? ` ${found.length} big ${found.length === 1 ? 'mistake' : 'mistakes'} so far.` : ''}`;
    let r; try { r = await MG.scan(g, g.me, (fen, o) => engine.analyze(fen, o), { live: () => live() && !stop, progress: (x) => { if (live()) bar.style.width = `${Math.max(2, ((i + x) / games.length) * 100)}%`; } }); } catch { failed = true; break; }
    if (!live()) { lock?.release(); return; } if (!r) break; done.push(g);
    update((s) => { for (const { no, ply, sec, kind, grade: _, ...b } of r) BL.add(s.blunders, b); }); for (const b of r) if (b.tag) recordMistake(b.tag, g.id, b.ply); saveG((s) => { s.seen = [...s.seen.filter((x) => x !== g.id), g.id].slice(-300); }); found.push(...r);
  }
  lock?.release(); if (!live()) return; if (!done.length) { mine(failed ? 'The engine stopped. Close other apps and try again.' : ''); return; } found.sort((a, b) => b.size - a.size); report(found, done);
}
function report(found, games) {
  run += 1; const h = MG.habits(found), n = found.length, g = games.length, front = games.map((x) => x.id), of = `${g} ${g === 1 ? 'game' : 'games'}`, n2 = {}, why = {}; for (const b of found) { const t = TAG_PATTERN[b.tag]; if (!t) continue; n2[t] = (n2[t] || 0) + 1; why[t] ||= `Move ${b.no}: ${TAG_INFO[b.tag]?.label || PATTERNS[t].name.toLowerCase()}`; } const learn = lessonsFor(Object.keys(n2).sort((a, b) => n2[b] - n2[a]));
  frame('What I found', `<p class="mg-count"><b>${n}</b> big ${n === 1 ? 'mistake' : 'mistakes'} in ${of}</p>${n ? '' : '<p class="mg-lead">No big ones. That is a clean set. Check some more, or play the daily mix.</p>'}
    ${h.list.length ? `<div class="sc-idea"><div><b>What went wrong most</b>${h.list.map((x) => `<p>${x.text}${x.n > 1 ? `: ${x.n} times` : ''}</p>`).join('')}</div>${h.fast > 1 && h.fast * 4 >= h.timed ? `<div class="c"><b>Slow down</b><p>${h.fast} of ${h.timed} were played in ${MG.HURRY} seconds or less. Look at his checks and captures first.</p></div>` : ''}</div>` : ''}<div class="sc-btns mg-go"></div>
    ${learn.length ? `<h3 class="sc-part">Lessons for this</h3><div class="mg-learn">${learn.map((l) => `<button data-learn="${l.id}"><b>${esc(l.name)}</b><span>${esc(why[l.key])}</span></button>`).join('')}</div>` : ''}
    ${n ? `<h3 class="sc-part">Biggest first</h3><ol class="mg-found">${found.map((b) => `<li><b>Move ${b.no}: ${esc(b.san)}</b><span>${esc(BL.hush(b))}</span><i>against ${esc(b.foe)}${b.sec != null ? `, ${b.sec < 1 ? 'under a second' : `${Math.round(b.sec)} ${Math.round(b.sec) === 1 ? 'second' : 'seconds'}`}` : ''}</i></li>`).join('')}</ol>` : ''}`);
  buttons(...(n ? [[n === 1 ? 'Drill it now' : 'Drill them now', () => start('fix', front), 'primary']] : []), ['More games', () => mine()], ...(n ? [] : [['All drills', home]]));
  if (learn.length) el('mg-learn').onclick = (e) => { const b = e.target.closest('[data-learn]'); if (b) window.openSchool(b.dataset.learn); };
}

// Someone is about to play a move. Good, or a mistake? Then play the answer that proves it.
function trap() {
  const d = D(), skip = new Set(), items = [], quiet = ['quietMove', 'defensiveMove', 'capturingDefender', 'hangingPiece', 'fork'];
  for (let i = 0; i < 5; i += 1) { let p = near(d.rating - 150 + i * 50, { skip, max: d.rating + 200 }); for (let k = 0; k < 12 && p && i < 3 && !load(p.fen).get(p.moves[0].slice(2, 4)); k += 1) p = near(d.rating - 150 + i * 50, { skip, max: d.rating + 200 }) || p; if (p) items.push({ pz: p, bad: true }); }
  for (let i = 0; i < 5; i += 1) { const p = near(d.rating - 150 + i * 50, { pattern: quiet[i], skip, max: d.rating + 300 }); if (p) items.push({ pz: p, bad: false }); }
  for (let i = items.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [items[i], items[j]] = [items[j], items[i]]; }
  let i = 0, right = 0; screen('Would you play it?', items.length);
  const go = () => {
    const my = run += 1, live = () => my === run, { pz, bad } = items[i], c = load(pz.fen); if (!bad) c.move({ from: pz.moves[0].slice(0, 2), to: pz.moves[0].slice(2, 4), promotion: pz.moves[0][4] });
    const me = c.turn(), u = bad ? pz.moves[0] : pz.moves[1], san = load(c.fen()).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san, B = makeBoard(el('sc-stage'), me === 'b'); B.set(c); B.arrow(u.slice(0, 2), u.slice(2, 4));
    dot(i, 'now'); more(''); note('What can he do after it? Look at every check and every capture he gets.'); say(`You are ${WHO[me]}, and you want to play ${san.replace(/[+#]/g, '')}. Good move, or a mistake?`);
    const answer = async (saidBad) => {
      const ok = saidBad === bad; if (ok) right += 1; dot(i, ok ? 'on p' : 'on p miss'); B.arrow(); i += 1; const go2 = [i < items.length ? 'Next' : 'Finish', i < items.length ? () => { top(); go(); } : end, 'primary'];
      if (!bad) { buttons(); B.slide(c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })); await wait(400); if (!live()) return; note(ok ? 'Yes. That is a good one.' : 'It is a good move. You can trust it.', ok ? 'good' : 'bad'); more(whyCard(pz, true)); buttons(go2); return; }
      note(''); say(`${ok ? 'Right, it is a mistake.' : 'It is a mistake.'} Now be the other side and prove it.`);
      solve({ B, pz, live, note, buttons, onDone: ({ clean }) => { record(pz, clean, 0); note(clean ? 'That is why you do not play it.' : 'That is what was waiting.', 'good'); more(`<div class="sc-why"><p><b>Before you move</b>${because(pz).first} See his answer first, and you never play ${san.replace(/[+#]/g, '')}.</p></div>${whyCard(pz, true)}`); buttons(go2); } });
    };
    buttons(['Good move', () => answer(false), 'pick'], ['Mistake', () => answer(true), 'pick']);
  };
  const end = () => {
    run += 1; top(); const best = D().trap; if (right > best) save((x) => { x.trap = right; });
    root.querySelector('.sc-lesson').innerHTML = `<div class="sc-end"><div class="sc-badge ${right === items.length ? '' : 'no'}">${right === items.length ? CHECK : `${right}/${items.length}`}</div><h2>${right > best ? 'New best' : `${right} of ${items.length}`}</h2><p>Ask the same question before every move in a real game: what can he do after it?</p><div class="sc-btns"></div></div>`;
    buttons(['Go again', trapAgain, 'primary'], ['All drills', home]);
  };
  const trapAgain = () => trap(); go();
}

document.addEventListener('keydown', (e) => { if (root.classList.contains('hidden') || !app.classList.contains('in-lesson')) return; if (e.key === 'Enter' && !e.target.closest?.('button')) root.querySelector('.sc-btns .primary')?.click(); else if (e.key === 'Escape') home(); });
puzzles().then(() => { if (!root.classList.contains('hidden') && !app.classList.contains('in-lesson')) renderHome(); }).catch(() => {});
