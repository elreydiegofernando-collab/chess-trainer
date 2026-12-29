// The Drills tab: real puzzles near your level, by pattern, against the clock, and "would you play this?".
// The puzzles are in data/puzzles.txt (Lichess, public domain), picked by scripts/pick-puzzles.mjs.
import { PATTERNS, GROUPS, parse, because, mainPattern } from './patterns.js';
import { getStore, update, ensure } from './store.js';
import { newItem, grade, isDue } from './srs.js';
import { load } from './lessons.js';
import { makeBoard, viewButton, wait } from './lessonboard.js';
import { solve, whyCard } from './solve.js';
import { TAG_PATTERN } from './guided.js';
import { engine } from './engine.js';
import * as B3 from './board3d.js';

ensure({ drill: {} });
const D = () => ({ rating: 900, n: 0, right: 0, pat: {}, again: {}, seen: [], rush: 0, trap: 0, day: '', today: 0, streak: 0, ...getStore().drill });
const save = (f) => update((s) => { const d = D(); f(d); s.drill = d; });
const root = document.getElementById('drill-view'), app = document.getElementById('app');
const CROSS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.6 4.6L19 7.5"/></svg>';
const GOAL = 2400, FLOOR = 400, DAILY = 10, RUSH = 180;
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
export function renderHome() {
  run += 1; clearInterval(clock); app.classList.remove('in-lesson'); B3.leave(); const d = D(), alive = d.day === today() || d.day === yesterday(), w = weak(), bar = Math.max(2, Math.min(100, ((d.rating - FLOOR) / (GOAL - FLOOR)) * 100)), n = due().length;
  root.innerHTML = `<div class="dr-top"><div class="dr-now"><span>Puzzle rating</span><b>${d.rating.toLocaleString('en-US')}</b></div>
      <div class="dr-road"><i style="width:${bar}%"></i></div><div class="dr-ends"><span>${d.rating >= GOAL ? 'You made it.' : `${(GOAL - d.rating).toLocaleString('en-US')} to go`}</span><span>${GOAL.toLocaleString('en-US')}</span></div>
      <p>${d.n ? `${d.day === today() ? d.today : 0} today. ${alive && d.streak > 1 ? `${d.streak} days in a row. ` : ''}${d.right} of ${d.n} solved on the first try.` : 'It starts at 900 and finds your level in about 25 puzzles.'} Puzzle ratings run higher than game ratings, so watch it climb.</p></div>
    <button class="dr-go" data-run="daily"><b>Daily mix</b><span>10 puzzles at your level. Your weak spots and the ones you missed come back.</span></button>
    <div class="dr-kinds"><button data-run="rush"><b>Quick eyes</b><span>3 minutes, easy to hard. For fast games.</span><i>${d.rush ? `Best: ${d.rush}` : 'New'}</i></button>
      <button data-run="trap"><b>Would you play it?</b><span>A good move or a mistake? Then prove it.</span><i>${d.trap ? `Best: ${d.trap} of 10` : 'New'}</i></button>
      ${n ? `<button data-run="again"><b>Missed ones</b><span>Back until you get them right.</span><i>${n} ready</i></button>` : ''}</div>
    ${w.length ? `<h3 class="sc-part">Work on these first</h3><div class="dr-pats">${w.slice(0, 4).map(pat).join('')}</div>` : ''}
    ${GROUPS.map((g) => `<h3 class="sc-part">${g}</h3><div class="dr-pats">${Object.keys(PATTERNS).filter((t) => PATTERNS[t].group === g).map(pat).join('')}</div>`).join('')}`;
}
const pat = (t) => { const p = pct(D().pat[t]); return `<button data-pattern="${t}"><b>${PATTERNS[t].name}</b><span class="dr-bar"><i style="width:${p ?? 0}%" class="${p == null ? '' : p >= 75 ? 'g' : p >= 50 ? 'm' : 'r'}"></i></span><em>${p == null ? 'New' : `${p}%`}</em></button>`; };
root.addEventListener('click', (e) => { const b = e.target.closest('[data-run], [data-pattern]'); if (!b) return; if (b.dataset.pattern) openPattern(b.dataset.pattern); else start(b.dataset.run); });

async function ready() {
  const my = run += 1; app.classList.add('in-lesson'); root.innerHTML = '<div class="sc-end"><p>Getting the puzzles...</p></div>'; engine.ready().catch(() => {});
  try { await puzzles(); return my === run; } catch { if (my === run) { root.innerHTML = '<div class="sc-end"><h2>No puzzles yet</h2><p>They need a connection the first time.</p><div class="sc-btns"><button class="sc-btn primary">Back</button></div></div>'; root.querySelector('button').onclick = renderHome; } return false; }
}
async function start(kind) {
  if (!(await ready())) return; const d = D();
  if (kind === 'rush') { rush(); return; } if (kind === 'trap') { trap(); return; }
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
