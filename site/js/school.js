// Chess School: the first screen. A lesson for each thing, done with your hands on the board.
// Watch it, do it, then prove it. The lessons themselves are in lessons.js.
import { UNITS, ALL, load, again, play, uci, mates, rightMove, punish, kingReply, NAME } from './lessons.js';
import { getStore, update, ensure } from './store.js';
import * as B3 from './board3d.js';
import { face, art } from './pieces.js';

const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8l3.1 6.6 7.1.9-5.2 5 1.3 7.1L12 17.9l-6.3 3.5L7 14.3 1.8 9.3l7.1-.9z"/></svg>';
const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.6 4.6L19 7.5"/></svg>';
const CROSS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const xy = (sq) => [sq.charCodeAt(0) - 97, 8 - Number(sq[1])];
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const legal = (chess, sq) => chess.moves({ square: sq, verbose: true });
const kingAt = (chess, color) => chess.board().flat().find((p) => p && p.type === 'k' && p.color === color)?.square;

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
export function renderHome() {
  run += 1; app.classList.remove('in-lesson'); B3.leave();
  const next = ALL.find((l) => !isDone(l.id)), count = ALL.filter((l) => isDone(l.id)).length, card = next || ALL[0];
  root.innerHTML = `<button class="sc-next" data-lesson="${next ? next.id : ''}">${picture(card.fen)}<span class="sc-next-text">
      <span class="sc-small">${next ? `Lesson ${ALL.indexOf(next) + 1} of ${ALL.length}` : `All ${ALL.length} lessons done`}</span>
      <b>${next ? next.name : 'Now play a game'}</b><span class="sc-go">${!next ? 'Play' : count ? 'Keep going' : 'Start here'}</span></span></button>
    ${UNITS.map((u) => `<section class="sc-unit"><h2>${u.name}<span>${u.lessons.filter((l) => isDone(l.id)).length} of ${u.lessons.length}</span></h2><div class="sc-tiles">
      ${u.lessons.map((l) => `<button class="sc-tile${isDone(l.id) ? ' done' : ''}${l === next ? ' now' : ''}" data-lesson="${l.id}">${picture(l.fen)}<span>${l.name}</span>${isDone(l.id) ? `<i class="sc-tick" aria-label="Done">${CHECK}</i>` : ''}</button>`).join('')}
    </div></section>`).join('')}`;
  if (B3.is3d()) photograph();
}
root.addEventListener('click', (e) => {
  const b = e.target.closest('[data-lesson]'); if (!b) return;
  if (b.dataset.lesson) openLesson(b.dataset.lesson); else if (window.showPlay) window.showPlay();
});
// True when a new version may reload the page without taking anything away from him.
// Coming back to this tab in the middle of a lesson: the 3D board stands on the lesson board again.
window.schoolBoard = () => { const w = root.querySelector('.sc-wrap'); if (w && app.classList.contains('in-lesson')) B3.attach(w); else B3.leave(); };
window.schoolIdle = () => !root.classList.contains('hidden') && !app.classList.contains('in-lesson');

// ---------- the board ----------
function makeBoard(host, flip) {
  host.innerHTML = '<div class="board-wrap sc-wrap"><div class="board sc-board"></div><div class="sc-men"></div><svg class="arrows" viewBox="0 0 8 8" preserveAspectRatio="none" aria-hidden="true"></svg><div class="sc-marks"></div></div>';
  const wrap = host.firstChild, grid = wrap.querySelector('.sc-board'), menEl = wrap.querySelector('.sc-men'), arrows = wrap.querySelector('.arrows'), marksEl = wrap.querySelector('.sc-marks');
  const cells = {}, men = new Map(), spot = (sq) => { const [x, y] = xy(sq); return flip ? [7 - x, 7 - y] : [x, y]; };
  for (let r = 0; r < 8; r += 1) for (let c = 0; c < 8; c += 1) {
    const f = flip ? 7 - c : c, k = flip ? r + 1 : 8 - r, sq = 'abcdefgh'[f] + k, el = document.createElement('div');
    el.className = `sq ${(f + k) % 2 ? 'dark' : 'light'}`; el.dataset.sq = sq;
    if (c === 0) el.innerHTML += `<span class="coord rank">${k}</span>`; if (r === 7) el.innerHTML += `<span class="coord file">${'abcdefgh'[f]}</span>`;
    cells[sq] = el; grid.append(el);
  }
  const place = (el, sq) => { el.dataset.sq = sq; const [x, y] = spot(sq); el.style.transform = `translate(${x * 100}%, ${y * 100}%)`; };
  const B = {
    wrap, cells, men, input: null,
    set(chess) { menEl.innerHTML = ''; men.clear(); for (const p of chess.board().flat()) if (p) { const el = document.createElement('div'); el.className = 'sc-man'; el.innerHTML = face(p.type, p.color); place(el, p.square); menEl.append(el); men.set(p.square, el); } },
    home(sq) { const el = men.get(sq); if (el) { el.classList.remove('held'); place(el, sq); } },
    // Play a move that chess.js already made: slide the piece, take what it takes, jump the rook, turn the pawn into a queen.
    slide(m) {
      const el = men.get(m.from), gone = m.captured && (m.flags.includes('e') ? m.to[0] + m.from[1] : m.to), dead = gone && men.get(gone);
      if (dead) { men.delete(gone); dead.classList.add('gone'); setTimeout(() => dead.remove(), 260); }
      if (!el) return; men.delete(m.from); men.set(m.to, el); const byHand = el.classList.contains('held'); el.classList.remove('held'); menEl.append(el);
      // A piece he dropped is already there, so it does not slide a second time.
      if (byHand) { el.style.transition = 'none'; place(el, m.to); void el.offsetWidth; el.style.transition = ''; } else { void el.offsetWidth; place(el, m.to); }
      const rook = m.flags.includes('k') ? ['h', 'f'] : m.flags.includes('q') ? ['a', 'd'] : null; if (rook) { const y = m.from[1], r = men.get(rook[0] + y); if (r) { men.delete(rook[0] + y); men.set(rook[1] + y, r); place(r, rook[1] + y); } }
      if (m.promotion) setTimeout(() => { el.innerHTML = face(m.promotion, m.color); el.classList.add('pop'); }, 230);
      B.clear('last'); B.mark('last', [m.from, m.to]);
    },
    mark(cls, list) { for (const sq of list) cells[sq]?.classList.add(cls); },
    clear(...cls) { for (const c of cls) for (const el of Object.values(cells)) el.classList.remove(c); },
    shake(sq) { B3.shake(wrap, sq); const el = men.get(sq) || cells[sq]; el.classList.remove('sc-shake'); void el.offsetWidth; el.classList.add('sc-shake'); },
    arrow(from, to, cls = '') { arrows.innerHTML = ''; if (!from) return; const [a, b] = spot(from), [c, d] = spot(to), len = Math.hypot(c - a, d - b), ux = (c - a) / len, uy = (d - b) / len, x2 = c + 0.5 - ux * 0.1, y2 = d + 0.5 - uy * 0.1, x1 = a + 0.5 + ux * 0.34, y1 = b + 0.5 + uy * 0.34, bx = x2 - ux * 0.42, by = y2 - uy * 0.42; arrows.innerHTML = `<g class="${cls}"><line x1="${x1}" y1="${y1}" x2="${bx}" y2="${by}"/><polygon points="${x2},${y2} ${bx - uy * 0.26},${by + ux * 0.26} ${bx + uy * 0.26},${by - ux * 0.26}"/></g>`; },
    stars(list) { marksEl.innerHTML = ''; for (const sq of list) { const el = document.createElement('div'); el.className = `sc-star${men.has(sq) ? ' small' : ''}`; el.dataset.sq = sq; el.innerHTML = STAR; place(el, sq); marksEl.append(el); } },
    take(sq) { const el = marksEl.querySelector(`[data-sq="${sq}"]`); if (el) { el.classList.add('got'); setTimeout(() => el.remove(), 380); } },
    labels(map) { marksEl.innerHTML = ''; for (const [sq, t] of Object.entries(map)) { const el = document.createElement('div'); el.className = 'sc-label'; el.innerHTML = `<b>${t}</b>`; place(el, sq); marksEl.append(el); } },
    select(sq, dots) { B.clear('sel', 'target', 'capture'); picked = sq; if (!sq) return; cells[sq].classList.add('sel'); if (dots) for (const m of B.input?.moves?.(sq) || []) cells[m.to].classList.add(m.captured ? 'capture' : 'target'); },
    get picked() { return picked; },
  };
  let picked = null, held = null;
  const at = (e) => { const deep = B3.at(wrap, e, B.input?.floor); if (deep !== undefined) return deep; const r = grid.getBoundingClientRect(), c = Math.floor((e.clientX - r.left) / (r.width / 8)), k = Math.floor((e.clientY - r.top) / (r.height / 8)); return c < 0 || k < 0 || c > 7 || k > 7 ? null : 'abcdefgh'[flip ? 7 - c : c] + (flip ? k + 1 : 8 - k); };
  // Drag a piece, or tap it and then tap where it goes.
  wrap.addEventListener('pointerdown', (e) => {
    const sq = at(e), I = B.input; if (!sq || !I || held) return; e.preventDefault(); try { wrap.setPointerCapture(e.pointerId); } catch { /* fine without it */ }
    const mine = !!I.mine?.(sq); held = { id: e.pointerId, sq, x: e.clientX, y: e.clientY, el: mine ? men.get(sq) : null, again: picked === sq, moved: false }; if (mine) B.select(sq, I.dots);
  });
  wrap.addEventListener('pointermove', (e) => {
    if (!held || held.id !== e.pointerId || !held.el) return; if (!held.moved && Math.hypot(e.clientX - held.x, e.clientY - held.y) < 7) return;
    held.moved = true; held.el.classList.add('held'); B3.drag(wrap, held.sq, e); const r = grid.getBoundingClientRect(), w = r.width / 8; held.el.style.transform = `translate(${e.clientX - r.left - w / 2}px, ${e.clientY - r.top - w / 2 - (e.pointerType === 'touch' ? w * 0.55 : 0)}px) scale(1.25)`;
    const over = at(e); B.clear('over'); if (over && over !== held.sq) cells[over].classList.add('over');
  });
  const drop = (e, off) => {
    if (!held || held.id !== e.pointerId) return; const h = held, I = B.input, sq = off ? null : at(e); held = null; B.clear('over'); if (h.moved) B3.drop();
    if (h.moved && I && !I.tap && sq && sq !== h.sq) { I.go(h.sq, sq); if (men.get(h.sq) === h.el) B.home(h.sq); return; }
    if (h.moved) B.home(h.sq); if (!I || off) return;
    if (I.tap) { if (sq === h.sq) I.tap(sq); return; }
    if (h.moved) return;
    if (sq !== h.sq) return; if (h.el) { if (h.again && !I.keep) B.select(null); return; } if (picked) I.go(picked, sq); else I.empty?.(sq);
  };
  wrap.addEventListener('pointerup', (e) => drop(e, false)); wrap.addEventListener('pointercancel', (e) => drop(e, true));
  B3.attach(wrap); return B;
}

// ---------- one lesson ----------
let L = null;
export function openLesson(id, from = 0) {
  const lesson = ALL.find((l) => l.id === id); if (!lesson) return;
  const list = [...lesson.steps.map((s) => ({ s, prove: false })), ...lesson.prove.map((s) => ({ s, prove: true }))];
  L = { lesson, list, i: from, missed: new Set() }; app.classList.add('in-lesson');
  root.innerHTML = `<div class="sc-lesson"><header class="sc-head"><button class="sc-x" id="sc-close" aria-label="Back to all lessons">${CROSS}</button><b>${lesson.name}</b><button class="sc-view" id="sc-view"></button></header>
    <div class="sc-bar">${list.map((x) => `<i class="${x.prove ? 'p' : ''}"></i>`).join('')}</div>
    <div class="sc-say"><span class="sc-tag" id="sc-tag"></span><p id="sc-line" aria-live="polite"></p></div><div id="sc-stage"></div>
    <div class="sc-foot"><p id="sc-note" aria-live="polite"></p><div id="sc-btns"></div></div></div>`;
  viewButton($('sc-view'));
  document.getElementById('sc-close').onclick = () => { renderHome(); window.scrollTo(0, 0); };
  window.scrollTo(0, 0); step();
}
const $ = (id) => document.getElementById(id);
// Real board or flat board. Hidden on a device that cannot draw the real one.
function viewButton(b) { const show = () => { b.textContent = B3.is3d() ? '2D' : '3D'; b.setAttribute('aria-label', B3.is3d() ? 'Show the flat board' : 'Show the 3D board'); }; b.hidden = !B3.can3d; show(); b.onclick = () => { B3.set3d(!B3.is3d()); show(); }; }
const say = (t) => { $('sc-line').textContent = t; };
const note = (t, kind = '') => { const n = $('sc-note'); n.textContent = t || ''; n.className = kind; };
function buttons(...list) { const box = $('sc-btns'); box.innerHTML = ''; for (const [text, fn, cls] of list) { const b = document.createElement('button'); b.className = `sc-btn ${cls || ''}`; b.textContent = text; b.onclick = fn; box.append(b); } }

function step() {
  const my = run += 1, { s, prove } = L.list[L.i], steps = L.lesson.steps.length, live = () => my === run;
  [...root.querySelectorAll('.sc-bar i')].forEach((el, k) => { el.classList.toggle('on', k < L.i); el.classList.toggle('now', k === L.i); el.classList.toggle('miss', L.missed.has(k)); });
  $('sc-tag').textContent = prove ? `Prove it, ${L.i - steps + 1} of ${L.lesson.prove.length}` : s.t === 'show' ? 'Watch' : 'Your turn'; $('sc-tag').className = `sc-tag ${prove ? 'p' : s.t === 'show' ? 'w' : 'y'}`;
  say(s.say); note(''); buttons();
  let chess = load(s.fen), bad = 0; const flip = s.side === 'b', B = makeBoard($('sc-stage'), flip); B.set(chess);
  const next = () => { if (!live()) return; L.i += 1; if (L.i >= L.list.length) finish(); else step(); };
  const label = L.i + 1 === steps ? 'Now prove it' : L.i + 1 === L.list.length ? 'Finish' : 'Next';
  const miss = () => { bad += 1; if (prove) L.missed.add(L.i); };
  const checkRed = () => { B.clear('check'); if (chess.isCheck()) { const k = kingAt(chess, chess.turn()); if (k) B.mark('check', [k]); } };
  const right = (text, more = []) => { B.input = null; B.select(null); note(text, 'good'); if (s.arrow) B.arrow(...s.arrow); if (s.bad) B.mark('no', s.bad); buttons(...more, [label, next, 'primary']); };
  const skip = () => (bad >= 2 ? [['Skip this one', next]] : []);
  const make = (m) => { const r = play(chess, m); B.slide(r); checkRed(); return r; };
  checkRed();

  if (s.t === 'show') {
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
      got.add(sq); B.mark('yes', [sq]); if (got.size === s.right.length) right(s.ok); else note(`${got.size} of ${s.right.length}`, 'good');
    } };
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
      right(ok ? s.ok : `Not quite. ${s.ok.replace(/^(No|Yes)\. /, '')}`); if (!ok) $('sc-note').className = 'bad';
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

function finish() {
  run += 1; const { lesson, missed } = L, pass = missed.size <= 1, at = ALL.indexOf(lesson), was = isDone(lesson.id);
  if (pass && !was) update((s) => { s.school.done.push(lesson.id); });
  const next = ALL.slice(at + 1).find((l) => !isDone(l.id)) || ALL.find((l) => !isDone(l.id)), count = ALL.filter((l) => isDone(l.id)).length;
  root.querySelector('.sc-lesson').innerHTML = `<div class="sc-end"><div class="sc-badge ${pass ? '' : 'no'}">${pass ? CHECK : `${lesson.prove.length - missed.size}/${lesson.prove.length}`}</div>
    <h2>${pass ? lesson.name : 'Almost'}</h2><p>${pass ? `Done. That is ${count} of ${ALL.length}.` : 'You need one more right on the first try.'}</p><div id="sc-btns"></div></div>`;
  const all = ['All lessons', () => { renderHome(); window.scrollTo(0, 0); }];
  if (!pass) buttons(['Test again', () => openLesson(lesson.id, lesson.steps.length), 'primary'], ['Do the lesson again', () => openLesson(lesson.id)], all);
  else if (next) buttons([`Next: ${next.name}`, () => openLesson(next.id), 'primary'], all);
  else buttons(['Play a game', () => { renderHome(); window.showPlay?.(); }, 'primary'], all);
}
document.addEventListener('keydown', (e) => {
  if (root.classList.contains('hidden') || !app.classList.contains('in-lesson')) return;
  if (e.key === 'Enter' && !e.target.closest?.('button')) root.querySelector('#sc-btns .primary')?.click(); else if (e.key === 'Escape') { renderHome(); window.scrollTo(0, 0); }
});
renderHome();
